/* 今日の目安。試験日から逆算して、新しい問題を1日に何問解くかを決める。学習アプリで同じものを使う（片方だけを直さない）。
   ・期間を3つに分ける。覚える期間 → 予備 → 演習の期間。演習は試験前の60日（全体の3分の1まで）、予備はその前の14日（全体の10分の1まで）。
   ・残りの新しい問題を、予備と演習を除いた日数で割る。毎日計算し直すので、休んだ分は、残りの日に分かれる。覚える期間の終わりに集まる分は、初めの3倍までにして、予備へ回す。
   ・最近の復習の正解が6割に届かないときは、半分にする。ただし、1日の数が初めの1.5倍を超えたら、半分にしない（終わらなくなるため）。
   ・休んだ後などで、日が来た復習が60問を超えたら、復習を3日ほどに分け（1日40問から）、その間は新しい問題を休む。1日の数が初めの1.5倍を超えたときと、予備の期間は、終わらなくなるので休まない。 */
'use strict';
const PACE = (() => {
  const SPLIT = { drill: 60, spare: 14 }, LOW = .6, MIN = 20, MANY = 20, HEAP = 60, PART = 40;
  const ja = d => { const x = new Date(d * 864e5); return `${x.getUTCFullYear()}年${x.getUTCMonth() + 1}月${x.getUTCDate()}日`; };
  // t:今日  left:試験まであと何日か  total:全部の問題の数  seen:1回でも解いた数  days:日ごとの記録 { 日: { n:新しく解いた数, r:日が来た復習の数, g:そのうち正解 } }
  // rv:日が来ていて、まだ解いていない復習の数（学習中のものは入れない）。days の v は、その日に解いた復習の数
  // 返すもの { cap:復習を分けるときの、今日の数（0 なら分けない）, heap:今日の初めにたまっていた復習の数, back:今日解いた復習の数, step:'learn' 覚える・'spare' 予備・'drill' 演習・'done' 全部を1回解き終えた, goal:今日の新しい問題の数, did:今日もう解いた数, rest:今日の初めに残っていた数, end:いつまでに, half:半分にしたか, many:多すぎるか }
  const plan = ({ t, left, total, seen, days, rv = 0 }) => {
    const exam = t + left, keys = Object.keys(days).map(Number).filter(d => d <= t && d > exam - 365), start = Math.min(t, ...keys), all = exam - start;
    const drill = exam - Math.min(SPLIT.drill, Math.floor(all / 3)), aim = drill - Math.min(SPLIT.spare, Math.floor(all / 10)), did = (days[t] || {}).n || 0, rest = total - seen + Math.min(did, seen);
    const back = (days[t] || {}).v || 0, heap = rv + back, cap = heap > HEAP ? Math.max(PART, Math.ceil(heap / 3)) : 0;
    const out = { cap, heap, back, goal: 0, did, rest, end: aim, half: false, many: false };
    if(!rest || total === seen) return { ...out, step: 'done' }; if(t >= drill) return { ...out, step: 'drill' };
    const end = t < aim ? aim : drill, first = Math.ceil(total / Math.max(1, aim - start)), base = Math.min(Math.ceil(rest / (end - t)), Math.max(first * 3, Math.ceil(rest / (drill - t))));   // 休んだ分が終わりの日に集まるときは、初めの3倍までにして、残りを予備へ回す
    // 復習の正解は、昨日までの2週間から、新しい順に20問以上たまるまでを見る。今日の分を入れないのは、解いている間に数が変わらないようにするため
    let r = 0, g = 0; for(let d = t - 1; d >= t - 14 && r < MIN; d--){ const x = days[d] || {}; r += x.r || 0; g += x.g || 0; }
    const half = r >= MIN && g / r < LOW && base > 1 && base <= first * 1.5;
    return { ...out, step: t < aim ? 'learn' : 'spare', end, goal: cap && t < aim ? base > first * 1.5 ? base : 0 : Math.min(rest, half ? Math.ceil(base / 2) : base), half, many: base > MANY };
  };
  // 今日のうちに解く、残りの復習の数。due:今日の復習の数（学習中のものも入れる）  rv:そのうち学習中でないもの
  const today = (p, due, rv) => p.cap ? Math.min(due, Math.max(0, p.cap - p.back) + due - rv) : due;
  // 復習の画面の案内
  const heap = p => p.cap ? `${p.heap}問たまったので、数日に分けます。今日は${p.cap}問${p.back ? `（今日 ${p.back}問）` : ''}で終わりにしてかまいません。残りは、明日から出します。` : '';
  // 始めるボタンの数。d:今日のうちに解く残り  n:その欄の全部
  const cap = (p, d, n) => p.cap && Math.min(d, n) && d < n ? `今日 ${d}問（全部で${n}問）` : `${n}問`;
  // 今日の分が終わったか。復習も新しい問題も、残っていない。まだ何も解いていない日は、終わりにしない
  const done = (p, due) => p.did >= p.goal && !due && p.did + p.back > 0;
  // ホームの欄。2つのボタン（左は次にすること、右は復習）に、今日の目安の数と、終わった印を出す。p:目安（試験日が決まっていないか、過ぎたときは null）  due:今日の復習の数
  // next:左のボタン { act, name, rest:目安がないときの小さい字 }。全部の分野が終わったら null  ck:終わった印  more:ボタンの下に足すもの
  const home = (p, due, next, ck, more = '') => {
    const end = !!p && done(p, due), some = !!p && p.did + p.back > 0, ok = !!p && met(p);
    const b = (act, name, m, main, on) => `<button class="btn${main ? '' : ' sub'}" data-act="${act}">${name}${m ? `<small class="pn1">${on ? `${ck}<span class="sr">終わり　</span>` : ''}${m}</small>` : ''}</button>`;
    return `<div class="card pace${end ? ' fin' : ''}"><h3${end ? ' class="ok-t"' : ''}>${!p ? '今日すること' : !end ? '今日の目安' : p.goal ? '今日の目安を達成しました' : '今日の復習が終わりました'}</h3><div class="row go1">${next ? b(next.act, next.name, p && p.goal ? `新しい問題 ${p.did}／${p.goal}${ok ? '' : '問'}` : p && p.cap ? '新しい問題は休み' : next.rest, !due && !end, ok) : ''}${b('to:review', '復習', due ? `残り${due}問` : some ? '今日の分は終わり' : '今日はありません', !!due || !next && !end, !due && some)}</div>${more}</div>`;
  };
  // 目安の数の理由。学ぶ順の下に出す。last:演習の期間にすること
  const why = (p, due, last) => `<p class="m why">${p.cap ? due ? `復習が${p.heap}問たまったので、数日に分けます。今日は${p.cap}問までです。${p.goal ? '新しい問題は、終わらなくなるので、休まずに続けます。' : '新しい問題は、追いつくまで休みます。'}` : '今日の分の復習は終わりました。残りは、明日からに分けて出します。' : p.step === 'done' ? `全部の問題を1回ずつ解き終わりました。${last}と復習を進めてください。` : p.step === 'drill' ? `試験前の演習の期間です。新しい問題は増やさず、${last}と復習を進めてください。`
    : p.many ? '今日の目安は、1日の数が多めです。過去に多く出ている分野から進めてください。' : p.half ? '最近の復習の正解が6割に届いていないので、新しい問題を半分にしています。復習を先にしてください。' : `今日の目安は、${ja(p.end)}までに、全部の問題を1回ずつ解き終える計算です。${p.step === 'spare' ? '予備の期間に入っています。' : ''}`}</p>`;
  // 終わった知らせ。問題の途中の画面と、結果の画面に出す
  const fin = p => `<div class="card fin"><h3 class="ok-t">${p.goal ? '今日の目安を達成しました' : '今日の復習が終わりました'}</h3><p class="m">${p.goal ? `${p.back ? `復習 ${p.back}問と、` : ''}新しい問題 ${p.did}問が終わりました。` : `復習 ${p.back}問が終わりました。`}続けて解いても、ここで終わりにしてもかまいません。</p></div>`;
  // 新しい問題が今日の数に届いたか。復習だけの日は数えない
  const met = p => p.goal > 0 && p.did >= p.goal;
  // 新しい問題だけが終わった知らせ。問題の途中の画面と、結果の画面に出す。復習が残っているときに、届いた回で1度だけ出す。両方が終わったときは fin。go：復習へ進まずに、そのまま続けるボタン  rv：「復習へ進む」を出すか（残りの復習が、いまの回の中だけなら出さない）
  const near = (due, go, rv = true) => `<div class="card near"><h3>今日の新しい問題が終わりました</h3><p class="m">あと復習${due}問で、今日の目安を達成します。</p>${rv ? '<button class="btn" data-act="to:review">復習へ進む</button>' : ''}${go}</div>`;
  // 使い方の説明。what:数に入れる問題  last:演習の期間にすること
  const how = (what, last) => `<li><b>今日の目安</b>：試験日から逆算して、新しい問題を1日に何問解くかを出します。数に入れるのは、${what}です。今日の復習と新しい問題の両方が終わると、「今日の目安を達成しました」と出ます。<ul><li>試験前の60日は、${last}と復習にあてる演習の期間です。その前に、休んだ日や覚え直しのための予備を2週間とります。残りの日数で、まだ解いていない問題を割ります。</li><li>復習は、新しい問題より先にします。</li><li>最近の復習の正解が6割に届かないときは、新しい問題を半分にします。ただし、1日の数が初めの1.5倍を超えたときは、終わらなくなるので減らしません。</li><li>休んだ後などに、復習が60問を超えてたまったときは、3日ほどに分けて出します。追いつくまで、新しい問題は休みます。ただし、終わらなくなるときは続けます。</li><li>毎日計算し直します。休んでも、次の日に全部は足さず、残りの日に分けます。1日の数は、予備の期間も使って、なるべく初めの3倍までにします。</li><li>始めるのが遅いときは、演習の期間を全体の3分の1まで、予備を10分の1までに縮めます。</li></ul>目安なので、多く解いても、少なくてもかまいません。</li>`;
  return { plan, today, heap, cap, done, home, why, met, fin, near, how };
})();
