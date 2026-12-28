/* 月下诗会 · 单人擂台。PC / 平板复用一套状态和语音生命周期。 */
window.PK = (function(){
  'use strict';
  const G=window.GSX,Q=window.Quiz;
  const {$,icon,num,esc,stars,asset,person,store,sfx,tone,save,sheet,closeSheet}=G;
  const {BOSSES,pickOne,buildPool,poolMode,rankOf}=Q;
  const pk=store.pk;
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  const fmt=s=>Number(s||0).toFixed(1);
  const pad=n=>Math.round(n*100)/100;
  const stage=()=>`<div class="moon-scene" aria-hidden="true"></div>${G.motes(32)}`;
  const type=q=>q.sudden?'加赛':q.type==='fhl'?'飞花令':q.reverse?'接上句':'接下句';
  const who=p=>`《${p.t}》 · ${p.a}`;
  const attempt=q=>q.type==='fhl'?`哪句含有「${q.char}」字？`:q.reverse?'……，'+q.prompt:q.prompt+'，……';
  function poolInfo(pool){
    const l=pool.ids.map(n=>'《'+POEMS[n-1].t+'》');
    return l.slice(0,5).join('')+(l.length>5?'等 '+l.length+' 首':'');
  }
  let M=null,rec=null,recSeq=0,listening=false,recGuard=0,profile=null;
  const jobs=new Set();
  function later(fn,ms){
    const m=M,q=m?.qs[m.idx];
    const id=setTimeout(()=>{
      jobs.delete(id);if(m && m===M && m.qs[m.idx]===q)fn();
    },ms);
    jobs.add(id);
  }
  function clearJobs(){jobs.forEach(clearTimeout);jobs.clear()}
  function clearTimer(){if(M?.timerId)clearInterval(M.timerId);if(M)M.timerId=0}
  function stop(){
    clearJobs();clearTimer();stopRec();G.hush();M=null;profile=null;
    $('pkB').innerHTML='';
  }
  function showLobby(){
    window.Tandem?.stop();
    stop();G.show('pk');
    const rank=rankOf(pk.fame),pool=buildPool(poolMode());
    const bosses=BOSSES.map(b=>{
      const won=pk.sealed[b.id];
      return `<button class="boss boss-${b.id}" data-boss="${b.id}" aria-label="挑战${b.name}，${b.stars} 星难度，${pk.practice?'不限时':'首题 '+b.sec+' 秒'}">
        <span class="halo"></span>
        <span class="portrait">${person(b.id)}</span>
        <span class="difficulty">${stars(b.stars,4)}</span>
        ${won?'<span class="won-stamp seal">已胜</span>':''}
        <span class="plaque">
         <b>${b.name}</b><small>${b.role}<i>·</i>${pk.practice?'不限时':'首题 '+b.sec+' 秒'}</small>
         <span class="challenge">${won?'再战':pk.practice?'练习':'挑战'}${icon('arrow')}</span>
        </span>
      </button>`;
    }).join('');
    $('pk').innerHTML=stage()+`<div class="lobby frame">
      <div class="court">
       <button id="rankOpen" aria-label="查看我的擂台战绩"><span class="medallion">${person('you')}</span><span><b>${rank.cur.name}</b><small>声望 ${pk.fame} · ${pk.streak} 连胜</small></span></button>
       <div class="court-title"><h1>诗会擂台</h1><p>四题接句，一题飞花令</p></div>
       <button class="btn gilt" id="duo">${icon('duo')}双人同屏${icon('right')}</button>
      </div>
      <div class="battle-settings">
       <div class="choice" role="group" aria-label="对局模式">
        <button data-practice="0" aria-pressed="${!pk.practice}">正式对战</button>
        <button data-practice="1" aria-pressed="${pk.practice}">不限时练习</button>
       </div>
       <button id="poolPicker" aria-haspopup="dialog">${icon('book')}<span>${pool.mode==='all'?'全部 75 首':pool.learned.length?'已学优先 · '+pool.ids.length+' 首':pool.label}</span>${icon('down')}</button>
       <button class="round" id="rules" title="擂台规则" aria-label="擂台规则">${icon('help')}</button>
      </div>
      <div class="opponents">${bosses}</div>
      <div class="court-note"><span></span>${pk.practice?'慢慢练习，战绩和声望保持不变':'答对得一分，平分比答对题的用时'}<span></span></div>
    </div>`;
    $('pk').querySelectorAll('[data-boss]').forEach(b=>b.onclick=()=>{sfx('tap');open(b.dataset.boss)});
    $('pk').querySelectorAll('[data-practice]').forEach(b=>b.onclick=()=>{
      pk.practice=b.dataset.practice==='1';save();sfx('tap');showLobby();
      document.querySelector('[data-practice="'+b.dataset.practice+'"]').focus({preventScroll:true});
    });
    $('poolPicker').onclick=()=>choosePool(showLobby);
    $('duo').onclick=()=>{sfx('gong');window.Tandem.setup()};
    $('rules').onclick=rules;
    $('rankOpen').onclick=()=>sheet(`<h2 id="sheetTitle">${rank.cur.name} · ${pk.fame} 声望</h2>
      <p>共 ${pk.wins+pk.losses+pk.draws} 局 · ${pk.wins} 胜 ${pk.draws} 平 ${pk.losses} 负</p>
      <p>当前 ${pk.streak} 连胜，最高 ${pk.bestStreak} 连胜。</p>
      <p>${rank.next?'再得 '+(rank.next.min-pk.fame)+' 声望，晋升「'+rank.next.name+'」。':'已达到最高段位。'}</p>
      <p>正式比赛击败擂主，可到「我的画册」查看印章。</p>`,'info');
  }
  function rules(){
    sheet(`<h2 id="sheetTitle">月下诗会 · 规则</h2>
      <h3>四题接句，一题飞花令</h3><p>听读或看题选诗句。正式对战逐题缩短时间，飞花令在当题基础上加 2 秒。和高阶对手挑战全部诗篇时，还会遇到倒接题。</p>
      <h3>飞花令还能自由对诗</h3><p>末题可以直接点选，也可以口述或写出全卷中含令字的另一句完整诗。只要和原文相符，同样得 1 分。</p>
      <h3>语音与听写</h3><p>开擂前可先试音。对战中点一下麦克风，说完停顿即可。也可以点「听写」，用系统键盘的麦克风或直接输入。正式局输入期间仍然计时。</p>
      <h3>怎样获胜</h3><p>对手是游戏角色。每答对一题得 1 分，平分时答对题的总用时更短者胜。若仍相同，最多加赛 3 题。朗读期间不倒计时。</p>
      <h3>印章与声望</h3><p>正式对战胜、平、负分别得 30、20、10 声望。获胜时，首次击败擂主另得印章和 20 声望，连对 2 题加 3，连对 3 题及以上加 6。</p>
      <h3>双人同屏</h3><p>两人共用一台设备，分别点自己一侧的答案。练习和双人局不改变段位、连胜和印章。</p>`,'info');
  }
  function choosePool(done){
    const pool=buildPool('learned');
    sheet(`<h2 id="sheetTitle">选择出题范围</h2>
      <button class="pool-option" data-pool="learned" aria-pressed="${pk.pool!=='all'}">
       <b>已学优先 · ${pool.label}</b><small>${poolInfo(pool)}</small>
       <small>${pool.warm.length?'已学诗句不足，自动补充热身诗。':'从已通关的诗中出题。'}只接下句。</small></button>
      <button class="pool-option" data-pool="all" aria-pressed="${pk.pool==='all'}">
       <b>全部 75 首</b><small>不限闯关进度，从全卷选题。</small></button>
      <p>干扰选项也可能来自其他诗篇。</p>`,'info');
    $('sheet').querySelectorAll('[data-pool]').forEach(b=>b.onclick=()=>{
      pk.pool=b.dataset.pool;save();closeSheet(false);done();
    });
  }
  function open(id){
    const b=BOSSES.find(v=>v.id===id);if(!b)return;
    window.Tandem?.stop();stop();profile=b;
    G.show('pkB',{back:showLobby,title:'月下诗会',readChange:toggleRead});
    const pool=buildPool(poolMode());
    $('pkB').innerHTML=stage()+`<div class="versus frame">
      <div class="vs-people">
       <div class="side left">${person('you')}<div><b>青蘅</b><span>你 · ${rankOf(pk.fame).cur.name}</span></div></div>
       <div class="side right">${person(b.id)}<div><b>${b.name}</b><span>${b.role} · ${b.stars} 星</span></div></div>
      </div>
      <div class="vs-mid">
       <div class="vs-mark">对</div>
       <div class="invitation">
        <p class="quote">「${b.quote}」</p>
        <h2>${pk.practice?'不限时练习':'五题定胜负'}</h2>
        <p>${pool.label}<span> · </span>${pk.practice?'不计战绩':'首题 '+b.sec+' 秒'}</p>
        <button class="btn cinnabar" id="vsGo">${pk.practice?'开始练习':'开 擂'}${icon('arrow')}</button>
        <button class="mic-trial" id="testVoice">${icon('mic')}${SR?'开擂前试音':'如何用语音答题'}${icon('right')}</button>
       </div>
      </div>
    </div>`;
    $('testVoice').onclick=trial;
    $('vsGo').onclick=()=>{sfx('gong');startMatch(b)};
  }
  function startMatch(b){
    stop();profile=b;
    const d=Q.deck(b,poolMode());
    M={boss:b,...d,practice:pk.practice,idx:-1,pScore:0,oScore:0,pTime:0,oTime:0,combo:0,maxCombo:0,
       plog:[],olog:[],phase:'idle',secs:0,answered:false,reading:false,paused:false};
    G.show('pkB',{back:askLeave,title:pk.practice?'诗会练习':'诗会擂台',readChange:toggleRead,
      tools:`<button class="round" id="pause" title="暂停" aria-label="暂停比赛">${icon('pause')}</button>`});
    $('pause').onclick=()=>pause(false);
    $('pkB').innerHTML=stage()+'<div id="battle" class="battle frame"></div>';
    next();
  }
  function next(){
    if(!M)return;
    clearJobs();clearTimer();stopRec();G.hush();
    M.idx++;
    if(M.idx>=M.qs.length){
      if(!M.practice&&M.pScore===M.oScore&&Math.abs(Math.round(M.pTime*10)-Math.round(M.oTime*10))===0&&M.qs.length<8){
        const extra=Q.genJie(M.boss,false,M.used,{},M.pool);
        extra.sudden=true;M.qs.push(extra);
      }else{return finishMatch()}
    }
    const q=M.qs[M.idx];
    M.phase='ask';M.answered=false;M.reading=false;M.paused=false;M.spent=0;M.since=null;M.lastHeard='';
    M.secs=q.secs=M.practice?0:Q.qSeconds(M.boss,M.idx,q.type);
    // Decide the rival's result independently, before the player chooses.
    M.rival={ok:Math.random()<M.boss.rate,t:Math.round((1.6+Math.random()*3.2)*10)/10};
    render(q);
    if(!M.idx)splash('开擂');else if(q.type==='fhl'||q.sudden)splash(type(q));
    if(pk.read&&G.canRead())readRound();else startClock();
  }
  function gems(log,length){
    return `<span class="gems">${Array.from({length},(_,i)=>`<i class="${log[i]?(log[i].ok?'lit':'miss'):''}"></i>`).join('')}</span>`;
  }
  function hud(){
    const m=M;
    $('sfHud').innerHTML=`<div class="team me"><b>青蘅 <small>· 你</small></b>${gems(m.plog,m.qs.length)}</div>
      <div class="totals"><strong>${m.pScore}</strong><div>${m.idx>4?'加赛 '+(m.idx-4):'第 '+(m.idx+1)+' / 5 题'}<small>${m.practice?'练习局':m.combo>1?m.combo+' 连中':type(m.qs[m.idx])}</small></div><strong>${m.oScore}</strong></div>
      <div class="team foe">${gems(m.olog,m.qs.length)}<b>${m.boss.name}</b></div>`;
  }
  function render(q){
    const prompt=q.type==='fhl'?`<div class="riddle">哪一句里有 <span class="order">${q.char}</span> 字？</div>`:
      `<div class="riddle">${q.prompt}${q.reverse?'。':(q.sep||'，')}</div><div class="missing">${'<i></i>'.repeat(q.correct.length)}</div>`;
    $('battle').innerHTML=`<div id="sfHud" class="sf-hud"></div>
     <div class="sf-stage" id="sfStage">
       <div class="combatant me" id="fMe">${person('you')}</div>
       <div class="combatant foe" id="fFoe">${person(M.boss.id)}</div>
       <div class="sf-board">
        <div class="clock-strip">
         <span class="verse-kind">${q.type==='fhl'?'飞花令':q.reverse?'接上句':'接下句'}</span>
         <span class="wick"><i id="wick"></i></span><span id="tick"></span>
        </div>
        <div class="riddle-body ${q.reverse?'reverse':''}">${prompt}</div>
       </div>
       <div id="flash" aria-hidden="true"></div>
     </div>
     <div id="pkOpts" class="pk-opts">${q.options.map((o,i)=>`<button class="pk-opt" data-k="${i+1}"><small>${i+1}</small><span>${o}</span></button>`).join('')}</div>
     <div class="respond">
      <div class="voice-bar" id="voiceBar">
        <button class="btn cinnabar" id="btnMic" aria-pressed="false">${icon(SR?'mic':'brush')}<span id="micLabel">点一下说话</span></button>
        ${SR?'<button class="btn ghost" id="voiceWrite" aria-label="键盘听写或输入诗句" title="键盘听写或输入诗句">'+icon('brush')+'<span>听写</span></button>':''}
        <span id="voiceTip" aria-live="polite" role="status"></span>
        <button class="btn ghost" id="btnRepeat">${icon('audio')}朗读本题</button>
      </div>
      <div id="verdictBox" role="status" hidden></div>
     </div>`;
    hud();bindVoice();
    $('pkOpts').querySelectorAll('.pk-opt').forEach((b,k)=>b.onclick=()=>answer(k));
    window.scrollTo(0,0);
  }
  function splash(text){
    const el=$('flash');if(!el)return;
    el.innerHTML=`<span>${text}</span>`;
    later(()=>{el.textContent=''},1050);
  }
  function elapsed(){return M.spent+(M.since===null?0:(performance.now()-M.since)/1000)}
  function freeze(){
    if(M.since!==null){M.spent=elapsed();M.since=null}
    clearTimer();
  }
  function tick(){
    if(!M||M.phase!=='ask'||M.paused)return;
    const remain=M.practice?0:Math.max(0,M.secs-elapsed());
    const t=Math.ceil(remain);
    $('tick').textContent=M.practice?'不限时':M.reading?'朗读中':t+' 秒';
    if($('writeTime'))$('writeTime').textContent=$('tick').textContent;
    $('wick').style.transform='scaleX('+(M.practice?1:remain/M.secs)+')';
    const rush=!M.practice&&!M.reading&&remain<=3.2;
    $('sfStage').classList.toggle('rush',rush);
    if(rush&&t!==M.lastTick&&t>0)sfx('tick');
    M.lastTick=t;
    if(!M.practice&&remain<=0){if($('writeForm'))closeSheet();answer(-1,false,true)}
  }
  function startClock(){
    if(!M||M.phase!=='ask'||M.paused)return;
    clearTimer();M.reading=false;M.since=performance.now();
    tick();if(M.phase!=='ask')return;
    if(!M.practice)M.timerId=setInterval(tick,75);
    const q=M.qs[M.idx];
    tip(SR?(q.type==='fhl'?`可点选，也可说出 75 首中任意含「${q.char}」的完整诗句。`:'读出诗句，或直接点选答案。'):'可直接点选，或用键盘听写诗句。',false);
    $('btnRepeat').innerHTML=icon('audio')+'朗读本题';
  }
  function questionText(q){
    const question=q.type==='fhl'?'飞花令，哪一句有'+q.char+'字？':(q.reverse?'接上句。':'接下句。')+q.prompt+'。';
    return question+q.options.map((o,i)=>['一','二','三','四'][i]+'，'+o+'。').join('');
  }
  function readRound(){
    if(!M||M.phase!=='ask'||M.paused)return;
    if(M.reading){G.hush();startClock();return}
    stopRec();freeze();M.reading=true;tick();
    if(M.phase!=='ask')return;
    tip('正在读题，读完后开始计时。');
    $('btnRepeat').innerHTML=icon('pause')+'停止朗读';
    const m=M,q=M.qs[M.idx];
    G.read(questionText(q),ok=>{
      if(M!==m||M.qs[M.idx]!==q||M.phase!=='ask'||M.paused||!M.reading)return;
      startClock();
      if(!ok)tip('未能朗读，可直接点选答案。',true);
    });
  }
  function toggleRead(on){
    if(!M){G.toast(on?'已开启自动朗读':'已关闭自动朗读');return}
    if(M.phase!=='ask'){if(!on)G.hush();return}
    if(!on&&M.reading){G.hush();startClock()}
    else if(on&&!M.reading)readRound();
  }
  function answer(k,voice=false,timeout=false,free=null){
    if(!M||M.phase!=='ask'||M.paused||$('sheet').open)return;
    freeze();G.hush();stopRec();
    const q=M.qs[M.idx];
    if(!M.practice&&M.spent>=M.secs){k=-1;timeout=true}
    M.phase='judge';M.reading=false;M.answered=true;
    const t=timeout?M.secs:Math.max(.1,Math.round(M.spent*10)/10);
    if(timeout)free=null;
    const ok=(!timeout&&k===q.ans)||!!free;
    M.plog.push({ok,t,timeout,k,free});
    if(ok){
      M.pScore++;M.combo++;M.maxCombo=Math.max(M.maxCombo,M.combo);M.pTime=pad(M.pTime+t);
      sfx('ok');cast(false);splash(M.combo>1?M.combo+' 连中':'妙笔');
    }else{
      M.combo=0;sfx('bad');G.review(q.poem);
    }
    hud();$('sfStage').classList.remove('rush');
    $('tick').textContent=timeout?'时间到':fmt(t)+' 秒';
    $('pkOpts').querySelectorAll('button').forEach((el,i)=>{
      el.disabled=true;
      if(i===q.ans){el.classList.add('right');el.insertAdjacentHTML('beforeend',icon('check'))}
      else if(i===k){el.classList.add('wrong');el.insertAdjacentHTML('beforeend',icon('x'))}
      else el.classList.add('muted');
    });
    const full=free?free.line:Q.full(q);
    if(free){
      $('pkOpts').innerHTML=`<div class="free-verse"><div>${G.art(free.poem.n,true)}</div>
       <div><small>飞花令 · 另对佳句</small><b>${free.line}</b><span>${who(free.poem)}</span></div><i class="seal">妙答</i></div>`;
      splash('另对佳句');
    }
    $('voiceBar').hidden=true;
    $('verdictBox').hidden=false;
    $('verdictBox').innerHTML=`<div class="verdict ${ok?'pass':'miss'}">
      <span class="judge">${ok?'答对了':timeout?'时间到':'再记记'}</span>
      <div class="verdict-line"><b>${free?'选项中的答案是「'+q.correct+'」':full}</b><small>${who(q.poem)}${voice==='written'?' · 听写输入':voice?' · 语音作答':''}</small></div>
      <span id="opState">对手思考中…</span>
      <button class="btn ghost next" id="nextQ" hidden>${M.idx>=4?'看结果':'下一题'}${icon('right')}</button>
    </div>`;
    if(pk.read)later(()=>G.read(full+'。'),160);
    later(reveal,870);
  }
  function cast(rival){
    const actor=$(rival?'fFoe':'fMe'),other=$(rival?'fMe':'fFoe');
    const fx=document.createElement('div');fx.className='sweep '+(rival?'reverse':'');
    fx.innerHTML=`<svg viewBox="0 0 800 150" preserveAspectRatio="none"><path d="M2 144Q344-6 775 70Q515 52 388 82Q546 40 720 68Q418 9 2 144Z"/><path d="M26 120Q420-4 737 59" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
    $('sfStage').appendChild(fx);
    actor?.classList.add('casting');other?.classList.add('struck');
    if(!rival){sfx('swing');later(()=>sfx('hit'),235)}
    else tone(164,.32,'triangle',.11);
    later(()=>{fx.remove();actor?.classList.remove('casting');other?.classList.remove('struck')},660);
  }
  function reveal(){
    const {ok,t}=M.rival,b=M.boss;
    const gapBefore=M.pScore-M.oScore-Number(M.plog[M.idx].ok);
    if(ok){M.oScore++;M.oTime=pad(M.oTime+t);cast(true)}
    const gap=M.pScore-M.oScore;
    if(gap===0&&gapBefore)splash('追平');
    else if(gap>0&&gapBefore<=0)splash('领先');
    else if(gap<0&&gapBefore>=0)splash('对手领先');
    M.olog.push({ok,t});M.phase='reveal';hud();
    $('opState').textContent=b.name+(ok?' ＋1':' 未答对');
    $('nextQ').hidden=false;
    $('nextQ').onclick=()=>next();
    if(!M.paused)scheduleNext();
  }
  function scheduleNext(){
    const ok=M.plog[M.idx].ok;
    if(M.practice&&!ok)return;
    later(()=>{if(!M.paused)next()},pk.read&&G.canRead()?2800:ok?1430:2280);
  }
  function askLeave(){
    if(!M||M.phase==='done'){showLobby();return}
    pause(true);
  }
  function pause(exiting){
    if(!M||M.phase==='done'||M.paused)return;
    const m=M;
    if($('writeForm'))closeSheet(false);
    M.paused=true;
    const reRead=M.reading;
    if(M.phase==='ask'){freeze();stopRec();G.hush();M.reading=false}
    else{
      clearJobs();G.hush();
      if(M.phase==='judge')reveal();
      $('sfStage')?.querySelectorAll('.sweep').forEach(el=>el.remove());
      if($('flash'))$('flash').textContent='';
    }
    sheet(`<h2 id="sheetTitle">${exiting?'要离开这局吗？':'对局已暂停'}</h2>
     <p>第 ${M.idx+1} 题 · 青蘅 ${M.pScore} 比 ${M.oScore} ${M.boss.name}</p>
     <p>中途离开不结算本局声望。</p>
     <div class="tool-row"><button class="btn paper" id="giveUp">回到大厅</button><button class="btn jade" id="carryOn" autofocus>继续对战</button></div>`,'info',()=>{
      if(M!==m)return;
      M.paused=false;
      if(M.phase==='ask'){if(reRead)readRound();else startClock()}
      else if(M.phase==='reveal')scheduleNext();
    });
    $('giveUp').onclick=()=>{closeSheet(false);showLobby()};
    $('carryOn').onclick=()=>closeSheet();
  }
  function resultOf(m){
    if(m.pScore!==m.oScore)return Math.sign(m.pScore-m.oScore);
    return Math.sign(Math.round(m.oTime*10)-Math.round(m.pTime*10));
  }
  function finishMatch(){
    if(!M||M.phase==='done')return;
    clearTimer();clearJobs();stopRec();G.hush();
    M.phase='done';
    const m=M,b=m.boss;
    const outcome=resultOf(m);
    const first=outcome===1&&!pk.sealed[b.id];
    let gain=0;
    if(!m.practice){
      gain=outcome>0?30+(first?20:0)+(m.maxCombo>2?6:m.maxCombo===2?3:0):outcome<0?10:20;
      pk.fame+=gain;
      if(outcome===1){
        pk.wins++;pk.streak++;pk.bestStreak=Math.max(pk.streak,pk.bestStreak);
        pk.sealed[b.id]=1;
        const best=pk.best[b.id];
        if(!best||m.pScore>best.score||m.pScore===best.score&&m.pTime<best.time)pk.best[b.id]={score:m.pScore,time:m.pTime};
      }else{pk.streak=0;if(outcome<0)pk.losses++;else pk.draws++}
      save();
    }
    sfx(outcome===1||m.practice&&m.pScore>=4?'win':outcome===0||m.practice?'ok':'lose');
    const title=m.practice?'练习完成':outcome===1?'擂台得胜':outcome<0?'惜败一局':'平分秋色';
    const description=m.practice?'本局练习不计声望':('声望 ＋'+gain+' · '+rankOf(pk.fame).cur.name+(first?' · 获得「'+b.sealName+'」印章':''));
    G.show('pkB',{back:showLobby,title:'本局战报'});
    report(m,{title,description,left:'青蘅',right:b.name,again:()=>{sfx('gong');startMatch(b)},retry:true});
  }
  function report(m,{title,description,left,right,again,retry}){
    const errors=m.qs.filter((q,i)=>!m.plog[i].ok||(m.dual&&!m.olog[i].ok));
    const mark=log=>`<span class="result-mark ${log.ok?'ok':'no'}">${icon(log.ok?'check':'x')}<small>${log.timeout?'超时':fmt(log.t)+' 秒'}</small></span>`;
    const labels=`<div class="rep-row rep-top"><span>诗句与出处</span><span>${left}</span><span>${right}</span></div>`;
    const rows=m.qs.map((q,i)=>`<div class="rep-row ${!m.plog[i].ok||(m.dual&&!m.olog[i].ok)?'missed':''}">
      <div><b>${m.plog[i].free?.line||Q.full(q)}</b><small>${m.plog[i].free?'飞花妙答':type(q)} · ${who(m.plog[i].free?.poem||q.poem)}</small></div>${mark(m.plog[i])}${mark(m.olog[i])}
    </div>`).join('');
    $('pkB').innerHTML=stage()+`<div class="end-wrap frame"><div class="outcome">
      <div class="ending">
       <div class="eyebrow"><i></i>${m.qs.length} 题战报<i></i></div>
       <h1>${title}</h1>
       <div class="scoreline"><span>${left}</span> <b>${m.pScore}</b><i>∶</i><b>${m.oScore}</b> <span>${right}</span></div>
       <div class="time-line">答对用时 ${fmt(m.pTime)} 秒 · ${fmt(m.oTime)} 秒</div>
       ${!m.practice&&m.pScore===m.oScore&&resultOf(m)!==0?'<div class="tie">同分，用时短者胜</div>':''}
       <p>${description}</p>
      </div>
      <div class="report-block">${labels}<div class="rep-list">${rows}</div></div>
      <div class="end-buttons">
       <button class="btn paper" id="resLobby">擂台大厅</button>
       ${errors.length&&retry?`<button class="btn paper" id="retryWrong">重练错题 · ${errors.length}</button>`:''}
       <button class="btn jade" id="resAgain">再来一局${icon('arrow')}</button>
      </div></div></div>`;
    $('resAgain').onclick=again;$('resLobby').onclick=showLobby;
    if($('retryWrong'))$('retryWrong').onclick=()=>retryWrong(errors,0,m.dual);
    window.scrollTo(0,0);
  }
  function retryWrong(qs,i,dual){
    if(i===qs.length){
      sheet(`<h2 id="sheetTitle">这次都答对了</h2><p>共重练 ${qs.length} 题。${dual?'双人对局不影响个人记录。':'到「我的画册」完整填对原诗，就能把它移出错题。'}</p>
       <div class="tool-row"><button class="btn paper" id="backToReport">回到战报</button>${dual?'':'<button class="btn jade" id="fullStudy">去练全诗</button>'}</div>`,'info');
      $('backToReport').onclick=()=>closeSheet();
      if($('fullStudy'))$('fullStudy').onclick=()=>{closeSheet(false);window.Gallery.album()};
      return;
    }
    const q=qs[i];
    sheet(`<h2 id="sheetTitle">错题再练 · ${i+1} / ${qs.length}</h2><div class="drill-title">${attempt(q)}</div>
     <div class="drill">${Q.shuffle(q.options.slice()).map(o=>`<button class="btn paper">${o}</button>`).join('')}</div>
     <p role="status" id="drillTip">${type(q)} · ${who(q.poem)}</p>
     <div class="tool-row"><button class="btn jade" id="drillNext" hidden>${i+1===qs.length?'完成':'下一题'}${icon('arrow')}</button></div>`,'info');
    document.querySelectorAll('.drill button').forEach(b=>b.onclick=()=>{
      if(b.textContent===q.correct){
        sfx('ok');document.querySelectorAll('.drill button').forEach(o=>o.disabled=true);
        b.className='btn jade';$('drillTip').textContent='答对了！'+Q.full(q);
        $('drillNext').hidden=false;$('drillNext').onclick=()=>retryWrong(qs,i+1,dual);
      }else{
        b.classList.add('bad');b.disabled=true;sfx('bad');$('drillTip').textContent='再试试，想一想《'+q.poem.t+'》。';
      }
    });
  }
  /* Speech callbacks are scoped to one question and one press. */
  function tip(text,warn=false){
    if(!$('voiceTip'))return;
    $('voiceTip').textContent=text;$('voiceTip').classList.toggle('warn',warn);
  }
  function setMic(text){
    if(!$('btnMic'))return;
    $('micLabel').textContent=text||(SR?'点一下说话':'键盘听写');
    $('btnMic').setAttribute('aria-pressed',String(listening));
    $('btnMic').classList.toggle('listening',listening);
  }
  function stopRec(waitForResult=false){
    clearTimeout(recGuard);
    const r=rec;
    if(!r)return;
    if(waitForResult){
      setMic('正在识别…');tip('正在识别，请稍候。');
      recGuard=setTimeout(()=>{if(r===rec){stopRec();tip('没有收到结果，请重试或点选。',true)}},3000);
      try{r.stop()}catch(e){stopRec();tip('请重新点一下说话。',true)}
      return;
    }
    rec=null;recSeq++;listening=false;setMic();
    r.onerror=r.onend=r.onresult=r.onstart=null;
    try{r.abort()}catch(e){}
  }

  // One recognition session per tap. A delayed callback may only update its own question.
  const speechErrors={
    'not-allowed':'请在网站设置中允许麦克风和语音识别，或改用听写。',
    'service-not-allowed':'语音服务被禁用，可用键盘听写。',
    'audio-capture':'麦克风被占用或不可用，请重试或听写。',
    'no-speech':'没听到声音，点一下再说一次。',
    'network':'语音连接失败，可点选或用键盘听写。',
    'language-not-supported':'设备暂不支持普通话识别，请点选或听写。'
  };
  function recognize({current,status,started,received}){
    stopRec();
    const seq=++recSeq;
    const valid=()=>seq===recSeq&&current();
    const fail=s=>{if(valid()){stopRec();status(s,true)}};
    try{
      const r=rec=new SR();
      r.lang='zh-CN';r.continuous=false;r.interimResults=false;r.maxAlternatives=3;
      listening=true;
      status('正在启动，首次使用请允许麦克风和语音识别。');
      r.onstart=()=>{if(valid())started()};
      r.onresult=ev=>{
        if(!valid())return;
        const list=[];
        for(const result of Array.from(ev.results))for(const a of Array.from(result))list.push(a.transcript||'');
        stopRec();received(list);
      };
      r.onerror=e=>fail(speechErrors[e.error]||'语音识别中断，请重试或用键盘听写。');
      r.onend=()=>fail('没听清，请再点一下说话。');
      recGuard=setTimeout(()=>fail('没有收到识别结果，请重试或用键盘听写。'),12000);
      r.start();
    }catch(e){stopRec();status('请检查语音权限，或改用键盘听写。',true)}
  }
  function trial(){
    const example='床前明月光';
    sheet(`<h2 id="sheetTitle">开擂前试音</h2>
      <p>${SR?'点「开始试音」，说一句“床前明月光”。试音不计时，也不计分。':'此浏览器没有提供语音识别。答题时点「键盘听写」，再用系统键盘上的麦克风，或直接输入诗句。'}</p>
      <div id="trialStatus" role="status">${SR?'准备好再开口，不急。':'也可以直接点选答案。'}</div>
      <p>游戏不保存录音。语音识别由浏览器或输入法提供，部分设备需要联网。</p>
      <div class="tool-row">${SR?'<button class="btn jade" id="tryStart">'+icon('mic')+'开始试音</button>':''}<button class="btn paper" id="tryBack">返回</button></div>`,'info trial',()=>stopRec());
    function status(text){
      $('trialStatus').textContent=text;
      $('tryStart').innerHTML=listening?icon('pause')+'停止试音':icon('mic')+'再试一次';
    }
    if(SR)$('tryStart').onclick=()=>{
      if(listening){stopRec();status('试音已停止。');return}
      const el=$('trialStatus');
      recognize({current:()=>$('trialStatus')===el,status,
        started:()=>status('正在听，请说“床前明月光”。'),
        received:list=>{
          const right=list.some(t=>norm(t).includes(example));
          status(right?'听清了！床前明月光。可以开擂了。':list[0]?'听到「'+list[0].slice(0,17)+'」，再试一次吧。':'没听清，再试一次吧。');
        }});
    };
    $('tryBack').onclick=()=>closeSheet();
  }
  function startRec(){
    if(!M||M.phase!=='ask'||M.paused||$('sheet').open)return;
    if(!SR || !window.isSecureContext && location.protocol!=='file:'){writeAnswer();return}
    G.hush();
    if(M.reading)startClock();
    if(M.phase!=='ask')return;
    const m=M,q=M.qs[M.idx];
    recognize({
      current:()=>m===M&&M.phase==='ask'&&M.qs[M.idx]===q&&!M.paused,
      status:(text,warn)=>{if(listening)setMic('正在启动…');tip(text,warn)},
      started:()=>{
        setMic('正在听 · 点此结束');
        tip(q.type==='fhl'?`请说含「${q.char}」的诗句或选项序号。`:'读出诗句或选项序号，停顿后提交。');
      },
      received:list=>{
        for(const text of list){
          const choice=interpret(text,q,true);
          if(choice){answer(choice.k,true,false,choice.free);return}
        }
        tip(list[0]?'听到「'+list[0].slice(0,10)+'」，请再说一次完整答案。':'没听清，请再说一次。',true);
      }
    });
  }
  function interpret(text,q,byVoice){
    const idx=ordinal(text);
    if(idx>=0)return {k:idx};
    if(q.type==='fhl'){
      const spoken=Q.findVerse(text,q.char);
      if(spoken)return spoken.line===q.correct?{k:q.ans}:{k:-2,free:spoken};
      // An imprecise transcript must never turn a verse without the required character into a win.
      const wrong=q.options.findIndex(s=>norm(text)===s);
      return wrong>=0&&wrong!==q.ans?{k:wrong}:null;
    }
    const k=byVoice?matchOption(text,q.options):q.options.findIndex(s=>norm(text).replace(/^(?:我的答案是|我选择|我选|答案是)/,'')===s);
    return k>=0?{k}:null;
  }
  function writeAnswer(){
    if(!M||M.phase!=='ask'||M.paused||$('sheet').open)return;
    G.hush();stopRec();
    if(M.reading)startClock();
    if(M.phase!=='ask')return;
    const m=M,q=M.qs[M.idx];
    sheet(`<form id="writeForm">
      <h2 id="sheetTitle">${type(q)} <span id="writeTime">${$('tick').textContent}</span></h2>
      <label for="typed">${q.type==='fhl'?'说出或写下含「'+q.char+'」的诗句':attempt(q)}</label>
      <input id="typed" autofocus autocomplete="off" spellcheck="false" type="text" maxlength="100" enterkeyhint="done" placeholder="输入诗句或选项序号">
      <p id="writeTip" role="status">可点系统键盘上的麦克风听写。${q.type==='fhl'?'全卷 75 首都能用。':''}</p>
      <div class="tool-row"><button class="btn paper" id="writeCancel" type="button">返回点选</button><button class="btn jade" type="submit" id="writeSend">提交答案</button></div>
    </form>`,'info writing',()=>{window.scrollTo(0,0)});
    $('typed').focus();
    $('writeCancel').onclick=()=>closeSheet();
    $('writeForm').onsubmit=e=>{
      e.preventDefault();
      if(m!==M||M.phase!=='ask'||M.paused||M.qs[M.idx]!==q)return;
      const choice=interpret($('typed').value,q,false);
      if(!choice){
        $('writeTip').textContent=q.type==='fhl'?'本卷里没找到这句，请检查令字和原文。':'请写出完整选项，或输入 1 至 4。';
        $('typed').focus();return;
      }
      closeSheet();answer(choice.k,'written',false,choice.free);
    };
  }
  function norm(s) { return String(s || '').replace(/[^\u4e00-\u9fa5]/g, ''); }
  function lcsLen(a, b) {
    var m = a.length, n = b.length, dp = [], i, j;
    for (i = 0; i <= m; i++) { dp.push([]); for (j = 0; j <= n; j++) dp[i].push(0); }
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
    return dp[m][n];
  }
  function ordinal(text){
    const clean=String(text||'').replace(/[\s，。！？、.!?]/g,'');
    const idx=clean.match(/^(?:我选|选择|答案是|选|选项)?第?([一二三四两1234ABCDabcd])(?:个|项|个选项|号|句)?$/);
    if(idx){const x=idx[1].toUpperCase().replace('两','二');return '一二三四1234ABCD'.indexOf(x)%4}
    return -1;
  }
  function matchOption(text,opts){
    const idx=ordinal(text);if(idx>=0)return idx;
    const t=norm(text);
    if(t.length<3)return -1;
    const scores=opts.map((o,i)=>{
      const s=norm(o);
      return {i,v:t===s?1:t.includes(s) ? .99 : 2*lcsLen(t,s)/(t.length+s.length)};
    }).sort((a,b)=>b.v-a.v);
    return scores[0].v>=.72&&scores[0].v-(scores[1]?.v||0)>.09?scores[0].i:-1;
  }
  function bindVoice(){
    const btn=$('btnMic');setMic();
    if($('voiceWrite'))$('voiceWrite').onclick=writeAnswer;
    let pressedAt=0,startedHere=false,hold=0;
    const toggle=()=>{if(listening)stopRec(true);else startRec()};
    // A short touch starts recognition on release, while browser user activation is available.
    btn.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0||!SR)return;
      pressedAt=performance.now();startedHere=false;
      try{btn.setPointerCapture(e.pointerId)}catch(err){}
      const begin=()=>{if(btn.isConnected&&!M?.paused){startedHere=true;startRec()}};
      if(!listening){
        if(e.pointerType==='mouse')begin();
        else hold=setTimeout(begin,350);
      }
    };
    btn.onpointerup=e=>{
      if(!e.isPrimary||e.button!==0||!SR)return;
      clearTimeout(hold);
      if(!startedHere)toggle();
      else if(listening&&performance.now()-pressedAt>=500)stopRec(true);
      startedHere=false;
    };
    btn.onpointercancel=()=>{
      clearTimeout(hold);startedHere=false;
      if(!listening&&SR)tip('请再点一下说话，或改用听写。',true);
    };
    btn.onclick=e=>{
      if(!SR){writeAnswer();return}
      if(!window.PointerEvent||e.detail===0)toggle();
    };
    btn.oncontextmenu=e=>e.preventDefault();
    $('btnRepeat').onclick=readRound;
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&M&&M.phase!=='done')pause(false);
  });
  return {showLobby,open,stop,stage,type,report,resultOf,choosePool,fmt,
    voice:{available:!!SR,listen:recognize,cancel:stopRec},
    _debug:()=>M,_match:matchOption,_buildPool:buildPool,_genJie:Q.genJie,_genFHL:Q.genFHL,
    _voice:()=>({listening,recSeq,hasRec:!!rec}),_lastRead:G.spoken};
})();
