/* 诗会出题。每局共享同一套题，同屏两侧只变换选项顺序。 */
window.Quiz = (function () {
  'use strict';
  const POEMS=window.POEMS;
  const GSX=()=>window.GSX;
  function pkStore(){return GSX().store.pk;}
  const shuffle=list=>{
    for(let i=list.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [list[i],list[j]]=[list[j],list[i]];
    }
    return list;
  };
  function pickOne(a) {return a[Math.floor(Math.random()*a.length)]}
  var BOSSES = [
    {
      id: 'amo', name: '阿墨', role: '书铺小书童', stars: 1, sec: 15, rate: 0.55, tag: '新手',
      quote: '我、我在书铺练了半年，你可别小看我！', fhlQuote: '飞花令？我、我背得可熟了！',
      seal: '初登<br>擂台', sealName: '初登擂台',
      think: ['我、我想想……', '别催别催，快想出来了……'],
      okLines: ['这个我在书铺读过！', '嗯！就是这样！'], failLines: ['呜……怎么不对……', '这题我没背过……'],
      winLine: '嘿嘿，我、我赢啦？', loseLine: '呜……我回去再背十遍还不行吗！',
      failMood: 'sad', winMood: 'normal', loseMood: 'sad'
    },
    {
      id: 'liu', name: '柳掌柜', role: '灯谜摊主', stars: 2, sec: 13, rate: 0.72, tag: '爱打趣',
      quote: '猜谜我第一，背诗嘛…也还行！', fhlQuote: '最后一句，我可要出绝活了！',
      seal: '连对<br>如珠', sealName: '连对如珠',
      think: ['哎哟，让我盘算盘算……', '这题有点绕，容我想想'],
      okLines: ['难不倒我柳掌柜！', '嘿嘿，小菜一碟！'], failLines: ['哎哟，翻车翻车！', '这题超纲了超纲了！'],
      winLine: '哈哈，姜还是老的辣！', loseLine: '哎哟哟，老板认栽，这局算你的！',
      failMood: 'sweat', winMood: 'normal', loseMood: 'sweat'
    },
    {
      id: 'jin', name: '金不换', role: '对诗先生', stars: 3, sec: 11, rate: 0.86, tag: '嘴硬',
      quote: '哼，我这一句，你对得上吗？', fhlQuote: '嘿嘿，最后一句，我可不会让你！',
      seal: '对穿<br>如流', sealName: '对穿如流', feature: true,
      think: ['这题……容我想想', '嗯？有点东西……'],
      okLines: ['哼，这有何难！', '不过如此。'], failLines: ['噗——这题不算！', '失误失误，再来！'],
      winLine: '呵呵，回去再练十年吧！', loseLine: '噗——罢了罢了，我金不换今日甘拜下风！',
      failMood: 'sweat', winMood: 'normal', loseMood: 'shock'
    },
    {
      id: 'weng', name: '醉诗翁', role: '诗会擂主', stars: 4, sec: 9, rate: 0.95, tag: '深不可测',
      quote: '小友，老朽在此等候多时了。', fhlQuote: '呵呵，压轴一题，后生可要接稳了。',
      seal: '诗会<br>小擂主', sealName: '诗会小擂主',
      think: ['待老朽细品……', '妙哉，让老朽想想'],
      okLines: ['呵呵，信手拈来。', '此句老朽熟稔。'], failLines: ['唔……老朽一时想岔了。', '哎呀，老眼昏花喽。'],
      winLine: '呵呵，姜是老的辣，再练练再来。', loseLine: '哈哈，后生可畏，这擂主让与你罢！',
      failMood: 'normal', winMood: 'normal', loseMood: 'happy'
    }
  ];
  var RANKS = [
    { min: 0, name: '初入诗坛' }, { min: 60, name: '对句小能手' }, { min: 150, name: '擂台小高手' },
    { min: 300, name: '擂台小擂主' }, { min: 500, name: '诗会小状元' }
  ];
  var FHL_CHARS = ['花', '月', '春', '风', '山', '水', '江', '日', '雨', '天', '人', '白', '青', '红', '云', '绿', '草', '夜'];

  /* ---------- 题库：全部从课标 75 首派生，不新增篇目 ---------- */
  var PAIRS = [], CLAUSES = [];
  const lines=[];
  for(const p of POEMS){
    // 保留原句标点，不把句号后的下一句误当下联。
    const clauses=[], source=p.l.join(''), part=/([^，。？！、；：]+)([，。？！、；：]|$)/g;
    let hit;
    while((hit=part.exec(source))!==null)clauses.push({s:hit[1],punct:hit[2]});
    lines.push({poem:p,clauses});
    for(const {s} of clauses){
      if(s.length===5||s.length===7)CLAUSES.push({s,n:p.n,len:s.length});
    }
    for(let i=0;i<clauses.length-1;i++){
      const a=clauses[i],b=clauses[i+1];
      if((a.s.length===5||a.s.length===7)&&a.s.length===b.s.length&&/[，？]/.test(a.punct)){
        PAIRS.push({a:a.s,b:b.s,n:p.n,len:a.s.length,sep:a.punct});
        i++;
      }
    }
  }
  // 仅接受本卷中连续、完整且确实含令字的诗句。语音原文不持久化。
  function findVerse(text,letter){
    const value=String(text).replace(/[^\u3400-\u9fff]/g,'').replace(/^(?:我的答案是|我选择|我选|答案是)/,'');
    if(!letter||!value.includes(letter)||value.length<3||value.length>100)return null;
    for(const {poem,clauses} of lines){
      for(let i=0;i<clauses.length;i++){
        let joined='',part=null;
        for(let j=i;j<clauses.length;j++){
          const s=clauses[j].s;
          joined+=s;
          if(!value.startsWith(joined))break;
          if(!part&&s.includes(letter))part=s;
          if(joined===value&&part)return {poem,line:part};
        }
      }
    }
    return null;
  }

  /* ---------- 题池：默认只出「寻宝闯关」里通关过的诗，照顾小朋友的水平 ---------- */
  function learnedIds() {
    var done = GSX().store.done || {}, ids = [];
    POEMS.forEach(function (p) { if (done[p.n]) ids.push(p.n); });
    return ids;
  }
  function poolPairCount(set) { var c = 0; PAIRS.forEach(function (p) { if (set[p.n]) c++; }); return c; }
  function buildPool(mode) {
    var learned = learnedIds(), set = {}, ids = [], warm = [];
    if (mode === 'all') {
      POEMS.forEach(function (p) { set[p.n] = 1; ids.push(p.n); });
      return { mode: 'all', label: '全部 75 首', set: set, ids: ids, learned: learned, warm: warm, pairs: PAIRS.slice(), clauses: CLAUSES.slice() };
    }
    learned.forEach(function (n) { set[n] = 1; ids.push(n); });
    const first=[1,4,10,17,9,63];
    const warmup=first.concat(POEMS.map(p=>p.n).filter(n=>!first.includes(n)));
    var i = 0;
    while ((ids.length < 6 || poolPairCount(set) < 8) && i < warmup.length) {
      var p = POEMS[warmup[i++]-1];
      if (set[p.n]) continue;
      set[p.n] = 1; ids.push(p.n); warm.push(p.n);
    }
    ids.sort(function (a, b) { return a - b; });
    var label;
    if (!learned.length) label = '热身 ' + ids.length + ' 首';
    else if (warm.length) label = '学过的 ' + learned.length + ' 首 + 热身 ' + warm.length + ' 首';
    else label = '学过的 ' + ids.length + ' 首';
    return {
      mode: 'learned', label: label, set: set, ids: ids, learned: learned, warm: warm,
      pairs: PAIRS.filter(function (x) { return set[x.n]; }),
      clauses: CLAUSES.filter(function (x) { return set[x.n]; })
    };
  }
  function poolMode() { return pkStore().pool === 'all' ? 'all' : 'learned'; }
  /* 干扰项优先从题池里挑（学过的句子更眼熟），不够再从全部 75 首补 */
  function pickDistractors(len, poemN, exclude, count, poolSet) {
    exclude = exclude || [];
    var out = [], seen = {}, usedPoem = {};
    var order=shuffle(CLAUSES.slice());
    function take(onlyPool, distinctPoem) {
      for (var i = 0; i < order.length && out.length < count; i++) {
        var c = order[i];
        if (c.len !== len || c.n === poemN || seen[c.s] || exclude.indexOf(c.s) >= 0) continue;
        if (onlyPool && !poolSet[c.n]) continue;
        if (distinctPoem && usedPoem[c.n]) continue;
        seen[c.s] = 1; usedPoem[c.n] = 1; out.push(c.s);
      }
    }
    if (poolSet) { take(true, true); take(true, false); }
    take(false, true); take(false, false);
    return out;
  }
  function genJie(boss, allowReverse, used, usedPoems, pool){
    pool = pool || buildPool('all');
    const src=pool.pairs.length ? pool.pairs : PAIRS;
    const fresh=src.filter(p=>!used[p.a]&&!used[p.b]);
    const novel=fresh.filter(p=>!usedPoems[p.n]);
    const known=pool.mode==='learned'?novel.filter(p=>pool.learned.includes(p.n)):[];
    const pair=pickOne(known.length?known:novel.length?novel:fresh.length?fresh:src);
    used[pair.a] = used[pair.b] = 1; usedPoems[pair.n] = 1;
    /* 「学过的诗」题池里不出倒接题，固定「给上句选下句」，更贴合小朋友的背诵习惯 */
    var reverse = !!allowReverse && pool.mode === 'all' && Math.random() < 0.6;
    var correct = reverse ? pair.a : pair.b, prompt = reverse ? pair.b : pair.a;
    var ds = pickDistractors(pair.len, pair.n, [correct], 3, pool.set);
    var opts = shuffle([correct].concat(ds));
    return {
      type: 'jie', reverse: reverse, prompt: prompt, correct: correct, options: opts, ans: opts.indexOf(correct),
      poem: POEMS[pair.n - 1], poolMode: pool.mode, sep:pair.sep,
      report: reverse ? '<em>……</em>，' + prompt : prompt + '，<em>……</em>'
    };
  }
  function genFHL(pool, used) {
    pool = pool || buildPool('all'); used = used || {};
    /* 令字与正确答案都出自题池；题池小时自动放宽干扰项来源 */
    var byCh = {};
    pool.clauses.forEach(function (c) {
      FHL_CHARS.forEach(function (ch) { if (c.s.indexOf(ch) >= 0) { (byCh[ch] = byCh[ch] || []).push(c); } });
    });
    var tickets = [];
    FHL_CHARS.forEach(function (ch) { var arr = byCh[ch]; if (arr) for (var i = 0; i < arr.length; i++) tickets.push(ch); });
    var freshTickets=tickets.filter(function(ch){return byCh[ch].some(function(c){return !used[c.s]})});
    var ch = pickOne(freshTickets.length?freshTickets:tickets);
    var cands = byCh[ch].filter(function (c) { return !used[c.s]; });
    if (!cands.length) cands = byCh[ch];
    var cor = pickOne(cands);
    var ds = [], seen = {}, usedPoem = {};
    seen[cor.s] = 1;
    function take(list, distinctPoem, skipUsed) {
      for (var i = 0; i < list.length && ds.length < 3; i++) {
        var c = list[i];
        if (c.s.indexOf(ch) >= 0 || seen[c.s] || (skipUsed && used[c.s])) continue;
        if (distinctPoem && (c.n === cor.n || usedPoem[c.n])) continue;
        seen[c.s] = 1; usedPoem[c.n] = 1; ds.push(c.s);
      }
    }
    var poolWrong = pool.clauses.slice(); shuffle(poolWrong);
    var allWrong = CLAUSES.slice(); shuffle(allWrong);
    take(poolWrong, true, true); take(poolWrong, false, true); take(poolWrong, true, false); take(poolWrong, false, false);
    if (ds.length < 3) { take(allWrong, true, true); take(allWrong, false, true); take(allWrong, true, false); take(allWrong, false, false); }
    var opts = shuffle([cor.s].concat(ds));
    return {
      type: 'fhl', char: ch, correct: cor.s, options: opts, ans: opts.indexOf(cor.s),
      poem: POEMS[cor.n - 1], poolMode: pool.mode, report: '令字「<b>' + ch + '</b>」· 选诗句'
    };
  }
  function qSeconds(boss, idx, type) {
    var s = Math.max(6, boss.sec - Math.min(idx, 4));
    if (type === 'fhl') s += 2;
    if (idx >= 5) s = Math.max(5, boss.sec - 3);
    return s;
  }
  function rankOf(fame) {
    var cur = RANKS[0], next = null;
    for (var i = 0; i < RANKS.length; i++) {
      if (fame >= RANKS[i].min) cur = RANKS[i]; else { next = RANKS[i]; break; }
    }
    return { cur: cur, next: next };
  }
  function rankPct(fame) {
    var r = rankOf(fame);
    if (!r.next) return 100;
    return Math.max(0, Math.min(100, (fame - r.cur.min) / (r.next.min - r.cur.min) * 100));
  }
  function deck(boss,mode){
    const pool=buildPool(mode),used={},seen={};
    const qs=Array.from({length:4},(_,i)=>genJie(boss,boss.stars>=3&&i>1,used,seen,pool));
    qs.push(genFHL(pool,used));
    return {pool,qs,used};
  }
  function full(q){
    if(q.type==='fhl') return q.correct;
    const phrase=q.reverse?[q.correct,q.prompt]:[q.prompt,q.correct];
    return phrase.join(q.sep||'，');
  }
  return {BOSSES,shuffle,pickOne,buildPool,poolMode,genJie,genFHL,rankOf,rankPct,qSeconds,deck,full,findVerse};
})();
