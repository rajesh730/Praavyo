// node lesson-3d/tools/voice-pack.mjs heart   voice/*.wav -> small voice/*.m4a, equally loud, and lengths.json
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { HOME } from "./server.mjs";
const BIN = process.env.FFMPEG || join(HOME, "..", "video tools", "apps", "tools", "ffmpeg", "bin");
const folder = join(HOME, "lessons", process.argv[2]);
const { says } = JSON.parse(readFileSync(join(folder, "words.json"), "utf8"));
const TRIM = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.04,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.12,areverse,highpass=f=70";
const LOUD = "loudnorm=I=-17:TP=-2:LRA=9";
const lengths = says.map(({ id }) => {
  const from = join(folder, "voice", `${id}.wav`);
  const to = join(folder, "voice", `${id}.m4a`);
  const heard = spawnSync(join(BIN, "ffmpeg.exe"), ["-hide_banner", "-i", from, "-af", `${TRIM},${LOUD}:print_format=json`, "-f", "null", "-"], { encoding: "utf8" }).stderr;
  const m = JSON.parse(heard.slice(heard.lastIndexOf("{"), heard.lastIndexOf("}") + 1));
  execFileSync(join(BIN, "ffmpeg.exe"), ["-v", "error", "-y", "-i", from, "-af", `${TRIM},${LOUD}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`, "-ar", "24000", "-ac", "1", "-c:a", "aac", "-b:a", "48k", "-movflags", "+faststart", to]);
  const long = Number(execFileSync(join(BIN, "ffprobe.exe"), ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", to], { encoding: "utf8" }));
  console.log(id, long.toFixed(2), "s, was", m.input_i, "LUFS");
  return Math.round(long * 100) / 100;
});
writeFileSync(join(folder, "lengths.json"), `${JSON.stringify(lengths)}\n`);
