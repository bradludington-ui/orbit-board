// §1 UTIL — shared constants and helpers. Every module after this one adds its public functions to SP.
"use strict";
const SP = (window.SP = window.SP || {});

// ---------------------------------------------------------------------------------------------------------------
// CONSTANTS (CONTRACT §2). Frozen, arrays included: a settings editor that copied GOALS_DEFAULT shallowly and then typed
// into a curve would otherwise rewrite the default itself, and "Reset to v12's curves" would reset to the edited curve.
// A write to a frozen array throws in strict mode, which is the loud failure that bug deserves. Take a copy to edit:
// SP.goalsDefault() is a deep one.
// ---------------------------------------------------------------------------------------------------------------
function ut_freeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(ut_freeze); }
  return o;
}
SP.APS = ut_freeze([   // order everywhere a list of appropriations is printed, except PMO tabs (§8.6)
  {id:'om',  label:'O&M',            type:'om',   rawSheet:'O&M Raw Data'},
  {id:'ff',  label:'Full Fund',      type:'proc', rawSheet:'FF Raw Data'},
  {id:'sp',  label:'Initial Spares', type:'proc', rawSheet:'Spares Raw Data'},
  {id:'opn', label:'OPN',            type:'proc', rawSheet:'OPN Raw Data'} ]);
SP.SERVICES = ut_freeze(['USAF','USAF ANG','USAF AFRC','USMC B (STOVL)','USMC C (USMC CV)','USN (USN CV)']);
SP.SVC_UNKNOWN = 'Service not identified';
SP.PMO_ORDER = ut_freeze(['Air Vehicle (AV)','Business Operations (BOP)','Combat Data Systems (CDS)','Maintenance Systems (MxS)',
                'Product Support Management (PSM)','Propulsion (PP)','Training Systems (TSS)']);
SP.RAW_HEADERS = ut_freeze(['FY','Month','CCaR No','Title','Budget','C/L','SB','Plan Event','Date','Amount','Alloc','Event Description',
  'OPR','PMT PID#','Contracting POC','Material Lead','PM/TPOC','Obligation Category','PMO','Sub-PMO','Category','Navy SI Code',
  'IPT','Spares WBS','Quantity','CLINs','AF EEIC','RCN','PSR','CSR','Contract Mod','Cost Element']);   // the 32, in this order
SP.REQUIRED = ut_freeze(['FY','CCaR No','Title','Budget','Plan Event','Date','Amount','Alloc','PMO']);
SP.SPECIAL_CCARS_DEFAULT = ut_freeze(['PP 2000','JSF6654','JSF6673']);     // the third added by Brad, 16 Nov 2026
SP.MONTHS = ut_freeze(['Oct','Nov','Dec','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep']);
SP.CUI = 'CUI//REL TO US DoW';
// THE LISTS OF WHAT IS NOT YET OBLIGATED ARE HEADED "UNOBLIGATED REQUIREMENTS" (Brad, 19 Nov 2026: "Instead of saying Not
// Allocated Requirements below charts can we now call it Unobligated Requirements. Seems to be some confusion"). They hold
// every counted row not marked Actual Execution; "Not Allocated" is one CCaR status among those rows and stays the name
// of that status. The words are here, once, so the screens and the workbook cannot head the same list two ways (and so the
// tests that compare with builds from before the change can read the old words).
SP.UNOB_WORD = 'Unobligated';
SP.UNOB_HEAD = 'Unobligated Requirements';
// §39 the unfunded list is imported in Settings. A test that compares Settings with a build from before then turns this off.
SP.UFR_IN_SETTINGS = true;
// §41 a picture carries no CUI marking, and the Slide Snapshots sheet says so. A test that compares the workbook with a
// build from before then puts the old words back.
SP.PIC_CUI_WORDS = 'carry no CUI marking';
SP.PMO_LINKS = true;      // false: By PMO as before review I01 (no link to My PMO, its pick not shared), for a comparison with an older build
SP.ORDER_DRAG = true;     // false: the spend plan trees without §46's drag (no grip, no draggable rows), for a comparison with an older build
SP.IPT_PICK = true;      // false: PMO Spend Plan without §58's IPT picker, for a comparison with an older build
SP.PMO_PICTURES = true;    // false: the screens without §41's PMO picture buttons and words, for a comparison with an older build
SP.PIC_CUI = false;        // true draws the marking in a picture's two bands, as before §41: only a comparison with an older build asks for it
SP.NA_FOLD = true;        // false: an appropriation's Unobligated lists drawn open, as before review I02, for a comparison with an older build
SP.LIST_DL = true;        // false: Requirements, My PMO, Unfunded and SRRB without §50's Download this list button, for a comparison with an older build
SP.GOALS_DEFAULT = ut_freeze({   // [Prior, Oct..Sep]: 13 values each, exactly as v12 typed them
  om1: [0, .0833,.1667,.25,.3333,.4167,.5,.5833,.6667,.75,.8333,.9167,1],
  om2: [1, 1,1,1,1,1,1,1,1,1,1,1,1],                 // O&M in its second year or later (expired): fully obligated
  p1:  [0, .0667,.1333,.2,.2667,.3333,.4,.4667,.5333,.6,.6667,.7333,.8],
  p2:  [.8, .8083,.8167,.825,.8333,.8417,.85,.8583,.8667,.875,.8833,.8917,.9],
  p3:  [.9, .9083,.9167,.925,.9333,.9417,.95,.9583,.9667,.975,.9833,.9917,1],
  p4:  [1, 1,1,1,1,1,1,1,1,1,1,1,1] });              // procurement in its fourth year or later
