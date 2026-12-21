// §11 STORE — the state, opening it, saving it, and this browser's switches (CONTRACT §11).
//
//   SP.storeInit()            -> {ok, message}   read the state baked into this page; call ONCE, before the UI draws
//   SP.state                  the state (CONTRACT §11): {v, tool, savedAt, settings, pulls:{current, previous}, history, lastImport,
//                             bae:{current, previous}} (the BAE reports of budgets, §14.7: each null or a report)
//   SP.getView() / SP.setView(view)              this browser's switches (localStorage 'sfcbsp.view'), never the file's
//   SP.applyImport(parsed)    -> {message}       SP.parseFiles's result, put into the state
//   SP.setSettings(patch)                        merge into settings; marks the file unsaved when anything changed
//   SP.isDirty()              -> bool            work this page holds that its file does not
//   SP.onStateChange(fn)      -> unsubscribe     called after an import, a settings change or a save
//   await SP.saveFile()       -> {ok, message}   write this page's own file (or download it where the browser cannot)
//   await SP.saveCopy()       -> {ok, message}   write a new file
//   SP.savedHtml()            -> string          the page as a file: the captured page, the state in its tag, #app reset
//
// THE FILE IS THE DATABASE. The state lives in <script id="spState" type="application/json"> and nowhere else: browser
// storage holds only the switches, because the file is what travels on the share and what anyone else opens. A value
// that is not in the file is not saved, whatever this browser remembers.

// ---------------------------------------------------------------------------------------------------------------
// WHAT THE STATE IS
// ---------------------------------------------------------------------------------------------------------------
const ST_TOOL = 'sfcb-spend-plan';   // the page's marker keeps the tool's first name on purpose: every file saved before the rename to APEX carries it
// THE SAVED DATA'S FORMAT: 1 since the first build, and 2 for a plan that HOLDS A START OF THE YEAR (§85; Brad, 9 Dec 2026,
// "Go on item 180"). Every APEX before 2026-12-09.3 reads format 1 alone and refuses any other by name, changing nothing, at
// both doors that read another APEX file: SP.takePlan, the whole plan (Import given an APEX file; Import from last version
// on a page with no pull), and SP.takeSettings, what was typed (Import from last version on a page that holds a pull). That
// refusal is what the 2 is for: a file from before the start of the year (§84) took such a plan whole, and its view-only
// copy then carried the start-of-year pull with every column, since it cuts only the pulls it knows (§35). An older file
// cannot be changed, so the plan carries the one mark every older file already refuses.
// A plan that holds none is format 1 as ever, and is taken there as it always was. This page reads both: a plan the builds
// of 2026-12-09 saved (format 1, with a start of the year) is taken here as it was, and is format 2 from then on. Their own
// files stay format 1: nothing here can change a file that is only read.
const ST_V = 1, ST_V_YS = 2;
// a plan holds a start of the year when a pull is kept for one or one is recorded: either, so half of one still counts
function st_holdsYearStart(st) {
  const any = o => st_isObj(o) && Object.keys(o).length > 0;
  return st_isObj(st) && (any(st.yearStart) || (st_isObj(st.pulls) && any(st.pulls.yearStart)));
}
// THE FORMAT A PLAN IS WRITTEN WITH, from what it holds: asked where every file is written (st_json) and after every change
// (st_changed) and opening, so what is held in memory is what a reopened file would hold
function st_formatOf(st) { return st_holdsYearStart(st) ? ST_V_YS : ST_V; }
// THE VERSION OF APEX, one stamp, here and nowhere else (review: "neither your file nor a copy says which build made it").
// Raised on every change Brad gets: the day it is built, YYYY-MM-DD, with .2, .3 for a second or third the same day (README,
// "Which version this is"). Help says it, and every file this page writes (Save, Save a copy, a view-only copy) carries it in
// its head as <meta name="apex-version" content="...">, so the version that wrote a file can be read without opening it in
// APEX. It is not the saved data's format (ST_V): a new version reads every older version's files.
SP.VERSION = '2026-12-21.5';
const ST_VIEW_KEY = 'sfcbsp.view';     // ORBIT's prio27*/spmt* share this file:// origin; ours never collide with them
const ST_PULL_KEYS = ['om', 'ff', 'sp', 'opn', 'unidentified'];
// What #app holds in the shell before the UI draws. Used only when the page was captured after the UI had drawn (a
// late storeInit), so a saved file still opens like a fresh one instead of showing yesterday's screen frozen in place.
// the shell's own note, word for word (src/shell.html): past a few seconds its second line says what to do when the page
// cannot run here, a preview pane or a viewer with scripts off (review I06); the screens replace it when they draw
const ST_BOOT_NOTE = '<p class="boot-note">Opening APEX…<span class="boot-late">If this stays, download the file and open it in Edge, Chrome or Safari.</span></p>';
// The page's own file was opened with saved data this page refused (wrong version, wrong shape). It never equals a
// savedAt, so Save cannot treat that file as "the one this page opened with" and write over data it could not read.
const ST_REFUSED = Object.freeze({ refused: true });

// bae (CONTRACT §14.7): the BAE report on screen and the one it replaced. A report covers every appropriation, so there is
// one of each, never one per appropriation as the pulls are.
function st_empty() {
  return { v: ST_V, tool: ST_TOOL, savedAt: null, settings: null, pulls: { current: {}, previous: {} }, history: [], lastImport: null,
    bae: { current: null, previous: null } };
}
// A deep copy through JSON: what is held in memory is exactly what a reopened file would hold (no undefined, no
// prototype-less maps, no shared references), so "save, then reopen" can never come back different from the screen.
function st_clone(o) { return o === undefined ? undefined : JSON.parse(JSON.stringify(o)); }
function st_isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
function st_own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }

SP.state = st_empty();
// §35 A VIEW-ONLY COPY. Brad, 18 Nov 2026: "When I push it out for people to use, I don't want them to have access to
// manipulate values or numbers … no buttons for imports and no ability to save. It would be a view only file." A copy made
// by SP.viewOnlyHtml carries viewOnly: true in its plan. A page that opens such a plan changes nothing and saves nothing:
// every function below that would is refused HERE, in the store, whatever the screen offers, so a control left on a view
// by mistake still cannot move a figure. What stays is what only changes this browser's view: the service and lane
// switches and the pickers. (It is a lock on the page, not on the file: someone who edits the file by hand can undo it.)
SP.isViewOnly = function isViewOnly() { return !!SP.state && SP.state.viewOnly === true; };
const ST_VIEW_ONLY = 'This is a view-only copy of APEX: nothing in it can be changed, imported or saved.';
let st_dirty = false;
// What this page's own file holds, so a change undone is no change (review SCR2-5): retyping the month Data through
// already showed took January at the first digit and October at the second, and the page read "Unsaved changes", asking
// before it closed, though it held nothing its file lacked. st_savedSet is the JSON of the settings the file holds (null
// when that is not known); st_dataMoved is true once anything but a setting has changed since the file was read or written.
let st_savedSet = null;
let st_dataMoved = false;
let st_gen = 0;                  // moves on every change; a save marks the page clean only if nothing moved while it wrote
let st_base = null;              // the savedAt of this page's own file as last read or written: Save's collision check
let st_baseWhy = '';             // why the opened state was refused (ST_REFUSED), for the question Save then asks
let st_handle = null;            // this page's own file, once picked and checked; remembered for the session only
let st_openedAt = null;          // when this page was opened: what a file's save time is "before" or "after"
let st_dlOnly = false;           // the last Save was a download: this page's own file still lacks the work (review S8)
let st_refusedRaw = null;        // the saved-data text this page opened and could not read at all: Save asks before writing
                                 // over exactly that, rather than refusing for ever (review DL-6)
let st_taken = null;             // {at, name}: the save time of the plan this page took from a file (takePlan), until it saves
// The save times of the files this page wrote that are not its own (Save a copy…, a download), with each file's name. A
// file holding one of them holds this page's own work: Save never calls it "someone else's" (review SEAM-5, DL-5, BP-7).
const st_copies = new Map();
let st_busy = false;
let st_inited = false;
let st_cap = null;               // the page as captured at boot: {html, stateAt, stateLen, stateOpen, appAt, appLen, appOpen, boot}
let st_view = null;
let st_unloadOn = false;
const st_subs = [];

function st_changed(settingsOnly) {
  st_gen++;
  if (st_isObj(SP.state)) SP.state.v = st_formatOf(SP.state);   // §85 a start of the year set, replaced, taken or cleared
  if (!settingsOnly) st_dataMoved = true;
  st_dirty = true;
  st_dlOnly = false;
  // settings put back as the file holds them, with nothing else changed since: the page holds nothing its file lacks
  if (settingsOnly && !st_dataMoved && st_savedSet !== null && st_setJson(SP.state.settings) === st_savedSet) st_dirty = false;
  st_fire();
}
// settings as text with every object's keys in order, so an override cleared and set again compares equal to the file's
function st_setJson(s) {
  const canon = v => (Array.isArray(v) ? v.map(canon) : v && typeof v === 'object'
    // a prototype-less object, so a budget named "__proto__" is a key here like any other, never the object's prototype
    ? Object.keys(v).sort().reduce((o, k) => { o[k] = canon(v[k]); return o; }, Object.create(null)) : v);
  return JSON.stringify(canon(s === undefined ? null : s));
}
function st_fire() {
  for (const f of st_subs.slice()) { try { f(); } catch (e) { /* a broken listener must not stop a save or an import */ } }
}

// ---------------------------------------------------------------------------------------------------------------
// SMALL WORDS
// ---------------------------------------------------------------------------------------------------------------
// an ISO timestamp -> this browser's local 'YYYY-MM-DD' (an import at 9 pm in Virginia is that day, not tomorrow in UTC)
function st_day(iso) {
  const d = new Date(Date.parse(iso));
  if (isNaN(d.getTime())) return typeof iso === 'string' ? iso.slice(0, 10) : '';
  return SP.localDay(d);
}
function st_when(iso) {
  const d = new Date(Date.parse(iso));
  if (isNaN(d.getTime())) return String(iso);
  return st_day(iso) + ' ' + SP.pad2(d.getHours()) + ':' + SP.pad2(d.getMinutes());
}
function st_list(words) {
  if (words.length <= 1) return words.join('');
  return words.slice(0, -1).join(', ') + ' and ' + words[words.length - 1];
}
function st_rows(n) { return (SP.fmtInt ? SP.fmtInt(n) : String(n)) + (n === 1 ? ' row' : ' rows'); }
// "3 O&M rows ($6,000.00)": a count of one appropriation's rows and their money, for the import's message
function st_apRows(ap, n, cents) {
  const w = ap === 'unidentified' ? (n === 1 ? ' row whose appropriation was not identified' : ' rows whose appropriation was not identified')
    : ' ' + SP.apLabel(ap) + (n === 1 ? ' row' : ' rows');
  return (SP.fmtInt ? SP.fmtInt(n) : String(n)) + w + ' (' + st_usd(cents) + ')';
}
// the stored row's FY and Amount, by their place in the 32 (CONTRACT §2), and whether the figures can count the row: an
// FY that is a whole year and an Amount in whole cents, with no reason given why not (as SP.deriveRow and the engine read it)
const ST_FY = SP.RAW_HEADERS.indexOf('FY'), ST_AMT = SP.RAW_HEADERS.indexOf('Amount');
function st_rowCounts(r) {
  return !(Array.isArray(r.bad) && r.bad.length) && Array.isArray(r.c) && Number.isInteger(r.c[ST_FY]) && Number.isSafeInteger(r.c[ST_AMT]);
}
// a pull's money, as its rows that can count it hold it
function st_pullCents(p) {
  let c = 0;
  for (const r of p && Array.isArray(p.rows) ? p.rows : []) if (st_isObj(r) && st_rowCounts(r)) c += r.c[ST_AMT];
  return c;
}
// the name of the file this page was opened from: what Save asks the person to pick, and what a download is called
function st_pageName() {
  let n = '';
  try { n = decodeURIComponent(String(location.pathname || '').split('/').pop() || ''); } catch (e) { n = ''; }
  return /\.html?$/i.test(n) ? n : 'apex.html';
}
// the page's own file name when its address names one, else '' (a name Save cannot compare a picked file with)
function st_pageNameKnown() {
  let n = '';
  try { n = decodeURIComponent(String(location.pathname || '').split('/').pop() || ''); } catch (e) { n = ''; }
  return /\.html?$/i.test(n) ? n : '';
}
// two file names that are one file on a share: Windows does not tell capitals apart
function st_sameName(a, b) {
  const k = x => String(x || '').normalize('NFC').trim().toLowerCase();
  return k(a) === k(b);
}
// two save times, each to the minute, or to the second when the minutes are the same: two saves a few seconds apart read
// as one time, and "saved 18:57, after … (18:57)" could not be told from "before" (review S1)
function st_whenPair(a, b) {
  const wa = st_when(a), wb = st_when(b);
  if (wa !== wb) return [wa, wb];
  const sec = iso => { const d = new Date(Date.parse(iso)); return isNaN(d.getTime()) ? '' : ':' + SP.pad2(d.getSeconds()); };
  return [wa + sec(a), wb + sec(b)];
}
function st_copyName() {
  return st_pageName().replace(/\.html?$/i, '') + ' - copy ' + SP.localDay() + '.html';
}
// Said while a file window is open, where the page has a way to say it (SP.say, when the screens provide one). The
// picker itself cannot carry a sentence, only the name of its file type, which names the file too.
function st_say(text) {
  if (typeof SP.say === 'function') { try { SP.say(text, 'info'); } catch (e) {} }
}

// ---------------------------------------------------------------------------------------------------------------
// IS THIS A STATE THIS PAGE CAN USE? '' when it is, else the reason in words. Checked on opening, before anything reads
// it: a file is input like any other, and a state that half-loads draws a board that looks complete and is not.
// ---------------------------------------------------------------------------------------------------------------
function st_checkRows(rows, where) {
  if (!Array.isArray(rows)) return where + ' has no list of rows';
  const N = SP.RAW_HEADERS.length;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (!st_isObj(r) || !Array.isArray(r.c)) return where + ', row ' + (i + 1) + ', is not a row';
    if (r.c.length !== N) return where + ', row ' + (i + 1) + ', has ' + r.c.length + ' values, not ' + N;
    for (let k = 0; k < N; k++) {
      const v = r.c[k];
      if (v !== null && typeof v !== 'string' && !(typeof v === 'number' && isFinite(v))) {
        return where + ', row ' + (i + 1) + ', has a ' + SP.RAW_HEADERS[k] + ' that is neither text nor a number';
      }
    }
    if (r.x !== undefined && !st_isObj(r.x)) return where + ', row ' + (i + 1) + ', has extra columns that are not a list of named values';
    if (r.src !== undefined && !Array.isArray(r.src)) return where + ', row ' + (i + 1) + ', does not say where it came from';
    if (r.bad !== undefined && !Array.isArray(r.bad)) return where + ', row ' + (i + 1) + ', has reasons that are not a list';
  }
  return '';
}
function st_checkPulls(side, name) {
  if (!st_isObj(side)) return 'its ' + name + ' pulls are not a set of pulls';
  for (const k of Object.keys(side)) {
    if (!ST_PULL_KEYS.includes(k)) return 'its ' + name + ' pulls hold “' + k + '”, which is not an appropriation';
    const p = side[k];
    const where = 'the ' + name + ' ' + (k === 'unidentified' ? 'unidentified rows' : SP.apLabel(k) + ' pull');
    if (!st_isObj(p)) return where + ' is not a pull';
    const bad = st_checkRows(p.rows, where);
    if (bad) return bad;
    if (p.importedAt !== undefined && p.importedAt !== null && typeof p.importedAt !== 'string') return where + ' has an import time that is not a time';
  }
  return '';
}
function st_checkSettings(s) {
  if (s === null || s === undefined) return '';
  if (!st_isObj(s)) return 'its settings are not a set of settings';
  // the model cannot place a single column without it, so a bad one would leave every screen blank
  if (!(typeof s.asOf === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(s.asOf))) return 'its Data through month (' + JSON.stringify(s.asOf ?? null) + ') is not a month written YYYY-MM';
  if (s.firstFY !== undefined && !Number.isInteger(s.firstFY)) return 'its First FY is not a year';
  for (const k of ['goals', 'authorized', 'budgets']) if (s[k] !== undefined && !st_isObj(s[k])) return 'its ' + k + ' setting is not a table';
  if (s.special !== undefined && !(Array.isArray(s.special) && s.special.every(x => typeof x === 'string'))) return 'its special CCaRs are not a list of names';
  // §23: absent in every plan that never set it (the tool's default applies); a list of 'appropriation|year' where it is there
  if (s.keepZero !== undefined && typeof s.keepZero !== 'boolean') return 'its setting for $0.00 plan events is not yes or no';
  if (s.leftOut !== undefined && !(Array.isArray(s.leftOut) && s.leftOut.every(x => typeof x === 'string'))) return 'its list of years left out is not a list';
  return '';
}
// THE LAST IMPORT REPORT, in the shapes the Import report view and the workbook's Import Report sheet read. Checked only
// for being an object, a report whose files were text opened normally and then could not be drawn ("fr.notes is not
// iterable"), on the screen and in every export (review IMP-14). Its lists and tables are checked, then the report is
// read once the way those two read it, so whatever it holds that they cannot read is found here, on opening.
const ST_REP_LISTS = ['files', 'subcent', 'unreadable', 'dateUnreadable', 'disagreements', 'alloc', 'notes', 'refusedFiles',
  'ignoredSheets', 'extraOnly', 'strays', 'hidden', 'dups'];
function st_checkReport(rep) {
  if (rep === null || rep === undefined) return '';
  const no = 'its last import report is not in the shape this page reads (';
  if (!st_isObj(rep)) return no + 'it is not a report)';
  for (const k of ST_REP_LISTS) if (rep[k] !== undefined && !Array.isArray(rep[k])) return no + 'its ' + k + ' is not a list)';
  for (const k of ['byAp', 'conversions', 'trimmedBy']) if (rep[k] !== undefined && !st_isObj(rep[k])) return no + 'its ' + k + ' is not a table)';
  if (rep.bae !== undefined && rep.bae !== null && !st_isObj(rep.bae)) return no + 'its BAE report part is not a table)';
  for (const fr of rep.files || []) {
    if (!st_isObj(fr) || !Array.isArray(fr.sheets) || !Array.isArray(fr.notes) || !fr.sheets.every(st_isObj)) return no + 'a file in it is not a file)';
  }
  if (typeof SP.importReportLines === 'function') {
    try { SP.importReportLines(rep); } catch (e) { return no + st_err(e) + ')'; }
  }
  return '';
}
function st_check(st) {
  if (!st_isObj(st)) return 'it is not a saved plan';
  if (st.tool !== ST_TOOL) return 'it was saved by another tool' + (typeof st.tool === 'string' && st.tool ? ' (“' + st.tool + '”)' : '');
  // §85 format 1, or 2 (a plan that holds a start of the year). Which of the two a file carries is not held against what it
  // holds: the builds of 2026-12-09 wrote a start of the year into format 1, and refusing that file would lose it
  if (st.v !== ST_V && st.v !== ST_V_YS) {
    return typeof st.v === 'number' && st.v > ST_V_YS
      ? 'it was saved by a newer version of this tool (format ' + st.v + '; this page reads formats ' + ST_V + ' and ' + ST_V_YS + ')'
      : 'its format (' + JSON.stringify(st.v ?? null) + ') is not one this page reads';
  }
  if (st.savedAt !== null && st.savedAt !== undefined && typeof st.savedAt !== 'string') return 'its save time is not a time';
  if (!st_isObj(st.pulls)) return 'it holds no pulls in the shape this page reads';
  const bad = st_checkPulls(st.pulls.current, 'current') || st_checkPulls(st.pulls.previous, 'previous')
    || (st.pulls.yearStart === undefined ? '' : st_checkPulls(st.pulls.yearStart, 'start-of-year')
      || (Object.keys(st.pulls.yearStart).some(k => k === 'unidentified') ? 'its start-of-year pulls hold rows of no appropriation' : ''));
  if (bad) return bad;
  const sb = st_checkSettings(st.settings);
  if (sb) return sb;
  if (st.history !== undefined && !(Array.isArray(st.history) && st.history.every(st_isObj))) return 'its import history is not a list of imports';
  if (st.lastImport !== undefined && st.lastImport !== null && !st_isObj(st.lastImport)) return 'its last import report is not a report';
  if (st_isObj(st.lastImport)) { const rb = st_checkReport(st.lastImport.report); if (rb) return rb; }
  if (st.bae !== undefined) { const bb = st_checkBae(st.bae); if (bb) return bb; }
  if (st.viewOnly !== undefined && typeof st.viewOnly !== 'boolean') return 'its view-only mark is not yes or no';
  const ub = st_checkUfr(st.ufr) || st_checkPublish(st.publish) || st_checkUfrRank(st.ufrRank);
  if (st.ufrMand !== undefined && typeof st.ufrMand !== 'boolean') return 'its Mandatory-as-unfunded switch is not yes or no';
  const mb = st_checkUfrMandSet(st.ufrMandSet) || st_checkUfrPairs(st.ufrPairs) || st_checkUfrEdits(st.ufrEdits) || st_checkSfwg(st.sfwg) || st_checkHold(st.hold) || st_checkYearStart(st.yearStart, st.pulls.yearStart) || st_checkMonthRecord(st.monthRecord) || st_checkPulse(st.pulse);
  if (mb) return mb;
  if (ub) return ub;
  return '';
}
// §33.6 THE UNFUNDED LISTS AND THE PUBLISHING SETTINGS, in the shapes SP.publishData and SP.publishPages read. Absent in
// every plan saved before §33 and in one that never loaded a list or typed a description, which is not a fault. One that
// has them must hold them whole: a line whose amounts are not seven whole numbers would print a Required nobody typed.
// §43 the keeper's ranking of the unfunded list: {'ap|fy': [{k, c, t}]}, every part text
function st_checkUfrRank(r) {
  if (r === undefined || r === null) return '';
  if (!st_isObj(r)) return 'its ranking of the unfunded list is not a ranking';
  for (const g of Object.keys(r)) {
    if (!Array.isArray(r[g]) || !r[g].every(e => st_isObj(e) && typeof e.k === 'string' && (e.c === undefined || typeof e.c === 'string') && (e.t === undefined || typeof e.t === 'string')))
      return 'its ranking of the unfunded list for ' + g + ' is not a list of lines';
    if (!r[g].every(e => e.m === undefined || e.m === 1)) return 'its ranking of the unfunded list for ' + g + ' has a mark that is not a mark';
  }
  return '';
}
// §49 the keeper's Exec ready? and SFCB action on Mandatory lines: {key: {exec, sfcb}}, both text
function st_checkUfrMandSet(m) {
  if (m === undefined || m === null) return '';
  if (!st_isObj(m) || !Object.keys(m).every(k => st_isObj(m[k]) && typeof m[k].exec === 'string' && typeof m[k].sfcb === 'string' && m[k].exec.length <= 40 && m[k].sfcb.length <= 200))
    return 'its Exec ready and SFCB action on Mandatory lines are not text by line';
  return '';
}
// §67 the keeper's answers on a tracker line and a Mandatory plan event: {pair key: 'y' combine | 'n' keep apart}
function st_checkUfrPairs(m) {
  if (m === undefined || m === null) return '';
  if (!st_isObj(m) || !Object.keys(m).every(k => m[k] === 'y' || m[k] === 'n')) return 'its answers on combining Mandatory plan events with tracker lines are not yes or no by pair';
  return '';
}
// §70 the SFWG's marks on funded requirements: {done: {key: at}, note: {key: {t, at}}}, every key a requirement's key
// (appropriation|FY|PMO, title and CCaR record) and every part text
const ST_SFWG_NOTE_MAX = 2000;
function st_checkSfwg(F) {
  if (F === undefined || F === null) return '';
  const no = 'its SFWG ticks and notes are not in the shape this page reads (';
  if (!st_isObj(F)) return no + 'not a table)';
  if (F.done !== undefined && !(st_isObj(F.done) && Object.keys(F.done).every(k => typeof F.done[k] === 'string'))) return no + 'a Discussed tick is not a time)';
  if (F.note !== undefined && !(st_isObj(F.note) && Object.keys(F.note).every(k => st_isObj(F.note[k]) && typeof F.note[k].t === 'string' && F.note[k].t.length <= ST_SFWG_NOTE_MAX && (F.note[k].at === undefined || typeof F.note[k].at === 'string'))))
    return no + 'a note is not text of up to ' + ST_SFWG_NOTE_MAX + ' characters)';
  // §89 the funded ranking: {'ap|fy': [key, …]}, each key a requirement's, once
  if (F.rank !== undefined && !(st_isObj(F.rank) && Object.keys(F.rank).every(g => /^[a-z]+\|\d{4}$/.test(g) && Array.isArray(F.rank[g])
    && F.rank[g].every(k => st_sfwgKeyOk(k) && k.startsWith(g + '|')) && new Set(F.rank[g]).size === F.rank[g].length)))
    return no + 'a ranking of the funded requirements is not a list of them, each once)';
  return '';
}
// §77 the pulls held as the baseline: {ap: {setAt}}, one an appropriation
function st_checkHold(H) {
  if (H === undefined || H === null) return '';
  const ok = st_isObj(H) && Object.keys(H).every(k => SP.APS.some(a => a.id === k) && st_isObj(H[k]) && typeof H[k].setAt === 'string');
  return ok ? '' : 'its held pulls are not in the shape this page reads';
}
// §101 the month record a view-only copy carries in place of the import history (SP.monthRecordOf's shape)
function st_checkMonthRecord(R) {
  if (R === undefined) return '';
  const fig = o => st_isObj(o) && Number.isSafeInteger(o.approved) && Number.isSafeInteger(o.obligated);
  const pm = o => o === null || (st_isObj(o) && Object.keys(o).every(fy => st_isObj(o[fy]) && Object.keys(o[fy]).every(k => Array.isArray(o[fy][k]) && o[fy][k].length === 2 && o[fy][k].every(Number.isSafeInteger))));
  const ok = st_isObj(R) && Object.keys(R).every(ap => SP.APS.some(a => a.id === ap) && st_isObj(R[ap]) && Object.keys(R[ap]).every(ym => /^\d{4}-\d{2}$/.test(ym)
    && st_isObj(R[ap][ym]) && typeof R[ap][ym].at === 'string' && st_isObj(R[ap][ym].totals) && Object.keys(R[ap][ym].totals).every(fy => /^\d{4}$/.test(fy) && fig(R[ap][ym].totals[fy])) && pm(R[ap][ym].pmo)));
  return ok ? '' : 'its record of the year month by month is not in the shape this page reads';
}
// §110 SUSTAINMENT PULSE (Brad, 20 Dec 2026: "In here I can have my monthly message, POCs by PMO and appropriation, and have a
// timeline for SFWGs and SFCBs"; the name and the colours his: "Go with Pop and Sustainment Pulse"). The keeper's own words,
// saved in the file and carried in a view-only copy, which only shows them:
//   msg:  {'YYYY-MM': {h, t, at}}                        one message a month: its headline and text
//   meet: [{id, d: 'YYYY-MM-DD', k: 'sfwg'|'sfcb'|'other', n, w, at}]  the dates: an SFWG, an SFCB or another date the
//         keeper names (§111: n, its name, on an Other date alone), each with a line of what it covers
//   poc:  {bo: {ap: {n, r, e}}, pmo: {key: {l, ap: {ap: {n, r, e}}}}}   who to contact: the budget office and each PMO, by
//         appropriation (key: the PMO's SP.normKey, l: its name as shown), each a name, a role and an email
// Every part is text, held to ST_PULSE's lengths; nothing in it is read by a figure.
const ST_PULSE = Object.freeze({ h: 150, t: 4000, w: 150, n: 80, r: 80, e: 120, l: 120, id: 40, dn: 40 });
// §111 (Brad, 20 Dec 2026: "I want to be able to add more than just SFWG and SFCB dates"): an Other date carries its own name
const ST_PULSE_KINDS = Object.freeze(['sfwg', 'sfcb', 'other']);
const st_pulseDn = m => m.k === 'other' ? st_pulseTxt(m.n, ST_PULSE.dn) && m.n !== '' : m.n === undefined;
const st_pulseTxt = (v, max) => typeof v === 'string' && v.length <= max;
const st_pulseDay = d => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof d === 'string' ? d : ''); if (!m) return false;
  const x = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return x.getUTCFullYear() === +m[1] && x.getUTCMonth() === +m[2] - 1 && x.getUTCDate() === +m[3]; };
