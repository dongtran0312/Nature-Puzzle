#!/usr/bin/env python3
"""Sinh nhạc nền ambient + hiệu ứng âm thanh bằng chương trình (CC0, SPEC §9.1).

- Nhạc: mọi thành phần tuần hoàn đúng theo độ dài vòng lặp (tần số = k / L, nhiễu sinh trong
  miền tần số) nên lặp liền mạch, không có tiếng "tách" ở điểm nối.
- Hiệu ứng: tổng hợp từ sóng sin/nhiễu có bao hình.
- Mã hoá OGG Vorbis bằng ffmpeg. Không ghi đè file đã có trừ khi dùng --force
  (để chủ dự án thay bằng file thật mà không bị chạy lại làm mất).

Chạy: python3 tools/gen-audio.py [--force]
"""

import os
import subprocess
import sys
import tempfile
import wave
import zlib

import numpy as np

ROOT = os.path.join(os.path.dirname(__file__), "..", "assets", "audio")
SR = 22050
LOOP_SEC = 32
FORCE = "--force" in sys.argv


def note(n: float) -> float:
    """Số MIDI → Hz."""
    return 440.0 * 2 ** ((n - 69) / 12)


def snap(freq: float, length: float) -> float:
    """Làm tròn tần số về bội của 1/L để vòng lặp khép kín."""
    return max(1, round(freq * length)) / length


def periodic_noise(rng, n: int, lo: float, hi: float, tilt: float = 0.0) -> np.ndarray:
    """Nhiễu tuần hoàn (chu kỳ n mẫu) lọc dải [lo, hi] Hz, nghiêng phổ theo f^-tilt."""
    freqs = np.fft.rfftfreq(n, 1 / SR)
    mag = ((freqs >= lo) & (freqs <= hi)).astype(float)
    with np.errstate(divide="ignore"):
        mag *= np.where(freqs > 0, freqs, 1) ** (-tilt / 2)
    # bờ mềm
    edge = np.clip((freqs - lo) / max(lo * 0.5, 1), 0, 1) * np.clip((hi * 1.5 - freqs) / (hi * 0.5), 0, 1)
    mag *= edge
    phase = rng.uniform(0, 2 * np.pi, len(freqs))
    x = np.fft.irfft(mag * np.exp(1j * phase), n)
    return x / (np.max(np.abs(x)) + 1e-9)


def lfo(t: np.ndarray, cycles: int, phase: float = 0.0) -> np.ndarray:
    """LFO 0..1 lặp đúng `cycles` lần trong vòng lặp."""
    return 0.5 + 0.5 * np.sin(2 * np.pi * cycles * t / LOOP_SEC + phase)


def pad(t: np.ndarray, notes, rng, bright: float = 0.3) -> np.ndarray:
    out = np.zeros_like(t)
    for i, n in enumerate(notes):
        for det in (-0.06, 0.06):
            f = snap(note(n + det), LOOP_SEC)
            ph = rng.uniform(0, 2 * np.pi)
            tone = np.sin(2 * np.pi * f * t + ph)
            tone += bright * np.sin(2 * np.pi * snap(f * 2, LOOP_SEC) * t + ph) * 0.5
            out += tone * (0.6 + 0.4 * lfo(t, 1 + i % 3, ph))
    return out / (len(notes) * 2)


def events(t: np.ndarray, rng, count: int, make, margin: float = 1.5) -> np.ndarray:
    """Rải sự kiện ngắn (tiếng chim, giọt nước…) — không vắt qua điểm nối vòng lặp."""
    out = np.zeros_like(t)
    for _ in range(count):
        start = rng.uniform(0.2, LOOP_SEC - margin)
        clip = make(rng)
        i0 = int(start * SR)
        i1 = min(len(out), i0 + len(clip))
        out[i0:i1] += clip[: i1 - i0]
    return out


def chirp(rng):
    d = rng.uniform(0.08, 0.18)
    tt = np.arange(int(d * SR)) / SR
    f0 = rng.uniform(2500, 4200)
    f = f0 + rng.uniform(-900, 900) * tt / d
    env = np.sin(np.pi * tt / d) ** 2
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * env
    reps = rng.integers(1, 4)
    gap = np.zeros(int(0.06 * SR))
    return np.concatenate([np.concatenate([s, gap]) for _ in range(reps)]) * 0.5


def drip(rng):
    d = 0.6
    tt = np.arange(int(d * SR)) / SR
    f = rng.uniform(900, 1700) * (1 + 0.6 * np.exp(-tt * 40))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 9) * 0.6


def bell(rng, base=None):
    d = 2.5
    tt = np.arange(int(d * SR)) / SR
    f = base or note(rng.choice([79, 81, 84, 86, 88, 91]))
    s = sum(a * np.sin(2 * np.pi * f * m * tt) for m, a in ((1, 1), (2.76, 0.4), (5.4, 0.2)))
    return s * np.exp(-tt * 2.2) * np.minimum(1, tt * 200) * 0.35


