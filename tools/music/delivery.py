"""配達（ふだんの盤面）の曲。ニ長調、120 BPM。

依頼者が採用した笛の旋律（2つの8分から4分へ上がる形と、下りる付点の答え）はそのまま。
考えごとのじゃまをしないよう、旋律が休む場面を残し、同じ所へ戻るまでを 96 秒にのばした。
  Intro 2   最初の1回だけ。ストラムスティック（小さな弦楽器）と手の打楽器で歩き出す。
  A    8    笛の主題。ピチカートとマリンバ、クラリネットの合いの手。
  B    8    オーボエの長い歌。チェロが下で別の線を歌う。
  A'   8    リコーダーと笛で主題。鉄琴が光り、ファゴットが跳ねる。
  Sky  8    新しい場面。ヘ長調（郵便局の調）へ飛び、オカリナとバイオリンが広く歌う。
  Break 8   ホルンの対旋律とマリンバだけ。考える時間。
  Home 8    偽終止から、主題のかけらをクラリネットと笛が分け合って頭へ戻る。
"""
import sys

from engine import Song, chords, export, lead, line, near

SECTIONS = [("Intro", 0, 8), ("A", 8, 40), ("B", 40, 72), ("A'", 72, 104), ("Sky", 104, 136), ("Break", 136, 168), ("Home", 168, 200)]
PROG = ("D Asus4,A "
        "D A/C# Bm7 G Em7 D/F# G A7sus4,A7 "
        "Gmaj7 A F#m7 Bm7 Em7 F#7 Bm A7 "
        "D A/C# Bm7 G Em7 D/F# Gmaj7 A7sus4,A7 "
        "Bbmaj7 C/Bb Am7 Dm7 Gm7 C7 Fmaj7 Em7b5,A7 "
        "Bm G D A Bm G Em7 A7sus4,A7 "
        "Bm7 Gmaj7 Em7 A7sus4 D G/D D Asus4,A")
A = """F#5:.5 A5(:.5 D6(:1 A5:.5 B5(:.5 A5(:1 | E6:1.5 D6(:.5 C#6(:1 A5(:1 | B5:.5 D6(:.5 F#6(:1 E6:.5 D6(:.5 B5(:1 | D6:1.5 B5(:.5 G5(:1 r:1
 | G5:.5 B5(:.5 E6(:1 D6:.5 E6(:.5 G6(:1 | F#6:1.5 E6(:.5 D6(:1 A5(:1 | B5:.5 D6(:.5 G6(:1.5 F#6(:.5 E6(:.5 D6(:.5 | E6:2 C#6(:1 r:1"""
A2 = """F#5:.5 A5(:.5 D6(:1 A5:.5 B5(:.5 A5(:1 | E6:1.5 D6(:.5 C#6(:1 A5(:1 | B5:.5 D6(:.5 F#6(:1 E6:.5 D6(:.5 B5(:1 | D6:1.5 B5(:.5 G5(:1 A5:.5 B5(:.5
 | G5:.5 B5(:.5 E6(:1 D6:.5 E6(:.5 G6(:1 | F#6:1.5 E6(:.5 D6(:1 A5(:1 | B5:.5 D6(:.5 G6(:1 A6(:1 F#6(:1 | E6:1.5 F#6(:.5 E6(:1 C#6(:1"""
B = """D5:1 F#5(:1 B5(:1.5 A5(:.5 | A5:2 E5(:1 r:1 | C#5:1 E5(:1 A5(:1.5 F#5(:.5 | F#5:2 D5(:1 r:1
 | E5:1 G5(:1 B5(:1.5 A5(:.5 | A#5:1 C#6(:1 E6(:1 C#6(:1 | D6:2 B5(:1 F#5(:1 | G5:1 E5(:1 C#5(:1 E5(:1"""
SKY = """D5:1 F5(:1 A5(:2 | G5:1.5 E5(:.5 C5(:1 G5(:1 | E5:1 G5(:1 C6(:2 | A5:1.5 G5(:.5 F5(:1 A5(:1
 | Bb5:1.5 A5(:.5 G5(:1 D5(:1 | E5:1 G5(:1 C6(:2 | A5:1.5 G5(:.5 F5(:1 C5(:1 | D5:1 G5(:1 E5(:1 C#5(:1"""
