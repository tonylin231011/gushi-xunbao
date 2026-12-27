/* 数据只属于本站。页面联网优先，版本化静态文件由本次安装的缓存提供。 */
'use strict';
const VERSION='atelier-01';
const PREFIX='gushi-xunbao-'+self.registration.scope+'-';
const NAME=PREFIX+VERSION;
const files=[
  'index.html','ink.css','arena.css','seal.svg','manifest.webmanifest',
  'fonts/kai.woff2','fonts/brush.woff2',
  'art/icon192.png','art/icon512.png','art/river.webp',
  'art/lake-fd97423012.webp','art/jade-92aa86d85c.webp','art/amo-9fafbd6f9e.webp',
  'art/liu-5e80e3062b.webp','art/jin-3ff8876719.webp','art/weng-e8121f2caf.webp',
  ...Array.from({length:9},(_,i)=>'art/plate'+(i+1)+'.webp'),
  ...['poems','notes','icons','questions','core','gallery','duel','tandem','start'].map(n=>'js/'+n+'.js')
];
const abs=x=>new URL(x,self.registration.scope).href;
const paths=new Set(files.map(abs));
const home=abs('index.html');
self.addEventListener('install',e=>{
 e.waitUntil((async()=>{
  const cache=await caches.open(NAME);
  const reqs=files.map(x=>new Request(abs(x)+(/^(?:art|fonts)\//.test(x)?'':'?v='+VERSION),{cache:'no-cache'}));
  await cache.addAll(reqs);
  await self.skipWaiting();
 })());
});
self.addEventListener('activate',e=>{
 e.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==NAME)await caches.delete(key);
  await self.clients.claim();
 })());
});
self.addEventListener('fetch',e=>{
 const req=e.request;
 if(req.method!=='GET')return;
 const url=new URL(req.url);
 const plain=url.origin+url.pathname;
 if(plain!==self.registration.scope&&!paths.has(plain))return;
 if(req.mode==='navigate'&&(plain===home||plain===self.registration.scope)){
   e.respondWith((async()=>{
     if(self.navigator.onLine===false){
       const ready=await caches.match(home,{cacheName:NAME,ignoreSearch:true});
       if(ready)return ready;
     }
     const ctl=new AbortController(),id=setTimeout(()=>ctl.abort(),4500);
     try{
       const r=await fetch(req,{cache:'no-cache',signal:ctl.signal});
       if(r.ok)return r;
     }catch(e){}finally{clearTimeout(id)}
     return (await caches.match(home,{cacheName:NAME,ignoreSearch:true}))||fetch(req);
   })());return;
 }
 if(!paths.has(plain))return;
 e.respondWith((async()=>{
   if(url.searchParams.has('v')&&url.searchParams.get('v')!==VERSION){
     try{const r=await fetch(req);if(r.ok)return r}catch(e){}
   }
   const cached=await caches.match(plain,{cacheName:NAME,ignoreSearch:true});
   if(cached)return cached;
   return fetch(req);
 })());
});
