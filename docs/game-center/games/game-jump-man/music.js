function smoothLoop(buffer) {
  const overlap = Math.min(Math.round(buffer.sampleRate * .04), Math.floor(buffer.length / 2));
  if (overlap < 2) return 0;
  const tail = buffer.length - overlap;
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let index = 0; index < overlap; index++) {
      const mix = (1 - Math.cos(Math.PI * index / (overlap - 1))) / 2;
      samples[tail + index] += (samples[index] - samples[tail + index]) * mix;
    }
  }
  // The tail now plays the opening overlap, so resume just after it.
  return overlap / buffer.sampleRate;
}

export function jumpMusic() {
  const cache = new Map();
  let requested;
  let active;
  let stageTrack;
  let interruptedStage;

  function prepare(context, track) {
    if (track !== 'TITLE' && track !== 'FEVER' && track !== stageTrack) {
      cache.delete(stageTrack);
      stageTrack = track;
    }
    const cached = cache.get(track);
    if (cached?.sampleRate === context.sampleRate) return cached.loading;
    const loading = (async () => {
      const url = new URL(`./assets/bgm-${track.toLowerCase()}.wav`, import.meta.url);
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Music unavailable: ${track}`);
      const buffer = await context.decodeAudioData(await response.arrayBuffer());
      return { buffer, loopStart: smoothLoop(buffer) };
    })();
    cache.set(track, { sampleRate: context.sampleRate, loading });
    void loading.catch(() => {
      if (cache.get(track)?.loading === loading) cache.delete(track);
    });
    return loading;
  }

  function stop() {
    requested = null;
    active?.source.stop();
    active = null;
  }

  async function play(context, track) {
    if (requested?.context === context && requested.track === track) return;
    const request = { context, track };
    requested = request;
    if (active?.track === track && active.context === context) return;
    if (track !== 'TITLE' && track !== 'FEVER') void prepare(context, 'FEVER').catch(() => {});

    try {
      const { buffer, loopStart } = await prepare(context, track);
      if (requested !== request || context.state === 'closed') return;
      const now = context.currentTime;
      if (track === 'FEVER' && active && active.track === stageTrack) {
        const elapsed = active.offset + now - active.started;
        const { duration } = active.source.buffer;
        const loopStart = active.source.loopStart;
        const offset = elapsed < duration ? elapsed : loopStart + (elapsed - duration) % (duration - loopStart);
        interruptedStage = { track: stageTrack, offset };
      }

      const loop = context.createBufferSource();
      const gain = context.createGain();
      loop.buffer = buffer;
      loop.loop = true;
      loop.loopStart = loopStart;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(track === 'FEVER' ? .16 : .22, now + (track === 'FEVER' ? .025 : .10));
      loop.connect(gain).connect(context.destination);
      loop.onended = () => {
        loop.disconnect();
        gain.disconnect();
      };
      const offset = interruptedStage?.track === track ? interruptedStage.offset : 0;
      if (track !== 'FEVER') interruptedStage = null;
      active?.source.stop();
      loop.start(now, offset);
      active = { source: loop, context, track, started: now, offset };
    } catch {
      // A missing or unavailable track must not interrupt gameplay.
      if (requested === request) requested = null;
    }
  }

  return { play, stop, reset: () => { interruptedStage = null; } };
}