HORN = "F#4:3 E4(:1 | D4:2 B3(:2 | A3:2 D4(:1 F#4(:1 | E4:4 | F#4:2 B4(:2 | D5:2 B4(:1 A4(:1 | G4:2 E4(:2 | D4:2 C#4(:2"


def build():
    s = Song("delivery", 120, intro=8, body=192, seed=12)
    T = s.track
    flt = T("flute", gain=-20, dyn=16, pan=.10, sends={"stage": -13, "hall": -12}, eq=[("hp", 250), ("hs", 7000, -1.5)], hum=.008)
    rec = T("recorder", gain=-25.5, dyn=14, pan=-.16, sends={"stage": -12, "hall": -13}, eq=[("hp", 300), ("lp", 9000)], hum=.009)
    obo = T("oboe", gain=-21, dyn=16, pan=-.18, sends={"stage": -13, "hall": -11}, eq=[("hp", 200), ("lp", 9000)], hum=.009)
    oca = T("ocarina", gain=-21.5, dyn=14, pan=.05, sends={"hall": -9}, eq=[("hp", 250), ("pk", 1000, -2, 1)], hum=.009)
    vln = T("violins", gain=-24, dyn=16, pan=-.4, unison=2, sends={"hall": -9}, eq=[("hp", 180), ("pk", 2800, -2, .9)], hum=.012)
    clr = T("clarinet", gain=-25.5, dyn=16, pan=.32, sends={"stage": -13, "hall": -13}, eq=[("lp", 8000)], hum=.009)
    cls = T("clarinet_stac", gain=-29, dyn=18, pan=.32, sends={"stage": -12}, hum=.006)
    bsn = T("bassoon_stac", gain=-28, dyn=18, pan=.2, sends={"stage": -12}, hum=.007)
    hrn = T("horn", gain=-21, dyn=16, pan=-.28, sends={"hall": -7}, eq=[("lp", 6500)], hum=.01)
    vcl = T("cellos", gain=-26, dyn=16, pan=.36, sends={"hall": -10}, eq=[("hp", 60)], hum=.012, rel=.3)
    pad = T("pad_up", "strings_warm", gain=-29.5, dyn=14, pan=-.05, width=1.3, sends={"hall": -9}, eq=[("hp", 170), ("lp", 9000)], hum=.012, rel=.4)
    pz1 = T("violins_pizz", gain=-26, dyn=20, pan=-.38, sends={"stage": -11, "hall": -16}, eq=[("hp", 180)], hum=.006)
    pz2 = T("cellos_pizz", gain=-26.5, dyn=20, pan=.38, sends={"stage": -11, "hall": -16}, eq=[("hp", 70)], hum=.006)
    mar = T("marimba", gain=-25, dyn=20, pan=-.3, width=.9, sends={"stage": -11}, eq=[("hp", 120)], hum=.005)
    stk = T("strumstick", gain=-28, dyn=20, pan=-.5, sends={"stage": -12}, eq=[("hp", 180), ("pk", 2500, -2, .9)], hum=.004)
    gtr = T("guitar", gain=-28.5, dyn=20, pan=.5, width=.7, sends={"stage": -12}, eq=[("hp", 130), ("hs", 5000, 2)], hum=.004)
    hrp = T("harp", gain=-27, dyn=20, pan=.42, sends={"hall": -8}, eq=[("hp", 110), ("hs", 5000, 2)], hum=.006, rel=.7)
    glk = T("glock", gain=-32, dyn=16, pan=.45, sends={"hall": -8}, eq=[("hp", 600)], hum=.004)
    acc = T("accordion", gain=-31, dyn=14, pan=-.3, width=.7, sends={"stage": -11}, eq=[("hp", 200), ("pk", 2600, -3, .8)], hum=.008)
    bs = T("bass", "bass_pizz", gain=-20.5, dyn=18, sends={"stage": -18}, eq=[("lp", 4000), ("pk", 90, 1.5, .9)], hum=.005, rel=.2)
    cjl = T("cajon_lo", gain=-25, dyn=20, sends={"stage": -14}, hum=.004)
    cjh = T("cajon_hi", gain=-28, dyn=20, pan=.08, sends={"stage": -13}, hum=.004)
    frm = T("frame_lo", gain=-27, dyn=20, pan=-.1, sends={"stage": -12}, hum=.005)
    shd = T("shaker_d", gain=-33, dyn=18, pan=.42, sends={"stage": -15}, hum=.004)
    shu = T("shaker_u", gain=-35, dyn=18, pan=.42, sends={"stage": -15}, hum=.004)
    tmb = T("tamb", gain=-33, dyn=18, pan=-.45, sends={"stage": -13}, eq=[("hp", 1500)], hum=.004)
    wd = T("wood", gain=-33, dyn=18, pan=.25, sends={"stage": -11}, hum=.004)
    tri = T("triangle", gain=-35, dyn=16, pan=.5, sends={"hall": -10}, hum=.003)
    cym = T("sus_cym", gain=-34, dyn=16, pan=.2, sends={"hall": -11}, hum=0)
    swl = T("cym_swell_2", gain=-33, dyn=16, pan=-.2, sends={"hall": -11}, hum=0)
    s.buses = {"master": dict(comp=dict(thr=-13, ratio=1.7, attack=.02, release=.18), eq=[("ls", 110, -2), ("pk", 330, -1.5, .7), ("pk", 2800, 1.5, .7), ("hs", 7000, 2)])}

    prog = chords(PROG)
    sec = lambda t: next(n for n, a, b in SECTIONS if a <= t < b)
    mel = []
    mel += flt.play(line(A, 8), vel=.74, legato=1.0)
    mel += obo.play(line(B, 40), vel=.72, legato=1.02)
    flt.play(line("r:4 | r:2 E6:.5 F#6(:.5 A6(:1 | r:4 | r:2 D6:.5 E6(:.5 F#6(:1", 40), vel=.55)
    mel += flt.play(line(A2, 72), vel=.80)
    rec.play(line(A2, 72, -12), vel=.7, late=.004)
    mel += oca.play(line(SKY, 104), vel=.74, legato=1.02, cents=12)
    vln.play(line(SKY, 104), vel=.6, legato=1.03, late=.008)
    vln.play(line(SKY, 104, 12)[:0], vel=.5)
    mel += hrn.play(line(HORN, 136), vel=.70, legato=1.02)
    clr.play(line("r:3 F#5:.5 E5(:.5 | r:3 A4:.5 C#5(:.5 | r:3 G5:.5 F#5(:.5 | r:3 D5:.5 E5(:.5 | r:3 B4:.5 D5(:.5 | r:3 F#5:.5 E5(:.5 | r:4 | r:2 G4:.5 A4(:.5 E5(:1", 8), vel=.55)
    vcl.play(line("B3:2 D4(:2 | C#4:3 B3(:1 | A3:2 C#4(:2 | D4:2 B3(:1 A3(:1 | G3:2 B3(:2 | C#4:2 A#3(:2 | B3:2 D4(:2 | C#4:4", 40), vel=.70, legato=1.02)
    vcl.play(line("D4:4 | C4:2 G3(:2 | C4:4 | A3:2 D4(:2 | D4:2 Bb3(:2 | C4:2 E4(:2 | C4:2 A3(:2 | Bb3:2 A3(:1 G3(:1", 104), vel=.72, legato=1.02)
    flt.play(line("r:3 A5:.25 Bb5(:.25 C6(:.5 | r:4 | r:3 C6:.25 B5(:.25 G5(:.5 | r:4 | r:3 D6:.25 C6(:.25 A5(:.5 | r:4 | r:3 A5:.25 G5(:.25 E5(:.5 | r:4", 104), vel=.42)
    clr.play(line("r:2 F#4:.5 A4(:.5 B4(:1 | A4:2 r:2 | r:2 E4:.5 G4(:.5 B4(:1 | A4:3 r:1", 168), vel=.62)
    mel += flt.play(line("r:16 | r:2 F#5:.5 A5(:.5 D6(:1 | B5:2 r:2 | r:2 F#5:.5 A5(:.5 E6(:1 | D6:2 C#6(:1 r:1", 168), vel=.60)
    for b0, up in ((8, 0), (40, 0), (72, 1), (104, 1.2), (136, -.5)):
        for t in (flt, obo, oca, vln, hrn, vcl):
            t.swell((b0, -1.2 + up), (b0 + 10, up), (b0 + 15, -1 + up), (b0 + 25, .8 + up), (b0 + 31.5, -1 + up))

    def strong(t0, t1):
        return {p % 12 for b, d, p in mel if b < t1 - 1e-6 and b + d > t0 + 1e-6 and (b % 2 < 1e-6 or d >= 1.5)}

    DY = {"Intro": .85, "A": .95, "B": 1.0, "A'": 1.08, "Sky": 1.12, "Break": .85, "Home": .85}
    # ---------------------------------------------------------------- 弦の和音
    prev = None
    for t, d, c in prog:
        k = sec(t)
        low = [p for b, e, p in mel if b < t + d and b + e > t]
        q = lead(c, prev, 3, 56, 74, avoid=strong(t, t + d), top=min(low) - 1 if low and k != "Break" else 74)
        prev = q
        for p in q:
            pad.n(t, d + .06, p, {"Intro": .3, "A": .38, "B": .5, "A'": .5, "Sky": .64, "Break": .55, "Home": .42}[k])
        if k == "Sky":
            for p in lead(c, None, 3, 60, 77, avoid=strong(t, t + d)):
                acc.n(t, d - .06, p, .6)
        if k in ("Break", "Home") or t < 8:
            vcl.n(t, d, near(c.bass, 48, 42, 54), .5)
    # ---------------------------------------------------------------- はじく弦とマリンバ
    pp, pm = None, None
    for t, d, c in prog:
        k = sec(t)
        v = lead(c, pp, 4, 55, 76, avoid=strong(t, t + d))
        pp = v
        for j in range(int(d * 2)):
            q, i = t + j * .5, int((t % 4) * 2 + j) % 8
            a = 1.0 if i % 4 == 0 else .82 if i % 2 == 0 else .7
            if k in ("Intro", "A", "A'", "Home"):
                pz1.n(q, .4, v[[0, 2, 3, 2, 1, 2, 3, 2][i]], .62 * a * DY[k])
            if k in ("A", "A'") and i in (3, 6):
                for p in v[1:3]:
                    cls.n(q, .3, p, .55 * a)
            if k in ("Break", "Sky", "Home", "A'"):
                ts = c.tones(near(c.bass, 57, 52, 63), 86)[:6]
                o = [0, 2, 4, 2, 1, 3, 5, 3][i] if k != "Break" else [0, 1, 2, 3, 4, 3, 2, 1][i]
                if k != "A'" or i % 2:
                    mar.n(q, .45, ts[min(o, len(ts) - 1)], (.58 + (.004 * (t - 136) if k == "Break" else 0)) * a)
        if k in ("B", "Sky"):
            ts = c.tones(near(c.bass, 50, 45, 56), 86)
            for j in range(int(d * 2)):
                i = int((t % 4) * 2 + j) % 8
                hrp.n(t + j * .5, 1.2, ts[min([0, 2, 3, 4, 5, 4, 3, 2][i], len(ts) - 1)], .52 + (.12 if i % 4 == 0 else 0))
        # かき鳴らし
        if k != "Break":
            vv = lead(c, None, 4, 52, 70)
            for pos, dr, w in ((0, 1, 1), (1, 1, .65), (1.5, 0, .5), (2.5, 0, .6), (3, 1, .8), (3.5, 0, .5)):
                b = int(t // 4) * 4 + pos
                if t <= b < t + d and not (k == "B" and pos in (1.5, 3.5)):
                    for si, p in enumerate(vv if dr else vv[::-1]):
                        (stk if k in ("Intro", "A", "Home", "Sky") else gtr).n(b, .5, p + (0 if k != "Sky" else 0), (.42 + .26 * w - .03 * si) * DY[k], late=si * .016)
    # ---------------------------------------------------------------- 低音
    for i, (t, d, c) in enumerate(prog):
        k, dy = sec(t), DY[sec(t)]
        r = near(c.bass, 38, 31, 46)
        fi = near(c.fifth, r + 2, 31, 47)
        nx = prog[i + 1][2] if i + 1 < len(prog) else prog[2][2]
        nr = near(nx.bass, r, 31, 46)
        scale = {5, 7, 9, 10, 0, 2, 4} if k == "Sky" else {2, 4, 6, 7, 9, 11, 1}
        ap = next((nr + q for q in ((-1, -2, 1, 2) if nr >= r else (2, 1, -1)) if (nr + q) % 12 in scale and 28 <= nr + q <= 48), fi)
        if k == "Break" or (k == "Home" and t < 184):
            bs.n(t, 1.6, r, .78 * dy), bs.n(t + 2, 1.6, fi, .66 * dy) if d >= 4 else None
            pz2.n(t, .5, r + 12, .6 * dy)
            continue
        if d >= 4:
            for o, ln, p, v in ((0, .95, r, .82), (1.5, .4, r, .58), (2, .95, fi, .74), (3, .45, r if k in ("Sky", "A'") else fi, .55), (3.5, .45, ap, .62)):
                if o == 3 and k in ("A", "Intro"):
                    continue
                bs.n(t + o, ln, p, v * dy)
        else:
            bs.n(t, .95, r, .8 * dy), bs.n(t + 1.5, .45, ap, .6 * dy)
        for o, p in ((0, r + 12), (1, fi + 12), (2, r + 12), (3, fi + 12)):
            if o < d:
                pz2.n(t + o, .5, p, (.62 if o % 2 == 0 else .5) * dy)
        if k in ("A'", "Sky"):
            for o in (0, 1.5, 2, 3.5):
                if o < d:
                    bsn.n(t + o, .3, r + 12, .6 if o == int(o) else .5)
    # ---------------------------------------------------------------- 光るもの
    for bar0, src in ((72, line(A2, 72)),):
        for b, d, p, dv, fl in src:
            if (b - bar0) % 8 < 2:
                glk.n(b, .5, p + 12 if p < 88 else p, .6)
    for b, d, p, dv, fl in line(SKY, 104):
        if d >= 2:
            for j in range(3):
                glk.n(b + .5 + j * .5, .4, near(next(c for t, e, c in reversed(prog) if t <= b).pcs[j], 86, 79, 96), .5 - .06 * j)
    for b in (40, 104, 136, 168):
        tri.n(b, 1, 60, .6), cym.n(b, 1, 60, .42 if b != 104 else .6)
    for b in (68, 100, 132):
        swl.n(b + 1.5 if b != 100 else b + 1.0, 2, 60, .6 if b != 100 else .8)
    for b0 in (102, 38):                                             # ハープの駆け上がり
        ts = next(c for t, e, c in reversed(prog) if t <= b0).tones(52, 93)
        for j, p in enumerate(ts):
            hrp.n(b0 + j * 1.9 / len(ts), .8, p, .38 + .012 * j)
    # ---------------------------------------------------------------- 打楽器：手で打つもの
    for bar in range(50):
        b = bar * 4
        k, dy = sec(b), DY[sec(b)]
        n16 = k in ("Sky", "A'")
        for j in range(16):
            if j % 2 == 0 or n16:
                a = [1, .4, .72, .45][j % 4]
                (shd if j % 4 in (0, 2) else shu).n(b + j * .25, .1, 60, (.36 + .4 * a) * dy)
        if k == "Break":
            frm.n(b, .5, 60, .62), frm.n(b + 2.5, .5, 60, .42)
            if bar % 2:
                wd.n(b + 3, .2, 60, .5), wd.n(b + 3.5, .2, 60, .36)
            if bar >= 40:
                for j in range(4):
                    cjh.n(b + j + .5, .2, 60, .32 + .05 * (bar - 40))
            continue
        lo = (0, 1.5, 2) if k in ("Intro", "A", "Home") else (0, 1.5, 2.5) if k == "B" else (0, .75, 1.5, 2, 2.75)
        for o in lo:
            cjl.n(b + o, .3, 60, (.78 if o == 0 else .55) * dy)
        for o in (1, 3):
            cjh.n(b + o, .3, 60, .72 * dy)
            if k in ("B", "A'", "Sky"):
                tmb.n(b + o, .3, 60, .62 * dy)
        for o in ((.5, 3.5) if bar % 2 else (2.25, 3.75)):
            cjh.n(b + o, .2, 60, .3 * dy)
        if k in ("A", "Home") and bar % 2:
            wd.n(b + 2.5, .2, 60, .5), wd.n(b + 3.5, .2, 60, .42)
        if b + 4 in (40, 72, 104, 136, 200, 8):                      # 句の終わりの一まわり
            for j, o in enumerate((2, 2.25, 2.5, 2.75, 3, 3.25, 3.5, 3.75)):
                (cjh if j % 3 else cjl).n(b + o, .2, 60, .42 + .05 * j)
        if k in ("A'", "Sky") or b == 0:
            frm.n(b, .5, 60, .6)
    return s


if __name__ == "__main__":
    export(build(), "delivery")
