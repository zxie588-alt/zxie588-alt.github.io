// Analytic HDR light tent. Long softboxes make the edges readable as the viewer orbits.
export function lightTent(T, polished=false) {
  const width=512, height=256, pixels=new Uint16Array(4*width*height);
  const panels=polished?[
    // Broad fill, strip lights, flags and a warm bounce for the aircraft's metal finishes.
    [-1.05,.87,.52,.45,.37, 3.8,4.3,5.2],
    [-.85,.88,.43,.052,.058, 9.9,10.1,10.5],
    [.13,.31,.115,1.04,.09, 8.8,9.3,10.2],
    [.65,.99,.30,.34,.22, 2.5,2.7,3.1],
    [1.23,.43,.24,.6,.25, 4.4,4.4,4.6],
    [1.64,.20,.045,.72,.055, 10.2,10.4,10.7],
    [2.54,.57,.36,.52,.15, 6,6.3,6.7],
    [-2.79,.035,.049,.73,.047, 11.2,10.6,9.8],
    [-2.11,.13,.21,.83,.25, 5,5.2,5.8],
    [-1.26,-.42,.105,.25,.15, 5.1,5.6,6.7],
    [-.32,-.69,.72,.076,.06, 2.65,2.36,1.89],
    [1.24,-.60,.58,.085,.075, 2.35,2.32,2.3],
    [2.03,-.72,.205,.14,.16, 2.1,2.3,3.4]
  ]:[
    // azimuth, elevation, half width, half height, feather, RGB radiance
    [-.93,.69,.49,.45,.13, 5.9,6.35,7.2],
    [ .36,.89,1.08,.11,.055, 5.3,5.6,6.1],
    [1.25,.23,.10,.84,.06, 7.6,7.9,8.5],
    [-1.56,-.05,.16,.78,.08, 4.4,4.9,5.7],
    [2.51,.79,.52,.37,.17, 7.5,8.1,9.2],
    [-2.46,.19,.23,.86,.08, 4.1,5.1,6.4],
    [-.32,-.65,.65,.07,.045, 1.6,1.35,1.15],
    [1.88,-.37,.32,.15,.10, 2.4,1.7,1.2]
  ];
  for (let y=0;y<height;y++) {
    const el=((y+.5)/height-.5)*Math.PI;
    const ambient=polished ? .083+.35*Math.pow(Math.sin(el),2)+.19*Math.max(0,Math.cos(2.6*el+.56)) : el>0 ? .16+.52*Math.sin(el) : .045+.19*Math.sin(-el);
    for(let x=0;x<width;x++){
      const az=((x+.5)/width-.5)*2*Math.PI;
      let r=ambient,g=ambient,b=ambient;
      for(const box of panels){
        const u=Math.abs(az-box[0])-box[2],w=Math.abs(el-box[1])-box[3];
        const s=Math.min(1,Math.max(0,.5-Math.max(u,w)/box[4]));
        const weight=s*s*(3-2*s);
        r+=box[6]*weight;g+=box[6]*weight;b+=box[6]*weight;
      }
      const i=(y*width+x)*4;
      pixels[i]=T.DataUtils.toHalfFloat(r);pixels[i+1]=T.DataUtils.toHalfFloat(g);
      pixels[i+2]=T.DataUtils.toHalfFloat(b);pixels[i+3]=T.DataUtils.toHalfFloat(1);
    }
  }
  const map=new T.DataTexture(pixels,width,height,T.RGBAFormat,T.HalfFloatType);
  map.mapping=T.EquirectangularReflectionMapping;map.needsUpdate=true;
  return map;
}

// Vary the surface roughness in the part's local frame. Fade fine grain at a distance.
export function brushMetal(material) {
  if(material.metalness<.6 || material.userData.brushed)return;
  material.userData.brushed=true;
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 grainPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n grainPos = mat3(modelMatrix)*transformed;');
    shader.fragmentShader='varying vec3 grainPos;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float line=dot(grainPos,vec3(13.0,680.0,144.0));
      float fade=1.0-smoothstep(.25,1.1,fwidth(line));
      float grain=fract(sin(floor(line)*.892)*731.91);
      roughnessFactor=clamp(roughnessFactor+fade*(grain-.5)*.112,.16,.65);
    `);
  };
}

// The UAV uses an orthographic camera. A close studio strip varies across a flat panel
// as it turns, unlike a distant environment map. Keep the highlights in linear space.
export function polishAircraft(T,mesh) {
  const m=mesh.material;
  if(m.userData.studio) return;
  m.userData.studio=true;
  const windowPane=m.name==='green',lens=m.name==='glass';
  const metal=m.metalness>=.6;
  if(!windowPane&&!lens&&!metal)return;
  const kind=windowPane?'pane':lens?'optic':'metal';
  const previous=m.onBeforeCompile;
  m.customProgramCacheKey=()=> 'uav-polish-'+kind;
  m.onBeforeCompile=(shader,r)=>{
    previous.call(m,shader,r);
    if(lens||windowPane) {
      const bb=mesh.geometry.boundingBox;
      shader.uniforms.scopeCenter={value:bb.getCenter(new T.Vector3())};
      shader.uniforms.scopeSize={value:bb.getSize(new T.Vector3())};
      shader.vertexShader='uniform vec3 scopeCenter,scopeSize; varying vec2 scope;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
       #include <begin_vertex>
       scope=2.*(position.xy-scopeCenter.xy)/max(scopeSize.xy,vec2(.00001));`);
      shader.fragmentShader='varying vec2 scope;\n'+shader.fragmentShader;
    }
    const coating=windowPane?`
      float x=scope.x*.61 + scope.y*.92 + normal.x*.89 - normal.y*.72;
      float edge=1.0-smoothstep(.79,1.05,max(abs(scope.x),abs(scope.y)));
      float sheet=exp(-6.8*(x-.45)*(x-.45));
      float line=smoothstep(.04,.062,x)*(1.0-smoothstep(.079,.16,x));
      vec3 deep=mix(vec3(.002,.025,.038),vec3(.007,.125,.093),smoothstep(-1.35,1.25,x));
      outgoingLight=outgoingLight*.16+edge*(deep+vec3(.23,.43,.44)*(.30*sheet+.14*line));
      `:lens?`
      float radius=length(scope);
      vec2 off=scope+vec2(.32,-.32)-.29*normal.xy;
      float dotLight=exp(-43.*dot(off,off));
      float coating=exp(-7.*(radius-.54)*(radius-.54));
      vec3 reflection=vec3(.006,.072,.125)*coating*(.8-.56*scope.y);
      outgoingLight=vec3(.004,.008,.025)+reflection+vec3(1.,1.17,1.26)*dotLight+vec3(.08,.12,.16)*exp(-550.*(radius-.9)*(radius-.9));
      `:`
      vec3 refl=inverseTransformDirection(reflect(vec3(0.,0.,-1.),normal),viewMatrix);
      vec3 p=(vec4(-vViewPosition,0.)*viewMatrix).xyz+cameraPosition;
      float k=dot(refl,vec3(.78,.23,-.55))+dot(p,vec3(.39,.25,-.13));
      float glint=exp(-220.*(k-.245)*(k-.245));
      float windowLight=.71+.26*smoothstep(-.7,.21,k)+.09*glint;
      outgoingLight=outgoingLight*windowLight+diffuseColor.rgb*(.155*glint);
      `;
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',coating+'\n#include <opaque_fragment>');
  };
}