// a deep, editable copy of the default curves
SP.goalsDefault = () => JSON.parse(JSON.stringify(SP.GOALS_DEFAULT));
// Month abbreviations by calendar month (index 0 = January), for "Nov-2025"-style labels
SP.CAL_MONTHS = ut_freeze(['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']);
// a day as words: '2026-12-04' (or a time that starts with one, '2026-12-04T13:00Z') -> '4 Dec 2026'; anything else ''.
// The one reading: it was written out six times, in the engine, Publish PDFs, the CR workbook and the screens.
// §110 'YYYY-MM' -> 'December 2026', as Sustainment Pulse names a month's message; '' for anything else
SP.MONTH_NAMES = ut_freeze(['January','February','March','April','May','June','July','August','September','October','November','December']);
SP.monthWords = function monthWords(ym) {
  const m = /^(\d{4})-(\d{2})$/.exec(typeof ym === 'string' ? ym : '');
  return m && Number(m[2]) >= 1 && Number(m[2]) <= 12 ? SP.MONTH_NAMES[Number(m[2]) - 1] + ' ' + m[1] : '';
};
SP.dayWords = function dayWords(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(typeof iso === 'string' ? iso : '');
  return m && Number(m[2]) >= 1 && Number(m[2]) <= 12 ? Number(m[3]) + ' ' + SP.CAL_MONTHS[Number(m[2]) - 1] + ' ' + m[1] : '';
};

