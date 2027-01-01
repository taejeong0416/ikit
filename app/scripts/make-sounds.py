"""앱에 넣는 효과음을 합성하거나 CC0 음원에서 받아 assets/sounds에 m4a로 저장한다. numpy, scipy, ffmpeg가 필요하다."""
import subprocess
import tempfile
import wave
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import quote
from urllib.request import urlopen

import numpy as np
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.signal import fftconvolve, lfilter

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
    return room(bell(1318.5, 1.4, 3.5), 0.6, 0.15)


def dingdong():
    return room(mix(1.5, (0, bell(1318.5, 1.1, 4), 1), (0.32, bell(1046.5, 1.1, 4), 1)), 0.6, 0.15)


def sparkle():
    notes = [1568, 1976, 2349, 2637, 3136]
    return room(mix(1.2, *[(i * 0.07, bell(f, 0.7, 6), 0.8 - i * 0.08) for i, f in enumerate(notes)]), 0.6, 0.18)


def correct():
    return room(mix(0.9, (0, bell(784, 0.5, 6), 0.9), (0.13, bell(1174.7, 0.75, 5), 1)), 0.5, 0.15)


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



def room(sound, seconds=0.5, wet=0.18):
    """짧은 잔향을 더해 맨 소리보다 덜 건조하게 들리게 한다"""
    tail = rng.standard_normal(int(RATE * seconds)) * decay(seconds, 9)
    out = np.concatenate([sound, np.zeros(len(tail))])
    wet_part = np.zeros(len(out))
    made = fftconvolve(sound, tail)[: len(out)]
    wet_part[: len(made)] = made
    return out / np.abs(sound).max() + wet * wet_part / np.abs(wet_part).max()


def env(seconds, attack=0.005, release=0.03):
    """앞뒤를 짧게 키우고 줄이는 모양"""
    x = t(seconds)
    return np.minimum(1, np.minimum(x / attack, (seconds - x) / release)).clip(0, 1)


def bubble():
    # 물방울이 차례로 떠오르는 소리
    def drop(f, s=0.09):
        x = t(s)
        return sine(f * (1 + 1.4 * x / s), s) * np.sin(np.pi * x / s) ** 2
    notes = [520, 640, 780, 900, 1050, 1250]
    return room(mix(0.75, *[(i * 0.075, drop(f), 0.7 + 0.05 * i) for i, f in enumerate(notes)]), 0.4, 0.12)


def pong():
    x = t(0.35)
    body = sine(620 + 260 * np.exp(-x * 45), 0.35) * decay(0.35, 14)
    return room(body + 0.3 * sine(1240, 0.35) * decay(0.35, 30), 0.35, 0.12)


def boing():
    s = 0.7
    x = t(s)
    freq = 220 + 160 * np.sin(2 * np.pi * 9 * x) * np.exp(-x * 4) + 120 * x
    return np.tanh(1.6 * sine(freq, s)) * decay(s, 4) * env(s, 0.004, 0.08)


def blip():
    s = 0.22
    x = t(s)
    return np.tanh(2.5 * sine(300 * 2 ** (x / s * 2.2), s)) * env(s, 0.003, 0.05)


def twinkle():
    notes = [1047, 1319, 1568, 2093, 2637, 3136, 2637]
    return room(mix(1.1, *[(i * 0.06, bell(f, 0.5, 8), 0.7) for i, f in enumerate(notes)]), 0.6, 0.2)


def tada():
    def brass(f, s):
        x = t(s)
        tone = sum(sine(f * k * (1 + 0.004 * np.sin(2 * np.pi * 5.5 * x)), s) / k for k in range(1, 7))
        return tone * env(s, 0.02, 0.25)
    return room(mix(1.3, (0, brass(523.3, 0.14), 0.8), (0.16, brass(784, 1.1), 1), (0.16, brass(659.3, 1.1), 0.7)), 0.7, 0.2)


def notify():
    return room(mix(0.9, (0, bell(1760, 0.45, 9), 0.8), (0.1, bell(2637, 0.7, 7), 1)), 0.5, 0.18)


def coin():
    return room(mix(0.8, (0, bell(1976, 0.12, 25), 0.8), (0.08, bell(2637, 0.7, 6), 1)), 0.4, 0.12)


def page():
    s = 0.45
    x = t(s) / s
    rustle = noise(s, 1800, 9000) * (np.abs(np.sin(np.pi * x * 3)) ** 2 * 0.5 + 0.5) * np.sin(np.pi * x) ** 1.5
    return mix(s, (0, rustle, 1), (0.32, noise(0.08, 300, 2500) * decay(0.08, 60), 0.6))


