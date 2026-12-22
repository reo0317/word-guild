"""楽器の録音素材（すべて権利の制限がないもの）を読み、音程・立ち上がり・音量をそろえて使えるようにする。

素材は大きいのでリポジトリには入れない。`fetch.sh` で取り込み、置き場所を環境変数 MUSIC_SAMPLES で渡す。
  vsco/  VS Chamber Orchestra: Community Edition（CC0 1.0）
  vcsl/  Versilian Community Sample Library（CC0 1.0）
  sf2    FluidR3_GM（MIT）。アコーディオン・ギター・チェレスタなど、上の2つに無い音色だけ、1音ずつ鳴らして素材にする。
"""
import glob
import hashlib
import json
import os
import re
import subprocess

import numpy as np
import soundfile as sf

SR = 44100
ROOT = os.environ.get("MUSIC_SAMPLES", "/tmp/music-samples")
SF2 = os.environ.get("MUSIC_SF2", "/usr/share/sounds/sf2/FluidR3_GM.sf2")
CACHE = os.path.join(ROOT, "_cache")

V, C = "vsco/", "vcsl/"
ID, ME = C + "Idiophones/Struck Idiophones/", C + "Membranophones/Struck Membranophones/"
AE, CH = C + "Aerophones/Edge-blown Aerophones/", C + "Chordophones/"

