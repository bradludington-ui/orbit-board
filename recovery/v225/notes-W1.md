# v2.25 W1 — item 157: what changed since a locked cycle (the change bridge)

Builder W1, on Brad's go of 6 Dec 2026, to `recovery/v225/contract.md` §1.1 and Brad's concept canvas
(`recovery/v225/concept/157-Compare.dc.html`). Built in this worktree on its own branch from the slot commit 1811d0df:

- a957564d — Compare two cycles opens on what changed and why TOTAL unfunded moved
- 6c48a702 — checks and mutations, and the bridge on the money map, money coverage and the trace matrix
- db595122 — the comparison's sheets say a PMO copy is one; the bridge's two small targets; the bridge in a browser
- the commit that adds these notes, the proofs and the photographs

## What was built

**The first section of Compare two cycles** (`#cycCmpPanel`, drawn by `cbrBody` from `cycCmpBody`), once A and B are chosen:

- **Heading:** *What changed since PB27* when B is the working plan; *What changed from PB27 to BES28* when B is a lock. Under it:
  the year, the appropriation, the number of changes and the check line.
- **The year:** one button per year both sides hold (native buttons, `aria-pressed`, in a group named Year). It starts on the
  year on screen when both hold it, otherwise the first. The year picked is this page's only: nothing is saved or marked unsaved,
  and closing the box forgets it.
