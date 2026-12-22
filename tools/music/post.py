"""郵便局（拠点・タイトル）の曲。ヘ長調、83 BPM。

依頼者が採用した旋律はそのまま。録音の楽器で編曲し直し、伴奏の対旋律と、主題が全員で戻る場面（A''）を足した。
  Door     1小節（最初の1回だけ）。局の戸の鈴と、ハープの駆け上がり。
  A   8    ピアノが動機（ド ファ ソ ラ：戸口から一歩出る形）を歌う。後半にクラリネットが寄りそう。
  A'  8    ホルンが1オクターブ下で。フルートが合いの手。低音は C/E・Dm と順に下りる。
  B   8    弦が広い旋律を引き継ぎ、ホルンが内側の線、ハープが分散和音。
  A'' 8    バイオリンとフルートで主題が戻る。ホルンとチェロが対旋律。
  Coda 4   オーボエが動機のかけらを置いて、頭へ。
"""
import sys

from engine import Song, chords, export, lead, line, near

SECTIONS = [("Door", 0, 4), ("A", 4, 36), ("A'", 36, 68), ("B", 68, 100), ("A''", 100, 132), ("Coda", 132, 148)]
PROG = ("C9sus4 "
        "Fadd9 Am7 Bbmaj7 C Dm7 Bbadd9 Gm7 C7sus4,C7 "
        "F C/E Dm7 Gm7,C Dm7/C Bb,C F F7/Eb "
        "Bb/D C Am7 Dm7 Gm7 A7/C# Dm7,G7 Gm7/C,C7 "
        "F C/E Dm7 Gm9,C Bbmaj7 Bb,C Dm7 F/A "
        "Bbmaj7 F/A Gm7 C7sus4,C7")
A = """C5:1 F5(:1.5 G5(:.5 A5(:1 | G5:1.5 E5(:.5 C5(:2 | D5:1 F5(:1.5 G5(:.5 A5(:1 | G5:3 r:1
 | A5:1 D6(:1.5 C6(:.5 A5(:1 | Bb5:1.5 A5(:.5 F5(:2 | G5:1 Bb5(:1 D6(:1 C6(:.5 Bb5(:.5 | G5:1.5 F5(:.5 E5(:1 r:1"""
A2 = """C4:1 F4(:1.5 G4(:.5 A4(:1 | G4:1.5 E4(:.5 C4(:2 | D4:1 F4(:1.5 G4(:.5 A4(:1 | G4:3 r:1
 | A4:1 D5(:1.5 C5(:.5 A4(:1 | Bb4:1.5 C5(:.5 D5(:1 E5(:1 | F5:2 C5(:1 A4(:1 | A4:1 C5(:1 Eb5(:2"""
A3 = """C5:1 F5(:1.5 G5(:.5 A5(:1 | G5:1.5 E5(:.5 C5(:2 | D5:1 F5(:1.5 G5(:.5 A5(:1 | G5:1.5 A5(:.5 Bb5(:1 C6(:1
 | A5:1 D6(:1.5 C6(:.5 A5(:1 | Bb5:1.5 C6(:.5 D6(:1 E6(:1 | F6:2 C6(:1 A5(:1 | C6:3 r:1"""
B = """D5:1 F5(:1 Bb5(:2 | G5:1.5 A5(:.5 G5(:1 E5(:1 | C6:1.5 A5(:.5 E5(:2 | F5:1 A5(:1 D6(:2
 | D6:1.5 C6(:.5 Bb5(:1 G5(:1 | C#6:2 A5(:1 E5(:1 | F5:1 A5(:1 B5(:1 D6(:1 | C6:2 Bb5(:1 G5(:1"""


