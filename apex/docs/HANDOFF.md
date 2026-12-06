# APEX handoff — 6 Dec 2026 (after CONTRACT §82; ready for go-live)

Read `apex/CLAUDE.md` (the binding rules), the README's **For maintainers** and `apex/docs/CONTRACT.md` (every decision,
§1–§82, each with Brad's words) first. This file says where APEX stands and what is next. It holds no real data.

## Where things stand

- **APEX's last change is PR #104, merged 5 Dec 2026 as `f45d51a`** (CONTRACT §81 and §82). `SP.VERSION` is
  `2026-12-05.4`. main is now `956b197`: the commits after `f45d51a` are ORBIT's (PR #87) and touch nothing under `apex/`
  or `.github/`.
- **Nothing is in flight.** There is no open APEX pull request but this handoff, no workflow and no sweep. This session's
  branch, `ccr-fcf8998d-in8olt`, is main plus this file. A new session starts its own branch from main.
- **Ready to go live once Brad's own tests at work pass** (below). The last three pull requests:
  - #102 (§79): the readiness review's fixes;
  - #103 (§80): Help's list of sections;
  - #104 (§81, §82): the names back in the view-only copy, three small fixes, *Updating the plan, step by step* at the top
    of the keeper's Help, the tests on GitHub, and the design rule.

## Validation at `f45d51a`

- `node apex/build.mjs --check` and `npm run check` pass.
- `node apex/test/run-all.mjs`: 76 of 76 test files pass, here and in the **APEX tests** workflow on GitHub. The workflow
  runs on every pull request that touches `apex/`.
- `test/design.test.mjs` (§82) measures 131 states and finds nothing. On the page before §82 it fails with 1,841 findings.
  Each of 16 planted mistakes fails its own rule.
- **The real-data check (5 Dec).** Brad OK'd it; it ran in scratch only and reported counts only. The merged build, on the
  real CCaR pull and BAE report:
  - **Figures.** The tool's model equals the independent oracle (`test/fixture/oracle.py`) on every compared field: 879
    checks without the report and 1,010 with it. Seven settings were compared: today's defaults; Data through Apr-2026
    with First FY 2024 and O&M FY2025 kept; USAF off; and mandatory only.
  - **Screens.** The design check, with the real files loaded: 131 states, no findings.
  - **In Chromium, as a keeper uses it: 34 of 34 checks pass.**
    - The import takes 1.4 s. The 21 views and Help draw with no script error.
    - Export Excel (21 sheets) reads back in openpyxl and opens in LibreOffice. Its TOTAL equals the oracle's to the cent.
    - Save all pictures gives 39 pictures. Both sets of Spend Plan PDFs (11 files and 147 pages each) all read.
    - The view-only copy (2.5 MB) opens with every view, the same totals, and the name columns on the same rows.
    - Holds on all four appropriations survive Save and reopen, and Release clears them.
    - The saved file (5 MB) reopens as Saved, its Summary the same cell for cell.
  - **Not covered.** No real UFR tracker was at hand, so Unfunded and Rack & Stack were checked with invented lines over
    the real pulls.
  - **The real files are gone.** They lived only in that session's scratch. A new real-data check needs Brad to supply them
    again. They never go into the repository, a commit message or a pull request, and a subagent never opens them.

## Waiting on Brad (go-live)

1. **His own tests at work**, which a container cannot run:
   - open it in Edge, the way the team will (below);
   - Save to the share, close and reopen;
   - keep one keeper at a time (two people saving at once is untested);
   - publish a view-only copy and open it as a reader would;
   - print one Spend Plan PDF.
2. **The three things a new keeper needs from him**, as the README's **Handing it on** says: where the plan's APEX file
   lives, how to export the CCaR pulls, and where readers get the view-only copy.
3. **The Sustainment Dashboard's APEX link.** Point it at the live file (`bradludington-ui/sustainment-dashboard`). The link
   takes a web address or a network path.
4. **The export of the first FY2027 pull (October).** Keep it: a year in review needs a start-of-year copy (below).

**Where to keep the file (Brad asked, 5 Dec).** SharePoint Online and Teams never run an HTML file's scripts: a click gives a
preview or a download.
- Making SharePoint run the page needs custom script. That setting is admin-only, and Microsoft turns it back off after 24
  hours. Save could not write back to SharePoint anyway.
