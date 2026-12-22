"""まれびと（夜の盤面）の曲。

夜空から来た珍しい言葉に会う、25秒の出会い。ふわふわした電子の和音と合成の声に、オルゴール・ハープ・オカリナを混ぜる。
旋律と和声は一から書いた。声は合成で、歌詞も、既存の曲や声の録音も使っていない。

156 BPM（拍の感じは半分の速さ）。イントロ4小節は最初の1回だけ。本体32小節をくり返す。
  Intro  オルゴールが、郵便局の曲の動機（ド ファ ソ ラ の形）をゆっくり示す。6秒で本体に入る。
  Drop1  変ホ長調。動機をはずむ形にした主題を、声とチェレスタが歌う。
         Abmaj9 | Bb/Ab | Gm7 | C7b9 | Fm9 | Db9 | Ebmaj9 | Bbm9 Eb9
  Night  変ニ長調。オカリナとハープ。2つ低い調へ落ちて、別の世界に入る。最後の C7#5 で持ち上げる。
  Drop2  ヘ長調（郵便局と同じ調）。動機が元の高さで戻る。刻みが細かくなる。
  Dawn   オルゴールと声だけに戻り、Bbm9 - Eb9 で Drop1 の頭へ。
"""
import sys

import synths  # noqa: F401
from engine import Song, chords, export, lead, line, near, note

BPM = 156
DROP = "Abmaj9 Bb/Ab Gm7 C7b9 Fm9 Db9 Ebmaj9 Bbm9,Eb9"
NIGHT = "Gbmaj9 Ab/Gb Fm7 Bbm9 Ebm9 Ab9sus4 Dbmaj9 C7#5"
DROP2 = "Bbmaj9 C/Bb Am7 D7b9 Gm9 Eb9 Fmaj9 Cm9,F9"
DAWN = "Bbmaj9 Am7 Gm9 Fmaj9 Dbmaj9 Cm7 Bbm9 Bbm9,Eb9"

SECTIONS = [("Intro", 0, 16), ("Drop1", 16, 48), ("Night", 48, 72), ("Build", 72, 80), ("Drop2", 80, 112), ("Dawn", 112, 144)]
HOOK = """Bb4:.5 Eb5:.75 F5:.75 G5>:1 r:.5 G5:.5 | F5>:.75 D5:.75 Bb4:.5 C5:.5 D5:1 r:.5
 | D5:.5 F5:.75 G5:.75 Bb5>:1 r:.5 Ab5:.5 | G5>:.75 E5:.75 Db5:.5 C5:1.5 r:.5
 | C5:.5 F5:.75 G5:.75 Ab5>:1 r:.5 G5:.5 | Ab5>:.75 Cb6:.75 Bb5:.5 Ab5:.75 F5:.75 Eb5:.5
 | G5>:1.5 F5:.5 Eb5:.5 Bb4:.5 D5:.5 F5:.5 | F5:.75 Ab5:.75 Db6>:.5 C6:.5 G5:.5 Bb5:1"""
SONG = """Db5:1.5 F5(:.5 Ab5(:2 | Bb5:1 Ab5(:.5 F5(:.5 Eb5(:2 | Eb5:1.5 Ab5(:.5 C6(:1.5 Bb5(:.5 | Ab5:.5 F5(:.5 Db5(:1 C5(:2
 | Gb5:1.5 F5(:.5 Gb5(:1 Bb5(:1 | Ab5:1.5 Gb5(:.5 F5(:1 Eb5(:1 | F5:3 r:1 | E5:1 G#5(:1 Bb5(:1 C6(:1"""
VOW = ["ya", "a", "o", "a", "u", "a", "e", "o", "ya", "a", "u", "o"]