def scratch():
    s = 0.6
    x = t(s)
    speed = np.sin(2 * np.pi * 3.2 * x) * np.exp(-x * 1.5)
    grit = noise(s, 400, 5000) * np.abs(speed)
    tone = sine(140 + 260 * np.abs(speed), s) * np.abs(speed)
    return (grit / grit.std() * 0.5 + tone) * env(s, 0.005, 0.05)


def glitch():
    s = 0.5
    parts = []
    at = 0.0
    while at < s - 0.03:
        n = 0.02 + 0.05 * rng.random()
        f = 200 + 2500 * rng.random()
        piece = np.sign(sine(f, n)) * 0.6 if rng.random() < 0.5 else noise(n, 800, 9000)
        parts.append((at, piece * env(n, 0.001, 0.004), 0.6 + 0.4 * rng.random()))
        at += n + 0.01 * rng.random()
    return mix(s, *parts)


def heartbeat():
    def thump(s=0.25):
        x = t(s)
        return sine(48 + 40 * np.exp(-x * 30), s) * decay(s, 16)
    beat = lambda: mix(0.45, (0, thump(), 1), (0.17, thump(), 0.75))
    return mix(1.6, (0, beat(), 1), (0.8, beat(), 1))


def tick():
    tk = mix(0.05, (0, noise(0.05, 2500, 9000) * decay(0.05, 200), 1), (0, sine(2600, 0.05) * decay(0.05, 150), 0.5))
    tock = mix(0.05, (0, noise(0.05, 1200, 5000) * decay(0.05, 200), 1), (0, sine(1700, 0.05) * decay(0.05, 150), 0.5))
    return mix(2.0, *[(i * 0.5, tk if i % 2 == 0 else tock, 1) for i in range(4)])


def beep():
    s = 0.8
    return sine(1000, s) * env(s, 0.005, 0.01)


def bass():
    s = 1.6
    x = t(s)
    body = np.tanh(2.2 * sine(42 + 80 * np.exp(-x * 30), s)) * decay(s, 2.2)
    return mix(s, (0, body, 1), (0, noise(0.03, 1000, 6000) * decay(0.03, 150), 0.25))


def firework():
    s = 1.8
    x = t(s)
    launch = noise(0.6, 2000, 7000) * (t(0.6) / 0.6) ** 2
    bang = noise(0.5, 60, 2500) * decay(0.5, 9)
    crackle = np.zeros(int(RATE * 0.9))
    for _ in range(45):
        i = rng.integers(0, len(crackle) - 400)
        crackle[i : i + 400] += noise(400 / RATE, 2500, 10000) * decay(400 / RATE, 300) * rng.random()
    return mix(s, (0, launch, 0.5), (0.6, bang, 1), (0.75, crackle, 0.6))


def sad():
    # 슬픈 트롬본처럼 내려가는 네 음
    def horn(f, s, slide=0):
        x = t(s)
        freq = f * 2 ** (-slide * x / s / 12) * (1 + 0.006 * np.sin(2 * np.pi * 5 * x))
        tone = sum(sine(freq * k, s) / k**1.2 for k in range(1, 6))
        return np.tanh(tone) * env(s, 0.03, 0.08)
    notes = [(0, horn(392, 0.38), 1), (0.42, horn(370, 0.38), 1), (0.84, horn(349.2, 0.38), 1), (1.26, horn(329.6, 1.1, 1), 1)]
    return room(mix(2.4, *notes), 0.6, 0.15)


def reson(x, *modes):
    """물체가 울리는 소리. modes는 (높이, 줄어드는 시간, 크기)"""
    out = np.zeros(len(x))
    for freq, seconds, gain in modes:
        r = np.exp(-1 / (RATE * seconds))
        y = lfilter([1 - r], [1, -2 * r * np.cos(2 * np.pi * freq / RATE), r * r], x)
        out += gain * y / (np.abs(y).max() + 1e-9)
    return out


def hit(seconds, ms=2):
    x = np.zeros(int(RATE * seconds))
    n = int(RATE * ms / 1000)
    x[:n] = rng.standard_normal(n) * np.hanning(2 * n)[n:]
    return x


def grains(seconds, rate, low, high, shape, size=0.006):
    """작은 알갱이가 부딪히는 소리. rate는 초당 개수, shape는 시간에 따른 빈도와 세기"""
    out = np.zeros(int(RATE * seconds))
    for at in np.sort(rng.random(int(rate * seconds))) * seconds:
        k = shape(at / seconds)
        if rng.random() > k:
            continue
        grain = noise(size, low, high) * decay(size, 4 / size)
        i = int(at * RATE)
        grain = grain[: len(out) - i]
        out[i : i + len(grain)] += grain * k * rng.random() ** 1.5
    return out


