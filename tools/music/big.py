"""大物「オーシミ」と向き合う曲。ニ短調、125 BPM。拍子が途中で欠けたり余ったりする。

依頼者が採用した主題（3+3+2 で跳ねるホルン）はそのまま。録音の金管と弦で編曲し直し、
最後に、大物の言葉が少しずつ姿を見せる広い場面（Rise）を足した。
  Intro 2   最初の1回だけ。総奏の一撃とティンパニのロール。
  A    8    ホルンとトロンボーンの主題。低い弦の刻み、アコーディオンの裏打ち。
  B    8    インクの滴の会話。ピチカート（左）と鉄琴（右）。最後の小節は 7/8 で前へつんのめる。
  C    8    半音上（変ホ短調）で主題。トランペットと高い弦が重なる。
  Rise 8    変ト長調。郵便局の動機（4度上がって一歩ずつ）を、弦とホルンが大きく歌う。
  Tail 2    変ホ長調の一瞬の明るさから A7 の一撃。9/8 の沈黙で息をのんで、頭へ。
"""
import sys

import synths  # noqa: F401
from engine import Song, chords, export, lead, line, near

BARS = [4] * 2 + [4] * 8 + [4] * 7 + [3.5] + [4] * 8 + [4] * 8 + [4, 4.5]
AT = [sum(BARS[:i]) for i in range(len(BARS) + 1)]
SECTIONS = [("Intro", 0, AT[2]), ("A", AT[2], AT[10]), ("B", AT[10], AT[18]), ("C", AT[18], AT[26]), ("Rise", AT[26], AT[34]), ("Tail", AT[34], AT[36])]
PROG = ("Dm Dm Dm Dm Bb A Dm Gm/Bb Eb/G A7 "
        "Gm Dm/F C A7 Gm Dm/F Bb Bb7 "
        "Ebm Ebm Cb Bb Ebm Abm/Cb Fb/Ab Bb7 "
        "Gb Db/F Ebm Cbmaj7 Gb/Bb Abm7 Fm7b5 Bb7 "
        "Eb A7")
THEME = """D4>:1.5 A4>:1.5 F4:1 | F4.:.5 E4.:.5 F4.:.5 A4.:.5 D5>:2 | D5>:1.5 C5>:1.5 Bb4:1 | C#5>:1.5 A4>:1.5 E4:1
 | D5>:1.5 F5>:1.5 E5:1 | D5.:.5 C5.:.5 Bb4.:.5 A4.:.5 G4>:2 | Eb5>:1.5 D5:.5 Eb5:1 Bb4:1 | C#5>:1.5 D5:.5 E5:1 C#5:1"""
RISE = """Db5:1 Gb5(:1.5 Ab5(:.5 Bb5(:1 | Ab5:1.5 F5(:.5 Db5(:2 | Eb5:1 Gb5(:1.5 Ab5(:.5 Bb5(:1 | Gb5:1.5 Ab5(:.5 Bb5(:1 Cb6(:1
 | Db6:2 Bb5(:1 Gb5(:1 | Cb6:1.5 Bb5(:.5 Ab5(:1 Eb5(:1 | Ab5:1 Cb6(:1 Eb6(:1.5 Cb6(:.5 | D6:2 Bb5(:1 Ab5(:1"""
B_PIZZ = """G4:.5 Bb4:.5 D5:.5 r:2.5 | F4:.5 A4:.5 D5:.5 r:2.5 | E4:.5 G4:.5 C5:.5 r:2.5 | r:.5 E4:.5 r:.5 A4:.5 r:.5 C#5:.5 r:.5 E5:.5
 | r:2 G4:.5 Bb4:.5 D5:.5 r:.5 | r:2 F4:.5 A4:.5 D5:.5 r:.5 | Bb4:.5 D5:.5 F5:.5 r:2.5"""
B_GLOCK = """r:2 D7:.5 Bb6:.5 G6:.5 r:.5 | r:2 D7:.5 A6:.5 F6:.5 r:.5 | r:2 C7:.5 G6:.5 E6:.5 r:.5 | r:.5 E6:.5 r:.5 A6:.5 r:.5 C#7:.5 r:.5 E7:.5
 | D7:.5 Bb6:.5 G6:.5 r:2.5 | D7:.5 A6:.5 F6:.5 r:2.5 | r:2 F6:.5 D6:.5 Bb5:.5 r:.5"""


