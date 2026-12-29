import {loadModel} from './media.js?v=1';
import * as T from './three.min.js?v=orbit1';
import {lightTent,brushMetal,polishAircraft} from './finish.js?v=metal2';

const clamp = (x,a,b) => Math.max(a,Math.min(x,b));
const v = (...xyz) => new T.Vector3(...xyz);
// Only inline views use simplified meshes. Detail views keep their original geometry.
const previews = {flex:'steel-flex-lite',octo:'octo-lite',jellyfish:'jellyfish-lite',straight:'steel-straight-lite'};
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

// One canvas for the cover and detail views. Only redraw when the view changes.
export function createScene() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', {alpha:true, antialias:true});
  if (!gl) throw Error('WebGL unavailable');
  const renderer = new T.WebGLRenderer({canvas, context:gl, alpha:true, antialias:true});
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1,1,1,-1,.02,100);
  const orbit = new T.OrbitControls(camera,canvas);
  orbit.enableDamping = false;
  orbit.minZoom = .45;
  orbit.maxZoom = 6;
  orbit.zoomSpeed = .85;
  orbit.rotateSpeed = .66;
  orbit.zoomToCursor = true;
  let adjusting=false;
  // Pointer events, orbit changes and ResizeObserver can all land in the same frame.
  let redraw=0;
  function draw(){
    if(redraw)return;
    redraw=requestAnimationFrame(()=>{
      redraw=0;
      if(root && host)renderer.render(scene,camera);
    });
  }
  function update(){
    adjusting=true;orbit.update();adjusting=false;draw();
  }
  orbit.addEventListener('change',()=>{ if(!adjusting)draw(); });
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=.91;
  let standard,jewellery;
  // Cool grazing lights pick up the steel edges without tinting the other projects.
  const rim = new T.DirectionalLight(0x78bcff,2.25);
  const fill = new T.DirectionalLight(0x9aaaff,1.32);
  rim.position.set(2,3,-2);fill.position.set(-3,-2,.8);
  scene.add(rim,fill);
  const loader = new T.GLTFLoader().setMeshoptDecoder(T.MeshoptDecoder);
  const cache = new Map();
  let timeline,progress=1;
  let model, root, host, cover, bounds, movements, radius, part, animation, request=0;
  const resize = new ResizeObserver(() => {
    if (!root || !host?.clientWidth) return;
    frame();draw();
  });
  function frame(){
    const width=host.clientWidth, height=host.clientHeight;
    if (!width || !height) return;
    const ratio=width/height;
    const pixels=cover ? 650000 : 2000000;
    const density=Math.min(cover ? (width<520 ? 1.65 : 1.3) : 2, window.devicePixelRatio||1,
      Math.sqrt(pixels/(width*height)),2400/Math.max(width,height));
    if(renderer.getPixelRatio()!==density) renderer.setPixelRatio(density);
    if(canvas.width!==Math.floor(width*density) || canvas.height!==Math.floor(height*density)) renderer.setSize(width,height,false);
    const h=Math.max(bounds.h,bounds.w/ratio) / (cover ? .94 : ratio<1 ? .92 : .84);
    Object.assign(camera,{left:-h*ratio/2,right:h*ratio/2,top:h/2,bottom:-h/2});
    camera.updateProjectionMatrix();
  }
  // Fit the projected vertices instead of the eight corners of a large CAD bounding box.
  function measure(bands) {
    root.updateMatrixWorld(true);
    const view=new T.Matrix4().lookAt(v(...model.eye),v(),v(0,1,0)).invert();
    const box=new T.Box3(), pt=v();
    root.traverse(m=>{
      if(!m.isMesh) return;
      const pos=m.geometry.attributes.position;
      const transform=new T.Matrix4().multiplyMatrices(view,m.matrixWorld);
      const projected=new T.Box3();
      for(let i=0;i<pos.count;i++) projected.expandByPoint(pt.fromBufferAttribute(pos,i).applyMatrix4(transform));
      box.union(projected);
      if(bands){
        let node=m;
        while(node && !node.userData.explode) node=node.parent;
        if(!node) throw Error('Assembly part has no motion group');
        const direction=new T.Matrix4().multiplyMatrices(view,node.parent.matrixWorld);
        const delta=v(...node.userData.explode).applyMatrix4(direction).sub(v().applyMatrix4(direction));
        bands.push({projected,delta,phase:node.userData.phase});
      }
    });
    const size=box.getSize(v());
    return {h:size.y,w:size.x,center:box.getCenter(v()).applyMatrix4(view.invert())};
  }
  function position(fraction){
    for(const item of movements) item.node.position.copy(item.base).addScaledVector(item.shift,fraction);
  }
  function stop(){
    cancelAnimationFrame(animation);
    animation=0;
  }
  function tween(ms,apply){
    stop();
    if(reduced.matches) return apply(1);
    let start;
    function tick(now){
      start ??= now;
      const t=Math.min((now-start)/ms,1);
      apply(1-Math.pow(1-t,3));
      animation=t<1 ? requestAnimationFrame(tick) : 0;
    }
    animation=requestAnimationFrame(tick);
  }
  // Exploded views are presentation offsets, not a simulation of hardware clearances.
  const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  const separation=(t,phase)=>1-smooth((t-phase*.66)/.365);
  function plan(bands){
    const world=new T.Matrix4().lookAt(v(...model.eye),v(),v(0,1,0));
    const frames=[];
    for(let i=0;i<=100;i++){
      const box=new T.Box3();
      for(const {projected,delta,phase} of bands){
        const spread=separation(i/100,phase);
        box.expandByPoint(projected.min.clone().addScaledVector(delta,spread));
        box.expandByPoint(projected.max.clone().addScaledVector(delta,spread));
      }
      const size=box.getSize(v());
      frames.push({h:size.y,w:size.x,center:box.getCenter(v()).applyMatrix4(world)});
    }
    // Ease the framing through changes in which part defines the outer silhouette.
    return frames.map((f,i)=>{
      if(i===0||i===100)return f;
      const lo=Math.max(0,i-8), hi=Math.min(100,i+8);
      const avg={h:0,w:0,center:v()};
      let total=0;
      for(let k=lo;k<=hi;k++){
        const weight=9-Math.abs(i-k), g=frames[k];total+=weight;
        avg.center.addScaledVector(g.center,weight);avg.h+=g.h*weight;avg.w+=g.w*weight;
      }
      avg.center.divideScalar(total);
      avg.h=Math.max(f.h,avg.h/total);avg.w=Math.max(f.w,avg.w/total);
      return avg;
    });
  }
  function assemble(t){
    progress=clamp(t,0,1);
    for(const item of movements){
      item.node.position.copy(item.base).addScaledVector(item.shift,separation(progress,item.phase));
    }
    const i=Math.min(99,Math.floor(progress*100)), sub=progress*100-i;
    const first=timeline[i],last=timeline[i+1];
    const headroom=1+.09*(1-smooth(progress));
    bounds={h:(first.h+(last.h-first.h)*sub)*headroom,w:(first.w+(last.w-first.w)*sub)*headroom,
      center:first.center.clone().lerp(last.center,sub)};
    orbit.target.copy(bounds.center);
    const angle=(smooth(progress)-1)*.145;
    camera.zoom=1;
    camera.position.set(...model.eye).normalize().multiplyScalar(5).applyAxisAngle(camera.up,angle).add(orbit.target);
    frame();update();
  }
  function seek(t){stop();assemble(t);}
  function reset(){
    stop();
    camera.up.set(0,1,0);
    if(model.assembly) return assemble(1);
    if(model.shell)shell(false);
    part=0;position(0);
    bounds=root.children[0].userData.closedFit??=measure();
    orbit.target.copy(bounds.center);
    camera.zoom=1;
    camera.position.set(...model.eye).normalize().multiplyScalar(5).add(bounds.center);
    frame();update();
  }
  // Advance with visible time only. A delayed download or background tab never eats the entrance.
  function play(end, report, duration=5600){
    stop();
    const start=progress, distance=end-start;
    let last, elapsed=0, next=0;
    function tick(now){
      // Avoid redrawing an entire assembly at 144+ Hz on high-refresh screens.
      if(now<next){animation=requestAnimationFrame(tick);return;}
      next=Math.max(next+1000/60,now+8);
      if(!document.hidden && last) elapsed+=Math.min(380,now-last);
      last=document.hidden?undefined:now;
      const t=Math.min(1,elapsed/Math.max(1,duration*Math.abs(distance)));
      assemble(start+distance*t);
      animation=t<1 ? requestAnimationFrame(tick) : 0;
      report(progress,t<1);
    }
    report(start,true);
    animation=requestAnimationFrame(tick);
  }
  // Locate components using the centres of the two CAD poses in metres.
  function focus(index) {
    if(model.assembly && progress!==1)seek(1);
    const from=orbit.target.clone(), zoom=camera.zoom;
    const offset=camera.position.clone().sub(from);
    const target=index===0 ? bounds.center : root.children[0].localToWorld(v(...model.details[index-1]));
    const direction=v(...model.eye).normalize().multiplyScalar(5);
    const reach=Math.min(camera.right,camera.top)*2*radius;
    const scale=index===0 ? 1 : clamp(reach/(index===1 ? .22 : .295),1.35,4.5);
    tween(610,t=>{
      orbit.target.lerpVectors(from,target,t);
      camera.position.lerpVectors(offset,direction,t).add(orbit.target);
      camera.zoom=zoom+(scale-zoom)*t;
      camera.updateProjectionMatrix();update();
    });
  }
  function explode(open){
    const before=part, after=open?1:0;
    position(after);
    const data=root.children[0].userData;
    const next=data[open?'openFit':'closedFit']??=measure(), prev=bounds;
    const oldCenter=orbit.target.clone(), shift=next.center.clone().sub(oldCenter);
    const offset=camera.position.clone().sub(oldCenter);
    const startZoom=camera.zoom;
    tween(680,t=>{
      part=before+(after-before)*t;
      position(part);
      orbit.target.copy(oldCenter).addScaledVector(shift,t);
      camera.position.copy(orbit.target).add(offset);
      camera.zoom=startZoom+(1-startZoom)*t;
      bounds={h:prev.h*(1-t)+next.h*t,w:prev.w*(1-t)+next.w*t};
      frame();update();
    });
  }
  function rotate(dx,dy=0) {
    const d = new T.Spherical().setFromVector3(camera.position.clone().sub(orbit.target));
    d.theta+=dx;d.phi=clamp(d.phi+dy,.02,Math.PI-.02);
    camera.position.setFromSpherical(d).add(orbit.target);
    update();
  }
  function zoom(scale){
    camera.zoom=clamp(camera.zoom*scale,orbit.minZoom,orbit.maxZoom);
    camera.updateProjectionMatrix();draw();
  }
  function spin(on) {
    stop();
    if (!on) return;
    let last=performance.now();
    function step(now) {
      if(now-last<15){animation=requestAnimationFrame(step);return;}
      rotate(Math.min(45,now-last)*.00042);last=now;
      animation=requestAnimationFrame(step);
    }
    animation=requestAnimationFrame(step);
  }
  function detach(){
    cancelAnimationFrame(redraw);redraw=0;
    request++;stop();resize.disconnect();canvas.remove();
    host=null;
    if(root) scene.remove(root);
    root=null;
  }
  function shell(hidden){
    root.traverse(node=>{
      if(['hood','lid','collar'].includes(node.userData.group))node.visible=!hidden;
    });
    draw();
  }
  function purge(group){
    group.traverse(m=>{
      if(!m.isMesh)return;
      m.geometry.dispose();m.material.dispose();
    });
  }
  async function show(element, options, isCover=false, intro=false){
    detach();
    const token=request;
    const key=options.id;
    const file=(isCover && previews[key]) || options.file || key;
    if(!cache.has(file)){
      cache.set(file,loadModel(loader,new URL(file+'.glb?v='+(options.polished?'metal2':'orbit1'),import.meta.url))
        .then(g=>g.scene).catch(e=>{cache.delete(file);throw e;}));
    }
    const data=await cache.get(file);
    if(token!==request)return false;
    cache.delete(file);cache.set(file,Promise.resolve(data));
    for(const k of cache.keys()){
      if(cache.size<=3) break;
      if(k===previews.flex) continue;
      cache.get(k).then(purge,()=>{});cache.delete(k);
    }
    model=options;cover=isCover;host=element;
    scene.environment=model.polished ? (jewellery??=lightTent(T,true)) : (standard??=lightTent(T));
    renderer.toneMappingExposure=model.polished ? .95 : .91;
    scene.environmentRotation.y={octo:1.74,payload:.62,jellyfish:.34,straight:1.45,kit:1.6,rig:1.22,sensor:1.45,ventilation:1.4}[key]??.54;
    rim.visible=fill.visible=!!model.assembly;
    orbit.enabled=!cover;
    canvas.style.touchAction=cover?'pan-y':'none';
    canvas.setAttribute('aria-hidden','true');
    root = new T.Group();
    data.rotation.z = key === 'flex' ? .34 : 0; root.add(data);scene.add(root);
    movements=[];
    data.traverse(node=>{
      if(node.isMesh){
        brushMetal(node.material);
        if(model.polished)polishAircraft(T,node);
      }
      if(Array.isArray(node.userData.explode)){
        const base=node.userData.start || (node.userData.start=node.position.clone());
        node.position.copy(base);
        movements.push({node,base,shift:v(...node.userData.explode),phase:node.userData.phase});
      }
    });
    const box = data.userData.fitBox??=new T.Box3().setFromObject(data,true);
    radius=box.getSize(v()).length()/2;
    root.scale.setScalar(1/radius);
    root.position.copy(box.getCenter(v())).multiplyScalar(-1/radius);
    host.append(canvas);resize.observe(host);
    if(model.assembly){
      timeline=data.userData.timeline;
      if(!timeline){
        const bands=[];measure(bands);
        timeline=data.userData.timeline=plan(bands);
      }
      seek(intro ? 0 : 1);
    }else reset();
    return true;
  }
  return {show,shell,detach,stop,seek,play,spin,rotate,zoom,reset,explode,focus,canvas};
}
