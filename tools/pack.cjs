/* node tools/pack.cjs [path-to-output.html] – no build-time packages needed */
'use strict';
const fs=require('node:fs'), path=require('node:path');
const root=path.resolve(__dirname,'..');
const data=file=>fs.readFileSync(path.join(root,file));
const read=file=>data(file).toString('utf8');
const base=file=>data(file).toString('base64');
const output=path.resolve(process.argv[2]||'gushi-offline.html');
if(output===path.join(root,'index.html'))throw Error('Choose a separate output file');
const seal='data:image/svg+xml;base64,'+base('seal.svg');
const names={jade:'you',amo:'amo',liu:'liu',jin:'jin',weng:'weng',lake:'lake'};
const art={};
for(const file of fs.readdirSync(path.join(root,'art'))){
  if(!/^(?:plate[1-9]|river|(?:jade|amo|liu|jin|weng|lake)-[\da-f]+)\.webp$/.test(file))continue;
  const name=file.split(/[.-]/)[0];
  art[names[name]||name]=base('art/'+file);
}
if(Object.keys(art).length!==16)throw Error('Incomplete art');
function inlineArt(images){
  const urls=Object.create(null);
  for(const [name,bytes] of Object.entries(images)){
    const raw=atob(bytes),arr=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)arr[i]=raw.charCodeAt(i);
    urls[name]=URL.createObjectURL(new Blob([arr],{type:'image/webp'}));
  }
  for(const name of ['river','lake'])document.documentElement.style.setProperty('--art-'+name,'url("'+urls[name]+'")');
  window.INLINE_ART=urls;
}
function style(css){
  return css.replace(/url\(["']?art\/(river|lake)[^)]*\)/g,'var(--art-$1)')
    .replace(/url\(["']?(fonts\/[\w-]+\.woff2)["']?\)/g,(m,p)=>'url("data:font/woff2;base64,'+base(p)+'")');
}
const legal=['brush','kai'].map(key=>'<script type="text/plain" id="OFL-'+key+'">\n'+read('fonts/OFL-'+key+'.txt')+'\n</script>').join('\n');
const html=read('index.html')
  .replace(/<meta property="og:image".*?>\s*/g,'')
  .replace(/<link rel="(?:manifest|apple-touch-icon|preload)"[^>]*>\s*/g,'')
  .replace(/<style>[\s\S]*?<\/style>/g,style)
  .replace("retry.href='light.html'+location.hash;","retry.href=location.href;")
  .replace("retry.textContent='打开轻量版';","retry.textContent='重新打开';")
  .replace("a.href='./index.html?v='+Date.now()+location.hash;","a.href='https://tonylin231011.github.io/gushi-xunbao/';")
  .replace("a.textContent='重试完整版';","a.textContent='访问网站';")
  .replaceAll('seal.svg',seal)
  .replace('</head>',()=>'<script>('+inlineArt+')('+JSON.stringify(art)+');</script>\n</head>')
  .replace('</body>',()=>legal+'\n</body>');
if(/<script src=|<link rel="(?:manifest|preload|stylesheet)"|url\(["']?(?:art|fonts)\//.test(html))throw Error('External dependency left in document');
fs.mkdirSync(path.dirname(output),{recursive:true});
fs.writeFileSync(output,html);
console.log(output,Buffer.byteLength(html),'bytes');
