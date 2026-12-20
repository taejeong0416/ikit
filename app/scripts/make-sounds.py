"""앱에 넣는 효과음을 합성해 assets/sounds에 m4a로 저장한다. numpy와 ffmpeg가 필요하다."""
import subprocess
import wave
from pathlib import Path

import numpy as np

RATE = 44100
OUT = Path(__file__).resolve().parent.parent / "assets" / "sounds"
rng = np.random.default_rng(7)


def t(seconds):
    return np.arange(int(RATE * seconds)) / RATE


def sine(freq, seconds):
    """freq는 값이거나 시간마다 바뀌는 배열"""
    x = t(seconds)
    return np.sin(2 * np.pi * np.cumsum(np.broadcast_to(freq, x.shape)) / RATE)


def decay(seconds, speed):
    return np.exp(-t(seconds) * speed)


def band(noise, low, high):
    """low와 high 사이의 소리만 남긴다"""
    spec = np.fft.rfft(noise)
    freq = np.fft.rfftfreq(len(noise), 1 / RATE)
    spec *= 1 / (1 + (low / np.maximum(freq, 1)) ** 4) / (1 + (freq / high) ** 4)
    return np.fft.irfft(spec, len(noise))


def noise(seconds, low, high):
    return band(rng.standard_normal(int(RATE * seconds)), low, high)


def mix(seconds, *parts):
    """parts는 (시작 시각, 소리, 크기)"""
    out = np.zeros(int(RATE * seconds))
    for at, sound, gain in parts:
        i = int(RATE * at)
        part = sound[: len(out) - i]
        out[i : i + len(part)] += part * gain / np.abs(sound).max()
    return out


def bell(freq, seconds, speed=5):
    partials = [(1, 1), (2.0, 0.5), (3.01, 0.25), (4.2, 0.12)]
    return sum(g * sine(freq * k, seconds) * decay(seconds, speed * k**0.7) for k, g in partials)


def pop():
    x = t(0.12)
    return sine(380 + 900 * np.exp(-x * 60), 0.12) * decay(0.12, 35)


def click():
    return mix(0.06, (0, noise(0.06, 1500, 7000) * decay(0.06, 140), 1), (0, sine(1800, 0.06) * decay(0.06, 120), 0.5))


def whoosh():
    s = 0.55
    x = t(s) / s
    shape = np.sin(np.pi * x**0.8) ** 2
    low, high = noise(s, 200, 900), noise(s, 1200, 5000)
    return (low * (1 - x) / low.std() + high * x / high.std()) * shape


def swish():
    s = 0.28
    return noise(s, 2500, 9000) * np.sin(np.pi * t(s) / s) ** 2


def ding():
    return bell(1318.5, 1.4, 3.5)


def dingdong():
    return mix(1.5, (0, bell(1318.5, 1.1, 4), 1), (0.32, bell(1046.5, 1.1, 4), 1))


def sparkle():
    notes = [1568, 1976, 2349, 2637, 3136]
    return mix(1.2, *[(i * 0.07, bell(f, 0.7, 6), 0.8 - i * 0.08) for i, f in enumerate(notes)])


def correct():
    return mix(0.9, (0, bell(784, 0.5, 6), 0.9), (0.13, bell(1174.7, 0.75, 5), 1))


def wrong():
    def buzz(s):
        return np.tanh(3 * (sine(155, s) + 0.6 * sine(164, s))) * np.minimum(1, (s - t(s)) * 40)

    return mix(0.6, (0, buzz(0.17), 1), (0.23, buzz(0.34), 1))


def boom():
    x = t(1.3)
    return mix(1.3, (0, sine(45 + 110 * np.exp(-x * 18), 1.3) * decay(1.3, 4), 1), (0, noise(0.2, 80, 900) * decay(0.2, 25), 0.5))


def dudung():
    def drum():
        x = t(0.7)
        return sine(62 + 90 * np.exp(-x * 25), 0.7) * decay(0.7, 7)

    return mix(1.2, (0, drum(), 0.8), (0.22, drum(), 1))


def shutter():
    snap = noise(0.05, 900, 8000) * decay(0.05, 90)
    return mix(0.3, (0, snap, 1), (0.11, snap[::-1] * 0.9 + snap * 0.5, 0.8))


def typing():
    key = lambda: mix(0.06, (0, noise(0.06, 900, 5000) * decay(0.06, 110), 1), (0, sine(240, 0.06) * decay(0.06, 70), 0.4))
    at = [0, 0.11, 0.2, 0.33, 0.41, 0.54, 0.63, 0.76]
    return mix(0.9, *[(a, key(), 0.7 + 0.3 * rng.random()) for a in at])


def countdown():
    beep = sine(880, 0.14) * np.minimum(1, (0.14 - t(0.14)) * 60)
    last = sine(1760, 0.5) * np.minimum(1, (0.5 - t(0.5)) * 8)
    return mix(3.5, (0, beep, 0.8), (1, beep, 0.8), (2, beep, 0.8), (3, last, 0.9))


def riser():
    s = 1.8
    x = t(s) / s
    tone = sine(180 * 2 ** (2.6 * x), s) + 0.5 * sine(181.5 * 2 ** (2.6 * x), s)
    air = noise(s, 1500, 8000)
    return (tone * 0.5 + air / air.std() * 0.25) * x**1.6 * np.minimum(1, (s - t(s)) * 60)


SOUNDS = [pop, click, whoosh, swish, ding, dingdong, sparkle, correct, wrong, boom, dudung, shutter, typing, countdown, riser]

OUT.mkdir(parents=True, exist_ok=True)
for make in SOUNDS:
    sound = make()
    edge = int(RATE * 0.003)
    sound[:edge] *= np.linspace(0, 1, edge)
    sound[-edge:] *= np.linspace(1, 0, edge)
    # 가장 큰 값과 평균 크기를 함께 맞춰 효과음마다 비슷하게 들리게 한다
    gain = min(0.8 / np.abs(sound).max(), 0.3 / sound.std())
    pcm = (sound * gain * 32767).astype("<i2")
    path = OUT / f"{make.__name__}.wav"
    with wave.open(str(path), "wb") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(RATE)
        f.writeframes(pcm.tobytes())
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", path, "-c:a", "aac", "-b:a", "96k", path.with_suffix(".m4a")], check=True)
    path.unlink()
