// Ember Clash — every sound is synthesized with WebAudio: no audio files, no network.
// Punches are filtered noise plus a falling sine thump; the bell is a struck triangle with
// harmonics; the music is a small bass-and-hat loop scheduled ahead of time. The context
// is created on the first key press or click, so browsers' autoplay rules are satisfied.
export function createAudio() {
  let ctx = null;
  let master = null;
  let musicTimer = null;
  let musicStep = 0;
  let musicOn = true;

  function ensure() {
    if (!ctx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      ctx = new AudioContextClass();
      master = ctx.createGain();
      master.gain.value = 0.45;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone({ freq, freqEnd = null, dur = 0.15, type = 'sine', vol = 0.5, when = 0 }) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise({ dur = 0.1, vol = 0.4, filterFreq = 1200, filterEnd = null, type = 'bandpass', when = 0 }) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + when;
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(filterFreq, t0);
    if (filterEnd !== null) filter.frequency.exponentialRampToValueAtTime(Math.max(20, filterEnd), t0 + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
    source.stop(t0 + dur + 0.02);
  }

  // A short bass-and-hat loop at 132 BPM: a minor-key bassline under a ticking hat.
  const BASSLINE = [55, 0, 55, 65.41, 0, 55, 49, 58.27, 55, 0, 55, 65.41, 73.42, 0, 65.41, 58.27];
  const STEP_SECONDS = 60 / 132 / 2;
  function scheduleMusicStep() {
    if (!ctx || !musicOn) return;
    const note = BASSLINE[musicStep % BASSLINE.length];
    if (note > 0) tone({ freq: note, dur: STEP_SECONDS * 0.9, type: 'triangle', vol: 0.32 });
    if (musicStep % 2 === 0) noise({ dur: 0.03, vol: 0.07, filterFreq: 6000, type: 'highpass' });
    musicStep += 1;
  }

  return {
    unlock() {
      ensure();
    },
    startMusic() {
      if (!ensure() || musicTimer !== null) return;
      musicTimer = window.setInterval(scheduleMusicStep, STEP_SECONDS * 1000);
    },
    toggleMusic() {
      musicOn = !musicOn;
      return musicOn;
    },
    punch(power = 1) {
      noise({ dur: 0.09, vol: 0.5 * power, filterFreq: 900, filterEnd: 200 });
      tone({ freq: 170, freqEnd: 55, dur: 0.14, type: 'sine', vol: 0.7 * power });
    },
    blockHit() {
      tone({ freq: 880, dur: 0.06, type: 'square', vol: 0.16 });
      tone({ freq: 1318, dur: 0.08, type: 'square', vol: 0.1 });
      noise({ dur: 0.05, vol: 0.2, filterFreq: 3500 });
    },
    whiff() {
      noise({ dur: 0.12, vol: 0.16, filterFreq: 1800, filterEnd: 500 });
    },
    jump() {
      tone({ freq: 280, freqEnd: 620, dur: 0.14, type: 'sine', vol: 0.22 });
    },
    land() {
      noise({ dur: 0.06, vol: 0.18, filterFreq: 400, filterEnd: 120 });
    },
    specialCast() {
      tone({ freq: 220, freqEnd: 990, dur: 0.25, type: 'sawtooth', vol: 0.2 });
      noise({ dur: 0.25, vol: 0.16, filterFreq: 900, filterEnd: 3200 });
    },
    koBoom() {
      tone({ freq: 95, freqEnd: 28, dur: 0.8, type: 'sine', vol: 0.9 });
      noise({ dur: 0.7, vol: 0.5, filterFreq: 700, filterEnd: 90, type: 'lowpass' });
      tone({ freq: 55, freqEnd: 30, dur: 0.9, type: 'triangle', vol: 0.4, when: 0.05 });
    },
    bell() {
      tone({ freq: 1244, dur: 0.7, type: 'triangle', vol: 0.4 });
      tone({ freq: 1866, dur: 0.5, type: 'sine', vol: 0.18 });
      tone({ freq: 1244, dur: 0.7, type: 'triangle', vol: 0.3, when: 0.35 });
    },
    click() {
      tone({ freq: 660, dur: 0.05, type: 'square', vol: 0.12 });
    },
  };
}
