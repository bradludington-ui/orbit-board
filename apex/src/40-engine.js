// §4–§6 ENGINE — the model. Every figure on every screen, sheet and picture is read from SP.buildModel's result, so a
// screen and the workbook cannot disagree about a dollar: there is one place each figure is worked out (CONTRACT §4–§6).
//
// Two rules govern every line below:
//   - Money is whole CENTS and is only ever added as integers. A float of dollars summed over a few thousand rows drifts
//     by fractions of a cent, and then a tree whose children "add to the parent" fails by 0.0000001 and nobody can say
//     which figure is right.
//   - The model is built from SP.deriveRow's output and nothing else, so a rule fixed in the import (a service rule, a
//     status pattern) applies to every pull already saved the next time the page draws.

const ENG_COL_IDS = ['prior', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10', 'm11', 'm12', 'next', 'nodate'];
const ENG_NC = 15, ENG_NEXT = 13, ENG_NODATE = 14;          // prior is 0, m1..m12 are 1..12
const ENG_AP_IDS = SP.APS.map(a => a.id);
const ENG_AP_TYPE = Object.fromEntries(SP.APS.map(a => [a.id, a.type]));
const ENG_PMO_TAB_ORDER = ['ff', 'sp', 'om', 'opn'];   // v12's PMO tabs list Full Fund first (§4.6, §8.6)
const ENG_LANES = ['disc', 'mand'];
const ENG_ALL_SVC = SP.SERVICES.concat([SP.SVC_UNKNOWN]);
const ENG_BLANK = { pmo: '(no PMO)', title: '(no title)', pe: '(no plan event)', ccar: '(no CCaR)' };
const ENG_KINDS = ['pmo', 'title', 'pe', 'ccar'];
const ENG_PMO_RANK = new Map(SP.PMO_ORDER.map((p, i) => [SP.normKey(p), i]));
const ENG_EPS = 1e-12;
const ENG_ISO = /^(\d{4})-(\d{2})-\d{2}$/;
function eng_zeros() { return new Array(ENG_NC).fill(0); }
// plain code-unit order: the same on every machine. localeCompare would sort "(no PMO)" and accented names differently
// in different browsers, and then two people's exports would list the same PMOs in different orders.
function eng_cmp(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
function eng_own(o, k) { return !!o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k); }

// ---------------------------------------------------------------------------------------------------------------
// PUBLIC CONSTANTS AND SMALL HELPERS (for the screens, the workbook and the pictures, so each prints the same words)
// ---------------------------------------------------------------------------------------------------------------
SP.COL_IDS = Object.freeze(ENG_COL_IDS.slice());
SP.LANE_WORDS = Object.freeze({ disc: 'Discretionary', mand: 'Mandatory' });
// a colour never stands alone (§4.5): each status has its word, and the legend says what the colours mean
SP.STATUS_WORDS = Object.freeze({ green: 'On track', yellow: 'Within 10', red: 'Behind' });
SP.STATUS_LEGEND = Object.freeze([
  Object.freeze({ status: 'green', colour: 'Green', word: 'On track', meaning: 'at or above the OSD goal' }),
  Object.freeze({ status: 'yellow', colour: 'Yellow', word: 'Within 10', meaning: 'within 10 points of it' }),
  Object.freeze({ status: 'red', colour: 'Red', word: 'Behind', meaning: 'more than 10 points behind' })]);
SP.STATUS_LEGEND_TEXT = 'Green — at or above the OSD goal; Yellow — within 10 points of it; Red — more than 10 points behind.';
SP.statusWord = function statusWord(status) { return eng_own(SP.STATUS_WORDS, status) ? SP.STATUS_WORDS[status] : ''; };

// §4.5 and §4.3: the mark beside an Authorized figure, and what it means. An entered Authorized is typed for an
// appropriation and FY as a whole, so no switch can reach it; printed unmarked beside an Approved the switches have cut,
// it read on the real pull as a gap of over a billion dollars that was only the switch (review R3). The mark sits beside the figure,
// on every product, because a note three screens down is not where a reader looks.
// A TOTAL carries each mark its rows carry (SP.authMarks), so the words for † read true beside a total too: a total
// adds in Approved for every row marked †.
SP.AUTH_MARK_TEXT = Object.freeze({
  '†': 'Authorized was not entered; Approved is shown in its place (on a total, for the rows marked †).',
  '‡': 'Authorized as entered, for the appropriation and FY as a whole: it covers every service and lane, while the switches show only some.',
  // §14.5: printed only with a BAE report loaded, beside an Approved the report has no figure for
  '§': 'Approved is the CCaR plan: the BAE report has no figure for this block.',
});
// §14.5: with a BAE report loaded an Authorized can also come from the report, so † no longer means only "not entered",
// and ‡ is on every entered figure, whatever the switches (answer 8: a typed Authorized wins over the report, "marked as
// entered"; review I4-4). The words a mark carries therefore depend on the model; SP.markText gives the right ones, and
// with no report they are SP.AUTH_MARK_TEXT's, word for word.
SP.AUTH_MARK_TEXT_BAE = Object.freeze({
  '†': 'Authorized was neither entered nor in the BAE report; Approved is shown in its place (on a total, for the rows marked †).',
  '‡': 'Authorized as entered, for the appropriation and FY as a whole: it is used in place of the BAE report’s figure, where the report has one, '
    + 'and covers every service and lane, whatever the switches show.',
  '§': SP.AUTH_MARK_TEXT['§'],
});
SP.markText = function markText(mark, model) {
  const T = model && model.bae && model.bae.present ? SP.AUTH_MARK_TEXT_BAE : SP.AUTH_MARK_TEXT;
  return eng_own(T, mark) ? T[mark] : '';
};
// '†' not entered (Approved stands in); '‡' entered while some switch is off; '' entered with everything shown.
// With a BAE report loaded (§14.5), an Authorized taken from the report follows the switches exactly, as the rows do, so
// it carries no mark, and an entered one is '‡' whatever the switches (review I4-4). With none loaded no row has an
// authorizedSrc, and this reads as it always did.
SP.authMark = function authMark(row, model) {
  if (!row) return '';
  if (row.authorizedSrc === 'report') return '';
  if (row.authorizedSrc === 'entered') return '‡';
  if (!row.authorizedEntered) return '†';
  return model && model.shown && !model.shown.all ? '‡' : '';
};
// §14.5 the mark beside an APPROVED figure: '§' on a block (or a PMO row of a block) the BAE report has no figure for, so
// its Approved is the CCaR plan while the rows around it are the report's. approvedSrc is set only with a report loaded,
// so with none this is never '§'.
SP.approvedMark = function approvedMark(row, model) {
  return row && row.approvedSrc === 'plan' ? '§' : '';
};
// the marks a TOTAL over these rows carries: it adds whatever its rows are, so it carries each of their marks
SP.authMarks = function authMarks(rows, model) {
  const m = (rows || []).map(r => SP.authMark(r, model));
  return { dag: m.includes('†'), ddag: m.includes('‡'), sect: (rows || []).some(r => SP.approvedMark(r, model) === '§') };
};

// §8's "Obligation %  (Approved X.XXM; …)" and the PMO strip: $M inside a sentence. The screen wrote it with fmtM,
// the workbook as v12's TEXT(x,"#,##0.00") and the picture with fmtM but 0.00 for zero, so one block's label read
// "Approved -M", "Approved 0.00M" and "-1,234.57M" against "(1,234.57)M" across the three (review R7). One wording now:
// fmtM's, so a negative is in parentheses as in every cell beside it and nothing non-zero reads as zero (§2), with zero
// written 0.00, because a lone dash inside a sentence reads as a figure left out.
SP.fmtMText = function fmtMText(cents) {
  return typeof cents === 'number' && isFinite(cents) && Math.round(cents) === 0 ? '0.00' : SP.fmtM(cents);
};
// A block whose pull was imported before the data-through month ended cannot hold that whole month: "actual through
// Oct" over a pull imported on 5 October put a month of actuals on a slide that had five days of them, and read its
// goal and status at the end of October (review BP-3). Its label names where its actuals stop instead (model.stale).
// §14.5: the Obligation % row of a slide block and of a totals band measures the CCaR plan by month (rule 6), so X is
// always the plan (`planned`). Where a BAE report covers the block, its Approved is the report's, so the word is
// "CCaR plan" and the figure is not read as the Approved two columns away; elsewhere the plan IS Approved.
SP.oblLabel = function oblLabel(block, model) {
  const c = model && Array.isArray(model.cols) ? model.cols[model.asOfIndex] : null;
  const st = block && model && Array.isArray(model.stale) ? model.stale.find(s => s.ap === block.ap) : null;
  return 'Obligation %  (' + (block && block.covered ? 'CCaR plan ' : 'Approved ') + SP.fmtMText(SP.plannedOf(block)) + 'M; actual through '
    + (st ? 'the ' + st.day + ' import' : c ? c.label : '') + ', plan after)';
};
// §14.3 what a block (or a PMO block) measures its slide and its totals band against: the CCaR plan. With a BAE report
// loaded that is `planned`, beside an `approved` that may be the report's; with none there is only `approved`, which is
// the plan. The products read these two, never the fields, so they need not ask whether a report is loaded.
SP.plannedOf = function plannedOf(block) {
  return block && (typeof block.planned === 'number' ? block.planned : block.approved);
};
// {basis, oblPct, goal, delta, status}: what a slide block's and a totals band's Total column prints (§14.3)
SP.slideOf = function slideOf(block) {
  if (!block) return null;
  return block.slide || { basis: block.approved, oblPct: block.oblPct, goal: block.goal, delta: block.delta, status: block.status };
};
// §14.5 the Summary's line 2, in the one wording the screen and the workbook print. With no report it is §8.1's.
SP.summaryLine2 = function summaryLine2(model) {
  const asOf = model && model.asOfLabel ? model.asOfLabel : '';
  const tail = ' | Obligated = CCaR status "Actual Execution" | Unobligated = Approved - Obligated | Delta = Obl% - OSD%';
  if (model && model.bae && model.bae.present) {
    return 'Data through ' + asOf + ' | Approved, Authorized = BAE report ' + model.bae.of + ' (sustainment budgets)' + tail;
  }
  return 'Data through ' + asOf + ' | Approved = total planned ($M from the CCaR pull) | Authorized = entered, else Approved' + tail;
};
// §8.3 an appropriation's title, in the one wording the screen and the workbook print. With a BAE report loaded its
// Approved and Authorized are the report's wherever it covers a block (§14.3), so "from the CCaR pull" alone would not be
// true of them, and the title names the report too. The workbook named it and the screen did not, so on screen a table
// headed "from the CCaR pull" disagreed with the pull's own Monthly Totals under it, with nothing to say why (review
// BP4-1, P4-6). day: the pull's import day, or '' when not known. always: write "(from …)" when the day is not known (the
// workbook says "on an unknown date"; the screen, with no report, leaves the parenthesis out as it always has).
SP.apTitle = function apTitle(label, day, model, always) {
  const rep = !!(model && model.bae && model.bae.present);
  const base = 'F-35 Sustainment ' + label + ' - Spend Plan & FY Summary';
  if (!day && !always && !rep) return base;
  return base + ' (from the CCaR pull imported ' + (day || 'on an unknown date') + (rep ? ' and the BAE report ' + model.bae.of : '') + ')';
};
// §14.6 rule 6, said once on the Slide blocks view and on the Slide Snapshots sheet: with a BAE report loaded the Summary's
// Approved is the report's, and a slide block still adds up the plan. The screen said so and the sheet did not, so a block
// copied off the sheet beside the Summary read as a figure that disagreed with it (review P4-6).
SP.SLIDES_PLAN_NOTE = 'The slide blocks measure the CCaR plan by month, as they always have: where the BAE report has figures for a block, '
  + 'its Approved on the Summary is the report’s, and the block’s Obligation % row says “CCaR plan” beside the plan it measures.';
// §15.4, §17.3 FY2025 O&M OBBBA FUNDING (SP.isObbba25), in the one wording each product prints, the screen and the workbook
// alike: why such a row counts nowhere (a Counted column, with how it was marked when not by its own name), the Import
// report's section on it, the Settings line, what the BAE report's table by appropriation and FY says of an (ap, fy) whose
// only pull rows it leaves out, and the Import report's list of the OBBBA money that counts (§17.3). SP.obbbaLines and
// SP.obbbaElsewhereLines give the two sections' lines, and the Summary's two notes are worked out once, in the model.
const ENG_OBBBA = SP.fyText(SP.OBBBA_FY) + ' O&M OBBBA';
SP.OBBBA_WHY = ENG_OBBBA + ' funding (not a reporting year)';
// a report row marked in its Budget Flex 02 and not in its name (the BAE Report sheet's Counted); a pull row marked by the
// report's Budget Flex 02 (a raw data sheet's Counted, after "No: ")
SP.OBBBA_WHY_FLEX02 = SP.OBBBA_WHY + ', marked in Budget Flex 02';
SP.OBBBA_WHY_REPORT = SP.OBBBA_WHY + ', marked in the BAE report’s Budget Flex 02';
SP.OBBBA_HEAD = ENG_OBBBA + ' funding, left out (not a reporting year)';
SP.OBBBA_RULE = ENG_OBBBA + ' funding is left out of every figure: it is not a reporting year. OBBBA funding of every other appropriation counts '
  + 'like any other money (Brad, 11 Nov 2026).';
SP.OBBBA_NOBLOCK_WHERE = ENG_OBBBA + ' funding is left out (not a reporting year), so no block is shown';
SP.OBBBA_ELSEWHERE_HEAD = 'OBBBA funding outside O&M counts like any other money (Brad, 11 Nov 2026):';

// §4.5. The 1e-12 lets a ratio that is the goal exactly, but arrived at through a division, count as on the goal.
SP.statusOf = function statusOf(pct, goal) {
  if (typeof pct !== 'number' || typeof goal !== 'number' || !isFinite(pct) || !isFinite(goal)) return null;
  if (pct >= goal - ENG_EPS) return 'green';
  if (goal - pct <= 0.10 + ENG_EPS) return 'yellow';
  return 'red';
};

SP.blockKey = function blockKey(ap, fy) { return ap + '|' + fy; };

// 'YYYY-MM' -> {y, m} or null
function eng_ym(asOf) {
  const m = typeof asOf === 'string' && /^(\d{4})-(0[1-9]|1[0-2])$/.exec(asOf);
  return m ? { y: Number(m[1]), m: Number(m[2]) } : null;
}
// the execution year: the FY of the as-of month (October to December belong to the next FY)
SP.execYear = function execYear(asOf) { const a = eng_ym(asOf); return a ? SP.fyOfMonth(a.y, a.m) : null; };
// '2026-10' -> 'Oct-2026', as v12 wrote "Data through May-2026"
SP.asOfLabel = function asOfLabel(asOf) { const a = eng_ym(asOf); return a ? SP.CAL_MONTHS[a.m - 1] + '-' + a.y : ''; };
// The Next column is labelled with the two-digit year, as v12's "FY27+" and §5's 'FY28+:' are.
function eng_nextLabel(E) { return SP.fyText(E + 1) + '+'; }

// the last full month before a date. A full timestamp is read in this browser's time zone: imported at 9 pm on 31
// October in Virginia is 1 November in UTC, and October is not over there yet.
SP.lastFullMonth = function lastFullMonth(when) {
  let y, m;
  const plain = typeof when === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(when.trim());
  if (plain) { y = Number(plain[1]); m = Number(plain[2]); }
  else {
    let d = null;
    if (Object.prototype.toString.call(when) === '[object Date]' && !isNaN(when.getTime())) d = when;
    else if (typeof when === 'string' && !isNaN(Date.parse(when))) d = new Date(Date.parse(when));
    if (!d) d = new Date();
    y = d.getFullYear(); m = d.getMonth() + 1;
  }
  if (!(m >= 1 && m <= 12)) { const d = new Date(); y = d.getFullYear(); m = d.getMonth() + 1; }
  return m === 1 ? (y - 1) + '-12' : y + '-' + SP.pad2(m - 1);
};

// §4.1 the settings a new import starts from. Fresh copies, so editing one never edits the defaults.
SP.defaultSettings = function defaultSettings(importDateIso) {
  return { asOf: SP.lastFullMonth(importDateIso), firstFY: 2025, goals: SP.goalsDefault(), authorized: {},
    special: SP.SPECIAL_CCARS_DEFAULT.slice(), budgets: {} };
};
// §4.1 every switch on
SP.defaultView = function defaultView() {
  const svc = {};
  for (const s of ENG_ALL_SVC) svc[s] = true;
  return { svc, lane: { disc: true, mand: true } };
};

// §4.6 code: the text inside the PMO name's first parentheses ('AV' for 'Air Vehicle (AV)'), else its first 12 characters
SP.pmoCode = function pmoCode(label) {
  const s = String(label ?? '');
  const m = /\(([^()]*)\)/.exec(s);
  return m ? m[1] : s.slice(0, 12);
};

// ---------------------------------------------------------------------------------------------------------------
// SETTINGS AND VIEW, read defensively. A saved file is input like any other: a goal typed as text, an Authorized that
// is not a whole number of cents, a missing curve. Each is read as "not there" rather than throwing, except the as-of
// month, without which no column can be placed at all.
// ---------------------------------------------------------------------------------------------------------------
function eng_goals(g) {
  const out = {};
  for (const k of Object.keys(SP.GOALS_DEFAULT)) {
    const v = eng_own(g, k) ? g[k] : null;
    // a cell that is not a number has no goal, so its status is blank rather than judged against a goal of 0
    out[k] = Array.isArray(v) && v.length === 13
      ? v.map(x => (typeof x === 'number' && isFinite(x) ? x : null))
      : SP.GOALS_DEFAULT[k].slice();
  }
  return out;
}
function eng_settings(s, needAsOf) {
  s = s && typeof s === 'object' ? s : {};
  const ym = eng_ym(s.asOf);
  if (!ym && needAsOf) throw new Error('The data-through month must be a month written YYYY-MM; it is ' + JSON.stringify(s.asOf ?? null) + '.');
  const fy = typeof s.firstFY === 'string' && /^\s*\d{4}\s*$/.test(s.firstFY) ? Number(s.firstFY) : s.firstFY;
  const special = Array.isArray(s.special) ? s.special : SP.SPECIAL_CCARS_DEFAULT;
  return {
    raw: s, asOf: ym ? s.asOf : null, ym, firstFY: Number.isInteger(fy) ? fy : 2025,
    goals: eng_goals(s.goals),
    authorized: s.authorized && typeof s.authorized === 'object' ? s.authorized : {},
    special: [...new Set(special.map(x => SP.normKey(x)).filter(x => x !== ''))].sort(eng_cmp),
  };
}
// a switch hides only when it is there and off: a service added to the rules later is shown until someone turns it off
function eng_view(v) {
  v = v && typeof v === 'object' ? v : {};
  const svcOn = s => !(eng_own(v.svc, s) && !v.svc[s]);
  const laneOn = l => !(eng_own(v.lane, l) && !v.lane[l]);
  const services = ENG_ALL_SVC.filter(svcOn), lanes = ENG_LANES.filter(laneOn);
  return { svc: new Set(services), lane: new Set(lanes), svcOn, laneOn };
}
// whether the switches show a row: its service and its lane are both on (V is eng_view's; d a derived row, read or not). The
// one test, asked by the model (§4.3) and by Why it differs on Plan vs Actual (§88), so the two cannot count different rows.
function eng_shows(V, d) { return V.svc.has(d.svc) && V.lane.has(d.lane); }
// What every product says it shows (§4.3), over the switches that EXIST on this plan: the six services always, and
// "Service not identified" only when some row would count but for the switches and has no service (§9 draws its box
// only then). The switches live in this browser, not in the plan, so one turned off on a plan that has such rows stayed
// off on a plan that has none: there it hides nothing and has no box to turn it back on, yet every sheet, picture and
// file name said "filtered", and with USAF off the list named a service no box offered (review S2).
function eng_shown(V, present) {
  const exist = ENG_ALL_SVC.filter(s => s !== SP.SVC_UNKNOWN || present.svc.has(s));
  const services = exist.filter(V.svcOn), lanes = ENG_LANES.filter(V.laneOn);
  const all = services.length === exist.length && lanes.length === ENG_LANES.length;
  let text = 'All services, both lanes';
  if (!all) {
    const sv = services.length === exist.length ? 'all' : services.length ? services.join(', ') : 'none';
    const ln = lanes.length ? lanes.map(l => SP.LANE_WORDS[l]).join(', ') : 'none';
    text = 'Services shown: ' + sv + '; lanes shown: ' + ln;
  }
  return { services, lanes, all, text };
}

// the calendar of one as-of month: the execution year, the window, the columns and which of them are closed
function eng_ctx(S) {
  const { y, m } = S.ym;
  const E = SP.fyOfMonth(y, m);
  const asOfIndex = ((m + 2) % 12) + 1;                       // October is m1, September m12
  const asOfNext = m === 12 ? (y + 1) + '-01-01' : y + '-' + SP.pad2(m + 1) + '-01';
  const cols = ENG_COL_IDS.map((id, i) => ({
    id, index: i,
    label: i === 0 ? 'Prior Yr' : i <= 12 ? SP.MONTHS[i - 1] : i === ENG_NEXT ? eng_nextLabel(E) : 'No date',
    closed: i === 0 || (i >= 1 && i <= asOfIndex),
  }));
  return { E, asOfIndex, asOfNext, wstart: (E - 1) + '-10-01', wend: E + '-10-01', cols,
    closed: cols.map(c => c.closed), firstFY: S.firstFY };
}
// a date -> its column. Dates are ISO text, so they compare as text; anything else is treated as no date at all, the
// column §3 puts an unreadable date in, rather than as a date that would land somewhere arbitrary.
function eng_colOf(date, cx) {
  const m = typeof date === 'string' && ENG_ISO.exec(date);
  if (!m) return ENG_NODATE;
  if (date < cx.wstart) return 0;
  if (date >= cx.wend) return ENG_NEXT;
  return (Number(m[1]) - (cx.E - 1)) * 12 + (Number(m[2]) - 10) + 1;
}
function eng_curve(ap, n) {
  if (!(n >= 1)) return null;                                 // money for a later year has no curve yet
  if (ENG_AP_TYPE[ap] === 'om') return n === 1 ? 'om1' : 'om2';
  return 'p' + Math.min(n, 4);
}
function eng_readable(d) { return !d.bad && Number.isInteger(d.fy) && Number.isSafeInteger(d.cents); }

// ---------------------------------------------------------------------------------------------------------------
// LABELS (§4.4): a node is named by the spelling most of its rows use; a tie goes to the spelling met first. The counts
// are kept in a Map in first-met order, so scanning it with a strict ">" settles a tie the way the rule says.
// ---------------------------------------------------------------------------------------------------------------
function eng_tally(map, s) { map.set(s, (map.get(s) || 0) + 1); }
function eng_major(map, blank) {
  let best = '', n = -1;
  for (const [s, c] of map) if (c > n) { n = c; best = s; }
  return best === '' ? blank : best;
}
function eng_txt(v) { return v === null || v === undefined ? '' : String(v); }

// ---------------------------------------------------------------------------------------------------------------
// FIGURES (§4.5) over a set of counted rows: a whole block, or one PMO's rows in it
// ---------------------------------------------------------------------------------------------------------------
function eng_figures(rows, ap, fy, cx, S, auth) {
  const cols = eng_zeros(), exec = eng_zeros();
  let approved = 0, unprog = 0, obligated = 0, after = 0, afterRows = 0, noDate = 0, noDateRows = 0;
  for (const r of rows) {
    const c = r.cents;
    cols[r.col] += c; approved += c;
    if (r.d.status === 'unprog') unprog += c;
    if (r.d.status === 'exec') {
      // obligated is the status, whatever the date (Brad, 28 Oct, item 133); a date after the as-of month is only said
      obligated += c; exec[r.col] += c;
      if (r.col !== ENG_NODATE && r.d.date >= cx.asOfNext) { after += c; afterRows++; }
      // and so is a date that is blank or could not be read: it is obligated, but no month's actual Obligation % can
      // hold it, so the headline stood above the as-of column with nothing saying why (review R5)
      if (r.col === ENG_NODATE) { noDate += c; noDateRows++; }
    }
  }
  const cum = new Array(ENG_NC);
  let run = 0;
  for (let i = 0; i < ENG_NODATE; i++) { run += cols[i]; cum[i] = run; }
  cum[ENG_NODATE] = null;                                     // No date has no place in a running sum by date
  const n = cx.E - fy + 1, curve = eng_curve(ap, n);
  const goals = curve ? S.goals[curve] : null;
  const goal = goals ? goals[cx.asOfIndex] : null;
  const oblPct = approved !== 0 ? obligated / approved : null;
  const delta = oblPct !== null && goal !== null ? oblPct - goal : null;
  const obl = new Array(ENG_NC), goalC = new Array(ENG_NC), statusC = new Array(ENG_NC);
  let ex = 0;
  for (let i = 0; i < ENG_NODATE; i++) {
    let v, kind;
    if (cx.closed[i]) {
      // actual: what CCaR says was executed and dated before the column ends. exec[] partitions the dated rows by
      // column, so its running sum through i is exactly "dated before the end of column i"; No date never enters it.
      ex += exec[i];
      v = approved !== 0 ? ex / approved : null; kind = 'actual';
    } else {
      v = approved !== 0 ? cum[i] / approved : null; kind = 'plan';   // the plan, as v12 drew it
    }
    obl[i] = { v, kind };
    goalC[i] = goals && i <= 12 ? goals[i] : null;
    statusC[i] = { status: SP.statusOf(v, goalC[i]), kind };
  }
  obl[ENG_NODATE] = { v: null, kind: null }; goalC[ENG_NODATE] = null; statusC[ENG_NODATE] = { status: null, kind: null };
  const authorized = auth.entered ? auth.cents : approved;
  return { key: ap + '|' + fy, ap, apLabel: SP.apLabel(ap), fy, n, curve, approved, unprog, obligated,
    unobligated: approved - obligated, authorized, authorizedEntered: auth.entered, oblPct, goal, delta,
    status: SP.statusOf(oblPct, goal), execAfterAsOf: after, execAfterAsOfRows: afterRows, execNoDate: noDate,
    execNoDateRows: noDateRows, nRows: rows.length,
    cols, cum, obl, goalC, statusC };
}

// ---------------------------------------------------------------------------------------------------------------
// THE TREE (§4.4): PMO -> Title -> Plan Event -> CCaR, grouped by normKey. Every row is added to one node at each level,
// so every row lands in exactly one leaf and each node's children add to the node, column by column, by construction.
// ---------------------------------------------------------------------------------------------------------------
function eng_pmoSort(a, b) {
  const ra = ENG_PMO_RANK.has(a.key) ? 0 : a.key === '' ? 2 : 1, rb = ENG_PMO_RANK.has(b.key) ? 0 : b.key === '' ? 2 : 1;
  if (ra !== rb) return ra - rb;
  if (ra === 0) return ENG_PMO_RANK.get(a.key) - ENG_PMO_RANK.get(b.key);
  return eng_cmp(a.label, b.label) || eng_cmp(a.key, b.key);
}
// the same PMO order by key alone, for a choice that must not depend on how a pull spells or lists anything: a PMO on
// SP.PMO_ORDER first, in that order; any other by its normalised name; (no PMO), whose key is '', last
function eng_pmoKeyCmp(a, b) {
  const ra = ENG_PMO_RANK.has(a) ? 0 : a === '' ? 2 : 1, rb = ENG_PMO_RANK.has(b) ? 0 : b === '' ? 2 : 1;
  if (ra !== rb) return ra - rb;
  return ra === 0 ? ENG_PMO_RANK.get(a) - ENG_PMO_RANK.get(b) : eng_cmp(a, b);
}
function eng_sizeSort(a, b) { return b.total - a.total || eng_cmp(a.label, b.label) || eng_cmp(a.key, b.key); }
function eng_tree(rows) {
  const top = new Map();
  for (const r of rows) {
    const k = r.d.k, keys = [k.pmo, k.title, k.pe, k.ccar];
    const spell = [eng_txt(r.d.pmo), eng_txt(r.d.title), eng_txt(r.d.pe), eng_txt(r.d.ccar)];
    let map = top;
    for (let L = 0; L < 4; L++) {
      let node = map.get(keys[L]);
      if (!node) {
        node = { level: L + 1, kind: ENG_KINDS[L], key: keys[L], path: keys.slice(0, L + 1), label: '', cols: eng_zeros(),
          total: 0, n: 0, children: L < 3 ? new Map() : null, sp: new Map() };
        map.set(keys[L], node);
      }
      node.cols[r.col] += r.cents; node.total += r.cents; node.n++;
      eng_tally(node.sp, spell[L]);
      map = node.children;
    }
  }
  const fin = (map, L) => {
    const out = [];
    for (const node of map.values()) {
      node.label = eng_major(node.sp, ENG_BLANK[ENG_KINDS[L]]);
      delete node.sp;
      node.children = node.children ? fin(node.children, L + 1) : [];
      out.push(node);
    }
    return out.sort(L === 0 ? eng_pmoSort : eng_sizeSort);
  };
  return fin(top, 0);
}

// ---------------------------------------------------------------------------------------------------------------
// NOT ALLOCATED (§5): counted rows that are not executed, by column, status group and item. An item is its plan event,
// except under a special CCaR, which is one item however many plan events it carries (named by its title, as v12 did).
// ---------------------------------------------------------------------------------------------------------------
const ENG_NA_TAG = { na: '', unprog: ' [Unprogrammed]', fcst: ' [Forecast]' };
function eng_distinct(map, blank) {     // key -> spellings Map  ->  each key's label, in first-met order
  const out = [];
  for (const sp of map.values()) out.push(eng_major(sp, blank));
  return out;
}
function eng_na(rows, S) {
  const special = S.specialSet;
  const byCol = new Array(ENG_NC);
  for (const r of rows) {
    const d = r.d;
    if (d.status === 'exec') continue;
    const group = d.status === 'na' || d.status === 'unprog' || d.status === 'fcst' ? d.status : 'other:' + eng_txt(d.statusLabel);
    const isCc = special.has(d.k.ccar);
    const key = isCc ? 'CC:' + d.k.ccar : 'PE:' + d.k.pe;
    // nested maps, not a joined string key: a plan event can hold any character, so no separator is safe
    const byGroup = byCol[r.col] || (byCol[r.col] = new Map());
    let byKey = byGroup.get(group);
    if (!byKey) byGroup.set(group, (byKey = new Map()));
    let it = byKey.get(key);
    if (!it) {
      it = { col: ENG_COL_IDS[r.col], colIndex: r.col, group, status: d.status, statusLabel: eng_txt(d.statusLabel), key,
        special: isCc, cents: 0, n: 0, lab: new Map(), cc: new Map(), pm: new Map(), ti: new Map() };
      byKey.set(key, it);
    }
    it.cents += r.cents; it.n++;
    eng_tally(it.lab, isCc ? eng_txt(d.title) : eng_txt(d.pe));
    for (const [m, k, s] of [[it.cc, d.k.ccar, d.ccar], [it.pm, d.k.pmo, d.pmo], [it.ti, d.k.title, d.title]]) {
      let sp = m.get(k);
      if (!sp) m.set(k, (sp = new Map()));
      eng_tally(sp, eng_txt(s));
    }
  }
  const items = [];
  for (const byGroup of byCol) {
    if (!byGroup) continue;
    for (const byKey of byGroup.values()) for (const it of byKey.values()) {
      if (it.cents === 0) continue;                             // a $0 item says nothing (v12 listed 50 of them)
      items.push({ col: it.col, colIndex: it.colIndex, group: it.group, status: it.status, statusLabel: it.statusLabel,
        key: it.key, special: it.special, label: eng_major(it.lab, it.special ? ENG_BLANK.title : ENG_BLANK.pe),
        cents: it.cents, n: it.n, ccars: eng_distinct(it.cc, ENG_BLANK.ccar), pmos: eng_distinct(it.pm, ENG_BLANK.pmo),
        titles: eng_distinct(it.ti, ENG_BLANK.title) });
    }
  }
  items.sort((a, b) => a.colIndex - b.colIndex || b.cents - a.cents || eng_cmp(a.label, b.label)
    || eng_cmp(a.group, b.group) || eng_cmp(a.key, b.key));
  return items;
}
// ' [Unprogrammed]', ' [Forecast]', ' [<the Alloc text>]', or '' for Not Allocated
SP.naTag = function naTag(item) {
  if (!item) return '';
  if (eng_own(ENG_NA_TAG, item.status)) return ENG_NA_TAG[item.status];
  return ' [' + eng_txt(item.statusLabel) + ']';
};
// 'label ($x.xxM)' with its tag: one item as the one-line-per-month text writes it
SP.naItemText = function naItemText(item) {
  return eng_txt(item.label) + ' ($' + SP.fmtM(item.cents) + 'M)' + SP.naTag(item);
};
// §5 one line per column that has items: [{col, label: 'Oct:', text, items}], in column order. No cap on the items.
SP.naLines = function naLines(items, cols) {
  const lab = new Map();
  (Array.isArray(cols) ? cols : []).forEach(c => { if (c && c.id) lab.set(c.id, c.label); });
  const dflt = { prior: 'Prior Yr', next: 'Next FY+', nodate: 'No date' };
  const by = new Map();
  for (const it of items || []) {
    if (!by.has(it.col)) by.set(it.col, []);
    by.get(it.col).push(it);
  }
  const out = [];
  ENG_COL_IDS.forEach((id, i) => {
    const its = by.get(id);
    if (!its) return;
    const label = lab.has(id) ? lab.get(id) : dflt[id] || SP.MONTHS[i - 1];
    out.push({ col: id, label: label + ':', text: its.map(SP.naItemText).join('; '), items: its });
  });
  return out;
};

// a tree in reading order (each node, then its children), down to maxLevel (1 PMO … 4 CCaR)
SP.treeRows = function treeRows(tree, maxLevel) {
  const out = [], lim = maxLevel || 4;
  const walk = nodes => { for (const n of nodes) { out.push(n); if (n.level < lim) walk(n.children); } };
  walk(tree || []);
  return out;
};

// ---------------------------------------------------------------------------------------------------------------
// ONE BLOCK: figures, the tree, the PMO rows and the Not Allocated items, over one set of counted rows
// ---------------------------------------------------------------------------------------------------------------
function eng_block(rows, ap, fy, cx, S, auth) {
  const b = eng_figures(rows, ap, fy, cx, S, auth);
  b.tree = eng_tree(rows);
  // the counted rows themselves, for SP.requirementsOf (§20): kept off the model's own keys, so the model as JSON, which the
  // tests and the saved comparisons read, is what it was
  Object.defineProperty(b, 'rows', { value: rows, enumerable: false });
  b.pmoRows = b.tree.map(n => ({ pmo: n.key, label: n.label, code: SP.pmoCode(n.label), cols: n.cols, total: n.total }));
  b.na = eng_na(rows, S);
  return b;
}
function eng_tot(list, auth) {
  const t = { approved: 0, authorized: 0, obligated: 0, unobligated: 0, unprog: 0, execAfterAsOf: 0 };
  for (const b of list) {
    t.approved += b.approved; t.authorized += auth ? b.approved : b.authorized; t.obligated += b.obligated;
    t.unobligated += b.unobligated; t.unprog += b.unprog; t.execAfterAsOf += b.execAfterAsOf;
  }
  t.oblPct = t.approved !== 0 ? t.obligated / t.approved : null;
  return t;
}
// an import time -> its day in this computer's time ('YYYY-MM-DD'), as the sheet titles and the top bar print it; a
// plain 'YYYY-MM-DD' is that day as written (read as a timestamp it would be UTC midnight, the day before west of
// Greenwich); anything unreadable is ''
function eng_localDay(iso) {
  if (typeof iso !== 'string' || !iso) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const t = Date.parse(iso);
  if (isNaN(t)) return '';
  return SP.localDay(new Date(t));
}
function eng_fyName(b) { return SP.apLabel(b.ap) + ' ' + SP.fyText(b.fy); }
function eng_dollars(c) { return '$' + SP.fmtM(c) + 'M'; }
function eng_rowsWord(n) { return SP.fmtInt(n) + (n === 1 ? ' row' : ' rows'); }
// '$0.00M' for zero inside a sentence (SP.fmtMText), where '$-M' would read as a figure left out
function eng_dollarsT(c) { return '$' + SP.fmtMText(c) + 'M'; }
// 'A', 'A and B', 'A, B and C'
function eng_and(list) { return list.length > 1 ? list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1] : list.join(''); }

