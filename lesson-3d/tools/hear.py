"""Writes down what a listening model hears in each line, beside the script. Run with VoiceStudio's Python."""
import glob, json, os, sys
sys.dont_write_bytecode = True
os.environ.update(HF_HUB_OFFLINE="1")
from faster_whisper import WhisperModel
here = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lessons", sys.argv[1])
model = WhisperModel(glob.glob(os.path.expanduser("~/AppData/Local/OmniVoice/hf_cache/models--deepdml--faster-whisper-large-v3-turbo-ct2/snapshots/*"))[0], device="cpu", compute_type="int8", cpu_threads=4)
for one in json.load(open(os.path.join(here, "words.json"), encoding="utf-8"))["says"]:
    if sys.argv[2:] and one["id"] not in sys.argv[2:]: continue
    parts, _ = model.transcribe(os.path.join(here, "voice", one["id"] + ".m4a"), language="ne", beam_size=1)
    print(one["id"], "\n  script:", one["ne"], "\n  heard: ", " ".join(p.text.strip() for p in parts), flush=True)
