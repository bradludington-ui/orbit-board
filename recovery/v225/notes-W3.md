# v2.25 W3: checks for the sweep's survivors on live lines (items 174 and 177)

Builder W3, branch `v225-w3`, from the slot commit `1811d0df`. The board is not changed: every survivor's line is as it was, and
no live fault was fixed in W3's lines (the one found is outside them; see **Live faults found**). Times are EST.

## What was built

The 45 ids of `recovery/v225/w3-ids.txt`, item 174's first, then item 177's:

| Outcome | Ids | Where |
|---|---|---|
| A check that fails on the mutant (31) | each block under **Checks** names its ids; `proofs-W3.json` maps every id to its block | audit-board, -other, -import, -recon, W3 slots |
| A Chromium check (1) | `v212-w2-go-split-hidden` | `tools/go-split-focus.mjs` (new) |
| Marked equivalent, with a receipt (5) | `v197w2-own-key-ungen`, `v197w2-own-key-clean`, `v207-rv-yearhas-same-id-link`, `v207-rv-yearhas-prior-twin`, `v198-roll-unknown-dropped` | `mutate.mjs`; each receipt is a block in a W3 slot |
| Retired as obsolete (7) | `v200-u10-reapply-keeps-partner-money`, `-year-pick`, `-appn-pick`, `-pseudo`, `-rules`, `-cats`, `-upl-place` | `mutate.mjs` |
| Not caught, for the integration (1) | `v204-113-plain-ignored` | `buildXlsx` (W4's) |

Commits: `1da58b99` (audit-board, nine blocks), `0f9779fd` (audit-other, three blocks), `74a9254d` (audit-import, five blocks),
`848f177b` (audit-recon, two blocks; audit-other, one block), `c2e8719a` (the Chromium check), `04ec281e` (`mutate.mjs`), and the
commit that adds these notes and the proofs.

## Decided in the build

- **`v209-rv-years-prior-rolled-whole` is not equivalent** (contract: settle it first). `pmoPriorHere` looks for the proposal a
  link names first in the year it would go into, under its provenance (a year rolled forward whole carries `from`), then in the
  year the link names (`got=pmoProvIn`). The second covers the first only while the named year still holds what the proposal
  became. Roll FY30 forward from FY29, then remove the requirement from FY29, and only the first finds FY30's copy: without it L is
  offered for FY30 with no word, and accepting adds it twice. Checked in audit-import.
- **`v202-89-copy-flow-left` still feeds a figure** (contract: settle it). `MS.flow` keeps the prime rules (v2.19's
  `retiredDrop` keeps them), and they decide which prime is LA by default (`siPrime`, `siDefault`), so SI by Month's percentages.
  They have had no editor since v2.19, but a board saved by v2.18 can hold rules changed after its lock; the view must read the
  rules the lock kept. Broken, A (a Widget Corp prime) loses its LA code in PB's view and the LA row falls to 0.0%. Checked in
  audit-board, so the line stays and is not item 176's.
- **The seven `v200-u10-reapply-keeps-*` are retired, not checked.** Each kept one funds-flow setting in a view's copy made again
  after a refused change. Six of those settings (`other`, `fys`, `aps`, `pseudo`, `cats`, `uplTo`) are dropped on opening since
  v2.19 and nothing sets them; the seventh, the prime rules, is kept but only `flowCfg` writes it (its default). No change to any
  of them can be made in a view, so there is nothing for a refusal to put back. `cycReapply` has no funds-flow code to remove: the
  mutations inject the keeps at `MS=cycCopy(c); MS.cur=y;`, which stays guarded by the other mutations on that line.
- **`merge-before-sheetdata`** is checked on the plain build's bytes, as the contract asks, without an option W4 may remove. The two
  plain formats (the Spend Plan Source and the 1A9A) carry no banded heading, so the mutant cannot show in them. The check builds,
  with no options, the sheets two dressed reports hand the writer (every sheet of the five-year spend plan; the Breakouts
  workbook's PMO tabs) and reads each worksheet part as XML: the children in the schema's order, `mergeCells` after `sheetData`.
- **`v214-rv1-d-*` and `v214-rv2-d-itemsof-twice`**: the Spruills, the PMO drill and the chart of accounts that item 174 names went
  with v2.19. The opening mends every year it holds (`customMend`), so `itemsOf` meets a raw list only in a locked cycle, which
  keeps its years as they were. The check views a lock whose list holds NEW-1 twice and an entry with no id.
- **`v200-u42-*`**: their U42 block went with the funds flow in v2.19. `sheetNamer` still names the Priority Drill's office tabs and
  the workbook's PMO tabs; the check reads both workbooks' `xl/workbook.xml` as XML, with office names cut through an emoji, at a
  repeat's cut, wrapped in apostrophes, and with an apostrophe inside (O'Brien).
- **`w3-year-unreadable-taken`**: the earlier check names its year as text ('FY27'). Here it is a number the import door takes,
  2026.5, from a copy published before v2.09 (one year, no `fys`).
- **`v212-rv5-review-new-no-wbs`**: the proposal is OGC: the Add box takes no typed WBS for a prime (a prime's is per CLIN).
- **`v207-121-finish-budget-not-prefilled`, `v207-rv-finnext-case-budget`**: one fixture serves both, the budget FY27 stored in
  other letters than the list's (`budStoredFor`), with two names on USAF's line so neither is picked for being the only one.
- **The three equivalent receipts are CONTROLs on today's board** by design: each asserts the invariant that, given way, would make
  its mutation bite (**Mutations**).

## Questions for Brad

None. Nothing here changes what the board does.

## Checks

Every check below passes on this branch's board (the slot commit's, unchanged) and fails on its own mutant, unless labelled
CONTROL. Every expectation is the fixture's. No existing check was changed.

**audit-board** (W3 slot)
- *a locked view refuses to lock a cycle, and reads the prime rules it was locked with* (`view-lock-allowed`,
  `v202-89-copy-flow-left`): PB's view reads A as LA; SI by Month's LA row is 66.7%; `cycLock` in the view locks nothing and says
  why; four CONTROLs (the fixture, the plan untagged, back on the plan).
- *a Navy SI code the list does not hold is offered as itself, kept when chosen again, and said in a locked view*
  (`v200-u41-field-shows-none`, `v200-u57-option-value-blank`, `v200-u41-view-says-none`): "at" and {code:7} shown as chosen and
  marked; chosen again, both kept; refused in a view, the line says R1 keeps "at" as saved. One CONTROL.
- *reading the UPL marks of a year writes nothing into it* (`v200-u14-read-writes-marks`): neither the source year nor the year on
  screen gains a mark list. Two CONTROLs.
- *each office's months add up to its share when the month split cannot be rounded* (`w7-office-split-by-weight`): each office's
  months and UNSCHEDULED add to its discretionary share; the offices add to the requirement; the forecast by office gives each
  its share. Three CONTROLs, one asserting that no rounding fits (`pmoRound` answers null), so the second way runs.
- *a new year inside the FYDP window is not said to be outside it* (`v202-d7c-inside-said`). Three CONTROLs (one: a year past the
  window still is).
- *a package taken for the board on screen marks it unsaved*: three CONTROLs, the receipt for `v197w2-own-key-ungen` and `-clean`.
- *an added CLIN request stored as text is read as figures by the list and shown in the drill* (`v212-rv5-clin-new-ask-unread`):
  the requests are figures, each total a number, each Request box shows its figure. One CONTROL.
- *a one-figure position carried with cents is read in whole dollars* (`v212-rv6-one-figure-unrounded`): Take from a PPBE
  position writes whole dollars, divided as the base divided them. Two CONTROLs.
- *a lock an older ORBIT took, its added list damaged, is viewed with each requirement once* (`v214-rv1-d-other-appn-counts-aside`,
  `v214-rv1-d-other-appn-unread`, `v214-rv2-d-itemsof-twice`): the view lists A, B and NEW-1 once each, $570; no page error. One
  CONTROL.

**audit-other** (W3 slot)
- *Locks by appropriation reads the shared folder strictly, and again each time it opens* (`v210-rv-a-strict-not-a-board-taken`,
  `v210-rv-a-strict-none-unreadable`, `v215-w4-bl-no-reread`): a folder copy that is not a board is said so, untagged and
  uncounted, on screen too; no folder copy reads this browser's; opened again, the panel reads POM29. Two CONTROLs.
- *a CLIN's CCaR number typed keeps a written Description, and a shared control number is a note* (`v204-108-desc-overwrites`,
  `pf-shared-control-blocks`). Three CONTROLs (one: an empty Description is filled).