// ---------------------------------------------------------------------------------------------------------------
// §14 THE BAE REPORT OF BUDGETS: Approved and Authorized by budget and FY, beside the CCaR pull (Brad, 10 Nov 2026).
// A stored report row is {c:[name, fy, approvedCents, authorizedCents], x, src:[file, sheet, rowNo], bad?} (§14.1). Like a
// pull row it is derived again on every build (SP.baeDerive), so a rule fixed later reaches a report already saved.
// ---------------------------------------------------------------------------------------------------------------
const ENG_BUDGET_COL = SP.RAW_HEADERS.indexOf('Budget');
// §14.6 the BAE Report sheet's Counted column: 'Yes', or the first reason a row counts nowhere, in §4.3's order. §15.3: a
// FY2025 OBBBA row comes after Before the first FY and before Switch off, as its condition does in §4.3.
const ENG_BAE_WHY = Object.freeze({ bad: 'Could not be read', flyaway: 'Flyaway (production)', noap: 'Names no appropriation',
  first: 'Before the first FY', obbba: SP.OBBBA_WHY, off: 'Switch off', yes: 'Yes' });
SP.BAE_COUNTED_WHY = ENG_BAE_WHY;
// §16.2 the BAE Report sheet's PMO column for a counting row whose budget no PMO takes a share of
const ENG_NO_PLAN_EVENT = 'No plan event uses it';
// the word Flyaway, in any case, as every name rule of §3 is read: aircraft production, never sustainment (rule 1)
const ENG_FLYAWAY = /\bflyaway\b/i;
// A budget's service and lane are the pull's own (§14.2): read through SP.deriveRow on a row holding only that Budget,
// so the override and the rules a budget's pull rows go by are the very function its report row goes by, never a copy
// that could drift from it. An override set for a budget then moves its pull rows and its report row together.
function eng_svcLaneOf(name, settings) {
  const c = new Array(SP.RAW_HEADERS.length).fill('');
  c[ENG_BUDGET_COL] = name;
  const d = SP.deriveRow({ c, x: {} }, settings);
  return { svc: d.svc, lane: d.lane };
}
// §14.2 the PMOs a budget's last word is compared with, in this order: SP.PMO_ORDER's, as the list writes them, then every
// other PMO named on any row of the four pulls (whatever its FY, whether it reads and whatever the switches show, so no
// switch can move a budget to another PMO), in §4.4's order, named by the spelling most of its rows use.
//   allSpell: PMO key -> spellings, over every row of the four pulls in row order (or null). -> [{key, label, code}]
function eng_pmoIndex(allSpell) {
  const idx = SP.PMO_ORDER.map(l => ({ key: SP.normKey(l), label: l, code: SP.pmoCode(l) }));
  const others = [];
  if (allSpell) for (const [k, sp] of allSpell) if (k !== '' && !ENG_PMO_RANK.has(k)) others.push({ key: k, label: eng_major(sp, ENG_BLANK.pmo) });
  others.sort(eng_pmoSort);
  for (const o of others) idx.push({ key: o.key, label: o.label, code: SP.pmoCode(o.label) });
  return idx;
}
// the last word of the trimmed name against each code, without case: the first PMO whose code it is, else '' (no PMO).
// A name with no word has no PMO, even beside a PMO whose code is empty.
function eng_budgetPmoKey(name, idx) {
  const w = String(name ?? '').trim().split(/\s+/);
  const last = w[w.length - 1].toLowerCase();
  if (last === '') return '';
  for (const p of idx) if (String(p.code).toLowerCase() === last) return p.key;
  return '';
}
// §14.2 the budget's PMO, as a PMO KEY (its normKey, as pmos[].pmo and a pull row's k.pmo are), '' for (no PMO). `model`
// is a model built with a report (its bae.pmoIndex) or such an index itself; with neither, only SP.PMO_ORDER's codes are
// known, so a budget ending in the code of a PMO only the pull names reads as (no PMO).
SP.budgetPmo = function budgetPmo(name, model) {
  const idx = Array.isArray(model) ? model : model && model.bae && Array.isArray(model.bae.pmoIndex) ? model.bae.pmoIndex : eng_pmoIndex(null);
  return eng_budgetPmoKey(name, idx);
};
// §14.2 a report row as the rules read it. `model` is as for SP.budgetPmo. readable: its name, FY and both amounts read
// (§14.1); a row a saved file damaged (an amount that is not whole cents, say) is unreadable rather than a guess.
// flexCol: SP.baeFlex02Col of the row's report (its Budget Flex 02 column, §17.1); absent, it is found among the row's own
// columns, which are the report's headers in the file's order.
SP.baeDerive = function baeDerive(row, settings, model, flexCol) {
  const c = row && Array.isArray(row.c) ? row.c : [];
  const name = eng_txt(c[0]).trim();
  const fy = Number.isInteger(c[1]) ? c[1] : null;
  const approved = Number.isSafeInteger(c[2]) ? c[2] : null, authorized = Number.isSafeInteger(c[3]) ? c[3] : null;
  const bad = row && Array.isArray(row.bad) && row.bad.length ? row.bad : null;
  const ap = name !== '' ? SP.apOfBudget(name) : null;           // the §3 Budget rule alone: a report has no sheet to place it
  // §15.3, §17.1: FY2025 O&M OBBBA funding is its own scope, after Flyaway and naming no appropriation: it never counts and
  // never makes a block covered. Like the others it is read off the row alone (its name, its FY, its appropriation and its
  // Budget Flex 02 cell), so it is what a row IS, whatever First FY.
  const ob = SP.isObbba25(name, fy, ap, SP.baeFlex02(row, flexCol));
  const scope = ENG_FLYAWAY.test(name) ? 'flyaway' : !ap ? 'noap' : ob ? 'obbba' : 'in';
  const sl = eng_svcLaneOf(name, settings);
  const src = row && Array.isArray(row.src) ? row.src : null;
  const x = { name, key: SP.normKey(name), fy, approved, authorized, ap, scope, svc: sl.svc, lane: sl.lane, pmo: SP.budgetPmo(name, model),
    bad, readable: !bad && name !== '' && fy !== null && approved !== null && authorized !== null,
    rowNo: src && Number.isInteger(src[2]) ? src[2] : null, src };
  // §17.2 how it was marked, on a row of that scope only (so a report with none derives as before): 'name' when its name holds
  // the word, whatever its Budget Flex 02 says, else 'flex02'
  if (scope === 'obbba') x.obbbaBy = SP.obbbaWord(name) ? 'name' : 'flex02';
  return x;
};
// §17.3 a report row's Counted words: the reason ENG_BAE_WHY gives for its key, and for a FY2025 O&M OBBBA row marked in
// its Budget Flex 02 and not its name, that it was marked so
function eng_baeWhyText(why, x) {
  return why === 'obbba' && x.obbbaBy === 'flex02' ? SP.OBBBA_WHY_FLEX02 : ENG_BAE_WHY[why];
}
// whether a Counted reason is FY2025 O&M OBBBA funding's, marked either way
function eng_isObWhy(why) { return why === ENG_BAE_WHY.obbba || why === SP.OBBBA_WHY_FLEX02; }
// §14.2 why a report row counts or not: the first reason in §4.3's order, as a key of ENG_BAE_WHY ('bad', 'flyaway', 'noap',
// 'first', 'obbba', 'off', or 'yes' when it counts). V is eng_view's. The one judgement the model makes of each row and the
// import's message counts by (SP.baeTally), so the two never count different rows. A FY2025 OBBBA row under a First FY
// after 2025 is before the First FY (§15.2: each row is set aside for the first condition it fails).
function eng_baeWhyKey(x, firstFY, V) {
  if (!x.readable) return 'bad';
  if (x.scope === 'flyaway') return 'flyaway';
  if (x.scope === 'noap') return 'noap';
  if (x.fy < firstFY) return 'first';
  if (x.scope === 'obbba') return 'obbba';
  if (!V.svc.has(x.svc) || !V.lane.has(x.lane)) return 'off';
  return 'yes';
}
// §14.7 a report's rows by why each counts or not, under these settings (First FY, the budget table) and switches: what the
// import's message names. The message gave rows READ and the money of the whole report, Flyaway, RDT&E and the years
// before First FY included, so its headline Approved matched nothing a stoplight table shows (review I4-6).
//   -> {rows, yes, bad, flyaway, noap, first, obbba, off, firstFY}
SP.baeTally = function baeTally(bae, settings, view) {
  const S = eng_settings(settings, false), V = eng_view(view);
  const t = { rows: 0, yes: 0, bad: 0, flyaway: 0, noap: 0, first: 0, obbba: 0, off: 0, firstFY: S.firstFY };
  const B = eng_baeOf(eng_keepBae(bae, settings).bae);
  if (!B) return t;
  const fc = SP.baeFlex02Col(B);
  for (const row of B.rows) { t.rows++; t[eng_baeWhyKey(SP.baeDerive(row, settings, undefined, fc), S.firstFY, V)]++; }
  return t;
};
// the report a build is given, or null: a value that is not a report (no list of rows) is no report, as a pull that is
// not one is no pull, so a damaged state never half-applies one
// §23 AN APPROPRIATION'S YEAR LEFT OUT ENTIRELY (Brad, 13 Nov 2026: "No FY2025 O&M data should be shown or included … It is
// considered active but I don't want it visible and confusing people"). settings.leftOut is a list of 'ap|fy' (absent: O&M
// FY2025, SP.LEFT_OUT_DEFAULT). A CCaR pull row of that appropriation's pull and FY, and a BAE report row whose budget is
// that appropriation's and whose FY is that year, are taken out HERE, at the door of every function that reads rows, so
// nothing worked out after it (a figure, a block, a list, a note, a picture, a sheet, a comparison) can hold one. The rows
// stay in the saved file untouched. A row whose FY does not read is kept: it is unreadable, and reported as such.
SP.LEFT_OUT_DEFAULT = ['om|2025'];
SP.leftOutOf = function leftOutOf(settings) {
  const l = settings && typeof settings === 'object' && Array.isArray(settings.leftOut) ? settings.leftOut : SP.LEFT_OUT_DEFAULT;
  return new Set(l.filter(x => typeof x === 'string' && /^[a-z]+\|\d{4}$/.test(x)));
};
// §24 A PLAN EVENT OF $0.00 IS LEFT OUT (Brad, 13 Nov 2026: "exclude any plan events that have a $0.00 value. Those are there
// as placeholders in our system … Just creates confusion"). A CCaR pull row of an identified appropriation whose Amount
// reads as exactly zero is taken out at the same door as §23's rows, after them, so no list, count, block, tab, requirement or
// sheet holds a placeholder. It adds nothing to any dollar figure, so no dollar moves. A row whose Amount does not read is
// kept (it is unreadable, and reported as such). settings.keepZero === true keeps them (absent: SP.KEEP_ZERO_DEFAULT).
SP.KEEP_ZERO_DEFAULT = false;
SP.keepZeroOf = function keepZeroOf(settings) {
  return settings && typeof settings === 'object' && typeof settings.keepZero === 'boolean' ? settings.keepZero : SP.KEEP_ZERO_DEFAULT === true;
};
// -> {pulls, out: {'ap|fy': rows}, zero: {ap: rows}}: pulls is the one given when nothing is left out of it. seen, when given
// (a Map), keeps each row as it was read here, so SP.buildModel reads a row once, not twice (§98)
function eng_keepPulls(pulls, settings, seen) {
  const L = SP.leftOutOf(settings), out = {}, zero = {}, dropZero = !SP.keepZeroOf(settings);
  if ((!L.size && !dropZero) || !pulls || typeof pulls !== 'object') return { pulls, out, zero };
  let kept = pulls;
  const lAps = new Set([...L].map(k => k.slice(0, k.indexOf('|'))));
  for (const ap of ENG_AP_IDS) {
    const p = pulls[ap];
    if (!p || !Array.isArray(p.rows) || (!dropZero && !lAps.has(ap))) continue;
    const rows = p.rows.filter(row => { const d = SP.deriveRow(row, settings), fy = d.fy, k = ap + '|' + fy;
      if (seen) seen.set(row, d);
      if (Number.isInteger(fy) && L.has(k)) { out[k] = (out[k] || 0) + 1; return false; }
      if (dropZero && !d.bad && d.cents === 0) { zero[ap] = (zero[ap] || 0) + 1; return false; }
      return true; });
    if (rows.length !== p.rows.length) { if (kept === pulls) kept = Object.assign({}, pulls); kept[ap] = Object.assign({}, p, { rows }); }
  }
  return { pulls: kept, out, zero };
}
function eng_keepBae(bae, settings) {
  const L = SP.leftOutOf(settings), out = {}, sum = { approved: 0, authorized: 0 };     // sum: of the readable rows taken out, for the total row's check
  if (!L.size || !eng_baeOf(bae)) return { bae, out, sum };
  const rows = bae.rows.filter(row => { const c = row && Array.isArray(row.c) ? row.c : [], name = eng_txt(c[0]).trim(), ap = name !== '' ? SP.apOfBudget(name) : null,
    k = ap + '|' + c[1];
    if (ap && Number.isInteger(c[1]) && L.has(k)) { out[k] = (out[k] || 0) + 1;
      if (!(Array.isArray(row.bad) && row.bad.length) && Number.isSafeInteger(c[2]) && Number.isSafeInteger(c[3])) { sum.approved += c[2]; sum.authorized += c[3]; }
      return false; } return true; });
  return { bae: rows.length === bae.rows.length ? bae : Object.assign({}, bae, { rows }), out, sum };
}
// the pulls and the report as every reader of rows outside the model takes them (the workbook's raw sheets and its BAE
// Report sheet): the same rows the model was worked out from
SP.keepYears = function keepYears(pulls, bae, settings) {
  return { pulls: eng_keepPulls(pulls, settings).pulls, bae: eng_keepBae(bae, settings).bae };
};
function eng_baeOf(bae) {
  return bae && typeof bae === 'object' && !Array.isArray(bae) && Array.isArray(bae.rows) ? bae : null;
}
// what a report is called in a sentence: its date from the file name, else the day it was imported, in this computer's time
SP.baeWhen = function baeWhen(bae) {
  if (!bae || typeof bae !== 'object') return null;
  if (typeof bae.stamp === 'string' && bae.stamp) return bae.stamp;
  return eng_localDay(bae.importedAt) || null;
};
function eng_sumOf(list, f) { let s = 0; for (const x of list) s += x[f]; return s; }
// Unobligated, Obl %, Delta and Status against Approved (rule 3), once Approved (or a PMO row's Obligated) has changed
function eng_againstApproved(b) {
  b.unobligated = b.approved - b.obligated;
  b.oblPct = b.approved !== 0 ? b.obligated / b.approved : null;
  b.delta = b.oblPct !== null && b.goal !== null ? b.oblPct - b.goal : null;
  b.status = SP.statusOf(b.oblPct, b.goal);
}
// §14.3 a block with a report loaded. b holds §4.5's figures over its counted rows: `planned` keeps their sum, and the
// slide, the per-column figures and the tree stay on them (rule 6), so they are left as §4.5 worked them out. Approved,
// Authorized and what they feed are the report's where it covers the block.
//   rep: the block's counting report rows; cov: covered; auth: {entered, cents}
function eng_baeBlock(b, rep, cov, auth) {
  const planned = b.approved;
  b.planned = planned;
  b.covered = cov;
  b.slide = { basis: planned, oblPct: b.oblPct, goal: b.goal, delta: b.delta, status: b.status };
  b.approved = cov ? eng_sumOf(rep, 'approved') : planned;
  b.approvedSrc = cov ? 'report' : 'plan';
  // what the report holds for the block, whether or not a typed figure wins over it (the Settings table shows both)
  b.reportAuthorized = cov ? eng_sumOf(rep, 'authorized') : null;
  if (auth.entered) { b.authorized = auth.cents; b.authorizedSrc = 'entered'; }
  else if (cov) { b.authorized = b.reportAuthorized; b.authorizedSrc = 'report'; }
  else { b.authorized = b.approved; b.authorizedSrc = 'approved'; }
  eng_againstApproved(b);
  b.planShort = cov && b.approved > 0 && 2 * planned < b.approved;
  // ‡ on every entered figure with a report loaded, whatever the switches (Brad, answer 8: "marked as entered"). Line 2 then
  // says Authorized is the BAE report's, so an entered figure left unmarked with every switch on read as the report's: a
  // typed $398.77M printed where the report says $520.28M (review I4-4). With no report, ‡ stays §8's (a switch off).
  b.marks = { sect: !cov, dagger: b.authorizedSrc === 'approved', ddagger: !!auth.entered };
}
// §16.1 a PMO's row in a block with a report loaded (Brad, 11 Nov 2026: "PMO tab should be based on Plan Event entries. The BAE
// budget assigned to that plan event should matrix over to populate the approved and authorized amounts"). pb holds §4.5's
// figures over the PMO's rows by their PMO column: the detail its tab lists below the table (tree, columns, Not Allocated,
// the totals band), and those stay, on the plan. Where the report covers the block, Approved and Authorized are the PMO's
// shares of the report's budgets its plan events use (SP.splitByPlan, by its CCaR plan on each), and Obligated stays its
// own executed rows by the PMO column: the tree's Obligated. A typed Authorized is for the whole block and is never split:
// the row keeps the report's share. Elsewhere the row is §4.6's, Authorized = Approved (†).
// This replaces rules 4 and 7 (§14.4), which read a PMO off a budget's NAME: a budget's last word no longer moves a dollar.
// §14.3 KEEPS A COVERED BLOCK'S PULL ROWS WHATEVER THEIR BUDGET (planned and Obligated are §4.5's), while its Approved is
// the report's sustainment budgets alone. So money on a budget the report's Approved can never hold sits on one side of
// Obl % only: a Flyaway budget (aircraft production, rule 1), one whose name places it in no appropriation (counted here
// by the sheet it came on), and a row with no Budget at all (the report has no row without a name). It is not a figure to
// change, but a difference to name: a Full Fund block read Obl % 280%, On track, against an Approved that left out the
// very production money its Obligated counted, and nothing on any page said why (review M4-6).
//   -> 'flyaway' | 'noap' | 'blank' | null (null: the report's own rules can count a row of that budget)
function eng_offKind(budget) {
  const s = eng_txt(budget).trim();
  if (s === '') return 'blank';
  if (ENG_FLYAWAY.test(s)) return 'flyaway';
  return SP.apOfBudget(s) ? null : 'noap';
}
// a covered block's counted pull rows on such budgets, one entry per budget (its first spelling, in row order) with its
// rows, plan and obligated dollars: {planned, obligated, budgets:[{key, name, kind, rows, planned, obligated}]}, or null
// when none carries a dollar. Every row with no Budget is one entry (key and name '').
function eng_offReport(rows, kindOf) {
  const by = new Map();
  for (const r of rows) {
    const kind = kindOf(r.d.budget);
    if (!kind) continue;
    const key = SP.normKey(r.d.budget);
    if (!by.has(key)) by.set(key, { key, name: eng_txt(r.d.budget).trim(), kind, rows: 0, planned: 0, obligated: 0 });
    const t = by.get(key);
    t.rows++; t.planned += r.cents;
    if (r.d.status === 'exec') t.obligated += r.cents;
  }
  const budgets = [...by.values()].filter(t => t.planned !== 0 || t.obligated !== 0);
  return budgets.length ? { planned: eng_sumOf(budgets, 'planned'), obligated: eng_sumOf(budgets, 'obligated'), budgets } : null;
}
// how a sentence names such budgets: '1 Flyaway (production) budget and 2 budgets that name no appropriation'; the rows
// with no Budget are counted as rows, since they are no budget
const ENG_OFF_WORD = { flyaway: ['Flyaway (production) budget', 'Flyaway (production) budgets'],
  noap: ['budget that names no appropriation', 'budgets that name no appropriation'], blank: ['row with no Budget', 'rows with no Budget'] };
