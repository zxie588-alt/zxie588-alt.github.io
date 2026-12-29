// Only automatic previews adapt to rendering speed. Explicit 3D requests always work.
export const conserve=navigator.connection?.saveData||/2g/.test(navigator.connection?.effectiveType);
export let slow=false;
export const sampled=new Promise(resolve=>{
  if(conserve || !document.querySelector('.stage') || matchMedia('(prefers-reduced-motion: reduce)').matches){
    resolve();return;
  }
  let last,intervals=0,late=0;
  function sample(now){
    if(document.hidden){last=undefined;}
    else{
      if(last!==undefined){
        intervals++;
        if(now-last>64)late++;
      }
      last=now;
      // Ignore isolated first-paint stalls. No WebGL probe or device fingerprint.
      if(late>=4 || intervals>=10){
        slow=late>=4;
        if(slow)document.documentElement.classList.add('light-motion');
        resolve();return;
      }
    }
    requestAnimationFrame(sample);
  }
  requestAnimationFrame(sample);
});
