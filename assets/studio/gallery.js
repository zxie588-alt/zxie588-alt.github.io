import {watchVideo} from './media.js?v=1';
import {conserve,slow,sampled} from './motion.js?v=fast1';
// The sections below the opening use a single, visibility-aware animation clock.
const all=(q,within=document)=>[...within.querySelectorAll(q)];
const one=(q,within=document)=>within.querySelector(q);
const clamp=n=>Math.max(0,Math.min(1,n));
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let scrolling=false,settle;
const page=document.documentElement;
const available=()=>!document.hidden&&!page.classList.contains('studio-open');
const animate=()=>available()&&!reduced.matches&&!conserve&&!scrolling;
const effects=new Map();
let frame=0,previous=0,seconds=0;
const observer=new IntersectionObserver(entries=>{
  for(const e of entries){
    const effect=effects.get(e.target);
    effect.active=e.isIntersecting;
    if(effect.active&&!scrolling)effect.paint(seconds,0);
  }
  wake();
});
function watch(target,paint){
  effects.set(target,{active:false,paint});
  observer.observe(target);
}
function wake(){
  if(frame||!animate()||slow)return;
  for(const [target,e] of effects){
    if(e.active && (target!==pool || (visible && !paused))){frame=requestAnimationFrame(draw);break;}
  }
}
function draw(now){
  frame=0;
  if(!animate()){previous=0;return;}
  if(!previous||now-previous>=48){
    const dt=previous?Math.min(90,now-previous)*.001:0;
    seconds+=dt;previous=now;
    for(const [target,e] of effects)if(e.active && (target!==pool || (visible && !paused)))e.paint(seconds,dt);
  }
  wake();
}
function size(canvas,limit){
  const rect=canvas.getBoundingClientRect();
  const dpr=Math.min(devicePixelRatio||1,limit/Math.max(1,rect.width),1.4);
  const w=Math.max(1,Math.round(rect.width*dpr)),h=Math.max(1,Math.round(rect.height*dpr));
  if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h;}
}
const surfaceResize=new ResizeObserver(entries=>{
  for(const {target} of entries){
    size(target,target.classList.contains('drift')?1320:800);
    const effect=effects.get(target);
    if(effect?.active)effect.paint(seconds,0);
  }
});
function paintSurface(canvas,paint){surfaceResize.observe(canvas);watch(canvas,paint);}

// Inline reels have no audio track. Full-length clips still use the existing player.
const track=one('#featured-track');
// The browser's default lazy-load distance can span several portfolio sections.
function loadPhoto(img){
  if(!img.dataset.src)return;
  if(img.dataset.srcset){
    img.srcset=img.dataset.srcset;
    delete img.dataset.srcset;
  }
  img.src=img.dataset.src;
  delete img.dataset.src;
}
const posters=new IntersectionObserver(entries=>{
  for(const e of entries)if(e.isIntersecting){
    loadPhoto(e.target);posters.unobserve(e.target);
  }
},{rootMargin:'260px 480px 420px'});
// Measure once the live layout and any initial fragment jump have settled.
function watchPosters(){
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    for(const img of all('img[data-src]',track))posters.observe(img);
  }));
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',watchPosters,{once:true});
else watchPosters();
const meter=one('.reel-meter i');
function progress(){
  const amount=track.clientWidth/track.scrollWidth;
  meter.style.setProperty('--amount',100*amount+'%');
  meter.style.setProperty('--offset',100*track.scrollLeft/track.clientWidth+'%');
}
track.addEventListener('scroll',progress,{passive:true});
new ResizeObserver(progress).observe(track);
const covers=all('.reel-picture[data-film]',track);
const inFrame=new Set();
let selected=null,current=null;
function preview(){
  const cover=animate()&&!slow ? (inFrame.has(selected)?selected:inFrame.values().next().value) : null;
  if(current===cover)return;
  if(current){
    current.classList.remove('preview');
    one('video',current)?.pause();
  }
  current=cover;
  if(!cover)return;
  let movie=one('video',cover);
  if(!movie){
    movie=document.createElement('video');
    movie.muted=true;movie.defaultMuted=true;movie.playsInline=true;movie.loop=true;
    movie.setAttribute('aria-hidden','true');movie.disablePictureInPicture=true;
    movie.src=new URL('reels/'+cover.dataset.film+'.mp4',import.meta.url);
    movie.onplaying=()=>{if(cover===current)cover.classList.add('preview')};
    watchVideo(movie,{
      canResume:()=>cover===current && animate() && inFrame.has(cover),
      failed:()=>cover.classList.remove('preview')
    });
    cover.append(movie);
  }
  movie.play().catch(()=>cover.classList.remove('preview'));
}
const previewObserver=new IntersectionObserver(entries=>{
  for(const e of entries){
    if(e.intersectionRatio>=.46)inFrame.add(e.target);
    else inFrame.delete(e.target);
  }
  schedule();
},{threshold:[0,.46,.88]});
for(const cover of covers){
  previewObserver.observe(cover);
  for(const event of ['pointerenter','focus'])cover.addEventListener(event,()=>{selected=cover;preview()});
}
track.addEventListener('pointermove',e=>{
  if(reduced.matches||e.pointerType!=='mouse')return;
  const target=e.target.closest('.reel');if(!target)return;
  const r=target.getBoundingClientRect();
  target.style.setProperty('--x',e.clientX-r.left+'px');target.style.setProperty('--y',e.clientY-r.top+'px');
});

