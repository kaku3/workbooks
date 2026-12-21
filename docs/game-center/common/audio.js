import { load, save } from './storage.js';

const notes = {
  correct: [520, 720],
  wrong: [210, 145],
  jump: [330, 580],
  land: [230],
  item: [490, 680, 870],
  hit: [160, 100],
};

const impacts = {
  slash: { filter: 'highpass', cutoff: [2400, 650], tone: [1450, 810], volume: .16, duration: .095 },
  spike: { filter: 'bandpass', cutoff: [1120, 410], tone: [340, 105], volume: .19, duration: .14 },
  wall: { filter: 'lowpass', cutoff: [2700, 350], tone: [175, 65], volume: .21, duration: .19 },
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
  toneGain.gain.setValueAtTime(.04, start);
  toneGain.gain.exponentialRampToValueAtTime(.001, end);
  tone.connect(toneGain).connect(context.destination);
  tone.start(start);
  tone.stop(end);
}

export function gameAudio(button, { iconOnly = false } = {}) {
  let enabled = load('sound', false) === true;
  let context;
  let noise;
  let pageActive = true;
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
    if (enabled) play('item');
    else releaseAudio();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) releaseAudio();
  });
  window.addEventListener('pagehide', () => {
    pageActive = false;
    releaseAudio();
  });
  window.addEventListener('pageshow', () => { pageActive = true; });

  function releaseAudio() {
    if (!context) return;
    const closing = context;
    context = undefined;
    noise = undefined;
    void closing.close().catch(() => {});
  }

  function play(name, pitch = 1) {
    if (!enabled || !pageActive || document.hidden || typeof AudioContext === 'undefined') return;
    try {
      context ??= new AudioContext();
      if (context.state === 'suspended') void context.resume().catch(() => {});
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
        return;
      }
      const now = context.currentTime;
      notes[name].forEach((frequency, index) => {
        const start = now + index * .065;
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = 'triangle';
        oscillator.frequency.value = frequency * pitch;
        gain.gain.setValueAtTime(.055, start);
        gain.gain.exponentialRampToValueAtTime(.001, start + .11);
        oscillator.connect(gain).connect(context.destination);
        oscillator.start(start);
        oscillator.stop(start + .12);
      });
    } catch {
      // Audio can be unavailable in a restricted browser context.
    }
  }
  return play;
}
