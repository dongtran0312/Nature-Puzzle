#!/usr/bin/env python3
"""Sinh nhạc nền có giai điệu cho 10 chủ đề + menu bằng chương trình (CC0, D-025).

Mỗi bài: vòng hợp âm 4 hợp âm, đàn nền (pad), rải hợp âm (pluck), giai điệu kiểu chuông/sáo,
bass nhẹ và một lớp âm thanh thiên nhiên mỏng lấy từ tools/gen-audio.py. Mọi nốt ngân vượt
quá điểm cuối được cộng vòng lại vào đầu bài nên vòng lặp liền mạch.

Chạy: python3 tools/gen-music.py   (ghi đè assets/audio/music/*.ogg)
"""

import importlib.util
import os
import subprocess
import tempfile
import wave
import zlib

import numpy as np

HERE = os.path.dirname(__file__)
OUT = os.path.join(HERE, "..", "assets", "audio", "music")
SR = 32000

_spec = importlib.util.spec_from_file_location("gen_audio", os.path.join(HERE, "gen-audio.py"))
ga = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(ga)


def hz(n: float) -> float:
    return 440.0 * 2 ** ((n - 69) / 12)


MAJOR = [0, 2, 4, 5, 7, 9, 11]
MINOR = [0, 2, 3, 5, 7, 8, 10]

# key (MIDI gốc), giọng, nhịp, vòng hợp âm (bậc 0..6), âm sắc giai điệu, lớp thiên nhiên
SONGS = {
    "menu": dict(key=62, mode=MAJOR, bpm=84, prog=[0, 4, 5, 3], lead="bell", amb="menu", seed=1),
    "forest": dict(key=67, mode=MAJOR, bpm=88, prog=[0, 3, 4, 0], lead="flute", amb="forest", seed=2),
    "river": dict(key=65, mode=MAJOR, bpm=76, prog=[0, 5, 3, 4], lead="bell", amb="river", seed=3),
    "mountain": dict(key=62, mode=MAJOR, bpm=70, prog=[0, 4, 3, 0], lead="flute", amb="mountain", seed=4),
    "sea": dict(key=64, mode=MAJOR, bpm=72, prog=[0, 3, 5, 4], lead="bell", amb="sea", seed=5),
    "waterfall": dict(key=69, mode=MAJOR, bpm=92, prog=[0, 4, 5, 3], lead="pluck", amb="waterfall", seed=6),
    "flowers": dict(key=72, mode=MAJOR, bpm=96, prog=[0, 3, 0, 4], lead="bell", amb="flowers", seed=7),
    "desert": dict(key=62, mode=MINOR, bpm=74, prog=[0, 5, 6, 4], lead="flute", amb="desert", seed=8),
    "snow": dict(key=71, mode=MAJOR, bpm=66, prog=[0, 5, 3, 4], lead="bell", amb="snow", seed=9),
    "cave": dict(key=57, mode=MINOR, bpm=64, prog=[0, 5, 2, 6], lead="pluck", amb="cave", seed=10),
    "aurora": dict(key=66, mode=MINOR, bpm=60, prog=[0, 5, 3, 6], lead="bell", amb="aurora", seed=11),
}

BEATS_PER_CHORD = 8


def degree(cfg, d: int, octave: int = 0) -> int:
    m = cfg["mode"]
    return cfg["key"] + m[d % 7] + 12 * (d // 7 + octave)


def chord(cfg, root_deg: int):
    return [degree(cfg, root_deg + k) for k in (0, 2, 4)]


def env(n: int, a: float, decay: float, release: float = 0.05) -> np.ndarray:
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4)) * np.exp(-t * decay)
    r = int(release * SR)
    if r and n > r:
        e[-r:] *= np.linspace(1, 0, r)
    return e


def voice(kind: str, f: float, dur: float) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    if kind == "bell":
        s = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * f * 2 * t) + 0.12 * np.sin(2 * np.pi * f * 3.01 * t)
        return s * env(n, 0.004, 2.2, 0.3) * 0.5
    if kind == "flute":
        vib = 1 + 0.004 * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t * 3)
        ph = 2 * np.pi * np.cumsum(f * vib) / SR
        s = np.sin(ph) + 0.18 * np.sin(2 * ph) + 0.06 * np.sin(3 * ph)
        a = np.minimum(1, t / 0.06)
        rel = np.ones(n)
        r = int(min(0.25, dur * 0.4) * SR)
        rel[-r:] = np.linspace(1, 0, r)
        return s * a * rel * np.exp(-t * 0.35) * 0.42
    if kind == "pluck":
        s = sum(np.sin(2 * np.pi * f * h * t) * (0.6**(h - 1)) * np.exp(-t * (3 + h * 1.5)) for h in range(1, 6))
        return s * env(n, 0.003, 0.0, 0.05) * 0.45
    if kind == "pad":
        det = [0.996, 1.0, 1.004]
        s = sum(np.sin(2 * np.pi * f * d * t) + 0.25 * np.sin(2 * np.pi * 2 * f * d * t) for d in det) / 3
        a = np.minimum(1, t / 0.9)
        rel = np.ones(n)
        r = int(min(1.2, dur * 0.5) * SR)
        rel[-r:] = np.linspace(1, 0, r)
        return s * a * rel * 0.16
    if kind == "bass":
        s = np.sin(2 * np.pi * f * t) + 0.2 * np.sin(2 * np.pi * 2 * f * t)
        return s * env(n, 0.01, 1.4, 0.1) * 0.38
    raise ValueError(kind)


