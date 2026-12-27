"""Speaks a lesson's Nepali lines with VoiceStudio's voice. Only reads VoiceStudio; writes into the lesson's folder.

    <VoiceStudio's python> lesson-3d/tools/voice.py heart

The first line makes the voice from a description; the others copy that voice, so one person speaks
throughout. Lines already made are kept: delete a .wav to make it again.
The voice's licence is non-commercial: for drafts only.
"""
import glob, json, os, sys, time
sys.dont_write_bytecode = True
HOME = os.path.expanduser("~")
sys.path.insert(0, os.environ.get("VOICESTUDIO", os.path.join(HOME, "OneDrive", "Desktop", "VoiceStudio", "resources")))
os.environ.update(HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1")
import numpy as np, soundfile as sf, torch
from omnivoice.models.omnivoice import OmniVoice, OmniVoiceGenerationConfig

torch.set_num_threads(4)
here = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lessons", sys.argv[1])
lines = json.load(open(os.path.join(here, "words.json"), encoding="utf-8"))["says"]
path = lambda one: os.path.join(here, "voice", one["id"] + ".wav")
todo = [one for one in lines if not os.path.exists(path(one))]
if todo:
    started = time.time()
    model = OmniVoice.from_pretrained(glob.glob(os.path.join(HOME, "AppData/Local/OmniVoice/hf_cache/models--k2-fsa--OmniVoice/snapshots/*"))[0], dtype=torch.float32, device_map="cpu")
    print("voice loaded", round(time.time() - started), "s", flush=True)
    config = OmniVoiceGenerationConfig(num_step=24)
    prompt = None
    for one in lines:
        if one in todo:
            started = time.time()
            how = {"voice_clone_prompt": prompt} if prompt else {"instruct": "female, young adult, moderate pitch"}
            with torch.inference_mode():
                sound = model.generate(text=one["ne"], language="Nepali", generation_config=config, seed=11, **how)[0]
            sound = np.asarray(sound.squeeze().cpu() if hasattr(sound, "cpu") else sound).squeeze()
            sf.write(path(one), sound, model.sampling_rate)
            print(one["id"], round(len(sound) / model.sampling_rate, 2), "s of speech, made in", round(time.time() - started), "s", flush=True)
        if prompt is None:
            prompt = model.create_voice_clone_prompt(path(one), one["ne"])
print("done", flush=True)
