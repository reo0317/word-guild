"""python3 howto-edit.py [録画時の作業ディレクトリ]"""
import json, subprocess, sys
from pathlib import Path
root = Path(__file__).resolve().parent
audio = root.parents[3] / 'products/word-guild/audio'
work = Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/guild-howto')
info = json.loads((work/'times.json').read_text())
t = {k:v['t'] for k,v in info.items()}
font = Path('/usr/share/fonts/opentype/ipafont-gothic/ipagp.ttf')
if not font.exists():
    font = subprocess.check_output(['fc-match','-f','%{file}',':lang=ja'],text=True)
fps = 25
segments, captions, tracks = [], [], []
def scene(start,end,music,lines):
    offset=sum(b-a for a,b in segments)
    a,b=round(start*fps),round(end*fps)
    segments.append((a,b))
    if not tracks or tracks[-1][0]!=music:
        tracks.append((music,offset/fps))
    for i,(time,head,body) in enumerate(lines):
        left=offset+(round(time*fps)-a if i else 0)
        right=offset+(round(lines[i+1][0]*fps) if i+1<len(lines) else b)-a
        captions.append((left,right,head,body))
        print(round(left/fps,2),head,body)
w=info['board']
scene(t['title']-.25,t['title']+4.2,'delivery',[
 (0,'霧晴れ郵便局　｜　遊び方','霧に消えた手紙の言葉を取り戻そう。')])
scene(t['board']-.3,t['skip']-.1,'delivery',[
 (0,'日本語のお題を読む',f'「{w["ja"]}」を英語にすると {w["w"].upper()}。'),
 (t['trace']-2.7,'盤面は７列 × ６行','縦か横にとなり合う文字をなぞります。'),
 (t['stamp']-.16,'最後の文字で指を離す','正解すると、紙魚（しみ）が切手に！'),
 (t['hint'],'ヒント → お題をタップ',f'「{info["hint"]["ja"]}」の最初の文字が光ります。'),
 (t['teach'],'おしえて → お題をタップ','つづりとなぞる順番がわかります。'),
 (t['teach']+3.6,'数字の順になぞろう','ＴからＥまで、指を離さずに。')])
scene(t['letter']-.5,t['letter']+8.9,'post',[
 (0,'配達を終えると','自力で正解した言葉が手紙に戻ります。'),
 (t['letter']+4.4,'手紙を読んでみよう','「think」はどこに戻ったでしょう？')])
scene(t['map'],t['cut']-.25,'post',[
 (0,'地図で次の配達へ','「配達に出る」で次の街灯を目指そう。'),
 (t['album']-1.8,'切手帳を開く','集めた切手がずらりと並びます。'),
 (t['album']+3.9,'切手をタップ','英単語と意味を見返せます。')])
scene(t['boss']+.2,t['end']-.2,'boss',[
 (0,'最後の対決　｜　白紙卿','これまでに取り戻した言葉で勝負！'),
 (t['blank']-1.65,'盤面の左上に注目','考えている間に、文字が白紙に！'),
 (t['fight']-.1,'消える前になぞろう','正解すると、白紙のマスに文字が戻ります。'),
 (t['end']-4,'霧晴れ郵便局','最後の一通を、あなたの手で。')])
duration=sum(b-a for a,b in segments)/fps
assert 60<=duration<=90, duration
cmd=['ffmpeg','-y','-loglevel','error','-i',work/'game.webm']
select='+'.join(f'between(n,{a},{b-1})' for a,b in segments)
vf=[f"fps={fps},select='{select}',setpts=N/({fps}*TB)",
    'scale=956:1646:flags=lanczos,setsar=1,pad=1080:1920:62:12:0x1c263f',
    'drawbox=x=68:y=1677:w=944:h=2:c=0xc69a58:t=fill']
for a,b,head,body in captions:
    for s,y,size,color in [(head,1710,58,'ffd180'),(body,1806,46,'fff6e5')]:
        vf.append(f"drawtext=fontfile={font}:text='{s}':fontsize={size}:fontcolor=0x{color}:borderw=1:bordercolor=0x{color}:x=(w-tw)/2:y={y}:enable='between(n,{a},{b-1})'")
vf.append(f'fade=in:d=0.35,fade=out:st={duration-.65}:d=0.65')
filters=['[0:v]'+','.join(vf)+'[v]']
for i,(music,start) in enumerate(tracks,1):
    cmd+=['-i',audio/(music+'.m4a')]
    length=(tracks[i][1] if i<len(tracks) else duration)-start
    filters.append(f'[{i}:a]aresample=48000,atrim=duration={length},asetpts=PTS-STARTPTS,afade=in:d=0.5,afade=out:st={length-1.15}:d=1.15[a{i}]')
filters.append(''.join(f'[a{i+1}]' for i in range(len(tracks)))+f'concat=n={len(tracks)}:v=0:a=1,volume=0.75[a]')
subprocess.run(cmd+['-filter_complex',';'.join(filters),'-map','[v]','-map','[a]','-c:v','libx264','-threads','6','-preset','veryfast','-crf','17','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-movflags','+faststart',root.parent/'操作動画.mp4'],check=True)