SP.OFF_REPORT_KIND = Object.freeze({ flyaway: 'Flyaway (production)', noap: 'Names no appropriation', blank: 'No Budget' });
function eng_offWords(budgets) {
  const out = [];
  for (const k of ['flyaway', 'noap', 'blank']) {
    const of = budgets.filter(t => t.kind === k), n = k === 'blank' ? eng_sumOf(of, 'rows') : of.length;
    if (n) out.push(SP.fmtInt(n) + ' ' + ENG_OFF_WORD[k][n === 1 ? 0 : 1]);
  }
  return eng_and(out);
}
function eng_baePmo(pb, cov, share) {
  const planned = pb.approved;
  pb.planned = planned;
  pb.covered = cov;
  pb.slide = { basis: planned, oblPct: pb.oblPct, goal: pb.goal, delta: pb.delta, status: pb.status };
  if (cov) {
    pb.approved = share.approved;
    pb.authorized = share.authorized;
    eng_againstApproved(pb);                 // Obligated is §4.5's over the PMO's own rows: the tree's (§16.1)
  }
  pb.approvedSrc = cov ? 'report' : 'plan';
  pb.authorizedSrc = cov ? 'report' : 'approved';
  // 'planEvent' (§16.3), a new word: §14.4's 'budget' is gone, so a check written for the rule replaced cannot pass by name
  pb.basis = cov ? 'planEvent' : 'row';
  pb.sect = !cov;
  pb.marks = { sect: !cov, dagger: !cov, ddagger: false };
}
// §16.1 SHARE ONE AMOUNT AMONG THE PMOs BY THEIR PLAN: whole cents, by largest remainder, so the shares add up to the amount
// EXACTLY. weights[i] is the i-th PMO's weight, in the model's PMO order; a weight that is not a whole number above zero
// counts as 0 (the caller passes max(0, plan)). Each PMO first gets the floor of amount x weight / total; the cents left
// over (fewer than the PMOs) go one each to the largest remainders, a tie to the PMO earlier in the order. A negative
// amount is split as its absolute value and negated, so a negative budget is shared exactly as a positive one is.
// The products are worked in BigInt: a $5B budget against a $5B plan is 2.5e23, far past the 2^53 a Number holds exactly,
// and a share computed in floating point can land a cent on the wrong PMO, or lose one.
//   -> an array of whole cents, one per weight, adding up to amount; or null when no weight is above zero (the budget is
//      UNASSIGNED: on no PMO tab, §16.1) or the amount is not whole cents (nothing that could be shared exactly)
SP.splitByPlan = function splitByPlan(amount, weights) {
  if (!Number.isSafeInteger(amount)) return null;
  const w = (Array.isArray(weights) ? weights : []).map(x => (Number.isSafeInteger(x) && x > 0 ? BigInt(x) : 0n));
  let W = 0n;
  for (const x of w) W += x;
  if (W === 0n) return null;
  const neg = amount < 0, A = BigInt(neg ? -amount : amount);
  const share = w.map(x => A * x / W), rem = w.map(x => A * x % W);
  let left = A;
  for (const x of share) left -= x;
  const order = [];
  for (let i = 0; i < w.length; i++) if (w[i] > 0n) order.push(i);
  order.sort((i, j) => (rem[i] > rem[j] ? -1 : rem[i] < rem[j] ? 1 : i - j));
  for (let k = 0; left > 0n; k++, left--) share[order[k]] += 1n;
  return share.map(x => (x === 0n ? 0 : neg ? -Number(x) : Number(x)));
};
// §16.2 a share of the plan as the BAE Report sheet prints it: a percent to one decimal, rounded half up, worked in whole
// numbers so 62.45% is never 62.4% by a binary fraction. w, W: the PMO's weight and the budget's total (cents, W > 0).
SP.planPct = function planPct(w, W) {
  const a = BigInt(w), b = BigInt(W);
  const t = (2000n * a + b) / (2n * b);
  return String(t / 10n) + '.' + String(t % 10n) + '%';
};
// a total of blocks or rows (§14.3): planned added up, and each mark any of them carries
function eng_baeTot(t, list) {
  t.planned = eng_sumOf(list, 'planned');
  t.marks = { sect: list.some(b => b.marks.sect), dagger: list.some(b => b.marks.dagger), ddagger: list.some(b => b.marks.ddagger) };
  return t;
}

// ---------------------------------------------------------------------------------------------------------------
// THE MODEL (§4.6)
// ---------------------------------------------------------------------------------------------------------------
// bae: the BAE report on screen (SP.state.bae.current), or null/absent. With none, the model is exactly §4's: not one
// field §14 adds is set, so every product, test and saved comparison made before §14 reads it unchanged.
SP.buildModel = function buildModel(pulls, settings, view, bae, opt) {
  const S = eng_settings(settings, true);
  S.specialSet = new Set(S.special);
  const V = eng_view(view);
  const cx = eng_ctx(S);
  const read = new Map(), keptB = eng_keepBae(bae, settings), keptP = eng_keepPulls(pulls, settings, read);     // §23
  const derive = row => read.get(row) || SP.deriveRow(row, settings);   // §98 each row read once a build
  const B = eng_baeOf(keptB.bae);
  pulls = keptP.pulls && typeof keptP.pulls === 'object' ? keptP.pulls : {};
  const rowsByAp = {};
  const excluded = { beforeFirst: { cents: 0, rows: 0, byFy: {}, rowsByFy: {} }, unidentified: { cents: 0, rows: 0 },
    unreadable: { rows: 0 }, obbba: { rows: 0, cents: 0, obligated: 0, blocks: [], budgets: [] } };
  // §15.2 FY2025 OBBBA funding, set aside as a row before First FY is: by (ap, fy) and by budget (its normKey, first
  // spelling, in row order); and every (ap, fy) such a row would have named, readable or not (obGone), whose only pull
  // rows they are when it ends with no block
  const obBlocks = new Map(), obBudgets = new Map(), obGone = new Set();
  // whether any row the predicate names is loaded at all (a pull row of any appropriation, or a report row, read or not,
  // whatever First FY): only then does model.bae.rows carry obbba, so a model with none is the model before §15 (§15.1)
  let obLoaded = false;
  // §17.1 the budgets the loaded report marks as FY2025 O&M OBBBA funding in its Budget Flex 02 (none with no report): a
  // pull row of one is marked by it, so the plan and the report leave out the same money
  // §103 Plan vs Actual builds with no report (its plan is the pull's own rows) and passes the loaded report's marks alone
  const obMarks = opt && opt.obMarks instanceof Set ? opt.obMarks : SP.baeObbbaKeys(B);
  // §17.2 whether any row anywhere holds the word (a pull row's Budget, unidentified rows' too, or a report row's name or
  // Budget Flex 02, read or not, of any FY): only then is model.obbbaElsewhere written, so a plan with none is the model
  // before §17 byte for byte; and the OBBBA money that counts, per (ap, fy), whatever the switches
  let wordLoaded = false;
  const obElse = new Map();
  const elseOf = (ap, fy) => {
    const k = ap + '|' + fy;
    if (!obElse.has(k)) obElse.set(k, { ap, fy, pull: { rows: 0, cents: 0, obligated: 0 }, report: { rows: 0, approved: 0, authorized: 0, byName: 0, byFlex02: 0 } });
    return obElse.get(k);
  };
  const blockRows = new Map();          // 'ap|fy' -> counted rows, in pull order
  const blockOf = new Map();            // 'ap|fy' -> {ap, fy}
  const pmoSpell = new Map();           // PMO key -> spellings over every counted row, in row order (its tab's label)
  const present = { svc: new Set(), lane: new Set() };
  // §14 only (null with no report): every PMO named on any row of the four pulls, as the PMOs a budget's code is read
  // against and a PMO's name where no counted row gives one; each Budget name of the four pulls (its first spelling);
  // every Budget name in any pull, unidentified rows' too (what the report holds that no pull row names); and each
  // Budget name of a counted row (what the pull counts that the report has no row for)
  const allSpell = B ? new Map() : null, pullBudget = B ? new Map() : null, pullKeys = B ? new Set() : null, countedKeys = B ? new Set() : null;
  let showNoDate = false;
  const ensure = (ap, fy) => {
    const key = ap + '|' + fy;
    if (!blockRows.has(key)) { blockRows.set(key, []); blockOf.set(key, { ap, fy }); }
    return blockRows.get(key);
  };
  // Rows count under the appropriation of the pull they are stored in, never re-decided here: an import replaces an
  // appropriation's pull whole (§11), which only holds if a row cannot drift into another appropriation afterwards.
  for (const ap of ENG_AP_IDS) {
    const p = pulls[ap];
    if (!p || !Array.isArray(p.rows)) continue;
    rowsByAp[ap] = p.rows.length;
    for (const row of p.rows) {
      const d = derive(row);
      // §17.1 the predicate, with the row's appropriation (the pull it is stored in) and whether the report marks its budget
      const named = SP.obbbaWord(d.budget), ob = SP.isObbba25(d.budget, d.fy, ap, obMarks.has(SP.normKey(d.budget)));
      if (named) wordLoaded = true;
      if (!obLoaded && ob) obLoaded = true;
      if (B) {
        let sp = allSpell.get(d.k.pmo);
        if (!sp) allSpell.set(d.k.pmo, (sp = new Map()));
        eng_tally(sp, eng_txt(d.pmo));
        const bk = SP.normKey(d.budget);
        if (!pullBudget.has(bk)) pullBudget.set(bk, eng_txt(d.budget));
        pullKeys.add(bk);
      }
      if (!eng_readable(d)) {
        excluded.unreadable.rows++;
        // a row whose FY reads still names its block: a block does not vanish because its one row's amount is damaged.
        // §15.2: except FY2025 OBBBA funding, which would be left out if it read, so names no block, as a row before
        // First FY names none
        if (Number.isInteger(d.fy) && d.fy >= S.firstFY) {
          if (ob) obGone.add(ap + '|' + d.fy);
          else ensure(ap, d.fy);
        }
        continue;
      }
      if (d.fy < S.firstFY) {
        const b = excluded.beforeFirst, k = String(d.fy);
        b.cents += d.cents; b.rows++;
        b.byFy[k] = (b.byFy[k] || 0) + d.cents; b.rowsByFy[k] = (b.rowsByFy[k] || 0) + 1;
        continue;
      }
      // §4.3 condition 4 (§15.2, §17.1), after condition 3: counted in no figure, block or list, whatever the switches show
      if (ob) {
        const key = ap + '|' + d.fy, obl = d.status === 'exec' ? d.cents : 0;
        obGone.add(key);
        const o = excluded.obbba;
        o.rows++; o.cents += d.cents; o.obligated += obl;
        let t = obBlocks.get(key);
        if (!t) obBlocks.set(key, (t = { ap, fy: d.fy, rows: 0, cents: 0, obligated: 0 }));
        t.rows++; t.cents += d.cents; t.obligated += obl;
        const bk = SP.normKey(d.budget);
        let u = obBudgets.get(bk);
        // §17.2 how the budget is marked: by its own name, or by the report's Budget Flex 02 (every row of one normKey alike)
        if (!u) obBudgets.set(bk, (u = { key: bk, name: eng_txt(d.budget).trim(), ap, by: named ? 'name' : 'report', rows: 0, cents: 0, obligated: 0 }));
        u.rows++; u.cents += d.cents; u.obligated += obl;
        continue;
      }
      // §17.2 OBBBA money of another appropriation, FY2025: it counts like any other money, and is listed as such. Read and
      // of First FY or later, as the rows the rule leaves out are, whatever the switches show.
      if (SP.isObbbaElsewhere(d.budget, d.fy, ap)) {
        const e = elseOf(ap, d.fy).pull;
        e.rows++; e.cents += d.cents; e.obligated += d.status === 'exec' ? d.cents : 0;
      }
      const list = ensure(ap, d.fy);
      present.svc.add(d.svc); present.lane.add(d.lane);
      if (!eng_shows(V, d)) continue;    // §4.3: the switches, the only filter there is
      const r = { d, cents: d.cents, col: eng_colOf(d.date, cx) };
      if (r.col === ENG_NODATE) showNoDate = true;
      list.push(r);
      let sp = pmoSpell.get(d.k.pmo);
      if (!sp) pmoSpell.set(d.k.pmo, (sp = new Map()));
      eng_tally(sp, eng_txt(d.pmo));
      // a Flyaway budget is aircraft production, never sustainment, so no report row is owed for it (rule 1)
      if (B && !ENG_FLYAWAY.test(eng_txt(d.budget))) countedKeys.add(SP.normKey(d.budget));
    }
  }
  const un = pulls.unidentified;
  if (un && Array.isArray(un.rows)) {
    rowsByAp.unidentified = un.rows.length;
    for (const row of un.rows) {
      const d = derive(row);
      // a row whose appropriation is not identified is never O&M, so never left out by the rule (§17.1); it can hold the word
      if (SP.obbbaWord(d.budget)) wordLoaded = true;
      if (B) pullKeys.add(SP.normKey(d.budget));
      if (!eng_readable(d)) excluded.unreadable.rows++;
      else { excluded.unidentified.cents += d.cents; excluded.unidentified.rows++; }
    }
  }
  // §15.2: blocks in model order (appropriation order then FY), budgets in row order; and the (ap, fy) such rows would
  // have named that have no block, whatever the switches (a block never depends on them)
  const obRank = (x, y) => ENG_AP_IDS.indexOf(x.ap) - ENG_AP_IDS.indexOf(y.ap) || x.fy - y.fy;
  excluded.obbba.blocks = [...obBlocks.values()].sort(obRank);
  excluded.obbba.budgets = [...obBudgets.values()];
  const obbbaNoBlock = [...obGone].filter(k => !blockOf.has(k)).map(k => { const i = k.indexOf('|'); return { ap: k.slice(0, i), fy: Number(k.slice(i + 1)) }; })
    .sort(obRank);
  // §14.2 THE REPORT'S ROWS, each derived and judged once, in file order. A report row counts when it reads, is a
  // sustainment budget (scope 'in'), is of firstFY or later, and the switches show its service and lane: the switches
  // reach it as they reach a pull row. So such a row makes its service's switch exist (§9) as a pull row does, or a
  // switch left off on another plan could hide its money with no box on screen to turn it back on (review S2).
  let R = null, idx = null;
  const covered = new Set(), repBy = new Map();   // 'ap|fy' covered whatever the switches; 'ap|fy' -> counting report rows
  if (B) {
    idx = eng_pmoIndex(allSpell);
    const fc = SP.baeFlex02Col(B);
    R = B.rows.map(row => {
      const x = SP.baeDerive(row, settings, idx, fc);
      const fx = SP.baeFlex02(row, fc);
      if (SP.obbbaWord(x.name) || SP.obbbaWord(fx)) wordLoaded = true;
      if (!obLoaded && SP.isObbba25(x.name, x.fy, x.ap, fx)) obLoaded = true;
      const why = eng_baeWhyKey(x, S.firstFY, V);
      x.counts = why === 'yes'; x.why = eng_baeWhyText(why, x);
      // §17.2 OBBBA money of another appropriation, FY2025, in the report: a sustainment budget's readable row of First FY
      // or later, whatever the switches show; marked by its name, else by its Budget Flex 02
      if (x.readable && x.scope === 'in' && x.fy >= S.firstFY && SP.isObbbaElsewhere(x.name, x.fy, x.ap, fx)) {
        const e = elseOf(x.ap, x.fy).report;
        e.rows++; e.approved += x.approved; e.authorized += x.authorized;
        if (SP.obbbaWord(x.name)) e.byName++; else e.byFlex02++;
      }
      // §15.3: FY2025 OBBBA funding never makes a block covered, as Flyaway never does
      if (why === 'bad' || why === 'flyaway' || why === 'noap' || why === 'obbba') return x;
      const key = x.ap + '|' + x.fy;
      covered.add(key);                                 // §14.3: covered whatever the switches show
      if (why === 'first') return x;
      present.svc.add(x.svc); present.lane.add(x.lane);
      if (why === 'off') return x;
      if (!repBy.has(key)) repBy.set(key, []);
      repBy.get(key).push(x);
      return x;
    });
  }
  const shown = eng_shown(V, present);
  // a Budget's PMO by its name's last word (§14.2), one reading per distinct Budget text: information only since §16
  // (model.bae.pullBudgetPmo), no figure reads it
  const bpCache = new Map();
  const bpmoOf = name => { const s = eng_txt(name); let k = bpCache.get(s); if (k === undefined) bpCache.set(s, (k = eng_budgetPmoKey(s, idx))); return k; };
  const okCache = new Map();
  const offKindOf = name => { const s = eng_txt(name); let k = okCache.get(s); if (k === undefined) okCache.set(s, (k = eng_offKind(s))); return k; };
  // a PMO's name: the spelling most of its counted rows use. A PMO named on no counted row (a budget's last word, §14.2,
  // read for information only) is named as the pull names it on any row, else as SP.PMO_ORDER writes it.
  const pmoLabel = pk => {
    if (pmoSpell.has(pk)) return eng_major(pmoSpell.get(pk), ENG_BLANK.pmo);
    if (allSpell && allSpell.has(pk)) return eng_major(allSpell.get(pk), ENG_BLANK.pmo);
    return SP.PMO_ORDER.find(x => SP.normKey(x) === pk) || ENG_BLANK.pmo;
  };
  // the model's PMO order (model.pmos is sorted so), by key: a tie in a split goes to the PMO earlier in it (§16.1)
  const pmoBefore = (a, b) => eng_pmoSort({ key: a, label: pmoLabel(a) }, { key: b, label: pmoLabel(b) });
  // the blocks, appropriation order then FY
  const keys = [...blockOf.keys()].sort((a, b) => {
    const x = blockOf.get(a), y = blockOf.get(b);
    return ENG_AP_IDS.indexOf(x.ap) - ENG_AP_IDS.indexOf(y.ap) || x.fy - y.fy;
  });
  const blocks = [], pmoBlocks = new Map();   // PMO key -> [PmoBlock]
  // §16.3 each covered block's budgets as they are shared among its PMOs: the split ones (more than one PMO's plan above
  // zero) and the unassigned (none); and every budget's sharing, for the BAE Report sheet's PMO column (§16.2)
  const splitAll = [], unassignedAll = [], shareOf = new Map();   // 'ap|fy' -> budget key -> [{pmo, plan}] | null
  for (const key of keys) {
    const { ap, fy } = blockOf.get(key), rows = blockRows.get(key);
    const entered = eng_own(S.authorized, key) && Number.isSafeInteger(S.authorized[key]);
    const auth = { entered, cents: entered ? S.authorized[key] : 0 };
    const b = eng_block(rows, ap, fy, cx, S, auth);
    const cov = !!B && covered.has(key), rep = cov ? repBy.get(key) || [] : [];
    if (B) {
      eng_baeBlock(b, rep, cov, auth);
      // only where Approved is the report's can the two sides differ (elsewhere Approved IS the plan)
      b.offReport = cov ? eng_offReport(rows, offKindOf) : null;
    }
    blocks.push(b);
    // each PMO's own block: the same figures over only its rows, by the PMO column: exactly the PMOs the block's tree shows
    // (§16.1: a budget's name no longer gives a PMO a row)
    const byPmo = new Map();
    for (const r of rows) {
      let l = byPmo.get(r.d.k.pmo);
      if (!l) byPmo.set(r.d.k.pmo, (l = []));
      l.push(r);
    }
    // §16.1 on a covered block: each PMO's plan on each budget (its counted rows by the PMO column and the Budget's
    // normKey), and the report's Approved and Authorized of each budget, shared among the PMOs by that plan
    const share = new Map(), offPmo = new Map();
    if (cov) {
      const pks = [...byPmo.keys()].sort(pmoBefore);
      for (const pk of pks) share.set(pk, { approved: 0, authorized: 0 });
      const plan = new Map();                       // budget key -> PMO key -> cents
      for (const r of rows) {
        const bk = SP.normKey(r.d.budget);
        let m = plan.get(bk);
        if (!m) plan.set(bk, (m = new Map()));
        m.set(r.d.k.pmo, (m.get(r.d.k.pmo) || 0) + r.cents);
        // §16.1 offObligated: the part of a PMO's own Obligated on budgets the report's Approved can never hold
        if (r.d.status === 'exec' && offKindOf(r.d.budget)) offPmo.set(r.d.k.pmo, (offPmo.get(r.d.k.pmo) || 0) + r.cents);
      }
      const rb = new Map();                         // budget key -> {key, name, approved, authorized}: the report's, in file order
      for (const x of rep) {
        let t = rb.get(x.key);
        if (!t) rb.set(x.key, (t = { key: x.key, name: x.name, approved: 0, authorized: 0 }));
        t.approved += x.approved; t.authorized += x.authorized;
      }
      const shares = new Map(), split = [], un = [];
      for (const t of rb.values()) {
        const m = plan.get(t.key);
        const weights = pks.map(pk => Math.max(0, (m && m.get(pk)) || 0));
        const sa = SP.splitByPlan(t.approved, weights), su = SP.splitByPlan(t.authorized, weights);
        if (!sa || !su) {
          // no PMO's plan on it is above zero: on no PMO tab, in the Summary, and named (§16.1, §16.2)
          un.push({ key: t.key, name: t.name, approved: t.approved, authorized: t.authorized, why: m ? 'noplan' : 'nopull' });
          shares.set(t.key, null);
          continue;
        }
        const takers = [];
        pks.forEach((pk, i) => {
          const s0 = share.get(pk);
          s0.approved += sa[i]; s0.authorized += su[i];
          if (weights[i] > 0) takers.push({ pmo: pk, rank: i, plan: weights[i], approved: sa[i], authorized: su[i] });
        });
        // largest share first: by plan, which orders the shares the same way (largest remainder never puts a smaller
        // weight's share above a larger one's); a tie in the model's PMO order
        takers.sort((x, y) => y.plan - x.plan || x.rank - y.rank);
        shares.set(t.key, takers.map(x => ({ pmo: x.pmo, plan: x.plan })));
        if (takers.length > 1) {
          split.push({ ap, fy, key: t.key, name: t.name, approved: t.approved, authorized: t.authorized,
            pmos: takers.map(x => ({ pmo: x.pmo, label: pmoLabel(x.pmo), plan: x.plan, approved: x.approved, authorized: x.authorized })) });
        }
      }
      const byName = (x, y) => eng_cmp(x.name, y.name) || eng_cmp(x.key, y.key);
      for (const e of split.sort(byName)) splitAll.push(e);
      if (un.length) {
        un.sort(byName);
        unassignedAll.push({ ap, fy, approved: eng_sumOf(un, 'approved'), authorized: eng_sumOf(un, 'authorized'), budgets: un });
      }
      shareOf.set(key, shares);
    }
    for (const [pk, prs] of byPmo) {
      const pb = eng_block(prs, ap, fy, cx, S, { entered: false, cents: 0 });
      if (B) { eng_baePmo(pb, cov, share.get(pk)); pb.offObligated = offPmo.get(pk) || 0; }
      if (!pmoBlocks.has(pk)) pmoBlocks.set(pk, []);
      pmoBlocks.get(pk).push(pb);
    }
  }
  const naAll = [];
  for (const b of blocks) for (const it of b.na) naAll.push(Object.assign({ ap: b.ap, apLabel: b.apLabel, fy: b.fy, blockKey: b.key }, it));
  const aps = [];
  for (const ap of ENG_AP_IDS) {
    const list = blocks.filter(b => b.ap === ap);
    if (list.length) aps.push({ ap, label: SP.apLabel(ap), blocks: list, total: B ? eng_baeTot(eng_tot(list), list) : eng_tot(list) });
  }
  // the PMOs, in PMO order by the label over every counted row; each with its blocks in v12's PMO-tab order
  const tabOrder = (a, b) => ENG_PMO_TAB_ORDER.indexOf(a.ap) - ENG_PMO_TAB_ORDER.indexOf(b.ap) || a.fy - b.fy;
  const pmos = [];
  for (const [pk, pbs] of pmoBlocks) {
    const label = B ? pmoLabel(pk) : eng_major(pmoSpell.get(pk) || new Map(), ENG_BLANK.pmo);
    pbs.sort(tabOrder);
    pmos.push({ pmo: pk, key: pk, label, code: SP.pmoCode(label), blocks: pbs,
      rows: pbs.map(pb => {
        const row = { ap: pb.ap, apLabel: pb.apLabel, fy: pb.fy, key: pb.key, approved: pb.approved,
          authorized: pb.authorized, obligated: pb.obligated, unobligated: pb.unobligated, unprog: pb.unprog, oblPct: pb.oblPct,
          goal: pb.goal, delta: pb.delta, status: pb.status, execAfterAsOf: pb.execAfterAsOf, execNoDate: pb.execNoDate };
        if (B) Object.assign(row, { planned: pb.planned, covered: pb.covered, approvedSrc: pb.approvedSrc, authorizedSrc: pb.authorizedSrc,
          basis: pb.basis, sect: pb.sect, marks: pb.marks, offObligated: pb.offObligated });
        return row;
      }),
      // with a report, a PMO row's Authorized is the report's where it covers the block, so the total adds Authorized
      total: B ? eng_baeTot(eng_tot(pbs), pbs) : eng_tot(pbs, true) });
  }
  pmos.sort(eng_pmoSort);
  const execAfter = { cents: 0, rows: 0 }, execNoDate = { cents: 0, rows: 0 };
  for (const b of blocks) {
    execAfter.cents += b.execAfterAsOf; execAfter.rows += b.execAfterAsOfRows;
    execNoDate.cents += b.execNoDate; execNoDate.rows += b.execNoDateRows;
  }
  // §4.6 stale: each appropriation shown whose pull was imported before the data-through month ended (its import day,
  // in this computer's time, before the first of the next month). An import made after the month ended can hold all of
  // it; one made during it cannot, and was kept from an earlier import while another appropriation moved Data through
  // on (review BP-3). A pull with no import time says nothing, rather than a guess.
  const stale = [];
  for (const a of aps) {
    const day = eng_localDay(pulls[a.ap] && pulls[a.ap].importedAt);
    if (day && day < cx.asOfNext) stale.push({ ap: a.ap, label: a.label, day });
  }
  const model = {
    asOf: S.asOf, asOfLabel: SP.asOfLabel(S.asOf), E: cx.E, firstFY: S.firstFY, window: { start: cx.wstart, end: cx.wend },
    cols: cx.cols, asOfIndex: cx.asOfIndex, showNoDate, shown, special: S.special,
    present: { services: ENG_ALL_SVC.filter(s => present.svc.has(s)), lanes: ENG_LANES.filter(l => present.lane.has(l)) },
    blocks, aps, pmos, naAll, excluded, execAfterAsOf: execAfter, execNoDate, rowsByAp, stale, obbbaNoBlock,
    // §17.2 the OBBBA money that counts, per (ap, fy) of another appropriation, FY2025, in model order (information only: no
    // figure reads it); written only when some row holds the word, so a plan with none is the model before §17
    ...(wordLoaded ? { obbbaElsewhere: [...obElse.values()].sort((x, y) => ENG_AP_IDS.indexOf(x.ap) - ENG_AP_IDS.indexOf(y.ap) || x.fy - y.fy) } : {}),
    summary: { rows: blocks, total: B ? eng_baeTot(eng_tot(blocks), blocks) : eng_tot(blocks), notes: [] },
  };
  // §23 what was left out entirely, for the Import report's one line: written only when a row was, so a plan with none is
  // the model as it was
  { const ks = [...new Set([...Object.keys(keptP.out), ...Object.keys(keptB.out)])].sort();
    if (ks.length) model.leftOut = ks.map(k => { const i = k.indexOf('|'); return { ap: k.slice(0, i), fy: Number(k.slice(i + 1)), rows: keptP.out[k] || 0, reportRows: keptB.out[k] || 0 }; });
    // §24 the $0.00 plan events left out, per appropriation in model order: written only when there is one
    const zs = ENG_AP_IDS.filter(ap => keptP.zero[ap]);
    if (zs.length) model.zeroOut = zs.map(ap => ({ ap, rows: keptP.zero[ap] })); }
  if (B) model.bae = eng_baeModel(B, R, idx, { leftSum: keptB.sum, S, cx, blocks, pmoLabel, bpmoOf, pullBudget, pullKeys, countedKeys, obbbaNoBlock, obLoaded,
    split: splitAll, unassigned: unassignedAll, shareOf });
  model.summary.notes = eng_notes(model);
  return model;
};

