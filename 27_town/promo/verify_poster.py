"""Check the eight-frame poster boundary and silence in the delivered MP4."""
import json
import os
from pathlib import Path
import subprocess
import sys
import numpy as np

root = Path(__file__).resolve().parent
edition2 = '--v2' in sys.argv
output = root / 'output' / ('promo2' if edition2 else '')
ffmpeg = os.environ.get('FFMPEG', str(root / 'node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe'))
video = output / ('workbooks-town-promo2.mp4' if edition2 else 'workbooks-town-promo-sfx.mp4')
info = json.loads((output / 'video-info.json').read_text(encoding='utf-8'))
poster_frames = info['posterFrames']
assert poster_frames == 8

def decode(arguments):
    return subprocess.run([ffmpeg, '-v', 'error', '-i', str(video)] + arguments,
                          check=True, stdout=subprocess.PIPE).stdout

pixels = decode(['-an', '-frames:v', '9', '-vf', 'scale=384:216', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'])
frames = np.frombuffer(pixels, dtype=np.uint8).reshape(9, 216, 384, 3).astype(np.float32)
differences = [float(np.abs(frame - frames[0]).mean()) for frame in frames[1:8]]
boundary = float(np.abs(frames[8] - frames[0]).mean())
assert max(differences) < 2, 'Poster changes or fades during its eight frames'
assert boundary > 10, 'The normal opening does not start at frame index 8'

audio = decode(['-vn', '-ac', '2', '-ar', '48000', '-f', 's16le', '-'])
samples = np.frombuffer(audio, dtype='<i2').astype(np.int32)
poster_samples = round(poster_frames / info['fps'] * 48000)
peak = int(np.abs(samples[:poster_samples * 2]).max())
assert peak == 0, 'The poster contains audible samples'
assert np.abs(samples[poster_samples * 2:]).max() > 0, 'The normal opening has no sound'
report = dict(posterFrames=8, firstNormalFrameIndex=8, fps=info['fps'],
              posterSeconds=8 / info['fps'], posterMaximumMeanPixelDifference=max(differences),
              firstNormalFrameMeanPixelDifference=boundary, decodedPosterAudioPeak=peak)
(output / 'poster-validation.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
print(json.dumps(report))
