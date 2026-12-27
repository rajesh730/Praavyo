// Draws a film frame by frame, encodes it with its sound, and gives back one MP4.
import { mp4 } from "./mp4.js";

const RATE = 48000;
const SOUND_BITS = 192000;
const failed = (what) => (error) => { throw new Error(`${what}: ${error.message}`); };

async function encodePicture({ canvas, frame, fps, seconds }) {
  const { width, height } = canvas;
  const track = { samples: [], durations: [], keys: [], scale: fps * 1000, width, height };
  let last = -1;
  const encoder = new VideoEncoder({
    error: failed("Picture"),
    output(chunk, extra) {
      if (chunk.timestamp <= last) throw new Error("The encoder changed the order of the pictures");
      last = chunk.timestamp;
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      track.samples.push(data);
      track.durations.push(1000);
      if (chunk.type === "key") track.keys.push(track.samples.length);
      if (extra?.decoderConfig?.description) track.setup = new Uint8Array(extra.decoderConfig.description);
    },
  });
  encoder.configure({ codec: "avc1.640028", width, height, framerate: fps, bitrate: Math.round(width * height * 4.8), avc: { format: "avc" }, latencyMode: "quality" });
  const frames = Math.round(seconds * fps);
  for (let i = 0; i < frames; i += 1) {
    frame(i / fps);
    const picture = new VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) });
    encoder.encode(picture, { keyFrame: i % (fps * 2) === 0 });
    picture.close();
    while (encoder.encodeQueueSize > 3) await new Promise((done) => setTimeout(done, 1));
  }
  await encoder.flush();
  if (track.samples.length !== frames) throw new Error(`${track.samples.length} of ${frames} pictures were encoded`);
  return track;
}

async function encodeSound(sound, seconds, cues) {
  const studio = new OfflineAudioContext(2, Math.round(seconds * RATE), RATE);
  sound.play(studio, { seconds, cues });
  const buffer = await studio.startRendering();
  const sides = [buffer.getChannelData(0), buffer.getChannelData(1)];
  let peak = 0;
  for (const side of sides) for (const value of side) peak = Math.max(peak, Math.abs(value));
  // Always as loud as it can be with room left for the encoder.
  const gain = peak ? 0.7 / peak : 0;
  // `skip`: silence the encoder puts first. Edge on Windows adds none; `check` shows it if another browser does.
  const track = { samples: [], durations: [], scale: RATE, rate: RATE, bitrate: SOUND_BITS, skip: 0 };
  const encoder = new AudioEncoder({
    error: failed("Sound"),
    output(chunk, extra) {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      track.samples.push(data);
      track.durations.push(1024);
      if (extra?.decoderConfig?.description) track.setup = new Uint8Array(extra.decoderConfig.description);
    },
  });
  encoder.configure({ codec: "mp4a.40.2", sampleRate: RATE, numberOfChannels: 2, bitrate: SOUND_BITS });
  const STEP = 4800;
  for (let at = 0; at < buffer.length; at += STEP) {
    const size = Math.min(STEP, buffer.length - at);
    const data = new Float32Array(size * 2);
    sides.forEach((side, n) => { for (let i = 0; i < size; i += 1) data[n * size + i] = side[at + i] * gain; });
    const piece = new AudioData({ format: "f32-planar", sampleRate: RATE, numberOfFrames: size, numberOfChannels: 2, timestamp: Math.round((at / RATE) * 1e6), data });
    encoder.encode(piece);
    piece.close();
  }
  await encoder.flush();
  return track;
}

export async function recordFilm({ canvas, frame, fps, seconds, sound, cues }) {
  const started = performance.now();
  const [video, audio] = await Promise.all([encodePicture({ canvas, frame, fps, seconds }), sound && encodeSound(sound, seconds, cues)]);
  const file = mp4({ video, audio, seconds });
  return { video: file, report: { seconds, pictures: video.samples.length, size: `${canvas.width}x${canvas.height}`, megabytes: +(file.size / 1e6).toFixed(1), sound: Boolean(audio), drawnIn: Math.round((performance.now() - started) / 1000) } };
}