# 音程のある楽器。kind: sus=伸びる音 / hit=減衰する音。bars=倍音が整数倍でない（鉄琴など）
PITCHED = {
    "violins": (V + "Strings/Violin Section/susVib", "sus"),
    "violins_spic": (V + "Strings/Violin Section/Spic", "hit"),
    "violins_pizz": (V + "Strings/Violin Section/Pizz", "hit"),
    "violins_trem": (V + "Strings/Violin Section/Trem", "sus"),
    "violas": (V + "Strings/Viola Section/susvib", "sus"),
    "violas_spic": (V + "Strings/Viola Section/spic", "hit"),
    "violas_pizz": (V + "Strings/Viola Section/pizz", "hit"),
    "violas_trem": (V + "Strings/Viola Section/trem", "sus"),
    "cellos": (V + "Strings/Cello Section/susvib", "sus"),
    "cellos_spic": (V + "Strings/Cello Section/spic", "hit"),
    "cellos_pizz": (V + "Strings/Cello Section/pizzT", "hit"),
    "cellos_trem": (V + "Strings/Cello Section/trem", "sus"),
    "bass": (V + "Strings/Solo Contrabass/SusVib", "sus"),
    "bass_spic": (V + "Strings/Solo Contrabass/Spic", "hit"),
    "bass_pizz": (V + "Strings/Solo Contrabass/Pizz", "hit"),
    "solo_violin": (V + "Strings/Solo Violin/Arco Vib", "sus"),
    "horn": (V + "Brass/F Horn/sus", "sus"),
    "horn_stac": (V + "Brass/F Horn/stac", "hit"),
    "trumpet": (V + "Brass/Trumpet/sus", "sus"),
    "trumpet_vib": (V + "Brass/Trumpet/susvib", "sus"),
    "trumpet_stac": (V + "Brass/Trumpet/stac", "hit"),
    "trombone": (V + "Brass/Tenor Trombone/sus", "sus"),
    "trombone_stac": (V + "Brass/Tenor Trombone/stac", "hit"),
    "tuba": (V + "Brass/Tuba/sus", "sus"),
    "tuba_stac": (V + "Brass/Tuba/stac", "hit"),
    "flute": (V + "Woodwinds/Flute/susvib", "sus"),
    "flute_stac": (V + "Woodwinds/Flute/stac", "hit"),
    "oboe": (V + "Woodwinds/Oboe/Vib", "sus"),
    "oboe_stac": (V + "Woodwinds/Oboe/Stacc", "hit"),
    "clarinet": (V + "Woodwinds/Clarinet/susLong", "sus"),
    "clarinet_stac": (V + "Woodwinds/Clarinet/stac", "hit"),
    "bassoon": (V + "Woodwinds/Bassoon/vib", "sus"),
    "bassoon_stac": (V + "Woodwinds/Bassoon/stac", "hit"),
    "piccolo": (V + "Woodwinds/Piccolo/Sus", "sus"),
    "harp": (CH + "Composite Chordophones/Concert Harp", "hit"),
    "folkharp": (CH + "Composite Chordophones/Folk Harp", "hit"),
    "strumstick": (CH + "Composite Chordophones/Strumstick/Finger", "hit"),
    "piano": (CH + "Zithers/Grand Piano, Kawai/Sustains", "hit"),
    "upright": (CH + "Zithers/Upright Piano, Knight/Sustains", "hit"),
    "organ": (AE + "Pipe Organ/Loud", "sus"),
    "organ_soft": (AE + "Pipe Organ/Quiet", "sus"),
    "organ_pedal": (AE + "Pipe Organ/Loud Pedal", "sus"),
    "ocarina": (AE + "Ocarina, Typical/Sustains/SusVib", "sus"),
    "recorder": (AE + "Baroque Alto Recorder/SusVib", "sus"),
    "recorder_sop": (AE + "Baroque Soprano Recorder/Sustain", "sus"),
    "glock": (ID + "Glockenspiel", "bars"),
    "chimes": (ID + "Hand Chimes", "bars"),
    "vibes": (ID + "Vibraphone/Soft Mallets", "bars"),
    "marimba": (ID + "Marimba", "bars"),
    "xylo": (ID + "Xylophone/Medium Mallets", "bars"),
    "bells": (ID + "Tubular Bells 1", "bars"),
    "kalimba": (C + "Idiophones/Plucked Idiophones/Kalimba, Tanzania", "bars"),
    "timpani": (ME + "Timpani 1/Hit", "timp"),
}
# FluidR3_GM から起こす音色：プログラム番号、音域、鳴らす長さ（秒）、種類
FROM_SF2 = {
    "accordion": (21, (48, 91), 5.0, "sus"), "guitar": (24, (40, 84), 4.0, "hit"),
    "celesta": (8, (60, 103), 3.0, "hit"), "musicbox": (10, (60, 100), 3.0, "hit"),
    "choir": (52, (43, 82), 6.0, "sus"), "oohs": (53, (48, 82), 6.0, "sus"),
    "fbass": (33, (28, 60), 4.0, "hit"), "strings_warm": (49, (36, 96), 7.0, "sus"),
    "strings_gm": (48, (36, 100), 7.0, "sus"), "steel": (25, (40, 84), 4.0, "hit"),
    "ep": (5, (36, 96), 4.0, "hit"),
}
# 打楽器：弱い順に並べたファイルの型。同じ強さの別録りは回して使う
DRUMS = {
    "kick_orch": [ME + "Bass Drum 1/*_v%d_*" % v for v in (2, 3, 5, 7)],
    "gran_cassa": [ME + "Bass Drum 2/bassdrum_hit_%s.wav" % v for v in ("mp?", "mf?", "f", "ff")],
    "snare": [ME + "Snare Drum, Modern 1/Snare2_HitSN_v%d_*" % v for v in (3, 5, 6, 7, 9)],
    "snare_tap": [ME + "Snare Drum, Modern 3/Snare4_HitSN_v%d_*" % v for v in (2, 4, 5)],
    "rim": [ME + "Snare Drum, Modern 3/Snare4_Xstick_v2_*"],
    "rimshot": [ME + "Snare Drum, Modern 3/Snare4_rimshot_v%d_*" % v for v in (2, 4)],
    "march": [ME + "Snare Drum, Rope Tension/Low/*"],
    "tom_hi": [ME + "Tom 1/Mallet/TomH_HitM_v%d_*" % v for v in (2, 3, 4)],
    "tom_lo": [ME + "Tom 2/Mallet/TomL_HitM_v%d_*" % v for v in (2, 3, 4)],
    "tomstick_hi": [ME + "Tom 1/Stick/TomH_HitS_v%d_*" % v for v in (2, 3, 4)],
    "tomstick_lo": [ME + "Tom 2/Stick/TomL_HitS_v%d_*" % v for v in (2, 3, 4)],
    "frame_lo": [ME + "Frame Drum/HDrumL_Hit_v%d_*" % v for v in (2, 3)],
    "frame_hi": [ME + "Frame Drum/HDrumS_Hit_v%d_*" % v for v in (2, 3)],
    "frame_mute": [ME + "Frame Drum/HDrumS_HitMuted_v%d_*" % v for v in (2, 3)],
    "cajon_lo": [ID + "Cajon/Cajon_hit1_%s_*" % v for v in ("mp", "f", "fff")],
    "cajon_hi": [ID + "Cajon/Cajon_hit2_%s_*" % v for v in ("pp", "mp", "f")],
    "hat": [ID + "Hi-Hat Cymbal/HiHat_HitC_v%d_*" % v for v in (1, 2, 3, 4)],
    "hat_open": [ID + "Hi-Hat Cymbal/HiHat_HitO_*"],
    "hat_loose": [ID + "Hi-Hat Cymbal/HiHat_HitLoose_*"],
    "hat_pedal": [ID + "Hi-Hat Cymbal/HiHat_Close_*"],
    "crash": [ID + "Clash Cymbals 1/cymbal_crash1_%s?.wav" % v for v in ("mp", "mf", "ff")],
    "crash_short": [ID + "Clash Cymbals 1/cymbal_crash1_short?.wav"],
    "sus_cym": [ID + "Suspended Cymbal 1/susCymb1_hit_%s1.wav" % v for v in ("pp", "mp", "f", "fff")],
    "ride": [ID + "Suspended Cymbal 1/susCymb1_hit_stick_%s1.wav" % v for v in ("pp", "mp", "f")],
    "ride_bell": [ID + "Suspended Cymbal 1/susCymb1_hit_bell_%s1.wav" % v for v in ("pp", "mf")],
    "cym_swell_2": [ID + "Suspended Cymbal 1/susCymb1_cresc_2s.wav"],
    "cym_swell_4": [ID + "Suspended Cymbal 1/susCymb1_cresc_4s.wav"],
    "shaker_d": [ID + "Shaker, Small/Mid_ShakerHighFaster_Down_*"],
    "shaker_u": [ID + "Shaker, Small/Mid_ShakerHighFaster_Up_*"],
    "tamb": [ID + "Tambourine 1/Tamb1_Hit_v%d_*" % v for v in (1, 2)],
    "tamb_shake": [ID + "Tambourine 1/Tamb1_Shake_*"],
    "triangle": [ID + "Triangles/Triangle3_Hit_v%d_*" % v for v in (1, 2)],
    "triangle_m": [ID + "Triangles/Triangle3_HitM_v%d_*" % v for v in (1, 2)],
    "sleigh": [ID + "Sleigh Bells/Sleighbells_Hit_*"],
    "belltree": [ID + "Bell Tree/Stroke/*"],
    "marktree_up": [ID + "Mark Trees/Legacy/windchimes_fastAsc1.wav"],
    "marktree_down": [ID + "Mark Trees/Legacy/windchimes_desc1.wav"],
    "claps": [ID + "Claps/Clap_rr*"],
    "wood": [ID + "Woodblock/wood_click_%s*" % v for v in ("pp", "mp", "f_")],
    "claves": [ID + "Claves/*Hit*"],
    "handbell": [ID + "Hand Bells, Nepalese/HB_?.wav"],
    "fingercym": [ID + "Finger Cymbals/*.wav"],
    "gong": [ID + "Gong 1/gong_%s.wav" % v for v in ("p", "mf", "f", "fff")],
    "anvil": [ID + "Anvil/Anvil_Hit1_v%d_*" % v for v in (1, 2, 3)],
    "bongo_hi": [ME + "Bongos/BongoH_Hit1_v%d_*" % v for v in (1, 2, 3)],
    "conga": [ME + "Conga/Conga_HitN_v%d_*" % v for v in (1, 2, 3)],
    "timp_roll": [ME + "Timpani 1/Roll/*"],
}
OCTAVE = {"bass_pizz": 12, "bass_spic": 12}      # 低すぎて自動で決められないもの
PC = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
WORDS = {"pp": 0, "soft": 0, "quiet": 0, "p": 1, "mp": 2, "med": 3, "medium": 3, "mf": 3, "f": 4, "loud": 4, "ff": 5, "fff": 6}


