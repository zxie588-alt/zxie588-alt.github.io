import * as T from './three.min.js';

const clamp = (x,a,b) => Math.max(a,Math.min(x,b));
const v = (...xyz) => new T.Vector3(...xyz);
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
  const draw = () => renderer.render(scene,camera);
  orbit.addEventListener('change', draw);
  const light = (hex,power,dir) => {
    const l=new T.DirectionalLight(hex,power);
    l.position.set(...dir);scene.add(l);
  };
  scene.add(new T.HemisphereLight(0xf5fbff,0xd5dfea,1.36));
  light(0xfff8eb,2.3,[-4,7,5]);
  light(0xc8e1ff,1.35,[5,2,-3]);
  light(0xffffff,.67,[3,-2,4]);
  light(0xf2fbff,1.45,[-4,4,-5]);
  const loader = new T.GLTFLoader().setMeshoptDecoder(T.MeshoptDecoder);
  const cache = new Map();
  let model, root, host, cover, bounds, movements, radius, part, animation, request=0;
  const resize = new ResizeObserver(() => {
    if (!root || !host?.clientWidth) return;
    frame();draw();
  });
  function frame(){
    const width=host.clientWidth, height=host.clientHeight;
    if (!width || !height) return;
    const ratio=width/height;
    const density=Math.min(cover ? 1.7 : 2, window.devicePixelRatio||1, 2400/Math.max(width,height));
    if(renderer.getPixelRatio()!==density) renderer.setPixelRatio(density);
    if(canvas.width!==Math.floor(width*density) || canvas.height!==Math.floor(height*density)) renderer.setSize(width,height,false);
    const h=Math.max(bounds.h,bounds.w/ratio) / (cover ? .94 : ratio<1 ? .92 : .84);
    Object.assign(camera,{left:-h*ratio/2,right:h*ratio/2,top:h/2,bottom:-h/2});
    camera.updateProjectionMatrix();
  }
  // Fit the projected vertices instead of the eight corners of a large CAD bounding box.
  function measure() {
    root.updateMatrixWorld(true);
    const view=new T.Matrix4().lookAt(v(...model.eye),v(),v(0,1,0)).invert();
    const box=new T.Box3(), pt=v();
    root.traverse(m=>{
      if(!m.isMesh) return;
      const pos=m.geometry.attributes.position;
      const transform=new T.Matrix4().multiplyMatrices(view,m.matrixWorld);
      for(let i=0;i<pos.count;i++) box.expandByPoint(pt.fromBufferAttribute(pos,i).applyMatrix4(transform));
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
  function reset(intro=false){
    stop();
    part=0;position(0);
    bounds=measure();
    const center=bounds.center;
    orbit.target.copy(center);
    camera.zoom=1;
    camera.up.set(0,1,0);
    const offset=v(...model.eye).normalize().multiplyScalar(5);
    camera.position.copy(center).add(offset);
    orbit.update();frame();draw();
    if (intro && !reduced.matches) {
      const settle=t=>{
        camera.position.copy(offset).applyAxisAngle(camera.up,(t-1)*.72).add(center);
        orbit.update();draw();
      };
      settle(0);tween(1430,settle);
    }
  }
  // Locate components using the centres of the two CAD poses in metres.
  function focus(index) {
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
      camera.updateProjectionMatrix();orbit.update();draw();
    });
  }
  function explode(open){
    const before=part, after=open?1:0;
    position(after);
    const next=measure(), prev=bounds;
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
      frame();orbit.update();draw();
    });
  }
  function rotate(dx,dy=0) {
    const d = new T.Spherical().setFromVector3(camera.position.clone().sub(orbit.target));
    d.theta+=dx;d.phi=clamp(d.phi+dy,.02,Math.PI-.02);
    camera.position.setFromSpherical(d).add(orbit.target);
    orbit.update();draw();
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
      rotate(Math.min(45,now-last)*.00042);last=now;
      animation=requestAnimationFrame(step);
    }
    animation=requestAnimationFrame(step);
  }
  function detach(){
    request++;stop();resize.disconnect();canvas.remove();
    host=null;
    if(root) scene.remove(root);
    root=null;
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
    if(!cache.has(key)){
      cache.set(key,loader.loadAsync(new URL(key+'.glb',import.meta.url).href)
        .then(g=>g.scene).catch(e=>{cache.delete(key);throw e;}));
    }
    const data=await cache.get(key);
    if(token!==request)return false;
    cache.delete(key);cache.set(key,Promise.resolve(data));
    for(const k of cache.keys()){
      if(cache.size<=3) break;
      if(k==='flex') continue;
      cache.get(k).then(purge,()=>{});cache.delete(k);
    }
    model=options;cover=isCover;host=element;
    orbit.enabled=!cover;
    canvas.style.touchAction=cover?'pan-y':'none';
    canvas.setAttribute('aria-hidden','true');
    root = new T.Group();
    data.rotation.z = key === 'flex' ? .34 : 0; root.add(data);scene.add(root);
    movements=[];
    data.traverse(node=>{
      if(Array.isArray(node.userData.explode)){
        const base=node.userData.start || (node.userData.start=node.position.clone());
        node.position.copy(base);
        movements.push({node,base,shift:v(...node.userData.explode)});
      }
    });
    const box = new T.Box3().setFromObject(data);
    radius=box.getSize(v()).length()/2;
    root.scale.setScalar(1/radius);
    root.position.copy(box.getCenter(v())).multiplyScalar(-1/radius);
    host.append(canvas);resize.observe(host);
    reset(intro);
    return true;
  }
  return {show,detach,stop,spin,rotate,zoom,reset,explode,focus,canvas};
}