// §14.5 model.bae: the report as the model reads it. Its counts and dollars are over every FY and take no switch (the
// report as a whole); noBlock, planShort and pullOnly follow the switches, as the blocks they speak of do.
//   K: {S, cx, blocks, pmoLabel, bpmoOf, pullBudget (key -> first spelling, four pulls), pullKeys (every pull row's
//       budget key, unidentified rows' too), countedKeys (each counted row's budget key, Flyaway left out),
//       obbbaNoBlock (each (ap, fy) whose only pull rows are FY2025 OBBBA funding, §15.2), obLoaded (any row SP.isObbba25
//       names is loaded, a pull's or the report's, read or not), split and unassigned (§16.3), shareOf ('ap|fy' of each
//       covered block -> budget key -> the PMOs taking a share, [{pmo, plan}] largest first, or null when unassigned)}
function eng_baeModel(B, R, idx, K) {
  const { S, cx, blocks } = K;
  // §16.2 the BAE Report sheet's PMO column: where a counting row's money goes. Each PMO whose plan events take a share of
  // its budget in its block, with its share of the plan, largest first; else "No plan event uses it" (a budget the plan
  // events use with no plan above zero is on no PMO tab either, and §16.2 gives no third wording; the Import report says
  // which of the two it is). Blank on a row that does not count. A counting row of a year the pull has no block for is on
  // no PMO tab, so no plan event uses it there either.
  const goes = x => {
    if (!x.counts) return '';
    const sh = K.shareOf && K.shareOf.get(x.ap + '|' + x.fy), t = sh ? sh.get(x.key) : null;
    if (!t || !t.length) return ENG_NO_PLAN_EVENT;
    let W = 0;
    for (const p of t) W += p.plan;
    return t.map(p => K.pmoLabel(p.pmo) + ' ' + SP.planPct(p.plan, W)).join('; ');
  };
  const good = R.filter(x => x.readable), ins = good.filter(x => x.scope === 'in');
  const rank = ap => ENG_AP_IDS.indexOf(ap);
  const byKey = (a, b) => rank(a.ap) - rank(b.ap) || a.fy - b.fy;
  // in scope, every FY, no switches: Approved and Authorized per (ap, fy), in model order
  const bb = new Map();
  for (const x of ins) {
    const k = x.ap + '|' + x.fy;
    if (!bb.has(k)) bb.set(k, { ap: x.ap, fy: x.fy, approved: 0, authorized: 0 });
    const t = bb.get(k);
    t.approved += x.approved; t.authorized += x.authorized;
  }
  const byBlock = {};
  for (const t of [...bb.values()].sort(byKey)) byBlock[t.ap + '|' + t.fy] = { approved: t.approved, authorized: t.authorized };
  // §14.1 the report's own total row, checked against the rows that read: it is a sum of floating-point dollars, so each
  // figure agrees within $1. A total row whose figure could not be read is not checked (null), and says so.
  const tr = B.total && typeof B.total === 'object' ? B.total : null;
  const totalRow = tr ? { approved: Number.isSafeInteger(tr.approved) ? tr.approved : null,
    authorized: Number.isSafeInteger(tr.authorized) ? tr.authorized : null, rowNo: Number.isInteger(tr.rowNo) ? tr.rowNo : null } : null;
  let total = null;
  if (totalRow && totalRow.approved !== null && totalRow.authorized !== null) {
    // §23: the report's total row adds the rows left out entirely too, so they are added back for this check alone
    const ls = K.leftSum || { approved: 0, authorized: 0 };
    const diff = { approved: totalRow.approved - eng_sumOf(good, 'approved') - ls.approved, authorized: totalRow.authorized - eng_sumOf(good, 'authorized') - ls.authorized };
    total = { ok: Math.abs(diff.approved) <= 100 && Math.abs(diff.authorized) <= 100, diff };
  }
  // an (ap, fy) the report holds counting money for, from firstFY to the execution year, with no block in the pull:
  // named, never added as a block (§14.3)
  const blockKeys = new Set(blocks.map(b => b.key));
  const nb = new Map();
  for (const x of R) {
    if (!x.counts || x.fy > cx.E) continue;
    const k = x.ap + '|' + x.fy;
    if (blockKeys.has(k)) continue;
    if (!nb.has(k)) nb.set(k, { ap: x.ap, fy: x.fy, approved: 0, authorized: 0, money: false });
    const t = nb.get(k);
    t.approved += x.approved; t.authorized += x.authorized;
    if (x.approved !== 0 || x.authorized !== 0) t.money = true;
  }
  // §15.3: one whose pull rows were all FY2025 OBBBA funding would have had a block; it says so (obbba:true), and its money
  // is still not shown. The flag is there only when true, so a model with no such rows is the one before §15.
  const obGone = new Set((K.obbbaNoBlock || []).map(t => t.ap + '|' + t.fy));
  const noBlock = [...nb.values()].filter(t => t.money).sort(byKey).map(t => Object.assign({ ap: t.ap, fy: t.fy, approved: t.approved, authorized: t.authorized },
    obGone.has(t.ap + '|' + t.fy) ? { obbba: true } : {}));
  const reportKeys = new Set(R.filter(x => x.name !== '').map(x => x.key));
  const pullOnly = [...K.countedKeys].filter(k => !reportKeys.has(k)).sort(eng_cmp);
  const reportOnly = [...new Set(ins.filter(x => x.fy >= S.firstFY && x.fy <= cx.E && (x.approved !== 0 || x.authorized !== 0) && !K.pullKeys.has(x.key))
    .map(x => x.key))].sort(eng_cmp);
  const lbl = pk => (pk ? K.pmoLabel(pk) : ENG_BLANK.pmo);
  const budgets = {};
  for (const x of R) {
    if (x.name === '' || eng_own(budgets, x.key)) continue;
    // a budget's scope is its NAME's: 'obbba' belongs to a row (its name and its FY), so a budget whose first row is FY2025
    // OBBBA funding is still a sustainment budget ('in'), as its FY2026 rows are (§15.3)
    budgets[x.key] = { name: x.name, ap: x.ap, scope: x.scope === 'obbba' ? 'in' : x.scope, svc: x.svc, lane: x.lane, pmo: lbl(x.pmo) };
  }
  const pullBudgetPmo = {};
  for (const [k, name] of K.pullBudget) pullBudgetPmo[k] = lbl(K.bpmoOf(name));
  const when = SP.baeWhen(B);
  return {
    present: true, file: eng_txt(B.file), sheet: eng_txt(B.sheet), stamp: typeof B.stamp === 'string' && B.stamp ? B.stamp : null,
    importedAt: typeof B.importedAt === 'string' ? B.importedAt : null, when, of: when ? 'of ' + when : 'with no date recorded',
    // §15.3: the readable rows of FY2025 OBBBA funding, by scope as the others are; there only when such a row is loaded
    // (in a pull or the report), so a plan with none reads as it did before §15
    rows: Object.assign({ in: ins.length, flyaway: good.filter(x => x.scope === 'flyaway').length, noap: good.filter(x => x.scope === 'noap').length,
      bad: R.length - good.length }, K.obLoaded ? { obbba: good.filter(x => x.scope === 'obbba').length } : {}),
    budgetsIn: new Set(ins.map(x => x.key)).size,
    cents: { approved: eng_sumOf(ins, 'approved'), authorized: eng_sumOf(ins, 'authorized') },
    total, totalRow, byBlock,
    uncovered: blocks.filter(b => !b.covered).map(b => ({ ap: b.ap, fy: b.fy })),
    noBlock,
    planShort: blocks.filter(b => b.planShort).map(b => ({ ap: b.ap, fy: b.fy, planned: b.planned, approved: b.approved })),
    // each covered block's counted pull money on budgets the report's Approved can never hold (eng_offKind), in model order;
    // like the blocks it speaks of, it follows the switches
    offReport: blocks.filter(b => b.offReport).map(b => ({ ap: b.ap, fy: b.fy, planned: b.offReport.planned, obligated: b.offReport.obligated,
      budgets: b.offReport.budgets.map(t => Object.assign({}, t)) })),
    // the names as the files spell them, beside the keys: the pull's first spelling, the report's first
    pullOnly, pullOnlyNames: pullOnly.map(k => K.pullBudget.get(k) || k), reportOnly, reportOnlyNames: reportOnly.map(k => budgets[k] ? budgets[k].name : k),
    unreadable: R.filter(x => !x.readable).map(x => ({ rowNo: x.rowNo, name: x.name, fields: eng_baeBadFields(x), bad: x.bad ? x.bad.slice() : [] })),
    counted: R.map(x => [x.rowNo, x.why]),
    // each report row as §14.2 reads it, in file order: what the BAE Report sheet prints after the file's own columns
    derived: R.map(x => ({ rowNo: x.rowNo, name: x.name, key: x.key, fy: x.fy, approved: x.approved, authorized: x.authorized, ap: x.ap,
      apLabel: x.ap ? SP.apLabel(x.ap) : '', scope: x.scope, ...(x.obbbaBy ? { obbbaBy: x.obbbaBy } : {}), svc: x.svc, lane: x.lane, pmo: x.pmo, pmoLabel: lbl(x.pmo),
      readable: x.readable, counts: x.counts, why: x.why, goes: goes(x) })),
    budgets, pullBudgetPmo, pmoIndex: idx,
    // §16.3 how each covered block's budgets are shared among its PMOs by their plan, following the switches as the blocks
    // do: the budgets more than one PMO takes a share of, in model order then name, each PMO largest share first; and the
    // report money on no PMO tab, per covered block that has any
    split: (K.split || []).map(e => Object.assign({}, e, { pmos: e.pmos.map(p => Object.assign({}, p)) })),
    unassigned: (K.unassigned || []).map(u => Object.assign({}, u, { budgets: u.budgets.map(t => Object.assign({}, t)) })),
  };
}
// which of the four a row could not read: 'Budget Name', 'FY', 'Approved', 'Authorized'. The import's own words say why
// (row.bad); these say what, so a list of them can be compared and counted.
function eng_baeBadFields(x) {
  const f = [];
  if (x.name === '') f.push('Budget Name');
  if (x.fy === null) f.push('FY');
  if (x.approved === null) f.push('Approved');
  if (x.authorized === null) f.push('Authorized');
  return f;
}

// §4.6 the Summary's notes, each only when it has something to say.
// Under a switch, a note must not claim more than is true (§4.3: "each product states what it shows when not
// everything is shown"). Two things here do not follow the switches, by their own rules: an entered Authorized (§4.5,
// typed for an appropriation and FY as a whole) and the rows not counted (each is named by the FIRST §4.3 condition it
// fails, and the switches come last). "Every figure counts only these" stood beside both, and with USAF off the
// before-FY2025 note on the real pull still counted every dollar of USAF's FY2024 money (review R3). So the claim names its exceptions, and
// each of those notes says it covers every service and lane.
// §35 A VIEW-ONLY COPY'S WORDS (review: a copy's notes sent its reader to an Import report, Settings and an import it does not
// have). The mark is the store's (SP.isViewOnly); a test that loads the engine without the store reads the keeper's words.
// A copy says who has what it does not: whoever keeps the plan, as its top bar says when its data is old.
function eng_vo() { return typeof SP.isViewOnly === 'function' && SP.isViewOnly() === true; }
// where the rows or budgets a note counts are listed one by one: the keeper's Import report
function eng_seeList() { return eng_vo() ? ' Whoever keeps this plan has the detail.' : ' See the Import report.'; }
function eng_notes(M) {
  const notes = [];
  const filtered = !M.shown.all;
  const every = filtered ? ' This counts every service and lane, whatever the switches show.' : '';
  const authAll = filtered ? M.blocks.filter(b => b.authorizedEntered) : [];
  const bf = M.excluded.beforeFirst, ui = M.excluded.unidentified, ur = M.excluded.unreadable.rows;
  // §15.2 FY2025 OBBBA funding, set aside as money before First FY is (a model built before §15 has none)
  const ob = M.excluded.obbba && M.excluded.obbba.rows ? M.excluded.obbba : null;
  const X = M.bae && M.bae.present ? M.bae : null;
  if (filtered) {
    const ex = [];
    if (authAll.length) ex.push('an entered Authorized (marked ‡)');
    if (bf.rows || ui.rows || ur || ob) ex.push('the notes below on rows not counted');
    // the report's own totals (§14.5 cents: in scope, every FY, no switches) describe the report, not what is shown
    if (X) ex.push('the note below on the BAE report as a whole');
    notes.push(M.shown.text + '. Every figure counts only these' + (ex.length ? ', except ' + eng_and(ex) + ', which cover every service and lane' : '') + '.');
  }
  // a pull kept from an import made before the data-through month ended (review BP-3): Line 2's "Data through" is one
  // month for every row below it, so the rows that cannot reach it are named here, on the Summary, as well as in their
  // own blocks' Obligation % lines
  const stl = Array.isArray(M.stale) ? M.stale : [];
  if (stl.length) {
    const one = stl.length === 1, s0 = stl[0];
    const names = stl.map(s => s.label), list = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];
    notes.push('The ' + list + (one ? ' pull was imported ' + s0.day + ',' : ' pulls were imported') + ' before the end of ' + M.asOfLabel + ', the data-through month'
      + (one ? '' : ' (' + stl.map(s => s.label + ' ' + s.day).join('; ') + ')') + ': ' + (one ? 'its actual obligations stop at that import' : 'their actual obligations stop at those imports') + ', while '
      + (one ? 'its' : 'their') + ' goals and statuses are read at ' + M.asOfLabel + '. '
      + (one ? 'Its Obligation % lines say “actual through the ' + s0.day + ' import”' : 'Their Obligation % lines name the import their actuals stop at')
      + (eng_vo() ? '. Ask whoever keeps this plan for a copy with a newer pull.' : '. Import a newer pull to bring ' + (one ? 'it' : 'them') + ' up to date.'));
  }
  if (X) eng_baeNotes(M, X, notes, every);
  // Unprogrammed money sits in the CCaR plan; with no report, or on a block the report does not cover, that plan IS
  // Approved, while on a covered block Approved is the report's and the plan is what the slide measures (§14.5)
  const up = M.blocks.filter(b => b.unprog !== 0 && !b.covered), upC = M.blocks.filter(b => b.unprog !== 0 && b.covered);
  if (up.length) notes.push('Unprogrammed money is counted in Approved: ' + up.map(b => eng_fyName(b) + ' ' + eng_dollars(b.unprog)).join('; ') + '.');
  if (upC.length) notes.push('Unprogrammed money is counted in the CCaR plan: ' + upC.map(b => eng_fyName(b) + ' ' + eng_dollars(b.unprog)).join('; ') + '.');
  // † : with no report, Authorized not entered; with one, neither entered nor in the report (§14.5)
  const noAuth = X ? M.blocks.filter(b => b.authorizedSrc === 'approved') : M.blocks.filter(b => !b.authorizedEntered);
  if (noAuth.length) {
    notes.push('Authorized was ' + (X ? 'neither entered nor in the BAE report' : 'not entered') + ' for ' + (noAuth.length === M.blocks.length ? 'any block'
      : noAuth.map(eng_fyName).join(', ')) + '; Approved is shown in its place (marked †).');
  }
  if (authAll.length) {
    notes.push('Authorized is entered for an appropriation and FY as a whole, so it counts every service and lane: '
      + authAll.map(eng_fyName).join(', ') + ' ' + (authAll.length === 1 ? 'shows its' : 'show their') + ' entered Authorized (marked ‡) beside an Approved,'
      + ' Obligated and Unobligated that count only the services and lanes shown, and the totals add ' + (authAll.length === 1 ? 'it' : 'them') + ' in.');
  }
  if (bf.rows) {
    const fys = Object.keys(bf.byFy).sort();
    notes.push('Money before ' + SP.fyText(M.firstFY) + ' is not shown: ' + fys.map(k => SP.fyText(k) + ' ' + eng_dollars(bf.byFy[k])
      + ' (' + eng_rowsWord(bf.rowsByFy[k]) + ')').join('; ') + '.' + every);
  }
  // §15.4 after the note on money before First FY, and like it counting every service and lane: the rule comes before the
  // switches in §4.3, so no switch reaches these rows
  if (ob) {
    const nb = ob.budgets.length;
    notes.push(ENG_OBBBA + ' funding is left out of every figure: it is not a reporting year. The CCaR pull holds ' + eng_rowsWord(ob.rows) + ' of it on '
      + SP.fmtInt(nb) + (nb === 1 ? ' budget' : ' budgets') + ' (' + ob.blocks.map(eng_fyName).join(', ') + '), ' + eng_dollarsT(ob.cents) + ' planned, '
      + eng_dollarsT(ob.obligated) + ' of it obligated.' + eng_seeList() + every);
  }
  // one row carries, several carry (review P5-9: "1 row ($0.28M) carry a Budget name"), as the rest of the sentence agrees
  if (ui.rows) notes.push(eng_rowsWord(ui.rows) + ' (' + eng_dollars(ui.cents) + ') ' + (ui.rows === 1 ? 'carries' : 'carry')
    + ' a Budget name that names no appropriation, on a sheet whose name does not name one either; '
    + (ui.rows === 1 ? 'it is' : 'they are') + ' counted nowhere.' + eng_seeList() + every);
  if (ur) notes.push(eng_rowsWord(ur) + ' could not be read (FY or Amount) and ' + (ur === 1 ? 'is' : 'are') + ' counted nowhere.' + eng_seeList() + every);
  const ea = M.execAfterAsOf;
  if (ea.rows) notes.push(eng_rowsWord(ea.rows) + ' marked Actual Execution (' + eng_dollars(ea.cents) + ') ' + (ea.rows === 1 ? 'is' : 'are')
    + ' dated after ' + M.asOfLabel + ', the data-through month; ' + (ea.rows === 1 ? 'it is' : 'they are') + ' counted as obligated.');
  // the other half of why a block's headline Obl % differs from its as-of column: Obligated counts these, and no
  // month can, because they have no date to be placed by
  const nd = M.execNoDate;
  if (nd && nd.rows) notes.push(eng_rowsWord(nd.rows) + ' marked Actual Execution (' + eng_dollars(nd.cents) + ') ' + (nd.rows === 1 ? 'has' : 'have')
    + ' no readable date; ' + (nd.rows === 1 ? 'it is' : 'they are') + ' counted as obligated (Obligated and the Obl % beside it), but in no month’s actual Obligation %,'
    + ' so the headline Obl % and the data-through month’s differ by ' + (nd.rows === 1 ? 'it' : 'them') + '.');
  return notes;
}
// §14.5 the Summary's notes on the BAE report, each only when it applies: the report itself (its date, the budgets in it,
// those left out by kind, and its total row checked), the blocks it has no figure for (§), each block whose CCaR plan is
// under half the report's Approved (rule 5: flagged, never hidden), and the report's money for a year the pull has no
// block for (named, never added as a block).
//   every: the sentence a note ends with when it counts every service and lane while the switches show only some
// §14.5 how a planShort block's plan is said against the report's Approved: a whole percent, as §14.5's example rounds
// it (3.57% is "4%"), except that a block flagged as UNDER half is never said to be 50% of it. A plan from 49.5% up to
// half rounds to 50, and "is 50% of the BAE report's Approved" stood under "under half" (review P4-9); there it is
// "under 50%". Flooring instead would break the example. One wording, for the Summary's note and the Import report.
SP.planShortPct = function planShortPct(planned, approved) {
  const p = Math.round(100 * planned / approved);
  return (p >= 50 && 2 * planned < approved ? 'under 50' : String(p)) + '%';
};
function eng_baeNotes(M, X, notes, every) {
  const r = X.rows;
  const before = X.derived.filter(d => d.why === ENG_BAE_WHY.first).length;
  const out = [];
  if (r.flyaway) out.push(SP.fmtInt(r.flyaway) + ' Flyaway (production) ' + (r.flyaway === 1 ? 'row' : 'rows'));
  if (r.noap) out.push(eng_rowsWord(r.noap) + ' naming no appropriation');
  if (r.bad) out.push(eng_rowsWord(r.bad) + ' that could not be read');
  if (before) out.push(eng_rowsWord(before) + ' before ' + SP.fyText(M.firstFY));
  // §15.3: the rows the rule leaves out (by why, as the rows before First FY are: under a later First FY they are those)
  const obN = X.derived.filter(d => eng_isObWhy(d.why)).length;
  if (obN) out.push(SP.fmtInt(obN) + ' ' + ENG_OBBBA + (obN === 1 ? ' row' : ' rows'));
  let check;
  if (X.total) {
    check = X.total.ok ? 'Its total row agrees with the rows read.'
      : 'Its total row differs from the rows read by ' + SP.fmtUsd(X.total.diff.approved) + ' Approved and ' + SP.fmtUsd(X.total.diff.authorized)
        + ' Authorized;' + (eng_vo() ? ' whoever keeps this plan has the detail.' : ' see the Import report.');
  } else check = X.totalRow ? 'Its total row could not be read, so it was not checked.' : 'It has no total row to check against.';
  notes.push('Approved and Authorized come from the BAE report ' + X.of + (X.file ? ' (' + X.file + ')' : '') + ' wherever it has figures for a block: it holds '
    + eng_rowsWord(r.in) + ' of sustainment budgets (' + SP.fmtInt(X.budgetsIn) + (X.budgetsIn === 1 ? ' budget' : ' budgets') + '), '
    + eng_dollarsT(X.cents.approved) + ' Approved and ' + eng_dollarsT(X.cents.authorized) + ' Authorized over every FY. '
    + (out.length ? 'Counted nowhere: ' + eng_and(out) + '. ' : '') + check + every);
  const unc = M.blocks.filter(b => !b.covered);
  if (unc.length) notes.push('The BAE report has no figure for ' + eng_and(unc.map(eng_fyName)) + ': Approved there is the CCaR plan (marked §).');
  for (const b of M.blocks.filter(x => x.planShort)) {
    notes.push(eng_fyName(b) + ': the CCaR plan (' + eng_dollarsT(b.planned) + ') is ' + SP.planShortPct(b.planned, b.approved) + ' of the BAE report’s Approved ('
      + eng_dollarsT(b.approved) + '); Obl % is measured against the report’s figure.');
  }
  // review M4-6: a covered block's plan and Obligated hold money its Approved leaves out by rule; named, never moved (§14.3)
  for (const o of X.offReport) {
    const b = { ap: o.ap, fy: o.fy };
    notes.push(eng_fyName(b) + ': the CCaR plan counts ' + eng_dollarsT(o.planned) + ' on ' + eng_offWords(o.budgets) + ', which the BAE report’s Approved leaves out'
      + (o.obligated !== 0 ? '; ' + eng_dollarsT(o.obligated) + ' of it is obligated, so Obligated and Obl % count money that Approved does not.'
        : ', so the plan counts money that Approved does not.') + eng_seeList());
  }
  // §16.2 report money on a covered block that no plan event takes is in the Summary and on no PMO tab: said, so the PMO
  // tabs are not read as adding up to the Summary. Its Approved AND its Authorized: named by its Approved alone, the PMO tabs'
  // Authorized fell short of the Summary's by a figure no sentence gave, an out-year budget carrying less Authorized than
  // Approved (review P5-2). And an Authorized typed in Settings is for its block as a whole (§14.4), never shared among PMOs,
  // so where one is typed the PMO tabs' Authorized cannot add up to the Summary's: said too, naming each such block.
  const una = eng_unassignedOf(M, null);
  if (una.length) {
    const typed = M.blocks.filter(b => b.authorizedEntered);
    notes.push('The PMO tabs share each budget’s Approved and Authorized among the PMOs whose plan events use it, by their CCaR plan on it. '
      + una.map(u => eng_fyName(u) + ' ' + eng_dollarsT(u.approved) + ' Approved and ' + eng_dollarsT(u.authorized) + ' Authorized').join('; ')
      + ' of the BAE report’s money is on budgets no plan event uses, so the PMO tabs add up to the Summary less it.'
      + (typed.length ? (eng_vo() ? ' An entered Authorized' : ' An Authorized typed in Settings') + ' (marked ‡: ' + eng_and(typed.map(eng_fyName)) + ') is for its block as a whole and is never shared '
        + 'among the PMOs, so there the PMO tabs’ Authorized need not add up to the Summary’s.' : ''));
  }
  // §15.4: an (ap, fy) whose only pull rows are FY2025 OBBBA funding is said in its own words, in place of these
  const nbo = X.noBlock.filter(t => !t.obbba);
  if (nbo.length) {
    const one = nbo.length === 1;
    notes.push('The BAE report holds money for ' + nbo.map(t => SP.apLabel(t.ap) + ' ' + SP.fyText(t.fy) + ' (' + eng_dollarsT(t.approved) + ' Approved, '
      + eng_dollarsT(t.authorized) + ' Authorized)').join('; ') + ', which the CCaR pull has no rows for: no block is shown for ' + (one ? 'it' : 'them') + '.');
  }
  for (const t of X.noBlock.filter(x => x.obbba)) {
    notes.push(eng_fyName(t) + ' has no block: its only CCaR pull rows are ' + ENG_OBBBA + ' funding, which is left out. The BAE report’s '
      + eng_dollarsT(t.approved) + ' Approved and ' + eng_dollarsT(t.authorized) + ' Authorized for it are not shown.');
  }
}
// §15.4 THE IMPORT REPORT'S SECTION ON FY2025 OBBBA FUNDING (headed SP.OBBBA_HEAD), for the view and the sheet alike:
// each pull budget the rule leaves out, with its appropriation, rows, plan and obligated, their total, and the BAE report's
// rows of it. Shown when any such row is loaded, that is, left out by the rule: under a First FY after 2025 they are
// before the First FY instead, and said so where those are. Dollars are exact (SP.fmtUsd), as the Import report's are.
SP.obbbaLoaded = function obbbaLoaded(M) {
  const ob = M && M.excluded && M.excluded.obbba;
  if (ob && ob.rows > 0) return true;
  return !!(M && M.bae && M.bae.present && Array.isArray(M.bae.derived) && M.bae.derived.some(d => eng_isObWhy(d.why)));
};
// §15.4 whether an (ap, fy) has no block because its only pull rows are FY2025 OBBBA funding (model.obbbaNoBlock, whatever
// the switches): what the BAE report's table by appropriation and FY says of it, on the view and the sheet alike
SP.isObbbaNoBlock = function isObbbaNoBlock(M, key) {
  return !!(M && Array.isArray(M.obbbaNoBlock) && M.obbbaNoBlock.some(t => t.ap + '|' + t.fy === key));
};
// §17.3 the rule as the section states it, and each pull budget the rule leaves out named by how it is marked: by its own
// name, or because the BAE report marks it in its Budget Flex 02; the report's rows of it in two counts, named OBBBA and
// marked in Budget Flex 02 only
// §23 THE IMPORT REPORT'S ONE SECTION ON A YEAR LEFT OUT ENTIRELY, for the view and the sheet alike: the only place the tool
// names it, so the rows a file holds and the rows the tool works from can be reconciled. [] when no row was left out.
SP.LEFT_OUT_HEAD = 'Left out of APEX entirely';
SP.leftOutLines = function leftOutLines(M) {
  const L = M && Array.isArray(M.leftOut) ? M.leftOut : [];
  const n = (x, one, many) => SP.fmtInt(x) + ' ' + (x === 1 ? one : many);
  const Z = M && Array.isArray(M.zeroOut) ? M.zeroOut : [];
  const lines = L.map(l => SP.apLabel(l.ap) + ' ' + SP.fyText(l.fy) + ': ' + n(l.rows, 'CCaR pull row', 'CCaR pull rows')
    + (l.reportRows ? ' and ' + n(l.reportRows, 'BAE report row', 'BAE report rows') : '')
    + '. They are in no figure, block, list, picture or sheet; the files and the saved plan still hold them.');
  // §24: the placeholders, in one line
  if (Z.length) lines.push('Plan events of $0.00 (placeholders): ' + n(Z.reduce((s, z) => s + z.rows, 0), 'CCaR pull row', 'CCaR pull rows') + ' ('
    + Z.map(z => SP.apLabel(z.ap) + ' ' + SP.fmtInt(z.rows)).join(', ') + '). They add nothing to any dollar figure and are in no list, count or sheet; the files and the saved plan still hold them.');
  return lines;
};
SP.obbbaLines = function obbbaLines(M) {
  if (!SP.obbbaLoaded(M)) return [];
  const ob = M.excluded.obbba && M.excluded.obbba.rows > 0 ? M.excluded.obbba : null;
  const L = ['An O&M row whose FY is ' + SP.OBBBA_FY + ' and whose budget name holds the word OBBBA counts in no figure, block, list or picture, whatever '
    + 'the switches show, and so does one the BAE report marks OBBBA in its Budget Flex 02 column: a report row of O&M ' + SP.fyText(SP.OBBBA_FY) + ' so marked, and '
    + 'the CCaR pull’s O&M ' + SP.fyText(SP.OBBBA_FY) + ' rows of its budget. ' + SP.fyText(SP.OBBBA_FY) + ' is not a reporting year; OBBBA funding of every other '
    + 'appropriation counts like any other money (Brad, 11 Nov 2026).'];
  if (!ob) L.push('In the CCaR pulls: none.');
  else {
    const nb = ob.budgets.length;
    L.push('In the CCaR pulls: ' + eng_rowsWord(ob.rows) + ' on ' + SP.fmtInt(nb) + (nb === 1 ? ' budget' : ' budgets') + ' ('
      + ob.blocks.map(eng_fyName).join(', ') + '):');
    for (const t of ob.budgets) {
      L.push('  “' + t.name + '” (' + SP.apLabel(t.ap) + ')' + (t.by === 'report' ? ', marked in the BAE report’s Budget Flex 02' : '') + ': '
        + eng_rowsWord(t.rows) + ', plan ' + SP.fmtUsd(t.cents) + ', obligated ' + SP.fmtUsd(t.obligated) + '.');
    }
    L.push('  Total: ' + eng_rowsWord(ob.rows) + ', plan ' + SP.fmtUsd(ob.cents) + ', obligated ' + SP.fmtUsd(ob.obligated) + '.');
  }
  if (M.bae && M.bae.present) {
    const rr = (Array.isArray(M.bae.derived) ? M.bae.derived : []).filter(d => eng_isObWhy(d.why));
    const byName = rr.filter(d => d.obbbaBy === 'name').length;
    L.push('In the BAE report: ' + (rr.length ? eng_rowsWord(rr.length) + ', Approved ' + SP.fmtUsd(eng_sumOf(rr, 'approved')) + ', Authorized '
      + SP.fmtUsd(eng_sumOf(rr, 'authorized')) + ' (named OBBBA: ' + eng_rowsWord(byName) + '; marked in Budget Flex 02 only: '
      + eng_rowsWord(rr.length - byName) + ').' : 'none.'));
  }
  return L;
};
// §17.3 THE IMPORT REPORT'S LIST OF THE OBBBA MONEY THAT COUNTS (headed SP.OBBBA_ELSEWHERE_HEAD), for the view and the sheet
// alike, from model.obbbaElsewhere: one line per (ap, fy) of another appropriation, FY2025, with the pull's rows and plan,
// and, with a report loaded, the report's rows (named OBBBA, marked in Budget Flex 02 only), Approved and Authorized. []
// when there is none. It is ordinary money, so the Summary says nothing of it (§17.3). byFlex02 counts the rows whose name
// does not hold the word, so it carries the section's own words, "marked in Budget Flex 02 only" (review P6-2): without
// "only", one page named one count two ways, and it read as if it could overlap the named count.
SP.obbbaElsewhereLines = function obbbaElsewhereLines(M) {
  const E = M && Array.isArray(M.obbbaElsewhere) ? M.obbbaElsewhere : [];
  if (!E.length) return [];
  const rep = !!(M.bae && M.bae.present);
  return E.map(e => {
    const p = e.pull, r = e.report;
    return eng_fyName(e) + ': in the CCaR pull, ' + (p.rows ? eng_rowsWord(p.rows) + ', plan ' + SP.fmtUsd(p.cents) : 'none')
      + (rep ? '; in the BAE report, ' + (r.rows ? eng_rowsWord(r.rows) + ' (named OBBBA: ' + eng_rowsWord(r.byName) + '; marked in Budget Flex 02 only: '
        + eng_rowsWord(r.byFlex02) + '), Approved ' + SP.fmtUsd(r.approved) + ', Authorized ' + SP.fmtUsd(r.authorized) : 'none') : '') + '.';
  });
};
// §16.2 the lines under a PMO tab's table with a BAE report loaded, in the one wording the screen and the workbook print:
// what its figures count where the report covers a block (the PMO's plan events, and a budget several PMOs use split by
// their plan), the report money on the blocks it shows that no plan event takes, where Obligated holds money the report's
// Approved leaves out, and that a typed Authorized is never split among PMOs. [] with no report, or for a PMO none of whose
// rows the report covers. §14.4's sentences on budgets whose name ends in a PMO's code went with rules 4 and 7, the
// (no PMO) one too: a PMO's row no longer reads a budget's name, so (no PMO) is the plan events with a blank PMO.
SP.PMO_TAB_PLAN_EVENTS = 'Approved and Authorized are the BAE report’s figures for the budgets this PMO’s plan events are assigned to; a budget the plan '
  + 'events of several PMOs use is split among them by each one’s CCaR plan on it. Obligated counts this PMO’s plan events.';
