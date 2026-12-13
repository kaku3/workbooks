"""Render the three original Design Block Drill loops as OGG and MP3.

Requires NumPy and FFmpeg (FFMPEG env var, or imageio_ffmpeg).
"""
import argparse
import json
import math
import os
from pathlib import Path
import subprocess
import tempfile
import wave

import numpy as np


RATE = 44100
BARS = 16
TAU = 2 * math.pi
ASSETS = Path(__file__).resolve().parents[1] / 'src/assets/sounds'


class Loop:
    def __init__(self, bpm):
        self.beat = 60 / bpm
        self.frames = round(RATE * self.beat * BARS * 4)
        self.stereo = np.zeros((self.frames, 2))
        self.random = np.random.default_rng(bpm)

    def place(self, beat, signal, gain, pan=0):
        offset = round(self.beat * beat * RATE) % self.frames
        stereo = signal[:, None] * gain * np.sqrt([(1 - pan) / 2, (1 + pan) / 2])
        first = min(len(signal), self.frames - offset)
        self.stereo[offset:offset + first] += stereo[:first]
        self.stereo[:len(signal) - first] += stereo[first:]

    def note(self, beat, pitch, beats, voice, gain, pan=0):
        duration = beats * self.beat
        t = np.arange(round(duration * RATE)) / RATE
        phase = TAU * 440 * 2 ** ((pitch - 69) / 12) * t
        if voice == 'pad':
            envelope = np.sin(np.pi * t / duration) ** 1.3
            tone = .52 * np.sin(phase * .998) + .36 * np.sin(phase * 1.002) + .10 * np.sin(phase * 2)
        elif voice == 'rhodes':
            envelope = fade(t, duration, .008, .10) * np.exp(-2.2 * t)
            tone = np.sin(phase + .78 * np.exp(-9 * t) * np.sin(phase * 2)) + .14 * np.exp(-18 * t) * np.sin(phase * 7)
            tone *= .87 + .13 * np.sin(TAU * 4.8 * t)
        elif voice == 'pizzicato':
            envelope = fade(t, duration, .007, .05) * np.exp(-9 * t)
            tone = (.74 * np.sin(phase) + .38 * np.exp(-6 * t) * np.sin(phase * 2.003)
                    + .23 * np.exp(-11 * t) * np.sin(phase * 3.008)
                    + .11 * np.exp(-18 * t) * np.sin(phase * 5.015))
        elif voice == 'pluck':
            envelope = fade(t, duration, .007, .045) * np.exp(-5.8 * t)
            tone = np.sin(phase) + .30 * np.sin(phase * 2) + .12 * np.sin(phase * 3 + .24 * np.sin(phase))
        else:
            envelope = fade(t, duration, .012, .08) * np.exp(-1.8 * t)
            tone = np.sin(phase) + .18 * np.sin(phase * 2)
        self.place(beat, envelope * tone, gain, pan)

    def drum(self, beat, kind, gain, pan=0):
        duration = {'kick': .23, 'snare': .16, 'hat': .065,
                    'soft_kick': .15, 'shaker': .10}[kind]
        t = np.arange(round(duration * RATE)) / RATE
        noise = self.random.uniform(-1, 1, len(t) + 4)
        smooth = np.convolve(noise, np.ones(5) / 5, mode='valid')
        if kind == 'kick':
            tone = np.sin(TAU * (46 * t + .72 * (1 - np.exp(-t * 56)))) * np.exp(-16 * t)
        elif kind == 'snare':
            tone = (.75 * smooth + .22 * np.sin(TAU * 181 * t) * np.exp(-19 * t)) * np.exp(-22 * t)
        elif kind == 'soft_kick':
            tone = np.sin(TAU * (64 * t + .27 * (1 - np.exp(-t * 46)))) * np.exp(-25 * t)
        elif kind == 'shaker':
            low = np.convolve(smooth, np.ones(13) / 13, mode='same')
            tone = (smooth - low) * np.exp(-24 * t)
        else:
            tone = (noise[:len(t)] - smooth) * np.exp(-64 * t)
        self.place(beat, tone * fade(t, duration, .003, .012), gain, pan)


