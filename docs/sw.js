// Only handle course page navigations. Downloads and external tools use the network.
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (
    request.mode !== "navigate" ||
    request.method !== "GET" ||
    !url.href.startsWith(self.registration.scope) ||
    !(url.pathname.endsWith("/") || url.pathname.endsWith(".html"))
  ) {
    return;
  }

  event.respondWith(
    fetch(request).catch(
      () =>
        new Response(
          `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Offline · Free Campus Python</title>
<style>
  :root { color-scheme: light dark; font: 1.125rem/1.5 system-ui, sans-serif; }
  main { max-width: 32rem; margin: 12vh auto; padding: 1rem; }
</style>
<main>
  <p>Free Campus Python</p>
  <h1>You’re offline</h1>
  <p>Reconnect to the internet to open this page.</p>
  <a href="">Try again</a>
</main>
</html>`,
          {
            status: 503,
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "no-store",
            },
          },
        ),
    ),
  );
});