const st_pulseYm = ym => /^\d{4}-(0[1-9]|1[0-2])$/.test(typeof ym === 'string' ? ym : '');
const st_pulseMail = e => e === '' || (/^[^\s@<>"']+@[^\s@<>"']+$/.test(e) && e.length <= ST_PULSE.e);
function st_pulseCellOk(c) { return st_isObj(c) && st_pulseTxt(c.n, ST_PULSE.n) && st_pulseTxt(c.r, ST_PULSE.r) && typeof c.e === 'string' && st_pulseMail(c.e) && !!(c.n || c.r || c.e); }
function st_pulseApsOk(A) { return st_isObj(A) && Object.keys(A).every(a => SP.APS.some(x => x.id === a) && st_pulseCellOk(A[a])); }
function st_checkPulse(P) {
  if (P === undefined || P === null) return '';
  const no = 'its Sustainment Pulse is not in the shape this page reads (';
  if (!st_isObj(P)) return no + 'not a table)';
  if (P.msg !== undefined && !(st_isObj(P.msg) && Object.keys(P.msg).every(ym => st_pulseYm(ym) && st_isObj(P.msg[ym]) && st_pulseTxt(P.msg[ym].h, ST_PULSE.h) && P.msg[ym].h !== ''
    && st_pulseTxt(P.msg[ym].t, ST_PULSE.t) && (P.msg[ym].at === undefined || typeof P.msg[ym].at === 'string'))))
    return no + 'a message is not a month with a headline of up to ' + ST_PULSE.h + ' characters and text of up to ' + ST_PULSE.t + ')';
  if (P.meet !== undefined && !(Array.isArray(P.meet) && P.meet.every(m => st_isObj(m) && st_pulseTxt(m.id, ST_PULSE.id) && m.id !== '' && st_pulseDay(m.d) && ST_PULSE_KINDS.includes(m.k) && st_pulseDn(m)
    && st_pulseTxt(m.w, ST_PULSE.w) && (m.at === undefined || typeof m.at === 'string')) && new Set(P.meet.map(m => m.id)).size === P.meet.length))
    return no + 'a date is not an SFWG, an SFCB or a named date on a day, each once)';
  if (P.poc !== undefined) {
    const C = P.poc;
    const ok = st_isObj(C) && C.v === undefined && (C.bo === undefined || st_pulseApsOk(C.bo)) && (C.pmo === undefined || (st_isObj(C.pmo) && Object.keys(C.pmo).every(k => k !== '' && k === SP.normKey(k)
      && st_isObj(C.pmo[k]) && st_pulseTxt(C.pmo[k].l, ST_PULSE.l) && SP.normKey(C.pmo[k].l) === k && st_pulseApsOk(C.pmo[k].ap))));
    if (!ok && !st_pocV2Ok(C)) return no + 'a point of contact is not a name, role and email for a row and a column)';
  }
  return '';
}
// §113 THE POINTS OF CONTACT AS THE KEEPER LAYS THEM OUT (Brad, 20 Dec 2026: "I need to be able to change PMO names and add/delete
// them. In some cases I need to be able to input two names"; then, with his office's one-page slide of who supports whom, "Match
// the slide"). Kept as {v: 2, cols, rows, all, roles, note}:
//   cols  [{id, l}]                      the contacts' columns, one to six, named by him (a plan from before starts with the four
//                                        appropriations, each column's id its appropriation's)
//   rows  [{id, l, c: {colId: cell}}]    his rows, in his order (the Budget office is a row like the others); a cell is
//                                        {p, a} (a primary and an alternate, each {n, r, e}: a name, a role, an email) or {na: true}
//   all   [{id, l, p, a}]                the lines for every PMO at once (for example Initial Spares, OPN): a label and two contacts
//   roles [{id, r, n}]                   the office's own roles, each a role and who holds it (VACANT is a name like any other)
//   note  ''                             one line under the card (for example, Takes effect 1 January 2027)
// The shape from §110 ({bo, pmo}) is still read, and is shown in this shape without being written until the keeper changes a
// contact: its rows are the ones that page showed (the Budget office, then every PMO it listed, by name), every contact in place.
// Nothing here is read by a figure, a filter or a requirement: a row's name is only its label.
const ST_POC = Object.freeze({ cols: 6, rows: 100, all: 12, roles: 24, cl: 40, rl: 120, al: 60, note: 150 });
// §117 the limits the keeper's forms give their boxes, read from here so the two cannot drift apart
SP.PULSE_MAX = Object.freeze({ h: ST_PULSE.h, t: ST_PULSE.t, w: ST_PULSE.w, dn: ST_PULSE.dn, n: ST_PULSE.n, r: ST_PULSE.r, e: ST_PULSE.e,
  cols: ST_POC.cols, cl: ST_POC.cl, rl: ST_POC.rl, al: ST_POC.al, note: ST_POC.note });
const ST_POC_BO = 'Budget office';
const st_pocId = x => typeof x === 'string' && /^[a-z0-9]{1,12}$/.test(x);
const st_pocTwo = x => st_isObj(x) && (x.p === undefined || st_pulseCellOk(x.p)) && (x.a === undefined || st_pulseCellOk(x.a)) && (x.p !== undefined || x.a !== undefined);
const st_pocCell = x => st_isObj(x) && (x.na === true ? x.p === undefined && x.a === undefined : x.na === undefined && st_pocTwo(x));
function st_pocV2Ok(C) {
  if (!st_isObj(C) || C.v !== 2) return false;
  const lab = (x, max) => st_pulseTxt(x, max) && x !== '', uniq = L => new Set(L.map(x => x.id)).size === L.length;
  const list = (L, max, f) => L === undefined || (Array.isArray(L) && L.length <= max && L.every(x => st_isObj(x) && st_pocId(x.id) && f(x)) && uniq(L));
  if (!(Array.isArray(C.cols) && C.cols.length >= 1 && list(C.cols, ST_POC.cols, c => lab(c.l, ST_POC.cl)))) return false;
  const ids = new Set(C.cols.map(c => c.id));
  return list(C.rows, ST_POC.rows, r => lab(r.l, ST_POC.rl) && (r.c === undefined || (st_isObj(r.c) && Object.keys(r.c).every(k => ids.has(k) && st_pocCell(r.c[k])))))
    && list(C.all, ST_POC.all, x => lab(x.l, ST_POC.al) && st_pocTwo(x))
    && list(C.roles, ST_POC.roles, x => lab(x.r, ST_PULSE.r) && st_pulseTxt(x.n, ST_PULSE.n))
    && (C.note === undefined || st_pulseTxt(C.note, ST_POC.note));
}
// the rows a plan with no points of contact of its own shows: the Budget office, then each PMO the program names (SP.PMO_ORDER) and, on
// the page, every other PMO the plan's records name (the page sets SP.pulsePocSeed to give them)
function st_pocSeed() {
  let L = null;
  try { L = typeof SP.pulsePocSeed === 'function' ? SP.pulsePocSeed() : null; } catch (e) { L = null; }
  return Array.isArray(L) ? L : SP.PMO_ORDER.slice();
}
// any points of contact a plan holds, in §113's shape (a copy; nothing is written)
function st_pocV2(C, seed) {
  if (st_isObj(C) && C.v === 2) return { v: 2, cols: st_clone(C.cols), rows: st_clone(C.rows || []), all: st_clone(C.all || []), roles: st_clone(C.roles || []), note: typeof C.note === 'string' ? C.note : '' };
  const bo = st_isObj(C) && st_isObj(C.bo) ? C.bo : {}, pm = st_isObj(C) && st_isObj(C.pmo) ? C.pmo : {}, boK = SP.normKey(ST_POC_BO);
  const labels = new Map();
  for (const l0 of seed || []) { const l = typeof l0 === 'string' ? st_pulseLine(l0) : '', k = SP.normKey(l); if (k && k !== boK && l.length <= ST_POC.rl && !labels.has(k)) labels.set(k, l); }
  for (const k of Object.keys(pm)) if (!labels.has(k)) labels.set(k, pm[k].l);
  const cellsOf = A => { const o = {}; for (const ap of Object.keys(st_isObj(A) ? A : {})) o[ap] = { p: st_clone(A[ap]) }; return o; };
  const order = [[null, ST_POC_BO]].concat([...labels].sort((a, b) => a[1].localeCompare(b[1], 'en', { sensitivity: 'base' })));
  const rows = order.map(([k, l], i) => ({ id: 'r' + (i + 1), l, c: k === null ? cellsOf(bo) : cellsOf(pm[k] && pm[k].ap) }));
  for (let i = rows.length - 1; rows.length > ST_POC.rows && i >= 0; i--) if (!Object.keys(rows[i].c).length) rows.splice(i, 1);
  return { v: 2, cols: SP.APS.map(a => ({ id: a.id, l: a.label })), rows, all: [], roles: [], note: '' };
}
// §113 another plan's points of contact taken into this page's (both in §113's shape): -> {C, n: parts taken, left: contacts with no column}
function st_pocMerge(have, inc) {
  const C = st_clone(have), K = SP.normKey;
  let n = 0, left = 0;
  const colOf = new Map();   // the other plan's column id -> this page's
  for (const c of inc.cols) {
    const mine = C.cols.find(x => K(x.l) === K(c.l));
    if (mine) colOf.set(c.id, mine.id);
    else if (C.cols.length < ST_POC.cols && inc.rows.some(r => r.c && r.c[c.id])) { const id = st_pocNewId(C.cols, 'c'); C.cols.push({ id, l: c.l }); colOf.set(c.id, id); n++; }
  }
  for (const r of inc.rows) {
    let mine = C.rows.find(x => K(x.l) === K(r.l));
    const cells = Object.keys(r.c || {});
    left += cells.filter(k => !colOf.has(k)).reduce((t, k) => t + st_pocCellN(r.c[k]), 0);
    if (!mine) { if (C.rows.length >= ST_POC.rows) continue; mine = { id: st_pocNewId(C.rows, 'r'), l: r.l, c: {} }; C.rows.push(mine); n++; }
    if (!mine.c) mine.c = {};
    for (const k of cells) if (colOf.has(k) && !mine.c[colOf.get(k)]) { mine.c[colOf.get(k)] = st_clone(r.c[k]); n++; }
  }
  for (const x of inc.all) if (C.all.length < ST_POC.all && !C.all.some(y => K(y.l) === K(x.l))) { C.all.push(Object.assign(st_clone(x), { id: st_pocNewId(C.all, 'a') })); n++; }
  for (const x of inc.roles) if (C.roles.length < ST_POC.roles && !C.roles.some(y => K(y.r) === K(x.r) && K(y.n) === K(x.n))) { C.roles.push(Object.assign(st_clone(x), { id: st_pocNewId(C.roles, 'o') })); n++; }
  if (!C.note && inc.note) { C.note = inc.note; n++; }
  return { C, n, left };
}
// §84 the start of the year: {ap: {setAt}}, one an appropriation, its pull in pulls.yearStart. The record and the pull come
// together (review, 9 Dec 2026): a record with no pull, or a pull with no record, is a start of the year half there, which
// SP.yearStartOf reads as none set while every Save went on writing the half that was there, unseen
function st_checkYearStart(Y, P) {
  if (Y !== undefined && Y !== null) {
    const ok = st_isObj(Y) && Object.keys(Y).every(k => SP.APS.some(a => a.id === k) && st_isObj(Y[k]) && typeof Y[k].setAt === 'string');
    if (!ok) return 'its start of the year is not in the shape this page reads';
    // §101 the unfunded lists kept with it: the shape st.ufr has, every line this appropriation's
    for (const k of Object.keys(Y)) if (Y[k].ufr !== undefined) {
      const U = Y[k].ufr;
      if (!st_isObj(U) || st_checkUfr(U) || Object.keys(U).some(fk => U[fk].lines.some(l => l.ap !== k)))
        return 'its unfunded list at the start of the year (' + SP.apLabel(k) + ') is not in the shape this page reads';
    }
  }
  const ks = o => (st_isObj(o) ? Object.keys(o).sort().join('|') : '');
  return ks(Y) === ks(P) ? '' : 'its start of the year and the start-of-year pulls it keeps are not for the same appropriations';
}
// §69 the keeper's own lines on the unfunded list: {add: [line], edit: {key: line}, del: {key: {line, at}}, log: [entry]}
function st_checkUfrEdits(E) {
  if (E === undefined || E === null) return '';
  const no = 'its own lines on the unfunded list are not in the shape this page reads (';
  if (!st_isObj(E)) return no + 'not a table)';
  const cents = c => Array.isArray(c) && c.length === SP.SERVICES.length + 1 && c.every(x => Number.isSafeInteger(x));
  const txt = (o, ks) => ks.every(k => o[k] === undefined || typeof o[k] === 'string');
  if (E.add !== undefined && !(Array.isArray(E.add) && E.add.every(a => st_isObj(a) && typeof a.id === 'string' && typeof a.ap === 'string' && Number.isInteger(a.fy) && typeof a.title === 'string' && cents(a.cents) && txt(a, ['ccar', 'pmo', 'exec', 'sfcb', 'at']))))
    return no + 'a line added is not a line)';
  if (E.edit !== undefined && !(st_isObj(E.edit) && Object.keys(E.edit).every(k => k.indexOf('\u0002') > 0 && st_isObj(E.edit[k]) && typeof E.edit[k].title === 'string' && cents(E.edit[k].cents) && txt(E.edit[k], ['ccar', 'pmo', 'at', 'exec', 'sfcb']))))
    return no + 'an edit is not a line)';
  if (E.del !== undefined && !(st_isObj(E.del) && Object.keys(E.del).every(k => k.indexOf('\u0002') > 0 && st_isObj(E.del[k]) && st_isObj(E.del[k].line))))
    return no + 'a line deleted is not a line)';
  if (E.log !== undefined && !(Array.isArray(E.log) && E.log.every(x => st_isObj(x) && txt(x, ['at', 'act', 'where', 'title', 'said']))))
    return no + 'its log is not a list of changes)';
  return '';
}
function st_checkUfr(u) {
  if (u === undefined || u === null) return '';
  if (!st_isObj(u)) return 'its unfunded lists are not a table by fiscal year';
  for (const k of Object.keys(u)) {
    const f = u[k], no = 'its unfunded list for ' + SP.fyText(k) + ' is not in the shape this page reads (';
    if (!st_isObj(f) || !Number.isInteger(f.fy) || String(f.fy) !== k) return no + 'its fiscal year is not a year)';
    if (!Array.isArray(f.lines)) return no + 'it has no list of lines)';
    for (const l of f.lines) {
      if (!st_isObj(l) || typeof l.ap !== 'string' || !Number.isInteger(l.fy)) return no + 'a line names no appropriation or fiscal year)';
      if (!(Array.isArray(l.cents) && l.cents.length === 7 && l.cents.every(Number.isSafeInteger)) || !Number.isSafeInteger(l.total)) return no + 'a line’s amounts are not whole cents by service)';
      for (const t of ['title', 'pmo', 'ccar', 'rank', 'status', 'exec', 'sfcb']) if (typeof l[t] !== 'string') return no + 'a line’s ' + t + ' is not text)';
    }
    for (const t of ['notes', 'tabs', 'ignored']) if (f[t] !== undefined && !Array.isArray(f[t])) return no + 'its ' + t + ' is not a list)';
  }
  return '';
}
const ST_EMBLEM = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/;
function st_checkPublish(p) {
  if (p === undefined || p === null) return '';
  if (!st_isObj(p)) return 'its publishing settings are not a set of settings';
  if (p.desc !== undefined && !(st_isObj(p.desc) && Object.keys(p.desc).every(k => typeof p.desc[k] === 'string'))) return 'its descriptions are not text by CCaR record';
  // lead and bfm: the two names the first day's build kept, read by nothing since the FM Leads replaced them; a plan that holds them still opens
  for (const t of ['program', 'lead', 'bfm']) if (p[t] !== undefined && typeof p[t] !== 'string') return 'its publishing ' + t + ' is not text';
  if (p.fm !== undefined && !(st_isObj(p.fm) && Object.keys(p.fm).every(k => typeof p.fm[k] === 'string'))) return 'its FM Leads are not names by appropriation';
  if (p.emblem !== undefined && p.emblem !== null && !(typeof p.emblem === 'string' && ST_EMBLEM.test(p.emblem))) return 'its emblem is not a JPEG picture';
  if (p.noEmblem !== undefined && typeof p.noEmblem !== 'boolean') return 'its setting for printing no emblem is not yes or no';
  return '';
}
// THE BAE REPORTS (CONTRACT §14.1, §14.7), in the shapes the engine and the screens read. A file saved before §14 has none,
// which is not a fault (st_baeFill gives it the empty pair); one that has them must hold them whole, or the stoplight
// tables would take their Approved from half a report.
function st_checkBaeOne(r, where) {
  if (!st_isObj(r)) return where + ' is not a report';
  if (!Array.isArray(r.headers) || !r.headers.every(h => typeof h === 'string')) return where + ' has no list of column headers';
  if (r.cols !== undefined && !(Array.isArray(r.cols) && r.cols.length === 4 && r.cols.every(h => typeof h === 'string'))) {
    return where + ' does not say which four columns it read';
  }
  if (!Array.isArray(r.rows)) return where + ' has no list of rows';
  for (let i = 0; i < r.rows.length; i++) {
    const row = r.rows[i], at = where + ', row ' + (i + 1) + ', ';
    if (!st_isObj(row) || !Array.isArray(row.c)) return at + 'is not a row';
    if (row.c.length !== 4) return at + 'has ' + row.c.length + ' values, not 4 (Budget Name, FY, Approved, Authorized)';
    if (typeof row.c[0] !== 'string') return at + 'has a Budget Name that is not text';
    if (row.c[1] !== null && !Number.isInteger(row.c[1])) return at + 'has an FY that is not a year';
    if (row.c[2] !== null && !Number.isSafeInteger(row.c[2])) return at + 'has an Approved amount that is not whole cents';
    if (row.c[3] !== null && !Number.isSafeInteger(row.c[3])) return at + 'has an Authorized amount that is not whole cents';
    if (row.bad !== undefined && !Array.isArray(row.bad)) return at + 'has reasons that are not a list';
    // a row that counts must have what counts: an FY and both amounts (an unreadable one says why it has not)
    if (!(row.bad && row.bad.length) && (row.c[1] === null || row.c[2] === null || row.c[3] === null)) return at + 'is missing its FY or an amount, and does not say why';
    if (row.x !== undefined && !st_isObj(row.x)) return at + 'has columns that are not a list of named values';
    if (row.raw !== undefined && !st_isObj(row.raw)) return at + 'has values as written that are not a list of named values';
    if (row.src !== undefined && !Array.isArray(row.src)) return at + 'does not say where it came from';
  }
  if (typeof r.file !== 'string') return where + ' does not name its file';
  if (typeof r.sheet !== 'string') return where + ' does not name its sheet';
  if (r.stamp !== null && r.stamp !== undefined && typeof r.stamp !== 'string') return where + ' has a date that is not a date';
  if (r.total !== null && r.total !== undefined) {
    const t = r.total;
    if (!st_isObj(t) || !Number.isInteger(t.rowNo) || !(t.approved === null || Number.isSafeInteger(t.approved))
      || !(t.authorized === null || Number.isSafeInteger(t.authorized))) return where + ' has a total row that is not one';
  }
  for (const k of ['importedAt', 'sameSince']) if (r[k] !== undefined && r[k] !== null && typeof r[k] !== 'string') return where + ' has an import time that is not a time';
  return '';
}
function st_checkBae(b) {
  if (!st_isObj(b)) return 'its BAE reports are not a current and a previous report';
  for (const k of Object.keys(b)) if (k !== 'current' && k !== 'previous') return 'its BAE reports hold “' + k + '”, which is neither the current nor the previous report';
  for (const side of ['current', 'previous']) {
    if (b[side] === null || b[side] === undefined) continue;
    const bad = st_checkBaeOne(b[side], 'the ' + side + ' BAE report');
    if (bad) return bad;
  }
  return '';
}
// A state saved before CONTRACT §14 has no bae, and opens as one with no report (§14.7); a side left out is null.
function st_baeFill(st) {
  if (!st_isObj(st.bae)) st.bae = { current: null, previous: null };
  for (const k of ['current', 'previous']) if (st.bae[k] === undefined) st.bae[k] = null;
  return st;
}

// ---------------------------------------------------------------------------------------------------------------
// CAPTURING THE PAGE. Save writes back the page as it was LOADED, never the page as it is now: by then the UI has drawn
// thousands of rows into #app, and a file saved with them would open showing a frozen screen under the live one. The
// state tag and #app are found by their own serialised text in the capture, so each is replaced exactly where it is.
// ---------------------------------------------------------------------------------------------------------------
// the version stamp in a page's head: the one there is written again as this page's, or one is put after the program's
// own marker. Only the head is read, so a plan event that holds the same words is never touched. The stamp's name is put
// together from two pieces so the program's own text never holds it: a search of any APEX file for it finds the stamp, once.
const ST_VER_NAME = 'apex-' + 'version';
const ST_VER_META = new RegExp('<meta\\s+name=["\']?' + ST_VER_NAME + '["\']?[^>]*>', 'i');
function st_stamp(html) {
  const end = html.search(/<\/head>/i);
  if (end < 0) return html;
  const head = html.slice(0, end), vm = '<meta name="' + ST_VER_NAME + '" content="' + SP.VERSION + '">';
  const marker = /<meta\s+name=["']?sfcb-spend-plan["']?[^>]*>/i;
  const next = ST_VER_META.test(head) ? head.replace(ST_VER_META, () => vm) : marker.test(head) ? head.replace(marker, m => m + '\n' + vm) : head;
  return next + html.slice(end);
}
function st_capture() {
  if (st_cap) return st_cap;
  const root = document.documentElement;
  // stamped here, before the state tag and #app are found in it, so every file written from the capture carries the version
  const html = st_stamp('<!DOCTYPE html>\n' + (root ? root.outerHTML : ''));
  const cap = { html, stateAt: -1, stateOpen: '', stateLen: 0, appAt: -1, appOpen: '', appLen: 0, boot: ST_BOOT_NOTE };
  const app = document.getElementById('app');
  if (app) {
    const outer = app.outerHTML, inner = app.innerHTML;
    const at = html.indexOf(outer);
    if (at >= 0 && outer.endsWith(inner + '</div>')) {
      cap.appAt = at; cap.appLen = outer.length; cap.appOpen = outer.slice(0, outer.length - inner.length - '</div>'.length);
      // the shell's own boot note, as this browser serialises it, when the capture came before the UI drew
      const kids = [...app.childNodes].filter(n => !(n.nodeType === 3 && !n.textContent.trim()));
      if (kids.length === 1 && kids[0].nodeType === 1 && kids[0].classList && kids[0].classList.contains('boot-note')) cap.boot = inner;
    }
  }
  const tag = document.getElementById('spState');
  if (tag) {
    const outer = tag.outerHTML, text = tag.textContent;
    // searched for after #app, where the shell puts it: the program's own text can never hold a closing script tag
    const at = html.indexOf(outer, cap.appAt >= 0 ? cap.appAt + cap.appLen : 0);
    const close = '<' + '/script>';
    if (at >= 0 && outer.endsWith(text + close)) {
      cap.stateAt = at; cap.stateLen = outer.length; cap.stateOpen = outer.slice(0, outer.length - text.length - close.length);
    }
  }
  st_cap = cap;
  return cap;
}
// JSON with every '<' written as its JSON escape (a backslash, then u003c). Without it a plan event holding a closing
// script tag would end the tag there and truncate the file: the next opening would see half a state, or none.
// §85 the format is written from what the plan holds, here, where every file this page writes is put together (Save, Save a
// copy, a download, a view-only copy, SP.savedHtml): no plan holding a start of the year leaves the page as format 1
function st_json(state) { return JSON.stringify(st_isObj(state) ? Object.assign({}, state, { v: st_formatOf(state) }) : state).replace(/</g, '\\u003c'); }
function st_htmlFor(state) {
  const cap = st_capture();
  const close = '<' + '/script>';
  const tag = '<script id="spState" type="application/json">' + st_json(state) + close;
  let h = cap.html;
  // spliced from the end backwards, so the earlier position still holds after the later one changes length
  const parts = [];
  if (cap.stateAt >= 0) parts.push({ at: cap.stateAt, len: cap.stateLen, text: cap.stateOpen + st_json(state) + close });
  if (cap.appAt >= 0) parts.push({ at: cap.appAt, len: cap.appLen, text: cap.appOpen + cap.boot + '</div>' });
  parts.sort((a, b) => b.at - a.at);
  for (const p of parts) h = h.slice(0, p.at) + p.text + h.slice(p.at + p.len);
  if (cap.stateAt < 0) {
    // a page with no state tag (not one this build writes) still saves its data: the tag goes before the program
    const at = h.search(/<\/body>/i);
    h = at >= 0 ? h.slice(0, at) + tag + '\n' + h.slice(at) : h + tag;
  }
  return h;
}
SP.savedHtml = function savedHtml() { return st_htmlFor(SP.state); };

// ---------------------------------------------------------------------------------------------------------------
// OPENING
// ---------------------------------------------------------------------------------------------------------------
SP.storeInit = function storeInit() {
  // a second call must not capture again: by then the UI has drawn, and the capture is what every Save writes back
  if (st_inited) return { ok: true, message: '' };
  st_inited = true;
  st_capture();
  st_view = st_loadView();
  if (!st_unloadOn && typeof window.addEventListener === 'function') {
    window.addEventListener('beforeunload', st_beforeUnload);
    st_unloadOn = true;
  }
  SP.state = st_empty();
  st_dirty = false; st_base = null; st_baseWhy = ''; st_dlOnly = false; st_refusedRaw = null; st_taken = null; st_copies.clear();
  st_dataMoved = false; st_savedSet = null;   // known once the file's own plan (or its lack of one) is read below
  st_openedAt = new Date().toISOString();
  const tag = document.getElementById('spState');
  const text = tag ? String(tag.textContent || '').trim() : '';
  if (!tag || text === '' || text === 'null') { st_savedSet = st_setJson(SP.state.settings); return { ok: true, message: '' }; }
  let st;
  try { st = JSON.parse(text); }
  catch (e) {
    st_base = ST_REFUSED; st_baseWhy = 'its saved data cannot be read: ' + ((e && e.message) || e); st_refusedRaw = text;
    return { ok: false, message: 'The data saved in this file cannot be read (' + ((e && e.message) || e) + '), so the page opened empty. '
      + 'The file itself is unchanged; Save asks before writing over it.' };
  }
  if (st === null) { st_savedSet = st_setJson(SP.state.settings); return { ok: true, message: '' }; }
  const why = st_check(st);
  if (why) {
    st_base = ST_REFUSED; st_baseWhy = why;
    return { ok: false, message: 'The data saved in this file was not opened: ' + why + '. The page opened empty, and the file itself is '
      + 'unchanged; Save asks before writing over it.' };
  }
  if (!Array.isArray(st.history)) st.history = [];
  if (st.lastImport === undefined) st.lastImport = null;
  if (st.savedAt === undefined) st.savedAt = null;
  st_baeFill(st);
  st.v = st_formatOf(st);   // §85 held as it will be written (a plan of 2026-12-09's builds holds a start of the year as format 1)
  SP.state = st;
  st_base = st.savedAt;
  st_savedSet = st_setJson(st.settings);
  const aps = SP.APS.filter(a => st.pulls.current[a.id]).map(a => a.label);
  const damaged = st_damagedSay(st);
  return { ok: true, warn: !!damaged, message: (st.savedAt ? 'Opened the plan saved ' + st_when(st.savedAt) : 'Opened the saved plan')
    + (aps.length ? ' (' + st_list(aps) + ').' : '; it holds no pull yet.')
    + (st.bae.current ? ' It holds the BAE report ' + st_baeName(st.bae.current) + '.' : '') + damaged };
};
// ROWS THE SAVED FILE HOLDS THAT COUNT NOWHERE, WITH NO REASON GIVEN (review C11). An import stores every row it reads
// either readable (an FY that is a whole year, an Amount in whole cents) or marked with why it is not, and has since the
// first build, so a row that is neither was changed after it was imported: by hand, or by a tool that rewrote the file.
// The opening check takes it (a number is a number, text is text), and every figure then leaves it out with nothing said:
// a saved O&M pull of $6,000 read $4,000, under "Opened the saved plan". It is not refused (the rest of the plan is good,
// and a file this page opened before opens as it did), and it is not mended (a guess at an FY or an Amount would be a
// figure nobody imported): it is said, by pull, with what to do. The earlier pulls kept for What changed are named apart.
//   -> '' when there is none, else the sentence (with a leading space, to follow the opening message)
function st_damagedSay(st) {
  const parts = [];
  let n = 0;
  for (const [side, what] of [['current', ap => 'the ' + ap + ' pull'], ['previous', ap => 'the earlier ' + ap + ' pull (kept for What changed)']]) {
    const pulls = st_isObj(st.pulls) && st_isObj(st.pulls[side]) ? st.pulls[side] : {};
    for (const a of SP.APS) {
      const p = pulls[a.id];
      if (!st_isObj(p) || !Array.isArray(p.rows)) continue;
      const k = p.rows.filter(r => st_isObj(r) && !(Array.isArray(r.bad) && r.bad.length) && !st_rowCounts(r)).length;
      if (k) { n += k; parts.push(st_rows(k) + ' of ' + what(a.label)); }
    }
  }
  if (!n) return '';
  return ' Check: ' + st_list(parts) + (n === 1 ? ' has' : ' have') + ' an FY or Amount that cannot be read (an FY must be a whole year and an '
    + 'Amount whole cents), so ' + (n === 1 ? 'it is' : 'they are') + ' counted in no figure. The file was changed after '
    + (n === 1 ? 'it was' : 'they were') + ' imported: import the pull again to read ' + (n === 1 ? 'it' : 'them') + ' from its CCaR file.';
}
function st_beforeUnload(ev) {
  if (!st_dirty) return undefined;
  // both, because browsers differ in which one they read; the text itself is never shown by a modern browser
  ev.preventDefault();
  ev.returnValue = '';
  return '';
}

// ---------------------------------------------------------------------------------------------------------------
// THE SWITCHES: this browser's view, kept in localStorage and never in the file. Storage may be refused (a private
// window, a locked-down profile, file:// in some browsers): every touch is in a try, and the page works without it.
// ---------------------------------------------------------------------------------------------------------------
function st_defaultView() {
  if (typeof SP.defaultView === 'function') return SP.defaultView();
  const svc = {};
  for (const s of SP.SERVICES.concat([SP.SVC_UNKNOWN])) svc[s] = true;
  return { svc, lane: { disc: true, mand: true } };
}
// only the known switches, only true or false: a stored view from another version cannot add a switch nothing draws
function st_cleanView(v) {
  const out = st_defaultView();
  if (!st_isObj(v)) return out;
  for (const k of Object.keys(out.svc)) if (st_isObj(v.svc) && st_own(v.svc, k) && typeof v.svc[k] === 'boolean') out.svc[k] = v.svc[k];
  for (const k of Object.keys(out.lane)) if (st_isObj(v.lane) && st_own(v.lane, k) && typeof v.lane[k] === 'boolean') out.lane[k] = v.lane[k];
  return out;
}
function st_loadView() {
  let raw = null;
  try { raw = window.localStorage.getItem(ST_VIEW_KEY); } catch (e) { raw = null; }
  if (!raw) return st_defaultView();
  try { return st_cleanView(JSON.parse(raw)); } catch (e) { return st_defaultView(); }
}
SP.getView = function getView() {
  if (!st_view) st_view = st_defaultView();
  return st_clone(st_view);
};
SP.setView = function setView(view) {
  st_view = st_cleanView(view);
  try { window.localStorage.setItem(ST_VIEW_KEY, JSON.stringify(st_view)); } catch (e) { /* the switches still apply to this page */ }
};

// ---------------------------------------------------------------------------------------------------------------
// AN IMPORT (CONTRACT §11): each appropriation in it replaces that appropriation's current pull, and the pull it
// replaces becomes previous (What changed reads the two). Appropriations not in it keep theirs. The unidentified rows
// are handled the same way: they are the import's, so a new import's replace the last import's.
// ---------------------------------------------------------------------------------------------------------------
// approved and obligated per 'ap|fy' over every readable row, whatever the switches or the first FY: what this pull
// held, the figures What changed compares
function st_totals(pulls, settings) {
  const out = {};
  for (const a of SP.APS) {
    const p = pulls[a.id];
    if (!p || !Array.isArray(p.rows)) continue;
    for (const row of p.rows) {
      const d = SP.deriveRow(row, settings);
      if (d.bad || !Number.isInteger(d.fy) || !Number.isSafeInteger(d.cents)) continue;
      const k = a.id + '|' + d.fy;
      const t = out[k] || (out[k] = { approved: 0, obligated: 0 });
      t.approved += d.cents;
      if (d.status === 'exec') t.obligated += d.cents;
    }
  }
  return out;
}
// §101 each office's part of those figures, {'ap|fy': {pmoKey: [approved, obligated]}}: the import record the Annual Outlook
// reads month by month for one PMO. An import before §101 holds none: for one office, that month is said as not recorded.
function st_pmoTotals(pulls, settings) {
  const out = {};
  for (const a of SP.APS) {
    const p = pulls[a.id];
    if (!p || !Array.isArray(p.rows)) continue;
    for (const row of p.rows) {
      const d = SP.deriveRow(row, settings);
      if (d.bad || !Number.isInteger(d.fy) || !Number.isSafeInteger(d.cents)) continue;
      const k = a.id + '|' + d.fy, o = out[k] || (out[k] = {}), pk = d.k.pmo;
      const t = st_own(o, pk) ? o[pk] : (o[pk] = [0, 0]);
      t[0] += d.cents;
      if (d.status === 'exec') t[1] += d.cents;
    }
  }
  return out;
}
// the readable rows of a pull and their dollars (unreadable rows count in no figure)
function st_readable(p) {
  let rows = 0, cents = 0;
  for (const r of (p && Array.isArray(p.rows) ? p.rows : [])) {
    if (!(r.bad && r.bad.length) && Array.isArray(r.c) && typeof r.c[9] === 'number') { rows++; cents += r.c[9]; }
  }
  return { rows, cents };
}
function st_cents(p) { return st_readable(p).cents; }
function st_usd(c) { return SP.fmtUsd ? SP.fmtUsd(c) : String(c / 100); }
// THE BAE REPORT (CONTRACT §14.7). Its readable rows and their Approved and Authorized, over every row whatever its scope,
// FY or the switches: what the report held, as the history and the shrink question need it. A row counts nowhere when it
// could not be read (its bad says why), exactly as an unreadable pull row.
function st_baeReadable(b) {
  let rows = 0, approved = 0, authorized = 0;
  for (const r of (b && Array.isArray(b.rows) ? b.rows : [])) {
    if (!r || !Array.isArray(r.c) || (r.bad && r.bad.length)) continue;
    if (!Number.isSafeInteger(r.c[2]) || !Number.isSafeInteger(r.c[3])) continue;
    rows++; approved += r.c[2]; authorized += r.c[3];
  }
  return { rows, approved, authorized };
}
// a report by name, for messages: “file” › “sheet”, dated by its file name, else by when it was imported
function st_baeName(b) {
  const at = typeof b.stamp === 'string' && b.stamp ? 'dated ' + b.stamp
    : typeof b.importedAt === 'string' && b.importedAt ? 'imported ' + st_when(b.importedAt) : '';
  return '“' + b.file + '” › “' + b.sheet + '”' + (at ? ' (' + at + ')' : '');
}
// The same report, row for row: what each row holds and the report's own total, never its file name or date (a report
// exported again unchanged is the same report, as a pull imported again is the same pull, review BP-1).
function st_sameBae(a, b) {
  if (!st_isObj(a) || !st_isObj(b) || !Array.isArray(a.rows) || !Array.isArray(b.rows) || a.rows.length !== b.rows.length) return false;
  if (JSON.stringify(a.headers || null) !== JSON.stringify(b.headers || null)) return false;
  const tot = t => (st_isObj(t) ? JSON.stringify([t.approved, t.authorized, t.raw || null]) : 'null');
  if (tot(a.total) !== tot(b.total)) return false;
  const key = r => JSON.stringify([r.c, r.x || {}, r.bad || null, r.raw || null]);
  for (let i = 0; i < a.rows.length; i++) if (key(a.rows[i]) !== key(b.rows[i])) return false;
  return true;
}
// The same pull, row for row: what each row holds, never where it was read from. A pull imported again (an easy slip in
// a downloads folder) moved the identical current pull into previous and threw away the one What changed compared with,
// while the message said "the pull it replaces is kept for What changed" (review IMP-11).
function st_sameRows(a, b) {
  if (!st_isObj(a) || !st_isObj(b) || !Array.isArray(a.rows) || !Array.isArray(b.rows) || a.rows.length !== b.rows.length) return false;
  if (JSON.stringify(a.headers || null) !== JSON.stringify(b.headers || null)) return false;
  const key = r => JSON.stringify([r.c, r.x || {}, r.bad || null, r.raw || null]);
  for (let i = 0; i < a.rows.length; i++) if (key(a.rows[i]) !== key(b.rows[i])) return false;
  return true;
}
// When the rows whose appropriation is not identified came in: the time a pull carries once it has been kept over a later
// import, else the last import's (they arrive with an import, which leaves them unstamped, as parseFiles gives them).
function st_unidAt(st) {
  const p = st.pulls.current.unidentified;
  if (p && typeof p.importedAt === 'string' && p.importedAt) return p.importedAt;
  const rep = st.lastImport && st_isObj(st.lastImport.report) ? st.lastImport.report : null;
  return rep && typeof rep.importedAt === 'string' ? rep.importedAt : null;
}
// A new pull with fewer than half the readable rows of the one on screen. A CCaR pull of a whole appropriation does not
// halve from one week to the next; one that does is a misfiled row, a file cut short, a pull filtered in CCaR, or Amounts
// saved as formulas without their results. Each of those replaced a 218-row Full Fund pull, or a whole O&M pull, with a
// row or with $0, under a message styled as a plain success, whatever the sheet was called (review SEAM-1, SEAM-2, F1,
// DL-2, F4): the misfiled-row question keyed on the sheet's NAME alone.
const ST_SHRINK = 0.5;
// AN OLDER PULL IMPORTED BY MISTAKE (review I39). Obligated money is not taken back from one week to the next but by a
// deobligation or a correction, so a pull whose Actual Execution for a fiscal year is more than $5M AND more than 5% below the
// one it replaces is asked about the same way: it is most likely last week's file. Its file names and import days are said.
const ST_OBL_FALL = Object.freeze({ cents: 500000000, share: 0.05 });
function st_oblByFy(p) {
  const by = new Map();
  for (const r of (p && Array.isArray(p.rows) ? p.rows : [])) {
    if ((r.bad && r.bad.length) || !Array.isArray(r.c) || typeof r.c[9] !== 'number') continue;
    if (!SP.allocStatus || SP.allocStatus(r.c[10]).status !== 'exec') continue;
    const fy = String(r.c[0]);
    by.set(fy, (by.get(fy) || 0) + r.c[9]);
  }
  return by;
}
function st_fileNames(p) {
  const n = (p && Array.isArray(p.files) ? p.files : []).map(f => (f && typeof f.name === 'string' ? f.name : '')).filter(Boolean);
  return n.length ? n.map(x => '“' + x + '”').join(', ') : 'a file not named';
}
SP.applyImport = function applyImport(parsed) {
  if (SP.isViewOnly()) throw new Error(ST_VIEW_ONLY);
  if (!st_isObj(parsed) || !st_isObj(parsed.pulls)) throw new Error('There was nothing to import (the import gave no pulls), so nothing was changed.');
  const keys = Object.keys(parsed.pulls).filter(k => ST_PULL_KEYS.includes(k) && parsed.pulls[k] && Array.isArray(parsed.pulls[k].rows));
  // a BAE report of budgets (CONTRACT §14.7): it comes in alone or beside pulls, and never touches one
  const baeIn = st_isObj(parsed.bae) && Array.isArray(parsed.bae.rows) ? parsed.bae : null;
  if (!keys.length && !baeIn) throw new Error('The import held no rows, so nothing was changed.');
  if (typeof SP.defaultSettings !== 'function') throw new Error('The model is not loaded (SP.defaultSettings is missing), so nothing was imported.');
  const report = st_isObj(parsed.report) ? parsed.report : {};
  const importedAt = typeof report.importedAt === 'string' && report.importedAt ? report.importedAt : new Date().toISOString();
  const st = SP.state;
  const before = {};
  for (const a of SP.APS) if (st.pulls.current[a.id]) before[a.id] = st.pulls.current[a.id];
  const sheetFor = x => (typeof SP.sheetNamedFor === 'function' ? SP.sheetNamedFor(x) : SP.apLabel(x.sheetAp));

  // BEFORE ANYTHING IS REPLACED: an appropriation whose every row sits on a sheet named for another (parseFiles records
  // them: one Full Fund row misfiled on the O&M tab replaced a 40-row Full Fund pull with itself, review IMP-1), and a
  // pull that would leave fewer than half the readable rows of the one it replaces (ST_SHRINK). The person is asked
  // first, as Save asks before writing over a file; declined, nothing changes.
  const strays = (Array.isArray(report.strays) ? report.strays : []).filter(x => st_isObj(x) && keys.includes(x.ap));
  const shrinks = [];
  for (const k of keys) {
    if (k === 'unidentified' || !before[k]) continue;
    const was = st_readable(before[k]), now = st_readable(parsed.pulls[k]);
    if (now.rows < was.rows * ST_SHRINK) shrinks.push({ ap: k, was, now, rows: parsed.pulls[k].rows.length });
  }
  const falls = [];
  for (const k of keys) {
    if (k === 'unidentified' || !before[k] || shrinks.some(z => z.ap === k)) continue;
    const was = st_oblByFy(before[k]), now = st_oblByFy(parsed.pulls[k]);
    for (const [fy, w] of was) {
      const n = now.get(fy) || 0, drop = w - n;
      if (drop > ST_OBL_FALL.cents && drop > Math.abs(w) * ST_OBL_FALL.share) falls.push({ ap: k, fy, was: w, now: n, drop });
    }
  }
  const worry = SP.APS.map(a => a.id).filter(ap => strays.some(x => x.ap === ap) || shrinks.some(x => x.ap === ap) || falls.some(x => x.ap === ap));
  // A BAE REPORT WITH FEWER THAN HALF THE READABLE ROWS of the one on screen is asked about the same way (CONTRACT §14.7):
  // it replaces the whole report, every appropriation's Approved and Authorized with it, and a report filtered before it
  // was exported, or cut short, would quietly take every block it no longer covers back to the CCaR plan.
  const baeNow = st_isObj(st.bae) && st_isObj(st.bae.current) ? st.bae.current : null;
  let baeShrink = null;
  if (baeIn && baeNow) {
    const was = st_baeReadable(baeNow), now = st_baeReadable(baeIn);
    if (now.rows < was.rows * ST_SHRINK) baeShrink = { was, now, rows: baeIn.rows.length };
  }
  if (worry.length || baeShrink) {
    const para = ap => {
      const x = strays.find(y => y.ap === ap), z = shrinks.find(y => y.ap === ap), cur = before[ap], lab = SP.apLabel(ap);
      const bits = [];
      let n = 0;
      if (x) {
        n = x.rows;
        bits.push('Every ' + lab + ' row in this import sits on “' + x.file + '” › “' + x.sheet + '”, a sheet named for ' + sheetFor(x) + ': '
          + st_rows(x.rows) + ', ' + st_usd(x.cents) + ', placed as ' + lab + ' by ' + (x.rows === 1 ? 'its' : 'their') + ' Budget name.');
      }
      if (z) {
        n = z.rows;
        const unread = z.rows - z.now.rows;
        bits.push('This import brings ' + st_rows(z.rows) + ' of ' + lab
          + (unread ? (z.now.rows ? ', and only ' + SP.fmtInt(z.now.rows) + ' of them can be read (' + st_usd(z.now.cents) + '): ' + SP.fmtInt(unread)
              : ', and none of them can be read: ' + (unread === 1 ? 'it' : 'all ' + SP.fmtInt(unread))) + ' could not be read (FY or Amount) and would count nowhere'
            : ' (' + st_usd(z.now.cents) + ')')
          + '. That is fewer than half the ' + SP.fmtInt(z.was.rows) + ' readable rows of the ' + lab + ' pull on screen.');
      }
      const fl = falls.filter(y => y.ap === ap);
      if (fl.length) {
        if (!n) n = parsed.pulls[ap].rows.length;
        bits.push('In this import (' + st_fileNames(parsed.pulls[ap]) + '), ' + lab + ' Obligated (rows CCaR marks Actual Execution) falls against the pull on screen ('
          + st_fileNames(cur) + ', imported ' + st_day(cur.importedAt) + '): ' + fl.map(y => SP.fyText(y.fy) + ' from ' + st_usd(y.was) + ' to ' + st_usd(y.now) + ', ' + st_usd(y.drop) + ' less').join('; ')
          + '. A newer pull rarely obligates less, so this may be an older file.');
      }
      bits.push(cur ? 'Imported, ' + (n === 1 ? 'it replaces' : 'they replace') + ' the whole current ' + lab + ' pull (' + st_rows(cur.rows.length) + ', '
          + st_usd(st_cents(cur)) + ', imported ' + st_day(cur.importedAt) + ').'
        : 'Imported, ' + (n === 1 ? 'it becomes' : 'they become') + ' the whole ' + lab + ' pull.');
      return bits.join(' ');
    };
    const oneStray = strays.length === 1 && strays[0].rows === 1;
    const adv = [];
    // The advice used to be "move it to the right sheet": an O&M file has no Full Fund sheet, so the person made one, and
    // the row on its own tab replaced the whole Full Fund pull with no question (review SEAM-2). A row of another
    // appropriation is put right by its Budget, or by leaving it out of this file: its own pull is imported whole.
    if (strays.length) adv.push('If ' + (oneStray ? 'that row is' : 'those rows are') + ' misfiled, press Cancel: nothing is imported. Then correct '
      + (oneStray ? 'its' : 'their') + ' Budget, or take ' + (oneStray ? 'it' : 'them') + ' out of this file: a row belongs in its own '
      + 'appropriation’s pull, which is imported whole. Given a sheet of ' + (oneStray ? 'its' : 'their') + ' own in this file, '
      + (oneStray ? 'it' : 'they') + ' would still replace that whole pull.');
    const shrinkOnly = shrinks.filter(z => !strays.some(x => x.ap === z.ap)).map(z => SP.apLabel(z.ap));
    if (shrinkOnly.length) adv.push('If ' + (shrinkOnly.length === 1 ? 'this is not the whole ' + shrinkOnly[0] + ' pull' : 'these are not the whole '
      + st_list(shrinkOnly) + ' pulls') + ' (a file cut short, a pull filtered in CCaR, a misfiled row, or Amounts saved as formulas without their '
      + 'results), press Cancel: nothing is imported, and the ' + (shrinkOnly.length === 1 ? 'pull' : 'pulls') + ' on screen stay.');
    const fallOnly = falls.filter(y => !strays.some(x => x.ap === y.ap)).map(y => SP.apLabel(y.ap)).filter((x, i, a) => a.indexOf(x) === i);
    if (fallOnly.length) adv.push('If ' + (fallOnly.length === 1 ? 'this is not the newest ' + fallOnly[0] + ' pull' : 'these are not the newest ' + st_list(fallOnly) + ' pulls')
      + ', press Cancel: nothing is imported, and the ' + (fallOnly.length === 1 ? 'pull' : 'pulls') + ' on screen stay. A deobligation or a CCaR correction can lower Obligated: then import anyway.');
    const paras = worry.map(para);
    if (baeShrink) {
      const z = baeShrink, unread = z.rows - z.now.rows;
      paras.push('This import brings a BAE report of ' + st_rows(z.rows)
        + (unread ? (z.now.rows ? ', and only ' + SP.fmtInt(z.now.rows) + ' of them can be read' : ', and none of them can be read') : '')
        + ' (Approved ' + st_usd(z.now.approved) + '). That is fewer than half the ' + SP.fmtInt(z.was.rows) + ' readable rows of the BAE report on '
        + 'screen. Imported, it replaces that whole report (' + st_baeName(baeNow) + ', Approved ' + st_usd(z.was.approved) + '), for every appropriation.');
      adv.push('If this is not the whole BAE report (one filtered before it was exported, or cut short), press Cancel: nothing is imported, '
        + 'and the report on screen stays.');
    }
    const q = paras.join('\n\n') + '\n\n' + adv.join('\n\n') + '\n\nImport anyway?';
    let yes = false;
    try { yes = typeof window.confirm === 'function' && !!window.confirm(q); } catch (e) { yes = false; }
    if (!yes) {
      const why = worry.map(ap => {
        const x = strays.find(y => y.ap === ap), z = shrinks.find(y => y.ap === ap);
        if (x) return '“' + x.file + '” › “' + x.sheet + '”, a sheet named for ' + sheetFor(x) + ', holds every ' + SP.apLabel(ap) + ' row in the import ('
          + st_rows(x.rows) + ', ' + st_usd(x.cents) + ')';
        if (!z) return 'the import’s ' + SP.apLabel(ap) + ' Obligated is less than the pull on screen’s (' + falls.filter(y => y.ap === ap).map(y => SP.fyText(y.fy) + ' ' + st_usd(y.drop) + ' less').join('; ') + ')';
        return 'the import’s ' + SP.apLabel(ap) + ' pull has ' + SP.fmtInt(z.now.rows) + ' readable row' + (z.now.rows === 1 ? '' : 's') + ' (' + st_usd(z.now.cents)
          + '), fewer than half the ' + SP.fmtInt(z.was.rows) + ' of the one on screen';
      });
      const targets = worry.map(ap => 'the ' + SP.apLabel(ap) + ' pull');
      if (baeShrink) {
        why.push('the import’s BAE report has ' + SP.fmtInt(baeShrink.now.rows) + ' readable row' + (baeShrink.now.rows === 1 ? '' : 's') + ' (Approved '
          + st_usd(baeShrink.now.approved) + '), fewer than half the ' + SP.fmtInt(baeShrink.was.rows) + ' of the one on screen');
        targets.push('the BAE report');
      }
      const w = why.join('; ');
      return { ok: false, message: 'Nothing was imported. ' + w.charAt(0).toUpperCase() + w.slice(1) + ', and you chose not to let ' + (targets.length === 1 ? 'it' : 'those')
        + ' replace ' + st_list(targets) + '.'
        + (strays.length ? ' If rows are misfiled, correct their Budget, or take them out of this file (each appropriation’s pull is imported whole), and import again.' : '')
        + (shrinkOnly.length ? ' Import the whole ' + st_list(shrinkOnly) + ' pull' + (shrinkOnly.length === 1 ? '' : 's') + ' when you have ' + (shrinkOnly.length === 1 ? 'it' : 'them') + '.' : '')
        + (fallOnly.length ? ' Import the newest ' + st_list(fallOnly) + ' pull' + (fallOnly.length === 1 ? '' : 's') + '.' : '')
        + (baeShrink ? ' Import the whole BAE report when you have it.' : '') };
    }
  }

  const unidWas = st.pulls.current.unidentified ? { p: st.pulls.current.unidentified, at: st_unidAt(st) } : null;
  const same = [];
  for (const k of keys) {
    const cur = st.pulls.current[k], nw = st_clone(parsed.pulls[k]);
    if (k !== 'unidentified' && cur && st_sameRows(cur, nw)) {
      // An identical pull leaves previous as it was: it is still the one What changed compares with. The new pull is
      // still THIS import's (its date is today's), and it records since when its rows have been on screen: What changed
      // went on showing last week's changes under "the last two pulls" as if this week's pull had brought them (review BP-1).
      same.push(k);
      const since = typeof cur.sameSince === 'string' && cur.sameSince ? cur.sameSince : cur.importedAt;
      if (typeof since === 'string' && since) nw.sameSince = since;
    } else if (cur && !SP.holdOf(k)) st.pulls.previous[k] = cur;     // §77 a held pull stays the one compared with
    st.pulls.current[k] = nw;
  }
  // THE ROWS WHOSE APPROPRIATION IS NOT IDENTIFIED stay as long as a pull the same import brought is on screen. They
  // used to go whenever an import held none: an import of Full Fund alone took away the rows of the very file O&M,
  // Spares and OPN still came from, and nothing said so (review SEAM-3). Once every pull their import brought has been
  // replaced, they go to previous, so the Summary never names rows of a file nothing on screen came from (review R6);
  // either way the message says what became of them.
  let unidSaid = '';
  if (!keys.length && unidWas) {
    // AN IMPORT HOLDING ONLY A BAE REPORT touches no pull (CONTRACT §14.7): the rows stay exactly where they are. They
    // carry their own import's time from now on, because the last import is no longer theirs (§11).
    if (unidWas.at) unidWas.p.importedAt = unidWas.at;
  } else if (!keys.includes('unidentified') && unidWas) {
    const stays = !!unidWas.at && SP.APS.some(a => !keys.includes(a.id) && st.pulls.current[a.id] && st.pulls.current[a.id].importedAt === unidWas.at);
    const n = Array.isArray(unidWas.p.rows) ? unidWas.p.rows.length : 0;
    const from = unidWas.at ? 'from the import of ' + st_day(unidWas.at) : 'from an earlier import';
    if (stays) {
      unidWas.p.importedAt = unidWas.at;
      if (n) unidSaid = 'The ' + st_rows(n) + ' whose appropriation was not identified, ' + from + ', ' + (n === 1 ? 'stays' : 'stay')
        + ' with the pulls it brought that are still on screen (see the Import report).';
    } else {
      st.pulls.previous.unidentified = unidWas.p;
      delete st.pulls.current.unidentified;
      if (n) unidSaid = 'The ' + st_rows(n) + ' whose appropriation was not identified, ' + from + ', ' + (n === 1 ? 'is' : 'are')
        + ' no longer on screen: every pull that import brought has now been replaced.';
    }
  }
  // THE BAE REPORT replaces the one on screen whole (it covers every appropriation); the one it replaces becomes previous,
  // for What changed. One that repeats it row for row leaves previous as it is and records since when its rows have been
  // on screen, as a pull does (review BP-1).
  let baeSame = false, baeWas = null;
  if (baeIn) {
    st_baeFill(st);
    const cur = st.bae.current, nw = st_clone(baeIn);
    nw.importedAt = importedAt;
    delete nw.sameSince;
    if (cur && st_sameBae(cur, nw)) {
      baeSame = true;
      const since = typeof cur.sameSince === 'string' && cur.sameSince ? cur.sameSince : cur.importedAt;
      if (typeof since === 'string' && since) nw.sameSince = since;
    } else if (cur) { st.bae.previous = cur; baeWas = cur; }
    st.bae.current = nw;
  }
  // The settings a person chose stay; only Data through follows the new pull (CONTRACT §4.1). An import that placed no
  // row in any appropriation brings no pull, so it leaves Data through where the person set it (review IMP-12).
  const aps = SP.APS.filter(a => keys.includes(a.id)).map(a => a.id);
  const def = SP.defaultSettings(importedAt);
  const first = !st_isObj(st.settings);
  const was = first ? null : st.settings.asOf;
  // an import holding only a BAE report leaves Data through alone (CONTRACT §14.7): the month is the pull's
  const moveAsOf = keys.length > 0 && (first || aps.length > 0);
  st.settings = moveAsOf ? (first ? def : Object.assign({}, st.settings, { asOf: def.asOf })) : st.settings;
  const hist = { importedAt, aps, totals: st_totals(st_pick(st.pulls.current, aps), st.settings), pmo: st_pmoTotals(st_pick(st.pulls.current, aps), st.settings) };
  if (baeIn) { const r = st_baeReadable(st.bae.current); hist.bae = { rows: r.rows, approved: r.approved, authorized: r.authorized }; }
  st.history.push(hist);
  st.lastImport = { report: st_clone(report) };
  st_changed();

  // what the person needs to know, in the order they need it. A refused file, rows that count nowhere and dates that could
  // not be read used to reach the Import report only, while the message line read as a clean success (review IMP-4, IMP-9).
  // Rows that count nowhere make it a warning too: an import whose every Amount was unreadable put an appropriation at $0
  // in a green message (review F4, DL-2).
  const said = [];
  let warn = false;
  if (aps.length) {
    said.push('Imported ' + st_list(aps.map(ap => SP.apLabel(ap) + ' (' + st_rows(st.pulls.current[ap].rows.length) + ')')) + '.');
  } else if (keys.length) said.push('No row in this import could be placed in an appropriation.');
  // the report by name and date, and the rows it counts (CONTRACT §14.7): counted as the stoplight tables count them
  // (SP.baeTally, §14.2: readable, a sustainment budget, of First FY or later, its service and lane shown), the rest by
  // why. It gave the rows read and the money of every readable row, Flyaway, RDT&E and the years before First FY included,
  // so its Approved was far larger than any table shows (559 of the real report's 1,158 rows are sustainment budgets) and
  // matched nothing a reader could check it against (review I4-6). A page with no settings yet counts by the First FY a
  // first pull will give it.
  const baeRep = st_isObj(report.bae) ? report.bae : {};
  if (baeIn) {
    const b = st.bae.current, n = b.rows.length;
    let t = null;
    try { t = typeof SP.baeTally === 'function' ? SP.baeTally(b, st.settings || def, SP.getView()) : null; } catch (e) { t = null; }
    let counted = '';
    if (t) {
      const not = [];
      if (t.flyaway) not.push(SP.fmtInt(t.flyaway) + ' Flyaway (production)');
      if (t.noap) not.push(SP.fmtInt(t.noap) + (t.noap === 1 ? ' that names' : ' that name') + ' no appropriation');
      if (t.first) not.push(SP.fmtInt(t.first) + ' before ' + SP.fyText(t.firstFY));
      // §15.3, §17.3: FY2025 O&M OBBBA funding, left out by its own rule (SP.isObbba25), after the First FY as in §4.3
      if (t.obbba) not.push(SP.fmtInt(t.obbba) + ' ' + SP.fyText(SP.OBBBA_FY) + ' O&M OBBBA');
      if (t.off) not.push(SP.fmtInt(t.off) + ' in a service or lane switched off');
      if (t.bad) not.push(SP.fmtInt(t.bad) + ' that could not be read');
      // what "counted" means names the rule too when it took rows out, as it names the switches (review P5-6: "30 of them
      // counted (sustainment budgets of FY2025 or later)" where 38 rows were that, 8 of them FY2025 OBBBA funding)
      counted = ', ' + (t.yes === n && n !== 1 ? 'every one' : t.yes === n ? 'it' : SP.fmtInt(t.yes) + ' of them') + ' counted (sustainment budgets of ' + SP.fyText(t.firstFY)
        + ' or later' + (t.obbba ? ', ' + SP.fyText(SP.OBBBA_FY) + ' O&M OBBBA funding left out' : '') + (t.off ? ', in the services and lanes shown' : '') + ')'
        + (not.length ? '; not counted: ' + st_list(not) : '');
    }
    said.push('Imported the BAE report “' + b.file + '” › “' + b.sheet + '”, ' + (b.stamp ? 'dated ' + b.stamp : 'which has no date in its file name')
      + ': ' + st_rows(n) + counted + '.');
  }
  const refused = (Array.isArray(report.refusedFiles) ? report.refusedFiles : []).filter(st_isObj);
  for (const f of refused) {
    warn = true;
    said.push('“' + f.file + '” was refused, so nothing in it was imported: ' + String(f.why).replace(/\.\s*$/, '') + '.');
  }
  for (const x of strays) {
    warn = true;
    said.push('Check: every ' + SP.apLabel(x.ap) + ' row came from “' + x.file + '” › “' + x.sheet + '”, a sheet named for ' + sheetFor(x)
      + ' (' + st_rows(x.rows) + ', ' + st_usd(x.cents) + '), and ' + (x.rows === 1 ? 'it is' : 'they are') + ' now the whole ' + SP.apLabel(x.ap) + ' pull.');
  }
  for (const z of shrinks) {
    warn = true;
    said.push('Check: the ' + SP.apLabel(z.ap) + ' pull now has ' + SP.fmtInt(z.now.rows) + ' readable row' + (z.now.rows === 1 ? '' : 's') + ' (' + st_usd(z.now.cents)
      + '), where the pull it replaced had ' + SP.fmtInt(z.was.rows) + ' (' + st_usd(z.was.cents) + ').');
  }
  if (baeShrink) {
    warn = true;
    said.push('Check: the BAE report now has ' + SP.fmtInt(baeShrink.now.rows) + ' readable row' + (baeShrink.now.rows === 1 ? '' : 's') + ' (Approved '
      + st_usd(baeShrink.now.approved) + '), where the report it replaced had ' + SP.fmtInt(baeShrink.was.rows) + ' (Approved ' + st_usd(baeShrink.was.approved) + ').');
  }
  // the report's own total row disagreeing with its rows is a report to check before it is briefed from (CONTRACT §14.1)
  if (baeIn && st_isObj(baeRep.total) && baeRep.total.ok === false) {
    warn = true;
    said.push('Check: the BAE report’s own total row (row ' + baeRep.total.rowNo + ') does not agree with the sum of its readable rows (see the Import report).');
  }
  // ROWS THE SAME IN EVERY COLUMN (review C1). A pull pasted onto itself imported cleanly with every dollar counted twice and
  // a green message. They are kept and counted (Brad, 5 Dec 2026: two real rows can be alike), and said with the money the
  // copies add, by appropriation, so a pasting mistake is seen before its figures are briefed. parseFiles finds them.
  const dupBy = new Map();
  for (const d of (Array.isArray(report.dups) ? report.dups : []).filter(st_isObj)) {
    const k = Math.max(0, (Array.isArray(d.rows) ? d.rows.length : 0) - 1);
    if (!k || !aps.includes(d.ap)) continue;
    const t = dupBy.get(d.ap) || { rows: 0, cents: 0 };
    t.rows += k;
    if (Number.isSafeInteger(d.cents)) t.cents += d.cents * k;
    dupBy.set(d.ap, t);
  }
  if (dupBy.size) {
    warn = true;
    const k = [...dupBy.values()].reduce((a, t) => a + t.rows, 0);
    said.push('Check: ' + st_list([...dupBy].map(([ap, t]) => st_apRows(ap, t.rows, t.cents))) + (k === 1 ? ' repeats an earlier row of its pull' : ' repeat an earlier row of their pull')
      + ' in every column: ' + (k === 1 ? 'it is' : 'they are') + ' kept and counted, as two real rows can be alike. If rows were pasted in twice, take out the copies '
      + 'and import again (see the Import report).');
  }
  // ROWS HIDDEN OR FILTERED OUT IN EXCEL (review C3). A file is imported whole, whatever Excel shows, so a pull filtered down
  // to a few rows brought every row with nothing said. Still imported whole (a pull is what CCaR exported, not what a
  // filter left showing), and said, with their money, so nobody takes the figures for the filtered few.
  const hidBy = new Map();
  for (const h of (Array.isArray(report.hidden) ? report.hidden : []).filter(st_isObj)) {
    const t = hidBy.get(h.ap) || { rows: 0, cents: 0 };
    t.rows++;
    if (Number.isSafeInteger(h.cents)) t.cents += h.cents;
    hidBy.set(h.ap, t);
  }
  const repSheets = (Array.isArray(report.files) ? report.files : []).filter(st_isObj).flatMap(fr => (Array.isArray(fr.sheets) ? fr.sheets : []).filter(st_isObj));
  const baeHid = repSheets.filter(s => s.bae && s.used && Number.isInteger(s.hidden) && s.hidden > 0).reduce((a, s) => a + s.hidden, 0);
  if (hidBy.size || baeHid) {
    warn = true;
    const k = [...hidBy.values()].reduce((a, t) => a + t.rows, 0) + baeHid;
    said.push('Check: ' + st_list([...hidBy].map(([ap, t]) => st_apRows(ap, t.rows, t.cents)).concat(baeHid ? [st_rows(baeHid) + ' of the BAE report'] : []))
      + (k === 1 ? ' was' : ' were') + ' hidden or filtered out in Excel: ' + (k === 1 ? 'it is' : 'they are') + ' imported like every other row, as a file is '
      + 'imported whole, whatever Excel shows (see the Import report).');
  }
  // §77 a held appropriation keeps its held pull: the one replaced now is not kept, and the message says so
  const heldNow = aps.filter(ap => before[ap] && !same.includes(ap) && SP.holdOf(ap));
  if (heldNow.length) said.push('What changed still compares ' + st_list(heldNow.map(SP.apLabel)) + ' with the held pull' + (heldNow.length === 1 ? '' : 's')
    + ' (release it on What Changed to compare with the last pull again).');
  const replaced = aps.filter(ap => before[ap] && !same.includes(ap) && !SP.holdOf(ap));
  if (replaced.length) said.push('The ' + st_list(replaced.map(SP.apLabel)) + ' pull' + (replaced.length === 1 ? ' it replaces is' : 's it replaces are')
    + ' kept for What changed.');
  // "the earlier pull What changed compares with is kept" was said of a pull imported twice into a page that held no
  // earlier pull at all, and What changed then said "Only one pull so far" (review SEAM-6, F10, SCR2-6, BP-5)
  const sameWith = same.filter(k => st.pulls.previous[k]), sameAlone = same.filter(k => !st.pulls.previous[k]);
  const sameLead = ks => 'The ' + st_list(ks.map(SP.apLabel)) + ' pull' + (ks.length === 1 ? ' is the same as the one' : 's are the same as the ones') + ' on screen, row for row';
  if (sameWith.length) said.push(sameLead(sameWith) + ', so What changed still compares ' + (sameWith.length === 1 ? 'it' : 'each')
    + ' with the pull before it, and says nothing changed since.');
  if (sameAlone.length) said.push(sameLead(sameAlone) + '; there is no earlier ' + (sameAlone.length === 1 ? 'pull' : 'pull of ' + (sameAlone.length === 2 ? 'either' : 'any'))
    + ' for What changed to compare with yet.');
  if (baeWas) said.push('The BAE report it replaces, ' + st_baeName(baeWas) + ', is kept for What changed.');
  if (baeSame) said.push('The BAE report is the same as the one on screen, row for row' + (st.bae.previous
    ? ', so What changed still compares it with the report before it, and says nothing changed since.'
    : '; there is no earlier report for What changed to compare with yet.'));
  const kept = SP.APS.filter(a => before[a.id] && !aps.includes(a.id));
  if (kept.length) {
    const byDay = new Map();
    for (const a of kept) {
      // to the minute when it came in the same day as this import: "keep their pulls of 2026-11-09" on the day of a
      // second import said nothing about which pulls were the older ones (review SCR2-11)
      const at = before[a.id].importedAt;
      const sec = x => { const t = new Date(Date.parse(x)); return isNaN(t.getTime()) ? '' : ':' + SP.pad2(t.getSeconds()); };
      const d = (!st_day(at) || st_day(at) !== st_day(importedAt) ? st_day(at)
        : st_when(at) !== st_when(importedAt) ? st_when(at) : st_when(at) + sec(at)) || 'an unknown date';
      if (!byDay.has(d)) byDay.set(d, []);
      byDay.get(d).push(a.label);
    }
    said.push([...byDay].map(([d, l]) => st_list(l) + ' keep' + (l.length === 1 ? 's its pull' : ' their pulls') + ' of ' + d).join('; ') + '.');
  }
  if (unidSaid) said.push(unidSaid);
  const unread = aps.map(ap => [ap, st.pulls.current[ap].rows.filter(r => r.bad && r.bad.length).length]).filter(([, n]) => n);
  if (unread.length) {
    warn = true;
    const n = unread.reduce((a, [, k]) => a + k, 0);
    said.push(st_list(unread.map(([ap, k]) => SP.fmtInt(k) + ' ' + SP.apLabel(ap))) + ' row' + (n === 1 ? '' : 's')
      + ' could not be read (FY or Amount): ' + (n === 1 ? 'it is' : 'they are') + ' kept and counted nowhere (see the Import report).');
  }
  const baeBad = baeIn ? st.bae.current.rows.filter(r => r.bad && r.bad.length).length : 0;
  if (baeBad) {
    warn = true;
    said.push(st_rows(baeBad) + ' of the BAE report could not be read (Budget Name, FY or an amount): ' + (baeBad === 1 ? 'it is' : 'they are')
      + ' kept and counted nowhere (see the Import report).');
  }
  const db = (Array.isArray(report.dateUnreadable) ? report.dateUnreadable : []).filter(st_isObj);
  const dDate = db.filter(d => d.column === 'Date').length, dMonth = db.filter(d => d.column === 'Month').length;
  // A Date that could not be read is a warning, with the share of each pull's money it puts in No date (review C2): a pull
  // whose every Date was unread counts its money in the headline and in no month, so the monthly spend plan, the
  // cumulative and the monthly Obligation % read $0 beside a headline that reads the whole pull, under a green message.
  if (dDate) {
    warn = true;
    const inNo = new Map();
    for (const d of db) if (d.column === 'Date' && aps.includes(d.ap) && Number.isSafeInteger(d.cents)) inNo.set(d.ap, (inNo.get(d.ap) || 0) + d.cents);
    const share = [...inNo].map(([ap, c]) => {
      const tot = st_pullCents(st.pulls.current[ap]);
      return st_usd(c) + ' of ' + SP.apLabel(ap) + '’s ' + st_usd(tot) + (tot > 0 && SP.fmtPct ? ' (' + SP.fmtPct(c / tot) + ')' : '');
    });
    said.push(st_rows(dDate) + ' ' + (dDate === 1 ? 'has a Date' : 'have a Date') + ' that could not be read: ' + (dDate === 1 ? 'it is' : 'they are')
      + ' in the No date column, in no month' + (share.length ? ', holding ' + st_list(share) : '') + ' (the Import report lists each one).');
  }
  if (dMonth) said.push(SP.fmtInt(dMonth) + ' Month value' + (dMonth === 1 ? '' : 's') + ' could not be read (see the Import report).');
  // MERGED CELLS FILLED (review C4): a value the file holds once and this page reads on every row its merge covers, said as
  // a conversion is, so it is never a surprise (the Import report names each range)
  const merged = repSheets.filter(s => s.used && st_isObj(s.merged) && Number.isInteger(s.merged.cells) && s.merged.cells > 0).reduce((a, s) => a + s.merged.cells, 0);
  if (merged) said.push(SP.fmtInt(merged) + ' merged cell' + (merged === 1 ? ' was' : 's were') + ' read as the value Excel shows in ' + (merged === 1 ? 'it' : 'them')
    + ', the first cell of ' + (merged === 1 ? 'its range' : 'their range') + ' (see the Import report).');
  const un = keys.includes('unidentified') ? parsed.pulls.unidentified.rows.length : 0;
  if (un) {
    warn = true;
    said.push(st_rows(un) + ' whose appropriation was not identified ' + (un === 1 ? 'is' : 'are') + ' kept apart and counted nowhere (see the Import report).');
  }
  const lab = v => (SP.asOfLabel ? SP.asOfLabel(v) : v);
  if (moveAsOf) {
    said.push('Data through ' + (first ? 'set' : 'reset') + ' to ' + lab(def.asOf) + ', the last full month before this import'
      + (!first && was && was !== def.asOf ? ' (it was ' + lab(was) + ')' : '') + '; change it at the top if the pull runs later.');
  } else if (was) said.push('Data through stays ' + lab(was) + ': no pull came in to move it.');
  return { ok: true, warn, message: said.join(' ') };
};
function st_pick(current, aps) {
  const o = {};
  for (const ap of aps) o[ap] = current[ap];
  return o;
}

// TAKING A SAVED PLAN INTO THIS PAGE. Each copy of the tool holds its own data, so a plan could not reach a new or fixed
// copy: Import refused the .html as a "truncated" workbook, and re-importing the tool's own Excel export lost the
// Authorized entries, the special CCaRs, goal edits, budget overrides, the earlier pulls, the history and the unidentified
// rows (review IMP-7). The whole state is read from the file, checked exactly as an opening checks it, and becomes this
// page's, after a question when the page holds a plan or unsaved work. Every derived field is worked out again by THIS
// copy's rules (CONTRACT §3). This page's own file is not touched: Save writes it, through the same checks as ever.
//   text  the saved plan's HTML;  name  its file name, for the messages
SP.takePlan = function takePlan(text, name) {
  if (SP.isViewOnly()) return { ok: false, message: ST_VIEW_ONLY };
  const fname = String(name || 'that file');
  const f = st_readFile(text);
  if (f.why) return { ok: false, message: 'Nothing was taken: “' + fname + '” ' + f.why + '.' };
  if (!f.state) return { ok: false, message: 'Nothing was taken: “' + fname + '” is an APEX file with no plan saved in it.' };
  const why = st_check(f.state);
  if (why) return { ok: false, message: 'Nothing was taken from “' + fname + '”: ' + why + '.' };
  const inc = f.state;
  const aps = SP.APS.filter(a => inc.pulls.current[a.id]).map(a => a.label);
  // a plan whose only data is a BAE report (CONTRACT §14) is a plan: the report is what it brings
  const incBae = st_isObj(inc.bae) && st_isObj(inc.bae.current);
  if (!aps.length && !incBae) return { ok: false, message: 'Nothing was taken: the plan in “' + fname + '” holds no pull.' };
  const st = SP.state;
  const mine = SP.APS.filter(a => st.pulls.current[a.id]).map(a => a.label);
  const mineBae = st_isObj(st.bae) && st_isObj(st.bae.current);
  // §84 the start of the year goes with the plan it belongs to: this page's is replaced by the plan's own, or goes when the plan
  // has none (review, 9 Dec 2026: the question named the pulls and not the start of the year, which no import brings back)
  const ysOf = s => SP.APS.filter(a => st_isObj(s.yearStart) && st_own(s.yearStart, a.id) && st_isObj(s.pulls) && st_isObj(s.pulls.yearStart) && st_own(s.pulls.yearStart, a.id)).map(a => a.label);
  const ysMine = ysOf(st), ysInc = ysOf(inc), ysW = ysInc.length ? ', start of the year' : '';
  // what each plan holds, in words: its pulls, and its BAE report when it has one (said only then, so a plan without one
  // reads as it always has)
  const holds = (l, b) => st_list(l.concat(b ? ['the BAE report'] : []));
  const saved = inc.savedAt ? ', saved ' + st_when(inc.savedAt) : '';
  const andBae = incBae || mineBae ? ', BAE reports' : '';
  // §35 a view-only copy carries only what its screens show (review A6: taken, it was said to bring an import history and a
  // last import report it does not have): what it brings is said as what it is, and what it lacks is named
  const copy = inc.viewOnly === true;
  const what = copy ? 'its pulls, earlier pulls' + ysW + (incBae ? ', BAE report' : '') + ', settings and unfunded lists'
    : 'its pulls, earlier pulls' + ysW + (incBae ? ', BAE reports' : '') + ', import history, settings and last import report';
  const ysGone = ysMine.length ? 'This page’s start of the year (' + st_list(ysMine) + ') goes with it' + (ysInc.length ? ': the plan brings its own (' + st_list(ysInc) + ')' : ': the plan has none') + '. ' : '';
  if (mine.length || st_dirty || mineBae || ysMine.length) {
    const q = 'This page holds ' + (mine.length || mineBae ? 'a plan (' + holds(mine, mineBae) + ')' : 'work') + (st_dirty ? ' with unsaved changes' : '') + '.\n\n'
      + 'Taking the plan in “' + fname + '” (' + holds(aps, incBae) + saved + ') replaces it on this page: '
      + (copy ? what + '. It is a view-only copy: ' + ST_COPY_LACKS + '. '
        : 'its pulls, earlier pulls' + ysW + andBae + ', import history, settings and last import report. ')
      + ysGone + 'This page’s own file is not changed until you Save.\n\nTake it?';
    let yes = false;
    try { yes = typeof window.confirm === 'function' && !!window.confirm(q); } catch (e) { yes = false; }
    if (!yes) return { ok: false, message: 'Nothing was taken: you chose to keep this page’s plan, and “' + fname + '” was not read into it.' };
  }
  const next = st_clone(inc);
  if (!Array.isArray(next.history)) next.history = [];
  if (next.lastImport === undefined) next.lastImport = null;
  delete next.viewOnly;   // a plan taken out of a view-only copy (§35) is this page's plan, to keep working on
  delete next.monthRecord;   // §101 the copy's month record stands in for an import history this page does not have
  if (copy) st_unmarkCopy(next.ufr);
  st_baeFill(next);   // a plan saved before CONTRACT §14 is taken with no report, as it opens with none
  // the save time stays this page's: it is what this page's own file holds, and what Save checks that file against
  next.savedAt = st.savedAt === undefined ? null : st.savedAt;
  SP.state = next;
  // A file that holds the very plan taken holds nothing this page lacks: Save told the person that plan "is not the one
  // on screen", or was saved "by someone else", and "is lost" (review SEAM-4). Remembered until this page saves.
  st_taken = { at: typeof inc.savedAt === 'string' && inc.savedAt ? inc.savedAt : null, name: fname };
  st_changed();
  const damaged = st_damagedSay(next);   // rows that count nowhere with no reason given, said as an opening says them (review C11)
  return { ok: true, warn: !!damaged, message: 'Took the plan in “' + fname + '” (' + holds(aps, incBae) + saved + '): ' + what + '.'
    + (copy ? ' “' + fname + '” is a view-only copy: ' + ST_COPY_LACKS + '.' : '')
    + (ysMine.length && !ysInc.length ? ' It has no start of the year: this page’s (' + st_list(ysMine) + ') went with the plan it replaced.' : '')
    + ' Its figures are worked out by this copy of the tool. Save to keep it in this page’s file.' + damaged };
};
// what a view-only copy does not carry (SP.viewOnlyHtml), said when a plan or lists are taken out of one
const ST_COPY_LACKS = 'it carries only what its screens show, so it has no import history, no last import report, no earlier BAE report, '
  + 'no SFWG ticks or notes, no deleted unfunded lines or log of the edits to them (the edits are in the lines), and only the pull columns '
  + 'its screens read and the three name columns (Contracting POC, Material Lead, PM/TPOC)';
// a plan or lists taken out of a view-only copy: a line's Edited mark goes. It told the copy's reader the keeper had edited the line;
// on this page the line is as the copy had it, with no tracker's line behind it to go back to. Its New mark and its rank key stay:
// the ranking the copy carries finds its lines by them.
function st_unmarkCopy(ufr) {
  if (!st_isObj(ufr)) return;
  for (const k of Object.keys(ufr)) for (const l of (st_isObj(ufr[k]) && Array.isArray(ufr[k].lines) ? ufr[k].lines : [])) if (st_isObj(l)) delete l.edited;
}

// §34 WHAT WAS TYPED INTO THE LAST VERSION, TAKEN INTO THIS ONE. Brad, 18 Nov 2026: "As we make new versions, I want to just
// import all the data from the last version so I don't have to type in authorized amounts in settings." SP.takePlan takes
// a saved plan whole, pulls and all, which is right for an empty page and wrong for one that already holds newer pulls:
// they would be replaced by the old ones. This takes only what a person typed or loaded by hand and leaves this page's
// pulls, BAE report, history and last import report exactly as they are:
//   - the settings: Authorized amounts, goal curves, Special CCaRs, budget overrides, First FY, the years left out. Data
//     through stays this page's when it holds a pull (it is the month THIS page's data runs to);
//   - the publishing settings: descriptions, each appropriation's FM Lead, the program title, the emblem;
//   - the unfunded lists, by fiscal year (a year this page also holds is replaced by the file's);
//   - §84 the start of the year, the record and its pull, for each appropriation this page has none for (review, 9 Dec 2026:
//     it was left behind, and with it the year's baseline, which no later import can bring back). One set on this page is
//     kept, and said: clearing it first takes the file's.
// Asked first when it would replace anything typed here. -> { ok, message }
SP.takeSettings = function takeSettings(text, name) {
  if (SP.isViewOnly()) return { ok: false, message: ST_VIEW_ONLY };
  const fname = String(name || 'that file');
  const f = st_readFile(text);
  if (f.why) return { ok: false, message: 'Nothing was taken: “' + fname + '” ' + f.why + '.' };
  if (!f.state) return { ok: false, message: 'Nothing was taken: “' + fname + '” is an APEX file with no plan saved in it.' };
  const why = st_check(f.state);
  if (why) return { ok: false, message: 'Nothing was taken from “' + fname + '”: ' + why + '.' };
  const inc = f.state, st = SP.state;
  const hasSet = st_isObj(inc.settings), hasPub = st_isObj(inc.publish) && Object.keys(inc.publish).length > 0, hasUfr = st_isObj(inc.ufr) && Object.keys(inc.ufr).length > 0;
  const ysIn = SP.APS.filter(a => st_isObj(inc.yearStart) && st_own(inc.yearStart, a.id) && st_isObj(inc.pulls.yearStart) && st_own(inc.pulls.yearStart, a.id));
  const ysTake = ysIn.filter(a => !SP.yearStartOf(a.id));
  const ysKeep = ysIn.filter(a => SP.yearStartOf(a.id) && JSON.stringify(st.pulls.yearStart[a.id]) !== JSON.stringify(inc.pulls.yearStart[a.id]));
  const ysSay = ysKeep.length ? ' This page keeps its own start of the year for ' + st_list(ysKeep.map(a => a.label)) + ' (“' + fname + '” has another): clear it first to take the file’s.' : '';
  if (!hasSet && !hasPub && !hasUfr && !ysIn.length && !(st_isObj(inc.pulse) && !st_checkPulse(inc.pulse))) return { ok: false, message: 'Nothing was taken: “' + fname + '” holds no settings, descriptions, unfunded list, start of the year or Sustainment Pulse.' };
  const hasPull = ST_PULL_KEYS.some(k => st_isObj(st.pulls.current[k]));
  const next = hasSet ? st_clone(inc.settings) : null;
  if (next && hasPull && st_isObj(st.settings) && typeof st.settings.asOf === 'string') next.asOf = st.settings.asOf;
  const n = o => (st_isObj(o) ? Object.keys(o).length : 0);
  const brings = [];
  if (hasSet) brings.push('the settings (' + n(inc.settings.authorized) + ' Authorized amount' + (n(inc.settings.authorized) === 1 ? '' : 's') + ', goal curves, Special CCaRs, '
    + n(inc.settings.budgets) + ' budget override' + (n(inc.settings.budgets) === 1 ? '' : 's') + ', First FY)');
  if (hasPub) brings.push('the publishing settings (' + n(inc.publish.desc) + ' description' + (n(inc.publish.desc) === 1 ? '' : 's') + ', ' + n(inc.publish.fm) + ' FM Lead' + (n(inc.publish.fm) === 1 ? '' : 's')
    + (inc.publish.emblem ? ', an emblem' : '') + ')');
  if (hasUfr) brings.push('the unfunded list' + (n(inc.ufr) === 1 ? '' : 's') + ' for ' + st_list(Object.keys(inc.ufr).sort().map(k => SP.fyText(k))));
  if (st_isObj(inc.ufrEdits) && !st_checkUfrEdits(inc.ufrEdits)) { const I = inc.ufrEdits, na = (I.add || []).length, ne = n(I.edit), nd = n(I.del);   // §69
    if (na || ne || nd) brings.push('your own unfunded lines (' + na + ' added, ' + ne + ' edited, ' + nd + ' deleted)'); }
  if (st_isObj(inc.sfwg) && !st_checkSfwg(inc.sfwg)) { const nt = n(inc.sfwg.done), nn = n(inc.sfwg.note), nr = n(inc.sfwg.rank);   // §70, §89
    if (nt || nn || nr) brings.push('the SFWG’s marks (' + nt + ' Discussed tick' + (nt === 1 ? '' : 's') + ', ' + nn + ' note' + (nn === 1 ? '' : 's')
      + (nr ? ', the funded ranking of ' + nr + ' appropriation' + (nr === 1 ? '' : 's') + ' and year' + (nr === 1 ? '' : 's') : '') + ')'); }
  // §110 Sustainment Pulse: a month's message, a meeting or a point of contact this page does not hold comes across; one it holds is kept
  const plIn = st_isObj(inc.pulse) && !st_checkPulse(inc.pulse) ? inc.pulse : null, plHave = SP.pulseOf();
  const plMsg = plIn && st_isObj(plIn.msg) ? Object.keys(plIn.msg).filter(ym => !st_own(plHave.msg, ym)) : [];
  const plMeet = plIn && Array.isArray(plIn.meet) ? plIn.meet.filter(m => !plHave.meet.some(x => st_pulseSame(x, m))) : [];
  // §113 the points of contact, both sides in §113's shape: a row, a line for all PMOs or a role this page does not name comes
  // across whole; in a row both name, a cell this page leaves empty is filled; a column is matched by its name, and one this
  // page lacks is added while there is room for it (six columns), its cells otherwise left behind and counted
  const plM = plIn && st_isObj(plIn.poc) ? st_pocMerge(plHave.poc, st_pocV2(plIn.poc, [])) : { C: plHave.poc, n: 0, left: 0 };
  const plPoc = plM.n;
  // §117 said even when nothing else came across: contacts all in columns this page had no room for once went unsaid
  if (plMsg.length || plMeet.length || plPoc || plM.left) brings.push('Sustainment Pulse (' + plMsg.length + ' message' + (plMsg.length === 1 ? '' : 's') + ', ' + plMeet.length + ' date' + (plMeet.length === 1 ? '' : 's')
    + ', ' + plPoc + ' part' + (plPoc === 1 ? '' : 's') + ' of the points of contact' + (plM.left ? '; ' + plM.left + ' contact' + (plM.left === 1 ? '' : 's') + ' in columns past six left behind' : '') + ')');
  if (ysTake.length) brings.push('the start of the year for ' + st_list(ysTake.map(a => { const t = inc.pulls.yearStart[a.id].importedAt; return a.label + ' (the pull of ' + (typeof t === 'string' && t ? st_when(t) : 'an earlier date') + ')'; })));
  const mineSet = st_isObj(st.settings) && (!next || st_setJson(st.settings) !== st_setJson(next));
  const minePub = st_isObj(st.publish) && hasPub && JSON.stringify(st.publish) !== JSON.stringify(inc.publish);
  const mineUfr = st_isObj(st.ufr) && hasUfr && Object.keys(inc.ufr).some(k => st_own(st.ufr, k) && JSON.stringify(st.ufr[k]) !== JSON.stringify(inc.ufr[k]));
  if ((hasSet && mineSet) || minePub || mineUfr) {
    const q = 'Take from “' + fname + '”: ' + brings.join('; ') + '?\n\nThey replace this page’s own' + (hasSet && mineSet ? ' settings' : '')
      + (minePub ? (hasSet && mineSet ? ',' : '') + ' publishing settings' : '') + (mineUfr ? ((hasSet && mineSet) || minePub ? ' and' : '') + ' unfunded list for the same fiscal year' : '')
      + '. This page’s pulls and BAE report are not changed' + (hasPull ? ', and Data through stays ' + (st.settings && st.settings.asOf) : '') + '.';
    let yes = false;
    try { yes = typeof window.confirm === 'function' && !!window.confirm(q); } catch (e) { yes = false; }
    if (!yes) return { ok: false, message: 'Nothing was taken: you chose to keep this page’s settings, and “' + fname + '” was not read into it.' };
  }
  const before = JSON.stringify([st.settings, st.publish, st.ufr, st.ufrRank, st.ufrMand, st.ufrMandSet, st.ufrPairs, st.ufrEdits, st.sfwg, st.pulse]);
  if (next) st.settings = next;
  if (hasPub) st.publish = st_clone(inc.publish);
  // §35 lists out of a view-only copy come without its Edited marks (st_unmarkCopy)
  if (hasUfr) { const u = st_isObj(st.ufr) ? st.ufr : {}, got = st_clone(inc.ufr); if (inc.viewOnly === true) st_unmarkCopy(got); for (const k of Object.keys(got)) u[k] = got[k]; st.ufr = u; }
  // §43 and the ranking of those lists, group by group
  if (st_isObj(inc.ufrRank) && !st_checkUfrRank(inc.ufrRank)) { const u = st_isObj(st.ufrRank) ? st.ufrRank : {}; for (const k of Object.keys(inc.ufrRank)) u[k] = st_clone(inc.ufrRank[k]); if (Object.keys(u).length) st.ufrRank = u; }
  if (inc.ufrMand === true) st.ufrMand = true;   // §45 the Mandatory switch comes across when it was on
  if (st_isObj(inc.ufrMandSet) && !st_checkUfrMandSet(inc.ufrMandSet)) { const u = st_isObj(st.ufrMandSet) ? st.ufrMandSet : {}; for (const k of Object.keys(inc.ufrMandSet)) u[k] = st_clone(inc.ufrMandSet[k]); if (Object.keys(u).length) st.ufrMandSet = u; }   // §49
  if (st_isObj(inc.ufrPairs) && !st_checkUfrPairs(inc.ufrPairs)) { const u = st_isObj(st.ufrPairs) ? st.ufrPairs : {}; for (const k of Object.keys(inc.ufrPairs)) u[k] = inc.ufrPairs[k]; if (Object.keys(u).length) st.ufrPairs = u; }   // §67
  // §69 and the keeper's own lines: added lines by their id, edits and deletions by their line, the log joined in time order
  if (st_isObj(inc.ufrEdits) && !st_checkUfrEdits(inc.ufrEdits)) {
    const E = st_isObj(st.ufrEdits) ? st_clone(st.ufrEdits) : { add: [], edit: {}, del: {}, log: [] }, I = inc.ufrEdits;
    E.add = Array.isArray(E.add) ? E.add : []; E.edit = st_isObj(E.edit) ? E.edit : {}; E.del = st_isObj(E.del) ? E.del : {}; E.log = Array.isArray(E.log) ? E.log : [];
    for (const a of I.add || []) if (!E.add.some(x => x.id === a.id)) E.add.push(st_clone(a));
    for (const k of Object.keys(I.edit || {})) if (!st_own(E.edit, k)) E.edit[k] = st_clone(I.edit[k]);
    for (const k of Object.keys(I.del || {})) if (!st_own(E.del, k)) E.del[k] = st_clone(I.del[k]);
    const seen = new Set(E.log.map(x => JSON.stringify(x)));
    for (const x of I.log || []) if (!seen.has(JSON.stringify(x))) E.log.push(st_clone(x));
    E.log.sort((a, b) => String(a.at).localeCompare(String(b.at)));
    if (E.add.length || Object.keys(E.edit).length || Object.keys(E.del).length || E.log.length) st.ufrEdits = E;
  }
  // §70 and the SFWG's marks: a tick or note this page does not hold comes across; one it holds is kept
  if (st_isObj(inc.sfwg) && !st_checkSfwg(inc.sfwg)) {
    const F = st_sfwgF();
    for (const k of Object.keys(inc.sfwg.done || {})) if (!st_own(F.done, k)) F.done[k] = inc.sfwg.done[k];
    for (const k of Object.keys(inc.sfwg.note || {})) if (!st_own(F.note, k)) F.note[k] = st_clone(inc.sfwg.note[k]);
    const RK = st_isObj(F.rank) ? F.rank : {};
    for (const g of Object.keys(inc.sfwg.rank || {})) if (!st_own(RK, g)) RK[g] = inc.sfwg.rank[g].slice();   // §89 a group this page ranks keeps this page's order
    if (Object.keys(RK).length) F.rank = RK; else delete F.rank;
    if (!st_sfwgEmpty(F)) st.sfwg = F;
  }
  // §84 new tables, never this page's changed in place: a view that keeps its comparison while the table is the same must see it change
  if (ysTake.length) {
    const P = Object.assign({}, st_isObj(st.pulls.yearStart) ? st.pulls.yearStart : {}), R = Object.assign({}, st_isObj(st.yearStart) ? st.yearStart : {});
    for (const a of ysTake) { P[a.id] = st_clone(inc.pulls.yearStart[a.id]); R[a.id] = st_clone(inc.yearStart[a.id]); }
    st.pulls = Object.assign({}, st.pulls, { yearStart: P });
    st.yearStart = R;
  }
  if (plMsg.length || plMeet.length || plPoc) {
    const P = st_pulseF();
    for (const ym of plMsg) P.msg[ym] = st_clone(plIn.msg[ym]);
    for (const m of plMeet) { let n = P.meet.length + 1, id = m.id; while (P.meet.some(x => x.id === id)) id = 'm' + (n++); P.meet.push(Object.assign(st_clone(m), { id })); }
    P.meet.sort(st_pulseOrd);
    if (plPoc) P.poc = plM.C;
    st_pulsePut(P);
  }
  if (!ysTake.length && JSON.stringify([st.settings, st.publish, st.ufr, st.ufrRank, st.ufrMand, st.ufrMandSet, st.ufrPairs, st.ufrEdits, st.sfwg, st.pulse]) === before)
    return { ok: true, message: 'Nothing changed: this page already holds what “' + fname + '” has' + (brings.length ? ' (' + brings.join('; ') + ')' : '') + '.' + ysSay };
  st_changed(false);
  // §35 a view-only copy says so, and what it lacks, as when a whole plan is taken out of one (review A6)
  return { ok: true, message: 'Took from “' + fname + '”: ' + brings.join('; ') + '.' + (inc.viewOnly === true ? ' “' + fname + '” is a view-only copy: ' + ST_COPY_LACKS + '.' : '')
    + ' This page’s pulls and BAE report are as they were.' + ysSay + ' Save to keep it in this page’s file.' };
};

// ---------------------------------------------------------------------------------------------------------------
// SETTINGS (saved in the file, so a change is unsaved work)
// ---------------------------------------------------------------------------------------------------------------
SP.setSettings = function setSettings(patch) {
  if (!st_isObj(patch) || SP.isViewOnly()) return;
  const st = SP.state;
  const base = st_isObj(st.settings) ? st.settings
    : (typeof SP.defaultSettings === 'function' ? SP.defaultSettings(new Date().toISOString()) : {});
  const next = Object.assign({}, base, st_clone(patch));
  if (JSON.stringify(next) === JSON.stringify(st.settings)) return;   // nothing changed: nothing to save
  st.settings = next;
  st_changed(true);
};
// §33.6 the unfunded list of one fiscal year (SP.readUfr's result), kept whole; loading that year again replaces it
SP.setUfr = function setUfr(parsed, nowIso) {
  if (!parsed || parsed.ok !== true || !Number.isInteger(parsed.fy) || SP.isViewOnly()) return false;
  const st = SP.state;
  const all = st_isObj(st.ufr) ? st.ufr : {};
  all[String(parsed.fy)] = st_clone({ fy: parsed.fy, name: String(parsed.name || ''), importedAt: nowIso || new Date().toISOString(), unit: parsed.unit,
    tabs: parsed.tabs || [], lines: parsed.lines || [], notes: parsed.notes || [], ignored: parsed.ignored || [] });
  st.ufr = all;
  st_changed(false);
  return true;
};
// §43 the keeper's ranking of one group ('ap|fy'): a list of {k, c, t} in rank order, or null to go back to the tracker's
// ranks. A tracker imported again does not touch it: the ranking overrides what is imported.
SP.setUfrRank = function setUfrRank(gk, list) {
  if (SP.isViewOnly() || typeof gk !== 'string' || gk === '') return false;
  const st = SP.state, all = st_isObj(st.ufrRank) ? st.ufrRank : {};
  const before = JSON.stringify(all[gk] === undefined ? null : all[gk]);
  const next = Array.isArray(list) ? list.filter(e => st_isObj(e) && typeof e.k === 'string').map(e => Object.assign({ k: e.k, c: String(e.c || ''), t: String(e.t || '') }, e.m === 1 ? { m: 1 } : {})) : null;
  if (JSON.stringify(next) === before) return false;
  if (next) all[gk] = next; else delete all[gk];
  if (Object.keys(all).length) st.ufrRank = all; else delete st.ufrRank;
  st_changed(false);
  return true;
};
// §45 the switch: Mandatory funding has not been received, so the Unfunded page lists the pull's Mandatory plan events as
// unfunded. Kept in the plan, so a view-only copy made with it on shows them, and nobody there can change it.
SP.setUfrMandatory = function setUfrMandatory(on) {
  const st = SP.state, want = on === true;
  if (SP.isViewOnly() || (st.ufrMand === true) === want) return false;
  if (want) st.ufrMand = true; else delete st.ufrMand;
  st_changed(false);
  return true;
};
// §49 the keeper's Exec ready? ('Yes', 'No' or '') or SFCB action (text) on one Mandatory line, by SP.ufrMandKey. Both
// empty takes the line out. Refused in a view-only copy.
SP.setUfrMandStatus = function setUfrMandStatus(key, field, value) {
  if (SP.isViewOnly() || typeof key !== 'string' || key === '' || (field !== 'exec' && field !== 'sfcb')) return false;
  let v = String(value === undefined || value === null ? '' : value).replace(/\s+/g, ' ').trim();
  if (field === 'exec' && v !== '' && v !== 'Yes' && v !== 'No') return false;
  v = v.slice(0, field === 'exec' ? 40 : 200);
  const st = SP.state, all = st_isObj(st.ufrMandSet) ? st.ufrMandSet : {};
  const cur = st_isObj(all[key]) ? all[key] : { exec: '', sfcb: '' };
  if (cur[field] === v) return false;
  const next = Object.assign({ exec: '', sfcb: '' }, cur, { [field]: v });
  if (next.exec === '' && next.sfcb === '') delete all[key]; else all[key] = { exec: next.exec, sfcb: next.sfcb };
  if (Object.keys(all).length) st.ufrMandSet = all; else delete st.ufrMandSet;
  st_changed(false);
  return true;
};
// §67 the keeper's answer on one pair (SP.ufrPairKey): 'y' combine, 'n' keep apart, '' or null back to APEX's own reading.
// Refused in a view-only copy.
SP.setUfrPair = function setUfrPair(key, v) {
  if (SP.isViewOnly() || typeof key !== 'string' || key === '' || !(v === 'y' || v === 'n' || v === '' || v === null || v === undefined)) return false;
  const st = SP.state, all = st_isObj(st.ufrPairs) ? st.ufrPairs : {}, cur = st_own(all, key) ? all[key] : '';
  const want = v || '';
  if (cur === want) return false;
  if (want) all[key] = want; else delete all[key];
  if (Object.keys(all).length) st.ufrPairs = all; else delete st.ufrPairs;
  st_changed(false);
  return true;
};
// §69 the keeper's own lines on the unfunded list (SP.ufrEdited reads them): lines added, tracker lines edited, lines
// deleted, and the log of every change. Refused in a view-only copy. Amounts are whole cents by service (seven, the last money
// no service column carries); a line added must name an appropriation APEX knows, a fiscal year and a title.
const ST_UFR_LOG_MAX = 1000;
function st_ufrE() { const st = SP.state; const E = st_isObj(st.ufrEdits) ? st.ufrEdits : { add: [], edit: {}, del: {}, log: [] };
  if (!Array.isArray(E.add)) E.add = []; if (!st_isObj(E.edit)) E.edit = {}; if (!st_isObj(E.del)) E.del = {}; if (!Array.isArray(E.log)) E.log = []; return E; }
function st_ufrPut(E) {
  const st = SP.state;
  if (!E.add.length && !Object.keys(E.edit).length && !Object.keys(E.del).length && !E.log.length) delete st.ufrEdits; else st.ufrEdits = E;
  st_changed(false);
}
function st_ufrLog(E, at, act, ap, fy, title, said) {
  E.log.push({ at, act, where: SP.apLabel(ap) + ' ' + SP.fyText(fy), title: String(title || ''), said: String(said || '') });
  if (E.log.length > ST_UFR_LOG_MAX) E.log.splice(0, E.log.length - ST_UFR_LOG_MAX);
}
// the fields of a line as typed -> {line} or {why}
function st_ufrFields(f, needWhere) {
  if (!st_isObj(f)) return { why: 'nothing was given' };
  const t = v => String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim();
  const line = { title: t(f.title), ccar: t(f.ccar), pmo: t(f.pmo) };
  if (!line.title) return { why: 'a line needs a requirement title' };
  if (line.title.length > 300) return { why: 'the title is longer than 300 characters' };
  if (line.ccar.length > 80) return { why: 'the CCaR record is longer than 80 characters' };
  if (line.pmo.length > 120) return { why: 'the PMO is longer than 120 characters' };
  if (!(Array.isArray(f.cents) && f.cents.length === SP.SERVICES.length + 1 && f.cents.every(c => Number.isSafeInteger(c) && c >= 0))) return { why: 'the amounts are not whole dollars of zero or more by service' };
  line.cents = f.cents.slice();
  if (needWhere) {
    if (!SP.APS.some(a => a.id === f.ap)) return { why: 'pick an appropriation' };
    const fy = Number(f.fy);
    if (!Number.isInteger(fy) || fy < 2000 || fy > 2100) return { why: 'pick a fiscal year' };
    if (!line.cents.some(c => c > 0)) return { why: 'a line added needs an amount on at least one service' };
    line.ap = f.ap; line.fy = fy;
  }
  for (const k of ['exec', 'sfcb']) if (f[k] !== undefined) line[k] = t(f[k]).slice(0, k === 'exec' ? 40 : 200);
  return { line };
}
const ST_K = c => '$' + (Math.round(c / 100000)).toLocaleString('en-US') + 'K';
function st_ufrSaid(was, now) {
  const out = [];
  if (was.title !== now.title) out.push('title “' + was.title + '” → “' + now.title + '”');
  if (was.ccar !== now.ccar) out.push('CCaR record ' + (was.ccar || 'none') + ' → ' + (now.ccar || 'none'));
  if (was.pmo !== now.pmo) out.push('PMO ' + (was.pmo || 'none') + ' → ' + (now.pmo || 'none'));
  const svc = ['USAF', 'ANG', 'AFRC', 'STOVL', 'USMC CV', 'USN CV', 'No service'];   // the Unfunded page's own names (PB_UFR_SVC)
  now.cents.forEach((c, i) => { const w = (was.cents || [])[i] || 0; if (w !== c) out.push(svc[i] + ' ' + ST_K(w) + ' → ' + ST_K(c)); });
  if (was.exec !== undefined && now.exec !== undefined && was.exec !== now.exec) out.push('Exec ready? ' + (was.exec || '—') + ' → ' + (now.exec || '—'));
  if (was.sfcb !== undefined && now.sfcb !== undefined && was.sfcb !== now.sfcb) out.push('SFCB Action ' + (was.sfcb || '—') + ' → ' + (now.sfcb || '—'));
  return out.join('; ');
}
// a line added: -> {ok, id, key} or {ok: false, why}
SP.ufrAddLine = function ufrAddLine(fields, nowIso) {
  if (SP.isViewOnly()) return { ok: false, why: 'a view-only copy cannot be changed' };
  const r = st_ufrFields(fields, true);
  if (!r.line) return { ok: false, why: r.why };
  const E = st_ufrE(), at = nowIso || new Date().toISOString();
  let id = at.replace(/\D/g, '').slice(0, 14) || 'x', n = 1;
  while (E.add.some(a => a.id === id + (n === 1 ? '' : '-' + n)) || st_own(E.del, r.line.ap + '|' + r.line.fy + '\u0002add\u0001' + id + (n === 1 ? '' : '-' + n))) n++;
  if (n > 1) id += '-' + n;
  E.add.push(Object.assign({ id }, r.line, { exec: r.line.exec || '', sfcb: r.line.sfcb || '', at }));
  const sv = ['USAF', 'ANG', 'AFRC', 'STOVL', 'USMC CV', 'USN CV', 'No service'];
  st_ufrLog(E, at, 'add', r.line.ap, r.line.fy, r.line.title, 'added: CCaR ' + (r.line.ccar || 'none') + ', PMO ' + (r.line.pmo || 'none') + ', '
    + r.line.cents.map((c, i) => c ? sv[i] + ' ' + ST_K(c) : '').filter(Boolean).join(', ') + ' (total ' + ST_K(r.line.cents.reduce((x, c) => x + c, 0)) + ')');
  st_ufrPut(E);
  return { ok: true, id, key: r.line.ap + '|' + r.line.fy + '\u0002add\u0001' + id };
};
// a line edited. key is SP.ufrEditKey's. An added line is changed where it is kept; a tracker line gets an edit kept by its
// key, with the tracker's line as it is (was) to say later when the tracker changes it. An edit that puts back every field
// the tracker has is no edit, and is taken off.
SP.ufrEditLine = function ufrEditLine(key, fields, was, nowIso) {
  if (SP.isViewOnly()) return { ok: false, why: 'a view-only copy cannot be changed' };
  if (typeof key !== 'string' || key.indexOf('\u0002') < 0) return { ok: false, why: 'that line is not known' };
  const r = st_ufrFields(fields, false);
  if (!r.line) return { ok: false, why: r.why };
  const E = st_ufrE(), at = nowIso || new Date().toISOString(), g = key.slice(0, key.indexOf('\u0002')).split('|'), rk = key.slice(key.indexOf('\u0002') + 1);
  if (rk.indexOf('add\u0001') === 0) {
    const a = E.add.find(x => x.id === rk.slice(4));
    if (!a) return { ok: false, why: 'that added line is no longer kept' };
    const before = { title: a.title, ccar: a.ccar, pmo: a.pmo, cents: a.cents, exec: a.exec, sfcb: a.sfcb }, now = Object.assign({}, before, r.line);
    const said = st_ufrSaid(before, now);
    if (!said) return { ok: true, same: true };
    Object.assign(a, r.line, { at });
    st_ufrLog(E, at, 'edit', g[0], g[1], a.title, said);
    st_ufrPut(E);
    return { ok: true };
  }
  if (!st_isObj(was) || typeof was.title !== 'string' || !Array.isArray(was.cents)) return { ok: false, why: 'the tracker’s line was not given' };
  // §74 a tracker line's Exec ready? and SFCB Action are the keeper's to set too (Brad, 3 Dec 2026: "I need to be able to adjust
  // UFR imported item columns for Exec Ready? and SFCB action"): kept in the edit only where they differ from the tracker's, so
  // the tracker's own value still shows through until the keeper picks another; a field not given keeps what it has
  const tx = v => String(v === undefined || v === null ? '' : v);
  const trk = { title: was.title, ccar: tx(was.ccar), pmo: tx(was.pmo), cents: was.cents.slice(), exec: tx(was.exec), sfcb: tx(was.sfcb) };
  const cur = st_own(E.edit, key) ? E.edit[key] : null;
  const before = cur ? { title: cur.title, ccar: cur.ccar, pmo: cur.pmo, cents: cur.cents, exec: typeof cur.exec === 'string' ? cur.exec : trk.exec, sfcb: typeof cur.sfcb === 'string' ? cur.sfcb : trk.sfcb } : trk;
  const now = { title: r.line.title, ccar: r.line.ccar, pmo: r.line.pmo, cents: r.line.cents,
    exec: r.line.exec !== undefined ? r.line.exec : before.exec, sfcb: r.line.sfcb !== undefined ? r.line.sfcb : before.sfcb };
  const said = st_ufrSaid(before, now);
  if (!said) return { ok: true, same: true };
  if (!st_ufrSaid(trk, now)) { delete E.edit[key]; st_ufrLog(E, at, 'back', g[0], g[1], now.title, said + ' (the tracker’s again)'); }
  else {
    const keep = { title: now.title, ccar: now.ccar, pmo: now.pmo, cents: now.cents };
    if (now.exec !== trk.exec) keep.exec = now.exec;
    if (now.sfcb !== trk.sfcb) keep.sfcb = now.sfcb;
    E.edit[key] = Object.assign(keep, { was: cur && cur.was ? cur.was : trk, at }); st_ufrLog(E, at, 'edit', g[0], g[1], now.title, said);
  }
  st_ufrPut(E);
  return { ok: true };
};
// back to the tracker's own line: the edit is taken off
SP.ufrRevertLine = function ufrRevertLine(key, nowIso) {
  if (SP.isViewOnly()) return false;
  const E = st_ufrE();
  if (!st_own(E.edit, key)) return false;
  const e = E.edit[key], g = key.slice(0, key.indexOf('\u0002')).split('|'), at = nowIso || new Date().toISOString();
  delete E.edit[key];
  st_ufrLog(E, at, 'back', g[0], g[1], e.was && e.was.title ? e.was.title : e.title, 'your edit taken off: the tracker’s line again' + (e.was ? ' (' + st_ufrSaid(e, e.was) + ')' : ''));
  st_ufrPut(E);
  return true;
};
// a line deleted: kept in the deleted lines with what it was, so it can be restored. An edit on it stays, and comes back with it.
SP.ufrDeleteLine = function ufrDeleteLine(key, line, nowIso) {
  if (SP.isViewOnly() || typeof key !== 'string' || key.indexOf('\u0002') < 0) return false;
  const E = st_ufrE();
  if (st_own(E.del, key)) return false;
  const g = key.slice(0, key.indexOf('\u0002')).split('|'), at = nowIso || new Date().toISOString(), l = st_isObj(line) ? line : {};
  const snap = { ap: g[0], fy: Number(g[1]), title: String(l.title || ''), ccar: String(l.ccar || ''), pmo: String(l.pmo || ''), cents: Array.isArray(l.cents) ? l.cents.slice() : [], total: Number.isSafeInteger(l.total) ? l.total : (Array.isArray(l.cents) ? l.cents.reduce((a, c) => a + (Number.isSafeInteger(c) ? c : 0), 0) : 0) };
  if (l.added) snap.added = true;
  E.del[key] = { line: snap, at };
  st_ufrLog(E, at, 'delete', g[0], g[1], snap.title, 'deleted (' + ST_K(snap.total) + ')');
  st_ufrPut(E);
  return true;
};
SP.ufrRestoreLine = function ufrRestoreLine(key, nowIso) {
  if (SP.isViewOnly()) return false;
  const E = st_ufrE();
  if (!st_own(E.del, key)) return false;
  const d = E.del[key], g = key.slice(0, key.indexOf('\u0002')).split('|'), at = nowIso || new Date().toISOString();
  delete E.del[key];
  st_ufrLog(E, at, 'restore', g[0], g[1], d.line && d.line.title, 'restored');
  st_ufrPut(E);
  return true;
};
// an edit or a deletion of a line the tracker no longer has, dropped
SP.ufrDropOrphan = function ufrDropOrphan(key, nowIso) {
  if (SP.isViewOnly()) return false;
  const E = st_ufrE(), g = String(key).slice(0, String(key).indexOf('\u0002')).split('|'), at = nowIso || new Date().toISOString();
  let t = '';
  if (st_own(E.edit, key)) { t = (E.edit[key].was || E.edit[key]).title; delete E.edit[key]; }
  else if (st_own(E.del, key)) { t = (E.del[key].line || {}).title; delete E.del[key]; }
  else return false;
  st_ufrLog(E, at, 'drop', g[0], g[1], t, 'your change to a line the tracker no longer has was dropped');
  st_ufrPut(E);
  return true;
};
SP.removeUfr = function removeUfr(fy) {
  const st = SP.state;
  if (SP.isViewOnly() || !st_isObj(st.ufr) || !st_own(st.ufr, String(fy))) return false;
  delete st.ufr[String(fy)];
  if (!Object.keys(st.ufr).length) delete st.ufr;
  st_changed(false);
  return true;
};
// §33.6 the publishing settings: {program, fm: {om, ff, sp, opn: the appropriation's FM Lead}, emblem, noEmblem, desc: {CCaR number (normKey): text}}. emblem: a
// picture loaded in place of the built-in one (null puts the built-in one back); noEmblem: true prints none. A description given as
// '' is taken away; the others are replaced as given. Nothing changed is nothing to save.
SP.setPublish = function setPublish(patch) {
  if (!st_isObj(patch) || SP.isViewOnly()) return false;
  const st = SP.state;
  const cur = st_isObj(st.publish) ? st.publish : {};
  const next = st_clone(cur);
  if (typeof patch.program === 'string') { if (patch.program.trim() === '') delete next.program; else next.program = patch.program.trim(); }
  if (st_isObj(patch.fm)) {
    const f = st_isObj(next.fm) ? next.fm : {};
    for (const k of Object.keys(patch.fm)) {
      if (!['om', 'ff', 'sp', 'opn'].includes(k)) continue;
      const v = typeof patch.fm[k] === 'string' ? patch.fm[k].replace(/\s+/g, ' ').trim() : '';
      if (v === '') delete f[k]; else f[k] = v;
    }
    if (Object.keys(f).length) next.fm = f; else delete next.fm;
  }
  if (patch.noEmblem === true) next.noEmblem = true; else if (patch.noEmblem === false) delete next.noEmblem;
  if (patch.emblem === null) delete next.emblem;
  else if (typeof patch.emblem === 'string' && ST_EMBLEM.test(patch.emblem)) next.emblem = patch.emblem;
  if (st_isObj(patch.desc)) {
    const d = st_isObj(next.desc) ? next.desc : {};
    for (const k of Object.keys(patch.desc)) {
      const v = typeof patch.desc[k] === 'string' ? patch.desc[k].replace(/\s+/g, ' ').trim() : '';
      if (v === '') delete d[k]; else d[k] = v;
    }
    if (Object.keys(d).length) next.desc = d; else delete next.desc;
  }
  if (JSON.stringify(next) === JSON.stringify(cur)) return false;
  if (Object.keys(next).length) st.publish = next; else delete st.publish;
  st_changed(false);
  return true;
};
// §70 THE SFWG'S MARKS on the funded requirements (Brad, 3 Dec 2026): a Discussed tick and a note, each by the requirement's
// key (SP.requirementsOf's key: appropriation|FY, then its PMO, title and CCaR record as compared), saved in the file and
// carried by Import from last version, never in a view-only copy. Refused in a view-only copy.
function st_sfwgF() { const st = SP.state; const F = st_isObj(st.sfwg) ? st.sfwg : {};
  if (!st_isObj(F.done)) F.done = {}; if (!st_isObj(F.note)) F.note = {}; return F; }
const st_sfwgEmpty = F => !Object.keys(F.done || {}).length && !Object.keys(F.note || {}).length && !Object.keys(F.rank || {}).length;
function st_sfwgPut(F) {
  const st = SP.state;
  if (st_isObj(F.rank) && !Object.keys(F.rank).length) delete F.rank;
  if (st_sfwgEmpty(F)) delete st.sfwg; else st.sfwg = F;
  st_changed(false);
}
const st_sfwgKeyOk = k => typeof k === 'string' && k.length > 0 && k.length <= 1000;
// -> the marks, a copy: {done: {key: at}, note: {key: {t, at}}}
SP.sfwgMarks = function sfwgMarks() { const F = SP.state && st_isObj(SP.state.sfwg) ? SP.state.sfwg : {};
  return { done: st_isObj(F.done) ? st_clone(F.done) : {}, note: st_isObj(F.note) ? st_clone(F.note) : {}, rank: st_isObj(F.rank) ? st_clone(F.rank) : {} }; };
// tick or untick: -> true when it changed something
SP.sfwgSetDiscussed = function sfwgSetDiscussed(key, on, nowIso) {
  if (SP.isViewOnly() || !st_sfwgKeyOk(key)) return false;
  const F = st_sfwgF();
  if (!!on === st_own(F.done, key)) return false;
  if (on) F.done[key] = nowIso || new Date().toISOString(); else delete F.done[key];
  st_sfwgPut(F);
  return true;
};
// a note as typed (spaces at its ends taken off; blank removes it): -> {ok, changed} or {ok: false, why}
SP.sfwgSetNote = function sfwgSetNote(key, text, nowIso) {
  if (SP.isViewOnly()) return { ok: false, why: 'a view-only copy cannot be changed' };
  if (!st_sfwgKeyOk(key)) return { ok: false, why: 'that requirement cannot be named' };
  const t = String(text === undefined || text === null ? '' : text).replace(/\r\n?/g, '\n').trim();
  if (t.length > ST_SFWG_NOTE_MAX) return { ok: false, why: 'a note is at most ' + ST_SFWG_NOTE_MAX + ' characters (this one is ' + t.length + ')' };
  const F = st_sfwgF(), had = st_own(F.note, key) ? F.note[key].t : '';
  if (had === t) return { ok: true, changed: false };
  if (t) F.note[key] = { t, at: nowIso || new Date().toISOString() }; else delete F.note[key];
  st_sfwgPut(F);
  return { ok: true, changed: true };
};
// every Discussed tick on the requirements whose key starts with 'ap|fy|' taken off (the notes stay): -> how many
SP.sfwgClearDiscussed = function sfwgClearDiscussed(ap, fy) {
  if (SP.isViewOnly()) return 0;
  const F = st_sfwgF(), pre = String(ap) + '|' + String(fy) + '|';
  const ks = Object.keys(F.done).filter(k => k.startsWith(pre));
  if (!ks.length) return 0;
  for (const k of ks) delete F.done[k];
  st_sfwgPut(F);
  return ks.length;
};
// §89 THE SFWG'S RANKING OF THE FUNDED REQUIREMENTS (Brad, 10 Dec 2026: "For SFWG, can we also add in the ability to rack and
// stack funded priorities to what we already have"; "One overall ranking"; not outside SFWG mode; "Keep it separate. I only want
// to be able to rank the funded items."). One list a group (appropriation|FY): the requirements' keys (SP.requirementsOf's, as
// the ticks are kept), in the group's order. Saved in the file with the ticks and notes, never in a view-only copy, and it moves
// no money: nothing outside SFWG mode reads it.
// the funded requirements of one group in the group's order: the ranked ones first, as ranked, then every one never ranked
// (new in a later pull, or the group never moved) largest first, then by title. A ranked key the list no longer holds is
// skipped here and named by SP.sfwgRankGone.
SP.sfwgRanked = function sfwgRanked(reqs, list) {
  const at = new Map((Array.isArray(list) ? list : []).map((k, i) => [k, i]));
  const big = (a, b) => b.planned - a.planned || String(a.title || '').localeCompare(String(b.title || ''), 'en', { sensitivity: 'base' }) || String(a.key).localeCompare(String(b.key));
  return reqs.filter(r => at.has(r.key)).sort((a, b) => at.get(a.key) - at.get(b.key)).concat(reqs.filter(r => !at.has(r.key)).sort(big));
};
// the keys of a group's ranking that are no longer among its funded requirements
SP.sfwgRankGone = function sfwgRankGone(reqs, list) { const has = new Set(reqs.map(r => r.key)); return (Array.isArray(list) ? list : []).filter(k => !has.has(k)); };
// one requirement moved to place n (1 to N, past the end is the last) of its group's order as shown: -> the group's new list,
// every requirement in it (the first move makes the whole group the keeper's, as §43 does), the ranked keys no longer listed
// kept at the end so Take them out decides; null when nothing would change
SP.sfwgMove = function sfwgMove(reqs, list, key, n) {
  const cur = SP.sfwgRanked(reqs, list).map(r => r.key), from = cur.indexOf(key);
  if (from < 0 || !isFinite(n)) return null;
  const to = Math.min(Math.max(1, Math.round(n)), cur.length) - 1;
  const gone = SP.sfwgRankGone(reqs, list), had = Array.isArray(list) && list.length;
  if (to === from && had) return null;
  cur.splice(from, 1); cur.splice(to, 0, key);
  return cur.concat(gone);
};
// a group's ranking set (a list of keys) or taken off (null): -> true when it changed something. Refused in a view-only copy.
SP.sfwgSetRank = function sfwgSetRank(gk, keys) {
  if (SP.isViewOnly() || !/^[a-z]+\|\d{4}$/.test(String(gk))) return false;
  if (keys !== null && !(Array.isArray(keys) && keys.every(k => st_sfwgKeyOk(k) && k.startsWith(gk + '|')) && new Set(keys).size === keys.length)) return false;
  const F = st_sfwgF();
  if (!st_isObj(F.rank)) F.rank = {};
  const had = st_own(F.rank, gk) ? JSON.stringify(F.rank[gk]) : null;
  if (keys === null || !keys.length) { if (had === null) return false; delete F.rank[gk]; }
  else { if (had === JSON.stringify(keys)) return false; F.rank[gk] = keys.slice(); }
  st_sfwgPut(F);
  return true;
};
// §110 SUSTAINMENT PULSE: what the page reads and the keeper's setters. Each is refused in a view-only copy, takes text as
// typed (spaces at its ends taken off), and answers {ok, changed} or {ok: false, why}; nothing is changed when it refuses.
// §117 how many contacts a cell holds: none for N/A, else its primary and its alternate. One rule, read by the question before
// a row or a column is taken off and by the import's count of what it left behind (it was written three times)
function st_pocCellN(v) { return !v || v.na ? 0 : (v.p ? 1 : 0) + (v.a ? 1 : 0); }
SP.pulseCellN = st_pocCellN;
function st_pulseF() { const st = SP.state; const P = st_isObj(st.pulse) ? st_clone(st.pulse) : {};
  if (!st_isObj(P.msg)) P.msg = {}; if (!Array.isArray(P.meet)) P.meet = []; if (!st_isObj(P.poc)) P.poc = {};
  if (P.poc.v !== 2) { if (!st_isObj(P.poc.bo)) P.poc.bo = {}; if (!st_isObj(P.poc.pmo)) P.poc.pmo = {}; } return P; }
function st_pulsePut(P) {
  const st = SP.state;
  if (P.poc.v !== 2) {   // §110's shape, tidied as it was; §113's is the keeper's own and kept whole
    if (!Object.keys(P.poc.bo).length) delete P.poc.bo;
    if (!Object.keys(P.poc.pmo).length) delete P.poc.pmo;
    if (!Object.keys(P.poc).length) delete P.poc;
  }
  if (!Object.keys(P.msg).length) delete P.msg;
  if (!P.meet.length) delete P.meet;
  if (!Object.keys(P).length) delete st.pulse; else st.pulse = P;
  st_changed(false);
}
const st_pulseIn = v => String(v === undefined || v === null ? '' : v).replace(/\r\n?/g, '\n').trim();
const st_pulseLine = v => st_pulseIn(v).replace(/\s+/g, ' ');
const ST_PULSE_RO = { ok: false, why: 'a view-only copy cannot be changed' };
// -> a copy: {msg, meet, poc} (each there, maybe empty)
SP.pulseOf = function pulseOf() { const P = SP.state && st_isObj(SP.state.pulse) ? SP.state.pulse : {};
  return { msg: st_isObj(P.msg) ? st_clone(P.msg) : {}, meet: Array.isArray(P.meet) ? st_clone(P.meet) : [], poc: st_pocV2(P.poc, st_pocSeed()) }; };   // §113
// a month's message: a headline and text; both blank takes the month's message off. from: the month it was written under, when
// the keeper moves it to another month (the other month's own message is not written over)
SP.pulseSetMsg = function pulseSetMsg(ym, head, text, nowIso, from) {
  if (SP.isViewOnly()) return ST_PULSE_RO;
  if (!st_pulseYm(ym)) return { ok: false, why: 'pick the month the message is for' };
  const h = st_pulseLine(head), t = st_pulseIn(text);
  if (h.length > ST_PULSE.h) return { ok: false, why: 'a headline is at most ' + ST_PULSE.h + ' characters (this one is ' + h.length + ')' };
  if (t.length > ST_PULSE.t) return { ok: false, why: 'a message is at most ' + ST_PULSE.t + ' characters (this one is ' + t.length + ')' };
  if (!h && t) return { ok: false, why: 'a message needs a headline' };
  const P = st_pulseF(), moved = st_pulseYm(from) && from !== ym;
  if (moved && h && st_own(P.msg, ym)) return { ok: false, why: SP.monthWords(ym) + ' already has a message: open it to change it' };
  const had = st_own(P.msg, ym) ? JSON.stringify([P.msg[ym].h, P.msg[ym].t]) : null;
  if (!moved && (h ? had === JSON.stringify([h, t]) : had === null)) return { ok: true, changed: false };
  if (moved) delete P.msg[from];
  // §117 a move with both boxes empty takes off the month it came from, and only that: it once took the month it was moved to
  // as well, so the other month's message went with it and the save said it worked
  if (h) P.msg[ym] = { h, t, at: nowIso || new Date().toISOString() }; else if (!moved) delete P.msg[ym];
  st_pulsePut(P);
  return { ok: true, changed: true };
};
// a date added (id null) or changed (its id): {d, k, n, w}; n, its name, on an Other date alone (§111), and taken off any
// other. The same kind on the same day twice is refused; two Other dates on one day, only under one name (case aside).
// one date is another when its day and kind are the same, and, for an Other date, its name (case aside)
const st_pulseSame = (x, m) => x.d === m.d && x.k === m.k && (m.k !== 'other' || String(x.n).toLowerCase() === String(m.n).toLowerCase());
const st_pulseOrd = (a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : a.k < b.k ? -1 : a.k > b.k ? 1 : (a.n || '') < (b.n || '') ? -1 : (a.n || '') > (b.n || '') ? 1 : 0);
SP.pulseSetMeet = function pulseSetMeet(id, m, nowIso) {
  if (SP.isViewOnly()) return ST_PULSE_RO;
  const d = st_pulseLine(m && m.d), k = String(m && m.k || ''), w = st_pulseLine(m && m.w), n = k === 'other' ? st_pulseLine(m && m.n) : undefined;
  if (!st_pulseDay(d)) return { ok: false, why: 'pick the day' };
  if (!ST_PULSE_KINDS.includes(k)) return { ok: false, why: 'say whether it is an SFWG, an SFCB or another date' };
  if (k === 'other' && !n) return { ok: false, why: 'give the date a name (for example, Spend plans due)' };
  if (k === 'other' && n.length > ST_PULSE.dn) return { ok: false, why: 'a name is at most ' + ST_PULSE.dn + ' characters (this one is ' + n.length + ')' };
  if (w.length > ST_PULSE.w) return { ok: false, why: 'what it covers is at most ' + ST_PULSE.w + ' characters (this is ' + w.length + ')' };
  const P = st_pulseF(), at = id === null || id === undefined ? -1 : P.meet.findIndex(x => x.id === id);
  if (id !== null && id !== undefined && at < 0) return { ok: false, why: 'that date is no longer listed' };
  if (P.meet.some((x, i) => i !== at && st_pulseSame(x, { d, k, n }))) return { ok: false, why: (k === 'other' ? '“' + n + '”' : 'an ' + k.toUpperCase()) + ' on ' + SP.dayWords(d) + ' is already listed' };
  if (at >= 0 && P.meet[at].d === d && P.meet[at].k === k && P.meet[at].n === n && P.meet[at].w === w) return { ok: true, changed: false, id };
  const now = nowIso || new Date().toISOString(), rec = nid0 => Object.assign({ id: nid0, d, k }, n === undefined ? {} : { n }, { w, at: now });
  let nid = id;
  if (at < 0) { let c = P.meet.length + 1; nid = 'm' + c; while (P.meet.some(x => x.id === nid)) nid = 'm' + (++c); P.meet.push(rec(nid)); }
  else P.meet[at] = rec(id);
  P.meet.sort(st_pulseOrd);
  st_pulsePut(P);
  return { ok: true, changed: true, id: nid };
};
SP.pulseDelMeet = function pulseDelMeet(id) {
  if (SP.isViewOnly()) return ST_PULSE_RO;
  const P = st_pulseF(), at = P.meet.findIndex(x => x.id === id);
  if (at < 0) return { ok: true, changed: false };
  P.meet.splice(at, 1);
  st_pulsePut(P);
  return { ok: true, changed: true };
};
function st_pulsePocWhy(c) {
  const n = st_pulseLine(c && c.n), r = st_pulseLine(c && c.r), e = st_pulseLine(c && c.e);
  if (n.length > ST_PULSE.n) return 'a name is at most ' + ST_PULSE.n + ' characters';
  if (r.length > ST_PULSE.r) return 'a role is at most ' + ST_PULSE.r + ' characters';
  if (!st_pulseMail(e)) return '“' + e + '” is not an email address (one word with an @ in it, up to ' + ST_PULSE.e + ' characters)';
  return '';
}
// §113 a contact as typed: {n, r, e}, spaces at the ends taken off; null when all three are blank (any one of the three makes a
// contact, as in §110).
function st_pocContact(c, what) {
  const why = st_pulsePocWhy(c);
  if (why) return { why: what + why };
  const n = st_pulseLine(c && c.n), r = st_pulseLine(c && c.r), e = st_pulseLine(c && c.e);
  if (!n && !r && !e) return { c: null };
  return { c: { n, r, e } };
}
// every change to the points of contact: read as the page shows them, changed by fn, written only when they differ (an old
// plan's are written in §113's shape the first time a contact is changed, and not before). fn answers {why} to refuse, changing nothing.
function st_pocEdit(fn) {
  if (SP.isViewOnly()) return ST_PULSE_RO;
  const P = st_pulseF(), C = st_pocV2(P.poc, st_pocSeed()), before = JSON.stringify(C);
  const r = fn(C) || {};
  if (r.why) return { ok: false, why: r.why };
  if (JSON.stringify(C) === before) return Object.assign({}, r, { ok: true, changed: false });
  P.poc = C;
  st_pulsePut(P);
  return Object.assign({}, r, { ok: true, changed: true });
}
const ST_POC_KIND = Object.freeze({ rows: { pre: 'r', max: ST_POC.rows, what: 'row' }, all: { pre: 'a', max: ST_POC.all, what: 'line for all PMOs' }, roles: { pre: 'o', max: ST_POC.roles, what: 'role' } });
const st_pocNewId = (L, pre) => { let n = L.length + 1, id = pre + n; while (L.some(x => x.id === id)) id = pre + (++n); return id; };
// a row added (id null) or changed: {l, c: {colId: {na, p, a}}}; a column the input leaves out keeps its cell
SP.pulseSetRow = function pulseSetRow(id, x) {
  return st_pocEdit(C => {
    const l = st_pulseLine(x && x.l), at = id === null || id === undefined ? -1 : C.rows.findIndex(r => r.id === id);
    if (id !== null && id !== undefined && at < 0) return { why: 'that row is no longer in the points of contact' };
    if (!l) return { why: 'give the row a name (for example, Air Vehicle (AV))' };
    if (l.length > ST_POC.rl) return { why: 'a row’s name is at most ' + ST_POC.rl + ' characters (this one is ' + l.length + ')' };
    if (C.rows.some((r, i) => i !== at && SP.normKey(r.l) === SP.normKey(l))) return { why: 'there is already a row named “' + l + '”' };
    if (at < 0 && C.rows.length >= ST_POC.rows) return { why: 'the points of contact hold at most ' + ST_POC.rows + ' rows' };
    const inC = x && st_isObj(x.c) ? x.c : {}, cells = at < 0 ? {} : Object.assign({}, C.rows[at].c || {});
    for (const k of Object.keys(inC)) if (!C.cols.some(c => c.id === k)) return { why: 'that column is no longer in the points of contact' };
    for (const col of C.cols) {
      if (!st_own(inC, col.id)) continue;
      const v = inC[col.id] || {};
      if (v.na === true) { cells[col.id] = { na: true }; continue; }
      const p = st_pocContact(v.p, col.l + ', primary: '), a = st_pocContact(v.a, col.l + ', alternate: ');
      if (p.why) return { why: p.why };
      if (a.why) return { why: a.why };
      if (a.c && !p.c) return { why: col.l + ': the alternate needs a primary contact first' };
      if (p.c) cells[col.id] = Object.assign({ p: p.c }, a.c ? { a: a.c } : {}); else delete cells[col.id];
    }
    if (at < 0) { const nid = st_pocNewId(C.rows, 'r'); C.rows.push({ id: nid, l, c: cells }); return { id: nid }; }
    C.rows[at] = { id, l, c: cells };
    return { id };
  });
};
// a line for every PMO added or changed: {l, p, a}
SP.pulseSetAll = function pulseSetAll(id, x) {
  return st_pocEdit(C => {
    const l = st_pulseLine(x && x.l), at = id === null || id === undefined ? -1 : C.all.findIndex(r => r.id === id);
    if (id !== null && id !== undefined && at < 0) return { why: 'that line is no longer listed' };
    if (!l) return { why: 'give the line a label (for example, Initial Spares)' };
    if (l.length > ST_POC.al) return { why: 'a label is at most ' + ST_POC.al + ' characters (this one is ' + l.length + ')' };
    if (C.all.some((r, i) => i !== at && SP.normKey(r.l) === SP.normKey(l))) return { why: 'there is already a line for “' + l + '”' };
    if (at < 0 && C.all.length >= ST_POC.all) return { why: 'at most ' + ST_POC.all + ' lines are listed for all PMOs' };
    const p = st_pocContact(x && x.p, 'primary: '), a = st_pocContact(x && x.a, 'alternate: ');
    if (p.why) return { why: p.why };
    if (a.why) return { why: a.why };
    if (!p.c) return { why: a.c ? 'the alternate needs a primary contact first' : 'give the line a primary contact' };
    const rec = Object.assign({ id: at < 0 ? st_pocNewId(C.all, 'a') : id, l, p: p.c }, a.c ? { a: a.c } : {});
    if (at < 0) C.all.push(rec); else C.all[at] = rec;
    return { id: rec.id };
  });
};
// a role added or changed: {r, n}; who holds it may be VACANT, a name like any other
SP.pulseSetRole = function pulseSetRole(id, x) {
  return st_pocEdit(C => {
    const r = st_pulseLine(x && x.r), n = st_pulseLine(x && x.n), at = id === null || id === undefined ? -1 : C.roles.findIndex(o => o.id === id);
    if (id !== null && id !== undefined && at < 0) return { why: 'that role is no longer listed' };
    if (!r) return { why: 'name the role (for example, Branch Chief)' };
    if (r.length > ST_PULSE.r) return { why: 'a role is at most ' + ST_PULSE.r + ' characters (this one is ' + r.length + ')' };
    if (!n) return { why: 'say who holds it (VACANT when no one does)' };
    if (n.length > ST_PULSE.n) return { why: 'a name is at most ' + ST_PULSE.n + ' characters (this one is ' + n.length + ')' };
    if (at < 0 && C.roles.length >= ST_POC.roles) return { why: 'at most ' + ST_POC.roles + ' roles are listed' };
    const rec = { id: at < 0 ? st_pocNewId(C.roles, 'o') : id, r, n };
    if (at < 0) C.roles.push(rec); else C.roles[at] = rec;
    return { id: rec.id };
  });
};
// a row, a line or a role taken off; moved one place up (-1) or down (+1)
SP.pulsePocDel = function pulsePocDel(kind, id) {
  if (!ST_POC_KIND[kind]) return { ok: false, why: 'that is not part of the points of contact' };
  return st_pocEdit(C => { const at = C[kind].findIndex(x => x.id === id); if (at >= 0) C[kind].splice(at, 1); });
};
SP.pulsePocMove = function pulsePocMove(kind, id, dir) {
  if (!ST_POC_KIND[kind]) return { ok: false, why: 'that is not part of the points of contact' };
  return st_pocEdit(C => {
    const L = C[kind], at = L.findIndex(x => x.id === id), to = at + (dir < 0 ? -1 : 1);
    if (at < 0) return { why: 'that ' + ST_POC_KIND[kind].what + ' is no longer listed' };
    if (to >= 0 && to < L.length) { const t = L[at]; L[at] = L[to]; L[to] = t; }
  });
};
// the columns, all at once, in their order: [{id, l}] (id null for a new one). A column left out goes, with every cell under it:
// pulseColsLoss says how many contacts that is, so the page can ask first.
SP.pulseColsLoss = function pulseColsLoss(cols) {
  const C = SP.pulseOf().poc, keep = new Set((Array.isArray(cols) ? cols : []).map(c => c && c.id).filter(Boolean));
  let n = 0;
  for (const r of C.rows) for (const k of Object.keys(r.c || {})) if (!keep.has(k)) n += st_pocCellN(r.c[k]);
  return n;
};
SP.pulseSetCols = function pulseSetCols(cols) {
  return st_pocEdit(C => {
    const L = (Array.isArray(cols) ? cols : []).map(c => ({ id: c && c.id ? c.id : null, l: st_pulseLine(c && c.l) })).filter(c => c.l);
    if (!L.length) return { why: 'the points of contact need at least one column' };
    if (L.length > ST_POC.cols) return { why: 'the points of contact hold at most ' + ST_POC.cols + ' columns' };
    for (const c of L) if (c.l.length > ST_POC.cl) return { why: 'a column’s name is at most ' + ST_POC.cl + ' characters (“' + c.l + '” is ' + c.l.length + ')' };
    if (new Set(L.map(c => SP.normKey(c.l))).size !== L.length) return { why: 'two columns have the same name' };
    for (const c of L) if (c.id !== null && !C.cols.some(x => x.id === c.id)) return { why: 'that column is no longer in the points of contact' };
    if (new Set(L.filter(c => c.id).map(c => c.id)).size !== L.filter(c => c.id).length) return { why: 'a column is listed twice' };
    const next = [];
    for (const c of L) next.push({ id: c.id || st_pocNewId(next.concat(C.cols), 'c'), l: c.l });
    const keep = new Set(next.map(c => c.id));
    for (const r of C.rows) for (const k of Object.keys(r.c || {})) if (!keep.has(k)) delete r.c[k];
    C.cols = next;
  });
};
SP.pulseSetNote = function pulseSetNote(text) {
  return st_pocEdit(C => {
    const t = st_pulseLine(text);
    if (t.length > ST_POC.note) return { why: 'the line is at most ' + ST_POC.note + ' characters (this one is ' + t.length + ')' };
    C.note = t;
  });
};
// §110's setters, kept: pmo is a row's name (null for the Budget office row), ap a column's id (the four columns a plan
// starts with are the appropriations'); c is the primary contact, all three blank to take the cell off. A row not yet there
// is added at its end. §117: nothing on the page calls them; the tests use them to set up contacts in one line.
SP.pulseSetPoc = function pulseSetPoc(pmo, ap, c) { return SP.pulseSetPocs(pmo, { [ap]: c }); };
SP.pulseSetPocs = function pulseSetPocs(pmo, cells) {
  if (SP.isViewOnly()) return ST_PULSE_RO;
  const ks = st_isObj(cells) ? Object.keys(cells) : [], C = SP.pulseOf().poc;
  if (!ks.length || !ks.every(k => C.cols.some(c => c.id === k))) return { ok: false, why: 'that is not one of the columns' };
  const l = pmo === null ? ST_POC_BO : st_pulseLine(pmo);
  if (!SP.normKey(l)) return { ok: false, why: 'a point of contact is for one of the rows' };
  const row = C.rows.find(r => SP.normKey(r.l) === SP.normKey(l)), x = {};
  for (const k of ks) {
    const p = st_pocContact(cells[k], C.cols.find(c => c.id === k).l + ': ');
    if (p.why) return { ok: false, why: p.why };
    const had = row && row.c && row.c[k] && !row.c[k].na ? row.c[k] : null;
    x[k] = p.c ? { p: p.c, a: had && had.a ? had.a : undefined } : { p: null, a: null };
  }
  if (!row && !ks.some(k => x[k].p)) return { ok: true, changed: false };
  return SP.pulseSetRow(row ? row.id : null, { l: row ? row.l : l, c: x });
};
// -> what the page shows on a day ('YYYY-MM-DD'): the newest message, and every month's (msgs, by month); every meeting
// in date order, each past (before the day) or not, with the next one and the days to it; the points of contact. §117: one
// read of the store for the whole page (it read it two or three times a draw, each read a copy with the rows rebuilt)
SP.pulseView = function pulseView(today) {
  const P = SP.pulseOf(), ms = Object.keys(P.msg).sort().reverse(), day = st_pulseDay(today) ? today : SP.localDay(new Date());
  const t0 = Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10));
  const meet = P.meet.slice().sort(st_pulseOrd).map(m => {
    const days = Math.round((Date.UTC(+m.d.slice(0, 4), +m.d.slice(5, 7) - 1, +m.d.slice(8, 10)) - t0) / 864e5);
    return Object.assign({}, m, { days, past: days < 0 });
  });
  const ni = meet.findIndex(m => !m.past);
  // §111 the fiscal year that holds the day, for the clock: 1 Oct to 30 Sep, its length in days, how many are gone (the day
  // itself counted as begun, so 1 Oct is 0 gone) and each date's place in it (pos: days since 1 Oct; null outside the year)
  const fy = SP.fyOfMonth(+day.slice(0, 4), +day.slice(5, 7)), f0 = Date.UTC(fy - 1, 9, 1), f1 = Date.UTC(fy, 9, 1);
  const len = Math.round((f1 - f0) / 864e5), gone = Math.round((t0 - f0) / 864e5);
  for (const m of meet) { const pos = m.days + gone; m.pos = pos >= 0 && pos < len ? pos : null; }
  return { today: day, year: { fy, start: (fy - 1) + '-10-01', end: fy + '-09-30', len, gone, pct: Math.round(100 * gone / len) }, msg: ms.length ? Object.assign({ ym: ms[0] }, P.msg[ms[0]]) : null, msgs: P.msg,
    meet, next: ni < 0 ? null : meet[ni], after: ni < 0 ? null : meet.slice(ni + 1).find(m => m.k !== meet[ni].k) || meet[ni + 1] || null, poc: P.poc };
};
// §35 the page as a view-only copy: this page's plan as it is on screen (saved or not), marked view-only, and CARRYING ONLY
// WHAT ITS SCREENS SHOW (Brad, 5 Dec 2026, on the readiness review: the copy carries no deleted Unfunded lines, no tracker
// originals, no Settings or Import Report sheet; the people's names, left out then, are carried again, §81: "Names need to
// stay. This isn't PII."). A copy is a file anyone can open in a blank APEX with
// Import from last version, so whatever it holds can be put on a screen: what is left out is left out of the FILE, not only
// off its screens. Left out: the report the BAE report replaced, the import history and the last import report (the Data
// checks views are not in a copy), the SFWG's ticks and notes (no SFWG mode), the keeper's own lines as edits (st_voUfr), and
// every column of a pull or BAE report no screen of the copy reads (st_voPulls, st_voBae). The pull each appropriation is
// compared with (§77: the held one, where one is held) travels, so the copy's Charts show What moved as the keeper's do (Brad,
// 4 Dec 2026: "I want the what moved chart graph area to still be on the published version, I just don't want the ability to
// hold a previous version available on the published copy"); the copy holds nothing itself and draws no hold buttons. Every
// figure, list, picture and PDF of the copy is the keeper's page's (view-only.test.mjs holds it view by view, and
// view-only-carry.test.mjs against a page holding everything left out). This page is not changed.
SP.viewOnlyHtml = function viewOnlyHtml(nowIso) {
  const c = st_clone(SP.state);
  c.viewOnly = true;
  c.savedAt = nowIso || new Date().toISOString();
  // §77 the hold record travels with its pull, so the card says "since the held pull"; holdPull and releasePull refuse there
  if (st_isObj(c.bae)) c.bae.previous = null;
  // §101 the Annual Outlook's month by month: each month's last import, its figures alone (never the history itself)
  c.monthRecord = SP.monthRecordOf(SP.state.history);
  c.history = [];
  c.lastImport = null;
  // §70 a view-only copy has no SFWG mode, so it carries none of the SFWG's ticks and notes
  delete c.sfwg;
  // the unfunded lists first: Mandatory lines and their ranks are read from the pulls, which are then cut to what is read
  st_voUfr(c);
  if (st_isObj(c.pulls)) { c.pulls.current = st_voPulls(c.pulls.current, false); c.pulls.previous = st_voPulls(c.pulls.previous, true); }
  // §84 the start of the year travels with the columns of the pull on screen: Performance to Plan builds its months from it as
  // from the pull on screen (services and lanes by Budget), so the copy's review is the keeper's. Its record travels with it.
  if (st_isObj(c.pulls) && st_isObj(c.pulls.yearStart)) c.pulls.yearStart = st_voPulls(c.pulls.yearStart, false);
  if (st_isObj(c.bae)) c.bae.current = st_voBae(c.bae.current);
  return st_htmlFor(c);
};
// §35 THE UNFUNDED LISTS AS THE COPY SHOWS THEM. The keeper's lists are the tracker's as imported with the keeper's own lines on
// top (§69, ufrEdits): an edit keeps the tracker's line as it was ("was"), a deleted line is kept whole so it can be restored,
// and a log says what was done when. A reader sees none of that, and it travelled in every copy. Now the copy holds the lists
// as SP.ufrEdited gives them to the keeper's screens: edits and added lines in, as plain values, deleted lines gone, and no
// ufrEdits at all. A line keeps its place, its rank and its New or Edited mark, and takes a new rank key that names nothing
// (ST_VO_KEY: SP.ufrEdited keeps a line's own key), since the keeper's key for a tracker line is its title AS THE TRACKER HAD
// IT. The keeper's ranking is written again in the copy's keys, in the keeper's order, without the lines the copy does not
// hold or the titles a ranked line once had, so every line is ranked in the copy as on the keeper's page. The keeper's Exec
// ready? and SFCB action on Mandatory lines (§49) and answers on combining them (§67) are kept for the lines the copy has; one
// about a line it does not have is left out, as it names that line.
const ST_VO_KEY = 'V\u0001';   // upper case, which SP.normKey never gives: a copy's key can be no tracker line's or added line's
function st_voModel(c) {
  if (typeof SP.buildModel !== 'function' || typeof SP.defaultView !== 'function') return null;
  const P = st_isObj(c.pulls) && st_isObj(c.pulls.current) ? c.pulls.current : {};
  const has = SP.APS.some(a => st_isObj(P[a.id]) && Array.isArray(P[a.id].rows)) || !!(st_isObj(P.unidentified) && Array.isArray(P.unidentified.rows) && P.unidentified.rows.length);
  if (!has) return null;   // as the screens: no data, no model, no Mandatory line
  const set = st_isObj(c.settings) ? c.settings : (typeof SP.defaultSettings === 'function' ? SP.defaultSettings(new Date().toISOString()) : null);
  const B = st_isObj(c.bae) && st_isObj(c.bae.current) && Array.isArray(c.bae.current.rows) ? c.bae.current : null;
  try { return SP.buildModel(P, set, SP.defaultView(), B); } catch (e) { return null; }
}
function st_voUfr(c) {
  const raw0 = st_isObj(c.ufr) ? c.ufr : {};
  const fn = ['ufrEdited', 'ufrRanked', 'ufrMandatory', 'ufrWithMandatory', 'ufrPairKey', 'ufrMandKey'].every(f => typeof SP[f] === 'function');
  if (!fn) {
    // only a page loaded without its unfunded lists' code (a test's) gets here; a copy of edited lists cannot be written then
    if (st_isObj(c.ufrEdits) && (Object.keys(raw0).length || (Array.isArray(c.ufrEdits.add) && c.ufrEdits.add.length))) {
      throw new Error('The view-only copy was not written: the code that applies your own unfunded lines is not loaded in this page.');
    }
    delete c.ufrEdits;
    return;
  }
  // as the keeper's screens read them (ui_pubState): the lists with the keeper's lines in, then every Mandatory plan event
  // (the Discretionary PDFs rank them all, whatever the Unfunded page's switch), then the keeper's ranking
  const ed = SP.ufrEdited(raw0, c.ufrEdits).ufr;
  const Mf = st_voModel(c), mand = Mf ? SP.ufrMandatory(Mf) : [];
  const X = SP.ufrRanked(Mf ? SP.ufrWithMandatory(ed, Mf, c.ufrMandSet, c.ufrPairs).ufr : ed, c.ufrRank);
  const id = l => l.ap + '|' + l.fy + '|' + l.sheet + '|' + l.row;   // a line's place, as SP.ufrView names it
  const out = {}, key = new Map();
  let n = 0;
  for (const fk of Object.keys(ed)) {
    const f = ed[fk];
    if (!st_isObj(f) || !Array.isArray(f.lines)) continue;
    const lines = f.lines.map(l => {
      const k = ST_VO_KEY + (++n);
      key.set(id(l), k);
      const o = { ap: l.ap, fy: l.fy, sheet: l.sheet, row: l.row, rank: l.rank, title: l.title, pmo: l.pmo, ccar: l.ccar, cents: l.cents.slice(), total: l.total,
        status: l.status, exec: l.exec, sfcb: l.sfcb, rkKeep: k };
      if (l.added) o.added = true;                                              // New on the copy's list
      if (Array.isArray(l.edited) && l.edited.length) o.edited = l.edited.slice();   // Edited on it: which fields, never their old values
      return o;
    });
    // a fiscal year's list: its year, its file's name and when it was loaded (the PDFs say so); its To check notes, tabs and
    // the tabs it ignored are the keeper's (§48), and a year holding only added lines is one of those (§69)
    out[fk] = Object.assign({ fy: f.fy, name: String(f.name || ''), importedAt: String(f.importedAt || ''), lines }, f.addedOnly ? { addedOnly: true } : {});
  }
  // the keeper's ranking, by the line each entry finds on the keeper's page (SP.ufrRanked: the tracker's order, a later line
  // taking a key an earlier one shares): a line the copy holds by its new key, a Mandatory plan event by its own (worked out
  // from its record and title, the copy's as the keeper's), anything else left out
  const R = st_isObj(c.ufrRank) ? c.ufrRank : {}, rank = {};
  const num = r => { const v = Number(r); return r !== '' && r !== null && r !== undefined && isFinite(v) ? v : 1e9; };
  const byGroup = new Map();
  for (const fk of Object.keys(X.ufr)) for (const l of (X.ufr[fk] && Array.isArray(X.ufr[fk].lines) ? X.ufr[fk].lines : [])) {
    const g = l.ap + '|' + l.fy;
    if (!byGroup.has(g)) byGroup.set(g, []);
    byGroup.get(g).push(l);
  }
  for (const gk of Object.keys(R)) {
    if (!Array.isArray(R[gk]) || !byGroup.has(gk)) continue;   // a ranking of a year no list is loaded for shows nothing
    const have = new Map(byGroup.get(gk).slice().sort((a, b) => num(a.rankFile) - num(b.rankFile) || a.row - b.row).map(l => [l.rk, l]));
    rank[gk] = R[gk].filter(e => st_isObj(e) && typeof e.k === 'string' && have.has(e.k)).flatMap(e => {
      const l = have.get(e.k);
      if (l.mand) return [Object.assign({ k: l.rk }, e.m === 1 ? { m: 1 } : {})];
      return key.has(id(l)) ? [{ k: key.get(id(l)) }] : [];
    });
  }
  // §49 and §67: the keeper's answers about the Mandatory plan events the pull has, and the lines the copy has
  const S0 = st_isObj(c.ufrMandSet) ? c.ufrMandSet : {}, P0 = st_isObj(c.ufrPairs) ? c.ufrPairs : {}, set = {}, pairs = {};
  const trk = new Map();
  for (const fk of Object.keys(out)) for (const l of out[fk].lines) {
    const ck = SP.normKey(l.ccar);
    if (ck === '') continue;
    const g = l.ap + '|' + l.fy + '|' + ck;
    if (!trk.has(g)) trk.set(g, []);
    trk.get(g).push(l.title);
  }
  for (const m of mand) {
    const k = SP.ufrMandKey(m);
    if (st_own(S0, k)) set[k] = st_clone(S0[k]);
    const ck = SP.normKey(m.ccar);
    if (ck === '') continue;
    for (const t of trk.get(m.ap + '|' + m.fy + '|' + ck) || []) { const pk = SP.ufrPairKey(m.ap, m.fy, m.ccar, m.title, t); if (st_own(P0, pk)) pairs[pk] = P0[pk]; }
  }
  const put = (name, o) => { if (Object.keys(o).length) c[name] = o; else delete c[name]; };
  put('ufr', out); put('ufrRank', rank); put('ufrMandSet', set); put('ufrPairs', pairs);
  delete c.ufrEdits;
}
// §35 A PULL AS THE COPY HOLDS IT: every row with the columns SP.COPY_COLS names and the others blank (the row keeps its 32
// places, the shape every reader of a stored row checks), its SRRB cell (SP.copyKeepsExtra) and no other extra column, what it
// could not read of those (its reasons, and a kept column's text as written), and not the file, sheet and row it was read from:
// only the Import report names those, and a copy has none. The pull's own file names and import times stay: the top bar says
// them. An EARLIER pull keeps only what What moved reads of it (SP.COPY_PREV_COLS) and no extra column.
function st_voRow(r, keepAt, keepHead, extra) {
  if (!st_isObj(r) || !Array.isArray(r.c)) return r;
  const o = { c: r.c.map((v, k) => (keepAt.has(k) ? v : '')) };
  const pick = (src, ok) => { const x = {}; if (st_isObj(src)) for (const h of Object.keys(src)) if (ok(h)) x[h] = src[h]; return Object.keys(x).length ? x : null; };
  const x = pick(r.x, extra), raw = pick(r.raw, h => keepHead.has(h));
  if (x) o.x = x;
  if (Array.isArray(r.bad) && r.bad.length) o.bad = r.bad.slice();
  if (raw) o.raw = raw;
  return o;
}
function st_voPulls(P, earlier) {
  const idx = earlier ? SP.COPY_PREV_IDX : SP.COPY_IDX, cols = earlier ? SP.COPY_PREV_COLS : SP.COPY_COLS;
  if (!st_isObj(P) || !Array.isArray(idx) || !Array.isArray(cols)) return P;
  const keepAt = new Set(idx), keepHead = new Set(cols), extra = earlier ? () => false : SP.copyKeepsExtra, out = {};
  for (const k of Object.keys(P)) {
    const p = P[k];
    if (!st_isObj(p) || !Array.isArray(p.rows)) { out[k] = p; continue; }
    const q = Object.assign({}, p, { rows: p.rows.map(r => st_voRow(r, keepAt, keepHead, extra)) });
    if (Array.isArray(p.headers)) q.headers = p.headers.filter((h, i) => i < SP.RAW_HEADERS.length || extra(h));
    out[k] = q;
  }
  return out;
}
// §35 THE BAE REPORT AS THE COPY HOLDS IT: the columns SP.copyBaeCols names, by the report's own headers, in its order. A row
// keeps its place in the file (src): the BAE Report sheet writes the report's own total row where the file has it.
function st_voBae(b) {
  if (!st_isObj(b) || !Array.isArray(b.rows) || typeof SP.copyBaeCols !== 'function') return b;
  const keep = new Set(SP.copyBaeCols(b));
  const cut = r => {
    if (!st_isObj(r)) return r;
    const o = Object.assign({}, r);
    for (const f of ['x', 'raw']) {
      if (!st_isObj(r[f])) continue;
      const x = {};
      for (const h of Object.keys(r[f])) if (keep.has(h)) x[h] = r[f][h];
      if (Object.keys(x).length) o[f] = x; else delete o[f];
    }
    return o;
  };
  const q = Object.assign({}, b, { headers: Array.isArray(b.headers) ? b.headers.filter(h => keep.has(h)) : b.headers, rows: b.rows.map(cut) });
  if (st_isObj(b.total)) q.total = cut(b.total);
  return q;
}
// §77 HOLD A PULL AS THE BASELINE (Brad, 4 Dec 2026: "how do I lock in a specific prior pull? I find myself uploading new data
// multiple times a day as we work through data integrity. I want it to pick up a specific prior pull"). An appropriation's
// earlier pull is the one its next import replaced; held, it is not replaced: every import after keeps comparing with it,
// until it is released. One a time per appropriation; nothing else in the plan changes.
//   SP.holdOf(ap)              -> {setAt} or null
//   SP.holdPull(ap, which, now) which 'current': the pull on screen becomes the earlier pull and is held; 'previous': the
//                              earlier pull there now is held. -> {ok, message}
//   SP.releasePull(ap)         -> {ok, message}   the earlier pull stays as it is until the next import replaces it
SP.holdOf = function holdOf(ap) { const H = SP.state && st_isObj(SP.state.hold) ? SP.state.hold : null; return H && st_own(H, ap) && st_isObj(H[ap]) ? H[ap] : null; };
SP.holdPull = function holdPull(ap, which, nowIso) {
  const st = SP.state, a = SP.APS.find(x => x.id === ap);
  if (!a) return { ok: false, message: 'There is no appropriation “' + ap + '”.' };
  // a copy carries the earlier pull its keeper's page compared with when it was published (What moved reads it), and holds none itself
  if (SP.isViewOnly()) return { ok: false, message: 'A view-only copy cannot hold a pull: What moved compares with the earlier pull the copy was published with.' };
  const cur = st.pulls.current[ap], prev = st.pulls.previous[ap];
  if (which === 'current') {
    if (!cur) return { ok: false, message: 'There is no ' + a.label + ' pull to hold.' };
    // a new table, not the old one changed in place: a view that keeps its comparison while the table is the same must see it change
    st.pulls.previous = Object.assign({}, st.pulls.previous, { [ap]: st_clone(cur) });
  } else if (which !== 'previous' || !prev) return { ok: false, message: 'There is no earlier ' + a.label + ' pull to hold.' };
  if (!st_isObj(st.hold)) st.hold = {};
  st.hold[ap] = { setAt: nowIso || new Date().toISOString() };
  st_changed(false);
  // its time as the card beside it says it, in this computer's time (review A7: the raw UTC time read five hours off in Eastern)
  const at = st.pulls.previous[ap].importedAt;
  return { ok: true, message: a.label + ': the pull of ' + (typeof at === 'string' && at ? st_when(at) : 'an earlier date') + ' is held. Every import after this one is compared with it until you release it.' };
};
SP.releasePull = function releasePull(ap) {
  const st = SP.state, a = SP.APS.find(x => x.id === ap);
  if (!a || !SP.holdOf(ap)) return { ok: false, message: 'Nothing is held for ' + SP.apLabel(ap) + '.' };
  if (SP.isViewOnly()) return { ok: false, message: 'A view-only copy cannot release a held pull.' };
  delete st.hold[ap];
  if (!Object.keys(st.hold).length) delete st.hold;
  st_changed(false);
  return { ok: true, message: a.label + ': released. The next import is compared with the pull it replaces, as before.' };
};
// §84 THE START OF THE YEAR (Brad, 9 Dec 2026: "I want to be able to pull the end of year review at any point. We already have
// a what's changed form one month another but this would allow us to see the changes from the start of the year to now";
// "I should pick"; "Concur on Clear"). A second earlier pull per appropriation, kept apart from §77's: the pull he sets as the
// start of the year stays until he sets another or clears it, whatever is imported or held meanwhile. APEX never picks one.
//   SP.yearStartOf(ap)              -> {setAt, importedAt} or null (null unless the record and its pull are both there)
//   SP.setYearStart(ap, which, now) which 'current': the pull on screen; 'previous': the earlier pull What changed compares
//                                   with now (the held one, where one is held). Replaces one already set, saying so.
//   SP.clearYearStart(ap)           the pull leaves the plan; What changed and What moved compare as before. -> {ok, message}
// Both refuse in a view-only copy and mark the file unsaved; nothing else in the plan changes.
SP.yearStartOf = function yearStartOf(ap) {
  const st = SP.state, R = st && st_isObj(st.yearStart) ? st.yearStart : null, P = st && st_isObj(st.pulls) && st_isObj(st.pulls.yearStart) ? st.pulls.yearStart : null;
  if (!R || !P || !st_own(R, ap) || !st_own(P, ap) || !st_isObj(R[ap]) || !st_isObj(P[ap])) return null;
  return { setAt: R[ap].setAt, importedAt: typeof P[ap].importedAt === 'string' ? P[ap].importedAt : null };
};
// the start-of-year pulls, every appropriation that has one, as SP.diffPulls and SP.ptpOf read pulls
SP.yearStartPulls = function yearStartPulls() {
  const out = {};
  for (const a of SP.APS) if (SP.yearStartOf(a.id)) out[a.id] = SP.state.pulls.yearStart[a.id];
  return out;
};
SP.setYearStart = function setYearStart(ap, which, nowIso) {
  const st = SP.state, a = SP.APS.find(x => x.id === ap);
  if (!a) return { ok: false, message: 'There is no appropriation “' + ap + '”.' };
  if (SP.isViewOnly()) return { ok: false, message: 'A view-only copy cannot set the start of the year: it shows the one it was published with.' };
  const p = which === 'current' ? st.pulls.current[ap] : which === 'previous' ? st.pulls.previous[ap] : null;
  if (!st_isObj(p)) return { ok: false, message: 'There is no ' + (which === 'current' ? '' : 'earlier ') + a.label + ' pull to set as the start of the year.' };
  const was = SP.yearStartOf(ap);
  const at = p.importedAt, w = t => typeof t === 'string' && t ? st_when(t) : 'an earlier date';
  // the very pull already set: nothing to replace, and nothing for the file to save (review, 9 Dec 2026)
  if (was && JSON.stringify(st.pulls.yearStart[ap]) === JSON.stringify(p)) return { ok: true, same: true, message: a.label + ': the pull of ' + w(at) + ' is already the start of the year. Nothing changed.' };
  // new tables, never the old ones changed in place: a view that keeps its comparison while the table is the same must see it change
  st.pulls = Object.assign({}, st.pulls, { yearStart: Object.assign({}, st_isObj(st.pulls.yearStart) ? st.pulls.yearStart : {}, { [ap]: st_clone(p) }) });
  st.yearStart = Object.assign({}, st_isObj(st.yearStart) ? st.yearStart : {}, { [ap]: { setAt: nowIso || new Date().toISOString(), ufr: st_ysUfr(st, ap) } });
  st_changed(false);
  return { ok: true, message: a.label + ': the pull of ' + w(at) + ' is the start of the year' + (was ? ', in place of the pull of ' + w(was.importedAt) : '')
    + '. Plan vs Actual (Tools), and What changed and What moved when set to Since the start of the year, compare with it until you set another or clear it.' };
};
// §101 an unfunded list loaded after the start of the year was set (the plan Brad said yes to, 12 Dec 2026: "with its own Use
// the list loaded now for a list imported later"): the lists loaded now become the start of the year's, for that appropriation
// alone; its pull and the time it was set stay as they are
SP.setYearStartUfr = function setYearStartUfr(ap) {
  const st = SP.state, a = SP.APS.find(x => x.id === ap), y = a ? SP.yearStartOf(ap) : null;
  if (!a) return { ok: false, message: 'There is no appropriation “' + ap + '”.' };
  if (SP.isViewOnly()) return { ok: false, message: 'A view-only copy cannot change the start of the year: it shows the one it was published with.' };
  if (!y || !st_isObj(st.yearStart) || !st_isObj(st.yearStart[ap])) return { ok: false, message: 'No start of the year is set for ' + a.label + ', so there is nothing to keep the unfunded list with. Set the start of the year first.' };
  const ufr = st_ysUfr(st, ap), n = Object.keys(ufr).reduce((x, k) => x + ufr[k].lines.length, 0);
  st.yearStart = Object.assign({}, st.yearStart, { [ap]: Object.assign({}, st.yearStart[ap], { ufr }) });
  st_changed(false);
  const one = Object.keys(ufr).length === 1;
  return { ok: true, n, message: a.label + ': ' + (Object.keys(ufr).length ? 'the unfunded list' + (one ? '' : 's') + ' loaded now (' + n + ' line' + (n === 1 ? '' : 's') + ') '
    + (one ? 'is' : 'are') + ' kept as the start of the year’s.' : 'no unfunded list is loaded, so the start of the year keeps none: every line on a list loaded later counts as added.') };
};
// §101 THE UNFUNDED LISTS AT THE START OF THE YEAR (Brad, 13 Dec 2026, of the Annual Outlook's unfunded start against end: "yes"
// to keeping them when the start of the year is set). The tracker's lists as the keeper's screens have them (SP.ufrEdited: the
// keeper's own lines and edits in, deleted lines out), this appropriation's lines alone, by fiscal year as st.ufr keeps them,
// each line the fields a list's line has. {} when no list is loaded: kept, and empty. A start of the year set before §101 has
// no ufr, and the Annual Outlook says the list at the start was not kept.
function st_ysUfr(st, ap) {
  const ed = st_isObj(st.ufr) ? SP.ufrEdited(st.ufr, st.ufrEdits).ufr : {}, out = {};
  const str = v => (typeof v === 'string' ? v : '');
  for (const fk of Object.keys(ed)) {
    const f = ed[fk];
    if (!st_isObj(f) || !Array.isArray(f.lines) || !Number.isInteger(f.fy)) continue;
    const lines = f.lines.filter(l => st_isObj(l) && l.ap === ap && Number.isInteger(l.fy) && Array.isArray(l.cents) && l.cents.length === 7 && l.cents.every(Number.isSafeInteger))
      .map(l => ({ ap, fy: l.fy, sheet: str(l.sheet), row: Number.isInteger(l.row) ? l.row : 0, rank: str(l.rank), title: str(l.title), pmo: str(l.pmo), ccar: str(l.ccar),
        status: str(l.status), exec: str(l.exec), sfcb: str(l.sfcb), cents: l.cents.slice(), total: l.cents.reduce((a, c) => a + c, 0) }));
    out[fk] = { fy: f.fy, name: str(f.name), importedAt: str(f.importedAt), lines };
  }
  return out;
}
SP.clearYearStart = function clearYearStart(ap) {
  const st = SP.state, a = SP.APS.find(x => x.id === ap);
  const was = a ? SP.yearStartOf(ap) : null;
  if (!a || !was) return { ok: false, message: 'No start of the year is set for ' + SP.apLabel(ap) + '.' };
  if (SP.isViewOnly()) return { ok: false, message: 'A view-only copy cannot clear the start of the year.' };
  const P = Object.assign({}, st.pulls.yearStart), R = Object.assign({}, st.yearStart);
  delete P[ap]; delete R[ap];
  st.pulls = Object.assign({}, st.pulls);
  if (Object.keys(P).length) st.pulls.yearStart = P; else delete st.pulls.yearStart;
  if (Object.keys(R).length) st.yearStart = R; else delete st.yearStart;
  st_changed(false);
  return { ok: true, message: a.label + ': the start of the year (the pull of ' + (was.importedAt ? st_when(was.importedAt) : 'an earlier date') + ') is cleared. '
    + 'It leaves the file when you Save: until then, opening the file again without saving brings it back; after, only importing that pull again and setting it does. What changed and What moved compare as before.' };
};
// §101 THE YEAR MONTH BY MONTH, as this file recorded it. An import's month is the Data through it set (SP.lastFullMonth of its
// date); for each appropriation, a month's figures are the last import of that month that brought it. Read from the import
// history on the keeper's page; a view-only copy carries this, worked out when it was published, in its place.
//   -> {ap: {'YYYY-MM': {at, totals: {fy: {approved, obligated}}, pmo: {fy: {pmoKey: [approved, obligated]}} | null}}}
// pmo is null for an import before §101, which recorded no office's part. An entry this page cannot read is passed over.
SP.monthRecordOf = function monthRecordOf(history) {
  const out = {};
  for (const h of Array.isArray(history) ? history : []) {
    if (!st_isObj(h) || typeof h.importedAt !== 'string' || isNaN(Date.parse(h.importedAt)) || !Array.isArray(h.aps) || !st_isObj(h.totals)) continue;
    const ym = SP.lastFullMonth(h.importedAt);
    for (const ap of h.aps) {
      if (!SP.APS.some(a => a.id === ap)) continue;
      const totals = {}, pmo = st_isObj(h.pmo) ? {} : null;
      for (const k of Object.keys(h.totals)) {
        const i = k.indexOf('|'), t = h.totals[k];
        if (k.slice(0, i) !== ap || !/^\d{4}$/.test(k.slice(i + 1)) || !st_isObj(t) || !Number.isSafeInteger(t.approved) || !Number.isSafeInteger(t.obligated)) continue;
        const fy = k.slice(i + 1);
        totals[fy] = { approved: t.approved, obligated: t.obligated };
        if (pmo) {
          const P = st_isObj(h.pmo[k]) ? h.pmo[k] : {}, o = {};
          for (const pk of Object.keys(P)) if (Array.isArray(P[pk]) && P[pk].length === 2 && P[pk].every(Number.isSafeInteger)) o[pk] = P[pk].slice();
          pmo[fy] = o;
        }
      }
      const A = out[ap] || (out[ap] = {}), was = A[ym];
      if (!was || Date.parse(h.importedAt) >= Date.parse(was.at)) A[ym] = { at: h.importedAt, totals, pmo };
    }
  }
  return out;
};
SP.isDirty = function isDirty() { return st_dirty; };
SP.onStateChange = function onStateChange(fn) {
  if (typeof fn !== 'function') return () => {};
  st_subs.push(fn);
  return () => { const i = st_subs.indexOf(fn); if (i >= 0) st_subs.splice(i, 1); };
};

// ---------------------------------------------------------------------------------------------------------------
// SAVING. The first Save in a page goes through the browser's OPEN window: a file picked there is read and checked
// before anything is written, where a Save window empties the file the moment it is picked (measured in Chromium for
// ORBIT, v2.14), so one wrong pick would lose a plan. A file that cannot be read, is not this tool, or holds another
// tool's data is never written over. One saved by someone else since this page last read or wrote it is written over
// only after the person says so.
// ---------------------------------------------------------------------------------------------------------------
const ST_TYPES = name => [{ description: 'APEX — pick this file: ' + name, accept: { 'text/html': ['.html', '.htm'] } }];
// the file's text -> {state} (null when it holds none) or {why}: why it must not be written over. raw is the saved-data
// text as written, when there is a place for it: what tells the very data this page could not read from any other.
function st_readFile(txt) {
  if (typeof txt !== 'string' || !/<meta\s+name=["']?sfcb-spend-plan["'\s>]/i.test(txt)) return { why: 'is not an APEX file' };
  const m = /<script\b[^>]*\bid=["']?spState["']?[^>]*>([\s\S]*?)<\/script\s*>/i.exec(txt);
  if (!m) return { why: 'is an APEX page with no place for its data' };
  const raw = m[1].trim();
  let st;
  try { st = JSON.parse(raw || 'null'); } catch (e) { return { why: 'holds saved data that cannot be read', raw, unreadable: true }; }
  if (st === null) return { state: null, raw };
  if (!st_isObj(st)) return { why: 'holds saved data that is not a plan', raw };
  if (st.tool !== ST_TOOL) return { why: 'holds data saved by another tool', raw };
  return { state: st, raw };
}
function st_abortish(e) { return !!e && (e.name === 'AbortError'); }
function st_err(e) { return (e && e.message) || String(e); }
async function st_write(h, html) {
  const w = await h.createWritable();
  try { await w.write(html); await w.close(); }
  catch (e) { try { await w.abort(); } catch (e2) {} throw e; }
}
// -> {ok, asked}: asked when the browser had to put its own question ("Save changes to …?"), which can stay open as long
// as the person leaves it
async function st_permit(h) {
  let p = 'granted', asked = false;
  try {
    if (typeof h.queryPermission === 'function') p = await h.queryPermission({ mode: 'readwrite' });
    if (p !== 'granted' && typeof h.requestPermission === 'function') { asked = true; p = await h.requestPermission({ mode: 'readwrite' }); }
  } catch (e) { p = 'denied'; }
  return { ok: p === 'granted', asked };
}
function st_saved(now, gen, h) {
  SP.state.savedAt = now;
  st_base = now; st_baseWhy = ''; st_refusedRaw = null; st_taken = null;
  if (h) st_handle = h;
  if (gen === st_gen) { st_dirty = false; st_dlOnly = false; st_dataMoved = false; st_savedSet = st_setJson(SP.state.settings); }   // an edit made while the file was being written is still unsaved
  else st_savedSet = null;      // the file holds a state this page no longer has: no setting put back makes the page clean
  st_fire();
}
// A Save that could only download: the work is in the download, not in this page's own file, until someone puts the
// download in its place. Marked clean, the page read "Saved" and let the tab close without a question while the file
// it was opened from still lacked the work (review S8). It stays unsaved, and says it was downloaded. This page's own
// file still holds what it held, so Save's check is still made against that (st_base does not move); the download's
// save time is remembered, so a download put in place reads as this page's own work, never "someone else's".
function st_downloaded(now, gen, name) {
  SP.state.savedAt = now;
  st_copies.set(now, name);
  if (gen === st_gen) st_dlOnly = true;
  st_fire();
}
// 'saved' | 'unsaved' | 'downloaded' (unsaved, but the last Save downloaded every change): what the top bar says
SP.saveStatus = function saveStatus() { return !st_dirty ? 'saved' : st_dlOnly ? 'downloaded' : 'unsaved'; };
// What a download is called is the browser's to decide: one that already holds the name adds a number ("… (1).html" in
// Chromium, "…(1).html" in Firefox). The message named the asked-for name, so following it put an OLDER download in place
// of the shared file (review DL-7).
function st_dlName(got) {
  return '“' + got + '” (or, if your downloads folder already holds that name, the newest download with a number added, such as “'
    + String(got).replace(/(\.html?)$/i, ' (1)$1') + '”)';
}

// WHERE WRITING IS REFUSED (a policy or site setting that blocks file editing, or a frame where the file windows throw),
// the work could not be kept at all: Save and Save a copy… each said so and offered nothing, and the settings typed into
// the page (Authorized, goals, special CCaRs, overrides) live nowhere else (review DL-4). A download is offered instead.
//   lead  'Not saved' / 'No copy was saved';  reason  why, as a clause;  name  the download's name;  own  the file it replaces
// -> the name downloaded under, or null when the person declined
function st_offerDownload(lead, reason, html, name, own) {
  const q = lead + ': ' + reason + '.\n\nDownload ' + (own ? 'the plan' : 'the copy') + ' instead, so this work is kept? The download is this page '
    + 'with the work in it' + (own ? '; put it in place of “' + own + '” to keep the work there.' : '.');
  let yes = false;
  try { yes = typeof window.confirm === 'function' && !!window.confirm(q); } catch (e) { yes = false; }
  return yes ? SP.download(name, html, 'text/html') : null;
}

SP.saveFile = async function saveFile() {
  if (SP.isViewOnly()) return { ok: false, message: ST_VIEW_ONLY };
  if (st_busy) return { ok: false, message: 'A save is already running; nothing else was written.' };
  st_busy = true;
  try { return await st_saveFile(); }
  catch (e) { return { ok: false, message: 'Not saved: ' + st_err(e) + '. Nothing was written.' }; }
  finally { st_busy = false; }
};
async function st_readText(h) { return (await h.getFile()).text(); }
async function st_saveFile() {
  const name = st_pageName();
  const html0 = () => { const now = new Date().toISOString(); return { now, gen: st_gen, html: st_htmlFor(Object.assign({}, SP.state, { savedAt: now })) }; };
  // a download in place of a write the browser refused: the page stays unsaved and says it was downloaded
  const fallback = (reason) => {
    const w = html0();
    const got = st_offerDownload('Not saved', reason, w.html, name, name);
    if (got === null) return null;
    st_downloaded(w.now, w.gen, got);
    return { ok: true, message: 'The plan could not be saved to its file: ' + reason + '. It was downloaded instead, as ' + st_dlName(got) + '. The shared '
      + 'copy is not updated until you put the download in its place (replace “' + name + '” with it). Until then this page counts the work as '
      + 'unsaved, and asks before it is closed.' };
  };
  if (typeof window.showOpenFilePicker !== 'function') {
    // no way to write a file in place: the page is downloaded under its own name, and the person puts it in place
    const w = html0();
    const got = SP.download(name, w.html, 'text/html');
    st_downloaded(w.now, w.gen, got);
    return { ok: true, message: 'This browser cannot write to the file directly, so the plan was downloaded as ' + st_dlName(got) + '. '
      + 'The shared copy is not updated until you put the download in its place (replace “' + name + '” with it). '
      + 'Until then this page counts the work as unsaved, and asks before it is closed.' };
  }
  let h = st_handle, picked = false;
  if (!h) {
    st_say('Save: in the window that opened, pick this file — “' + name + '”, the one this page was opened from. Picking it changes '
      + 'nothing until it has been checked.');
    let hs;
    try { hs = await window.showOpenFilePicker({ multiple: false, types: ST_TYPES(name) }); }
    catch (e) {
      if (st_abortish(e)) return { ok: false, message: 'Not saved: no file was picked. Save again and pick “' + name + '”, the file this page was opened from.' };
      const why = 'the file window could not open (' + st_err(e) + ')';
      return fallback(why) || { ok: false, message: 'Not saved: ' + why + '. Nothing was written.' };
    }
    h = hs && hs[0];
    if (!h) return { ok: false, message: 'Not saved: no file was picked. Save again and pick “' + name + '”.' };
    picked = true;
  }
  const fname = h.name || name;
  const own = st_pageNameKnown();
  const other = picked && !!own && !st_sameName(fname, own);
  const cantRead = e => {
    // a file that cannot be read cannot be checked, so it is never written over; a remembered one that has gone is forgotten
    if (!picked && e && e.name === 'NotFoundError') st_handle = null;
    return { ok: false, message: 'Not saved: “' + fname + '” could not be read (' + st_err(e) + '), so it was not written over. '
      + (e && e.name === 'NotFoundError' ? 'Save again and pick where the file is now.' : 'If it is syncing, try again in a moment, or use Save a copy….') };
  };
  let txt;
  try { txt = await st_readText(h); } catch (e) { return cantRead(e); }
  // THE FILE IS CHECKED, THE PERSON MAY BE ASKED, THE BROWSER MAY ASK FOR WRITE ACCESS, and then the file is read AGAIN:
  // a colleague's save made while the question or the browser's own prompt was open was written over with no question,
  // and their page still read "Saved" (review DL-3). If it changed, the checks start again on what it holds now.
  let permitted = false, changedNote = '', blankOk = false, w = null;
  for (let round = 0; ; round++) {
    let waited = false;      // a question or the browser's own prompt was open: the file is read again before writing
    const f = st_readFile(txt);
    // the very data this page could not read on opening: written over only after the person says so, as data the page
    // refused for its shape always was (review DL-6: every Save refused it and sent the person to pick it again)
    const refusedRaw = !!f.unreadable && st_base === ST_REFUSED && st_refusedRaw !== null && f.raw === String(st_refusedRaw).trim();
    if (f.why && !refusedRaw) {
      if (!picked) st_handle = null;      // the next Save asks which file, rather than failing here again
      const ownName = st_sameName(fname, name);
      return { ok: false, message: changedNote + 'Not saved: “' + fname + '” ' + f.why + ', so it was not written over. '
        + (ownName ? 'If it is the file this page was opened from, use Save a copy… to keep this work, and put the copy in its place.'
          : 'Save again and pick “' + name + '”, the file this page was opened from, or use Save a copy….') };
    }
    const fs = refusedRaw ? null : f.state, fsAt = fs && typeof fs.savedAt === 'string' ? fs.savedAt : null;
    // the data this page refused on opening is still there (whatever its save time says, even none): never written over unasked
    const refusedHere = refusedRaw || (st_base === ST_REFUSED && !!fs && st_check(fs) !== '');
    // A FILE OTHER THAN THIS PAGE'S OWN, picked in the window that asked for this one. It is said in the question, never
    // left to a save time: an older plan of another team's read "saved … after this page was opened — by someone else, or in
    // another window", and OK wrote this page over it and remembered it for every later Save (review S1). A remembered file
    // was picked and confirmed already, and a page whose address names no file has nothing to compare it with.
    // Files this page wrote itself, and the plan it took, are not someone else's saves (review SEAM-4, SEAM-5).
    const copyName = fsAt !== null && st_copies.has(fsAt) ? st_copies.get(fsAt) : null;
    const tookIt = fsAt !== null && !!st_taken && st_taken.at === fsAt;
    const timed = !refusedHere && !!fs && fsAt !== null && fsAt !== st_base && copyName === null && !tookIt;
    // A PAGE THAT OPENED A SAVED PLAN was not opened from a file that holds none. A copy of the tool of the same name in
    // another folder (a Downloads folder, say) was written to with no question, the page read "Saved" and let the tab
    // close, and the shared file it came from never got the work (review DL-1).
    const blankElse = picked && !refusedHere && !fs && (typeof st_base === 'string' || st_base === ST_REFUSED);
    if (refusedHere || timed || other || blankElse) {
      const said = [];
      if (changedNote) said.push(changedNote.trim());
      if (other) said.push('You picked “' + fname + '”, not “' + own + '”, the file this page was opened from.');
      let after = false;
      if (refusedHere) {
        said.push('This page opened empty because the data saved in “' + fname + '” was not opened (' + (st_baseWhy || (fs ? st_check(fs) : ''))
          + ').\n\nSaving now writes over that data' + (fsAt ? ', saved ' + st_when(fsAt) : '') + ', and it is lost. Write over it?');
      } else if (timed) {
        // which came first is worked out, never assumed: the question used to call every other save time "after"
        const mine = typeof st_base === 'string' ? st_base : null;
        const ref = mine || st_openedAt;
        after = !!ref && Date.parse(fsAt) > Date.parse(ref);
        const [tf, tr] = ref ? st_whenPair(fsAt, ref) : [st_when(fsAt), ''];
        const who = other ? '' : after ? ' — by someone else, or in another window' : '';
        if (mine) {
          // "an older copy put back" invited OK; a same-named copy in another folder is the likelier file (review DL-1)
          said.push('“' + fname + '” holds a plan saved ' + tf + (after ? ', after this page last opened or saved its plan (' + tr + ')' + who + '.'
            : ', before the plan this page opened or last saved (' + tr + ')' + (other ? '.' : ': it is not the file this page last saved, but an older copy '
              + 'of it, or another plan saved under this name, perhaps in another folder.')));
        } else {
          said.push('“' + fname + '” holds a plan saved ' + tf + (after ? ', after this page was opened (' + tr + ')' + who + '.'
            : (ref ? ', before this page was opened (' + tr + ')' : '') + '. This page opened with no saved plan, so that plan is not the one on screen.'));
        }
        if (st_taken) said.push('(This page took the plan in “' + st_taken.name + '”' + (st_taken.at ? ', saved ' + st_when(st_taken.at) : '') + '; this is another.)');
        said.push('\nSaving now writes this page’s plan over it, and the plan saved in it is lost. Write over it?');
      } else if (copyName !== null) {
        said.push('It holds a copy of this page’s own work, saved ' + st_when(fsAt) + ' as “' + copyName + '”. Save this page’s plan into “' + fname + '” instead? '
          + 'This page then saves to “' + fname + '” until it is closed.');
      } else if (tookIt) {
        said.push('It holds the plan this page took from “' + st_taken.name + '”. Save this page’s plan into “' + fname + '” instead? This page then saves to “'
          + fname + '” until it is closed.');
      } else if (!fs) {
        if (other) said.push('It holds no saved plan. Save this page’s plan into “' + fname + '” instead? This page then saves to “' + fname + '” until it is closed.');
        else {
          said.push('“' + fname + '” holds no saved plan, but this page opened ' + (typeof st_base === 'string' ? 'the plan saved ' + st_when(st_base) : 'saved data it could not read')
            + ', so this is not the file this page was opened from: it may be another copy of the tool with the same name, in another folder (a Downloads '
            + 'folder, say). Save this page’s plan into it instead? This page then saves to it until it is closed, and the file it was opened from does not get this work.');
        }
      } else {
        said.push('It holds the same save as this page (' + st_when(fsAt) + '). Save this page’s plan into “' + fname + '” instead? This page then saves to “'
          + fname + '” until it is closed.');
      }
      if (!window.confirm(said.join('\n'))) {
        return { ok: false, message: changedNote + (refusedHere
          ? 'Not saved: you chose not to write over the data in “' + fname + '” that this page could not open. Nothing was written. To keep this work, use Save a copy…'
          : other
            ? 'Not saved: you chose not to write to “' + fname + '”, which is not “' + own + '”, the file this page was opened from. Nothing was written. '
              + 'Save again and pick “' + own + '”, or use Save a copy….'
            : timed
              ? 'Not saved: “' + fname + '” holds a plan saved ' + st_when(fsAt) + (after ? ' by someone else' : '') + ', and you chose not to write over it. '
                + 'Nothing was written. To keep both, use Save a copy…; to see ' + (after ? 'theirs' : 'it') + ', open the file.'
              : 'Not saved: “' + fname + '” holds no saved plan, so it is not the file this page was opened from, and you chose not to write to it. '
                + 'Nothing was written. Save again and pick the file this page was opened from, or use Save a copy….') };
      }
      blankOk = blankElse;
      waited = true;
    }
    if (!permitted) {
      const pm = await st_permit(h);
      if (!pm.ok) {
        const why = 'writing to “' + fname + '” was not allowed';
        return fallback(why) || { ok: false, message: 'Not saved: ' + why + '. Nothing was written.' };
      }
      permitted = true;
      if (pm.asked) waited = true;
    }
    w = html0();
    if (!waited) break;
    let txt2;
    try { txt2 = await st_readText(h); } catch (e) { return cantRead(e); }
    if (txt2 === txt) break;
    if (round >= 2) return { ok: false, message: 'Not saved: “' + fname + '” kept changing while this page was saving it (someone else is saving it now). '
      + 'Nothing was written. Try again in a moment, or use Save a copy….' };
    txt = txt2;
    changedNote = '“' + fname + '” was saved again while you were answering. ';
  }
  try { await st_write(h, w.html); }
  catch (e) {
    const why = '“' + fname + '” could not be written (' + st_err(e) + ')';
    return fallback(why) || { ok: false, message: 'Not saved: ' + why + '. Use Save a copy… to keep the work.' };
  }
  st_saved(w.now, w.gen, h);
  return { ok: true, message: 'Saved to “' + fname + '” at ' + st_when(w.now).slice(11) + '.'
    + (own && !st_sameName(fname, own) ? ' This page saves there until it is closed; “' + own + '”, the file it was opened from, does not have this work.'
      : blankOk ? ' This page saves there until it is closed; the file it was opened from does not have this work.' : '') };
}

SP.saveCopy = async function saveCopy() {
  if (SP.isViewOnly()) return { ok: false, message: ST_VIEW_ONLY };
  if (st_busy) return { ok: false, message: 'A save is already running; nothing else was written.' };
  st_busy = true;
  try { return await st_saveCopy(); }
  catch (e) { return { ok: false, message: 'The copy was not saved: ' + st_err(e) + '.' }; }
  finally { st_busy = false; }
};
async function st_saveCopy() {
  const suggested = st_copyName();
  const now = new Date().toISOString(), gen = st_gen;
  const html = st_htmlFor(Object.assign({}, SP.state, { savedAt: now }));
  const dl = reason => {
    const got = st_offerDownload('No copy was saved', reason, html, suggested, '');
    if (got === null) return null;
    st_copies.set(now, got);
    return { ok: true, message: 'The copy could not be written to a file: ' + reason + '. It was downloaded instead, as ' + st_dlName(got) + '. This page still saves to “'
      + st_pageName() + '”.' };
  };
  if (typeof window.showSaveFilePicker !== 'function') {
    const got = SP.download(suggested, html, 'text/html');
    st_copies.set(now, got);
    return { ok: true, message: 'A copy was downloaded as ' + st_dlName(got) + '. This page still saves to “' + st_pageName() + '”.' };
  }
  let h;
  try {
    h = await window.showSaveFilePicker({ suggestedName: suggested,
      types: [{ description: 'APEX (a new file)', accept: { 'text/html': ['.html', '.htm'] } }] });
  } catch (e) {
    if (st_abortish(e)) return { ok: false, message: 'No copy was saved: no file name was given.' };
    const why = 'the file window could not open (' + st_err(e) + ')';
    return dl(why) || { ok: false, message: 'No copy was saved: ' + why + '.' };
  }
  const cname = h.name || suggested;
  try { await st_write(h, html); }
  catch (e) {
    const why = '“' + cname + '” could not be written (' + st_err(e) + ')';
    return dl(why) || { ok: false, message: 'No copy was saved: ' + why + '.' };
  }
  st_copies.set(now, cname);
  // a copy written over this page's own file IS a save of it; anywhere else, this page's own file still lacks the work
  let own = false;
  if (st_handle && typeof h.isSameEntry === 'function') { try { own = await h.isSameEntry(st_handle); } catch (e) { own = false; } }
  if (own) { st_saved(now, gen, st_handle); return { ok: true, message: 'Saved to “' + cname + '” (this page’s own file).' }; }
  // Before the first Save this page holds no handle to its own file, so a copy given its file's name cannot be told from
  // a file of that name in another folder. It said "which does not have this work yet" of a file that had it (review
  // SEAM-5, DL-5, BP-7). It is never taken for the page's own on its name alone (marked saved, the page would let the tab
  // close while its real file lacked the work): the message says what is known, and Save no longer calls it someone else's.
  const pn = st_pageNameKnown();
  if (!st_handle && pn && st_sameName(cname, pn)) {
    return { ok: true, message: 'Saved a copy as “' + cname + '”, the name of this page’s own file. If it IS that file, it now has this work; '
      + 'this page cannot tell, so it still counts the work as unsaved. Save, and pick “' + pn + '”, to make sure: it will not ask about this copy.' };
  }
  return { ok: true, message: 'Saved a copy as “' + cname + '”. This page still saves to “' + st_pageName() + '”'
    + (st_dirty ? ', which does not have this work yet: use Save for that.' : '.') };
}
