// 長い問題の目次。上段の題の代わりに、今見ている所を出し、押すとすぐ下に目次を開く。学習アプリで同じものを使う（ans.css と組）
'use strict';
const Toc = (() => {
  const $ = s => document.querySelector(s), M = $('#main'), H = $('#ttl'), B = document.createElement('button'), D = document.createElement('section');
  B.id = 'tb'; B.type = 'button'; B.className = 'pill'; B.hidden = true; B.setAttribute('aria-controls', 'toc'); B.innerHTML = '<span></span><i aria-hidden="true">▾</i>'; H.after(B);
  D.id = 'toc'; D.hidden = true; D.setAttribute('aria-label', '目次'); D.innerHTML = '<button type="button" class="bk" data-i="back" hidden></button><div></div>'; $('header').after(D);
  let L = [], at = -1, back = null, key = '';
  const top = e => e.getBoundingClientRect().top - M.getBoundingClientRect().top;
  const name = i => { const x = L[i]; let p = ''; for(let j = i, d = x.d; j-- > 0 && d > 0;) if(L[j].d < d){ d = L[j].d; p = L[j].s + '　' + p; } return [p, x.s]; };
  // 見出しの上に少し余白が残っていても、その見出しを読んでいるとみなす。画面の外の見出しは、読み終えたものとして数える
  function look(){ if(B.hidden) return; let i = -1; L.forEach((x, j) => { if(x.e.isConnected && x.e.offsetParent && top(x.e) < Math.min(90, M.clientHeight / 2)) i = j; }); if(i === at) return; at = i; const [p, s] = i < 0 ? ['', '目次'] : name(i), t = p + s; B.classList.toggle('long', t.length > 8); B.firstChild.innerHTML = '<em></em><b></b>'; B.querySelector('em').textContent = p; B.querySelector('b').textContent = s; B.setAttribute('aria-label', (i < 0 ? '' : '今見ている所：' + t + '。') + '目次を開く'); }
  function shut(focus){ if(D.hidden) return; D.hidden = true; B.setAttribute('aria-expanded', false); if(focus) B.focus({ preventScroll: true }); }
  const row = (t, d, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.dataset.i = i; b.style.paddingLeft = 20 + d * 18 + 'px'; return b; };
  function open(){
    const l = D.lastChild, k = D.firstChild; l.textContent = ''; k.hidden = !back; if(back) k.textContent = (back.t.length > 14 ? back.t.slice(0, 13) + '…' : back.t) + 'に戻る';
    L.forEach((x, i) => { if(!x.e.offsetParent) return; const b = row(x.t, x.d, i); if(i === at) b.setAttribute('aria-current', 'location'); l.append(b); });
    D.hidden = false; B.setAttribute('aria-expanded', true); const m = M.getBoundingClientRect(); D.style.top = m.top + 'px'; D.style.maxHeight = Math.max(170, Math.min(m.height, innerHeight * .7)) + 'px'; D.style.width = m.width + 'px';
    const c = l.querySelector('[aria-current]'); l.scrollTop = c ? c.offsetTop - l.clientHeight / 2 + c.offsetHeight / 2 : 0; }
  const mark = () => { back = { y: M.scrollTop, t: at < 0 ? '問題の初め' : name(at).join('') }; };   // 移る前の場所を覚える
  D.addEventListener('click', e => { const b = e.target.closest('button'); if(!b) return; const y = b.dataset.i === 'back' ? back.y : M.scrollTop + top(L[b.dataset.i].e) - 18; mark(); shut(true); M.scrollTop = y; look(); });
  B.addEventListener('click', () => D.hidden ? open() : shut());
  document.addEventListener('pointerdown', e => { if(!D.contains(e.target) && !B.contains(e.target)) shut(); });
  document.addEventListener('keydown', e => { if(e.key === 'Escape' && !D.hidden){ e.stopImmediatePropagation(); shut(true); } }, true);   // 目次だけを閉じ、電卓は閉じない
  let w = 0; M.addEventListener('scroll', () => { if(!w) w = requestAnimationFrame(() => { w = 0; look(); }); }, { passive: true }); addEventListener('resize', () => { shut(); look(); });
  // 画面を描いた後に呼ぶ。k：問題の名前、l：[{ e: 見出しの要素, t: 目次の文, s: 上段の短い名前, d: 段 }]。問題が3画面分より短いか、見出しが1つ以下なら出さない
  function set(k, l = [], box){ shut(); if(k !== key){ key = k; back = null; } const on = l.length > 1 && box && box.offsetHeight > (innerHeight - 160) * 3; L = on ? l : []; at = -2; B.hidden = !on; H.classList.toggle('vh', on); look(); }
  return { set, look, mark, shut };
})();
