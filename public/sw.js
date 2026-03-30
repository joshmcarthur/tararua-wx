/* eslint-disable no-restricted-globals */
/**
 * Tararua Wx Service Worker
 *
 * Strategy summary:
 * - Navigations / HTML (same-origin): stale-while-revalidate
 * - Astro build assets (/_astro/*): cache-first
 * - Other same-origin static assets (icons/manifest/etc): stale-while-revalidate
 */

const SW_VERSION = 'tarawx-v1';

const CACHE_PAGES = `${SW_VERSION}:pages`;
const CACHE_ASSETS = `${SW_VERSION}:assets`;

function isHttpRequest(request) {
	try {
		const url = new URL(request.url);
		return url.protocol === 'http:' || url.protocol === 'https:';
	} catch {
		return false;
	}
}

function isNavigationRequest(request) {
	return request.mode === 'navigate' || request.destination === 'document';
}

function isSameOrigin(url) {
	return url.origin === self.location.origin;
}

function looksLikeHtml(request, url) {
	// For navigations we treat it as HTML regardless of accept header.
	if (isNavigationRequest(request)) return true;

	// Otherwise infer from request headers and URL.
	const accept = request.headers.get('accept') || '';
	if (accept.includes('text/html')) return true;
	return url.pathname.endsWith('.html');
}

function isAstroBuildAsset(url) {
	// Astro static output typically puts build assets under /_astro/.
	return url.pathname.startsWith('/_astro/');
}

function isStaticAsset(url) {
	return (
		isAstroBuildAsset(url) ||
		url.pathname.endsWith('.js') ||
		url.pathname.endsWith('.css') ||
		url.pathname.endsWith('.svg') ||
		url.pathname.endsWith('.png') ||
		url.pathname.endsWith('.jpg') ||
		url.pathname.endsWith('.jpeg') ||
		url.pathname.endsWith('.webp') ||
		url.pathname.endsWith('.gif') ||
		url.pathname.endsWith('.ico') ||
		url.pathname.endsWith('.woff') ||
		url.pathname.endsWith('.woff2') ||
		url.pathname.endsWith('.ttf') ||
		url.pathname.endsWith('.otf') ||
		url.pathname.endsWith('.webmanifest')
	);
}

async function staleWhileRevalidateHtml(request) {
	const cache = await caches.open(CACHE_PAGES);
	const cached = await cache.match(request, { ignoreSearch: false });

	const fetchAndUpdate = async () => {
		try {
			const fresh = await fetch(request);
			if (fresh && fresh.ok) {
				await cache.put(request, fresh.clone());
			}
			return fresh;
		} catch (err) {
			// Network failed; fall back to cached if we have it.
			if (cached) return cached;
			throw err;
		}
	};

	if (!cached) {
		return fetchAndUpdate();
	}

	// Normal SWR: respond immediately, revalidate in background.
	void fetchAndUpdate();
	return cached;
}

async function staleWhileRevalidateAsset(request) {
	const cache = await caches.open(CACHE_ASSETS);
	const cached = await cache.match(request, { ignoreSearch: false });

	const fetchAndUpdate = async () => {
		try {
			const fresh = await fetch(request);
			if (fresh && fresh.ok) {
				await cache.put(request, fresh.clone());
			}
			return fresh;
		} catch (err) {
			if (cached) return cached;
			throw err;
		}
	};

	if (!cached) return fetchAndUpdate();
	void fetchAndUpdate();
	return cached;
}

async function cacheFirst(request, cacheName) {
	const cache = await caches.open(cacheName);
	const cached = await cache.match(request, { ignoreSearch: false });
	if (cached) return cached;

	const fresh = await fetch(request);
	if (fresh && fresh.ok) {
		await cache.put(request, fresh.clone());
	}
	return fresh;
}

self.addEventListener('install', (event) => {
	event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		(async () => {
			const keys = await caches.keys();
			await Promise.all(
				keys.map((key) => {
					if (key.startsWith('tarawx-') && !key.startsWith(SW_VERSION)) {
						return caches.delete(key);
					}
					return Promise.resolve();
				}),
			);
			await self.clients.claim();
		})(),
	);
});

self.addEventListener('fetch', (event) => {
	const { request } = event;
	if (request.method !== 'GET') return;
	if (!isHttpRequest(request)) return;

	const url = new URL(request.url);

	// Only handle same-origin requests beyond this point.
	if (!isSameOrigin(url)) return;

	// Navigations and same-origin HTML: SWR.
	if (looksLikeHtml(request, url)) {
		event.respondWith(staleWhileRevalidateHtml(request));
		return;
	}

	// Astro build assets: cache-first (immutable content-hashed URLs).
	if (isAstroBuildAsset(url)) {
		event.respondWith(cacheFirst(request, CACHE_ASSETS));
		return;
	}

	// Other same-origin static assets: SWR.
	if (isStaticAsset(url)) {
		event.respondWith(staleWhileRevalidateAsset(request));
		return;
	}
});