- **Four tiles** from `cycCmpData(a, b).fy[y]`: Requirement, Funded, TOTAL unfunded (each B's figure, the change with its sign
  and a word — *+$2,099,998 more*, *−$400,000 less*, *no change* — and *was* A's) and Requirements (B's count, *+n added, m removed*,
  *was* A's count). More unfunded is the bad direction: its words say *more* and it takes the unfunded colour (`--unf`); no new
  colour token.
- **The bridge:** a bar for A's TOTAL unfunded, one for each step that has a requirement, one for B's. Each bar is a native
  button with its figure printed above it and its meaning in its name (*Step 4, Funding set differently: 1 requirement,
  +$800,000 TOTAL unfunded, $6,900,001 to $7,700,001. List only these.*). A step that added unfunded is solid, one that took it
  away is hatched, and the sign is printed: never colour alone. The chart says where its axis starts (*axis starts at $0*, or
  a round figure below the lowest level when every level stands well clear of $0). Pressing a step lists only its requirements;
  pressing it again, an end bar or *Show every change* lists them all.
- **The six steps**, each requirement either side holds filed under the first that fits, each carrying its own change in TOTAL
  unfunded (B's less A's; an added one its whole B unfunded; a removed one minus its whole A unfunded): 1 Added, 2 Removed,
  3 Values changed (any service, compared by service name), 4 Funding set differently (its split or its own allocation, read
  from each side's year state), 5 Moved in the order (not on the longest run A's and B's orders agree on; of two as long, the
  one with the smaller A-ranks from the top, so of two that swapped places the one that went up is the one that moved),
  6 Paid differently by the lanes. A requirement whose only change is its band, office or star and whose unfunded did not move is
  listed as OTHER, $0, in no step. A step nobody falls under is left out; one that nets to $0 shows $0.
- **The check**, computed and printed every time: A's TOTAL unfunded + every step = B's, and the listed rows add to B − A, each
  ✓, or ✗ with both figures. Whole dollars, compared exactly.
- **Budget authority** is a line under the bridge, not a step: Discretionary BA and Mandatory BA, A → B, with the change.
- **The change list:** a chip with the kind's word, the number and title, every change of its own (not only the one it is filed
  under: *$1,000,000 → $1,600,000 · allocation as asked → $1,400,000 · moved #9 → #7*; ranks as each side numbers them), its
  Unfunded Δ, and Who and when. Rows in step order, then by size of change.
- **Who and when** (`cbrWho`): the newest change-journal line naming the requirement in that year, after A's lock and, when B is
  a lock, no later than B's. A move alone says *not recorded* (the order is not journalled); an added requirement accepted from
  an office's submittal says *from PSM's submittal*. With A the working plan, or A locked after B, the list names no one and
  says why, once.
- **Notes the panel prints when they apply:** a side that keeps only a projection (a PMO copy's reference, a migrated baseline)
  cannot tell step 4, said once; nothing changed in the year.
- **Every year, every figure:** the existing per-year tables follow under that heading, unchanged.

**One model**, `cycBridgeOf(D, y)`, read by the panel and the sheet. It reads `cycCmpData`'s year as it is and recomputes no
figure; it writes nothing (no save, no storage, no board state).

**The workbook:** `exportCycCompare` gains a **Bridge** sheet after Changes: per year both hold, where the bridge starts, each
step (count, change, the level it leaves), where it ends, CHECK — the steps; then every listed requirement with every column the
panel shows, Σ ROWS, TOTAL Δ, CHECK — the rows; then the two budget authority lines. A year only one side holds is named.

**Registers:** money coverage (`cycBridgeOf`, 35 mutations aimed at it; `exportCycCompare` 20); the money map (checks
`re.bridge` and `ot.bridge`, the surface and the two trace surfaces; 266 cells, 0 open, report current); the trace matrix (*xl ·
Cycle Bridge, A's end* and *B's end* state TOTAL unfunded; every link holds).

**Help:** one paragraph where the guide describes comparing two cycles. The guide measured 60,970 characters as the browser
draws it, of its 70,000 budget: nothing trimmed, the budget not raised.

## Decided in the build

Each of these is the builder's choice where the contract left one open. Brad can reverse any of them.

1. **The comparison workbook's titles now lead with the board's title.** They read *ORBIT CYCLE COMPARISON — PB27 ⇄ WORKING —
   FY27–FY28* and did not go through `expTitle()`, so a PMO copy's comparison said it was a copy in its file name only. They now
   read *FY27 O&M Prioritization Board (Consolidated) — CYCLE COMPARISON — PB27 ⇄ WORKING — FY27–FY28*, as every other report's
   title does, and in a PMO copy every sheet opens with the copy's mark. The contract asked for the Bridge sheet through
   `expTitle()` "as the other sheets"; the other sheets did not go through it, so all four now do.
2. **The tile is named *TOTAL unfunded***, as the board names that figure (the contract's "Unfunded", named as the board names it).
3. **A requirement the lanes paid differently, with nothing of its own changed, names no one (—)**, even when the journal holds a
   later line for it (a note, say): naming someone would say they caused the change. A move alone says *not recorded*, as the
   contract says. Every other row names the newest line, whatever field it changed.
4. **Where a side keeps only a projection**, a requirement whose funding alone changed is filed under the next step that fits (5
   if it also moved, 6 if its unfunded moved, otherwise it is not a change in that view). The contract says "fall to 6"; the first
   rule that fits puts one that also moved under 5.
5. **Funding as set is compared as the board reads it:** a split per service by name, the source, an older split's two figures,
   and the allocation (a total, or per service), whole dollars, below zero counted as zero as `svcAlloc()` counts it.
6. **The step's bars are buttons** that narrow the list to their step (not in the contract; it adds a control and takes none away).
7. **Closing the box forgets the year picked**: reopened, the bridge is on the year on screen again.
8. **Figures on the bars are short** (*$5.3M*); the tiles, the list, the check line and the sheet print every dollar.
9. **The axis starts at $0** unless the lowest level is above 60% of the highest; then at a round figure below the lowest. The
   chart always prints where it starts.
10. **The chips are neutral** (no colour per kind): the word carries the kind; one token, one job.

## Questions for Brad

1. **A requirement converted to a Split between A and B** (Convert all to Split, or typing into a Disc or Mand box) is filed under
   *Funding set differently*, with its own change — $0 when the split directs what the lanes drew. After Convert all to Split,
   every converted requirement is listed under step 4 at $0. Should a conversion that moves no dollar be listed there (as built),
   or as OTHER $0 in no step? The step's total is the same either way; only the number of rows it lists changes.

## Checks

Every new check passes on this branch's board. "Fails on the slot commit" means it fails on 1811d0df, which has no bridge; where a
check cannot run there (the block stops at the Bridge sheet, which the slot commit's workbook lacks), it is proved by its own
mutation, named.

**audit-recon, block *v2.25 W1 — the change bridge: every requirement under the first step that fits, A + every step = B, on the
model, the panel and the sheet (item 157)*** — 45 checks, arithmetic only. The fixture is worked by hand in the block's comment
and makes every alternative disagree (a wrong precedence, a rank-number rule, a missing step 6, a sign error each give a
different bridge). The engine is read before A's lock and after B's changes as data; nothing asks the bridge what it should say.

- CONTROL (11): A is locked; the fixture's eight facts (both TOTAL unfundeds, the steps worked by hand, OTHER and LOW, the moves,
  the per-service spread, partly funded added and removed, the lanes and the budget cut); B is locked; no page error.
- Fails on the slot commit: *model* (8: the ends, each step, the walk, the identities, both said to hold, every requirement under
  its step, every own change, who and when); *panel* (heading and line, both tile checks, the pots line, the bars, the bar
  words, A + steps = B read off the bars, the list, the rows add to B − A, who and when, Every year, every figure); *panel · a
  step*; *sheet — the workbook builds and Bridge comes after Changes*.
- Proved by its own mutation (the block stops before them on the slot commit): *reads only* (v225-w1-year-saved), the sheet's
  steps and levels (sheet-level-from), its ends (sheet-start-is-b), Σ ROWS (sheet-count-steps), the change rows
  (sheet-row-size), the pots lines (pots-sheet-lanes-swapped), both CHECK rows (step-adds-sizes), two locks: the same steps
  (step-adds-sizes), who and when stop at B's lock (who-past-b), the heading and check (heading-since-always), the sheet's ends
  (sheet-start-is-b); *title* and *title · a PMO copy* (title-unmarked).

**audit-other, block *v2.25 W1 — the change bridge panel: the year on screen, the year buttons and the bars, the step-4 and
journal notes, a failed check and nothing changed (item 157)*** — 21 checks: the year on screen, one button per year in a group,
FY28 and FY27 each told, a year button moves the panel only (nothing saved, nothing marked unsaved), the bars as native buttons
with `aria-pressed`, pressing and un-pressing a step, Show every change, closing forgets the year, a projection-only side says
step 4 cannot be told and a full lock tells it again, A the working plan names no one, a failed check prints ✗ with both figures.
CONTROL (4): the two fixture facts, PB27 as the copy's reference, no page error. Fails on the slot commit: 16. *A year button
moves the panel only* passes there (nothing to move) and is proved by v225-w1-year-moves-board.

**Existing checks changed on purpose:** *comparing two cycles* (audit-recon), the three title checks, each with its `// v2.25 W1:`
comment: the title now starts with the board's title (read off the fixture's page), then CYCLE COMPARISON.

**tools/cmp-bridge.mjs** (new browser check): A. at 1440 and 1024, Harbor and Midnight, the bridge is the box's first section,
nothing scrolls sideways (page, box or section), no figure is cut, every bar says its figure, solid or hatched with its sign, the
bars stand as high as their hand-worked levels over the axis the chart names (within 1px), every target is at least 24 by 24;
B. the keyboard: Tab reaches the year buttons then every bar in order; Enter and Space on a step; Enter on FY28 (nothing changed)
keeps the keyboard there; Esc closes; C. a real pointer presses a bar and Show every change. Photographs: `shots-W1/`. Fails on
the slot commit (run there: 15 checks fail, exit 1): there is no bridge to find.

**tools/standards-check.mjs:** now opens Compare two cycles on a bridge, and with a step pressed, in every theme, and measures
what it draws; if either could not be drawn the run fails, naming it. It found two things, both fixed (Live faults). Not run on
the slot commit (a whole run holds a slot for many minutes): there it finds no bridge and records *the change bridge was not on
screen to measure*, the same guard every other box's block in that file keeps.

**Registers:** `tools/trace-lib.mjs` reads the Bridge sheet's two ends by their year and words and each figure by its column's name
(a board from before v2.25 has no Bridge sheet: silence, not a throw); `tools/trace-stated.json` pins them.

## Mutations

44 new, ids `v225-w1-*`, single-quoted in `mutate.mjs`'s W1 slot. mcount: every one of 3,646 targets matches once.
Proved one by one with `prove.py` on this board: see `proved-W1.jsonl`.

- The model: precedence-funding-first, precedence-move-first, rank-by-number, run-keeps-larger, no-lanes-step, value-by-total,
  step-adds-sizes, removed-plus, other-dropped, funding-never-compared, allocation-unseen, split-disc-unseen, step4-note-unsaid.
- Who and when: who-before-lock, who-past-b, who-oldest, who-any-year, who-older-line, who-removed-unread, move-named,
  lanes-named, submittal-unsaid, working-a-names.
- The sheet: sheet-level-from, sheet-row-size, sheet-count-steps, sheet-start-is-b, sheet-missing, pots-sheet-lanes-swapped,
  title-unmarked.
- The panel: tile-was-b, tile-bad-any, list-sizes, bar-from-to-swapped, filter-ignored, heading-since-always, panel-missing,
  year-first-not-on-screen, year-buttons-unpressed, close-keeps-year, check-fail-unsaid, pots-panel-a-is-b, year-moves-board,
  year-saved.

sheet-missing is caught by the named check (*Bridge comes after Changes*) and then the block throws: the sheet reader refuses a
missing column by design, so the checks after it do not run under that mutation. No mutation retargeted, retired or marked
equivalent.

## Live faults found

1. **A PMO copy's comparison workbook did not say it was a copy on its sheets** (its file name did): the title rows were written
   around `expTitle()`. Fixed in `exportCycCompare` (owned by W1); check *title · a PMO copy*, mutation title-unmarked.
2. **The comparison's *Export the workbook* button stood 21px high** (2.5.8), found when `npm run standards` first drew the
   comparison. It now stands 24px (CSS in `<style id="v225w1">`). The same run found the new *Show every change* button drawing
   the faint edge (1.4.11); it takes the controls' edge. `npm run standards` reports nothing new.

## For the integration

1. **An npm script for the browser check** (package.json is the lead's): `"bridge": "node tools/cmp-bridge.mjs"`.
2. **One reading of "who changed this requirement since the lock".** `cycWho` (the delta rows on the board, not W1's) finds a
   requirement's lines by `e.p.indexOf(id)` (the id anywhere in the path) and takes the last line in the list; it does not read
   the line that put a requirement on the Removed list. `cbrWho` reads the id where the journal itself reads it (second place, as
   `jrnlReqHas`), takes the newest by time and reads the removal line. Two readings of one rule; proposed: `cycWho` reads through
   `cbrWho`'s rule.
3. **verify-file harvests trace-lib's surfaces** (W2's tool): the two new Bridge surfaces come with it. `verify:file --selftest`
   passed on this branch (15 surfaces, 65 cells); run it again after W2 merges.
4. **The capture seam (W2's):** the recon block takes the comparison workbook by catching the `Blob` the export makes
   (`cbr225Book`). If the seam changes how an export hands over its bytes, that helper follows it.
5. **Where a merge may meet another builder's lines** (outside the W1 slots): `tools/standards-check.mjs` (one block, after the
   overs list's block and before 1.4.10 Reflow); `tools/trace-lib.mjs` (two surfaces after *xl · Cycle Comparison*) and
   `tools/trace-stated.json`; `tools/money-coverage.mjs` (one entry, `cycBridgeOf`); `tools/money-map.json` and `money-map.md`
   (write the report again with `npm run money-map` after the merge, then `--check`); audit-recon's *comparing two cycles* (the
   three title lines); the board's `cycCmpBody`, `exportCycCompare` and the guide's paragraph on comparing two cycles.
6. **CLAUDE.md rule text proposed:**
   - §3 Exports and workbooks, a new bullet: **The change bridge** is one model, `cycBridgeOf(D, y)`, read by the comparison's
     first section (`cbrBody`) and its Bridge sheet (`cbrSheet`). It reads `cycCmpData`'s year and recomputes no figure; it writes
     nothing (the year and the step pressed are the page's, forgotten on closing). Every requirement either side holds is filed
     under the first step that fits: 1 Added, 2 Removed, 3 Values changed (by service), 4 Funding set differently (from each
     side's year state; a side that keeps only a projection cannot tell it, and the panel says so), 5 Moved in the order
     (`cbrRun`: not on the longest run both orders agree on; of two as long, the smaller A-ranks from the top), 6 Paid differently
     by the lanes. Each carries its own change in TOTAL unfunded; band, office or star alone at $0 is OTHER, in no step. A + every
     step = B and the rows = B − A are computed and printed, ✓ or ✗ with both figures; the pots are a line, not a step. Who and
     when is `cbrWho`: the newest journal line naming the requirement after A's lock (no later than B's when B is a lock); a move
     alone is *not recorded*; the lanes name no one. (history: v2.25 item 157)
   - §10, "What the chain does not reach": add `bridge` to the browser checks run after a change to the comparison; and
     `standards` now opens the comparison on its bridge.

## Known gaps

1. The bridge in a PMO copy is checked in jsdom (a projection-only side, and the copy's workbook titles), not photographed.
2. The axis rule (`cbrFloor`) is checked by the browser check only (each bar's height against the axis the chart names, worked by
   hand); no mutation is aimed at it, since `prove.py` runs the jsdom suites.
3. Who and when for a requirement filed under steps 3 or 4, or OTHER, is the newest journal line naming it, whatever field that
   line changed (a note can be newer than the change that filed it), as the contract says.
