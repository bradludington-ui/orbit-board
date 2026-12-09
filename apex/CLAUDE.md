# APEX — rules for whoever changes it

APEX is the single-file plan tool in this folder: `src/` is built into `apex.html` by `node apex/build.mjs`, and
`docs/CONTRACT.md` is the one statement of what it does and why (every section names Brad's words and the date). These
rules bind every change to APEX. Where this file and the CONTRACT disagree, the CONTRACT is right and this file is fixed.

## APEX always looks finished (CONTRACT §82)

Brad, 5 Dec 2026: *"We need to add a firm rule for APEX design. It must always look professional and not as if it was
thrown together over night. All buttons and filters and images should be professional."*

1. **One look for each kind of control**, set once at the top of `src/style.css` (the `§82` block and its `--ctl*` tokens).
   - A **button** does something: grey (`--sbtn`), the slate edge (`--sedge`), dark ink, bold (600).
   - A button that is **on** (`aria-pressed="true"`: the view, appropriation or year chosen) or the one thing its bar is for
     (`.primary`) is navy (`--acc`) with light ink. Every switch looks on the same way; none has a colour of its own.
   - A **field** (a picker, a box, a filter's ▾) is white with the same slate edge, regular weight.
   - A **quiet** button (a title that opens, a tree's row, a link-like action) has no fill and no edge.
   - A **checkbox** is the navy one, pressed through a label at least 24 px tall.
   - Sizes: 30 px; 26 px inside a table's cell and in the message line; 34 px at 15 px in the meeting modes' bars (SFWG
     mode, Rack & Stack); on a phone at least 36 px, and 40 px in a bar of pickers (CONTRACT §72). Never under 24 by 24 px
     (WCAG 2.5.8). Corners 6 px, 4 px on the 26 px size. One font (Calibri, Carlito where Calibri is not installed) at the
     page's 13 px; 12 px on the 26 px size; inside a meeting mode's table, that table's own size.
2. **Side by side, one height.** Controls in one row are the same height.
3. **Nothing unfinished.** No words cut off a button, no control over another, no sideways scroll at any width, no machine
   words on screen (`undefined`, `NaN`, `null`, `[object Object]`, a time written `2026-11-14T15:00`, `...` for `…`).
4. **Pictures drawn properly.** Never stretched, sharp on a 2× screen, every drawing with a `viewBox`.
5. **Exceptions are named, never improvised.** The only ones are in `EXCEPT` in `test/design.test.mjs`, each with its
   reason (Rack & Stack's ▲ ▼ ✎, its Top and its rank box). A new one needs Brad's word and a line there.

How it is held:

- `node apex/test/design.test.mjs` measures every control on every view, at 1440, 1366, 1024 and 390 px and in a
  view-only copy, as the browser draws it, and the top line in its long form at each width (pulls imported on different
  days, CONTRACT §87). It holds the page to the layout's width (`clientWidth`), never `window.innerWidth`, which in a
  phone's window grows with the page, and shows at each width that it sees a page 2 px too wide. It is one of
  `run-all.mjs`'s files and runs on GitHub. Never loosen it, skip it or add an exception to make a change pass: fix the
  change.
- A view never dresses its own controls. Do not give one button a colour, a size, a corner, a weight or a font of its own;
  use the kinds above. Adding a token size or colour is a change to the rule, and needs Brad's word.
- **Every change to a screen is photographed and shown to Brad, before and after**, at 1440, 1366 and 390 px:
  `DESIGN_SHOTS=<folder> node apex/test/design.test.mjs` photographs every state it measures (`DESIGN_HTML=<built page>`
  measures another build, such as `git show HEAD:apex/apex.html`).

## Working on APEX

- `node apex/build.mjs` after every change to `src/`, and commit `apex.html` with it; `--check` fails when they differ.
- `node apex/test/run-all.mjs` runs every test (about 16 minutes); one file is `node apex/test/<name>.test.mjs`. Never skip
  or disable a test. The tests boot from `src/`, so never edit `src/` while a run is going.
- **Made-up data only.** The tests make their own plan (`test/fixture/make_fixture.py`). Never put real budget names, CCaR
  numbers, titles, PIDs or amounts in any file, commit message or pull request.
- Raise `SP.VERSION` in `src/80-store.js` on every change (`YYYY-MM-DD`, `.2` for a second the same day), and give the
  CONTRACT a section saying what changed, with Brad's words.
- `npm run check` (the repository's own checks) before every commit. Merge only on Brad's word.