- So keep it on the shared network drive, as the README says. Or sync the Teams folder to File Explorer through OneDrive
  (**Files › Open in SharePoint › Sync**, or **Add shortcut to My files**) and open it in Edge from there.
- Not on a public site: the keeper's file holds CUI.
- An internal web server would need IT approval and an accredited server, and Save would still write to a file.

## Offered, waiting for Brad's word

- **The README and Help on opening APEX from Teams.**
  - Now the README's **Opening it** says only *put `apex.html` on the shared drive*. The offer is to add the OneDrive-sync
    steps, and to say never to open APEX in Teams' preview. Offered 5 Dec, not yet answered.
  - Five tests read the README: `export-review2`, `obbba`, `obbba-om`, `obbba-review6` and `screens-bae`. Search them for
    any wording a change touches.
- **A year in review.** Brad, 5 Dec: *"I don't need it now, but how would we go about doing a year in review?"*
  - **The approach given.** A view, an Excel sheet and slide pictures, built from APEX's existing calculations. They set a
    finished FY's start-of-year plan against its end, by appropriation, PMO and requirement:
    - planned against awarded and obligated;
    - award dates that slipped;
    - the obligation pace against the OSD goals;
    - how the unfunded lines came out.
  - **What APEX keeps today.** Each import's Approved and Obligated per appropriation and FY, with its date
    (`state.history`). **Import from last version** carries the history into an empty new copy. But APEX keeps only the
    current pull and one earlier pull per appropriation.
  - **So a start-of-year copy must exist.** Either it is kept outside APEX (point 4 above), or APEX keeps a small summary of
    each month's pull. That choice is Brad's.

## How to work on APEX

- **The rules are in `apex/CLAUDE.md`:**
  - §82's one look for each kind of control;
  - photograph a changed screen before and after, and show Brad (`DESIGN_SHOTS=<dir> node apex/test/design.test.mjs` takes
    every state);
  - made-up data only;
  - raise `SP.VERSION`;
  - a CONTRACT section with Brad's words;
  - `npm run check`;
  - merge only on Brad's word.
- **Build** with `node apex/build.mjs`. Commit `src/` and `apex.html` together: `--check` fails when they differ.
- **Test** with `node apex/test/run-all.mjs` (76 files, about 18 minutes here). One file: `node apex/test/<name>.test.mjs`.
  - The tests boot from `src/`, so never edit it during a run.
  - They need Chromium through `tools/chrome.mjs` (never `playwright install`).
  - They need Python 3 with openpyxl 3.1.5, Pillow 12.3.0 and pypdf 6.17.0.
  - They need LibreOffice with its Python bridge (`python3-uno`), and poppler-utils.
  - `.github/workflows/apex-tests.yml` installs exactly these.
- **Ship a change as a draft pull request.** Its body has *What changed*, with Brad's words, and *Tests*: what fails before
  the change and passes after it, and the planted mistakes each caught. Brad's word merges it, as a merge commit
  (#102–#104).
- **Repeat the real-data check with three scratch scripts.** They are not committed, because they point at the real files.
  Report counts only.
  1. Run `test/fixture/oracle.py --files <pull.xlsx> <bae.xlsx> --asof … --first … --out …`. Compare its output with
     `SP.buildModel` through the `compare()` helpers of `engine.test.mjs` and `engine-bae.test.mjs`.
  2. Run `design.test.mjs` with its seed's `setInputFiles` pointed at the real files.
  3. Drive the page in Chromium, using `e2e.test.mjs`'s stand-in for the file windows:
     - import, then open every view;
     - Export Excel, read back with `test/export-read.py`, then opened in LibreOffice;
     - the pictures zip and the PDF zips, read with pypdf;
     - the view-only copy;
     - hold, Save, reopen and Release.

## Known risks

- **Untested anywhere:**
  - Edge itself (the tests run Chromium);
  - saving to a real network share or a OneDrive-synced folder;
  - two people saving at once;
  - opening from Teams or SharePoint;
  - screen readers (NVDA, JAWS).
- **APEX keeps only the current and one earlier pull per appropriation** (see the year in review).
