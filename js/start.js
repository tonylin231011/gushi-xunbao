'use strict';
if(!window.POEMS||POEMS.length!==75||!window.POEM_NOTES||POEM_NOTES.length!==75||!window.Quiz||!window.PK||!window.Tandem||!window.Gallery||!window.Flower){
  throw new Error('诗卷尚未载入完整');
}
/* 先撤下启动屏再渲染：平板慢渲染不应触发看门狗；渲染报错时保留已渲染内容，只加一条可见提示。 */
document.getElementById('opening').remove();
try{
  Gallery.home();
  if(location.hash==='#duo')Tandem.setup();
  else if(location.hash==='#arena')PK.showLobby();
  else if(location.hash==='#flower')Flower.open();
  else if(location.hash==='#album')Gallery.album();
  else if(/^#poem-([1-9]|[1-6][0-9]|7[0-5])$/.test(location.hash))Gallery.enter(Number(location.hash.slice(6)),'btnGo');
}catch(err){
  const bar=document.createElement('div');
  bar.setAttribute('role','alert');
  bar.style.cssText='position:fixed;left:12px;right:12px;top:12px;z-index:99;background:#fff8e6;border:1px solid #c9a227;border-radius:10px;padding:12px 16px;color:#5b4a12;font-size:15px;line-height:1.6';
  bar.textContent='页面启动遇到问题，已显示的内容可以继续使用。也可以打开轻量版，或刷新重试。('+(err&&err.message?String(err.message).slice(0,90):'未知错误')+') ';
  const light=document.createElement('a');light.href='light.html'+location.hash;light.textContent='打开轻量版';
  const again=document.createElement('a');again.href='./index.html?v='+Date.now()+location.hash;again.textContent='刷新重试';again.style.marginLeft='12px';
  bar.appendChild(light);bar.appendChild(again);
  document.body.appendChild(bar);
}
function offlineInfo(s){
  window.offlineStatus=s;
  const info=document.getElementById('offlineInfo');
  if(info)info.textContent=s;
}
if(window.INLINE_ART){
  offlineInfo('本文件已内置全部诗画和对战，语音功能由浏览器提供。');
}else if(location.protocol!=='file:' && 'serviceWorker' in navigator && window.isSecureContext){
  offlineInfo('正在准备离线诗卷，请先保持联网。');
  async function prepareOffline(){
    const version=document.querySelector('meta[name="gushi-version"]').content;
    const script='./sw.js?v='+encodeURIComponent(version);
    try{
      const reg=await navigator.serviceWorker.register(script,{scope:'./',updateViaCache:'none'});
      function observe(sw){
        if(!sw||!sw.scriptURL.endsWith('?v='+version))return;
        function state(){
          if(sw.state==='activated')offlineInfo('离线诗卷已就绪。断网也能点选闯关、打擂、同屏对诗和飞花成卷。');
          else if(sw.state==='redundant'&&reg.active!==sw)offlineInfo('本次未能更新离线诗卷，请联网刷新后再试。');
        }
        sw.addEventListener('statechange',state);state();
      }
      reg.addEventListener('updatefound',()=>observe(reg.installing));
      observe(reg.installing||reg.waiting||reg.active);
      navigator.serviceWorker.addEventListener('controllerchange',()=>observe(navigator.serviceWorker.controller));
    }catch(e){offlineInfo('此环境未能保存离线诗卷，请保持联网或使用离线文件。')}
  }
  prepareOffline();
}else offlineInfo('当前浏览环境不支持离线缓存。');