// §15, §17 FY2025 O&M OBBBA FUNDING IS LEFT OUT (Brad, 11 Nov 2026: "Just leave FY25 OBBBA funding out. Although it's
// active technically, it's not a reporting year.", then, shown that the BAE report marks most of it in its Budget Flex 02
// column: "Yes, leave out OBBBA funding for O&M but leave it in for Spares."). A row is FY2025 O&M OBBBA funding when its
// appropriation is O&M, its FY is 2025 exactly and it is MARKED: the WORD OBBBA, in any case, in its budget name (a pull
// row's Budget, a BAE report row's Budget Name), or `mark` holds: a report row's Budget Flex 02 text holds the word, or,
// for a pull row (which has no such column), the loaded report marks its budget so (SP.baeObbbaKeys). A fixed rule, not a
// setting. THE ONE PREDICATE: every reader asks it, and no other line spells the rule, so the pull, the report, the
// workbook and the screens cannot come to disagree about which rows it takes. An OBBBA budget of any other FY is an
// ordinary row, so is one of any other appropriation (Initial Spares by Brad's answer; Full Fund and OPN by the lead's
// default, §17.1), and so is a name where OBBBA is part of a longer word ("NOBBBAX").
SP.OBBBA_FY = 2025;
const UT_OBBBA = /\bOBBBA\b/i;
// whether a text holds the word: a budget name, or a Budget Flex 02 cell (the mark §17.1 reads, and no other column)
SP.obbbaWord = function obbbaWord(text) {
  return UT_OBBBA.test(String(text ?? ''));
};
// mark: a report row's Budget Flex 02 text (a string, which marks when it holds the word), or for a pull row whether the
// loaded report marks its budget (true or false); absent, the name alone decides
function ut_obbbaMarked(name, mark) {
  return SP.obbbaWord(name) || mark === true || (typeof mark === 'string' && SP.obbbaWord(mark));
}
SP.isObbba25 = function isObbba25(name, fy, ap, mark) {
  return fy === SP.OBBBA_FY && ap === 'om' && ut_obbbaMarked(name, mark);
};
// §17.2 OBBBA money that COUNTS, said so in the Import report (model.obbbaElsewhere, information only): FY2025, marked as the
// predicate reads a mark, of an identified appropriation other than O&M. The same words as the rule, so the two lists can
// never overlap or leave a marked FY2025 row of an identified appropriation in neither.
SP.isObbbaElsewhere = function isObbbaElsewhere(name, fy, ap, mark) {
  return fy === SP.OBBBA_FY && typeof ap === 'string' && ap !== '' && ap !== 'om' && ut_obbbaMarked(name, mark);
};
// §17.1 A BAE REPORT ROW'S BUDGET FLEX 02 CELL. The column is found by its header, as §14.1 finds the four it reads (its
// normKey, a trailing unit in parentheses taken off: SP.baeHeaderKey): the first of the stored report's headers that is
// 'budget flex 02'; where two columns are headed so, the import keeps the second as "Budget Flex 02 (2)", after the first.
// null when the report has headers and none is that column; undefined when it records no headers at all (a report saved by
// hand or another version), and each row is then read by its own columns, which are the report's headers in the file's
// order. Budget Flex 01 and 03 are never read for it.
const UT_FLEX02 = 'budget flex 02';
function ut_flexKey(h) { return typeof SP.baeHeaderKey === 'function' ? SP.baeHeaderKey(h) : SP.normKey(h); }
SP.baeFlex02Col = function baeFlex02Col(bae) {
  if (!bae || typeof bae !== 'object' || !Array.isArray(bae.headers)) return undefined;
  for (const h of bae.headers) if (ut_flexKey(h) === UT_FLEX02) return String(h);
  return null;
};
// a stored report row's Budget Flex 02 text, '' when it has none. col: SP.baeFlex02Col of its report (undefined: found
// among the row's own columns)
SP.baeFlex02 = function baeFlex02(row, col) {
  const x = row && row.x && typeof row.x === 'object' ? row.x : null;
  if (!x) return '';
  if (col === undefined) col = Object.keys(x).find(k => ut_flexKey(k) === UT_FLEX02);
  if (typeof col !== 'string' || !Object.prototype.hasOwnProperty.call(x, col)) return '';
  const v = x[col];
  return v === null || v === undefined ? '' : String(v);
};
// §17.1 the budgets (their names' normKey) the loaded report marks as FY2025 O&M OBBBA funding in Budget Flex 02: each of
// its rows whose FY is 2025, whose name places it in O&M (SP.apOfBudget, as §14.2 places a report row) and whose Budget Flex
// 02 holds the word, read or not. A pull row of such a budget is marked by it (the predicate's `mark`), so the plan and the
// report leave out the same money. An empty set with no report, so a pull with none is judged by its own names alone.
SP.baeObbbaKeys = function baeObbbaKeys(bae) {
  const out = new Set();
  const rows = bae && typeof bae === 'object' && Array.isArray(bae.rows) ? bae.rows : [];
  if (!rows.length) return out;
  const col = SP.baeFlex02Col(bae);
  if (col === null) return out;
  for (const row of rows) {
    const c = row && Array.isArray(row.c) ? row.c : null;
    if (!c) continue;
    const name = String(c[0] ?? '').trim();
    if (name === '') continue;
    // the name is left out of the question: the mark alone, as the pull row's own name is asked by the predicate itself
    if (SP.isObbba25('', c[1], SP.apOfBudget(name), SP.baeFlex02(row, col))) out.add(SP.normKey(name));
  }
  return out;
};

