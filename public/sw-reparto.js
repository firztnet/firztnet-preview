// Firztnet · App de reparto: avisos de pedidos nuevos en el móvil (aunque la app esté cerrada).
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { titulo: "Firztnet", texto: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.titulo || "Pedido nuevo", {
    body: d.texto || "", tag: d.tag || "pedido", renotify: true, icon: "/icon-192.png", badge: "/icon-192.png",
    vibrate: [200, 100, 200], data: { url: d.url || "/reparto" },
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/reparto";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((ventanas) => {
    for (const v of ventanas) { if (v.url.includes("/reparto") && "focus" in v) return v.focus(); }
    return self.clients.openWindow(url);
  }));
});