// A second, lazy viewer leaves the front cover and the modal controls independent.
const room=one('.showroom');
const panels=all('.model-scene',room),switches=all('.model-switches button',room);
const motion=one('.motion-key',room);
let index=0,viewer,viewerModules,loaded=-1,loading=-1,version=0,turn=0,angle=0;
let paused=false,visible=false,unavailable=false;
function updateMotion(){
  motion.hidden=unavailable||reduced.matches||!!conserve||loaded!==index;
  motion.setAttribute('aria-label',paused?'Resume rotation':'Pause rotation');
  one('path',motion).setAttribute('d',paused?'M6 4v16l13-8Z':'M8 5v14M16 5v14');
  for(const stage of all('.model-stage',room))stage.classList.toggle('resting',paused||slow||!visible||!animate());
}
// Wait for a scroll or a quick sequence of model switches to finish before fetching.
let mountTimer,videoTimer;
function schedule(){
  clearTimeout(mountTimer);clearTimeout(videoTimer);
  if(!animate()){preview();return;}
  if(visible && loaded!==index)mountTimer=setTimeout(install,170);
  if(inFrame.size)videoTimer=setTimeout(preview,160);
  else preview();
}
async function install(){
  await sampled;
  if(!visible||!animate()||slow||unavailable||loaded===index||loading===index)return;
  const token=++version;
  loading=index;
  const panel=panels[index],button=one('.model-stage',panel);
  try{
    viewerModules??=Promise.all([import('./scene.js?v=media1'),import('./models.js?v=metal2')]);
    const [{createScene},{models}]=await viewerModules;
    if(token!==version||!visible||!animate())return;
    if(!viewer){
      viewer=createScene();
      viewer.canvas.addEventListener('webglcontextlost',()=>{
        unavailable=true;version++;loading=loaded=-1;
        for(const stage of all('.model-stage',room))stage.classList.remove('ready');
        viewer.detach();updateMotion();
      },{once:true});
    }
    const model=models[one('[data-model]',panel).dataset.model];
    if(!await viewer.show(button,model,true,false)||token!==version)return;
    viewer.zoom(model.id==='jellyfish' ? .92 : .95);
    button.classList.add('ready');
    loaded=index;angle=turn=0;
  }catch{
    if(token!==version)return;
    viewer?.detach();unavailable=true;
  }finally{
    if(token===version){loading=-1;updateMotion();}
  }
}
for(const [i,panel] of panels.entries()){
  one('.model-stage',panel).onclick=()=>one('a[data-model]',panel).click();
  switches[i].onclick=()=>{
    if(i===index)return;
    version++;loading=loaded=-1;viewer?.detach();
    one('.model-stage',panels[index]).classList.remove('ready');
    panels[index].hidden=true;switches[index].setAttribute('aria-pressed','false');
    index=i;room.dataset.view=one('a[data-model]',panel).dataset.model;
    panel.hidden=false;switches[i].setAttribute('aria-pressed','true');
    updateMotion();schedule();paintOcean(seconds);
  };
}
sampled.then(()=>{if(slow)refresh()});
motion.addEventListener('click',()=>{paused=!paused;updateMotion();wake()});
new IntersectionObserver(([e])=>{
  visible=e.intersectionRatio>=.15;
  updateMotion();schedule();wake();
},{threshold:[0,.15]}).observe(one('.model-scenes',room));
function refresh(){
  updateMotion();schedule();wake();
}
window.addEventListener('scroll',()=>{
  if(!scrolling){
    scrolling=true;
    if(current)preview();
    clearTimeout(mountTimer);clearTimeout(videoTimer);
  }
  clearTimeout(settle);
  settle=setTimeout(()=>{
    scrolling=false;
    if(reduced.matches||conserve||paused||slow){
      for(const e of effects.values())if(e.active)e.paint(seconds,0);
    }
    refresh();
  },140);
},{passive:true});
document.addEventListener('visibilitychange',refresh);
new MutationObserver(refresh).observe(page,{attributes:true,attributeFilter:['class']});
reduced.addEventListener('change',refresh);

