// Static asset build for GitHub Pages. Run with Node + sharp, then build_catalog.py.
// Keep the original URLs for CSS, no-srcset browsers and full-size links.
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
process.chdir(path.resolve(__dirname, '..'));

const files = new Map();
function add(file, width, quality) {
  const widths = files.get(file) || new Map();
  widths.set(width, Math.max(quality, widths.get(width) || 0));
  files.set(file, widths);
}

const pages = ['index.html', 'catalog.html', ...fs.readdirSync('projects')
  .filter(f => f.endsWith('.html')).map(f => 'projects/'+f)];
for (const page of pages) {
  const html = fs.readFileSync(page, 'utf8');
  for (const [tag, type, file] of html.matchAll(/<(?:img|video)\b[^>]*?\s((?:data-)?src|(?:data-)?poster)="(?:\.\.\/)?(assets\/(?!previews\/)[^"?]+\.(?:webp|jpg|png))[^"]*"[^>]*>/g)) {
    if (type.endsWith('poster')) {
      add(file, 768, 81);
      continue;
    }
    if (file.endsWith('/steel-flex-open.webp')) {
      add(file,768,86);
      continue;
    }
    const technical = /studio\/|scope|plot|certificate|_cfd_|wing_|bom_|results|diagram|profile|trial|heights|schematic|pressure/i.test(file);
    if (file.endsWith('/payload.webp')) add(file, 256, 84);
    add(file, 448, technical ? 83 : 76);
    add(file, 768, technical ? 84 : 78);
    if (page.startsWith('projects/') && !file.endsWith('/payload.webp')) add(file, 1120, technical ? 86 : 80);
  }
}
for (const model of ['octo','jellyfish','steel-straight','rig']) add('assets/studio/'+model+'.webp',128,80);
add('assets/studio/silk.webp', 1600, 87);
add('assets/studio/silk-mobile.webp', 824, 86);

let count=0, bytes=0;
const outputs=new Set();
async function build([file, widths]) {
  const input=fs.readFileSync(file);
  if(input.length<14500)return;
  const {width}=await sharp(input).metadata();
  const stem=file.replace('assets/','assets/previews/').replace(/\.\w+$/,'');
  fs.mkdirSync(path.dirname(stem),{recursive:true});
  for(const [requested,quality] of [...widths].sort((a,b)=>a[0]-b[0])){
    if(requested>width*1.12 && input.length<85000)continue;
    const target=Math.min(width,requested);
    const name=stem+'-'+target+'.webp';
    if(outputs.has(name))continue;
    const data=await sharp(input).resize({width:target,withoutEnlargement:true})
      .webp({quality,effort:5,smartSubsample:true}).toBuffer();
    if(data.length>input.length*.87)continue;
    outputs.add(name);
    fs.writeFileSync(name,data);
    count++;bytes+=data.length;
    if(target===width)break;
  }
}

async function main(){
  const pending=Array.from(files.entries());
  const worker=async()=>{while(pending.length)await build(pending.pop());};
  await Promise.all(Array.from({length:4},worker));
  console.log(count+' preview files, '+Math.round(bytes/1024)+' KiB');
}
main().catch(err=>{console.error(err);process.exitCode=1;});
