# v2.25 review — item 157, the change bridge: four faults (RV157)

Fixer RV157, in worktree `.claude/worktrees/agent-a4dbeb7747b647551`, branch `worktree-agent-a4dbeb7747b647551`, fast-forwarded
from 956b1973 to the v2.25 branch's head 9126e3c3 (`ccr-d04818fa-1edv6r`) before any change. Not pushed. Certify (`cert*`) not
touched; `BUILD`, `CLAUDE.md`, `SHIPPED.md` and `NEXT-VERSION.md` not touched.

## F1 — a side that keeps only a projection

- **Fault.** With A or B a projection only (a PMO copy's reference, a migrated baseline) step 4 cannot be told, and a requirement whose
  funding was set differently went under the next step that fits saying *no change of its own*, naming no one, though the journal
  named who changed it (P Diaz's cut to A2's split, in a PMO copy).
- **Fix** (`cycBridgeOf`, `CBR_UNTOLD`). `untold = !canSet && step!==3`: such a row says *funding as set cannot be told* (a lanes row
  in place of *no change of its own*) and takes who and when from the journal's newest line naming it, or *not recorded*. On a full
  lock nothing changes: W1's move alone (*not recorded*) and lanes alone (*—*) stand.
- **Decision.** OTHER rows (band, office or star alone) are marked too: on a full lock such a row could have been step 4. Step 3 is
  not: it is decided before funding is asked, so its step stands either way.
- **Checks:** *F1 projection*, *F1 PMO copy* (a real copy, `pmoCopyHtml`). **Mutations:** `v225-rv157-untold-never`, `-untold-value`,
  `-untold-lanes-said`, `-untold-unsaid`, `-untold-lanes-unnamed`, `-untold-move-unnamed`; W1's `v225-w1-move-named` and
  `v225-w1-lanes-named` retargeted (their lines now ask `!untold` first).

## F2 — a journal line joined across a lock

- **Fix** (`jrnlAdd`, `jrnlLockIn`). A line joins the next edit only when no cycle's time lies in [the line's time, the edit's time).
- **Decision: the lock's time is read from `CYCDB`, not from a forced journal line.** It is the narrowest change (one condition), it
  is the very time the bridge's window reads (`jrnlWhoBy`'s lo and hi are lock times), it holds after a reload because `CYCDB` is
  saved with the board, and it adds no line to the journal, the deltas or undo. A lock deleted later stops splitting joins, which is
  right: nothing reads against it. Nothing else about joining changes: an edit five seconds on with no lock between still joins
  (a CONTROL).
- **Checks:** *F2 same page*, *F2 reopened* (the board reopened through `boot({ls})` between the lock and the next edit).
  **Mutations:** `v225-rv157-join-across-lock`, `-join-lock-window`.

## F3 — the Removed list read a line at a time

- **Fix** (`jrnlWhoBy`, the one reading `cbrWho` and `cycWho` share). One save's Removed-list lines (one time, one editor) are read
  together: an id in the before-values and not the after-values was taken off (named for its return), the reverse put on (named for
  its removal), on both sides only moved place (names nobody).
- **Found while building it, and fixed (a departure: reading only).** `jrnlAdd` joins a line to the one before it when the same
  editor writes the same place inside `JRNL_JOIN`, and a place on this list is the same place for two saves. Kim removes A5; Lee
  restores A3 and, twenty seconds later, removes A2: his `['removed',1]` lines join into A5 → A2 at his second time, and read a save
  at a time the bridge named Lee for A5 (the as-built reader happened to name Kim there, and named no one for A3 and A2). So one
  editor's adjacent Removed-list saves inside that minute are read as one, place by place (each place's first before-value and last
  after-value), named at the later time, as the joined line is. Joining is unchanged. An id changed in the first of two such saves is
  dated at the second (under a minute later, same editor).