// ---------------------------------------------------------------------------------------------------------------
// TEXT
// ---------------------------------------------------------------------------------------------------------------
// The single quote matters as much as the double: a value drawn into a single-quoted attribute would otherwise end it.
SP.esc = function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
};
// The grouping key for names (§4.4). \s in a JavaScript pattern covers the non-breaking space CCaR exports carry, so
// "Air Vehicle\u00a0(AV)" and "Air Vehicle (AV)" are one node, not two that each look complete.
// Called on the same few names (PMOs, titles, budgets) thousands of times a render, so a string's key is remembered; the
// cache is emptied when it grows past UT_NK_MAX, so it never holds more than one large pull's names.
const UT_NK = new Map(), UT_NK_MAX = 50000;
SP.normKey = function normKey(s) {
  if (typeof s !== 'string') return String(s ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
  let k = UT_NK.get(s);
  if (k === undefined) {
    if (UT_NK.size >= UT_NK_MAX) UT_NK.clear();
    k = s.replace(/\s+/g, ' ').trim().toLowerCase();
    UT_NK.set(s, k);
  }
  return k;
};
// §96 A FISCAL YEAR IS WRITTEN FY27 (Brad, 12 Dec 2026: "Let's be consistent with the way we speak to the fiscal year in APEX.
// I want it to read as FY27 vs FY2027" and "When speaking to a date I'm okay with 2027. However when we are referencing a
// fiscal year I wanted to be FY27"). Every fiscal year APEX shows, prints, writes into a workbook or names a file by goes
// through here: 2027 -> 'FY27', '2027' -> 'FY27'. A date keeps its four digits (Oct-2026, 2026-11-09); nothing that READS
// a year (SP.readFY, the tracker's title) changes, and it still takes FY2027 as well as FY27. Anything else is said as given.
// §98 ONE RULE IN ONE PLACE (Brad, 12 Dec 2026: "make sure it is efficient with the coating there's no overlapping code no
// double tapping dead code etc"; "Let's go for it"). Each of these was written three to twenty times across the modules;
// a later change that reached one copy and missed the others would have said two things at once.
// an appropriation's name: 'om' -> 'O&M'; anything not on SP.APS is said as given
SP.apLabel = function apLabel(ap) { const a = SP.APS.find(x => x.id === ap); return a ? a.label : String(ap); };
// the fiscal year a calendar month falls in: October starts the next one (Oct 2026 is FY2027)
SP.fyOfMonth = function fyOfMonth(y, m) { return m >= 10 ? y + 1 : y; };
// two digits: 3 -> '03'
SP.pad2 = function pad2(n) { return String(n).padStart(2, '0'); };
// a Date's day on this computer's calendar, 'YYYY-MM-DD' (an import at 9 pm in Virginia is that day, not tomorrow's in UTC);
// with no Date, today
SP.localDay = function localDay(d) {
  d = d instanceof Date && !isNaN(d.getTime()) ? d : new Date();
  return d.getFullYear() + '-' + SP.pad2(d.getMonth() + 1) + '-' + SP.pad2(d.getDate());
};
SP.fyText = function fyText(fy) {
  const s = String(fy ?? '').trim();
  return 'FY' + (/^\d{4}$/.test(s) ? s.slice(2) : s);
};
// §96 the number a workbook's FY cell holds, shown "FY"00: 2027 -> 27, so the cell reads FY27 and still sorts and filters as
// a number (review XP-5). Anything else is kept as it is.
SP.fyCell = function fyCell(fy) { return typeof fy === 'number' && Number.isInteger(fy) && fy >= 1000 && fy <= 9999 ? fy % 100 : fy; };
// 1875 -> '1,875' (counts in messages and the import report)
SP.fmtInt = function fmtInt(n) {
  if (typeof n !== 'number' || !isFinite(n)) return '';
  const neg = n < 0, s = ut_commas(String(Math.trunc(Math.abs(n))));
  return neg ? '-' + s : s;
};
function ut_commas(digits) { return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
// zero-based column index -> spreadsheet letters (0 -> 'A', 27 -> 'AB'); used to name a column that has no header
SP.colLetter = function colLetter(i) {
  let n = Math.floor(i) + 1, s = '';
  while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); }
  return s;
};

