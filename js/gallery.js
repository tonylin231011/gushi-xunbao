/* 展卷、填诗、复习与本地导出 */
window.Gallery=(function(){
 'use strict';
 const G=window.GSX,{$,icon,num,stars,art,esc,sfx,store,extra,toast,save,sheet,closeSheet}=G;
 const poems=window.POEMS;
 const notes=window.POEM_NOTES;
 let filter='all', state=null, pickTimer=0, backTo=null, lastScroll=0, backId='';
 function clean(){
   clearTimeout(pickTimer);state=null;
   window.PK?.stop();window.Tandem?.stop();G.hush();
 }
 function home(restore=false){
   clean();
   G.show('home');
   const done=G.doneCount(), n=extra.resume?.n||G.nextUnsolved(store.last||0)||1;
   if(!restore){filter='all';$('search').value=''}
   $('hero').innerHTML=`<div class="hero-ink"></div>${G.motes(12)}
     <div class="frame hero-inner"><div class="hero-text">
       <div class="eyebrow"><i></i>小学古诗 · 七十五首<i></i></div>
       <h1>一诗一画<span class="seal">寻宝</span></h1>
       <p>补全诗句，给画卷添上颜色。</p>
       <div class="actions">
        <button class="btn jade" id="btnGo">${icon('brush')}${extra.resume||done&&done<75?'继续闯关':done===75?'再游一遍':'开始闯关'}${icon('arrow')}</button>
        <button class="btn cinnabar" id="btnGoPk">${icon('flag')}诗会擂台</button>
       </div>
     </div></div>`;
   $('btnGo').onclick=()=>enter(n,'btnGo');
   $('btnGoPk').onclick=()=>{sfx('tap');window.PK.showLobby()};
   $('glass').innerHTML=icon('search');
   $('clearSearch').innerHTML=icon('x');
   $('clearSearch').onclick=()=>{$('search').value='';grid();$('search').focus()};
   $('search').oninput=grid;
   document.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{filter=b.dataset.f;grid()});
   grid();
   if(restore)restoreFocus();
 }
 function restoreFocus(){
   window.scrollTo(0,lastScroll);
   $(backId)?.focus({preventScroll:true});
 }
 const norm=s=>s.toLowerCase().replace(/[\s《》【】·，。！？、,.\-]/g,'');
 function grid(){
   const q=norm($('search').value);
   $('clearSearch').hidden=!$('search').value;
   const done=G.doneCount();
   const nums={all:75,done,todo:75-done};
   document.querySelectorAll('[data-f]').forEach(b=>{
     const k=b.dataset.f;
     b.setAttribute('aria-pressed',String(k===filter));
     b.innerHTML=({all:'全部',done:'已通关',todo:'未通关'})[k]+'<span>'+nums[k]+'</span>';
   });
   const list=poems.filter(p=>(filter==='all'||Boolean(store.done[p.n])===(filter==='done'))&&
     (!q||norm([p.t,p.a,p.d,p.l.join('')].join('|')).includes(q)||String(p.n)===q||num(p.n)===q));
   $('count').textContent='找到 '+list.length+' 首诗';
   const box=$('grid');
   if(list.length){
     box.innerHTML=list.map((p,i)=>card(p,'game',!q&&i<4)).join('');
     box.querySelectorAll('[data-poem]').forEach(b=>b.onclick=()=>enter(+b.dataset.poem,b.id));
   }else{
     box.innerHTML=`<div class="empty">${icon('book')}<h3>${q?'这卷里没找到这首诗':filter==='done'?'还没有点亮的诗画':'整卷诗画都已点亮'}</h3>
       <button class="btn paper" id="resetFilter">查看全部诗画</button></div>`;
     $('resetFilter').onclick=()=>{filter='all';$('search').value='';grid()};
   }
 }
 function card(p,kind='game',top=false){
   const d=store.done[p.n], review=kind==='review', n=p.n;
   const resume=kind==='game'&&extra.resume?.n===n;
   return `<button class="poem-card ${d?'cleared':''}" data-poem="${n}" id="${kind}-${n}" aria-label="第${n}关，${p.t}，${p.a}，${review?'再练':d?'已通关，'+d.stars+'星':'未通关'}">
    <span class="cover-art">${art(n,top)}
      <span class="ribbon">${num(n)}</span>
      ${resume?'<span class="card-status">继续</span>':review?'<span class="card-status rust">再练</span>':d?'<span class="card-status">'+icon('check')+'已通关</span>':''}
    </span>
    <span class="caption">
     <span class="words">
      <strong class="${p.t.length>7?'long':''}">${p.t}</strong>
      <small>${p.d}<i>·</i>${p.a}</small>
     </span>
     ${d&&!review?stars(d.stars):icon('right','go')}
    </span>
   </button>`;
 }
 function enter(n,id,back){
   lastScroll=window.scrollY;backId=id||'';
   backTo=back||(()=>home(true));
   sfx('tap');startLevel(n);
 }
 function leave(){
   const destination=backTo||home;
   clean();destination();
 }
 function startLevel(n,reset=false){
   clean();
   const p=poems[n-1], restore=!reset&&extra.resume?.n===n;
   const i=restore?extra.resume.i:0;
   const qs=p.b.map(s=>{const opts=s.split('|');return {ans:opts[0],options:Quiz.shuffle(opts),tried:new Set()}});
   state={p,i,qs,lock:false,wrong:restore?extra.resume.wrong:0};
   if(reset&&extra.resume?.n===n)extra.resume=null;
   store.last=n-1;save();
   G.show('level',{title:'第 '+num(n)+' 关 · 诗画闯关',back:leave,backLabel:'返回',tools:`<button id="btnReplay" class="round" title="重玩本关" aria-label="重玩本关">${icon('replay')}</button>`});
   $('btnReplay').onclick=()=>startLevel(n,true);
   $('level').innerHTML=`<div class="desk frame">
    <div class="folio">
     <div class="mat" id="pzWrap">${puzzle(p,i)}</div>
     <div class="art-leg"><span>${icon('brush')}诗画上色</span><div id="tally"></div><strong id="pzSub"></strong></div>
    </div>
    <div class="verse">
     <div class="poem-head">
      <h1 class="${p.t.length>7?'long':''}" id="lvName">${p.t}</h1>
      <div id="lvAuthor">${p.d} · ${p.a}</div>
     </div>
     <div id="lines" class="lines ${p.l.length>5?'many':''}" role="group" aria-label="填字诗句"></div>
     <div class="answer-box">
      <div class="ask" id="msg" role="status"></div>
      <div id="opts"></div>
      <button class="read-poem quiet" id="look">${icon('book')}读一遍全诗</button>
     </div>
    </div></div>`;
   $('look').onclick=()=>{if(!state.lock)reader(p,{forStudy:true})};
   refresh();
 }
 function puzzle(p,i){
   const f=G.frame(p.n),n=p.l.length,cols=n===4?2:n===8?4:3,rows=Math.ceil(n/cols);
   const x=f.x*100+1,y=f.y*100+1;
   let patches='';
   for(let j=0;j<n;j++){
     const r=Math.floor(j/cols), count=Math.min(cols,n-r*cols);
     const W=98/count,H=98/rows,X=x+j%cols*W,Y=y+r*H;
     patches+=`<g data-i="${j}" class="cover ${j<i?'off':''}">
       <rect x="${X}" y="${Y}" width="${W+.12}" height="${H+.12}" fill="#faf1d9" opacity=".49"/>
       <rect x="${X+.2}" y="${Y+.2}" width="${W-.4}" height="${H-.4}" fill="transparent" stroke="#fffaec" stroke-width=".4"/>
       <g transform="translate(${X+W/2} ${Y+H/2})"><circle r="3.7" fill="#fff6e1" stroke="#a68a59" stroke-width=".18"/><text y="1.22" text-anchor="middle" font-size="3.8" font-family="Georgia,serif" fill="#6f5530">${j+1}</text></g>
      </g>`;
   }
   return `<svg class="puzzle" viewBox="${x} ${y} 98 98" aria-label="《${p.t}》诗画" role="img">
    <image href="${f.url}" x="0" y="0" width="300" height="${100*f.rows}" preserveAspectRatio="none"/>
    <g id="patches">${patches}</g></svg>`;
 }
 function refresh(){
   const {p,i,qs}=state;
   $('lines').innerHTML=p.l.map((line,j)=>{
     const a=qs[j].ans;
     const blank=`<span class="blank ${j<i?'filled':''}" aria-label="${j<i?a:'空格'}">${j<i?a:j===i?'？':''}</span>`;
     return `<div class="line ${j===i?'cur':j<i?'ok':''} ${line.length>8?'wide':''}" id="ln${j}" ${j===i?'aria-current="step"':''}>${line.replace(a,blank)}</div>`;
   }).join('');
   tally(i);
   const current=$('ln'+i), lines=$('lines');
   lines.scrollTop=current.getBoundingClientRect().top-lines.getBoundingClientRect().top+lines.scrollTop-(lines.clientHeight-current.offsetHeight)/2;
   $('msg').className='ask';$('msg').textContent='第 '+(i+1)+' 句，哪个字正合适？';
   $('opts').innerHTML=qs[i].options.map((a,k)=>`<button class="opt" data-k="${k+1}"><small>${k+1}</small>${a}</button>`).join('');
   $('opts').querySelectorAll('button').forEach((btn,k)=>btn.onclick=()=>pick(qs[i].options[k],btn));
 }
 function tally(done){
   const n=state.qs.length;
   $('pzSub').textContent=done+' / '+n;
   $('tally').innerHTML=Array.from({length:n},(_,j)=>`<i class="${j<done?'lit':j===done?'active':''}"></i>`).join('');
 }
 function pick(ch,btn){
   if(!state||state.lock||$('sheet').open)return;
   const {p,i,qs}=state,q=qs[i];
   if(ch!==q.ans){
     if(q.tried.has(ch))return;
     state.wrong++;q.tried.add(ch);btn.disabled=true;btn.classList.add('wrong');G.review(p);sfx('bad');
     $('msg').className='ask bad';$('msg').textContent=q.tried.size>1?'想一想，读一遍全诗也可以。':'再想想，把这个字放进诗里读一读。';
     return;
   }
   state.lock=true;
   btn.classList.add('right');sfx('ok');
   $('msg').className='ask good';$('msg').textContent='妙！点亮第 '+(i+1)+' 块画面';
   $('ln'+i).querySelector('.blank').textContent=ch;
   $('ln'+i).querySelector('.blank').classList.add('filled');
   document.querySelector('#pzWrap [data-i="'+i+'"]').classList.add('off');
   tally(i+1);
   const end=i===qs.length-1;
   if(!end){extra.resume={n:p.n,i:i+1,wrong:state.wrong};save()}
   else finish();
   const previous=state;
   pickTimer=setTimeout(()=>{
     if(state!==previous)return;
     if(end){sfx('win');reader(p,{won:state.award})}
     else{state.i++;state.lock=false;refresh()}
   },end?670:470);
 }
 function finish(){
   const {p,wrong}=state, old=store.done[p.n];
   const st=wrong===0?3:wrong<=2?2:1;
   const award=state.award={score:Math.max(60,100-wrong*5),stars:st,wrong,at:Date.now()};
   if(!old||old.score<=award.score)store.done[p.n]=award;
   if(extra.resume?.n===p.n)extra.resume=null;
   if(!wrong)delete extra.review[p.n];
   save();G.reflect();
 }
 function reader(p,{won,forStudy=false,returnTo,flower=false}={}){
   const next=G.nextUnsolved(p.n);
   const d=won||store.done[p.n], earned=!!d;
   const close=won?leave:returnTo;
   const backButton=`<button class="btn paper" id="mHome">${won?'回到目录':'返回'}</button>`;
   sheet(`<div class="read-header">
      <b>${won?'诗画入册':forStudy?'一起读诗':'画中读诗'}</b>
      ${d&&!forStudy?`<div>${stars(d.stars)}<strong>${d.score} 分</strong><span>${p.k}</span></div>`:''}
     </div><div class="read-body">
      <div class="print">${art(p.n,true)}${earned?'<i class="seal">入藏</i>':''}</div>
      <div class="transcript">
       <h2 class="${p.t.length>8?'long':''}" id="sheetTitle">${p.t}</h2>
       <p>${p.d} · ${p.a}</p>
       <div id="readLines" class="read-lines ${p.l.length>5?'dense':''}">${p.l.map(l=>`<span>${l}</span>`).join('')}</div>
       <div class="study-controls">
        <button id="hearPoem" class="quiet">${icon('audio')}听朗读</button>
        <button id="recall" class="quiet">${icon('hide')}看画背诗</button>
       </div>
      </div>
      <div id="insight" class="insight">${icon('lamp')}<span>${notes[p.n-1]}</span></div>
     </div>
     <div class="read-actions">
       ${backButton}
       ${forStudy?'':`<button class="btn paper" id="mAgain">${icon('replay')}${won?'再玩一次':'再练一遍'}</button>`}
       ${earned&&!forStudy?`<button class="btn paper" id="poster">${icon('save')}保存诗画</button>`:''}
       ${won?`<button id="mNext" class="btn jade">${next?'下一首':'回到画册'}${icon('arrow')}</button>`:''}
       ${forStudy?`<button class="btn jade" id="mContinue">${flower?'继续飞花':'继续填诗'}${icon('arrow')}</button>`:''}
     </div>`,'reader',close);
   $('mHome').onclick=()=>closeSheet();
   if($('mContinue'))$('mContinue').onclick=()=>closeSheet();
   if($('mNext'))$('mNext').onclick=()=>{closeSheet(false);if(next)startLevel(next);else album()};
   if($('mAgain'))$('mAgain').onclick=()=>{
     closeSheet(false);
     if(won)startLevel(p.n,true);
     else enter(p.n,'collection-'+p.n,()=>album(true));
   };
   G.readButton($('hearPoem'),p.t+'。'+p.d+'，'+p.a+'。'+p.l.join(''));
   $('recall').onclick=()=>{
     const lines=$('readLines'), hidden=lines.classList.toggle('recall');
     $('insight').hidden=hidden;
     $('recall').innerHTML=hidden?icon('eye')+'看原文':icon('hide')+'看画背诗';
     lines.querySelectorAll('span').forEach((el,i)=>{
       el.classList.remove('revealed');
       el.textContent=hidden?'第 '+(i+1)+' 句 · 点此揭晓':p.l[i];
       if(hidden){
         el.tabIndex=0;el.setAttribute('role','button');
         el.onclick=()=>{el.classList.add('revealed');el.textContent=p.l[i]};
         el.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();el.click()}};
       }else{el.removeAttribute('role');el.removeAttribute('tabindex');el.onclick=el.onkeydown=null}
     });
   };
   if($('poster'))$('poster').onclick=()=>makePoster(p,()=>reader(p,{won,forStudy,returnTo}));
 }
 async function makePoster(p,back){
   const button=$('poster');button.disabled=true;button.textContent='制画中…';
   try{
     const f=G.frame(p.n), img=new Image();
     await G.loadImg(img,f.url);
     if(document.fonts&&document.fonts.load)await Promise.all([document.fonts.load('60px Brush',p.t),document.fonts.load('44px Kai',p.l.join(''))].map(t=>t.catch(()=>null)));
     if(!button.isConnected)return;
     const cv=document.createElement('canvas'), w=cv.width=1080, h=cv.height=1560;
     const c=cv.getContext('2d');
     c.fillStyle='#f9f3e3';c.fillRect(0,0,w,h);
     c.strokeStyle='#b79860';c.lineWidth=2;c.strokeRect(30,30,w-60,h-60);
     c.strokeStyle='#d1b17a';c.strokeRect(38,38,w-76,h-76);
     const unit=img.naturalWidth/3;
     const sourceX=(f.x+.014)*unit, srcW=.972*unit;
     const height=p.l.length>6?630:760;
     const srcH=srcW*height/948;
     const frac=({1:.74,4:.08,7:.32,9:.22,17:.15,21:.13,25:.23,32:.2,33:.27,40:.2,41:.21,57:.1,59:.22,75:.21})[p.n]??.5;
     c.imageSmoothingQuality='high';
     c.drawImage(img,sourceX,(f.y+.014)*unit+(srcW-srcH)*frac,srcW,srcH,66,66,948,height);
     function text(s,x,y,size,font='Kai',color='#183e36',max=916){
       c.fillStyle=color;c.font=`${size}px ${font}, "STKaiti", "KaiTi", serif`;
       c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,y,max);
     }
     text(p.t,540,height+145,p.t.length>8?72:88,'Brush');
     text(p.d+'  ·  '+p.a,540,height+217,35,'Kai','#806746');
     const top=height+261, space=1410-top, step=Math.min(77,space/p.l.length);
     p.l.forEach((l,i)=>text(l,540,top+space/2+(i-(p.l.length-1)/2)*step,Math.min(54,step*.8)));
     c.fillStyle='#c4a269';c.fillRect(70,1440,940,2);
     text('古诗寻宝',165,1484,42,'Brush');
     text('第 '+num(p.n)+' 卷   ·   '+p.k,742,1484,31,'Kai','#6d5737',360);
     c.fillStyle='#ac412b';c.fillRect(957,1454,51,56);
     text('藏',983,1483,40,'Brush','#fff0cf');
     const href=cv.toDataURL('image/png');
     sheet(`<h2 id="sheetTitle">《${p.t}》诗画</h2><img class="poster-preview" alt="${p.t}诗画，可长按保存" src="${href}">
       <p>平板上也可以长按图片保存。</p>
       <div class="read-actions"><button id="posterBack" class="btn paper">返回</button>
       <a class="btn jade" id="posterDownload" download="古诗寻宝-${p.t}.png" href="${href}">${icon('save')}下载图片</a></div>`,'poster',back);
     $('posterBack').onclick=()=>closeSheet();
   }catch(e){
     button.disabled=false;button.innerHTML=icon('save')+'保存诗画';
     button.textContent='暂未载入，重试';
   }
 }
 function album(restore=false){
   clean();G.show('album');
   const list=poems.filter(p=>store.done[p.n]).sort((p,q)=>store.done[q.n].at-store.done[p.n].at);
   const redo=poems.filter(p=>extra.review[p.n]).sort((p,q)=>extra.review[q.n]-extra.review[p.n]);
   const d=list.length,pk=store.pk;
   $('album').innerHTML=`<div class="frame">
     <div class="archive">
       <div><div class="eyebrow">${G.rankTitle(d)}</div><h1>我的画册</h1>
        <p>${d?'点开已收集的诗画，听朗读、看画背诗，或保存为长图。':'每通关一首诗，就能在这里收藏一幅画。'}</p>
       </div>
       <div class="archive-numbers">
        <div><b>${d}<small> / 75</small></b>诗画</div>
        <div><b>${G.totalStars()}<small> / 225</small></b>星星</div>
        <div><b>${Object.keys(pk.sealed).filter(id=>Quiz.BOSSES.some(b=>b.id===id)).length}<small> / 4</small></b>擂台印章</div>
       </div>
     </div>
     ${redo.length?`<div class="album-title"><h2>温故知新</h2><small>整首一次答对，就能移出错题</small></div>
       <div class="grid">${redo.map(p=>card(p,'review')).join('')}</div>`:''}
     ${window.Flower.archive()}
     <div class="album-title"><h2>已藏诗画</h2><small>${d} 幅</small></div>
     <div class="grid">${list.length?list.map(p=>card(p,'collection')).join(''):`<div class="empty album-empty">
       ${icon('lotus')}<h3>从一池莲叶开始</h3>
       <button class="btn jade" id="toFirst">点亮《江南》${icon('arrow')}</button></div>`}</div>
     <div class="album-title"><h2>擂台印谱</h2><small>正式对战首次获胜可得印章</small></div>
     <div class="seals">${Quiz.BOSSES.map(b=>`<button class="imprint ${pk.sealed[b.id]?'got':''}" data-rival="${b.id}">
      <span>${b.seal}</span><div><b>${b.name}</b><small>${pk.sealed[b.id]?'已胜 · 最高 '+(pk.best[b.id]?.score??'–')+' 分':'前往挑战'}</small></div>
     </button>`).join('')}</div>
     <div class="album-foot"><small>闯关和对战记录保存在本机浏览器</small>
      <button class="quiet" id="device">${icon('settings')}使用与存档</button>
     </div></div>`;
   $('album').querySelectorAll('[data-poem]').forEach(b=>b.onclick=()=>{
     const p=poems[+b.dataset.poem-1];
     if(b.id.startsWith('review'))enter(p.n,b.id,()=>album(true));
     else reader(p);
   });
   $('album').querySelectorAll('[data-folio]').forEach(b=>b.onclick=()=>window.Flower.open(b.dataset.folio));
   $('album').querySelectorAll('[data-rival]').forEach(b=>b.onclick=()=>window.PK.open(b.dataset.rival));
   if($('toFirst'))$('toFirst').onclick=()=>enter(1,'toFirst',()=>album(true));
   $('device').onclick=help;
   if(restore)restoreFocus();
 }
 function help(){
   sheet(`<h2 id="sheetTitle">使用与存档</h2>
    <h3>填字与收画</h3><p>点一个字，或按键盘 1 至 4。每关满分 100，每错一次减 5 分，最低 60 分。全对得三星，错一两次得两星，其余得一星。保留最高成绩。</p>
    <h3>我想听诗</h3><p>在关内点「读一遍全诗」。擂台可独立控制自动朗读和音效。语音作答需要浏览器支持、麦克风权限，部分设备还需要网络。浏览器可能使用自己的在线识别服务，游戏不保存录音。</p>
    <h3>保存进度</h3><p>进度保存在此设备的当前浏览器中。清除网站数据或使用无痕浏览可能丢失记录。</p>
    <p id="offlineInfo" role="status"></p>
    <div class="tool-row"><button class="btn paper" id="btnReset">重置闯关</button><button class="btn jade" id="understood">知道了</button></div>`,'info');
   $('offlineInfo').textContent=window.offlineStatus||'';
   $('understood').onclick=()=>closeSheet();
   $('btnReset').onclick=()=>{
     sheet(`<h2 id="sheetTitle">重置闯关进度？</h2><p>将清空本机的收藏、星星、飞花诗笺、闯关记录和错题，保留擂台战绩。清空后无法撤销。</p>
       <div class="tool-row"><button class="btn paper" id="noReset" autofocus>保留进度</button><button id="yesReset" class="btn cinnabar">确认清空</button></div>`,'info');
     $('yesReset').onclick=()=>{store.done={};store.last=0;extra.resume=null;extra.review={};extra.folios={};extra.letter='月';save();closeSheet(false);album()};
     $('noReset').onclick=()=>closeSheet();
   };
 }
 return {home,album,startLevel,reader,enter,help};
})();
