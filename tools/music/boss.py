"""白紙卿との対決の曲（最後の戦い）。160 BPM。

依頼者の好み（企画.md：速いテンポ、駆け上がる弦、金管の強奏、ドラマチックな転調）を方向に、旋律・和声・構成は一から書いた。
  Intro 4   最初の1回だけ。鐘とパイプオルガンの一撃、弦が底から頂上まで駆け上がる。
  A    8    ハ短調。トランペットとホルンの主題。弦の16分の刻みと、3+3+2 で押す金管。
  B    8    弦が高く歌い、ホルンとチェロが下で追いかける。
  C    8    全音上のニ短調で主題を全員で。2小節ごとに弦が駆け上がる。
  White 8   白紙卿の場面。拍が消え、オルガンが下りていく低音（D C B Bb A Ab G）の上で回り続ける。鐘、合唱。
  Hope 8    変ホ長調。郵便局の曲の主題が、金管と弦の全員で戻る。配達人の側の答え。
  Turn 4    ハ短調へ引き戻され、頭の主題へ。
"""
import sys

import synths  # noqa: F401
from engine import Song, chords, export, lead, line, near

BPM = 160
N = [("Intro", 4), ("A", 8), ("B", 8), ("C", 8), ("White", 8), ("Hope", 8), ("Turn", 4)]
SECTIONS, _t = [], 0
for _n, _k in N:
    SECTIONS.append((_n, _t * 4, (_t + _k) * 4))
    _t += _k
S0 = {n: a for n, a, b in SECTIONS}
PROG = ("Cm Cm Ab G "
        "Cm Ab Bb Cm Cm Ab Fm G "
        "Abmaj7 Bb Gm7 Cm Abmaj7 Bb G7sus4 G7 "
        "Dm Bb C Dm Dm Bb Gm A7 "
        "Dm Dm/C Bm7b5 Bbmaj7 A7 Abmaj7 Gm7 Bb7 "
        "Eb Bb/D Cm7 Bb Cm7 Ab,Bb Eb/G Ab,Bb7 "
        "Fm7 Ab G7sus4 G7")
THEME = """G4>:1 C5:.5 D5(:.5 Eb5>:1.5 D5(:.5 | C5>:1 Ab4:1 C5:.5 Eb5(:.5 Ab5>:1 | F5>:1.5 D5(:.5 Bb4:1 D5:1 | C5>:3 r:1
 | G4>:.5 C5:.5 Eb5:.5 G5:.5 G5>:1 F5:.5 Eb5(:.5 | Eb5>:1 C5:1 Ab4:1 C5:1 | F5>:1 Ab5:1 C6>:1.5 Ab5(:.5 | B5>:2 G5:1 D5:1"""
SONG = """Eb5:2 C5(:1 Ab4(:1 | D5:2 F5(:1 Bb5(:1 | Bb5:2 G5(:1 D5(:1 | Eb5:4 | C6:2 Ab5(:1 Eb5(:1 | D6:2 Bb5(:1 F5(:1 | D6:1.5 C6(:.5 G5(:1 D5(:1 | F5:1 G5(:1 B5(:1 D6(:1"""
UNDER = """C4:1 Eb4(:1 G4(:2 | F4:1 D4(:1 Bb3(:2 | D4:1 F4(:1 G4(:2 | G4:1 F4(:1 Eb4(:1 D4(:1 | C4:1 Eb4(:1 Ab4(:2 | F4:1 Bb4(:1 D5(:2 | C5:2 D5(:2 | B4:2 G4(:2"""
HOPE = """Bb4>:1 Eb5>:1.5 F5(:.5 G5>:1 | F5>:1.5 D5(:.5 Bb4:2 | C5>:1 Eb5>:1.5 F5(:.5 G5>:1 | F5>:3 r:1
 | G5>:1 C6>:1.5 Bb5(:.5 G5:1 | Ab5>:1.5 Bb5(:.5 C6:1 D6:1 | Eb6>:2 Bb5:1 G5:1 | Ab5:1 C6:1 Bb5>:1 D6:1"""
