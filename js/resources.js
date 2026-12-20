(function (app) {
  'use strict';
  const deadline = 12000;
  const cache = new Map();
  const queue = [];
  const prepared = new Map();
  let active = 0;
  const decodedElements = new WeakMap();
  const canonical = url => new URL(url, document.baseURI || location.href).href;
  // Every slot settles exactly once, including a stalled decode or late load event.
  function image(picture, url, retry) {
    const source = canonical(url);
    const previous = decodedElements.get(picture);
    if (previous && previous.source === source &&
        (!previous.ready || (picture.complete && picture.naturalWidth))) return previous.promise;
    const record = { source, ready: false };
    const promise = new Promise((resolve, reject) => {
      let settled = false;
      let decoding = false;
      const finish = error => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        picture.removeEventListener('load', loaded);
        picture.removeEventListener('error', failed);
        if (error) { decodedElements.delete(picture); reject(error); }
        else { record.ready = true; resolve(); }
      };
      const failed = () => finish(new Error('Artwork unavailable'));
      const loaded = () => {
        if (!picture.naturalWidth) return failed();
        if (decoding || settled) return;
        decoding = true;
        if (picture.decode) picture.decode().then(() => finish(), failed);
        else finish();
      };
      const timer = setTimeout(failed, deadline);
      picture.addEventListener('load', loaded);
      picture.addEventListener('error', failed);
      if (retry) { picture.removeAttribute('src'); picture.src = url; }
      else if (!picture.getAttribute('src')) picture.src = url;
      if (picture.complete) loaded();
    });
    record.promise = promise;
    decodedElements.set(picture, record);
    promise.catch(() => { if (decodedElements.get(picture) === record) decodedElements.delete(picture); });
    return promise;
  }
  function pump() {
    while (active < 3 && queue.length) {
      const entry = queue.shift();
      active++;
      image(entry.picture, entry.url, false).then(entry.resolve, error => {
        cache.delete(entry.url); prepared.delete(entry.url); entry.reject(error);
      }).finally(() => { active--; pump(); });
    }
  }
  function load(url) {
    url = canonical(url);
    if (!cache.has(url)) {
      const entry = { url, picture: new Image() };
      prepared.set(url, entry.picture);
      const promise = new Promise((resolve, reject) => Object.assign(entry, { resolve, reject }));
      cache.set(url, promise); queue.push(entry); pump();
    }
    return cache.get(url);
  }
  const tasks = new Map();
  let panel;
  let panelTimer;
  const feedbackDelay = 750;
  document.addEventListener('keydown', event => {
    if (tasks.size && panel && !panel.contains(event.target)) {
      event.preventDefault(); event.stopPropagation();
      const retry = panel.querySelector('button');
      if (!retry.hidden) retry.focus();
    }
  }, true);
  function updatePanel() {
    clearTimeout(panelTimer);
    const pending = Array.from(tasks.values());
    const reportable = pending.some(task => task.failed || Date.now() - task.started >= feedbackDelay);
    if (!reportable) {
      if (panel) panel.remove(); panel = null;
      if (pending.length) panelTimer = setTimeout(updatePanel,
        Math.max(1, feedbackDelay - Math.max(...pending.map(task => Date.now() - task.started))));
      return;
    }
    if (!panel) {
      panel = document.createElement('div');
      panel.className = 'resource-recovery';
      panel.innerHTML = '<div role="status"><p></p><button type="button">Retry</button></div>';
      panel.addEventListener('click', event => {
        if (event.target.tagName === 'BUTTON') tasks.forEach(task => { if (task.failed) task.run(); });
      });
      document.body.append(panel);
    }
    const failed = Array.from(tasks.values()).some(task => task.failed);
    panel.querySelector('p').textContent = failed ? 'Artwork could not be loaded. Your progress is kept. Please retry.' : 'Loading artwork…';
    panel.querySelector('button').hidden = !failed;
  }
  function guard(key, work, valid = () => true) {
    // Replacing a scene invalidates its old continuation without resetting state.
    if (tasks.has(key)) return tasks.get(key).promise;
    const task = { failed: false };
    task.promise = new Promise(resolve => { task.resolve = resolve; });
    task.run = async function () {
      task.failed = false; task.started = Date.now(); updatePanel();
      for (let attempt = 0; attempt < 2; attempt++) {
        if (!valid()) break;
        try {
          await work(attempt > 0);
          tasks.delete(key); updatePanel(); task.resolve(valid()); return;
        } catch (_) { /* Retry only unresolved images; never reset the scene. */ }
      }
      if (!valid()) { tasks.delete(key); updatePanel(); task.resolve(false); }
      else { task.failed = true; updatePanel(); }
    };
    tasks.set(key, task);
    task.run();
    return task.promise;
  }
  function visible(element) {
    for (let node = element; node && node !== document.body; node = node.parentElement) {
      // A hidden walking frame is required for the immediately following movement.
      if (node.hidden && !node.classList.contains('questions-traveler-walking')) return false;
      if (getComputedStyle(node).display === 'none' && !node.classList.contains('questions-traveler-walking')) return false;
    }
    return true;
  }
  function displayed(root) {
    return guard(root, async retry => {
      const jobs = [];
      [root, ...root.querySelectorAll('*')].forEach(element => {
        if (!visible(element)) return;
        if (element.tagName === 'IMG') {
          jobs.push(image(element, element.getAttribute('src'), retry));
        }
        const background = getComputedStyle(element).backgroundImage;
        const urls = background.matchAll(/url\(["']?([^"')]+)["']?\)/g);
        for (const match of urls) jobs.push(load(match[1]));
      });
      await Promise.all(jobs);
    }, () => root.isConnected);
  }
  function artwork(url) {
    const source = canonical(url);
    load(source).catch(() => {});
    // Reuse the decoded preload element itself, including on later rotations.
    const ready = prepared.get(source);
    const picture = ready && !ready.isConnected ? ready : new Image();
    if (!picture.getAttribute('src')) picture.src = url;
    return picture;
  }
  function preload(urls) {
    // Warm only the chosen mini-game after its first task has had a chance to paint.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      Array.from(new Set(urls)).forEach(url => load(url).catch(() => {}));
    }));
  }
  app.resources = { load, image, guard, displayed, preload, artwork };
}(window.AirportRush));