def build():
    s = Song("rare", BPM, intro=16, body=128, seed=56, swing=.10)
    T = s.track
    saw = T("saw", "supersaw", gain=-19.5, dyn=16, bus="syn", duck=.92, sends={"plate": -15}, eq=[("hp", 170), ("pk", 420, -2, .9), ("hs", 7000, 2)], hum=.001, spread=.17)
    pad = T("pad", "supersaw", gain=-29, dyn=16, bus="syn", duck=.95, sends={"hall": -10}, eq=[("hp", 220), ("lp", 7000)], hum=.001,
            spread=.12, a=.25, cut=1500, env=0, s=1, release=.3)
    air = T("air", "strings_warm", gain=-29, bus="syn", duck=.7, sends={"hall": -8}, eq=[("hp", 300), ("hs", 5000, 3)])
    vox = T("vox", "voice", gain=-18.5, dyn=14, bus="lead", sends={"plate": -11, "hall": -17}, eq=[("hp", 260), ("pk", 900, -2, .8), ("hs", 6500, 4)], hum=.003, duck=.25)
    vx2 = T("vox_hi", "voice", gain=-28, dyn=14, pan=-.35, bus="lead", sends={"plate": -6, "hall": -12}, eq=[("hp", 400), ("hs", 6000, 4)], hum=.004, duck=.4)
    cel = T("celesta", gain=-24.5, dyn=18, pan=.22, bus="lead", sends={"plate": -9, "hall": -14}, eq=[("hp", 300), ("hs", 6000, 3)], hum=.003)
    box = T("musicbox", gain=-22, dyn=18, pan=-.25, sends={"hall": -7}, eq=[("hp", 300), ("hs", 5000, 3)], hum=.005, duck=.2)
    oca = T("ocarina", gain=-19.5, dyn=16, bus="lead", sends={"hall": -8}, eq=[("hp", 300), ("pk", 1100, -2, 1)], hum=.006)
    hrp = T("harp", gain=-26, pan=.3, sends={"hall": -8}, eq=[("hp", 160), ("hs", 5000, 3)], hum=.006)
    kal = T("kalimba", gain=-29, dyn=18, pan=-.4, sends={"hall": -9}, eq=[("hp", 250)], hum=.005)
    glt = T("glitter", "bell", gain=-32, dyn=18, pan=.45, width=1.4, sends={"hall": -6}, eq=[("hp", 1200)], hum=.004)
    arp = T("chip", gain=-35, dyn=14, pan=-.5, sends={"plate": -9}, eq=[("hp", 400), ("lp", 9500)], hum=.0, duck=.55)
    bub = T("inkdrop", "drop", gain=-28, dyn=14, pan=.38, sends={"plate": -8}, hum=.003)
    low = T("sub", gain=-20, dyn=12, bus="low", eq=[("lp", 900)], hum=0, duck=.8)
    kik = T("kick", gain=-19, dyn=12, bus="drum", hum=0)
    snr = T("snare", gain=-22.5, dyn=14, bus="drum", sends={"plate": -13}, hum=0)
    clp = T("clap", gain=-24, dyn=14, bus="drum", sends={"plate": -10}, hum=0)
    real = T("handclap", "claps", gain=-27, dyn=18, bus="drum", sends={"plate": -9}, eq=[("hp", 500)], hum=.002)
    snp = T("snap", gain=-27, dyn=14, pan=.12, bus="drum", sends={"plate": -7}, hum=.002)
    hat = T("hihat", gain=-31, dyn=20, pan=.2, bus="drum", hum=.001)
    slb = T("sleigh", gain=-32, dyn=18, pan=-.3, bus="drum", sends={"plate": -12}, eq=[("hp", 2500)], hum=.004)
    ris = T("riser", gain=-29, dyn=10, sends={"hall": -12}, hum=0)
    bom = T("boom", gain=-25, dyn=10, sends={"hall": -14}, hum=0)
    bt = T("belltree", gain=-30, dyn=14, pan=.3, sends={"hall": -8}, hum=0)
    mk = T("marktree_up", gain=-30, dyn=14, pan=-.3, sends={"hall": -9}, hum=0)
    hb = T("handbell", gain=-28, dyn=14, pan=.1, sends={"hall": -6}, hum=0)

    s.pump_shape = (.27, .82)
    s.buses = {
        "syn": dict(comp=dict(thr=-20, ratio=2, attack=.01, release=.12)),
        "drum": dict(comp=dict(thr=-14, ratio=2.5, attack=.015, release=.09), drive=2),
        "low": dict(drive=3),
        "fx_hall": dict(duck=.45, gain=-2), "fx_plate": dict(duck=.35, gain=-2),
        "master": dict(comp=dict(thr=-13, ratio=2, attack=.02, release=.12), drive=1.5, eq=[("hp", 30), ("ls", 85, -4), ("pk", 480, 1, .8), ("hs", 6000, 2.5)]),
    }

    for t in s.tracks:                                    # 静かな場面は全体を下げ、盛り上がりとの差を作る
        q = -4.0 if t.bus != "low" else -5.0
        t.swell((0, q - 1), (15.5, q + 1.5), (16, 0), (47.9, 0), (48, q), (72, q), (79.5, q + 3), (80, 0), (111.9, 0), (112, q - 1), (136, q - .5), (143.9, q + 2), (144, 0))

    # ---------------------------------------------------------------- 旋律
    def hook(at, shift, second):
        ns = line(HOOK, shift=shift)
        for i, (b, d, p, dv, fl) in enumerate(ns):
            long = d >= 1
            vox.n(at + b, d * (.92 if long else .8), p, .8 + dv, vow=VOW[i % len(VOW)] if not long else "ao",
                  vib=(.3, 6.2, .12) if long else (0, 1, 9), bend=(-2.2 if i % 3 == 0 else -1.1, .06))
            cel.n(at + b, d, p + 12, .62 + dv)
            if second and (b % 4) in (0, .5, 1.25):                      # 2回目は上の3度・4度でハモる
                h = near([x for x in DC[int((at + b) // 4)].pcs if (x - p) % 12 in (3, 4, 5)][0] if [x for x in DC[int((at + b) // 4)].pcs if (x - p) % 12 in (3, 4, 5)] else p, p + 4, p + 2, p + 8)
                vx2.n(at + b, d * .85, h, .62, vow="u", bend=(-1, .05))
        # 休みの所に、合いの手の高い声とインクの滴
        for bar, off in ((0, 3.0), (2, 3.0), (4, 3.0)):
            for k, dp in enumerate((12, 7) if not second else (12, 16, 19)):
                vx2.n(at + bar * 4 + off + k * .25, .2, DT[int(at // 4) + bar][-1] + dp - (12 if DT[int(at // 4) + bar][-1] + dp > 86 else 0), .55, vow="i", bend=(3, .04))
        for bar in (1, 3, 5):
            for k, q in enumerate((84, 79, 88)):
                bub.n(at + bar * 4 + 3.25 + k * .25, .1, q + shift, .5 + .12 * k)

    # 和音ごとの配置
    prog = [(t, d, c) for t, d, c in chords("Abmaj9 Bb/Ab Gm7 Bbm9,Eb9 " + DROP + " " + NIGHT + " " + DROP2 + " " + DAWN)]
    DC, DT, prev = {}, {}, None
    voic = []
    for t, d, c in prog:
        v = lead(c, prev, 4, 55, 76)
        prev = v
        voic.append((t, d, c, v))
        DC.setdefault(int(t // 4), c)
        DT.setdefault(int(t // 4), v)

    def sec(t):
        b = t / 4
        return "Intro" if b < 4 else ("Drop1", "Night", "Drop2", "Dawn")[int((b - 4) // 8)]

    hook(16, 0, False)
    hook(80, 2, True)
    ns = line(SONG, start=48)
    oca.play(ns, vel=.72, legato=1.02, curve=.008)
    vx2.play([(b, d, p, dv, fl) for b, d, p, dv, fl in ns if b >= 64], vel=.5, vow="u")
    # イントロとDawn：動機をゆっくり
    for at, sh in ((0, 0),):
        box.play(line("Bb4:1 Eb5:1.5 F5:.5 G5:1 | F5:1.5 D5:.5 Bb4:2 | D5:1 G5:1.5 Ab5:.5 Bb5:1 | Db6:1 C6:1 Bb5:1 r:1", start=at, shift=12 + sh), vel=.8, curve=.004)
        vox.play(line("r:3 G5:1 | r:3 D5:1 | r:3 Bb5:1 | r:2 G5:.5 Bb5:.5 r:1", start=at), vel=.45, legato=.7, vow="u")
    box.play(line("C5:1 F5:1.5 G5:.5 A5:1 | G5:1.5 E5:.5 C5:2 | D5:1 F5:1.5 G5:.5 A5:1 | C6:3 r:1 | Ab5:1 C6:1.5 Db6:.5 Eb6:1 | Bb5:1.5 G5:.5 Eb5:2 | F5:1 Ab5:1.5 Bb5:.5 C6:1 | Db6:1 C6:1 G5:1 r:1", start=112, shift=12), vel=.72, curve=.004)
    vox.play(line("r:3 E5:.5 G5:.5 | r:4 | r:3 A5:.5 C6:.5 | r:4 | r:3 Eb5:.5 Ab5:.5 | r:4 | r:3 F5:.5 Ab5:.5 | r:2 G5:.25 G5:.25 Bb5:.5 r:1", start=112), vel=.5, legato=.8, vow="oa")

    # ---------------------------------------------------------------- 和音の刻み
    PAT = {   # (位置, 長さ, 強さ)
        0: [(0, .7, 1), (.75, .45, .7), (1.5, .9, .95), (2.5, .4, .7), (3, .4, .8), (3.5, .45, .75)],
        1: [(0, 1.4, 1), (1.5, .4, .7), (2, .7, .9), (2.75, .7, .8), (3.5, .45, .85)],
        2: [(0, .7, 1), (.75, .7, .8), (1.5, .45, .9), (2, .2, .7), (2.25, .2, .7), (2.5, .45, .85), (3, .9, .9)],
        3: [(0, 1.9, 1), (2, .22, .8), (2.25, .22, .75), (2.5, .45, .85), (3, .45, .9), (3.5, .45, .95)],
    }
    for t, d, c, v in voic:
        k, bar = sec(t), int(t // 4)
        root = near(c.bass, 36, 29, 40)
        if k.startswith("Drop"):
            pat = [p for p in PAT[(bar - 4) % 4] if t % 4 <= p[0] < t % 4 + d]
            for j, (o, ln, vv) in enumerate(pat):
                q = bar * 4 + o
                for i, p in enumerate(v + [v[-1] + 12 if v[-1] < 70 else v[0] + 12]):
                    saw.n(q, ln, p, vv * .9, bend=(-1.0 if j == 0 else -.4, .05), cut=1500 + 500 * (k == "Drop2"), env=5200 if ln < .9 else 6500, dec=.16 if ln < .9 else .5,
                          lfo=(60 / BPM / 3, .5) if ln > 1.2 else None)
                low.n(q, ln * .95, root if (j % 3) or root + 12 > 45 else root, .92 * vv, bend=(5 if j == 0 else 0, .05))
            for p in v:
                pad.n(t, d, p + 12, .5)
        elif k == "Night":
            for p in v:
                pad.n(t, d + .1, p, .55, cut=900 + 120 * (bar - 12))
            for p in lead(c, None, 3, 67, 86):
                air.n(t, d + .1, p, .5)
            low.n(t, 1.4 if bar < 18 else d * .45, root, .75, bend=(0, .05))
            if bar < 18:
                low.n(t + 2.5, 1.2, root, .6, bend=(0, .05))
            ts = c.tones(46, 91)
            i0 = min(range(len(ts)), key=lambda i: abs(ts[i] - root - 12))
            for j, o in enumerate((0, 1, 2, 3, 4, 3, 2, 1) if bar % 2 == 0 else (0, 2, 3, 4, 5, 4, 3, 2)):
                hrp.n(t + j * .5, 1.2, ts[min(i0 + o, len(ts) - 1)], .52 + (.12 if j == 0 else 0))
            for j, o in enumerate((1.5, 2.75, 3.5)):
                kal.n(t + o, .5, near(c.pcs[(j + bar) % len(c.pcs)], 79, 72, 86), .55)
        else:                               # Intro / Dawn
            for p in v:
                pad.n(t, d + .1, p, .5, cut=700 + 500 * (bar % 4))
            for p in lead(c, None, 3, 65, 84):
                air.n(t, d + .1, p, .42)
            low.n(t, d * .9, root, .6, bend=(0, .05))
            for j in range(int(d * 2)):
                ts = c.tones(60, 88)
                hrp.n(t + j * .5, 1.0, ts[(j * 2 + bar) % len(ts)], .38 + .06 * (j % 4 == 0))
    # 高速の分散和音（矩形波）。Drop2 とつなぎ
    for t, d, c, v in voic:
        k = sec(t)
        if k == "Drop2" or (k == "Drop1" and int(t // 4) % 4 == 3) or (k == "Dawn" and t >= 128):
            ts = c.tones(72, 96)
            for j in range(int(d * 4)):
                arp.n(t + j * .25, .2, ts[[0, 2, 1, 3, 2, 4, 3, 5][j % 8] % len(ts)], .5 + (.14 if j % 4 == 0 else 0))
    # きらめき
    for b in range(0, 144, 4):
        k = sec(b)
        c = DC[b // 4]
        ts = c.tones(86, 103)
        if k in ("Drop1", "Drop2"):
            for j in range(3 if k == "Drop1" else 5):
                glt.n(b + 1.25 + j * .25, .5, ts[(j * 2 + b // 4) % len(ts)], .5 - .05 * j)
        elif b % 8 == 4:
            for j in range(4):
                glt.n(b + 2 + j / 3, .5, ts[-1 - j % len(ts)], .42)

    # ---------------------------------------------------------------- 打楽器
    for bar in range(4, 12):
        drop_drums(s, bar, bar - 4, False, kik, snr, clp, real, hat, slb, snp)
    for bar in range(20, 28):
        drop_drums(s, bar, bar - 20, True, kik, snr, clp, real, hat, slb, snp)
    for bar in list(range(1, 4)) + list(range(12, 18)) + list(range(28, 35)):     # 指ぱっちんと軽い刻み
        b = bar * 4
        snp.n(b + 2, .1, 60, .7)
        if bar % 2:
            snp.n(b + 3.5, .1, 60, .4)
        for j in range(8):
            hat.n(b + j * .5, .1, 60, .28 + .1 * (j % 2), decay=.018)
        if 13 <= bar < 18 or bar >= 32:
            kik.n(b, .2, 60, .55), kik.n(b + 2.5, .2, 60, .45)
            s.pump += [b, b + 2.5]
    # 盛り上げ：だんだん細かくなる手拍子
    for start, bars in ((72, 2), (140, 1), (12, 1)):
        for bar in range(bars):
            step = [.5, .25][min(1, bar + (2 - bars))]
            stop = 3 if bar == bars - 1 else 4                     # 落ちる直前の1拍は空ける
            for j in range(int(stop / step)):
                x = (bar * 4 + j * step) / (bars * 4)
                clp.n(start + bar * 4 + j * step, .1, 60, .35 + .5 * x)
                if bars == 2:
                    snr.n(start + bar * 4 + j * step, .1, 60, .3 + .5 * x)
        ris.n(start - (4 if bars == 1 else 0), bars * 4 + (3 if bars == 1 else -1), 60, .8)
        vx2.n(start + bars * 4 - .75, .35, 82 if start != 72 else 84, .85, vow="ia", bend=(-5, .1))
    for b, g in ((16, .9), (80, 1.0), (48, .55), (112, .6)):
        bom.n(b, 1, 60, g)
        ris.n(b, 3.5, 60, .6, down=True)
    for b in (0, 48, 112):
        hb.n(b, 1, 60, .6)
    bt.n(0, 1, 60, .6), bt.n(46.5, 1, 60, .5), bt.n(110.5, 1, 60, .5)
    mk.n(14.0, 1, 60, .5), mk.n(78, 1, 60, .6), mk.n(142, 1, 60, .5)
    for g0, sh in ((46, 0), (78.5, 0)):                                   # ハープの駆け上がり
        c = DC[int(g0 // 4)]
        ts = c.tones(58, 96)
        for j, p in enumerate(ts):
            hrp.n(g0 + j * 1.45 / len(ts), .8, p, .34 + .008 * j)
    return s


def drop_drums(s, bar, i, busy, kik, snr, clp, real, hat, slb, snp):
    b = bar * 4
    ks = [(0, 1), (.75, .6), (2.75, .75), (3.5, .7)] if i % 2 == 0 else [(0, 1), (1.5, .75), (2.75, .7), (3.25, .6)]
    if busy:
        ks = [(0, 1), (.75, .7), (1.5, .7), (2.75, .8), (3.5, .75)] if i % 2 == 0 else [(0, 1), (.5, .6), (1.5, .8), (2.5, .7), (3.25, .7)]
    if i == 7:
        ks = [(0, 1), (.75, .7), (1.5, .8)]
    for o, v in ks:
        kik.n(b + o, .2, 60, v)
        s.pump.append(b + o)
    snr.n(b + 2, .2, 60, 1), clp.n(b + 2, .2, 60, .95), real.n(b + 2, .2, 60, .8)
    s.pump.append(b + 2)
    for j in range(16):
        if j % 4 == 2 or (busy and j % 2 == 0) or (j % 2 == 0 and i % 2):
            hat.n(b + j * .25, .1, 60, .62 if j % 4 == 2 else .42, decay=.055 if j % 4 == 2 else .025)
    if i % 4 == 1 or (busy and i % 2):                                     # 3連の転がり
        for j in range(6):
            hat.n(b + 3 + j / 6, .05, 60, .3 + .07 * j, decay=.02)
    for j in range(4):
        slb.n(b + j, .2, 60, .5 if j % 2 else .7)
    if i == 7:
        for j in range(6):
            clp.n(b + 2.5 + j * .25, .1, 60, .5 + .07 * j)
            snr.n(b + 2.5 + j * .25, .1, 60, .4 + .08 * j)


if __name__ == "__main__":
    export(build(), "rare", **({"solo": sys.argv[1].split(",")} if len(sys.argv) > 1 else {}))
