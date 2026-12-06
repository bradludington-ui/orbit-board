# v2.25 — W4's notes: items 175 and 176

Builder W4, branch `v225-w4`, from the slot commit `1811d0df`. Items 175 (the destination list's group, u44) and 176 (the code
v2.19 left behind), with `v200-u40-reread-twice-held-key`, `v200-door-dest-open` and `v200-u10-dest-kind-in-view` from item 177.

## Reachability

Read from `npm run deadcode`'s call graph (`tools/dead-code.mjs`'s rules, traced back to a root for each name) and from the menus
as `syncBtns()` writes them, never from counting a name. `npm run deadcode` on the slot commit: nothing unreachable.

**Every function item 175 names is reachable in this build.** The lead's guess that the destinations panel, ✕ and Put it right
may not be is not borne out: Setup › Who and where › Destinations… opens the panel, every row has its ✕, and Put it right is
drawn there and in the opening's message line. What v2.19 took away is the Funds Flow workbook and panel, which is what the old
checks read; the destination list itself is live (every requirement's Goes to, Which awards to, the bulk setter, the count in
Setup).

When does a list that breaks the U44 rule (a key twice, `unassigned`, `destsplit`, a key that is not text, an entry that is not
a destination) reach a board? This version's own writers never make one. It comes only from browser storage an ORBIT before
v2.00 left, a file such an ORBIT wrote, the team's folder copy or sidecar left by one, or a file nobody's ORBIT wrote. Those are
the paths below; the code is the guard on them, so its checks come back.

| Function (item 175's group) | Reachable | How a person reaches it (graph chain) |
|---|---|---|
| `inShapeWhy`, `destListOdd`, `inboundCheck`, `inRefuse`, `IN_DEST_TAIL` | yes | Imports & exports › Import one appropriation…, Import several boards at once…, Import a full board…; Appropriation packages… › Merge a returned package / Load an issued package (the same `#stateFile` control); Program offices › Load one submission… (`importState`/`importBoards`/`uiSubMany` → `inboundCheck` → `inWalk` → `inShapeWhy` → `destListOdd`; `inRefuse` → `IN_DEST_TAIL`) |
| `inboundCheckOwn` | yes | the opening: the team's copy beside the board (`loadShared`, top level) and Setup › Live view's shared folder (`driveParse`) |
| `fullImportText`, `destOwnRight` | yes | Imports & exports › Import a full board… (`importFullBoard` → `fullImportText` → `destOwnRight`), and Put it right, which runs it on this board's own file |
| `destOwnFix` | yes | the **Put it right** button `destOwnSay` draws in the opening's message line and in Setup › Who and where › Destinations…, while a list on this board breaks the rule |
| `destOwnSay`, `destOwnLists` | yes | the opening (top-level code after the boot) and the Destinations box (`flowEntEditor`); `destOwnBlock` reads them for every package and copy writer |
| `destOwnKeep` | yes | the opening (top level) and the sidecar's callback (`sharedOpened`) |
| `destMovable`, `destRepAt`, `destFold`, `destByName` | yes | the opening (`destMigrate`, top level), loading a package (`destPkgIn`), the full import (`destOwnRight`), ✕ and reset the list (`flowDelEnt`, `flowResetEnts`) |
| `sharedOpened` (`keep-shared-none`) | yes | the opening, when the copy beside the board is read (`loadShared(sharedOpened)`) |
| the opening (`own-say-not-on-opening`, `keep-folder-none`) | yes | every opening (top-level code) |
| `flowEntEditor`, `flowDelEnt`, `flowResetEnts`, `flowEntUseMap`, `flowSetEnt` | yes | Setup › Who and where › Destinations… (`toggleEnt` → `entBody` → `flowEntEditor`): ✕ on a row, “reset the list”, Used by, a row's name, kind and terms |
| `flowEntsAZ` | yes | every picker: the RECORD panel's Goes to and Which awards to (`recFields`), the edit box (`erDraw`), the Add box (`arDestOpts`), Classify requirements (`matBulk`), and Setup's “N places money can go” (`syncBtns`) |
| `syncBtns` (`menu-every-entry`) | yes | every redraw; the Destinations entry's count |
| `matBulk` (`awards-bulk-every`) | yes | Classify requirements (the Requirements page's button and Review tools › Classify requirements…) |
| `publishPmoCopy` | yes | Program offices › Publish PMO copy… |
| `pkgPushAll`, `pkgSendBack` | yes | Imports & exports › Appropriation packages… on a consolidated board: Push baselines to all managers…, each row's Send back |
| `pkgReturn` | yes | Imports & exports › Appropriation packages… on a one-appropriation board: Send my work back… |
| `pkgDiff`, `pkgDiffDest` | yes | merging a returned package (`pkgApply`) and taking an appropriation from a consolidated file (`consTakeApply`) |
| `flowSetEnt` (`v200-u10-dest-kind-in-view`) | yes | Setup › Who and where › Destinations…, a row's kind, with a locked cycle on screen |
| `destFold` (`v200-u40-reread-twice-held-key`) | yes | the opening (`destMigrate`) |
| `inShapeWhy` (`v200-door-dest-open`) | yes | every import door |

So nothing in item 175 is removed: every line's check comes back, pointed at today's board. The old checks read which
destination each requirement's money landed on through the Funds Flow workbook; today's read the same thing where it still
shows: the destination each requirement reads (`destOf`, `flowEntName`), the list's keys and names, the Destinations box (its
Used by and ⚠ repeats), the pickers' options, the bulk setter's options, and Setup's count.

## What was built

**Item 175 and item 177's two** (99 ids: the 96 `v200-u44-*`, `v200-u40-reread-twice-held-key`, `v200-door-dest-open`,
`v200-u10-dest-kind-in-view`). Nothing is removed (above). Seventeen blocks in audit-recon's `v2.25 W4` slot bring the checks
back: v2.00's U44 scenarios (and U40's list held twice, U10's kind changed in a view), pointed at today's board. A board an
earlier ORBIT left is made with this version's own writers (browser storage holding the list as that ORBIT saved it), except where
a check needs that ORBIT's own code: QT1o and QT1p boot 7ee498a (the last ORBIT before U44), read from the repository's history.
Commits `bc01c782` (nine blocks) and `b1e70f92` (the last eight).