- **Checks:** *F3 bridge*, *F3 deltas*, *F3 quick saves* (a CONTROL that the join happens where it should and nowhere else, then
  `jrnlWhoBy`'s who and exact time, then the bridge and the deltas). **Mutations:** `v225-rv157-who-return-unread`, `-who-by-line`,
  `-who-shift-on`, `-who-join-split`, `-who-join-union`, `-who-join-editor`, `-who-join-minute`; W1's `v225-w1-who-removed-unread`
  retargeted (its loop now reads the composed places).

## F4 — a lock's projection read with cents

- **Fix** (`cycProjWhole`). Each figure of a lock's projection that carries cents -- the pots, each requirement's ask, allocation,
  d, m and funded, each office's ask, allocation and funded -- is rounded to the dollar (`D$`) in a copy; a projection with no cents
  comes back as the stored object. The stored lock is never written (checked against `blGet` and browser storage).
- **Decision (a departure): both doors.** The task named one reader; there are two. `fydpData` (the comparison, the bridge and its
  sheet, the comparison workbook, the five-year spend plan's panel and workbook for a lock, another appropriation's answer, and so
  Certify's reads of these) and `cycProj` (Changes since the reference cycle -- rows, totals and their check -- and the list of
  cycles held). Against the F4 fixture *Changes since PB27* printed *Funded $1,301 → $1,300 −$1* beside no changed row and *✗ the
  rows account for the totals*; healed there too.
- **What else it changes:** only locks whose projection carries cents (a one-year baseline from before whole dollars, migrated on
  opening, or a lock taken before whole dollars): their figures read whole everywhere above. UPL is not touched (whole since v2.12).
  The deltas' 0.5 thresholds are unchanged.
- **Checks:** *F4 read* (three), *F4 comparison*, *F4 bridge*, *F4 panel*, *F4 deltas*. **Mutations:** `v225-rv157-cents-unread`,
  `-cents-deltas-unread`, `-cents-written`, `-cents-reqs-kept`, `-cents-pmo-kept`, `-cents-pots-kept`, `-cents-always-copied`.

## The checks

One block in `tools/export-audit/audit-board.mjs`, slot `// ==== v2.25 review: the change bridge ====` after W1's: *v2.25 review —
the change bridge: a projection-only side says …*. Every expectation is worked from the fixture. On 9126e3c3 (as built; slimmed to
this block): exit 1, **15 FAILING CHECK(S)** -- every check but the CONTROLs and the two F4 guards (the stored lock unwritten, a whole
lock read as stored), which pass before the fix by design; no harness throw. On this tree: ALL CHECKS PASSED.

## The mutations

25 in `tools/export-audit/mutate.mjs` (22 new in the slot after W1's, 3 W1 retargets), text only: `mcount` 3674 entries, each target
once. Proved with `env JOBS=1 HEAP=8192 recovery/v223/bin/heavy.sh python3 -I -B recovery/v208/bin/prove.py
recovery/v225/proofs-RV157.json recovery/v225/proved-RV157.jsonl`: **25 of 25 CAUGHT, each by a failed check, threw 0** (exit 0).

The run before the last showed `v225-rv157-who-join-editor` SURVIVED: the group of the line before was looked up under *this* line's
editor, so the editor test it removed could not bite. The line before's group is now looked up under its own editor (`pk`), equal to
the old key wherever the editor test passes, and that run's 24 catches were thrown away and all 25 proved again on the final board.

## Runs (each through `recovery/v223/bin/heavy.sh`)

All on the final tree:

- `npm run check`: exit 0, all checks passed.
- `HEAP=8192 … node tools/export-audit/audit-board.mjs` (whole): exit 0, ALL CHECKS PASSED.
- `HEAP=8192 … node tools/export-audit/audit-import.mjs` (whole): exit 0, ALL CHECKS PASSED.
- `HEAP=8192 … node tools/export-audit/audit-recon.mjs` (whole; W1's bridge block and the deltas live there): exit 0, ALL CHECKS PASSED.
- `HEAP=8192 … node tools/export-audit/audit-other.mjs` (whole; W1's panel block reads a projection side): exit 0, ALL CHECKS PASSED.
- `npm run bridge`: exit 0, ALL CHECKS PASSED (42 ok).
- `npm run coverage:money`, `npm run defects`, `npm run money-map`: exit 0 (run directly; they read text).

Earlier whole runs of audit-import and audit-board were stopped by pid (exit 143) when the board changed under them, and run again.

## Not done, for the lead

- `math-defects.json`: F4 is a whole-dollar defect a person saw (the bridge's ✗, the deltas' ✗); CLAUDE.md §10 asks for a register
  entry. Not added: outside this task's list.
- The guide (`#helpDoc`) says *a move alone says not recorded*: still so on a full lock; the projection case is in the panel's step-4
  note. Not edited (the guide is at its size budget).
- Rulebook lines (CLAUDE.md, not edited): §3, on a projection side a row that might be step 4 says *funding as set cannot be told* and
  names the journal's line; §7, no journal line joins across a lock (`jrnlLockIn`, read from `CYCDB`); `jrnlWhoBy` reads the Removed
  list a save at a time, one editor's saves inside the journal's minute as one, and a line names a requirement "or puts it on *or
  takes it off* the Removed list"; §3/§7, a lock's projection is read in whole dollars at `fydpData` and `cycProj` (`cycProjWhole`).
- `cycSgn(0)` prints *−$0* (Changes since a cycle's closing line, and the bridge's): as it was.
- `recovery/v225/proofs-FINAL.json` does not carry RV157's ids.
