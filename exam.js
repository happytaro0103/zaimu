/* 試験日。次に来る税理士試験の初日を、自動で選ぶ。学習アプリで同じものを使う（片方だけを直さない）。
   ・国税審議会の予定が出たら、PLAN に初日を足す。予定がない年は、8月2日〜8日の間の火曜日を、仮の日付にする（2026年・2027年は、これで公式の日付と合う）。
   ・試験の3日間が終わった次の日から、次の年に変わる。
   ・自分で選んだ日付は、その日が終わるまで、自動より優先する。 */
'use strict';
const EXAM = (() => {
  const PLAN = { 2027: '2027-08-03' }, DAYS = 3;
  const num = s => { const m = /^(20\d\d)-(\d\d)-(\d\d)$/.exec(s); return m ? Math.round(Date.UTC(m[1], m[2] - 1, m[3]) / 864e5) : 0; };   // 1970年1月1日から何日目か
  const first = y => { if(PLAN[y]) return PLAN[y]; let d = 2; while(new Date(Date.UTC(y, 7, d)).getUTCDay() !== 2) d++; return `${y}-08-0${d}`; };
  // own:自分で選んだ日付（なければ空）   t:今日   返すもの { date:日付, left:あと何日か, kind:'own' 自分で選んだ・'plan' 公式の予定・'temp' 仮 }
  const pick = (own, t) => {
    let y = new Date(t * 864e5).getUTCFullYear(); if(num(first(y)) + DAYS <= t) y++;
    const auto = first(y), mine = num(own) >= t && own !== auto, date = mine ? own : auto;
    return { date, left: num(date) - t, kind: mine ? 'own' : PLAN[y] ? 'plan' : 'temp' };
  };
  const ja = s => s.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, '$1年$2月$3日');
  // 設定の画面の説明
  const note = (own, t) => { const e = pick(own, t); if(own && num(own) < t && own !== e.date) return `選んだ日付（${ja(own)}）は過ぎているので、次の試験の初日（${ja(e.date)}）を使います。`; return e.kind === 'own' ? `自分で選んだ日付（${ja(e.date)}）です。この日が過ぎると、自動に戻ります。<button class="tx" data-act="examAuto">自動に戻す</button>` : `次の試験の初日（${ja(e.date)}）を、自動で選んでいます。${e.kind === 'plan' ? '国税審議会の予定の日付です。' : '予定がまだ出ていないので、仮の日付です。'}`; };
  // ホームの案内
  const home = (own, t) => { const e = pick(own, t); return e.left > 0 ? `試験日まで、あと${e.left}日${e.kind === 'temp' ? '（仮の日付）' : ''}` : e.left === 0 && e.kind === 'own' ? '今日は試験日です。' : '試験の期間中です。'; };
  return { pick, note, home };
})();
