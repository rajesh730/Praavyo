/** Makes a film's sound: always as loud as it can be, with room left for an encoder. */
export async function renderSound(sound, { seconds, cues, rate = 48000 }) {
  const studio = new OfflineAudioContext(2, Math.round(seconds * rate), rate);
  sound.play(studio, { seconds, cues });
  const buffer = await studio.startRendering();
  const sides = [buffer.getChannelData(0), buffer.getChannelData(1)];
  let peak = 0;
  for (const side of sides) for (const value of side) peak = Math.max(peak, Math.abs(value));
  if (peak) for (const side of sides) for (let i = 0; i < side.length; i += 1) side[i] *= 0.7 / peak;
  return buffer;
}
