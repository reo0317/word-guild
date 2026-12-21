// 非公開で遊ぶ版（claude.ai の非公開ページ）の土台。ゲーム本体より先に動く。
// 1) 記録：端末の localStorage に書き、同じものを自分だけの保存領域（db の data/users/自分）へ写す。
//    ページの中の localStorage は iPhone で消えることがあるため、写しの方を本体として扱う。
// 2) 絵：ファイル数の上限に収めるためまとめた束（p/NNN.bin）から、使うときに取り出す。
const PLACEHOLDER = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#';
const MIRRORED = 'wordGuild.progress.v1';
const STAMP = 'kirihare.savedAt'; // この端末で最後に書いた時刻
const BASE = 'kirihare.syncedAt';  // 最後に写しとそろえたときの時刻

export function createArt({index, fetcher = fetch, toUrl}) {
  const packs = new Map();
  const urls = new Map();
  const nameOf = path => /art\/((?:word|kami)\/.+)\.webp/.exec(path)?.[1];
  function pack(id) {
    if (!packs.has(id)) {
      packs.set(id, (async () => {
        const response = await fetcher(`p/${id}.bin`);
        if (!response.ok) throw new Error(`pack ${id}`);
        const bytes = await response.arrayBuffer();
        let at = 0;
        for (const [name, size] of index[id]) { urls.set(name, await toUrl(bytes.slice(at, at + size))); at += size; }
      })().catch(error => { packs.delete(id); throw error; }));
    }
    return packs.get(id);
  }
  const packOf = new Map(Object.entries(index).flatMap(([id, files]) => files.map(([name]) => [name, id])));
  async function url(path) {
    const name = nameOf(path);
    if (!packOf.has(name)) return path;
    try { await pack(packOf.get(name)); } catch { await new Promise(r => setTimeout(r, 800)); try { await pack(packOf.get(name)); } catch { return path; } }
    return urls.get(name);
  }
  // 文字列の中へすぐ埋めこむ用。まだ無ければ透明な絵を置き、届いたら差しかえる。
  const now = path => urls.get(nameOf(path)) ?? (packOf.has(nameOf(path)) ? PLACEHOLDER + path : path);
  function fill(root) {
    const elements = [...(root.matches?.('image,img') ? [root] : []), ...(root.querySelectorAll?.('image,img') ?? [])];
    for (const element of elements) {
      const attribute = element.localName === 'image' ? 'href' : 'src';
      const value = element.getAttribute(attribute);
      if (value?.startsWith(PLACEHOLDER)) {
        url(value.slice(PLACEHOLDER.length)).then(next => { if (element.getAttribute(attribute) === value) element.setAttribute(attribute, next); });
      }
    }
  }
  function watch(root) {
    new MutationObserver(records => { for (const record of records) record.addedNodes.forEach(node => { if (node.nodeType === 1) fill(node); }); })
      .observe(root, {childList: true, subtree: true});
  }
  return {url, now, watch};
}

// cloud：{read() → {at, items} | null（まだ無い）／throw（分からない）, write(body), keep(body)}
export function createSave({local, cloud, now = Date.now, delay = 1200, later = setTimeout, onState = () => {}}) {
  const memory = new Map();
  const read = key => { try { return local.getItem(key); } catch { return memory.get(key) ?? null; } };
  const write = (key, value) => { memory.set(key, value); try { local.setItem(key, value); } catch { /* メモリだけ */ } };
  const remove = key => { memory.delete(key); try { local.removeItem(key); } catch { /* 無い */ } };
  let linked = false, dirty = false, busy = false, waiting = false;
  const items = () => Object.fromEntries([MIRRORED, `${MIRRORED}.pending`].map(key => [key, read(key)]).filter(([, value]) => value != null));
  const stamp = () => Number(read(STAMP)) || 0;
  const quests = saved => { try { return JSON.parse(saved[MIRRORED]).quests || 0; } catch { return -1; } };

  async function push() {
    if (!linked || busy || !dirty) return;
    busy = true; dirty = false;
    const at = stamp();
    try { await cloud.write({at, items: items()}); write(BASE, String(at)); onState('saved'); }
    catch { dirty = true; onState('unsaved'); if (!waiting) { waiting = true; later(() => { waiting = false; void push(); }, 15000); } }
    busy = false;
    if (dirty && !waiting) schedule();
  }
  function schedule() {
    if (waiting) return;
    waiting = true;
    later(() => { waiting = false; void push(); }, delay);
  }
  function changed(key) {
    if (!key.startsWith(MIRRORED) || key.endsWith('.backup')) return;
    write(STAMP, String(now()));
    dirty = true;
    if (linked) schedule();
  }
  const storage = {
    getItem: read,
    setItem(key, value) { write(key, String(value)); changed(key); },
    removeItem(key) { const had = read(key) != null; remove(key); if (had) changed(key); },
  };
  // 起動時に1度。写しがこの端末の続きの元なら端末を、別の端末で進んでいたら写しを使う
  // （配達の回数が端末の方が多いときだけ端末）。使わなかった方は控える。true：端末の記録を写しで置きかえた。
  async function link() {
    const saved = await cloud.read();
    const mine = items();
    let replaced = false;
    if (!saved?.items?.[MIRRORED]) dirty = Boolean(mine[MIRRORED]);
    else if (saved.at === stamp()) dirty = false;
    else if (mine[MIRRORED] && (saved.at === Number(read(BASE)) || quests(mine) > quests(saved.items))) {
      if (saved.at !== Number(read(BASE))) await cloud.keep(saved);
      dirty = true;
    } else {
      if (mine[MIRRORED]) await cloud.keep({at: stamp(), items: mine});
      for (const key of [MIRRORED, `${MIRRORED}.pending`]) if (saved.items[key] != null) write(key, saved.items[key]); else remove(key);
      write(STAMP, String(saved.at));
      write(BASE, String(saved.at));
      dirty = false;
      replaced = true;
    }
    linked = true;
    onState('saved');
    if (dirty) schedule();
    return replaced;
  }
  return {storage, link, flush: push};
}
