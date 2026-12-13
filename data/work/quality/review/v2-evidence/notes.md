# 審査A 第2回の検証ノート

[審査報告に戻る](../review-v2.md) ／ 2026年12月13日 UTC ／ リポジトリ e22c0ca。行番号はこの時点のもの。時刻の異なる2回の作業をまとめた。前回と再開後の両方で、誰の端末にも接続しないブラウザー内のテスト用保存を使用。

## 収録条件と読み方

- リポジトリ直下の既存の配信を使用。URL は http://localhost:8018/products/word-guild/index.html 。Playwright の Chromium 158.0.8127.88、縦 390 × 844 CSS px、DPR 1、isMobile と hasTouch 有効。73〜75のみ 375 × 667 と 320 × 568。タップはタッチ入力、ドラッグは CDP の touchStart、touchMove、touchEnd。スマホ幅でもエンジンは Chromium。実機 Safari、指での遮蔽、片手疲労、端末の音と表示の遅延、オフラインや長時間の発熱は評価外。
- 初見は中断前の [actions.log](actions.log) と01〜22。攻略データを入れない通常URLで、座標を画面ごとに指定した記録が残る。再開時にはこの記録と画面を見ている。自分で再度、保存なし、乱数固定なし、音の初期設定のままで78〜91を収録した。別の初見人数には数えない。[resume.log](resume.log) の最初のドラッグは旧盤面の LOOK の座標を流用したため不成立。その後は新しい盤面を読んで12語を入力した。誤操作率や所要時間をプレイヤー一般に外挿しない。
- 両ログは1行1配列。先頭は実行側のUNIXミリ秒、shot の末尾はナビゲーションから写真保存後までの performance.now()。撮影時刻はその画面が確認できた上限で、初描画時刻とは違う。01〜29は [play.mjs](play.mjs)、78〜91はログ先を変えた [resume.mjs](resume.mjs)。再生時に別の盤面になる。ファイル名より画面を優先する。例として21は地図に戻る前で、22が地図。63はすでに演出に入っている。
- その他のブラウザー検証は [mobile.mjs](mobile.mjs) の共通関数を使用。進捗、日付、音、乱数、動きを減らす設定は各スクリプト冒頭を参照。answer はデータの正答と表示マスを照合し、上下左右の経路を探索してマス中心をタッチする。正答率、難易度の体感、学習定着を測る方法ではない。実ブラウザー上での画面遷移と採点・保存を調べる目的。seed を固定しても効果音用の乱数消費などで配列は変わり得る。

## 追試用の索引

作業ディレクトリはこのフォルダ。画像ファイル名は固定なので原本を残す場合は同じ相対階層の作業コピーで実行する。通常のログ形式は1行1 JSON。ボス以外は通常URL。01〜77と default- は中断前の記録、78以降は再開後。sound.log は再開後に生成した。

|実行または記録|画像と内容|ログ|
|---|---|---|
|対話入力2回|01〜29、78〜91。初回、下線語の拡大、地図、帳面、設定、再訪|[初回](actions.log)・[再操作](resume.log)|
|`node reproduce.mjs`|30〜33。タイトル5回、3語後の再読み込み3条件|[reproduce](reproduce.log)|
|`node assistance.mjs`|34〜48。1マス戻る、誤答、頭文字、全経路、待機、被弾、再戦、一覧。最終行が入力・DOM・音の全時刻|[assistance](assistance.log)|
|`node tabs.mjs` と `node tabs-default.mjs`|49〜52、default-49〜52。タブBをタイトルで待機させ、Aだけで初回完了。Bの読みあげを切り替え、Aを再読み込み|[固定条件](tabs.log)・[初期設定](tabs-default.log)|
|`node later.mjs boss`|53〜60。?dev=1#boss、白紙の発生から最終語、終幕1枚目まで|[boss](boss.log)|
|`node later.mjs letter` と `node later.mjs night`|61〜65。24語と25語の初期値。64は一定間隔で撮影|[letter](letter.log)・[night](night.log)|
|`node night-run.mjs`|66〜69。25語、同一seed。single だけ再配達の最初にセル0を1タップしてから全問正解。封筒は両方獲得|[night-run](night-run.log)|
|`node weak.mjs`|70〜72。初回通常12語も再戦3語も毎回「おしえて」で正しい経路を通る|[weak](weak.log)|
|`extra.mjs` の前半と `node gate.mjs`|73〜77。小画面、1語で終了。中断した門の部分のみ92〜97に再収録。150語を仕込み、1区の門から2区へ|[中断分](extra.log)・[完走](gate.log)|
|`node checks.mjs`|98〜104。153語からの2タブ、同一盤面で動きを減らす設定を切り替え、夜の計算済みCSS色と音源開始|[checks](checks.log)|
|`node moments.mjs`|105〜110。12語目の崩壊中の再読み込み。別の24語状態から封蝋と窓の発光を計測|[moments](moments.log)|
|`node fog.mjs`|111〜115。90、91、365日目に相当する地図。90日目のみブラウザーで1回配達|[fog](fog.log)|
|`node late-check.mjs`|116以降。5区の17文字、終点の封蝋の不透明度をフレームごとに記録。別途開発モードの白紙卿|[late-check](late-check.log)|