def fade(t, duration, attack, release):
    return np.sin(np.pi / 2 * np.minimum(1, t / attack)) * np.sin(np.pi / 2 * np.minimum(1, (duration - t) / release))


def title(loop):
    chords = [
        (42, (54, 57, 61, 64, 68)), (38, (54, 57, 61, 64, 69)),
        (45, (57, 59, 61, 64, 71)), (40, (56, 59, 61, 66, 71)),
    ]
    arp = (0, 2, 4, 3, 1, 2, 4, 2)
    for bar in range(BARS):
        start = 4 * bar
        root, chord = chords[bar % 4]
        for i, pitch in enumerate(chord):
            loop.note(start - .3, pitch, 4.8, 'pad', .060, (i - 2) * .28)
        for i, degree in enumerate(arp):
            beat = start + i / 2
            pitch = chord[degree] + 12
            if bar % 8 == 7 and i >= 6:
                pitch -= 12
            pan = -.27 if i % 2 == 0 else .27
            loop.note(beat, pitch, .63, 'pluck', .128 if i % 4 == 0 else .085, pan)
            loop.note(beat + .75, pitch, .57, 'pluck', .034, -pan)
        loop.note(start, root, 2.15, 'bass', .123)
        loop.note(start + 2.5, root + (12 if bar % 4 == 3 else 0), 1.32, 'bass', .091)
        for beat in (0, 2.5):
            loop.drum(start + beat, 'kick', .145)
        for beat in (1, 3):
            loop.drum(start + beat, 'snare', .105)
        for i in range(8):
            loop.drum(start + i / 2, 'hat', .018 + .012 * (i % 2), .32)


def dialogue(loop):
    phrases = [
        ((38, 41, 45, 42), (53, 57, 59, 64), (65, 69, 68)),
        ((43, 46, 45, 41), (53, 58, 62, 69), (67, 70, 69)),
        ((40, 43, 46, 44), (55, 58, 62, 65), (64, 67, 70)),
        ((45, 43, 40, 37), (55, 58, 61, 64), (73, 70, 67)),
        ((38, 45, 41, 39), (53, 57, 60, 64), (65, 69, 72)),
        ((40, 46, 43, 47), (55, 58, 61, 65), (70, 67, 64)),
        ((46, 43, 40, 44), (53, 56, 62, 64), (68, 70, 74)),
        ((45, 48, 46, 37), (55, 58, 61, 65), (73, 70, 61)),
    ]
    for bar in range(BARS):
        start = bar * 4
        bass, chord, motif = phrases[bar % len(phrases)]
        for beat, pitch in enumerate(bass):
            loop.note(start + beat + .015, pitch, .78, 'bass', .17 if beat == 0 else .12, -.08)
        for hit in ((.66, 2.65) if bar % 2 == 0 else (1.10, 3.63)):
            for i, pitch in enumerate(chord):
                loop.note(start + hit + i * .011, pitch, .31, 'rhodes', .064, .22)
        rhythm = (0, 1.67, 2.30) if bar % 2 == 0 else (.66, 2, 2.66)
        for i, (beat, pitch) in enumerate(zip(rhythm, motif)):
            loop.note(start + beat, pitch, .42, 'pizzicato', .16 if i == 0 else .11, -.26 if i % 2 == 0 else .14)
        if bar % 8 in (3, 7):
            loop.note(start + 3.32, motif[-1] - 12, .43, 'pizzicato', .11, .16)
        for beat in (0, 2):
            loop.drum(start + beat, 'kick', .087 if beat == 0 else .051)
        for beat in (1.032, 3.024):
            loop.drum(start + beat, 'snare', .076, -.05)
        for beat in (1, 1.65, 3, 3.65):
            loop.drum(start + beat, 'hat', .033 if beat % 1 == 0 else .018, .28)


