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

  // One frame handles both the active card and a short, bounded SVG stroke.
  const mouse = matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference) and (forced-colors:none)');
  let remove;
  function install() {
    remove?.();
    if (!mouse.matches || root.classList.contains('light-motion')) return;
    const events = new AbortController();
    const options = {passive:true, signal:events.signal};
    const trail = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    trail.setAttribute('aria-hidden','true');
    trail.setAttribute('class','pointer-trail');
    trail.setAttribute('width','240');
    trail.setAttribute('height','240');
    trail.innerHTML = '<defs><radialGradient id="wake" gradientUnits="userSpaceOnUse" cx="120" cy="120" r="110">' +
      '<stop stop-color="var(--tip)"/><stop offset=".4" stop-color="var(--ice)"/>' +
      '<stop offset="1" stop-color="var(--lilac)" stop-opacity="0"/></radialGradient></defs>' +
      '<path fill="url(#wake)" stroke="url(#wake)" stroke-width="3" stroke-opacity=".16" stroke-linejoin="round"/>';
    const path = trail.lastElementChild;
    const gradient = trail.querySelector('radialGradient');
    document.body.append(trail);
    const points = Array.from({length:9}, () => ({x:0,y:0}));
    const coords = (x,y) => x.toFixed(1)+' '+y.toFixed(1)+' ';
    const unit = v => Math.min(1, Math.max(-1, 2*v-1));
    let frame = 0, last = 0, moved = 0, target, face, x, y;
    function level() {
      if (!face) return;
      face.classList.remove('tilting');
      face.style.removeProperty('transform');
      face.style.removeProperty('--glint');
      face = null;
    }
    function tilt(card) {
      const next = card?.querySelector('.card-face');
      if (!next) return level();
      // The parent never rotates, so the hit area and horizontal snap point stay put.
      const r = card.getBoundingClientRect();
      if (!r.width || !r.height) return level();
      if (face !== next) {
        level();
        face = next;
        face.classList.add('tilting');
      }
      const dx = unit((x-r.left)/r.width), dy = unit((y-r.top)/r.height);
      const depth = Math.max(1050, Math.round(Math.max(r.width,r.height)*2.7));
      face.style.transform = 'perspective(' + depth + 'px) rotateX(' + (dy*3.5).toFixed(2) +
        'deg) rotateY(' + (-dx*4.2).toFixed(2) + 'deg)';
      face.style.setProperty('--glint','translate(' + Math.round(x-r.left) + 'px,' + Math.round(y-r.top) + 'px)');
    }
    function clearTail() {
      last = 0;
      path.removeAttribute('d');
    }
    function reset() {
      cancelAnimationFrame(frame);
      frame = 0;
      target = null;
      if (last) clearTail();
      level();
    }
    // Each point follows its neighbour. Limit the whole stroke to 112 CSS pixels,
    // even on very fast motion. The two edges converge at the tail.
    function draw(now) {
      const head = points[0];
      trail.style.transform='translate('+x+'px,'+y+'px)';
      if (!last || now-last > 175 || Math.hypot(x-head.x,y-head.y) > 250) {
        for (const p of points) { p.x=x; p.y=y; }
        path.removeAttribute('d');
        last = now;
        return;
      }
      const dt = Math.max(1,now-last);
      last = now;
      head.x=x; head.y=y;
      let left='', right='', radius=0, lx, ly, rx, ry;
      for (let i=1; i<points.length; i++) {
        const a=points[i-1], b=points[i];
        const vx=b.x-a.x, vy=b.y-a.y;
        const ratio = Math.min(14/(14+dt), 14/(Math.hypot(vx,vy)||1));
        b.x=a.x+vx*ratio; b.y=a.y+vy*ratio;
        const dx=b.x-a.x, dy=b.y-a.y, d=Math.hypot(dx,dy);
        if (d<.01) continue;
        radius=Math.max(radius,Math.hypot(b.x-x,b.y-y));
        const w = 1.35*(1-(i-1)/8)/d;
        const mx=120+(a.x+b.x)/2-x, my=120+(a.y+b.y)/2-y;
        // Join the midpoints with quadratic curves to soften quick reversals.
        const u=mx-dy*w, v=my+dx*w, j=mx+dy*w, k=my-dx*w;
        if (lx !== undefined) {
          left+='Q'+coords(lx,ly)+coords((lx+u)/2,(ly+v)/2);
          right='Q'+coords(j,k)+coords((rx+j)/2,(ry+k)/2)+right;
        }
        lx=u; ly=v; rx=j; ry=k;
      }
      if (radius<2 || now-moved>175) return clearTail();
      gradient.setAttribute('r', Math.max(3,Math.round(radius)));
      path.setAttribute('d','M120 120 '+left+'Q'+coords(lx,ly)+coords(rx,ry)+right+'L120 120Z');
      frame=requestAnimationFrame(paint);
    }
    function paint(now) {
      frame=0;
      if (root.classList.contains('light-motion')) return remove();
      if (document.hidden || root.classList.contains('studio-open')) return reset();
      if (target) {
        const card=target.closest('.reel,.project-tile');
        if (!card && target.closest('input,textarea,select,[contenteditable],video,canvas,.model-stage,.assembly-surface,.site-header,dialog')) return reset();
        tilt(card);
        target=null;
        moved=now;
      }
      draw(now);
    }
    document.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || e.buttons) return reset();
      x=e.clientX; y=e.clientY; target=e.target;
      if (!frame) frame=requestAnimationFrame(paint);
    },options);
    document.addEventListener('pointerdown',clearTail,options);
    for (const event of ['click','pointercancel','pointerleave','visibilitychange','keydown'])
      document.addEventListener(event,reset,options);
    document.addEventListener('scroll',reset,{...options,capture:true});
    window.addEventListener('blur',reset,options);
    window.addEventListener('resize',reset,options);
    remove=()=>{reset();events.abort();trail.remove();remove=null;};
  }
  mouse.addEventListener('change', install);
  install();
})();
