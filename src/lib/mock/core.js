// @ts-nocheck -- untyped mock, also run by plain node
// Mock Headscale REST API (v0.28 shapes), shared by:
//   - mock-headscale.js (node HTTP server for development)
//   - the in-browser demo (API URL "demo" → no server at all, e.g. on GitHub Pages)
// In-memory, resets on reload/restart. Any non-empty Bearer token is accepted.
// Plain JS + Web APIs only (no node: imports) so the browser can load it.

const now = () => new Date().toISOString();
const ago = (min) => new Date(Date.now() - min * 6e4).toISOString();
export const inDays = (d) => new Date(Date.now() + d * 864e5).toISOString();
const ZERO = '0001-01-01T00:00:00Z';
export const hex = (n) => [...globalThis.crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');

// ── seed ───────────────────────────────────────────────────────────
let seq = { user: 0, node: 0, pak: 0, key: 0 };
export const db = { users: [], nodes: [], paks: [], apiKeys: [], policy: '' };

const mkUser = (name, extra = {}) => {
	const u = { id: String(++seq.user), name, createdAt: ago(60 * 24 * 30), displayName: '', email: '', providerId: '', provider: '', profilePicUrl: '', ...extra };
	db.users.push(u);
	return u;
};
const mkNode = (givenName, user, o = {}) => {
	const id = ++seq.node;
	const n = {
		id: String(id), machineKey: 'mkey:' + hex(32), nodeKey: 'nodekey:' + hex(32), discoKey: 'discokey:' + hex(32),
		ipAddresses: [`100.64.${id >> 8}.${id & 255}`, `fd7a:115c:a1e0::${id.toString(16)}`], name: o.hostname ?? givenName, user,
		lastSeen: o.online ? now() : (o.lastSeen ?? ago(60 * 26)), expiry: o.expiry ?? ZERO, preAuthKey: null,
		createdAt: ago(60 * 24 * (20 - id)), registerMethod: o.method ?? 'REGISTER_METHOD_AUTH_KEY',
		tags: o.tags ?? [],
		givenName, online: !!o.online, approvedRoutes: o.approved ?? [], availableRoutes: o.routes ?? [], subnetRoutes: [],
	};
	n.subnetRoutes = n.approvedRoutes.filter((r) => n.availableRoutes.includes(r));
	db.nodes.push(n);
	return n;
};
const mkPak = (user, o = {}) => {
	const p = { user, id: String(++seq.pak), key: 'hskey-auth-' + hex(24), reusable: !!o.reusable, ephemeral: !!o.ephemeral, used: !!o.used, expiration: o.expiration ?? inDays(1), createdAt: now(), aclTags: [] };
	db.paks.push(p);
	return p;
};
const mkApiKey = (prefix, expiration = inDays(90)) => {
	const k = { id: String(++seq.key), prefix, expiration, createdAt: now(), lastSeen: null };
	db.apiKeys.push(k);
	return k;
};

function seed() {
	const alex = mkUser('alex');
	const alice = mkUser('alice', { displayName: 'Alice Smith', email: 'alice@example.com', provider: 'oidc', providerId: 'https://sso.example.com/1' });
	const ops = mkUser('ops');
	mkUser('guest');
	mkNode('laptop-mbp', alex, { online: true, method: 'REGISTER_METHOD_OIDC' });
	mkNode('nas', alex, { online: true, tags: ['tag:storage'], routes: ['192.168.1.0/24'], approved: ['192.168.1.0/24'] });
	mkNode('phone', alice, { lastSeen: ago(12), expiry: inDays(5) });
	mkNode('ipad', alice, { lastSeen: ago(60 * 24 * 9), expiry: ago(60) });
	mkNode('router-gw', ops, { online: true, tags: ['tag:router'], routes: ['10.0.0.0/8', '172.16.0.0/12'], approved: ['10.0.0.0/8'] });
	mkNode('exit-ams', ops, { online: true, tags: ['tag:exit'], routes: ['0.0.0.0/0', '::/0'] });
	mkNode('vps-fra', ops, { lastSeen: ZERO, method: 'REGISTER_METHOD_CLI' });
	// fleet-like machines (prefix/tag patterns for categories)
	mkNode('vmc-2608210048', ops, { online: true, tags: ['tag:tcn'] });
	mkNode('vmc-2608210073', ops, { online: true, tags: ['tag:tcn'] });
	mkNode('vmc-2608270045', ops, { lastSeen: ago(60 * 16), tags: ['tag:tcn'] });
	mkNode('nexgo-n620w316272', ops, { lastSeen: ago(60 * 15), tags: ['tag:pos'] });
	mkPak(alex, { reusable: true });
	mkPak(alex, { used: true });
	mkPak(ops, { ephemeral: true, expiration: inDays(7) });
	mkPak(alice, { expiration: ago(5) });
	db.policy = JSON.stringify(
		{
			groups: { 'group:admins': ['alex', 'alice@example.com'] },
			tagOwners: { 'tag:router': ['group:admins'], 'tag:exit': ['group:admins'], 'tag:storage': ['alex'] },
			hosts: { 'office-lan': '192.168.1.0/24' },
			acls: [
				{ action: 'accept', src: ['group:admins'], dst: ['*:*'] },
				{ action: 'accept', src: ['alice@example.com'], dst: ['tag:storage:445,22', 'office-lan:*'] },
			],
			ssh: [{ action: 'accept', src: ['group:admins'], dst: ['tag:router'], users: ['root'] }],
		},
		null,
		4,
	);
}
seed();

// ── helpers ────────────────────────────────────────────────────────
class HttpError extends Error {
	constructor(status, message, code = 2) { super(message); this.status = status; this.code = code; }
}
const fail = (message, status = 400) => { throw new HttpError(status, message); };
const must = (x, what) => x ?? fail(`${what} not found`, 404);
const user = (id) => must(db.users.find((u) => u.id === String(id) || u.name === id), 'user');
const node = (id) => must(db.nodes.find((n) => n.id === String(id)), 'node');
const refreshNode = (n) => { n.subnetRoutes = n.approvedRoutes.filter((r) => n.availableRoutes.includes(r)); if (n.online) n.lastSeen = now(); return n; };

// ── routes: [method, regex, handler(match, query, body, token)] ────
const routes = [
	['GET', /^\/user$/, (m, q) => ({ users: q.get('name') ? db.users.filter((u) => u.name === q.get('name')) : db.users })],
	['POST', /^\/user$/, (m, q, b) => {
		if (!b.name) fail('name is required');
		if (db.users.some((u) => u.name === b.name)) fail('user already exists');
		return { user: mkUser(b.name, { createdAt: now() }) };
	}],
	['DELETE', /^\/user\/(\d+)$/, ([, id]) => {
		const u = user(id);
		if (db.nodes.some((n) => n.user.id === u.id)) fail('user still has nodes', 500);
		db.users = db.users.filter((x) => x !== u);
		db.paks = db.paks.filter((p) => p.user.id !== u.id);
		return {};
	}],
	['POST', /^\/user\/(\d+)\/rename\/(.+)$/, ([, id, name]) => {
		const u = user(id);
		if (db.users.some((x) => x.name === name && x !== u)) fail('user already exists');
		u.name = decodeURIComponent(name);
		return { user: u };
	}],

	['GET', /^\/node$/, () => ({ nodes: db.nodes.map(refreshNode) })],
	['POST', /^\/node\/register$/, (m, q) => {
		const u = user(must(q.get('user'), 'user'));
		if (!q.get('key')) fail('key is required');
		return { node: mkNode('new-node-' + (seq.node + 1), u, { online: true, method: 'REGISTER_METHOD_CLI' }) };
	}],
	['DELETE', /^\/node\/(\d+)$/, ([, id]) => { const n = node(id); db.nodes = db.nodes.filter((x) => x !== n); return {}; }],
	['POST', /^\/node\/(\d+)\/rename\/(.+)$/, ([, id, name]) => { const n = node(id); n.givenName = decodeURIComponent(name); return { node: n }; }],
	['POST', /^\/node\/(\d+)\/user$/, ([, id], q, b) => { const n = node(id); n.user = user(b.user); return { node: n }; }],
	['POST', /^\/node\/(\d+)\/expire$/, ([, id]) => { const n = node(id); n.expiry = now(); n.online = false; return { node: n }; }],
	['POST', /^\/node\/(\d+)\/tags$/, ([, id], q, b) => {
		const n = node(id);
		const tags = b.tags ?? [];
		if (tags.some((t) => !/^tag:[a-z0-9-_]+$/.test(t))) fail('tags must start with "tag:" and be lowercase alphanumeric');
		n.tags = tags;
		return { node: n };
	}],
	['POST', /^\/node\/(\d+)\/approve_routes$/, ([, id], q, b) => {
		const n = node(id);
		n.approvedRoutes = (b.routes ?? []).filter((r) => n.availableRoutes.includes(r));
		return { node: refreshNode(n) };
	}],

	['GET', /^\/health$/, () => ({ databaseConnectivity: true })],
	// 0.28: no ?user lists every key; DELETE ?id= removes one
	['GET', /^\/preauthkey$/, (m, q) => ({ preAuthKeys: q.get('user') ? db.paks.filter((p) => p.user.id === user(q.get('user')).id) : db.paks })],
	['DELETE', /^\/preauthkey$/, (m, q) => { must(db.paks.find((p) => p.id === q.get('id')), 'preauthkey'); db.paks = db.paks.filter((p) => p.id !== q.get('id')); return {}; }],
	['POST', /^\/preauthkey$/, (m, q, b) => ({ preAuthKey: mkPak(user(b.user), b) })],
	['POST', /^\/preauthkey\/expire$/, (m, q, b) => { must(db.paks.find((p) => p.key === b.key), 'preauthkey').expiration = now(); return {}; }],

	['GET', /^\/apikey$/, () => ({ apiKeys: db.apiKeys })],
	['POST', /^\/apikey$/, (m, q, b) => { const k = hex(4).slice(0, 7) + '.' + hex(16); mkApiKey(k.split('.')[0], b.expiration); return { apiKey: k }; }],
	['POST', /^\/apikey\/expire$/, (m, q, b) => { const k = db.apiKeys.find((x) => b.prefix?.startsWith(x.prefix)); if (k) k.expiration = now(); return {}; }],

	['GET', /^\/policy$/, () => (db.policy ? { policy: db.policy, updatedAt: now() } : fail('loading ACL from database: acl policy not found', 500))],
	['PUT', /^\/policy$/, (m, q, b) => {
		try { JSON.parse(String(b.policy).replace(/\/\/.*$/gm, '')); } catch (e) { fail('parsing policy: ' + e.message); }
		db.policy = b.policy;
		return { policy: db.policy, updatedAt: now() };
	}],
];

// One API call. `path` is the URL path ("/api/v1/node"); returns { status, data } (data: object or text).
export function handle(method, path, searchParams, body, authorization = '') {
	if (path === '/health') return { status: 200, data: { status: 'pass' } };
	if (!path.startsWith('/api/v1/')) return { status: 404, data: '404 page not found' };
	const token = authorization.replace(/^Bearer\s+/i, '');
	if (!token) return { status: 401, data: 'Unauthorized' };
	// make the UI's apikey lookup (startsWith(prefix)) match whatever token is used
	if (!db.apiKeys.some((k) => token.startsWith(k.prefix))) mkApiKey(token.split('.')[0].slice(0, 7));
	const p = path.slice('/api/v1'.length);
	for (const [m, re, handler] of routes) {
		const match = m === method && p.match(re);
		if (!match) continue;
		try {
			return { status: 200, data: handler(match, searchParams, body ?? {}, token) };
		} catch (e) {
			return { status: e.status ?? 500, data: { code: e.code ?? 13, message: e.message, details: [] } };
		}
	}
	return { status: 404, data: { code: 5, message: `Not Found: ${method} ${path}`, details: [] } };
}

// add a large fleet (MOCK_FLEET=500 / ?demo=500) to try density and pagination: ~85% online
export function seedFleet(count) {
	const fleet = db.users.find((u) => u.name === 'ops') ?? mkUser('ops');
	const kinds = [['vmc', 'tcn', 0.7], ['pos', 'pos', 0.2], ['kiosk', 'kiosk', 0.1]];
	for (let i = 0; i < count; i++) {
		const r = Math.random();
		let acc = 0;
		const [prefix, tag] = kinds.find(([, , p]) => (acc += p) > r) ?? kinds[0];
		const online = Math.random() < 0.85;
		mkNode(`${prefix}-${2608200000 + i}`, fleet, { online, tags: ['tag:' + tag], lastSeen: online ? undefined : ago(Math.floor(Math.random() * 60 * 24 * 10)) });
	}
}

// randomly toggle one machine online/offline (MOCK_FLAP)
export const flap = () => { const n = db.nodes[Math.floor(Math.random() * db.nodes.length)]; if (n) { n.online = !n.online; n.lastSeen = now(); } };
