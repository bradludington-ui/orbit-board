# v2.25 W2 — item 168: Certify this board

Branch `v225-w2`, on the slot commit 1811d0df. Brad said go on v2.25 on 6 Dec 2026.

## What was built

- **Reports & exports › Working Documents › Certify This Board** (the section's first item, tagged VIEW; its only home). It opens
  the box *Certify this board* (`#certPanel`), which runs the checks on the board on screen and shows the certificate: the board's
  title, *ORBIT board certificate*, the file, the build, when and by whom it was run, the appropriation, the years checked, each
  check with ✓ Holds or ✗ Fails and its detail, and one line: *Every check holds* or *N checks fail*. Other appropriations this
  browser holds are named as not checked here (each is certified on its own board).
- **Six checks**, each naming the year, requirement, service and figure when it fails:
  1. *The file reopens with every value*: the bytes 💾 Save would write (`savedHtmlOf`) are opened in a sealed frame and every
     value of the plan, in every year, and the six lists the file carries beside it, come back as they are on screen.
  2. *Every requirement's lanes add to its value, per service, in every year held*: discretionary + mandatory + beyond + trim =
     requirement, and discretionary + mandatory + lane short = the allocation the lanes drew on.
  3. *No lane is drawn past its budget*: per year, service and lane, against `baOf`.
  4. *Every export's totals add to their rows*: the Excel workbook's Funding Streams, Decision Bands, PMO Matrix and Unfunded
     Requirements close their TOTAL rows, every per-service breakout adds back to its figure, and the Priority Drill, the Spend
     Plan Source, the Two Spend Plans, the five-year spend plan and (with a locked cycle) the cycle comparison build.
  5. *The workbook's totals agree with the board*: funded, each lane, TOTAL unfunded, unfunded vs discretionary, beyond both
     lanes, Mission Critical and its shortage, and the budget authority, against `tierTotals`, to the dollar.
  6. *Running the checks changed nothing*: the plan in every year, the requirements, the journal, browser storage (every write
     counted), the unsaved mark, the save state, the pen, the lists and the file, before and after; nothing downloaded.
- **Print or save as PDF** prints the certificate alone (with the CUI marking). **Download the certificate** writes a one-sheet
  workbook through `expName`, `expTitle` and `xlsxHouse`. **Run again** runs it again.
- **One implementation**: `certifyRun()` returns `{ok, at, build, file, by, ap, copy, fy, years, others, refused, checks}`; the
  box, the workbook and `tools/verify-file.mjs` all draw what it returns.
- **A locked cycle on screen refuses** (the view's line: certify the working board), for the box and for the download. **A PMO
  copy certifies itself**; its certificate and file carry the copy's mark.
- **`npm run verify:file`** opens each slot and calls `certifyRun()` through `ev`, prints its checks as the CERTIFICATE section and
  fails when it fails. What only the command line does is labelled its own: a fresh boot with no script error, the saved state
  adopted, a second save-and-reopen trip, the trace harvest, `--with`'s MOVED. Where the board's checks run, the command line's
  older copies of the same rules do not run beside them; a file from before v2.25 is judged by those older copies as before.
- The guide gains one paragraph (section *Certify this board*). The guide is 60,760 characters (`helpDoc`'s markup; 59,960 in
  v2.24), under the 72,000 the import suite holds: nothing trimmed, budget not raised.

## Decided in the build

- **The reopen check uses the sealed frame**, the way the five-year plan opens another appropriation (`fydpFrame`,
  `sandbox="allow-scripts"`, handed the bytes through `fydpFrameHtml`, nothing of this page's storage). It works in both places:
  the harness's frame answers at once (so `certifyRun()` returns the certificate in jsdom), Chromium's when its board has opened
  (a promise). The other choice, the opening's own reader of `pubState`, would not have run the file's own opening.
- **Who ran it is `whoIs()`**, the name kept on this computer, not `whoAmI()`, which asks for a name when none is set: running a
  check never asks a question. With no name the certificate says *an editor not named on this computer*.
- **Other years are read from copies.** `aceWithYear` applies a year in place, and applying a year normalises it (a year saved
  before the absorber floor gains `absorbFloor: 0`); the copy is read and dropped. The view choices the exports set (the
  five-year plan's source, the comparison's A and B) are put back.
- **The five-year spend plan is built as a PMO copy builds it**: no frame is opened for the other appropriations, which are
  certified on their own boards.
- **A band's roll-up row is not a band.** Decision Bands prints "0 total" for a band with sub-bands; the TOTAL check skips any
  row whose first cell says *total*, so the band is not counted twice.
- **Findings**: up to 200 kept per check (all listed in the downloaded certificate), the first 50 shown in the box.
- **The box runs the checks every time it opens**; a certificate kept from an earlier run could describe a board that has since
  changed.
- **The file name's date is the UTC date**, as every ORBIT export names its file (see Questions).
- **Printing keeps the board's own CUI lines.** The print shows the certificate and the CUI lines and hides everything else; the
  line at the foot stays as the board prints it (pinned to the foot of the page), and the certificate's end is padded clear of
  it. On screen both lines reach back over the left menu by a negative margin; printed alone there is no menu, so that margin
  is taken off (the PDF the browser check saved showed the top line half a menu off-centre, its left end off the page). The
  browser check now holds each line inside the page and centred, and fails on a board without that rule.

## Questions for Brad

1. The contract says the certificate names who ran it by `whoAmI()`. I used the name already kept on the computer, so running
   the check never pops up a question. All right?
2. Every ORBIT export, the certificate included, puts the UTC date in its file name, so a certificate made after 7 pm Eastern is
   named for the next day. Keep that rule, or queue an item to name every export by the local date?

## Checks

New, in `tools/export-audit/audit-board.mjs`'s W2 slot (each fails on the slot commit, `certifyRun is not defined`, except those
marked CONTROL):

- **v2.25 W2 — a healthy board certifies, and each check fails alone, by name**: the six checks hold on the fixture (verify-file's
  self-test board with a sub-band and a locked cycle; requirements $34,258,334, budget authority $23,300,000, all drawn); the
  certificate names the build, appropriation and years; every sum counted (5 × 6 × 2); the exports built, the comparison among
  them; the agreement figures are the fixture's. Then one fault at a time, each failing only its own check with the finding's
  exact words: a save that drops D's note (reopen); a requirement of −$5 and a lane short a dollar too much (lanes); a dollar past
  USAF's budget (budget); a TOTAL row a dollar off and a service a dollar off its breakout (exports); TOTAL unfunded a dollar off,
  on all three sheets that print it (agree); an export that saves (still). Decision Bands' roll-up row is there (CONTROL) and not
  counted twice.
- **v2.25 W2 — changes nothing, and its box shows, prints and downloads the certificate**: the run writes nothing and changes
  nothing (its own snapshot, its own count of storage writes and downloads); the box draws the certificate, names Full Fund as not
  checked here, offers its three buttons; print runs with only the certificate showing and puts the page back on afterprint; the
  download is one sheet in the house style, title and file name through the choke points; a prime with a CLIN (the two reads
  that write) still changes nothing.
- **v2.25 W2 — reads every year held, refuses in a locked view, and a PMO copy certifies itself**: FY28 read from a copy (an old
  year without the absorber floor stays without it); faults planted only in FY28 are named under FY28; the view refuses, box and
  download; the copy certifies every year it carries, with its mark on screen and in the file.
- **`tools/verify-file.mjs --selftest`**: the clean board holds with the board's own six checks among what held; a planted loss is
  still noticed; and the button and the command line agree on a planted fault (the board's TOTAL unfunded a dollar off): both
  fail, the same checks, the same words, the same first finding.
- **`tools/certify.mjs`** (browser, new): at 1440 and 1024, Harbor and Midnight: reached from the left menu (first in Working
  Documents, tagged VIEW, one home); run in the real sealed frame (`certifyRun()` answered with a promise, once); six checks hold
  and the certificate names file, build, editor, appropriation and both years; nothing changed (its own snapshot); print shows
  the certificate and the CUI marking only (each line inside the page and centred), in black, no requirement of the board's,
  and afterprint puts the page back; the
  download is one workbook, its sheet read with a real XML parser; the box fits, no sideways scroll, buttons at least 24 by 24,
  Esc closes it; at 1440 Harbor, a save that drops a value fails the reopen check in the real frame, alone, by name; and the
  board as it ships certifies and prints with both CUI lines, the one at the top first and the one at the foot inside the page.
  Photographs in `recovery/v225/shots-W2/`, with the printed certificate as Chromium saves it as a PDF (the populated board,
  and the board as it ships).

Existing checks changed on purpose (each with its `// v2.25 W2:` comment): audit-board's v1.96 menu block (Reports & exports
holds 10 items; Working Documents opens with `toggleCert`; the report list starts *Certify This Board [VIEW]*); audit-other's
v2.04 house-style block (the certificate's workbook is read back like every report: dressed, every value as written plain,
XML another program reads, landscape with the footer; and the report count is 11, nine dressed and the two that are not);
`tools/left-menu.mjs` (`toggleCert: 1`, 55 calls); `tools/money-coverage.mjs` (`exportCert` registered as no-money: it writes
what `certifyRun()` returned); `tools/money-map.json`/`.md` (regenerated).

**Run whole on the final tree** (6 Dec 2026, about 7:20–8:55 am Eastern), each through `heavy.sh`:

- `npm run check`: all checks passed.
- audit-board (HEAP 8192): ALL CHECKS PASSED. Before its v1.96 menu block was changed, the same whole run failed those three
  checks and nothing else.
- audit-other: ALL CHECKS PASSED. Before its v2.04 block was changed, it failed the report count (11, want 10) and nothing else.
- audit-import (HEAP 8192, the guide's size held with it): ALL CHECKS PASSED. audit-ui: ALL CHECKS PASSED.
- `verify-file.mjs --selftest`: VERIFIER SELF-TEST PASSED.
- `tools/certify.mjs`: ALL CHECKS PASSED, 119 checks (with the note on the CUI line a saved board lacks). On a copy of the board
  without the new print rule it fails exactly the five checks of the CUI lines' place.
- Browser checks the contract names: controls, leftmenu, dialogs, dropdowns, keys, menus, panels (certPanel opens, shows no
  escaped entity, clips nothing, every control reached), pointer, colours, standards (conformance holds, 0 findings, nothing
  new): each exit 0.
- coverage:money (19 of 19 surfaces), money-map (252 cells, none open, report current), defects (15 of 15 guarded), deadcode
  (nothing unreachable, no CSS rule matching nothing): each holds.
- On a hostile board, every box opened, the certificate's among them: `npm run hostile` (40 boxes, 13 menus; nothing a file can
  carry runs when the board draws it), audit-hostile and audit-inject: ALL CHECKS PASSED.
- `mcount`: 3,625 of 3,625 targets match once.
- Not run here: audit (the export suite), audit-recon, audit-legacy and boot-same. The exports' own code is unchanged: the
  capture seam swaps the workbook writer, the message line and the browser's questions only while the checks run, and puts them
  back. The lead runs every suite whole on the merged tree.

## Mutations

23 new, `v225-w2-*`, in `mutate.mjs`'s W2 slot, aimed inside `certifyRun` and its parts: each check made blind (reopen, the two
lane identities, budget, TOTAL rows, breakouts, agreement, changed-nothing, uncounted writes), a failure that names nothing, a
finding with no requirement, a run that saves, the what-if store and CLIN entries left behind, a roll-up row counted, other years
read in place or not at all, others not named, the view not refused, the box opening over the view, print showing everything,
the file and title unmarked. Proofs: `recovery/v225/proofs-W2.json`; results `recovery/v225/proved-W2.jsonl`: **23 of 23
CAUGHT**, none by a throw. One was aimed again on this branch, before any merge: `v225-w2-whatif-kept` first replaced the
`if` with `if(false)`, which takes the `else` and sets the store to `undefined`, a key JSON never writes, so nothing was left and
it survived; it now leaves the store (`void St.whatif`) and is caught by two checks. After the last changes to the board (the
reopen check's wording and the print rule for the CUI lines) every one of the 3,625 targets in `mutate.mjs` still matches
exactly once (`mcount`). The print rule has no mutation in `mutate.mjs`: the sweep runs the jsdom suites, which have no layout,
so its proof is the browser check failing on a copy of the board without it (above).

**The scratch `muts.json` W1 overwrote (the lead's question).** None of these proofs read it. Both prover runs this branch made
(the whole list, then `v225-w2-whatif-kept` again) were given `recovery/v225/proofs-W2.json` from this worktree, and each mutant
was built by `mkmut.py` from this worktree's `mutate.mjs`; no command of this branch wrote or read `scratchpad/muts.json`. The
list itself came from `scratchpad/mkproofs.py`, which writes to the path it is given: it wrote `proofs-W2.json`, committed at
6:49 am Eastern (00b669e6). Checked again at 8:50 am Eastern: run again, `mkproofs.py` gives a list byte for byte the same as the
committed one; `mutate.mjs`'s W2 slot, `proofs-W2.json` and `proved-W2.jsonl` hold the same 23 ids; each of the 23 find strings
matches the board exactly once; all 23 are CAUGHT, none by a throw. Nothing needed proving again. The `muts.json` now in the
scratchpad (written 6:51 am Eastern) is byte for byte this branch's `proofs-W2.json`, W2's 23 ids: any run of W1's that read
that file after 6:51 am read W2's list, not its own. That is W1's to check.

## Live faults found

1. **A board saved by 💾 Save loses the CUI line at the foot of the page** (not fixed; not mine; the most serious of the four).
   The page keeps its own source as `SRC0`, read while the main script runs; the line at the foot (`<div class="cui
   cui-bottom">`, v2.21 item 152) sits after that script, so it has not been read yet and is not in `SRC0`. Every board file
   the page writes from `SRC0` (`savedHtmlOf`, which writes them all: Save, the PMO copy, the work kept aside, the board as it
   was before a full import) has the top line only, and so does every board opened from one.
   Seen in jsdom (`buildSavedHtml()` ends `uiBoot();</script></body></html>`) and in Chromium (a saved board has no
   `.cui-bottom`). The suite's check of the two lines (audit-board, v2.21) reads the board as it ships, never a saved one. The fix
   is the lead's. The plainest: move that one line (line 40321 here) above the main `<script>`, beside the top line. Once the
   board has opened it is pinned to the window's foot (`html.ui-on .cui-bottom{position:fixed}`), on screen and in print, so where
   it sits in the page does not move it; before the board opens it is `sticky` and would show near the top for that moment, which
   is worth a look. Then add a check that a saved and reopened board still carries both lines. `tools/certify.mjs` prints the
   board as it ships with both lines (G) and says when a saved board is missing one.
2. **verify:file failed every board with a sub-band** (mine, fixed): its TOTAL check counted Decision Bands' roll-up row ("0
   total") as a band, so ALL BANDS never added up. The board's check and the command line now skip that row.
3. **Downloading the Excel workbook writes into the plan** (not fixed; not mine): its month sheets read a prime's CLINs through
   `clinList`, which makes empty CLIN entries (`clinMeta`, `clinNew`, `clinRm`) and leaves them, so the next save writes them.
   CLAUDE.md §4: a read never writes (`clinReadOnly`). Certify puts them back; the export from the menu still writes.
4. **Two Spend Plans writes into the plan** (not fixed; not mine): on an O&M board with a prime it reads the what-if dials through
   `wiCfg`, which makes an empty what-if store (`S.whatif={a:{}, b:{}}`). Certify puts it back; the export still writes.

## For the integration

- **npm script** (package.json is the lead's): `"certify": "node tools/certify.mjs"`. It takes `--shots DIR` and `--board FILE`.
  Add it to CLAUDE.md §10's list of browser checks to run after a change that moves a menu, a box, a save path or an export.
- **CLAUDE.md, proposed rule text, §3 Exports and workbooks** (new bullet):
  > **Certify this board is one implementation**, `certifyRun()` (Reports & exports › Working Documents › Certify This Board): the
  > box, its one-sheet workbook and `verify:file` draw what it returns; the command line may check more than the button, never
  > less, never differently. It reads and never writes: other years from copies, CLIN readers under `clinReadOnly`, workbooks
  > through `xlsxCapture` (built in memory, never downloaded), the file reopened in a sealed frame; its sixth check proves nothing
  > changed. A check that cannot run fails by name. A new export with totals joins its exports check.
- **CLAUDE.md §8, the left-menu map**: Reports & exports' sections read "Working Documents (Certify This Board first), Spend Plan &
  Cash, Five Years & PPBE; CCaR Files".
- **CLAUDE.md §10's table**: `npm run verify:file -- <board.html>`: "certify a real board, read where it lies; prints the board's
  own certificate (`certifyRun`) and fails with it".
- **Live fault 1, the CUI line a saved board loses**, is the lead's to fix (above). Once a saved board carries the line,
  `tools/certify.mjs`'s note goes quiet by itself and its print check holds both lines on the saved board: nothing in the
  check needs changing.
- **Queue for whoever owns the exports** (NEXT-VERSION.md): live faults 3 and 4, reads that write.
- After the merge: count every target with `mcount` (3625 of 3625 matched on this branch) and re-prove the W2 mutations on the
  merged board; W4's `buildXlsx` changes are read by the certificate's download and by checks 4 and 5.

## Known gaps

- The certificate checks the appropriation on screen; the others are named, not checked (each certifies on its own board).
- The download names the file by the UTC date, like every export (Question 2).
- Only the box's button prints the certificate alone. Ctrl+P while the box is open prints the page as it always has.
- A certificate that holds prints on one page (checked in the PDF Chromium saves). One with many findings runs to more pages, and
  the board's CUI line at the foot, which is printed at the foot of every page, can cover a finding at a page's foot. The
  downloaded workbook lists every finding.
- Anything else that changes the board while the checks run (Live view bringing in a newer copy from the shared folder, say) is
  reported by the sixth check as a change: run it again.
- In headless Chromium on Linux a download's name with an em dash reads as "download"; the browser check reads the name where
  the board sets it, as `tools/fydp-frames.mjs` does.
