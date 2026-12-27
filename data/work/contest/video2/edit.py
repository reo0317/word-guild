# 収録した各場面(clips/sN：画面の連番と、ゲームが出した音)を、横1920x1080の応募用プレイ動画にまとめる。
# 使い方: python3 edit.py          全部を作る
#         python3 edit.py plan     章の時刻だけを出す
#         python3 edit.py cards    説明カードの絵だけを描く
#         python3 edit.py only=s7  その場面だけ作り直し、ほかは前に作ったものを使う
import json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
D = os.path.dirname(os.path.abspath(__file__)); C = D + '/clips'; O = D + '/out'; P = O + '/parts'
OUT = O + '/霧晴れ郵便局_プレイ動画.mp4'
FPS = 60

# 右側の説明。札は3つに分ける：遊び方（指で何をして、何が起きるか）／復習（どの言葉がいつ戻るか）／物語（だれが何をしているか）
# 見出しと説明に読点・句点は付けない。読む切れ目は改行（\n）、文の間は1行あけ（\n\n）。図の名前は cards.mjs の fig
def K(tag, head, text='', fig='', big=False, note=''): return dict(tag=tag, head=head, text=text, fig=fig, big=big, note=note)
TITLE = K('', '霧晴れ郵便局', 'なぞって届ける英単語パズル', big=True)
TOWN = K('物語', '言葉が消えた港町', '新人配達員ツムギが\n手紙の言葉を取り戻しに行く')
TRACE = K('遊び方', '日本語のお題を見て\n英単語をなぞる', '上下左右の隣の文字へつなぐ', 'keys')
BACK = K('遊び方', '行きすぎたら\n1マス戻る', '1文字取り消せる\n\n指を離すと答え合わせ')
STAMP = K('遊び方', '助けを借りずに解くと\n言葉が手紙に戻る', '言葉を食べていた\n紙魚（しみ）は切手になる')
SIZE = K('遊び方', '1回の配達は12語', 'ふつうは3語の盤面が4枚\n\n約3分で終わる')
LEFT = K('遊び方', '1軒の25語がそろうと\n手紙が届く', '今回は12語\n\nあと13語')
SEAL = K('物語', '最初の手紙が届く', '相棒のフクロウ フウロウが封をすると\n届け先の窓に灯がともる')
SHOW = K('物語', '手紙のあとに紙芝居', '届けた先の出来事から\n町の秘密が少しずつ見えてくる')
MISS = K('遊び方', 'まちがえても\nハートは減らない', '何度でもなぞり直せる')
ATTACK = K('遊び方', '15秒正解がないと\n攻撃される', 'ハートが1つ減り ヒントが1つ開く\n\nこのヒントも助けに数える')
HEARTS = K('遊び方', 'ハートは5つ', 'なくなると配達は終わる\n解いた言葉は残る')
HINT = K('遊び方', '迷ったら「ヒント」', '頭文字が光る')
TEACH = K('遊び方', 'まだ迷ったら\n「おしえて」', '綴りと道が見える\n\nどちらもハートは減らない')
REVENGE = K('遊び方', '配達の最後に再戦', '助けを借りた言葉が\n3つまで出直してくる\n\n今度は自力で解けば切手になる')
WHY = K('復習', '解いた言葉は\n忘れかけたころにまた出る', '「分散学習」という学習法')
CLEAN = K('復習', '自力で解けた言葉', '自力で解けるたびに間がのびる', 'gaps')
AGAIN = K('復習', '助けを借りた言葉', '今日の復習に戻る\n\n再戦で切手になっても\n復習の日は今日のまま')
DUE = K('復習', '助けを借りた言葉', '地図の赤い数字が\n今日の復習の数')
TWELVE = K('復習', 'ふだんの配達', '復習が少ない日は\n新しい言葉が増える', 'normal')
FOG = K('復習', '復習の日が来た言葉が\n12語たまると霧が出る', '霧の配達は12語すべて復習', 'fog')
CLEAR = K('復習', '届け終えると晴れる', 'その日はもう霧が出ない\nふだんの配達に戻る')
RETURN = K('復習', '届けた家へ再配達', 'その家の25語から12語を復習\n\n復習の日が来た言葉と\n苦手な言葉が先に出る')
NIGHT = K('遊び方', '夜の客「まれびと」', '再配達のあとに\n夜の盤面が開くことがある\n\nここだけの言葉を自力で解くと\n切手になる')
GATE = K('遊び方', '区の手紙をすべて届けると\n門の配達に挑める', '町には6つの区がある\n\nその区の苦手な言葉から12語\n解き終えると次の区へ進む')
LORD = K('物語', '灯台で待つ白紙卿', '6つの門を越えた先で\n最後の配達が始まる')
BLANK = K('遊び方', '文字が消えていく', 'なぞっていない間 4秒ごとに\n1マスが白紙になる\n\n白紙のマスもなぞれる')
BACKUP = K('遊び方', '正解すると\n文字が戻る')
END = K('', '霧晴れ郵便局', '全6区 手紙56通 英単語1,400語\n\nエンディングまで遊べます', big=True)

