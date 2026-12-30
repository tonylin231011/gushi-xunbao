/* 数据只属于本站。页面缓存优先、后台更新，版本化静态文件由本次安装的缓存提供。 */
'use strict';
const VERSION='scroll-07';
const PREFIX='gushi-xunbao-'+self.registration.scope+'-';
const NAME=PREFIX+VERSION;
const files=[
  'index.html','light.html','seal.svg','manifest.webmanifest',
  'fonts/kai.woff2','fonts/brush.woff2',
  'art/icon192.png','art/icon512.png','art/river.webp',
  'art/lake-fd97423012.webp','art/jade-92aa86d85c.webp','art/amo-9fafbd6f9e.webp',
  'art/liu-5e80e3062b.webp','art/jin-3ff8876719.webp','art/weng-e8121f2caf.webp',
  ...Array.from({length:9},(_,i)=>'art/plate'+(i+1)+'.webp')
];
const abs=x=>new URL(x,self.registration.scope).href;
const paths=new Set(files.map(abs));
const home=abs('index.html');
self.addEventListener('install',e=>{
 e.waitUntil((async()=>{
  const cache=await caches.open(NAME);
  const req=x=>new Request(abs(x)+(/^(?:art|fonts)\//.test(x)?'':'?v='+VERSION),{cache:'no-cache'});
  /* 分级缓存：核心文件必须成功；图片字体逐个 best-effort，单个失败不拖垮整版更新
     （旧版 addAll 任一失败就让新版 SW 整体安装失败，旧缓存继续服役造成版本对撞）。 */
  const core=['index.html','light.html','seal.svg','manifest.webmanifest'];
  // 安装和后台刷新使用同一个缓存键，避免 ignoreSearch 优先命中旧副本。
  await Promise.all(core.map(async x=>{
    const response=await fetch(req(x));
    if(!response.ok)throw new Error('Missing '+x);
    await cache.put(abs(x),response);
  }));
  await Promise.all(files.filter(x=>!core.includes(x)).map(x=>cache.add(req(x)).catch(()=>{})));
  const start=await cache.match(home,{ignoreSearch:true});
  if(!start||!(await start.text()).includes('name="gushi-version" content="'+VERSION+'"')){
    await caches.delete(NAME);
    throw new Error('Waiting for the matching page version');
  }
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
 if(req.mode==='navigate'&&(plain===home||plain===self.registration.scope||plain===abs('light.html'))){
   const page=plain===abs('light.html')?plain:home;
   /* stale-while-revalidate：有缓存立即返回，后台拉新版更新缓存；
      无缓存时不设短超时，像没有 SW 一样等浏览器自己连。
      旧逻辑 4.5 秒 abort 后缓存缺失再兜底失败，respondWith reject，
      平板慢网直接显示「无法连接 (-2)」，同域无 SW 的站却能开。 */
   e.respondWith((async()=>{
     const cache=await caches.open(NAME);
     const cached=await cache.match(page,{ignoreSearch:true});
     const network=fetch(req,{cache:'no-cache'}).then(async r=>{
       if(r.status===200 && !r.redirected){
         try{
           const html=await r.clone().text();
           if(html.includes('</html>') && (page===home ? html.includes('name="gushi-version"') : html.includes('轻量版')))
             await cache.put(page,r.clone());
         }catch(err){}
       }
       return r;
     });
     if(cached){
       e.waitUntil(network.catch(()=>{}));
       return cached;
     }
     return network;
   })());return;
 }
 if(!paths.has(plain))return;
 e.respondWith((async()=>{
   if(url.searchParams.has('v')&&url.searchParams.get('v')!==VERSION){
     try{const r=await fetch(req);if(r.ok)return r}catch(e){}
   }
   const cached=await caches.match(plain,{cacheName:NAME,ignoreSearch:true});
   if(cached)return cached;
   const response=await fetch(req);
   if(response.status===200 && !response.redirected && !req.headers.has('range') &&
      /^(image|font)\//.test(response.headers.get('content-type')||'')){
     const copy=response.clone();
     e.waitUntil(caches.open(NAME).then(c=>c.put(plain,copy)).catch(()=>{}));
   }
   return response;
 })());
});