def tap():
    knock = reson(hit(0.16, 3), (210, 0.02, 1), (540, 0.012, 0.6), (1250, 0.006, 0.35))
    return mix(0.16, (0, knock, 1), (0, noise(0.03, 1500, 6000) * decay(0.03, 200), 0.25))


def squish():
    s = 0.2
    x = t(s)
    wet = band(rng.standard_normal(len(x)), 500, 2600) * np.exp(-(((x - 0.03) / 0.025) ** 2))
    body = sine(260 + 520 * (x / s) ** 0.6, s) * np.sin(np.pi * np.minimum(1, x / s)) ** 0.6 * decay(s, 7)
    return mix(s, (0, body, 1), (0, wet, 0.3))


def jelly():
    s = 0.55
    x = t(s)
    freq = 330 * (1 + 0.22 * np.sin(2 * np.pi * 13 * x) * np.exp(-x * 7))
    return (sine(freq, s) + 0.35 * sine(2 * freq, s)) * decay(s, 7.5) * env(s, 0.004, 0.05)


def balloon():
    # 풍선을 손으로 문지를 때처럼 붙었다 떨어지기를 되풀이한다
    s = 0.4
    x = t(s)
    freq = 620 + 260 * np.sin(np.pi * x / s) + 40 * np.sin(2 * np.pi * 17 * x)
    saw = 2 * ((np.cumsum(freq) / RATE) % 1) - 1
    return band(np.tanh(1.5 * saw), 500, 3200) * (0.5 + 0.5 * np.sin(2 * np.pi * 8 * x - 1.2)) ** 0.8 * env(s, 0.02, 0.08)


def peel():
    s = 0.42
    x = t(s) / s
    tear = grains(s, 1500, 900, 6000, lambda p: 0.25 + 0.75 * p, 0.005)
    lift = noise(s, 700, 3500) * (0.2 + 0.8 * x**2)
    pull = (tear / tear.std() + 0.5 * lift / lift.std()) * env(s, 0.02, 0.015)
    return mix(s + 0.08, (0, pull, 1), (s - 0.02, reson(hit(0.1), (420, 0.012, 1), (980, 0.008, 0.5)), 0.8))


def snap():
    first = reson(hit(0.05, 1), (2300, 0.005, 1), (5200, 0.003, 0.5))
    second = reson(hit(0.1, 1.5), (1350, 0.011, 1), (3100, 0.007, 0.7), (420, 0.012, 0.5))
    return mix(0.14, (0, first, 0.55), (0.032, second, 1))


def mist():
    def puff(s=0.3):
        x = t(s)
        return noise(s, 3200, 12000) * np.minimum(1, x / 0.012) * np.exp(-np.maximum(0, x - 0.09) * 22)
    press = reson(hit(0.05, 1), (1900, 0.004, 1), (3300, 0.003, 0.6))
    return mix(0.82, (0, press, 0.3), (0.012, puff(), 1), (0.38, press, 0.25), (0.392, puff(), 0.9))


def zipper():
    s = 0.58
    x = t(s) / s
    teeth = np.zeros(int(RATE * s))
    at = 0.0
    while at < s - 0.01:
        p = at / s
        tooth = reson(hit(0.012, 0.7), (1500 + 1900 * p, 0.0016, 1), (4200 + 1400 * p, 0.0011, 0.8))
        i = int(at * RATE)
        tooth = tooth[: len(teeth) - i]
        teeth[i : i + len(tooth)] += tooth * (0.5 + 0.5 * rng.random())
        at += 1 / (70 + 150 * np.sin(np.pi * min(1, p * 1.1)) ** 0.8)
    slide = noise(s, 1800, 7000) * np.sin(np.pi * x) ** 0.6
    pull = (teeth / teeth.std() + 0.35 * slide / slide.std()) * env(s, 0.01, 0.02)
    return mix(s + 0.07, (0, pull, 1), (s - 0.01, reson(hit(0.07), (900, 0.01, 1), (2600, 0.006, 0.6)), 0.7))


