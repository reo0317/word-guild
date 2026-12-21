import {createArt, createSave} from './host.mjs';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const status = document.querySelector('#status');
const blobUrl = bytes => URL.createObjectURL(new Blob([bytes], {type: 'image/webp'}));
const dataUrl = bytes => new Promise(resolve => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.readAsDataURL(new Blob([bytes], {type: 'image/webp'}));
});
// ページの制限で blob: の絵が使えないときは data: にする
const TINY = Uint8Array.from(atob('UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA=='), c => c.charCodeAt(0));
const blobWorks = await Promise.race([wait(2000).then(() => false), new Promise(resolve => {
  const image = new Image();
  image.onload = () => resolve(true);
  image.onerror = () => resolve(false);
  image.src = blobUrl(TINY);
})]);
const index = await (await fetch('p/index.json')).json();
const art = globalThis.kirihareArt = createArt({index, toUrl: blobWorks ? async bytes => blobUrl(bytes) : dataUrl});
art.watch(document.body);

let local = null;
try { local = localStorage; } catch { /* 端末には残せない */ }
let docs = null;
const cloud = {
  async read() {
    const [db, user] = await Promise.all([globalThis.claude?.use('db'), globalThis.claude?.use('user')]);
    const id = await user?.id();
    if (!db || !id) throw new Error('no store');
    docs = {save: db.doc(`data/users/${id}/save`), old: db.doc(`data/users/${id}/save-old`)};
    for (let attempt = 0; attempt < 4; attempt++) {
      const snapshot = await docs.save.get();
      if (!snapshot.metadata?.fromCache) return snapshot.exists ? snapshot.data() : null;
      await wait(1000);
    }
    throw new Error('not confirmed');
  },
  write: body => docs.save.set(body),
  keep: body => docs.old.set(body),
};
const save = createSave({local, cloud, onState(state) {
  status.textContent = state === 'saved' ? '' : '記録を写せていません。通信を確かめてください。';
}});
globalThis.kirihareHost = {storage: save.storage, review: true};
let started = false;
const linking = save.link().then(replaced => { if (replaced && started) location.reload(); return true; })
  .catch(() => { status.textContent = '記録がこの端末だけに残る状態です。開き直すと直ることがあります。'; return false; });
await Promise.race([linking, wait(10000)]);
started = true;
document.addEventListener('visibilitychange', () => { if (document.hidden) void save.flush(); });
await import('./guild/app.js');
