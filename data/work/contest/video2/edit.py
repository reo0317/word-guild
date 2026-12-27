# 収録した各場面(clips/sN：画面の連番と、ゲームが出した音)を、横1920x1080の応募用プレイ動画にまとめる。
# 使い方: python3 edit.py          全部を作る
#         python3 edit.py plan     章の時刻だけを出す
#         python3 edit.py only=s7  その場面だけ作り直し、ほかは前に作ったものを使う
import json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
D = os.path.dirname(os.path.abspath(__file__)); C = D + '/clips'; O = D + '/out'; P = O + '/parts'
MUSIC = '/home/user/word-guild/products/word-guild/audio/delivery.m4a'
OUT = O + '/霧晴れ郵便局_プレイ動画.mp4'
FPS = 60
VOICE = '※ 英語の読みあげは端末の音声を使うため\n　 この収録には入っていません'

# (章, 場面, 開始, 終了, 見出し, 説明, 注)  章が '' のものは冒頭のまとめ（曲を1本通す）
# 時刻は秒か、収録で付けた印の名前（'result'、'result+4.2'、'result-7' など）
# 見出しと説明に読点・句点は付けない。読む切れ目は改行（\n）、文の間は1行あけ（\n\n）にする
CUTS = [
 ('', 's1', 'board+0.2', 'board+4.2', 'なぞって英単語', '日本語を見て\n文字の盤面から綴りの道を探す', ''),
 ('', 's1', 'result+0.8', 'result+4.4', '言葉が手紙に戻る', '霧に消えた英文が\n1語ずつ読めるようになる', ''),
 ('', 's3', 'cinema+5.8', 'cinema+10.6', '一通が届く', '封をして霧を晴らし\n窓に灯をともす', ''),
 ('', 's5', 'nightResult-5.2', 'nightResult-1.6', '夜にだけ来る客', '280体の「まれびと」', ''),
 ('', 's7', 'slam-2.8', 'slam+1.8', '言葉を白紙にする敵', '灯台で待つ白紙卿', ''),
 ('', 's1', 0.2, 3.6, '霧晴れ郵便局', 'なぞって届ける英単語', '実際のゲーム画面とゲームの音をそのまま収録しています'),

 ('1　はじめての配達', 's1', 'opening', 'board', '港町に霧が出た', '看板も帳簿も宛名も霧に消えた\n\n新人配達員ツムギが\n言葉を取り戻しに坂を上る', ''),
 ('1　はじめての配達', 's1', 'board', 'result', 'お題は日本語\n答えは指でなぞる', '7×6の盤面に3つの英単語が隠れている\n\n上下左右にとなりの文字へなぞる\n\n答えた魔物（紙魚）は切手になる', VOICE),
 ('1　はじめての配達', 's1', 'result', 'end', '取り戻した言葉が\n手紙に帰る', '答えた単語が英文の手紙に戻る\n\n「あと何語で届くか」がわかり\n次の配達に出たくなる', ''),

 ('2　一通が届く', 's3', 'result-7.6', 'result', 'あと1枚の盤面', '3回目の配達で\nこの手紙の最後の言葉を取り戻す', ''),
 ('2　一通が届く', 's3', 'result', 'kami', '封をすると霧が晴れる', 'フクロウのフウロウが封蝋を押し\n届け先の窓に灯がともる', ''),
 ('2　一通が届く', 's3', 'kami', 'end', '手紙のあとに紙芝居', '56通の手紙と紙芝居で\n町の人たちと霧の正体が見えてくる', ''),

 ('3　霧の日とふだんの日', 's2', 0.0, 'fogResult', '復習がたまると\n霧が出る', '忘れかけた言葉がたまった日は\n町が霧に包まれる\n\n最初の配達で取り戻すと晴れる\n\n復習そのものが物語の遊びになる', ''),
 ('3　霧の日とふだんの日', 's2', 'fogResult', 'normal', '霧が晴れた', 'ふだんの配達は\n復習9語と新しい3語\n\n一度に覚える量を増やしすぎない', ''),
 ('3　霧の日とふだんの日', 's2', 'normal', 'normal+21', '迷ったら\nヒントと「おしえて」', 'ヒントは最初の1文字\n\n「おしえて」は道をまるごと見せる\n\n教わった言葉は最後にもう一度出る', ''),
 ('3　霧の日とふだんの日', 's2', 'normalResult-10.4', 'album', 'もう一度自分の力で', '助けを借りた言葉と再戦\n\n自力でなぞれたら切手が手に入る', ''),
 ('3　霧の日とふだんの日', 's2', 'album', 'end', '切手帳', '1,400語すべてに\n意味を絵にした切手がある', ''),

 ('4　区の門', 's4', 0.0, 12.0, '区の言葉を集めたら\n門へ', '門の配達はその区の総まとめ\n\n覚えた言葉で門を開ける', ''),
 ('4　区の門', 's4', 'gateResult-9', 'gateResult+12.8', '残された名刺', '門が開くたび敵の名刺に\n1行ずつ言葉が足されていく\n\n6つの区を越えた先が灯台', ''),

 ('5　夜の再配達', 's5', 0.0, 12.0, '読み終えた家へ\nもう一度', '届け終えた手紙も終わりではない\n\n再配達で言葉を確かめる', ''),
 ('5　夜の再配達', 's5', 'nightResult-19', 'nightResult+8', '夜の盤面とまれびと', '再配達の最後に\n夜の盤面が開くことがある\n\n1,400語とは別の言葉を持つ珍しい客', ''),

 # 白紙卿は長く見せない：対決は約30秒、結末は12枚の札のうち6枚だけ
 ('6　白紙卿', 's7', 'door-1.9', 'door', '灯台で待つ白紙卿', '手紙をすべて届けると\n灯台への道が開く', ''),
 ('6　白紙卿', 's7', 'battle-2.6', 'battle+1.5', '灯台で待つ白紙卿', '手紙をすべて届けると\n灯台への道が開く', ''),
 ('6　白紙卿', 's7', 'slam-7.6', 'slam+2.4', '盤面が白紙になる', '時間がたつと文字が消え\n白い紙を叩きつけてくる', ''),
 ('6　白紙卿', 's7', 'tense-0.1', 'broke+2.0', '覚えた言葉で破る', '消えたマスもなぞれる\n\n綴りを覚えていれば解ける', ''),
 ('6　白紙卿', 's7', 'won-10.5', 'won', '覚えた言葉で破る', '消えたマスもなぞれる\n\n綴りを覚えていれば解ける', ''),
 ('6　白紙卿', 's7', 'won', 'won+4.15', '結末', '20年越しのお礼の手紙を届ける\n\n（ここから物語の結末です）', ''),
 ('6　白紙卿', 's7', 'won+12.67', 'won+29.54', '結末', '20年越しのお礼の手紙を届ける\n\n（ここから物語の結末です）', ''),
 ('6　白紙卿', 's7', 'won+42.24', 'won+46.46', '結末', '20年越しのお礼の手紙を届ける\n\n（ここから物語の結末です）', ''),
 ('6　白紙卿', 's7', 'credits-2.7', 'credits+10.8', '霧晴れ郵便局', 'なぞって届ける英単語', ''),
]

