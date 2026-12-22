"""合成の音。engine.SYNTH に登録される。どれも (音程, 長さ秒, 強さ, 設定, 乱数) → 左右の波形。"""
import math

import numpy as np
import scipy.signal as ss
from numba import njit

from engine import SR, hz, synth


@njit(cache=True, fastmath=True)
def _saw(freq, phase):
    """折り返し雑音をおさえた鋸波。freq は1標本ごとの周波数。"""
    n = len(freq)
    out = np.empty(n, dtype=np.float32)
    p = phase
    for i in range(n):
        dt = freq[i] / 44100.0
        v = 2 * p - 1
        if p < dt:
            t = p / dt
            v -= t + t - t * t - 1
        elif p > 1 - dt:
            t = (p - 1) / dt
            v -= t * t + t + t + 1
        out[i] = v
        p += dt
        if p >= 1:
            p -= 1
    return out


@njit(cache=True, fastmath=True)
def _svf(x, cut, q):
    """時間で開閉する低域通過フィルター（12dB/oct を2段）"""
    n = len(x)
    out = np.empty(n, dtype=np.float32)
    a1 = a2 = b1 = b2 = 0.0
    for i in range(n):
        g = math.tan(math.pi * min(cut[i], 19000.0) / 44100.0)
        k = 1.0 / q
        d = 1.0 / (1.0 + g * (g + k))
        v3 = x[i] - a2
        v1 = d * (a1 + g * v3)
        v2 = a2 + g * v1
        a1, a2 = 2 * v1 - a1, 2 * v2 - a2
        d2 = 1.0 / (1.0 + g * (g + 1.3))
        w3 = v2 - b2
        w1 = d2 * (b1 + g * w3)
        w2 = b2 + g * w1
        b1, b2 = 2 * w1 - b1, 2 * w2 - b2
        out[i] = w2
    return out


def _env(n, dur, a, d, s, r):
    t = np.arange(n) / SR
    e = np.where(t < a, t / max(a, 1e-4), s + (1 - s) * np.exp(-(t - a) / max(d, 1e-4)))
    k = min(n - 1, int(dur * SR))
    if k > 0:
        e[k:] = e[k - 1] * np.exp(-(t[k:] - t[k]) / r)
    m = min(300, n)
    e[-m:] *= np.linspace(1, 0, m)
    return e.astype(np.float32)


def _pitch(n, p, kw):
    """音程の動き：bend=(ずれ半音, 戻る秒), to=(行き先半音, 始まり秒, かかる秒), vib=(幅半音, 速さ, 始まり秒)"""
    t = np.arange(n) / SR
    m = np.full(n, float(p))
    if kw.get("bend"):
        s, d = kw["bend"]
        m += s * np.exp(-t / d * 3)
    if kw.get("to"):
        s, a, d = kw["to"]
        m += s * np.clip((t - a) / d, 0, 1) ** 1.5
    if kw.get("vib"):
        w, f, a = kw["vib"]
        m += w * np.sin(2 * np.pi * f * t) * np.clip((t - a) / .15, 0, 1)
    return 440 * 2 ** ((m - 69) / 12)


@synth
def supersaw(p, dur, v, kw, r):
    rel = kw.get("release", .09)
    n = int((dur + rel * 5) * SR)
    f = _pitch(n, p, kw)
    det = np.array([-1, -.62, -.27, 0, .23, .6, 1]) * kw.get("spread", .16)
    L, R = np.zeros(n, np.float32), np.zeros(n, np.float32)
    for i, d in enumerate(det):
        w = _saw(f * 2 ** (d / 12), float(r.random()))
        pan = (.5 + .5 * d / kw.get("spread", .16) * (1 if i % 2 else -1) * .9)
        g = 1.0 if i == 3 else .72
        L += w * g * math.cos(pan * math.pi / 2)
        R += w * g * math.sin(pan * math.pi / 2)
    t = np.arange(n) / SR
    base, amt, dec = kw.get("cut", 1800), kw.get("env", 5200), kw.get("dec", .22)
    c = base + amt * (.4 + .6 * v) * np.exp(-t / dec)
    if kw.get("lfo"):                       # 和音がうねる効果（周期秒, 深さ）
        per, dep = kw["lfo"]
        c = c * (1 - dep * (.5 + .5 * np.cos(2 * np.pi * t / per)))
    c = np.maximum(c, 120.0)
    e = _env(n, dur, kw.get("a", .004), kw.get("d", .5), kw.get("s", .75), rel)
    if kw.get("lfo"):
        e = e * (1 - kw["lfo"][1] * .75 * (.5 + .5 * np.cos(2 * np.pi * t / kw["lfo"][0]))).astype(np.float32)
    y = np.stack([_svf(L, c, .9), _svf(R, c, .9)], 1) * e[:, None]
    return y * .62