**Item 176** (26 ids, and one more of its kind W3 found and the lead passed on: `v204-113-plain-ignored`), one commit per removal:

| What went | Commit | Its mutations |
|---|---|---|
| a workbook font's own name (`_stylesXml`'s `f.name`; every font is written as Calibri, as it has been for every caller since v2.19) | `66704d85` | `v210-b-font-name-ignored` retired |
| the styles' `e.share` (only the house shares a fill and a number format) | `e4a8987a` | `v210-b-share-fill-ignored`, `v210-b-share-fmt-ignored` retired |
| a sheet's own row heights (`s.heights`) outside the house style | `2c0807eb` | `v210-b-heights-ignored` retired |
| a sheet's own printed page and gridlines (`s.page`, `s.grid===false`) outside the house style | `d904c89d` | `v210-b-grid-ignored`, `-page-portrait`, `-fit-unasked`, `-sheetpr-late`, `-wide-ignored`, `-tall-ignored`, `-uncentred`, `-merges-before-data` retired |
| the workbook reader's row numbers (`XLSX_LAST.rowNo`) | `8e5feea9` | `v212-w1-xlsx-row-numbers` retired |
| the WBS boxes' own case for a stored paragraph (`wbsSetNum`, `wbsQuick`, `arWbsTake` with `arFin.wbsFrom`, `erSave`'s second `wbsTake`) | `19a7858c` | `v212-w2-er-save-unchecked`, `v212-w2-ar-unchecked`, `v212-w2-setnum-unchecked`, `v212-rv2-carried-refused` retired |
| the list a prompt could offer (`uiPrompt`'s fourth argument, `_uipO`, `uipSay`, the datalist and the note line) | `dec35c81` | `v212-w2-quick-browser-prompt` retired; `v212-rv2-quick-esc-unguarded` stays (Decided, 3) |
| `ppLanesOf`'s `nobase` answer | `630910cd` | `v212-rv6-nobase-guessed` retired; `v212-rv6-one-figure-unrounded` retargeted past it (`def42a43`) |
| the Spend Plan Source's WBS paragraph names (`srcWbsCell`'s name, the empty `wbsPick`) | `6ba9e477` | `v212-w2-src-no-name` retired; `v212-w2-src-blank` retargeted to the cell's line |
| a PMO copy's sealed name for the old cost-estimate key (`ACEDB_KEY`) | `7efbab7a` | `v209-w3-side-ace-unsealed` retired; new `v225-w4-copy-ace-reach` |
| a sheet kept plain in a dressed workbook (`buildXlsx`'s `s.plain`: the IDS template's, set by `idsHouse`, which went with item 150 in v2.19, `2d1f35aa`) | `1c7ceb83` | `v204-113-plain-ignored` retired (W3 found it; the lead asked) |
| (kept) the PMO review's reading of a submitted WBS paragraph | `b339b8d0` | `v212-rv2-review-bare`, `v212-rv5-review-new-bare` stay (Decided, 2) |
| (kept) `view-delete-on-screen` marked equivalent, with its receipt | `42db12aa` | the receipt's check fails on `v202-u51-view-deletes` |
| (kept) `v199-snapmatch-unescaped`: a check, not a mark | `b88552a6` | stays (Decided, 4) |

