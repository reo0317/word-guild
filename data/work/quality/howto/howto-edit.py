"""node howto-record.mjs の後に python3 howto-edit.py。素材も完成品もこのフォルダ内。"""
import bisect, json, math, re, subprocess, sys
from functools import lru_cache
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parent
audio = root.parents[3] / 'products/word-guild/audio'
work = root/'work/hi'
info = json.loads((work/'times.json').read_text())
cue = info['cues']
assert cue['end']==2010 and cue['stamp']==489 and cue['blank']==1790 and int(info['blank'])==0
fps = 25
frames = [f['n'] for f in info['frames']]
def shot(n): return frames[bisect.bisect_right(frames,n)-1]
fontdir = Path('/usr/share/fonts')
navy = '#15233b'
gold = '#ffd180'
paper = '#fff8e6'
# 各字幕は開始コマ、見出し、本文。つまみ読みできるように操作名を上段に置く。
opening = [
 (0,'はじめての配達','「はじめる」をタップ'),
 (85,'物語はタップで進む','「とばす」で最初の配達へ')]
first = [
 (165,'「年」は英語で YEAR','お題の下の点は文字の数'),
 (260,'縦か横になぞろう','指を離さず、Y から E、A へ')]
release = (430,'A の下の R へ','YEAR になったら指を離そう')
stamp = (489,'自力で正解！','紙魚（しみ）が切手になった')
hint = (564,'「ヒント」→ お題をタップ','「使う」の最初の文字 U が光るよ')
trace = first + [
 (353,'行きすぎたら戻ろう','A に戻って D を取り消す'),release,stamp]
complete = opening + trace + [
 (562,'上のゲージに注目','時間切れでハートが１つ減るよ'),hint,
 (676,'「おしえて」→ お題をタップ','つづりと道すじがわかるよ'),
 (769,'U → S → E の順になぞる','最後の E で指を離そう'),
 (846,'手助けを使うと…','正解しても切手はおあずけ'),
 (930,'配達の最後に再戦！','「使う」がもう一度出てきたよ'),
 (1008,'今度は自力で USE','ヒントなしで解くと切手に！'),
 (1087,'配達完了！','自分で解いた言葉が手紙に戻るよ'),
 (1181,'２段落目の year に注目','Every year は「毎年」'),
 (1250,'街の地図を見よう','左下の「地図へ」をタップ'),
 (1286,'ここが街の地図','次の配達は「配達に出る」から'),
 (1382,'左下の「切手帳」を開こう','集めた切手が並ぶよ'),
 (1472,'year の切手をタップ','意味と使い方を見返せるよ'),
 (1619,'最後の相手は白紙卿','取り戻した言葉で対決！'),
 (1703,'左上の D に注目','待っていると文字が消えるよ'),
 (1830,'「言う」は英語で SAY','S から右へ、最後は下へ'),
 (1917,'正解で D が戻った！','次はあなたが手紙を届ける番')]
quick = [(0,'霧晴れ郵便局','最初の１語をなぞってみよう')]+trace+[
 (1087,'配達が終わると…','解いた言葉が手紙に戻るよ'),
 (1170,'２段落目に year が戻った！','Every year は「毎年」')]
# 位置の指定は 390 × 844 のブラウザー座標。動かすのはカメラだけで、指印は録画と一体。
# (元コマ, 表示する縦幅, 上端)
camera = [
 (0,844,0),(165,844,0),(192,844,0),(223,591,161),
 (258,591,161),(282,591,161),(458,591,161),(489,844,0),
 (564,844,0),(581,607,237),(844,607,237),(867,844,0),
 (947,844,0),(986,614,138),(1057,614,138),(1086,844,0),
 (1087,844,0),(1117,591,0),(1222,591,0),(1256,844,0),
 (1416,844,0),(1440,590,0),(1503,590,0),(1504,636,117),
 (1618,636,117),(1619,844,0),(1703,844,0),(1742,610,143),(2009,610,143)]
# ピンポイントで案内する場面だけ周囲を暗くする。タップ中の朱い指印とは区別する。
spots = [
 (185,253,(23,296,140,368)),(510,559,(25,175,140,367)),
 (562,564,(19,14,296,51)),(627,670,(121,595,174,648)),
 (731,780,(120,594,175,745)),(867,925,(249,186,367,369)),
 (1164,1246,(44,205,141,240)),(1256,1276,(81,749,151,833)),
 (1315,1378,(151,751,240,839)),(1386,1406,(72,751,151,839)),
 (1442,1494,(159,164,231,248)),(1743,1845,(24,450,79,505)),
 (1931,1996,(24,450,79,505))]