## 測定方法と限界

- **回帰**　Node.js 22.23.5。リポジトリ直下で `TMPDIR="$PWD/data/work/quality/review/v2-evidence" node --test "tests/*.test.mjs"`。テストの一時生成先も担当内にした。[中断前](regression.log) と [再開後](regression-resume.log) とも371件成功、失敗・スキップ0。2タブ・遷移中の再読み込みの観察とは別の試験。
- **音**　聴取なし。[audio.py](audio.py) は ffprobe と ffmpeg で5曲のAACを左右2チャンネルのまま復号し、music.mjs のループ終点までを計算する。NumPy使用。`python3 audio.py` で [audio.json](audio.json) と [再計測](audio-resume.json) がバイト一致。LUFS は積分値。継ぎ目の差は最初と最後の各チャンネルの差の最大絶対値。全区間の隣接標本差の分布と比較しただけで、クリック、余韻、頭出しやリサンプリングの聴感を保証しない。
- **効果音**　前回の [計測側の例外](sound-harness-initial.log) は監視対象に空オブジェクトを渡したため。計測側のみ EventTarget に変更。[sound.mjs](sound.mjs) で本体の createMusic を 44.1 kHz、モノラル、1秒の OfflineAudioContext に接続し、通常のゲインを通して描画。先頭から最終非ゼロ標本までのピークとRMSを測定。ノイズの振幅は毎回変わる。同時3音は全て時刻0で合成した試験で、BGM・音声は含まない。
- **同期**　`node sound.mjs` は既存の assistance.log の最終行も集計。[結果](sound.log) は pointerup のキャプチャから最初の音源 start 呼出、正解表示を含む MutationObserver、最初の speak 呼出までの差。誤答1件は集計外。15件は同じ配達の再戦を含む。描画完了時刻や音の出口は測れない。発話開始の成功なし。moments.log の cue は要素生成、封蝋・光・案内の style.opacity が初めて正になったフレーム。通常演出の期間に新規音源が開始したかを比較。曲が継続している分は新規イベントに含まれない。
- **進行試算**　`node balance.mjs` は語長・設定・最初の門が選べるまで。[balance.log](balance.log) の activeLetter は戦闘中のリング用。結果は別判定で完成した手紙を優先するため、3回目に1通目の完成が見えないという意味ではない。
- **長期**　`node pacing.mjs` は日番号20800始まり、mulberry32(431)。ゲームの選出・盤面生成・Quest・日次依頼・地図計算を使い、各盤面で先頭の未回答を即答。時間経過、誤答、離脱、夜、最終対決は含めない。門が開けば地図から門を最優先し、直後の到着盤面は同じ出発に含める。1〜5区の到着が別に数えられるので、最終的に quests と出発数には5の差がある。結果の中央ボタンを常に押す経路とは違う。霧の有無は各出発直前、復元数は終了後を集計。
- [pacing.log](pacing.log) の各行は順に、1・2・3回/日、設定8で1回/日、最初の3語または最大12語を毎回教わる1回/日。後二者の再戦は全て自力と仮定。最後の極端な条件では600回で149/150。有限試行なので進行不能の証明には使わない。[fog.mjs](fog.mjs) は同じ日数の経過を保存日・期限を1日ずつ戻して表現。各撮影日は独立の初期値で、実時間経過や連続365日の利用記録ではない。依頼の種類は当日の日番号に依存する。
- **終幕**　late-check は開発モードで7盤面19語、紙芝居1〜8、クレジット早送り、灯台の地図を確認。最後の localStorage の進捗は null。通常モードで全編を人手で通した実績には含めない。