def k_weighted(sound):
    """사람 귀가 크게 듣는 대역에 무게를 둔다(ITU-R BS.1770)"""
    k = np.tan(np.pi * 1681.97 / RATE)
    vh, vb, q = 10 ** (4 / 20), 10 ** (4 / 20) ** 0.4996, 0.7072
    a0 = 1 + k / q + k * k
    shelf_b = [(vh + vb * k / q + k * k) / a0, 2 * (k * k - vh) / a0, (vh - vb * k / q + k * k) / a0]
    shelf_a = [1, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0]
    k = np.tan(np.pi * 38.14 / RATE)
    q = 0.5003
    a0 = 1 + k / q + k * k
    high_a = [1, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0]
    return lfilter([1, -2, 1], high_a, lfilter(shelf_b, shelf_a, sound))


def loudness(sound):
    """0.1초 구간마다 잰 크기 가운데 가장 큰 값(LUFS)"""
    power = k_weighted(sound) ** 2
    width = int(RATE * 0.1)
    power = np.pad(power, (0, max(0, width - len(power))))
    return -0.691 + 10 * np.log10(np.convolve(power, np.ones(width) / width, "valid").max())

SOUNDS = [pop, click, whoosh, swish, ding, dingdong, sparkle, correct, wrong, boom, dudung, shutter, typing, countdown, riser,
          bubble, pong, boing, blip, twinkle, tada, notify, coin, page, scratch, glitch, heartbeat, tick, beep, bass, firework, sad,
          tap, squish, jelly, balloon, peel, snap, mist, zipper]

# CC0와 퍼블릭 도메인 음원만 모은 저장소
SOURCE = "https://raw.githubusercontent.com/Robj1925/free-sfx-library/813cc8a0956de622a273504a2d173e1462894e3b/sounds/"
KIT = "soundkit/sfx/"
MOTION = "barty-motion-graphics/"
MIXED = "lavender-cc0-sounds/"
SHOP = MIXED + "BB_Retail Therapy Sample Pack/"
SLIME = MIXED + "40-cc0-water-splash-slime-sfx/"
WHISTLE = MIXED + "bb - Slide Whistle (Aug 2021)/"
CUTTER = MIXED + "Micro Pack - Paper Cutter/"
OPEN = {
    "swish2": MOTION + "transition/fs-786514-swoosh-v2.ogg",
    "riser": KIT + "cinematic-tension-riser.wav",
    "riser2": KIT + "abstract-movement-riser.wav",
    "bubble": KIT + "bubble-1-2.wav",
    "rewind": KIT + "record-rewind-whoosh.wav",
    "glitch": KIT + "glitch-transition-fx.wav",
    "cloth": "jinglescript-sfx/cloth-1.wav",
    "flap": KIT + "fast-cloth-whoosh.wav",
    "pop2": KIT + "crisp-mouth-pop.wav",
    "pong": KIT + "low-bubble-pop.wav",
    "pong2": MOTION + "pop/fs-447910-plop.ogg",
    "click": KIT + "standard-mouse-click.wav",
    "shutter2": KIT + "camera-shutter-snap.wav",
    "typing": MOTION + "typing/fs-447909-keyboard-typing.ogg",
    "typing2": KIT + "mechanical-keyboard-keystroke.wav",
    "fingersnap": KIT + "finger-snap.wav",
    "rip": KIT + "paper-rip.wav",
    "crumple": KIT + "paper-crumple.wav",
    "cut": CUTTER + "Cut Paper 8.wav",
    "pen": MIXED + "bb - Books Paper Writing (Jan 2021)/Fine Felt Tip Scribbles 1.wav",
    "waterdrop": KIT + "waterdrop-ui-click.wav",
    "ding2": KIT + "glass-ding.wav",
    "ding3": KIT + "microwave-ding.wav",
    "ding4": MIXED + "100-CC0-SFX/bell_02.ogg",
    "dingdong2": MOTION + "ui-blip/kenney-digital-twotone1.ogg",
    "notify2": KIT + "bright-notification-chime.wav",
    "correct2": KIT + "confirm-ui-chime.wav",
    "correct3": KIT + "glockenspiel-success-chime.wav",
    "wrong": KIT + "wrong-answer-buzzer.wav",
    "dudung2": MOTION + "impact/fs-222517-dramatic-hit.ogg",
    "dudung3": "sfx-kit/cinematic-hits/cinematic-drum-big.wav",
    "bass2": "sfx-kit/booms-and-bass/bass-808-medium.wav",
    "tick2": MOTION + "tick/fs384187.ogg",
    "drumroll": KIT + "snare-drumroll.wav",
    "sparkle2": KIT + "sparkle-1.wav",
    "sparkle3": KIT + "cartoon-wink-sparkle.wav",
    "sparkle4": KIT + "achievement-sparkle.wav",
    "tada2": KIT + "brass-fanfare-stinger.wav",
    "boing2": "sfx-kit/bounce-spin-zoom/move-spring.wav",
    "blip2": KIT + "cartoon-pop-up-appearance.wav",
    "blip3": KIT + "cute-pop-up-zip.wav",
    "firework2": KIT + "party-popper-pop-with-air-rush.wav",
    "sad2": WHISTLE + "Wobble Fall.wav",
    "rimshot": KIT + "bah-dum-tss-sting.wav",
    "clap": KIT + "crowd-clapping.wav",
    "cork": KIT + "champagne-cork-pop.wav",
    "whistleup": WHISTLE + "Fast Rise.wav",
    "whistledown": WHISTLE + "Fast Drop.wav",
    "tap2": KIT + "soft-ui-tap.wav",
    "squish2": SLIME + "slime_01.ogg",
    "squish3": SLIME + "slime_06.ogg",
    "squish4": MIXED + "80-CC0-RPG-SFX/creature_slime_03.ogg",
    "jelly2": SLIME + "slime_12.ogg",
    "jelly3": MIXED + "80-CC0-RPG-SFX/creature_slime_01.ogg",
    "balloon": MIXED + "100-CC0-wood-metal-SFX/wood_squeak_01.ogg",
    "peel2": MIXED + "Micro Pack - CaptSubtle - Melon/Peel Sticker 2.wav",
    "snap2": KIT + "small-padlock-opening.wav",
    "snap3": MIXED + "bb - Pill Bottles (Jun 2021)/Cap Click 1.wav",
    "zipper": "sfx-kit/everyday-props/props-zip.wav",
    "lid": SHOP + "Cork Lid 1.wav",
    "case": SHOP + "Plastic Case 2.wav",
    "wrap": SHOP + "Crinkle Plastic 5.wav",
    "glass": "jinglescript-sfx/glass-clink.wav",
}

