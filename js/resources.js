(function (app) {
  'use strict';
  const deadline = 12000;
  const cache = new Map();
  const queue = [];
  let active = 0;
  // Every slot settles exactly once, including a stalled decode or late load event.
  function image(picture, url, retry) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const finish = error => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        picture.removeEventListener('load', loaded);
        picture.removeEventListener('error', failed);
        error ? reject(error) : resolve();
      };
      const failed = () => finish(new Error('Artwork unavailable'));
      const loaded = () => {
        if (!picture.naturalWidth) return failed();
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
  }
  function pump() {
    while (active < 3 && queue.length) {
      const entry = queue.shift();
      active++;
      image(new Image(), entry.url, false).then(entry.resolve, error => {
        cache.delete(entry.url); entry.reject(error);
      }).finally(() => { active--; pump(); });
    }
  }
  function load(url) {
    if (!cache.has(url)) {
      const entry = { url };
      const promise = new Promise((resolve, reject) => Object.assign(entry, { resolve, reject }));
      cache.set(url, promise); queue.push(entry); pump();
    }
    return cache.get(url);
  }
  const tasks = new Map();
  let panel;
  document.addEventListener('keydown', event => {
    if (tasks.size && panel && !panel.contains(event.target)) {
      event.preventDefault(); event.stopPropagation();
      const retry = panel.querySelector('button');
      if (!retry.hidden) retry.focus();
    }
  }, true);
  function updatePanel() {
    if (!tasks.size) { if (panel) panel.remove(); panel = null; return; }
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
      task.failed = false; updatePanel();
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
    const checked = new WeakSet();
    return guard(root, async retry => {
      const jobs = [];
      [root, ...root.querySelectorAll('*')].forEach(element => {
        if (!visible(element)) return;
        if (element.tagName === 'IMG' && !checked.has(element)) {
          jobs.push(image(element, element.getAttribute('src'), retry).then(() => checked.add(element)));
        }
        const background = getComputedStyle(element).backgroundImage;
        const urls = background.matchAll(/url\(["']?([^"')]+)["']?\)/g);
        for (const match of urls) jobs.push(load(match[1]));
      });
      await Promise.all(jobs);
    }, () => root.isConnected);
  }
  app.resources = { load, image, guard, displayed };
}(window.AirportRush));
