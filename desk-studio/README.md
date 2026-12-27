# Desk Studio

Makes animated videos and pictures for Praavyo Desk. Everything is written as text and code: the drawing, the movement, the words and the sound. There is no video editor, no stock footage and no recording.

It stands alone. Praavyo never opens this folder; it plays its own copies of the finished films, a few kilobytes of code each. So `desk-studio` can be deleted without breaking the site.

## Use it

Needs Node and Microsoft Edge or Google Chrome. Nothing has to be installed. Run from the project folder:

| Command | What it makes |
|---|---|
| `node desk-studio/make.mjs kite` | The finished video, 1080 x 1920 |
| `node desk-studio/make.mjs kite app` | Copies the film's code and a cover into Praavyo. It then waits in Super Admin > Praavyo Desk, under Motivation or, for a lesson, Learn with video, and is shown to nobody before it is marked good |
| `node desk-studio/make.mjs kite draft` | A small, quick video |
| `node desk-studio/make.mjs kite stills 1,5.5,12` | The film at those seconds, side by side |
| `node desk-studio/make.mjs kite picture 15` | One full-size picture |
| `node desk-studio/make.mjs kite check` | Reads the finished video back: length, sound, pictures |
| `node desk-studio/make.mjs posters quote-1 0,5,9` | One moving poster at those seconds |
| `node desk-studio/make.mjs posters app` | Works out every moving poster and copies all of them into Praavyo |

Results go to `desk-studio/output`, which Git ignores. If the browser is somewhere unusual, put its path in `STUDIO_BROWSER`.

## Where things are

| Place | What it does |
|---|---|
| `make.mjs` | The one command |
| `films/<name>/words.json` | The words. Change them here |
| `films/<name>/film.js` | The picture at any second: `seconds`, `cues`, `draw(c, t, { text, logo, detail })` |
| `films/<name>/sound.js` | The sound, on the same `cues`: `play(studio, { seconds, cues })` |
| `posters/quote-<number>.js` | A moving poster that shows what that quote means: `title`, `seconds`, `still`, `bake()` for slow pictures made once here, `prepare()` for quick work on the phone, `draw(c, t, ready)` on 720 x 900. The top third stays calm for the words |
| `engine/land.js`, `engine/paint.js` | Lit mountains and fields; sky, glow, clouds, mist and people |
| `engine/lesson.js`, `engine/music.js` | For lessons: the words under the picture, labels, and quiet music |
| `engine/motion.js` | Easing, springs, paths and noise |
| `engine/stage.js` | Runs in the browser: stills, video, check |
| `engine/sound.js`, `engine/record.js`, `engine/mp4.js` | Make the sound, encode, write the MP4 |
| `engine/praavyo.mjs` | The one place that knows Praavyo: what is copied, and where |
| `engine/browser.mjs` | Starts the browser without a window |
| `assets` | Copies of the Mukta letters and the Praavyo icon |

## Add a film

Copy `films/kite` to a new name and change its three files. A film draws any second by itself, without remembering the one before; use `random` and `noise` from `engine/motion.js`, never `Math.random`, so that every run gives the same video.

A lesson is a film whose `words.json` has a `lesson`: its `subject` (Maths, Science or History), what it `says` and from which second, and its `questions`. The film stops `at` that second, the student answers, and the film goes on to show why. Both languages everywhere, and check every fact. `still` in `film.js` is the second its cover shows. `films/ladder`, `films/moon` and `films/arniko` are examples.

For a poster, keep a phone quick: join strokes of one colour into one, stamp small things from one picture, and put anything slow in `bake`.

To take a film out of Praavyo, delete its folder in `apps/pravyo/public/desk-films/films` and its line in `apps/pravyo/lib/desk/readyFilms.js`.
