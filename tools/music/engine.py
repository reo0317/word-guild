"""作曲スクリプトのための小さな音源とミキサー。

- 録音素材のサンプラー（samples.py）：音程・立ち上がり・音量をそろえ、強さで録音を選び、同じ音は別録りを回す
- 合成の音（SYNTH）：録音では出せない電子音（スーパーソー、合成の声、808 など）
- 残響、イコライザー、サイドチェイン、まとめの圧縮と音量の上限
- 頭に一度だけのイントロを持てる、継ぎ目のないループの書き出し

乱数の種は音ごとに固定。何度作っても同じ音になる。
"""
import json
import math
import os
import re
import subprocess
import sys
import zlib

import numpy as np
import scipy.signal as ss
from numba import njit

import samples as bank

SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out")


def db(x):
    return 10 ** (x / 20)


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


# ------------------------------------------------------------------ 録音を任意の速さで読む
_TAPS, _RES = 16, 512
_k = np.arange(_TAPS) - _TAPS // 2 + 1
_TABLE = np.array([[np.sinc(k - f / _RES) * (0.42 + 0.5 * math.cos(math.pi * (k - f / _RES) / (_TAPS / 2)) + 0.08 * math.cos(2 * math.pi * (k - f / _RES) / (_TAPS / 2)))
                    for k in _k] for f in range(_RES + 1)], dtype=np.float32)


@njit(cache=True, fastmath=True)
def _resample(x, start, ratio, n, table):
    out = np.zeros((n, 2), dtype=np.float32)
    L = x.shape[0]
    T = table.shape[1]
    half = T // 2 - 1
    pos = start
    for i in range(n):
        ip = int(pos)
        if ip + half + 2 >= L:
            break
        row = table[int((pos - ip) * (table.shape[0] - 1) + .5)]
        a = 0.0
        b = 0.0
        for k in range(T):
            j = ip - half + k
            if j >= 0:
                a += x[j, 0] * row[k]
                b += x[j, 1] * row[k]
        out[i, 0] = a
        out[i, 1] = b
        pos += ratio
    return out


# ------------------------------------------------------------------ フィルター
def _shelf(f, g, high, q=.7):
    A = 10 ** (g / 40)
    w = 2 * math.pi * f / SR
    c, al = math.cos(w), math.sin(w) / 2 / q
    s = 1 if high else -1
    b = [A * ((A + 1) + s * (A - 1) * c + 2 * math.sqrt(A) * al), -2 * s * A * ((A - 1) + s * (A + 1) * c), A * ((A + 1) + s * (A - 1) * c - 2 * math.sqrt(A) * al)]
    a = [(A + 1) - s * (A - 1) * c + 2 * math.sqrt(A) * al, 2 * s * ((A - 1) - s * (A + 1) * c), (A + 1) - s * (A - 1) * c - 2 * math.sqrt(A) * al]
    return np.array([[*b, *a]]) / a[0]


def _bell(f, g, q=1.0):
    A = 10 ** (g / 40)
    w = 2 * math.pi * f / SR
    c, al = math.cos(w), math.sin(w) / 2 / q
    a0 = 1 + al / A
    return np.array([[1 + al * A, -2 * c, 1 - al * A, a0, -2 * c, 1 - al / A]]) / a0


def eq(x, chain):
    """chain: [('hp',120), ('lp',9000), ('ls',200,-3), ('hs',6000,2), ('pk',2500,-3,1.2)]"""
    for c in chain or []:
        if c[0] in ("hp", "lp"):
            sos = ss.butter(c[2] if len(c) > 2 else 2, c[1], "highpass" if c[0] == "hp" else "lowpass", fs=SR, output="sos")
        elif c[0] in ("ls", "hs"):
            sos = _shelf(c[1], c[2], c[0] == "hs")
        else:
            sos = _bell(*c[1:])
        x = ss.sosfilt(sos, x, axis=0).astype(np.float32)
    return x


