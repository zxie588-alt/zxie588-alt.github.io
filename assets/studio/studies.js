// Illustrative geometry only. The case pages hold the measured and simulated results.
const cache = new WeakMap();
const {sin,cos,exp,tanh,PI} = Math;
const tau = 2*PI;
function colour(c,x,y,u,v,stops){
  const g=c.createLinearGradient(x,y,u,v);
  stops.forEach((stop,i)=>g.addColorStop(i/(stops.length-1),stop));
  return g;
}
function halo(c,x,y,w,h,tint){
  c.save(); c.translate(x,y); c.scale(w,h);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,tint); g.addColorStop(1,'transparent');
  c.fillStyle=g; c.fillRect(-1,-1,2,2); c.restore();
}
function trace(c,ink,weight){
  c.strokeStyle=ink; c.lineWidth=weight; c.stroke();
}
function oval(c,x,y,w,h,tint,weight=.6){
  c.beginPath(); c.ellipse(x,y,w,h,0,0,tau); trace(c,tint,weight);
}
function grid(c,base,angle,skew,depth,w,ink){
  c.beginPath();
  for(let k=-8;k<=8;k++){
    const x=k*w/8, y=k*depth/8;
    c.moveTo(195+x-skew,base+x*angle-depth); c.lineTo(195+x+skew,base+x*angle+depth);
    c.moveTo(195-w+skew*k/8,base+y-w*angle); c.lineTo(195+w+skew*k/8,base+y+w*angle);
  }
  trace(c,ink,.48);
}
function range(c,fn,steps=120,lo=-1,hi=1){
  c.beginPath();
  for(let i=0;i<=steps;i++)fn(c,lo+(hi-lo)*i/steps);
}
function height(u,v){
  const z=101*exp(-10*(u+.4)**2-4.4*(v+.12)**2)+66*exp(-11*(u-.44)**2-5*(v-.1)**2);
  return z*(1+.02*sin(21*u+7*v)*cos(12*v)) + 3*sin(5*u-8*v)+1.8*cos(10*u+6*v);
}
function terrain(c){
  halo(c,149,102,138,98,'#098fe83b'); halo(c,258,128,128,78,'#155cff40');
  grid(c,151,.111,-42,53,142,'#3889ff89');
  const light=colour(c,0,23,0,191,['#dbffff','#56fff9','#30caff','#4076ff','#5d73ed']);
  const body=colour(c,0,25,0,202,['#0cb0da','#075587','#0c316c','#0c1b43','#051430']);
  for(let j=0;j<=80;j++){
    const v=j/40-1;
    range(c,(g,u)=>g.lineTo(195+142*u-42*v,142+16*u+53*v-height(u,v)),108);
    c.lineTo(337-42*v,169+53*v); c.lineTo(53-42*v,137+53*v); c.closePath();
    c.globalAlpha=.34; c.fillStyle=body;c.fill(); c.globalAlpha=1;
    if(j%5===0){
      range(c,(g,u)=>g.lineTo(195+142*u-42*v,142+16*u+53*v-height(u,v)),108);
      c.globalAlpha=.45; trace(c,light,.58);
    }
    c.fillStyle=light;
    for(let i=0;i<=107;i++){
      const u=i/53.5-1,z=height(u,v),r=.92+.47*(.5+.5*cos(i*853+j*345));
      c.globalAlpha=.68+.28*cos(i*37+j*49);
      c.fillRect(195+142*u-42*v-r/2,142+16*u+53*v-z-r/2,r,r);
    }
  }
  c.globalAlpha=1;
  for(const [x,y] of [[143,29],[253,88]]){
    halo(c,x,y,36,30,'#65fcff4f');
    c.beginPath(); c.moveTo(x,y-6); c.lineTo(x,y-16); trace(c,'#bbfeff90',.7);
    oval(c,x,y,3,3,'#c6ffff',.9);
  }
}
function scan(c,t){
  const u=.87*sin(.68*t+.21), x=195+142*u;
  c.globalCompositeOperation='lighter';
  range(c,(g,v)=>g.lineTo(x-42*v,142+16*u+53*v-height(u,v)),90);
  trace(c,'#0dbaff50',6);
  trace(c,'#59ffff',1.15);
  c.lineTo(x-42,203+16*u); c.lineTo(x+42,97+16*u); c.closePath();
  c.fillStyle=colour(c,0,28,0,186,['#21eeff33','#51fcff0d']);c.fill();
  const v=.4*sin(t*1.3), y=142+16*u+53*v-height(u,v);
  halo(c,x-42*v,y,17,12,'#9dffffc0');
}
function chimney(c){
  grid(c,164,.015,-34,48,148,'#3972c563');
  halo(c,195,150,170,69,'#156fc856');halo(c,195,69,60,95,'#773bffa6');
  const glass=colour(c,35,110,355,170,['#47deff2f','#256dee97','#ac8bffa8','#215eea81','#24e3fd26']);
  const ink=colour(c,33,134,359,152,['#67eaff','#327bff','#dbcaff','#2c99ff','#43fcff']);
  const tube=colour(c,178,0,212,0,['#315deb45','#b2a7ff99','#4927af58','#211e9049','#9393ffb8']);
  for(let i=0;i<3;i++)oval(c,195,161+i*5,159,36,i===2?'#5490ff':'#4897ef73',.75);
  c.beginPath(); c.ellipse(195,161,159,36,0,0,tau);
  c.fillStyle=glass;c.fill();
  c.beginPath();
  c.moveTo(36,161);c.lineTo(166,130);c.bezierCurveTo(177,127,178,119,178,110);
  c.lineTo(178,33);c.lineTo(212,33);c.lineTo(212,110);
  c.bezierCurveTo(212,119,213,127,224,130);c.lineTo(354,161);
  c.ellipse(195,161,159,36,0,0,PI);c.closePath();c.fillStyle=glass;c.fill();trace(c,ink,1);
  for(let i=0;i<40;i++){
    const a=tau*i/40, x=cos(a),y=sin(a)*.226;
    c.beginPath();c.moveTo(195+159*x,171+159*y);
    c.lineTo(195+159*x,161+159*y);c.lineTo(195+29*x,130+29*y);
    c.quadraticCurveTo(195+17*x,127+17*y,195+17*x,110+17*y);
    if(i%4===0)c.lineTo(195+17*x,33+17*y);
    trace(c,i%5===0?'#d1f4ffae':'#89bfff60',i%5===0?.85:.53);
  }
  for(let j=0;j<=7;j++){
    const r=29+j*130/7;oval(c,195,130+(r-29)*31/130,r,r*.226,ink,j===0||j===7?1:.4);
  }
  c.fillStyle=tube;c.fillRect(178,33,34,78);
  for(let i=0;i<=10;i++)oval(c,195,33+i*7.8,17,4,i%5?'#b19eff77':'#ded6ff',i%5?.52:1);
  oval(c,195,33,15,3,'#dacfff');
  for(const z of [118,123,127])oval(c,195,z,17+(z-116)*.48,4+(z-116)*.1,'#c3c6ffb0');
  for(let i=0;i<8;i++){
    const a=tau*i/8;
    halo(c,195+158*cos(a),161+36*sin(a),18,13,'#40efff86');
  }
}
function flowPoint(g,q,i){
  const a=tau*i/18;
  const r=8+175*(1-Math.min(1,q/.6))**1.72;
  const z=q<.47?167-(183-r)*.145:143-151*((q-.47)/.53)**1.19;
  const haze=Math.max(0,q-.78)*48;
  g.lineTo(195+cos(a)*(r+haze)+haze*sin(25*q+a)*.65,z+r*.22*sin(a));
}
function updraft(c,t){
  c.globalCompositeOperation='lighter';
  const light=colour(c,0,0,0,205,['#895bff00','#b693ff','#702fff','#149dee','#70ffff']);
  for(let i=0;i<18;i++){
    const line=(g,q)=>flowPoint(g,q,i);
    range(c,line,70,0,1);c.globalAlpha=i<10?.28:.14;trace(c,light,.86);
    for(let j=0;j<3;j++){
      const q=(i*.413+t*(.208+.024*sin(i))+j/3)%1;
      c.globalAlpha=Math.min(1,q*16,(1-q)*10);
      range(c,line,7,Math.max(0,q-.066),q);trace(c,light,1.22);
      range(c,line,2,Math.max(0,q-.011),q);trace(c,'#d5fdff',1.53);
    }
  }
}
// The main foil has a dropped centre, two shoulders and a short return at each tip.
function foil(g,u,v){
  const a=Math.abs(u),mid=.5+.5*tanh((.335-a)*48),tip=.5+.5*tanh((a-.78)*48);
  const span=(u*153)*(1+.055*v);
  const x=198+span+(v-.5)*(-41+21*u);
  const y=91+u*34+mid*35+tip*9+18*a*a+(v-.5)*(97+mid*13-tip*26)
    -13*sin(PI*v)*(1-.5*mid)+3*sin(u*7)*v;
  g.lineTo(x,y);
}
function wing(c){
  halo(c,188,119,186,102,'#5922c784');
  halo(c,281,99,118,84,'#5730f480');
  const ink=colour(c,10,52,371,131,['#837dff','#c3a0ff','#875bff','#fae6ff','#736dff']);
  const shell=colour(c,9,127,377,135,['#1a2376','#341572','#734add','#210960','#6139bf','#290f73','#182067']);
  c.beginPath();
  for(let j=0;j<=200;j++)foil(c,j/100-1,0);
  for(let j=0;j<=40;j++)foil(c,1,j/40);
  for(let j=200;j>=0;j--)foil(c,j/100-1,1);
  for(let j=40;j>=0;j--)foil(c,-1,j/40);
  c.closePath(); c.fillStyle=shell;c.fill();trace(c,ink,1.6);
  c.save();c.clip();
  const gleam=colour(c,0,18,0,194,['#ded9ffae','#5e42d35e','#3523e642','#180046ac','#9554ff81']);
  c.fillStyle=gleam;c.fillRect(0,0,390,235);
  for(let j=0;j<=78;j++){
    const u=j/39-1;
    range(c,(g,v)=>foil(g,u,v),37,0,1);
    trace(c,j%6?'#c5a6ff89':'#dfd3ffb3',j%6?.54:.88);
  }
  for(let i=0;i<=31;i++){
    const v=.5-.5*cos(PI*i/31);
    range(c,(g,u)=>foil(g,u,v),195);
    c.globalAlpha=i%5===0?1:.68;trace(c,ink,i%5===0?.93:.65);
  }
  c.restore();
  for(const sign of [-1,1]){
    c.beginPath();foil(c,sign*.7,.56);foil(c,sign*.45,.09);foil(c,sign*.7,.13);
    trace(c,'#c1e8ff',1.23);
    for(let d=-1;d<=1;d++){
      range(c,(g,v)=>foil(g,sign*(.336+d*.012),v),48,0,1);
      trace(c,'#bc9cff86',1.3);
    }
  }
  range(c,(g,u)=>foil(g,u,1),175); trace(c,'#a34dff78',5);trace(c,'#e2b9ff',1.3);
}
function wake(c,t){
  c.globalCompositeOperation='lighter';
  const glow=colour(c,0,10,0,226,['#975cff00','#c6a4ff','#8f54ff','#aab7ff','#836bff00']);
  for(let i=0;i<18;i++){
    const u=i/17*1.9-.95, a=34*u;
    const line=(g,q)=>g.lineTo(199+153*u+(q-.5)*(-77+35*u)+12*sin(q*6.4-.7),
      3+a*.38+232*q-17*sin(q*PI)**2+5*sin(u*6));
    range(c,line,50,0,1);c.globalAlpha=.24;trace(c,glow,.52);
    const q=(t*(.26+.032*cos(i*2))+i*.317)%1;
    c.globalAlpha=.68;range(c,line,7,Math.max(0,q-.068),q);trace(c,glow,1.14);
  }
}
const paintings={'terrain-mapping':[terrain,scan],'solar-chimney':[chimney,updraft],'front-wing':[wing,wake]};
export function paintStudy(canvas,key,t=0){
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  if(!c||!w||!h)return;
  const art=paintings[key],scale=Math.min(w/390,h/235);
  c.save();c.resetTransform();c.clearRect(0,0,w,h);
  if(!art){c.restore();return;}
  const fit=g=>g.setTransform(scale,0,0,scale,(w-390*scale)/2,(h-235*scale)/2);
  if(typeof OffscreenCanvas==='function'){
    let layer=cache.get(canvas);
    if(!layer||layer.key!==key||layer.paper.width!==w||layer.paper.height!==h){
      const paper=new OffscreenCanvas(w,h),g=paper.getContext('2d');
      fit(g);art[0](g);layer={key,paper};cache.set(canvas,layer);
    }
    c.drawImage(layer.paper,0,0);
  }else{
    fit(c);art[0](c);
  }
  fit(c);c.lineCap='round';art[1](c,t);c.restore();
}
