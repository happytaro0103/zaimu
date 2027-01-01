// 根拠の文書へのリンク。学習アプリで同じものを使う。
// 1. 番号の付いた文書（通達・通知）：DATA.docs = { 名前: { url, at: { 番号: 場所 } } }（data/docs.js。道具が作る）に書いておくと、解説の「通知4の2の14」「基通39-7」などの番号が、その場所へのリンクになる。続きの番号（「・」「、」「〜」の後）も同じ。
//    場所は、数字なら PDF のページ（「（95ページ）」と出す）、文字なら url の後ろに足す住所。at にない番号は、リンクにしない（検査が見つける）。at を書かなければ、名前だけを url へのリンクにする（その場所を直接開けない文書）。
// 2. 分野の全体の根拠：DATA.f[分野].src = [ '法令名と条文番号（自動でリンクになる）や、リンクのない慣行の説明', ['文書の名前', 住所, [['第14項 債権の額', 場所], …]], … ]。要点の終わりに「根拠にしたもの」として出す。
'use strict';
const Doc = (() => {
  const NO = '(?:第\\d+章)?\\d+(?:の\\d+)*(?:\\(\\d+\\)(?=-))?(?:-\\d+(?:の\\d+)*)*(?![\\d年月日人円回件％%万億か])(?:\\(\\d+\\)[ア-コ]?)*(?:なお書)?', made = new Map();
  const a = (url, at, text) => `<a href="${url}${at == null ? '' : typeof at === 'number' ? '#page=' + at : at}" target="_blank" rel="noopener">${text}${typeof at === 'number' ? `（${at}ページ）` : ''}</a>`;
  const re = docs => { if(!made.has(docs)){ let r = null; const names = Object.keys(docs || {}).filter(k => docs[k].at).sort((x, y) => y.length - x.length); try{ if(names.length) r = new RegExp(`(?<![\\p{sc=Han}])(${names.join('|')})(${NO}(?:[・、〜]${NO})*)`, 'gu'); }catch(e){} made.set(docs, r); } return made.get(docs); };   // 前の文字を見る書き方が使えない古い iPhone では、リンクを付けずに動かす
  // 「2の1(3)イ」は、(3) の場所があればそこ、なければ「2の1」の場所
  const place = (D, t) => { let k = t.replace(/なお書$/, '').replace(/[ア-コ]$/, ''); while(D.at[k] == null && /\)$/.test(k)) k = k.replace(/\(\d+\)[ア-コ]?$/, ''); return D.at[k]; };
  const link = (h, docs) => { for(const [k, d] of Object.entries(docs || {})) if(!d.at) h = h.replaceAll(k, a(d.url, null, k)); const r = re(docs); return r ? h.replace(r, (_, name, body) => { let first = name; return body.replace(new RegExp(NO, 'gu'), t => { const D = docs[name], p = place(D, t), s = first + t; first = ''; return p == null ? s : a(D.url, p, s); }); }) : h; };
  const list = (src, rich) => src && src.length ? `<details class="card src"><summary>根拠にしたもの</summary><ul>${src.map(x => typeof x === 'string' ? `<li>${rich(x)}</li>` : `<li>${a(x[1], null, x[0])}${(x[2] || []).map(([t, at]) => `<span>${a(x[1], at, t)}</span>`).join('')}</li>`).join('')}</ul></details>` : '';
  return { link, list };
})();
if(typeof module === 'object') module.exports = Doc;
