# AI の利用一覧（SQUARE ENIX GAME CONTEST 2026 の申告用）

コンテストの「AI利用ガイドライン」が公開されたら、この表と照らして申告の書き方と、作り直しが必要な所を決める。
回数はコミットの記録から数えた目安（2026-12-02 時点）。

| 作ったもの | 使ったAI | 人がしたこと | 主な場所 |
|---|---|---|---|
| ゲームのコード（盤面・配達・地図・切手帳・紙芝居の再生ほか） | Claude（Anthropic：Opus 5.5、Opus 5.6、Sonnet 5.5、Haiku 5.5）、Codex CLI（OpenAI：gpt-6.1-sol、gpt-6.2-sol） | 遊びの仕様の決定、実機での確認と修正の指示 | `products/word-guild/guild/*.mjs`、`tests/` |
| 企画・遊びの設計 | Claude（Fable 5.2、Opus 5.5） | 方向の決定（題名、集める遊び、まれびと、紙芝居など）と採否 | `企画.md` |
| 絵（背景、人物、紙魚、まれびと、門、ボタン、紙芝居の部品、タイトル絵） | OpenAI の画像生成（Codex CLI 経由：gpt-6-astra、gpt-6.1-terra、gpt-6.2-astra） | 絵の指示、選定、破綻の指摘。切り抜き・合成・位置合わせはスクリプト（`tools/kami-*.py`、`tools/key-shift-leg.py` ほか） | `products/word-guild/art/`、`art/work/` |
| 紙芝居の絵コンテ（56通＋色つき57場面） | Codex CLI（gpt-6.1-sol、gpt-6.2-sol）、Claude（Opus 5.5、Opus 5.6） | 見せ方の決まり（動かさない・大きさをそろえる・吹き出しをやめる等）の決定 | `data/work/kamishibai/` |
| 物語の英文（56通・280行）と和訳、追伸 | Claude（Opus 5.5）が執筆、gpt-6.1-sol が点検、gpt-6-astra と Claude（Opus 5.6）が修正 | 物語の筋と人物の決定 | `products/word-guild/data/story.json` ほか |
| 語の和訳・品詞・例句（1,400語＋まれびと280語） | Claude（Haiku 5.5 ほか）、gpt-6-luna で照合 | 語の選び方の決定 | `products/word-guild/data/words.json`、`rare.json` |
| 曲（5曲） | Claude が音符をPythonで書いた。主題は Opus 5.5（郵便局・配達・大物・白紙卿）、配達以外の3曲の編曲と、まれびとの曲は Opus 5.6（配達の曲は Opus 5.5 のバージョンのまま）。音は録音素材（VSCO 2 CE と VCSL、CC0。FluidR3_GM、MIT）と、自作の合成音で作った。音楽生成AIは使っていない | 採否と注文（雰囲気、使う場面） | `tools/music/*.py`、`products/word-guild/audio/` |
| 効果音 | Claude がコードで合成（WebAudio） | — | `products/word-guild/guild/music.mjs` |
| 英語の読みあげ | 端末の音声合成（Web Speech API）。録音や音声生成AIは使っていない | — | `products/word-guild/guild/dom.mjs` |

## 申告で気をつけること

- 絵はすべて生成画像をもとにしている。ガイドラインが「生成画像の使用不可」や「学習元の説明が必要」なら、絵の作り直しか、人の手による加筆の範囲の説明が要る。
- 権利の保証：生成物の利用条件（各サービスの規約上、出力の権利は利用者にある）を応募前に読み直す。
