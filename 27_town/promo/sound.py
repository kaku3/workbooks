"""Original, locally synthesized sound effects; no music samples or services."""
import json
import math
import os
from pathlib import Path
import re
import subprocess
import wave

import numpy as np

ROOT = Path(__file__).resolve().parent
OUT = ROOT / 'output'
WORK = ROOT / 'work'
SFX = OUT / 'sfx'
FFMPEG = os.environ.get('FFMPEG', str(ROOT / 'node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe'))
CONFIG = json.loads((ROOT / 'sound-timeline.json').read_text(encoding='utf-8'))
SR = CONFIG['sampleRate']
RNG = np.random.default_rng(27331)


def fade(x, attack=.005, release=.02):
    x = x.copy()
    a, r = min(len(x), int(attack * SR)), min(len(x), int(release * SR))
    if a:
        x[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    if r:
        x[-r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 2
    return x


def noise(duration, low=0, high=2000):
    n = int(duration * SR)
    frequencies = np.fft.rfftfreq(n, 1 / SR)
    mask = 1 / (1 + (frequencies / high) ** 6)
    if low:
        mask *= frequencies ** 2 / (frequencies ** 2 + low ** 2)
    x = np.fft.irfft(np.fft.rfft(RNG.standard_normal(n)) * mask, n)
    return x / max(float(np.std(x)), 1e-9)


def pluck(frequency, duration=.36, decay=.11):
    t = np.arange(int(duration * SR)) / SR
    x = np.sin(2 * np.pi * frequency * t) * np.exp(-t / decay)
    x += .20 * np.sin(2 * np.pi * frequency * 2.76 * t) * np.exp(-t / (decay * .43))
    x += .035 * np.sin(2 * np.pi * frequency * 5.4 * t) * np.exp(-t / (decay * .2))
    return fade(x, .004, .025)


def place(target, audio, seconds, gain=1):
    start = round(seconds * SR)
    count = min(len(audio), len(target) - start)
    if count > 0:
        target[start:start + count] += audio[:count] * gain


def phrase(notes, times, duration=1.3):
    x = np.zeros(int(duration * SR))
    for frequency, time in zip(notes, times):
        place(x, pluck(frequency, .58, .15), time)
    return x


def reverb(x):
    result = np.pad(x, (0, int(.2 * SR)))
    for delay, gain in [(.047, .105), (.089, .055), (.137, .025)]:
        place(result, x, delay, gain)
    return fade(result, .003, .035)


def train():
    duration = 5.0
    t = np.arange(int(duration * SR)) / SR
    x = noise(duration, 25, 320) * .017
    x += np.sin(2 * np.pi * 67 * t) * .009
    x += np.sin(2 * np.pi * 102 * t) * .006
    beat = .08
    while beat < 4.0:
        for offset, frequency, gain in [(0, 145, .45), (.18, 195, .33)]:
            knock = pluck(frequency, .16, .032)
            knock += fade(noise(.16, 160, 1500) * np.exp(-np.arange(len(knock)) / SR / .022), .003, .02) * .04
            place(x, knock, beat + offset, gain)
        beat += .56 + .12 * min(1, beat / 4)
    # Train sound alone during the introduction; gently decelerate into the reveal.
    x *= np.clip((4.85 - t) / 1.05, 0, 1)
    return fade(x, .16, .18)


def birds():
    x = np.zeros(int(.75 * SR))
    for start, base in [(0, 1050), (.17, 1230), (.39, 1140)]:
        t = np.arange(int(.15 * SR)) / SR
        frequency = base + 260 * np.sin(np.pi * t / .15)
        voice = np.sin(2 * np.pi * np.cumsum(frequency) / SR) * np.sin(np.pi * t / .15) ** 2
        place(x, voice, start, .6)
    return x


def crickets():
    x = np.zeros(int(1.2 * SR))
    for start in [0, .07, .17, .55, .62, .72]:
        t = np.arange(int(.045 * SR)) / SR
        voice = (np.sin(2 * np.pi * 1660 * t) + .12 * np.sin(2 * np.pi * 2190 * t)) * np.sin(np.pi * t / .045) ** 2
        place(x, voice, start, .7)
    return x


def assets():
    t = np.arange(int(.17 * SR)) / SR
    foot = np.sin(2 * np.pi * 158 * t) * np.exp(-t / .038)
    foot += .19 * noise(.17, 100, 1500) * np.exp(-t / .018)
    t_door = np.arange(int(.46 * SR)) / SR
    door = noise(.46, 180, 1250) * np.sin(np.pi * t_door / .46) ** 2 * .09
    door += .08 * np.sin(2 * np.pi * (155 * t_door - 45 * t_door ** 2)) * np.sin(np.pi * t_door / .46) ** 2
    drag = noise(.65, 500, 2600) * np.sin(np.linspace(0, np.pi, int(.65 * SR))) ** 2
    result = {
        'train': train(), 'arrival': phrase([523.25, 659.25, 783.99], [0, .13, .28], 1.1),
        'birds': birds(), 'footstep': fade(foot, .006, .025),
        'discovery': phrase([659.25, 783.99], [0, .13], .7),
        'select': phrase([659.25, 1046.5], [0, .09], .65), 'door': fade(door, .03, .08),
        'inside': pluck(523.25, .38, .13), 'drag': fade(drag, .06, .12),
        'drop': pluck(294, .23, .055), 'ui-tick': pluck(440, .15, .035),
        'test-start': phrase([523.25, 659.25], [0, .07], .5),
        'success': phrase([523.25, 659.25, 783.99], [0, .12, .25], 1.05),
        'crickets': crickets(), 'title': phrase([523.25, 659.25, 783.99, 1046.5], [0, .16, .32, .54], 1.65)
    }
    for index, frequency in enumerate([523.25, 587.33, 659.25, 783.99]):
        result['connect-' + str(index)] = pluck(frequency, .28, .07)
    for name, audio in result.items():
        if name not in ['train', 'drag', 'crickets']:
            audio = reverb(audio)
        result[name] = audio * (.68 / max(float(np.max(np.abs(audio))), 1e-9))
    return result


def wav(file, audio):
    channels = 1 if audio.ndim == 1 else audio.shape[1]
    if np.max(np.abs(audio)) >= 1:
        raise ValueError('Clipped samples: ' + str(file))
    pcm = np.round(audio * 32767).astype('<i2')
    with wave.open(str(file), 'wb') as output:
        output.setnchannels(channels)
        output.setsampwidth(2)
        output.setframerate(SR)
        output.writeframes(pcm.tobytes())


def ffmpeg(arguments):
    result = subprocess.run([FFMPEG] + arguments, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    stderr = result.stderr.decode('utf-8', errors='replace')
    if result.returncode:
        raise RuntimeError(stderr)
    return stderr


def main():
    SFX.mkdir(parents=True, exist_ok=True)
    video = json.loads((OUT / 'video-info.json').read_text(encoding='utf-8'))
    visual = json.loads((OUT / 'visual-events.json').read_text(encoding='utf-8'))
    scenes = {Path(scene['file']).stem: scene for scene in video['scenes']}
    cues = []
    for cue in CONFIG['cues']:
        if cue['scene'] not in scenes:
            continue
        cues.append(dict(cue, time=scenes[cue['scene']]['start'] + cue['at'], source='scene'))
    for event in visual['events']:
        setting = CONFIG['eventCues'].get(event['type'])
        if not setting:
            continue
        asset = setting['asset'].format(note=event.get('note', 0))
        cues.append(dict(setting, asset=asset, time=event['time'] + setting.get('delay', 0), source=event['type'], scene=event['scene']))
    cues.sort(key=lambda cue: cue['time'])
    voices = assets()
    for name, voice in voices.items():
        wav(SFX / (name + '.wav'), voice)
    duration = video['durationSeconds']
    master = np.zeros((round(duration * SR), 2))
    for cue in cues:
        voice = voices[cue['asset']] * cue['gain']
        pan = cue.get('pan', 0)
        stereo = np.column_stack([voice * math.sqrt((1 - pan) / 2), voice * math.sqrt((1 + pan) / 2)])
        place(master, stereo, cue['time'])
    master = fade(master, .025, .25) if master.ndim == 1 else np.column_stack([fade(master[:, n], .025, .25) for n in range(2)])
    peak = float(np.max(np.abs(master)))
    if peak > .75:
        master *= .75 / peak
    premix = WORK / 'sound-premix.wav'
    wav(premix, master)
    target = CONFIG['loudnessLUFS']
    ceiling = CONFIG['truePeakDB']
    norm = 'loudnorm=I={}:TP={}:LRA=11'.format(target, ceiling)
    analysis = ffmpeg(['-hide_banner', '-i', str(premix), '-af', norm + ':print_format=json', '-f', 'null', '-'])
    measured = json.loads(re.findall(r'\{[^{}]+\}', analysis)[-1])
    settings = ':'.join(['measured_I=' + measured['input_i'], 'measured_TP=' + measured['input_tp'],
                         'measured_LRA=' + measured['input_lra'], 'measured_thresh=' + measured['input_thresh'],
                         'offset=' + measured['target_offset'], 'linear=true', 'print_format=json'])
    soundtrack = OUT / 'soundtrack.wav'
    second = ffmpeg(['-y', '-hide_banner', '-i', str(premix), '-af', norm + ':' + settings + ',apad',
                     '-t', str(duration), '-ar', str(SR), '-ac', '2', '-c:a', 'pcm_s16le', str(soundtrack)])
    normalized = json.loads(re.findall(r'\{[^{}]+\}', second)[-1])
    poster_seconds = video.get('posterDurationSeconds', 0)
    poster_samples = round(poster_seconds * SR)
    if poster_samples:
        # A small silent guard prevents AAC's lapped transform from leaking sound into the poster.
        with wave.open(str(soundtrack), 'rb') as track:
            parameters = track.getparams()
            data = bytearray(track.readframes(track.getnframes()))
        quiet_samples = poster_samples + 2048
        data[:quiet_samples * 4] = bytes(quiet_samples * 4)
        with wave.open(str(soundtrack), 'wb') as track:
            track.setparams(parameters)
            track.writeframes(data)
    final = OUT / 'workbooks-town-promo-sfx.mp4'
    ffmpeg(['-y', '-hide_banner', '-i', str(OUT / 'workbooks-town-promo.mp4'), '-i', str(soundtrack),
            '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
            '-t', str(duration), '-movflags', '+faststart', str(final)])
    validation = ffmpeg(['-hide_banner', '-i', str(final), '-f', 'null', '-'])
    if 'Audio: aac' not in validation or '48000 Hz, stereo' not in validation:
        raise RuntimeError('Missing expected audio stream')
    with wave.open(str(soundtrack), 'rb') as track:
        samples = np.frombuffer(track.readframes(track.getnframes()), dtype='<i2') / 32768
        if track.getnframes() != round(duration * SR) or np.max(np.abs(samples)) >= .999:
            raise RuntimeError('Audio duration mismatch or clipping')
    poster_peak = 0
    if poster_samples:
        decoded = subprocess.run([FFMPEG, '-v', 'error', '-i', str(final), '-vn', '-f', 's16le',
                                  '-acodec', 'pcm_s16le', '-ar', str(SR), '-ac', '2', '-'], stdout=subprocess.PIPE, check=True).stdout
        leading = np.frombuffer(decoded, dtype='<i2')[:poster_samples * 2]
        poster_peak = int(np.max(np.abs(leading.astype(np.int32))))
        if poster_peak:
            raise RuntimeError('Sound leaked into the first eight frames: ' + str(poster_peak))
    report = dict(durationSeconds=duration, sampleRate=SR, channels=2, effects=len(voices), events=len(cues),
                  loudness=normalized, bytes=final.stat().st_size, file=str(final), originalSynthesis=True, backgroundMusic=False,
                  posterSilentFrames=video.get('posterFrames', 0), decodedPosterPeak=poster_peak)
    (OUT / 'sound-info.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
    (OUT / 'sound-timeline-resolved.json').write_text(json.dumps(dict(sampleRate=SR, durationSeconds=duration, cues=cues), indent=2), encoding='utf-8')
    (OUT / 'sound-validation.txt').write_text(validation, encoding='utf-8')
    print(json.dumps(report))


if __name__ == '__main__':
    main()
