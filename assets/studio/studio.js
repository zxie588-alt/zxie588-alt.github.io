import {watchVideo,releaseVideo} from './media.js?v=1';
import {conserve,slow,sampled} from './motion.js?v=fast1';
import {models} from './models.js?v=metal2';

const asset = name => new URL(name,import.meta.url).href;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const hero = document.querySelector('.assembly-surface');
const heroPoster=hero?.querySelector('img');
const openingSources=heroPoster?.srcset;
function setCoverPoster(open){
  if(open){
    heroPoster.srcset=openingSources;
    heroPoster.src=asset('steel-flex-open.webp');
  }else{
    heroPoster.src=asset('../previews/studio/steel-flex-768.webp');
    heroPoster.removeAttribute('srcset');
  }
  heroPoster.alt='Knee and ankle exoskeleton with three drives and a cable-connected shoe';
}
const modal = document.createElement('dialog');
modal.className = 'studio-modal';
modal.setAttribute('aria-labelledby','studio-title');
const icons={
 close:'M5 5l14 14M19 5L5 19', reset:'M3 4v6h6M3 10a9 9 0 1 1 2 8',
 plus:'M12 5v14M5 12h14',minus:'M5 12h14',spin:'M20 15a10 5 0 1 1 1-6M21 4v6h-6M12 4v16',
 expand:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
 layers:'M3 7l9-4 9 4-9 4ZM3 12l9 4 9-4M3 17l9 4 9-4'
};
function tool(name,label,showLabel=false){
  return `<button type="button" data-tool="${name}" aria-label="${label}" title="${label}">
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="${icons[name]}"/></svg>${showLabel?'<span>'+label+'</span>':''}</button>`;
}
modal.innerHTML=`<div class="studio-window">
  <header><h2 id="studio-title"></h2><div class="studio-tools">${tool('expand','Full screen')}${tool('close','Close')}</div></header>
  <div class="studio-area">
    <div class="studio-screen" tabindex="0" role="group" aria-describedby="studio-hint"></div>
    <div class="studio-status" role="status"></div>
    <div class="studio-focus" role="group" aria-label="Assembly details" hidden>
      <button type="button">Full leg</button><button type="button">Knee linkage</button><button type="button">Ankle drives</button>
    </div>
    <div class="studio-bar">
      <div id="model-transport" hidden></div>
      <div class="studio-variants"></div>
      <div class="studio-tools">${tool('layers','Explode',true)}${tool('spin','Auto-rotate')}${tool('minus','Zoom out')}${tool('plus','Zoom in')}${tool('reset','Reset view')}</div>
    </div>
  </div>
  <footer><div><p class="studio-note"></p><p id="studio-hint">Drag to rotate · Scroll or pinch to zoom · Right-drag to pan · Arrow keys to orbit</p></div>
    <a class="studio-case">View project ↗</a>
  </footer>
</div>`;
document.body.append(modal);
const find = selector=>modal.querySelector(selector);
const screen = find('.studio-screen'), status = find('.studio-status');
const bar=find('.studio-bar'), variants=find('.studio-variants');
const focusBar=find('.studio-focus');
if(matchMedia('(pointer: coarse)').matches)
  find('#studio-hint').textContent='Drag to rotate · Pinch to zoom · Use two fingers to pan';
