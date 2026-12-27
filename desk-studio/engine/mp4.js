// Puts encoded H.264 pictures and AAC sound into an MP4 file that starts playing at once.
const bytes = (...parts) => {
  const list = parts.flat(Infinity).map((part) => (typeof part === "string" ? Uint8Array.from(part, (letter) => letter.charCodeAt(0)) : typeof part === "number" ? Uint8Array.of(part) : part));
  const all = new Uint8Array(list.reduce((size, one) => size + one.length, 0));
  let at = 0;
  for (const one of list) { all.set(one, at); at += one.length; }
  return all;
};
const u16 = (...values) => values.map((v) => [(v >> 8) & 255, v & 255]).flat();
const u32 = (...values) => bytes(...values.map((v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]));
const box = (name, ...content) => { const body = bytes(...content); return bytes(u32(body.length + 8), name, body); };
const full = (name, version, flags, ...content) => box(name, version, 0, (flags >> 8) & 255, flags & 255, ...content);
const MATRIX = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);
const MOVIE_SCALE = 1000;

const sum = (list) => list.reduce((a, b) => a + b, 0);
/** [value, value, other] as [how many, value] pairs. */
const runs = (values) => values.reduce((list, v) => { const last = list.at(-1); if (last?.[1] === v) last[0] += 1; else list.push([1, v]); return list; }, []);

function track(id, t, seconds) {
  const length = sum(t.durations);
  const media = [
    full("mdhd", 0, 0, u32(0, 0, t.scale, length), u16(0x55c4, 0)),
    full("hdlr", 0, 0, u32(0), t.video ? "vide" : "soun", u32(0, 0, 0), t.video ? "Picture" : "Sound", 0),
    box("minf",
      t.video ? full("vmhd", 0, 1, u16(0, 0, 0, 0)) : full("smhd", 0, 0, u16(0, 0)),
      box("dinf", full("dref", 0, 0, u32(1), full("url ", 0, 1))),
      box("stbl",
        full("stsd", 0, 0, u32(1), t.entry),
        full("stts", 0, 0, u32(runs(t.durations).length), ...runs(t.durations).map((pair) => u32(...pair))),
        t.video ? full("stss", 0, 0, u32(t.keys.length), u32(...t.keys)) : [],
        full("stsc", 0, 0, u32(t.chunks.length), ...t.chunks.map(({ count }, i) => u32(i + 1, count, 1))),
        full("stsz", 0, 0, u32(0, t.samples.length), u32(...t.samples.map((one) => one.length))),
        full("stco", 0, 0, u32(t.chunks.length), u32(...t.chunks.map(({ offset }) => offset))))),
  ];
  return box("trak",
    full("tkhd", 0, 3, u32(0, 0, id, 0, Math.round(seconds * MOVIE_SCALE), 0, 0), u16(0, 0, t.video ? 0 : 0x100, 0), MATRIX, u32((t.width || 0) * 65536, (t.height || 0) * 65536)),
    // The encoder's silent start is skipped, so sound and picture begin together.
    box("edts", full("elst", 0, 0, u32(1, Math.round(seconds * MOVIE_SCALE), t.skip || 0, 0x10000))),
    box("mdia", ...media));
}

const videoEntry = ({ width, height, setup }) => box("avc1", u32(0), u16(0, 1), u32(0, 0, 0, 0), u16(width, height), u32(0x480000, 0x480000, 0), u16(1), new Uint8Array(32), u16(24, 0xffff), box("avcC", setup),
  // Colours as every phone expects them (BT.709).
  box("colr", "nclx", u16(1, 1, 1), 0));
function audioEntry({ rate, setup, bitrate }) {
  const part = (tag, ...content) => { const body = bytes(...content); return bytes(tag, body.length, body); };
  const description = part(3, u16(0), 0, part(4, 0x40, 0x15, 0, 0, 0, u32(bitrate, bitrate), part(5, setup)), part(6, 2));
  return box("mp4a", u32(0), u16(0, 1), u32(0, 0), u16(2, 16, 0, 0), u32(rate * 65536), full("esds", 0, 0, description));
}

/** `video` and `audio`: { samples, durations, scale, setup, … }. `audio` may be missing. */
export function mp4({ video, audio, seconds }) {
  const tracks = [{ ...video, video: true, entry: videoEntry(video) }, ...(audio ? [{ ...audio, entry: audioEntry(audio) }] : [])];
  // Half a second of picture, then half a second of sound, and so on.
  const order = [];
  for (const t of tracks) {
    t.chunks = [];
    let time = 0;
    t.samples.forEach((sample, i) => {
      const slot = Math.floor((time / t.scale) * 2);
      if (t.chunks.at(-1)?.slot !== slot) { const chunk = { slot, count: 0, samples: [], offset: 0 }; t.chunks.push(chunk); order.push(chunk); }
      const chunk = t.chunks.at(-1);
      chunk.count += 1;
      chunk.samples.push(sample);
      time += t.durations[i];
    });
  }
  order.sort((a, b) => a.slot - b.slot);
  const head = box("ftyp", "isom", u32(512), "isomiso2avc1mp41");
  const movie = () => box("moov", full("mvhd", 0, 0, u32(0, 0, MOVIE_SCALE, Math.round(seconds * MOVIE_SCALE), 0x10000), u16(0x100, 0), u32(0, 0), MATRIX, new Uint8Array(24), u32(tracks.length + 1)), ...tracks.map((t, i) => track(i + 1, t, seconds)));
  let at = head.length + movie().length + 8;
  for (const chunk of order) { chunk.offset = at; at += sum(chunk.samples.map((one) => one.length)); }
  return new Blob([head, movie(), u32(8 + sum(order.flatMap(({ samples }) => samples.map((one) => one.length)))), "mdat", ...order.flatMap(({ samples }) => samples)], { type: "video/mp4" });
}