def smooth(t): return .5-.5*math.cos(math.pi*max(0,min(t,1)))
def cam(n):
    for (a,h,y),(b,k,z) in zip(camera,camera[1:]):
        if a<=n<=b:
            u=smooth((n-a)/(b-a))
            return h+(k-h)*u,y+(z-y)*u
    return camera[-1][1:]
@lru_cache(None)
def face(size,en):
    return ImageFont.truetype(str(fontdir/('truetype/dejavu/DejaVuSans-Bold.ttf' if en else 'opentype/ipafont-gothic/ipag.ttf')),size)
def lettering(d,s,cy,size,ink,weight):
    runs=[]
    for part in re.findall(r'[A-Za-z ]+|[^A-Za-z ]+',s):
        latin=part.isascii()
        f=face(size,latin)
        runs.append((part,f,0 if latin else weight,f.getlength(part)))
    width=sum(t[3] for t in runs)
    assert width<=1006,(width,s)
    x=(1080-width)/2
    for txt,f,w,l in runs:
        ref=f.getbbox('H' if txt.isascii() else '語')
        d.text((round(x),round(cy-(ref[1]+ref[3])/2)),txt,font=f,fill=ink,stroke_width=w,stroke_fill=ink)
        x+=l
@lru_cache(None)
def caption(head,body):
    im=Image.new('RGB',(1080,300),navy)
    d=ImageDraw.Draw(im)
    lettering(d,head,115,64,gold,2)
    lettering(d,body,211,52,paper,1)
    return im
def base():
    im=Image.new('RGB',(1080,1920),navy)
    d=ImageDraw.Draw(im)
    for y in range(1620):
        v=math.sin(math.pi*y/1620)**2
        d.line((0,y,1079,y),fill=(21+round(12*v),35+round(17*v),59+round(20*v)))
    # 余白の消印の波線と、切手の目打ち
    for s in (-1,1):
        x=540+s*447
        for y in range(56,1600,24):
            if abs(y-810)>70:d.ellipse((x-3,y-3,x+3,y+3),fill='#5b6674')
        for offset in (-27,-9,9,27):
            d.line([(x+i,810+offset+7*math.sin(i/15)) for i in range(-92,93)],fill='#5b6674',width=3)
    return im
back=base()
@lru_cache(3)
def source(k):
    img=Image.open(work/f'{k}.jpg')
    assert img.size==(975,2110)
    return img.convert('RGB')
