"""Makes the film's music and sound effects from scratch (no samples, so no licence to credit).
Usage: python sound.py out.wav             the intro
       python sound.py out.wav cuts.json   a quiet bed for the app recording, timed from the file cut.py writes"""
import json, sys, wave
import numpy as np
CUTS = json.load(open(sys.argv[2])) if len(sys.argv) > 2 else None
SR, END = 48000, CUTS["total"] if CUTS else 20.0
N = int(SR * END); dry = np.zeros((N, 2)); wet = np.zeros((N, 2)); rng = np.random.default_rng(7)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def add(sig, t, gain=1.0, pan=0.0, send=0.0):
    i = int(round(t * SR)); sig = sig[:max(0, N - i)]; a = (pan + 1) * np.pi / 4
    st = np.stack([sig * np.cos(a), sig * np.sin(a)], 1) * gain * 1.414
    dry[i:i + len(sig)] += st; wet[i:i + len(sig)] += st * send
def env(n, attack, decay): t = np.arange(n) / SR; return np.minimum(1, t / attack) * np.exp(-t / decay)
def mallet(m, length=1.1):  # soft marimba: fundamental plus the bar's 4th and 10th partials
    n = int(length * SR); t = np.arange(n) / SR; f = hz(m)
    return np.sin(2*np.pi*f*t)*env(n, .002, .28) + .22*np.sin(2*np.pi*3.93*f*t)*env(n, .001, .07) + .06*np.sin(2*np.pi*9.5*f*t)*env(n, .001, .02)
def bass(m, length=.42):
    n = int(length * SR); t = np.arange(n) / SR; f = hz(m)
    return np.tanh(1.5*np.sin(2*np.pi*f*t) + .3*np.sin(4*np.pi*f*t)) * env(n, .005, .2) * np.minimum(1, (n - np.arange(n)) / 900)
def pad(notes, length):
    n = int(length * SR); t = np.arange(n) / SR; e = np.minimum(1, t / .35) * np.minimum(1, (length - t) / .5)
    return sum(np.sin(2*np.pi*hz(m)*d*t + i) for i, m in enumerate(notes) for d in (.998, 1.002)) * e / len(notes) / 2
def noise(length, lo, hi):
    n = int(length * SR); s = np.fft.rfft(rng.standard_normal(n)); f = np.fft.rfftfreq(n, 1/SR)
    s *= 1 / (1 + (lo / np.maximum(f, 1)) ** 4) / (1 + (f / hi) ** 4); x = np.fft.irfft(s, n); return x / np.abs(x).max()
def kick(): n = int(.2 * SR); t = np.arange(n) / SR; return np.sin(2*np.pi*(52*t + 3.2*(1 - np.exp(-t / .022)))) * env(n, .001, .07)
def clap(): n = int(.16 * SR); return noise(.16, 900, 5200) * env(n, .001, .035)
def shaker(): n = int(.06 * SR); return noise(.06, 6000, 14000) * env(n, .006, .014)
def whoosh(length=.45): n = int(length * SR); x = np.arange(n) / n; return noise(length, 300, 3800) * x ** 2.2 * np.minimum(1, (1 - x) / .09)
def blip(m): n = int(.12 * SR); t = np.arange(n) / SR; return np.sin(2*np.pi*(hz(m)*t + 60*t*t)) * env(n, .002, .035)
def click(): n = int(.03 * SR); return noise(.03, 1500, 7000) * env(n, .0005, .005)
def stamp(): n = int(.25 * SR); t = np.arange(n) / SR; return np.sin(2*np.pi*(95*t + 1.8*(1 - np.exp(-t / .015)))) * env(n, .001, .05) + .35 * noise(.25, 400, 3000) * env(n, .001, .02)

