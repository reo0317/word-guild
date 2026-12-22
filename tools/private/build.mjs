// 非公開で遊ぶ版（claude.ai の非公開ページに載せる一式）を作る。
// 使い方：ESBUILD=…/node_modules/esbuild/lib/main.js node tools/private/build.mjs 出力先
// 出力先に page.html（ページ本体）と、その横に置くファイル、置くファイルの一覧 files.json ができる。
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {packBytes} from './pack.mjs';
const {build} = createRequire(import.meta.url)(process.env.ESBUILD ?? 'esbuild');
const HERE = import.meta.dirname;
const GAME = path.join(HERE, '../../products/word-guild');
const OUT = path.resolve(process.argv[2]);
fs.mkdirSync(OUT, {recursive: true});
if (fs.readdirSync(OUT).length) throw new Error('出力先は空のフォルダにしてください');

const copy = (from, to = from) => { fs.mkdirSync(path.dirname(path.join(OUT, to)), {recursive: true}); fs.copyFileSync(path.join(GAME, from), path.join(OUT, to)); };
for (const name of ['style.css', 'album.css', 'letter.css', 'map.css']) copy(name);
for (const dir of ['data', 'art', 'art/road']) {
  for (const name of fs.readdirSync(path.join(GAME, dir))) if (/\.(json|webp)$/.test(name)) copy(`${dir}/${name}`);
}

// 曲：ページは .m4a を受けつけないので、音はそのまま .mp4 の入れ物に移す（ffmpeg を使う）
fs.mkdirSync(path.join(OUT, 'audio'));
for (const name of fs.readdirSync(path.join(GAME, 'audio')).filter(name => name.endsWith('.m4a'))) {
  execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(GAME, 'audio', name), '-vn', '-c', 'copy', path.join(OUT, 'audio', name.replace('.m4a', '.mp4'))]);
}

// 語の絵は街灯の順に20枚、紙芝居は2本ずつ束ねる
const read = name => JSON.parse(fs.readFileSync(path.join(GAME, 'data', name)));
const art = read('wordart.json');
const shelfOf = new Map([...read('words.json'), ...read('rare.json')].map(word => [art[word.id]?.g, word.shelf]));
const list = dir => fs.readdirSync(path.join(GAME, 'art', dir)).filter(name => name.endsWith('.webp')).map(name => `${dir}/${name.slice(0, -5)}`);
const words = list('word').sort((a, b) => (shelfOf.get(a.slice(5)) ?? 99) - (shelfOf.get(b.slice(5)) ?? 99) || a.localeCompare(b));
const cards = fs.readdirSync(path.join(GAME, 'art/kami')).sort().map(dir => list(`kami/${dir}`));
const chunks = [];
for (let i = 0; i < words.length; i += 20) chunks.push(words.slice(i, i + 20));
for (let i = 0; i < cards.length; i += 2) chunks.push(cards.slice(i, i + 2).flat());
const index = {};
fs.mkdirSync(path.join(OUT, 'p'));
chunks.forEach((names, i) => {
  const files = names.map(name => fs.readFileSync(path.join(GAME, 'art', `${name}.webp`)));
  fs.writeFileSync(path.join(OUT, 'p', `${i}.bin`), packBytes(names.map((name, k) => [name, files[k]])));
  index[i] = names;
});
fs.writeFileSync(path.join(OUT, 'p/index.json'), JSON.stringify(index));
for (const {art: file} of (await import(path.join(GAME, 'guild/review.mjs'))).CHAPTERS) if (file.startsWith('art/kami/')) copy(file);

// 絵の読みこみ口だけを、束から取り出す形に差しかえる（ゲームの元のファイルは変えない）
const PATCHES = {
  'music.mjs': [['../audio/${scene}.m4a', '../audio/${scene}.mp4']],
  'chara-svg.mjs': [['esc(base + (spec.wordart ? `art/word/${spec.wordart.g}.webp` : bodyFile(spec.species)))',
    'esc(globalThis.kirihareArt.now(base + (spec.wordart ? `art/word/${spec.wordart.g}.webp` : bodyFile(spec.species))))']],
  'kamishibai.mjs': [['image.src = url;', 'globalThis.kirihareArt.url(url).then(next => { image.src = next; });']],
  'kami-play.mjs': [['new ImageClass().src = new URL(`../art/${name}.webp`, import.meta.url).href;', 'void globalThis.kirihareArt.url(new URL(`../art/${name}.webp`, import.meta.url).href);']],
};
const patched = new Set();
const plugin = {name: 'art', setup(b) {
  b.onLoad({filter: /guild\/[\w-]+\.mjs$/}, ({path: file}) => {
    let contents = fs.readFileSync(file, 'utf8');
    for (const [from, to] of PATCHES[path.basename(file)] ?? []) {
      if (contents.split(from).length !== 2) throw new Error(`差しかえる所が見つかりません：${file} ${from}`);
      contents = contents.replace(from, () => to);
      patched.add(path.basename(file));
    }
    return {contents, loader: 'js'};
  });
}};
const common = {bundle: true, format: 'esm', target: 'safari16.4', minify: true, legalComments: 'none', logLevel: 'warning'};
await build({...common, entryPoints: [path.join(GAME, 'app.mjs')], outfile: path.join(OUT, 'guild/app.js'), plugins: [plugin]});
await build({...common, entryPoints: [path.join(HERE, 'boot.mjs')], outfile: path.join(OUT, 'boot.js'), external: ['./guild/app.js']});
if (patched.size !== Object.keys(PATCHES).length) throw new Error('差しかえが足りません');
fs.copyFileSync(path.join(HERE, 'page.html'), path.join(OUT, 'page.html'));

const files = fs.readdirSync(OUT, {recursive: true}).filter(name => fs.statSync(path.join(OUT, name)).isFile() && name !== 'page.html')
  .map(name => [name, fs.statSync(path.join(OUT, name)).size]);
const total = files.reduce((sum, [, size]) => sum + size, 0);
console.log(files.length, 'files', (total / 1e6).toFixed(1), 'MB');
if (files.length > 505 || total > 250e6) throw new Error('1ページに載る量をこえました');