// A rippling point field, shafts of light and suspended particles, all behind the actual CAD.
const pool=one('.drift',room),ctx=pool.getContext('2d');
const tau=Math.PI*2,{sin,cos}=Math;
const tones={octo:'121,208,255',jellyfish:'125,234,255',straight:'172,160,255',rig:'126,181,255'};
const grains=Array.from({length:275},(_,i)=>[Math.abs(sin(356*i+.5)),Math.abs(sin(502*i+.115)),(i%13)/13]);
function paintOcean(t){
  if(!ctx)return;
  const w=pool.width,h=pool.height,compact=room.clientWidth<=720;
  const color=tones[room.dataset.view]||tones.octo,baseline=compact ? .43 : .76,centre=compact ? .5 : .72;
  ctx.clearRect(0,0,w,h);
  ctx.fillStyle='rgb('+color+')';
  const cols=compact?72:116;
  for(let row=0;row<18;row++){
    const z=row/18;
    for(let j=0;j<cols;j++){
      const x=j/cols;
      const ripple=.045*sin(10*x-2*z+t*.68)+.039*cos(14*x+3*z+t*.44)+.025*sin(4*z-t*.7);
      const y=baseline+(.20*z+ripple)*(compact ? .58 : 1);
      ctx.globalAlpha=(.08+.44*z)*(compact ? .62 : .3+.7*x)*(.72+.26*sin(j*.25+t+z*5));
      const radius=(.65+z*1.13)*Math.min(1.6,w/860);
      ctx.fillRect(w*x,h*y,radius,radius);
    }
  }
  for(const [x,p,r] of grains){
    const y=(p+1-(t*(.012+r*.022))%1)%1;
    const amount=clamp(1-Math.abs(x-centre)*1.36)*clamp((baseline+.07-y)*4);
    if(!amount)continue;
    const a=w*(x+sin(y*13+t*.67+p*95)*.01),b=h*y;
    const radius=(.6+r**5*2.9)*Math.min(1.6,w/850);
    ctx.globalAlpha=amount*(.21+.73*r)*(.7+.3*sin(t*1.6+p*37));
    ctx.beginPath();ctx.arc(a,b,radius,0,tau);ctx.fill();
    if(r>.88){ctx.globalAlpha*=.18;ctx.beginPath();ctx.arc(a,b,radius*2.4,0,tau);ctx.fill();}
  }
  ctx.globalAlpha=1;
}
paintSurface(pool,(t,dt)=>{
  paintOcean(t);
  if(loaded!==index||paused||!dt||!visible)return;
  turn+=dt;
  const type=room.dataset.view;
  const next=type==='jellyfish'?turn*.23:sin(turn*.54)*(type==='straight' ? .22 : type==='octo' ? .14 : .4);
  viewer.rotate(next-angle);angle=next;
});

// Technical cover illustrations are deliberately separate from the measurements in the case studies.
const studies=one('#work-simulation');
function showResult(box){
  const template=one('template',box);
  if(!template)return;
  box.classList.remove('ready');
  one('canvas',box).hidden=true;
  template.replaceWith(template.content);
}
const drawings=new IntersectionObserver(async ([entry])=>{
  if(!entry.isIntersecting)return;
  drawings.disconnect();
  const boxes=all('.study-art',studies);
  try{
    const {paintStudy}=await import('./studies.js?v=depth1');
    for(const box of boxes){
      const canvas=one('canvas',box);
      if(!canvas.getContext('2d')){showResult(box);continue;}
      paintSurface(canvas,t=>{
        if(canvas.hidden)return;
        try{
          paintStudy(canvas,box.dataset.study,t);
          if(!box.classList.contains('ready'))box.classList.add('ready');
        }catch{showResult(box);}
      });
    }
  }catch{boxes.forEach(showResult);}
},{rootMargin:'300px 0px'});
drawings.observe(studies);

