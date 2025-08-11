const CACHE_NAME = 'my-tasks-cache-v1';

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      // Pre-cache the main app shell and icons
      return cache.addAll([
        '/',
        '/index.html',
        '/icon-192.png',
        '/icon-512.png'
      ]);
    })
  );
});

self.addEventListener('fetch', event => {
  event.respondWith(
    caches.match(event.request).then(response => {
      // Cache hit - return response
      if (response) {
        return response;
      }

      return fetch(event.request).then(fetchResponse => {
        // Check if we received a valid response to cache
        if (!fetchResponse || fetchResponse.status !== 200) {
          return fetchResponse;
        }

        // We need to clone the response because it's a stream.
        const responseToCache = fetchResponse.clone();

        caches.open(CACHE_NAME).then(cache => {
          // We don't cache POST requests or chrome-extension URLs
          if (event.request.method !== 'POST' && !event.request.url.startsWith('chrome-extension://')) {
             cache.put(event.request, responseToCache);
          }
        });

        return fetchResponse;
      });
    })
  );
});

self.addEventListener('activate', event => {
    const cacheWhitelist = [CACHE_NAME];
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.map(cacheName => {
                    if (cacheWhitelist.indexOf(cacheName) === -1) {
                        return caches.delete(cacheName);
                    }
                })
            );
        })
    );
});