**Not one byte of any workbook moved.** `recovery/v225/bin/w4-xlsx-same.mjs` builds the workbook of every caller of
`buildXlsx` (`exportExcel`, `exportCSV`, `exportSrc`, `exportPlans`, `exportFydpPlan`, `exportCycCompare`, `exportFcView`,
`crExport`, `exportRlgPlan`, `pmoReport`; its fixture carries WBS paragraphs) from this tree and from a reference commit, and
compares the bytes: the same after each removal. The reader's removal: five workbooks the board writes read back the same,
every sheet's rows and what `XLSX_LAST` says of the file.

**`s.plain`, confirmed before it went.** No sheet anywhere carries `plain`: in the board the name is read once (that line) and
written nowhere (no `plain:` key, no `.plain=`, no shorthand, no `Object.assign` or spread into a sheet in any of the ten
callers or `fydpBookSheets`); every `.xlsx` the board writes comes from `buildXlsx`, the one zip writer's one caller (ten blobs,
ten callers), so a PMO copy (the same exports), the CLIN and BAE files (read in, never written) and no template writer can carry
one. The Spend Plan Source and the 1A9A stay plain by not passing `xlsxHouse`. The byte check now also counts every sheet handed
to `buildXlsx` that carries `plain` at all, own or inherited, and fails on one (shown failing on a scratch board that sets it on
Two Spend Plans' sheets): 44 sheets in ten workbooks, none carries it, and every workbook is the same against the slot commit
and against `b1e70f92`.

**What a file that holds a removed line's data does now: nothing changes.** None of item 176's lines read a stored list. The
font's name, `share`, heights, page, gridlines and `plain` were options a caller passed (none has since v2.19); the row numbers were worked
out while reading; the WBS case and the paragraph names read the cost estimate, which v2.19 already drops on opening
(`retiredDrop`, its own round trip). The board still removes `prio27acedb` when it opens (checked); a PMO copy now leaves it (Decided, 5).

## Decided in the build

1. **Item 175: nothing is removed.** Every function it names is reachable (Reachability), so each check comes back.
2. **`v212-rv2-review-bare` and `v212-rv5-review-new-bare` stay** (departs from item 176, which listed them as names from the
   removed cost estimate). The names went in v2.19; what the two lines still do is read a submitted WBS paragraph trimmed, and a
   blank one as "(unnamed WBS)", through one reader (`wbsReviewTxt`) for an edit and a proposed requirement alike. The PMO import
   keeps a paragraph as the file carries it (`pmoNorm`), so a file ORBIT did not write reaches both. New audit-import block.
3. **The in-app prompt's `data-held` stays** (departs from item 176, which listed it with the list): it is the box rule's (a field
   a box saves only with its own button asks before Esc drops it), and the in-app box opens wherever `window.prompt` throws, list
   or no list. New audit-other block; `v212-rv2-quick-esc-unguarded` stays.
4. **`v199-snapmatch-unescaped` gets a check, not an equivalent mark** (departs from the contract and from Brad's answer of 6 Dec;
   said here as `CLAUDE.md` §1 asks, and why: the mark would rest on a receipt that cannot be asserted). Every appropriation slug is
   letters and digits, but a fiscal year is not always: a locked cycle a file carries keeps its year keys as the file wrote them
   (nothing checks them), and viewing a cycle whose year is "2027.5" puts 2027.5 on screen. History & recovery's list of the
   folder's earlier copies is read for the year on screen, and only the escaping keeps the dot a dot: unescaped, the copy kept for
   202705 is listed as 2027.5's. The line stays, as Brad decided; the new audit-other block catches the mutant.
5. **A PMO copy no longer touches `prio27acedb`.** The copy removed it under its sealed name, a key no copy ever wrote, and with
   the name gone it would have removed the board's own (an older board in the same browser may still read it). The board removes
   it on opening, as before. New audit-other block and mutation `v225-w4-copy-ace-reach`.
6. **Retargets** (each a new mutation, proved): `v212-rv6-one-figure-unrounded` (its find ran into the removed `nobase` line;
   mcount listed it missing; caught by W3's new block, proved in a merged-layout scratch tree, Mutations) and `v212-w2-src-blank`
   (it sat on the removed name's line; it now blanks the cell; caught here).
7. **The list held twice (U40) is checked where the opening reads it.** audit-import's U40 scenario (9) still calls `destFold`
   with a key held twice, but U44 reads a key's first entry only, so that fixture reads the same with and without
   `v200-u40-reread-twice-held-key`. V1 in the recon slot holds the key twice with its first entry another destination than the
   memory's, and catches it.
8. **F8 (a copy from the team's folder holding "destsplit") is read as the folder's copy is taken** (`applyStore`, `persist`,
   `render`, as `driveStorePull` and `_driveResolveRun` do). Read through `destOf` before anything has read the list again, the
   requirement still names "destsplit" and has no name (Known gaps, 3).

## Questions for Brad

1. **A fiscal year that is not a whole year.** Nothing checks a year key a file or browser storage carries. A file's locked cycle
   can hold the year "2027.5", and viewing it puts 2027.5 on screen (why `v199-snapmatch-unescaped` could not be marked
   equivalent); browser storage holding a plan whose only year is "2027.5" or "20*7" does not open at all (Live faults, 1). No
   ORBIT writes such a key: it comes from a hand-made file or storage. Should the import door refuse a year that is not a whole
   fiscal year, and the opening mend one it finds? (Not W4's lines: nothing was changed.)

## Checks

New blocks, each in W4's slot (`v2.25 W4`). Each new check was run on this board (passing) and on its mutants (failing) before it
was committed, and each mutation is proved against its block alone by `prove.py` (Mutations).

audit-recon (item 175, item 177's two), seventeen blocks:

| Block (`v2.25 W4 — …`) | What it holds | Ids |
|---|---|---|
| a board whose destination list breaks the rule hands out nothing a board of this version refuses | Publish PMO copy, Push baselines, Send back and Send my work back refused while the list breaks the rule; a return only for an issued package; Put it right with nothing to put right | 6 |
| Put it right puts the destination list right, and only where it may | refused in a locked view; unsaved work saved first; the mixed-import hold lifted | 3 |
| the Destinations box: ✕ on a repeat, and on the entry it repeats | ✕ clears only the requirements that read the entry removed | 2 |
| the user’s own board, taken whole, is put right as it comes across | its locked cycles, and its keys that are not text, kept | 2 |
| a repeat’s place when the list is part put right: two managers’ returns land on the right destination | the two that move money (`d5-remove-held-gone`, `d5-fold-held-gone`) | 2 |
| the import door: a destination list that breaks the rule is refused, the team’s own copy read | every shape at every door, the refusal's words, the team's copies, `v200-door-dest-open` | 14 |
| the full import puts each shape of a broken list right, and says so | the same entry twice, a repeat, an entry that is not one, the end hop, lmap, conflicts, by name | 11 |
| a board whose destination list breaks the rule says so on every opening and in the Destinations box | the opening's line (H1b: before the copy beside the board answers), work kept aside, the shared folder, the box, a PMO copy, other plans and cycles | 10 |
| the words around a repeated key: the pickers, the Destinations box, the menu, and ✕ | every picker, Classify, Setup's count, ✕ and reset on a repeat | 15 |
| a destination’s kind, changed with a locked cycle on screen, is refused as its name is | `v200-u10-dest-kind-in-view` | 1 |
| ✕ on the destination a moved key went to sees the plans that still name the old key | Used by through `destMovedTo` | 1 |
| a merge compares requirements’ destinations as the board reads them, a list put right or not | `pkgDiff`'s Goes to and ultimate recipient | 2 |
| a key the full import moves stays one destination in every copy of the list | the record of a move: the file's, the browser's, both, followed, removed | 10 |
| the key of its own an entry takes is the same on every board, and one no list of the file uses | `destOwnKey`'s shape, a key a list uses, repeats | 6 |
| a board not yet put right reads another board’s keys of its own as its own entries | places counted past removed and held keys, joins by name (QN5: a list read by name), removed keys shared | 10 |
| a repeat 7ee498a’s ✕ removed keeps no place, and the next repeat is not read as it | QT1o, QT1p (7ee498a from the history) | 2 |
| “destsplit” from the team’s copy takes a key of its own; a key held twice is not read through the list’s memory | F8, V1 (`v200-u40-reread-twice-held-key`) | 2 |

audit-other, four blocks: the in-app prompt asks before Esc drops what was typed; a PMO copy leaves the board's old cost-estimate key
alone and the board removes it on opening; deleting the locked cycle on screen is refused by the view's own refusal, first
(`view-delete-on-screen`'s receipt); the folder's earlier copies listed in a locked cycle's view are that year's, matched as
written. audit-import, one block: the PMO review reads a submitted WBS paragraph trimmed, and a blank one as (unnamed WBS).

**Whole runs on the final code** (`1c7ceb83`; the commits after it change only these notes and the proof files), each through
heavy.sh, the gate the exit code: audit-other exit 0, ALL CHECKS PASSED; audit-import (8 GB) exit 0, ALL CHECKS PASSED;
audit-recon (8 GB) exit 0, ALL CHECKS PASSED (its own check that every block ran included). `npm run fuzz` exit 0: nothing
was lost, three randomized boards through every round trip (seed 254631677). The browser checks a change to a box asks for
(`CLAUDE.md` §10; the in-app prompt's list and the WBS boxes' own case went): `npm run keys` exit 0 (169 ok), `npm run dialogs`
exit 0 (40 boxes; it skips the in-app prompt, which opens only where the browser has none of its own, so audit-other's W4 block
holds its Esc), `npm run panels` exit 0 (223 ok, 42 panels). `npm run check`: all checks passed. `npm run deadcode`: nothing
unreachable (2,477 of 2,484 top-level names reached; the slot commit had 2,482 of 2,489, and the five are item 176's; the seven
kept for the tests are the slot's seven). The byte check: every workbook the same, against the slot commit and `b1e70f92`.

## Mutations

- **Proved** (`proofs-W4.json` → `proved-W4.jsonl`, each against its own block on this board, `prove.py`, JOBS=1, through
  heavy.sh, on `1c7ceb83`'s board and suites): 107 run, **106 CAUGHT** (none by a throw; every check clean first), **1
  SURVIVED**: `v212-rv6-one-figure-unrounded`, against audit-board's v2.12 RV6 block, as it survived every suite in the sweep on
  the slot commit before it was retargeted. It is W3's item-174 id, and W3's new audit-board block is its check. In a scratch tree
  laid out as the merge will be (this board and `mutate.mjs`, W3's `audit-board.mjs` read from `v225-w3` at `7e89a4cf`, no
  checkout written), `prove.py` reads the retarget **CAUGHT** by W3's block "a one-figure position carried with cents is read in
  whole dollars" (two failing checks; the block clean first). For the integration, 4.
  These are the 99 of items 175 and 177, the four of item 176's that stay with a new check (`v212-rv2-quick-esc-unguarded`,
  `v212-rv2-review-bare`, `v212-rv5-review-new-bare`, `v199-snapmatch-unescaped`), the new `v225-w4-copy-ace-reach`, the two
  retargets (`v212-w2-src-blank`, `v212-rv6-one-figure-unrounded`), and `view-delete-on-screen`'s receipt
  (`v202-u51-view-deletes` must fail the receipt's block: it does).
- **Three found surviving by the trial runs and given a check before the proof**: `v200-u44-snap-place-naive` and
  `-snap-place-ungone` (QT2c now counts the reading board's Charlie Yard: in this version the symptom is a second Charlie Yard
  there, where v2.00's run, through 7ee498a's first load, moved R2's money); `v200-u44-name-repeat` (QN5: since U44, a package
  from a board of this version carries dA and that keeps the join off the repeat, so v2.00's QN4 cannot reach the line; a list
  read by name, as an ORBIT before v1.86 wrote it, does). Its wording says so now. `v200-u44-own-say-not-on-opening` survived
  the first version of the opening's block too: jsdom answers the fetch of the copy beside the board at once, and its answer says
  the warning anyway. H1b holds that fetch unanswered and reads the opening's own line the moment its script ends.
- **Retired** (22, each `// <id>: retired as obsolete in v2.25 -- <why>`): `v209-w3-side-ace-unsealed`; the twelve `v210-b-*`
  (`font-name-ignored`, `share-fill-ignored`, `share-fmt-ignored`, `heights-ignored`, `grid-ignored`, `page-portrait`,
  `fit-unasked`, `sheetpr-late`, `wide-ignored`, `tall-ignored`, `uncentred`, `merges-before-data`); `v212-w1-xlsx-row-numbers`;
  `v212-w2-er-save-unchecked`, `-ar-unchecked`, `-setnum-unchecked`, `v212-rv2-carried-refused`; `v212-w2-quick-browser-prompt`;
  `v212-rv6-nobase-guessed`; `v212-w2-src-no-name`; `v204-113-plain-ignored` (in the lead's words).
- **Equivalent** (1): `view-delete-on-screen`, with its receipt.
- **mcount** on the final commit: 3,581 entries, every one finding its line once (none missing, none twice, none unparsed).

## Live faults found

1. **A board whose plan's only year is not a whole year does not open.** Browser storage holding `{cur:"2027.5", years:{"2027.5":
   …}}` (or `"20*7"`): the opening throws `Cannot read properties of undefined (reading 'discSvc')`. `normalizeStore` turns `cur`
   into `wholeOr(the first year key)`, 2027, which the years do not hold, and `applyState` reads nothing. House style asks for
   the opposite (a board that will not open is not recoverable). Reproduced with `boot({ls})` in jsdom; not fixed
   (`normalizeStore` is not W4's). With a second, whole year beside it the board opens on that year.

## For the integration

1. **`CLAUDE.md` §3, The XLSX writer** (item 176): replace *"New `buildXlsx` options are opt-in names (`heights`, `grid`, `page`,
   `share`); an indent needs a horizontal alignment."* with *"A new `buildXlsx` option is an opt-in name, added with the export
   that asks for it and removed with it: v2.10's `heights`, `grid`, `page`, `share` and a font's own name, and v2.04's per-sheet
   `plain` (the IDS template's), went in v2.25 (item 176), with the last of FYDP Disconnects and the IDS file. An indent needs a
   horizontal alignment."* and add v2.25 to its history.
2. **`CLAUDE.md` §2, budget authority**: *"`ppLanesOf` (split by the board's own base; all discretionary where it is $0; `nobase`
   where it cannot be read)"* becomes *"`ppLanesOf` (split by the board's own base, which both callers read whole; all
   discretionary where it is $0)"*.
3. **`CLAUDE.md` §4, browser storage keys**: *"`prio27acedb` is removed on opening."* becomes *"`prio27acedb` is removed when a
   board opens; a PMO copy leaves it (v2.25)."*
4. **Two retargets to prove again on the merged board**: `v212-rv6-one-figure-unrounded` (W3's item 174 money id; W3 proved
   its new block on the slot commit, where the old find still applies, and the old find is NOT APPLIED on W4's tree) and
   `v212-w2-src-blank`. Prove the first with `"caughtBy": "board / a one-figure position carried with cents is read in whole
   dollars"` (W3's block; `proofs-W4.json` names the older RV6 block, which it survives, as it did in the sweep), the second as
   `proofs-W4.json` has it. Merged-layout scratch proof of the first: CAUGHT (Mutations).
5. **`mutate.mjs`** (merge W4 first): 22 retirement comments, one equivalent mark (`view-delete-on-screen`), two retargets, one
   new entry (`v225-w4-copy-ace-reach`), and the wording of `v199-snapmatch-unescaped` and `v200-u44-name-repeat`. W3's
   `merge-before-sheetdata` on `buildXlsx` still finds its line, once, on W4's tree; `v204-113-plain-ignored` is retired here (the
   lead's request), so it leaves W3's list (`w3-ids.txt`) and needs no check. mcount after the merge.
6. **`tools/keyboard-reach.mjs` line 893** reads `document.getElementById('uipNote')` as a fallback; that element went with the
   prompt's list (`dec35c81`). It now reads null and nothing asserts it: the fallback can go (not W4's file).
7. **audit-import's U40 block, scenario (9)** ("a list that holds one key twice is not read through the list's memory") no
   longer reaches `v200-u40-reread-twice-held-key` (Decided, 7); recon's W4 V1 does. Its comment could say so (not W4's slot).
8. **No new npm script.** The byte check is `node recovery/v225/bin/w4-xlsx-same.mjs [--ref REF] [--board FILE]` (from the
   repository root; REF defaults to the slot commit). Worth running once on the merged board against the slot commit.
9. **`v204-113-plain-ignored` elsewhere**: `NEXT-VERSION.md` (line 293) still lists it with a check to write ("the template's
   bytes match the plain build's"); it is retired, not checked. `CLAUDE.md` §3's *"(the Spend Plan Source, the 1A9A, the plain
   template sheets)"* names a sheet that went in v2.19: the exceptions are the Spend Plan Source and the 1A9A. audit-other's v2.04
   (item 113) block comment (line 1235) says the IDS template's Requirement v1 is written byte for byte as before; no check reads
   it (the block's NOHOUSE list is the two), so it is a stale comment only (not W4's file).

## Known gaps

1. **`XLSX_LAST.names`, `.missing` and `.unreadable` are read by nothing.** Found while removing the row numbers; not in item 176's
   list, so left. The reader still works them out and says them in nothing.
2. **QT1p: a second "Charlie Yard".** On a board not put right whose 7ee498a ✕ marked dA removed, taking a return from a board put
   right adds the return's Charlie Yard as a second entry of that name (the board's own Charlie Yard is a repeat of a removed key,
   whose place is not known). No requirement is on it and nothing is lost; the check does not count it (v2.00's QT1p did not
   either).
3. **`destOf` read before the list is read again, after a wholesale load.** `destOf` takes the key as stored and only then reads the
   list (`destKeyIsOgc` → `flowEnt` → `destMigrate`), which re-points it. Read first thing after `applyStore`, a requirement on
   "destsplit" names no destination; read again, it names Depot S. The board's own loads persist and render before anything reads
   a requirement's destination, and every reading after that is right, so no surface was found showing it; a reader that ran
   first and wrote the key somewhere would carry the old one.
4. **QT1o and QT1p need the repository's history** (7ee498a). In a shallow clone their block fails its fixture check, named, as
   CLAUDE.md §10 says of the other suites that read old builds: `git fetch --unshallow` first.
5. **`view-delete-on-screen` is not in `proofs-W4.json`**: it is marked equivalent, so a run would read SURVIVED. Its receipt is
   proved instead: `v202-u51-view-deletes` (the view's own refusal taken out) fails the receipt's block.