- *a POC name from the execution pull never appears in Save diagnostics* (`diag-exec-idx-dropped`). One CONTROL.
- *the plain build writes every sheet's parts in the schema's order, a banded heading after the cells* (`merge-before-sheetdata`):
  per report, every sheet in order. Three CONTROLs (the builds; the sheets carry banded headings; the two plain formats as written).

**audit-import** (W3 slot)
- *a proposal continuing one accepted into a year since rolled forward whole is said to be there already*
  (`v209-rv-years-prior-rolled-whole`): the review row reads "FY30 ALREADY HOLDS … — accepting adds it again". Six CONTROLs; the
  last is the receipt for the two `v207-rv-yearhas-*`.
- *a submittal for a fiscal year the board cannot read is refused, and nothing on the board changes* (`w3-year-unreadable-taken`).
  Two CONTROLs.
- *the review names a proposed new requirement's WBS* (`v212-rv5-review-new-no-wbs`). Two CONTROLs.
- *finishing a requirement brought from another year fills in its budgets, whatever their case*
  (`v207-121-finish-budget-not-prefilled`, `v207-rv-finnext-case-budget`). Two CONTROLs.
- *a binary workbook named .xlsx is refused by name* (`v212-w1-xlsb-unnamed`): named as an Excel Binary Workbook, and not as a zip
  with no workbook part. One CONTROL (a plain zip still says it has no workbook part).

