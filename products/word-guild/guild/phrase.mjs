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
ある いる ない なる する なく なかっ いう いっ あっ なっ あり なり たち こと とき ため ほう まま もの わけ うち つもり はず ところ もう いた いて した して され させ られ れる られる ます まし ませ たい たく って とか なら だろ だろう たら たり ながら とたん よね かな かしら のだ んだ について として によって`.split(/\s+/));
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
      else if (/^(お|ご|第|約|全|各|毎|再|新|旧|元|前|今|白|小|大)$/.test(last)) glue = true;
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

// 字幕を、文と読点の切れ目で分ける。戻り値は「文ごとの、読点までのかたまり」。
export function clauses(text) {
  const sentences = [];
  let start = 0;
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const next = text[i + 1] ?? '';
    if ('「『'.includes(c)) depth++;
    if ('」』'.includes(c)) depth--;
    const stop = '。！？'.includes(c) && !/[。！？」』]/.test(next);
    const quoted = c === '」' && depth === 0 && !/[、。！？とがをはにのもでっや]/.test(next);
    if (next && (stop || quoted)) { sentences.push(text.slice(start, i + 1)); start = i + 1; }
  }
  sentences.push(text.slice(start));
  return sentences.map(sentence => {
    const parts = [];
    for (const part of sentence.trim().match(/[^、]*、|[^、]+$/g) ?? []) {
      // 「なのに、」「これ」のような短いかたまりだけを、行に残さない
      const tail = part.replace(/[「」『』。！？]/g, '');
      if (parts.length && (parts[parts.length - 1].length <= 4 || tail.length <= 3 || /^って/.test(part))) parts[parts.length - 1] += part;
      else parts.push(part);
    }
    return parts;
  }).filter(parts => parts.length);
}

// 絵本のように、文と読点の切れ目で行を変える字幕を作る。
export function setCaption(element, text) {
  const sentences = clauses(text);
  if (sentences.flat().length < 2) { element.textContent = text; return; }
  const block = children => {
    const span = document.createElement('span');
    span.className = 'phrase-line';
    span.append(...children);
    return span;
  };
  element.replaceChildren(...sentences.map(parts => (
    block(parts.length > 1 ? parts.map(part => block([part])) : parts)
  )));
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
