# 3D lessons

Short 3D films for "Learn with video", drawn live by code. No video file is stored: only shapes, words and a small voice.
This folder is separate from the app: neither imports the other. `tools/app.mjs` copies a finished lesson into Praavyo.

**Watch:** double-click `WATCH THE FILM.cmd`.

| Folder | What is in it |
|---|---|
| `engine/` | The 3D library (three.js, MIT), rounded shapes, light and camera, sound |
| `lessons/<name>/` | `words.json` (all text and questions), `film.js`, `shapes.bin`, `lengths.json`, `voice/` |
| `tools/` | Makes shapes, voice, pictures and measurements |
| `index.html`, `player.*` | The player: Nepali or English words; questions only at the end |

## After a change
1. Words: edit `words.json`, delete the changed line's `.wav`, then run `SPEAKER=1 tools/voice-free.py <name> <voice folder>` with VoiceStudio's Python and `node tools/voice-pack.mjs <name>`.
2. Shapes: `node tools/shapes.mjs <name>`.
3. Look and measure: `node tools/pictures.mjs <name>`, `node tools/stills.mjs <name>`, `node tools/listen.mjs <name>`.

## Into Praavyo
`node lesson-3d/tools/app.mjs <name>` copies the code, shapes, voice and a cover. The lesson then waits in Super Admin, Praavyo Desk, Learn with video.

## Your own voice
Record each line as `voice/<id>.wav` and run `voice-pack.mjs`. The film follows the new lengths by itself.
**VoiceStudio's own voice (`tools/voice.py`) is for drafts only: its licence is non-commercial.** The voice students hear is Google's free Nepali one (CC BY-SA 4.0); `voice-credit.txt` names it and must stay beside it.
