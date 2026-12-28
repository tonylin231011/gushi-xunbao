'use strict';
if(!window.POEMS||POEMS.length!==75||!window.POEM_NOTES||POEM_NOTES.length!==75||!window.Quiz||!window.PK||!window.Tandem||!window.Gallery||!window.Flower){
  throw new Error('诗卷尚未载入完整');
}
Gallery.home();
document.getElementById('opening').remove();
if(location.hash==='#duo')Tandem.setup();
else if(location.hash==='#arena')PK.showLobby();
else if(location.hash==='#flower')Flower.open();
else if(location.hash==='#album')Gallery.album();
else if(/^#poem-([1-9]|[1-6][0-9]|7[0-5])$/.test(location.hash))Gallery.enter(Number(location.hash.slice(6)),'btnGo');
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