VOWEL = {   # 口の形（第1〜4フォルマントの周波数と強さ）。高めの声
    "a": ((900, 1.0), (1500, .62), (3000, .35), (4200, .22)),
    "o": ((560, 1.0), (980, .55), (2900, .20), (4000, .12)),
    "u": ((400, 1.0), (900, .30), (2700, .16), (3900, .10)),
    "e": ((620, 1.0), (2250, .60), (3050, .42), (4300, .20)),
    "i": ((360, 1.0), (2800, .52), (3500, .42), (4500, .22)),
}


@synth
def voice(p, dur, v, kw, r):
    """合成の声の切れはし。kw: vow='ya' のように口の形を並べる。歌詞は持たない。"""
    rel = kw.get("release", .05)
    n = int((dur + rel * 5) * SR)
    k = dict(kw)
    k.setdefault("bend", (-1.6, .07))
    k.setdefault("vib", (.22, 6.0, .16))
    f = _pitch(n, p, k)
    out = np.zeros((n, 2), np.float32)
    vow = kw.get("vow", "a").replace("y", "i")
    t = np.arange(n) / SR
    morph = np.clip(t / max(.05, kw.get("morph", .11)), 0, 1) * (len(vow) - 1)
    for ch, det in enumerate((-.045, .05)):
        src = _saw(f * 2 ** (det / 12), float(r.random()))
        src = np.diff(src, prepend=src[:1]) * .5 + src * .35           # 声帯の音に近い、上が少し強い波
        nz = r.standard_normal(n).astype(np.float32) * (.05 + .10 * np.exp(-t / .03)).astype(np.float32)
        x = src + nz * .5
        y = np.zeros(n)
        for j in range(4):
            parts = []
            for q in vow:
                fr, g = VOWEL[q][j]
                fr = max(fr * 1.08, float(hz(p)) * 1.02 if j == 0 else 0)      # 高い音では最初の共鳴を音程まで上げる（歌うときの口）
                bw = 90 + fr * .07
                b, a = ss.iirpeak(fr, fr / bw, fs=SR)
                parts.append(ss.lfilter(b, a, x) * g)
            if len(parts) == 1:
                y += parts[0]
            else:
                P = np.array(parts)
                lo = np.minimum(morph.astype(int), len(parts) - 2)
                fr_ = morph - lo
                y += P[lo, np.arange(n)] * (1 - fr_) + P[lo + 1, np.arange(n)] * fr_
        out[:, ch] = y
    e = _env(n, dur, kw.get("a", .012), .35, .72, rel)
    out *= e[:, None]
    return out * 1.9


@synth
def bell(p, dur, v, kw, r):
    """FM の鈴。きらきらした音。"""
    n = int(kw.get("len", 1.6) * SR)
    t = np.arange(n) / SR
    f = hz(p)
    ra, ix = kw.get("ratio", 3.5), kw.get("index", 2.2) * (.4 + .8 * v)
    out = []
    for d in (-.03, .03):
        fd = f * 2 ** (d / 12)
        m = np.sin(2 * np.pi * fd * ra * t) * ix * np.exp(-t / .25)
        c = np.sin(2 * np.pi * fd * t + m) * np.exp(-t / kw.get("decay", .45))
        c += .35 * np.sin(2 * np.pi * fd * 2.0 * t + .5 * m) * np.exp(-t / .2)
        out.append(c)
    y = np.stack(out, 1).astype(np.float32)
    y[:60] *= np.linspace(0, 1, 60)[:, None]
    y[-800:] *= np.linspace(1, 0, 800)[:, None]
    return y * .45


