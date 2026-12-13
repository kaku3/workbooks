"""Prepare credited CC BY music loops and original, short UI sound assets.

Requires FFmpeg (FFMPEG env var, or imageio_ffmpeg on PYTHONPATH).
Original downloads stay in the OS temporary directory, outside publication.
"""
import argparse, array, json, math, os, pathlib, struct, subprocess, tempfile, urllib.parse, urllib.request, wave

ROOT = pathlib.Path(__file__).resolve().parents[1] / 'src/assets/sounds'
MUSIC = [('atelier', 'Easy Lemon'), ('atelier', 'Clear Air'), ('atelier', 'Morning'),
         ('cafe', 'Bossa Antigua'), ('cafe', 'Local Forecast - Slower'), ('cafe', 'I Knew a Guy'),
         ('reception', 'Carefree'), ('reception', 'Wallpaper'), ('reception', 'Life of Riley'), ('reception', 'The Builder'),
         ('reception', 'Happy Alley'), ('reception', 'Sneaky Adventure'), ('reception', 'Enchanted Valley')]

def effects():
    output = ROOT / 'shared'
    output.mkdir(parents=True, exist_ok=True)
    definitions = {
        'answer_correct': [(0, .15, 659, .24), (.10, .15, 740, .23), (.20, .23, 880, .28)],
        'answer_incorrect': [(0, .12, 392, .28), (.105, .14, 311, .25), (.22, .24, 196, .33), (.22, .18, 233, .11)],
        'answer_accepted': [(0, .16, 523, .22), (.09, .18, 659, .18)],
        'card_pick': [(0, .065, 420, .16)],
        'card_place': [(0, .085, 280, .2)],
        'connect': [(0, .09, 587, .18), (.05, .12, 784, .16)],
        'test_start': [(0, .12, 440, .19), (.075, .17, 587, .20)],
        'test_step': [(0, .075, 587, .19)],
        'test_move': [(0, .055, 415, .17), (.027, .072, 554, .14)],
        'test_pass': [(0, .075, 660, .24), (.055, .11, 880, .26)],
        'test_fail': [(0, .07, 350, .24), (.06, .12, 262, .28)],
        'dialogue_tick': [(0, .044, 540, .19), (0, .038, 1620, .045), (0, .030, 2700, .02)],
    }
    for name, notes in definitions.items():
        duration = max(start + length for start, length, _, _ in notes) + .025
        samples = []
        for index in range(int(duration * 44100)):
            time = index / 44100
            value = 0
            for start, length, frequency, gain in notes:
                t = time - start
                if 0 <= t < length:
                    envelope = min(1, t / .008) * (1 - t / length) ** 2
                    value += gain * envelope * (math.sin(2 * math.pi * frequency * t) + .12 * math.sin(4 * math.pi * frequency * t))
            samples.append(struct.pack('<h', int(max(-1, min(1, value)) * 32767)))
        with wave.open(str(output / (name + '.wav')), 'wb') as sound:
            sound.setparams((1, 2, 44100, 0, 'NONE', 'not compressed'))
            sound.writeframes(b''.join(samples))

def music(profile=None):
    import imageio_ffmpeg
    ffmpeg = os.environ.get('FFMPEG') or imageio_ffmpeg.get_ffmpeg_exe()
    catalog_url = 'https://incompetech.com/music/royalty-free/pieces.json'
    catalog = {piece['title']: piece for piece in json.load(urllib.request.urlopen(catalog_url, timeout=40))}
    cache = pathlib.Path(tempfile.gettempdir()) / 'workbooks-drill-audio'
    cache.mkdir(exist_ok=True)
    credits_file = ROOT / 'drills/credits.json'
    updated_profiles = {profile} if profile else {place for place, _ in MUSIC}
    previous = json.loads(credits_file.read_text(encoding='utf-8')) if credits_file.exists() else []
    credits = [item for item in previous if item['profile'] not in updated_profiles]
    for place, title in MUSIC:
        if profile and place != profile:
            continue
        piece = catalog[title]
        number = sum(item['profile'] == place for item in credits) + 1
        source = 'https://incompetech.com/music/royalty-free/mp3-royaltyfree/' + urllib.parse.quote(piece['filename'])
        original = cache / piece['filename']
        if not original.exists():
            original.write_bytes(urllib.request.urlopen(source, timeout=60).read())
        h, m, s = map(int, piece['length'].split(':'))
        length = min(h * 3600 + m * 60 + s - .2, 174)
        # Join the final 2s to the initial 2s, then loop back to the body.
        decoded = subprocess.run([ffmpeg, '-v', 'error', '-i', str(original), '-t', str(length), '-ar', '44100', '-ac', '2', '-f', 's16le', '-'], stdout=subprocess.PIPE, check=True).stdout
        pcm = array.array('h', decoded)
        overlap = 2 * 44100 * 2
        seam = array.array('h')
        for index in range(overlap):
            phase = (index // 2) / (overlap // 2 - 1) * math.pi / 2
            value = pcm[len(pcm)-overlap+index] * math.cos(phase) + pcm[index] * math.sin(phase)
            seam.append(int(max(-32767, min(32767, value))))
        loop = pcm[overlap:-overlap] + seam
        loop_file = cache / ('%s_%02d.wav' % (place, number))
        with wave.open(str(loop_file), 'wb') as audio:
            audio.setparams((2, 2, 44100, 0, 'NONE', 'not compressed'))
            audio.writeframes(loop.tobytes())
        folder = ROOT / 'drills' / place
        folder.mkdir(parents=True, exist_ok=True)
        for extension, codec in [('mp3', ['-c:a', 'libmp3lame', '-b:a', '112k']), ('ogg', ['-c:a', 'libvorbis', '-q:a', '3'])]:
            target = folder / ('%s_%02d.%s' % (place, number, extension))
            subprocess.run([ffmpeg, '-hide_banner', '-loglevel', 'error', '-y', '-i', str(loop_file), '-af', 'loudnorm=I=-21:TP=-1.5:LRA=7', '-ar', '44100', *codec, str(target)], check=True)
        credits.append({'profile': place, 'id': '%s_%02d' % (place, number), 'title': title, 'artist': 'Kevin MacLeod', 'isrc': piece['isrc'], 'source': source,
                        'page': 'https://incompetech.com/music/royalty-free/index.html?Search=Search&isrc=' + piece['isrc'], 'license': 'https://creativecommons.org/licenses/by/4.0/', 'duration': round(length-2, 2), 'processing': 'Excerpt, 2s loop crossfade, loudness normalization -21 LUFS, OGG/MP3 encoding'})
        print('Prepared', place, title, flush=True)
    credits_file.write_text(json.dumps(credits, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--profile', choices=['atelier', 'cafe', 'reception'])
    args = parser.parse_args()
    effects()
    music(args.profile)
