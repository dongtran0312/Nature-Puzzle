#!/usr/bin/env python3
"""Sinh nhạc nền theo chủ đề cho Nature Puzzle bằng chương trình (CC0, D-029).

Mỗi chủ đề có cách phối riêng: nhịp, giọng, thang âm, nhạc cụ giai điệu, kiểu đệm, bộ gõ và lớp
âm thanh thiên nhiên. Bài dài 16 ô nhịp theo cấu trúc A (thưa) → A' → B (đầy đủ) → A'' rồi lặp.
Mọi hiệu ứng (vọng, vang) đều cộng vòng trên bộ đệm tuần hoàn nên điểm nối lặp liền mạch.

Chạy:
  python3 tools/gen-music.py                 # ghi assets/audio/music/*.ogg
  python3 tools/gen-music.py --preview DIR   # thêm bản mp3 vào DIR để nghe thử
  python3 tools/gen-music.py forest sea      # chỉ vài bài
"""

import importlib.util
import os
import subprocess
import sys
import tempfile
import wave

import numpy as np

HERE = os.path.dirname(__file__)
OUT = os.path.join(HERE, "..", "assets", "audio", "music")
SR = 32000
TAU = 2 * np.pi

_spec = importlib.util.spec_from_file_location("gen_audio", os.path.join(HERE, "gen-audio.py"))
ga = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(ga)


def hz(n):
    return 440.0 * 2 ** ((float(n) - 69) / 12)


SCALES = {
    "major": [0, 2, 4, 5, 7, 9, 11],
    "minor": [0, 2, 3, 5, 7, 8, 10],
    "dorian": [0, 2, 3, 5, 7, 9, 10],
    "lydian": [0, 2, 4, 6, 7, 9, 11],
    "mixolydian": [0, 2, 4, 5, 7, 9, 10],
    "hijaz": [0, 1, 4, 5, 7, 8, 10],
}

# ---------------------------------------------------------------- nhạc cụ


def _t(dur):
    return np.arange(max(0, int(dur * SR))) / SR


def _rel(x, sec):
    r = min(len(x), int(sec * SR))
    if r > 0:
        x[-r:] *= np.linspace(1, 0, r) ** 1.5
    return x


def karplus(f, n, rng, bright, damp):
    """Dây gảy Karplus–Strong, tính theo từng chu kỳ cho nhanh."""
    p = max(2, int(round(SR / f)))
    buf = rng.uniform(-1, 1, p)
    out = np.empty(n)
    for k in range(0, n, p):
        m = min(p, n - k)
        out[k : k + m] = buf[:m]
        buf = damp * (bright * buf + (1 - bright) * np.roll(buf, -1))
    return out


