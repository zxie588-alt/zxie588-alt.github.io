// A single moving mark follows the navigation. Section changes use the same mark.
(() => {
  const nav = document.querySelector('.nav-links');
  const root = document.documentElement;
  if (!nav || navigator.connection?.saveData || /2g/.test(navigator.connection?.effectiveType)) return;

  const links = [...nav.querySelectorAll('a')];
  const sections = document.body.matches('.portfolio-home')
    ? links.map(a => document.querySelector(a.hash || '#projects')) : [];
  let current = nav.querySelector('.nav-current');
  let observer;

  // Roll the label using its text shadow, keeping a single accessible link name.
  for (const link of links) {
    const mask = document.createElement('span'), ink = document.createElement('span');
    ink.append(...link.childNodes);
    mask.append(ink);
    link.append(mask);
  }
  nav.classList.add('tracked');
  function mark() {
    const link = nav.querySelector('a:focus-visible') || nav.querySelector('a:hover') || current;
    if (link) {
      const width = link.offsetWidth;
      nav.style.setProperty('--centre', (link.offsetLeft + width / 2) + 'px');
      nav.style.setProperty('--span', (width / 64).toFixed(3));
    }
    nav.classList.toggle('marked', !!link);
  }
  function observe() {
    observer?.disconnect();
    if (!sections.length || !window.IntersectionObserver) return;
    const cut = Math.round(Math.min(innerHeight * .66, sections.at(-1)?.offsetHeight || innerHeight));
    observer = new IntersectionObserver(() => {
      const line = innerHeight - cut + 1;
      let active = null;
      sections.forEach((section, i) => {
        if (section && section.getBoundingClientRect().top <= line) active = links[i];
      });
      if (active === current) return;
      current?.classList.remove('nav-current');
      current = active;
      current?.classList.add('nav-current');
      mark();
    }, {rootMargin:'0px 0px -' + cut + 'px 0px'});
    for (const section of sections) if (section) observer.observe(section);
  }
  for (const link of links) link.addEventListener('pointerenter', mark);
  for (const event of ['pointerleave','focusin','focusout']) nav.addEventListener(event, mark);
  window.addEventListener('resize', observe);
  if (window.ResizeObserver) new ResizeObserver(mark).observe(nav);
  observe();
  mark();

  // No cursor replacement, drawing surface or idle animation loop.
  const mouse = matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference) and (forced-colors:none)');
  let remove;
  function install() {
    remove?.();
    if (!mouse.matches || root.classList.contains('light-motion')) return;
    const aura = document.createElement('div');
    aura.className = 'pointer-aura';
    aura.setAttribute('aria-hidden','true');
    document.body.append(aura);
    const events = new AbortController();
    const options = {passive:true, signal:events.signal};
    let frame, idle, x, y, target, visible = false;
    function hide() {
      cancelAnimationFrame(frame);
      frame = 0;
      target = null;
      if (!visible) return;
      clearTimeout(idle);
      visible = false;
      aura.classList.remove('visible','glide');
    }
    function paint() {
      frame = 0;
      if (root.classList.contains('light-motion')) return remove();
      if (document.hidden || root.classList.contains('studio-open') ||
          target.closest('input,textarea,select,[contenteditable],video,canvas,.model-stage,.assembly-surface,.site-header,dialog')) {
        hide();
        return;
      }
      aura.classList.toggle('over', !!target.closest('a,button:enabled,summary,[role="button"]'));
      aura.classList.toggle('glide', visible);
      aura.style.transform = 'translate(' + x + 'px,' + y + 'px)';
      if (!visible) aura.classList.add('visible');
      visible = true;
      clearTimeout(idle);
      idle = setTimeout(hide, 850);
    }
    document.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || e.buttons) return hide();
      x = e.clientX;
      y = e.clientY;
      target = e.target;
      if (!frame) frame = requestAnimationFrame(paint);
    }, options);
    for (const event of ['pointerdown','pointercancel','pointerleave','visibilitychange','keydown','scroll'])
      document.addEventListener(event, hide, options);
    window.addEventListener('blur', hide, options);
    remove = () => { hide(); events.abort(); aura.remove(); remove = null; };
  }
  mouse.addEventListener('change', install);
  install();
})();