def add(buf: np.ndarray, x: np.ndarray, at: float, pan: float):
    """Cộng nốt vào bộ đệm stereo, phần vượt cuối vòng lặp quay lại đầu."""
    i = int(at * SR) % buf.shape[1]
    gl = np.sqrt(0.5 * (1 - pan))
    gr = np.sqrt(0.5 * (1 + pan))
    n = len(x)
    end = min(n, buf.shape[1] - i)
    buf[0, i : i + end] += x[:end] * gl
    buf[1, i : i + end] += x[:end] * gr
    if end < n:
        rest = x[end:]
        buf[0, : len(rest)] += rest * gl
        buf[1, : len(rest)] += rest * gr


def melody(cfg, rng, beats: int):
    """Giai điệu ngũ cung, câu 2 nhịp hỏi / 2 nhịp đáp, bám nốt trong hợp âm ở phách mạnh."""
    penta = [0, 1, 2, 4, 5] if cfg["mode"] is MAJOR else [0, 2, 3, 4, 6]
    notes = []
    b = 0.0
    pos = 2
    rhythm_bank = [[1, 1, 2], [0.5, 0.5, 1, 2], [2, 1, 1], [1, 0.5, 0.5, 2], [3, 1], [1, 1, 1, 1]]
    while b < beats:
        bar_chord = cfg["prog"][int(b // BEATS_PER_CHORD) % 4]
        phrase = rhythm_bank[rng.integers(len(rhythm_bank))]
        for k, d in enumerate(phrase):
            if b >= beats:
                break
            if k == 0:
                target = [bar_chord, bar_chord + 2, bar_chord + 4]
                deg = target[rng.integers(3)]
            else:
                pos = int(np.clip(pos + rng.choice([-1, -1, 1, 1, 2, -2, 0]), 0, len(penta) * 2 - 1))
                deg = penta[pos % len(penta)] + 7 * (pos // len(penta))
            if rng.random() < 0.12 and k > 0:
                b += d
                continue
            notes.append((b, d, degree(cfg, deg, 1)))
            b += d
        b += rng.choice([0, 0, 1, 2])
    return notes


def make_song(name: str, cfg) -> np.ndarray:
    rng = np.random.default_rng(1000 + cfg["seed"])
    spb = 60 / cfg["bpm"]
    beats = BEATS_PER_CHORD * len(cfg["prog"]) * 2  # hai lượt vòng hợp âm, giai điệu khác nhau
    L = beats * spb
    buf = np.zeros((2, int(L * SR)))

    for ci, root in enumerate(cfg["prog"] * 2):
        t0 = ci * BEATS_PER_CHORD * spb
        ch = chord(cfg, root)
        for k, n in enumerate(ch):
            add(buf, voice("pad", hz(n), BEATS_PER_CHORD * spb + 1.0), t0, (-0.3, 0, 0.3)[k])
        add(buf, voice("bass", hz(degree(cfg, root, -2)), spb * 3.5), t0, 0)
        add(buf, voice("bass", hz(degree(cfg, root + 4, -2)), spb * 3.5), t0 + 4 * spb, 0)
        arp = [ch[0], ch[1], ch[2], ch[1] + 12, ch[2], ch[1], ch[0] + 12, ch[2]]
        for k in range(BEATS_PER_CHORD * 2):
            if rng.random() < 0.18:
                continue
            n = arp[k % len(arp)]
            add(buf, voice("pluck", hz(n), spb * 1.5) * 0.55, t0 + k * spb / 2, -0.45)

    for b, d, n in melody(cfg, rng, beats):
        add(buf, voice(cfg["lead"], hz(n), max(d * spb, 0.25) + 0.6), b * spb, 0.35)

    # Lớp thiên nhiên mỏng: dựng ở 22 050 Hz rồi nội suy sang SR, lặp đủ độ dài.
    amb_src = ga.make_music(cfg["amb"], ga.THEMES[cfg["amb"]])
    x_old = np.arange(len(amb_src)) / ga.SR
    tt = (np.arange(buf.shape[1]) / SR) % (len(amb_src) / ga.SR)
    amb = np.interp(tt, x_old, amb_src)
    buf += amb * 0.22

    # Nén nhẹ rồi chuẩn hoá về đỉnh -1 dB.
    buf = np.tanh(buf * 1.6) / np.tanh(1.6)
    buf *= 0.89 / (np.max(np.abs(buf)) + 1e-9)
    return buf


def write_ogg(path: str, x: np.ndarray):
    pcm = (np.clip(x.T, -1, 1) * 32767).astype(np.int16)
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        with wave.open(tmp.name, "wb") as w:
            w.setnchannels(2)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes(pcm.tobytes())
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", tmp.name, "-c:a", "libvorbis", "-q:a", "3", path],
            check=True,
        )
    os.unlink(tmp.name)
    print(f"{os.path.basename(path)}: {x.shape[1] / SR:.1f}s, {os.path.getsize(path) // 1024} KB")


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, cfg in SONGS.items():
        write_ogg(os.path.join(OUT, f"{name}.ogg"), make_song(name, cfg))


if __name__ == "__main__":
    main()
