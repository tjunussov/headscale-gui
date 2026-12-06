// In-browser demo: API URL "demo" answers every request from the mock (src/lib/mock/core.js),
// so the UI works with no Headscale server at all (e.g. the GitHub Pages copy, link with ?demo).
// Data lives in memory and resets on reload.
import { App } from '$lib/States.svelte';

export const DEMO_URL = 'demo';

// switch this browser to the demo (Settings → "Try the demo", or ?demo in the URL)
export async function startDemo(fleet = 0) {
	if (fleet > 0) (await import('./core.js')).seedFleet(Math.min(fleet, 5000)); // ?demo=500 → big fleet
	App.apiUrl.value = DEMO_URL;
	App.apiKey.value = 'demo-key';
	App.apiKeyInfo.value = { expires: '', authorized: null, informedUnauthorized: false, informedExpiringSoon: false };
	await App.populateApiKeyInfo();
}

export async function demoFetch(path: string, init: RequestInit): Promise<Response> {
	const { handle } = await import('./core.js');
	const url = new URL(path, 'http://demo.invalid');
	const headers = (init.headers ?? {}) as Record<string, string>;
	const body = typeof init.body === 'string' && init.body ? JSON.parse(init.body) : {};
	const { status, data } = handle(init.method ?? 'GET', url.pathname, url.searchParams, body, headers.Authorization ?? '');
	await new Promise((r) => setTimeout(r, 80)); // feel like a network call
	const text = typeof data === 'string' ? data : JSON.stringify(data);
	return new Response(status === 204 ? null : text, { status, headers: { 'Content-Type': typeof data === 'string' ? 'text/plain' : 'application/json' } });
}
