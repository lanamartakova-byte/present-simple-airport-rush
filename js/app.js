(function (app) {
  'use strict';
  if (app.initialized) return;
  app.initialized = true;
  const container = document.getElementById('screen');
  const shell = document.querySelector('.app-shell');
  const audioToggle = document.getElementById('audio-toggle');
  const audioPanel = document.getElementById('audio-panel');
  // Pointer/touch interaction within the iframe unlocks music without autoplay.
  document.addEventListener('pointerdown', () => app.audio.unlock(), { passive: true });
  function setAudioPanel(open) {
    audioPanel.hidden = !open;
    audioToggle.setAttribute('aria-expanded', String(open));
  }
  audioToggle.addEventListener('click', function (event) {
    event.stopPropagation();
    setAudioPanel(audioPanel.hidden);
  });
  // Capture outside clicks even when a suitcase handles its own click event.
  document.addEventListener('click', function (event) {
    if (!audioPanel.contains(event.target) && !audioToggle.contains(event.target)) setAudioPanel(false);
  }, true);
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !audioPanel.hidden) {
      setAudioPanel(false);
      audioToggle.focus();
    }
  });
  function fitViewport() {
    const width = document.documentElement.clientWidth || window.innerWidth;
    const height = document.documentElement.clientHeight || window.innerHeight;
    if (!(width > 0 && height > 0)) return;
    const scale = Math.min(width / 1440, height / 810);
    shell.style.setProperty('--game-scale', scale);
  }
  window.addEventListener('resize', fitViewport);
  fitViewport();
  const screens = new Map();
  let cleanup;
  let navigationRequest = 0;
  app.router = {
    register(id, render) { screens.set(id, render); },
    show(id, focus = true) {
      const render = screens.get(id);
      if (!render) return;
      const request = ++navigationRequest;
      function display() {
        if (request !== navigationRequest) return;
        if (typeof cleanup === 'function') cleanup();
        shell.dataset.scene = id;
        cleanup = render(container);
        container.dataset.screen = id;
        if (focus) container.querySelector('h1')?.focus({ preventScroll: true });
        app.resources.displayed(shell).then(() => { if (window.airportStartup) window.airportStartup.ready(); });
      }
      const backgrounds = {
        home: 'assets/images/airport_home.webp',
        checkin: 'assets/images/airport_checkin.webp?v=1e3a3443dc14',
        security: 'assets/images/airport_security.webp',
        questions: 'assets/images/airport_terminal.webp',
        final: 'assets/images/airport_terminal.webp'
      };
      app.resources.guard('navigation-' + request, () => app.resources.load(backgrounds[id]),
        () => request === navigationRequest).then(ok => { if (ok) display(); });
    }
  };
  app.router.register('home', app.ui.home);
  app.data.games.forEach(game => {
    app.router.register(game.id, container => app.ui.placeholder(container, game));
  });
  app.router.register('checkin', app.checkin.render);
  const securityDebug = new URLSearchParams(window.location.search);
  const questionsDebug = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname) && securityDebug.get('debug') === 'questions';
  let questionsDebugStep = questionsDebug ? securityDebug.get('step') || 1 : 1;
  app.router.register('questions', container => {
    const start = questionsDebugStep;
    questionsDebugStep = 1;
    return app.questions.render(container, start);
  });
  app.router.register('final', app.gateFinal.render);
  app.router.register('security', container => app.security.render(container,
    securityDebug.get('debug') === 'security' ? securityDebug.get('step') : 1));

  document.addEventListener('click', function (event) {
    const mute = event.target.closest('[data-mute]');
    if (mute) {
      app.audio.toggleMute(mute.dataset.mute);
      app.ui.syncAudio(mute.dataset.mute);
    }
    // Apply a first-click mute before attempting to start music.
    app.audio.unlock();
    const route = event.target.closest('[data-screen]');
    if (route && route !== container) app.router.show(route.dataset.screen);
    if (event.target.closest('button')) app.audio.playEffect('click');
  });
  document.addEventListener('keydown', function (event) {
    if (!['Enter', ' ', 'Tab', 'Escape'].includes(event.key)) app.audio.unlock();
  });
  ['music', 'sfx'].forEach(channel => {
    document.getElementById(`${channel}-volume`).addEventListener('input', function (event) {
      app.audio.setVolume(channel, event.target.value);
      app.audio.unlock();
    });
    app.ui.syncAudio(channel);
  });
  if (window.airportStartup) window.airportStartup.ready();
  app.router.show(['checkin', 'checkin-last'].includes(securityDebug.get('debug')) ? 'checkin' : securityDebug.get('debug') === 'final' ? 'final' : questionsDebug ? 'questions' : ['security', 'security-last'].includes(securityDebug.get('debug')) ? 'security' : 'home', false);
}(window.AirportRush));
