// Only published assets in this portfolio have a second delivery route.
// Keep all local previews and unpublished files on their original host.
const live = location.origin === 'https://zxie588-alt.github.io';
const cdn = 'https://cdn.jsdelivr.net/gh/zxie588-alt/zxie588-alt.github.io@main';
const lean = () => navigator.connection?.saveData || /2g/.test(navigator.connection?.effectiveType);
const requestOptions = {credentials:'omit', referrerPolicy:'no-referrer', redirect:'error'};

// BEGIN media index
const models = {
  "/assets/studio/hub.glb": "sha256-UDfgU7cLRtpLYEP4k76QzxdDtoHbRXLYPe5Tn46Uai8=",
  "/assets/studio/jellyfish.glb": "sha256-X++fxXAy4OXIJT/gs88P/zIeXwn44D0lJgF/CKHHoRo=",
  "/assets/studio/jellyfish-lite.glb": "sha256-qMGLr4m+5rO0QPXpYJ31RDQuRfWchkTLXleMJw9QkAk=",
  "/assets/studio/kit.glb": "sha256-Gjv6foK2d9NOf8tGaITEyzdRiyRjJaLRe6T7HbmECSA=",
  "/assets/studio/octo.glb": "sha256-FmZ8fTtohIQSll7ep69crQTMLfwym/ABk9KFvqkWw+w=",
  "/assets/studio/octo-lite.glb": "sha256-/wq8zkjkJSEFGKnhATpBXyPQhuJGmMwoyIjCJdyGwV0=",
  "/assets/studio/payload.glb": "sha256-ffkM1Z1OycV6LpzVkyl+5pwEQDuQJb618A6rW5nEPBY=",
  "/assets/studio/rig.glb": "sha256-j6aDDKTgdmBvf3Iy2V4k5fq8OZnDm3K/xf/joegSPBo=",
  "/assets/studio/sensor.glb": "sha256-JlowgZrOsyALOPJ/079bYQUxFp+ddK9T1K+DWag+Y68=",
  "/assets/studio/steel-flex.glb": "sha256-ocUgNDKtUKQmJAzX2fE+LajVUc0E1hoUPLWAPVccHHU=",
  "/assets/studio/steel-flex-lite.glb": "sha256-4MSSfZ8YFb2DbNF8buGBKQIhuZNKOmu/nlj/1flhaaA=",
  "/assets/studio/steel-straight.glb": "sha256-jrNZ5Q/bEqb67cv+w8a66KZj7QFNuOlWHNXJ4k20GgE=",
  "/assets/studio/steel-straight-lite.glb": "sha256-2bamohEGO5vFUvE178WmZ3wbAM/lkcyUB6oCHKNJAEA=",
  "/assets/studio/ventilation.glb": "sha256-EdBN9Lw182hcYS4fFVWZctiJCrS0mtqQ3U4wQrz6C9s="
};
const films = {
  "/assets/catapult/demonstration.mp4": 1875267,
  "/assets/field/squid.mp4": 1224371,
  "/assets/lab/air-sampling.mp4": 9853875,
  "/assets/lab/filter-rinse.mp4": 1576472,
  "/assets/lab/jellyfish-tank.mp4": 3721804,
  "/assets/lab/meter-check.mp4": 672532,
  "/assets/lab/radio-control.mp4": 6316252,
  "/assets/lab/tank-turn.mp4": 2392108,
  "/assets/studio/assembly-lite.mp4": 495847,
  "/assets/studio/assembly-lite.webm": 1053033,
  "/assets/studio/assembly.mp4": 3752317,
  "/assets/studio/midnight.webm": 3370185,
  "/assets/studio/reels/air-sampling.mp4": 552261,
  "/assets/studio/reels/jellyfish-tank.mp4": 175555,
  "/assets/studio/reels/meter-check.mp4": 131017,
  "/assets/studio/reels/radio-control.mp4": 630704,
  "/assets/studio/reels/squid.mp4": 163943
};
// END media index

// Time gaps between chunks, not the total transfer. A healthy, slow connection
// should not end up downloading the entire model twice.
async function readModel(url, controller, progress, integrity) {
  let deadline;
  function touch() {
    clearTimeout(deadline);
    deadline = setTimeout(() => controller.abort(), 20000);
    progress?.();
  }
  touch();
  try {
    const result = await fetch(url, {...requestOptions, signal:controller.signal, integrity});
    if (!result.ok) throw Error('Model HTTP ' + result.status);
    const reader = result.body.getReader();
    const parts = [];
    let length = 0;
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      touch();
      length += value.length;
      parts.push(value);
    }
    const bytes = new Uint8Array(length);
    let offset = 0;
    for (const part of parts) { bytes.set(part, offset); offset += part.length; }
    const header = new DataView(bytes.buffer);
    if (length < 20 || header.getUint32(0,true) !== 0x46546c67 ||
        header.getUint32(4,true) !== 2 || header.getUint32(8,true) !== length)
      throw Error('Not a complete binary glTF');
    return bytes.buffer;
  } finally {
    clearTimeout(deadline);
  }
}

