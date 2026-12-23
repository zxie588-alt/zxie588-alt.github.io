(() => {
  const spin=document.querySelector('[data-spin]');
  if(spin) {
    const frame=spin.querySelector('img'), slider=document.querySelector('#angle');
    const files=Array.from({length:24},(_,i)=> new URL(String(i).padStart(2,'0')+'.webp',frame.src).href);
    let angle=0,start=null,cache;
    function warm() {
      if(!cache) cache=files.map(src=>{const im=new Image(); im.src=src; return im;});
    }
    function go(n) {
      warm(); angle=(n%24+24)%24; frame.src=files[angle];slider.value=angle;
      slider.setAttribute('aria-valuetext',(angle*15)+' degrees');
    }
    document.querySelectorAll('[data-turn]').forEach(b=>b.addEventListener('click',()=>go(angle+Number(b.dataset.turn))));
    slider.addEventListener('input',()=>go(Number(slider.value)));
    spin.addEventListener('pointerenter',warm,{once:true});
    spin.addEventListener('pointerdown',e=>{if(e.button!==0)return; warm(); start={x:e.clientX,i:angle};spin.setPointerCapture(e.pointerId)});
    spin.addEventListener('pointermove',e=>{if(start)go(start.i+Math.round((e.clientX-start.x)*24/spin.clientWidth))});
    for(const type of ['pointerup','lostpointercapture','pointercancel'])spin.addEventListener(type,()=>start=null);
  }
  const v=document.querySelector('.rx-video video');
  if(v){
    document.querySelectorAll('[data-seek]').forEach(b=>b.addEventListener('click',()=>{
      v.pause();v.currentTime=Number(b.dataset.seek);
    }));
    document.querySelector('[data-replay]').addEventListener('click',()=>{v.currentTime=0;v.play().catch(()=>v.focus())});
  }
  if (!document.querySelector('.enlarge') || !window.HTMLDialogElement) return;
  const zoom=document.createElement('dialog');zoom.className='rx-zoom';
  zoom.setAttribute('aria-label','Enlarged image');
  zoom.innerHTML='<img alt=""><div><span></span><button type="button" aria-label="Close image">×</button></div>';
  document.body.append(zoom);const close=()=>zoom.close();
  zoom.querySelector('button').onclick=close;
  zoom.addEventListener('click',e=>{if(e.target===zoom)close()});
  document.querySelectorAll('.enlarge').forEach(a=>a.addEventListener('click',e=>{
    if(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)return;
    e.preventDefault(); const im=zoom.querySelector('img');im.src=a.href;im.alt=a.querySelector('img').alt;
    zoom.querySelector('span').textContent=a.closest('figure').querySelector('figcaption').textContent;
    zoom.showModal();
  }));
})();
