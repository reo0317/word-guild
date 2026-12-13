"""完成 MP4 を再デコードし、コマ抜きと入力座標・字幕の検査を行う。"""
import json, subprocess, runpy
from pathlib import Path
import numpy as np
from PIL import Image

def luminance(rgb):
    a=rgb/255
    return np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4) @ [.2126,.7152,.0722]

def contrast(img,script):
    # 文字の中心と余白を字幕の設計画像から抽出し、色はデコードした映像から採る。
    ref=np.asarray(m['caption'](*script[1:]).resize((540,150),Image.Resampling.BOX))
    ratios=[]
    for a,b in [(844,890),(898,932)]:
        mask=ref[a-810:b-810,:,0]
        y=luminance(img[a:b])
        ratios.append((np.median(y[mask>245])+.05)/(np.median(y[mask<25])+.05))
    return ratios

root=Path(__file__).resolve().parent
m=runpy.run_path(str(root/'howto-edit.py'))
work=m['work']
out=root/'v2-frames'
out.mkdir(exist_ok=True)
def extract(movie,tag,numbers):
    filt='select='+ '+'.join(f'eq(n\\,{n})' for n in numbers)
    subprocess.run(['ffmpeg','-v','error','-y','-i',movie,'-vf',filt,'-fps_mode','vfr',
                    '-q:v','2','-start_number','0',work/'check-%03d.jpg'],check=True)
    for i,n in enumerate(numbers):
        (work/f'check-{i:03}.jpg').replace(out/f'{tag}-{n:04}.jpg')
def check(name,tag,samples):
    movie=root/f'v2-{name}.mp4'
    info=json.loads((work/f'{name}.json').read_text())
    t=info['timeline']
    streams=json.loads(subprocess.check_output(['ffprobe','-v','error','-of','json','-show_streams',movie]))['streams']
    v,a=streams
    assert (v['codec_name'],v['pix_fmt'],v['width'],v['height'],v['r_frame_rate'])==('h264','yuv420p',1080,1920,'25/1')
    assert a['codec_name']=='aac' and int(v['nb_frames'])==len(t)
    assert all(abs(float(stream['duration'])-len(t)/25)<.04 for stream in streams)
    selected=sorted({t.index(n) for n in samples})
    extract(movie,tag,selected)
    print(tag,[(n,n/25) for n in selected])
    recorded={f['n']:f for f in m['info']['frames']}
    # 1/2 サイズで、入力位置の周囲 72 方向の外周（朱）と内周（白）を採取。
    cmd=['ffmpeg','-v','error','-i',movie,'-vf','scale=540:960','-pix_fmt','rgb24','-f','rawvideo','-']
    unit=np.array([np.cos(np.arange(72)*np.pi/36),np.sin(np.arange(72)*np.pi/36)])
    def score(img,n,dot):
        h,y=m['cam'](n)
        s=792/h
        c=np.array([[270+(dot['x']-195)*s],[9.5+(dot['y']-y)*s]])
        def sample(r):
            xx,yy=np.floor(c+unit*r*s).astype(int)
            return img[yy,xx].astype(float).T
        r,g,b=sample(18.75)
        match=(r-g>64)&(r-b>64)&(sample(16).min(axis=0)>168)
        # 「はじめる」の白文字と赤地を円と誤認しないよう、直径の両端で判定する。
        return float((match[:36]&match[36:]).mean())
    rings=[];edges=[];actions=[];last=None;colours=[]
    with subprocess.Popen(cmd,stdout=subprocess.PIPE) as proc:
        for i,n in enumerate(t):
            img=np.frombuffer(proc.stdout.read(540*960*3),np.uint8).reshape(960,540,3)
            event=recorded[m['shot'](n)]
            dot=event['dot']
            if dot:
                rings.append((score(img,n,dot),i))
                if not last:
                    actions.append(i)
                    edges.append((score(prev,n,dot),i-1))
            elif last:
                edges.append((score(img,t[i-1],last),i))
                print('  接触',actions[-1],i-1,'離す',i)
            if i in info['times'][:-1]:
                colours.append(contrast(img,info['script'][info['times'].index(i)]))
            prev,last=img,dot
        assert proc.stdout.read()==b'' and proc.wait()==0
    print('印ありのコマ数',len(rings),'最小一致率・コマ',min(rings),'印の前後の最大一致率・コマ',max(edges))
    print('各字幕開始時の見出し・本文の最小コントラスト比',np.min(colours,axis=0))
    print('字幕秒数',np.diff(info['times'])/25)
    assert np.min(colours)>7 and min(np.diff(info['times']))>=75
    assert min(rings)[0]>.80 and max(edges)[0]<.20
extract(root/'v1-操作動画.mp4','v1',[50,700,1000])
check('操作動画','full',[40,74,75,78,120,158,240,284,319,349,385,423,469,488,489,530,562,585,615,656,691,722,756,792,817,838,844,892,963,1022,1063,1075,1116,1200,1266,1280,1338,1410,1460,1498,1550,1652,1762,1806,1863,1884,1916,1917,1950])
check('簡易版','short',[40,236,284,349,430,461,488,489,385,423,529,1116,1200])