const button=name=>find('[data-tool="'+name+'"]');
const press=(name,value)=>button(name).setAttribute('aria-pressed',String(value));
const pressed=name=>button(name).getAttribute('aria-pressed')==='true';
const clips=new Map([...document.querySelectorAll('[data-film]')].map(a=>[a.dataset.film,a]));
let engine,loading,active,version=0,origin;
let spinning=false;
async function getScene(){
  if(!loading) loading=import('./scene.js?v=media1').then(m=>m.createScene()).catch(e=>{loading=null;throw e});
  engine=await loading;
  return engine;
}
function spin(on){
  spinning=on;
  press('spin',on);
  engine?.spin(on);
}
function stopSpin(){ if(spinning) spin(false); }
function setFull(value){
  modal.classList.toggle('studio-full',value);
  press('expand',value);
}
function clear(){
  cancelBuild();
  ++version;active=null;spin(false);
  detailControls.hidden=true;
  focusBar.hidden=true;
  engine?.detach();
  const video=screen.querySelector('video');
  if(video){releaseVideo(video);video.pause();video.removeAttribute('src');video.load();}
  screen.replaceChildren();variants.replaceChildren();
  status.textContent='';bar.hidden=true;
  modal.classList.remove('is-flat','is-video','is-marine');
}
function still(id){
  const img=new Image();
  const name=(models[id].file||id)+(models[id].assembly && location.hash.endsWith('/exploded')?'-open':'')+'.webp';
  const poster=document.querySelector('img[src*="studio/'+name+'"]:not(.model-switches img)');
  img.alt=models[id].title;
  img.src=poster?.currentSrc || asset(name+'?v='+(models[id].polished?'metal2':'orbit1'));
  screen.replaceChildren(img);
}
function reset(){
  pauseBuild();spin(false);setLayers(false);detail(0);engine.reset();
  if(models[active]?.assembly)report(1,false);
  const shell=find('.shell-toggle');
  if(shell){shell.setAttribute('aria-pressed','false');shell.textContent='Hide shell';}
}
function detail(index){
  [...focusBar.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
  const notes=[models[active].note,
    'The crossed four-bar linkage guides the knee as it bends. Rotate the view to see the pivots on both sides.',
    'Two geared drives wind and release the four cables that run to the shoe.'];
  find('.studio-note').textContent=notes[index];
}
[...focusBar.children].forEach((b,i)=>b.onclick=()=>{
  stopSpin();pauseBuild();detail(i);engine.focus(i);report(1,false);
});
function setLayers(open){
  press('layers',open);
  const label=open?'Assemble':'Explode';
  const b=button('layers');
  b.querySelector('span').textContent=label;
  b.title=label;b.setAttribute('aria-label',label);
}
function changeModel(id){
  if(id===active) return;
  const newHash='#model-'+id;
  if(modal.open){
    history.replaceState(history.state,'',newHash);
    showModel(id);
  }
}
async function showModel(id, exploded=false){
  clear();active=id;
  const key=version, m=models[id];
  find('h2').textContent=m.title;
  find('.studio-note').textContent=m.note;
  find('.studio-case').href=asset('../../projects/'+m.project+'.html');
  screen.setAttribute('aria-label',m.title+' in 3D');
  for(const [key,label] of Object.entries(m.variants||{})){
    const item=document.createElement('button');item.type='button';item.textContent=label;
    item.setAttribute('aria-pressed',String(id===key));
    item.onclick=()=>changeModel(key);variants.append(item);
  }
  modal.classList.toggle('is-marine',Boolean(m.shell));
  modal.dataset.subject=id;
  if(m.shell){
    const button=document.createElement('button');
    button.type='button';button.className='shell-toggle';button.textContent='Hide shell';
    button.setAttribute('aria-pressed','false');
    button.onclick=()=>{
      const hide=button.getAttribute('aria-pressed')!=='true';
      button.setAttribute('aria-pressed',String(hide));
      button.textContent=hide?'Show shell':'Hide shell';
      engine.shell(hide);
      find('.studio-note').textContent=hide?'Each servo drives a pair of blades through a sliding linkage.':m.note;
    };
    variants.append(button);
  }
  button('layers').hidden=!m.explode && !m.shell;setLayers(false);
  status.textContent='Loading 3D model…';still(id);
  screen.focus({preventScroll:true});
  try{
    const viewer=await getScene();
    if(key!==version) return;
    if(!await viewer.show(screen,m,false,exploded) || key!==version) return;
    screen.querySelector('img')?.remove();status.textContent='';bar.hidden=false;
    if(m.details){focusBar.hidden=false;detail(0);}
    if(m.assembly){
      detailControls.hidden=false;
      transport=detailControls;
      report(exploded?0:1,false);
    }
  }catch{
    if(key!==version) return;
    engine?.detach();still(id);
    modal.classList.add('is-flat');
    status.textContent='3D unavailable · Showing a still view';
    screen.setAttribute('aria-label',m.title+' preview');
    bar.hidden=!m.variants;
  }
}
function showFilm(source){
  clear();modal.classList.add('is-video');
  modal.dataset.subject=source.dataset.film;
  find('h2').textContent=source.dataset.name;
  find('.studio-note').textContent=source.dataset.note;
  find('.studio-case').href=source.dataset.project;
  screen.setAttribute('aria-label',source.dataset.name+' demonstration');
  const video=document.createElement('video');
  video.controls=true;video.playsInline=true;video.muted=true;
  video.setAttribute('aria-label',source.dataset.note);
  const assembly=source.dataset.film==='assembly';
  const poster=source.querySelector('img');
  video.poster=poster?.currentSrc || poster?.dataset.src || poster?.src || asset('steel-flex-open.webp');
  const transparent=assembly && supportsAlpha(video);
  video.src=transparent ? asset('midnight.webm') : source.href;
  watchVideo(video,{
    alternate:transparent ? source.href : '',
    failed:()=>{if(video.isConnected)status.textContent='Video unavailable. Open the project for stills.';}
  });
  screen.append(video);video.focus({preventScroll:true});
  video.play().catch(()=>{});
}
function close(){
  if(!modal.open)return;
  if(history.state?.rxViewer)history.back();
  else{
    history.replaceState(history.state,'',location.pathname+location.search);
    sync();
  }
}
function sync(){
  const [id,mode]=location.hash.slice(7).split('/');
  const isModel=location.hash.startsWith('#model-') && Object.hasOwn(models,id);
  const film=location.hash.startsWith('#film-') && clips.get(location.hash.slice(6));
  if(!film && !isModel){
    if(modal.open) {
      clear();modal.close();document.documentElement.classList.remove('studio-open');
      origin?.focus({preventScroll:true});origin=null;visibleStart();
    }
    return;
  }
  if(!modal.open){
    finishIntro();
    document.documentElement.classList.add('studio-open');
    setFull(false);modal.showModal();hero?.classList.remove('is-live');
  }
  if(film)showFilm(film);
  else showModel(id,mode==='exploded' && models[id].assembly);
}
function open(hash,source){
  origin=source;
  history.pushState({rxViewer:true},'',hash);
  sync();
}
document.addEventListener('click',e=>{
  const a=e.target.closest('[data-model],[data-film]');
  if(!a || e.ctrlKey||e.altKey||e.shiftKey||e.metaKey||e.button!==0) return;
  e.preventDefault();
  open(a.dataset.model?'#model-'+a.dataset.model+(a.hasAttribute('data-exploded')?'/exploded':''):'#film-'+a.dataset.film,a);
});
window.addEventListener('hashchange',sync);
modal.addEventListener('cancel',e=>{e.preventDefault();close();});
modal.addEventListener('click',e=>{if(e.target===modal)close()});
button('close').onclick=close;
button('expand').onclick=()=>setFull(!pressed('expand'));
button('minus').onclick=()=>{pauseBuild();engine.zoom(.8);};
button('plus').onclick=()=>{pauseBuild();engine.zoom(1.25);};
button('reset').onclick=reset;
button('spin').onclick=()=>{pauseBuild();spin(!spinning);};
button('layers').onclick=()=>{
  stopSpin();
  if(models[active]?.assembly){
    const end=progress>.5?0:1;
    if(reduce.matches)seek(end);
    else play(end, end ? 4200 : 2450);
    return;
  }
  const next=!pressed('layers');setLayers(next);
  engine.explode(next);
};
screen.addEventListener('pointerdown',()=>{pauseBuild();stopSpin();});
screen.addEventListener('wheel',()=>{pauseBuild();stopSpin();},{passive:true});
screen.addEventListener('keydown',e=>{
  if(!active || bar.hidden || modal.classList.contains('is-flat'))return;
  const keys={ArrowLeft:()=>engine.rotate(-.15),ArrowRight:()=>engine.rotate(.15),
    ArrowDown:()=>engine.rotate(0,.15),ArrowUp:()=>engine.rotate(0,-.15),
    '+':()=>{pauseBuild();engine.zoom(1.25);},'=':()=>{pauseBuild();engine.zoom(1.25);},'-':()=>{pauseBuild();engine.zoom(.8);},Home:reset};
  if(Object.hasOwn(keys,e.key)){e.preventDefault();pauseBuild();stopSpin();keys[e.key]();}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopSpin();});

const homeControls=document.querySelector('#cover-transport');
const detailControls=find('#model-transport');
const indicator=document.querySelector('.build-indicator');
const media=reduce;
let introduced=false, pendingRestore=false;
function supportsAlpha(video){
  return Boolean(video.canPlayType('video/webm; codecs="vp9"')) && !/Apple Computer/.test(navigator.vendor);
}
function finishIntro(){
  document.documentElement.classList.remove('premiere','rolling');
}
let transport=null,progress=1,playing=false,queued=false,visible=false,film=null,destination=1;
for(const panel of [homeControls,detailControls].filter(Boolean)){
  panel.className='build-timeline';
  panel.innerHTML=`<button class="build-play" type="button"><svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><path/></svg><span>Replay</span></button>
  <input type="range" min="0" max="1000" value="1000" aria-label="Exoskeleton assembly progress">
  ${panel===homeControls?'<button type="button" class="build-split">Explode</button>':''}`;
  panel.querySelector('.build-play').onclick=()=>{
    if(playing)return pauseBuild();
    if(progress>=.999){
      if(panel===homeControls && !reduce.matches){
        document.documentElement.classList.add('premiere','rolling');
        window.scrollTo({top:0,behavior:'instant'});
      }
      seek(0);destination=1;
    }
    if(progress<=.001)destination=1;
    play(destination);
  };
  panel.querySelector('input').oninput=e=>{destination=1;seek(e.target.valueAsNumber/1000);};
  const toggle=panel.querySelector('.build-split');
  if(toggle)toggle.onclick=()=>{
    if(playing)return seek(destination);
    const end=progress>.5?0:1;
    if(media.matches||film)seek(end);else play(end,end?4800:2450);
  };
}
function report(value,running){
  progress=value;playing=running;
  if(!transport)return;
  const cover=transport===homeControls;
  const playButton=transport.querySelector('.build-play');
  const slider=transport.querySelector('input');
  const state=playing?'Pause':progress>.999?'Replay':progress<.001?'Play':'Resume';
  if(playButton.dataset.state!==state){
    playButton.dataset.state=state;
    playButton.querySelector('span').textContent=state;
    playButton.setAttribute('aria-label',state+' assembly animation');
    playButton.querySelector('path').setAttribute('d',playing?'M7 5v14M17 5v14':progress>.999?'M3 4v6h6M3 10a9 9 0 1 1 2 8':'M6 4v16l13-8Z');
  }
  slider.value=Math.round(progress*1000);
  slider.style.setProperty('--assembled',(progress*100)+'%');
  slider.setAttribute('aria-valuetext',Math.round(progress*100)+'% assembled');
  if(cover && hero){
    if(running){introduced=true;pendingRestore=false;}
    const split=transport.querySelector('.build-split');
    const action=playing?'Skip':progress>.5?'Explode':'Assemble';
    if(split.textContent!==action)split.textContent=action;
    indicator.hidden=progress>.999;
    const phase=progress<.02?'Exploded view':progress<.36?'Frame & cuffs':progress<.68?'Drives & linkage':progress<.999?'Cables & covers':'';
    if(indicator.textContent!==phase)indicator.textContent=phase;
    hero.classList.toggle('is-building',playing);
  }else{
    const open=progress<=.5;
    if(pressed('layers')!==open)setLayers(open);
  }
}
function cancelBuild(){
  queued=false;
  if(film){
    const video=film;film=null;
    releaseVideo(video);video.pause();video.removeAttribute('src');video.load();video.remove();
    hero.classList.remove('is-movie');
  }
  if(homeControls && transport===homeControls){
    homeControls.hidden=true;
    indicator.hidden=true;
    hero.classList.remove('is-building');
  }
  playing=false;transport=null;
}
function pauseBuild(){
  queued=false;
  if(!playing)return;
  if(film)film.pause();else engine?.stop();
  report(progress,false);
}
function seek(t){
  queued=false;
  if(film){
    film.pause();
    const current=film;
    const move=()=>{if(film===current && Number.isFinite(current.duration))current.currentTime=current.duration*t;};
    if(current.readyState)move();else current.addEventListener('loadedmetadata',move,{once:true});
  }else{
    stopSpin();
    if(transport===detailControls)detail(0);
    engine.seek(t);
  }
  report(t,false);
}
function play(end,duration=5600){
  queued=false;destination=end;
  if(film){
    const current=film;
    current.play().catch(()=>{if(current===film)report(progress,false);});return;
  }
  stopSpin();
  if(transport===detailControls)detail(0);
  engine.play(end,report,duration);
}
const canMount=()=>hero && visible && !modal.open && !document.hidden && !conserve && !media.matches;
let coverTimer,mounting=-1;
function visibleStart(){
  clearTimeout(coverTimer);
  if(canMount() && transport!==homeControls && mounting!==version && !film){
    coverTimer=setTimeout(async ()=>{
      if(!canMount())return;
      const ticket=mounting=version;
      try{await cover(!introduced && (!location.hash || location.hash==='#main'));}
      finally{if(mounting===ticket)mounting=-1;}
    },location.hash ? 230 : 70);
  }
  if(queued && visible && !document.hidden && !modal.open && transport===homeControls){
    if(media.matches)seek(1);else play(1,6800);
  }
}
if(hero){
  if(conserve||media.matches){
    finishIntro();
    setCoverPoster(false);
  }
  const observer=new IntersectionObserver(entries=>{
    visible=entries.at(-1).intersectionRatio>=.24;
    if(!visible && playing && transport===homeControls){
      pauseBuild();queued=destination===1;
    }
    visibleStart();
  },{threshold:[0,.24]});
  observer.observe(hero);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && playing && transport===homeControls){
      pauseBuild();queued=destination===1;
    }else visibleStart();
  });
  window.addEventListener('pageshow',e=>{
    if(!e.persisted || media.matches || !visible || transport!==homeControls)return;
    seek(0);queued=true;visibleStart();
  });
  media.addEventListener('change',()=>{if(media.matches && transport)seek(1);visibleStart();});
  const skip=document.querySelector('.skip-intro');
  pendingRestore=skip.dataset.skipped==='true';
  skip.hidden=false;
  skip.onclick=()=>{
    finishIntro();pendingRestore=true;
    if(transport===homeControls)seek(1);
  };
  document.querySelector('.stage').addEventListener('focusin',e=>{
    if(e.target!==skip && !e.target.closest(".build-play"))finishIntro();
  });
}
function movieCover(key,intro){
  if(key!==version || modal.open)return;
  hero.classList.remove('is-live');
  const video=document.createElement('video');
  film=video;video.muted=true;video.playsInline=true;video.setAttribute('aria-hidden','true');
  video.preload='auto';video.src=asset(supportsAlpha(video)?'assembly-lite.webm':'assembly-lite.mp4');
  video.onloadeddata=()=>{
    if(key!==version || film!==video || video.isConnected)return;
    hero.append(video);hero.classList.add('is-movie');
    transport=homeControls;homeControls.hidden=false;
    const start=intro && !pendingRestore;
    seek(start?0:1);queued=start;visibleStart();
  };
  video.ontimeupdate=()=>{if(film===video && !video.paused)report(video.currentTime/video.duration,true);};
  video.onplay=()=>{if(film===video)report(progress,true);};
  video.onended=()=>{if(film===video)report(1,false);};
  watchVideo(video,{
    eager:true,
    canResume:()=>film===video && playing && canMount(),
    alternate:video.src.endsWith('.webm') ? asset('assembly-lite.mp4') : '',
    failed:()=>{if(film===video){setCoverPoster(false);cancelBuild();}}
  });
}
async function cover(animate){
  if(!hero || modal.open)return;
  const key=version;
  const intro=animate && !pendingRestore;
  setCoverPoster(intro);
  hero.classList.remove('is-movie');
  if(intro && document.documentElement.classList.contains('premiere')){
    // Let the poster enter before starting the renderer.
    await new Promise(done=>setTimeout(done,400));
    if(key!==version || !canMount())return;
  }
  await sampled;
  if(key!==version || !canMount())return;
  if(slow)return movieCover(key,intro);
  try{
    const viewer=await getScene();
    if(key!==version || !canMount())return;
    if(!await viewer.show(hero,models.flex,true,intro) || key!==version)return;
    hero.classList.add('is-live');
    viewer.canvas.onwebglcontextlost=()=>{
      if(key!==version || modal.open)return;
      pauseBuild();viewer.detach();loading=engine=null;
      if(canMount())movieCover(key,!media.matches);
      else cancelBuild();
    };
  }catch{
    if(key!==version || !canMount())return;
    engine?.detach();if(!film)movieCover(key,intro);
    return;
  }
  homeControls.hidden=false;transport=homeControls;destination=1;
  if(pendingRestore)return seek(1);
  report(intro?0:1,false);queued=intro;visibleStart();
}

if(hero){
  let drag, moved=false;
  hero.addEventListener('pointerdown',e=>{
    if(e.button!==0 || !hero.classList.contains('is-live'))return;
    drag={x:e.clientX,y:e.clientY};moved=false;
    hero.setPointerCapture(e.pointerId);
  });
  hero.addEventListener('pointermove',e=>{
    if(!drag)return;
    const dx=drag.x-e.clientX, dy=drag.y-e.clientY;
    if(!moved && Math.hypot(dx,dy)<5)return;
    if(!moved){finishIntro();pauseBuild();engine.stop();}
    moved=true;drag={x:e.clientX,y:e.clientY};
    engine.rotate(dx*.011,dy*.011);
  });
  hero.addEventListener('lostpointercapture',()=>{drag=null});
  hero.addEventListener('click',e=>{
    if(moved && e.detail){e.preventDefault();e.stopPropagation();}moved=false;
  });
  hero.addEventListener('dragstart',e=>e.preventDefault());
}
sync();
