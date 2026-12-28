window.GSX = (function(){
  'use strict';
  const POEMS=window.POEMS, icon=window.inkIcon, $=id=>document.getElementById(id);
  const KEY='gushixunbao.v1', EXTRA='gushixunbao.atelier.v1';
  const store=load();
  /* ---------- 存档（逐字段校验，损坏时回退默认值） ---------- */
  function normNum(v, min, max, def) {
    var n = Number(v);
    if (!isFinite(n)) return def;
    if (min != null && n < min) n = min;
    if (max != null && n > max) n = max;
    return Math.floor(n);
  }
  function normDone(o) {
    var out = {};
    if (!o || typeof o !== 'object' || Array.isArray(o)) return out;
    Object.keys(o).forEach(function (k) {
      var n = parseInt(k, 10), v = o[k];
      if (!(n >= 1 && n <= POEMS.length) || String(n) !== String(k)) return;
      if (!v || typeof v !== 'object' || Array.isArray(v)) return;
      var sc = Number(v.score), st = Number(v.stars), wr = Number(v.wrong), at = Number(v.at);
      if (!isFinite(sc) || sc < 0 || sc > 100) return;
      out[n] = {
        score: sc,
        stars: isFinite(st) ? Math.max(0, Math.min(3, Math.round(st))) : 1,
        wrong: isFinite(wr) && wr >= 0 ? Math.floor(wr) : 0,
        at: isFinite(at) ? at : 0
      };
    });
    return out;
  }
  function normStrMap(o, asBest) {
    var out = {};
    if (!o || typeof o !== 'object' || Array.isArray(o)) return out;
    Object.keys(o).forEach(function (k) {
      if (!/^[a-z0-9_-]{2,16}$/i.test(k)) return;
      var v = o[k];
      if (asBest) {
        if (v && typeof v === 'object' && !Array.isArray(v)) {
          var t = Number(v.time);
          out[k] = { score: normNum(v.score, 0, 8, 0), time: isFinite(t) && t >= 0 ? t : 0 };
        }
      } else if (v === 1 || v === true) out[k] = 1;
    });
    return out;
  }
  function load() {
    var d = { done: {}, sound: true, last: 0, pk: { fame: 0, streak: 0, bestStreak: 0, wins: 0, losses: 0, draws: 0, sealed: {}, best: {}, read: true, pool: 'learned', practice: false } };
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var o = JSON.parse(raw);
        if (o && typeof o === 'object' && !Array.isArray(o)) {
          d.done = normDone(o.done); d.sound = o.sound !== false; d.last = normNum(o.last, 0, POEMS.length, 0);
          if (o.pk && typeof o.pk === 'object' && !Array.isArray(o.pk)) {
            ['fame', 'streak', 'bestStreak', 'wins', 'losses', 'draws'].forEach(function (k) { d.pk[k] = normNum(o.pk[k], 0, 999999, 0); });
            d.pk.sealed = normStrMap(o.pk.sealed, false);
            d.pk.best = normStrMap(o.pk.best, true);
            d.pk.read = o.pk.read !== false;
            d.pk.pool = o.pk.pool === 'all' ? 'all' : 'learned';
            d.pk.practice = o.pk.practice === true;
          }
        }
      }
    } catch (e) { }
    return d;
  }
  const extra={review:{},resume:null,face:false,folios:{},letter:'月'};
  try{
    const o=JSON.parse(localStorage.getItem(EXTRA))||{};
    for(const p of POEMS) if(o.review && Number.isInteger(o.review[p.n]) && o.review[p.n]>0) extra.review[p.n]=o.review[p.n];
    if(o.resume && POEMS.some(p=>p.n===o.resume.n && Number.isInteger(o.resume.i) && o.resume.i>0 && o.resume.i<p.l.length)){
      extra.resume={n:o.resume.n,i:o.resume.i,wrong:normNum(o.resume.wrong,0,27,0)};
    }
    extra.face=o.face===true;
    if(typeof o.letter==='string'&&/^[\u3400-\u9fff]$/.test(o.letter))extra.letter=o.letter;
    if(o.folios&&typeof o.folios==='object'){
      for(const [ch,ids] of Object.entries(o.folios)){
        if(/^[\u3400-\u9fff]$/.test(ch)&&Array.isArray(ids)){
          extra.folios[ch]=ids.filter(i=>Number.isInteger(i)&&i>=0).slice(0,3);
        }
      }
    }
  }catch(e){}
  let toastId=0,storageWarning=false;
  function toast(s,ms=2450){
    const t=$('toast');
    clearTimeout(toastId);t.textContent=s;t.hidden=false;
    toastId=setTimeout(()=>t.hidden=true,ms);
  }
  function save(){
    try{
      localStorage.setItem(KEY,JSON.stringify(store));
      localStorage.setItem(EXTRA,JSON.stringify(extra));
    }catch(e){
      if(!storageWarning)toast('浏览器暂时无法保存进度，本次仍可继续。',4500);
      storageWarning=true;
    }
  }
  function review(p){extra.review[p.n]=Date.now();save()}
  function learned(p){delete extra.review[p.n];save()}
  function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
  function num(n){return n<10?'0'+n:String(n)}
  function stars(n,max=3){
    return `<span class="stars" aria-label="${n} 星">${Array.from({length:max},(_,i)=>icon('star',i<n?'on':'')).join('')}</span>`;
  }
  const totalStars=()=>Object.keys(store.done).reduce((sum,key)=>sum+store.done[key].stars,0);
  function rankTitle(n) {
    if (n >= 75) return '诗词小状元';
    if (n >= 50) return '诗词小翰林';
    if (n >= 25) return '诗词小才子';
    if (n >= 10) return '诗词小达人';
    if (n >= 1) return '诗词小苗苗';
    return '启蒙小书童';
  }
  function doneCount() { return Object.keys(store.done).length; }
  function nextUnsolved(from) {
    for (var i = 0; i < POEMS.length; i++) {
      var n = ((from + i) % POEMS.length) + 1;
      if (!store.done[n]) return n;
    }
    return 0;
  }
  var AC = null;
  function tone(freq, dur, type, vol, delay) {
    if (!store.sound) return;
    try {
      if (!AC) AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (typeof AC === 'function') AC = new AC();
      if(AC.state==='suspended') AC.resume().catch(()=>{});
      var ctx = AC, o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + (delay || 0);
      o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.12, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + dur + 0.05);
    } catch (e) { }
  }
  function sfx(kind) {
    if (kind === 'ok') { tone(660, 0.12, 'triangle', 0.14); tone(990, 0.2, 'triangle', 0.14, 0.09); }
    else if (kind === 'bad') { tone(196, 0.22, 'triangle', 0.1); }
    else if (kind === 'win') { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.28, 'triangle', 0.14, i * 0.12); }); }
    else if (kind === 'tap') { tone(520, 0.06, 'sine', 0.06); }
    else if (kind === 'tick') { tone(700, 0.05, 'sine', 0.07); }
    else if (kind === 'swing') { tone(760, 0.16, 'sine', 0.08); tone(1180, 0.14, 'sine', 0.06, 0.05); }
    else if (kind === 'hit') { tone(150, 0.2, 'triangle', 0.11); tone(520, 0.1, 'triangle', 0.12, 0.02); tone(880, 0.16, 'sine', 0.07, 0.05); }
    else if (kind === 'gong') { tone(131, 0.55, 'sine', 0.17); tone(196, 0.45, 'triangle', 0.09, 0.04); tone(392, 0.3, 'sine', 0.05, 0.08); }
    else if (kind === 'lose') { tone(392, 0.3, 'triangle', 0.1); tone(294, 0.42, 'triangle', 0.1, 0.2); }
  }
  let speechToken=0, speechTimeout=0, spoken='';
  function hush(){
    ++speechToken;clearTimeout(speechTimeout);
    try{window.speechSynthesis?.cancel()}catch(e){}
  }
  function canRead(){return !!(window.speechSynthesis && window.SpeechSynthesisUtterance)}
  function read(text,done=()=>{}){
    hush();
    if(!canRead()){done(false);return false}
    const seq=speechToken;
    spoken=text;
    let finished=false;
    function end(ok){
      if(seq!==speechToken||finished)return;
      finished=true;clearTimeout(speechTimeout);done(ok);
    }
    try{
      const u=new SpeechSynthesisUtterance(text);
      u.lang='zh-CN';u.rate=.99;
      const zh=window.speechSynthesis.getVoices?.().filter(v=>/^zh[-_](cn|hans)/i.test(v.lang))||[];
      const local=zh.find(v=>v.localService);
      if(local)u.voice=local;
      u.onend=()=>end(true);u.onerror=()=>end(false);
      speechTimeout=setTimeout(()=>end(false),Math.min(52000,2200+text.length*310));
      window.speechSynthesis.speak(u);return true;
    }catch(e){end(false);return false}
  }
  function readButton(el,text){
    el.onclick=()=>{
      const old=el.innerHTML;
      if(el.dataset.playing){hush();el.innerHTML=el.dataset.playing;delete el.dataset.playing;return}
      el.dataset.playing=old;
      el.innerHTML=icon('pause')+'停止朗读';
      read(text,ok=>{
        el.innerHTML=old;delete el.dataset.playing;
        if(!ok)toast('当前浏览器无法朗读，请检查中文语音设置。');
      });
    };
  }
  const imgPaths={you:'jade-92aa86d85c',amo:'amo-9fafbd6f9e',liu:'liu-5e80e3062b',jin:'jin-3ff8876719',weng:'weng-e8121f2caf',lake:'lake-fd97423012'};
  function asset(name){return window.INLINE_ART?.[name]||'art/'+(imgPaths[name]||name)+'.webp'}
  function loadImg(img,url){
    return new Promise((resolve,reject)=>{
      img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('图片加载失败'));img.src=url;
    });
  }
  function person(name){return `<img class="actor actor-${name}" draggable="false" alt="" src="${asset(name)}">`}
  // Each square is isolated from its neighbours by a small inset, including at fractional zoom.
  function frame(n){
    const i=(n-1)%9;
    return {url:asset('plate'+(Math.floor((n-1)/9)+1)),rows:n<=72?3:1,x:i%3,y:Math.floor(i/3)};
  }
  const crop={1:80,2:34,3:66,4:3,6:46,7:38,8:48,9:13,10:48,11:42,12:15,13:54,14:59,15:45,16:32,17:10,18:42,19:38,20:45,21:30,22:48,23:39,24:56,25:26,26:63,27:66,28:40,29:59,30:67,31:48,32:21,33:26,34:55,35:30,36:38,37:55,38:35,39:43,40:21,41:22,42:43,43:68,44:46,45:58,46:50,47:45,48:46,49:65,50:33,51:52,52:53,53:51,54:56,55:53,56:38,57:15,58:24,59:25,60:54,61:51,62:23,63:41,64:62,65:60,66:53,67:47,68:33,69:53,70:34,71:58,72:53,73:35,74:58,75:16};
  function art(n,priority=false){
    const f=frame(n);
    return `<span class="painting" aria-hidden="true"><span style="--x:${f.x};--y:${f.y};--r:${f.rows};--focus:${crop[n]??50}%"><img alt="" draggable="false" src="${f.url}" decoding="async" ${priority?'':'loading="lazy"'}></span></span>`;
  }
  function motes(count=18){
    return `<div class="motes" aria-hidden="true">${Array.from({length:count},(_,i)=>`<i style="left:${(37*i+3)%99}%;top:${(i*19)%84+16}%;animation-delay:-${(i*1.37)%8}s;animation-duration:${4+(i%6)}s"></i>`).join('')}</div>`;
  }
  const dialog=$('sheet');
  let onClose;
  const nativeSheet=typeof dialog.showModal==='function'&&typeof dialog.close==='function';
  if(!nativeSheet){
    dialog.open=false;
    dialog.showModal=function(){
      this.setAttribute('open','');this.open=true;
      document.body.classList.add('plain-sheet');
      const first=this.querySelector('[autofocus],button');
      if(first)first.focus();
    };
    dialog.close=function(){
      this.removeAttribute('open');this.open=false;
      document.body.classList.remove('plain-sheet');
    };
    document.addEventListener('keydown',e=>{
      if(dialog.open&&e.key==='Escape'){e.preventDefault();closeSheet()}
    });
  }
  function closeSheet(run=true){
    const cb=onClose;onClose=null;
    if(dialog.open)dialog.close();
    dialog.innerHTML='';document.body.classList.remove('open-sheet');hush();
    if(run&&cb)cb();
  }
  function sheet(contents,cls='',back=null){
    closeSheet(false);onClose=back;dialog.className=cls;
    dialog.innerHTML=contents+`<button class="round close-sheet" id="sheetClose" aria-label="关闭">${icon('x')}</button>`;
    document.body.classList.add('open-sheet');
    dialog.showModal();dialog.scrollTop=0;
    $('sheetClose').onclick=()=>closeSheet();
  }
  dialog.addEventListener('cancel',e=>{e.preventDefault();closeSheet()});
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeSheet();
  });
  const isNight=v=>['pk','pkB'].includes(v);
  let backAction=null, readHandler=null;
  const current=()=>document.body.dataset.view;
  const full=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
  function reflect(){
    const sound=$('btnSound')||$('btnPkSound');
    if(sound){
      sound.innerHTML=icon(store.sound?'audio':'mute');
      sound.title=store.sound?'关闭音效':'开启音效';
      sound.setAttribute('aria-label',sound.title);
      sound.setAttribute('aria-pressed',String(store.sound));
    }
    const r=$('btnRead');
    if(r){
      r.innerHTML=icon('book')+'朗读'+(store.pk.read?'开':'关');
      r.setAttribute('aria-pressed',String(store.pk.read));
    }
    if($('btnFull')){
      $('btnFull').innerHTML=icon(full()?'small':'fullscreen');
      $('btnFull').title=full()?'退出全屏':'进入全屏';
      $('btnFull').setAttribute('aria-label',$('btnFull').title);
    }
    if($('totalStars'))$('totalStars').textContent=totalStars();
  }
  function viewport(){
    const view=window.visualViewport;
    const h=Math.floor(view&&Math.abs(view.scale-1)<.01&&view.height>0?view.height:innerHeight);
    if(!window.CSS||!CSS.supports('height','min(1px,2px)')){
      const w=innerWidth,compact=w<660||w<950&&w/h<.83;
      const available=h-$('mast').offsetHeight;
      const art=compact?Math.min(available*.32,w*.57):Math.min(available-85,w*.41);
      document.documentElement.style.setProperty('--fallback-box',Math.max(90,Math.floor(art))+'px');
    }
    document.documentElement.style.setProperty('--vh',h+'px');
    document.documentElement.style.setProperty('--mast',$('mast').offsetHeight+'px');
  }
  function show(view,{back,readChange,title,backLabel,tools=''}={}){
    if(current()==='flower'&&view!=='flower')window.Flower.cancel();
    if(dialog.open)closeSheet(false);
    hush();clearTimeout(toastId);$('toast').hidden=true;
    backAction=back||null;readHandler=readChange||null;
    const pk=view==='pkB', night=isNight(view);
    document.body.dataset.view=view;
    document.body.classList.toggle('night',night);
    document.body.classList.toggle('duel',pk);
    document.querySelector('meta[name="theme-color"]').content=night?'#0b202e':'#faf7ee';
    for(const el of document.querySelectorAll('#mainWrap>section')){
      el.hidden=el.id!==view;
      // Release old scenes, including the pool picker that is shared across modes.
      if(el.hidden&&el.id!=='home')el.textContent='';
    }
    const mode=[['home','book','诗画闯关','treasure'],['pk','flag','诗会擂台','pk'],['flower','lotus','飞花成卷','flower'],['album','art','我的画册','album']];
    const brand=`<button id="brand" aria-label="古诗寻宝首页"><img src="seal.svg" alt="">古诗寻宝</button>`;
    const nav=`<nav id="modeTabs" aria-label="主导航">${mode.map(([id,k,name,m])=>`<button data-mode="${m}" ${view===id?'aria-current="page"':''}>${icon(k)}${name}</button>`).join('')}</nav>`;
    const goBack=`<button class="back" id="${pk?'btnPkBack':'btnBack'}">${icon('back')}${backLabel||(pk?'擂台大厅':'诗画长卷')}</button>`;
    const hasFull=document.fullscreenEnabled||document.webkitFullscreenEnabled;
    $('mast').innerHTML=`<div class="mast-in frame ${back?'playing':''}">
      ${back?goBack:brand}
      ${back?`<div class="stage-title">${title||'诗画闯关'}</div>`:nav}
      <div class="utilities">
        ${back?tools:`<button id="starBtn" class="points" title="我的画册" aria-label="查看星星与画册">${icon('star','on')}<b id="totalStars">${totalStars()}</b></button>`}
        ${readChange?'<button class="read-toggle" id="btnRead"></button>':''}
        <button class="round" id="${pk?'btnPkSound':'btnSound'}"></button>
        ${hasFull?'<button class="round" id="btnFull"></button>':''}
      </div></div>`;
    reflect();
    if(back)$(pk?'btnPkBack':'btnBack').onclick=back;
    else{
      $('brand').onclick=()=>window.Gallery.home();
      $('starBtn').onclick=()=>window.Gallery.album();
      document.querySelectorAll('[data-mode]').forEach(el=>el.onclick=()=>{
        sfx('tap');
        if(el.dataset.mode==='pk')window.PK.showLobby();
        else if(el.dataset.mode==='flower')window.Flower.open();
        else if(el.dataset.mode==='album')window.Gallery.album();
        else window.Gallery.home();
      });
    }
    if($('btnFull'))$('btnFull').onclick=async()=>{
      try{
        const d=document.documentElement;
        if(full())await(document.exitFullscreen||document.webkitExitFullscreen).call(document);
        else await(d.requestFullscreen||d.webkitRequestFullscreen).call(d);
      }catch(e){toast('当前浏览器未允许全屏。')}
    };
    $(pk?'btnPkSound':'btnSound').onclick=()=>{store.sound=!store.sound;save();reflect();sfx('tap');toast(store.sound?'音效已开启':'音效已关闭',1000)};
    if(readChange)$('btnRead').onclick=()=>{store.pk.read=!store.pk.read;save();reflect();readChange(store.pk.read)};
    document.title=(title||mode.find(m=>m[0]===view)?.[2]||'一诗一画')+' · 古诗寻宝';
    viewport();window.scrollTo(0,0);
    $('mainWrap').focus({preventScroll:true});
  }
  window.addEventListener('resize',viewport);
  if(window.visualViewport)window.visualViewport.addEventListener('resize',viewport);
  if(window.ResizeObserver)new ResizeObserver(viewport).observe($('mast'));
  for(const e of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(e,()=>{reflect();viewport()});
  document.addEventListener('keydown',e=>{
    if(dialog.open||e.defaultPrevented||e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target.matches('input,textarea'))return;
    if(e.key==='Escape'&&backAction&&!full())backAction();
    else if(/^[1-4]$/.test(e.key)){
      const b=document.querySelector('#mainWrap>section:not([hidden]) button[data-k="'+e.key+'"]:not([disabled])');
      if(b){e.preventDefault();b.click()}
    }
  });
  return {store,extra,save,$,esc,icon,num,stars,toast,sheet,closeSheet,tone,sfx,read,hush,readButton,canRead,
    spoken:()=>spoken,loadImg,asset,art,frame,person,motes,show,reflect,current,totalStars,rankTitle,doneCount,nextUnsolved,review,learned};
})();