def build():
    s = Song("post", 250 / 3, intro=4, body=144, seed=5)
    v = 250 / 3
    # 句の終わりで、ほんの少しだけゆるめる
    s.tempo = [(0, 78), (3, 72), (4, v)]
    for b0 in (4, 36, 68, 100):
        s.tempo += [(b0 + 14, v * .985), (b0 + 16, v), (b0 + 29, v * .975), (b0 + 31, v * .95), (b0 + 32, v)]
    s.tempo += [(144, v * .96), (146, v * .92), (148, v)]
    T = s.track
    pno = T("piano", gain=-20, dyn=20, width=.8, pan=-.05, sends={"stage": -13, "hall": -19}, eq=[("pk", 300, -2, .8), ("hs", 5000, 1.5)], hum=.007, rel=.35)
    plh = T("piano_low", "piano", gain=-26, dyn=20, width=.8, pan=-.05, sends={"stage": -13, "hall": -19}, eq=[("ls", 180, -2)], hum=.007, rel=.4)
    hrn = T("horn", gain=-20.5, dyn=16, pan=-.25, sends={"hall": -8}, eq=[("pk", 450, 1.5, .8), ("lp", 7000)], hum=.01)
    hct = T("horn_in", "horn", gain=-27.5, dyn=16, pan=-.32, sends={"hall": -7}, eq=[("lp", 5500)], hum=.012)
    flt = T("flute", gain=-25, dyn=16, pan=.22, sends={"hall": -8}, eq=[("hp", 220), ("hs", 7000, -1)], hum=.01)
    clr = T("clarinet", gain=-26.5, dyn=16, pan=.28, sends={"hall": -9}, eq=[("lp", 8000)], hum=.011)
    obo = T("oboe", gain=-24, dyn=16, pan=.12, sends={"hall": -8}, eq=[("lp", 9000)], hum=.01)
    vn1 = T("violins", gain=-20, dyn=16, pan=-.38, unison=2, sends={"hall": -9}, eq=[("hp", 180), ("pk", 2800, -2, .9), ("hs", 7000, 1)], hum=.012, rel=.22)
    vsm = T("violins_soft", "strings_warm", gain=-26, dyn=16, pan=-.2, sends={"hall": -9}, eq=[("hp", 200)], hum=.01, rel=.3)
    pad = T("pad_up", "strings_warm", gain=-29.5, dyn=14, pan=-.1, width=1.3, sends={"hall": -8}, eq=[("hp", 170), ("lp", 9000)], hum=.012, rel=.45)
    vla = T("violas", gain=-29, dyn=16, pan=.22, unison=2, sends={"hall": -9}, eq=[("hp", 130)], hum=.012, rel=.3)
    vcl = T("cellos", gain=-27, dyn=16, pan=.34, sends={"hall": -10}, eq=[("hp", 60)], hum=.012, rel=.3)
    acc = T("accordion", gain=-30.5, dyn=14, pan=.35, width=.7, sends={"stage": -11, "hall": -15}, eq=[("hp", 200), ("pk", 2600, -3, .8)], hum=.008)
    gtr = T("guitar", gain=-27, dyn=20, pan=-.42, width=.6, sends={"stage": -12, "hall": -18}, eq=[("hp", 110), ("hs", 5000, 2)], hum=.007, rel=.3)
    hrp = T("harp", gain=-26.5, dyn=20, pan=.42, width=.8, sends={"hall": -8}, eq=[("hp", 110), ("hs", 5000, 2)], hum=.007, rel=.8)
    cel = T("celesta", gain=-31, dyn=16, pan=.5, sends={"hall": -7}, eq=[("hp", 400)], hum=.006)
    bs = T("bass", "bass_pizz", gain=-22.5, dyn=18, sends={"stage": -18}, eq=[("lp", 3500), ("pk", 90, 1.5, .9)], hum=.006, rel=.35)
    bar = T("bass_arco", "bass", gain=-29, dyn=14, sends={"hall": -14}, eq=[("lp", 1800)], hum=.01, rel=.3)
    frm = T("frame_lo", gain=-31, dyn=20, pan=-.05, sends={"stage": -12}, eq=[("lp", 3000)], hum=.005)
    tap = T("snare_tap", gain=-35, dyn=20, pan=.1, sends={"stage": -12}, eq=[("hp", 250), ("lp", 9000)], hum=.005)
    shk_d = T("shaker_d", gain=-37, dyn=18, pan=.4, sends={"stage": -14}, hum=.005)
    shk_u = T("shaker_u", gain=-39, dyn=18, pan=.4, sends={"stage": -14}, hum=.005)
    tri = T("triangle", gain=-36, dyn=16, pan=.5, sends={"hall": -9}, hum=.004)
    hb = T("handbell", gain=-28, dyn=14, pan=.25, sends={"hall": -7}, hum=0)
    cym = T("sus_cym", gain=-36, dyn=16, pan=.2, sends={"hall": -10}, hum=0)
    s.buses = {"master": dict(comp=dict(thr=-13, ratio=1.5, attack=.03, release=.25), eq=[("ls", 110, -2), ("pk", 330, -1.5, .7), ("pk", 2500, 1, .7), ("hs", 7000, 2.5)]),
               "fx_hall": dict(gain=-1), "fx_stage": dict(gain=-1)}

    prog = chords(PROG)
    at = lambda b: next(c for t, d, c in reversed(prog) if t <= b + 1e-6)
    mel = []
    mel += pno.play(line(A, 4), vel=.72, legato=1.05, curve=.010)
    # ピアノの旋律に、要の所だけ下の音を添える
    for b, d, p in list(mel):
        if d >= 1.5:
            c = at(b)
            pno.n(b, d, near([q for q in c.pcs if (p - q) % 12 in (3, 4, 5, 8, 9)][0], p - 5, p - 9, p - 3), .42)
    clr.play(line("r:16 | F4:2 E4(:1 D4(:1 | D4:2 F4(:2 | Bb3:1 D4(:1 F4(:2 | F4:2 E4(:2", 4), vel=.6)
    vsm.play(line("r:16 | F5:4 | D5:2 Bb4(:2 | D5:4 | C5:2 Bb4(:2", 4), vel=.45)
    mel += hrn.play(line(A2, 36), vel=.70, legato=1.02, curve=.010, slur=None)
    flt.play(line("""r:2 A5:.5 G5(:.5 F5(:1 | r:2 G5:.5 F5(:.5 E5(:1 | r:2 F5:.5 A5(:.5 D6(:1 | D6:.5 Bb5(:.5 G5(:1 E5:.5 G5(:.5 C6(:1
        | r:2 C6:.5 A5(:.5 F5(:1 | r:1 D5:.5 F5(:.5 G5(:1 C6(:1 | A5:1 C6(:1 F5(:2 | r:1 A5:.5 C6(:.5 Eb6(:2""", 36), vel=.62)
    mel += vn1.play(line(B, 68), vel=.72, legato=1.03, curve=.012)
    vsm.play(line(B, 68, -12), vel=.6)
    hct.play(line("F4:2 D4(:2 | E4:4 | E4:2 G4(:2 | F4:2 A4(:2 | Bb4:2 F4(:2 | G4:2 E4(:2 | F4:4 | F4:2 E4(:2", 68), vel=.62)
    flt.play(line("r:8 | r:2 A5:.5 C6(:.5 E6(:1 | r:2 A5:.5 F5(:.5 D5(:1 | r:8 | r:2 D6:.5 E6(:.5 F6(:1 | E6:2 D6(:1 C6(:1", 68), vel=.55)
    mel += vn1.play(line(A3, 100), vel=.80, legato=1.03, curve=.010)
    flt.play(line(A3, 100), vel=.68, late=.006)
    pno.play(line(A3, 100, -12), vel=.55, late=.004)
    hct.play(line("A3:2 C4(:2 | C4:2 E4(:2 | F4:3 E4(:1 | D4:2 E4(:2 | F4:2 A4(:2 | D4:2 E4(:2 | F4:4 | A4:2 G4(:1 F4(:1", 100), vel=.75)
    obo.play(line("r:2 D5:.5 F5(:.5 A5(:1 | G5:1.5 F5(:.5 C5(:2 | r:2 Bb4:.5 D5(:.5 F5(:1 | D5:1 F5(:1 E5(:2", 132), vel=.62)
    for b0, up in ((4, 0), (36, 0), (68, 1), (100, 1.5)):                     # 8小節で一つの山
        for t in (pno, hrn, vn1, vsm, flt, hct):
            t.swell((b0, -1.5 + up), (b0 + 10, up), (b0 + 15, -1 + up), (b0 + 24, .8 + up), (b0 + 31.5, -1 + up))

    def strong(t0, t1):
        return {p % 12 for b, d, p in mel if b < t1 - 1e-6 and b + d > t0 + 1e-6 and (b % 2 < 1e-6 or d >= 1.5)}

    # ---------------------------------------------------------------- 弦の和音（4声、上から順に）
    prev = None
    for t, d, c in prog:
        low = [p for b, e, p in mel if b < t + d and b + e > t]
        q = lead(c, prev, 3, 57, 74, avoid=strong(t, t + d), top=(min(low) - 1 if low and t < 100 else 74))
        prev = q
        k = .34 if t < 4 else .36 if t < 36 else .5 if t < 68 else .6 if t < 132 else .4
        for p in q:
            pad.n(t, d + .1, p, k)
        if 36 <= t < 132:
            for p in q[:2]:
                vla.n(t, d, p - (12 if p > 68 else 0), k + .05)
    # チェロ：低音の1オクターブ上を、なめらかに
    for t, d, c in prog:
        if 20 <= t < 132:
            p = near(c.bass, 46, 41, 53)
            vcl.n(t, d, p, .5 if t < 36 else .6 if t < 100 else .7)
    vcl.play(line("r:8 | r:2 F3:1 A3(:1 | r:4 | r:2 A3:1 C4(:1", 100), vel=.5)

    # ---------------------------------------------------------------- 左手・ギター・ハープ
    for t, d, c in prog:
        if t < 4:
            continue
        r = near(c.bass, 43, 38, 50)
        ts = [p for p in c.tones(r + 5, r + 21)]
        if t < 36 or t >= 100:
            n = int(d * 2)
            up = [r] + [ts[min(i, len(ts) - 1)] for i in (0, 2, 3, 4, 3, 2, 1)]
            for j in range(n):
                plh.n(t + j * .5, 1.4 if j else d * .9, up[j % 8], .56 if j == 0 else .40 + .05 * (j % 4 == 0))
        if 36 <= t < 132:
            v4 = lead(c, None, 4, 50, 68)
            for j in range(int(d * 2)):
                gtr.n(t + j * .5, 1.1, v4[[0, 2, 3, 2, 1, 2, 3, 2][int((t % 4) * 2 + j) % 8]], .46 + .12 * (j % 4 == 0))
        if 68 <= t < 132:
            hs = c.tones(near(c.bass, 48, 43, 55), 91)
            for j in range(int(d * 4)):
                k = int((t % 4) * 4) + j
                o = [0, 1, 2, 3, 4, 5, 6, 7, 8, 7, 6, 5, 4, 3, 2, 1][k % 16]
                if t < 100 or k % 2 == 0:
                    hrp.n(t + j * .25, 1.2, hs[min(o, len(hs) - 1)], .42 + .10 * (k % 8 == 0))
        if 4 <= t < 36 and t % 8 == 4 + 0:
            hs = c.tones(near(c.bass, 48, 43, 55), 84)
            for j, p in enumerate(hs[:6]):
                hrp.n(t + j * .12, 3, p, .42)
        if t >= 132:
            for j, p in enumerate(c.tones(near(c.bass, 45, 41, 53), 84)[:7]):
                hrp.n(t + j * .09, 3, p, .45)
            pno.n(t, d, near(c.pcs[1], 69, 64, 74), .4), pno.n(t + 1, d - 1, near(c.pcs[2], 72, 67, 77), .35)
    # 句の切れ目の飾り
    for b in (15, 31, 47):
        for j, p in enumerate(at(b).tones(76, 96)[:5]):
            cel.n(b + j * .2, 1, p, .55 - .03 * j), hrp.n(b + j * .2, 1.5, p - 12, .45)
    for i, p in enumerate(at(0).tones(48, 94)):                       # 戸の鈴と駆け上がり
        hrp.n(1.0 + i * .155, 1.5, p, .36 + .012 * i)
    hb.n(0, 1, 60, .8), hb.n(.5, 1, 60, .55), hb.n(132, 1, 60, .35)
    for i, p in enumerate(at(98).tones(55, 96)):                      # A'' へ
        hrp.n(98 + i * 1.9 / 13, 1, p, .36 + .015 * i)
    # アコーディオン：A' と B で、弱拍に息をつく
    prev = None
    for t, d, c in prog:
        if 52 <= t < 132:
            q = lead(c, prev, 3, 60, 77, avoid=strong(t, t + d))
            prev = q
            for p in q:
                acc.n(t, d - .08, p, .5 if t < 100 else .6)

    # ---------------------------------------------------------------- 低音
    for i, (t, d, c) in enumerate(prog):
        if t < 4:
            bar.n(t, d, near(c.bass, 36, 31, 43), .4)
            continue
        r = near(c.bass, 38, 31, 45)
        fi = near(c.fifth, r + 2, 31, 47)
        nx = prog[i + 1][2] if i + 1 < len(prog) else prog[1][2]
        nr = near(nx.bass, r, 31, 45)
        k = .62 if t < 36 else .72 if t < 100 else .8 if t < 132 else .6
        if t < 36 or t >= 132:
            bs.n(t, d * .5 if d >= 4 else d, r, k)
            if d >= 4:
                bs.n(t + 2, 2, fi, k - .1)
        elif d >= 4:
            bs.n(t, 1.4, r, k), bs.n(t + 1.5, .5, r, k - .22), bs.n(t + 2, 1, fi, k - .06)
            ap = next((nr + q for q in ((-1, -2, 2, 1) if nr >= r else (2, 1, -1)) if (nr + q) % 12 in (5, 7, 9, 10, 0, 2, 4)), fi)
            bs.n(t + 3, 1, ap if 30 < ap < 48 else fi, k - .12)
        else:
            bs.n(t, 1, r, k), bs.n(t + 1, 1, fi, k - .12)
        if 68 <= t < 132:
            bar.n(t, d, r, .55 if t < 100 else .7)

    # ---------------------------------------------------------------- 打楽器：手のひらで軽く
    for b in range(36, 132, 4):
        k = 0 if b < 68 else .08 if b < 100 else .14
        frm.n(b, 1, 60, .55 + k), frm.n(b + 2.5, 1, 60, .38 + k)
        for o in (1, 3):
            tap.n(b + o, 1, 60, .42 + k)
        for j in range(8):
            (shk_u if j % 2 else shk_d).n(b + j * .5, .2, 60, .55 + (.15 if j % 2 == 0 else 0) + k)
        if b in (36, 52, 68, 84, 100, 116):
            tri.n(b, 1, 60, .6)
    for b in (68, 100):
        cym.n(b, 1, 60, .45)
    return s


if __name__ == "__main__":
    export(build(), "post")
