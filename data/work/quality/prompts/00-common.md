# 共通の約束（全担当）

- 目的：『霧晴れ郵便局』（products/word-guild/、iPhone Safari 向けの英単語パズル）の品質を、商用ゲームとして通用する水準まで上げること。AI の新機能を使うこと自体は目的ではない。
- 依頼者（作者 Reo）と進行役（Claude Opus）の提案に問題があれば、根拠を示して遠慮なく反論すること。
- 確認できた事実と推測をはっきり分けて書く（例：「確認：…（根拠：ファイル名・行、画面写真名、実行結果）」「推測：…」）。実際に確認していないものを確認済みとして書かない。できなかったことは正直に書く。
- 書き込んでよいのは、自分の担当フォルダ（下に指定）だけ。products/ 以下のゲーム本体、ほかの担当のフォルダ、tests/ は変更しない（読むのは自由）。products/word-guild/assets/ は開かない。
- ゲームの実行：リポジトリ直下から `python3 -m http.server 8018` で http://localhost:8018/products/word-guild/index.html に配られている（動いていなければ自分で起動）。Playwright は `import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'`、`chromium.launch()`（だめなら executablePath:'/opt/pw-browsers/chromium'）。スマホ幅は viewport 390x844。
- 進捗の入れ方：localStorage 'wordGuild.progress.v1' に JSON（形式は guild/store.mjs。例 {v:1,words:{id:[box,due,seen]},rares:{},quests:40,lastDay:20000,gates:[1]}）。'?dev=1#boss' で保存しない白紙卿の対決が始まる。音を切るには localStorage 'kiriharePost.sound'='off'。
- 日本語で書く。
