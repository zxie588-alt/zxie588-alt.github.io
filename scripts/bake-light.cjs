// Render the two fixed optical layers once. The browser only animates the lights and particles.
// Run with Node and Playwright from the repository root. Set CHROMIUM_BIN for a local Chromium.
const fs = require('node:fs');
const {chromium} = require('playwright');
async function render() {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_BIN,headless:true});
  try {
    const page = await browser.newPage();
    for (const [w,h,file] of [[1440,770,'silk'],[540,785,'silk-mobile']]) {
      const pixels = await page.evaluate(function([w,h]) {
        const ambient=document.createElement('canvas'),lens=ambient.getContext('2d',{willReadFrequently:true});
        let mobile,s;
        const {sin,cos}=Math;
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
          const scale=mobile?1.65:1.5;
          ambient.width=Math.round(w*scale);
          ambient.height=Math.round(h*scale);

          lens.setTransform(scale,0,0,scale,0,0);
          s=mobile?.78:Math.min(1.24,Math.max(.8,w/1350));
          lens.globalCompositeOperation='lighter';
          const upper=mobile?.46:.18;
          light(lens,.91*w,upper*h,.46*w,.56*h,[[0,'#244eb385'],[.47,'#32319e33'],[1,'#19196700']]);
          light(lens,.525*w,(mobile?.64:.65)*h,.37*w,.46*h,[[0,'#1357c16b'],[.53,'#14299238'],[1,'#2f198700']]);
          light(lens,.81*w,(mobile?.71:.64)*h,.33*w,.42*h,[[0,'#174bb684'],[.55,'#28377e35'],[1,'#19196700']]);
          for(const b of [true,false]){
            const g=lens.createLinearGradient(0,0,w,0);
            for(const [x,colour] of (b?[
              [0,'#2938a000'],[.33,'#4829eb12'],[.52,'#5249feae'],[.68,'#2d7dff83'],[.88,'#6b65ffbb'],[1,'#512dab22']
            ]:[
              [0,'#493dbe46'],[.19,'#3763de0d'],[.33,'#3e58ff47'],[.49,'#3c83fff2'],[.62,'#77e6ffcf'],[.76,'#4384ffc7'],[.91,'#59beffeb'],[1,'#99caffb5']
            ]))g.addColorStop(x,colour);
            lens.strokeStyle=g;
            function filament(d,width,opacity){
              lens.globalAlpha=opacity*(b?.62:1);lens.lineWidth=width*s;lens.beginPath();
              for(let i=0;i<=165;i++){
                const [x,y]=ribbon(i/165,d,b);
                if(!i)lens.moveTo(x,y);else lens.lineTo(x,y);
              }
              lens.stroke();
            }
            // Broad falloff, a translucent fan of strands, then hairline highlights.
            for(let i=0;i<36;i++)filament(-.11-i/130,2+2.9*i,.085*Math.exp(-i*.077));
            for(let i=0;i<165;i++){
              const t=i/165;
              filament(-.125+1.62*t,1.15+1.15*t,.13*(1-t)**2+.01);
            }
            for(let i=0;i<43;i++)filament(.036+i*.048,.7,.045+.13*(1-i/43)**2);
            for(const d of [-.62,-.18,-.09,.02,.36,.68,1.31])filament(d,.87,.34);
          }
          lens.globalAlpha=1;
          // A vignette lets the strands fade beneath text, instead of applying a scrim to the model.
          lens.globalCompositeOperation='destination-in';
          const mask=lens.createLinearGradient(0,0,mobile?0:w,mobile?h:0);
          for(const [u,a] of (mobile?[[0,0],[.35,.12],[.49,1],[.79,.85],[.94,0]]:[[0,.28],[.285,.13],[.46,.93],[.98,1]])){
            mask.addColorStop(u,'rgba(0,0,0,'+a+')');
          }
          lens.fillStyle=mask;lens.fillRect(0,0,w,h);
        }
        build();
        lens.globalCompositeOperation='destination-over';lens.fillStyle='black';lens.fillRect(0,0,w,h);
        return ambient.toDataURL('image/webp',.94).split(',')[1];
      }, [w,h]);
      fs.writeFileSync('assets/studio/'+file+'.webp',Buffer.from(pixels,'base64'));
    }
  } finally { await browser.close(); }
}
render().catch(e=>{console.error(e);process.exitCode=1});