# (章, 場面, 開始, 終了, カード)  時刻は秒か、収録で付けた印の名前（'result'、'result+4.2'、'result-7' など）
# 同じカードが15秒を超えて続かないようにする。同じ動きのくり返しと止まった画面は切る（続けて同じカードの行は、間を飛ばしてつなぐ）
# 物語の結末とスタッフロールは見せない。最後は初めと同じタイトル画面で終わる
CUTS = [
 ('', 's1', 0.2, 3.6, TITLE),

 ('1　物語のはじまり', 's1', 'opening+0.03', 'opening+3.75', TOWN),
 ('1　物語のはじまり', 's1', 'opening+4.05', 'opening+7.6', TOWN),
 ('1　物語のはじまり', 's1', 'opening+7.9', 'opening+11.3', TOWN),

 ('2　言葉を取り戻す', 's1', 'board-1.0', 'board+6.4', TRACE),
 ('2　言葉を取り戻す', 's6', 'back-0.9', 'back+4.9', BACK),
 ('2　言葉を取り戻す', 's1', 'board+13.2', 'board+20.6', STAMP),
 ('2　言葉を取り戻す', 's1', 'result-10.4', 'result-4.75', SIZE),
 ('2　言葉を取り戻す', 's1', 'result+0.1', 'result+9.1', LEFT),

 ('3　手紙が届く', 's3', 'result-2.6', 'kami-1.4', SEAL),
 ('3　手紙が届く', 's3', 'kami+0.05', 'kami+10.6', SHOW),

 ('4　迷ったときは', 's6', 'wrong+0.1', 'wrong+4.7', MISS),
 ('4　迷ったときは', 's6', 'attack-4.9', 'attack+2.8', ATTACK),
 ('4　迷ったときは', 's6', 'attack+2.8', 'attack+7.4', HEARTS),
 ('4　迷ったときは', 's6', 'board2+0.15', 'teach-0.2', HINT),
 ('4　迷ったときは', 's6', 'teach-0.2', 'teach+6.1', TEACH),
 ('4　迷ったときは', 's6', 'revenge-0.9', 'result-0.35', REVENGE),

 ('5　復習の日', 's6', 'zoomClean-5.7', 'zoomClean-0.1', WHY),
 ('5　復習の日', 's6', 'zoomClean-0.1', 'zoomClean+6.0', CLEAN),
 ('5　復習の日', 's6', 'zoomHelp-0.3', 'zoomHelp+6.1', AGAIN),
 ('5　復習の日', 's6', 'map2+0.7', 'map2+5.0', DUE),
 ('5　復習の日', 's2', 'normal+20.6', 'normal+28.3', TWELVE),
 ('5　復習の日', 's2', 3.4, 'fogDelivery+6.0', FOG),
 ('5　復習の日', 's2', 'fogResult-1.4', 'fogResult+2.6', CLEAR),
 ('5　復習の日', 's2', 'clearMap+0.1', 'clearMap+3.2', CLEAR),

 ('6　もう一度届ける', 's5', 'house-1.3', 'night+2.9', RETURN),
 ('6　もう一度届ける', 's5', 'nightResult-16.8', 'nightResult-10.8', NIGHT),
 ('6　もう一度届ける', 's5', 'nightResult-4.1', 'nightResult-0.1', NIGHT),

 ('7　灯台への道', 's4', 'gateTap-2.0', 'gateTap+4.4', GATE),
 ('7　灯台への道', 's4', 'gateResult+6.3', 'gateResult+11.6', GATE),
 ('7　灯台への道', 's7', 'door-1.7', 'door-0.05', LORD),
 ('7　灯台への道', 's7', 'door+3.65', 'door+6.95', LORD),
 ('7　灯台への道', 's7', 'battle-2.15', 'battle+1.5', LORD),
 ('7　灯台への道', 's7', 'slam-7.6', 'slam+2.0', BLANK),
 ('7　灯台への道', 's7', 'tense-0.1', 'broke+1.8', BACKUP),

 (' ', 's8', 0.2, 7.6, END),
]

