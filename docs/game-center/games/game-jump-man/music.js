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
  let requested;
  let source;
  let cachedTitle;
  let cachedTrack;

  function stop() {
    requested = null;
    if (!source) return;
    source.stop();
    source = null;
  }

  async function play(context, track) {
    if (requested?.context === context && requested.track === track) return;
    stop();
    const request = { context, track };
    requested = request;

    try {
      let decoded = track === 'TITLE' ? cachedTitle : cachedTrack;
      if (decoded?.track !== track || decoded.buffer.sampleRate !== context.sampleRate) {
        const url = new URL(`./assets/bgm-${track.toLowerCase()}.wav`, import.meta.url);
        const response = await fetch(url);
        if (!response.ok || requested !== request) return;
        const buffer = await context.decodeAudioData(await response.arrayBuffer());
        if (requested !== request || context.state === 'closed') return;
        decoded = { track, buffer, loopStart: smoothLoop(buffer) };
        if (track === 'TITLE') cachedTitle = decoded;
        else cachedTrack = decoded;
      }

      const loop = context.createBufferSource();
      const gain = context.createGain();
      loop.buffer = decoded.buffer;
      loop.loop = true;
      loop.loopStart = decoded.loopStart;
      gain.gain.setValueAtTime(0, context.currentTime);
      gain.gain.linearRampToValueAtTime(.22, context.currentTime + .2);
      loop.connect(gain).connect(context.destination);
      loop.onended = () => {
        loop.disconnect();
        gain.disconnect();
      };
      loop.start();
      source = loop;
    } catch {
      // A missing or unavailable track must not interrupt gameplay.
    } finally {
      if (requested === request && !source) requested = null;
    }
  }

  return { play, stop };
}
