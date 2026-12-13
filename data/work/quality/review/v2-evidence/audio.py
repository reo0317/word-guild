"""このフォルダで python3 audio.py > audio.json を実行。波形の計算のみ。"""
import json, subprocess, re, numpy as np
from pathlib import Path
game = Path('../../../../../products/word-guild')
src = (game/'guild/music.mjs').read_text()
ends = {k: float(v) for k,v in re.findall(r'(\w+): ([\d.]+)',re.search(r'LOOP_END = \{(.*?)\}',src).group(1))}
result = {}
for k,t in ends.items():
    file=str(game/f'audio/{k}.m4a')
    meta=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','stream=duration,channels,sample_rate,codec_name,bit_rate','-of','json',file]))['streams'][0]
    hz=int(meta['sample_rate'])
    raw=subprocess.check_output(['ffmpeg','-v','error','-i',file,'-f','f32le','-'])
    y=np.frombuffer(raw,dtype='<f4').reshape(-1,meta['channels'])
    n=round(hz*t)
    x=y[:n].astype(np.float64)
    def level(v): return round(20*np.log10(max(float(v),1e-10)),2)
    def rms(z):return level(np.mean(z*z)**0.5)
    def seam(z):return np.max(np.abs(z[0]-z[-1]))
    d=np.max(np.abs(np.diff(x,axis=0)),axis=1)
    out=subprocess.run(['ffmpeg','-hide_banner','-nostats','-i',file,'-af',f'atrim=end_sample={n},ebur128=peak=true','-f','null','-'],stderr=subprocess.PIPE,text=True).stderr.split('Summary:')[-1]
    vals={a: float(b) for a,b in re.findall(r'(I|LRA|Peak):\s*([-\d.]+)',out)}
    result[k]=dict(stream=meta, loop_s=t, decoded_s=len(y)/hz, music_samples=n, decoded_samples=len(y), LUFS=vals['I'], LRA_LU=vals['LRA'], true_peak_dBTP=vals['Peak'], rms_dBFS=rms(x), first_20ms_rms_dBFS=rms(x[:hz//50]), last_20ms_rms_dBFS=rms(x[-hz//50:]), seam_delta_dBFS=level(seam(x)), seam_delta_percentile=round(float((d<seam(x)).mean())*100,4), ordinary_step_p99_dBFS=level(np.percentile(d,99)))
print(json.dumps(result,ensure_ascii=False,indent=2))