def workspace(loop):
    for bar in range(BARS):
        start = bar * 4
        loop.drum(start, 'soft_kick', .132)
        loop.drum(start + (2 if bar % 2 == 0 else 2.55), 'soft_kick', .092)
        if bar % 4 == 2:
            loop.drum(start + 3.59, 'soft_kick', .052)
        for beat, gain in ((1.024, .078), (3.018, .085)):
            loop.note(start + beat, 38, .25, 'bass', gain)
        if bar % 4 == 3:
            loop.note(start + 2.19, 38, .18, 'bass', .040)
        for beat, gain in ((.53, .085), (1.55, .064), (2.54, .094), (3.57, .070)):
            loop.drum(start + beat, 'shaker', gain, .24)
        if bar % 4 in (1, 3):
            loop.drum(start + 3.82, 'shaker', .042, .15)


def encode(ffmpeg, target, loop, target_lufs=-21):
    # Soften the join so decoder padding cannot expose a click at the loop boundary.
    seam_frames = round(RATE * .012)
    seam = np.sin(np.linspace(0, np.pi / 2, seam_frames))[:, None]
    loop.stereo[:seam_frames] *= seam
    loop.stereo[-seam_frames:] *= seam[::-1]
    with tempfile.TemporaryDirectory() as directory:
        source = Path(directory) / 'loop.wav'
        with wave.open(str(source), 'wb') as pcm:
            pcm.setparams((2, 2, RATE, 0, 'NONE', 'not compressed'))
            pcm.writeframes(np.round(loop.stereo * 32767).astype('<i2').tobytes())
        loudness = subprocess.run(
            [ffmpeg, '-hide_banner', '-i', str(source), '-af', 'loudnorm=print_format=json', '-f', 'null', '-'],
            capture_output=True, text=True, check=True,
        ).stderr
        levels = json.loads(loudness[loudness.rfind('{'):])
        gain = min(target_lufs - float(levels['input_i']), -2 - float(levels['input_tp']))
        for ext, options in [('ogg', ['-c:a', 'libvorbis', '-q:a', '4']), ('mp3', ['-c:a', 'libmp3lame', '-b:a', '128k'])]:
            subprocess.run([ffmpeg, '-hide_banner', '-loglevel', 'error', '-y', '-i', str(source),
                            '-af', f'volume={gain:.2f}dB', *options, str(target.with_suffix('.' + ext))], check=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--scene', action='append', choices=['workspace', 'title', 'dialogue'])
    scenes = parser.parse_args().scene
    ffmpeg = os.environ.get('FFMPEG')
    if not ffmpeg:
        import imageio_ffmpeg
        ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()

    folder = ASSETS / 'drills/design_block'
    folder.mkdir(parents=True, exist_ok=True)
    credits_file = folder.parent / 'credits.json'
    credits = {item['id']: item for item in json.loads(credits_file.read_text(encoding='utf-8'))}
    for number, name, bpm, arrange in [
        (1, 'Workspace', 95, workspace), (2, 'Title', 105, title), (3, 'Dialogue', 100, dialogue),
    ]:
        if scenes and name.lower() not in scenes:
            continue
        music = Loop(bpm)
        arrange(music)
        track_id = f'design_block_{number:02}'
        encode(ffmpeg, folder / track_id, music, target_lufs=-24 if name == 'Workspace' else -21)
        duration = round(music.frames / RATE, 2)
        credits[track_id] = {'profile': 'design_block', 'id': track_id, 'title': name, 'bpm': bpm,
                             'duration': duration, 'source': 'Original synthesis (prepare-design-block-music.py)'}
        print(f'{name}: {bpm} BPM, {duration:.2f}s', flush=True)
    credits_file.write_text(json.dumps(list(credits.values()), ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
