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
  // `updateViaCache: 'none'` prevents Safari from holding GitHub Pages' 10-minute HTTP cache
  // on sw.js when checking for fresh deploys.
  navigator.serviceWorker
    .register(`${import.meta.env.BASE_URL}sw.js`, {
      scope: import.meta.env.BASE_URL,
      updateViaCache: 'none',
    })
    .then((reg) => {
      const checkUpdate = () => reg.update().catch(() => {});
      checkUpdate();
      // Check when the user returns to the Safari tab or unlocks the store iPad
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') checkUpdate();
      });
      // The store iPad can stay open for days: look for a new deploy every 30 minutes
      window.setInterval(checkUpdate, 30 * 60_000);
    })
    .catch(() => {});
}
