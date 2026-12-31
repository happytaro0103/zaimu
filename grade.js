// 答案の自動採点。学習アプリで同じものを使う。端末の中だけで、採点の項目ごとに決めた言葉・条文・金額が答案にあるかを調べる。文の意味は読まない。決まりは、親ページの STUDY.md「答案の自動採点」
'use strict';
const Grade = (() => {
  const KJ = { 〇: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  const kan = s => { let n = 0, d = 0; for(const c of s){ if(c === '千' || c === '百' || c === '十'){ n += (d || 1) * (c === '千' ? 1000 : c === '百' ? 100 : 10); d = 0; } else d = KJ[c]; } return n + d; };
  // 書き方の違いをそろえる：全角と半角、条文番号（第37条第1項・37①）、日付（令和5年3月1日・R5.3.1）、金額（6,500,000円・650万円・六百五十万円）、割合（5%・百分の五・一・一倍）、送り仮名、かなと漢字
  const SAME = [[/差し?押さ?え?/g, '差押'], [/差押替え/g, '差押換え'], [/取り?消し?/g, '取消'], [/取り?下げ?/g, '取下'], [/申し?立て?/g, '申立'], [/申し?込み?/g, '申込'], [/引き?渡し?/g, '引渡'], [/買い?受け?/g, '買受'], [/買い?入れ?/g, '買入'], [/繰り?上げ?/g, '繰上'], [/払い?戻し?/g, '払戻'], [/差し?引[いきく]/g, '差引'],
    [/出来/g, 'でき'], [/でき(ません|ず)/g, 'できない'], [/しません|せず/g, 'しない'], [/([らわかさた])ず/g, '$1ない'], [/ありません/g, 'ない'], [/することができ/g, 'でき'], [/ことができ/g, 'でき'], [/または/g, '又は'], [/および/g, '及び'], [/もしくは/g, '若しくは'], [/とき/g, '時'], [/のち|あと/g, '後'], [/ほか/g, '他'], [/もっとも/g, '最も'], [/ただちに/g, '直ちに'], [/遡/g, 'さかのぼ'], [/見なす/g, 'みなす'], [/あん分|案分/g, '按分'], [/隠ぺい/g, '隠蔽'], [/懲役/g, '拘禁刑'], [/半額|半分/g, '1/2'], [/届いた/g, '送達された'], [/支?払わない/g, '納付しない'], [/重要財産/g, '重要な財産'], [/パーセント/g, '%']];
  const norm = s => SAME.reduce((t, [a, b]) => t.replace(a, b), s.replace(/[①-⑳]/g, c => `[${c.charCodeAt(0) - 0x245f}]`).normalize('NFKC').replace(/(\d),(?=\d{3})/g, '$1').replace(/(\d)千(?=万|円)/g, (_, a) => a + '000').replace(/([一二三四五六七八九十百]+|〇)・([〇一二三四五六七八九]+)/g, (m, a, b, i, t) => /分の$/.test(t.slice(0, i)) || /^(倍|%|パーセント)/.test(t.slice(i + m.length)) ? (a === '〇' ? 0 : kan(a)) + '.' + [...b].map(kan).join('') : m).replace(/(?:百|100)分の(\d+(?:\.\d+)?|[一二三四五六七八九十]+)/g, (_, k) => (/\d/.test(k) ? k : kan(k)) + '%').replace(/[ \t　、,・「」『』*]/g, '')
    .replace(/[一二三四五六七八九十百千]+(?=条|項|年|月|日|回|人|円|歳|万|億|倍|%|パーセント|を加え|分の|[かカヶケ箇ヵ]月)/g, kan).replace(/元年/g, '1年').replace(/分の([一二三四五六七八九十百]+)/g, (_, k) => '分の' + kan(k)).replace(/(\d+)分の(\d+(?:\.\d+)?)/g, '$2/$1').replace(/(\d)\/100(?!\d)/g, '$1%').replace(/(令和|平成|[RH令平](?=\d))/g, '').replace(/(^|[^\d.])(\d{1,2})\.(\d{1,2})\.(\d{1,2})(?![\d.])/g, '$1$2年$3月$4日')
    .replace(/第?(\d+)項/g, '[$1]').replace(RegExp(G.law || '^(?!)', 'g'), '法').replace(/国税通則法|通則(?![法令])/g, '通則法')
    .replace(/(法|令|則)?第?(\d+)条(?:の(\d+))?/g, (_, l, a, b) => (l || '法') + a + (b ? 'の' + b : '')).replace(/(\d+)0000円/g, '$1万円').replace(/(\d+)0000万/g, '$1億').replace(/(\d)[かカヶケ箇ヵ]月/g, '$1月'));
  // 数字の途中、ほかの法律の条文（「通則法52」の「法52」）、「不」の付く反対の言葉（「不動産」の「動産」）、すぐ後で打ち消した言葉（「特殊関係者に当たらない」）には当てない
  const has = (t, w, neg) => { for(let i = t.indexOf(w); i >= 0; i = t.indexOf(w, i + 1)){ const a = t[i - 1] || '', b = t[i + w.length] || ''; if(a === '不' || /^\d/.test(w) && /[\d.]/.test(a) || /\d$/.test(w) && /[\d.]/.test(b) || !neg && /^(に|には|で|では|は)?(当たらない|該当しない|ない)/.test(t.slice(i + w.length)) || w[0] === '法' && /[則民税託刑]/.test(a)) continue; return true; } return false; };
  // 項目の名前の頭にある「問1」「⑴」。答案に同じ見出しがあれば（⑴は、箇条書きにも使うので、2つ以上あれば）、その見出しの中だけを見る
  const HEAD = [[/^問([1-9])/, /^\s*[(\[〔【*]*問\s*([1-9])/, 2], [/^\(([1-9])\)/, /^\s*[〔【*]*(?:設?問\s*)?\(([1-9])\)/, 3]], kind = p => HEAD.find(h => h[0].test(p.normalize('NFKC')));
  const split = (a, h) => { const o = { all: a }; let k = ''; a.split('\n').forEach(l => { const m = l.normalize('NFKC').match(h[1]); if(m) k = m[1]; if(k) o[k] = (o[k] || '') + l + '\n'; }); return o; };
  // 言葉の書き方：'表示=言い方|言い方'。「…」でつないだものは、同じ1文の中に全部あるとき
  function check(points, keys, answer){
    return points.map((p, i) => {
      const h = kind(p), part = h && split(answer, h), q = h && p.normalize('NFKC').match(h[0])[1], sen = norm(!h || Object.keys(part).length < h[2] ? answer : part[q] || '').split(/[。\n]/), hit = [], miss = [];
      keys[i].forEach(k => { const [l, r] = k.includes('=') ? k.split('=') : [k.split('|')[0], k]; (r.split('|').some(w => { const ws = w.split('…').map(norm); return sen.some(s => ws.every(x => has(s, x, /ない|以外|除/.test(w)))); }) ? hit : miss).push(l); });
      return { g: !miss.length ? 'm' : hit.length * 2 >= keys[i].length ? 'h' : 'n', hit, miss };
    });
  }
  const G = { check, norm, law: '' }; return G;   // law：答案の中で「法」と読みかえる、その科目の法律の名前（'地方税法' など。2つ以上は | でつなぐ）。使う前に入れる
})();
if(typeof module !== 'undefined') module.exports = Grade;