def build():
    s = Song("big", 125, intro=8, body=AT[36] - 8, seed=24)
    T = s.track
    hrn = T("horn", gain=-19, dyn=18, pan=-.25, sends={"hall": -9}, eq=[("pk", 900, 1.5, .8), ("hs", 5000, 2)], hum=.007)
    hst = T("horn_stac", gain=-24, dyn=18, pan=-.25, sends={"hall": -9}, hum=.006)
    tbn = T("trombone", gain=-23, dyn=18, pan=.22, sends={"hall": -10}, eq=[("hs", 4000, 1.5)], hum=.008)
    tbs = T("trombone_stac", gain=-22, dyn=18, pan=.22, sends={"hall": -10}, hum=.006)
    tpt = T("trumpet", gain=-22.5, dyn=18, pan=.08, sends={"hall": -9}, eq=[("hp", 180), ("pk", 3000, -1.5, .8)], hum=.007)
    tps = T("trumpet_stac", gain=-25, dyn=18, pan=.08, sends={"hall": -9}, eq=[("hp", 180)], hum=.006)
    tub = T("tuba", gain=-23, dyn=18, pan=.12, sends={"hall": -13}, hum=.008)
    csp = T("cellos_spic", gain=-20.5, dyn=20, pan=.3, sends={"stage": -11, "hall": -15}, eq=[("pk", 1500, 2, .8)], hum=.005)
    vsp = T("violas_spic", gain=-26, dyn=20, pan=-.1, sends={"stage": -11, "hall": -15}, hum=.005)
    vns = T("violins_spic", gain=-27.5, dyn=20, pan=-.4, sends={"stage": -11, "hall": -13}, eq=[("hp", 200)], hum=.005)
    bsp = T("bass_spic", gain=-22, dyn=18, pan=.2, sends={"stage": -13}, hum=.005)
    vln = T("violins", gain=-20.5, dyn=16, pan=-.35, unison=2, sends={"hall": -9}, eq=[("hp", 180), ("pk", 2800, -2, .9)], hum=.01)
    trm = T("violins_trem", gain=-26, dyn=16, pan=-.3, sends={"hall": -9}, eq=[("hp", 200)], hum=.01)
    vtr = T("violas_trem", gain=-28, dyn=16, pan=.2, sends={"hall": -10}, hum=.01)
    pad = T("pad_up", "strings_warm", gain=-28, dyn=14, width=1.3, sends={"hall": -9}, eq=[("hp", 150)], hum=.01, rel=.35)
    acc = T("accordion", gain=-26, dyn=16, pan=.42, width=.7, sends={"stage": -11}, eq=[("hp", 220), ("pk", 2600, -2, .8)], hum=.005)
    clr = T("clarinet_stac", gain=-27, dyn=16, pan=.3, sends={"stage": -11}, hum=.005)
    piz = T("violins_pizz", gain=-22, dyn=16, pan=-.5, sends={"stage": -9, "hall": -14}, hum=.004)
    pzl = T("cellos_pizz", gain=-24, dyn=18, pan=.35, sends={"stage": -11}, hum=.005)
    glk = T("glock", gain=-25.5, dyn=14, pan=.5, sends={"hall": -8}, eq=[("hp", 500)], hum=.003)
    ink = T("inkdrop", "drop", gain=-27, dyn=14, pan=.1, sends={"cave": -6}, hum=0)
    hrp = T("harp", gain=-25, dyn=18, pan=.45, sends={"hall": -8}, eq=[("hp", 110), ("hs", 5000, 2)], hum=.005)
    org = T("organ_soft", gain=-31, dyn=12, sends={"hall": -9}, eq=[("hp", 90)], hum=.0)
    cho = T("choir", gain=-29, dyn=14, width=1.3, sends={"hall": -7}, eq=[("hp", 200)], hum=.015)
    tim = T("timpani", gain=-23, dyn=22, pan=-.05, sends={"hall": -11}, hum=.004)
    gc = T("gran_cassa", gain=-23.5, dyn=20, sends={"hall": -12}, hum=.004)
    kk = T("kick_orch", gain=-28, dyn=18, sends={"stage": -14}, hum=.003)
    sn = T("snare", gain=-28, dyn=22, pan=.05, sends={"stage": -12, "hall": -15}, hum=.004)
    tlo = T("tom_lo", gain=-31, dyn=20, pan=.3, sends={"stage": -11}, hum=.004)
    thi = T("tom_hi", gain=-32, dyn=20, pan=-.3, sends={"stage": -11}, hum=.004)
    wd = T("wood", gain=-31, dyn=18, pan=.2, sends={"stage": -9}, hum=.003)
    cr = T("crash", gain=-27, dyn=16, pan=-.2, sends={"hall": -11}, eq=[("hp", 300)], hum=0)
    swl = T("cym_swell_2", gain=-28, dyn=16, pan=.2, sends={"hall": -11}, hum=0)
    tam = T("tamb", gain=-34, dyn=16, pan=-.4, sends={"stage": -12}, eq=[("hp", 1500)], hum=.004)
    bom = T("boom", gain=-26, dyn=10, sends={"hall": -14}, hum=0)
    s.buses = {"master": dict(comp=dict(thr=-13, ratio=1.9, attack=.02, release=.16), eq=[("hp", 34), ("ls", 80, -3), ("pk", 330, -1.5, .7), ("hs", 6500, 2.5)], drive=.8)}

    prog = chords(PROG, BARS)
    ch = [c for t, d, c in prog]
    mel = []

    def theme(b0, sh, full):
        ns = line(THEME, AT[b0], sh)
        hrn.play(ns, vel=.82, legato=.94)
        tbn.play([(b, d, p - 12, dv, fl) for b, d, p, dv, fl in ns], vel=.8, legato=.92)
        hst.play([n for n in ns if n[1] <= 1.5], vel=.7, legato=.5)                 # 出だしの輪郭
        if full:
            tpt.play(ns, vel=.8, legato=.94)
            vln.play([(b, d, p + 12, dv, fl) for b, d, p, dv, fl in ns], vel=.82, legato=.98)
        return [(b, d, p) for b, d, p, *_ in ns]
    mel += theme(2, 0, False)
    mel += theme(18, 1, True)
    r = line(RISE, AT[26])
    mel += vln.play(r, vel=.85, legato=1.03)
    hrn.play([(b, d, p - 12, dv, fl) for b, d, p, dv, fl in r], vel=.86, legato=1.02)
    tpt.play([n for n in r if n[0] >= AT[30]], vel=.70, legato=1.0)
    tl = line("G4>:1.5 Bb4>:1.5 Eb5>:1 | C#5>:1", AT[34])
    for t, o in ((hrn, 0), (tpt, 0), (tbn, -12), (vln, 12)):
        t.play([(b, d, p + o, dv, fl) for b, d, p, dv, fl in tl], vel=.9, legato=.95)
    pz = line(B_PIZZ, AT[10])
    piz.play(pz, vel=.8), clr.play(pz, vel=.55, legato=.6)
    gl = line(B_GLOCK, AT[10])
    glk.play(gl, vel=.75)
    ink.play([(b, d, p - 12, dv, fl) for b, d, p, dv, fl in gl], vel=.7)
    vln.play(line("r:4 | r:4 | r:4 | r:4 | G5:2 A5(:1 Bb5(:1 | A5:2 F5(:2 | D5:1 F5(:1 Bb5(:2", AT[10]), vel=.45)

    def strong(t0, t1):
        return {p % 12 for b, d, p in mel if b < t1 - 1e-6 and b + d > t0 + 1e-6}
    sec = lambda t: next(n for n, a, b in SECTIONS if a <= t < b)
    v3 = v4 = None
    for i, (t, d, c) in enumerate(prog):
        k = sec(t)
        r0 = near(c.bass, 38, 33, 45)
        # ------------ 低い弦の刻み（3+3+2）
        if k in ("A", "C") or i in (1, 34):
            dy = .75 if i == 1 else 1
            b2 = near(c.bass, 43, 38, 50)
            x = near(c.root, b2 + 6, b2 + 3, b2 + 9) if c.bass != c.root else b2 + 7
            for j, p in enumerate((b2, b2, b2 + 12, b2, b2, b2 + 12, x, b2 + 12)):
                a = (.95 if j in (0, 3, 6) else .62) * dy
                csp.n(t + j * .5, .4, p, a)
                if k == "C":
                    vsp.n(t + j * .5, .4, p + 12, a * .9)
                    for h in (0, .25):
                        vns.n(t + j * .5 + h, .2, near(c.pcs[[0, 1, 2][j % 3]], 76, 68, 86), (.66 if h == 0 and j in (0, 3, 6) else .42))
                if j in (0, 3, 6):
                    bsp.n(t + j * .5, .5, near(c.bass, 38, 33, 45), .85 * dy)
        # ------------ 裏打ち
        if k == "A":
            v3 = lead(c, v3, 3, 57, 74, avoid=strong(t, t + d))
            for j in (2, 5, 7):
                for p in v3:
                    acc.n(t + j * .5, .34, p, .82 if j == 5 else .7), clr.n(t + j * .5, .3, p, .5)
        if k == "C":
            v3 = lead(c, v3, 3, 60, 77, avoid=strong(t, t + d))
            for j in (0, 3, 6):
                for p in v3:
                    tps.n(t + j * .5, .3, p, .62)
            for p in lead(c, None, 3, 50, 65):
                tbs.n(t, .4, p, .7), tbs.n(t + 1.5, .4, p, .62)
        # ------------ 伸ばす和音
        if k in ("B", "C", "Rise", "Tail", "Intro") and i not in (17, 35):
            v4 = lead(c, v4, 4, 57, 79, avoid=strong(t, t + d))
            for p in v4:
                (trm if p >= 62 else vtr).n(t, d + .03, p, {"B": .4, "C": .66, "Rise": .5, "Tail": .85, "Intro": .5 + .3 * i}[k])
                if k in ("B", "Rise"):
                    pad.n(t, d + .05, p, .5 if k == "B" else .72)
        if k == "B" and i != 17:
            for p in lead(c, None, 3, 55, 70):
                acc.n(t, d - .1, p, .42)
            pzl.n(t, 1, r0 + 12, .62), pzl.n(t + 2, 1, near(c.fifth, r0 + 14, 40, 58), .5)
            tub.n(t, 1.8, r0, .42)
        if k == "Rise":
            ts = c.tones(near(c.bass, 49, 44, 55), 92)
            for j in range(16):
                hrp.n(t + j * .25, 1, ts[min([0, 1, 2, 3, 4, 5, 6, 7, 8, 7, 6, 5, 4, 3, 2, 1][j], len(ts) - 1)], .5 + (.12 if j % 4 == 0 else 0))
            for p in lead(c, None, 4, 55, 76):
                cho.n(t, d + .1, p, .62 + .02 * (i - 26))
            for p in lead(c, None, 3, 48, 65):
                tbn.n(t, d - .1, p, .58)
            org.n(t, d, r0, .7), org.n(t, d, r0 + 12, .6)
            for j in range(8):
                csp.n(t + j * .5, .4, r0 + (12 if j % 2 else 0), .72 if j % 4 == 0 else .52)
        # ------------ 低音
        if k in ("A", "C", "Rise", "Tail") and i not in (35,):
            for o, ln, v in ((0, 1.4, .85), (1.5, 1.4, .72), (3, .9, .78)):
                tub.n(t + o, ln, r0, v)
        if k == "Rise":
            bsp.n(t, .6, r0, .8), bsp.n(t + 1.5, .6, r0, .7), bsp.n(t + 3, .6, r0, .74)

    # ------------ 総奏の一撃：頭、7/8 の小節、最後の A7
    def hit(t, c, v, d=.6):
        for p in lead(c, None, 4, 50, 72):
            tbs.n(t, d, p, v), hst.n(t, d, p + (12 if p < 56 else 0), v)
        for p in lead(c, None, 3, 65, 82):
            tps.n(t, d, p, v * .95), vns.n(t, d, p, v), trm.n(t, d, p, v * .8)
        b2 = near(c.bass, 38, 33, 45)
        csp.n(t, .5, b2 + 12, v), bsp.n(t, .5, b2, v), tub.n(t, d, b2, v)
        gc.n(t, 1, 60, v), acc.n(t, .4, near(c.root, 65, 60, 72), v * .8)
    hit(0, ch[0], 1, 1.2)
    bom.n(0, 1, 60, .9), cr.n(0, 2, 60, .8), tim.n(0, 1, 38, 1)
    for o, v in ((0, 1), (1.5, .85), (2.5, .92)):
        hit(AT[17] + o, ch[17], v), tim.n(AT[17] + o, .5, 46, v)
    cr.n(AT[17], 1.5, 60, .7)
    hit(AT[35], ch[35], 1, 1.0), tim.n(AT[35], 1.2, 45, 1), bom.n(AT[35], 1, 60, 1)

    # ------------ ティンパニ
    for i in range(28):                                         # 最初のロール
        tim.n(1 + i * .25, .25, 38 if i < 24 else 45, .28 + .6 * i / 28)
    for i in range(16):
        tim.n(AT[34] + i * .25, .25, 39, .5 + .025 * i)
    for i in range(2, 34):
        t, k, c = AT[i], sec(AT[i]), ch[i]
        lo, hi = (38, 45) if i < 18 else (39, 46) if i < 26 else (near(c.bass, 43, 40, 51), near(c.fifth, 45, 40, 53))
        if k in ("A", "C"):
            tim.n(t, .5, lo, .92 if i in (2, 18) else .78), tim.n(t + 1.5, .5, hi, .6), tim.n(t + 3, .5, lo, .55)
            if i in (9, 25):
                for j in range(4):
                    tim.n(t + 3 + j * .25, .25, hi if j < 2 else lo, .66 + .08 * j)
        elif k == "B" and i != 17:
            tim.n(t, .8, lo if i % 2 == 0 else hi, .42)
        elif k == "Rise":
            tim.n(t, .8, lo, .85), tim.n(t + 2.5, .4, lo, .5), tim.n(t + 3, .5, hi, .6)
            if i == 33:
                for j in range(8):
                    tim.n(t + 2 + j * .25, .25, hi, .5 + .06 * j)
    # ------------ 打楽器
    for j in range(8):
        sn.n(AT[1] + 2 + j * .25, .2, 60, .36 + .06 * j)
    for i in list(range(2, 10)) + list(range(18, 26)):
        t, full = AT[i], i >= 18
        for j in (0, 3, 6):
            gc.n(t + j * .5, .5, 60, .8 if j == 0 else .6), kk.n(t + j * .5, .3, 60, .8)
        sn.n(t + 2, .2, 60, .74), sn.n(t + 3.5, .2, 60, .42)
        if full:
            for j in range(8):
                tam.n(t + j * .5, .2, 60, .7 if j in (0, 3, 6) else .42)
            for j in (1, 2.5, 3.25, 3.75):
                thi.n(t + j, .2, 60, .5)
        for j in ((.5, 1, 2.5) if i % 2 else (1, 2.5, 3)):
            tlo.n(t + j, .2, 60, .5 + (.1 if full else 0))
        if i % 4 == 1:
            for j in range(6):
                (thi if j < 3 else tlo).n(t + 2.5 + j * .25, .2, 60, .55 + .06 * j)
        if i in (5, 21):
            sn.n(t + 1.5, .2, 60, .78)
    for i in range(10, 17):
        gc.n(AT[i], .5, 60, .42)
        for j in range(8):
            wd.n(AT[i] + j * .5, .1, 60, .62 if j in (0, 3, 6) else .36)
    for i in range(26, 34):
        t = AT[i]
        gc.n(t, .5, 60, .85), kk.n(t, .3, 60, .8), kk.n(t + 1.5, .3, 60, .55), kk.n(t + 2.5, .3, 60, .6)
        sn.n(t + 2, .3, 60, .78)
        for j in range(8):
            tam.n(t + j * .5, .2, 60, .58 if j % 2 == 0 else .4)
        if i % 2:
            for j in range(4):
                (thi if j < 2 else tlo).n(t + 3 + j * .25, .2, 60, .55 + .07 * j)
    for j in range(16):
        sn.n(AT[34] + j * .25, .2, 60, .4 + .035 * j)
    for i, v in ((2, .85), (18, .95), (26, 1.0), (30, .7), (34, .9)):
        cr.n(AT[i], 2, 60, v)
    for i in (9, 25, 33):
        swl.n(AT[i] + 1.8, 2, 60, .7)
    bom.n(AT[18], 1, 60, .7), bom.n(AT[26], 1, 60, .9)
    for t in (tim, gc, cr):
        t.swell((AT[10] - .1, 0), (AT[10], 0))
    return s


if __name__ == "__main__":
    export(build(), "big")
