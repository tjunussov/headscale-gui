#!/usr/bin/env node
// Mock Headscale REST API server for UI work without a real server.
// The API itself lives in src/lib/mock/core.js (also used by the in-browser demo).
//
//   node mock-headscale.js                 # :8081  (PORT, MOCK_DELAY=ms, MOCK_FLAP=1, MOCK_FLEET=500 env)
//   npm run dev:mock                       # mock + vite with /api proxy → open http://localhost:5173
//   node mock-headscale.js --selftest      # quick assertion run
import http from 'node:http';
import { handle, flap, hex, inDays, seedFleet } from './src/lib/mock/core.js';

const PORT = +(process.env.PORT ?? 8081);
const DELAY = +(process.env.MOCK_DELAY ?? 0);
const FLAP = process.env.MOCK_FLAP === '1'; // randomly toggle node online state

const body = (req) => new Promise((ok) => { let s = ''; req.on('data', (c) => (s += c)); req.on('end', () => { try { ok(s ? JSON.parse(s) : {}); } catch { ok({}); } }); });

export function createServer() {
	return http.createServer(async (req, res) => {
		const send = (status, data) => {
			res.writeHead(status, { 'Content-Type': typeof data === 'string' ? 'text/plain' : 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type, Accept', 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS' });
			res.end(typeof data === 'string' ? data : JSON.stringify(data));
		};
		if (req.method === 'OPTIONS') return send(204, '');
		const url = new URL(req.url, 'http://x');
		const b = ['POST', 'PUT'].includes(req.method) ? await body(req) : {};
		if (DELAY) await new Promise((r) => setTimeout(r, DELAY));
		const { status, data } = handle(req.method, url.pathname, url.searchParams, b, req.headers.authorization ?? '');
		send(status, data);
	});
}

if (FLAP) setInterval(flap, 5000);
if (+process.env.MOCK_FLEET > 0) seedFleet(+process.env.MOCK_FLEET); // big fleet for density/pagination

// ── self-test ──────────────────────────────────────────────────────
async function selftest() {
	const assert = (await import('node:assert/strict')).default;
	const srv = createServer().listen(0);
	await new Promise((r) => srv.on('listening', r));
	const base = `http://127.0.0.1:${srv.address().port}/api/v1`;
	const call = async (method, p, data, auth = 'Bearer mock-key') => {
		const r = await fetch(base + p, { method, headers: { Authorization: auth, 'Content-Type': 'application/json' }, body: data && JSON.stringify(data) });
		return [r.status, await r.text().then((t) => { try { return JSON.parse(t); } catch { return t; } })];
	};
	assert.deepEqual(await call('GET', '/user', null, ''), [401, 'Unauthorized']);
	const [, { users }] = await call('GET', '/user');
	assert.equal(users.length, 4);
	const [, { apiKeys }] = await call('GET', '/apikey');
	assert.ok(apiKeys.some((k) => 'mock-key'.startsWith(k.prefix)), 'api key prefix matches token');
	const [s1, { user: u }] = await call('POST', '/user', { name: 'bob' });
	assert.equal(s1, 200);
	assert.equal((await call('POST', '/user', { name: 'bob' }))[0], 400, 'duplicate user rejected');
	const [, { node: n }] = await call('POST', `/node/register?user=bob&key=${hex(12)}`);
	assert.equal(n.user.name, 'bob');
	assert.equal((await call('DELETE', `/user/${u.id}`))[0], 500, 'user with nodes not deletable');
	const [, { node: r }] = await call('POST', '/node/5/approve_routes', { routes: ['10.0.0.0/8', '172.16.0.0/12', '1.2.3.0/24'] });
	assert.deepEqual(r.approvedRoutes, ['10.0.0.0/8', '172.16.0.0/12'], 'only advertised routes approved');
	assert.equal((await call('POST', '/node/1/tags', { tags: ['bad tag'] }))[0], 400);
	const [, { preAuthKey }] = await call('POST', '/preauthkey', { user: '1', reusable: true, ephemeral: false, expiration: inDays(1) });
	assert.equal(preAuthKey.reusable, true);
	const all = (await call('GET', '/preauthkey'))[1].preAuthKeys;
	assert.ok(all.some((p) => p.id === preAuthKey.id), 'list without ?user returns all keys');
	assert.equal((await call('DELETE', `/preauthkey?id=${preAuthKey.id}`))[0], 200);
	assert.ok(!(await call('GET', '/preauthkey'))[1].preAuthKeys.some((p) => p.id === preAuthKey.id), 'key deleted');
	assert.deepEqual((await call('GET', '/health'))[1], { databaseConnectivity: true });
	assert.equal((await call('PUT', '/policy', { policy: '{bad' }))[0], 400);
	assert.equal((await call('PUT', '/policy', { policy: '{"acls":[]}' }))[0], 200);
	assert.equal((await call('GET', '/nope'))[0], 404);
	srv.close();
	console.log('mock-headscale selftest: ok');
}

if (process.argv.includes('--selftest')) await selftest();
else if (import.meta.url === `file://${process.argv[1]}`) {
	createServer().listen(PORT, () => console.log(`mock headscale on http://localhost:${PORT}  (any Bearer token works${DELAY ? `, ${DELAY}ms delay` : ''}${FLAP ? ', flapping' : ''})`));
}