// the covered blocks whose report money no plan event takes, and that money: [{ap, fy, approved, authorized}]. keys null:
// every such block, in model order (the Summary's); else only the blocks `keys` names, in its order (a PMO tab's own
// order, Full Fund first, as its table, its offObligated line and its typed-Authorized line list them)
function eng_unassignedOf(model, keys) {
  const un = (model && model.bae && Array.isArray(model.bae.unassigned) ? model.bae.unassigned : [])
    .filter(u => u.approved !== 0 || u.authorized !== 0);
  if (!keys) return un;
  const by = new Map(un.map(u => [u.ap + '|' + u.fy, u]));
  return [...new Set(keys)].filter(k => by.has(k)).map(k => by.get(k));
}
function eng_unassignedList(list) { return list.map(u => eng_fyName(u) + ' ' + eng_dollarsT(u.approved)).join('; '); }
SP.pmoTabNotes = function pmoTabNotes(pmo, model) {
  if (!pmo || !model || !model.bae || !model.bae.present) return [];
  const rows = Array.isArray(pmo.rows) ? pmo.rows : [];
  const pe = rows.filter(r => r.basis === 'planEvent');
  if (!pe.length) return [];
  const out = [SP.PMO_TAB_PLAN_EVENTS];
  const un = eng_unassignedOf(model, pe.map(r => r.key));
  if (un.length) {
    out.push(eng_unassignedList(un) + ' of the BAE report’s Approved is on budgets no plan event uses; it is in the Summary and on no PMO tab ('
      + (eng_vo() ? 'whoever keeps this plan has the detail' : 'see the Import report') + ').');
  }
  // a PMO row's Obligated counts every executed row of its plan events, Flyaway and budgets that name no appropriation
  // included, while its Approved is the report's sustainment budgets alone; where that leaves money on one side only, the
  // tab says how much (review M4-6)
  const off = pe.filter(r => Number.isSafeInteger(r.offObligated) && r.offObligated !== 0);
  if (off.length) {
    out.push('Obligated includes money executed on budgets the BAE report’s Approved leaves out (Flyaway (production), a budget that names no '
      + 'appropriation, or no Budget at all): ' + off.map(r => eng_fyName(r) + ' ' + eng_dollarsT(r.offObligated)).join('; ')
      + '. Obl % there counts it against an Approved that does not.');
  }
  const typed = pe.filter(r => (model.blocks || []).some(b => b.key === r.key && b.authorizedSrc === 'entered'));
  if (typed.length) {
    out.push('Authorized is entered for ' + eng_and(typed.map(eng_fyName)) + ' as a whole and is never split among the PMOs: this tab shows the BAE report’s Authorized for '
      + (typed.length === 1 ? 'that block' : 'those blocks') + '.');
  }
  return out;
};
// EVERY LINE UNDER A PMO TAB'S TABLE, in order, for the screen and the workbook alike: they were written apart and said the
// same thing in two wordings and two orders (integration, §14.4). With no report it is §8.6's one note, word for word. With
// one, it is SP.pmoTabNotes' lines, then §8.6's note narrowed to the rows it is still true of: a row the report covers
// shows the report's Authorized, so "a PMO row shows Approved" is said only when a row is §4.6's.
SP.pmoTabLines = function pmoTabLines(pmo, model) {
  if (!model || !model.bae || !model.bae.present) return ['Authorized is entered by appropriation and FY; a PMO row shows Approved.'];
  const rows = pmo && Array.isArray(pmo.rows) ? pmo.rows : [];
  return SP.pmoTabNotes(pmo, model).concat(rows.some(r => r.basis !== 'planEvent')
    ? ['Authorized is entered by appropriation and FY; where the BAE report has no figure for a block, its PMO row shows Approved.'] : []);
};
// §16.2 THE IMPORT REPORT'S TWO LISTS ON HOW THE PMO TABS SHARE THE REPORT, for the view and the sheet alike: the budgets
// split among PMOs by their plan events, and the report money no plan event takes (on no PMO tab). Both follow the
// switches, as the blocks they speak of do. Dollars are exact (SP.fmtUsd), as the Import report's are.
//   -> {split: {head, none, items: [{bk, key, text}]}, unassigned: {head, none, items: [{bk, key, why, text}]}}
SP.PMO_SPLIT_WHY = Object.freeze({ nopull: 'no plan event uses it in this block', noplan: 'its plan events’ plan is not above zero' });
SP.pmoSplitLists = function pmoSplitLists(M) {
  const X = M && M.bae && M.bae.present ? M.bae : null;
  const sp = X && Array.isArray(X.split) ? X.split : [], un = X && Array.isArray(X.unassigned) ? X.unassigned : [];
  const q = s => '“' + String(s ?? '') + '”';
  const figs = t => 'Approved ' + SP.fmtUsd(t.approved) + ', Authorized ' + SP.fmtUsd(t.authorized);
  return {
    split: { head: 'Budgets split among PMOs by their plan events', none: 'none',
      items: sp.map(e => ({ bk: e.ap + '|' + e.fy, key: e.key, text: eng_fyName(e) + ': ' + q(e.name) + ' (' + figs(e) + '), by each PMO’s CCaR plan on it, '
        + 'largest share first: ' + e.pmos.map(p => p.label + ', plan ' + SP.fmtUsd(p.plan) + ': ' + figs(p)).join('; ') + '.' })) },
    unassigned: { head: 'BAE report money no plan event uses (on no PMO tab)', none: 'none',
      items: un.flatMap(u => u.budgets.map(t => ({ bk: u.ap + '|' + u.fy, key: t.key, why: t.why,
        text: eng_fyName(u) + ': ' + q(t.name) + ' (' + figs(t) + '): ' + (SP.PMO_SPLIT_WHY[t.why] || t.why) + '.' }))) },
  };
};
// THE STRIP OVER A PMO TAB'S BLOCK (§8.6 item 3), for the screen and the workbook alike: the stoplight row's figures for
// that block, each with the mark that row carries in the table above (§14.4, §14.5). They were written apart, and only the
// workbook carried the marks: on screen a block the report has no figure for read "Approved 24.85M | Authorized 24.85M",
// with nothing to say the first was the plan and the second stood in for it (review M4-5, P4-5). With no report a PMO row
// carries no mark (its Authorized is Approved, and the note under the table says so), so the strip carries none either.
//   -> {head: 'Full Fund FY2025 Summary', parts: [[word, cents, mark] x4]}; SP.pmoStrip joins them as the workbook prints
SP.pmoStripParts = function pmoStripParts(b, model) {
  const rep = !!(model && model.bae && model.bae.present);
  return { head: b.apLabel + ' ' + SP.fyText(b.fy) + ' Summary', parts: [['Approved', b.approved, rep ? SP.approvedMark(b, model) : ''],
    ['Authorized', b.authorized, rep ? SP.authMark(b, model) : ''], ['Obligated', b.obligated, ''], ['Unobligated', b.unobligated, '']] };
};
SP.pmoStrip = function pmoStrip(b, model) {
  const s = SP.pmoStripParts(b, model);
  return s.head + s.parts.map(([w, c, m]) => '  |  ' + w + ' ' + SP.fmtMText(c) + 'M' + m).join('');
};

// ---------------------------------------------------------------------------------------------------------------
// WHAT CHANGED (§4.6 diffPulls): every row of every FY, with no switches and no first FY, because the question is what the
// new pull holds that the old one did not, not what this browser happens to be showing.
//
// A row that cannot be read (its FY or Amount) is counted in no dollar figure here, as everywhere, but it is still IN the
// pull: its CCaR is there, and so is its line when its FY reads. Dropped from the comparison, a CCaR whose one row turned
// unreadable read "gone from this pull" with its dollars taken off Approved, while the row sat in the pull (review M1);
// the other way round it read "new". Such lines are listed apart, with what each side could read.
//
// A LINE is every row of one appropriation, FY, PMO, Title, Plan Event and CCaR, added together. It changes when its
// amount changes, when its money becomes obligated (Actual Execution) or stops being, or when its money moves to another
// month: a pull in which five rows were obligated and three slipped from Jun to Sep, no amount changed, listed no line at
// all while Obligated rose and two month columns moved (review BP-2).
// ---------------------------------------------------------------------------------------------------------------
function eng_ccarNew() { return { cents: 0, unread: 0, sp: new Map(), usp: new Map(), pmoKeys: new Map(), upmoKeys: new Map(), pmoSp: new Map() }; }
function eng_diffSide(rows, ap, settings) {
  const blocks = new Map(), ccars = new Map(), leaves = new Map();
  let unread = 0;
  for (const row of rows || []) {
    const d = SP.deriveRow(row, settings);
    const ok = eng_readable(d);
    if (!ok) unread++;
    // the CCaR is in the pull whether or not its row reads; its dollars, PMO and spelling come from the rows that read,
    // and from the others only when none reads
    let c = ccars.get(d.k.ccar);
    if (!c) ccars.set(d.k.ccar, (c = eng_ccarNew()));
    eng_tally(ok ? c.sp : c.usp, eng_txt(d.ccar));
    eng_tally(ok ? c.pmoKeys : c.upmoKeys, d.k.pmo);
    let ps = c.pmoSp.get(d.k.pmo);
    if (!ps) c.pmoSp.set(d.k.pmo, (ps = new Map()));
    eng_tally(ps, eng_txt(d.pmo));
    if (ok) c.cents += d.cents; else c.unread++;
    // a row whose FY does not read has no line to belong to: it is counted on its CCaR and in `unread` only
    if (!Number.isInteger(d.fy)) continue;
    const parts = [ap, String(d.fy), d.k.pmo, d.k.title, d.k.pe, d.k.ccar];
    const lk = JSON.stringify(parts);      // grouped by the parts, never by a joined string a '|' in a name could fake
    let l = leaves.get(lk);
    if (!l) leaves.set(lk, (l = { parts, fy: d.fy, cents: 0, exec: 0, unread: 0, ym: new Map(), sp: [new Map(), new Map(), new Map(), new Map()] }));
    [d.pmo, d.title, d.pe, d.ccar].forEach((s, i) => eng_tally(l.sp[i], eng_txt(s)));
    if (!ok) { l.unread++; continue; }
    const bk = ap + '|' + d.fy;
    let f = blocks.get(bk);
    if (!f) blocks.set(bk, (f = { fy: d.fy, approved: 0, obligated: 0 }));
    f.approved += d.cents;
    if (d.status === 'exec') { f.obligated += d.cents; l.exec += d.cents; }
    l.cents += d.cents;
    // the month the row is dated in ('' for no date): money that moves between months is a change of its own
    const ym = /^\d{4}-\d{2}/.test(d.date) ? d.date.slice(0, 7) : '';
    l.ym.set(ym, (l.ym.get(ym) || 0) + d.cents);
  }
  for (const c of ccars.values()) {
    // a CCaR's PMO is the one most of its rows carry, named the way most of those rows spell it. Where PMOs carry as
    // many rows, it is the first of them in the PMO order, never the PMO of whichever row the pull lists first: settled
    // by row order, a CCaR with one AV row and one PSM row "moved to another PMO" when a pull listed the same two rows
    // the other way round, with no row and no dollar changed (second review M3)
    const keys = c.pmoKeys.size ? c.pmoKeys : c.upmoKeys;
    let pk = '', n = -1;
    for (const [k, m] of keys) if (m > n || (m === n && eng_pmoKeyCmp(k, pk) < 0)) { n = m; pk = k; }
    c.pmo = pk; c.pmoLabel = eng_major(c.pmoSp.get(pk) || new Map(), ENG_BLANK.pmo); c.label = eng_major(c.sp.size ? c.sp : c.usp, ENG_BLANK.ccar);
  }
  return { blocks, ccars, leaves, unread };
}
// what moved between months: the months that lost money and the months that gained it, and the dollars that changed
// month (half of what every month moved, less the change in the line's amount)
function eng_moved(a, b, change) {
  // a line in one pull only has nothing to move: it is new or gone, whatever months its rows sit in
  if (!a || !b) return { cents: 0, from: [], to: [] };
  const yms = [...new Set([...a.ym.keys(), ...b.ym.keys()])].sort();
  const from = [], to = [];
  let abs = 0;
  for (const ym of yms) {
    const x = a.ym.get(ym) || 0, y = b.ym.get(ym) || 0;
    if (x === y) continue;
    abs += Math.abs(y - x);
    (y < x ? from : to).push({ ym, cents: Math.abs(y - x) });
  }
  const cents = Math.max(0, (abs - Math.abs(change)) / 2);
  // money that only grew or shrank in place moved nowhere: no month is named for it
  return cents ? { cents, from, to } : { cents: 0, from: [], to: [] };
}
function eng_leafOut(o, l) {
  const s = l || o;
  const blank = [ENG_BLANK.pmo, ENG_BLANK.title, ENG_BLANK.pe, ENG_BLANK.ccar];
  // a line's names are the spelling most of its rows use, over both pulls' rows
  const sp = s.sp.map((m, i) => { const t = new Map(m); if (o && l) for (const [k, n] of o.sp[i]) t.set(k, (t.get(k) || 0) + n); return t; });
  const [pmo, title, pe, ccar] = sp.map((m, i) => eng_major(m, blank[i]));
  const before = o ? o.cents : 0, after = l ? l.cents : 0, change = after - before;
  const obligated = [o ? o.exec : 0, l ? l.exec : 0];
  const moved = eng_moved(o, l, change);
  const unread = [o ? o.unread : 0, l ? l.unread : 0];
  const what = [];
  if (change) what.push('amount');
  if (obligated[0] !== obligated[1]) what.push('obligated');
  if (moved.cents) what.push('dates');
  if (unread[0] !== unread[1]) what.push('unread');
  return { key: s.parts.join('|'), parts: s.parts, ap: s.parts[0], fy: s.fy, pmo, title, pe, ccar, before, after, change, obligated, moved, unread, what,
    size: Math.max(Math.abs(change), Math.abs(obligated[1] - obligated[0]), moved.cents) };
}
// largest change first: the largest of the change in amount, in obligated and in dollars moved between months
function eng_bigFirst(a, b) { return b.size - a.size || eng_cmp(a.key, b.key); }
SP.diffPulls = function diffPulls(prevPulls, curPulls, settings) {
  prevPulls = eng_keepPulls(prevPulls, settings).pulls; curPulls = eng_keepPulls(curPulls, settings).pulls;     // §23
  const out = {};
  for (const ap of ENG_AP_IDS) {
    const p0 = prevPulls && prevPulls[ap], p1 = curPulls && curPulls[ap];
    if (!p0 || !p1 || !Array.isArray(p0.rows) || !Array.isArray(p1.rows)) continue;
    const a = eng_diffSide(p0.rows, ap, settings), b = eng_diffSide(p1.rows, ap, settings);
    const fys = [...new Set([...a.blocks.values(), ...b.blocks.values()].map(f => f.fy))].sort((x, y) => x - y);
    const byBlock = {}, totals = { approved: [0, 0], obligated: [0, 0] };
    for (const fy of fys) {
      const k = ap + '|' + fy, x = a.blocks.get(k) || { approved: 0, obligated: 0 }, y = b.blocks.get(k) || { approved: 0, obligated: 0 };
      byBlock[k] = { fy, approved: [x.approved, y.approved], obligated: [x.obligated, y.obligated] };
      totals.approved[0] += x.approved; totals.approved[1] += y.approved;
      totals.obligated[0] += x.obligated; totals.obligated[1] += y.obligated;
    }
    const ccarOut = c => ({ key: c.k, label: c.label, cents: c.cents, pmo: c.pmoLabel, unread: c.unread });
    const ccarsNew = [], ccarsGone = [], pmoMoves = [];
    for (const [k, c] of b.ccars) if (!a.ccars.has(k)) ccarsNew.push(ccarOut(Object.assign({ k }, c)));
    for (const [k, c] of a.ccars) if (!b.ccars.has(k)) ccarsGone.push(ccarOut(Object.assign({ k }, c)));
    for (const [k, c] of b.ccars) {
      const o = a.ccars.get(k);
      if (o && o.pmo !== c.pmo) pmoMoves.push({ key: k, label: c.label, from: o.pmoLabel, to: c.pmoLabel, cents: c.cents });
    }
    [ccarsNew, ccarsGone, pmoMoves].forEach(l => l.sort((x, y) => eng_cmp(x.key, y.key)));
    const lNew = [], lGone = [], lChanged = [], lUnread = [];
    for (const k of new Set([...a.leaves.keys(), ...b.leaves.keys()])) {
      const o = a.leaves.get(k), l = b.leaves.get(k);
      const x = eng_leafOut(o, l);
      // a line with a row that could not be read, on either side, is neither new nor gone because of it
      if ((o && o.unread) || (l && l.unread)) { if (x.what.length) lUnread.push(x); continue; }
      if (!o) lNew.push(x);
      else if (!l) lGone.push(x);
      else if (x.what.length) lChanged.push(x);
    }
    [lNew, lGone, lChanged, lUnread].forEach(l => l.sort(eng_bigFirst));
    out[ap] = { ap, label: SP.apLabel(ap), importedAt: [p0.importedAt || null, p1.importedAt || null], byBlock, totals,
      ccarsNew, ccarsGone, pmoMoves, unread: [a.unread, b.unread], leaves: { new: lNew, gone: lGone, changed: lChanged, unread: lUnread } };
  }
  return out;
};

// ---------------------------------------------------------------------------------------------------------------
// WHAT CHANGED IN THE BAE REPORT (§14.6 SP.diffBae): the report that replaced another, against it, over its sustainment
// budgets (scope 'in'), every FY and every row, with no switches: the question is what the new report says that the old
// one did not, not what this browser shows. A budget is IN a report when it has an in-scope row there, readable or not,
// as a CCaR whose rows do not read is still in its pull (§4.6): so a row that turned unreadable never makes a budget
// gone, and its dollars, like every unreadable row's, count nowhere. A budget changed when any FY's Approved or
// Authorized moved. Each list is largest change first: the change summed over its FYs, Approved or Authorized,
// whichever is larger; ties by name (its normKey).
// A BUDGET WITH A ROW THAT COULD NOT BE READ, on either side, is listed apart (budgetsUnread), as the pull's lines with
// such a row are (§4.6, review M1), with how many rows each side could not read: listed as changed, a budget whose one
// Authorized cell turned to "n/a" read "Approved 500.00 → -", cut to $0, though its Approved cell held the same figure
// in both files, and nothing on the view said a row could not be read (review I4-3). `unread` counts every such row.
// ---------------------------------------------------------------------------------------------------------------
function eng_baeSide(bae, settings) {
  const blocks = new Map(), figs = new Map(), names = new Map(), unread = new Map();
  let unreadN = 0;
  const fc = SP.baeFlex02Col(bae);
  for (const row of bae && Array.isArray(bae.rows) ? bae.rows : []) {
    const x = SP.baeDerive(row, settings, undefined, fc);
    if (x.name === '' || x.scope !== 'in') continue;
    if (!names.has(x.key)) names.set(x.key, x.name);
    if (!figs.has(x.key)) figs.set(x.key, new Map());
    if (!x.readable) { unread.set(x.key, (unread.get(x.key) || 0) + 1); unreadN++; continue; }
    const bk = x.ap + '|' + x.fy;
    if (!blocks.has(bk)) blocks.set(bk, { ap: x.ap, fy: x.fy, approved: 0, authorized: 0 });
    const t = blocks.get(bk);
    t.approved += x.approved; t.authorized += x.authorized;
    const f = figs.get(x.key), fk = String(x.fy);
    if (!f.has(fk)) f.set(fk, [0, 0]);
    f.get(fk)[0] += x.approved; f.get(fk)[1] += x.authorized;
  }
  return { blocks, figs, names, unread, unreadN };
}
function eng_baeWho(bae) {
  const b = bae && typeof bae === 'object' ? bae : {};
  const when = SP.baeWhen(b);
  return { file: eng_txt(b.file), stamp: typeof b.stamp === 'string' && b.stamp ? b.stamp : null,
    importedAt: typeof b.importedAt === 'string' ? b.importedAt : null, when,
    label: (when || 'no date recorded') + (b.file ? ' (' + eng_txt(b.file) + ')' : '') };
}
SP.diffBae = function diffBae(prev, cur, settings) {
  prev = eng_keepBae(prev, settings).bae; cur = eng_keepBae(cur, settings).bae;     // §23
  const a = eng_baeSide(prev, settings), b = eng_baeSide(cur, settings);
  const rank = ap => ENG_AP_IDS.indexOf(ap);
  const keys = new Map([...a.blocks.values(), ...b.blocks.values()].map(t => [t.ap + '|' + t.fy, t]));
  const byBlock = {};
  for (const [k, t] of [...keys].sort((x, y) => rank(x[1].ap) - rank(y[1].ap) || x[1].fy - y[1].fy)) {
    const p = a.blocks.get(k) || { approved: 0, authorized: 0 }, q = b.blocks.get(k) || { approved: 0, authorized: 0 };
    byBlock[k] = { ap: t.ap, fy: t.fy, approved: [p.approved, q.approved], authorized: [p.authorized, q.authorized] };
  }
  const entry = k => {
    const f0 = a.figs.get(k) || new Map(), f1 = b.figs.get(k) || new Map();
    const fys = [...new Set([...f0.keys(), ...f1.keys()])].sort(eng_cmp);
    const byFy = {};
    let da = 0, du = 0;
    const approved = [0, 0], authorized = [0, 0];
    for (const fy of fys) {
      const x = f0.get(fy) || [0, 0], y = f1.get(fy) || [0, 0];
      byFy[fy] = { approved: [x[0], y[0]], authorized: [x[1], y[1]] };
      da += Math.abs(y[0] - x[0]); du += Math.abs(y[1] - x[1]);
      approved[0] += x[0]; approved[1] += y[0]; authorized[0] += x[1]; authorized[1] += y[1];
    }
    const e = { key: k, name: b.names.get(k) ?? a.names.get(k), size: Math.max(da, du), approved, authorized, byFy };
    if (unr(k)) e.unread = [a.unread.get(k) || 0, b.unread.get(k) || 0];
    return e;
  };
  // two budgets' figures are the same when they hold the same FYs with the same two figures in each
  const same = (f0, f1) => f0.size === f1.size && [...f0].every(([fy, v]) => f1.has(fy) && f1.get(fy)[0] === v[0] && f1.get(fy)[1] === v[1]);
  const ranked = ks => ks.map(entry).sort((x, y) => y.size - x.size || eng_cmp(x.key, y.key));
  const unr = k => a.unread.has(k) || b.unread.has(k);
  const all = [...new Set([...b.names.keys(), ...a.names.keys()])];
  // listed apart when anything about it differs: in one report only, its figures, or how many of its rows could not be read
  const differs = k => !a.names.has(k) || !b.names.has(k) || (a.unread.get(k) || 0) !== (b.unread.get(k) || 0)
    || !same(a.figs.get(k) || new Map(), b.figs.get(k) || new Map());
  return {
    from: eng_baeWho(prev), to: eng_baeWho(cur),
    title: 'BAE report: ' + eng_baeWho(prev).label + ' → ' + eng_baeWho(cur).label,
    byBlock,
    unread: [a.unreadN, b.unreadN],
    budgetsNew: ranked([...b.names.keys()].filter(k => !a.names.has(k) && !unr(k))),
    budgetsGone: ranked([...a.names.keys()].filter(k => !b.names.has(k) && !unr(k))),
    budgetsChanged: ranked([...b.names.keys()].filter(k => a.names.has(k) && !unr(k) && !same(a.figs.get(k), b.figs.get(k)))),
    budgetsUnread: ranked(all.filter(k => unr(k) && differs(k))),
  };
};