# ------------------------------------------------------------------ 残響
def _ir(rt, length, pre, bright, seed, early):
    """帯域ごとに減り方の違う雑音で作る、左右の違う響き。rt=(低,中,高) の残響時間（秒）"""
    rng = np.random.default_rng(seed)
    n = int(length * SR)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    edges = [(120, 500), (500, 2500), (2500, 6000), (6000, 13000)]
    rts = [rt[0], rt[1], (rt[1] + rt[2]) / 2, rt[2]]
    amps = [1.0, 1.0, .8, bright]
    for (lo, hi), r, a in zip(edges, rts, amps):
        nz = rng.standard_normal((n, 2))
        nz = ss.sosfilt(ss.butter(2, [lo, hi], "bandpass", fs=SR, output="sos"), nz, axis=0)
        out += a * nz * np.exp(-6.91 * t / r)[:, None] / math.sqrt(hi - lo) * 40
    out *= (1 - np.exp(-t / .012))[:, None]
    e = np.zeros((n, 2))
    for _ in range(early):
        i = int(rng.uniform(.006, .075) * SR)
        g = rng.choice([-1, 1]) * .9 * math.exp(-i / SR / .04)
        p = rng.uniform(.15, .85)
        e[i, 0] += g * (1 - p)
        e[i, 1] += g * p
    e = ss.sosfilt(ss.butter(1, 6000, "lowpass", fs=SR, output="sos"), e, axis=0)
    out = out / np.sqrt((out ** 2).sum(0).mean()) + .55 * e / max(1e-9, np.sqrt((e ** 2).sum(0).mean()))
    out /= np.sqrt((out ** 2).sum(0).mean())
    return np.concatenate([np.zeros((int(pre * SR), 2)), out]).astype(np.float32)


ROOMS = {
    "hall": dict(rt=(2.3, 2.1, 1.1), length=2.8, pre=.022, bright=.5, seed=1, early=16),
    "stage": dict(rt=(1.3, 1.25, .8), length=1.6, pre=.010, bright=.6, seed=2, early=22),
    "plate": dict(rt=(1.5, 1.7, 1.5), length=2.1, pre=.012, bright=.9, seed=3, early=0),
    "room": dict(rt=(.5, .45, .35), length=.6, pre=.004, bright=.8, seed=4, early=20),
    "cave": dict(rt=(4.2, 3.9, 2.0), length=4.8, pre=.035, bright=.5, seed=5, early=8),
}


def reverb(x, room):
    h = _ir(**ROOMS[room])
    return np.stack([ss.oaconvolve(x[:, c], h[:, c])[:len(x)] for c in (0, 1)], 1).astype(np.float32)


# ------------------------------------------------------------------ 圧縮と上限
@njit(cache=True)
def _comp(x, thr, ratio, att, rel, knee):
    g = np.empty(len(x), dtype=np.float32)
    env = 0.0
    red = 0.0
    for i in range(len(x)):
        v = max(abs(x[i, 0]), abs(x[i, 1]))
        env = v if v > env else env * .9995
        lv = 20 * math.log10(env + 1e-9) - thr
        if lv <= -knee:
            want = 0.0
        elif lv >= knee:
            want = lv * (1 - 1 / ratio)
        else:
            want = (1 - 1 / ratio) * (lv + knee) ** 2 / (4 * knee)
        c = att if want > red else rel
        red += (want - red) * c
        g[i] = 10 ** (-red / 20)
    return g


def compress(x, thr=-18, ratio=2.0, attack=.012, release=.16, knee=4, makeup=0):
    g = _comp(x, thr, ratio, 1 - math.exp(-1 / attack / SR), 1 - math.exp(-1 / release / SR), knee)
    return x * g[:, None] * db(makeup)


def limit(x, ceiling=-1.5, look=.004, release=.09):
    """先読みの上限。4倍に細かくした波形の山で判断するので、変換後にもはみ出しにくい。"""
    up = np.abs(ss.resample_poly(x, 4, 1, axis=0)).max(1)
    pk = up[:len(x) * 4].reshape(-1, 4).max(1)
    need = np.minimum(1, db(ceiling) / np.maximum(pk, 1e-9))
    w = int(look * SR)
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    g = minimum_filter1d(need, 2 * w + 1)
    g = _release(g.astype(np.float64), math.exp(-1 / release / SR))
    g = uniform_filter1d(g, w)
    return (x * g[:, None]).astype(np.float32), float(20 * np.log10(g.min())), float(np.mean(g < .89))