THEMES = {
    # pad notes, noise (lo, hi, tilt, gain, lfo cycles), events
    "menu": dict(notes=[57, 64, 69, 71, 76], noise=(200, 3000, 1.0, 0.10, 2), ev=("bell", 6)),
    "forest": dict(notes=[55, 62, 67, 71, 74], noise=(300, 5000, 1.0, 0.16, 3), ev=("chirp", 14)),
    "river": dict(notes=[57, 64, 69, 73, 76], noise=(150, 6000, 0.6, 0.35, 8), ev=("drip", 6)),
    "mountain": dict(notes=[50, 57, 62, 64, 69], noise=(80, 1500, 1.6, 0.30, 2), ev=("chirp", 3)),
    "sea": dict(notes=[52, 59, 64, 66, 71], noise=(80, 4000, 1.2, 0.55, 4), ev=None),
    "waterfall": dict(notes=[53, 60, 65, 69, 72], noise=(100, 8000, 0.4, 0.45, 1), ev=None),
    "flowers": dict(notes=[60, 64, 67, 71, 74], noise=(800, 6000, 1.0, 0.06, 2), ev=("bell", 10)),
    "desert": dict(notes=[50, 57, 58, 62, 65], noise=(100, 2500, 1.4, 0.35, 3), ev=None),
    "snow": dict(notes=[59, 66, 71, 73, 78], noise=(500, 7000, 0.8, 0.10, 2), ev=("bell", 8)),
    "cave": dict(notes=[45, 52, 57, 60, 64], noise=(60, 800, 1.8, 0.18, 1), ev=("drip", 12)),
    "aurora": dict(notes=[61, 68, 73, 75, 80], noise=(2000, 9000, 0.5, 0.05, 4), ev=("bell", 5)),
}

EVENT = {"chirp": chirp, "drip": drip, "bell": bell}


def make_music(name: str, cfg) -> np.ndarray:
    rng = np.random.default_rng(zlib.crc32(name.encode()))
    n = LOOP_SEC * SR
    t = np.arange(n) / SR
    x = pad(t, cfg["notes"], rng) * 0.55
    lo, hi, tilt, gain, cyc = cfg["noise"]
    nz = periodic_noise(rng, n, lo, hi, tilt)
    x += nz * gain * (0.55 + 0.45 * lfo(t, cyc))
    if cfg["ev"]:
        kind, count = cfg["ev"]
        x += events(t, rng, count, EVENT[kind]) * 0.5
    return x / (np.max(np.abs(x)) + 1e-9) * 0.7


def env_adsr(n, a=0.005, r=0.08):
    tt = np.arange(n) / SR
    d = n / SR
    return np.minimum(1, tt / a) * np.clip((d - tt) / r, 0, 1)


def tone(freqs, d, decay=8.0, kind="sin"):
    tt = np.arange(int(d * SR)) / SR
    f = np.interp(tt, np.linspace(0, d, len(freqs)), freqs)
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) if kind == "sin" else np.sign(np.sin(ph)) * 0.3
    return s * np.exp(-tt * decay) * env_adsr(len(tt))


def seq(*parts, gap=0.0):
    out = []
    for p in parts:
        out += [p, np.zeros(int(gap * SR))]
    return np.concatenate(out)


def make_sfx():
    rng = np.random.default_rng(7)
    click_noise = lambda d, lo, hi: periodic_noise(rng, int(d * SR), lo, hi) * np.exp(  # noqa: E731
        -np.arange(int(d * SR)) / SR * 60
    )
    return {
        "pickup": tone([500, 760], 0.09, 18) * 0.7,
        "snap": tone([1300, 1250], 0.12, 30) * 0.6 + click_noise(0.12, 2000, 8000) * 0.4,
        "drop": tone([300, 220], 0.12, 22) * 0.6,
        "rotate": click_noise(0.07, 1500, 6000) * 0.5 + tone([900, 1100], 0.07, 40) * 0.3,
        "preview": tone([600, 900, 1200], 0.25, 6) * 0.4,
        "tick": tone([2000], 0.05, 70) * 0.6,
        "win": seq(*(tone([note(n)], 0.35, 4) for n in (72, 76, 79, 84)), gap=0.02) * 0.5,
        "lose": seq(*(tone([note(n)], 0.4, 4) for n in (67, 63, 60)), gap=0.03) * 0.45,
        "unlock": seq(tone([note(79)], 0.18, 6), tone([note(84)], 0.18, 6), bell(rng, note(91))) * 0.5,
        "button": tone([1000], 0.04, 60) * 0.5,
    }


def write_ogg(path: str, x: np.ndarray, quality: float):
    if os.path.exists(path) and not FORCE:
        print("skip (đã có)", os.path.relpath(path, ROOT))
        return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    pcm = (np.clip(x, -1, 1) * 32767).astype(np.int16)
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        with wave.open(tmp.name, "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes(pcm.tobytes())
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", tmp.name, "-c:a", "libvorbis", "-q:a", str(quality), path],
            check=True,
        )
    os.unlink(tmp.name)
    print(f"{os.path.relpath(path, ROOT)}: {os.path.getsize(path) // 1024} KB")


def main():
    for name, cfg in THEMES.items():
        write_ogg(os.path.join(ROOT, "music", f"{name}.ogg"), make_music(name, cfg), 2)
    for name, x in make_sfx().items():
        write_ogg(os.path.join(ROOT, "sfx", f"{name}.ogg"), x, 4)


if __name__ == "__main__":
    main()
