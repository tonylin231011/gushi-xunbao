/* 飞花成卷。每个令字独立存三句。存档只记诗号与句号，不写入语音或键盘原文。 */
window.Flower=(function(){
 'use strict';
 const G=window.GSX, Q=window.Quiz, voice=window.PK.voice;
 const {$,icon,extra,art,sheet,closeSheet,save,sfx}=G;
 const preset='月花春山水风雨云';
 const suggest={月:[17,18,29],花:[10,20,64],春:[10,37,51],山:[9,22,43],水:[4,39,63],风:[6,26,75],雨:[10,46,53],云:[22,44,45]};
 const byId={},groups={},pool=[];
 for(const poem of POEMS){
   let no=0;
   poem.l.forEach((line,i)=>{
     for(const s of line.split(/[，。！？、；：]/)){
       if(s.length<3)continue;
       const v={id:100*poem.n+(no++),s,poem,opts:poem.b[i].split('|')};
       byId[v.id]=v;pool.push(v);
       for(const ch of new Set(s)){
         if(/^[\u3400-\u9fff]$/.test(ch))(groups[ch]||(groups[ch]=[])).push(v);
       }
     }
   });
 }
 const count=ch=>new Set((groups[ch]||[]).map(v=>v.poem.n)).size;
 const valid=Object.keys(groups).filter(c=>count(c)>=3);
 const letters=Array.from(preset).concat(valid.filter(ch=>!preset.includes(ch)).sort((a,b)=>count(b)-count(a)));
 function saved(ch){
   const seen=new Set();
   return (extra.folios[ch]||[]).map(id=>byId[id]).filter(v=>{
     if(!v||!v.s.includes(ch)||seen.has(v.poem.n))return false;
     seen.add(v.poem.n);return true;
   }).slice(0,3);
 }
 function archive(){
   const wins=letters.filter(ch=>saved(ch).length===3);
   if(!wins.length)return '';
   return `<div class="album-title"><h2>飞花诗笺</h2><small>${wins.length} 卷 · 点开可以保存图片</small></div>
     <div class="folio-shelf">${wins.map(ch=>`<button data-folio="${ch}" aria-label="打开${ch}字飞花诗笺"><span>${ch}</span>${saved(ch).map(v=>`<i>${art(v.poem.n)}</i>`).join('')}</button>`).join('')}</div>`;
 }
 let ch='月',chosen=[],hint=null,offset=0,recording=false;
 const used=n=>chosen.some(v=>v.poem.n===n);
 function cancel(){voice.cancel();recording=false}
 function open(letter){
   PK.stop();Tandem.stop();cancel();
   ch=letters.includes(letter)?letter:letters.includes(extra.letter)?extra.letter:'月';
   chosen=saved(ch);offset=0;
   G.show('flower');
   render();
 }
 function switchTo(c){
   cancel();G.hush();sfx('tap');ch=c;chosen=saved(c);offset=0;
   extra.letter=c;save();render();
 }
 function candidates(){
   const order=suggest[ch]||[], seen=new Set(),list=[];
   const all=groups[ch].filter(v=>!used(v.poem.n));
   for(const v of order.map(n=>all.find(v=>v.poem.n===n)).concat(all)){
     if(!v||seen.has(v.poem.n))continue;
     seen.add(v.poem.n);list.push(v);
   }
   if(!list.length)return list;
   const k=offset%list.length;
   return list.slice(k).concat(list.slice(0,k));
 }
 function puzzle(v){
   let key=v.opts[0],options=v.opts.slice();
   if(key===ch||!v.s.includes(key)){
     key=v.s.split('').reverse().find(c=>c!==ch)||v.s[0];
     const decoys=Array.from(new Set(v.opts.concat(Array.from('清明风月山水日夜花雪松江海')))).filter(s=>s!==key&&s!==ch);
     options=[key,...Q.shuffle(decoys).slice(0,3)];
   }
   const text=v.s.replace(key,'□').split('').map(c=>c==='□'?'<i>？</i>':c===ch?`<em>${ch}</em>`:c).join('');
   return {key,text,options:Q.shuffle(options)};
 }
 function source(p){return `${p.a}《${p.t}》`}
 function panel(v,i,filled,active,animate){
   const f=G.frame(v.poem.n);
   const scene=`<svg data-art="${v.poem.n}" viewBox="${f.x*100+2} ${f.y*100+2} 96 96" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><image href="${f.url}" width="300" height="${f.rows*100}" preserveAspectRatio="none"/></svg>`;
   const start=filled?'button':'div';
   return `<${start} class="wing ${filled?'filled':active?'current':'pending'} ${animate?'bloom':''}" ${filled?'data-open="'+v.id+'" aria-label="读'+v.poem.t+'全诗"':''}>
     <span class="wing-art">${scene}</span><span class="number">${'壹贰叁'[i]}</span>
     ${filled?`<span class="wing-copy"><b>${v.s.replace(ch,`<em>${ch}</em>`)}</b><small>${source(v.poem)}</small></span>`:
       active?`<span class="wing-now">${v.poem.t}</span>`:`<span class="wing-next">第${'一二三'[i]}句</span>`}
   </${start}>`;
 }
 function makeDock(v){
   if(!v)return `<div class="folio-finish"><div><h2>三诗成卷 <i class="seal">藏</i></h2>
       <p>已收进「我的画册」 · 点画可读全诗</p></div>
       <div><button class="btn paper" id="flyReset">重新选句</button>
       <button id="flySave" class="btn jade">${icon('save')}保存诗笺</button></div></div>`;
   hint=puzzle(v);
   return `<div class="petal-task"><div class="flower-cue"><div id="cueText">${hint.text}</div>
       <button id="newCue">${icon('replay')}换一句</button></div>
      <div class="flower-options">${hint.options.map((c,i)=>`<button class="petal" data-k="${i+1}">${c}</button>`).join('')}</div>
      <div class="express">
        ${voice.available?`<button id="sing" class="btn jade">${icon('mic')}吟一句</button>`:''}
        <button id="writeVerse" class="btn ${voice.available?'paper':'jade'}">${icon('brush')}${voice.available?'写一句':'键盘听写'}</button>
      </div></div>`;
 }
 function prompt(text){
   if($('flowerStatus'))$('flowerStatus').textContent=text;
 }
 function frameArt(){
   if(G.current()!=='flower')return;
   document.querySelectorAll('.wing-art svg').forEach(el=>{
     const n=Number(el.dataset.art),f=G.frame(n);
     const focus=({17:.24,18:.28,29:.66})[n]??.5;
     const crop=96*Math.max(0,1-el.clientWidth/Math.max(el.clientHeight,1));
     el.setAttribute('viewBox',[f.x*100+2+(focus-.5)*crop,f.y*100+2,96,96].join(' '));
   });
 }
 window.addEventListener('resize',frameArt);
 function render(animate=false){
   const n=chosen.length, full=n===3;
   const list=candidates(),v=full?null:list[0];
   const rack=Array.from(preset);
   if(!rack.includes(ch))rack[7]=ch;
   if(rack.indexOf(ch)>4){const i=rack.indexOf(ch);rack[i]=rack[4];rack[4]=ch}
   const wings=chosen.concat(list.slice(0,3-n));
   $('flower').innerHTML=`<div class="poetry-room frame">
    <header class="poetry-head">
     <div><h1>飞花成卷</h1><span class="fly-total">${n} / 3</span></div>
     <div id="orders" role="group" aria-label="选择令字">${rack.map(k=>`<button aria-label="令字${k}" data-letter="${k}" aria-pressed="${ch===k}" class="${saved(k).length===3?'collected':''}">${k}</button>`).join('')}<button id="moreOrders">自选${icon('down')}</button></div>
    </header>
    <p class="order-rule">从三首不同的诗里，各找一句带「<b>${ch}</b>」的诗。</p>
    <div id="triptych" class="${full?'complete':''}">${wings.map((a,i)=>panel(a,i,i<n,i===n,animate&&i===n-1)).join('')}</div>
    <div class="flower-dock">${makeDock(v)}</div>
    <p id="flowerStatus" role="status">${full?'换个令字，再收一卷。':animate?'已收「'+chosen[n-1].s+'」 · 再找一句吧。':'点字补全，也可以自己接一句。'}</p>
   </div>`;
   frameArt();
   document.querySelectorAll('#orders [data-letter]').forEach(el=>el.onclick=()=>switchTo(el.dataset.letter));
   $('moreOrders').onclick=()=>{cancel();choose()};
   document.querySelectorAll('[data-open]').forEach(el=>el.onclick=()=>{
     cancel();resetMic();
     Gallery.reader(byId[+el.dataset.open].poem,{forStudy:true,flower:true});
   });
   if(full){
     $('flyReset').onclick=()=>{
       sheet(`<h2 id="sheetTitle">重选「${ch}」字诗句？</h2><p>将从本机画册移除这一卷。其他令字与闯关进度会保留。</p><div class="tool-row"><button class="btn paper" id="keepPoems">保留原卷</button><button class="btn cinnabar" id="redoPoems">重新选句</button></div>`,'info');
       $('keepPoems').onclick=()=>closeSheet();
       $('redoPoems').onclick=()=>{delete extra.folios[ch];closeSheet();switchTo(ch)};
     };
     $('flySave').onclick=()=>poster(ch,chosen);return;
   }
   $('newCue').onclick=()=>{cancel();offset++;sfx('tap');render()};
   document.querySelectorAll('.flower-options .petal').forEach(b=>b.onclick=()=>{
     cancel();resetMic();
     if(b.textContent!==hint.key){b.disabled=true;sfx('bad');prompt('再想一想，提示来自'+source(v.poem)+'。');return}
     collect(v);
   });
   $('writeVerse').onclick=()=>{cancel();resetMic();write()};
   if($('sing'))$('sing').onclick=sing;
 }
 function collect(v){
   if(chosen.length>=3||used(v.poem.n)||!v.s.includes(ch))return;
   cancel();chosen.push(v);offset=0;
   extra.letter=ch;extra.folios[ch]=chosen.map(x=>x.id);
   save();sfx(chosen.length===3?'win':'ok');render(true);
 }
 function parse(list){
   let repeat=false;
   for(const text of list){
     const got=Q.findVerse(text,ch);
     if(!got)continue;
     if(used(got.poem.n)){repeat=true;continue}
     const found=pool.find(x=>x.poem.n===got.poem.n&&x.s===got.line);
     if(found)return {v:found};
   }
   return {message:repeat?'这首诗已入卷，再换一首吧。':`请试试 75 首诗里带「${ch}」的完整诗句。`};
 }
 function resetMic(){
   if($('sing')){$('sing').innerHTML=icon('mic')+'吟一句';$('sing').setAttribute('aria-pressed','false')}
 }
 function sing(){
   if(recording){cancel();resetMic();prompt('已停止。可以再试一次。');return}
   const el=$('sing');
   recording=true;el.innerHTML=icon('pause')+'停止';el.setAttribute('aria-pressed','true');
   voice.listen({
     current:()=>$('sing')===el,
     status:(s,error)=>{if(error){recording=false;resetMic()}prompt(s)},
     started:()=>prompt('正在听，请说出含「'+ch+'」的完整诗句。'),
     received:items=>{
       recording=false;resetMic();const r=parse(items);
       if(r.v)collect(r.v);else prompt(r.message);
     }
   });
 }
 function write(){
   sheet(`<form id="sendVerse"><h2 id="sheetTitle">飞花令 · ${ch}</h2>
    <label for="typed">自选一句含「${ch}」的诗句</label>
    <input type="text" id="typed" autocomplete="off" maxlength="80" autofocus spellcheck="false" enterkeyhint="done" placeholder="写下诗句，或用键盘听写">
    <p id="answerNote" role="status">选自本卷 75 首，每首诗限用一次。</p>
    <div class="tool-row"><button class="btn paper" type="button" id="dropVerse">返回</button><button class="btn jade" type="submit">收入画卷</button></div></form>`,'info writing',()=>window.scrollTo(0,0));
   $('typed').focus();
   $('dropVerse').onclick=()=>closeSheet();
   $('sendVerse').onsubmit=e=>{
     e.preventDefault();
     const r=parse([$('typed').value]);
     if(!r.v){$('answerNote').textContent=r.message;return}
     closeSheet();collect(r.v);
   };
 }
 function choose(){
   resetMic();
   sheet(`<h2 id="sheetTitle">自选令字</h2><p>每个字都能在至少三首诗里找到。小圆点表示已经成卷。</p>
    <input type="search" id="findOrder" placeholder="输入一个汉字查找" aria-label="查找令字" autocomplete="off">
    <div id="orderList"></div>`,'info select-order');
   function picker(){
     const q=$('findOrder').value.trim();
     const m=q?letters.filter(x=>q.includes(x)):letters;
     $('orderList').innerHTML=m.length?m.map(x=>`<button data-choice="${x}" class="${saved(x).length===3?'collected':''}">${x}</button>`).join(''):'这个字在本卷里不足三首，换一个试试。';
     $('orderList').querySelectorAll('button').forEach(b=>b.onclick=()=>{closeSheet();switchTo(b.dataset.choice)});
   }
   $('findOrder').oninput=picker;picker();
 }
 document.addEventListener('visibilitychange',()=>{
   if(document.hidden&&recording){cancel();resetMic();prompt('语音已停止，点一下可再试。')}
 });

 async function poster(letter,verses){
   const button=$('flySave');button.disabled=true;button.textContent='装裱中…';
   try{
     const images=await Promise.all(verses.map(v=>G.loadImg(new Image(),G.frame(v.poem.n).url)));
     if(document.fonts&&document.fonts.ready)await document.fonts.ready;
     if(!document.body.contains(button))return;
     const canvas=document.createElement('canvas'),w=canvas.width=1080,h=canvas.height=1560,c=canvas.getContext('2d');
     const ink='#153e37',gold='#af8647',cinnabar='#aa3824',paper='#fcf6e7';
     function text(s,x,y,sz,f='Kai',tone=ink,max=920){
       c.fillStyle=tone;c.font=sz+'px '+f+',Kai,"STKaiti","KaiTi",serif';c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,y,max);
     }
     function box(x,y,a,b,color=gold){c.strokeStyle=color;c.lineWidth=2;c.strokeRect(x,y,a,b)}
     function stroke(x1,y1,x2,y2){c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.lineWidth=2;c.strokeStyle='#ccb281';c.stroke()}
     const bg=c.createLinearGradient(0,0,w,h);
     bg.addColorStop(0,'#fbefd4');bg.addColorStop(.54,paper);bg.addColorStop(1,'#e6ecda');
     c.fillStyle=bg;c.fillRect(0,0,w,h);
     box(25,25,w-50,h-50);box(33,33,w-66,h-66,'#ceb78b');
     c.fillStyle=cinnabar;c.beginPath();c.arc(129,121,55,0,2*Math.PI);c.fill();
     text(letter,129,120,73,'Kai',paper);
     text('飞 花 成 卷',421,122,77,'Brush');
     text('一 字 · 三 诗',871,124,34,'Kai','#806039');
     stroke(73,202,1007,202);
     verses.forEach((v,i)=>{
       const f=G.frame(v.poem.n),img=images[i],unit=img.naturalWidth/3;
       const flip=i===1,y=238+i*407,x=flip?588:77,tx=flip?320:760;
       const sw=unit*.967,sh=sw*338/415;
       c.imageSmoothingQuality='high';
       c.drawImage(img,(f.x+.016)*unit,(f.y+.016)*unit+(sw-sh)*([17,18,29].includes(v.poem.n)?.03:.4),sw,sh,x,y+8,415,338);
       box(x-7,y+1,429,352);
       text('壹贰叁'[i],tx,y+64,41,'Kai',gold);
       stroke(tx-98,y+64,tx-43,y+64);stroke(tx+43,y+64,tx+98,y+64);
       const step=Math.min(76,461/v.s.length);
       Array.from(v.s).forEach((z,j)=>text(z,tx+step*(j-(v.s.length-1)/2),y+168,step*.99,'Kai',z===letter?cinnabar:ink));
       text(v.poem.a+' · '+v.poem.t,tx,y+260,34,'Kai','#705839',459);
       if(i<2)stroke(75,y+382,1005,y+382);
     });
     stroke(75,1447,1005,1447);
     text('古诗寻宝',186,1490,43,'Brush');
     text('一诗一画   ·   飞花笺',811,1489,32,'Kai','#705839');
     const url=canvas.toDataURL('image/png');
     sheet(`<h2 id="sheetTitle">飞花诗笺 · ${letter}</h2><img class="poster-preview" alt="含${letter}字的三首诗画" src="${url}">
      <p>也可以长按图片保存到相册。</p>
      <div class="read-actions"><button class="btn paper" id="closePoster">返回画卷</button>
       <a class="btn jade" id="folioDownload" download="古诗寻宝-${letter}字飞花笺.png" href="${url}">${icon('save')}下载图片</a></div>`,'poster');
     $('closePoster').onclick=()=>closeSheet();
   }catch(e){if(document.body.contains(button))G.toast('诗画暂未载入，等图片出现后再试。')}
   finally{button.disabled=false;button.innerHTML=icon('save')+'保存诗笺'}
 }
 return {open,archive,cancel};
})();
