// saves the site on your device, so it opens fast and still works with no signal
const openCache = () => caches.open('music-galaxy');

async function save(request, response) {
  const saved = await openCache();
  const path = new URL(request.url).pathname;
  for (const old of await saved.keys()) {
    if (new URL(old.url).pathname === path) {
      await saved.delete(old);
    }
  }
  await saved.put(request, response);
}

async function answer(event) {
  const saved = await openCache();
  const old = await saved.match(event.request);
  // the ?v= part changes whenever the file does
  if (old && event.request.url.includes('?v=')) {
    return old;
  }
  try {
    // the page itself always gets checked, so updates show up on the next refresh
    const fresh = await fetch(event.request, event.request.mode === 'navigate' ? { cache: 'no-cache' } : {});
    if (fresh.ok) {
      event.waitUntil(save(event.request, fresh.clone()));
    }
    return fresh;
  } catch (error) {
    if (old) {
      return old;
    }
    throw error;
  }
}

self.addEventListener('fetch', event => {
  if (event.request.method === 'GET' && new URL(event.request.url).origin === location.origin) {
    event.respondWith(answer(event));
  }
});
