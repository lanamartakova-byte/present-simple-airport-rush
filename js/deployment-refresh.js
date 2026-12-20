(function () {
  'use strict';
  const runningVersion = document.querySelector('meta[name="airport-build"]')?.content;
  if (!runningVersion) return;
  let pendingVersion, checking = false, lastCheck = 0, retries = 0, retryTimer;
  const storageKey = 'airport-refresh-attempt';
  let attempted;
  try { attempted = sessionStorage.getItem(storageKey); } catch (_) {}
  function applyWhenHome() {
    if (!pendingVersion || document.visibilityState !== 'visible' || document.getElementById('screen')?.dataset.screen !== 'home') return;
    // Storage plus a URL marker covers restricted third-party storage too.
    const url = new URL(location.href);
    if (attempted === pendingVersion || url.searchParams.get('airport-update') === pendingVersion) return;
    attempted = pendingVersion;
    try { sessionStorage.setItem(storageKey, attempted); } catch (_) {}
    url.searchParams.set('airport-update', pendingVersion);
    location.replace(url.href);
  }
  function manifest() {
    return new Promise((resolve, reject) => {
      const controller = window.AbortController ? new AbortController() : null;
      let settled = false;
      const finish = (error, value) => {
        if (settled) return;
        settled = true; clearTimeout(timer);
        error ? reject(error) : resolve(value);
      };
      const timer = setTimeout(() => { if (controller) controller.abort(); finish(new Error('Timed out')); }, 8000);
      const url = new URL('release.json', location.href);
      url.searchParams.set('check', Date.now() + '-' + Math.random().toString(36).slice(2));
      fetch(url, { cache:'no-store', signal:controller ? controller.signal : undefined })
        .then(response => { if (!response.ok) throw new Error('Unavailable'); return response.json(); })
        .then(value => finish(null, value), error => finish(error));
    });
  }
  async function checkRelease(retry = false) {
    if (checking || (!retry && Date.now() - lastCheck < 30000)) return;
    checking = true; lastCheck = Date.now();
    clearTimeout(retryTimer);
    try {
      const release = await manifest();
      if (!/^[a-f0-9]{16}$/.test(release.version)) throw new Error('Invalid release');
      retries = 0;
      if (release.version !== runningVersion) { pendingVersion = release.version; applyWhenHome(); }
    } catch (_) {
      if (retries++ < 2) retryTimer = setTimeout(() => { if (document.visibilityState === 'visible') checkRelease(true); }, 5000);
    } finally { checking = false; }
  }
  function resumed() { retries = 0; applyWhenHome(); checkRelease(); }
  window.addEventListener('pageshow', event => { if (event.persisted) resumed(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') resumed(); else clearTimeout(retryTimer); });
  window.addEventListener('focus', resumed);
  const screen = document.getElementById('screen');
  if (screen) new MutationObserver(applyWhenHome).observe(screen, { attributes:true, attributeFilter:['data-screen'] });
}());
