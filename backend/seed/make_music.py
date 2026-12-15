"""Generates Pookimail's starter music library: original, royalty-free synthesized loops.

Run once (needs numpy + ffmpeg):  python seed/make_music.py
Replace or add tracks later from the Django admin with properly licensed music.
"""
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

SR = 44100
OUT = Path(__file__).parent / "music"
rng = np.random.default_rng(7)

NOTE = {n: i for i, n in enumerate(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"])}


def hz(name):
    """'A4' -> 440.0, 'C#5' -> ..."""
    pitch, octave = name[:-1], int(name[-1])
    return 440.0 * 2 ** ((NOTE[pitch] + 12 * (octave + 1) - 69) / 12)


def env_adsr(n, a=0.005, d=0.2, s=0.6, r=0.2):
    a_n, d_n, r_n = int(a * SR), int(d * SR), int(r * SR)
    s_n = max(n - a_n - d_n - r_n, 0)
    e = np.concatenate([
        np.linspace(0, 1, a_n, endpoint=False),
        np.linspace(1, s, d_n, endpoint=False),
        np.full(s_n, s),
        np.linspace(s, 0, r_n),
    ])
    return np.pad(e, (0, max(n - len(e), 0)))[:n]


def music_box(f, dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    decay = np.exp(-t * 3.2)
    tone = (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t * 6)
            + 0.18 * np.sin(2 * np.pi * 5.43 * f * t) * np.exp(-t * 14))
    attack = np.minimum(t / 0.002, 1)
    return tone * decay * attack * 0.5


def soft_piano(f, dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    tone = sum(amp * np.sin(2 * np.pi * f * k * t) * np.exp(-t * (1.4 + k * 0.9))
               for k, amp in [(1, 1.0), (2, 0.45), (3, 0.22), (4, 0.1)])
    return tone * np.minimum(t / 0.006, 1) * 0.45


def pad(f, dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    tone = sum(np.sin(2 * np.pi * f * det * t) for det in (0.997, 1.0, 1.004)) / 3
    tone += 0.3 * np.sin(2 * np.pi * f * 2 * t)
    return tone * env_adsr(n, a=0.6, d=0.4, s=0.8, r=0.8) * 0.16


def pluck(f, dur):
    """Karplus-Strong string pluck."""
    n = int(dur * SR)
    period = max(int(SR / f), 2)
    buf = rng.uniform(-1, 1, period)
    out = np.empty(n)
    for i in range(n):
        out[i] = buf[i % period]
        buf[i % period] = 0.996 * 0.5 * (buf[i % period] + buf[(i + 1) % period])
    return out * 0.35


def kick(dur=0.35):
    n = int(dur * SR)
    t = np.arange(n) / SR
    freq = 50 + 90 * np.exp(-t * 30)
    return np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t * 9) * 0.8


def hat(dur=0.06):
    n = int(dur * SR)
    noise = np.diff(rng.uniform(-1, 1, n + 1))  # crude high-pass
    return noise * np.exp(-np.arange(n) / SR * 60) * 0.25


def clap(dur=0.18):
    n = int(dur * SR)
    t = np.arange(n) / SR
    noise = rng.uniform(-1, 1, n)
    return noise * np.exp(-t * 22) * 0.35


def place(track, sound, at_seconds):
    start = int(at_seconds * SR)
    end = min(start + len(sound), len(track))
    if start < len(track):
        track[start:end] += sound[: end - start]


def reverb(x, mix=0.25):
    out = x.copy()
    for delay_ms, gain in [(29.7, 0.5), (37.1, 0.45), (41.1, 0.4), (43.7, 0.38), (67, 0.25), (89, 0.18)]:
        d = int(delay_ms / 1000 * SR)
        wet = np.zeros_like(x)
        wet[d:] = x[:-d] * gain
        wet[2 * d:] += x[:-2 * d] * gain * gain
        out += wet * mix
    return out


def finish(x, fade=1.5):
    x = reverb(x)
    f = int(fade * SR)
    x[:int(0.02 * SR)] *= np.linspace(0, 1, int(0.02 * SR))
    x[-f:] *= np.linspace(1, 0, f)
    peak = np.max(np.abs(x)) or 1
    return x / peak * 0.85


def write(name, mono):
    OUT.mkdir(parents=True, exist_ok=True)
    stereo = np.stack([mono, np.roll(mono, int(0.011 * SR))], axis=1)  # tiny width
    pcm = (np.clip(stereo, -1, 1) * 32767).astype(np.int16)
    wav_path = OUT / f"{name}.wav"
    with wave.open(str(wav_path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    mp3_path = OUT / f"{name}.mp3"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav_path), "-codec:a", "libmp3lame",
                    "-b:a", "128k", str(mp3_path)], check=True)
    wav_path.unlink()
    print("wrote", mp3_path)


# ---------------------------------------------------------------- tracks

def birthday_music_box():
    """'Happy Birthday to You' (public-domain melody) on a music box, in 3/4, played twice."""
    beat = 0.42
    melody = [("G4", .75), ("G4", .25), ("A4", 1), ("G4", 1), ("C5", 1), ("B4", 2),
              ("G4", .75), ("G4", .25), ("A4", 1), ("G4", 1), ("D5", 1), ("C5", 2),
              ("G4", .75), ("G4", .25), ("G5", 1), ("E5", 1), ("C5", 1), ("B4", 1), ("A4", 2),
              ("F5", .75), ("F5", .25), ("E5", 1), ("C5", 1), ("D5", 1), ("C5", 3)]
    # chord per bar (3 beats), pickup bar handled by offset
    chords = ["C", "G", "G", "C", "C", "F", "C", "G", "C"]
    chord_notes = {"C": ["C3", "G3", "E4"], "G": ["G2", "D3", "B3"], "F": ["F2", "C3", "A3"]}
    length_beats = sum(d for _, d in melody)
    total = (length_beats * 2 + 6) * beat
    track = np.zeros(int(total * SR) + SR)
    for rep in range(2):
        t = rep * (length_beats + 1) * beat
        for note, d in melody:
            place(track, music_box(hz(note) * (2 if rep else 1) / (1 if rep else 1), d * beat + 1.2), t)
            t += d * beat
        bar_start = rep * (length_beats + 1) * beat + 1 * beat  # after pickup
        for i, ch in enumerate(chords):
            for j, cn in enumerate(chord_notes[ch]):
                place(track, music_box(hz(cn), 1.4) * 0.45, bar_start + i * 3 * beat + j * beat)
    return finish(track)


def velvet_night():
    """Slow romantic piano over warm pads. Am - F - C - G, 70 bpm."""
    beat = 60 / 70
    prog = [("A", ["A2", "E3", "A3", "C4", "E4"]), ("F", ["F2", "C3", "F3", "A3", "C4"]),
            ("C", ["C3", "G3", "C4", "E4", "G4"]), ("G", ["G2", "D3", "G3", "B3", "D4"])]
    tune = [["E5", "C5", "D5", "E5"], ["F5", "E5", "C5", "A4"], ["G5", "E5", "D5", "C5"], ["D5", "B4", "G4", "B4"],
            ["A5", "E5", "C5", "E5"], ["A5", "G5", "F5", "C5"], ["E5", "G5", "C6", "G5"], ["F5", "D5", "B4", "D5"]]
    bars = 16
    track = np.zeros(int((bars * 4 + 4) * beat * SR))
    for bar in range(bars):
        _, notes = prog[bar % 4]
        start = bar * 4 * beat
        place(track, sum(pad(hz(n), 4 * beat + 0.8) for n in notes[:3]), start)
        for i, n in enumerate([notes[0], notes[2], notes[3], notes[4], notes[3], notes[2], notes[3], notes[4]]):
            place(track, soft_piano(hz(n), 1.8) * 0.5, start + i * beat / 2)
        if bar >= 4:
            line = tune[bar % 8]
            for i, n in enumerate(line):
                place(track, soft_piano(hz(n), 2.5) * 0.85, start + i * beat)
    return finish(track)


def sherbet_pop():
    """Bouncy playful pop at 118 bpm: plucks, kick, claps and hats."""
    beat = 60 / 118
    prog = [["C4", "E4", "G4"], ["A3", "C4", "E4"], ["F3", "A3", "C4"], ["G3", "B3", "D4"]]
    hook = ["E5", "G5", "A5", "G5", "E5", "D5", "C5", "D5"]
    bars = 20
    track = np.zeros(int((bars * 4 + 2) * beat * SR))
    for bar in range(bars):
        start = bar * 4 * beat
        chord = prog[bar % 4]
        for i in range(8):
            place(track, pluck(hz(chord[i % 3]), 0.5) * 0.6, start + i * beat / 2)
        place(track, pluck(hz(chord[0]) / 2, 1.2) * 0.9, start)
        place(track, pluck(hz(chord[0]) / 2, 1.0) * 0.7, start + 2.5 * beat)
        if bar >= 2:
            for b in range(4):
                place(track, kick(), start + b * beat)
                place(track, hat(), start + b * beat + beat / 2)
            place(track, clap(), start + beat)
            place(track, clap(), start + 3 * beat)
        if bar >= 4 and bar % 2 == 0:
            for i, n in enumerate(hook):
                place(track, music_box(hz(n), 0.6) * 0.8, start + i * beat / 2)
    return finish(track)


def golden_chimes():
    """Calm, glowing chime arpeggios. Good for wedding, thank-you and sympathy cards."""
    beat = 60 / 64
    prog = [["D3", "A3", "D4", "F#4", "A4"], ["B2", "F#3", "B3", "D4", "F#4"],
            ["G2", "D3", "G3", "B3", "D4"], ["A2", "E3", "A3", "C#4", "E4"]]
    bars = 14
    track = np.zeros(int((bars * 4 + 4) * beat * SR))
    for bar in range(bars):
        start = bar * 4 * beat
        notes = prog[bar % 4]
        place(track, sum(pad(hz(n), 4 * beat + 1) for n in notes[:3]) * 1.2, start)
        order = [2, 3, 4, 3, 4, 3, 2, 3] if bar % 2 == 0 else [4, 3, 2, 3, 2, 3, 4, 3]
        for i, k in enumerate(order):
            place(track, music_box(hz(notes[k]) * 2, 2.2) * 0.55, start + i * beat / 2)
    return finish(track)


if __name__ == "__main__":
    tracks = {
        "birthday-music-box": birthday_music_box,
        "velvet-night": velvet_night,
        "sherbet-pop": sherbet_pop,
        "golden-chimes": golden_chimes,
    }
    only = sys.argv[1:]
    for name, fn in tracks.items():
        if not only or name in only:
            write(name, fn())
