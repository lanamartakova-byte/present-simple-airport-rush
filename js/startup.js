/* Independent ES5 watchdog: also runs when a deferred game script cannot parse. */
(function () {
  if (window.airportStartup) return;
  var ready = false, panel;
  function failure() {
    if (ready || panel) return;
    panel = document.createElement('div');
    panel.style.cssText = 'position:fixed;inset:0;z-index:10000;background:#e9edef;color:#172c35;padding:32px;font:18px Arial';
    panel.innerHTML = '<p>The game could not start. Check your connection and use a current browser.</p><button type="button">Retry</button>';
    panel.getElementsByTagName('button')[0].onclick = function () { location.reload(); };
    (document.body || document.documentElement).appendChild(panel);
  }
  var timer = setTimeout(failure, 35000);
  window.addEventListener('error', function (event) {
    if (!ready && (event.target.tagName === 'SCRIPT' || event.target.tagName === 'LINK')) failure();
  }, true);
  window.airportStartup = { ready: function () { if (panel) return; ready = true; clearTimeout(timer); if (panel) panel.remove(); } };
}());
