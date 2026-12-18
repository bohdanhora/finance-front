self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
    if (event.request.mode !== "navigate") return;
    event.respondWith(fetch(event.request));
});

self.addEventListener("push", (event) => {
    let payload = {};
    try {
        payload = event.data ? event.data.json() : {};
    } catch {
        payload = { body: event.data ? event.data.text() : "" };
    }

    event.waitUntil(
        self.registration.showNotification(payload.title || "Finance", {
            body: payload.body || "",
            icon: "/icon-192.png",
            badge: "/icon-192.png",
            tag: payload.tag || "finance",
            data: { url: payload.url || "/" },
        }),
    );
});

self.addEventListener("notificationclick", (event) => {
    event.notification.close();
    const url = new URL(event.notification.data?.url || "/", self.location.origin).href;

    event.waitUntil(
        self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
            const open = windows.find((client) => client.url.startsWith(self.location.origin));
            if (open) {
                open.navigate(url).catch(() => undefined);
                return open.focus();
            }
            return self.clients.openWindow(url);
        }),
    );
});