export async function loadModel(loader, url) {
  const hash = live && url.origin === location.origin && models[url.pathname];
  if (!hash) return loader.loadAsync(url.href);
  const primary = new AbortController(), alternate = new AbortController();
  let timer, start;
  const delayed = new Promise(resolve => { start = resolve; });
  function pending() {
    clearTimeout(timer);
    if (!lean() && !document.hidden) timer = setTimeout(start, 2400);
  }
  const first = readModel(url, primary, pending).catch(error => { start(); throw error; });
  const second = delayed.then(() => readModel(cdn + url.pathname, alternate, null, hash));
  let bytes;
  try {
    bytes = await Promise.any([first, second]);
  } finally {
    clearTimeout(timer);
    primary.abort();
    alternate.abort();
  }
  // All published GLBs are self-contained. Parse and allocate scene meshes once.
  return loader.parseAsync(bytes, new URL('.', url).href);
}

// Keep the browser's streaming, controls and byte-range seeking. Test a tiny
// range first so a blocked or stale mirror cannot displace a working player.
async function supportsRange(url, size, signal) {
  const response = await fetch(url, {...requestOptions, signal, headers:{Range:'bytes=0-31'}});
  const mp4 = url.endsWith('.mp4');
  if (response.status !== 206 ||
      response.headers.get('Content-Range') !== 'bytes 0-31/' + size ||
      response.headers.get('Content-Type')?.split(';')[0] !== (mp4 ? 'video/mp4' : 'video/webm')) {
    await response.body?.cancel();
    return false;
  }
  const data = await response.arrayBuffer();
  return data.byteLength === 32 &&
    new DataView(data).getUint32(mp4 ? 4 : 0) === (mp4 ? 0x66747970 : 0x1a45dfa3);
}

const players = new WeakMap();
export function releaseVideo(video) {
  players.get(video)?.();
  players.delete(video);
}

export function watchVideo(video, {eager=false, alternate='', failed, canResume}={}) {
  releaseVideo(video);
  const first = video.src || video.currentSrc || video.querySelector('source')?.src;
  if (!first) return;
  const own = new URL(first);
  const size = live && own.origin === location.origin && films[own.pathname];
  const backup = cdn + own.pathname;
  const events = new AbortController();
  const listen = (type, fn) => video.addEventListener(type, fn, {signal:events.signal, capture:true});
  let timer, probe, attempted=false, onBackup=false, broken=false, starting=eager;
  let playIntent = !video.paused;
  function cancel() {
    clearTimeout(timer);
    probe?.abort();
    probe = null;
  }
  players.set(video, () => { cancel(); events.abort(); });

  function switchTo(src) {
    cancel();
    const time = video.currentTime, rate = video.playbackRate;
    const resume = playIntent && !document.hidden && (canResume?.() ?? video.isConnected);
    broken = false;
    if (src === backup) video.crossOrigin = 'anonymous';
    video.src = src;
    // Setting currentTime before metadata specifies the default start position.
    if (time > 0 && Number.isFinite(time)) video.currentTime = time;
    video.playbackRate = rate;
    playIntent = resume;
    if (resume) video.play().catch(() => {});
  }
  function unavailable() {
    if (alternate) {
      switchTo(alternate);
      watchVideo(video, {eager:starting, failed, canResume});
    } else failed?.();
  }
  function returnToPages() {
    onBackup = false;
    switchTo(first);
  }
  async function tryBackup() {
    if (probe || attempted || events.signal.aborted) return;
    const request = probe = new AbortController();
    const timeout = setTimeout(() => request.abort(), 8000);
    let valid = false;
    try { valid = await supportsRange(backup, size, request.signal); }
    catch { /* Pages remains active when the alternate is unreachable. */ }
    finally { clearTimeout(timeout); }
    if (probe !== request) return;
    probe = null;
    attempted = true;
    if (valid && (broken || waiting())) {
      onBackup = true;
      switchTo(backup);
    } else if (broken) unavailable();
    else arm();
  }
  function waiting() {
    return !document.hidden && !video.ended &&
      (starting || (!video.paused && (video.seeking || video.readyState < 3)));
  }
  function arm() {
    clearTimeout(timer);
    if (!size || broken || !waiting()) return;
    if (onBackup) {
      timer = setTimeout(() => { if (waiting()) returnToPages(); }, 8000);
    } else if (attempted && (alternate || starting)) {
      timer = setTimeout(() => { if (waiting()) unavailable(); }, 8000);
    } else if (!attempted && !lean()) {
      timer = setTimeout(() => { if (waiting()) tryBackup(); }, 2600);
    }
  }
  function error() {
    if (broken) return;
    broken = true;
    if (onBackup) returnToPages();
    else if (size && !attempted) tryBackup();
    else unavailable();
  }
  listen('error', error); // Includes non-bubbling <source> errors.
  listen('play', () => { playIntent=true; arm(); });
  listen('pause', () => {
    // A media error can make the browser pause without a user action.
    if (!video.paused || video.error) return;
    playIntent=false;
    if (!broken) cancel();
  });
  listen('loadeddata', () => {
    starting=false;
    if (waiting()) arm();
    else if (!broken) cancel();
  });
  listen('playing', () => { playIntent=true; starting=false; cancel(); });
  listen('ended', () => { playIntent=false; cancel(); });
  for (const type of ['loadstart','waiting','stalled','seeking']) listen(type, arm);
  document.addEventListener('visibilitychange', arm, {signal:events.signal});
  const missedError = !video.src && video.querySelector('source[src]') &&
    video.networkState === HTMLMediaElement.NETWORK_NO_SOURCE &&
    video.readyState === 0 && video.preload !== 'none';
  if (video.error || missedError) error();
  else arm();
}

for (const video of document.querySelectorAll('video[controls]')) watchVideo(video);