**audit-recon** (W3 slot)
- *an office's name made a sheet name: no half a character, no apostrophe at either end, the one inside kept* (the five
  `v200-u42-*`): the drill's office tabs and the workbook's PMO tabs named as worked out from the fixture; no name in either
  workbook holds half a character, starts or ends with an apostrophe, or runs past 31; all differ ignoring case. Three CONTROLs.
- *money on a combination since removed, or on an SI code the list does not hold, is under none, and every total is its money*:
  seven CONTROLs, the receipt for `v198-roll-unknown-dropped`.

**`tools/go-split-focus.mjs`** (new, Chromium; `v212-w2-go-split-hidden`): a board saved with A (WBS split over two paragraphs,
$200,000 unassigned) and C (no WBS), opened from its file in Harbor and Midnight at 1440 and 1024 wide; Needs attention › Without
a WBS › Go to it with a real pointer and with Enter on the button. Checks: the keyboard is on "Open the WBS split…", drawn, on
screen and in the edit box; Enter there opens A's WBS split. CONTROLs: the list (in jsdom and opened from the file), the box opens
on A, the WBS field not drawn and the split's button drawn, C's Go to it lands on its WBS field, no script error. 53 checks; on
the board all pass (exit 0); on the mutant the keyboard lands on the plan event and 16 fail (every non-CONTROL), exit 1.

**Whole suites on the finished board** (the suites as of `848f177b`, unchanged since; each through `heavy.sh`, 6 Dec):
audit-other exit 0, ALL CHECKS PASSED (07:20 EST); audit-recon exit 0, ALL CHECKS PASSED (07:26, 8 GB heap); audit-import exit
0, ALL CHECKS PASSED (07:55, 8 GB); audit-board exit 0, ALL CHECKS PASSED (08:14, 8 GB). None was cut off (no exit 137).
`npm run check`: all checks passed. The board is unchanged, so no other browser check was owed; `tools/go-split-focus.mjs` passed
on the board (above).

## Mutations

