const trackFiles = {
  title: 'title',
  mode: 'plus-10',
  modeSingle: 'plus-single',
  minus: 'minus-20',
  mul99: 'mul-99',
  mul1x: 'mul-1x',
  mul9x: 'mul-9x',
  mix: 'mix',
};

function smoothLoop(buffer) {
  const overlap = Math.min(Math.round(buffer.sampleRate * .06), Math.floor(buffer.length / 2));
  if (overlap < 2) return 0;
  const tail = buffer.length - overlap;
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let index = 0; index < overlap; index++) {
      const mix = (1 - Math.cos(Math.PI * index / (overlap - 1))) / 2;
      samples[tail + index] += (samples[index] - samples[tail + index]) * mix;
    }
  }
  return overlap / buffer.sampleRate;
}

export function mathMusic() {
  const cache = new Map();
  let requested;
  let active;
  let playTrack;

  function prepare(context, track) {
    if (track !== 'title' && track !== playTrack) {
      cache.delete(playTrack);
      playTrack = track;
    }
    const cached = cache.get(track);
    if (cached?.sampleRate === context.sampleRate) return cached.loading;
    const loading = (async () => {
      const url = new URL(`./bgm-${trackFiles[track]}.wav`, import.meta.url);
      const response = await fetch(url);
      if (!response.ok) throw new Error('BGM unavailable');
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
    if (!active) return;
    const { source, gain, context } = active;
    active = null;
    if (context.state === 'closed') return;
    const now = context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + .12);
    source.stop(now + .12);
  }

  async function play(context, track) {
    if (requested?.context === context && requested.track === track) return;
    stop();
    const request = { context, track };
    requested = request;
    try {
      const { buffer, loopStart } = await prepare(context, track);
      if (requested !== request || context.state === 'closed') return;
      const now = context.currentTime;
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = loopStart;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(track === 'title' ? .13 : .10, now + .18);
      source.connect(gain).connect(context.destination);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
      };
      source.start(now);
      active = { source, gain, context };
    } catch {
      if (requested === request) requested = null;
    }
  }

  return { play, stop };
}
