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