// Keep the real, final values in the document and animate only the presentation.
const measurements=one('.evidence-layout');
const countUp=new IntersectionObserver(([entry])=>{
  if(!entry.isIntersecting)return;
  countUp.disconnect();
  if(reduced.matches)return;
  const numbers=all('strong',measurements).map(el=>{
    const node=el.firstChild,old=node.nodeValue;
    el.setAttribute('aria-label',el.textContent);
    return {node,old,n:Number(old)};
  });
  const start=performance.now();
  function step(time){
    const ease=1-(1-clamp((time-start)/1300))**4;
    for(const {node,old,n} of numbers)node.nodeValue=ease===1?old:old.replace(/\d+/,String(Math.round(ease*n)));
    if(ease<1)requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
},{threshold:.3});
countUp.observe(measurements);
// Leave the previous image visible while a slow request or a decode is pending.
const pending=new WeakMap();
function choose(images,i){
  const next=images[i];
  if(!next)return;
  pending.set(images,next);
  const show=()=>{
    if(pending.get(images)!==next)return;
    images.forEach((img,j)=>img.classList.toggle('engaged',j===i));
  };
  if(!(next instanceof HTMLImageElement))return show();
  loadPhoto(next);
  if(next.complete && next.naturalWidth)return show();
  next.addEventListener('load',show,{once:true});
}
const work=all('#fit details');
const illustrations=all('.capability-stage img');
work.forEach((d,i)=>d.addEventListener('toggle',()=>{
  if(!d.open)return;
  for(const el of work)if(el!==d)el.open=false;
  choose(illustrations,i);
}));
const notes=one('.exp-list');
const entries=all('.exp-item',notes);
const photos=all('.field-notes img');
if(!conserve){
  const nearby=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries)if(isIntersecting){
      // Warm just the next image before the first change of panel.
      const second=target.querySelector('img:nth-of-type(2)');
      if(second)loadPhoto(second);
      nearby.unobserve(target);
    }
  },{rootMargin:'320px 0px'});
  for(const panel of all('.field-notes,.capability-stage'))nearby.observe(panel);
}
let reading=-1,requested=false;
function selectNote(i){
  if(reading===i)return;
  reading=i;
  choose(photos,i);choose(entries,i);
  if(!conserve && photos[i+1] && photos[i].getClientRects().length &&
     notes.getBoundingClientRect().top<innerHeight)loadPhoto(photos[i+1]);
}
function locate(){
  requested=false;
  const {top,height,bottom}=notes.getBoundingClientRect();
  if(top>innerHeight||bottom<0)return;
  const point=innerHeight*.385;
  const points=entries.map(el=>el.getBoundingClientRect().top);
  const nearest=points.reduce((i,y,j)=>y<=point+14?j:i,0);
  notes.style.setProperty('--travel',clamp((point-top)/height));
  selectNote(nearest);
}
function scrollNotes(){if(!requested){requested=true;requestAnimationFrame(locate)}}
window.addEventListener('scroll',scrollNotes,{passive:true});
window.addEventListener('resize',scrollNotes);
entries.forEach((item,i)=>item.addEventListener('focusin',()=>selectNote(i)));
selectNote(0);locate();

// A luminous twisting ribbon closes the page, using only paths and points.
const end=one('#contact canvas'),ink=end.getContext('2d');
paintSurface(end,time=>{
  if(!ink)return;
  const w=end.width,h=end.height,phone=end.clientWidth<720;
  ink.clearRect(0,0,w,h);
  const brush=ink.createLinearGradient(0,0,w,0);
  brush.addColorStop(0,'#415bff');brush.addColorStop(.32,'#70ccff');
  brush.addColorStop(.59,'#5875ff');brush.addColorStop(.85,'#c490ff');brush.addColorStop(1,'#536fff');
  ink.strokeStyle=ink.fillStyle=brush;ink.lineWidth=Math.max(.65,w/1700);
  const y=(x,z)=>h*((phone ? .92 : .87)+(phone ? .56 : 1)*(
    sin(x*6.9-time*.37+z*.86)*.085 + cos(x*4.82+time*.23)*.066+
    z*(sin(x*8-time*.48+.4)*.087-.052)+.058*cos(z*1.7+x*11+time*.37)));
  for(let row=0;row<45;row++){
    const z=row/22-1;
    ink.globalAlpha=.14+.51*(1-Math.abs(z))**6;
    ink.beginPath();
    for(let i=0;i<=138;i++)ink.lineTo(w*i/138,y(i/138,z));
    ink.stroke();
  }
  for(let i=0;i<600;i++){
    const x=(i*.3247+time*.024)%1,z=sin(i*18.67);
    ink.globalAlpha=.45+.43*sin(i+time);
    ink.fillRect(x*w,y(x,z)+sin(i*4.3+time*.5)*h*.043,1.8,1.8);
  }
  ink.globalAlpha=1;
});
