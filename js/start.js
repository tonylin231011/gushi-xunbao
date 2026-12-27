'use strict';
if(!window.POEMS||POEMS.length!==75||!window.POEM_NOTES||POEM_NOTES.length!==75||!window.Quiz||!window.PK||!window.Tandem||!window.Gallery){
  throw new Error('诗卷尚未载入完整');
}
Gallery.home();
document.getElementById('opening').remove();
if(location.hash==='#duo')Tandem.setup();
else if(location.hash==='#arena')PK.showLobby();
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
  window.addEventListener('load',async()=>{
    try{
      const reg=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'});
      const sw=reg.installing||reg.waiting||reg.active;
      function state(){
        if(sw.state==='activated')offlineInfo('离线诗卷已就绪。断网也能点选闯关、打擂和同屏对诗。');
        else if(sw.state==='redundant')offlineInfo('本次未能更新离线诗卷，请联网刷新后再试。');
      }
      if(sw){sw.addEventListener('statechange',state);state()}
    }catch(e){offlineInfo('此环境未能保存离线诗卷，请保持联网或使用离线文件。')}
  });
}else offlineInfo('当前浏览环境不支持离线缓存。');
