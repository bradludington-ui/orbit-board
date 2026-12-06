# v2.25: the contract between the four builders (items 157, 168, 174–177; the lead builds 171, 172, 173)

Brad, 6 Dec 2026: *"Merge then go"*, after the full sweep (item 167) finished on 5 Dec and PR #87 merged. v2.25's scope is
`NEXT-VERSION.md` › Open › item 157's scope line: **item 157's change bridge** (the leadership brief is dropped from v2.25),
**168**, **171**, **172**, **173**, and the sweep's survivors, **174–177**. His answers on 6 Dec (*"Yes for 1 and 2"*): the two
survivors he was asked about are **marked equivalent, each with its receipt, and their lines stay** (item 176), and items 174–177
are built in this version; the Spend Plan Source **keeps ignoring ◨** (*"Leave it as is"*; `CLAUDE.md` §2).

Read whole before starting: `CLAUDE.md` (it is the rulebook now, about 15 pages: read all of it), `AGENTS.md`,
`WORK-ASSIGNMENTS.md`, and `NEXT-VERSION.md` › Open › your items word for word. `HISTORY.md` explains each rule; read the
sections your rules name. The survivors' results are `recovery/v225/sweep/results.jsonl` (status `SURVIVED`); each mutation is
its entry in `tools/export-audit/mutate.mjs`, **read as text** (never imported).

**This file decides.** Where it leaves a choice open, the builder decides, writes it under **Decided in the build** in its notes,
and the ship notes say Brad can reverse it. A choice that moves a figure, or takes a control or an action away, is not the
builder's: stop, write the question in the notes, and build the rest.

Base: the slot commit (the commit that adds this file). Each builder works in its own worktree on its own branch from it.
Nobody bumps `BUILD`, pushes, merges, or edits another workstream's slot or the functions it owns (§2).

## 0. The rules every builder keeps

- **Data loss and math are the can't-fails.** Every figure a new surface prints is one the board already works out (`tiers()`,
  `svcAlloc`, `basisSvcOf`, `unfSvcOf`/`unfTotOf`, `discUnfSvcOf`, `mcCalc`, `tierTotals`, `fydpData`, `cycCmpData`,
  `fydpBookModel`, `landSvc`); it reads them, never recomputes them. Whole dollars; `apportion()` for any split.
- **Every write goes through the setter that writes that field today**, so the journal, the clamp, the whole-dollar rule and the
  PMO-copy and locked-view refusals hold. Nothing in this version adds a writer of a requirement's money.
- One self-contained file, `file://`, no dependency, no network, the CSP unchanged; no icons on left-menu items; a box is a
  `body > .modal-bg[id]` with a `.modal`, an `<h3>` and a close control (`dlgSync` drives it); a click handler only on a native
  control; `esc()` for text into HTML where it is drawn, `jsa()` for a value into a handler; storage writes through
  `lsSet`/`lsAll` under a key starting `prio27` or `spmt`; a menu path names its group; **no second home for an action**
  (`npm run leftmenu`, `npm run menus`). A `let` that `render()`, `syncBtns`, `save()`, `persist()` or `applyStore()` reads is
  declared beside `let MS`, not in your slot (top-level `let` below its first reader is in the temporal dead zone).
