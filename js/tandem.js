/* 同屏对答。两个触点独立锁定，双方提交前不显示判定或所选位置。 */
window.Tandem = (function(){
  'use strict';
  const G=window.GSX,P=window.PK,Q=window.Quiz;
  const {$,icon,extra,store,save,sfx,sheet,closeSheet}=G;
  const names=['青玉','朱砂'];
  let game=null,clock=0,job=0;
  function stop(){
    clearInterval(clock);clearTimeout(job);game=null;
  }
  function setup(){
    P.stop();stop();
    G.show('pkB',{title:'双人同屏',back:P.showLobby});
    const pool=Q.buildPool(Q.poolMode());
    $('pkB').innerHTML=P.stage()+`<div class="pair-intro frame">
     <div class="pair-setup">
       <div class="eyebrow"><i></i>两人 · 一块屏幕<i></i></div>
       <h1>双人同屏</h1>
       <p>各答各的，双方选定后一起揭晓。</p>
       <div class="choice" id="seating" role="group" aria-label="坐法">
        <button data-seat="side">并肩坐</button>
        <button data-seat="face">面对面</button>
       </div>
       <div class="table-map" aria-hidden="true"><b>青玉</b><b>朱砂</b></div>
       <div id="where"></div>
       <button id="poolPicker">${icon('book')}${pool.mode==='all'?'全部 75 首':pool.label}${icon('down')}</button>
       <p class="pair-rules">共 5 题，每题 15 秒。先比答对数，同分比答对题用时。<br>本局不计入个人战绩。</p>
       <button class="btn gilt" id="pairGo">共同开擂${icon('arrow')}</button>
     </div>
    </div>`;
    function setFace(face){
      extra.face=face;
      document.querySelector('.table-map').classList.toggle('face',face);
      $('where').textContent=face?'平板放在桌上，青玉坐上方，朱砂坐下方':'两人从同一侧看屏幕，按颜色选边';
      document.querySelectorAll('[data-seat]').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.seat==='face')===face)));
    }
    setFace(extra.face);
    $('seating').querySelectorAll('button').forEach(b=>b.onclick=()=>{sfx('tap');setFace(b.dataset.seat==='face');save()});
    $('poolPicker').onclick=()=>P.choosePool(setup);
    $('pairGo').onclick=start;
  }
  function start(){
    stop();sfx('gong');
    const deck=Q.deck(Q.BOSSES[0],Q.poolMode());
    game={dual:true,idx:-1,pScore:0,oScore:0,pTime:0,oTime:0,plog:[],olog:[],qs:deck.qs,
      phase:'ready',paused:false,face:extra.face};
    G.show('pkB',{back:pause,title:'双人同屏',tools:`<button class="round" aria-label="切换坐法" id="flip" title="切换坐法">${icon('rotate')}</button>
      <button class="round" aria-label="暂停比赛" id="pause">${icon('pause')}</button>`});
    $('pause').onclick=pause;
    $('flip').onclick=()=>{
      if(!game)return;
      extra.face=game.face=!game.face;save();
      $('pairTable').classList.toggle('face',game.face);
    };
    $('pkB').innerHTML=P.stage()+'<div id="pairTable" class="pair-table frame'+(game.face?' face':'')+'"></div>';
    next();
  }
  function next(){
    const m=game;
    if(!m)return;
    m.idx++;
    if(m.idx===m.qs.length)return finish();
    const q=m.qs[m.idx];
    m.phase='ready';m.locks=[null,null];m.spent=0;m.since=null;
    const first=Q.shuffle(q.options.slice());
    // Each correct answer appears at a different position. Even all four positions differ.
    let second=Q.shuffle(first.slice());
    for(let i=0;i<10&&second.some((v,k)=>v===first[k]);i++)Q.shuffle(second);
    if(second.some((v,k)=>v===first[k]))second=first.slice(1).concat(first[0]);
    m.opts=[first,second];
    $('pairTable').innerHTML=[0,1].map(side=>`<article class="duellist" data-side="${side}">
     <div class="pair-top"><b>${names[side]}<em>${side?m.oScore:m.pScore}</em></b><span>第 ${m.idx+1} / 5 题 · ${P.type(q)}</span><strong class="pair-time">15 秒</strong></div>
     <div class="pair-bar"><i></i></div>
     <div class="pair-prompt">${q.type==='jie'?q.prompt+(q.sep||'，')+'……':'哪一句含有「'+q.char+'」字？'}</div>
     <div class="pair-opts">
      ${m.opts[side].map((v,k)=>`<button data-answer="${k}" disabled><small>${'ASDFJKL;'[side*4+k]}</small>${v}</button>`).join('')}
     </div>
     <div class="pair-tip" role="status">${m.idx?'准备接题':'准备开擂'}</div>
    </article>`).join('');
    document.querySelectorAll('.duellist').forEach((panel,side)=>{
      panel.querySelectorAll('[data-answer]').forEach((b,k)=>{
        b.onpointerdown=e=>{
          if(e.pointerType==='touch'&&e.button===0){
            e.preventDefault();lock(side,k);
          }
        };
        b.onclick=()=>lock(side,k);
        b.oncontextmenu=e=>e.preventDefault();
      });
    });
    ready();
  }
  function ready(){
    const m=game;
    m.phase='ready';
    document.querySelectorAll('.duellist').forEach(p=>{
      p.classList.add('ready');p.querySelector('.pair-tip').textContent=m.idx?'下一题':'准备开擂';
    });
    job=setTimeout(()=>{
      if(m!==game||m.paused)return;
      m.phase='ask';m.since=performance.now();
      document.querySelectorAll('.duellist').forEach((p,s)=>{
        p.classList.remove('ready');
        p.querySelectorAll('button').forEach(b=>b.disabled=!!m.locks[s]);
        p.querySelector('.pair-tip').textContent='点一下选定答案';
      });
      sfx('tap');update();clock=setInterval(update,65);
    },m.idx?560:1200);
  }
  const elapsed=()=>game.spent+(game.since===null?0:performance.now()-game.since);
  function update(){
    if(!game||game.paused||game.phase!=='ask')return;
    const rem=Math.max(0,15000-elapsed());
    document.querySelectorAll('.duellist').forEach((p,i)=>{
      if(game.locks[i])return;
      p.querySelector('.pair-time').textContent=Math.ceil(rem/1000)+' 秒';
      p.querySelector('.pair-bar i').style.transform='scaleX('+rem/15000+')';
      p.classList.toggle('rush',rem<=3000);
    });
    if(rem<=0){lock(0,-1);lock(1,-1)}
  }
  function lock(side,k){
    const m=game;
    if(!m||m.phase!=='ask'||m.paused||m.locks[side])return;
    const t=elapsed();
    if(t>=15000)k=-1;
    const q=m.qs[m.idx],ok=m.opts[side][k]===q.correct;
    m.locks[side]={k,ok,timeout:k===-1,t:k===-1?15:Math.max(.1,Math.round(t/100)/10)};
    const p=document.querySelector('.duellist[data-side="'+side+'"]');
    p.querySelectorAll('button').forEach(b=>{b.disabled=true;b.blur()});
    p.classList.add('locked');
    p.querySelector('.pair-tip').textContent='已锁定，等'+names[1-side]+'作答';
    p.querySelector('.pair-time').textContent='已选';
    sfx('tap');
    if(m.locks.every(Boolean))reveal();
  }
  function reveal(){
    const m=game;
    clearInterval(clock);m.phase='reveal';
    m.plog.push(m.locks[0]);m.olog.push(m.locks[1]);
    const q=m.qs[m.idx];
    document.querySelectorAll('.duellist').forEach((p,s)=>{
      const a=m.locks[s];
      if(a.ok){
        m[s?'oScore':'pScore']++;
        const key=s?'oTime':'pTime';m[key]=Math.round((m[key]+a.t)*10)/10;
      }
      p.classList.remove('locked','rush');
      p.classList.add(a.ok?'scored':'miss');
      p.querySelector('em').textContent=s?m.oScore:m.pScore;
      p.querySelector('.pair-time').textContent=a.timeout?'超时':P.fmt(a.t)+' 秒';
      p.querySelector('.pair-tip').textContent=(a.ok?'答对 ＋1':a.timeout?'时间到':'答错了')+' · 《'+q.poem.t+'》';
      p.querySelector('.pair-prompt').textContent=Q.full(q);
      p.querySelectorAll('button').forEach((b,k)=>{
        const right=m.opts[s][k]===q.correct;
        if(right||k===a.k){b.classList.add(right?'right':'wrong');b.insertAdjacentHTML('beforeend',icon(right?'check':'x'))}
        else b.classList.add('muted');
      });
    });
    sfx(m.locks.some(a=>a.ok)?'ok':'bad');job=setTimeout(next,2550);
  }
  function pause(){
    const m=game;
    if(!m||m.paused||m.phase==='done')return;
    m.paused=true;clearInterval(clock);clearTimeout(job);
    if(m.phase==='ask'){m.spent=elapsed();m.since=null}
    sheet(`<h2 id="sheetTitle">双人对局已暂停</h2><p>青玉 ${m.pScore} 分 · 朱砂 ${m.oScore} 分</p>
      <div class="tool-row"><button class="btn paper" id="pairLeave">离开对局</button>
      <button class="btn jade" id="pairContinue" autofocus>继续对战</button></div>`,'info',()=>{
      if(game!==m)return;
      m.paused=false;
      if(m.phase==='ask'){m.since=performance.now();clock=setInterval(update,65)}
      else if(m.phase==='reveal')job=setTimeout(next,1700);
      else ready();
    });
    $('pairLeave').onclick=()=>{closeSheet(false);P.showLobby()};
    $('pairContinue').onclick=()=>closeSheet();
  }
  function finish(){
    const m=game;
    clearInterval(clock);clearTimeout(job);
    m.phase='done';
    const r=P.resultOf(m);
    const title=r>0?'青玉胜':r<0?'朱砂胜':'平分秋色';
    G.show('pkB',{title:'双人战报',back:P.showLobby});
    P.report(m,{left:names[0],right:names[1],title,description:'同屏对诗 · 不计入个人战绩',again:start,retry:true});
    sfx('win');
  }
  document.addEventListener('keydown',e=>{
    if(!game||e.repeat||e.ctrlKey||e.altKey||e.metaKey||game.paused||e.isComposing)return;
    const k=['KeyA','KeyS','KeyD','KeyF','KeyJ','KeyK','KeyL','Semicolon'].indexOf(e.code);
    if(k>=0)lock(k>>2,k%4);
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  return {setup,stop,_debug:()=>game};
})();
