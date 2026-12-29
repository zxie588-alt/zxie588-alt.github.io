// Keep native loading and responsive selection on GitHub Pages. Only a stalled
// or failed, visible preview can request a second copy via the image CDN.
(() => {
  if (location.origin !== 'https://zxie588-alt.github.io' ||
      !('IntersectionObserver' in window) || !('AbortController' in window)) return;

  const selector = 'img[srcset*="assets/previews/"]';
  const visible = new Set();
  const jobs = new Map();
  const queue = new Set();
  const attempted = new WeakMap();
  let active = 0;

  function preview(img) {
    // currentSrc can be empty until the browser has received the first bytes.
    const candidates = [];
    for (const item of img.srcset.split(',')) {
      const [path, width] = item.trim().split(/\s+/);
      if (!/^(?:\.\.\/)?assets\/previews\/(?:studio|lab|field|images|catapult)\/[\w.-]+\.webp$/.test(path)) continue;
      const url = new URL(path, location.href);
      if (url.href === img.currentSrc) return url.href;
      candidates.push({url, width:parseInt(width, 10)});
    }
    const pixels = img.clientWidth * (devicePixelRatio || 1);
    const best = candidates.find(c => c.width >= pixels) || candidates.at(-1);
    return best?.url.href;
  }

  function cancel(img) {
    const job = jobs.get(img);
    if (!job) return;
    clearTimeout(job.timer);
    // A visitor may return to a pending image after scrolling or switching tabs.
    if (job.controller && !job.controller.signal.aborted && (!visible.has(img) || document.hidden)) {
      attempted.delete(img);
    }
    job.controller?.abort();
    queue.delete(img);
    jobs.delete(img);
  }

  function pending(img) {
    return visible.has(img) && img.isConnected && !document.hidden &&
      !(img.complete && img.naturalWidth) && img.matches(selector);
  }

  async function race(img, job) {
    const controller = job.controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    let objectURL;
    try {
      const response = await fetch('https://wsrv.nl/?url=' + encodeURIComponent(job.url) +
        '&output=webp&q=88&maxage=1d', {
        signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error'
      });
      if (!response.ok || !/^image\/webp\b/i.test(response.headers.get('Content-Type'))) return;
      const blob = await response.blob();
      if (controller.signal.aborted || !blob.size || blob.size > 1500000) return;
      objectURL = URL.createObjectURL(blob);
      const probe = new Image();
      probe.src = objectURL;
      await probe.decode();
      if (controller.signal.aborted || !pending(img) || job.sources !== img.srcset) return;
      // Retain src (used by CSS) and the original zoom links. The viewer can
      // reuse this local URL until the document is unloaded, without a second GET.
      img.srcset = objectURL;
      objectURL = null;
    } catch {
      // A timeout, blocked CDN or undecodable copy must not cancel the normal request.
    } finally {
      clearTimeout(timeout);
      if (objectURL) URL.revokeObjectURL(objectURL);
      if (jobs.get(img) === job) jobs.delete(img);
      active--;
      pump();
    }
  }

  function pump() {
    for (const img of queue) {
      if (active >= 3) break;
      queue.delete(img);
      const job = jobs.get(img);
      if (!pending(img) || img.srcset !== job.sources) { cancel(img); continue; }
      attempted.set(img, job.sources);
      active++;
      race(img, job);
    }
  }

  function schedule(img) {
    if (!pending(img) || attempted.get(img) === img.srcset) return;
    const failed = img.complete && !img.naturalWidth;
    if (!failed && navigator.connection?.saveData) return;
    const current = jobs.get(img);
    if (current?.controller || (current && !failed)) return;
    cancel(img);
    const url = preview(img);
    if (!url) return;
    const job = {url, sources: img.srcset};
    jobs.set(img, job);
    job.timer = setTimeout(() => { queue.add(img); pump(); }, failed ? 0 : 1600);
  }

  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (isIntersecting) {
        visible.add(target);
        schedule(target);
      } else {
        visible.delete(target);
        cancel(target);
      }
    }
  });
  function watch(node) {
    if (node.nodeType !== 1) return;
    if (node.matches(selector)) observer.observe(node);
    node.querySelectorAll(selector).forEach(img => observer.observe(img));
  }
  watch(document.documentElement);
  // Category filters clone templates. The reel and experience sections also
  // attach srcset on demand, long after the initial HTML has been parsed.
  new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'childList') record.addedNodes.forEach(watch);
      else {
        const img = record.target;
        cancel(img);
        if (img.matches(selector)) {
          observer.observe(img);
          if (visible.has(img)) schedule(img);
        }
      }
    }
  }).observe(document.documentElement, {subtree:true, childList:true, attributeFilter:['srcset']});
  document.addEventListener('load', e => cancel(e.target), true);
  document.addEventListener('error', e => {
    if (visible.has(e.target)) schedule(e.target);
  }, true);
  document.addEventListener('visibilitychange', () => {
    for (const img of visible) document.hidden ? cancel(img) : schedule(img);
  });
})();
