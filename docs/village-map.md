# Village map design

The roadmap is a snowy village. Each house is a module and is also the way in to it.

## Decisions

- **Layout:** design B, Village map, approved by the owner. The sidebar goes away.
  A, C and D (lane, two shores, ski run) were considered and not chosen.
- **Windows show real progress.** Each finished lesson lights one window. When all
  lessons and exercises are done, the house also gets smoke and light on the snow.
- **Snowballs never change progress.** A hit makes windows glow for a few seconds.
- **Snow replaces the dark look.** There is one theme.
- **JS yellow and React cyan are retired.** Lit windows are the only bright thing.
  Tracks differ by house type, sign and name, never by color alone.
- **No build step and no runtime dependencies.** Playwright is used for tests only.
- **Italics in lessons are fixed** in the same pull request, as a separate commit.

## What must not change

- Progress saved under `jsreact.progress.v1` keeps loading, and so do exported backups.
- Every address keeps working: `#/`, `#/track/…`, `#/module/…`, `#/lesson/…`,
  `#/exercise/…`, `#/practice`, `#/progress`.
- Export, import, reset, "I already know this", hints, solutions and copy buttons.
- `python3 run.py` on port 8765.

## How it behaves

- **Wide screens:** a map per track. A house is a link, and opens its module in a
  panel beside it at `#/module/<id>`. Opening a house does not throw a snowball.
- **Narrow screens:** the same houses as a list, and the module as a normal page.
  Roadmap, Practice and Progress stay reachable at every width.
- **New modules:** a module with no hand-placed spot gets an automatic one, so adding
  curriculum never hides a module.
- **Marking something complete** keeps the reader's place on the page.
- **Reduced motion:** the page stays in daylight and nothing flies.

## Code shape

- Plain scripts, not ES modules: Python's file server can send `.js` with the wrong
  type on some Windows machines, and browsers refuse modules sent that way.
- Logic without the DOM (progress, stats, markdown, map positions) can be loaded by
  Node, so it can be unit tested.
- The Newsreader font is stored in the repo with its license.
