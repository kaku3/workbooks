import { gameAudio } from '../../common/audio.js';

const music = {
  title: ['bgm-title.wav', .2],
  upgrade: ['bgm-upgrade.wav', .27],
  'stage-1': ['bgm-stage-1-supermarket.wav', .2],
  'stage-2': ['bgm-stage-2-night-dock.wav', .15],
  'stage-3': ['bgm-stage-3-sinking-ship.wav', .2],
  'stage-4': ['bgm-stage-4-last-exit.wav', .27],
  clear: ['bgm-clear.wav', .19],
};

// Start and end points in seconds. Standalone cues play the full file.
const effectsFile = 'se-arcade-effects.wav';
const cues = {
  sidearm: [4.671, 4.895, .61],
  shotgun: [1.565, 2.32, .64],
  beam: [3.09, 4.39, .34],
  launcher: [4.62, 5.47, .52],
  flame: [6.23, 6.89, .45],
  grenade: [7.94, 8.36, .29],
  explosion: [9.41, 10.51, .68],
  hit: [11.26, 11.65, .46],
  playerHit: [13.36, 13.7, 1.25],
  defeat: [11.3, 11.55, 1.65],
  grapple: [13.24, 13.88, .57],
  punch: [13.34, 13.75, .57],
  reload: [14.43, 14.96, .47],
  stepA: [0, null, .22, 'se-footstep-a.wav'],
  stepB: [0, null, .22, 'se-footstep-b.wav'],
  pickup: [0, null, .58, 'se-item-pickup.wav'],
};
const effectFiles = new Set(Object.values(cues).map(cue => cue[3] ?? effectsFile));
const effectsVolume = .4;
// Use the launcher's short initial crack for the handgun. Its original cue is a pitched beep.
const cueMix = {
  sidearm: { rate: 1.42, treble: 8, attack: .0015 },
  shotgun: { rate: .89, treble: 5, attack: .002 },
  playerHit: { rate: .82, treble: -4 },
  defeat: { rate: .74, treble: -3 },
};
const weaponLoops = { beam: .14, flame: .12 };
const preview = new URL('../', import.meta.url).pathname.endsWith('/work/');
const audioDirectory = new URL(preview ? '../../game-center/games/game-zombie-city/assets/' : './assets/', import.meta.url);

function smoothLoop(buffer, start = 0) {
  const first = Math.round(start * buffer.sampleRate);
  const blendLength = Math.min(Math.round(buffer.sampleRate * .055), Math.floor((buffer.length - first) / 2));
  if (blendLength < 2) return start;
  const tail = buffer.length - blendLength;
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let i = 0; i < blendLength; i++) {
      const weight = (1 - Math.cos(Math.PI * i / (blendLength - 1))) / 2;
      samples[tail + i] += (samples[first + i] - samples[tail + i]) * weight;
    }
  }
  return (first + blendLength) / buffer.sampleRate;
}

function startClip(context, buffer, { level, offset = 0, duration, pitch = 1, loopStart, attack, treble = 0 }) {
  const source = context.createBufferSource();
  const gain = context.createGain();
  const now = context.currentTime;
  const clip = { context, source, gain, ended: false };
  source.buffer = buffer;
  source.playbackRate.value = pitch;
  if (loopStart !== undefined) {
    source.loop = true;
    source.loopStart = loopStart;
  }
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(level, now + attack);
  if (duration !== undefined || loopStart === undefined) {
    const end = now + (duration ?? buffer.duration) / pitch;
    const release = duration === undefined ? .35 : .025;
    gain.gain.setValueAtTime(level, Math.max(now + attack, end - release));
    gain.gain.linearRampToValueAtTime(0, end);
  }
  let filter;
  if (treble) {
    filter = context.createBiquadFilter();
    filter.type = 'highshelf';
    filter.frequency.value = 1450;
    filter.gain.value = treble;
    source.connect(filter).connect(gain);
  } else source.connect(gain);
  gain.connect(context.destination);
  source.onended = () => {
    clip.ended = true;
    source.disconnect();
    filter?.disconnect();
    gain.disconnect();
  };
  if (duration === undefined) source.start(now, offset);
  else source.start(now, offset, duration);
  return clip;
}

