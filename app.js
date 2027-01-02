// 学習アプリの画面と動き。科目の名前や文は、data/base.js の DATA.sub と、data/ の中身から出す。ここには、科目だけの文を書かない。
// 今の画面（home など）は、住所ではなく履歴の中（history.state.h）に覚える。画面を切りかえても、住所は変えない（ポーカーなどと同じ。変えると、iPhone の Safari が別の住所と見て、タブのアイコンを親ページの H に戻す）。学習記録は localStorage の DATA.sub.key に入れる。
'use strict';
(() => {
const SUB = DATA.sub, KEY = SUB.key, APP = KEY, NAME = SUB.name, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], V = $('#v');
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), bold = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'), { n: n3, jt } = MK;
/* 解説の条文番号（「法72条の25①」など）を、e-Gov法令検索のその条・項・号へのリンクにする。法令の名前と番号は base.js の laws。ない科目では何もしない。問題文と選択肢には使わない（答えの前に見えるため） */
const LAWS = SUB.laws || {}, KAN = '一二三四五六七八九十', kan = t => { const [a, b] = t.includes('十') ? t.split('十') : [null, t]; return (a == null ? 0 : (a ? KAN.indexOf(a) + 1 : 1) * 10) + (b ? KAN.indexOf(b) + 1 : 0); };
const TOK = `\\d+条(?:の\\d+(?![\\d年月日つ人回円％%]))*(?:[〜・]?(?:[①-⑳]|[${KAN}]+(?!\\p{sc=Han})|[イロハニホヘト](?![ァ-ヶー])(?:\\(\\d+\\))*))*(?:ただし書|かっこ書|なお書|後段|各号)?`;
let REF = /(?!)/gu; try{ if(SUB.laws) REF = new RegExp(`(?<![\\p{sc=Han} ])(?:(${Object.keys(LAWS).sort((a, b) => b.length - a.length).join('|')})(附則)?|(附則))(${TOK}(?:(?:[、・〜]|から)${TOK})*)`, 'gu'); }catch(e){}   // 前の文字を見る書き方が使えない古い iPhone（iOS 16.3 以前）では、リンクを付けずに動かす
const ref = h => h.replace(REF, (_, law, sp, own, body) => { let first = (law || '') + (sp || own || ''); const url = LAWS[law || '法']; if(!url) return _;
  return body.replace(new RegExp(TOK, 'gu'), t => { const n = t.match(/\d+条(?:の\d+(?![\d年月日つ人回円％%]))*/)[0].replace('条', '').replace(/の/g, '_'), x = t.match(new RegExp(`^[^①-⑳${KAN}]*([①-⑳])?([${KAN}]+)?`)), at = (sp || own ? url.split('/')[0] + '-Sp' : 'Mp') + '-At_' + n + (x[1] || x[2] ? '-Pr_' + (x[1] ? x[1].charCodeAt(0) - 0x245f : 1) : '') + (x[2] ? '-It_' + kan(x[2]) : '');
    const a = `<a href="https://laws.e-gov.go.jp/law/${url}#${at}" target="_blank" rel="noopener">${first}${t}</a>`; first = ''; return a; }); });
const rf = h => Doc.link(ref(h), DATA.docs);   // 条文番号と、通達・通知の番号（doc.js）をリンクにする
const rich = s => rf(bold(s));
const by = (a, id) => a.find(x => x.id === id), num = (x, lo, hi) => typeof x === 'number' && isFinite(x) ? Math.min(hi, Math.max(lo, x)) : lo;
const dayNo = t => { const d = new Date(t); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }, today = () => dayNo(Date.now());
const shuffle = a => { a = [...a]; for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/* ---------- 中身 ---------- kind: k 暗記カード・q 一問一答・j 仕訳・c 計算。中身がある学び方（KS）だけを、画面に出す */
const KIND = { k: '暗記カード', q: '一問一答', j: '仕訳', c: '計算' }, DOES = { k: '空欄を思い出す', q: '選んで答える', j: '科目と金額を入れる', c: '段階ごとに答えを出す' }, plain = t => t.replace(/\*\*/g, '');
const READY = DATA.fields.filter(f => DATA.f[f.id]), UNITS = READY.flatMap(f => Object.keys(KIND).flatMap(k => (DATA.f[f.id][k] || []).map(x => ({ ...x, t: x.t || plain(x.q), kind: k, field: f.id })))), SETS = READY.flatMap(f => MK.sogo(DATA.f[f.id]).map(x => ({ ...x, field: f.id }))), PAST = DATA.past.flatMap(y => y.q.map(x => ({ ...x, y: y.id, name: y.name, src: y.src, own: !!y.own }))), KAKO = DATA.past.filter(y => !y.own), MOCK = DATA.past.filter(y => y.own), ALLS = [...SETS, ...PAST], AIU = [...'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほ'];
const KS = Object.keys(KIND).filter(k => UNITS.some(x => x.kind === k)), names = (l, s) => l.map(k => KIND[k]).join(s), isW = x => x[1] === null, LONG = [KAKO.length && '過去問', (SETS.length || MOCK.length) && '総合問題'].filter(Boolean), LAST = LONG.join('・') || '苦手な問題', REDO = `もう一度解く${[...LONG].reverse().join('・')}`, fname = id => by(DATA.fields, id).name, unitsOf = (f, k) => UNITS.filter(x => (!f || x.field === f) && (!k || x.kind === k));

/* ---------- 重要度 ---------- 論点（要点の見出し）ごとに、過去問で出た回数から A・B・C を付け、その論点の問題に同じ重要度を付ける。回数と、問題がどの論点かは、data/rank.js。ない科目（作りかけなど）では、絞り込みを出さない */
const RK = DATA.rank, LV = ['A', 'B', 'C'], OF = {}; if(RK) for(const [f, l] of Object.entries(RK.f)) l.forEach((x, i) => x[1].split(' ').forEach(id => { if(id) OF[id] = [f, i]; }));
const times = r => r[0] ? r[0].split(' ').length : 0, rankP = (f, i) => { const r = RK.f[f][i], n = times(r); return n >= RK.a ? 'A' : n >= RK.b || r[2] ? 'B' : 'C'; }, TOP = p => (RK.s && RK.s[p.id] ? RK.s[p.id].split(' ').map(t => { const m = t.match(/^(\D+)(\d+)$/); return [m[1], m[2] - 1]; }) : p.f.map(x => OF[x[3]]).filter(Boolean)).map(t => rankP(...t)).sort()[0], SR = RK ? Object.fromEntries(SETS.map(p => [p.id, TOP(p)])) : {}, rank = x => SR[x.id] || rankP(...OF[x.id]);   // TOP：総合問題は、中心になる論点（計算は rank.js の s、文で書くものは小問のカードの論点）の、いちばん高い重要度
const inR = a => RK && S.range !== 'ABC' ? a.filter(x => S.range.includes(rank(x))) : a, unitsR = (f, k) => inR(unitsOf(f, k)), setsR = f => inR(SETS.filter(x => x.field === f)), lvs = (r = S.range) => '重要度' + [...r].join('・'), some = () => S.range === 'ABC' ? '' : `（${[...S.range].join('・')}）`;
const rankLine = (f, i) => { const r = RK && RK.f[f][i]; return r ? `<p class="m rk">重要度${rankP(f, i)}　過去${SUB.rounds}回中 ${times(r)}回${times(r) < RK.b && r[2] ? '（ほかの論点の前提になる基本）' : ''}</p>` : ''; };
const rangeNote = () => some() && `<p class="m rn">${lvs()}だけを出しています。</p>`;   // ホームで絞り込んでいることを、一覧と復習の画面で知らせる
const rangeBox = () => RK ? `<div id="range" role="group" aria-label="重要度で絞り込む"><b>重要度</b>${LV.map(v => { const y = S.range.includes(v); return `<button class="pill${y ? ' on' : ''}" data-act="range:${v}" aria-pressed="${y}">${y ? CK : ''}${v}</button>`; }).join('')}<p class="m" role="status"></p></div>` : '', none = '<div class="card"><p class="m">選んだ重要度に当てはまるものはありません。ホームで、ほかの重要度も選んでください。</p></div>';

/* ---------- 学習記録 ----------
   items[id] = { c:回数, k:正解数, l:最後の結果(0 もう一度・0.5 難しい・1 正解か簡単), d:最後に解いた日, ほかは srs.js（次に出す日など） }（1問ずつの問題）
   sets[id]: 総合問題・過去問 { v:入力した答え, f:採点したか, s・d:前回の点と日, w:書けなかった理由 { 欄の番号: a・b・c }, b:「構成だけ」を選んでいるか, z:「構成だけ」の記録（v・f・s・d・w） }   read[分野]: 要点を開いた日
   days[日] = { c:解いた数, k:正解数, m:新しく定着した数, p:採点した総合問題 }   clk:総合問題・過去問の時計 { id, end:終わる時刻, left:止めたときの残り(ミリ秒) }   go:「始める」を押した日 { 問題の id: 日 }
   look:外観モード   time:時間制限   pin:自分で選んだ分野   range:絞り込む重要度（'ABC' の中の文字）   full:暗記カードを全部隠すか   exam:自分で選んだ試験日（空なら自動。exam.js）   fit:復習の日を合わせてある試験日   intro:「はじめに」{ d:終えた章, s:始めたか, off:案内を出さないか, w:スワイプしたことがあるか } */
const blank = () => ({ app: APP, v: 1, look: 'auto', exam: '', fit: '', pin: '', range: 'ABC', time: Object.fromEntries(KS.map(k => [k, '0'])), full: false, clk: null, go: {}, items: {}, sets: {}, read: {}, rd: {}, days: {}, intro: { d: [], s: false, off: false, w: false } });
function clean(o){                                       // 読み込んだ記録から、決まった形のものだけを取り出す
  if(!o || typeof o !== 'object' || o.app !== APP || o.v !== 1) return null;
  const d = blank(), ID = /^[a-z0-9]{1,16}$/, obj = x => x && typeof x === 'object' ? x : {}, each = (src, f) => Object.entries(obj(src)).forEach(([k, x]) => { if(ID.test(k)) f(k, x); });
  if(['auto', 'a', 'b'].includes(o.look)) d.look = o.look;
  if(typeof o.exam === 'string' && /^(20\d\d-\d\d-\d\d)?$/.test(o.exam) && (o.exam !== SUB.oldExam || today() > dayNo(Date.UTC(2027, 7, 10)))) d.exam = o.exam;
  d.full = o.full === true;
  if(typeof o.fit === 'string' && o.fit.length < 11) d.fit = o.fit;
  if(typeof o.pin === 'string' && (!o.pin || ID.test(o.pin))) d.pin = o.pin;
  if(RK && typeof o.range === 'string' && /^(?=.)A?B?C?$/.test(o.range)) d.range = o.range;
  for(const k in d.time) if(o.time && timeOk(k, o.time[k])) d.time[k] = o.time[k];
  const c = obj(o.clk); if(typeof c.id === 'string' && ID.test(c.id)) d.clk = { id: c.id, end: num(c.end, 0, 1e14), left: num(c.left, 0, 72e5) };
  each(o.items, (k, x) => { x = obj(x); d.items[k] = SRS.clean(x); });
  each(o.go, (k, x) => { if(typeof x === 'number') d.go[k] = x; });
  const set1 = x => { x = obj(x); const y = { v: Array.isArray(x.v) ? x.v.slice(0, 100).map(t => typeof t === 'string' ? t.slice(0, 20) : '') : [], f: x.f === true }, w = Object.entries(obj(x.w)).filter(([i, v]) => /^\d\d?$/.test(i) && ['a', 'b', 'c'].includes(v)); if(w.length) y.w = Object.fromEntries(w); if(Array.isArray(x.a) && x.a.some(Boolean)) y.a = x.a.slice(0, 100).map(t => typeof t === 'string' ? t.slice(0, 20000) : ''); if(Array.isArray(x.x) && x.x.some(Boolean)) y.x = x.x.slice(0, 100).map(t => typeof t === 'string' ? t.slice(0, 200) : ''); if(typeof x.memo === 'string' && x.memo) y.memo = x.memo.slice(0, 5000); if(typeof x.s === 'number'){ y.s = num(x.s, 0, 100); y.d = num(x.d, 0, 1e6); } else y.f = false; return y; };
  each(o.sets, (k, x) => { const y = d.sets[k] = set1(x); if(obj(x).b === true) y.b = true; if(obj(x).z) y.z = set1(x.z); });
  each(o.read, (k, x) => { d.read[k] = num(x, 0, 1e6); }); each(o.rd, (k, x) => { if(Array.isArray(x)) d.rd[k] = [num(x[0], 0, 99), ...x.slice(1, 99).filter(t => /^\d\d?-\d$/.test(t))]; });   // rd：要点を、何項目まで読み終えたかと、間違えた問題
  Object.entries(obj(o.days)).forEach(([k, x]) => { x = obj(x); if(/^\d{1,6}$/.test(k)) d.days[k] = { c: num(x.c, 0, 1e6), k: num(x.k, 0, 1e6), m: num(x.m, 0, 1e6), p: num(x.p, 0, 1e6), n: num(x.n, 0, 1e6), r: num(x.r, 0, 1e6), g: num(x.g, 0, 1e6), v: num(x.v, 0, 1e6) }; });
  const i = obj(o.intro); if(Array.isArray(i.d)) d.intro.d = DATA.intro.map((_, n) => n).filter(n => i.d.includes(n)); for(const k of ['s', 'off', 'w']) d.intro[k] = i[k] === true;
  return d;
}
let S = blank(), saveOk = true, seen = '';
const get = k => { try{ return localStorage.getItem(k); }catch(e){ return null; } }, put = (k, v) => { try{ v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); return true; }catch(e){ return false; } }, parse = t => { try{ return JSON.parse(t); }catch(e){ return null; } };
function load(){                                         // 読めない記録は、消さずに（KEY）Broken へ移す
  const t = get(KEY), d = t == null ? null : clean(parse(t)); if(t != null && !d) put(KEY + 'Broken', t);
  S = d || blank(); if(S.clk && S.clk.end && Date.now() - S.clk.end > 432e5) S.clk = null;   // 時間切れから半日たった時計は、もう使わない
}
function save(){ seen = today() + JSON.stringify(S); saveOk = put(KEY, JSON.stringify(S)); $('#err').hidden = saveOk; }

/* ---------- 復習 ---------- 間隔の決め方は srs.js（Anki と同じ方式。学習アプリで同じ） */
const left = () => EXAM.pick(S.exam, today()).left, getI = id => S.items[id]; SRS.set({ today, left });
// 試験日が変わったら、試験の後になっている復習を、試験の前の確認の日に合わせる
function fitExam(){ const e = EXAM.pick(S.exam, today()).date; if(S.fit === e) return; S.fit = e; Object.entries(S.items).forEach(([id, o]) => SRS.fit(id, o)); save(); }
// 「今日の目安」（pace.js）で使う数。o:解く前の記録  v:足すなら1、取り消すなら-1
const tally = (d, o, g, t, v) => { if(!o) d.n = (d.n || 0) + v; else if(o.due <= t){ d.r = (d.r || 0) + v; if(g > 0) d.g = (d.g || 0) + v; if(o.st === 1) d.v = (d.v || 0) + v; } };
const dayOf = t => S.days[t] || (S.days[t] = { c: 0, k: 0, m: 0, p: 0, n: 0, r: 0, g: 0, v: 0 });   // c:解いた・k:正解・m:定着・p:過去問など・n:新しく解いた・r:日が来た復習・g:そのうち正解・v:復習のうち、その日の1回目
const stage = SRS.stage, gain = l => [3, 2, 1].map(i => l.filter(x => stage(S.items[x.id]) >= i).length).concat(l.length);   // [定着, 復習中以上, 正解以上, 全部]
// 記録する。学習中の問題の、同じ日の2回目から（same）は、次に出す時刻だけを決め直し、解いた数と正答率には入れない
function mark(id, g){
  const o = S.items[id], t = today(), same = !!o && o.st !== 1 && o.d === t, ok = g > 0 ? 1 : 0, d = dayOf(t);
  const x = S.items[id] = { c: (o ? o.c : 0) + (same ? 0 : 1), k: (o ? o.k : 0) + (same ? 0 : ok), l: Math.min(g, 1), d: t, ...SRS.next(o, g, id) }, m = +(stage(o) < 3 && stage(x) > 2);
  if(!same){ d.c++; d.k += ok; tally(d, o, g, t, 1); } d.m += m; save(); return { same, m };
}
const seenU = l => l.filter(x => S.items[x.id]), dueAll = () => seenU(UNITS).filter(x => S.items[x.id].due <= today()), due = () => inR(dueAll()), SEP = !!SUB.sep && KS.includes('c') && KS.length > 1, near = (a, c) => a.filter(x => !SEP || (x.kind === 'c') === c), waiting = () => seenU(inR(UNITS)).filter(x => S.items[x.id].due > today()), missed = () => seenU(inR(UNITS)).filter(x => { const o = S.items[x.id]; return o.k < o.c && stage(o) < 3; });
const later = a => a.filter(x => (S.items[x.id] || {}).d !== today());
// 総合問題の「答え」に付ける単位。欄の名前に、いつもと違う単位がある問題では、単位のない金額の欄があれば「金額は円」、なければ何も付けない
const unitOf = p => { const l = p.f.filter(x => typeof x[1] === 'number').map(x => (x[0].match(/（(百万円|千円|万円|億円|円|％|か月|年|人|株|個|ドル)）/) || [])[1] || (/数|期限/.test(x[0]) ? '数' : '')); return l.every(u => !u || u === '数' || u === SUB.unit) ? `（${SUB.unit}）` : l.every(Boolean) ? '' : `（金額は${SUB.unit}）`; };
/* 文だけで答える問題（理論）は、「構成だけ」の練習も選べる。記録は、答案を書いたときとは別（z）。1回分を通して計っている間は、「答案を書く」だけにする */
const onlyW = p => p.f.every(isW), headsOf = p => { const l = p.qs || !onlyW(p) ? [] : [...new Set(p.f.map(x => (x[0].match(/^(問[1-9]|[⑴-⑼])/) || [])[0]).filter(Boolean))]; return l.length > 1 ? l : []; }, runY = p => !!p.y && !!S.clk && S.clk.id === 'y' + p.y, isB = p => !!(S.sets[p.id] || {}).b && onlyW(p) && !runY(p), sheetOf = p => { const o = S.sets[p.id] || { v: [] }; return isB(p) ? o.z || { v: [] } : o; };
const goKey = p => p.id + (isB(p) ? 'b' : ''), pMins = p => isB(p) ? Math.min(10, Math.max(3, Math.round(p.mins / 5))) : p.mins;   // 構成だけの時間は、目安の5分の1（3〜10分）
/* 書けなかった理由。「覚えていなかった」のものに、覚え直すカードを1枚ずつ出す。どのカードかは、答えの欄の4つ目に書いてある（'-' はカードなし）。暗記カードがない科目では出さない */
const WHY = { a: '覚えていなかった', b: '気付かなかった', c: '時間不足' }, WHYS = KS.includes('k'), cardFor = (p, i) => by(UNITS, (p.f[i] || [])[3]);
const lackOf = (p, l = [S.sets[p.id], (S.sets[p.id] || {}).z]) => [...new Set(l.filter(o => o && o.s != null).flatMap(o => Object.entries(o.w || {}).filter(x => x[1] === 'a').map(([i]) => cardFor(p, i)).filter(c => { const r = c && S.items[c.id]; return c && !(r && r.l && r.d > o.d); })))];   // 次の日からあとに言えたカードは外す
const lackAll = () => WHYS ? inR([...new Set(ALLS.flatMap(p => lackOf(p)))]) : [], lackBtn = (l, sub) => l.length ? btn('lack', `書けなかった項目のカード<small>「覚えていなかった」を選んだもの　${l.length}枚</small>`, sub) : '';
function whyBox(p, o){
  const l = WHYS && o.f ? p.f.flatMap((x, i) => isW(x) && ['0', '.5'].includes(o.v[i]) ? [i] : []) : [], w = o.w || {}, v = Object.values(w), c = lackOf(p, [o]), no = Object.entries(w).some(([i, x]) => x === 'a' && !cardFor(p, i)); if(!l.length) return '';
  return `<h2>書けなかった理由</h2><div class="card"><p class="m">選ぶと、次に何をするとよいかを出します。</p>${l.map(i => `<div class="gr"><p>${esc(p.f[i][0])}</p>${seg('理由', Object.entries(WHY).map(([k, t]) => [`why:${i},${k}`, t, w[i] === k]))}</div>`).join('')}</div>`
    + (v.length ? `<div class="card" id="wh"><h3>次にすること</h3><ul>${v.includes('a') ? `<li>覚えていなかったものは、${c.length ? '下のカードで覚え直します。' + (no ? 'カードがないものは、要点で確かめます。' : '') : '要点で確かめます。'}</li>` : ''}${v.includes('b') ? '<li>気付かなかったものは、問題文に戻り、手がかりになる言葉に線を引きます。</li>' : ''}${v.includes('c') ? '<li>時間が足りなかったものは、先に使う決まりと結論だけを、全部の問に書いてから、文にします。</li>' : ''}</ul>${lackBtn(c)}</div>` : ''); }
