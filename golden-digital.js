/* Decorative motion never starts audio or changes content access. */
(() => {
  'use strict';
  const root = document.documentElement;
  const button = document.querySelector('.digital-motion-control');
  if (!button) return;
  const key = 'goldenrama440-motion-paused';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = false;
  try { paused = localStorage.getItem(key) === '1'; } catch {}
  const icon = running => running
    ? '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>'
    : '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4v16l13-8z"/></svg>';
  function update() {
    const running = !paused && !reduced.matches;
    root.dataset.goldenMotion = running ? 'running' : 'paused';
    button.hidden = reduced.matches;
    button.setAttribute('aria-label', running ? 'Pause visual motion' : 'Resume visual motion');
    button.title = running ? 'Pause visual motion' : 'Resume visual motion';
    button.innerHTML = icon(running);
    window.dispatchEvent(new CustomEvent('golden:motionchange'));
  }
  button.addEventListener('click', () => {
    paused = !paused;
    try { localStorage.setItem(key, paused ? '1' : '0'); } catch {}
    update();
  });
  reduced.addEventListener('change', update);
  update();
})();
