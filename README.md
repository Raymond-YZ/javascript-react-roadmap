# JS + React Learning Roadmap

A local, dependency-free web app for working through the JavaScript and
React curriculum: 13 modules (7 JavaScript, 6 React), 51 lessons, 53
exercises. Progress is saved in your browser: close the app and reopen
it, and everything is still there.

## Run it

```bash
python3 run.py
```

Opens at **http://127.0.0.1:8765/**. The port is fixed on purpose: the
browser ties saved data to the address, so a stable port means your
progress is always found in the same place.

No build step and no dependencies: plain HTML, CSS and scripts, with the
curriculum in `curriculum/`.

## Layout

The roadmap is a snowy village where every house is a module. Pages turn from
day to night as you scroll. In a very tall window, where a page's opening text
stays in view or only just leaves, that page stays in daylight.

- **Roadmap**: a map for each track. Switch with the JavaScript / React links.
  Pick a house to open its module beside it. On narrow screens the map is a
  list, and a module is a page of its own.
- **Windows**: each finished lesson lights one window. When every lesson and
  exercise is done, the house also gets smoke and light on the snow. The
  capstone has three lessons, so the chapel's tower window lights when all of
  its exercises are done.
- **Modules**: lessons and exercises, plus an "I already know this" button that
  marks a whole module complete (and toggles back off).
- **Practice**: every exercise, grouped by track and module.
- **Progress**: a bar and a module checklist per track, Export / Import
  backup of your progress as JSON, and reset.
- **Throw a snowball**: click the map, or use the button. A hit makes windows
  glow for a few seconds and never changes your progress.

With reduced motion turned on in your system settings, the page stays in
daylight and nothing flies.

## Files

| File | What it does |
| --- | --- |
| `index.html`, `styles.css` | The page frame and all styles |
| `app.js` | State, addresses, saving, and what every button does |
| `js/views.js` | The HTML of each page, and bringing it in line with your progress |
| `js/progress.js` | Reading, changing and counting progress |
| `js/markdown.js` | Lesson text and code colors |
| `js/map.js` | Where each house stands |
| `js/village.js` | Houses, firs, nightfall and snowballs |
| `js/trail.js` | The lake and the footprints on the map |
| `fonts/` | The Newsreader font and its license |

`progress.js`, `markdown.js` and `map.js` don't touch the page, so Node can
load them with `require`.

## Tests

The app needs nothing installed. The tests need Node 22 or newer:

```bash
npm install
npx playwright install chromium   # once
npm test                          # or test:unit, test:e2e
```

`tests/unit` runs in Node alone. `tests/e2e` runs the app in Chromium, on
port 8799 (`TEST_PORT` changes it), so a running app is left alone. Set
`CHROMIUM_PATH` to use a browser you already have instead of installing one.

## Notes

- After changing `styles.css`, `app.js` or a file in `js/`, raise every `?v=`
  in `index.html`, so browsers don't mix old and new files.
- To add a module, add it to `curriculum/index.json` and
  `curriculum/modules/`. It gets a spot below the map on its own. To choose
  the spot, add a line to `MAPS` in `js/map.js`.
- `docs/village-map.md` records the design decisions.
- `design/` holds the approved UI mockups and is gitignored, so mockups
  never get committed.
