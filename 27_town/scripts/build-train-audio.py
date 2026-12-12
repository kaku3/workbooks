"""Build a short, seamless rail loop from BigSoundBank sound 0900 (CC0).

Usage: python 27_town/scripts/build-train-audio.py path/to/0900.wav
Source and license: https://bigsoundbank.com/train-passes-s0900.html
"""
import array
import math
from pathlib import Path
import subprocess
import sys
import wave

project = Path(__file__).resolve().parents[1]
ffmpeg = project / 'promo/node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe'
rate = 24000
decoded = subprocess.run([
    str(ffmpeg), '-v', 'error', '-i', sys.argv[1], '-ss', '6', '-t', '6',
    '-af', 'highpass=f=70,lowpass=f=2800', '-ac', '1', '-ar', str(rate),
    '-f', 'f32le', '-'
], check=True, stdout=subprocess.PIPE).stdout
samples = array.array('f', decoded)
overlap = int(rate * .35)
if len(samples) < rate * 5:
    raise ValueError('Expected at least five seconds of recorded train audio')
loop = list(samples[overlap:-overlap])
for i in range(overlap):
    t = i / (overlap - 1)
    loop.append(samples[-overlap+i] * math.cos(t*math.pi/2)
                + samples[i] * math.sin(t*math.pi/2))
rms = math.sqrt(sum(x*x for x in loop) / len(loop))
gain = min(10**(-18/20) / max(rms, 1e-9), .7 / max(abs(x) for x in loop))
pcm = array.array('h', (round(x*gain*32767) for x in loop))
output = project / 'src/assets/sounds/train_roll.wav'
with wave.open(str(output), 'wb') as target:
    target.setparams((1, 2, rate, len(pcm), 'NONE', 'not compressed'))
    target.writeframes(pcm.tobytes())
print(f'Built {output.name}: {len(pcm)/rate:.2f}s, {output.stat().st_size} bytes')