@njit(cache=True)
def _release(g, k):
    out = np.empty_like(g)
    c = 1.0
    for i in range(len(g)):
        c = g[i] if g[i] < c else 1 - (1 - c) * k if 1 - (1 - c) * k < g[i] else g[i]
        out[i] = c
    return out


# ------------------------------------------------------------------ 譜面
_PC = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def pc(name):
    return (_PC[name[0]] + name.count("#") - name[1:].count("b")) % 12


def note(name):
    m = re.fullmatch(r"([A-G][#b]*)(-?\d)", name)
    return _PC[m[1][0]] + m[1].count("#") - m[1][1:].count("b") + 12 * (int(m[2]) + 1)


CHORDS = {
    "": (0, 4, 7), "m": (0, 3, 7), "7": (0, 4, 7, 10), "m7": (0, 3, 7, 10), "maj7": (0, 4, 7, 11),
    "sus4": (0, 5, 7), "sus2": (0, 2, 7), "7sus4": (0, 5, 7, 10), "9sus4": (0, 5, 7, 10, 2), "add9": (0, 4, 7, 2), "madd9": (0, 3, 7, 2),
    "6": (0, 4, 7, 9), "69": (0, 4, 7, 9, 2), "m6": (0, 3, 7, 9), "dim": (0, 3, 6), "dim7": (0, 3, 6, 9), "aug": (0, 4, 8),
    "m7b5": (0, 3, 6, 10), "9": (0, 4, 7, 10, 2), "m9": (0, 3, 7, 10, 2), "maj9": (0, 4, 7, 11, 2), "m11": (0, 3, 7, 10, 2, 5),
    "7b9": (0, 4, 7, 10, 1), "7#5": (0, 4, 8, 10), "5": (0, 7), "maj7#11": (0, 4, 7, 11, 6), "13": (0, 4, 10, 2, 9), "mmaj7": (0, 3, 7, 11),
}


class Chord:
    def __init__(self, sym):
        m = re.fullmatch(r"([A-G][#b]?)([^/]*)(?:/([A-G][#b]?))?", sym)
        self.sym, self.root = sym, pc(m[1])
        self.iv = CHORDS[m[2]]
        self.pcs = [(self.root + i) % 12 for i in self.iv]
        self.bass = pc(m[3]) if m[3] else self.root
        self.fifth = (self.root + next((i for i in (7, 8, 6) if i in self.iv), 7)) % 12

    def tones(self, lo, hi):
        return [p for p in range(lo, hi + 1) if p % 12 in self.pcs]


def chords(bars, bpb=4):
    """小節ごとの和音 'F  Am7  Gm7,C' → [(拍, 長さ, Chord)]。1小節に2つ以上はカンマ、長さは 'Gm7:3,C:1'"""
    out, t = [], 0.0
    for i, bar in enumerate(bars.split() if isinstance(bars, str) else bars):
        b = bpb[i] if isinstance(bpb, list) else bpb
        ps = [p.split(":") for p in bar.split(",")]
        for p in ps:
            d = float(p[1]) if len(p) > 1 else b / len(ps)
            out.append((t, d, Chord(p[0])))
            t += d
    return out


def line(text, start=0.0, shift=0):
    """旋律 'F5:1.5 G5:.5 r:1 | …' → [(拍, 長さ, 音, 強さの加減, 印)]。
    後ろの印：> 強く、. 短く、~ 次の同じ音へつなぐ、( 前の音からなめらかに"""
    out, t, tie = [], start, False
    for tok in text.replace("|", " ").split():
        m = re.fullmatch(r"(r|[A-G][#b]*-?\d)([~>.(]*):([\d./]+)([~>.(]*)", tok)
        if not m:
            raise ValueError(tok)
        d = eval(m[3])                          # 譜面の数字（1/3 など）だけ
        fl = m[2] + m[4]
        if m[1] != "r":
            p = note(m[1]) + shift
            if tie and out and out[-1][2] == p:
                o = out[-1]
                out[-1] = (o[0], o[1] + d, p, o[3], o[4])
            else:
                out.append((t, d, p, .12 if ">" in fl else 0.0, fl))
        tie = "~" in fl
        t += d
    return out