data = {s: json.load(open(f'{C}/{s}/frames.json')) for s in {c[1] for c in CUTS}}
def at(seg, v):
    if not isinstance(v, str): return v
    name, sign, n = re.fullmatch(r'(\w+)([+-]?)([\d.]*)', v).groups()
    d = data[seg]; return next(e['t'] for e in d['events'] if e['label'] == name) - d['frames'][0]['t'] + (float(sign + n) if n else 0)
cuts = [(ch, s, at(s, a), at(s, b) - (0.3 if b == 'end' else 0), h, t, n) for ch, s, a, b, h, t, n in CUTS]
if 'plan' in sys.argv:
    x = 0
    for c in cuts: print(f'{int(x//60)}:{x%60:04.1f}', c[0] or '冒頭', '/', c[4].replace('\n', ''), f'{c[3]-c[2]:.1f}s'); x += c[3] - c[2]
    print('計', f'{int(x//60)}:{x%60:04.1f}'); sys.exit()

os.makedirs(P, exist_ok=True)
json.dump([{'no': c[0], 'head': c[4].replace('\n', '<br>'), 'text': c[5], 'note': c[6], 'big': c[4] == '霧晴れ郵便局'} for c in cuts], open(P + '/cards.json', 'w'))
subprocess.run(['node', D + '/cards.mjs', P + '/cards.json', P], check=True)

