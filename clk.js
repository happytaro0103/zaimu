// 長い問題（過去問など）の時計。始める画面・上段の残り時間（押すと止まり、もう一度押すと動く）・続きから始める画面。学習アプリで同じものを使う（見た目は ans.css）
// 1問ごとの短い時計（一問一答など。自動で始まる）は、app.js の T
'use strict';
const Clk = (() => {
  const M = document.querySelector('#main'), B = document.createElement('button'), I = d => `<svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">${d}</svg>`;
  const STOP = I('<rect x="1.5" y="1" width="3" height="10" rx="1"/><rect x="7.5" y="1" width="3" height="10" rx="1"/>'), GO = I('<path d="M2.5 1.2v9.6L11 6z"/>');
  B.id = 'ck'; B.type = 'button'; B.className = 'pill'; B.hidden = true; B.innerHTML = '<span></span><b></b><i></i>'; document.querySelector('#gear').before(B);
  let o = null, look = false, was = '';   // o：{ get, set, ours：今の画面の問題を計っている時計か, busy：1問ごとの時計が出ているか, name }。app.js から渡す   look：止めたまま、問題を見ているか
  const N = document.createElement('p'); N.id = 'cs'; N.setAttribute('role', 'status'); N.hidden = true; document.querySelector('header').after(N); let gone = 0;   // 止めたことの、短い知らせ
  const say = () => { N.hidden = false; N.textContent = '時計を止めました。問題に戻ると、続きから始められます。'; clearTimeout(gone); gone = setTimeout(() => { N.hidden = true; }, 5000); };
  const spot = {}, card1 = () => !!document.querySelector('#v .begin');   // spot：離れたときに見ていた所
  const text = ms => { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const left = () => { const c = o.get(); return c ? c.end ? Math.max(0, c.end - Date.now()) : c.left : 0; }, runs = () => !!(o.get() && o.get().end && left());
  const turn = on => { const c = o.get(), l = left(); if(c && l && !!c.end !== on) o.set({ id: c.id, end: on ? Date.now() + l : 0, left: on ? 0 : l }); };
  // 計り始める。残りのある時計があれば、消してよいかを確かめる
  function start(id, mins){ const c = o.get(), l = left(); if(l && !confirm(c.id === id ? '時計を初めに戻して、計り直しますか。' : `${o.name(c.id)}の時計（残り${text(l)}）を消して、計り始めますか。`)) return false; look = false; o.set({ id, end: Date.now() + mins * 6e4, left: 0 }); face(); return true; }
  // 画面を描く前（from：今の画面）と、描いた後に呼ぶ。ほかの画面へ移ったら時計を止め、戻ったときは「続きから始める」を先に出す
  const leave = from => { if(!card1()) spot[from] = M.scrollTop; };
  function move(){ if(!o.get() || o.ours()){ N.hidden = true; return; } look = false; if(runs()){ turn(false); say(); } else N.hidden = true; }
  const waits = id => { const c = o.get(); return !!c && c.id === id && !c.end && !!left() && !look; };
  const back = (on, draw) => { look = true; if(on) turn(true); draw(); M.scrollTop = spot[(history.state || {}).h] || 0; face(); };
  function face(){
    const c = o.get(), l = left(), on = !!c && !o.busy() && !card1() && o.ours(); B.hidden = !on; if(!on){ was = ''; return; }
    const s = !l ? 'over' : c.end ? 'run' : 'off', [w, b, i] = B.children; if(s !== was){ was = s; B.className = 'pill ' + s; B.disabled = !l; w.textContent = { over: '', run: '残り', off: '停止' }[s]; i.innerHTML = { over: '', run: STOP, off: GO }[s]; B.setAttribute('aria-live', s === 'over' ? 'polite' : 'off'); }
    const t = l ? text(l) : '時間です'; if(b.textContent !== t) b.textContent = t; const a = l ? `残り${Math.floor(l / 6e4)}分。${c.end ? '時計を止める' : '時計は止まっています。続きから動かす'}` : t; if(B.getAttribute('aria-label') !== a) B.setAttribute('aria-label', a); }
  const box = (a, b, act1, t1, act2, t2, m) => `<div class="card begin"><p class="m">${a}</p><p class="bm">${b}</p><button class="btn" data-act="${act1}">${t1}</button><button class="btn sub" data-act="${act2}">${t2}</button><p class="m">${m}</p></div>`;
  // 始める画面。問題を読む前から計れるように、問題は、始めた後に出す
  const card = m => box('目安の時間', m + '分', 'begin:1', '時間を計って始める', 'begin', '計らずに始める', '始めると、問題が出ます。時計は、画面の上で止められます。ほかの画面へ移ると、自動で止まります。');
  const again = () => box('時計を止めています', '残り' + text(left()), 'back:1', '続きから始める', 'back', '止めたまま問題を見る', '入れた答えは、残っています。');
  // 始めた後に、題名の下に出すボタン
  const redo = id => `<p><button class="btn sub ca" data-act="reclock">${(o.get() || {}).id === id ? '時間を計り直す' : '時間を計る'}</button></p>`;
  B.addEventListener('click', () => { look = true; turn(!o.get().end); face(); });
  return { init(x){ o = x; setInterval(() => { if(o.get() && o.get().end) face(); }, 250); }, start, stop(){ look = true; turn(false); face(); }, leave, move, waits, back, face, left, runs, text, card, again, redo };
})();