@synth
def chip(p, dur, v, kw, r):
    """矩形波（昔のゲーム機の音）。arp=半音の並びを高速で回す。"""
    n = int((dur + .06) * SR)
    f = _pitch(n, p, kw)
    if kw.get("arp"):
        a = np.array(kw["arp"])
        i = (np.arange(n) / SR / kw.get("rate", .02)).astype(int) % len(a)
        f = f * 2 ** (a[i] / 12)
    w = kw.get("duty", .25)
    ph = float(r.random())
    s1, s2 = _saw(f, ph), _saw(f, (ph + w) % 1)
    y = (s1 - s2) * _env(n, dur, .002, kw.get("d", .18), kw.get("s", .45), .015)
    y = np.repeat(y[:, None], 2, 1)
    return y * .38


@synth
def sub(p, dur, v, kw, r):
    """808 風の低音。頭で少し上から落ち、軽くひずませて小さなスピーカーでも聞こえるようにする。"""
    n = int((dur + .12) * SR)
    k = {"bend": (7, .05), **kw}
    f = _pitch(n, p, k)
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = np.sin(ph) + .16 * np.sin(2 * ph) + .07 * np.sin(3 * ph)
    y = np.tanh(y * kw.get("drive", 1.7)) * _env(n, dur, .004, kw.get("d", 1.2), kw.get("s", .6), .035)
    y = np.repeat(y[:, None], 2, 1).astype(np.float32)
    return y * .8


@synth
def reese(p, dur, v, kw, r):
    n = int((dur + .1) * SR)
    f = _pitch(n, p, kw)
    x = _saw(f * 2 ** (-.09 / 12), 0.) + _saw(f * 2 ** (.09 / 12), .4)
    t = np.arange(n) / SR
    c = kw.get("cut", 500) + kw.get("env", 900) * np.exp(-t / .12)
    y = _svf(x, c, 1.1) * _env(n, dur, .004, .4, .8, .03)
    return np.repeat(y[:, None], 2, 1) * .5


def _noise(n, r, lo, hi, order=2):
    x = r.standard_normal((n, 2))
    return ss.sosfilt(ss.butter(order, [lo, hi], "bandpass", fs=SR, output="sos"), x, axis=0).astype(np.float32)


@synth
def kick(p, dur, v, kw, r):
    n = int(.34 * SR)
    t = np.arange(n) / SR
    f = kw.get("low", 50) + 190 * np.exp(-t / .012) + 60 * np.exp(-t / .05)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / kw.get("decay", .12))
    y = np.tanh(2.2 * y)
    y[:260] += _noise(260, r, 1500, 9000)[:, 0] * np.exp(-np.arange(260) / 60) * .5
    y[-600:] *= np.linspace(1, 0, 600)
    return np.repeat(y[:, None], 2, 1).astype(np.float32) * .95


@synth
def snare(p, dur, v, kw, r):
    n = int(.42 * SR)
    t = np.arange(n) / SR
    body = np.sin(2 * np.pi * np.cumsum(185 + 130 * np.exp(-t / .014)) / SR) * np.exp(-t / .07)
    nz = _noise(n, r, 1600, 12500, 1) * np.exp(-t / kw.get("decay", .11))[:, None]
    y = np.tanh(body[:, None] * 1.1 + nz * 1.0)
    y[-600:] *= np.linspace(1, 0, 600)[:, None]
    return y.astype(np.float32) * .8


