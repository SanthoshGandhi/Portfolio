(() => {
  const root = document.documentElement;
  if (!root.classList.contains('intro-active')) return;
  const overlay = document.querySelector('#site-intro');
  const video = overlay.querySelector('video');
  const skip = overlay.querySelector('button');
  const page = [...document.body.children].filter(el => el !== overlay && el.matches('a,header,main,footer'));
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  // Keep every rendered device pixel within the source budget; no upscaling on
  // retina/ultrawide displays. CSS container units handle the remaining fit.
  function updatePixelBudget() {
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    overlay.style.setProperty('--intro-source-cap', (2172 / dpr) + 'px');
  }
  updatePixelBudget();
  window.addEventListener('resize', updatePixelBudget, {passive:true});
  let finished = false, cleaned = false, startTimeout, endTimeout, cleanupTimeout;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    window.removeEventListener('resize', updatePixelBudget);
    clearTimeout(cleanupTimeout);
    clearTimeout(window.introGuard);
    const shouldRestoreFocus = document.activeElement === skip;
    root.classList.remove('intro-active','intro-revealing');
    overlay.hidden = true;
    page.forEach(el => { el.inert = false; });
    video.pause();
    video.removeAttribute('src');
    video.load();
    document.removeEventListener('keydown', onKey);
    motion.removeEventListener('change', onMotion);
    if (shouldRestoreFocus) {
      const title = document.querySelector('.hero h1');
      title.setAttribute('tabindex', '-1');
      title.focus({preventScroll:true});
    }
  };
  const finish = (immediate = false, skipped = false) => {
    if (finished) { if (immediate) cleanup(); return; }
    finished = true;
    clearTimeout(startTimeout);
    clearTimeout(endTimeout);
    if (immediate) return cleanup();
    if (skipped) overlay.classList.add('is-skip');
    root.classList.add('intro-revealing');
    overlay.classList.add('is-leaving');
    const onFade = event => {
      if (event.target === overlay && event.propertyName === 'opacity') {
        overlay.removeEventListener('transitionend', onFade);
        cleanup();
      }
    };
    overlay.addEventListener('transitionend', onFade);
    cleanupTimeout = setTimeout(cleanup, 1150);
  };
  function onKey(event) {
    if (event.key === 'Escape') finish(true);
    else if (event.key === 'Tab' && !finished) {
      event.preventDefault();
      skip.focus();
    }
  }
  function onMotion(event) { if (event.matches) finish(true); }
  clearTimeout(window.introGuard);
  if (motion.matches) return finish(true);
  overlay.hidden = false;
  page.forEach(el => { el.inert = true; });
  try { sessionStorage.setItem('ant-intro-film-v3','1'); } catch (_) {}
  skip.addEventListener('click', () => finish(true));
  document.addEventListener('keydown', onKey);
  motion.addEventListener('change', onMotion);
  video.muted = true;
  video.defaultMuted = true;
  video.addEventListener('playing', () => { clearTimeout(startTimeout); clearTimeout(endTimeout); endTimeout = setTimeout(() => finish(), 6100); overlay.classList.add('is-playing'); }, {once:true});
  video.addEventListener('timeupdate', () => { if (video.currentTime >= 3.9) overlay.classList.add('is-credit'); });
  video.addEventListener('ended', () => finish(), {once:true});
  video.addEventListener('error', () => finish(true), {once:true});
  // Never block the actual portfolio for a slow or failed video.
  startTimeout = setTimeout(() => finish(true), 3000);
  endTimeout = setTimeout(() => finish(true), 9000);
  const formats = [
    ['video/webm; codecs="vp8"', 'assets/intro.webm?v=2172'],
    ['video/mp4', 'assets/intro.mp4?v=2172']
  ];
  const selected = formats.find(([type]) => video.canPlayType(type));
  if (!selected) return finish(true);
  video.src = selected[1];
  video.play().catch(() => finish(true));
})();
