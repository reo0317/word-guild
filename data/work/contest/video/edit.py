import subprocess, glob, os
S='/tmp/claude-0/-home-user-word-guild/ba8f2818-f018-55ab-9f25-0f5f06ad38f1/scratchpad'
A='/home/user/word-guild/products/word-guild/audio/'
SRC=glob.glob(S+'/vid/*.webm')[0]
F='/usr/share/fonts/opentype/ipafont-gothic/ipagp.ttf'
# (開始, 終了, 曲, 見出し, 説明)
SEG=[
 (3.5, 15.0, 'post',     '霧晴れ郵便局', '霧に消えた手紙の言葉を、\n文字の盤面をなぞって取り戻す。'),
 (17.0, 41.5, 'delivery', '日本語のお題 → なぞって英単語', '7×6の盤面に、3語の道が隠れている。\n縦横にとなりの文字へなぞる。'),
 (42.0, 49.5, 'delivery', '手紙に言葉が戻る', '取り戻した単語が、英文の手紙の中に\n1語ずつ戻ってくる。'),
 (97.0, 128.5, 'post',    '1通を読み終えると', '封筒に封をしてフウロウが届け、\n届いた先の出来事を紙芝居で見せる。'),
 (150.0, 162.5, 'rare',   '夜の再配達：まれびと', '読み終えた手紙をもう一度届けると、\n夜の盤面に珍しい語の魔物が来る。'),
 (163.0, 195.5, 'post',   '切手帳と手紙の紙芝居', '1,400語＋まれびと280体を集める。\n読んだ手紙は影絵の紙芝居で見返せる。'),
]
parts=[]; T=0
for i,(a,b,m,h,d) in enumerate(SEG):
    dur=b-a; out=f'{S}/seg{i}.mp4'
    hx='(w-text_w)/2+520'
    dt=(f"drawtext=fontfile={F}:text='{h}':fontsize=54:fontcolor=0xf3ead8:x=1010:y=400,"
        f"drawtext=fontfile={F}:text='{d}':fontsize=34:line_spacing=18:fontcolor=0xc9d3d9:x=1010:y=500")
    if i==0:
        dt=(f"drawtext=fontfile={F}:text='霧晴れ郵便局':fontsize=96:fontcolor=0xf3ead8:x=1010:y=360,"
            f"drawtext=fontfile={F}:text='なぞって届ける英単語':fontsize=40:fontcolor=0xf2b84b:x=1014:y=490,"
            f"drawtext=fontfile={F}:text='{d}':fontsize=34:line_spacing=18:fontcolor=0xc9d3d9:x=1014:y=600")
    vf=(f"trim={a}:{b},setpts=PTS-STARTPTS,fps=30,crop=390:844:0:0,scale=-2:1000:flags=lanczos,pad=1920:1080:430:40:color=0x1f2a44,{dt},"
        f"fade=t=in:st=0:d=0.4,fade=t=out:st={dur-0.4}:d=0.4,format=yuv420p")
    af=f"atrim=0:{dur},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=0.6,afade=t=out:st={dur-0.8}:d=0.8,volume=0.8"
    subprocess.run(['ffmpeg','-y','-v','error','-i',SRC,'-i',A+m+'.m4a','-filter_complex',f"[0:v]{vf}[v];[1:a]{af}[a]",'-map','[v]','-map','[a]',
                    '-c:v','libx264','-preset','medium','-crf','20','-c:a','aac','-b:a','192k','-ar','44100',out],check=True)
    parts.append(out)
open(S+'/list.txt','w').write(''.join(f"file '{p}'\n" for p in parts))
subprocess.run(['ffmpeg','-y','-v','error','-f','concat','-safe','0','-i',S+'/list.txt','-c','copy',S+'/play-video.mp4'],check=True)
print(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration,size','-of','csv=p=0',S+'/play-video.mp4'],capture_output=True,text=True).stdout)
