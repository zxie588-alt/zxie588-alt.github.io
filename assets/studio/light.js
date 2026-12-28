// Independent of the CAD loader. A bank of long exposures and a layer of travelling dust.
(() => {
  const stage = document.querySelector('.stage');
  const html=document.documentElement;
  const stageStart=()=>{
    if(document.hidden || !html.classList.contains('premiere'))return;
    requestAnimationFrame(()=>requestAnimationFrame(()=>html.classList.add('rolling')));
  };
  // Wait for a paint of the actual product, independent of the shader compilation time.
  const poster=stage.querySelector('.assembly-surface img');
  const painted=Promise.race([poster.decode().catch(()=>{}),new Promise(resolve=>setTimeout(resolve,1100))]);
  painted.then(stageStart);
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden && !html.classList.contains('rolling'))stageStart();
  });
  const canvas = stage?.querySelector('.light-field');
  const ctx = canvas?.getContext('2d', {alpha:true});
  if(!ctx)return;
  const root=document.documentElement, reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const opening=()=>root.classList.contains('premiere');
  const pi=Math.PI, sin=Math.sin, cos=Math.cos, clamp=x=>Math.min(1,Math.max(0,x));
  const smooth=x=>clamp(x)**2*(3-2*clamp(x));
  let w,h,s,mobile,count;
  let seed=3149;
  function random(){seed=seed*16807%2147483647;return seed/2147483647;}
  const mote=Array.from({length:790},()=>({
    x:random(),y:random(),z:random(),a:random()*2*pi,f:.25+random(),r:random(),v:random()-.5
  }));
  // The luminous edge folds back into the caustic at the right of the product.
  function ribbon(t,d,b){
    const x=t*1.16-.08;
    let y=.89-.69*x+.1*sin(6.7*x-.82)+.078*sin(10.2*x+.11);
    y+=d*(.016+.12*cos(7.4*x-1.2)) + d*d*(.035-.055*sin(x*9));
    if(b)y=1.05-.88*x-.16*sin(5.96*x-.44)+d*(.018+.086*cos(x*8+.6))+.022*d*d;
    if(mobile)y=.45+y*.425+.05*sin(4*x);
    return [w*x,h*y];
  }
  function light(c,x,y,rx,ry,stops){
    c.save();c.translate(x,y);c.scale(rx,ry);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    for(const [offset,colour] of stops)g.addColorStop(offset,colour);
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
  }
  function build(){
    mobile=w<=900;
    count=mobile?400:790;
    const scale=Math.min(1.5,devicePixelRatio||1,1680/w,1150/h);
    canvas.width=Math.round(w*scale);
    canvas.height=Math.round(h*scale);
    ctx.setTransform(scale,0,0,scale,0,0);
    s=mobile ? .78:Math.min(1.24,Math.max(.8,w/1350));
  }
  let visible=false,raf=0,elapsed=0,last=0,mx=0,my=0,px=0,py=0;
  function draw(time){
    const t=time/1000;
    const ease=opening()?smooth((t-1.32)/1.45):1;
    const fx=mobile ? .5:.5+.19*ease, fy=mobile ? .47+.155*ease:.49-.062*ease;
    px+=(mx-px)*.06;py+=(my-py)*.06;
    const dx=s*(px*16+sin(t*.48)*5),dy=s*(py*13+sin(t*.7)*6);
    ctx.clearRect(0,0,w,h);
    ctx.globalCompositeOperation='lighter';
    ctx.globalAlpha=1;
    const pulse=opening()?Math.exp(-((t-.8)**2)*3):0;
    light(ctx,fx*w+dx,fy*h+dy,w*(mobile ? .63:.285),h*(mobile ? .29:.53),
      [[0,'#70d7ff8c'],[.33,'#437fef59'],[.68,'#2e59be3a'],[1,'#15349500']]);
    if(pulse>.01){
      ctx.globalAlpha=pulse;
      light(ctx,fx*w,fy*h,w*.57,h*.26,[[0,'#92dcffb0'],[.44,'#186dee4f'],[1,'#2356cf00']]);
    }
    const burst=opening()?1-smooth(t/2.8):0;
    for(let i=0;i<count;i++){
      const p=mote[i],u=(p.x+t*(.016+.028*p.f))%1;
      let x,y;
      if(i<count*.55){
        [x,y]=ribbon(u,p.v*2+sin(t*.4+p.a)*.13,i%3===0);
        y+=h*(p.y-.5)*.118*p.z+dy;x+=dx;
      }else{
        x=w*p.x+18*sin(t*.18+p.a)+dx*p.z;
        y=h*((p.y+1-(t*.012*p.f)%1)%1)+dy*p.z;
      }
      const a=p.a+t*(.33+p.f*.12);
      const r=(.9-.66*smooth(t/1.4))*(.4+p.z);
      if(burst>0){
        x=x*(1-burst)+(fx+.52*r*cos(a))*w*burst;
        y=y*(1-burst)+(fy+.66*r*sin(a))*h*burst;
      }
      let brightness=mobile?smooth((y/h-.29)*5):.18+.82*smooth((x/w-.26)*4.2);
      brightness=brightness*(1-burst)+burst;
      const star=p.r**5, radius=(.38+star*1.18)*s;
      ctx.globalAlpha=(.18+.75*(sin(t*p.f*2+p.a)*.5+.5))*brightness*(.48+.48*p.z);
      ctx.fillStyle=i%5?'#9bdaff':'#cdbaff';
      ctx.beginPath();ctx.arc(x,y,radius,0,2*pi);ctx.fill();
      if(star>.9){
        const size=radius*(4.8+p.z*6);
        light(ctx,x,y,size,size,[[0,'#60baffab'],[.32,'#2076ef3a'],[1,'#1936e200']]);
      }
    }
    // Focused flares travel along the same two curves as the dust.
    for(let i=0;i<3;i++){
      const u=(.35+.257*i+t*.033)%1, [x,y]=ribbon(u,-.145,i===1);
      ctx.globalAlpha=smooth((u-.31)*6)*(.58+.28*sin(t+i));
      light(ctx,x+dx,y+dy,132*s,54*s,[[0,'#5deaffbc'],[.22,'#35a0ff8a'],[1,'#15459900']]);
    }
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  }
  function loop(now){
    raf=0;
    if(!visible||document.hidden||reduced.matches||root.classList.contains('studio-open')){last=0;return;}
    if(!last||now-last>32){
      if(last)elapsed+=Math.min(now-last,90);
      draw(elapsed);last=now;
    }
    raf=requestAnimationFrame(loop);
  }
  function wake(){if(!raf && visible)raf=requestAnimationFrame(loop);}
  new ResizeObserver(()=>{
    const width=stage.clientWidth,height=stage.clientHeight;
    if(!width||!height||(width===w&&height===h))return;
    w=width;h=height;build();draw(elapsed);wake();
  }).observe(stage);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;wake();}).observe(stage);
  new MutationObserver(()=>{if(opening())elapsed=0;wake();}).observe(root,{attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',wake);
  reduced.addEventListener('change',()=>{if(reduced.matches)root.classList.remove('premiere','rolling');wake();});
  stage.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse')return;
    const box=stage.getBoundingClientRect();
    mx=(e.clientX-box.left)/w-.5;my=(e.clientY-box.top)/h-.5;
  },{passive:true});
  stage.addEventListener('pointerleave',()=>{mx=my=0});
  document.querySelector('.assembly-field').addEventListener('animationend',e=>{
    if(e.animationName==='dock')root.classList.remove('premiere','rolling');
  });
  const sections=new IntersectionObserver(entries=>{
    for(const e of entries)if(e.isIntersecting){
      if(!reduced.matches && e.boundingClientRect.top>0)e.target.classList.add('on-view');
      sections.unobserve(e.target);
    }
  },{threshold:.075});
  document.querySelectorAll('.collection-heading,.project-tile,.section-heading,.fit-card,.credential-card,.exp-item,.contact-inner').forEach(el=>{
    if(el.matches('article,li'))el.style.setProperty('--delay',(Array.from(el.parentElement.children).indexOf(el)%3)*70+'ms');
    sections.observe(el);
  });
})();