def intro():
    # 120 bpm in D. The tense opening sits on B minor; the major key arrives with Asha at 4.5 s.
    B = .5
    for i, m in enumerate([59, 66, 62, 66, 59, 66, 61]): add(mallet(m), i * B / 1, .20, -.2 + .1 * (i % 3), .35)
    add(pad([47, 54, 59], 4.6), 0, .09)
    CHORDS = [(4.5, 2, [62, 66, 69], 38), (6.5, 2, [59, 62, 66], 35), (8.5, 2, [55, 59, 62], 31), (10.5, 1.5, [57, 61, 64], 33),
              (12, 2.5, [62, 66, 69], 38), (14.5, 1.5, [55, 59, 62], 31), (16, 1, [57, 61, 64], 33)]
    for t0, d, ch, b in CHORDS:
        add(pad(ch, d + .4), t0, .085, 0, .3)
        k = int(round(d / B))
        for i in range(k):
            t = t0 + i * B
            if i % 2 == 0: add(kick(), t, .42)
            else: add(clap(), t, .09, .1, .3)
            add(bass(b + (12 if i % 4 == 3 else 0)), t, .20)
            for s in (0, .25): add(shaker(), t + s, .035 if s else .022, .35)
            for s, n in ((0, i % 3), (.25, (i + 1) % 3)):
                add(mallet(ch[n] + 12), t + s, .15 if s == 0 else .10, (-.35, 0, .35)[n], .35)
    for i, m in enumerate([62, 66, 69, 74, 78]): add(mallet(m + 12, 2.4), 17 + i * .125, .19, -.4 + .2 * i, .5)   # last phrase
    add(pad([50, 57, 62, 66], 2.9), 17, .13, 0, .4); add(bass(38, 1.2), 17, .24); add(kick(), 17, .42)
    add(mallet(74, 2), 18.0, .15, 0, .6); add(mallet(81, 2), 18.25, .11, .2, .6)

    # effects, at the times used in film.js
    for i in range(8): add(click(), 1.12 + i * .1, .07, -.5 + i * .12)
    add(blip(54), 2.0, .30, .5); add(blip(48), 2.12, .25, .5)
    add(noise(.42, 1800, 7000) * np.sin(np.linspace(0, np.pi, int(.42 * SR))) ** .7, 2.5, .045, .5)       # pen ring
    for c, p in ((4.5, .4), (8.5, .1), (14.5, 0), (17, -.3)): add(whoosh(), c - .42, .17, p, .25)
    add(whoosh(.3), 11.82, .08, .4)
    add(blip(74), 4.75, .16, 0, .3); add(blip(78), 6.25, .16, .2, .3); add(blip(81), 6.75, .16, .1, .3)
    for i in range(8): add(blip(72 + [0, 2, 4, 7, 9, 12, 14, 16][i]), 9.0 + i * .07, .05, -.3 + i * .08, .3)
    add(blip(81), 10.15, .13, .3, .3); add(blip(78), 12.95, .13, 0, .3)
    add(click(), 15.85, .30); add(stamp(), 15.99, .55, 0, .15)

def bed():
    # 96 bpm, soft enough to talk over: pad, bass and a few mallet notes. It opens out for the approval.
    beat, chords = 60 / 96, [([62, 66, 69], 38), ([59, 62, 66], 35), ([55, 59, 62], 31), ([57, 61, 64], 33)]
    at = dict((k, t) for k, t in reversed(CUTS["scenes"])); bars = int(END / (4 * beat)) + 1
    for i in range(bars):
        t0 = i * 4 * beat; ch, b = chords[i % 4]; full = t0 > at.get("apply", END)
        if t0 > END - 1: break
        add(pad(ch, 4 * beat + .5), t0, .10, 0, .3); add(bass(b, .8), t0, .13); add(bass(b, .5), t0 + 2.5 * beat, .08)
        for s, n in ((0, 0), (1.5, 1), (3, 2)) if i % 2 else ((.5, 2), (2, 1), (3.5, 0)): add(mallet(ch[n] + 12), t0 + s * beat, .075, (-.35, 0, .35)[n], .45)
        for s in range(4):
            if i: add(shaker(), t0 + (s + .5) * beat, .022, .35)
            if full and s % 2 == 0: add(kick(), t0 + s * beat, .20)
    for k, t in CUTS["scenes"]:
        if k == "answer_in": add(blip(74), t, .10, 0, .4); add(blip(81), t + .09, .08, .2, .4)
    if "approved" in at: add(stamp(), at["approved"] + .08, .4, 0, .2); [add(mallet(m + 12, 2), at["approved"] + .2 + i * .1, .12, -.3 + .2 * i, .5) for i, m in enumerate([62, 66, 69, 74])]

(bed if CUTS else intro)()

# small room
n = int(.9 * SR); t = np.arange(n) / SR; size = 2 ** int(np.ceil(np.log2(N + n)))
for ch in (0, 1):
    ir = rng.standard_normal(n) * np.exp(-t / .2) * np.minimum(1, t / .008); ir /= np.sqrt((ir ** 2).sum())
    dry[:, ch] += .5 * np.fft.irfft(np.fft.rfft(wet[:, ch], size) * np.fft.rfft(ir, size), size)[:N]
fade = int(.5 * SR); dry[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 1.5
x = np.tanh(dry * 1.1); x *= (.5 if CUTS else .84) / np.abs(x).max()
with wave.open(sys.argv[1], "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype("<i2").tobytes())
