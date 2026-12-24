# Open questions

Answered questions get removed from this file.

## Snowy village restyle

1. **Which design?** Four options are being prepared, with "redo" for four new ones.
2. **What does a snowball do to a house?** Proposed: windows show real lesson
   progress only, and a hit makes them glow for a few seconds. The alternative
   is that a hit lights the house for good, which is more playful but makes a lit
   window stop meaning "lesson finished".
3. **Is the dark look replaced or kept as a second theme?** Proposed: replaced.
   Two themes would mean checking every view twice.
4. **What happens to JS yellow and React cyan?** Proposed: retired as interface
   colors, because lamplight yellow should be the only bright thing on the page.
   Quieter track colors plus the track names keep the two apart.
5. **How do we test without adding dependencies to the app?** Proposed: the app
   keeps no build step and no runtime dependencies. Tests use Node's built-in
   runner for units and Playwright as a development-only dependency for end to end.