def lead(ch, prev, n, lo, hi, avoid=(), top=None, need=None):
    """前の和音から動きの少ない n 声の配置を選ぶ。avoid（強い拍の旋律）と半音でぶつかる音は避ける。"""
    import itertools
    pcs = [p for p in ch.pcs if not any((p - a) % 12 in (1, 11) for a in avoid)]
    third = {(ch.root + i) % 12 for i in ch.iv if i in (3, 4)}
    if len(pcs) < 3 or not third <= set(pcs):
        pcs = list(ch.pcs)
    must = third | {(ch.root + i) % 12 for i in ch.iv if i in (10, 11) and (ch.root + i) % 12 in pcs}
    if need:
        must |= set(need)
    cand = [p for p in range(lo, hi + 1) if p % 12 in pcs and (top is None or p <= top)]
    best, bc = None, 1e9
    for c in itertools.combinations(cand, n):
        s = [p % 12 for p in c]
        if len(must) <= n and not must <= set(s):
            continue
        g = [b - a for a, b in zip(c, c[1:])]
        if g and (min(g) < 2 or max(g) > 10):
            continue
        if c[0] < 52 and g and g[0] < 5:          # 低い所で詰めると濁る
            continue
        cost = (sum(abs(a - b) for a, b in zip(c, prev)) if prev and len(prev) == n else abs(sum(c) / n - (lo + hi) / 2) * n * .6)
        cost += 3 * (n - len(set(s))) + (2 if s.count(next(iter(third), -1)) > 1 else 0)
        if cost < bc:
            best, bc = list(c), cost
    if best is None:
        if top is not None or avoid:
            return lead(ch, prev, n, lo, hi)
        return lead(ch, None, n - 1, lo, hi) if n > 2 else cand[:n]
    return best


def near(p_class, ref, lo, hi):
    return min((p for p in range(lo, hi + 1) if p % 12 == p_class % 12), key=lambda p: (abs(p - ref), p))


# ------------------------------------------------------------------ 曲
class Track:
    def __init__(self, song, name, inst, gain=-22, pan=0.0, width=1.0, sends=None, eq=None, hum=.007, dyn=26, rel=None,
                 bus="main", duck=0.0, lead=None, unison=1, comp=None, attack=None, detune=5, drive=0.0, **synth):
        self.__dict__.update(song=song, name=name, inst=inst, gain=gain, pan=pan, width=width, sends=sends or {}, eq=eq, hum=hum, dyn=dyn,
                             rel=rel, bus=bus, duck=duck, lead=lead, unison=unison, comp=comp, attack=attack, detune=detune, drive=drive, synth=synth)
        self.notes, self.auto = [], []

    def n(self, beat, dur, pitch, vel=.7, **kw):
        """1音。vel は 0〜1。kw: slur(前の音からなめらかに), late(秒), bend(半音, 秒)"""
        self.notes.append((beat, dur, pitch, min(1, max(.02, vel)), kw))

    def play(self, notes, vel=.7, legato=1.0, curve=.012, accent=.05, slur=None, at=0.0, **kw):
        """line() の旋律を鳴らす。高い音ほど少し強く、拍の頭を少し強く。"""
        if not notes:
            return notes
        mean = sum(n[2] for n in notes) / len(notes)
        end = None
        for b, d, p, dv, fl in notes:
            b += at
            v = vel + dv + curve * (p - mean) + (accent if abs(b % 2) < 1e-6 else 0)
            tied = end is not None and abs(b - end) < 1e-6 and (slur if slur is not None else "(" in fl)
            k = dict(kw)
            if tied:
                k["slur"] = True
            self.n(b, d * (.45 if "." in fl else legato), p, v, **k)
            end = b + d if "." not in fl else None
        return [(b + at, d, p) for b, d, p, *_ in notes]

    def chord(self, beat, dur, ps, vel=.6, roll=0.0, **kw):
        for i, p in enumerate(ps):
            self.n(beat, dur, p, vel, late=i * roll, **kw)

    def swell(self, *pts):
        """音量の動き：(拍, dB), …。間は直線"""
        self.auto += list(pts)