// 間違えた所を、分野の計算に戻って練習するための入口。過去問と予想問題は、問題の u に書いた分野。総合問題は、その分野
const drillBox = p => { const l = KS.includes('c') && p.f.some(x => typeof x[1] === 'number') ? (p.u || (p.field ? [p.field] : [])).filter(f => unitsOf(f, 'c').length) : []; return l.length ? `<h2>計算を練習し直す</h2>${list(l.map(f => link('units/c/' + f, fname(f), '数値を変えて、1つずつ練習します')))}` : ''; };
// 得点の目安。問ごとの配点は公表されているが、1つずつの答えの配点は公表されていないので、できた割合を、問ごとの配点に直す。別の時期に解いたものが混ざらないように、3日以内に採点したときだけ出す
function ptsBox(y){
  const o = y.q.map(p => S.sets[p.id]), d = o.filter(x => x && x.f).map(x => x.d), near = !d.length || Math.max(...d) - Math.min(...d) <= 3, v = y.q.map((p, i) => o[i] && o[i].f ? Math.round(p.pts * o[i].s / p.f.length) : null), all = near && v.every(x => x != null);
  return `<div class="card" id="pt"><h3>得点の目安</h3>${y.q.map((p, i) => `<p>${esc(p.n)}　${v[i] == null ? 'まだ採点していません' : near ? `${v[i]}／${p.pts}点` : '採点した日が離れています'}</p>`).join('')}${all ? `<p class="res">合計　${v.reduce((a, b) => a + b, 0)}点</p>` : ''}<p class="m">できた数の割合を、問ごとの配点に直したものです。1つずつの答えの配点は公表されていないので、どの答えも同じ重さで数えています。実際の採点とは違います。すべての問を3日以内に採点したときに、合計を出します。合格の基準は、どの科目も満点の60％です（<a href="https://www.nta.go.jp/taxes/zeirishi/zeirishishiken/gaiyo/gaiyou.htm" target="_blank" rel="noopener">国税庁 税理士試験の概要</a>）。</p></div>`; }
const redoSets = (all) => (all ? ALLS : [...inR(SETS), ...PAST]).filter(p => { const o = S.sets[p.id]; return o && o.s != null && o.d + gapOf(p, o) <= today(); });

