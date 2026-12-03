"""A light 116 BPM walking accompaniment and separate effects for promo2."""
import copy
import hashlib
import json
import math
from pathlib import Path
import re
import subprocess
import wave

import numpy as np
import sound as synth

ROOT = Path(__file__).resolve().parent
OUT = ROOT / 'output/promo2'
WORK = ROOT / 'work/promo2'
SR = synth.SR
SETTINGS = json.loads((ROOT / 'music2.json').read_text(encoding='utf-8'))
RNG = np.random.default_rng(270202)
BEAT = 60 / SETTINGS['bpm']


def rail_train():
    duration = 5.0
    t = np.arange(round(duration * SR)) / SR
    x = synth.noise(duration, 25, 320) * .017 + np.sin(2 * np.pi * 67 * t) * .009
    beat = 4 % BEAT
    while beat < 4.05:
        for offset, frequency, gain in [(0, 145, .45), (.18, 195, .33)]:
            synth.place(x, synth.pluck(frequency, .16, .032), beat + offset, gain)
        beat += BEAT
    x *= np.clip((4.85 - t) / 1.05, 0, 1)
    return synth.fade(x, .16, .18)


def stereo_place(target, voice, time, gain, pan=0):
    sound = np.column_stack([voice * math.sqrt((1 - pan) / 2), voice * math.sqrt((1 + pan) / 2)])
    synth.place(target, sound, max(0, time), gain)


def bass(frequency):
    t = np.arange(round(.29 * SR)) / SR
    triangle = 2 / np.pi * np.arcsin(np.sin(2 * np.pi * frequency * t))
    x = (.78 * np.sin(2 * np.pi * frequency * t) + .15 * triangle + .07 * np.sin(4 * np.pi * frequency * t)) * np.exp(-t / .085)
    return synth.fade(x, .008, .035)


def accompaniment(duration, scenes, voices):
    track = np.zeros((round(duration * SR), 2))
    start, night, ending = scenes['01-arrival']['start'], scenes['04a-winter-park']['start'], scenes['06-ending']['start']
    # Short, dry, major-pentatonic motifs. The gaps are part of the arrangement.
    patterns = [
        [(0, 523.25), (.75, 659.25), (1.5, 783.99), (3.25, 587.33)],
        [(.5, 659.25), (1.25, 783.99), (2.5, 880.0)],
        [(0, 523.25), (1.5, 659.25), (2.25, 587.33), (3.5, 392.0)],
        [(.5, 659.25), (1.25, 587.33), (2.75, 783.99)]
    ]
    strikes = []
    bar = 0
    while start + bar * 4 * BEAT < ending:
        bar_start = start + bar * 4 * BEAT
        night_mode = bar_start >= night
        for index, (beat, frequency) in enumerate(patterns[bar % 4]):
            if bar == 0 and beat < 1.5:
                continue  # Let the arrival phrase speak first.
            if night_mode and index % 2:
                continue
            time = bar_start + beat * BEAT
            if time >= ending - .15:
                continue
            time += RNG.uniform(-SETTINGS['humanTimingMs'], SETTINGS['humanTimingMs']) / 1000
            cents = RNG.uniform(-3.5, 3.5)
            velocity = RNG.uniform(1 - SETTINGS['humanVelocity'], 1 + SETTINGS['humanVelocity'])
            gain = SETTINGS['melodyGain'] * velocity * (SETTINGS['nightDensity'] if night_mode else 1)
            stereo_place(track, synth.pluck(frequency * 2 ** (cents / 1200), .46, .105), time, gain, -.12 if index % 2 else .12)
            strikes.append(dict(time=time, instrument='marimba', frequency=frequency, gain=gain))
        for beat, frequency in [(0, 130.81 if bar % 2 == 0 else 146.83), (2.5, 196.0)]:
            if night_mode and beat > 0:
                continue
            time = bar_start + beat * BEAT
            if time >= ending - .15:
                continue
            gain = SETTINGS['bassGain'] * RNG.uniform(.88, 1.08) * (.7 if night_mode else 1)
            stereo_place(track, bass(frequency), time, gain)
            strikes.append(dict(time=time, instrument='round-bass', frequency=frequency, gain=gain))
        for beat in ([1] if night_mode else [1, 3]):
            time = bar_start + beat * BEAT + RNG.uniform(-.008, .008)
            if time >= ending - .1:
                continue
            t = np.arange(round(.075 * SR)) / SR
            snap = (.16 * synth.noise(.075, 850, 3300) + np.sin(2 * np.pi * 245 * t)) * np.exp(-t / .016)
            gain = SETTINGS['woodGain'] * RNG.uniform(.85, 1.1) * (.6 if night_mode else 1)
            stereo_place(track, synth.fade(snap, .002, .015), time, gain, .12)
            strikes.append(dict(time=time, instrument='wood-snap', gain=gain))
        bar += 1
    # Close with the same timbre and ascending major motif, then leave room for the URL.
    stereo_place(track, voices['title'], ending + .12, .18)
    strikes.append(dict(time=ending + .12, instrument='closing-major-motif', gain=.18))
    return track, strikes


