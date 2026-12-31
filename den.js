// 計算問題の電卓。税理士試験に持ち込める電卓と同じ範囲の機能にする（計算過程を遡って見る機能と、プログラム機能は付けない）。
// https://www.nta.go.jp/taxes/zeirishi/zeirishishiken/qa/qa05.htm の問31
'use strict';
const Den = (() => {
  // t:表示の数 end:次の数字で打ち直すか a・op:左の数と記号 k:定数計算 m:メモリー g:総合計 r:端数処理の番号 last:前に押したキー
  const make = () => ({ t: '0', end: false, a: 0, op: '', k: null, m: 0, g: 0, r: 0, last: '' });
  const ROUND = ['', '切捨て', '四捨五入', '切上げ'], ERR = 'エラー';
  const f = (a, op, b) => op === '＋' ? a + b : op === '−' ? a - b : op === '×' ? a * b : a / b;
  const trim = v => +v.toPrecision(12);
  const cut = (v, r) => { const x = Math.abs(trim(v)), s = v < 0 ? -1 : 1; return !r ? v : s * (r === 1 ? Math.floor(x) : r === 2 ? Math.floor(x + .5) : Math.ceil(x)) || 0; };
  function press(s, k){
    const last = s.last; s.last = k;
    if(k === 'AC') return Object.assign(s, make(), { m: s.m, r: s.r, last: k });
    if(k === '端数'){ s.r = (s.r + 1) % 4; return s; }
    if(s.t === ERR){ if(k !== 'C') return s; Object.assign(s, { t: '0', op: '', k: null, end: false }); return s; }
    const x = Number(s.t), show = v => { v = trim(v); s.t = Number.isFinite(v) && Math.abs(v) < 1e12 ? v.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 8 }) : ERR; if(s.t === '-0') s.t = '0'; s.end = true; };
    const total = v => { show(cut(v, s.r)); if(s.t !== ERR) s.g = trim(s.g + Number(s.t)); };
    if(/^[\d.]+$/.test(k)){
      if(s.end){ s.t = '0'; s.end = false; }
      if(k === '.' ? !s.t.includes('.') : s.t.replace(/\D/g, '').length + k.length <= 12) s.t = s.t === '0' && k !== '.' ? String(+k) : s.t + k;
    }
    else if(k === '←'){ if(!s.end){ s.t = s.t.slice(0, -1); if(!s.t || s.t === '-') s.t = '0'; } }
    else if(k === 'C'){ s.t = '0'; s.end = false; }
    else if(k === '±') s.t = s.t[0] === '-' ? s.t.slice(1) : x ? '-' + s.t : s.t;
    else if(k === '√') show(x < 0 ? NaN : cut(Math.sqrt(x), s.r));
    else if(k === '税込') show(cut(x * 110 / 100, s.r));
    else if(k === '税抜') show(cut(x * 100 / 110, s.r));
    else if(k === 'M＋'){ s.m = trim(s.m + x); s.end = true; }
    else if(k === 'M−'){ s.m = trim(s.m - x); s.end = true; }
    else if(k === 'MRC'){ if(last === 'MRC') s.m = 0; else show(s.m); }
    else if(k === 'GT'){ if(last === 'GT') s.g = 0; else show(s.g); }
    else if(k === '%'){ if(s.op){ const { a, op } = s; s.op = ''; total(op === '×' ? a * x / 100 : op === '÷' ? a / x * 100 : f(a, op, a * x / 100)); } else show(cut(x / 100, s.r)); }
    else if(k === '＝'){ if(s.k) total(f(x, s.k.op, s.k.a)); else if(s.op){ const { a, op } = s; s.op = ''; total(f(a, op, x)); } s.end = true; }
    else if(k === last && s.op === k){ s.k = { a: s.a, op: k }; s.op = ''; }
    else { s.k = null; if(s.op && !(s.end && '＋−×÷'.includes(last))) show(f(s.a, s.op, x)); s.a = Number(s.t); s.op = s.t === ERR ? '' : k; s.end = true; }
    return s;
  }
  const text = s => { if(s.t === ERR) return ERR; const [i, d] = s.t.split('.'); return (i[0] === '-' ? '-' : '') + Math.abs(i).toLocaleString('ja-JP') + (d == null ? '' : '.' + d); };
  const marks = s => [s.m ? 'M' : '', s.g ? 'GT' : '', s.k ? 'K ' + s.k.op : s.op, ROUND[s.r]].filter(Boolean).join('　');
  return { make, press, text, marks };
})();
if(typeof module === 'object') module.exports = Den;