- **Section 508 as today:** `npm run standards` reports nothing new; colour is never alone; every pointer target ≥ 24×24.
- **No control loses its call.** `npm run controls` changes only where an item says so (none of this version's do).
- **A check that cannot fail is not a check.** Each new check fails on the slot commit (or on its own mutant) unless labelled
  CONTROL; a check that defends a rule, an order or a choice has a fixture where the alternatives disagree. Derive expectations
  from the fixture, never from the code under test. A lookup asserts it found what it looked for; an element is read null-safely
  (`(document.querySelector(q)||{}).textContent`), so a mutant that draws nothing is caught by a check, not a throw. jsdom has no
  layout and fires no per-keystroke `change`: width, fit, pointer and keyboard go in a browser check.
- **Mutations are text only** (`tools/export-audit/mutate.mjs`; never import it, never `npm run mutate` or `validate:math`). Each
  new mutation and retarget is proved against its own check with `recovery/v208/bin/prove.py` on your finished board. After your
  last change `python3 -I -B recovery/v200/bin/mcount.py tools/export-audit/mutate.mjs prioritization-board-grid.html` reports
  every target matching once. Ids are single-quoted. A mutation for removed code is **retired** the way v2.19 did: the entry is
  replaced by a comment line `// <id>: retired as obsolete in v2.25 -- <what went, and why>`. One that cannot bite is marked
  `equivalent: '<receipt>'` only with a receipt: an asserted invariant, named, that would make it bite if it gave way.
- **Run every suite you touched whole once on your finished board**, and the browser checks for anything you changed on screen
  (`keys`, `dropdowns`, `dialogs`, `leftmenu`, `menus`, `panels`, `pointer`, `standards`, `colours`, and your own). A change of
  wording is a change to every suite and tool that quotes it: grep `tools/` for the old words first.
- **Resources: four builders and the lead share one 15 GB, 4-core container.** Every whole suite, every `prove.py` run and every
  browser check goes through `recovery/v223/bin/heavy.sh` (two at a time, machine-wide; `HEAP=8192` for audit-board, -import and
  -recon); `prove.py` with `JOBS=1` under it. An exit 137 is the container: run it again. Stop a run of your own by its pid,
  **never `pkill -f`** a suite's path (it kills every builder's run). `git fetch --unshallow` once if a suite reads old builds.
- **Never commit a populated board** (`npm run check` before every commit). **Never push.** Commit on your branch; report the SHA.
- Plain words in every message, note and Help line (`CLAUDE.md` §1). No model names in commits or code.

## 1. Who builds what

| | Scope | Board slot / CSS | Suite and `mutate.mjs` slots | Mutation ids |
|---|---|---|---|---|
| **W1** | item 157: what changed since a locked cycle (the change bridge) | `v2.25 W1`, `<style id="v225w1">` | `v2.25 W1` | `v225-w1-*` |
| **W2** | item 168: Certify this board | `v2.25 W2`, `<style id="v225w2">` | `v2.25 W2` | `v225-w2-*` |
| **W3** | items 174 and 177: checks for the survivors on live lines (`recovery/v225/w3-ids.txt`, 45) | `v2.25 W3` | `v2.25 W3` | `v225-w3-*` |
| **W4** | items 175 and 176: the destination list's group (u44) and the code v2.19 left behind (`recovery/v225/w4-ids.txt`, 125) | `v2.25 W4` | `v2.25 W4` | `v225-w4-*` |
| lead | items 171, 172, 173; integration, review, the gate | `v2.25 integration` | `v2.25 integration` | `v225-int-*` |

Every new suite block's name starts `v2.25 Wn — ` and sits in that builder's slot (audit-board, -other, -import, -recon,
-inject); new board code in the board's `// ==== v2.25 Wn ====` slot (an edit to an owned function stays in place); new CSS in
that builder's `<style id="v225wn">`. A browser check of your own is a new `tools/<name>.mjs` with an `npm` script you name under
**For the integration** (do not edit `package.json`).

