// §9 THE SCREENS. One page, drawn from SP.buildModel's result and nothing else, so a figure on screen is the figure in
// the workbook and on the slide picture: this module formats, it never adds up a dollar of its own (CONTRACT §9).
//
// Three rules hold every line below:
//   - Every value that came out of a pull is escaped (SP.esc) where it reaches markup. A plan event may be
//     "><img src=x onerror=…> or hold a closing script tag; drawn raw, it would run as code in a page that is also the file's
//     database. No inline handler exists anywhere: controls carry data-act plus an INDEX into a registry built while
//     drawing, never a name from the data, and one listener on #app does the rest.
//   - A redraw puts the keyboard back where it was. Every control carries data-fkey, a key made from indices and
//     hashes, never from data; after innerHTML is replaced the control with the same key gets focus again, so a
//     keyboard user who expands a row or ticks a switch does not land back at the top of the page.
//   - A tree only draws what is open. The children of a collapsed node are never put in the page, so a block with
//     1,400 nodes costs one row per PMO until someone opens it.

const UI_SVC = SP.SERVICES.concat([SP.SVC_UNKNOWN]);
const UI_LANES = [['disc', 'Discretionary'], ['mand', 'Mandatory']];
const UI_LEVELS = ['PMO', 'Title', 'Plan Event', 'CCaR'];
// THE MENU (CONTRACT §20), grouped by what a reader is looking for. The page opens on the Overview (UI_HOME, §99; §29 had
// it open on the Summary, which §99 made the Overview's top).
// §83 (Brad, 7 Dec 2026: "Let's move Briefing to the top of the menu, change Browse to Spend Plans. For the requirements, My
// PMO, Calendar, and Charts section, let's move it to the bottom and find a section name for it"; the name he chose: Explore).
// Explore sits under Tools and above Data checks and Set up, which stay last as the keeper's own part of the menu.
const UI_NAV = [
  { h: 'Briefing', items: [['pulse', 'Pulse'], ['overview', 'Overview'], ['outlook', 'Outlook'], ['slides', 'Slide Blocks'], ['publish', 'Spend Plan PDFs']] },   // §90 Monthly Outlook, the keeper's own
  // every word of a menu item starts with a capital letter (Brad, 22 Nov 2026, §56)
  // §84 Performance to Plan (Brad, 9 Dec 2026: "I want to be able to pull the end of year review at any point"), named Plan vs
  // Actual here because the full name wraps in the menu. §86: it is the last item of Spend Plans, after the appropriations (Brad,
  // 9 Dec 2026: "Move Plan vs Actual to the bottom of the Spend Plans section under OPN"); §84 had put it under Briefing, after
  // the Summary. §114 (Brad, 21 Dec 2026: "Let's move Plan vs Actual to tools"): the last item of Tools, after SRRB, and
  // Spend Plans ends at OPN again. Three sentences tell a reader where it is (the message when a start of the year is set, the
  // note above the start-of-year rows, Help): each names its group, and test/ptp-review reads the group off the drawn menu to
  // hold them to it.
  { h: 'Spend Plans', items: [['pmos', 'PMO Spend Plan']].concat(SP.APS.map(a => [a.id, a.label])) },
  // §76 TOOLS, under Spend Plans (Brad, 4 Dec 2026: "create a section called Tools under Browse and before Briefing.
  // Let's put Unfundeds, CR Cash Needs, and SRRB in this section"; Browse is Spend Plans since §83). CR Cash Needs is a short
  // name: the menu of a 1366 px window does not fit 'Continuing Resolution' on one line (review UX-1).
  { h: 'Tools', items: [['ufr', 'Unfunded'], ['cr', 'CR Cash Needs'], ['srrb', 'SRRB'], ['ptp', 'Plan vs Actual']] },   // §114 Plan vs Actual last
  { h: 'Explore', items: [['find', 'Requirements'], ['mypmo', 'My PMO'], ['cal', 'Calendar'], ['charts', 'Charts'], ['sfwg', 'SFWG']] },   // §70 SFWG mode
  { h: 'Data checks', items: [['na', 'Unobligated'], ['report', 'Import Report'], ['changes', 'What Changed']] },
  { h: 'Set up', items: [['settings', 'Settings']] },
];
const UI_VIEWS = UI_NAV.flatMap(g => g.items);
// A VIEW-ONLY COPY (CONTRACT §35) has no Data checks and no Set up: the menu is the reader's part of it
const UI_NAV_HIDDEN_VO = ['Data checks', 'Set up'];
function ui_vo() { return typeof SP.isViewOnly === 'function' && SP.isViewOnly(); }
// §70 nor SFWG mode
// §95 the Monthly Outlook IS in a copy (Brad, 12 Dec 2026: "Let's make the Monthly Outlook available to all PMOs"), where §90
// had kept it out ("In my view, not the published view")
function ui_nav() { return ui_vo() ? UI_NAV.filter(g => !UI_NAV_HIDDEN_VO.includes(g.h)).map(g => ({ h: g.h, items: g.items.filter(([id]) => id !== 'sfwg') })) : UI_NAV; }
const UI_CURVES = [
  ['om1', 'O&M, first year'], ['om2', 'O&M, second year or later (expired: fully obligated)'],
  ['p1', 'Procurement, first year'], ['p2', 'Procurement, second year'], ['p3', 'Procurement, third year'],
  ['p4', 'Procurement, fourth year or later']];
const UI_NODATA = 'Each file is a CCaR export laid out like v12’s Raw Data tabs; import one file per appropriation, or one file '
  + 'holding all four. Rows are placed by their Budget name.';

// what the page remembers between draws. None of it is saved in the file or in browser storage: only the switches are
// this browser's to keep (§11), and they belong to the store.
// THE PAGE OPENS ON THE OVERVIEW (§99, Brad, 13 Dec 2026: "Let's merge Summary and Overview into an Overview section. I want
// this to be at the top of this section"): the Summary's table is the Overview's top. §29 (Brad, 16 Nov 2026: "default to the
// Summary section under Briefing when opened") had it open on the Summary; before that it opened on Find a requirement (§20).
const UI_HOME = 'overview';
const ui = {
  view: UI_HOME, back: UI_HOME,
  manage: false,            // the Manage data bar is open: by itself when the file holds no data, then as the person leaves it
  fdd: null,               // §78 the bar's drop-down open: 'svc', 'lane' or none
  ptr: false,              // the last thing that moved the keyboard was a pointer (a mouse, a finger), not a key (ui_fddLeft)
  find: ui_findNew(),       // Find a requirement: the words typed, the pickers, the order, the one opened
  reqs: null, reqFor: null, // the requirement list of the model on screen
  cal: { pmo: null, ap: null, fy: null },              // the Award calendar's three pickers
  ch: { pmo: null, ap: null, fy: null, ipt: null },    // the Charts view's pickers (§26; IPT §62)
  pmo: { key: undefined, fy: null, win: 3 },           // My PMO: the office (undefined until picked or remembered), the FY, and how many months its first list looks ahead (review I32)
  since: 'last',           // §84 What changed and What moved compare with the last (or held) pull, or 'start': the start of the year
  ptpFy: undefined,         // §84 Performance to Plan's fiscal year: undefined until picked (the execution year), 'all', or an FY
  ptp: null,                // §84 its figures, for the pulls, settings and switches on screen
  ptpPmo: null,             // §105 its PMO: null for All PMOs (the roll-up), else an office's key; kept while the page is open, never saved
  ovFy: undefined,          // the Overview's fiscal year: undefined until picked (the execution year, if it has a block), 'all', or an FY
  model: null, modelErr: null, pending: false,
  ufr: { pmo: null, ap: null, fy: null, status: null, kind: null, q: '', open: '' },
  ol: { pmo: null, mode: 'month', ap: null },   // §101 mode: 'month' or 'annual'; ap: the Annual's appropriation, null for All   // §93 the Monthly Outlook's PMO, null for All PMOs: never saved, and All each time the page is opened
  rs: { on: false, ap: null, fy: null, moved: null },
  sfwg: { tab: 'funded', ap: null, fy: null, sort: 'big', show: '', open: new Set(), closed: new Set(), back: UI_HOME, by: 'pmo', moved: null },   // §89 by: 'pmo' or 'rank' (Ranked 1–N), not saved; moved: the line just moved   // §70 SFWG mode: its tab, appropriation and year, order, Show, what is open, and the view it came from
  sfM: null,   // §70 its Discretionary-only model and requirements, for the model on screen
  pl: { ed: null, read: null, all: false },   // §110 Sustainment Pulse: the keeper's open form, the earlier month being read and (§111) whether Every date is open; never saved
  ufrEd: null,   // §69 the Add or Edit form on the Unfunded page, while it is open   // §68 Rack & Stack: on, its appropriation and year, and the line just moved
  cr: { start: '', end: '', tab: '', pmo: null },   // §75 the CR's dates (remembered in this browser) and the tab shown; §106 its PMO (null: All PMOs), kept while the page is open, never saved
  srrb: { pmo: null, ap: null, fy: null, q: '', ob: null },   // the SRRB view's pickers, its Find box (§44) and Show: every line, or Unobligated only ('unob', §76)   // the Unfunded (UFR) view's pickers, its Find box and the line opened (§37)
  pub: { fys: null, miss: false }, pubM: null,   // Publish spend plan (§33): the years ticked (null: every year), only records with no description, its own model
  open: new Map(),          // scope -> Map(path key -> true/false): a node opened or closed by hand
  level: new Map(),         // scope -> 1..4: the "Expand to" choice; 2 (PMO and Title, as v12 opens) until changed
  drag: null,               // §46 the PMO or title being dragged (its ui.reg.ord entry)
  pmoKey: null,             // the PMO picked on the PMOs view, by its normKey, so a rebuilt model keeps the choice
  pmoLabel: '',             // its name, for when the switches leave it with no money to name it
  naF: { ap: '', fy: '', pmo: '', pmoLabel: '' },   // pmoLabel: the chosen PMO's name, for when it has no item to name it
  diffOpen: new Set(),      // 'ap|new' etc.: leaf lists the person asked to see
  refused: null,            // the last import that was refused: {message, report, at}. Nothing changed; it is said
  busy: '',
  localView: null,          // only when the store is missing: the switches still work for the session
  reg: null,                // this draw's registry: what each data-id / data-i / data-s points at
  els: null,
  focusTo: null,            // the data-fkey the keyboard goes to when its own control is gone after the next draw (or a list: the first still there)
  hold: false, held: false, // §78 controls put back together (ui_held): their draws wait, and the page is drawn once after the last
  dateHint: '',             // the date box ('asof', 'crd:start', 'crd:end') whose note about a date still being typed the message line holds
  topMore: false,           // §71 the phone's More, open or folded; never saved
  navOpen: false,           // the phone's menu, open or folded (§38); never saved
  topH: 0,                  // the sticky top's height as last measured: what a top that grows has just covered
};

// ---------------------------------------------------------------------------------------------------------------
// SMALL HELPERS
// ---------------------------------------------------------------------------------------------------------------
function ui_e(s) { return SP.esc(s); }
// an ISO timestamp -> this computer's calendar day, which is the day the person imported it
function ui_day(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso).slice(0, 10);
  return SP.localDay(d);
}
function ui_today() { return ui_day(new Date().toISOString()); }
// 'YYYY-MM-DD' -> '21 Nov 2026', as §30's pill says a day; '' for anything else
function ui_dayWords(d) { return SP.dayWords(String(d || '')); }
// this computer's 'YYYY-MM-DD HH:MM', with the seconds when asked
function ui_when(iso, sec) {
  const d = new Date(iso);
  if (!iso || isNaN(d.getTime())) return ui_day(iso);
  return ui_day(iso) + ' ' + SP.pad2(d.getHours()) + ':' + SP.pad2(d.getMinutes()) + (sec ? ':' + SP.pad2(d.getSeconds()) : '');
}
// two imports named so they can be told apart: by day, else by time, else to the second ("pull of 2026-11-09 → pull of
// 2026-11-09" said nothing when both came in on one day, review S11)
function ui_pullPair(a, b) {
  if (ui_day(a) !== ui_day(b)) return [ui_day(a), ui_day(b)];
  if (ui_when(a) !== ui_when(b)) return [ui_when(a), ui_when(b)];
  return [ui_when(a, true), ui_when(b, true)];
}
// Several imports named so each can be told apart: a day where no other import shares it, else the time, else the time
// to the second. The top bar said "imported 2026-11-09" for all four appropriations after two imports that day, so it
// could not say which pulls were the older ones (review SCR2-11); the list of imports read the same (review BP-6).
function ui_whens(isos) {
  const xs = [...new Set(isos.filter(x => typeof x === 'string' && x))];
  const clash = (f, x) => xs.some(y => y !== x && f(y) === f(x));
  return iso => (!iso ? '' : !clash(ui_day, iso) ? ui_day(iso) : !clash(y => ui_when(y), iso) ? ui_when(iso) : ui_when(iso, true));
}
function ui_fn(name) { return typeof SP[name] === 'function'; }
// a control whose code another builder has not written yet says so in the message line: never a click that does nothing
function ui_need(name, what) {
  if (ui_fn(name)) return true;
  ui_say(what + ' is not available yet (SP.' + name + ' is missing). Nothing was changed.', 'err');
  return false;
}
// FNV-1a over a string -> a short id. The registry resolves it back; a hash keeps data out of the DOM entirely.
function ui_hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36);
}
function ui_state() { return SP.state && typeof SP.state === 'object' ? SP.state : null; }
// §23: a list a screen draws straight from the rows (Settings' budgets) reads them WITHOUT the years left out entirely
// (SP.keepYears), as the model does at its own door: ui_pullsKept(). The model itself is always given the pulls and the
// report whole, since it counts what it leaves out. Kept by the object and the list it was worked out from, so a redraw
// does not read every row again.
let ui_keptMemo = null;
function ui_kept(raw, kind) {
  if (!raw || typeof SP.keepYears !== 'function') return raw;
  const st = ui_state(), key = JSON.stringify([st && st.settings && Array.isArray(st.settings.leftOut) ? st.settings.leftOut : SP.LEFT_OUT_DEFAULT, SP.keepZeroOf(st && st.settings)]);
  if (!ui_keptMemo || ui_keptMemo.key !== key) ui_keptMemo = { key, map: new WeakMap() };
  if (!ui_keptMemo.map.has(raw)) {
    let out = raw;
    try { out = kind === 'bae' ? SP.keepYears(null, raw, st && st.settings).bae : SP.keepYears(raw, null, st && st.settings).pulls; } catch (e) { out = raw; }
    ui_keptMemo.map.set(raw, out);
  }
  return ui_keptMemo.map.get(raw);
}
// §23 whether O&M of the OBBBA year is left out entirely, so Help says that in place of §15's rule on its OBBBA funding
function ui_lo25() { try { return SP.leftOutOf(ui_settings()).has('om|' + SP.OBBBA_FY); } catch (e) { return false; } }
function ui_pullsKept() { return ui_kept(ui_pulls(), 'pulls') || {}; }
function ui_pulls() {
  const st = ui_state();
  return st && st.pulls && st.pulls.current && typeof st.pulls.current === 'object' ? st.pulls.current : {};
}
function ui_hasData() {
  const p = ui_pulls();
  return SP.APS.some(a => p[a.id] && Array.isArray(p[a.id].rows)) || !!(p.unidentified && Array.isArray(p.unidentified.rows) && p.unidentified.rows.length);
}
function ui_settings() {
  const st = ui_state();
  return st && st.settings && typeof st.settings === 'object' ? st.settings : SP.defaultSettings(ui_today());
}
function ui_view() {
  if (ui_fn('getView')) { try { const v = SP.getView(); if (v && typeof v === 'object') return v; } catch (e) {} }
  return ui.localView || (ui.localView = SP.defaultView());
}
function ui_setView(v) {
  if (ui_fn('setView')) SP.setView(v);
  else ui.localView = v;
}
function ui_copy(o) { return JSON.parse(JSON.stringify(o === undefined ? null : o)); }
// THE BAE REPORT OF BUDGETS on screen (CONTRACT §14.7: SP.state.bae.current), or the one it replaced ('previous'), or null.
// A state with no bae (a file saved before §14, the screens' test stand-in) is a page with no report, and with none
// nothing on any view changes (§14): every line below that speaks of a report is drawn only when this, or the model's
// bae, says one is loaded.
function ui_bae(side) {
  const st = ui_state();
  const b = st && st.bae && typeof st.bae === 'object' ? st.bae[side || 'current'] : null;
  return b && typeof b === 'object' && !Array.isArray(b) && Array.isArray(b.rows) ? b : null;
}
// the model was built with a report (§14.5 model.bae)
function ui_rep(M) { return !!(M && M.bae && M.bae.present); }

// the model, built once per change of data, settings or switches; a view change or a row opened reuses it
function ui_model() {
  if (ui.model || ui.modelErr || !ui_hasData()) return ui.model;
  try { ui.model = SP.buildModel(ui_pulls(), ui_settings(), ui_view(), ui_bae()); }
  catch (e) { ui.modelErr = (e && e.message) || String(e); ui.model = null; }
  return ui.model;
}
function ui_invalidate() { ui.model = null; ui.modelErr = null; ui.pubM = null; ui.pubMd = null; ui.iptM = null; ui.iptL = null; ui.chD = null; }

// ---------------------------------------------------------------------------------------------------------------
// THE MESSAGE LINE: every result and every error is said here, with its reason; nothing is swallowed
// ---------------------------------------------------------------------------------------------------------------
function ui_say(text, kind) {
  const el = ui.els && ui.els.msg;
  if (!el) return;
  el.textContent = text ? String(text) : '';
  el.className = 'msg' + (text ? ' msg-' + (kind || 'info') : '');
  // A message stays until the next one, inside the sticky top: a refused import naming its sheets made the top 167 px
  // of a 768 px window, on every view, with no way to put it away (review S7). Dismiss takes it off; its reason is kept
  // where it belongs (a refused import in the Import report). The button sits outside the live region, so it is not read
  // out with every message.
  if (ui.els.msgx) ui.els.msgx.hidden = !text;
  ui_layout();
}

// ---------------------------------------------------------------------------------------------------------------
// CELLS. Money cells carry their exact cents in data-c (a number from the model, never pull text), so a check can
// compare a figure to the dollar where the screen shows it to $0.01M.
// ---------------------------------------------------------------------------------------------------------------
function ui_vis(M) { return M.cols.filter(c => c.id !== 'nodate' || M.showNoDate); }
function ui_m(c, cls) {
  const ok = typeof c === 'number' && isFinite(c);
  return '<td class="n' + (cls ? ' ' + cls : '') + '"' + (ok ? ' data-c="' + c + '"' : '') + '>' + (ok ? ui_e(SP.fmtM(c)) : '') + '</td>';
}
function ui_p(x, cls) { return '<td class="n' + (cls ? ' ' + cls : '') + '">' + (x === null || x === undefined ? '' : ui_e(SP.fmtPct(x))) + '</td>'; }
function ui_d(x) { return '<td class="n">' + (x === null || x === undefined ? '' : ui_e(SP.fmtDelta(x))) + '</td>'; }
// a status is always its colour AND its word. A plan cell (a month after the as-of month) is a forecast of the
// status: its fill and word in italic, as the workbook and the pictures print it (CONTRACT §8: grey words on
// the red or green fill could not be read).
function ui_st(st, plan, cls) {
  if (!st) return '<td class="st' + (cls ? ' ' + cls : '') + '"></td>';
  const w = ui_e(SP.statusWord(st));
  if (plan) return '<td class="st st-' + st + ' plan' + (cls ? ' ' + cls : '') + '">' + w + '</td>';
  return '<td class="st st-' + st + (cls ? ' ' + cls : '') + '">' + w + '</td>';
}
// A MARK'S WORDS depend on the model (SP.markText): with a BAE report loaded, † is "neither entered nor in the BAE report",
// ‡ is on every entered figure (review I4-4), and § exists (§14.5). With no report they are SP.AUTH_MARK_TEXT's, word for
// word, so nothing on a page without one moves.
function ui_markText(m, M) { return typeof SP.markText === 'function' ? SP.markText(m, M) : SP.AUTH_MARK_TEXT[m] || ''; }
const UI_MARK_CLASS = { '†': 'dag', '‡': 'ddag', '§': 'sect' };
function ui_markSpan(m, M) { return '<span class="' + UI_MARK_CLASS[m] + '" title="' + ui_e(ui_markText(m, M)) + '">' + m + '</span>'; }
// mark: '†' not entered, '‡' entered while some switch is off, or with a BAE report loaded (SP.authMark), or '' / '†‡' on a
// TOTAL (SP.authMarks)
function ui_auth(cents, mark, M) {
  const m = String(mark || '');
  return '<td class="n" data-c="' + cents + '">' + ui_e(SP.fmtM(cents))
    + (m.includes('†') ? ui_markSpan('†', M) : '') + (m.includes('‡') ? ui_markSpan('‡', M) : '') + '</td>';
}
// §14.5 an APPROVED cell, marked § where the BAE report has no figure for the block and Approved is the CCaR plan. With no
// mark it is ui_m's cell exactly, so a page with no report draws the very markup it drew before.
function ui_appr(cents, mark, M) {
  if (!String(mark || '').includes('§')) return ui_m(cents);
  return '<td class="n" data-c="' + cents + '">' + ui_e(SP.fmtM(cents)) + ui_markSpan('§', M) + '</td>';
}
// the line under a table for each mark it prints (§8, §14.5), § first because Approved comes before Authorized
function ui_markNotes(am, M) {
  return (am.sect ? '<p class="note mark-note" data-mark="sect">§ ' + ui_e(ui_markText('§', M)) + '</p>' : '')
    + (am.dag ? '<p class="note mark-note" data-mark="dag">† ' + ui_e(ui_markText('†', M)) + '</p>' : '')
    + (am.ddag ? '<p class="note mark-note" data-mark="ddag">‡ ' + ui_e(ui_markText('‡', M)) + '</p>' : '');
}
// `every`: what a view the switches do not reach covers instead. Its headline says so: under the bold "Showing only part of
// the data." the Import report and What changed said in small print that they show every row, and a reader skimming the
// bold words took a What changed figure to leave out the services switched off (review SCR2-7).
function ui_shown(M, extra, every) {
  if (M.shown.all) return '';
  if (every) return '<p class="shown every"><strong>This view shows every row, whatever the switches: ' + ui_e(every) + '.</strong> '
    + 'The other views show only part of the data (' + ui_e(M.shown.text) + ').</p>';
  return '<p class="shown"><strong>Showing only part of the data.</strong> ' + ui_e(M.shown.text) + '. '
    + ui_e(extra || 'Every figure on this view counts only these.') + '</p>';
}

// ---------------------------------------------------------------------------------------------------------------
// A BLOCK'S TABLE: header, body rows, the totals band. One shape for the slides, the appropriation trees and the PMO
// blocks, so the three cannot drift apart on what a column holds.
// ---------------------------------------------------------------------------------------------------------------
function ui_hdr(M, first) {
  return '<tr class="hd"><th scope="col" class="lab">' + ui_e(first) + '</th><th scope="col" class="n tot">Total</th>'
    + ui_vis(M).map(c => '<th scope="col" class="n' + (c.closed ? ' cl' : '') + '">' + ui_e(c.label) + '</th>').join('')
    + '<th scope="col" class="n tot">Total</th></tr>';
}
function ui_ncols(M) { return ui_vis(M).length + 3; }
function ui_colsRow(M, labelHtml, cols, total, cls) {
  return '<tr class="' + (cls || '') + '"><th scope="row" class="lab">' + labelHtml + '</th>' + ui_m(total, 'tot')
    + ui_vis(M).map(c => ui_m(cols[c.index], c.closed ? 'cl' : '')).join('') + ui_m(total, 'tot') + '</tr>';
}
// THE TOTALS BAND MEASURES THE CCaR PLAN BY MONTH (rule 6, CONTRACT §14.3): its Total column prints the plan and the
// plan's Obl %, goal and status (SP.plannedOf, SP.slideOf), never the BAE report's Approved beside a month row that adds
// up to the plan. With no report the two are the block's Approved and headline, exactly as before.
function ui_band(M, b) {
  const V = ui_vis(M);
  const out = [];
  const P = SP.plannedOf(b), sl = SP.slideOf(b);
  out.push(ui_colsRow(M, 'Monthly Totals', b.cols, P, 'band'));
  // Cumulative's Total cells print Approved (the plan), as v12's did (=O53) and as the workbook and the pictures print it:
  // No date is outside the running sum, never outside the total (integration ruling, so the three products agree)
  out.push('<tr class="band"><th scope="row" class="lab">Cumulative Totals</th>' + ui_m(P, 'tot')
    + V.map(c => (c.id === 'nodate' ? '<td></td>' : ui_m(b.cum[c.index], c.closed ? 'cl' : ''))).join('') + ui_m(P, 'tot') + '</tr>');
  // the label's words are SP.oblLabel's, the workbook's and the picture's too (review R7); &nbsp; keeps its two spaces
  out.push('<tr class="band"><th scope="row" class="lab">' + ui_e(SP.oblLabel(b, M)).replace(/ {2}/g, '&nbsp; ') + '</th>' + ui_p(sl.oblPct, 'tot')
    + V.map(c => { const o = b.obl[c.index] || {}; return ui_p(o.v, (c.closed ? 'cl' : '') + (o.kind === 'plan' ? ' plan' : '')); }).join('')
    + ui_p(sl.oblPct, 'tot') + '</tr>');
  out.push('<tr class="band"><th scope="row" class="lab">OSD Goal %</th>' + ui_p(sl.goal, 'tot')
    + V.map(c => ui_p(b.goalC[c.index], c.closed ? 'cl' : '')).join('') + ui_p(sl.goal, 'tot') + '</tr>');
  out.push('<tr class="band stband"><th scope="row" class="lab">OSD Status</th>' + ui_st(sl.status, false, 'tot')
    + V.map(c => { const s = b.statusC[c.index] || {}; return ui_st(s.status, s.kind === 'plan', c.closed ? 'cl' : ''); }).join('')
    + ui_st(sl.status, false, 'tot') + '</tr>');
  return out.join('');
}

// ---------------------------------------------------------------------------------------------------------------
// TREES (§4.4) with their open/closed state, keyed by the node's path of normKeys inside a scope
// ---------------------------------------------------------------------------------------------------------------
function ui_pk(n) { return n.path.join('\u0000'); }
function ui_isOpen(scope, n) {
  const o = ui.open.get(scope);
  const pk = ui_pk(n);
  if (o && o.has(pk)) return o.get(pk);
  return n.level < (ui.level.get(scope) || 2);
}
function ui_nodeId(scope, n) {
  const R = ui.reg, pk = ui_pk(n);
  let id = 'n' + ui_hash(scope + '\u0001' + pk), k = 1;
  while (R.nodes.has(id) && (R.nodes.get(id).scope !== scope || R.nodes.get(id).pk !== pk)) id = 'n' + ui_hash(scope + '\u0001' + pk) + '_' + (k++);
  R.nodes.set(id, { scope, pk });
  return id;
}
// YOUR ORDER (§46): each person may move the PMOs of a spend plan table, and the record titles under a PMO, into an order
// of their own. It is THIS BROWSER's, like the switches: kept in localStorage, never in the file, never in a view-only copy
// anyone else opens, and it changes no figure and no product (the workbook, the PDFs and the pictures keep the standard
// order). A PMO's order is per block (appropriation and fiscal year); a title's order is per block and PMO, so the same
// titles stand in the same order on the appropriation page and on that PMO's page. Plan events and CCaRs stay in the
// standard order (largest first): the title is the lowest level that moves. Anything not yet placed (new in a later pull,
// or never moved) follows the placed ones in the standard order.
const UI_ORD_KEY = 'sfcbsp.order';
let ui_ordMem = null;
function ui_ordGet() {
  if (ui_ordMem) return ui_ordMem;
  let o = null;
  try { o = JSON.parse(window.localStorage.getItem(UI_ORD_KEY) || 'null'); } catch (e) { o = null; }
  const ok = x => x && typeof x === 'object' && !Array.isArray(x);
  const clean = x => { const r = {}; if (ok(x)) for (const k of Object.keys(x)) if (Array.isArray(x[k])) r[k] = x[k].filter(v => typeof v === 'string'); return r; };
  ui_ordMem = { pmo: clean(o && o.pmo), title: clean(o && o.title) };
  return ui_ordMem;
}
function ui_ordPut() { try { window.localStorage.setItem(UI_ORD_KEY, JSON.stringify(ui_ordMem)); } catch (e) { /* kept for this page only */ } }
// where a level's order is kept: PMOs by block, titles by block and PMO
function ui_ordSlot(bk, n) { return n.level === 1 ? ['pmo', bk] : n.level === 2 ? ['title', bk + '\u0001' + n.path[0]] : null; }
function ui_ordered(bk, nodes) {
  if (!bk || !nodes.length) return nodes;
  const sl = ui_ordSlot(bk, nodes[0]);
  const saved = sl && ui_ordGet()[sl[0]][sl[1]];
  if (!saved || !saved.length) return nodes;
  const at = new Map(saved.map((k, i) => [k, i]));
  return nodes.map((n, i) => ({ n, i })).sort((a, b) => {
    const x = at.has(a.n.key) ? at.get(a.n.key) : Infinity, y = at.has(b.n.key) ? at.get(b.n.key) : Infinity;
    return x - y || a.i - b.i;
  }).map(e => e.n);
}
// move one node to place `to` (1..n) among the siblings on screen; what is placed but not on screen (a switch hides it)
// keeps its place behind them
function ui_ordMove(e, to) {
  const n = e.keys.length, i = e.keys.indexOf(e.key);
  let t = Math.round(Number(to));
  if (i < 0 || !Number.isFinite(t)) { ui_render(); return; }
  t = Math.min(n, Math.max(1, t)) - 1;
  const keys = e.keys.slice(); keys.splice(i, 1); keys.splice(t, 0, e.key);
  const O = ui_ordGet(), old = O[e.kind][e.slot] || [];
  O[e.kind][e.slot] = keys.concat(old.filter(k => !keys.includes(k)));
  ui_ordPut();
  ui_render();
}
function ui_ordMine(bk) {
  const O = ui_ordGet();
  return !!(O.pmo[bk] && O.pmo[bk].length) || Object.keys(O.title).some(k => k.startsWith(bk + '\u0001') && O.title[k].length);
}
function ui_ordReset(bk) {
  const O = ui_ordGet();
  delete O.pmo[bk];
  for (const k of Object.keys(O.title)) if (k.startsWith(bk + '\u0001')) delete O.title[k];
  ui_ordPut();
}
// a PMO or a title that has another beside it can be dragged (§46): its row carries its ui.reg.ord entry
function ui_ordReg(scope, bk, n, keys) {
  const sl = ui_ordSlot(bk, n);
  if (!sl || keys.length < 2) return -1;
  const R = ui.reg, i = R.ord.length;
  R.ord.push({ kind: sl[0], slot: sl[1], key: n.key, keys, id: ui_hash(scope + '\u0001' + ui_pk(n)), label: n.label });
  return i;
}
// "In your order" and "Standard order" beside a block's Expand to, once something in it has been moved
function ui_ordBtns(scope, bk, label) {
  return ui_ordMine(bk) ? '<span class="ordmine">In your order</span><button type="button" class="ordbtn" data-act="ordreset" data-b="' + ui_e(bk) + '" data-fkey="ordreset:' + ui_e(scope)
    + '" aria-label="Put the standard order back (' + ui_e(label) + ')">Standard order</button>' : '';
}
// dropping `e` on the row of `t` (a sibling), before it or after it
function ui_ordDrop(e, t, after) {
  if (!e || !t || e.kind !== t.kind || e.slot !== t.slot || e.key === t.key) return;
  const rest = e.keys.filter(k => k !== e.key), j = rest.indexOf(t.key);
  if (j < 0) return;
  // §49 an unfunded line goes to that rank of its whole appropriation and year, as a typed rank would
  if (e.kind === 'ufr') { if (e.ufr) ui_ufrRank(e.ufr, (after ? j + 1 : j) + 1); return; }
  if (e.kind === 'sfr') { if (e.sfr) ui_sfRank(e.sfr, (after ? j + 1 : j) + 1); return; }   // §89
  ui_ordMove(e, (after ? j + 1 : j) + 1);
}
function ui_ordRowOf(el) { const tr = el && el.closest ? el.closest('tr[data-o]') : null; return tr ? { tr, e: ui.reg.ord[Number(tr.getAttribute('data-o'))] } : null; }
function ui_dropMark(tr, cls) {
  for (const x of ui.els.main.querySelectorAll('tr.dropb, tr.dropa')) if (x !== tr || !x.classList.contains(cls)) x.classList.remove('dropb', 'dropa');
  if (tr && cls) tr.classList.add(cls);
}
// THE DRAG (§46): a row is made draggable only while the mouse is held on its label, so the figures can still be selected
// and copied. Dropped on a sibling's row (the same level, under the same PMO), it goes before or after that row by which
// half the pointer is in. Alt with the up or down arrow, on the row's label, does the same from the keyboard.
function ui_dragWire(app) {
  app.addEventListener('mousedown', ev => { const r = ui_ordRowOf(ev.target); if (r && ev.target.closest('th.lab')) r.tr.draggable = true; });
  app.addEventListener('mouseup', () => { for (const x of app.querySelectorAll('tr[draggable=true]')) x.draggable = false; });
  app.addEventListener('dragstart', ev => {
    const r = ui_ordRowOf(ev.target);
    if (!r || !r.e) return;
    ui.drag = r.e;
    r.tr.classList.add('dragging');
    try { ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', r.e.label || ''); } catch (e) { /* no data transfer: the drop still knows */ }
  });
  app.addEventListener('dragover', ev => {
    const r = ui_ordRowOf(ev.target), d = ui.drag;
    if (!d || !r || !r.e || r.e.kind !== d.kind || r.e.slot !== d.slot || r.e.key === d.key) { ui_dropMark(null); return; }
    ev.preventDefault();
    try { ev.dataTransfer.dropEffect = 'move'; } catch (e) { /* as above */ }
    const box = r.tr.getBoundingClientRect();
    ui_dropMark(r.tr, ev.clientY > box.top + box.height / 2 ? 'dropa' : 'dropb');
  });
  app.addEventListener('drop', ev => {
    const r = ui_ordRowOf(ev.target), d = ui.drag;
    if (!d || !r || !r.e) return;
    ev.preventDefault();
    const box = r.tr.getBoundingClientRect(), after = ev.clientY > box.top + box.height / 2;
    ui.drag = null;
    ui_dropMark(null);
    ui_ordDrop(d, r.e, after);
  });
  app.addEventListener('dragend', () => { ui.drag = null; for (const x of app.querySelectorAll('tr[draggable=true], tr.dragging')) { x.draggable = false; x.classList.remove('dragging'); } if (ui.els) ui_dropMark(null); });
}
function ui_tree(M, scope, nodes, out, bk) {
  if (bk) nodes = ui_ordered(bk, nodes);
  const keys = bk ? nodes.map(x => x.key) : null;
  for (const n of nodes) {
    const oi = bk && SP.ORDER_DRAG !== false ? ui_ordReg(scope, bk, n, keys) : -1;
    const kids = n.children && n.children.length;
    const open = kids && ui_isOpen(scope, n);
    // §108 a record title (the second level) is its own span, so a long one can end in "…" inside its column, the
    // control around it never cut (ui_layout names the whole title on hover where it is cut)
    const name = n.level === 2 ? '<span class="rtitle">' + ui_e(n.label) + '</span>' : ui_e(n.label);
    let lab;
    if (kids) {
      const id = ui_nodeId(scope, n);
      lab = '<button type="button" class="tg" data-act="tg" data-id="' + id + '" data-fkey="tg:' + id + '" aria-expanded="' + (open ? 'true' : 'false')
        + '"><span class="arr" aria-hidden="true">' + (open ? '▾' : '▸') + '</span>' + name + '</button>';
    } else lab = '<span class="leaf">' + name + '</span>';
    out.push('<tr class="lv' + n.level + (oi >= 0 ? ' mv" data-o="' + oi : '') + '"><th scope="row" class="lab lv' + n.level + '"' + (oi >= 0 ? ' title="Drag to move; Alt with an up or down arrow moves it too"' : '') + '>' + lab + '</th>' + ui_m(n.total, 'tot')
      + ui_vis(M).map(c => ui_m(n.cols[c.index], c.closed ? 'cl' : '')).join('') + ui_m(n.total, 'tot') + '</tr>');
    if (open) ui_tree(M, scope, n.children, out, n.level < 2 ? bk : null);
  }
}
function ui_levelPick(scope, label) {
  const R = ui.reg, i = R.scopes.length;
  R.scopes.push(scope);
  const cur = ui.level.get(scope) || 2;
  // the accessible name starts with the words on screen, then says which block: named "Expand O&M FY2025 to", a person
  // speaking "click Expand to" reached nothing (WCAG 2.5.3, review SCR2-10)
  return '<label class="lvl">Expand to <select data-act="lvl" data-s="' + i + '" data-fkey="lvl:' + i + '" aria-label="Expand to (' + ui_e(label) + ')">'
    + UI_LEVELS.map((t, k) => '<option value="' + (k + 1) + '"' + (cur === k + 1 ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></label>';
}

// the §5 items as a table: the appropriation views
function ui_naTable(M, items, withBlock) {
  if (!items.length) return '<p class="none">No ' + ui_e(SP.UNOB_WORD) + ' requirements.</p>';
  const head = (withBlock ? '<th scope="col">Appropriation</th><th scope="col">FY</th>' : '')
    + '<th scope="col">Column</th><th scope="col">Item</th><th scope="col">Status</th><th scope="col">CCaR(s)</th><th scope="col">PMO(s)</th>'
    + (withBlock ? '<th scope="col">Title(s)</th>' : '') + '<th scope="col" class="n">$M</th>';
  const body = items.map(it => '<tr>' + (withBlock ? '<td>' + ui_e(it.apLabel) + '</td><td>' + ui_e(SP.fyText(it.fy)) + '</td>' : '')
    + '<td>' + ui_e(M.cols[it.colIndex] ? M.cols[it.colIndex].label : it.col) + '</td><td class="wrap">' + ui_e(it.label) + '</td><td>' + ui_e(it.statusLabel)
    + '</td><td class="wrap">' + ui_e(it.ccars.join('; ')) + '</td><td class="wrap">' + ui_e(it.pmos.join('; ')) + '</td>'
    + (withBlock ? '<td class="wrap">' + ui_e(it.titles.join('; ')) + '</td>' : '') + ui_m(it.cents) + '</tr>').join('');
  return '<div class="tw"><table class="grid na"><thead><tr class="hd">' + head + '</tr></thead><tbody>' + body + '</tbody></table></div>';
}
// the §5 one-line-per-month text: the slides and the PMO blocks, as v12 and the workbook print it
function ui_naLines(M, items) {
  const lines = SP.naLines(items, M.cols);
  // UNOBLIGATED REQUIREMENTS, not "Not Allocated Requirements" (Brad, 19 Nov 2026: "Seems to be some confusion"). The list is
  // every counted row not marked Actual Execution, which is what is not yet obligated; "Not Allocated" is one CCaR status
  // among those rows, and stays the name of that status wherever a status is said.
  return '<div class="nabar">' + ui_e(SP.UNOB_HEAD) + '</div>'
    + (lines.length ? '<table class="nalines"><tbody>' + lines.map(l => '<tr><th scope="row">' + ui_e(l.label) + '</th><td>' + ui_e(l.text) + '</td></tr>').join('')
      + '</tbody></table>' : '<p class="none">None.</p>');
}

// a top table: one row per block, with a Total row that has no goal (§8.1, §8.3, §8.6)
function ui_topTable(rows, opts) {
  const withAp = opts.withAp;
  const head = (withAp ? '<th scope="col">Appropriation</th>' : '') + '<th scope="col">FY</th><th scope="col" class="n">Approved ($M)</th>'
    + '<th scope="col" class="n">Authorized ($M)</th><th scope="col" class="n">Obligated ($M)</th><th scope="col" class="n">Unobligated ($M)</th>'
    + '<th scope="col" class="n">Obl %</th><th scope="col" class="n">OSD Goal %</th><th scope="col" class="n">Delta (pp)</th><th scope="col">Status</th>';
  const body = [];
  let i = 0;
  while (i < rows.length) {
    let j = i;
    if (withAp && opts.mergeAp) while (j + 1 < rows.length && rows[j + 1].ap === rows[i].ap) j++;
    for (let k = i; k <= j; k++) {
      const r = rows[k];
      const apCell = !withAp ? '' : !opts.mergeAp ? '<td>' + ui_e(SP.apLabel(r.ap)) + '</td>'
        : k === i ? '<th scope="rowgroup" rowspan="' + (j - i + 1) + '" class="apg">' + ui_e(SP.apLabel(r.ap)) + '</th>' : '';
      // § beside an Approved that is the CCaR plan because the BAE report has no figure for that block (§14.5); never
      // with no report, where every Approved is the plan and no row has an approvedSrc
      body.push('<tr data-bk="' + ui_e(SP.blockKey(r.ap, r.fy)) + '">' + apCell + '<td>' + ui_e(SP.fyText(r.fy)) + '</td>'
        + ui_appr(r.approved, opts.authAlways ? '' : SP.approvedMark(r, opts.model), opts.model)
        + ui_auth(r.authorized, opts.authAlways ? '' : SP.authMark(r, opts.model), opts.model) + ui_m(r.obligated) + ui_m(r.unobligated) + ui_p(r.oblPct) + ui_p(r.goal)
        + ui_d(r.delta) + ui_st(r.status, false) + '</tr>');
    }
    i = j + 1;
  }
  const t = opts.total;
  // A TOTAL carries each mark its rows carry (SP.authMarks), as the workbook's TOTAL does: it adds in an Authorized the
  // switches do not reach (‡, review R3), and Approved for every row where none was entered (†). It carried only ‡, so
  // with nothing entered thirteen rows read 161.64† above a bare TOTAL that the workbook printed 2,214.43†: one figure,
  // two claims about what it is (review SEAM-8).
  // With a BAE report loaded, its Approved carries § when a row's does: it adds in the CCaR plan of a block the report has
  // no figure for (§14.5), beside report figures (sect is false on every row with none).
  const am = opts.authAlways ? { dag: false, ddag: false, sect: false } : SP.authMarks(rows, opts.model);
  body.push('<tr class="total" data-bk="total"><th scope="row"' + (withAp ? ' colspan="2"' : '') + '>' + ui_e(opts.totalLabel) + '</th>'
    + ui_appr(t.approved, am.sect ? '§' : '', opts.model) + ui_auth(t.authorized, (am.dag ? '†' : '') + (am.ddag ? '‡' : ''), opts.model)
    + ui_m(t.obligated) + ui_m(t.unobligated) + ui_p(t.oblPct) + '<td></td><td></td><td></td></tr>');
  // each mark used is said under the table, as each workbook sheet says it (review M4): an appropriation view's † had
  // only a tooltip to explain it
  return '<div class="tw"><table class="grid top"><thead><tr class="hd">' + head + '</tr></thead><tbody>' + body.join('') + '</tbody></table></div>'
    + ui_markNotes(am, opts.model);
}

// ---------------------------------------------------------------------------------------------------------------
// THE VIEWS
// ---------------------------------------------------------------------------------------------------------------
// ---------------------------------------------------------------------------------------------------------------
// THE OVERVIEW (CONTRACT §18, §99): the Summary's table at its top, then, for the fiscal year picked, each block's Obligation %
// against its OSD goal by month (the slide block's own rows) and Approved by appropriation. SP.overviewOf reads every figure
// off the model: nothing here is worked out a second way, so a chart cannot disagree with its slide block. §99 took away the
// four tiles and the status counts (Brad, 13 Dec 2026, of two mock-ups: "Go with dropping the tiles"): they followed the FY
// picker and said again what the table's TOTAL row and Status column say for every FY, so one page held two Approved figures.
// ---------------------------------------------------------------------------------------------------------------
// THE LOGO (CONTRACT §19), in ORBIT's theme: a ring with a satellite at two o'clock, a T-Rex with its two small arms where
// ORBIT's ring holds a body, breaking out of the ring on its upper left (§100, item 200), and APEX in outlines of Liberation Sans Bold. It is apex/assets/apex-wordmark.svg, written by
// apex/assets/gen.py, with its size dropped: drawn in the page itself, in the frame's ink, the satellite in its gold. The
// name is also there as text for a screen reader and a search, since the drawing is hidden from both.
const UI_MARK = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 443.1 108" class="logo" aria-hidden="true" focusable="false"><mask id="a-w-ring" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"><rect width="100" height="100" fill="#fff"/><circle cx="82.31" cy="24.76" r="13.4" fill="#000"/><path d="M25.2 30.99 L29.12 30.5 L30.88 35.89 L33.63 31.09 L36.37 36.77 L39.12 31.68 L41.86 37.36 L44.6 32.26 L47.35 37.75 L50.09 33.05 L52.84 37.95 L55.58 34.03 L59.99 38.83 L56.56 42.85 L54.01 40.3 L51.27 45.2 L48.52 42.06 L45.78 47.16 L43.04 43.83 L40.29 48.92 L37.55 45.59 L34.8 50.1 L32.45 47.36 L29.12 50.59 L31.08 55 L42.84 58.92 L55.58 56.96 L60.48 52.55 L49 56 L42 58.5 L37 63 L39.2 62.6 L39 65.6 L41.2 63.4 L42.4 66 L44 62.8 L48.4 62.4 L48 68 L42 70.5 L38.5 75 L40.7 74.4 L40.9 77.4 L42.7 75 L44.3 77.2 L45.1 74 L47.8 73.4 L46.5 84 L48 100 L81 100 L78 82 L73 66 L68 54 L78.61 49.12 L74.69 34.42 L67.83 24.13 L59.5 17.27 L53.62 18.94 L47.74 16 L38.92 17.37 L31.08 18.74 L25.2 23.84 L23.73 27.56 Z M59.01 23.05 L50.29 24.82 L51.66 27.95 L57.34 26.78 Z M30.69 22.27 L27.94 23.44 L28.53 25.01 L31.18 24.03 Z" fill="#000" stroke="#000" stroke-width="7" stroke-linejoin="round"/></mask><clipPath id="a-w-out"><rect width="100" height="50"/><circle cx="50" cy="50" r="46"/></clipPath><g transform="translate(0 0) scale(1.08)"><circle cx="50" cy="50" r="41" fill="none" stroke="currentColor" stroke-width="10" mask="url(#a-w-ring)"/><path clip-path="url(#a-w-out)" fill="currentColor" fill-rule="evenodd" d="M25.2 30.99 L29.12 30.5 L30.88 35.89 L33.63 31.09 L36.37 36.77 L39.12 31.68 L41.86 37.36 L44.6 32.26 L47.35 37.75 L50.09 33.05 L52.84 37.95 L55.58 34.03 L59.99 38.83 L56.56 42.85 L54.01 40.3 L51.27 45.2 L48.52 42.06 L45.78 47.16 L43.04 43.83 L40.29 48.92 L37.55 45.59 L34.8 50.1 L32.45 47.36 L29.12 50.59 L31.08 55 L42.84 58.92 L55.58 56.96 L60.48 52.55 L49 56 L42 58.5 L37 63 L39.2 62.6 L39 65.6 L41.2 63.4 L42.4 66 L44 62.8 L48.4 62.4 L48 68 L42 70.5 L38.5 75 L40.7 74.4 L40.9 77.4 L42.7 75 L44.3 77.2 L45.1 74 L47.8 73.4 L46.5 84 L48 100 L81 100 L78 82 L73 66 L68 54 L78.61 49.12 L74.69 34.42 L67.83 24.13 L59.5 17.27 L53.62 18.94 L47.74 16 L38.92 17.37 L31.08 18.74 L25.2 23.84 L23.73 27.56 Z M59.01 23.05 L50.29 24.82 L51.66 27.95 L57.34 26.78 Z M30.69 22.27 L27.94 23.44 L28.53 25.01 L31.18 24.03 Z"/><circle cx="82.31" cy="24.76" r="8.6" fill="var(--apex-accent, currentColor)"/></g><path fill="currentColor" d="M189.9 93 182.98 73.07H153.25L146.33 93H130L158.45 15H177.72L206.06 93ZM168.09 27.01 167.75 28.23Q167.2 30.22 166.43 32.77Q165.65 35.32 156.9 60.78H179.32L171.63 38.36L169.25 30.83Z M283.53 39.69Q283.53 47.22 280.09 53.14Q276.66 59.07 270.27 62.3Q263.87 65.54 255.07 65.54H235.7V93H219.37V15H254.41Q268.41 15 275.97 21.45Q283.53 27.9 283.53 39.69ZM267.08 39.97Q267.08 27.68 252.58 27.68H235.7V52.98H253.02Q259.78 52.98 263.43 49.63Q267.08 46.28 267.08 39.97Z M297.72 93V15H359.05V27.62H314.05V47.22H355.68V59.84H314.05V80.38H361.32V93Z M425.94 93 406.35 61.94 386.75 93H369.48L396.49 51.98L371.75 15H389.02L406.35 42.57L423.67 15H440.83L417.14 51.98L443.1 93Z"/></svg>';
const UI_OV_AP = ['#055795', '#6e4f00', '#4a2a7a', '#8c1d3f'];     // ORBIT's Harbor hues: blue, ochre, violet, wine
function ui_ovFy(M) {
  const fys = [...new Set(M.summary.rows.map(r => r.fy))];
  if (ui.ovFy === 'all') return null;
  if (typeof ui.ovFy === 'number' && fys.includes(ui.ovFy)) return ui.ovFy;
  return fys.includes(M.E) ? M.E : null;
}
// one block's months: a bar for each month's Obligation % (an actual in a closed month, the plan after, as the slide
// block prints it) and a line through the OSD goal. The words are in each mark's title and in the picture's own label.
// §123 SPOTLIGHT (Brad, 23 Dec 2026): the month the data runs through is lit and its figure printed over its bar, and the
// goal line says "Goal" at its end; the top margin is wide enough for both words over a bar at 100%.
function ui_ovChart(c) {
  const W = 300, H = 138, L = 30, R = 6, T = 14, B = 20, pw = W - L - R, ph = H - T - B;
  const vals = c.months.flatMap(m => [m.v, m.goal]).filter(x => typeof x === 'number' && isFinite(x));
  const top = Math.max(1, ...vals), step = pw / 12, y = v => T + ph - Math.max(0, v) / top * ph;
  let g = '';
  for (const f of [0, 0.5, 1]) {
    g += '<line class="gl" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(f).toFixed(1) + '" y2="' + y(f).toFixed(1) + '"/>'
      + '<text class="ax" x="' + (L - 4) + '" y="' + (y(f) + 3).toFixed(1) + '" text-anchor="end">' + (f * 100) + '%</text>';
  }
  const pts = [];
  const lit = c.months.reduce((a, m, i) => (m.kind !== 'plan' && typeof m.v === 'number' && isFinite(m.v) ? i : a), -1);
  if (lit >= 0) g += '<rect class="ovlit" x="' + (L + lit * step + 1).toFixed(1) + '" y="' + (T - 12) + '" width="' + (step - 2).toFixed(1) + '" height="' + (ph + 12) + '"/>';
  c.months.forEach((m, i) => {
    const x = L + i * step;
    const say = m.label + ': ' + (m.v === null ? 'no figure' : SP.fmtPct(m.v) + (m.kind === 'plan' ? ' planned' : ' actual'))
      + (m.goal === null || m.goal === undefined ? '' : '; OSD goal ' + SP.fmtPct(m.goal)) + (m.status ? '; ' + SP.statusWord(m.status) : '');
    if (typeof m.v === 'number' && isFinite(m.v)) {
      const yy = y(m.v);
      g += '<rect class="b ' + (m.kind === 'plan' ? 'bp' : 'ba') + '" x="' + (x + 3).toFixed(1) + '" y="' + yy.toFixed(1) + '" width="' + (step - 6).toFixed(1)
        + '" height="' + Math.max(0, T + ph - yy).toFixed(1) + '"><title>' + ui_e(say) + '</title></rect>';
      if (i === lit) g += '<text class="ovv" x="' + (x + step / 2).toFixed(1) + '" y="' + (yy - 3).toFixed(1) + '" text-anchor="middle">' + ui_e(SP.fmtPct(m.v)) + '</text>';
    }
    if (typeof m.goal === 'number' && isFinite(m.goal)) pts.push([(x + step / 2).toFixed(1), y(m.goal).toFixed(1)]);
    g += '<text class="ax" x="' + (x + step / 2).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle">' + ui_e(m.label.slice(0, 1)) + '</text>';
  });
  // NOTHING TO DRAW. A block for a year after the execution year has its whole plan in the slide block's next-year column,
  // so every month here is 0.00% and it has no OSD goal: the chart was an empty plot under "plan after", beside a caption
  // that could read 80% (review RF-1). The plot says so, and where the plan is, in the slide block's own column name.
  const empty = !pts.length && !c.months.some(m => typeof m.v === 'number' && isFinite(m.v) && m.v !== 0);
  const why = empty ? ['Nothing obligated or planned', 'in ' + c.months[0].label + ' to ' + c.months[c.months.length - 1].label + ', and no OSD goal',
    c.later && c.later.v !== 0 ? 'Obligation % in the ' + c.later.label + ' column: ' + SP.fmtPct(c.later.v) : ''].filter(Boolean) : [];
  why.forEach((w, i) => { g += '<text class="ovnone" x="' + (L + pw / 2) + '" y="' + (T + ph / 2 - 12 + i * 14) + '" text-anchor="middle">' + ui_e(w) + '</text>'; });
  if (pts.length) { const e = pts[pts.length - 1];
    g += '<polyline class="gline" points="' + pts.map(p => p.join(',')).join(' ') + '"/>' + pts.map(p => '<circle class="gdot" cx="' + p[0] + '" cy="' + p[1] + '" r="2"/>').join('')
      + '<text class="glab" x="' + (Number(e[0]) - 4).toFixed(1) + '" y="' + (Number(e[1]) - 5).toFixed(1) + '" text-anchor="end">Goal</text>'; }
  return '<svg class="ovsvg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + ui_e(c.apLabel + ' ' + SP.fyText(c.fy) + ': Obligation % by month against the OSD goal' + (why.length ? '. ' + why[0] + ' ' + why.slice(1).join('. ') : '')) + '">' + g + '</svg>';
}
function ui_ovDonut(byAp) {
  if (!byAp.length || byAp.some(a => !(a.approved > 0))) return '';
  const r = 40, C = 2 * Math.PI * r;
  let off = 0, arcs = '';
  byAp.forEach(a => {
    const len = a.share * C;
    arcs += '<circle cx="60" cy="60" r="' + r + '" fill="none" stroke="' + UI_OV_AP[SP.APS.findIndex(x => x.id === a.ap) % UI_OV_AP.length] + '" stroke-width="18" stroke-dasharray="'
      + len.toFixed(2) + ' ' + (C - len).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 60 60)"/>';
    off += len;
  });
  return '<svg class="donut" viewBox="0 0 120 120" aria-hidden="true" focusable="false">' + arcs + '</svg>';
}
// ---------------------------------------------------------------------------------------------------------------
// FIND A REQUIREMENT (CONTRACT §20), first under Explore (§83) (the page opens on the Summary, §29). A box to type part of a title, a CCaR number or a plan event
// in, three pickers, and each requirement's money and the month it is projected to award. SP.requirementsOf reads the
// blocks' own counted rows: nothing here is worked out a second way.
// ---------------------------------------------------------------------------------------------------------------
// At most 500 are listed (review I51: the real pull's 233 were cut at 200, so Initial Spares and OPN were never listed until
// something was picked); the count line still adds up every one that matches, and says when the list is cut.
const UI_FIND_MAX = 500, UI_FIND_ALL = '*';
// THE PROJECTED AWARD PICKER (review I12, I32): which requirements, by their Projected award column. "Next N months" are the N
// after the Data through month, as My PMO's list counts them; a requirement is in it when its earliest month not yet awarded is.
const UI_FIND_ST = [['late', 'Past its projected date'], ['n1', 'In the next month'], ['n2', 'In the next 2 months'], ['n3', 'In the next 3 months'],
  ['later', 'More than 3 months out'], ['nodate', 'No date'], ['awarded', 'Awarded']];
// THE ORDER (review I12). The default is the list's own order: appropriation, year, then title. A chosen order runs across the
// whole list, before it is cut, and the count line says so; nothing else on the page (and no export) follows it.
const UI_FIND_ORD = [['', 'Appropriation, FY, title'], ['rem', 'Still to award, largest first'], ['planned', 'Planned, largest first'],
  ['next', 'Projected award, earliest first'], ['title', 'Title, A to Z']];
function ui_reqs(M) {
  if (ui.reqFor !== M) { ui.reqs = SP.requirementsOf(M); ui.reqFor = M; }
  return ui.reqs;
}
// what the search reads: the title, CCaR number, PMO, appropriation, FY, budgets and plan events, and (review I52) each plan
// event's description, the PID and the Sub-PMO. Never a person's name.
function ui_reqHay(r) {
  if (!r.hay) Object.defineProperty(r, 'hay', { value: [r.title, r.ccar, r.pmo, r.apLabel, SP.fyText(r.fy), 'FY' + r.fy].concat(r.budgets, r.events.map(e => e.pe), r.events.flatMap(e => e.desc || []),
    r.pid || [], r.sub || []).join('\n').toLowerCase(), enumerable: false });
  return r.hay;
}
function ui_findWords() { return String(ui.find.q || '').toLowerCase().split(/\s+/).filter(Boolean); }
function ui_findSt(r, st, asOf) {
  if (!st) return true;
  if (st === 'late' || st === 'nodate' || st === 'awarded') return r.state === st;
  if (st === 'later') return r.state === 'planned' && r.next > ui_ymAdd(asOf, 3);
  return r.state === 'planned' && r.next <= ui_ymAdd(asOf, Number(st.slice(1)));
}
// the list, in its order. With words typed and no order chosen, the requirements whose title or CCaR number holds every word come
// first (review I33), the rest after them in the list's own order; .lead says how many came first.
function ui_findList(M) {
  const F = ui.find, words = ui_findWords();
  let list = ui_reqs(M).filter(r => (F.pmo === null || r.pmoKey === F.pmo) && (F.ap === null || r.ap === F.ap) && (F.fy === null || String(r.fy) === F.fy)
    && ui_findSt(r, F.st, M.asOf) && words.every(w => ui_reqHay(r).includes(w)));
  let lead = 0;
  if (F.ord) {
    const by = { rem: (a, b) => b.remaining - a.remaining, planned: (a, b) => b.planned - a.planned,
      next: (a, b) => (a.next === null) - (b.next === null) || (a.next < b.next ? -1 : a.next > b.next ? 1 : 0),
      title: (a, b) => { const x = a.title.toLowerCase(), y = b.title.toLowerCase(); return x < y ? -1 : x > y ? 1 : 0; } }[F.ord];
    if (by) list = list.slice().sort(by);
  } else if (words.length) {
    const first = [], rest = [];
    for (const r of list) (words.every(w => (r.title + '\n' + r.ccar).toLowerCase().includes(w)) ? first : rest).push(r);
    list = first.concat(rest); lead = first.length;
  }
  list.lead = lead;
  return list;
}
// when it is projected to award, as its word on a colour: never the colour alone
function ui_reqWhen(r) {
  if (r.state === 'awarded') return '<span class="when st-green">Awarded</span>';
  if (r.state === 'late') return '<span class="when st-red" title="Its projected month has closed and it is not awarded">Was ' + ui_e(SP.ymWords(r.next)) + '</span>';
  if (r.state === 'planned') return '<span class="when w-plan">' + ui_e(SP.ymWords(r.next)) + '</span>';
  return '<span class="when w-none" title="Nothing left to award carries a date">No date</span>';
}
// §66 the one opened (Brad, 26 Nov 2026: "make it more professional ... presenting useful information", then "a lot going on":
// the plainer one). Its name, one line of where it sits, its three figures and a bar of how much is awarded; then one line per
// plan event (its months added up, most money first) with a word only when it is Awarded, Part awarded or Late, opening to its
// description and its months; then its PIDs and budgets folded behind their count, opened when the search matched one (I04).
// A plan event is its name and its tag (Unprogrammed, Forecast): the same name under two tags is two lines.
function ui_findDetail(r) {
  if (!r) return '<aside class="card finddet" id="uiFindDet"><p class="cardnote">Pick a requirement to see its plan events.</p></aside>';
  const M = c => ui_e(SP.fmtMText(c)), words = ui_findWords(), hit = t => words.length > 0 && words.some(w => String(t).toLowerCase().includes(w));
  const pid = r.pid || [], sub = r.sub || [];
  const G = new Map();
  for (const e of r.events) {
    const k = e.pe + '\u0000' + (e.tag || '');
    let g = G.get(k);
    if (!g) G.set(k, g = { pe: e.pe, tag: e.tag || '', desc: [], cents: 0, aw: 0, late: 0, ms: [] });
    for (const d of e.desc || []) if (!g.desc.includes(d)) g.desc.push(d);
    g.cents += e.cents; if (e.awarded) g.aw += e.cents; if (e.late) g.late += e.cents; g.ms.push(e);
  }
  const gs = [...G.values()].sort((a, b) => b.cents - a.cents || (a.pe < b.pe ? -1 : a.pe > b.pe ? 1 : 0));
  const flag = g => g.late > 0 ? ' <span class="fst bad">Late</span>' : g.aw > 0 && g.aw >= g.cents ? ' <span class="fst ok">Awarded</span>' : g.aw > 0 ? ' <span class="fst part">Part awarded</span>' : '';
  const evs = gs.map(g => '<details class="fevg"' + (hit(g.pe) || g.desc.some(hit) ? ' open' : '') + '><summary><span class="fevn">' + ui_e(g.pe)
    + (g.tag ? ' <span class="ftag">' + ui_e(g.tag) + '</span>' : '') + flag(g) + '</span><span class="fevm">' + M(g.cents) + '</span></summary><div class="fevb">'
    + (g.desc.length ? '<p class="fdesc">' + g.desc.map(ui_e).join(' · ') + '</p>' : '')
    + g.ms.map(e => '<div class="fmon"><span>' + (e.ym ? ui_e(SP.ymWords(e.ym)) : 'No date') + (e.awarded ? ' · awarded' : e.late ? ' · <span class="bad">not awarded</span>' : '')
      + '</span><span>' + M(e.cents) + '</span></div>').join('') + '</div></details>').join('');
  const pct = r.planned > 0 ? Math.max(0, Math.min(100, Math.round(r.awarded / r.planned * 100))) : 0;
  const refs = [pid.length ? SP.fmtInt(pid.length) + (pid.length === 1 ? ' PID' : ' PIDs') : '', r.budgets.length ? SP.fmtInt(r.budgets.length) + (r.budgets.length === 1 ? ' budget' : ' budgets') : ''].filter(Boolean).join(' · ');
  const refOpen = pid.some(hit) || r.budgets.some(hit);
  return '<aside class="card finddet" id="uiFindDet" aria-label="' + ui_e(r.title) + '"><h3 id="uiFindDetH" tabindex="-1">' + ui_e(r.title) + '</h3>'
    + '<p class="fctx">' + ui_e(r.ccar) + ' · ' + ui_e(r.apLabel) + ' ' + SP.fyText(r.fy) + ' · ' + ui_e(r.pmo) + (sub.length ? ' › ' + sub.map(ui_e).join(', ') : '') + '</p>'
    + '<div class="ffig"><div><span>Planned ($M)</span><b>' + M(r.planned) + '</b></div><div><span>Awarded ($M)</span><b>' + M(r.awarded) + '</b></div><div><span>Still to award ($M)</span><b>' + M(r.remaining) + '</b></div></div>'
    + '<div class="fbar" role="img" aria-label="' + pct + '% of the planned money awarded"><i style="width:' + pct + '%"></i></div>'
    + '<h4 class="fev">Plan events</h4>' + (evs || '<p class="cardnote">None.</p>')
    + (refs ? '<details class="fref"' + (refOpen ? ' open' : '') + '><summary>' + refs + '</summary><div class="frefl">'
      + (pid.length ? '<p><b>' + (pid.length === 1 ? 'PID' : 'PIDs') + '</b><br>' + pid.map(ui_e).join(', ') + '</p>' : '')
      + (r.budgets.length ? '<p><b>' + (r.budgets.length === 1 ? 'Budget' : 'Budgets') + '</b><br>' + r.budgets.map(ui_e).join('<br>') + '</p>' : '') + '</div></details>' : '')
    + '<div class="acts"><button type="button" data-act="view" data-v="' + ui_e(r.ap) + '" data-fkey="find:open">Open ' + ui_e(r.apLabel) + ' spend plan</button></div></aside>';
}
function ui_findRes(M) {
  const list = ui_findList(M), sel = list.find(r => r.key === ui.find.sel) || null;
  const sum = f => list.reduce((s, r) => s + r[f], 0);
  const ordW = (UI_FIND_ORD.find(o => o[0] && o[0] === ui.find.ord) || [])[1];
  const count = '<p class="findcount" id="uiFindCount" role="status" tabindex="-1" data-fkey="findcount">' + SP.fmtInt(list.length) + (list.length === 1 ? ' requirement' : ' requirements')
    + (list.length ? ' · Planned ' + ui_e(SP.fmtMText(sum('planned'))) + ' · Awarded ' + ui_e(SP.fmtMText(sum('awarded'))) + ' · Still to award ' + ui_e(SP.fmtMText(sum('remaining'))) + ' ($M)' : '')
    + (ordW && list.length > 1 ? ' · in order of ' + ui_e(ordW.toLowerCase()) + ', on this screen only' : '')
    + (list.length > UI_FIND_MAX ? '. The first ' + UI_FIND_MAX + ' are listed: type more, or pick a PMO, an appropriation or an FY.' : '') + '</p>';
  // §81 nothing listed: "Clear the search" while the Find box has words, "Clear all" while anything else narrows the list
  // (a pick, a kept pick, a switch, Projected award); ui_fchips shows each from the one list of what narrows. It said "Clear
  // the search" with the box empty when a kept pick or a switch had emptied the list (Brad, 5 Dec 2026: "Go").
  if (!list.length) return count + '<p class="none" id="uiFindNone">No requirement matches. <button type="button" data-act="findclear" data-fkey="findclear"'
    + (ui.find.q.trim() ? '' : ' hidden') + '>Clear the search</button> <button type="button" data-act="fclear" data-fkey="findclearall">Clear all</button></p>';
  const all = ui_reqs(M), shown = list.slice(0, UI_FIND_MAX);
  // the requirements matched by title or CCaR number come first; a quiet heading parts them from the rest (review I33)
  const also = list.lead > 0 && list.lead < shown.length ? list.lead : -1;
  const rows = shown.map((r, i) => (i === also ? '<tr class="fgrp"><th colspan="6" scope="colgroup">Also matched a plan event, description, PID, budget or PMO</th></tr>' : '') + '<tr data-rk="' + all.indexOf(r) + '"' + (sel === r ? ' class="cur"' : '') + '><th scope="row" class="lab"><button type="button" class="tg" data-act="findsel" data-i="'
    + all.indexOf(r) + '" data-fkey="findsel:' + all.indexOf(r) + '" aria-expanded="' + (sel === r ? 'true' : 'false') + '">' + ui_e(r.title) + '</button><span class="fsub">' + ui_e(r.ccar) + ' · ' + ui_e(r.pmo) + '</span></th>'
    + '<td>' + ui_e(r.apLabel) + ' ' + SP.fyText(r.fy) + '</td>' + ui_m(r.planned) + ui_m(r.awarded) + ui_m(r.remaining) + '<td class="fw">' + ui_reqWhen(r) + '</td></tr>').join('');
  return count + ui_listBtn('find', 'the requirements listed') + '<div class="findtwo"><div class="fsheet tw"><table class="grid findt"><thead><tr class="hd"><th scope="col" class="lab">Requirement</th><th scope="col">Appropriation</th>'
    + '<th scope="col" class="n">Planned ($M)</th><th scope="col" class="n">Awarded ($M)</th><th scope="col" class="n">Still to award ($M)</th><th scope="col">Projected award</th></tr></thead><tbody>'
    + rows + '</tbody></table></div>' + ui_findDetail(sel) + '</div>';
}
function ui_findRedraw() {
  if (ui.hold) { ui.held = true; return; }
  const el = document.getElementById('uiFindRes'), M = ui_hasData() ? ui_model() : null;
  if (el && M) { el.innerHTML = ui_findRes(M); ui_fchips(); ui_layout(); ui_printPicks(); }
}
function ui_vFind(M) {
  const all = ui_reqs(M), F = ui.find;
  const pmos = [], seen = new Set();
  for (const r of all) if (!seen.has(r.pmoKey)) { seen.add(r.pmoKey); pmos.push([r.pmoKey, r.pmo]); }
  pmos.sort((a, b) => (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0));
  const aps = SP.APS.filter(a => all.some(r => r.ap === a.id)).map(a => [a.id, a.label]);
  const fys = [...new Set(all.map(r => r.fy))].sort((a, b) => a - b).map(f => [String(f), SP.fyText(f)]);
  // a pick the plan no longer holds (a switch went off, a new pull came in) is kept, and said (ui_keepPicks, review B6)
  const K = ui_keepPicks(F, { pmos, aps, fys }, ['pmo', 'ap', 'fy']);
  const pick = (f, label, opts, narrow) => '<label>' + label + ' <select data-act="findf" data-f="' + f + '" data-fkey="findf:' + f + '"' + (narrow ? ' data-narrow' : '') + '><option value="' + UI_FIND_ALL + '">All</option>'
    + opts.map(([v, w]) => '<option value="=' + ui_e(v) + '"' + (F[f] === v ? ' selected' : '') + '>' + ui_e(w) + '</option>').join('') + '</select></label>';
  return '<div class="ovhead"><h2 class="ovtitle">Find a requirement</h2><span class="ovsub">How much money it has, and when it is projected to award. Data through ' + ui_e(M.asOfLabel) + '.</span></div>'
    + '<p class="ovshown' + (M.shown.all ? '' : ' filtered') + '">' + ui_e(M.shown.text) + '</p>'
    + '<div class="findbar"><input type="search" id="uiFindQ" data-fkey="findq" data-narrow="Find" value="' + ui_e(F.q) + '" placeholder="Title, CCaR number, plan event, description or PID" aria-label="Find a requirement by title, CCaR number, plan event, description or PID" autocomplete="off">'
    + pick('pmo', 'PMO', K.pmos) + pick('ap', 'Appropriation', K.aps) + pick('fy', 'FY', K.fys) + pick('st', 'Projected award', UI_FIND_ST, true)
    + '<label>Order <select data-act="findf" data-f="ord" data-fkey="findf:ord">' + UI_FIND_ORD.map(([v, w]) => '<option value="=' + v + '"' + ((F.ord || '') === v ? ' selected' : '') + '>' + ui_e(w) + '</option>').join('') + '</select></label>'
    + '</div>' + ui_lostNote(K.lost, 'requirement')
    + '<div id="uiFindRes">' + ui_findRes(M) + '</div>'
    + '<p class="cardnote findnote">Awarded is what CCaR marks Actual Execution. Projected award is the earliest plan event date in the CCaR pull that is not yet awarded; '
    + '“Was” means that month has closed (Data through ' + ui_e(M.asOfLabel) + ') and it is not awarded. Press Enter in the search box to open the first requirement listed.</p>';
}
// Find's state, whole: the words, the three pickers, the Projected award picker (review I12, I32), the order (I12) and the one
// opened. Every way into Find starts from this, so a jump never carries an old order or filter by mistake.
function ui_findNew(o) { return Object.assign({ q: '', pmo: null, ap: null, fy: null, st: null, ord: '', sel: '' }, o || {}); }
// A REQUIREMENT OPENED (review I03, I14). On a window 1,100 px or narrower the detail is drawn under the whole list, so a press
// seemed to do nothing: the detail is brought into view and its heading takes the keyboard. On a wide window the detail is
// beside the list already; after a jump from another page the requirement's row is brought into view and takes the keyboard,
// and with no one requirement to show, the count line does. The search box is never given the keyboard after a jump, so a
// phone does not raise its keyboard over the answer.
function ui_narrow() { try { return typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 1100px)').matches; } catch (e) { return false; } }
// a jump from another page lands on Find: on its requirement where there is one, else at the top with the count line
function ui_findJump() {
  ui.view = 'find'; ui.navOpen = false;
  ui_render();
  if (!ui.find.sel) ui_toTop();
  ui_findShow(true);
}
function ui_findShow(jump) {
  const see = (el, block) => { try { if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ block }); } catch (e) { /* nothing to scroll */ } };
  const det = document.getElementById('uiFindDet'), h = document.getElementById('uiFindDetH');
  if (ui.find.sel && h && ui_narrow()) { h.focus({ preventScroll: true }); see(det, 'start'); return; }
  if (!jump) return;
  const btn = ui.find.sel ? document.querySelector('#uiFindRes tr.cur [data-act=findsel]') : null;
  if (btn) { btn.focus({ preventScroll: true }); see(btn.closest('tr'), 'center'); return; }
  const c = document.getElementById('uiFindCount');
  if (c) c.focus({ preventScroll: true });
}

// ---------------------------------------------------------------------------------------------------------------
// MY PMO and THE AWARD CALENDAR (CONTRACT §21): the same requirements, grouped two other ways. Both read SP.requirementsOf
// and work out nothing else; a requirement's name in either opens it on Find a requirement.
// ---------------------------------------------------------------------------------------------------------------
const UI_PMO_KEY = 'sfcbsp.pmo';     // this browser's office on My PMO, beside the switches' 'sfcbsp.view'
// ONE OFFICE FOR MY PMO AND BY PMO (review I01). Both show one office, and both start on the office remembered in this browser;
// a pick on either (or an office pressed on the Charts' scoreboard) is the other's too, and is remembered. The pickers that
// start on All (Requirements, Calendar, Charts, Unfunded, SRRB) are not touched: a portfolio page is never quietly narrowed.
function ui_pmoRemember(key, label) {
  ui.pmo.key = key; ui.pmoKey = key; ui.pmo.seen = key;   // picked from a list that held it: My PMO keeps it while a switch hides it (ui_myPmoSel)
  if (label !== undefined) ui.pmoLabel = label;
  try { window.localStorage.setItem(UI_PMO_KEY, key); } catch (e) { /* kept for this page only */ }
}
function ui_pmoRemembered() {
  if (ui.pmo.key !== undefined) return ui.pmo.key;
  try { const k = window.localStorage.getItem(UI_PMO_KEY); return k === null ? undefined : k; } catch (e) { return undefined; }
}
const UI_CAL_MAX = 300;
function ui_reqPicks(all) {
  const pmos = [], seen = new Set();
  for (const r of all) if (!seen.has(r.pmoKey)) { seen.add(r.pmoKey); pmos.push([r.pmoKey, r.pmo]); }
  pmos.sort((a, b) => (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0));
  return { pmos, aps: SP.APS.filter(a => all.some(r => r.ap === a.id)).map(a => [a.id, a.label]),
    fys: [...new Set(all.map(r => r.fy))].sort((a, b) => a - b).map(f => [String(f), SP.fyText(f)]) };
}
// A PICK IS KEPT WHILE NOTHING IT NAMES IS SHOWN (review B6), the rule the Unobligated list has kept since SEAM-10 (ui_vNa).
// Requirements, the Award calendar, Charts and SRRB set a PMO, appropriation or FY back to All the moment a switch (or a new
// pull) left it with nothing: Services None, then USAF ticked, showed every PMO's requirements where the person had been
// reading one PMO's, and nothing said the filter had gone. Each box now keeps its choice, offered as "<its name> (no items
// shown)", outlined and with its chip in the bar like any narrowing; the view says so (ui_lostNote), and the chip's ✕ or
// Clear all takes it off. F: the view's picks; P: {pmos, aps, fys}, each a list of [value, name]; fs: the boxes it keeps.
// A pick's name is noted while its list holds it (F.names), since once nothing of a PMO is shown its name is in no list.
// Returns P with each kept pick added to its own list, and lost: the names of the picks kept.
const UI_LOST = ' (no items shown)';
function ui_keepPicks(F, P, fs) {
  const out = Object.assign({}, P), lost = [], names = F.names || (F.names = {}), list = { pmo: 'pmos', ap: 'aps', fy: 'fys' };
  for (const f of fs) {
    const v = F[f], opts = P[list[f]] || [];
    if (v === null || v === undefined) continue;
    const o = opts.find(x => x[0] === v);
    if (o) { names[f] = [v, o[1]]; continue; }
    const w = names[f] && names[f][0] === v ? names[f][1] : f === 'ap' ? SP.apLabel(v) : f === 'fy' ? SP.fyText(v) : '(the PMO chosen)';
    out[list[f]] = opts.concat([[v, w + UI_LOST]]);
    lost.push(w);
  }
  out.lost = lost;
  return out;
}
// what the view says of the picks ui_keepPicks kept. what: what the view lists ("requirement"); own: the view's own button
// that also takes them off ("Clear filters"), or none
function ui_lostNote(lost, what, own) {
  if (!lost.length) return '';
  const one = lost.length === 1, names = lost.length < 3 ? lost.join(' and ') : lost.slice(0, -1).join(', ') + ' and ' + lost[lost.length - 1];
  return '<p class="note lost" data-lost="' + ui_e(lost.join('|')) + '">' + (one ? 'The filter chosen, ' : 'The filters chosen, ') + ui_e(names) + (one ? ', has no ' : ', have no ') + what
    + ' that counts with these switches. ' + (one ? 'It stays chosen, so the list comes back when the switches show it; its chip’s ✕' : 'They stay chosen, so the list comes back when the switches show them; their chips’ ✕')
    + (own ? ', Clear all or ' + own : ' or Clear all') + (one ? ' takes it off.' : ' takes them off.') + '</p>';
}
// narrow: a box the view keeps (it is not moved into the filter bar) that narrows what the view shows (§78 ui_narrowings)
function ui_pickSel(act, cur, f, label, opts, noAll, narrow) {
  return '<label>' + label + ' <select data-act="' + act + '" data-f="' + f + '" data-fkey="' + act + ':' + f + '"' + (narrow ? ' data-narrow' : '') + '>' + (noAll ? '' : '<option value="' + UI_FIND_ALL + '">All</option>')
    + opts.map(([v, w]) => '<option value="=' + ui_e(v) + '"' + (cur === v ? ' selected' : '') + '>' + ui_e(w) + '</option>').join('') + '</select></label>';
}
function ui_ymAdd(ym, n) {
  const y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7)) - 1 + n;
  return (y + Math.floor(m / 12)) + '-' + SP.pad2(((m % 12) + 12) % 12 + 1);
}
function ui_reqBtn(r, all, key) {
  return '<button type="button" class="tg" data-act="reqopen" data-i="' + all.indexOf(r) + '" data-fkey="' + key + ':' + all.indexOf(r) + '">' + ui_e(r.title) + '</button>';
}
// the office and year My PMO shows, and its requirements: one reading for the page and for §50's download of its list
function ui_myPmoSel(M) {
  const all = ui_reqs(M), P = ui_reqPicks(all), S = ui.pmo;
  if (!all.length) return { all, P, S, mine: [], fys: [], pmos: P.pmos, lostKey: false, lost: [] };
  if (S.key === undefined) { try { const k = window.localStorage.getItem(UI_PMO_KEY); if (k !== null) S.key = k; } catch (e) { /* no storage: the first office */ } }
  // THE OFFICE AND ITS FY ARE KEPT WHILE A SWITCH LEAVES THEM NOTHING (review B6, the rule of ui_keepPicks). With one switch
  // off and other offices still listed, the office was set to the first one and the FY to All, so turning the switch back
  // on showed another office. An office this page has shown or a person picked (S.seen) now stays chosen, offered as
  // "(no items shown)", and the page says so; picking another shows that one. An office this browser remembered and this
  // data has not shown falls back, as before, to the first office that has a name: (no PMO), whose key is '', is nobody's own.
  const has = k => P.pmos.some(p => p[0] === k);
  if (S.key === undefined || (!has(S.key) && S.seen !== S.key)) S.key = (P.pmos.find(p => p[0] !== '') || P.pmos[0])[0];
  const lostKey = !has(S.key);
  if (!lostKey) { S.seen = S.key; ui.pmoLabel = P.pmos.find(p => p[0] === S.key)[1]; }
  ui.pmoKey = S.key;     // By PMO opens on the same office
  const label = ui.pmoLabel || '(the PMO chosen)', pmos = lostKey ? P.pmos.concat([[S.key, label + UI_LOST]]) : P.pmos;
  const mine0 = all.filter(r => r.pmoKey === S.key);
  const fys0 = [...new Set(mine0.map(r => r.fy))].sort((a, b) => a - b).map(f => [String(f), SP.fyText(f)]);
  // the FY is the office's: another office without that year takes it off, as before; a switch leaving the year nothing keeps it
  if (S.fy !== null && S.fyFor !== S.key && !fys0.some(p => p[0] === S.fy)) S.fy = null;
  const K = ui_keepPicks(S, { fys: fys0 }, ['fy']);
  if (S.fy !== null) S.fyFor = S.key;
  return { all, P, S, fys: K.fys, pmos, label, lostKey, lost: K.lost, mine: mine0.filter(r => S.fy === null || String(r.fy) === S.fy) };
}
// what My PMO says of an office or FY kept with nothing shown (ui_myPmoSel): the office has no All and no chip, so another
// pick, not Clear all, is what moves off it
function ui_myPmoLost(X) {
  if (X.lostKey) return '<p class="note lost" data-lost="' + ui_e([X.label].concat(X.lost).join('|')) + '">The PMO chosen, ' + ui_e(X.label) + ', has no requirement that counts with these switches. It stays chosen'
    + (X.lost.length ? ', and so does ' + ui_e(X.lost.join(' and ')) : '') + ', so its requirements come back when the switches show them; pick another PMO to see that one.</p>';
  return ui_lostNote(X.lost, 'requirement');
}
// A TILE AND A LIST OF BARS, as My PMO, the Unfunded page and the SRRB draw them: one builder each, so the three views
// cannot drift apart (they were three and two copies). A tile: its label, its big figure, the line under it and, for the
// tests, the cents it shows. A bar list: each item's label, a bar as long as its share of the largest, and its figure.
function ui_tile(id, label, big, sub, c) {
  return '<div class="tile" data-tile="' + id + '"><span class="tl">' + label + '</span><span class="tv"' + (c === undefined ? '' : ' data-c="' + c + '"') + '>' + big + '</span><span class="ts">' + sub + '</span></div>';
}
function ui_bars(id, head, items, fmt, none) {
  const max = Math.max(1, ...items.map(x => Math.abs(x.sum)));
  return '<section class="card" data-list="' + id + '"><h3>' + head + '</h3>' + (items.length ? '<ul class="plist ubars">' + items.map(x => '<li><span class="fp">' + ui_e(x.label) + '</span>'
    + '<span class="ubar" aria-hidden="true"><span style="width:' + (100 * Math.abs(x.sum) / max).toFixed(1) + '%;background:' + (x.color || '#8EAADB') + '"></span></span>'
    + '<span class="fa" data-c="' + x.sum + '">' + ui_e(fmt(x.sum)) + '</span></li>').join('') + '</ul>' : '<p class="cardnote">' + none + '</p>') + '</section>';
}
function ui_vMyPmo(M) {
  const X = ui_myPmoSel(M), { all, S, fys, mine } = X;
  if (!all.length) return '<div class="ovhead"><h2 class="ovtitle">My PMO</h2></div><p class="ovshown' + (M.shown.all ? '' : ' filtered') + '">' + ui_e(M.shown.text) + '</p><p class="none">No requirement is counted.</p>';
  const sum = f => mine.reduce((s, r) => s + r[f], 0), planned = sum('planned'), awarded = sum('awarded');
  const evs = mine.flatMap(r => r.events.filter(e => !e.awarded).map(e => ({ r, e })));
  const late = evs.filter(x => x.e.late).sort((a, b) => (a.e.ym < b.e.ym ? -1 : a.e.ym > b.e.ym ? 1 : b.e.cents - a.e.cents));
  // the first list looks 1, 2, 3 or 6 months past the Data through month (review I32); three until another is picked
  const win = [1, 2, 3, 6].includes(S.win) ? S.win : 3, to = ui_ymAdd(M.asOf, win);
  const soon = evs.filter(x => x.e.ym !== null && x.e.ym > M.asOf && x.e.ym <= to).sort((a, b) => (a.e.ym < b.e.ym ? -1 : a.e.ym > b.e.ym ? 1 : b.e.cents - a.e.cents));
  const soonCents = soon.reduce((s, x) => s + x.e.cents, 0);
  const lateReqs = new Set(late.map(x => x.r)).size, lateCents = late.reduce((s, x) => s + x.e.cents, 0);
  // A SPECIAL CCaR IS ONE LINE A MONTH on the two lists (Brad, 16 Nov 2026, of a prime contract's plan events filling the
  // next three months: "group my large Prime contracts into one line item … based on the Special CCaR inputs in the setup
  // settings"). Settings' Special CCaRs, as on the Award calendar (§22): a listed number's plan events of one month are
  // added into one line, which says how many they are; its number opens every one on Find a requirement. Every other
  // plan event keeps its own line, and the tiles above count as they did.
  const spKeys = new Set((Array.isArray(ui_settings().special) ? ui_settings().special : SP.SPECIAL_CCARS_DEFAULT).map(x => SP.normKey(x)).filter(k => k !== ''));
  const roll = items => {
    const out = [], at = new Map();
    for (const x of items) {
      const k = SP.normKey(x.r.ccar);
      if (!spKeys.has(k)) { out.push(x); continue; }
      const key = k + '|' + x.e.ym;
      let g = at.get(key);
      if (!g) { at.set(key, g = { sp: true, key: k, r: x.r, n: 0, titles: new Map(), where: new Set(), e: { ym: x.e.ym, cents: 0 } }); out.push(g); }
      g.n++; g.e.cents += x.e.cents; g.titles.set(x.r.title, (g.titles.get(x.r.title) || 0) + x.e.cents); g.where.add(x.r.apLabel + ' ' + SP.fyText(x.r.fy));
    }
    // a line is named by the title that carries the most of its money (the first of them where two tie)
    for (const g of out) if (g.sp) g.title = [...g.titles].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
    return out.sort((a, b) => (a.e.ym < b.e.ym ? -1 : a.e.ym > b.e.ym ? 1 : b.e.cents - a.e.cents));
  };
  const tile = ui_tile;
  const lst = (id, head, items0, none, tot) => { const items = roll(items0);
    return '<section class="card" data-list="' + id + '"><h3>' + head + '</h3>' + (tot && items.length ? tot : '') + (items.length ? '<ul class="plist">' + items.map(x => (x.sp
    ? '<li data-sp="' + ui_e(x.key) + '"><span class="fd">' + ui_e(SP.ymWords(x.e.ym)) + '</span><span class="fp"><button type="button" class="tg" data-act="reqfind" data-q="' + ui_e(x.r.ccar) + '" data-fkey="pmo' + id + 'sp:' + ui_e(x.key) + ':' + ui_e(x.e.ym) + '">'
      + ui_e(x.title) + (x.titles.size > 1 ? ' (+' + (x.titles.size - 1) + ' more)' : '') + '</button><span class="fsub">' + ui_e(x.r.ccar) + ' · ' + ui_e([...x.where].join(', ')) + ' · <strong>' + SP.fmtInt(x.n) + (x.n === 1 ? ' plan event' : ' plan events, added together')
      + '</strong></span></span>'
    : '<li><span class="fd">' + ui_e(SP.ymWords(x.e.ym)) + '</span><span class="fp">' + ui_reqBtn(x.r, all, 'pmo' + id) + '<span class="fsub">' + ui_e(x.r.ccar) + ' · ' + ui_e(x.r.apLabel) + ' ' + SP.fyText(x.r.fy) + ' · ' + ui_e(x.e.pe) + '</span></span>')
    + '<span class="fa" data-c="' + x.e.cents + '">' + ui_e(SP.fmtMText(x.e.cents)) + '</span></li>').join('') + '</ul>' : '<p class="cardnote">' + none + '</p>') + '</section>'; };
  const rows = mine.map(r => '<tr><th scope="row" class="lab">' + ui_reqBtn(r, all, 'pmoall') + '<span class="fsub">' + ui_e(r.ccar) + '</span></th><td>' + ui_e(r.apLabel) + ' ' + SP.fyText(r.fy) + '</td>'
    + ui_m(r.planned) + ui_m(r.awarded) + ui_m(r.remaining) + '<td class="fw">' + ui_reqWhen(r) + '</td></tr>').join('');
  // the pickers come first, at the left, above the office's name (Brad, 16 Nov 2026)
  return '<div class="findbar pmobar">' + ui_pickSel('pmof', S.key, 'pmo', 'Choose your PMO', X.pmos, true) + ui_pickSel('pmof', S.fy, 'fy', 'FY', fys)
    + ui_pickSel('pmof', String(win), 'win', 'Coming up', [['1', 'Next month'], ['2', 'Next 2 months'], ['3', 'Next 3 months'], ['6', 'Next 6 months']], true)
    + '<span class="grow"></span><button type="button" data-act="view" data-v="pmos" data-fkey="pmo:bypmo">See its PMO spend plan</button></div>'
    + '<div class="ovhead"><h2 class="ovtitle">' + ui_e(X.label) + '</h2><span class="ovsub">Data through ' + ui_e(M.asOfLabel) + '</span></div>'
    + '<p class="ovshown' + (M.shown.all ? '' : ' filtered') + '">' + ui_e(M.shown.text) + '</p>' + ui_myPmoLost(X)
    + '<div class="tiles">'
    + tile('planned', 'Planned ($M)', ui_e(SP.fmtMText(planned)), SP.fmtInt(mine.length) + (mine.length === 1 ? ' requirement' : ' requirements'), planned)
    + tile('awarded', 'Awarded ($M)', ui_e(SP.fmtMText(awarded)), planned !== 0 ? ui_e(SP.fmtPct(awarded / planned)) + ' of planned' : '', awarded)
    + tile('remaining', 'Still to award ($M)', ui_e(SP.fmtMText(planned - awarded)), SP.fmtInt(mine.filter(r => r.state !== 'awarded').length) + ' not fully awarded', planned - awarded)
    + tile('late', 'Past projected date', SP.fmtInt(lateReqs), lateReqs ? ui_e(SP.fmtMText(lateCents)) + ' ($M) not yet awarded' : 'nothing is past its date', lateCents)
    + '</div><div class="pmotwo">'
    + lst('soon', win === 3 ? 'Projected to award in the next three months' : win === 1 ? 'Projected to award next month' : 'Projected to award in the next ' + win + ' months', soon,
      'Nothing is projected to award ' + (win === 1 ? 'in ' + ui_e(SP.ymWords(to)) : 'from ' + ui_e(SP.ymWords(ui_ymAdd(M.asOf, 1))) + ' to ' + ui_e(SP.ymWords(to))) + '.',
      '<p class="ltot" id="uiPmoSoonTot" data-c="' + soonCents + '">' + SP.fmtInt(soon.length) + (soon.length === 1 ? ' plan event' : ' plan events') + ', ' + ui_e(SP.fmtMText(soonCents)) + ' ($M), '
        + (win === 1 ? 'in ' + ui_e(SP.ymWords(to)) : ui_e(SP.ymWords(ui_ymAdd(M.asOf, 1))) + ' to ' + ui_e(SP.ymWords(to))) + '</p>')
    + lst('late', 'Past its projected date, not yet awarded', late, 'Nothing is past its projected date.')
    + '</div>' + ui_listHead('pmo', 'Every requirement', mine.length) + '<div class="fsheet tw"><table class="grid findt"><thead><tr class="hd"><th scope="col" class="lab">Requirement</th><th scope="col">Appropriation</th>'
    + '<th scope="col" class="n">Planned ($M)</th><th scope="col" class="n">Awarded ($M)</th><th scope="col" class="n">Still to award ($M)</th><th scope="col">Projected award</th></tr></thead><tbody>'
    + rows + '</tbody></table></div>'
    + '<p class="cardnote findnote">The months of the first list are those after the Data through month: Coming up picks how many. Past its projected date: a plan event not awarded whose month has closed. '
    // §35 a view-only copy has no Settings: the CCaRs are said to be special without sending its reader there
    + 'A Special CCaR' + (ui_vo() ? '' : ' (Settings)') + ' is one line for each month on those two lists, its plan events added together; click it to list them.</p>';
}
function ui_vCal(M) {
  const all = ui_reqs(M), F = ui.cal, P = ui_keepPicks(F, ui_reqPicks(all), ['pmo', 'ap', 'fy']);   // a pick nothing shown is kept (review B6)
  const list = all.filter(r => (F.pmo === null || r.pmoKey === F.pmo) && (F.ap === null || r.ap === F.ap) && (F.fy === null || String(r.fy) === F.fy));
  const cols = M.cols.filter(c => c.id !== 'nodate' || list.some(r => r.events.some(e => e.ym === null)));
  const head = '<div class="ovhead"><h2 class="ovtitle">Award calendar, ' + SP.fyText(M.E) + '</h2><span class="ovsub">Each requirement’s money in the month it is projected to award. Data through ' + ui_e(M.asOfLabel) + '.</span></div>'
    + '<p class="ovshown' + (M.shown.all ? '' : ' filtered') + '">' + ui_e(M.shown.text) + '</p>'
    + '<div class="findbar">' + ui_pickSel('calf', F.pmo, 'pmo', 'PMO', P.pmos) + ui_pickSel('calf', F.ap, 'ap', 'Appropriation', P.aps) + ui_pickSel('calf', F.fy, 'fy', 'FY', P.fys) + '</div>'
    + ui_lostNote(P.lost, 'requirement');
  if (!list.length) return head + '<p class="none">No requirement is counted.</p>';
  const chip = (cls, word, cents) => (cents === null || cents === 0 ? '' : '<span class="cchip ' + cls + '" title="' + word + '" data-k="' + cls + '" data-c="' + cents + '"><span class="vh">' + word + ' </span>' + ui_e(SP.fmtMText(cents)) + '</span>');
  const cell = (r, c) => {
    let aw = null, lt = null, pl = null;
    for (const e of r.events) if (e.col === c.index) { if (e.awarded) aw = (aw || 0) + e.cents; else if (e.late) lt = (lt || 0) + e.cents; else pl = (pl || 0) + e.cents; }
    return '<td class="' + (c.closed ? 'cl' : '') + '">' + chip('c-aw', 'Awarded', aw) + chip('c-late', 'Not awarded, past its date', lt) + chip('c-plan', 'Projected', pl) + '</td>';
  };
  const tot = cols.map(c => list.reduce((s, r) => s + r.events.reduce((x, e) => x + (e.col === c.index ? e.cents : 0), 0), 0));
  // THE SPECIAL CCaRs, ONE LINE EACH (Brad, 13 Nov 2026: "roll everything into one line for …", naming three CCaR numbers;
  // asked which, "Only those three"). They are Settings' Special CCaRs, the list that already makes each one item on the Not
  // Allocated lists: a number is never written into the program. Each is one line at the top, in the list's own order, with
  // every fiscal year, appropriation, title and PMO it has among the requirements listed added together.
  const spKeys = (Array.isArray(ui_settings().special) ? ui_settings().special : SP.SPECIAL_CCARS_DEFAULT).map(x => SP.normKey(x)).filter((k, i, a) => k !== '' && a.indexOf(k) === i);
  const spOf = r => spKeys.indexOf(SP.normKey(r.ccar));
  const rolled = spKeys.map(k => {
    const mine = list.filter(r => SP.normKey(r.ccar) === k);
    if (!mine.length) return null;
    const titles = [...new Set(mine.map(r => r.title))], where = [...new Set(mine.map(r => r.apLabel + ' ' + SP.fyText(r.fy)))], pmos = [...new Set(mine.map(r => r.pmo))];
    return { key: k, ccar: mine[0].ccar, title: titles[0] + (titles.length > 1 ? ' (+' + (titles.length - 1) + ' more)' : ''), where, pmos, n: mine.length,
      events: mine.flatMap(r => r.events), planned: mine.reduce((s, r) => s + r.planned, 0) };
  }).filter(Boolean);
  const rest = list.filter(r => spOf(r) < 0);
  const shown = rest.slice(0, UI_CAL_MAX);
  let body = '', lastPmo = null, zeb = 0;     // zeb: every other line under a heading is shaded, so a line is followed across the months
  if (rolled.length) {
    body += '<tr class="calg calsp"><th scope="colgroup" colspan="' + (cols.length + 2) + '"><span class="calgl">Special CCaRs, one line each <span class="calspn">('
      + (ui_vo() ? 'chosen by whoever keeps this plan' : 'the list is in Settings') + ')</span></span></th></tr>';   // §35 a copy has no Settings
    for (const x of rolled) {
      body += '<tr data-sp="' + ui_e(x.key) + '"' + (zeb++ % 2 ? ' class="alt"' : '') + '><th scope="row" class="lab"><button type="button" class="tg" data-act="reqfind" data-q="' + ui_e(x.ccar) + '" data-fkey="calsp:' + ui_e(x.key) + '">'
        + ui_e(x.ccar) + '</button><span class="fsub">' + ui_e(x.title) + ' · ' + ui_e(x.where.join(', ')) + (x.pmos.length > 1 ? ' · ' + x.pmos.length + ' PMOs' : ' · ' + ui_e(x.pmos[0])) + '</span></th>'
        + cols.map(c => cell(x, c)).join('') + '<td class="n tot" data-c="' + x.planned + '">' + ui_e(SP.fmtMText(x.planned)) + '</td></tr>';
    }
  }
  for (const r of [...shown].sort((a, b) => (a.pmo < b.pmo ? -1 : a.pmo > b.pmo ? 1 : 0))) {
    if (r.pmoKey !== lastPmo) { body += '<tr class="calg"><th scope="colgroup" colspan="' + (cols.length + 2) + '"><span class="calgl">' + ui_e(r.pmo) + '</span></th></tr>'; lastPmo = r.pmoKey; zeb = 0; }
    body += '<tr data-rk="' + all.indexOf(r) + '"' + (zeb++ % 2 ? ' class="alt"' : '') + '><th scope="row" class="lab">' + ui_reqBtn(r, all, 'cal') + '<span class="fsub">' + ui_e(r.ccar) + ' · ' + ui_e(r.apLabel) + ' ' + SP.fyText(r.fy) + '</span></th>'
      + cols.map(c => cell(r, c)).join('') + '<td class="n tot" data-c="' + r.planned + '">' + ui_e(SP.fmtMText(r.planned)) + '</td></tr>';
  }
  return head + '<p class="findcount" id="uiCalCount" role="status">' + SP.fmtInt(list.length) + (list.length === 1 ? ' requirement' : ' requirements')
    + (rolled.length ? ', ' + SP.fmtInt(list.length - rest.length) + ' of them on ' + rolled.length + (rolled.length === 1 ? ' Special CCaR line' : ' Special CCaR lines') : '')
    + (rest.length > UI_CAL_MAX ? '. The first ' + UI_CAL_MAX + ' of the others are listed, and the totals are of all of them: pick a PMO, an appropriation or an FY.' : '') + '</p>'
    + '<div class="card calcard"><div class="tw"><table class="calt"><thead><tr><th scope="col" class="lab">Requirement ($M)</th>'
    + cols.map(c => '<th scope="col" class="' + (c.closed ? 'cl' : '') + (c.index === M.asOfIndex ? ' now' : '') + '">' + ui_e(c.label) + '</th>').join('') + '<th scope="col">Total</th></tr></thead><tbody>'
    + body + '<tr class="calt-tot"><th scope="row" class="lab">Total</th>' + tot.map((v, i) => '<td class="' + (cols[i].closed ? 'cl' : '') + '" data-c="' + v + '">' + ui_e(SP.fmtM(v)) + '</td>').join('')
    + '<td class="n tot" data-c="' + tot.reduce((s, v) => s + v, 0) + '">' + ui_e(SP.fmtMText(tot.reduce((s, v) => s + v, 0))) + '</td></tr></tbody></table></div>'
    + '<p class="ovleg"><span class="cchip c-aw">Awarded</span> <span class="cchip c-plan">Projected</span> <span class="cchip c-late">Not awarded, past its date</span> Shaded months have closed (through ' + ui_e(M.cols[M.asOfIndex].label) + '). '
    + ui_e(M.cols[0].label) + ' is before the year’s October; ' + ui_e(M.cols[13].label) + ' is after its September.</p></div>';
}

// ---------------------------------------------------------------------------------------------------------------
// THE CHARTS (CONTRACT §26; Brad, 13 Nov 2026, of six mockups: "I like a b c d and f"). Five pictures of what the Award
// calendar, My PMO and the Overview already say, under the calendar's three pickers. Every figure is SP.chartsOf's (the
// requirements' own plan events) or, for the burn-up, SP.overviewOf's (the slide blocks' Obligation % and OSD goal):
// nothing is worked out here. Each mark carries its words (a title, and the figure beside it), never its colour alone.
// ---------------------------------------------------------------------------------------------------------------
const UI_CH_LATE_MAX = 12;
// a late award's bar, darker as it ages (style.css .chlbar.a0 to .a4; the engine's age is a whole month, 0 or more). Each
// class is written out whole so a reader, and npm run deadcode, can find it: built as 'a' + age, the tool read .a0 to .a2
// as matching nothing (review B), though every one is drawn
const UI_CH_AGE = ['chlbar a0', 'chlbar a1', 'chlbar a2', 'chlbar a3', 'chlbar a4'];
// §60 (Brad, 24 Nov 2026: "Let's clean up this chart"): a round scale (0, 250, 500 … $M) with a line at each step, the
// Data through words in a band of their own above the bars (they ran into the first open month's figure), the closed
// months shaded as on the Award calendar, and the picture drawn at its own size: it never grows past one unit a pixel, so
// its words stay near the page's size on a wide screen (at most 1.3 times), and it still shrinks to fit a narrow one.
function ui_niceStep(max, n) {
  const raw = max / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mag;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * mag;
}
function ui_chBars(C, M) {
  const n = C.cols.length, L = 52, R = 10, T = 44, B = 28, step = 74, W = L + R + n * step, H = 300, ph = H - T - B, bw = 46;
  const maxM = Math.max(0, ...C.cols.map(c => c.total)) / 1e8;       // cents to $M
  const sM = maxM > 0 ? ui_niceStep(maxM, 4) : 1, topM = Math.max(sM, Math.ceil(maxM / sM - 1e-9) * sM), top = topM * 1e8;
  const y = v => T + ph - Math.max(0, v) / top * ph, dec = sM < 1 ? 2 : sM % 1 ? 1 : 0;
  let g = '';
  const lastClosed = C.cols.reduce((a, c, i) => (c.closed ? i : a), -1);
  if (lastClosed >= 0) g += '<rect class="chclosed" x="' + L + '" y="' + T + '" width="' + ((lastClosed + 1) * step).toFixed(1) + '" height="' + ph + '"/>';
  // §123 the month the data runs through is lit, and its total printed larger
  const lit = C.cols.findIndex(c => c.index === M.asOfIndex);
  if (lit >= 0) g += '<rect class="chlit" x="' + (L + lit * step + 1).toFixed(1) + '" y="' + T + '" width="' + (step - 2) + '" height="' + ph + '"/>';
  for (let v = 0; v <= topM + 1e-9; v += sM) g += '<line class="gl" data-tick="' + v + '" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v * 1e8).toFixed(1) + '" y2="' + y(v * 1e8).toFixed(1) + '"/>'
    + '<text class="ax" x="' + (L - 6) + '" y="' + (y(v * 1e8) + 4).toFixed(1) + '" text-anchor="end">' + ui_e(v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec })) + '</text>';
  C.cols.forEach((c, i) => {
    const x = L + i * step + (step - bw) / 2;
    let at = T + ph;
    for (const [k, word] of [['awarded', 'Awarded'], ['late', 'Not awarded, past its date'], ['projected', 'Projected']]) {
      if (c[k] <= 0) continue;
      const hh = c[k] / top * ph; at -= hh;
      g += '<rect class="chb chb-' + k + '" data-k="' + k + '" data-col="' + c.index + '" data-c="' + c[k] + '" x="' + x.toFixed(1) + '" y="' + at.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hh.toFixed(1) + '"><title>'
        + ui_e(c.label + ': ' + word + ' ' + SP.fmtMText(c[k]) + ' ($M)') + '</title></rect>';
      // a late part is hatched over its red, so it is told from awarded by more than its colour (§26; review I26)
      if (k === 'late') g += '<rect class="chhatch" aria-hidden="true" x="' + x.toFixed(1) + '" y="' + at.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hh.toFixed(1) + '" fill="url(#uiChHatch)"/>';
    }
    if (c.total !== 0) g += '<text class="chv' + (i === lit ? ' now' : '') + '" x="' + (x + bw / 2).toFixed(1) + '" y="' + (at - 5).toFixed(1) + '" text-anchor="middle">' + ui_e(SP.fmtMText(c.total)) + '</text>';
    g += '<text class="ax' + (c.index === M.asOfIndex ? ' now' : '') + '" x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 9) + '" text-anchor="middle">' + ui_e(c.label) + '</text>';
  });
  // the closed months end at one line, as on the calendar; its words sit in the band above the bars, never among them
  if (lastClosed >= 0 && lastClosed < n - 1) { const x = L + (lastClosed + 1) * step;
    g += '<line class="chnow" x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="8" y2="' + (T + ph) + '"/><text class="chnowt" x="' + (x + 6).toFixed(1) + '" y="20">Data through ' + ui_e(M.asOfLabel) + ' ▸</text>'; }
  return '<svg class="chsvg chbars" viewBox="0 0 ' + W + ' ' + H + '" style="max-width:' + Math.round(W * 1.3) + 'px" role="img" aria-label="Awards by month, $M: awarded, not awarded and past its date, and projected, for each column of the Award calendar. The figures are in the table under the chart.">'
    + '<defs><pattern id="uiChHatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2" height="6" fill="#fff" fill-opacity="0.7"/></pattern></defs>' + g + '</svg>';
}
// one block's burn-up: the Obligation % the slide block prints, month by month, as a line against the OSD goal
function ui_chBurn(c) {
  const W = 300, H = 154, L = 32, R = 8, T = 14, B = 20, pw = W - L - R, ph = H - T - B, ms = c.months, step = pw / (ms.length - 1 || 1);
  const num = v => typeof v === 'number' && isFinite(v);
  const top = Math.max(1, ...ms.flatMap(m => [m.v, m.goal]).filter(num)), x = i => L + i * step, y = v => T + ph - Math.max(0, v) / top * ph;
  let g = '';
  for (const f of [0, 0.5, 1]) g += '<line class="gl" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(f).toFixed(1) + '" y2="' + y(f).toFixed(1) + '"/><text class="ax" x="' + (L - 4) + '" y="' + (y(f) + 3).toFixed(1) + '" text-anchor="end">' + (f * 100) + '%</text>';
  ms.forEach((m, i) => { g += '<text class="ax" x="' + x(i).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle">' + ui_e(m.label.slice(0, 1)) + '</text>'; });
  const pts = k => ms.map((m, i) => (num(m[k]) ? [x(i).toFixed(1), y(m[k]).toFixed(1)] : null));
  const goal = pts('goal').filter(Boolean), last = ms.reduce((a, m, i) => (m.kind === 'actual' && num(m.v) ? i : a), -1);
  const act = ms.map((m, i) => (i <= last && num(m.v) ? [x(i).toFixed(1), y(m.v).toFixed(1)] : null)).filter(Boolean);
  const plan = ms.map((m, i) => (i >= Math.max(0, last) && num(m.v) ? [x(i).toFixed(1), y(m.v).toFixed(1)] : null)).filter(Boolean);
  // §123 the month the data runs through is lit, its figure printed by its point, and the goal named at its end
  if (last >= 0) g = '<rect class="chlit" x="' + (x(last) - step / 2).toFixed(1) + '" y="' + (T - 12) + '" width="' + step.toFixed(1) + '" height="' + (ph + 12) + '"/>' + g;
  if (goal.length > 1) { const e = goal[goal.length - 1];
    g += '<polyline class="bgoal" points="' + goal.map(p => p.join(',')).join(' ') + '"/><text class="glab" x="' + (Number(e[0]) - 4).toFixed(1) + '" y="' + (Number(e[1]) - 5).toFixed(1) + '" text-anchor="end">Goal</text>'; }
  if (act.length > 1) g += '<polygon class="barea" points="' + act.map(p => p.join(',')).join(' ') + ' ' + act[act.length - 1][0] + ',' + (T + ph) + ' ' + act[0][0] + ',' + (T + ph) + '"/>';
  if (plan.length > 1) g += '<polyline class="bplan" points="' + plan.map(p => p.join(',')).join(' ') + '"/>';
  if (act.length > 1) g += '<polyline class="bact" points="' + act.map(p => p.join(',')).join(' ') + '"/>';
  if (act.length === 1) g += '<circle class="bdot" cx="' + act[0][0] + '" cy="' + act[0][1] + '" r="3"/>';
  if (last >= 0 && num(ms[last].v)) g += '<text class="chv now" x="' + x(last).toFixed(1) + '" y="' + (y(ms[last].v) - 7).toFixed(1) + '" text-anchor="middle">' + ui_e(SP.fmtPct(ms[last].v)) + '</text>';
  ms.forEach((m, i) => { if (num(m.v)) g += '<circle class="bhit" cx="' + x(i).toFixed(1) + '" cy="' + y(m.v).toFixed(1) + '" r="6"><title>' + ui_e(m.label + ': ' + SP.fmtPct(m.v) + (m.kind === 'plan' ? ' planned' : ' actual')
    + (num(m.goal) ? '; OSD goal ' + SP.fmtPct(m.goal) : '')) + '</title></circle>'; });
  return '<svg class="chsvg burn" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + ui_e(c.apLabel + ' ' + SP.fyText(c.fy) + ': Obligation % to date and planned, against the OSD goal') + '">' + g + '</svg>';
}
// OBLIGATED, BY MONTH AND IN ALL (review I84). The burn-up's line counts Actual Execution dated through the Data through
// month; the Summary's Obligated, and the slide block's Total, count every row CCaR marks Actual Execution, also those
// dated after that month or with no date (§4.5). Where a block has such rows the line under its chart says how much, and
// the Obligation % that counts it, so a reader comparing the two pages is told why they differ.
function ui_chOff(b, sl, M) {
  const after = b && b.execAfterAsOf || 0, nod = b && b.execNoDate || 0;
  if (!after && !nod) return '';
  const where = after && nod ? 'dated after ' + M.asOfLabel + ' or with no date' : after ? 'dated after ' + M.asOfLabel : 'with no date';
  return ' <span class="choff" data-c="' + (after + nod) + '">Plus ' + ui_e(SP.fmtMText(after + nod)) + ' ($M) of Actual Execution ' + ui_e(where)
    + ', which is not on this line' + (sl && typeof sl.oblPct === 'number' && isFinite(sl.oblPct) ? ': the slide block’s Total, which counts it, is ' + ui_e(SP.fmtPct(sl.oblPct)) : '') + '.</span>';
}
// §62 (Brad, 24 Nov 2026, of a mock-up: "Go with B and build it") WHAT MOVED SINCE THE LAST PULL: SP.movedOf over
// SP.diffPulls, the lines the pickers leave. A line is the pulls' own (appropriation, FY, PMO, title, plan event, CCaR);
// with an IPT picked, only the lines of the IPT's requirements (a dropped one is in none). Worked out once per pair of
// pulls and settings.
const UI_MOVED_MAX = 5;
// §120 THE TWO PULLS COMPARED, ONCE PER CHANGE (item 207.3: Changes read every line of both pulls again on each redraw, about
// 20 ms at 4,900 lines, while Charts kept its answer). One keeper for both views: the answer, or the error it met, kept while
// the pull compared with, the pull on screen and the settings are the same objects and words, and dropped with the model
// (ui_invalidate). Charts reads an error as nothing moved; Changes says it.
function ui_diff() {
  const st = ui_state(), start = ui_sinceStart(), src = start ? st.pulls.yearStart : (st && st.pulls && st.pulls.previous) || {}, cur = ui_pulls(), set = ui_settings(), sk = JSON.stringify(set);
  if (!ui.chD || ui.chD.prev !== src || ui.chD.cur !== cur || ui.chD.sk !== sk) {
    let D = {}, err = null;
    try { D = SP.diffPulls(ui_prevPulls(), cur, set); } catch (e) { D = {}; err = e; }
    ui.chD = { prev: src, cur, sk, D, err };
  }
  return ui.chD;
}
function ui_chDiff() { return ui_fn('diffPulls') ? ui_diff().D : {}; }
// §84 THE START OF THE YEAR: what What changed and What moved compare with. 'start' only while some appropriation has a start
// of the year (cleared, the choice goes back to the last pull by itself); every appropriation without one is left out of the
// comparison then, and the view says which.
function ui_sinceStart() { return ui.since === 'start' && ui_fn('yearStartPulls') && Object.keys(SP.yearStartPulls()).length > 0; }
function ui_prevPulls() { const st = ui_state(); return ui_sinceStart() ? SP.yearStartPulls() : (st && st.pulls && st.pulls.previous) || {}; }
function ui_sinceBar() {
  if (!ui_fn('yearStartPulls')) return '';
  const ys = SP.yearStartPulls(), have = SP.APS.filter(a => ys[a.id] && ui_pulls()[a.id]);
  if (!have.length) return '';
  const on = ui_sinceStart(), cur = ui_pulls(), shown = SP.APS.filter(a => cur[a.id]);
  const held = shown.filter(a => ui_fn('holdOf') && SP.holdOf(a.id));
  const last = !held.length ? 'Since the last pull' : held.length === shown.length ? 'Since the held pull' : 'Since the last or held pull';
  const b = (w, label, p) => '<button type="button" data-act="since" data-w="' + w + '" data-fkey="since:' + w + '" aria-pressed="' + (p ? 'true' : 'false') + '">' + label + '</button>';
  const without = shown.filter(a => !ys[a.id]);
  return '<div class="sincebar"><div class="seg" role="group" aria-label="Compare with">' + b('last', last, !on) + b('start', 'Since the start of the year', on) + '</div>'
    + (on && without.length ? '<p class="cardnote" id="uiSinceNone">No start of the year is set for ' + ui_e(ui_andW(without.map(a => a.label))) + ', so ' + (without.length === 1 ? 'it is' : 'they are') + ' not compared here.</p>' : '')
    + '</div>';
}
// a list in words ("O&M, Full Fund and OPN"): the screens' one copy (the store keeps its own, st_list, for its messages)
function ui_andW(a) { return a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
// §77 THE HELD PULLS: per appropriation, which earlier pull What changed and What moved compare with, and the buttons to hold
// one or release it (Brad, 4 Dec 2026: "I want it to pick up a specific prior pull"). '' in a view-only copy (it keeps no
// earlier pull) or before any pull.
function ui_holdBar(compact) {
  const st = ui_state(), cur = ui_pulls(), prev = (st && st.pulls && st.pulls.previous) || {};
  // a view-only copy holds and sets nothing, but carries the start of the year: it may still compare with it (§84)
  if (ui_vo() || !ui_fn('holdPull')) return ui_vo() ? ui_sinceBar() : '';
  const aps = SP.APS.filter(a => cur[a.id]);
  if (!aps.length) return '';
  const b = (act, ap, w, label) => '<button type="button" data-act="' + act + '" data-ap="' + ap + '"' + (w ? ' data-w="' + w + '"' : '') + ' data-fkey="' + act + ':' + ap + (w ? ':' + w : '') + '">' + label + '</button>';
  // §84 with Since the start of the year chosen, an appropriation that has one is compared with it, and its hold row says only
  // which pull is held or last (review, 9 Dec 2026: it said "comparing with" a pull the screen was not comparing with)
  const ys0 = ui_sinceStart() ? SP.yearStartPulls() : {};
  const rows = aps.map(a => {
    const h = SP.holdOf(a.id), p = prev[a.id], cmp = !ys0[a.id];
    const lead = '<span class="hlab">' + ui_e(a.label) + '</span>';
    if (h) return '<li class="held" data-hold="' + a.id + '">' + lead + '<span class="hwhat"><strong>Held:</strong> ' + (cmp ? 'comparing with ' : '') + 'the pull of ' + ui_e(ui_when(p && p.importedAt) || 'an earlier date')
      + (compact ? '' : ', held ' + ui_e(ui_when(h.setAt))) + '</span>' + b('release', a.id, '', 'Release') + '</li>';
    return '<li data-hold="' + a.id + '">' + lead + '<span class="hwhat">' + (p ? (cmp ? 'Comparing with the last pull, of ' : 'The last pull, of ') + ui_e(ui_when(p.importedAt)) : 'No earlier pull yet') + '</span>'
      + (p ? b('hold', a.id, 'previous', 'Hold that pull') : '') + b('hold', a.id, 'current', 'Hold the pull loaded now') + '</li>';
  }).join('');
  // §84 the start of the year, per appropriation: set from the pull loaded now or the earlier pull, set again in place of the one
  // set (asking first, as §84 says setting one replaces the one before: review, 9 Dec 2026, the buttons went once one was set),
  // or cleared (asking first)
  const ys = aps.map(a => {
    const y = ui_fn('yearStartOf') ? SP.yearStartOf(a.id) : null, p = prev[a.id];
    const lead = '<span class="hlab">' + ui_e(a.label) + '</span>';
    const set = b('ystart', a.id, 'current', 'Use the pull loaded now') + (p ? b('ystart', a.id, 'previous', 'Use the earlier pull') : '');
    if (y) return '<li class="held" data-ys="' + a.id + '">' + lead + '<span class="hwhat"><strong>Start of the year:</strong> the pull of ' + ui_e(ui_when(y.importedAt) || 'an earlier date')
      + (compact ? '' : ', set ' + ui_e(ui_when(y.setAt))) + '</span>' + set + b('yclear', a.id, '', 'Clear start of year') + '</li>';
    return '<li data-ys="' + a.id + '">' + lead + '<span class="hwhat">No start of the year set</span>' + set + '</li>';
  }).join('');
  return '<div class="holdbar' + (compact ? ' compact' : '') + '" id="uiHold' + (compact ? 'C' : '') + '"><p class="cardnote">Uploading several times a day? Hold a pull and every import after it is compared with that pull, until you release it. Kept in this file.</p><ul>' + rows + '</ul></div>'
    // its own bar, beside the hold bar and not inside it: §77's bar lists only its holds (hold.test reads #uiHold's rows)
    + '<div class="holdbar' + (compact ? ' compact' : '') + '" id="uiYsBar' + (compact ? 'C' : '') + '"><p class="cardnote">The start of the year is the pull Plan vs Actual (Tools) measures against, and What changed and What moved when set to Since the start of the year. It stays until you set another or clear it, whatever you import or hold.</p><ul id="uiYearStart' + (compact ? 'C' : '') + '">' + ys + '</ul></div>' + ui_sinceBar();
}
// a pull line's requirement key, as SP.requirementsOf writes it: its block (appropriation|FY), then PMO, title and CCaR
const ui_lineReq = l => l.parts[0] + '|' + l.parts[1] + '|' + l.parts[2] + '\u0000' + l.parts[3] + '\u0000' + l.parts[5];
function ui_chMoved(M, F, list, all) {
  const m = c => ui_e(SP.fmtMText(c)), D = ui_chDiff(), keys = new Set(list.map(r => r.key));
  const heldAps = SP.APS.filter(a => ui_fn('holdOf') && SP.holdOf(a.id) && D[a.id]), allHeld = heldAps.length && Object.keys(D).every(k => heldAps.some(a => a.id === k));
  const ys = ui_sinceStart();
  const head = '<section class="card chcard" data-ch="moved"><h3>What moved since the ' + (ys ? 'start of the year' : (allHeld ? 'held' : 'last') + ' pull') + ' ($M)</h3>';
  // §35 a view-only copy imports nothing: a copy published after the next import shows it
  if (!ui_fn('movedOf') || !Object.keys(D).length) return head + '<p class="cardnote" id="uiMvNone">Only one pull so far. ' + (ui_vo() ? 'A copy published after the next import of an appropriation shows what moved in it.'
    : 'After the next import of an appropriation, this shows what moved in it.') + '</p>' + ui_holdBar(true) + '</section>';
  const keep = l => (F.ap === null || l.ap === F.ap) && (F.fy === null || String(l.fy) === F.fy) && (F.pmo === null || l.parts[2] === F.pmo)
    && (F.ipt === null || keys.has(ui_lineReq(l)));
  const X = SP.movedOf(D, keep, UI_MOVED_MAX);
  const day = t => SP.dayWords(t) || 'an earlier date';
  // two pulls of one day are told apart by their time (§77: several uploads a day read "imported 4 Dec 2026, against 4 Dec 2026")
  const pair = X.aps.length === 1 ? ui_pullPair(X.aps[0].importedAt[0], X.aps[0].importedAt[1]) : null;
  const sameDay = pair && ui_day(X.aps[0].importedAt[0]) === ui_day(X.aps[0].importedAt[1]);
  const when = X.aps.length === 1 ? ' (' + ui_e(X.aps[0].label) + ': imported ' + (sameDay ? ui_e(pair[1]) : day(X.aps[0].importedAt[1])) + ', against ' + (sameDay ? ui_e(pair[0]) : day(X.aps[0].importedAt[0])) + ')'
    : ' (' + X.aps.map(a => ui_e(a.label)).join(', ') + ')';
  const tile = (id, w, v, cls, sign) => '<div class="chmv' + (cls ? ' ' + cls : '') + '" id="' + id + '" data-c="' + v + '"><span>' + w + '</span><b>' + (sign && v > 0 ? '+' : '') + m(v) + '</b></div>';
  const against = ys ? 'the start of the year' : !heldAps.length ? 'the one it replaced' : allHeld ? 'the held pull' : 'the one it replaced (the held pull for ' + heldAps.map(a => ui_e(a.label)).join(', ') + ')';
  const h = head + ui_holdBar(true) + '<p class="cardnote">This pull against ' + against + when + ', for the requirements shown. Money “moved later” when its plan events’ dates moved to later months; a line that moved both ways counts by where its money ended up.</p>'
    + '<div class="chmvs">' + tile('uiMvLater', 'Moved later', X.later, X.later > 0 ? 'bad' : '') + tile('uiMvEarlier', 'Moved earlier', X.earlier) + tile('uiMvNew', 'New plan events', X.added)
    + tile('uiMvGone', 'Dropped', X.dropped) + tile('uiMvPlace', 'Amounts changed in place', X.inPlace, '', true) + '</div>';
  if (!X.byPmo.length) return h + '<p class="cardnote" id="uiMvNoMove">No plan event moved between months.</p></section>';
  // by PMO: earlier to the left of the line, later to the right, on one scale
  const W = 640, L = 210, mid = L + 90, rowH = 30, Hh = 28 + X.byPmo.length * rowH, mx = Math.max(1, ...X.byPmo.map(p => Math.max(p.later, p.earlier))), sc = v => v / mx * (W - mid - 70);
  let g = '<text x="' + mid + '" y="14" text-anchor="middle" class="ax">earlier ◂ ▸ later</text><line class="chnow" x1="' + mid + '" x2="' + mid + '" y1="20" y2="' + (Hh - 4) + '"/>';
  X.byPmo.forEach((p, i) => {
    const y = 24 + i * rowH, we = Math.min(mid - L, sc(p.earlier));
    g += '<text x="' + (L - 6) + '" y="' + (y + 15) + '" text-anchor="end">' + ui_e(p.label) + '</text>';
    if (p.earlier > 0) g += '<rect class="mv-e" data-c="' + p.earlier + '" x="' + (mid - we).toFixed(1) + '" y="' + (y + 3) + '" width="' + we.toFixed(1) + '" height="16"><title>' + ui_e(p.label + ': moved earlier ' + SP.fmtMText(p.earlier) + ' ($M)') + '</title></rect>';
    if (p.later > 0) g += '<rect class="mv-l" data-c="' + p.later + '" x="' + mid + '" y="' + (y + 3) + '" width="' + sc(p.later).toFixed(1) + '" height="16"><title>' + ui_e(p.label + ': moved later ' + SP.fmtMText(p.later) + ' ($M)') + '</title></rect>'
      + '<text class="chv" x="' + (mid + sc(p.later) + 5).toFixed(1) + '" y="' + (y + 15) + '">' + m(p.later) + '</text>';
  });
  const svg = '<svg class="chsvg chmvsvg" viewBox="0 0 ' + W + ' ' + Hh + '" style="max-width:' + W + 'px" role="img" aria-label="Money that moved between months since the last pull, by PMO: earlier to the left, later to the right.">' + g + '</svg>';
  // the months a line's money left or reached, most money first: two at most, then how many more
  const mons = L => ui_e(L.slice(0, 2).map(x => SP.ymWords(x.ym)).join(', ') + (L.length > 2 ? ' +' + (L.length - 2) + ' more' : ''));
  const rows = X.top.map(t => {
    const i = all.findIndex(x => x.key === ui_lineReq(t.line));
    return '<tr><th scope="row" class="lab">' + (i < 0 ? ui_e(t.line.title) : '<button type="button" class="tg" data-act="reqopen" data-i="' + i + '" data-fkey="chmv:' + i + '">' + ui_e(t.line.title) + '</button>')
      + '<span class="fsub">' + ui_e(t.line.pmo) + ' · ' + ui_e(SP.apLabel(t.line.ap)) + ' ' + SP.fyText(t.line.fy) + '</span></th>'
      + '<td class="lab">' + ui_e(t.line.pe) + '</td><td class="lab">' + mons(t.was) + '</td><td class="lab">' + mons(t.now) + '</td><td class="n" data-c="' + t.cents + '">' + m(t.cents) + '</td></tr>';
  }).join('');
  const tbl = X.top.length ? '<div class="tw"><table class="cht chmvt" id="uiChMoved"><caption>Biggest moves later ($M)</caption><thead><tr><th scope="col" class="lab">Requirement</th><th scope="col" class="lab">Plan event</th>'
    + '<th scope="col" class="lab">Was</th><th scope="col" class="lab">Now</th><th scope="col" class="n">$M</th></tr></thead><tbody>' + rows + '</tbody>'
    // §35 a view-only copy has no What changed: the rest is counted, not sent there
    + (X.restN ? '<tfoot><tr><th scope="row" class="lab" colspan="4">And ' + SP.fmtInt(X.restN) + ' more' + (ui_vo() ? '' : ': What changed lists every one') + '</th><td class="n" data-c="' + X.restC + '">' + m(X.restC) + '</td></tr></tfoot>' : '') + '</table></div>'
    : '<p class="cardnote">Nothing moved later.</p>';
  return h + '<div class="chside"><div class="chpic" style="max-width:' + W + 'px">' + svg + '<p class="chkey"><span class="chk"><i class="mv-e"></i>Moved earlier</span><span class="chk"><i class="mv-l"></i>Moved later</span></p></div>'
    + '<div class="chfigs">' + tbl + '</div></div></section>';
}
// §62 WILL IT REACH THE OSD GOAL BY SEPTEMBER: SP.goalLandingOf, the blocks the burn-up draws (it follows the Appropriation
// and FY pickers, not the PMO picker). Brad chose B: the quarter-by-quarter table shows only with an FY picked; with FY on
// All one line names the years that fall short.
function ui_chGoal(M, O, F) {
  const m = c => ui_e(SP.fmtMText(c)), pct = v => ui_e(SP.fmtPct(v));
  const G = ui_fn('goalLandingOf') ? SP.goalLandingOf(O).filter(x => F.ap === null || x.ap === F.ap) : [];
  let h = '<section class="card chcard" data-ch="goal"><h3>Will it reach the OSD goal by September? ($M)</h3><p class="cardnote">Where each appropriation and year lands at the end of September if every plan event awards on its date, as its slide block counts it, against September’s OSD goal. '
    + 'Short means the plan, carried out as written, does not reach the goal. A block’s figure, so it follows the Appropriation and FY pickers and not the PMO picker.</p>';
  if (!G.length) return h + '<p class="cardnote">No block for what is picked.</p></section>';
  const W = 1000, L = 170, bw = 560, rowH = 32, Hh = 10 + G.length * rowH + 28, x = v => L + Math.max(0, Math.min(1.05, v)) / 1.05 * bw;
  let g = '';
  G.forEach((b, i) => {
    const y = 8 + i * rowH, nm = b.apLabel + ' ' + SP.fyText(b.fy);
    g += '<g class="glrow" data-bk="' + ui_e(b.key) + '"><text x="' + (L - 8) + '" y="' + (y + 15) + '" text-anchor="end">' + ui_e(nm) + '</text>'
      + '<rect class="gl-bg" x="' + L + '" y="' + (y + 3) + '" width="' + bw + '" height="16"/>'
      + (b.land > b.now ? '<rect class="chb-projected" x="' + x(b.now).toFixed(1) + '" y="' + (y + 3) + '" width="' + (x(b.land) - x(b.now)).toFixed(1) + '" height="16"><title>' + ui_e(nm + ': planned by 30 Sep ' + SP.fmtPct(b.land)) + '</title></rect>' : '')
      + (b.now > 0 ? '<rect class="chb-awarded" x="' + L + '" y="' + (y + 3) + '" width="' + (x(b.now) - L).toFixed(1) + '" height="16"><title>' + ui_e(nm + ': obligated so far ' + SP.fmtPct(b.now)) + '</title></rect>' : '')
      + (b.goal !== null ? '<line class="glmark" x1="' + x(b.goal).toFixed(1) + '" x2="' + x(b.goal).toFixed(1) + '" y1="' + y + '" y2="' + (y + 22) + '"><title>' + ui_e(nm + ': OSD goal for September ' + SP.fmtPct(b.goal)) + '</title></line>' : '')
      + '<text class="glsay' + (b.short > 0 ? ' short' : b.short === 0 ? ' ok' : '') + '" x="' + (L + bw + 14) + '" y="' + (y + 15) + '" data-short="' + (b.short === null ? '' : b.short) + '">'
      + (b.goal === null ? 'lands at ' + pct(b.land) + ': no OSD goal for September' : b.short > 0 ? 'lands at ' + pct(b.land) + ' against ' + pct(b.goal) + ': short ' + m(b.short) : 'lands at ' + pct(b.land) + ': reaches the goal (' + pct(b.goal) + ')') + '</text></g>';
  });
  const ky = Hh - 8;
  g += '<rect class="chb-awarded" x="' + L + '" y="' + (ky - 10) + '" width="12" height="12"/><text x="' + (L + 16) + '" y="' + ky + '">Obligated so far</text>'
    + '<rect class="chb-projected" x="' + (L + 130) + '" y="' + (ky - 10) + '" width="12" height="12"/><text x="' + (L + 146) + '" y="' + ky + '">Planned by 30 Sep</text>'
    + '<line class="glmark" x1="' + (L + 272) + '" x2="' + (L + 272) + '" y1="' + (ky - 12) + '" y2="' + (ky + 3) + '"/><text x="' + (L + 280) + '" y="' + ky + '">OSD goal for September</text>';
  h += '<svg class="chsvg chgoalsvg" viewBox="0 0 ' + W + ' ' + Hh + '" style="max-width:' + Math.round(W * 1.3) + 'px" role="img" aria-label="Obligated so far and planned by 30 September, as a share of each block’s basis, against September’s OSD goal. Each block’s figures are written beside its bar.">' + g + '</svg>';
  const short = G.filter(b => b.short > 0);
  if (F.fy === null) {
    h += '<p class="glline" id="uiChGoalLine">' + (short.length ? 'Pick an FY above to see, quarter by quarter, what has to award to stay on the goal. Short: '
      + short.map(b => '<strong>' + ui_e(b.apLabel) + ' ' + SP.fyText(b.fy) + '</strong> (' + m(b.short) + ')').join(', ') + '.' : 'Every appropriation and year shown reaches its September goal on the plan as written.') + '</p>';
  } else if (short.length) {
    h += short.map(b => '<div class="tw"><table class="cht chgoalt" data-bk="' + ui_e(b.key) + '"><caption>' + ui_e(b.apLabel) + ' ' + SP.fyText(b.fy) + ': what has to award to stay on the goal ($M)</caption><thead><tr><th scope="col" class="lab"><span class="vh">Figure</span></th>'
      + b.quarters.map(q => '<th scope="col" class="n">By ' + ui_e(q.label) + '</th>').join('') + '</tr></thead><tbody>'
      + [['OSD goal', 'goal'], ['Planned to have awarded', 'plan'], ['Short of the goal', 'short']].map(([w, k]) => '<tr' + (k === 'short' ? ' class="glshort"' : '') + '><th scope="row" class="lab">' + w + '</th>'
        + b.quarters.map(q => '<td class="n" data-k="' + k + '" data-c="' + q[k] + '">' + (k === 'short' && q.short === 0 ? '-' : m(q[k])) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>').join('');
  } else h += '<p class="glline" id="uiChGoalLine">Every appropriation shown for ' + ui_e(SP.fyText(F.fy)) + ' reaches its September goal on the plan as written.</p>';
  return h + '</section>';
}
function ui_vCharts(M) {
  const all = ui_reqs(M), F = ui.ch, P = ui_keepPicks(F, ui_reqPicks(all), ['pmo', 'ap', 'fy']);   // a pick nothing shown is kept (review B6)
  // §62 IPT (Brad, 24 Nov 2026): with a PMO picked, its Sub-PMOs as on PMO Spend Plan (§58); a choice that PMO does not have
  // is taken off. Picked, the requirements are the IPT's own model's (its rows alone), and each still opens the requirement
  // it is (found by its key among every requirement's).
  const ipts = F.pmo === null ? [] : ui_iptList(F.pmo);
  if (F.ipt !== null && !ipts.some(x => x.key === F.ipt)) F.ipt = null;
  const iptOn = SP.IPT_PICK !== false && (ipts.length > 1 || (ipts.length === 1 && ipts[0].key !== UI_NO_IPT));
  if (!iptOn) F.ipt = null;
  let src = all;
  if (F.ipt !== null) { const Mi = ui_iptModel(F.ipt); if (!ui.chIpt || ui.chIpt.M !== Mi) ui.chIpt = { M: Mi, reqs: SP.requirementsOf(Mi) }; src = ui.chIpt.reqs; }
  const list = src.filter(r => (F.pmo === null || r.pmoKey === F.pmo) && (F.ap === null || r.ap === F.ap) && (F.fy === null || String(r.fy) === F.fy));
  const allAt = r => all.findIndex(x => x.key === r.key);
  const reqBtn = (r, key) => { const i = allAt(r); return i < 0 ? '<span class="tg">' + ui_e(r.title) + '</span>' : '<button type="button" class="tg" data-act="reqopen" data-i="' + i + '" data-fkey="' + key + ':' + i + '">' + ui_e(r.title) + '</button>'; };
  const iptLabel = F.ipt === null ? '' : (ipts.find(x => x.key === F.ipt) || { label: '' }).label;
  const head = '<div class="ovhead"><h2 class="ovtitle">Charts</h2><span class="ovsub">The Award calendar, My PMO and the Overview, drawn. Data through ' + ui_e(M.asOfLabel) + '.</span></div>'
    + '<p class="ovshown' + (M.shown.all ? '' : ' filtered') + '">' + ui_e(M.shown.text) + '</p>'
    + '<div class="findbar">' + ui_pickSel('chf', F.pmo, 'pmo', 'PMO', P.pmos) + (iptOn ? ui_pickSel('chf', F.ipt, 'ipt', 'IPT', ipts.map(x => [x.key, x.label])) : '') + ui_pickSel('chf', F.ap, 'ap', 'Appropriation', P.aps) + ui_pickSel('chf', F.fy, 'fy', 'FY', P.fys) + '</div>'
    + ui_lostNote(P.lost, 'requirement');
  if (!list.length) return head + '<p class="none">No requirement is counted.</p>';
  const C = SP.chartsOf(M, list), m = c => ui_e(SP.fmtMText(c)), num = v => typeof v === 'number' && isFinite(v);
  const count = '<p class="findcount" id="uiChCount" role="status">' + SP.fmtInt(C.n) + (C.n === 1 ? ' requirement' : ' requirements')
    + (F.ipt !== null ? '. <span id="uiChIpt">IPT ' + ui_e(iptLabel) + ': only the rows whose Sub-PMO is ' + (F.ipt === UI_NO_IPT ? 'blank' : ui_e(iptLabel)) + '.</span>' : '') + '</p>';
  // B awards by month
  const key = (cls, w) => '<span class="chk"><i class="' + cls + '"></i>' + w + '</span>';
  const cardB = '<section class="card chcard" data-ch="months"><h3>Awards by month ($M)</h3><p class="cardnote">How much is landing each month. '
    + (C.next3.from ? '<strong id="uiChNext" data-c="' + C.next3.cents + '">' + ui_e(SP.ymWords(C.next3.from)) + ' to ' + ui_e(SP.ymWords(C.next3.to)) + ': ' + m(C.next3.cents) + ' ($M) projected to award</strong> in ' + SP.fmtInt(C.next3.n)
      + (C.next3.n === 1 ? ' plan event.' : ' plan events.') : '') + '</p>'
    // §61 (Brad, 24 Nov 2026: "Put the table beside the chart on wide screens"): the chart and its key on the left, the
    // figures on the right where both fit; on a narrower screen the figures wrap beneath, as before
    + (svg => '<div class="chside"><div class="chpic" style="max-width:' + (svg.match(/max-width:(\d+)px/) || [0, 2000])[1] + 'px">' + svg)(ui_chBars(C, M))
    + '<p class="chkey">' + key('chb-awarded', 'Awarded') + key('chb-late', 'Not awarded, past its date') + key('chb-projected', 'Projected') + '</p></div>'
    // THE SAME FIGURES AS A TABLE (review I26): a month's awarded, late and projected parts were in the bars' hover text only,
    // which no keyboard, finger or screen reader reaches, and the calendar's Total row prints only each month's total
    + '<div class="tw chfigs"><table class="cht chmonths" id="uiChMonths"><caption>Awards by month, the figures ($M)</caption><thead><tr><th scope="col" class="lab">Month</th><th scope="col" class="n">Awarded</th>'
    + '<th scope="col" class="n">Not awarded, past its date</th><th scope="col" class="n">Projected</th><th scope="col" class="n">Total</th></tr></thead><tbody>'
    + C.cols.map(c => '<tr data-col="' + c.index + '"' + (c.closed ? ' class="cl"' : '') + '><th scope="row" class="lab">' + ui_e(c.label) + '</th>'
      + ['awarded', 'late', 'projected', 'total'].map(k => '<td class="n' + (k === 'late' && c.late ? ' chlate' : '') + '" data-k="' + k + '" data-c="' + c[k] + '">' + (c[k] !== 0 ? m(c[k]) : '-') + '</td>').join('') + '</tr>').join('')
    + '</tbody><tfoot><tr class="chmtot"><th scope="row" class="lab">Total</th>' + ['awarded', 'late', 'projected', 'total'].map(k => '<td class="n" data-k="' + k + '" data-c="' + C.sum[k] + '">' + m(C.sum[k]) + '</td>').join('')
    + '</tr></tfoot></table></div></div></section>';
  // C the PMO scoreboard
  const cardC = '<section class="card chcard" data-ch="pmos"><h3>PMO scoreboard</h3><p class="cardnote">Awarded as a share of the CCaR plan, against the OSD goal for ' + ui_e(M.asOfLabel)
    + ' (each requirement’s own appropriation and year, weighted by its plan). A requirement in a year with no OSD goal counts in Plan but not in the share. Click an office to open My PMO.</p><table class="cht chpmo"><thead><tr><th scope="col" class="lab">PMO</th><th scope="col">Awarded of plan</th>'
    + '<th scope="col">Status</th><th scope="col" class="n">Plan ($M)</th></tr></thead><tbody>' + C.pmos.map(p => '<tr data-k="' + ui_e(p.key) + '"><th scope="row" class="lab"><button type="button" class="tg" data-act="pmogo" data-k="' + ui_e(p.key)
      + '" data-fkey="chpmo:' + ui_e(p.key) + '">' + ui_e(p.label) + '</button><span class="fsub">' + SP.fmtInt(p.n) + (p.n === 1 ? ' requirement' : ' requirements') + '</span></th><td class="chbarc">'
      + (num(p.pct) ? '<span class="chtrack" title="Awarded ' + ui_e(SP.fmtPct(p.pct)) + ' of the plan; OSD goal ' + ui_e(SP.fmtPct(p.goal)) + '"><span class="chfill" style="width:' + (Math.min(1, Math.max(0, p.pct)) * 100).toFixed(1) + '%"></span>'
        + '<span class="chgoal" style="left:' + (Math.min(1, Math.max(0, p.goal)) * 100).toFixed(1) + '%"></span></span><span class="chpct" data-p="' + p.pct + '">' + ui_e(SP.fmtPct(p.pct)) + '</span><span class="chgl">goal ' + ui_e(SP.fmtPct(p.goal)) + '</span>'
        : '<span class="chgl">no OSD goal for its years</span>') + '</td><td>' + (p.status ? '<span class="stc st st-' + p.status + '" data-st="' + p.status + '">' + ui_e(SP.statusWord(p.status)) + '</span>' : '') + '</td>'
      + '<td class="n" data-c="' + p.planned + '">' + m(p.planned) + '</td></tr>').join('') + '</tbody></table></section>';
  // D late awards, most money first
  const lateTop = C.late.slice(0, UI_CH_LATE_MAX), lmax = Math.max(1, ...lateTop.map(l => l.cents)), rest = C.late.slice(UI_CH_LATE_MAX);
  const cardD = '<section class="card chcard" data-ch="late"><h3>Late awards, most money first</h3><p class="cardnote">Not awarded, and past its projected date. '
    + (C.late.length ? '<strong id="uiChLate" data-c="' + C.lateCents + '">' + m(C.lateCents) + ' ($M) on ' + SP.fmtInt(C.late.length) + (C.late.length === 1 ? ' requirement' : ' requirements') + '.</strong> Darker is older.' : '') + '</p>'
    + (C.late.length ? '<table class="cht chlate"><thead><tr><th scope="col" class="lab">Requirement</th><th scope="col">Not awarded ($M)</th><th scope="col">Was due</th></tr></thead><tbody>'
      + lateTop.map(l => '<tr data-rk="' + allAt(l.req) + '"><th scope="row" class="lab">' + reqBtn(l.req, 'chlate') + '<span class="fsub">' + ui_e(l.req.ccar) + ' · ' + ui_e(l.req.pmo) + ' · ' + ui_e(l.req.apLabel) + ' ' + SP.fyText(l.req.fy) + '</span></th>'
        + '<td class="chbarc"><span class="' + (UI_CH_AGE[Math.min(4, l.age)] || 'chlbar') + '" style="width:' + (l.cents / lmax * 70).toFixed(1) + '%"></span><span class="chpct" data-c="' + l.cents + '">' + m(l.cents) + '</span></td>'
        + '<td class="chdue" data-age="' + l.age + '">' + ui_e(SP.ymWords(l.ym)) + '<span class="fsub">' + (l.age === 0 ? 'the month just closed' : l.age === 1 ? '1 month ago' : l.age + ' months ago') + '</span></td></tr>').join('')
      + '</tbody></table>' + (rest.length ? '<p class="cardnote" id="uiChLateMore">And ' + SP.fmtInt(rest.length) + ' more, ' + m(rest.reduce((s, l) => s + l.cents, 0)) + ' ($M): My PMO lists every one.</p>' : '')
      : '<p class="cardnote">Nothing is past its projected date.</p>') + '</section>';
  // F the heat map
  const H = C.heat, cardF = '<section class="card chcard" data-ch="heat"><h3>Workload by office and month ($M)</h3><p class="cardnote">Where the awards land: awarded, late and projected together, each office across the calendar’s months. Darker is more.</p>'
    + '<div class="tw"><table class="cht chheat"><thead><tr><th scope="col" class="lab">PMO</th>' + C.cols.map(c => '<th scope="col" class="' + (c.closed ? 'cl' : '') + (c.index === M.asOfIndex ? ' now' : '') + '">' + ui_e(c.label) + '</th>').join('')
    + '<th scope="col">Total</th></tr></thead><tbody>' + H.rows.map(r => '<tr data-k="' + ui_e(r.key) + '"><th scope="row" class="lab">' + ui_e(r.label) + '</th>' + r.cells.map((v, i) => { const a = v > 0 && H.max > 0 ? 0.12 + 0.88 * v / H.max : 0;
      return '<td class="' + (C.cols[i].closed ? 'cl' : '') + (a > 0.55 ? ' hot' : '') + '" data-c="' + v + '"' + (v > 0 ? ' style="background:rgba(5,87,149,' + a.toFixed(3) + ')"' : '') + '>' + (v !== 0 ? m(v) : '') + '</td>'; }).join('')
      + '<td class="n tot" data-c="' + r.total + '">' + m(r.total) + '</td></tr>').join('') + '</tbody></table></div></section>';
  // A the burn-up: the Overview's own blocks, so it follows the Appropriation and FY pickers and never the PMO picker
  const O = SP.overviewOf(M, F.fy === null ? null : Number(F.fy)), burn = O.charts.filter(c => { const b = O.rows.find(r => r.key === c.key); return F.ap === null || (b && b.ap === F.ap); });
  const cardA = '<section class="card chcard" data-ch="burn"><h3>Obligation burn-up</h3><p class="cardnote">Each block’s Obligation % month by month, as its slide block’s months print it: actual through ' + ui_e(M.asOfLabel)
    + ', the plan after, against the OSD goal. It is a block’s figure, so it follows the Appropriation and FY pickers and not the PMO picker.</p>'
    + (burn.length ? '<div class="chburns">' + burn.map(c => { const b = O.rows.find(r => r.key === c.key), sl = SP.slideOf(b);
      const lastI = c.months.reduce((a, x, i) => (x.kind === 'actual' && num(x.v) ? i : a), -1), lm = lastI >= 0 ? c.months[lastI] : null;
      const gap = lm && num(lm.goal) ? lm.v - lm.goal : null, end = [...c.months].reverse().find(x => num(x.v));
      return '<figure class="ovc chburn" data-bk="' + ui_e(c.key) + '"><figcaption><button type="button" class="ovopen" data-act="view" data-v="' + ui_e(b.ap) + '" data-fkey="chb:' + ui_e(c.key) + '">' + ui_e(c.apLabel) + ' ' + SP.fyText(c.fy) + '</button>'
        + (sl && sl.status ? '<span class="stc st st-' + sl.status + '">' + ui_e(SP.statusWord(sl.status)) + '</span>' : '') + '</figcaption>' + ui_chBurn(c)
        + '<p class="ovlab">' + (gap === null ? 'No OSD goal for ' + ui_e(M.asOfLabel) + '.' : '<span class="chgap' + (gap < 0 ? ' behind' : '') + '" data-gap="' + gap + '">' + ui_e(lm.label) + ': ' + ui_e(SP.fmtPct(lm.v)) + ', '
          + ui_e((Math.abs(gap) * 100).toFixed(1)) + ' points ' + (gap < 0 ? 'behind' : 'ahead of') + ' the goal.</span>')
        + (end && end.kind === 'plan' ? ' The plan reaches ' + ui_e(SP.fmtPct(end.v)) + ' by ' + ui_e(end.label) + '.' : '') + ui_chOff(b, sl, M) + '</p></figure>'; }).join('') + '</div>'
      + '<p class="chkey">' + key('bk-act', 'Actual through ' + ui_e(M.asOfLabel)) + key('bk-plan', 'Plan for the rest of the year') + key('bk-goal', 'OSD goal') + '</p>'
      : '<p class="cardnote">No block for what is picked.</p>') + '</section>';
  // §62 what moved since the last pull, and will it reach the goal by September
  const cardH = ui_chMoved(M, F, list, all), cardG = ui_chGoal(M, O, F);
  return head + count + cardB + cardH + cardG + '<div class="chtwo">' + cardC + cardD + '</div>' + cardF + cardA;
}

// THE CHARTS, LINED UP (Brad, 12 Nov 2026: "line them up by appropriation and year order. Right now it's hard to find
// exactly what you really want to see"). One row for each appropriation, in the order every list prints them, and one
// column for each fiscal year shown, earliest first, so a block is always found at its appropriation's row under its
// year; a year an appropriation has no block for is an empty place, never closed up. With one year picked the
// appropriations run down a single column.
function ui_ovGrid(O) {
  const fys = [...new Set(O.charts.map(c => c.fy))].sort((a, b) => a - b);
  const head = fys.length > 1 ? fys.map((f, i) => '<div class="ovfyh" style="grid-column:' + (i + 1) + '">' + SP.fyText(f) + '</div>').join('') : '';
  const rows = SP.APS.map(a => {
    const mine = O.charts.filter(c => O.rows.find(r => r.key === c.key).ap === a.id).sort((x, y) => x.fy - y.fy);
    if (!mine.length) return '';
    return '<h4 class="ovaph" data-ap="' + ui_e(a.id) + '">' + ui_e(a.label) + '</h4>' + mine.map(c => {
      const b = O.rows.find(r => r.key === c.key), sl = SP.slideOf(b);
      return '<figure class="ovc" data-bk="' + ui_e(c.key) + '" style="grid-column:' + (fys.indexOf(c.fy) + 1) + '"><figcaption><button type="button" class="ovopen" data-act="view" data-v="'
        + ui_e(b.ap) + '" data-fkey="ov:' + ui_e(c.key) + '">' + ui_e(c.apLabel) + ' ' + SP.fyText(c.fy) + '</button>'
        + (sl && sl.status ? '<span class="stc st st-' + sl.status + '">' + ui_e(SP.statusWord(sl.status)) + '</span>' : '')
        + '<span class="ovpct">' + (sl && sl.oblPct !== null && sl.oblPct !== undefined ? ui_e(SP.fmtPct(sl.oblPct)) : '') + '</span></figcaption>' + ui_ovChart(c)
        + '<p class="ovlab">' + ui_e(c.label) + '</p></figure>';
    }).join('');
  }).join('');
  return '<div class="ovscroll"><div class="ovcharts" data-cols="' + fys.length + '" style="--n:' + Math.max(1, fys.length) + '">' + head + rows + '</div></div>';
}
function ui_vOverview(M) {
  const O = SP.overviewOf(M, ui_ovFy(M)), rep = ui_rep(M);
  const seg = '<div class="seg" role="group" aria-label="Fiscal year">' + O.fys.map(f => '<button type="button" data-act="ovfy" data-fy="' + f + '" data-fkey="ovfy:' + f
    + '" aria-pressed="' + (O.fy === f ? 'true' : 'false') + '">' + SP.fyText(f) + '</button>').join('')
    + '<button type="button" data-act="ovfy" data-fy="all" data-fkey="ovfy:all" aria-pressed="' + (O.fy === null ? 'true' : 'false') + '">All</button></div>';
  // §99 the Summary's table first, as the Summary drew it; the fiscal year picked rules only what follows it
  const top = '<div class="ovsum">' + ui_vSummary(M) + '</div>';
  if (!O.rows.length) return top;
  const head = '<div class="ovhead ovfyhead"><h3 class="ovtitle">By fiscal year</h3><span class="ovsub">Data through ' + ui_e(M.asOfLabel)
    + (rep ? ' · Approved from the BAE report ' + ui_e(M.bae.of) : ' · Approved is the CCaR plan') + '</span><span class="grow"></span>' + seg + '</div>';
  // a pull imported before the data-through month ended (§4.6): the Summary names it in a note; the Overview had none
  // beside "Data through" and the Obligated tile (review MC-5)
  const staleNote = !O.stale.length ? '' : '<p class="note ovstale">Imported before the end of ' + ui_e(M.asOfLabel) + ', the data-through month: '
    + ui_e(O.stale.map(s => s.label + ' ' + s.day).join('; ')) + '. Actual obligations stop at that import, while goals and statuses are read at '
    + ui_e(M.asOfLabel) + '; each chart’s label names the import.</p>';
  const charts = '<section class="card"><h3>Obligation % against the OSD goal, by month</h3>'
    // "an actual through Nov" over a pull imported on 9 November was untrue, above labels that said so (review MC-5):
    // where a pull shown is stale the sentence leaves the month to each chart's own label (SP.oblLabel, §4.6)
    + '<p class="cardnote">Each block as its slide block states it: an actual through '
    + (O.stale.length ? 'the month or import its label names' : ui_e(M.cols[M.asOfIndex].label)) + ', the plan after. Bars are Obligation %; the line is the OSD goal.</p>'
    // with a BAE report the table above measures the report's Approved and these charts the CCaR
    // plan (§14.3 rule 6), so one block can read two Obligation % and two statuses on this page: said here in the words
    // the Slide blocks view and the Slide Snapshots sheet use (review MC-2)
    + (rep ? '<p class="cardnote bae-plan">' + ui_e(SP.SLIDES_PLAN_NOTE) + ' The table above measures against its Approved.</p>' : '')
    + ui_ovGrid(O)
    + '<p class="ovleg"><span class="k ka"></span>Actual <span class="k kp"></span>Plan <span class="k kg"></span>OSD goal</p></section>';
  const aps = '<section class="card"><h3>Approved by appropriation' + (O.fy === null ? '' : ', ' + SP.fyText(O.fy)) + '</h3><div class="ovap">' + ui_ovDonut(O.byAp)
    // §104 (item 203) the card says what its columns are: each appropriation's Approved in $M, and its share of the
    // Approved those appropriations add up to for the year picked (or every FY); a Total line, the same Approved as the
    // table's TOTAL for that year, at 100%. Before, two bare columns of figures beside money read as an Obligation %.
    + '<table class="ovaps"><caption class="vh">Approved by appropriation' + (O.fy === null ? ', every FY' : ', ' + SP.fyText(O.fy))
    + '</caption><thead><tr><th scope="col">Appropriation</th><th scope="col" class="n">Approved ($M)</th><th scope="col" class="n">'
    + 'Share of ' + (O.fy === null ? 'all FYs' : ui_e(SP.fyText(O.fy))) + ' Approved</th></tr></thead><tbody>' + O.byAp.map(a => '<tr data-ap="' + ui_e(a.ap) + '"><th scope="row"><span class="k" style="background:'
      + UI_OV_AP[SP.APS.findIndex(x => x.id === a.ap) % UI_OV_AP.length] + '"></span>' + ui_e(a.label) + '</th><td class="n" data-c="' + a.approved + '">' + ui_e(SP.fmtMText(a.approved)) + (a.sect ? ui_markSpan('§', M) : '')
      + '</td><td class="n">' + (a.share === null ? '' : ui_e(SP.fmtPct(a.share))) + '</td></tr>').join('') + '</tbody>'
    + (O.byAp.length ? '<tfoot><tr class="ovapt"><th scope="row">Total</th><td class="n" data-c="' + O.total.approved + '">' + ui_e(SP.fmtMText(O.total.approved))
      + (O.byAp.some(a => a.sect) ? ui_markSpan('§', M) : '') + '</td><td class="n">' + (O.total.approved !== 0 ? ui_e(SP.fmtPct(1)) : '') + '</td></tr></tfoot>' : '')
    + '</table></div></section>';
  // §99 a § in Approved by appropriation is the table's own mark, said once under the table above; the † and ‡ marked
  // Authorized, which this part no longer shows
  return top + head + '<div class="ovnotes">' + staleNote + '</div><div class="ovtwo' + (new Set(O.charts.map(c => c.fy)).size > 2 ? ' ovwide' : '') + '">' + charts + aps + '</div>';
}

function ui_quarter(M) { return Math.ceil(M.asOfIndex / 3); }
// A VIEW-ONLY COPY OPENS ON THE OVERVIEW (§29, §99), the Summary's briefing table at its top, with nothing in it that leads anywhere. Two buttons above it
// lead a reader to what they come for (review I17): Find a requirement, and My PMO on the office this browser remembers. The
// keeper's own file is as it was; the menu's names are not changed. On the screen only: never printed, never in a picture.
function ui_summaryGo(M) {
  if (!ui_vo()) return '';
  const k = ui_pmoRemembered(), r = k === undefined ? null : ui_reqs(M).find(x => x.pmoKey === k);
  return '<nav class="golinks" id="uiSumGo" aria-label="Start here"><button type="button" data-act="view" data-v="find" data-fkey="sum:find">Find a requirement</button>'
    + '<button type="button" data-act="view" data-v="mypmo" data-fkey="sum:mypmo">' + (r ? 'My PMO: ' + ui_e(r.pmo) : 'My PMO') + '</button></nav>';
}
function ui_vSummary(M) {
  const legend = '<table class="legend"><caption>Status</caption><tbody>' + SP.STATUS_LEGEND.map(l =>
    '<tr><td class="st st-' + l.status + '">' + ui_e(l.word) + '</td><td>' + ui_e(l.colour) + ' — ' + ui_e(l.meaning) + '</td></tr>').join('')
    + '</tbody></table>';
  const notes = M.summary.notes.length
    ? '<h3 class="sub">Notes</h3><ul class="notes">' + M.summary.notes.map(n => '<li>' + ui_e(n) + '</li>').join('') + '</ul>' : '';
  // Line 2 with a BAE report loaded is SP.summaryLine2's, the workbook's words (§14.5), with the screen's own quotation
  // marks; with none it is §8.1's as this view has always drawn it
  const l2 = ui_rep(M) ? ui_e(SP.summaryLine2(M).replace('"Actual Execution"', '“Actual Execution”'))
    : 'Data through ' + ui_e(M.asOfLabel) + ' | Approved = total planned ($M from the CCaR pull) | Authorized = entered, else Approved'
      + ' | Obligated = CCaR status “Actual Execution” | Unobligated = Approved - Obligated | Delta = Obl% - OSD%';
  return ui_summaryGo(M) + '<h2 class="title">F-35 Sustainment Financial Execution - Top-Line Snapshot (' + SP.fyText(M.E) + 'Q' + ui_quarter(M) + ')</h2>'
    + '<p class="l2">' + l2 + '</p>'
    + '<p class="l3' + (M.shown.all ? '' : ' filtered') + '">' + ui_e(M.shown.text) + '</p>'
    + (M.blocks.length ? ui_topTable(M.summary.rows, { model: M, withAp: true, mergeAp: true, total: M.summary.total, totalLabel: 'TOTAL - Sustainment' })
      : '<p class="none">No appropriation and FY has rows to show.</p>')
    + legend + notes;
}

// ---------------------------------------------------------------------------------------------------------------
// §90 THE MONTHLY OUTLOOK (Brad, 11 Dec 2026: "In my view, not the published view, I need to be able to view and print on
// one page, a 30-60-90 day outlook. I need to be able to print this monthly"). Under Briefing, after the Summary; in a
// view-only copy too since §95 (Brad, 12 Dec 2026: "Let's make the Monthly Outlook available to all PMOs"). Every figure is SP.outlookOf's (the Summary's blocks, the Calendar's plan events, Late, the slide blocks'
// months), the top 5 unfunded are Rack & Stack's own first five of each appropriation's current-year ranking ("Top 5 per
// appropriation"), and the charts are the Overview's (ui_ovChart). Print prints this page alone on one landscape sheet.
// ---------------------------------------------------------------------------------------------------------------
function ui_olCan() { return ui_fn('outlookOf'); }
// a fraction as the table prints it beside its goal: '8.00' (the column says it is a %), '—' with none
function ui_olPct(x) { return typeof x === 'number' && isFinite(x) ? ui_e(SP.fmtPct(x).replace(/%$/, '')) : '—'; }
function ui_olPair(p, g) { return '<td class="n olpg">' + ui_olPct(p) + ' / ' + ui_olPct(g) + '</td>'; }
// the first five of each appropriation's current-year Rack & Stack, as Rack & Stack lists them (its ranking, its switches)
// §91 the unfunded of O&M, Full Fund and Initial Spares (Brad, 11 Dec 2026: "there will not be OPN unfundeds. Just keep it to
// the other three appropriations"): an OPN line in a list is not shown here (Rack & Stack still lists it)
const UI_OL_UFR_APS = ['om', 'ff', 'sp'];
// §93 with one PMO chosen, that office's lines alone, in the same ranking (the first five of its lines)
function ui_olUfr(M, pmo) {
  if (!ui_fn('ufrView')) return [];
  let all;
  try { all = ui_ufrData(M, { pmo: null, ap: null, fy: null, status: null, kind: null, q: '' }); } catch (e) { return []; }
  if (!all.files.length) return null;
  const groups = all.picks.aps.map(([ap, label]) => {
    const V = ui_ufrData(M, { pmo: pmo === undefined ? null : pmo, ap, fy: String(M.E), status: null, kind: null, q: '' }), g = V.groups[0], lines = g ? g.lines : [];
    return { ap, label, n: lines.length, sum: lines.reduce((s, l) => s + l.sum, 0), top: lines.slice(0, SP.OUTLOOK_TOP) };
  }).filter(x => x.n && UI_OL_UFR_APS.includes(x.ap));
  // the years the loaded lists hold, said when none of them is this year's
  groups.fys = all.picks.fys.map(f => f[1]);
  return groups;
}
// §95 the page's header names the portfolio (Brad, 12 Dec 2026: "We do need a header at the top that refences this pull as a
// Sustainment Portfolio"; "F-35 Sustainment Portfolio, keep the office with it"): with one PMO chosen the office follows it,
// by its letters where its name has them ("PSM"), else its name
const UI_OL_PORTFOLIO = 'F-35 Sustainment Portfolio';
function ui_olOffice(P) { return P ? (/\(/.test(P.label) && P.code ? P.code : P.label) : ''; }
function ui_vOutlook(M0) {
  // §93 the PMO picker: All PMOs, then each office of the model, in its order; a choice the model no longer holds is All
  const offices = (M0.pmos || []).map(p => ({ key: p.key, label: p.label, code: p.code }));
  if (ui.ol.pmo !== null && !offices.some(p => p.key === ui.ol.pmo)) ui.ol.pmo = null;
  const P = ui.ol.pmo === null ? null : offices.find(p => p.key === ui.ol.pmo);
  if (ui.ol.mode === 'annual') return ui_vAnnual(M0, offices, P);   // §101
  const M = P ? SP.outlookPmoModel(M0, P.key) : M0;
  const X = SP.outlookOf(M, ui_reqs(M0).filter(r => !P || r.pmoKey === P.key)), rep = ui_rep(M), ms = X.months;
  // §93 it narrows the page, so it has its chip and Clear all puts it back (§78), as every other box that narrows does
  const pick = '<label>PMO <select data-act="olpmo" data-f="pmo" data-fkey="olpmo" id="uiOlPmo" data-narrow><option value="' + UI_FIND_ALL + '">All PMOs</option>'
    + offices.map(p => '<option value="=' + ui_e(p.key) + '"' + (P && P.key === p.key ? ' selected' : '') + '>' + ui_e(p.label) + '</option>').join('') + '</select></label>';
  const head = '<h2 class="title oltitle" id="uiOlTitle">' + ui_e(UI_OL_PORTFOLIO) + ' · ' + (P ? ui_e(ui_olOffice(P)) + ' · ' : '') + 'Monthly Outlook: 30, 60 and 90 days</h2>'
    + '<div class="olbar"><p class="l2" id="uiOlWhen">Data through ' + ui_e(M.asOfLabel) + (ms.length ? ' · ' + ms.map(m => m.days + ' days: ' + ui_e(m.label)).join(' · ') : '') + ' · $M'
    + (rep ? ' · Approved from the BAE report ' + ui_e(M.bae.of) : ' · Approved is the CCaR plan') + '</p>'
    + ui_olSeg('month') + (offices.length ? pick : '') + '<button type="button" class="primary" data-act="olprint" data-fkey="olprint" id="uiOlPrint">Print</button></div>'
    + '<p class="l3' + (M.shown.all ? '' : ' filtered') + '">' + ui_e(M.shown.text) + '</p>';
  if (!X.blocks.length) return head + '<p class="none" id="uiOlNone">No appropriation and FY has rows to show' + (P ? ' for ' + ui_e(P.label) : '') + '.</p>';
  const t = X.tiles, req = n => SP.fmtInt(n) + (n === 1 ? ' requirement' : ' requirements');
  const tiles = '<div class="tiles oltiles" id="uiOlTiles">'
    + ui_tile('obligated', 'Obligated', ui_e(SP.fmtMText(t.obligated)), ui_e(SP.fmtPct(t.oblPct)) + ' of ' + ui_e(SP.fmtMText(t.approved)) + ' Approved', t.obligated)
    // §97 Awarded this month in Late's place (Brad, 12 Dec 2026: "B and D"; "Five tiles."): Late is on no part of this page
    + ui_tile('awarded', 'Awarded this month', ui_e(SP.fmtMText(t.awarded.cents)), req(t.awarded.reqs) + ' awarded in ' + ui_e(M.asOfLabel), t.awarded.cents)
    + ui_tile('todate', 'Executed against plan to date', t.toDate.pct === null ? '—' : ui_e(SP.fmtPct(t.toDate.pct)), ui_e(SP.fmtMText(t.toDate.awarded)) + ' awarded of '
      + ui_e(SP.fmtMText(t.toDate.due)) + ' planned through ' + ui_e(M.asOfLabel))
    + ui_tile('next', 'Planned, next 90 days', ui_e(SP.fmtMText(t.next.cents)), req(t.next.reqs) + (ms.length ? ', ' + ui_e(ms[0].label.slice(0, 3)) + ' to ' + ui_e(ms[2].label) : ''), t.next.cents)
    + ui_tile('expiring', 'Expiring 30 Sep', ui_e(SP.fmtMText(t.expiring.cents)), 'unobligated in ' + SP.fmtInt(t.expiring.n) + (t.expiring.n === 1 ? ' block' : ' blocks') + ' in its last year', t.expiring.cents)
    + '</div>';
  // the outlook table: every block the Summary has, in its order, each appropriation's years together
  const wh = ms.map(m => '<th scope="colgroup" colspan="3" class="olw">' + m.days + ' days · ' + ui_e(m.label) + '</th>').join('');
  const thd = '<thead><tr class="hd"><th scope="col" rowspan="2">Appropriation</th><th scope="col" rowspan="2">FY</th><th scope="col" rowspan="2" class="n">Approved</th>'
    + '<th scope="colgroup" colspan="3">Now (' + ui_e(M.asOfLabel) + ')</th>' + wh
    + '<th scope="col" rowspan="2" class="n olrest">Rest of FY <span>' + (X.rest ? ui_e(X.rest.label) : '—') + '</span></th></tr>'
    + '<tr class="hd"><th scope="col" class="n">Obligated</th><th scope="col" class="n">Obl % / goal</th><th scope="col">Status</th>'
    + ms.map(() => '<th scope="col" class="n">Planned</th><th scope="col" class="n">Obl % / goal</th><th scope="col">Status</th>').join('') + '</tr></thead>';
  // §97 Rest of FY, the last column: a dash when the 90 days already reach September (no month is left)
  const olRest = c => (X.rest ? ui_m(c, 'olrest') : '<td class="n olrest">—</td>');
  const body = X.blocks.map(b => '<tr data-bk="' + ui_e(b.key) + '"><th scope="row">' + ui_e(b.apLabel) + '</th><td>' + ui_e(SP.fyText(b.fy)) + '</td>' + ui_m(b.approved) + ui_m(b.obligated)
    + ui_olPair(b.oblPct, b.goal) + ui_st(b.status) + b.win.map(w => ui_m(w.cents) + ui_olPair(w.pct, w.goal) + ui_st(w.status, true)).join('') + olRest(b.rest) + '</tr>').join('');
  const T = X.total;
  const foot = '<tfoot><tr class="total" data-bk="total"><th scope="row" colspan="2">TOTAL</th>' + ui_m(T.approved) + ui_m(T.obligated) + '<td class="n olpg">' + ui_olPct(T.oblPct) + '</td><td></td>'
    + T.win.map(w => ui_m(w.cents) + '<td></td><td></td>').join('') + olRest(T.rest) + '</tr></tfoot>';
  const table = '<div class="tw oltw"><table class="grid olt" id="uiOlT"><caption>Planned awards, and Obligation % against the OSD goal in each month ($M)</caption>' + thd + '<tbody>' + body + '</tbody>' + foot + '</table></div>'
    + '<p class="olnote" id="uiOlNote">Obl % in each month is the block’s plan for that month as its slide block states it'
    + (rep ? ' (measured against the CCaR plan; Now is the Overview’s, against its Approved)' : '') + '; a month after September has none. Planned: plan events dated in that month and not awarded. Rest of FY: plan events dated '
    + 'after the 90 days, through 30 Sep, not awarded.</p>';
  // §91 each section under a bar of its own (Brad, 11 Dec 2026: "create some kind of header for that section and the unfunded
  // section so it's easy to differentiate")
  const band = (id, words, note) => '<h3 class="olsec" id="' + id + '">' + words + '<span>' + note + '</span></h3>';
  // what has to happen: the largest awards of each month (§91: five, and no Late box; Late is the tile and the table's column)
  const li = (rows, more, moreC, span) => '<table class="olli"><tbody>' + rows.join('') + (more ? '<tr class="olmore"><td colspan="' + (span || 3) + '">and ' + SP.fmtInt(more) + ' more</td>' + ui_m(moreC) + '</tr>' : '') + '</tbody></table>';
  const reqRow = (r, cents, when) => '<tr><td class="olnm">' + ui_e(r.title) + '</td><td class="olpm">' + ui_e(ui_rsPmo(r.pmo)) + '</td><td class="olap">' + ui_e(r.apLabel) + ' ' + ui_e(SP.fyText(r.fy)) + '</td>'
    + (when === undefined ? '' : '<td class="olwhen">' + ui_e(when) + '</td>') + ui_m(cents) + '</tr>';
  const wins = X.windows.map(w => '<section class="olbox" data-ym="' + ui_e(w.ym) + '"><h4>' + w.days + ' days · ' + ui_e(w.label) + '<span>' + ui_e(SP.fmtMText(w.cents)) + ' · ' + req(w.n) + '</span></h4>'
    + (w.n ? li(w.top.map(x => reqRow(x.req, x.cents)), w.restN, w.restC) : '<p class="none">Nothing planned.</p>') + '</section>').join('');
  const happen = band('uiOlSecPlan', 'Planned awards: next 30, 60 and 90 days', 'the ' + (SP.OUTLOOK_LIST === 5 ? 'five' : SP.fmtInt(SP.OUTLOOK_LIST)) + ' largest requirements each month, $M')
    + '<div class="olgrid" id="uiOlHappen">' + wins + '</div>';
  // the top 5 unfunded of each appropriation, and the money that expires
  const U = ui_olUfr(M0, P ? P.key : null);
  const ufr = band('uiOlSecUfr', 'Unfunded: top ' + SP.OUTLOOK_TOP + ' of each appropriation' + (P ? ', ' + ui_e(ui_olOffice(P)) : ''), ui_e(SP.fyText(M.E)) + ', in each appropriation’s Rack &amp; Stack ranking, $M')
    + '<section class="olbox olufr" id="uiOlUfr" aria-labelledby="uiOlSecUfr">'
    + (U === null ? '<p class="none">No unfunded list is loaded.</p>' : !U.length ? '<p class="none" id="uiOlUfrNone">No unfunded line for ' + ui_e(SP.fyText(M.E)) + (P ? ' under ' + ui_e(P.label) : '') + '.' + (U.fys.length ? ' The unfunded list holds ' + ui_e(ui_andW(U.fys)) + '; Rack &amp; Stack ranks it there.' : '') + '</p>'
      : '<div class="olufrs">' + U.map(g => '<div class="olug" data-ap="' + ui_e(g.ap) + '"><h4>' + ui_e(g.label) + '<span>' + ui_e(SP.fmtMText(g.sum)) + ' · ' + SP.fmtInt(g.n) + (g.n === 1 ? ' line' : ' lines') + '</span></h4>'
        + '<table class="olli"><tbody>' + g.top.map(l => '<tr><td class="olrk">' + ui_e(l.rank) + '</td><td class="olnm">' + ui_e(l.title || '(no title)') + '</td><td class="olpm">' + ui_e(ui_rsPmo(l.pmoLabel)) + '</td>' + ui_m(l.sum) + '</tr>').join('')
        + '</tbody></table></div>').join('') + '</div>') + '</section>';
  const exp = '<section class="olbox olexp" id="uiOlExp"><h3>Expiring money: last year to obligate, ends 30 Sep ' + ui_e(M.E) + '</h3>'
    + (X.expiring.length ? '<table class="olli olexpt"><thead><tr><th scope="col">Appropriation</th><th scope="col" class="n">Unobligated</th><th scope="col" class="n">Planned by 30 Sep</th><th scope="col" class="n">Not planned</th></tr></thead><tbody>'
      + X.expiring.map(x => '<tr data-bk="' + ui_e(x.key) + '"><td>' + ui_e(x.apLabel) + ' ' + ui_e(SP.fyText(x.fy)) + '</td>' + ui_m(x.unobligated) + ui_m(x.toAward) + ui_m(x.noPlan, x.noPlan > 0 ? 'olgap' : '') + '</tr>').join('') + '</tbody></table>'
      : '<p class="none">No block is in its last year to obligate.</p>')
    + (X.expired.length ? '<p class="olexpd" id="uiOlExpd">Expired, no longer to be obligated: ' + X.expired.map(x => ui_e(x.apLabel) + ' ' + ui_e(SP.fyText(x.fy)) + ' ' + ui_e(SP.fmtMText(x.unobligated))).join('; ') + ' unobligated.</p>' : '')
    + '</section>';
  // the Overview's charts of the current-year blocks, and beside them the money that expires (§91, Brad, 11 Dec 2026: "D")
  const O = SP.overviewOf(M, M.E), cs = O.charts;   // §93 with one PMO chosen, its own blocks' burn-up against the OSD goal
  const charts = '<div class="olcharts" id="uiOlCharts">' + cs.map(c => '<figure class="ovc olc" data-bk="' + ui_e(c.key) + '"><figcaption>' + ui_e(c.apLabel) + ' ' + ui_e(SP.fyText(c.fy)) + '</figcaption>' + ui_ovChart(c) + '</figure>').join('')
    + exp + '</div>' + (cs.length ? '<p class="olnote">Obligation % by month' + (P ? ' of ' + ui_e(P.label) + '’s own money' : '') + ': actual through ' + ui_e(M.asOfLabel) + ', the plan after it; the line is the '
      + (P ? 'appropriation’s ' : '') + 'OSD goal, as on the Overview.</p>' : '');
  const sign = '<p class="olsign">Notes: <span class="olline"></span> Reviewed: <span class="olline olshort"></span> Date: <span class="olline olshort"></span></p>';
  return '<div class="olpage" id="uiOl">' + head + tiles + table + happen + ufr + charts + sign + '</div>';
}

// ---------------------------------------------------------------------------------------------------------------
// §101 THE ANNUAL OUTLOOK (Brad, 12 Dec 2026: "I need the end of year to be a solid enhancement over the monthly outlook. This is
// the end of year summary. I'm ok with it being two pages"; "Maybe we change it from Monthly Outlook to Outlook and provide an
// option for Month or Annual"; "Go consolidated and an appropriation review. Do both"). The Outlook's Annual choice: the year
// from the start-of-year pull to the pull on screen, on two printed pages, every figure SP.annualOf's (Performance to Plan's
// model read for one appropriation, one office, or all of them). The PMO picker is the Month's; the appropriation picker is
// its own. Neither is saved: All each time the page is opened.
// ---------------------------------------------------------------------------------------------------------------
const UI_AN_OUT = [['ontime', 'On time'], ['early', 'Early'], ['late', '1–2 months late'], ['late3', '3+ months late'], ['nodate', 'Awarded, no date'],
  ['open', 'Not awarded'], ['nextfy', 'Moved to the next year'], ['later', 'Planned later this year'], ['dropped', 'Dropped from the plan']];
// the unfunded lists at the start of the year (kept with it, §101) and now, as the Unfunded page reads the tracker's lines
function ui_anUfr(M0) {
  const st = ui_state() || {}, out = { start: {}, now: [] };
  if (!ui_fn('ufrView')) return out;
  const Mf = ui_pubModel(M0), P = ui_pubState(), v = ui_view(), set = ui_settings();
  const lines = u => SP.ufrView(Mf, v, u, P.pub, set, {}).lines;
  const ys = st.yearStart && typeof st.yearStart === 'object' ? st.yearStart : {};
  for (const a of SP.APS) if (Object.prototype.hasOwnProperty.call(ys, a.id) && ys[a.id]) out.start[a.id] = ys[a.id].ufr && typeof ys[a.id].ufr === 'object' ? lines(ys[a.id].ufr) : null;
  out.now = lines(SP.ufrEdited(st.ufr && typeof st.ufr === 'object' ? st.ufr : {}, st.ufrEdits).ufr);
  return out;
}
// the month record: the import history's on the keeper's page, the one a view-only copy was published with in a copy
function ui_anRecord() {
  const st = ui_state() || {};
  return ui_vo() ? (st.monthRecord && typeof st.monthRecord === 'object' ? st.monthRecord : {}) : SP.monthRecordOf(st.history);
}
function ui_olSeg(mode) {
  return '<div class="seg" role="group" aria-label="Outlook">' + [['month', 'Month'], ['annual', 'Annual']].map(([m, w]) => '<button type="button" data-act="olmode" data-m="' + m
    + '" data-fkey="olmode:' + m + '" aria-pressed="' + (mode === m ? 'true' : 'false') + '">' + w + '</button>').join('') + '</div>';
}
// the outcomes of the awards, as stacked columns by the month the start of the year planned them
function ui_anAwChart(A) {
  const W = 300, H = 120, L = 24, R = 4, T = 6, B = 18, pw = W - L - R, ph = H - T - B, ms = A.awards.months;
  const top = Math.max(1, ...ms.map(m => UI_AN_OUT.reduce((s, [k]) => s + m.by[k].n, 0))), step = pw / 12;
  let g = '<line class="gl" x1="' + L + '" x2="' + (W - R) + '" y1="' + (T + ph) + '" y2="' + (T + ph) + '"/>'
    + '<text class="ax" x="' + (L - 4) + '" y="' + (T + 6) + '" text-anchor="end">' + top + '</text><text class="ax" x="' + (L - 4) + '" y="' + (T + ph) + '" text-anchor="end">0</text>';
  ms.forEach((m, i) => {
    let y0 = T + ph;
    for (const [k, w] of UI_AN_OUT) {
      const n = m.by[k].n;
      if (!n) continue;
      const h = n / top * ph;
      y0 -= h;
      g += '<rect class="anb an-' + k + '" x="' + (L + i * step + 2).toFixed(1) + '" y="' + y0.toFixed(1) + '" width="' + (step - 4).toFixed(1) + '" height="' + h.toFixed(1) + '"><title>'
        + ui_e(m.label + ': ' + n + ' ' + w.toLowerCase()) + '</title></rect>';
    }
    g += '<text class="ax" x="' + (L + i * step + step / 2).toFixed(1) + '" y="' + (H - 5) + '" text-anchor="middle">' + ui_e(m.label.slice(0, 1)) + '</text>';
  });
  return '<svg class="ovsvg ansvg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Plan events by the month the start of the year planned them, by what became of them">' + g + '</svg>';
}
function ui_vAnnual(M0, offices, P) {
  const vo = ui_vo(), D = ui_ptpData(), X = D.X;
  const head0 = t => '<h2 class="title oltitle" id="uiOlTitle">' + ui_e(UI_OL_PORTFOLIO) + ' · ' + t + '</h2>';
  const bar = (l2, extra) => '<div class="olbar"><p class="l2" id="uiAnWhen">' + l2 + '</p>' + ui_olSeg('annual') + (extra || '')
    + '<button type="button" class="primary" data-act="olprint" data-fkey="olprint" id="uiOlPrint">Print</button></div>';
  const where = vo ? 'This copy was published with none.' : 'Set it on What Changed (Data checks), or on the What moved card in Charts.';
  if (!X) return '<div class="olpage anpage" id="uiAn">' + head0('Annual Outlook') + bar('') + '<p class="err">The Annual Outlook could not be worked out: ' + ui_e(D.err) + '</p></div>';
  if (!X.aps.length) return '<div class="olpage anpage" id="uiAn">' + head0('Annual Outlook: the year in review') + bar('$M')
    + '<p class="none" id="uiAnNone">No start of the year is set. The Annual Outlook reviews the year from the pull you set as the start of the year to the pull on screen. ' + ui_e(where) + '</p></div>';
  if (ui.ol.ap !== null && !X.aps.some(a => a.ap === ui.ol.ap)) ui.ol.ap = null;
  const apPick = '<label>Appropriation <select data-act="olap" data-f="ap" data-fkey="olap" id="uiAnAp" data-narrow><option value="' + UI_FIND_ALL + '">All appropriations</option>'
    + X.aps.map(a => '<option value="=' + ui_e(a.ap) + '"' + (ui.ol.ap === a.ap ? ' selected' : '') + '>' + ui_e(a.label) + '</option>').join('') + '</select></label>';
  const pmoPick = offices.length ? '<label>PMO <select data-act="olpmo" data-f="pmo" data-fkey="olpmo" id="uiOlPmo" data-narrow><option value="' + UI_FIND_ALL + '">All PMOs</option>'
    + offices.map(p => '<option value="=' + ui_e(p.key) + '"' + (P && P.key === p.key ? ' selected' : '') + '>' + ui_e(p.label) + '</option>').join('') + '</select></label>' : '';
  const U = ui_anUfr(M0);
  const A = SP.annualOf(X, { ap: ui.ol.ap, pmo: P ? P.key : null, record: ui_anRecord(), ufrStart: U.start, ufrNow: U.now });
  const apL = ui.ol.ap === null ? '' : SP.apLabel(ui.ol.ap) + ' · ';
  const fyW = Number.isInteger(A.E) ? SP.fyText(A.E) : '';
  const head = head0(ui_e(apL) + (P ? ui_e(ui_olOffice(P)) + ' · ' : '') + 'Annual Outlook: the year in review' + (fyW ? ', ' + ui_e(fyW) : ''));
  const pairs = A.aps.map(a => { const [w0, w1] = ui_pullPair(a.startAt, a.nowAt); return { a, w0: w0 || 'an unknown date', w1: w1 || 'an unknown date' }; });
  const same = pairs.every(p => p.w0 === pairs[0].w0 && p.w1 === pairs[0].w1);
  const whenW = same ? 'Start of the year: the pull of ' + ui_e(pairs[0].w0) + '. Year end: the pull of ' + ui_e(pairs[0].w1)
    : pairs.map(p => ui_e(p.a.label) + ': the pull of ' + ui_e(p.w0) + ' to the pull of ' + ui_e(p.w1)).join('; ');
  const top = head + bar(whenW + ' (Data through ' + ui_e(A.asOfLabel) + ') · $M', apPick + pmoPick)
    + '<p class="l3' + (X.shown.all ? '' : ' filtered') + '">' + ui_e(X.shown.text) + '</p>'
    + (A.missing.length ? '<p class="note" id="uiAnMissing">No start of the year is set for ' + ui_e(ui_andW(A.missing.map(a => a.label))) + ', so ' + (A.missing.length === 1 ? 'it is' : 'they are') + ' not in this review. ' + ui_e(where) + '</p>' : '');
  if (!A.results.rows.length) return '<div class="olpage anpage" id="uiAn">' + top + '<p class="none" id="uiAnEmpty">Nothing to review' + (P ? ' for ' + ui_e(P.label) : '') + (ui.ol.ap ? ' in ' + ui_e(SP.apLabel(ui.ol.ap)) : '') + '.</p></div>';
  const band = (id, n, words, note) => '<h3 class="olsec" id="' + id + '"><b>' + n + ' ' + words + '</b><span>' + note + '</span></h3>';
  const ok = c => c.want === c.got;
  const T = A.results.total, nx = A.next.fy ? SP.fyText(A.next.fy) : 'the next year';
  // 1 THE YEAR IN BRIEF
  const brief = '<section class="olbox anbrief" id="uiAnBrief"><h3>The year in brief</h3><ul class="anlines">' + A.lines.map(l => '<li>' + ui_e(l) + '</li>').join('') + '</ul></section>';
  // 2 RESULTS
  const fateW = r => (r.fate === 'expires' ? 'Last year: expires 30 Sep' : r.fate === 'expired' ? 'Expired: past its last year' : 'Carries into ' + nx);
  const res = band('uiAnSecRes', '1', 'Results by appropriation', 'the plan at the start of the year against the plan at year end')
    + '<div class="tw"><table class="grid ant" id="uiAnRes"><caption>Results by appropriation ($M)</caption><thead><tr class="hd"><th scope="col">Appropriation</th><th scope="col">FY</th>'
    + '<th scope="col" class="n">Plan at start</th><th scope="col" class="n">Plan at year end</th><th scope="col" class="n">Change</th><th scope="col" class="n">Obligated</th><th scope="col" class="n">% of plan</th>'
    + '<th scope="col" class="n">OSD goal</th><th scope="col">Status</th><th scope="col" class="n">Not obligated</th><th scope="col">What happens to it</th></tr></thead><tbody>'
    + A.results.rows.map(r => '<tr data-bk="' + ui_e(r.key) + '"><th scope="row">' + ui_e(r.apLabel) + '</th><td>' + ui_e(SP.fyText(r.fy)) + '</td>' + ui_m(r.start) + ui_m(r.now) + ui_m(r.change) + ui_m(r.obligated)
      + ui_p(r.pct) + ui_p(r.goal) + ui_st(r.status) + ui_m(r.notObl) + '<td class="anfate">' + ui_e(fateW(r)) + '</td></tr>').join('')
    + '</tbody><tfoot><tr class="total" data-bk="total"><th scope="row" colspan="2">TOTAL</th>' + ui_m(T.start) + ui_m(T.now) + ui_m(T.change) + ui_m(T.obligated) + ui_p(T.pct) + ui_p(T.goal) + ui_st(T.status) + ui_m(T.notObl)
    + '<td class="anfate">' + ui_e([T.expires ? SP.fmtMText(T.expires) + ' expires' : '', T.carries ? SP.fmtMText(T.carries) + ' carries' : '', T.expired ? SP.fmtMText(T.expired) + ' expired' : ''].filter(Boolean).join(' · ')) + '</td></tr></tfoot></table></div>'
    + '<p class="olnote">The goal of the TOTAL is each block’s OSD goal for ' + ui_e(A.asOfLabel) + ', weighted by its plan at year end. A BAE report is not read here: Plan is the CCaR plan.</p>';
  // 3 MONTH BY MONTH
  const ms = A.months, anyEst = ms.some(m => m.est), lastShut = ms.filter(m => m.closed).pop();
  const mrow = m => '<tr data-ym="' + ui_e(m.ym) + '"><th scope="row">' + ui_e(m.label) + '</th>' + ui_m(m.approved) + ui_m(m.change) + ui_m(m.inMonth) + ui_m(m.toDate)
    + '<td class="n">' + (m.pct === null ? '' : ui_e(SP.fmtPct(m.pct)) + (m.est ? '*' : '')) + '</td>' + ui_p(m.goal) + '<td class="n">' + (m.against === null ? '' : ui_e(SP.fmtDelta(m.against))) + '</td>' + ui_st(m.status) + '</tr>';
  const chart = ui_ovChart({ apLabel: 'The year', fy: A.E, later: null, months: ms.map(m => ({ label: m.label || '', v: m.pct, goal: m.goal, kind: 'actual', status: m.status })) });
  const qs = '<table class="olli anq" id="uiAnQ"><thead><tr><th scope="col">Quarter</th><th scope="col" class="n">Obligated</th><th scope="col" class="n">Share of the year</th></tr></thead><tbody>'
    + A.quarters.map(q => '<tr><td>' + q.label + (q.closed || q.cents === null ? '' : ' (so far)') + '</td>' + ui_m(q.cents) + ui_p(q.share) + '</tr>').join('') + '</tbody></table>';
  const mon = band('uiAnSecMon', '2', 'The year month by month', vo ? 'each month’s last import, as recorded when this copy was published' : 'each month’s last import, as this file recorded it')
    + '<div class="anrow"><div class="tw"><table class="grid ant" id="uiAnMon"><caption>The year month by month ($M)</caption><thead><tr class="hd"><th scope="col">Month</th><th scope="col" class="n">Plan at month end</th>'
    + '<th scope="col" class="n">Change</th><th scope="col" class="n">Obligated in month</th><th scope="col" class="n">Obligated to date</th><th scope="col" class="n">% obligated</th><th scope="col" class="n">OSD goal</th>'
    + '<th scope="col" class="n">Against goal</th><th scope="col">Status</th></tr></thead><tbody>' + ms.map(mrow).join('') + '</tbody></table></div>'
    + '<div class="anside"><figure class="ovc anc"><figcaption>% obligated to date against the OSD goal</figcaption>' + chart + '</figure>' + qs + '</div></div>'
    + '<p class="olnote">Plan at month end: the last import of that month' + (P ? ', its figures for ' + ui_e(P.label) : '') + '. Obligated: the year-end pull’s Actual Execution by the month it is dated; to date adds Prior Yr.'
    + (A.byView ? ' * Some services or lanes are switched off, and the import record keeps every service and both lanes: each month’s % is of the plan at year end as the switches leave it, and Plan at month end is not shown.'
      : anyEst ? ' * No import of that month was recorded' + (P ? ' with each office’s figures (an import before this version)' : '') + ': % is of the plan at year end.' : '')
    + (A.undated && lastShut ? ' Obligated to date in ' + ui_e(lastShut.label) + ' also counts ' + ui_e(SP.fmtMText(A.undated)) + ' obligated with no date or dated after it, so it ends where Results does.' : '') + '</p>';
  const page1 = top + brief + res + mon;
  // 4 AWARDS AGAINST PLAN
  const aw = A.awards, by = aw.by;
  const awRows = UI_AN_OUT.filter(([k]) => by[k].n || ['ontime', 'early', 'late', 'late3', 'open', 'dropped'].includes(k))
    .map(([k, w]) => '<tr data-o="' + k + '"><th scope="row"><span class="answ an-' + k + '" aria-hidden="true"></span>' + ui_e(w) + '</th><td class="n">' + SP.fmtInt(by[k].n) + '</td>'
      + ui_p(aw.n ? by[k].n / aw.n : null) + ui_m(by[k].cents) + '</tr>').join('');
  const awards = band('uiAnSecAw', '3', 'Did awards happen when planned?', 'every plan event the start of the year planned in ' + ui_e(fyW) + ', by the month it was planned')
    + '<div class="anrow"><figure class="ovc anc">' + ui_anAwChart(A) + '</figure><div class="anside"><table class="olli anaw" id="uiAnAw"><thead><tr><th scope="col">Outcome at year end</th><th scope="col" class="n">Plan events</th>'
    + '<th scope="col" class="n">Share</th><th scope="col" class="n">$M planned</th></tr></thead><tbody>' + awRows + '</tbody><tfoot><tr class="antot"><th scope="row">Planned at the start of the year</th><td class="n">'
    + SP.fmtInt(aw.n) + '</td>' + ui_p(aw.n ? 1 : null) + ui_m(aw.cents) + '</tr></tfoot></table></div></div>'
    + '<p class="olnote">On time: awarded in the month the start of the year planned; early and late count whole months. On time % is of the ' + SP.fmtInt(aw.due) + ' plan events due by Data through'
    + (aw.lateAvg === null ? '' : '; those awarded late were ' + ui_e(aw.lateAvg.toFixed(1)) + ' months late on average') + '.</p>';
  // 5 THE SCORECARD
  const S = A.score, ipt = S.by === 'ipt';
  const srow = (r, tot) => '<tr' + (tot ? ' class="total" data-bk="total"' : ' data-k="' + ui_e(r.key) + '"') + '><th scope="row">' + ui_e(tot ? 'TOTAL' : r.label) + '</th>' + ui_m(r.start) + ui_m(r.now) + ui_m(r.change) + ui_p(r.pct)
    + ui_p(r.onTime) + '<td class="n">' + (r.lateAvg === null ? '' : ui_e(r.lateAvg.toFixed(1))) + '</td><td class="n">' + SP.fmtInt(r.newN) + '</td><td class="n">' + SP.fmtInt(r.droppedN) + '</td></tr>';
  const score = band('uiAnSecScore', '4', ipt ? 'IPTs: scorecard' : 'Offices: scorecard', ipt ? ui_e(P.label) + '’s IPTs, by Sub-PMO' : 'each office as the pulls assign it')
    + '<div class="tw"><table class="grid ant" id="uiAnScore"><caption>Scorecard ($M)</caption><thead><tr class="hd"><th scope="col">' + (ipt ? 'IPT' : 'PMO') + '</th><th scope="col" class="n">Plan at start</th>'
    + '<th scope="col" class="n">Plan at year end</th><th scope="col" class="n">Change</th><th scope="col" class="n">% obligated</th><th scope="col" class="n">Awards on time</th><th scope="col" class="n">Avg months late</th>'
    + '<th scope="col" class="n">New requirements</th><th scope="col" class="n">Dropped</th></tr></thead><tbody>' + S.rows.map(r => srow(r)).join('') + '</tbody><tfoot>' + srow(S.total, true) + '</tfoot></table></div>';
  // 6 UNFUNDED, START AGAINST END
  const Uf = A.ufr;
  let ufr = band('uiAnSecUfr', '5', 'Unfunded: the start of the year against year end', 'the tracker’s lines, matched by CCaR record (else title)');
  if (!Uf.kept.length) ufr += '<p class="none" id="uiAnUfrNone">The unfunded list at the start of the year was not kept: ' + ui_e(ui_andW(Uf.notKept)) + '’s start of the year was set before this version. '
    + (vo ? '' : 'Keep the unfunded list loaded now below.') + '</p>';
  else {
    const c = (w, n, cents, cls) => '<tr' + (cls ? ' class="' + cls + '"' : '') + '><th scope="row">' + w + '</th><td class="n">' + SP.fmtInt(n) + '</td>' + ui_m(cents) + '</tr>';
    ufr += '<div class="anrow"><div class="anside"><table class="olli anuf" id="uiAnUfr"><thead><tr><th scope="col"></th><th scope="col" class="n">Lines</th><th scope="col" class="n">$M</th></tr></thead><tbody>'
      + c('At the start of the year', Uf.start.n, Uf.start.cents) + c('Funded during the year (in the plan now)', Uf.funded.n, -Uf.funded.cents) + c('Removed (not in the plan)', Uf.removed.n, -Uf.removed.cents)
      + c('Added during the year', Uf.added.n, Uf.added.cents) + c('Change on lines still listed', Uf.stayed.n, Uf.stayed.end - Uf.stayed.start) + c('At year end', Uf.end.n, Uf.end.cents, 'antot')
      + '</tbody></table><p class="note anchk' + (ok(Uf.check) ? '' : ' bad') + '" data-want="' + Uf.check.want + '" data-got="' + Uf.check.got + '">' + (ok(Uf.check) ? '✓ adds up to the list at year end.' : '✗ the lines add up to '
      + ui_e(SP.fmtMText(Uf.check.got)) + ', the list at year end is ' + ui_e(SP.fmtMText(Uf.check.want)) + '.') + '</p></div>'
      + (Uf.top.length ? '<table class="olli antop"><thead><tr><th scope="col">Largest</th><th scope="col">Unfunded line</th><th scope="col">PMO</th><th scope="col" class="n">$M</th></tr></thead><tbody>'
        + Uf.top.map(t => '<tr><td>' + ({ funded: 'Funded', removed: 'Removed', added: 'Added' })[t.what] + '</td><td class="olnm">' + ui_e(t.line.title || '(no title)') + '</td><td class="olpm">' + ui_e(ui_rsPmo(t.line.pmoLabel)) + '</td>' + ui_m(t.cents) + '</tr>').join('')
        + '</tbody></table>' : '<p class="none">No line left the list or joined it.</p>') + '</div>'
      + (Uf.notKept.length ? '<p class="olnote">' + ui_e(ui_andW(Uf.notKept)) + ': the list at the start of the year was not kept (set before this version), so ' + (Uf.notKept.length === 1 ? 'it is' : 'they are') + ' not counted here.</p>' : '');
  }
  // the keeper keeps the list loaded now as the start of the year's, for the appropriations on the page (one loaded after the start)
  if (!vo) {
    const aps = X.aps.filter(a => ui.ol.ap === null || a.ap === ui.ol.ap);
    if (aps.length) ufr += '<p class="olnote anufkeep" id="uiAnUfrKeep">The list at the start of the year is the one loaded when the start of the year was set. '
      + 'If the unfunded list was loaded after that: <button type="button" data-act="anufr" data-fkey="anufr" data-ap="' + ui_e(aps.map(a => a.ap).join(',')) + '">Keep the list loaded now</button></p>';
  }
  // 7 INTO THE NEXT YEAR
  const Nx = A.next;
  const next = band('uiAnSecNext', '6', 'Into ' + ui_e(nx), 'what the year hands on, $M')
    + '<div class="anrow"><div class="anside"><table class="olli annx" id="uiAnNext"><tbody><tr><th scope="row">Not obligated, carries into ' + ui_e(nx) + '</th>' + ui_m(Nx.carries) + '</tr>'
    + '<tr><th scope="row">Not obligated in its last year: expires 30 Sep</th>' + ui_m(Nx.expires) + '</tr><tr><th scope="row">Plan events planned in ' + ui_e(fyW) + ', now planned in ' + ui_e(nx) + ' (' + SP.fmtInt(Nx.moved.n) + ')</th>'
    + ui_m(Nx.moved.cents) + '</tr></tbody></table></div>'
    + (Nx.top.length ? '<table class="olli antop"><thead><tr><th scope="col">Requirement</th><th scope="col">PMO</th><th scope="col">Was planned</th><th scope="col">Now</th><th scope="col" class="n">$M</th></tr></thead><tbody>'
      + Nx.top.map(u => '<tr><td class="olnm">' + ui_e(u.req.title) + ' · ' + ui_e(u.pe) + '</td><td class="olpm">' + ui_e(ui_rsPmo(u.req.pmo)) + '</td><td>' + ui_e(SP.ymWords(u.planYm)) + '</td><td>' + ui_e(SP.ymWords(u.nextYm)) + '</td>' + ui_m(u.cents) + '</tr>').join('')
      + '</tbody></table>' : '<p class="none">No plan event moved into ' + ui_e(nx) + '.</p>') + '</div>';
  // 8 WHAT MOVED THE PLAN
  const W = A.bridge;
  const bridge = band('uiAnSecBr', '7', 'What moved the plan', 'the start of the year to year end, every line of both pulls')
    + '<p class="anbr anchk' + (ok(W.check) ? '' : ' bad') + '" id="uiAnBr" data-want="' + W.check.want + '" data-got="' + W.check.got + '">' + ui_e(SP.fmtMText(W.start)) + ' + ' + ui_e(SP.fmtMText(W.added)) + ' new − '
    + ui_e(SP.fmtMText(W.dropped)) + ' dropped ' + (W.inPlace < 0 ? '− ' + ui_e(SP.fmtMText(-W.inPlace)) : '+ ' + ui_e(SP.fmtMText(W.inPlace))) + ' changed in place' + (W.unread ? ' + ' + ui_e(SP.fmtMText(W.unread)) + ' unreadable' : '')
    + ' = ' + ui_e(SP.fmtMText(W.check.got)) + (ok(W.check) ? ' ✓ the plan at year end.' : ' ✗ the plan at year end is ' + ui_e(SP.fmtMText(W.now)) + '.') + ' Moved later ' + ui_e(SP.fmtMText(W.later)) + ', earlier ' + ui_e(SP.fmtMText(W.earlier)) + ' (no change in total).</p>'
    + (W.top.length ? '<table class="olli antop" id="uiAnBrTop"><thead><tr><th scope="col">Requirement</th><th scope="col">PMO</th><th scope="col">Plan event</th><th scope="col">What happened</th><th scope="col" class="n">Start $M</th><th scope="col" class="n">Year end</th><th scope="col" class="n">Change</th></tr></thead><tbody>'
      + W.top.map(l => '<tr><td class="olnm">' + ui_e(l.title) + '</td><td class="olpm">' + ui_e(ui_rsPmo(l.pmo)) + '</td><td>' + ui_e(l.pe) + '</td><td>' + ui_e(SP.ptpKind(l)) + '</td>' + ui_m(l.before) + ui_m(l.after) + ui_m(l.change) + '</tr>').join('')
      + '</tbody></table><p class="olnote">The ' + SP.fmtInt(W.top.length) + ' largest single changes' + (W.restN ? '; ' + SP.fmtInt(W.restN) + ' more are on Plan vs Actual' : '') + '.</p>' : '<p class="none">No line changed.</p>');
  const sign = '<p class="olsign">Notes: <span class="olline"></span> Reviewed: <span class="olline olshort"></span> Date: <span class="olline olshort"></span></p>';
  const page2 = '<div class="anp2" id="uiAnP2"><h2 class="title oltitle anhead2" aria-hidden="true">' + ui_e(UI_OL_PORTFOLIO) + ' · ' + ui_e(apL) + (P ? ui_e(ui_olOffice(P)) + ' · ' : '') + 'Annual Outlook' + (fyW ? ', ' + ui_e(fyW) : '') + ' · page 2 of 2</h2>'
    + awards + score + ufr + next + bridge + sign + '</div>';
  return '<div class="olpage anpage" id="uiAn">' + page1 + page2 + '</div>';
}
// ---------------------------------------------------------------------------------------------------------------
// §84 PERFORMANCE TO PLAN (Brad, 9 Dec 2026: "I want to be able to pull the end of year review at any point ... this would
// allow us to see the changes from the start of the year to now"; "no set format, go with your draft"). SP.ptpOf over the
// start-of-year pulls and the pulls on screen, worked out once per pulls, settings and switches. Every figure on it follows
// the switches (§88, Brad, 9 Dec 2026: "when I turn off mandatory, I need all the numbers throughout the page to reflect that
// change"): the line under the heading says what is shown, as on every view, and it holds for the whole page.
// ---------------------------------------------------------------------------------------------------------------
// §103 (item 185) THE SERVICES A SWITCH CAN HIDE A ROW OF: those the pull on screen counts (M.present), and Service not
// identified where a start-of-year pull of an appropriation on screen has such a row, since Plan vs Actual reads that pull
// through the same switches. Worked out once per pair of pulls and settings.
function ui_presentSvcs(M) {
  const base = M && M.present ? M.present.services : [];
  const st = ui_state(), ys = st && st.pulls ? st.pulls.yearStart : null;
  if (!ys || typeof ys !== 'object' || !Object.keys(ys).length || base.includes(SP.SVC_UNKNOWN)) return base;
  const cur = ui_pulls(), sk = JSON.stringify(ui_settings());
  if (!ui.ysSvc || ui.ysSvc.ys !== ys || ui.ysSvc.cur !== cur || ui.ysSvc.sk !== sk) {
    let has = false;
    try {
      const both = {}; for (const ap of Object.keys(SP.yearStartPulls())) if (cur && cur[ap]) both[ap] = SP.yearStartPulls()[ap];
      if (Object.keys(both).length) has = SP.buildModel(both, ui_settings(), SP.defaultView(), null).present.services.includes(SP.SVC_UNKNOWN);
    } catch (e) { has = false; }
    ui.ysSvc = { ys, cur, sk, has };
  }
  return ui.ysSvc.has ? base.concat([SP.SVC_UNKNOWN]) : base;
}
function ui_ptpData() {
  const st = ui_state(), ys = st && st.pulls ? st.pulls.yearStart : null, cur = ui_pulls(), sk = JSON.stringify([ui_settings(), ui_view()]);
  if (!ui.ptp || ui.ptp.ys !== ys || ui.ptp.cur !== cur || ui.ptp.sk !== sk) {
    let X = null, err = '';
    try { X = SP.ptpOf(SP.yearStartPulls(), cur, ui_settings(), ui_view(), 10, ui_bae()); } catch (e) { err = (e && e.message) || String(e); }
    ui.ptp = { ys, cur, sk, X, err };
  }
  return ui.ptp;
}
function ui_ptpFy(X, M) {
  const fys = [...new Set(X.blocks.map(b => b.fy))].sort((a, b) => a - b);
  if (ui.ptpFy === 'all') return { fys, fy: null };
  if (typeof ui.ptpFy === 'number' && fys.includes(ui.ptpFy)) return { fys, fy: ui.ptpFy };
  return { fys, fy: fys.includes(M.E) ? M.E : null };
}
function ui_ptpTopRows(list) {
  return list.map(b => '<tr data-bk="' + ui_e(b.key) + '"><th scope="row">' + ui_e(b.apLabel) + '</th><td>' + ui_e(SP.fyText(b.fy)) + '</td>'
    + ui_m(b.planYear) + ui_m(b.planToDate) + ui_m(b.actualToDate) + ui_m(b.diffToDate) + ui_p(b.pctToDate) + ui_m(b.obligated) + ui_p(b.pctOfPlan)
    + ui_p(b.goal) + ui_st(b.status) + '</tr>').join('');
}
function ui_vPtp(M) {
  const head = '<h2 class="title">Performance to Plan: the start of the year to now</h2>';   // the view's title, also when it has nothing to show
  const where = ui_vo() ? 'This copy was published with none.' : 'Set it on What Changed (Data checks), or on the What moved card in Charts: the pull loaded now, or the earlier pull.';
  if (!ui_fn('ptpOf')) return head + '<p class="none">Performance to Plan is not available yet.</p>';
  const P = ui_ptpData();
  let X = P.X;
  if (!X) return head + '<p class="err">Performance to Plan could not be worked out: ' + ui_e(P.err) + '</p>';
  const miss = X.missing.length ? '<p class="note" id="uiPtpMissing">No start of the year is set for ' + ui_e(ui_andW(X.missing.map(a => a.label))) + ', so '
    + (X.missing.length === 1 ? 'it is' : 'they are') + ' not in this review. ' + ui_e(where) + '</p>' : '';
  if (!X.aps.length) return head + '<p class="none" id="uiPtpNone">No start of the year is set. Performance to Plan measures the pull on screen against the pull you set as the start of the year. '
    + ui_e(where) + '</p>';
  // §105 (item 204) one PMO's page: SP.ptpPmoOf reads the office out of the roll-up, and every part below draws it as it draws All
  const offices = SP.ptpPmosOf(X);
  if (ui.ptpPmo !== null && !offices.some(p => p.key === ui.ptpPmo)) ui.ptpPmo = null;
  X = ui.ptpPmo === null ? X : SP.ptpPmoOf(X, ui.ptpPmo);
  const P0 = ui.ptpPmo === null ? null : X.pmo;
  const pick = offices.length > 1 || P0 ? '<label>PMO <select data-act="ptppmo" data-f="pmo" data-fkey="ptppmo" id="uiPtpPmo" data-narrow><option value="' + UI_FIND_ALL + '">All PMOs</option>'
    + offices.map(p => '<option value="=' + ui_e(p.key) + '"' + (P0 && P0.key === p.key ? ' selected' : '') + '>' + ui_e(p.label) + '</option>').join('') + '</select></label>' : '';
  const { fys, fy } = ui_ptpFy(X, M);
  const seg = '<div class="seg" role="group" aria-label="Fiscal year">' + fys.map(f => '<button type="button" data-act="ptpfy" data-fy="' + f + '" data-fkey="ptpfy:' + f
    + '" aria-pressed="' + (fy === f ? 'true' : 'false') + '">' + SP.fyText(f) + '</button>').join('')
    + '<button type="button" data-act="ptpfy" data-fy="all" data-fkey="ptpfy:all" aria-pressed="' + (fy === null ? 'true' : 'false') + '">All</button></div>';
  const pairs = X.aps.map(a => { const [w0, w1] = ui_pullPair(a.startAt, a.nowAt); return ui_e(a.label) + ': the pull of ' + ui_e(w0 || 'an unknown date') + ' against the pull of ' + ui_e(w1 || 'an unknown date'); });
  const l2 = '<p class="l2">' + ui_e(SP.ptpHow(X)) + '</p>'
    + '<ul class="notes" id="uiPtpPulls">' + pairs.map(p => '<li>' + p + '</li>').join('') + '</ul>';
  const shown = '<p class="l3' + (X.shown.all ? '' : ' filtered') + '">' + ui_e(X.shown.text) + '</p>'
    + (P0 ? '<p class="l3 filtered" id="uiPtpPmoLine">' + ui_e(SP.ptpPmoLine(P0)) + '</p>' : '');
  const list = X.blocks.filter(b => fy === null || b.fy === fy);
  const T = list.reduce((t, b) => { for (const k of ['planYear', 'planToDate', 'actualToDate', 'obligated']) t[k] += b[k]; return t; }, { planYear: 0, planToDate: 0, actualToDate: 0, obligated: 0 });
  const thd = '<thead><tr class="hd"><th scope="col">Appropriation</th><th scope="col">FY</th><th scope="col" class="n">Plan for the year ($M)</th><th scope="col" class="n">Plan to date</th>'
    + '<th scope="col" class="n">Actual to date</th><th scope="col" class="n">Difference</th><th scope="col" class="n">% of plan to date</th><th scope="col" class="n">Obligated now</th>'
    + '<th scope="col" class="n">% of the year’s plan</th><th scope="col" class="n">OSD Goal %</th><th scope="col">Status</th></tr></thead>';
  const top = '<div class="tw"><table class="grid" id="uiPtpTop"><caption>Executed against the start-of-year plan' + (P0 ? ', ' + ui_e(P0.label) : '') + ' ($M)</caption>' + thd + '<tbody>' + ui_ptpTopRows(list) + '</tbody>'
    + '<tfoot><tr class="total" data-bk="total"><th scope="row" colspan="2">TOTAL' + (fy === null ? '' : ' ' + SP.fyText(fy)) + '</th>' + ui_m(T.planYear) + ui_m(T.planToDate) + ui_m(T.actualToDate) + ui_m(T.actualToDate - T.planToDate)
    + ui_p(T.planToDate ? T.actualToDate / T.planToDate : null) + ui_m(T.obligated) + ui_p(T.planYear ? T.obligated / T.planYear : null) + '<td></td><td></td></tr></tfoot></table></div>';
  const secs = list.map(b => ui_ptpBlock(b, M, X)).join('');
  return head + '<div class="ptpbar">' + pick + seg + '</div>' + l2 + shown + miss
    + (list.length ? top + secs : '<p class="none" id="uiPtpPmoNone">' + ui_e(P0 ? P0.label : '') + ' has nothing in ' + ui_e(fy === null ? 'any FY' : SP.fyText(fy)) + ' in either pull.</p>');
}
function ui_ptpBlock(b, M, X) {
  const cols = b.months.filter(m => m.id !== 'nodate' || m.plan || m.actual);
  // To date and Year (review, 9 Dec 2026: one Total column summed the year's plan, the actual of closed months and No date, and
  // the difference to date, three different spans under one word): To date is the closed months, as the first table's; Year is
  // every column, and an obligation dated in a month not yet closed is shown in its month, so the Year of Actual is obligated now
  const hd = '<tr class="hd"><th scope="col" class="lab">' + ui_e(b.apLabel) + ' ' + ui_e(SP.fyText(b.fy)) + '</th>' + cols.map(m => '<th scope="col" class="n">' + ui_e(m.label) + '</th>').join('')
    + '<th scope="col" class="n tot">To date</th><th scope="col" class="n tot">Year</th></tr>';
  const row = (lab, f, cell, tot, cls) => '<tr' + (cls ? ' class="' + cls + '"' : '') + ' data-r="' + f + '"><th scope="row" class="lab">' + ui_e(lab) + '</th>' + cols.map(m => cell(m[f])).join('') + tot + '</tr>';
  const pc = x => ui_p(x), two = (d, y) => ui_m(d, 'tot') + ui_m(y, 'tot'), none = '<td class="n tot"></td><td class="n tot"></td>';
  const months = '<div class="tw"><table class="grid ptpm" data-bk="' + ui_e(b.key) + '"><caption>By month ($M)</caption><thead>' + hd + '</thead><tbody>'
    + row('Plan (start of the year)', 'plan', c => ui_m(c), two(b.planToDate, b.planYear))
    + row('Actual (obligated)', 'actual', c => ui_m(c), two(b.actualToDate, b.obligated))
    + row('Difference', 'diff', c => ui_m(c), two(b.diffToDate, b.obligated - b.planYear))
    + row('Plan, cumulative', 'cumPlan', c => ui_m(c), none)
    + row('Actual, cumulative', 'cumActual', c => ui_m(c), none)
    + row('Plan, cumulative % of the year', 'cumPlanPct', pc, none)
    + row('Actual, cumulative % of the year', 'cumActualPct', pc, none)
    + row('OSD Goal %', 'goal', pc, none) + '</tbody></table></div>';
  const prow = (p, ipt) => '<tr' + (ipt ? ' class="ipt"' : '') + ' data-pmo="' + ui_e(p.key) + '"><th scope="row"' + (ipt ? ' class="ind"' : '') + '>' + ui_e(ipt ? 'IPT ' + p.label : p.label) + '</th>'
    + ui_m(p.planYear) + ui_m(p.planToDate) + ui_m(p.actualToDate) + ui_m(p.diffToDate) + ui_p(p.pctToDate) + ui_m(p.obligated) + ui_p(p.pctOfPlan) + '</tr>';
  const pmos = '<div class="tw"><table class="grid ptpp"><caption>By PMO, and IPT where the pull names one ($M)</caption><thead><tr class="hd"><th scope="col">PMO</th><th scope="col" class="n">Plan for the year</th>'
    + '<th scope="col" class="n">Plan to date</th><th scope="col" class="n">Actual to date</th><th scope="col" class="n">Difference</th><th scope="col" class="n">% of plan to date</th>'
    + '<th scope="col" class="n">Obligated now</th><th scope="col" class="n">% of the year’s plan</th></tr></thead><tbody>'
    + b.pmos.map(p => prow(p) + p.ipts.map(i => prow(i, true)).join('')).join('') + '</tbody></table></div>';
  const w = b.why, ok = c => c.want === c.got;
  const tile = (k, label, v, sign) => '<div class="chmv" data-k="' + k + '" data-c="' + v + '"><span>' + ui_e(label) + '</span><b>' + (sign && v > 0 ? '+' : '') + ui_e(SP.fmtMText(v)) + '</b></div>';
  const whyTiles = '<div class="chmvs">' + tile('start', 'Plan at the start of the year', w.start) + tile('added', 'New plan events', w.added, true) + tile('dropped', 'Dropped', -w.dropped, true)
    + tile('inPlace', 'Amounts changed in place', w.inPlace, true) + (w.unread ? tile('unread', 'Lines with a row that could not be read', w.unread, true) : '') + tile('now', 'Plan now', w.now)
    + tile('later', 'Moved later', w.later) + tile('earlier', 'Moved earlier', w.earlier) + '</div>'
    + '<p class="note ptpchk' + (ok(w.check) ? '' : ' bad') + '" data-want="' + w.check.want + '" data-got="' + w.check.got + '">' + ui_e(SP.ptpCheckText(w)) + '</p>';
  const wrow = p => '<tr data-pmo="' + ui_e(p.key) + '"><th scope="row">' + ui_e(p.label) + '</th>' + ui_m(p.start) + ui_m(p.added) + ui_m(-p.dropped) + ui_m(p.inPlace) + ui_m(p.unread)
    + ui_m(p.now) + ui_m(p.later) + ui_m(p.earlier) + '<td class="n">' + (ok(p.check) ? '✓' : '✗ ' + ui_e(SP.fmtMText(p.check.got))) + '</td></tr>';
  const whyPmo = '<div class="tw"><table class="grid ptpw"><caption>Why it differs, by PMO ($M)</caption><thead><tr class="hd"><th scope="col">PMO</th><th scope="col" class="n">Plan at start</th>'
    + '<th scope="col" class="n">New</th><th scope="col" class="n">Dropped</th><th scope="col" class="n">Changed in place</th><th scope="col" class="n">Unreadable lines</th><th scope="col" class="n">Plan now</th>'
    + '<th scope="col" class="n">Moved later</th><th scope="col" class="n">Moved earlier</th><th scope="col" class="n">Adds up</th></tr></thead><tbody>' + w.byPmo.map(wrow).join('') + '</tbody></table></div>';
  const kind = SP.ptpKind;
  const lines = w.top.length ? '<div class="tw"><table class="grid ptpl"><caption>The largest changes since the start of the year ($M)</caption><thead><tr class="hd"><th scope="col">Requirement</th><th scope="col">PMO</th>'
    + '<th scope="col">Plan event</th><th scope="col">What changed</th><th scope="col" class="n">Start of year</th><th scope="col" class="n">Now</th><th scope="col" class="n">Change</th></tr></thead><tbody>'
    + w.top.map(l => '<tr><th scope="row">' + ui_e(l.title) + '</th><td>' + ui_e(l.pmo) + '</td><td>' + ui_e(l.pe) + '</td><td>' + ui_e(kind(l)) + '</td>' + ui_m(l.before) + ui_m(l.after) + ui_m(l.change) + '</tr>').join('')
    + '</tbody>' + (w.restN ? '<tfoot><tr><th scope="row" colspan="7">And ' + SP.fmtInt(w.restN) + ' more' + (ui_vo() ? '' : ui_e(SP.ptpMore(X))) + '</th></tr></tfoot>' : '') + '</table></div>'
    : '<p class="cardnote">No line changed since the start of the year.</p>';
  // §84 the block as a slide picture: its months and its line of the first table (SP.blockCanvas with opt.ptp)
  const pi = ui.reg.ptp.push(b) - 1, pn = SP.pictureName(b, { ptp: true });
  const pics = '<div class="slidebtns"><button type="button" data-act="ptppic" data-w="copy" data-i="' + pi + '" data-fkey="ptpcp:' + ui_e(b.key) + '" aria-label="Copy picture of ' + ui_e(pn) + '">Copy picture</button>'
    + '<button type="button" data-act="ptppic" data-w="save" data-i="' + pi + '" data-fkey="ptpsp:' + ui_e(b.key) + '" aria-label="Save picture of ' + ui_e(pn) + '">Save picture</button></div>';
  return '<section class="ptpblk" data-bk="' + ui_e(b.key) + '"><h3 class="bar">' + ui_e(b.apLabel) + ' ' + ui_e(SP.fyText(b.fy)) + ': plan against actual' + (b.pmo ? ' · ' + ui_e(b.pmo.label) : '') + '</h3>' + pics + months + pmos
    + '<h4 class="sub">Why it differs</h4><p class="note">' + ui_e(SP.ptpWhyNote(X)) + '</p>'
    + (SP.ptpMovedText(b) ? '<p class="note ptpmv">' + ui_e(SP.ptpMovedText(b)) + '</p>' : '')
    + whyTiles + whyPmo + lines + '</section>';
}
function ui_pictureName(b) { return b.apLabel + ' ' + SP.fyText(b.fy) + '.png'; }
function ui_vSlides(M) {
  const R = ui.reg;
  const out = ['<h2 class="title">Slide Snapshots - picture-ready blocks for PowerPoint</h2>',
    '<p class="l2">Each block is sized for a 13.33 in x 4.5 in slide region. <strong>Copy picture</strong> puts a block on the clipboard;'
    + ' <strong>Save picture</strong> saves it as a PNG. The picture runs from the block’s title through OSD Status' + (SP.PMO_PICTURES === false ? '.' : ', and carries no CUI marking: the slide it goes on is marked.') + '</p>',
    SP.PMO_PICTURES === false ? '' : '<p class="note" id="uiPmoPicNote">Each PMO’s blocks have the same two buttons on <button type="button" class="tg" data-act="view" data-v="pmos" data-fkey="slides:pmos">PMO spend plan</button>;'
    + ' Save all pictures holds them too, in a folder named By PMO.</p>',
    '<p class="l3' + (M.shown.all ? '' : ' filtered') + '">' + ui_e(M.shown.text) + '</p>',
    // rule 6 (§14.3): with a BAE report loaded the Summary's Approved is the report's, and a block here still adds up the
    // plan; said once, so a slide's Total is not taken for a figure that disagrees with the Summary. The Slide Snapshots
    // sheet says it in the same words (SP.SLIDES_PLAN_NOTE, review P4-6)
    ui_rep(M) ? '<p class="note bae-plan">' + ui_e(SP.SLIDES_PLAN_NOTE) + '</p>' : '',
    '<p class="acts"><button type="button" data-act="zip" data-fkey="zip">Save all pictures (.zip)</button></p>'];
  if (!M.blocks.length) out.push('<p class="none">No appropriation and FY has rows to show.</p>');
  M.blocks.forEach((b, i) => {
    R.blocks[i] = b;
    const name = b.apLabel + ' ' + SP.fyText(b.fy);
    out.push('<section class="slide" aria-label="' + ui_e(name) + '">'
      + '<div class="slidebtns"><button type="button" data-act="copypic" data-b="' + i + '" data-fkey="cp:' + i + '" aria-label="Copy picture of ' + ui_e(name) + '">Copy picture</button>'
      + '<button type="button" data-act="savepic" data-b="' + i + '" data-fkey="sp:' + i + '" aria-label="Save picture of ' + ui_e(name) + '">Save picture</button></div>'
      + '<div class="bar">' + ui_e(name) + ' - Spend Plan (PMO Summary, slide-ready)</div>'
      + '<div class="tw"><table class="grid blk"><thead>' + ui_hdr(M, 'PMO') + '</thead><tbody>'
      + b.pmoRows.map(p => ui_colsRow(M, ui_e(p.label), p.cols, p.total, 'pmo')).join('')
      + '<tr class="spacer"><td colspan="' + ui_ncols(M) + '"></td></tr>' + ui_band(M, b) + '</tbody></table></div>'
      + ui_naLines(M, b.na) + '</section>');
  });
  return out.join('');
}

// ---------------------------------------------------------------------------------------------------------------
// UNFUNDED (UFR) (CONTRACT §37): the unfunded list, under Tools (§76). The pickers and the Find box narrow the list, and the
// tiles, the two charts and the total follow; the filter bar's services apply as on every view. Amounts are $K, as the tracker
// is kept. Nothing here changes the plan: the list is imported in Settings (§39).
function ui_ufrData(M, F) {
  const P = ui_pubState(), U = ui.ufr;
  // §68 Rack & Stack asks for one appropriation and year, every PMO, whatever the list's own pickers hold
  if (F) { const X = SP.ufrView(ui_pubModel(M), ui_view(), P.ufrAll, P.pub, ui_settings(), F); X.rank = P.rank; X.mand = P.mand; X.ed = P.ed; return X; }
  const mk = () => { const X = SP.ufrView(ui_pubModel(M), ui_view(), P.ufrAll, P.pub, ui_settings(), U); X.rank = P.rank; X.mand = P.mand; X.ed = P.ed; return X; };
  // §57 Show is offered only while the Mandatory lines are listed: with the switch off it is taken off
  if (U.kind && !(P.mand && P.mand.on)) U.kind = null;
  const V = mk();
  // a choice the list no longer holds (another tracker was loaded) is taken off, never left hiding every line
  const has = (list, v) => v === null || list.some(p => p[0] === v);
  if (!has(V.picks.pmos, U.pmo) || !has(V.picks.aps, U.ap) || !has(V.picks.fys, U.fy) || !has(V.picks.statuses, U.status)) {
    if (!has(V.picks.pmos, U.pmo)) U.pmo = null;
    if (!has(V.picks.aps, U.ap)) U.ap = null;
    if (!has(V.picks.fys, U.fy)) U.fy = null;
    if (!has(V.picks.statuses, U.status)) U.status = null;
    return mk();
  }
  return V;
}
function ui_k(c) { return '<td class="n" data-c="' + c + '">' + ui_e(SP.fmtK(c)) + '</td>'; }
function ui_ufrBody(M, V) {
  const U = ui.ufr, K = c => '$' + (SP.fmtK(c) === '-' ? '0' : SP.fmtK(c)) + 'K';
  const tile = ui_tile;
  const req = n => SP.fmtInt(n) + (n === 1 ? ' requirement' : ' requirements');
  const lns = n => SP.fmtInt(n) + (n === 1 ? ' line' : ' lines'), mn = V.lines.filter(l => l.mand).length;   // §67 the Mandatory lines of their own (a combined line is the tracker's)
  const bars = (id, head, items) => ui_bars(id, head, items, SP.fmtK, 'Nothing unfunded.');
  if (!V.n) return '<p class="none" id="uiUfrNone">No unfunded requirement matches. Clear filters shows the whole list.'
    + (V.tiles.mand.hidden ? ' The Mandatory switch in Lanes hides ' + SP.fmtInt(V.tiles.mand.hidden) + (V.tiles.mand.hidden === 1 ? ' Mandatory line.' : ' Mandatory lines.') : '') + '</p>';
  const cols = 10 + V.svc.length;
  let zebra = 0;
  // §43 the keeper ranks the list here, 1 to N within an appropriation and fiscal year; a view-only copy shows the ranks
  const edit = !ui_vo() && ui_fn('setUfrRank') && ui_fn('ufrMove'), RK = V.rank || { groups: {}, flags: [] };
  ui.reg.ufr = [];
  // §49 the keeper drags a line by its title to another place in its appropriation and year (no arrow buttons); a line's row
  // carries a ui.reg.ord entry of kind 'ufr', so the drag and Alt with an up or down arrow are §46's own
  const ordOf = (l, gk) => { if (!edit) return -1; const G = RK.groups[gk], keys = G && G.order ? G.order : [];
    if (keys.length < 2 || !keys.includes(l.rk)) return -1;
    const o = ui.reg.ord.length; ui.reg.ord.push({ kind: 'ufr', slot: gk, key: l.rk, keys, ufr: ui.reg.ufr[ui.reg.ufr.length - 1], label: l.title || '(no title)' }); return o; };
  // §49 a Mandatory line's Exec ready? and SFCB action, set by the keeper (the CCaR pull carries neither)
  ui.reg.ufrMand = []; ui.reg.ufrEd = [];
  const mandCell = (l, f) => {
    // §74 a tracker line, or one the keeper added, is set through its §69 edit, so a new import keeps the keeper's pick
    if (edit && !l.mand && ui_edCan()) { const j = ui_edReg(l); if (j >= 0) return ui_ufrPick(f === 'exec' ? 'ufrlx' : 'ufrls', j, l, f, f === 'exec' ? 'uexec' : '', '\u2014'); }
    if (!(edit && l.mand && ui_fn('setUfrMandStatus') && ui_fn('ufrMandKey'))) return '<td' + (f === 'exec' ? ' class="uexec"' : '') + '>' + ui_e(l[f]) + '</td>';
    const i = ui.reg.ufrMand.length;
    ui.reg.ufrMand.push({ key: SP.ufrMandKey(l), title: l.title || '(no title)' });
    return ui_ufrPick(f === 'exec' ? 'ufrmx' : 'ufrms', i, l, f, f === 'exec' ? 'uexec' : '', '\u2014');
  };
  const rankCell = (l, gk, n) => {
    if (!edit) return '<td class="urank">' + ui_e(l.rank) + '</td>';
    const i = ui.reg.ufr.length;
    ui.reg.ufr.push({ gk, rk: l.rk, title: l.title || '(no title)', rank: l.rank, n });
    return '<td class="urank"><span class="urkw"><input type="number" class="urk" min="1" max="' + n + '" step="1" value="' + ui_e(l.rank) + '" data-act="ufrrank" data-i="' + i + '" data-fkey="ufrrank:' + ui_e(l.id)
      + '" aria-label="Rank of ' + ui_e(l.title || '(no title)') + ', 1 to ' + n + '"></span>'
      + (l.rankNew ? '<span class="fsub urkf">not ranked by you</span>' : '') + '</td>';
  };
  // with a BAE report loaded, the CCaR figure is named CCaR plan, as What changed names it (review P4-2, I15): Approved is
  // then the report's on the Summary
  const apw = ui_rep(M) ? 'CCaR plan' : 'Approved';
  const rows = V.groups.map(g => { const gk = g.ap + '|' + g.fy, G = RK.groups[gk] || { n: g.lines.length, mine: false };
    // how many lines the group holds and whose ranks these are (review I37): 1 to N runs across every PMO of the appropriation and
    // year, so a PMO picked shows gaps; a group the keeper has not ranked keeps the tracker's own numbers, which may skip
    const nAll = G.n, nShown = g.lines.length;
    return '<tr class="ugrp"><th colspan="' + cols + '" scope="colgroup">' + ui_e(g.apLabel) + ' ' + SP.fyText(g.fy)
      + ' <span class="ugn">· ' + SP.fmtInt(nAll) + (nAll === 1 ? ' line' : ' lines') + (nShown < nAll ? ' (' + SP.fmtInt(nShown) + ' shown)' : '') + ', '
      + (G.mine ? 'ranked 1 to ' + SP.fmtInt(nAll) + ' across every PMO' + (edit ? '' : ' by the file’s keeper') : 'in the UFR tracker’s ranks') + '</span>'
      + (edit && G.mine ? ' <span class="urkm">in your ranking</span> <button type="button" class="urkreset" data-act="ufrreset" data-g="' + ui_e(gk) + '" data-fkey="ufrreset:' + ui_e(gk) + '">Use the tracker’s ranks</button>' : '')
      + '</th></tr>' + g.lines.map(l => {
    const open = U.open === l.id, alt = (zebra++ % 2) ? ' alt' : '';
    const rc = rankCell(l, gk, G.n), oi = ordOf(l, gk);
    return '<tr class="' + (open ? 'cur' : alt.trim()) + (l.mand ? ' umand' : l.both ? ' uboth' : '') + (oi >= 0 ? ' mv' : '') + '" data-ufr="' + ui_e(l.id) + '"' + (oi >= 0 ? ' data-o="' + oi + '"' : '') + '>' + rc + '<th scope="row" class="lab"' + (oi >= 0 ? ' title="Drag to move it to another rank; Alt with an up or down arrow moves it too"' : '') + '><button type="button" class="tg" data-act="ufropen" data-k="' + ui_e(l.id)
      + '" data-fkey="ufropen:' + ui_e(l.id) + '" aria-expanded="' + (open ? 'true' : 'false') + '">' + ui_e(l.title || '(no title)') + '</button>'
      + (l.added ? ' <span class="utag unew">New</span>' : l.edited && l.edited.length ? ' <span class="utag ued">Edited</span>' : '')
      + (l.both ? '<span class="fsub ubn"><b>+ Mandatory</b> ' + (l.parts.length === 1 ? '“' + ui_e(l.parts[0].title || '(no title)') + '”' : SP.fmtInt(l.parts.length) + ' plan events') + '</span>'
        : l.pend && l.pend.length ? '<span class="fsub ubn">Pair to confirm with ' + (l.mand ? 'the tracker line' : 'a Mandatory plan event') + ' (above)</span>' : '')
      + '</th><td class="uccar">' + (l.ccar ? ui_e(l.ccar) : '<span class="fsub">none</span>') + '</td>'
      + '<td><span class="usw" style="background:' + SP.publishColor(l.pmoKey, false) + '" aria-hidden="true"></span>' + ui_e(l.pmoLabel) + '</td>'
      + l.amt.map(ui_k).join('') + '<td class="n utot" data-c="' + l.sum + '">' + ui_e(SP.fmtK(l.sum)) + (l.both ? '<span class="usplit">tracker ' + ui_e(SP.fmtK(l.sum - l.mandSum)) + ' · Mand ' + ui_e(SP.fmtK(l.mandSum)) + '</span>' : '') + '</td><td>' + ui_e(l.status) + (l.both ? ' <span class="ubtag">+ Mandatory</span>' : '') + '</td>' + mandCell(l, 'exec') + mandCell(l, 'sfcb')
      + (l.plan ? ui_k(l.plan.approved) : '<td class="n uonly">Unfunded only</td>') + '</tr>'
      // the words sit in a box held to the list's visible width on a phone (review I31), so the sentence wraps on screen
      + (open ? '<tr class="cur udetail"><td></td><td colspan="' + (cols - 1) + '"><div class="udet">'
        + (l.both ? '<p class="ubdet"><strong>One line for the tracker’s shortfall and Mandatory funding not received:</strong> the tracker’s ' + ui_e(K(l.sum - l.mandSum)) + ' beyond Mandatory, plus '
          + l.parts.map(p => '“' + ui_e(p.title || '(no title)') + '” ' + ui_e(K(p.total))).join(', ') + ' on Mandatory budgets in the CCaR pull. The Mandatory switch in Lanes, off, leaves the tracker’s part alone.</p>' : '')
        + (l.mand
        ? '<strong>A Mandatory plan event in the CCaR pull</strong>' + (l.record ? ', of ' + ui_e(l.record) : '') + ': ' + ui_e(K(l.sum)) + ' on Mandatory budgets in ' + ui_e(g.apLabel) + ' ' + SP.fyText(g.fy)
          + (l.plan && l.plan.obligated ? ', ' + ui_e(K(l.plan.obligated)) + ' of it marked awarded' : '') + '. It is listed here as unfunded because Mandatory funding has not been received. The spend plan pages and the PDFs still count it as Approved.'
        : l.plan
        ? '<strong>In the spend plan (' + ui_e(g.apLabel) + ' ' + SP.fyText(g.fy) + '):</strong> ' + apw + ' ' + ui_e(K(l.plan.approved)) + ' · Obligated ' + ui_e(K(l.plan.obligated)) + ' · Remaining ' + ui_e(K(l.plan.approved - l.plan.obligated))
          + ' · <strong>Required ' + ui_e(K(l.plan.approved + l.sum)) + '</strong> (' + apw + ' + this unfunded ' + ui_e(K(l.sum)) + ') · Delta (' + ui_e(SP.fmtK(l.sum) === '-' ? '0' : SP.fmtK(l.sum)) + ')'
        : '<strong>Not in the spend plan:</strong> no plan event in ' + ui_e(g.apLabel) + ' ' + SP.fyText(g.fy) + ' carries this CCaR record' + (l.prime ? '' : ' under ' + ui_e(l.pmoLabel)) + ', so Approved is $0 and Required is this unfunded ' + ui_e(K(l.sum)) + '.')
        // a line with no plan event has no requirement to open (review I14: the button landed on "No requirement matches"); the
        // words above already say it is not in the spend plan. The button names the line's own appropriation and year.
        + (() => { const ei = ui_edReg(l); return ei < 0 ? '' : '<div class="acts uedacts"><button type="button" data-act="ufredit" data-i="' + ei + '" data-fkey="ufredit:' + ui_e(l.id) + '">Edit or delete this line</button>'
          + (l.added ? '<span class="cardnote">A line you added' + (l.editAt ? ' (' + ui_e(String(l.editAt).slice(0, 10)) + ')' : '') + '.</span>' : l.edited && l.edited.length ? '<span class="cardnote">Edited by you: ' + ui_e(l.edited.map(k => ({ title: 'title', ccar: 'CCaR record', pmo: 'PMO', cents: 'amounts' })[k]).join(', ')) + '. The tracker has “' + ui_e(l.trk0.title) + '”.</span>' : '') + '</div>'; })()
        + (l.ccar && (l.plan || l.mand) ? '<div class="acts"><button type="button" data-act="reqfind" data-q="' + ui_e(l.ccar) + '" data-ap="' + ui_e(g.ap) + '" data-fy="' + ui_e(g.fy) + '" data-fkey="ufrreq:' + ui_e(l.id) + '">Open this requirement</button>'
          + (l.prime ? '<span class="cardnote">A prime contract: its spend plan figures are over every PMO.</span>' : '') + '</div>' : '') + '</div></td></tr>' : '');
  }).join('')
    // §49 the group's own totals, by service and in all, under its last line
    + '<tr class="band usub"><th colspan="4" scope="row">Subtotal, ' + ui_e(g.apLabel) + ' ' + SP.fyText(g.fy) + (nShown < nAll ? ' (the lines shown)' : '') + '</th>'
    + V.svc.map((_, k) => ui_k(g.lines.reduce((n, l) => n + l.amt[k], 0))).join('') + ui_k(g.lines.reduce((n, l) => n + l.sum, 0)) + '<td colspan="4"></td></tr>'; }).join('');
  // the disconnects between the keeper's ranking and the tracker (§43), for the keeper only
  const gone = Object.keys(RK.groups).reduce((n, k) => n + (RK.groups[k].gone || 0), 0);
  const chk = edit && RK.flags.length ? '<section class="card urankchk" id="uiUfrRankChk"><h3>Your ranking: to check (' + RK.flags.length + ')</h3><ul class="speclist">' + RK.flags.map(f => '<li>' + ui_e(f) + '</li>').join('') + '</ul>'
    + (gone ? '<p class="acts"><button type="button" data-act="ufrforget" data-fkey="ufrforget">Take the ' + SP.fmtInt(gone) + ' line' + (gone === 1 ? '' : 's') + ' no longer on the tracker out of your ranking</button></p>' : '') + '</section>' : '';
  return '<div class="tiles' + (V.mand && V.mand.on ? ' tiles5' : '') + '">'
    // with §45's Mandatory plan events listed, the count is of lines, and says how many of each (review I83): a Mandatory
    // line is a plan event, not a requirement the tracker or the PDFs count
    + tile('sum', 'Total unfunded', ui_e(K(V.tiles.sum)), (mn ? lns(V.tiles.n) + ' (' + req(V.tiles.n - mn) + ' on the tracker, ' + SP.fmtInt(mn) + (mn === 1 ? ' Mandatory plan event)' : ' Mandatory plan events)') : req(V.tiles.n))
      + ', ' + SP.fmtInt(V.tiles.aps) + (V.tiles.aps === 1 ? ' appropriation' : ' appropriations'), V.tiles.sum)
    + tile('exec', 'Exec ready', ui_e(K(V.tiles.exec.sum)), SP.fmtInt(V.tiles.exec.n) + ' of ' + (mn ? lns(V.tiles.n) : req(V.tiles.n)), V.tiles.exec.sum)
    + tile('sfcb', 'SFCB approved', ui_e(K(V.tiles.sfcb.sum)), req(V.tiles.sfcb.n), V.tiles.sfcb.sum)
    + tile('only', 'Not in the spend plan', SP.fmtInt(V.tiles.only), 'unfunded only: no plan event yet', V.tiles.only)
    + (V.mand && V.mand.on ? (V.tiles.mand.hidden && !V.tiles.mand.n ? tile('mand', 'Mandatory, not received', 'Hidden', 'by the Mandatory switch in Lanes: ' + SP.fmtInt(V.tiles.mand.hidden) + (V.tiles.mand.hidden === 1 ? ' plan event' : ' plan events'))
      : tile('mand', 'Mandatory, not received', ui_e(K(V.tiles.mand.sum)), SP.fmtInt(V.tiles.mand.n) + (V.tiles.mand.n === 1 ? ' plan event' : ' plan events') + ' from the CCaR pull' + (V.tiles.mand.combined ? ', ' + SP.fmtInt(V.tiles.mand.combined) + ' combined with the tracker' : ''), V.tiles.mand.sum)) : '')
    + '</div><div class="pmotwo">' + bars('pmo', 'Unfunded by PMO ($K)', V.byPmo) + bars('svc', 'Unfunded by service ($K)', V.bySvc) + '</div>'
    + chk + ui_listHead('ufr', 'Every unfunded requirement, by rank', V.n)
    + (edit ? '<p class="cardnote" id="uiUfrRankHow">Drag a line by its title, or type a rank, to put a list in your own order, 1 to N within its appropriation and fiscal year. Your order is used in place of the tracker’s, here, on the PDFs and in a view-only copy, '
      + 'and is kept when a tracker is imported again: a line is known by its CCaR record and its title together, and everything else about it is the tracker’s.'
      + (V.mand && V.mand.on ? ' You set Exec ready? and SFCB Action here on any line; they are kept the same way.' : '') + '</p>' : '')
    + (V.lines.some(l => l.mand) ? '<p class="ukey" id="uiUfrKey"><span class="ukeybar" aria-hidden="true"></span>Mandatory plan event from the CCaR pull, not yet received (its Funding status reads Mandatory)</p>' : '')
    + '<div class="fsheet tw"><table class="grid findt ufrt" id="uiUfrT"><thead><tr class="hd"><th scope="col">Rank</th><th scope="col" class="lab">Requirement</th><th scope="col">CCaR Record</th><th scope="col">PMO</th>'
    + V.svc.map(x => '<th scope="col" class="n">' + ui_e(x.label) + '</th>').join('') + '<th scope="col" class="n">Total ($K)</th><th scope="col">Funding status</th><th scope="col">Exec ready?</th><th scope="col">SFCB Action</th>'
    + '<th scope="col" class="n">Approved in plan ($K)</th></tr></thead><tbody>' + rows
    + '<tr class="band utotal"><th colspan="4" scope="row">Total unfunded' + (V.groups.length > 1 ? ', every list shown' : '') + '</th>' + V.total.amt.map(ui_k).join('') + ui_k(V.total.sum) + '<td colspan="4"></td></tr></tbody></table></div>'

    + '<p class="cardnote findnote">Figures are $K, as on the UFR tracker. The filter bar above (its services; its lanes for the Mandatory lines only; its boxes) narrows the list and every total. Press a requirement to see it beside its spend plan. '
    + 'A rank is the line’s place in its whole appropriation and fiscal year, across every PMO, so a PMO picked shows gaps in the numbers. '
    + 'Approved in plan is the CCaR amount in that record’s plan events' + (V.skipped ? '; ' + SP.fmtInt(V.skipped) + ' line' + (V.skipped === 1 ? ' is' : 's are') + ' not shown, of a year APEX shows no figures for' : '') + '.</p>';
}
// §67 the tracker lines a Mandatory plan event was combined into, the pairs waiting for the keeper's answer (Combine or Keep
// separate), and the pairs the keeper kept apart (Combine instead). Each answer is the keeper's, kept by the pair.
function ui_ufrPairsHtml(m, edit) {
  const cb = m.combined || [], pd = m.pairs || [], ap = m.apart || [];
  if (!cb.length && !pd.length && !ap.length) return '';
  const can = edit && !ui_vo() && ui_fn('setUfrPair');
  ui.reg.ufrPair = [];
  const where = x => SP.apLabel(x.ap) + ' ' + SP.fyText(x.fy);
  const btn = (x, v, label, cls) => { if (!can) return ''; const i = ui.reg.ufrPair.length; ui.reg.ufrPair.push({ key: x.key, v, x });
    return '<button type="button" class="' + cls + '" data-act="ufrpair" data-i="' + i + '" data-fkey="ufrpair:' + ui_e(x.key) + ':' + v + '">' + label + '</button>'; };
  const pair = (x, btns) => '<li class="upair"><span class="upt"><b>' + ui_e(x.ccar) + '</b> (' + ui_e(where(x)) + '): tracker “' + ui_e(x.trk) + '” and Mandatory “' + ui_e(x.mand) + '”</span>' + btns + '</li>';
  return (cb.length ? '<h4 class="sub">Combined with the tracker (' + cb.length + ')</h4><p class="cardnote" id="uiUfrComb">' + cb.map(x => ui_e(x.title || '(no title)') + ' (' + ui_e(x.ccar) + (x.n > 1 ? ', ' + x.n + ' plan events' : '') + ')').join(' · ') + '. Each is one line below.</p>' : '')
    + (pd.length ? '<h4 class="sub">Pairs to confirm (' + pd.length + ')</h4><p class="cardnote">Same CCaR record, and the titles do not match word for word. Until you answer, both are listed as they are.</p><ul class="speclist upairs" id="uiUfrPairs">'
      + pd.map(x => pair(x, btn(x, 'y', 'Combine', 'upy') + btn(x, 'n', 'Keep separate', 'upn'))).join('') + '</ul>' : '')
    + (ap.length ? '<h4 class="sub">Kept separate by you (' + ap.length + ')</h4><ul class="speclist upairs" id="uiUfrApart">' + ap.map(x => pair(x, btn(x, '', 'Combine instead', 'upn'))).join('') + '</ul>' : '');
}
// §45 the Mandatory switch. The keeper turns it on or off; a view-only copy made with it on says so and cannot change it.
function ui_ufrMandCard(V, vo) {
  const m = V.mand || { on: false, avail: 0, availCents: 0, overlap: [], combined: [], pairs: [], apart: [] };
  const K = c => '$' + (SP.fmtK(c) === '-' ? '0' : SP.fmtK(c)) + 'K', ev = n => SP.fmtInt(n) + (n === 1 ? ' plan event' : ' plan events');
  if (vo) return m.on ? '<section class="card umandcard" id="uiUfrMand"><p class="umandsay"><strong>Mandatory funding not received.</strong> The ' + ev(m.n) + ' on Mandatory budgets in the whole CCaR pull (' + ui_e(K(m.cents))
    + ') are listed below as unfunded, each marked <span class="ukeybar" aria-hidden="true"></span> by a bar at its left edge and Mandatory in its Funding status; the Mandatory, not received tile counts those the filter bar shows. The spend plan pages still count that money as Approved.</p></section>' : '';
  if (!m.avail && !m.on) return '';
  return '<section class="card umandcard" id="uiUfrMand"><label class="chk umandsw"><input type="checkbox" data-act="ufrmand" data-fkey="ufrmand"' + (m.on ? ' checked' : '') + '> Mandatory funding not received: list Mandatory plan events as unfunded</label>'
    + '<p class="cardnote">' + (m.on ? 'On: the ' : 'Off: the list is the UFR tracker alone. On, the ') + ev(m.avail) + ' on Mandatory budgets in the ' + (m.on ? 'whole ' : '') + 'CCaR pull (' + ui_e(K(m.availCents)) + ') '
    + (m.on ? 'are' : 'would be') + ' listed below as unfunded, one line a plan event, marked <span class="ukeybar" aria-hidden="true"></span> by a bar at its left edge and Mandatory in its Funding status' + (m.on ? '; the Mandatory, not received tile counts those the filter bar shows' : '') + '. This affects the Unfunded page only: the spend plan pages and the PDFs still count Mandatory as Approved. A view-only copy made with this on shows them too.</p>'
    + (m.on ? ui_ufrPairsHtml(m, true) : '') + '</section>';
}
// §68 RACK & STACK (Brad, 2 Dec 2026, for the SFWG's rack and stack: "a button within the Unfunded area for me to click",
// "I also need to see all the US Services amounts", "make sure ... words are not wrapping or numbers are not wrapping").
// The keeper's working copy only: a view-only copy has neither the button nor the view. One appropriation and fiscal year at
// a time, every PMO, in rank order; the left menu folds away for room. A move here is the same ranking (§43) the full list,
// the PDFs and a view-only copy use: the view adds no ranking of its own, and nothing it shows is saved but the ranking.
function ui_rsCan() { return !ui_vo() && ui_fn('setUfrRank') && ui_fn('ufrMove'); }
function ui_rsOn() { return !!(ui.rs.on && ui_rsCan()); }
// §70 Rack & Stack is on screen: on the Unfunded page, or as SFWG mode's second tab
function ui_rsLive() { return ui_rsOn() || (ui.view === 'sfwg' && ui.sfwg.tab === 'ufr' && ui_rsCan()); }
// the PMO's letters, for room: "Product Support Management (PSM)" -> "PSM"; a name with none is shown whole
function ui_rsPmo(label) { const m = /\(([^()]{1,12})\)\s*$/.exec(String(label || '')); return m ? m[1] : String(label || ''); }
// the appropriation and year Rack & Stack shows: the one picked, else the list's own picker's, else the first that has lines;
// the year the one picked if that appropriation has it, else the plan's execution year, else its first
function ui_rsPick(M, S) {
  const all = ui_ufrData(M, { pmo: null, ap: null, fy: null, status: null, kind: null, q: '' });
  // §70 in SFWG mode the appropriation and year are SFWG mode's, whether or not the list has a line there
  if (S) { ui.rs.ap = S.ap; ui.rs.fy = S.fy; return { all, aps: all.picks.aps, ap: S.ap, fys: [S.fy], fy: S.fy }; }
  const aps = all.picks.aps.map(a => a[0]);
  const ap = aps.includes(ui.rs.ap) ? ui.rs.ap : aps.includes(ui.ufr.ap) ? ui.ufr.ap : (aps[0] || null);
  const fys = [...new Set(all.lines.filter(l => l.ap === ap).map(l => String(l.fy)))].sort((a, b) => Number(a) - Number(b));
  const E = M && M.E ? String(M.E) : '';
  const fy = fys.includes(String(ui.rs.fy)) ? String(ui.rs.fy) : fys.includes(String(ui.ufr.fy)) ? String(ui.ufr.fy) : fys.includes(E) ? E : (fys[0] || null);
  ui.rs.ap = ap; ui.rs.fy = fy;
  return { all, aps: all.picks.aps, ap, fys, fy };
}
// the strip's four figures: Approved in the spend plan (the Summary's row for that appropriation and year), and the unfunded
// split three ways. A combined line (§67) is the tracker's part and its Mandatory part; nothing is counted twice.
function ui_rsStrip(lines, approved) {
  let trk = 0, mand = 0;
  for (const l of lines) { if (l.mand) mand += l.sum; else if (l.both) { trk += l.sum - l.mandSum; mand += l.mandSum; } else trk += l.sum; }
  return { approved: Number.isSafeInteger(approved) ? approved : null, trk, mand, total: trk + mand, n: lines.length };
};
function ui_vRackStack(M, SF) {
  const P = ui_rsPick(M, SF), U = ui.rs;
  const V = P.ap && P.fy ? ui_ufrData(M, { pmo: null, ap: P.ap, fy: P.fy, status: null, kind: null, q: '' }) : null;
  const g = V && V.groups[0], gk = P.ap + '|' + P.fy, RK = (V && V.rank) || { groups: {} }, G = RK.groups[gk] || { order: [], n: g ? g.lines.length : 0, mine: false };
  const apLabel = (P.aps.find(a => a[0] === P.ap) || [P.ap, SP.apLabel(P.ap)])[1], where = apLabel + ' ' + SP.fyText(P.fy);
  const K = c => '$' + (SP.fmtK(c) === '-' ? '0' : SP.fmtK(c)) + 'K';
  const row = M && M.summary && Array.isArray(M.summary.rows) ? M.summary.rows.find(r => r.ap === P.ap && String(r.fy) === String(P.fy)) : null;
  const lines = g ? g.lines : [], S = ui_rsStrip(lines, row ? row.approved : null);
  let head = '<div class="ovhead rshead"><h2 class="ovtitle">Unfunded requirements (UFR)</h2><span class="grow"></span>'
    + '<button type="button" class="rsbtn" data-act="rs" data-v="off" data-fkey="rs:on" aria-pressed="true">Rack &amp; Stack <span class="rson">ON</span></button>'
    + (ui_edCan() ? '<button type="button" class="uaddbtn" data-act="ufradd" data-v="rs" data-fkey="ufradd:rs" id="uiRsAdd">＋ Add a line</button>' : '')
    + '<button type="button" class="rsback" data-act="rs" data-v="off" data-fkey="rs:back">Back to the full list</button></div>'
    + '<p class="cardnote rsnote" id="uiRsHow">Rack &amp; Stack: one appropriation and year at a time, every PMO, in rank order. Drag a line by its ⠿, type a rank, or use ▲ ▼ Top. Each move is the same ranking as the full list, the PDFs and a view-only copy.</p>'
    + '<div class="findbar rsbar"><span class="seg" role="group" aria-label="Appropriation">' + P.aps.map(([v, w]) => '<button type="button" data-act="rsap" data-v="' + ui_e(v) + '" data-fkey="rsap:' + ui_e(v) + '" aria-pressed="' + (v === P.ap ? 'true' : 'false') + '">' + ui_e(w) + '</button>').join('') + '</span>'
    + '<label class="rsfy">Fiscal year <select data-act="rsfy" data-fkey="rsfy">' + P.fys.map(y => '<option value="' + ui_e(y) + '"' + (y === P.fy ? ' selected' : '') + '>' + ui_e(SP.fyText(y)) + '</option>').join('') + '</select></label></div>' + ui_edFormHtml(M);
  // §70 inside SFWG mode its own bar picks the appropriation and year, and nothing here leaves the mode
  const headS = '<div class="ovhead rshead sfrs"><span class="grow"></span>' + (ui_edCan() ? '<button type="button" class="uaddbtn" data-act="ufradd" data-v="rs" data-fkey="ufradd:rs" id="uiRsAdd">＋ Add a line</button>' : '') + '</div>'
    + '<p class="cardnote rsnote" id="uiRsHow">Rack &amp; Stack: every PMO, in rank order. Drag a line by its ⠿, type a rank, or use ▲ ▼ Top. Each move is the same ranking as the Unfunded page, the PDFs and a view-only copy.</p>' + ui_edFormHtml(M);
  if (SF) head = headS;
  if (!g) return head + '<p class="none" id="uiRsNone">No unfunded line in ' + ui_e(where) + '.</p>';
  const tile = (cls, label, v, sub) => '<div class="rsc ' + cls + '"><div class="rsl">' + label + '</div><div class="rsv">' + v + '</div><div class="rss">' + sub + '</div></div>';
  const strip = '<div class="rsstrip" id="uiRsStrip">'
    + tile('rsf', ui_e(where) + ' · in the spend plan', S.approved === null ? '—' : ui_e(K(S.approved)), 'Approved, as on the Overview')
    + tile('rst', 'Unfunded · on the tracker', ui_e(K(S.trk)), 'the shortfall on your UFR tracker')
    + tile('rsm', 'Mandatory · not received', ui_e(K(S.mand)), 'still on Mandatory budgets in CCaR')
    + tile('rsu', 'Total unfunded', ui_e(K(S.total)), SP.fmtInt(S.n) + (S.n === 1 ? ' line' : ' lines')) + '</div>';
  const keys = G.order && G.order.length ? G.order : [], n = G.n || lines.length;
  ui.reg.ufr = []; ui.reg.ufrMand = []; ui.reg.ufrEd = [];
  const mandCell = (l, f) => {
    if (!l.mand && ui_edCan()) { const j = ui_edReg(l); if (j >= 0) return ui_ufrPick(f === 'exec' ? 'ufrlx' : 'ufrls', j, l, f, 'rsx', '—'); }   // §74
    if (!(l.mand && ui_fn('setUfrMandStatus') && ui_fn('ufrMandKey'))) return '<td class="rsx" title="' + ui_e(l[f]) + '">' + ui_e(l[f]) + '</td>';
    const i = ui.reg.ufrMand.length;
    ui.reg.ufrMand.push({ key: SP.ufrMandKey(l), title: l.title || '(no title)' });
    return ui_ufrPick(f === 'exec' ? 'ufrmx' : 'ufrms', i, l, f, 'rsx', '—');
  };
  let run = 0;
  const body = lines.map((l, idx) => {
    run += l.sum;
    const nm = l.title || '(no title)', pos = keys.indexOf(l.rk) + 1 || idx + 1, i = ui.reg.ufr.length;
    ui.reg.ufr.push({ gk, rk: l.rk, title: nm, rank: l.rank, n, pos });
    const oi = keys.length > 1 && keys.includes(l.rk) ? ui.reg.ord.push({ kind: 'ufr', slot: gk, key: l.rk, keys, ufr: ui.reg.ufr[i], label: nm }) - 1 : -1;
    const moved = U.moved && U.moved.gk === gk && U.moved.rk === l.rk;
    const kind = (l.mand ? '<span class="rspill rpm">Mandatory, not received</span>' : l.added ? '<span class="rspill rpn">New</span>' : l.both ? '<span class="rspill rpb">Tracker + Mandatory</span>' : '<span class="rspill rpt">Tracker</span>')
      + (l.edited && l.edited.length ? ' <span class="rspill rpe">Edited</span>' : '');
    const ei = ui_edReg(l);
    const extra = l.both ? ' <span class="rsmb">+ Mandatory ' + (l.parts.length === 1 ? '“' + ui_e(l.parts[0].title || '(no title)') + '”' : SP.fmtInt(l.parts.length) + ' plan events') + '</span>' : '';
    const two = kind + ' <span class="rscc">' + (l.ccar ? ui_e(l.ccar) : 'no CCaR record') + '</span>' + extra;
    const dis = (b, why) => b ? ' disabled title="' + why + '"' : '';
    return '<tr class="rsrow' + (l.mand ? ' umand' : l.both ? ' uboth' : '') + (moved ? ' rsmoved' : '') + (oi >= 0 ? ' mv' : '') + '" data-ufr="' + ui_e(l.id) + '"' + (oi >= 0 ? ' data-o="' + oi + '"' : '') + '>'
      + '<td class="rsrk fz fz1"><span class="rsrkw"><input type="number" class="urk" min="1" max="' + n + '" step="1" value="' + ui_e(l.rank) + '" data-act="ufrrank" data-i="' + i + '" data-fkey="ufrrank:' + ui_e(l.id) + '" aria-label="Rank of ' + ui_e(nm) + ', 1 to ' + n + '">'
      + '<span class="rsud"><button type="button" class="rsmv" data-act="rsmv" data-i="' + i + '" data-to="up" data-fkey="rsup:' + ui_e(l.id) + '" aria-label="Move ' + ui_e(nm) + ' up one"' + dis(pos <= 1, 'Already first') + '>▲</button>'
      + '<button type="button" class="rsmv" data-act="rsmv" data-i="' + i + '" data-to="down" data-fkey="rsdn:' + ui_e(l.id) + '" aria-label="Move ' + ui_e(nm) + ' down one"' + dis(pos >= n, 'Already last') + '>▼</button></span>'
      + '<button type="button" class="rsmv rstop" data-act="rsmv" data-i="' + i + '" data-to="top" data-fkey="rstop:' + ui_e(l.id) + '" aria-label="Move ' + ui_e(nm) + ' to rank 1"' + dis(pos <= 1, 'Already first') + '>Top</button></span>'
      + (moved ? '<span class="rswas">was #' + ui_e(U.moved.from) + ' → #' + ui_e(U.moved.to) + '</span>' : '') + '</td>'
      + '<th scope="row" class="lab rsnm fz fz2"' + (oi >= 0 ? ' title="Drag by ⠿ to another rank; Alt with an up or down arrow moves it too"' : '') + '><div class="rsn1">' + (ei >= 0 ? '<button type="button" class="rsed" data-act="ufredit" data-i="' + ei + '" data-v="rs" data-fkey="rsed:' + ui_e(l.id) + '" aria-label="Edit or delete ' + ui_e(nm) + '" title="Edit or delete this line">✎</button>' : '') + (SF ? '<span class="rsnmt" title="' + ui_e(nm) + '">' + ui_e(nm) + '</span>' : '<button type="button" class="tg" data-act="rsopen" data-k="' + ui_e(l.id) + '" data-fkey="rsopen:' + ui_e(l.id) + '" title="' + ui_e(nm) + '">' + ui_e(nm) + '</button>') + '</div>'
      + '<div class="rsn2" title="' + ui_e((l.mand ? 'Mandatory, not received' : l.added ? 'New, added by you' : l.both ? 'Tracker + Mandatory' : 'Tracker') + (l.edited && l.edited.length ? ' · edited by you' : '') + ' · ' + (l.ccar || 'no CCaR record') + (l.both ? ' · + Mandatory ' + l.parts.map(p => '“' + (p.title || '(no title)') + '”').join(', ') : '')) + '">' + two + '</div></th>'
      + '<td class="rspmo fz fz3" title="' + ui_e(l.pmoLabel) + '"><span class="usw" style="background:' + SP.publishColor(l.pmoKey, false) + '" aria-hidden="true"></span>' + ui_e(ui_rsPmo(l.pmoLabel)) + '</td>'
      + l.amt.map(ui_k).join('')
      + '<td class="n utot" data-c="' + l.sum + '">' + ui_e(SP.fmtK(l.sum)) + (l.both ? '<span class="usplit">trk ' + ui_e(SP.fmtK(l.sum - l.mandSum)) + ' · M ' + ui_e(SP.fmtK(l.mandSum)) + '</span>' : '') + '</td>'
      + '<td class="n rsrun" data-c="' + run + '">' + ui_e(SP.fmtK(run)) + '</td>' + mandCell(l, 'exec') + mandCell(l, 'sfcb') + '</tr>';
  }).join('');
  const cols = '<colgroup><col class="rscrk"><col><col class="rscpmo">' + V.svc.map(() => '<col class="rscsv">').join('') + '<col class="rsctot"><col class="rscrun"><col class="rscex"><col class="rscsf"></colgroup>';
  // the strip sits in the table's head, so the two stay pinned together as the list scrolls
  const ncol = 7 + V.svc.length;
  return head + '<div class="rstw"><table class="grid rst" id="uiRsT">' + cols + '<thead><tr class="rsstripr"><td colspan="' + ncol + '">' + strip + '</td></tr><tr class="hd"><th scope="col" class="fz fz1">Rank</th><th scope="col" class="lab fz fz2">Requirement</th><th scope="col" class="fz fz3">PMO</th>'
    + V.svc.map(x => '<th scope="col" class="n">' + ui_e(x.label) + '</th>').join('') + '<th scope="col" class="n">Total ($K)</th><th scope="col" class="n">Running ($K)</th><th scope="col">Exec ready?</th><th scope="col">SFCB Action</th></tr></thead><tbody>'
    + body + '<tr class="band utotal"><th colspan="3" scope="row" class="fz fz1">Total, ' + ui_e(where) + '</th>' + V.total.amt.map(ui_k).join('') + ui_k(V.total.sum) + '<td colspan="3"></td></tr></tbody></table></div>'
    + '<p class="cardnote findnote">Figures are $K. The filter bar above applies (its services; its lanes for the Mandatory lines only). Running is the total of this line and every line ranked above it.' + (SF ? '' : ' Press a requirement’s name to open it on the full list.') + (ui_edCan() ? ' ✎ edits or deletes a line; ＋ Add a line adds one at the bottom.' : '') + '</p>' + ui_edBelowHtml(V);
}
// ---------------------------------------------------------------------------------------------------------------
// §70 SFWG MODE (Brad, 3 Dec 2026: "an SFWG mode for the dashboard ... the unfunded portion we just knocked out is part of it"
// and "a better way to see all funded requirements listed to be reviewed and discussed in this group setting"; from the
// mock-up: grouped by PMO, a Discussed tick and a note saved in the file, Discretionary only, one appropriation and year at a
// time, not in a view-only copy). The left menu folds away; one appropriation and year are picked once for two tabs:
//   Funded requirements: SP.requirementsOf over a model of the Discretionary lane alone (the filter bar's services still apply),
//     one appropriation and year, grouped by PMO in the spend plan's PMO order, with each PMO's subtotal and the total.
//   Unfunded · Rack & Stack: §68's Rack & Stack for the same appropriation and year, with §69's add, edit and delete.
// Nothing on the funded list is a new figure: each is the requirement's, as Find a requirement shows it, Discretionary only.
// ---------------------------------------------------------------------------------------------------------------
function ui_sfCan() { return !ui_vo() && ui_fn('sfwgSetDiscussed') && ui_fn('sfwgSetNote'); }
function ui_sfRankCan() { return ui_sfCan() && ui_fn('sfwgSetRank') && ui_fn('sfwgMove') && ui_fn('sfwgRanked') && ui_fn('sfwgRankGone'); }
// §89 one funded requirement moved to place n of its group's order (typed, ▲ ▼ Top, a drag or Alt with an arrow): the group's list
// is the keeper's from the first move, as §43's is
function ui_sfRank(e, to, typed) {
  const draw = typed ? ui_schedule : ui_render, n = Math.round(Number(to));
  if (!isFinite(n) || String(to).trim() === '') { ui_say('A rank is a whole number from 1 to ' + e.n + '; “' + e.title + '” stays at ' + e.pos + '.', 'warn'); draw(); return; }
  const reqs = ui.sfM && ui.sfM.reqs ? ui.sfM.reqs.filter(r => r.ap + '|' + r.fy === e.gk) : [];
  const list = SP.sfwgMove(reqs, SP.sfwgMarks().rank[e.gk], e.key, n);
  if (!list) { draw(); return; }
  const at = list.indexOf(e.key) + 1;
  ui.sfwg.moved = { gk: e.gk, key: e.key, from: e.pos, to: at };
  if (SP.sfwgSetRank(e.gk, list)) ui_say('“' + e.title + '” is rank ' + at + ' of ' + e.n + (n !== at ? ' (' + n + ' is outside 1 to ' + e.n + ')' : '') + ' among the funded requirements. Save to keep the ranking in this page’s file.', 'ok');
  draw();
}
// the model of the Discretionary lane alone, the filter bar's services kept; built once per model on screen
function ui_sfModel(M) {
  if (ui.sfM && ui.sfM.of === M) return ui.sfM.M;
  const V = JSON.parse(JSON.stringify(ui_view())); V.lane = { disc: true, mand: false };
  let Md = null;
  try { Md = SP.buildModel(ui_pulls(), ui_settings(), V, ui_bae()); } catch (e) { Md = null; }
  ui.sfM = { of: M, M: Md, reqs: Md ? SP.requirementsOf(Md) : [] };
  return Md;
}
// the appropriations and years the two tabs can show: any with Discretionary money in the spend plan or a line on the
// unfunded list; the one picked if it is there, else the execution year, else the first
function ui_sfPick(M) {
  ui_sfModel(M);
  const Md = ui.sfM.M, U = ui.sfwg;
  let ufrAll = null;
  try { ufrAll = ui_rsCan() ? ui_ufrData(M, { pmo: null, ap: null, fy: null, status: null, kind: null, q: '' }) : null; } catch (e) { ufrAll = null; }
  const fysOf = ap => [...new Set(((Md && Md.blocks) || []).filter(b => b.ap === ap && b.approved !== 0).map(b => String(b.fy))
    .concat(ufrAll ? ufrAll.lines.filter(l => l.ap === ap).map(l => String(l.fy)) : []))].sort((a, b) => Number(a) - Number(b));
  const aps = SP.APS.filter(a => fysOf(a.id).length).map(a => [a.id, a.label]);
  const ap = aps.some(a => a[0] === U.ap) ? U.ap : (aps[0] ? aps[0][0] : null);
  const fys = ap ? fysOf(ap) : [], E = M && M.E ? String(M.E) : '';
  const fy = fys.includes(String(U.fy)) ? String(U.fy) : fys.includes(E) ? E : (fys[0] || null);
  U.ap = ap; U.fy = fy;
  return { aps, ap, fys, fy, ufrAll };
}
const UI_SF_SORT = [['big', 'Largest first'], ['next', 'Next award, earliest first'], ['late', 'Late first']];
const UI_SF_SHOW = [['', 'All'], ['late', 'Late only'], ['todo', 'Not yet discussed']];
const UI_SF_ST = { awarded: ['Awarded', 'sfdone'], planned: ['On track', 'sfok'], late: ['Late', 'sflate'], nodate: ['No date', 'sfnd'] };
// the funded list for one appropriation and year: the requirements, by PMO in the block's own PMO order (§4.4), each PMO's
// sums and the total. Every sum is of the requirements' own figures.
function ui_sfFunded(M, ap, fy) {
  const Md = ui_sfModel(M), b = Md && (Md.blocks || []).find(x => x.ap === ap && String(x.fy) === String(fy));
  const reqs = ui.sfM.reqs.filter(r => r.ap === ap && String(r.fy) === String(fy));
  const order = b ? b.tree.map(n => n.key) : [];
  const keys = [...new Set(order.concat(reqs.map(r => r.pmoKey)))];
  const zero = () => SP.SERVICES.map(() => 0).concat([0]);
  const add = (s, r) => { r.svc.forEach((c, i) => { s.svc[i] += c; }); s.planned += r.planned; s.awarded += r.awarded; s.n++; if (r.state === 'late') s.late++; };
  const tot = { svc: zero(), planned: 0, awarded: 0, n: 0, late: 0 };
  const pmos = keys.map(k => {
    const rs = reqs.filter(r => r.pmoKey === k), s = { key: k, label: rs.length ? rs[0].pmo : k, reqs: rs, svc: zero(), planned: 0, awarded: 0, n: 0, late: 0 };
    for (const r of rs) { add(s, r); add(tot, r); }
    return s;
  }).filter(p => p.reqs.length);
  return { ap, fy, pmos, tot, has: !!b };
}
function ui_vSfwg(M) {
  const P = ui_sfPick(M), U = ui.sfwg, K = c => '$' + (SP.fmtK(c) === '-' ? '0' : SP.fmtK(c)) + 'K';
  const S0 = ui_settings(), asOf = S0 && S0.asOf ? SP.asOfLabel(S0.asOf) : '';
  const tab = ui_rsCan() && U.tab === 'ufr' ? 'ufr' : 'funded';
  const apLabel = P.ap ? (P.aps.find(a => a[0] === P.ap) || [P.ap, P.ap])[1] : '', where = P.ap ? apLabel + ' ' + SP.fyText(P.fy) : '';
  const seg = (lab, items, act, cur) => '<span class="seg" role="group" aria-label="' + lab + '">' + items.map(([v, w]) => '<button type="button" data-act="' + act + '" data-v="' + ui_e(v) + '" data-fkey="' + act + ':' + ui_e(v) + '" aria-pressed="' + (v === cur ? 'true' : 'false') + '">' + ui_e(w) + '</button>').join('') + '</span>';
  const head = '<div class="sfhead" id="uiSfHead"><h2 class="sftitle">SFWG session</h2><span class="sfsub">' + (asOf ? 'Data through ' + ui_e(asOf) + ' · ' : '') + 'money in $K</span><span class="grow"></span>'
    + '<button type="button" class="sfexit" data-act="sfwg" data-v="off" data-fkey="sfwg:off">Exit SFWG mode</button></div>'
    + '<div class="findbar sfbar" id="uiSfBar">' + (P.aps.length ? seg('Appropriation', P.aps, 'sfap', P.ap)
      + '<label class="rsfy">Fiscal year <select data-act="sffy" data-fkey="sffy">' + P.fys.map(y => '<option value="' + ui_e(y) + '"' + (y === P.fy ? ' selected' : '') + '>' + ui_e(SP.fyText(y)) + '</option>').join('') + '</select></label>' : '')
    + seg('SFWG tab', [['funded', 'Funded requirements']].concat(ui_rsCan() ? [['ufr', 'Unfunded · Rack & Stack']] : []), 'sftab', tab) + '</div>';
  if (!P.ap) return head + '<p class="none" id="uiSfNone">No Discretionary money in the spend plan and no unfunded line to show.</p>';
  if (tab === 'ufr') { ui.rs.ap = P.ap; ui.rs.fy = P.fy; return head + ui_vRackStack(M, { ap: P.ap, fy: P.fy }); }
  const F = ui_sfFunded(M, P.ap, P.fy), marks = ui_fn('sfwgMarks') ? SP.sfwgMarks() : { done: {}, note: {} };
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  // the unfunded total beside the funded figures, as Rack & Stack's strip counts it
  let ufr = null;
  try { if (ui_rsCan()) { const V = ui_ufrData(M, { pmo: null, ap: P.ap, fy: P.fy, status: null, kind: null, q: '' }); ufr = ui_rsStrip(V.groups[0] ? V.groups[0].lines : [], null).total; } } catch (e) { ufr = null; }
  const all = F.pmos.flatMap(p => p.reqs), nDone = all.filter(r => own(marks.done, r.key)).length;
  const tile = (cls, label, v, sub) => '<div class="rsc ' + cls + '"><div class="rsl">' + label + '</div><div class="rsv">' + v + '</div><div class="rss">' + sub + '</div></div>';
  const strip = '<div class="rsstrip sfstrip" id="uiSfStrip">'
    + tile('rsf', ui_e(where) + ' · in the spend plan', ui_e(K(F.tot.planned)), 'Discretionary, ' + SP.fmtInt(F.tot.n) + (F.tot.n === 1 ? ' requirement' : ' requirements'))
    + tile('sfa', 'Awarded', ui_e(K(F.tot.awarded)), 'marked Actual Execution in CCaR')
    + tile('sfr', 'Still to award', ui_e(K(F.tot.planned - F.tot.awarded)), 'in the spend plan, not yet awarded')
    + tile('sfl', 'Late', SP.fmtInt(F.tot.late) + (F.tot.late === 1 ? ' requirement' : ' requirements'), asOf ? 'a month to award at ' + ui_e(asOf) + ' or earlier' : 'a month to award already closed')
    + tile('rsu', 'Unfunded · Rack &amp; Stack', ufr === null ? '—' : ui_e(K(ufr)), 'the other tab') + '</div>';
  const sel = (lab, list, act, cur) => '<label>' + lab + ' <select data-act="' + act + '" data-fkey="' + act + '"' + (act === 'sfshow' ? ' data-narrow' : '') + '>' + list.map(([v, w]) => '<option value="' + ui_e(v) + '"' + (v === cur ? ' selected' : '') + '>' + ui_e(w) + '</option>').join('') + '</select></label>';
  const by = U.by === 'rank' && ui_sfRankCan() ? 'rank' : 'pmo';
  const bySeg = ui_sfRankCan() ? '<span class="seg" role="group" aria-label="Funded list">' + [['pmo', 'By PMO'], ['rank', 'Ranked 1–N']].map(([v, w]) => '<button type="button" data-act="sfby" data-v="' + v + '" data-fkey="sfby:' + v + '" aria-pressed="' + (v === by ? 'true' : 'false') + '">' + w + '</button>').join('') + '</span>' : '';
  const ctl = '<div class="sfctl" id="uiSfCtl">' + bySeg + (by === 'rank' ? '' : sel('Sort', UI_SF_SORT, 'sfsort', U.sort)) + sel('Show', UI_SF_SHOW, 'sfshow', U.show) + '<span class="grow"></span>'
    + '<span class="sfcount" id="uiSfCount">' + SP.fmtInt(nDone) + ' of ' + SP.fmtInt(all.length) + ' discussed</span>'
    + (nDone ? '<button type="button" data-act="sfclear" data-fkey="sfclear">Clear the ticks</button>' : '') + '</div>';
  if (!F.pmos.length) return head + strip + '<p class="none" id="uiSfNone">No Discretionary money in the spend plan for ' + ui_e(where) + '.</p>';
  if (by === 'rank') return head + ctl + ui_sfRankTable(M, F, marks, strip, where, asOf);
  const svcIdx = SP.SERVICES.map((_, i) => i).filter(i => ui_view().svc[SP.SERVICES[i]] !== false).concat(F.tot.svc[SP.SERVICES.length] !== 0 || all.some(r => r.svc[SP.SERVICES.length] !== 0) ? [SP.SERVICES.length] : []);
  const SVL = UI_UFR_SVC;
  const cmp = {
    big: (a, b) => b.planned - a.planned || ui_cmpTxt(a.title, b.title),
    next: (a, b) => (a.next === null) - (b.next === null) || String(a.next || '').localeCompare(String(b.next || '')) || b.planned - a.planned,
    late: (a, b) => (b.state === 'late') - (a.state === 'late') || b.planned - a.planned || ui_cmpTxt(a.title, b.title) }[U.sort] || ((a, b) => b.planned - a.planned);
  const shown = r => !U.show || (U.show === 'late' ? r.state === 'late' : !own(marks.done, r.key));
  ui.reg.sf = [];
  const ncol = 8 + svcIdx.length;   // #, the requirement, each service, Total, Awarded, Still to award, Next award, Status, Discussed
  let num = 0, body = '';
  for (const p of F.pmos) {
    const rs = p.reqs.filter(shown).sort(cmp);
    const cl = U.closed.has(p.key);
    body += '<tr class="sfpmo"><th colspan="2" scope="rowgroup" class="lab fz fz1" title="' + ui_e(p.label + ', ' + p.n + (p.n === 1 ? ' requirement' : ' requirements')) + '"><button type="button" class="tg" data-act="sfpmo" data-k="' + ui_e(p.key) + '" data-fkey="sfpmo:' + ui_e(p.key) + '" aria-expanded="' + (cl ? 'false' : 'true') + '">' + (cl ? '▸ ' : '▾ ') + ui_e(p.label) + '</button> <span class="sfn">' + SP.fmtInt(p.n) + (p.n === 1 ? ' requirement' : ' requirements') + (rs.length !== p.n ? ', ' + SP.fmtInt(rs.length) + ' shown' : '') + '</span></th>'
      + svcIdx.map(i => ui_k(p.svc[i])).join('') + '<td class="n b" data-c="' + p.planned + '">' + ui_e(SP.fmtK(p.planned)) + '</td>' + ui_k(p.awarded) + ui_k(p.planned - p.awarded) + '<td colspan="3"></td></tr>';
    if (cl) { num += rs.length; continue; }
    for (const r of rs) {
      num++;
      const i = ui.reg.sf.push({ key: r.key, title: r.title }) - 1, open = U.open.has(r.key), st = UI_SF_ST[r.state] || ['', ''];
      const nm = r.title, done = own(marks.done, r.key), note = own(marks.note, r.key) ? marks.note[r.key].t : '';
      body += '<tr class="sfreq' + (open ? ' sfopen' : '') + (done ? ' sfdid' : '') + '" data-sf="' + i + '"><td class="c sfno fz fz1">' + num + '</td>'
        + '<th scope="row" class="lab sfnm fz fz2"><button type="button" class="tg" data-act="sfopen" data-i="' + i + '" data-fkey="sfopen:' + ui_e(r.key) + '" aria-expanded="' + (open ? 'true' : 'false') + '" title="' + ui_e(nm) + '">' + (open ? '▾ ' : '▸ ') + ui_e(nm) + '</button>'
        + '<div class="sfcc">' + ui_e(r.ccar) + (note ? ' · <span class="sfhasnote">note</span>' : '') + '</div></th>'
        + svcIdx.map(j => ui_k(r.svc[j])).join('') + '<td class="n b" data-c="' + r.planned + '">' + ui_e(SP.fmtK(r.planned)) + '</td>' + ui_k(r.awarded) + ui_k(r.remaining)
        + '<td class="c">' + (r.next ? ui_e(SP.ymWords(r.next)) : '—') + '</td><td class="c"><span class="sfst ' + st[1] + '">' + st[0] + '</span></td>'
        + '<td class="c"><label class="sfchkl"><input type="checkbox" class="sfchk" data-act="sfdone" data-i="' + i + '" data-fkey="sfdone:' + ui_e(r.key) + '"' + (done ? ' checked' : '') + (ui_sfCan() ? '' : ' disabled') + ' aria-label="Discussed: ' + ui_e(nm) + '"></label></td></tr>';
      if (open) {
        const ev = r.events.map(e => '<li><span class="sfpe">' + ui_e(e.pe) + (e.tag ? ' <span class="tag">' + ui_e(e.tag) + '</span>' : '') + '</span><span class="sfpm">' + (e.ym ? ui_e(SP.ymWords(e.ym)) : 'No date') + '</span><span class="sfpa">' + ui_e(K(e.cents)) + '</span><span class="sfpw">'
          + (e.awarded ? 'awarded' : e.late ? '<b class="sflatew">late</b>' : 'not yet awarded') + '</span></li>').join('');
        body += '<tr class="sfdet"><td></td><td colspan="' + (ncol - 1) + '"><div class="sfdetw"><div class="sfdh">Plan events · Discretionary</div><ul class="sfpes">' + ev + '</ul>'
          + '<label class="sfnote">SFWG note <span class="sfnh">(saved in this page’s file; not in a view-only copy)</span><textarea rows="3" maxlength="2000" data-act="sfnote" data-i="' + i + '" data-fkey="sfnote:' + ui_e(r.key) + '"' + (ui_sfCan() ? '' : ' disabled') + ' aria-label="SFWG note on ' + ui_e(nm) + '">' + ui_e(note) + '</textarea></label></div></td></tr>';
      }
    }
  }
  const cols = '<colgroup><col class="sfcno"><col>' + svcIdx.map(() => '<col class="rscsv">').join('') + '<col class="rsctot"><col class="rsctot"><col class="rsctot"><col class="sfcnx"><col class="sfcst"><col class="sfcdd"></colgroup>';
  return head + ctl + '<div class="rstw"><table class="grid rst sft" id="uiSfT">' + cols + '<thead><tr class="rsstripr"><td colspan="' + ncol + '">' + strip + '</td></tr><tr class="hd"><th scope="col" class="fz fz1">#</th><th scope="col" class="lab fz fz2">Requirement · CCaR record</th>'
    + svcIdx.map(i => '<th scope="col" class="n">' + ui_e(SVL[i]) + '</th>').join('') + '<th scope="col" class="n">Total ($K)</th><th scope="col" class="n">Awarded</th><th scope="col" class="n">Still to award</th><th scope="col">Next award</th><th scope="col">Status</th><th scope="col">Discussed</th></tr></thead><tbody>'
    + body + '<tr class="band utotal"><th colspan="2" scope="row" class="fz fz1">Total, ' + ui_e(where) + ' · ' + SP.fmtInt(F.tot.n) + (F.tot.n === 1 ? ' requirement' : ' requirements') + '</th>' + svcIdx.map(i => ui_k(F.tot.svc[i])).join('')
    + ui_k(F.tot.planned) + ui_k(F.tot.awarded) + ui_k(F.tot.planned - F.tot.awarded) + '<td colspan="3"></td></tr></tbody></table></div>'
    + '<p class="cardnote findnote" id="uiSfNote">Figures are $K, Discretionary only: the spend plan’s Discretionary money for ' + ui_e(where) + ', every PMO, grouped by PMO. The services in the filter bar apply. Awarded is what CCaR marks Actual Execution; Late is a requirement whose next month to award is ' + (asOf ? ui_e(asOf) + ' or earlier' : 'already closed') + '. Press a requirement to open its plan events and its note. The ticks and notes are saved in this page’s file.</p>';
}
// §89 RANKED 1–N: every funded requirement of the appropriation and year in one list, every PMO together, in the SFWG's own
// order (SP.sfwgRanked: the keeper's ranking, then those never ranked, largest first), moved as Rack & Stack moves an unfunded
// line. The same figures as By PMO; Running is the line and every line ranked above it. Show narrows the lines, never the ranks.
function ui_sfRankTable(M, F, marks, strip, where, asOf) {
  const U = ui.sfwg, own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), gk = F.ap + '|' + F.fy;
  const all = F.pmos.flatMap(p => p.reqs), list = marks.rank[gk], ranked = SP.sfwgRanked(all, list), gone = SP.sfwgRankGone(all, list), n = ranked.length;
  const keys = ranked.map(r => r.key), mine = Array.isArray(list) && list.length > 0;
  const svcIdx = SP.SERVICES.map((_, i) => i).filter(i => ui_view().svc[SP.SERVICES[i]] !== false).concat(F.tot.svc[SP.SERVICES.length] !== 0 || all.some(r => r.svc[SP.SERVICES.length] !== 0) ? [SP.SERVICES.length] : []);
  const shown = r => !U.show || (U.show === 'late' ? r.state === 'late' : !own(marks.done, r.key));
  ui.reg.sf = []; ui.reg.sfr = [];
  const ncol = 10 + svcIdx.length;   // Rank, the requirement, PMO, each service, Total, Running, Awarded, Still to award, Next award, Status, Discussed
  const dis = (b, why) => b ? ' disabled title="' + why + '"' : '';
  let run = 0, body = '';
  ranked.forEach((r, idx) => {
    run += r.planned;
    if (!shown(r)) return;
    const pos = idx + 1, nm = r.title, i = ui.reg.sf.push({ key: r.key, title: r.title }) - 1, open = U.open.has(r.key), st = UI_SF_ST[r.state] || ['', ''];
    const ri = ui.reg.sfr.push({ gk, key: r.key, title: nm, pos, n }) - 1;
    const oi = n > 1 ? ui.reg.ord.push({ kind: 'sfr', slot: gk, key: r.key, keys, sfr: ui.reg.sfr[ri], label: nm }) - 1 : -1;
    const moved = U.moved && U.moved.gk === gk && U.moved.key === r.key;
    const done = own(marks.done, r.key), note = own(marks.note, r.key) ? marks.note[r.key].t : '';
    body += '<tr class="sfreq rsrow' + (open ? ' sfopen' : '') + (done ? ' sfdid' : '') + (moved ? ' rsmoved' : '') + (oi >= 0 ? ' mv' : '') + '" data-sf="' + i + '"' + (oi >= 0 ? ' data-o="' + oi + '"' : '') + '>'
      + '<td class="rsrk sfno fz fz1"><span class="rsrkw"><input type="number" class="urk" min="1" max="' + n + '" step="1" value="' + pos + '" data-act="sfrank" data-i="' + ri + '" data-fkey="sfrank:' + ui_e(r.key) + '" aria-label="Rank of ' + ui_e(nm) + ', 1 to ' + n + '">'
      + '<span class="rsud"><button type="button" class="rsmv" data-act="sfmv" data-i="' + ri + '" data-to="up" data-fkey="sfup:' + ui_e(r.key) + '" aria-label="Move ' + ui_e(nm) + ' up one"' + dis(pos <= 1, 'Already first') + '>▲</button>'
      + '<button type="button" class="rsmv" data-act="sfmv" data-i="' + ri + '" data-to="down" data-fkey="sfdn:' + ui_e(r.key) + '" aria-label="Move ' + ui_e(nm) + ' down one"' + dis(pos >= n, 'Already last') + '>▼</button></span>'
      + '<button type="button" class="rsmv rstop" data-act="sfmv" data-i="' + ri + '" data-to="top" data-fkey="sftop:' + ui_e(r.key) + '" aria-label="Move ' + ui_e(nm) + ' to rank 1"' + dis(pos <= 1, 'Already first') + '>Top</button></span>'
      + (moved ? '<span class="rswas">was #' + ui_e(U.moved.from) + ' → #' + ui_e(U.moved.to) + '</span>' : '') + '</td>'
      + '<th scope="row" class="lab sfnm fz fz2"' + (oi >= 0 ? ' title="Drag by the name to another rank; Alt with an up or down arrow moves it too"' : '') + '><button type="button" class="tg" data-act="sfopen" data-i="' + i + '" data-fkey="sfopen:' + ui_e(r.key) + '" aria-expanded="' + (open ? 'true' : 'false') + '" title="' + ui_e(nm) + '">' + (open ? '▾ ' : '▸ ') + ui_e(nm) + '</button>'
      + '<div class="sfcc">' + ui_e(r.ccar) + (note ? ' · <span class="sfhasnote">note</span>' : '') + '</div></th>'
      + '<td class="rspmo fz fz3" title="' + ui_e(r.pmo) + '"><span class="usw" style="background:' + SP.publishColor(r.pmoKey, false) + '" aria-hidden="true"></span>' + ui_e(ui_rsPmo(r.pmo)) + '</td>'
      + svcIdx.map(j => ui_k(r.svc[j])).join('') + '<td class="n b" data-c="' + r.planned + '">' + ui_e(SP.fmtK(r.planned)) + '</td><td class="n rsrun" data-c="' + run + '">' + ui_e(SP.fmtK(run)) + '</td>' + ui_k(r.awarded) + ui_k(r.remaining)
      + '<td class="c">' + (r.next ? ui_e(SP.ymWords(r.next)) : '—') + '</td><td class="c"><span class="sfst ' + st[1] + '">' + st[0] + '</span></td>'
      + '<td class="c"><label class="sfchkl"><input type="checkbox" class="sfchk" data-act="sfdone" data-i="' + i + '" data-fkey="sfdone:' + ui_e(r.key) + '"' + (done ? ' checked' : '') + (ui_sfCan() ? '' : ' disabled') + ' aria-label="Discussed: ' + ui_e(nm) + '"></label></td></tr>';
    if (open) {
      const K = c => '$' + (SP.fmtK(c) === '-' ? '0' : SP.fmtK(c)) + 'K';
      const ev = r.events.map(e => '<li><span class="sfpe">' + ui_e(e.pe) + (e.tag ? ' <span class="tag">' + ui_e(e.tag) + '</span>' : '') + '</span><span class="sfpm">' + (e.ym ? ui_e(SP.ymWords(e.ym)) : 'No date') + '</span><span class="sfpa">' + ui_e(K(e.cents)) + '</span><span class="sfpw">'
        + (e.awarded ? 'awarded' : e.late ? '<b class="sflatew">late</b>' : 'not yet awarded') + '</span></li>').join('');
      body += '<tr class="sfdet"><td></td><td colspan="' + (ncol - 1) + '"><div class="sfdetw"><div class="sfdh">Plan events · Discretionary</div><ul class="sfpes">' + ev + '</ul>'
        + '<label class="sfnote">SFWG note <span class="sfnh">(saved in this page’s file; not in a view-only copy)</span><textarea rows="3" maxlength="2000" data-act="sfnote" data-i="' + i + '" data-fkey="sfnote:' + ui_e(r.key) + '"' + (ui_sfCan() ? '' : ' disabled') + ' aria-label="SFWG note on ' + ui_e(nm) + '">' + ui_e(note) + '</textarea></label></div></td></tr>';
    }
  });
  if (!body) body = '<tr class="sfnone"><td colspan="' + ncol + '">No requirement to show: Show is set to ' + ui_e((UI_SF_SHOW.find(x => x[0] === U.show) || ['', ''])[1].toLowerCase()) + '.</td></tr>';
  const say = '<div class="sfrkbar" id="uiSfRk"><span class="sfrkw">' + (mine ? 'In the SFWG’s ranking' + (keys.some(k => !list.includes(k)) ? '; requirements never ranked follow, largest first' : '') : 'Not yet ranked: largest first. The first move makes this the SFWG’s ranking.') + '</span>'
    + (gone.length ? '<span class="sfrkgone">' + SP.fmtInt(gone.length) + (gone.length === 1 ? ' ranked requirement is' : ' ranked requirements are') + ' no longer funded in ' + ui_e(where) + '</span><button type="button" data-act="sfrkgone" data-fkey="sfrkgone">Take ' + (gone.length === 1 ? 'it' : 'them') + ' out of the ranking</button>' : '')
    + (mine ? '<button type="button" data-act="sfrkoff" data-fkey="sfrkoff">Back to largest first</button>' : '') + '</div>';
  const cols = '<colgroup><col class="rscrk"><col><col class="rscpmo">' + svcIdx.map(() => '<col class="rscsv">').join('') + '<col class="rsctot"><col class="rscrun"><col class="rsctot"><col class="rsctot"><col class="sfcnx"><col class="sfcst"><col class="sfcdd"></colgroup>';
  return say + '<div class="rstw"><table class="grid rst sft sfrk" id="uiSfT">' + cols + '<thead><tr class="rsstripr"><td colspan="' + ncol + '">' + strip + '</td></tr><tr class="hd"><th scope="col" class="fz fz1">Rank</th><th scope="col" class="lab fz fz2">Requirement · CCaR record</th><th scope="col" class="fz fz3">PMO</th>'
    + svcIdx.map(i => '<th scope="col" class="n">' + ui_e(UI_UFR_SVC[i]) + '</th>').join('') + '<th scope="col" class="n">Total ($K)</th><th scope="col" class="n">Running ($K)</th><th scope="col" class="n">Awarded</th><th scope="col" class="n">Still to award</th><th scope="col">Next award</th><th scope="col">Status</th><th scope="col">Discussed</th></tr></thead><tbody>'
    + body + '<tr class="band utotal"><th colspan="3" scope="row" class="fz fz1">Total, ' + ui_e(where) + ' · ' + SP.fmtInt(F.tot.n) + (F.tot.n === 1 ? ' requirement' : ' requirements') + '</th>' + svcIdx.map(i => ui_k(F.tot.svc[i])).join('')
    + ui_k(F.tot.planned) + '<td></td>' + ui_k(F.tot.awarded) + ui_k(F.tot.planned - F.tot.awarded) + '<td colspan="3"></td></tr></tbody></table></div>'
    + '<p class="cardnote findnote" id="uiSfNote">Figures are $K, Discretionary only: the spend plan’s Discretionary money for ' + ui_e(where) + ', every PMO, in the SFWG’s ranking. Drag a requirement by its name, type a rank, or use ▲ ▼ Top. Running is the total of this requirement and every one ranked above it. The ranking is the SFWG’s own: it is saved in this page’s file, shown only here, and changes no figure, the spend plan, the PDFs or the workbook. Late is a requirement whose next month to award is ' + (asOf ? ui_e(asOf) + ' or earlier' : 'already closed') + '.</p>';
}
function ui_cmpTxt(a, b) { return String(a || '').localeCompare(String(b || ''), 'en', { sensitivity: 'base' }); }
// ---------------------------------------------------------------------------------------------------------------
// §69 THE KEEPER'S OWN LINES (SP.ufrEdited): add a line, edit or delete one, the lines deleted (with Restore) and the log.
// The keeper's working copy only, on the full list and in Rack & Stack. A Mandatory plan event is CCaR's, not edited here.
// The form is one card above the list; amounts are typed in $K, as the tracker keeps them.
const UI_UFR_SVC = Object.freeze(['USAF', 'ANG', 'AFRC', 'STOVL', 'USMC CV', 'USN CV', 'No service']);
function ui_edCan() { return ui_rsCan() && ui_fn('ufrAddLine') && ui_fn('ufrEditLine') && ui_fn('ufrDeleteLine') && ui_fn('ufrEditKey'); }
// a line on screen -> its entry in ui.reg.ufrEd (index), or -1 for a line not edited here
function ui_edReg(l) {
  if (!ui_edCan() || l.mand) return -1;
  if (!ui.reg.ufrEd) ui.reg.ufrEd = [];
  const trkCents = l.trk && Array.isArray(l.trk.cents) ? l.trk.cents : l.cents;   // a combined line's tracker part
  const now = { title: l.title || '', ccar: l.ccar || '', pmo: l.pmo || '', cents: trkCents.slice() };
  const was = l.trk0 ? { title: l.trk0.title, ccar: l.trk0.ccar, pmo: l.trk0.pmo, cents: l.trk0.cents.slice(), exec: String(l.trk0.exec || ''), sfcb: String(l.trk0.sfcb || '') }
    : Object.assign({}, now, { exec: l.exec || '', sfcb: l.sfcb || '' });   // §74 the tracker's own Exec ready? and SFCB Action, to tell the keeper's apart
  ui.reg.ufrEd.push({ key: SP.ufrEditKey(l.ap, l.fy, l.rk), ap: l.ap, fy: l.fy, now, was, added: !!l.added, edited: !!(l.edited && l.edited.length), exec: l.exec || '', sfcb: l.sfcb || '', pmoLabel: l.pmoLabel || '', total: trkCents.reduce((a, c) => a + c, 0), mandParts: l.both && Array.isArray(l.parts) ? l.parts.map(p => p.title || '(no title)') : [] });
  return ui.reg.ufrEd.length - 1;
}
// $K as typed -> whole cents, or null: "1,500", "1500.25", "" (0)
function ui_kIn(s) {
  const t = String(s === undefined || s === null ? '' : s).replace(/[,$\s]/g, '').replace(/k$/i, '');
  if (t === '') return 0;
  if (!/^\d+(\.\d{0,3})?$/.test(t)) return null;
  return Math.round(Number(t) * 100000);
}
function ui_kOut(c) { if (!c) return ''; const v = c / 100000; return String(Math.round(v * 1000) / 1000); }
function ui_edOpen(e, from) {
  ui.ufrEd = e ? { mode: 'edit', key: e.key, ap: e.ap, fy: e.fy, title: e.now.title, ccar: e.now.ccar, pmo: e.now.pmo, k: e.now.cents.map(ui_kOut), exec: e.exec, sfcb: e.sfcb,
    added: e.added, edited: e.edited, was: e.was, pmoLabel: e.pmoLabel, total: e.total, mandParts: e.mandParts || [], snap: { title: e.now.title, ccar: e.now.ccar, pmo: e.now.pmo, cents: e.now.cents.slice(), total: e.total, added: e.added }, err: '', from }
    : { mode: 'add', key: '', ap: from === 'rs' ? ui.rs.ap : (ui.ufr.ap || 'om'), fy: from === 'rs' ? ui.rs.fy : (ui.ufr.fy || (ui_model() && ui_model().E) || ''), title: '', ccar: '', pmo: '', k: UI_UFR_SVC.map(() => ''), exec: '', sfcb: '', added: true, err: '', from };
}
// the form's fields as they stand in the page (what was typed), into ui.ufrEd
function ui_edRead() {
  const F = ui.ufrEd, root = ui.els.main && ui.els.main.querySelector('#uiUfrEd');
  if (!F || !root) return F;
  const v = n => { const x = root.querySelector('[data-f="' + n + '"]'); return x ? x.value : undefined; };
  for (const n of ['title', 'ccar', 'pmo', 'exec', 'sfcb', 'ap', 'fy']) { const x = v(n); if (x !== undefined) F[n] = x; }
  F.k = UI_UFR_SVC.map((_, i) => { const x = v('k' + i); return x === undefined ? F.k[i] : x; });
  return F;
}
function ui_edFormHtml() {
  const F = ui.ufrEd;
  if (!F) return '';
  const add = F.mode === 'add', nm = add ? 'Add a line to the unfunded list' : 'Edit “' + (F.was && F.was.title || F.title || '(no title)') + '”';
  // the line's own PMO as the tracker spells it ("AV") stands in for the PMO it reads as, so leaving it alone changes nothing
  const own = F.pmo && !SP.PMO_ORDER.includes(F.pmo) ? F.pmo : '', ownAs = own && F.pmoLabel ? F.pmoLabel : own;
  const pmos = SP.PMO_ORDER.filter(p => !(own && p === ownAs)).concat(own ? [own] : []).sort((a, b) => (a === own ? ownAs : a).localeCompare(b === own ? ownAs : b));
  const pmoOpt = p => '<option value="' + ui_e(p) + '"' + (p === F.pmo ? ' selected' : '') + '>' + ui_e(p === own ? ownAs : p) + '</option>';
  const fld = (n, label, inner, cls) => '<label class="ufld' + (cls ? ' ' + cls : '') + '"><span>' + label + '</span>' + inner + '</label>';
  const txt = (n, val, max, id) => '<input type="text" data-act="ufredf" data-f="' + n + '"' + (id ? ' id="' + id + '"' : '') + ' maxlength="' + max + '" value="' + ui_e(val) + '" data-fkey="ufred:' + n + '">';
  const where = add
    ? fld('ap', 'Appropriation', '<select data-act="ufredf" data-f="ap" data-fkey="ufred:ap">' + SP.APS.map(a => '<option value="' + ui_e(a.id) + '"' + (a.id === F.ap ? ' selected' : '') + '>' + ui_e(a.label) + '</option>').join('') + '</select>')
      + fld('fy', 'Fiscal year', '<input type="number" min="2000" max="2100" step="1" data-act="ufredf" data-f="fy" data-fkey="ufred:fy" value="' + ui_e(F.fy) + '">', 'ufy')
    : '<p class="ufwhere">' + ui_e(SP.apLabel(F.ap) + ' ' + SP.fyText(F.fy)) + (F.added ? ' · a line you added' : ' · a line from the UFR tracker') + '</p>';
  const trkNote = !add && !F.added ? '<p class="cardnote">Your edit sits on top of the tracker: importing the tracker again does not undo it, and the line keeps its rank. '
    + (F.mandParts && F.mandParts.length ? 'These are the tracker’s amounts alone; the Mandatory plan event' + (F.mandParts.length === 1 ? ' “' + ui_e(F.mandParts[0]) + '” added in is' : 's added in are') + ' CCaR’s, and stay as they are. ' : '')
    + (F.edited ? 'The tracker has: “' + ui_e(F.was.title) + '”, CCaR ' + ui_e(F.was.ccar || 'none') + ', PMO ' + ui_e(F.was.pmo || 'none') + ', ' + ui_e('$' + (SP.fmtK(F.was.cents.reduce((a, c) => a + c, 0)) === '-' ? '0' : SP.fmtK(F.was.cents.reduce((a, c) => a + c, 0))) + 'K') + '.' : '') + '</p>' : '';
  const amts = '<div class="uamts" role="group" aria-label="Amounts by service, $K">' + UI_UFR_SVC.map((s, i) => fld('k' + i, ui_e(s) + ' ($K)', '<input type="text" inputmode="decimal" data-act="ufredf" data-f="k' + i + '" data-fkey="ufred:k' + i + '" value="' + ui_e(F.k[i]) + '" aria-label="' + ui_e(s) + ', $K">', 'uamt')).join('') + '</div>';
  // §74 every line's Exec ready? and SFCB Action, a tracker line's too; a value the tracker spells otherwise is offered as it is
  const st = fld('exec', 'Exec ready?', '<select data-act="ufredf" data-f="exec" data-fkey="ufred:exec">' + ['', 'Yes', 'No'].concat(F.exec && !['Yes', 'No'].includes(F.exec) ? [F.exec] : []).map(v => '<option value="' + ui_e(v) + '"' + (F.exec === v ? ' selected' : '') + '>' + (ui_e(v) || '—') + '</option>').join('') + '</select>')
    + fld('sfcb', 'SFCB Action', '<select data-act="ufredf" data-f="sfcb" data-fkey="ufred:sfcb">' + [''].concat(UI_SFCB, F.sfcb && !UI_SFCB.includes(F.sfcb) ? [F.sfcb] : []).map(v => '<option value="' + ui_e(v) + '"' + (F.sfcb === v ? ' selected' : '') + '>' + (ui_e(v) || '—') + '</option>').join('') + '</select>');
  return '<section class="card ufred" id="uiUfrEd" aria-labelledby="uiUfrEdH"><h3 id="uiUfrEdH">' + ui_e(nm) + '</h3>' + where
    + '<div class="ufrow">' + fld('title', 'Requirement title', txt('title', F.title, 300, 'uiUfrEdTitle'), 'utitle') + fld('ccar', 'CCaR record', txt('ccar', F.ccar, 80)) + fld('pmo', 'PMO', '<select data-act="ufredf" data-f="pmo" data-fkey="ufred:pmo"><option value=""' + (F.pmo ? '' : ' selected') + '>—</option>' + pmos.map(pmoOpt).join('') + '</select>') + st + '</div>'
    + amts + trkNote + (F.err ? '<p class="uerr" role="alert" id="uiUfrEdErr">' + ui_e(F.err) + '</p>' : '')
    + '<div class="acts"><button type="button" class="primary" data-act="ufredsave" data-fkey="ufred:save">' + (add ? 'Add the line' : 'Save changes') + '</button>'
    + '<button type="button" data-act="ufredcancel" data-fkey="ufred:cancel">Cancel</button>'
    + (!add && F.edited ? '<button type="button" data-act="ufredback" data-fkey="ufred:back">Back to the tracker’s</button>' : '')
    + (!add ? '<button type="button" class="udel" data-act="ufreddel" data-fkey="ufred:del">Delete this line</button>' : '') + '</div>'
    + (add ? '<p class="cardnote">A line you add goes to the bottom of its appropriation and year; move it with the rank like any other. It is yours: importing the tracker does not touch it.</p>' : '') + '</section>';
}
function ui_edFocus() { try { const r = ui.els.main && ui.els.main.querySelector('#uiUfrEd'); if (!r) return; const f = r.querySelector('#uiUfrEdTitle'); if (r.scrollIntoView) r.scrollIntoView({ block: 'nearest' }); if (f) f.focus(); } catch (e) { /* jsdom */ } }
function ui_edSave() {
  const F = ui_edRead();
  if (!F) return;
  const cents = F.k.map(ui_kIn), bad = cents.findIndex(c => c === null);
  if (bad >= 0) { F.err = UI_UFR_SVC[bad] + ': “' + F.k[bad] + '” is not an amount in $K (a number of zero or more, up to three decimals).'; ui_render(); return; }
  const fields = { title: F.title, ccar: F.ccar, pmo: F.pmo, cents, ap: F.ap, fy: Number(F.fy) };
  fields.exec = F.exec; fields.sfcb = F.sfcb;   // §74 on every line, a tracker line's too
  const r = F.mode === 'add' ? SP.ufrAddLine(fields) : SP.ufrEditLine(F.key, fields, F.was);
  if (!r || !r.ok) { F.err = 'Not saved: ' + ((r && r.why) || 'the change was refused') + '.'; ui_render(); return; }
  const t = String(F.title).trim();
  ui.ufrEd = null;
  ui_say(F.mode === 'add' ? 'Added “' + t + '” to ' + (SP.apLabel(F.ap)) + ' ' + SP.fyText(F.fy) + ', at the bottom of its list. Save to keep it in this file.'
    : r.same ? 'Nothing changed on “' + t + '”.' : 'Saved your changes to “' + t + '”. It keeps its rank. Save to keep them in this file.', 'ok');
  ui_render();
}
// the lines deleted (Restore), the tracker's changes under an edit, edits to lines the tracker no longer has, and the log
function ui_edBelowHtml(V) {
  if (!ui_edCan() || !V || !V.ed) return '';
  const D = V.ed, st = ui_state() || {}, log = st.ufrEdits && Array.isArray(st.ufrEdits.log) ? st.ufrEdits.log : [];
  const K = c => '$' + (SP.fmtK(c) === '-' ? '0' : SP.fmtK(c)) + 'K';
  ui.reg.ufrDel = D.deleted.map(d => d.key); ui.reg.ufrOrph = D.orphan.map(o => o.key);
  const day = s => ui_e(String(s || '').slice(0, 16).replace('T', ' '));
  const del = D.deleted.length ? '<section class="card udelcard" id="uiUfrDeleted"><h3>Deleted lines (' + D.deleted.length + ')</h3><table class="grid udelt"><thead><tr class="hd"><th scope="col">Requirement</th><th scope="col">Where</th><th scope="col">CCaR</th><th scope="col" class="n">Total ($K)</th><th scope="col">Deleted</th><th scope="col"></th></tr></thead><tbody>'
    + D.deleted.map((d, i) => { const l = d.line || {};
      return '<tr><th scope="row" class="lab">' + ui_e(l.title || '(no title)') + (l.added ? ' <span class="utag unew">yours</span>' : '') + '</th><td>' + ui_e(SP.apLabel(l.ap) + ' ' + SP.fyText(l.fy)) + '</td><td>' + ui_e(l.ccar || '') + '</td><td class="n">' + ui_e(SP.fmtK(l.total || 0)) + '</td><td>' + day(d.at) + '</td>'
        + '<td><button type="button" data-act="ufrrestore" data-i="' + i + '" data-fkey="ufrrestore:' + i + '">Restore</button></td></tr>'; }).join('') + '</tbody></table></section>' : '';
  const chg = D.flags.length || D.orphan.length ? '<section class="card urankchk" id="uiUfrEdChk"><h3>Your edits: to check (' + (D.flags.length + D.orphan.length) + ')</h3><ul class="speclist">'
    + D.flags.map(f => '<li>' + ui_e(f) + '</li>').join('')
    + D.orphan.map((o, i) => '<li>' + ui_e(o.where) + ': your ' + (o.kind === 'edit' ? 'edit to' : 'deletion of') + ' “' + ui_e(o.title || '(no title)') + '”' + (o.ccar ? ' (CCaR ' + ui_e(o.ccar) + ')' : '') + ' is kept, and the tracker no longer has that line. '
      + '<button type="button" data-act="ufrorph" data-i="' + i + '" data-fkey="ufrorph:' + i + '">Drop it</button></li>').join('') + '</ul></section>' : '';
  const acts = { add: 'Added', edit: 'Edited', back: 'Back to tracker', delete: 'Deleted', restore: 'Restored', drop: 'Dropped' };
  const lg = log.length ? '<details class="card ulog" id="uiUfrLog"><summary>Change log (' + log.length + ')</summary><table class="grid ulogt"><thead><tr class="hd"><th scope="col">When</th><th scope="col">Change</th><th scope="col">Where</th><th scope="col">Requirement</th><th scope="col">What</th></tr></thead><tbody>'
    + log.slice().reverse().map(x => '<tr><td>' + day(x.at) + '</td><td>' + ui_e(acts[x.act] || x.act) + '</td><td>' + ui_e(x.where) + '</td><td>' + ui_e(x.title) + '</td><td class="ulogw">' + ui_e(x.said) + '</td></tr>').join('') + '</tbody></table></details>' : '';
  void K;
  return del + chg + lg;
}
function ui_vUfr(M) {
  if (ui_rsOn()) { const V0 = ui_ufrData(M); if (V0.files.length) return ui_vRackStack(M); }
  const V = ui_ufrData(M), U = ui.ufr, vo = ui_vo();
  if (!V.files.length) return '<div class="ovhead"><h2 class="ovtitle">Unfunded requirements (UFR)</h2></div><p class="none" id="uiUfrEmpty">No unfunded list is loaded'
    + (vo ? ' in this copy.' : '. Import the UFR tracker in <button type="button" class="tg" data-act="view" data-v="settings" data-fkey="ufr:settings">Settings</button>, and it is listed here' + (ui_edCan() ? ', or <button type="button" class="tg" data-act="ufradd" data-v="list" data-fkey="ufradd:empty" id="uiUfrAdd">add a line yourself</button>' : '') + '.') + '</p>' + ui_edFormHtml() + ui_ufrMandCard(V, vo);
  const sel = (f, label, opts, cur) => ui_pickSel('ufrf', cur, f, label, opts);
  const filtered = U.pmo !== null || U.ap !== null || U.fy !== null || U.status !== null || !!U.kind || U.q !== '';
  // §49 the appropriation as one button each (Brad: "a filter for unfundeds to select each Appropriation")
  const apBtns = '<span class="seg" role="group" aria-label="Appropriation" data-narrow>' + [[null, 'All appropriations']].concat(V.picks.aps).map(([v, w]) => '<button type="button" data-act="ufrap" data-v="' + ui_e(v === null ? '' : v)
    + '" data-fkey="ufrap:' + ui_e(v === null ? '*' : v) + '" aria-pressed="' + (U.ap === v ? 'true' : 'false') + '">' + ui_e(w) + '</button>').join('') + '</span>';
  // §57 Show: every line, the tracker's alone, or the Mandatory plan events alone (only while §45's switch lists them)
  const kinds = V.mand && V.mand.on ? '<span class="seg ukind" role="group" aria-label="Show" data-narrow>' + [['', 'All lines'], ['trk', 'UFR tracker'], ['mand', 'Mandatory']].map(([v, w]) => '<button type="button" data-act="ufrkind" data-v="' + v
    + '" data-fkey="ufrkind:' + (v || '*') + '" aria-pressed="' + ((U.kind || '') === v ? 'true' : 'false') + '">' + w + '</button>').join('') + '</span>' : '';
  return '<div class="findbar pmobar ufrbar ufrapbar">' + apBtns + (kinds ? '<span class="grow"></span><span class="fl">Show</span>' + kinds : '') + '</div><div class="findbar pmobar ufrbar">' + sel('pmo', 'PMO', V.picks.pmos, U.pmo) + sel('fy', 'FY', V.picks.fys, U.fy)
    + ui_pickSel('ufrf', U.status, 'status', 'Funding status', V.picks.statuses, false, true)
    + '<label>Find <input type="search" id="uiUfrQ" data-fkey="ufrq" data-narrow="Find" value="' + ui_e(U.q) + '" placeholder="title or CCaR number" size="22"></label>'
    + '<span class="grow"></span><button type="button" data-act="ufrclear" data-fkey="ufrclear"' + (filtered ? '' : ' disabled') + '>Clear filters</button></div>'
    + '<div class="ovhead"><h2 class="ovtitle">Unfunded requirements (UFR)</h2>' + (ui_rsCan() ? '<button type="button" class="rsbtn" data-act="rs" data-v="on" data-fkey="rs:off" aria-pressed="false" id="uiRsBtn">Rack &amp; Stack</button>' : '') + (ui_edCan() ? '<button type="button" class="uaddbtn" data-act="ufradd" data-v="list" data-fkey="ufradd:list" id="uiUfrAdd">＋ Add a line</button>' : '') + '<span class="ovsub" id="uiUfrSub">' + ui_e(V.files.map(f => (f.mandOnly ? SP.fyText(f.fy) + ' Mandatory plan events from the CCaR pull' : SP.fyText(f.fy) + ' UFR tracker, loaded ' + ui_day(f.at))).join(' · ')) + ' · '
    + '<span id="uiUfrN">' + (V.n === V.all ? SP.fmtInt(V.all) + (V.all === 1 ? ' line' : ' lines') : SP.fmtInt(V.n) + ' of ' + SP.fmtInt(V.all) + ' lines') + '</span></span></div>'
    + '<p class="ovshown' + (M.shown.all ? '' : ' filtered') + '">' + ui_e(M.shown.text) + '</p>' + ui_ufrMandCard(V, vo) + ui_edFormHtml() + '<div id="uiUfrRes">' + ui_ufrBody(M, V) + '</div>' + ui_edBelowHtml(V);
}
// the Find box narrows as it is typed in: only what is below the bar is drawn again, so the box keeps the keyboard
// §43 one line moved to a rank: the group's whole order is kept as the keeper's from then on. typed: from the rank box, whose
// change comes as the box is left with Tab, so the redraw waits until the keyboard has reached the next control (ui_schedule;
// drawn at once it handed the keyboard to the page, review B4); a drag or ▲ ▼ Top draws at once.
function ui_ufrRank(e, to, typed) {
  const st = ui_state() || {}, n = Math.round(Number(to)), draw = typed ? ui_schedule : ui_render;
  if (!isFinite(n) || String(to).trim() === '') { ui_say('A rank is a whole number from 1 to ' + e.n + '; “' + e.title + '” stays at ' + (e.rank || 'its place') + '.', 'warn'); draw(); return; }
  const list = SP.ufrMove(ui_pubState().lists, st.ufrRank, e.gk, e.rk, n);
  if (!list) { draw(); return; }
  const at = list.findIndex(x => x.k === e.rk) + 1;
  if (e.pos && ui_rsLive() && list.length) ui.rs.moved = { gk: e.gk, rk: e.rk, from: e.rank, to: at };   // §68 the line just moved, lit until another is
  if (SP.setUfrRank(e.gk, list)) ui_say('“' + e.title + '” is rank ' + at + ' of ' + e.n + (n !== at ? ' (' + n + ' is outside 1 to ' + e.n + ')' : '') + '. The list is in your ranking.', 'ok');
  draw();
}
function ui_ufrRedraw() {
  if (ui.hold) { ui.held = true; return; }
  const box = document.getElementById('uiUfrRes'), M = ui_model();
  if (!box || !M) return;
  const V = ui_ufrData(M);
  box.innerHTML = ui_ufrBody(M, V);
  const n = document.getElementById('uiUfrN');
  if (n) n.textContent = V.n === V.all ? SP.fmtInt(V.all) + (V.all === 1 ? ' line' : ' lines') : SP.fmtInt(V.n) + ' of ' + SP.fmtInt(V.all) + ' lines';
  const c = document.querySelector('[data-act=ufrclear]');
  if (c) c.disabled = !(ui.ufr.pmo !== null || ui.ufr.ap !== null || ui.ufr.fy !== null || ui.ufr.status !== null || !!ui.ufr.kind || ui.ufr.q !== '');
  ui_fchips(); ui_layout(); ui_printPicks();
}

// SRRB (CONTRACT §44): every plan event marked Yes in the CCaR pull's SRRB column, one line a plan event title, with its PMO
// and its plan amounts by service. Under Tools (§76). Nothing here changes the plan.
function ui_srrbData(M) {
  const U = ui.srrb, V = SP.srrbView(M, ui_pulls(), ui_view(), U);
  // a pick the list no longer holds (a switch went off, a new pull came in) is kept, and said (ui_keepPicks, review B6)
  V.picks = ui_keepPicks(U, V.picks, ['pmo', 'ap', 'fy']);
  return V;
}
// the words are §50's too (the download writes what the page shows), so they are said in one place
function ui_srrbMonths(l) { return SP.srrbMonthsText(l); }
function ui_srrbBody(M, V) {
  const m = c => '<td class="n" data-c="' + c + '">' + ui_e(SP.fmtM(c)) + '</td>';
  const tile = ui_tile;
  const req = n => SP.fmtInt(n) + (n === 1 ? ' requirement' : ' requirements');
  const bars = (id, head, items) => ui_bars(id, head, items, SP.fmtM, 'Nothing to show.');
  if (!V.n) return '<p class="none" id="uiSrrbNone">' + (V.unob && !V.all ? 'Every plan event marked Yes is obligated (Actual Execution): none is still to obligate. All lines shows them.'
    : !V.all ? 'No plan event is marked Yes in the SRRB column' + (M.shown.all ? '' : ' among what the filter bar shows') + '.' : 'No SRRB requirement matches. Clear filters shows the whole list.') + '</p>';
  const cols = 5 + V.svc.length;
  let zebra = 0;
  const rows = V.groups.map(g => '<tr class="ugrp"><th colspan="' + cols + '" scope="colgroup">' + ui_e(g.apLabel) + ' ' + SP.fyText(g.fy) + '</th></tr>' + g.lines.map(l => {
    const alt = (zebra++ % 2) ? 'alt' : '';
    return '<tr class="' + alt + '" data-srrb="' + ui_e(l.id) + '"><th scope="row" class="lab"><button type="button" class="tg" data-act="reqfind" data-q="' + ui_e(l.title) + '" data-ap="' + ui_e(l.ap) + '" data-fy="' + ui_e(l.fy) + '" data-fkey="srrbopen:' + ui_e(l.id) + '">' + ui_e(l.title) + '</button>'
      + '<span class="fsub">' + ui_e(l.ccars.length ? l.ccars.join(', ') : 'no CCaR record') + '</span>'
      + (l.other ? '<span class="fsub srrbother">' + ui_e(SP.fmtM(l.other)) + ' ($M) of this plan event is on rows not marked Yes, and is not counted</span>' : '')
      + (l.obl ? '<span class="fsub srrbobl">' + ui_e(SP.fmtM(l.obl)) + ' ($M) of it is obligated, and is not counted</span>' : '') + '</th>'
      + '<td class="srrbpmo">' + l.pmos.map(p => '<span class="srrbp"><span class="usw" style="background:' + SP.publishColor(p.key, false) + '" aria-hidden="true"></span>' + ui_e(p.label) + '</span>').join('') + '</td>'
      + '<td class="srrbdt">' + ui_e(ui_srrbMonths(l)) + '</td>' + l.amt.map(m).join('') + '<td class="n utot" data-c="' + l.sum + '">' + ui_e(SP.fmtM(l.sum)) + '</td><td class="uexec">Yes</td></tr>';
  }).join('')).join('');
  const topPmo = V.byPmo[0], topSvc = V.bySvc.slice().sort((a, b) => b.sum - a.sum)[0];
  return '<div class="tiles">'
    + tile('sum', V.unob ? 'Unobligated, requiring an SRRB form ($M)' : 'Requiring an SRRB form ($M)', ui_e(SP.fmtM(V.total.sum)), req(V.n) + ', ' + SP.fmtInt(V.groups.length) + (V.groups.length === 1 ? ' appropriation and year' : ' appropriations and years'), V.total.sum)
    + tile('n', 'Requirements', SP.fmtInt(V.n), (V.unob ? 'plan events marked Yes and still to obligate, over ' : 'plan events marked Yes, over ') + SP.fmtInt(V.byPmo.length) + (V.byPmo.length === 1 ? ' PMO' : ' PMOs'), V.n)
    + tile('pmo', 'Largest PMO', topPmo ? ui_e(topPmo.label) : '-', topPmo ? ui_e(SP.fmtM(topPmo.sum)) + ' ($M)' : '', topPmo ? topPmo.sum : 0)
    + tile('svc', 'Largest service', topSvc && topSvc.sum ? ui_e(topSvc.label) : '-', topSvc && topSvc.sum ? ui_e(SP.fmtM(topSvc.sum)) + ' ($M)' : '', topSvc ? topSvc.sum : 0)
    + '</div><div class="pmotwo">' + bars('pmo', 'SRRB requirements by PMO ($M)', V.byPmo) + bars('svc', 'SRRB requirements by service ($M)', V.bySvc) + '</div>'
    + ui_listHead('srrb', V.unob ? 'Every requirement still to obligate that needs an approved SRRB form' : 'Every requirement that needs an approved SRRB form', V.n) + '<div class="fsheet tw"><table class="grid findt ufrt srrbt" id="uiSrrbT"><thead><tr class="hd"><th scope="col" class="lab">Requirement (Plan Event Title)</th><th scope="col">PMO</th><th scope="col">Award date</th>'
    + V.svc.map(x => '<th scope="col" class="n">' + ui_e(x.label) + '</th>').join('') + '<th scope="col" class="n">Total ($M)</th><th scope="col">SRRB</th></tr></thead><tbody>' + rows
    + '<tr class="band"><th colspan="3" scope="row">Total</th>' + V.total.amt.map(m).join('') + m(V.total.sum) + '<td></td></tr></tbody></table></div>'
    + '<p class="cardnote findnote">Figures are $M: ' + (V.unob ? 'each plan event’s amounts in the CCaR plan on its rows marked Yes and not yet obligated (not Actual Execution); what is obligated is not counted. ' : 'each plan event’s amounts in the CCaR plan, awarded or not, on its rows marked Yes. ') + 'One line is one plan event title within an appropriation and fiscal year, over every CCaR record it is on. '
    + 'The filter bar above (services, lanes and its boxes) narrows the list and every total. Press a requirement to open it in Requirements.</p>';
}
function ui_vSrrb(M) {
  const V = ui_srrbData(M), U = ui.srrb;
  const head = '<div class="ovhead"><h2 class="ovtitle">SRRB requirements</h2>';
  if (!V.has) return head + '</div><p class="none" id="uiSrrbEmpty">The CCaR pull loaded has no column headed SRRB, so there is nothing to list. In the pull, a row that needs an approved Service Requirements Review Board form says Yes in that column.</p>';
  // with nothing marked Yes among what the bar shows, the page says so and draws no boxes, unless a box keeps a pick nothing
  // shown (ui_keepPicks): then its box and chip are drawn, so it is seen and can be taken off (review B6)
  if (!V.all && !U.ob && !V.picks.lost.length) return head + '</div><p class="ovshown' + (M.shown.all ? '' : ' filtered') + '">' + ui_e(M.shown.text) + '</p><p class="none" id="uiSrrbEmpty">No plan event is marked Yes in the SRRB column' + (M.shown.all ? '' : ' among what the filter bar shows') + '.</p>';
  const sel = (f, label, opts, cur) => ui_pickSel('srrbf', cur, f, label, opts);
  const filtered = U.pmo !== null || U.ap !== null || U.fy !== null || U.q !== '' || !!U.ob;
  // §76 Show: every line, or only what is still to obligate (Brad, 4 Dec 2026). The view-only copy has it too.
  const show = '<span class="seg ukind" role="group" aria-label="Show" data-narrow>' + [['', 'All lines'], ['unob', SP.UNOB_WORD + ' only']].map(([v, w]) => '<button type="button" data-act="srrbob" data-v="' + v
    + '" data-fkey="srrbob:' + (v || '*') + '" aria-pressed="' + ((U.ob || '') === v ? 'true' : 'false') + '">' + w + '</button>').join('') + '</span>';
  return '<div class="findbar pmobar ufrbar">' + show + sel('pmo', 'Choose your PMO', V.picks.pmos, U.pmo) + sel('ap', 'Appropriation', V.picks.aps, U.ap) + sel('fy', 'FY', V.picks.fys, U.fy)
    + '<label>Find <input type="search" id="uiSrrbQ" data-fkey="srrbq" data-narrow="Find" value="' + ui_e(U.q) + '" placeholder="plan event or CCaR number" size="24"></label>'
    + '<span class="grow"></span><button type="button" data-act="srrbclear" data-fkey="srrbclear"' + (filtered ? '' : ' disabled') + '>Clear filters</button></div>'
    + head + '<span class="ovsub">Plan events marked Yes in the CCaR pull’s SRRB column' + (U.ob ? ', ' + SP.UNOB_WORD.toLowerCase() + ' only' : '') + ' · Data through ' + ui_e(M.asOfLabel) + ' · '
    + '<span id="uiSrrbN">' + (V.n === V.all ? SP.fmtInt(V.all) + (V.all === 1 ? ' requirement' : ' requirements') : SP.fmtInt(V.n) + ' of ' + SP.fmtInt(V.all) + ' requirements') + '</span></span></div>'
    + '<p class="ovshown' + (M.shown.all ? '' : ' filtered') + '">' + ui_e(M.shown.text) + '</p>' + ui_lostNote(V.picks.lost, 'SRRB requirement', 'Clear filters')
    + '<div id="uiSrrbRes">' + ui_srrbBody(M, V) + '</div>';
}
// the Find box narrows as it is typed in: only what is below the bar is drawn again, so the box keeps the keyboard
function ui_srrbRedraw() {
  if (ui.hold) { ui.held = true; return; }
  const box = document.getElementById('uiSrrbRes'), M = ui_model();
  if (!box || !M) return;
  const V = ui_srrbData(M);
  box.innerHTML = ui_srrbBody(M, V);
  const n = document.getElementById('uiSrrbN');
  if (n) n.textContent = V.n === V.all ? SP.fmtInt(V.all) + (V.all === 1 ? ' requirement' : ' requirements') : SP.fmtInt(V.n) + ' of ' + SP.fmtInt(V.all) + ' requirements';
  const c = document.querySelector('[data-act=srrbclear]');
  if (c) c.disabled = !(ui.srrb.pmo !== null || ui.srrb.ap !== null || ui.srrb.fy !== null || ui.srrb.q !== '' || !!ui.srrb.ob);
  ui_fchips(); ui_layout(); ui_printPicks();
}

// §75 CONTINUING RESOLUTION (CR) CASH NEEDS: the CR's dates, a Summary tab and a tab per appropriation, each service's
// requirements under it, by the CR's columns (SP.crCols: the start month whole, every later month in halves). The figures are
// SP.crView's; nothing here adds them up again. The dates are this browser's to remember (sfcbsp.cr), never the file's.
const UI_CR_KEY = 'sfcbsp.cr';
function ui_crToday() { return SP.localDay(); }
// a CR date the boxes take: a real day from 1 Jan 1990 to 31 Dec 2100, the boxes' own min and max
function ui_crOk(v) { return typeof v === 'string' && v >= '1990-01-01' && v <= '2100-12-31' && SP.crFyOf(v) !== null; }
// the dates shown: those remembered, else today through the end of the fourth month after (Brad's example: 12 Dec to April).
// What this browser remembers is shared by every APEX file opened in it, so a date that is not one (0002-02-07, kept by an
// older APEX from a year typed in part, review B1) is passed over, never shown or used.
function ui_crDates() {
  const C = ui.cr;
  if (!C.start || !C.end) {
    try { const o = JSON.parse(window.localStorage.getItem(UI_CR_KEY) || 'null'); if (o && typeof o === 'object') { if (!C.start && ui_crOk(o.start)) C.start = o.start; if (!C.end && ui_crOk(o.end)) C.end = o.end; } } catch (e) { /* none kept */ }
  }
  if (!C.start) C.start = ui_crToday();
  if (!C.end) { const y = Number(C.start.slice(0, 4)), m = Number(C.start.slice(5, 7)) + 4, yy = y + Math.floor((m - 1) / 12), mm = (m - 1) % 12 + 1;
    C.end = yy + '-' + SP.pad2(mm) + '-' + SP.pad2(new Date(Date.UTC(yy, mm, 0)).getUTCDate()); }
  return C;
}
function ui_crKeep() { try { window.localStorage.setItem(UI_CR_KEY, JSON.stringify({ start: ui.cr.start, end: ui.cr.end })); } catch (e) { /* kept for this page only */ } }
// a CR date box's rules for ui_dateChanged: the view draws it again, so a date typed waits for the box to be left or Enter
function ui_crBox(el) {
  const f = el.getAttribute('data-f'), name = f === 'start' ? 'CR starts' : 'CR ends';
  return { el, key: 'crd:' + f, ok: ui_crOk, cur: () => ui_crDates()[f], back: cur => cur, hold: true,
    // left with Tab the redraw waits until the keyboard has reached the next control (ui_schedule); Enter or the calendar keep it here
    take: (v, left) => { ui_crDates(); ui.cr[f] = v; ui_crKeep(); ui_say(name + ' set to ' + SP.dayWords(v) + '.', 'ok'); if (left) ui_schedule(); else ui_render(); },
    name, need: 'a whole date, its day, month and year, from 1990 to 2100', must: name + ' must be a whole date from 1 Jan 1990 to 31 Dec 2100',
    as: v => SP.dayWords(v), uses: cur => 'the CR ' + (f === 'start' ? 'starts ' : 'ends ') + SP.dayWords(cur) };
}
function ui_crData(M) { const C = ui_crDates(); return SP.crView(M, { start: C.start, end: C.end }); }
function ui_crEvents(l) { return SP.crEventsText(l); }   // the workbook's words too
function ui_crOutWords(V) {
  const o = V.out, out = [], f = c => '$' + SP.fmtM(c) + 'M';
  if (o.before) out.push(f(o.before) + ' dated before the CR starts and still not obligated (late)');
  if (o.nodate) out.push(f(o.nodate) + ' with no award date');
  if (o.after) out.push(f(o.after) + ' dated after the CR ends');
  if (o.prior) out.push(f(o.prior) + ' of earlier fiscal years dated inside the CR (a CR does not limit it)');
  if (o.mand) out.push(f(o.mand) + ' of Mandatory dated inside the CR');
  if (o.obligated) out.push(f(o.obligated) + ' of ' + SP.fyText(V.fy) + ' Discretionary dated inside the CR and already obligated (Actual Execution)');
  return out;
}
function ui_crTable(V, A) {
  const m = c => '<td class="n" data-c="' + c + '">' + ui_e(SP.fmtM(c)) + '</td>';
  const nc = V.cols.length, cols = 3 + nc;
  const head = '<thead><tr class="hd"><th scope="col" class="lab">Requirement</th><th scope="col">PMO</th><th scope="col">Plan events (award date)</th>'
    + V.cols.map(c => '<th scope="col" class="n" title="' + ui_e(SP.dayWords(c.from) + ' to ' + SP.dayWords(c.to)) + '">' + ui_e(c.label) + '</th>').join('') + '<th scope="col" class="n">Total ($M)</th></tr></thead>';
  let zebra = 0;
  const body = A.svcs.map(S => '<tr class="ugrp"><th colspan="' + (cols + 1) + '" scope="colgroup">' + ui_e(S.label) + '</th></tr>' + S.lines.map(l =>
    '<tr class="' + ((zebra++ % 2) ? 'alt' : '') + '" data-cr="' + ui_e(l.key) + '"><th scope="row" class="lab"><button type="button" class="tg" data-act="reqfind" data-q="' + ui_e(l.ccar || l.title) + '" data-ap="' + ui_e(A.ap) + '" data-fy="' + V.fy + '" data-fkey="cropen:' + ui_e(A.ap + '|' + S.i + '|' + l.key) + '">' + ui_e(l.title) + '</button>'
    + '<span class="fsub">' + ui_e(l.ccar || 'no CCaR record') + (l.tags.length ? ' · ' + ui_e(l.tags.join(', ')) : '') + '</span></th>'
    + '<td>' + ui_e(l.pmo) + '</td><td class="crev">' + ui_e(ui_crEvents(l)) + '</td>' + l.amt.map(m).join('') + '<td class="n utot" data-c="' + l.sum + '">' + ui_e(SP.fmtM(l.sum)) + '</td></tr>').join('')
    + '<tr class="usub"><th colspan="3" scope="row">Subtotal, ' + ui_e(S.label) + '</th>' + S.amt.map(m).join('') + m(S.sum) + '</tr>').join('');
  return '<div class="fsheet tw"><table class="grid findt ufrt crt" id="uiCrT">' + head + '<tbody>' + body
    + '<tr class="utotal band"><th colspan="3" scope="row">Total, ' + ui_e(A.apLabel) + ' ' + SP.fyText(V.fy) + '</th>' + A.amt.map(m).join('') + m(A.sum) + '</tr></tbody></table></div>';
}
function ui_crSummary(V) {
  const m = c => '<td class="n" data-c="' + c + '">' + ui_e(SP.fmtM(c)) + '</td>';
  const head = '<thead><tr class="hd"><th scope="col" class="lab">Appropriation and service</th>' + V.cols.map(c => '<th scope="col" class="n" title="' + ui_e(SP.dayWords(c.from) + ' to ' + SP.dayWords(c.to)) + '">' + ui_e(c.label) + '</th>').join('')
    + '<th scope="col" class="n">Total ($M)</th></tr></thead>';
  const body = V.aps.map(A => '<tr class="ugrp"><th colspan="' + (V.cols.length + 2) + '" scope="colgroup">' + ui_e(A.apLabel) + ' ' + SP.fyText(V.fy) + '</th></tr>'
    + A.svcs.map(S => '<tr><th scope="row" class="lab">' + ui_e(S.label) + '</th>' + S.amt.map(m).join('') + m(S.sum) + '</tr>').join('')
    + '<tr class="usub"><th scope="row">Subtotal, ' + ui_e(A.apLabel) + '</th>' + A.amt.map(m).join('') + m(A.sum) + '</tr>').join('');
  return '<div class="fsheet tw"><table class="grid findt ufrt crt" id="uiCrS">' + head + '<tbody>' + body
    + '<tr class="utotal band"><th scope="row">Total CR cash need, every appropriation</th>' + V.total.amt.map(m).join('') + m(V.total.sum) + '</tr></tbody></table></div>';
}
// §106 the By PMO table, under the Summary: each office's CR need by period, adding up to the total (Brad, 15 Dec 2026:
// "I need a PMO summary"). With one office picked, its row alone.
function ui_crByPmo(V, one) {
  const m = c => '<td class="n" data-c="' + c + '">' + ui_e(SP.fmtM(c)) + '</td>', rows = SP.crByPmo(V);
  if (!rows.length) return '';
  const head = '<thead><tr class="hd"><th scope="col" class="lab">PMO</th>' + V.cols.map(c => '<th scope="col" class="n" title="' + ui_e(SP.dayWords(c.from) + ' to ' + SP.dayWords(c.to)) + '">' + ui_e(c.label) + '</th>').join('')
    + '<th scope="col" class="n">Total ($M)</th></tr></thead>';
  const body = rows.map((o, k) => '<tr class="' + (k % 2 ? 'alt' : '') + '" data-pmo="' + ui_e(o.key) + '"><th scope="row" class="lab">' + ui_e(o.label) + '<span class="fsub">' + SP.fmtInt(o.n) + (o.n === 1 ? ' requirement line' : ' requirement lines') + '</span></th>' + o.amt.map(m).join('') + m(o.sum) + '</tr>').join('');
  return '<h3 class="pmoall" id="uiCrByPmoH">' + (one ? 'This PMO’s CR cash need ($M)' : 'By PMO ($M)') + '</h3><div class="fsheet tw"><table class="grid findt ufrt crt" id="uiCrP">' + head + '<tbody>' + body
    + (one ? '' : '<tr class="utotal band"><th scope="row">Total CR cash need, every PMO</th>' + V.total.amt.map(m).join('') + m(V.total.sum) + '</tr>') + '</tbody></table></div>';
}
function ui_vCr(M) {
  const C = ui_crDates(), V0 = SP.crView(M, { start: C.start, end: C.end });
  // §106 (item 205) one PMO's page: SP.crPmoOf keeps the lines that name the office, and everything below draws it as it draws All
  const offices = SP.crPmosOf(V0);
  if (C.pmo !== null && !offices.some(p => p.key === C.pmo)) C.pmo = null;
  const V = C.pmo === null ? V0 : SP.crPmoOf(V0, C.pmo), P0 = C.pmo === null ? null : V.pmo;
  const pick = offices.length > 1 || P0 ? '<label>PMO <select data-act="crpmo" data-f="pmo" data-fkey="crpmo" id="uiCrPmo" data-narrow><option value="' + UI_FIND_ALL + '">All PMOs</option>'
    + offices.map(p => '<option value="=' + ui_e(p.key) + '"' + (P0 && P0.key === p.key ? ' selected' : '') + '>' + ui_e(p.label) + '</option>').join('') + '</select></label>' : '';
  const date = (f, lab) => '<label>' + lab + ' <input type="date" data-act="crd" data-f="' + f + '" data-fkey="crd:' + f + '" min="1990-01-01" max="2100-12-31" value="' + ui_e(C[f]) + '"></label>';
  let html = '<div class="findbar pmobar ufrbar crbar">' + date('start', 'CR starts') + date('end', 'CR ends') + pick + '<span class="grow"></span>'
    + (V0.ok && V0.n ? '<button type="button" class="dlbtn" data-act="crdl" data-fkey="crdl">Download CR cash needs (Excel)</button>' : '') + '</div>'
    + '<div class="ovhead"><h2 class="ovtitle">Continuing Resolution (CR) cash needs</h2>';
  if (!V.ok) return html + '</div><p class="none" id="uiCrBad">' + ui_e(V.why) + '</p>';
  html += '<span class="ovsub">' + SP.fyText(V.fy) + ' Discretionary not yet obligated, by award date · ' + ui_e(SP.dayWords(V.start)) + ' to ' + ui_e(SP.dayWords(V.end)) + ' · Data through ' + ui_e(M.asOfLabel) + '</span></div>'
    + '<p class="ovshown' + (M.shown.all ? '' : ' filtered') + '">' + ui_e(M.shown.text) + '</p>'
    + (P0 ? '<p class="l3 filtered" id="uiCrPmoLine">' + ui_e(SP.crPmoLine(P0)) + '</p>' : '');
  const outs = ui_crOutWords(V);
  const note = '<p class="cardnote findnote" id="uiCrNote">Figures are $M: each plan event’s ' + SP.fyText(V.fy) + ' Discretionary money that is not Actual Execution, in the column its award date falls in. '
    + 'The month the CR starts in is one column; every later month is two, the 1st to the 15th and the 16th to its end. '
    + (outs.length ? 'Not counted: ' + ui_e(outs.join('; ')) + '.' : 'Nothing else of ' + SP.fyText(V.fy) + ' Discretionary is left out.') + ' Press a requirement to open it in Requirements.</p>';
  if (!V.n) return html + '<p class="none" id="uiCrNone">' + (P0 ? ui_e(P0.label) + ' has no ' + SP.fyText(V.fy) + ' Discretionary money still to obligate with an award date in this CR.' : 'No ' + SP.fyText(V.fy) + ' Discretionary money still to obligate has an award date in this CR.') + '</p>' + note;
  const tabs = [['', 'Summary']].concat(V.aps.map(A => [A.ap, A.apLabel]));
  if (!tabs.some(x => x[0] === ui.cr.tab)) ui.cr.tab = '';
  const A = V.aps.find(x => x.ap === ui.cr.tab);
  html += '<div class="tiles">' + ui_tile('sum', 'CR cash need ($M)', ui_e(SP.fmtM(V.total.sum)), SP.fmtInt(V.n) + (V.n === 1 ? ' requirement line' : ' requirement lines') + ', ' + SP.fmtInt(V.aps.length) + (V.aps.length === 1 ? ' appropriation' : ' appropriations'), V.total.sum)
    + V.aps.map(x => ui_tile('ap-' + x.ap, ui_e(x.apLabel) + ' ($M)', ui_e(SP.fmtM(x.sum)), SP.fmtInt(x.n) + (x.n === 1 ? ' line' : ' lines'), x.sum)).join('') + '</div>'
    + '<span class="seg crtabs" role="group" aria-label="Appropriation">' + tabs.map(([v, w]) => '<button type="button" data-act="crtab" data-v="' + ui_e(v) + '" data-fkey="crtab:' + ui_e(v) + '" aria-pressed="' + (v === ui.cr.tab ? 'true' : 'false') + '">' + ui_e(w) + '</button>').join('') + '</span>'
    + (A ? ui_crTable(V, A) : ui_crSummary(V) + ui_crByPmo(V, !!P0)) + note;
  return html;
}
function ui_crDownload() {
  const M = ui_hasData() ? ui_model() : null;
  if (!M) return;
  ui_busy('the CR cash needs', async () => {
    const V = ui_crData(M);
    if (!V.ok || !V.n) { ui_say(V.ok ? 'There is nothing in this CR to download.' : V.why, 'warn'); return; }
    const today = ui_crToday(), bytes = await SP.crBytes(V, { asOfLabel: M.asOfLabel, shown: M.shown.text, notOut: ui_crOutWords(V), today }), name = SP.crFileName(V, M, today);
    SP.download(name, bytes, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    ui_say('Wrote “' + name + '” (a Summary, a By PMO sheet and ' + V.aps.length + (V.aps.length === 1 ? ' appropriation tab' : ' appropriation tabs') + ') as a download: ' + SP.DOWNLOAD_WHERE, 'ok');
  });
}

// §50 DOWNLOAD THIS LIST: a button beside each narrowable list (Requirements, My PMO, Unfunded, SRRB) that saves exactly the
// lines on screen as one Excel sheet, in the keeper's file and in a view-only copy alike: it only reads. The lines are the
// ones the page has just drawn, read through the same functions (ui_findList, ui_myPmoSel, ui_ufrData, ui_srrbData); none
// is worked out a second way. A list with nothing in it has no button.
const UI_LIST_PAGE = { find: 'Requirements', pmo: 'My PMO', ufr: 'Unfunded', srrb: 'SRRB' };
function ui_listBtn(kind, what) {
  if (!SP.LIST_DL || !ui_fn('listSpec')) return '';
  return '<p class="dlrow"><button type="button" class="dlbtn" data-act="listdl" data-l="' + kind + '" data-fkey="listdl:' + kind + '" aria-label="Download this list (Excel): '
    + ui_e(what) + ', as shown">Download this list (Excel)</button></p>';
}
function ui_listHead(kind, head, n) {
  const b = n > 0 ? ui_listBtn(kind, head.toLowerCase()) : '';
  return b ? '<div class="dlhead"><h3 class="pmoall">' + ui_e(head) + '</h3>' + b + '</div>' : '<h3 class="pmoall">' + ui_e(head) + '</h3>';
}
// what was picked on the page, in words: each picker that is not on All, and the Find box
function ui_listPicks(kind, M) {
  const out = [], lab = (opts, v) => { const o = opts.find(p => p[0] === v); return o ? o[1] : v; };
  const q = w => w ? 'Find “' + w + '”' : '';
  if (kind === 'find') {
    const F = ui.find, P = ui_reqPicks(ui_reqs(M));
    if (F.q.trim()) out.push(q(F.q.trim()));
    if (F.pmo !== null) out.push('PMO: ' + lab(P.pmos, F.pmo));
    if (F.ap !== null) out.push('Appropriation: ' + lab(P.aps, F.ap));
    if (F.fy !== null) out.push('FY: ' + lab(P.fys, F.fy));
    if (F.st) out.push('Projected award: ' + lab(UI_FIND_ST, F.st));
    if (F.ord) out.push('Order: ' + lab(UI_FIND_ORD, F.ord));
  } else if (kind === 'pmo') {
    const X = ui_myPmoSel(M);
    out.push('PMO: ' + X.label);
    out.push('FY: ' + (X.S.fy === null ? 'All' : lab(X.fys, X.S.fy)));
  } else if (kind === 'ufr') {
    const U = ui.ufr, V = ui_ufrData(M);
    if (U.ap !== null) out.push('Appropriation: ' + lab(V.picks.aps, U.ap));
    if (U.pmo !== null) out.push('PMO: ' + lab(V.picks.pmos, U.pmo));
    if (U.fy !== null) out.push('FY: ' + lab(V.picks.fys, U.fy));
    if (U.status !== null) out.push('Funding status: ' + lab(V.picks.statuses, U.status));
    if (U.q.trim()) out.push(q(U.q.trim()));
  } else if (kind === 'srrb') {
    const U = ui.srrb, V = ui_srrbData(M);
    if (U.pmo !== null) out.push('PMO: ' + lab(V.picks.pmos, U.pmo));
    if (U.ap !== null) out.push('Appropriation: ' + lab(V.picks.aps, U.ap));
    if (U.fy !== null) out.push('FY: ' + lab(V.picks.fys, U.fy));
    if (U.ob) out.push('Show: ' + SP.UNOB_WORD + ' only');
    if (U.q.trim()) out.push(q(U.q.trim()));
  }
  return out.filter(Boolean).join(' · ');
}
// the list as the page shows it now, laid out for the sheet (null when there is nothing listed)
function ui_listOf(kind, M) {
  let L = null, title = '';
  if (kind === 'find') {
    const list = ui_findList(M), shown = list.slice(0, UI_FIND_MAX);
    if (!shown.length) return null;
    L = SP.listOfFind(shown, list.lead);
    title = 'Requirements - the list as shown' + (list.length > shown.length ? ' (the first ' + shown.length + ' of ' + list.length + ' matches, as on the page)' : '');
  } else if (kind === 'pmo') {
    const X = ui_myPmoSel(M);
    if (!X.mine.length) return null;
    L = SP.listOfPmo(X.mine);
    title = 'My PMO - ' + X.label + ' - every requirement, as shown';
  } else if (kind === 'ufr') {
    const V = ui_ufrData(M);
    if (!V.n) return null;
    L = SP.listOfUfr(V);
    title = 'Unfunded requirements (UFR) - the list as shown, by rank ($K)';
  } else if (kind === 'srrb') {
    const V = ui_srrbData(M);
    if (!V.n) return null;
    L = SP.listOfSrrb(V);
    title = 'SRRB requirements' + (V.unob ? ', ' + SP.UNOB_WORD.toLowerCase() + ' only' : '') + ' - the list as shown ($M)';
  } else return null;
  return Object.assign(L, { page: UI_LIST_PAGE[kind], title, asOfLabel: M.asOfLabel, picks: ui_listPicks(kind, M), shown: M.shown.text });
}
function ui_listDownload(kind) {
  const M = ui_hasData() ? ui_model() : null;
  if (!M || !UI_LIST_PAGE[kind]) return;
  ui_busy('the list', async () => {
    const L = ui_listOf(kind, M);
    if (!L) { ui_say('There is nothing listed to download.', 'warn'); return; }
    const today = SP.localDay();
    L.today = today;
    const bytes = await SP.listBytes(L), name = SP.listFileName(M, UI_LIST_PAGE[kind], today);
    SP.download(name, bytes, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    const n = L.rows.filter(r => r.k === 'line').length;
    ui_say('Wrote “' + name + '” (' + SP.fmtInt(n) + (n === 1 ? ' line' : ' lines') + ', as on the page) as a download: ' + SP.DOWNLOAD_WHERE, 'ok');
  });
}

// PUBLISH SPEND PLAN (CONTRACT §33): the PDFs for each appropriation and each PMO, the unfunded list they read, and what
// is typed once and kept in the plan (descriptions, the names and the emblem on every document).
// ---------------------------------------------------------------------------------------------------------------
// a published plan counts every service and lane, whatever this browser's switches: with a switch off it builds its own model
function ui_pubModel(M) {
  if (M && M.shown && M.shown.all) return M;
  if (!ui.pubM) ui.pubM = SP.buildModel(ui_pulls(), ui_settings(), SP.defaultView(), ui_bae());
  return ui.pubM;
}
// THE UNFUNDED LIST (§33.3, §39): the lists loaded, and for the keeper of the plan the import button, Remove and what to
// check. Drawn in Settings with its controls and on Publish PDFs as what is loaded.
function ui_ufrNotes(P, D) {
  return Object.keys(P.ufr).sort().flatMap(k => (P.ufr[k].notes || []).map(n => SP.fyText(k) + ' tracker, ' + n)).concat(D.flags).concat(P.rank ? P.rank.flags : [])
    .concat(D.ufrSkipped.map(x => SP.apLabel(x.ap) + ' ' + SP.fyText(x.fy) + ': ' + SP.fmtInt(x.n) + ' unfunded line' + (x.n === 1 ? ' is' : 's are') + ' not shown, because APEX shows no figures for that appropriation and year.'));
}
function ui_ufrBlock(P, D, o) {
  const fks = Object.keys(P.ufr).sort(), out = [];
  out.push('<h3 class="sub" id="' + (o.edit ? 'ui-setufr' : 'ui-pubufr') + '">Unfunded list</h3><p class="note">The UFR tracker workbook, one per fiscal year: its O&amp;M, Full Fund, Initial Spares and OPN tabs are read, by their column titles. '
    + 'Required on a spend plan is Approved plus the unfunded amount for that CCaR record.' + (o.edit ? ' The list is shown under Tools, Unfunded, and printed on the published PDFs.' : '') + '</p>');
  // a year whose tracker is not in the plan holds only lines added by hand (its tracker was removed): it is said so, with no
  // Remove, since there is no tracker list to remove. It was drawn as “unnamed file”, loaded on no day, with a Remove that did
  // nothing (found with review B10).
  const raw = (ui_state() || {}).ufr || {};
  out.push(fks.length ? '<ul class="speclist" id="' + o.id + '">' + fks.map(k => {
    const f = P.ufr[k], tot = f.lines.reduce((n, l) => n + l.total, 0), lns = SP.fmtInt(f.lines.length) + ' line' + (f.lines.length === 1 ? '' : 's');
    if (!Object.prototype.hasOwnProperty.call(raw, k)) return '<li>' + ui_e(SP.fyText(k)) + ': no tracker loaded · ' + lns + ' added by hand · ' + ui_e(SP.fmtUsd(tot)) + '</li>';
    return '<li>' + ui_e(SP.fyText(k)) + ': “' + ui_e(f.name || 'unnamed file') + '”, loaded ' + ui_e(ui_day(f.importedAt)) + ' · ' + lns + ' · '
      + ui_e(SP.fmtUsd(tot)) + (o.edit ? ' <button type="button" data-act="ufrdel" data-fy="' + ui_e(k) + '" data-fkey="ufrdel:' + ui_e(k) + '">Remove</button>' : '') + '</li>';
  }).join('') + '</ul>' : '<p class="none" id="' + o.id + '">No unfunded list is loaded: Required equals Approved on every line.</p>');
  if (o.edit) out.push('<p class="acts"><button type="button" data-act="ufrpick" data-fkey="ufrpick">Import unfunded list…</button>'
    + '<input type="file" id="uiUfrFile" data-act="ufrfile" multiple accept=".xlsx" hidden></p>');
  if (o.notes) {
    const notes = ui_ufrNotes(P, D);
    if (notes.length) out.push('<h4 class="sub">To check on the unfunded list (' + notes.length + ')</h4><ul class="speclist pubnotes" id="uiUfrNotes">' + notes.map(n => '<li>' + ui_e(n) + '</li>').join('') + '</ul>');
  }
  return out.join('');
}
function ui_pubState() {
  const st = ui_state() || {};
  // §43 the unfunded lists in the keeper's ranking: what every view, the PDFs and a view-only copy show
  const raw0 = st.ufr && typeof st.ufr === 'object' ? st.ufr : {};
  // §69 the keeper's own lines and edits, on top of the tracker as imported
  const ed = ui_fn('ufrEdited') ? SP.ufrEdited(raw0, st.ufrEdits) : { ufr: raw0, deleted: [], orphan: [], flags: [] }, raw = ed.ufr;
  const ranked = lists => (ui_fn('ufrRanked') ? SP.ufrRanked(lists, st.ufrRank) : { ufr: lists, groups: {}, flags: [] });
  // §45 with the Mandatory switch on, the Unfunded page lists the pull's Mandatory plan events too. The PDFs and Settings
  // read the tracker's lists alone (ufr); the Unfunded page reads both (ufrAll), ranked as one list
  const on = st.ufrMand === true;
  let mand = { on, n: 0, cents: 0, overlap: [], combined: [], pairs: [], apart: [], avail: 0, availCents: 0 }, lists = raw;
  if (ui_fn('ufrWithMandatory')) {
    let Mf = null;
    try { const M = ui_model(); Mf = M ? ui_pubModel(M) : null; } catch (e) { Mf = null; }
    if (Mf) {
      const W = SP.ufrWithMandatory(raw, Mf, st.ufrMandSet, st.ufrPairs);
      mand = { on, n: on ? W.n : 0, cents: on ? W.cents : 0, overlap: [], combined: on ? W.combined || [] : [], pairs: on ? W.pairs || [] : [], apart: on ? W.apart || [] : [], avail: W.n, availCents: W.cents };
      if (on) lists = W.ufr;
    }
  }
  const X = ranked(lists), Xp = lists === raw ? X : ranked(raw);
  return { ufr: Xp.ufr, ufrAll: X.ufr, lists, pub: st.publish && typeof st.publish === 'object' ? st.publish : {}, rank: X, mand, ed };
}
const UI_PUB_PROGRAM = 'F-35 Sustainment';
// §55 TWO DOWNLOADS (Brad, 22 Nov 2026: "a button that allows me to download discretionary and then another button that
// allows me to download discretionary and mandatory. In the discretionary it will put just the discretionary requirements in
// the body of the spend plan and all mandatory requirements at the bottom in the unfundeds. For the mandatory plus
// discretionary download it includes discretionary and mandatory requirements in the body of the spend plan and only my
// uploaded unfunded list at the bottom"). Both count every service, whatever the filter bar shows (§33).
//   'dm'  Discretionary and Mandatory: the body is both lanes; the list at the end is the tracker's, in the keeper's ranking
//   'd'   Discretionary: the body is the Discretionary lane alone; the list at the end is the tracker's and every Mandatory
//         plan event of the pull (§45's lines, whatever the Unfunded page's switch), ranked together in the keeper's ranking
// §74 the picker of a line's Exec ready? or SFCB Action: act is ufrmx/ufrms (a Mandatory line, §49) or ufrlx/ufrls (a tracker line
// or one the keeper added, through its §69 edit), i its registry entry, cls the cell's class
function ui_ufrPick(act, i, l, f, cls, dash) {
  const nm = ui_e(l.title || '(no title)'), td = '<td' + (cls ? ' class="' + cls + '"' : '') + '>';
  return f === 'exec'
    ? td + '<select class="umx" data-act="' + act + '" data-i="' + i + '" data-fkey="' + act + ':' + ui_e(l.id) + '" aria-label="Exec ready? for ' + nm + '">'
      + ['', 'Yes', 'No'].concat(l.exec && !['Yes', 'No'].includes(l.exec) ? [l.exec] : []).map(v => '<option value="' + ui_e(v) + '"' + (l.exec === v ? ' selected' : '') + '>' + (ui_e(v) || dash) + '</option>').join('') + '</select></td>'
    // §56 SFCB Action is one of the tracker's four (Brad's picture of its drop-down); a value that is not one of them (saved before
    // §56, or as the tracker spells it) is still offered, as it was, until another is chosen
    : td + '<select class="ums" data-act="' + act + '" data-i="' + i + '" data-fkey="' + act + ':' + ui_e(l.id) + '" aria-label="SFCB Action for ' + nm + '">'
      + [''].concat(UI_SFCB, l.sfcb && !UI_SFCB.includes(l.sfcb) ? [l.sfcb] : []).map(v => '<option value="' + ui_e(v) + '"' + (l.sfcb === v ? ' selected' : '') + '>' + (ui_e(v) || dash) + '</option>').join('') + '</select></td>';
}
// §56 the SFCB Action a Mandatory line can be given: the UFR tracker's own four, in its order
const UI_SFCB = Object.freeze(['Approved', 'Denied', 'Info Requested', 'Deferred']);
const UI_PUB_MODES = Object.freeze({ d: 'Discretionary', dm: 'Discretionary and Mandatory' });
function ui_pubModelDisc() {
  if (!ui.pubMd) { const V = SP.defaultView(); V.lane.mand = false; ui.pubMd = SP.buildModel(ui_pulls(), ui_settings(), V, ui_bae()); }
  return ui.pubMd;
}
function ui_pubData(M, mode) {
  const P = ui_pubState(), Mfull = ui_pubModel(M);
  if (mode !== 'd') return { Mp: Mfull, P, mode: 'dm', D: SP.publishData(Mfull, P.ufr, P.pub, { fys: ui.pub.fys, settings: ui_settings() }) };
  const st = ui_state() || {}, raw0 = st.ufr && typeof st.ufr === 'object' ? st.ufr : {}, raw = ui_fn('ufrEdited') ? SP.ufrEdited(raw0, st.ufrEdits).ufr : raw0;   // §69
  const W = ui_fn('ufrWithMandatory') ? SP.ufrWithMandatory(raw, Mfull, st.ufrMandSet, st.ufrPairs).ufr : raw;
  const lists = ui_fn('ufrRanked') ? SP.ufrRanked(W, st.ufrRank).ufr : W, Mp = ui_pubModelDisc();
  return { Mp, P, mode: 'd', D: SP.publishData(Mp, lists, P.pub, { fys: ui.pub.fys, settings: ui_settings() }) };
}
// a document as a download in a mode: its name says which, and so does every page (the footer and the notes)
function ui_pubDocAs(d, mode) { return Object.assign({}, d, { file: d.file.replace(/\.pdf$/i, '') + ' - ' + UI_PUB_MODES[mode] + '.pdf' }); }
// the emblem a document prints: none if the plan says so, else the one loaded, else the built-in one (§33.7)
function ui_pubEmblem(P) {
  if (P.pub.noEmblem === true) return null;
  return typeof P.pub.emblem === 'string' ? P.pub.emblem : (typeof SP.EMBLEM_DEFAULT === 'string' ? SP.EMBLEM_DEFAULT : null);
}
function ui_pubCtx(Mp, P) {
  const pulls = ui_pulls(), shown = SP.APS.filter(a => pulls[a.id]);
  const up = SP.uploadAge(shown.map(a => ui_day(pulls[a.id].importedAt)), ui_today());
  let emblem = null;
  const src = ui_pubEmblem(P);
  if (src) {
    try { const b = atob(src.slice(src.indexOf(',') + 1)); emblem = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) emblem[i] = b.charCodeAt(i); }
    catch (e) { emblem = null; }
    if (emblem && !SP.jpegInfo(emblem)) emblem = null;
  }
  return { program: typeof P.pub.program === 'string' ? P.pub.program : UI_PUB_PROGRAM, fm: P.pub.fm && typeof P.pub.fm === 'object' ? P.pub.fm : {}, asOfLabel: Mp.asOfLabel, today: ui_today(), dataDay: up ? up.oldest : '',
    uploaded: up ? up.text + (up.more ? ' (' + up.more + ')' : '') + '.' : '', emblem, model: Mp, bae: ui_rep(Mp), mandOff: !!(Mp.shown && Array.isArray(Mp.shown.lanes) && !Mp.shown.lanes.includes('mand')),
    ufrFiles: Object.keys(P.ufr).sort().map(k => ({ fy: P.ufr[k].fy, name: P.ufr[k].name || '', day: ui_day(P.ufr[k].importedAt) })), pulse: ui_pubPulse() };
}
// §119 what Pulse gives the spend plan PDFs' page 1, in words as its page prints them: the newest message, the next five dates
// (not past), every role and the points of contact; SP.publishPulseFor takes from it what each document prints
function ui_pubPulse() {
  const V = SP.pulseView(ui_today()), C = V.poc || {};
  return { month: SP.monthWords(V.today.slice(0, 7)), msg: V.msg ? { ym: V.msg.ym, h: V.msg.h, t: V.msg.t || '' } : null,
    dates: V.meet.filter(m => !m.past).slice(0, 5).map(m => ({ day: ui_plDay(m.d), nm: ui_plNm(m), w: m.w || '', when: ui_plDays(m.days) })),
    roles: (C.roles || []).map(o => ({ r: o.r, n: o.n })), cols: C.cols || [], rows: C.rows || [], all: C.all || [] };
}
function ui_vPublish(M) {
  const { Mp, P, D } = ui_pubData(M), vo = ui_vo(), Rd = ui_pubData(M, 'd');
  ui.reg.pub = { D, Mp, P, dm: { D, Mp, P }, d: Rd };
  const dOf = id => Rd.D.docs.find(x => x.id === id);
  const out = ['<h2 class="title">Publish spend plan</h2>',
    '<p class="l2">A PDF for each appropriation (every PMO, each fiscal year its own section) and one for each PMO (that PMO’s data only). Each opens with its stoplight, '
    + 'lists Prime Contracts first, and ends with the unfunded list for what it presents. Every service is counted, whatever the filter bar above shows.</p>'
    + '<p class="l2" id="uiPubModes"><strong>Discretionary</strong>: the spend plan is the Discretionary money alone, and the unfunded list at the end is your UFR tracker’s lines and every Mandatory plan event of the CCaR pull, in your ranking. '
    + '<strong>Discretionary and Mandatory</strong>: the spend plan is both, and the unfunded list at the end is your UFR tracker’s lines alone.</p>'];
  const ticked = y => ui.pub.fys === null || ui.pub.fys.includes(y);
  out.push('<div class="acts pmobar pubbar" role="group" aria-label="What to publish"><span class="fl">Fiscal years</span>'
    + D.allFys.map(y => '<label class="chk"><input type="checkbox" data-act="pubfy" data-fy="' + y + '" data-fkey="pubfy:' + y + '"' + (ticked(y) ? ' checked' : '') + '> ' + SP.fyText(y) + '</label>').join('')
    + '<span class="grow"></span><button type="button" class="primary" data-act="pubzip" data-m="d" data-fkey="pubzip:d"' + (Rd.D.docs.length ? '' : ' disabled') + '>Download all: Discretionary (.zip)</button>'
    + '<button type="button" class="primary" data-act="pubzip" data-m="dm" data-fkey="pubzip:dm"' + (D.docs.length ? '' : ' disabled') + '>Download all: Discretionary + Mandatory (.zip)</button></div>');
  if (!D.docs.length) out.push('<p class="none">Nothing to publish for the fiscal years ticked.</p>');
  else {
    out.push('<div class="tw"><table class="grid pubdocs" id="uiPubDocs"><thead><tr class="hd"><th scope="col">Document</th><th scope="col">Covers</th><th scope="col">CCaR records</th>'
      + '<th scope="col">Unfunded lines (Discretionary / Discretionary + Mandatory)</th>' + (vo ? '' : '<th scope="col">Descriptions</th>') + '<th scope="col">Discretionary</th><th scope="col">Discretionary + Mandatory</th></tr></thead><tbody>'
      + D.docs.map(d => '<tr data-doc="' + ui_e(d.id) + '"><th scope="row">' + ui_e(d.file.replace(/\.pdf$/, '')) + '</th><td>'
        + ui_e((d.kind === 'ap' ? 'Consolidated, every PMO' : 'That PMO only, ' + [...new Set(d.sections.map(s => s.apLabel))].join(', ')) + ' · ' + [...new Set(d.sections.map(s => SP.fyText(s.fy)))].join(', '))
        + '</td><td class="n">' + SP.fmtInt(d.nRecords) + '</td><td class="n">' + (dOf(d.id) ? SP.fmtInt(dOf(d.id).ufr.length) : '-') + ' / ' + SP.fmtInt(d.ufr.length) + '</td><td>'
        + (vo ? '' : (d.missing ? SP.fmtInt(d.nDesc - d.missing) + ' typed, ' + SP.fmtInt(d.missing) + ' list plan events' : 'all typed') + '</td><td>') + (dOf(d.id) ? '<button type="button" data-act="pubdoc" data-m="d" data-k="' + ui_e(d.id) + '" data-fkey="pubdoc:d:' + ui_e(d.id) + '" aria-label="Download ' + ui_e(d.file.replace(/\.pdf$/, '')) + ', Discretionary">Download PDF</button>' : '')
          + '</td><td><button type="button" data-act="pubdoc" data-m="dm" data-k="' + ui_e(d.id) + '" data-fkey="pubdoc:dm:' + ui_e(d.id) + '" aria-label="Download ' + ui_e(d.file.replace(/\.pdf$/, '')) + ', Discretionary and Mandatory">Download PDF</button></td></tr>').join('')
      + '</tbody></table></div>');
  }
  // the unfunded list: what is loaded. It is imported, removed and checked in Settings (Brad, 19 Nov 2026: "Let's move it
  // to the Setup section"); a view-only copy has no Settings, so its notes stay here
  out.push(ui_ufrBlock(P, D, { edit: false, notes: false, id: 'uiPubUfr' }));   // §48: a reader's copy shows no To check notes
  if (!vo) {
    const nn = ui_ufrNotes(P, D).length;
    out.push('<p class="acts"><button type="button" data-act="view" data-v="settings" data-fkey="pubtoset">Import or remove a list in Settings</button>'
      + (nn ? ' <span class="note" id="uiPubUfrN">' + SP.fmtInt(nn) + ' to check on the unfunded list, listed in Settings.</span>' : '') + '</p>');
  }
  // a view-only copy (§35) publishes what it was given: the boxes below, which change the plan, are not in it
  if (vo) return out.join('');
  // on every document
  const val = k => ui_e(typeof P.pub[k] === 'string' ? P.pub[k] : '');
  out.push('<h3 class="sub">On every document (saved in this file)</h3><div class="acts pubhead">'
    + '<label>Program title <input type="text" data-act="pubhead" data-f="program" data-fkey="pubhead:program" value="' + val('program') + '" placeholder="' + UI_PUB_PROGRAM + '" size="24"></label>'
    + '</div><div class="acts pubhead" role="group" aria-label="Appropriation FM Lead">'
    + SP.APS.map(a => '<label>' + ui_e(a.label) + ' FM Lead <input type="text" data-act="pubfm" data-ap="' + a.id + '" data-fkey="pubfm:' + a.id + '" value="'
      + ui_e(P.pub.fm && typeof P.pub.fm[a.id] === 'string' ? P.pub.fm[a.id] : '') + '" size="20"></label>').join('') + '</div>'
    + '<p class="note">Each appropriation’s FM Lead is printed in the header of that appropriation’s pages.</p>'
    + '<p class="acts">' + (ui_pubEmblem(P) ? '<img class="pubemb" id="uiPubEmb" alt="The emblem printed at the top left of every page" src="' + ui_e(ui_pubEmblem(P)) + '">' : '<span class="none" id="uiPubEmb">No emblem is printed.</span>')
    + '<span id="uiPubEmbWhat">' + (P.pub.noEmblem === true ? '' : P.pub.emblem ? 'The emblem you loaded.' : 'The built-in emblem.') + '</span>'
    + '<button type="button" data-act="embpick" data-fkey="embpick">Load another emblem…</button>'
    + (P.pub.emblem ? '<button type="button" data-act="embdel" data-fkey="embdel">Use the built-in emblem</button>' : '')
    + '<label class="chk"><input type="checkbox" data-act="pubnoemb" data-fkey="pubnoemb"' + (P.pub.noEmblem === true ? ' checked' : '') + '> Print no emblem</label>'
    + '<input type="file" id="uiEmbFile" data-act="embfile" accept="image/png,image/jpeg,.png,.jpg,.jpeg" hidden></p>');
  // descriptions
  const miss = D.records.filter(r => !r.desc).length, list = ui.pub.miss ? D.records.filter(r => !r.desc) : D.records;
  out.push('<h3 class="sub" id="ui-pubdesc">Descriptions (saved in this file)</h3><p class="note">A record’s description is its plan event titles, listed (a prime contract’s is its Requirement Title), unless you type one here: a typed description replaces the list on every spend plan. You can also import a list '
    + '(a sheet with a CCaR Record or CCaR No column and a Description column); an import fills only the records with none typed.</p>'
    + '<p class="acts"><span id="uiPubDescN">' + SP.fmtInt(D.records.length - miss) + ' of ' + SP.fmtInt(D.records.length) + ' typed; the rest list their plan events</span>'
    + '<label class="chk"><input type="checkbox" data-act="pubmiss" data-fkey="pubmiss" data-narrow="Descriptions: none typed only"' + (ui.pub.miss ? ' checked' : '') + '> Show only the ' + SP.fmtInt(miss) + ' with none typed</label>'
    + '<button type="button" data-act="descpick" data-fkey="descpick">Import descriptions…</button><input type="file" id="uiDescFile" data-act="descfile" accept=".xlsx,.csv" hidden></p>');
  out.push(list.length ? '<div class="tw"><table class="grid pubdesc" id="uiPubDesc" aria-describedby="ui-pubdesc"><thead><tr class="hd"><th scope="col">CCaR record</th><th scope="col">Requirement title</th>'
    + '<th scope="col">Description</th></tr></thead><tbody>' + list.map(r => '<tr><th scope="row">' + ui_e(r.ccar) + '</th><td>' + ui_e(r.title) + '</td><td><input type="text" class="pubd" data-act="pubdesc" data-k="'
      + ui_e(r.key) + '" data-fkey="pubdesc:' + ui_e(r.key) + '" value="' + ui_e(r.desc) + '" placeholder="Lists its plan events" maxlength="300" aria-label="' + ui_e('Description of ' + r.ccar + ', ' + r.title) + '"></td></tr>').join('')
    + '</tbody></table></div>' : '<p class="none">' + (D.records.length ? 'Every record has a typed description.' : 'No CCaR record to describe.') + '</p>');
  return out.join('');
}
function ui_pubReady() { return ui.reg && ui.reg.pub ? ui.reg.pub : null; }
async function ui_pubDownload(id, mode) {
  const R0 = ui_pubReady(), m = mode === 'd' ? 'd' : 'dm', R = R0 && R0[m], d0 = R && R.D.docs.find(x => x.id === id);
  if (!d0) return;
  const d = ui_pubDocAs(d0, m);
  await ui_busy('the PDF', async () => {
    const pdf = SP.publishPdf(d, ui_pubCtx(R.Mp, R.P)), lost = SP.pdfUnprintedSay(pdf);   // review C10: a "?" is said
    const name = SP.download(d.file, pdf, 'application/pdf');
    ui_say('Saved “' + name + '” as a download: ' + SP.DOWNLOAD_WHERE + lost, lost ? 'warn' : 'ok');
  });
}
async function ui_pubZip(mode) {
  const R0 = ui_pubReady(), m = mode === 'd' ? 'd' : 'dm', R = R0 && R0[m];
  if (!R || !R.D.docs.length) return;
  await ui_busy('the PDFs', async () => {
    ui_say('Writing ' + R.D.docs.length + ' PDFs…', 'info');
    const ctx = ui_pubCtx(R.Mp, R.P);
    const pdfs = R.D.docs.map(d0 => { const d = ui_pubDocAs(d0, m); return { name: d.file, data: SP.publishPdf(d, ctx) }; });
    const bytes = await SP.zipFiles(pdfs), lost = SP.pdfUnprintedSay(pdfs.map(f => f.data));   // review C10
    const name = SP.download('APEX spend plans - ' + UI_PUB_MODES[m] + ' - data through ' + R.Mp.asOfLabel + ' - ' + ui_today() + '.zip', bytes, 'application/zip');
    ui_say('Saved “' + name + '” (' + R.D.docs.length + ' PDFs) as a download: ' + SP.DOWNLOAD_WHERE + lost, lost ? 'warn' : 'ok');
  });
}
// PUBLISH VIEW-ONLY COPY (CONTRACT §35): this dashboard as a file for others to look at, as a download. This page and its
// own file are not touched.
async function ui_viewCopy() {
  if (!ui_hasData()) { ui_say('Import a CCaR pull first: there is nothing to publish yet.', 'err'); return; }
  if (!ui_need('viewOnlyHtml', 'Publish view-only copy')) return;
  await ui_busy('the view-only copy', async () => {
    const M = ui_model();
    const name = SP.download('APEX view only' + (M ? ' - data through ' + M.asOfLabel : '') + ' - ' + ui_today() + '.html', SP.viewOnlyHtml(), 'text/html');
    ui_say('Saved “' + name + '” as a download: ' + SP.DOWNLOAD_WHERE + ' It is a copy for viewing: no importing, saving, Settings or Data checks; the filter bar still works. '
      + 'This page is unchanged' + (SP.isDirty() ? ', and still has unsaved changes of its own.' : '.'), 'ok');
  });
}
// IMPORT FROM LAST VERSION (CONTRACT §34): the APEX file used before. A page with no pull takes that plan whole, as it was
// (its pulls too, until newer ones are imported); a page that already holds a pull takes only what was typed into the
// old one (settings, descriptions, FM Leads, unfunded lists) and keeps its own pulls.
async function ui_lastImport(fileList) {
  const f = fileList && fileList[0];
  if (!f) return;
  await ui_busy('the import from the last version', async () => {
    const text = new TextDecoder('utf-8').decode(await f.arrayBuffer());
    const whole = !ui_hasData();
    if (!ui_need(whole ? 'takePlan' : 'takeSettings', 'Import from last version')) return;
    const r = whole ? SP.takePlan(text, f.name) : SP.takeSettings(text, f.name);
    if (r && r.ok) { ui.refused = null; ui_invalidate(); if (ui.view === 'help' || !UI_VIEWS.some(([id]) => id === ui.view)) ui.view = UI_HOME; }
    ui_say((r && r.message) || 'Nothing was taken.', r && r.ok ? (r.warn ? 'warn' : 'ok') : 'err');   // warn: rows that count nowhere (review C11)
    ui_render();
  });
}
async function ui_ufrImport(fileList) {
  const files = [...(fileList || [])];
  if (!files.length) return;
  await ui_busy('the unfunded list', async () => {
    const said = [];
    let bad = false;
    for (const f of files) {
      let r;
      try { r = SP.readUfr(await SP.readXlsx(new Uint8Array(await f.arrayBuffer())), f.name); }
      catch (e) { r = { ok: false, why: (e && e.message) || String(e) }; }
      if (!r.ok) { bad = true; said.push('“' + f.name + '” was not imported: ' + r.why + '. Nothing was changed by it.'); continue; }
      const had = !!ui_pubState().ufr[String(r.fy)];
      SP.setUfr(r, new Date().toISOString());
      said.push('“' + f.name + '”: the ' + SP.fyText(r.fy) + ' unfunded list, ' + SP.fmtInt(r.lines.length) + ' line' + (r.lines.length === 1 ? '' : 's') + ' from ' + r.tabs.map(t => t.sheet).join(', ')
        + (had ? ', replacing the ' + SP.fyText(r.fy) + ' list loaded before' : '') + (r.notes.length ? '; ' + r.notes.length + ' to check, listed below' : '') + '.');
    }
    ui_say(said.join(' '), bad ? 'err' : 'ok');
    ui_render();
  });
}
async function ui_descImport(fileList) {
  const f = fileList && fileList[0];
  if (!f) return;
  await ui_busy('the descriptions', async () => {
    let r;
    try {
      const wb = /\.csv$/i.test(f.name) ? { sheets: [{ name: f.name, rows: SP.readCsv(await f.text()) }] } : await SP.readXlsx(new Uint8Array(await f.arrayBuffer()));
      r = SP.readDescriptions(wb);
    } catch (e) { r = { ok: false, why: (e && e.message) || String(e) }; }
    if (!r.ok) { ui_say('“' + f.name + '” was not imported: ' + r.why + '. Nothing was changed.', 'err'); return; }
    const have = ui_pubState().pub.desc || {}, patch = {};
    let kept = 0;
    for (const k of Object.keys(r.map)) { if (typeof have[k] === 'string' && have[k] !== '') { if (have[k] !== r.map[k]) kept++; } else patch[k] = r.map[k]; }
    const n = Object.keys(patch).length;
    if (n) SP.setPublish({ desc: patch });
    ui_say('“' + f.name + '”: ' + SP.fmtInt(n) + ' description' + (n === 1 ? '' : 's') + ' taken'
      + (kept ? '; ' + SP.fmtInt(kept) + ' record' + (kept === 1 ? '' : 's') + ' already had a different one, left as written' : '') + '.', 'ok');
    ui_render();
  });
}
// the emblem: whatever picture is loaded is drawn onto white at no more than 240 px a side, softened as the built-in one is
// (SP.EMBLEM_FADE, §33.7), and kept as a JPEG, the one kind of picture the PDF writer places as it is
async function ui_embImport(fileList) {
  const f = fileList && fileList[0];
  if (!f) return;
  await ui_busy('the emblem', async () => {
    const url = URL.createObjectURL(f);
    try {
      const img = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('“' + f.name + '” is not a picture this browser can read')); im.src = url; });
      const k = Math.min(1, 240 / Math.max(img.naturalWidth, img.naturalHeight, 1));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      const g = c.getContext('2d');
      g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, c.width, c.height);
      g.globalAlpha = typeof SP.EMBLEM_FADE === 'number' ? SP.EMBLEM_FADE : 1; g.drawImage(img, 0, 0, c.width, c.height);
      const data = c.toDataURL('image/jpeg', 0.92);
      SP.setPublish({ emblem: data, noEmblem: false });
      if (ui_pubState().pub.emblem !== data) throw new Error('the picture could not be kept');
      ui_say('The emblem is loaded and will be printed at the top left of every page. It is saved in this file with the next Save.', 'ok');
      ui_render();
    } finally { URL.revokeObjectURL(url); }
  });
}

function ui_vAp(M, ap) {
  const label = SP.apLabel(ap);
  const A = M.aps.find(a => a.ap === ap);
  const p = ui_pulls()[ap];
  const when = p && p.importedAt ? ui_day(p.importedAt) : '';
  // the title in the workbook's words (SP.apTitle): with a BAE report loaded it names the report beside the pull, since
  // the table under it is the report's figures (review BP4-1, P4-6). A view with no table names no report, as before.
  const out = ['<h2 class="title">' + ui_e(SP.apTitle(label, when, A ? M : null, false)) + '</h2>',
    '<p class="l3' + (M.shown.all ? '' : ' filtered') + '">' + ui_e(M.shown.text) + '</p>'];
  if (!A) {
    // §15.2: an appropriation whose only rows from First FY on are FY2025 O&M OBBBA funding has no block either, and "No O&M
    // rows from FY2025 on" then denied rows the pull holds (review M5-4). It says why instead, in the noBlock note's words
    // (§15.4, §17.3).
    const ob = p && Array.isArray(M.obbbaNoBlock) && M.obbbaNoBlock.some(t => t.ap === ap);
    out.push('<p class="none"' + (ob ? ' data-obbba="1"' : '') + '>' + (ob ? 'No ' + ui_e(label) + ' block is shown: the current pull’s only ' + ui_e(label)
      + ' rows from ' + ui_e(SP.fyText(M.firstFY)) + ' on are ' + ui_e(SP.fyText(SP.OBBBA_FY)) + ' O&amp;M OBBBA funding, which is left out: it is not a reporting year.'
      : p ? 'No ' + ui_e(label) + ' rows from ' + ui_e(SP.fyText(M.firstFY)) + ' on in the current pull.' : 'No ' + ui_e(label) + ' pull has been imported yet.') + '</p>');
    return out.join('');
  }
  out.push(ui_topTable(A.blocks, { model: M, withAp: false, total: A.total, totalLabel: 'Total - All FYs' }));
  for (const b of A.blocks) {
    const scope = 'ap|' + b.key;
    const rows = [];
    ui_tree(M, scope, b.tree, rows, b.key);
    out.push('<section class="blk-sec" aria-label="' + ui_e(label + ' ' + SP.fyText(b.fy)) + '">'
      + '<div class="bar">' + ui_e(SP.fyText(b.fy)) + ' - Spend Plan by PMO / Title / Plan Event / CCaR</div>'
      + '<div class="blkctl">' + ui_levelPick(scope, label + ' ' + SP.fyText(b.fy)) + ui_ordBtns(scope, b.key, label + ' ' + SP.fyText(b.fy)) + '</div>'
      + '<div class="tw treew"><table class="grid blk tree"><thead>' + ui_hdr(M, 'PMO / Title / Plan Event / CCaR') + '</thead><tbody>'
      + (rows.length ? rows.join('') : '<tr><td colspan="' + ui_ncols(M) + '" class="none">No rows shown.</td></tr>')
      + ui_band(M, b) + '</tbody></table></div>'
      + ui_naFold(M, b, label) + '</section>');
  }
  return out.join('');
}
// AN APPROPRIATION'S UNOBLIGATED LISTS ARE FOLDED (review I02): under O&M's last year the list was four fifths of the page
// (450 items), and the spend plan the page is named for sat above it. Each block's list is one native fold, closed until
// opened, its bar saying how many items and how much; every item is still in the page (no cap, §5), so the browser's own
// find opens the fold at a match. Opened, it stays open for this visit (UI_NA_OPEN), never in the file; printed, every
// fold is opened first. The slide blocks and By PMO keep their short one-line-a-month lists as they were.
const UI_NA_OPEN = new Set();
function ui_naFold(M, b, label) {
  const head = '<h3 class="nabar">' + ui_e(SP.UNOB_HEAD) + ' — ' + ui_e(label) + ' ' + ui_e(SP.fyText(b.fy)) + '</h3>';
  if (SP.NA_FOLD === false) return head + ui_naTable(M, b.na, false);
  const n = b.na.length, sum = b.na.reduce((t, it) => t + it.cents, 0);
  // with a BAE report loaded the table above measures Unobligated from the report's Approved, and this list adds up the CCaR
  // plan's own rows not yet obligated: the two are said together where they meet (review I15)
  const tie = ui_rep(M) && n ? '<span class="natie">These add to ' + ui_e(SP.fmtMText(sum)) + ' ($M), the CCaR plan less Obligated; Unobligated in the table above is the BAE report’s Approved less Obligated.</span>' : '';
  return '<details class="nafold" data-na="' + ui_e(b.key) + '"' + (UI_NA_OPEN.has(b.key) ? ' open' : '') + '><summary>' + head
    + '<span class="nacount" data-c="' + sum + '">' + (n ? SP.fmtInt(n) + (n === 1 ? ' item, ' : ' items, ') + ui_e(SP.fmtMText(sum)) + ' ($M). Press to ' + (UI_NA_OPEN.has(b.key) ? 'fold' : 'open') + ' the list.' : 'None.') + '</span>'
    + tie + '</summary>' + ui_naTable(M, b.na, false) + '</details>';
}
function ui_naToggle(ev) {
  const d = ev.target;
  if (!d || !d.classList || !d.classList.contains('nafold')) return;
  const k = d.getAttribute('data-na');
  if (d.open) UI_NA_OPEN.add(k); else UI_NA_OPEN.delete(k);
  const c = d.querySelector('.nacount');
  if (c && d.querySelector('table')) c.textContent = c.textContent.replace(/Press to (open|fold) the list\.$/, 'Press to ' + (d.open ? 'fold' : 'open') + ' the list.');
}
function ui_naPrint(open) {
  for (const d of document.querySelectorAll('details.nafold')) {
    if (open) { d.setAttribute('data-was', d.open ? '1' : '0'); d.open = true; }
    else if (d.hasAttribute('data-was')) { d.open = d.getAttribute('data-was') === '1'; d.removeAttribute('data-was'); }
  }
}

// §58 IPT (Brad, 23 Nov 2026: "Within the PMO spend plan sections, I want to add the ability to further filter down by the
// Sub-PMO column of the spend plan source file. Let's call it IPT. This will give IPTs, Divisions, and Sections a more refined
// look at just their programs and areas of responsibility.") The IPTs a PMO's picker offers are the Sub-PMO texts (by
// normKey, first spelling) on the rows whose PMO is that PMO, with how many rows; a blank Sub-PMO is "(no IPT)".
const UI_NO_IPT = '\u0001none';
function ui_iptList(pmoKey) {
  if (!ui.iptL) {
    const by = new Map(), pulls = ui_pulls(), set = ui_settings();
    for (const ap of Object.keys(pulls)) for (const row of (pulls[ap] && Array.isArray(pulls[ap].rows) ? pulls[ap].rows : [])) {
      const d = SP.deriveRow(row, set), sub = d.more ? String(d.more.sub || '').trim() : '', k = sub === '' ? UI_NO_IPT : SP.normKey(sub);
      let m = by.get(d.k.pmo);
      if (!m) by.set(d.k.pmo, (m = new Map()));
      const e = m.get(k);
      if (e) e.n++; else m.set(k, { key: k, label: sub === '' ? '(no IPT)' : sub, n: 1 });
    }
    ui.iptL = by;
  }
  const m = ui.iptL.get(pmoKey);
  return m ? [...m.values()].sort((a, b) => (a.key === UI_NO_IPT) - (b.key === UI_NO_IPT) || a.label.localeCompare(b.label)) : [];
}
// the model of the rows of one IPT alone: the same engine, on the pulls with every other row left out. It is built with no
// BAE report, because the report's budgets are not split by IPT: Authorized on an IPT's rows is Approved, marked so (§8.6).
function ui_iptModel(iptKey) {
  const ck = iptKey + '\u0002' + JSON.stringify(ui_view());
  if (ui.iptM && ui.iptM.k === ck) return ui.iptM.M;
  const pulls = ui_pulls(), set = ui_settings(), out = {};
  for (const ap of Object.keys(pulls)) {
    const p = pulls[ap];
    if (!p || !Array.isArray(p.rows)) { out[ap] = p; continue; }
    out[ap] = Object.assign({}, p, { rows: p.rows.filter(row => { const d = SP.deriveRow(row, set), sub = d.more ? String(d.more.sub || '').trim() : '';
      return (sub === '' ? UI_NO_IPT : SP.normKey(sub)) === iptKey; }) });
  }
  const M = SP.buildModel(out, set, ui_view(), null);
  ui.iptM = { k: ck, M };
  return M;
}
function ui_vPmos(M) {
  if (!M.pmos.length) return '<h2 class="title">PMOs</h2><p class="none">No PMO has rows to show.</p>';
  const R = ui.reg;
  // The PMO picked stays picked while the switches leave it with no money, as the Not Allocated filter does (review
  // SEAM-10): it was overwritten with the first PMO, so after a switch was turned off and on again another PMO's tab was
  // on screen. Until one is picked, the first is shown.
  // Until one is picked here, the office My PMO has (review I01), else the first.
  if (ui.pmoKey === null || ui.pmoKey === undefined) { const k = SP.PMO_LINKS === false ? undefined : ui_pmoRemembered(), P0 = (k !== undefined && M.pmos.find(x => x.key === k)) || M.pmos[0]; ui.pmoKey = P0.key; ui.pmoLabel = P0.label; }
  let P = M.pmos.find(x => x.key === ui.pmoKey);
  const opts = M.pmos.map((x, i) => { R.pmos[i] = x.key; return '<option value="' + i + '"' + (x === P ? ' selected' : '') + '>' + ui_e(x.label) + '</option>'; });
  if (!P) { R.pmos.push(ui.pmoKey); opts.push('<option value="' + (R.pmos.length - 1) + '" selected>' + ui_e(ui.pmoLabel || '(the PMO chosen)') + ' (no money shown)</option>'); }
  // §58 the IPT picker, for the PMO shown; a choice another PMO does not have is taken off
  const ipts = P ? ui_iptList(P.key) : [];
  if (ui.ipt && (ui.iptPmo !== ui.pmoKey || !ipts.some(x => x.key === ui.ipt))) ui.ipt = null;
  ui.reg.ipts = ipts.map(x => x.key);
  const iptPick = SP.IPT_PICK !== false && (ipts.length > 1 || (ipts.length === 1 && ipts[0].key !== UI_NO_IPT)) ? ' <label>IPT <select data-act="ipt" data-fkey="ipt"><option value="">All IPTs</option>'
    + ipts.map((x, i) => '<option value="' + i + '"' + (x.key === ui.ipt ? ' selected' : '') + '>' + ui_e(x.label) + '</option>').join('') + '</select></label>' : '';
  const pick = '<p class="acts"><label>PMO <select data-act="pmo" data-fkey="pmo">' + opts.join('') + '</select></label>' + iptPick
    + (SP.PMO_LINKS === false ? '' : ' <button type="button" data-act="view" data-v="mypmo" data-fkey="pmos:mypmo">See its requirements on My PMO</button>') + '</p>';
  if (SP.PMO_LINKS !== false && ui.pmo.key === undefined) ui.pmo.key = ui.pmoKey;   // My PMO opens on the office shown here
  if (!P) {
    return pick + '<h2 class="title">PMO: ' + ui_e(ui.pmoLabel || '(the PMO chosen)') + ' - Sustainment Spend Plan (Cross-Appropriation Detail)</h2>'
      + '<p class="l3' + (M.shown.all ? '' : ' filtered') + '">' + ui_e(M.shown.text) + '</p>'
      + '<p class="none lost">' + ui_e(ui.pmoLabel || 'The PMO chosen') + ' has no money that counts with these switches. It stays chosen, so its tab comes back when'
      + ' they show it; pick another PMO to see that one.</p>';
  }
  ui.pmoLabel = P.label;
  // §58 an IPT picked: the PMO's tab is the same engine's on that IPT's rows alone
  const full = M, iptLab = ui.ipt ? (ipts.find(x => x.key === ui.ipt) || {}).label : '';
  if (ui.ipt) {
    const Mi = ui_iptModel(ui.ipt), Pi = Mi && Mi.pmos.find(x => x.key === P.key);
    if (!Pi) return pick + '<h2 class="title">PMO: ' + ui_e(P.label) + ' - IPT: ' + ui_e(iptLab) + '</h2><p class="none lost" id="uiIptNone">' + ui_e(iptLab)
      + ' has no money under ' + ui_e(P.label) + ' that counts with these switches. Pick All IPTs to see the whole PMO.</p>';
    M = Mi; P = Pi;
  }
  // WITH A BAE REPORT LOADED a PMO row of a block the report covers is the PMO's share of the report's budgets its plan events
  // use (§16.1): its Authorized is the report's, not Approved, so the rows carry their own marks (§ and † on a block the report
  // has no figure for, nothing on a covered one) and the words under the table are SP.pmoTabLines', the workbook's, in its
  // order. "A PMO row shows Approved" is said only of the rows it is true of. With no report the table and its note are §8.6's.
  const rep = ui_rep(M);
  const notes = SP.pmoTabLines(P, M);
  const out = [pick, '<h2 class="title">PMO: ' + ui_e(P.label) + (ui.ipt ? ' - IPT: ' + ui_e(iptLab) : '') + ' - Sustainment Spend Plan (Cross-Appropriation Detail)</h2>',
    ui.ipt ? '<p class="note" id="uiIptNote">Only the rows whose Sub-PMO is ' + ui_e(iptLab) + '. Authorized shows Approved here' + (ui_rep(full) ? ', as the BAE report is not split by IPT' : '') + '.</p>' : '',
    '<p class="l3' + (M.shown.all ? '' : ' filtered') + '">' + ui_e(M.shown.text) + '</p>',
    ui_topTable(P.rows, { model: M, withAp: true, mergeAp: false, authAlways: !rep, total: P.total, totalLabel: 'Total - All' }),
    notes.map(n => '<p class="note' + (rep ? ' pmo-note' : '') + '">' + ui_e(n) + '</p>').join('')];
  for (const b of P.blocks) {
    const scope = 'pmo|' + P.key + '|' + b.key;
    const rows = [];
    ui_tree(M, scope, b.tree, rows, b.key);
    // the stoplight row's figures for this block, with that row's marks (SP.pmoStripParts, the workbook's strip): with a
    // report loaded, § and † on a block the report has no figure for, as in the table above; none with no report (M4-5)
    const sp = SP.pmoStripParts(b, M);
    const strip = ui_e(sp.head) + sp.parts.map(([w, c, mk]) => '&nbsp; | &nbsp;' + w + ' ' + ui_e(SP.fmtMText(c)) + 'M' + (mk ? ui_markSpan(mk, M) : '')).join('');
    // §41 a picture of this PMO's block, as the Slide blocks page gives one of each appropriation's
    const pi = R.pblocks.length, pn = SP.pictureName ? SP.pictureName(b, { pmo: P }) : P.label + ' ' + b.apLabel + ' ' + SP.fyText(b.fy);
    R.pblocks.push({ pmo: P, block: b });
    out.push('<section class="blk-sec" aria-label="' + ui_e(b.apLabel + ' ' + SP.fyText(b.fy)) + '">'
      + (SP.PMO_PICTURES === false ? '' : '<div class="slidebtns"><button type="button" data-act="copypic" data-p="' + pi + '" data-fkey="cpp:' + ui_e(b.key) + '" aria-label="Copy picture of ' + ui_e(pn) + '">Copy picture</button>'
      + '<button type="button" data-act="savepic" data-p="' + pi + '" data-fkey="spp:' + ui_e(b.key) + '" aria-label="Save picture of ' + ui_e(pn) + '">Save picture</button></div>')
      + '<div class="bar bar2">' + ui_e(b.apLabel) + ' - ' + ui_e(SP.fyText(b.fy)) + '</div>'
      + '<div class="blkctl">' + ui_levelPick(scope, P.label + ', ' + b.apLabel + ' ' + SP.fyText(b.fy)) + ui_ordBtns(scope, b.key, P.label + ', ' + b.apLabel + ' ' + SP.fyText(b.fy)) + '</div>'
      + '<div class="tw treew"><table class="grid blk tree"><thead>' + ui_hdr(M, 'PMO / Title / Plan Event / CCaR') + '</thead><tbody>'
      + '<tr class="strip"><td colspan="' + ui_ncols(M) + '">' + strip + '</td></tr>'
      + rows.join('') + ui_band(M, b) + '</tbody></table></div>' + ui_naLines(M, b.na) + '</section>');
  }
  return out.join('');
}

// The PMO filter shows a PMO's OWN items: the lists its PMO tab prints (§5, "PMO blocks list only that PMO's items"),
// keyed by the PMO's normKey (§4.4). It used to keep every naAll item whose PMO names held the chosen spelling, and a
// §5 item groups rows by plan event across PMOs, so (review R2):
//   - a shared item counted whole under every PMO it named: on the real pull one PMO showed another's money, named on
//     it only by a $0.00 row, and its total disagreed with its own tab;
//   - one PMO spelled two ways was two choices, each with part of its money.
function ui_vNa(M) {
  const R = ui.reg, F = ui.naF;
  const all = M.naAll;
  // each PMO's own items, its blocks in the model's block order (appropriation, then FY) so they read as naAll does
  const apAt = new Map(SP.APS.map((a, i) => [a.id, i]));
  const own = new Map();
  for (const p of M.pmos) {
    const list = [];
    for (const pb of p.blocks.slice().sort((a, b) => apAt.get(a.ap) - apAt.get(b.ap) || a.fy - b.fy)) {
      for (const it of pb.na) list.push(Object.assign({ ap: pb.ap, apLabel: pb.apLabel, fy: pb.fy, blockKey: pb.key }, it));
    }
    if (list.length) own.set(p.key, { label: p.label, items: list });
  }
  // the appropriation and FY choices offer every block either list has: a PMO's part can be non-zero in a block where
  // the item it belongs to nets to $0 across PMOs, and so is not in naAll
  const pool = all.concat(...[...own.values()].map(o => o.items));
  const aps = SP.APS.filter(a => pool.some(it => it.ap === a.id));
  const fys = [...new Set(pool.map(it => it.fy))].sort((a, b) => a - b);
  // F.pmo is 'k:' + the PMO's key, '' for All: the key of '(no PMO)' is the empty text, which would otherwise read as All
  const pm = [...own.keys()];
  // A CHOICE IS KEPT while nothing it names is shown. It was set back to All whenever a switch left the chosen PMO (or
  // appropriation, or FY) with no item, so turning the switch back on showed every PMO's list where the person had been
  // reading one PMO's, with nothing saying the filter was gone (review SEAM-10). It stays chosen, offered as "(no items
  // shown)", and the list says so; Clear filters takes it off.
  const lostAp = F.ap && !aps.some(a => a.id === F.ap), lostFy = F.fy && !fys.includes(Number(F.fy));
  const lostPmo = F.pmo && !own.has(F.pmo.slice(2));
  if (lostPmo && !pm.includes(F.pmo.slice(2))) pm.push(F.pmo.slice(2));
  R.naPmos = pm.map(k => 'k:' + k);
  R.naPmoLabels = pm.map(k => (own.has(k) ? own.get(k).label : F.pmoLabel || '(the PMO chosen)'));
  const P = F.pmo ? own.get(F.pmo.slice(2)) || { label: F.pmoLabel || '(the PMO chosen)', items: [] } : null;
  const src = P ? P.items : all;
  const items = src.filter(it => (!F.ap || it.ap === F.ap) && (!F.fy || it.fy === Number(F.fy)));
  let cents = 0;
  for (const it of items) cents += it.cents;
  const none = ' (no items shown)';
  const apOpts = aps.slice();
  if (lostAp) apOpts.push({ id: F.ap, label: SP.apLabel(F.ap) + none });
  const fyOpts = fys.slice();
  if (lostFy) fyOpts.push(Number(F.fy));
  const filt = '<div class="acts filt" role="group" aria-label="Filter the list">'
    + '<label>Appropriation <select data-act="naf" data-f="ap" data-fkey="naf:ap"><option value="">All</option>'
    + apOpts.map(a => '<option value="' + ui_e(a.id) + '"' + (F.ap === a.id ? ' selected' : '') + '>' + ui_e(a.label) + '</option>').join('') + '</select></label>'
    + '<label>FY <select data-act="naf" data-f="fy" data-fkey="naf:fy"><option value="">All</option>'
    + fyOpts.map(y => '<option value="' + ui_e(y) + '"' + (String(F.fy) === String(y) ? ' selected' : '') + '>' + ui_e(SP.fyText(y)) + (lostFy && String(F.fy) === String(y) ? none : '')
      + '</option>').join('') + '</select></label>'
    + '<label>PMO <select data-act="naf" data-f="pmo" data-fkey="naf:pmo"><option value="">All</option>'
    + pm.map((k, i) => '<option value="' + i + '"' + (F.pmo === 'k:' + k ? ' selected' : '') + '>' + ui_e(R.naPmoLabels[i]) + (own.has(k) ? '' : none) + '</option>').join('')
    + '</select></label>'
    + '<button type="button" data-act="naclear" data-fkey="naclear">Clear filters</button></div>';
  const lost = [lostAp ? SP.apLabel(F.ap) : '', lostFy ? SP.fyText(F.fy) : '', lostPmo ? P.label : ''].filter(Boolean);
  return '<h2 class="title">' + ui_e(SP.UNOB_HEAD) + ' - every appropriation and FY</h2>'
    + ui_shown(M, 'Only rows those switches show are listed.')
    + '<p class="l2">Rows that count and are not marked Actual Execution, grouped by column, status and plan event (a special CCaR is one item).'
    + ' Largest first within each column; items of $0 are left out.</p>' + filt
    + (P ? '<p class="note">' + ui_e(P.label) + '’s own items, as its PMO tab lists them: where other PMOs share a plan event, only '
      + ui_e(P.label) + '’s rows are counted.</p>' : '')
    + (lost.length ? '<p class="note lost" data-lost="' + ui_e(lost.join('|')) + '">The filter chosen, ' + ui_e(lost.join(', ')) + ', has no ' + ui_e(SP.UNOB_WORD) + ' item that counts '
      + 'with these switches. It stays chosen, so the list comes back when they show it; Clear filters takes it off.</p>' : '')
    // $0.00M, never "$-M": fmtM's lone dash is a table cell's zero, and in a sentence it reads as a figure left out (S11, review SCR2-8)
    + '<p class="count" aria-live="polite">' + ui_e(SP.fmtInt(items.length)) + ' of ' + ui_e(SP.fmtInt(src.length)) + ' items, $' + ui_e(SP.fmtMText(cents)) + 'M</p>'
    + ui_naTable(M, items, true);
}

// bae: the BAE report on screen, given for the report held for the data on screen (never a refused import's), so its file
// part says what this page leaves out (SP.importReportLines; reviews M6-3, P6-3)
function ui_reportLines(rep, bae) {
  let lines = [];
  try { lines = SP.importReportLines(rep, bae); } catch (e) { lines = ['The report could not be drawn: ' + ((e && e.message) || e)]; }
  return ui_lines(lines);
}
function ui_lines(lines) {
  return '<div class="report">' + lines.map(l => {
    const m = /^( *)/.exec(l), ind = Math.min(6, (m ? m[1].length : 0) / 2);
    return '<div class="rl" style="padding-left:' + (ind * 1.5) + 'em">' + ui_e(l.trim()) + '</div>';
  }).join('') + '</div>';
}
function ui_vReport(M) {
  const st = ui_state();
  // With a BAE report loaded, three of its lists below are worked out on the blocks as the switches leave them (§14.8) and
  // say so where they are; the heading says it too, or it claimed every row of a view whose flags a switch had moved (P4-4)
  const out = ['<h2 class="title">Import report</h2>', M ? ui_shown(M, '', 'it covers every row each file held'
    + (ui_rep(M) ? ', except the BAE report’s lists that say they are counted with the switches as they are' : '')) : ''];
  if (ui.refused) {
    out.push('<div class="refused" role="note"><p><strong>The last import was refused, so nothing changed.</strong> ' + ui_e(ui.refused.message) + '</p>'
      + (ui.refused.report ? '<h3 class="sub">What that import held</h3>' + ui_reportLines(ui.refused.report) : '') + '</div>');
  }
  const rep = st && st.lastImport && st.lastImport.report;
  // Only the last import's report is kept, but the pulls it did not replace are on screen too: they are listed from their
  // own rows, so a row the Summary says counts nowhere is always found here (review IMP-2)
  let kept = [];
  if (typeof SP.keptPullLines === 'function') {
    try { kept = SP.keptPullLines(st && st.pulls && st.pulls.current, rep || null); }
    catch (e) { kept = ['The pulls kept from earlier imports could not be listed: ' + ((e && e.message) || e)]; }
  }
  // After a refusal, "the last import" is the refused one, named so in the box above: the report held is of the one before
  // it, the last that was taken. Headed "The last import" too, one screen used one phrase for two imports, and "its report
  // above" could mean either (review F8).
  const lastTaken = ui.refused ? 'The last import taken' : 'The last import';
  if (rep) out.push('<h3 class="sub">' + (kept.length ? lastTaken + (ui.refused ? ', before the one refused' : '')
    : 'The import the data on screen came from') + '</h3>' + ui_reportLines(rep, ui_bae()));
  else if (!ui.refused) out.push('<p class="none">No import report is held in this file.</p>');
  // the rows no appropriation claims, each named: the Summary sends the reader here for them, and they are in no other
  // view (review XP-8)
  let unid = [];
  if (typeof SP.unidentifiedLines === 'function') {
    try { unid = SP.unidentifiedLines(st && st.pulls && st.pulls.current); }
    catch (e) { unid = ['The rows whose appropriation is not identified could not be listed: ' + ((e && e.message) || e)]; }
  }
  if (unid.length) out.push('<h3 class="sub">Rows whose appropriation is not identified</h3>' + ui_lines(unid));
  if (kept.length) {
    out.push('<h3 class="sub">Pulls on screen from earlier imports</h3><p class="l2">' + (rep ? lastTaken + ' did not replace these, so its report above '
      + 'does not cover them' + (ui.refused ? ', and the refused one changed nothing' : '') + '.' : 'No report is held for them.')
      + ' What each holds that counts nowhere is listed from its own rows.</p>' + ui_lines(kept));
  }
  // A BAE REPORT KEPT OVER A LATER IMPORT of pulls only: the last import's report has no section for it, so its rows,
  // unreadable ones in full, and its total check are listed from the stored report (SP.baeKeptLines; [] when the last
  // import brought it, or with none)
  let baeKept = [];
  if (typeof SP.baeKeptLines === 'function') {
    try { baeKept = SP.baeKeptLines(ui_bae(), rep || null); }
    catch (e) { baeKept = ['The BAE report kept from an earlier import could not be listed: ' + ((e && e.message) || e)]; }
  }
  if (baeKept.length) out.push('<h3 class="sub">The BAE report on screen, from an earlier import</h3>' + ui_lines(baeKept));
  // §15.4 FY2025 O&M OBBBA funding, left out: the sheet's section, line for line (SP.obbbaLines), when any is loaded
  const obl = M ? SP.obbbaLines(M) : [];
  if (obl.length) out.push('<section class="obbba" aria-labelledby="ui-obbba-h"><h3 class="sub" id="ui-obbba-h">' + ui_e(SP.OBBBA_HEAD) + '</h3>' + ui_lines(obl) + '</section>');
  // §17.3 the OBBBA money outside O&M, which counts like any other money: the sheet's list, line for line, when there is any
  const oel = M && typeof SP.obbbaElsewhereLines === 'function' ? SP.obbbaElsewhereLines(M) : [];
  if (oel.length) out.push('<section class="obbba-else" aria-labelledby="ui-obbba-else-h"><h3 class="sub" id="ui-obbba-else-h">' + ui_e(SP.OBBBA_ELSEWHERE_HEAD) + '</h3>'
    + ui_lines(oel) + '</section>');
  // §23 a year left out entirely: the one place it is named, so the files' rows can be reconciled
  const lol = M && typeof SP.leftOutLines === 'function' ? SP.leftOutLines(M) : [];
  if (lol.length) out.push('<section class="leftout" aria-labelledby="ui-leftout-h"><h3 class="sub" id="ui-leftout-h">' + ui_e(SP.LEFT_OUT_HEAD) + '</h3>' + ui_lines(lol) + '</section>');
  out.push(ui_baeRead(M));
  return out.join('');
}

// THE BAE REPORT AS THE FIGURES READ IT (CONTRACT §14.6). The import's own section (above) says what the file held; this
// says what the rules make of it on this page, which depends on the pull on screen and on the rules, so it is worked out
// from the model every time: the report's rows by scope, its sustainment budgets' Approved and Authorized by appropriation
// and FY, each block whose CCaR plan is under half the report's Approved (rule 5: flagged, never hidden), the budgets the
// pull counts that the report has no row for, and the report's sustainment budgets with money that no pull row names.
// Drawn only with a report loaded.
function ui_baeRead(M) {
  if (!ui_rep(M)) return '';
  const X = M.bae, r = X.rows;
  const rows = n => ui_e(ui_rowsN(n));
  const usd = c => '$' + ui_e(SP.fmtMText(c)) + 'M';
  // "of them": the sustainment rows (scope 'in') before First FY. A FY2025 OBBBA row is not one of them (§15.3: its scope is
  // 'obbba', whatever First FY), though under a later First FY its reason is Before the first FY (§15.2); counted by its
  // reason alone it sat inside "of them" and again on its own line below (review M5-2, P5-4: "of them, 17 rows before
  // FY2026" of 30 sustainment rows, 8 of the 17 FY2025 OBBBA rows). Each row is said once, on its own scope's line.
  const before = X.derived.filter(d => d.why === SP.BAE_COUNTED_WHY.first && d.scope === 'in').length;
  const off = X.derived.filter(d => d.why === SP.BAE_COUNTED_WHY.off).length;
  const out = ['<section class="baeread" aria-labelledby="ui-baeread-h"><h3 class="sub" id="ui-baeread-h">The BAE report as the figures read it</h3>',
    '<p class="l2">A budget row counts in Approved and Authorized when its name places it in O&amp;M, Full Fund, Initial Spares or OPN, it is not Flyaway '
    + '(production), its FY is ' + ui_e(SP.fyText(M.firstFY)) + ' or later' + ('obbba' in r ? ', it is not ' + ui_e(SP.OBBBA_WHY) : '')
    + ', and the switches show its service and lane. A PMO’s row takes the budgets its plan events are assigned to; a budget the plan events '
    + 'of several PMOs use is split among them by each one’s CCaR plan on it, and money no plan event uses is on no PMO’s row (both listed below).</p>',
    '<ul class="notes baerows">'
    + '<li data-scope="in">Sustainment budgets: ' + rows(r.in) + ' (' + ui_e(SP.fmtInt(X.budgetsIn)) + (X.budgetsIn === 1 ? ' budget' : ' budgets') + '), Approved '
    + usd(X.cents.approved) + ' and Authorized ' + usd(X.cents.authorized) + ' over every FY'
    + (before ? '; of them, ' + rows(before) + ' before ' + ui_e(SP.fyText(M.firstFY)) + (before === 1 ? ' counts' : ' count') + ' nowhere' : '')
    + (off ? '; ' + rows(off) + ' of a service or lane switched off ' + (off === 1 ? 'is' : 'are') + ' not counted while the switches show what they do' : '') + '.</li>'
    + '<li data-scope="flyaway">Flyaway (production), counted nowhere: ' + rows(r.flyaway) + '.</li>'
    + '<li data-scope="noap">Naming no appropriation (Advance Procurement, Modifications, RDT&amp;E, squadron budgets), counted nowhere: ' + rows(r.noap) + '.</li>'
    // §15.3: said only when such a row is loaded (r.obbba is there only then)
    + ('obbba' in r ? '<li data-scope="obbba">' + ui_e(SP.OBBBA_WHY) + ', counted nowhere: ' + rows(r.obbba) + '.</li>' : '')
    + '<li data-scope="bad">Could not be read, counted nowhere: ' + rows(r.bad) + (r.bad ? ' (each is listed in the report’s own section)' : '') + '.</li>'
    + '</ul>'];
  // in scope, every FY, no switches (§14.5 byBlock), with where each one stands on this page
  const blocks = new Map(M.blocks.map(b => [b.key, b]));
  const keys = Object.keys(X.byBlock);
  out.push('<h4 class="sub">Sustainment budgets by appropriation and FY, every service and lane</h4>' + (keys.length
    ? '<div class="tw"><table class="grid baeblocks"><thead><tr class="hd"><th scope="col">Appropriation</th><th scope="col">FY</th><th scope="col" class="n">Approved ($M)</th>'
      + '<th scope="col" class="n">Authorized ($M)</th><th scope="col">On this page</th></tr></thead><tbody>'
      + keys.map(k => {
        const [ap, fy] = k.split('|'), x = X.byBlock[k], b = blocks.get(k);
        // the flag compares the block's Approved under the switches, not this row's every-service figure: said so when they
        // differ (review P4-4)
        const where = b ? 'Its figures fill this block' + (b.planShort ? (M.shown.all ? ' (the CCaR plan is under half of it)'
          : ' (with the switches as they are, the CCaR plan is under half the block’s Approved)') : '')
          : Number(fy) < M.firstFY ? 'Before ' + SP.fyText(M.firstFY) + ': counted nowhere'
            // §15.4: its only pull rows are FY2025 OBBBA funding, which is left out (the sheet's line says the same)
            : SP.isObbbaNoBlock(M, k) ? SP.OBBBA_NOBLOCK_WHERE
            : 'The CCaR pull has no rows for it, so no block is shown';
        return '<tr data-bk="' + ui_e(k) + '"><td>' + ui_e(SP.apLabel(ap)) + '</td><td>' + ui_e(SP.fyText(fy)) + '</td>' + ui_m(x.approved) + ui_m(x.authorized)
          + '<td class="wrap">' + ui_e(where) + '</td></tr>';
      }).join('') + '</tbody></table></div>'
    : '<p class="none">The report holds no sustainment budget that could be read.</p>'));
  if (X.planShort.length) {
    // worked out with the switches as they are, as the pull-only list below says of itself (review P4-4): with USN off the
    // two OPN flags went and O&M FY2028 came, under a heading that said the view covers every row
    out.push('<h4 class="sub">Blocks whose CCaR plan is under half the BAE report’s Approved</h4>'
      + (M.shown.all ? '' : '<p class="note">Counted with the switches as they are: a block’s Approved and its CCaR plan count only the services and lanes shown, '
        + 'so a switch can flag a block here or take its flag away.</p>')
      + '<ul class="notes planshort">' + X.planShort.map(p =>
      '<li data-bk="' + ui_e(p.ap + '|' + p.fy) + '">' + ui_e(SP.apLabel(p.ap) + ' ' + SP.fyText(p.fy) + ': the CCaR plan is $' + SP.fmtMText(p.planned) + 'M, the report’s Approved $'
        + SP.fmtMText(p.approved) + 'M. Obl % is measured against the report’s figure; the slide block measures the plan.') + '</li>').join('') + '</ul>');
  }
  // a name list as the files spell them
  const names = (list, cls, none) => list.length
    ? '<ul class="notes ' + cls + '">' + list.map(n => '<li>' + ui_e(n) + '</li>').join('') + '</ul>' : '<p class="none">' + ui_e(none) + '</p>';
  out.push('<h4 class="sub" data-n="' + X.pullOnly.length + '">Budgets the CCaR pull counts that have no row in the BAE report: ' + ui_e(SP.fmtInt(X.pullOnly.length)) + '</h4>'
    + (M.shown.all ? '' : '<p class="note">Counted with the switches as they are: a budget of a service or lane switched off is not listed.</p>')
    + names(X.pullOnlyNames, 'pullonly', 'None: every budget the pull counts has a row in the report.'));
  out.push('<h4 class="sub" data-n="' + X.reportOnly.length + '">Sustainment budgets of the BAE report with money for ' + ui_e(SP.fyText(M.firstFY)) + ' to ' + ui_e(SP.fyText(M.E))
    + ' that no CCaR pull row names: ' + ui_e(SP.fmtInt(X.reportOnly.length)) + '</h4>'
    + names(X.reportOnlyNames, 'reportonly', 'None: every such budget is named on a row of the pull.'));
  // review M4-6: a covered block's plan and Obligated count every row the pull places in it, while its Approved holds the
  // report's sustainment budgets alone; the money on a budget that can never be among them is listed, block by block
  const offRep = Array.isArray(X.offReport) ? X.offReport : [];
  const offItems = offRep.flatMap(o => o.budgets.map(t => ({ o, t })));
  out.push('<h4 class="sub" data-n="' + offItems.length + '">Budgets the CCaR pull counts on a block the BAE report covers, which its Approved leaves out: '
    + ui_e(SP.fmtInt(offItems.length)) + '</h4>'
    + '<p class="note">Flyaway (production), a budget that names no appropriation (placed by the sheet it came on), and a row with no Budget: '
    + 'the block’s CCaR plan and Obligated count them, its Approved never can, so Obl % counts their obligations against an Approved without them.</p>'
    + (M.shown.all ? '' : '<p class="note">Counted with the switches as they are: a row of a service or lane switched off is not listed.</p>')
    + (offItems.length ? '<ul class="notes offreport">' + offItems.map(({ o, t }) => '<li data-bk="' + ui_e(o.ap + '|' + o.fy) + '" data-kind="' + ui_e(t.kind) + '">'
      + ui_e(SP.apLabel(o.ap) + ' ' + SP.fyText(o.fy) + ': ' + (t.name === '' ? '(no Budget, ' + ui_rowsN(t.rows) + ')' : t.name) + ' ('
        + (SP.OFF_REPORT_KIND[t.kind] || t.kind) + '): CCaR plan $' + SP.fmtMText(t.planned) + 'M, obligated $' + SP.fmtMText(t.obligated) + 'M.') + '</li>').join('') + '</ul>'
      : '<p class="none">None: every row the pull counts on a covered block is on a budget the report’s Approved can hold.</p>'));
  // §16.2 how the PMO tabs share the report, in the sheet's words (SP.pmoSplitLists): the budgets several PMOs' plan events
  // use, and the money no plan event takes, which is in the Summary and on no PMO tab. Both follow the switches.
  const pl = SP.pmoSplitLists(M);
  const swNote = M.shown.all ? '' : '<p class="note">Counted with the switches as they are: a budget of a service or lane switched off is not listed, and a '
    + 'PMO’s plan counts only the rows shown.</p>';
  for (const [part, cls] of [[pl.split, 'pmosplit'], [pl.unassigned, 'unassigned']]) {
    out.push('<h4 class="sub" data-n="' + part.items.length + '">' + ui_e(part.head) + ': ' + ui_e(part.items.length ? SP.fmtInt(part.items.length) : part.none) + '</h4>'
      + swNote
      + (part.items.length ? '<ul class="notes ' + cls + '">' + part.items.map(it => '<li data-bk="' + ui_e(it.bk) + '" data-key="' + ui_e(it.key) + '"'
        + (it.why ? ' data-why="' + ui_e(it.why) + '"' : '') + '>' + ui_e(it.text) + '</li>').join('') + '</ul>'
        : '<p class="none">None.</p>'));
  }
  out.push('</section>');
  return out.join('');
}

function ui_dRow(label, pair) {
  return '<tr><th scope="row">' + ui_e(label) + '</th>' + ui_m(pair[0]) + ui_m(pair[1]) + ui_m(pair[1] - pair[0]) + '</tr>';
}
function ui_rowsN(n) { return SP.fmtInt(n) + (n === 1 ? ' row' : ' rows'); }
function ui_ymLabel(ym) { return ym ? SP.asOfLabel(ym) : 'No date'; }
// a line's months in words: "Jun-2026" for one, "Jun-2026 (1.00), Jul-2026 (0.27)" for several
function ui_yms(list) {
  return list.length === 1 ? ui_ymLabel(list[0].ym) : list.map(x => ui_ymLabel(x.ym) + ' (' + SP.fmtMText(x.cents) + ')').join(', ');
}
// What changed in a line, in words: the amount (its own columns show by how much), the obligated dollars, the money that
// moved between months, and rows that could not be read on either side (review BP-2, M1)
function ui_leafWhat(l) {
  const w = [];
  if (l.what.includes('amount')) w.push('amount');
  if (l.what.includes('obligated')) w.push('obligated ' + SP.fmtMText(l.obligated[0]) + ' → ' + SP.fmtMText(l.obligated[1]));
  if (l.what.includes('dates')) w.push(SP.fmtMText(l.moved.cents) + ' moved from ' + ui_yms(l.moved.from) + ' to ' + ui_yms(l.moved.to));
  if (l.unread[0] || l.unread[1]) {
    const u = [];
    if (l.unread[0]) u.push(ui_rowsN(l.unread[0]) + ' in the earlier pull');
    if (l.unread[1]) u.push(ui_rowsN(l.unread[1]) + ' in this pull');
    w.push(u.join(' and ') + ' could not be read (counted in no figure)');
  }
  return w.join('; ');
}
// §15.2: whether the pulls What changed compares (the appropriations in both, SP.diffPulls) hold a FY2025 O&M OBBBA row. They
// are compared, as rows before First FY are, so a FY figure there differs from the Summary's by them; the view says so then
// (review P5-5), and only then, so a page with none draws the view as before. §17.1: a pull row is marked by its own name or
// by the BAE report on screen (the loaded report, SP.baeObbbaKeys, as the figures read it), for either pull.
function ui_obbbaCompared(prev, cur, aps) {
  const S = ui_settings(), marks = SP.baeObbbaKeys(ui_bae());
  for (const ap of aps) for (const p of [prev && prev[ap], cur && cur[ap]]) {
    if (!p || !Array.isArray(p.rows)) continue;
    for (const row of p.rows) {
      try { const d = SP.deriveRow(row, S); if (SP.isObbba25(d.budget, d.fy, ap, marks.has(SP.normKey(d.budget)))) return true; }
      catch (e) { /* a row that will not derive is no such row */ }
    }
  }
  return false;
}
function ui_vChanges(M) {
  const st = ui_state();
  const head = ob => '<p class="l2">Every row of every FY is compared, whatever the switches show and whatever the First FY'
    + (ob ? ', ' + ui_e(SP.fyText(SP.OBBBA_FY)) + ' O&amp;M OBBBA funding (left out of every other figure) included' : '') + ', because the question is what the new pull holds.'
    + ' A row that could not be read (FY or Amount) counts in no figure, here as everywhere, but it is still in its pull: its CCaR and its line are not'
    + ' called new or gone because of it.</p>';
  const ys = ui_sinceStart();
  const out = ['<h2 class="title">' + (ys ? 'What changed since the start of the year' : 'What changed between the last two different pulls') + '</h2>', head(false), ui_shown(M, '', 'it compares every row of the two pulls'), ui_holdBar(false)];
  const hist = st && Array.isArray(st.history) ? st.history : [];
  if (hist.length) {
    // an import that placed no row in an appropriation (only rows no appropriation claims) read "2026-11-04: " with
    // nothing after it, as if the list had failed to draw (review SEAM-7); two imports on one day read alike (review BP-6)
    const when = ui_whens(hist.map(h => h.importedAt));
    out.push('<h3 class="sub">Imports this file holds</h3><ul class="notes">' + hist.map(h => {
      const aps = (Array.isArray(h.aps) ? h.aps : []).map(a => SP.apLabel(a));
      // an import that brought a BAE report says so (§14.7): one holding only a report placed no pull row, and read as
      // "no pull (only rows whose appropriation was not identified)" it named rows it never brought
      if (h.bae && typeof h.bae === 'object') aps.push('BAE report' + (Number.isInteger(h.bae.rows) ? ' (' + SP.fmtInt(h.bae.rows) + ' readable ' + (h.bae.rows === 1 ? 'row' : 'rows') + ')' : ''));
      return '<li>' + ui_e(when(h.importedAt) || 'date unknown') + ': ' + ui_e(aps.length ? aps.join(', ') : 'no pull (only rows whose appropriation was not identified)') + '</li>';
    }).join('') + '</ul>');
  }
  // the BAE report's section (§14.6) stands beside the pulls' whatever they hold: a report imported twice has a change to
  // show on a page whose pulls have none; '' with no report
  const baeSec = ui_baeChanges();
  let D = {};
  if (!ui_fn('diffPulls')) return out.concat(['<p class="none">What changed is not available yet (SP.diffPulls is missing).</p>', baeSec]).join('');
  const dd = ui_diff();
  if (dd.err) { const e = dd.err; return out.concat(['<p class="err">What changed could not be worked out: ' + ui_e((e && e.message) || e) + '</p>', baeSec]).join(''); }
  D = dd.D;
  const aps = Object.keys(D);
  if (!aps.length) { out.push('<p class="none">Only one pull so far. After the next import of an appropriation, this view shows what changed in it.</p>', baeSec); return out.join(''); }
  if (ui_obbbaCompared(ui_kept(ui_prevPulls(), 'pulls'), ui_pullsKept(), aps)) out[1] = head(true);     // §23: as the comparison reads them
  // A pull's section compares the pulls themselves (SP.diffPulls: every row, no switches), so its figure is the CCaR plan.
  // With a BAE report loaded, "Approved" on every other view is the report's (§14.3, answer 2), and headed "Approved" here
  // the plan read 423.70 for O&M FY2026 beside 520.28 on the Summary and in the BAE section below, one word for two
  // figures (review P4-2). So with a report it is named what it is, the CCaR plan, as §14.5 names it beside a covered
  // block's Approved, and the view says why once. With none the plan IS Approved, and the words are as they were.
  const planW = ui_rep(M) ? 'CCaR plan' : 'Approved';
  if (ui_rep(M)) {
    out.push('<p class="note plan">A BAE report is loaded, so Approved on the other views is the BAE report’s (the CCaR plan only on a block the report has'
      + ' no figure for, marked §). Each pull’s section below compares the two pulls themselves, every row whatever the switches, so its figures are the'
      + ' CCaR plan, and are named so. What changed in the BAE report is in its own section at the end.</p>');
  }
  for (const ap of aps) {
    const d = D[ap];
    // A pull imported again, the same row for row, keeps the comparison it had (review IMP-11) and says so: shown as the
    // newest pull, its changes read as this week's when they were last week's (review BP-1). The section is named by the
    // pull those rows first came in, and the import that brought them again is said under it.
    const cur = ui_pulls()[ap] || {};
    const since = typeof cur.sameSince === 'string' && cur.sameSince ? cur.sameSince : null;
    const [w0, w1] = ui_pullPair(d.importedAt[0], since || d.importedAt[1]);
    out.push('<section class="chg" data-ap="' + ui_e(ap) + '"><h3 class="bar">' + ui_e(d.label) + ': ' + (ys ? 'start of the year, ' : ui_fn('holdOf') && SP.holdOf(ap) ? 'held ' : '') + 'pull of ' + ui_e(w0 || 'unknown') + ' → pull of '
      + ui_e(w1 || 'unknown') + '</h3>');
    if (since) {
      const [s1, s2] = ui_pullPair(since, d.importedAt[1]);
      out.push('<p class="l2 same" data-same="' + ui_e(ap) + '"><strong>Nothing changed in the ' + ui_e(d.label) + ' pull imported ' + ui_e(s2 || 'later')
        + ':</strong> it is the same, row for row, as the pull of ' + ui_e(s1) + '. What follows is what the pull of ' + ui_e(s1)
        + ' changed, against ' + (ys ? 'the start of the year' : 'the one before it') + '.</p>');
    }
    // rows that could not be read, said where the figures they are missing from are (review M1): the import's message
    // said so too, but it can be dismissed and is not on this view
    const un = Array.isArray(d.unread) ? d.unread : [0, 0];
    if (un[0] || un[1]) {
      out.push('<p class="note unread" data-unread="' + ui_e(un[0] + '|' + un[1]) + '">' + ui_e(ui_rowsN(un[1])) + ' in this pull and ' + ui_e(ui_rowsN(un[0]))
        + ' in the earlier one could not be read (FY or Amount): they count in no figure below (see the Import report). Their CCaRs and lines are still in'
        + ' the pulls, so none is called new or gone because of them; the lines they belong to are listed apart.</p>');
    }
    out.push('<div class="tw"><table class="grid"><thead><tr class="hd"><th scope="col">All FYs</th><th scope="col" class="n">Before ($M)</th><th scope="col" class="n">After ($M)</th><th scope="col" class="n">Change ($M)</th></tr></thead><tbody>'
      + ui_dRow(planW, d.totals.approved) + ui_dRow('Obligated', d.totals.obligated) + '</tbody></table></div>');
    const bk = Object.keys(d.byBlock);
    out.push('<div class="tw"><table class="grid"><thead><tr class="hd"><th scope="col">FY</th><th scope="col" class="n">' + planW + ' before</th><th scope="col" class="n">' + planW + ' after</th>'
      + '<th scope="col" class="n">Change</th><th scope="col" class="n">Obligated before</th><th scope="col" class="n">Obligated after</th><th scope="col" class="n">Change</th></tr></thead><tbody>'
      + bk.map(k => { const x = d.byBlock[k]; return '<tr data-bk="' + ui_e(k) + '"><th scope="row">' + ui_e(SP.fyText(x.fy)) + '</th>' + ui_m(x.approved[0]) + ui_m(x.approved[1]) + ui_m(x.approved[1] - x.approved[0])
        + ui_m(x.obligated[0]) + ui_m(x.obligated[1]) + ui_m(x.obligated[1] - x.obligated[0]) + '</tr>'; }).join('') + '</tbody></table></div>');
    const ccTable = (title, list, kind) => '<h4 class="sub" data-n="' + list.length + '" data-list="' + kind + '">' + ui_e(title) + ': ' + ui_e(SP.fmtInt(list.length)) + '</h4>' + (list.length
      ? '<div class="tw"><table class="grid"><thead><tr class="hd"><th scope="col">CCaR</th><th scope="col">PMO</th><th scope="col" class="n">$M</th></tr></thead><tbody>'
        + list.map(c => '<tr><td>' + ui_e(c.label) + (c.unread ? ' (' + ui_e(ui_rowsN(c.unread)) + ' that could not be read)' : '') + '</td><td>' + ui_e(c.pmo) + '</td>'
          + ui_m(c.cents) + '</tr>').join('') + '</tbody></table></div>' : '');
    out.push(ccTable('CCaRs new in this pull', d.ccarsNew, 'new'), ccTable('CCaRs gone from this pull', d.ccarsGone, 'gone'));
    out.push('<h4 class="sub" data-n="' + d.pmoMoves.length + '" data-list="moves">CCaRs that moved to another PMO: ' + ui_e(SP.fmtInt(d.pmoMoves.length)) + '</h4>' + (d.pmoMoves.length
      ? '<div class="tw"><table class="grid"><thead><tr class="hd"><th scope="col">CCaR</th><th scope="col">From</th><th scope="col">To</th><th scope="col" class="n">$M</th></tr></thead><tbody>'
        + d.pmoMoves.map(c => '<tr><td>' + ui_e(c.label) + '</td><td>' + ui_e(c.from) + '</td><td>' + ui_e(c.to) + '</td>' + ui_m(c.cents) + '</tr>').join('') + '</tbody></table></div>' : ''));
    // LINES, not rows: each is every row of one FY, PMO, Title, Plan Event and CCaR added together, so a row taken from a
    // line that stays changes the line. Called "rows", a pull that lost four rows read "1 row gone" (review BP-6).
    out.push('<h4 class="sub">Lines by PMO / Title / Plan Event / CCaR</h4><p class="note lines">A line is every row of one FY, PMO, Title, Plan Event and CCaR, added'
      + ' together: a row added to a line that was there, or taken from one that stays, changes that line; it is not a new or gone line. A line changes'
      + ' when its amount changes, when its money becomes obligated (Actual Execution) or stops being, or when its money moves to another month. A row of'
      + ' $0 changes none of those.</p>');
    // words that agree with their count: "Show the 12 changed amount" was one of them (review S11)
    const kinds = [['changed', 'changed line', 'changed lines'], ['new', 'new line', 'new lines'], ['gone', 'line gone', 'lines gone'],
      ['unread', 'line with a row that could not be read', 'lines with a row that could not be read']];
    for (const [kind, one, many] of kinds) {
      const list = (d.leaves && d.leaves[kind]) || [];
      if (kind === 'unread' && !list.length) continue;
      const key = ap + '|' + kind, open = ui.diffOpen.has(key), words = list.length === 1 ? one : many;
      const R = ui.reg, i = R.diff.length;
      R.diff.push(key);
      out.push('<p class="acts"><button type="button" data-act="diff" data-i="' + i + '" data-fkey="diff:' + ui_e(key) + '" aria-expanded="' + (open ? 'true' : 'false') + '"'
        + (list.length ? '' : ' disabled') + '>' + (open ? 'Hide' : 'Show') + ' the ' + ui_e(SP.fmtInt(list.length)) + ' ' + ui_e(words) + ' (largest change first)</button></p>');
      if (open && list.length) {
        out.push('<div class="tw"><table class="grid" data-leaves="' + kind + '"><thead><tr class="hd"><th scope="col">FY</th><th scope="col">PMO</th><th scope="col">Title</th><th scope="col">Plan Event</th>'
          + '<th scope="col">CCaR</th><th scope="col" class="n">Before</th><th scope="col" class="n">After</th><th scope="col" class="n">Change</th>'
          + '<th scope="col" class="n">Obligated before</th><th scope="col" class="n">Obligated after</th><th scope="col">What changed</th></tr></thead><tbody>'
          + list.map(l => '<tr><td>' + ui_e(SP.fyText(l.fy)) + '</td><td class="wrap">' + ui_e(l.pmo) + '</td><td class="wrap">' + ui_e(l.title) + '</td><td class="wrap">' + ui_e(l.pe)
            + '</td><td>' + ui_e(l.ccar) + '</td>' + ui_m(l.before) + ui_m(l.after) + ui_m(l.change) + ui_m(l.obligated[0]) + ui_m(l.obligated[1])
            + '<td class="wrap what">' + ui_e(ui_leafWhat(l)) + '</td></tr>').join('') + '</tbody></table></div>');
      }
    }
    out.push('</section>');
  }
  out.push(baeSec);
  return out.join('');
}

// WHAT CHANGED IN THE BAE REPORT (CONTRACT §14.6, SP.diffBae): the report on screen against the one it replaced, over its
// sustainment budgets, every FY and every row, whatever the switches: the question is what the new report says, as it is
// for a pull. A report imported again row for row keeps the comparison it had and says so, as a pull does (review BP-1).
// '' with no report on screen, so a page without one draws What changed exactly as before.
function ui_baeChanges() {
  const cur = ui_bae(), prev = ui_bae('previous');
  if (!cur) return '';
  const since = typeof cur.sameSince === 'string' && cur.sameSince ? cur.sameSince : null;
  const head = t => '<section class="chg bae" data-ap="bae"><h3 class="bar">' + ui_e(t) + '</h3>';
  if (!prev) {
    return head('BAE report') + '<p class="none">Only one BAE report so far' + (since ? ' (the newest import brought it again, row for row)' : '')
      + '. After the next import of a BAE report, this view shows what changed in it.</p></section>';
  }
  if (!ui_fn('diffBae')) return head('BAE report') + '<p class="none">What changed in the BAE report is not available yet (SP.diffBae is missing).</p></section>';
  let D;
  try { D = SP.diffBae(prev, cur, ui_settings()); }
  catch (e) { return head('BAE report') + '<p class="err">What changed in the BAE report could not be worked out: ' + ui_e((e && e.message) || e) + '</p></section>'; }
  // each report named by its date (from its file name), its file and when it came in, the import times told apart as
  // two pulls' are (review S11)
  const [i0, i1] = ui_pullPair(prev.importedAt, since || cur.importedAt);
  const lab = (b, i) => {
    const st = typeof b.stamp === 'string' && b.stamp ? b.stamp : '', f = String(b.file ?? '');
    return (st || 'imported ' + (i || 'at a time not recorded')) + ' (“' + f + '”' + (st ? ', imported ' + (i || 'at a time not recorded') : '') + ')';
  };
  const out = [head('BAE report: ' + lab(prev, i0) + ' → ' + lab(cur, i1))];
  if (since) {
    const [s1, s2] = ui_pullPair(since, cur.importedAt);
    out.push('<p class="l2 same" data-same="bae"><strong>Nothing changed in the BAE report imported ' + ui_e(s2 || 'later') + ':</strong> it is the same, row for row, as '
      + 'the report imported ' + ui_e(s1) + '. What follows is what that report changed, against the one before it.</p>');
  }
  // §15.3: SP.diffBae leaves FY2025 O&M OBBBA funding out as it leaves Flyaway out; said only when either report holds some
  // (each report's rows read by its own Budget Flex 02 column, §17.1)
  const obIn = [prev, cur].some(b => Array.isArray(b.rows) && b.rows.some(r => {
    try { return SP.baeDerive(r, ui_settings(), undefined, SP.baeFlex02Col(b)).scope === 'obbba'; } catch (e) { return false; }
  }));
  out.push('<p class="note">Its sustainment budgets are compared, every FY and every row, whatever the switches show; Flyaway' + (obIn ? ', ' + ui_e(SP.OBBBA_WHY) + ',' : '')
    + ' and the budgets that name no '
    + 'appropriation are left out, as they are from every figure. A row that could not be read counts in no figure, but its budget is still in its report, '
    + 'so it is never called new, gone or changed because of it: a budget with such a row is listed apart.</p>');
  // rows that could not be read, said where the figures they are missing from are, as for a pull (review M1): the import's
  // message said so, but it can be dismissed and is not on this view, and a budget whose row stopped reading read as cut
  // to $0 (review I4-3)
  const un = Array.isArray(D.unread) ? D.unread : [0, 0];
  if (un[0] || un[1]) {
    out.push('<p class="note unread" data-unread="' + ui_e(un[0] + '|' + un[1]) + '">' + ui_e(ui_rowsN(un[1])) + ' of this report’s sustainment budgets and '
      + ui_e(ui_rowsN(un[0])) + ' of the earlier one’s could not be read (Budget Name, FY or an amount): they count in no figure below (see the Import report). '
      + 'Their budgets are still in the reports, so none is called new, gone or changed because of them; those budgets are listed apart.</p>');
  }
  const bb = Object.values(D.byBlock);
  const tot = f => [0, 1].map(k => bb.reduce((a, x) => a + x[f][k], 0));
  out.push('<div class="tw"><table class="grid baetot"><thead><tr class="hd"><th scope="col">All FYs</th><th scope="col" class="n">Before ($M)</th><th scope="col" class="n">After ($M)</th>'
    + '<th scope="col" class="n">Change ($M)</th></tr></thead><tbody>' + ui_dRow('Approved', tot('approved')) + ui_dRow('Authorized', tot('authorized')) + '</tbody></table></div>');
  out.push('<div class="tw"><table class="grid baeby"><thead><tr class="hd"><th scope="col">Appropriation</th><th scope="col">FY</th><th scope="col" class="n">Approved before</th>'
    + '<th scope="col" class="n">Approved after</th><th scope="col" class="n">Change</th><th scope="col" class="n">Authorized before</th><th scope="col" class="n">Authorized after</th>'
    + '<th scope="col" class="n">Change</th></tr></thead><tbody>'
    + Object.keys(D.byBlock).map(k => { const x = D.byBlock[k]; return '<tr data-bk="' + ui_e(k) + '"><td>' + ui_e(SP.apLabel(x.ap)) + '</td><th scope="row">' + ui_e(SP.fyText(x.fy)) + '</th>'
      + ui_m(x.approved[0]) + ui_m(x.approved[1]) + ui_m(x.approved[1] - x.approved[0]) + ui_m(x.authorized[0]) + ui_m(x.authorized[1]) + ui_m(x.authorized[1] - x.authorized[0]) + '</tr>'; }).join('')
    + '</tbody></table></div>');
  // a budget's FYs in words: those that moved, for a changed budget; those it holds, for one new or gone
  const fys = (e, kind) => Object.keys(e.byFy).map(fy => {
    const f = e.byFy[fy], ma = f.approved[0] !== f.approved[1], mu = f.authorized[0] !== f.authorized[1];
    if (kind === 'new' || kind === 'gone') { const k = kind === 'new' ? 1 : 0; return SP.fyText(fy) + ' Approved ' + SP.fmtMText(f.approved[k]) + ', Authorized ' + SP.fmtMText(f.authorized[k]); }
    if (!ma && !mu) return '';
    return SP.fyText(fy) + (ma ? ' Approved ' + SP.fmtMText(f.approved[0]) + ' → ' + SP.fmtMText(f.approved[1]) : '')
      + (ma && mu ? ',' : '') + (mu ? ' Authorized ' + SP.fmtMText(f.authorized[0]) + ' → ' + SP.fmtMText(f.authorized[1]) : '');
  }).filter(Boolean).join('; ');
  // a budget listed apart says first how many of its rows each report could not read: its figures are only the rows that read
  const what = (e, kind) => {
    const w = fys(e, kind);
    if (kind !== 'unread') return w;
    const u = Array.isArray(e.unread) ? e.unread : [0, 0];
    return 'Rows that could not be read: ' + SP.fmtInt(u[0]) + ' → ' + SP.fmtInt(u[1]) + (w ? '; the rows that read: ' + w : '');
  };
  const kinds = [['changed', D.budgetsChanged, 'changed budget', 'changed budgets'], ['new', D.budgetsNew, 'budget new in this report', 'budgets new in this report'],
    ['gone', D.budgetsGone, 'budget gone from this report', 'budgets gone from this report'],
    ['unread', Array.isArray(D.budgetsUnread) ? D.budgetsUnread : [], 'budget with a row that could not be read', 'budgets with a row that could not be read']];
  for (const [kind, list, one, many] of kinds) {
    if (kind === 'unread' && !list.length) continue;
    const key = 'bae|' + kind, open = ui.diffOpen.has(key), R = ui.reg, i = R.diff.length;
    R.diff.push(key);
    out.push('<h4 class="sub" data-n="' + list.length + '" data-list="bae-' + kind + '">' + ui_e(many.charAt(0).toUpperCase() + many.slice(1)) + ': ' + ui_e(SP.fmtInt(list.length)) + '</h4>');
    if (!list.length) continue;
    out.push('<p class="acts"><button type="button" data-act="diff" data-i="' + i + '" data-fkey="diff:' + ui_e(key) + '" aria-expanded="' + (open ? 'true' : 'false') + '">'
      + (open ? 'Hide' : 'Show') + ' the ' + ui_e(SP.fmtInt(list.length)) + ' ' + ui_e(list.length === 1 ? one : many) + ' (largest change first)</button></p>');
    if (open) {
      out.push('<div class="tw"><table class="grid" data-budgets="' + kind + '"><thead><tr class="hd"><th scope="col">Budget</th><th scope="col" class="n">Approved before</th>'
        + '<th scope="col" class="n">Approved after</th><th scope="col" class="n">Change</th><th scope="col" class="n">Authorized before</th><th scope="col" class="n">Authorized after</th>'
        + '<th scope="col" class="n">Change</th><th scope="col">' + (kind === 'changed' ? 'The FYs that changed ($M)' : kind === 'unread' ? 'What changed ($M)' : 'Its FYs ($M)') + '</th></tr></thead><tbody>'
        + list.map(e => '<tr><td class="wrap">' + ui_e(e.name) + '</td>' + ui_m(e.approved[0]) + ui_m(e.approved[1]) + ui_m(e.approved[1] - e.approved[0])
          + ui_m(e.authorized[0]) + ui_m(e.authorized[1]) + ui_m(e.authorized[1] - e.authorized[0]) + '<td class="wrap what">' + ui_e(what(e, kind)) + '</td></tr>').join('')
        + '</tbody></table></div>');
    }
  }
  out.push('</section>');
  return out.join('');
}

// $M text <-> cents for Authorized. Typed through parseAmount (so "$1,234.50", "(12.5)" and blanks read as everywhere
// else), then worked out from the typed digits: parseAmount alone would round a $M figure to the hundredth, $10,000.
function ui_mText(c) {
  if (typeof c !== 'number' || !isFinite(c)) return '';
  const a = Math.abs(c), w = Math.floor(a / 1e8);
  let f = String(a % 1e8).padStart(8, '0').replace(/0+$/, '');
  if (f.length < 2) f = f.padEnd(2, '0');
  return (c < 0 ? '-' : '') + String(w).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + f;
}
function ui_readM(text) {
  const p = SP.parseAmount(text);
  if (p.how === 'blank') return { blank: true };
  if (p.cents === null) return { err: '“' + String(text).trim() + '” is not an amount in $M.' };
  const digits = String(text).replace(/[\s$,()+−-]/g, '');
  const n = Number(digits);
  if (!isFinite(n)) return { err: '“' + String(text).trim() + '” is not an amount in $M.' };
  const neg = /[-−(]/.test(String(text));
  const raw = n * 1e8;
  const cents = Math.round(raw);
  if (!Number.isSafeInteger(cents)) return { err: '“' + String(text).trim() + '” is too large.' };
  return { cents: neg && cents ? -cents : cents, rounded: Math.abs(raw - cents) > 1e-6 };
}
function ui_pctText(x) { return typeof x === 'number' && isFinite(x) ? String(Number((x * 100).toPrecision(12))) : ''; }

// THE BAE REPORT ON SCREEN, for Settings (§14.6): which file, its date, when it came in, and the report it replaced. A
// report is replaced by importing another (it covers every appropriation, §14.7); there is nothing else to set here.
function ui_baeAbout() {
  const b = ui_bae(), p = ui_bae('previous');
  if (!b) return '';
  const n = b.rows.length, bad = b.rows.filter(r => r && Array.isArray(r.bad) && r.bad.length).length;
  const stamp = typeof b.stamp === 'string' && b.stamp ? b.stamp : '';
  const at = typeof b.importedAt === 'string' && b.importedAt ? b.importedAt : '';
  const since = typeof b.sameSince === 'string' && b.sameSince ? b.sameSince : '';
  const pLab = p ? (typeof p.stamp === 'string' && p.stamp ? 'of ' + p.stamp : 'imported ' + (ui_when(p.importedAt) || 'at a time not recorded')) + ' (“' + String(p.file ?? '') + '”)' : '';
  return '<h3 class="sub">BAE report of budgets</h3><ul class="notes baeabout">'
    + '<li>File “' + ui_e(String(b.file ?? '')) + '”, sheet “' + ui_e(String(b.sheet ?? '')) + '”.</li>'
    + '<li>' + (stamp ? 'Dated ' + ui_e(stamp) + ' by its file name.' : 'No date in its file name (it does not end _YYYY-MM-DD_HHMMSS), so it is known by the day it was imported.') + '</li>'
    + '<li>Imported ' + ui_e(at ? ui_when(at) + ' (this computer’s time)' : 'at a time not recorded') + (since ? '; the same, row for row, as the report imported ' + ui_e(ui_when(since)) : '') + '.</li>'
    + '<li>' + ui_e(ui_rowsN(n)) + (bad ? ', ' + ui_e(SP.fmtInt(n - bad)) + ' of them readable (the Import report lists the others)' : '') + '.</li>'
    + (p ? '<li>The report it replaced, ' + ui_e(pLab) + ', is kept for What changed.</li>' : '')
    + '</ul><p class="note">It fills Approved and Authorized wherever it has figures for a block. To replace it, import a newer BAE report with '
    + '<strong>Import CCaR pull…</strong>: a report replaces the one on screen whole.</p>';
}
// Block, Typed, BAE report, Used (§14.6). Typed is the box; BAE report is what the report holds for the block with the
// switches as they are (SP's reportAuthorized, there even while a typed figure wins over it), or "no figure" (§); Used
// is the block's Authorized as every table prints it, with its mark. The box carries the same data-act, index and key as
// the table with no report, so typing, clearing and the keyboard's place work as they always have.
function ui_authBae(M, au) {
  // no § here: the table has no Approved column; a block the report has no figure for says so, and its Used is Approved (†)
  const marks = { dag: false, ddag: false, sect: false };
  const body = M.blocks.map((b, i) => {
    const has = Object.prototype.hasOwnProperty.call(au, b.key) && Number.isSafeInteger(au[b.key]);
    const name = b.apLabel + ' ' + SP.fyText(b.fy), m = SP.authMark(b, M);
    if (m === '†') marks.dag = true;
    if (m === '‡') marks.ddag = true;
    const src = b.authorizedSrc === 'entered' ? 'typed' : b.authorizedSrc === 'report' ? 'BAE report' : 'Approved';
    return '<tr data-bk="' + ui_e(b.key) + '"><th scope="row">' + ui_e(name) + '</th>'
      + '<td><input type="text" inputmode="decimal" class="amt" data-act="auth" data-i="' + i + '" data-fkey="auth:' + i + '" value="'
      + (has ? ui_e(ui_mText(au[b.key])) : '') + '" placeholder="' + (b.covered ? '(BAE report)' : '(Approved)') + '" aria-label="Authorized for ' + ui_e(name) + ', $M"></td>'
      + (b.covered ? ui_m(b.reportAuthorized) : '<td class="n nofig">no figure</td>')
      + ui_auth(b.authorized, m, M).replace('<td class="n"', '<td class="n used" data-src="' + ui_e(src) + '" title="' + ui_e('From ' + (src === 'typed' ? 'the figure typed here' : src === 'BAE report' ? 'the BAE report' : 'Approved, standing in')) + '"')
      + '</tr>';
  }).join('');
  return '<div class="tw"><table class="grid auth authbae"><thead><tr class="hd"><th scope="col">Block</th><th scope="col">Typed ($M)</th>'
    + '<th scope="col" class="n">BAE report ($M)</th><th scope="col" class="n">Used ($M)</th></tr></thead><tbody>' + body + '</tbody></table></div>'
    + ui_markNotes(marks, M);
}

function ui_vSettings(M) {
  const S = ui_settings(), R = ui.reg;
  const g = S.goals && typeof S.goals === 'object' ? S.goals : SP.goalsDefault();
  const out = ['<h2 class="title">Settings (saved in this file)</h2>',
    '<p class="l2">Data through and First FY are in the top bar. The service and lane switches are this browser’s view and are not saved in the file.</p>',
    // §15.4 the fixed rule, under First FY, when a row it leaves out is loaded (the sheet says it in the same words)
    M && SP.obbbaLoaded(M) ? '<p class="note obbba-rule">' + ui_e(SP.OBBBA_RULE) + '</p>' : '',
    M ? ui_shown(M, (ui_rep(M) ? 'The BAE report’s figures beside Authorized, and Approved where the report has none, count only these' : 'The Approved figures beside Authorized count only these')
      + '; an Authorized you enter is for the appropriation and FY as a whole, every service and lane; the budget names list every row.') : ''];
  // goals
  out.push('<h3 class="sub" id="ui-goals">OSD goal curves (%, by year of availability)</h3>'
    + '<p class="note">Each value is the share of Approved that should be obligated by the end of that column. A blank cell has no goal, so no status.</p>'
    + '<div class="tw"><table class="grid goals" aria-describedby="ui-goals"><thead><tr class="hd"><th scope="col">Curve</th><th scope="col">Prior Yr</th>'
    + SP.MONTHS.map(m => '<th scope="col">' + m + '</th>').join('') + '</tr></thead><tbody>'
    + UI_CURVES.map(([k, words]) => {
      const row = Array.isArray(g[k]) ? g[k] : SP.GOALS_DEFAULT[k];
      return '<tr><th scope="row">' + ui_e(words) + '</th>' + Array.from({ length: 13 }, (_, i) =>
        '<td><input type="text" inputmode="decimal" class="pct" data-act="goal" data-curve="' + k + '" data-i="' + i + '" data-fkey="goal:' + k + ':' + i
        + '" value="' + ui_e(ui_pctText(row[i])) + '" aria-label="' + ui_e(words + ', ' + (i ? SP.MONTHS[i - 1] : 'Prior Yr') + ', percent') + '"></td>').join('') + '</tr>';
    }).join('') + '</tbody></table></div>'
    + '<p class="acts"><button type="button" data-act="goalreset" data-fkey="goalreset">Reset to v12’s curves</button></p>');
  // authorized
  R.auth = M ? M.blocks.map(b => b.key) : [];
  const au = S.authorized && typeof S.authorized === 'object' ? S.authorized : {};
  // WITH A BAE REPORT LOADED (§14.6) the table is Block, Typed, BAE report, Used: a typed figure wins over the report's for
  // its block (rule 8), and a blank box goes back to the report's, or to Approved where the report has no figure. With
  // none it is the table this view has always drawn.
  if (ui_rep(M)) {
    out.push(ui_baeAbout());
    out.push('<h3 class="sub">Authorized by appropriation and FY ($M)</h3><p class="note">A figure typed here is used for its block in place of the BAE report’s, '
      + 'and is for the appropriation and FY as a whole. Leave a box blank to use the BAE report’s figure, or Approved where the report has none.</p>');
    out.push(!M.blocks.length ? '<p class="none">No block to enter Authorized for.</p>' : ui_authBae(M, au));
  } else {
    out.push('<h3 class="sub">Authorized by appropriation and FY ($M)</h3><p class="note">Leave a box blank to show Approved in its place.</p>');
    out.push(!M || !M.blocks.length ? '<p class="none">No block to enter Authorized for.</p>'
      : '<div class="tw"><table class="grid auth"><thead><tr class="hd"><th scope="col">Appropriation</th><th scope="col">FY</th><th scope="col" class="n">Approved ($M)</th>'
        + '<th scope="col">Authorized ($M)</th></tr></thead><tbody>' + M.blocks.map((b, i) => {
          const has = Object.prototype.hasOwnProperty.call(au, b.key) && Number.isSafeInteger(au[b.key]);
          return '<tr><td>' + ui_e(b.apLabel) + '</td><td>' + ui_e(SP.fyText(b.fy)) + '</td>' + ui_m(b.approved) + '<td><input type="text" inputmode="decimal" class="amt" data-act="auth" data-i="' + i
            + '" data-fkey="auth:' + i + '" value="' + (has ? ui_e(ui_mText(au[b.key])) : '') + '" placeholder="(Approved)" aria-label="Authorized for ' + ui_e(b.apLabel + ' ' + SP.fyText(b.fy)) + ', $M"></td></tr>';
        }).join('') + '</tbody></table></div>');
  }
  // special CCaRs
  const sp = Array.isArray(S.special) ? S.special : [];
  R.special = sp.slice();
  out.push('<h3 class="sub">Special CCaRs</h3><p class="note">On the ' + ui_e(SP.UNOB_WORD) + ' lists, a special CCaR is one item, named by its title, whatever plan events it carries.</p>'
    + (sp.length ? '<ul class="speclist">' + sp.map((s, i) => '<li><span>' + ui_e(s) + '</span> <button type="button" data-act="specdel" data-i="' + i + '" data-fkey="specdel:' + i
      + '" aria-label="Remove ' + ui_e(s) + '">Remove</button></li>').join('') + '</ul>' : '<p class="none">None.</p>')
    + '<p class="acts"><label>Add a CCaR <input type="text" id="uiSpecNew" data-fkey="specnew" maxlength="200"></label>'
    + '<button type="button" data-act="specadd" data-fkey="specadd">Add</button>'
    + '<button type="button" data-act="specreset" data-fkey="specreset">Reset to ' + ui_e(SP.SPECIAL_CCARS_DEFAULT.join(', ')) + '</button></p>');
  // budget names
  let bt = [];
  // §23: a budget only a left-out year uses is not listed
  try { bt = SP.budgetTable(ui_pullsKept(), S); } catch (e) { out.push('<p class="err">The budget names could not be read: ' + ui_e((e && e.message) || e) + '</p>'); }
  R.budgets = bt;
  // the unfunded list is imported here (§39)
  if (M && !ui_vo() && ui_fn('publishData') && SP.UFR_IN_SETTINGS !== false) { const X = ui_pubData(M); out.push(ui_ufrBlock(X.P, X.D, { edit: true, notes: true, id: 'uiUfrList' })); }
  out.push('<h3 class="sub">Budget names: service and lane</h3><p class="note">The rules read each Budget name. Choose a service or lane here only where a rule is wrong; '
    + '“By rule” takes the choice off again. A name no rule knows is marked.</p>'
    // §14.2: a budget's report rows go by its override as its pull rows do; the table lists the pull's names only
    + (ui_rep(M) ? '<p class="note bae-budgets">A choice here moves the budget’s BAE report rows too. A budget only the BAE report names goes by the rules '
      + '(the Import report lists such budgets).</p>' : ''));
  if (bt.length) {
    out.push('<div class="tw"><table class="grid budgets"><thead><tr class="hd"><th scope="col">Budget name</th><th scope="col">Appropriation</th><th scope="col" class="n">Rows</th>'
      + '<th scope="col" class="n">$M</th><th scope="col">Service</th><th scope="col">Lane</th></tr></thead><tbody>'
      + bt.map((b, i) => {
        const ov = b.override || {};
        // each picker is named by its budget, escaped: "Service for budget row 12" never said which name was being
        // overridden to someone hearing the page (review S10)
        const who = '“' + (b.name || '(blank)') + '”';
        const svcSel = '<select data-act="bsvc" data-i="' + i + '" data-fkey="bsvc:' + i + '" aria-label="' + ui_e('Service for budget ' + who) + '">'
          + '<option value="">By rule: ' + ui_e(b.svcRule) + '</option>'
          + UI_SVC.map((s, k) => '<option value="' + k + '"' + (ov.svc === s ? ' selected' : '') + '>' + ui_e(s) + '</option>').join('') + '</select>';
        const laneSel = '<select data-act="blane" data-i="' + i + '" data-fkey="blane:' + i + '" aria-label="' + ui_e('Lane for budget ' + who) + '">'
          + '<option value="">By rule: ' + ui_e(SP.LANE_WORDS[b.laneRule] || b.laneRule) + '</option>'
          + UI_LANES.map(([l, w]) => '<option value="' + l + '"' + (ov.lane === l ? ' selected' : '') + '>' + w + '</option>').join('') + '</select>';
        return '<tr' + (b.unknown ? ' class="unknown"' : '') + '><td class="wrap">' + ui_e(b.name || '(blank)')
          + (b.unknown ? ' <span class="flag">Service not identified</span>' : '') + '</td><td>' + ui_e(b.aps.map(a => SP.APS.some(x => x.id === a) ? SP.apLabel(a) : 'not identified').join(', '))
          + '</td><td class="n">' + ui_e(SP.fmtInt(b.rows)) + '</td>' + ui_m(b.cents) + '<td>' + svcSel + '</td><td>' + laneSel + '</td></tr>';
      }).join('') + '</tbody></table></div>');
  } else out.push('<p class="none">No budget names yet.</p>');
  return out.join('');
}

// HELP IN A VIEW-ONLY COPY (review I08): the same guide, never a second one, so every rule it states (§15, §17, §23, §24)
// is stated there too. What a reader cannot use is not drawn (importing, publishing a copy, moving to a new version, Manage
// data, the Data checks' Unobligated lists); what a reader came for comes first (the figures and their words, then finding
// a requirement, My PMO, the unfunded list); and a list of the sections, each a link, sits under the opening note. A
// section this list does not name is kept, last, in its own place: nothing written later is lost from the copy.
const UI_HELP_READER_FIRST = ['The figures', 'Finding a requirement', 'My PMO and the Award calendar', 'The unfunded list', 'The Overview', 'Which rows count'];
const UI_HELP_KEEPER_ONLY = ['Updating the plan, step by step', 'Importing', 'Publishing a view-only copy', 'Moving to a new version of APEX', 'Manage data', 'Unobligated Requirements', 'SFWG mode'];
// HELP'S LIST OF SECTIONS (Brad, 5 Dec 2026: "Add the section list to my Help"). The keeper's Help opens with the same list
// a copy's has, drawn by the one function below: there it names every section, in the guide's own order, so the guide (some
// 3,600 words) is no longer read only by scrolling; in a copy it names the reader's sections, in the reader's order.
function ui_vHelp() {
  return ui_helpSections(ui_vHelpAll(), ui_vo() ? ui_helpReader : null);
}
// a copy's sections: what only the keeper can use left out, what a reader came for first, the rest in the guide's order
function ui_helpReader(secs) {
  const plain = t => t.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&');
  const keep = secs.filter(x => !UI_HELP_KEEPER_ONLY.includes(plain(x.t)));
  const rank = x => { const i = UI_HELP_READER_FIRST.indexOf(plain(x.t)); return i < 0 ? UI_HELP_READER_FIRST.length : i; };
  return keep.map((x, i) => [x, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(a => a[0]);
}
// the guide cut at its headings, given (pick, for a copy) the sections it shows, the list of them first, each a link that
// gives its heading the keyboard (helpgo); a guide with no heading is drawn as it is
function ui_helpSections(html, pick) {
  const H3 = '<h3 class="sub">', at = html.indexOf(H3), end = html.lastIndexOf('</div>');
  if (at < 0 || end < at) return html;
  const secs = html.slice(at, end).split(H3).slice(1).map(p => ({ t: p.slice(0, p.indexOf('</h3>')), rest: p.slice(p.indexOf('</h3>')) }));
  const order = pick ? pick(secs) : secs;
  const id = i => 'uiHelpS' + i;
  const toc = '<nav class="helptoc" id="uiHelpToc" aria-label="Sections of this Help"><p class="note"><strong>In this Help:</strong></p><ol>'
    + order.map((x, i) => '<li><a href="#' + id(i) + '" data-act="helpgo" data-s="' + i + '" data-fkey="helpgo:' + i + '">' + x.t + '</a></li>').join('') + '</ol></nav>';
  return html.slice(0, at) + toc + order.map((x, i) => '<h3 class="sub" id="' + id(i) + '" tabindex="-1">' + x.t + x.rest).join('') + html.slice(end);
}
function ui_vHelpAll() {
  const li = a => '<ul>' + a.filter(x => x !== '').map(x => '<li>' + x + '</li>').join('') + '</ul>';
  // the version of APEX this page is (SP.VERSION, review: "neither your file nor a copy says which build made it"): the
  // line under Help's title, in the keeper's page and in a view-only copy, so a question about the tool can name it. It
  // sits above the guide (.help), which opens with its list of sections (in a copy, after the copy's note: review I08)
  return '<h2 class="title">Help</h2>'
    + (typeof SP.VERSION === 'string' && SP.VERSION ? '<p class="note" id="uiHelpVer">This is APEX version <strong>' + ui_e(SP.VERSION) + '</strong>.</p>' : '')
    + '<div class="help">'
    // §35 every view the guide names that a copy lacks is named here, so a reader meeting one in the guide knows it is the keeper's
    + (ui_vo() ? '<p class="note" id="uiVoHelp"><strong>This is a view-only copy.</strong> It shows the figures as they were when it was published. Nothing in it can be changed, imported or saved, '
      + 'and it has no Settings, no Manage data and no Data checks (the Unobligated lists, the Import report and What changed); the parts of this Help about those, and about importing and saving, '
      + 'are for the person who keeps the plan. The filter bar on each view (services, lanes and that view’s boxes) still works, '
      + 'and you can still export the workbook, the pictures and the spend plan PDFs.</p>' : '')
    + '<h3 class="sub">What this is</h3><p>APEX (Appropriation Planning &amp; Execution) replaces the Spend Plan Workbook (v12). In November 2026 it was first called the SFCB Spend Plan, then SCOPE. Import the CCaR pull; every product the workbook made is drawn here, '
    + 'and <strong>Export Excel</strong> writes them as a workbook of values. The file is its own database: <strong>Save</strong> writes the data and the settings into this file.</p>'
    // §81 THE STEPS, IN ORDER, for whoever keeps the plan (Brad, 5 Dec 2026: "it can be updated without me"). Each step is told
    // in full in its own section below; this is the order to do them in. The keeper's only: a copy cannot be updated.
    + '<h3 class="sub">Updating the plan, step by step</h3>'
    + '<p>Anyone who keeps the plan can update it, in Edge or Chrome. Before the first time, find out three things: where the plan’s APEX file is kept '
    + '(there is one, and everyone saves to it), how to export the CCaR pulls, and where readers get the view-only copy.</p><ol>'
    + ['Export the CCaR pulls: one file per appropriation (O&amp;M, Full Fund, Initial Spares, OPN) laid out like v12’s Raw Data tabs, or one file holding all four. '
      + 'Add the BAE report when there is a new one.',
      'Open the plan’s APEX file: the one with <strong>Manage data</strong> at the top right. A view-only copy cannot be updated.',
      'Open <strong>Manage data</strong>, press <strong>Import CCaR pull…</strong> and pick the files. If the page asks a question first, read it: Cancel changes nothing.',
      'Read the message line. A warning says what to look at (rows or Dates it could not read, repeated rows, rows hidden in Excel); the Import Report, under '
      + 'Data checks, lists each one.',
      'Check <strong>Data through</strong> in Manage data: the import sets it to the last full month, so change it if the pulls are for another month. '
      + 'What Changed, under Data checks, shows what moved since the last pull.',
      'Press <strong>Save</strong>. The first Save asks you to pick the file: pick the one you opened. Nothing is written until you Save, so to undo an import, '
      + 'close the page without saving (the browser asks first) and open the file again.',
      'Press <strong>Publish view-only copy…</strong> in Manage data and put the new copy where readers get it, in place of the old one. Copies already sent out do not change.',
      'When a new version of APEX comes, open the new file, press <strong>Import from last version…</strong> in Manage data, pick the APEX file you used before, and Save.',
    ].map(x => '<li>' + x + '</li>').join('') + '</ol>'
    + '<h3 class="sub">Importing</h3>' + li([
      'Each file is a CCaR export laid out like v12’s Raw Data tabs (.xlsx or .csv). Import one file per appropriation, or one file holding all four.',
      'A .csv may be UTF-8, Windows-1252 or UTF-16 (“Unicode”), and must be separated by commas: one separated by tabs or semicolons is refused, saying so. '
      + 'A file that is not a workbook (an encrypted one, an old .xls, a web page saved as .xls) is named for what it is.',
      'Columns are found by their header names, in any order. Rows are placed in O&amp;M, Full Fund, Initial Spares or OPN by their Budget name.',
      'An import replaces the appropriations it holds. The pull it replaces is kept for <strong>What changed</strong>; appropriations it does not hold keep theirs.',
      'Each import that brings a pull sets <strong>Data through</strong> to the last full month before the import; one that places no row in any appropriation '
      + 'leaves it where it was. Change it in the top bar.',
      'A row whose FY or Amount cannot be read is kept, counted nowhere, and listed in the Import report.',
      'The page asks before an import replaces a pull when every row of one appropriation sits on a sheet named for another (an O&amp;M tab holding the '
      + 'only Full Fund row, say), or when the new pull would keep fewer than half the readable rows of the one on screen (a misfiled row, a file cut '
      + 'short, a filtered pull). Cancel changes nothing. A misfiled row is put right by correcting its Budget, or by taking it out of the file: '
      + 'its own appropriation’s pull is imported whole.',
      '<strong>Hold a pull</strong> on What changed (or on the What moved card in Charts) when you upload several times a day: the pull held stays the one every later import is compared with, until you press Release. Hold that pull keeps the earlier pull compared with now; Hold the pull loaded now makes the pull on screen the baseline. Save keeps the hold in the file.',
      'The same pull imported again keeps what <strong>What changed</strong> compares, and What changed says the newest import changed nothing. '
      + 'Rows whose appropriation is not identified stay while a pull from the same import is on screen.',
      'To move a plan into a new copy of this tool, import the saved plan’s .html file on its own: the page takes its pulls, earlier pulls, history and settings, '
      + 'and works every figure out again by its own rules. Save to keep it.'])
    + '<h3 class="sub">Which rows count</h3>' + li([
      'A row counts when its FY and Amount read, its appropriation is identified, its FY is at least <strong>First FY</strong>, it is not ' + (ui_lo25() ? 'O&amp;M ' + SP.fyText(SP.OBBBA_FY)
      : SP.fyText(SP.OBBBA_FY) + ' O&amp;M OBBBA funding') + ', and the switches show its service and lane.',
      // §24: the placeholders
      SP.keepZeroOf(ui_settings()) ? '' : '<strong>A plan event of $0.00 is left out</strong> (Brad, 13 Nov 2026): a CCaR pull row whose Amount is exactly zero is a placeholder. '
      + 'It adds nothing to any dollar figure, and it is in no list, count, calendar or sheet. The files and the saved plan still hold them, and the Import report says how many there are.',
      // §23: O&M FY2025 left out entirely, in place of §15's rule on its OBBBA funding, which it covers
      ui_lo25() ? '<strong>O&amp;M ' + SP.fyText(SP.OBBBA_FY) + ' is left out entirely</strong> (Brad, 13 Nov 2026): none of its CCaR pull rows and none of the BAE report’s rows for it is '
      + 'shown or counted on any view, in the workbook or in a picture. The files and the saved plan still hold them, and the Import report says how many rows that is. '
      + SP.fyText(SP.OBBBA_FY) + ' of every other appropriation is unchanged, and OBBBA funding of every other appropriation counts like any other money.'
      // §15.1, §17.1: the fixed rule, stated always
      : '<strong>' + SP.fyText(SP.OBBBA_FY) + ' O&amp;M OBBBA funding is left out</strong> of every figure, block, list and picture, whatever the switches show: an O&amp;M '
      + 'row whose FY is ' + SP.fyText(SP.OBBBA_FY) + ' and whose Budget (a BAE report row’s Budget Name) holds the word OBBBA; a BAE report row of O&amp;M ' + SP.fyText(SP.OBBBA_FY)
      + ' whose Budget Flex 02 holds it; and the CCaR pull’s O&amp;M ' + SP.fyText(SP.OBBBA_FY) + ' rows of a budget the BAE report marks so, while that report is loaded. '
      + SP.fyText(SP.OBBBA_FY) + ' is not a reporting year (Brad, 11 Nov 2026). It is a fixed rule, not a setting: OBBBA funding of every other appropriation '
      + '(Initial Spares, Full Fund, OPN) counts like any other money, and so does an OBBBA budget of any other FY. The Import report lists the ' + SP.fyText(SP.OBBBA_FY)
      // review P6-2: what the list holds, no more: FY2025 only, from First FY on, by the pull's own Budget and the report's two marks
      + ' OBBBA money outside O&amp;M that counts (while First FY is ' + SP.fyText(SP.OBBBA_FY) + ' or earlier): the CCaR pull’s rows whose Budget holds the word, and the '
      + 'BAE report’s rows whose Budget Name or Budget Flex 02 holds it; OBBBA money of any other FY is not listed. Where rows the rule leaves out are loaded, '
      + 'the Overview’s notes and the Import report say how much is left out, Settings states the rule, and an appropriation and FY whose only rows they are '
      + 'has no block. Under a later First FY they are before the First FY instead.',
      'The service and lane switches are this browser’s view, not saved in the file. They drive every figure and every list on every view, the export and the '
      + 'pictures, with two exceptions that cover every service and lane: an entered Authorized, which is entered for an appropriation and FY as a whole and saved '
      + 'in the file (marked ‡ while some switch is off), and the notes on rows not counted (money before First FY, ' + (ui_lo25() ? '' : SP.fyText(SP.OBBBA_FY) + ' O&amp;M OBBBA funding, ') + 'rows whose appropriation is not identified, '
      + 'rows that could not be read). The Import report and What changed show every row, whatever the switches.'])
    + '<h3 class="sub">Finding a requirement</h3>' + li([
      'The page opens on the <strong>Overview</strong>. <strong>Find a requirement</strong> is Requirements, first under Explore in the menu. Type part of a title, a CCaR number, a plan event, a description or a PID; every word typed must be '
      + 'there, and titles and CCaR numbers that hold them are listed first. Enter opens the first one listed. The pickers narrow the list to one PMO, appropriation or fiscal year, '
      + 'or by Projected award (past its date, the next months, no date, awarded); Order puts the list in another order on the screen only.',
      'A requirement is a CCaR record (its title and CCaR number) in one appropriation and FY. <strong>Planned</strong> is its CCaR plan; <strong>Awarded</strong> is '
      + 'what CCaR marks “Actual Execution”; <strong>Still to award</strong> is the difference.',
      '<strong>Projected award</strong> is the earliest plan event date in the CCaR pull that is not yet awarded. “Was” means that month has closed (it is the Data '
      + 'through month or earlier) and it is not awarded; “No date” means nothing left to award carries a date.',
      'Click a requirement’s name to list its plan events by month.',
      'It counts the rows every other view counts: ' + (ui_lo25() ? 'the switches and First FY apply' : 'the switches, First FY and the ' + SP.fyText(SP.OBBBA_FY) + ' O&amp;M OBBBA rule apply') + '. The BAE report does not change it.',
    ])
    + '<h3 class="sub">My PMO and the Award calendar</h3>' + li([
      '<strong>My PMO</strong> is one office’s requirements: its Planned, Awarded and Still to award, what is projected to award in the months after the Data through '
      + 'month (three, or as Coming up picks), and what is past its projected date and not awarded. The office you pick is remembered in this browser, not in the file, '
      + 'and PMO spend plan opens on it too.',
      '<strong>Award calendar</strong> lays the execution year out by month. Each requirement’s money sits in the month it is projected to award: awarded (✓), projected, or '
      + 'not awarded and past its date (!). Prior Yr is before the year’s October, the next-year column after its September. Its Total row is the plan by month.',
      '<strong>Charts</strong> draws what those three views say, under the same three pickers: awards by month (awarded, late and projected, with the next three months added up), '
      + 'a scoreboard of each office’s awarded share of its plan against the OSD goal, the late awards with the most money first, where the awards land by office and month, '
      + 'and each block’s Obligation % against its goal as a line. An office or a requirement there opens My PMO or Find a requirement.',
      'A <strong>Special CCaR</strong> (Settings) is one line at the top of the calendar, in the Settings list’s order, with every fiscal year, appropriation and title it has '
      + 'added together. To roll another CCaR number up, add it under Settings, Special CCaRs. Its number opens every part of it on Find a requirement.',
      'A requirement’s name in either opens it on Find a requirement.',
    ])
    // §110 Sustainment Pulse
    + '<h3 class="sub">Sustainment Pulse</h3>' + li([
      '<strong>Sustainment Pulse</strong> (<strong>Pulse</strong> in the menu, first under Briefing) is the page to send people to each month. It has three parts: this month’s message, the dates (SFWG, SFCB and any other you name), and the points of contact.',
      '<strong>The message.</strong> One message a month, with a headline and its text; a blank line in the text starts a new paragraph. The newest message is shown, and the months before it are listed under it: press one to read it. '
      + 'The person who keeps the plan writes it with <strong>Write a message</strong> and changes it with <strong>Edit this message</strong>. Emptying both boxes and saving removes that month’s message.',
      '<strong>The dates.</strong> Each date has a day, a kind and, if you like, a line saying what it covers. The kind is an SFWG (a teal ring), an SFCB (a magenta diamond) or <strong>Other</strong> (a blue square), which takes a name of its own, up to 40 characters: a deadline, a review, a data call. '
      + 'Add one with <strong>Add a date</strong>; change or remove one with its <strong>Edit</strong>. The same kind cannot be listed twice on one day, nor two Other dates of one name.',
      '<strong>The fiscal-year clock.</strong> The year as a dial: 1 October at the top, running clockwise to 30 September. The part of the year gone is coloured, the orange hand is today, and the middle says how much of the year has gone. '
      + 'Each date of the year sits on its day: SFWGs on the coloured band, SFCBs just inside it, Other dates just outside it, so two dates a week apart do not cover each other. Dates held are faded; the next one sits on a yellow ring. Point at a mark to see its name and day.',
      '<strong>Coming up</strong>, beside the clock, lists the last date held this fiscal year and the next eight, each with the days to it. <strong>Every date</strong> opens the whole list, every year, with a dashed line at today; press it again to close it.',
      '<strong>Points of contact.</strong> First <strong>Key leadership and roles</strong>: a box for each position, with who holds it, VACANT when no one does; <strong>Add a role</strong> adds one, and Move up and Move down set their order. '
      + 'Then a card for each office (the Budget office and each PMO to start with), in your order; <strong>Add a row</strong> adds one, and each can be renamed, moved and taken off. In a card each appropriation that has someone shows under its coloured tag: a primary contact and an alternate, each with a name, a role and an email (the role and email may be left out), or N/A. '
      + 'An office with no one named says so, with <strong>Add a contact</strong>. <strong>Columns…</strong> names the appropriations (the four to start with, up to six). The lines for <strong>All PMOs</strong> (one subject, its primary and alternate) are the last card, and a note of your own, one line, such as when the list takes effect, is under them. '
      + 'Press a card’s name (it has a pencil beside it) to change the whole office, or a line or a box to change it. All of it is typed here by hand and never read from the CCaR pull. An email opens your mail program.',
      'All three are saved in the plan file, shown (not changed) in a view-only copy, and brought across by <strong>Import from last version</strong>, which takes the months, dates, rows, lines, roles and empty cells this page does not have yet.',
      '<strong>Print</strong>, in the band at the top, prints the page as a one-page bulletin on an upright Letter sheet, with the CUI marking at its top and its foot: the portfolio’s name, the message, the clock beside Coming up, the roles and a card for each office. No button is printed. A very long message or contact list can run onto a second sheet.',
    ])
    // §90 the Monthly Outlook
    + '<h3 class="sub">The Outlook: Month and Annual</h3>' + li([
      '<strong>Outlook</strong>, under Briefing, has <strong>Month</strong> and <strong>Annual</strong> at its top. It opens on Month, the Monthly Outlook: one page for the month, headed F-35 Sustainment Portfolio: 30 days is the month after Data through, 60 the one after it, 90 the third. It is '
      + 'in your own file and in every view-only copy. <strong>Print</strong> prints it on one landscape sheet, with lines for notes, who reviewed it and the date.',
      'The <strong>PMO</strong> picker beside Print shows one office alone, and the header names it: its own money, requirements and unfunded lines, and its own '
      + 'burn-up against the appropriation’s OSD goal, as its PMO tab counts them. It starts on All PMOs each time the page is opened, and is never saved.',
      'Its tiles and its table are the Overview’s blocks: what is obligated now, each month’s planned awards, and each month’s Obligation % against the OSD goal as the '
      + 'block’s slide block plans it. <strong>Awarded this month</strong> is what CCaR shows awarded with a date in the Data through month. <strong>Rest of FY</strong>, '
      + 'the table’s last column, is what is planned after the 90 days, through 30 September, and not awarded. The page has no Late: a requirement pushed to a later month '
      + 'before month end is counted in the month it now has.',
      'Under <strong>Planned awards</strong>, each month lists its five largest requirements; the rest is the “and N more” line. On paper a long name is cut with …; it is whole on the screen. '
      + 'The line printed at the top of the sheet names Data through and what is shown, not the dates each file was imported.',
      'Under <strong>Unfunded</strong>, the top 5 of O&amp;M, Full Fund and Initial Spares are the execution year’s Unfunded lines in their Rack &amp; Stack ranking, side by side. '
      + 'A tracker line whose PMO is Sustainment is PSM’s. '
      + '<strong>Expiring money</strong>, beside the charts, is a block in its '
      + 'last year to obligate (O&amp;M in its first year, procurement in its third), which ends 30 September: its Unobligated, what is planned to award by then, and what is not. '
      + 'A block past its last year is named apart, as expired.',
    ])
    // §101 the Annual Outlook
    + '<h3 class="sub">The Annual Outlook</h3>' + li([
      '<strong>Annual</strong> reviews the year, from the pull set as the start of the year (What Changed, or the What moved card) to the pull on screen. <strong>Print</strong> prints it on '
      + 'two landscape sheets: how the year went, then why. The <strong>Appropriation</strong> picker shows all appropriations together or one alone; the <strong>PMO</strong> picker one office, '
      + 'whose scorecard is then by IPT (the Sub-PMO). It is in your own file and in every view-only copy; it has no sheet in the workbook.',
      'Page 1: the year in brief, written from the figures; results by appropriation (the plan at the start of the year and at year end, obligated against the OSD goal, and what is not '
      + 'obligated: expiring, expired or carrying); and the year month by month, each month’s plan as recorded at its last import, with a chart and the quarters. A month with no record '
      + 'reads the plan at year end and is marked *; so does every month while a service or lane is switched off, since the record keeps them all. The last month’s obligated to date also counts what was obligated with no date or dated after it, so it ends where Results does.',
      'Page 2: whether awards happened when the start of the year planned them; the scorecard; unfunded, the start of the year against year end (funded, removed, added, and the '
      + 'change on lines still listed, matched by CCaR record, else title); what goes into the next year; and what moved the plan. Every sum is checked on the page, ✓ or ✗.',
      'Setting the start of the year keeps the unfunded lists loaded then. If the list was loaded later, <strong>Keep the list loaded now</strong>, under Unfunded, keeps it in their place, after asking. '
      + 'Each import records each office’s part of Approved and obligated, so the year month by month can follow one office; months imported before this version have only the totals.',
    ])
    + '<h3 class="sub">The unfunded list</h3>' + li([
      '<strong>SRRB</strong>, under Tools, lists every plan event marked Yes in the CCaR pull’s SRRB column: one line a plan event title within an appropriation and fiscal year, with its PMO and its plan amounts by service, awarded or not. No and blank are left off. <strong>Show: Unobligated only</strong> counts only the rows not yet obligated (not Actual Execution); All lines puts every line back.',
      'On the Unfunded page, <strong>Mandatory funding not received</strong> lists every plan event on a Mandatory budget in the CCaR pull as unfunded, one line a plan event, marked Mandatory. It changes that page only: the spend plan pages and the PDFs still count Mandatory as Approved.',
      '<strong>Unfunded</strong>, under Tools, lists the UFR tracker’s lines once it has been imported (in Settings). In your own file you can type each line’s rank to put a list in your own order, which is then used in place of the tracker’s and kept when the tracker is imported again: by appropriation and fiscal year, in rank order, in $K as the tracker is kept.',
      'The pickers (PMO, appropriation, fiscal year, Funding status) and the Find box narrow the list; the tiles, the two charts and the total follow. A service switched off in the filter bar is left out of every amount.',
      'Press a requirement to see it beside its spend plan: Approved, Obligated, Remaining, and Required (Approved plus the unfunded amount). A line with no plan event in the spend plan says Unfunded only.',
      'Exec ready counts the lines whose Exec Ready? says yes; SFCB approved counts those whose SFCB Action says approved.',
    ])
    + '<h3 class="sub">SFWG mode</h3>' + li([
      '<strong>SFWG</strong>, in the menu, is for the SFWG meeting: the left menu folds away, and one appropriation and fiscal year, picked at the top, serve two tabs. <strong>Exit SFWG mode</strong> goes back to where you were.',
      '<strong>Funded requirements</strong> lists every requirement with Discretionary money in the spend plan for that appropriation and year, grouped by PMO (each PMO with its subtotal), then the total: each service, Total, Awarded (marked Actual Execution in CCaR), Still to award, its next month to award and its status (On track, Late, Awarded or No date). Mandatory money is not on this list. The services in the filter bar apply. Figures are $K.',
      'Press a requirement to see its plan events and to type an <strong>SFWG note</strong>; tick <strong>Discussed</strong> as the group goes through the list. Sort puts each PMO’s requirements largest first, by next award, or late first; Show narrows them to the late ones or the ones not yet discussed. <strong>Clear the ticks</strong> takes every Discussed tick off that appropriation and year, for the next meeting; the notes stay.',
      '<strong>Ranked 1–N</strong>, beside By PMO, puts every funded requirement in one list, every PMO together, to rank them as Rack &amp; Stack ranks the unfunded: type a rank, press ▲ ▼ or Top, drag a line, or Alt+arrow. Until the first move it is largest first; requirements never ranked follow the ranked ones, largest first. The ranking changes no figure and shows nowhere else: not in the PDFs, the workbook or a view-only copy. Back to largest first clears it.',
      'The ticks, the notes and the funded ranking are saved in this page’s file and come across with Import from last version. A view-only copy has no SFWG mode and carries none of them.',
      '<strong>Unfunded · Rack &amp; Stack</strong> is Rack &amp; Stack for the same appropriation and year: rank, add, edit and delete lines there as on the Unfunded page.',
    ])
    + '<h3 class="sub">Publishing spend plans</h3>' + li([
      '<strong>Spend plan PDFs</strong> makes a PDF for each appropriation (every PMO, each fiscal year its own section) and one for each PMO (that PMO’s data only). '
      + 'Each opens with its stoplight, lists Prime Contracts first (the Special CCaRs of Settings) and ends with the unfunded list for what it presents.',
      'Each CCaR record has a row per service: Approved is the CCaR amount in its plan events, Obligated is what CCaR marks Actual Execution, Remaining is Approved less Obligated, '
      + 'Required is Approved plus the unfunded list’s amount for that record, and Delta is Approved less Required. Figures are whole dollars.',
      '<strong>Import unfunded list…</strong>, in Settings under Set up, takes the UFR tracker workbook, one per fiscal year. Its O&amp;M, Full Fund, Initial Spares and OPN tabs are read by their column titles; '
      + 'amounts in $K are turned into dollars. A record that is only on the unfunded list still appears, with Approved $0. Loading a year again replaces that year’s list.',
      'A record’s Description is a bulleted list of its plan event titles, in date order (a prime contract’s is its Requirement Title), unless you type a description for its CCaR record on that page. Typed descriptions, the program title, each appropriation’s FM Lead and the emblem are saved in this file.',
      'Every service and lane is counted in a published plan, whatever the filter bar shows, and the fiscal years ticked are the ones published.',
    ])
    + '<h3 class="sub">Publishing a view-only copy</h3>' + li([
      'To hand the dashboard to people who should only look, open <strong>Manage data</strong> and press <strong>Publish view-only copy…</strong>. It downloads a separate file; this one is not changed.',
      'The copy has no Data checks, no Settings, no Manage data, no importing and no saving. Data through and First FY are shown as text.',
      'People can still use the filter bar on each view (services, lanes and that view’s boxes), and can export the workbook, the slide pictures and the spend plan PDFs.',
      'It is a lock on the page, not a security control: someone who edits the file by hand could undo it. Publish a new copy whenever the data changes.',
    ])
    + '<h3 class="sub">Moving to a new version of APEX</h3>' + li([
      'Open the new APEX file, open <strong>Manage data</strong> and press <strong>Import from last version…</strong>, then pick the APEX file you used before. Nothing is typed again.',
      'If the new file holds no CCaR pull yet, the old plan is taken whole: its pulls, settings, Authorized amounts, descriptions, FM Leads and unfunded lists. Import the newer pulls afterwards and they replace the old ones.',
      'If the new file already holds a pull, only what was typed into the old one is taken: the settings (Authorized amounts, goal curves, Special CCaRs, budget overrides, First FY), '
      + 'the descriptions, FM Leads, program title and emblem, and the unfunded lists. The pulls and BAE report on screen are left as they are, and Data through stays where it is.',
      // §84 review, 9 Dec 2026: the start of the year was left behind, and with it the year's baseline
      'The <strong>start of the year</strong> comes too, with its pull, for each appropriation the new file has none for. One the new file has already is kept, and the message says so.',
      'The old file is only read, never changed. Press <strong>Save</strong> afterwards to keep what was taken in the new file.',
      // §85 (Brad, 9 Dec 2026: "Go on item 180"): the other way round is refused, by the older file, and why
      'Going back is refused for one kind of plan: an APEX file older than version 2026-12-09.3 does not take a plan that holds a start of the year. It says the plan was saved by a newer version, and changes nothing. '
      + 'This is on purpose: a file from before 2026-12-09 knows nothing of the start of the year, and a view-only copy published from it would carry that pull whole, not cut to the copy’s columns. '
      + 'A plan with no start of the year is taken there as before.',
    ])
    + '<h3 class="sub">Manage data</h3>' + li([
      '<strong>Manage data</strong>, at the top right, opens the bar that holds Data through, First FY, Import, Save and Save a copy, and the line that says when each pull came in. '
      + 'It is open by itself when the file holds no data. Someone who only reads the plan never needs it.',
      'The <strong>bar at the top of each view</strong> holds what narrows it: <strong>Services ▾</strong> and <strong>Lanes ▾</strong> (a box of checkboxes each, with All and None; kept in this browser, and every view counts them), then that view’s own PMO, Appropriation and FY boxes (each view keeps its own). A box that narrows is outlined, each narrowing is a chip below the bar (✕ takes it off), and <strong>Clear all</strong> shows everything again. Esc or a click elsewhere closes a box.',
    ])
    + '<h3 class="sub">The Overview</h3>' + li([
      'The <strong>Overview</strong>, under Briefing, is the page APEX opens on. At its top is the Top-Line Snapshot: each appropriation and FY with Approved, '
      + 'Authorized, Obligated, Unobligated, Obl %, OSD Goal %, Delta and Status, the TOTAL row, the status legend and the notes.',
      'Under it, <strong>By fiscal year</strong> works out nothing of its own: each small chart is a slide block’s own Obligation % and OSD goal by month, an actual '
      + 'through the Data through month and the plan after; Approved by appropriation is the table’s Approved for the fiscal year picked, in $M, with each appropriation’s share of that year’s Approved (the ring draws the same shares) and a Total at 100%.',
      'Pick a fiscal year, or All, at the right of By fiscal year: it changes the charts and Approved by appropriation, never the table, which shows every FY. A chart’s '
      + 'name opens that appropriation. A chart with nothing in Oct to Sep says so, and names the slide block’s column its plan is in.',
      'With a BAE report loaded, the table measures the report’s Approved and each chart measures the CCaR plan, as its slide block does: '
      + 'one block can show two Obligation % on this page, and the chart card says so.',
    ])
    // §84 (review, 9 Dec 2026: Help named neither the start of the year nor its view)
    + '<h3 class="sub">The start of the year, and Plan vs Actual</h3>' + li([
      '<strong>Plan vs Actual</strong>, under Tools, is Performance to Plan: the pull on screen measured against the pull set as <strong>the start of the year</strong>, '
      + 'at any time of the year. It shows the plan for the year, the plan and actual to date and what is obligated now, by month, by PMO and IPT, and why the plan differs: '
      + 'new plan events, dropped ones, amounts changed in place and dollars moved between months, with a check that they add up to the plan now.',
      'In its months, <strong>To date</strong> is Prior Yr through Data through, and <strong>Year</strong> is every month, No date included, so the Year of Actual is everything obligated now.',
      'Set the start of the year on What changed (Data checks) or on the What moved card in Charts, one appropriation at a time: <strong>Use the pull loaded now</strong> or '
      + '<strong>Use the earlier pull</strong>. APEX never picks one. Setting another in place of one set asks first, naming both pulls; <strong>Clear start of year</strong> asks first too.',
      'It stays until you set another or clear it, whatever you import or hold, and Save keeps it in the file. What changed and What moved can compare <strong>Since the start of the year</strong> '
      + 'in place of the last (or held) pull.',
      'Export Excel has a Performance to Plan sheet while a start of the year is set, and each fiscal year on the view has Copy picture and Save picture.',
      'Its <strong>PMO</strong> box shows one office: every figure, month, IPT, step of why it differs and largest change is that office’s, and the workbook’s sheet and the pictures follow it, '
      + 'with the office in their titles. A plan event that changed office between the two pulls reads as dropped under the old office and new under the new one, and the page says so. All PMOs is the whole portfolio.',
    ])
    + '<h3 class="sub">The figures</h3>' + li([
      '<strong>Columns:</strong> Prior Yr (dated before the execution year), Oct to Sep of the execution year, the next-year column, and No date. Total is the sum of all of them.',
      '<strong>Approved</strong> is every counted row (the BAE report’s figure where one is loaded: below). <strong>Obligated</strong> is the rows CCaR marks “Actual Execution”, whatever their date. <strong>Unobligated</strong> = Approved − Obligated.',
      '<strong>Authorized</strong> is what you enter in Settings; where nothing is entered, it is the BAE report’s where one is loaded (below), else Approved, marked †. An entered Authorized is for the appropriation and FY '
      + 'as a whole, so while a switch is off it is marked ‡: it still counts every service and lane. A total carries each mark its rows carry.',
      '<strong>Data through</strong> is one month for every appropriation. An appropriation whose pull was imported before that month ended (one kept from an '
      + 'earlier import) cannot hold all of it: its Obligation % lines say “actual through the … import” and the Overview’s notes name it.',
      '<strong>Obl %</strong> = Obligated ÷ Approved. The <strong>OSD goal</strong> comes from the curve for the money’s year of availability, at the data-through month.',
      '<strong>Status</strong>: On track (green) at or above the goal; Within 10 (yellow) within 10 points of it; Behind (red) more than 10 points behind.',
      'In the monthly rows, months up to Data through are actual (executed rows dated by then); later months are the plan, shown in italic.'])
    + '<h3 class="sub">The BAE report of budgets</h3>' + li([
      'The BAE report (the budgets’ Approved and Authorized by FY) comes in through <strong>Import CCaR pull…</strong>, alone or with the pulls: it is known by '
      + 'its column headings. Its amounts are read as dollars; a new report replaces the one on screen whole, and <strong>What changed</strong> compares the two.',
      'Where it has figures for an appropriation and FY, <strong>Approved</strong> and <strong>Authorized</strong> on the Overview and the appropriation and PMO '
      + 'tables are the report’s, from its sustainment budgets: every budget whose name places it in O&amp;M, Full Fund, Initial Spares or OPN, except Full '
      + 'Fund Flyaway and ' + (ui_lo25() ? 'O&amp;M ' + SP.fyText(SP.OBBBA_FY) + ', which is left out entirely' : SP.fyText(SP.OBBBA_FY) + ' O&amp;M OBBBA funding') + '. Obl %, Unobligated and Status are measured against that Approved. The switches reach the report’s budgets as they reach the pull’s rows.',
      'A PMO’s tab is built from its plan events (the rows whose PMO column names it; the (no PMO) tab is the plan events with no PMO). Its Approved and '
      + 'Authorized are the report’s figures for the budgets its plan events are assigned to, and its Obligated counts its plan events’ executed rows. A budget '
      + 'the plan events of several PMOs use is split among them by each one’s CCaR plan on it, to the cent. Report money no plan event uses (a budget no '
      + 'counted row names, or one whose plan is not above zero) is on the Overview and on no PMO tab. The Overview’s notes say how much of each block’s '
      + 'Approved and Authorized it is, so the PMO tabs add up to the Overview less it (except an Authorized typed in Settings, which is for its block as a '
      + 'whole and never shared among PMOs); a PMO tab says how much of the Approved on its blocks it is; and the Import report lists each budget, and each '
      + 'one split. The workbook’s BAE Report sheet says, in its PMO column, which PMOs share each row’s budget. '
      + 'The detail below each PMO table still lists its rows.',
      'The CCaR plan and Obligated count every row of the pull, Flyaway budgets, budgets that name no appropriation and rows with no Budget included, which the '
      + 'report’s Approved never holds: each block with such money is named in the Overview’s notes, each budget in the Import report, and a PMO table says how '
      + 'much of its Obligated it is.',
      'The slide blocks and the totals band under each tree still measure the CCaR plan by month: their Obligation % says “CCaR plan” where the report covers the block. '
      + '<strong>What changed</strong> compares the pulls themselves, so a pull’s section there names its figures the CCaR plan, never Approved.',
      'A block the report has no figure for keeps the CCaR plan as Approved, marked §. A block whose plan is under half the report’s Approved is named in the '
      + 'Overview’s notes and the Import report. An Authorized typed in Settings wins over the report for its block; clear it to go back to the report’s.',
      'With no BAE report loaded, nothing on any view changes.'])
    + '<h3 class="sub">Unobligated Requirements</h3>' + li([
      'Until November 2026 these lists were headed Not Allocated Requirements. Every counted row not marked Actual Execution, grouped by column, status and plan event. A special CCaR (Settings) is one item, named by its title.',
      'Unprogrammed, Forecast and other statuses are tagged. Items of $0 are left out. There is no limit on the number of items.'])
    + '<h3 class="sub">Where this differs from v12, on purpose</h3>' + li([
      'Detail rows are built from the data, so nothing falls out: no fixed row list, no 80-character cut, and names differing only in capitals or spaces are one row.',
      'Every PMO row is a sum over the data. Obligated is CCaR’s status, not “dated before 1 May”.',
      'Prior Yr, the next-year column and No date are shown on every block, O&amp;M included.',
      'A Budget name no rule knows is “Service not identified”, not USAF: OPN and the Navy APN CONG lines go to USN.',
      'One set of switches drives everything, and there are new lane switches (Discretionary, Mandatory).',
      'Status is worked out every time and always has its word. The Unobligated Requirements lists have no cap, tag their statuses, and every PMO has one.',
      'There are no row limits. Goals come from Settings; O&amp;M in its second year uses the expired curve; v12’s −93.33% typo is gone.',
      'Each slide block lists every PMO with money. The CCaR row shows its number. Authorized can be entered. The CUI marking is on every screen, sheet and picture.'])
    + '<h3 class="sub">Keyboard</h3><p>Tab moves through every control; Enter or Space presses a button or opens a row; arrow keys change a list choice.</p></div>';
}

function ui_vNoData() {
  // a BAE report imported before any pull is held, and says so: its figures fill the pull's blocks, and a report never adds
  // a block of its own (§14.3), so until a pull comes in there is nothing to draw them in
  const B = ui_bae();
  return '<section class="nodata" aria-labelledby="ui-nodata-h"><h2 id="ui-nodata-h" class="title">No data yet</h2>'
    + '<p>Import the CCaR pull to see the spend plan. ' + ui_e(UI_NODATA) + '</p>'
    + (B ? '<p class="baewait">The BAE report “' + ui_e(String(B.file ?? '')) + '” is loaded. Its Approved and Authorized appear once a CCaR pull is '
      + 'imported: they fill the pull’s appropriation and FY blocks, and the report adds no block of its own.</p>' : '')
    + '<p class="acts"><button type="button" data-act="import" data-fkey="import2">Import CCaR pull…</button>'
    + '<button type="button" data-act="lastpick" data-fkey="lastpick2">Import from last version…</button>'
    + '<button type="button" data-act="help" data-fkey="help2">Help</button></p>'
    // a first import that was refused is the one time someone is on this page needing the reason in full
    + (ui.refused ? '<div class="refused" role="note"><p><strong>The last import was refused, so nothing changed.</strong> ' + ui_e(ui.refused.message) + '</p>'
      + (ui.refused.report ? ui_reportLines(ui.refused.report) : '') + '</div>' : '')
    + ui_noDataBaeReport(B)
    + '</section>';
}
// THE IMPORT REPORT OF A BAE REPORT HELD BEFORE ANY PULL. The views, the Import report among them, are drawn only once a pull
// is on screen, yet the import's message sends the reader to "the Import report" for the rows that could not be read and
// the total-row check: on this page they were listed nowhere (review I4-5, BP4-7). So the report's own lines are drawn here,
// under the same heading: the last import's report when it brought this report, else the lines kept with it
// (SP.baeKeptLines). '' with no report.
function ui_noDataBaeReport(B) {
  if (!B) return '';
  const st = ui_state(), rep = st && st.lastImport && st.lastImport.report ? st.lastImport.report : null;
  let kept = [];
  if (typeof SP.baeKeptLines === 'function') {
    try { kept = SP.baeKeptLines(B, rep); }
    catch (e) { kept = ['The BAE report could not be listed: ' + ((e && e.message) || e)]; }
  }
  const body = kept.length ? ui_lines(kept) : rep ? ui_reportLines(rep, B) : '';
  return body ? '<div class="baerep"><h3 class="sub">Import report</h3>' + body + '</div>' : '';
}

// ---------------------------------------------------------------------------------------------------------------
// DRAWING THE PAGE
// ---------------------------------------------------------------------------------------------------------------
function ui_skeleton() {
  const app = document.getElementById('app');
  // SKIP TO THE PAGE (review I64): the first Tab stop, seen only while it has the keyboard. The top bar, the filter bar and
  // fifteen menu items came before the first control of every view (WCAG 2.4.1).
  app.innerHTML = '<a class="skip" href="#uiMain" data-act="skip" data-fkey="skip">Skip to the page</a>'
    + '<header class="top" id="uiTop">'
    + '<div class="bar1">'
    + '<h1 class="brand" title="Appropriation Planning &amp; Execution">' + UI_MARK + '<span class="bn vh">APEX</span>'
    + '<span class="bs">Appropriation Planning &amp; Execution</span> <span class="ey" id="uiEy"></span></h1>'
    + '<span class="asof" id="uiAsOfText"></span>'
    + '<span class="upd" id="uiUpd"></span>'
    + '<span class="vobadge" id="uiVo" hidden title="This copy is for viewing. Nothing in it can be changed, imported or saved; the filter bar still works.">View only</span>'
    + '<span class="grow"></span>'
    + '<span class="savest" id="uiSave" role="status"></span>'
    // §71 ON A PHONE the four buttons fold behind More (the stylesheet shows it at 640 px and narrower only)
    + '<button type="button" class="morebtn" data-act="topmore" data-fkey="topmore" id="uiMore" aria-expanded="false" aria-controls="uiTop">More</button>'
    + '<button type="button" data-act="export" data-fkey="export">Export Excel</button>'
    + '<button type="button" data-act="fullscreen" data-fkey="fullscreen" id="uiFs" aria-pressed="false" hidden>Full screen</button>'
    + '<button type="button" data-act="help" data-fkey="help" id="uiHelp" aria-pressed="false">Help</button>'
    + '<button type="button" data-act="manage" data-fkey="manage" id="uiManageBtn" aria-expanded="false" aria-controls="uiManage">Manage data</button>'
    + '</div>'
    // THE MANAGE DATA BAR (§20): what the person who keeps the plan uses, out of a reader's way. Every control keeps its
    // id and its action, so nothing about importing, saving or the two dates changes but where they sit.
    + '<div class="manage" id="uiManage" hidden><div class="bar1 bar1m">'
    + '<label class="fld">Data through <input type="month" id="uiAsOf" data-fkey="asof" min="1990-01" max="2100-12"></label>'
    + '<label class="fld">First FY <input type="number" id="uiFirst" data-fkey="first" min="1990" max="2100" step="1"></label>'
    + '<span class="grow"></span>'
    + '<button type="button" data-act="import" data-fkey="import">Import CCaR pull…</button>'
    + '<button type="button" data-act="lastpick" data-fkey="lastpick" title="Bring the settings, descriptions, FM Leads and unfunded lists across from the APEX file you used before">Import from last version…</button>'
    + '<button type="button" data-act="save" data-fkey="save">Save</button>'
    + '<button type="button" data-act="savecopy" data-fkey="savecopy">Save a copy…</button>'
    + '<button type="button" data-act="viewcopy" data-fkey="viewcopy" title="A copy of this dashboard for others to look at: no importing, no saving, no settings, no Data checks. The filter bar still works.">Publish view-only copy…</button>'
    + '</div>'
    + '<div class="pulls" id="uiPulls"></div></div>'
    + '<div class="msgrow"><div class="msg" id="uiMsg" role="status" aria-live="polite"></div>'
    + '<button type="button" class="msgx" id="uiMsgX" data-act="msgx" data-fkey="msgx" hidden>Dismiss</button></div>'
    + '</header>'
    + '<div class="printhead" id="uiPrintHead" aria-hidden="true"></div>'
    + '<div class="shell" id="uiShell"><button type="button" class="navbtn" id="uiNavBtn" data-act="navtoggle" data-fkey="navtoggle" aria-controls="uiNav" aria-expanded="false" hidden></button>'
    + '<nav class="views" id="uiNav" aria-label="Views"></nav>'
    + '<div class="content"><div id="uiFilters"></div>'
    + '<main id="uiMain" tabindex="-1"></main></div></div>'
    + '<input type="file" id="uiFile" multiple accept=".xlsx,.csv,.html,.htm" hidden>'
    + '<input type="file" id="uiLastFile" data-act="lastfile" accept=".html,.htm" hidden>';
  ui.els = {
    app, top: document.getElementById('uiTop'), ey: document.getElementById('uiEy'), asOf: document.getElementById('uiAsOf'),
    first: document.getElementById('uiFirst'), save: document.getElementById('uiSave'), help: document.getElementById('uiHelp'), fs: document.getElementById('uiFs'),
    upd: document.getElementById('uiUpd'), pulls: document.getElementById('uiPulls'), msg: document.getElementById('uiMsg'), nav: document.getElementById('uiNav'), navBtn: document.getElementById('uiNavBtn'), shell: document.getElementById('uiShell'),
    filters: document.getElementById('uiFilters'), main: document.getElementById('uiMain'), file: document.getElementById('uiFile'),
    msgx: document.getElementById('uiMsgX'), printHead: document.getElementById('uiPrintHead'),
    vo: document.getElementById('uiVo'), more: document.getElementById('uiMore'), asOfText: document.getElementById('uiAsOfText'), manage: document.getElementById('uiManage'), manageBtn: document.getElementById('uiManageBtn'),
  };
}

// ---------------------------------------------------------------------------------------------------------------
// WHAT THE STICKY TOP COVERS. The CUI line, the top bar, the pulls line, the message line and the view buttons stay at
// the top of the window, about 135 px at 1366 x 768 and more with a long message. A control the keyboard moves to was
// scrolled only to the window's edge, under them (or under the bottom CUI line), so the keyboard's place could not be
// seen (review S5, WCAG 2.2 2.4.11): the page's scroll padding is set to what they cover, measured, because the top
// grows and shrinks with the message line and the window's width. And a tree opened to CCaR runs 16,000 px with its
// column headings at the top only, so a figure's month could not be read once scrolled (review S6): a tree that fits
// its box keeps its headings under the sticky top; one wider than the window scrolls inside a box of its own, under
// headings that stay at that box's top.
// SFWG's funded list and Rack & Stack (§68, §70) give every column but the requirement's name a fixed width, and a table
// laid out that way gives the name only what is left: between 1024 and 1280 px that was nothing, so a ranked line showed
// its rank, PMO and figures but not which requirement it was, and the page scrolled sideways (review B2). The name keeps
// UI_RS_NAME_MIN; a table that cannot fit its box with it scrolls inside that box, as a wide tree does, never the page.
// ---------------------------------------------------------------------------------------------------------------
const UI_RS_NAME_MIN = 180;
function ui_layout() {
  const E = ui.els;
  if (!E || !E.top || !E.main) return;
  try {
    const cui = document.querySelector('.cui-top');
    // on a phone (§38) the top bar scrolls away with the page and only the CUI line and the Menu button stay: what is
    // pinned is what is measured, or every heading that sticks under the top would hang a bar's height down the screen
    const pinned = ui_topPinned();
    const topH = Math.ceil((cui ? cui.offsetHeight : 0) + (pinned ? E.top.offsetHeight : (E.navBtn && !E.navBtn.hidden ? E.navBtn.offsetHeight : 0)));
    let headH = 0;
    // §108: a page's trees are one width ("I can't have them varying"): each as wide as the widest, the room it gains
    // given to its first column, so the figures stand in the same places from tree to tree. The widest is taken as the
    // browser laid it out, never a first column at its full length: a tree that fits its box stays in it (UX-1). All
    // cleared, then all read, then all written, so the page is laid out once. A phone keeps its own narrow first column
    // (§38) and nothing is set.
    const trees = [...E.main.querySelectorAll('.tw.treew table.tree')];
    const labs = trees.map(t => t.querySelector('thead th.lab'));
    trees.forEach((t, i) => { t.style.minWidth = ''; if (labs[i]) labs[i].style.minWidth = ''; });
    if (trees.length > 1 && !(window.matchMedia && window.matchMedia('(max-width:640px)').matches)) {
      const W = el => el ? el.getBoundingClientRect().width : 0;   // to the fraction of a pixel, so none ends a pixel short
      const tw0 = trees.map(W), lw0 = labs.map(W);
      const wide = Math.max(0, ...tw0);
      if (wide) trees.forEach((t, i) => { if (labs[i]) labs[i].style.minWidth = (wide - tw0[i] + lw0[i]) + 'px'; t.style.minWidth = wide + 'px'; });
    }
    // §108 a record title cut with "…" (Brad, 19 Dec 2026: "On the dashboard, the line is too long. Reduce by 25%"; then,
    // for a longer title, "End in …") says the whole of itself on hover; one that fits says nothing more. Read all, then write.
    const rts = [...E.main.querySelectorAll('.tw.treew span.rtitle')], cut = rts.map(s => s.scrollWidth > s.clientWidth + 1);
    rts.forEach((s, i) => { if (cut[i]) s.title = s.textContent; else s.removeAttribute('title'); });
    // the long lists (review I35): a list that fits its box, with the top pinned (never on a phone, §38), is marked .fit and
    // its headings stick under the top, as the Calendar's do; one wider than its box keeps its sideways box, as before.
    // §112 (item 196): every tree and every list is MEASURED FIRST, then every class written: a class written between two
    // measures made the browser lay the page out again for the next (160-250 ms on Publish and SFWG mode with a long pull).
    // Each box is its own width, so what one is marked does not move another's measure.
    const fits = [];
    for (const tw of E.main.querySelectorAll('.tw.treew')) {
      const t = tw.querySelector('table');
      if (t) fits.push({ tw, t, fit: t.offsetWidth <= tw.clientWidth + 1, tree: true });
    }
    for (const tw of E.main.querySelectorAll('.fsheet.tw')) {
      const t = tw.querySelector('table');
      if (t) fits.push({ tw, t, fit: pinned && t.offsetWidth <= tw.clientWidth + 1, tree: false });
    }
    for (const f of fits) if (f.fit && !headH) { const h = f.t.querySelector('thead'); headH = h ? Math.ceil(h.offsetHeight) : 0; }
    for (const f of fits) { f.tw.classList.toggle('fit', f.fit); if (f.tree) f.tw.classList.toggle('box', !f.fit); }
    // the name's room (review B2): every other column is fixed, so what they take is the table's width less the name's.
    // On a phone (the top not pinned) the box already scrolls sideways and the page holds the head; on a wider window a
    // table too wide for its box scrolls inside it (.box), its head pinned at the box's top, its strip and the columns
    // that name each line (.fz) kept in view: their left edges, their width and the head's height are measured here.
    for (const tw of E.main.querySelectorAll('.rstw')) {
      const t = tw.querySelector('table.rst'), hd = t && t.querySelector('thead tr.hd'), nm = hd && hd.querySelector('th.lab');
      if (!t || !nm || !t.offsetWidth) continue;   // not laid out (a page with no layout): nothing to measure
      t.style.minWidth = (t.offsetWidth - nm.offsetWidth + UI_RS_NAME_MIN) + 'px';
      const box = pinned && t.offsetWidth > tw.clientWidth + 1;
      tw.classList.toggle('box', box);
      tw.style.setProperty('--rsBoxW', tw.clientWidth + 'px');
      // the strip of tiles over the table: a tile too narrow for its label or its figure would cut it, so the strip takes
      // fewer tiles a row until none is cut (on a phone its stylesheet puts two a row and lets the labels wrap)
      const st = pinned && t.querySelector('.rsstrip');
      if (st) {
        const n = st.children.length, cut = () => [...st.querySelectorAll('.rsl, .rsv')].some(el => el.scrollWidth > el.clientWidth + 1);
        st.style.gridTemplateColumns = '';
        for (let k = n - 1; k >= 2 && cut(); k--) st.style.gridTemplateColumns = 'repeat(' + k + ',minmax(0,1fr))';
      }
      if (box) {
        let x = 0;
        hd.querySelectorAll('th.fz').forEach((th, i) => { if (i) t.style.setProperty('--rsL' + i, x + 'px'); x += th.offsetWidth; });
        const h = t.querySelector('thead');
        tw.style.setProperty('--rsFzW', x + 'px');
        tw.style.setProperty('--rsHeadH', (h ? Math.ceil(h.offsetHeight) : 0) + 'px');
      }
    }
    const root = document.documentElement.style;
    root.setProperty('--topH', topH + 'px');
    root.setProperty('--theadH', headH + 'px');
    ui_fddPlace();
    // THE TOP GREW OVER THE KEYBOARD'S PLACE. Scroll padding only steers scrolls still to come: a picker reached with the
    // keyboard sits just under the top, and the message its own change writes makes the top a line taller, over the very
    // picker being changed, with nothing to scroll it back (review SCR2-1). The control the top has just covered is
    // brought back into view, now and again after the frame (the browser's scroll anchoring may move it after this runs).
    const prev = ui.topH;
    ui.topH = topH;
    if (prev && topH > prev) {
      ui_unhide(prev);
      const later = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : f => setTimeout(f, 16);
      later(() => ui_unhide(prev));
    }
  } catch (e) { /* a page that cannot be measured keeps the stylesheet's defaults */ }
}
// §78 THE BAR'S OPEN LIST, placed from its button (review B5). On a phone the list is fixed to the screen's width: it was
// left where the bar sits with the page at its top, so on a scrolled page it opened away from its button, and with no
// height limit its last services ran under the bottom CUI line, where a tap reached the line, not the box. It is now
// placed under its button wherever the page is scrolled (over it, when there is more room there), never under either CUI
// line, and what does not fit scrolls inside the list. On a computer the list hangs under its button, kept off the bottom
// CUI line the same way. Run after every draw (ui_layout) and as the page scrolls; a list drawn again (a switch ticked)
// keeps how far it had been scrolled (ui.fddScroll, noted by ui_drawFilters).
function ui_fddPlace() {
  const E = ui.els, m = ui.fdd && E && E.filters ? E.filters.querySelector('#uiFdd-' + ui.fdd) : null;
  const b = m && !m.hidden ? E.filters.querySelector('[data-fkey="fdd:' + ui.fdd + '"]') : null;
  if (!b) return;
  const h = sel => { const x = document.querySelector(sel); return x ? x.getBoundingClientRect().height : 0; };
  const vh = window.innerHeight || document.documentElement.clientHeight, r = b.getBoundingClientRect(), gap = 4, room = 6;
  const lo = h('.cui-top') + room, hi = vh - h('.cui-bottom') - room, need = m.scrollHeight + 2;   // 2: its border
  if (getComputedStyle(m).position === 'fixed') {
    const below = hi - (r.bottom + gap), above = r.top - gap - lo, up = need > below && above > below;
    const space = Math.max(0, up ? above : below);
    m.style.maxHeight = space + 'px';
    m.style.top = Math.max(lo, up ? r.top - gap - Math.min(need, space) : r.bottom + gap) + 'px';
  } else m.style.maxHeight = Math.max(160, hi - (r.bottom + gap)) + 'px';
  if (!m.__placed) { m.__placed = true; m.scrollTop = ui.fddScroll || 0; }
}
// the focused control, if the top (now ui.topH tall, before `prev`) covers part of it that was below the top: scrolled
// into view, which the page's scroll padding puts just under the top. A control scrolled away before the top grew is left
// where the person scrolled it, and one in the top itself is never covered by it.
function ui_unhide(prev) {
  try {
    const E = ui.els, a = document.activeElement;
    if (!E || !a || a === document.body || a === document.documentElement || a === E.main || E.top.contains(a)) return;
    if (a.closest && a.closest('.cui')) return;
    const r = a.getBoundingClientRect();
    if (!r.width && !r.height) return;
    if (r.bottom > prev && r.top < ui.topH && r.top < (window.innerHeight || 0)) a.scrollIntoView({ block: 'nearest' });
  } catch (e) { /* nothing to scroll */ }
}
// a new view starts at its top: the old view's scroll offset, cut to the new page's height, opened it mid-page or at its
// bottom with its title and filters thousands of pixels above the window (review S4)
function ui_topPinned() {
  try { const E = ui.els; return !E || !E.top || getComputedStyle(E.top).position === 'sticky'; } catch (e) { return true; }
}
// to the start of the view. On a phone that is the Menu button under the CUI line, not the top bar above it: a reader who
// has scrolled the top bar away is not sent back through it on every change of view (§38).
function ui_toTop() {
  try {
    const E = ui.els;
    if (!ui_topPinned() && E.shell) {
      // only a reader already past the top bar is held there. The place is found again after the frame: the page's own
      // message can change the top bar's height once this has run
      const cui = document.querySelector('.cui-top'), ch = cui ? cui.offsetHeight : 0;
      const go = () => { try { window.scrollTo(0, Math.max(0, Math.round(E.shell.getBoundingClientRect().top + window.scrollY - ch))); } catch (e) {} };
      if (ui.pastTop) { go(); (typeof requestAnimationFrame === 'function' ? requestAnimationFrame : f => setTimeout(f, 16))(go); }
      else window.scrollTo(0, 0);
      return;
    }
    window.scrollTo(0, 0);
  } catch (e) { /* nothing to scroll */ }
}

// 'saved' | 'unsaved' | 'downloaded' | 'unknown': a Save that could only download leaves this page's own file without the
// work (S8). 'unknown' when the store can say neither (its saveStatus and isDirty missing, or throwing): the page then says
// it cannot tell, and never "Saved" (review B, code quality: a throw from both was read as saved, and the state was hidden)
function ui_saveText() {
  if (ui_fn('saveStatus')) { try { const v = SP.saveStatus(); if (v === 'saved' || v === 'unsaved' || v === 'downloaded') return v; } catch (e) {} }
  if (ui_fn('isDirty')) { try { return SP.isDirty() ? 'unsaved' : 'saved'; } catch (e) {} }
  return 'unknown';
}
function ui_drawTop(M) {
  const E = ui.els, has = ui_hasData(), S = ui_settings();
  const ey = M ? M.E : SP.execYear(S.asOf);
  E.ey.textContent = has && ey ? SP.fyText(ey) : '';
  // a box being typed in keeps what is being typed; the redraw writes it only when the person is elsewhere
  if (document.activeElement !== E.asOf) E.asOf.value = has && S.asOf ? S.asOf : '';
  if (document.activeElement !== E.first) E.first.value = has ? String(Number.isInteger(S.firstFY) ? S.firstFY : (M ? M.firstFY : 2025)) : '';
  E.asOf.disabled = !has; E.first.disabled = !has;
  const st = ui_saveText();
  E.save.textContent = st === 'saved' ? 'Saved' : st === 'downloaded' ? 'Downloaded, not in the file yet' : st === 'unknown' ? 'Cannot tell if saved' : 'Unsaved changes';
  E.save.className = 'savest ' + (st === 'saved' ? 'clean' : 'dirty');
  // a reader sees the month the figures run to and nothing to set; "Saved" is said only beside the Save button, and
  // work not yet saved is said wherever the person is
  // in a view-only copy (§35) the two dates are said, never set: there is no Manage data bar to set them in
  const vo = ui_vo();
  // a view-only copy says when it was published (its savedAt is stamped as it is made, §35), and its browser tab says so too,
  // so two copies in two tabs can be told apart (review I10). The keeper's page keeps the shell's title.
  const pubDay = vo ? ui_dayWords(ui_day((ui_state() || {}).savedAt)) : '';
  E.asOfText.textContent = has && S.asOf ? 'Data through ' + SP.asOfLabel(S.asOf)   /* §48: no First FY in a reader's copy */
    + (pubDay ? ' · Published ' + pubDay : '') : '';
  ui.pubDay = pubDay;
  if (E.vo) E.vo.hidden = !vo;
  if (vo) ui.manage = false;
  E.manageBtn.hidden = vo;
  E.manage.hidden = !ui.manage;
  E.manageBtn.setAttribute('aria-expanded', ui.manage ? 'true' : 'false');
  E.save.hidden = vo || (st === 'saved' && !ui.manage);
  E.help.setAttribute('aria-pressed', ui.view === 'help' ? 'true' : 'false');
  if (E.more && E.top) { E.more.setAttribute('aria-expanded', ui.topMore ? 'true' : 'false'); E.more.textContent = ui.topMore ? 'Less' : 'More'; E.top.classList.toggle('moreopen', !!ui.topMore); }   // §71
  ui_fsSync();
  const P = ui_pulls();
  // "imported", never "pulled": the date is when the pull came into this page, which is not when CCaR made it (a pull
  // taken on Friday and imported on Monday read "pulled Monday", review BP-3)
  // and to the minute where two pulls came in on one day, so the older ones can be told from the newer (review SCR2-11)
  const shown = SP.APS.filter(a => P[a.id]);
  // the BAE report's import is told apart from the pulls' the same way (§14.7: it can come in alone, on the same day)
  const B = ui_bae();
  const when = ui_whens(shown.map(a => P[a.id].importedAt).concat(B ? [B.importedAt] : []));
  const bits = shown.map(a => ui_e(a.label) + ' imported <span class="d" title="' + ui_e(ui_when(P[a.id].importedAt) || 'date unknown') + '">'
    + ui_e(when(P[a.id].importedAt) || 'date unknown') + '</span>');
  E.pulls.innerHTML = (bits.length ? 'Pulls: ' + bits.join(' · ') : 'No CCaR pull imported yet.') + (B ? ui_baeTop(B, when) : '');
  // §30 when the data was uploaded, and how long ago, beside the Data through month where every reader looks first
  const up = SP.uploadAge(shown.map(a => ui_day(P[a.id].importedAt)), ui_today());
  E.upd.hidden = !up;
  // §87 THE MARK IN ITS TWO PARTS (item 181): the newest import, and, only where the pulls came in on different days, the
  // note about the oldest. Read as text they are the one sentence they always were. The stylesheet puts the note on the
  // mark's second line, at every width since §109 (item 183: on one line on a wide screen it pushed the top bar's last
  // buttons onto a second row), and on a phone since item 181: as one line the mark was 387 to
  // 419 px wide and nothing let it wrap, so its end was cut off at the edge of a 390 px screen and every page could be
  // dragged sideways, on every day but the day of an import ("today" is four letters shorter than "yesterday").
  E.upd.className = 'upd' + (up ? ' upd-' + up.level : '') + (up && up.more ? ' upd2' : '');
  E.upd.innerHTML = up ? '<span class="updt">' + ui_e(up.text) + '</span>' + (up.more ? ' <span class="updm">(' + ui_e(up.more) + ')</span>' : '') : '';
  // each pull's file named beside its import (review I39): an older file imported by mistake reads "today" by its import day
  // alone. A reader cannot import, so a view-only copy says whom to ask (review I10).
  const fnames = p => { const n = (Array.isArray(p.files) ? p.files : []).map(f => f && typeof f.name === 'string' ? f.name : '').filter(Boolean); return n.length ? ' (' + n.join(', ') + ')' : ''; };
  E.upd.title = up ? shown.map(a => a.label + ' imported ' + (ui_when(P[a.id].importedAt) || 'date unknown') + fnames(P[a.id])).join('; ')
    + (up.level === 'fresh' ? '' : '. ' + (up.level === 'old' ? 'More than 30 days old' : 'More than a week old')
      + (vo ? ': ask whoever keeps this plan for a newer copy.' : ': import a newer CCaR pull for current figures.')) : '';
  // on paper only (the top bar is not printed): what the printed figures are, and what they leave out
  if (E.printHead) {
    // §91 the Monthly Outlook's sheet names Data through and no import dates (Brad, 11 Dec 2026: "Remove the import dates at
    // the top but keep the Data Through")
    const olSheet = ui.view === 'outlook' && ui_olCan();
    ui.printBase = has ? 'APEX' + (ey ? ' ' + SP.fyText(ey) : '') + ' · Data through ' + (S.asOf ? SP.asOfLabel(S.asOf) : 'not set')
      + (olSheet ? '' : ' · ' + E.pulls.textContent) + (M ? ' · ' + M.shown.text : '') : '';
    E.printHead.textContent = ui.printBase;
  }
}
// ON PAPER, WHAT THE VIEW'S OWN PICKERS AND FIND BOX NARROWED IT TO (review I34). The printed line said the month and the
// switches, but a Requirements list found with "Engine", or My PMO on one office, printed with nothing saying so. Read off
// the pickers as drawn, so it says exactly what the screen says; a picker left on All says nothing.
const UI_PRINT_PICKS = ['findf', 'pmof', 'calf', 'chf', 'ufrf', 'srrbf', 'pmo', 'ipt', 'naf'];
function ui_printPicks() {
  const E = ui.els;
  if (!E || !E.printHead) return;
  const base = ui.printBase || '', bits = [];
  try {
    if (base && E.main) {
      for (const sel of E.main.querySelectorAll(UI_PRINT_PICKS.map(a => 'select[data-act="' + a + '"]').join(','))) {
        const o = sel.options[sel.selectedIndex], v = o ? o.textContent.trim() : '';
        if (!v || v === 'All' || (sel.getAttribute('data-f') === 'ord' && sel.selectedIndex === 0) || (sel.getAttribute('data-act') === 'ipt' && sel.value === '')) continue;   // All, or the standard order, picks nothing
        const lab = sel.closest('label'), w = lab ? [...lab.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim() : '';
        bits.push((w ? w + ' ' : '') + v);
      }
      for (const q of E.main.querySelectorAll('input[type=search]')) if (q.value.trim()) bits.push('Find “' + q.value.trim() + '”');
      const ov = E.main.querySelector('[data-act=ovfy][aria-pressed=true]');
      if (ov && ov.textContent.trim() !== 'All') bits.push('Fiscal year ' + ov.textContent.trim());
    }
  } catch (e) { /* the line keeps what it had */ }
  E.printHead.textContent = base + (bits.length ? ' · Picked on this page: ' + bits.join(' · ') : '');
}
// the BAE report in the top bar (§14.7): its file, its date from the file name (the date its figures are of, which is what
// line 2 says), and the day it came into this page, as each pull's is said
function ui_baeTop(B, when) {
  const st = typeof B.stamp === 'string' && B.stamp ? B.stamp : '';
  const at = typeof B.importedAt === 'string' ? B.importedAt : '';
  return ' · <span class="baetop">BAE report “' + ui_e(String(B.file ?? '')) + '” ' + (st ? 'of <span class="d">' + ui_e(st) + '</span>, ' : '')
    + 'imported <span class="d" title="' + ui_e(ui_when(at) || 'date unknown') + '">' + ui_e(when(at) || 'date unknown') + '</span>'
    + (st ? '' : ' (no date in its file name)') + '</span>';
}
function ui_drawNav(has) {
  const E = ui.els;
  // ON A PHONE (§38) the menu is folded behind one button that names the view on screen: open, the menu took half the
  // screen before any figure. The button is in the page at every width and shown by the stylesheet at 640 px and narrower.
  if (E.navBtn) {
    E.navBtn.hidden = !has;
    const cur = UI_VIEWS.find(x => x[0] === ui.view);
    E.navBtn.setAttribute('aria-expanded', ui.navOpen ? 'true' : 'false');
    E.navBtn.innerHTML = '<span class="nbm" aria-hidden="true">\u2630</span><span class="nbl">Menu</span><span class="nbv">' + ui_e(cur ? cur[1] : '') + '</span>'
      + '<span class="nbc" aria-hidden="true">' + (ui.navOpen ? '\u25B4' : '\u25BE') + '</span>';
  }
  if (E.shell) E.shell.classList.toggle('navopen', !!ui.navOpen);
  if (!has) { E.nav.innerHTML = ''; E.nav.hidden = true; return; }
  E.nav.hidden = false;
  E.nav.innerHTML = ui_nav().map(g => '<div class="navg" role="group"' + (g.h ? ' aria-label="' + ui_e(g.h) + '"' : '') + '>'
    + (g.h ? '<div class="navh" aria-hidden="true">' + ui_e(g.h) + '</div>' : '')
    + g.items.map(([id, label]) => '<button type="button" data-act="view" data-v="' + id + '" data-fkey="view:' + id + '" aria-pressed="'
      + (ui.view === id ? 'true' : 'false') + '">' + ui_e(label) + '</button>').join('') + '</div>').join('');
}
// §78 ONE FILTER BAR (Brad, 4 Dec 2026: "How could we cleanup the drop-down boxes and filtering to include the US service
// check boxes"; from the mock-up, his answers: each screen keeps its own picks, none is remembered in the published copy,
// My PMO keeps choosing one PMO). The bar sits at the top of every view: Services ▾ and Lanes ▾ (the switches, a
// drop-down of checkboxes each, this browser's as before, §11), then the screen's own PMO / Appropriation / FY / IPT boxes
// (moved in from the screen by ui_placePicks after it is drawn, so each screen keeps its own picks and its own handlers),
// then a chip for everything that narrows the screen (ui_narrowings: the switches, these boxes, and the view's own controls
// marked data-narrow), each with ✕, and Clear all. A box that narrows is outlined. The checkboxes keep their data-act and
// data-fkey, so the keyboard and every handler find them as before.
const UI_PICK_SEL = ['findf:pmo', 'findf:ap', 'findf:fy', 'pmof:pmo', 'pmof:fy', 'calf:pmo', 'calf:ap', 'calf:fy', 'chf:pmo', 'chf:ipt', 'chf:ap', 'chf:fy',
  'ufrf:pmo', 'ufrf:fy', 'srrbf:pmo', 'srrbf:ap', 'srrbf:fy', 'naf:ap', 'naf:fy', 'naf:pmo', 'pmo:', 'ipt:'].map(k => { const [a, f] = k.split(':');
  return 'select[data-act="' + a + '"]' + (f ? '[data-f="' + f + '"]' : ''); }).join(',');
function ui_drawFilters(M) {
  const E = ui.els;
  // the screen's boxes stay in the bar while the bar alone is redrawn (a drop-down opened or closed)
  const keep = E.filters.querySelector('#uiPicks') ? [...E.filters.querySelector('#uiPicks').childNodes] : [];
  // an open list drawn again (a switch ticked) keeps how far it was scrolled; one opened anew starts at its top (ui_fddPlace)
  const was = ui.fdd ? E.filters.querySelector('#uiFdd-' + ui.fdd) : null;
  ui.fddScroll = was && !was.hidden ? was.scrollTop : 0;
  if (!M) { E.filters.innerHTML = ''; return; }
  const v = ui_view();
  const on = (o, k) => !(o && Object.prototype.hasOwnProperty.call(o, k) && !o[k]);
  const pres = ui_presentSvcs(M), svcs = UI_SVC.map((s, i) => [s, i]).filter(([s, i]) => i < 6 || pres.includes(s));
  const box = (s, i) => '<label class="chk"><input type="checkbox" data-act="svc" data-i="' + i + '" data-fkey="svc:' + i + '"' + (on(v.svc, s) ? ' checked' : '') + '> ' + ui_e(s) + '</label>';
  const grp = (h, list) => list.length ? '<span class="fgrp" aria-hidden="true">' + h + '</span>' + list.map(([s, i]) => box(s, i)).join('') : '';
  const svcOn = svcs.filter(([s]) => on(v.svc, s)), lanesOn = UI_LANES.filter(([l]) => on(v.lane, l));
  const svcWord = svcOn.length === svcs.length ? 'All ' + svcs.length : svcOn.length ? svcOn.length + ' of ' + svcs.length : 'None';
  const laneWord = lanesOn.length === UI_LANES.length ? 'Both' : lanesOn.length ? lanesOn[0][1] : 'None';
  const open = ui.fdd;
  const dd = (w, key, val, narrow, menu, label) => '<div class="fdd"><button type="button" class="fddb' + (narrow ? ' on' : '') + '" data-act="fdd" data-w="' + w + '" data-fkey="fdd:' + w
    + '" aria-expanded="' + (open === w ? 'true' : 'false') + '" aria-controls="uiFdd-' + w + '"><span class="fk">' + key + '</span> <b>' + ui_e(val) + '</b></button>'
    + '<div class="fmenu" id="uiFdd-' + w + '" role="group" aria-label="' + label + '"' + (open === w ? '' : ' hidden') + '>' + menu + '</div></div>';
  const svcMenu = '<div class="fmhd"><span>Services counted</span><span><button type="button" class="lnk" data-act="fsvcall" data-v="1" data-fkey="fsvcall:1">All</button> · '
    + '<button type="button" class="lnk" data-act="fsvcall" data-v="0" data-fkey="fsvcall:0">None</button></span></div>'
    + grp('Air Force', svcs.filter(([, i]) => i < 3)) + grp('Marine Corps and Navy', svcs.filter(([, i]) => i >= 3 && i < 6)) + grp('Other', svcs.filter(([, i]) => i >= 6));
  const laneMenu = '<div class="fmhd"><span>Lanes counted</span></div>' + UI_LANES.map(([l, w]) => '<label class="chk"><input type="checkbox" data-act="lane" data-l="' + l + '" data-fkey="lane:' + l + '"'
    + (on(v.lane, l) ? ' checked' : '') + '> ' + w + '</label>').join('');
  E.filters.innerHTML = '<div class="filtbar" role="group" aria-label="What is shown"><span class="fshow" aria-hidden="true">Show</span>'
    + dd('svc', 'Services', svcWord, svcOn.length !== svcs.length, svcMenu, 'Switches: which services are counted')
    + dd('lane', 'Lanes', laneWord, lanesOn.length !== UI_LANES.length, laneMenu, 'Switches: which lanes are counted')
    + '<span class="fpicks" id="uiPicks"></span><span class="grow"></span>'
    + '<button type="button" class="fclear" data-act="fclear" data-fkey="fclear" hidden>Clear all</button></div>'
    + '<div class="fchips" id="uiChips" hidden></div>';
  const slot = E.filters.querySelector('#uiPicks');
  for (const n of keep) slot.appendChild(n);
  ui_fchips();
}
// the screen's own boxes into the bar, once the screen is drawn; a row they leave empty goes with them
function ui_placePicks() {
  const E = ui.els, slot = E.filters && E.filters.querySelector('#uiPicks');
  if (!slot) return;
  slot.textContent = '';
  for (const sel of [...E.main.querySelectorAll(UI_PICK_SEL)]) {
    if (E.filters.contains(sel)) continue;
    const lab = sel.closest('label') || sel, from = lab.parentNode;
    slot.appendChild(lab);
    if (from && from !== E.main && !from.querySelector('input,select,button,a') && !from.textContent.trim()) from.remove();
  }
  ui_fchips();
}
// a box narrows when it shows less than its "All" (a box with no All, My PMO's PMO, always shows one, and is not a narrowing)
function ui_pickNarrows(sel) {
  const first = sel.options[0];
  return !!first && /^All\b/.test(first.textContent.trim()) && sel.selectedIndex > 0;
}
// WHAT NARROWS THIS SCREEN, as one list in the order its chips show it: each service left out and each lane not counted (the
// switches), each box in the bar that narrows (ui_pickNarrows), then each of the view's own controls marked data-narrow: a
// box whose first choice is All with another chosen, a row of buttons whose first (All) is not the one pressed, a Find box
// with words in it, a "show only" tick that is ticked. The chips, Clear all and its message all read this one list, so none
// of them can leave out what another names (review B3: Projected award, Unfunded's status, appropriation and Show, SRRB's
// Show and every Find box narrowed the screen with no chip, and Clear all left them as they were while saying every box was
// back at All). Each entry: k, the data-fkey of the control that puts it back (a row of buttons: its first, All); text, the
// chip; name and to, the message's words ("PMO" back at "All"); sw, 'svc' or 'lane' for a switch; find, a Find box; tick,
// a tick box's own words; el, the control to outline.
function ui_narrowings() {
  const E = ui.els, M = E && E.filters && ui_hasData() ? ui_model() : null, out = [];
  if (!M) return out;
  const v = ui_view(), off = (o, k) => !!(o && Object.prototype.hasOwnProperty.call(o, k) && !o[k]);
  const words = lab => (lab ? [...lab.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim() : '');
  const pres = ui_presentSvcs(M);
  UI_SVC.forEach((s, i) => { if ((i < 6 || pres.includes(s)) && off(v.svc, s)) out.push({ k: 'svc:' + i, sw: 'svc', name: s, text: s + ' left out' }); });
  UI_LANES.forEach(([l, w]) => { if (off(v.lane, l)) out.push({ k: 'lane:' + l, sw: 'lane', name: w, text: w + ' not counted' }); });
  for (const el of E.main.querySelectorAll('#uiPicks select, select[data-narrow], input[data-narrow], [data-narrow][role=group]')) {
    if (el.tagName === 'SELECT') {
      if (!ui_pickNarrows(el)) continue;
      const lab = el.closest('label'), name = words(lab);
      out.push({ k: el.getAttribute('data-fkey'), el: lab && !el.hasAttribute('data-narrow') ? lab : el, name, to: el.options[0].textContent.trim(),
        text: (name ? name + ': ' : '') + el.options[el.selectedIndex].textContent.trim() });
    } else if (el.type === 'checkbox') {
      if (el.checked) out.push({ k: el.getAttribute('data-fkey'), el, tick: words(el.closest('label')), text: el.getAttribute('data-narrow') });
    } else if (el.tagName === 'INPUT') {
      const q = el.value.trim(), name = el.getAttribute('data-narrow');
      if (q) out.push({ k: el.getAttribute('data-fkey'), el, find: true, name, text: name + ': “' + (q.length > 40 ? q.slice(0, 39) + '…' : q) + '”' });
    } else {
      const bs = [...el.querySelectorAll('button[data-fkey]')], on = bs.find(b => b.getAttribute('aria-pressed') === 'true'), name = el.getAttribute('aria-label') || '';
      if (bs.length && on && on !== bs[0]) out.push({ k: bs[0].getAttribute('data-fkey'), name, to: bs[0].textContent.trim(), text: (name ? name + ': ' : '') + on.textContent.trim() });
    }
  }
  return out;
}
function ui_fchips() {
  const E = ui.els, box = E.filters && E.filters.querySelector('#uiChips');
  if (!box || !(ui_hasData() && ui_model())) return;
  const N = ui_narrowings();
  const chip = n => '<span class="fchip">' + ui_e(n.text) + '<button type="button" data-act="fchip" data-k="' + ui_e(n.k) + '" data-fkey="fchip:' + ui_e(n.k) + '" aria-label="' + ui_e('Take off: ' + n.text) + '">✕</button></span>';
  // a box that narrows is outlined: in the bar its label (as before), in the view the box itself (.fon)
  for (const lab of E.filters.querySelectorAll('#uiPicks label')) lab.classList.remove('on');
  for (const x of E.main.querySelectorAll('.fon')) x.classList.remove('fon');
  for (const n of N) if (n.el) n.el.classList.add(n.el.tagName === 'LABEL' ? 'on' : 'fon');
  box.innerHTML = N.length ? '<span class="fct">Showing:</span>' + N.map(chip).join('') : '';
  box.hidden = !N.length;
  const clr = E.filters.querySelector('.fclear');
  if (clr) clr.hidden = !N.length;
  // §81 the empty Requirements list offers what puts it back: the search, while the Find box has words; Clear all, while
  // anything else narrows (both, when both do)
  const none = E.main.querySelector('#uiFindNone');
  if (none) {
    const isQ = n => n.find && n.k === 'findq';
    const cs = none.querySelector('[data-act=findclear]'), ca = none.querySelector('[data-act=fclear]');
    if (cs) cs.hidden = !N.some(isQ);
    if (ca) ca.hidden = !N.some(n => !isQ(n));
  }
}
// A CHIP'S ✕, OR CLEAR ALL: each control goes back through its own handler, as if it were changed by hand: a box to its first
// choice (All), a switch or a lane on, a row of buttons to its first (All), a Find box emptied, a "show only" tick off. Each is
// found at its turn by its data-fkey, so a handler that draws the page (one not held, ui_held) cannot leave the next one
// behind in a page no longer on screen.
function ui_fUndo(keys) {
  for (const k of keys) {
    const el = [...ui.els.app.querySelectorAll('[data-fkey]')].find(x => x.getAttribute('data-fkey') === k);
    if (!el) continue;
    if (el.tagName === 'BUTTON') { el.click(); continue; }
    if (el.tagName === 'SELECT') el.selectedIndex = 0;
    else if (el.type === 'checkbox') el.checked = !el.hasAttribute('data-narrow');   // a switch is put back on; a "show only" tick, off
    else { el.value = ''; el.dispatchEvent(new Event('input', { bubbles: true })); continue; }
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
}
// SEVERAL CONTROLS PUT BACK AT ONCE (Clear all, a chip's ✕). Each handler draws the page as it would for a change by hand;
// held, a draw only notes that one is owed (ui.held), and the caller draws the page once when the last handler has run.
// Clear all used to draw it once for the switches and again for every box (k+1 times), and the keyboard it had put on
// Services ▾ was taken away by the second draw (reviews A5, B3).
function ui_held(fn) {
  ui.hold = true; ui.held = false;
  try { fn(); } finally { ui.hold = false; }
  return ui.held;
}
// what Clear all put back, said exactly, from the list taken before anything went back (ui_narrowings): the services and
// lanes counted again, each box or row of buttons back at its first choice, each Find box emptied, each tick taken off
function ui_clearedWords(N) {
  const and = a => (a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]), is = a => (a.length === 1 ? ' is' : ' are');
  const sw = N.filter(n => n.sw).map(n => n.name), at = new Map(), parts = [];
  if (sw.length) parts.push(and(sw) + is(sw) + ' counted again');
  for (const n of N) if (n.to !== undefined) { if (!at.has(n.to)) at.set(n.to, []); at.get(n.to).push(n.name || 'a box'); }
  for (const [to, names] of at) parts.push(and(names) + is(names) + ' back at ' + to);
  const finds = N.filter(n => n.find);
  if (finds.length) parts.push(finds.length === 1 ? 'the ' + finds[0].name + ' box is emptied' : 'the ' + finds.length + ' Find boxes are emptied');
  for (const n of N) if (n.tick) parts.push('“' + n.tick + '” is unticked');
  return parts.length ? 'Clear all: ' + parts.join('; ') + '.' : 'Nothing on this screen was narrowed.';
}
// WHAT A SWITCH LEFT OFF HIDES, in words (review I36). The switches are this browser's (§11), and every APEX file opened in
// it shares them, so next week's copy opens with last week's switch still off: said once as the page opens, by what is
// OFF ("Mandatory is not counted"), where the filter bar's chips name what is left out. '' when everything is counted.
function ui_offWords(M) {
  if (!M || M.shown.all) return '';
  const v = ui_view(), off = (o, k) => !!(o && Object.prototype.hasOwnProperty.call(o, k) && !o[k]);
  const sv = UI_SVC.filter((x, i) => (i < 6 || M.present.services.includes(x)) && off(v.svc, x)), ln = UI_LANES.filter(([l]) => off(v.lane, l)).map(([, w]) => w);
  const parts = (ln.length ? [ui_andW(ln) + (ln.length === 1 ? ' is' : ' are') + ' not counted'] : []).concat(sv.length ? [ui_andW(sv) + (sv.length === 1 ? ' is' : ' are') + ' left out'] : []);
  return parts.length ? 'This browser keeps the filter bar’s switches from an earlier visit: ' + parts.join(', and ') + '. Clear all, in the bar at the top of the view, counts it all again.' : '';
}
// ---------------------------------------------------------------------------------------------------------------
// §110 SUSTAINMENT PULSE (Brad, 20 Dec 2026: "I like a Sustainment Message section but I need a cooler name like Sustainment
// Highlights or something. In here I can have my monthly message, POCs by PMO and appropriation, and have a timeline for SFWGs
// and SFCBs"; then "Go with Pop and Sustainment Pulse"; then "Go on 211"). One page, first under Briefing, in the keeper's page
// and in a view-only copy: the month's message, the SFWG and SFCB dates on a timeline with the next one lit and the days to it,
// and who to contact in each office (§116's cards). The keeper writes all three here (SP.pulseSet…); a copy only shows them. It moves
// no figure and has no filter bar. Its colours are Pop's (Brad's choice of three drawn for him): a heading band, a colour atop
// each card, one per appropriation in the contacts, SFWG teal and SFCB magenta. They are this page's alone, on what is not a
// control: every button and field on it is one of §82's kinds.
// ---------------------------------------------------------------------------------------------------------------
const UI_PL_KIND = { sfwg: ['SFWG', 'Sustainment Financial Working Group'], sfcb: ['SFCB', 'Sustainment Financial Control Board'], other: ['Other', 'Another date'] };
// §111 a date's name: SFWG or SFCB, or the name the keeper gave an Other date; and its long name, as the lists print it
function ui_plNm(m) { return m.k === 'other' ? String(m.n || 'Other') : (UI_PL_KIND[m.k] || ['A date'])[0]; }
function ui_plLong(m) { return m.k === 'other' ? String(m.n || 'Other') : (UI_PL_KIND[m.k] || ['', 'A date'])[1]; }
function ui_plCan() { return !ui_vo(); }
function ui_plDays(n) { return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n > 1 ? 'in ' + n + ' days' : n === -1 ? 'yesterday' : -n + ' days ago'; }
function ui_plDay(d) { const w = SP.dayWords(d); return w ? w.replace(/ \d{4}$/, '') : ''; }   // '14 Jan'
// the message's text: a blank line starts a paragraph, a single line break stays one
function ui_plText(t) { return String(t || '').split(/\n\s*\n/).filter(x => x.trim()).map(p => '<p>' + ui_e(p.trim()).replace(/\n/g, '<br>') + '</p>').join(''); }
// §113 the rows a plan with no points of contact of its own starts with: every PMO the program names (SP.PMO_ORDER) and every other the
// plan's records name (the store puts the Budget office first and sorts the rest by name)
SP.pulsePocSeed = function pulsePocSeed() {
  const rows = new Map(), M = ui_hasData() ? ui_model() : null;
  for (const l of SP.PMO_ORDER) rows.set(SP.normKey(l), l);
  if (M) for (const r of ui_reqs(M)) if (r.pmo && r.pmo !== ENG_BLANK.pmo && SP.normKey(r.pmo) && !rows.has(SP.normKey(r.pmo))) rows.set(SP.normKey(r.pmo), r.pmo);
  return [...rows.values()];
};
const UI_PL_POCF = ['poc', 'cols', 'all', 'role', 'note'];   // §117 the contacts' forms, named once
const UI_PL_ED = { pledmsg: 'msg', pledmeet: 'meet', pledpoc: 'poc', pledall: 'all', pledrole: 'role' };   // a button's form
const UI_PL_COLS = SP.PULSE_MAX.cols;   // §117 the store's limit, read, not restated
const ui_plNoC = () => ({ n: '', r: '', e: '' });
const ui_plVac = n => /^vacant$/i.test(n) ? ' plvac' : '';   // §117 a VACANT name, marked
const ui_plHas = C => C.rows.some(r => Object.keys(r.c || {}).length) || C.all.length || C.roles.length || !!C.note;
function ui_plMail(e) { return e ? '<a class="plmail" href="mailto:' + ui_e(e) + '">' + ui_e(e) + '</a>' : ''; }

// the keeper's form, while it is open: {kind: 'msg' | 'meet' | 'poc' | 'cols' | 'all' | 'role' | 'note', …, err}
function ui_plOpen(kind, x) {
  const today = ui_today();
  if (kind === 'msg') { const P = SP.pulseOf(), ym = x || today.slice(0, 7), m = P.msg[ym];
    ui.pl.ed = { kind, ym, from: m ? ym : null, h: m ? m.h : '', t: m ? m.t : '', err: '' }; }
  if (kind === 'meet') { const m = x ? SP.pulseOf().meet.find(z => z.id === x) : null;
    ui.pl.ed = { kind, id: m ? m.id : null, d: m ? m.d : '', k: m ? m.k : 'sfwg', n: m && m.n ? m.n : '', w: m ? m.w : '', err: '' }; }
  // §113 a row (x its id, or null for a new one), the columns, a line for all PMOs, a role, the note
  if (kind === 'poc') { const C = SP.pulseOf().poc, r = x ? C.rows.find(z => z.id === x) : null;
    ui.pl.ed = { kind, id: r ? r.id : null, l: r ? r.l : '', c: Object.fromEntries(C.cols.map(c => { const v = r && r.c && r.c[c.id] || {};
      return [c.id, { na: v.na === true, p: Object.assign(ui_plNoC(), v.p || {}), a: Object.assign(ui_plNoC(), v.a || {}) }]; })), err: '' }; }
  if (kind === 'cols') { const C = SP.pulseOf().poc; const L = C.cols.map(c => ({ id: c.id, l: c.l }));
    while (L.length < UI_PL_COLS) L.push({ id: null, l: '' });
    ui.pl.ed = { kind, cols: L, err: '' }; }
  if (kind === 'all') { const r = x ? SP.pulseOf().poc.all.find(z => z.id === x) : null;
    ui.pl.ed = { kind, id: r ? r.id : null, l: r ? r.l : '', p: Object.assign(ui_plNoC(), r && r.p || {}), a: Object.assign(ui_plNoC(), r && r.a || {}), err: '' }; }
  if (kind === 'role') { const r = x ? SP.pulseOf().poc.roles.find(z => z.id === x) : null;
    ui.pl.ed = { kind, id: r ? r.id : null, r: r ? r.r : '', n: r ? r.n : '', err: '' }; }
  if (kind === 'note') ui.pl.ed = { kind, t: SP.pulseOf().poc.note, err: '' };
}
function ui_plRead() {
  const F = ui.pl.ed, root = ui.els.main && ui.els.main.querySelector('#uiPlEd');
  if (!F || !root) return F;
  const v = n => { const x = root.querySelector('[data-f="' + n + '"]'); return x ? x.value : undefined; };
  if (F.kind === 'msg') for (const n of ['ym', 'h', 't']) { const x = v(n); if (x !== undefined) F[n] = x; }
  if (F.kind === 'meet') for (const n of ['d', 'k', 'n', 'w']) { const x = v(n); if (x !== undefined) F[n] = x; }
  if (F.kind === 'poc') { const x = v('l'); if (x !== undefined) F.l = x;
    for (const k of Object.keys(F.c)) { const na = root.querySelector('[data-f="' + k + '.na"]'); if (na) F.c[k].na = !!na.checked;
      for (const w of ['p', 'a']) for (const n of ['n', 'r', 'e']) { const y = v(k + '.' + w + '.' + n); if (y !== undefined) F.c[k][w][n] = y; } } }
  if (F.kind === 'cols') F.cols.forEach((c, i) => { const x = v('c' + i); if (x !== undefined) c.l = x; });
  if (F.kind === 'all') { const x = v('l'); if (x !== undefined) F.l = x; for (const w of ['p', 'a']) for (const n of ['n', 'r', 'e']) { const y = v(w + '.' + n); if (y !== undefined) F[w][n] = y; } }
  if (F.kind === 'role') for (const n of ['r', 'n']) { const x = v(n); if (x !== undefined) F[n] = x; }
  if (F.kind === 'note') { const x = v('t'); if (x !== undefined) F.t = x; }
  return F;
}
function ui_plFocus() { try { const r = ui.els.main && ui.els.main.querySelector('#uiPlEd'); if (!r) return; const f = r.querySelector('input, textarea, select'); if (r.scrollIntoView) r.scrollIntoView({ block: 'nearest' }); if (f) f.focus(); } catch (e) { /* jsdom */ } }
// where the keyboard goes when a form closes: the button that opened it, else the one beside it
function ui_plBack(F) {
  if (!F) return null;
  if (F.kind === 'msg') return ['pledmsg:' + F.ym, 'pledmsg:new'];
  if (F.kind === 'meet') return F.id ? ['pledmeetc:' + F.id, 'pledmeet:' + F.id, 'pledmeet:new'] : ['pledmeet:new'];
  if (F.kind === 'poc') return F.id ? ['pledpoc:' + F.id, 'pledpocadd:' + F.id, 'pladd:poc'] : ['pladd:poc'];
  if (F.kind === 'all') return F.id ? ['pledall:' + F.id, 'pladd:all'] : ['pladd:all'];
  if (F.kind === 'role') return F.id ? ['pledrole:' + F.id, 'pladd:role'] : ['pladd:role'];
  return ['pladd:' + F.kind];
}
// §113 how many contacts a row holds, for the question before it is taken off
const ui_plRowN = r => Object.values(r && r.c || {}).reduce((t, v) => t + SP.pulseCellN(v), 0);
const ui_plAsk = q => { try { return !!window.confirm(q); } catch (e) { return false; } };
// §113 a row, a line or a role moved one place: the form stays open on it
function ui_plMove(dir) {
  const F = ui_plRead(), kind = F && { poc: 'rows', all: 'all', role: 'roles' }[F.kind];
  if (!kind || !F.id) return;
  const r = SP.pulsePocMove(kind, F.id, dir);
  if (!r.ok) { F.err = 'Not moved: ' + r.why + '.'; ui_render(); return; }
  ui.focusTo = ['pl:' + (dir < 0 ? 'up' : 'down'), 'pl:' + (dir < 0 ? 'down' : 'up'), 'pl:save'];
  ui_say(r.changed ? 'Moved ' + (dir < 0 ? 'up' : 'down') + '. Save to keep it in this page’s file.' : 'It is already ' + (dir < 0 ? 'first' : 'last') + '.', 'ok');
  ui_render();
}
// §113 a column's place in the Columns form, moved before it is saved
function ui_plColMove(i, dir) {
  const F = ui_plRead(); if (!F || F.kind !== 'cols') return;
  const j = i + (dir < 0 ? -1 : 1); if (j < 0 || j >= F.cols.length) return;
  const t = F.cols[i]; F.cols[i] = F.cols[j]; F.cols[j] = t;
  ui.focusTo = ['plcm:' + j + ':' + (dir < 0 ? 'u' : 'd'), 'plf:c' + j]; ui_render();
}
function ui_plSave(del) {
  const F = ui_plRead();
  if (!F) return;
  let r, said;
  if (F.kind === 'msg') {
    r = del ? SP.pulseSetMsg(F.from || F.ym, '', '') : SP.pulseSetMsg(F.ym, F.h, F.t, undefined, F.from);
    said = del ? 'The message for ' + SP.monthWords(F.from || F.ym) + ' is taken off.' : 'The message for ' + SP.monthWords(F.ym) + ' is saved.';
    if (r && r.ok && !del) ui.pl.read = null;
  } else if (F.kind === 'meet') {
    r = del ? SP.pulseDelMeet(F.id) : SP.pulseSetMeet(F.id, { d: F.d, k: F.k, n: F.n, w: F.w });
    const nm = (F.k === 'other' ? '“' + (String(F.n || '').trim() || 'Other') + '”' : (UI_PL_KIND[F.k] || ['date'])[0]) + ' on ' + (SP.dayWords(F.d) || 'that day');
    said = del ? 'The ' + nm + ' is taken off the dates.' : F.id ? 'The ' + nm + ' is saved.' : 'The ' + nm + ' is added to the dates.';
  } else if (F.kind === 'poc') {
    const C = SP.pulseOf().poc, was = F.id ? C.rows.find(x => x.id === F.id) : null, nm = '“' + (was ? was.l : String(F.l).trim()) + '”';
    if (del) { const n = ui_plRowN(was);
      if (!ui_plAsk('Take the row ' + nm + ' off the points of contact?' + (n ? '\n\nIts ' + n + ' contact' + (n === 1 ? '' : 's') + ' go with it.' : ''))) return;
      r = SP.pulsePocDel('rows', F.id); said = 'The row ' + nm + ' is taken off.'; }
    else { r = SP.pulseSetRow(F.id, { l: F.l, c: F.c }); said = F.id ? 'The row ' + nm + ' is saved.' : 'The row ' + nm + ' is added.'; }
  } else if (F.kind === 'cols') {
    const lose = SP.pulseColsLoss(F.cols.filter(c => String(c.l).trim()));
    if (lose && !ui_plAsk('Take off ' + (lose === 1 ? 'the contact' : 'the ' + lose + ' contacts') + ' in the column' + (F.cols.filter(c => c.id && !String(c.l).trim()).length === 1 ? '' : 's') + ' you emptied?')) return;
    r = SP.pulseSetCols(F.cols); said = 'The columns are saved.';
  } else if (F.kind === 'all') {
    const nm = '“' + String(F.l).trim() + '”';
    if (del && !ui_plAsk('Take the line ' + nm + ' off All PMOs?')) return;
    r = del ? SP.pulsePocDel('all', F.id) : SP.pulseSetAll(F.id, { l: F.l, p: F.p, a: F.a });
    said = del ? 'The line ' + nm + ' is taken off.' : F.id ? 'The line ' + nm + ' is saved.' : 'The line ' + nm + ' is added.';
  } else if (F.kind === 'role') {
    const nm = '“' + String(F.r).trim() + '”';
    if (del && !ui_plAsk('Take the role ' + nm + ' off?')) return;
    r = del ? SP.pulsePocDel('roles', F.id) : SP.pulseSetRole(F.id, { r: F.r, n: F.n });
    said = del ? 'The role ' + nm + ' is taken off.' : F.id ? 'The role ' + nm + ' is saved.' : 'The role ' + nm + ' is added.';
  } else {
    r = SP.pulseSetNote(del ? '' : F.t);
    said = del || !String(F.t).trim() ? 'The note under the contacts is taken off.' : 'The note under the contacts is saved.';
  }
  if (!r || !r.ok) { F.err = 'Not saved: ' + ((r && r.why) || 'the change was refused') + '.'; ui_render(); return; }
  ui.focusTo = ui_plBack(F);
  ui.pl.ed = null;
  ui_say(r.changed ? said + ' Save to keep it in this page’s file.' : 'Nothing changed.', 'ok');
  ui_render();
}
function ui_plFormHtml(kind, PC) {
  const F = ui.pl.ed, X = SP.PULSE_MAX;
  if (!F || F.kind !== kind) return '';
  const fld = (label, inner, cls) => '<label class="plfld' + (cls ? ' ' + cls : '') + '"><span>' + label + '</span>' + inner + '</label>';
  const txt = (n, val, max, extra) => '<input type="text" data-act="plf" data-f="' + n + '" maxlength="' + max + '" value="' + ui_e(val) + '" data-fkey="plf:' + n + '"' + (extra || '') + '>';
  const err = F.err ? '<p class="uerr" role="alert" id="uiPlErr">' + ui_e(F.err) + '</p>' : '';
  // §117 the form's buttons: Save, Cancel, Move up and Move down where the form moves its row (mv), and the one that takes it off
  const acts = (save, del, mv) => '<div class="acts"><button type="button" class="primary" data-act="plsave" data-fkey="pl:save">' + save + '</button>'
    + '<button type="button" data-act="plcancel" data-fkey="pl:cancel">Cancel</button>'
    + (mv && F.id ? '<button type="button" data-act="plmove" data-v="-1" data-fkey="pl:up">Move up</button><button type="button" data-act="plmove" data-v="1" data-fkey="pl:down">Move down</button>' : '')
    + (del ? '<button type="button" data-act="pldel" data-fkey="pl:del">' + del + '</button>' : '') + '</div>';
  if (kind === 'msg') return '<div class="pled" id="uiPlEd" role="group" aria-label="' + (F.from ? 'Edit the message' : 'Write a message') + '">'
    + '<div class="plfrow">' + fld('Month', '<input type="month" data-act="plf" data-f="ym" data-fkey="plf:ym" value="' + ui_e(F.ym) + '">') + fld('Headline', txt('h', F.h, X.h), 'plwide') + '</div>'
    + fld('Message', '<textarea data-act="plf" data-f="t" data-fkey="plf:t" rows="7" maxlength="' + X.t + '">' + ui_e(F.t) + '</textarea>', 'plwide plblock')
    + '<p class="cardnote">A blank line starts a new paragraph. Each month keeps its own message; the newest month’s is the one shown, and the months before it are listed under it.</p>'
    + err + acts(F.from ? 'Save the message' : 'Add the message', F.from ? 'Take this message off' : '') + '</div>';
  // §111 the kind: an SFWG, an SFCB or Other, which takes a name of its own (the box shows when Other is chosen)
  if (kind === 'meet') return '<div class="pled" id="uiPlEd" role="group" aria-label="' + (F.id ? 'Edit the date' : 'Add a date') + '"><div class="plfrow">'
    + fld('Day', '<input type="date" data-act="plf" data-f="d" data-fkey="plf:d" value="' + ui_e(F.d) + '">')
    + fld('Kind', '<select data-act="plf" data-f="k" data-fkey="plf:k">' + Object.keys(UI_PL_KIND).map(k => '<option value="' + k + '"' + (F.k === k ? ' selected' : '') + '>' + (k === 'other' ? 'Other (name it)' : UI_PL_KIND[k][0]) + '</option>').join('') + '</select>')
    + (F.k === 'other' ? fld('Name', txt('n', F.n, X.dn, ' placeholder="For example, Spend plans due"'), 'plname') : '')
    + fld('What it covers (optional)', txt('w', F.w, X.w), 'plwide') + '</div>' + err + acts(F.id ? 'Save the date' : 'Add the date', F.id ? 'Take it off' : '') + '</div>';
  // §113 the contacts' forms
  const mail = (n, val, lab) => '<input type="email" data-act="plf" data-f="' + n + '" maxlength="' + X.e + '" value="' + ui_e(val) + '" data-fkey="plf:' + n + '" aria-label="' + ui_e(lab) + '">';
  const two = (pre, V, lab) => ['p', 'a'].map(w => { const L = lab + (w === 'p' ? ', primary' : ', alternate');
    return '<div class="plfrow plpocrow"><span class="plap">' + (w === 'p' ? 'Primary' : 'Alternate') + '</span>'
      + fld('Name', txt(pre + w + '.n', V[w].n, X.n, ' aria-label="' + ui_e(L) + ': name"'))
      + fld('Role', txt(pre + w + '.r', V[w].r, X.r, ' aria-label="' + ui_e(L) + ': role"'))
      + fld('Email', mail(pre + w + '.e', V[w].e, L + ': email'), 'plmailf') + '</div>'; }).join('');
  if (kind === 'poc') { const C = PC, h = F.id ? 'The row ' + (C.rows.find(x => x.id === F.id) || F).l : 'A new row';
    return '<div class="pled" id="uiPlEd" role="group" aria-label="' + ui_e(h) + '"><h4 class="sub">' + ui_e(h) + '</h4>'
      + '<div class="plfrow">' + fld('Name of the row', txt('l', F.l, X.rl, ' placeholder="For example, Air Vehicle (AV)"'), 'plwide') + '</div>'
      + C.cols.map(c => { const V = F.c[c.id];
        return '<fieldset class="plcolf"><legend>' + ui_e(c.l) + '</legend><label class="chk plnachk"><input type="checkbox" data-act="plf" data-f="' + ui_e(c.id) + '.na" data-fkey="plf:' + ui_e(c.id) + '.na"' + (V.na ? ' checked' : '') + '> N/A: this column does not apply to the row</label>'
          + (V.na ? '' : two(c.id + '.', V, c.l)) + '</fieldset>'; }).join('')
      + '<p class="cardnote">Leave a column’s boxes empty when the row has no contact for it. The alternate needs a primary.</p>' + err + acts(F.id ? 'Save the row' : 'Add the row', F.id ? 'Take this row off' : '', true) + '</div>'; }
  if (kind === 'cols') return '<div class="pled" id="uiPlEd" role="group" aria-label="The columns"><h4 class="sub">The columns</h4>'
    + F.cols.map((c, i) => '<div class="plfrow plcolrow">' + fld('Column ' + (i + 1), txt('c' + i, c.l, X.cl, c.id ? '' : ' placeholder="Empty: no column"'), 'plwide')
      + '<button type="button" data-act="plcolmove" data-i="' + i + '" data-v="-1" data-fkey="plcm:' + i + ':u"' + (i === 0 ? ' disabled' : '') + ' aria-label="Move column ' + (i + 1) + ' left">Move left</button>'
      + '<button type="button" data-act="plcolmove" data-i="' + i + '" data-v="1" data-fkey="plcm:' + i + ':d"' + (i === F.cols.length - 1 ? ' disabled' : '') + ' aria-label="Move column ' + (i + 1) + ' right">Move right</button></div>').join('')
    + '<p class="cardnote">Up to ' + X.cols + ' columns, in this order. Renaming a column keeps its contacts; emptying its box takes it off, with its contacts (you are asked first).</p>' + err + acts('Save the columns', '') + '</div>';
  if (kind === 'all') return '<div class="pled" id="uiPlEd" role="group" aria-label="' + (F.id ? 'Edit the line for all PMOs' : 'Add a line for all PMOs') + '"><h4 class="sub">' + (F.id ? 'A line for all PMOs' : 'A new line for all PMOs') + '</h4>'
    + '<div class="plfrow">' + fld('What it covers', txt('l', F.l, X.al, ' placeholder="For example, Initial Spares"'), 'plwide') + '</div>' + two('', F, 'All PMOs')
    + err + acts(F.id ? 'Save the line' : 'Add the line', F.id ? 'Take this line off' : '', true) + '</div>';
  if (kind === 'role') return '<div class="pled" id="uiPlEd" role="group" aria-label="' + (F.id ? 'Edit the role' : 'Add a role') + '"><div class="plfrow">'
    + fld('Role', txt('r', F.r, X.r, ' placeholder="For example, Branch Chief"'), 'plwide') + fld('Who holds it', txt('n', F.n, X.n, ' placeholder="A name, or VACANT"'), 'plwide') + '</div>'
    + err + acts(F.id ? 'Save the role' : 'Add the role', F.id ? 'Take this role off' : '', true) + '</div>';
  return '<div class="pled" id="uiPlEd" role="group" aria-label="The note under the contacts"><div class="plfrow">' + fld('Note under the contacts (one line)', txt('t', F.t, X.note, ' placeholder="For example, Takes effect 1 January"'), 'plwide') + '</div>'
    + err + acts('Save the line', F.t ? 'Take it off' : '') + '</div>';
}
// §111 the fiscal-year clock: the year from 1 Oct at the top, clockwise to 30 Sep; the part gone in Pop's blue to purple, a
// hand at today, and each date of the year on its day: an SFWG a teal ring on the year's band, an SFCB a magenta diamond
// inside it, an Other date a blue square outside it (three rings, so two dates a week apart never cover each other); a date
// held faded, the next one on a yellow ring. A picture for the eye: its label says the year, the day and the next date,
// and Coming up beside it says every date in words.
const UI_PL_R = { sfwg: 132, sfcb: 102, other: 162 };
function ui_plClock(V) {
  const Y = V.year, c = 200, f = n => Math.round(n * 100) / 100;
  const ang = pos => (-90 + 360 * pos / Y.len) * Math.PI / 180, pt = (pos, r) => [f(c + r * Math.cos(ang(pos))), f(c + r * Math.sin(ang(pos)))];
  const day0 = Date.UTC(Y.fy - 1, 9, 1), mpos = i => Math.round((Date.UTC(Y.fy - 1, 9 + i, 1) - day0) / 864e5);
  let g = '<defs><linearGradient id="uiPlGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1546a8"/><stop offset="1" stop-color="#7b1fa2"/></linearGradient></defs>'
    + '<circle cx="' + c + '" cy="' + c + '" r="132" fill="none" stroke="#e6e9f0" stroke-width="20"/>';
  if (Y.gone > 0) { const [x0, y0] = pt(0, 132), [x1, y1] = pt(Y.gone, 132);
    g += '<path class="plgone" d="M' + x0 + ' ' + y0 + ' A132 132 0 ' + (Y.gone > Y.len / 2 ? 1 : 0) + ' 1 ' + x1 + ' ' + y1 + '" fill="none" stroke="url(#uiPlGrad)" stroke-width="20"/>'; }
  for (let i = 0; i < 12; i++) { const [a, b] = pt(mpos(i), 121), [x, y] = pt(mpos(i), 143), [tx, ty] = pt((mpos(i) + mpos(i + 1)) / 2, 186);
    g += '<line x1="' + a + '" y1="' + b + '" x2="' + x + '" y2="' + y + '" stroke="#fff" stroke-width="3"/>'
      + '<text class="plmon" x="' + tx + '" y="' + f(ty + 5) + '" text-anchor="middle">' + SP.CAL_MONTHS[(9 + i) % 12] + '</text>'; }
  for (const m of V.meet) { if (m.pos === null) continue;
    const r = UI_PL_R[m.k] || 162, [x, y] = pt(m.pos, r), next = V.next && V.next.id === m.id;
    const tip = '<title>' + ui_e(ui_plNm(m) + ' · ' + SP.dayWords(m.d) + (m.w ? ' · ' + m.w : '')) + '</title>';
    const mk = m.k === 'sfwg' ? '<circle cx="' + x + '" cy="' + y + '" r="8" fill="#fff" stroke="#00838f" stroke-width="4"/>'
      : m.k === 'sfcb' ? '<rect x="' + f(x - 7) + '" y="' + f(y - 7) + '" width="14" height="14" fill="#c2185b" transform="rotate(45 ' + x + ' ' + y + ')"/>'
      : '<rect x="' + f(x - 7) + '" y="' + f(y - 7) + '" width="14" height="14" rx="2" fill="#1546a8"/>';
    g += '<g class="plmk plmk-' + m.k + (m.past ? ' plmkpast' : '') + (next ? ' plmknext' : '') + '" data-id="' + ui_e(m.id) + '"' + (m.past ? ' opacity="0.4"' : '') + '>' + tip
      + (next ? '<circle cx="' + x + '" cy="' + y + '" r="15" fill="#ffd54f"/>' : '') + mk + '</g>'; }
  const [h0x, h0y] = pt(Y.gone, 74), [h1x, h1y] = pt(Y.gone, 150);
  g += '<g class="plhandg"><line x1="' + h0x + '" y1="' + h0y + '" x2="' + h1x + '" y2="' + h1y + '" stroke="#bf360c" stroke-width="4" stroke-linecap="round"/><circle cx="' + h0x + '" cy="' + h0y + '" r="5" fill="#bf360c"/></g>'
    + '<text class="plpct" x="' + c + '" y="' + (c + 4) + '" text-anchor="middle">' + Y.pct + '%</text>'
    + '<text class="plsub" x="' + c + '" y="' + (c + 26) + '" text-anchor="middle">of ' + ui_e(SP.fyText(Y.fy)) + ' gone</text>'
    + '<text class="pltod" x="' + c + '" y="' + (c + 48) + '" text-anchor="middle">Today · ' + ui_e(ui_plDay(V.today)) + '</text>';
  const say = SP.fyText(Y.fy) + ' as a clock, 1 October to 30 September: ' + Y.pct + '% of the year gone, today ' + SP.dayWords(V.today) + '.'
    + (V.next ? ' Next: ' + ui_plNm(V.next) + ', ' + SP.dayWords(V.next.d) + ', ' + ui_plDays(V.next.days) + '.' : ' No date ahead.') + ' Coming up lists the dates in words.';
  return '<svg class="plclock" id="uiPlClock" viewBox="0 0 400 400" role="img" aria-label="' + ui_e(say) + '">' + g + '</svg>';
}
function ui_vPulse(M) {
  const can = ui_plCan(), V = SP.pulseView(ui_today()), MS = V.msgs, PC = V.poc, U = ui.pl;
  const msgYm = U.read && MS[U.read] ? U.read : V.msg ? V.msg.ym : null, msg = msgYm ? Object.assign({ ym: msgYm }, MS[msgYm]) : null;
  // the heading: the page's name, the month of the message shown (this month when there is none), and the next meeting
  const nx = V.next ? '<div class="plnext" id="uiPlNext"><b>Next: ' + ui_e(ui_plNm(V.next)) + ', ' + ui_e(ui_plDay(V.next.d)) + '</b><span>' + ui_e(ui_plDays(V.next.days))
    + (V.after ? ' · then ' + ui_e(ui_plNm(V.after)) + ', ' + ui_e(ui_plDay(V.after.d)) : '') + '</span></div>' : '';
  // §117 Print (Brad, 21 Dec 2026, of four layouts drawn: "the one-page bulletin"): the browser's print window, this page on one
  // upright sheet. On paper the band is a heading in ink: the portfolio's name over the page's, and the day it was printed.
  const pr = '<button type="button" data-act="plprint" data-fkey="plprint" id="uiPlPrint">Print</button>';
  const head = '<div class="plmast"><div class="plmastt"><span class="plport">' + ui_e(UI_OL_PORTFOLIO) + '</span><h2 class="pltitle">Sustainment Pulse <span>· ' + ui_e(SP.monthWords(msg ? msg.ym : V.today.slice(0, 7))) + '</span></h2></div>'
    + '<span class="plprinted">Printed ' + ui_e(SP.dayWords(V.today)) + '</span><div class="plmastr">' + nx + pr + '</div></div>';
  // the message
  const others = Object.keys(MS).sort().reverse().filter(ym => ym !== (msg && msg.ym));
  const past = others.length ? '<p class="plpast">' + (U.read ? 'Other messages: ' : 'Past messages: ') + others.map(ym => '<button type="button" class="tg pllink" data-act="plread" data-v="' + ym + '" data-fkey="plread:' + ym + '">' + ui_e(SP.monthWords(ym)) + '</button>').join(' · ')
    + '</p>' : '';
  const editing = U.ed && U.ed.kind === 'msg';
  const msgBody = editing ? ui_plFormHtml('msg', PC)
    : msg ? '<span class="plkk">' + ui_e(SP.monthWords(msg.ym)) + ' message' + (V.msg && msg.ym !== V.msg.ym ? ' · an earlier month' : '') + '</span><h3 class="plhead">' + ui_e(msg.h) + '</h3><div class="pltext">' + ui_plText(msg.t) + '</div>' + past
      + (can ? '<div class="acts"><button type="button" data-act="pledmsg" data-v="' + msg.ym + '" data-fkey="pledmsg:' + msg.ym + '">Edit this message</button>'
        + '<button type="button" data-act="pledmsg" data-v="" data-fkey="pledmsg:new">Write a message</button>' + (U.read && V.msg && U.read !== V.msg.ym ? '<button type="button" data-act="plread" data-v="" data-fkey="plread:back">Back to the newest</button>' : '') + '</div>'
        : U.read && V.msg && U.read !== V.msg.ym ? '<div class="acts"><button type="button" data-act="plread" data-v="" data-fkey="plread:back">Back to the newest</button></div>' : '')
    : '<span class="plkk">Monthly message</span><p class="none" id="uiPlNoMsg">No message yet.</p>' + (can ? '<div class="acts"><button type="button" class="primary" data-act="pledmsg" data-v="" data-fkey="pledmsg:new">Write a message</button></div>' : '');
  const msgCard = '<section class="plcard plmsg" id="uiPlMsg" aria-label="Monthly message">' + msgBody + '</section>';
  // §111 the dates (Brad, 20 Dec 2026: "I like the fiscal year clock"; then "I want the coming up, but need the list to be
  // visible if someone wants it"): the fiscal year as a dial beside what is coming up in it, and Every date, the whole list,
  // a press away
  const pill = m => m.past ? 'held' : ui_plDays(m.days);
  const edit = (m, fk) => can ? '<button type="button" data-act="pledmeet" data-v="' + ui_e(m.id) + '" data-fkey="' + fk + ':' + ui_e(m.id) + '" aria-label="Edit the ' + ui_e(ui_plNm(m)) + ' on ' + ui_e(SP.dayWords(m.d)) + '">Edit</button>' : '';
  const inYr = V.meet.filter(m => m.pos !== null), lastHeld = inYr.filter(m => m.past).slice(-1), ahead = inYr.filter(m => !m.past);
  const CU_MAX = 8, cu = lastHeld.concat(ahead.slice(0, CU_MAX)), more = ahead.length - Math.min(ahead.length, CU_MAX);
  const fyW = SP.fyText(V.year.fy);
  const cuList = cu.length ? '<ol class="plcul" id="uiPlCu">' + cu.map(m => { const next = V.next && V.next.id === m.id;
    return '<li class="plm plcu pl-' + m.k + (m.past ? ' plpastm' : '') + (next ? ' plnextm' : '') + '"><span class="pld">' + ui_e(String(+m.d.slice(8, 10))) + '<small>' + ui_e(SP.CAL_MONTHS[+m.d.slice(5, 7) - 1]) + '</small></span>'
      + '<span class="plk" aria-hidden="true"></span><span class="plw"><b>' + ui_e(ui_plNm(m)) + '</b>' + (m.w ? '<span>' + ui_e(m.w) + '</span>' : '') + '<span class="plsr">' + ui_e(SP.dayWords(m.d)) + '</span></span>'
      + '<span class="plc pldue">' + ui_e(pill(m)) + '</span>' + edit(m, 'pledmeetc') + '</li>'; }).join('') + '</ol>'
      + (more ? '<p class="plmore">And ' + more + ' more later in ' + ui_e(fyW) + '<span class="plmoreb">: Every date lists them</span>.</p>' : ahead.length ? '' : '<p class="plmore">No more dates in ' + ui_e(fyW) + '.</p>')
    : '<p class="none" id="uiPlNoMeet">' + (V.meet.length ? 'No dates in ' + ui_e(fyW) + ' yet.' : 'No dates yet.') + '</p>';
  const tl = V.meet.length ? '<ol class="pltl" id="uiPlTl">' + V.meet.map((m, i) => {
    const today = i > 0 && V.meet[i - 1].past && !m.past || (i === 0 && !m.past && V.meet.some(x => x.past));
    const line = (V.meet.some(x => x.past) && V.meet.some(x => !x.past) && today) ? '<li class="pltoday" aria-hidden="true"><span>Today · ' + ui_e(ui_plDay(V.today)) + '</span></li>' : '';
    const next = V.next && V.next.id === m.id;
    return line + '<li class="plm pl-' + m.k + (m.past ? ' plpastm' : '') + (next ? ' plnextm' : '') + '"><span class="pld">' + ui_e(String(+m.d.slice(8, 10))) + '<small>' + ui_e(SP.CAL_MONTHS[+m.d.slice(5, 7) - 1]) + ' ' + ui_e(m.d.slice(2, 4)) + '</small></span>'
      + '<span class="plk" aria-hidden="true"></span><span class="plw"><b>' + ui_e(ui_plLong(m)) + '</b>' + (m.w ? '<span>' + ui_e(m.w) + '</span>' : '') + '<span class="plsr">' + ui_e(SP.dayWords(m.d)) + (m.past ? ', past' : ', ' + ui_plDays(m.days)) + '</span></span>'
      + '<span class="plc">' + ui_e(m.k === 'other' ? 'Other' : ui_plNm(m)) + (next ? ' · ' + ui_e(ui_plDays(m.days)) : '') + '</span>' + edit(m, 'pledmeet') + '</li>';
  }).join('') + '</ol>' : '<p class="none">No dates yet.</p>';
  const lg = '<p class="pllg"><span class="pl-sfwg"><span class="plk" aria-hidden="true"></span>SFWG</span><span class="pl-sfcb"><span class="plk" aria-hidden="true"></span>SFCB</span><span class="pl-other"><span class="plk" aria-hidden="true"></span>Other</span><span class="pltodaylg"><span class="plhand" aria-hidden="true"></span>Today</span></p>';
  const allBtn = V.meet.length ? '<button type="button" data-act="plall" data-fkey="plall" aria-pressed="' + (U.all ? 'true' : 'false') + '" aria-controls="uiPlAll">Every date (' + V.meet.length + ')</button>' : '';
  const addD = can && !(U.ed && U.ed.kind === 'meet');
  const rhCard = '<section class="plcard plrh" id="uiPlRh" aria-label="Key dates"><span class="plkk">Battle rhythm · ' + ui_e(fyW) + '</span><h3 class="plhead">SFWG, SFCB and other dates</h3>'
    + ui_plFormHtml('meet', PC)
    + '<div class="plclockrow"><div class="plclockw">' + ui_plClock(V) + lg + '</div><div class="plcuw"><h4 class="sub">Coming up</h4>' + cuList + '</div></div>'
    + (addD || allBtn ? '<div class="acts">' + (addD ? '<button type="button" data-act="pledmeet" data-v="" data-fkey="pledmeet:new">Add a date</button>' : '') + allBtn + '</div>' : '')
    + (U.all && V.meet.length ? '<div class="plall" id="uiPlAll"><h4 class="sub">Every date, every year</h4>' + tl + '</div>' : '') + '</section>';
  // §113 the contacts as the keeper lays them out. §116 (Brad, 21 Dec 2026: "I'm not 100% in love with this design"; of four
  // drawn, "Go with the cards by office"): the key leadership and roles first, as a row of boxes (§115, as on his slide: the
  // position small on top, who holds it under it; for the keeper the whole box presses through its role's button); then a
  // card for each row, in the keeper's order, listing only the columns that hold someone or N/A, each under a tag in its
  // column's colour; a row with no one is a quieter card that says so; the lines for all PMOs are the last card; the
  // keeper's one line under them. The table of dashes went: with a few people named, most of it was empty cells. One drawing
  // serves every width, where the table and a phone's list were two. Every row is shown: no picker narrows them, as the
  // page has no filter bar for a chip and Clear all (§78). A column's colour is its place.
  const cols = PC.cols, has = ui_plHas(PC), ed = U.ed && UI_PL_POCF.includes(U.ed.kind) ? U.ed.kind : '';
  const pc = i => ' pc' + (i % UI_PL_COLS);
  // §118 WHO IS WHICH, IN WORDS (Brad, 21 Dec 2026: "remove the bold initials in a color circle ... just mark as Primary like we did
  // for alternates"): the primary carries a Primary tag drawn as the alternate's Alt is, and no circle of initials.
  const who = (c, alt) => c ? '<span class="' + (alt ? 'plalt' : 'plpri') + '"><span class="plkey">' + (alt ? 'Alt' : 'Primary') + '</span><span class="pln' + ui_plVac(c.n) + '">' + ui_e(c.n || '—') + '</span>'
    + (c.r ? '<span class="plr">' + ui_e(c.r) + '</span>' : '') + ui_plMail(c.e) + '</span>' : '';
  const ppl = v => '<div class="plp">' + who(v.p, false) + who(v.a, true) + '</div>';
  const pen = '<svg class="plpen" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path d="M11.2 2.3l2.5 2.5L5.4 13.1 2.3 13.7l.6-3.1z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  const nmB = (act, id, fk, lab, txt) => can ? '<button type="button" class="plnm" data-act="' + act + '" data-v="' + ui_e(id) + '" data-fkey="' + fk + ':' + ui_e(id) + '" aria-label="' + ui_e(lab) + '"><span>' + ui_e(txt) + '</span>' + pen + '</button>' : ui_e(txt);
  const card = r => { const got = cols.map((c, i) => [c, i, r.c && r.c[c.id]]).filter(x => x[2]);
    return '<section class="plo' + (got.length ? '' : ' ploempty') + '" aria-label="' + ui_e(r.l) + '"><h4 class="ploh">' + nmB('pledpoc', r.id, 'pledpoc', 'Edit the row ' + r.l, r.l) + '</h4>'
      + (got.length ? '<ul class="plol">' + got.map(([c, i, v]) => '<li class="' + pc(i).trim() + '"><span class="pltag">' + ui_e(c.l) + '</span>' + (v.na ? '<span class="plnav">N/A</span>' : ppl(v)) + '</li>').join('') + '</ul>'
        : '<p class="plonone">No one named yet' + (can ? '<span class="ploadds"> · <button type="button" class="plnm ploadd" data-act="pledpoc" data-v="' + ui_e(r.id) + '" data-fkey="pledpocadd:' + ui_e(r.id) + '" aria-label="Add a contact to ' + ui_e(r.l) + '"><span>Add a contact</span></button></span>' : '') + '</p>') + '</section>'; };
  const allC = PC.all.length ? '<section class="plo ploall" id="uiPlAllPmo" aria-label="All PMOs"><h4 class="ploh">All PMOs</h4><ul class="plol">'
    + PC.all.map(x => '<li><span class="pltag pltagn">' + nmB('pledall', x.id, 'pledall', 'Edit the line ' + x.l, x.l) + '</span>' + ppl(x) + '</li>').join('') + '</ul></section>' : '';
  const cards = PC.rows.length || PC.all.length ? '<div class="plcards" id="uiPlPoc">' + PC.rows.map(card).join('') + allC + '</div>' : '';
  const roleL = PC.roles.length ? '<h4 class="sub">Key leadership and roles</h4><ul class="plroles" id="uiPlRoles">' + PC.roles.map(x => '<li><b>' + nmB('pledrole', x.id, 'pledrole', 'Edit the role ' + x.r, x.r) + '</b><span class="pln' + ui_plVac(x.n) + '">' + ui_e(x.n) + '</span></li>').join('') + '</ul>' : '';
  const note = PC.note ? '<p class="plnote" id="uiPlNote">' + ui_e(PC.note) + '</p>' : '';
  const add = (k, lab) => '<button type="button" data-act="pladd" data-v="' + k + '" data-fkey="pladd:' + k + '">' + lab + '</button>';
  const keep = can && !ed ? '<div class="acts" id="uiPlPocActs">' + add('poc', 'Add a row') + add('cols', 'Columns…') + add('all', 'Add a line for all PMOs') + add('role', 'Add a role') + add('note', PC.note ? 'Edit the note' : 'Add a note') + '</div>' : '';
  const pocCard = '<section class="plcard plpocc" id="uiPlContacts" aria-label="Points of contact"><span class="plkk">Points of contact</span><h3 class="plhead">Who supports you</h3>'
    + (ed ? ui_plFormHtml(ed, PC) : '') + (can && !ed && (PC.rows.length || PC.all.length || PC.roles.length) ? '<p class="plhint">Press a card’s name, a line or a box to change it.</p>' : '') + (has || can ? roleL + cards + note : '<p class="none" id="uiPlNoPoc">No points of contact yet.</p>') + keep + '</section>';
  return '<div class="pl" id="uiPulse">' + head + msgCard + rhCard + pocCard + '</div>';
}
function ui_drawMain(M) {
  const v = ui.view;
  if (v === 'help') return ui_vHelp();
  if (!ui_hasData()) return ui_vNoData();
  if (!M) return '<p class="err">The figures could not be worked out: ' + ui_e(ui.modelErr || 'unknown reason') + '</p>'
    + (v === 'settings' ? ui_vSettings(null) : v === 'report' ? ui_vReport() : '');
  if (v === 'find') return ui_vFind(M);
  if (v === 'mypmo') return ui_vMyPmo(M);
  if (v === 'cal') return ui_vCal(M);
  if (v === 'charts') return ui_vCharts(M);
  if (v === 'pulse') return ui_vPulse(M);   // §110
  if (v === 'overview') return ui_vOverview(M);
  if (v === 'outlook') return ui_olCan() ? ui_vOutlook(M) : ui_vOverview(M);   // §95 in a view-only copy too (§90 kept it out)
  if (v === 'ptp') return ui_vPtp(M);
  if (v === 'slides') return ui_vSlides(M);
  if (v === 'publish') return ui_vPublish(M);
  if (v === 'ufr') return ui_vUfr(M);
  if (v === 'sfwg') return ui_rsCan() || ui_sfCan() ? ui_vSfwg(M) : ui_vOverview(M);
  if (v === 'srrb') return ui_vSrrb(M);
  if (v === 'cr') return ui_vCr(M);
  if (SP.APS.some(a => a.id === v)) return ui_vAp(M, v);
  if (v === 'pmos') return ui_vPmos(M);
  if (v === 'na') return ui_vNa(M);
  if (v === 'report') return ui_vReport(M);
  if (v === 'changes') return ui_vChanges(M);
  if (v === 'settings') return ui_vSettings(M);
  return ui_vFind(M);
}

// §59 a phone or tablet opens a drop-down's own picker whenever that drop-down takes the focus, so handing the focus back to
// a drop-down after a redraw opened the picker again the moment a choice was made (Brad, 23 Nov 2026: "it recycles and pops
// back up instead of selecting and disappearing"). On a touch screen a drop-down is not given the focus back; a keyboard on a
// computer still is.
function ui_touch() { try { return typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } }
function ui_refocus(el) {
  if (!el || el === document.activeElement) return;
  if (el.tagName === 'SELECT' && ui_touch()) return;
  el.focus({ preventScroll: true });
}
function ui_render() {
  if (ui.hold) { ui.held = true; return; }   // §78 controls put back together are drawn once, after the last (ui_held)
  ui.pending = false;
  if (!ui.els) return;
  // asked before the view is redrawn: while it is redrawn the page is short and the browser scrolls it back to its top,
  // so afterwards every reader looks like one who had never scrolled (§38)
  try { const cui = document.querySelector('.cui-top'); ui.pastTop = !!(ui.els.navBtn && !ui.els.navBtn.hidden && !ui_topPinned() && ui.els.navBtn.getBoundingClientRect().top <= (cui ? cui.offsetHeight : 0) + 1); } catch (e) { ui.pastTop = false; }
  const ae = document.activeElement;
  const fk = ae && ae.getAttribute ? ae.getAttribute('data-fkey') : null;
  const inMain = !!(ae && ui.els.main.contains(ae));
  ui.reg = { nodes: new Map(), scopes: [], ord: [], blocks: [], pblocks: [], ufr: [], ufrMand: [], ufrPair: [], pmos: [], naPmos: [], naPmoLabels: [], auth: [], special: [], budgets: [], diff: [], ptp: [] };
  const has = ui_hasData();
  // a view-only copy has no way to a view its menu does not hold; were one asked for anyhow, it is the Overview
  if (ui_vo() && ui.view !== 'help' && !ui_nav().some(g => g.items.some(([id]) => id === ui.view))) ui.view = UI_HOME;
  const M = has ? ui_model() : null;
  if (has && ui.modelErr && ui.view !== 'help') ui_say('The figures could not be worked out: ' + ui.modelErr, 'err');
  ui_drawTop(M);
  ui_drawNav(has);
  // §81 Help has no filter bar: nothing on it is narrowed by one (Brad, 5 Dec 2026: "Go")
  ui_drawFilters(ui.view === 'help' || ui.view === 'pulse' ? null : M);
  let html;
  try { html = ui_drawMain(M); }
  catch (e) { html = '<p class="err">This view could not be drawn: ' + ui_e((e && e.message) || e) + '</p>'; }
  // the Overview is drawn on the dark shell; every other view on a light sheet, in v12's colours, as the workbook and the
  // pictures print it (§18)
  ui.els.main.className = has && M && (ui.view === 'overview' || ui.view === 'find' || ui.view === 'mypmo' || ui.view === 'cal' || ui.view === 'charts') ? 'ov' : 'sheet';
  if (has && M && ui.view === 'outlook') ui.els.main.className = ui.ol.mode === 'annual' ? 'sheet ol ann' : 'sheet ol';   // §101 the Annual's two sheets   // §90 printed on one sheet: its print rules key off this
  ui.els.main.innerHTML = html;
  // §78 the bar is the view's first line, and the view's own boxes join it
  if (ui.els.filters) { ui.els.main.insertBefore(ui.els.filters, ui.els.main.firstChild); ui_placePicks(); }
  // §68 Rack & Stack folds the left menu away, for the table's room
  if (ui.els.shell) ui.els.shell.classList.toggle('rsfold', (ui.view === 'ufr' && ui_rsOn() && !!ui.els.main.querySelector('.rshead')) || (ui.view === 'sfwg' && !!ui.els.main.querySelector('.sfhead')));
  ui_layout();
  ui_printPicks();
  // the window's title names the view once there is data (review I64, WCAG 2.4.2): browser tabs, history and a screen
  // reader said only "APEX" whatever was open.
  try {
    const cur = ui.view === 'help' ? [null, 'Help'] : UI_VIEWS.find(x => x[0] === ui.view), ey = M ? M.E : null;
    // one title rule (reviews I10, I58, I64): the marking first, then the view, the year, and in a view-only copy the data
    // month and the publish day, so two copies in two tabs can be told apart. With no data it is the page's name, marked.
    const vo = ui_vo(), S0 = ui_settings();
    document.title = has && cur ? 'CUI - ' + cur[1] + ' - APEX' + (ey ? ' ' + SP.fyText(ey) : '')
      + (vo ? ' (view only)' + (S0 && S0.asOf ? ' · data through ' + SP.asOfLabel(S0.asOf) : '') + (ui.pubDay ? ' · published ' + ui.pubDay : '') : '') : 'CUI - APEX';
  } catch (e) { /* the title stays as it was */ }
  // the keyboard goes back to the control it was on; if that control is gone, to the one the action named (ui.focusTo),
  // else to the view itself, never to the top
  const to = ui.focusTo;
  ui.focusTo = null;
  const byKey = k => [...ui.els.app.querySelectorAll('[data-fkey]')].find(x => x.getAttribute('data-fkey') === k && !x.disabled && !x.hidden);
  // the control is drawn again but cannot take the keyboard now (Rack & Stack's ▲ on a line a typed rank has just moved to
  // the top, review B4): the keyboard goes on to the next control after it that can, as Tab would have
  const after = k => {
    const all = [...ui.els.app.querySelectorAll('button, input, select, textarea, a[href]')], i = all.findIndex(x => x.getAttribute('data-fkey') === k);
    return i < 0 ? null : all.slice(i + 1).find(x => !x.disabled && !x.hidden && x.tabIndex >= 0 && x.getClientRects().length > 0) || null;
  };
  if (fk) {
    const el = byKey(fk) || (Array.isArray(to) ? to.map(byKey).find(Boolean) : to ? byKey(to) : null) || after(fk);
    if (el) ui_refocus(el);
    else if (inMain) ui.els.main.focus({ preventScroll: true });
  }
}
// THE BARS ALONE (review I22): the Menu button, a filter bar drop-down (§78) and Manage data change only the top bar, the menu and the
// filter bar, which the view under them never reads, so only those are drawn again. Rebuilding the whole view first made the
// phone's Menu open over half a second late. Anything that changes a figure (a switch, a setting, an import) still draws
// everything with ui_render; so does this, when a full redraw is already waiting.
function ui_renderBars() {
  if (ui.hold) { ui.held = true; return; }
  if (!ui.els) return;
  if (ui.pending) { ui_render(); return; }
  const ae = document.activeElement, fk = ae && ae.getAttribute ? ae.getAttribute('data-fkey') : null;
  const has = ui_hasData(), M = has ? ui_model() : null;
  ui_drawTop(M);
  ui_drawNav(has);
  ui_drawFilters(ui.view === 'help' || ui.view === 'pulse' ? null : M);   // §81 none on Help
  ui_layout();
  if (fk) {
    const el = [...ui.els.app.querySelectorAll('[data-fkey]')].find(x => x.getAttribute('data-fkey') === fk && !x.disabled && !x.hidden);
    ui_refocus(el);
  }
}
// §78 THE KEYBOARD HAS LEFT AN OPEN LIST (review B7): Tab from its last box, or Shift+Tab from its button, closes it, so it
// never lies over the control the keyboard went to. Left open, it covered the left of the Find box, typed text ran under it,
// and Esc pressed there pulled the keyboard back to the list's button. Run once the focus has landed: a box the page draws
// again inside the list has its focus back by then, and focus handed to something round the list (the view, #uiMain, or the
// page) is not leaving it. A pointer is left to the click: a press outside the list closes it, as before, and one on another
// control of the bar must reach that control, which a redraw between the press and its click would have taken away. The
// control the keyboard went to keeps it.
function ui_fddLeft() {
  const E = ui.els, m = ui.fdd && E && E.filters ? E.filters.querySelector('#uiFdd-' + ui.fdd) : null, a = document.activeElement;
  const box = m && m.closest('.fdd');
  if (ui.ptr || !box || !a || !a.isConnected || box.contains(a) || a.contains(box)) return;
  ui.fdd = null;
  ui_renderBars();
}
// a TASK, not a microtask: a box typed in and left with Tab fires its change before the keyboard reaches the next box,
// and a microtask would redraw inside that change, handing the keyboard back to the box just left. A synchronous
// ui_render() in between clears `pending`, so a redraw that already happened is not done twice.
function ui_schedule() {
  if (ui.pending) return;
  ui.pending = true;
  setTimeout(() => { if (ui.pending) ui_render(); }, 0);
}
// the store says the state changed (an import, a setting, a save): the figures are rebuilt and the page redrawn
// What moved and Performance to Plan keep their comparison while their pulls are the same tables, and an import writes the
// pulls on screen in place: a change to the plan forgets both (review, 9 Dec 2026: imported again in the same month, the
// What moved card and Plan vs Actual went on showing the pull the import had replaced)
function ui_stateChanged() { ui.chD = null; ui.ptp = null; ui_invalidate(); ui_schedule(); }

// ---------------------------------------------------------------------------------------------------------------
// ACTIONS
// ---------------------------------------------------------------------------------------------------------------
async function ui_busy(what, fn) {
  if (ui.busy) { ui_say('Still working on: ' + ui.busy + '. Try again in a moment.', 'info'); return; }
  ui.busy = what;
  try { await fn(); }
  catch (e) { ui_say(what + ' failed: ' + ((e && e.message) || e), 'err'); }
  finally { ui.busy = ''; }
}
function ui_result(r, fallback) {
  if (r && typeof r === 'object') ui_say(r.message || fallback, r.ok === false ? 'err' : 'ok');
  else ui_say(fallback, 'ok');
}

async function ui_import(fileList) {
  const files = [...(fileList || [])];
  if (!files.length) return;
  await ui_busy('the import', async () => {
    ui_say('Reading ' + files.map(f => '“' + f.name + '”').join(', ') + '…', 'info');
    // A SAVED PLAN is taken whole, on its own, never mixed with pulls: it is how a plan reaches a new copy of the tool
    // (review IMP-7). Read as a pull it was refused as a "truncated" workbook.
    const plans = files.filter(f => /\.html?$/i.test(String(f.name)));
    if (plans.length) {
      if (files.length > 1) {
        ui_say('Nothing was imported: a saved plan (' + plans.map(f => '“' + f.name + '”').join(', ') + ') is taken on its own, never with pulls '
          + 'or another plan. Import it by itself.', 'err');
        return;
      }
      if (!ui_need('takePlan', 'Taking a saved plan')) return;
      const text = new TextDecoder('utf-8').decode(await files[0].arrayBuffer());
      const r = SP.takePlan(text, files[0].name);
      if (r && r.ok) {
        ui.refused = null;
        ui_invalidate();
        if (ui.view === 'help' || !UI_VIEWS.some(([id]) => id === ui.view)) ui.view = UI_HOME;
      }
      ui_say((r && r.message) || 'The plan was not taken.', r && r.ok ? (r.warn ? 'warn' : 'ok') : 'err');   // warn: rows that count nowhere (review C11)
      ui_render();
      return;
    }
    if (!ui_need('parseFiles', 'Import')) return;
    const items = [];
    for (const f of files) items.push({ name: f.name, data: await f.arrayBuffer() });
    let parsed;
    try { parsed = await SP.parseFiles(items); }
    catch (e) {
      // a refused import changes nothing; the reason is said here and kept for the Import report view
      ui.refused = { message: (e && e.message) || String(e), report: (e && e.report) || null, at: new Date().toISOString() };
      ui_say((e && e.message) || String(e), 'err');
      ui_render();
      return;
    }
    if (!ui_need('applyImport', 'Import')) return;
    const r = await SP.applyImport(parsed);
    if (r && r.ok === false) {
      // the person declined the import's question (rows that look misfiled): nothing changed, as with a refusal
      ui.refused = { message: r.message, report: parsed.report || null, at: new Date().toISOString() };
      ui_say(r.message, 'err');
      ui_render();
      return;
    }
    ui.refused = null;
    ui_invalidate();
    if (ui.view === 'help' || !UI_VIEWS.some(([id]) => id === ui.view)) ui.view = UI_HOME;
    // an import that refused a file or placed rows that look misfiled is not a plain success, and does not look like one
    ui_say((r && r.message) || 'Imported.', r && r.warn ? 'warn' : 'ok');
    ui_render();
  });
  if (ui.els && ui.els.file) ui.els.file.value = '';   // the same file can be chosen again after a fix
}

// defer: for a text box left with Tab (see ui_schedule): the redraw waits until the keyboard has reached the next box
function ui_setSettings(patch, said, defer) {
  if (!ui_need('setSettings', 'Changing a setting')) { ui_render(); return false; }
  SP.setSettings(patch);
  ui_invalidate();
  // a change that puts the settings back as this file holds them leaves nothing unsaved, and the message says so: "Data
  // through set to Oct-2026" alone, with the month the file already had, read as a change to save (review SCR2-5)
  let clean = false;
  if (ui_fn('isDirty')) { try { clean = !SP.isDirty(); } catch (e) { clean = false; } }
  if (said) ui_say(said + (clean ? ' The settings are now as this file holds them: nothing is unsaved.' : ''), 'ok');
  if (defer) ui_schedule();
  else ui_render();
  return true;
}

// A DATE OR A MONTH BEING TYPED: Data through (below) and the CR's two dates (§75) are read by these, one rule for both.
// A browser's month and date boxes fire a change on every key that leaves their parts a whole date, so a year being typed
// arrives as 0002, 0020, 0202 and 2025, each of them taken: "202" and Tab once set the execution year to FY203 and blanked
// every goal (review S3). A value outside the box's range is never taken. While the box still has the keyboard it may be a
// date half typed, so it is only noted on the message line; when the box is left (ui_dateLeft) whatever it holds that was
// not taken is put back to the value in use, and the reason is said in the box's own words (review S12: a cleared box
// stayed blank while the figures went on using the old month, and the message named a YYYY-MM form the box never shows).
// A box the view draws again holds even a whole date typed until it is left or Enter is pressed (o.hold, review B1): the
// CR's "01 15 2027" was taken at its first "01" (4 Jan 2026), and the redraw that took it took the keyboard too, so the
// rest of the typing went nowhere; a year typed into CR ends was taken at 0002. A date picked from the browser's calendar
// comes with no key pressed in the box (ui_onKey marks the keys that type, __typed), and is taken at once.
// o, the box's own rules: el (the box), key (its name in ui.dateHint), ok(v), cur() (the value in use), back(cur) (what the
// box shows of it), take(v, left) (left: the keyboard is on its way to the next control), name, need, must, as(v) (in
// words), uses(cur) (what is used meanwhile), hold.
function ui_dateChanged(o, left) {
  const v = String(o.el.value || '').trim();
  // still being typed in: the box has the keyboard, or (a box that holds) a key was typed in it and it has not been left.
  // Chromium fires the change of a date box as its keyboard moves from one part to the next (month to day), when for that
  // moment the page itself has the keyboard, so the box's own mark is the one to trust.
  const cur = o.cur(), here = !left && (document.activeElement === o.el || (!!o.hold && !!o.el.__typed));
  if (!o.ok(v)) {
    if (!here) { ui_dateRefuse(o, v); return; }
    // still being typed (Tab inside the box moves between its parts and its calendar button): said, not taken
    ui.dateHint = o.key;
    ui_say(o.name + ' needs ' + o.need + '; until it has one, ' + o.uses(cur) + '.', 'info');
    return;
  }
  if (v === cur) {
    // typed back to the value in use: the note about a half-typed date no longer applies
    o.el.__typed = false;
    if (ui.dateHint === o.key) { ui.dateHint = ''; ui_say(''); }
    return;
  }
  if (o.hold && here && o.el.__typed) {
    ui.dateHint = o.key;
    ui_say(o.name + ' ' + o.as(v) + ' is used once you leave the box or press Enter.', 'info');
    return;
  }
  o.el.__typed = false;
  if (ui.dateHint === o.key) ui.dateHint = '';
  o.take(v, !!left);
}
function ui_dateRefuse(o, v) {
  const cur = o.cur();
  o.el.__typed = false;
  if (ui.dateHint === o.key) ui.dateHint = '';
  o.el.value = o.back(cur);
  ui_say(o.must + (v ? '' : '; the box was left empty') + '. It was not changed: it stays ' + (cur ? o.as(cur) : 'as it was') + '.', 'err');
}
// the box left, or Enter in it: what it holds is taken now (a whole date typed and held, or one left without a change
// event, as some browsers do) or refused
function ui_dateLeft(o, enter) {
  const v = String(o.el.value || '').trim();
  o.el.__typed = false;
  if (v === o.cur()) { if (ui.dateHint === o.key) { ui.dateHint = ''; ui_say(''); } return; }
  if (!o.ok(v)) ui_dateRefuse(o, v);
  else ui_dateChanged(o, !enter);
}

// DATA THROUGH is a month from Jan-1990 to Dec-2100, the box's own min and max. It sits in the top bar, which a redraw
// never replaces, so a whole month typed is taken at once (o.hold is not set).
const UI_ASOF_MIN = '1990-01', UI_ASOF_MAX = '2100-12';
function ui_asOfOk(v) { return /^\d{4}-(0[1-9]|1[0-2])$/.test(v) && v >= UI_ASOF_MIN && v <= UI_ASOF_MAX; }
function ui_asOfBox() {
  return { el: ui.els.asOf, key: 'asof', ok: ui_asOfOk, cur: () => ui_settings().asOf, back: cur => (ui_hasData() && cur ? cur : ''),
    take: v => ui_setSettings({ asOf: v }, 'Data through set to ' + SP.asOfLabel(v) + '; the execution year is ' + SP.fyText(SP.execYear(v)) + '.'),
    name: 'Data through', need: 'a month and a year from 1990 to 2100', must: 'Data through must be a month and year from January 1990 to December 2100',
    as: v => SP.asOfLabel(v), uses: cur => 'the figures use ' + (cur ? SP.asOfLabel(cur) : 'the month they had') };
}
function ui_asOfChanged() { ui_dateChanged(ui_asOfBox()); }
function ui_asOfLeft() { if (ui_hasData()) ui_dateLeft(ui_asOfBox()); }
function ui_firstChanged() {
  const raw = String(ui.els.first.value || '').trim();
  const n = Number(raw);
  if (!/^\d{4}$/.test(raw) || !Number.isInteger(n) || n < 1990 || n > 2100) {
    ui_say('First FY must be a year from 1990 to 2100. It was not changed.', 'err'); ui_drawTop(ui_model()); return;
  }
  if (n === ui_settings().firstFY) return;
  ui_setSettings({ firstFY: n }, 'First FY set to ' + SP.fyText(n) + '. Money for earlier years is counted nowhere and named in the Overview’s notes.');
}

function ui_goalChanged(el) {
  const k = el.getAttribute('data-curve'), i = Number(el.getAttribute('data-i'));
  if (!Object.prototype.hasOwnProperty.call(SP.GOALS_DEFAULT, k) || !(i >= 0 && i < 13)) return;
  const S = ui_settings();
  const goals = ui_copy(S.goals && typeof S.goals === 'object' ? S.goals : SP.goalsDefault());
  if (!Array.isArray(goals[k]) || goals[k].length !== 13) goals[k] = SP.GOALS_DEFAULT[k].slice();
  const t = String(el.value).trim().replace(/%$/, '').trim();
  let val;
  if (t === '') val = null;
  else {
    const n = Number(t);
    if (!/^[-+]?\d*\.?\d+$/.test(t) || !isFinite(n) || n < 0 || n > 100) {
      ui_say('A goal is a percentage from 0 to 100; “' + el.value + '” was not taken.', 'err');
      el.value = ui_pctText(goals[k][i]);
      return;
    }
    val = Number((n / 100).toPrecision(12));   // 8.33 -> 0.0833 exactly as typed, not 0.08330000000000001
  }
  if (goals[k][i] === val) {
    // said, so a refusal of an earlier value does not stay on the message line as if it were about this one (review S11)
    el.value = ui_pctText(val);
    ui_say('Goal unchanged: ' + (val === null ? 'that cell is blank (no goal)' : 'it is already ' + ui_pctText(val) + '%') + '.', 'info');
    return;
  }
  // named as the Authorized message names its block: which curve and column, what it was, what it is (review BP-9)
  const was = goals[k][i];
  goals[k][i] = val;
  const words = (UI_CURVES.find(c => c[0] === k) || [k, k])[1], col = i ? SP.MONTHS[i - 1] : 'Prior Yr';
  const pc = x => (x === null || x === undefined ? 'blank (no goal)' : ui_pctText(x) + '%');
  ui_setSettings({ goals }, 'OSD goal for ' + words + ', ' + col + ', set to ' + pc(val) + ' (was ' + pc(was) + '). The statuses are worked out again.', true);
}
function ui_authChanged(el) {
  const key = ui.reg.auth[Number(el.getAttribute('data-i'))];
  if (!key) return;
  const r = ui_readM(el.value);
  const S = ui_settings();
  const au = ui_copy(S.authorized && typeof S.authorized === 'object' ? S.authorized : {});
  if (r.err) { ui_say(r.err + ' Authorized was not changed.', 'err'); el.value = Object.prototype.hasOwnProperty.call(au, key) ? ui_mText(au[key]) : ''; return; }
  const [ap, fy] = key.split('|'), name = SP.apLabel(ap) + ' ' + SP.fyText(fy);
  // With a BAE report loaded, what stands in for a typed figure is the report's where it has one for the block (rule 8),
  // so the message says which, and how much: "Approved is shown in its place" would be untrue there. Whether the report
  // covers a block, and its figure, do not depend on what is typed, so the model on screen answers both.
  const M = ui_model(), b = ui_rep(M) ? M.blocks.find(x => x.key === key) : null;
  const repFig = b && b.covered ? '$' + SP.fmtMText(b.reportAuthorized) + 'M' : '';
  if (r.blank) {
    if (!Object.prototype.hasOwnProperty.call(au, key)) return;
    delete au[key];
    ui_setSettings({ authorized: au }, 'Authorized for ' + name + ' cleared; ' + (repFig ? 'the BAE report’s figure, ' + repFig + ', is used again.'
      : b ? 'the BAE report has no figure for it, so Approved is shown in its place.' : 'Approved is shown in its place.'), true);
    return;
  }
  // $0.00M, never "$-M": fmtM's lone dash is a table cell's zero, and inside a sentence it reads as a figure left out; a
  // negative Authorized (typed with a minus or in parentheses) is taken, as parseAmount reads it, and said to be one (S11)
  const said = '$' + SP.fmtMText(r.cents) + 'M' + (r.cents < 0 ? ', a negative amount' : '');
  if (au[key] === r.cents) { ui_say('Authorized for ' + name + ' unchanged: it is already ' + said + '.', 'info'); return; }
  au[key] = r.cents;
  ui_setSettings({ authorized: au }, 'Authorized for ' + name + ' set to ' + said + (r.rounded ? ' (rounded to the cent)' : '')
    + (repFig ? '; it is used in place of the BAE report’s ' + repFig : '') + '.', true);
}
function ui_specAdd() {
  const inp = document.getElementById('uiSpecNew');
  const v = inp ? String(inp.value).trim() : '';
  if (!v) { ui_say('Type a CCaR number to add.', 'err'); return; }
  const cur = Array.isArray(ui_settings().special) ? ui_settings().special.slice() : [];
  if (cur.some(x => SP.normKey(x) === SP.normKey(v))) { ui_say('“' + v + '” is already a special CCaR.', 'err'); return; }
  cur.push(v);
  ui_setSettings({ special: cur }, '“' + v + '” added to the special CCaRs.');
}
function ui_budgetChanged(el, what) {
  const b = ui.reg.budgets[Number(el.getAttribute('data-i'))];
  if (!b) return;
  const S = ui_settings();
  const all = ui_copy(S.budgets && typeof S.budgets === 'object' ? S.budgets : {});
  const cur = Object.prototype.hasOwnProperty.call(all, b.key) && all[b.key] && typeof all[b.key] === 'object' ? all[b.key] : {};
  if (what === 'svc') {
    const s = el.value === '' ? null : UI_SVC[Number(el.value)];
    if (s) cur.svc = s; else delete cur.svc;
  } else {
    const l = el.value === 'disc' || el.value === 'mand' ? el.value : null;
    if (l) cur.lane = l; else delete cur.lane;
  }
  if (cur.svc || cur.lane) all[b.key] = cur; else delete all[b.key];
  ui_setSettings({ budgets: all }, 'Budget “' + (b.name || '(blank)') + '”: ' + (what === 'svc' ? 'service ' + (cur.svc || 'by rule') : 'lane ' + (cur.lane ? SP.LANE_WORDS[cur.lane] : 'by rule')) + '.');
}

async function ui_picture(kind, i, pi) {
  const M = ui_model(), pb = pi === null || pi === undefined ? null : ui.reg.pblocks[pi];
  const b = pb ? pb.block : ui.reg.blocks[i], opt = pb ? { pmo: pb.pmo } : undefined;
  if (!M || !b) return;
  const what = pb ? SP.pictureName(b, opt) : b.apLabel + ' ' + SP.fyText(b.fy);
  if (kind === 'copy') {
    if (!ui_need('copyBlockPicture', 'Copy picture')) return;
    await ui_busy('copying the picture', async () => {
      ui_say('Drawing ' + what + '…', 'info');
      ui_result(await SP.copyBlockPicture(b, M, opt), 'The picture of ' + what + ' is on the clipboard.');
    });
  } else {
    if (!ui_need('blockPng', 'Save picture')) return;
    await ui_busy('saving the picture', async () => {
      const blob = await SP.blockPng(b, M, opt);
      const name = SP.download(pb ? what + '.png' : ui_pictureName(b), blob, 'image/png');
      ui_say('Saved “' + name + '” as a download: ' + SP.DOWNLOAD_WHERE, 'ok');
    });
  }
}
// §84 a Performance to Plan block as a slide picture, said in the switches' words where they hide anything
async function ui_ptpPicture(kind, i) {
  const b = ui.reg.ptp[i], X = ui_ptpData().X;
  if (!b || !X) return;
  const opt = { ptp: true, ptpPmo: b.pmo || null, shown: X.shown && !X.shown.all ? X.shown.text : '' }, what = SP.pictureName(b, opt);
  if (kind === 'copy') {
    if (!ui_need('copyBlockPicture', 'Copy picture')) return;
    await ui_busy('copying the picture', async () => { ui_say('Drawing ' + what + '…', 'info'); ui_result(await SP.copyBlockPicture(b, null, opt), 'The picture of ' + what + ' is on the clipboard.'); });
  } else {
    if (!ui_need('blockPng', 'Save picture')) return;
    await ui_busy('saving the picture', async () => {
      const name = SP.download(what + '.png', await SP.blockPng(b, null, opt), 'image/png');
      ui_say('Saved “' + name + '” as a download: ' + SP.DOWNLOAD_WHERE, 'ok');
    });
  }
}
async function ui_zip() {
  const M = ui_model();
  if (!M) return;
  if (!ui_need('allPicturesZip', 'Save all pictures')) return;
  await ui_busy('saving the pictures', async () => {
    const nPic = M.blocks.length + (M.pmos || []).reduce((n, p) => n + p.blocks.length, 0);
    ui_say('Drawing ' + nPic + ' pictures…', 'info');
    const blob = await SP.allPicturesZip(M);
    const name = SP.download('APEX pictures ' + SP.fyText(M.E) + ' - data through ' + M.asOfLabel + ' - ' + ui_today()
      + (M.shown.all ? '' : ' [filtered]') + '.zip', blob, 'application/zip');
    ui_say('Saved “' + name + '” (' + nPic + ' pictures) as a download: ' + SP.DOWNLOAD_WHERE, 'ok');
  });
}

function ui_onClick(ev) {
  const t = ev.target && ev.target.closest ? ev.target.closest('[data-act]') : null;
  if (!t || !ui.els.app.contains(t) || t.tagName === 'SELECT' || t.tagName === 'INPUT') return;
  const act = t.getAttribute('data-act');
  switch (act) {
    case 'view': {
      const v = t.getAttribute('data-v'), moved = v !== ui.view;
      if (v === 'sfwg' && ui.view !== 'sfwg') ui.sfwg.back = ui.view;   // §70 Exit SFWG mode goes back here
      if (v === 'outlook' && moved) { ui.ol.pmo = null; ui.ol.ap = null; }   // §93 Brad: "always to All PMOs to start"
      ui.view = v;
      ui.navOpen = false;   // a view chosen from the phone's menu folds it again
      ui_render();
      if (moved) ui_toTop();
      break;
    }
    case 'navtoggle':
      ui.navOpen = !ui.navOpen;
      ui_renderBars();
      break;
    case 'helpgo': {
      // a section of Help, from its list (review I08; the keeper's Help too since 5 Dec 2026): its heading takes the keyboard,
      // under the sticky top
      ev.preventDefault();
      const h = document.getElementById('uiHelpS' + Number(t.getAttribute('data-s')));
      if (h) { try { h.focus({ preventScroll: true }); h.scrollIntoView({ block: 'start' }); } catch (e) { /* nothing to move to */ } }
      break;
    }
    case 'skip':
      // the view itself takes the keyboard (it is focusable, tabindex -1), brought into view under the sticky top
      ev.preventDefault();
      try { ui.els.main.focus({ preventScroll: true }); ui.els.main.scrollIntoView({ block: 'start' }); } catch (e) { /* nothing to move to */ }
      break;
    case 'manage':
      ui.manage = !ui.manage;
      ui_renderBars();
      break;
    case 'topmore':   // §71 the phone's More: the top bar's buttons shown or folded; never saved
      ui.topMore = !ui.topMore;
      ui_renderBars();
      break;
    case 'fdd':   // §78 Services ▾ or Lanes ▾ opened or closed; one at a time
      ui.fdd = t.getAttribute('aria-expanded') === 'true' ? null : t.getAttribute('data-w');
      ui_renderBars();
      break;
    case 'fsvcall': {   // §78 every service on, or every one off
      const v = ui_copy(ui_view()) || {}, all = t.getAttribute('data-v') === '1';
      v.svc = {};
      UI_SVC.forEach(s => { v.svc[s] = all; });
      ui_setView(v);
      ui_invalidate();
      ui.focusTo = 'fdd:svc';
      ui_render();
      break;
    }
    case 'fchip': {   // §78 one narrowing taken off, the page drawn once; the keyboard goes to the chip that took its place, else to the one before it, else to Services ▾
      const N = ui_narrowings(), k = t.getAttribute('data-k'), j = N.findIndex(n => n.k === k);
      ui.focusTo = (j < 0 ? [] : [N[j + 1], N[j - 1]]).filter(Boolean).map(n => 'fchip:' + n.k).concat('fdd:svc');
      ui_held(() => ui_fUndo([k]));
      ui_render();
      break;
    }
    case 'fclear': {  // §78 everything that narrows this screen put back (ui_narrowings), the page drawn once, the message naming each, the keyboard on Services ▾; this browser's view, never the file's (§11)
      const N = ui_narrowings();
      ui_held(() => {
        ui_setView(SP.defaultView());
        ui_invalidate();
        ui_fUndo(N.filter(n => !n.sw).map(n => n.k));
      });
      ui.focusTo = 'fdd:svc';
      ui_render();
      ui_refocus(ui.els.filters.querySelector('[data-fkey="fdd:svc"]'));   // pressed by a pointer that gave it no focus, too
      ui_say(ui_clearedWords(N), 'ok');
      break;
    }
    case 'findsel':
      {
        // a requirement's key holds characters an attribute cannot carry, so the row names its place in the list
        const r = (ui.reqs || [])[Number(t.getAttribute('data-i'))];
        if (r) ui.find.sel = ui.find.sel === r.key ? '' : r.key;
      }
      ui_render();
      ui_findShow(false);
      break;
    case 'reqopen': {
      // from My PMO or the Award calendar: the requirement is opened on Find a requirement, with nothing narrowing the list
      const r = (ui.reqs || [])[Number(t.getAttribute('data-i'))];
      if (r) { ui.find = ui_findNew({ sel: r.key }); ui_findJump(); }
      break;
    }
    case 'pmogo': {
      // an office on the Charts view's scoreboard: My PMO, on that office
      ui_pmoRemember(t.getAttribute('data-k') || ''); ui.pmo.fy = null;
      ui.view = 'mypmo'; ui_render(); ui_toTop();
      break;
    }
    case 'reqfind': {
      // a Special CCaR's line on the Award calendar or My PMO: Find a requirement, searched for its number, so every part of it is
      // listed. A line of Unfunded or SRRB names its own appropriation and year, and the pickers are set to them (review I14), so
      // it lands on that line's requirement and not on the same number in other years; when one requirement is left, it is opened.
      const ap = t.getAttribute('data-ap'), fy = t.getAttribute('data-fy');
      ui.find = ui_findNew({ q: t.getAttribute('data-q') || '', ap: ap || null, fy: fy || null });
      const M = ui_hasData() ? ui_model() : null, hit = M ? ui_findList(M) : [];
      if (hit.length === 1) ui.find.sel = hit[0].key;
      ui_findJump();
      break;
    }
    case 'crtab': ui.cr.tab = t.getAttribute('data-v') || ''; ui_render(); break;
    case 'crdl': ui_crDownload(); break;
    case 'listdl':
      ui_listDownload(t.getAttribute('data-l'));
      break;
    case 'findclear':
      // §81 the Find box emptied; the picks stay (they have their own chips, and Clear all)
      ui.find.q = '';
      ui.focusTo = 'findq';
      ui_render();
      break;
    case 'olmode': {   // §101 the Outlook's Month or Annual
      ui.ol.mode = t.getAttribute('data-m') === 'annual' ? 'annual' : 'month';
      ui_render();
      break;
    }
    case 'olprint':   // §90 the browser's own print window: this page alone, one landscape sheet
    case 'plprint': {   // §117 Pulse's, one upright sheet
      try { window.print(); } catch (e) { ui_say('This browser could not open its print window.', 'warn'); }
      break;
    }
    case 'ovfy': {
      const f = t.getAttribute('data-fy');
      ui.ovFy = f === 'all' ? 'all' : Number(f);
      ui_render();
      break;
    }
    case 'help':
      if (ui.view === 'help') ui.view = ui.back || 'find';
      else { ui.back = ui.view; ui.view = 'help'; }
      ui_render();
      ui_toTop();
      break;
    case 'msgx': {
      ui_say('');
      // the button is gone: the keyboard goes to the view it was reading, never back to the top of the page
      const at = ui.els.nav.querySelector('[aria-pressed="true"]') || (ui.view === 'help' ? ui.els.help : null);
      (at || ui.els.main).focus({ preventScroll: true });
      break;
    }
    case 'import':
      if (!ui_fn('applyImport')) { ui_need('applyImport', 'Import'); break; }
      ui.els.file.click();
      break;
    case 'save': if (ui_need('saveFile', 'Save')) ui_busy('saving', async () => { ui_say('Saving…', 'info'); ui_result(await SP.saveFile(), 'Saved.'); ui_render(); }); break;
    case 'savecopy': if (ui_need('saveCopy', 'Save a copy')) ui_busy('saving a copy', async () => { ui_say('Saving a copy…', 'info'); ui_result(await SP.saveCopy(), 'Saved a copy.'); ui_render(); }); break;
    case 'export':
      if (!ui_hasData()) { ui_say('Import a CCaR pull first: there is nothing to export yet.', 'err'); break; }
      if (ui_need('exportExcel', 'Export Excel')) ui_busy('the export', async () => { ui_say('Writing the workbook…', 'info'); ui_result(await SP.exportExcel({ ptpPmo: ui.ptpPmo }), 'The workbook was written.'); });
      break;
    case 'ordreset': ui_ordReset(t.getAttribute('data-b')); ui_say('That table is back in the standard order: PMOs as listed, titles largest first.', 'ok'); ui_render(); break;
    case 'fullscreen': ui_fullscreen(); break;
    case 'tg': {
      const n = ui.reg.nodes.get(t.getAttribute('data-id'));
      if (!n) break;
      if (!ui.open.has(n.scope)) ui.open.set(n.scope, new Map());
      ui.open.get(n.scope).set(n.pk, t.getAttribute('aria-expanded') !== 'true');
      ui_render();
      break;
    }
    case 'copypic': ui_picture('copy', Number(t.getAttribute('data-b')), t.hasAttribute('data-p') ? Number(t.getAttribute('data-p')) : null); break;
    case 'ptppic': ui_ptpPicture(t.getAttribute('data-w'), Number(t.getAttribute('data-i'))); break;
    case 'savepic': ui_picture('save', Number(t.getAttribute('data-b')), t.hasAttribute('data-p') ? Number(t.getAttribute('data-p')) : null); break;
    case 'zip': ui_zip(); break;
    case 'pubdoc': ui_pubDownload(t.getAttribute('data-k'), t.getAttribute('data-m')); break;
    case 'pubzip': ui_pubZip(t.getAttribute('data-m')); break;
    case 'viewcopy': ui_viewCopy(); break;
    case 'ufropen': { const k = t.getAttribute('data-k'); ui.ufr.open = ui.ufr.open === k ? '' : k; ui_render(); break; }
    case 'ufrclear': ui.ufr = { pmo: null, ap: null, fy: null, status: null, kind: null, q: '', open: '' }; ui_render(); break;
    case 'ufrkind': { const v = t.getAttribute('data-v') || ''; ui.ufr.kind = v === '' ? null : v; ui_render(); break; }
    case 'srrbclear': ui.srrb = { pmo: null, ap: null, fy: null, q: '', ob: null }; ui_render(); break;
    case 'ystart': {
      // §84 one already set is replaced only after asking, naming both pulls (review, 9 Dec 2026): the pull it replaces leaves
      // the file at the next Save, as a cleared one does, and Clear asks first ("Concur on Clear")
      const ap = t.getAttribute('data-ap'), w = t.getAttribute('data-w'), a = SP.APS.find(x => x.id === ap), y = SP.yearStartOf(ap);
      const st = ui_state(), p = st && st.pulls ? (w === 'current' ? st.pulls.current : w === 'previous' ? st.pulls.previous : {})[ap] : null;
      if (a && y && p && p.importedAt !== y.importedAt) {
        const was = ui_when(y.importedAt) || 'an earlier date', now = ui_when(p.importedAt) || 'an earlier date';
        let yes = false;
        try { yes = !!window.confirm('Use the pull of ' + now + ' as the start of the year for ' + a.label + ', in place of the pull of ' + was + '?\n\n'
          + 'Plan vs Actual, and What changed and What moved when set to Since the start of the year, then compare ' + a.label + ' with the pull of ' + now + '. '
          + 'The pull of ' + was + ' leaves the file when you Save; after that only importing it again brings it back.'); } catch (e) { yes = false; }
        if (!yes) { ui_say('The start of the year for ' + a.label + ' is kept: the pull of ' + was + '.', 'info'); break; }
      }
      const r = SP.setYearStart(ap, w);
      ui_say(r.message, r.ok ? 'info' : 'warn'); ui_render(); break;
    }
    case 'anufr': {
      // §101 the unfunded lists loaded now become the start of the year's, for the appropriations on the page; it asks first
      const aps = (t.getAttribute('data-ap') || '').split(',').filter(ap => SP.yearStartOf(ap)), names = aps.map(ap => SP.apLabel(ap));
      if (!aps.length) break;
      let yes = false;
      try { yes = !!window.confirm('Keep the unfunded list loaded now as the start of the year’s, for ' + ui_andW(names) + '?\n\n'
        + 'The list kept when the start of the year was set is replaced. The Annual Outlook then counts unfunded from the list loaded now.'); } catch (e) { yes = false; }
      if (!yes) { ui_say('The unfunded list at the start of the year is kept as it was.', 'info'); break; }
      const msgs = aps.map(ap => SP.setYearStartUfr(ap));
      ui.focusTo = 'anufr';
      ui_say(msgs.map(r => r.message).join(' '), msgs.every(r => r.ok) ? 'info' : 'warn'); ui_render(); break;
    }
    case 'yclear': {
      // §84 Brad, 9 Dec 2026: "Concur on Clear": it asks first, naming the pull, and the screens go back to the last (or held) pull
      const ap = t.getAttribute('data-ap'), a = SP.APS.find(x => x.id === ap), y = SP.yearStartOf(ap);
      if (!a || !y) break;
      let yes = false;
      try { yes = !!window.confirm('Clear the start of the year for ' + a.label + ' (the pull of ' + (ui_when(y.importedAt) || 'an earlier date') + ')?\n\n'
        + 'Plan vs Actual has nothing to measure ' + a.label + ' against until you set another, and What changed and What moved compare with the last (or held) pull. '
        + 'The pull leaves the file when you Save; after that only importing it again brings it back.'); } catch (e) { yes = false; }
      if (!yes) { ui_say('The start of the year for ' + a.label + ' is kept.', 'info'); break; }
      const r = SP.clearYearStart(ap);
      ui.focusTo = 'ystart:' + ap + ':current';   // the button that sets one again, where Clear was (else the keyboard fell to the view)
      ui_say(r.message, r.ok ? 'info' : 'warn'); ui_render(); break;
    }
    case 'since': { ui.since = t.getAttribute('data-w') === 'start' ? 'start' : 'last'; ui_render(); break; }
    case 'ptpfy': { const f = t.getAttribute('data-fy'); ui.ptpFy = f === 'all' ? 'all' : Number(f); ui_render(); break; }
    case 'hold': case 'release': {
      const ap = t.getAttribute('data-ap'), r = act === 'hold' ? SP.holdPull(ap, t.getAttribute('data-w')) : SP.releasePull(ap);
      // the button that undoes it, where the one pressed was (else the keyboard fell to the view)
      if (r.ok) ui.focusTo = act === 'hold' ? 'release:' + ap : 'hold:' + ap + ':current';
      ui_say(r.message, r.ok ? 'info' : 'warn'); ui_render(); break;
    }
    case 'srrbob': { const v = t.getAttribute('data-v') || ''; ui.srrb.ob = v === '' ? null : v; ui_render(); break; }
    case 'ufrap': { const v = t.getAttribute('data-v') || ''; ui.ufr.ap = v === '' ? null : v; ui_render(); break; }
    case 'ufrreset': {
      const gk = t.getAttribute('data-g');
      if (ui_fn('setUfrRank') && SP.setUfrRank(gk, null)) ui_say('That list is back in the tracker’s ranks; your ranking of it was taken off.', 'ok');
      ui_render(); break;
    }
    // §69 the keeper's own lines
    // §110 Sustainment Pulse
    // §117 one handler for every Edit (data-v the item's id; '' for a message is this month's, written or new) and every Add
    case 'pledmsg': case 'pledmeet': case 'pledpoc': case 'pledall': case 'pledrole':
    case 'pladd': { const k = act === 'pladd' ? t.getAttribute('data-v') : UI_PL_ED[act];
      if (!ui_plCan() || (act === 'pladd' && !UI_PL_POCF.includes(k))) break;
      ui_plOpen(k, act === 'pladd' ? null : t.getAttribute('data-v') || null); ui_render(); ui_plFocus(); break; }
    case 'plmove': { ui_plMove(Number(t.getAttribute('data-v'))); break; }
    case 'plcolmove': { ui_plColMove(Number(t.getAttribute('data-i')), Number(t.getAttribute('data-v'))); break; }
    case 'plsave': { ui_plSave(false); if (ui.pl.ed) ui_plFocus(); break; }
    case 'pldel': { ui_plSave(true); break; }
    case 'plcancel': { ui.focusTo = ui_plBack(ui.pl.ed); ui.pl.ed = null; ui_render(); break; }
    case 'plall': { ui.pl.all = !ui.pl.all; ui_render(); break; }   // §111 Every date
    case 'plread': { const v = t.getAttribute('data-v'); ui.pl.read = v || null; ui.pl.ed = null; ui_render(); break; }
    case 'ufradd': { ui_edOpen(null, t.getAttribute('data-v') === 'rs' ? 'rs' : 'list'); ui_render(); ui_edFocus(); break; }
    case 'ufredit': { const e = ui.reg.ufrEd && ui.reg.ufrEd[Number(t.getAttribute('data-i'))]; if (e) { ui_edOpen(e, ui_rsLive() ? 'rs' : 'list'); ui_render(); ui_edFocus(); } break; }
    case 'ufredsave': { ui_edSave(); ui_edFocus(); break; }
    case 'ufredcancel': { ui.ufrEd = null; ui_render(); break; }
    case 'ufredback': { const F = ui.ufrEd; if (F && SP.ufrRevertLine(F.key)) ui_say('“' + (F.was && F.was.title) + '” is the tracker’s line again: your edit is taken off. It keeps its rank.', 'ok'); ui.ufrEd = null; ui_render(); break; }
    case 'ufreddel': { const F = ui.ufrEd; if (!F) break;
      const t0 = F.snap.title || '(no title)';
      if (SP.ufrDeleteLine(F.key, F.snap))
        ui_say('Deleted “' + t0 + '”. It is under Deleted lines below the list, where Restore puts it back in its place.'
          + (F.mandParts && F.mandParts.length ? ' The Mandatory plan event' + (F.mandParts.length === 1 ? ' “' + F.mandParts[0] + '” it was combined with stays on the list as a Mandatory line: CCaR has it.' : 's it was combined with stay on the list as Mandatory lines: CCaR has them.') : '') + ' Save to keep this in the file.', 'ok');
      ui.ufrEd = null; ui_render(); break; }
    case 'ufrrestore': { const k = ui.reg.ufrDel && ui.reg.ufrDel[Number(t.getAttribute('data-i'))]; if (k && SP.ufrRestoreLine(k)) ui_say('Restored: the line is back on the list, in its place.', 'ok'); ui_render(); break; }
    case 'ufrorph': { const k = ui.reg.ufrOrph && ui.reg.ufrOrph[Number(t.getAttribute('data-i'))]; if (k && SP.ufrDropOrphan(k)) ui_say('Dropped your change to a line the tracker no longer has.', 'ok'); ui_render(); break; }
    case 'rs': { const on = t.getAttribute('data-v') === 'on' && ui_rsCan(); ui.rs.on = on; ui.rs.moved = null; if (on) { ui.rs.ap = null; ui.rs.fy = null; } ui_render(); try { window.scrollTo(0, 0); } catch (e) { /* jsdom */ } break; }
    // §70 SFWG mode
    case 'sfwg': { const b = ui.sfwg.back && ui.sfwg.back !== 'sfwg' ? ui.sfwg.back : UI_HOME; ui.view = b; ui_render(); ui_toTop(); break; }
    case 'sfby': { ui.sfwg.by = t.getAttribute('data-v') === 'rank' && ui_sfRankCan() ? 'rank' : 'pmo'; ui.sfwg.moved = null; ui_render(); break; }   // §89
    case 'sfmv': {
      const e = ui.reg.sfr && ui.reg.sfr[Number(t.getAttribute('data-i'))], w = t.getAttribute('data-to');
      if (e && ui_sfRankCan()) ui_sfRank(e, w === 'top' ? 1 : w === 'up' ? e.pos - 1 : e.pos + 1);
      return;
    }
    case 'sfrkoff': {
      const gk = ui.sfwg.ap + '|' + ui.sfwg.fy;
      let yes = false;
      try { yes = window.confirm('Take the SFWG’s ranking off the funded requirements of ' + SP.apLabel(ui.sfwg.ap) + ' ' + SP.fyText(ui.sfwg.fy) + '? They go back to largest first. The ticks and notes stay.'); } catch (e) { yes = false; }
      if (yes && ui_sfRankCan() && SP.sfwgSetRank(gk, null)) { ui.sfwg.moved = null; ui_say('The funded requirements of ' + SP.apLabel(ui.sfwg.ap) + ' ' + SP.fyText(ui.sfwg.fy) + ' are back to largest first. Save to keep that in this page’s file.', 'ok'); }
      ui_render(); break;
    }
    case 'sfrkgone': {
      const gk = ui.sfwg.ap + '|' + ui.sfwg.fy, M0 = ui_model(), F0 = M0 ? ui_sfFunded(M0, ui.sfwg.ap, ui.sfwg.fy) : null, list = SP.sfwgMarks().rank[gk];
      if (F0 && Array.isArray(list) && ui_sfRankCan()) {
        const gone = new Set(SP.sfwgRankGone(F0.pmos.flatMap(p => p.reqs), list));
        if (gone.size && SP.sfwgSetRank(gk, list.filter(k => !gone.has(k)))) ui_say(SP.fmtInt(gone.size) + (gone.size === 1 ? ' requirement no longer funded is' : ' requirements no longer funded are') + ' out of the ranking. Save to keep that in this page’s file.', 'ok');
      }
      ui_render(); break;
    }
    case 'sfap': { ui.sfwg.ap = t.getAttribute('data-v') || null; ui.rs.moved = null; ui.sfwg.moved = null; ui.sfwg.open = new Set(); ui_render(); break; }
    case 'sftab': { ui.sfwg.tab = t.getAttribute('data-v') === 'ufr' && ui_rsCan() ? 'ufr' : 'funded'; ui.rs.moved = null; ui.ufrEd = null; ui_render(); break; }
    case 'sfopen': { const e = ui.reg.sf && ui.reg.sf[Number(t.getAttribute('data-i'))]; if (e) { if (ui.sfwg.open.has(e.key)) ui.sfwg.open.delete(e.key); else ui.sfwg.open.add(e.key); ui_render(); } break; }
    case 'sfpmo': { const k = t.getAttribute('data-k'); if (ui.sfwg.closed.has(k)) ui.sfwg.closed.delete(k); else ui.sfwg.closed.add(k); ui_render(); break; }
    case 'sfclear': {
      const ap = ui.sfwg.ap, fy = ui.sfwg.fy;
      let yes = false;
      try { yes = !!window.confirm('Take every Discussed tick off ' + SP.apLabel(ap) + ' ' + SP.fyText(fy) + '? The notes stay.'); } catch (e) { yes = false; }
      if (!yes || !ui_fn('sfwgClearDiscussed')) break;
      const n = SP.sfwgClearDiscussed(ap, fy);
      ui_say(n ? SP.fmtInt(n) + ' Discussed tick' + (n === 1 ? '' : 's') + ' taken off ' + SP.apLabel(ap) + ' ' + SP.fyText(fy) + '. The notes stay. Save to keep it in this page’s file.' : 'No Discussed tick to take off.', 'ok');
      ui.focusTo = 'sfsort'; ui_render(); break;
    }
    case 'rsap': { ui.rs.ap = t.getAttribute('data-v') || null; ui.rs.moved = null; ui_render(); break; }
    case 'rsmv': {
      const e = ui.reg.ufr && ui.reg.ufr[Number(t.getAttribute('data-i'))], w = t.getAttribute('data-to');
      if (e) ui_ufrRank(e, w === 'top' ? 1 : w === 'up' ? e.pos - 1 : e.pos + 1);
      return;
    }
    case 'rsopen': { const k = t.getAttribute('data-k'); ui.ufr = { pmo: null, ap: ui.rs.ap, fy: ui.rs.fy, status: null, kind: null, q: '', open: k }; ui.rs.on = false; ui.rs.moved = null; ui_render(); break; }
    case 'ufrpair': {
      const e = ui.reg.ufrPair && ui.reg.ufrPair[Number(t.getAttribute('data-i'))];
      if (e && ui_fn('setUfrPair') && SP.setUfrPair(e.key, e.v === '' ? 'y' : e.v))
        ui_say((e.v === 'n' ? 'Kept separate: ' : 'Combined into one line: ') + 'tracker “' + e.x.trk + '” and Mandatory “' + e.x.mand + '” (CCaR ' + e.x.ccar + '). Save to keep it in this page’s file.', 'ok');
      ui_render(); return;
    }
    case 'ufrforget': {
      const st = ui_state() || {}, X = SP.ufrRanked(ui_pubState().lists, st.ufrRank);
      let n = 0;
      for (const gk of Object.keys(st.ufrRank || {})) {
        const g = X.groups[gk], have = new Set(g ? g.order : []), keep = (st.ufrRank[gk] || []).filter(e => have.has(e.k));
        n += (st.ufrRank[gk] || []).length - keep.length;
        SP.setUfrRank(gk, keep.length ? keep : null);
      }
      ui_say(SP.fmtInt(n) + ' line' + (n === 1 ? '' : 's') + ' no longer on the tracker ' + (n === 1 ? 'was' : 'were') + ' taken out of your ranking.', 'ok');
      ui_render(); break;
    }
    case 'lastpick': { const f = document.getElementById('uiLastFile'); if (f) f.click(); break; }
    case 'ufrpick': { const f = document.getElementById('uiUfrFile'); if (f) f.click(); break; }
    case 'descpick': { const f = document.getElementById('uiDescFile'); if (f) f.click(); break; }
    case 'embpick': { const f = document.getElementById('uiEmbFile'); if (f) f.click(); break; }
    case 'embdel': if (ui_need('setPublish', 'Emblem')) { SP.setPublish({ emblem: null }); ui_say('The built-in emblem is printed again.', 'ok'); ui_render(); } break;
    case 'ufrdel': {
      // asked first, naming the year and what goes (review B10): one press took a year's list away, and only importing the
      // tracker again brings it back. What goes is the tracker's lines as imported (the list in the plan, not Settings' count,
      // which adds the lines typed in); what is kept is said too. Cancel changes nothing.
      const fy = t.getAttribute('data-fy'), st = ui_state() || {}, f = st.ufr && st.ufr[fy];
      if (!f || !Array.isArray(f.lines) || !ui_need('removeUfr', 'Remove')) break;
      const n = f.lines.length, tot = f.lines.reduce((s, l) => s + (Number(l.total) || 0), 0);
      let yes = false;
      try {
        yes = !!window.confirm('Remove the ' + SP.fyText(fy) + ' unfunded list, “' + (f.name || 'unnamed file') + '”: its ' + SP.fmtInt(n) + ' line' + (n === 1 ? '' : 's') + ', ' + SP.fmtUsd(tot)
          + ', as the tracker has ' + (n === 1 ? 'it' : 'them') + '? Only importing the tracker again brings ' + (n === 1 ? 'it' : 'them') + ' back. Lines added by hand, ranks and changes made to its lines are kept.');
      } catch (e) { yes = false; }
      if (yes && SP.removeUfr(fy)) { ui_say('The ' + SP.fyText(fy) + ' unfunded list was removed. Required on ' + SP.fyText(fy) + ' lines is Approved again.', 'ok'); ui_render(); }
      break;
    }
    case 'naclear': ui.naF = { ap: '', fy: '', pmo: '', pmoLabel: '' }; ui_render(); break;
    case 'diff': {
      const k = ui.reg.diff[Number(t.getAttribute('data-i'))];
      if (k) { if (ui.diffOpen.has(k)) ui.diffOpen.delete(k); else ui.diffOpen.add(k); ui_render(); }
      break;
    }
    case 'goalreset': ui_setSettings({ goals: SP.goalsDefault() }, 'Goals reset to v12’s curves.'); break;
    case 'specadd': ui_specAdd(); break;
    case 'specdel': {
      const s = ui.reg.special[Number(t.getAttribute('data-i'))];
      if (s === undefined) break;
      const cur = (Array.isArray(ui_settings().special) ? ui_settings().special : []).filter(x => x !== s);
      // the Remove that was pressed is gone, or now names the next CCaR: the keyboard goes to the Remove in its place,
      // else the last one, else the box that adds one (review S10; it used to drop to the top of the view, WCAG 2.4.3)
      const i = Number(t.getAttribute('data-i'));
      ui.focusTo = cur.length ? 'specdel:' + Math.min(i, cur.length - 1) : 'specnew';
      ui_setSettings({ special: cur }, '“' + s + '” is no longer a special CCaR.');
      break;
    }
    case 'specreset': ui_setSettings({ special: SP.SPECIAL_CCARS_DEFAULT.slice() }, 'Special CCaRs reset to ' + SP.SPECIAL_CCARS_DEFAULT.join(', ') + '.'); break;
  }
}
function ui_onChange(ev) {
  const t = ev.target;
  if (!t || !ui.els) return;
  if (t === ui.els.file) { ui_import(t.files); return; }
  if (t === ui.els.asOf) { ui_asOfChanged(); return; }
  if (t === ui.els.first) { ui_firstChanged(); return; }
  const act = t.getAttribute && t.getAttribute('data-act');
  switch (act) {
    // A FILE BOX IS EMPTIED AS SOON AS ITS FILES ARE TAKEN (review B8), as the import box is after its import: one left
    // holding its file fired no change when the same file was chosen again, so nothing happened and nothing was said.
    // Import from last version's box is drawn once with the page and was never emptied; the others were only when the
    // view was drawn again, which a refused descriptions file or an unreadable emblem did not do.
    case 'lastfile': case 'ufrfile': case 'descfile': case 'embfile': {
      const files = [...(t.files || [])];
      t.value = '';
      ({ lastfile: ui_lastImport, ufrfile: ui_ufrImport, descfile: ui_descImport, embfile: ui_embImport })[act](files);
      return;
    }
    case 'pubfy': {
      const R = ui_pubReady(), all = R ? R.D.allFys : [], y = Number(t.getAttribute('data-fy'));
      const cur = new Set(ui.pub.fys === null ? all : ui.pub.fys);
      if (t.checked) cur.add(y); else cur.delete(y);
      ui.pub.fys = all.every(x => cur.has(x)) ? null : all.filter(x => cur.has(x));
      ui_render(); return;
    }
    case 'pubmiss': ui.pub.miss = !!t.checked; ui_render(); return;
    case 'pubnoemb': if (ui_need('setPublish', 'Emblem')) { SP.setPublish({ noEmblem: !!t.checked }); ui_render(); } return;
    // a text box's change comes as it is left with Tab: the redraw waits until the keyboard has reached the next control
    // (ui_schedule), as Settings' boxes do; drawn at once it handed the keyboard to the page (review B4)
    case 'pubdesc': if (ui_need('setPublish', 'Descriptions')) { SP.setPublish({ desc: { [t.getAttribute('data-k')]: t.value } }); ui_schedule(); } return;
    case 'pubfm': if (ui_need('setPublish', 'Publish')) { SP.setPublish({ fm: { [t.getAttribute('data-ap')]: t.value } }); ui_schedule(); } return;
    case 'pubhead': if (ui_need('setPublish', 'Publish')) { SP.setPublish({ [t.getAttribute('data-f')]: t.value }); ui_schedule(); } return;
    case 'calf': case 'chf': {
      const f = t.getAttribute('data-f');
      if (f === 'pmo' || f === 'ap' || f === 'fy' || (f === 'ipt' && act === 'chf')) { ui[act === 'chf' ? 'ch' : 'cal'][f] = t.value === UI_FIND_ALL ? null : t.value.slice(1); ui_render(); }
      return;
    }
    case 'ufrrank': { const e = ui.reg.ufr && ui.reg.ufr[Number(t.getAttribute('data-i'))]; if (e) ui_ufrRank(e, t.value, true); return; }
    case 'ufrmx': case 'ufrms': {
      const e = ui.reg.ufrMand && ui.reg.ufrMand[Number(t.getAttribute('data-i'))], f = act === 'ufrmx' ? 'exec' : 'sfcb';
      if (e && ui_fn('setUfrMandStatus') && SP.setUfrMandStatus(e.key, f, t.value)) ui_say((f === 'exec' ? 'Exec ready?' : 'SFCB Action') + ' for “' + e.title + '” is ' + (String(t.value).trim() ? '“' + String(t.value).trim() + '”' : 'blank') + '. Save to keep it in this page’s file.', 'ok');
      ui_render(); return;
    }
    case 'ufrlx': case 'ufrls': {   // §74 a tracker line's (or an added line's) Exec ready? or SFCB Action, through its §69 edit
      const e = ui.reg.ufrEd && ui.reg.ufrEd[Number(t.getAttribute('data-i'))], f = act === 'ufrlx' ? 'exec' : 'sfcb', w = f === 'exec' ? 'Exec ready?' : 'SFCB Action';
      if (e && ui_edCan()) {
        const r = SP.ufrEditLine(e.key, { title: e.now.title, ccar: e.now.ccar, pmo: e.now.pmo, cents: e.now.cents.slice(), [f]: t.value }, e.was);
        if (r && r.ok) ui_say(w + ' for “' + (e.now.title || '(no title)') + '” is ' + (String(t.value).trim() ? '“' + String(t.value).trim() + '”' : 'blank')
          + (!e.added && String(t.value) === String(e.was[f] || '') ? ', the tracker’s own.' : '.') + ' Save to keep it in this page’s file.', 'ok');
        else ui_say('Not changed: ' + ((r && r.why) || 'the change was refused') + '.', 'err');
      }
      ui_render(); return;
    }
    case 'ufrmand': {
      if (ui_fn('setUfrMandatory') && SP.setUfrMandatory(t.checked === true))
        ui_say(t.checked ? 'Mandatory plan events are listed as unfunded on this page. The spend plan pages and the PDFs are not changed.' : 'Mandatory plan events are no longer listed as unfunded: the list is the UFR tracker alone.', 'ok');
      ui_render();
      return;
    }
    case 'crd': {   // §75 a CR date: typed, taken when the box is left or on Enter; picked from the calendar, at once (ui_dateChanged)
      const f = t.getAttribute('data-f');
      if (f === 'start' || f === 'end') ui_dateChanged(ui_crBox(t));
      return;
    }
    case 'srrbf': {
      const f = t.getAttribute('data-f');
      if (['pmo', 'ap', 'fy'].includes(f)) { ui.srrb[f] = t.value === UI_FIND_ALL ? null : t.value.slice(1); ui_render(); }
      return;
    }
    case 'ufredf': { ui_edRead(); return; }
    case 'plf': { ui_plRead(); if (t.getAttribute('data-f') === 'k' || /\.na$/.test(t.getAttribute('data-f') || '')) ui_render(); return; }   // §110; §111 Other shows its Name box; §113 N/A hides a column's boxes
    case 'sffy': { ui.sfwg.fy = t.value || null; ui.rs.moved = null; ui.sfwg.moved = null; ui.sfwg.open = new Set(); ui_render(); return; }
    case 'sfrank': { const e = ui.reg.sfr && ui.reg.sfr[Number(t.getAttribute('data-i'))]; if (e && ui_sfRankCan()) ui_sfRank(e, t.value, true); return; }   // §89
    case 'sfsort': { ui.sfwg.sort = UI_SF_SORT.some(x => x[0] === t.value) ? t.value : 'big'; ui_render(); return; }
    case 'sfshow': { ui.sfwg.show = UI_SF_SHOW.some(x => x[0] === t.value) ? t.value : ''; ui_render(); return; }
    case 'sfdone': {
      const e = ui.reg.sf && ui.reg.sf[Number(t.getAttribute('data-i'))];
      if (e && ui_sfCan() && SP.sfwgSetDiscussed(e.key, t.checked === true)) ui_say('“' + e.title + '” is ' + (t.checked ? 'marked Discussed' : 'no longer marked Discussed') + '. Save to keep it in this page’s file.', 'ok');
      ui_render(); return;
    }
    case 'sfnote': {
      const e = ui.reg.sf && ui.reg.sf[Number(t.getAttribute('data-i'))];
      if (!e || !ui_sfCan()) return;
      const r = SP.sfwgSetNote(e.key, t.value);
      if (!r.ok) ui_say('The note on “' + e.title + '” was not kept: ' + r.why + '.', 'err');
      else if (r.changed) ui_say((String(t.value).trim() ? 'Note on “' + e.title + '” kept.' : 'Note on “' + e.title + '” taken off.') + ' Save to keep it in this page’s file.', 'ok');
      ui_schedule(); return;   // a text box left with Tab: the redraw waits for the keyboard (review B4)
    }
    case 'rsfy': { ui.rs.fy = t.value || null; ui.rs.moved = null; ui_render(); return; }
    case 'olap': {   // §101 the Annual Outlook's appropriation
      ui.ol.ap = t.value === UI_FIND_ALL ? null : t.value.slice(1);
      ui_render();
      return;
    }
    case 'crpmo': {   // §106 CR Cash Needs' PMO
      ui.cr.pmo = t.value === UI_FIND_ALL ? null : t.value.slice(1);
      ui_render();
      return;
    }
    case 'ptppmo': {  // §105 Plan vs Actual's PMO
      ui.ptpPmo = t.value === UI_FIND_ALL ? null : t.value.slice(1);
      ui_render();
      return;
    }
    case 'olpmo': {   // §93 the Monthly Outlook's PMO
      ui.ol.pmo = t.value === UI_FIND_ALL ? null : t.value.slice(1);
      ui_render();
      return;
    }
    case 'ufrf': {
      const f = t.getAttribute('data-f');
      if (['pmo', 'ap', 'fy', 'status'].includes(f)) { ui.ufr[f] = t.value === UI_FIND_ALL ? null : t.value.slice(1); ui_render(); }
      return;
    }
    case 'pmof': {
      const f = t.getAttribute('data-f');
      if (f === 'fy') ui.pmo.fy = t.value === UI_FIND_ALL ? null : t.value.slice(1);
      else if (f === 'pmo') ui_pmoRemember(t.value.slice(1));
      else if (f === 'win') ui.pmo.win = Number(t.value.slice(1)) || 3;
      else return;
      ui_render();
      return;
    }
    case 'findf': {
      const f = t.getAttribute('data-f');
      // "All" is its own choice, never the empty key: (no PMO) is a PMO a reader can pick, and its key is ''
      if (f === 'pmo' || f === 'ap' || f === 'fy' || f === 'st') { ui.find[f] = t.value === UI_FIND_ALL ? null : t.value.slice(1); ui_render(); }
      else if (f === 'ord') { const v = t.value.slice(1); ui.find.ord = UI_FIND_ORD.some(o => o[0] === v) ? v : ''; ui_render(); }
      return;
    }
    case 'svc': case 'lane': {
      const v = ui_copy(ui_view()) || {};
      if (act === 'svc') { const s = UI_SVC[Number(t.getAttribute('data-i'))]; if (!s) return; (v.svc = v.svc || {})[s] = !!t.checked; }
      else { const l = t.getAttribute('data-l'); if (l !== 'disc' && l !== 'mand') return; (v.lane = v.lane || {})[l] = !!t.checked; }
      ui_setView(v);
      ui_invalidate();
      ui_render();
      break;
    }
    case 'lvl': {
      const scope = ui.reg.scopes[Number(t.getAttribute('data-s'))];
      const n = Number(t.value);
      if (!scope || !(n >= 1 && n <= 4)) return;
      ui.level.set(scope, n);
      ui.open.delete(scope);          // "Expand to" is the whole block: rows opened or closed by hand follow it
      ui_render();
      break;
    }
    case 'pmo': { const k = ui.reg.pmos[Number(t.value)]; if (k !== undefined) { if (SP.PMO_LINKS === false) ui.pmoKey = k; else ui_pmoRemember(k); ui_render(); } break; }   // an IPT picked for another PMO is taken off as the page is drawn (§58)
    case 'ipt': { const k = t.value === '' ? null : ui.reg.ipts && ui.reg.ipts[Number(t.value)]; ui.ipt = k === undefined ? null : k; ui.iptPmo = ui.pmoKey; ui_render(); break; }
    case 'naf': {
      const f = t.getAttribute('data-f');
      if (f === 'ap') ui.naF.ap = t.value;
      else if (f === 'fy') ui.naF.fy = t.value;
      // 'k:' + the PMO's normKey, never its spelling: one PMO is one choice however its rows write it (§4.4)
      else if (f === 'pmo') {
        ui.naF.pmo = t.value === '' ? '' : (ui.reg.naPmos[Number(t.value)] ?? '');
        ui.naF.pmoLabel = t.value === '' ? '' : (ui.reg.naPmoLabels[Number(t.value)] ?? '');
      }
      ui_render();
      break;
    }
    case 'goal': ui_goalChanged(t); break;
    case 'auth': ui_authChanged(t); break;
    case 'bsvc': ui_budgetChanged(t, 'svc'); break;
    case 'blane': ui_budgetChanged(t, 'lane'); break;
  }
}
// FULL SCREEN (§46): the browser's own full screen, on a button, for this page only. A page cannot enter it by itself:
// the browser lets it in only on a click, and Esc (or the button again) leaves it. Hidden where the browser has none
// (an iPhone's Safari).
function ui_fsSync() {
  const b = ui.els && ui.els.fs;
  if (!b) return;
  const can = !!(document.fullscreenEnabled && document.documentElement.requestFullscreen), on = !!document.fullscreenElement;
  b.hidden = !can;
  b.textContent = on ? 'Exit full screen' : 'Full screen';
  b.setAttribute('aria-pressed', on ? 'true' : 'false');
  b.title = on ? 'Leave full screen (Esc also leaves it)' : 'Fill the screen with APEX; Esc leaves full screen';
}
function ui_fullscreen() {
  try {
    if (document.fullscreenElement) { const p = document.exitFullscreen(); if (p && p.catch) p.catch(() => {}); }
    else { const p = document.documentElement.requestFullscreen(); if (p && p.catch) p.catch(() => ui_say('This browser did not allow full screen here.', 'err')); }
  } catch (e) { ui_say('This browser did not allow full screen here.', 'err'); }
}
function ui_onKey(ev) {
  // §75 a CR date box: Enter takes what it holds; a key that types in it (not one that only moves, opens its calendar or
  // leaves) marks it typed, so the change the browser fires for each whole date waits for the box to be left (ui_dateChanged)
  const tg = ev.target;
  if (tg && tg.getAttribute && tg.getAttribute('data-act') === 'crd') {
    if (ev.key === 'Enter') { ev.preventDefault(); ui_dateLeft(ui_crBox(tg), true); return; }
    if (!ev.altKey && !ev.ctrlKey && !ev.metaKey && (ev.key.length === 1 || ['Backspace', 'Delete', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(ev.key))) tg.__typed = true;
  }
  // §78 Esc closes the bar's drop-down and hands the keyboard back to its button
  if (ev.key === 'Escape' && ui.fdd) {
    const w = ui.fdd;
    ui.fdd = null;
    ev.preventDefault();
    ui_renderBars();
    const b = ui.els.filters.querySelector('[data-fkey="fdd:' + w + '"]');
    if (b) b.focus();
    return;
  }
  // §46 Alt with the up or down arrow on a PMO's or a title's label moves it one place, as a drag would
  if (ev.altKey && (ev.key === 'ArrowUp' || ev.key === 'ArrowDown')) {
    const r = ui_ordRowOf(ev.target);
    if (r && r.e && (r.e.kind === 'ufr' || r.e.kind === 'sfr')) {
      // §49 past the line shown above or below it (a PMO picked hides others of the list)
      ev.preventDefault();
      const up = ev.key === 'ArrowUp', isLine = x => x.hasAttribute('data-o') && ui.reg.ord[Number(x.getAttribute('data-o'))] && ui.reg.ord[Number(x.getAttribute('data-o'))].slot === r.e.slot;
      let x = r.tr;
      do x = up ? x.previousElementSibling : x.nextElementSibling; while (x && !isLine(x) && !x.classList.contains('ugrp') && !x.classList.contains('usub'));
      const t = x && isLine(x) ? ui.reg.ord[Number(x.getAttribute('data-o'))] : null;
      if (t) ui_ordDrop(r.e, t, !up);
      return;
    }
    if (r && r.e) { ev.preventDefault(); ui_ordMove(r.e, r.e.keys.indexOf(r.e.key) + 1 + (ev.key === 'ArrowUp' ? -1 : 1)); return; }
  }
  // Enter in the "Add a CCaR" box adds it, as a form would; there is no form, so nothing is ever submitted anywhere
  if (ev.key === 'Enter' && ev.target && ev.target.id === 'uiSpecNew') { ev.preventDefault(); ui_specAdd(); }
  // Enter in Find's search box opens the first requirement listed (review I33)
  if (ev.key === 'Enter' && ev.target && ev.target.id === 'uiFindQ' && ui_hasData()) {
    const M = ui_model(), first = M ? ui_findList(M)[0] : null;
    if (first) { ev.preventDefault(); ui.find.sel = first.key; ui_render(); ui_findShow(false); }
  }
}

// ---------------------------------------------------------------------------------------------------------------
// BOOT. The store goes first: it captures the page as it was loaded, before anything is drawn, because that capture
// is what Save writes back (§11). Then the page is drawn once and waits for the person.
// ---------------------------------------------------------------------------------------------------------------
// §92 ONE CUI MARKING AT EACH EDGE OF A PRINTED PAGE (Brad, 12 Dec 2026: "Can we remove the double CUI notice?"). The
// marking prints two ways (style.css, §6 item 14, review SCR2-2): the page's margin boxes put it on every page, and the
// page's own two lines (.cui-top, .cui-bottom) are there for a browser that draws no margin boxes. Edge and Chrome draw
// them from version 131, so there the two met and every printed page said it twice at its top and twice at its foot. In
// those browsers the page's lines are left off paper (html.cuimb, style.css); anywhere else, or where the version cannot
// be read, they print as before, so no browser prints a page with no marking. On screen nothing changes.
function ui_cuiMarginBoxes(ua) {
  const s = String(ua ?? '');
  if (/Firefox\/|FxiOS|CriOS|EdgiOS/.test(s)) return false;   // Firefox, and Chrome or Edge on iOS, which is Safari underneath
  const m = /\b(?:Chrome|Chromium|HeadlessChrome)\/(\d+)\./.exec(s);
  return !!m && Number(m[1]) >= UI_CUI_MB_FROM;
}
const UI_CUI_MB_FROM = 131;
function ui_boot() {
  if (ui.els) return;
  try { if (ui_cuiMarginBoxes(navigator.userAgent)) document.documentElement.classList.add('cuimb'); } catch (e) { /* the lines print, as before */ }
  let r = null;
  if (ui_fn('storeInit')) {
    try { r = SP.storeInit(); }
    catch (e) { r = { ok: false, message: 'The saved data could not be opened: ' + ((e && e.message) || e) }; }
  } else r = { ok: false, message: 'The store is not available yet (SP.storeInit is missing), so nothing can be imported or saved.' };
  ui_skeleton();
  ui.manage = !ui_hasData() && !ui_vo();
  const app = ui.els.app;
  app.addEventListener('click', ui_onClick);
  app.addEventListener('change', ui_onChange);
  // typing in Find a requirement redraws the list alone: the box keeps the keyboard and its caret
  app.addEventListener('input', ev => { if (ev.target && ev.target.id === 'uiFindQ') { ui.find.q = ev.target.value; ui_findRedraw(); }
    else if (ev.target && ev.target.id === 'uiUfrQ') { ui.ufr.q = ev.target.value; ui_ufrRedraw(); }
    else if (ev.target && ev.target.id === 'uiSrrbQ') { ui.srrb.q = ev.target.value; ui_srrbRedraw(); } });
  app.addEventListener('keydown', ui_onKey);
  // §78 a click anywhere outside the bar's open drop-down closes it
  document.addEventListener('click', ev => { if (ui.fdd && !(ev.target && ev.target.closest && ev.target.closest('.fdd'))) { ui.fdd = null; ui_renderBars(); } });
  // what moved the keyboard last: a pointer, or a key (ui_fddLeft closes an open list for a key only)
  document.addEventListener('pointerdown', () => { ui.ptr = true; }, true);
  document.addEventListener('keydown', () => { ui.ptr = false; }, true);
  app.addEventListener('toggle', ui_naToggle, true);   // a folded Unobligated list opened or closed (it does not bubble)
  window.addEventListener('beforeprint', () => ui_naPrint(true));
  window.addEventListener('afterprint', () => ui_naPrint(false));
  ui_dragWire(app);
  document.addEventListener('fullscreenchange', ui_fsSync);
  app.addEventListener('focusout', ev => {
    const t = ev.target;
    if (!ui.els || !t) return;
    if (t === ui.els.asOf) ui_asOfLeft();
    // §75 a CR date box left: what it holds is taken or put back (one a redraw has already taken away is not)
    else if (t.getAttribute && t.getAttribute('data-act') === 'crd' && t.isConnected) ui_dateLeft(ui_crBox(t));
    // §78 the keyboard leaving an open list closes it (ui_fddLeft), looked at once the focus has landed
    if (ui.fdd && t.closest && t.closest('.fdd')) setTimeout(ui_fddLeft, 0);
  });
  if (ui_fn('onStateChange')) { try { SP.onStateChange(ui_stateChanged); } catch (e) {} }
  // the top's height moves with the window's width (its bars wrap) and with the message line: measured again each time
  window.addEventListener('resize', ui_layout);
  window.addEventListener('scroll', ui_fddPlace, { passive: true });   // §78 an open list follows its button (review B5)
  if (typeof ResizeObserver === 'function') { try { new ResizeObserver(() => ui_layout()).observe(ui.els.top); } catch (e) {} }
  ui_render();
  // in a view-only copy the plain "Opened the plan saved …" notice is not said (review I09): the top already says when the
  // data was uploaded, and the notice took a phone's first screen. A warning or a refusal is said as ever, and so is a
  // switch left off (review I36).
  const off = ui_hasData() ? ui_offWords(ui_model()) : '';
  const plain = r && r.message && ui_vo() && r.ok !== false && !r.warn;
  // r.warn: the plan opened, and holds rows that count nowhere with no reason given (review C11)
  if (r && r.message && !plain) ui_say(r.message + (off ? ' ' + off : ''), r.ok === false ? 'err' : off || r.warn ? 'warn' : 'info');
  else if (off) ui_say(off, 'warn');
  // printed, the line on paper says what the pickers picked at that moment (review I34)
  window.addEventListener('beforeprint', ui_printPicks);
}
SP.uiRender = function uiRender() { ui_invalidate(); ui_render(); };
// the store says things while a file window is up (the first Save names the file to pick); the message line says them
SP.say = ui_say;
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ui_boot);
else ui_boot();