function fadeOut(clip, duration) {
  if (!clip || clip.ended || clip.context.state === 'closed') return;
  const { context, source, gain } = clip;
  const now = context.currentTime;
  gain.gain.cancelScheduledValues(now);
  gain.gain.setValueAtTime(gain.gain.value, now);
  gain.gain.linearRampToValueAtTime(0, now + duration);
  source.stop(now + duration);
}

export function zombieAudio(button) {
  const cache = new Map();
  const loops = new Map();
  let musicRequest;
  let musicClip;
  let weaponRequest;
  let weaponClip;
  let nextStep = 'stepA';

  function load(context, file) {
    if (!cache.has(file)) {
      const loading = fetch(new URL(file, audioDirectory)).then(response => {
        if (!response.ok) throw new Error('Audio unavailable');
        return response.arrayBuffer();
      }).then(bytes => context.decodeAudioData(bytes));
      cache.set(file, loading);
      void loading.catch(() => cache.delete(file));
    }
    return cache.get(file);
  }

  function stopWeapon() {
    weaponRequest = null;
    fadeOut(weaponClip, .055);
    weaponClip = null;
  }

  function stop() {
    stopWeapon();
    musicRequest = null;
    fadeOut(musicClip, .14);
    musicClip = null;
  }

  async function playTrack(context, track) {
    if (musicRequest?.context === context && musicRequest.track === track) return;
    stop();
    if (!Object.hasOwn(music, track)) return;
    const [file, level] = music[track];
    const pending = { context, track };
    musicRequest = pending;
    for (const file of effectFiles) void load(context, file).catch(() => {});
    try {
      const buffer = await load(context, file);
      if (musicRequest !== pending || context.state === 'closed') return;
      if (track !== 'clear' && !loops.has(track)) loops.set(track, smoothLoop(buffer));
      musicClip = startClip(context, buffer, { level, loopStart: loops.get(track), attack: .16 });
    } catch {
      if (musicRequest === pending) musicRequest = null;
    }
  }

  function weaponLoop(context, bank, effect) {
    if (!loops.has(effect)) {
      const [start, end] = cues[effect];
      const first = Math.round(start * bank.sampleRate);
      const last = Math.round(end * bank.sampleRate);
      const buffer = context.createBuffer(bank.numberOfChannels, last - first, bank.sampleRate);
      for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
        buffer.copyToChannel(bank.getChannelData(channel).subarray(first, last), channel);
      }
      loops.set(effect, { buffer, loopStart: smoothLoop(buffer, weaponLoops[effect]) });
    }
    return loops.get(effect);
  }

  function playEffect(context, effect, pitch) {
    if (effect === 'step') {
      effect = nextStep;
      nextStep = nextStep === 'stepA' ? 'stepB' : 'stepA';
    }
    if (!Object.hasOwn(cues, effect)) return false;
    const [start, end, gain, file = effectsFile] = cues[effect];
    const level = gain * effectsVolume;
    if (Object.hasOwn(weaponLoops, effect)) {
      if (weaponRequest?.effect === effect && weaponRequest.context === context) return true;
      stopWeapon();
      const pending = { context, effect };
      weaponRequest = pending;
      void load(context, file).then(bank => {
        if (weaponRequest !== pending || context.state === 'closed') return;
        const { buffer, loopStart } = weaponLoop(context, bank, effect);
        weaponClip = startClip(context, buffer, { level, loopStart, attack: .028 });
      }).catch(() => {});
    } else {
      const requestedAt = performance.now();
      void load(context, file).then(bank => {
        if (context.state !== 'running' || performance.now() - requestedAt > 220) return;
        const mix = cueMix[effect];
        startClip(context, bank, {
          level, offset: start, duration: (end ?? bank.duration) - start, pitch: pitch * (mix?.rate ?? 1),
          attack: mix?.attack ?? .004, treble: mix?.treble,
        });
      }).catch(() => {});
    }
    return true;
  }

  const play = gameAudio(button, { iconOnly: true, music: { play: playTrack, stop }, effects: playEffect });
  return {
    setMusic: play.setMusic,
    effect: play,
    weaponLoop(effect) {
      if (effect) {
        if (weaponRequest?.effect !== effect) play(effect);
      } else if (weaponRequest) stopWeapon();
    },
  };
}
