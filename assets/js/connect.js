// One portfolio-wide like across all project pages. The hosted iine service
// separates sites by their browser Origin. https://iine.to/
(() => {
  const contact = document.querySelector('.quick-contact');
  const like = document.querySelector('.portfolio-like');
  if (!contact || !like) return;
  const email = 'zxie588@aucklanduni.ac.nz';
  const linkedin = 'https://www.linkedin.com/in/ricardo-xie-6394643b4/';
  let sheet;
  function createSheet() {
    const panel = document.createElement('dialog');
    panel.className = 'contact-sheet';
    panel.setAttribute('aria-labelledby','reach-title');
    panel.innerHTML =
      '<div class="reach-body">' +
        '<button type="button" class="reach-close" aria-label="Close contact details">×</button>' +
        '<p class="reach-name">Ricardo Xie</p><h2 id="reach-title">Get in touch</h2>' +
        '<div class="reach-email"><a dir="ltr"></a><button class="reach-copy" type="button" aria-label="Copy email address">Copy</button></div>' +
        '<div class="reach-actions"><a>Email me <span aria-hidden="true">↗</span></a>' +
        '<a target="_blank" rel="me noopener noreferrer">LinkedIn <span aria-hidden="true">↗</span></a></div>' +
        '<a class="reach-more">Availability and work rights <span aria-hidden="true">→</span></a>' +
        '<p class="reach-result" role="status"></p>' +
      '</div>';
    const [address, mail, profile, availability] = panel.querySelectorAll('a');
    address.textContent = email;
    address.href = mail.href = 'mailto:' + email;
    profile.href = linkedin;
    availability.href = contact.href;
    availability.addEventListener('click', () => panel.close());
    panel.querySelector('.reach-close').onclick = () => panel.close();
    panel.addEventListener('click', e => { if (e.target === panel) panel.close(); });
    const copy = panel.querySelector('.reach-copy');
    const result = panel.querySelector('.reach-result');
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(email);
        copy.textContent = 'Copied';
        result.textContent = 'Email address copied.';
      } catch {
        const range = document.createRange();
        range.selectNodeContents(address);
        const selection = getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        result.textContent = 'Email selected. Use your device’s copy command.';
      }
    };
    panel.addEventListener('close', () => {
      copy.textContent='Copy';
      result.textContent='';
    });
    document.body.append(panel);
    return panel;
  }
  if (window.HTMLDialogElement?.prototype.showModal) {
    contact.setAttribute('aria-haspopup','dialog');
    contact.addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      sheet ??= createSheet();
      sheet.showModal();
    });
  }

  const live = location.origin === 'https://zxie588-alt.github.io';
  const counter = 'https://vhiweeypifbwacashxjz.supabase.co/rest/v1/rpc/';
  // Public browser key supplied in iine's official HTML embed.
  const apikey = 'sb_publishable_EoB7MFJhCmb6PiAk-GPJ4w_PGhQ44Ru';
  const key = 'rx-portfolio-liked-v1';
  const number = like.querySelector('.love-total');
  const label = like.querySelector('.love-label');
  const status = document.createElement('div');
  status.className='like-receipt';
  status.setAttribute('role','status');
  document.body.append(status);
  let saved=false, pending=false, total=null, readId=0, receiptTimer, burstTimer;
  const hasVoted = () => {
    try { return localStorage.getItem(key)==='yes'; }
    catch { return false; }
  };
  function render() {
    like.classList.toggle('liked', saved);
    like.setAttribute('aria-busy', String(pending));
    like.setAttribute('aria-label', (saved ? 'Portfolio liked. Replay celebration' : 'Like this portfolio') +
      (total ? '. ' + total + (total===1?' like':' likes') : ''));
    label.textContent = saved ? 'Liked' : 'Like';
    number.textContent = total ? Intl.NumberFormat('en',{notation:'compact'}).format(total) : '';
  }
  function receipt(message) {
    clearTimeout(receiptTimer);
    status.textContent = message;
    status.classList.add('shown');
    receiptTimer = setTimeout(() => status.classList.remove('shown'), 2800);
  }
  function celebrate() {
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    const icon = like.querySelector('.love-icon');
    if (icon.querySelector('.love-burst')) return;
    const burst = document.createElement('span');
    burst.className='love-burst';
    const n = document.documentElement.classList.contains('light-motion') ? 8 : 16;
    for (let i=0;i<n;i++) {
      const spark=document.createElement('i');
      spark.style.setProperty('--turn', (i*360/n + 8)+'deg');
      spark.style.setProperty('--reach', -(38+(i*17)%31)+'px');
      spark.style.setProperty('--wait', (i*43)%115+'ms');
      burst.append(spark);
    }
    icon.append(burst);
    clearTimeout(burstTimer);
    burstTimer=setTimeout(()=>burst.remove(),1050);
  }
  async function rpc(method, data) {
    const ctrl = new AbortController();
    const timeout = setTimeout(() => ctrl.abort(), 10500);
    try {
      const response = await fetch(counter+method,{
        method:'POST', credentials:'omit', referrerPolicy:'no-referrer',
        headers:{apikey,'Content-Type':'application/json'}, body:JSON.stringify(data),
        signal:ctrl.signal, keepalive:method==='increment_hits', priority:method==='get_hits'?'low':'auto'
      });
      if (!response.ok) throw Error('Counter unavailable');
      return await response.json();
    } finally { clearTimeout(timeout); }
  }
  async function refresh() {
    if (!live || pending) return;
    const id=++readId;
    try {
      const counts=await rpc('get_hits',{page_slugs:['/']});
      if (id===readId && Number.isSafeInteger(counts?.['/']) && counts['/']>=0) {
        total=counts['/'];
        render();
      }
    } catch { /* Keep the button usable if the optional total cannot load. */ }
  }
  async function vote() {
    if (saved || hasVoted()) {
      saved=true;
      receipt('Thanks for the love!');
      return;
    }
    const result=await rpc('increment_hits',{page_slug:'/'});
    if (typeof result!=='string' || !result.includes(' liked!')) throw Error('Unconfirmed like');
    saved=true;
    try { localStorage.setItem(key,'yes'); } catch { /* Session only. */ }
    if (total !== null) total++;
    receipt('Thanks for the love!');
  }
  like.onclick = async () => {
    if (pending) return;
    celebrate();
    if (!live) return receipt('Preview only. Likes are saved on the live site.');
    if (saved) return receipt('Thanks for the love!');
    pending=true;
    ++readId;
    render();
    try {
      if (navigator.locks) await navigator.locks.request(key,vote);
      else await vote();
    } catch { receipt('Couldn’t confirm your like. Please try again later.'); }
    finally {
      pending=false;
      render();
      refresh();
    }
  };
  window.addEventListener('storage', e => {
    if (e.key===key && e.newValue==='yes') { saved=true; render(); refresh(); }
  });
  window.addEventListener('pageshow', e => {
    if (e.persisted) { saved=saved || hasVoted(); render(); refresh(); }
  });
  saved=hasVoted();
  render();
  like.hidden=false;
  if (document.readyState==='complete') refresh();
  else window.addEventListener('load',refresh,{once:true});
})();