CM = (0, 2, 3, 5, 7, 8, 10)
SCALE = {"A": CM, "B": CM, "Intro": CM, "Turn": (0, 2, 3, 5, 7, 8, 11), "C": (2, 4, 5, 7, 9, 10, 0), "White": (2, 4, 5, 7, 9, 10, 1), "Hope": (3, 5, 7, 8, 10, 0, 2)}


def build():
    s = Song("boss", BPM, intro=16, body=SECTIONS[-1][2] - 16, seed=57)
    T = s.track
    tpt = T("trumpet", gain=-20, dyn=18, pan=.10, unison=2, detune=4, sends={"hall": -10}, eq=[("hp", 180), ("pk", 3000, -1, .8), ("hs", 6000, 1.5)], hum=.006)
    tps = T("trumpet_stac", gain=-24, dyn=18, pan=.12, sends={"hall": -10}, eq=[("hp", 180)], hum=.005)
    hrn = T("horn", gain=-20.5, dyn=18, pan=-.28, unison=2, detune=4, sends={"hall": -9}, eq=[("pk", 900, 2, .8), ("hs", 4500, 2)], hum=.007)
    hst = T("horn_stac", gain=-25, dyn=18, pan=-.3, sends={"hall": -9}, hum=.005)
    tbn = T("trombone", gain=-24, dyn=18, pan=.25, sends={"hall": -11}, eq=[("hs", 4000, 2)], hum=.007)
    tbs = T("trombone_stac", gain=-21.5, dyn=18, pan=.25, sends={"hall": -11}, eq=[("hs", 4000, 2)], hum=.005)
    tub = T("tuba_stac", gain=-23.5, dyn=18, pan=.1, sends={"hall": -14}, hum=.005)
    vln = T("violins", gain=-19.5, dyn=16, pan=-.35, unison=2, sends={"hall": -10}, eq=[("hp", 190), ("pk", 2800, -1.5, .9), ("hs", 7000, 1.5)], hum=.008)
    run = T("violins_run", "violins_spic", gain=-22, dyn=18, pan=-.38, sends={"stage": -12, "hall": -12}, eq=[("hp", 200), ("hs", 5000, 2)], hum=.003)
    rnv = T("violas_run", "violas_spic", gain=-25, dyn=18, pan=.0, sends={"stage": -12, "hall": -13}, hum=.003)
    vns = T("violins_spic", gain=-25, dyn=20, pan=-.42, sends={"stage": -12, "hall": -14}, eq=[("hp", 200), ("hs", 5000, 2)], hum=.004)
    vsp = T("violas_spic", gain=-25, dyn=20, pan=.05, sends={"stage": -12, "hall": -14}, hum=.004)
    csp = T("cellos_spic", gain=-20.5, dyn=20, pan=.32, sends={"stage": -12, "hall": -16}, eq=[("hp", 55), ("pk", 1500, 2, .8)], hum=.004)
    bsp = T("bass_spic", gain=-22.5, dyn=18, pan=.2, sends={"stage": -14}, hum=.004)
    vcl = T("cellos", gain=-23.5, dyn=16, pan=.35, sends={"hall": -11}, eq=[("hp", 60)], hum=.01)
    trm = T("violins_trem", gain=-27, dyn=16, pan=-.25, sends={"hall": -10}, eq=[("hp", 220)], hum=.008)
    pad = T("pad_up", "strings_warm", gain=-28, dyn=14, width=1.3, sends={"hall": -10}, eq=[("hp", 160)], hum=.01, rel=.3)
    org = T("organ", gain=-23, dyn=12, width=1.2, sends={"cave": -13, "hall": -11}, eq=[("hp", 120), ("pk", 2500, -2, .8)], hum=.002)
    ogl = T("organ_pedal", gain=-23, dyn=12, sends={"hall": -13}, eq=[("lp", 1500)], hum=.002)
    cho = T("choir", gain=-26, dyn=14, width=1.3, sends={"hall": -8}, eq=[("hp", 220), ("hs", 4000, 2)], hum=.012)
    bel = T("bells", gain=-25, dyn=16, pan=.35, sends={"cave": -9}, hum=.003)
    glk = T("glock", gain=-30, dyn=16, pan=.5, sends={"hall": -9}, eq=[("hp", 600)], hum=.003)
    pic = T("piccolo", gain=-28, dyn=14, pan=.25, sends={"hall": -9}, hum=.006)
    fb = T("fbass", gain=-22, dyn=16, eq=[("hp", 38), ("pk", 800, 2, .8)], hum=.003, drive=3)
    tim = T("timpani", gain=-23.5, dyn=22, pan=-.05, sends={"hall": -12}, hum=.004)
    gc = T("gran_cassa", gain=-26, dyn=20, sends={"hall": -13}, hum=.003)
    kk = T("kick", gain=-22.5, dyn=14, bus="drum", hum=0, decay=.09, low=54)
    sn = T("snare", gain=-25, dyn=22, pan=.04, bus="drum", sends={"stage": -11, "hall": -15}, hum=.003)
    sn2 = T("march", gain=-26, dyn=18, pan=-.1, bus="drum", sends={"stage": -11}, hum=.004)
    tlo = T("tom_lo", gain=-28, dyn=20, pan=.32, bus="drum", sends={"stage": -11}, hum=.003)
    thi = T("tom_hi", gain=-29, dyn=20, pan=-.32, bus="drum", sends={"stage": -11}, hum=.003)
    hat = T("ride", gain=-33, dyn=20, pan=.3, bus="drum", eq=[("hp", 1500)], hum=.003)
    tam = T("tamb", gain=-34, dyn=16, pan=-.45, bus="drum", sends={"stage": -13}, eq=[("hp", 1500)], hum=.003)
    cr = T("crash", gain=-26, dyn=16, pan=-.2, sends={"hall": -12}, eq=[("hp", 350)], hum=0)
    swl = T("cym_swell_2", gain=-27, dyn=16, pan=.2, sends={"hall": -12}, hum=0)
    bom = T("boom", gain=-25, dyn=10, sends={"hall": -14}, hum=0)
    ris = T("riser", gain=-30, dyn=10, sends={"hall": -11}, hum=0)
    s.buses = {"drum": dict(comp=dict(thr=-16, ratio=2.5, attack=.012, release=.09)),
               "master": dict(comp=dict(thr=-13, ratio=2.0, attack=.018, release=.13), eq=[("hp", 32), ("ls", 90, -1.5), ("pk", 330, -2, .7), ("hs", 7000, 2)], drive=1.2)}

    prog = chords(PROG)
    sec = lambda t: next(n for n, a, b in SECTIONS if a <= t < b)
    at = lambda b: next(c for t, d, c in reversed(prog) if t <= b + 1e-6)
    mv = lambda ns, k: [(b, d, p + k, dv, fl) for b, d, p, dv, fl in ns]
    mel = []

    # ---------------------------------------------------------------- 旋律
    a = line(THEME, S0["A"])
    mel += tpt.play(a, vel=.82, legato=.95)
    hrn.play(mv(a, -12), vel=.84, legato=.95), hst.play(mv(a, -12), vel=.7, legato=.5)
    b = line(SONG, S0["B"])
    mel += vln.play(b, vel=.84, legato=1.03)
    vcl.play(mv(b, -24), vel=.72, legato=1.02)
    hrn.play(line(UNDER, S0["B"]), vel=.66, legato=1.02)
    tpt.play(line("r:3 Eb5:.5 F5(:.5 | r:4 | r:3 D5:.5 F5(:.5 | G5:3 r:1 | r:3 Eb5:.5 G5(:.5 | r:4 | r:4 | r:2 D5:1 F5(:1", S0["B"]), vel=.55)
    c = line(THEME, S0["C"], 2)
    mel += tpt.play(c, vel=.88, legato=.95)
    hrn.play(mv(c, -12), vel=.9, legato=.95)
    tbn.play(mv(c, -12), vel=.8, legato=.93)
    vln.play(mv(c, 12), vel=.84, legato=.98)
    h = line(HOPE, S0["Hope"])
    mel += tpt.play(h, vel=.90, legato=.99)
    hrn.play(mv(h, -12), vel=.92, legato=.99)
    vln.play(mv(h, 12), vel=.88, legato=1.02)
    vcl.play(mv(h, -12), vel=.74, legato=1.02)
    pic.play([n for n in mv(h, 12) if n[2] <= 100], vel=.55)
    # White：オルガンの上で、合唱とホルンが長い音だけで主題の影を歌う
    w = line("D5:4 | F5:2 E5(:2 | D5:4 | F5:2 A5(:2 | G5:2 E5(:2 | Eb5:2 G5(:2 | D5:2 F5(:2 | D5:2 Ab5(:2", S0["White"])
    mel += cho.play(w, vel=.8, legato=1.02)
    hrn.play(mv(w, -12), vel=.62, legato=1.02)
    u = line("Ab4>:1 C5:.5 Eb5(:.5 F5>:2 | Eb5>:1 C5:.5 Eb5(:.5 Ab5>:2 | G5>:2 F5(:1 D5(:1 | F5>:1 G5:1 B5>:1 D6:1", S0["Turn"])
    mel += tpt.play(u, vel=.86, legato=.97)
    hrn.play(mv(u, -12), vel=.86, legato=.97)
    for n0, pts in (("B", (-1.5, 0, 1)), ("Hope", (-.5, .5, 1.2)), ("White", (-1.5, 0, 1.5))):
        q = S0[n0]
        for t in (vln, hrn, vcl, cho):
            t.swell((q - .01, 0), (q, pts[0]), (q + 16, pts[1]), (q + 30, pts[2]), (q + 32, 0))

    def strong(t0, t1):
        return {p % 12 for b_, d, p in mel if b_ < t1 - 1e-6 and b_ + d > t0 + 1e-6 and (b_ % 2 < 1e-6 or d >= 1.5)}

    # ---------------------------------------------------------------- 弦の駆け上がり
    def runup(t, n, scale, top, v0=.5, v1=.95, step=.25):
        """n 音で top まで音階を上がる"""
        ps, p = [], top
        while len(ps) < n:
            if p % 12 in scale:
                ps.append(p)
            p -= 1
        for i, p in enumerate(reversed(ps)):
            v = v0 + (v1 - v0) * i / n
            (run if p >= 58 else rnv).n(t + i * step, step * 1.1, p, v)
            q = p - 12 if p >= 62 else p + 12
            rnv.n(t + i * step, step * 1.1, q, v * .85)
    I = S0["Intro"]
    runup(I + 1, 12, SCALE["Intro"], 75, .4, .75), runup(I + 5, 12, SCALE["Intro"], 79, .5, .85), runup(I + 9, 12, SCALE["Intro"], 80, .55, .9)
    runup(I + 12, 14, SCALE["Turn"], 86, .55, 1)
    for bar, top in ((3, 79), (7, 86)):
        runup(S0["A"] + bar * 4 + 2 - (0 if bar == 3 else 0), 8, SCALE["Turn"] if bar == 7 else CM, top)
    for bar, top in ((3, 82), (7, 88)):
        runup(S0["B"] + bar * 4 + (2 if bar == 3 else 0), 8 if bar == 3 else 16, SCALE["Turn"] if bar == 7 else CM, top)
    for bar, top in ((3, 81),):
        runup(S0["C"] + bar * 4 + 2, 8, SCALE["C"], top)
    runup(S0["Hope"] - 4, 16, SCALE["Hope"], 87, .4, 1)
    runup(S0["Hope"] + 14, 8, SCALE["Hope"], 82)
    runup(S0["Turn"] + 12, 14, SCALE["Turn"], 86, .55, 1)

    # ---------------------------------------------------------------- 伴奏
    v3 = v4 = vo = None
    for t, d, c_ in prog:
        k = sec(t)
        S = strong(t, t + d)
        r0 = near(c_.bass, 40, 34, 46)
        lo = near(c_.bass, 38, 32, 44)
        th = [p for p in c_.pcs if (p - c_.root) % 12 in (3, 4, 5)][0]
        if k in ("A", "C", "Hope", "Turn"):                         # 16分の刻み。3+3+2 で強く
            dy = {"A": .92, "C": 1, "Hope": .95, "Turn": .95}[k]
            b2 = near(c_.bass, 43, 38, 50)
            f2 = near(c_.fifth, b2 + 6, b2 + 2, b2 + 10)
            for j in range(int(d * 4)):
                i = int(round((t % 4) * 4)) + j
                a_ = 1 if i % 16 in (0, 6, 12) else .72 if i % 2 == 0 else .52
                csp.n(t + j * .25, .22, [b2, b2, b2 + 12, b2, b2, f2, b2 + 12, b2][i % 8], a_ * dy)
                if k != "Turn":
                    q = [c_.root, th, c_.fifth, th][i % 4]
                    vsp.n(t + j * .25, .22, near(q, 62, 56, 68), (.85 if a_ == 1 else .5) * dy)
                    if k in ("C", "Hope") or i % 2 == 0:
                        vns.n(t + j * .25, .22, near([c_.fifth, c_.root, th, c_.root][i % 4], 74, 67, 80), (.8 if a_ == 1 else .46) * dy)
            for o in (0, 1.5, 3):
                if o < d:
                    bsp.n(t + o, .5, lo, .85 * dy)
            for o in range(int(d * 2)):
                fb.n(t + o * .5, .42, lo if o % 8 not in (5,) else lo + 12 if lo + 12 < 52 else lo, (.88 if o % 3 == 0 else .66) * dy)
        if k in ("A", "C", "Turn"):                                   # 金管の押し
            v3 = lead(c_, v3, 3, 48, 65)
            for o, v in ((0, .95), (1.5, .78), (3, .82)):
                for p in v3:
                    tbs.n(t + o, .5, p, v)
                tub.n(t + o, .5, lo, v)
                if k != "A":
                    for p in lead(c_, None, 3, 62, 78, avoid=S):
                        tps.n(t + o, .4, p, v * .8)
        if k == "Hope":
            v3 = lead(c_, v3, 3, 48, 65)
            for p in v3:
                tbn.n(t, d - .08, p, .74)
            tub.n(t, 1.2, lo, .85), tub.n(t + (2.5 if d >= 4 else 1.5), .6, lo, .7)
        if k == "B":
            v3 = lead(c_, v3, 3, 48, 65)
            for p in v3:
                tbn.n(t, d - .1, p, .55)
            for o in (1.5, 3.5):
                for p in lead(c_, None, 3, 60, 76, avoid=S):
                    hst.n(t + o, .3, p, .55)
            b2 = near(c_.bass, 43, 38, 50)
            f2 = near(c_.fifth, b2 + 6, b2 + 2, b2 + 10)
            for j in range(16):
                p = [b2, f2, b2 + 12, f2][j % 4]
                csp.n(t + j * .25, .22, p, .82 if j % 4 == 0 else .52)
                vsp.n(t + j * .25, .22, near([c_.root, th, c_.fifth, th][j % 4], 64, 58, 72), .72 if j % 4 == 0 else .46)
            for o in range(8):
                fb.n(t + o * .5, .42, lo, .82 if o % 4 == 0 else .62)
        if k in ("B", "C", "Hope", "Turn", "White"):
            v4 = lead(c_, v4, 4, 57, 79, avoid=S)
            for p in v4:
                pad.n(t, d + .05, p, {"B": .6, "C": .62, "Hope": .8, "Turn": .7, "White": .42}[k])
                if k in ("C", "Turn", "White") and p >= 62:
                    trm.n(t, d + .03, p, {"C": .6, "Turn": .75, "White": .5 + .012 * (t - S0["White"])}[k])
            if k in ("Hope", "Turn"):
                for p in lead(c_, None, 4, 58, 77, avoid=S):
                    cho.n(t, d + .05, p, .7)
        # ------------ パイプオルガン
        if k == "White":
            ogl.n(t, d, near(c_.bass, 34, 26, 38), .85), ogl.n(t, d, near(c_.bass, 34, 26, 38) + 12 if near(c_.bass, 34, 26, 38) + 12 <= 42 else near(c_.bass, 34, 26, 38), .5)
            ts = c_.tones(60, 88)
            i0 = 0
            for j in range(int(d * 4)):                              # 回り続ける16分
                o = [0, 2, 1, 3, 2, 4, 3, 5, 4, 3, 5, 2, 4, 1, 3, 2][j % 16]
                org.n(t + j * .25, .27, ts[min(i0 + o, len(ts) - 1)], .72 + (.12 if j % 4 == 0 else 0))
            for p in lead(c_, vo, 3, 48, 64):
                org.n(t, d, p, .42)
            vcl.n(t, d, near(c_.bass, 42, 36, 48), .8)
            bar = int((t - S0["White"]) // 4)
            if bar % 2 == 0:
                bel.n(t, 4, near(c_.root, 79, 72, 86), .85), bom.n(t, 1, 60, .6)
            for j in range(4):
                glk.n(t + 2 + j * .5, .4, near(c_.pcs[(j * 2 + bar) % len(c_.pcs)], 90, 84, 98), .4)
        if k == "Intro":
            for p in lead(c_, None, 4, 55, 79):
                org.n(t, d - .1, p, .85), trm.n(t, d, p + (12 if p < 66 else 0), .7)
            ogl.n(t, d - .1, near(c_.bass, 32, 24, 38), .9)
            for o in (0, 3, 3.5) if t < 12 else (0,):
                for p in lead(c_, None, 4, 48, 70):
                    tbs.n(t + o, .5, p, .95 if o == 0 else .7)
                for p in lead(c_, None, 3, 62, 79):
                    tps.n(t + o, .4, p, .9 if o == 0 else .65)
                tub.n(t + o, .5, lo, .9), csp.n(t + o, .4, r0, .9), bsp.n(t + o, .4, lo, .9)
            bel.n(t, 4, near(c_.root, 79, 72, 86), .9)
    for i, (b_, d, p) in enumerate(h_ for h_ in [(b, d, p) for b, d, p, *_ in h]):
        if d >= 1:
            glk.n(b_, .5, p + 12 if p + 12 <= 98 else p, .6)

    # ---------------------------------------------------------------- 打楽器
    for name, bar0, nb in ((n, a_ // 4, (b_ - a_) // 4) for n, a_, b_ in SECTIONS):
        for m in range(nb):
            t = (bar0 + m) * 4
            c_ = at(t)
            lo = near(c_.root, 43, 40, 51)
            hi = near(c_.fifth, 47, 40, 53)
            last = m == nb - 1
            if name == "Intro":
                gc.n(t, 1, 60, 1), tim.n(t, 1, lo, 1), cr.n(t, 2, 60, .8 if m else 1)
                for j in range(4, 16):
                    tim.n(t + j * .25, .25, 43, .25 + .025 * j)
                if m == 3:
                    for j in range(12):
                        sn.n(t + j * .25, .1, 60, .4 + .045 * j), (thi if j < 6 else tlo).n(t + j * .25, .1, 60, .3 + .03 * j)
                continue
            if name in ("A", "C", "Hope"):
                full = name != "A"
                for o in ((0, .75, 1.5, 2.5) if m % 2 == 0 else (0, .75, 1.75, 2.5, 2.75)) if name != "Hope" else (0, 1.5, 2, 2.5):
                    kk.n(t + o, .2, 60, .95 if o == 0 else .72)
                for o in (1, 3):
                    sn.n(t + o, .2, 60, .92), sn2.n(t + o, .2, 60, .8)
                for o in (.5, 1.75, 2.25, 3.5):
                    sn.n(t + o, .1, 60, .30)
                for j in range(8):
                    hat.n(t + j * .5, .2, 60, .7 if j % 2 == 0 else .5)
                    if full:
                        tam.n(t + j * .5, .1, 60, .62 if j % 2 else .45)
                gc.n(t, .6, 60, .85), tim.n(t, .5, lo, .85), tim.n(t + 1.5, .4, hi, .6), tim.n(t + 3, .4, lo, .66)
                for o in ((.5, 1.25, 2.25) if m % 2 else (1.25, 2, 3.5)):
                    tlo.n(t + o, .2, 60, .55)
                if m % 4 == 3:
                    n0 = 8 if last else 4
                    for j in range(n0):
                        (thi if j < n0 // 2 else tlo).n(t + 4 - n0 * .25 + j * .25, .2, 60, .62 + .04 * j)
                        sn.n(t + 4 - n0 * .25 + j * .25, .1, 60, .5 + .05 * j)
            elif name == "B":
                kk.n(t, .2, 60, .9), kk.n(t + 1.5, .2, 60, .65), kk.n(t + 2.5, .2, 60, .7)
                sn.n(t + 2, .2, 60, .85), sn2.n(t + 2, .2, 60, .7)
                for j in range(8):
                    hat.n(t + j * .5, .2, 60, .66 if j % 2 == 0 else .46)
                for o in (.5, 1.25, 3, 3.5):
                    tlo.n(t + o, .2, 60, .5)
                tim.n(t, .6, lo, .7), gc.n(t, .6, 60, .6)
                if m >= 6:
                    for j in range(8 if m == 7 else 16):
                        sn.n(t + j * .25 + (2 if m == 7 else 0), .1, 60, .30 + .022 * (j + (16 if m == 7 else 0)))
            elif name == "White":
                gc.n(t, 1, 60, .6)
                if m % 2:
                    tim.n(t + 3, .3, lo, .45), tim.n(t + 3.5, .3, lo, .5)
                if m >= 4:                                            # 心臓の音のように戻ってくる
                    kk.n(t, .2, 60, .6), kk.n(t + .5, .2, 60, .45), kk.n(t + 2, .2, 60, .6), kk.n(t + 2.5, .2, 60, .45)
                if m >= 6:
                    for j in range(16):
                        x = (j + 16 * (m - 6)) / 32
                        sn.n(t + j * .25, .1, 60, .28 + .6 * x), tim.n(t + j * .25, .2, 46, .3 + .55 * x)
            elif name == "Turn":
                kk.n(t, .2, 60, .95), kk.n(t + 1.5, .2, 60, .8), kk.n(t + 3, .2, 60, .85), gc.n(t, .6, 60, .9)
                for j in range(16 if m < 3 else 14):
                    sn.n(t + j * .25, .1, 60, (.55 if j % 6 == 0 else .24) + .03 * m + .008 * j), tim.n(t + j * .25, .2, 43, .28 + .04 * m + .018 * j)
                for j in (1, 1.25, 2, 2.25, 2.5):
                    tlo.n(t + j, .2, 60, .6)
    for n0, v in (("A", 1), ("B", .85), ("C", 1), ("Hope", 1), ("Turn", .85)):
        cr.n(S0[n0], 2, 60, v), bom.n(S0[n0], 1, 60, .8 * v)
    for q in (S0["A"] + 16, S0["C"] + 16, S0["Hope"] + 16, S0["White"]):
        cr.n(q, 2, 60, .6)
    for q in ("B", "C", "Hope"):
        swl.n(S0[q] - 2.6, 2, 60, .8)
    swl.n(S0["Turn"] + 13, 2, 60, .8)
    ris.n(S0["Hope"] - 8, 8, 60, .9), ris.n(8, 8, 60, .7), ris.n(S0["White"], 6, 60, .6, down=True)
    return s


if __name__ == "__main__":
    export(build(), "boss")
