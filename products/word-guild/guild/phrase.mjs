// 日本語の文を、文節の切れ目だけで折り返す。
// 端末の Intl.Segmenter で語に分け、助詞や活用の続きを前の語につなげて文節にし、
// 切れ目に幅のない空白（U+200B）を入れる。折り返しの決まりは style.css の word-break: keep-all。
const ZW = '\u200B';
const KANA = /^[\u3041-\u309fー]+$/;
const HAN = /[\u4e00-\u9fff々]/;
const KATA = /^[\u30a0-\u30ffー]+$/;
const JA = /[\u3041-\u30ff\u4e00-\u9fff々]/;
const OPEN = /^[「『（【〈《〔［“(]+$/;
const CLOSE = /^[\p{P}\p{S}\s]+$/u;
// ひらがなだけでも、新しい文節のはじめになる語。ここに無いひらがなの語は前につなげる。
const HEADS = new Set(`この その あの どの これ それ あれ どれ ここ そこ あそこ どこ こう そう ああ どう こんな そんな あんな どんな
だれ なに なぜ いつ いつも いつか もう まだ また まず ただ やはり やっと すぐ ずっと もっと きっと ずいぶん とても たくさん ほんの ほんとう
みんな みな わたし わたしたち ぼく ぼくたち おれ あなた あなたたち あの日 わし ひと ひとつ ふたつ ふたり ひとり ひとつも もの もうひとつ
そして しかし だから けれど それでも それから それに もし たとえ あと まるで まるごと すべて ぜんぶ
さっき いま きのう きょう あした あす けさ ゆうべ まっすぐ ゆっくり そっと ふっと じっと ふと すっと はっと ぴたり こつん ひと声 さあ ほら ねえ はい いいえ
いちばん はじめ はじめて おかえり ありがとう おかしい やさしい うれしい かなしい おいしい あたたかい あたらしい ちいさな おおきな
なぞる なぞって つかう ひらく ひらいて もらう わかる わからない おなじ とじる えらぶ うしろ となり そば まわり むこう あいだ うち わけ
かすかに かすか あかり ともる ともす ともった かばん ふた いくつ いくら どうか どうぞ どうして どちら こちら そちら あちら`.split(/\s+/));
// 「の」「を」「は」などのあとに来ても、前から離さない語。これ以外の2字以上のひらがなの語は、助詞のあとなら新しい文節にする。
const FOLLOW = new Set(`みたい よう ような ように だけ しか まで から より ほど など くらい ぐらい ので のに こそ さえ でも には とは では ばかり かも です でし でした だっ だった
ある いる ない なる する なく なかっ いう いっ あっ なっ あり なり たち こと とき ため ほう まま もの わけ うち つもり はず ところ もう いた いて した して され させ られ れる られる ます まし ませ たい たく って とか なら だろ だろう たら たり ながら とたん よね かな かしら のだ んだ について として によって えった`.split(/\s+/));
const PARTICLE = /^(の|を|が|は|も|に|へ|で|と|や)$/;
// 動詞をつなげた言い方（読み終える、貼り直す）の後ろがわ。
const SECOND = /^(終|直|返|上|下|出|込|忘|写|続|始|合|切|付|替|取|抜|越|去|残|はじめ|おわ|つづけ|だし|こん|回)/;
// 前の語とひと続きに読む、漢字まじりの短い語（形式名詞と補助動詞）。
const TAILS = /^(方|人|時|前|後|中|上|下|内|間|度|回|匹|語|枚|通|年|日|月|分|秒|個|本|軒|歳|番|行|区|円|丸|船長|局長|町長|商会|台|号|室|目|的|者|家|屋|店|長|側|際|所|たち|さん|様|氏|君|達|用|製|化|性|風|等|つ|来る|来た|来て|行く|行った|行って|見る|見て|置く|置いて|置いた|出す|出した|出して|切る|切った|始める|始めた|始めて|続ける|続けた|直す|直した|直して|込む|込んだ|込んで|合う|合った|合って|上げる|上げた|上げて|下さい|致します)$/;

let segmenter = null;
function words(text) {
  if (!globalThis.Intl?.Segmenter) return null;
  segmenter ??= new Intl.Segmenter('ja', {granularity: 'word'});
  return Array.from(segmenter.segment(text), part => part.segment);
}

export function phrases(text) {
  const tokens = words(text);
  if (!tokens) return [text];
  const out = [];
  let open = false; // 直前が開きかっこ。次の語を必ずつなげる
  let last = '';
  for (const token of tokens) {
    const push = () => { out.push(token); };
    const join = () => { if (out.length) out[out.length - 1] += token; else out.push(token); };
    if (OPEN.test(token)) { push(); open = true; last = token; continue; }
    if (open) { join(); if (!CLOSE.test(token)) open = false; last = token; continue; }
    if (CLOSE.test(token) || /^[んっゃゅょーァィゥェォッャュョ]/.test(token)) { join(); last = token; continue; }
    const afterStop = /[、。！？…―」』）】〉》〕\s]$/.test(last);
    let glue = false;
    if (out.length && !afterStop) {
      if (SECOND.test(token) && /[\u4e00-\u9fff々][いきしちにみりびぎえけせてねべめれ]$/.test(last)) glue = true;
      else if (/^(いちばん|もう|第)$/.test(last)) glue = !/^[ぁ-ん]{3,}/.test(token);
      else if (KANA.test(token)) glue = !HEADS.has(token) && !(PARTICLE.test(last) && token.length > 1 && !FOLLOW.has(token)) || (last === 'だ' && token === 'そう');
      else if (/^[0-9０-９A-Za-z]/.test(token)) glue = /[0-9０-９A-Za-z＋+×\/.]$/.test(last) || /^第$/.test(last);
      else if (/[0-9０-９]$/.test(last)) glue = true;
      else if (HAN.test(last.slice(-1)) && HAN.test(token[0])) glue = true; // 漢字の続きは複合語とみなす
      else if (KATA.test(last) && KATA.test(token)) glue = true;
      else if (KATA.test(last) && TAILS.test(token)) glue = true;
      else if (/^(お|ご|第|約|全|各|毎|再|新|旧|元|前|今|白|小|大|ひと|ふた)$/.test(last)) glue = true;
    }
    // 閉じかっこのすぐ後の「と」「って」「の」などは前につなげる
    if (out.length && /[」』）】〉》〕…―]$/.test(last) && KANA.test(token) && !HEADS.has(token)) glue = true;
    if (glue) join(); else push();
    last = token;
  }
  return out.filter(Boolean);
}

export function phraseBreaks(text) {
  if (!text || text.includes(ZW) || !JA.test(text)) return text;
  const parts = phrases(text);
  return parts.length > 1 ? parts.join(ZW) : text;
}

// 字幕の改行を決める。max は1行に入る字数。
// 文と読点の切れ目をいちばんに選び、次に「は」「が」「て」のあとで分ける。
const END = /[、。]$/;
const SENTENCE = /[。！？]\s*$/;
const QUOTED = /[。！？」』]\s*$/;
const size = line => Array.from(line.replace(END, '')).reduce((sum, c) => sum + (/[ -~]/.test(c) ? .6 : 1), 0);

// 文節のあとで行を変えるときの、読みにくさ。
const BREAKS = [
  [QUOTED, 0],
  [/、$/, .5],
  [/[…―]$/, 1],
  [/(?:[はがもて]|んで|いで|から|ので|のに|ながら|たら|なら|ると|れば)$/, 2],
  [/[をにへとで]$/, 3],
  [/[のいなうくぐすつぬぶむるた]$/, 15], // 「紙の｜上に」のように、次の語にかかっている
  [/./, 4],
];

function lineCost(parts, start, end, max) {
  const line = parts.slice(start, end);
  const text = line.join('');
  const width = size(text);
  if (width > max && line.length > 1) return Infinity;
  const inside = line.slice(0, -1);
  const last = parts[end - 1];
  const next = parts[end] ?? '';
  const whole = (!start || QUOTED.test(parts[start - 1])) && (!next || QUOTED.test(last));
  const cost = BREAKS.find(([tail]) => tail.test(last))[1];
  const quote = text.lastIndexOf('「');
  return 5 // 行は少ないほうがよい
    + (!next ? 0 : next[0] === '「' ? Math.min(cost, 2) : cost)
    + (/に$/.test(last) && /^(?:向か|出し|なっ|なる|し[てた])/.test(next) ? 4 : 0) // 「声に｜出して」と離さない
    + (width <= 4 && line.length < parts.length ? 3 : 0) // 「なのに、」だけの行を作らない
    + inside.filter(part => SENTENCE.test(part)).length * (whole ? 1 : 7) // 途中で切れた文を、別の文と同じ行に置かない
    + inside.filter(part => /」$/.test(part)).length
    + (quote > 0 && !text.includes('」', quote) ? 5 : 0) // 行の途中で始めたせりふを、次の行へまたがせない
    + 1.5 * (1 - Math.min(1, width / max)) ** 2; // 行の長さをそろえる
}

export function captionLines(text, max = 20) {
  const parts = phrases(text);
  const best = [{cost: 0, lines: []}]; // best[n]：はじめの n 文節の、いちばん読みやすい分け方
  for (let end = 1; end <= parts.length; end++) {
    for (let start = 0; start < end; start++) {
      const {cost: before, lines} = best[start];
      const cost = before + lineCost(parts, start, end, max) + (lines.length >= 3 ? 20 : 0); // 字幕の枠は3行ぶん
      if (!best[end] || cost < best[end].cost) best[end] = {cost, lines: [...lines, parts.slice(start, end).join('')]};
    }
  }
  return best[parts.length].lines;
}

// 字幕を出す。行の終わりの読点と句点は、改行がその代わりになるので画面には出さない。
export function setCaption(element, text) {
  const style = globalThis.getComputedStyle?.(element);
  const width = style ? element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) : 0;
  const lines = captionLines(text, width > 0 ? width / parseFloat(style.fontSize) : undefined).map(line => line.trim().replace(END, ''));
  if (lines.length < 2) { element.textContent = lines[0]; return; }
  element.replaceChildren(...lines.map(line => {
    const span = document.createElement('span');
    span.className = 'phrase-line';
    span.textContent = line;
    return span;
  }));
}

const SKIP = 'script,style,textarea,input,select,svg,pre,code,[data-raw]';

function dress(node) {
  const value = node.nodeValue;
  if (!value || value.length < 6 || value.includes(ZW) || !JA.test(value)) return;
  if (!node.parentElement || node.parentElement.closest(SKIP)) return;
  const next = phraseBreaks(value);
  if (next !== value) node.nodeValue = next;
}

function walk(root) {
  if (root.nodeType === 3) { dress(root); return; }
  if (root.nodeType !== 1 || root.closest?.(SKIP)) return;
  const walker = document.createTreeWalker(root, 4);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(dress);
}

// 画面に出た文に、あとから切れ目を入れる。文を作る側は何も気にしなくてよい。
export function watchPhrases(root = document.body) {
  if (!globalThis.Intl?.Segmenter || !globalThis.MutationObserver) return () => {};
  document.documentElement.classList.add('phrased');
  walk(root);
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'characterData') dress(record.target);
      else record.addedNodes.forEach(walk);
    }
  });
  observer.observe(root, {childList: true, subtree: true, characterData: true});
  return () => observer.disconnect();
}