def _read(path):
    x, sr = sf.read(path, always_2d=True, dtype="float32")
    if x.shape[1] == 1:
        x = np.repeat(x, 2, axis=1)
    x = x[:, :2]
    if sr != SR:
        import scipy.signal as ss
        from math import gcd
        g = gcd(sr, SR)
        x = ss.resample_poly(x, SR // g, sr // g, axis=0).astype("float32")
    return x


def _envelope(m, hop=128, win=512):
    p = np.convolve(m * m, np.ones(win) / win, mode="same")[::hop]
    return np.sqrt(np.maximum(p, 1e-14))


def _named(path):
    b = os.path.splitext(os.path.basename(path))[0]
    m = re.search(r"(?:^|_)([A-G])(#?)(-?\d)(?=_|$)", b)
    if not m:
        return None
    note = PC[m.group(1)] + (1 if m.group(2) else 0) + 12 * (int(m.group(3)) + 1)
    v = re.search(r"_vl?(\d)(?:_|$)", b)
    if v:
        vel = int(v.group(1))
    else:
        w = [WORDS[t] for t in re.split(r"[_\d]+", b[m.end():]) + re.split(r"[_\d]+", b[:m.start()]) if t in WORDS]
        vel = w[0] if w else 1
    return note, vel


def _spectrum(m, start, sec=1.6):
    seg = m[start:start + int(sec * SR)]
    n = 1 << 18
    return np.abs(np.fft.rfft(seg * np.hanning(len(seg)), n)), SR / n


def _octave(m, start, named, kind):
    """名前の音名に対して、実際に鳴っている高さが何オクターブ違うか。"""
    S, df = _spectrum(m, start)
    best = (-1e9, 0)
    for o in (-24, -12, 0, 12, 24, 36):
        f = 440 * 2 ** ((named + o - 69) / 12)
        if not 20 < f < 6000:
            continue

        def peak(fr):
            a, b = int(fr * 2 ** (-.05) / df), int(fr * 2 ** .05 / df) + 2
            return S[a:b].max() if b < len(S) else 0
        if kind == "bars":
            s = np.log(peak(f) + 1e-9) - 0.02 * o / 12
        else:
            hs = [peak(f * h) for h in range(1, 9)]
            odd = [peak(f * (h + .5)) for h in range(0, 5)]       # 半端な倍音が強ければ、本当はもっと低い
            s = sum(np.sqrt(v / (h + 1)) for h, v in enumerate(hs)) - 1.2 * sum(np.sqrt(odd))
        if s > best[0]:
            best = (s, o)
    return best[1]


def _tune(m, start, midi, kind):
    S, df = _spectrum(m, start)
    f = 440 * 2 ** ((midi - 69) / 12)
    est, wt = [], []
    for h in range(1, 2 if kind in ("bars", "timp") else 7):
        a, b = int(f * h * 2 ** (-.07) / df), int(f * h * 2 ** .07 / df) + 2
        if b >= len(S) or f * h > 9000:
            break
        k = a + int(np.argmax(S[a:b]))
        est.append(12 * np.log2(k * df / h / f))
        wt.append(S[k])
    if not est:
        return midi
    est, wt = np.array(est), np.array(wt)
    o = np.argsort(est)
    c = np.cumsum(wt[o])
    return midi + float(est[o][np.searchsorted(c, c[-1] / 2)])


def _analyse(path, kind):
    x = _read(path)
    m = x.mean(1)
    if np.abs(m).max() < .3 * np.abs(x).max():        # 左右が逆相に近い録音
        m = x[:, 0]
    e = _envelope(m)
    pk = e.max()
    on = max(0, int(np.argmax(e > pk * .03)) * 128 - 200)
    if kind == "sus":                                  # 伸びる音は、落ち着いた音量の7割に届いた所を頭とみなす
        i = on // 128
        body = float(np.median(e[i + 100:i + 480]))    # 頭から 0.3〜1.4 秒
        att = int(np.argmax(e > body * .7)) * 128
    else:
        att = int(np.argmax(e > pk * .8)) * 128
    a = max(att, on)
    ref = float(np.sqrt(np.mean(m[a:a + int((1.0 if kind == "sus" else .25) * SR)] ** 2)) + 1e-9)
    return dict(on=on, att=max(0, att - on), rms=ref, n=len(m)), m


def _render_sf2(name):
    prog, (lo, hi), sec, kind = FROM_SF2[name]
    out = os.path.join(CACHE, "sf2", name)
    if os.path.isdir(out) and glob.glob(out + "/*.wav"):
        return out, kind
    import mido
    os.makedirs(out, exist_ok=True)
    names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
    step = sec + 2.0
    todo = [(p, v) for p in range(lo, hi + 1, 3) for v in (50, 85, 118)]
    mid = mido.MidiFile(ticks_per_beat=1000)
    t = mido.MidiTrack()
    mid.tracks.append(t)
    t.append(mido.MetaMessage("set_tempo", tempo=1000000))
    t.append(mido.Message("program_change", program=prog))
    t.append(mido.Message("control_change", control=7, value=110))
    for p, v in todo:
        t.append(mido.Message("note_on", note=p, velocity=v, time=100))
        t.append(mido.Message("note_off", note=p, velocity=0, time=int(sec * 1000)))
        t.append(mido.Message("note_on", note=0, velocity=0, time=int((step - sec) * 1000) - 100))
    mp, wp = out + "/_.mid", out + "/_all.f"
    mid.save(mp)
    subprocess.run(["fluidsynth", "-ni", "-q", "-g", "0.5", "-r", str(SR), "-C", "0", "-R", "0", "-T", "wav", "-O", "float",
                    "-F", wp, SF2, mp], check=True, capture_output=True)
    x, _ = sf.read(wp, always_2d=True, dtype="float32")
    for i, (p, v) in enumerate(todo):
        s = int((i * step + .09) * SR)
        sf.write(f"{out}/{names[p % 12]}{p // 12 - 1}_v{(50, 85, 118).index(v) + 1}.wav", x[s:s + int((step - .1) * SR)], SR, subtype="FLOAT")
    os.remove(wp), os.remove(mp)
    return out, kind


class Zone:
    __slots__ = ("path", "midi", "vel", "on", "att", "rms", "_x")

    def __init__(self, path, midi, vel, on, att, rms):
        self.path, self.midi, self.vel, self.on, self.att, self.rms, self._x = path, midi, vel, on, att, rms, None

    @property
    def x(self):
        if self._x is None:
            self._x = _read(self.path)[self.on:]
        return self._x


_loaded = {}


def pitched(name):
    """{音程の代表値: [弱い層, …, 強い層]}（各層は別録りのリスト）"""
    if name in _loaded:
        return _loaded[name]
    if name in FROM_SF2:
        d, kind = _render_sf2(name)
        octave = 0
    else:
        d, kind = PITCHED[name]
        d = os.path.join(ROOT, d)
        octave = None
    os.makedirs(CACHE, exist_ok=True)
    key = os.path.join(CACHE, name + "-" + hashlib.md5(b"v7").hexdigest()[:6] + ".json")
    if os.path.exists(key):
        info = json.load(open(key))
    else:
        info, raw = [], []
        for p in sorted(glob.glob(glob.escape(d) + "/*.wav")):
            if kind == "timp":
                nm = (45, 2)                                   # 名前に音程がないので、低い所の一番強い成分から決める
                q = re.search(r"_v(\d)", p)
                nm = (45, int(q.group(1)))
            else:
                nm = _named(p)
            if nm is None:
                continue
            a, m = _analyse(p, kind)
            raw.append((p, nm, a, m))
        if octave is None and name in OCTAVE:
            octave = OCTAVE[name]
        elif octave is None and kind != "timp":
            votes = [_octave(m, a["on"] + a["att"], nm[0], kind) for p, nm, a, m in raw if 40 < nm[0] < 90] or [0]
            octave = max(set(votes), key=votes.count)
        for p, nm, a, m in raw:
            if kind == "timp":
                S, df = _spectrum(m, a["on"] + a["att"] + 2000, 1.2)
                lo, hi = int(60 / df), int(180 / df)
                midi = 69 + 12 * np.log2((lo + int(np.argmax(S[lo:hi]))) * df / 440)
            else:
                midi = _tune(m, a["on"] + a["att"], nm[0] + octave, kind)
            info.append(dict(path=os.path.relpath(p, ROOT), midi=round(float(midi), 3), base=int(round(nm[0] + octave)) if kind != "timp" else int(round(midi)),
                             vel=nm[1], on=a["on"], att=a["att"], rms=a["rms"]))
        json.dump(info, open(key, "w"), ensure_ascii=False)
    zones = {}
    for i in info:
        zones.setdefault(i["base"], {}).setdefault(i["vel"], []).append(
            Zone(os.path.join(ROOT, i["path"]), i["midi"], i["vel"], i["on"], i["att"], i["rms"]))
    out = {b: [v[k] for k in sorted(v)] for b, v in sorted(zones.items())}
    _loaded[name] = (kind, out)
    return _loaded[name]


def drum(name):
    if name in _loaded:
        return _loaded[name]
    layers = []
    for pat in DRUMS[name]:
        zs = []
        head, tail = pat.rsplit("/", 1)
        for p in sorted(glob.glob(os.path.join(glob.escape(os.path.join(ROOT, head)), tail if tail.endswith(".wav") else tail + ("" if tail.endswith("*") else "*")))):
            if not p.endswith(".wav"):
                continue
            a, _ = _analyse(p, "hit")
            zs.append(Zone(p, 60, 1, a["on"], a["att"], a["rms"]))
        if zs:
            layers.append(zs)
    if not layers:
        raise FileNotFoundError(name)
    _loaded[name] = ("drum", layers)
    return _loaded[name]
