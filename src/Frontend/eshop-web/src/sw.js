import { clientsClaim } from 'workbox-core'
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching'
import { registerRoute, NavigationRoute } from 'workbox-routing'
import { CacheFirst, NetworkFirst, NetworkOnly, StaleWhileRevalidate } from 'workbox-strategies'
import { ExpirationPlugin } from 'workbox-expiration'
import { CacheableResponsePlugin } from 'workbox-cacheable-response'

const APP_PREFIX = 'eshop'
const OFFLINE_URL = '/offline.html'
const PRECACHE_MANIFEST = self.__WB_MANIFEST
const API_ORIGINS = new Set(
  [
    import.meta.env.VITE_CATALOG_API_URL,
    import.meta.env.VITE_BASKET_API_URL,
    import.meta.env.VITE_AUTH_API_URL,
    import.meta.env.VITE_TICKETS_API_URL,
    import.meta.env.VITE_ORDERS_API_URL,
  ]
    .filter(Boolean)
    .map((apiUrl) => new URL(apiUrl, self.location.origin).origin),
)

function logLifecycle(message, data) {
  if (import.meta.env.DEV) {
    console.info(`[eShop PWA] ${message}`, data ?? '')
  }
}

function isApiRequest(url) {
  return API_ORIGINS.has(url.origin)
}

function hasAuthorization(request) {
  return request.headers.has('Authorization')
}

function isSameOriginOrCatalogImage(url) {
  const catalogOrigin = import.meta.env.VITE_CATALOG_API_URL
    ? new URL(import.meta.env.VITE_CATALOG_API_URL, self.location.origin).origin
    : null

  return url.origin === self.location.origin || url.origin === catalogOrigin
}

self.addEventListener('install', (event) => {
  logLifecycle('install', event)
})

self.addEventListener('activate', (event) => {
  logLifecycle('activate', event)
  event.waitUntil(
    caches.keys().then((cacheNames) =>
      Promise.all(
        cacheNames
          .filter((cacheName) => cacheName.startsWith(`${APP_PREFIX}-obsolete-`))
          .map((cacheName) => caches.delete(cacheName)),
      ),
    ),
  )
})

self.addEventListener('fetch', (event) => {
  if (event.request.method === 'GET') {
    logLifecycle('fetch', event.request.url)
  }
})

self.addEventListener('message', (event) => {
  const messageType = event.data?.type

  if (messageType === 'SKIP_WAITING') {
    logLifecycle('skip waiting requested')
    self.skipWaiting()
  }

  if (messageType === 'PING') {
    event.source?.postMessage({ type: 'PONG' })
  }
})

self.addEventListener('redundant', (event) => {
  logLifecycle('redundant', event)
})

precacheAndRoute(PRECACHE_MANIFEST)
cleanupOutdatedCaches()
clientsClaim()

registerRoute(
  ({ url }) => isApiRequest(url),
  new NetworkOnly({
    cacheName: `${APP_PREFIX}-api-network-only`,
  }),
)

;['POST', 'PUT', 'PATCH', 'DELETE'].forEach((method) => {
  registerRoute(
    ({ request }) => request.method === method,
    new NetworkOnly({
      cacheName: `${APP_PREFIX}-mutations-network-only`,
    }),
    method,
  )
})

registerRoute(
  ({ request, url }) =>
    request.method === 'GET' &&
    url.origin === self.location.origin &&
    ['image', 'font'].includes(request.destination),
  new CacheFirst({
    cacheName: `${APP_PREFIX}-static-assets`,
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({
        maxEntries: 60,
        maxAgeSeconds: 60 * 60 * 24 * 90,
        purgeOnQuotaError: true,
      }),
    ],
  }),
)

registerRoute(
  ({ request, url }) =>
    request.method === 'GET' &&
    request.destination === 'image' &&
    !hasAuthorization(request) &&
    isSameOriginOrCatalogImage(url),
  new StaleWhileRevalidate({
    cacheName: `${APP_PREFIX}-product-images`,
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({
        maxEntries: 80,
        maxAgeSeconds: 60 * 60 * 24 * 30,
        purgeOnQuotaError: true,
      }),
    ],
  }),
)

const hasOfflineFallbackInPrecache = PRECACHE_MANIFEST.some((entry) => {
  const url = typeof entry === 'string' ? entry : entry.url

  return url === OFFLINE_URL || url === OFFLINE_URL.slice(1)
})

const navigationHandler = hasOfflineFallbackInPrecache
  ? createHandlerBoundToURL(OFFLINE_URL)
  : async () => {
      const cachedResponse = await caches.match(OFFLINE_URL)

      return cachedResponse ?? fetch(OFFLINE_URL)
    }

registerRoute(
  new NavigationRoute(
    async ({ event }) => {
      try {
        return await new NetworkFirst({
          cacheName: `${APP_PREFIX}-navigation`,
          networkTimeoutSeconds: 4,
          plugins: [
            new CacheableResponsePlugin({ statuses: [200] }),
            new ExpirationPlugin({
              maxEntries: 12,
              maxAgeSeconds: 60 * 60 * 24 * 7,
            }),
          ],
        }).handle({ event, request: event.request })
      } catch {
        return navigationHandler({ event, request: event.request })
      }
    },
    {
      denylist: [/^\/api\//, /^\/auth\//],
    },
  ),
)