class Song:
    def __init__(self, name, bpm, intro=0.0, body=0.0, seed=1, swing=0.0):
        self.name, self.intro, self.body, self.seed, self.swing = name, float(intro), float(body), seed, swing
        self.bpm = bpm
        self.tempo = [(0.0, bpm)]
        self.tracks, self.buses, self.fx = [], {}, []
        self.pump = []                      # サイドチェインの拍
        self.pump_shape = (.30, .85)        # 戻るまでの秒、深さ

    def track(self, name, inst=None, **k):
        t = Track(self, name, inst or name, **k)
        self.tracks.append(t)
        return t

    # 時間：テンポの変化（拍, BPM）を階段で持つ
    def sec(self, beat):
        t, (b0, v0) = 0.0, self.tempo[0]
        for b, v in self.tempo[1:]:
            if b >= beat:
                break
            t += (b - b0) * 60 / v0
            b0, v0 = b, v
        return t + (beat - b0) * 60 / v0

    def beats(self):
        return self.intro + self.body


def _rng(*key):
    return np.random.default_rng(zlib.crc32(repr(key).encode()))


def _pan(x, pan, width):
    if width != 1.0:
        m, s = x.mean(1, keepdims=True), (x[:, :1] - x[:, 1:]) / 2 * width
        x = np.concatenate([m + s, m - s], 1)
    a = (pan + 1) * math.pi / 4
    return x * np.array([math.cos(a), math.sin(a)], dtype=np.float32) * math.sqrt(2)


def _sample_note(tr, kind, zones, p, vel, dur, kw, r):
    if kind == "drum":
        layer = zones[min(len(zones) - 1, int(vel * len(zones)))]
        z = layer[int(r.integers(len(layer)))]
        ratio = 2 ** ((p - 60) / 12) if p else 1.0
    else:
        keys = list(zones)
        k = min(keys, key=lambda b: (abs(b - p) + (.4 if b < p else 0)))
        if kw.get("_other"):                     # 重ねる音は、隣の録音から取って人数を増やす
            ks = [b for b in keys if b != k and abs(b - p) <= 5]
            k = min(ks, key=lambda b: abs(b - p)) if ks else k
        ls = zones[k]
        layer = ls[min(len(ls) - 1, int(vel * len(ls)))]
        z = layer[int(r.integers(len(layer)))]
        ratio = 2 ** ((p + kw.get("cents", 0) / 100 - z.midi) / 12)
    sus = kind == "sus"
    rel = tr.rel if tr.rel is not None else (.16 if sus else .25)
    skip, fade, early = 0.0, .002, 0.0
    if sus:
        a = z.att / SR / ratio
        if kw.get("slur"):
            skip, fade, early = min(a, .5), .055, .03          # 立ち上がりを飛ばして前の音に重ねる
        else:
            lim = tr.lead if tr.lead is not None else .09
            skip, fade, early = max(0, a - lim) * .9, .012 if a < .1 else .03, min(a, lim)
    else:
        early = min(z.att / SR / ratio, .03)
    if tr.attack:
        fade = max(fade, tr.attack)
    if kind == "drum" and not kw.get("cut"):
        n = int((len(z.x)) / ratio) - 40
        n = min(n, int(6 * SR))
        body = n
    else:
        body = int((dur + early) * SR)
        n = body + int(rel * 5 * SR)
    x = _resample(z.x, skip * SR * ratio, ratio, max(8, n), _TABLE)
    f = min(int(fade * SR), len(x))
    if f > 1:
        x[:f] *= (np.sin(np.linspace(0, math.pi / 2, f)) ** 2)[:, None]
    if body < len(x):
        t = np.arange(len(x) - body) / SR
        x[body:] *= np.exp(-t / rel * 1.6)[:, None]
        q = min(400, len(x))
        x[-q:] *= np.linspace(1, 0, q)[:, None]
    lv = db(-20 - tr.dyn * (1 - vel) - 20 * math.log10(z.rms))
    # 録音の強さの段が少ない楽器でも、弱い音は少し暗くする
    y = x * lv
    if vel < .55 and kind != "drum":
        y = ss.sosfilt(ss.butter(1, 2500 + 14000 * vel, "lowpass", fs=SR, output="sos"), y, axis=0).astype(np.float32)
    return y, -early


