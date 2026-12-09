"""白紙卿との対決の曲（最後の戦い）。

依頼者の好み（企画.md 425行：速いテンポ、駆け上がる弦、金管の強奏、ドラマチックな転調）を
方向として、旋律・和声・構成は一から書いた。
C マイナー → D マイナー（全音上へ転調）→ C マイナーへ戻る。150 BPM（1拍 0.4 秒）、
40小節 = 160拍 = 64.000 秒で一周。

Form (bars):  Intro 4 | A 8 | B 8 | C 8 | Bridge 8 | Turn 4
  Intro   Cm Cm Ab G        弦の16分の駆け上がり、ティンパニのロール、金管の打ち込み。
  A       Cm Ab Bb Cm Cm Ab Fm G
          トランペットとホルンの主題。低弦の8分の刻み、トロンボーンの和音。
  B       Ab Bb Gm Cm Ab Bb G G7
          主題は休み、弦が高く歌う。金管は裏で和音を押し返す。
  C       Dm Bb C Dm Dm Bb Gm A
          全音上の D マイナーで主題を全員で。2小節ごとに弦が駆け上がる。
  Bridge  Bb C Am Dm Bb Gm Ab G
          半分の速さに感じるノリ。合唱とホルンの長い旋律。Ab（半音のずれ）から G へ。
  Turn    Fm Ab G G7        ティンパニとスネアのロール、弦の駆け上がりで頭の Cm へ戻る。
Run:  python3 tools/music/boss.py
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (Song, add_line, main, midi_of, nearest,  # noqa: E402
                    parse_line, parse_progression, phrase_arcs, voice_lead)

SECTIONS = [("Intro", 0, 4), ("A", 4, 8), ("B", 12, 8), ("C", 20, 8), ("Bridge", 28, 8), ("Turn", 36, 4)]
A_CH = ["Cm", "Ab", "Bb", "Cm", "Cm", "Ab", "Fm", "G"]
CHORDS = (["Cm", "Cm", "Ab", "G"] + A_CH
          + ["Ab", "Bb", "Gm", "Cm", "Ab", "Bb", "G", "G7"]
          + ["Dm", "Bb", "C", "Dm", "Dm", "Bb", "Gm", "A"]
          + ["Bb", "C", "Am", "Dm", "Bb", "Gm", "Ab", "G"]
          + ["Fm", "Ab", "G", "G7"])

THEME = [
    "G4:1 C5:.5 D5:.5 Eb5:1.5 D5:.5",
    "C5:1 Ab4:1 C5:.5 Eb5:.5 Ab5:1",
    "F5:1.5 D5:.5 Bb4:1 D5:1",
    "C5:3 r:1",
    "G4:.5 C5:.5 Eb5:.5 G5:.5 G5:1 F5:.5 Eb5:.5",
    "Eb5:1 C5:1 Ab4:1 C5:1",
    "F5:1 Ab5:1 C6:1.5 Ab5:.5",
    "B5:2 G5:1 D5:1",
]
SONG_B = [
    "Eb5:2 C5:1 Ab4:1",
    "D5:2 F5:1 Bb5:1",
    "Bb5:2 G5:1 D5:1",
    "Eb5:4",
    "C6:2 Ab5:1 Eb5:1",
    "D6:2 Bb5:1 F5:1",
    "D6:1.5 B5:.5 G5:1 D5:1",
    "F5:1 G5:1 B5:1 D6:1",
]
BRIDGE = ["D5:4", "E5:4", "C5:4", "D5:2 F5:2", "D5:4", "Bb4:4", "C5:2 Eb5:2", "D5:2 B4:2"]
SEC_DYN = {"Intro": 0.95, "A": 1.0, "B": 0.9, "C": 1.1, "Bridge": 0.85, "Turn": 1.05}
SCALE = {0: [0, 2, 3, 5, 7, 8, 11], 2: [2, 4, 5, 7, 9, 10, 1]}   # C / D の和声的短音階


def build():
    song = Song("boss", bpm=150, bars=40, beats_per_bar=4, seed=41, sections=SECTIONS)
    tpt = song.track("Trumpets", 0, 56, pan=58, reverb=60, role="melody", range=(55, 86))
    horn = song.track("Horns", 1, 60, pan=46, reverb=70, role="melody", range=(41, 79))
    tbn = song.track("Trombones", 2, 57, pan=74, reverb=58, range=(40, 72))
    vln = song.track("Strings", 3, 48, pan=40, reverb=66, role="melody", range=(55, 100))
    low = song.track("LowStrings", 4, 48, pan=70, reverb=48, range=(28, 60))
    trem = song.track("TremStr", 5, 44, pan=84, reverb=72, range=(52, 88))
    choir = song.track("Choir", 6, 52, pan=64, reverb=90, range=(52, 79))
    timp = song.track("Timpani", 7, 47, pan=60, reverb=62, range=(38, 57))
    drums = song.track("Drums", 9, 48, pan=64, reverb=50, role="drums")

    bs = song.bar_start
    prog = parse_progression(CHORDS, 4)

    def sec_of(bar):
        return next(n for n, b0, nb in SECTIONS if b0 <= bar < b0 + nb)

    def place(track, bars, b0, vel, transpose=0, **kw):
        add_line(track, parse_line(bars, 4, transpose=transpose), bs(b0), vel, **kw)

    def key_of(bar):
        return 2 if 20 <= bar < 32 else 0

    def run_up(track, start, key, lo, n=8, vel=80, step=0.25):
        """lo（MIDI）から音階を n 音、16分で駆け上がる。"""
        scale = SCALE[key]
        p = lo
        while p % 12 not in scale:
            p += 1
        for i in range(n):
            track.note(start + i * step, step * 0.9, p, vel + 3 * i, jitter=0.003)
            k = scale.index(p % 12)
            nxt = scale[(k + 1) % 7]
            p += (nxt - p % 12) % 12 or 12

    # ---------------- 旋律
    place(tpt, THEME, 4, 96, accent=12, lag=0.004)
    place(horn, THEME, 4, 84, transpose=-12, accent=10)
    place(vln, SONG_B, 12, 88, legato=0.98, accent=6)
    place(vln, SONG_B, 12, 72, transpose=-12, legato=0.98, accent=6)
    place(tpt, THEME, 20, 104, transpose=2, accent=12, lag=0.004)
    place(horn, THEME, 20, 94, transpose=-10, accent=12)
    place(vln, THEME, 20, 80, transpose=14, legato=0.9, accent=8)
    place(horn, BRIDGE, 28, 88, legato=0.98, accent=4)
    tpt.cc(0, 11, 104)
    phrase_arcs(tpt, bs(4), 32, 100, 122)
    phrase_arcs(tpt, bs(20), 32, 104, 127)
    horn.cc(0, 11, 104)
    phrase_arcs(horn, bs(28), 32, 86, 118, phrase=16)
    vln.cc(0, 11, 108)
    phrase_arcs(vln, bs(12), 32, 92, 124, phrase=16)

    # ---------------- 弦の駆け上がり（Intro・C は2小節ごと、Turn は毎小節、A の終わり）
    for bar in (0, 1, 2, 3, 11, 21, 23, 25, 27, 36, 37, 38, 39):
        key = key_of(bar)
        ch = next(c for t, _, c in prog if song.bar_of(t)[0] == bar)
        run_up(vln, bs(bar) + 2, key, nearest(ch.root, 58, 55, 66), n=8, vel=74 if bar < 36 else 82)

    # ---------------- 低弦：A・C は8分の刻み、B・Bridge は2分、Intro・Turn は全音符
    prev = 36
    for start, dur, ch in prog:
        bar, _ = song.bar_of(start)
        sec = sec_of(bar)
        root = nearest(ch.bass, prev, 31, 43)
        prev = root
        fifth = root + 7
        k = SEC_DYN[sec]
        if sec in ("A", "C"):
            shape = [root, root, fifth, root, root + 12, root, fifth, root]
            for j, p in enumerate(shape):
                low.note(start + j * 0.5, 0.36, p, (104 if j in (0, 4) else 84) * k, jitter=0.003)
        elif sec in ("B", "Bridge"):
            low.note(start, 1.9, root, 86 * k)
            low.note(start + 2, 1.9, root if sec == "Bridge" else fifth, 78 * k)
        else:
            low.note(start, 3.9, root, 96 * k)
            low.note(start, 3.9, root + 12, 80 * k)
    low.cc(0, 11, 116)

    # ---------------- トロンボーン：A・C は打ち込み、B は持続、Intro・Turn は1拍目
    prevv = None
    for start, dur, ch in prog:
        bar, _ = song.bar_of(start)
        sec = sec_of(bar)
        v = voice_lead(ch, prevv, 3, 48, 67)
        prevv = v
        k = SEC_DYN[sec]
        hits = {"A": (0, 1.5, 3), "C": (0, 1.5, 3), "B": (0,), "Intro": (0, 3.5), "Turn": (0, 2.5), "Bridge": ()}[sec]
        for t in hits:
            d = 3.8 if sec == "B" else 0.6
            for p in v:
                tbn.note(start + t, d, p, (100 if t == 0 else 90) * k)
    tbn.cc(0, 11, 112)

    # ---------------- トレモロの弦と合唱：B・Bridge の和音
    prevv = None
    for start, dur, ch in prog:
        bar, _ = song.bar_of(start)
        sec = sec_of(bar)
        if sec not in ("B", "Bridge", "Turn"):
            prevv = None
            continue
        v = voice_lead(ch, prevv, 4, 55, 79)
        prevv = v
        for p in v:
            trem.note(start, dur + 0.02, p, 66 * SEC_DYN[sec], jitter=0.01)
            if sec == "Bridge":
                choir.note(start, dur + 0.02, p, 70, jitter=0.01)
    trem.cc(0, 11, 108)
    trem.ramp(bs(36), bs(40) - 0.25, 80, 124)
    choir.cc(0, 11, 100)
    choir.ramp(bs(28), bs(36), 70, 112, step=1)

    # ---------------- ティンパニ
    def tim(key_root, chord_root):
        return nearest(chord_root, key_root, 38, 52)
    for start, dur, ch in prog:
        bar, _ = song.bar_of(start)
        sec = sec_of(bar)
        r = tim(36 + key_of(bar), ch.root)
        f = tim(43 + key_of(bar), (ch.root + 7) % 12)
        if sec in ("A", "C"):
            timp.note(start, 0.5, r, 104 if bar in (4, 20) else 90)
            timp.note(start + 2, 0.5, f, 80)
        elif sec == "B":
            timp.note(start, 0.8, r, 76)
        elif sec == "Bridge" and bar % 2 == 1:
            timp.note(start, 1.0, r, 70)
    for b0, b1, p in ((0, 2, 43), (2, 4, 43), (36, 40, 43)):   # ロール（G）
        n = int((bs(b1) - bs(b0)) * 4)
        for i in range(n):
            timp.note(bs(b0) + i * 0.25, 0.25, p, 46 + 70 * i / n, jitter=0.003)
    timp.cc(0, 11, 112)

    # ---------------- 打楽器（オーケストラ）
    BD, SN, CR = 36, 38, 49
    d = drums
    for bar in range(40):
        s = bs(bar)
        sec = sec_of(bar)
        k = SEC_DYN[sec]
        if bar in (0, 4, 12, 20, 28):
            d.note(s, 2, CR, 100)
        if sec in ("A", "C"):
            for t in (0, 1.5, 2, 3.5):
                d.note(s + t, 0.3, BD, (106 if t == 0 else 88) * k)
            d.note(s + 1, 0.3, SN, 86 * k)
            d.note(s + 3, 0.3, SN, 92 * k)
            if bar % 4 == 3:
                for i in range(4):
                    d.note(s + 3 + i * 0.25, 0.2, SN, 70 + 8 * i, jitter=0.002)
        elif sec == "B":
            d.note(s, 0.3, BD, 90)
            d.note(s + 2, 0.3, BD, 80)
            d.note(s + 3, 0.3, SN, 76)
        elif sec == "Bridge":
            d.note(s, 0.3, BD, 80)
            if bar % 2:
                d.note(s + 2, 0.3, SN, 70)
        elif sec == "Turn":
            for i in range(16):
                d.note(s + i * 0.25, 0.2, SN, 54 + 2 * i + 4 * (bar - 36), jitter=0.002)
            d.note(s, 0.4, BD, 100)
        else:
            d.note(s, 0.4, BD, 96)
    d.cc(0, 11, 104)
    return song


if __name__ == "__main__":
    main(build(), keep_work="--keep" in sys.argv, loop_key="boss")