LOUDNESS = -11
PEAK = 0.7


def save(name, sound, *codec):
    path = OUT / f"{name}.wav"
    with wave.open(str(path), "wb") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(RATE)
        f.writeframes((sound * 32767).astype("<i2").tobytes())
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", path, "-c:a", "aac", *codec, path.with_suffix(".m4a")], check=True)
    path.unlink()


def download(name, folder):
    raw = Path(folder) / f"{name}{Path(OPEN[name]).suffix}"
    with urlopen(SOURCE + quote(OPEN[name]), timeout=60) as response:
        raw.write_bytes(response.read())
    command = ["ffmpeg", "-v", "error", "-i", raw, "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"]
    sound = np.frombuffer(subprocess.run(command, capture_output=True, check=True).stdout, "<f4").astype(float)
    # 앞뒤의 조용한 구간 제외
    heard = np.flatnonzero(np.abs(sound) > np.abs(sound).max() * 0.01)
    sound = sound[max(0, heard[0] - int(RATE * 0.005)) : heard[-1] + int(RATE * 0.03)].copy()
    edge = min(int(RATE * 0.02), len(sound) // 4)
    sound[-edge:] *= np.linspace(1, 0, edge)
    # 순간만 튀어 작게 들리는 녹음은 튀는 곳을 누르고 키운다
    width = int(RATE * 0.002)
    for _ in range(6):
        sound *= min(10 ** ((LOUDNESS - loudness(sound)) / 20), PEAK / np.abs(sound).max() * 10 ** (4 / 20))
        sound /= np.maximum(1, uniform_filter1d(maximum_filter1d(np.abs(sound), 2 * width + 1), width) / PEAK)
    # 기본 coder는 짧은 소리의 최대값을 1보다 크게 만든다
    save(name, sound, "-b:a", "128k", "-aac_coder", "fast")


OUT.mkdir(parents=True, exist_ok=True)
for make in SOUNDS:
    # 난수 순서가 바뀌지 않게 받은 소리로 바꾼 것도 만든다
    sound = make()
    if make.__name__ in OPEN:
        continue
    edge = int(RATE * 0.003)
    sound[:edge] *= np.linspace(0, 1, edge)
    sound[-edge:] *= np.linspace(1, 0, edge)
    # 귀로 듣는 크기를 맞추되 가장 큰 값이 넘치지 않게 한다
    save(make.__name__, sound * min(PEAK / np.abs(sound).max(), 10 ** ((LOUDNESS - loudness(sound)) / 20)), "-b:a", "96k")

with tempfile.TemporaryDirectory() as folder, ThreadPoolExecutor(8) as pool:
    list(pool.map(lambda name: download(name, folder), OPEN))
