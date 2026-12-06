# v2.25 review — item 168: Certify this board, four faults fixed (RV168)

Branch `worktree-agent-af1d5b2caa56f3d6d`, on 9126e3c3 (the v2.25 branch's head). `BUILD` not changed.

## The faults and the fixes

- **F1. Check 1 could not see a Save that lost office rankings, the editor, the save log's times or the journal's times.**
  `certSettled` took all four out of the comparison, copied from `verify-file.mjs`'s `settledOf`, whose trip runs a real `save()`
  that stamps them. Certify writes a copy through `savedHtmlOf` and stamps nothing: measured, a healthy trip brings every one back
  exactly. It now sets the save time alone aside (`ts`, compared on its own in `certReopenEnd`). The old comment's reason
  ("pmoSync builds them again on opening") was wrong: `applyState` keeps each office's stored ranking. `settledOf` is unchanged
  (its own trip does stamp).
- **F2. An office named "Total Life Cycle Support" failed a healthy board.** Any row whose first cell held the word *total* was
  skipped as a band's roll-up, on every sheet, so that office's PMO Matrix row was left out of the TOTAL. The roll-up is now known
  by the shape Decision Bands writes it in (`bandSheet`): first cell `<band number> total`, second cell ending `— with its N
  sub-band(s)`, on Decision Bands alone (`certBandRollup`, the fourth entry of `CERT_CLOSE`). The shape is unchanged since the
  grid file's first commit, so `verify-file.mjs`'s own cross-foots (which judge files from before v2.25) take the same rule
  (`bandRollup`).
- **F3. A check that stopped part-way read as passed, and the stop was put on check 6.** The lanes and the exports now each run in
  their own `try`: a part that throws fails the checks it answers for (lanes and budget; exports and agree), saying it could not
  run to its end and why. If the board cannot be made ready to read (`certIsolated`'s hold, before the reading starts), the four
  reading checks fail, saying so. Check 6 fails only when the put-back itself throws (or, as before, when something changed).
  `certIsolated` is unchanged, so the put-back still happens whatever throws.
- **F4. A file whose saved state the opening could not read certified.** `certUnread()` is the one reading of what this page's
  opening could not read (`_bootLost`, then `DIAG.boot` after the first render, and `_bootRestoreErr`); `certifyRun` fails check 1
  with it in the opening's own words, before the reopen, and the frame's answer reads the same function. The other checks still
  run on what is on screen.

## The check

audit-board `v2.25 review — Certify: …` (slot `// ==== v2.25 review: Certify ====`, after W2's), on W2's board (`w2Board`) with
PSM ranking B before A, a named editor and a journalled edit: 35 checks, 14 of them CONTROLs. On 9126e3c3's board (`BOARD=` that
file) the 21 that are not CONTROLs fail and every CONTROL holds; on this tree all 35 hold.

## Mutations (`recovery/v225/proofs-RV168.json`, proved in `proved-RV168.jsonl`)

13 new in the slot `// ==== v2.25 review: Certify ====` and one retarget, all CAUGHT by a failed check, none by a throw:

| id | what |
|---|---|
| `v225-rv168-settle-rankings`, `-settle-editor`, `-settle-log`, `-settle-journal` | F1: each of the four taken out again |
| `v225-rv168-total-word` | F2: the roll-up known by the word *total*, on every sheet |
| `v225-rv168-stop-unsaid` | F3: a part that stops is passed over |
| `v225-rv168-stop-budget-holds`, `-stop-agree-holds` | F3: a stop fails one of its two checks |
| `v225-rv168-setup-on-still` | F3: a board not made ready is put on check 6 |
| `v225-rv168-putback-on-four` | F3: a failed put-back is put on the four reading checks |
| `v225-rv168-unread-file`, `-unread-copy`, `-unread-before-render` | F4: the file, the browser's copy, and `DIAG.boot` not read |
| `v225-w2-rollup-counted` (retarget) | its line moved to `if(rollup && rollup(row)) continue;`; caught by W2's healthy block |

`mcount`: every entry's find matches once (3,665).

## Runs (each through `recovery/v223/bin/heavy.sh`)

- `npm run check`: exit 0.
- The new block alone (slim): this tree exit 0, 35 of 35 hold; 9126e3c3's board exit 1, the 21 that are not CONTROLs fail.
- `prove.py` (`JOBS=1 HEAP=8192`): exit 0, 14 of 14 CAUGHT, none by a throw.
- Whole `audit-board.mjs` (`HEAP=8192`): exit 0, ALL CHECKS PASSED.
- Whole `audit-other.mjs` (it runs `certifyRun` for the certificate workbook): exit 0, ALL CHECKS PASSED.
- `npm run verify:file -- --selftest`: exit 0, VERIFIER SELF-TEST PASSED.
- `npm run certify` (Chromium): exit 0, ALL CHECKS PASSED (the box certifies the populated board and the board as it ships;
  a Save that drops a value fails check 1 alone).
- `coverage:money`, `money-map`, `defects`, `deadcode`: exit 0 (the money map unchanged).
- `verify-file.mjs` by hand on a v2.24 board (1811d0df's build, so its own cross-foots judge it) with a sub-band and an office
  named "Total Life Cycle Support": this tree's CERTIFIED, exit 0 (Decision Bands closes with its roll-up passed over by shape,
  PMO Matrix closes); 9126e3c3's NOT CERTIFIED, exit 1 ("PMO Matrix: … USAF Mand: rows $1,000,000 vs total $3,000,000").

## Decided here

- **F4 also fails check 1 when this browser's copy of the board would not read** (`_bootRestoreErr`), not only when the file's
  part would not: the opening's own warning tells the person not to save over anything until they have checked, and a
  certificate saying the file reopens with every value would contradict it. If only the file's part should count, drop the
  second `if` in `certifyRun` and `v225-rv168-unread-copy`.
- **F3 splits the outer catch by whether the reading had started** (`reading`): before it, the four reading checks could not
  run; after it, the catch can only be the put-back, which is check 6's.
- `verify:file` reaches F4 only through `certifyRun`: a file whose saved state will not parse is stopped by its own reader before
  the board opens (self-test, planted loss 2), and it opens with empty storage, so nothing else can be unread there.
