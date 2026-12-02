/* Service worker do SmartSub: recebe os avisos de renovação (push) e abre a assinatura ao tocar. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let dados = { title: "SmartSub", body: "Você tem uma renovação chegando.", url: "/", tag: "smartsub" };
  try {
    dados = { ...dados, ...event.data.json() };
  } catch {}
  event.waitUntil(
    self.registration.showNotification(dados.title, {
      body: dados.body,
      tag: dados.tag,
      icon: "/icones/icone-192.png",
      badge: "/icones/badge-96.png",
      data: { url: dados.url },
      actions: [
        { action: "cancelar", title: "Ver como cancelar" },
        { action: "manter", title: "Vou manter" },
      ],
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  if (event.action === "manter") return;
  const base = (event.notification.data && event.notification.data.url) || "/";
  const url = event.action === "cancelar" ? `${base}#cancelar` : base;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((janelas) => {
      for (const j of janelas) {
        if ("focus" in j) {
          j.navigate(url);
          return j.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});

// Necessário para o navegador oferecer a instalação como app.
self.addEventListener("fetch", () => {});
