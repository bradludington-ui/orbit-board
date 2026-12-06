# ORBIT work assignments

Brad controls assignments and release scope. Read this file and AGENTS.md before starting. Share each assignment with both sessions: this file does not provide a live communication channel or locking mechanism. Update assignments only in an authorized interactive task; scheduled monitors never write here.

## Standing lanes

| Role | Default owner | Boundary |
|---|---|---|
| Release implementation and integration | Claude | Board edits only on Brad's go and approved release scope |
| Independent review | Codex | Read-only review of exact main and all relevant PR head SHAs |
| Assigned fixes or tests | Agent explicitly named by Brad | Exclusive editing window; outgoing editor must stop first |
| Release gate | One owner explicitly named by Brad | No duplicate long gates; retain pinned evidence |
| Windows and native export acceptance | Brad or designated human operator | Synthetic disposable files; record versions and tested SHA |
| Merge and publication | Brad-authorized operator | Review completion alone does not authorize either action |

## Current implementation assignment

- Task and approved scope: v2.25 -- items 157 (the change bridge; the leadership brief is dropped from v2.25), 168, 171, 172,
  173 and 174–177, on Brad's "Merge then go" of 6 Dec 2026, after PR #87 (the full sweep's results) merged. His answers of 6 Dec:
  "Yes for 1 and 2" (the two survivors marked equivalent with receipts, lines kept; 174–177 built now) and "Leave it as is" (the
  Spend Plan Source keeps ignoring the ◨ view). The decisions are `recovery/v225/contract.md`. v2.19–v2.24 shipped without an
  entry here; `SHIPPED.md` records them.
- Owner and outgoing owner's explicit stopped status: Claude (Claude Code session on ccr-d04818fa-1edv6r), the lead and only
  integrator, with four helpers it starts and stops: builders W1–W4, each in its own git worktree on its own branch from the slot
  commit, editing only its own slots and the functions the contract gives it (the method that shipped v2.22–v2.24,
  `recovery/v225/HANDOFF.md` §6). No other session edits.
- Allowed files and excluded scope: the board; `tools/export-audit/` suites and `mutate.mjs` (text only); `tools/verify-file.mjs`;
  the registers (money map, money coverage, trace, menu and left-menu maps); new browser checks under `tools/`; `package.json`
  scripts; `recovery/v225/`; `NEXT-VERSION.md`, `SHIPPED.md`, `CLAUDE.md`, this entry. Excluded: the leadership brief, every
  other open item. No sweep.
- Isolated branch and base commit SHA: ccr-d04818fa-1edv6r, from main 956b197 (PR #87 merged); the builders branch from the slot
  commit (the commit that adds this entry).
- Status: built and gated; the editing window is closed (the builders, reviewers and fixers stopped). Awaiting Brad's word to merge.
- Required bounded checks and designated gate owner: `npm run check` before every commit; mcount; each new check failing on the
  slot commit or on its own mutant; every v2.25 mutation proved together on the merged board (`recovery/v225/proved-FINAL.jsonl`);
  every suite whole; `validate:nightly` and the browser checks it does not reach. Gate owner Claude (the lead).
- Handoff commit SHA and changed files: the board and tools as gated, `e01aefec`; every later commit changes notes only (the proof
  results, `SHIPPED.md`, `CLAUDE.md`, this entry). Changed since main 956b197: the board; `tools/export-audit/` (audit-board, -other,
  -import, -recon, -inject, `mutate.mjs`); `tools/verify-file.mjs`; four new browser checks (`cmp-bridge`, `certify`, `alloc-lines`,
  `go-split-focus`); `keyboard-reach`, `left-menu`, `standards-check`; the registers (money coverage, money map, trace,
  `math-defects.json`); `package.json`; `recovery/v225/`; `NEXT-VERSION.md`, `SHIPPED.md`, `CLAUDE.md`, this entry.
- Commands, seeds, durations, exit statuses and results (6 Dec, on `e01aefec`): `env JOBS=2 HEAP=8192 heavy.sh python3 -I -B
  recovery/v208/bin/prove.py recovery/v225/proofs-FINAL.json …`: 253 of 253 CAUGHT by a failed check, exit 0 (about 50 min);
  `heavy.sh npm run validate:nightly`: exit 1 on layout's carried D ×8 alone, as on main, every other stage ok (suites 65.3 min,
  8 banners + legacy; fuzz seed 563115884); the 15 browser checks it does not reach, each exit 0 (`SHIPPED.md` names them); the two
  browser-only mutations by hand, each check exit 1 on its mutant and 0 on the board; `npm run check` 0; mcount 3,688, each once.
- Known risks, blocked checks and reviewer findings: the review's eight faults are fixed (`notes-RV157.md`, `notes-RV168.md`);
  five faults found outside the scope and W1's question wait for Brad's go (`NEXT-VERSION.md` item 178). No sweep was run.
- Brad's integration/merge/publication authorization, if given: not given for v2.25. It merges on Brad's word.

### The v2.18 assignment (merged, PR #76)

- Task and approved scope: v2.18 -- item 149.7–149.17 on Brad's "Go with recommendations" of 21 Nov 2026 and "ORBIT v2.18" of
  24 Nov (labels that print the wrong thing). v2.19 (149.18–149.53) and v2.20 (item 133) follow, each on Brad's word.
