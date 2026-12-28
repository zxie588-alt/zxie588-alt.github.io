// Analytic HDR light tent. Long softboxes make the edges readable as the viewer orbits.
export function lightTent(T) {
  const width=512, height=256, pixels=new Uint16Array(4*width*height);
  const panels=[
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
    const ambient=el>0 ? .16+.52*Math.sin(el) : .045+.19*Math.sin(-el);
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