@lru_cache(3)
def panel(k,h,y,spot):
    # 画面の上下を切るときも等倍比を保ち、常に盤面の左右端を残す。
    height=1584
    scale=height/h
    width=round(390*scale)
    img=source(k).resize((width,height),Image.Resampling.BICUBIC,box=(0,y*2.5,975,min(2110,(h+y)*2.5)))
    if spot:
        (x1,y1,x2,y2),amount=spot
        area=tuple(round((v-(y if j%2 else 0))*scale) for j,v in enumerate((x1,y1,x2,y2)))
        mask=Image.new('L',img.size,amount)
        ImageDraw.Draw(mask).rounded_rectangle(area,radius=21,fill=0)
        img.paste('#0b1429',(0,0,*img.size),mask)
        ImageDraw.Draw(img).rounded_rectangle(area,radius=21,outline=(255,209,128),width=4)
    out=back.copy()
    mask=Image.new('L',img.size)
    ImageDraw.Draw(mask).rounded_rectangle((0,0,width-1,height-1),radius=34,fill=255)
    out.paste(img,((1080-width)//2,19),mask)
    return out

def draw(i,n,total,head,body,mini):
    h,y=cam(n)
    spot=None
    for a,b,box in spots:
        if a<=n<b and not (mini and a==562):
            u=1 if a==562 else smooth(min(n-a,b-n)/8)
            if u>.05:spot=(box,round(100*u))

    im=panel(shot(n),h,y,spot).copy()
    im.paste(caption(head,body),(0,1620))
    d=ImageDraw.Draw(im)
    # 時間に合わせて小さな封筒が進む。
    x=round(83+914*i/(total-1)); y=1641
    d.line((57,y,1023,y),fill='#737981',width=3)
    d.line((57,y,x,y),fill=gold,width=4)
    d.rounded_rectangle((x-33,y-22,x+33,y+22),radius=5,fill=navy)
    d.rounded_rectangle((x-25,y-16,x+25,y+16),radius=4,fill=paper)
    d.line([(x-25,y-14),(x,y+5),(x+25,y-14)],fill=navy,width=4)
    d.ellipse((x-6,y-3,x+6,y+9),fill='#c8462f')
    return im
def edit(mini):
    # つまずきやすい所は少し静止して読む時間を確保。短編でも１語は指を置いてから離すまで連続で見せる。
    if mini:
        timeline=[*range(75),*range(165,564),*range(1087,1223)]
        holds={345:9,455:20,534:9,1200:49}
        script=quick
        name='簡易版'
    else:
        timeline=list(range(cue['end']))
        holds={455:16,535:6,562:84,1200:16,656:12,756:16,1075:22,1266:40,1338:10,1460:14}
        script=complete
        name='操作動画'
    timeline=[n for n in timeline for _ in range(1+holds.get(n,0))]
    total=len(timeline)
    duration=total/fps
    assert (20<=duration<=30) if mini else (60<=duration<=90)
    times=[timeline.index(row[0]) for row in script]+[total]
    for (start,head,body),a,b in zip(script,times,times[1:]):
        caption(head,body)
        print(f'{a:4d} {a/fps:5.2f} +{(b-a)/fps:4.2f}  {head}　{body}',flush=True)
    print(name,total,duration,flush=True)
    target=work/f'{name}.part.mp4'
    (work/f'{name}.json').write_text(json.dumps(dict(timeline=timeline,script=script,times=times),ensure_ascii=False))
    def render(i):
        n=timeline[i]
        _,head,body=script[bisect.bisect_right(times,i)-1]
        return draw(i,n,total,head,body,mini)
    if '--preview' in sys.argv:
        cols=4
        image=Image.new('RGB',(cols*270,480*math.ceil(len(script)/cols)))
        for j,(a,b) in enumerate(zip(times,times[1:])):
            pic=render((a+b)//2).resize((270,480),Image.Resampling.LANCZOS)
            image.paste(pic,((j%cols)*270,(j//cols)*480))
        image.save(work.parent/f'{name}.jpg',quality=94)
        return
    # ゲーム内の曲を場面でクロスフェード。字幕と操作は音に依存しない。
    tracks=[('delivery',0)] if mini else [('delivery',0),('post',timeline.index(1087)/fps),('boss',timeline.index(1619)/fps)]
    cmd=['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo','-pixel_format','rgb24','-video_size','1080x1920','-framerate','25','-i','-']
    filters=[]
    for j,(music,start) in enumerate(tracks,1):
        cmd+=['-i',audio/(music+'.m4a')]
        length=(tracks[j][1]+.8 if j<len(tracks) else duration)-start
        filters.append(f'[{j}:a]aresample=48000,atrim=duration={length},asetpts=PTS-STARTPTS[a{j}]')
    prev='a1'
    for j in range(2,len(tracks)+1):
        filters.append(f'[{prev}][a{j}]acrossfade=d=0.8:c1=qsin:c2=qsin[m{j}]')
        prev='m'+str(j)
    filters.append(f'[{prev}]afade=in:d=0.3,afade=out:st={duration-1.3}:d=1.3,volume=0.65[a]')
    vf=f'fade=out:st={duration-.48}:d=0.48,scale=out_color_matrix=bt709,format=yuv420p,setsar=1'
    cmd+=['-filter_complex',';'.join(filters),'-map','0:v','-map','[a]','-vf',vf,
          '-c:v','libx264','-threads','4','-preset','veryfast','-crf','16','-g','50',
          '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
          '-c:a','aac','-b:a','192k','-movflags','+faststart',target]
    with subprocess.Popen(cmd,stdin=subprocess.PIPE) as enc:
        for i in range(total):
            enc.stdin.write(render(i).tobytes())
            if i%250==0:print(name,i,flush=True)
        enc.stdin.close()
        if enc.wait(): raise RuntimeError('ffmpeg')
    target.replace(root/f'v2-{name}.mp4')
if __name__=='__main__':
    if '--short' not in sys.argv: edit(False)
    if '--full' not in sys.argv: edit(True)
