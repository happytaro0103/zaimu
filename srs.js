/* 復習の間隔。Anki と同じ方式（FSRS-6）で、問題ごとに、思い出せる確率が90%に下がる日を計算する。学習アプリで同じものを使う（片方だけを直さない）。
   ・答えは4つ。0 もう一度・0.5 難しい・1 正解・2 簡単。
   ・初めての問題は、1分後と10分後の2段階。「もう一度」は1分後、1回目の「正解」は10分後、2回目の「正解」と「簡単」は、次の日からの復習へ進む。
   ・復習で「もう一度」にすると、10分後にもう一度。「正解」で、次の日からの復習に戻る。
   ・数値（W・段階・90%・間隔を散らす幅・21日）は、Anki の初めの設定。計算の式と W：https://github.com/open-spaced-repetition/fsrs4anki/wiki/The-Algorithm
   ・Anki と違うのは、次が試験の日より後になるときだけ、試験の18〜5日前に最後の確認を入れること。
   1問の記録：{ st:0 学習中・1 復習・2 忘れて学び直し中, sp:学習の段階, s:安定度（90%に下がるまでの日数）, f:難しさ（1〜10）, iv:間隔(日), due:次に出す日, at:学習中のとき、次に出す時刻 } ほか（app.js） */
'use strict';
const SRS = (() => {
  const W = [0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542];
  const NEW = [1, 10], AGAIN = [10], MATURE = 21, MAX = 36500, FACTOR = Math.pow(.9, -1 / W[20]) - 1, G = [[0, 'もう一度'], [.5, '難しい'], [1, '正解'], [2, '簡単']];
  const E = Math.exp, clip = (x, a, b) => Math.min(b, Math.max(a, x)), round = x => Math.round(x * 1e6) / 1e6, no = g => g === 0 ? 1 : g < 1 ? 2 : g > 1 ? 4 : 3;
  let env = { today: () => 0, left: () => 0 };             // today：今日の番号  left：試験まであと何日か。app.js から渡す
  // 忘却曲線。t 日たったときに思い出せる確率
  const recall = (t, s) => Math.pow(1 + FACTOR * t / s, -W[20]), hard0 = n => W[4] - E(W[5] * (n - 1)) + 1;
  // 答えた後の、安定度と難しさ。o：前の記録（なければ初めて）  t：前に解いてからの日数  n：1 もう一度〜4 簡単
  function memory(o, t, n){
    if(!o) return { s: W[n - 1], f: clip(hard0(n), 1, 10) };
    const { s, f } = o; let x;
    if(t < 1){ const k = Math.pow(s, -W[19]) * E(W[17] * (n - 3 + W[18])); x = s * (n > 1 ? Math.max(k, 1) : k); }
    else { const r = recall(t, s); x = n === 1 ? Math.min(s / E(W[17] * W[18]), W[11] * Math.pow(f, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * E((1 - r) * W[14])) : s * (1 + E(W[8]) * (11 - f) * Math.pow(s, -W[9]) * (E((1 - r) * W[10]) - 1) * (n === 2 ? W[15] : 1) * (n === 4 ? W[16] : 1)); }
    return { s: clip(x, .001, MAX), f: clip(W[7] * hard0(4) + (1 - W[7]) * (f - W[6] * (n - 3) * (10 - f) / 9), 1, 10) };
  }
  // 一緒に覚えた問題が、いつも同じ日に固まらないように、間隔を少し散らす。u は 0〜1。問題と回数で決まるので、ボタンに出した日数と、記録する日数は同じになる
  function fuzz(iv, u, min){
    iv = clip(iv, min, MAX); const d = iv < 2.5 ? 0 : [[2.5, 7, .15], [7, 20, .1], [20, 1e9, .05]].reduce((t, [a, b, k]) => t + k * Math.max(0, Math.min(iv, b) - a), 1);
    const a = clip(Math.round(iv - d), min, MAX); let b = clip(Math.round(iv + d), min, MAX); if(a === b && b > 2 && b < MAX && d) b++; return Math.floor(a + u * (1 + b - a)); }
  const hash = t => { let h = 2166136261; for(const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return ((h ^ h >>> 13) >>> 0) / 4294967296; };
  const spread = (id, n) => Math.floor(hash(id) * n), lastDay = id => 5 + spread(id, 14);   // 最後の確認を、試験の何日前にするか
  // 間隔（日）。復習の問題は、難しい＜正解＜簡単 になるようにする
  function gap(o, t, n, u){
    const m = k => memory(o, t, k).s, rev = o && o.st === 1, up = x => rev && Math.round(x) > o.iv ? o.iv + 1 : 1;
    if(!rev){ const g = fuzz(m(3), u, 1); return n === 4 ? fuzz(m(4), u, g + 1) : g; }
    const h = fuzz(m(2), u, up(m(2))); if(n === 2) return h; const g = fuzz(m(3), u, Math.max(up(m(3)), h + 1)); return n === 3 ? g : fuzz(m(4), u, Math.max(up(m(4)), g + 1));
  }
  // 次が試験の日より後になるとき、試験の前に最後の確認を1回入れる。その時期を過ぎて解いたものは、試験の後のままにする
  const exam = (day, id) => { const d = env.left(), f = d - lastDay(id); return d > 0 && day >= d && f > 0 ? f : day; };
  // 答えた後の記録。g：0・0.5・1・2。u は検査で使う
  function next(o, g, id, u){
    const t = env.today(), n = no(g), m = memory(o, o ? Math.max(0, t - o.d) : 0, n), st = o ? o.st : 0, step = st === 2 ? AGAIN : NEW, sp = o && st !== 1 ? o.sp : 0, base = { s: round(m.s), f: round(m.f) };
    const learn = (s, i, min) => ({ ...base, st: s, sp: i, iv: 0, due: t, at: Date.now() + min * 6e4 });
    if(st === 1){ if(n === 1) return learn(2, 0, AGAIN[0]); }
    else if(n === 1) return learn(st, 0, step[0]);
    else if(n === 2) return learn(st, sp, sp ? step[sp] : step[1] ? (step[0] + step[1]) / 2 : step[0] * 1.5);
    else if(n === 3 && sp + 1 < step.length) return learn(st, sp + 1, step[sp + 1]);
    const iv = gap(o, o ? Math.max(0, t - o.d) : 0, n, u == null ? hash(id + '-' + (o ? `${o.c}-${o.d}-${o.sp}` : '')) : u);
    return { ...base, st: 1, sp: 0, iv, due: t + exam(iv, id), at: 0 };
  }
  const learning = o => !!o && o.st !== 1 && o.due <= env.today();   // 今日のうちに、もう一度出すもの
  const mins = o => Math.max(1, Math.round((o.at - Date.now()) / 6e4 + .1)), label = o => o.st === 1 ? `${o.due - env.today()}日後` : `${mins(o)}分後`;
  // 達成度。1 最後の答えが正解・2 次の日からの復習に進んだ・3 間隔が21日以上＝定着
  const stage = o => !o ? 0 : o.st === 1 ? o.iv >= MATURE ? 3 : 2 : o.l ? 1 : 0;
  // 答えた後の案内。one：この後に、まだ続けて出すか
  const plan = (o, on) => { const e = env.left(); return o.st !== 1 ? on ? `${mins(o)}分後に、もう一度出します。ほかの問題がなくなれば、すぐに出します。` : `${mins(o)}分後に、もう一度確認します。ホームの「復習」に出ます。` : e > 0 && o.due - env.today() > e ? '試験の前の確認は、終わりました。' : `次は、${o.due - env.today()}日後に確認します。`; };
  // 答えのボタン。初めの日数は、押したときに記録するものと同じ。top：時間を過ぎたときは 0.5（「難しい」まで）
  const small = (o, id, g, top) => `<small>${label(next(o, Math.min(g, top), id))}</small>`;
  const rate = (o, id, top = 2) => `<div class="row g4">${G.map(([g, t]) => `<button class="btn sub" data-act="rate:${g}">${t}${small(o, id, g, top)}</button>`).join('')}</div>`;
  const again = (o, id, now) => `<p class="m g3t">自動で「正解」にしました。違うときは、選び直してください。</p><div class="seg g3" role="group" aria-label="手ごたえ">${G.slice(1).map(([g, t]) => `<button data-act="grade:${g}" aria-pressed="${g === now}">${t}${small(o, id, g, 2)}</button>`).join('')}</div>`;
  /* まとめて解くときの順番。時刻が来た学習中の問題 → まだ出していない問題 → 時刻が来ていない学習中の問題（ほかにないときは、待たずに出す）。同じ問題は、なるべく続けない。
     run：{ ids, i, n:初めの数 }  get：id から記録を出す。1問だけを選んで解いたときは、正解したところで終わる（残りは「今日の復習」に出る） */
  const wait = (run, get, i) => { const rest = run.ids.slice(i); return [...new Set(run.ids.slice(0, i))].filter(x => !rest.includes(x) && learning(get(x))).sort((a, b) => get(a).at - get(b).at); };
  function turn(run, get){
    const id = run.ids[run.i++], l = wait(run, get, run.i); if(run.n < 2 && (get(id) || {}).l) return;
    const p = l.filter(x => get(x).at <= Date.now()).find(x => x !== id) || (run.i < run.ids.length ? null : l.find(x => x !== id) || l[0]); if(p) run.ids.splice(run.i, 0, p);
  }
  const more = (run, get) => run.i + 1 < run.ids.length || !(run.n < 2 && (get(run.ids[run.i]) || {}).l) && wait(run, get, run.i + 1).length > 0;   // この後に、まだ出す問題があるか
  const rest = (run, get) => new Set(run.ids.slice(run.i)).size + wait(run, get, run.i).length;                                                  // 残りの問題の数（今の問題も入れる）
  // 読み込んだ記録を、決まった形にする。この方式の前の記録（s がない）は、Anki が古い方式の記録を移すときと同じ式で、間隔から安定度と難しさを決める。次に出す日は変えない
  function clean(x){
    const n = (v, a, b) => typeof v === 'number' && isFinite(v) ? clip(v, a, b) : a, o = { c: n(x.c, 0, 1e6), k: n(x.k, 0, 1e6), l: n(x.l, 0, 1), d: n(x.d, 0, 1e6) };
    if(typeof x.s === 'number') return { ...o, s: n(x.s, .001, MAX), f: n(x.f, 1, 10), st: [0, 1, 2].includes(x.st) ? x.st : 1, sp: x.sp === 1 && x.st === 0 ? 1 : 0, iv: n(x.iv, 0, MAX), due: n(x.due, 0, 1e6), at: n(x.at, 0, 1e14) };
    const iv = n(x.iv, 1, 60); if(!o.d && x.due > iv) o.d = n(x.due - iv, 0, 1e6); return { ...o, st: 1, sp: 0, s: iv, f: round(clip(11 - 1.5 / (E(W[8]) * Math.pow(iv, -W[9]) * (E(.1 * W[10]) - 1)), 1, 10)), iv, due: typeof x.due === 'number' ? n(x.due, 0, 1e6) : o.d + iv, at: 0 };
  }
  // 試験日を変えたとき、新しい試験の日より後になっている復習を、試験の前の確認の日に合わせる
  const fit = (id, o) => { if(o.st === 1) o.due = env.today() + exam(o.due - env.today(), id); };
  // 使い方の説明。hard：自動で「難しい」にするもの  own：自分で選べるもの
  const how = (cards, hard) => `<li><b>復習</b>：人は、覚えたことを日がたつほど忘れます（エビングハウスの忘却曲線）。暗記アプリの Anki と同じ方式（FSRS）で、問題ごとに、思い出せる確率が90％に下がる日を計算し、そのころにもう一度出します。<ul><li>初めての問題は、間違えると1分後、正解すると10分後に、もう一度出ます。そこでも正解すると、次の日からの復習に進みます。</li><li>復習で間違えると、10分後にもう一度出ます。正解すると、間隔を短くして、復習に戻ります。</li><li>時間が来るまでは、ほかの問題を先に出します。ほかに残っていなければ、待たずに出します。途中でやめたものは、「今日の復習」に残ります。</li><li>${cards ? '暗記カードは、「もう一度・難しい・正解・簡単」から選びます。ボタンの下の日数が、次に出る日です。ほかの問題は、' : '答えは、'}間違えると「もう一度」、正解すると「正解」と、自動で記録します。正解したときは、「難しい」「簡単」に変えられます。${hard}は、「難しい」と記録します。勘で当たったときは、「難しい」を選んでください。</li><li>早く解いたときも、次の日を計算し直します。同じ日の2回目からは、解いた数と正答率に入れません。</li><li>次が試験の日より後になるときは、試験の18〜5日前に、最後の確認を入れます。ここだけは、Anki と違います。</li></ul></li><li><b>定着</b>：次に出すまでの間隔が、21日以上になったものです（Anki の「成熟」と同じ）。忘れると、外れます。進み具合の線は、薄い緑が正解、中間の緑が復習中、濃い緑が定着です。</li><li><b>復習の方式の出典</b>：<a href="https://docs.ankiweb.net/deck-options.html" target="_blank" rel="noopener">Anki の説明書</a>、<a href="https://github.com/open-spaced-repetition/fsrs4anki/wiki/The-Algorithm" target="_blank" rel="noopener">FSRS の計算の式</a>（どちらも英語）</li>`;
  return { MATURE, set: e => { env = e; }, next, memory, recall, learning, label, stage, plan, rate, again, turn, more, rest, clean, fit, how, lastDay };
})();
if(typeof module === 'object') module.exports = SRS;
