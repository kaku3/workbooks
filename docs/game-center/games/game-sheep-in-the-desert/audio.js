import { gameAudio } from '../../common/audio.js';

const clips = {
  charge: [1.05, .95, 16],
  horn: [2.04, .58, .55],
  neck: [3.99, 1.04, .55],
  trunk: [5.99, .72, .62],
  sand: [7.9, .48, 1],
  perfect: [9.86, .53, .65],
  head: [12.08, .3, .52],
  body: [12.08, .35, .59],
  hoof: [14.21, .3, 3.3],
  select: [16.21, .31, 2.6],
};

const tracks = {
  title: { file: 'bgm-title.wav', volume: .39, loop: true, start: 0 },
  play: { file: 'bgm-gameplay.wav', volume: .24, loop: true, start: 0 },
  result: { file: 'bgm-results.wav', volume: .32, loop: false, start: .28 },
};

function soundFile(file) {
  return new URL(`./assets/${file}`, import.meta.url);
}

export function sheepAudio(button) {
  const files = new Map();
  let music;
  let requested;
  let charge;
  let chargeRequest = 0;

  async function decode(context, name) {
    if (!files.has(name)) {
      files.set(name, fetch(soundFile(name)).then(response => {
        if (!response.ok) throw new Error('Sound file unavailable');
        return response.arrayBuffer();
      }).catch(() => null));
    }
    const bytes = await files.get(name);
    if (!bytes || context.state === 'closed') return null;
    return context.decodeAudioData(bytes.slice(0)).catch(() => null);
  }

  const effectBuffers = new WeakMap();
  function effectsFor(context) {
    if (!effectBuffers.has(context)) effectBuffers.set(context, decode(context, 'sfx-cue-sheet.wav'));
    return effectBuffers.get(context);
  }

  function stopCharge() {
    chargeRequest++;
    charge?.stop();
    charge = null;
  }

  const play = gameAudio(button, {
    music: {
      async play(context, track) {
        if (requested?.track === track) return;
        this.stop();
        const request = { track };
        requested = request;
        effectsFor(context);
        const { file, volume, loop, start } = tracks[track];
        const buffer = await decode(context, file);
        if (!buffer || context.state === 'closed' || requested !== request) return;
        music = context.createBufferSource();
        const level = context.createGain();
        level.gain.value = volume;
        music.buffer = buffer;
        music.loop = loop;
        music.connect(level).connect(context.destination);
        music.start(0, start);
      },
      stop() {
        requested = null;
        music?.stop();
        music = null;
        stopCharge();
      },
    },
    effects(context, name, pitch) {
      if (!Object.hasOwn(clips, name)) return false;
      const charging = name === 'charge';
      if (charging) stopCharge();
      const request = chargeRequest;
      void effectsFor(context).then(buffer => {
        if (!buffer || context.state === 'closed' || (charging && request !== chargeRequest)) return;
        const [start, length, volume] = clips[name];
        if (start >= buffer.duration) return;
        const source = context.createBufferSource();
        const level = context.createGain();
        source.buffer = buffer;
        const rate = charging ? length * pitch : name === 'head' || name === 'select' ? pitch * 1.35 : pitch;
        source.playbackRate.value = rate;
        level.gain.value = volume;
        source.connect(level).connect(context.destination);
        if (charging) charge = source;
        source.start(0, start, Math.min(length, buffer.duration - start));
      });
      return true;
    },
  });

  return { play, stopCharge };
}
