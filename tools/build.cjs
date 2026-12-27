/* Build a single, non-module entry document. Game data and code must be usable even if
   the connection drops after this request. Art and fonts remain individually cacheable. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),babel=require('@babel/core'),terser=require('terser');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const write=(f,s)=>fs.writeFileSync(path.join(root,f),s,'utf8');
const seal='data:image/svg+xml;base64,'+Buffer.from(read('seal.svg')).toString('base64');
function compatibleCSS(text){
  // Physical edges for browsers that support grid and custom properties but not inset.
  return text.replace(/([;{])inset:([^\n;}]+)/g,(all,sep,v)=>{
    const a=v.trim().split(/\s+/);
    if(a.length>4||a.some(x=>!/^[-a-z0-9.%]+$/i.test(x)))return all;
    const [top,right=top,bottom=top,left=right]=a;
    return sep+'top:'+top+';right:'+right+';bottom:'+bottom+';left:'+left+';inset:'+v;
  });
}
async function legacy(js){
  const result=babel.transformSync(js,{babelrc:false,configFile:false,sourceType:'script',comments:false,
    presets:[[require('@babel/preset-env'),{targets:{ie:'11'},modules:false}]]});
  const out=await terser.minify(result.code,{ecma:5,compress:{passes:1},mangle:true,format:{inline_script:true,comments:false}});
  if(!out.code||/<\/script/i.test(out.code))throw Error('Invalid script');
  return out.code;
}
async function build(){
  const html=read('tools/page.html'),scripts=[];
  const version=html.match(/name="gushi-version" content="([^"]+)"/)[1];
  if(!read('sw.js').includes("VERSION='"+version+"'"))throw Error('Update the worker version before publishing');
  const source=html.replace(/<link rel="stylesheet" href="([^"?]+)\?v=([^"]+)">/g,(m,f,v)=>{
    if(v!==version)throw Error(f+' version');
    return '<style>\n'+compatibleCSS(read(f))+'\n</style>';
  }).replace(/<script src="([^"?]+)\?v=([^"]+)"><\/script>/g,(m,f,v)=>{
    if(v!==version)throw Error(f+' version');
    scripts.push(read(f));
    return '';
  });
  if(!scripts.length||!scripts.at(-1).includes('Gallery.home'))throw Error('Missing app entry');
  const js=read('js/compat.js')+'\n;\n'+scripts.join('\n;\n').replaceAll('seal.svg',seal);
  const code=await legacy(js);
  const out=source.replaceAll('seal.svg',seal).replace('</body>',()=>'<script>\n'+code+'\n</script>\n</body>');
  if(/<script src=|<link rel="stylesheet"/.test(out))throw Error('External startup resource');
  write('index.html',out);
  console.log('index.html',version,Buffer.byteLength(out),'bytes, no external JS or CSS');
  const light=read('tools/light.html').replace('/*POEMS*/',()=>read('js/poems.js'));
  write('light.html',light);
  console.log('light.html',Buffer.byteLength(light),'bytes');
}
build().catch(e=>{console.error(e);process.exitCode=1});
