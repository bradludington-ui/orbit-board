# APEX (in November 2026 first the SFCB Spend Plan dashboard, then SCOPE): the build contract

*The tool was renamed APEX on 12 Nov 2026 (§19), hours after it was renamed SCOPE (§18). Sections 1 to 18 are kept as written:
read APEX for "SFCB Spend Plan" and "SCOPE", `apex.html` for `sfcb-spend-plan.html` and `scope.html`, and `apex/` for
`spend-plan/` and `scope/`.*

*The tool was renamed SCOPE on 12 Nov 2026 (§18). Sections 1 to 17 are kept as written and say "SFCB Spend Plan" and
`sfcb-spend-plan.html`: read SCOPE and `scope.html`. The folder is `scope/` (it was `spend-plan/`).*

Brad asked on 9 Nov 2026 for the *SFCB FY26 Spend Plan Workbook v12* to become an active dashboard. He imports raw CCaR data,
and the dashboard produces all the same products. His answers, given that day:

- **A separate tool, not part of ORBIT.**
- **The data:** "The data in the four last tabs will be the exact type of data pulled in. The report looks just like that."
- **Years:** "FY25 is the first year."
- **The Excel export:** "Values are good enough."
- **OBBBA:** "Don't worry about OBBBA. I don't have any this year."
  - Replaced on 11 Nov 2026 (§15): *"Just leave FY25 OBBBA funding out. Although it's active technically, it's not a
    reporting year."*
- **Everything else:** he accepted the stated defaults.

This file is the one statement of what the tool does. Every builder works to it, and every check is written from it. Where it is
silent, ask the lead; do not invent a rule.

**No real data in the repository, ever.** The real workbook is outside the repo, at
`/tmp/claude-0/-home-user/b811ed9c-8dc4-55a9-9818-6ddf3724fb6e/scratchpad/wb/src/wb.xlsx`. Its analysis is in
`.../scratchpad/wb/FINDINGS.md`, and CSV copies of its raw tabs are in `.../scratchpad/wb/dump/raw_*.csv`.

- Read them to learn the shape and the look.
- **Never copy a real name, figure, CCaR number or plan event into a committed file.**
- Fixtures are synthetic and generated at test time into a temporary directory.

There are two exceptions. The default special-CCaR list (`PP 2000`, `JSF6654`, and `JSF6673` added at Brad's word on 16 Nov 2026) is configuration Brad kept on purpose. The seven
PMO names are the office names.

## 1. Where it lives and how it is built

```
scope/
  build.mjs            node scope/build.mjs  -> scope/sfcb-spend-plan.html (the one file Brad copies to the share)
                       --check fails if the committed file is not exactly what src builds
  src/shell.html       the page: CSP, the CUI banners, <script id="spState"> (null in the repo), /*@CSS@*/ and /*@JS@*/
  src/style.css
  src/10-util.js       §2 constants and helpers           (builder A1)
  src/20-xlsx-read.js  §3 the .xlsx and .csv readers      (builder A1)
  src/30-import.js     §3 import, typing, classification  (builder A1)
  src/40-engine.js     §4–§6 the model                    (builder B1)
  src/50-xlsx-write.js §7 the .xlsx writer and zip        (builder B2)
  src/60-export.js     §8 the Excel workbook              (builder C1)
  src/70-pictures.js   §10 slide pictures                 (builder C3)
  src/80-store.js      §11 state, save, open, prefs       (builder C3)
  src/90-ui.js         §9 the screens                     (builder C2)
  test/harness.mjs     loadTool({modules, state}) boots the tool from the SOURCES in jsdom
  test/run-all.mjs     runs every test/*.test.mjs
  docs/CONTRACT.md     this file
  README.md            for Brad: what it is and how to use it (written at integration)
```

**Modules.** The modules are plain scripts, concatenated in file-name order into one `<script>`, so they share one global scope.
`10-util.js` declares `const SP = (window.SP = window.SP || {})`. Each module:

- adds its public functions to `SP` (`SP.buildModel = buildModel;`);
- may also declare top-level helpers, which must not collide across modules: prefix private helpers with the module's short
  name (`imp_`, `eng_`, `xw_`, `ex_`, `pic_`, `st_`, `ui_`);
- reads only earlier modules **at load time**, and may call later ones only from inside functions;
- has no top-level code that touches the DOM, except `90-ui.js`'s boot. That keeps `loadTool({modules:['util','xlsx-read','import','engine']})`
  working with no UI.

**No dependencies, no network.** Nothing is loaded from anywhere, and the CSP in `shell.html` stays as it is. The program must
never contain a literal closing script tag: write `'<\/script'` (build.mjs refuses it). Use the browser's own
`DecompressionStream` and `CompressionStream` for zip data.

**Browser storage keys** are prefixed `sfcbsp.`. Never use ORBIT's `prio27*` or `spmt*`: the tool runs from `file://` beside
ORBIT and shares its storage. Browser storage holds preferences only, never data (§11).

## 2. Constants and helpers (`10-util.js`)

```js
SP.APS = [   // order everywhere a list of appropriations is printed, except PMO tabs (§8.6)
  {id:'om',  label:'O&M',            type:'om',   rawSheet:'O&M Raw Data'},
  {id:'ff',  label:'Full Fund',      type:'proc', rawSheet:'FF Raw Data'},
  {id:'sp',  label:'Initial Spares', type:'proc', rawSheet:'Spares Raw Data'},
  {id:'opn', label:'OPN',            type:'proc', rawSheet:'OPN Raw Data'} ];
SP.SERVICES = ['USAF','USAF ANG','USAF AFRC','USMC B (STOVL)','USMC C (USMC CV)','USN (USN CV)'];
SP.SVC_UNKNOWN = 'Service not identified';
SP.PMO_ORDER = ['Air Vehicle (AV)','Business Operations (BOP)','Combat Data Systems (CDS)','Maintenance Systems (MxS)',
                'Product Support Management (PSM)','Propulsion (PP)','Training Systems (TSS)'];
SP.RAW_HEADERS = ['FY','Month','CCaR No','Title','Budget','C/L','SB','Plan Event','Date','Amount','Alloc','Event Description',
  'OPR','PMT PID#','Contracting POC','Material Lead','PM/TPOC','Obligation Category','PMO','Sub-PMO','Category','Navy SI Code',
  'IPT','Spares WBS','Quantity','CLINs','AF EEIC','RCN','PSR','CSR','Contract Mod','Cost Element'];   // the 32, in this order
SP.REQUIRED = ['FY','CCaR No','Title','Budget','Plan Event','Date','Amount','Alloc','PMO'];
SP.SPECIAL_CCARS_DEFAULT = ['PP 2000','JSF6654','JSF6673'];
SP.MONTHS = ['Oct','Nov','Dec','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep'];
SP.CUI = 'CUI//REL TO US DoW';
SP.GOALS_DEFAULT = {   // [Prior, Oct..Sep]: 13 values each, exactly as v12 typed them
  om1: [0, .0833,.1667,.25,.3333,.4167,.5,.5833,.6667,.75,.8333,.9167,1],
  om2: [1, 1,1,1,1,1,1,1,1,1,1,1,1],                 // O&M in its second year or later (expired): fully obligated
  p1:  [0, .0667,.1333,.2,.2667,.3333,.4,.4667,.5333,.6,.6667,.7333,.8],
  p2:  [.8, .8083,.8167,.825,.8333,.8417,.85,.8583,.8667,.875,.8833,.8917,.9],
  p3:  [.9, .9083,.9167,.925,.9333,.9417,.95,.9583,.9667,.975,.9833,.9917,1],
  p4:  [1, 1,1,1,1,1,1,1,1,1,1,1,1] };              // procurement in its fourth year or later
```

Helpers, each on `SP`:

- **`esc(s)`** escapes `& < > " '` for HTML.
- **`normKey(s)`** returns `String(s??'')`, trimmed, with every run of whitespace (including non-breaking spaces) made one space,
  lower-cased. It is the grouping key for names (§4.4).
- **`parseAmount(v)`** returns `{cents, how}`. `cents` is a whole number, or `null` when the value cannot be read. `how` is one of:
  `'number'`, `'blank'`, `'text'` (a number written as text), `'dollar'` (has a `$`), `'paren'` (written `(1,234.56)`, read as
  negative), `'dash'` (Excel's accounting zero, below), `'bad'`, or `'subcent'` (a number with more than two decimals: it is
  rounded half away from zero, and the rounding is reported).
  - It reads `'$0.00'`, `'1,234.50'`, `' -1234 '`, `'(1,234.56)'`, `'-$1,234.56'` and `'$(1,234.56)'`.
  - Commas count only between groups of three digits.
  - A blank value is 0 cents with `how:'blank'`.
  - **A lone dash is zero** (review C8): `'-'`, `'$ -'`, `' $  -   '`, `'-$'` and a typographic minus `'−'`, as Excel's
    Accounting format shows zero and a CSV saved from it writes it, are 0 cents with `how:'dash'`. They were unreadable rows. A
    dash beside anything else (`'--'`, `'- -'`) is not guessed at, and `'$'` alone is still unreadable.
- **`fmtM(cents)`** shows $M to two decimals with thousands separators: `1234567` becomes `'0.01'`, and a negative is
  `'(1,234.57)'`.
  - Zero is `'-'`.
  - A non-zero amount under $5,000 is `'<0.01'`, or `'(<0.01)'` when negative, so nothing non-zero reads as zero.
- **`fmtPct(x)`** gives `'12.34%'`, or `'—'` for `null`. **`fmtDelta(x)`** gives `'+20.90%'` or `'-15.03%'`.
  - A delta that rounds to zero keeps its sign, `'-0.00%'` or `'+0.00%'`, as the workbook's `+0.00%;-0.00%;0.00%` shows it
    (Excel and LibreOffice choose the section by the unrounded value). Only a delta within `SP.DELTA_ZERO` (`1e-12`,
    `statusOf`'s tolerance) of zero is `'0.00%'`, and the workbook writes such a delta as 0 (`SP.deltaShown`), so a
    `'-'` never stands beside *On track* and the screen and the workbook agree (review M5).
- **`SP.DOWNLOAD_WHERE`** is the one sentence every download's message ends with: where a download lands is the browser's
  choice, its downloads folder unless it asks.
- **Dates** are ISO `'YYYY-MM-DD'` strings everywhere inside the tool. The helpers are `ymOf(date)`, `fyOf(date)` (Oct–Dec belong
  to the next FY) and `excelSerialToIso(n, date1904)`.

## 3. Import (`20-xlsx-read.js`, `30-import.js`)

**Readers.**

- **`await SP.readXlsx(arrayBuffer)`** returns `{sheets:[{name, rows: any[][], rowNo:[], hidden:[rowNo…], merges:[{r1, c1, r2,
  c2}]}], date1904}`. Port ORBIT's `xlsxRead` (`prioritization-board-grid.html`, function `xlsxRead` and its `_xunesc`,
  `_xdecode`, `XML_BADCH`):
  - Keep its bounded reads and its plain error messages ("That file is not a readable .xlsx — …").
  - Also report `date1904` from `workbook.xml`.
  - Read `t="b"` as a boolean, `t="e"` as an error string, `t="d"` as an ISO date, and a number as a number.
  - Keep ORBIT's credit in a comment.
  - **Its parts are found through the package's relationships** (review C5): the workbook is the part `_rels/.rels` calls the
    officeDocument (when it holds a workbook), its sheets and shared strings the workbook's own relationships, each target
    read against the workbook's folder, or the package when it starts with `/`. Part names are matched in any letter case
    (the Open Packaging Conventions make them case-insensitive). The fixed names (`xl/workbook.xml`,
    `xl/_rels/workbook.xml.rels`, `xl/sharedStrings.xml`) are the fall-back for a file written without the relationships. A
    workbook whose shared strings were `xl/strings1.xml` or `xl/SharedStrings.xml` was refused as damaged.
  - **`hidden`** lists the numbers of rows hidden in Excel or filtered out by an AutoFilter (`<row hidden="1">`), and
    **`merges`** each merged range (`<mergeCell ref>`, row numbers and column indexes). The reader reports them and changes no
    cell: what they mean is the import's (below).
- **`SP.readCsv(text)`** reads RFC 4180 text: quoted fields, doubled quotes, and newlines inside quotes (the FF tab has 5 such
  fields). It strips a leading byte-order mark.
- **A CSV's bytes** are read as UTF-16 (little- or big-endian) when they say so with a byte-order mark, or when, with none,
  every other byte of the text is zero (`SP.utf16Of`): Excel's *Unicode Text* and a reporting server's *CSV (Unicode)* are
  UTF-16. Otherwise they are UTF-8, or Windows-1252 (Excel's CSV) when they are not UTF-8: a UTF-8 byte-order mark, or at
  least as many well-formed UTF-8 sequences as stray bytes, says UTF-8. The report says when it read UTF-16 or Windows-1252
  (review F2). A tie is UTF-8 (review C7): one `é` beside one stray byte read the whole file as Windows-1252, every `é` as
  `Ã©`; read as UTF-8 only the stray byte is `�`, and the report says how many bytes were not UTF-8.
- **A file that is not what its name says is refused, named for what it is**, with what to do (review IMP-10, F3):
  - an OLE2 file is an Excel 97–2003 workbook (`.xls`), or, when it holds an `EncryptedPackage` stream, an **encrypted** file
    (a password, or a sensitivity label that encrypts): saving it again keeps the encryption, so the advice is a copy that
    is not encrypted;
  - a web page (HTML, also after an XML declaration or a comment), a web archive (a Single File Web Page, MHTML), an Excel
    2003 XML Spreadsheet, a saved SFCB Spend Plan, or plain text (UTF-16 too) named `.xlsx` or `.xls`;
  - a ZIP file with nothing under `xl/` is named by what it holds: an OpenDocument spreadsheet, a Word document, or the files
    it holds (a zipped CSV: take it out of the ZIP file). One that starts like a zip and has lost its end is cut short; one
    with parts under `xl/` but no `xl/workbook.xml` is damaged;
  - a ZIP or OLE2 file named `.csv` is not CSV text (`SP.notCsvWhy`), and is said to be that, never read as Windows-1252.

**`await SP.parseFiles(files)`**, where `files` is `[{name, data: ArrayBuffer | string}]`. A name ending `.csv` is read as CSV;
anything else as .xlsx. It returns `{pulls, report}`.

- **Header row.** In every sheet, find the header row: the first row, within the first 15, that holds every one of
  `SP.REQUIRED` by name. Names are compared with `normKey`, and `'PMT PID#'` matches `'pmt pid#'`.
  - A sheet with no such row is listed as *ignored*, with its name and why. The v12 workbook's 14 report tabs land here.
  - Columns are found **by header name**, never by position. A header the tool does not know is kept as an extra column under its
    own name.
  - **A re-imported export.** This tool's raw data sheets end with its own *Service*, *Lane*, *Status* and *Counted* (§8.7),
    worked out again on every load. The **last** column of each of those names, when all four are there in that order, is
    read as nothing and noted; a pull's own column of one of those names, which the export writes before them, is an extra
    like any other, and comes back with its values (review F7, XP2-2). The four in another order are a pull's own, all kept.
  - **A CSV separated by tabs, semicolons or vertical bars**, whose headers are otherwise all there, is refused saying so:
    the tool reads comma-separated CSV only and never guesses a separator (a file separated by semicolons may write
    `1.234,56` for `1,234.56`). The advice is to save it as *CSV (Comma delimited)* or `.xlsx` (review F2).
  - `Svc (auto)` and `Inc (auto)` are v12's formula columns: they are ignored and noted.
  - A file with no usable sheet at all is refused by name. If no file in the import has a usable sheet, nothing changes.
  - **The refusal names what is wrong with the sheet that came closest** (review C6), after the list of required headers: two
    columns of one header (`The closest is the sheet “Pull”: two columns are headed “Amount” (J and AG), so the tool cannot
    tell which to read.`), a sheet with every header and no data rows, then the header row that lacks the fewest headers (`…
    row 1 comes closest but has no “Amount”.`), then a row that looks like a BAE report's header. A CSV, which has one sheet,
    says it as a sentence of its own. A file nothing in which comes close names no sheet. The reason was in the Import report
    alone, under a refusal that listed the nine headers, so a header renamed `Amount ($)` read as a file missing all of them.
- **Rows.** Every row below the header is a data row unless every one of the 32 known columns is blank. Those are skipped and
  counted; v12 fills formula rows to row 2600. Each data row is typed:
  - **FY**: a whole number 1990–2100, or text (`'2026'`, `'FY26'`, `'FY2026'`) read as the year. Anything else is *unreadable*.
  - **Month, Date**: an Excel serial (using `date1904`), a date cell, or text, each form of one meaning only (review C2):
    - year first: `YYYY-MM-DD`, `YYYY-M-D`, `YYYY/M/D`;
    - month first, as the United States writes it: `M/D/YYYY`, `M/D/YY`, `M-D-YYYY`;
    - day, month name, year: `D Mon YYYY`, `D-Mon-YYYY`, `D-Mon-YY`, `D Month YY` (a month's name or its first three letters,
      `Sept` too, in any case, a full stop after it allowed);
    - month name, day, year: `Mon D, YYYY`, `Month D YYYY`, `Mon. D, YYYY`;
    - month name and year, as the first of the month: `Mon-YYYY`, `Mon YYYY`.

    Each may be followed by a time, which is ignored. **A two-digit year is 20YY** (Brad, 5 Dec 2026): `12/20/26` is
    2026-12-20. A form that could mean two dates is not read: `Dec-26` (December 2026, or the 26th?), `12-20-26`, and a day
    first with slashes (`20/12/2026`). A day that is not one (`2/30/27`) is not read either. The result is ISO or `''`. A Date
    that cannot be read is *unreadable*: the row keeps it as `''` and is placed in the No-date column (§4.2). A Month that
    cannot be read is kept as `''` too, and moves nothing: a row is placed by its Date, never its Month. The report lists the
    two under their own headings (review F11).
  - **Merged cells** (review C4): a workbook holds a merged range's value in its first cell only. A range below the header row
    that runs DOWN a column fills each of its blank cells in that column, on each row with something else in it, from its
    first cell (a PMO merged over three rows is each row's PMO); the columns a range covers to its right are left as they are,
    and a range on or above the header row (a title across the top) fills nothing. The sheet's line in the Import report says
    how many cells were filled from which ranges, and the import's message counts them. A BAE report sheet (§14.1) is filled
    the same way.
  - **Amount**: through `parseAmount`. An amount that cannot be read makes the row *unreadable*.
  - **Text**: trimmed at both ends and otherwise unchanged. The report counts values that had spaces trimmed.
- **Unreadable rows** (FY or Amount) are kept in the pull with `bad: [reasons]`. They are counted in no figure and listed in the
  import report with their file, sheet, row number, the raw text and the dollars where readable. Nothing is dropped silently.
- **Rows hidden or filtered out in Excel** (review C3) are read like every other row: a pull is what CCaR exported, not what a
  filter left showing. Each is listed in the report (`report.hidden`: file, sheet, row, appropriation, dollars), the sheet's
  line counts them, and the import's message says how many and their dollars, by appropriation, as a warning (§11). A BAE
  report's hidden rows are counted on its sheet's line and in the message.
- **Rows the same in every column** (review C1): rows of one pull that match an earlier row of it in every column (the 32,
  the extra columns and the text of a Date that could not be read; the row number is where a row is, not what it is) are
  KEPT and counted, as two real rows can be alike (Brad, 5 Dec 2026). Each group is in `report.dups` (`{ap, file, sheet,
  rows:[rowNo…], ccar, title, pe, date, cents}`), listed in the report with what identifies it and its dollars, and the
  import's message says how many extra rows each appropriation holds and the money they add, as a warning (§11). Unreadable
  rows and rows of $0.00 double nothing and are not counted as repeats. `SP.keptPullLines` finds them again in a pull kept
  from an earlier import.
- **Stored row.** `{c: [32 values in SP.RAW_HEADERS order], x: {extraHeader: value}, src: [fileIndex, sheetName, rowNo],
  bad?: [...]}`. FY is a number, Month and Date are ISO, Amount is cents (a number), and the rest are strings.
- **Appropriation** (`SP.apOfRow(row, sheetName)`), decided by the Budget text, case-insensitively, tested in this order:
  1. `/spares/` → `sp`
  2. `/full\s*fund/` → `ff`
  3. `/\bopn\b/` → `opn`
  4. `/o&m/` → `om`

  - If none of these matches, it is decided by the sheet name: `O&M Raw Data` → `om`; a name containing `FF` or `Full Fund` →
    `ff`; one containing `Spares` → `sp`; one containing `OPN` → `opn`.
  - If neither decides, the row is *appropriation not identified*: kept and reported, never counted.
  - If the budget and the sheet name disagree, the budget wins, and the report counts the disagreements per sheet.
- **`pulls`** is `{om|ff|sp|opn: {rows, headers, files:[{name, sheets:[...]}], importedAt}}`, plus `unidentified: {rows}`. Only the
  appropriations present in this import appear.
- **Row order** is files in the order given, sheets in workbook order, rows top to bottom. Labels (§4.4) and Not Allocated ties
  (§5) depend on it, so the oracle uses the same order.
- **One sheet per appropriation per import.** If one import's rows for an appropriation come from more than one sheet (or file),
  the whole import is refused and nothing changes. The message names each sheet and how many of that appropriation's rows it
  holds, so a single misfiled row is easy to find, and a hidden sheet as hidden (Excel does not show it). A file given twice
  (identical bytes) is refused the same way. A sheet holding rows of several appropriations, such as a combined export, is fine
  as long as no other sheet holds any of them. The advice follows the counts (review SCR2-4, F9):
  - a sheet holding a tenth of the largest's rows, or fewer, holds a few rows that are most likely misfiled: move each to the
    sheet of its own appropriation, or correct its Budget;
  - two sheets each holding more are two whole pulls, or most of one (two exports of one appropriation, a combined export with
    a one-appropriation export, one pull as `.xlsx` and `.csv`, an old copy on a hidden sheet): leave all but the newest out
    of the import. Moving rows from one into the other would count them twice, so that is never advised for them.
- **`report`** lists:
  - each file and each sheet, used or ignored and why;
  - rows read and skipped blank;
  - rows and dollars per appropriation;
  - every conversion by kind with counts (text amounts, `$` amounts, parentheses, dashes read as $0, sub-cent rounding,
    trimmed spaces);
  - unreadable rows in full;
  - rows that repeat an earlier row of their pull, and rows hidden or filtered out in Excel, each with its dollars;
  - budget/sheet disagreements;
  - the distinct Alloc texts with counts and dollars.

**Derived fields: `SP.deriveRow(row, settings)`**, recomputed on every load, so a rule fix applies to old pulls. It returns
`{ap, fy, ccar, title, budget, pe, date, cents, alloc, pmo, status, svc, lane, k:{pmo, title, pe, ccar}}`:

- **`status`** comes from Alloc, case-insensitively:
  - `/^actual execution/` → `'exec'`
  - `/^not allocated$/` → `'na'`
  - `/^unprogrammed/` → `'unprog'`
  - `/^forecast/` → `'fcst'`
  - blank → `'other'`, labelled `'(blank)'`
  - anything else → `'other'`, labelled with the text itself
- **`svc`**: a per-budget override, `settings.budgets[normKey(budget)].svc`, wins. Otherwise these rules apply in order, each
  case-insensitive:
  1. `/\bAFRC\b/` → USAF AFRC
  2. `/\bANG\b/` → USAF ANG
  3. `/STOVL/` → USMC B (STOVL)
  4. `/USMC\s+CV/` → USMC C (USMC CV)
  5. `/USN\s+CV/` → USN (USN CV)
  6. `/^\s*USN\b/` → USN (USN CV)
  7. `/^\s*USAF\b/` → USAF
  8. anything else → `SP.SVC_UNKNOWN`

  This deliberately changes v12, whose rule sent every unmatched name to USAF and so filed $93M of Navy money there.
- **`lane`**: the override, else `/\bmandatory\b/` → `'mand'`, else `'disc'`.
- **`k`**: the `normKey` of PMO, Title, Plan Event and CCaR No.

**`SP.budgetTable(pulls, settings)`** returns every distinct budget name, with its rows, dollars, the service and lane the rules
give, and any override. The UI shows it; a name whose service is `SVC_UNKNOWN` is flagged.

## 4. The model (`40-engine.js`)

### 4.1 Settings (saved in the file, §11)

```js
settings = { asOf:'2026-10', firstFY:2025, goals:{...SP.GOALS_DEFAULT}, authorized:{'om|2027': cents},
             special:['PP 2000','JSF6654'], budgets:{ [normKey]: {svc?, lane?} } }
view = { svc: {USAF:true, …, 'Service not identified':true}, lane: {disc:true, mand:true} }   // this browser's switches, §11
```

- **`asOf`** is the last month whose data counts as actual.
  - Its default at an import is the last full month before the import's date: imported 9 Nov 2026, it is `2026-10`. Each new
    import resets it to that default and says so. A person can change it.
- **Execution year `E`** is the FY of the `asOf` month. The window runs from `(E−1)-10-01` up to, but not including, `E-10-01`.
- **`firstFY`** is the oldest money year shown. Rows with `fy < firstFY` count nowhere and are named in the report and the Summary's
  notes (§8.1).

### 4.2 Columns

Every block has the same columns, in this order:

| id | label | which rows |
|---|---|---|
| `prior` | `Prior Yr` | dated before the window |
| `m1`–`m12` | `Oct` … `Sep` | dated in that month of the window |
| `next` | `FY{E+1}+` | dated on or after the window's end |
| `nodate` | `No date` | dated `''` |

- The No-date column is shown only when some shown row has no date. When it is hidden, it still exists in the model, with zero
  in every cell.
- **Total** = the sum of every column.
- The **as-of column** is the `m`-column of `asOf`. Columns at or before it are *closed* (actual); later ones are *plan*.

### 4.3 Which rows count

A row counts in every product only if:

1. it is readable;
2. its appropriation is identified;
3. `fy >= firstFY`;
4. it is not FY2025 OBBBA funding (§15, Brad, 11 Nov 2026); and
5. the switches show both its service and its lane.

There are no other filters. **One set of switches drives every figure and every list**, and each product states what it shows
when not everything is shown.

### 4.4 Names and the tree

A block is one `(ap, fy)` pair, built from the rows of that appropriation and money year. Within it the tree is
PMO → Title → Plan Event → CCaR No:

- **Grouping.** Rows group by `k.pmo`, `k.title`, `k.pe` and `k.ccar`, so names that differ only in capitals or spaces are one
  node.
- **Labels.** A node's label is the spelling most rows of that node use. Ties go to the first spelling met in row order. Blank
  labels are `'(no PMO)'`, `'(no title)'`, `'(no plan event)'` and `'(no CCaR)'`.
- **Leaf rule.** Every counted row lands in exactly one leaf. So, per column, the tree's PMO rows add to the block total and every
  node's children add to the node. That is an invariant, and a test asserts it on every block.
- **PMO order.** `SP.PMO_ORDER` first, matched by `normKey`. Any other PMO follows, sorted by label, with `(no PMO)` last.
- **Order below the PMO.** Titles, plan events and CCaRs are ordered by total, largest first; ties go by label.

### 4.5 A block's figures

All figures are cents, over the counted rows.

- **`approved`**: the sum of every row.
- **`unprog`**: the sum of the `unprog` rows.
- **`obligated`**: the sum of the `exec` rows, whatever their date.
  - This is Brad's 28 Oct rule (item 133): obligated means CCaR's status says Actual Execution. **v12 used "dated before 1
    May"; that rule is retired.**
  - `execAfterAsOf` is the sum of the `exec` rows dated after the as-of month's last day. It is reported, and is still counted.
- **`unobligated`** = `approved − obligated`.
- **`authorized`** = `settings.authorized['ap|fy']` if entered; otherwise `approved`, with `authorizedEntered:false`.
- **With a BAE report loaded, §14.3 replaces Approved, Authorized and what they feed.**
- **`oblPct`** = `obligated / approved`, or `null` when approved is 0.
- **Year of availability** `n = E − fy + 1`.
  - The curve is `om1` (`n=1`) or `om2` (`n≥2`) for O&M, and `p1`, `p2`, `p3` or `p4` (`n≥4`) for the others.
  - `n ≤ 0` (money for a later year) has no curve, and every goal for it is `null`.
- **`goal`** is the curve's value at the as-of column.
- **`delta`** = `oblPct − goal`, or `null` if either is null.
- **`status`** is decided by `SP.statusOf(pct, goal)`:
  - `null` if either is null;
  - `'green'` if `pct >= goal − 1e-12`;
  - `'yellow'` if `goal − pct <= 0.10 + 1e-12`;
  - otherwise `'red'`.

  Words always go beside the colour: green **On track**, yellow **Within 10**, red **Behind**. The legend reads: *Green — at or
  above the OSD goal; Yellow — within 10 points of it; Red — more than 10 points behind.*

**Per column `c`:**

- **`cols[c]`**: the sum of the rows in `c`.
- **`cum[c]`**: the running sum through `c`, over `prior`, `m1`…`m12`, `next`. `nodate` is not in the running sum.
- **`obl[c]`**: `{v, kind}`.
  - For `prior` and for `m`-columns up to the as-of column, `kind:'actual'`, and `v` is the `exec` rows dated before the column's
    end, divided by approved.
  - For later `m`-columns and `next`, `kind:'plan'`, and `v = cum[c] / approved`, as v12 drew it.
  - `nodate` has none.
  - Every `v` is null when approved is 0.
- **`goalC[c]`**: the curve value for `prior` and the months, and `null` for `next` and `nodate`.
- **`statusC[c]`**: `statusOf(obl[c].v, goalC[c])`, carrying `kind`.
- **The Total column** prints `oblPct`, `goal` and `status`: the block's headline, the same as the Summary row.
- **`pmoRows`**: one per PMO with any row in the block, in PMO order, with `cols` and total.
- **`na`**: §5.

### 4.6 The model object

```js
SP.buildModel(pulls, settings, view) -> {
  asOf, E, window:{start,end}, cols:[{id,label,closed}], asOfIndex, showNoDate,
  shown:{services:[...], lanes:[...], all:bool, text:'All services, both lanes' | 'Services shown: …; lanes shown: …'},
  blocks:[Block],        // every (ap, fy) with fy >= firstFY that has any row in the pull (switches do not remove a block)
  aps:[{ap, label, blocks:[Block], total:{approved, authorized, obligated, unobligated, oblPct}}],   // only aps that have blocks
  summary:{rows:[Block], total:{approved, authorized, obligated, unobligated, oblPct}, notes:[string]},
  pmos:[{pmo, label, code, rows:[{ap, fy, approved, authorized, obligated, unobligated, oblPct, goal, delta, status}],
         total:{...}, blocks:[PmoBlock]}],
  naAll:[Item & {ap, fy}],
  excluded:{beforeFirst:{cents, rows, byFy:{}}, unidentified:{cents, rows}, unreadable:{rows}},
  execAfterAsOf:{cents, rows},
  stale:[{ap, label, day}],   // appropriations shown whose pull was imported before the as-of month ended (review BP-3)
}
Block    = {ap, apLabel, fy, n, curve, approved, unprog, obligated, unobligated, authorized, authorizedEntered, oblPct, goal, delta,
            status, execAfterAsOf, cols:[], cum:[], obl:[{v,kind}], goalC:[], statusC:[], pmoRows:[{pmo,label,cols,total}],
            tree:[Node], na:[Item]}        // cols/cum/... are arrays aligned with model.cols
Node     = {level:1..4, kind:'pmo'|'title'|'pe'|'ccar', key, label, cols:[], total, children:[Node]}
PmoBlock = the Block shape over only that PMO's rows. authorized = approved (§8.6); tree starts at the PMO node; na is that PMO's.
```

- **`pmos[].rows` and `pmos[].blocks`** follow v12's PMO-tab order: Full Fund, Initial Spares, O&M, OPN, then FY ascending.
- **`code`** is the text in the PMO name's parentheses: `AV` for `Air Vehicle (AV)`. A PMO without parentheses uses its first 12
  characters.
- **Summary notes** state, each only when it is not zero:
  - the services and lanes shown;
  - Unprogrammed money by block;
  - Authorized not entered;
  - money before `firstFY`, by FY;
  - rows whose appropriation was not identified;
  - unreadable rows;
  - executed rows dated after the as-of month;
  - each appropriation in `stale`.
- **`stale`** holds each appropriation shown whose pull's import day (`importedAt`, in this computer's time) is before the
  first day of the month after `asOf`. Such a pull, typically kept from an earlier import while another appropriation's
  import moved `asOf` on, cannot hold the whole as-of month. Its blocks' Obligation % label says where its actuals stop
  (§8), and the Summary's note names it, its day, and that its goal and status are still read at `asOf`. A pull with no
  import time is not listed. This marks the products; it changes no figure.

**`SP.diffPulls(prevPulls, curPulls, settings)`** reports what changed for each appropriation present in both pulls:

- approved and obligated per `(ap, fy)`, before and after;
- CCaRs new and gone;
- the PMO of a CCaR that changed. **A CCaR's PMO** is the PMO most of its rows carry. Where two or more PMOs carry as many
  rows, it is the first of them in the PMO order of §4.4, by key: `SP.PMO_ORDER` first, then any other PMO by its
  `normKey` (code-unit order), `(no PMO)` last. It never depends on the order of the rows, so a pull that lists the same
  rows in another order moves no CCaR (review M3: settled by row order, a CCaR with one AV row and one PSM row "moved"
  from AV to PSM when its two rows were listed the other way round). It is labelled by the spelling most of those rows
  use (§4.4). A row added to or taken from a CCaR whose rows sit under more than one PMO can still change which PMO
  carries most of them, and that is reported as a move;
- **lines** (leaf keys, `ap|fy|pmo|title|pe|ccar` in `normKey`s) new, gone and changed, each with dollars, largest change first.

It uses every row, not the switches.

- **A line** is every row of one appropriation, FY, PMO, Title, Plan Event and CCaR, added together. A row added to a line
  that was there, or taken from one that stays, changes that line; it is not a new or gone line (review BP-6).
- **A line changes** when its amount changes, when its obligated dollars (rows marked Actual Execution) change, or when its
  dollars move between months (by the month of each row's Date; no date is a month of its own). Each line carries
  `obligated: [before, after]`, `moved: {cents, from:[{ym, cents}], to:[{ym, cents}]}` (the dollars that changed month:
  half of every month's change, less the change in the amount; `from` and `to` are empty when nothing moved) and `what`,
  the list of `'amount'`, `'obligated'`, `'dates'`, `'unread'` that changed. *Largest change first* is by the largest of
  the change in amount, in obligated and in dollars moved (review BP-2: a pull in which money was obligated and money
  slipped, with no amount changed, listed no line). A new or gone line moves nothing.
- **A row that cannot be read** (§3) counts in no dollar figure here, as everywhere, but it is in its pull: its CCaR is
  there, and so is its line when its FY reads. So it never makes a CCaR or a line new or gone (review M1: a CCaR whose one
  row's Amount turned unreadable was listed as gone, with its dollars). A CCaR's dollars and PMO come from its rows that
  read, and from the others only when none does; `ccarsNew` and `ccarsGone` carry `unread`, the rows of it that could
  not be read. A line with such a row on either side, and anything that changed, is listed apart in `leaves.unread`,
  with the dollars each side could read and `unread: [before, after]` row counts. `unread: [before, after]` on the
  appropriation counts every row that could not be read, so the view can say how many.

## 5. Not Allocated

A row joins the lists if it counts (§4.3) and its status is not `exec`. Within a block, rows group into items by:

- the **column bucket** (§4.2), so Prior, the months, Next and No date all appear;
- the **status group**: `na`, `unprog`, `fcst`, or `other:<label>`;
- the **item key**: `'CC:' + k.ccar` if the CCaR's `normKey` is in `settings.special` (normalised), otherwise `'PE:' + k.pe`.

Each item:

- **`label`** is the most common Title spelling for a special CCaR (as v12 did), otherwise the most common Plan Event spelling;
- **`cents`** is the sum;
- **`ccars`, `pmos`, `titles`** are the distinct labels.

An item whose sum is exactly 0 cents is hidden. Items are sorted by column order, then cents (largest first), then label.

**The one-line-per-month text** (`SP.naLines(items, cols)`):

- One line per column that has items, labelled `'Prior Yr:'`, `'Oct:'` … `'Sep:'`, `'FY28+:'` or `'No date:'`.
- Each item is `'label ($x.xxM)'`, using `fmtM` (so `'<0.01'`), joined by `'; '`.
- A status other than `na` adds a tag: `' [Unprogrammed]'`, `' [Forecast]'`, or `' [<alloc text>]'`.
- **No cap.** v12 stopped at 60 items a month, and at 12 on PMO PSM.

PMO blocks list only that PMO's items. **Every PMO gets a list**; v12 gave one to PSM only.

## 6. What v12 did that the tool deliberately does not (the intended differences)

The tool must reproduce v12 in everything this list does not name. The v12 proof in §13 checks that.

1. The detail rows are built from the data, so nothing falls out:
   - v12's fixed list missed $1,512M;
   - it cut plan events at 80 characters;
   - a leading space missed a row;
   - names that differ only in capitals are counted once, where v12 counted them twice.
2. Every PMO row is a sum over the raw data, never "the first PMO adds its titles".
3. Obligated is status-based (§4.5).
4. Prior Yr, FY{E+1}+ and No date are visible on every block, O&M included. Nothing is hidden.
5. Service rules per §3: OPN and Navy APN CONG go to USN.
6. One set of switches drives everything (v12 applied them in some places and not others). Lane switches are new.
7. Status is worked out every time, with words. v12's fills were painted by hand.
8. Not Allocated:
   - no cap;
   - $0 items hidden;
   - largest first;
   - Unprogrammed, Forecast and other statuses tagged;
   - Prior, Next and No date listed;
   - filtered by the switches;
   - a list for every PMO.
9. There are no row limits.
10. Goals:
    - from the settings table;
    - O&M in its second year uses `om2` (v12 used the one-year curve for O&M FY25);
    - v12's typo in PMO MxS (−93.33%) is gone.
11. Each slide block's PMO rows are every PMO with money, not a typed list.
12. The CCaR row shows its number.
13. Authorized can be entered.
14. The CUI marking is on every screen and sheet. (A picture carried it too until §41 took it out, at Brad's word.)

## 7. The .xlsx writer (`50-xlsx-write.js`)

**`await SP.writeXlsx(spec)`** returns a `Uint8Array`, a valid .xlsx that Excel and LibreOffice open with no repair prompt.

```js
spec = { creator:'SFCB Spend Plan', sheets:[ {
  name, tabColor:'1F3A68'?, grid:false?, freeze:'A5'?, outlineAbove:true?,   // summary rows above their detail
  breaks:[row]?,                                     // a printed page starts at each of these rows (1-based, from 2)
  page:{orientation:'landscape', paper:'letter', fitWidth:1, fitHeight:0}?,
  header:'&C&"Calibri,Bold"CUI//REL TO US DoW'?, footer:'…'?,
  cols:[{w:12, hidden:false}],
  rows:[{cells:[Cell|null], ht?:15, level?:0..7, hidden?:false}],
  merges:['A1:Q1'] } ] }
Cell  = {v: string|number|boolean|{date:'YYYY-MM-DD'}, s?: Style}
Style = {font:{b,i,sz,color:'RRGGBB',name}, fill:'RRGGBB', fmt:'#,##0.00;(#,##0.00);-', border:{t,b,l,r:[style,'RRGGBB']},
         align:{h,v,wrap,indent}}
```

- **Styles.** Identical styles are written once. An indent always comes with a horizontal alignment (`left` unless given):
  Excel draws no indent without one.
- **Text.** Any character XML cannot carry (C0 controls except tab, line feed and carriage return; U+FFFE; U+FFFF; an unpaired
  surrogate) becomes U+FFFD and is counted in `SP.lastXlsxNotes`. A carriage return is written as `&#13;`. Text is inline or
  shared strings, the writer's choice.
- **Numbers** are written at full precision (`toPrecision(15)` for non-integers). A date is an Excel serial, with its format
  defaulting to `yyyy-mm-dd`.
- **Element order** follows the schema: `sheetPr` (`tabColor`, `outlinePr summaryBelow="0"` when `outlineAbove`,
  `pageSetUpPr fitToPage`), `sheetViews`, `sheetFormatPr`, `cols`, `sheetData`, `mergeCells`, `printOptions`, `pageMargins`,
  `pageSetup`, `headerFooter`, `rowBreaks`. Rows carry `outlineLevel` and `hidden`, and `sheetFormatPr outlineLevelRow` is the
  maximum used.
- **Page breaks** (`breaks`) are written as manual `rowBreaks` (`<brk id="r-1" man="1">`), each row once, in order. Excel and
  LibreOffice keep them under fit to one page wide when the height is automatic (`fitHeight:0`). A row that is not a whole
  number from 2, and more than Excel's 1,026 breaks a sheet, are refused.
- **Sheet names**: at most 31 characters, none of `[]:*?/\`, unique (made unique with ` (2)`), never blank.
- **The zip** is DEFLATE through `CompressionStream('deflate-raw')` where it exists, and stored otherwise.
- **`SP.zipFiles([{name, data: Uint8Array}])`** is exposed for the pictures (§10).
- **Tests** read every written file back with Python's openpyxl and with LibreOffice
  (`soffice --headless --convert-to csv`), never only with the tool's own reader.

## 8. The Excel workbook (`60-export.js`)

**`await SP.excelBytes(model, pulls, settings, meta)`** returns the bytes. **`SP.exportExcel()`** is the UI action: build,
download, and say what was written and where (`SP.DOWNLOAD_WHERE`, §2).

- The file name is `SFCB Spend Plan FY{E} - data through {Mon-YYYY} - {YYYY-MM-DD}.xlsx`, plus ` [filtered]` when not
  everything is shown.
- **Values only. No formulas.**
- Money cells hold **$M** (`cents / 1e8`) with format `#,##0.00;(#,##0.00);-`. Percentages use `0.00%`; Delta uses
  `+0.00%;-0.00%;0.00%`.
  - A non-zero amount under $5,000 keeps its number and takes the format `"<0.01";"(<0.01)";-` (marked as its column is), so
    nothing non-zero reads as zero (§2), as on the screens and in the pictures. `#,##0.00` showed it as 0.00.
- An FY is a number with the format `"FY"0`, so it shows `FY2025`, as v12 wrote it.
- **Every sheet:**
  - header `CUI//REL TO US DoW`, centred, bold;
  - footer `CUI//REL TO US DoW` centred, with `Page &P of &N` on the right;
  - letter, landscape; the report sheets fit to one page wide, and the raw data sheets print at full size across pages, as
    v12's had no fit (36 columns are about 44 in wide: fitted to one page they printed at 23%);
  - gridlines off on the report sheets.

**The look is v12's.** Read `### look` and `### summary-slides` in FINDINGS.md:

- Calibri 10–16;
- sheet titles 16 pt bold navy `1F3A68` text with no fill, centred (v12's style 58); subtitles 11 pt italic `707070`, centred;
- block bars, the TOTAL row and the Not Allocated bars white, bold, on navy `1F3A68`; the TOTAL label left-aligned on the
  Summary and centred (`Total - All FYs`, `Total - All`) on the appropriation sheets and PMO tabs;
- money cells and the outline's labels centred vertically; an appropriation sheet's FY cell 11 pt bold navy;
- PMO-tab block bars `305496`, and their strips `BDD7EE`;
- header rows `FFE699` with a medium `404040` box;
- data cells with thin `808080` borders;
- status fills green `00B050`, yellow `FFD700`, red `C00000`, with the word in the cell, white on red and green, black on yellow;
  a status cell with no status (no goal, No date) has no fill but a closed column's grey, on the screens and in the pictures
  too: v12's `FFE699` base fill there was a word-less near-yellow beside *Within 10*;
- outline styles: PMO 11 pt bold navy; Title 10 pt bold, indent 2; Plan Event 10 pt, indent 4; CCaR 9 pt, indent 6.

**Closed columns** (actual months up to the as-of month, and Prior) carry a light grey fill (`F2F2F2`) on their data cells.
**Plan cells** of the Obligation % row are italic and grey (`808080`). Plan cells of the OSD Status row keep their status fill
and ink (white on green and red, black on yellow) and are italic: grey on the red or green fill measured about 1.5 : 1 and
could not be read. The screens and the pictures draw them the same way. The Obligation % label reads
`Obligation %  (Approved 3,482.32M; actual through Oct, plan after)`, and for a block whose appropriation is in
`model.stale` (§4.6) `Obligation %  (Approved 9.39M; actual through the 2026-10-05 import, plan after)`: one wording
(`SP.oblLabel`) on the screens, every sheet and the pictures. In the workbook a label wider than its column wraps, in a row
as tall as its lines: right-aligned in the first column, its overflow has no cell to run into and would be cut.

**The Authorized marks** (and, with a BAE report loaded, the Approved mark `§`, §14.5). A figure is marked with a number format, so the cell is still the number: `†` when Authorized was
not entered (Approved stands in), `‡` when it was entered while some switch is off. A TOTAL carries each mark its rows
carry (`SP.authMarks`), `†‡` when both, on the screen as in the workbook (review SEAM-8). Every sheet and every view that
prints a mark says what it means under the table it marks (`SP.AUTH_MARK_TEXT`), in a row as tall as its words: Excel
never fits a row's height to a merged cell (review XP2-1, XP2-4).

### 8.1 Summary

- **Title:** `F-35 Sustainment Financial Execution - Top-Line Snapshot (FY{E%100}Q{q})`, where `q` is the as-of month's quarter
  of the FY.
- **Line 2:** `Data through {Mon}-{YYYY} | Approved = total planned ($M from the CCaR pull) | Authorized = entered, else Approved
  | Obligated = CCaR status "Actual Execution" | Unobligated = Approved - Obligated | Delta = Obl% - OSD%`.
- **Line 3:** `model.shown.text`.
- **Table:** headers *Appropriation, FY, Approved ($M), Authorized ($M), Obligated ($M), Unobligated ($M), Obl %, OSD Goal %,
  Delta (pp), Status*.
  - One row per block, the appropriation label merged down its rows.
  - Authorized carries a `†` when it was not entered, a `‡` when entered while a switch is off (§8, the Authorized marks).
  - **`TOTAL - Sustainment`**: the sums, with Obl % = obligated/approved, and no goal, delta or status. Its Authorized
    carries each mark its rows carry.
- **Below:** the legend (three coloured cells with their words and meanings), a line for each mark used, then the notes.
- Freeze below the header row.

### 8.2 Slide Snapshots

- **Title:** `Slide Snapshots - picture-ready blocks for PowerPoint`.
- **Line 2:** `The dashboard’s pictures fit a 13.33 in x 4.5 in slide region and carry no CUI marking: Slide blocks > Copy picture or
  Save pictures. To copy a block from this sheet instead, select it from the CUI line above its title through the CUI line under
  OSD Status and use Copy as Picture; it is wider for its height than that region, so size it by its width.`
  (v12's line said each block was sized for that region. It never was: a block here is about 19 x 3.4 in, 5.7 : 1, against the
  region's 2.96 : 1.)
- **Line 3:** `model.shown.text`.
- **Each block, in model order:**
  1. a line `CUI//REL TO US DoW`, bold, centred across the block;
  2. when not everything is shown, `model.shown.text`;
  3. bar `{Ap} FY{fy} - Spend Plan (PMO Summary, slide-ready)`;
  4. header `PMO | Total | Prior Yr | Oct … Sep | FY{E+1}+ | [No date] | Total`;
  5. the PMO rows;
  6. a blank row;
  7. Monthly Totals, Cumulative Totals, Obligation %, OSD Goal %, OSD Status;
  8. the line `CUI//REL TO US DoW` again;
  9. the bar `Not Allocated Requirements` and the §5 lines (label in A, text in B, merged across, wrapped);
  10. two blank rows.

  Printed, each block after the first starts a page (a manual page break at its first CUI line, item 1), so no block is cut
  across two pages; one block, fitted to the page's width, is about half a page at most (review XP2-6).

  Items 1–8 are the range line 2 names. A range picture carries only its cells, never the sheet's CUI header and footer or its
  line 3, so the marking (§6 item 14) and the filter statement (§4.3) are inside the range, as they are in the dashboard's
  pictures (§10).

### 8.3–8.5 O&M, Full Fund, Initial Spares, OPN (one sheet each, for every appropriation with a block)

- **Title:** `F-35 Sustainment {Ap} - Spend Plan & FY Summary (from the CCaR pull imported {YYYY-MM-DD})`. With a BAE report
  loaded it names the report too (§14.6).
- **Line 2:** the shown text.
- **Top table:** *FY, Approved, Authorized, Obligated, Unobligated, Obl %, OSD Goal %, Delta (pp), Status*, with a
  `Total - All FYs` row that has no goal, then a line for each Authorized mark the table uses (§8).
- **Then each FY block:**
  1. bar `FY{fy} - Spend Plan by PMO / Title / Plan Event / CCaR  (1/2/3/4 in left margin)`;
  2. the header;
  3. the tree: PMO at outline level 0, Title 1, Plan Event 2 (hidden), CCaR 3 (hidden), as v12 stored them and as the PMO tabs
     do (`outlineLevelRow` 3). Excel then draws the four outline buttons the bar names: 1 PMO, 2 Title, 3 Plan Event, 4 CCaR.
     (FINDINGS numbers the four levels 1–4 by their buttons; stored one higher, the sheet had five buttons and its button 4
     stopped at Plan Event.) The CCaR row's label is the CCaR number;
  4. the totals band (Monthly Totals = the sum of the PMO rows = the block total);
  5. the Not Allocated bar and lines.
- Summary rows sit above their detail (`outlineAbove`). The sheet opens showing PMO and Title rows.

### 8.6 PMO tabs: `PMO {code}`, one per PMO with money in any block

(With a BAE report loaded, the table is §14.4's.)

- **Tab order is v12's:** PMO AV, BOP, CDS, MxS, PP, PSM, TSS (Propulsion before Product Support, unlike the PMO rows inside a
  block, §4.4), then any other PMO in the model's order (by label, `(no PMO)` last).
- **Title:** `PMO: {label} - Sustainment Spend Plan (Cross-Appropriation Detail)`.
- **Line 2:** the shown text.
- **Table:** *Appropriation, FY, Approved, Authorized, Obligated, Unobligated, Obl %, OSD Goal %, Delta (pp), Status*.
  - One row per block in which the PMO has rows.
  - **Appropriations in v12's order here: Full Fund, Initial Spares, O&M, OPN.**
  - A `Total - All` row.
  - **Authorized = Approved**, with the note *Authorized is entered by appropriation and FY; a PMO row shows Approved.*
- **Then per block:**
  1. bar `{Ap} - FY{fy}` (fill `305496`);
  2. the header;
  3. the strip `{Ap} FY{fy} Summary  |  Approved X.XXM  |  Authorized X.XXM  |  Obligated X.XXM  |  Unobligated X.XXM` (fill
     `BDD7EE`);
  4. the PMO row, then Title (level 1), Plan Event (level 2, hidden), CCaR (level 3, hidden);
  5. the totals band;
  6. that PMO's Not Allocated lines.

### 8.7 Other sheets

- **`Not Allocated`**: every item of `model.naAll`, one row each. Columns: *Appropriation, FY, Column, Item, Status, CCaR(s), PMO(s),
  Title(s), $M*. Sorted as §5 within each block.
- **`O&M Raw Data`, `FF Raw Data`, `Spares Raw Data`, `OPN Raw Data`**: every row of that appropriation's pull, in pull order.
  - The 32 headers on row 1, then the extra columns, then *Service*, *Lane*, *Status*, *Counted* (*Yes*, or the reason it is
    not).
  - Amount in dollars as a number, with format `#,##0.00`; Month and Date as dates.
  - Freeze row 1. Only appropriations with a pull.
- **`Import Report`**: the report as text rows. An import's time is written in this computer's time, `YYYY-MM-DD HH:MM`, as
  the sheet titles' dates are. Every row whose appropriation is not identified is listed on its own line (where it was, its
  CCaR, Title, Budget, Plan Event, FY and dollars): those rows are on no raw sheet, and the Summary's note sends the reader
  here. The screen's Import report lists them too.
- **`Settings`**: as-of, execution year, first FY, the switches, the goal table, the Authorized entries, the special CCaRs, and
  the budget table (name, rows, $M, service, lane, override).
  - The seventh switch, *Service not identified*, reads *Shown* or *Hidden* when it exists (§9). When it does not, it reads
    *No such rows (no switch)* only when no row in the pulls has no service; otherwise it says there is no switch and counts
    the rows with no service by why each counts nowhere (before the first FY, could not be read, appropriation not
    identified), as the raw data sheets' Counted column gives it (review SEAM-9).

## 9. The screens (`90-ui.js`, `style.css`, `shell.html`)

One page, keyboard-usable, with the CUI banner top and bottom (already in `shell.html`).

**Top bar:**

- the title `SFCB Spend Plan` and the execution year;
- **Data through** (a month picker writing `settings.asOf`, from 1990-01 to 2100-12; a year still being typed is not taken,
  and a box left holding no month in that range goes back to the month in use, saying why) and **First FY** (a number input);
- each appropriation's import date (`OPN imported 2026-10-05`): the day the pull came into the page, which is not always the
  day CCaR made it. Where two pulls on screen came in on one day, each is named to the minute (`2026-11-09 09:05`), and to
  the second if need be, so the older can be told from the newer (review SCR2-11);
- buttons **Import CCaR pull…** (a file input, multiple, `.xlsx,.csv`), **Save**, **Save a copy…**, **Export Excel**,
  **Help**;
- the save state (*Saved* / *Unsaved changes* / *Downloaded, not in the file yet*). When the store cannot say (`saveStatus`
  and `isDirty` both throw or are missing, `ui_saveText`), it reads *Cannot tell if saved*, shown and not marked clean: it is
  never read as *Saved* (review B, code quality).

**Filter bar:**

- six service checkboxes, and a seventh, *Service not identified*, only when such rows exist. A switch with no box does not
  exist for that plan: `model.shown` is stated over the switches that exist, so the seventh, left off in this browser, makes
  nothing read as filtered on a plan with no such rows (review S2);
- *Discretionary* and *Mandatory* checkboxes;
- the line `model.shown.text`.

**Views** (buttons with `aria-pressed`, not ARIA tabs):

- **Summary** (§8.1 on screen), the TOTAL's Authorized marked as its rows are, and each mark explained under the table (§8).
- **Slide blocks**: each block as a table, with **Copy picture** and **Save picture**, and **Save all pictures (.zip)** at the
  top.
- **O&M**, **Full Fund**, **Initial Spares**, **OPN**: the top table, then each block's tree.
  - Expandable rows are buttons with `aria-expanded`.
  - **Expand to:** PMO / Title / Plan Event / CCaR.
  - The Not Allocated table for the block (§5 as a table: Column, Item, Status, CCaR(s), PMO(s), $M).
- **PMOs**: a picker, then §8.6 on screen.
- **Not Allocated**: the whole `naAll` table, with filters by appropriation, FY and PMO.
  - A choice (the PMO picked on PMOs too) is kept while the switches leave it nothing to show: it stays chosen, offered as
    *(no items shown)* (*(no money shown)* on PMOs), the view says it has nothing that counts with these switches, and it
    comes back when they show it. Only **Clear filters**, or another choice, takes it off (review SEAM-10).
  - The count reads `0 of 12 items, $0.00M` for nothing: never `$-M` (`fmtMText`).
- **Import report**. After a refused import, the refusal comes first, with what that import held; the report held below it is
  then headed as the last import **taken**, before the one refused, never as "the last import" (review F8).
- **What changed** (`diffPulls`), or "Only one pull so far". Each appropriation's section is named by its two pulls; where the
  current pull repeats an earlier one row for row (`sameSince`), it is named by that earlier pull, and says the newest import
  changed nothing. Its list of imports names an import that placed no row as such, never as an empty line, and names two
  imports on one day by their times. It counts **lines** and says what one is (§4.6); each line says what changed in it
  (the amount, its obligated dollars before and after, the money that moved from one month to another, rows that could not
  be read) beside its dollars before and after and its obligated dollars before and after. Where either pull holds rows
  that could not be read, the section says how many, and lists their lines apart.
- **Settings**: the goal table (editable, with *Reset to v12's curves*), Authorized by block ($M, typed through `parseAmount`, and
  blank clears), the special CCaRs, and the budget table with service and lane override selects.

**Behaviour:**

- Every number is `fmtM` / `fmtPct`. Status shows its colour **and** its word.
- Every view states `model.shown.text` when not everything is shown. The Import report and What changed, which show every
  row whatever the switches, head that notice *This view shows every row, whatever the switches*, never *Showing only part
  of the data* (review SCR2-7).
- A picker's accessible name starts with the words beside it: *Expand to (O&M FY2025)* (WCAG 2.5.3, review SCR2-10).
- A change that makes the sticky top taller (its message line, say) never leaves the control the keyboard is on under it:
  the control is scrolled back into view (WCAG 2.4.11, review SCR2-1).
- A box typed in and left with Tab keeps the keyboard's place (WCAG 2.4.3, review B4). Its change comes as the box is
  left, so the page is drawn again only once the keyboard has reached the next control (`ui_schedule`): Settings' boxes, the
  Unfunded and Rack & Stack rank boxes (`ui_ufrRank(e, to, typed)`; a drag or ▲ ▼ Top still draws at once), the Spend Plan
  PDFs' Program title, FM Lead and Description boxes, and SFWG mode's note. Drawn at once, inside the change, the keyboard
  went to the page and the next Tab started at the top. A control the keyboard is on that is drawn again but cannot take it
  (Rack & Stack's ▲ on a line a typed rank has just moved to the top) hands it to the next control after it that can, as
  Tab would. `test/tab-place.test.mjs` (Chromium, the real keyboard) types into each and presses Tab.
- **Printed** (Ctrl+P), every page carries `SP.CUI` at its top and bottom (the page's own margin boxes; the page's two CUI
  lines are printed too, for a browser without them), and a line on paper only says the execution year, Data through, the
  import dates and what is shown, which the top bar, not printed, says on screen (review SCR2-2).
- The marks `†` and `‡` on a TOTAL row's navy are drawn in the header gold, which reads at 4.5:1 there (review SCR2-3).
- **All text from a pull is escaped** (`SP.esc`) wherever it reaches markup. A plan event may be `"><img src=x onerror=…>` or
  contain `</script>`. No inline handler ever carries a value from the data; use event delegation with `data-` attributes.
- A change to a switch, as-of, first FY or a setting rebuilds the model and redraws. Settings changes mark the file unsaved;
  switch changes do not, because they are this browser's view. A setting put back to what the file holds, with nothing but
  settings changed since the file was opened or saved, leaves the file saved (Data through retyped as the month it showed,
  say), and the message says nothing is unsaved (review SCR2-5).
- **No data yet** shows one panel: what to import and how ("Each file is a CCaR export laid out like v12's Raw Data tabs; import
  one file per appropriation, or one file holding all four. Rows are placed by their Budget name.").
- Errors are shown in a message line with the reason, never swallowed.
- A change says what changed: a goal names its curve, its column, the new goal and the old (`OSD goal for O&M, first year,
  Mar, set to 55% (was 50%).`), as an Authorized names its block. A download (the workbook, a picture, the pictures' zip)
  says it was downloaded and ends with `SP.DOWNLOAD_WHERE`.
- **Help** is a short in-page guide: the rules of §4–§5 in plain words, and the differences from v12 (§6). It opens with a
  list of its sections, each a link (§80).

## 10. Slide pictures (`70-pictures.js`)

- **`SP.blockCanvas(block, model)`** draws one slide block, from its title bar through OSD Status (v12's picture region), on a
  canvas of **2000 × 675** px (13.33 × 4.5 in at 150 dpi) with a white background.
  - It uses the same colours and words as §8, with `SP.CUI` in small bold text at the top and bottom.
  - The table is scaled to fit the region's width, and down further if it would not fit its height; it never overflows.
- **`await SP.blockPng(block, model)`** returns a PNG Blob carrying one `pHYs` chunk of 150 dpi (5906 px a metre), so Office
  places it at 13.33 × 4.5 in; without it Office reads 96 dpi and places it at 20.83 × 7.03 in. A browser may re-encode a
  clipboard picture without it, so Copy picture's message says how to size it.
- **`await SP.copyBlockPicture(...)`** writes it to the clipboard (`ClipboardItem`). Where that is refused, it says so and offers
  **Save picture** instead.
- **`await SP.allPicturesZip(model)`** uses `SP.zipFiles`. Each file is named `{Ap} FY{fy}.png`.

## 11. State, saving and opening (`80-store.js`)

**State.**

```js
SP.state = { v:1, tool:'sfcb-spend-plan', savedAt:'ISO'|null, settings, pulls:{current:{om?,ff?,sp?,opn?,unidentified?}, previous:{...}},
             history:[{importedAt, aps:[...], totals:{'om|2026':{approved, obligated}}}], lastImport:{report} }
// a current pull may also carry sameSince:'ISO' (it repeats that pull, row for row); the unidentified rows carry
// importedAt once they have been kept over a later import
```

- **Import** (`SP.applyImport(parsed)`):
  - each appropriation in the import replaces that appropriation's current pull;
  - the replaced pull becomes `previous[ap]`;
  - **a pull the same as the current one, row for row,** leaves `previous[ap]` as it is. The new pull is still current (with
    this import's `importedAt`), and records `sameSince`: the import time of the pull whose rows it repeats. What changed
    names that pull and says the newest import changed nothing;
  - appropriations not in the import keep theirs and say from when (to the minute when that was the same day as this
    import, and to the second when it was the same minute);
  - **the unidentified rows** are replaced by an import that brings some. An import that brings none leaves them while a pull
    the import they came with brought is still current (they then carry that import's `importedAt`), and moves them to
    `previous` once every such pull has been replaced. The message says which;
  - one history entry is added;
  - `asOf` resets to the new default and says so (an import that places no row in an appropriation leaves it);
  - the state is marked unsaved.
- **Before an import replaces anything, it asks** (`window.confirm`), naming the sheet, the rows and dollars, and the pull it
  would replace, when:
  - every row of an appropriation sits on one sheet whose name names other appropriations and not its own (the question reads
    a name as naming O&M by `O&M`, `O & M` or `OM` as a word, Full Fund by `FF` or `Full Fund`, Initial Spares by `Spares`,
    OPN by `OPN`; a name may name several, and one that names a row's own appropriation is never "named for another"; this
    is not the placement rule of §3, which is unchanged); or
  - the new pull has fewer than half the readable rows of the pull on screen it replaces (a misfiled row on a sheet with a
    neutral name, a file cut short, a filtered pull, Amounts saved as formulas without their results).

  Its advice is to correct the Budget, or to take a misfiled row out of the file (its own appropriation's pull is imported
  whole), never to give it a sheet of its own. Cancel changes nothing. OK imports, and the message says what to check.
- **The message line is a warning** (`warn:true`), never a plain success, when a file was refused, the import asked a
  question, or rows count nowhere (unreadable rows, rows whose appropriation is not identified), and when (review C1–C3):
  - rows repeat an earlier row of their pull in every column (§3): `Check: 3 O&M rows ($4,000.00) and 1 Full Fund row
    ($500.00) repeat an earlier row of their pull in every column: they are kept and counted, as two real rows can be alike.
    If rows were pasted in twice, take out the copies and import again (see the Import report).` The dollars are the money
    the copies add;
  - rows were hidden or filtered out in Excel (§3), by appropriation with their dollars, and a BAE report's by count;
  - a Date could not be read: the sentence says how much of each appropriation's pull that puts in No date, and in no month
    (`holding $1,000.00 of O&M’s $4,000.00 (25.00%)`). A pull whose every Date was unread counted its money in the headline
    and in no month, under a plain success.

  Merged cells filled (§3) are said, as a conversion is, and are no warning.
- **The file is the database.** The state lives in `<script id="spState" type="application/json">`, written as `JSON.stringify`
  with **every `<` written as `<`**. Without that, a plan event containing `</script>` truncates the file.
  `SP.savedHtml()` = the page's own HTML with that tag replaced.
- **Capturing the page.**
  - Take `'<!DOCTYPE html>\n' + document.documentElement.outerHTML` at boot, **before** the UI draws.
  - The state tag must be restored to its loaded text.
  - The `#app` contents must be put back to the shell's boot note, so a saved file opens like a fresh one.
- **The version** (review, 5 Dec 2026: "neither your file nor a copy says which build made it"). `SP.VERSION` in `80-store.js`
  is the one stamp: the day the version was built, `YYYY-MM-DD`, with `.2`, `.3` for a second or third the same day, raised on
  every change Brad gets (the README says how). Help says *This is APEX version …* on the line under its title, above the
  guide (so a copy's guide still opens with its note and its list of sections, review I08), in the keeper's page and in a
  view-only copy. The capture carries it in its head, after the program's own marker, as `<meta name="apex-version"
  content="…">` (a file captured with an older one has it written again), so every file the page writes (Save, Save a copy,
  a download, a view-only copy) says the version that wrote it, once, and a text search of a file for `apex-version` finds it.
  The program's text never holds that name whole. It is not the state's format (`v`, §85): every version reads the files of
  every older one. `test/view-only-carry.test.mjs`.
- **Save.**
  - Where the browser has `showOpenFilePicker`, the first Save in a page asks the person to pick **this** file (the dialog says
    so, naming the page's file name).
  - Before writing, it reads that file and checks three things:
    - it carries `<meta name="sfcb-spend-plan"`;
    - its saved state's `savedAt` is the one this page opened with, or null;
    - it is not a different tool.
  - If the file was saved by someone else since, it asks before writing over it, saying when, and whether that save came
    before or after the one this page opened with (or, with none, after the page was opened). A picked file whose name is not
    the page's own is said to be another file, naming both, and is written only after the person says so. The handle is
    remembered for the session in memory.
  - A page that opened a saved plan (or data it refused) is asked before its plan goes into a picked file that holds **no**
    plan: that is not the file it was opened from, but perhaps a copy of the tool of the same name in another folder.
  - A file holding a save **this page wrote** elsewhere (Save a copy…, a download) or **the plan this page took** (an
    imported .html) holds nothing this page lacks: it is not asked about as someone else's save.
  - The data this page could not read at all on opening (its saved JSON does not parse) is written over only after a
    question, and only when the file still holds exactly that data; any other unreadable data is refused.
  - **After a question, or the browser's own write prompt, the file is read again** before it is written. If it changed (a
    colleague saved meanwhile), the checks start again on what it now holds, saying it was saved again; after three changes
    Save stops and writes nothing.
  - **Where writing is refused** (the file window throws, write access is denied, the write fails), Save and Save a copy…
    offer a download instead, after a question. A download leaves the page unsaved (*Downloaded, not in the file yet*).
  - **Save a copy…** uses `showSaveFilePicker` (a new file). A copy given the page's own file name, before the first Save, cannot
    be told from a file of that name elsewhere: the message says so, and the page stays unsaved.
  - Without those APIs, Save downloads the file with its current name. It then says the shared copy is not updated until the
    download is put in its place. The page's own file still lacks the work, so the page stays unsaved (the top bar says it was
    downloaded) and leaving still asks.
  - A download's message names the name asked for, and allows for the browser adding a number when the downloads folder
    already holds it (`… (1).html`): the newest download is the one to put in place.
- **Opening.** The embedded state is loaded and checked: right tool, right `v` (1, or 2 for a plan that holds a start of the
  year, §85), the shapes it reads. A state that fails is not used; the page says why and opens empty.
  - **Rows that count nowhere with no reason given** (review C11). An import stores every row either readable (an FY that is a
    whole year, an Amount in whole cents) or with `bad` saying why not, and has since the first build. A stored row that is
    neither was changed after it was imported (by hand, or by a tool that rewrote the file): the check takes it, and every
    figure leaves it out. The plan still opens (and a file earlier builds opened opens as it did), nothing is mended, and the
    opening message (`SP.storeInit`, `warn:true`) says, as a warning, how many such rows each current pull and each earlier
    pull kept for What changed holds, that they count in no figure, and to import that pull again. Taking a plan from an
    `.html` file (`SP.takePlan`) says the same.
- **Leaving.** `beforeunload` asks when there are unsaved changes.
- **Preferences** (`localStorage`, `sfcbsp.view`) hold only the switches. They are wrapped in try/catch, and the page works
  without them.

## 12. Tests (`test/*.test.mjs`, run by `node scope/test/run-all.mjs`)

- **`test/fixture/make_fixture.py`** (builder A2, Python plus openpyxl, deterministic with `--seed`) writes into a directory it is
  given:
  - `pull-all.xlsx`: four sheets named like v12's raw tabs, each with v12's title row on row 1 and the header on row 2;
  - `pull-om.xlsx`: one sheet named `Report`, header on row 1, columns in a **different order** with one extra column;
  - `pull-ff.csv`.
- **The data is synthetic, about 600 rows.** Every value is invented, shaped like CCaR's, and covers every case this contract
  names:
  - cents and negatives;
  - `'$0.00'` text and `'(1,234.56)'` text;
  - leading and trailing spaces;
  - case variants of a title and a plan event;
  - plan events over 80 characters;
  - every status, including Unprogrammed, Forecast, blank and an unknown text;
  - budget names for every service, a Navy OPN line, a Navy APN CONG line, a Mandatory line and a name no rule knows;
  - rows in Prior, every month, Next and No date;
  - FY2024 rows, so they fall before `firstFY`;
  - FY `'FY26'` as text;
  - an unreadable amount;
  - a sheet with no header;
  - both special CCaRs;
  - a PMO not in the list, and a blank PMO;
  - an executed row dated after the as-of month;
  - a title holding `<b>&"'`, and a plan event holding `</script>` and `"><img src=x onerror=alert(1)>`.
- **`test/fixture/oracle.py`** (builder A2) computes, **from the fixture files alone and never from the tool's code**, everything
  §4–§5 define, for given settings and switches. It writes `expected.json`:

```json
{ "asOf":"2026-10", "E":2027, "firstFY":2025,
  "blocks": { "om|2026": { "approved":c, "unprog":c, "obligated":c, "authorized":c, "oblPct":x|null, "goal":x|null,
      "delta":x|null, "status":"green"|...|null, "execAfterAsOf":c,
      "cols":{"prior":c,"m1":c,…,"m12":c,"next":c,"nodate":c}, "cum":{…}, "obl":{"prior":[v,"actual"],…},
      "goalC":{…}, "statusC":{…},
      "pmos":{"<pmo label>":{"total":c,"cols":{…}}}, "titles":{"<pmo label>|<title label>":c},
      "na":[["m4","na","PE:<key>",c,"<label>"], …] } },
  "summary":{"approved":c,"obligated":c,"authorized":c},
  "pmoTabs":{"<pmo label>":{"om|2026":{"approved":c,"obligated":c}}},
  "excluded":{"beforeFirst":c,"unidentified":c,"unreadableRows":n},
  "rowsByAp":{"om":n,…} }
```

  Here `c` is integer cents, and `na` lists `[colId, statusGroup, itemKey, cents, label]` in §5 order.
- **Two generations.**
  - The fixture also writes `gen2/pull-om.xlsx` and `gen2/pull-ff.csv`: a later pull of O&M and Full Fund with changed amounts,
    a new CCaR, a plan event gone, a CCaR moved to another PMO, and a new budget name. Its Full Fund pull writes four dates
    as `3/31/27`, `3-Feb-26`, `May 31, 2027` and `2027/1/31` (review C2), in gen2 alone: gen1 is what the tests comparing
    this page with an earlier build import, and no earlier build reads those forms.
  - Importing `pull-all.xlsx`, then gen2, leaves O&M and Full Fund from gen2, and Initial Spares and OPN from the first import.
    The first import's O&M and Full Fund become `previous`.
  - Gen1's `pull-om.xlsx` and `pull-ff.csv` hold the **same rows** as `pull-all.xlsx`'s O&M and FF tabs, in other layouts. Imported
    with `pull-all.xlsx`'s Spares and OPN, they must give the same model as `pull-all.xlsx` alone: the layout-independence check.
- **Scenarios** the oracle runs:
  - `all` (every switch on, asOf `2026-10`, firstFY 2025);
  - `usaf-off`;
  - `mand-only`;
  - `asof-2026-03` (its E is 2026);
  - `first-2024`;
  - `gen2` (the state after both imports, every switch on, asOf `2026-10`). It adds `"diff"`: per appropriation in both pulls,
    `approved` and `obligated` before and after by `ap|fy`, `ccarsNew`, `ccarsGone` (normalised keys) and `pmoMoves`
    (`[ccarKey, fromPmoLabel, toPmoLabel]`).
- **Each module's builder writes the tests for that module.** The engine test compares `buildModel` to `expected.json` for every
  scenario, value for value. The export test compares the workbook, read back through openpyxl, to the same file.
- **A check must be able to fail.** For each test file, its builder shows one planted mistake failing it: change one line,
  run, see the failure, put it back, and say which in the final report.

## 13. The v12 proof (integration only; never committed: it uses the real workbook)

Import the real `wb.xlsx` into the tool with asOf `2026-04` and firstFY `2024`. Then:

1. **Against the oracle.** Run the oracle on the same raw tabs and compare every figure. They must agree exactly.
2. **Against v12's own cached values.** Compare every Summary, appropriation-tab, PMO-tab and slide figure. Every difference must
   be explained by an item of §6, with its dollars. One that is not is a defect, in the tool or in this contract.

Write the result to the scratchpad (`.../scratchpad/wb/v12-proof.md`).

## 14. The BAE report: Approved and Authorized from the budgets (Brad, 10 Nov 2026)

Brad asked on 10 Nov 2026 to pull in a second report beside the CCaR pull: the BAE report of budgets (*Report__BAE_ALL_Services_
USAF_and_DoN_<date>.xlsx*), which gives each budget's Approved and Authorized amount by FY. His answers, given that day:

1. **Scope.** A block's figures add up the report's **sustainment budgets by name**: every budget whose name places it in O&M,
   Full Fund, Initial Spares or OPN by the pull's own rule (§3, `SP.apOfBudget`), **except Full Fund Flyaway** (aircraft
   production). Advance Procurement, Modifications, RDT&E and squadron budgets name no appropriation and are out.
2. **Approved** in the stoplight tables is **the report's Approved**, not the CCaR plan total.
3. **Obl %, Unobligated and the status** are measured against **Approved** (now the report's), as v12 measured them.
4. **PMO rows** take Approved and Authorized from **the budgets whose name ends in that PMO** (`… Discretionary AV`). *Replaced on 11 Nov 2026 by §16: by the PMO's plan
   events.*
5. **Partial years:** the report's Approved is used on every block it covers, and a block whose CCaR plan is under half of it
   is **flagged** (the Summary's notes, the Import report), never hidden.
6. **Slide blocks stay on the plan:** the slide blocks, and the totals band under every tree (§8.3–8.6), keep measuring the
   CCaR plan by month, as they do now.
7. **PMO Obligated** is counted **by the budget's PMO** too, so a PMO row's Approved, Authorized, Obligated and Obl % measure
   the same money. *Replaced on 11 Nov 2026 by §16: by the PMO column, as the tree counts it.*
8. **A typed Authorized wins** over the report for its block, marked as entered; clearing it goes back to the report's.

The rest of this section is the lead's reading of those answers. Where the sections above say "Approved", read this section
first: **with no BAE report loaded, nothing in §1–§13 changes**, and every existing check must still pass unchanged.

### 14.1 Reading the report (`30-import.js`)

- **It comes in through the same Import button**, alone or with pull files. A sheet is a **BAE report sheet** when a header row
  within its first 15 rows holds all of `Budget Name`, `Budget FY Numeric` (or `Budget FY`), `Budget Approved Amount` and
  `Budget Authorized Amount`, compared by `normKey` after a trailing unit in parentheses is taken off (`Budget Approved Amount
  ($M)` matches). A sheet that is neither a pull sheet nor a report sheet is ignored as now. A sheet that is both is a report
  sheet.
- **One report per import.** Two report sheets in one import (in one file or two) refuse the whole import, naming both, as two
  sheets of one appropriation do (§3). Nothing changes.
- **Every column is kept**, in the file's order, as the pull keeps its extras: the raw sheet (§14.6) writes them back.
- **A re-imported export** (review I4-1). This tool's `BAE Report` sheet (§14.6) ends with its own *Appropriation*, *Service*,
  *Lane*, *PMO* and *Counted*, worked out again on every load. As for a raw data sheet's four (§3), the **last** column of
  each of those names, when all five are there in that order, is read as nothing and noted (the sheet's line and the BAE
  section say so); the five in another order, or one alone, are the report's own and kept. Kept as the report's, they came
  back on the next export beside the fresh five, frozen at the old switches, and the report read as a different one.
- **Amounts are dollars.** The report's cells hold dollars and show them as $M through a number format (`$#,##0.000,,`), so the
  header's "($M)" describes the display, not the value. A number cell is read as dollars, to the cent, through `parseAmount`
  exactly as a pull's Amount is (§2: from the 15 significant digits Excel shows, half away from zero). It was
  `Math.round(v*100)`, which rounds a half cent toward +infinity on the float's binary: 1.005 read $1.00 here and $1.01 in the
  pull, −0.005 read $0.00 and −$0.01 (review C9).
  - A text amount that `parseAmount` reads as zero (`$0.000`, the report's own zero, or Excel's accounting dash `$ -`) is 0,
    and counted as a conversion.
  - Any other text amount makes the row **unreadable** (its unit cannot be known): kept, named in the report, counted nowhere.
  - **A report whose every non-zero amount is under $100,000** is refused: real budgets of that size would mean the figures were
    exported in $M, and reading them as dollars would understate every figure a millionfold. The message says so.
- **FY** is read as the pull's FY is (§3). A row whose FY or either amount cannot be read is unreadable.
- **The report's own total row** is a row with no Budget Name and no FY that holds amounts, after the last budget row. It is
  never counted. Its figures are checked against the sum of the readable rows (to within $1 each, since it is a sum of
  floating-point dollars) and the Import report says *agrees* or by how much it differs. Any other row with no Budget Name is
  unreadable. Rows blank in all four required columns are skipped and counted.
- **The report's date** is read from its file name when it ends `_YYYY-MM-DD_HHMMSS` (`…2026-01-31_120000.xlsx` →
  `2026-01-31 12:00`), else none; the import time is kept too.
- `SP.parseFiles` returns `{pulls, bae, report}`; `bae` is `null` or
  `{headers:[...], cols:[the four headers read], rows:[{c:[name, fy, approvedCents, authorizedCents], x:{header: value},
  src:[fileIndex, sheet, rowNo], bad?:[...]}], file, sheet, stamp:'YYYY-MM-DD HH:MM'|null, total:{approved, authorized,
  rowNo}|null}`. A stored report without `cols` (one saved by hand or another version) has its four found among its headers
  by the rule above, else by their names here (`SP.baeCols`), wherever a product reads them (review I4-7). The report's
  `bae` part lists the file and sheet, rows read and skipped, the conversions, the unreadable rows in full and the total check.
- **A report with no readable row** is refused by name; nothing changes.

### 14.2 What a budget row means (`40-engine.js`, `SP.baeDerive(row, settings)`)

Recomputed on every load, like `deriveRow`, so a rule fix applies to an old report:

- **`ap`** = `SP.apOfBudget(name)` (the §3 Budget rule; no sheet name is ever used for a report row).
- **`scope`**: `'flyaway'` when the name holds the word `Flyaway`; else `'noap'` when `ap` is null; else `'obbba'` when the row
  is FY2025 OBBBA funding (§15); else `'in'`.
- **`svc`** and **`lane`**: the budget table's override for that name (`settings.budgets[normKey(name)]`, §3), else
  `SP.svcRule(name)` and `SP.laneRule(name)`, exactly as for a pull row. So the switches reach the report's figures, and an
  override set for a budget moves its pull rows and its report row together.
- **`pmo`** (the **budget's PMO**, `SP.budgetPmo(name, model)`): the last word of the trimmed name, compared without case
  against each PMO's code (§4.6: the text in a PMO label's parentheses) of `SP.PMO_ORDER` and of every PMO in the pull. A match
  is that PMO; anything else (`CAM`, `SUPT`, `Initial`, `CV`, `Non-PMO`) is `(no PMO)`.
- **Counts** when it is readable, `scope:'in'`, `fy >= firstFY`, and the switches show its service and lane (§4.3).
- Every **pull row** also gets `bpmo`, the budget's PMO of its Budget by the same function, for rule 7.

### 14.3 A block's figures with a report loaded (`40-engine.js`)

`SP.buildModel(pulls, settings, view, bae)`: `bae` is the loaded report (`SP.state.bae.current`) or null/absent. With none,
the model is exactly §4's (every field below takes its no-report value).

- **Blocks are still the pull's** (§4.6): every `(ap, fy)`, `fy >= firstFY`, with a row in the pull. A report never adds a block.
- A block is **covered** when the report holds at least one readable `scope:'in'` row for its `ap` and `fy`, whatever the
  switches.
- **`planned`** (new) = the sum of the block's counted rows: what `approved` was in §4.5.
- **`approved`** = covered ? the sum of the block's counting report rows' Approved : `planned`. **`approvedSrc`** = `'report'`
  or `'plan'`.
- **`authorized`**: entered (`settings.authorized`) → that, `authorizedSrc:'entered'`; else covered → the sum of the counting
  report rows' Authorized, `'report'`; else `approved`, `'approved'`. `authorizedEntered` stays (true iff entered).
- **`obligated`** is unchanged (§4.5). **`unobligated`** = `approved − obligated`. **`oblPct`** = `obligated / approved` (null
  when approved is 0); `goal`, `delta`, `status` as §4.5, on that `oblPct`.
- **The slide figures stay on the plan** (rule 6). Every per-column figure is §4.5's with `planned` where it says approved:
  `obl[c].v` divides by `planned`; and `slide = {basis: planned, oblPct: obligated/planned|null, goal, delta, status}` is
  what a slide block's and a totals band's **Total column** prints (Obligation %, OSD Goal %, OSD Status). With no report,
  `slide.oblPct === oblPct` and nothing on a slide moves.
- **`planShort`** (new, rule 5) = covered and `approved > 0` and `planned < approved / 2`.
- **`offReport`** (review M4-6) = on a covered block, its counted pull rows whose Budget the report's Approved can never hold,
  since no report row of that name counts (§14.2): no Budget at all (`'blank'`), the word `Flyaway` (`'flyaway'`), or a name
  `SP.apOfBudget` places nowhere, the pull having placed the row by its sheet (`'noap'`). `{planned, obligated, budgets:[{key,
  name, kind, rows, planned, obligated}]}`: one entry per budget (`normKey`; every row with no Budget is one entry), first
  spelling, in row order, an entry with no money left out; `null` when there is none, and on a block the report does not
  cover (its Approved is its plan). Nothing moves: `planned` and `obligated` keep these rows (§4.5), Approved never holds them.
  They are named (§14.5), because otherwise Obl % reads, say, 280% *On track* with no word that its numerator holds production
  money its denominator leaves out.
- **Totals** (`aps[].total`, `summary.total`) add `approved`, `planned`, `authorized`, `obligated`, `unobligated`; `oblPct` =
  obligated / approved.

### 14.4 PMO rows with a report loaded (rules 4 and 7)

**Replaced by §16 (Brad, 11 Nov 2026) for every block the report covers.** A PMO row there is built from the PMO's plan
events, and the sentences under the tab are §16.2's. What follows stands for a block the report does not cover, for the typed
Authorized, the `offObligated` line, the strip and `SP.pmoTabLines`; the rest is kept as the record of the rule replaced.

For a covered block, a PMO's stoplight row (`pmos[].rows`, the PMO tab's table) is **the budgets' figures for that PMO**:

- `approved` and `authorized` = the counting report rows of that block whose budget's PMO is this PMO;
- `obligated` = the block's counted `exec` rows whose **`bpmo`** is this PMO (not their PMO column); `offObligated` (review
  M4-6) = the part of it on budgets the report's Approved can never hold (§14.3 `offReport`), 0 when none or not covered;
- `unobligated`, `oblPct`, `goal`, `delta`, `status` as for a block; `basis:'budget'`.

For a block the report does not cover (or with no report), the row is §4.6's: Approved = that PMO's planned rows by their PMO
column, Obligated by the PMO column, Authorized = Approved (`†`); `basis:'row'`.

- A typed Authorized is for the appropriation and FY as a whole and is never split to PMOs: PMO rows of a covered block keep
  the report's figure, and the PMO tab says so under its table when any such block is shown.
- **Which PMOs have a row in a block:** every PMO with a pull row in it, and, for a covered block, every PMO with a counting
  report row or an `exec` row by `bpmo` in it. `(no PMO)` is a PMO like any other. A PMO tab exists for every PMO with a row.
- The PMO tab's detail below its table (each block's tree and totals band) is unchanged: rows by their PMO column, on the plan.
  Its strip (§8.6 item 3) prints the stoplight row's figures for that block, each with the mark that row carries (§14.5: §
  and † on a block the report does not cover), on the screen and in the workbook alike (`SP.pmoStrip`; review M4-5, P4-5: the
  screen printed the figures with no mark). With a report loaded, the tab says under its table:
  *Approved, Authorized and Obligated count the budgets whose name ends in this PMO's code ({code}); the detail below lists
  rows by their own PMO.* `(no PMO)` has no code (§4.6 would read `no PMO` out of its label, which no budget ends in), so it
  says instead what its row counts, §14.2's *anything else* (review M4-3): *Approved, Authorized and Obligated count the
  budgets whose name does not end in any PMO's code, which no other PMO's tab counts; the detail below lists rows by their
  own PMO.*
- Where a row on the budgets has `offObligated`, the tab also says, after that sentence: *Obligated includes money executed
  on budgets the BAE report's Approved leaves out (Flyaway (production), a budget that names no appropriation, or no Budget at
  all): {Appropriation FYyyyy $X.XXM; …}. Obl % there counts it against an Approved that does not.* (review M4-6)
- **One source for the lines under a PMO tab's table** (integration): `SP.pmoTabLines(pmo, model)` gives them, in order, to the
  screen and the workbook alike. With no report it is §8.6's one note. With one it is `SP.pmoTabNotes`' lines (the sentence
  above, and the typed-Authorized line), then §8.6's note narrowed to the rows it is still true of, *Authorized is entered by
  appropriation and FY; where the BAE report has no figure for a block, its PMO row shows Approved.*, only when the tab
  shows such a row.

### 14.5 Marks, labels and notes

- **`§` on Approved** (new): *Approved is the CCaR plan: the BAE report has no figure for this block.* Only with a report loaded,
  on a block (or a PMO row of a block) the report does not cover. A TOTAL carries it when a row does (`SP.authMarks` grows a
  third flag, `sect`).
- **`†`** now reads: *Authorized was neither entered nor in the BAE report; Approved is shown in its place (on a total, for the
  rows marked †).* (With no report loaded, the old words.) **`‡`** is only ever on an entered figure, and with a report
  loaded it is on **every** entered figure, whatever the switches (answer 8: *marked as entered*; review I4-4): line 2 says
  Authorized is the report's, so an entered figure left unmarked with every switch on read as the report's. Its words with a
  report: *Authorized as entered, for the appropriation and FY as a whole: it is used in place of the BAE report's figure,
  where the report has one, and covers every service and lane, whatever the switches show.* With no report, §8's rule and
  words. A report figure follows the switches exactly and is never marked.
- **The Summary's line 2** with a report loaded: `Data through {Mon}-{YYYY} | Approved, Authorized = BAE report of
  {stamp or import day} (sustainment budgets) | Obligated = CCaR status "Actual Execution" | Unobligated = Approved -
  Obligated | Delta = Obl% - OSD%`. With none, §8.1's.
- **`SP.oblLabel`** reads `Obligation %  (CCaR plan X; …)` on a covered block and `Obligation %  (Approved X; …)` otherwise, X
  being `planned` in both (a slide block measures the plan).
- **The Summary's notes** add, each only when it applies:
  - the report: its date, the budgets counted, and those left out by kind (Flyaway, naming no appropriation, unreadable), with
    the total-row check;
  - each `planShort` block: *O&M FY2025: the CCaR plan ($12.34M) is 4% of the BAE report's Approved ($345.67M); Obl % is
    measured against the report's figure.* The percent is rounded to a whole one, as the example rounds 3.57%, except that a
    block flagged as under half is never said to be 50% of it: a plan from 49.5% up to half reads *under 50%*
    (`SP.planShortPct`, used by the Import report's line for the block too; review P4-9);
  - each block with an `offReport` (review M4-6): *Full Fund FY2026: the CCaR plan counts $105.75M on 1 Flyaway (production)
    budget, 1 budget that names no appropriation and 2 rows with no Budget, which the BAE report's Approved leaves out;
    $102.70M of it is obligated, so Obligated and Obl % count money that Approved does not. See the Import report.* (with
    nothing obligated: *…leaves out, so the plan counts money that Approved does not. See the Import report.*);
  - each `(ap, fy)` with `firstFY <= fy <= E` the report holds counting money for and the pull has no block: named with its
    Approved and Authorized (no block is added: §14.3);
  - the blocks the report does not cover (`§`).
  - The note *Unprogrammed money is counted in Approved* reads *in the CCaR plan* on a covered block.
- `model.bae` (new): `{present, file, stamp, importedAt, rows:{in, flyaway, noap, bad}, cents:{approved, authorized} (in
  scope, every FY, no switches), total:{ok, diff}|null, uncovered:[{ap, fy}], noBlock:[{ap, fy, approved, authorized}],
  planShort:[{ap, fy, planned, approved}], pullOnly:[budget names counted in the pull, of an in-scope appropriation, with no
  report row], reportOnly:[in-scope budget names with non-zero money for firstFY..E and no pull row], offReport:[{ap, fy,
  planned, obligated, budgets}] (§14.3, each block that has one, in model order)}`, names compared by `normKey`.

### 14.6 The products

- **Summary, appropriation sheets, PMO tabs, the screens:** the figures of §14.3–14.4, the marks of §14.5, a line for each mark
  used. The slide blocks, the trees' totals bands and the pictures are on the plan (only the label word changes).
  - An appropriation's title (§8.3), on its view and its sheet alike (`SP.apTitle`), names the report beside the pull:
    `F-35 Sustainment {Ap} - Spend Plan & FY Summary (from the CCaR pull imported {YYYY-MM-DD} and the BAE report {of})`, `{of}`
    being `model.bae.of` (*of {stamp or import day}*). Its table is the report's figures, and "from the CCaR pull" alone sat
    over a table that disagreed with the pull's own Monthly Totals with nothing to say why (review BP4-1, P4-6). A view with
    no table (no block for that appropriation) names no report.
  - The Slide blocks view and the `Slide Snapshots` sheet (a line under line 3) say once, in the same words
    (`SP.SLIDES_PLAN_NOTE`), that the blocks measure the CCaR plan while the Summary's Approved is the report's (review P4-6).
- **`BAE Report` sheet** (new, after `OPN Raw Data`): every row of the report in file order, every column as the file has
  them, amounts in dollars (`#,##0.00`), then *Appropriation*, *Service*, *Lane*, *PMO* and *Counted* (*Yes*, or why not:
  *Flyaway (production)*, *Names no appropriation*, *Before the first FY*, *Could not be read*, *Switch off*). Freeze row 1.
- **`Import Report` sheet and view:** a BAE section: file, sheet, stamp, rows read and skipped, conversions, unreadable rows,
  the total check, rows by scope, in-scope Approved and Authorized by appropriation and FY, the budgets of the pull with no
  report row, the report's in-scope budgets with money and no pull row, and last (review M4-6) *Budgets the CCaR pull counts
  on a block the BAE report covers, which its Approved leaves out*: each `offReport` budget with its block, its kind
  (*Flyaway (production)*, *Names no appropriation*, *No Budget*), its plan and its obligations, or *none*.
  - Three of those take the switches (§14.8): the `planShort` blocks, the pull's budgets with no report row and the
    `offReport` budgets. When the switches hide something each says so where it is (review P4-4, §4.3): on the sheet its line
    reads *…, with the switches as they are ({shown text}): N.*; on the view a note under each list, the remark beside a
    flagged block in the table by appropriation and FY reads *(with the switches as they are, the CCaR plan is under half the
    block's Approved)*, and the heading of §9 adds *, except the BAE report's lists that say they are counted with the
    switches as they are*. Under that heading the view had said it covered every row while a switch moved its flags.
  - With no pull on screen (*No data yet*, §9) no view is drawn, yet the import's message sends the reader to the Import
    report: that panel then draws the report's own lines (file, rows, conversions, unreadable rows, the total check) under
    *Import report* (review I4-5, BP4-7).
- **`Settings` sheet and view:** the report (file, date, imported), and the Authorized table as *Block, Typed, BAE report,
  Used*: typing a figure sets the block's override; blank clears it back to the report's. *Used* carries the mark every
  table prints beside that Authorized (`SP.authMark`: ‡ typed, † Approved standing in; never §, the table has no Approved
  column), with a line for each mark used under the table, on the view and on the sheet (review P4-7: the sheet printed it
  plain under a note that promised marks). The sheet's switches heading adds, with a report, *and what the Summary's note and
  the Import Report say of the BAE report as a whole* to what covers every service and lane (review P4-8).
- **What changed:** when a report replaced another, a section *BAE report: {old} → {new}* with Approved and Authorized before
  and after per `(ap, fy)` (in scope, every row, no switches) and the budgets new, gone and changed, largest change first
  (`SP.diffBae(prev, cur, settings)`). A row that could not be read counts in no figure but keeps its budget in its report,
  so it never makes one new or gone; as a pull's lines are (§4.6, review M1), a budget with such a row on either side is in
  none of the three lists but **listed apart** (`budgetsUnread`, with `unread: [before, after]` row counts) when it is in one
  report only, its figures moved or its count of such rows did, and the section says how many in-scope rows each report
  could not read (`unread: [before, after]`). Listed as changed, a budget whose one Authorized cell turned to text read as cut
  to $0, its readable Approved included (review I4-3).
  - **A pull's own section** (§9) compares the pulls (`SP.diffPulls`: every row, no switches), so its figure is the CCaR plan.
    With a report loaded it is **named so**: the All FYs row reads *CCaR plan*, the FY columns *CCaR plan before* and *CCaR
    plan after*, and the view says once, above the sections: *A BAE report is loaded, so Approved on the other views is the BAE
    report’s (the CCaR plan only on a block the report has no figure for, marked §). Each pull’s section below compares the two
    pulls themselves, every row whatever the switches, so its figures are the CCaR plan, and are named so. What changed in the
    BAE report is in its own section at the end.* Headed *Approved*, O&M FY2026 read the plan (423.70) under the word the
    Summary and the BAE section print as the report's (520.28), one word for two figures (review P4-2). With no report the
    words are §9's, unchanged.

### 14.7 State and saving (`80-store.js`)

- `SP.state.bae = {current: Bae|null, previous: Bae|null}` (Bae = `parseFiles`' `bae` plus `importedAt`). A file saved before
  this section has none and opens as `{current:null, previous:null}`; the opening check reads its shape when present.
- **An import with a report** replaces the current report whole (it covers every appropriation); the replaced one becomes
  `previous`. One identical row for row keeps `previous` and records `sameSince`, as a pull does. It **asks first** when the new
  report has fewer than half the readable rows of the one on screen. It never touches a pull, and an import holding only a
  report leaves `asOf` alone. The history entry records it (`bae:{rows, approved, authorized}`), and What changed's list of
  imports names it (*BAE report*).
- The message line names the report, its date and **the rows counted**, and is a warning when rows could not be read: counted
  as §14.2 counts them, under the page's First FY (on a page with no settings yet, the one a first pull gives it) and the
  switches, by the model's own judgement of each row (`SP.baeTally`), then the rest by why (Flyaway, naming no appropriation,
  before the First FY, switched off, could not be read). It names no dollar figure: the readable rows' money over the whole
  report, Flyaway, RDT&E and years before First FY included, matched nothing a table shows (review I4-6).

### 14.8 Tests

- The fixture writes a synthetic `bae.xlsx` (and `gen2/bae.xlsx`) shaped like the real report (its 28 headers, amounts in dollars
  with the `$#,##0.000,,` format, `$0.000` text zeros, a total row), covering: budgets the fixture's pull uses; Flyaway rows;
  names that place no appropriation; a budget the pull does not use, with money; a pull budget the report lacks; every
  service and both lanes; a budget whose PMO code differs from its rows' PMO column; a budget with no PMO code; a block the
  report does not cover; an `(ap, fy)` with report money and no block; an unreadable amount; a planShort block.
- The oracle computes §14.2–14.5 from the fixture alone, for the scenarios `bae-all`, `bae-usaf-off`, `bae-mand-only`,
  `bae-entered` (a typed Authorized on a covered block, switches off on another run) and `bae-gen2` (with `diffBae`). Every
  existing scenario keeps its exact expected output.
- **The scenarios**, each importing `pull-all.xlsx` with `bae.xlsx` (a report is known by its headers, never its name), asOf
  `2026-10`, firstFY 2025, unless said: `bae-all`; `bae-usaf-off` (USAF off); `bae-mand-only`; `bae-entered` (Authorized typed
  for `om|2026`, covered, and `sp|2025`, not covered: `{"om|2026": 39876543210, "sp|2025": 8000000000}`); `bae-entered-off`
  (the same, with USN (USN CV) off); `bae-asof-2027-10` (E = 2028: every appropriation's pull ends at FY2027, so only here does
  the report hold money for an `(ap, fy)` with no block); `bae-gen2` (that import, then `gen2/pull-om.xlsx`, `gen2/pull-ff.csv`
  and `gen2/bae.xlsx`). `input.authorized` records the typed figures.
- **What a report adds to expected.json** (only when one is loaded; `c` integer cents, `x` a ratio). Every §12 key stays, and:

```json
{ "blocks": { "om|2026": { "planned":c, "approved":c, "approvedSrc":"report"|"plan", "covered":bool,
      "authorized":c, "authorizedSrc":"entered"|"report"|"approved", "authorizedEntered":bool,
      "unobligated":c, "oblPct":x|null, "delta":x|null, "status":…,          // on the report's Approved (§14.3)
      "slide":{"basis":c, "oblPct":x|null, "goal":x|null, "delta":x|null, "status":…},   // on the plan, as §12's were
      "planShort":bool, "marks":{"sect":bool, "dagger":bool, "ddagger":bool},
      "…": "cols, cum, obl, goalC, statusC, pmos, titles, pes, ccars and na are §12's, on the plan, unchanged" } },
  "pmoTabs": {"<PMO label>": {"om|2026": {"approved":c, "authorized":c, "obligated":c, "unobligated":c, "oblPct":x|null,
      "goal":x|null, "delta":x|null, "status":…, "basis":"budget"|"row", "sect":bool, "offObligated":c,
      "planned":c, "unprog":c, "execAfterAsOf":c, "cols":{…}, "na":[…]}}},     // the last five: the detail, by the PMO column
  "aps": {"om": {"approved":c, "planned":c, "authorized":c, "obligated":c, "unobligated":c, "oblPct":x|null, "marks":{…}}},
  "summary": {"…the same…", "unprog":c},
  "bae": { "present":true, "file", "sheet", "stamp":"YYYY-MM-DD HH:MM"|null, "headerRow":n,
      "rows":{"in":n, "flyaway":n, "noap":n, "bad":n}, "skipped":n, "conversions":{"approved":n, "authorized":n},
      "cents":{"approved":c, "authorized":c}, "byBlock":{"om|2026":{"approved":c, "authorized":c}},
      "total":{"ok":bool, "diff":{"approved":c, "authorized":c}}|null, "totalRow":{"approved":c, "authorized":c, "rowNo":n}|null,
      "uncovered":[{"ap","fy"}], "noBlock":[{"ap","fy","approved":c,"authorized":c}], "planShort":[{"ap","fy","planned":c,"approved":c}],
      "pullOnly":[normKey], "reportOnly":[normKey], "unreadable":[{"rowNo","name","bad":[…]}],
      "offReport":[{"ap","fy","planned":c,"obligated":c,"budgets":[{"key","name","kind","rows":n,"planned":c,"obligated":c}]}],
      "counted":[[rowNo, "Yes"|"<why not, §14.6>"]],
      "budgets":{"<normKey>":{"name","ap","scope","svc","lane","pmo":"<PMO label>"}}, "pullBudgetPmo":{"<normKey>":"<PMO label>"} },
  "diffBae": { "byBlock":{"om|2026":{"approved":[before, after], "authorized":[before, after]}},   // bae-gen2 only
      "unread":[before, after],
      "budgetsNew"|"budgetsGone"|"budgetsChanged":[{"key", "name", "size":c, "approved":[b, a], "authorized":[b, a],
      "byFy":{"2026":{"approved":[b, a], "authorized":[b, a]}}}],
      "budgetsUnread":[{"…the same…", "unread":[b, a]}] } }
```

  - `byBlock`, `cents`, `rows`, `reportOnly` and `diffBae` take no switches; `noBlock`, `planShort`, `pullOnly`, `offReport`
    and `counted` do.
  - `total.diff` is the total row less the readable rows. `rowNo` is the sheet's row. Lists keep model order: appropriations
    as `SP.APS`, then FY. `pullOnly` and `reportOnly` hold sorted `normKey`s. Each `diffBae` list is largest `size` first.
  - Where §14 leaves a choice, the oracle's reading is marked `READING:` in `oracle.py`.
- A check must be able to fail (§12), and every new check is shown failing on the code before it.

## 15. FY2025 OBBBA funding is left out (Brad, 11 Nov 2026)

Shown that O&M FY2025 read *Behind* at about 1.5% against the BAE report's Approved, because the real pull's O&M FY2025 holds
nothing but OBBBA budgets, Brad answered: *"Just leave FY25 OBBBA funding out. Although it's active technically, it's not a
reporting year."* This replaces his 9 Nov answer on OBBBA. It holds with or without a BAE report.

### 15.1 The rule

*Replaced on 11 Nov 2026 by §17: the rule is for O&M only, and a report row marked OBBBA in Budget Flex 02 is FY2025 O&M OBBBA
funding too.*

- A row is **FY2025 OBBBA funding** when its budget name (a pull row's `Budget`, a report row's `Budget Name`) holds the word
  `OBBBA` as a whole word, in any case (`/\bOBBBA\b/i`), **and** its FY is 2025 (`SP.OBBBA_FY = 2025`). One predicate,
  `SP.isObbba25(name, fy)`, used by every reader; nothing else spells the rule.
- An OBBBA budget of any other FY is an ordinary row. A name where `OBBBA` is part of a longer word (`NOBBBAX`) is ordinary.
- It is a **fixed rule, not a setting**. It is stated in Help and the README always, and in Settings (view and sheet), the
  Summary's notes and the Import report whenever a row it leaves out is loaded.
- **With no FY2025 OBBBA row loaded, nothing changes**: every model, view and sheet is byte-identical to the build before §15
  (Help and the README excepted, which state the rule). Every existing scenario keeps its exact expected output. Two words
  for exactly one row were corrected in the same review, with or without such a row: the Summary's note on rows whose
  appropriation is not identified says *1 row (…) carries* (review P5-9), and the Import report's *of them, 1 row before
  FY{firstFY} counts nowhere*; with any other count, they read as before.

### 15.2 Pull rows

- **§4.3's condition 4.** It is checked after condition 3, so a row before First FY (First FY 2026, say) is *before the First
  FY*, not OBBBA: each row is set aside for the first condition it fails, in §4.3's order.
- **Treated as a row before First FY is.** It counts in no figure, block, tree, column, slide block, picture, Not Allocated
  item, PMO row or PMO tab, whatever the switches show. It **names no block**: an `(ap, fy)` whose only rows are FY2025 OBBBA
  funding has no block, as one before First FY has none. An unreadable row whose FY reads 2025 and whose Budget names OBBBA
  names no block either (§4.6 lets an unreadable row name its block; this one would be left out if it read). Wherever rows
  before First FY still appear, these appear too, unchanged: the raw data sheets (every row), and `SP.diffPulls`, which
  compares the pulls themselves.
- **The model** carries them as `M.excluded.obbba = {rows, cents, obligated, blocks:[{ap, fy, rows, cents, obligated}],
  budgets:[{key, name, ap, rows, cents, obligated}]}`, whatever the switches. `cents` is the sum of their amounts (the plan they
  would have added), `obligated` the part whose status is Actual Execution (§4.5's rule). `blocks` is in model order;
  `budgets` one per budget (`normKey`), first spelling, in row order. With none it is `{rows:0, cents:0, obligated:0, blocks:[],
  budgets:[]}`.
- They take no part in §14's lists: a budget whose only counted rows were FY2025 OBBBA funding is not in `pullOnly` and has no
  `offReport` entry.

### 15.3 Report rows

- `SP.baeDerive` gives such a row `scope:'obbba'` (§14.2): after `'flyaway'` and `'noap'`, before `'in'`. It never counts and
  never makes a block *covered*.
- Its reason (`eng_baeWhyKey`, `ENG_BAE_WHY`) comes after *Before the first FY* and before *Switch off*: `obbba:'FY2025 OBBBA
  funding (not a reporting year)'`. `model.bae.rows` and `SP.baeTally` gain `obbba`. `SP.diffBae` (in-scope rows) leaves these
  rows out, as it leaves Flyaway out.
- **`noBlock`.** An `(ap, fy)` the report holds counting money for, whose pull rows were **all** FY2025 OBBBA funding (so it
  would have had a block), carries `obbba:true`. Its money is still not shown. The words below say why.

### 15.4 Words, on screen and in the workbook alike

- **The Summary's notes** (after the note on money before First FY), when any pull row is left out: *FY2025 OBBBA funding is left
  out of every figure: it is not a reporting year. The CCaR pull holds {n rows} of it on {n budgets} ({Ap FY, …}), {$plan}
  planned, {$obligated} of it obligated. See the Import report.*, with the same closing sentence the note on money before
  First FY takes when a switch is off (it counts every service and lane).
- **A `noBlock` entry with `obbba`**, in place of the ordinary words: *O&M FY2025 has no block: its only CCaR pull rows are
  FY2025 OBBBA funding, which is left out. The BAE report's {$approved} Approved and {$authorized} Authorized for it are not
  shown.*
- **The report's own note** (§14.5, *those left out by kind*) and **the import message** (§14.7, *not counted: …*) add *{n}
  FY2025 OBBBA*. The import message's account of what *counted* means names the rule beside the First FY when it left any
  row out: *(sustainment budgets of FY2025 or later, FY2025 OBBBA funding left out[, in the services and lanes shown])*
  (review P5-6).
- **The Import report's file part** (§14.1, view and sheet), whose sentence on the readable rows' money lists what the figures
  leave out, adds FY2025 OBBBA funding when the report holds a readable row of it (scope `'obbba'`): *…every budget in the
  report, before Flyaway, FY2025 OBBBA funding and the budgets that name no appropriation are left out.* (review P5-6)
- **The Import report** (view and sheet): a section *FY2025 OBBBA funding, left out (not a reporting year)*, shown when any is
  loaded: each pull budget with its appropriation, rows, plan and obligated, a total, and the report's rows of it (rows,
  Approved, Authorized). The BAE section's table by appropriation and FY says, for an `obbba` noBlock row: *FY2025 OBBBA funding
  is left out (not a reporting year), so no block is shown*. Its rows by scope count `FY2025 OBBBA`, each row once, on its
  scope's line: the sustainment line's *of them, {n} before FY{firstFY}* counts only rows of scope `'in'`, so under a later
  First FY a FY2025 OBBBA row (scope `'obbba'`, reason *Before the first FY*) is on its own line and not inside that count
  too (review M5-2, P5-4).
- **Counted columns.** A raw data sheet's row: *No: FY2025 OBBBA funding (not a reporting year)*. The `BAE Report` sheet:
  *FY2025 OBBBA funding (not a reporting year)*.
- **Settings** (view and sheet), when any is loaded, a line under First FY: *FY2025 OBBBA funding is left out of every figure: it
  is not a reporting year (Brad, 11 Nov 2026).* It states the rule, not the amount: the Summary's notes and the Import report
  say how much (review P5-8: Help said Settings did).
- **An appropriation's view with no block** (§9) whose only rows from First FY on are FY2025 OBBBA funding (an `(ap, fy)` in
  `model.obbbaNoBlock` for it) says so, in place of *No {ap} rows from FY{firstFY} on in the current pull.*, which denied rows
  the pull holds: *No {ap} block is shown: the current pull's only {ap} rows from FY{firstFY} on are FY2025 OBBBA funding,
  which is left out: it is not a reporting year.* (review M5-4) No sheet has this case: an appropriation with no block has no
  sheet (§8.3–8.5).
- **What changed** (§9) compares the pulls themselves, these rows included (§15.2). When the appropriations it compares hold
  any in either pull, its opening sentence names them beside the switches and the First FY: *Every row of every FY is
  compared, whatever the switches show and whatever the First FY, FY2025 OBBBA funding (left out of every other figure)
  included, because …* (review P5-5: a FY there read $2.28M above the Summary's with no word why).
- **Help and the README** state the rule where they state First FY.

### 15.5 Tests

- The fixture writes `obbba/` (its own random stream, after everything else is written, so not one existing byte moves):
  - `obbba/pull-om.xlsx`, O&M rows: FY2025 holding **only** OBBBA rows (the block must vanish), FY2026 with ordinary rows and one
    OBBBA FY2026 budget (it counts), an OBBBA FY2025 row with an unreadable amount, a name with `obbba` in lower case, and one
    with `OBBBA` inside a longer word;
  - `obbba/pull-ff.csv`, Full Fund FY2025 mixing ordinary and OBBBA rows (the block stays, less them), with exec and non-exec
    statuses and two services;
  - `obbba/bae.xlsx`, a report with OBBBA FY2025 rows, an OBBBA FY2026 row, ordinary O&M FY2025 rows (the `obbba` noBlock), and
    ordinary rows covering the blocks that remain;
  - every name and figure invented. Nothing from the real files, whose OBBBA budgets are the real names.
- Oracle scenarios, each asOf `2026-10`, firstFY 2025 unless said: `obbba` (the two pulls), `obbba-usaf-off`, `obbba-first-2026`
  (every OBBBA FY2025 row is before First FY instead), `bae-obbba` (the pulls with the report). Expected output adds
  `excluded.obbba`, `bae.rows.obbba`, `noBlock[].obbba` and the Counted reasons.
- Every product is checked against the oracle on those scenarios, and every existing scenario byte for byte. Each new check is
  shown failing on the code before it.
- The real-file proof (scratch only): with no report (asOf `2026-04`, firstFY 2024), every block equals the v12 proof's except
  O&M FY2025, which is gone, and the TOTAL is down by exactly that block's Approved and Obligated. With the report, O&M FY2025 is
  gone and named by the `obbba` noBlock note.

## 16. PMO tabs are built from the PMO's plan events (Brad, 11 Nov 2026)

Brad, 11 Nov 2026: *"PMO tab should be based on Plan Event entries. The BAE budget assigned to that plan event should matrix
over to populate the approved and authorized amounts."* Asked how a budget used by plan events of several PMOs is split, he
chose **by each PMO's CCaR plan on it**, and asked for the figures **on the PMO's table only**, the tree under it unchanged.
This **replaces rules 4 and 7** (§14, §14.4) for every block the report covers. With no report loaded, and on a block the
report does not cover, a PMO row is §4.6's as before.

### 16.1 A PMO's row on a covered block

- **Which PMOs have a row:** every PMO with a counted pull row in the block, by its **PMO column** (`k.pmo`), exactly the PMOs
  the block's tree shows. `(no PMO)` is the plan events with a blank PMO. A budget's name no longer decides a PMO (`bpmo` and
  `SP.budgetPmo` are no longer used for any figure).
- **A PMO's plan on a budget** (`plan[p][b]`): the sum of the block's counted pull rows (§4.3, switches included) whose PMO
  column is `p` and whose Budget's `normKey` is `b`. A budget's plan in the block is `Σp plan[p][b]`.
- **A budget's report figures in the block:** `A[b]`, `U[b]` = the Approved and Authorized of the block's counting report rows
  (§14.3) whose name's `normKey` is `b`.
- **The split** (`SP.splitByPlan(amount, weights)`): each PMO's weight on `b` is `max(0, plan[p][b])`. `A[b]` and `U[b]` are each
  shared out in whole cents by largest remainder, in proportion to the weights, so the shares add up to `A[b]` (and `U[b]`)
  **exactly**; ties go to the PMO earlier in model order. A negative amount is split as its absolute value and negated. When
  every weight is 0 (no PMO's plan on `b` is above zero), the budget is **unassigned**, as below.
- **`approved`** = `Σb` that PMO's share of `A[b]`; **`authorized`** = `Σb` its share of `U[b]`. A typed Authorized is still for the
  block as a whole and never split (§14.4): a PMO row keeps the report's split figure.
- **`obligated`** = the PMO's counted `exec` rows by its PMO column: the tree's own Obligated. `offObligated` (§14.3, review
  M4-6) is the part of it on budgets the report's Approved can never hold, by PMO column, 0 when none.
- `unobligated`, `oblPct`, `goal`, `delta`, `status` as for a block, on that `approved`. **`basis:'planEvent'`** (a new value:
  `'budget'` is gone, so a check written for the old rule cannot pass by name).
- **Unassigned report money.** A budget with counting report rows in the block and no PMO weight on it there (no counted plan
  event uses it, or every PMO's plan on it is 0 or below) is on **no PMO tab**: it is in the Summary's Approved and Authorized
  and named (§16.2). So, per block and exactly: `Σp approved = block approved − Σ unassigned approved`, and the same for
  Authorized (report part only: a typed Authorized is the block's). Tests assert it on every covered block.
- **Invariant** across PMO tabs: every report dollar of a covered block is on exactly one PMO row or unassigned, never two.

### 16.2 Words, on screen and in the workbook alike

- **Under a PMO tab's table** (`SP.pmoTabLines`, one source for both), with a report loaded and a covered block shown, in place
  of §14.4's budget-name sentences (including the `(no PMO)` one): *Approved and Authorized are the BAE report's figures for the
  budgets this PMO's plan events are assigned to; a budget the plan events of several PMOs use is split among them by each
  one's CCaR plan on it. Obligated counts this PMO's plan events.* Then, when any shown covered block has unassigned money:
  *{Ap FYyyyy $X.XXM; …} of the BAE report's Approved is on budgets no plan event uses; it is in the Summary and on no PMO tab
  (see the Import report).* The typed-Authorized line, the `offObligated` line and the narrowed § note follow as in §14.4.
- **The Summary's notes**, with a report loaded, when any block has unassigned money: *The PMO tabs share each budget's Approved
  and Authorized among the PMOs whose plan events use it, by their CCaR plan on it. {Ap FYyyyy $X.XXM Approved and $Y.YYM
  Authorized; …} of the BAE report's money is on budgets no plan event uses, so the PMO tabs add up to the Summary less it.*
  Each block names its unassigned Approved **and** Authorized (§16.1's identity holds for each): named by its Approved alone,
  the PMO tabs' Authorized fell short of the Summary's by a figure no sentence gave, an out-year budget carrying less
  Authorized than Approved (review P5-2). When any block's Authorized is typed (§4.5, §14.4: for the block as a whole, never
  split to PMOs), the note adds: *An Authorized typed in Settings (marked ‡: {Ap FYyyyy, …}) is for its block as a whole and
  is never shared among the PMOs, so there the PMO tabs' Authorized need not add up to the Summary's.*
- **The Import report** (view and sheet), in the BAE section, two lists, each *none* when empty:
  - *Budgets split among PMOs by their plan events*: each budget used by more than one PMO in a covered block, with its block, its
    Approved and Authorized, and each PMO's plan on it and share of each, largest share first;
  - *BAE report money no plan event uses (on no PMO tab)*: each unassigned budget with its block, Approved and Authorized, and
    why (*no plan event uses it in this block* or *its plan events' plan is not above zero*).
  - Both take the switches; under a switch they say so as §14.6's other switch-dependent lists do.
- **The `BAE Report` sheet's PMO column** now says where a counting row's money goes: the PMO label of each PMO whose plan
  events take a share of that budget in that row's block, with its share of the plan as a percent to one decimal, largest first
  (*Air Vehicle (AV) 62.5%; Product Support Management (PSM) 37.5%*), or *No plan event uses it*; blank on a row that does not
  count. Its header stays *PMO*.
- **Help and the README** replace their account of rules 4 and 7 with this section's.
- **The PMO strip** (§8.6 item 3) prints the row's figures as before.

### 16.3 The model

- `pmos[].rows[]` on a covered block: as §16.1 (`approved`, `authorized`, `obligated`, `offObligated`, `unobligated`, `oblPct`,
  `goal`, `delta`, `status`, `basis:'planEvent'`, `sect:false`).
- `model.bae.split` = `[{ap, fy, key, name, approved, authorized, pmos:[{pmo, plan, approved, authorized}]}]`, the budgets with
  more than one PMO weight above zero in a covered block, in model order then name; `model.bae.unassigned` =
  `[{ap, fy, approved, authorized, budgets:[{key, name, approved, authorized, why:'nopull'|'noplan'}]}]`, per covered block
  with any. Both take the switches.
- `model.bae.pullBudgetPmo` and the report rows' `pmo` (§14.2) stay as information only; no figure reads them.

### 16.4 Tests

- The oracle implements §16 from the contract alone; every `bae-*` scenario's `pmoTabs` changes to it (`basis:'planEvent'`),
  and expected output gains `bae.split` and `bae.unassigned`. The fixture's `bae.xlsx` must hold, in a covered block: a budget
  used by plan events of two PMOs (and one of three) with unequal plans, so the split is not even and has a remainder to place;
  a budget no plan event uses; a budget whose plan nets to 0 or below for every PMO; a plan event on two budgets; and a PMO
  whose plan events use only budgets the report lacks. Add rows to the existing fixture **only from a new random stream after
  everything else**, or in a new file, so existing pull bytes do not move; say which.
- No-report output and every uncovered block are byte-identical to before.
- Every new check is shown failing on the code before it. The real-file proof (scratch only): per covered block, the PMO rows
  plus the unassigned money equal the Summary's Approved and Authorized to the cent; an independent `python3 -I` calculation
  from this section agrees with every PMO row.

## 17. FY2025 OBBBA funding: O&M only, and marked in Budget Flex 02 too (Brad, 11 Nov 2026)

The second review (M5-1) found that the real BAE report marks most of its FY2025 OBBBA money in its **Budget Flex 02** column,
not in the budget name: 8 FY2025 rows carry the word there and only 2 of them in the name. Seven are O&M, the eighth is
Initial Spares. Asked whether a report row whose Budget Flex 02 holds OBBBA is FY2025 OBBBA funding, and if so whether the
pull's rows on the same budget and FY go too, Brad answered: *"Yes, leave out OBBBA funding for O&M but leave it in for
Spares."* This **replaces §15.1's rule**. Everything else in §15 stands, read with *FY2025 O&M OBBBA funding* where it says
*FY2025 OBBBA funding*.

### 17.1 The rule

- A row is **FY2025 O&M OBBBA funding** when all three hold:
  1. **its appropriation is O&M**: a pull row's identified appropriation (§3, §4.1); a report row's `SP.apOfBudget(name)`
     (§14.2);
  2. **its FY is 2025** (`SP.OBBBA_FY`);
  3. **it is marked OBBBA**: the word `OBBBA`, whole, in any case (`/\bOBBBA\b/i`), is in its budget name, or
     - for a **report row**, in its **Budget Flex 02** cell. The column is found by its header, as §14.1 finds the four it
       reads (`normKey` = `budget flex 02`; where two columns are headed so, the first). A report with no such column is read
       by its names alone. No other column is read for it (Budget Flex 01 and 03 are not).
     - for a **pull row**, which has no such column: when the loaded BAE report holds a row of the **same budget** (its name's
       `normKey`) whose FY is 2025, whose appropriation is O&M and whose Budget Flex 02 holds the word. So the plan and the
       report leave out the same money (Brad: *"leave out OBBBA funding for O&M"*; asked again, he confirmed it the same day:
       *"Yes"*). With no report loaded, a pull row is judged by its own name alone. This is the one way the report changes which pull rows count; §15's *it holds with or without a
       BAE report* is narrowed by it.
- **OBBBA money of every other appropriation counts like any other money.** Initial Spares by Brad's answer. Full Fund and
  OPN by the lead's proposal, which Brad confirmed the same day (*"Yes"*): they are procurement money like Initial Spares, still
  within their years of availability in FY2025, and neither holds OBBBA in the real files. Such a row is ordinary: scope `'in'`,
  Counted *Yes*.
- **One predicate** still decides it, with the appropriation and the mark: `SP.isObbba25(name, fy, ap, mark)` is true exactly when
  `fy === 2025`, `ap === 'om'` and the word is in `name` or `mark` holds (a report row's Budget Flex 02 text; for a pull row,
  whether the report marks its budget). One helper reads a stored report row's Budget Flex 02 cell; one gives the set of
  budget keys the report marks. No other line spells the rule.
- §15.2's order is unchanged: a row before First FY is *before the First FY*, not OBBBA.
- **With no row anywhere whose name or Budget Flex 02 holds the word**, every model, view and sheet is byte-identical to the
  build before §17 (and so to the build before §15), Help and the README excepted.

### 17.2 The model

- §15.2 and §15.3 hold for FY2025 O&M OBBBA funding exactly as written: `M.excluded.obbba`, scope `'obbba'`, the reasons,
  `noBlock[].obbba`, `pullOnly`, `offReport`, `SP.diffBae`, `SP.diffPulls`, the raw data sheets. Its `blocks` and `budgets` can
  only name O&M.
- How a row is marked is kept: a report row derived with scope `'obbba'` carries `obbbaBy: 'name' | 'flex02'` (`'name'` when the
  name holds the word, whatever Flex 02 says); each entry of `M.excluded.obbba.budgets` carries `by: 'name' | 'report'`
  (`'report'` when the pull's name does not hold the word and the report's Budget Flex 02 marks the budget).
- `M.obbbaElsewhere` lists the OBBBA money that **counts**: per `(ap, fy)` not O&M FY2025, any pull row or report row whose name
  (or, for a report row, Budget Flex 02) holds the word, in FY 2025 only: `{ap, fy, pull:{rows, cents, obligated}, report:{rows,
  approved, authorized, byName, byFlex02}}`, in model order. With none it is `[]`. It is information only: no figure reads it.

### 17.3 Words, on screen and in the workbook alike

- Wherever §15.4 states the rule or names the rows, it says **FY2025 O&M OBBBA funding**: the Summary's note, the obbba
  `noBlock` note, the report's note and the import message (*{n} FY2025 O&M OBBBA*), the Import report's section (*FY2025 O&M
  OBBBA funding, left out (not a reporting year)*) and its table's words, the Counted reasons, What changed, Help and the
  README.
- **Settings** (view and sheet), when any row this rule leaves out is loaded: *FY2025 O&M OBBBA funding is left out of every
  figure: it is not a reporting year. OBBBA funding of every other appropriation counts like any other money (Brad, 11 Nov
  2026).*
- **Counted words** for a row marked other than by its own name: a report row, *FY2025 O&M OBBBA funding (not a reporting
  year), marked in Budget Flex 02*; a pull row, *No: FY2025 O&M OBBBA funding (not a reporting year), marked in the BAE report's
  Budget Flex 02*.
- **The Import report's section** lists the report's rows of it in two counts, *named OBBBA* and *marked in Budget Flex 02
  only*; and names each pull budget left out because the report marks it, as such.
- **The Import report** adds, when `M.obbbaElsewhere` is not empty: *OBBBA funding outside O&M counts like any other money
  (Brad, 11 Nov 2026):* then one line per `(ap, fy)` with the pull's rows and plan and the report's rows, Approved and
  Authorized. The report's rows are in the section's own two counts and words, *named OBBBA* and *marked in Budget Flex 02
  only* (`byName`, `byFlex02`: a row whose name holds the word is counted as named, whatever its Flex 02 says): *…in the BAE
  report, {n rows} (named OBBBA: {n rows}; marked in Budget Flex 02 only: {n rows}), Approved …, Authorized ….* (review
  P6-2: one page named one count two ways).
- **The Import report's file part** (§15.4) decides whether to name *FY2025 O&M OBBBA funding* among what the figures leave
  out by this page's rule, never by the count the page that imported stored (`lastImport.report.bae.obbba`): that count is a
  judgement, made by the importing page's rule (a page before §17 counted OBBBA rows of every appropriation by their names
  alone; one before §15 stored none). Wherever the report on screen is the one the import brought (the same import time, as
  `SP.baeKeptLines` tells them apart), the count is worked out from its stored rows on drawing, on the view and the sheet
  alike (`SP.importReportLines(report, bae)`); the stored report is never changed. A refused import's report is read as it is:
  its count was made by this page (reviews M6-3, P6-3).
- **Help and the README** say what that list holds and no more: the FY2025 OBBBA money outside O&M that counts, while First
  FY is 2025 or earlier: the CCaR pull's rows whose Budget holds the word, and the BAE report's rows whose Budget Name or
  Budget Flex 02 holds it; OBBBA money of any other FY counts and is not listed (review P6-2).
- **The Summary's notes** say nothing new about the money that counts: it is ordinary money.

### 17.4 Tests

- The fixture writes a new folder `obbba2/` from its own random stream, after everything else, so no byte of any existing file
  moves. Every name and figure invented. It holds, at the least:
  - a report (`obbba2/bae.xlsx`) whose Budget Flex 02 holds the word on: O&M FY2025 rows whose names do not (left out); an O&M
    FY2025 row whose name holds it too (left out, `obbbaBy:'name'`); an O&M FY2026 row (counts); an Initial Spares FY2025 row
    (counts); a Full Fund FY2025 and an OPN FY2025 row (count); a lower-case `obbba`; the word inside a longer word (`OBBBAX`,
    ordinary); the word in Budget Flex 01 or 03 only (ordinary); and ordinary rows covering every block that remains;
  - pulls (`obbba2/pull-om.xlsx`, `obbba2/pull-sp.xlsx` or a CSV, as the generator likes) with: O&M FY2025 rows on a budget only
    the report marks (left out with the report, counted without), O&M FY2025 rows named OBBBA (left out), O&M FY2025 ordinary
    rows (the block stays), Initial Spares FY2025 rows on the Flex-marked budget, named without the word (count), Initial
    Spares and Full Fund FY2025 rows named OBBBA (count); two services, both lanes, obligated and not.
- Oracle scenarios, from §17 and the CONTRACT alone: `obbba2` (the pulls alone), `bae-obbba2` (with the report),
  `bae-obbba2-first-2026`, `bae-obbba2-usaf-off`. The §15 scenarios are expected under §17: their rows outside O&M that §15 left
  out now count. List every expectation that changes, and why.
- Every product against the oracle on those scenarios. Each new check shown failing on the code before §17.
- **Every branch of the rule, each in a plan where only it decides** (review M6-2: the fixtures above also hold pull rows named
  OBBBA, and no unreadable report row marked in Budget Flex 02, so four branches could be broken with every check passing):
  an unreadable report row marked in Budget Flex 02 marks its budget's O&M FY2025 pull rows (*read or not*, §17.1); an
  unreadable FY2025 row outside O&M, marked either way, is never in `M.obbbaElsewhere`; a report whose only FY2025 O&M OBBBA
  rows are its own, marked in Budget Flex 02 alone, with no pull row of their budgets, gives `model.bae.rows.obbba` and the
  Import report's line for it; and a plan whose only word is in a Budget Flex 02 outside O&M gives `M.obbbaElsewhere` and
  the Import report's list. Each shown failing with that branch broken.
- **A board saved by an earlier build** (the §15 build, cc4a4c8, and the build before §15, f8fe40e, both read from git),
  opened by this one, says in its Import report's file part what this build leaves out, on the view and the sheet: a
  report whose only FY2025 O&M OBBBA rows are marked in Budget Flex 02 alone (named), and one whose only OBBBA row is
  Initial Spares FY2025, named OBBBA (not named) (reviews M6-3, P6-3).
- The real-file proof (scratch only): with no report, every figure equals §15's proof (every real OBBBA row is O&M FY2025);
  with the report, the O&M FY2025 `noBlock` note's report figures fall by exactly the report's O&M FY2025 rows marked in Budget
  Flex 02 only, the Import report counts every O&M FY2025 row marked either way, Initial Spares FY2025 and every other figure
  are unchanged, and `M.obbbaElsewhere` names Initial Spares FY2025.

## 18. SCOPE: the name, the frame and the Overview (Brad, 12 Nov 2026)

Brad sent a picture of the look he wants, named the tool **SCOPE** (*Sustainment Current-Year Obligations, Planning &
Execution*), chose the first of three mockups (a menu down the left and a new Overview page), said *"Yes, change to SCOPE"*
for the file name and the workbook's titles, and *"Stay consistent with what we've already created"*.

### 18.1 The name

- The page is `scope/scope.html`, titled `SCOPE`. Its top bar reads **SCOPE | Sustainment Spend Plans** with the
  execution year. The workbook is `SCOPE FY{E} - data through {Mon-YYYY} - {YYYY-MM-DD}.xlsx`, its creator `SCOPE`; the
  pictures' zip is `SCOPE pictures FY{E} - …`. Every message that named the tool says SCOPE.
- **Three things keep the first name on purpose**, because files and browsers already hold them: the page's marker
  `<meta name="sfcb-spend-plan">`, the saved state's `tool:'sfcb-spend-plan'`, and the browser key `sfcbsp.view`. So a
  file saved before the rename opens, saves and is taken as a plan exactly as before. The folder was renamed from `spend-plan/` to `scope/` the same day, at Brad's word
  (*"Yes change the name"*); a test that reads an older build from git still asks for it under `spend-plan/`.
- Help and the README say the tool was the SFCB Spend Plan until November 2026.

### 18.2 The frame

- The sticky top holds the name, Data through, First FY, the buttons, the pulls line and the message. The views are a
  menu down the left (`nav#uiNav`, the same buttons as before, **Overview** first), beside the view; at 900 px and
  narrower the menu is a row above the view. The menu is not printed.
- The frame is dark. **Every view but the Overview is on a light sheet in v12's colours** (`main.sheet`), unchanged, so
  the screen still matches the workbook and the slide pictures, which do not change at all.
- At 1366 px wide a tree opened to CCaR keeps its full width beside the menu (review S6 holds), **with a 15 px
  scrollbar drawn**: up to 1400 px the menu is 118 px and the sheet's margins are tighter (review UX-1; the menu was
  144 px at every width, which left a tree 1177 px against trees that run to 1195 px).
- At 900 px and narrower the Overview, the switches and the sheet keep 8 px off the window's left edge, as off its right
  (reviews RF-2, UX-4).
- **Printed**, the Overview is dark ink on white. Each chart keeps its name (every other button is left off), the tiles'
  lower lines and the switch-off line clear 4.5:1, the bars 3:1, and the colour keys and status fills are kept
  (`print-color-adjust: exact`) (reviews UX-2, UX-3).

### 18.3 The Overview

- It is the view the page opens on once a pull is loaded, and where an import lands.
- **It works out no figure.** `SP.overviewOf(model, fy)` reads the Summary's rows and the blocks:
  - `fy` is one of the FYs the Summary has a row for, or every FY. The page opens on the execution year when it has a
    row, else on every FY, and keeps the choice while it is open.
  - **Tiles**: Approved, Authorized, Obligated and Unobligated of those rows, added up as the Summary's TOTAL is (for
    every FY it is that TOTAL), printed in $M as the tables print it, with § † ‡ where the rows carry them and each
    mark's line beneath. Authorized and Obligated say their share of Approved.
  - **Status**: how many of those rows read each status word. A row with no status word is counted one of two ways,
    never both (review MC-1): **with no OSD goal** (its goal is blank: money for a later year) or **with no
    Obligation %** (it has a goal and its Approved is zero for what is shown, §4.5).
  - **Charts**: one per block shown. Bars are the block's Obligation % by month, Oct to Sep (an actual in a closed month,
    the plan after: the slide block's own row, on the CCaR plan even where a BAE report covers the block, §14.3); the
    line is its OSD goal. Its caption is the slide block's own label, Obligation % and status. Its name opens the
    appropriation. A chart with no month above zero and no goal says *Nothing obligated or planned in Oct to Sep, and
    no OSD goal*, and the block's Obligation % in the slide block's next-year column when that is not zero (review
    RF-1). The sentence above the charts names the Data through month, or, where a pull shown is stale (§4.6), leaves
    it to each chart's label, which names the import (review MC-5).
  - **With a BAE report** the tiles and the status counts are the Summary's (the report's Approved) and the charts the
    slide blocks' (the CCaR plan), so one block can read two Obligation % and two statuses on the page. The chart card
    says so in `SP.SLIDES_PLAN_NOTE`'s words (review MC-2).
  - **The charts are lined up** (Brad, 12 Nov 2026: *"line them up by appropriation and year order. Right now it's hard
    to find exactly what you really want to see"*): a row for each appropriation, in the order every list prints them,
    under its name; a column for each fiscal year shown, earliest first, under its heading. A year an appropriation has
    no block for is an empty place, never closed up. With three years or more the charts take the whole width and
    Approved by appropriation goes beneath; a window too narrow for the columns scrolls the charts inside their card.
  - **Approved by appropriation**: each appropriation's Approved and its share, with § where a row of it carries §
    (§14.5, review MC-3); the ring is drawn only when every share is above zero.
  - **A stale pull** (§4.6) among the rows shown is named under the tiles with its import day, as the Summary's note
    names it (review MC-5).
  - A picked FY the plan no longer has a row for (First FY moved, a new import) falls back as the page opens: the
    execution year when it has a row, else every FY.
- It follows the switches as the Summary does, and says what is shown.
- Expenditures are not shown: neither the CCaR pull nor the BAE report carries them.

### 18.4 Tests

- `test/overview.test.mjs`: a small invented plan with every figure worked by hand (with and without a BAE report), and
  the Overview held to the Summary view of the same page for each choice of FY; the menu, the name, the light sheet, the
  two ways out, a switch off.
- `test/scope-review.test.mjs` (Chromium, with a real scrollbar): the trees at 1366 px, the gutter at 900 and 600 px,
  the printed Overview's names, contrast and colour keys, and a chart with nothing to draw. `overview.test.mjs` also
  holds each rule a planted mistake once passed (review MC-7): the two no-status counts, ‡, a dropped FY, a stale
  label, a bar above 100%, the two status readings with a report, the goal by month, a negative share.
- Tests that read the Summary in Chromium open it first. Comparisons with builds before the rename read the older
  build's creator as SCOPE and compare what the top says, not its frame.

## 19. APEX: the name and the T-Rex mark (Brad, 12 Nov 2026)

Brad: *"Let's change the name to APEX — Appropriation Planning & Execution. Let's generate a logo that has a T-Rex in it."*

- **The name.** The page is `apex/apex.html`, titled `APEX`. Its top bar reads **APEX | Appropriation Planning & Execution**
  with the execution year. The workbook is `APEX FY{E} - data through {Mon-YYYY} - {YYYY-MM-DD}.xlsx`, its creator `APEX`;
  the pictures' zip is `APEX pictures FY{E} - …`. Every message that named the tool says APEX. The folder is `apex/`.
- **What keeps the first name**, as in §18.1: `<meta name="sfcb-spend-plan">`, the saved state's `tool:'sfcb-spend-plan'`
  and the browser key `sfcbsp.view`. A file saved as the SFCB Spend Plan or as SCOPE opens, saves and is taken as a plan
  exactly as before. Tests that read an older build from git ask for it under `spend-plan/`, where those commits hold it,
  and read its workbook creator as APEX.
- **The logo** is in ORBIT's theme (Brad, the same day: *"I want it to show small arms but also be in the same theme as my
  ORBIT logo"*): a ring with a satellite at two o'clock and a gap masked out of the ring around it, one colour with the
  satellite in the accent, and the name in outlines of Liberation Sans Bold. Where ORBIT's ring holds a body at its
  centre, APEX's holds a T-Rex, head and shoulders, jaws open, with its two small arms, facing away from the satellite.
  `apex/assets/gen.py` writes `apex-mark.svg` (the ring and the T-Rex), `apex-wordmark.svg` (the mark, then APEX) and
  `apex-logo.svg` (the wordmark over what the letters stand for). They paint with `currentColor` and take
  `var(--apex-accent)` for the satellite. The wordmark is inline in the top bar, in the frame's ink and gold (nothing is
  loaded from anywhere); it is hidden from screen readers, and the name is beside it as text that is read and not shown.
- Nothing else changes: no figure, no view, no sheet, no picture. Help and the README give the name's history.
- Tests: the name checks (`overview`, `ui`, `export`, `e2e`, `save`, `import-safety`) expect APEX; `overview` checks the
  top bar's words, that the logo is drawn in the page, and that the name is there as text.

## 20. Simpler for a reader: Find a requirement, and the quiet frame (Brad, 13 Nov 2026)

Brad: *"I need it to be intuitive and easy to navigate for someone who just pulled up the file."* The people who open it are
*"finance and program managers on a day to day basis. They want to see how much money they have for a requirement and when
it's projected to award by finance."* He chose, of three mockups, to open on **Find a requirement**, confirmed that a
requirement is a CCaR record with its plan events, that Awarded is what CCaR marks Actual Execution and Projected award is the
plan event's date in the pull, and kept the Overview under Briefing.

### 20.1 Requirements (`SP.requirementsOf(model)`)

- A requirement is the counted rows of one block (appropriation and FY) that share a PMO, a Title and a CCaR number. The rows
  are the block's own (`block.rows`, kept off the model's enumerable keys so the model as JSON is unchanged): the switches,
  First FY and §15/§17 apply as they do to every figure. A BAE report changes nothing here.
- **Planned** is their sum; **Awarded** the rows whose status is Actual Execution (§4.5's Obligated); **Still to award** the
  difference. A block's requirements add up to its CCaR plan and its Obligated.
- **Plan events**: its rows by plan event, month and status, earliest month first, no date last. One is **late** when it is not
  awarded and its month is the Data through month or earlier.
- **Projected award** (`next`, `state`): the earliest month among its plan events not yet awarded. `awarded` when nothing is
  left; `late` when that month has closed ("Was Aug 2026"); `nodate` when nothing left carries a date; else `planned`.

### 20.2 Find a requirement

- The view the page opens on, and where an import lands. A search box (every word typed must be in the title, CCaR number,
  PMO, appropriation, FY, a budget or a plan event; typing redraws the list alone, so the box keeps the keyboard), and
  pickers for PMO, Appropriation and FY, each with All first.
- The list: Requirement (its name is a button; CCaR number and PMO beneath), Appropriation and FY, Planned, Awarded, Still to
  award ($M, as the tables print it), Projected award as its words on a colour. A count line adds up what is listed. At most
  200 are listed, and the line says so.
- Picking one lists beside it its money, PMO, appropriation, budgets and plan events by month, and a button that opens its
  appropriation.

### 20.3 The quiet frame

- The top bar holds the name, "Data through {Mon-YYYY}" as words, the save state (shown only when there is work not saved, or
  the Manage bar is open), **Export Excel**, **Help** and **Manage data**.
- **Manage data** opens a bar holding Data through, First FY, Import, Save, Save a copy and the pulls line. Every control
  keeps its id and its action. The bar is open by itself when the file holds no data, and then as the person leaves it.
- The switches sit behind a **Filter** button that says what is shown. They are open while the Manage bar is, and always
  while a switch is off.
- The menu is grouped: Requirements; Browse (By PMO, each appropriation); Briefing (Overview, Summary, Slide blocks); Data
  checks (Not Allocated, Import report, What changed); Set up (Settings).
- No figure, view, sheet or picture changes.

### 20.4 Tests

- `test/find.test.mjs`: a small invented plan with every requirement, plan event, state and total worked by hand; the list
  held to the Summary of the same page; the search, the pickers, the detail; a reader's file (Manage closed, switches behind
  Filter); with a BAE report.
- Browser tests that drive the top bar's controls open the Manage bar first. Comparisons of the switches with older builds
  compare the row of switches.

## 21. My PMO and the Award calendar (Brad, 13 Nov 2026)

The other two of the three mockups, built at Brad's word after Find a requirement. Both read `SP.requirementsOf` (§20.1) and
work out nothing else; each plan event now carries `col`, its column in `model.cols`. A requirement's name in either opens it
on Find a requirement with nothing narrowing the list.

### 21.1 My PMO

- One office, never all. It opens on the office remembered in this browser (`localStorage` `sfcbsp.pmo`, never the file), else
  the first office that has a name; (no PMO) can be picked. An FY picker, All first.
- An office shown on the page or picked (`ui.pmo.seen`), and its FY, stay chosen while a switch leaves them nothing (review
  B6, §78): the box offers *Office (no items shown)*, the heading is still the office, and the page says so (`ui_myPmoLost`);
  picking another office moves off it. An office remembered in this browser that the data has not shown still falls back to
  the first office. Another office without the FY picked takes the FY off, as before.
- **Tiles**: Planned, Awarded (and its share of Planned), Still to award (and how many are not fully awarded), and how many
  requirements are past their projected date with the money of the plan events that are.
- **Projected to award in the next three months**: plan events not awarded whose month is one of the three after the Data
  through month, earliest first. **Past its projected date, not yet awarded**: the late plan events (§20.1). An empty list
  says so, and the first names its months.
- **Every requirement** of the office, as Find a requirement lists it.

### 21.2 Award calendar

- In the menu it is **Calendar**: the full name does not fit the narrow menu of a 1366 px window (review UX-1).
- The execution year by month: the model's own columns (Prior Yr, Oct to Sep, the next-year column, and No date when
  something listed has none), then Total. Closed months are shaded and the Data through month is marked.
- Pickers for PMO, Appropriation and FY, All first. Rows are requirements under their office. A cell holds up to three
  amounts: awarded (✓), not awarded and past its date (!), projected; each says what it is in words for a screen reader. A
  zero amount is not drawn.
- The Total row adds every requirement listed, by column: with nothing narrowing the list it is the blocks' own columns
  added up. At most 300 rows are drawn; the totals are of all of them, and the count line says so.

### 21.3 Tests

- `test/pmo-calendar.test.mjs`: the plan of `find.test.mjs`, every tile, list, cell and total worked by hand; the calendar's
  totals held to the blocks' columns; the pickers; the way to Find a requirement; the switches; the remembered office.

## 22. The Award calendar: a Special CCaR is one line (Brad, 13 Nov 2026)

Brad: *"On the calendar chart, let's roll everything into one line for …"*, naming three CCaR numbers; asked whether that
meant every CCaR number, *"Only those three"*.

- **Which numbers** is Settings' **Special CCaRs** (`settings.special`), the list that already makes each one item on the Not
  Allocated lists. No CCaR number is written into the program beyond that list's two defaults; a third is added in Settings and
  travels in the saved file.
- **The line.** Each listed number that the requirements listed hold is one line, under the heading *Special CCaRs, one line
  each*, above the offices, in the Settings list's order. Its cells are every requirement of that number added together,
  whatever fiscal year, appropriation, title or PMO each is in (matched by `SP.normKey`, so case and spacing do not matter). It
  names the number, the title (and how many more titles), each appropriation and year it adds up, and the PMO or how many.
- **Nothing else moves.** Every other requirement keeps its own line under its office. The Total row is unchanged, and is still
  the blocks' own columns. The three pickers narrow the line as they narrow the rest.
- **Its number is a button**: Find a requirement, searched for that number, lists every part of it.
- A listed number the plan does not hold draws no line.

### 22.1 Tests

- `test/pmo-calendar.test.mjs`, *the Special CCaRs, one line each*: an invented number over two years, two appropriations, two
  titles and two PMOs, every cell worked by hand, before and after it is listed.

## 23. O&M FY2025 is left out entirely (Brad, 13 Nov 2026)

Brad: *"No FY2025 O&M data should be shown or included. This is a pot of funding that was active last year under an odd
situation. All FY25 O&M can be removed from this dashboard. It is considered active but I don't want it visible and
confusing people."*

- **The rule.** Every CCaR pull row of the O&M pull whose FY is 2025, and every BAE report row whose budget is O&M's and
  whose FY is 2025, is taken out before anything is worked out. Nothing after that can hold one: no figure, block, PMO tab,
  requirement, Not Allocated line, note, picture, comparison of two pulls or two reports, and no sheet of the workbook, its
  raw data, BAE Report and Settings budget list included. A row whose FY does not read is kept (it is unreadable, and
  reported as such). FY2025 of every other appropriation is unchanged.
- **Where.** `settings.leftOut`, a list of `'ap|fy'`; absent, it is `SP.LEFT_OUT_DEFAULT` (`['om|2025']`), so every plan
  saved before this has the rule without being changed. `SP.leftOutOf(settings)` reads it. The rows are taken out at the
  door of `SP.buildModel`, `SP.diffPulls`, `SP.diffBae`, `SP.baeTally` and `SP.excelSpec`, and of the one screen list read
  straight from the rows (Settings' budgets): `SP.keepYears(pulls, bae, settings)`. There is no control for it on the page.
- **The file keeps its rows.** The saved plan and the files are untouched; the list of imports still counts the rows a
  file held.
- **The one place it is named**: the Import report (view and sheet), under *Left out of APEX entirely*, one line per
  appropriation and year with the number of pull rows and report rows (`model.leftOut`, `SP.leftOutLines`), so the rows a
  file holds and the rows the tool works from can be reconciled. The report's own total row is still checked against every
  row it holds.
- **§15 and §17.** FY2025 O&M OBBBA funding is a part of O&M FY2025, so under the default those rules have no row left to
  act on and none of their notes is drawn; Help states this section's rule in their place. They stand as written when the
  list does not hold `om|2025`. OBBBA funding of every other appropriation counts like any other money, and the Import
  report still lists it (§17.2).

### 23.1 Tests

- `test/left-out.test.mjs`: a small invented plan, every expectation worked by hand: the model, the report, the comparison,
  every view, Help, the workbook's sheets, the saved plan, and the list deciding the year.
- `test/fixture/oracle.py` has the rule on its own (`leave_out`, default `om|2025`), and `test/fixture.test.mjs` holds it
  to the generator's record with those rows taken away. The scenarios of §12 and §14 run under the default; the obbba
  scenarios, and every comparison with a build before this section, run with an empty list.

## 24. A plan event of $0.00 is left out (Brad, 13 Nov 2026)

Brad: *"Let's also exclude any plan events that have a $0.00 value. Those are there as placeholders in our system but do not
show any real positive use in our dashboard. Just creates confusion."*

- **The rule.** A CCaR pull row of an identified appropriation whose Amount reads as exactly zero is taken out at the same
  door as §23's rows, after them (`eng_keepPulls`; `SP.keepYears` for the workbook's raw sheets and Settings' budget list).
  It is in no list, count, block, PMO tab, requirement, calendar, Not Allocated line, comparison or sheet. It adds nothing
  to any dollar figure, so no dollar moves; an appropriation and FY holding nothing else has no block.
- **Not a $0.00 row:** a row whose Amount does not read (kept, and reported as unreadable); a row of a pull whose
  appropriation was not identified; rows that add up to zero between them. The BAE report's rows are not plan events and
  are untouched.
- **Where.** `settings.keepZero === true` keeps them; absent, `SP.KEEP_ZERO_DEFAULT` (false). There is no control for it on
  the page. The saved plan and the files keep their rows.
- **Named in one place**: the Import report's *Left out of APEX entirely* section, one line with the number of rows per
  appropriation (`model.zeroOut`). Help states the rule.

### 24.1 Tests

- `test/left-out.test.mjs`: placeholders beside real money, a requirement and a block that are nothing else, the setting
  that keeps them, an unreadable Amount, every view, the workbook.
- The oracle has the rule on its own (`leave_out`, `--keep-zero`) and `test/fixture.test.mjs` holds it to the generator's
  record with those rows taken away. Comparisons with a build before this section keep them.

## 25. The page wears ORBIT's colours (Brad, 13 Nov 2026)

Brad: *"Let's also update to follow the same color scheme as ORBIT."* ORBIT's default palette is Harbor, and the page takes
it in place of §18's dark shell.

- **The frame**: ground `#c4ccd6`, panels `#d9dfe7` and `#c9d0da`, lines `#aeb7c3`, control edges `#627185`, ink `#182029`,
  muted ink `#3b4553`, the navy accent `#25394d` (bars, pressed buttons, total rows) with `#eaf0f6` on it, and blue
  `#055795` for what is done, for links (`#0b4f8a`) and for the mark's satellite. Ochre `#7a4a08` says *unsaved* and
  *filtered*; wine `#8c1d3f` says *late*. The Overview's appropriations are Harbor's blue, ochre, violet and wine.
- **The tables on the page** keep their layout; their bars and total rows are the navy accent, their header rows `#cbd9e8`,
  their cells `#eef1f5`, closed months `#ced5de`.
- **Unchanged, on purpose:** the status colours (green, yellow, red, each with its word) and everything the workbook and
  the saved pictures print, which stay the slides' colours (§8, §9), and the printed page (black on white).
- The stylesheet's token names are the ones its rules were written with (`--sbg`, `--navy`, `--gold` …); only their values
  moved, in `:root` of `src/style.css`.
- **The menu is the navy accent** (Brad, 13 Nov 2026: *"would like to see that dark blue on the menu"*): `#25394d` with
  `#eaf0f6` on it; the view on screen is the light one, with the blue bar at its left.
- **The Award calendar shades every other line** (Brad, the same day), starting again under each heading, a closed month a
  shade deeper, so a requirement's line can be followed across the months (`tr.alt`).
- **The Award calendar made calm** (Brad, 13 Nov 2026, of a long list on his screen: *"Seems overwhelming visually"*):
  requirement names in plain ink, underlined only under the pointer or the keyboard; a soft stripe; the closed months
  marked by one line after the Data through month in place of a darker band; figures right-aligned in quiet chips
  (awarded a pale green with its tick, projected an outline, only a late one solid red with its "!"); the line under the
  pointer lit; and, on a window wide enough for the table, the month headings staying under the top bar while the list
  scrolls.

## 26. Charts (Brad, 13 Nov 2026)

Brad, of six mockups (A to F): *"I like a b c d and f."* A view of its own, **Charts**, fourth in the menu's first group,
under the Award calendar's three pickers (PMO, Appropriation, FY). It draws what the Award calendar, My PMO and the
Overview already say; nothing in it is worked out a second way.

- **`SP.chartsOf(M, reqs)`** gives every figure but the burn-up's, from `SP.requirementsOf`'s requirements and their plan
  events alone:
  - *Awards by month* (B): each of the calendar's columns split into awarded, not awarded and past its date, and
    projected; the three add to the calendar's Total cell. `next3`: what is not awarded and dated in the three months
    after the Data through month.
  - *PMO scoreboard* (C): each office's plan, awarded, and awarded as a share of plan, against the OSD goal: each
    requirement's block's goal for the Data through month, weighted by the requirement's plan. Its status is
    `SP.statusOf` of the two. A requirement whose block has no goal counts in the office's plan and count, and in neither
    its share nor its goal. The share is of the **CCaR plan**, and the view says so (a block's Obligation % on the Summary is
    of its Approved, which may be the BAE report's).
  - *Late awards* (D): each requirement with a plan event not awarded whose month has closed: the money, the oldest such
    month, and its age in whole months before the Data through month (0: the month just closed). Most money first; the
    view lists twelve and says how many more and how much.
  - *Workload heat map* (F): each office's part of each column, all three kinds together; the columns add to B's.
- **Burn-up** (A): one per block, the months of `SP.overviewOf`'s charts (the slide block's Obligation %: actual through
  the Data through month, the plan after) as a line against the OSD goal, with the gap in points and where the plan ends
  in words. A block's figure, so it follows the Appropriation and FY pickers and not the PMO picker, and the view says so.
- Every mark carries its words (a title and a figure), never its colour alone. An office opens My PMO on that office; a
  requirement opens on Find a requirement; a block's name opens its appropriation.
- E (what changed, as a waterfall) was not asked for and is not built.

### 26.1 Tests

- `test/charts.test.mjs`: the small plan of `pmo-calendar.test.mjs`, every figure of `SP.chartsOf` worked by hand, the page
  held to it and to the Award calendar's Total row, the pickers, the ways on, the switches.

## 27. The menu's headings, and My PMO's pickers (Brad, 16 Nov 2026)

- *"Make the headers in the left blue screen a little more bold so it's easy to quickly see how everything is grouped."* A
  group's heading (Browse, Briefing, Data checks, Set up) is white, heavier and larger than before, over a rule that
  parts it from the group above.
- *"The PMO selection is way off to the right. Let's bring that to the left or somewhere more quickly visible."* On My PMO
  the pickers are the first thing on the page, at the left, above the office's name, in a bar of their own; the PMO
  picker is labelled *Choose your PMO* and is larger than the other pickers.

## 28. My PMO's two lists: a Special CCaR is one line a month (Brad, 16 Nov 2026)

Brad, of a prime contract's plan events filling *Projected to award in the next three months*: *"group my large Prime
contracts into one line item … It should be based on the Special CCaR inputs in the setup settings area."*

- On both of My PMO's lists (the next three months, and past its projected date) the plan events of a CCaR number on
  Settings' **Special CCaRs** list that fall in one month are one line: their money added together, the number of plan
  events said, the appropriations and years they are of, and named by the title that carries the most of the line's money
  (with how many more titles). Its name opens Find a requirement searched for the number, which lists every one.
- Every other plan event keeps its own line. The tiles above, and every figure elsewhere, are unchanged: only the lists'
  lines are grouped.
- The same list drives the Award calendar's one line each (§22) and the Not Allocated lists' one item each; a number is
  added in Settings, never in the program.

## 29. The page opens on the Summary (Brad, 16 Nov 2026)

Brad: *"Let's default to the Summary section under Briefing when opened."* The page, a saved plan, and the page after a
first import all open on the Summary (`UI_HOME`), in place of Find a requirement (§20). The menu's order is unchanged:
Requirements is still first.

## 30. When the data was uploaded, at the top (Brad, 16 Nov 2026)

Brad: *"Include a data upload date that is visible at the top so we know when it was last updated and the individual knows
how useful that data is."*

- The top bar carries a pill beside the Data through month: **Data uploaded 16 Nov 2026 · today** (then *yesterday*, then
  *N days ago*). The day is this computer's calendar day of the newest CCaR pull's import; where the pulls on screen came
  in on different days it adds *(oldest pull 1 Oct 2026, 46 days ago)*.
- Its colour is its age, **by the oldest pull**, since a figure is only as fresh as the oldest pull behind it: plain up to 7
  days, ochre up to 30, wine past that. The words carry the same thing; the tooltip names each appropriation's import and,
  past a week, says to import a newer pull.
- `SP.uploadAge(days, today)` is the one working-out. The BAE report's import is not part of it (the line under the bar
  still names it). With no pull there is no pill.

### 30.1 Tests

- `test/find.test.mjs`: `SP.uploadAge` by hand (today, yesterday, the 7/8 and 30/31 day edges across a month end, pulls of
  different days, a clock behind the import, nothing readable), and the pill on the page.

## 31. The Not Allocated lists line up (Brad, 16 Nov 2026)

Brad: *"The not allocated section spacing is off. After the month, it's hit or miss on how far out it will be spaced."* The
one-line-per-month list under each block is a full-width table of two columns, and the month's column had no width of its
own, so it took a share of whatever a short line left over: its text began anywhere from 59 to 322 px in. The month is now
one fixed column (6.5em) in every list, and the text starts at the same place in all of them.
`test/scope-review.test.mjs` reads every list in Chromium on the views that draw them.

## 32. A break above Monthly Totals (Brad, 16 Nov 2026)

Brad: *"Between the last requirement listed and the first row titled Monthly Totals, I need a break or space input there.
Not large but something that shows a break between the table."* On the appropriation views and the PMO tabs the first row
of the totals band has a 10 px gap the colour of the page above it and a rule under the gap. It is styling alone (the
slide blocks already had a spacer row there, and the table's rows are as they were).

## 33. Publish spend plan (Brad, 16 and 17 Nov 2026)

Brad: *"I need to generate PDFs that can be pushed out for each appropriation and each PMO by appropriation. I need it to
look like this"* (his Excel Consolidated Template). *"It should ultimately be one link added to our menu on the left."*
The menu item is **Publish PDFs**, under Briefing; the page is titled Publish spend plan. His rules, each in his words:

- Required *"is tracked separately"*: *"the delta between what's in the spend plan and what's on our unfunded list becomes
  the total requirement value"*. **Required = Approved + the unfunded list's amount; Delta = Approved - Required;
  Remaining = Approved - Obligated.**
- Approved is the *"CCaR amount in plan event"*; Obligated is the rows CCaR marks Actual Execution, as everywhere (§4.5).
- One requirement is one CCaR record (its CCaR number).
- *"Primes should still sit in a Prime Contracts section first"*: the Special CCaRs of Settings.
- A consolidated plan per appropriation, *"each year as its own section"*; a plan per PMO holding *"only … PMO data and
  nobody else's"*.
- *"The stoplight chart would be added at the front of each spend plan … filtered to what's being presented"*; *"for the
  PMO, you only need the one stoplight at the front"*.
- An unfunded line whose CCaR record has no plan event still appears (*"some CCaR records only have an unfunded action
  for the year"*), with Approved $0.
- *"A consolidated list of unfundeds at the end of each file, filtered to what that spend plan file is presenting"*, with
  the tracker's Funding Status, Exec Ready? and SFCB Action columns. Every line counts as unfunded whatever its status
  (the status is *"internal for us to track if it's been approved for funding"*).
- Whole dollars, as the template prints them; real PDF files, made inside the page.

### 33.1 The unfunded list (`SP.readUfr(workbook, fileName)`)

The UFR tracker is one workbook per fiscal year. A tab is read when its first six rows hold a title reading
`FY#### UNFUNDED REQUIREMENTS` and it is for an appropriation: by its name (O&M, Full Fund, Initial Spares, OPN), else by
the title's own words. Every other tab is left alone and named. Columns are found by their titles, in the first row
within thirty that names both Requirement Title and CCaR Record: Rank, Requirement Title, PMO, CCaR Record, Total Amount,
USAF, ANG, AFRC, STOVL, USMC CV, USN CV, Funding Status, Exec Ready?, SFCB Action. A title with a line break in it is
read all the same. PMO and at least one service column are required. Rows are read down to the row that says TOTALS.

- **The unit** is what the Total Amount heading says (`($K)` on Brad's tracker, so each figure is times 1,000), else what
  the rows above the headings say, else dollars. Amounts become whole cents.
- **The services** map to the template's rows: USAF, ANG and AFRC as they are; STOVL is USMC (F-35B); USMC CV is USMC
  (F-35C); USN CV is USN. A Total Amount with nothing under any service is kept under "Service not identified".
- **A file is taken whole or not at all.** Refused, naming why: tabs of different fiscal years, two tabs for one
  appropriation, a tracker tab with no heading row, no PMO column or no service column, no tracker tab at all.
- **Notes, kept with the list and shown on the page:** services that do not add to Total Amount (the services are used),
  a cell that is not an amount (counted as $0), a line with no CCaR Record, a TOTALS row that disagrees with its lines.

### 33.2 The documents' figures (`SP.publishData(model, ufr, pub, opts)`)

The model given is one built with **every service and lane on**, whatever this browser's switches: a published plan with
a service switched off would be a smaller plan with nothing on it saying so. First FY, the years left out (§23) and the
$0.00 plan events left out (§24) apply as they do everywhere; an unfunded line of a year APEX shows no figures for is not
shown, and is counted on the page.

- **A record** is a CCaR number inside an appropriation, a fiscal year and a PMO (a row with no CCaR number goes by its
  title). Its Approved and Obligated are by service; its award dates are the months of its dated plan events, each month once, in
  order, written `Dec-2025` (Brad, 17 Nov 2026: *"let's just do the format of mmm-yyyy … leave out the actual day … this
  will help negate any issues with having multiple days within the month"*), with "No date" last when an event has none.
- **Prime Contracts** are the Special CCaRs. In an appropriation's document a prime is one record over every PMO; in a
  PMO's document it is that PMO's share.
- **An unfunded line's PMO** is read by its name or its code ("AV" is Air Vehicle (AV)). The unfunded amount follows the
  unfunded list's PMO; where the spend plan has that CCaR record under another PMO, the page says so. A PMO the tool does
  not know is placed where the spend plan has the record, if it has it under exactly one PMO; else it is listed under the
  name given.
- **Documents:** one per appropriation that has a record, in the tool's order, then one per PMO. Sections are by fiscal
  year (an appropriation's) or by appropriation then fiscal year (a PMO's). A section's totals are its records added.
- **The stoplight** is the Summary's rows for the document: an appropriation's blocks and each PMO's row of them, or a
  PMO's own rows.
- `opts.fys` limits the fiscal years; the page's tick boxes set it.

### 33.3 Descriptions and what is on every document

A record's description is its plan event titles (§33.10) unless one is typed. One short description per CCaR number can be typed on the page or taken from a list (`SP.readDescriptions`: a sheet whose
heading row names a CCaR Record or CCaR No and a Description); an import fills only records that have none, and says how
many it left as written. The program title (F-35 Sustainment unless typed) and each appropriation's FM Lead (§33.11) are typed once. All of it is
saved in the plan.

### 33.4 The pages (`SP.publishPages(doc, ctx)`)

Letter, landscape. Every page carries the CUI marking top and bottom, the document's name and "Page n of N".

Brad, 17 Nov 2026: *"When printing out the PDF I need it to always be in landscape mode. I always need the header at the
top that has the summary information to be there. I also need the header labels to stay static and I want to maximize the
landscape of each PDF."* So:

- **Landscape:** every page is 11 x 8.5 in, wider than tall and not turned, which is what a printer reads; the file also
  asks the reader to take paper of the page's size and to flip on the short edge when printing both sides.
- **The header on every page of a section:** the emblem, the titles, the band, who and when, and the section's totals by
  service at the top right are on every page, not the first alone; a later page's band says "(continued)".
- **The column headings** are under that header on every page, at the same place.
- **The page is used to its edges:** a quarter-inch margin left and right, and the body runs down to the CUI line.

1. **The stoplight page:** the title, the band, who and when, then the Summary's table for the document ($M, with the
   Summary's marks and status words), the legend, and how to read the plan.
2. **A section per fiscal year,** each opened by a break page (§33.12) and starting a new page: the section's totals by service at the top right, then
   PMO | Requirement Title (with its CCaR number) | Description | Award Date | Service | Required | Approved | Obligated |
   Remaining | Delta (+/-), a row per service and a Total per record. Prime Contracts first, then a line "All Other …
   Contracts", then each PMO. **A record's rows are never split across pages.** A Delta below zero is in parentheses, red.
3. **The unfunded list,** filtered to the document, by appropriation and year with subtotals and a total.

Figures on the spend plan pages are whole dollars, each rounded from its exact cents, a total from its exact sum; the
stoplight page says a total can differ by a dollar from the figures above it.

### 33.5 The PDF writer (`SP.pdfBytes`)

Written in the page with no library: real text in Helvetica and Helvetica-Bold (searchable, small), rules, filled boxes
and JPEG pictures. Widths come from the font's own table. A character the encoding lacks is written in a form it holds
that reads the same (review C10): `≥` `>=`, `≤` `<=`, `≠` `<>`, `→` `->`, `←` `<-`, `✓` `Yes`, `✗` `No`, `☐` `[ ]`, `☑` `[x]`,
`★` `*`, `′` `'`, `″` `"`, every space of another width a space, and the invisible ones (a zero-width space, a joiner, a
variation selector) nothing; a character whose compatibility form is printable is written so, without its accents (`ﬁ` `fi`,
`ā` `a`, a full-width `Ａ` `A`). What has no such form is written "?", never dropped, and counted: the bytes carry
`.unprinted` (`{n, chars}`, not part of the file), and `SP.pdfUnprintedSay` gives the sentence the message that hands the
PDF, or the zip of them, over ends with, as a warning (`The PDF could not print 2 characters, which show as “?”: “日” and
“本”.`). The same input gives the same bytes.

### 33.6 Saved in the plan

`state.ufr` (the unfunded lists by fiscal year; loading a year again replaces it) and `state.publish` (descriptions, the
names, an emblem loaded, "print no emblem"). Both are absent in a plan that never used them, so a plan saved before §33
opens as it did. A plan whose list or settings are damaged is refused on opening, as any other damaged part is.

### 33.7 The emblem

Brad sent the program's emblem: *"Here is the logo that I want at the top left of every spend plan. Please incorporate it
but make it fit seamlessly so that it doesn't stick out like a sore thumb with color fading."* It is built in
(`SP.EMBLEM_DEFAULT`), drawn at 72% of its strength so its black reads as slate, and it sits **in** the header band: the
band runs out from behind it, starting in the emblem's blue and fading into the band's colour. It is at the top left of
every page (small on a continued page and on the unfunded list). The page can load another picture, softened the same
way, or print none.

### 33.9 The colour down the left side

Brad, 17 Nov 2026: *"Let's vary the Prime Contract and PMO colors on the left side. Let's keep them uniform or standardized
across all versions."* Prime Contracts has its own colour (the header band's blue) and each PMO its own
(`SP.publishColor`). A PMO's colour is fixed by its place in the tool's list of PMOs, never by which PMOs are in the plan,
so it is the same in every appropriation's document, in the PMO's own, and from one data pull to the next. A PMO the tool
does not know takes one of four further colours by its name. Every colour is light enough for the black label to read.

### 33.10 The description (Brad, 18 Nov 2026)

Unless a description is typed or imported for the CCaR record (§33.3), which always wins:

- **A prime contract's description is its Requirement Title.** Brad, of a prime that listed sixty CLIN-level plan events:
  *"My prime contracts are too wordy with all the CLIN information in there. Let's just carry the Requirement Title over
  for those."* This holds in an appropriation's document and in a PMO's.
- **Any other record's is its plan event titles, as a bulleted list** (*"let's default to the Plan Event Title and have
  them listed"*; then, of the first layout, *"let's find a better way to list the Plan Events"*). In the order they fall
  (each by its earliest date; one with no date last, then by name). Each title has its own bullet and wraps squarely under
  itself, with a little space between titles. Where every title of the record begins with the same short tag and a dash
  ("OGC - "), the tag is left off the list (`SP.publishEventNames`): the Requirement Title beside it already says it. The list
  holds as many titles as fit the record's block; when some do not, its last line says "+N more plan events".
- **A record's block is its rows and no taller.** Brad, of a record whose long list left a Total row five times the height
  of the rows above it: *"I don't want the Total row to be extended."* Then, of rows made to share a taller block: *"Don't
  adjust the row heights."* Every service row and the Total are one fixed height, so a block is exactly its rows. What sits
  beside them is cut to fit and says so: the plan-event list (about six one-line titles) and the award months (sixteen,
  in two columns) each end "+N more" when there are more. A typed description is cut to the block the same way.
- A record that is only on the unfunded list has no plan event, so its Description is blank unless one is typed.

### 33.11 The FM Lead is the appropriation's (Brad, 18 Nov 2026)

Brad: *"Let's switch to Appropriation FM Lead. I have a different name for each Appropriation, so I need to input four
names. I don't need the extra BFM input."* The page has four boxes (O&M, Full Fund, Initial Spares, OPN FM Lead), saved in
the plan as `publish.fm`. A page about one appropriation prints that appropriation's ("O&M FM Lead: …"): every page of an
appropriation's document, and each section of a PMO's. A PMO's stoplight page, which covers several, prints each of
theirs. The Lead BFM and BFM boxes are gone; a plan that saved those two names still opens, and they are printed nowhere.

### 33.12 A break page opens each section (Brad, 18 Nov 2026)

Brad: *"Let's add a break page in between appropriations and/or fiscal years in the pdf."* Before the first page of every
section (an appropriation's fiscal year; in a PMO's plan, each appropriation and fiscal year) there is a page of its own
that says what follows: the emblem, the program title, "FY2027 Spend Plan" large, the appropriation in a band, the PMO in a
PMO's plan, that appropriation's FM Lead, and one line of the section's size and totals (requirements, Required, Approved,
Obligated). It carries the CUI marking and its page number like every page. The stoplight page stays first and the
unfunded list last, with no break page of their own.

### 33.8 Tests

`test/publish.test.mjs`: a small invented plan and an invented tracker workbook, every expectation worked by hand: the
reader (units, services, notes, refusals), the documents' figures, the pages, the PDF read back by poppler and pypdf, what
the plan saves, and the page through its own controls, with a service switched off on screen.

## 34. Import from last version (Brad, 18 Nov 2026)

Brad: *"I also need a way to import information on the last dashboard. As we make new versions, I want to just import all
the data from the last version so I don't have to type in authorized amounts in settings."*

**Import from last version…** is in Manage data and on the empty page. It reads the APEX file used before (never changes
it) and does one of two things:

- **This page holds no pull:** the old plan is taken whole, as `SP.takePlan` always has: its pulls, settings, publishing
  settings, unfunded lists, history. Newer pulls imported afterwards replace the old ones and keep the settings.
- **This page already holds a pull:** `SP.takeSettings` takes only what a person typed or loaded by hand, and leaves this
  page's pulls, BAE report, import history and last import report exactly as they are:
  - the settings: Authorized amounts, goal curves, Special CCaRs, budget overrides, First FY, the years left out. **Data
    through stays this page's**: it is the month this page's own data runs to.
  - the publishing settings (§33): descriptions, FM Leads, program title, emblem.
  - the unfunded lists by fiscal year; a year both hold becomes the file's, a year only this page holds is kept.

It asks first when it would replace something typed on this page, naming what the file brings. Taking a file that holds
nothing new changes nothing and says so. A file that is not an APEX plan, or whose plan cannot be read, is refused with the
reason, as on opening. `test/last-version.test.mjs`.

Its file box (`#uiLastFile`, drawn once with the page) is emptied as soon as its file is taken (review B8), as every file
box is (the change handler, before the import reads the file; the import box empties itself after its import), so the same
file can be chosen again: left holding it, choosing it again changed nothing in the box, the browser fired no change, and
nothing happened or was said. Publish's Import descriptions and Load another emblem boxes did the same after a refusal,
which does not draw the view again. `test/last-file.test.mjs` (Chromium, the page's own buttons and file chooser).

## 35. A view-only copy (Brad, 18 Nov 2026)

Brad: *"I need a button that allows me to essentially clone the entire dashboard and remove a few buttons. When I push it
out for people to use, I don't want them to have access to manipulate values or numbers. When published for mass viewing,
I'd like it to remove the entire Data Checks area and the Setup area. The data through month and first FY should be locked
and not editable. There should be no buttons for imports and no ability to save. It would be a view only file. I still
want them to have the ability to select services or select PMOs for filtering."*

**Publish view-only copy…** (Manage data) downloads `APEX view only - data through {Mon-YYYY} - {date}.html`: this page's
plan as it is on screen, marked `viewOnly: true`. The keeper's page and its own file are not changed.

A page that opens such a plan:

- **carries only what its screens show** (Brad, 5 Dec 2026; below);
- **has no Data checks and no Set up** in its menu (Not Allocated, Import report, What changed and Settings are not
  reachable; a view asked for anyhow is the Summary);
- **has no Manage data**: no Import CCaR pull, Import from last version, Save, Save a copy or Publish view-only copy, and
  no "Unsaved changes";
- **says Data through as words** beside a "View only" mark, and the day it was published (§48; First FY was said too until
  §48); their boxes are not on screen;
- **keeps what only changes the reader's own view**: the Filter's service and lane switches, and every picker (PMO,
  appropriation, fiscal year) on My PMO, the Award calendar, Charts, Requirements and the rest;
- **keeps what only reads**: Export Excel, the slide pictures, and Publish PDFs' downloads. On Publish PDFs the boxes that
  change the plan (descriptions, FM Leads, program title, emblem, the unfunded-list import and Remove) are not drawn. Its
  workbook has **no Import Report and no Settings sheet** (the copy has neither view; they carried the typed Authorized amounts,
  goals and overrides, and the rows by file and row), and its Raw Data and BAE Report sheets have only the columns the copy
  holds;
- **sends its reader to nothing it lacks.** Where the keeper's words name the Import report, Settings, What changed or an
  import, the copy's say whoever keeps the plan has the detail, or leave the pointer out: the Summary's and the PMO tabs'
  notes (`eng_seeList`), the Award calendar's and My PMO's Special CCaRs, What moved's *And N more*, its *Only one pull so
  far*, and the BAE Report sheet's total row. Help's first note names every view the guide mentions that a copy has not got.
  The keeper's words are unchanged. `SP.holdPull` in a copy refuses, saying the copy carries the earlier pull What moved
  compares with and holds none itself.

**The lock is in the store as well as on the screen.** `SP.applyImport`, `takePlan`, `takeSettings`, `setSettings`,
`setUfr`, `removeUfr`, `setPublish`, `saveFile` and `saveCopy` each refuse on a view-only plan, so a control left on a
view by mistake still cannot move a figure or write a file. It is a lock on the page, not on the file: someone who edits
the file's text by hand can undo it, so a view-only copy is for convenience and safety from accidents, not a control on
who may see or alter the data.

**What the copy carries: only what its screens show** (Brad, 5 Dec 2026, on the readiness review: *"no deleted Unfunded
lines, no tracker originals, no people's names, no Settings or Import Report sheets in the copy's Excel. The copy's Raw Data
sheets stay, but only with columns some screen or export of the copy uses"*; the people's names were put back the same day,
§81: *"Names need to stay. This isn't PII."*). A copy is a file anyone can open in a blank APEX with Import from last
version, so what it leaves out is left out of the file, not only off its screens (`SP.viewOnlyHtml`):

- **Every row of every pull, with the columns the copy's screens read** (`SP.COPY_COLS`, in `30-import.js`, each with what
  reads it: FY, CCaR No, Title, Budget, Plan Event, Date, Amount, Alloc, Event Description, PMT PID#, PMO and Sub-PMO, and of
  the extra columns SRRB), and the people's names (Contracting POC, Material Lead, PM/TPOC), which no screen reads and the
  copy's Raw Data sheets print (§81). Every other column is blank: the 17 no screen reads, Month among them (a row's money is
  placed by its Date). A row keeps its 32 places, its reasons and the text it could not read of a kept column, and loses the
  file, sheet and row it was read from (only the Import report names those).
- **The pull each appropriation is compared with** (§77), for Charts' *What moved*, its one reader in a copy: every row, with
  the columns What moved reads (`SP.COPY_PREV_COLS`: FY, CCaR No, Title, Plan Event, Date, Amount, Alloc and PMO) and no extra
  column.
- **The BAE report** with the four columns read and Budget Flex 02 (`SP.copyBaeCols`), and its total row; not the report it
  replaced.
- **The unfunded lists as the keeper's screens show them** (`st_voUfr`): the keeper's added lines and edits in, as plain
  values, deleted lines gone, no `ufrEdits` (no tracker originals, nothing to restore, no log). A line keeps its place, rank,
  New and Edited marks (which fields, never their old values) and gets a rank key that names nothing; the keeper's ranking is
  written again in those keys, without the lines and titles the copy does not hold. Exec ready? and SFCB action on Mandatory
  lines (§49) and the answers on combining (§67) are kept for the lines the copy has.
- **Not**: the import history, the last import report, the SFWG's ticks and notes (§70) and its ranking of the funded
  requirements (§89).

Every view of the copy (each picker at each choice, each opener pressed, the switches off), its Help, every export, every
spend plan PDF and every picture is exactly what a page holding the keeper's whole plan makes, to the byte (a workbook's clock
aside): `test/view-only-carry.test.mjs` holds it on a plan with a word of its own in every column, so a screen or export that
starts to read a column the copy leaves out fails there, and the column belongs in `SP.COPY_COLS` first. Measured with every column
filled, two pulls (review C12): 4,000 rows 4.0 → 2.7 MB, 20,000 rows 16.7 → 10.1 MB, 50,000 rows 40.5 → 24.1 MB; the 50,000-row
copy opens in about 1.6 s (was 2.1 s).

**A copy is not a dead end.** A full APEX takes the plan out of a view-only copy (Import from last version, or Import) and
stays a full APEX: the mark is not carried. What it says it took is what a copy carries, and it says the file was a view-only
copy and what one lacks (`ST_COPY_LACKS`). A line's Edited mark is not taken (there is no tracker line behind it to go back
to); its New mark and rank key are.

`test/view-only.test.mjs`, `test/view-only-carry.test.mjs`.

## 36. "Unobligated Requirements" (Brad, 19 Nov 2026)

Brad: *"Instead of saying Not Allocated Requirements below charts can we now call it Unobligated Requirements. Seems to be
some confusion."* The lists of §5 hold every counted row not marked Actual Execution, which is what is not yet obligated;
"Not Allocated" is only one of the CCaR statuses among those rows. So the heading is **Unobligated Requirements** wherever
a list is headed: under each slide block, on the appropriation views and the PMO tabs, the Data checks view (its menu item
is **Unobligated**), and in the workbook (the bar under each block, and the sheet, now named **Unobligated**). Earlier
sections of this contract say "Not Allocated" for these lists; read them as this heading.

Nothing but the words changed: the items, their order and their figures are as they were. A row's Status still reads
"Not Allocated" where that is its CCaR status, and so does the tag rule of §5. The words are `SP.UNOB_HEAD` and
`SP.UNOB_WORD`, in one place, so the screens and the workbook cannot head one list two ways.

## 37. Unfunded (UFR), under Browse (Brad, 19 Nov 2026)

Brad: *"We need to create a UFR section under Browse. Once I upload the UFR listing, I want the list to be seen there with
other features like filtering, PMO filter, etc."* He saw a mockup drawn inside a view-only copy and answered: amounts in
**$K**; the import button and the "To check" notes **stay where they are** (Publish PDFs), not on this page; *"I like the
rest [as] it is designed."*

The menu item is **Unfunded**, the last under Browse; the page is titled Unfunded requirements (UFR). It is in a view-only
copy too (§35), and works the same there. Top to bottom:

- **Pickers, first on the page:** Choose your PMO, Appropriation, FY, Funding status, a Find box (part of a title or of
  a CCaR number), and Clear filters. Funding status offers the values in the tracker's own column. There is no Exec ready
  picker (Brad, 19 Nov 2026: *"No need for an exec filter"*); the Exec ready? column and the Exec ready tile stay. A choice the list no longer holds is taken off, never left hiding every line.
- **Four tiles:** Total unfunded; Exec ready (lines whose Exec Ready? begins with Y); SFCB approved (lines whose SFCB
  Action says approved); Not in the spend plan (lines with no plan event).
- **Two charts:** unfunded by PMO, largest first, each bar in the PMO's published colour (§33.9); unfunded by service.
- **The list,** by appropriation and fiscal year, in rank order: Rank, Requirement (title and CCaR number), PMO, a column
  per service, Total, Funding status, Exec ready?, SFCB action, and Approved in plan (or "Unfunded only"). A total row.
- **A line pressed** opens beside its spend plan: Approved, Obligated, Remaining, Required (Approved plus this unfunded
  amount) and Delta, with a button to open it in Requirements. One line is open at a time.

Rules (`SP.ufrView`):

- **Amounts are whole $K** (`SP.fmtK`), as the tracker is kept.
- **The pickers and the Find box narrow the list, and everything follows:** the count, the tiles, both charts, the total.
- **A service switched off in the Filter is left out of every amount, column and total,** and of Approved in plan, as on
  every other view. The lane switches do not apply: the tracker has no lanes.
- **A line's PMO and its place in the spend plan are the published plans'** (`SP.publishData`): its PMO is read by name or
  code; a prime contract's record is over every PMO; a line with no plan event under its record is "Unfunded only". So
  the screen and the PDFs cannot say different things about one line.
- A line of a year APEX shows no figures for is not shown, and the note under the list counts it.
- An amount the tracker gave under no service has a column of its own, "No service".
- Nothing on this page changes the plan.

`test/ufr-view.test.mjs`.


## 38. On a phone

Brad, 19 Nov 2026: *"Possible to make it phone friendly viewable? I like how it looks now but is there a way the UI when
seen on a phone is good?"* The page is the same page with the same colours. At **640 px and narrower** only what a small
screen cannot afford changes; a wider window is exactly as before.

Measured at 390 px before this: the top bar and the open menu filled the first 400 px of the screen, the top bar stayed
pinned over about 170 px of it, the Calendar scrolled the whole page 422 px sideways and Charts 25 px, and tiles ran one
to a row.

- **The menu is folded behind one button**, "Menu", which names the view on screen (`#uiNavBtn`, in the page at every
  width, shown by the stylesheet). Pressed, the menu opens as a list two items wide, each a finger high; a view chosen
  folds it again. Whether it is open is never saved.
- **The top bar scrolls away.** The CUI line and the Menu button stay pinned. `--topH` is what is pinned, so headings
  that stick under the top stick under exactly that.
- **A change of view** leaves a reader who has scrolled past the top bar at the Menu button, not back at the top bar.
  Where the reader was is decided before the view is redrawn.
- **Nothing scrolls the page sideways.** A wide table scrolls in its own box (`.tw`, which hidden labels are now placed
  against: one placed against the page widened it by the table's width). The PMO scoreboard scrolls in its card.
- **A wide table keeps its first column** while it is scrolled sideways: the spend-plan tree's row names and the
  Calendar's requirement, with the Calendar's PMO headings kept in view.
- **Tiles are two to a row.** What is pressed is at least 36 px high (30 px inside a table, so rows keep their height);
  pickers and the Find boxes are 16 px type, so a phone does not zoom the page to type.

Not changed: the figures, the words, the workbook, the PDFs, printing, and every window wider than 640 px.

`test/phone.test.mjs` (the layout is measured in Chromium at 390, 360, 641 and 1366 px).

## 39. The unfunded list is imported in Settings

Brad, 19 Nov 2026: *"Let's move it to the Setup section."* This replaces §33.3's and §37's place for it.

- **Settings** (under Set up) has the section **Unfunded list**: the lists loaded (year, file, day loaded, lines, total),
  **Remove** beside each, **Import unfunded list…**, and **To check on the unfunded list**. It sits after Special CCaRs.
- **Remove asks first** (review B10): *Remove the FY2027 unfunded list, “UFR Tracker FY27.xlsx”: its 3 lines,
  $1,700,000.00, as the tracker has them? Only importing the tracker again brings them back. Lines added by hand, ranks and
  changes made to its lines are kept.* The lines and total are the tracker's as imported (`SP.state.ufr`), not the row's
  count, which adds the lines typed in. Cancel changes nothing. A year left with only lines added by hand (its tracker
  removed) reads *FY2027: no tracker loaded · 1 line added by hand · $100,000.00*, with no Remove: it was listed as
  “unnamed file”, loaded on no day, with a Remove that did nothing. `test/ufr-remove.test.mjs`.
- **Publish PDFs** shows which lists are loaded, a button that opens Settings, and how many things there are to check.
  It no longer imports or removes a list.
- **Unfunded**, with no list loaded, points to Settings.
- **A view-only copy** has no Settings: Publish PDFs there shows the lists loaded and what to check, as before, and
  nothing imports or removes a list.

What is read, what is kept and what is checked are unchanged.

`test/publish.test.mjs`, `test/ufr-view.test.mjs`, `test/view-only.test.mjs`.

## 40. A short form of a PMO's name on the unfunded list

Brad, 19 Nov 2026: a tracker line whose PMO read "PROP" was printed in a block of its own at the end of the
appropriation's PDF, and was not on Propulsion's own PDF.

A tracker line's PMO is matched, in this order: a PMO's name; its code ("PP"); then **a short form** (`pb_pmoShort`):
the text, without anything in brackets and without the words PMO, office, team, program or IPT, is read as the one PMO
each of whose words begins (three letters or more for the first), or is begun by, a word of that PMO's name, in order.
"PROP" and "Propulsion PMO" are Propulsion (PP); "Maint Sys" is Maintenance Systems (MxS). A text that fits two PMOs
("Systems"), or none, is not a short form, and §33.3's rule for an unknown PMO applies as before.

- The line then sits in that PMO's existing block on the appropriation's PDF and is on that PMO's own PDF, and the
  Unfunded view lists it under that PMO.
- What was read is said once per spelling under "To check on the unfunded list": *The unfunded list's PMO "PROP" is
  read as Propulsion (PP).*
- Where the spend plan has that CCaR record under one PMO and the short form reads as another, the plan wins and the
  note says so.

`test/publish.test.mjs`.

## 41. Pictures of a PMO's blocks; no CUI marking on a picture

Brad, 19 Nov 2026: *"Need to add screen captures for the PMO charts. Right now I only have it for the appropriation
level spend plan charts. Also, need to remove the CUI statement from the screen captures. It will be on the slides the
images are put on."* This changes §6 item 14 and §10 for pictures.

- **No CUI marking is drawn on any picture.** The two 30 px bands it stood in are left white, so a table sits where it
  did. `SP.PIC_CUI = true` draws it as before; only a test comparing with an older build sets it. The workbook's Slide
  Snapshots sheet keeps its CUI lines, and its line 2 now says the pictures *carry no CUI marking* (`SP.PIC_CUI_WORDS`).
- **A PMO's block has a picture**: `SP.blockCanvas(block, model, {pmo})`, and the same third argument on `SP.blockPng`
  and `SP.copyBlockPicture`. Title `PMO: {label} - {Ap} FY{fy} - Spend Plan (slide-ready)`; first column headed
  *Requirement Title*; one row per requirement title of that PMO in the block (the tree's Title level, in the model's
  order), each with its total and months; then the block's own Monthly Totals, Cumulative Totals, Obligation %, OSD
  Goal % and OSD Status, exactly as an appropriation's picture draws them.
- **Its size.** 2000 px wide. 675 px high when its rows fit; with more rows it keeps its width's scale and is as tall
  as they need. An appropriation's picture is unchanged: always 2000 x 675, shrunk to fit.
- **Where.** By PMO has Copy picture and Save picture on each block. Save all pictures adds every PMO block under
  `By PMO/PMO {code} - {Ap} FY{fy}.png` (`SP.pictureName`). Slide blocks says so.
- A filtered picture still says what it shows. (§42 took that line out.)

`test/pictures.test.mjs`, `test/pmo-pictures.test.mjs`.

## 42. No words above a picture's table

Brad, 20 Nov 2026, of the *Services shown: all; lanes shown: Discretionary* line at the top left of a filtered picture:
*"I don't want any of the verbiage in the top left."* A picture is its table and nothing else. A filtered picture is
drawn from the filtered figures as before, and no longer says so: the screen it was made from says what is shown, and
the zip of all pictures still ends in `[filtered]`. `SP.PIC_CUI = true` (the older-build comparison's switch) draws the
line and the CUI marking as before.

`test/pictures.test.mjs`.

## 43. My ranking of the unfunded list

Brad, 20 Nov 2026: *"I want the unfunded section to allow me to be able to adjust the rank from 1-N. I want to be able
to pull it up, import data, and adjust within my non-published view. My ranking overrides any imported data. For any
disconnects, flag it. Imported tables should overwrite all other data, based on a combination of CCaR Record and Plan
Event Title."*

- **Where.** On the Unfunded page of the keeper's own file, each line's rank is a box that can be typed in, with up and
  down buttons beside it. A view-only copy shows the ranks as text and has none of this.
- **1 to N** is within an appropriation and fiscal year, as the tracker ranks its tabs. A rank typed is the line's place
  in that whole list, whatever the pickers are showing; past the end is the last place.
- **The first change to a group makes the whole group the keeper's**: every line of it, in the order then on screen
  with the one line moved. `state.ufrRank['ap|fy']` is that order, a list of `{k, c, t}`.
- **What a line is known by:** its CCaR record and its title together (`SP.normKey` of each, so case and spacing do not
  matter), within its appropriation and fiscal year. The tracker's column is *Requirement Title*; that is the title
  meant. Two lines with the same record and title are told apart by their order on the tracker.
- **Importing the tracker again** replaces that year's list whole: every amount, PMO, status and word is the new
  tracker's. The ranking is not touched, and stays on the lines it knows. A line the keeper has not ranked comes after
  the ranked ones, in the tracker's order.
- **The keeper's rank is the rank everywhere** (`SP.ufrRanked`, applied where the screens read the lists): the Unfunded
  page, the PDFs' unfunded lists, a view-only copy.
- **Disconnects are flagged**, on the Unfunded page (*Your ranking: to check*) and under Settings' *To check on the
  unfunded list*: a line on the tracker the keeper has not ranked (*not ranked by you*); a ranked line the tracker no
  longer has; a ranking whose list is not loaded. A line ranked differently from the tracker is not flagged (§73).
- **Undoing.** *Use the tracker's ranks* on a group's heading takes its ranking off. *Take the lines no longer on the
  tracker out of your ranking* clears those flags.
- The ranking is saved in the file and comes across with **Import from last version**. A group never ranked is exactly
  as the tracker has it.

`test/ufr-rank.test.mjs`.

## 44. The SRRB list

Brad, 20 Nov 2026: *"I also need to create a new SRRB section in the Briefing section. The intention here is to provide a
consolidated list of requirements that require an approved Service Requirements Review Board form. I have repurposed my
source file and changed column Y from Quantity to SRRB. It will now say Yes or be blank or say No. I need anything with
Yes to populate in a listing format. Ideally we need to see the Requirement name (Plan Event Title), PMO, Service
funding broken out by service."* A mockup was agreed first. His answers to the questions asked with it: *"One line per
consolidated plan event title. I only want those that show Yes to populate on this list. I want all listed whether
obligated or not. Plan Event amounts. Leave off list for No and blank."* Tracking the form's approval and an Excel sheet:
*"Maybe later."* Screen only to start.

- **The column.** It is found by its heading, `SRRB` in any case, wherever it sits in the pull (`SP.srrbOfRow`). The pull
  is still read by its headings, so Quantity being gone is only a column the Import report says is not in the sheet.
  A row is marked when its cell reads **Yes** or **Y**, in any case (`SP.srrbYes`); No, blank and anything else is not.
- **Menu:** *SRRB*, under Briefing, between Slide blocks and Publish PDFs. A view-only copy has it.
- **A line** is one plan event title (`SP.normKey`) within an appropriation and fiscal year, over every CCaR record and
  PMO it is on. Its amounts are its rows marked Yes, added up by service: the CCaR plan's amounts, awarded or not.
  It shows the title (the spelling most of its rows use), its CCaR numbers, its PMO or PMOs, its award months
  (as Dec-2026; three, then "+N more"; "No date"), a column per service, and the total. $M.
- **Rows of the same plan event that are not marked Yes are not in its amounts**; the line says how much that is.
- **Counted rows only**, as every view: what the Filter's services and lanes show, of First FY or later, in the years
  shown. A service switched off has no column.
- **Order:** appropriation, fiscal year, PMO (the model's order, by a line's first PMO), then title.
- **Above the list:** pickers for PMO (any PMO the line is on), appropriation and FY, a Find box (plan event or CCaR
  number), Clear filters; four tiles (the total, the count, the largest PMO, the largest service); and two charts, by
  PMO (each PMO's own marked rows) and by service. The count, tiles, charts and total follow the pickers.
- **A line pressed** opens Requirements searched for that plan event. Nothing on the page changes the plan.
- A pull with no SRRB column: the page says so. A column with nothing marked Yes: the page says that.

`test/srrb.test.mjs`.

## 45. Mandatory plan events as unfunded lines

Brad, 20 Nov 2026: *"It is looking like our Mandatory funding will not be coming to us and these items will need to be
treated as unfundeds. Let's walk through how we should handle this since we're tracking them in CCaR until told
otherwise."* A mockup was agreed first. His answers: all Mandatory; no Mandatory has been obligated; *"For now, let's
only affect the Unfunded page. If it works out, we can expand"*; *"I have multiple Plan Events in a CCaR Record in some
instances. On the unfunded list, they need to be viewed separately"*; marked *Mandatory*; a view-only copy made with the
switch on keeps it, and its readers cannot change it; the PDFs stay as they are for now (*"If we add them as unfundeds,
we'd then have to remove approved amounts from the PDFs so they reflect as true unfundeds and so that we stay in balance
with discretionary funding totals"*); a record on the tracker too is listed and flagged.

- **The switch** is on the Unfunded page of the keeper's file: *Mandatory funding not received: list Mandatory plan
  events as unfunded*. `state.ufrMand === true` when on (`SP.setUfrMandatory`). It is there with no tracker loaded too.
- **A Mandatory line** (`SP.ufrMandatory`) is one plan event within a CCaR record, appropriation and fiscal year, over
  its counted rows on a Mandatory budget (`SP.laneRule`: the budget's name says Mandatory), by service. Rows of the same
  plan event on Discretionary budgets are not in it. Funding status reads *Mandatory*; Exec ready and SFCB action are
  blank. The lines are worked out from the pull each time and never stored.
- **On the page** each is marked with a *Mandatory* tag and a tinted row. *Approved in plan* is the line's own amount,
  which is what the plan still carries for it. Opened, it says what it is and that the spend plan still counts it.
- **Totals.** Total unfunded, the charts and the total row take the Mandatory lines in. A fifth tile, *Mandatory, not
  received*, gives their sum and how many.
- **Rank.** A Mandatory line is numbered after the tracker's lines of its appropriation and year (`SP.ufrWithMandatory`)
  and is ranked by the keeper like any other (§43). It is never said to differ from a tracker it was never on. The
  ranking remembers which of its lines are Mandatory (`m: 1`), so with the switch off they are flagged for what they
  were.
- **A CCaR record on the tracker that has Mandatory plan events too** is listed both ways and flagged under the switch,
  to be checked for counting twice.
- **Nothing else changes.** The spend plan pages, the Overview, the pictures, the workbook and the PDFs still count
  Mandatory as Approved, and the PDFs' unfunded lists are the tracker's alone, numbered 1 to N.
- **A view-only copy** made with the switch on lists them, says so, and has no switch. Import from last version brings
  the switch when it was on.

`test/ufr-mandatory.test.mjs`.

## §46 Your order of PMOs and titles; Full screen

Brad, 21 Nov 2026: *"I would like to have the published view always open in full screen"* and *"can we have it to where
the user can move pmos around at the appropriation levels or at the most be able to move c-car record groups around
within the spend plan table"*. His answers: *"Let's add a button for full screen at the top. Each user can reorder as
they see fit. Each user should have full customization of the order. The [CCaR] title level should be the lowest
possibility for moving a grouping around. Therefore plan events cannot be rearranged only at the record title level."*

- **Full screen** is a button in the header, before Help, in the keeper's file and in a view-only copy. It asks the
  browser for its own full screen; pressed again (or Esc) it leaves. A page cannot enter full screen by itself on
  opening: the browser allows it only on a click. Where the browser has no full screen (an iPhone's Safari) the button
  is hidden.
- **Your order, by dragging only.** Later the same day: *"I want them to be able to click and drag only. I don't want
  arrows and numbers for the movement of records in the spend plan."* On each spend plan table (an appropriation page's
  block, and a block on By PMO) every PMO and every title (the CCaR record title, level 2) that has another beside it
  is dragged by its label (a grip ⠇ is drawn before it; the row is draggable only while its label is held, so figures
  can still be selected and copied). Dropped on a sibling's row (the same level, under the same PMO) it goes before or
  after that row by which half the pointer is in; a gold line shows where. Dropped anywhere else it does not move. Plan
  events and CCaRs do not move; they stay largest first. Alt with the up or down arrow on the label moves it one place,
  for the keyboard (Section 508), with no control on screen.
- **Whose.** The order is the person's own, kept in this browser (localStorage `sfcbsp.order`), never in the file, the
  plan or a view-only copy anyone else opens; nobody else sees it. It changes no figure. The workbook, the PDFs and the
  pictures keep the standard order.
- **Where it applies.** A PMO's order is per block (appropriation and fiscal year). A title's order is per block and
  PMO, so the titles stand in the same order on the appropriation page and on that PMO's By PMO page.
- **New lines.** A PMO or title not yet placed (new in a later pull, or never moved) follows the placed ones in the
  standard order. One a switch hides keeps its place.
- *In your order* and a *Standard order* button show beside a block that has been moved; Standard order clears that
  block's PMO and title order.
- **Printing.** Brad: *"The drop-down arrow and three dots should not print."* The browser's Print shows neither the
  ▸/▾ arrows nor the grip, nor *In your order* and *Standard order*; the rows print in the person's order. Copy picture,
  Save picture and the PDFs are drawn from the figures and never carried either.
- **A phone** may not drag table rows: iPhone and Android browsers differ. The order set on a computer is not carried
  to a phone (each browser keeps its own).

`test/your-order.test.mjs`.

## §47 The assessment of 21 Nov 2026: what was built

An assessment of APEX for its 3,000+ readers (ten reviewers by lens, 85 issues, each checked by two skeptics, ranked)
was given to Brad on 21 Nov 2026. His answer: *"Proceed with all recommended updates."* On the questions put to him he
said to leave as they are: how a CUI file is distributed and named, the people's names the copy carries, readers seeing
the unfunded ranks, and a hand reconciliation. The small version each skeptic and the ranker recommended was built; the
items that would reverse an earlier decision were held for him (the keeper's To check notes and Descriptions in a copy,
a reader's "Download this list", First FY in a copy, menu renames, the publish file name, Back staying inside APEX, PDF
tagging). Each item's detail, the sections it touches and the proof that its check fails without it are in
`docs/notes-group-a.md`, `notes-group-b.md` and `notes-group-c.md`; tests `review-a`, `review-b`, `review-c`.

**Finding things (group A).** My PMO and By PMO start on the one office remembered in this browser and link to each other
(other pickers still open on All, §21.2, §26, §37). Requirements gains a *Projected award* picker and an *Order* picker
(this screen only); matches on a title or CCaR number are listed first; Enter opens the first; up to 500 are listed (was
200). A requirement's detail lists plan events before budgets (more than three budgets fold), and shows Sub-PMO, PID and
each plan event's description, which the search also reads; people's names are never shown or searched. My PMO gains a
*Coming up* picker and total. Unfunded and SRRB jumps open the line's own appropriation and year; a line with no plan event
has no jump. On a narrow screen a pressed requirement scrolls into view with the keyboard on it. A view-only copy has
*Find a requirement* and *My PMO* buttons above the Summary. Unfunded group headings say how many lines and whose ranks.

**Phone, print, Section 508 (group B).** No page scrolls sideways at 390, 360 or 320 px; the requirement column stays put
when a wide list is scrolled; an opened Unfunded line keeps to the screen. Keyboard focus shows on the menu; picker and
box edges reach 3:1. Print is landscape with colours, and its top line names what was picked on the page. Long lists keep
their headings in view (641 px and wider). A *Skip to the page* link; the window title is `CUI - <view> - APEX FY<year>`,
and in a view-only copy adds the data month and the publish day (one rule, with group C's I10 and I58). A view-only copy
drops the plain "Opened the plan saved…" notice (warnings still show; First FY stays). Awards by month has a figures table
under it, and late segments are hatched. PDFs carry their language and show their title. A view-only copy's Help is the
same guide filtered and reordered for readers, with a contents list.

**Figures and words (group C).** The Charts scoreboard share now uses the same requirements as its Plan and Awarded
columns (a plan below zero counts; a year with no OSD goal stays out, §26). With the Filter's Mandatory lane off, §45's
Mandatory lines leave Unfunded (tracker lines do not). The Mandatory card says it is the whole pull. A PDF's top line is
*Data uploaded <oldest pull> | Data through … | Printed …*. With a BAE report loaded, *Approved (CCaR plan)* is said where
the CCaR plan is meant, and the Unobligated list says how its total differs from the table's. Each appropriation page's
Unobligated list is folded closed under its heading (count and total shown; every item kept; printing opens them). A
*Show everything* button appears while a Filter switch is off, and opening says which. If scripts cannot run, the page says
after a few seconds to download the file and open it in Edge, Chrome or Safari. A view-only copy says *Published <day>*.
The import question (§11) also asks when a year's Obligated falls by more than $5M and 5%, naming both files. Menu, Filter
and Manage data redraw only the bars.

## §48 What a reader's copy shows, and two menu names

Brad, 22 Nov 2026, on the questions §47 held: *"Hide."* (the keeper's To check notes and the Descriptions column in a reader's
copy), *"Drop it."* (First FY in a reader's copy), *"Change."* (the menu names), and on the publish file name: *"I plan to save each
publish by end of month as a matter of record. Leave filename as APEX."*

- **A view-only copy's Spend plan PDFs page** lists the PDFs and the unfunded list loaded, with no *To check* notes and no
  Descriptions column. The keeper's file is unchanged.
- **A view-only copy's header** says *Data through …* and *Published …*; First FY is no longer said there (it still decides what is
  counted, and the keeper's Manage data bar still sets it). This reverses §35's "Data through and First FY are said as words".
- **Menu names:** *By PMO* is **PMO spend plan**; *Publish PDFs* is **Spend plan PDFs** (§33's own name). The view ids (`pmos`,
  `publish`), the pictures zip's folder (*By PMO*) and every figure are unchanged. At 1,400 px and narrower the menu is 128 px
  with 5 px button padding, so both names fit on one line beside a CCaR-deep tree at 1,366 px (`scope-review` UX-1).
- **The view-only copy's file name is unchanged**: *APEX view only - data through <month> - <day>.html*, dated so a month-end copy
  kept as the record can be told from the next.

`test/view-only.test.mjs` (the plan carries a note to check; the copy shows none and no Descriptions column).

## §49 The Unfunded page's own controls (Brad, 22 Nov 2026)

*"To avoid confusion, let's add a filter for unfundeds to select each Appropriation. Let's remove the up and down buttons for
unfundeds. Let's enable the ability to click and drag them around to reprioritize. I also need summary totals at the bottom of
each unfunded so I can see the total by service and the overall total. Let's also breakout the CCaR record number into it's
own column under CCaR Record instead of including it in the Requirement Title. For anything in mandatory give me the ability to
change the status for Exec Ready? and SFCB Action. I also want the unfunded list to be filterable by PMO."*

- **Appropriation:** a row of buttons above the pickers, *All appropriations* then each appropriation the lists hold, the one
  in use pressed (`aria-pressed`). It replaces the Appropriation picker. The PMO picker (there before, as *Choose your PMO*) is
  now labelled **PMO**. Both are in a view-only copy.
- **No ▲ ▼.** In the keeper's file a line is dragged by its title (the §46 grip and drag: draggable only while the label is
  held) and dropped above or below another line of the same appropriation and fiscal year; it takes that place in the whole
  list (§43's `SP.ufrMove`), so with a PMO picked it goes just past the line it was dropped on. Alt with the up or down arrow on
  the title moves it past the line shown above or below. The rank box stays (Brad asked only for the buttons to go). A drop on
  another list does nothing. A view-only copy has nothing to drag.
- **Totals:** under each list a *Subtotal, <appropriation> FY<year>* row, by service and in all (*(the lines shown)* when the
  pickers hide some of it); after every list the *Total unfunded* row (*, every list shown* when there is more than one).
- **CCaR Record** is a column after Requirement; the title cell holds the title (and the *Mandatory* tag) alone.
- **Mandatory lines' Exec ready? and SFCB action** are the keeper's: a picker (blank, Yes, No) and a text box (suggesting the
  words the tracker's own SFCB column uses). Kept in the plan as `state.ufrMandSet = {SP.ufrMandKey(line): {exec, sfcb}}`, the
  key being appropriation, fiscal year, CCaR record and plan event title (as a ranking knows a line), so a new pull keeps them;
  both blank takes the line out. `SP.setUfrMandStatus(key, field, value)` refuses in a view-only copy, refuses an Exec ready?
  other than Yes, No or blank, and marks the plan unsaved. `SP.ufrWithMandatory(ufr, Mfull, set)` puts them on the line, so the
  Exec ready and SFCB approved tiles count them by the same rules as a tracker line. A plan whose table is not text by line is
  not opened. Import from last version carries it; a view-only copy shows them as text. The tracker's own lines stay read-only:
  they are the tracker's.

`test/ufr-49.test.mjs`; `ufr-view`, `ufr-rank` and `ufr-mandatory` updated for the new columns, rows and drag.

## §50 Download this list (Brad, 22 Nov 2026)

A reader's *Download this list*, held by §47, built: beside each narrowable list a **Download this list (Excel)** button saves
exactly the lines on screen as one Excel sheet. Readers are the main audience, so it is in a view-only copy as in the
keeper's file; it only reads.

- **Where.** Requirements (Find): under the count line, above the table. My PMO: beside the *Every requirement* heading (that
  table is the list; the two short lists above it are not in the file). Unfunded: beside *Every unfunded requirement, by rank*.
  SRRB: beside *Every requirement that needs an approved SRRB form*. A list with nothing in it has no button (the page's
  "No … matches" line is drawn instead). Hidden in print (`.dlrow`, `.dlbtn`). A real `<button>`, keyboard-reachable, labelled
  (`aria-label` names the list); it wraps under the heading on a narrow screen.
- **What.** The lines the page has just drawn, read through the page's own functions (`ui_findList`, `ui_myPmoSel`,
  `ui_ufrData`, `ui_srrbData`): the pickers, the Find box and the Filter's service and lane switches applied, in the order
  shown. Requirements writes the lines listed (the first 500 when more match, as the page lists them, and the title says so),
  with the *Also matched …* heading where it falls. Nothing is worked out a second way: `SP.listOfFind`, `SP.listOfPmo`,
  `SP.listOfUfr` and `SP.listOfSrrb` (60-export.js, pure) only lay those lines out, and `SP.listSpec(L)` writes them.
- **Columns.** The screen's. Requirements: Requirement, CCaR, PMO (the screen's line under the title, split into columns),
  Appropriation, Planned, Awarded, Still to award ($M), Projected award (in the page's words); a total of the lines listed.
  My PMO: the same less PMO (the office is in the title). Unfunded: Rank, Requirement, CCaR Record, PMO, a column per service
  shown, Total ($K), Funding status, Exec ready?, SFCB action, Approved in plan ($K, or *Unfunded only*); each list's heading,
  its subtotal (*(the lines shown)* as on screen) and the total. SRRB: Requirement (Plan Event Title), CCaR records, PMO, Award
  date (the page's words, `SP.srrbMonthsText`, shared with the screen), a column per service, Total ($M), SRRB, and the amount on
  rows not marked Yes (the screen's note under the title); each heading and the total.
- **Figures** are numbers: $M as `cents / 1e8` with §8's format (and its `<0.01` twin), $K as `cents / 1e5` with
  `#,##0;(#,##0);-`. A rank that is a whole number is a number.
- **Marking and words.** The workbook's CUI header and footer (§8), a CUI line first and last on the sheet, the title, *Data
  through {Mon-YYYY} | Downloaded {date} | N lines, in the order shown on the page*, *Picked on the page: …* (each picker not on
  All, the Find box's words, or *nothing (the whole list)*) and *Filter: * with the page's own shown text. Frozen under the header row.
- **File name** (`SP.listFileName`): `APEX FY{E} - {Requirements|My PMO|Unfunded|SRRB} list - data through {Mon-YYYY} - {date}.xlsx`,
  with ` [filtered]` when the Filter hides anything, as §8's. The workbook's own name and every other export are unchanged.
- Written by the page's writer (§7) and downloaded through `SP.download`; no library, no network. Nothing in the plan changes,
  and nothing is marked unsaved. `SP.LIST_DL = false` draws the pages without the button (a switch for a comparison with an
  older build; nothing sets it today).

`test/list-download.test.mjs`.
## §51 Tagged spend plan PDFs (Brad, 22 Nov 2026: "add the tags")

Section 508 expects a published PDF to be tagged, so that a screen reader reads its content in order and knows a heading
from a table cell. Every spend plan PDF (§33) is now a tagged PDF. Nothing a reader sees changes: every page renders pixel for
pixel as before (checked page by page against the untagged build on the invented data).

- **The writer** (`SP.pdfBytes`, 47-pdf.js) takes `doc.struct`, a tree of nodes `{role, kids, attrs}` (Document, H1, H2, P,
  Table, TR, TH, TD; attrs Scope Column or Row, RowSpan, ColSpan). A text op with `sn` is that node's marked content (BDC with
  its MCID); every other op, rules, fills, the emblem and any text without a node, is an Artifact. It writes the structure
  elements, the parent tree, `/StructParents` and `/Tabs /S` on each page, and `/MarkInfo << /Marked true >>` with the
  `/StructTreeRoot` in the catalog. Without `doc.struct` the bytes are exactly as before §51, claiming no tags.
- **The reading order** (`SP.publishPages`, 46-publish.js): the CUI marking once, first; the status page (H1, its two tables
  as H2 with a table each, the notes as paragraphs); each section's opening page (H1 "FY<year> Spend Plan" and the
  appropriation); the section (H2), its totals by service (a table: services as row headings), then one spend plan table
  across all its pages: column headings read once, a group (PMO) cell spanning its rows, each record's title a row heading
  spanning its rows, its description, award dates, then each service (a row heading) with its five figures; the "All
  Other ... Contracts" line a row of its own; then the unfunded list (H1, a table: the line's title its row heading, each
  appropriation and year a row, subtotals and the total with their labels as row headings).
- **Artifacts:** on a continued page the header, the totals box, the column headings and a group's repeated label; the CUI
  marking after page 1, the file name and the page numbers on every page.
- **Size:** the tags make each PDF about 2.4 times larger (the largest invented one, a Full Fund plan of 16 pages, is 1.0 MB,
  was 0.4 MB). Making them takes about 1.6 times as long (11 PDFs: 240 ms, was 150 ms).
- **Not done:** the two standard fonts are not embedded (PDF/UA wants every font embedded; Section 508's checklist asks for
  tagging, reading order, language, title and table headings, which are done). An accessibility checker on a Windows machine
  (Acrobat's, or PAC) has not been run here; poppler reads the tree with no complaint.

`test/pdf-tags.test.mjs` reads every published PDF byte by byte: the catalog and pages; every text inside marked content;
the tree, the parent tree and the pages agreeing on every MCID; the CUI marking read first and once; the page frame never
read; every table square once spans are counted; every TH with a scope; the headings in order; one spend plan table over
several pages with its headings read once; a record's rows; the unfunded table row by row; and poppler's reading of it.

## §52 Mandatory lines on the PDFs' unfunded list (Brad, 22 Nov 2026)

*"If I click mandatory funding not received on the unfundeds, I need the Mandatory requirements that are now listed as
unfundeds to populate at the bottom of the PDFs in the order I've updated. On the appropriation ones and the PMOs where
aligned."* This revises §45 (which kept the PDFs to the tracker's lines) for the unfunded list only.

- With §45's switch on, `ui_pubData` gives `SP.publishData` the lists the Unfunded page shows (`ufrAll`: the tracker's lines
  and the Mandatory plan events, in the keeper's §43 ranking). Off, the tracker's alone, as before.
- In `SP.publishData` a Mandatory line is placed under its PMO (from the pull) and goes onto the unfunded list at the end of
  its appropriation's PDF and its PMO's PDF, sorted by rank as every line is. It goes nowhere else: it adds nothing to a
  record's Required (the spend plan pages already count its money as Approved), makes no "unfunded only" record and raises
  no flag. Every section's figures are exactly as with the switch off.
- Its Funding Status reads Mandatory, and its Exec Ready? and SFCB Action are the keeper's (§49). Under the list, a note:
  "Lines whose Funding Status is Mandatory are Mandatory plan events from the CCaR pull, listed as unfunded because
  Mandatory funding has not been received. The spend plan pages above still count them as Approved, and they are not in any
  Required." The list's subtotals and total include them, as the Unfunded page's do.

`test/ufr-mandatory.test.mjs` (§52 checks: each PDF's list in the keeper's order, by appropriation and by PMO; Required and
every section unchanged; off, the tracker alone; the printed list and its note).

## §55 Two downloads of the spend plan PDFs: Discretionary, and Discretionary and Mandatory (Brad, 22 Nov 2026)

*"Let's just have a button that allows me to download discretionary and then another button that allows me to download
discretionary and mandatory. In the discretionary it will put just the discretionary requirements in the body of the spend
plan and all mandatory requirements at the bottom in the unfundeds. For the mandatory plus discretionary download it
includes discretionary and mandatory requirements in the body of the spend plan and only my uploaded unfunded list at the
bottom."* This replaces §52 (the Unfunded page's switch no longer reaches the PDFs) and §53, which was never merged (the
PDFs do not follow the Filter: every service is counted, as §33 had it).

- Spend plan PDFs offers, for each document and for Download all, **Discretionary** and **Discretionary and Mandatory**
  (`ui_pubData(M, mode)`, `UI_PUB_MODES`, `ui_pubDocAs`). The file name ends ` - Discretionary` or ` - Discretionary and
  Mandatory` (the zip's too), and so does the name at the foot of every page.
- **Discretionary**: the body is a model with the Mandatory lane off and every service on (`ui_pubModelDisc`); the list at
  the end is the tracker's lines and every Mandatory plan event of the pull (`SP.ufrWithMandatory`, with the keeper's Exec
  ready? and SFCB action, §49), ranked together in the keeper's ranking (`SP.ufrRanked`), whatever the Unfunded page's
  switch. A Mandatory line adds nothing to Required. An appropriation or PMO whose money is all Mandatory still has a PDF,
  holding its status table and its list. The status page's notes say the figures are the Discretionary money alone, and the
  note under the list says what a Mandatory line is.
- **Discretionary and Mandatory**: the body is every lane; the list at the end is the tracker's lines alone, in the keeper's
  ranking (as before §52).
- The documents table counts unfunded lines both ways (`Discretionary / Discretionary + Mandatory`); each download is a column of its own, Discretionary and Discretionary + Mandatory, a Download PDF button in each.

`test/ufr-mandatory.test.mjs` (§55: both lists, by appropriation and PMO, in the keeper's order; the body's Approved each
way; Required; an all-Mandatory appropriation's PDF; the switch changing neither; the printed words) and
`test/publish.test.mjs` (the buttons, the names, the zip).


## §56 Menu capitals and the SFCB action picker (Brad, 22 Nov 2026)

*"First letter of each word should be capitalized in the menu. SFCB should have a drop down to select the four options from
the image I've provided."*

- Menu items: PMO Spend Plan, Slide Blocks, Spend Plan PDFs, Import Report, What Changed. The group headings are drawn in
  capitals already and keep their words. Text inside the pages that names a view is unchanged.
- A Mandatory line's SFCB action (§49) is a picker of the UFR tracker's four, in its order: Approved, Denied, Info Requested,
  Deferred (`UI_SFCB`), or blank. A value typed before §56 that is not one of the four is still offered as it was, until another
  is chosen. The store is unchanged (text, at most 200 characters).

`test/ufr-49.test.mjs` (§56 checks), with the menu names updated in `overview`, `phone`, `publish` and `srrb`.

## §57 The Mandatory mark, and Show (Brad, 22 Nov 2026: "Go with option 2 and add the filter")

The *Mandatory* tag in a line's title (§45) took room and pushed long titles onto two lines; the Funding status column already
says Mandatory. Now:
- No tag in the title. A Mandatory line has a 5 px bar in the ochre at its left edge and a softer tint (`#f8f2e6`), and a key
  above the table says what the bar means (`#uiUfrKey`, shown only when a Mandatory line is listed). The tint and the bar print.
- **Show** beside the appropriation buttons, while §45's switch lists Mandatory lines: *All lines*, *UFR tracker* (the
  tracker's lines), *Mandatory* (the Mandatory plan events). Every tile, chart, subtotal and total follows (`F.kind` in
  `SP.ufrView`); Clear filters takes it off, and so does turning the switch off. Download this list follows too.

`test/ufr-mandatory.test.mjs` (§57).

## §58 IPT on PMO Spend Plan (Brad, 23 Nov 2026)

*"Within the PMO spend plan sections, I want to add the ability to further filter down by the Sub-PMO column of the spend plan
source file. Let's call it IPT. This will give IPTs, Divisions, and Sections a more refined look at just their programs and
areas of responsibility."*

- Beside the PMO picker, **IPT**: *All IPTs*, then each Sub-PMO text (by normKey, its first spelling) on the rows whose PMO is
  that PMO, by name, then *(no IPT)* for rows with none (`ui_iptList`). Offered only when the PMO has a Sub-PMO to pick.
- Picked, the PMO's tab is the same engine on the pulls with every other IPT's rows left out (`ui_iptModel`, `SP.buildModel`
  with the Filter's switches and no BAE report, since the report's budgets are not split by IPT): the PMO table, each block,
  its tree, totals, strip and Unobligated lists. The title names the IPT, and a note says Authorized shows Approved. Another
  PMO's rows of the same Sub-PMO text are never counted.
- The choice is the page's (not saved); picking another PMO takes it off; the print line names it. A view-only copy has it.

`test/ipt.test.mjs`.


## §59 A drop-down on a phone does not reopen after a choice (Brad, 23 Nov 2026)

*"In the phone UI, whenever I click a filter option like PMO or Sub-PMO, it recycles and pops back up instead of selecting and
disappearing."* After a choice the page is drawn again and the keyboard was handed back to the same drop-down; a phone or
tablet opens a drop-down's picker whenever it takes the focus, so the picker came straight back. On a touch screen (`pointer:
coarse`, `ui_touch`) a drop-down is no longer given the focus back after a redraw (`ui_refocus`); with a mouse and a keyboard it
still is. Every drop-down on every page goes through it.

`test/touch-select.test.mjs`; checked in Chromium emulating a phone (focus after a pick on PMO, IPT, Unfunded PMO and
Requirements: on the drop-down before, on nothing after; a laptop unchanged).

## 60. Awards by month, cleaned up (Brad, 24 Nov 2026)

Brad, of the Charts view's first chart on his wide screen: *"Let's clean up this chart."* The figures and what each bar
is made of (§26) do not change; only how the chart is drawn:

- **A round scale.** The lines across the chart step by 1, 2, 2.5 or 5 times a power of ten ($M), about four steps up to the
  first step above the tallest month, each with its figure (it was 0, half and the tallest month: 0, 479, 959).
- **The Data through words have a band of their own** above the bars, beside the line where the closed months end; they
  ran into the first open month's figure when that month was the tallest. The closed months are shaded, as on the Award
  calendar.
- **Drawn at its own size.** The chart grows to fit its card only up to 1.3 times the size it is drawn at, so its words stay
  near the page's own on a wide screen; it still shrinks to fit a narrow one.

`test/charts.test.mjs` (the steps, their words, the band above every figure, the shading, the size).

## 61. Awards by month: the figures beside the chart (Brad, 24 Nov 2026)

*"Put the table beside the chart on wide screens."* Where the chart can be at least 1,000 px wide with the table of figures
beside it (a window of about 1,700 px and wider), the chart and its key are on the left and the table on the right; on a
narrower window the table wraps beneath, as before, and printed it is always beneath. The chart's column is never wider
than the chart may grow (§60), so the table sits against it.

`test/charts.test.mjs` (the two columns and what each holds, the column's width); checked in Chromium at 2400, 1920, 1600,
1366 and 420 px (beside, beside, beneath, beneath, beneath; no sideways scroll).

## 62. Charts: what moved since the last pull, will it reach the goal, and IPT (Brad, 24 Nov 2026)

Brad, of a mock-up of three additions (*"Concur on recommendations"*, then *"Go with B and build it"*):

- **What moved since the last pull** (`SP.movedOf` over `SP.diffPulls`, the pull on screen against the one it replaced,
  the lines the pickers leave). Five figures: moved later, moved earlier, new plan events (their amounts), dropped (theirs),
  and amounts changed in place (a changed line's change). A changed line's moved money (diffPulls' `moved`, which leaves out
  what only grew or shrank) is later when the months it went to are later than the months it left, weighted by the dollars,
  so a line that moved both ways counts by where its money ended up. By PMO as bars (earlier left, later right, never netted
  across PMOs) and the biggest moves later in a table (five, then how many more and how much), each with every month its
  money left and reached; a requirement still on the board opens from it. A line with a row that could not be read is in
  none of them, as on What changed. With one pull, the card says so.
- **Will it reach the OSD goal by September?** (`SP.goalLandingOf`). For each block the burn-up draws: obligated so far (the
  last actual month's Obligation %), where it lands at September on the plan as written, and September's OSD goal, as a bar,
  and in words beside it (*lands at 71.40% against 80.00%: short 112.30*, or *reaches the goal*). The dollars are the % of the
  slide block's own basis, so they cannot disagree with the %. A block's figure, so it follows the Appropriation and FY
  pickers and not the PMO picker, as the burn-up does. **Option B**: with FY on All, one line names the years that fall
  short; with an FY picked, each short year of it gets a table of the goal, the plan and the shortfall at 31 Dec, 31 Mar,
  30 Jun and 30 Sep (a quarter end with no figure takes the last month before it that has one).
- **IPT** on Charts: with a PMO picked, its Sub-PMOs as on PMO Spend Plan (§58). Picked, every PMO-side chart is the IPT's
  own rows (its model, `ui_iptModel`), and the count says which IPT; the goal card and the burn-up, block figures, do not
  change. A PMO set back to All, or to one without that IPT, takes the IPT off.

`test/charts-62.test.mjs` (both functions against inputs built by hand; the page on a plan imported twice, the IPT, and
option B); `charts.test.mjs` counts seven cards.

## 63. The Discretionary PDFs count each Mandatory line in its record's Required (Brad, 25 Nov 2026)

*"On the Discretionary PDFs, we have the Mandatory funded items as UFRs at the end of each report. I also need the mandatory
amounts to be included in the requirement totals on each line item, so that the unfundeds are also visible in the spend plan
itself just like the manual imports. If a record is already listed, the mandatory amounts should feed into that line's
requirement totals. The summary chart at the top right of the spend plan should also reflect those updates. The summary of
my UFRs should equal the sum of my shortfall/deltas."*

This replaces §52/§55's "a Mandatory line adds nothing to Required" for the Discretionary download. `SP.publishData` takes a
Mandatory line (`mand`) as it takes a UFR tracker line: into the atom of its appropriation, fiscal year, PMO (the pull's) and
CCaR record, by service, so Required = Approved + its amount and Delta = -its amount on that record's line. A record that
already has Discretionary money takes it on its own line; one with Mandatory money alone is a line of its own with Approved
$0, titled by its CCaR record's title, its plan events its description, and is not flagged. The section's totals by
service at the top right, the break page's Required and every subtotal follow, and in every Discretionary PDF the
unfunded list's total equals the sum of the Deltas of its spend plan pages. Approved, Obligated and Remaining stay the
Discretionary money alone, and the notes and the list's footnote say so. The Discretionary and Mandatory download is
unchanged (its body counts Mandatory as Approved and its list is the tracker's alone).

`test/ufr-mandatory.test.mjs` (Required, a listed record, a Mandatory-only record, the list against the deltas in every
document, Initial Spares, the other download unchanged).

## 64. A smaller page, and one copy of each builder (Brad, 25 Nov 2026)

Brad: *"Let's optimize code"*, then, of the measured options, *"Go with A and B"*.

- **A. The built page leaves out the comments.** `build.mjs` takes every comment out of the scripts (`stripJs`) and the
  style sheet (`stripCss`) as it assembles `apex.html`; each source file keeps its banner, and `assemble({keepComments: true})`
  still builds the page with them. The comments stay in `apex/src`, where the code is read and changed. The page went from
  1,095,571 to about 789,000 characters (28% smaller). `stripJs` reads the code token by token (strings, template literals
  and their `${…}`, regular expressions, a division after `i++`), so it never takes a `//` in an address or a pattern for a
  note; proved on the whole page by tokenizing it with and without its comments: 190,514 tokens, the same. Nothing on
  screen, in an export or in a PDF changes.
- **B. One copy of each builder.** My PMO, the Unfunded page and the SRRB drew their tiles with three copies of one
  builder and their bar lists with two: now `ui_tile` and `ui_bars` (the money format and the empty wording are arguments).
  `SP.ymOf` and `SP.fyOf`, which only a test called, are gone. `SP.savedHtml` and `SP.uiRender` stay: the tests' way to save
  and redraw the page.

`test/build-strip.test.mjs`: eleven pieces of code a simpler reading would get wrong, each the same value before and after
with its comments gone; the style sheet; the page smaller by at least a fifth, every file under its banner, and the page with
and without its comments opening with no script error.

## 65. One type system (Brad, 25 Nov 2026)

*"Take a look at font, font size, location and overall appearance and update to make it as professional as possible"*; of a
mock-up on My PMO and Requirements: *"Build it as shown, keep Calibri."* The screen only; the workbook, the PDFs and the
pictures are not changed. The last section of `src/style.css` lays it over the rules above it:

- **Sizes:** 11 fine print, 12 tables and labels, 13 body text, controls and the menu, 15 section and card headings, 20 page
  titles, 26 tile figures (there were thirteen sizes from 9 to 24). **Weights:** 400 text, 600 headings and names, 700 totals
  and tile figures; no 800.
- **Every figure in tabular digits**, so a column of money lines up digit for digit.
- **A page's header:** the title, then its description on the line beneath. The line naming what is shown ("All services,
  both lanes") shows only when something is filtered, in ochre as before; the Filter button already says it otherwise.
- **Tiles:** a small spaced label, the figure large, the line under it muted. **Lists of requirements** (My PMO): the name
  semibold in the link colour, underlined on hover. **The menu:** 13px items, group headings 11px and quieter.
- Kept: Calibri; the navy bands, the appropriation tables laid out as the slides are, every status's colour and word.

## 66. The requirement opened on Find a requirement, plainer (Brad, 26 Nov 2026)

Brad, 26 Nov 2026: *"make it more professional and ensure it is presenting useful information"*, keeping the list of plan
events, then *"a lot going on"* on the first mock-up and *"Build it as shown"* on the second. `ui_findDetail` draws, top to
bottom:

- **The name**, and one line beneath it: CCaR number · appropriation and FY · PMO › Sub-PMO.
- **Planned, Awarded and Still to award ($M)**, large, and a thin bar of the share awarded (its words in `aria-label`).
- **Plan events:** one line each, its name (and its tag, Unprogrammed or Forecast, when it has one) and its months added up,
  most money first. A word only where it says something: **Late** (a month past the data date not awarded), **Awarded** (all
  of it), **Part awarded**. Each line opens to its description, once, and its months, each with its amount and, where it
  applies, "awarded" or "not awarded". A line the search matched opens by itself.
- **PIDs and budgets** folded behind one line ("82 PIDs · 58 budgets"), opened when the search matched one (review I04 kept;
  a single budget is folded too now).
- **Open <appropriation> spend plan.**

Nothing on the card is a new figure: every amount is the requirement's or its plan events', as before.

## 67. One unfunded line for a requirement on the tracker with Mandatory not received (Brad, 2 Dec 2026)

Brad: *"In some cases, mandatory funding is allocated to a requirement, but this still short funding and is on my UFR list.
Can we consolidate into one UFR line? How do we handle a slight change in the Plan Event/Requirement Title name?"*, then
*"the tracker shows the shortfall beyond Mandatory"* (so the two are added) and *"Build as shown"* on the mock-up.
`SP.ufrWithMandatory(ufr, Mfull, set, pairs)`:

- **Pairing**, within an appropriation, fiscal year and CCaR record (a line with no record is never paired): the keeper's
  answer for the pair first (`SP.setUfrPair(key, 'y' | 'n' | '')`, kept in `ufrPairs` by `SP.ufrPairKey`); else one tracker
  line and one Mandatory plan event on the record are combined whatever the titles; else a plan event whose title has a
  tracker line's words (`SP.ufrTitleWords`: case, spacing, punctuation and order aside) is combined; else it is a **pair to
  confirm** with the tracker line nearest it, and both lines stay as they are. A record on the tracker with a Mandatory plan
  event is never left silently counted twice: the old "check it is not counted twice" list is gone (`overlap` is empty).
- **A combined line** is the tracker's line (its title, rank, status, Exec ready?, SFCB action, so the keeper's ranking stays
  on it) with each service the sum: `both`, `trk` (its own figures), `parts`, `mandCents`, `mandTotal`, `absorbed` (the plan
  events' rank keys: a ranking made before does not report them as gone).
- **On the page**: a blue bar; the plan event under the title; "tracker X · Mand Y" under the total; "+ Mandatory" beside the
  status; the card lists what was combined, the pairs to confirm (Combine, Keep separate) and the ones kept apart (Combine
  instead). With the Filter's Mandatory lane off a combined line is the tracker's alone; the Mandatory tile counts every plan
  event, combined ones too. Show Mandatory lists a combined line, Show UFR tracker lists it.
- **The Discretionary PDF and the list's workbook** show the same combined line; its status reads "… + Mandatory". The money
  on the unfunded list is the same combined or kept apart.


## 68. Rack & Stack: the unfunded list one appropriation and year at a time, for the SFWG (Brad, 2 Dec 2026)

Brad, for the SFWG's rack and stack: *"maybe a button within the Unfunded area for me to click"*, *"I also need to see all
the US Services amounts, not just a total"*, *"make sure we can clearly read everything and that words are not wrapping or
numbers are not wrapping"* and *"Can I click and drag a requirement up or down in priority?"*, from mock-ups; no cut line
(*"Unfundeds are unfunded"*).

- **Where:** a **Rack & Stack** button on the Unfunded page, in the keeper's working copy only (`ui_rsCan()`: not a
  view-only copy, and the ranking functions are there). Pressed again, or **Back to the full list**, it is the full list as
  it was left, its pickers untouched (`ui.rs` is its own state; `ui.ufr` is not changed by it).
- **What it shows:** one appropriation (a button each) and one fiscal year (a picker), every PMO, in rank order. The left
  menu folds away (`.shell.rsfold`) for room. Above the table, in its head so the two stay pinned together: **in the spend
  plan** (the Summary's Approved for that appropriation and year), **Unfunded on the tracker**, **Mandatory, not received**
  (a combined line, §67, counted once in each part) and **Total unfunded**. Each line: rank, its name and under it its kind
  (Tracker, Tracker + Mandatory, Mandatory, not received) and CCaR record, the PMO's letters (its name on hover), every
  service shown by the Filter, Total ($K), **Running** (the total of the line and every line above it), Exec ready? and SFCB
  action (set here on a Mandatory line, as on the full list).
- **Moving a line:** ▲, ▼ and **Top** on every line, a rank typed in its box, a drag by the name cell, or Alt with an up or
  down arrow. Every move goes through `ui_ufrRank`, so it is the same ranking (§43) the full list, the PDFs and a view-only
  copy use; the view adds none of its own. The line just moved is lit, with "was #N → #M", until another is moved or the
  appropriation or year changes. The full list keeps §49: no up or down buttons there.
- **Nothing wraps:** every cell is one line; a figure, a heading and the strip are never cut; a name or its second line too
  long for its column ends in an ellipsis and is whole on hover. On a phone the table scrolls in its own box.
- **The name keeps its room** (review B2, 5 Dec 2026). Every column but the requirement's name has a fixed width, and the
  table gave the name what was left: between 1024 and 1280 px (a 1366 px laptop at 125%, a 1920 px screen at 150%) that was
  nothing, a line showed its rank, PMO and figures but not which requirement it was, and the page scrolled sideways. Now
  `ui_layout` sets the table's least width to its fixed columns and **180 px** for the name (`UI_RS_NAME_MIN`), at every
  width; a window too narrow for that scrolls the table inside its box (`.rstw.box`, as a wide tree does, review S6), never the
  page: the box is no taller than the window under the sticky top, its head (strip and headings) is pinned at the box's top,
  and as it scrolls sideways the strip and the columns that say which line it is (Rank, Requirement and PMO; `.fz`, filled)
  stay on the left. The strip takes fewer tiles a row where a tile would cut its label or figure (a phone keeps its two a
  row). On paper the table is as wide as before. `rack-stack-layout.test.mjs` holds it at 1280, 1200, 1100 and 1024 px.
- **Saved:** only the ranking, as before. Whether Rack & Stack is on is not saved.
- **The PDFs follow it; the spend plan does not move:** a move in Rack & Stack is the order of the unfunded list at the end of
  both PDFs (Discretionary: every line, ranked 1 to N, each service and total as Rack & Stack shows them; Discretionary and
  Mandatory: the tracker's lines alone, in the same order). The spend plan pages, the Summary, the Overview and the PDFs'
  spend plan pages are the same before and after any move. `rack-stack.test.mjs` holds both, and the figures by hand.

## 69. Add, edit and delete lines on the unfunded list (Brad, 2 Dec 2026)

Brad: "I need the ability to have an edit button that allows me to change the requirement title, record number, PMO, and dollar
amounts", "I will need an add and delete button", and "I eventually want to use this tool exclusively". Only the keeper edits:
programme offices bring new requirements to the SFWG, and there is no submit button.

- **Where:** the working copy only, on the full list (＋ Add a line; "Edit or delete this line" in an open line) and in Rack &
  Stack (＋ Add a line; ✎ on each line). A view-only copy shows the list as edited, with no button, no Deleted lines and no log.
- **What:** a line added names its appropriation, fiscal year, title, CCaR record (optional), PMO, the amounts by service in $K,
  and Exec ready? and SFCB action. An edit changes a line's title, CCaR record, PMO and amounts. A Mandatory plan event is CCaR's
  and is not edited or deleted here; on a line combined with one (§67) the edit and the delete are of the tracker's part alone,
  and a deleted line's Mandatory plan event stays on the list as a Mandatory line.
- **On top of the tracker:** `state.ufrEdits` ({add, edit, del, log}) is applied to the imported lists by `SP.ufrEdited` before
  §67's combining and §43's ranking. An edit or deletion is kept by the line's key as the tracker has it (its CCaR record and
  title, §43), so importing the tracker again does not undo it, and an edited line keeps its rank whatever the edit renames. When
  the tracker has since changed a line the keeper edited, the edit is used and "Your edits: to check" says so; Back to the
  tracker's takes the edit off. An edit that puts back every field the tracker has is no edit. An edit or deletion of a line the
  tracker no longer has is kept and said, with Drop it.
- **Added lines** go to the bottom of their appropriation and year (numbered on from the last in a list never ranked) and move
  with the rank like any other; they are marked New, an edited line Edited.
- **Deleted lines** are listed under the list with Restore, which puts a line back in its place in the ranking; a deleted line is
  never called "no longer on the tracker" by the ranking check.
- **The log:** every add, edit, back-to-tracker, delete, restore and drop, with when and what changed. It travels in Save and
  Import from last version, not in a view-only copy.
- **Everywhere:** the edits are the list the screens, the PDFs, the strip and a view-only copy read. A view-only copy holds the
  lists as edited, not the edits (§35, 5 Dec 2026). A saved plan whose edits are not in the shape this page reads is refused,
  saying why. `ufr-edit.test.mjs` holds all of it.

## 70. SFWG mode: the funded requirements and Rack & Stack, for the meeting (Brad, 3 Dec 2026)

Brad: *"an SFWG mode for the dashboard. One where I click into it and the unfunded portion we just knocked out is part of it. I
also need a better way to see all funded requirements listed to be reviewed and discussed in this group setting."* From the
mock-up, his answers: grouped by PMO; a Discussed tick and a note, saved in the file; Discretionary only; one appropriation
at a time; not in a view-only copy; no minutes tab.

- **Where:** **SFWG** in the menu's first group, in the keeper's working copy only (a view-only copy's menu leaves it out).
  It folds the left menu away, as Rack & Stack does. **Exit SFWG mode** goes back to the view it was opened from.
- **One appropriation and year for both tabs:** a button for each appropriation with Discretionary money in the spend plan or
  a line on the unfunded list, and a fiscal year picker over that appropriation's years of either; the execution year first.
- **Funded requirements:** `SP.requirementsOf` over a model of the Discretionary lane alone (the Filter's services kept, its
  lanes not), the chosen appropriation and year, grouped by PMO in the block's own PMO order (§4.4), each PMO with its
  subtotal, then the total. Each line: number, title and CCaR record, the shown services (and Service not identified where a
  requirement has some), Total, Awarded (Actual Execution), Still to award, the next month to award, and the status
  (`planned` On track, `late` Late, `awarded` Awarded, `nodate` No date), all in $K. Nothing is a new figure:
  `requirementsOf` now carries `svc`, each requirement's cents by service (SP.SERVICES, then Service not identified), which add
  to its Planned. The strip: in the spend plan, Awarded, Still to award, how many are late, and Rack & Stack's total unfunded.
  Sort (largest first, next award, late first) orders each PMO's lines; Show (all, late only, not yet discussed) narrows them
  and leaves the PMO sums and the strip whole. A PMO folds. A line opens to its plan events (month, amount, awarded or late)
  and its note.
- **The SFWG's marks:** `state.sfwg = {done: {key: at}, note: {key: {t, at}}}`, keyed by the requirement's key (appropriation|FY,
  PMO, title and CCaR record as compared), so a new pull keeps them. `SP.sfwgSetDiscussed`, `SP.sfwgSetNote` (trimmed; blank
  removes it; at most 2,000 characters, said when refused) and `SP.sfwgClearDiscussed(ap, fy)` (asks first; the notes stay)
  write them, as unsaved work; each refuses in a view-only copy. They are saved in the file, checked on opening, carried by
  Import from last version (a mark this page holds is kept), and left out of a view-only copy.
- **Unfunded · Rack & Stack:** §68's Rack & Stack for the same appropriation and year, with §69's add, edit and delete, its own
  appropriation and year pickers and Back left out, and its names not leading out of the mode. Its moves are the ranking.
- **The spend plan is not changed** by anything here. `sfwg.test.mjs` holds the figures by hand, the marks, the tab, Exit, save,
  Import from last version and the view-only copy; `sfwg-layout.test.mjs` holds the layout at 1920, 1440, 1366, 1280, 1200,
  1100, 1024 and 390 px.
- **The funded list keeps the name's room as §68 does** (review B2): 180 px at every width, the table scrolling inside its box
  where the window is too narrow, with # and Requirement (and each PMO's line) kept on the left, so the Discussed tick at the
  far right is always beside the name it is for, and an opened line's plan events and note kept in view.

## §71 A cleaner phone layout (Brad, 3 Dec 2026: "Clean up the phone UI, too cluttered")

At 640 px and narrower only; nothing changes on a computer, and no figure changes anywhere.

- **The top bar:** the brand, the date of the data, the last update and the save state stay. **Export Excel**, **Help** and
  **Manage data** fold behind **More** (`#uiMore`, `aria-expanded`, `aria-controls="uiTop"`; pressed it reads **Less**);
  **Full screen** is never offered on a phone. The rule reaches only the top bar's own row (`header.top > .bar1`), never the
  Manage data bar under it. More is hidden above 640 px.
- **The Filter button** is as wide as its words.
- **A strip of figures above a table that scrolls sideways** (Rack & Stack, SFWG) is held to the screen's width, two tiles to a
  row, so every tile can be read without scrolling.
- **Pickers** (`.findbar`, other than the Rack & Stack, SFWG and Unfunded bars, which have their own) sit two to a row with
  their names above them; the Find box takes the whole row. The Mandatory card's note is left out.
- The view starts at 183 px down at 390 px wide (it was 280). `phone.test.mjs` holds the top bar at 390 and 360 (More alone,
  then pressed and pressed again) and at 641 and 1366 (no More, the buttons there); `rack-stack-layout.test.mjs` and
  `sfwg-layout.test.mjs` hold every tile on the screen at 390.

## §72 Every page's pickers one way on a phone (Brad, 3 Dec 2026: "Clean up the drop downs and boxes on the phone UI, they're all over the place")

At 640 px and narrower only. Before this each view laid its pickers out its own way: Requirements, Calendar and Charts two to a
row with the word over the box; Unobligated and PMO Spend Plan with the word beside a box of its own width; Unfunded its own
grid; a picker left alone on its row at half width (FY on Calendar and Charts, Order, Funding status); the Filter's switches and
Manage data's buttons wrapping wherever they fell.

- **One rule** for every group of pickers (`.findbar` other than the Rack & Stack, SFWG and appropriation bars; `.sfctl`;
  `.acts.filt`; `.acts.pubhead`; a `p.acts` holding a drop-down): a flex row that wraps, each labelled box half the row with its
  word over it, every box 40 px high in 16 px type, every button 40 px high; a box or button left alone on its row grows to the
  whole row, so nothing has to count them. A Find box takes the whole row.
- **The Filter's switches** two to a row in even columns; the Services and Lanes headings and the line under them a row each.
- **Manage data:** Data through and First FY side by side over their boxes, the buttons two to a row, the last alone taking the row.
- `phone.test.mjs` holds it at 390 and 360 px, on every view, the Filter and Manage data: each box 40 px high with its word over
  it, every row of a group filled edge to edge, the switches in two even columns. The layout as it was before fails it.

## §73 No tracker position on the unfunded ranking (Brad, 3 Dec 2026: "Let's remove the tracker position reference")

The keeper's ranking is the ranking. A line ranked differently from the UFR tracker no longer shows *tracker N* under its
rank, and *Your ranking: to check* no longer lists the lines whose rank differs from the tracker's. Nothing else changes:
the tracker's order still places a line the keeper has not ranked (*not ranked by you*), and the other flags, *Use the
tracker's ranks* and the ranking saved in the file are as they were. `ufr-rank.test.mjs` holds it.

## §74 Exec ready? and SFCB Action on the tracker's own lines (Brad, 3 Dec 2026: "I need to be able to adjust UFR imported item columns for Exec Ready? and SFCB action. Also make the a on Action capital")

- **Where:** the keeper's working copy, on the full Unfunded list, in Rack & Stack (also inside SFWG mode) and in a line's §69
  Edit form. A line from the UFR tracker (combined with a Mandatory plan event or not) and a line the keeper added get the same
  two pickers a Mandatory line has (§49, §56): Exec ready? (blank, Yes, No) and SFCB Action (blank and the tracker's four). A value
  the tracker spells otherwise is offered as it is until another is picked. A view-only copy shows the values as text.
- **Kept as the line's §69 edit** (`SP.ufrEditLine`): `state.ufrEdits.edit[key]` gains `exec` and `sfcb`, each only where the
  keeper's differs from the tracker's; `was` records the tracker's own. `SP.ufrEdited` puts them on the line, so every surface
  that reads the list (the list, Rack & Stack, Download this list, the PDFs, a view-only copy) shows the keeper's. Importing the
  tracker again keeps them; a value the keeper did not set follows the tracker; when the tracker changes a value under the
  keeper's, the line is flagged as for any §69 edit. Picking the tracker's own value again takes the edit off when nothing else
  is edited. The change log says each change. The opening check refuses an edit whose `exec` or `sfcb` is not text.
- **The heading** is SFCB Action, with a capital A, on the list, in Rack & Stack, in the Edit form, in the messages and on
  Download this list.
- A Mandatory plan event is unchanged (§49): its values are kept by `SP.setUfrMandStatus`, not as an edit.
- `ufr-status.test.mjs` holds it.

## §75 Continuing Resolution (CR) cash needs (Brad, 4 Dec 2026: "Under the Unfunded section I need a Continuing Resolution (CR) section")

Brad: input a time frame, then pull the award data in it by month and by service, broken out in tabs by appropriation and, in each,
by service, with the requirements listed, to brief senior leaders on the cash need. The start month is one column; every later
month is two, 1–15 and 16 to the end ("12 December through 31 April ... a column that shows total need for December then another
column for 1 to 15 Jan then 16 Jan through 31 Jan and so on"). His answers: **unobligated funding, Discretionary only, based on
award dates**; **only the fiscal year the CR funds**; **the start month is always one column**.

- **The columns** (`SP.crCols(start, end)`): the FY is the one the start date falls in (October begins the next); the end must be
  in the same FY and not before the start, else it is refused saying why. The start month is one column from the start date (to
  the end date when the CR ends that month); every later month is 1–15 and 16 to its last day, the last month stopping at the end
  date.
- **The figures** (`SP.crView(M, {start, end})`): the model's counted rows (the Filter's switches and every rule apply) of the
  CR's FY, lane Discretionary, status not Actual Execution, dated in the CR, each in the column its Date falls in. Grouped by
  appropriation (SP.APS order), service (SP.SERVICES order, then No service), and requirement (PMO, Title and CCaR, as §20.1),
  largest first; each line names its plan events and award dates and marks Not Allocated, Unprogrammed and other Alloc texts.
  Its plan events in words are `SP.crEventsText`, on the page and in the workbook alike (Brad, 4 Dec 2026: "I have a ton of plan
  events in some records. Let's clean that up"): up to three are named with their award dates; more are counted, with their award
  dates and how many fall on each, the first four dates and then how many more ('48 plan events: 15 Dec 2026 (46); 12 Feb 2027 (2)').
  What is not counted is added up by reason (`out`): dated before the start, no date, dated after the end, an earlier FY dated in
  the CR, Mandatory dated in the CR, already obligated in the CR.
- **The page** (Browse › CR Cash Needs, under Unfunded: 'Continuing Resolution' wraps in the menu of a 1366 px window, review UX-1): the two dates (remembered in this browser as `sfcbsp.cr`, never
  in the file; until set, today through the end of the fourth month after; a remembered date that is not a real day from
  1 Jan 1990 to 31 Dec 2100 is passed over, since every APEX file opened in the browser shares it), tiles, a Summary tab and a tab per appropriation, a
  note naming what is not counted. A requirement's name opens it in Requirements.
- **The workbook, made for leadership** (`SP.crSpec`, `SP.crBytes`, `SP.crFileName`; Brad, 4 Dec 2026: "export into an Excel file
  format that is visually friendly and usable by leadership"). Every sheet prints landscape, one page wide, with no gridlines, a
  coloured tab, the CUI marking top and foot, the title, the CR's dates, what is counted, the Data through month and the Filter.
  Each period's heading is two short lines, its month and its days ('Dec 2026' / '12–31').
  - **Summary**: the headline (the total CR cash need on gold, each appropriation beneath it); *Cash need by period*: each
    appropriation's row with its services indented and banded beneath, the total, and the **cumulative** cash need (the total
    row added up left to right); *the requirements in the CR*: the ten largest **records** (all, when ten or fewer), each
    record (appropriation, CCaR number and title) ONE line with every service of it added together, its services, PMOs and
    plan events named together, its total the sum of its service lines' totals on its sheet (Brad, 4 Dec 2026: "consolidate
    all services by record"; it took each service's line on its own); then *How to read this* and *Not counted*.
  - **A sheet per appropriation**: its total on gold, naming its services; a bar per service naming how many requirements,
    the requirements banded (title and CCaR, PMO, plan events and award dates, the periods, the total; a line marks an
    Unprogrammed or other Alloc text, never Not Allocated: Brad, 4 Dec 2026, "we don't need to list Not Allocated after each
    requirement"; the page still marks it), its subtotal; the total
    and the cumulative; the notes. The heading row and the requirement column stay in view as it scrolls; the service bars do
    not (freezing one held the first service's bar over every other service's requirements: Brad, 4 Dec 2026).
  - **Live math** (Brad, 4 Dec 2026: "I need the Excel to run active math so that I can pull and make adjustments should I need
    to. Appropriation math should feed to the summary tab"). The only formulas any APEX export writes. A requirement's periods
    are figures; its total is `SUM` across them; a service's subtotal `SUM`s its requirements column by column; the
    appropriation's total `SUM`s its subtotals; the cumulative is the last period's cumulative plus this period's total; the
    headline reads the total. On the Summary each service's cell reads its appropriation sheet's subtotal (`'O&M'!D14`), each
    appropriation `SUM`s its services, the total `SUM`s the appropriations, the cumulative and headline as above, and each of
    the largest requirements reads its total on its sheet. Every formula carries the figure it gives now (SP.crView's), so the
    file read without working it out shows the page's dollars, and the workbook asks to be worked out in full on opening
    (`<calcPr fullCalcOnLoad="1"/>`, written only when a formula is). The writer takes a formula as `{v: {f, v}}`. No figure
    words carry money (a bar or note that printed a figure would go stale once a cell is changed).
- **Tests**: `test/cr.test.mjs` (the columns, including a one-month CR, a short last month, a leap February and the refusals; every
  figure and every not-counted amount by hand; the page's tabs and rows; the workbook read back; every formula and what it
  reads; a figure changed by hand carried to the Summary, as LibreOffice works the file out; the frozen rows);
  `test/cr-typing.test.mjs` (the dates typed with Chromium's own keyboard, below).
- **A date typed is taken when its box is left or Enter is pressed** (review B1, 5 Dec 2026). Chromium fires a change each time
  the parts typed make a whole date, so '01 15 2027' arrived as 4 Jan 2026 first, the page took it and drew itself again, and
  the keyboard and the rest of the typing went nowhere; a year typed into CR ends was taken at 0002. Now a key that types in a
  date box marks it (`__typed`), its change is only noted on the message line, and the box left (`focusout`) or Enter takes
  it; a date picked from the calendar (a change with no key typed) is taken at once; one left half typed is put back to the
  date in use, saying why. One rule with Data through (`ui_dateChanged`, `ui_dateLeft`, `ui_dateRefuse`); Data through is
  taken as soon as it is a whole month, since the top bar is never drawn again.

## §76 Tools in the menu; SRRB Show: All lines / Unobligated only (Brad, 4 Dec 2026)

"On the SRRB screen, give me and the published version the ability to show only Unobligated (not allocated) requirements and
the ability to show all. Also let's create a section called Tools under Browse and before Briefing. Let's put Unfundeds, CR
Cash Needs, and SRRB in this section."

- **The menu**: *Browse* (PMO Spend Plan, each appropriation); *Tools* (Unfunded, CR Cash Needs, SRRB); *Briefing* (Overview,
  Summary, Slide Blocks, Spend Plan PDFs). A view-only copy has Tools too (it hides only Data checks and Set up, §35).
- **SRRB, Show**: two buttons (`aria-pressed`, not ARIA tabs), *All lines* (the default; §44 as before) and *Unobligated only*.
  Unobligated is SP.UNOB_WORD's meaning (Brad, 19 Nov 2026): the rows not marked Actual Execution ("Not Allocated" is one CCaR
  status among them). `SP.srrbView(…, {ob: 'unob'})` counts a plan event's rows marked Yes and not Actual Execution; its rows
  marked Yes and obligated are left out and named on the line (`obl`, "… of it is obligated, and is not counted"); a plan event
  all of whose marked rows are obligated is not listed. The tiles, charts, total, count and the list's download (an extra
  column, *Not counted: obligated ($M)*, and *Show: Unobligated only* among its picks) follow it. Clear filters puts it back to
  All lines. Kept for the page only, like the pickers; nothing goes in the file. The view-only copy has it.
- **Tests**: `test/srrb.test.mjs` (the menu's three groups; Unobligated only by hand, a line partly and one wholly obligated,
  the download's column; the buttons on the page, Clear, and the view-only copy); the menu counts in `find`, `view-only` and
  `ufr-view`.

## §77 Hold a pull as the baseline (Brad, 4 Dec 2026)

"For the what moved since the last pull section, how do I lock in a specific prior pull? I find myself uploading new data
multiple times a day as we work through data integrity. I want it to pick up a specific prior pull somehow."

- **State**: `hold: {ap: {setAt}}`, optional, one an appropriation (st_checkHold refuses any other shape, naming it). The
  earlier pull is still `pulls.previous[ap]`; there is only ever one an appropriation, so a hold adds nothing to a file's size.
- **SP.holdPull(ap, 'previous' | 'current')**: 'previous' holds the earlier pull there now; 'current' makes the pull on screen
  the earlier pull (a new `previous` table, so a view that keeps its comparison while the table is the same sees it change)
  and holds it. **SP.releasePull(ap)**: the earlier pull stays as it is until the next import replaces it. Both mark the file
  unsaved. **SP.holdOf(ap)** -> `{setAt}` or null. Refused in a view-only copy and for an appropriation with no pull.
- **applyImport**: a held appropriation's earlier pull is not replaced; the message says What changed still compares it with
  the held pull, and does not say the pull it replaces is kept (it is not). An identical pull behaves as before.
- **Screens**: a bar (`#uiHold` on What changed, `#uiHoldC` on the What moved card) names, per appropriation with a pull, what is
  compared with and offers Hold that pull, Hold the pull loaded now or Release. The card reads *What moved since the held pull*
  when every appropriation it compares is held, and names the held ones otherwise; What changed's section reads *held pull of …*.
- **View-only copy** (Brad, 4 Dec 2026: "I want the what moved chart graph area to still be on the published version, I just
  don't want the ability to hold a previous version available on the published copy"): the pull each appropriation is
  compared with travels (`pulls.previous`, and `hold` with it), with the columns What moved reads (§35, `SP.COPY_PREV_COLS`),
  so its Charts show *What moved* exactly as the keeper's do; there is no bar, no Hold or Release, and `holdPull` /
  `releasePull` refuse (the refusal says the copy carries the pull What moved compares with). It adds one earlier pull per
  appropriation, cut to those columns, to the copy's size.
- **The message** names the held pull's time as the bar beside it does, in this computer's time (`st_when`), never the stored
  UTC time (review A7).
- **Tests**: `test/hold.test.mjs` (four pulls in one day; a hold through two imports, the message, both views, save and reopen,
  the view-only copy, a refused shape, Hold the pull loaded now, Release).

## §78 One filter bar: Services ▾, Lanes ▾ and each view's boxes (Brad, 4 Dec 2026)

"How could we cleanup the drop-down boxes and filtering to include the US service check boxes". Shown a mock-up, Brad
answered: picks do not follow between views (each screen keeps its own PMO, appropriation and FY); picks are not
remembered in a view-only copy beyond what §11 already keeps; My PMO keeps its own choose-one PMO.

- **The bar** (`#uiFilters`, drawn by `ui_drawFilters`) is the first child of `#uiMain` on every view that has data. It holds,
  in one row (`.filtbar`, role=group "What is shown"): **Services ▾** and **Lanes ▾** (`.fddb`, `data-act=fdd`,
  `aria-expanded`, `aria-controls=uiFdd-svc|uiFdd-lane`), then `#uiPicks`, then **Clear all** (`.fclear`, hidden unless
  something narrows). Under it, `#uiChips` (hidden when nothing narrows). The Filter button, `#uiSwitches` and the
  switch-line (`.shownline`) are gone; `ovshown` stays for print.
- **Services ▾** lists the service checkboxes (unchanged: `data-act=svc`, `data-i`, `data-fkey=svc:i`), grouped Air Force
  (USAF, USAF ANG, USAF AFRC), Marine Corps and Navy, and Other (Service not identified, only when such rows exist), with
  **All** and **None** (`data-act=fsvcall`, `data-v` 1 / 0). Its button reads *All n*, *k of n* or *None*. **Lanes ▾** holds
  the two lane checkboxes (`data-act=lane`) and reads *Both*, the one counted, or *None*. A button is outlined (`.on`) while
  its list leaves anything out. One list is open at a time (`ui.fdd`); it stays open across the redraw a switch causes, and
  closes on its button, on Esc (the keyboard back on the button), on a click outside `.fdd`, or when the keyboard leaves it
  (`ui_fddLeft`, review B7): Tab from its last box or Shift+Tab from its button closes it and the keyboard stays where it
  went. Left open, it lay over the Find box, typed text ran under it, and Esc there pulled the keyboard back to Services ▾.
  Focus moved by a pointer (`ui.ptr`, set on pointerdown, cleared on keydown) is left to the click: a redraw between a press
  on another control of the bar and its release lost the click. `test/fdd-leave.test.mjs` (Chromium, the real keyboard).
- **Each view's boxes move into the bar** (`ui_placePicks`, after the view is drawn): the `<label>` of every select matching
  `UI_PICK_SEL` (Requirements, My PMO, Calendar, Charts, Unfunded, SRRB and Unobligated: PMO, appropriation, FY, IPT; the PMO
  tabs' PMO) is moved, unchanged, into `#uiPicks`, so its handler, `data-fkey` and value are the view's as before. A box
  left empty by the move goes. Other controls (Find's search box, Projected award, Order; SRRB's Show; My PMO's window) stay
  in the view. Each screen keeps its own picks.
- **Chips** (`ui_narrowings`, drawn by `ui_fchips`): one list of everything that narrows the screen, in the order the page
  shows it: *X left out* for a service off, *W not counted* for a lane off, *Label: value* for a box in the bar that narrows
  (`ui_pickNarrows`: its first option starts *All* and another is chosen; My PMO's PMO box has no *All*, so it never narrows),
  then each of the view's own controls marked `data-narrow` (review B3): a box with an *All* (Requirements' Projected award,
  Unfunded's Funding status, SFWG mode's Show), a row of buttons whose first is *All* and is not the one pressed (Unfunded's
  appropriation buttons and its Show, SRRB's Show), a Find box with words in it (*Find: “…”*, the first 40 characters, on
  Requirements, Unfunded and SRRB; its chip follows the typing, and the box keeps the keyboard), and Publish's *Show only the
  … with none typed* (*Descriptions: none typed only*). A narrowing box is outlined: in the bar its label, in the view the box
  itself (`.fon`). Not narrowings, and given no chip: a choose-one control with no *All* (My PMO's PMO and *Coming up*, the
  Overview's fiscal year, Rack & Stack's and SFWG mode's appropriation and year, the CR's tabs, SFWG's tabs), an order (Order,
  Sort), *Expand to*, and Publish's fiscal-year ticks (what is published, not what is shown).
- A chip's **✕** (`data-act=fchip`) puts that control back through its own handler (`ui_fUndo`: a box to its first choice,
  *All*; a switch or lane on; a row of buttons to its first; a Find box emptied; a tick off). The page is drawn once, and the
  keyboard goes to the chip that took its place, else to the one before it, else (no chip left) to Services ▾.
- **Clear all** puts back everything on that list: the switches by the default view (every service and lane), every other
  control through its own handler. The handlers' draws are held (`ui_held`) and the page is drawn once after the last (it was
  drawn once per box, and the keyboard it had put on Services ▾ was lost to the second draw: reviews A5, B3). The message
  says exactly what it put back (`ui_clearedWords`), e.g. *Clear all: Mandatory is counted again; PMO and Projected award are
  back at All; the Find box is emptied.* The keyboard is left on Services ▾.
- **A pick nothing shown is kept** (`ui_keepPicks`, review B6), the rule Unobligated has kept since SEAM-10. On Requirements,
  the Award calendar, Charts and SRRB, a PMO, appropriation or FY that a switch (or a new pull) leaves with nothing stays
  chosen: its box offers it as *Name (no items shown)*, so its chip reads that too, and the view says so (`ui_lostNote`,
  `p.note.lost`, `data-lost` the names): *The filter chosen, Propulsion (PP), has no requirement that counts with these
  switches. It stays chosen, so the list comes back when the switches show it; its chip's ✕ or Clear all takes it off.* (SRRB
  names its own Clear filters too.) The list comes back narrowed when the switch shows it again. My PMO keeps its office and
  FY the same way (§21.1); the office, having no *All* and no chip, is moved off by picking another. A box was set back to *All*
  without a word: Services *None*, then USAF ticked, showed every PMO where the person had been reading one. A PMO's name is
  noted while its list holds it, since once nothing of it is shown its name is in no list. On SRRB, with nothing marked Yes
  among what the bar shows, the boxes are drawn when one keeps a pick, so it can be seen and taken off. Charts' IPT is still
  taken off when the PMO is set to one without it (§62): it belongs to the PMO picked, not to what the switches show.
  `test/keep-pick.test.mjs`.
- **Words**: Help, the view notes and the opening message name the filter bar, not a Filter button.
- **Phone** (≤ 900 px): the bar is two columns, each box 40 px high with its word over it, one left alone on its row taking
  the row; an open list is fixed to the screen's width with 40 px rows. **An open list is placed from its button**
  (`ui_fddPlace`, after every draw and as the page scrolls; review B5): under it, or over it when there is more room above,
  never under either CUI line; what does not fit scrolls inside the list, and a list drawn again (a switch ticked) keeps how
  far it was scrolled (`ui.fddScroll`). On a computer the list hangs under its button and is kept off the bottom CUI line the
  same way. It was left where the bar sits with the page at its top, with no height limit: at 360 × 640 its last service,
  and at 360 × 568 USN as well, sat under the bottom CUI line, where a tap reached the line. `test/fmenu-phone.test.mjs`
  (Chromium, touch, 360 × 640, 360 × 568, 320 × 568) taps every service at its centre.
- **Tests**: `test/find.test.mjs` (§78 block: which boxes move on each view, the bar first in the view, a chip and its ✕, each
  screen's own picks, My PMO, All / None, Esc and a click outside, Clear all and its message), `test/clear-all.test.mjs`
  (Chromium, the real keyboard: every view's own narrowing controls and their chips, Clear all on Requirements, Unfunded and
  SFWG mode drawn once with its exact message and the keyboard on Services ▾, a chip's ✕ and where the keyboard goes, and a
  sweep of every view that fails on any control that can narrow and is neither in the bar nor marked `data-narrow`),
  `test/phone.test.mjs` (the bar's boxes and the Services list on a phone); the Chromium tests open Services ▾ or Lanes ▾
  before pressing a switch, and the comparisons with earlier builds read the page with the bar set aside (`mainAsBefore`,
  `switchesOf` in `test/harness.mjs`; the pickers it sets aside are the page's own `UI_PICK_SEL`, read out of
  `src/90-ui.js`, never a copy).

## §79 The readiness review's fixes (Brad, 5 Dec 2026: "1. concur 2. Concur 3. Concur. Fix it all")

A readiness review of the keeper's file and the published copy (4–5 Dec 2026: three reviewers in Chromium on made-up data,
every finding reproduced by a script, performance measured to 50,000 rows) found no blocker, two high findings, six medium
and a list of low ones. Brad answered its three questions and asked for all of it to be fixed. Each finding is fixed at its
cause, with a check that fails on the code before (the proofs, run against 503647b, are kept outside the repository). The
rule for each is written in the section it belongs to; this section is the index.

- **Brad's three answers.**
  1. A view-only copy carries only what its screens show (§35): no deleted Unfunded lines, no tracker originals and no change
     log, no people's names, and no Settings or Import Report sheet in its workbook. Its Raw Data sheets stay, with only the
     columns some screen or export of the copy reads. (The people's names were put back the same day: §81.)
  2. Rows of a pull that are the same in every column are kept and counted, and said (§3).
  3. A two-digit year is 20YY (§3).
- **The screens** (review B1–B10, A5):
  - B1: a date typed into a CR box is taken when the box is left or on Enter; a calendar pick at once; a remembered date that
    is not a real day is passed over (§75; `test/cr-typing.test.mjs`, Chromium's own keyboard).
  - B2: SFWG and Rack & Stack keep at least 180 px for the requirement's name at every width; a table too wide scrolls in
    its own box with its head and the columns that name the line pinned (§68, §70; `rack-stack-layout`, `sfwg-layout`, now
    at 1024, 1100, 1200 and 1280 px too).
  - B3, A5: every control that narrows a screen has a chip; Clear all puts every one back, draws the page once, says exactly
    what it put back, and leaves the keyboard on Services ▾ (§78; `test/clear-all.test.mjs`, which sweeps every view for a
    narrowing control with no chip).
  - B4: a box typed in and left with Tab keeps the keyboard's place (§9; `test/tab-place.test.mjs`).
  - B5: the bar's open list is placed from its button, between the two CUI lines, and scrolls inside itself (§78;
    `test/fmenu-phone.test.mjs`, at 360×640, 360×568 and 320×568).
  - B6: a pick a switch leaves with nothing shown is kept and said, on Requirements, the Award calendar, Charts, SRRB and My
    PMO (§21, §78; `test/keep-pick.test.mjs`).
  - B7: an open list closes when the keyboard leaves it (§78; `test/fdd-leave.test.mjs`).
  - B8: every file box is emptied once its files are taken, so the same file can be chosen twice (§34;
    `test/last-file.test.mjs`).
  - B10: Settings › Remove asks first, naming the year, the file and what goes (§39; `test/ufr-remove.test.mjs`).
  - The save state reads *Cannot tell if saved* when the store cannot say, never *Saved* (§9; `test/save-text.test.mjs`).
  - The late-award bar classes `.chlbar.a0`–`.a4` are live, not dead CSS: they are written out whole (`UI_CH_AGE`), so the
    dead-code tool sees them (`test/chart-age.test.mjs`).
- **The published copy** (review A1–A4, A6, A7, B9, C12), held by `test/view-only-carry.test.mjs`, which walks more than
  200 states of a page holding the keeper's whole plan and of the copy, and compares every export and picture:
  - A1: the Unfunded lists as the keeper's screens show them, with no `ufrEdits` (§35, §69).
  - A2: only the columns the copy's screens and exports read, in one list beside `SP.deriveRow` (`SP.COPY_COLS`,
    `SP.COPY_PREV_COLS`, `SP.copyBaeCols`; §35, §77).
  - A3: no Settings or Import Report sheet in the copy's workbook (§35).
  - A4: the copy's words name nothing it lacks (§35).
  - A6: taking a copy back says it was one and what it lacks (§35).
  - A7, B9: the Hold message names the pull's time in this computer's time; the copy's refusal says what is true (§77).
  - C12, measured on made-up plans with every column filled: the copy went from 4.04 to 2.74 MB at 4,000 rows and from 40.5
    to 24.1 MB at 50,000 (§35).
  - The version: `SP.VERSION`, one stamp, shown in Help and written into the head of every file the page writes (§11; README
    "Which version this is").
- **Import** (review C1–C11), held by `test/import-review3.test.mjs` (one block a finding), the fixture and the oracle:
  - C1: repeated rows are kept, counted, warned about and listed (§3).
  - C2: M/D/YY, D-Mon-YY, "Mon D, YYYY", YYYY/M/D and M-D-YYYY are read; a form of two meanings is never guessed; a Date that
    cannot be read makes the import a warning that names the money it puts in No date (§3).
  - C3: rows hidden or filtered out in Excel are imported and said (§3).
  - C4: merged cells are filled down from their first cell, and said (§3).
  - C5: a workbook's parts are found through its relationships, in any letter case (§3).
  - C6: a refusal names what is wrong with the sheet that came closest (§3).
  - C7: a CSV whose UTF-8 sequences and stray bytes tie is read as UTF-8 (§3).
  - C8: Excel's accounting dash is $0 (§2).
  - C9: a BAE report's amount is read to the cent as a pull's (§14.1).
  - C10: the spend plan PDFs write what their font lacks in a form that reads the same, and say what they could not print
    (§33).
  - C11: a saved plan whose rows hold an FY or Amount that cannot be read says so when opened or taken, and older plans open
    as they did (§11).
- **Where two fixes met.** A plan taken out of a view-only copy is not searched for repeated rows: its rows keep only the
  copy's columns, so "the same in every column" cannot be known of them (`import-review3` C1copy).
- **Not built, on purpose.** The reviewer's optional questions on import (a pull that grows a lot, much money in No date):
  Brad chose to warn and keep. A copy's rows still hold the blank places of the columns left out (about a quarter of its
  size); writing them sparsely would change the saved row's shape.

## §80 Help's list of sections (Brad, 5 Dec 2026: "Add the section list to my Help")

- **The keeper's Help opens with a list of its sections**, under the version line (§11): every section, in the guide's own
  order, each a link that gives its heading the keyboard and brings it into view under the top bar. Until now only a
  view-only copy's Help had one (review I08); the keeper's guide, some 3,600 words in 17 sections, was read by scrolling.
- **One list, drawn once.** `ui_helpSections` cuts the guide at its headings and draws the list, for the keeper's Help and a
  copy's alike; in a copy, `ui_helpReader` picks the reader's sections and their order (review I08, unchanged). A section
  added to the guide is in the list the moment it is written.
- **The name stays Help** (Brad, 5 Dec 2026: "Keep it as Help"), though the guide reads more as a user guide than as help:
  of its 80 paragraphs, 8 say what to do and the rest state rules.
- Version `2026-12-05.2`. `test/review-b.test.mjs` (I08): the list names every heading in order and each link reaches its
  heading; the last one pressed gives it the keyboard; and the keeper's Help still holds every section of the guide, in its
  order. The first two fail on e12c649; the last fails when the cut drops a section.

## §81 After the screenshots of 5 Dec 2026: three small fixes, the names back in the copy, the steps, the tests on GitHub

Brad, 5 Dec 2026, on what to look at next: *"1. Names need to stay. This isn't PII. 3. Sure 4. Go. 5. I'll test later. 6. Yes,
it can be updated without me."* Asked whether the three name columns should go back into the view-only copy: *"Yes, put
them back."*

- **The people's names are carried by a view-only copy again** (§35). Contracting POC, Material Lead and PM/TPOC are in
  `SP.COPY_COLS`: no screen reads them, and the copy's Export Excel prints them on its Raw Data sheets, as the keeper's does.
  §79 had left them out on the readiness review; §47 (21 Nov) had kept them. An earlier pull's are not carried: What moved,
  its one reader, reads none of them. Names written into a description or plan event were always carried. The message a
  plan taken out of a copy gives says which columns it holds (`ST_COPY_LACKS`).
- **Help has no filter bar.** Nothing on Help is narrowed by one; it sat over the guide. Leaving Help draws the bar again,
  with every switch as it was.
- **The empty Requirements list offers what puts it back.** *Clear the search* while the Find box has words, and it empties
  the box alone (it reset every pick, while saying it cleared the search); *Clear all* while anything else narrows the list (a
  pick, a kept pick, a switch, Projected award), and it is the filter bar's own Clear all, with its message. Each is shown
  from the one list of what narrows (`ui_narrowings`, in `ui_fchips`). With the box empty and a kept pick emptying the list,
  the list offered *Clear the search*.
- **The message line's note on unread Dates** says *the Import report lists each one*; it said *see the Import report for the
  dates it reads*, which read as if the report listed the forms of date it reads.
- **The keeper's Help opens with "Updating the plan, step by step"**, second after *What this is*: export the pulls, open the
  plan's file, Import CCaR pull…, read the message line, check Data through and What Changed, Save (and how to undo an
  import), Publish view-only copy…, and Import from last version… for a new version. Each step is told in full in its own
  section; this is the order. A copy's Help leaves it out (a copy cannot be updated). The README's *Handing it on* names the
  three things a new keeper needs that the file cannot hold.
- **The tests run on GitHub** (`.github/workflows/apex-tests.yml`) on every pull request that touches `apex/`, the shared
  `tools/chrome.mjs` and `tools/check.mjs`, or the npm files, and by hand: `node apex/build.mjs --check`, `npm run check`, then
  `node apex/test/run-all.mjs`, on the runner's own Chrome (`CHROME_BIN`; no browser is downloaded), the runner's own Python
  (Ubuntu's 3.12: LibreOffice's Python bridge, `python3-uno`, is built for it and no other, and the tests call `python3 -I`,
  which reads no `PYTHONPATH`) with openpyxl, Pillow and pypdf at the versions the tests are written against, LibreOffice
  Calc, poppler, Carlito and Liberation, and the whole git history (several tests build an earlier version from it). A first
  step fails by name if any of the four modules cannot be imported. On GitHub `run-all.mjs` also writes each failing file's
  failing checks as an annotation. The first run (5 Dec 2026) failed in four files, every one for a tool the runner did not
  have (Pillow, pypdf, the bridge), never for APEX itself.
- Version `2026-12-05.3`. `test/polish-81.test.mjs` (Help's bar, the empty list's buttons both ways, the Dates note, the
  steps: second, in order, each button a real one, not in a copy's Help); 17 of its 22 checks of the first three fail on
  ebd987b, and each of five planted mistakes fails its own. `test/view-only-carry.test.mjs`: the copy keeps the three
  columns, the pull on screen's names are in the copy and its Raw Data, an earlier pull's are not; four checks fail on ebd987b.
  `test/review-b.test.mjs` I08 states the keeper-only sections of Help once, the steps among them.

## §82 APEX looks finished, and a check holds it (Brad, 5 Dec 2026: "We need to add a firm rule for APEX design. It must always look professional and not as if it was thrown together over night. All buttons and filters and images should be professional")

- **What was there.** Measured on every view of the keeper's page at 1440 px with the tests' made-up plan: 740 controls in
  19 looks of button and 14 of field (a look is fill, edge, ink, weight, corner, height and size together), 13 heights from
  20 to 38 px, 8 corners from 0 to 8 px, and 306 controls under 24 by 24 px, the target WCAG 2.5.8 asks for. Rack & Stack's
  switch turned gold when on, every other switch navy; the Find box was 38 px at 15 px beside 30 px pickers; Exec ready? and
  SFCB Action were boxes of their own; the unfunded line's editor wrote its fields at 14 px; the filter bar's ▾ menus, the CR
  tabs, the top bar and SFWG mode each drew their buttons their own way; on a phone, My PMO's *See its PMO spend plan* was
  36 px beside a 40 px picker; and the checkboxes were pressed through labels 19 to 22 px tall, SFWG mode's Discussed box
  through none.
- **The rule.** Every screen of APEX, in the keeper's page and in a view-only copy, at every width:
  1. **One look for each kind of control**, set once at the top of `src/style.css` (`--ctlH` 30 px, `--ctlHc` 26, `--ctlHl`
     34, `--ctlR` 6, `--ctlRc` 4). A button does something: grey, the slate edge, dark ink, bold. A button that is on (the
     view, appropriation or year chosen) or the one thing its bar is for is navy with light ink. A field (a picker, a box, a
     filter's ▾) is white with the slate edge, regular weight. A quiet button (a title that opens, a tree's row, an action
     written as a link) has no box. A checkbox is the navy one, pressed through a label at least 24 px tall. 30 px; 26 px in
     a table's cell and the message line; 34 px at 15 px in the meeting modes' bars (§68, §70); on a phone at least 36 px,
     40 px in a bar of pickers (§72). Corners 6 px, 4 px on the 26 px size. No view dresses its own controls.
  2. **Side by side, one height.**
  3. **Nothing unfinished**: no words cut off a button, no control over another, no sideways scroll, no machine words on
     screen (`undefined`, `NaN`, `null`, `[object Object]`, a time written `2026-11-14T15:00`, three dots for …).
  4. **Pictures drawn properly**: never stretched, sharp on a 2× screen, every drawing with a viewBox.
  5. **Named exceptions only**, each with its reason, in `EXCEPT` in `test/design.test.mjs`: Rack & Stack's ▲ ▼ and ✎ (24 px
     icon buttons), its Top (46 px, as tall as the ▲ ▼ stacked beside it) and its rank box (bold, 15 px, read across the
     room). Delete on an unfunded line (white, with a wine edge and ink) and SFWG mode's Exit (light on the navy header) are
     kinds the rule allows, not exceptions. A new exception, size, colour or corner needs Brad's word.
  6. **Every change to a screen is photographed** at 1440, 1366 and 390 px and shown to Brad, before and after.
  `apex/CLAUDE.md` states the rule for whoever changes APEX (Claude Code reads it whenever it works in `apex/`), and the
  README's *For maintainers* points to it.
- **What changed.** One block at the top of the stylesheet replaces each view's own looks: Rack & Stack's switch is navy when
  on, its ON tag light on navy; the Find box is a field of the standard size; Exec ready?, SFCB Action and the line editor's
  fields are fields like every other (inside Rack & Stack's table, at the table's size); the ▾ menus, the CR tabs, the top
  bar, Delete and SFWG mode's controls take the kinds; every checkbox's label is at least 24 px tall and the Discussed box is
  pressed through a 24 px label; on a phone a bar's buttons are as tall as its boxes. Measured after, the same way: the same
  740 controls in 8 looks of button and 3 of field, 3 heights (26, 30, 34 px), 2 corners (4, 6 px), none under 24 by 24 px.
  No figure or word changed: the 75 test files that were there pass unchanged.
- **The check**, `test/design.test.mjs`, one of `run-all.mjs`'s files, so it runs on GitHub too. It opens the keeper's page
  with the tests' made-up plan at 1440, 1366, 1024 and 390 px and a view-only copy at 1440 and 390 px, visits every view and
  Help, opens the Services menu, Rack & Stack and its line editor, and measures every control as the browser draws it,
  against the palette read from the page: K the kind's look, R one height side by side, T the 24 px target, C nothing cut
  off, overlapping or scrolling sideways, W no machine words, P pictures. 131 states. On the page before this change it
  fails with 1,841 different findings (K 1,278, T 540, R 23); here it passes; and each of 16 planted mistakes fails its own
  rule: a 3 px corner, an off-palette fill, a button in weight 400, a picker in Arial, a checkbox in the browser's blue (K);
  a 20 px picker, checkbox labels too short (T); the Find row out of line (R); a button's words cut, the page scrolling
  sideways (C); `undefined`, three dots, a machine time (W); a stretched emblem, a soft emblem, a chart with no viewBox (P).
  `DESIGN_SHOTS=<folder>` photographs every state it measures, `DESIGN_HTML=<built page>` measures another build, and
  `DESIGN_OUT=<file>` writes every finding.
- Version `2026-12-05.4`.

## §83 The menu: Briefing first, Spend Plans, and Explore (Brad, 7 Dec 2026: "Let's move Briefing to the top of the menu, change Browse to Spend Plans. For the requirements, My PMO, Calendar, and Charts section, let's move it to the bottom and find a section name for it. Give me some ideas")

- **The order.** Briefing (Overview, Summary, Slide Blocks, Spend Plan PDFs) is first. Browse is renamed **Spend Plans**
  (PMO Spend Plan and one item per appropriation), then Tools (§76). The group that had no heading (Requirements, My PMO,
  Calendar, Charts and SFWG) is now headed **Explore**, the name Brad chose from the ideas offered, and sits under Tools.
  Data checks and Set up stay last, as the keeper's own part of the menu. A view-only copy shows Briefing, Spend Plans, Tools
  and Explore (without SFWG), as before.
- **What changed.** Only the menu: the order of its groups, two headings and the rule above the first heading (the top of the
  menu has no line above Briefing). No view, figure or word inside a view changed, and the page still opens on the Summary
  (§29). The tests that state the menu's groups (`find`, `view-only`, `srrb`) state the new order.
- Version `2026-12-07`.

## §84 The start of the year, and Performance to Plan at any time (Brad, 9 Dec 2026: "I want to be able to pull the end of year review at any point. We already have a what's changed form one month another but this would allow us to see the changes from the start of the year to now")

- **Brad's answers** (item 179, in `SHIPPED.md`; 9 Dec 2026): *"I should pick"* (APEX never chooses the start of the
  year); *"Concur on Clear"*; *"I'd like to align to a Performance to Plan end of year review somehow"*; *"no set format, go
  with your draft"*; then *"Go"*.
- **The start of the year** is one pull per appropriation, kept apart from §77's held pull: holding and releasing never touch
  it, and it never touches them. On What Changed (Data checks) and on the What moved card in Charts, each appropriation offers
  **Use the pull loaded now** and **Use the earlier pull**, whether one is set or not. The first is set without a question;
  setting one over another asks first, naming both pulls (No keeps the one set), and the message names both; the pull already
  set changes nothing and leaves nothing to save. An import keeps it. **Clear start of year** asks first, naming the pull; No
  keeps it, Yes removes the pull and the record, and the screens compare with the last (or held) pull again. After Clear, Hold
  or Release the keyboard is on the button that undoes it. A pull replaced or cleared leaves the file at the next Save. A plan
  whose start of the year is not in its shape (`{ap: {setAt}}`, its pull in `pulls.yearStart`), or whose record and pulls are
  not for the same appropriations, is refused, saying so; a plan saved before this section opens with none.
- **It moves with the plan.** *Import from last version* (§34) brings the start of the year, the record and its pull, for each
  appropriation this page has none for, and names it; one this page has already is kept, and the message says to clear it
  first to take the file's. Taking a whole plan says, in its question and its message, that this page's start of the year
  goes with the plan it replaces, and whether the plan brings its own.
- **What changed and What moved** get a choice: *Since the last pull* (or the held pull, as §77) or *Since the start of the
  year*; their titles and headings, the hold rows and the note on a pull imported again say which. An appropriation with no
  start of the year is named and compared as before. Both, and Performance to Plan, work their figures out again on every
  change to the plan: an import writes the pulls on screen in place.
- **Performance to Plan** (Briefing, after Summary, until §86 moved it to the end of Spend Plans at Brad's word; the menu says *Plan vs Actual*, as the full name wraps in the menu and §82 refuses a wrapped name) measures the pull on screen against the start of the year, for every
  appropriation that has one (the others are named), by fiscal year (the execution year first; All):
  - the first table: plan for the year, plan to date, actual to date, the difference and its %, obligated now, % of the
    year's plan, the OSD goal and the status (`SP.statusOf`);
  - by month: plan (the start of the year, every status, by the month each plan event is dated in), actual (the pull on
    screen's Actual Execution, by the month it is dated in: every month through Data through, and a later month where
    something is obligated in it), the difference and both cumulatives as % of the year (through Data through), and the OSD
    goal. The months end in **To date** (Prior Yr through Data through) and **Year** (every month and No date, so the Year of
    Actual is obligated now);
  - by PMO, and IPT (Sub-PMO) where the pull names one;
  - why it differs: every row of both pulls, whatever the switches, as What changed reads them (until §88: from there, the
    rows the tables above it count and no others): new, dropped, changed in place (and lines with a row not read), the plan
    now, moved later and moved earlier (which change no total), by PMO, with the largest lines named, and a printed check
    that the start plus every part is the plan now, to the cent, for the block and for each PMO.
  The months and the first table follow the Services and Lanes switches and say so (from §88 the whole view does, *Why it
  differs* with it). One model, `SP.ptpOf`, is read by the view, the workbook and the pictures; its words (`SP.ptpHow`,
  `SP.ptpKind`, `SP.ptpCheckText`, `SP.PTP_WHY_NOTE`) are said once.
- **Export Excel** has a *Performance to Plan* sheet after the Summary when a start of the year is set. Each block on the
  view has **Copy picture** and **Save picture**: 2000 px wide, its months and its line of the first table, as the other
  slide pictures are drawn (§10), with no words above the table unless the marking is drawn (§41, §42).
- **A view-only copy** carries the start of the year (cut to the copy's columns, §35) and shows Performance to Plan and the
  choice on What moved, with no button that sets or clears it; both are refused there.
- **Held by** `test/ptp.test.mjs`: invented pulls, every figure worked out by hand (the year, the months, the PMO and IPT, each
  part of why it differs and the check); set, replace, clear with its question; imports and a hold between; save and reopen;
  the view-only copy; a refused shape; an older file; the workbook's sheet. `hold.test.mjs` is unchanged and passes.
- **The review** (Brad, 9 Dec 2026: *"Complete a thorough review to ensure data loss is mitigated, that the buttons and holds
  for these new functions work, etc."*) found, and this section now closes: *Import from last version* left the start of the
  year behind, which no later import brings back; taking a whole plan replaced it without saying so; a plan holding half a
  start of the year opened, the unpaired half unseen; What moved and Performance to Plan went on showing a pull that an import
  of the same month had replaced (What moved's part dates from §77); once one was set, none other could be set; the months'
  one Total column added the year's plan to the actual and the difference to date; the picture printed the switches' line
  that §42 took off pictures; the words in *Since the start of the year* and in Help; where the keyboard lands.
  - **One departure from the design as agreed.** It said a new year's pull is set over the old one *in one step*. It now
    asks first, as Clear does: the pull it replaces leaves the file at the next Save, so one slip of the mouse would lose the
    year's baseline.
  - **Not closed here; closed by §85.** A plan saved by this section's builds (`2026-12-09`, `2026-12-09.2`) is taken by an
    older APEX file (the format is the same), and a view-only copy published from that older file carries the start-of-year
    pull with every column, not cut as §35 cuts the others. From §85 a plan that holds a start of the year is written as
    format 2, which every older file refuses.
  - Held by `test/ptp-review.test.mjs` (58 checks; 42 of them fail on the code before the review, at least one for each
    fix) and `test/ptp-buttons.test.mjs` (43 checks: every button above pressed in Chromium with the real mouse and keyboard,
    the picture, the workbook read by openpyxl, the saved file, the view-only copy and Import from last version by their
    buttons).
- Version `2026-12-09`; after the review, `2026-12-09.2`.

## §85 An older APEX file refuses a plan that holds a start of the year (Brad, 9 Dec 2026: "Yes, log it"; then "Go on item 180")

- **What was open** (§84's review; item 180, in `SHIPPED.md`). An APEX file from before §84 checks the parts of a plan it
  knows and keeps the rest as it came. Given a plan with a start of the year it took it whole, and the view-only copy
  published there cut the pull on screen and the earlier pull to the copy's columns (§35) and carried the start-of-year pull
  with every column. An older file cannot be changed.
- **The plan carries the one mark every older file already refuses.** The saved plan's format number (`v`; 1 in every build
  until now) is **2 while the plan holds a start of the year**, for any appropriation, and **1 when it holds none** (never
  set, or cleared). One rule, `st_formatOf`, from what the plan holds. It is asked where every file is written (`st_json`,
  inside the one assembly `st_htmlFor`: Save, Save a copy, a download, a view-only copy), and after every change and at
  opening, so the number held in memory is the one a Save would write. A kept start-of-year pull alone, or a record alone,
  counts: the door refuses a plan holding half of one (§84), and the write does not rest on that.
- **What an older file does.** Every build since the first (9 Nov 2026) checks the format before it takes anything, at both
  doors that read another APEX file: the whole plan (`SP.takePlan`: **Import** given an APEX file, and **Import from last
  version** on a page with no pull) and what was typed (`SP.takeSettings`, since 17 Nov 2026: **Import from last version** on a
  page that holds a pull). Given a plan of format 2, or its view-only copy, it says *"Nothing was taken from “(the file)”: it
  was saved by a newer version of this tool (format 2; this page reads format 1)."*, asks nothing and changes nothing. The
  same plan with its start of the year cleared is format 1, and is taken there as it always was.
- **This version reads both formats**, and holds neither number against what the file holds: a plan the builds of
  `2026-12-09` saved (format 1, holding a start of the year) is taken as it was, by either door, and is format 2 on this page
  from then on. A format it does not know (3 or more) is refused by name at both doors and at opening: *"… (format 3; this
  page reads formats 1 and 2)"*. A number no build wrote (0, 1.5, text) is *not one this page reads*.
- **The view-only copy** of a plan holding a start of the year is format 2 as well (its start-of-year pull cut to the copy's
  columns, §84), so an older file takes it no more than the plan. A copy is its own page, opened by its own code, and opens as
  before. A copy of a plan with none is format 1, as every copy was.
- **The cost, on purpose.** Going back is refused for such a plan: no file older than `2026-12-09.3` takes it. That includes
  the two builds of 9 Dec (`2026-12-09`, `2026-12-09.2`), which cut the start-of-year pull in their own copies as this version
  does: they read format 1 alone. Nothing is lost by it, since this version takes their files. Help (*Moving to a new version
  of APEX*) and the README say that going back is refused, and why: the older file's own words name only "a newer version".
- **What this cannot close.** A file *saved by* the builds of `2026-12-09` or `2026-12-09.2` with a start of the year is
  format 1 and stays so: this version only reads that file. A file older than those takes it whole, as §84's review found.
  Both builds were on this change's branch alone, before any merge. A plan kept in one of them is brought here with *Import
  from last version* and saved; that older file is then not handed on.
- **Held by** `test/plan-format.test.mjs` (85 checks; 37 fail on the code before this section, in every part below):
  - this version, in memory and as written: set (2), save, open again, Clear (1), save, open again; set for two
    appropriations, one cleared (2 still), the other cleared (1);
  - the write itself, on plans made by hand that the door would not open: a kept pull alone, a record alone (2), neither (1);
  - a file saved by the build of `2026-12-09.2` itself (format 1 with a start of the year): taken whole and by what was typed;
  - two older builds, each read out of the clone's history as the file a person holds (`2df5d7c8`, version `2026-12-07`, the
    last before §84; `d0dff12a`, `2026-12-09.2`): the plan and its copy refused word for word at both doors, the page
    unchanged and nothing asked; the plan with no start of the year, and its copy, taken;
  - the gap itself, so the refusal is seen to matter: the `2026-12-07` build takes the same plan saved as format 1, and its
    view-only copy carries a column no copy keeps (OPR) in the start-of-year pull, beside a pull on screen cut of it;
  - format 3 refused at both doors and at opening;
  - in Chromium, by the real buttons, the bytes read off disk: set, Save, Publish view-only copy; that file opened, Clear,
    Save; then the `2026-12-07` file's own Import from last version (a page with no pull, and one with a pull) and its Import,
    given those files.
  Twelve changes made by hand to the new lines, one at a time, each turn a check red. `test/store.test.mjs` and
  `test/save.test.mjs` stood format 2 in for "a newer version"; that is 3 now, and the store test also refuses 0 and 1.5.
- Version `2026-12-09.3`.

## §86 Plan vs Actual is the last item of Spend Plans (Brad, 9 Dec 2026: "Move Plan vs Actual to the bottom of the Spend Plans section under OPN")

- **The order.** *Plan vs Actual* (Performance to Plan, §84) is the last item of **Spend Plans**, after the appropriations:
  PMO Spend Plan, O&M, Full Fund, Initial Spares, OPN, Plan vs Actual. **Briefing** is Overview, Summary, Slide Blocks and
  Spend Plan PDFs, as §83 left it. A view-only copy has the item in the same place. This replaces the place §84 gave it
  (Briefing, after Summary), which the builds `2026-12-09` to `2026-12-09.3` drew.
- **What changed.** The order of the menu, and the three sentences that tell a reader where the view is, each of which said
  Briefing: the message when a start of the year is set (*Plan vs Actual (Spend Plans), and What changed and What moved …*),
  the note above the start-of-year rows on What changed and on the What moved card, and Help's line (*Plan vs Actual, under
  Spend Plans, is Performance to Plan*). The README's list of the menu names the item under Spend Plans and says what it is;
  it had named it nowhere.
- **What did not change.** The item's name, the view, its figures and its pictures are as §84 built them, and the page still
  opens on the Summary (§29). The workbook is as it was: Export Excel's *Performance to Plan* sheet is still the sheet after
  the Summary (§84). Brad's words name the menu's section; the order of the workbook's sheets was not asked about, and
  moves only on his word.
- **On screen.** The menu holds as many items as it did, so beside the view (1440 and 1366 px) it is as tall as it was. On a
  phone the open menu draws each group two items to a row: Briefing's four take two rows where its five took three, and
  Spend Plans' six take the three rows its five did, with Plan vs Actual beside OPN, after it. The open menu is 46 px shorter
  (809 px of items where it held 855, in the 760 px it shows at a time on a phone 844 px tall).
- **Held by** `test/ptp-review.test.mjs`. It reads the menu as drawn, in the keeper's page and in a view-only copy: Briefing's
  four items; Spend Plans ending OPN, Plan vs Actual; the item in the menu once, OPN above it and nothing of its group below
  it; and in the copy, pressed, it draws the view. Each of the three sentences must name the group the menu draws the item
  under, read off the menu and never kept in the test, so an item moved again without its sentences turns them red. Nine of
  these checks fail on the code before this section. The tests that state the whole menu (`find`, `view-only`, `overview`,
  `srrb`) and the message (`ptp-buttons`) state the new order.
- Version `2026-12-09.4`.

## §87 On a phone the Data uploaded mark takes a second line, and the design check sees a page wider than the screen (Brad, 9 Dec 2026: "Go on 181")

- **What was wrong** (item 181, in `SHIPPED.md`). Where the pulls on screen came in on different days the mark at the top
  names the oldest too (§30): *Data uploaded 8 Dec 2026 · yesterday (oldest pull 2 Oct 2026, 68 days ago)*. It was one
  line that nothing let wrap, 387 px wide in those words and 419 px at its widest plain wording (*Data uploaded
  28 Nov 2026 · 11 days ago (oldest pull 22 Aug 2026, 109 days ago)*). On a phone its end was cut off at the right edge,
  and every view, and Help, could be dragged sideways: 7 px past a 390 px screen and 37 px past a 360 px one, 39 and 69 px
  at the widest. On the day of an import the line says *today*, four letters shorter, and fitted a 390 px screen: the
  same plan looked right that day and ran past the screen the next. §82's third rule is "no sideways scroll at any
  width". Every build measured, from `2026-12-07` to `2026-12-09.4`, did the same.
- **The banner at the foot went with it.** The browser lays a page that is wider than a phone's screen out taller as well,
  so the CUI banner pinned to the foot of the page (§6, item 14: the marking is on every screen) ended below the foot of
  the screen: 16 px below on a 390 by 844 px screen (4 px of its 20 showing) and 85 px below at the widest wording (none
  of it showing); 87 and 162 px below on a 360 px screen. Measured in Chromium's phone window, as every phone figure
  here is.
- **The mark in two parts.** The mark is drawn as the newest import and, only where the pulls came in on different days,
  the note about the oldest in its brackets (`ui_drawTop`). The words are `SP.uploadAge`'s, unchanged, and read as text
  they are the one sentence they were. On a phone (the header's own rule, 640 px and narrower, §71) the note is the mark's
  second line. Neither line breaks mid-phrase, the mark is as wide as its longer line (205 px in the words above, 223 px
  at the widest), and on two lines its corners are 10 px, the round end one line has. Its colour, its tooltip and what it
  says are as §30 left them. A mark with no note (every pull imported on one day) is the one line with round ends it was,
  at every width.
- **On a wider screen nothing a person can see changes.** The mark is one line, in the same place, with the same round
  ends. Measured letter by letter, the note sits at most three hundredths of a pixel to the right of where it sat and the
  mark is 0.016 px wider (421.719 px to 421.734), because the sentence is two boxes now: the photographs differ in the
  shading at the edges of the note's letters and in nothing else. With one day's import the photographs are the same in
  every pixel, at every width. So what the long line did to the top bar on a desktop it still does: at 1440 and 1366 px the
  bar's last buttons sit on a second row beside it (item 183, logged and not built).
- **On a phone, what it costs.** The two-line mark is 38.8 px tall where one line is 21.4. In the keeper's page at 390 px
  the mark now fits beside the Data through month, where the short line sits, and the header is 4 px shorter than it was.
  In a view-only copy, and in the keeper's page at 360 px, the mark has a row to itself and the header is 17 or 18 px
  taller. With one day's import nothing moves.
- **Why the design check passed, and what it does now.** Two things kept §82's own check (`test/design.test.mjs`) from
  seeing this.
  - Its "no sideways scroll" compared the page's width with `window.innerWidth`. In a phone's window that number is the
    width the browser shows zoomed all the way out, so it grows with the page (a strip 600 px wide read 600, one 1,500 px
    wide 1,500, up to four times the screen), and the comparison could not fail there. The check now holds the page to
    the layout's width (`documentElement.clientWidth`), which stays the screen's. And it shows, each time it runs, that
    it can see: it puts a strip 2 px wider than the window into the page, must name it (*scrolls sideways: 392 px in a
    390 px window*), and must say nothing once the strip is gone; in the keeper's page at 1440, 1366, 1024 and 390 px and
    in a copy at 1440 and 390 px.
  - Its plan was imported in one go, so it drew only the short line. It now measures the top line in its long form as
    well, at every width, in the keeper's page and in a copy: the plan imported on 22 Aug 2026 and O&M again on 28 Nov,
    by the page's own Import with its clock held on each day, read the day after (*Data uploaded 28 Nov 2026 · yesterday
    (oldest pull 22 Aug 2026, 99 days ago)*) and eleven days after (the widest wording). Twelve more states: 149 where it
    measured 137.
  Nothing in the check is loosened and no exception is added. So corrected, it finds nothing on this version (149 states,
  49 checks) and fails on the build before it: *the page scrolls sideways: 413 px in a 390 px window* the day after and
  *429 px in a 390 px window* eleven days after, each in the keeper's page and in the copy, and nothing at 1440, 1366 or
  1024 px. With the comparison alone corrected and the plan as it was, the 137 states it measured before pass: nothing
  else was hidden behind it.
- **The three other tests** that compare an element's edge with `window.innerWidth` in a phone's window (item 181 named
  them) were read, and each tried with a mistake planted.
  - `test/phone.test.mjs`, the open Services list "inside the screen": blind in the same way. With the list hung from its
    button and 500 px wide, which widens the page with it, all 52 of that file's checks passed. Its comparison is with the
    layout's width now, and names that list (*the Services list runs off the screen (21..521 of 390)*). A list pinned to
    the screen and reaching 40 px past its edge, which does not widen the page, was caught before and still is.
  - `test/rack-stack-layout.test.mjs` and `test/sfwg-layout.test.mjs`, "every tile of the strip is on the screen": not
    changed. Each holds the page to the layout's width in the same measurement, so where the tile comparison cannot see
    (the page widened) that check fails, and where the page is not widened the tile comparison is true. Tried both ways
    in each: the strip made 68 px wider inside the table's own box fails the tile check; the same with the box no longer
    scrolling fails *the page does not scroll sideways* (818 px in Rack & Stack, 914 px in SFWG mode).
  `test/scope-review.test.mjs` reads `innerWidth` too, in desktop windows only, where it is the window's width.
- **Held by** `test/upload-line.test.mjs` (234 checks; 139 fail on the code before this section), in Chromium on the page
  built from `src/`, the pulls imported on different days by the page's own Import with its clock held on each day:
  - the words on the day of the import, the day after and eleven days after: one sentence in two parts, marked as two;
  - on a phone at 320, 344, 360, 390, 412, 430 and 640 px: each part one line, the note under the day, the mark as wide as
    its longer line, corners 10 px, inside the screen; from 360 px up the page no wider than the screen, and the CUI
    banner at the foot of the page ending at the foot of the screen; at 390 and 360 px no view, nor Help, wider than the
    screen; the same in a view-only copy, and at the widest wording;
  - on a wider screen (641, 1024, 1366 and 1440 px), and in a copy: one line, the note a space after the day, round ends;
  - one day's import: one part, one line, round ends, at every width; no pull, no mark.
  Thirteen changes made by hand to the new lines, one at a time, each turn checks red: the note left on the day's line;
  the round ends kept on two lines; the second line at every width; the phone's rule stopped at 600 px; the mark made the
  screen's width; the line drawn as plain text; the mark not marked as two, or the short line marked so; the space or the
  brackets gone; the line let wrap wherever it will; every phone mark given 10 px corners; the day's line let break.
  Four more on the design check: the fix taken out of the page (the two findings above); its comparison put back to
  `window.innerWidth`, or made to let a page 3 px too wide pass (its own proof fails); and the old comparison with the
  old page, which is what it could not see (no finding, and its proof fails at 390 px in the keeper's page and the copy).
  `test/find.test.mjs` still reads the short line on the page as §30 states it.
- **What this does not close** (item 182, logged and not built). Narrower than 360 px, two views run past the screen for
  reasons of their own, on the build before this section and on this one alike (measured with one day's import, so the
  mark is not part of it): at 320 px the Overview by 25 px (its row of year buttons) and SFWG by 11 px (its row of mode
  buttons); at 344 px the Overview by 2 px; at 360 px none. No test measures a page narrower than 360 px. The mark itself
  fits a 320 px screen, in either form.
- Version `2026-12-09.5`.

## §88 Plan vs Actual: every figure follows the switches, Why it differs with the rest (Brad, 9 Dec 2026: "For plan vs actuals, when I turn off mandatory, I need all the numbers throughout the page to reflect that change.  Under the Why It Differs section, the numbers reflect mandatory")

- **What was wrong.** §84 had the first table, the months and the PMO table follow the Services and Lanes switches, and had
  *Why it differs* read every row of both pulls whatever the switches, as What changed does; the line under the heading
  said so in brackets. So with Mandatory off the tables showed the discretionary plan, and *Why it differs*, a few lines
  below them, began at the whole plan's figure and explained the whole plan, mandatory lines among them. In the test's
  invented plan the table's *Plan for the year* read 0.42 and *Plan at the start of the year* under it 0.82. Every build
  from `2026-12-09` to `2026-12-09.5` did so.
- **What it does now.** Every figure on the view follows the switches. *Why it differs* begins at the first table's *Plan
  for the year* and ends at the plan now of the same rows, for the block and for each PMO: they are the totals of the two
  models the months are drawn from. What lies between them is What changed's reading (`SP.diffPulls`) of the rows those
  two models count and no others: a row counts when its service and its lane are both on, one test (`eng_shows`) asked by
  the model and by this reading, so the two cannot count different rows. New plan events, dropped ones, amounts changed in
  place, lines with a row that could not be read, moved later and moved earlier, each PMO's row and the largest lines are
  all of the rows shown. The printed check is now two workings out of one thing: the models' totals against the lines'
  changes, for the block and for each PMO.
- **Services as well as Lanes.** Brad's words name Mandatory. *All the numbers throughout the page* holds for a service
  turned off in the same way: they are the same switches, read by the same test.
- **What a switch does to a line.** A line is a requirement's plan event, read from the rows shown. A plan event whose
  money moved from a discretionary budget to a mandatory one, the same amount in the same month, is no change with both
  lanes on. With Mandatory off it has left what is shown and reads *dropped*; with Discretionary off it reads *new*. While
  a switch is off the note above the tiles says so: *Only the services and lanes shown are counted, so money that moved to
  a budget not shown reads as dropped, and money that came from one reads as new.* Naming such a line some other way
  (*moved to a budget not shown*, say) is not built: it would be a further change, on Brad's word. A row that cannot be
  read marks its line as not read only while its own service and lane are on; off, it is hidden with the rest of them.
- **The words.**
  - The line under the heading says what is shown and nothing more, on the view and on the workbook's sheet (*Services
    shown: all; lanes shown: Discretionary*). The brackets that followed it (*the months and the table above them; Why it
    differs reads every row*) are gone: the line holds for the whole view, as it does on every other view and sheet.
  - The note (`SP.ptpWhyNote`) is `SP.PTP_WHY_NOTE`: *The plan at the start of the year becomes the plan now by new plan
    events, dropped ones and amounts changed in place, over the same rows as the tables above. Moved later and earlier
    are dollars whose month changed; they change no total.* While a switch is off the sentence above follows it
    (`SP.PTP_WHY_OFF`).
  - *And N more* (`SP.ptpMore`) pointed to What changed, which *lists every one*. With a switch off that is no longer
    so, since What changed counts every service and lane and its lines are not these: it then reads *What changed, set
    to Since the start of the year, lists the lines that changed with every service and lane counted*.
- **A departure from §84, and why.** §84 decided that *Why it differs* reads "every row of both pulls, whatever the
  switches, as What changed reads them". This section departs from that on Brad's words above: under one heading the view
  showed two different plans, and the second did not start where the first ended. §84's sentence is marked where it
  stands.
- **FY2025 O&M OBBBA funding, which goes past his words.** Reading the rows the tables count leaves FY2025 O&M OBBBA
  funding (§15) out of *Why it differs*, as it is left out of every other figure on the view. No plan made on the page
  shows a difference: §23 leaves O&M FY2025 out of every plan, and the page has no control that puts it back. In a plan
  whose settings keep that year (`settings.leftOut` without `om|2025`), *Why it differs* began at a figure that held the
  OBBBA funding its own table left out; it no longer does. The funding is judged by the budget's name, as the two models
  judge it (`SP.ptpOf` gives them no BAE report). What changed still compares those rows and says so (§15).
- **What did not change.**
  - With every switch on, every figure on the view, the sheet and the pictures is what it was (O&M FY2025 aside, in a
    plan that keeps it): `test/ptp.test.mjs`, `test/ptp-review.test.mjs` and `test/ptp-buttons.test.mjs` pass as they
    stood.
  - What changed and What moved compare every row whatever the switches, and say so. Brad's words are about Plan vs
    Actual; those two move only on his word.
  - The pictures draw a block's months and its line of the first table, which followed the switches already.
  - Help's words on the switches (*They drive every figure and every list on every view*) needed no change: they are now
    true of this view without an exception.
  - In *Why it differs, by PMO*, a PMO none of whose lines changed is named as the PMO table above it names it (the
    spelling most of its rows use, §4.4), where it took the spelling of its first row. The name is the same unless one
    PMO is spelled two ways.
- **Held by** `test/ptp-switches.test.mjs` (175 checks; 63 fail with *Why it differs* put back to reading every row, as
  §84 built it). An invented O&M plan of two services, two lanes and two pulls, every row tagged with its own service and
  lane; each expectation is worked out from those tags, by hand and by the rule restated in the test, and none is read
  back from the page.
  - The model, at six settings worked by hand and at all sixteen settings of USAF, USN, Discretionary and Mandatory:
    *Why it differs* and each PMO of it (moved later and earlier among its figures), its start against the table's plan
    for the year and the months, the check; with a row that cannot be read (shown, and hidden with its lane); with twelve
    more lines than the list shows.
  - The page through its own boxes, in jsdom and in Chromium with the mouse: the tiles, the tables, the PMO rows, the
    lines, the line under the heading, the note, *And N more*; Clear all; a view-only copy; the saved plan on a 390 px
    phone, no wider than its screen.
  - The workbook: the sheet as the page builds it, and the file Export Excel writes with Mandatory off, read by openpyxl
    (`[filtered]` in its name; the same figures in $M).
  - A plan that keeps O&M FY2025: its OBBBA funding in no figure of the view; a PMO with no changed line, under its name.
  - What changed, on the page and in the engine, reads the same with Mandatory off as on.
  Thirty-three changes made by hand to the new lines, one at a time, each turn checks red: the page as §84 built it (the
  63); the parts alone, or the start and the end alone, reading every row; the lanes followed and not the services, or
  the services and not the lanes; one pull alone read through the switches (the start, or the one on screen); a row not
  read marking its line though its lane is off, or never seen; the OBBBA funding read again; a PMO with no changed line
  left out, or unnamed; the one test forgetting the lane; the note never carrying its second sentence, or always; *And N
  more* always the one wording, or always the other; the page or the sheet saying *reads every row* again, or writing its
  note or its *And N more* without asking what is shown; the page or Export Excel working the review out without the
  switches, or the page keeping the review it had when a switch is turned; moved later and earlier of every row, for the
  block and for each PMO, both together and earlier alone; each PMO's start and now swapped; What changed leaving
  mandatory rows out, or its page following the Mandatory switch.
- **Found while building it, logged and not built** (items 184 and 185 in `NEXT-VERSION.md`; each confirmed on invented
  data, on this version and on the one before it).
  - 184: in a plan that keeps O&M FY2025, a budget the loaded BAE report marks as OBBBA funding in Budget Flex 02 alone
    (its own name without the word) is counted on Plan vs Actual, where the Summary leaves it out: `SP.ptpOf` gives its
    models no report, so the report's mark is lost. This section does not change that.
  - 185: *Service not identified* left off in the browser, with no box on screen to show it (the pull on screen has no
    such budget, so the page says *All services*), still hides the start-of-year rows of budgets that name no service.
    The tables were short of that money before this section and are still. This section changes how *Why it differs*
    shows it: it began at the whole start-of-year plan and showed no line; it now begins at the table's figure, and the
    money reads as new once the pull on screen names its service.
- Version `2026-12-09.6`.

## §89 SFWG mode ranks the funded requirements 1 to N (Brad, 10 Dec 2026: "For SFWG, can we also add in the ability to rack and stack funded priorities to what we already have"; then "Go on 187")

- **His answers, 10 Dec 2026.** Asked whether the ranking is one list or one per PMO: *"One overall ranking."* Asked
  whether it shows anywhere outside SFWG mode: *"No."* Asked whether funded and unfunded join one list: *"Keep it separate.
  I only want to be able to rank the funded items."*
- **What it does.** SFWG mode's Funded requirements tab has a *Funded list* switch: *By PMO*, as before, and *Ranked 1–N*.
  Ranked 1–N lists every funded requirement of the appropriation and year in one list, every PMO together, with its rank,
  its PMO, each service, Total, Running (the total down to that line), Awarded, Still to award, Next award, Status and
  Discussed. A line moves as a Rack & Stack line moves: a typed rank, ▲ ▼ and Top, a drag, Alt+arrow. The line just
  moved is lit and the message line says where it went (*rank N of M among the funded requirements*); a rank outside 1 to N
  goes to the nearer end and says so; a blank rank changes nothing and says so.
- **Before the first move** the list is largest first (planned dollars, then the title) and the bar says *Not yet ranked*.
  The first move makes it the SFWG's ranking. A requirement the ranking does not hold (one a later pull brought) follows the
  ranked ones, largest first, and the bar says so. A ranked requirement no longer funded is named in the bar, kept out of
  the list and kept in the ranking until *Take it out of the ranking* is pressed. *Back to largest first* asks first and
  clears the ranking of that appropriation and year; the ticks and notes stay.
- **Where it is kept.** `state.sfwg.rank`, one list of requirement keys for each appropriation and year (`'om|2027'`), saved
  in the page's file with the ticks and notes (§70) and brought by Import from last version: a year this page has not
  ranked takes the last version's ranking, a year it has ranked keeps its own. A plan whose ranking is not a list of its
  own year's requirement keys, each once, is refused when it is read.
- **Where it is not.** It changes no figure: the Summary, the model, the PDFs, the workbook and every other view are what
  they were. It shows only in SFWG mode, By PMO is unchanged, and Rack & Stack's ranking of the unfunded (`ufrRank`) is
  never read or written by it. A view-only copy has no SFWG mode and carries no ranking; its store refuses one. Show narrows
  the lines but keeps each line's rank and Running; Sort is hidden while ranked, because the ranking is the order.
- **Held by** `test/sfwg-rank.test.mjs` (48 checks; each of fourteen planted mistakes turns one red), the Ranked 1–N block
  of `test/sfwg-layout.test.mjs`, and `test/design.test.mjs`, which measures the ranked list at every width.
- Version `2026-12-10`.

## §90 The Monthly Outlook: 30, 60 and 90 days on one printed page (Brad, 11 Dec 2026: "In my view, not the published view, I need to be able to view and print on one page, a 30-60-90 day outlook. I need to be able to print this monthly. It needs to show that data and then my key execution metrics"; then "Go on 188")

- **His words on the sample, 11 Dec 2026.** *"Add top 5 unfunded and expiring money; include prior years; log it"*, and to
  the questions that followed: *"Top 5 per appropriation, yes, next three months, Print only"*: the top five of each
  appropriation's unfunded list; expiring is a block in its last year to obligate; the windows are the three months after
  Data through; one Print button, no Save as PDF.
- **Where it is.** *Monthly Outlook*, under Briefing after Summary, in the keeper's own file. A view-only copy has no such
  entry, and a copy asked for it draws the Summary.
- **What it shows.** Six tiles: Obligated (of Approved), Executed against plan to date (of the plan events dated through
  Data through, the money awarded over the money awarded and late), Late, Planned in the next 90 days, Expiring 30 Sep, and
  the blocks On track, Within 10 and Behind. A table, a row a block in the Summary's order, prior years included: Approved,
  and Now (Obligated, Obl % against the goal, Status), Late, then for each of the three months its Planned awards, its Obl %
  against that month's OSD goal and the Status. Below it each month's three largest planned awards and Late's three
  largest, the rest as *and N more*; the top 5 unfunded of each appropriation for the execution year in its Rack & Stack
  ranking (or a line saying no list is loaded, or which year the list holds); Expiring money (Unobligated, planned by 30
  Sep, not planned) with the expired blocks named apart; and each appropriation's Obligation % chart from the Overview.
- **Nothing is a new figure** (`SP.outlookOf`). A block's figures are the Summary's row; a month's Obl % is the block's own
  for that month as its slide block plans it (late money counts in the month it was planned for, as the slide block counts
  it); Late and the next three months are `SP.chartsOf`'s; the status counts `SP.overviewOf`'s. With a BAE report, Now is
  measured against the Summary's Approved while each month's Obl % is the slide block's, against the CCaR plan; the note
  under the table says so. A month after September has no Obl % (—).
- **Expiring** is a block on the goal curve `om1` (O&M in its first year) or `p3` (procurement in its third): its last year
  to obligate, ending 30 Sep. *Planned by 30 Sep* is its plan events not awarded and dated by then, late ones included; *Not
  planned* is its Unobligated less that. **Expired** is `om2` or `p4`: named, never counted as money that can still be
  obligated.
- **One printed sheet.** Print opens the browser's print window (Letter, landscape, the CUI line top and bottom). On paper
  the type and gaps come down, the bar above the tiles is not printed (the printed line above it says the same), every box
  keeps its row as on a wide screen, each listed name is one line, cut with … where it is longer (whole on screen), and lines
  for Notes, Reviewed and Date are drawn. To fit every appropriation's five unfunded lines, each month's list and Late's list
  three requirements, the order said to Brad when he answered (lists to three before anything else gives way). The charts
  stay; the type is no smaller than the sample's.
- **Held by** `test/outlook.test.mjs` (43 checks on a hand-written plan: every tile, every table figure, the lists, the
  unfunded box, expiring and expired, Print, and the view-only copy) and `test/outlook-print.test.mjs` (12 checks in
  Chromium: the page at its fullest prints as one sheet, read from a real PDF, each name one line and nothing off the sheet's
  side, each row of boxes one row). Each of sixteen planted mistakes turns one red. `test/design.test.mjs` measures the view at
  every width with the rest.
- Version `2026-12-11`.

## §91 The Monthly Outlook laid out again (Brad, 11 Dec 2026: "For the one pager let's do the following"; then "Go on 189")

- **His words, 11 Dec 2026.** *"1. Remove the Against the OSD Goal. Adjust the boxes to fit. 2. Remove the import dates at
  the top but keep the Data Through … 3. Let's put the top 5 Unfundeds across the same row and move the Expiring Money
  section … 4. Let's remove the Late: planned, not awarded section and expand the 30 60 90 day sections to where we can read
  more of the plan event. Try to maximize the plan event title … 5. I like the expiring money section but we need to find
  another way to fit it in."* Then *"For number 3 there will not be OPN unfundeds. Just keep it to the other three
  appropriations"*; on the mockups, *"Let's expand to five requirements for the 30, 60, 90 day section. Also let's create
  some kind of header for that section and the unfunded section so it's easy to differentiate"*; to the two questions,
  *"D. Requirement"* (expiring money beside the charts; each line of a month's list a requirement).
- **Five tiles.** The tile of the blocks On track, Within 10 and Behind is gone (`SP.outlookOf` no longer counts
  `SP.overviewOf`'s statuses); the five that stay share the row. The table's Status columns are unchanged.
- **The printed top line** on this page is *APEX FY… · Data through … · what is shown*: the pulls and the BAE report with
  their import dates are left off this sheet only. Every other page prints them as before.
- **Planned awards** has a bar of its own (*Planned awards: next 30, 60 and 90 days*), and under it the three months side by
  side, each its five largest requirements (`SP.OUTLOOK_LIST` 5), the rest as *and N more*. The Late list is gone; Late stays
  a tile and a column of the table.
- **Unfunded** has a bar of its own (*Unfunded: top 5 of each appropriation*), and under it O&M, Full Fund and Initial Spares
  side by side, each its top five. OPN is not listed: it has no unfunded list.
- **Expiring money** is the last box in the row of the four charts, wider than a chart; what it holds is unchanged.
- **One printed sheet**, still, with five lines a month: the charts, four and expiring money in one row, are as wide as
  that row allows and about as tall as in §90. Below 1100 px on screen the boxes stack.
- The Help says the same. **Held by** `test/outlook.test.mjs` (52 checks: the five tiles, the five a month and no Late
  list, the two bars, no OPN group though the tracker holds an OPN line, expiring money last in the charts' row, the printed
  line on this page and on the Summary) and `test/outlook-print.test.mjs` (14 checks: one sheet at its fullest, each row of
  boxes one row that fills the sheet's width, the printed line). Each of twenty-five planted mistakes turns one red.
- Version `2026-12-11.2`.


## §92 One CUI marking at the top and one at the foot of every printed page (Brad, 12 Dec 2026: "Can we remove the double CUI notice?"; then "Go on 190–194")

- **What he saw.** A printed page carried CUI twice at the top and twice at the foot: the page's margin line (`@page`'s
  `@top-center` and `@bottom-center`, §41) and the page's own CUI lines (`.cui-top`, `.cui-bottom`). Chromium 131 and later
  (Edge and Chrome) print the margin lines; older browsers and Firefox do not, which is why both were there.
- **Now** the page's own lines are left off the print only where the browser prints the margin lines
  (`ui_cuiMarginBoxes(navigator.userAgent)`, from version 131 (`UI_CUI_MB_FROM`), which puts the class `cuimb` on the page).
  Every other browser still prints the page's own lines, so no printed page is ever unmarked. The screen is unchanged.
- **Held by** `test/screens-review2.test.mjs` (SCR2-2 reads each printed page with `pdftotext` and finds exactly one CUI in
  its top margin, one in its foot and none between; the browser list, Edge and Chrome 131 yes, Chrome 130, Firefox,
  Safari, Chrome on an iPhone and a blank no; and with the class taken off, every page carries both again), and
  `test/outlook-print.test.mjs` (the outlook's one sheet: one at the top, one at the foot).

## §93 The Monthly Outlook for one PMO (Brad, 12 Dec 2026: "Also for the monthly outlook, can we add a feature to filter by PMO?"; to the questions, "A, always to All PMOs to start. B, reflection of just that PMO. C, only reflect what's allocated to that PMO as it's a PMO specific view"; then "Go on 190–194")

- **A picker** in the outlook's bar, before Print: *All PMOs* and each PMO the plan holds. The outlook opens on All PMOs
  every time it is opened; the choice is not saved.
- **One PMO** shows that office's own money everywhere on the page: the tiles, the table, the charts (that office's
  obligation against the appropriation's OSD goal), expiring money, the three months' requirements and the unfunded lists
  (the tracker lines APEX places under it, §36). It is `SP.outlookPmoModel(M, key)`: the office's own blocks, its share of
  each, as the PMO view and the Spend Plan by PMO already count them (§6). A CCaR record split between two offices counts in
  each only by what that office is allocated.
- **The header names it**: *F-35 Sustainment Portfolio · AV · Monthly Outlook: 30, 60 and 90 days*, on screen and on paper,
  and each office prints on one sheet.
- **Held by** `test/outlook.test.mjs` (the figures for two offices worked out by hand from the fixture: tiles, table,
  months, unfunded lists, expiring, the chart; the offices add up to the whole; the model of the whole unchanged; opening
  again starts on All PMOs), `test/clear-all.test.mjs` (the PMO picked has its chip; Clear all puts it back at All PMOs and
  says so) and `test/outlook-print.test.mjs` (each office on one printed sheet, its header naming it).

## §94 A tracker line whose PMO is Sustainment belongs to PSM (Brad, 12 Dec 2026: "Also, throughout, anything that is listed as Sustainment for the PMO belongs to PSM"; to the questions, "It's only affected by the UFR upload right now. Stick with the exact spelling. They should keep their sub PMO. APEX only"; then "Go on 190–194")

- **The unfunded list (UFR tracker)** is the only place APEX reads a PMO named Sustainment. A line whose PMO is
  *Sustainment*, in any case or spacing, is placed under PSM, ahead of the plan's PMO for its CCaR record (§36). Any
  other spelling (*Sustainment Office*) is its own office, as before.
- **Its Sub-PMO is kept.** The import's notes say once: *The unfunded list's PMO "Sustainment" is read as PSM: Sustainment is
  PSM.* A mandatory line keeps its own rule.
- **Held by** `test/ufr-sustainment.test.mjs` (16 checks: four spellings placed under PSM, a near spelling and an unknown
  office kept apart, the PMO picker, PSM's total, the note said once, the Sub-PMO kept, a saved plan opening the same).

## §95 The Monthly Outlook in every view-only copy, headed F-35 Sustainment Portfolio (Brad, 12 Dec 2026: "Let's make the Monthly Outlook available to all PMOs. We do need a header at the top that refences this pull as a Sustainment Portfolio."; to the question, "F-35 Sustainment Portfolio, keep the office with it"; then "Go on 190–194")

- **This replaces §90's "in my view, not the published view".** The outlook is under Briefing after Summary in the keeper's
  file and in every view-only copy, the same page with the same figures, its PMO picker (§93) and Print.
- **The header** is *F-35 Sustainment Portfolio · Monthly Outlook: 30, 60 and 90 days*, with the office between them when one
  is picked (§93).
- **Held by** `test/outlook.test.mjs` (the copy lists it after Summary; its title, tiles, table, months, unfunded lists,
  expiring money and charts read as the keeper's; Print and the picker are there and picking an office works).

## §96 A fiscal year reads FY27 (Brad, 12 Dec 2026: "Let's be consistent with the way we speak to the fiscal year in APEX. I want it to read as FY27 vs FY2027"; then "When speaking to a date I'm okay with 2027. However when we are referencing a fiscal year I wanted to be FY27"; then "Go on 190–194")

- **Every fiscal year APEX writes** goes through `SP.fyText(fy)`: on screen, in the Help, on paper, in the PDFs, the
  pictures, the workbook's titles, bars and notes, the messages and the file names (*APEX FY27 - data through Oct-2026 -
  2026-11-09.xlsx*). A workbook's FY column holds the year's last two digits as a number shown *FY27* (`SP.fyCell`,
  number format `"FY"00`), so it still sorts and filters as a number.
- **A date keeps four digits** (Oct-2026, 2026-11-09, 11 Dec 2026), and so does the First FY box, where a year is typed.
- **Nothing that reads changes**: a pull's FY, a tracker's title and a typed year are read as before, FY2027 or FY27 alike.
  Find takes either.
- **Held by** `test/e2e.test.mjs` (on every view, in its text, labels and titles and the page's title, no fiscal year written
  FY2027 and one written FY27, while dates keep four digits; in the workbook, no FY2027 outside the Raw Data sheet, which keeps
  the pull's own words, and every FY cell a number from 20 to 40 shown `"FY"00`; the file name *APEX FY27 - …*). The checks
  that compare with an older APEX apply this rule to the older source first (`fy96Source` in `test/harness.mjs`), so they
  still compare figure for figure. The Help and `apex/README.md` say FY27 too.
- **Each was proved by a planted mistake** that turned its check red: the fiscal year written whole, the FY cell's format
  `"FY"0`, the picker without its chip, Sustainment not read as PSM, an office's tiles counting the whole page, and the
  print rule for the page's own CUI lines taken away.
- Version `2026-12-12`.

## §97 The Monthly Outlook has no Late: Awarded this month, and Rest of FY (Brad, 12 Dec 2026: "I think relying on the Late references anywhere throughout the Monthly Outlook will be hard to justify. Prior to month end closeout, my team will push requirements into a future month based on the latest award information we have."; of the options, "B and D"; of the two mock-ups, "Five tiles."; "In the bottom right tile, change Block to Appropriation"; then "Go on 195")

- **Why.** Before month end the team moves a requirement that will not award to a later month, so money dated in a closed month
  and not awarded is mostly timing between a pull and closeout. The outlook says nothing about Late: no tile, no column, no
  note. The Calendar, the PMO pages and Charts keep their own Late; this changes only the outlook. This replaces §90's and §91's
  Late tile and Late column.
- **The tiles**, five across as before: Obligated · **Awarded this month** · Executed against plan to date · Planned, next 90
  days · Expiring 30 Sep. *Awarded this month* is the money on plan events CCaR marks awarded and dated in the Data through
  month, and how many requirements they are (an award dated in an earlier month is not counted, however late it was recorded).
  *Executed against plan to date* stays at his word, as it was.
- **The table**: the Late column is gone. **Rest of FY** is the last column, headed with its months (*Mar to Sep*; *Sep* when
  only September is left): per appropriation and FY and in TOTAL, the plan events not awarded and dated after the 90 days,
  through 30 September of the execution year. A plan event dated after September is the next year's and in no column. When the
  90 days already reach September, Rest of FY is a dash, headed with a dash. A plan event dated in a closed month and not
  awarded is in no column.
- **The expiring-money box** is headed *Appropriation*, not *Block*.
- The note under the table and the Help say what Planned and Rest of FY are, and that the page has no Late. It still prints on
  one sheet.
- `SP.outlookOf` returns `tiles.awarded {cents, reqs}`, each block's and the total's `rest` and `restN`, and `rest {from, to,
  label}` (null when no month is left); it no longer returns any Late figure.
- **Held by** `test/outlook.test.mjs` (97 checks, 18 of them new or changed for §97, every figure written out by hand: on the
  first pull, nothing awarded in Nov 2026, Rest of FY 400 for FY27 with October 2027's 700 left out, no Late anywhere, the
  expiring box's headings; on a pull of its own, 1,200 awarded this month on two requirements with October's awards left out,
  AV alone 900 on one, Rest of FY 750, Sep alone at Data through May 2027, a dash at June) and `test/outlook-print.test.mjs`
  (one sheet). Eleven planted mistakes each turned a check red: awards to date or last month's counted, Rest of FY past
  September or from the third month, its label and its last month, the word Block, a Late tile, the Awarded tile gone, the
  column gone, the note's words.
- Version `2026-12-12.2`.


## §98 One rule in one place, and no work done twice

Brad, 12 Dec 2026: *"I want to take a look at the code the program everything about Apex as a whole to make sure it is
efficient with the coating there's no overlapping code no double tapping dead code etc"*; of the review (NEXT-VERSION item
197): *"Let's go for it"*, items 1 to 5. Nothing a person sees changes: no figure, word or layout.

- **The review found no dead code and no unused styles**, and copy and paste in 14 lines of 18,559. What it found was small rules
  written more than once, and one piece of work done twice.
- **Each of these is written once, in `10-util.js`, and read everywhere:**
  - `SP.apLabel(ap)`: an appropriation's name (*om* → *O&M*); anything else is said as given. It replaces three named copies, two
    tables (`ENG_AP_LABEL`, `UI_AP_LABEL`) and about 15 lookups written inline. The import's *Appropriation not identified*
    stays its own wording.
  - `SP.fyOfMonth(y, m)`: the fiscal year a month falls in (October starts the next). It is read by `SP.execYear`,
    `SP.crFyOf` and the engine's calendar.
  - `SP.pad2(n)` and `SP.localDay(d)`: two digits, and a day on this computer's calendar as YYYY-MM-DD (today when no date is
    given). They replace three pad helpers and six date writers. Money's cents and a colour's hex keep their own padding.
- **A model build reads each line of a pull once.** `SP.buildModel` used to read every line to decide whether it is kept (a
  year left out, a $0 line) and then read it again to count it. The first reading is now kept for the second, for that build
  only, so a change to the pull or the settings is read afresh.
- **Leftovers taken out:**
  - two values worked out and never used;
  - a choice whose two answers were the same (`ui_edFocus`);
  - a screen element listed twice;
  - unused inputs to eight functions;
  - the file name in the import's report, which is now worked out once, not once per line.
  `SP.approvedMark(row, model)` keeps its unused `model` on purpose: it matches `SP.authMark`'s, and every caller passes it.
- **The first full run failed 27 test files**: four lookups written `ui_e(UI_AP_LABEL[x] || x)` had lost the name of their
  call (`ui_eSP.apLabel(x)`), so Summary, the PMO page and two Settings tables could not be drawn. Fixed, and `one-rule`
  now opens every view in the menu and tries each of its pickers, and fails on a view that cannot be drawn.
- **Held by** `test/one-rule.test.mjs` (18 checks). Each helper's answers are written out by hand: names, September against
  October, 9:30 pm in Virginia. Reading the source, no module keeps its own copy of the name lookup, the fiscal-year rule, the
  date or the padding. A build reads 40 lines 40 times, with $0 lines taken out, with a year left out as well, and with nothing
  taken out. Every view draws. Nine planted mistakes each turned a check red:
  - a line read twice;
  - October read as this year;
  - the day in UTC;
  - a name table put back;
  - the fiscal-year rule copied into the CR;
  - a date writer copied into the screens;
  - an unknown appropriation said as nothing.
  - a lookup that lost its call's name, as in the first run.
  The full run and the design check (159 states) say nothing else moved.
- Version `2026-12-12.3`.

## 99. One Overview page, with the Summary's table at its top (Brad, 13 Dec 2026)

Brad: *"Let's merge Summary and Overview into an Overview section. I want this to be at the top of this section."* Of two
mock-ups, A (the table, then the charts) and B (the same with the four tiles and the status counts kept): *"Go with dropping
the tiles, build it."*

- **The menu.** Briefing lists Overview, Monthly Outlook, Slide Blocks, Spend Plan PDFs. Summary is no longer an entry.
- **The Overview, top to bottom:**
  - the Summary as it was drawn: its title, its explanation line, what is shown, the table with its TOTAL row and marks, the
    status legend and the notes. In a view-only copy the two *Start here* buttons stay above it;
  - **By fiscal year**: the FY picker, then the monthly Obligation % charts and Approved by appropriation, as before.
- **Taken away:** the four tiles (Approved, Authorized, Obligated, Unobligated), the count of blocks in each status, and *Open
  the Summary*. The tiles followed the FY picker while the table shows every FY, so one page held two Approved figures; the
  table's TOTAL row and Status column say what they said. The † and ‡ notes under the picker went with the Authorized tile;
  a § in Approved by appropriation is the table's own mark, said once under the table.
- **The page opens on the Overview** (`UI_HOME`), in the keeper's file and in a copy, where §29 had it open on the Summary.
  A view that cannot be drawn (the outlook or SFWG where it is not offered) draws the Overview in its place.
- **Nothing else moves.** No figure changes. The workbook's Summary sheet, the PDFs and the slide pictures keep their names
  and contents. Messages and Help that sent a reader to the Summary name the Overview. The engine's notes, which the workbook's
  Summary sheet prints too, still say *the Summary*.
- Version `2026-12-13.1`.

## §100 The T-Rex breaks out of the ring (Brad, 12 Dec 2026, of six T-Rex mock-ups: "5"; then "Go on 200 and 201")

- **The mark.** ORBIT's ring and gold satellite, with the T-Rex's head drawn larger (scale 0.98 where it was 0.72) and moved
  up and left, so the head crosses the ring on the upper left. The ring is cut around the head with a white gap; the
  satellite and its own gap stay where they were.
- **Where it is drawn.** The top bar (`UI_MARK` in `src/90-ui.js`, the wordmark with its width and height dropped, its mask
  ids the page's own) and the three pictures for slides and documents, `assets/apex-mark.svg`, `apex-wordmark.svg` and
  `apex-logo.svg`, all written by `assets/gen.py`. Nothing else changes: no figure, no control, no word.
- **Held by** `test/overview.test.mjs`, which reads the top bar's mark (the ring's cut is the head's own outline, 7 px wide, and
  the head is drawn out to the ring's outer edge), and the design check (every view at 1440, 1366, 1024
  and 390 px), which measures it as the browser draws it.

## §101 The Outlook: Month or Annual, the year in review on two printed pages (Brad, 12 Dec 2026: "It would be nice to show some kind of end of year summary that somehow also reflects on the changes month over month"; of the mock-up, "I need the end of year to be a solid enhancement over the monthly outlook. This is the end of year summary. I'm ok with it being two pages. I want it to have insights and data that helps us review the year"; then "Go on 200 and 201")

What he asked, after the mock-up: *"Let's add the unfunded start against end. If we can add IPT split too, that would be
good, but only for PMO reports. I'm open to individual appropriation pages, if it's too clunky and too much. Yes, same as
Outlook. The downside is that I don't want too many links in the menu. Maybe we change it from Monthly Outlook to Outlook and
provide an option for Month or Annual."* To the two questions: the unfunded lists kept with the start of the year, *"yes"*;
and *"Go consolidated and an appropriation review. Do both."*

- **The menu.** Briefing's *Monthly Outlook* is now **Outlook**, with **Month | Annual** at the top of its page. Month is the
  page of §90–§97, unchanged, still titled *Monthly Outlook: 30, 60 and 90 days*. The page opens on Month. No entry is added.
- **Annual** reviews the year from the pull set as the start of the year (§84) to the pull on screen. Its pickers: the
  appropriation (All, the consolidated review, or one appropriation's review) and the PMO (All PMOs, or one office). With no
  start of the year set it says so and names where to set it. Print gives two landscape pages, each with the CUI marking.
- **Page 1, how the year went:**
  1. *The year in brief*: sentences written from the figures (the result against its goal; money in its last year to obligate,
     and what of it was not obligated; the month ends at or above the goal; how much the plan changed; awards against the
     plan; the office or IPT that stood out, where there are two or more).
  2. *Results by appropriation*: each appropriation and FY with the plan at the start of the year and at year end, the change,
     obligated, % and status against the goal, not obligated and its fate (expires: O&M's first year or procurement's third;
     expired; else carries). The TOTAL's goal is weighted by the plan at year end.
  3. *The year month by month*: for each month, the plan as recorded at that month end, obligated in the month and to date
     (from the year-end pull's obligations by date), % against the goal, and a chart of % obligated against the goal line;
     then each quarter's share. A month with no record reads the plan at year end and is marked *.
- **Page 2, why:**
  4. *Did awards happen when planned?* Every plan event the start of the year planned in the FY and had not awarded, by the
     month it was planned: on time, early, 1–2 months late, 3 or more late, awarded with no date, not awarded and its month
     passed (or undated), moved into the next FY, still planned later in this FY (after the Data through month), dropped.
     Matched by requirement and PE, as Plan vs Actual matches lines; an award already in the start-of-year pull is not counted
     again.
  5. *Scorecard*: each office's plan at start and at year end, obligated, awards on time, average months late, new and dropped
     requirements. **One PMO picked**, it is that office's IPTs (the plan event's Sub-PMO; a line with none under *No IPT
     given*, last). All PMOs shows no IPT split.
  6. *Unfunded, the start of the year against year end*: lines and $M at the start; funded during the year (left the list and
     in the plan now), removed (left it and not in the plan), added, the change on lines still listed, at year end; the
     largest named; a check that it adds up. Lines are matched by CCaR record, else by title.
  7. *Into the next FY*: money that carries, money that expires, and the plan events now planned in the next FY.
  8. *What moved the plan*: the bridge from the plan at the start of the year to year end (added, dropped, moved in place, not
     read), its check, and the largest single changes.
  Every sum the page prints is checked on the page, ✓ or ✗ with both figures.
- **What the file now keeps, from this version on (nothing can be filled in for the past):**
  - **Setting the start of the year keeps the unfunded lists loaded then** for that appropriation (as the keeper's screens
    have them, edits included), with the pull. Clear start of year clears both. A start of the year set before this version
    has no list kept; the Annual names it and counts it nowhere. **Keep the list loaded now**, under Annual's Unfunded (the
    keeper's file only), asks first and then keeps the lists loaded now in their place, for the appropriations on the page: for
    a list loaded after the start of the year was set. The pull and the time it was set stay as they are.
  - **Every import records each office's part** of Approved and obligated, beside the totals it already recorded.
- **The view-only copy** shows the Outlook, Month and Annual, as the keeper's file does (§95). It does not carry the import
  history (§77 is unchanged); it carries a **month record**, each month's last import's figures alone (Approved and obligated
  per appropriation, FY and office), which the Annual reads. A plan taken in from a copy drops it.
- **No workbook sheet.** "Same as Outlook": the Monthly Outlook has no sheet in the workbook, so neither does the Annual; it is
  printed from the page.
- **The door.** A plan whose kept unfunded list or month record is not in the shape this page reads is refused on opening,
  naming which.
- **Help** names the Outlook, Month and Annual, and says what each Annual section holds.
- **Held by** `test/annual.test.mjs` (80 checks), on a made-up year worked out by hand in its comments: the import record's
  office parts, the month record (each month's last import), every Annual figure (results, months, awards, scorecard and its
  IPTs, unfunded, into FY28, the bridge), the page drawing the model's figures, the copy's Annual matching the keeper's, the
  door, and Keep the list loaded now. Planted mistakes each turned it red: 1–2 months late counted to 3; early counted as on
  time; funded and removed swapped; the unfunded check without the lines still listed; the month record keeping a month's
  first import; the copy without its month record; the door not checking the month record; a line with no IPT filed under an
  IPT; money in its second year read as expiring; Keep the list loaded now keeping the old list. The design check measures
  Annual (no start set, All PMOs, one office) at every width and in the copy.
- Version `2026-12-13.2`.

## §102 The Annual Outlook's month by month agrees with Results (Brad, 13 Dec 2026: "Let's do a math review. Run through all the adds to make sure the math is consistent and accurate across APEX"; then "Go for fix")

The math review (item 202) found two figures on the Annual Outlook's month by month (§101) that did not agree with Results
on the same page. Every other total, subtotal and cross-check it read, on the screen and in the workbook, added up.

- **The switches.** The month record keeps every service and both lanes; Obligated follows the Services and Lanes switches.
  With USAF off, a month read 14.26% where Results read 18.54%. Now, with any service or lane switched off
  (`annualOf(...).byView`), no month reads the record: each month's % is of the plan at year end as the switches leave it,
  Plan at month end is blank, every closed month is marked *, and the note under the table says why. With every switch on,
  nothing changes.
- **Money dated in no closed month.** Results' Obligated counts every Actual Execution row: one with no date, one dated after
  September, and one dated in a month not yet closed (marked awarded ahead of its date). No closed month counted those, so
  the last month's to date ended short ($1.33M on the review's plan). Now the last closed month's Obligated to date also
  counts them (`annualOf(...).undated`), and the note names the amount. Obligated in month, the quarters and the pace are
  still the months' own.
- **Tests** (`annual.test.mjs`, a second hand-worked plan): with every switch on, August's to date 8,500, September's 8,800 =
  Results, the 300 named; mid-year (Data through February), January 4,000 and February 8,800 = Results, 4,800 in no closed
  month; with USAF off, every month against the 500 left, September 100%, marked *; the page's note in both
  cases. Each fix, taken out, turns these checks red.
- Version `2026-12-13.3`.

## §103 Plan vs Actual reads the report's OBBBA marks and names every switch it is read through; the math is held on every view (Brad, 13 Dec 2026: "Go on the permanent math test, 184 and 185")

Items 184 and 185, found while building §88, and the math review of §102 kept as a test.

- **The report's marks (item 184).** Plan vs Actual builds its two models with no BAE report, on purpose (its plan is the
  pull's own rows), so a FY2025 O&M budget the report marks as OBBBA funding in Budget Flex 02, while its own name does not
  say so, was counted there and left out everywhere else (§17). `SP.ptpOf` now takes the loaded report and passes its marks
  alone (`SP.baeObbbaKeys`) to both models (`buildModel`'s `opt.obMarks`) and to *Why it differs*, through the one predicate
  `SP.isObbba25`. A pull keeps no report of its own, so **the start-of-year pull is judged by the report loaded now**. With no
  report nothing changes. On the item's plan (90 then 120 on an ordinary budget, 500 then 450 on a marked one, $K): plan for
  the year 110, plan now 140, the marked plan event in no line; plan now is the Summary's counted rows.
- **Every switch it is read through is named (item 185).** The filter bar drew the *Service not identified* box, and the
  Clear all chips counted it, only when the pull on screen had a row naming no service. A start-of-year pull with such a row,
  the switch left off, hid money on Plan vs Actual while the page said *All services, both lanes* and offered no way back. Now
  the box and its chip are drawn when either pull has such a row (`ui_presentSvcs`), and Plan vs Actual's line says what is
  shown of both pulls it reads. The other views' lines are still about their own pull (review S2). The switch is not read as
  on: what was turned off stays off, and is said.
- **The math test** (`test/math.test.mjs`, one of `run-all.mjs`'s files). The review's crawl, kept: in Chromium, on the
  fixture's invented plan (its BAE report, an invented UFR tracker, a start of the year, then its second pull of O&M and Full
  Fund), every view and every option of every picker on it (Settings' per-budget pickers aside), every table read by the cents
  each figure carries. It holds: every total row is its rows; every subtotal its group; every tree parent its children; on a
  month table, Total = Prior Yr through Sep + FY28+ + No date, every Total column of a row agrees, and a Cumulative row is the
  running sum of the totals row above it and, with No date, ends on the Total; no check the page prints of itself fails; each
  appropriation page says what the Overview says, and Unobligated = Approved − Obligated; the Overview's Obligated, Approved
  and Authorized are the fixture's own rows (the report's in-scope rows, or where it has none for a block, the CCaR plan in
  both), worked out from the fixture's manifest; the PMO tabs add up to the Overview, Approved and Authorized less the report
  money no plan event uses; the workbook, read by openpyxl, has every TOTAL row equal to its rows (shares aside) and its
  Top-Line sheet equal to the Overview. A count of each kind of comparison is held too, so a crawl that reads nothing fails.
  About two minutes. Each kind was shown to fail on a planted mistake.
- **Tests:** `ptp-switches.test.mjs` gains both items' cases; taking out either fix turns them red.
- Version `2026-12-13.4`.

## §104 The Overview's Approved by appropriation says what its columns are (Brad, 14 Dec 2026, with a photograph of the card: "It's unclear what these percentages indicate."; then "Go on 203")

Item 203. The card below the Overview's charts listed each appropriation with two bare figures: its Approved for the year
picked, in $M, and its share of the Approved those appropriations add up to that year (`SP.overviewOf`'s `byAp`). With no
headings and no total, a percentage beside money read as an Obligation %, which the table above prints beside the same
appropriations.

- The card's table now has headings: **Appropriation**, **Approved ($M)**, and **Share of FY27 Approved** (the year picked;
  **Share of all FYs Approved** when All is picked). A hidden caption names the table for a screen reader.
- A **Total** line closes it: the same Approved as the table's TOTAL for that year (`O.total.approved`, never added up
  again here), marked § when a line of it is, at 100.00%.
- No figure changes. The ring is unchanged. Where the card is narrow (the two-column Overview at 1440 px), the table sits
  under the ring; where it is wide, beside it.
- Help says what the two columns and the Total are.
- **Tests:** `overview.test.mjs` reads the card's body rows for the appropriations and holds the headings and the Total by
  hand: FY27 9.0M at 100.00%, the table's FY27 Approved; every FY 13.0M, the table's TOTAL; with a report 15.00§. A wrong
  Total or a wrong heading turns them red. The math test reads the Total as a total row of its card.
- Version `2026-12-14`.

## §105 Plan vs Actual for one PMO (Brad, 14 Dec 2026: "For Plans vs Actuals, can we make this filterable by PMO as well? I like the total roll up but it would be useful for the PMOs as well. Allows them to see what changed over time to assist with briefings."; then "Go on 204 with your recommendations")

Item 204. Plan vs Actual (§84, §88) showed the whole portfolio. Each block already had a By PMO table and Why it differs by
PMO, but an office preparing a brief had to read its own line out of each table.

- A **PMO** box in the view's bar, beside the fiscal years: **All PMOs** first (the page as it was), then each office in
  either pull. It narrows the page, so it has its chip, and Clear all puts it back (§78). The choice is kept while the page
  is open and is never saved in the plan.
- With an office picked, every part of the page is that office's: the first table (each appropriation and FY it has, and its
  TOTAL), each block's months, cumulative rows and percentages, its PMO and IPT table, Why it differs (start, each step, now
  and its check), and the largest changes (its own lines only, up to the same ten, with the rest counted). A line under the
  title names the office, and so does each block's heading. A fiscal year the office has nothing in says so.
- **No second sum.** `SP.ptpOf` already works out each office's figures, months, IPTs and Why it differs (with its own
  check), and names each changed line's office. `SP.ptpPmoOf(X, key)` reads one office out of that answer, in the same
  shape, so the view, the workbook sheet and the slide pictures draw an office's page as they draw the roll-up. An office's
  months use the same rule as a block's (`eng_ptpMonths`, one function for both).
- **OSD Goal %** stays the block's: the goal is by month, not by office. **Status** is the office's own % of the year's plan
  measured against that goal. The proposal logged with the item said "the status stays the block's"; built that way, a
  green block status would have sat beside a red office's own figures, so the status is the office's, measured the same
  way as the block's.
- **A plan event that moved between PMOs** (recommendation 1, taken): each pull files a line under the PMO it names, so the
  old office shows it dropped and the new office shows it new. Each office's figures add up, and so does the roll-up. Under
  Why it differs, each office's page names what moved, how much, and where it went or came from, and says All PMOs counts it
  once.
- **The workbook and the pictures follow the box** (recommendation 2, taken): Export Excel writes the Performance to Plan
  sheet for the office picked, with the office in its title, a line saying the other sheets are the whole portfolio, the
  office in each block's bar, and the moved note. A slide picture names the office in its heading and in its file name
  (`PMO <office> - O&M FY27 Performance to Plan.png`). The other sheets do not change.
- **The view-only copy offers the box too** (recommendation 3, taken): it holds the same pulls.
- Help says what the box does, what follows it, and how a moved plan event reads.
- **Tests:** `ptp-pmo.test.mjs` (54 checks) holds a hand-worked plan with two offices and a plan event that moves from one
  to the other. Each office's first-table row, months, cumulative rows, IPTs, Why it differs, check, largest changes and
  moved note are worked out by hand. The two offices add up to the roll-up in every figure, every month and every step. It
  also checks the box on the page with its chip and Clear all, the workbook from the Export Excel button, the picture's
  name and heading, and the view-only copy. Seven planted mistakes turn it red: an office's months drawn from the block's
  plan, every office's lines listed, the workbook ignoring the box, the moved note lost, the picture's heading without the
  office, the block's status shown for an office, and an office's dropped step lost. The math test walks the new box with
  every other picker.
- Version `2026-12-14.2`.

## §106 CR Cash Needs for one PMO, and a By PMO summary (Brad, 15 Dec 2026: "Add new feature to also filter CR needs by PMO."; his answers: "No. The Excel pulls everything.", "Yes.", "Yes. I need a PMO summary in the excel"; then "Go on 205")

Item 205. CR Cash Needs (§75) showed the whole portfolio. Each requirement line named its PMO, but the tiles, the Summary,
the subtotals and the totals were every office's, so an office had to add up its own lines by hand.

- A **PMO** box in the CR bar, after the two dates: **All PMOs** first (the page as it was), then each office with money in
  the CR or left out of it. It narrows the page, so it has its chip, and Clear all puts it back (§78). The choice is kept
  while the page is open and is never saved, in the plan or in this browser (which keeps the CR's two dates alone).
- With an office picked, every part of the page is that office's: the tiles, the appropriation tabs (only those it has
  money in), the Summary, each appropriation's lines, subtotals and total, and the *Not counted* note (late, no award date,
  after the CR, earlier years, Mandatory, already obligated: the office's own). A line under the title names the office and
  says the Excel download is always the whole portfolio. An office with nothing in the CR says so, and its note still names
  what of its money is left out.
- **No second sum.** `SP.crView` counts what is left out by office as it counts the whole (`offices`, each with its own
  `out`). `SP.crPmoOf(V, key)` keeps the lines that name the office and adds its services, appropriations and total up from
  them as `crView` does, so the offices add up to the roll-up in every period and every amount left out. A line's PMO is its
  office's label, one spelling an office.
- **By PMO** (Brad: "I need a PMO summary"): under the Summary tab, each office's CR need by period, its lines counted, and
  the total, which is the CR total (`SP.crByPmo`, in the offices' order). With an office picked, its row alone.
- **The workbook is always the whole portfolio** (his answer 1, against the recommendation that it follow the box): the
  download is the same file whatever the box shows. It gains a **By PMO** sheet after the Summary: each office's need by
  period, the total and the cumulative. Each office's period is a live figure, `SUMPRODUCT(EXACT(<the sheet's PMO
  column>, <the office>) * <the sheet's period column>)` over each appropriation sheet's requirement rows, so a figure
  changed by hand on an appropriation sheet is carried to its office's row and the total (EXACT: the whole label, case and
  all, no wildcards). If two offices ever shared a label, theirs would add their own lines' cells one by one instead. The
  total adds the offices; the cumulative runs as the Summary's does. The message after a download names the sheet.
- **The view-only copy offers the box too** (his answer 2): it holds the same plan.
- **On a phone** the PMO box takes its own row after the two dates, so Download keeps a row of its own: beside the box,
  half a row wide, its words took two lines and it stood taller than the box (the design check's R, side by side one height).
- Help has no CR section (the page's own note says how it reads), so none was added.
- **Tests:** `cr-pmo.test.mjs` (53 checks) holds cr.test's hand-worked plan, with two offices: each office's lines, totals
  by period and amounts left out by hand; the two add up to the roll-up in every period, count and amount left out; By PMO
  on the page and in the workbook (read back, every formula, and LibreOffice working a changed figure through to one office
  and the total, never the other); the box with its chip and Clear all; the download unchanged with an office picked; an
  office with nothing in a CR; the saved file unchanged by a pick; the view-only copy. Eight planted mistakes turn it red:
  offices not counting what is left out, one office keeping every line, By PMO reading one appropriation, the By PMO sheet
  reading the wrong column, the Summary ignoring the box, the download following the box, the By PMO table without its
  total, and a line's PMO not its office's label. `cr.test.mjs` now finds its sheets by name, and its list of sheets names
  By PMO. The math test walks the new box with every other picker.
- Version `2026-12-15`.

## §107 The unused styles are taken out (Brad, 16 Dec 2026: "Perform a code review to identify dead code and to optimize performance"; then "Go on 207, delete the unused styles")
- The code review of 16 Dec 2026 (item 207) found no unused function and four style rules that match nothing: `.ovstatus`
  (the Overview's status strip, taken out with the Summary tiles in §99) in a shared rule with `.tile` and `.card`, and its
  own three rules. All four are gone; `.tile` and `.card` keep theirs.
- Nothing on screen changes. The design check photographed all 169 states before and after (every view, at 1440, 1366, 1024
  and 390 px and in the view-only copy): 143 are the same to the byte, and in the other 26 the only differences are the
  version number, the import times (each run imports afresh) and faint edge smoothing on the logo. The Overview test that
  checks the strip never comes back stays.
- The two speed fixes the review found (publish figures and the pulls' comparison worked out again on every draw) stay
  queued with item 196.
- Version `2026-12-16`.

## §108 Every title on one line, and every picture one size (Brad, 18 Dec 2026: "In the spend plans, let's make sure that the record titles can be viewed on one line each without wrapping"; then "Options A, but let's find a way to make all the charts the same size. I can't have them varying so let's find a way to maximize the line but have it fit in a slide deck. Possibly shrink the font a little for extra long titles"; then "For now let's do ..."; then "Go on 208")
- **The screen** (PMO Spend Plan, O&M, Full Fund, Initial Spares, OPN): on a window wider than a phone every record title
  (the tree's second level) is one line, held to 30em, about 68 characters (Brad, 19 Dec 2026, of the first build: *"On the
  dashboard, the line is too long. Reduce by 25%"*; asked what a longer title does, *"End in …"*): a title that fits is
  whole; a longer one ends in "…" inside its own span (`span.rtitle`), so the control around it is never cut, and says the
  whole title on hover (`ui_layout` sets it only where the title is cut). The whole title is in Find, the workbook and the
  pictures, which keep their 85 characters. The made-up pull's 90-character title takes 28% less room than it did whole.
  Every tree on a page is one width, the widest as the browser lays it out,
  the room a narrower one gains given to its first column so the figures stand in the same places (`ui_layout`). A tree wider than its box
  scrolls sideways inside it, and its first column and that column's heading stay put while the months move under them;
  the page itself never scrolls sideways. On a phone the first column stays narrow and wraps, as before (§38).
- **The pictures** (Copy picture and Save picture, on PMO Spend Plan and Slide Blocks, and the zip): one grid for every
  picture (`PIC_G`, `pic_grid`): the title column 542 units, about 85 characters at full size, every figure column 78, so
  every picture has the same scale, text size and column places, and the table starts at the top of its region on every
  slide, never centred on its own height. Each requirement title is one line: a title too long is drawn a half pixel
  smaller at a time, never under four fifths of its size (12 px from 14.5, about 103 characters); past that it ends in "…"
  (`pic_oneLine`). The whole title stays on the screen and in the workbook. The band's labels (Obligation % and the rest)
  wrap as before and are never cut. A figure wider than its column, which no amount under $100 billion is, widens that
  column rather than run over its neighbour. The title bar's words shrink the same way. A PMO with more titles than the
  slide's height holds still gets a taller picture at the same text size, as before.
- **Departs from the proposal:** the proposal said every level of the tree would be one line. Only the record titles
  are: on one line, a long office name (the first level, at its larger size) and the plan events (often as long as a
  title) took every tree opened to CCaR past its box at 1366 px with no long title at all, against UX-1 (trees opened to
  CCaR fit beside the menu at 1366 px, scrollbar included). They wrap as before; a long record title still makes its tree
  scroll sideways, as he chose. The proposal also said an extra-long title on the screen would be a size smaller. It is not:
  the screen scrolls sideways instead, so every title on a page reads at one size, and a title's button keeps the one size
  the design rule (§82) gives it. The proposal's title column of 470 units is 542: Brad, 19 Dec 2026, asked
  of the longest title in a real pull, *"Just add 10 characters to what we already have"*; the first build held about 75
  characters at full size (480 units), so the column holds about 85, at 6.2 units a character in the picture's own font,
  and about 103 at the smallest. Every picture's text is a little smaller for it (15.3 px from 15.9).
- No figure moves. The workbook and the Spend Plan PDFs are not changed.
- Held by `test/one-line.test.mjs` (Chromium, the made-up plan with two titles made about 90 and 155 characters long):
  every picture's grid, scale and top; each title one line, at full size where it fits, never under four fifths, cut
  with "…" only past that and inside its column; the band's labels whole; the screen's record titles one line and held to 30em, a longer one cut with "…" and whole on hover, its trees one
  width, the first column pinned when scrolled, no sideways page; the phone as before. Each check was shown to fail on a
  page with its rule taken out (nine planted mistakes). `pictures.test.mjs`'s comparison with the code before the report
  gives that old code the same grid (`fy108Source`), so it still holds every other pixel to it. The three tests that hold the views' markup to
  an older build (obbba, obbba-om, screens-bae) give that old code the record title's span the same way (`fy108Tree`).
- Version `2026-12-19`.

## §109 A long heading wraps on a phone, the Data uploaded note is a second line on every screen, and every view fits 320 px (Brad, 19 Dec 2026: "Go on 206, 183 and 182, wrap the heading")
Three layout items found while photographing earlier work (items 206, 183 and 182). No figure, file or export changes.
- **CR Cash Needs' first heading wraps on a phone** (item 206). At every phone width the Summary's *Appropriation and service*
  was one line, held so by the rule that keeps every table's headings on one line, and ran 16 px past its 137 px column, under
  *Dec 2026*. On a phone it now takes two lines inside its column, as the total row's label already did; his choice
  between that and renaming it *Appropriation / service* was "wrap the heading". The By PMO table's *PMO* already fit.
- **The note about the oldest pull is the mark's second line at every width** (item 183). Where the pulls on screen came in on
  different days the mark reads *Data uploaded 8 Dec 2026 · yesterday (oldest pull 2 Oct 2026, 68 days ago)*. Item 181 (§87)
  put the note on a second line on a phone only. On a wide screen one line was 422 px wide (456 at the widest wording) and the
  top bar took two rows (84 px tall): Manage data dropped to the second row at 1440 px, Help and Manage data at 1366 px.
  On two lines the mark is 225 px wide (244 at the widest) and the bar one row, 60 px tall, at 1440 and 1366 px, in the
  keeper's page and in a view-only copy (47 px with the short line, which is unchanged). Corners 10 px on two lines, as on a
  phone.
- **Every view fits a 320 px screen** (item 182). On his go APEX is held to 320 px, the narrowest phone in use, where 360 px was
  the narrowest measured. Measured on 19 Dec 2026, two views could be dragged sideways at 320 px: **SFWG** by 11 px (its tabs,
  *Unfunded · Rack & Stack* ending at 331 px) and the **Monthly Outlook** by 12 px (its expiring-money table, *Not planned*
  ending at 332 px). On a phone the SFWG tabs now wrap onto a second row where they do not fit, and that table's headings wrap;
  a figure never does. From 344 px up neither wraps.
  **Departs from the item as logged:** the item named the **Overview**'s year buttons (25 px past at 320 px on 9 Dec). They
  now fit without a change, since item 193 (§96) shortened *FY2025* to *FY25*: measured on a plan of four fiscal years, the
  Overview is inside 320 px. The Monthly Outlook was added after the item was logged, so the item did not name it.
- **Checks:** `phone.test.mjs` measures every view at 320 px as at 390 and 360 (the menu, the page's width, every control's
  height, every picker), and on CR Cash Needs at each width that every heading's words end inside their own column.
  `upload-line.test.mjs` now holds the two lines on a wide screen too (641, 1024, 1366 and 1440 px, in both wordings, the
  keeper's page and a copy), and at 1440 and 1366 px that the top bar is one row. Each check was shown to fail on a page with
  its rule taken out (four planted mistakes: the note back to one line on a wide screen fails 48 checks, the bar's among them
  at both widths; each of the other three fails its own check).
- Version `2026-12-19.2`.

## §110 Sustainment Pulse: the month's message, the SFWG and SFCB dates, and the points of contact (Brad, 19 Dec 2026: "If I were to add a banner or section for needs from the PMOs or some kind of Sustainment Messaging that I wanted to push out each month, how would I do that?"; 20 Dec 2026: "I like a Sustainment Message section but I need a cooler name like Sustainment Highlights or something. In here I can have my monthly message, POCs by PMO and appropriation, and have a timeline for SFWGs and SFCBs."; then "Go with Pop and Sustainment Pulse"; then "Go on 211")
A new page, **Sustainment Pulse**, first under Briefing, in the keeper's page and in a view-only copy (item 211). No figure,
export or existing view changes; the page still opens on the Overview (§99).
- **In the menu it is *Pulse*** (Brad, 20 Dec 2026, choosing *"Pulse"* when asked): at 1366 px, where the menu shows a
  scrollbar, *Sustainment Pulse* needs about 100 px and the menu's entry has 91; the menu stays 128 px so the CCaR trees keep
  their full width (review UX-1), and §82 lets no name wrap or shrink. The page's heading, Help and this section say
  *Sustainment Pulse*.
- **The heading:** *Sustainment Pulse · December 2026* (the month of the message shown, else this month), and the next meeting
  in a box: *Next: SFWG, 14 Jan*, *in 27 days · then SFCB, 21 Jan* (the next of the other kind, else the one after).
- **The message:** one a month, a headline (up to 150 characters) and its text (up to 4,000); a blank line starts a paragraph.
  The newest month's is shown; the months before it are listed under it and each opens on a press (*Back to the newest*
  returns). The keeper writes it with *Write a message* (this month) or *Edit this message*; its month can be changed, but not
  onto a month that has one. Both boxes empty takes the month's message off; text with no headline is refused.
- **SFWG and SFCB dates:** each a day, a kind and an optional line of what it covers (up to 150). In date order on a line, SFWG
  a teal ring, SFCB a magenta diamond (a legend says which); a dashed line marks today between the meetings held and those to
  come; the next is lit and counted (*today*, *tomorrow*, *in n days*); those held are greyed. A screen reader hears each
  one's day and *past* or the days to it. The same kind twice on one day is refused by name.
- **Points of contact:** a row for the Budget office, then one for each PMO (the program's PMOs, any other the plan has, any
  other given a contact), a column for each appropriation: a name, a role and an email (a mail link), each person's
  initials in a badge. Typed by hand, never read from the CCaR pull, so a pull never changes them. A row's *Edit* changes its
  four appropriations at once, each checked before any is written. On a phone (640 px and narrower) the table is a list under
  each PMO. **Departs from the build as first drawn:** a PMO and an Appropriation picker over the table were taken out before
  it shipped. The page has no filter bar (its Services and Lanes switches would change nothing here), and §78 holds that
  whatever narrows a screen carries a chip in that bar and is put back by Clear all; every PMO and appropriation is shown.
- **Saved and carried:** in the plan file as `st.pulse` (`msg` by month, `meet`, `poc`), checked at the door (`st_check`
  refuses a file whose Pulse is out of shape, naming *Sustainment Pulse*). A view-only copy carries it whole and only shows it:
  every setter refuses there and no button that writes is drawn. *Import from last version* takes the months, meetings (by day
  and kind) and contacts (by PMO and appropriation) this page lacks and never writes over what it has; its message names
  *Sustainment Pulse* and how many of each it took.
- **The Pop colours are this page's alone.** §82 holds that adding a token colour is a change to the rule and needs Brad's
  word: his choice of the Pop mock-up (*"Go with Pop"*) is that word, for this page only. The colours are scoped to `.pl` and
  are on things that are not controls: the heading band (blue to purple), each card's top edge (message purple, dates teal,
  contacts orange), the meeting marks, the appropriations' headings (O&M blue, Full Fund green, Initial Spares burnt orange, OPN
  purple) and the initials badges. Every button, field and picker on the page is §82's own. White words only on colours that
  clear 4.5:1.
- **His open questions, as logged, answered by default** (he has not said otherwise): no pointer to it on the Overview; not
  printed; a contact is a name, a role and an email (no phone).
- **Help** has a section, *Sustainment Pulse*, in the keeper's page and in a copy.
- **A text box's floor:** §82 had set every text box's least height to 0, and no view drew one where the design check
  looked until this page's message box. It now has the field's 30 px floor, as every field; its height is still its rows, so
  SFWG mode's note box looks as it did.
- **Checks:** `pulse.test.mjs` (72 checks): the setters, each refusal and that it changes nothing, the door, a saved file and a
  copy carrying it, the copy refusing every setter, Import from last version taking only what is lacking; the page drawn and
  written through its own forms (message, meetings, contacts, the phone list), and a copy drawing no button that
  writes. Seven planted mistakes each fail it (the same-day refusal, *past* on the day itself, the door's kinds, the import
  writing over, the copy's buttons, the message's text unescaped, the four contacts checked before writing). The design check
  measures the page filled in and each of its three forms at 1440, 1366, 1024 and 390 px, and the copy's filled page;
  `phone.test.mjs` measures it at 320 px with every other view.
- Version `2026-12-20`.

## §111 The fiscal-year clock, Coming up, Every date, and dates of any kind (Brad, 20 Dec 2026: "What options do I have for showing the calendar? Give me some options for top notch displays"; then "I like the fiscal year clock"; then "I want to be able to add more than just SFWG and SFCB dates. I want the coming up, but need the list to be visible if someone wants it. Build on top")

Item 212. Built on top of §110, in the same pull request, before §110 merged (his "Build on top").

- **Dates of any kind.** A date is an SFWG, an SFCB or **Other**. An Other date carries a name of its own (`n`, up to 40
  characters, spaces at its ends taken off): a deadline, a review, a data call. The form's *Kind* picker offers the three,
  and its *Name* box shows when Other is chosen. An Other date with no name, or one over 40 characters, is refused by
  name and nothing changes. The same kind on one day twice is refused as before; two Other dates on one day are refused only
  under one name (case aside). A name is kept on an Other date alone: an Other date changed to an SFWG or SFCB loses it. The
  door (`st_check`) refuses an Other date with no name or too long a name, and an SFWG or SFCB that carries one. *Import from
  last version* tells dates apart the same way (day, kind and, for an Other date, its name), and says *dates* where it said
  *meetings*. The buttons say *Add a date*, *Add the date*, *Save the date*.
- **The fiscal-year clock** (mock-up D of the five he was shown). The dates card shows the fiscal year that holds today as a
  dial: 1 October at the top, clockwise to 30 September, the twelve months marked. The part of the year gone is coloured in
  Pop's blue to purple and an orange hand points to today. The middle gives the share of the year gone (`year.pct`: days
  from 1 October to today over the year's days, 365 or 366), *of FY27 gone* and *Today · 20 Dec*. Each date of the year sits
  on its own day (`pos`: days since 1 October). SFWGs are teal rings on the year's band, SFCBs magenta diamonds just inside it,
  and Other dates blue squares just outside it. On three rings, two dates a week apart never cover each other (the mock-up's
  14 Jan ring covered part of 21 Jan's diamond). Dates held are faded and the next one sits on a yellow ring. A date outside
  the year is not drawn. Pointing at a mark shows its name, day and what it covers. The dial is an SVG with a `viewBox`, drawn
  to its card's width (at most 380 px; 340 px under 900 px), sharp on a 2× screen. It is a picture (`role="img"`) whose
  label says the year, the share gone, today and the next date; Coming up says every date in words.
- **Coming up**, beside the dial (under it at 900 px and narrower): the last date held this fiscal year, then the next eight,
  each with its day, its mark, its name (SFWG, SFCB or the Other date's own), what it covers, and *held* or the days to it.
  The next one is lit, and the keeper's *Edit* is on each row. More than eight ahead are counted (*And 3 more later in FY27:
  Every date lists them*).
- **Every date** is a button under the clock, with the count of dates (*Every date (17)*). It is not pressed when the page
  opens. Pressed (`aria-pressed`), it opens the whole list as §110 drew it, every year, with the dashed line at today and
  each date's year beside its month. Pressed again, it closes. Whether it is open is not saved. A view-only copy has it too.
- **The page's order** is the heading, then the message across the page's width (its lines held to a reading length),
  then the dates card, then the contacts. §110 set the message and the dates side by side; the clock and Coming up need the
  width. This **departs from §110 as built**, and the reason is the room the dial and the list need beside each other.
- **Colours:** Other dates take Pop's blue, which is already on this page (§110's word for Pop). No colour is added to §82.
- **Not built:** the SFCB read-ahead shading (his question (b) of item 212) was not answered. It is not drawn.
- **Help:** Sustainment Pulse's section says the kinds, the clock, Coming up and Every date.
- **Checks:** `pulse.test.mjs` (103 checks, 31 new). The store: an Other date's name refused when missing or too long, two
  names on one day, the same name twice refused (case aside), a name dropped when the kind changes. The door refuses an Other
  date with no name or too long a name, and an SFWG with one. Import takes an Other date. The year of 20 Dec 2026 (FY2027,
  365 days, 80 gone, 22%), 1 October and 30 September, a 366-day year, and each date's place worked out in the test from its
  own day, with no place for a date outside the year. The page: the form's Name box, an unnamed Other date refused there. The
  clock is labelled and has twelve months from October. Each mark is at the angle its day gives and on its kind's ring, both
  worked out in the test. The hand is at today, the next date on the yellow ring, held dates faded, another year's not drawn.
  Coming up lists in order with *held* and the days, at most eight, and counts the rest. Every date is shut, then opened,
  then counted. Thirteen planted mistakes each fail it: an unnamed Other date let through, the door letting an SFWG carry a
  name, one name twice in two cases, the year a day late, a next year's date on the dial, an SFCB on the SFWG's ring, the dial
  run backwards, the hand a day behind, Every date open from the start, Coming up without the last date held, Coming up
  listing every date ahead, the Name box never shown, and an Other date named Other. The design check measures the page
  with two Other dates (one with a 40-character name), the date form with Other chosen, and Every date open, at 1440, 1366,
  1024 and 390 px; `phone.test.mjs` measures it at 320 px.
- Version `2026-12-20.2`.

## §112 The publish figures are worked out once, and a table is laid out in one pass (Brad, 20 Dec 2026: "Let's do all except number three", item 196 among them)

- **What was slow:** Publish, SFWG mode, the outlook's unfunded list and the slide pictures each asked `SP.publishData` for
  the same figures, and each asking walked every line again. The tables' fit (one line a title, §108) was measured row by
  row, each class written between two measurements, so the browser laid the page out again for every row.
- **What changed:** `SP.publishData` keeps its last four answers for each plan model, keyed by everything it reads (the
  unfunded list, the publishing choices, the years and the settings). The same question gives the kept answer; any input
  that differs, or a new model (a new pull or any change to the plan makes one), works it out afresh. The tables measure
  every row first, then write every class. The workbook reader skips its seven decoding passes for a cell with no `&`.
- **Nothing a person sees changes:** every figure is the one a fresh model gives. `publish-memo.test.mjs` (35 checks) holds
  that, for each of the inputs on its own, and the cap of four; seven planted mistakes each fail it (an input left out of
  the key four times, one memory for every model, no cap, the decoding skipped wrongly).
- **Not measured again:** the speed itself was not timed after the change on a full plan; what is held is that the answers
  are the same.

## §113 The points of contact as the keeper lays them out (Brad, 20 Dec 2026: "I need to be able to update the points of contact section in Pulse. I need to be able to change PMO names and add/delete them. In some cases I need to be able to input two names"; then, of a one-page list of who supports whom, "Match the slide" and "I'll type them in")

- **His answers:** the Budget office is *a row like the others*; each of two names has *its own role and email*; *two* at most
  in a cell; *with this build*. No name from the slide he showed is in any file: he types them in.
- **The table:** its rows and its columns are his. A row has a name (up to 120 characters) and is renamed, added, moved up or
  down and taken off. Up to six columns, each named (up to 40 characters), renamed, added, moved and taken off in one form,
  **Columns…**. Renaming keeps a column's contacts; emptying its box takes it off with them, and the page asks first, counting
  them. A column's colour is its place: the first four keep the appropriations' colours, then teal and magenta (Pop's own).
- **A cell** holds a primary and an alternate (marked *Alt*, under the primary), each a name, a role and an email (any one of
  the three makes a contact, as in §110), or is marked **N/A**. An alternate needs a primary. The row's form shows each column
  with its N/A box; ticking it hides that column's boxes.
- **Under the table:** the lines for **All PMOs** (a label, up to 60 characters, a primary and an alternate; up to twelve),
  the office's **Other roles** (a role and who holds it, up to twenty-four, in his order; *VACANT* is written like a name and
  shown in magenta), and **one line** of his own (up to 150 characters, for example when the list takes effect). Each is
  added, changed, moved and taken off by hand; taking one off asks first.
- **A plan from before:** its contacts (§110's shape, `{bo, pmo}`) are shown in this shape without being written: the four
  appropriations as columns, the Budget office first, then every PMO that page listed, by name, every contact in place as a
  primary. The first change writes the whole table, and from then on the rows are his list, not the program's: a PMO added to
  the program later is not added to it. This **departs from §110**, whose rows followed the program's PMOs and the plan's
  records, and the reason is his word: the rows are his to rename and take off.
- **Saved and carried:** `st.pulse.poc` is `{v: 2, cols, rows, all, roles, note}`; the door takes either shape and refuses a
  table with no column or more than six, two rows or columns of one id, a nameless row, a cell both N/A and named or with no
  one in it, a role with no one holding it, and any other version. A view-only copy carries it and draws no button that
  changes it. **Import from last version** takes the rows, lines and roles this page lacks (by name, capitals aside), fills
  the cells this page leaves empty, matches columns by name and adds one this page lacks while it has fewer than six (a column
  with no contact in it is not added), counts the contacts it had to leave behind, and takes the line only when this page has
  none. It never writes over what this page holds.
- **How it looks** (Brad, 20 Dec 2026, on the first photographs: *"Let's clean it up. Let's make it look professional"*): a
  row, a line or a role is changed by pressing its **name**, a quiet button (§82) with a pencil beside it, where there had
  been a column of Edit buttons down every row; a one-line hint above the table says so, for the keeper only. The lines for
  All PMOs and the roles are drawn as the table is: the name on the same shaded column, 200 px wide, the same rules between
  lines. The keeper's line is a note in small italic under the card (*Add a note*, *Edit the note*). An alternate's email is
  a line of its own under the name, never run into it. The engine's *(no PMO)* (requirements no office takes) is not an
  office and is never offered as a row. On a phone each row, line and role is a heading with its pencil and its contacts
  under it.
- **Help:** Sustainment Pulse's section says how the table is laid out and kept.
- **Checks:** `pulse.test.mjs` (168 checks, 65 new or changed): a §110 plan read and written on its first change; every
  setter's refusals, each changing nothing; the limits; moving; columns renamed, added and taken off; the import, both ways;
  the copy; and the page's forms, questions, Alt, N/A, roles, VACANT and the line. Twenty-six planted mistakes each fail it; three more for how it looks (the name is the button, no *(no PMO)* row, the alternate's email on its own line) fail it or the design check.
  The design check measures the filled table (a fifth column, two names, N/A, a line for all PMOs, two roles, the line) and
  each new form at 1440, 1366, 1024 and 390 px.
- Version `2026-12-20.3`.

## §114 Plan vs Actual is under Tools (Brad, 21 Dec 2026: "Let's move Plan vs Actual to tools")

- **Where:** the last item of **Tools**, after SRRB: Unfunded, CR Cash Needs, SRRB, Plan vs Actual. **Spend Plans** ends at OPN
  again. This replaces §86's place (the last item of Spend Plans, after OPN), on his word; the view itself, its figures, its
  pickers, its workbook sheet and its slide pictures do not change. A view-only copy's menu is the keeper's, so it moves there
  too.
- **The three sentences that say where it is** name Tools now: the message when a start of the year is set (*Plan vs Actual
  (Tools)*), the note above the start-of-year rows, and the first line of Help's section on it (*Plan vs Actual, under Tools,
  is Performance to Plan*). `ptp-review.test.mjs` reads the group off the menu as drawn and holds all three to it.
- **Checks:** the menu's order in `ptp-review`, `srrb`, `find`, `overview` and `view-only` (the copy's menu); the message's
  place in `ptp-buttons`; four planted
  mistakes (the item left under Spend Plans, missing from Tools, the message and Help still naming Spend Plans) each fail one.
- Version `2026-12-21`, with §115.

## §115 Key leadership and roles drawn as a row of boxes (Brad, 21 Dec 2026, with a photograph of his one-page list: "On the POC section, I also need to be able to add those boxes at the bottom of this photo for key leadership positions and roles")

- **What was there:** §113 already keeps the roles (*Add a role*: a position and who holds it, VACANT when no one does; up to
  twenty-four, in his order). They were drawn as a two-column list headed *Other roles*.
- **Now:** under the lines for All PMOs, headed **Key leadership and roles**, one box for each, in a row that wraps, as on his
  slide: the position small and muted on top, who holds it in bold under it, *VACANT* in magenta in the same place. Each box is
  at least 170 px wide, so a 1440 or 1366 px window holds six to a row and a 1024 px window four; a phone holds two to a row.
  Boxes in one row are one height.
- **Kept by the keeper as before:** the position is a quiet button with the pencil (§113), and the whole box presses through
  it, so a press anywhere on a box opens that role's form; Move up and Move down set the order; *Add a role* adds a box. The
  hint above the table reads *Press a row's name, a line or a box to change it.* A view-only copy draws the same boxes with the
  position as plain words, no pencil and nothing to press.
- **Nothing stored changes:** `poc.roles` is §113's `{id, r, n}`, so a saved plan opens with its roles as boxes, and Import
  from last version, the door and the copy are as §113 states them.
- **Help:** Sustainment Pulse's section names *Key leadership and roles* and says a box is pressed to change it.
- **Checks:** `pulse.test.mjs` (170 checks): the heading, and in each box the position (a button with its pencil) before who
  holds it; in the copy, the same boxes with the position as plain words. The design check (129 checks) fills eight made-up
  roles and measures at 1440, 1366, 1024 and 390 px: the heading, the position above the name, one height in a row, four or
  more to a row and at least two rows on a computer, two to a row on a phone, and a real pointer pressing a box at its far
  corner, away from its words, opens that role's form. Four planted mistakes (the old heading, a pencil in the copy, a list
  instead of boxes, only the words pressable) each fail one.
- Version `2026-12-21`.

## §116 Points of contact as cards by office (Brad, 21 Dec 2026, with a photograph of the contacts card: "I'm not 100% in love with this design. Give me some options"; of four drawn — cards by office, a directory, a compact grid, an organization chart — "Go with the cards by office")

- **What was there:** §113's table, one row per PMO and one coloured column per appropriation, every empty cell a dash; under
  it the lines for All PMOs, then §115's boxes. On a phone the table gave way to a list under each row. With a few people
  named, most of the table was dashes and the people named were hard to find.
- **Now:** **Key leadership and roles** first, as §115's row of boxes. Under them a card for each row, in the keeper's order,
  in a grid that wraps (each card at least 240 px: four to a row at 1440 and 1366 px, two or three at 1024, one on a phone);
  cards in one row are one height. A card names its office and lists only the columns that hold someone or are marked N/A, in
  the columns' order, each under a small tag in its column's colour (the colour is still the column's place, §113): the
  primary with their initials, role and email, the alternate under them marked Alt, or N/A. An office with no one named is a
  quieter card, dashed and pale, saying *No one named yet*. The lines for All PMOs are the last card, each line's subject a
  grey tag over its primary and alternate. The keeper's note is under the cards. The table and the phone's list are gone: one
  drawing serves every width.
- **Kept by the keeper as before:** a card's name is the quiet button with its pencil and opens that row's form; on an empty
  card *Add a contact* opens the same form; a line's subject opens the line; a box opens its role (§115). Add a row, Columns…,
  Add a line for all PMOs, Add a role and the note stay at the foot. The hint reads *Press a card's name, a line or a box to
  change it.* A view-only copy draws the same cards and boxes with names as plain words and nothing to press; an empty card
  there says only *No one named yet*.
- **Nothing stored changes:** `poc` is §113's, so a saved plan opens with every person in their card, and Import from last
  version, the door and the copy are as §113 states them.
- **Help:** Sustainment Pulse's points of contact describe the roles first, then a card for each office, Add a contact, the
  coloured tags, and All PMOs as the last card.
- **Checks:** `pulse.test.mjs` (174 checks): a card for each row in order with its name editing its row; on an empty plan
  every card the quiet one with Add a contact opening its own row; a saved card listing only the columns that hold someone or
  N/A, in order, each tag in its column's place; the other cards still quiet; a renamed column's tag; All PMOs the last card;
  the roles, then the cards, then the note; the copy's cards with nothing to press. The design check (137 checks) at 1440,
  1366, 1024 and 390 px: a card for each office, one height in a row, none cut off, four to a row at 1440 and 1366, two or
  three at 1024, one on a phone, All PMOs last, and Add a contact pressed with a real pointer opening that office's row. Nine
  planted mistakes each fail one (recovery/v227/apex-planted-217.jsonl).
- Version `2026-12-21.2`.

## §117 Pulse tidied, and printed as a one-page bulletin (Brad, 21 Dec 2026: "Give me some layout options for printing Pulse. Let's clean up the code as a result of the updates to pulse"; of four layouts drawn — a one-page bulletin, a two-page newsletter, landscape briefing slides, an email picture — and the cleanup logged as item 218, "Go on 218 and the one-page bulletin")

- **A lost message, fixed.** The keeper opens a month's message, changes its Month to a month that already has a message,
  empties both boxes and saves. The month it came from is taken off and the other month's message is kept whole. Before, both
  were deleted and the save reported success.
- **A silent import, fixed.** Import from last version says how many contacts it left behind in columns this page has no room
  for, even when it takes nothing else. Before, if nothing else came across, it said nothing about them.
- **Words.** The keeper's refusals say *the points of contact* (for example *the points of contact hold at most 100 rows*),
  not *the table*, which §116 took away. The stored shape is §113's, unchanged.
- **One rule each.**
  - How many contacts a cell holds is one store function, `SP.pulseCellN`. It is read by the question before a row or a
    column is taken off, and by the import's count.
  - The form boxes' limits are the store's, `SP.PULSE_MAX`.
  - The page reads the store once per draw: `SP.pulseView` gives every month's message (`msgs`) and the points of contact.
  - The forms share one row of buttons, and every Edit and Add press goes through one handler.
  - Dead code went: a parameter nobody passed, a focus key nothing drew, two fields nobody read, an always-true guard, two
    tests that could not fail, and three repeated style rules.
  - `SP.pulseSetPoc` and `SP.pulseSetPocs` stay, only for the tests to set up contacts, and their comment says so.
- **Print.** A **Print** button in Pulse's band, for the keeper and in a view-only copy, opens the browser's print window.
  - **The sheet.** Pulse prints on one upright Letter sheet; every other page still prints landscape (§33.4). The CUI marking
    is once at its top and once at its foot (§92).
  - **The heading.** *F-35 Sustainment Portfolio* over *Sustainment Pulse · <month>* under an orange rule, and the day it was
    printed.
  - **Top to bottom.** The month's message, with a purple rule down its side. The clock beside Coming up, each date on one
    line. Key leadership and roles, four to a row. A card for each office, three to a row, each contact one line (name,
    role, email; the alternate after it, marked Alt). All PMOs last, then the keeper's note.
  - **Not printed:** no button, form, hint, list of past messages, *Every date lists them*, or the printed line of figures
    (Pulse holds no figure). A name that is a button on screen is printed as plain words, without its pencil.
  - **When it is long.** A very long message or contact list can run onto a second sheet. Help says so.
- **Help:** Pulse's list gains Print.
- **Checks:**
  - `pulse.test.mjs` (180 checks):
    - the move onto a month with its own message keeps that month whole, and onto an empty month writes nothing;
    - an import that takes nothing still says what it left behind, and changes no contact;
    - the refusals' new words.
  - `pulse-print.test.mjs` (19 checks, Chromium), with Pulse at its fullest (a long message, a full Coming up, eight roles,
    every office with a card, most with two or three contacts, two lines for All PMOs):
    - one upright Letter sheet;
    - CUI once at the top and once at the foot;
    - the heading and the day printed;
    - every office, contact, role, the whole message and the note on the sheet, read from the PDF;
    - no button or hint words;
    - at the sheet's width, nothing past its side, offices three to a row and roles four;
    - the Outlook still landscape;
    - Print opens the print window, in the keeper's page and in a copy, and the copy prints the same one sheet.
  - The design check (137 checks) measures the new button at every width.
  - Thirteen planted mistakes: twelve fail a check by name. One, making every page upright, changes nothing Chromium prints
    (the Overview, Find, Calendar, Settings and Outlook stayed landscape when it was planted), and is recorded as equivalent
    (recovery/v227/apex-planted-218-219.jsonl).
- Version `2026-12-21.3`.

## §118 Pulse: the primary marked Primary, and the message the card's width (Brad, 21 Dec 2026, from photos of his own Pulse: "Can we remove the bold initials in a color circle? No need for those, just mark as Primary like we did for alternates." and "My message is consolidated into a left side of the box. Seems odd. Let's fix"; then "Go on 220 and 221")

- **Primary, in words.** In each office's card and in All PMOs, the primary contact has a *Primary* tag in front of the
  name, drawn as the alternate's *Alt* tag is: the same grey, size, weight and left edge. The coloured circle of initials
  that §116 put beside the primary is gone, and so is the space it took, so the primary and the alternate start at the
  same left edge. The printed bulletin (§117) carries the same tags. Nothing stored changes.
- **The message fills its card.** The month's message ran in a column of about 82 characters at the card's left (§110's
  reading width), leaving the right of a wide card empty. It now runs the card's whole width. A phone already filled it.
  The first paragraph holds its large first letter, so a one-line first paragraph no longer pushes the next one in.
- **Checks:**
  - `pulse.test.mjs` (180): every primary is marked Primary in front of the name, the alternate Alt, there is no circle,
    and All PMOs' line reads *Primary … Alt …*.
  - `pulse-print.test.mjs` (29, Chromium):
    - at 1440 and 1366 px the message is as wide as its card;
    - the two tags are drawn alike from the same left edge, and there is no circle;
    - a one-line first paragraph keeps its large letter, and the second starts at the left;
    - the primaries are marked Primary on paper, which is still one upright sheet.
  - Seven planted mistakes, each caught by name (recovery/v227/apex-planted-220-221.jsonl).
- Version `2026-12-21.4`.

## §119 Pulse on page 1 of every spend plan PDF (Brad, 21 Dec 2026: "Let's also add the pulse to the first page of each of the spend plan PDFs and include the POCs chart as well. Only show the PMO specific ones on the PMO specific spend plans except add the roles for the ones I added individually. Show me a mock-up of the first page. Keep the original contents of the first page as well. I need all this to fit on the first page"; of three layouts drawn for him, "Go with option C"; on an appropriation's PDF, "That appropriation's")

- **Everything page 1 had stays**, in its order: the header, the execution status tables and the notes.
- **A strip under the header.** The newest month's message on the left: its heading and its text, cut at a whole line
  after three lines when it is longer, then *The whole message is on Pulse in APEX.* **Coming up** on the right: the next
  five dates not past, one line each (the day, the name, what it covers, and the days to it).
- **Who supports you, at the foot of page 1.**
  - *Key leadership and roles*: every role, eight boxes to a row and at most two rows. VACANT is printed in red. Past
    sixteen roles, the last box says how many more are on Pulse. The roles are on every PDF.
  - The points of contact that are the document's own:
    - An appropriation's PDF lists every office (one not applicable there is left off) with that appropriation's
      primary and alternate, three columns, one line each, then the All PMOs lines named for that appropriation.
    - A PMO's PDF lists that office alone, each appropriation under its coloured tag, with the primary (name, role, email)
      and the alternate.
    - The primary is marked *Primary* and the alternate *Alt* (§118).
    - A role or email too long for its place is left off whole. An office name too long keeps its short name in brackets
      ("Business Oper... (BOP)").
- **It fits on page 1.** While Pulse is on the page, the tables stop above the foot. The rows and notes tighten in steps
  (rows from 11 points to 8.5, notes from 7-point type to 6) only as far as they must to fit.
- **With nothing in Pulse, page 1 is as it was.** The tagged PDF reads the strip after the header and the foot after the
  notes. Nothing stored changes, and no figure moves.
- **Checks: `pulse-pdf.test.mjs`** (102, Chromium, reads every PDF's page 1 with pdftotext):
  - Pulse empty: nothing from it is printed, and the layout is as before.
  - Pulse full:
    - every word page 1 had is still there, with as many pages;
    - the message, the five dates and every role are present, and no past date;
    - each PDF has its own contacts and no other's;
    - every office is named;
    - All PMOs appears only on the appropriation it names;
    - nothing runs off the page or into the CUI line, and no two lines overlap;
    - the rows tighten no further than needed.
  - Fuller (17 roles, every office named): still one page 1.
  - Twelve planted mistakes, each caught by name (recovery/v227/apex-planted-222.jsonl).
- Version `2026-12-21.5`.

## §120 The last three cleanups (Brad, 22 Dec 2026, of the list of what to consider next: "Let's tackle those next issues")

Nothing on screen, on paper or in a file changes. These are the cleanups left open from items 197 and 207.

- **The two pulls are compared once per change** (item 207.3). Changes used to compare every line of both pulls again on
  each redraw (about 20 ms at 4,900 lines), while Charts kept its answer. Both now read one kept answer (`ui_diff`).
  - It is kept while the same pull compared with, the same pull on screen and the same settings stand. It is dropped with
    the model, at any change of the plan.
  - An error is kept with it. Changes says the error; Charts shows nothing moved, as before.
- **One rule, written once** (item 197.7).
  - A month in words is one reader, `SP.ymWords(ym, sep)`: "Dec 2026" on screen and "Dec-2026" in the published files
    (formerly `pb_monthWords`).
  - A month as a count of months (`eng_ymN`, `eng_ymOf`) was copied into the charts, the outlook and the annual outlook; it
    is written once. A service's place in a row of figures (`pb_svcAt`) was copied into the SRRB view and CR cash needs; it
    is written once.
- **Style settings that never applied** (item 197.6). The §65 type layer is laid over the earlier styles, so 58 earlier
  settings were always overwritten by a later rule for the same selector: sizes, weights, padding, letter spacing, three
  whole rules, and copies of the §82 controls' own settings. They are taken out (about 1,000 characters).
  - A setting that still applies to another selector in its list stays.
- **How it is known nothing moved.** `DESIGN_STYLES=<file> node apex/test/design.test.mjs` records a fingerprint for every
  element in each of the 215 states it measures, at 1440, 1366, 1024 and 390 px and in a view-only copy. The fingerprint
  covers every computed property, the `::before`, `::after` and `::first-letter` parts, its place and size on the page, and
  its own words. Custom properties (`--topH`, `--theadH`, Rack & Stack's `--rs…`) are left out. They are the page's
  measures of itself, set as it draws, so they change with a run's timing; the properties that read them are compared.
  - The build before and the build after give the same style and place for all 220,938 elements. The only words that
    differ are the page's own script, and the import's date and time, which come from the run's clock.
- Tests:
  - `diff-once.test.mjs` (new): the comparison is made once, however often Changes and Charts are drawn. It is made again
    after an import, a hold, a settings change and a switch of what it compares with (the start of the year and back). A
    failure is said, and it is not retried on every draw.
- Version `2026-12-22`.

## §121 Money on a service APEX does not know is tested (Brad, 22 Dec 2026, of the gap found in item 223: "Go on test")

Nothing on screen, on paper or in a file changes. A pull row whose Budget names no service is read as *Service not
identified*. The SRRB list and CR Cash Needs put its money in their last place, *No service*, after the six services, and
never under one of them (`pb_svcAt`). No test pull held such a row before, so nothing checked it.

- Tests: `unknown-svc.test.mjs` (new, 7). A made-up O&M pull with a USAF row, an ANG row and a row whose Budget names no
  service, all marked SRRB Yes.
  - SRRB shows the six services, then No service, and the unknown money is under No service alone.
  - CR Cash Needs lists USAF, ANG, then No service last, each with its own requirement, and the appropriation's total counts
    the unknown money once.
  - Three planted mistakes, each caught: the unknown money under the first service, under the last service, and the No
    service column left off (recovery/v227/apex-planted-224.jsonl).
- Version `2026-12-22.2`.

## §122 "Who supports you" on page 1 of the spend plan PDFs, cleaned up (Brad, 22 Dec 2026, from a photo of page 1 of his own spend plan PDF: "Let's clean this section of the spend plan PDFs up. A lot going on and not blocked in a good reading format"; of three layouts drawn for him, "Go with option C")

Only the block at the foot of page 1 (§119) changes. What it holds is unchanged, and so is the rest of every PDF. Each
page-1 word still stays on page 1, and the tables still shrink only as far as they must.

- **A navy bar** reads WHO SUPPORTS YOU · and the month. *Key leadership and roles* is at its right end, over the boxes it
  names: a line of its own left too little room on the fullest page 1.
- **The roles.** Each role gets a box, with the role on the left and the name on the right of one line.
  - A row holds as many boxes (eight down to four) as print every role and name whole. The rows are kept even: eight roles
    are four and four. There are at most three rows; past that, the last box says how many more are on Pulse.
  - A name is never cut for its role: a role cut short is the last resort, at four to a row.
- **A PMO's PDF** has one card a column, side by side. Each card has the column's colour and name on its head.
  - Inside, Primary sits above Alternate, each a tag and the name, with the role and email under it (each printed whole or
    left off).
  - Both names start where the wider tag ends. "Alternate" is written out; "Alt" is gone.
- **An appropriation's PDF** has one card in that appropriation's colour, with its title on the head.
  - Inside, the offices are in three columns, each a ruled table headed PMO | Primary | Alternate, at most four rows to a
    column (the last line then says how many more).
  - A card an office was drawn first. It took about 35 points more than page 1 has on the fullest appropriation, so it was
    not kept.
- Tests: `pulse-pdf.test.mjs` (103).
  - The appropriation's columns are each headed PMO, Primary and Alternate.
  - A PMO's cards mark each contact Primary or Alternate, with role and email.
  - On the fuller O&M (nineteen roles, eleven of them long), the roles three rows hold are whole and in order, and the last
    box says how many more. A long role is printed whole with its name beside it.
  - Four planted mistakes, each caught (recovery/v227/apex-planted-225.jsonl): eight boxes to a row whatever the names, the
    Alternate heading left off, the old Alt tag, and no "how many more" box.
- Version `2026-12-22.3`.

## §123 Spotlight: the charts pop, on screen, on the slides and in the PDFs (Brad, 23 Dec 2026: "If I wanted some of the chart and image colors to pop more, what could that look like?"; of four sets drawn for him, "Go with Spotlight, on the slides and PDFs too"; of how it carries to the slides and PDFs, "Go on 226")

The charts were a muted steel blue on a grey-blue card. The plan bars were nearly the card's own colour, and the goal was
a thin black dash. Spotlight adds five colours to the rule (on Brad's word, as this file's design rule asks): royal blue
`#1D4ED8` for what happened, `#3B82F6` for its lighter top, `#c7d6f7` for the plan, magenta `#DB2777` for the goal, and pale
amber `#fff4d6` for the month the data runs through.

- **Checked before it was chosen.** Royal blue against magenta stays apart for every kind of colour blindness checked
  (worst ΔE 16.3), and each is at least 3:1 on white.
  - The status colours stay `#00B050`, `#FFD700` and `#C00000`: a brighter green and red fail that check (ΔE 5.7).
  - Nothing is told by colour alone. The goal line is named "Goal", the lit month prints its figure, and the late part of an
    awards bar keeps its hatching.
- **On screen** (the Summary's charts, Awards by month, the burn-ups, the PMO scoreboard's bars, what moved, the plan-event
  chart's next-year part):
  - bars are royal blue, shaded lighter at the top (one shading, drawn once in the page);
  - the plan is the light tint with a dashed royal-blue edge;
  - the goal line is solid magenta and says "Goal" at its end;
  - the charts sit on white cards;
  - the month the data runs through is lit in pale amber, with its figure printed over its bar or point (on Awards by
    month, its total is printed larger).
  - The Summary's chart and the burn-up are 6 points taller at the top, to leave room for those words.
  - The printed Summary keeps these colours; it no longer swaps them for its own teal and black.
- **The slides.** The month the data runs through has a royal-blue heading in white over a pale-amber column, and its
  Obligation % is a fifth larger. Every other figure and colour stays as v12 draws it, so a slide still matches the
  workbook.
  - A status keeps its own colour. A blank status cell is never lit, since pale amber beside a yellow "Within 10" would
    read as a status (review S9).
  - The heading does not say "now", as the mock-up did: the lit month is the latest month with actuals, which is not
    always the month it is today.
- **The PDFs.**
  - Page 1's band fades from the emblem's blue into royal blue, then on to a lighter blue (`#4A7BE8`), with its words in
    white (5.2:1 or better where they stand). The section break page's band fades the same way.
  - The fiscal-year and PMO tables on page 1 gain a column, *Obl % bar · goal mark*: a bar, blue to the Obl % its row prints
    (full at 100%), with a magenta mark at the OSD Goal % its row prints. The TOTAL row has no goal, so no mark.
  - To make room, Approved, Authorized and Obligated are 70 points wide (were 78) and Unobligated 74 (was 82). Every word
    still fits, and page 1 still holds its tables, the notes and "Who supports you".
- **Unchanged:** the Excel workbook, the 1A9A, the Spend Plan Source, the Plan vs Actual slide, and the appropriations'
  own colours.
- **Found and fixed while testing it.** The first build wrote each Awards-by-month total with an empty `x`, so every total
  stood at the left edge. The new test reads each total's place against its bar and caught it.
- Tests:
  - `spotlight.test.mjs` (new, 14 checks), on a plan whose figures are worked by hand. It holds: the five colours; the one
    shading; the magenta goal line; white cards; October lit on the Summary chart, on Awards by month and on the burn-up,
    each with its own figure (32.79%; 4.00) in its place; "Goal" at the end of each goal line.
  - `pictures.test.mjs` (155): on every slide, an appropriation's and a PMO's, only October is lit, read back from the PNG
    too. The older-code comparison gives that code the same lit column (`fy123Source` in `harness.mjs`), so every other
    pixel still matches byte for byte.
  - `publish.test.mjs` (198): the new band, its white words, and each bar and mark read against the figures its row
    prints.
  - `overview.test.mjs`: the plot's top and bottom moved from 8 and 112 to 14 and 118.
  - `scope-review.test.mjs`: the screen's bar is now the royal-blue shading. Its printed-contrast check found that the
    shaded key had no plain colour under its shading, so it read as blank. The key now has royal blue under the shading
    (6.7:1 on white).
  - Eight planted mistakes, each caught (recovery/v227/apex-planted-226.jsonl): the Summary lighting the month after; the
    lost `x` on a total; the burn-up's "Goal" left off; a black goal line; a slide lighting the month after; a blank status
    cell lit; the PDF bar drawn to the goal; the mark drawn at Obl %.
- Version `2026-12-23`.

## §124 A rank box shows its whole number (Brad, 22 Dec 2026, from a photo of his unfunded ranking: "The unfunded ranking is partially cutoff by the arrows to move it up and down"; 23 Dec 2026: "Go on 225")

A rank box is a number field, and the browser drew its own up/down arrows inside it, over the number: in Rack & Stack's
44 px box they left about 20 px for the digits, so a two-digit rank showed "5(" and a three-digit one did not fit. Edge on
Windows draws wider arrows that stay on screen, which is what the photo showed.

- The browser's arrows are off on all three rank boxes: the Unfunded page, Rack & Stack and SFWG mode. The number has the
  whole box.
- A line still moves the same ways: type its rank, press ↑ or ↓ in the box, press ▲ ▼, or drag ⠿.
- **The design check now sees it.** The arrows are not an element, so nothing measured what they covered. Now every rank box
  on screen (the first, and the one with the longest number) is hovered, photographed and read back pixel by pixel. Inside
  its edge, apart from where its number is written and the rows its rounded corners reach, it must be its own background.
  Its number must also fit between its paddings. The check reads 18 boxes over the run.
- Tests: `design.test.mjs` (138).
  - On the code before this change, it finds the arrows in 10 states (the Unfunded page, Rack & Stack and SFWG mode).
  - Two planted mistakes, each caught (recovery/v227/apex-planted-225-rankbox.jsonl): the arrows back on, and Rack & Stack's
    box made too narrow for its number.
- Version `2026-12-23.2`.