ONLY = next((a[5:] for a in sys.argv if a.startswith('only=')), None)
run = lambda a: subprocess.run(['ffmpeg', '-y', '-v', 'error', *a], check=True)
def part(i):
    ch, seg, a, b, *_ = cuts[i]; d = data[seg]; fr = d['frames']; t0 = fr[0]['t']
    n = round((b - a) * FPS); dur = n / FPS
    keep = ONLY and seg != ONLY and os.path.exists(f'{P}/{i}.mp4')
    first = max((k for k, f in enumerate(fr) if f['t'] - t0 <= a), default=0)
    sel = [f for k, f in enumerate(fr) if k >= first and f['t'] - t0 <= b]
    with open(f'{P}/{i}.ffconcat', 'w') as fh:
        fh.write('ffconcat version 1.0\n')
        for j, f in enumerate(sel):
            start = max(f['t'] - t0, a); end = sel[j + 1]['t'] - t0 if j + 1 < len(sel) else b + 1
            fh.write(f"file '{f['file']}'\nduration {max(.001, end - start):.5f}\n")
        fh.write(f"file '{sel[-1]['file']}'\n")
    starts = i == 0 or cuts[i - 1][0] != ch or not ch       # 章の頭と終わりだけ暗転する
    ends = i == len(cuts) - 1 or (cuts[i + 1][0] != ch and bool(ch))
    fade = (f',fade=t=in:st=0:d={.12 if not ch else .4}' if starts else '') + (f',fade=t=out:st={dur - .4}:d=0.4' if ends else '')
    if not keep: run(['-f', 'concat', '-safe', '0', '-i', f'{P}/{i}.ffconcat', '-loop', '1', '-framerate', str(FPS), '-i', f'{P}/card-{i}.png', '-filter_complex',
         f'[0:v]fps={FPS},scale=462:1000:flags=lanczos,pad=1920:1080:326:40:color=0x1f2a44,setsar=1[g];[g][1:v]overlay=shortest=0:format=auto{fade},format=yuv420p[v]',
         '-map', '[v]', '-frames:v', str(n), '-threads', '2', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-video_track_timescale', '15360', f'{P}/{i}.mp4'])
    # 音：続く所はそのまま。同じ収録の中で飛ぶ所は、前の音の続きを消しながら次の音を重ねる。章の頭と終わりは静かに入って静かに終わる
    zero = d['audioT'] - t0; X = .4
    same = lambda x, y: x >= 0 and y < len(cuts) and cuts[x][:2] == cuts[y][:2]
    joined = lambda x, y: same(x, y) and abs(cuts[x][3] - cuts[y][2]) < .01
    src = lambda u, v: f'aresample=48000:async=1:first_pts=0,atrim={max(0, u - zero):.4f}:{max(0, u - zero) + v - u:.4f},asetpts=PTS-STARTPTS'
    fi = '' if joined(i - 1, i) else f',afade=t=in:st=0:d={X if same(i - 1, i) else .25}'; fo = '' if same(i, i + 1) else f',afade=t=out:st={dur - .35}:d=0.35'
    main = f'{src(a, a + dur)},apad=whole_dur={dur:.5f},atrim=0:{dur:.5f}{fi}{fo}'; wav = ['-ac', '2', '-ar', '48000', f'{P}/{i}.wav']; au = f'{C}/{seg}/audio.webm'
    if ch and same(i - 1, i) and not joined(i - 1, i):
        e = cuts[i - 1][3]
        run(['-i', au, '-i', au, '-filter_complex', f'[0:a]{main}[m];[1:a]{src(e, e + X)},afade=t=out:st=0:d={X}[t];[m][t]amix=inputs=2:duration=first:normalize=0[o]', '-map', '[o]', *wav])
    elif ch: run(['-i', au, '-af', main, *wav])
    return dur
with ThreadPoolExecutor(2) as ex: durs = list(ex.map(part, range(len(cuts))))

# 冒頭のまとめは曲を1本通す
intro = [i for i, c in enumerate(cuts) if not c[0]]; total = sum(durs[i] for i in intro)
run(['-i', MUSIC, '-af', f'atrim=0:{total:.5f},asetpts=PTS-STARTPTS,afade=t=in:d=0.3,afade=t=out:st={total - 1.6}:d=1.6,volume=-4dB', '-ac', '2', '-ar', '48000', f'{P}/intro.wav'])
wavs = [f'{P}/intro.wav'] + [f'{P}/{i}.wav' for i, c in enumerate(cuts) if c[0]]
open(P + '/v.txt', 'w').write(''.join(f"file '{P}/{i}.mp4'\n" for i in range(len(cuts))))
open(P + '/a.txt', 'w').write(''.join(f"file '{w}'\n" for w in wavs))
run(['-f', 'concat', '-safe', '0', '-i', P + '/v.txt', '-f', 'concat', '-safe', '0', '-i', P + '/a.txt', '-map', '0:v', '-map', '1:a',
     '-c:v', 'copy', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000,alimiter=limit=0.8:level=disabled', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', OUT])
print('映像', round(sum(durs), 2)); print(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_type,duration:format=duration,size', '-of', 'csv=p=0', OUT], capture_output=True, text=True).stdout)
