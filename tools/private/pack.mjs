// 絵の束。先頭に印と目次を持つ1つの書庫：'KPAK'、目次の長さ（u32 LE）、目次の JSON [[名前, 大きさ], …]、中身。
const MAGIC = 0x4b41504b; // 'KPAK'

export function packBytes(files) {
  const toc = new TextEncoder().encode(JSON.stringify(files.map(([name, bytes]) => [name, bytes.length])));
  const out = new Uint8Array(8 + toc.length + files.reduce((sum, [, bytes]) => sum + bytes.length, 0));
  const view = new DataView(out.buffer);
  view.setUint32(0, MAGIC, true);
  view.setUint32(4, toc.length, true);
  out.set(toc, 8);
  let at = 8 + toc.length;
  for (const [, bytes] of files) { out.set(bytes, at); at += bytes.length; }
  return out;
}

export function unpackBytes(buffer) {
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== MAGIC) throw new Error('絵の束ではありません');
  let at = 8 + view.getUint32(4, true);
  return JSON.parse(new TextDecoder().decode(buffer.slice(8, at))).map(([name, size]) => [name, buffer.slice(at, at += size)]);
}