// ---------------------------------------------------------------------------------------------------------------
// THE OVERVIEW (CONTRACT §18). Nothing here is a new figure: every number is one the Summary or a slide block already
// states, read off the model and added up the way the Summary's own TOTAL is (eng_tot, and eng_baeTot with a report).
//   fy: a fiscal year the model has a block for, or null/'' for every FY. An FY with no block reads as every FY.
// -> { fys, fy, rows, total, marks, status: [{status, word, n}], noGoal, noPct, none, stale,
//      byAp: [{ap, label, approved, sect, share}],
//      charts: [{key, apLabel, fy, label, months: [{label, v, kind, goal, status}], later: {label, v} | null}] }
// A row with no status word is one of two things, and they are counted apart (review MC-1): it has no OSD goal (its
// money is for a later year), or it has a goal and no Obligation % to hold against it, because its Approved is zero
// (a service or lane switched off, §4.5). "N with no OSD goal" over both said a row had no goal beside a Summary that
// printed its goal.
// ---------------------------------------------------------------------------------------------------------------
SP.overviewOf = function overviewOf(M, fy) {
  const all = M && M.summary && Array.isArray(M.summary.rows) ? M.summary.rows : [];
  const fys = [...new Set(all.map(r => r.fy))].sort((a, b) => a - b);
  const pick = fys.includes(Number(fy)) && fy !== null && fy !== '' ? Number(fy) : null;
  const rows = pick === null ? all : all.filter(r => r.fy === pick);
  const rep = !!(M && M.bae && M.bae.present);
  const total = pick === null ? M.summary.total : rep ? eng_baeTot(eng_tot(rows), rows) : eng_tot(rows);
  const marks = SP.authMarks(rows, M);
  const status = SP.STATUS_LEGEND.map(l => ({ status: l.status, word: l.word, n: rows.filter(r => r.status === l.status).length }));
  const bare = rows.filter(r => !SP.STATUS_LEGEND.some(l => l.status === r.status));
  const noGoal = bare.filter(r => r.goal === null || r.goal === undefined).length, noPct = bare.length - noGoal, none = bare.length;
  // the pulls among these rows that were imported before the data-through month ended (§4.6), as the Summary names them
  const stale = (Array.isArray(M.stale) ? M.stale : []).filter(s => rows.some(r => r.ap === s.ap));
  const byAp = [];
  for (const a of SP.APS) {
    const mine = rows.filter(r => r.ap === a.id);
    if (!mine.length) continue;
    const approved = eng_sumOf(mine, 'approved');
    // § beside an appropriation's Approved when a row of it carries §, as the Summary's TOTAL does (§14.5, review MC-3)
    byAp.push({ ap: a.id, label: a.label, approved, sect: SP.authMarks(mine, M).sect, share: total.approved !== 0 ? approved / total.approved : null });
  }
  // `later`: the slide block's own next-year column, read only so a chart with nothing in Oct to Sep can say where the
  // block's plan is (review RF-1); it is never drawn as a bar
  const nx = M.cols.find(c => c.index === ENG_NEXT);
  const charts = rows.map(b => ({
    key: b.key, apLabel: b.apLabel, fy: b.fy, label: SP.oblLabel(b, M),
    later: nx && b.obl[nx.index] && typeof b.obl[nx.index].v === 'number' ? { label: nx.label, v: b.obl[nx.index].v } : null,
    months: M.cols.filter(c => c.index >= 1 && c.index <= 12).map(c => {
      const o = b.obl[c.index] || {}, s = b.statusC[c.index] || {};
      return { label: c.label, v: o.v === undefined ? null : o.v, kind: o.kind || null, goal: b.goalC[c.index], status: s.status || null };
    }),
  }));
  return { fys, fy: pick, rows, total, marks, status, noGoal, noPct, none, stale, byAp, charts };
};

// ---------------------------------------------------------------------------------------------------------------
// REQUIREMENTS (CONTRACT §20). Brad, 13 Nov 2026: the people who open this are finance and program managers who "want to
// see how much money they have for a requirement and when it's projected to award by finance". A requirement is a CCaR
// record (its title and CCaR number) in one appropriation and FY, with its plan events beneath it. Nothing here is a new
// rule: the rows are each block's counted rows (the switches, First FY and FY2025 O&M OBBBA funding apply as they do to
// every figure), Planned is their sum as a tree's Total is, Awarded is the rows CCaR marks Actual Execution (§4.5's
// Obligated), and a plan event's date is the pull's own Date.
//   -> [{ key, ap, apLabel, fy, pmo, pmoKey, title, ccar, budgets, pid, sub, planned, awarded, remaining, n,
//         state: 'awarded'|'planned'|'late'|'nodate', next: 'YYYY-MM'|null,
//         events: [{pe, desc, ym: 'YYYY-MM'|null, col, cents, awarded: bool, tag: ''|'Unprogrammed'|'Forecast', late: bool}] }]
//   svc (§70): the requirement's cents by service, SP.SERVICES's six then Service not identified; they add to planned
//   pid, sub and each plan event's desc: the distinct PMT PID#, Sub-PMO and Event Description texts its rows carry (review
//   I52), in name order; none is a figure, and people's names are never read
//   (col is the event's column in model.cols: Prior Yr, Oct to Sep of the execution year, the next-year column, No date)
// in the order of the blocks, then by title and CCaR number.
//   next: the earliest month of a plan event not yet awarded; state 'late' when that month has closed (it is the Data
//   through month or earlier), 'nodate' when nothing left to award carries a date, 'awarded' when nothing is left.
// ---------------------------------------------------------------------------------------------------------------
SP.requirementsOf = function requirementsOf(M) {
  const out = [];
  const asOf = M && typeof M.asOf === 'string' ? M.asOf : '';
  for (const b of (M && M.blocks) || []) {
    const by = new Map();
    for (const r of b.rows || []) {
      const d = r.d, k = d.k.pmo + '\u0000' + d.k.title + '\u0000' + d.k.ccar;
      let q = by.get(k);
      if (!q) by.set(k, (q = { pmoKey: d.k.pmo, sp: [new Map(), new Map(), new Map()], budgets: new Map(), pid: new Map(), sub: new Map(), planned: 0, awarded: 0, n: 0, ev: new Map(), svc: ENG_ALL_SVC.map(() => 0) }));
      eng_tally(q.sp[0], eng_txt(d.pmo)); eng_tally(q.sp[1], eng_txt(d.title)); eng_tally(q.sp[2], eng_txt(d.ccar));
      const bn = eng_txt(d.budget).trim();
      if (bn) q.budgets.set(SP.normKey(bn), bn);
      const mo = d.more || {};
      if (mo.pid) q.pid.set(SP.normKey(mo.pid), mo.pid);
      if (mo.sub) q.sub.set(SP.normKey(mo.sub), mo.sub);
      q.planned += r.cents; q.n++;
      const si = ENG_ALL_SVC.indexOf(d.svc); if (si >= 0) q.svc[si] += r.cents;   // §70 by service, as SP.SERVICES orders them, then Service not identified
      const exec = d.status === 'exec';
      if (exec) q.awarded += r.cents;
      const ym = r.col !== ENG_NODATE && typeof d.date === 'string' && /^\d{4}-\d{2}/.test(d.date) ? d.date.slice(0, 7) : null;
      const ek = d.k.pe + '\u0000' + (ym || '') + '\u0000' + (exec ? 1 : 0) + '\u0000' + d.status;
      let e = q.ev.get(ek);
      if (!e) q.ev.set(ek, (e = { sp: new Map(), desc: new Map(), sub: new Map(), ym, col: r.col, cents: 0, awarded: exec, tag: d.status === 'unprog' ? 'Unprogrammed' : d.status === 'fcst' ? 'Forecast' : '' }));
      eng_tally(e.sp, eng_txt(d.pe)); e.cents += r.cents;
      eng_tally(e.sub, typeof mo.sub === 'string' ? mo.sub : '');   // §101 the event's IPT (Sub-PMO), as its rows give it
      if (mo.desc) e.desc.set(SP.normKey(mo.desc), mo.desc);
    }
    const list = [];
    for (const [k, q] of by) {
      const events = [...q.ev.values()].map(e => ({ pe: eng_major(e.sp, ENG_BLANK.pe), desc: [...e.desc.values()].sort(eng_cmp), sub: eng_major(e.sub, ''), ym: e.ym, col: e.col, cents: e.cents, awarded: e.awarded, tag: e.tag,
        late: !e.awarded && e.ym !== null && asOf !== '' && e.ym <= asOf }))
        .sort((x, y) => (x.ym === null) - (y.ym === null) || eng_cmp(x.ym || '', y.ym || '') || eng_cmp(x.pe, y.pe) || (y.awarded - x.awarded));
      const open = events.filter(e => !e.awarded), dated = open.filter(e => e.ym !== null);
      const next = dated.length ? dated[0].ym : null;
      const state = !open.length ? 'awarded' : next === null ? 'nodate' : (asOf !== '' && next <= asOf) ? 'late' : 'planned';
      list.push({ key: b.key + '|' + k, ap: b.ap, apLabel: b.apLabel, fy: b.fy, pmoKey: q.pmoKey, pmo: eng_major(q.sp[0], ENG_BLANK.pmo),
        title: eng_major(q.sp[1], ENG_BLANK.title), ccar: eng_major(q.sp[2], ENG_BLANK.ccar), budgets: [...q.budgets.values()].sort(eng_cmp),
        pid: [...q.pid.values()].sort(eng_cmp), sub: [...q.sub.values()].sort(eng_cmp),
        planned: q.planned, awarded: q.awarded, remaining: q.planned - q.awarded, n: q.n, state, next, events, svc: q.svc });
    }
    list.sort((x, y) => eng_cmp(x.title, y.title) || eng_cmp(x.ccar, y.ccar) || eng_cmp(x.pmo, y.pmo));
    for (const x of list) out.push(x);
  }
  return out;
};
// 'YYYY-MM' -> 'Feb 2027', the month a reader looks for (the tables' Mon-YYYY is the as-of label's)
// a month 'YYYY-MM' in words: "Dec 2026"; with sep '-' "Dec-2026", as the published files write it (§120: the one reader
// of the two spellings, which were written apart, pb_monthWords for the files)
SP.ymWords = function ymWords(ym, sep) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(ym || ''));
  return m && Number(m[2]) >= 1 && Number(m[2]) <= 12 ? SP.CAL_MONTHS[Number(m[2]) - 1] + (typeof sep === 'string' ? sep : ' ') + m[1] : '';
};
// §120 a month 'YYYY-MM' as a count of months (null for anything else), and back: written once for the charts, the outlook and
// the annual outlook, which each had their own copy
function eng_ymN(ym) { const m = /^(\d{4})-(\d{2})$/.exec(String(ym || '')); return m ? Number(m[1]) * 12 + Number(m[2]) - 1 : null; }
function eng_ymOf(n) { return Math.floor(n / 12) + '-' + SP.pad2(n % 12 + 1); }


// ---------------------------------------------------------------------------------------------------------------
// §26 THE CHARTS' FIGURES (Brad, 13 Nov 2026, of six mockups: "I like a b c d and f"). Everything the Charts view draws
// but the burn-up, which is the Overview's own (SP.overviewOf's charts). Worked out from SP.requirementsOf's requirements
// and their plan events alone, so a chart can never say something the Award calendar, My PMO and Find a requirement do
// not: a column here is the calendar's Total cell split three ways, an office's figures are My PMO's tiles, a late line is
// My PMO's late list added up by requirement.
//   reqs    SP.requirementsOf(M), or the part of it the pickers leave
//   -> { n, cols: [{index, label, closed, awarded, late, projected, total}],       awards by month (B)
//        next3: {from, to, cents, n},                                              not awarded, dated in the three months after Data through
//        pmos: [{key, label, n, planned, awarded, pct, goal, status}],             the scoreboard (C), in name order
//        late: [{req, cents, ym, age, n}], lateCents,                              late awards (D), most money first
//        heat: {rows: [{key, label, cells: [cents per col], total}], max} }        the heat map (F)
// goal: an office's requirements are of several appropriations and years, each with its own OSD goal for the Data through
// month (its block's goal), so the office's goal is those goals weighted by each requirement's plan; a requirement whose
// block has no goal (a year after the execution year) is left out of the office's pct, goal and status, and counted in n
// and planned all the same. Every other requirement is in the pct, a plan below zero (a deobligation) too, so the pct is
// awarded over planned of those requirements; the goal is weighted by each one's plan above zero. age: whole months from a late plan event's month to the Data through month (0: the month that
// has just closed); a requirement's is its oldest late event's.
// ---------------------------------------------------------------------------------------------------------------
SP.chartsOf = function chartsOf(M, reqs) {
  const R = Array.isArray(reqs) ? reqs : [];
  const ymN = eng_ymN;
  const asOfN = ymN(M.asOf);
  const cols = M.cols.filter(c => c.id !== 'nodate' || R.some(r => r.events.some(e => e.ym === null)))
    .map(c => ({ index: c.index, label: c.label, closed: !!c.closed, awarded: 0, late: 0, projected: 0, total: 0 }));
  const colAt = new Map(cols.map((c, i) => [c.index, i]));
  const goalOf = new Map(M.blocks.map(b => [b.key, typeof b.goal === 'number' && isFinite(b.goal) ? b.goal : null]));
  const pm = new Map(), lateBy = new Map(), next3 = { from: null, to: null, cents: 0, n: 0 };
  if (asOfN !== null) { const w = n => Math.floor(n / 12) + '-' + SP.pad2(n % 12 + 1); next3.from = w(asOfN + 1); next3.to = w(asOfN + 3); }
  for (const r of R) {
    let p = pm.get(r.pmoKey);
    if (!p) pm.set(r.pmoKey, p = { key: r.pmoKey, label: r.pmo, n: 0, planned: 0, awarded: 0, gPlan: 0, gAwd: 0, gSum: 0, gW: 0, cells: cols.map(() => 0), total: 0 });
    p.n++; p.planned += r.planned; p.awarded += r.awarded;
    const g = goalOf.get(r.ap + '|' + r.fy);
    // every requirement with a goal is in the share, whatever the sign of its plan, so the share is the office's Awarded over
    // its Plan as By PMO and My PMO divide them; a deobligation (a plan below zero) left out made it neither (review I78).
    // The goal is weighted by the plan above zero only: a negative weight would bend it.
    if (g !== null && g !== undefined) { const w = Math.max(0, r.planned); p.gPlan += r.planned; p.gAwd += r.awarded; p.gSum += w * g; p.gW += w; }
    for (const e of r.events) {
      const i = colAt.get(e.col);
      if (i !== undefined) { const c = cols[i]; c[e.awarded ? 'awarded' : e.late ? 'late' : 'projected'] += e.cents; c.total += e.cents; p.cells[i] += e.cents; p.total += e.cents; }
      if (e.awarded) continue;
      const n = ymN(e.ym);
      if (e.late) {
        let l = lateBy.get(r);
        if (!l) lateBy.set(r, l = { req: r, cents: 0, ym: e.ym, age: 0, n: 0 });
        l.cents += e.cents; l.n++;
        if (e.ym !== null && (l.ym === null || e.ym < l.ym)) l.ym = e.ym;
      } else if (n !== null && asOfN !== null && n > asOfN && n <= asOfN + 3) { next3.cents += e.cents; next3.n++; }
    }
  }
  const late = [...lateBy.values()];
  for (const l of late) { const n = ymN(l.ym); l.age = n === null || asOfN === null ? 0 : Math.max(0, asOfN - n); }
  late.sort((a, b) => b.cents - a.cents || eng_cmp(a.req.title, b.req.title));
  const pmos = [...pm.values()].sort((a, b) => eng_cmp(a.label, b.label));
  // the awards by month added across the months, for the figures table under the chart (review I26)
  const sum = { awarded: 0, late: 0, projected: 0, total: 0 };
  for (const c of cols) for (const k of ['awarded', 'late', 'projected', 'total']) sum[k] += c[k];
  return {
    n: R.length, cols, next3, sum,
    pmos: pmos.map(p => { const pct = p.gPlan > 0 ? p.gAwd / p.gPlan : null, goal = p.gPlan > 0 && p.gW > 0 ? p.gSum / p.gW : null;
      return { key: p.key, label: p.label, n: p.n, planned: p.planned, awarded: p.awarded, pct, goal, status: SP.statusOf(pct, goal) }; }),
    late, lateCents: late.reduce((s, l) => s + l.cents, 0),
    heat: { rows: pmos.map(p => ({ key: p.key, label: p.label, cells: p.cells, total: p.total })), max: Math.max(0, ...pmos.flatMap(p => p.cells)) },
  };
};

// ---------------------------------------------------------------------------------------------------------------
// §90 THE MONTHLY OUTLOOK (Brad, 11 Dec 2026: "In my view, not the published view, I need to be able to view and print on
// one page, a 30-60-90 day outlook. I need to be able to print this monthly. It needs to show that data and then my key
// execution metrics"; of the sample: "Add top 5 unfunded and expiring money; include prior years"; and "Top 5 per
// appropriation, yes, next three months, Print only"). Nothing here is a new figure or a new rule: every block is the
// Summary's row, every month's Obligation % its slide block's (as the Overview's charts draw it), every plan event and
// whether it is awarded or late is SP.requirementsOf's, Late and the next three months are SP.chartsOf's, the status counts
// SP.overviewOf's. The windows are months, because the plan is by month: 30 days is the month after Data through, 60 the
// one after it, 90 the third.
//   M     the model; reqs  SP.requirementsOf(M)
//   -> { asOf, asOfLabel, E, months: [{ym, label, days, index}],             index: the month's column in M.cols, null past Sep
//        blocks: [{key, ap, apLabel, fy, curve, approved, obligated, unobligated, oblPct, goal, status,
//                  win: [{cents, n, pct, goal, status}], rest, restN}],         the Summary's rows, in its order
//        total: {approved, obligated, unobligated, oblPct, win: [{cents, n}], rest, restN},
//        rest: {from, to, label} | null,                                       the months after the 90 days, through Sep
//        tiles: {obligated, approved, oblPct, awarded: {cents, reqs}, toDate: {awarded, due, pct}, next: {cents, n, reqs},
//                expiring: {cents, n}},
//        windows: [{ym, label, days, cents, n, top: [{req, cents}], restN, restC}],
//        expiring: [{key, apLabel, fy, unobligated, toAward, noPlan}], expired: [{key, apLabel, fy, unobligated}] }
// A window's planned awards are the plan events not awarded and dated in that month; its Obligation %, goal and status are
// the block's own for that month (the plan as its slide block states it), null for a month past September, where the block
// has no month of its own. EXPIRING is a block in its last year to obligate: O&M in its first year, procurement in its third
// (the goal curves' om1 and p3; Brad, 11 Dec 2026: "yes"). Its toAward is every plan event not awarded and dated by 30
// September of the execution year, late ones too; noPlan is its Unobligated less that (below zero when more is planned than
// is unobligated). EXPIRED is a block past it (om2, p4): listed apart, never counted as money that can still be obligated.
// toDate: of the plan events dated in a month up to Data through, the cents awarded over the cents due (awarded and late).
// §97 NO LATE ON THIS PAGE (Brad, 12 Dec 2026: "I think relying on the Late references anywhere throughout the Monthly Outlook
// will be hard to justify. Prior to month end closeout, my team will push requirements into a future month"; of the options, "B
// and D"; of the mock-ups, "Five tiles."). AWARDED ("Awarded this month"): the plan events CCaR marks awarded and dated in
// the Data through month, and how many requirements they are; nothing else, so a push moves it not at all. REST OF FY: per
// block, the plan events not awarded and dated after the third month, through 30 September of the execution year (a month after
// it is the next year's, in no column); rest is null, and every block's rest null, when the 90 days reach September.
// ---------------------------------------------------------------------------------------------------------------
// OUTLOOK_TOP: the unfunded lines listed for each appropriation (Brad: "Top 5 per appropriation"). OUTLOOK_LIST: the
// largest awards listed in each month, the rest being its "and N more" line: five (§91, Brad, 11 Dec 2026: "Let's expand to
// five requirements for the 30, 60, 90 day section"; item 188 had three, to fit the Late box the page no longer has).
SP.OUTLOOK_TOP = 5;
SP.OUTLOOK_LIST = 5;
// §93 ONE OFFICE'S OUTLOOK (Brad, 12 Dec 2026: "for the monthly outlook, can we add a feature to filter by PMO?"; of its
// charts, "reflection of just that PMO"; of a CCaR record two offices share, "only reflect what's allocated to that PMO as
// it's a PMO specific view"). The model as one PMO's tab reads it: its blocks are the PMO's own (model.pmos[].blocks, the
// engine's figures over that office's rows alone, with a BAE report its share of the report as the tab shows it), in the
// Summary's order, and its TOTAL the tab's. A requirement is one office's (SP.requirementsOf keys it by PMO), so a record
// under two offices is two requirements, each with its own office's rows. Nothing is worked out again: SP.outlookOf and
// SP.overviewOf read this as they read the whole model, so the tiles, the table, the month lists, the expiring money and
// the charts are that office's. The OSD goal of each row is its appropriation's, as on the PMO tab.
//   SP.outlookPmoModel(M, key) -> the model with { blocks, summary: {rows, total, notes: []}, pmo: {key, label, code} }, or
//   null when the model has no such PMO
SP.outlookPmoModel = function outlookPmoModel(M, key) {
  const P = M && Array.isArray(M.pmos) ? M.pmos.find(p => p.key === key) : null;
  if (!P) return null;
  const at = new Map((M.blocks || []).map((b, i) => [b.key, i])), pos = b => (at.has(b.key) ? at.get(b.key) : 1e9);
  const blocks = P.blocks.slice().sort((a, b) => pos(a) - pos(b) || a.fy - b.fy);
  return Object.assign({}, M, { blocks, summary: { rows: blocks, total: P.total, notes: [] }, pmo: { key: P.key, label: P.label, code: P.code },
    stale: (Array.isArray(M.stale) ? M.stale : []).filter(st => blocks.some(b => b.ap === st.ap)) });
};
SP.outlookOf = function outlookOf(M, reqs, top) {
  const R = Array.isArray(reqs) ? reqs : [], N = Number.isInteger(top) && top > 0 ? top : SP.OUTLOOK_LIST;
  const asOf = M && typeof M.asOf === 'string' ? M.asOf : '', E = M ? M.E : null;
  const ymN = eng_ymN;
  const ymOf = eng_ymOf;
  const a = ymN(asOf);
  // the month's column, as eng_colOf places a date: Oct of E - 1 is 1, Sep of E is 12
  const colOf = ym => { const n = ymN(ym); if (n === null || !Number.isInteger(E)) return null; const i = n - ((E - 1) * 12 + 9) + 1; return i >= 1 && i <= 12 ? i : null; };
  const months = a === null ? [] : [1, 2, 3].map(k => { const ym = ymOf(a + k); return { ym, label: SP.ymWords(ym), days: 30 * k, index: colOf(ym) }; });
  const rows = M && M.summary && Array.isArray(M.summary.rows) ? M.summary.rows : [];
  const C = SP.chartsOf(M, R);
  const sep = Number.isInteger(E) ? E + '-09' : '';
  const restFrom = months.length === 3 && sep !== '' && ymN(months[2].ym) < ymN(sep) ? ymOf(ymN(months[2].ym) + 1) : null;
  const rest = restFrom === null ? null : { from: restFrom, to: sep, label: restFrom === sep ? SP.CAL_MONTHS[8] : SP.CAL_MONTHS[Number(restFrom.slice(5)) - 1] + ' to ' + SP.CAL_MONTHS[8] };
  const blocks = rows.map(b => {
    const mine = R.filter(r => r.ap === b.ap && r.fy === b.fy);
    const win = months.map(m => {
      let cents = 0, n = 0;
      for (const r of mine) { let c = 0, hit = false; for (const e of r.events) if (!e.awarded && e.ym === m.ym) { c += e.cents; hit = true; } if (hit) { cents += c; n++; } }
      const i = m.index, o = i === null ? null : b.obl[i], st = i === null ? null : b.statusC[i];
      return { cents, n, pct: o && typeof o.v === 'number' ? o.v : null, goal: i === null || typeof b.goalC[i] !== 'number' ? null : b.goalC[i], status: st ? st.status : null };
    });
    let rest = null, restN = null;
    if (restFrom !== null) { rest = 0; restN = 0; for (const r of mine) { let c = 0, hit = false; for (const e of r.events) if (!e.awarded && e.ym !== null && e.ym >= restFrom && e.ym <= sep) { c += e.cents; hit = true; } if (hit) { rest += c; restN++; } } }
    return { key: b.key, ap: b.ap, apLabel: b.apLabel, fy: b.fy, curve: b.curve, approved: b.approved, obligated: b.obligated, unobligated: b.unobligated,
      oblPct: b.oblPct, goal: b.goal, status: b.status, win, rest, restN };
  });
  const T = M && M.summary ? M.summary.total : {};
  const total = { approved: T.approved, obligated: T.obligated, unobligated: T.unobligated, oblPct: T.oblPct,
    win: months.map((m, k) => ({ cents: blocks.reduce((s, b) => s + b.win[k].cents, 0), n: blocks.reduce((s, b) => s + b.win[k].n, 0) })),
    rest: rest === null ? null : blocks.reduce((s, b) => s + b.rest, 0), restN: rest === null ? null : blocks.reduce((s, b) => s + b.restN, 0) };
  // the largest awards of each month, by requirement: its plan events not awarded and dated that month, added together
  const windows = months.map(m => {
    const list = [];
    for (const r of R) { let c = 0, hit = false; for (const e of r.events) if (!e.awarded && e.ym === m.ym) { c += e.cents; hit = true; } if (hit) list.push({ req: r, cents: c }); }
    list.sort((x, y) => y.cents - x.cents || eng_cmp(x.req.title, y.req.title) || eng_cmp(x.req.key, y.req.key));
    const shown = list.slice(0, N), rest = list.slice(N);
    return { ym: m.ym, label: m.label, days: m.days, cents: list.reduce((s, x) => s + x.cents, 0), n: list.length, top: shown, restN: rest.length, restC: rest.reduce((s, x) => s + x.cents, 0) };
  });
  let awarded = 0, due = 0;
  for (const r of R) for (const e of r.events) if (e.ym !== null && asOf !== '' && e.ym <= asOf) { if (e.awarded) { awarded += e.cents; due += e.cents; } else if (e.late) due += e.cents; }
  let awNow = 0; const awReqs = new Set();
  for (const r of R) for (const e of r.events) if (e.awarded && asOf !== '' && e.ym === asOf) { awNow += e.cents; awReqs.add(r.key); }
  const nextReqs = new Set();
  for (const r of R) for (const e of r.events) if (!e.awarded && months.some(m => m.ym === e.ym)) nextReqs.add(r.key);
  const isExp = b => b.curve === 'om1' || b.curve === 'p3', isGone = b => b.curve === 'om2' || b.curve === 'p4';
  const expiring = blocks.filter(isExp).map(b => {
    let toAward = 0;
    for (const r of R) if (r.ap === b.ap && r.fy === b.fy) for (const e of r.events) if (!e.awarded && e.ym !== null && e.ym <= sep) toAward += e.cents;
    return { key: b.key, apLabel: b.apLabel, fy: b.fy, unobligated: b.unobligated, toAward, noPlan: b.unobligated - toAward };
  });
  const expired = blocks.filter(isGone).map(b => ({ key: b.key, apLabel: b.apLabel, fy: b.fy, unobligated: b.unobligated }));
  return { asOf, asOfLabel: M ? M.asOfLabel : '', E, months, blocks, total, rest, windows, expiring, expired,
    tiles: { obligated: T.obligated, approved: T.approved, oblPct: T.oblPct, awarded: { cents: awNow, reqs: awReqs.size },
      toDate: { awarded, due, pct: due > 0 ? awarded / due : null }, next: { cents: C.next3.cents, n: C.next3.n, reqs: nextReqs.size },
      expiring: { cents: expiring.reduce((s, x) => s + x.unobligated, 0), n: expiring.length } } };
};