Each builder writes `recovery/v225/notes-Wn.md`: **What was built** · **Decided in the build** · **Questions for Brad** ·
**Checks** (each new check: what it proves, and "fails on the slot commit" or CONTROL; each existing check changed on purpose,
with its `// v2.25 Wn:` comment) · **Mutations** (new, retargeted, retired, marked equivalent; with proofs) · **Live faults
found** (W3, W4: a check that failed on the clean board, and the fix) · **For the integration** (anything another builder's or
the lead's code must do; the `CLAUDE.md` rule text you propose, under the section it belongs in) · **Known gaps**. Proofs:
`recovery/v225/proofs-Wn.json` and `proved-Wn.jsonl` (`git add -f`). Screens you changed: photographs at 1440 and 1024 in
Harbor (and Midnight) in `recovery/v225/shots-Wn/`.

### 1.1 W1 — item 157: what changed since a locked cycle

The approved picture is Brad's concept canvas, artboard *Option: what changed since PB27*, copied to
`recovery/v225/concept/157-Compare.dc.html` (invented figures; the layout and words are the target). **Where:** the cycle
comparison (`#cycCmpPanel`, `cycCmpBody`; reached from Cycles & compare and the cycles panel's ⇄ Compare), as its first
section once A and B are chosen. The existing per-year tables (totals A, B, Δ with the pots and the ✓ line; the changed rows)
stay, below it, under one heading such as *Every year, every figure*: the recon suite reads them by their cells.

- **Heading:** *What changed since PB27* when B is the working plan (A's label), *What changed from PB27 to BES28* otherwise;
  under it the year and appropriation, the number of changes, and the check's line (below).
- **The year:** one button per year both hold (`aria-pressed`), the year on screen when both hold it, else the first; this
  page's state only, never saved. Everything below is that year's.
- **Four tiles** from `cycCmpData(a, b).fy[y]`: **Requirement**, **Funded**, **Unfunded** (each B's total, B − A signed, and
  "was" A's total) and **Requirements** (B's count, "+n added, m removed", was A's count). Unfunded here is TOTAL unfunded (the
  comparison's `unf`: requirement less funded, floored per service), named as the board names it; an increase in unfunded is the
  bad direction and is coloured so (never by sign alone; the sign and the words carry it). No new money token: use the board's
  (`--unf`/`--unfD` for unfunded; one token, one job).
- **The bridge: why unfunded moved from $A to $B.** Every requirement either side holds that year is filed under exactly one
  step, by the first rule that fits, and carries **its own unfunded change** (B's unfunded less A's; an added one its whole B
  unfunded, a removed one minus its whole A unfunded):
  1. **Added** — in B and not in A.
  2. **Removed** — in A and not in B.
  3. **Values changed** — its requirement value differs in any service (the per-service vectors, not only the total).
  4. **Funding set differently** — its own allocation or the split it directs differs. Read from the whole year state each side
     keeps (the working plan's year; a full lock's `years[y]`); where either side keeps only a projection (a PMO copy's
     reference, a migrated baseline), this step cannot be told and its requirements fall to 6, and the panel says so once.
  5. **Moved in the order** — its place among the requirements both hold changed. A requirement moved when it is not on the
     longest run of those requirements that A's order and B's order agree on (the fewest moves that turn A's order into B's);
     where two runs are equally long, keep the one whose requirements stood higher in A's order, compared from the top (the
     smallest run of A-ranks, read in order), so of two that swapped places the one that went up is the one that moved. Ranks
     are printed as each side numbers them (*moved #14 → #10*).
  6. **Paid differently by the lanes** — nothing of its own changed (or only its band, office or star) and its unfunded moved:
     budget authority, mandatory on or off, or the requirements above it changed what the lanes paid it.
  A requirement whose only changes are band, office or star and whose unfunded did not move is listed (kind OTHER, $0) and is in
  no step. A step none fall under is left out; a step whose requirements net to $0 shows $0.
  The bar runs: A's unfunded, the steps in that order, B's unfunded. **The check:** A's unfunded + every step = B's unfunded, and
  Σ every listed row's change = B − A, computed and printed (✓, or ✗ with both figures); never assumed. The pots, A → B, are a
  line under the bridge (Discretionary BA, Mandatory BA), not a step. The bridge is drawn as an SVG or HTML chart with each
  step's figure as text beside or above its bar; meaning never by colour alone; the axis starts at $0 unless the panel says
  where it starts.
- **The change list:** kind (a chip with its word), requirement (number and title), what (*new · $2.6M*, *$2.70M → $2.85M*,
  *moved #14 → #10*, *split changed*, *removed · was $0.5M short*; every own change it had, not only the one it is filed
  under), unfunded Δ, **who and when**: the newest journal entry for that requirement newer than A's lock (and, when B is a lock,
  no newer than B's), its editor name and date. The priority order is not journalled (`JRNL_SKIP`), so a rank-only change says
  *not recorded* rather than inventing a name; an added requirement accepted from an office's submittal names it as the journal
  does. Rows in step order, then by size of change.
- **The workbook:** `exportCycCompare` gains a **Bridge** sheet after Changes: per year both hold, the steps (count, unfunded Δ),
  A's and B's unfunded, the CHECK row; then the change list with every column above, Σ rows, TOTAL Δ, CHECK. Through
  `expName`/`expTitle`/`xlsxHouse` as the other sheets.
- **Registers:** the money map and money coverage for the new surfaces (panel and sheet); the trace matrix if the bridge's ends
  state the comparison's totals (they must: A's and B's unfunded). Help: one paragraph where the guide describes comparing two
  cycles (the guide is at its size budget: trim beside it or raise the budget on purpose, and say which).
- **Checks** (audit-recon, arithmetic, never a board helper; and the panel in audit-board or -other): a fixture where every
  step has a requirement and the reasons disagree — an added one partly funded, a removed one partly funded, a value raised on one
  the lanes still fund in full (its own Δ $0, listed) and one past the cutline, a split cut, a requirement moved up past the
  cutline with those it displaced landing in step 6, a change of budget authority, a band-only change — so a wrong precedence, a
  positional rank rule, a missing step 6 or a sign error each give a different bridge. Assert each step from the fixture's own
  before-and-after figures (the engine read before and after, as data), the identity on the panel and on the sheet, the who and
  when from journal entries the test writes, and that nothing on the board or in storage changes by opening the panel. A browser
  check that the panel fits 1024 and 1440 without sideways scroll and the year buttons and bars are reachable by keyboard.

### 1.2 W2 — item 168: Certify this board

- **Where:** Reports & exports › Working Documents, first item, **Certify This Board**, tag **VIEW**, one home (the left-menu
  map in `CLAUDE.md` §8 and `npm run leftmenu`'s map gain it; the guide names its path). It opens a box (`#certPanel`, *Certify
  this board*) that runs the checks on the board on screen and shows the certificate. **Print or save as PDF** prints the
  certificate alone (a print stylesheet that shows only it); **Download the certificate** writes a one-sheet workbook
  (`expName`, `expTitle`, `xlsxHouse`). A locked cycle view refuses with the view's line (certify the working board); a PMO copy
  certifies itself and its files carry the copy's mark.
- **One implementation:** `certifyRun()` in the board returns `{ok, at, build, file, by, ap, years, checks:[{id, what, ok,
  detail, fails:[...]}]}`; the box and the workbook draw it, and `tools/verify-file.mjs` calls it (through `ev`) for every slot it
  opens and prints its checks as the certificate's section, failing when it fails. What only a developer's machine can do stays
  in `verify-file.mjs`, labelled as the command line's own: booting the file fresh with no script error, the saved state adopted,
  `--with` another build's delta, the trace harvest. The command line may check more than the button; never less, never
  differently.
- **The checks** (each names the requirement, service, year and figure when it fails):
  1. **The file reopens with every value:** the bytes 💾 Save would write (`savedHtmlOf`, never a second assembly) are opened
     the way the board opens a file — in a sealed frame as the five-year plan opens another appropriation
     (`sandbox="allow-scripts"`, handed the bytes, nothing of this page's storage), or, if that cannot be made to work in jsdom
     and Chromium alike, through the opening's own reader of `pubState` — and every value of the store compares equal to what is
     on screen (the settled state, as `verify-file.mjs`'s `settledOf`/`diffPaths` judge it), the three side stores byte for byte.
     Decide which, and say why, in the notes.
  2. **Every requirement's lanes add to its value, per service, in every year held:** discretionary + mandatory + beyond + trim
     = requirement, and discretionary + mandatory + `p.u` = basis (`tiers()` read for each year inside `aceWithYear`, the year on
     screen put back).
  3. **No lane is drawn past its budget:** per year, service and lane, the draw is within the budget authority (`baOf`).
  4. **Every export's totals add to their rows:** the main workbook's sheets (built in memory, never downloaded: add a capture
     seam the exports share, not a copy of any export) close their TOTAL rows and every per-service breakout adds back to its
     figure, as `verify-file.mjs`'s `crossFoots` judges; the Priority Drill, the Spend Plan Source, the Two Spend Plans, the
     five-year spend plan and (with a locked cycle) the cycle comparison build.
  5. **…and agree with the screen:** the workbook's totals equal the board's own (`tierTotals`, both unfunded readings, the
     pots) to the dollar.
- **Nothing is changed by running it:** the store, every year, the journal, browser storage, the unsaved mark, the save state
  and the file are as they were (a check snapshots them before and after, and counts storage writes).
- **The certificate:** *ORBIT board certificate*, the file's name, the build (`BUILD`), when and by whom it was run
  (`whoAmI()`), the appropriation and the years checked, each check with ✓ or ✗ and its detail, and one line: *Every check holds*
  or *N checks fail*. The other appropriations are certified on their own boards (each is locked and opened on its own board):
  the certificate names them as not checked here.
- **Checks:** a healthy fixture certifies (CONTROL); each of the five fails, by name, on a board made to break it (a value the
  save drops, a lane identity broken by planting a figure, a lane drawn past its budget, a workbook total that does not add, a
  workbook figure that disagrees with the screen — planted in the test's own window, or by the mutation that proves the check);
  running it changes nothing; `verify:file` prints the board's checks and fails with it (`--selftest` still proves a loss is
  noticed). Mutations aimed inside `certifyRun` (a check that always passes, a failure that names nothing, a run that writes).

### 1.3 W3 — items 174 and 177: checks for the survivors on live lines

- **Scope:** the 45 ids in `recovery/v225/w3-ids.txt`, each with the check named under it in `NEXT-VERSION.md` items 174 (data
  loss and money first) and 177. Not the destination list's: the u44 group, `v200-u40-reread-twice-held-key`,
  `v200-door-dest-open` and `v200-u10-dest-kind-in-view` are W4's.
- **For each:** read its entry in `mutate.mjs` as text (find, replacement, what it says it breaks); find the line in the board;
  write the check named for it, in the suite that already drives that area, in your slot; prove it red on its own mutant
  (`prove.py`) and green on the board. A check that fails on the clean board has found a live fault: fix the board in place, as
  small as the fault, say it under **Live faults found**, and prove the fix with the check.
- **First, settle two:** `v209-rv-years-prior-rolled-whole` (is it equivalent, because the `got=pmoProvIn` path covers it? if so,
  mark it with its receipt) and `v202-89-copy-flow-left` (does the line still feed a figure since v2.19 removed the Funds Flow
  workbook? if not, it is item 176's: remove the line and retire the mutation). For the `v200-u10-*` group: a setting that can no
  longer be made (Funds Flow's, dropped on opening since v2.19) is removed with its mutation, as item 176 says.
- `merge-before-sheetdata` and `v204-113-plain-ignored` touch `buildXlsx`, whose options W4 is removing (item 176): write your
  checks against the plain build's output bytes, not against an option W4 may remove; do not edit `buildXlsx` or `_stylesXml`
  yourself (W4's) — a fault you find there goes under **For the integration**.

### 1.4 W4 — items 175 and 176: the destination list's group, and the code v2.19 left behind

- **Scope:** the 125 ids in `recovery/v225/w4-ids.txt`: the 96 `v200-u44-*` (listed by function in item 175),
  `v200-u40-reread-twice-held-key`, `v200-door-dest-open` and `v200-u10-dest-kind-in-view` (item 177's two on the destination
  list: the door's built-in key, and a destination's kind changed in a locked view), item 176's 24 removals, and its two marked
  equivalent.
- **First, the map** (`recovery/v225/notes-W4.md` › *Reachability*): for every function item 175 names, whether a person can still
  reach it in this build, and how (the import door and the opening can; the destinations panel, ✕ and Put it right may not) —
  from `npm run deadcode`'s call graph and the menus, never from a name count. Then:
  - **Reachable:** its checks come back. The suite blocks that drove U44 went with Funds Flow in v2.19 (find them in `git log -p`
    on `tools/export-audit/`; v2.00's U44 and v2.19's removal commits): point them at today's board, in your slot. The eleven item
    174 names (each loses work or locks a board out of its own files) and the two that move money (`d5-remove-held-gone`,
    `d5-fold-held-gone`) first.
  - **Unreachable:** removed with its mutations, as v2.19 removed the rest; `npm run deadcode` and `npm run check` stay clean. A
    stored list the removed code used to read is **carried, not dropped** (`CLAUDE.md` §1: data a removed feature stored is carried
    or dropped on purpose and said, never silently lost): say in the notes what each removal does to a file that holds such a
    list, and prove it with a round trip.
- **Item 176:** remove each line it lists and retire its mutation; `CLAUDE.md` §3's list of `buildXlsx` options changes with it
  (propose the text under **For the integration**). Mark `view-delete-on-screen` and `v199-snapmatch-unescaped` equivalent,
  each with its receipt and the receipt's check (deleting the cycle on screen is refused by `cycBlock`; every appropriation slug
  and fiscal year is letters, digits and hyphens), and leave both lines in the board.
- `buildXlsx` and `_stylesXml` are yours for this version: W3 writes checks against their plain output and does not edit them.

### 1.5 The lead — items 171, 172, 173 (built on the integration branch before the merge)

- **171:** the guide's PPBE cycles sentence (*"The Azure version will enforce the role."*) says what is true — the file does not
  check who locks; the guard is who can write to the board's folder — and the two comments that name the Azure build (the
  Content-Security-Policy's and the removed transports') say the same.
- **172:** `srcActiveFy` by the base year alone; the carried pull decides nothing (its comment says so); a check with and without
  a carried pull holding the base year; the mutation puts the pull's test back.
- **173:** Allocate's every-requirement sheet's column lines, mock-up *A + B's totals*; a Chromium check in every theme and
  density; `npm run standards` clean; Present still fits 1920 (`tools/alloc-view.mjs` B); `npm run controls` unchanged.

## 2. Who owns which function (no builder edits another's)

- **W1:** `cycCmpBody`, `exportCycCompare`, everything new for the bridge. `cycCmpData` may gain fields (never change one it
  returns: the recon suite and the trace matrix read them).
- **W2:** `certifyRun` and everything new for it; `tools/verify-file.mjs`; the Reports & exports entry (`syncBtns`'s `I`
  table and Working Documents' `sec()` line only), and the capture seam the exports share.
- **W3:** the lines its 45 mutations sit on, for a live fault only (`cycReapply` and `cycLock` are W3's); its own suite blocks.
- **W4:** `buildXlsx`, `_stylesXml`, every function item 175 names, the lines item 176 lists, their mutations.
- **The lead:** `srcActiveFy`, the guide's PPBE cycles sentence and the two comments, Allocate's sheet CSS, `CLAUDE.md`,
  `NEXT-VERSION.md`, `SHIPPED.md`, `WORK-ASSIGNMENTS.md`, `package.json`.
- A function two builders must change: the one that does not own it writes the change under **For the integration** and the lead
  makes it.

## 3. Integration (the lead)

Merge W4, W3, W2, W1 in that order (removals first); fix what the merge shows (`v2.25 integration` slots, `v225-int-*`); mcount;
every suite whole; every browser check; prove every v2.25 mutation, retarget and receipt together on the merged board
(`proofs-FINAL.json` → `proved-FINAL.jsonl`); review with skeptics; fix; bump `BUILD` once; the notes (`CLAUDE.md` rules,
`SHIPPED.md` › v2.25, the items out of `NEXT-VERSION.md` › Open); push; a draft PR. Merge on Brad's word.