def inst(kind, f, dur, vel=1.0, rng=None):
    t = _t(dur)
    if len(t) == 0:
        return t
    rng = rng if rng is not None else np.random.default_rng(int(f * 10))
    if kind == "epiano":
        s = np.sin(TAU * f * t + 0.6 * np.sin(TAU * f * t) * np.exp(-t * 3))
        s += 0.25 * np.sin(TAU * 2 * f * t) * np.exp(-t * 4)
        e = np.minimum(1, t / 0.004) * np.exp(-t * 1.6)
        return _rel(s * e * 0.5 * vel, 0.15)
    if kind == "piano":
        s = sum(
            (0.55**k) * np.sin(TAU * f * (k + 1) * (1 + 0.0004 * k * k) * t) * np.exp(-t * (1.2 + k * 0.9))
            for k in range(6)
        )
        e = np.minimum(1, t / 0.003)
        return _rel(s * e * 0.42 * vel, 0.2)
    if kind == "marimba":
        s = np.sin(TAU * f * t) + 0.35 * np.sin(TAU * f * 3.95 * t) * np.exp(-t * 18)
        e = np.minimum(1, t / 0.002) * np.exp(-t * 5.5)
        return _rel(s * e * 0.6 * vel, 0.05)
    if kind in ("musicbox", "glock", "celesta"):
        ratios = {"musicbox": (1, 3.0, 5.4), "glock": (1, 2.76, 5.4), "celesta": (1, 2.0, 4.0)}[kind]
        dec = {"musicbox": 2.6, "glock": 2.0, "celesta": 3.2}[kind]
        s = sum(a * np.sin(TAU * f * r * t) * np.exp(-t * dec * r**0.5) for r, a in zip(ratios, (1, 0.32, 0.12)))
        e = np.minimum(1, t / 0.0015)
        return _rel(s * e * 0.42 * vel, 0.1)
    if kind in ("harp", "guitar", "oud", "pizz", "guitar_warm", "harp_soft"):
        bright = {"harp": 0.5, "guitar": 0.5, "oud": 0.45, "pizz": 0.5, "guitar_warm": 0.28, "harp_soft": 0.32}[kind]
        damp = {"harp": 0.996, "guitar": 0.994, "oud": 0.99, "pizz": 0.975, "guitar_warm": 0.997, "harp_soft": 0.997}[kind]
        out = karplus(f, len(t), rng, bright, damp ** (1.0))
        if kind == "oud":
            out += 0.3 * np.sin(TAU * f * 2 * t) * np.exp(-t * 6)
        e = np.minimum(1, t / 0.002)
        return _rel(out * e * 0.55 * vel, 0.08)
    if kind in ("flute", "bamboo"):
        vib = 1 + 0.005 * np.sin(TAU * 5.3 * t) * np.minimum(1, t * 2.5)
        ph = TAU * np.cumsum(f * vib) / SR
        s = np.sin(ph) + 0.12 * np.sin(2 * ph) + (0.08 if kind == "bamboo" else 0.03) * np.sin(3 * ph)
        breath = np.convolve(rng.normal(0, 1, len(t)), np.ones(6) / 6, "same") * (0.10 if kind == "bamboo" else 0.05)
        a = np.minimum(1, t / (0.05 if kind == "bamboo" else 0.08))
        x = (s + breath) * a * np.exp(-t * 0.25) * 0.38 * vel
        return _rel(x, min(0.25, dur * 0.4))
    if kind in ("pad", "strings", "warmpad"):
        det = (0.993, 1.0, 1.007)
        nh = {"pad": 4, "strings": 8, "warmpad": 3}[kind]
        s = np.zeros(len(t))
        for d in det:
            for h in range(1, nh + 1):
                s += np.sin(TAU * f * d * h * t + h) / (h**1.15)
        s /= 3 * 1.6
        atk = {"pad": 1.2, "strings": 0.5, "warmpad": 1.6}[kind]
        a = np.minimum(1, t / atk)
        return _rel(s * a * 0.11 * vel, min(1.4, dur * 0.5))
    if kind == "dantranh":
        # Dây gảy kiểu đàn tranh: Karplus–Strong + nhấn nhẹ (vuốt cao độ lên ở đầu nốt).
        out = karplus(f, len(t), rng, 0.36, 0.997)
        bend = 1 + 0.03 * np.exp(-t * 18) * np.sin(TAU * 5 * t) - 0.02 * np.exp(-t * 30)
        ph = TAU * np.cumsum(f * bend) / SR
        out = out * 0.6 + 0.5 * np.sin(ph) * np.exp(-t * 2.2)
        e = np.minimum(1, t / 0.002)
        return _rel(out * e * 0.5 * vel, 0.1)
    if kind == "kalimba":
        s = np.sin(TAU * f * t) + 0.18 * np.sin(TAU * f * 5.4 * t) * np.exp(-t * 14)
        e = np.minimum(1, t / 0.002) * np.exp(-t * 2.8)
        return _rel(s * e * 0.55 * vel, 0.1)
    if kind == "strings_lead":
        vib = 1 + 0.004 * np.sin(TAU * 5.0 * t) * np.minimum(1, t * 2)
        ph = TAU * np.cumsum(f * vib) / SR
        s = sum(np.sin(h * ph + h) / h**1.3 for h in range(1, 7))
        a = np.minimum(1, t / 0.14)
        return _rel(s * a * 0.2 * vel, min(0.5, dur * 0.4))
    if kind == "bass":
        s = np.sin(TAU * f * t) + 0.25 * np.sin(TAU * 2 * f * t) + 0.08 * np.sin(TAU * 3 * f * t)
        e = np.minimum(1, t / 0.008) * np.exp(-t * 1.1)
        return _rel(s * e * 0.42 * vel, 0.08)
    if kind == "synthbell":
        s = np.sin(TAU * f * t + 1.8 * np.sin(TAU * f * 3.5 * t) * np.exp(-t * 2.5))
        e = np.minimum(1, t / 0.003) * np.exp(-t * 1.3)
        return _rel(s * e * 0.32 * vel, 0.3)
    raise ValueError(kind)


def drum(kind, rng, vel=1.0):
    if kind == "kick":
        t = _t(0.35)
        f = 48 + 90 * np.exp(-t * 30)
        return np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t * 9) * 0.9 * vel
    if kind == "tom":  # trống tay trầm
        t = _t(0.4)
        f = 110 + 60 * np.exp(-t * 25)
        return np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t * 8) * 0.7 * vel
    if kind == "tek":  # tiếng gõ mép trống
        t = _t(0.12)
        f = 420 + 200 * np.exp(-t * 60)
        n = rng.normal(0, 1, len(t)) * 0.4
        return (np.sin(TAU * np.cumsum(f) / SR) + n) * np.exp(-t * 35) * 0.45 * vel
    if kind == "shaker":
        t = _t(0.09)
        n = rng.normal(0, 1, len(t))
        n = n - np.convolve(n, np.ones(4) / 4, "same")
        return n * np.minimum(1, t / 0.01) * np.exp(-t * 45) * 0.22 * vel
    if kind == "hat":
        t = _t(0.06)
        n = rng.normal(0, 1, len(t))
        n = n - np.convolve(n, np.ones(3) / 3, "same")
        return n * np.exp(-t * 80) * 0.16 * vel
    if kind == "rim":
        t = _t(0.06)
        return np.sin(TAU * 1700 * t) * np.exp(-t * 90) * 0.25 * vel
    if kind == "bells":  # chuông xe trượt tuyết
        t = _t(0.25)
        s = sum(np.sin(TAU * f * t) for f in (2600, 3150, 4100))
        n = rng.normal(0, 1, len(t)) * 0.3
        return (s / 3 + n) * np.exp(-t * 18) * 0.12 * vel
    raise ValueError(kind)