def measure(file):
    log = synth.ffmpeg(['-hide_banner', '-i', str(file), '-af', 'loudnorm=I=-20:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'])
    return json.loads(re.findall(r'\{[^{}]+\}', log)[-1])


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    WORK.mkdir(parents=True, exist_ok=True)
    video = json.loads((OUT / 'video-info.json').read_text(encoding='utf-8'))
    visual = json.loads((OUT / 'visual-events.json').read_text(encoding='utf-8'))
    scenes = {Path(scene['file']).stem: scene for scene in video['scenes']}
    duration = video['durationSeconds']
    config = copy.deepcopy(synth.CONFIG)
    config['cues'] = [cue for cue in config['cues'] if cue['asset'] not in ['discovery', 'title']]
    config['eventCues']['puzzled'] = dict(asset='puzzled', gain=.16)
    cues = []
    for cue in config['cues']:
        if cue['scene'] in scenes:
            cues.append(dict(cue, time=scenes[cue['scene']]['start'] + cue['at'], source='scene'))
    for event in visual['events']:
        setting = config['eventCues'].get(event['type'])
        if setting:
            cues.append(dict(setting, asset=setting['asset'].format(note=event.get('note', 0)),
                             time=event['time'] + setting.get('delay', 0), source=event['type'], scene=event['scene']))
    synth.train = rail_train
    voices = synth.assets()
    puzzled = synth.reverb(synth.phrase([392.0, 440.0], [0, .11], .52))
    voices['puzzled'] = puzzled * .68 / np.max(np.abs(puzzled))
    effects = np.zeros((round(duration * SR), 2))
    for cue in cues:
        stereo_place(effects, voices[cue['asset']], cue['time'], cue['gain'] * SETTINGS['effectsGain'], cue.get('pan', 0))
    music, strikes = accompaniment(duration, scenes, voices)
    music *= SETTINGS['accompanimentGain']
    poster_samples = round(video['posterDurationSeconds'] * SR)
    for stem in [effects, music]:
        stem[:poster_samples + 2048] = 0
        for channel in range(2):
            stem[:, channel] = synth.fade(stem[:, channel], .025, .2)
    combined = music + effects
    temporary = WORK / 'music-premix.wav'
    initial_peak = float(np.max(np.abs(combined)))
    if initial_peak >= .9:
        raise ValueError('Premix too loud; reduce stem gains')
    synth.wav(temporary, combined)
    initial = measure(temporary)
    desired = 10 ** ((SETTINGS['targetLUFS'] - float(initial['input_i'])) / 20)
    ceiling = 10 ** (SETTINGS['peakCeilingDB'] / 20) / initial_peak
    gain = min(desired, ceiling)
    music *= gain
    effects *= gain
    combined = music + effects
    synth.wav(OUT / 'accompaniment.wav', music)
    synth.wav(OUT / 'ambience-sfx.wav', effects)
    synth.wav(OUT / 'soundtrack.wav', combined)
    final = OUT / 'workbooks-town-promo2.mp4'
    synth.ffmpeg(['-y', '-hide_banner', '-i', str(OUT / 'workbooks-town-promo.mp4'), '-i', str(OUT / 'soundtrack.wav'),
                  '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
                  '-t', str(duration), '-movflags', '+faststart', str(final)])
    validation = synth.ffmpeg(['-hide_banner', '-i', str(final), '-f', 'null', '-'])
    if 'Audio: aac' not in validation:
        raise ValueError('Missing final audio')
    measured = measure(OUT / 'soundtrack.wav')
    for name in ['accompaniment.wav', 'ambience-sfx.wav', 'soundtrack.wav']:
        with wave.open(str(OUT / name), 'rb') as wav:
            assert wav.getframerate() == SR and wav.getnchannels() == 2
            assert wav.getnframes() == round(duration * SR)
            samples = np.frombuffer(wav.readframes(wav.getnframes()), dtype='<i2').astype(np.int32)
            assert np.abs(samples).max() < 32767
            assert np.abs(samples[:poster_samples * 2]).max() == 0
    sfx_folder = OUT / 'sfx'
    sfx_folder.mkdir(exist_ok=True)
    for name, voice in voices.items():
        synth.wav(sfx_folder / (name + '.wav'), voice)
    timeline = dict(bpm=SETTINGS['bpm'], durationSeconds=duration, accompaniment=strikes, effects=sorted(cues, key=lambda cue: cue['time']))
    (OUT / 'music-timeline.json').write_text(json.dumps(timeline, indent=2), encoding='utf-8')
    report = dict(file=str(final), bytes=final.stat().st_size, durationSeconds=duration, bpm=SETTINGS['bpm'],
                  key=SETTINGS['key'], bars=4, sampleRate=SR, channels=2, commonGain=gain,
                  loudnessLUFS=float(measured['input_i']), truePeakDB=float(measured['input_tp']),
                  melodyStrikes=len(strikes), effectEvents=len(cues), originalSynthesis=True,
                  stems=['accompaniment.wav', 'ambience-sfx.wav', 'soundtrack.wav'])
    (OUT / 'sound-info.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
    (OUT / 'sound-validation.txt').write_text(validation, encoding='utf-8')
    print(json.dumps(report))


if __name__ == '__main__':
    main()