// ---------------------------------------------------------------------------------------------------------------
// MONEY. Every figure inside the tool is whole cents. Amounts are read from their DECIMAL TEXT, never by multiplying a
// float by 100: 1234.56 * 100 is 123455.99999999999, and rounding that is only right by luck; a half cent read through
// a float rounds whichever way the binary happens to fall.
// ---------------------------------------------------------------------------------------------------------------
// digits before and after the point (strings, no sign) -> {cents, rounded} or null when it cannot be held exactly
function ut_decToCents(intDigits, fracDigits) {
  const i = intDigits.replace(/^0+(?=\d)/, '') || '0';
  const f = (fracDigits || '');
  let cents = Number(i) * 100 + Number((f + '00').slice(0, 2));
  const rest = f.slice(2);
  const rounded = /[1-9]/.test(rest);
  // half away from zero, on the exact decimal: the third decimal decides, whatever follows it
  if (rounded && rest.charCodeAt(0) >= 53) cents += 1;   // '5'..'9'
  if (!Number.isSafeInteger(cents) || i.length > 16) return null;
  return { cents, rounded };
}
// a finite number -> its 15-significant-digit decimal text (what Excel shows), expanded out of exponent form
function ut_numDecimal(n) {
  const s = String(Number(Math.abs(n).toPrecision(15)));
  const m = /^(\d+)(?:\.(\d+))?(?:e([+-]\d+))?$/i.exec(s);
  if (!m) return null;
  let ip = m[1], fp = m[2] || '', ex = m[3] ? Number(m[3]) : 0;
  if (ex > 0) { fp = fp + '0'.repeat(Math.max(0, ex - fp.length)); ip = ip + fp.slice(0, ex); fp = fp.slice(ex); }
  else if (ex < 0) { ip = '0'.repeat(Math.max(0, -ex - ip.length + 1)) + ip; const k = ip.length + ex; fp = ip.slice(k) + fp; ip = ip.slice(0, k); }
  return { ip, fp };
}
const UT_NUM_TEXT = /^(?:(\d{1,3}(?:,\d{3})+)|(\d+))?(?:\.(\d*))?$/;   // commas only between groups of three
// EXCEL'S ACCOUNTING ZERO. The Accounting format shows zero as a dash ("$ -", " -   "), and a CSV saved from such a cell
// holds that text. A digit was required, so a $0 row was "could not be read" and turned a clean import into a warning
// (review C8). A lone dash, with or without a $ and spaces, is zero; a dash beside anything else is not guessed at.
const UT_DASH_ZERO = /^\$?\s*[-−]$|^[-−]\s*\$$/;
// {cents, how}: cents is a whole number or null; how is number|blank|text|dollar|paren|dash|bad|subcent (CONTRACT §2)
SP.parseAmount = function parseAmount(v) {
  if (v === null || v === undefined) return { cents: 0, how: 'blank' };
  if (typeof v === 'number') {
    if (!isFinite(v)) return { cents: null, how: 'bad' };
    const d = ut_numDecimal(v), r = d && ut_decToCents(d.ip, d.fp);
    if (!r) return { cents: null, how: 'bad' };
    const cents = v < 0 ? -r.cents : r.cents;
    return { cents: cents === 0 ? 0 : cents, how: r.rounded ? 'subcent' : 'number' };
  }
  if (typeof v !== 'string') return { cents: null, how: 'bad' };
  let t = v.trim();
  if (t === '') return { cents: 0, how: 'blank' };
  if (UT_DASH_ZERO.test(t)) return { cents: 0, how: 'dash' };
  t = t.replace(/^\u2212/, '-');   // a typographic minus sign, as some exports write it
  let neg = false, sign = false, paren = false, dollar = false;
  // the prefixes, in any order, each at most once: $, a sign, an opening parenthesis (whose closing one ends the text).
  // A sign and parentheses together are a double negative nobody means, so they are not guessed at.
  for (;;) {
    const ch = t.charAt(0);
    if (ch === '$') { if (dollar) return { cents: null, how: 'bad' }; dollar = true; t = t.slice(1).trim(); continue; }
    if (ch === '-' || ch === '+') {
      if (sign || paren) return { cents: null, how: 'bad' };
      sign = true; neg = ch === '-'; t = t.slice(1).trim(); continue;
    }
    if (ch === '(') {
      if (paren || sign || !t.endsWith(')')) return { cents: null, how: 'bad' };
      paren = true; neg = true; t = t.slice(1, -1).trim(); continue;
    }
    break;
  }
  const m = UT_NUM_TEXT.exec(t);
  if (!m || !/\d/.test(t)) return { cents: null, how: 'bad' };
  const r = ut_decToCents((m[1] || m[2] || '0').replace(/,/g, ''), m[3] || '');
  if (!r) return { cents: null, how: 'bad' };
  const cents = neg && r.cents ? -r.cents : r.cents;
  // one kind per value, the one the report most needs to say: a rounding first, then the parentheses, then the $
  return { cents, how: r.rounded ? 'subcent' : paren ? 'paren' : dollar ? 'dollar' : 'text' };
};
// cents -> $M to two decimals: 1234567 -> '0.01'; negative in parentheses; zero '-'; non-zero under $5,000 '<0.01'.
// Integer arithmetic throughout, so 0.005M rounds up every time instead of whichever way its binary falls.
SP.fmtM = function fmtM(cents) {
  if (typeof cents !== 'number' || !isFinite(cents)) return '—';
  const c = Math.round(cents);
  if (c === 0) return '-';
  const a = Math.abs(c);
  let body;
  if (a < 500000) body = '<0.01';
  else {
    let q = Math.floor(a / 1e6);
    if (a - q * 1e6 >= 500000) q += 1;   // hundredths of $M, half away from zero
    body = ut_commas(String(Math.floor(q / 100))) + '.' + String(q % 100).padStart(2, '0');
  }
  return c < 0 ? '(' + body + ')' : body;
};
// cents -> '$1,234.56' / '-$1,234.56' (the import report's dollars)
SP.fmtUsd = function fmtUsd(cents) {
  if (typeof cents !== 'number' || !isFinite(cents)) return '—';
  const a = Math.abs(Math.round(cents));
  const s = '$' + ut_commas(String(Math.floor(a / 100))) + '.' + String(a % 100).padStart(2, '0');
  return cents < 0 && a ? '-' + s : s;
};
// a fraction -> hundredths of a percent, half away from zero; toPrecision(12) first, so 0.12345 (stored as
// 0.123449999…) rounds as the 12.345 it was written as
function ut_pctHundredths(x) {
  const a = Math.abs(x) * 100 * 100;
  return Math.round(Number(a.toPrecision(12)));
}
function ut_pctText(h) { return ut_commas(String(Math.floor(h / 100))) + '.' + String(h % 100).padStart(2, '0') + '%'; }
SP.fmtPct = function fmtPct(x) {
  if (typeof x !== 'number' || !isFinite(x)) return '—';
  const h = ut_pctHundredths(x);
  return (x < 0 && h ? '-' : '') + ut_pctText(h);
};
// '+20.90%' / '-15.03%'. A delta that rounds to zero keeps its sign, '-0.00%' or '+0.00%', because that is how the
// workbook's +0.00%;-0.00%;0.00% shows it: Excel and LibreOffice choose the section by the UNROUNDED value. This printed
// '0.00%' for both, so a block a few cents short of its goal read 50.00% | 50.00% | 0.00% | Within 10 on the screen, a
// status the figures beside it did not explain, while the workbook showed -0.00% (review M5). Only a delta within
// SP.DELTA_ZERO of zero is '0.00%': that is statusOf's own tolerance (a ratio that is the goal exactly, reached through
// a division, is on the goal), and the workbook writes such a delta as 0 (SP.deltaShown), so the two still agree.
SP.DELTA_ZERO = 1e-12;
SP.deltaShown = function deltaShown(x) {
  if (typeof x !== 'number' || !isFinite(x)) return null;
  return Math.abs(x) <= SP.DELTA_ZERO ? 0 : x;
};
SP.fmtDelta = function fmtDelta(x) {
  const d = SP.deltaShown(x);
  if (d === null) return '—';
  return (d === 0 ? '' : d < 0 ? '-' : '+') + ut_pctText(ut_pctHundredths(d));
};