- Owner: Claude (Claude Code session on ccr-1b6a4ab3-wntonn), no helpers. Base: main 1d88e3c (v2.17 merged, PR #58).
- Allowed files: prioritization-board-grid.html, tools/export-audit/{audit-board,audit-import,mutate}.mjs, tools/row-controls.json,
  NEXT-VERSION.md, CLAUDE.md, recovery/v215/{proofs,proved}-v218.*, this entry.
- Status: merged on Brad's word of 24 Nov 2026 (PR #76), after the gate: every suite whole, every other stage held but layout's carried D x8.
- Results: NEXT-VERSION.md › Shipped › v2.18. Next: item 150 (the scope-down, v2.19) on Brad's go. 24 of 24 mutations CAUGHT; 3,843 targets, each once. No sweep.

### The v2.17 assignment (merged, PR #58)

- Task and approved scope: v2.17 -- item 149.1–149.6 on Brad's "Go with recommendations" of 21 Nov 2026 (the review of the
  Requirements page and the RECORD panel; data loss first). Built on v2.16 on the same branch, so PR #58 carries both. v2.18
  (149.7–149.17), v2.19 (149.18–149.53) and v2.20 (item 133) follow, each on Brad's word.
- Owner: Claude (Claude Code session on ccr-aef4e698-poiml3), no helpers.
- Allowed files: prioritization-board-grid.html, tools/export-audit/{audit-board,audit-import,audit-recon,mutate}.mjs,
  tools/{keyboard-reach,pointer-edit,editors-reachable}.mjs, tools/row-controls.json, NEXT-VERSION.md, CLAUDE.md,
  recovery/v215/{proofs,proved}-v217.*, this entry.
- Status: merged with v2.16 (PR #58).
- Results: NEXT-VERSION.md › Shipped › v2.17. 17 of 17 mutations CAUGHT; 3,821 targets, each once; every suite whole;
  validate:nightly holds but for layout's carried D x8 (fuzz seed 544117433). No sweep.

### The v2.16 assignment (built; awaiting merge with v2.17)

- Task and approved scope: v2.16 -- item 148 alone, on Brad's "Go" of 19 Nov 2026: the five-year spend plan joined the years by
  requirement number, so an added requirement's dollars printed under another requirement's name (his GEX/GATES and LM Option Year
  photos). Item 133 moves to v2.17. v2.15 shipped (PR #36, merged e3804cf, 9 Nov 2026).
- Owner and outgoing owner's explicit stopped status: Claude (Claude Code session on ccr-aef4e698-poiml3), no helpers. Claude stops
  edits at the handoff commit.
- Allowed files and excluded scope: prioritization-board-grid.html, tools/export-audit/audit-recon.mjs, tools/export-audit/mutate.mjs,
  NEXT-VERSION.md, CLAUDE.md, recovery/v215/{proofs,proved}-v216.*, this entry. Excluded: item 133 (v2.17), everything else open.
- Isolated branch and base commit SHA: ccr-aef4e698-poiml3, from main 3486997.
- Status: ready for review. Awaiting Brad's merge. Not merged.
- Required bounded checks and designated gate owner: npm run check; mcount; the new block failing on main and passing here; each new
  and retargeted mutation proved against its own check; every suite whole; validate:nightly on the final tree. Gate owner Claude.
  No sweep without Brad's named go.
- Handoff commit SHA and changed files: the commit that carries this entry (the PR names the head). The board (BUILD
  'v2.16 (19 Nov 2026)': cycProjOf, fydpProjAdded, fydpLineKeys, fydpSameIn, fydpBookApp, aiRequestText, the AI read-back);
  audit-recon's v2.16 block; mutate.mjs's v2.16 slot and v204-112-years-window retargeted; NEXT-VERSION.md, CLAUDE.md, this entry.
- Commands, seeds, durations, exit statuses and results: the new block on main 3486997 fails (Brad's case, a lock before v2.16, the
  workbook, the AI review) and passes here; 7 of 7 mutations CAUGHT (recovery/v215/proved-v216.jsonl); 3,806 targets, each once.
  **The gate:** every suite whole on the final tree (8 banners + the legacy line, boot-same); `npm run validate:nightly`: every stage holds but the browser stage, which fails on layout's carried D x8 alone, as on main (defect register 20 known, 55 mutations; coverage 27/27; money map 322 cells, 119 proven, 202 n/a, 1 open; fuzz seed 587323430; verify-file self-test held; suites 33.4 min). Its trace line read "? populated cells" (the stage's captured output came back empty, the stage ok); `npm run trace` on the same tree: 77 populated cells, every link holds.
- Known risks, blocked checks and reviewer findings: an added requirement entered separately in two years with no link prints as two
  lines (by design: "From another year" joins them). Locks taken before v2.16 join added requirements by the rolled-year rule only.
- Brad's integration/merge/publication authorization, if given: not given for v2.16. Each version merges on Brad's word.

The four recurring monitors retain read-only scope.

## Assignment template

- Task and approved scope:
- Owner and outgoing owner's explicit stopped status:
- Allowed files and excluded scope:
- Isolated branch and base commit SHA:
- Status: assigned / editing / ready for review / returned for fixes / accepted / closed
- Required bounded checks and designated gate owner:
- Handoff commit SHA and changed files:
- Commands, seeds, durations, exit statuses and results:
- Known risks, blocked checks and reviewer findings:
- Brad's integration/merge/publication authorization, if given:

## Message to paste into both sessions

> Read AGENTS.md, CLAUDE.md and WORK-ASSIGNMENTS.md. Work only on Brad's explicitly assigned scope in an isolated branch. One editing agent at a time, including tests. Do not assume another session has stopped. Hand off an exact commit SHA, changes, actual validation results and unresolved risks. If ownership is unclear, continue read-only work and ask Brad before edits. Recurring monitors remain read-only.