data = {s: json.load(open(f'{C}/{s}/frames.json')) for s in {c[1] for c in CUTS}}
def at(seg, v):
    if not isinstance(v, str): return v
    name, sign, n = re.fullmatch(r'(\w+)([+-]?)([\d.]*)', v).groups()
    d = data[seg]; return next(e['t'] for e in d['events'] if e['label'] == name) - d['frames'][0]['t'] + (float(sign + n) if n else 0)
cuts = [(ch, s, at(s, a), at(s, b), k) for ch, s, a, b, k in CUTS]
if 'plan' in sys.argv:
    # カードごとに、出ている秒数と、1秒に読む文字数も出す（図は10文字に数える）
    x = 0; show = {}
    for c in cuts: show[id(c[4])] = show.get(id(c[4]), 0) + c[3] - c[2]
    for i, c in enumerate(cuts):
        k = c[4]; n = len(re.sub(r'<[^>]+>|\s', '', k['head'] + k['text'] + k['note'])) + (10 if k['fig'] else 0)
        print(f'{int(x//60)}:{x%60:04.1f}', c[1], f'{c[2]:6.2f}〜{c[3]:6.2f}', f'{c[3]-c[2]:4.1f}s', c[0].strip() or '（なし）', '/', k['tag'], k['head'].replace('\n', ''), '' if i and cuts[i-1][4] is k else f'　計{show[id(k)]:.1f}s {n / show[id(k)]:.1f}字/秒'); x += c[3] - c[2]
    print('計', f'{int(x//60)}:{x%60:04.1f}'); sys.exit()

os.makedirs(P, exist_ok=True)
json.dump([{'no': c[0], **c[4]} for c in cuts], open(P + '/cards.json', 'w'))
subprocess.run(['node', D + '/cards.mjs', P + '/cards.json', P], check=True)
if 'cards' in sys.argv: sys.exit()

