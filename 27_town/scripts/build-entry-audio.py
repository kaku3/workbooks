"""Build compact doorway Foley from BigSoundBank recordings 0377 and 0510.

Usage: python 27_town/scripts/build-entry-audio.py path/to/0377.wav path/to/0510.wav
Sources and CC0 credits: src/assets/sounds/CREDITS.md
"""
import array
import math
from pathlib import Path
import subprocess
import sys
import wave

project = Path(__file__).resolve().parents[1]
ffmpeg = project / 'promo/node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe'
clips = [
    ('door_open', sys.argv[1], 0, .8, 2, .4, -18),
    ('door_close', sys.argv[1], 2.2, .72, 1.8, .4, -18),
    ('footstep_a', sys.argv[2], .2, .5, 1.7, .29, -20),
    ('footstep_b', sys.argv[2], 1.1, .5, 1.7, .29, -20),
]
for name, source, start, length, tempo, duration, level in clips:
    filters = (f'atrim=start={start}:duration={length},asetpts=PTS-STARTPTS,'
               f'highpass=f=80,lowpass=f=4500,atempo={tempo},apad,'
               f'atrim=duration={duration},afade=t=in:d=0.005,'
               f'afade=t=out:st={duration-.02}:d=0.02')
    data = subprocess.run([
        str(ffmpeg), '-v', 'error', '-i', source,
        '-af', filters, '-ac', '1', '-ar', '24000', '-f', 'f32le', '-'
    ], check=True, stdout=subprocess.PIPE).stdout
    samples = array.array('f', data)
    rms = math.sqrt(sum(x*x for x in samples) / len(samples))
    gain = min(10**(level/20)/max(rms, 1e-9), .6/max(abs(x) for x in samples))
    pcm = array.array('h', (round(x*gain*32767) for x in samples))
    output = project / f'src/assets/sounds/{name}.wav'
    with wave.open(str(output), 'wb') as target:
        target.setparams((1, 2, 24000, len(pcm), 'NONE', 'not compressed'))
        target.writeframes(pcm.tobytes())
    print(f'{output.name}: {len(pcm)/24000:.3f}s, {output.stat().st_size} bytes')
