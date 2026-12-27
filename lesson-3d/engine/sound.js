// The sound of a lesson on one clock: the voice, a quiet heartbeat and soft music made here.
// Works in a live AudioContext and in an OfflineAudioContext (to measure it).

const BEAT = 0.86; // the same as in film.js
const CHORDS = [[196, 246.9, 293.7], [164.8, 196, 246.9], [130.8, 164.8, 196], [146.8, 185, 220]];

/** Plays everything from second `from` of the lesson. Returns how to stop it. */
export function playSound(context, { times, voices, from = 0, start = context.currentTime + 0.06 - from }) {
  const zero = start;
  const out = context.createGain();
  out.gain.value = 0.8; // room to spare, so that no phone distorts it
  const guard = context.createDynamicsCompressor();
  guard.threshold.value = -9;
  guard.ratio.value = 8;
  out.connect(guard).connect(context.destination);
  const under = context.createGain(); // everything but the voice; lower while someone speaks
  under.connect(out);
  under.gain.value = 1;
  const running = [];

  times.lines.forEach((line, i) => {
    if (line.to <= from) return;
    const source = context.createBufferSource();
    source.buffer = voices[i];
    source.connect(out);
    source.start(zero + Math.max(line.from, from), Math.max(0, from - line.from));
    running.push(source);
    under.gain.setTargetAtTime(0.42, zero + Math.max(line.from - 0.15, from), 0.12);
    under.gain.setTargetAtTime(1, zero + line.to, 0.25);
  });

  const tone = (type, pitch, at, long, loud, { to = pitch, soft = 0.01, low = 0 } = {}) => {
    if (at < from) return;
    const source = context.createOscillator();
    const level = context.createGain();
    source.type = type;
    source.frequency.setValueAtTime(pitch, zero + at);
    if (to !== pitch) source.frequency.exponentialRampToValueAtTime(to, zero + at + long * 0.6);
    level.gain.setValueAtTime(0.0001, zero + at);
    level.gain.linearRampToValueAtTime(loud, zero + at + soft);
    level.gain.exponentialRampToValueAtTime(0.0001, zero + at + long);
    let last = source.connect(level);
    if (low) { const filter = context.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = low; last = last.connect(filter); }
    last.connect(under);
    source.start(zero + at);
    source.stop(zero + at + long + 0.05);
    running.push(source);
  };

  // The heartbeat: "lub" as the strong rooms close, "dub" as they open. Two pitches, so small phone speakers carry it too.
  for (let at = 0; at < times.seconds; at += BEAT) {
    tone("sine", 92, at + BEAT * 0.24, 0.2, 0.3, { to: 48 });
    tone("triangle", 190, at + BEAT * 0.24, 0.09, 0.07, { to: 90 });
    tone("sine", 118, at + BEAT * 0.58, 0.14, 0.18, { to: 66 });
    tone("triangle", 240, at + BEAT * 0.58, 0.07, 0.045, { to: 120 });
  }
  // Slow chords, and a small bell on each of them.
  const bar = BEAT * 6;
  for (let i = 0; i * bar < times.seconds - 1; i += 1) {
    const chord = CHORDS[i % CHORDS.length];
    chord.forEach((pitch) => tone("triangle", pitch, i * bar, bar * 1.25, 0.05, { soft: bar * 0.35, low: 900 }));
    [2, 0, 1].forEach((n, k) => tone("sine", chord[n] * 2, i * bar + BEAT * (1 + k * 2), 1.5, 0.045));
  }
  // The air: a light run upwards as the drop takes in oxygen.
  const lungs = times.cue.lungs;
  if (lungs) [587.3, 740, 880, 1174.7].forEach((pitch, i) => tone("sine", pitch, lungs.from + lungs.long * 0.66 + i * 0.13, 1, 0.07));

  return {
    mute: (off) => { out.gain.value = off ? 0 : 0.8; },
    stop: () => { running.forEach((source) => { try { source.stop(); } catch { /* not started yet */ } }); out.disconnect(); },
  };
}