/* ---------- 時間制限 ---------- '0' なし・'1.5' ゆっくり・'1' 標準・'.7' 速い・'30s' のように指定した秒数 */
const SPEED = [['0', 'なし'], ['1.5', 'ゆっくり'], ['1', '標準'], ['.7', '速い']], TIME = { k: ['暗記カード', 10, 10, 1800, 120], q: ['一問一答', 5, 5, 600, 30], j: ['仕訳', 10, 10, 1800, 90], c: ['計算', 30, 30, 3600, 300] };   // 名前、1回で変わる秒数、最短、最長、「指定」を初めて選んだとき
const timeOk = (k, v) => typeof v === 'string' && (SPEED.some(x => x[0] === v) || /^\d{1,4}s$/.test(v) && parseInt(v) >= TIME[k][2] && parseInt(v) <= TIME[k][3]);
const unit = s => (s >= 60 ? Math.floor(s / 60) + '分' : '') + (s % 60 || s < 60 ? s % 60 + '秒' : '');
const base = q => { const n = t => t.reduce((s, v) => s + String(v).length, 0) / 8; return q.kind === 'q' ? n([q.q, ...q.opts]) + (q.opts.length > 2 ? 20 : 13) : q.kind === 'k' ? n([q.lead || '', ...q.items]) + 8 * (q.items.join('').match(/\{\{/g) || []).length + 5 : q.kind === 'j' ? n([q.q]) + 15 + 22 * Math.max(2, q.d.length + q.c.length) : n([q.intro, ...q.facts.flat(), ...q.steps.map(s => s[0] + s[1])]) + q.steps.reduce((s, v) => s + 15 + 25 * v[2].length, 0); };
const limit = q => { const v = S.time[q.kind]; return v === '0' ? 0 : v.endsWith('s') ? parseInt(v) : (q.kind === 'q' ? Math.max(10, Math.round(base(q) * v / 5) * 5) : Math.max(30, Math.round(base(q) * v / 10) * 10)); };
const timeBox = k => { const v = S.time[k], n = TIME[k][0], own = v.endsWith('s'), s = parseInt(v), inp = (u, x) => `<input data-own="${k}" data-u="${u}" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="${n}の時間（${u}）" value="${x}"><span>${u}</span>`;
  return `<p class="tn"><span>時間制限：</span>${n}</p><div class="seg t" role="group" aria-label="${n}の時間制限">${[...SPEED, ['s', '指定']].map(([x, t]) => `<button data-act="time:${k},${x}" aria-pressed="${own ? x === 's' : x === v}">${t}</button>`).join('')}</div>`
    + (own ? `<div class="step"><button data-step="${k},-1" aria-label="${n}の時間を減らす">−</button>${inp('分', Math.floor(s / 60)) + inp('秒', s % 60)}<button data-step="${k},1" aria-label="${n}の時間を増やす">＋</button></div><p class="m rng" role="status"></p>` : ''); };
const own = {};                                          // 「指定」で前に決めた時間
const setOwn = (k, s) => { const [, , lo, hi] = TIME[k], t = Math.min(hi, Math.max(lo, s)); S.time[k] = own[k] = t + 's'; save(); $$(`[data-own="${k}"]`).forEach(e => { e.value = e.dataset.u === '分' ? Math.floor(t / 60) : t % 60; }); const m = $(`#t_${k} .rng`); if(m) m.textContent = t === s ? '' : `${unit(lo)}から${unit(hi)}の間で決められます。`; };
const stepOwn = v => { const [k, d] = v.split(','), n = TIME[k][1], s = parseInt(S.time[k]); setOwn(k, +d > 0 ? (Math.floor(s / n) + 1) * n : (Math.ceil(s / n) - 1) * n); };
let T = null;                                            // 1問ごとの時計 { left:残り(ミリ秒), end:終わる時刻, over:過ぎたか }
function faceT(){
  const e = $('#lt'), show = (on, t, over) => { e.hidden = !on; e.classList.toggle('over', over); if(on && e.textContent !== t){ e.setAttribute('aria-live', over ? 'polite' : 'off'); e.textContent = t; } }; Clk.face();
  if(T){ if(T.end){ T.left = Math.max(0, T.end - Date.now()); T.over = !T.left; } return show(true, T.over ? '時間切れ' : '残り' + Clk.text(T.left), T.over); }
  show(false);
}
const goT = () => { if(T && !T.over) T.end = Date.now() + T.left; faceT(); }, stopT = () => { faceT(); if(T) T.end = 0; };
setInterval(() => { if(T && T.end) faceT(); }, 250);

/* ---------- 部品 ---------- */
const CK = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const bar = p => `<span class="bar">${[p[2], p[1], p[0]].map(n => `<i style="width:${p[3] ? n / p[3] * 100 : 0}%"></i>`).join('')}</span>`;
const link = (to, t, d, p) => `<a href="#/${to}"><span class="t"><b>${esc(t)}</b>${d ? `<span class="m">${esc(d)}</span>` : ''}${p ? bar(p) : ''}</span></a>`, list = a => `<div class="list">${a.join('')}</div>`;
const btn = (act, t, sub) => `<button class="btn${sub ? ' sub' : ''}" data-act="${act}">${t}</button>`, plus = n => n ? '＋' + n : '0';
const stats = a => `<div class="st">${a.map(([n, t]) => `<div><b>${n}</b><span>${t}</span></div>`).join('')}</div>`, legend = '<p class="m lg"><span><i></i>正解</span><span><i></i>復習中</span><span><i></i>定着</span></p>';
const item = (n, c, m) => `<div class="it"><div class="l"><span>${n}</span>${c}</div>${m ? `<p class="m">${m}</p>` : ''}</div>`, seg = (name, a) => `<div class="seg" role="group" aria-label="${name}">${a.map(([act, t, on]) => `<button data-act="${act}" aria-pressed="${on}">${t}</button>`).join('')}</div>`;
const lookBox = () => seg('外観モード', [['auto', '自動'], ['a', 'ライト'], ['b', 'ダーク']].map(([v, t]) => ['look:' + v, t, S.look === v]));
const scale = () => { const v = parseFloat(get('bjTextScale')); return v >= .85 && v <= 1.8 ? v : 1; }, SIZE = [.9, 1, 1.15, 1.3, 1.5, 1.7], sizeAt = () => SIZE.reduce((b, x, i) => Math.abs(x - scale()) < Math.abs(SIZE[b] - scale()) ? i : b, 0);   // 文字の大きさは、同じドメインのほかのアプリと共通
const sizeBox = () => { const i = sizeAt(); return `<div class="seg" role="group" aria-label="文字の大きさ"><button data-act="size:-1" aria-label="小さくする"${i ? '' : ' disabled'}>A−</button><span role="status">${Math.round(SIZE[i] * 100)}%</span><button data-act="size:1" aria-label="大きくする"${i < SIZE.length - 1 ? '' : ' disabled'}>A+</button></div>`; };
function look(){ document.documentElement.style.fontSize = scale() === 1 ? '' : scale() * 100 + '%'; const b = S.look === 'b' || S.look !== 'a' && matchMedia('(prefers-color-scheme:dark)').matches; document.documentElement.dataset.look = b ? 'b' : 'a'; $('meta[name=theme-color]').content = b ? '#0a3527' : '#f5f6f3'; }
// 下に固定するボタン。切り替わった直後は押せなくして、続けて2回押したときに、次のボタンまで押さないようにする
let newT = 0;
function act(h){ const e = $('#act'); e.innerHTML = h || ''; e.hidden = !h; const n = y => document.body.classList.toggle('new', y); clearTimeout(newT); n(true); newT = setTimeout(n, 300, false); }
const boxM = () => $('#main').getBoundingClientRect(), scr = e => e.closest('#ab') || $('#main'), bottom = sel => { const e = $(sel); if(e){ const m = scr(e), b = m.getBoundingClientRect(); const r = e.getBoundingClientRect(); if(r.bottom > b.bottom - 16) m.scrollTop += Math.min(r.bottom - b.bottom + 24, r.top - b.top - 16); } };
const seat = e => { if(!e) return; const m = scr(e), b = m.getBoundingClientRect(), c = e.getBoundingClientRect(); if(c.bottom > b.bottom - 20) m.scrollTop += c.bottom - b.bottom + 24; else if(c.top < b.top + 20) m.scrollTop -= b.top - c.top + 24; };
const focusOn = s => { const e = $(s); if(e){ e.tabIndex = -1; e.focus({ preventScroll: true }); } };

/* ---------- 今の分野 ---------- 要点 → 暗記カード → 一問一答 → 仕訳 → 計算 → 総合問題（中身があるものだけ） */
const stepsOf = f => { const D = DATA.f[f], s = setsR(f), d = s.filter(x => (S.sets[x.id] || {}).s != null).length;
  return [['points', '要点', '読む', S.read[f] ? 1 : 0, 1, ''], ...KS.map(k => { const l = unitsR(f, k); return [k, KIND[k], KIND[k] + (k === 'k' ? 'を覚える' : 'を解く'), seenU(l).length, l.length, '問']; }), ['s', '総合問題', '総合問題を解く', d, s.length, '問']].filter(x => x[4] && (x[0] !== 'points' || D.points.length)); };
// 選んだ重要度の問題が1つもない分野は、飛ばす
const has1 = f => unitsR(f).length + setsR(f).length > 0 || !unitsOf(f).length, open1 = f => has1(f.id) && stepsOf(f.id).some(x => x[3] < x[4]), course = () => { const p = READY.find(f => f.id === S.pin && open1(f)), f = p || READY.find(open1); return f ? { f, own: !!p, steps: stepsOf(f.id), now: stepsOf(f.id).find(x => x[3] < x[4]) } : null; };
const outs = f => f.note || (f.out ? `過去${SUB.rounds}回中 約${f.out}回` : SUB.rounds ? SUB.ground : '');   // 出題の回数を数える前（rounds がない）は、何も出さない。note：出題の回数の代わりに出す文
const STEPS = [[1, '基礎'], [2, '標準'], [3, '応用']], NINE = SUB.nine ? `<p class="m">${SUB.nine}</p>` : '', ONE = new Set(DATA.fields.map(f => f.step)).size < 2, bySteps = (l, g) => ONE ? list(l.map(g)) : STEPS.map(([s, t]) => { const a = l.filter(f => f.step === s); return a.length ? `<h3 class="kh">${t}</h3>` + list(a.map(g)) : ''; }).join(''), fields = () => bySteps(DATA.fields, f => { if(!DATA.f[f.id]) return `<div class="off"><span class="t"><b>${esc(f.name)}</b><span class="m">準備中${outs(f) && '　' + outs(f)}</span></span></div>`; const g = gain(unitsR(f.id)); return link('field/' + f.id, f.name, `${g[3] ? `定着 ${g[0]}／${g[3]}問` : '選んだ重要度の問題なし'}${outs(f) && '　' + outs(f)}`, g); });

/* ---------- 出題の列 ----------
   run = { kind, ids, i, title, home:終わった後に戻る画面, tab:下のメニュー, n, good, ng, up, more, T, q:今の問題 }
   q: make() で作った数値に、答えの途中を足したもの。仕訳は r:入力した行・h:ヒントを見たか・done・ok・good、un:「迷った」を押したか。計算は k:段階・v:入力した答え・miss・shown。暗記カードは open:全部の答えを見たか・bl:開いた空欄・late:時間を過ぎたか、一問一答は ord:選択肢の並び・pick:選んだもの */
let run = null; const ART = 20, tries = () => run.ids.slice(0, run.i).filter(x => x === run.ids[run.i]).length;
const whole = q => { (q.d ? [q.d, q.c] : q.steps.map(s => s[2])).forEach(l => l.forEach(x => { x[1] = Math.round(x[1]); })); return q; };   // 小数の計算の誤差（62,999.999…）をなくす
function newQ(){ const u = by(UNITS, run.ids[run.i]), q = { ...(u.make ? whole(u.make()) : u), id: u.id, kind: u.kind, t: u.t }; Object.assign(q, u.kind === 'k' ? {} : u.kind === 'q' ? { ord: u.opts.length > 2 ? shuffle(u.opts.map((_, i) => i)) : [0, 1], pick: null } : u.kind === 'j' ? { sel: shuffle(q.sel), r: { d: [['', '']], c: [['', '']] } } : { k: 0, v: [] }); const s = limit(q); run.q = q; run.T = s ? { left: s * 1000, end: 0, over: false } : null; }
// 終わりの画面から、同じ分野の次の学び方へ（暗記カード → 一問一答 → 仕訳 → 計算）。まだのものと、前回できなかったものだけを、10問まで。計算を別の欄に分ける科目（SEP）では、計算は1問。復習などの後には出さない
function follow(){
  if(run.home === 'review' || run.home.startsWith('sogo/') || Object.hasOwn(REV, run.more || '')) return null; const xs = run.ids.map(i => by(UNITS, i)), fs = [...new Set(xs.map(x => x.field))], f = fs.length === 1 ? fs[0] : '';
  for(const k of KS.slice(KS.indexOf(xs[0].kind) + 1)){ const l = later(inR(UNITS).filter(x => x.kind === k && fs.includes(x.field) && !(S.items[x.id] || {}).l)).slice(0, k === 'c' && SEP ? 1 : 10); if(l.length) return { k, f, ids: l.map(x => x.id), t: `続けて${KIND[k]}を解く`, m: l.length > 1 ? `${f ? '同じ分野' : '今の分野'}　${l.length}問` : esc(l[0].t) }; }
  return null; }
function start(ids, title, home, tab, more){ if(!ids.length) return; run = { ids, i: 0, title, home, tab, more, n: ids.length, good: 0, ng: [], was: {}, q: null, pd: dayEnd(), pn: newEnd() }; go('run'); }
// 1問の結果。was：この回で初めて出したときの、達成度。復習に進んだ問題を、この回でもう一度解いたとき（skip）は、記録しない。次に何を出すかは、srs.js の turn
function result(g){
  const id = run.ids[run.i], t = tries(), o = S.items[id]; run.snap = null; run.last = 0; run.skip = t > 0 && !!o && o.st === 1; if(run.skip) return;
  const z = run.snap = { id, i: run.i, o: o || null, dk: today(), g, t, good: run.good, ng: [...run.ng], ids: [...run.ids] }; if(!t) run.was[id] = stage(o);
  Object.assign(z, mark(id, g)); run.last = z.m; if(!t){ if(g) run.good++; else run.ng.push(id); }
}
// まとめて解いている途中で、今日の目安に届いたら、次の問題の前に知らせの画面を出す（run.stop）。1つの知らせは、1回に1度だけ。最後の問題のときは、結果の画面に出す
function halt(){ run.stop = ''; if(run.i >= run.ids.length) return; if(!run.pd && dayEnd()){ run.pd = run.pn = true; run.stop = 'fin'; } else if(!run.pn && newEnd()){ run.pn = true; run.stop = 'near'; } }
const stopped = () => { const on = btn('goon', `このまま続ける<small>残り${SRS.rest(run, getI)}問</small>`, 1), rv = due().some(x => !run.ids.includes(x.id)); return run.stop === 'fin' ? PACE.fin(pace()) + btn('to:home', 'ホームへ戻る') + on : PACE.near(dueNow(), rv ? on : on.replace(' sub', ''), rv); };   // rv：いまの回の外にも、復習が残っているか
const turn = () => { SRS.turn(run, getI); run.q = null; halt(); };
// 直前の記録を1つだけ取り消す。「難しい・簡単」への変更と「前の評価を直す」で、記録し直すため
function unmark(){ const z = run.snap, d = S.days[z.dk]; if(z.o) S.items[z.id] = z.o; else delete S.items[z.id]; if(d){ d.m -= z.m; if(!z.same){ d.c--; if(z.g) d.k--; tally(d, z.o, z.g, z.dk, -1); } if(d.c < 1 && !d.p) delete S.days[z.dk]; } run.good = z.good; run.ng = z.ng; run.ids = z.ids; run.snap = null; run.last = 0; }
const canFix = () => run.snap && run.snap.i === run.i - 1 && by(UNITS, run.snap.id).kind === 'k' && !run.q.open;   // 暗記カードの評価を押し間違えたとき、1つ前だけ直せる。カードの下に置く（上に置くと、答えを開いて行が消えたときに、カードが上へ動くため）
const REV = { review: ['今日の復習', () => near(due(), false), (o, x) => (o.at > Date.now() ? 20 : o.l ? 10 : 0) + (RK ? LV.indexOf(rank(x)) : 0) + o.due / 1e6], miss: ['間違えた問題', () => near(missed(), false), o => (o.l ? 10 : 0) + (o.d === today() ? 1 : 0)], wait: ['確認待ちの問題', () => near(waiting(), false), o => (o.d === today() ? 1e6 : 0) + o.due] };
const startReview = (k, more) => { const [t, f, w] = REV[k]; start(shuffle(more && k !== 'review' ? later(f()) : f()).sort((x, y) => w(S.items[x.id], x) - w(S.items[y.id], y)).slice(0, ART).map(x => x.id), t, 'review', 'home', k); };
// まとめて解く。まだのもの → 前回できなかったもの → 残り の順に10問。まだのものは、やさしい順（並べてある順）に出す。f が空なら全分野から。このときは、まだのものも混ぜて、いろいろな分野から出す
function practice(f, k, home, tab, n = 10, again = false){ const l0 = unitsR(f, k), l = again ? later(l0) : l0, w = x => { const o = S.items[x.id]; return !o ? 0 : !o.l ? 1 : o.d === today() ? 3 : 2; }, a = [...(f ? l : shuffle(l)).filter(x => !w(x)), ...shuffle(l.filter(w)).sort((x, y) => w(x) - w(y))]; start(a.slice(0, n).map(x => x.id), `${f ? fname(f) : '全分野'}・${KIND[k]}`, home, tab, `${f},${k}`); }
const okRun = r => r && Array.isArray(r.ids) && r.ids.length && r.ids.every(i => by(UNITS, i)) && Number.isInteger(r.i) && r.i >= 0 && Array.isArray(r.ng) && r.was && typeof r.was === 'object' && (!r.q || r.q.id === r.ids[r.i]);
// 画面が読み込み直されても、続きから解けるようにする
const keepRun = () => { try{ sessionStorage.setItem(KEY + 'Run', JSON.stringify(run)); sessionStorage.setItem(KEY + 'Keep', JSON.stringify(keep)); }catch(e){} }, lastRun = () => { try{ const r = JSON.parse(sessionStorage.getItem(KEY + 'Run')); if(!okRun(r)) return null; if(r.T) r.T.end = 0; return r; }catch(e){ return null; } }, lastKeep = () => { try{ const o = JSON.parse(sessionStorage.getItem(KEY + 'Keep')); return Object.fromEntries(Object.entries(o || {}).filter(([, o]) => /^(run|sogo\/\w+)$/.test(o.h) && Array.isArray(o.trail))); }catch(e){ return {}; } };

/* ---------- 画面 ---------- 返すもの：[題名, 中身, 下に固定するボタン, 中身の欄に付ける名前] */
const row = (x, own) => {   // own: 学び方と分野が、見出しで分かる画面。行には書かない
  const o = S.items[x.id], d = o ? o.due - today() : 0; return `<button data-act="one:${x.id}"><span class="t"><b>${esc(x.t)}</b><span class="m">${RK ? `重要度${rank(x)}　` : ''}${own === true ? '' : `${KIND[x.kind]}　${fname(x.field)}　`}${o ? `前回${o.l === 1 ? '正解' : o.l ? '正解（難しい）' : '不正解'}${d > 0 ? `　次は${d === 1 ? '明日' : d + '日後'}` : SRS.learning(o) ? '　今日もう一度' : ''}` : own === true ? 'まだ' : ''}</span></span></button>`; };
const setRow = p => { const o = S.sets[p.id] || { v: [] }; return link('sogo/' + p.id, p.y ? `${p.n}　${p.t}` : p.t, `${p.y ? `${p.name}　${p.pts}点` : (RK ? `重要度${rank(p)}　` : '') + fname(p.field)}　目安${p.mins}分${o.s != null ? `　前回${o.s}／${p.f.length}` : ''}${!o.f && o.v.some(x => x) ? '　途中' : ''}`); };
const kaiRow = y => link('kako/' + y.id, y.name, `全${y.q.length}問　解き終わり${y.q.filter(p => (S.sets[p.id] || {}).s != null).length}問`);
// 学び方の一覧。ホーム・覚える・解くで、同じ言葉を使う。説明は「何をするか」を書く
const TEN = k => k === 'k' ? 'まとめて覚える' : 'まとめて解く', WORDS = () => '初めて学ぶ方へ。' + SUB.intro.list, READ = () => [link('points', '要点', '決まりを読む'), ...KS.filter(k => k === 'k').map(k => link('units/k', KIND.k, DOES.k))], paper = l => l.some(p => p.f.some(isW)) ? l.every(p => p.f.every(isW)) ? '答案を書き、採点する' : '資料を読み、答えを入れる' : '資料を読み、金額を入れる',
  DO = () => [...KS.filter(k => k !== 'k').map(k => link('units/' + k, KIND[k], DOES[k])), ...(LONG.includes('総合問題') ? [link('sets', '総合問題', paper([...SETS, ...PAST.filter(p => p.own)]))] : []), ...(KAKO.length ? [link('kakos', '過去問', paper(PAST.filter(p => !p.own)))] : [])], ten = v => btn('practice:' + v, `${v[0] === ',' ? '全分野から' : ''}${TEN(v.at(-1))}<small>まだのもの、できなかったものから10問</small>`);
// 解いた問題の、次に出すまでの日数。6割に届かなければ5日、届けば45日。試験の60日前からは、45日を14日に縮める
const gapOf = (p, o) => o.s < p.f.length * .6 ? 5 : left() > 60 || left() <= 0 ? 45 : 14;
const BOX = [KS.includes('c') && '計算', ...[...LONG].reverse()].filter(Boolean), byField = g => READY.map(f => { const r = g(f.id); return r.length ? `<h2>${esc(f.name)}</h2>` + list(r) : ''; }).join('');
const onDay = d => new Date(d * 864e5).toLocaleDateString('ja-JP', { month: 'long', day: 'numeric', timeZone: 'UTC' });
const pace = () => PACE.plan({ t: today(), left: left(), total: inR(UNITS).length, seen: seenU(inR(UNITS)).length, days: S.days, rv: due().filter(x => S.items[x.id].st === 1).length }), dueNow = () => { const a = due(); return PACE.today(pace(), a.length, a.filter(x => S.items[x.id].st === 1).length); }, dayEnd = () => left() > 0 && PACE.done(pace(), dueNow()), newEnd = () => left() > 0 && PACE.met(pace()), ten1 = () => { const p = pace(), n = p.goal - p.did; return n > 0 ? Math.min(10, n) : 10; };   // ten1: ホームから始めるときの、1回の数。今日の目安の残り（終わっていれば10）
// 「記録」の部品。どの欄も上位3件だけを見せ、続きは別のページ（days・misses・fields）で全部見せる
const dayList = () => Object.keys(S.days).map(Number).sort((a, b) => b - a), more = (on, to, t) => on ? `<p><a class="go" href="#/${to}">${t}</a></p>` : '';
const weakAll = () => seenU(UNITS).filter(x => S.items[x.id].c > S.items[x.id].k && stage(S.items[x.id]) < 3).sort((a, b) => S.items[a.id].k / S.items[a.id].c - S.items[b.id].k / S.items[b.id].c);
const dayTable = l => `<table class="days"><tr><th>日</th>${['解いた', '正解', '定着'].map(t => `<th class="n">${t}</th>`).join('')}</tr>${l.map(d => { const x = S.days[d]; return `<tr><td>${d === today() ? '今日' : onDay(d)}${x.p ? `<br><span class="m">うち${[...LONG].reverse().join('・')} ${x.p}問</span>` : ''}</td><td class="n">${x.c + x.p}</td><td class="n">${x.k}</td><td class="n">${plus(x.m)}</td></tr>`; }).join('')}</table>`;
const dayBox = l => '<div class="card">' + (l.length ? dayTable(l) + '<p class="m" style="margin-top:8px">「定着」は、その日に新しく定着した数です。' + (LONG.length ? [...LONG].reverse().join('と') + 'は、「解いた」にだけ入れます。' : '') + '</p>' : '<p class="m">問題を解くと、その日の数をここに残します。</p>') + '</div>';
const PDF = u => `<p class="m">元の問題は、<a href="${u}" target="_blank" rel="noopener">国税庁のPDF</a>でも見られます。</p>`;
const P = {
home(){
  const n = dueNow(), cr = course(), d = left(), td = S.days[today()] || { c: 0, p: 0 }, [g3, , g1, all] = gain(inR(UNITS)), again = redoSets(), out = dueAll().length - due().length + redoSets(true).length - again.length, add = cr ? null : LV.map(v => [v, RK && !S.range.includes(v) ? [...UNITS.filter(x => !S.items[x.id]), ...SETS.filter(x => (S.sets[x.id] || {}).s == null)].filter(x => rank(x) === v).length : 0]).find(x => x[1]);   // out：選んでいない重要度の復習の数  add：選んだ重要度が終わったときに、次に加える重要度と、まだ解いていない数
  const way = cr ? `<div class="card"><div class="sh"><h3 class="nf"><small>今の分野${cr.own ? '（自分で選択）' : ''}</small> ${fname(cr.f.id)}</h3><button class="pill" data-act="fields">分野を変える</button></div><ol class="way">${cr.steps.map((x, i) => { const y = x[3] >= x[4]; return `<li><button data-act="step:${x[0]}"${x[0] === cr.now[0] ? ' aria-current="step"' : ''}><i>${y ? CK : i + 1}</i><b>${x[1]}</b><span class="m">${y ? '<span class="sr">終わり　</span>' : ''}${x[5] ? `${x[3]}／${x[4]}${x[5]}` : y ? '読みました' : ''}</span></button></li>`; }).join('')}</ol></div>` : '';
  const pc = d > 0 ? pace() : null, next = cr && { act: 'step:' + cr.now[0], name: cr.now[1], rest: cr.now[0] === 'points' ? '' : `残り${cr.now[4] - cr.now[3]}問` }, goal = PACE.home(pc, n, next, CK, (cr ? '' : add ? `<p class="m" style="margin:10px 0 0">${lvs()}は、ひととおり終わりました。重要度${add[0]}に、まだ解いていないものが${add[1]}問あります。</p>${btn('range:' + add[0], `重要度${add[0]}も加える`, 1)}` : '<p class="m" style="margin:10px 0 0">今ある分野は、ひととおり終わりました。</p>') + (out ? `<p class="m" style="margin:10px 0 0">選んでいない重要度にも、復習の時期のものが${out}問あります。</p>` : ''));
  return [NAME, (get(KEY + 'Broken') ? `<div class="card"><h3>前の記録を読み込めませんでした</h3><p class="m">元のデータは残してあります。ファイルに取り出してから、消してください。</p><div class="row">${btn('broken', 'エクスポート', 1)}${btn('brokenDel', '消す', 1)}</div></div>` : '') + `<p class="m">${EXAM.home(S.exam, today())}</p>` + stats([[`${g3}／${all}`, '定着' + some()], [g1, '1回以上正解'], [td.c + td.p, '今日解いた']]) + rangeBox() + goal + way + (pc ? some() ? PACE.why(pc, n, LAST).replace('全部の問題', lvs() + 'の問題') : PACE.why(pc, n, LAST) : '')
    + (again.length ? `<h2>${REDO}</h2>` + list(again.map(setRow)) : '') + '<h2>使い方と記録</h2>' + list([link('intro', 'はじめに', WORDS()), link('howto', '使い方', '復習と定着のしくみ'), link('set/data', 'エクスポート', expOld() ? 'そろそろエクスポートしておくと安心です' : '記録をファイルに残す・別の端末に移す')])];
},
review(){
  // SEP（base.js の sep）: 計算だけ時間がかかる科目では、計算をまとめて出さず、1問ずつ選ぶ一覧にする
  const pc = pace(), n = near(due(), false).length, m = near(missed(), false), w = near(waiting(), false), all = waiting(), next = all.length ? Math.min(...all.map(x => S.items[x.id].due)) : 0, rs = redoSets(), dc = SEP ? near(due(), true) : [], la = lackAll(), ec = SEP ? near(waiting(), true).sort((a, b) => S.items[a.id].due - S.items[b.id].due) : [];
  return ['復習', rangeNote() + `<div class="card"><h3>今日の復習</h3>${n ? `<p class="m">間違えたものと、忘れやすい時期のもの。${n > ART ? `1回に${ART}問ずつ出します。` : ''}${PACE.heap(pc)}</p>${btn('review', `${dc.length ? '計算のほかの復習' : '今日の復習'}を始める<small>${PACE.cap(pc, dueNow(), n)}</small>`)}` : `<p class="m">${dc.length ? '計算のほかは、残っていません。' : all.length ? `今日の分は終わりました。次は${next - today() === 1 ? '明日' : next - today() + '日後'}、${all.filter(x => S.items[x.id].due === next).length}問です。` : `まだありません。${names(KS, 'や')}を解くと、忘れやすい時期にここへ出します。`}</p>`}</div>`
    + (dc.length ? `<h2>今日の計算</h2>${list(dc.map(x => row(x)))}` : '') + `<div class="card"><h3>日を待たずに解く</h3><p class="m">${w.length || m.length ? `いつでも解けます。1回に${ART}問までです。` : '間違えた問題は、自動でここに入ります。'}</p>${m.length ? btn('miss', `間違えた問題<small>まだ定着していないもの　${m.length}問</small>`, n) : ''}${w.length ? btn('wait', `確認待ちの問題<small>復習の日が近い順　${w.length}問</small>`, n || m.length) : ''}${lackBtn(la, n || m.length || w.length)}</div>` + (ec.length ? `<h2>日を待たずに解く計算</h2>${list(ec.map(x => row(x)))}` : '') + (rs.length ? `<h2>${REDO}</h2>` + list(rs.map(setRow)) : '')];
},
learn: () => ['覚える', list([link('intro', 'はじめに', WORDS()), ...READ()])],
solve: () => ['解く', DO().length ? list(DO()) : '<div class="card"><p>解く問題は、まだありません。</p></div>'],
points: () => ['要点', '<h2>分野から選ぶ</h2>' + NINE + bySteps(READY, f => link('point/' + f.id, f.name, `${DATA.f[f.id].points.length}項目${outs(f) && '　' + outs(f)}${S.read[f.id] ? '　読みました' : S.rd[f.id] ? `　${S.rd[f.id][0]}項目まで` : ''}`))],
point(f, m){ const D = DATA.f[f], k = KS.find(k => unitsR(f, k).length), on = i => !RK || S.range.includes(rankP(f, i)); if(!D) return null; if(D.p && !m && (!S.read[f] || R && R.f === f)) return pointStep(f, D, k); if(!D.p && !S.read[f]){ S.read[f] = today(); save(); } return ['要点', `<p class="m">${fname(f)}</p>` + (D.p ? `<p><button class="tx" data-act="pbeg:${f}">${S.read[f] ? '1項目ずつ、問題で確かめながら読み直す' : '1項目ずつ読む画面に戻る'}</button></p>` : '') + (D.why ? `<div class="card"><h3>趣旨</h3>${D.why.map(x => `<p>${rich(x)}</p>`).join('')}</div>` : '') + rangeNote() + (D.points.map(([h, b], i) => on(i) ? `<h2>${i + 1}　${esc(h)}</h2>${rankLine(f, i)}<div class="card">${rf(b)}</div>` : '').join('') || none)
  + ((D.w || []).length ? `<h2>答案に書く文</h2><div class="card"><p class="m">先に自分で書いてから、開いて見比べてください。太字の言葉が抜けていないかを確かめます。</p>${D.w.flatMap(p => p.a).map(({ t: h, x }) => `<details class="wr"><summary>${esc(h)}</summary><p>${rich(x)}</p></details>`).join('')}</div>` : '') + Doc.list(D.src, rich), k ? btn(`practice:${f},${k}`, KIND[k] + (k === 'k' ? 'へ進む' : 'の練習へ進む')) : '']; },
field(f){ const D = DATA.f[f]; if(!D) return null; const part = k => unitsR(f, k), has = KS.filter(k => part(k).length); return [fname(f), list([link('point/' + f, '要点', `${D.points.length}項目`)]) + rangeNote() + (has.length + setsR(f).length ? '' : none) + has.map((k, i) => `<h2>${KIND[k]}</h2>${list(part(k).map(x => row(x, true)))}${btn(`practice:${f},${k}`, TEN(k), i)}`).join('') + (setsR(f).length ? '<h2>総合問題</h2>' + list(setsR(f).map(setRow)) : '')]; },
// 1問ずつの問題。units/(学び方) で分野を選び、units/(学び方)/(分野) で「まとめて解く」か1問ずつを選ぶ
units(k, f){
  if(!KS.includes(k) || f && !unitsOf(f, k).length) return null;
  if(f) return [KIND[k], `<h2>${fname(f)}</h2>${rangeNote()}${unitsR(f, k).length ? `${ten(f + ',' + k)}<h3 class="kh">1問ずつ選ぶ</h3>${list(unitsR(f, k).map(x => row(x, true)))}` : none}`];
  return [KIND[k], rangeNote() + (unitsR('', k).length ? ten(',' + k) + '<h2>分野から選ぶ</h2>' + legend + bySteps(READY.filter(x => unitsR(x.id, k).length), x => { const g = gain(unitsR(x.id, k)); return link(`units/${k}/${x.id}`, x.name, `定着 ${g[0]}／${g[3]}問`, g); }) : none)];
},
// 過去問と予想問題（own）。1回分ずつ。予想問題は、総合問題の一覧の初めに置く。1回分を通して計る時計は、id が 'y' ＋ 回の id
kakos: () => ['過去問', `<p>税理士試験「${NAME}」の過去問です。いろいろな分野が混ざるので、全部の分野を学んでから解くのがおすすめです。${KAKO.length > 2 ? '新しい2回分は、試験の前に1回分を通して解くために、残しておく方法もあります。' : ''}</p>` + list(KAKO.map(kaiRow))],
kako(id){ const y = by(DATA.past, id); return y && [y.own ? '総合問題' : '過去問', `<h2>${esc(y.name)}</h2>${y.own ? '<p>本番と同じ形の問題です。このアプリが独自に作りました。1回分を通して、時間を計って解くのがおすすめです。</p>' : ''}<h3 class="kh">1問ずつ解く</h3>${list(PAST.filter(p => p.y === id).map(setRow))}<h3 class="kh">1回分を通して解く</h3>${S.clk && S.clk.id === 'y' + id ? (Clk.waits('y' + id) ? `<p>${btn('back:1', `続きから始める<small>残り${Clk.text(Clk.left())}</small>`)}</p>` : '') + `<p>${btn('scAll', '1回分を採点する', 1)}</p><p>${btn('timer0', '時計を消して、初めからにする', 1)}</p>` : `<p>${btn('begin:1', `時間を計って始める<small>${SUB.mins}分</small>`)}</p>`}${y.own ? '' : PDF(y.src)}<div class="card"><p>本番は${SUB.mins / 60}時間です。始めると、第一問が出ます。先に全部の問題に目を通し、解けるものから始めます。目安の時間を過ぎたら、残して次の問題へ進みます。前に採点した問題は、答えを消して、初めから解きます。下のボタンで次の問題へ進み、最後の問題で、1回分をまとめて採点します。この画面から、前の問題へ戻ることもできます。時計は、画面の上でいつでも止められます。${y.own ? '' : SUB.points || ''}</p></div>${ptsBox(y)}`]; },
sets: () => ['総合問題', (MOCK.length ? '<h2>予想問題</h2>' + list(MOCK.map(kaiRow)) : '') + rangeNote() + (byField(f => setsR(f).map(setRow)) || none)],
run(){
  if(!run) run = lastRun(); if(!run) return null;
  if(run.stop) return [run.title, stopped()];
  if(run.i >= run.ids.length){
    const u = [1, 2, 3].map(i => Object.keys(run.was).filter(id => run.was[id] < i && stage(S.items[id]) >= i).length), ng = run.ng.map(i => by(UNITS, i)), more = run.more ? Object.hasOwn(REV, run.more) ? (run.more === 'review' ? REV.review[1]() : later(REV[run.more][1]())).length : later(unitsR(...run.more.split(','))).length : 0, home = run.home === 'home', fo = follow(), nw = more && (Object.hasOwn(REV, run.more) || later(unitsR(...run.more.split(','))).some(x => !(S.items[x.id] || {}).l));   // nw：同じ学び方に、まだのものが残っているか。残っていなければ、次の学び方を先に勧める
    const nr = !run.pn && newEnd() && !dayEnd();   // nr：この回で新しい問題が今日の数に届き、復習が残っている。復習へ進むボタンと、そのまま続けるボタン（go1）を、上の知らせにまとめる。続けるものがこの回にないときは、ホームの「次にすること」へ進む
    const mb = more ? btn('more', `続けて${Math.min(more, Object.hasOwn(REV, run.more) ? ART : 10)}問解く`, nr || fo && !nw) : '', fb = fo ? btn('follow', `${fo.t}<small>${fo.m}</small>`, nr || nw) : '', cr = nr && course(), go1 = nr && ((nw ? mb : fb || mb) || (cr ? btn('step:' + cr.now[0], `続けて次へ進む<small>${fname(cr.f.id)}　${cr.now[1]}</small>`, 1) : '')), rest = (nw ? mb + fb : fb + mb).replace(go1 || '', '');
    return [run.title, (!run.pd && dayEnd() ? PACE.fin(pace()) : nr ? PACE.near(dueNow(), go1) : '') + `<div class="card"><h3>${run.n}問が終わりました</h3>${stats([[`${run.good}／${run.n}`, '正解'], ...[[u[0], '新しく正解'], [u[1], '復習へ'], [u[2], '定着']].filter(x => x[0]).map(([n, t]) => [plus(n), t])])}<p class="m">${ng.length || run.n > 1 || !run.ids.some(id => SRS.learning(S.items[id])) ? '' : '少し時間をおいて、「今日の復習」にもう一度出ます。'}次に出すまでの間隔が21日以上になると「定着」です。</p>${rest}${btn('up:' + run.home, home ? 'ホームへ戻る' : run.home === 'review' ? '復習へ戻る' : run.home.startsWith('sogo/') ? '問題へ戻る' : '一覧へ戻る', nr || more || fo)}</div>` + (ng.length ? `<h2>一度で正解できなかったもの（${ng.length}問）</h2>${list(ng.map(row))}` : '')];
  }
  if(!run.q || run.q.id !== run.ids[run.i]) newQ();
  const q = run.q, u = by(UNITS, q.id), t = tries(), last = !SRS.more(run, getI), nx = btn('qnext', last ? '結果を見る' : '次へ'), plan1 = () => (run.last ? '<p class="res ok-t">この問題は、定着しました。</p>' : '') + (run.skip ? '<p class="m">復習に進んだ後の解き直しは、記録に入れません。</p>' : `<p class="m" id="plan">${SRS.plan(S.items[q.id], !last)}</p>`);
  const head = `<p class="m qh"><span>${fname(u.field)}</span><span>${esc(q.t)}</span><span>残り${SRS.rest(run, getI)}問</span><span>正解${run.good}</span>${t ? '<span>もう一度</span>' : ''}</p>`, late = run.T && run.T.over ? '<p class="m">時間を過ぎたので、「難しい」として記録しました。</p>' : '', feel = ok => ok && run.snap && run.snap.i === run.i ? SRS.again(run.snap.o, q.id, run.snap.g) : '';
  if(q.kind === 'k'){
    let hi = 0; const hole = (t, c) => { const on = q.open || (q.bl || []).includes(hi++); return `<button class="blank${c}${on ? ' open' : ''}" data-act="peek"${on ? '' : ' aria-label="空欄。押すと答えが見えます"'}>${t}</button>`; }, bare = t => esc(t.replace(/\{\{|\}\}/g, ''));
    return [run.title, seg('隠し方', [['full:', '空欄だけ隠す', !S.full], ['full:1', '全部隠す', S.full]]) + head + `<div class="card"><h3>${esc(q.t)}</h3>${q.lead ? `<p>${q.open ? rich(q.lead) : esc(q.lead)}</p>` : ''}<ol>${q.items.map(t => `<li>${S.full ? hole(bare(t), ' full') : esc(t).replace(/\{\{(.+?)\}\}/g, (_, w) => hole(w, ''))}</li>`).join('')}</ol><p class="m">${S.full ? `全部で${q.items.length}項目です。声に出すか、頭の中で言ってから、押して確かめてください。` : q.open ? '' : '空欄を押すと、答えが見えます。'}</p></div>${q.open ? `<p><a class="go" href="#/point/${u.field}">要点を読む</a></p>` : canFix() ? '<p class="fix"><button class="tx" data-act="fix">前の評価を直す</button></p>' : ''}`,
      q.open ? `<h2>思い出せましたか</h2>${run.T && run.T.over ? '<p class="m">時間を過ぎたので、「難しい」までで記録します。</p>' : ''}${SRS.rate(S.items[q.id], q.id, run.T && run.T.over ? .5 : 2)}` : btn('open', 'すべての答えを見る')];
  }
  if(q.kind === 'q'){
    const on = q.pick != null, lab = i => !on ? '' : i === q.a ? `<small>${i === q.pick ? '選んだ答え・正しい答え' : '正しい答え'}</small>` : i === q.pick ? '<small>選んだ答え</small>' : '';
    return [run.title, `<p class="m qh"><span>${fname(u.field)}</span><span>残り${SRS.rest(run, getI)}問</span><span>正解${run.good}</span>${t ? '<span>もう一度</span>' : ''}</p><p class="q">${bold(q.q)}</p>${q.ord.map(i => `<button class="opt${on && i === q.a ? ' ok' : on && i === q.pick ? ' ng' : ''}" data-act="ans:${i}"${on ? ' disabled' : ''}>${lab(i)}${esc(q.opts[i])}</button>`).join('')}<div id="ex" aria-live="polite">${on ? `<div class="card"><p class="res ${q.pick === q.a ? 'ok-t' : 'ng-t'}">${q.pick === q.a ? '正解です' : '不正解です'}</p>${q.pick === q.a ? late : ''}<p>${rich(q.ex)}</p><p><a class="go" href="#/point/${u.field}">要点を読む</a></p>${plan1()}${feel(q.good && !late)}</div>` : ''}</div>`, on ? nx : '', on ? '' : 'ask'];
  }
  if(q.kind === 'j'){
    const side = (k, t) => `<div class="sd"><h3>${t}</h3>${q.r[k].map(([a, v], n) => { const f = (w, s) => `<button class="${w ? 'am' : 'ac'}" data-act="cell:${k},${n},${w}" aria-label="${t}の${n + 1}行目　${w ? '金額' : '科目'}${s ? '　' + esc(s) : ''}"${q.done ? ' disabled' : ''}>${s || (w ? '金額' : '科目')}</button>`; return q.done && !a && v === '' ? '' : `<div class="ln${q.done ? q.ok[k][n] ? ' ok' : ' ng' : ''}">${f(0, a)}${f(1, v === '' ? '' : n3(v))}</div>`; }).join('')}${q.done || q.r[k].length > 3 ? '' : `<button class="tx" data-act="add:${k}">＋ 行を足す</button>`}</div>`;
    return [run.title, head + `<p class="q">${esc(q.q)}</p><div class="jw">${side('d', '借方（左）')}${side('c', '貸方（右）')}</div>${q.h && !q.done ? `<p id="hn" class="m">${esc(q.hint)}</p>` : ''}<div id="ex" aria-live="polite">${q.done ? `<p class="res ${q.good ? 'ok-t' : 'ng-t'}">${q.good ? '正解です' : q.see ? '答え' : 'ちがうところがあります'}</p>${q.good ? late : ''}${q.good && q.d.length ? '' : q.d.length ? '<p class="m">正しい仕訳</p>' + jt(q.d, q.c) : '<p>正しい答えは「仕訳なし」です。</p>'}<div class="card"><h3>考え方</h3><ol>${q.ex.map(e => `<li>${rf(esc(e))}</li>`).join('')}</ol><p><a class="go" href="#/point/${u.field}">要点を読む</a></p>${q.good && q.h && !run.skip ? '<p class="m">ヒントを見たので、「難しい」として記録しました。</p>' : ''}${plan1()}${feel(q.good && !q.h && !late)}</div>` : ''}</div>`,
      q.done ? `<div class="row">${btn('again', '数値を変えて解く', 1)}${nx}</div>` : `<div class="row">${q.h ? btn('see', '答えを見る', 1) : btn('hint', 'ヒント', 1)}${btn('none', '仕訳なし', 1)}${btn('chk', '答え合わせ')}</div>`];
  }
  const s = q.steps[q.k], end = q.k + 1 === q.steps.length;
  const facts = `<div class="card"><p>${esc(q.intro)}</p><table>${q.facts.map(([a, b]) => `<tr><td>${esc(a)}</td><td class="n">${esc(b).replace(/[△\d,]+(?:千|百万)?円/g, '<span class="nw">$&</span>')}</td></tr>`).join('')}</table></div>`, nth = `第${q.k + 1}段階（全${q.steps.length}段階）`;
  const step = `<h3>${esc(s[0])}</h3><p>${esc(s[1])}</p>${s[2].map(([t, v, u], i) => `<label class="in"><span>${esc(t)}</span><input type="text" inputmode="none" readonly value="${q.shown ? n3(v) : q.v[i] || ''}"${q.shown ? ' disabled' : ''}>${u || '円'}</label>`).join('')}<div id="ex" aria-live="polite">${q.shown ? `<p class="res${q.shown === '答え' ? '' : ' ok-t'}">${q.shown}</p>${end && !q.miss ? late : ''}<p>${rf(esc(s[3]))}</p>${end ? `<p><a class="go" href="#/point/${u.field}">要点を読む</a></p>` + plan1() + feel(!q.miss && !late) : ''}` : ''}</div>`;
  return [run.title, head + facts + (q.shown ? `<div class="card" id="step"><p class="m">${nth}</p>${step}</div>` : ''),
    !q.shown ? `<div class="row">${btn('cs', '答えを見る', 1)}${btn('cc', '答え合わせ')}</div>` : end ? `<div class="row">${btn('again', '数値を変えて解く', 1)}${nx}</div>` : btn('cn', '次の段階へ'), '',
    q.shown ? null : { key: `${run.i}-${q.id}-${q.k}`, size: 'mid', t: nth, html: `<div id="step">${step}</div>` }];
},
sogo(id){
  const p = by(ALLS, id); if(!p) return null; const o = sheetOf(p), b = isB(p), y = runY(p), g = p.g || {}, ql = y ? PAST.filter(x => x.y === p.y && (x.id === p.id || !(S.sets[x.id] || {}).f)) : [], qi = ql.findIndex(x => x.id === p.id), mv = ql.length > 1 ? [ql[qi - 1], ql[qi + 1]].map(x => x && ['sogo/' + x.id, x.n]) : null, un = p.y || !SUB.unit || p.f.every(isW) ? '' : unitOf(p);
  const pick = (i, l) => `<select data-i="${i}"${o.f ? ' disabled' : ''}><option value="">選ぶ</option>${l.map((t, n) => `<option value="${AIU[n]}"${o.v[i] === AIU[n] ? ' selected' : ''}>${AIU[n]}　${esc(t)}</option>`).join('')}<option value="なし"${o.v[i] === 'なし' ? ' selected' : ''}>なし</option></select>`;
  const only = onlyW(p), qs = p.qs, au = o.f ? autoOf(p, o) : [], area = (i, l, n) => `<label class="m" for="w${i}">${l}</label><textarea id="w${i}" data-w="${i}" maxlength="${n}">\n${esc((o.a || [])[i] || '')}</textarea>`;
  const rows = qs && !o.f ? qs.map((_, i) => `<div class="wq"><p class="m">${'⑴⑵⑶⑷⑸⑹'[i]}<span>の${b ? '構成' : '答え'}</span></p><textarea id="w${i}" data-w="${i}" maxlength="4000" aria-label="${'⑴⑵⑶⑷⑸⑹'[i]}の${b ? '構成' : '答え'}">\n${esc((o.a || [])[i] || '')}</textarea></div>`).join('') : !o.f && headsOf(p).length ? Ans.parts.html(headsOf(p), (o.a || [])[0], b ? '構成' : '答え') : !o.f && only ? area(0, b ? '使う決まり・結論・金額だけを、問ごとに書き出します（書かずに、頭の中でもかまいません）' : '答案（書かずに、頭の中で組み立ててもかまいません）', 20000) : p.f.map(([t, v, x], i) => { if(v === null) return `${g[i] ? `<h3>${esc(g[i])}</h3>` : ''}<div class="wq"><p><b>${esc(t)}</b></p>${o.f ? `${qs ? `<p>${qs[i]}</p>` : ''}${(!only || qs) && (o.a || [])[i] ? `<p class="m">書いた答え</p><p class="pre">${esc(o.a[i])}</p><p class="m">答えの例</p>` : ''}<p>${rich(x)}</p>${found(au[i])}${seg(t + 'を書けたか', GOT.map(([v, n]) => [`got:${i},${v}`, n, o.v[i] === v]))}` : area(i, '答え（書かずに、頭の中で組み立ててもかまいません）', 4000)}</div>`; const ok = o.f && hit(p, o, i), l = typeof v === 'string' && kOf(p, i), c = o.f ? ` disabled class="${ok ? 'good' : 'ng'}"` : ''; return `${g[i] ? `<h3>${esc(g[i])}</h3>` : ''}<label class="in"><span>${p.y ? '' : `（${i + 1}）`}${esc(t)}</span>${l ? pick(i, l).replace('<select', '<select' + c.replace(' disabled', '')) : `<input type="text" inputmode="none" readonly value="${esc(o.v[i] || '')}"${c}>`}</label>${l ? '' : `<p class="m xs">${(o.x || [])[i] ? (o.f ? '打った式　' : '') + esc(o.x[i]) : ''}</p>`}<div class="fe m">${o.f ? `<p class="${ok ? 'ok-t' : 'ng-t'}">${ok ? '正解' : '正しい答え　' + (l ? v + (v === 'なし' ? '' : '　' + esc(l[AIU.indexOf(v)])) : n3(v))}</p><p>${rf(esc(x).split(esc('<br>')).join('<br>'))}</p>` : ''}</div>`; }).join('');
  const head = `<h2>${esc(p.y ? `${p.n}　${p.t}` : p.t)}</h2><p class="m">${p.y ? `${esc(p.name)}　${p.pts}点` : fname(p.field)}　目安${pMins(p)}分。${b ? '使う決まり・結論・金額だけを、問ごとに書き出します。' : only ? '' : p.f.some(x => typeof x[1] === 'number') ? '金額の欄を押すと、電卓が開き、打った式も残ります。ほかの下書きは、答えの欄の「メモ」に書けます。調整や額がない欄には、0を入れてください。' : '答えを選んでください。'}${p.f.some(isW) ? `${only ? '' : '文で答える所は、'}下の欄に書くと、仮の採点が自動で出ます。書かずに、自分で採点することもできます。` : ''}</p>${p.old ? `<p class="m">${esc(p.old)}</p>` : ''}${y ? `<p class="m"><a href="#/kako/${p.y}">${esc(p.name)}</a>の1回分を通して計っています。</p>` : ''}${!o.f && o.s != null ? `<p class="m">${b ? '構成だけの練習は、前回' : '前回は'}${o.s}／${p.f.length}でした（${onDay(o.d)}）。</p>` : ''}${onlyW(p) && !y ? seg('練習のしかた', [['mode:', '答案を書く', !b], ['mode:1', '構成だけ', b]]) : ''}`;
  if(Clk.waits(y ? S.clk.id : id)) return [p.y && !p.own ? '過去問' : '総合問題', head + Clk.again()]; if(!begun(p, o, y)) return [p.y && !p.own ? '過去問' : '総合問題', head + Clk.card(pMins(p)) + (p.y && !p.own ? PDF(p.src) : '')];
  return [p.y && !p.own ? '過去問' : '総合問題', `${head}${o.f || y ? '' : Clk.redo(id)}${qs && o.f ? '' : `<div class="card intro${p.y ? ' kk' : ''}">${p.text}${p.y && !p.own ? `<p class="m">出典：国税庁ホームページ（<a href="${p.src}" target="_blank" rel="noopener">税理士試験 試験問題 ${NAME}</a>）を加工して作成。表は、スマホで読めるように並べ直しています。</p>` : ''}</div>`}${o.f ? `<h2 id="an">答え${un}</h2><p class="res">${o.s}／${p.f.length}　${p.f.some(isW) ? 'できた数' : '正解'}</p>${p.f.some(isW) ? `<p class="m">${au.some(Boolean) ? '書いた文に、必要な言葉があるかを調べて、「書けた」などを仮に選んであります。文の意味は読めないので、答えの例と見比べて、違うものは選び直してください。' : '文で答える所は、答えの例と見比べて、書けたかを選んでください。'}「一部」は、0.5と数えます。答えの例の太字は、必ず書く言葉です。ほかの部分は、時間が足りなければ短くします。${b ? '文になっていなくても、決まりと結論が合っていれば「書けた」です。' : ''}</p>` : ''}${only && !qs && (o.a || [])[0] ? `<h3 class="kh">書いた${b ? '構成' : '答案'}</h3><div class="card pre">${esc(o.a[0])}</div><h3 class="kh">答えの例と採点</h3>` : ''}<div class="card kka">${rows}</div>${o.memo ? `<h3 class="kh">メモ</h3><div class="card pre">${esc(o.memo)}</div>` : ''}${o.s < p.f.length ? drillBox(p) : ''}${whyBox(p, o)}` : ''}${!o.f ? '' : !b ? `<p class="m">${onDay(o.d + gapOf(p, o))}から、ホームの「${REDO}」に出します。</p>` : (S.sets[id] || {}).s == null ? '<p class="m">答案を書く練習は、まだ残っています。</p>' : ''}<p class="m">${p.y && !p.own ? `答えと解説は、このアプリが${p.f.some(isW) ? '作った' : '計算した'}もので、公式の答えではありません。国税庁は、${NAME}の答えを公表していません。` : '問題と答えは、このアプリが独自に作ったものです。'}</p>`,
    o.f ? `<div class="row">${btn('sr', 'もう一度解く', 1)}${btn('up:' + (p.y ? 'kako/' + p.y : 'sets'), '一覧へ戻る')}</div>` : Ans.bar(mv, `${qi + 1}／${ql.length}`, y ? mv && mv[1] ? '' : btn('scAll', '1回分を採点する') : btn('sc', only ? '採点する' : '答え合わせ')), '', o.f ? null : { key: id, size: 'min', t: only ? b ? '構成' : '答案' : '答え' + un, memo: o.memo || '', html: `<div class="kka">${rows}</div>` }];
},
intro(n, q){
  const L = DATA.intro, x = L[n - 1], D = S.intro.d, nx = L.findIndex((_, i) => !D.includes(i)), last = +n === L.length, first = () => { const c = course(); return c ? btn('to:point/' + c.f.id, `最初の分野へ進む<small>${esc(c.f.name)}</small>`) : btn('to:home', 'ホームへ'); };
  const bar = p => `<div class="pg" role="img" aria-label="${L.length}章のうち${D.length}章が終わりました">${L.map((_, i) => i === n - 1 && p != null ? `<i class="c" style="--p:${p}%"></i>` : `<i class="${D.includes(i) ? 'd' : ''}"></i>`).join('')}</div>`;
  if(n == null) return ['はじめに', bar() + `<p>${nx < 0 ? 'すべての章が終わりました。忘れたときは、いつでも読み返せます。' : SUB.intro.to + 'のための、短い説明です。読んだら、その場で数問答えます。'}</p><div class="list les">${L.map((c, i) => `<a href="#/intro/${i + 1}"><i class="${D.includes(i) ? 'd' : ''}">${D.includes(i) ? '✓' : i + 1}</i><span class="t"><b>${esc(c.t)}</b><span class="m">${esc(c.s)}</span></span>${D.includes(i) || i === nx ? `<span class="m">${D.includes(i) ? '終わり' : D.length ? '次はここ' : 'ここから'}</span>` : ''}</a>`).join('')}</div>`, nx < 0 ? first() : btn('in:intro/' + (nx + 1), D.length ? `第${nx + 1}章から続ける` : '第1章から始める')];
  const pg = x ? x.b.reduce((a, y) => { if(y[0] === 'page') a.push([]); else a.at(-1).push(y); return a; }, [[]]) : [], at = q ? +q : 1; if(!x || q !== 'q' && !pg[at - 1]) return null;
  const all = pg.length + x.q.length + 1, top = p => bar(Math.round(p / all * 100)) + `<p class="m">${n}. ${esc(x.t)}</p>`;
  if(q === 'q'){
    if(!I || I.n !== n) I = { n, i: 0, pick: null, ng: [], re: [] };
    const y = x.q[iNow(x.q)], re = I.i >= x.q.length; if(y) return ['はじめに', top(pg.length + Math.min(I.i + 1, x.q.length)) + `<p class="m">${re ? `間違えた問題を、もう一度　残り${I.re.length}問` : `練習問題　${I.i + 1}／${x.q.length}`}</p><p class="q">${bold(y[0])}</p>${y[1].map((t, i) => `<button class="opt" data-act="ians:${i}">${esc(t)}</button>`).join('')}<div id="ex" aria-live="polite"></div>`, '', 'ask'];
    return ['はじめに', top(all) + `<div class="card fin"><h2 class="ok-t" style="margin-top:0">第${n}章が終わりました</h2><p>${x.q.length}問中${x.q.length - I.ng.length}問、一度で正解しました。</p>${last ? '<p>「はじめに」はこれで終わりです。次は、最初の分野の要点へ進みましょう。</p>' : ''}</div>` + (I.ng.length ? `<h2>間違えた問題</h2>${I.ng.map(i => `<div class="card"><p>${bold(x.q[i][0])}</p><p class="res">答え：${esc(x.q[i][1][x.q[i][2]])}</p><p class="m">${bold(x.q[i][3])}</p></div>`).join('')}<p><button class="tx" data-act="in:intro/${n}">この章を読み返す</button></p>` : ''), last ? first() : btn('in:intro/' + (+n + 1), `次の章へ<small>${esc(L[n].t)}</small>`)];
  }
  const B = { p: t => `<p>${bold(t)}</p>`, h: t => `<h3>${esc(t)}</h3>`, jt, words: l => `<dl class="words">${l.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${bold(b)}</dd></div>`).join('')}</dl>`,
    grid: (h, l) => `<table><tr>${h.map(t => `<th scope="col">${esc(t)}</th>`).join('')}</tr>${l.map(r => `<tr>${r.map(t => `<td>${bold(t)}</td>`).join('')}</tr>`).join('')}</table>`,
    tab: (l, sum) => `<table>${l.map(([a, b], j) => `<tr${sum && j === l.length - 1 ? ' class="sum"' : ''}><td>${esc(a)}</td><td class="n">${esc(b)}</td></tr>`).join('')}</table>` };
  return ['はじめに', bar(Math.round(at / all * 100)) + `<h2 style="margin-top:0">${n}. ${esc(x.t)}</h2><div class="card intro">${pg[at - 1].map(([k, ...a]) => B[k](...a)).join('')}</div>`, (+n === 1 && at === 1 && !S.intro.w ? '<p class="m">← 左右にスワイプしてもめくれます →</p>' : '') + `<div class="row ip"><button class="btn sub" data-act="${at === 1 ? 'in:intro' : `ip:${n},${at - 1}`}">戻る</button>${pg[at] ? btn(`ip:${n},${at + 1}`, '次へ') : btn('iq:' + n, `練習問題へ（${x.q.length}問）`)}</div>`, 'sw'];
},
log(){
  const rate = a => { const [c, k] = a.reduce((t, o) => [t[0] + o.c, t[1] + o.k], [0, 0]); return c ? Math.round(k / c * 100) + '%' : '−'; }, recs = k => UNITS.filter(x => x.kind === k && S.items[x.id]).map(x => S.items[x.id]);
  const days = dayList(), near = days.filter(d => d > today() - 30).map(d => S.days[d]), weak = weakAll(), why = WHYS ? ALLS.flatMap(p => [S.sets[p.id], (S.sets[p.id] || {}).z].filter(o => o && o.s != null).flatMap(o => Object.values(o.w || {}))) : [];
  return ['記録', '<h2>日ごとの記録</h2>' + dayBox(days.slice(0, 3)) + more(days.length > 3, 'days', `全部の日を見る（${days.length}日）`)
    + '<h2>分野ごとの進み具合</h2>' + list([link('fields', '全部の分野を見る', `定着${some()} ${gain(inR(UNITS))[0]}／${gain(inR(UNITS))[3]}問`, gain(inR(UNITS)))])
    + '<h2>間違いの多い問題</h2>' + (weak.length ? list(weak.slice(0, 3).map(row)) + more(weak.length > 3, 'misses', `全部見る（${weak.length}問）`) : '<div class="card"><p class="m">間違えたものがあると、ここに表示します。</p></div>')
    + `<h2>学び方ごとの記録</h2><div class="card"><table><tr><th>学び方</th><th class="n">回数</th><th class="n">正答率</th></tr>${KS.map(k => `<tr><td>${KIND[k]}</td><td class="n">${recs(k).reduce((t, o) => t + o.c, 0)}</td><td class="n">${rate(recs(k))}</td></tr>`).join('')}${[['総合問題', [...SETS, ...PAST.filter(p => p.own)]], ['過去問', PAST.filter(p => !p.own)]].filter(x => x[1].length).map(([t, l]) => `<tr><td>${t}</td><td class="n">${l.filter(p => (S.sets[p.id] || {}).s != null).length}／${l.length}問</td><td class="n">−</td></tr>`).join('')}</table><p class="m" style="margin-top:8px">${near.some(x => x.c) ? `最近30日の正答率は、${rate(near)}です。` : ''}${KS.some(k => 'jc'.includes(k)) ? '答えを見ずに、一度で正解したときに数えます。' : '一度で正解したときに数えます。'}${KS.includes('k') ? '暗記カードは、「もう一度」のほかを選んだときに数えます。' : ''}</p>${why.length ? `<p class="m">書けなかった理由：${Object.entries(WHY).map(([k, t]) => [t, why.filter(x => x === k).length]).filter(x => x[1]).map(([t, n]) => `${t} ${n}`).join('、')}（${[...LONG].reverse().join('・')}の、前回の採点）</p>` : ''}</div>`
    + '<p><a class="go tap" href="#/set/data">エクスポート・インポート・削除</a></p>'];
},
days: () => ['日ごとの記録', dayBox(dayList())],
misses: () => ['間違いの多い問題', weakAll().length ? list(weakAll().map(row)) : '<div class="card"><p class="m">間違えたものがあると、ここに表示します。</p></div>'],
fields: () => ['分野ごとの進み具合', `<p class="m">${KS.length > 1 ? names(KS, 'と') + 'を合わせた数です。' : ''}${some() ? lvs() + 'だけを数えています。' : ''}分野を押すと、中身を全部見られます。</p>` + legend + NINE + fields()],
set: () => ['設定', `<h2 class="sec">表示</h2><div class="card">${item('外観モード', '<div id="lookbox">' + lookBox() + '</div>', '「自動」は、端末の設定に合わせます。')}${item('文字の大きさ', '<div id="sizebox">' + sizeBox() + '</div>', 'このサイトのほかのアプリにも、同じ大きさが使われます。')}</div>
  <h2 class="sec">練習</h2><div class="card">${item('試験日', `<input type="date" id="exam" aria-label="試験日" value="${EXAM.pick(S.exam, today()).date}">`, `<span id="examnote" tabindex="-1">${EXAM.note(S.exam, today())}</span><br>公告が出たら、${NAME}の試験日を選んでください。次の復習が試験の後になるときは、試験の前に、最後の確認を入れます。`)}</div>
  <h2 class="sec">時間制限</h2><div class="card">${KS.map(k => `<div class="it" id="t_${k}">${timeBox(k)}</div>`).join('')}<p class="m">「ゆっくり・標準・速い」は、問題の長さに合わせて1問ごとに時間が変わります。「指定」は、どの問題も同じ時間になります。時間を過ぎても最後まで解けますが、正解しても「難しい」として記録します。変えた時間は、次の問題から使います。</p></div>
  <p class="mid"><button class="tx" data-act="reset">設定を初期値に戻す</button></p>
  <h2 class="sec" id="data">学習記録</h2><p id="msg" class="res ok-t" role="status"></p><div class="card"><div class="it"><h3>別の端末に移す</h3><p class="m">記録は、この端末のブラウザの中だけに保存します。機種を変えるときや、記録が消えたときのために、ときどきエクスポートしておいてください。移すときは、そのファイルを新しい端末でインポートします。</p>
  <div class="acts">${btn('export', 'エクスポート', 1)}${btn('pickfile', 'インポート', 1)}</div><p class="m" id="exs" style="text-align:right">${expStatus()}</p><input type="file" id="file" accept=".json,application/json,text/plain" hidden>
  <div id="im" aria-live="polite"></div></div>
  <div class="it"><h3>学習記録を削除</h3><p class="m">回数、復習の予定、採点をすべて消します。直前の記録は1つだけ残り、「前に戻す」で戻せます。設定は残ります。</p><div class="acts">${(u => u && clean(u.state) ? btn('undo', `${u.kind === '削除' ? '削除' : 'インポート'}の前に戻す<small>${esc(stamp(num(u.at, 0, 1e14)))}</small>`, 1) : '')(parse(get(KEY + 'Undo')))}<button class="btn sub red" data-act="del">削除する</button></div></div></div>
  ${list([link('howto', '使い方'), link('about', 'このアプリについて')])}`],
howto: () => ['使い方', `<div class="card"><ul><li><b>進め方</b>：1つの分野を、${['要点', ...KS.map(k => KIND[k]), ...(SETS.length ? ['総合問題'] : [])].join(' → ')}の順に進めます。ホームの「今の分野」のボタンを押していけば、この順に出ます。</li><li><b>要点の問題</b>：要点は、1項目読むたびに、やさしい問題で理解を確かめます。間違えた問題は、最後にもう一度出ます。途中で閉じても、続きから始まります。復習と定着の回数には入りません。</li>${RK ? `<li><b>重要度</b>：Aは、公表された過去${SUB.rounds}回の試験のうち、${RK.a}回以上で出た論点の問題です。Bは、${RK.a - 1 > RK.b ? `${RK.b}〜${RK.a - 1}` : RK.b}回出た論点と、ほかの論点の前提になる基本の問題です。Cは、それ以外です。それまで出ていない論点が出ることもあるので、Cは「出ない」ではなく「後回しにしてよい」という意味です。</li><li><b>重要度で絞り込む</b>：ホームのA・B・Cは、押すたびに付いたり外れたりします。一覧、まとめて解く問題、今日の復習、今日の目安が、選んだ重要度だけになります。記録は消えません。総合問題の重要度は、中心になる論点のうち、いちばん高いものです。${KAKO.length ? `過去問${MOCK.length ? 'と予想問題' : ''}には効きません。` : ''}</li>` : ''}${PACE.how(names(KS, 'と'), LAST)}${KS.includes('k') ? '<li><b>暗記カード</b>：空欄に入る言葉を思い出してから、押して確かめます。全部の空欄を開くか、「すべての答えを見る」を押した後に、「もう一度・難しい・正解・簡単」から選びます。押し間違えたときは、次の問題に出る「前の評価を直す」で、1つ前だけ直せます。</li>' : ''}${KS.includes('j') ? `<li><b>仕訳の入れ方</b>：「科目」を押すと、下に候補が出ます。選ぶと電卓に変わるので、金額を入れて「答えに入れる」を押します。行が足りないときは「行を足す」、仕訳がいらないと思うときは「仕訳なし」を押します。行の順番は、正誤に関係しません。</li>` : ''}${KS.some(k => 'jc'.includes(k)) ? `<li><b>数値</b>：${names(KS.filter(k => 'jc'.includes(k)), 'と')}は、解くたびに数値が変わります。答えではなく、考え方を覚えるためです。</li>` : ''}${SRS.how(KS.includes('k') && KS.length > 1, [KS.includes('j') && 'ヒントを見て正解したもの', '時間制限を過ぎて正解したもの'].filter(Boolean).join('と、'))}${KS.includes('c') ? `<li><b>計算</b>：全部の段階を一度で正解したときだけ、正解に数えます。</li>` : ''}${PAST.length ? `<li><b>過去問</b>：「解く」の「過去問」から、1問ずつでも、${SUB.mins / 60}時間の時計で1回分を通しても解けます。${PAST.some(p => p.f.some(isW)) ? '文で答える問題は、下の欄に書くと、必要な言葉があるかを調べて、「書けた・一部・書けなかった」を仮に選びます。文の意味は読めないので、答えの例と見比べて、違うものは選び直してください。問1や⑴などの見出しを付けて書くと、その中だけを調べます。書かずに、自分で選ぶこともできます。' : ''}全部の問を採点すると、「得点の目安」が出ます。${PAST.some(p => p.f.some(x => typeof x[1] === 'string')) ? `${SUB.pick || '言葉'}は記号の一覧から選び、金額は電卓で入れます。` : ''}</li>` : ''}${ALLS.some(onlyW) ? `<li><b>構成だけ</b>：文だけで答える問題では、「構成だけ」も選べます。使う決まりと結論だけを、短い時間で書き出す練習です。記録は、答案を書いたときとは別に残ります。</li>` : ''}${WHYS && ALLS.some(p => p.f.some(isW)) ? `<li><b>書けなかった理由</b>：文で書く答えに「一部」か「書けなかった」を選ぶと、理由を選べます。「覚えていなかった」を選んだものは、覚え直すカードを、その画面と「復習」に出します。</li>` : ''}${BOX.length ? `<li><b>答えの欄</b>：${BOX.join('・')}では、画面の下にあります。上のつまみを指で動かすと、大きさが変わり、問題を見ながら答えを入れられます。金額の欄を押すと、答えの欄がその欄と電卓だけになり、問題は上に残ります。${PAST.length ? '過去問では、問題文の緑の番号を押すと、その答えの欄へ移ります。' : ''}スマホを横にすると、左に問題、右に答えの欄と電卓が並びます。</li>` : ''}${LONG.length ? `<li><b>時計</b>：${[...LONG].reverse().join('・')}を開くと、先に「時間を計って始める」が出ます。残り時間は画面の上に出て、押すと止まり、もう一度押すと動きます。ほかの画面へ移ると自動で止まり、戻ると続きから始められます。問題を開いたままアプリを閉じている間は、時計が進みます。</li>` : ''}${LONG.length ? `<li><b>目次</b>：長い問題では、画面の上に、今見ている所が出ます。押すと目次が開き、ほかの所へ移れます。移った後にもう一度開くと、いちばん上の行で、元の場所に戻れます。</li>` : ''}${KS.some(k => 'jc'.includes(k)) || LONG.length ? `<li><b>電卓</b>：税理士試験に持ち込める電卓と同じ範囲の機能です。損失などのマイナスは、数字を入れた後に「±」を押します。計算の途中で「答えに入れる」を押すと、計算した結果が入ります。打った式は、電卓の上と、答えの欄の下に残ります。欄をもう一度押すと、続きから足し引きできます。本番の電卓では、式は残りません。</li>` : ''}${LONG.length ? `<li><b>メモ</b>：答えの欄を開くか、電卓を出すと、右上に「メモ」が出ます。途中の計算や、後で戻る所を、問題ごとに書いておけます。${KS.some(k => 'jc'.includes(k)) ? '長い資料は、上から順に読み、出てきた科目の欄に足し引きしていくと、スマホだけで解けます。' : ''}</li>` : ''}<li><b>開くブラウザ</b>：いつも同じ端末の Safari か Chrome で開いてください。LINE などのアプリの中で開くと、記録が別になります。</li><li><b>記録の控え</b>：ブラウザによっては、1週間ほど開かないと、記録が自動で消えることがあります。しばらく使わないときは、先に設定の「学習記録」でエクスポートしてください。</li></ul></div>`],
about: () => ['このアプリについて', `<div class="card"><ul><li>税理士試験「${NAME}」の学習用です。国税庁や試験の実施機関とは関係ありません。</li>${SUB.about.map(t => `<li>${t}</li>`).join('')}<li>学習記録を、外部に送ることはありません。</li><li>一度開いておけば、電波がない所でも使えます。</li></ul></div><p class="m">参考：${SUB.links.map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener">${esc(t)}</a>`).join('、')}</p>`]
};

/* ---------- 画面の切りかえ ---------- */
const TAB = { home: 'home', review: 'home', set: 'home', howto: 'home', about: 'home', learn: 'learn', intro: 'learn', points: 'learn', point: 'learn', days: 'log', misses: 'log', fields: 'log', field: 'log', solve: 'solve', units: 'solve', sets: 'solve', sogo: 'solve', kakos: 'solve', kako: 'solve', log: 'log' };
const UP = { review: 'home', set: 'home', howto: 'set', about: 'set', intro: 'learn', points: 'learn', point: 'points', days: 'log', misses: 'log', fields: 'log', field: 'fields', units: 'solve', sets: 'solve', sogo: 'sets', kakos: 'solve', kako: 'kakos' };
const tabOf = (k, a) => k === 'units' && a === 'k' ? 'learn' : TAB[k];   // 暗記カードだけは「覚える」の中
let I = null, cur = '', moved = false, slide = 0, keep = {}, resume = false; const pos = {}, trail = [], calm = matchMedia('(prefers-reduced-motion:reduce)');   // keep: 下のメニューごとの、途中の練習。ほかのメニューから戻ったときに続きを出す。{ h:画面, trail:戻る先を覚えるための、通った順 }
// 画面のリンクを新しいタブで開いたときなど、住所の # の後ろに画面があれば、履歴に移して住所から消す
const at = () => { if(/^#\//.test(location.hash)) history.replaceState({ h: location.hash.slice(2) }, '', location.pathname + location.search); return history.state && history.state.h || 'home'; };
const go = h => { if(at() === h) draw(true); else { history.pushState({ h }, ''); draw(); } }, live = () => cur === 'run' && run && run.i < run.ids.length;
/* 要点を1項目ずつ読み、読んだらすぐ、その項目の問題に答える。D.p は points と同じ並びの [[問い, 選択肢（1つ目が正解）, 理由]]。R：n 今の項目、i 何問目か（null は本文）、ng 間違えた問題（最後にもう一度出す）、got 初めに答えたときの正誤、ord 選択肢の並び、pick 選んだもの。S.rd[分野] は、続きから始めるための [終えた項目の数, '項目-問題'（間違えたもの）, …] */
let R = null; const askR = () => R.n < DATA.f[R.f].p.length ? DATA.f[R.f].p[R.n][R.i] : DATA.f[R.f].p[R.ng[0][0]][R.ng[0][1]], ordR = () => { R.pick = null; R.ord = shuffle(askR()[1].map((_, i) => i)); };
function pointStep(f, D, k){ if(!R || R.f !== f) { const [n, ...w] = S.rd[f] || [0], got = {}; D.p.slice(0, n).forEach((q, i) => q.forEach((_, j) => { got[i + '-' + j] = !w.includes(i + '-' + j); })); R = { f, n, i: null, ng: w.map(x => x.split('-').map(Number)), got }; if(n >= D.points.length && w.length) ordR(); }
  const N = D.points.length, re = R.n >= N, no = re && R.ng.length ? R.ng[0][0] : R.n, bar = `<div class="pg pn" role="img" aria-label="${N}項目のうち${Math.min(R.n, N)}項目が終わりました">${D.points.map((_, i) => `<i class="${i < R.n ? 'd' : i === R.n ? 'c' : ''}"${i === R.n ? ` style="--p:${R.i == null ? 30 : 70}%"` : ''}></i>`).join('')}</div>`;
  if(re && !R.ng.length) return ['要点', bar + `<div class="card fin"><h2 class="ok-t" style="margin-top:0">${N}項目を読み終えました</h2><p>${Object.keys(R.got).length}問のうち、${Object.values(R.got).filter(Boolean).length}問が1回で正解でした。${Object.values(R.got).includes(false) ? '間違えた問題も、解き直して正解しました。' : ''}</p></div><p><button class="tx" data-act="pall:${f}">要点を一覧で読み返す</button></p>${(D.w || []).length ? '<p class="m">一覧の終わりに、答案に書く文があります。</p>' : ''}`, k ? btn(`practice:${f},${k}`, KIND[k] + (k === 'k' ? 'へ進む' : 'の練習へ進む')) : ''];
  const [h, b] = D.points[no], top = `<p class="qh m"><span>${fname(f)}</span><span>${re ? '間違えた問題をもう一度' : `${R.n + 1}／${N}項目`}</span></p>`, body = `<div class="card">${rf(b)}</div>`;
  if(R.i == null && !re) return ['要点', bar + top + `<h2 style="margin-top:0">${R.n + 1}　${esc(h)}</h2>${rankLine(f, R.n)}${!R.n && D.why ? `<div class="card"><h3>趣旨</h3>${D.why.map(x => `<p>${rich(x)}</p>`).join('')}</div>` : ''}${body}<p><button class="tx" data-act="pall:${f}">全部の項目を一覧で読む</button></p>`, (R.n ? x => `<div class="row ip"><button class="btn sub" data-act="pprev">前の項目</button>${x}</div>` : x => x)(btn('pask', `確かめる（${D.p[R.n].length}問）`))];
  const [q, o, ex] = askR(), on = R.pick != null, ok = R.pick === 0, last = re ? R.ng.length < 2 && ok : R.i + 1 >= D.p[R.n].length;
  return ['要点', bar + top + `<p class="m">${no + 1}　${esc(h)}</p><p class="q">${bold(q)}</p>${R.ord.map(i => `<button class="opt${on && !i ? ' ok' : on && i === R.pick ? ' ng' : ''}" data-act="pans:${i}"${on ? ' disabled' : ''}>${on && !i ? `<small>${ok ? '選んだ答え・正しい答え' : '正しい答え'}</small>` : on && i === R.pick ? '<small>選んだ答え</small>' : ''}${esc(o[i])}</button>`).join('')}<div id="ex" aria-live="polite">${on ? `<div class="card"><p class="res ${ok ? 'ok-t' : 'ng-t'}">${ok ? '正解です' : '不正解です'}</p><p>${rich(ex)}</p>${ok || re ? '' : '<p class="m">この問題は、最後にもう一度出ます。</p>'}</div>${ok ? '' : `<details class="card pb"><summary>要点の本文を見る</summary>${rf(b)}</details>`}` : ''}</div>`,
    on ? btn('pnext', last ? (re ? '結果を見る' : R.n + 1 < N ? '次の項目へ' : R.ng.length ? '間違えた問題をもう一度' : '結果を見る') : '次の問題へ') : '', 'ask']; }
// 解いている途中の問題で、読んでいた所。ほかの画面へ移っても、アプリを閉じても残す（記録のファイルには入れない）
let mid = false; const spotAt = h => (parse(get(KEY + 'Spot')) || {})[h] || 0, markSpot = () => { if(!cur || cur === 'run') return; const o = parse(get(KEY + 'Spot')) || {}, y = mid ? Math.round($('#main').scrollTop) : 0; if((o[cur] || 0) === y) return; if(y) o[cur] = y; else delete o[cur]; put(KEY + 'Spot', JSON.stringify(o)); }, offSpot = l => { const o = parse(get(KEY + 'Spot')) || {}; l.forEach(h => delete o[h]); put(KEY + 'Spot', JSON.stringify(o)); };
function draw(top){
  if($('#sheet').open) $('#sheet').close();
  let h = at(), [k, a, b] = h.split('/'); if(k !== 'set') fitExam();
  if(k === 'sogo' && cur !== h && trail.at(-1) !== h && !resume){ const o = S.sets[a]; if(o && o.b && o.z && o.z.f && o.z.d < today()) delete o.b; }   // 前の日に「構成だけ」を終えた問題は、「答案を書く」から始める
  let r = Object.hasOwn(P, k) ? P[k](a, b) : null; if(!r){ h = k = 'home'; r = P.home(); history.replaceState({ h }, ''); }
  if(cur && cur !== h){ pos[cur] = $('#main').scrollTop; if(trail.at(-1) !== h){ if(trail.at(-2) === h) trail.pop(); else trail.push(h); } } else if(!trail.length) trail.push(h);
  markSpot(); Clk.leave(cur); const same = cur === h, back = !same && !top && pos[h] && moved === 'back', y = $('#main').scrollTop; cur = h; Clk.move();
  $('#ttl').textContent = r[0]; if(k === 'home') $('#ttl').innerHTML = `<a href="../zeirishi/">税理士試験</a> / <span>${esc(r[0])}</span>`;   // 科目の一覧へ戻る道
  document.title = (k === 'home' ? '' : r[0] + '｜') + NAME; V.innerHTML = r[1]; V.className = r[3] || ''; act(r[2]); Ans.set(r[4]); document.body.classList.toggle('solve', !!r[4] || r[3] === 'ask' || live() && !run.stop); panel(null); tie();
  $$('.kk td').forEach(t => { if(/^[△▲\d,]+円$/.test(t.textContent.trim())) t.classList.add('yen'); });   // 金額の「円」だけが、次の行に落ちないようにする
  $$('.kk table:not(.wd)').forEach(t => { if(!t.offsetWidth || !t.querySelector('.yen')) return; const c = getComputedStyle(t.parentNode), em = parseFloat(getComputedStyle(t).fontSize); if(t.offsetWidth > t.parentNode.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight) + .5 || [...t.querySelectorAll('td:not(.yen)')].some(e => e.textContent.trim().length > 3 && e.offsetWidth < em * 3.5)) t.classList.add('wd'); });   // それで表がはみ出すか、ほかの列が縦に割れるときは、横に動かせる表にする
  $$('.wd').forEach(t => { if(t.scrollWidth > t.clientWidth + 1){ t.classList.add('mv'); t.tabIndex = 0; t.insertAdjacentHTML('beforebegin', '<p class="m mvt">表は横に動かせます →</p>'); } }); toc();   // 目次は、案内の文を足した後の高さで、出すかを決める
  $('#back').textContent = k === 'intro' && a ? '‹ 一覧' : '‹ 戻る'; $('#back').hidden = ['home', 'learn', 'solve', 'log'].includes(k); $('#gear').hidden = k === 'set';
  const tab = k === 'run' ? run.tab : tabOf(k, a); $$('nav a').forEach(x => x.hash === '#/' + tab ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current'));
  for(const t in keep) if(keep[t].h === 'run' && !(run && run.i < run.ids.length)) delete keep[t];
  if(live() || k === 'sogo' && !sheetOf(by(ALLS, a)).f){ const was = Object.values(keep).find(o => o.h === h); for(const t in keep) if(keep[t].h === h) delete keep[t]; if(resume && was) trail.splice(0, trail.length, ...was.trail); keep[tab] = { h, trail: [...trail] }; } else if(TAB[k] === k){ delete keep[tab]; trail.splice(0, trail.length, k); }
  resume = false; mid = k === 'sogo' && !!r[4] && !$('#v .begin'); $('#main').scrollTop = $('#v .begin') ? 0 : same && !top ? y : mid && !same ? spotAt(h) : back ? pos[h] : 0; if(k === 'set' && a === 'data' && !back) toData();
  if(T) stopT(); T = live() && !run.stop && !run.q.done && !(run.q.shown && run.q.k + 1 === run.q.steps.length) ? run.T : null; goT(); keepRun();
  if(slide){ if(k === 'intro' && !calm.matches && V.animate) V.animate([{ transform: `translateX(${slide * 48}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 200, easing: 'ease-out' }); slide = 0; }
  if(k === 'intro'){ if(!S.intro.s && a){ S.intro.s = true; save(); } if(b === 'q' && I.pick != null) A.ians(I.pick); }
  if(moved && !same) $('#ttl').focus({ preventScroll: true }); moved = true;
}
const redraw = () => { const m = $('#main'), y = m.scrollTop; draw(true); m.scrollTop = y; }, toData = () => { $('#main').scrollTop += $('#data').getBoundingClientRect().top - boxM().top - 16; };

/* ---------- 下に出す欄：科目（#pal）か電卓（#den）の片方 ---------- sel: 入れている仕訳の [側, 行, 0 科目・1 金額]、tg: 答えを入れる欄 */
const dn = Den.make(); let sel = null, tg = null; const inputs = () => $$(':is(#v,#ab) label.in input:not([disabled])'), val = t => { t = String(t || '').replace(/,/g, '').replace('△', '-'); return /^-?\d+(\.\d+)?$/.test(t) ? +t : null; };
const face = () => { const t = Den.text(dn); $('#dv').textContent = t; $('#dv').classList.toggle('long', t.length > 9); $('#dm').textContent = Den.marks(dn); $('#dx span').textContent = Den.show(dn); };
// 電卓を初めに戻す。e：入れる欄。前に入れた答えがあれば、打った式と一緒に呼び出し、続きから計算できるようにする
const fresh = e => { Object.assign(dn, Den.make(), { m: dn.m, r: dn.r }); const v = e && val(e.value); if(v != null) Object.assign(dn, { t: String(v), end: true, x: ((cur === 'run' ? run.q.x : sheet().x) || [])[boxes().indexOf(e)] || '' }); face(); };
// 答えと一緒に、式を残す
const keepX = (o, i) => { const a = o.x || [], x = Den.done(dn); if(!x && !a[i]) return; a[i] = x; o.x = Array.from(a, t => t || ''); };
function panel(p){ $('#den').hidden = p !== 'den'; $('#pal').hidden = p !== 'pal'; document.body.classList.toggle('pad', !!p); $$('.ln .on,input.tg').forEach(e => e.classList.remove('on', 'tg')); if(p === 'den') fresh(); if(!p){ sel = tg = null; Ans.one(null); } }
function cell(k, n, w){ if(!$(`[data-act="cell:${k},${n},${w}"]`)) redraw(); panel(w ? 'den' : 'pal'); sel = [k, n, w]; tg = null; const e = $(`[data-act="cell:${k},${n},${w}"]`); e.classList.add('on');
  if(!w){ $('#ph').textContent = (k === 'd' ? '借方（左）' : '貸方（右）') + 'の科目を選ぶ'; $('.ps').innerHTML = run.q.sel.map((x, i) => `<button data-act="pick:${i}">${esc(x)}</button>`).join(''); $('#pal').scrollTop = 0; } seat(e); }
function aim(e){ if($('#den').hidden) panel('den'); else { $$('input.tg').forEach(x => x.classList.remove('tg')); } sel = null; tg = e; fresh(e); e.classList.add('tg'); const i = boxes().indexOf(e); Ans.one(e, spots[i] && '問題の' + spots[i].n + 'を見る'); seat(e); const f = cur === 'run' && $('#v .card table'); if(f){ const m = $('#main'), b = boxM(), r = f.getBoundingClientRect(); if(r.bottom > b.bottom || r.top < b.top) m.scrollTop += r.top - b.top - 14; } }   // 計算は、数字の表が見える所まで動かす
const boxes = () => $$(':is(#v,#ab) label.in :is(input,select)'), toField = e => { if(e.matches('input')) return aim(e); panel(null); Ans.pick(e); seat(e); e.focus({ preventScroll: true }); }; Ans.onShut(() => panel(null));
// 過去問の問題文の番号（①など）と、答えの欄を結ぶ。同じ番号が何度も出るときは、問1・問2の中で、表の中のものを先に、出た順に結ぶ
let spots = []; const QS = [...'⑴⑵⑶⑷⑸⑹⑺⑻⑼⑽⑾⑿⒀⒁⒂⒃⒄⒅⒆⒇'];
function tie(){ spots = []; const k = $('#v .kk'), p = cur.startsWith('sogo/') && setOf(); if(!k || !p || sheet().f) return; const secs = [[]], starts = Object.keys(p.g || { 0: 1 }).map(Number), used = {}, plan = [];
  for(const e of k.children){ if(e.matches('h3.big') && secs.at(-1).length) secs.push([]); secs.at(-1).push(e); }
  const first = (e, x) => e.firstChild && e.firstChild.nodeName === 'B' && e.firstChild.textContent === x, isQ = (e, x) => first(e, x) || e.matches('h3') && e.textContent === '設問' + x, anyQ = e => QS.some(x => isQ(e, x));
  const finds = (l, c) => l.flatMap(e => { const o = [], T = document.createTreeWalker(e, 4); while(T.nextNode()) for(const x of T.currentNode.data.matchAll(/[（［]([①-⑳㉑-㉟㊱-㊿⑴-⒇Ａ-Ｄア-カ])[）］]/g)) if(x[1] === c) o.push([T.currentNode, x.index + 1, !!e.closest('table')]); return o; });
  p.f.forEach(([t], i) => { const g = starts.filter(x => x <= i).length - 1, sec = secs.length === starts.length ? secs[g] : secs.flat(), m = (t.match(/[①-⑳㉑-㉟㊱-㊿]/) || [])[0], c = m || (t.match(/^[⑴-⒇](?= )|[Ａ-Ｄア-カ]$/) || [])[0], q = (t.match(/^[⑴-⒇]/) || [])[0];
    // 「⑷①」のような欄は、まず⑷の中の表の（①）、次に⑷の中の①の行、なければ、同じ問の中のほかの（①）に結ぶ
    const k = q ? sec.findLastIndex(e => isQ(e, q)) : -1, z = k < 0 ? -1 : sec.findIndex((e, j) => j > k && anyQ(e)), own = k < 0 ? [] : sec.slice(k, z < 0 ? undefined : z);
    if(m && own.length){ const w = finds(own, m).filter(x => x[2]); if(w.length) return plan.push([i, m, w[0]]); const e = own.find(e => first(e, m)); if(e) return spots[i] = { n: m, e }; }
    if(c){ const w = finds(sec, c), l = w.filter(x => x[2]).length ? w.filter(x => x[2]) : w, id = g + c, n = used[id] = (used[id] ?? -1) + 1; if(l.length && (n < l.length || !q)) return plan.push([i, c, l[Math.min(n, l.length - 1)]]); }
    if(own.length) return spots[i] = { n: q, e: own[0] }; if(m){ const e = sec.find(e => e.textContent.includes(m)); if(e) spots[i] = { n: m, e }; } });
  // 1つの文の中に番号が並ぶときは、後ろから切り分ける（前の位置がずれないように）。かっこと番号は、別の行に分かれないようにまとめる。同じ番号の2つ目の欄（科目と金額など）は、同じ場所に結ぶ
  const done = []; for(const [i, m, [t, x]] of plan.sort((a, b) => b[2][1] - a[2][1] || a[0] - b[0])){ const d = done.find(d => d[0] === t && d[1] === x); if(d){ spots[i] = { n: m, e: d[2] }; continue; } const r = t.splitText(x - 1); r.splitText(3); const w = document.createElement('span'), b = document.createElement('button'); w.className = 'nw'; b.className = 'mk'; b.dataset.act = 'fld:' + i; b.setAttribute('aria-label', m + 'の答えの欄へ'); r.replaceWith(w); w.append(r.data[0], b, r.data[2]); b.append(m); done.push([t, x, b]); spots[i] = { n: m, e: b }; }
  counted(); }
// 目次に並べる見出し。問1・問2 → 【資料】など → 表の名前と、資料の中の番号、の順に段を下げる
function toc(){ const p = cur.startsWith('sogo/') && setOf(), k = $('#v .card.intro'); if(!p || !k) return Toc.set(''); const l = [], q = !!$('#v .kk h3.big'); const all = [...k.querySelectorAll('h3,p[class^=l]')], first = all.findIndex(e => e.matches('h3') && /資料/.test(e.textContent)), plain = first < 0 || !all.slice(first).some(e => e.matches('p'));   // plain：資料の中に番号がない問題（理論など）。問いの⑴⑵を並べる
  let deep = plain, lv = '';   // lv：その資料でいちばん上の番号の段
  for(const e of all){ const t = e.textContent.replace(/\s+/g, ' ').trim();
    if(e.matches('p')){ const n = e.querySelector('b'); if(!deep || !n || (plain ? !/^[⑴-⒇]/.test(n.textContent) : lv && e.className !== lv)) continue; lv = e.className; const x = e.innerHTML.split('<br>')[0].replace(/<b>.*?<\/b>/, '').replace(/<[^>]*>/g, ''); l.push({ e, t: n.textContent + ' ' + x, s: n.textContent + ' ' + x, d: q + 1 }); continue; }
    const m = t.match(/^[【（［](.+?)[】）］]\s*(.*)$/), big = e.matches('.big'), ask = !m && /^(設問|答えること)/.test(t); if(big || m){ deep = plain || !big && /資料/.test(m[1]); lv = ''; } if(ask) lv = '';   // 設問は、資料と同じ段に並べる
    l.push(big ? { e, t, s: t.replace(/（.*/, ''), d: 0 } : m ? { e, t: (m[1] + ' ' + m[2]).trim(), s: m[1], d: +q } : { e, t, s: t, d: ask ? +q : q + 1 }); }
  const an = $('#an'); if(an) l.push({ e: an, t: '答え', s: '答え', d: 0 }); Toc.set(cur, l, k); }
const counted = () => { const p = setOf(), o = sheetOf(p); (l => Ans.count(l.length ? `${l.filter(i => o.v[i]).length}／${l.length}` : ''))(p.f.map((_, i) => i).filter(i => !isW(p.f[i]))); };
const sums = l => { const m = new Map(); l.filter(x => x[0] || x[1] !== '').forEach(([a, v]) => m.set(a, (m.get(a) || 0) + (+v || 0))); return m; };
// 仕訳の採点。同じ科目を2行に分けても、行の順番が違っても、合計が合っていれば正解にする
function finish(){ const q = run.q; q.ok = {}; q.good = !q.see; for(const k of 'dc'){ const w = sums(q[k]), g = sums(q.r[k]); q.ok[k] = q.r[k].map(([a, v]) => a ? g.get(a) === w.get(a) : v === ''); if(w.size !== g.size || [...w].some(([a, v]) => g.get(a) !== v)) q.good = false; }
  stopT(); q.done = true; result(!q.good ? 0 : q.h || run.T && run.T.over ? .5 : 1); panel(null); redraw(); bottom('#ex'); focusOn('#ex .res'); }
function shown(t){ const q = run.q; q.shown = t; if(q.k + 1 === q.steps.length){ stopT(); result(q.miss ? 0 : run.T && run.T.over ? .5 : 1); } redraw(); bottom('#ex'); focusOn('#ex .res'); }

/* ---------- 小窓 ---------- */
let paused = null;
function openSheet(){ const k = live() ? run.q.kind : ''; paused = T && T.end && !T.over ? T : null; if(paused) stopT();
  $('#sh1').textContent = '設定'; $('.sb').innerHTML = `<div class="card">${k ? `<div class="it"><div id="t_${k}">${timeBox(k)}</div><p class="m">変えた時間は、次の問題から使います。</p></div>` : ''}${item('文字の大きさ', '<div id="sizebox">' + sizeBox() + '</div>', '')}${item('外観モード', '<div id="lookbox">' + lookBox() + '</div>', '')}</div><p style="margin:0"><a class="go" href="#/set">すべての設定</a></p>`; $('#sheet').showModal(); $('#sh1').focus(); }
function openFields(){ const p = READY.find(f => f.id === S.pin && open1(f)), row = (v, t, m, on, off) => `<button data-act="pin:${v}" aria-pressed="${on}"${off ? ' disabled' : ''}><span class="t"><b>${t}</b><span class="m">${m}</span></span>${on ? CK : ''}</button>`;
  $('#sh1').textContent = '分野を変える'; $('.sb').innerHTML = `<div class="list pin">${row('', '自動', ONE ? '上から順番に進めます' : '基礎から順番に進めます', !p)}${READY.map(f => { const s = stepsOf(f.id), x = s.reduce((t, y) => t + y[3], 0), y = s.reduce((t, y) => t + y[4], 0); return row(f.id, esc(f.name), !has1(f.id) ? '選んだ重要度の問題なし' : x >= y ? 'ひととおり終わりました' : x ? `${x}／${y}まで進みました` : 'まだ始めていません', p === f, x >= y || !has1(f.id)); }).join('')}</div><p class="m">選んだ分野が終わったら、自動に戻ります。今日の復習は、分野に関係なく出します。</p>`; $('#sheet').showModal(); $('#sh1').focus(); }
// 「はじめに」の問題。ひととおり解いた後、間違えた問題（I.re）を、正解するまでくり返す。iNow：今の問題の番号  iMore：この後に、まだ出す問題があるか
const iNow = L => I.i < L.length ? I.i : I.re[0], iMore = (L, ok) => I.i + 1 < L.length || (I.i < L.length ? I.ng.length : I.re.length - ok) > 0;
function openIntro(){ const x = S.intro, n = DATA.intro.findIndex((_, i) => !x.d.includes(i)); if(cur !== 'home' || x.off || n < 0 || $('#sheet').open) return;   // 「はじめに」の案内。アプリを開いたときに、ホームでだけ出す
  $('#sh1').innerHTML = `<small>${x.s ? '「はじめに」の続き' : esc(SUB.intro.to + 'へ')}</small>はじめに`; $('.sb').innerHTML = `<p>${x.s ? `${DATA.intro.length}章のうち${x.d.length}章が終わりました。次は、第${n + 1}章「${esc(DATA.intro[n].t)}」です。` : `${esc(SUB.intro.what)}を、${DATA.intro.length}つの短い章で学べます（約${SUB.intro.mins}分）。「覚える」の「はじめに」からも、いつでも開けます。`}</p><div class="row ip"><button class="btn sub" data-act="shut">あとで</button>${btn('in:' + (x.s ? 'intro/' + (n + 1) : 'intro'), x.s ? '続きから' : '「はじめに」を開く')}</div><p style="margin:12px 0 0;text-align:center"><button class="tx" data-act="ioff">今後は表示しない</button></p>`; $('#sheet').classList.add('ask1'); $('#sheet').showModal(); $('#sh1').focus(); }
$('#sheet').addEventListener('close', () => { $('#sheet').classList.remove('ask1'); if(paused && paused === T) goT(); paused = null; $('.sb').innerHTML = ''; });
$('#sheet').addEventListener('click', e => { const s = e.currentTarget; if(e.target !== s) return; const c = s.classList.contains('ask1'); s.close(); const a = c && document.elementFromPoint(e.clientX, e.clientY); if(a && a.closest('nav a')) a.closest('nav a').click(); });
{ const g = $('.grab'), b = $('#sheet'); let y = null; const end = e => { if(y == null) return; const d = e.clientY - y; y = null; b.style.transform = ''; if(e.type === 'pointerup' && d > 70) b.close(); };   // 上の欄を下へ引くと閉じる
  g.addEventListener('pointerdown', e => { if(!e.target.closest('button')){ y = e.clientY; g.setPointerCapture(e.pointerId); } }); g.addEventListener('pointermove', e => { if(y != null) b.style.transform = `translateY(${Math.max(0, e.clientY - y)}px)`; }); g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end); }

/* ---------- 総合問題の時計と、記録の出し入れ ---------- */
// 始めた問題か。まだなら、始める画面を先に出す。答えを入れたもの・時計があるもの・今日「始める」を押したものは、すぐに問題を出す
const begun = (p, o, y) => !!(o.f || y || S.clk && S.clk.id === p.id || S.go[goKey(p)] === today() || o.v.some(Boolean) || (o.a || []).some(Boolean)), cid = () => (cur.startsWith('kako/') ? 'y' : '') + cur.split('/')[1];
Clk.init({ get: () => S.clk, set: c => { S.clk = c; save(); }, busy: () => !!T, ours: () => /^(kako|sogo)\//.test(cur) && (S.clk.id === cid() || cur.startsWith('sogo/') && !!setOf().y && S.clk.id === 'y' + setOf().y), name: id => id[0] === 'y' ? (by(DATA.past, id.slice(1)) || {}).name || '1回分' : 'ほかの問題' });
const rest = p => PAST.filter(x => x.y === p.y && !(S.sets[x.id] || {}).f);   // 同じ回の、まだ採点していない問題
// 数か記号の答えのうち、入れていない数と、全部の数。mark1 は、1問を採点して記録する
const blank0 = (p, o) => { const v = p.f.map((_, i) => got(p, o, i)).filter((_, i) => !isW(p.f[i])); return [v.filter(x => x == null).length, v.length]; },
  mark1 = (p, o) => { o.f = true; delete o.w; autoOf(p, o).forEach((r, i) => { if(isW(p.f[i])) o.v[i] = r ? { m: '1', h: '.5', n: '0' }[r.g] : ''; }); o.v = Array.from(o.v, t => t || ''); o.s = points(p, o); o.d = today(); dayOf(today()).p++; delete S.go[goKey(p)]; };
const GOT = [['1', '書けた'], ['.5', '一部'], ['0', '書けなかった']], point1 = (p, o, i) => isW(p.f[i]) ? +(o.v[i] || 0) : +hit(p, o, i), points = (p, o) => p.f.reduce((t, _, i) => t + point1(p, o, i), 0);   // 文で書く答え（isW）は、本人が選んだ「書けた」などを点にする
/* 文で書く答えの、自動の採点（grade.js）。言葉は、答えの欄の5つ目。文だけで答える問題は、1つの答案（a の0番目）の中を、ほかは、その欄に書いた文（a の同じ番号）の中を調べる。書いていない所は null（自分で選ぶ） */
Grade.law = SUB.law || ''; const autoOf = (p, o) => p.f.map((x, i) => { const t = (o.a || [])[onlyW(p) && !p.qs ? 0 : i]; return isW(x) && x[4] && t && t.trim() ? Grade.check([onlyW(p) && !p.qs ? x[0] : ''], [x[4]], t)[0] : null; });
const found = r => r ? `<p class="m au">${r.hit.length ? `<span>見つかった言葉：${esc(r.hit.join('、'))}</span>` : ''}${r.miss.length ? `<span>見つからない言葉：<b>${esc(r.miss.join('、'))}</b></span>` : ''}</p>` : '';
const kOf = (p, i) => (p.k2 || {})[i] || p.k, got = (p, o, i) => typeof p.f[i][1] === 'string' ? o.v[i] || null : val(o.v[i]),
  hit = (p, o, i) => { const x = got(p, o, i), f = p.f[i]; return x === f[1] || (f[3] || []).includes(x); };   // f[3]：ほかの読み方の答え（過去問で、問題文が2通り以上に読めるとき）
const wipe = o => { o.f = false; o.v = []; ['a', 'x', 'memo'].forEach(k => delete o[k]); };   // もう一度解く前に、入れたものを消す
const setOf = () => by(ALLS, cur.split('/')[1]), sheet = () => { const p = setOf(), o = S.sets[p.id] || (S.sets[p.id] = { v: [], f: false }); return isB(p) ? o.z || (o.z = { v: [], f: false }) : o; };
const stamp = t => new Date(t).toLocaleString('ja-JP', { year: new Date(t).getFullYear() === new Date().getFullYear() ? undefined : 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const size = s => [Object.entries(s.items).reduce((t, [, x]) => t + x.c, 0), Object.values(s.sets).filter(x => x.s != null).length], sig = s => size(s).reduce((a, b) => a + b, 0);
const fileName = n => { const p = x => String(x).padStart(2, '0'), d = new Date(); return `${KEY}-${n}-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`; };
function download(t, n){ const a = document.createElement('a'), u = URL.createObjectURL(new Blob([t], { type: 'application/json' })); a.href = u; a.download = n; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4); }
function expMeta(){ let m = parse(get(KEY + 'Meta')); if(!m || typeof m !== 'object'){ m = { at: 0, since: Date.now(), sig: sig(S) }; put(KEY + 'Meta', JSON.stringify(m)); } const n = today() - dayNo(m.at || m.since); return [m, n, n >= 7 && sig(S) > 0 && sig(S) !== m.sig]; }   // 7日以上たち、記録が増えていたら案内する
const expOld = () => expMeta()[2], expStatus = () => { const [m, n, old] = expMeta(); return (m.at ? `最後にエクスポート：${esc(stamp(m.at))}（${n ? n + '日前' : '今日'}）` : 'まだエクスポートしていません。') + (old ? '<br><b>そろそろエクスポートしておくと安心です。</b>' : ''); };
const fileOf = f => new File([pack()], f, { type: 'application/json' }), canShare = f => !!(navigator.canShare && navigator.canShare({ files: [fileOf(f)] })), exported = f => { put(KEY + 'Meta', JSON.stringify({ at: Date.now(), since: 0, sig: sig(S), f })); if($('#exs')) $('#exs').innerHTML = expStatus(); };   // f：前回のファイルの名前
const pack = () => JSON.stringify({ ...S, exportedAt: new Date().toISOString() }), forget = () => { put(KEY + 'Spot', null); mid = false; run = null; T = null; keep = {}; keepRun(); }, swap = (kind, s) => { put(KEY + 'Undo', JSON.stringify({ kind, at: Date.now(), state: S })); S = s; forget(); save(); look(); }, toast = t => { draw(true); $('#msg').textContent = t; toData(); };
let incoming = null;
function offer(text){
  const o = parse(text), d = incoming = clean(o), at = o && Date.parse(o.exportedAt); if(d && o.range == null) d.range = S.range;   // 重要度のない、前の記録を読み込むときは、今のものを残す
  if(!d) $('#im').innerHTML = `<p>読み込めませんでした。${NAME}でエクスポートした記録かどうかを確かめてください。</p>`;
  else { const a = size(S), b = size(d); $('#im').innerHTML = `<h3>インポートする記録の確認</h3><table><tr><th></th><th class="n">今の記録</th><th class="n">このファイル</th></tr>${[['保存した日時', '−', at ? esc(stamp(at)) : '不明'], [names(KS, '・'), a[0] + '回', b[0] + '回'], ['採点した' + (LONG.at(-1) || '問題'), a[1] + '問', b[1] + '問'], ...(RK ? [['絞り込む重要度', [...S.range].join('・'), [...d.range].join('・')]] : [])].map(r => `<tr><td>${r[0]}</td><td class="n">${r[1]}</td><td class="n">${r[2]}</td></tr>`).join('')}</table><p style="margin-top:8px">今の記録と設定は、このファイルのものに置きかわります。</p>${b.some((x, i) => x < a[i]) ? '<p><b>今の記録より少ない項目があります。</b></p>' : ''}<div class="row">${btn('importNo', 'やめる', 1)}${btn('importOk', '読み込む')}</div>`; }
  bottom('#im');
}
const SETKEYS = ['look', 'exam', 'time', 'full', 'pin', 'range'], pickSet = s => Object.fromEntries(SETKEYS.map(k => [k, s[k]]));

/* ---------- 押したときの動き ---------- */
const A = {
  pask(){ R.i = 0; ordR(); draw(true); }, pback(){ R.i = null; draw(true); }, pprev(){ R.n--; R.i = null; draw(true); }, pall(f){ R = null; go('point/' + f + '/all'); }, pbeg(f){ if(S.read[f]) delete S.rd[f]; R = null; pointStep(f, DATA.f[f]); go('point/' + f); },
  pans(i){ if(R.pick != null) return; R.pick = +i; const re = R.n >= DATA.f[R.f].p.length; const id = R.n + '-' + R.i; if(!re && !(id in R.got)){ R.got[id] = !+i; if(+i) R.ng.push([R.n, R.i]); }   // 数えるのは、初めに答えたときだけ
    redraw(); bottom('#ex'); },
  pnext(){ const D = DATA.f[R.f], N = D.points.length; if(R.n >= N){ const x = R.ng.shift(); if(R.pick) R.ng.push(x); } else if(++R.i >= D.p[R.n].length){ R.n++; R.i = null; if(R.n > (S.rd[R.f] || [0])[0]) S.rd[R.f] = [R.n, ...Object.keys(R.got).filter(x => !R.got[x])]; } if(R.n >= N && !R.ng.length){ delete S.rd[R.f]; if(!S.read[R.f]) S.read[R.f] = today(); } save(); if(R.i != null || R.n >= N && R.ng.length) ordR(); draw(true); },
  to: h => go(h), up(h){ if(trail.at(-2) === h) $('#back').click(); else go(h); }, review: () => startReview('review'), miss: () => startReview('miss'), wait: () => startReview('wait'), one(id){ const h = cur === 'run' ? run.home : cur; start([id], KIND[by(UNITS, id).kind], h, h === 'home' || h === 'review' ? 'home' : id && by(UNITS, id).kind === 'k' ? 'learn' : 'solve'); },
  range(v){   // ホームの A・B・C か「加える」から。読んでいる所は動かさない
    const n = LV.filter(x => S.range.includes(x) !== (x === v)).join(''); if(!n){ $('#range p').textContent = '1つは選んでください。'; return; } S.range = n; save(); redraw(); ($(`#range [data-act="range:${v}"]`) || $('#ttl')).focus({ preventScroll: true }); },
  practice(v){ const [f, k] = v.split(','); practice(f, k, cur.startsWith('point') ? 'field/' + f : cur, k === 'k' ? 'learn' : 'solve'); },
  follow(){ const x = follow(), { home } = run; if(x) start(x.ids, `${x.f ? fname(x.f) : '全分野'}・${KIND[x.k]}`, home, x.k === 'k' ? 'learn' : 'solve', `${x.f},${x.k}`); },
  more(){ const { more: m, home, tab } = run; if(Object.hasOwn(REV, m)) startReview(m, true); else practice(...m.split(','), home, tab, 10, true); },
  step(k){ const c = course(); if(!c) return; if(k === 'points') go('point/' + c.f.id); else if(k === 's'){ const l = setsR(c.f.id); go('sogo/' + (l.find(x => (S.sets[x.id] || {}).s == null) || l[0]).id); } else practice(c.f.id, k, 'home', k === 'k' ? 'learn' : 'solve', ten1()); },
  fields: openFields, shut: () => $('#sheet').close(), pin(v){ S.pin = v; save(); redraw(); const b = $('[data-act=fields]'); if(b) b.focus({ preventScroll: true }); },
  // 暗記カード・一問一答
  full(v){ S.full = !!v; save(); run.q.open = run.q.done = false; run.q.bl = []; redraw(); },
  // 空欄を1つずつ開く。もう一度押すと隠す。全部開いたら、評価へ進む
  peek(_, b){ if(b.classList.toggle('open')) b.removeAttribute('aria-label'); else b.setAttribute('aria-label', '空欄。押すと答えが見えます'); if(run.q.open) return; run.q.bl = $$('.blank').flatMap((x, i) => x.classList.contains('open') ? [i] : []); keepRun(); if(!$('.blank:not(.open)')) A.open(); }, open(){ stopT(); const m = $('#main'), y = m.scrollTop; run.q.open = run.q.done = true; redraw(); if(m.scrollTop < y){ V.insertAdjacentHTML('beforeend', `<div style="height:${Math.ceil(y - m.scrollTop)}px"></div>`); m.scrollTop = y; } focusOn('#act h2'); },
  rate(g){ if(!run.q.open) return; result(run.T && run.T.over ? Math.min(g, .5) : +g); if(run.snap) run.snap.T = run.T; turn(); draw(true); },
  fix(){ if(!canFix()) return; const z = run.snap; unmark(); save(); run.i = z.i; newQ(); run.T = z.T; run.q.open = run.q.done = true; draw(true); focusOn('#act h2'); },
  ans(i){ const q = run.q; if(q.pick != null) return; q.pick = +i; q.good = +i === q.a; stopT(); q.done = true; result(!q.good ? 0 : run.T && run.T.over ? .5 : 1); redraw(); bottom('#ex'); focusOn('#ex .res'); },
  // 仕訳
  cell(v){ const [k, n, w] = v.split(','); cell(k, +n, +w); }, add(k){ run.q.r[k].push(['', '']); cell(k, run.q.r[k].length - 1, 0); },
  pick(i){ const [k, n] = sel; run.q.r[k][n][0] = run.q.sel[i]; redraw(); cell(k, n, 1); }, clr(){ const [k, n] = sel, l = run.q.r[k]; l.length > 1 ? l.splice(n, 1) : l[0] = ['', '']; redraw(); },
  hint(){ run.q.h = true; redraw(); seat($('#hn')); }, see(){ run.q.see = true; finish(); },
  // 正解した後に、「難しい・簡単」へ変える
  grade(g){ const z = run.snap; if(!z || z.i !== run.i || !z.g || z.g === +g) return; unmark(); result(+g); redraw(); $(`[data-act="grade:${g}"]`).focus({ preventScroll: true }); },
  none(){ const q = run.q; if([...q.r.d, ...q.r.c].some(x => x[0] || x[1] !== '') && !confirm('入力した仕訳を消して、「仕訳なし」と答えますか。')) return; q.r = { d: [['', '']], c: [['', '']] }; finish(); },
  chk(){ const q = run.q, l = [...q.r.d, ...q.r.c], say = t => { $('#ex').innerHTML = `<p class="ng-t">${t}</p>`; bottom('#ex'); }; if(l.every(x => !x[0] && x[1] === '')) return say('科目と金額を入れてください。仕訳がいらないと思うときは「仕訳なし」を押します。'); if(l.some(x => !x[0] !== (x[1] === ''))) return say('科目と金額は、両方入れてください。'); finish(); },
  // 計算
  cc(){ const q = run.q, s = q.steps[q.k], v = $$('#step input').map(e => val(e.value)); if(v.some(x => x == null)){ $('#ex').innerHTML = '<p class="ng-t">すべての欄に、答えを入れてください。</p>'; return bottom('#ex'); }
    if(v.every((x, i) => x === s[2][i][1])) return shown('正解です'); q.miss = true; keepRun(); $$('#step input').forEach((e, i) => e.classList.toggle('ng', v[i] !== s[2][i][1])); $('#ex').innerHTML = '<p class="res ng-t">赤い枠の答えを、もう一度計算してください。</p>'; bottom('#ex'); },
  cs(){ run.q.miss = true; shown('答え'); }, cn(){ const q = run.q; q.k++; q.v = []; q.x = []; q.shown = ''; draw(true); },
  qnext(){ turn(); draw(true); }, goon(){ run.stop = ''; draw(true); }, again(){ const id = run.ids[run.i]; run.ids.splice(run.i + 1, 0, id); run.i++; run.q = null; draw(true); },   // 同じ問題を、数値を変えてすぐ解き直す
  // 総合問題
  sc(){ const p = setOf(), o = sheet(), [n, m] = blank0(p, o); if(n && !confirm(n === m ? '答えが入っていません。このまま答え合わせをしますか。' : `入れていない答えが${n}個あります。答え合わせをしますか。`)) return; mark1(p, o); if(S.clk && S.clk.id === p.id) S.clk = null; save(); draw(true); $('#main').scrollTop += $('#an').getBoundingClientRect().top - boxM().top - 16; focusOn('#an'); },
  got(v){ const [i, x] = v.split(','), p = setOf(), o = sheet(); if(!o.f) return; o.v[i] = x; o.v = Array.from(o.v, t => t || ''); if(x === '1' && o.w) delete o.w[i]; o.s = points(p, o); save(); redraw(); $(`[data-act="got:${v}"]`).focus({ preventScroll: true }); },
  // 1回分をまとめて採点する。採点した後は、回の画面で、得点の目安と、問題ごとの結果を見る
  scAll(){ const id = S.clk.id.slice(1), l = rest({ y: id }), n = l.reduce((t, p) => { const o = S.sets[p.id] || { v: [] }; return t + blank0(p, o)[0] + (p.f.some(isW) && !(o.a || []).some(Boolean) ? 1 : 0); }, 0); if(n && !confirm(`入れていない答えが${n}個あります。1回分を採点しますか。`)) return;
    l.forEach(p => { const o = S.sets[p.id] || (S.sets[p.id] = { v: [], f: false }); mark1(p, o); delete o.b; }); S.clk = null; save(); if(cur !== 'kako/' + id) go('kako/' + id); else draw(true); setTimeout(() => { $('#main').scrollTop += $('#pt').getBoundingClientRect().top - boxM().top - 16; focusOn('#pt'); }, 60); },
  sr(){ const o = sheet(), a = (o.a || []).some(Boolean); if((a || o.memo) && !confirm(`${[a && '書いた文', o.memo && 'メモ'].filter(Boolean).join('と')}を消して、もう一度解きます。前回の点は残ります。`)) return; wipe(o); save(); draw(true); },   // 理由（w）は、次に採点するまで残す（覚え直すカードが、途中で消えないように）
  why(v){ const [i, k] = v.split(','), o = sheet(), w = o.w || (o.w = {}); if(w[i] === k) delete w[i]; else w[i] = k; save(); redraw(); $(`[data-act="why:${v}"]`).focus({ preventScroll: true }); },
  lack(){ const p = cur.startsWith('sogo/') && setOf(), l = p ? lackOf(p, [sheet()]) : lackAll(); start(l.slice(0, 10).map(c => c.id), '書けなかった項目', p ? cur : 'review', p ? tabOf('sogo') : 'home'); },
  // 「答案を書く」と「構成だけ」を切り替える
  mode(v){ const p = setOf(), c = S.clk && S.clk.id === p.id, o = S.sets[p.id] || (S.sets[p.id] = { v: [], f: false }); if(!!v === isB(p) || c && Clk.runs() && !confirm('計っている時計を、初めに戻します。')) return; if(c) S.clk = null; if(v) o.b = true; else delete o.b; save(); const m = $('#main'), y = m.scrollTop; draw(true); m.scrollTop = y; $(`[data-act="mode:${v}"]`).focus({ preventScroll: true }); },
  // 始める。v があれば時間を計る。1回分を通すときは、第一問を開く
  begin(v){ const id = cid(), y = cur.startsWith('kako/') && by(DATA.past, cur.split('/')[1]); if(y){ if(y.q.some(q => (S.sets[q.id] || {}).f) && !confirm('この回の前の答えを消して、計り始めます。前回の点は残ります。') || !Clk.start(id, SUB.mins)) return; y.q.forEach(q => { const o = S.sets[q.id]; if(o && o.f) wipe(o); }); offSpot(y.q.map(q => 'sogo/' + q.id)); save(); return go('sogo/' + y.q[0].id); }   // 前に採点した問題は、答えを消して初めから。点と日付は残る
    const p = setOf(); if(v && !Clk.start(id, pMins(p))) return;
    S.go = Object.fromEntries(Object.entries(S.go).filter(([, d]) => d === today())); S.go[goKey(p)] = today(); save(); draw(true); },
  back(v){ Clk.back(!!v, () => draw(true)); },
  reclock(v, b){ if(Clk.start(cid(), pMins(setOf()))) b.textContent = '時間を計り直す'; },
  timer0(){ if(Clk.left() && !confirm('時計を消しますか。入れた答えは残ります。')) return; S.clk = null; save(); draw(true); },
  // 電卓
  key(k){ Den.press(dn, k); face(); }, pclose(){ panel(null); },
  put(){ if(!dn.last && tg){ const l = boxes(), x = l[l.indexOf(tg) + 1]; return x && !x.value ? toField(x) : panel(null); }   // 何も打っていなければ、入れてある答えを変えない
    if(!dn.last && sel) return panel(null); if(dn.op && !(dn.end && '＋−×÷'.includes(dn.last))){ A.key('＝'); }   // 計算の途中なら、計算してから入れる
    const v = val(Den.text(dn).replace(/\.$/, '')); if(v == null) return;
    if(sel){ const [k, n] = sel, r = run.q.r, o = k === 'd' ? 'c' : 'd'; r[k][n][1] = v; redraw(); if(!r[k][n][0]) cell(k, n, 0); else if(!r[o][0][0]) cell(o, 0, 0); else seat($('.jw')); return; }
    if(!tg) return; const l = boxes(), all = l.indexOf(tg), x = l[all + 1]; tg.value = n3(v); tg.classList.remove('ng'); if(cur === 'run'){ run.q.v[all] = tg.value; keepX(run.q, all); keepRun(); } else { const o = sheet(), q = tg.closest('label').nextElementSibling; o.v[all] = tg.value; keepX(o, all); if(q && q.matches('.xs')) q.textContent = (o.x || [])[all] || ''; save(); counted(); } if(x && !x.value) toField(x); else panel(null); },
  fld(i){ const b = boxes(), e = b[i]; if(e) return toField(e); panel(null); const w = $(`[data-w="${i}"]`) || $('[data-w]'); if(w){ Ans.pick(w); seat(w.closest('.wq') || w); w.focus({ preventScroll: true }); } },   // 文で書く答え
  amv(h){ Ans.hold(); trail.pop(); go(h); },   // 1回分を通すときの ‹ ›。「戻る」で回の画面へ戻れるように、通った順には残さない
  amove(d){ const x = boxes()[boxes().indexOf(tg) + +d]; if(x) toField(x); },
  ajump(){ const s = spots[boxes().indexOf(tg)]; if(!s) return; Toc.mark(); const m = $('#main'), b = boxM(), c = s.e.getBoundingClientRect(); m.scrollTop += c.top + Math.min(c.height, b.height) / 2 - b.top - b.height / 2; s.e.classList.add('hit'); setTimeout(() => s.e.classList.remove('hit'), 1500); },
  // はじめに
  in(h){ if($('#sheet').open) $('#sheet').close(); while((trail.at(-1) || '').startsWith('intro/')) trail.pop(); if(h !== 'intro' && trail.at(-1) !== 'intro') trail.push('intro'); go(h); },
  ip(v){ const [n, p] = v.split(','); slide = +p > (+cur.split('/')[2] || 1) ? 1 : -1; trail.pop(); go(`intro/${n}` + (p > 1 ? '/' + p : '')); }, iq(n){ I = null; trail.pop(); go(`intro/${n}/q`); },
  ians(i){ const L = DATA.intro[I.n - 1].q, x = L[iNow(L)], ok = +i === x[2], re = I.i >= L.length; if(I.pick == null){ I.pick = +i; if(!ok && !re) I.ng.push(I.i); if(!iMore(L, ok) && !S.intro.d.includes(I.n - 1)){ S.intro.d = [...S.intro.d, I.n - 1].sort(); save(); } }
    $$('.opt').forEach((o, n) => { o.disabled = true; const good = n === x[2]; if(good || n === +i){ o.classList.add(good ? 'ok' : 'ng'); o.insertAdjacentHTML('afterbegin', `<small>${good ? n === +i ? '選んだ答え・正しい答え' : '正しい答え' : '選んだ答え'}</small>`); } });
    V.className = ''; $('#ex').innerHTML = `<div class="card"><p class="res ${ok ? 'ok-t' : 'ng-t'}">${ok ? '正解です' : '不正解です'}</p><p>${rich(x[3])}</p></div>`; act(btn('inext', iMore(L, ok) ? '次へ' : '結果を見る')); bottom('#ex'); }, inext(){ const L = DATA.intro[I.n - 1].q; if(I.i < L.length){ if(++I.i === L.length) I.re = [...I.ng]; } else { const x = I.re.shift(); if(I.pick !== L[x][2]) I.re.push(x); } I.pick = null; draw(true); }, ioff(){ S.intro.off = true; save(); $('#sheet').close(); },
  // 設定と記録
  look(v){ S.look = v; save(); look(); $('#lookbox').innerHTML = lookBox(); $(`[data-act="look:${v}"]`).focus(); }, size(d){ put('bjTextScale', String(SIZE[Math.min(SIZE.length - 1, Math.max(0, sizeAt() + +d))])); look(); $('#sizebox').innerHTML = sizeBox(); ($(`[data-act="size:${d}"]:not([disabled])`) || $('#sizebox button:not([disabled])')).focus({ preventScroll: true }); },
  time(v){ const [k, x] = v.split(','); if(x === 's' && S.time[k].endsWith('s')) return; if(S.time[k].endsWith('s')) own[k] = S.time[k]; S.time[k] = x === 's' ? own[k] || TIME[k][4] + 's' : x; save(); $('#t_' + k).innerHTML = timeBox(k); $(`[data-act="time:${v}"]`).focus(); },
  reset(){ if(!confirm(`設定を初期値に戻しますか。外観モード、文字の大きさ、試験日、時間制限、${KS.includes('k') ? '暗記カードの隠し方、' : ''}自分で選んだ分野${RK ? '、絞り込む重要度' : ''}が、最初の状態に戻ります。「はじめに」の案内も、また出るようになります。学習記録はそのままです。`)) return; Object.assign(S, pickSet(blank())); S.intro.off = false; put('bjTextScale', '1'); save(); look(); draw(true); },
  // 2回目からは、上書き保存か、名前を付けて保存かを選ぶ。ブラウザのダウンロードは同じ名前でも別のファイルになるので、上書きは共有の画面（「"ファイル"に保存」）で行う。使えない端末では、選ばずに名前を付けて保存する
  export(){ const f = expMeta()[0].f; if(!f || !canShare(f)) return A.expNew(); $('#sh1').textContent = '保存のしかた'; $('.sb').innerHTML = `<div id="exc">${btn('expOver', `上書き保存<small>${esc(f)}</small>`, 1)}<p class="m">次の画面で「"ファイル"に保存」を選び、前と同じ場所に保存します。「置き換える」を選ぶと、前のファイルは残りません。</p>${btn('expNew', `名前を付けて保存<small>${esc(fileName('progress'))}</small>`, 1)}</div>`; $('#sheet').showModal(); $('#sh1').focus(); },
  expNew(){ if($('#sheet').open) $('#sheet').close(); const f = fileName('progress'); download(pack(), f); exported(f); },
  expOver(){ $('#sheet').close(); const f = expMeta()[0].f; navigator.share({ files: [fileOf(f)] }).then(() => exported(f)).catch(e => { if(e.name !== 'AbortError') $('#exs').textContent = '上書き保存の画面を開けませんでした。「名前を付けて保存」を使ってください。'; }); },
  broken: () => download(get(KEY + 'Broken'), fileName('broken')), brokenDel(){ if(confirm('読み込めなかった元のデータを消します。元には戻せません。')){ put(KEY + 'Broken', null); draw(true); } },
  pickfile: () => $('#file').click(),
  importNo(){ incoming = null; $('#im').innerHTML = ''; }, importOk(){ if(!incoming) return; incoming.clk = null; swap('インポート', incoming); incoming = null; toast('インポートしました。'); },
  examAuto(){ S.exam = ''; save(); $('#exam').value = EXAM.pick('', today()).date; $('#examnote').innerHTML = EXAM.note('', today()); $('#examnote').focus({ preventScroll: true }); },
  del(){ if(!confirm('学習記録を、すべて削除します。設定は残ります。すぐ後なら「削除の前に戻す」で戻せます。')) return; swap('削除', { ...blank(), ...pickSet(S) }); toast('削除しました。'); },
  undo(){ const u = parse(get(KEY + 'Undo')), d = u && clean(u.state); if(!d || !confirm(`${u.kind}の前の記録に戻します。今の記録は消えます。`)) return; if(u.kind === '削除') Object.assign(d, pickSet(S)); S = d; forget(); save(); put(KEY + 'Undo', null); look(); toast('元に戻しました。'); }
};
document.addEventListener('click', e => {
  const i = e.target.closest(':is(#v,#ab) label.in input'); if(i && !i.disabled) return aim(i);
  const a = e.target.closest('nav a'), o = a && keep[a.hash.slice(2)]; if(o && !a.hasAttribute('aria-current')){ e.preventDefault(); resume = true; return go(o.h); }   // 下のメニューを押し間違えても、元のメニューを押せば続きに戻る
  const l = e.target.closest('a[href^="#/"]'); if(l && !(e.ctrlKey || e.metaKey || e.shiftKey)){ e.preventDefault(); const h = l.hash.slice(2); if(at() !== h) go(h); return; }   // 画面のリンク。住所を変えずに開く
  const b = e.target.closest('button'); if(!b || b.disabled) return;
  // 「戻る」は、ブラウザの履歴を使わない（読み込み直した後や、アプリの中の画面で開いたときに、思った画面へ戻れないため）
  if(b.id === 'back' && cur.startsWith('point/') && R && R.i != null && R.n < DATA.f[R.f].p.length) return A.pback();   // 要点の問題を解いている間は、その項目の本文へ戻る
  if(b.id === 'back'){ const k = cur.split('/')[0], to = trail.length > 1 ? trail.at(-2) : k === 'run' && run ? run.home : /^units\/\w\//.test(cur) ? cur.slice(0, 7) : k === 'units' ? tabOf(k, cur.split('/')[1]) : MOCK.some(y => cur === 'kako/' + y.id) ? 'sets' : UP[k] || 'home'; trail.pop(); if(trail.at(-1) !== to) trail.push(to); if(at() !== to) moved = 'back'; return go(to); }
  if(b.id === 'gear') return live() ? openSheet() : go('set');
  const [f, ...x] = (b.dataset.act || '').split(':'); if(Object.hasOwn(A, f)) A[f](x.join(':'), b);
});
// 「はじめに」のページを、横のスワイプでめくる。最初と最後のページでは、少し動いて戻るだけ
{ const m = $('#main'); let x0 = 0, y0 = 0, t0 = 0, dx = 0, md = 'v';
  const to = d => $(`#act ${d < 0 ? '.btn:not(.sub)' : '.sub'}[data-act^="ip:"]`), f = (t, o, s) => { V.style.transition = s; V.style.transform = t; V.style.opacity = o; };
  m.addEventListener('touchstart', e => { const t = e.touches[0]; dx = 0; md = e.touches.length > 1 || !V.classList.contains('sw') || t.clientX < 24 || t.clientX > innerWidth - 24 ? 'v' : null; x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); if(md === 'v') f('', '', ''); }, { passive: true });
  m.addEventListener('touchmove', e => { if(md === 'v') return; const t = e.touches[0], x = t.clientX - x0, y = t.clientY - y0; if(md === null){ if(Math.max(Math.abs(x), Math.abs(y)) < 10) return; md = Math.abs(x) > Math.abs(y) * 1.2 ? 'h' : 'v'; if(md === 'v') return; } dx = to(x) ? x : x * .3; if(!calm.matches) f(`translateX(${dx * .85}px)`, 1 - Math.min(.5, Math.abs(dx) / 600), 'none'); }, { passive: true });
  const end = e => { const h = md === 'h', b = h && e.type === 'touchend' && to(dx), a = Math.abs(dx); md = 'v'; if(!h) return; if(!b || a <= 60 && !(a > 25 && a / Math.max(1, Date.now() - t0) > .5)) return f('', '', calm.matches ? '' : 'transform .18s ease-out,opacity .18s ease-out'); f('', '', ''); if(!S.intro.w){ S.intro.w = true; save(); } A.ip(b.dataset.act.slice(3)); };
  m.addEventListener('touchend', end); m.addEventListener('touchcancel', end); }
// 文で書く答え。書いた分だけ欄を伸ばし、1文字ごとに残す
const grow = t => { if(!t.offsetWidth) return; const m = scr(t), y = m.scrollTop; t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; m.scrollTop = y; };
document.addEventListener('input', e => { const t = e.target; if(t.tagName === 'TEXTAREA') grow(t); if(t.id === 'memo'){ sheet().memo = t.value; save(); } if(t.dataset.w){ const o = sheet(), a = o.a || (o.a = []); if(t.dataset.h) a[0] = Ans.parts.join(); else a[t.dataset.w] = t.value; o.a = Array.from(a, x => x || ''); save(); } });
// 理論の総合問題は、書く欄に合わせて、上の問題文をその問いまで動かす。キーボードが出て、欄が1行になってから動かす
new ResizeObserver(() => $$('#ab textarea').forEach(grow)).observe($('#ab'));
document.addEventListener('change', async e => { const t = e.target;
  if(t.dataset.i){ sheet().v[t.dataset.i] = t.value; t.classList.remove('ng'); save(); return counted(); }
  if(t.dataset.own){ const k = t.dataset.own, a = $$(`[data-own="${k}"]`).map(e => e.value.normalize('NFKC').trim()), ok = a.every(x => /^\d*$/.test(x)) && a.some(x => x); setOwn(k, ok ? a.reduce((s, x) => s * 60 + +x, 0) : parseInt(S.time[k])); if(!ok) $(`#t_${k} .rng`).textContent = '数字で入れてください。'; }
  else if(t.id === 'exam'){ S.exam = t.value; save(); $('#examnote').innerHTML = EXAM.note(S.exam, today()); } else if(t.id === 'file' && t.files[0]){ offer(t.files[0].size < 5e6 ? await t.files[0].text() : ''); t.value = ''; } });
// パソコンのキーボードでも、電卓を使えるようにする
document.addEventListener('keydown', e => { if(e.key === 'Enter' && e.target.dataset.own) return e.target.blur(); if(e.target.matches(':is(#v,#ab) label.in input') && !e.target.disabled && (e.key === 'Enter' || e.key === ' ') && e.target !== tg){ e.preventDefault(); return aim(e.target); }
  if($('#den').hidden || e.ctrlKey || e.metaKey || e.altKey) return; if(e.key === 'Escape') return panel(null); if(e.key === 'Enter'){ if(e.target.closest('#den')) return; e.preventDefault(); return A.put(); } const k = /^[\d.]$/.test(e.key) ? e.key : { '+': '＋', '-': '−', '*': '×', '/': '÷', '=': '＝', Backspace: '←' }[e.key]; if(k){ e.preventDefault(); A.key(k); } });
// 時間の「−」「＋」。押し続けると、続けて変わる
let hold = 0, held = false; const holdEnd = () => { clearTimeout(hold); hold = 0; };
document.addEventListener('pointerdown', e => { holdEnd(); held = false; const b = e.target.closest('[data-step]'); if(!b || e.button) return; const go = () => { if(!b.isConnected) return; held = true; stepOwn(b.dataset.step); hold = setTimeout(go, 110); }; hold = setTimeout(go, 450); });
['pointerup', 'pointercancel', 'blur'].forEach(n => addEventListener(n, holdEnd));
document.addEventListener('click', e => { const b = e.target.closest('[data-step]'); if(b && !held) stepOwn(b.dataset.step); held = false; });
document.addEventListener('contextmenu', e => { if(e.target.closest('[data-step]')) e.preventDefault(); });
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', look);
addEventListener('popstate', () => draw());
// ほかのタブで記録が変わったときと、日付が変わったとき。保存できていない間は、読み直さない
function sync(){ if(!saveOk){ save(); if(!saveOk) return; } load(); look(); const now = today() + JSON.stringify(S), same = now === seen; seen = now; if(!same && !live() && !cur.startsWith('intro') && $('#den').hidden && !incoming && !(document.activeElement || {}).dataset?.own && !(document.activeElement || {}).dataset?.w && (document.activeElement || {}).id !== 'memo') redraw(); faceT(); }
addEventListener('storage', e => { if(e.key === KEY) sync(); else if(e.key === 'bjTextScale') look(); });
document.addEventListener('visibilitychange', () => { if(document.hidden) markSpot(); else sync(); }); addEventListener('pagehide', markSpot);
load(); look(); seen = today() + JSON.stringify(S); keep = lastKeep(); run = lastRun(); draw(true); setTimeout(openIntro, 400);
try{ if(/^http/.test(location.protocol)) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {}); }catch(e){}   // 電波がなくても使えるようにする
if(navigator.storage && navigator.storage.persist) navigator.storage.persisted().then(y => y || navigator.storage.persist()).catch(() => {});   // ブラウザに、記録を自動で消さないように頼む
})();
