// 答えの欄。問題を画面に出したまま、下から引き上げて答えを入れる。学習アプリで同じものを使う（ans.css と組）。
// 大きさは、min：1つの欄だけを1行で（ほかの欄は、引き上げて見る）、mid：半分、max：広げる。電卓を開いている間は one：入れている欄だけを1行で出す。
'use strict';
const Ans = (() => {
  const $ = s => document.querySelector(s), S = document.createElement('section'); S.id = 'asheet'; S.hidden = true; S.setAttribute('aria-label', '答え');
  S.innerHTML = `<div class="ah"><button class="gp" type="button"><i></i></button><b id="at"></b><span class="m" id="ac"></span><button class="tx" id="aj" data-act="ajump" hidden></button><button class="tx" id="am" type="button" hidden></button></div>
<div class="ar"><button class="btn sub" data-act="amove:-1" aria-label="前の答えの欄">‹</button><b id="al"></b><div id="ab"></div><button class="btn sub" data-act="amove:1" aria-label="次の答えの欄">›</button></div>`;
  document.querySelector('#act').before(S);
  const B = $('#ab'), H = $('.ah'), G = $('.gp'); let size = 'min', key = '', n = 0, base = '', back = false, hold = false, shut = () => {};
  const isOne = () => S.classList.contains('as-one');
  // メモ。途中の計算などを、問題ごとに書いておく欄（紙の下書きの代わり）。押すと、答えの欄と入れかわる。o.memo がある問題だけに付ける。電卓の間に押したときは、戻ると電卓に戻る
  const M = $('#am'); let memo = false, T = '', was = null;
  const memoOn = v => { const m = $('#memo'); if(!m) return; if(v){ was = { size, one: isOne() }; if(isOne()) shut(); if(size === 'min') size = 'mid'; memo = true; paint(); B.scrollTop = 0; } else { memo = false; size = was ? was.size : size; paint(); const u = units()[n]; if(was && was.one && u) box(u).click(); else if(u && size !== 'min') B.scrollTop += u.getBoundingClientRect().top - B.getBoundingClientRect().top - 14; } };
  M.addEventListener('click', () => { memoOn(!memo); M.focus({ preventScroll: true }); });
  // 答えの欄の1つ分（金額の欄・選ぶ欄・文を書く欄）。横画面では、いつも全部を見せる
  const units = () => [...B.querySelectorAll('label.in,.wq,textarea')].filter(e => e.id !== 'memo' && (e.tagName !== 'TEXTAREA' || !e.closest('.wq'))), box = u => u.querySelector('input,select,textarea') || u, land = matchMedia('(orientation:landscape) and (max-height:500px)');
  const paint = one => { const min = !one && size === 'min' && !land.matches, u = units(); if(one) memo = false; S.toggleAttribute('data-m', memo); M.textContent = memo ? '答えに戻る' : 'メモ'; $('#at').textContent = memo ? 'メモ' : T; n = Math.max(0, Math.min(n, u.length - 1)); S.className = 'as-' + (one ? 'one' : min ? 'min' : size === 'min' ? 'mid' : size); u.forEach((x, i) => x.classList.toggle('cur', (one || min) && i === n)); foot(); $('#al').textContent = min && memo ? 'メモ' : min && u[n] && u[n].tagName === 'TEXTAREA' ? T : '';
    if(!one && !min) B.querySelectorAll('textarea').forEach(t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; }); lab(); };
  const isKb = () => document.body.classList.contains('kb'), isTall = () => document.body.classList.contains('tall'), lab = () => { const k = isKb(), open = k ? isTall() : isOne() || size !== 'min'; G.setAttribute('aria-expanded', open); G.setAttribute('aria-label', k ? open ? '書く欄を1行に戻す' : '書く欄を広げる' : open ? '答えの欄をたたむ' : '答えの欄を開く'); };
  // 文だけで答え、問いごとに欄が分かれる問題では、下のボタンで ⑴ → ⑵ → 次の問題（1問だけのときは、採点する）と進む。base：問題の移動か採点だけの、元のボタン
  const asks = () => { const u = units(); return u.length > 1 && u.every(x => x.matches('.wq')) ? u : []; }, nm = x => x.querySelector('p').firstChild.textContent;
  function foot(){ const u = asks(), A = $('#act'); if(!u.length || !base) return; const d = document.createElement('div'); d.innerHTML = base; const r = d.querySelector('.mvr'), b = r ? [...r.querySelectorAll('.btn')] : [...d.children], f = document.activeElement && A.contains(document.activeElement), end = n === u.length - 1, st = i => `<button class="btn sub" type="button" data-st="${i}" aria-label="${i > n ? '次' : '前'}の問い（${nm(u[i])}）">${i > n ? nm(u[i]) + 'へ ›' : '‹ ' + nm(u[i]) + 'へ'}</button>`;
    A.innerHTML = `<div class="row mvr">${n ? st(n - 1) : r ? b[0].outerHTML : '<button class="btn sub" disabled>‹ 前の問い</button>'}${r && !(end && !b.at(-1).matches('.sub')) ? `<span class="m">${r.dataset.at}</span>` : ''}${end ? b.at(-1).outerHTML : st(n + 1)}</div>`; if(f) A.querySelectorAll('.btn')[1].focus({ preventScroll: true }); }
  document.addEventListener('click', e => { const t = e.target.closest('#act .btn'); if(!t) return; back = t === t.parentNode.firstElementChild; if(!t.dataset.st) return; n = +t.dataset.st; memo = false; paint(); const x = asks()[n]; show(box(x)); if(size !== 'min') B.scrollTop += x.getBoundingClientRect().top - B.getBoundingClientRect().top - 14; }, true);
  // 問題文を、その欄の問いまで動かす。⑴は、「問1」の行より後にあるものを問いとみる。欄に番号の名前がなければ、何番目かで探す
  const show = t => { const h = t.dataset.h, m = $('#main'); let p; if(h){ const a = [...m.querySelectorAll('.intro p,.doc p')], x = e => e.textContent.trim(), from = kd(h) ? 0 : a.map(e => /^問\d/.test(x(e))).lastIndexOf(true) + 1, l = a.slice(from).filter(e => x(e).startsWith(h)); p = kd(h) ? l.at(-1) : l[0]; } else if(asks().length) p = m.querySelectorAll('.intro .l1')[t.dataset.w]; if(p) m.scrollTop += p.getBoundingClientRect().top - m.getBoundingClientRect().top - 16; };
  // o：{ key: 問題の名前（変わったら size に戻す）, size, t: 見出し, html: 中身, memo: メモの中身（なければ、メモを付けない） }。なければ隠す
  function set(o){ S.hidden = !o; base = o ? $('#act').innerHTML : ''; if(!o){ B.innerHTML = key = ''; return; } const y = B.scrollTop, same = o.key === key; const go = !same && hold; if(!same){ key = o.key; if(!hold) size = o.size; } hold = false; T = o.t; M.hidden = o.memo == null; if(!same) memo = false; $('#ac').textContent = ''; B.innerHTML = o.html + (o.memo == null ? '' : `<div class="mm"><textarea id="memo" maxlength="5000" aria-label="メモ"></textarea></div>`); B.querySelectorAll('textarea').forEach(t => { t.placeholder = 'ここに書く'; }); if(o.memo != null){ $('#memo').value = o.memo; $('#memo').placeholder = '途中の計算や、後で戻る所を書く'; } if(!same) n = go && asks().length ? back ? asks().length - 1 : 0 : Math.max(0, units().findIndex(u => !box(u).value.trim())); paint(); B.scrollTop = same ? y : 0; }
  // 下のメニューの所に出すボタン（#act に入れる）。mv：1回分を通すときの、前と次の問題 [[画面, 名前], …]。端は空。at：何問目か。act：最後の問題で、「次の問題」の代わりに出すボタン
  const bar = (mv, at, act) => { if(!mv) return act || ''; const b = i => `<button class="btn sub" data-act="${mv[i] ? 'amv:' + mv[i][0] : ''}" aria-label="${i ? '次' : '前'}の問題${mv[i] ? '（' + mv[i][1] + '）' : ''}"${mv[i] ? '' : ' disabled'}>${i ? '次の問題 ›' : '‹ 前の問題'}</button>`; return `<div class="row mvr" data-at="${at}">${b(0)}${act || `<span class="m">${at}</span>${b(1)}`}</div>`; };
  // e：電卓で入れている欄。jump：「問題の①を見る」の文字
  function one(e, jump){ const i = e && B.contains(e) ? units().findIndex(u => u.contains(e)) : -1; if(i < 0) return isOne() && paint(); n = i; $('#aj').textContent = jump || ''; $('#aj').hidden = !jump; const a = [...B.querySelectorAll('label.in')], k = a.indexOf(units()[n]); S.querySelectorAll('.ar>.btn').forEach((x, i) => { x.hidden = a.length < 2; x.disabled = !a[k + (i ? 1 : -1)]; }); paint(true); }
  const to = s => { if(isOne()) shut(); const min = size === 'min' && s !== size; size = s; paint(); const u = units()[n]; if(min && n) B.scrollTop += u.getBoundingClientRect().top - B.getBoundingClientRect().top - 14; }, count = t => { $('#ac').textContent = t; };
  // e の欄を見せる。1行のときは1行のまま、その欄に替える
  const pick = e => { if(isOne()) shut(); const i = units().findIndex(u => u.contains(e)); if(i >= 0) n = i; paint(); };
  B.addEventListener('focusin', e => { const i = units().findIndex(u => u.contains(e.target)); if(i >= 0 && i !== n && !isOne()){ n = i; if(S.classList.contains('as-min')) paint(); else foot(); } }); land.addEventListener('change', () => paint(isOne()));
  // つまみと見出しを、指で上下に動かす。離した所にいちばん近い大きさにする。つまみを押しただけなら、開く・たたむ
  let d = null; const top = () => S.getBoundingClientRect().bottom, room = () => document.body.clientHeight;
  H.addEventListener('pointerdown', e => { if(e.button || !G.offsetHeight || e.target.closest('button:not(.gp)')) return; d = { y: e.clientY, off: e.clientY - S.getBoundingClientRect().top, mv: false, kb: isKb() }; H.setPointerCapture(e.pointerId); });
  H.addEventListener('pointermove', e => { if(!d || !d.mv && Math.abs(e.clientY - d.y) < (d.kb ? 14 : 6)) return; if(d.kb){ d.mv = true; return tall(e.clientY < d.y); } if(!d.mv){ d.mv = true; if(isOne()) shut(); S.className = 'as-drag'; } S.style.height = Math.max(H.offsetHeight, Math.min(room() - 230, top() - e.clientY + d.off)) + 'px'; });
  const end = e => { if(!d) return; const mv = d.mv, kb = d.kb, h = S.offsetHeight, lo = H.offsetHeight, mid = room() * .44, hi = room() - 230; d = null; S.style.height = ''; if(kb && mv) wait(); else if(mv) to(h < (lo + mid) / 2 ? 'min' : h < (mid + hi) / 2 ? 'mid' : 'max'); else if(e.type === 'pointerup') tap(); };
  const wait = () => { skip = true; setTimeout(() => skip = false, 400); }, tap = () => { wait(); if(isKb()) return tall(!isTall()); to(!isOne() && size === 'mid' ? 'min' : 'mid'); }; let skip = false;
  H.addEventListener('pointerup', end); H.addEventListener('pointercancel', end); G.addEventListener('click', () => { if(!skip) tap(); skip = false; });   // キーボードと読み上げでは click だけが来る
  H.addEventListener('mousedown', e => { if(isKb()) e.preventDefault(); });   // 書いている間につまみを触っても、スマホのキーボードを閉じない
  // 文章の答え。スマホのキーボードが出ている間は、残りの高さに画面を収め、問題と欄の両方を見せる（iPhone では、何もしないと画面ごと上へずれる）
  // その間は欄を1行だけにし（ans.css の body.kb）、いま書いている行を見せる。行の位置は、同じ幅の見えない写しで測る
  const line = one => { const t = document.activeElement; if(isTall() && one !== 1 || !document.body.classList.contains('kb') && !S.classList.contains('as-min') || !t || t.tagName !== 'TEXTAREA' || !B.contains(t)) return; const c = getComputedStyle(t), d = document.createElement('div'), e = document.createElement('span'); d.style.cssText = `position:fixed;left:-9999px;top:0;visibility:hidden;white-space:pre-wrap;overflow-wrap:${c.overflowWrap};word-break:${c.wordBreak};box-sizing:content-box;width:${t.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight)}px;font:${c.font};letter-spacing:${c.letterSpacing};line-height:${c.lineHeight}`; e.textContent = t.value.slice(t.selectionEnd) || '.'; d.append(t.value.slice(0, t.selectionEnd), e); document.body.append(d); const h = parseFloat(c.lineHeight); t.scrollTop = Math.max(0, Math.round((e.getClientRects()[0].top - d.getBoundingClientRect().top) / h) - (isTall() ? 2 : 0)) * h; d.remove(); };
  // 書いている間に、つまみを引き上げるか押すと、5行ほどに広げる（複数行をなぞって選び、消せるように）。広げている間は、欄の中を自由にスクロールできる。キーボードを閉じると、1行に戻る
  const tall = v => { if(v === isTall()) return; document.body.classList.toggle('tall', v); lab(); line(1); };
  document.addEventListener('selectionchange', () => requestAnimationFrame(() => line())); B.addEventListener('input', () => requestAnimationFrame(() => line()));
  // iPhone では、キーボードが出たことの知らせが来なかったり、innerHeight も一緒に縮んだり、後から画面が上へずれたりする。
  // そこで、書いている間は見えている範囲（visualViewport）を続けて調べ、画面をいつもその範囲に合わせる。比べる高さは、書いていないときの高さ
  let last = null, tm = 0, t0 = 0, kbH = 0; const vv = window.visualViewport, full = {}, st = document.body.style, touch = matchMedia('(pointer:coarse)');
  const wr = () => { const t = document.activeElement; return t && t.tagName === 'TEXTAREA' && B.contains(t) ? t : null; };
  const fit = () => {
    const t = wr(), w = innerWidth, h = vv.height, z = vv.scale < 1.05; if(!t && !last && z) full[w] = Math.max(full[w] || 0, h);
    const gap = (full[w] || innerHeight) - h, real = z && gap > 120, soon = touch.matches && Date.now() - t0 < 1200, on = !!t && z && (real || soon), was = document.body.classList.contains('kb'); if(on && real) kbH = gap;
    document.body.classList.toggle('kb', on); if(on !== was){ document.body.classList.remove('tall'); lab(); }   // メモも、答えの欄と同じ。1行で始め、つまみで広げる
   
    if(on){ const g = real ? h : h - (kbH || h * .5), y = Math.max(0, vv.offsetTop) + 'px', x = g + 'px'; last = t; if(st.top !== y) st.top = y; if(st.height !== x){ st.height = x; st.bottom = 'auto'; st.setProperty('--kh', x); } if(!was) line(); }   // soon：キーボードが出きる前に、先に縮めておく
    else { st.top = st.height = st.bottom = ''; if(was){ scrollTo(0, 0); const e = t || last; e.style.height = 'auto'; e.style.height = e.scrollHeight + 2 + 'px'; } if(!t && last){ const e = last; last = null; setTimeout(() => { e.scrollTop = 0; if(e.isConnected && !wr()) B.scrollTop += e.getBoundingClientRect().top - B.getBoundingClientRect().top - 44; }, 100); } }   // 閉じたら、書いていた欄を見せる
    if(!t && tm){ clearInterval(tm); tm = 0; }
  };
  if(vv){ fit(); for(const n of ['resize', 'scroll']) vv.addEventListener(n, fit); B.addEventListener('focusin', () => { if(!wr()) return; if(!tm){ t0 = Date.now(); tm = setInterval(fit, 100); } fit(); }); B.addEventListener('focusout', e => { const t = e.target; setTimeout(() => { fit(); if(S.classList.contains('as-min') && document.activeElement !== t) t.scrollTop = 0; }, 50); }); }
  // 問いごとの欄。hs：問いの見出し（['⑴','⑵'] か ['問1','問2']）。記録は、見出しを付けた1つの答案のまま（採点も同じ）。欄の中の行が見出しと同じ形で始まるときは、頭に「・」を付けて区別する
  const Z = n => `[${n}${String.fromCharCode(0xff10 + +n)}]`, kd = h => h[0] === '問', hd = (h, n) => RegExp('^\\s*' + (kd(h) ? `問\\s*${n}` : `(?:[${n === '[1-9１-９]' ? '⑴-⑼' : h}]|[(（]${n}[)）])`)), any = h => hd(h, '[1-9１-９]'), num = h => String(kd(h) ? +h.slice(1) : h.charCodeAt(0) - 0x2473);
  const cut = (s, hs) => { const o = hs.map(() => []); let k = 0; const R = hs.map(h => hd(h, Z(num(h)))), A = any(hs[0]); (s || '').split('\n').forEach(l => { const i = R.findIndex(r => r.test(l)); if(i >= 0){ k = i; l = l.replace(R[i], '').replace(/^[ 　]/, ''); } else if(l[0] === '・' && A.test(l.slice(1))) l = l.slice(1); if(i >= 0 || o[k].length || l) o[k].push(l); }); return o.map(a => a.join('\n')); };
  const paste = (v, hs) => v.some(x => x.trim()) ? hs.map((h, i) => h + '　' + v[i].split('\n').map((l, j) => j && any(h).test(l) ? '・' + l : l).join('\n')).join('\n') : '';
  const boxes = () => [...B.querySelectorAll('[data-h]')], heads = () => boxes().map(t => t.dataset.h);
  const parts = { cut, paste, join: () => paste(boxes().map(t => t.value), heads()), fill: s => cut(s, heads()).forEach((v, i) => { boxes()[i].value = v; }), html: (hs, s, w) => cut(s, hs).map((v, i) => `<div class="wq"><p class="m">${hs[i]}<span>の${w}</span></p><textarea id="w${i}" data-w="${i}" data-h="${hs[i]}" maxlength="${Math.floor(19000 / hs.length)}" aria-label="${hs[i]}の${w}">\n${v.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</textarea></div>`).join('') };
  // 文を書く欄を押すと、問題文をその問いまで動かす
  B.addEventListener('focusin', e => { const t = e.target; if(t.tagName === 'TEXTAREA') setTimeout(() => { if(document.activeElement === t) show(t); }, 380); });
  return { bar, memoOn, hold: () => { hold = true; }, parts, set, one, to, pick, count, box: B, onShut: f => { shut = f; } };
})();