ONLY = next((a[5:] for a in sys.argv if a.startswith('only=')), None)
run = lambda a: subprocess.run(['ffmpeg', '-y', '-v', 'error', *a], check=True)
def part(i):
    ch, seg, a, b, card = cuts[i]; d = data[seg]; fr = d['frames']; t0 = fr[0]['t']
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
    starts = i == 0 or cuts[i - 1][0] != ch                 # 章の頭と終わりだけ暗転する
    ends = i == len(cuts) - 1 or cuts[i + 1][0] != ch
    same = lambda x, y: x >= 0 and y < len(cuts) and cuts[x][0] == cuts[y][0]
    joined = lambda x, y: same(x, y) and cuts[x][1] == cuts[y][1] and abs(cuts[x][3] - cuts[y][2]) < .01
    jump = same(i - 1, i) and not joined(i - 1, i)   # 同じ章の中で飛ぶ所は、絵も音も前の終わりを溶かしながらつなぐ
    if jump: before = cuts[i - 1]; pd = data[before[1]]; pt = pd['frames'][0]['t']
    was = [f for f in pd['frames'] if f['t'] - pt <= before[3]][-1]['file'] if jump else None
    melt = '[g0];[3:v]scale=462:1000:flags=lanczos,format=yuva420p,fade=t=out:st=0:d=0.2:alpha=1[was];[g0][was]overlay=326:40:eof_action=pass' if jump else ''
    fade = (',fade=t=in:st=0:d=0.4' if starts else '') + (f',fade=t=out:st={dur - .4}:d=0.4' if ends else '')
    text = ',fade=t=in:st=0:d=0.3:alpha=1' if i and not starts and cuts[i - 1][4] is not card else ''  # カードが替わる所は、文字だけをふわっと出す
    if not keep: run(['-f', 'concat', '-safe', '0', '-i', f'{P}/{i}.ffconcat', '-loop', '1', '-framerate', str(FPS), '-i', f'{P}/plate.png', '-loop', '1', '-framerate', str(FPS), '-i', f'{P}/card-{i}.png', *(['-loop', '1', '-framerate', str(FPS), '-t', '0.25', '-i', was] if jump else []), '-filter_complex',
         f'[0:v]fps={FPS},scale=462:1000:flags=lanczos,pad=1920:1080:326:40:color=0x1f2a44,setsar=1{melt}[g];[2:v]format=rgba{text}[t];[g][1:v]overlay=format=auto[p];[p][t]overlay=format=auto{fade},format=yuv420p[v]',
         '-map', '[v]', '-frames:v', str(n), '-threads', '2', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-video_track_timescale', '15360', f'{P}/{i}.mp4'])
    # 音：続く所はそのまま。飛ぶ所は、前の音の続きを消しながら次の音を重ねる。章の頭と終わりは静かに入って静かに終わる
    X = .4
    def src(d, u, v): z = max(0, u - (d['audioT'] - d['frames'][0]['t'])); return f'aresample=48000:async=1:first_pts=0,atrim={z:.4f}:{z + v - u:.4f},asetpts=PTS-STARTPTS'
    fi = '' if joined(i - 1, i) else f',afade=t=in:st=0:d={X if same(i - 1, i) else .25}'; Z = .35 if i + 1 < len(cuts) else 1.6; fo = '' if same(i, i + 1) else f',afade=t=out:st={dur - Z}:d={Z}'
    main = f'{src(d, a, a + dur)},apad=whole_dur={dur:.5f},atrim=0:{dur:.5f}{fi}{fo}'; wav = ['-ac', '2', '-ar', '48000', f'{P}/{i}.wav']; au = f'{C}/{seg}/audio.webm'
    if jump:
        e = before[3]
        run(['-i', au, '-i', f'{C}/{before[1]}/audio.webm', '-filter_complex', f'[0:a]{main}[m];[1:a]{src(pd, e, e + X)},afade=t=out:st=0:d={X}[t];[m][t]amix=inputs=2:duration=first:normalize=0[o]', '-map', '[o]', *wav])
    else: run(['-i', au, '-af', main, *wav])
    return dur
with ThreadPoolExecutor(2) as ex: durs = list(ex.map(part, range(len(cuts))))

open(P + '/v.txt', 'w').write(''.join(f"file '{P}/{i}.mp4'\n" for i in range(len(cuts))))
open(P + '/a.txt', 'w').write(''.join(f"file '{w}'\n" for w in (f'{P}/{i}.wav' for i in range(len(cuts)))))
run(['-f', 'concat', '-safe', '0', '-i', P + '/v.txt', '-f', 'concat', '-safe', '0', '-i', P + '/a.txt', '-map', '0:v', '-map', '1:a',
     '-c:v', 'copy', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000,alimiter=limit=0.75:level=disabled', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', OUT])
print('映像', round(sum(durs), 2)); print(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_type,duration:format=duration,size', '-of', 'csv=p=0', OUT], capture_output=True, text=True).stdout)
