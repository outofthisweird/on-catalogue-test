let registered = false;

/** Registered manually (vite.config.ts: injectRegister false) so precaching starts after the first pages are ready */
export function registerServiceWorker() {
  if (registered || !import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  registered = true;
  // A page served by an older worker reloads once the new one takes over (skipWaiting +
  // clientsClaim), so a plain refresh lands on the new build instead of the cached one
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    window.location.reload();
  });
  navigator.serviceWorker
    .register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL })
    .then((reg) => {
      // The store iPad can stay open for days: look for a new deploy every 30 minutes
      window.setInterval(() => reg.update().catch(() => {}), 30 * 60_000);
    })
    .catch(() => {});
}
