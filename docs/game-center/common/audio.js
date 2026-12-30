import { load, save } from './storage.js';

const notes = {
  correct: [520, 720],
  wrong: [210, 145],
  jump: [330, 580],
  land: [230],
  item: [490, 680, 870],
  register: [1320, 1980],
  hit: [160, 100],
};

const jingles = {
  mathWrong: [[392, 0, .08], [311, .07, .10], [233, .14, .14]],
  mathStreakMax: [[520, 0, .09], [720, .065, .11], [480, .14, .17], [606, .14, .17], [720, .14, .19]],
  goldKey: [[784, 0, .10], [1047, .07, .11], [1319, .14, .17], [1568, .14, .17]],
  floorClear: [[523, 0, .12], [659, .08, .11], [784, .16, .13], [659, .24, .16], [1047, .24, .16]],
  gameOver: [[392, 0, .13], [311, .10, .16], [196, .22, .25]],
};

function playNote(context, frequency, start, duration = .11, volume = .055) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(.001, start + duration);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + .01);
}

const impacts = {
  slash: { filter: 'highpass', cutoff: [2400, 650], tone: [1450, 810], volume: .16, duration: .095 },
  spike: { filter: 'bandpass', cutoff: [1120, 410], tone: [340, 105], volume: .19, duration: .14 },
  wall: { filter: 'lowpass', cutoff: [2700, 350], tone: [175, 65], volume: .21, duration: .19 },
  step: { filter: 'lowpass', cutoff: [720, 240], tone: [117, 64], volume: .085, toneLevel: .024, duration: .078 },
  door: { filter: 'bandpass', cutoff: [540, 182], tone: [230, 98], volume: .14, toneLevel: .048, duration: .31 },
  register: { filter: 'bandpass', cutoff: [2450, 880], tone: [470, 220], volume: .17, duration: .065 },
  chest: { filter: 'bandpass', cutoff: [1500, 450], tone: [240, 115], volume: .14, duration: .13 },
};
const noiseDuration = Math.max(...Object.values(impacts).map(impact => impact.duration));

function impactSound(context, noise, impact, pitch) {
  const start = context.currentTime;
  const end = start + impact.duration;
  const burst = context.createBufferSource();
  burst.buffer = noise;
  const filter = context.createBiquadFilter();
  filter.type = impact.filter;
  filter.frequency.setValueAtTime(impact.cutoff[0] * pitch, start);
  filter.frequency.exponentialRampToValueAtTime(impact.cutoff[1] * pitch, end);
  const burstGain = context.createGain();
  burstGain.gain.setValueAtTime(.001, start);
  burstGain.gain.exponentialRampToValueAtTime(impact.volume, start + .008);
  burstGain.gain.exponentialRampToValueAtTime(.001, end);
  burst.connect(filter).connect(burstGain).connect(context.destination);
  burst.start(start);
  burst.stop(end);

  const tone = context.createOscillator();
  tone.type = 'triangle';
  tone.frequency.setValueAtTime(impact.tone[0] * pitch, start);
  tone.frequency.exponentialRampToValueAtTime(impact.tone[1] * pitch, end);
  const toneGain = context.createGain();
  toneGain.gain.setValueAtTime(impact.toneLevel ?? .04, start);
  toneGain.gain.exponentialRampToValueAtTime(.001, end);
  tone.connect(toneGain).connect(context.destination);
  tone.start(start);
  tone.stop(end);
}

export function gameAudio(button, { iconOnly = false, music, effects } = {}) {
  let enabled = load('sound', false) === true;
  let context;
  let noise;
  let pageActive = true;
  let track = null;
  function update() {
    const label = enabled ? '音を消す' : '音を出す';
    if (iconOnly) button.title = label;
    else button.textContent = label;
    button.setAttribute('aria-pressed', String(enabled));
  }
  update();
  button.addEventListener('click', () => {
    enabled = !enabled;
    save('sound', enabled);
    update();
    if (enabled) {
      play('item');
      updateMusic();
    }
    else releaseAudio();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) releaseAudio();
    else updateMusic();
  });
  window.addEventListener('pagehide', () => {
    pageActive = false;
    releaseAudio();
  });
  window.addEventListener('pageshow', () => {
    pageActive = true;
    updateMusic();
  });

  if (music) {
    const wakeMusic = () => {
      if (context?.state !== 'running') updateMusic();
    };
    document.addEventListener('pointerdown', wakeMusic);
    document.addEventListener('keydown', wakeMusic);
  }

  function releaseAudio() {
    music?.stop();
    if (!context) return;
    const closing = context;
    context = undefined;
    noise = undefined;
    void closing.close().catch(() => {});
  }

  function openAudio() {
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume().catch(() => {});
    return context;
  }

  function updateMusic() {
    if (!music || !enabled || !pageActive || document.hidden || typeof AudioContext === 'undefined') return;
    if (!track) {
      music.stop();
      return;
    }
    try {
      void music.play(openAudio(), track);
    } catch {
      // Audio can be unavailable in a restricted browser context.
    }
  }

  function play(name, pitch = 1) {
    if (!enabled || !pageActive || document.hidden || typeof AudioContext === 'undefined') return;
    try {
      openAudio();
      if (effects?.(context, name, pitch)) return;
      if (Object.hasOwn(jingles, name)) {
        const now = context.currentTime;
        for (const [frequency, offset, duration] of jingles[name]) {
          playNote(context, frequency * pitch, now + offset, duration, .04);
        }
        return;
      }
      if (Object.hasOwn(impacts, name)) {
        if (!noise) {
          noise = context.createBuffer(1, Math.ceil(context.sampleRate * noiseDuration), context.sampleRate);
          const samples = noise.getChannelData(0);
          let seed = 1;
          for (let i = 0; i < samples.length; i++) {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            samples[i] = seed / 0x80000000 - 1;
          }
        }
        impactSound(context, noise, impacts[name], pitch);
        if (!Object.hasOwn(notes, name)) return;
      }
      const now = context.currentTime + (name === 'register' ? .035 : 0);
      (notes[name] ?? []).forEach((frequency, index) => {
        playNote(context, frequency * pitch, now + index * .065);
      });
    } catch {
      // Audio can be unavailable in a restricted browser context.
    }
  }
  play.setMusic = next => {
    if (next === track) return;
    track = next;
    updateMusic();
  };
  return play;
}