SYNTH = {}


def synth(f):
    SYNTH[f.__name__] = f
    return f


def render_track(song, tr, total, passes):
    """1つの楽器を、イントロ＋本体×passes の長さで鳴らす。"""
    N = int(total * SR)
    out = np.zeros((N, 2), dtype=np.float32)
    if tr.inst in SYNTH:
        fn, kind, zones = SYNTH[tr.inst], "synth", None
    elif tr.inst in bank.DRUMS:
        kind, zones = bank.drum(tr.inst)
    else:
        kind, zones = bank.pitched(tr.inst)
    I, B = song.intro, song.body
    spB = song.sec(I + B) - song.sec(I)
    spI = song.sec(I)
    key = zlib.crc32(repr((song.tempo, song.swing, song.seed, I, B, tr.name, tr.inst, sorted(tr.synth.items()), tr.hum, tr.dyn, tr.rel, tr.lead, tr.unison, tr.attack,
                           tr.detune, sorted(tr.notes, key=lambda q: (q[0], q[2])), VERSION)).encode())
    path = os.path.join(bank.CACHE, "stem", f"{song.name}-{tr.name}.npz")
    head = tail = None
    if os.path.exists(path):
        try:
            z = np.load(path)
            if int(z["key"]) == key:
                head, tail = z["head"], z["tail"]
        except Exception:
            pass
    if head is None:
        # イントロと本体を別々に1回だけ鳴らし、本体は必要な回数だけ並べる
        head = np.zeros((int((LEAD + spI + 8) * SR), 2), dtype=np.float32)
        tail = np.zeros((int((LEAD + spB + 8) * SR), 2), dtype=np.float32)
        for i, (b, d, p, v, kw) in enumerate(sorted(tr.notes, key=lambda q: (q[0], q[2]))):
            r = _rng(song.seed, tr.name, i)
            sw = 0.0
            if song.swing and abs((b * 4) % 2 - 1) < 1e-6:           # 16分の裏を少し遅らせる
                sw = song.swing * .25
            t0, t1 = song.sec(b + sw), song.sec(b + d)
            hum = float(np.clip(r.normal(0, tr.hum), -2.2 * tr.hum, 2.2 * tr.hum)) + kw.get("late", 0)
            vv = min(1, max(.02, v + float(r.normal(0, .02))))
            dst, t0 = (head, t0) if b < I - 1e-9 else (tail, t0 - spI)
            for u in range(tr.unison):
                ru = _rng(song.seed, tr.name, i, u)
                k = dict(kw)
                if tr.unison > 1:
                    k["cents"] = kw.get("cents", 0) + (u - (tr.unison - 1) / 2) * tr.detune
                    k["_other"] = u % 2 == 1
                if kind == "synth":
                    y, off = fn(p, max(.02, t1 - song.sec(b + sw)), vv, {**tr.synth, **k}, ru), 0.0
                    y = y * db(-20 - tr.dyn * (1 - vv))
                else:
                    y, off = _sample_note(tr, kind, zones, p, vv, max(.02, t1 - song.sec(b + sw)), k, ru)
                if tr.unison > 1:
                    y = _pan(y, (u / (tr.unison - 1) - .5) * 1.1, 1.0) / math.sqrt(tr.unison)
                    off += .011 * u + float(ru.uniform(0, .006))
                a = int(round((t0 + hum + off + LEAD) * SR))
                if a < 0:                              # 頭より前にはみ出した立ち上がりは、余白に収まる分だけ残す
                    y, a = y[-a:], 0
                m = min(len(y), len(dst) - a)
                if m > 0:
                    dst[a:a + m] += y[:m]
        os.makedirs(os.path.dirname(path), exist_ok=True)
        np.savez(path, key=key, head=head, tail=tail)
    m = min(N, len(head))
    out[:m] += head[:m]
    for k in range(passes):
        a = int(round(spI * SR)) + k * int(round(spB * SR))       # 周ごとのずれを1標本も出さない
        m = min(len(tail), N - a)
        if m > 0:
            out[a:a + m] += tail[:m]
    out = eq(out, tr.eq)
    if tr.drive:                                   # ひずみは、音量をそろえてからかける
        out = np.tanh(out * db(-14 - loudness(out) + tr.drive)) * .2
    if tr.comp:
        out = out * db(-18 - loudness(out))
        out = compress(out, **tr.comp)
    out *= db(tr.gain - loudness(out))              # gain は、鳴っている所の聞こえる音量（LUFS）で指定する
    if tr.auto:
        pts = sorted(tr.auto)
        xs, ys = [], []
        for b, g in pts:
            if b < I:
                xs.append(song.sec(b)), ys.append(g)
        for k in range(passes):
            for b, g in pts:
                if b >= I:
                    xs.append(song.sec(b) + k * spB), ys.append(g)
        t = np.arange(N) / SR - LEAD
        out *= db(np.interp(t, xs, ys)).astype(np.float32)[:, None]
    if tr.duck and song.pump:
        out *= (1 - tr.duck * (1 - pump_curve(song, N, passes, spB)))[:, None].astype(np.float32)
    return _pan(out, tr.pan, tr.width)