- **New or retargeted:** none.
- **Retired as obsolete in v2.25** (comment lines in place, `04ec281e`): the seven `v200-u10-reapply-keeps-*` (see **Decided**).
- **Marked equivalent** (`04ec281e`), each with its receipt:
  - `v197w2-own-key-ungen`, `v197w2-own-key-clean` (`fileMark`): its board branch is reached only by `lsSet` of the board's own
    key, and the only such write left (the template shell's import) reopens the page; a package for the board on screen is marked
    by `pkgApply` itself (`loadCounted`). Receipt: audit-board *a package taken for the board on screen marks it unsaved*.
  - `v207-rv-yearhas-same-id-link`, `v207-rv-yearhas-prior-twin` (`yearHas`): `yearLinkOf`'s hit and twin read the same
    requirements, of a year's those on its order. Receipt: audit-import's rolled-forward block, last check: every added
    requirement of every year is on that year's order.
  - `v198-roll-unknown-dropped` (`monSheet`): `rcnAt` and `siOf` read a key the list does not hold as none before `kk` sees it.
    Receipt: audit-recon *money on a combination since removed, or on an SI code the list does not hold, …*.
- **Proofs:** `recovery/v225/proofs-W3.json` (31 ids) through `prove.py` on the finished board (6 Dec, 07:13 to 07:21 EST): 31
  of 31 CAUGHT by a failed check, none by a throw, each check green on the board first (`recovery/v225/proved-W3.jsonl`). The Chromium check
  cannot run under `prove.py` (it runs the jsdom suites only); it was proved by hand, and its line in `proved-W3.jsonl` names the
  tool: clean board exit 0 (53 of 53), mutant exit 1 (16 of 53 failing).
- **mcount** after the last change: 3595 entries, every target matching once.

## Live faults found

No W3 check failed on the clean board. One fault was found while building a fixture, outside W3's lines, and is **not fixed**:

- **A lock whose year's added list holds a null cannot be viewed.** `cycView` throws "Cannot read properties of null (reading
  'ask')" in `applyState` (`(S.custom||[]).forEach(it=>{ it.ask=fit(it.ask); … })`), and `CYCVIEW` is left set, so the page reads
  as in the view while the view never opened. The opening mends every working year (`customMend`), but a lock keeps its years as
  they were taken, so a lock taken by an older ORBIT over a damaged list keeps the damage. Reproduced on the clean board in jsdom.
  The W3 block above uses NEW-1 twice and an entry with no id, which the view survives; a null is left out of it so the block
  checks `itemsOf` rather than this fault. Proposed fix under **For the integration**.

## For the integration

1. **npm script for the new browser check** (`package.json` not edited): `"gosplit": "node tools/go-split-focus.mjs"`. It is not
   in `verify:grid`'s chain; add it to the browser checks run by hand at the gate.
2. **`v212-w2-go-split-hidden` in the merged proof run**: prove by hand, `recovery/v223/bin/heavy.sh node tools/go-split-focus.mjs
   --board <mutant>` (exit 1) and the same on the board (exit 0). `prove.py` refuses a suite it does not know, so it is not in
   `proofs-W3.json`.
3. **`v204-113-plain-ignored` cannot be caught.** No sheet sets `plain` since the IDS template went with item 150 in v2.19: the
   one reader is `buildXlsx`'s `const hp=(house && !s.plain)? …`, and audit-other's v2.04 check lists the Spend Plan Source and
   the 1A9A as the only plain reports. NEXT-VERSION's check ("the template's bytes match the plain build's") has no template to
   read. It is a workbook option no caller sets, item 176's kind: W4 (owner of `buildXlsx`) takes `&& !s.plain` out and retires the
   mutation with `// v204-113-plain-ignored: retired as obsolete in v2.25 -- the IDS template, the one sheet that asked to stay
   plain, went with item 150 in v2.19, and buildXlsx reads s.plain no more (it guarded: a sheet that must stay as it is dressed
   anyway)`. Until then it survives every sweep.
4. **The null-in-a-lock fault** (Live faults found): proposed, in `cycCopy` (not W3's), mend each year of the view's copy as the
   opening does, `Object.keys(V.years).forEach(function(y){ customMend(V.years[y], y, true); })`, before `applyState`; and set
   `CYCVIEW` only once the copy has opened, or have `cycView` put the working plan back and say why when it cannot. A check: lock
   a year, put a null into the lock's added list, view it; the view opens with each requirement once.
5. **Proposed CLAUDE.md text.**
   - §3, the house line, now: "Every report workbook passes `xlsxHouse(name)`, except those another program reads in (the Spend
     Plan Source and the 1A9A), which are listed in audit-other's v2.04 check with the reason." (the plain template sheets went in
     v2.19.)
   - §10, the table: "`npm run gosplit` | Go to it on a split WBS: the keyboard on the split's button, in Chromium"; and `gosplit`
     added to "What the chain does not reach".
   - §10, Mutations: "A mutation whose check is a browser check is proved by hand: `prove.py` runs the jsdom suites only. Run the
     tool with `--board <mutant>` through `heavy.sh`; its line in `proved-*.jsonl` names the tool and the counts."
6. `cycCopy`'s comment still names the funds flow's partner money and year selection among what a lock keeps; since v2.19 only the
   prime rules and the destination list are read. Wording only; `cycCopy` is not W3's.

## Known gaps

- `v204-113-plain-ignored` survives until item 3 above lands.
- The Chromium check covers Harbor and Midnight at 1440 and 1024 (the RECORD panel as a column and as a drawer); focus does not
  depend on the theme, and below 760 the board is for reviewing only.
- The five receipts are CONTROLs on today's board: they cannot fail until the invariant they assert gives way.
