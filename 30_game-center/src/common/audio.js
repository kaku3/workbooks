import { load, save } from './storage.js';

const notes = {
  correct: [520, 720],
  wrong: [210, 145],
  jump: [330, 580],
  land: [230],
  item: [490, 680, 870],
  hit: [160, 100],
};

export function gameAudio(button, { iconOnly = false } = {}) {
  let enabled = load('sound', false) === true;
  let context;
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
    void closing.close().catch(() => {});
  }

  function play(name, pitch = 1) {
    if (!enabled || !pageActive || document.hidden || typeof AudioContext === 'undefined') return;
    try {
      context ??= new AudioContext();
      if (context.state === 'suspended') void context.resume().catch(() => {});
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