def pump_curve(song, N, passes, spB):
    g = np.ones(N, dtype=np.float32)
    T, depth = song.pump_shape
    n = int(T * SR)
    s = np.linspace(0, 1, n)
    shape = 1 - depth * (1 - s ** 1.6 * (3 - 2 * s) / 1.0).clip(0, 1)
    a0 = int(.004 * SR)
    shape = np.concatenate([np.linspace(1, 1 - depth, a0), shape])
    for b in song.pump:
        t0 = song.sec(b)
        for t in ([t0] if b < song.intro else [t0 + k * spB for k in range(passes)]):
            i = int((t + LEAD) * SR) - a0
            if 0 <= i < N:
                m = min(len(shape), N - i)
                g[i:i + m] = np.minimum(g[i:i + m], shape[:m])
    return g


VERSION = 3         # 音の作り方を変えたら増やす（保存した音を捨てる）
LEAD = .02          # ファイルの頭に取る余白（秒）。立ち上がりが早まった音を切らないため
JOIN = 4.0          # ループの折り返しを、本体の頭からこれだけ進んだ所に置く。最初の1回だけ違う余韻が消えてから折り返す


def _job(a):
    song, i, total, passes = a
    return render_track(song, song.tracks[i], total, passes)


def render(song, lufs=-14.0, solo=None, quiet=False, stems=None):
    import multiprocessing as mp
    spB = song.sec(song.intro + song.body) - song.sec(song.intro)
    spI = song.sec(song.intro)
    total = LEAD + spI + 2 * spB + JOIN + 1.5
    passes = 3
    ts = [i for i, t in enumerate(song.tracks) if t.notes and (not solo or t.name in solo)]
    N = int(total * SR)
    mix, sends, buses, levels = np.zeros((N, 2), np.float32), {}, {}, {}
    ctx = mp.get_context("fork")
    with ctx.Pool(4) as pool:
        for i, x in zip(ts, pool.imap(_job, [(song, i, total, passes) for i in ts])):
            t = song.tracks[i]
            levels[t.name] = 20 * math.log10(float(np.sqrt((x ** 2).mean())) + 1e-9)
            if stems is not None:
                stems[t.name] = x
            for r, g in t.sends.items():
                sends[r] = sends.get(r, 0) + x * db(g)
            buses[t.bus] = buses.get(t.bus, 0) + x
    for name, x in buses.items():
        c = song.buses.get(name, {})
        x = eq(x, c.get("eq"))
        if c.get("drive"):
            x = np.tanh(x * db(c["drive"])) * db(-c["drive"] * .8)
        if c.get("comp"):
            x = compress(x, **c["comp"])
        mix += x * db(c.get("gain", 0))
    for r, x in sends.items():
        w = reverb(eq(x, [("hp", 180)]), r)
        d = song.buses.get("fx_" + r, {})
        if d.get("duck") and song.pump:
            w = w * (1 - d["duck"] * (1 - pump_curve(song, N, passes, spB)))[:, None]
        mix += eq(w, d.get("eq")) * db(d.get("gain", 0))
    mix = eq(mix, [("hp", 28)] + (song.buses.get("master", {}).get("eq") or []))
    m = song.buses.get("master", {})
    ref = mix[int((LEAD + spI + spB) * SR):int((LEAD + spI + 2 * spB) * SR)]
    mix *= db(-18 - loudness(ref))
    a0, b0 = int((LEAD + spI + spB) * SR), int((LEAD + spI + 2 * spB) * SR)
    mix = compress(mix, **{"thr": -14, "ratio": 1.8, "attack": .025, "release": .22, **m.get("comp", {})})
    if m.get("drive"):
        mix = np.tanh(mix * db(m["drive"])) * db(-m["drive"])
    mid, side = mix.mean(1), (mix[:, 0] - mix[:, 1]) / 2          # 低い音は中央へ。広がりは狙いの幅に収める
    side = ss.sosfilt(ss.butter(2, 160, "highpass", fs=SR, output="sos"), side)
    want = db(m.get("side", -7.0)) * np.sqrt((mid[a0:b0] ** 2).mean()) / max(1e-9, np.sqrt((side[a0:b0] ** 2).mean()))
    side *= min(1.25, want)
    mix = np.stack([mid + side, mid - side], 1).astype(np.float32)
    a, b = int((LEAD + spI + spB) * SR), int((LEAD + spI + 2 * spB) * SR)
    for _ in range(3):                                  # 上限をかけたあとの音量を狙いに合わせる
        g = lufs - loudness(mix[a:b])
        y, red, busy = limit(mix * db(g))
        mix *= db(g + (lufs - loudness(y[a:b])))
    y, red, busy = limit(mix)
    # 切り出し：頭（イントロ）＋本体＋JOIN。JOIN の所で、2周目の同じ場所から1周目へ折り返す
    L = int(round(spB * SR))
    s = int((LEAD + spI + JOIN) * SR)
    e = s + L
    f = int(.4 * SR)
    w = np.linspace(0, 1, f)[:, None]
    diff = float(np.abs(y[e - f:e] - y[s - f:s]).max())
    y[e - f:e] = y[e - f:e] * (1 - w) + y[s - f:s] * w      # 折り返しの直前を、折り返し先の直前の音へ寄せる
    out = np.concatenate([y[:e], y[s:s + int(.3 * SR)]])
    info = dict(start=s / SR, end=e / SR, loop=L / SR, intro=spI, limiter=round(red, 2), busy=round(busy, 4), joinDiff=round(diff, 5),
                lufs=round(loudness(y[a:b]), 2), levels={k: round(v, 1) for k, v in levels.items()})
    return out, info


