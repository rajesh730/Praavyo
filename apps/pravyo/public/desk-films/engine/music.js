// Quiet music for lessons, made from numbers. It leaves room for thinking.
const D = 146.83;
/** Steps of a pentatonic scale, as on a Nepali bansuri. */
const pitch = (step) => D * 2 ** (Math.floor(step / 5) + [0, 2, 4, 7, 9][((step % 5) + 5) % 5] / 12);

export function music(studio, { seconds, tune, every = 1.6, bells = [], drums = [] }) {
  const out = studio.createDynamicsCompressor();
  out.connect(studio.destination);
  const room = studio.createDelay(1);
  room.delayTime.value = 0.31;
  const back = studio.createGain();
  back.gain.value = 0.32;
  room.connect(back); back.connect(room); back.connect(out);
  const tone = (t, hertz, loud, long, type = "sine", attack = 0.01) => {
    if (t + long > seconds) return;
    const wave = studio.createOscillator();
    const level = studio.createGain();
    wave.type = type;
    wave.frequency.value = hertz;
    level.gain.setValueAtTime(0, t);
    level.gain.linearRampToValueAtTime(loud, t + attack);
    level.gain.exponentialRampToValueAtTime(0.0008, t + long);
    wave.connect(level); level.connect(out); level.connect(room);
    wave.start(t); wave.stop(t + long);
  };
  for (let i = 0, t = 0.2; t < seconds - 2; i += 1, t += every / 2) {
    const step = tune[i % tune.length];
    if (step !== null) { tone(t, pitch(step + 5), 0.13, 1.5, "triangle"); tone(t, pitch(step + 10), 0.035, 0.8); }
    if (i % 8 === 0) for (const low of [0, 3]) tone(t, pitch(low - 5) , 0.09, every * 4, "triangle", 1.2);
  }
  for (const [t, step] of bells) for (const [times, loud] of [[1, 0.2], [2.76, 0.07], [5.4, 0.03]]) tone(t, pitch(step + 10) * times, loud, 2.2 / times + 0.5);
  for (const t of drums) { tone(t, 78, 0.5, 0.28); tone(t, 156, 0.16, 0.12); }
}