# ---------------------------------------------------------------- âm thanh thiên nhiên (tuần hoàn)


def band_noise(rng, n, lo, hi, tilt=1.0):
    """Nhiễu dải tần tuần hoàn (tạo trong miền tần số nên lặp liền mạch)."""
    spec = rng.normal(0, 1, n // 2 + 1) + 1j * rng.normal(0, 1, n // 2 + 1)
    fr = np.fft.rfftfreq(n, 1 / SR)
    g = np.clip((fr - lo * 0.5) / (lo * 0.5 + 1e-9), 0, 1) * np.clip((hi * 1.5 - fr) / (hi * 0.5), 0, 1)
    g *= np.where(fr > 0, fr, 1) ** (-tilt / 2)
    x = np.fft.irfft(spec * g, n)
    return x / (np.std(x) + 1e-9)


def periodic_env(n, cycles, sharp=2.0, phase=0.0):
    t = np.arange(n) / n
    return (0.5 + 0.5 * np.sin(TAU * (cycles * t + phase))) ** sharp


def amb_stream(rng, n):
    """Suối: nước chảy liên tục + tiếng róc rách (bọt nước nhỏ)."""
    x = band_noise(rng, n, 400, 5000, 1.2) * 0.25 * (0.7 + 0.3 * periodic_env(n, 7, 1.0))
    for _ in range(int(n / SR * 9)):
        d = rng.uniform(0.03, 0.08)
        t = _t(d)
        f0 = rng.uniform(350, 900)
        f = f0 * (1 + 1.8 * t / d)
        b = np.sin(TAU * np.cumsum(f) / SR) * np.sin(np.pi * t / d) ** 2 * rng.uniform(0.08, 0.2)
        i = rng.integers(n)
        idx = (i + np.arange(len(b))) % n
        x[idx] += b
    return x


def amb_ocean(rng, n, bar_sec):
    """Biển: sóng dâng – vỗ – rút theo từng 2 ô nhịp, thêm tiếng bọt sóng."""
    cycles = max(1, round(n / SR / (2 * bar_sec)))
    body = band_noise(rng, n, 120, 2500, 1.4) * periodic_env(n, cycles, 3.0)
    foam = band_noise(rng, n, 2000, 7000, 0.6) * periodic_env(n, cycles, 8.0, 0.04) * 0.35
    return (body + foam) * 0.5


def amb_falls(rng, n):
    """Thác: tiếng nước đổ ầm ầm, dày, hơi thay đổi."""
    low = band_noise(rng, n, 60, 900, 1.6) * (0.85 + 0.15 * periodic_env(n, 5, 1.0))
    mid = band_noise(rng, n, 600, 5000, 0.8) * 0.45 * (0.8 + 0.2 * periodic_env(n, 9, 1.0, 0.3))
    return (low + mid) * 0.45


def water_drop(rng, radius_mm):
    """Một giọt nước rơi xuống vũng (D-029).

    Tiếng "tách" không đến từ cú chạm mà từ bọt khí bị nhốt dưới mặt nước dao động
    (Phillips và cộng sự, Scientific Reports 2018). Mô hình van den Doel (Moss và cộng sự,
    "Sounding Liquids"): f0 = 3 / r (Hz, r tính bằng mét), p(t) = r·sin(2π f(t) t)·e^(−β t),
    β = π·f0·δ, và cao độ TĂNG dần: f(t) = f0·(1 + ξ·β·t) với ξ ≈ 0,1.
    """
    r = radius_mm / 1000
    f0 = 3.0 / r
    delta = 0.014 + 0.011 * rng.uniform(0.8, 1.2)  # bức xạ ≈ 0,014 + nhiệt
    beta = np.pi * f0 * delta
    d = min(0.25, 7 / beta)
    t = _t(d)
    f = f0 * (1 + 0.1 * beta * t)
    x = np.sin(TAU * np.cumsum(f) / SR) * np.exp(-beta * t)
    x *= np.minimum(1, t / 0.0008)  # bọt hình thành, không có tiếng "cộp" lúc chạm
    return x * radius_mm


def cave_reverb_ir(rng, seconds=2.2):
    """Đáp ứng xung của hang đá: vọng sớm rời rạc + đuôi vang dài, tối dần."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    tail = rng.normal(0, 1, n) * np.exp(-t / 0.55)
    tail = np.convolve(tail, np.ones(12) / 12, "same")  # vách đá hút bớt âm cao
    ir = tail * 0.5
    for d, g in ((0.043, 0.6), (0.097, 0.45), (0.161, 0.35), (0.238, 0.25), (0.331, 0.18)):
        ir[int(d * SR)] += g
    ir[0] = 1.0
    return ir


def amb_cave(rng, n):
    """Hang: gió hang trầm + giọt nước rơi xuống vũng, vang trong hang."""
    wind = band_noise(rng, n, 40, 350, 1.8) * 0.18 * (0.7 + 0.3 * periodic_env(n, 2, 1.0))
    drops = np.zeros(n)
    at = 0.0
    while at < n / SR:
        # Nhịp nhỏ giọt không đều; thỉnh thoảng một giọt nhỏ theo sau.
        size = rng.uniform(1.2, 2.6)
        x = water_drop(rng, size) * rng.uniform(0.5, 1.0)
        idx = (int(at * SR) + np.arange(len(x))) % n
        drops[idx] += x
        if rng.random() < 0.3:
            y = water_drop(rng, rng.uniform(0.7, 1.1)) * 0.5
            idx = (int((at + rng.uniform(0.12, 0.3)) * SR) + np.arange(len(y))) % n
            drops[idx] += y
        at += rng.uniform(0.7, 2.4)
    ir = cave_reverb_ir(rng)
    m = n  # tích chập vòng: đuôi vang cuối bài quay về đầu bài
    wet = np.fft.irfft(np.fft.rfft(drops, m) * np.fft.rfft(ir, m), m)
    drops = drops * 0.6 + wet * 0.35
    return wind + drops / (np.max(np.abs(drops)) + 1e-9) * 0.9


AMBIENCE = {"stream": amb_stream, "ocean": amb_ocean, "falls": amb_falls, "cave2": amb_cave}


def lowpass_loop(x, cutoff):
    """Lọc thông thấp êm (bậc 2) trong miền tần số: tuần hoàn nên điểm nối liền mạch."""
    n = x.shape[1]
    fr = np.fft.rfftfreq(n, 1 / SR)
    g = 1 / (1 + (fr / cutoff) ** 4)
    return np.fft.irfft(np.fft.rfft(x, axis=1) * g, n, axis=1)


# ---------------------------------------------------------------- bộ đệm vòng


class Loop:
    def __init__(self, seconds):
        self.n = int(round(seconds * SR))
        self.dry = np.zeros((2, self.n))
        self.wet = np.zeros((2, self.n))

    def add(self, x, at, pan=0.0, verb=0.25):
        if len(x) == 0:
            return
        if len(x) > self.n:
            x = x[: self.n]
        i = int(round(at * SR)) % self.n
        gl, gr = np.sqrt(0.5 * (1 - pan)), np.sqrt(0.5 * (1 + pan))
        end = min(len(x), self.n - i)
        for bus, g in ((self.dry, 1.0), (self.wet, verb)):
            if g <= 0:
                continue
            bus[0, i : i + end] += x[:end] * gl * g
            bus[1, i : i + end] += x[:end] * gr * g
            if end < len(x):
                rest = x[end:]
                bus[0, : len(rest)] += rest * gl * g
                bus[1, : len(rest)] += rest * gr * g

    def mix(self, delay_sec, delay_fb, room):
        out = self.dry.copy()
        wet = self.wet
        if delay_sec > 0:  # vọng chéo trái/phải, cộng vòng
            d = int(delay_sec * SR)
            g = 0.42
            for k in range(1, 6):
                out[0] += np.roll(wet[(k + 1) % 2], d * k) * g
                out[1] += np.roll(wet[k % 2], d * k) * g
                g *= delay_fb
        taps = [0.029, 0.037, 0.041, 0.053, 0.061, 0.071, 0.089, 0.113, 0.149, 0.193, 0.241, 0.307]
        for ch in range(2):  # vang thô: nhiều nhánh vọng ngắn, làm tối
            acc = np.zeros(self.n)
            for k, tap in enumerate(taps):
                acc += np.roll(wet[ch], int(tap * SR * room * (1.0 + 0.07 * ch))) * (0.82**k)
            acc = np.convolve(np.concatenate([acc[-8:], acc]), np.ones(8) / 8, "valid")[: self.n]
            out[ch] += acc * 0.28
        return out


# ---------------------------------------------------------------- sáng tác

# Bản thử cho Sông suối (chỉ dùng với --variants, không ghi vào game).
VARIANTS = {
    "river_a": dict(key=62, scale="major", bpm=76, meter=4, prog=[0, 5, 3, 4, 0, 5, 1, 4],
                    lead="piano", lead_oct=0, max_note=76, comp=None, arp="guitar_warm", arp_low=True,
                    pad="strings", bass="roots", drums="brush", amb="stream", amb_gain=0.1375,
                    delay=0.75, room=1.3, swing=0.08, lp=4200),
    "river_b": dict(key=60, scale="major", bpm=70, meter=4, prog=[0, 3, 4, 0, 5, 3, 1, 4],
                    lead="flute", lead_oct=1, max_note=74, comp=None, arp="guitar_warm", arp_low=True,
                    pad="warmpad", bass="roots", drums=None, amb="stream", amb_gain=0.1375,
                    delay=0.75, room=1.5, swing=0.06, lp=4000),
    "river_c": dict(key=60, scale="major", bpm=68, meter=4, prog=[0, 5, 3, 4, 0, 3, 5, 4],
                    lead="bamboo", lead_oct=1, max_note=76, comp=None, arp="dantranh", arp_low=True,
                    pad="warmpad", bass="roots", drums=None, amb="stream", amb_gain=0.1375,
                    delay=1.0, room=1.6, swing=0.0, lp=4200, penta=True),
}

THEMES = {
    "menu": dict(key=62, scale="major", bpm=100, meter=4, prog=[0, 4, 5, 3, 0, 4, 3, 4],
                 lead="epiano", comp="epiano_chords", arp="marimba", pad="pad", bass="pulse",
                 drums="pop_soft", amb="menu", delay=0.75, room=1.0, swing=0.0),
    "forest": dict(key=67, scale="major", bpm=92, meter=4, prog=[0, 3, 4, 0, 5, 3, 1, 4],
                   lead="flute", comp=None, arp="harp", pad="warmpad", bass="roots",
                   drums="folk", amb="forest", delay=0.75, room=1.2, swing=0.12),
    # Bản 3 người dùng chọn (21/12/2026): sáo trúc + đàn tranh, ngũ cung. Giữ hạt ngẫu nhiên
    # của bản thử để ra đúng giai điệu đã nghe.
    "river": dict(seed_name="river_c", key=60, scale="major", bpm=68, meter=4, prog=[0, 5, 3, 4, 0, 3, 5, 4],
                  lead="bamboo", lead_oct=1, max_note=76, comp=None, arp="dantranh", arp_low=True,
                  pad="warmpad", bass="roots", drums=None, amb="stream", amb_gain=0.1375,
                  delay=1.0, room=1.6, swing=0.0, lp=4200, penta=True),
    "mountain": dict(key=62, scale="mixolydian", bpm=76, meter=4, prog=[0, 6, 3, 0, 0, 6, 4, 0],
                     lead="bamboo", comp=None, arp="harp", pad="strings", bass="drone",
                     drums="taiko", amb="mountain", delay=1.0, room=1.6, swing=0.0, penta=True),
    "sea": dict(key=52, scale="major", bpm=60, meter=6, prog=[0, 3, 4, 0, 5, 3, 1, 4],
                lead="flute", lead_oct=1, max_note=74, comp=None, arp="guitar_warm", arp_low=True,
                pad="warmpad", bass="roots", drums=None, amb="ocean", amb_gain=0.75,
                delay=1.0, room=1.8, swing=0.0, lp=3800),
    "waterfall": dict(key=60, scale="major", bpm=88, meter=4, prog=[0, 4, 5, 3, 0, 4, 1, 4],
                      lead="kalimba", lead_oct=1, max_note=74, comp=None, arp="cascade8",
                      pad="warmpad", bass="roots", drums="brush", amb="falls", amb_gain=0.22, level_db=-3,
                      delay=0.75, room=1.4, swing=0.06, lp=4500),
    "flowers": dict(key=72, scale="major", bpm=132, meter=3, prog=[0, 3, 4, 0, 5, 1, 4, 4],
                    lead="musicbox", comp="pizz_waltz", arp=None, pad="pad", bass="waltz",
                    drums="waltz", amb="flowers", delay=1.0, room=1.0, swing=0.0),
    "desert": dict(key=62, scale="hijaz", bpm=92, meter=4, prog=[0, 0, 6, 0, 0, 3, 6, 0],
                   lead="oud", comp=None, arp="oud8", pad="warmpad", bass="drone",
                   drums="darbuka", amb="desert", delay=0.75, room=1.5, swing=0.08),
    "snow": dict(key=71, scale="lydian", bpm=72, meter=4, prog=[0, 1, 5, 4, 0, 1, 3, 4],
                 lead="celesta", comp=None, arp="musicbox", pad="strings", bass="roots",
                 drums="sleigh", amb="snow", delay=1.0, room=1.8, swing=0.0),
    "cave": dict(key=50, scale="minor", bpm=56, meter=4, prog=[0, 5, 6, 4, 0, 5, 2, 4],
                 lead="kalimba", lead_oct=0, max_note=69, comp=None, arp="harp_low", pad="warmpad",
                 bass="drone", drums="cave", amb="cave2", amb_gain=0.4,
                 delay=1.5, room=2.6, swing=0.0, lp=3200),
    "aurora": dict(key=66, scale="dorian", bpm=66, meter=4, prog=[0, 3, 6, 4, 0, 3, 1, 4],
                   lead="synthbell", comp=None, arp="celesta", pad="pad", bass="drone",
                   drums=None, amb="aurora", delay=1.5, room=2.6, swing=0.0),
}


class Song:
    def __init__(self, name, cfg):
        self.name, self.c = name, cfg
        self.rng = np.random.default_rng(sum(map(ord, cfg.get("seed_name", name))) * 7919)
        self.scale = SCALES[cfg["scale"]]
        self.meter = cfg["meter"]
        # 6/8: đếm theo móc đơn (bpm là nhịp chấm đen chấm dôi ≈ 2 phách).
        self.beat = 60 / cfg["bpm"] if self.meter != 6 else 60 / cfg["bpm"] / 2
        self.bar = self.beat * self.meter
        self.bars = 32 if self.meter == 3 else 16  # 3/4 nhanh: gấp đôi số ô nhịp cho đủ dài
        self.L = Loop(self.bars * self.bar)

    def deg(self, d, octv=0):
        return self.c["key"] + self.scale[d % 7] + 12 * (d // 7 + octv)

    def chord(self, bar):
        root = self.c["prog"][(bar // 2) % len(self.c["prog"])]
        return root, [self.deg(root + k) for k in (0, 2, 4)]

    def section(self, bar):
        q = bar * 4 // self.bars
        return ("A", "A2", "B", "A3")[q]

    def t(self, bar, beat):
        frac = beat % 1
        sw = self.c["swing"] * self.beat if abs(frac - 0.5) < 1e-6 else 0
        return bar * self.bar + beat * self.beat + sw

    def pad(self):
        for bar in range(0, self.bars, 2):
            _, ch = self.chord(bar)
            for k, n in enumerate(ch):
                x = inst(self.c["pad"], hz(n), 2 * self.bar + 0.8, 0.9 if self.section(bar) == "B" else 0.7)
                self.L.add(x, self.t(bar, 0), (-0.4, 0, 0.4)[k], verb=0.5)

    def bass(self):
        mode = self.c["bass"]
        for bar in range(self.bars):
            root, _ = self.chord(bar)
            r = self.deg(root, -2)
            if mode == "drone":
                if bar % 2 == 0:
                    self.L.add(inst("warmpad", hz(self.deg(0, -2)), 2 * self.bar + 0.5, 1.4), self.t(bar, 0), 0, 0.3)
                    self.L.add(inst("bass", hz(r), self.bar * 1.5, 0.7), self.t(bar, 0), 0, 0.1)
            elif mode == "waltz":
                self.L.add(inst("bass", hz(r), self.beat * 0.9), self.t(bar, 0), 0, 0.1)
            elif mode == "pulse":
                if bar < self.bars // 8:
                    continue
                for b in range(self.meter):
                    n = r if b % 2 == 0 else r + 12
                    self.L.add(inst("bass", hz(n), self.beat * 0.8, 0.75), self.t(bar, b), 0, 0.05)
            else:
                self.L.add(inst("bass", hz(r), self.beat * 2.2), self.t(bar, 0), 0, 0.1)
                self.L.add(
                    inst("bass", hz(self.deg(root + 4, -2)), self.beat * 1.8, 0.8), self.t(bar, self.meter // 2), 0, 0.1
                )

    def comp(self):
        mode = self.c["comp"]
        if not mode:
            return
        for bar in range(self.bars):
            _, ch = self.chord(bar)
            if mode == "epiano_chords":
                for b in (0, 1.5, 3) if self.section(bar) == "B" else (0, 2.5):
                    for k, n in enumerate(ch):
                        x = inst("epiano", hz(n), self.beat * 1.4, 0.45)
                        self.L.add(x, self.t(bar, b) + k * 0.008, (-0.2, 0, 0.2)[k], 0.3)
            elif mode == "pizz_waltz":
                for b in (1, 2):
                    for k, n in enumerate(ch[1:]):
                        self.L.add(inst("pizz", hz(n), self.beat * 0.8, 0.5, self.rng), self.t(bar, b), (-0.3, 0.3)[k], 0.25)

    def arp(self):
        mode = self.c["arp"]
        if not mode:
            return
        for bar in range(self.bars):
            if bar < self.bars // 8 and mode not in ("harp", "guitar"):
                continue
            _, ch = self.chord(bar)
            pattern = [ch[0], ch[1], ch[2], ch[1] + 12, ch[2] + 12, ch[1] + 12, ch[2], ch[1]]
            if self.c.get("arp_low"):
                pattern = [ch[0] - 12, ch[2] - 12, ch[1], ch[2] - 12, ch[0], ch[2] - 12, ch[1], ch[2] - 12]
            if mode == "cascade8":  # nước đổ nhẹ: rải xuống theo móc đơn
                pattern = [ch[2], ch[1], ch[0], ch[2] - 12, ch[1] - 12, ch[0] - 12, ch[1] - 12, ch[2] - 12]
                steps, kind, dur, vel = self.meter * 2, "harp_soft", self.beat * 1.4, 0.38
            elif mode == "cascade":  # nước đổ: rải xuống liên tục từ cao về thấp
                top = [ch[2] + 12, ch[1] + 12, ch[0] + 12, ch[2], ch[1], ch[0], ch[2] - 12, ch[1] - 12]
                pattern = top
                steps, kind, dur, vel = self.meter * 4, "harp_soft", self.beat * 0.9, 0.5
            elif mode == "dantranh":
                steps, kind, dur, vel = self.meter * 2, "dantranh", self.beat * 1.6, 0.42
            elif mode == "harp_low":
                pattern = [ch[0] - 12, ch[2] - 12, ch[1], ch[0]]
                steps, kind, dur, vel = self.meter, "harp_soft", self.beat * 2.0, 0.5
            elif mode == "harp16":
                steps, kind, dur, vel = self.meter * 4, "harp", self.beat * 0.6, 0.45
            elif mode == "oud8":
                pattern = [ch[0] - 12, ch[0], ch[0] - 12, ch[1], ch[0] - 12, ch[0], ch[2], ch[0]]
                steps, kind, dur, vel = self.meter * 2, "oud", self.beat * 0.7, 0.5
            elif self.meter == 6:
                steps, kind, dur, vel = 6, mode, self.beat * 1.6, 0.5
            else:
                steps, kind, dur, vel = self.meter * 2, mode, self.beat * 1.1, 0.42
            per_beat = steps / self.meter
            for s in range(steps):
                if self.rng.random() < (0.25 if self.section(bar) == "A" else 0.08):
                    continue
                n = pattern[s % len(pattern)]
                beat = s / per_beat
                acc = 1.0 if s % max(1, int(per_beat)) == 0 else 0.75
                self.L.add(inst(kind, hz(n), dur, vel * acc, self.rng), self.t(bar, beat), -0.35, 0.35)

    def motif(self, length_beats):
        bank = {
            4: [[1, 1, 2], [0.5, 0.5, 1, 2], [1.5, 0.5, 2], [1, 0.5, 0.5, 1, 1], [2, 1, 1], [0.5, 0.5, 0.5, 0.5, 2]],
            3: [[1, 1, 1], [2, 1], [1.5, 0.5, 1], [0.5, 0.5, 1, 1]],
            6: [[1, 0.5, 1.5], [1.5, 1.5], [0.5, 0.5, 0.5, 1.5], [2, 1]],
        }[self.meter]
        out, b, step = [], 0.0, 0
        while b < length_beats - 0.01:
            for d in bank[self.rng.integers(len(bank))]:
                if b >= length_beats - 0.01:
                    break
                step = int(np.clip(step + int(self.rng.choice([-2, -1, -1, 1, 1, 2, 0])), -3, 5))
                out.append((b, min(d, length_beats - b), step))
                b += d
        return out

    def lead(self):
        kind = self.c["lead"]
        allowed = [0, 1, 2, 4, 5] if self.c.get("penta") else None
        beats = 2 * self.meter
        mA, mB = self.motif(beats), self.motif(beats)
        octave = self.c.get("lead_oct", 0 if kind in ("oud", "harp", "marimba") else 1)
        max_note = self.c.get("max_note", 81)
        for ph in range(self.bars // 2):
            bar0 = ph * 2
            sec = self.section(bar0)
            if ph == 0:
                continue  # mở đầu chỉ có đệm
            motif = mB if sec == "B" else mA
            root, _ = self.chord(bar0)
            for i, (b, d, st) in enumerate(motif):
                if sec == "A3" and i > 0 and self.rng.random() < 0.2:
                    continue
                dg = root + st
                if i == 0 or b % 1 == 0 and self.rng.random() < 0.6:
                    dg = root + 2 * round(st / 2)  # phách mạnh: nốt trong hợp âm
                if allowed:
                    o = dg // 7
                    dg = min(allowed, key=lambda a: abs(a - dg % 7)) + 7 * o
                if ph % 2 == 1 and i == len(motif) - 1:
                    dg = root  # câu đáp kết về gốc hợp âm
                n = self.deg(dg, octave)
                if kind in ("musicbox", "glock", "celesta", "synthbell") and n < 64:
                    n += 12
                while n > max_note:
                    n -= 12
                bar = bar0 + int(b // self.meter)
                beat = b % self.meter
                dur = max(d * self.beat, 0.2) + (0.5 if kind in ("flute", "bamboo") else 0.9)
                vel = 0.95 if sec == "B" else 0.8
                self.L.add(inst(kind, hz(n), dur, vel, self.rng), self.t(bar, beat), 0.3, 0.55)
                if sec == "B" and kind in ("flute", "bamboo", "piano", "epiano", "marimba", "oud", "strings_lead"):
                    self.L.add(inst(kind, hz(self.deg(dg - 2, octave)), dur, vel * 0.45, self.rng), self.t(bar, beat), -0.3, 0.55)

    def drums(self):
        kit = self.c["drums"]
        if not kit:
            return
        rng = self.rng
        for bar in range(self.bars):
            full = self.section(bar) == "B"
            if bar < self.bars // 8 and kit not in ("waves", "cave"):
                continue

            def hit(k, beat, v=1.0, pan=0.0, verb=0.15):
                self.L.add(drum(k, rng, v), self.t(bar, beat), pan, verb)

            if kit == "pop_soft":
                hit("kick", 0, 0.8)
                hit("kick", 2.5 if full else 2, 0.6)
                hit("rim", 1, 0.7)
                hit("rim", 3, 0.7)
                for b in np.arange(0, 4, 0.5):
                    hit("shaker", b, 0.9 if b % 1 else 0.6, 0.3)
            elif kit == "folk":
                hit("tom", 0, 0.8)
                hit("tom", 2, 0.6)
                if full:
                    hit("tom", 3.5, 0.4)
                for b in np.arange(0, 4, 0.5):
                    hit("shaker", b, 0.8 if b % 1 else 0.5, -0.3)
            elif kit == "brush":
                for b in np.arange(0, 4, 0.5):
                    hit("shaker", b, 0.7, 0.25)
                hit("rim", 1, 0.45)
                hit("rim", 3, 0.45)
                if full:
                    hit("kick", 0, 0.55)
            elif kit == "taiko":
                hit("tom", 0, 1.0, 0, 0.4)
                if full:
                    hit("tom", 2, 0.7, 0, 0.4)
                    hit("tom", 3.5, 0.5, 0, 0.4)
            elif kit == "waves":
                hit("kick", 0, 0.45, 0, 0.3)
                if full:
                    for b in range(6):
                        hit("shaker", b, 0.5, 0.3)
            elif kit == "waltz":
                hit("kick", 0, 0.5)
                hit("hat", 1, 0.8, 0.3)
                hit("hat", 2, 0.8, 0.3)
            elif kit == "darbuka":
                hit("tom", 0, 0.9)
                hit("tek", 1, 0.8, 0.2)
                hit("tek", 1.5, 0.5, 0.2)
                hit("tom", 2, 0.7)
                hit("tek", 3, 0.8, 0.2)
                if full:
                    hit("tek", 3.5, 0.5, -0.2)
                    hit("tek", 3.75, 0.4, -0.2)
            elif kit == "sleigh":
                for b in np.arange(0, 4, 0.5 if full else 1):
                    hit("bells", b, 0.7, 0.4, 0.4)
                if full:
                    hit("kick", 0, 0.4)
            elif kit == "tribal":
                hit("tom", 0, 0.9, 0, 0.3)
                hit("tom", 1.5, 0.6, 0, 0.3)
                hit("tom", 2, 0.8, 0, 0.3)
                if full:
                    hit("tom", 3, 0.6, 0, 0.3)
                    hit("tom", 3.5, 0.5, 0, 0.3)
                for b in np.arange(0, 4, 0.5):
                    hit("shaker", b, 0.6 if b % 1 else 0.4, 0.3)
            elif kit == "cave":
                if bar % 2 == 0:
                    hit("tom", 0, 0.6, 0, 0.8)
                if full:
                    hit("rim", 2.5, 0.35, -0.5, 0.9)

    def ambience(self):
        name = self.c["amb"]
        if name in AMBIENCE:
            fn = AMBIENCE[name]
            r = np.random.default_rng(sum(map(ord, name)) * 31)
            x = fn(r, self.L.n, self.bar) if name == "ocean" else fn(r, self.L.n)
            x = x / (np.sqrt(np.mean(x**2)) + 1e-9) * 0.08 * self.c.get("amb_gain", 0.5) / 0.5
            self.amb = np.stack([x, np.roll(x, int(0.013 * SR))])
            return
        src = ga.make_music(self.c["amb"], ga.THEMES[self.c["amb"]])
        x_old = np.arange(len(src)) / ga.SR
        tt = (np.arange(self.L.n) / SR) % (len(src) / ga.SR)
        amb = np.interp(tt, x_old, src) * 0.16
        self.L.dry[0] += amb
        self.L.dry[1] += np.roll(amb, int(0.011 * SR))

    def render(self):
        self.pad()
        self.bass()
        self.comp()
        self.arp()
        self.lead()
        self.drums()
        self.ambience()
        out = self.L.mix(self.c["delay"] * self.beat, 0.45, self.c["room"])
        out = lowpass_loop(out, self.c.get("lp", 7000))  # làm dịu tiếng chói của nhạc cụ
        if getattr(self, "amb", None) is not None:
            # Âm thanh thiên nhiên cộng sau bộ lọc để giữ nguyên tiếng giọt nước, sóng, suối.
            out += self.amb
        # Chuẩn hoá độ to giữa các bài (RMS ≈ -15 dBFS), rồi giới hạn mềm đỉnh.
        out *= 10 ** ((-15 + self.c.get("level_db", 0)) / 20) / (np.sqrt(np.mean(out**2)) + 1e-9)
        out = np.tanh(out * 1.2) / 1.2
        return out * min(1.0, 0.94 / (np.max(np.abs(out)) + 1e-9))


def encode(x, path, codec):
    pcm = (np.clip(x.T, -1, 1) * 32767).astype(np.int16)
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        with wave.open(tmp.name, "wb") as w:
            w.setnchannels(2)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes(pcm.tobytes())
        args = ["-c:a", "libvorbis", "-q:a", "3"] if codec == "ogg" else ["-c:a", "libmp3lame", "-b:a", "128k"]
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp.name, *args, path], check=True)
    os.unlink(tmp.name)


def main():
    preview = None
    if "--preview" in sys.argv:
        preview = sys.argv[sys.argv.index("--preview") + 1]
        os.makedirs(preview, exist_ok=True)
    if "--variants" in sys.argv:
        out_dir = sys.argv[sys.argv.index("--variants") + 1]
        os.makedirs(out_dir, exist_ok=True)
        for name, cfg in VARIANTS.items():
            x = Song(name, cfg).render()
            encode(x, os.path.join(out_dir, f"{name}.mp3"), "mp3")
            print(f"{name}: {x.shape[1] / SR:.1f}s", flush=True)
        return
    only = [a for a in sys.argv[1:] if a in THEMES]
    os.makedirs(OUT, exist_ok=True)
    for name, cfg in THEMES.items():
        if only and name not in only:
            continue
        x = Song(name, cfg).render()
        ogg = os.path.join(OUT, f"{name}.ogg")
        encode(x, ogg, "ogg")
        if preview:
            encode(x, os.path.join(preview, f"{name}.mp3"), "mp3")
        print(f"{name}: {x.shape[1] / SR:.1f}s, {os.path.getsize(ogg) // 1024} KB", flush=True)


if __name__ == "__main__":
    main()
