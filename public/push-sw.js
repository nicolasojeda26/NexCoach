/* Notificaciones push de NexCoach (las importa el service worker de la app).
   El servidor manda mensajes de Firebase Cloud Messaging con "notification" y "data.tab". */
self.addEventListener('push', (event) => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch (e) { payload = { notification: { body: event.data && event.data.text() } }; }
  const n = payload.notification || {};
  const data = payload.data || {};
  const title = n.title || data.title || 'NexCoach';
  event.waitUntil(self.registration.showNotification(title, {
    body: n.body || data.body || '',
    icon: '/icons/icon-192.png',
    badge: '/icons/monochrome-96.png',
    tag: data.tag || undefined,
    data: { tab: data.tab || '' }
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const tab = event.notification.data && event.notification.data.tab;
  const url = tab ? `/?tab=${encodeURIComponent(tab)}` : '/';
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = all.find(c => new URL(c.url).origin === self.location.origin);
    if (open) { open.postMessage({ type: 'open-tab', tab }); return open.focus(); }
    return self.clients.openWindow(url);
  })());
});