// ---------------------------------------------------------------------------------------------------------------
// §62 WILL IT REACH THE OSD GOAL BY SEPTEMBER (Brad, 24 Nov 2026, of a mock-up: "Go with B and build it"). Each block's
// own Obligation % month by month, as its slide block and the burn-up print it (actual through Data through, the plan
// after), read at September against September's OSD goal, and turned into dollars on the same base the % is of (the slide
// block's basis), so the $M and the % can never disagree. Nothing here is a new rule: it is the burn-up's last month.
//   O  SP.overviewOf(M, fy)
//   -> [{ key, ap, apLabel, fy, basis, now, land, goal, short, quarters: [{label, goal, plan, short}] }]
// now: the Obligation % of the last actual month (0 before any); land: September's; goal: September's OSD goal, null where
// the block has none. short: cents the plan, carried out as written, leaves under the goal at 30 Sep (0 when it reaches
// it); null with no goal. quarters: 31 Dec, 31 Mar, 30 Jun and 30 Sep, each the goal and the plan in cents of the basis,
// rounded to the cent, and what the plan leaves under the goal (never below 0); [] with no goal or no basis.
// ---------------------------------------------------------------------------------------------------------------
SP.goalLandingOf = function goalLandingOf(O) {
  const num = v => typeof v === 'number' && isFinite(v), QS = [[2, '31 Dec'], [5, '31 Mar'], [8, '30 Jun'], [11, '30 Sep']];
  return ((O && O.charts) || []).map(c => {
    const b = O.rows.find(r => r.key === c.key), sl = SP.slideOf(b) || {}, basis = num(sl.basis) ? sl.basis : 0, ms = c.months || [];
    const lastA = ms.reduce((a, x, i) => (x.kind === 'actual' && num(x.v) ? i : a), -1);
    const sep = ms[11] || {}, land = num(sep.v) ? sep.v : (lastA >= 0 ? ms[lastA].v : 0), goal = num(sep.goal) ? sep.goal : null;
    // the plan at a quarter's end: that month's %, else the last month before it that has one (a month with no figure has
    // nothing more landing in it)
    const pctAt = i => { for (let j = i; j >= 0; j--) if (num(ms[j] && ms[j].v)) return ms[j].v; return 0; };
    const quarters = goal === null || basis <= 0 ? [] : QS.filter(([i]) => num(ms[i] && ms[i].goal)).map(([i, label]) => {
      const g = Math.round(ms[i].goal * basis), p = Math.round(pctAt(i) * basis);
      return { label, goal: g, plan: p, short: Math.max(0, g - p) };
    });
    return { key: c.key, ap: b ? b.ap : null, apLabel: c.apLabel, fy: c.fy, basis, now: lastA >= 0 ? ms[lastA].v : 0, land, goal,
      short: goal === null ? null : Math.max(0, Math.round((goal - land) * basis)), quarters };
  });
};

// ---------------------------------------------------------------------------------------------------------------
// §62 WHAT MOVED SINCE THE LAST PULL: SP.diffPulls's lines (the pull on screen against the one it replaced), added up the
// way a reader asks it. A changed line's money that moved between months (diffPulls' `moved`, which leaves out what only
// grew or shrank in place) is "later" when the months it went to are, weighted by the dollars, later than the months it
// left, and "earlier" otherwise: a line that sent 10 to March and 4 back to November moved 14 and counts by where it ended
// up. New lines are their whole amount, dropped lines theirs, and a changed line's change in amount is "in place". A line
// with a row that could not be read is in none of them, as on What changed.
//   D     SP.diffPulls(previous, current, settings)
//   keep  (line) -> bool: the lines the pickers leave
//   -> { aps: [{ap, label, importedAt: [prev, cur]}], later, earlier, added, dropped, inPlace,
//        byPmo: [{label, later, earlier}] (most moved first), top: [{line, was, now, cents}] (moved later, most first),
//        restN, restC (the moved-later lines past the first `max`) }
// was / now: the months the line's moved money left and went to, most money first ([{ym, cents}]): a line can leave two
// months and land in one, and naming only the largest of each read "Apr 2027 to Mar 2027" on a line that moved later.
// ---------------------------------------------------------------------------------------------------------------
SP.movedOf = function movedOf(D, keep, max) {
  const out = { aps: [], later: 0, earlier: 0, added: 0, dropped: 0, inPlace: 0, byPmo: [], top: [], restN: 0, restC: 0 };
  const ok = typeof keep === 'function' ? keep : () => true, lim = Number.isInteger(max) && max > 0 ? max : 5;
  const ymN = ym => Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7));
  const most = L => L.slice().sort((a, b) => b.cents - a.cents || eng_cmp(a.ym, b.ym));
  const pm = new Map(), later = [];
  for (const ap of Object.keys(D || {})) {
    const d = D[ap];
    out.aps.push({ ap, label: d.label, importedAt: d.importedAt });
    for (const l of d.leaves.new) if (ok(l)) out.added += l.after;
    for (const l of d.leaves.gone) if (ok(l)) out.dropped += l.before;
    for (const l of d.leaves.changed) {
      if (!ok(l)) continue;
      out.inPlace += l.change;
      if (!l.moved || !l.moved.cents) continue;
      const w = L => { let s = 0, n = 0; for (const x of L) { s += ymN(x.ym) * x.cents; n += x.cents; } return n ? s / n : 0; };
      const isLater = w(l.moved.to) > w(l.moved.from), c = l.moved.cents;
      out[isLater ? 'later' : 'earlier'] += c;
      const k = SP.normKey(l.pmo);
      let p = pm.get(k);
      if (!p) pm.set(k, (p = { label: l.pmo, later: 0, earlier: 0 }));
      p[isLater ? 'later' : 'earlier'] += c;
      if (isLater) later.push({ line: l, was: most(l.moved.from), now: most(l.moved.to), cents: c });
    }
  }
  out.byPmo = [...pm.values()].sort((a, b) => (b.later + b.earlier) - (a.later + a.earlier) || eng_cmp(a.label, b.label));
  later.sort((a, b) => b.cents - a.cents || eng_cmp(a.line.key, b.line.key));
  out.top = later.slice(0, lim);
  out.restN = Math.max(0, later.length - lim);
  out.restC = later.slice(lim).reduce((s, x) => s + x.cents, 0);
  return out;
};

