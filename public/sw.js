// public/sw.js

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  console.log("🔥 [Service Worker] Push Received!");
  
  if (!event.data) {
    console.log("❌ [Service Worker] No data in push event.");
    return;
  }

  let data = {
    title: "CareerSync AI",
    body: "You have a new interview update.",
    url: "/dashboard",
  };

  try {
    const parsed = event.data.json();
    console.log("✅ [Service Worker] Push Data:", parsed);
    data = {
      title: typeof parsed.title === "string" ? parsed.title : data.title,
      body: typeof parsed.body === "string" ? parsed.body : data.body,
      url: typeof parsed.url === "string" && parsed.url.startsWith("/") ? parsed.url : "/dashboard",
    };
  } catch (err) {
    console.error("❌ [Service Worker] JSON parse failed:", err);
    console.log("⚠️ [Service Worker] JSON parse failed, using text.");
    const text = event.data.text();
    if (text) data.body = text;
  }

  const options = {
    body: data.body,
    tag: "careersync-interview-reminder",
    renotify: true,
    data: {
      url: data.url,
    },
  };

  event.waitUntil(self.registration.showNotification(data.title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetPath = event.notification.data?.url || "/dashboard";
  const targetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.startsWith(self.location.origin) && "focus" in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});