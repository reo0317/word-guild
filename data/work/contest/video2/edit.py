# 収録した各場面(clips/sN)を、横1920x1080の応募用プレイ動画にまとめる。
import json, subprocess, os
D=os.path.dirname(os.path.abspath(__file__)); C=D+'/clips'; O=D+'/out'
A='/home/user/word-guild/products/word-guild/audio/'
F='/usr/share/fonts/opentype/ipafont-gothic/ipagp.ttf'
# 章: (場面, 開始, 終了, 曲, [(章内の秒, 見出し, 説明)])
CH=[
 ('s1',0,79,'post',[(0,'霧晴れ郵便局','霧で文字が消えた手紙を、\n英単語を取り戻して届けるゲーム。'),
                    (16,'日本語のお題 → なぞって英単語','7×6の盤面に3語の道が隠れている。\n縦横にとなりの文字へなぞる。\n魔物（紙魚）が近づく前に答える。'),
                    (58,'手紙に言葉が戻る','取り戻した単語が英文の手紙に\n1語ずつ戻り、切手帳に集まる。')]),
 ('s2',0,126,'delivery',[(0,'霧の日は復習から','前に会った言葉がたまると霧が出る。\nその日最初の配達は復習12語。'),
                    (48,'霧が晴れたら新しい言葉','ふだんの配達は復習9語＋新しい3語。\n間隔反復で、忘れかけた頃に再登場。'),
                    (58,'ヒントと「おしえて」','ヒントは最初の1文字、\n「おしえて」は道をまるごと見せる。\n教わった語は結果の後にもう一度。'),
                    (119,'切手帳','1,400語がそれぞれ1枚の切手。\n覚えた度合いで切手が育つ。')]),
 ('s4',0,60,'big',[(0,'区の門','区の言葉を集めると門が開く。\n門の配達は、その区の総まとめ。'),
                   (36,'白紙卿のカード','門を開けるたびに、敵の名刺に\n一行ずつ言葉が書き足される。'),
                   (47,'新しい区へ','6つの区と灯台。\n区ごとに町の景色と言葉が変わる。')]),
 ('s5',0,68,'rare',[(0,'読み終えた手紙','手紙の英文は、取り戻した語で\n読めるようになっていく。'),
                    (13,'夜の再配達','読み終えた家へもう一度届けると、\n最後に夜の盤面が開くことがある。'),
                    (52,'まれびと','夜にだけ来る珍しい語の魔物。\n280体を集める寄り道。')]),
 ('s7',0,158,'boss',[(0,'灯台の白紙卿','すべての区を越えると、灯台で\n手紙を白紙にする白紙卿と対決。'),
                     (17,'7枚の盤面','時間がたつと盤面の文字が\n白紙に戻っていく。'),
                     (106,'エンディング','紙芝居で物語の結末を見せ、\nスタッフロールへ。')]),
]
def esc(s): return s.replace('\\','\\\\').replace("'","\u2019").replace(':','\\:').replace(',','\\,')
parts=[]
for i,(sg,a,b,mus,caps) in enumerate(CH):
    d=json.load(open(f'{C}/{sg}/frames.json')); fr=d['frames']; t0=fr[0]['t']
    sel=[f for f in fr if a<=f['t']-t0<=b]
    lst=f'{O}/{sg}.ffconcat'
    with open(lst,'w') as fh:
        fh.write('ffconcat version 1.0\n')
        for j,f in enumerate(sel):
            nxt=sel[j+1]['t'] if j+1<len(sel) else f['t']+1/30
            fh.write(f"file '{f['file']}'\nduration {max(0.001,nxt-f['t']):.4f}\n")
        fh.write(f"file '{sel[-1]['file']}'\n")
    dur=b-a; dt=[]
    for k,(s,h,txt) in enumerate(caps):
        e=caps[k+1][0] if k+1<len(caps) else dur
        en=f"enable='between(t,{s},{e})'"
        big = i==0 and k==0
        dt.append(f"drawtext=fontfile={F}:text='{esc(h)}':fontsize={96 if big else 56}:fontcolor=0xf3ead8:x=1010:y={330 if big else 380}:{en}")
        if big: dt.append(f"drawtext=fontfile={F}:text='なぞって届ける英単語':fontsize=40:fontcolor=0xf2b84b:x=1014:y=460:{en}")
        dt.append(f"drawtext=fontfile={F}:text='{esc(txt)}':fontsize=34:line_spacing=18:fontcolor=0xc9d3d9:x=1014:y={560 if big else 480}:{en}")
    dt.append(f"drawtext=fontfile={F}:text='{i+1} / {len(CH)}':fontsize=26:fontcolor=0x8090a0:x=1014:y=980")
    vf=(f"fps=30,scale=-2:1000:flags=lanczos,pad=1920:1080:430:40:color=0x1f2a44,{','.join(dt)},"
        f"fade=t=in:st=0:d=0.5,fade=t=out:st={dur-0.5}:d=0.5,format=yuv420p")
    af=f"atrim=0:{dur},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=1,afade=t=out:st={dur-1.5}:d=1.5,volume=0.7"
    out=f'{O}/ch{i}.mp4'
    subprocess.run(['ffmpeg','-y','-v','error','-f','concat','-safe','0','-i',lst,'-stream_loop','-1','-i',A+mus+'.m4a',
        '-filter_complex',f"[0:v]{vf}[v];[1:a]{af}[a]",'-map','[v]','-map','[a]','-t',str(dur),
        '-c:v','libx264','-preset','medium','-crf','20','-c:a','aac','-b:a','192k','-ar','44100',out],check=True)
    parts.append(out); print('done',out,flush=True)
open(O+'/list.txt','w').write(''.join(f"file '{p}'\n" for p in parts))
subprocess.run(['ffmpeg','-y','-v','error','-f','concat','-safe','0','-i',O+'/list.txt','-c','copy',O+'/霧晴れ郵便局_プレイ動画.mp4'],check=True)
print(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration,size','-of','csv=p=0',O+'/霧晴れ郵便局_プレイ動画.mp4'],capture_output=True,text=True).stdout)
