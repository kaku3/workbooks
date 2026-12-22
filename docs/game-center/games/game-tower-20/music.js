const pitchClasses = { C: 0, Db: 1, D: 2, Eb: 3, E: 4, F: 5, Gb: 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
const chords = {
  Am: ['A2', 'E3', 'C4'], Bb: ['Bb2', 'F3', 'D4'], C: ['C3', 'G3', 'E4'], Cm: ['C3', 'G3', 'Eb4'],
  D: ['D3', 'A3', 'Gb4'], Dm: ['D3', 'A3', 'F4'], Eb: ['Eb3', 'Bb3', 'G4'], Em: ['E3', 'B3', 'G4'],
  F: ['F2', 'C3', 'A3'], G: ['G2', 'D3', 'B3'], Gm: ['G2', 'D3', 'Bb3'], Ab: ['Ab2', 'Eb3', 'C4'],
  A: ['A2', 'E3', 'Db4'], B: ['B2', 'Gb3', 'Eb4'], Fm: ['F2', 'C3', 'Ab3'],
};
const music = {
  title: {
    bpm: 84, harmony: ['Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'Gm', 'A'],
    melody: [
      'A4 - D5 - F5 E5 D5 -', 'F4 - Bb4 D5 C5 - A4 -', 'A4 C5 F5 - E5 - C5 -', 'G4 - C5 B4 G4 - E4 -',
      'A4 - D5 F5 A5 - G5 F5', 'D5 - Bb4 - C5 D5 F5 -', 'G5 - F5 D5 Bb4 - A4 -', 'Db5 - E5 - A4 - - -',
    ],
    arpeggio: [0, 1, -1, 2, 1, -1, 2, -1], bass: [0, 4], lead: 'triangle', sustain: true,
  },
  shop: {
    bpm: 112, harmony: ['G', 'Em', 'Am', 'D', 'G', 'C', 'Am', 'D'],
    melody: [
      'B4 D5 E5 - D5 B4 A4 -', 'G4 B4 D5 - E5 D5 B4 -', 'A4 C5 E5 G5 - E5 C5 -', 'A4 - Gb4 A4 D5 - C5 -',
      'B4 D5 G5 - Gb5 E5 D5 -', 'C5 E5 G5 E5 D5 - C5 -', 'A4 C5 E5 - G5 E5 C5 -', 'D5 - A4 Gb4 A4 - - -',
    ],
    arpeggio: [-1, 2, 1, -1, -1, 2, 1, -1], bass: [0, 3, 6], lead: 'sine', sustain: false,
  },
  small: {
    bpm: 106, harmony: ['Am', 'C', 'G', 'Em', 'Am', 'F', 'Dm', 'Em'],
    melody: [
      'A4 - C5 A4 E4 - G4 -', 'G4 - E5 D5 C5 - E4 -', 'B4 - D5 B4 G4 A4 B4 -', 'E4 G4 B4 - - G4 E4 -',
      'A4 C5 E5 - G5 E5 C5 -', 'A4 - C5 A4 F4 - G4 -', 'F4 A4 D5 - C5 A4 F4 -', 'G4 - B4 G4 E4 - - -',
    ],
    arpeggio: [1, -1, 2, 1, -1, 2, 1, -1], bass: [0, 4, 6], lead: 'triangle', sustain: false,
  },
  medium: {
    bpm: 96, harmony: ['Em', 'C', 'G', 'D', 'Em', 'Am', 'C', 'B'],
    melody: [
      'E4 - G4 B4 - A4 G4 -', 'E4 - G4 C5 - B4 G4 -', 'D5 B4 - G4 A4 - B4 -', 'Gb4 - A4 - D5 C5 A4 -',
      'B4 - E5 D5 B4 - A4 G4', 'A4 - C5 E5 D5 - C5 -', 'G4 E4 G4 C5 B4 - G4 -', 'Gb4 - Eb4 Gb4 B4 - - -',
    ],
    arpeggio: [0, -1, 1, 2, 1, -1, 2, 1], bass: [0, 3, 6], lead: 'triangle', sustain: true,
  },
  large: {
    bpm: 76, harmony: ['Cm', 'Ab', 'Eb', 'Gm', 'Cm', 'Fm', 'Ab', 'G'],
    melody: [
      'C4 - - G4 Bb4 - G4 -', 'Eb4 - C4 - Ab3 - C4 -', 'G4 - Bb4 - Eb5 - D5 -', 'D4 - G4 - Bb4 A4 G4 -',
      'C4 - G4 - Eb5 D5 C5 -', 'Ab4 - F4 - C5 - Ab4 -', 'Eb4 - Ab4 C5 Bb4 - G4 -', 'D4 - B3 - G4 - - -',
    ],
    arpeggio: [0, -1, -1, 1, -1, 2, -1, -1], bass: [0, 4], lead: 'sine', sustain: true,
  },
};

export function explorationTrack(map) {
  const area = map.length * map[0].length;
  return area <= 81 ? 'small' : area <= 169 ? 'medium' : 'large';
}

function frequency(note, octaveShift = 0) {
  const midi = (Number(note.at(-1)) + 1 + octaveShift) * 12 + pitchClasses[note.slice(0, -1)];
  return 440 * 2 ** ((midi - 69) / 12);
}

function tone(context, note, start, duration, { type, level, attack = .016, octave = 0 }) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const end = start + duration;
  oscillator.type = type;
  oscillator.frequency.value = frequency(note, octave);
  gain.gain.setValueAtTime(.0001, start);
  gain.gain.linearRampToValueAtTime(level, start + attack);
  gain.gain.exponentialRampToValueAtTime(.0001, end);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(end);
}

function renderLoop(track) {
  const beat = 60 / track.bpm;
  const sampleRate = 24000;
  const context = new OfflineAudioContext(1, Math.ceil(track.harmony.length * 4 * beat * sampleRate), sampleRate);
  for (const [index, chord] of track.harmony.entries()) {
    const notes = chords[chord];
    const bar = index * 4 * beat;
    for (const step of track.bass) {
      const note = step === 0 ? notes[0] : notes[1];
      tone(context, note, bar + step * beat / 2, beat * .92, { type: 'sine', level: .23 });
    }
    if (track.sustain) {
      for (const note of notes.slice(1)) {
        tone(context, note, bar, beat * 3.92, { type: 'sine', level: .064, attack: .17 });
      }
    }
    for (const [step, pitch] of track.arpeggio.entries()) {
      if (pitch < 0) continue;
      tone(context, notes[pitch], bar + step * beat / 2, beat * .43, { type: 'triangle', level: .082, octave: 1 });
    }
    const melody = track.melody[index].split(' ');
    for (const [step, note] of melody.entries()) {
      if (note === '-') continue;
      const next = melody.findIndex((value, i) => i > step && value !== '-');
      const length = (next === -1 ? melody.length : next) - step;
      tone(context, note, bar + step * beat / 2, length * beat * .44, { type: track.lead, level: .19 });
    }
  }
  return context.startRendering();
}

export function towerMusic() {
  const loops = new Map();
  let request;
  let active;

  function stop() {
    request = null;
    if (!active) return;
    const { context, source, gain } = active;
    active = null;
    if (context.state === 'closed') return;
    const now = context.currentTime;
    if (context.state === 'running') {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0, now, .05);
      source.stop(now + .23);
    } else source.stop(now);
  }

  async function play(context, key) {
    if (request?.context === context && request.key === key) return;
    stop();
    const pending = { context, key };
    request = pending;
    try {
      if (!loops.has(key)) loops.set(key, renderLoop(music[key]));
      const buffer = await loops.get(key);
      if (request !== pending || context.state === 'closed') return;
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      source.loop = true;
      const now = context.currentTime;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(.23, now + .25);
      source.connect(gain).connect(context.destination);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
      };
      source.start(now);
      active = { context, source, gain };
    } catch {
      if (request === pending) request = null;
      loops.delete(key);
    }
  }

  return { play, stop };
}
