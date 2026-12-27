// The sound of the kite film, made from noise and plucked strings. No recording is used.
// Notes: D pentatonic, as on a Nepali bansuri.
const NOTE = { D2: 73.42, A2: 110, D3: 146.83, A3: 220, B3: 246.94, D4: 293.66, E4: 329.63, Fs4: 369.99, A4: 440, B4: 493.88, D5: 587.33, E5: 659.26, Fs5: 739.99, A5: 880 };

export function play(studio, { seconds, cues }) {
  const { gust, hit, pull, above } = cues;
  const out = studio.createDynamicsCompressor();
  out.threshold.value = -16;
  out.ratio.value = 3;
  out.connect(studio.destination);

  const node = (type, settings, to) => { const n = studio[`create${type}`](); for (const [key, value] of Object.entries(settings)) { if (n[key] instanceof AudioParam) n[key].value = value; else n[key] = value; } n.connect(to); return n; };
  const curve = (param, points) => points.forEach(([t, v], i) => (i ? param.linearRampToValueAtTime(v, t) : param.setValueAtTime(v, t)));

  // Room: a soft echo that fades within two seconds.
  const room = studio.createConvolver();
  const impulse = studio.createBuffer(2, studio.sampleRate * 2.4, studio.sampleRate);
  let seed = 7;
  const chance = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (const n of [0, 1]) { const side = impulse.getChannelData(n); for (let i = 0; i < side.length; i += 1) side[i] = (chance() * 2 - 1) * (1 - i / side.length) ** 3; }
  room.buffer = impulse;
  const wet = node("Gain", { gain: 0.3 }, out);
  room.connect(wet);

  const hiss = studio.createBuffer(1, studio.sampleRate * 4, studio.sampleRate);
  const raw = hiss.getChannelData(0);
  for (let i = 0; i < raw.length; i += 1) raw[i] = chance() * 2 - 1;
  const noise = (to, from = 0, until = seconds) => { const n = studio.createBufferSource(); n.buffer = hiss; n.loop = true; n.connect(to); n.start(from); n.stop(until); };

  // Wind: a low body and a whistle on top, louder with the gust and softer above the clouds.
  const body = node("Gain", { gain: 0 }, out);
  curve(body.gain, [[0, 0.05], [gust, 0.07], [gust + 0.9, 0.5], [hit, 0.42], [hit + 0.9, 0.2], [pull - 0.2, 0.22], [pull + 0.8, 0.42], [above - 1, 0.5], [above + 0.2, 0.12], [seconds - 1.2, 0.07], [seconds, 0]]);
  const low = node("BiquadFilter", { type: "lowpass", frequency: 300, Q: 0.6 }, body);
  curve(low.frequency, [[0, 260], [gust, 300], [gust + 1, 950], [hit + 1, 420], [pull + 1, 900], [above, 700], [seconds, 350]]);
  noise(low);
  const whistle = node("Gain", { gain: 0 }, out);
  curve(whistle.gain, [[0, 0], [gust, 0], [gust + 0.8, 0.12], [hit + 0.3, 0.02], [pull, 0.02], [pull + 1.6, 0.1], [above, 0.03], [seconds, 0]]);
  const narrow = node("BiquadFilter", { type: "bandpass", frequency: 900, Q: 9 }, whistle);
  curve(narrow.frequency, [[0, 700], [gust, 700], [gust + 1, 1250], [hit, 800], [pull, 800], [pull + 2.6, 1500], [above, 1100], [seconds, 900]]);
  noise(narrow);

  // Paper that flutters, except where the kite lies still in the grass.
  const paper = node("Gain", { gain: 0 }, out);
  curve(paper.gain, [[0, 0.015], [gust, 0.02], [gust + 0.7, 0.09], [hit, 0.1], [hit + 0.05, 0.012], [pull, 0.014], [pull + 0.25, 0.1], [pull + 1.6, 0.05], [above, 0.022], [seconds - 0.5, 0]]);
  const beat = node("Gain", { gain: 0.5 }, paper);
  const flap = node("Gain", { gain: 0.5 }, beat.gain);
  const wing = studio.createOscillator();
  wing.type = "square";
  curve(wing.frequency, [[0, 9], [gust + 1, 24], [pull, 20], [pull + 1, 27], [above, 14], [seconds, 11]]);
  wing.connect(flap);
  wing.start();
  noise(node("BiquadFilter", { type: "bandpass", frequency: 2600, Q: 0.8 }, beat));

  // The fall into the grass.
  const thud = node("Gain", { gain: 0 }, out);
  curve(thud.gain, [[hit, 0], [hit + 0.006, 0.85], [hit + 0.3, 0]]);
  const drum = studio.createOscillator();
  curve(drum.frequency, [[hit, 130], [hit + 0.18, 46]]);
  drum.connect(thud);
  drum.start(hit);
  drum.stop(hit + 0.35);
  const rustle = node("Gain", { gain: 0 }, out);
  curve(rustle.gain, [[hit, 0], [hit + 0.01, 0.34], [hit + 0.5, 0]]);
  noise(node("BiquadFilter", { type: "highpass", frequency: 1900 }, rustle), hit, hit + 0.6);

  /** A plucked string: a short burst that runs round and round and gets softer. */
  const pluck = (t, pitch, loud, long = 1.6) => {
    const size = Math.round(studio.sampleRate * long);
    const buffer = studio.createBuffer(1, size, studio.sampleRate);
    const data = buffer.getChannelData(0);
    const period = Math.round(studio.sampleRate / pitch);
    for (let i = 0; i < size; i += 1) data[i] = i < period ? chance() * 2 - 1 : 0.4982 * (data[i - period] + data[i - period + 1]);
    for (let i = 0; i < 2400; i += 1) data[size - 1 - i] *= i / 2400;
    const string = studio.createBufferSource();
    string.buffer = buffer;
    const level = node("Gain", { gain: loud }, out);
    level.connect(room);
    node("BiquadFilter", { type: "lowpass", frequency: 3600 }, level);
    string.connect(level);
    string.start(t);
  };
  /** A bamboo flute: a sine with breath, a slide into the note and a late vibrato. */
  const flute = (t, pitch, long, loud, slide = 0.94) => {
    const level = node("Gain", { gain: 0 }, out);
    level.connect(room);
    curve(level.gain, [[t, 0], [t + 0.09, loud], [t + long * 0.6, loud * 0.8], [t + long, 0]]);
    for (const [times, part] of [[1, 1], [2, 0.22], [3, 0.07]]) {
      const tone = studio.createOscillator();
      curve(tone.frequency, [[t, pitch * times * slide], [t + 0.1, pitch * times]]);
      const shake = node("Gain", { gain: 0 }, tone.frequency);
      curve(shake.gain, [[t, 0], [t + 0.3, 0], [t + 0.8, pitch * times * 0.009]]);
      const wave = studio.createOscillator();
      wave.frequency.value = 5.2;
      wave.connect(shake);
      tone.connect(node("Gain", { gain: part }, level));
      for (const one of [tone, wave]) { one.start(t); one.stop(t + long); }
    }
    const breath = node("Gain", { gain: 0.09 }, level);
    noise(node("BiquadFilter", { type: "bandpass", frequency: pitch * 2, Q: 2 }, breath), t, t + long);
  };
  const pad = (t, long, pitches, loud) => {
    const level = node("Gain", { gain: 0 }, out);
    level.connect(room);
    curve(level.gain, [[t, 0], [t + long * 0.3, loud], [t + long * 0.75, loud * 0.8], [t + long, 0]]);
    const soft = node("BiquadFilter", { type: "lowpass", frequency: 900 }, level);
    for (const pitch of pitches) for (const off of [-0.25, 0.25]) { const tone = studio.createOscillator(); tone.type = "triangle"; tone.frequency.value = pitch * (1 + off / 100); tone.connect(soft); tone.start(t); tone.stop(t + long); }
  };

  const N = NOTE;
  // Before the gust: two quiet notes, and the second is cut off by the wind.
  flute(0.35, N.A4, 0.7, 0.11);
  flute(1, N.D5, 0.85, 0.1);
  // Lying in the grass: one low string, waiting.
  pluck(4.3, N.D3, 0.2, 1.4);
  // The string goes tight.
  pluck(pull, N.D3, 0.8, 1.8);
  pluck(pull, N.A3, 0.5, 1.8);
  // The climb: plucked notes that rise, closer and closer together.
  [[6.1, "D4"], [6.6, "E4"], [7.1, "Fs4"], [7.6, "A4"], [8.05, "D4"], [8.45, "Fs4"], [8.8, "A4"], [9.1, "B4"], [9.4, "D5"], [9.65, "E5"], [9.9, "Fs5"], [10.12, "A5"]].forEach(([t, note], i) => pluck(t, N[note], 0.2 + i * 0.016, 1.3));
  pad(pull + 0.3, above - pull + 0.9, [N.D3, N.A3], 0.045);
  // Above the clouds.
  pad(above - 0.25, seconds - above + 0.25, [N.D2, N.A2, N.D3, N.Fs4, N.A4], 0.075);
  pluck(above, N.D3, 0.42, 2.4);
  pluck(above + 0.02, N.D5, 0.26, 2.4);
  [[above + 0.45, "A4", 0.55], [above + 0.95, "D5", 0.6], [above + 1.5, "Fs5", 0.95], [above + 2.4, "E5", 0.5], [above + 2.9, "D5", 1.9]].forEach(([t, note, long]) => flute(t, N[note], long, 0.17));
}