// ---------------------------------------------------------------------------------------------------------------
// §84 PERFORMANCE TO PLAN (Brad, 9 Dec 2026: "I'd like to align to a Performance to Plan end of year review somehow", "I want
// to be able to pull the end of year review at any point", "no set format, go with your draft"). The start-of-year pull is
// the PLAN; the pull on screen is NOW. Every figure follows the Services and Lanes switches (§88, Brad, 9 Dec 2026: "when I
// turn off mandatory, I need all the numbers throughout the page to reflect that change"):
//   - THE MONTHS, as every slide block does: SP.buildModel over each pull, in one calendar (Data through, from the
//     settings). Plan in a month = the start-of-year pull's money dated in it (every status: the spend plan as it stood);
//     Actual = the pull on screen's Actual Execution dated in it, for the months up to Data through (null after: no actual
//     yet). Both cumulative. To date = Prior Yr through the Data through month.
//   - WHY IT DIFFERS: the plan at the start and the plan now are those two models' own totals, the figures the tables above
//     it print, for the block and for each PMO. What lies between them is What changed's reading (SP.diffPulls) of the rows
//     those models count and no others: new plan events, dropped ones and amounts changed in place (and lines with a row
//     that could not be read, their own figure); moved later and earlier are the dollars that changed month. Until §88 it
//     read every row whatever the switches, so with Mandatory off the tables showed the discretionary plan and Why it
//     differs still explained the whole one. A + new - dropped + changed + unread = B on every block and every PMO, carried
//     as `check` with both sides, never assumed: the models' totals against the lines' changes, two workings out.
//   SP.ptpOf(startPulls, curPulls, settings, view, max, bae) -> {aps, missing, blocks, total}
//   bae: the BAE report loaded now, or null. Only its FY2025 O&M OBBBA marks are read (§103, item 184): both pulls' rows of a
//   budget it marks are left out, as the Summary leaves them out; a pull keeps no report of its own, so the start of the
//   year is judged by the report loaded now.
//   aps: [{ap, label, startAt, nowAt}] the appropriations with both pulls; missing: [{ap, label}] those on screen with no start.
// ---------------------------------------------------------------------------------------------------------------
function eng_ptpSide(b) {
  // per column: the money (every status) and the Actual Execution, from the block's own counted rows; PMOs and IPTs likewise
  const money = eng_zeros(), exec = eng_zeros(), pmos = new Map();
  for (const r of b ? b.rows : []) {
    money[r.col] += r.cents;
    if (r.d.status === 'exec') exec[r.col] += r.cents;
    let p = pmos.get(r.d.k.pmo);
    if (!p) pmos.set(r.d.k.pmo, (p = { sp: new Map(), money: eng_zeros(), exec: eng_zeros(), obligated: 0, total: 0, ipts: new Map() }));
    eng_tally(p.sp, eng_txt(r.d.pmo));
    p.money[r.col] += r.cents; p.total += r.cents;
    if (r.d.status === 'exec') { p.exec[r.col] += r.cents; p.obligated += r.cents; }
    const sub = r.d.more && typeof r.d.more.sub === 'string' ? r.d.more.sub : '', sk = SP.normKey(sub);
    if (sk !== '') {
      let t = p.ipts.get(sk);
      if (!t) p.ipts.set(sk, (t = { sp: new Map(), money: eng_zeros(), exec: eng_zeros(), obligated: 0, total: 0 }));
      eng_tally(t.sp, sub);
      t.money[r.col] += r.cents; t.total += r.cents;
      if (r.d.status === 'exec') { t.exec[r.col] += r.cents; t.obligated += r.cents; }
    }
  }
  return { money, exec, pmos, obligated: b ? b.obligated : 0, total: b ? b.approved : 0 };
}
function eng_ptpFigs(s, n, cx) {
  // s: the start side's {money, total}; n: now's {exec, obligated}; either may be absent (a PMO in one pull only)
  const plan = s ? s.money : eng_zeros(), ex = n ? n.exec : eng_zeros(), planYear = s ? s.total : 0, obligated = n ? n.obligated : 0;
  let planToDate = 0, actualToDate = 0;
  for (let i = 0; i <= cx.asOfIndex; i++) { planToDate += plan[i]; actualToDate += ex[i]; }
  return { planYear, planNow: n ? n.total : 0, planToDate, actualToDate, obligated, diffToDate: actualToDate - planToDate,
    pctToDate: planToDate !== 0 ? actualToDate / planToDate : null, pctOfPlan: planYear !== 0 ? obligated / planYear : null };
}
function eng_ptpMonths(cols, ai, plan, exec, planYear, goalAt) {
  // the months of a block, or of one office in it (§105): the same rule for both, so an office's page and the roll-up agree
  const months = [];
  let cp = 0, ca = 0;
  for (let i = 0; i < ENG_NC; i++) {
    const c = cols[i], closed = i <= ai;
    const nodate = i === ENG_NODATE;
    if (!nodate) { cp += plan[i]; if (closed) ca += exec[i]; }
    months.push({ id: c.id, label: c.label, plan: plan[i], actual: closed || nodate || exec[i] !== 0 ? exec[i] : null,
      diff: closed ? exec[i] - plan[i] : null,
      cumPlan: nodate ? null : cp, cumActual: nodate || !closed ? null : ca,
      cumPlanPct: nodate || !planYear ? null : cp / planYear, cumActualPct: nodate || !closed || !planYear ? null : ca / planYear,
      goal: goalAt(i) });
  }
  return months;
}
SP.ptpOf = function ptpOf(startPulls, curPulls, settings, view, max, bae) {
  const out = { aps: [], missing: [], blocks: [], total: null };
  const S0 = startPulls && typeof startPulls === 'object' ? startPulls : {}, C0 = curPulls && typeof curPulls === 'object' ? curPulls : {};
  const both = ENG_AP_IDS.filter(ap => S0[ap] && C0[ap]);
  for (const ap of ENG_AP_IDS) if (C0[ap] && !S0[ap]) out.missing.push({ ap, label: SP.apLabel(ap) });
  if (!both.length) return out;
  const pick = P => { const o = {}; for (const ap of both) o[ap] = P[ap]; return o; };
  const marks = SP.baeObbbaKeys(eng_baeOf(eng_keepBae(bae, settings).bae));   // §103 the report's marks, as the Summary reads them
  const Ms = SP.buildModel(pick(S0), settings, view, null, { obMarks: marks }), Mn = SP.buildModel(pick(C0), settings, view, null, { obMarks: marks });
  const cx = { asOfIndex: Mn.asOfIndex };
  // §88 the rows Why it differs reads, in both pulls: the ones the two models above count. The switches (eng_shows), and never
  // FY2025 O&M OBBBA funding (§15: left out of every figure; by its own name, or by the loaded report's mark, §103). A row that cannot be read is kept where the switches show it, so it still marks its line as not read; one of a
  // service or lane that is off is hidden with the rest of that service or lane.
  const V = eng_view(view);
  const seen = P => { const o = {}; for (const ap of both) { const p = P[ap];
    o[ap] = Array.isArray(p.rows) ? Object.assign({}, p, { rows: p.rows.filter(row => { const x = SP.deriveRow(row, settings); return eng_shows(V, x) && !SP.isObbba25(x.budget, x.fy, ap, marks.has(SP.normKey(x.budget))); }) }) : p; }
    return o; };
  const D = SP.diffPulls(seen(S0), seen(C0), settings);
  const lim = Number.isInteger(max) && max > 0 ? max : 10;
  for (const ap of both) out.aps.push({ ap, label: SP.apLabel(ap), startAt: S0[ap].importedAt || null, nowAt: C0[ap].importedAt || null });
  const keys = [...new Set([...Ms.blocks, ...Mn.blocks].map(b => b.key))];
  const order = k => { const i = k.indexOf('|'); return [ENG_AP_IDS.indexOf(k.slice(0, i)), Number(k.slice(i + 1))]; };
  keys.sort((a, b) => { const x = order(a), y = order(b); return x[0] - y[0] || x[1] - y[1]; });
  const tot = { planYear: 0, planToDate: 0, actualToDate: 0, obligated: 0 };
  for (const key of keys) {
    const bs = Ms.blocks.find(b => b.key === key) || null, bn = Mn.blocks.find(b => b.key === key) || null, any = bn || bs;
    const s = eng_ptpSide(bs), n = eng_ptpSide(bn);
    const f = eng_ptpFigs(s, n, cx);
    // the months: plan, actual, both cumulative over the year's plan, and the OSD goal of each month. Actual is every closed
    // month, No date, and a month not yet closed that already holds an obligation (dated ahead of Data through): so the actual
    // cells add up to obligated now, and the closed ones to actual to date (review, 9 Dec 2026). The difference and the
    // cumulative actual are of closed months only.
    const months = eng_ptpMonths(Mn.cols, cx.asOfIndex, s.money, n.exec, f.planYear, i => (any.goalC ? any.goalC[i] : null));
    const goal = any.goal;
    // PMOs (and their IPTs) of the months, over both pulls, in PMO order
    const pk = [...new Set([...s.pmos.keys(), ...n.pmos.keys()])].sort(eng_pmoKeyCmp);
    const pmos = pk.map(k => {
      const ps = s.pmos.get(k), pn = n.pmos.get(k), sp = new Map();
      for (const q of [ps, pn]) if (q) for (const [w, c] of q.sp) sp.set(w, (sp.get(w) || 0) + c);
      const ik = [...new Set([...(ps ? ps.ipts.keys() : []), ...(pn ? pn.ipts.keys() : [])])].sort(eng_cmp);
      const ipts = ik.map(j => {
        const ts = ps && ps.ipts.get(j), tn = pn && pn.ipts.get(j), tsp = new Map();
        for (const q of [ts, tn]) if (q) for (const [w, c] of q.sp) tsp.set(w, (tsp.get(w) || 0) + c);
        return Object.assign({ key: j, label: eng_major(tsp, ''), plan: ts ? ts.money.slice() : eng_zeros(), exec: tn ? tn.exec.slice() : eng_zeros() }, eng_ptpFigs(ts, tn, cx));
      });
      // §101 the office's own months (plan at the start, Actual Execution now, by column), as the Annual Outlook reads one PMO
      return Object.assign({ key: k, label: eng_major(sp, ENG_BLANK.pmo), ipts, plan: ps ? ps.money.slice() : eng_zeros(), exec: pn ? pn.exec.slice() : eng_zeros() }, eng_ptpFigs(ps, pn, cx));
    });
    // why (§88): the plan at the start and the plan now are the months' own, s and n; the changes between them are the lines of
    // the rows they count (D). The same rows, worked out twice, so the check below is a real one
    const d = D[any.ap], fy = any.fy;
    const why = { start: s.total, now: n.total, added: 0, dropped: 0, inPlace: 0, unread: 0, later: 0, earlier: 0, byPmo: [], top: [], restN: 0, restC: 0 };
    const pm = new Map(), lines = [];
    const pAdd = (key, label) => { const p = { key, label, start: 0, now: 0, added: 0, dropped: 0, inPlace: 0, unread: 0, later: 0, earlier: 0 }; pm.set(key, p); return p; };
    const pOf = l => pm.get(l.parts[2]) || pAdd(l.parts[2], l.pmo);
    if (d) {
      for (const l of d.leaves.new) if (l.fy === fy) { why.added += l.after; pOf(l).added += l.after; l.kind = 'new'; lines.push(l); }
      for (const l of d.leaves.gone) if (l.fy === fy) { why.dropped += l.before; pOf(l).dropped += l.before; l.kind = 'gone'; lines.push(l); }
      for (const l of d.leaves.changed) if (l.fy === fy) { why.inPlace += l.change; pOf(l).inPlace += l.change; l.kind = 'changed'; lines.push(l); }
      for (const l of d.leaves.unread) if (l.fy === fy) { why.unread += l.change; pOf(l).unread += l.change; l.kind = 'unread'; lines.push(l); }
      const X = SP.movedOf({ [any.ap]: d }, l => l.fy === fy);
      why.later = X.later; why.earlier = X.earlier;
      for (const p of pm.values()) {
        const Y = SP.movedOf({ [any.ap]: d }, l => l.fy === fy && l.parts[2] === p.key);
        p.later = Y.later; p.earlier = Y.earlier;
      }
    }
    // each PMO's plan at the start and now: the PMO table's own figures, as the block's are the first table's. A PMO none of
    // whose lines changed is in no list above, and is named as that table names it
    for (const t of pmos) {
      const ps = s.pmos.get(t.key), pn = n.pmos.get(t.key), p = pm.get(t.key) || pAdd(t.key, t.label);
      p.start = ps ? ps.total : 0; p.now = pn ? pn.total : 0;
    }
    why.byPmo = [...pm.values()].filter(p => p.start || p.now || p.added || p.dropped || p.inPlace || p.unread || p.later || p.earlier)
      .map(p => Object.assign(p, { check: { want: p.now, got: p.start + p.added - p.dropped + p.inPlace + p.unread } }))
      .sort((a, b) => eng_pmoKeyCmp(a.key, b.key));
    why.check = { want: why.now, got: why.start + why.added - why.dropped + why.inPlace + why.unread };
    lines.sort(eng_bigFirst);
    why.lines = lines;   // §101 every line, most first: the Annual Outlook reads one office's
    why.top = lines.slice(0, lim);
    why.restN = Math.max(0, lines.length - lim);
    why.restC = lines.slice(lim).reduce((a, l) => a + l.size, 0);
    const blk = Object.assign({ key, ap: any.ap, apLabel: SP.apLabel(any.ap), fy, goal, status: SP.statusOf(f.pctOfPlan, goal), months, pmos, why,
      curve: any.curve, plan: s.money.slice(), exec: n.exec.slice() }, f);
    out.blocks.push(blk);
    for (const k of Object.keys(tot)) tot[k] += f[k];
  }
  out.total = Object.assign(tot, { diffToDate: tot.actualToDate - tot.planToDate, pctToDate: tot.planToDate ? tot.actualToDate / tot.planToDate : null,
    pctOfPlan: tot.planYear ? tot.obligated / tot.planYear : null });
  out.asOfLabel = Mn.asOfLabel;
  // §103 (item 185) what is shown is said of both pulls the page reads: a switch that hides a row of the start of the year
  // is named, even where the pull on screen has no such row (Service not identified)
  out.shown = eng_shown(V, { svc: new Set(Ms.present.services.concat(Mn.present.services)) });
  out.models = { start: Ms, now: Mn };   // §101 the two models it read, for the Annual Outlook's awards
  out.max = lim; out.asOfIndex = cx.asOfIndex;   // §105 for SP.ptpPmoOf: how many changes a block lists, and the last closed month
  return out;
};
// ---------------------------------------------------------------------------------------------------------------
// §105 PLAN VS ACTUAL FOR ONE PMO (item 204, Brad, 14 Dec 2026: "For Plans vs Actuals, can we make this filterable by PMO as
// well? I like the total roll up but it would be useful for the PMOs as well. Allows them to see what changed over time to
// assist with briefings."). No new sum: SP.ptpOf already works out every office's figures, months, IPTs and Why it differs
// (with its own check) and names each changed line's office. This reads one office out of it, in the shape SP.ptpOf answers,
// so the view, the workbook sheet and the slide pictures draw one office's page as they draw the roll-up.
//   SP.ptpPmosOf(X) -> [{key, label}] every office in any block, in PMO order
//   SP.ptpPmoOf(X, key) -> X for that office (X itself for null); blocks the office has nothing in are left out. Each block:
//     its figures, months and IPTs the office's; why the office's byPmo line, with only its changed lines; the goal the block's
//     (it is by month, not by office) and the status the office's % of the year's plan against it; moved: the plan events that
//     left this office for another, or came from one, between the two pulls (each pull files a line under the office it names,
//     so such a line is dropped here and new there: said, never hidden, and every office still adds up).
// ---------------------------------------------------------------------------------------------------------------
SP.ptpPmosOf = function ptpPmosOf(X) {
  const m = new Map();
  for (const b of X && X.blocks ? X.blocks : []) for (const p of b.pmos) if (!m.has(p.key)) m.set(p.key, { key: p.key, label: p.label });
  return [...m.values()].sort((a, b) => eng_pmoKeyCmp(a.key, b.key));
};
SP.ptpPmoOf = function ptpPmoOf(X, key) {
  if (!X || key === null || key === undefined) return X;
  const lim = Number.isInteger(X.max) && X.max > 0 ? X.max : 10, ai = Number.isInteger(X.asOfIndex) ? X.asOfIndex : -1;
  const office = SP.ptpPmosOf(X).find(p => p.key === key) || null;
  const zero = { start: 0, now: 0, added: 0, dropped: 0, inPlace: 0, unread: 0, later: 0, earlier: 0 };
  const same = l => JSON.stringify([l.parts[0], l.parts[1], l.parts[3], l.parts[4], l.parts[5]]);   // the line but for its office
  const blocks = [];
  for (const b of X.blocks) {
    const P = b.pmos.find(p => p.key === key);
    if (!P) continue;
    const W = b.why.byPmo.find(p => p.key === key) || Object.assign({ key, label: P.label, check: { want: 0, got: 0 } }, zero);
    const all = b.why.lines || [], lines = all.filter(l => l.parts[2] === key);
    const moved = [];
    for (const l of lines) {
      if (l.kind !== 'gone' && l.kind !== 'new') continue;
      const o = all.find(x => x.parts[2] !== key && x.kind === (l.kind === 'gone' ? 'new' : 'gone') && same(x) === same(l));
      if (o) moved.push({ dir: l.kind === 'gone' ? 'out' : 'in', title: l.title, pe: l.pe, pmo: o.pmo, cents: l.kind === 'gone' ? l.before : l.after });
    }
    const why = Object.assign({}, zero, { start: W.start, now: W.now, added: W.added, dropped: W.dropped, inPlace: W.inPlace, unread: W.unread, later: W.later, earlier: W.earlier },
      { byPmo: [W], check: W.check, lines, top: lines.slice(0, lim), restN: Math.max(0, lines.length - lim), restC: lines.slice(lim).reduce((a, l) => a + l.size, 0), moved });
    const figs = {};
    for (const k of ['planYear', 'planNow', 'planToDate', 'actualToDate', 'obligated', 'diffToDate', 'pctToDate', 'pctOfPlan']) figs[k] = P[k];
    blocks.push(Object.assign({}, b, figs, { pmo: { key, label: P.label }, months: eng_ptpMonths(b.months, ai, P.plan, P.exec, P.planYear, i => b.months[i].goal),
      pmos: [P], why, status: SP.statusOf(P.pctOfPlan, b.goal), plan: P.plan.slice(), exec: P.exec.slice() }));
  }
  const tot = { planYear: 0, planToDate: 0, actualToDate: 0, obligated: 0 };
  for (const b of blocks) for (const k of Object.keys(tot)) tot[k] += b[k];
  const total = Object.assign(tot, { diffToDate: tot.actualToDate - tot.planToDate, pctToDate: tot.planToDate ? tot.actualToDate / tot.planToDate : null,
    pctOfPlan: tot.planYear ? tot.obligated / tot.planYear : null });
  return Object.assign({}, X, { blocks, total, pmo: office || { key, label: key } });
};
// the line under the title, the sheet's and the view's, naming the office (§105)
SP.ptpPmoLine = function ptpPmoLine(P) { return 'PMO: ' + P.label + ' only. Every figure is this office’s; All PMOs shows the whole portfolio.'; };
// what a plan event moving between offices does to one office's page, said where it happens (§105)
SP.ptpMovedText = function ptpMovedText(b) {
  const mv = b && b.why && b.why.moved ? b.why.moved : [];
  if (!mv.length) return '';
  return 'Moved between PMOs since the start of the year: ' + mv.map(m => m.title + ', ' + m.pe + ', $' + SP.fmtMText(m.cents) + 'M, ' + (m.dir === 'out' ? 'went to ' : 'came from ') + m.pmo).join('; ')
    + '. Each pull files a plan event under the PMO it names, so ' + (mv.length === 1 ? 'it reads' : 'they read') + ' here as '
    + (mv.every(m => m.dir === 'out') ? 'dropped' : mv.every(m => m.dir === 'in') ? 'new' : 'dropped or new') + ', and the other way under the other PMO; All PMOs counts each once.';
};
// ---------------------------------------------------------------------------------------------------------------
// §101 THE ANNUAL OUTLOOK: THE YEAR IN REVIEW (Brad, 13 Dec 2026: "I need the end of year to be a solid enhancement over the
// monthly outlook. This is the end of year summary. I'm ok with it being two pages. I want it to have insights and data that
// helps us review the year"; "Let's add the unfunded start against end. If we can add IPT split too, that would be good, but
// only for PMO reports"; "Go consolidated and an appropriation review. Do both"). Nothing here is a new figure: it reads
// Performance to Plan's model (SP.ptpOf: the start-of-year pull is the PLAN, the pull on screen is the YEAR END, both under the
// Services and Lanes switches) and reads it for one appropriation, one office, or all of them.
//   X     SP.ptpOf(start, now, settings, view, big): every line of Why it differs in why.lines
//   o     { ap: null | appropriation, pmo: null | PMO key, record: SP.monthRecordOf's, ufrStart: {ap: lines | null},
//           ufrNow: lines, top }   ufr lines are SP.ufrView's (tracker lines: amounts by the services shown, sum, pmoKey)
//   -> { ap, pmo, pmoLabel, aps, missing, E, asOf, asOfLabel, results: {rows, total}, months, quarters, pace, awards,
//        score: {by: 'pmo'|'ipt', rows, total}, ufr, next, bridge, lines }
// RESULTS: each block's plan at the start and at year end, obligated, % of the plan at year end against the OSD goal for Data
// through, and what is not obligated: an O&M first year or a procurement third year is its last year to obligate ('expires'),
// one past it is 'expired', any other carries into the next year ('carries').
// MONTHS (Oct to Sep): obligated in each month is the year-end pull's Actual Execution dated in it; to date adds Prior Yr; the
// plan at each month end is this file's record of that month's last import (SP.monthRecordOf), null where none was recorded
// (and for one office, an import before §101). % obligated = to date over that plan, or over the plan at year end where the
// month has no record (est: true). The goal is each block's goal for the month, weighted by its plan at year end.
// §102: with a service or lane switched off (byView) no month reads the record, which keeps every service and lane; the last
// closed month's to date also counts the obligated money dated in no closed month (undated), so it equals Results' Obligated.
// AWARDS: every plan event the start of the year planned, not awarded then and dated Oct to Sep of the execution year, by
// requirement and plan event (the start's earliest month). In the year-end pull: awarded since (the earliest new award: on
// time in the planned month, early, 1–2 or 3+ months late); still planned (later this year, in the next year, or not awarded
// and due); or gone from the plan (dropped). On time % is of the plan events due by Data through.
// UNFUNDED: the tracker's lines at the start of the year (kept with it, §101) against the list now, matched by appropriation,
// year and CCaR record (else title): still on the list, left it (funded: the year-end plan holds that record; else removed),
// added. Start - left + added + change of those still on it = end, carried as `check`.
SP.ANNUAL_TOP = 5;
SP.annualOf = function annualOf(X, o) {
  const opt = o || {}, apPick = opt.ap || null, pk = opt.pmo === null || opt.pmo === undefined ? null : opt.pmo;
  const N = Number.isInteger(opt.top) && opt.top > 0 ? opt.top : SP.ANNUAL_TOP;
  const Ms = X && X.models ? X.models.start : null, Mn = X && X.models ? X.models.now : null;
  const E = Mn ? Mn.E : null, asOf = Mn && typeof Mn.asOf === 'string' ? Mn.asOf : '', ai = Mn ? Mn.asOfIndex : -1;
  const out = { ap: apPick, pmo: pk, pmoLabel: null, aps: (X && X.aps ? X.aps : []).filter(a => !apPick || a.ap === apPick),
    missing: (X && X.missing ? X.missing : []).filter(a => !apPick || a.ap === apPick), E, asOf, asOfLabel: X ? X.asOfLabel : '' };
  const sum = a => a.reduce((t, v) => t + v, 0);
  const ymN = eng_ymN;
  const ymOf = eng_ymOf;
  // the blocks, each read whole or as one office's part
  const parts = [];
  for (const b of (X && X.blocks ? X.blocks : []).filter(b => !apPick || b.ap === apPick)) {
    if (pk === null) { parts.push({ b, start: b.planYear, now: b.planNow, obligated: b.obligated, plan: b.plan, exec: b.exec, why: b.why, lines: b.why.lines || [] }); continue; }
    const P = b.pmos.find(p => p.key === pk), W = b.why.byPmo.find(p => p.key === pk);
    if (!P && !W) continue;
    if (P && out.pmoLabel === null) out.pmoLabel = P.label;
    parts.push({ b, P, start: W ? W.start : P.planYear, now: W ? W.now : P.planNow, obligated: P ? P.obligated : 0, plan: P ? P.plan : eng_zeros(), exec: P ? P.exec : eng_zeros(),
      why: W || { start: 0, now: 0, added: 0, dropped: 0, inPlace: 0, unread: 0, later: 0, earlier: 0 }, lines: (b.why.lines || []).filter(l => l.parts[2] === pk) });
  }
  const fate = c => (c === 'om1' || c === 'p3' ? 'expires' : c === 'om2' || c === 'p4' ? 'expired' : 'carries');
  // RESULTS
  const rows = parts.map(x => {
    const pct = x.now ? x.obligated / x.now : null, goal = typeof x.b.goal === 'number' ? x.b.goal : null;
    return { key: x.b.key, ap: x.b.ap, apLabel: x.b.apLabel, fy: x.b.fy, curve: x.b.curve, start: x.start, now: x.now, change: x.now - x.start, obligated: x.obligated,
      pct, goal, status: SP.statusOf(pct, goal), notObl: x.now - x.obligated, fate: fate(x.b.curve) };
  });
  const wGoal = (ws, gs) => { let a = 0, w = 0; ws.forEach((v, i) => { if (typeof gs[i] === 'number' && v > 0) { a += gs[i] * v; w += v; } }); return w ? a / w : null; };
  const T = { start: sum(rows.map(r => r.start)), now: sum(rows.map(r => r.now)), obligated: sum(rows.map(r => r.obligated)) };
  T.change = T.now - T.start; T.notObl = T.now - T.obligated; T.pct = T.now ? T.obligated / T.now : null;
  T.goal = wGoal(rows.map(r => r.now), rows.map(r => r.goal)); T.status = SP.statusOf(T.pct, T.goal);
  T.expires = sum(rows.filter(r => r.fate === 'expires').map(r => r.notObl)); T.carries = sum(rows.filter(r => r.fate === 'carries').map(r => r.notObl));
  T.expired = sum(rows.filter(r => r.fate === 'expired').map(r => r.notObl));
  out.results = { rows, total: T };
  // MONTHS
  const R = opt.record && typeof opt.record === 'object' ? opt.record : {};
  // §102 the import record keeps every service and both lanes, so with a switch off its month-end plan is not the plan the
  // obligated figures are counted against: the month is measured against the plan at year end as the switches leave it,
  // marked *, as a month with no record is (math review, 13 Dec 2026: with USAF off a month read 14.26% against Results' 18.54%)
  const byView = !!(X && X.shown && X.shown.all === false);
  out.byView = byView;
  const recOf = (ym, x) => {
    if (byView) return null;
    const A = Object.prototype.hasOwnProperty.call(R, x.b.ap) ? R[x.b.ap] : null, e = A && Object.prototype.hasOwnProperty.call(A, ym) ? A[ym] : null;
    if (!e) return null;
    const fy = String(x.b.fy);
    if (pk === null) { const t = e.totals && Object.prototype.hasOwnProperty.call(e.totals, fy) ? e.totals[fy] : null; return t ? t.approved : 0; }
    if (!e.pmo) return null;
    const p = Object.prototype.hasOwnProperty.call(e.pmo, fy) && Object.prototype.hasOwnProperty.call(e.pmo[fy], pk) ? e.pmo[fy][pk] : null;
    return p ? p[0] : 0;
  };
  const months = [];
  // §102 obligations with no date, or dated after the last closed month (later in the year, or after September), are in
  // Results' Obligated and in no closed month: the last closed month's to date counts them, so it ends where Results does
  // (math review, 13 Dec 2026: $1.33M short)
  const undated = sum(parts.map(x => x.exec[ENG_NEXT] + x.exec[ENG_NODATE] + sum(x.exec.slice(Math.max(1, ai + 1), 13))));
  out.undated = undated;
  let cum = sum(parts.map(x => x.exec[0])), prevAp = null;
  for (let i = 1; i <= 12; i++) {
    const ym = Number.isInteger(E) ? ymOf((E - 1) * 12 + 9 + i - 1) : '', closed = i <= ai;
    const inMonth = sum(parts.map(x => x.exec[i]));
    if (closed) cum += inMonth;
    if (closed && i === Math.min(ai, 12)) cum += undated;
    const recs = parts.map(x => recOf(ym, x)), approved = parts.length && recs.every(v => v !== null) ? sum(recs) : null;
    const goal = wGoal(parts.map(x => x.now), parts.map(x => (x.b.months[i] ? x.b.months[i].goal : null)));
    const base = approved !== null ? approved : T.now, pct = closed && base ? cum / base : null;
    months.push({ ym, label: SP.ymWords(ym), closed, approved, change: approved !== null && prevAp !== null ? approved - prevAp : null, inMonth: closed ? inMonth : null,
      toDate: closed ? cum : null, pct, est: closed && approved === null, goal, against: pct !== null && goal !== null ? pct - goal : null, status: closed ? SP.statusOf(pct, goal) : null });
    if (approved !== null) prevAp = approved;
  }
  out.months = months;
  const inYear = sum(months.filter(m => m.closed).map(m => m.inMonth));
  out.quarters = [0, 1, 2, 3].map(q => {
    const ms = months.slice(q * 3, q * 3 + 3), shut = ms.filter(m => m.closed);
    const c = shut.length ? sum(shut.map(m => m.inMonth)) : null;
    return { label: 'Q' + (q + 1), closed: shut.length === 3, cents: c, share: c !== null && inYear ? c / inYear : null };
  });
  const graded = months.filter(m => m.closed && m.goal !== null && m.pct !== null);
  out.pace = { months: graded.length, atGoal: graded.filter(m => m.pct >= m.goal - ENG_EPS).length, inYear, sep: months[11].closed ? months[11].inMonth : null };
  // AWARDS
  const inScope = new Set(parts.map(x => x.b.key));
  const reqsOf = M => (M ? SP.requirementsOf(M) : []).filter(r => inScope.has(r.ap + '|' + r.fy) && (pk === null || r.pmoKey === pk));
  const R0 = reqsOf(Ms), R1 = reqsOf(Mn), byNow = new Map(R1.map(r => [r.key, r]));
  const from = Number.isInteger(E) ? (E - 1) + '-10' : '', to = Number.isInteger(E) ? E + '-09' : '';
  const units = [];
  for (const r0 of R0) {
    const pes = new Map();
    for (const e of r0.events) if (!e.awarded && e.ym !== null && e.ym >= from && e.ym <= to) {
      const k = SP.normKey(e.pe);
      const u = pes.get(k) || { pe: e.pe, sub: e.sub, planYm: e.ym, cents: 0 };
      if (e.ym < u.planYm) u.planYm = e.ym;
      u.cents += e.cents; pes.set(k, u);
    }
    const r1 = byNow.get(r0.key);
    for (const [k, u] of pes) {
      const had = new Set(r0.events.filter(e => e.awarded && SP.normKey(e.pe) === k).map(e => e.ym === null ? '' : e.ym));
      const ev = r1 ? r1.events.filter(e => SP.normKey(e.pe) === k) : [];
      const aw = ev.filter(e => e.awarded && !had.has(e.ym === null ? '' : e.ym)).sort((a, b) => (a.ym === null) - (b.ym === null) || eng_cmp(a.ym || '', b.ym || ''));
      const open = ev.filter(e => !e.awarded).sort((a, b) => (a.ym === null) - (b.ym === null) || eng_cmp(a.ym || '', b.ym || ''));
      let outcome, awYm = null, late = null, nextYm = null;
      if (aw.length) {
        awYm = aw[0].ym;
        if (awYm === null) outcome = 'nodate';
        else { late = ymN(awYm) - ymN(u.planYm); outcome = late === 0 ? 'ontime' : late < 0 ? 'early' : late <= 2 ? 'late' : 'late3'; }
      } else if (!ev.length) outcome = 'dropped';
      else {
        nextYm = open.length ? open[0].ym : null;
        outcome = nextYm !== null && nextYm > to ? 'nextfy' : nextYm !== null && nextYm > asOf ? 'later' : 'open';
      }
      units.push({ req: r0, sub: u.sub, pe: u.pe, planYm: u.planYm, cents: u.cents, outcome, awYm, late, nextYm, due: asOf !== '' && u.planYm <= asOf });
    }
  }
  const OUT = ['ontime', 'early', 'late', 'late3', 'nodate', 'open', 'nextfy', 'later', 'dropped'];
  const tally = us => { const t = {}; for (const k of OUT) { const x = us.filter(u => u.outcome === k); t[k] = { n: x.length, cents: sum(x.map(u => u.cents)) }; } return t; };
  const rate = us => { const d = us.filter(u => u.due); return d.length ? d.filter(u => u.outcome === 'ontime').length / d.length : null; };
  const lateAvg = us => { const l = us.filter(u => u.outcome === 'late' || u.outcome === 'late3'); return l.length ? sum(l.map(u => u.late)) / l.length : null; };
  out.awards = { n: units.length, cents: sum(units.map(u => u.cents)), due: units.filter(u => u.due).length, by: tally(units), onTime: rate(units), lateAvg: lateAvg(units),
    months: months.map(m => ({ ym: m.ym, label: m.label, by: tally(units.filter(u => u.planYm === m.ym)) })) };
  // THE SCORECARD: each office, or each IPT of the one office picked
  const newReq = R1.filter(r => !R0.some(q => q.key === r.key)), goneReq = R0.filter(r => !byNow.has(r.key));
  const groups = new Map();
  const gOf = (key, label) => groups.get(key) || (groups.set(key, { key, label, start: 0, now: 0, obligated: 0, units: [], newN: 0, droppedN: 0 }), groups.get(key));
  // an IPT is the Sub-PMO of the rows: a plan event's is its own rows'; a requirement new or dropped is counted under its first plan event's
  const subOf = r => (r.events.length ? r.events[0].sub : ''), noIpt = 'No IPT given';
  if (pk === null) {
    for (const x of parts) for (const P of x.b.pmos) { const g = gOf(P.key, P.label); g.start += P.planYear; g.now += P.planNow; g.obligated += P.obligated; }
    for (const u of units) gOf(u.req.pmoKey, u.req.pmo).units.push(u);
    for (const r of newReq) gOf(r.pmoKey, r.pmo).newN++;
    for (const r of goneReq) gOf(r.pmoKey, r.pmo).droppedN++;
  } else {
    for (const x of parts) {
      if (!x.P) continue;
      let s0 = x.P.planYear, s1 = x.P.planNow, ob = x.P.obligated;
      for (const t of x.P.ipts) { const g = gOf(t.key, t.label); g.start += t.planYear; g.now += t.planNow; g.obligated += t.obligated; s0 -= t.planYear; s1 -= t.planNow; ob -= t.obligated; }
      if (s0 || s1 || ob) { const g = gOf('', noIpt); g.start += s0; g.now += s1; g.obligated += ob; }
    }
    for (const u of units) gOf(SP.normKey(u.sub), u.sub || noIpt).units.push(u);
    for (const r of newReq) gOf(SP.normKey(subOf(r)), subOf(r) || noIpt).newN++;
    for (const r of goneReq) gOf(SP.normKey(subOf(r)), subOf(r) || noIpt).droppedN++;
  }
  const srow = g => ({ key: g.key, label: g.label, start: g.start, now: g.now, change: g.now - g.start, obligated: g.obligated, pct: g.now ? g.obligated / g.now : null,
    onTime: rate(g.units), lateAvg: lateAvg(g.units), due: g.units.filter(u => u.due).length, newN: g.newN, droppedN: g.droppedN });
  const srows = [...groups.values()].map(srow).filter(r => r.start || r.now || r.obligated || r.due || r.newN || r.droppedN)
    .sort((a, b) => (pk === null ? eng_pmoKeyCmp(a.key, b.key) : (a.key === '') - (b.key === '') || eng_cmp(a.label, b.label)));
  out.score = { by: pk === null ? 'pmo' : 'ipt', rows: srows,
    total: { start: T.start, now: T.now, change: T.change, obligated: T.obligated, pct: T.pct, onTime: out.awards.onTime, lateAvg: out.awards.lateAvg, due: out.awards.due, newN: newReq.length, droppedN: goneReq.length } };
  // UNFUNDED: start of the year against now
  const US = opt.ufrStart && typeof opt.ufrStart === 'object' ? opt.ufrStart : {}, apsIn = [...new Set(parts.map(x => x.b.ap))];
  const kept = apsIn.filter(ap => Array.isArray(US[ap])), notKept = apsIn.filter(ap => !Array.isArray(US[ap]));
  const uKey = l => l.ap + '|' + l.fy + '|' + (SP.normKey(l.ccar) !== '' ? 'c' + SP.normKey(l.ccar) : 't' + SP.normKey(l.title));
  const uIn = l => kept.includes(l.ap) && (pk === null || l.pmoKey === pk);
  const U0 = kept.flatMap(ap => US[ap]).filter(uIn), U1 = (Array.isArray(opt.ufrNow) ? opt.ufrNow : []).filter(uIn);
  const m0 = new Map(), m1 = new Map();
  for (const l of U0) { const k = uKey(l), x = m0.get(k) || { l, cents: 0 }; x.cents += l.sum; m0.set(k, x); }
  for (const l of U1) { const k = uKey(l), x = m1.get(k) || { l, cents: 0 }; x.cents += l.sum; m1.set(k, x); }
  const planKeys = new Set();
  for (const r of (Mn ? SP.requirementsOf(Mn) : [])) if (r.planned > 0) { planKeys.add(r.ap + '|' + r.fy + '|c' + SP.normKey(r.ccar)); planKeys.add(r.ap + '|' + r.fy + '|t' + SP.normKey(r.title)); }
  const U = { kept: kept.map(ap => SP.apLabel(ap)), notKept: notKept.map(ap => SP.apLabel(ap)), start: { n: m0.size, cents: 0 }, end: { n: m1.size, cents: 0 },
    stayed: { n: 0, start: 0, end: 0 }, funded: { n: 0, cents: 0 }, removed: { n: 0, cents: 0 }, added: { n: 0, cents: 0 }, top: [] };
  for (const [k, x] of m0) {
    U.start.cents += x.cents;
    if (m1.has(k)) { U.stayed.n++; U.stayed.start += x.cents; U.stayed.end += m1.get(k).cents; continue; }
    const t = planKeys.has(k) ? 'funded' : 'removed';
    U[t].n++; U[t].cents += x.cents; U.top.push({ line: x.l, what: t, cents: x.cents });
  }
  for (const [k, x] of m1) { U.end.cents += x.cents; if (!m0.has(k)) { U.added.n++; U.added.cents += x.cents; U.top.push({ line: x.l, what: 'added', cents: x.cents }); } }
  U.check = { want: U.end.cents, got: U.start.cents - U.funded.cents - U.removed.cents + U.added.cents + (U.stayed.end - U.stayed.start) };
  U.top.sort((a, b) => b.cents - a.cents || eng_cmp(a.line.title, b.line.title));
  U.top = U.top.slice(0, N);
  out.ufr = U;
  // INTO THE NEXT YEAR
  const nx = units.filter(u => u.outcome === 'nextfy').sort((a, b) => b.cents - a.cents || eng_cmp(a.req.title, b.req.title));
  out.next = { fy: Number.isInteger(E) ? E + 1 : null, carries: T.carries, expires: T.expires, moved: { n: nx.length, cents: sum(nx.map(u => u.cents)) }, top: nx.slice(0, N) };
  // WHAT MOVED THE PLAN
  const W = { start: 0, added: 0, dropped: 0, inPlace: 0, unread: 0, now: 0, later: 0, earlier: 0 };
  for (const x of parts) for (const k of Object.keys(W)) W[k] += x.why[k] || 0;
  const all = parts.flatMap(x => x.lines).sort(eng_bigFirst);
  W.check = { want: W.now, got: W.start + W.added - W.dropped + W.inPlace + W.unread };
  W.n = { added: all.filter(l => l.kind === 'new').length, dropped: all.filter(l => l.kind === 'gone').length };
  W.top = all.slice(0, N);
  W.restN = Math.max(0, all.length - N);
  out.bridge = W;
  out.lines = eng_annualLines(out);
  return out;
};
// the year in brief: the page's figures in sentences, one place for the view, the print and the workbook
function eng_annualLines(A) {
  const M = SP.fmtMText, P = SP.fmtPct, T = A.results.total, L = [];
  const signed = c => (c > 0 ? '+' : c < 0 ? '−' : '') + M(Math.abs(c));
  if (!A.results.rows.length) return L;
  L.push('Year-end result: obligated ' + M(T.obligated) + ' of a ' + M(T.now) + ' plan, ' + P(T.pct) + (T.goal !== null ? ', against a ' + P(T.goal) + ' goal: ' + SP.statusWord(T.status) + '.' : '.'));
  const ex = A.results.rows.filter(r => r.fate === 'expires' && r.notObl > 0);
  if (ex.length) L.push(ex.map(r => r.apLabel + ' ' + SP.fyText(r.fy) + ' ends its last year to obligate at ' + P(r.pct) + ': ' + M(r.notObl) + ' not obligated expires on 30 Sep').join('; ') + '.');
  else if (A.results.rows.some(r => r.fate === 'expires')) L.push('Money in its last year to obligate: ' + A.results.rows.filter(r => r.fate === 'expires').map(r => r.apLabel + ' ' + SP.fyText(r.fy)).join(', ') + ', all obligated.');
  const p = A.pace, q4 = A.quarters[3];
  if (p.months) L.push('Pace: at or above the goal at ' + p.atGoal + ' of ' + p.months + (p.months === 1 ? ' month end.' : ' month ends.')
    + (q4.closed && q4.share !== null ? ' ' + P(q4.share) + ' of the year’s obligations came in Q4, ' + M(p.sep) + ' in September alone.' : ''));
  const W = A.bridge;
  L.push('Plan stability: the plan ' + (W.now >= W.start ? 'grew ' : 'shrank ') + signed(W.now - W.start) + ' net: ' + W.n.added + ' new plan ' + (W.n.added === 1 ? 'event' : 'events') + ' added ' + M(W.added)
    + ', ' + W.n.dropped + ' dropped took ' + M(W.dropped) + ' out, and changes in place moved it ' + signed(W.inPlace) + (W.unread ? ' (' + M(W.unread) + ' in rows that could not be read)' : '') + '.');
  const a = A.awards, b = a.by;
  if (a.n) L.push('Awards against plan: ' + b.ontime.n + ' of ' + a.due + ' plan events due by Data through were awarded in their planned month' + (a.onTime !== null ? ' (' + P(a.onTime) + ')' : '')
    + '; ' + (b.late.n + b.late3.n) + ' late' + (b.late3.n ? ', ' + b.late3.n + ' of them 3 months or more' : '')
    + (b.open.n + b.nextfy.n ? '; ' + (b.open.n + b.nextfy.n) + ' not awarded' + (b.nextfy.n ? ', ' + b.nextfy.n + ' of those now planned in ' + SP.fyText(A.next.fy) : '') : '')
    + (b.dropped.n ? '; ' + b.dropped.n + ' dropped from the plan' : '') + '.');
  const S = A.score.rows.filter(r => r.start || r.now);
  if (S.length > 1) {
    const grew = S.slice().sort((x, y) => y.change - x.change)[0], rated = S.filter(r => r.onTime !== null).sort((x, y) => y.onTime - x.onTime);
    const said = [];
    if (grew.change > 0) said.push(grew.label + ' grew most (' + signed(grew.change) + ')');
    if (rated.length > 1 && rated[0].onTime !== rated[rated.length - 1].onTime) said.push(rated[0].label + ' awarded most on time (' + P(rated[0].onTime) + '), ' + rated[rated.length - 1].label + ' least (' + P(rated[rated.length - 1].onTime) + ')');
    if (said.length) L.push((A.score.by === 'ipt' ? 'IPTs: ' : 'Offices: ') + said.join('; ') + '.');
  }
  return L;
}
// The review's words, one place for the view, the workbook and anything after them
// what Plan, Actual and the percentages are, said once for the view and the workbook
SP.ptpHow = function ptpHow(X) {
  const t = X.asOfLabel;
  return 'Plan = the start-of-year pull, every status, by the month each plan event is dated in. Actual = the pull on screen’s Actual Execution, by the month it is dated in. '
    + 'To date = Prior Yr through ' + t + ' (Data through); Year = every month, No date included, so its Actual is obligated now. '
    + '% of the year’s plan = obligated now (Actual Execution, any date) over the start of the year’s plan; its status is against the OSD goal for ' + t + '.';
};
// §88 what Why it differs counts, said once for the view and the workbook: the rows the tables above it count. While a service
// or a lane is off, a plan event whose money moved to a budget that is not shown has left what is shown and reads as
// dropped (one whose money came from such a budget, as new): said, so that "dropped" is not read as "cancelled".
SP.PTP_WHY_NOTE = 'The plan at the start of the year becomes the plan now by new plan events, dropped ones and amounts changed in place, over the same rows as the tables above. Moved later and earlier are dollars whose month changed; they change no total.';
SP.PTP_WHY_OFF = 'Only the services and lanes shown are counted, so money that moved to a budget not shown reads as dropped, and money that came from one reads as new.';
SP.ptpWhyNote = function ptpWhyNote(X) { return SP.PTP_WHY_NOTE + (X && X.shown && !X.shown.all ? ' ' + SP.PTP_WHY_OFF : ''); };
// where the lines past the largest are, after "And N more": What changed lists every changed line with every service and lane
// counted, so while a switch is off its lines are not these ones (a line can change in what is shown and not as a whole)
SP.ptpMore = function ptpMore(X) {
  return ': What changed, set to Since the start of the year, lists ' + (X && X.shown && !X.shown.all ? 'the lines that changed with every service and lane counted' : 'every one');
};
// what a changed line is: new, dropped, or what changed in place
SP.ptpKind = function ptpKind(l) {
  const unread = l.what.includes('unread');
  if (l.before === 0 && l.after !== 0 && !unread) return 'new';
  if (l.after === 0 && l.before !== 0 && !unread) return 'dropped';
  return l.what.map(x => ({ amount: 'amount', obligated: 'obligated', dates: 'dates moved', unread: 'a row not read' })[x] || x).join(', ');
};
// the printed check that every dollar is accounted for: c = {want, got}, with unread lines named when there are any
SP.ptpCheckText = function ptpCheckText(w) {
  return w.check.want === w.check.got
    ? 'Check: the plan at the start, plus new, less dropped, plus changed' + (w.unread ? ' and unreadable lines' : '') + ', is the plan now, to the cent. ✓'
    : 'Check failed: the parts add to ' + SP.fmtMText(w.check.got) + ', the plan now is ' + SP.fmtMText(w.check.want) + '.';
};

// ---------------------------------------------------------------------------------------------------------------
// §30 HOW OLD THE DATA IS (Brad, 16 Nov 2026: "Include a data upload date that is visible at the top so we know when it
// was last updated and the individual knows how useful that data is"). From the calendar days the CCaR pulls on screen
// were imported (this computer's days, 'YYYY-MM-DD'), and today's.
//   -> null with no day that reads, else {newest, oldest, age, ageOldest, level, text, more}
// age: whole days from the newest import to today (never below 0); ageOldest: from the oldest. level, by the OLDEST pull,
// since a figure is only as fresh as the oldest pull behind it: 'fresh' up to 7 days, 'aging' up to 30, 'old' past that.
// text: "Data uploaded 16 Nov 2026 · today"; more: said only where the pulls came in on different days.
// ---------------------------------------------------------------------------------------------------------------
SP.uploadAge = function uploadAge(days, today) {
  const dn = d => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || '')); return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000 : null; };
  const ok = (Array.isArray(days) ? days : []).filter(d => dn(d) !== null).sort(), t = dn(today);
  if (!ok.length || t === null) return null;
  const newest = ok[ok.length - 1], oldest = ok[0], age = Math.max(0, t - dn(newest)), ageOldest = Math.max(0, t - dn(oldest));
  const words = SP.dayWords;
  const ago = n => (n === 0 ? 'today' : n === 1 ? 'yesterday' : SP.fmtInt(n) + ' days ago');
  return { newest, oldest, age, ageOldest, level: ageOldest <= 7 ? 'fresh' : ageOldest <= 30 ? 'aging' : 'old',
    text: 'Data uploaded ' + words(newest) + ' · ' + ago(age), more: oldest === newest ? '' : 'oldest pull ' + words(oldest) + ', ' + ago(ageOldest) };
};

