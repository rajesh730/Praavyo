# Desk Studio

Makes animated videos and pictures for Praavyo Desk. Everything is written as text and code: the drawing, the movement, the words and the sound. There is no video editor, no stock footage and no recording.

It stands alone. Praavyo does not use anything in this folder, and this folder uses nothing from Praavyo. To remove it, delete `desk-studio`.

## Use it

Needs Node and Microsoft Edge or Google Chrome. Nothing has to be installed. Run from the project folder:

| Command | What it makes |
|---|---|
| `node desk-studio/make.mjs kite` | The finished video, 1080 x 1920 |
| `node desk-studio/make.mjs kite draft` | A small, quick video |
| `node desk-studio/make.mjs kite stills 1,5.5,12` | The film at those seconds, side by side |
| `node desk-studio/make.mjs kite picture 15` | One full-size picture |
| `node desk-studio/make.mjs kite check` | Reads the finished video back: length, sound, pictures |

Results go to `desk-studio/output`, which Git ignores. If the browser is somewhere unusual, put its path in `STUDIO_BROWSER`.

## Where things are

| Place | What it does |
|---|---|
| `make.mjs` | The one command |
| `films/<name>/words.json` | The words. Change them here |
| `films/<name>/film.js` | The picture at any second: `seconds`, `cues`, `draw(c, t, { text, logo })` |
| `films/<name>/sound.js` | The sound, on the same `cues`: `play(studio, { seconds, cues })` |
| `engine/motion.js` | Easing, springs, paths and noise |
| `engine/stage.js` | Runs in the browser: stills, video, check |
| `engine/record.js`, `engine/mp4.js` | Encode picture and sound, write the MP4 |
| `engine/browser.mjs` | Starts the browser without a window |
| `assets` | Copies of the Mukta letters and the Praavyo icon |

## Add a film

Copy `films/kite` to a new name and change its three files. A film draws any second by itself, without remembering the one before; use `random` and `noise` from `engine/motion.js`, never `Math.random`, so that every run gives the same video.

Only quotes the owner has marked as good are published. The studio itself publishes nothing.