_K = np.array([[1.53512485958697, -2.69169618940638, 1.19839281085285, 1.0, -1.69065929318241, 0.73248077421585],
               [1.0, -2.0, 1.0, 1.0, -1.99004745483398, 0.99007225036621]])


def loudness(x):
    y = ss.sosfilt(_K, x, axis=0)
    n, h = int(.4 * SR), int(.1 * SR)
    c = np.concatenate([[0], np.cumsum((y ** 2).sum(1))])
    p = (c[n::h] - c[:-n:h][:len(c[n::h])]) / n
    lv = -.691 + 10 * np.log10(p + 1e-12)
    g = p[lv > -70]
    if not len(g):
        return -99.0
    t = -.691 + 10 * np.log10(g.mean()) - 10
    return float(-.691 + 10 * np.log10(g[-.691 + 10 * np.log10(g) > t].mean()))


def export(song, key, out_dir=OUT, **k):
    import soundfile as sf
    os.makedirs(out_dir, exist_ok=True)
    y, info = render(song, **k)
    wav = os.path.join(out_dir, key + ".wav")
    sf.write(wav, y, SR, subtype="PCM_16")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart",
                    os.path.join(out_dir, key + ".m4a")], check=True)
    path = os.path.join(out_dir, "loops.json")
    d = json.load(open(path)) if os.path.exists(path) else {}
    d[key] = [round(info["start"], 6), round(info["end"], 6)]
    json.dump(d, open(path, "w"), indent=1)
    print(key, {a: b for a, b in info.items() if a != "levels"}, file=sys.stderr)
    return info