@synth
def clap(p, dur, v, kw, r):
    n = int(.4 * SR)
    e = np.zeros(n)
    t = np.arange(n) / SR
    for d, g in ((0, .7), (.011, .8), (.021, .75), (.032, 1.0)):
        i = int(d * SR)
        e[i:] += g * np.exp(-(t[:n - i]) / (.006 if d < .03 else .085))
    y = _noise(n, r, 900, 7500, 2) * e[:, None]
    return y.astype(np.float32) * 1.3


@synth
def snap(p, dur, v, kw, r):
    n = int(.16 * SR)
    t = np.arange(n) / SR
    y = _noise(n, r, 1700, 4200, 2) * np.exp(-t / .012)[:, None] * 2.4
    y += (np.sin(2 * np.pi * 2350 * t) * np.exp(-t / .009) * .6)[:, None]
    return y.astype(np.float32)


@synth
def hihat(p, dur, v, kw, r):
    d = kw.get("decay", .03)
    n = int(min(.6, d * 7) * SR)
    t = np.arange(n) / SR
    m = sum(np.sign(np.sin(2 * np.pi * f * t + r.random() * 6)) for f in (3170, 4210, 5390, 6830, 8120)) / 5
    y = ss.sosfilt(ss.butter(3, 7200, "highpass", fs=SR, output="sos"), m[:, None] * .7 + r.standard_normal((n, 2)) * .5, axis=0)
    y *= np.exp(-t / d)[:, None]
    return y.astype(np.float32) * .8


@synth
def riser(p, dur, v, kw, r):
    """長さいっぱいに持ち上がる風の音"""
    n = int(dur * SR)
    t = np.linspace(0, 1, n)
    x = r.standard_normal((n, 2))
    c = 300 * (kw.get("top", 9000) / 300) ** (t if not kw.get("down") else 1 - t)
    y = np.stack([_svf(x[:, i].astype(np.float32), c, 2.2) for i in (0, 1)], 1)
    e = t ** 2.2 if not kw.get("down") else (1 - t) ** 1.6
    y *= e[:, None]
    y[-300:] *= np.linspace(1, 0, 300)[:, None]
    return y.astype(np.float32) * .9


@synth
def drop(p, dur, v, kw, r):
    """インクの滴。上がる短い正弦波。"""
    n = int(.13 * SR)
    t = np.arange(n) / SR
    f = hz(p) * (1 + 1.1 * (t / .13) ** 1.6)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .035) * np.clip(t / .002, 0, 1)
    return np.repeat(y[:, None], 2, 1).astype(np.float32)


@synth
def boom(p, dur, v, kw, r):
    """場面の頭の低い一撃"""
    n = int(2.2 * SR)
    t = np.arange(n) / SR
    y = np.sin(2 * np.pi * np.cumsum(34 + 70 * np.exp(-t / .06)) / SR) * np.exp(-t / .6)
    z = _noise(n, r, 60, 1400, 1) * np.exp(-t / .3)[:, None] * .35
    y = np.tanh(1.6 * (y[:, None] + z))
    y[-2000:] *= np.linspace(1, 0, 2000)[:, None]
    return y.astype(np.float32) * .8


@synth
def solo(p, dur, v, kw, r):
    """旋律用の電子音。2本の鋸波と矩形波、あとから付くビブラート。"""
    rel = kw.get("release", .07)
    n = int((dur + rel * 5) * SR)
    k = dict(kw)
    k.setdefault("vib", (.28, 5.6, .18))
    k.setdefault("bend", (-.6, .05))
    f = _pitch(n, p, k)
    t = np.arange(n) / SR
    c = kw.get("cut", 3200) + kw.get("env", 3500) * np.exp(-t / .18)
    ph = float(r.random())
    pu = (_saw(f, ph) - _saw(f, (ph + .5) % 1)) * .5
    L = _svf(_saw(f * 2 ** (-.07 / 12), .1) * .8 + pu * .7, c, 1.2)
    R = _svf(_saw(f * 2 ** (.07 / 12), .6) * .8 + pu * .7, c, 1.2)
    return np.stack([L, R], 1) * _env(n, dur, .006, .5, .8, rel)[:, None] * .5
