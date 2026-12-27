"""Speaks a lesson's Nepali lines with a free Piper voice that Praavyo may use.

    <VoiceStudio's python> lesson-3d/tools/voice-free.py heart <folder with ne_NP-google-medium.onnx and its .json> [slower,wild,uneven] [another folder]

The voice: https://huggingface.co/rhasspy/piper-voices/tree/main/ne/ne_NP/google/medium (CC BY-SA 4.0: keep voice-credit.txt).
SPEAKER=1 was understood best of its 18. ONLY="fist drop" speaks only those lines. "धड्किन्छ" is not clear in any of them.
"""
import json, os, re, sys
sys.dont_write_bytecode = True
import espeakng_loader, numpy as np, onnxruntime, soundfile as sf
from phonemizer.backend import EspeakBackend
from phonemizer.backend.espeak.wrapper import EspeakWrapper
EspeakWrapper.set_library(espeakng_loader.get_library_path())
EspeakWrapper.set_data_path(espeakng_loader.get_data_path())
name, model = sys.argv[1:3]
slow, wild, uneven = (float(x) for x in (sys.argv[3] if len(sys.argv) > 3 else "1.1,0.5,0.333").split(","))
to = sys.argv[4] if len(sys.argv) > 4 else None
file = next(f for f in os.listdir(model) if f.endswith(".onnx"))
speaker = os.environ.get("SPEAKER")
only = os.environ.get("ONLY", "").split()
here = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lessons", name)
info = json.load(open(os.path.join(model, file + ".json"), encoding="utf-8"))
ids = info["phoneme_id_map"]
talk = onnxruntime.InferenceSession(os.path.join(model, file), providers=["CPUExecutionProvider"])
sounds = EspeakBackend(info["espeak"]["voice"], preserve_punctuation=True, with_stress=True)
rate = info["audio"]["sample_rate"]
for one in json.load(open(os.path.join(here, "words.json"), encoding="utf-8"))["says"]:
    if only and one["id"] not in only: continue
    pieces = []
    for sentence in re.findall(r"[^।!?]+[।!?]?", one["ne"]):
        text = sounds.phonemize([sentence.strip().replace("।", ".")])[0].strip()
        missing = {c for c in text if c not in ids}
        if missing: print("  sounds left out:", missing)
        row = list(ids["^"]) + list(ids["_"])
        for c in text:
            if c in ids: row += ids[c] + ids["_"]
        row += ids["$"]
        feed = {"input": np.array([row], dtype=np.int64), "input_lengths": np.array([len(row)], dtype=np.int64), "scales": np.array([wild, slow, uneven], dtype=np.float32)}
        if info["num_speakers"] > 1: feed["sid"] = np.array([int(speaker or 0)], dtype=np.int64)
        pieces += [talk.run(None, feed)[0].squeeze(), np.zeros(int(rate * 0.22), dtype=np.float32)]
    sound = np.concatenate(pieces[:-1])
    sf.write(os.path.join(to or os.path.join(here, "voice"), one["id"] + ".wav"), sound / max(1, np.abs(sound).max()), rate)
    print(one["id"], round(len(sound) / rate, 2), "s")