// ---------------------------------------------------------------------------------------------------------------
// DATES are ISO 'YYYY-MM-DD' strings everywhere inside the tool: they sort, compare and travel in JSON as themselves,
// and no time zone can move one by a day.
// ---------------------------------------------------------------------------------------------------------------
// y, m (1-12), d -> 'YYYY-MM-DD', or '' when no such day exists (30 February is not quietly 2 March)
SP.isoDate = function isoDate(y, m, d) {
  y = Number(y); m = Number(m); d = Number(d);
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d) || y < 1 || y > 9999 || m < 1 || m > 12 || d < 1) return '';
  const dim = [31, (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
  if (d > dim) return '';
  return String(y).padStart(4, '0') + '-' + SP.pad2(m) + '-' + SP.pad2(d);
};
// An Excel serial day -> ISO. The 1900 system counts the 29 February 1900 that never was (serial 60), so days before it
// sit one later than a plain count from 1899-12-30 would put them; serial 60 itself is no date and reads as ''.
// The 1904 system counts plainly from 1904-01-01. The fraction of a day is the time, which the tool does not use.
SP.excelSerialToIso = function excelSerialToIso(n, date1904) {
  if (typeof n !== 'number' || !isFinite(n)) return '';
  const day = Math.floor(n);
  let ms;
  if (date1904) { if (day < 0) return ''; ms = Date.UTC(1904, 0, 1) + day * 86400000; }
  else {
    if (day < 1 || day === 60) return '';
    ms = (day < 60 ? Date.UTC(1899, 11, 31) : Date.UTC(1899, 11, 30)) + day * 86400000;
  }
  const d = new Date(ms);
  if (isNaN(d.getTime()) || d.getUTCFullYear() > 9999) return '';
  return d.toISOString().slice(0, 10);
};

// ---------------------------------------------------------------------------------------------------------------
// DOWNLOAD (for the UI): a Blob URL clicked through a temporary anchor. The URL is revoked a minute later, not at once:
// revoked in the same turn as the click, some browsers have not yet started reading it and save an empty file.
// ---------------------------------------------------------------------------------------------------------------
// Where a download lands is the browser's choice, so every message that reports one says it the same way (review BP-9:
// the workbook's message said nothing of where, the pictures' named the downloads folder, which is wrong where the
// browser asks where to save)
SP.DOWNLOAD_WHERE = 'your browser puts it in its downloads folder, or asks where to save it.';
SP.download = function download(name, bytesOrBlob, mime) {
  const isBlob = bytesOrBlob && typeof bytesOrBlob === 'object' && typeof bytesOrBlob.arrayBuffer === 'function'
    && typeof bytesOrBlob.size === 'number';
  const blob = isBlob ? bytesOrBlob : new Blob([bytesOrBlob], { type: mime || 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = String(name || 'download');
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  try { a.click(); } finally { a.remove(); setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) {} }, 60000); }
  return a.download;
};
