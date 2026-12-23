// §33 PUBLISH SPEND PLAN (Brad, 16 and 17 Nov 2026). PDFs "that can be pushed out for each appropriation and each PMO by
// appropriation", laid out like his Consolidated Template: per CCaR record a title, a description, its award dates and a
// row per service of Required, Approved, Obligated, Remaining and Delta. His rules, in his words:
//   - Required "is tracked separately": "the delta between what's in the spend plan and what's on our unfunded list becomes
//     the total requirement value". So Required = Approved + the unfunded list's amount, Delta = Approved - Required.
//   - Approved is the "CCaR amount in plan event"; Obligated is the rows CCaR marks Actual Execution, as everywhere in APEX.
//   - One requirement is one CCaR record (its CCaR number).
//   - "Primes should still sit in a Prime Contracts section first": the Special CCaRs of Settings.
//   - A consolidated plan per appropriation with each fiscal year its own section; a plan per PMO holding only that PMO's
//     data; the stoplight at the front of each, "filtered to what's being presented", one only for a PMO.
//   - An unfunded line whose CCaR record has no plan event still appears (Approved $0), and each file ends with the
//     unfunded list "filtered to what that spend plan file is presenting".
// Three parts, each pure (nothing here reads the page, a clock or the store):
//   SP.readUfr(workbook, fileName)        the UFR tracker workbook -> its lines (§33.1)
//   SP.publishData(model, ufr, pub, opts) every document's figures (§33.2, §33.3)
//   SP.publishPages(doc, ctx)             a document's pages, as SP.pdfBytes draws them (§33.4)
// The model given is one built with every switch on: a published plan with a service switched off on somebody's screen
// would be a smaller plan with nothing on it saying so.

const PB_NSVC = SP.SERVICES.length;                    // 6, and index 6 is money no service column carries
const PB_SVC_LABEL = Object.freeze(['USAF', 'USAF ANG', 'USAF AFRC', 'USMC (F-35B)', 'USMC (F-35C)', 'USN', 'Service not identified']);
const PB_PRIME = 'Prime Contracts';
function pb_zeros() { return new Array(PB_NSVC + 1).fill(0); }
function pb_cmp(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
function pb_tally(map, s) { map.set(s, (map.get(s) || 0) + 1); }
// the spelling most rows use; a tie goes to the one that sorts first, so two people publishing the same data get the same title
function pb_major(map, blank) {
  let best = null, n = -1;
  for (const [s, c] of map) if (s !== '' && (c > n || (c === n && s < best))) { best = s; n = c; }
  return best === null ? blank : best;
}
function pb_txt(v) { return v === null || v === undefined ? '' : String(v).replace(/\s+/g, ' ').trim(); }
const PB_AP_LONG = Object.freeze({ om: 'Operations & Maintenance', ff: 'Full Fund', sp: 'Initial Spares', opn: 'Other Procurement, Navy (OPN)' });
// §33.9 THE COLOUR DOWN THE LEFT SIDE (Brad, 17 Nov 2026: "Let's vary the Prime Contract and PMO colors on the left side.
// Let's keep them uniform or standardized across all versions"). Prime Contracts has its own colour and each PMO has its
// own, the same in every document and every time: a PMO's is fixed by its place in the tool's own list of PMOs, never by
// which PMOs happen to be in the plan, so Propulsion is the same colour in the O&M plan, in its own plan and next year. A
// PMO the tool does not know takes one of four further colours by its name, so it too is the same wherever it is printed.
// Every colour is light enough for the black label on it to read (each clears 7:1 against black).
const PB_PRIME_COLOR = '#8EAADB';                       // the header band's blue: the primes lead the plan
const PB_PMO_COLORS = Object.freeze(['#B9D7B0', '#EBD79B', '#CDBFE3', '#A8D5D3', '#F0C2A6', '#E9B9C4', '#C9D29B']);   // in SP.PMO_ORDER's order
const PB_OTHER_COLORS = Object.freeze(['#D3D7DC', '#D9C9B4', '#BFD0E6', '#DADFB6']);
SP.publishColor = function publishColor(pmoKey, prime) {
  if (prime) return PB_PRIME_COLOR;
  const k = SP.normKey(pmoKey), i = SP.PMO_ORDER.findIndex(n => SP.normKey(n) === k);
  if (i >= 0) return PB_PMO_COLORS[i % PB_PMO_COLORS.length];
  let h = 0;
  for (let j = 0; j < k.length; j++) h = (h * 31 + k.charCodeAt(j)) % 9973;
  return PB_OTHER_COLORS[h % PB_OTHER_COLORS.length];
};

// ---------------------------------------------------------------------------------------------------------------
// §33.1 THE UNFUNDED LIST. The UFR tracker is one workbook per fiscal year with a tab per appropriation (O&M, Full Fund,
// Initial Spares, OPN); every other tab (SUMMARY, VISUALS, MASTER...) is left alone. Read by its TITLES, never by position:
// the heading row is on row 8 of one tab and row 9 of the others, and O&M alone has ANG and AFRC columns.
//   -> { ok: true, fy, unit, name, tabs: [{ap, sheet, lines, cents}], lines: [...], notes: [text], ignored: [sheet names] }
//    | { ok: false, why }
//   a line: { ap, fy, sheet, row, rank, title, pmo, ccar, cents: [7], total, status, exec, sfcb }
// Amounts are in the unit the Total Amount heading names ($K on Brad's tracker), turned into whole cents.
// A file is taken whole or not at all: a tracker read with one tab missing would understate every Required on it.
// ---------------------------------------------------------------------------------------------------------------
const PB_UFR_TITLE = /FY\s*(\d{4})\s+UNFUNDED\s+REQUIREMENTS/i;
const PB_UFR_COLS = Object.freeze([['usaf', 0], ['ang', 1], ['afrc', 2], ['stovl', 3], ['usmc cv', 4], ['usn cv', 5]]);
function pb_hkey(v) { return pb_txt(v).toLowerCase(); }
function pb_ufrAp(sheetName, title) {
  const n = pb_hkey(sheetName), t = pb_hkey(title);
  if (n === 'o&m' || n === 'om') return 'om';
  if (n === 'full fund' || n === 'ff') return 'ff';
  if (n === 'initial spares' || n === 'spares') return 'sp';
  if (n === 'opn') return 'opn';
  if (/operations\s*&\s*maintenance|\(o&m\)/.test(t)) return 'om';
  if (/full fund/.test(t)) return 'ff';
  if (/initial spares/.test(t)) return 'sp';
  if (/\(opn\)|other procurement/.test(t)) return 'opn';
  return null;
}
// a cell -> whole cents of `unit` dollars; null when it holds something that is not an amount
function pb_ufrAmt(v, unit) {
  if (v === null || v === undefined || v === '') return 0;
  let n;
  if (typeof v === 'number') n = v;
  else {
    let t = String(v).trim().replace(/^−/, '-');
    if (t === '' || t === '-' || t === '–' || t === '—') return 0;
    let neg = false;
    if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1); }
    t = t.replace(/[$,\s]/g, '');
    if (!/^-?(\d+\.?\d*|\.\d+)$/.test(t)) return null;
    n = Number(t) * (neg ? -1 : 1);
  }
  if (!isFinite(n)) return null;
  const c = Math.round(Number((n * unit * 100).toPrecision(15)));
  return Number.isSafeInteger(c) ? (c === 0 ? 0 : c) : null;
}
function pb_usdText(c) { return SP.fmtUsd(c); }
SP.readUfr = function readUfr(wb, fileName) {
  const sheets = wb && Array.isArray(wb.sheets) ? wb.sheets : null;
  if (!sheets) return { ok: false, why: 'it is not a workbook this page can read' };
  const tabs = [], lines = [], notes = [], ignored = [];
  let fy = null, unitAll = null;
  for (const sh of sheets) {
    const rows = Array.isArray(sh.rows) ? sh.rows : [];
    const rno = i => (Array.isArray(sh.rowNo) && sh.rowNo[i]) || i + 1;
    // the title line: within the first six rows, a cell that says FY#### UNFUNDED REQUIREMENTS
    let title = '', tfy = null;
    for (let i = 0; i < Math.min(rows.length, 6) && tfy === null; i++) {
      for (const c of rows[i]) { const m = PB_UFR_TITLE.exec(pb_txt(c)); if (m) { tfy = Number(m[1]); title = pb_txt(c); break; } }
    }
    const ap = pb_ufrAp(sh.name, title);
    if (tfy === null || !ap) { ignored.push(String(sh.name)); continue; }
    // the heading row: the first, within thirty rows, that names both a Requirement Title and a CCaR Record
    let hi = -1;
    for (let i = 0; i < Math.min(rows.length, 30); i++) {
      const ks = rows[i].map(pb_hkey);
      if (ks.includes('requirement title') && ks.includes('ccar record')) { hi = i; break; }
    }
    const where = 'the “' + sh.name + '” tab';
    if (hi < 0) return { ok: false, why: where + ' is titled as a UFR tracker but has no heading row naming Requirement Title and CCaR Record' };
    if (tabs.some(t => t.ap === ap)) return { ok: false, why: 'two tabs are for ' + SP.apLabel(ap) + ' (“' + tabs.find(t => t.ap === ap).sheet + '” and “' + sh.name + '”)' };
    if (fy !== null && tfy !== fy) return { ok: false, why: 'its tabs are for different fiscal years (' + SP.fyText(fy) + ' and ' + SP.fyText(tfy) + '): load one tracker per fiscal year' };
    fy = tfy;
    const head = rows[hi].map(pb_hkey), col = {};
    head.forEach((k, i) => {
      const put = name => { if (col[name] === undefined) col[name] = i; };
      if (k === 'rank') put('rank');
      else if (k === 'requirement title') put('title');
      else if (k === 'pmo') put('pmo');
      else if (k === 'ccar record') put('ccar');
      else if (k.startsWith('total amount')) put('total');
      else if (k === 'funding status') put('status');
      else if (k.startsWith('exec ready')) put('exec');
      else if (k === 'sfcb action') put('sfcb');
      else for (const [h, si] of PB_UFR_COLS) if (k === h) put('s' + si);
    });
    const svcCols = PB_UFR_COLS.filter(([, si]) => col['s' + si] !== undefined);
    if (col.pmo === undefined) return { ok: false, why: where + ' has no PMO column' };
    if (!svcCols.length) return { ok: false, why: where + ' has no service column (USAF, ANG, AFRC, STOVL, USMC CV, USN CV)' };
    // the unit: what the Total Amount heading says, else what the rows above the headings say of their own figures
    const unitOf = s => /\(\s*\$\s*k\s*\)/i.test(s) ? 1000 : /\(\s*\$\s*m\s*\)/i.test(s) ? 1000000 : null;
    let unit = col.total !== undefined ? unitOf(pb_txt(rows[hi][col.total])) : null;
    for (let i = 0; i < hi && unit === null; i++) for (const c of rows[i]) { const u = unitOf(pb_txt(c)); if (u) { unit = u; break; } }
    if (unit === null) unit = 1;
    if (unitAll !== null && unit !== unitAll) return { ok: false, why: 'its tabs give their amounts in different units' };
    unitAll = unit;
    let n = 0, sum = 0, end = -1;
    for (let i = hi + 1; i < rows.length; i++) {
      const r = rows[i];
      if (r.slice(0, 4).some(c => /^totals?$/.test(pb_hkey(c)))) { end = i; break; }
      const cell = k => (col[k] === undefined ? '' : r[col[k]]);
      const title2 = pb_txt(cell('title')), ccar = pb_txt(cell('ccar'));
      const cents = pb_zeros();
      let bad = null, any = false;
      for (const [h, si] of svcCols) {
        const a = pb_ufrAmt(cell('s' + si), unit);
        if (a === null) { bad = bad || h.toUpperCase(); continue; }
        cents[si] = a; if (a !== 0) any = true;
      }
      const tot = col.total === undefined ? 0 : pb_ufrAmt(cell('total'), unit);
      if (tot === null) bad = bad || 'Total Amount';
      if (!title2 && !ccar && !any && !tot && !bad) continue;                       // an empty row of the table
      const at = sh.name + ' row ' + rno(i);
      if (bad) notes.push(at + ': the ' + bad + ' cell is not an amount; it is counted as $0.');
      let svcSum = 0;
      for (const c of cents) svcSum += c;
      if (svcSum === 0 && tot) {
        cents[PB_NSVC] = tot; svcSum = tot;
        notes.push(at + ': ' + pb_usdText(tot) + ' is in Total Amount with nothing under any service; it is shown as “' + PB_SVC_LABEL[PB_NSVC] + '”.');
      } else if (tot && tot !== svcSum) {
        notes.push(at + ': the services add to ' + pb_usdText(svcSum) + ', its Total Amount says ' + pb_usdText(tot) + '; the services are used.');
      }
      if (!ccar) notes.push(at + ' (“' + (title2 || 'no title') + '”) has no CCaR Record: it is listed by its title and cannot be matched to the spend plan.');
      lines.push({ ap, fy: tfy, sheet: String(sh.name), row: rno(i), rank: pb_txt(cell('rank')), title: title2, pmo: pb_txt(cell('pmo')), ccar,
        cents, total: svcSum, status: pb_txt(cell('status')), exec: pb_txt(cell('exec')), sfcb: pb_txt(cell('sfcb')) });
      n++; sum += svcSum;
    }
    if (end >= 0 && col.total !== undefined) {
      const t = pb_ufrAmt(rows[end][col.total], unit);
      if (t !== null && t !== 0 && t !== sum) notes.push(sh.name + ': its TOTALS row says ' + pb_usdText(t) + ', its lines add to ' + pb_usdText(sum) + '.');
    }
    tabs.push({ ap, sheet: String(sh.name), lines: n, cents: sum });
  }
  if (!tabs.length) return { ok: false, why: 'no tab in it is a UFR tracker tab (a title reading “FY#### UNFUNDED REQUIREMENTS (UFR) TRACKER” over an appropriation’s table)' };
  tabs.sort((a, b) => SP.APS.findIndex(x => x.id === a.ap) - SP.APS.findIndex(x => x.id === b.ap));
  return { ok: true, fy, unit: unitAll, name: String(fileName || ''), tabs, lines, notes, ignored };
};

// ---------------------------------------------------------------------------------------------------------------
// §33.2 THE DOCUMENTS' FIGURES.
//   M     a model built with every switch on
//   ufr   the saved unfunded lists, { '<fy>': {fy, lines, ...} }, or nothing
//   pub   { desc: { <CCaR number, normKey> : text } }
//   opts  { fys: [years] }  the fiscal years to publish; absent: every year the model or the unfunded lists hold
//   -> { fys, allFys, docs: [doc], records: [{key, ccar, title, desc, n}], flags: [text], ufrSkipped: [{fy, ap, n}] }
//   doc: { id, kind: 'ap'|'pmo', ap, pmoKey, label, code, file, stoplight: {rows, total, pmoRows},
//          sections: [{ap, apLabel, fy, total: Fig, groups: [{label, prime, records: [Rec]}], n}],
//          ufr: [line + {pmoLabel}], nRecords, missing: n }
//   Rec: { key, ccar, title, desc (the one typed, or ''), events: [its plan events' titles, in date order], dates: [text, each a month 'Dec-2025', in order, then 'No date'], svc: [Fig x 6 or 7], total: Fig, ufrOnly }
//   Fig: { required, approved, obligated, remaining, delta }   whole cents
// A record is a CCaR number inside an appropriation, a fiscal year and a PMO; under Prime Contracts in an appropriation's
// document it is the CCaR number over every PMO, as the Award calendar's one line is (§22).
// ---------------------------------------------------------------------------------------------------------------
function pb_fig(app, obl, ufr) { return { required: app + ufr, approved: app, obligated: obl, remaining: app - obl, delta: -ufr }; }
function pb_dateWords(iso) { return SP.dayWords(String(iso || '')); }
// AN AWARD DATE IS ITS MONTH (Brad, 17 Nov 2026: "let's just do the format of mmm-yyyy. I'd like to leave out the actual day
// … this will help negate any issues with having multiple days within the month"). 'YYYY-MM' -> 'Dec-2025'; a record's plan
// events of one month are one entry.
// §120 a service's place in a row of figures; one not in SP.SERVICES goes in the last place, PB_NSVC (the SRRB view and the CR
// cash needs each had their own copy)
function pb_svcAt(name) { const i = SP.SERVICES.indexOf(name); return i < 0 ? PB_NSVC : i; }
function pb_fileSafe(s) { return String(s).replace(/[\\/:*?"<>|\u0000-\u001F]+/g, '-').replace(/\s+/g, ' ').trim(); }

// the one PMO a short form names (§40), or undefined: "PROP" is Propulsion (PP), "Training" is Training Systems (TSS).
// The words of a PMO's name, without its code in brackets; a word such as "Systems", in three names, names none.
// §94 the tracker's word for PSM's money, and PSM's code, as a tracker line reading "PSM" is looked up
const PB_SUST = SP.normKey('Sustainment');
const PB_PSM_CODE = SP.normKey(SP.pmoCode(SP.PMO_ORDER.find(n => SP.pmoCode(n) === 'PSM') || 'Product Support Management (PSM)'));
function pb_pmoShort(text, keys, labels) {
  const t = String(text || '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').trim().split(/\s+/).filter(x => x && !/^(pmo|office|team|program|ipt)$/.test(x));
  if (!t.length || t[0].length < 3) return undefined;
  const hit = [];
  for (const k of keys) {
    const w = String(labels.get(k) || '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').trim().split(/\s+/).filter(Boolean);
    // every word given begins, or is begun by, a word of the name, in the name's order
    let at = 0, ok = true;
    for (const x of t) {
      let f = -1;
      for (let i = at; i < w.length; i++) if (w[i].startsWith(x) || (w[i].length >= 4 && x.startsWith(w[i]))) { f = i; break; }
      if (f < 0) { ok = false; break; }
      at = f + 1;
    }
    if (ok) hit.push(k);
  }
  return hit.length === 1 ? hit[0] : undefined;
}
function pb_publishWork(M, ufr, pub, opts) {
  const special = new Set(Array.isArray(M.special) ? M.special : []);
  const NODATE = SP.COL_IDS.indexOf('nodate');
  const desc = pub && pub.desc && typeof pub.desc === 'object' ? pub.desc : {};
  const descOf = k => (k && Object.prototype.hasOwnProperty.call(desc, k) && typeof desc[k] === 'string' ? desc[k] : '');
  // the PMOs: the model's, in its order, then any the tool knows by name, so "AV" on the tracker is Air Vehicle (AV)
  const pmoLabel = new Map(), pmoOrder = [], byName = new Map();
  const addPmo = (key, label) => {
    if (!pmoLabel.has(key)) { pmoLabel.set(key, label); pmoOrder.push(key); }
    if (!byName.has(SP.normKey(label))) byName.set(SP.normKey(label), key);
    const code = SP.normKey(SP.pmoCode(label));
    if (code && !byName.has(code)) byName.set(code, key);
  };
  for (const p of M.pmos || []) addPmo(p.key, p.label);
  for (const name of SP.PMO_ORDER) addPmo(SP.normKey(name), name);
  const leftOut = new Set(typeof SP.leftOutOf === 'function' ? SP.leftOutOf(opts && opts.settings) : []);
  const ufrLines = [];
  for (const k of Object.keys(ufr && typeof ufr === 'object' ? ufr : {}).sort()) {
    const f = ufr[k];
    if (f && Array.isArray(f.lines)) for (const l of f.lines) ufrLines.push(l);
  }
  const allFys = [...new Set((M.blocks || []).map(b => b.fy).concat(ufrLines.filter(l => l.fy >= M.firstFY).map(l => l.fy)))].sort((a, b) => a - b);
  const want = opts && Array.isArray(opts.fys) ? new Set(opts.fys.map(Number)) : null;
  const fys = allFys.filter(y => !want || want.has(y));
  const fySet = new Set(fys);

  // every counted row into its atom: appropriation, fiscal year, PMO, CCaR number (a row with no number goes by its title)
  const atoms = new Map();
  const atom = (ap, fy, pmoKey, ccarKey, titleKey) => {
    const rk = ccarKey !== '' ? ccarKey : '\u0001' + titleKey;
    const k = ap + '|' + fy + '|' + pmoKey + '|' + rk;
    let a = atoms.get(k);
    if (!a) atoms.set(k, (a = { k, ap, fy, pmoKey, rk, ccarKey, title: new Map(), ccar: new Map(), app: pb_zeros(), obl: pb_zeros(), ufr: pb_zeros(),
      dates: new Set(), nodate: false, rows: 0, pes: new Map(), ufrLines: [], ufrTitle: '', ufrCcar: '' }));
    return a;
  };
  for (const b of M.blocks || []) {
    if (!fySet.has(b.fy)) continue;
    for (const r of b.rows || []) {
      const d = r.d, a = atom(b.ap, b.fy, d.k.pmo, d.k.ccar, d.k.title);
      pb_tally(a.title, pb_txt(d.title)); pb_tally(a.ccar, pb_txt(d.ccar));
      let si = SP.SERVICES.indexOf(d.svc);
      if (si < 0) si = PB_NSVC;
      a.app[si] += r.cents;
      if (d.status === 'exec') a.obl[si] += r.cents;
      if (r.col !== NODATE && typeof d.date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(d.date)) a.dates.add(d.date.slice(0, 7));
      else a.nodate = true;
      // its plan events, each with its spellings and its earliest date: the description a record prints by default (§33.10)
      { let e = a.pes.get(d.k.pe); if (!e) a.pes.set(d.k.pe, (e = { sp: new Map(), first: '' }));
        pb_tally(e.sp, pb_txt(d.pe));
        const dt = r.col !== NODATE && typeof d.date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(d.date) ? d.date.slice(0, 10) : '';
        if (dt && (e.first === '' || dt < e.first)) e.first = dt; }
      a.rows++;
    }
  }
  // the PMO each CCaR number sits under in the plan, per appropriation: what a line with an unknown PMO is placed by
  const planPmo = new Map();
  for (const a of atoms.values()) {
    if (a.ccarKey === '') continue;
    const k = a.ap + '|' + a.ccarKey;
    if (!planPmo.has(k)) planPmo.set(k, new Set());
    planPmo.get(k).add(a.pmoKey);
  }
  const flags = [], skipped = new Map(), ufrKept = [], looseSaid = new Set();
  for (const l of ufrLines) {
    if (l.fy < M.firstFY || leftOut.has(l.ap + '|' + l.fy) || !fySet.has(l.fy)) {
      if (l.fy < M.firstFY || leftOut.has(l.ap + '|' + l.fy)) {
        const k = l.ap + '|' + l.fy;
        skipped.set(k, (skipped.get(k) || 0) + 1);
      }
      continue;
    }
    const ccarKey = SP.normKey(l.ccar), where = SP.apLabel(l.ap) + ' ' + SP.fyText(l.fy) + ' “' + (l.title || '(no title)') + '”' + (l.ccar ? ' (CCaR ' + l.ccar + ')' : '');
    const inPlan = planPmo.get(l.ap + '|' + ccarKey);
    // §94 SUSTAINMENT IS PSM (Brad, 12 Dec 2026: "anything that is listed as Sustainment for the PMO belongs to PSM"; "It's
    // only affected by the UFR upload right now. Stick with the exact spelling. They should keep their sub PMO"). A tracker
    // line whose PMO is the word Sustainment, in any case, is PSM's, found as a tracker line reading "PSM" is; before every
    // other rule, so the plan's own PMO for its record does not move it (the note below names a difference). Another
    // spelling keeps the rules after it. A Mandatory line's PMO is the pull's, not the tracker's, so it is left alone.
    const sust = !l.mand && SP.normKey(l.pmo) === PB_SUST && byName.has(PB_PSM_CODE);
    let pk = sust ? byName.get(PB_PSM_CODE) : byName.get(SP.normKey(l.pmo));
    if (pk === undefined && l.pmo) { const c = SP.normKey(SP.pmoCode(l.pmo)); if (c && byName.has(c)) pk = byName.get(c); }
    // A SHORT FORM OF A PMO'S NAME. Brad, 19 Nov 2026: a tracker line whose PMO read "PROP" was listed in a block of its
    // own at the end, not with Propulsion. A name that is neither a PMO's name nor its code is read as the one PMO a word
    // of whose name it begins (three letters or more), or whose name's word it begins with; two that fit is no match.
    let loose = false;
    if (pk === undefined && l.pmo) { const g = pb_pmoShort(l.pmo, pmoOrder, pmoLabel); if (g !== undefined) { pk = g; loose = true; } }
    // §52/§55 a Mandatory line's PMO is the pull's own: in a Discretionary PDF a PMO with Mandatory money alone is not in the
    // model, and is named as the pull names it, never flagged as one APEX does not know
    if (l.mand) {
      if (pk === undefined) { pk = SP.normKey(l.pmo); addPmo(pk, l.pmo || '(no PMO)'); }
    } else if (pk === undefined) {
      if (inPlan && inPlan.size === 1) {
        pk = [...inPlan][0];
        flags.push(where + ': its PMO “' + l.pmo + '” is not one APEX knows; it is placed under ' + pmoLabel.get(pk) + ', where the spend plan has that CCaR record.');
      } else {
        pk = SP.normKey(l.pmo);
        addPmo(pk, l.pmo || '(no PMO)');
        flags.push(where + ': its PMO “' + (l.pmo || '') + '” is not one APEX knows; it is listed under that name.');
      }
    } else if (loose && inPlan && inPlan.size === 1 && !inPlan.has(pk)) {
      // the plan knows better than a short form: the record is where the plan has it
      const was = pk; pk = [...inPlan][0]; loose = false;
      flags.push(where + ': its PMO “' + l.pmo + '” reads as ' + pmoLabel.get(was) + ', but the spend plan has that CCaR record under ' + pmoLabel.get(pk) + '; it is placed there.');
    } else if (inPlan && !inPlan.has(pk)) {
      flags.push(where + ': the unfunded list says ' + pmoLabel.get(pk) + ', the spend plan has that CCaR record under '
        + [...inPlan].map(x => pmoLabel.get(x)).join(' and ') + '; the unfunded amount is placed under ' + pmoLabel.get(pk) + '.');
    }
    if (sust && !looseSaid.has(PB_SUST + '|' + pk)) {
      looseSaid.add(PB_SUST + '|' + pk);
      flags.push('The unfunded list’s PMO “' + l.pmo + '” is read as ' + pmoLabel.get(pk) + ': Sustainment is PSM.');
    }
    if (!l.mand && loose && !looseSaid.has(SP.normKey(l.pmo) + '|' + pk)) {
      looseSaid.add(SP.normKey(l.pmo) + '|' + pk);
      flags.push('The unfunded list’s PMO “' + l.pmo + '” is read as ' + pmoLabel.get(pk) + '.');
    }
    // §63 (Brad, 25 Nov 2026: "I also need the mandatory amounts to be included in the requirement totals on each line item,
    // so that the unfundeds are also visible in the spend plan itself just like the manual imports. If a record is already
    // listed, the mandatory amounts should feed into that line's requirement totals.") A Mandatory plan event listed as
    // unfunded (the Discretionary download, §55: its body is the Discretionary money alone) goes into its CCaR record as a
    // tracker line does: Required = Approved + its amount, Delta = -its amount, by service. So the section's totals at the
    // top right count it, and the unfunded list at the end adds to the deltas above it. A record with no Discretionary money
    // is a line of its own with Approved $0, named by its CCaR record's title, its plan events its description; no flag,
    // since that is what a Mandatory line is.
    const a = atom(l.ap, l.fy, pk, ccarKey, SP.normKey(l.mand ? (l.record || l.title) : l.title));
    for (let i = 0; i <= PB_NSVC; i++) a.ufr[i] += l.cents[i] || 0;
    if (!a.ufrTitle) { a.ufrTitle = l.mand ? (l.record || l.title) : l.title; a.ufrCcar = l.ccar; }
    for (const p of l.both && Array.isArray(l.parts) ? l.parts : []) { const ek = 'mand\u0001' + SP.normKey(p.title); let e = a.pes.get(ek); if (!e) a.pes.set(ek, (e = { sp: new Map(), first: '' })); pb_tally(e.sp, pb_txt(p.title)); }
    if (l.mand) { const ek = 'mand\u0001' + SP.normKey(l.title); let e = a.pes.get(ek); if (!e) a.pes.set(ek, (e = { sp: new Map(), first: '' })); pb_tally(e.sp, pb_txt(l.title)); }
    const line = Object.assign({}, l, { pmoKey: pk, pmoLabel: pmoLabel.get(pk) });
    a.ufrLines.push(line); ufrKept.push(line);
    if (!l.mand && !a.rows && !a.flagged) { a.flagged = true; flags.push(where + ': no plan event in the spend plan carries that CCaR record; it is shown with Approved $0.'); }
  }
  const ufrSkipped = [...skipped].map(([k, n]) => { const i = k.indexOf('|'); return { ap: k.slice(0, i), fy: Number(k.slice(i + 1)), n }; });

  // records out of atoms. `merge` joins atoms of several PMOs (a prime in an appropriation's document)
  const record = list => {
    const title = new Map(), ccar = new Map(), dates = new Set(), app = pb_zeros(), obl = pb_zeros(), uf = pb_zeros(), pes = new Map();
    let nodate = false, rows = 0, ufrTitle = '', ufrCcar = '';
    for (const a of list) {
      for (const [s, c] of a.title) title.set(s, (title.get(s) || 0) + c);
      for (const [s, c] of a.ccar) ccar.set(s, (ccar.get(s) || 0) + c);
      for (const d of a.dates) dates.add(d);
      for (const [k, e] of a.pes) {
        let q = pes.get(k); if (!q) pes.set(k, (q = { sp: new Map(), first: '' }));
        for (const [sp, c] of e.sp) q.sp.set(sp, (q.sp.get(sp) || 0) + c);
        if (e.first && (q.first === '' || e.first < q.first)) q.first = e.first;
      }
      for (let i = 0; i <= PB_NSVC; i++) { app[i] += a.app[i]; obl[i] += a.obl[i]; uf[i] += a.ufr[i]; }
      nodate = nodate || a.nodate; rows += a.rows;
      if (!ufrTitle) { ufrTitle = a.ufrTitle; ufrCcar = a.ufrCcar; }
    }
    const unknown = app[PB_NSVC] !== 0 || obl[PB_NSVC] !== 0 || uf[PB_NSVC] !== 0;
    const n = unknown ? PB_NSVC + 1 : PB_NSVC, svc = [];
    let A = 0, O = 0, U = 0;
    for (let i = 0; i < n; i++) { svc.push(pb_fig(app[i], obl[i], uf[i])); A += app[i]; O += obl[i]; U += uf[i]; }
    const ck = list[0].ccarKey;
    const dl = [...dates].sort().map(ym => SP.ymWords(ym, '-'));
    if (nodate && rows) dl.push('No date');
    // the plan events' titles, in the order they fall (the earliest date of each; one with no date last), then by name
    const events = [...pes.values()].map(e => ({ name: pb_major(e.sp, '(no plan event)'), first: e.first }))
      .sort((x, y) => (x.first === '') - (y.first === '') || pb_cmp(x.first, y.first) || pb_cmp(SP.normKey(x.name), SP.normKey(y.name))).map(e => e.name);
    return { key: ck, ccar: pb_major(ccar, ufrCcar || ''), title: pb_major(title, ufrTitle || '(no title)'), desc: descOf(ck), events, dates: dl,
      svc, total: pb_fig(A, O, U), ufrOnly: rows === 0, special: special.has(ck) && ck !== '' };
  };
  const recSort = (x, y) => pb_cmp(SP.normKey(x.title), SP.normKey(y.title)) || pb_cmp(x.key, y.key);
  const sumFig = recs => {
    const n = recs.some(r => r.svc.length > PB_NSVC) ? PB_NSVC + 1 : PB_NSVC, svc = [];
    for (let i = 0; i < n; i++) svc.push(pb_fig(0, 0, 0));
    const tot = pb_fig(0, 0, 0), add = (t, f) => { for (const k of ['required', 'approved', 'obligated', 'remaining', 'delta']) t[k] += f[k]; };
    for (const r of recs) { r.svc.forEach((f, i) => add(svc[i], f)); add(tot, r.total); }
    return { svc, total: tot };
  };
  // one section: the atoms of an appropriation and fiscal year, either every PMO's (pmoKey null) or one PMO's
  const section = (ap, fy, pmoKey) => {
    const mine = [...atoms.values()].filter(a => a.ap === ap && a.fy === fy && (pmoKey === null || a.pmoKey === pmoKey));
    if (!mine.length) return null;
    const groups = [];
    const primes = new Map();
    for (const a of mine) if (a.ccarKey !== '' && special.has(a.ccarKey)) { if (!primes.has(a.ccarKey)) primes.set(a.ccarKey, []); primes.get(a.ccarKey).push(a); }
    if (primes.size) groups.push({ label: PB_PRIME, prime: true, color: SP.publishColor('', true), records: [...primes.values()].map(record).sort(recSort) });
    for (const pk of pmoOrder) {
      const rest = mine.filter(a => a.pmoKey === pk && !(a.ccarKey !== '' && special.has(a.ccarKey)));
      if (rest.length) groups.push({ label: pmoLabel.get(pk), prime: false, pmoKey: pk, color: SP.publishColor(pk, false), records: rest.map(a => record([a])).sort(recSort) });
    }
    const all = groups.flatMap(g => g.records), s = sumFig(all);
    return { ap, apLabel: SP.apLabel(ap), fy, groups, total: s.total, svc: s.svc, n: all.length, ufrOnly: all.filter(r => r.ufrOnly).length };
  };
  const ufrSort = (x, y) => SP.APS.findIndex(a => a.id === x.ap) - SP.APS.findIndex(a => a.id === y.ap) || x.fy - y.fy
    || (Number(x.rank) || 1e9) - (Number(y.rank) || 1e9) || pb_cmp(SP.normKey(x.title), SP.normKey(y.title)) || x.row - y.row;
  const stopTotal = rows => {
    const t = { approved: 0, authorized: 0, obligated: 0, unobligated: 0 };
    for (const r of rows) { t.approved += r.approved; t.authorized += r.authorized; t.obligated += r.obligated; t.unobligated += r.unobligated; }
    t.oblPct = t.approved !== 0 ? t.obligated / t.approved : null;
    return t;
  };
  const docs = [], names = new Set();
  const finish = d => {
    d.nRecords = d.sections.reduce((n, s) => n + s.n, 0);
    const seen = new Set(); let missing = 0;
    for (const s of d.sections) for (const g of s.groups) for (const r of g.records) {
      if (r.key === '' || seen.has(r.key)) continue;
      seen.add(r.key); if (!r.desc) missing++;
    }
    d.missing = missing; d.nDesc = seen.size;
    let f = pb_fileSafe(d.file), i = 2;
    while (names.has(f.toLowerCase())) f = pb_fileSafe(d.file) + ' (' + (i++) + ')';
    names.add(f.toLowerCase()); d.file = f + '.pdf';
    // §55 a Discretionary PDF of an appropriation or PMO whose money is all Mandatory still lists its Mandatory lines
    if (d.sections.length || d.ufr.some(l => l.mand)) docs.push(d);
  };
  for (const a of SP.APS) {
    const sections = fys.map(fy => section(a.id, fy, null)).filter(Boolean);
    const blocks = ((M.aps || []).find(x => x.ap === a.id) || { blocks: [] }).blocks.filter(b => fySet.has(b.fy));
    const pmoRows = [];
    for (const p of M.pmos || []) for (const r of p.rows) if (r.ap === a.id && fySet.has(r.fy)) pmoRows.push(Object.assign({ pmoLabel: p.label }, r));
    finish({ id: 'ap:' + a.id, kind: 'ap', ap: a.id, pmoKey: null, label: a.label, long: PB_AP_LONG[a.id] || a.label, code: a.label, file: 'APEX Spend Plan - ' + a.label,
      sections, stoplight: { rows: blocks, total: stopTotal(blocks), pmoRows },
      ufr: ufrKept.filter(l => l.ap === a.id).sort(ufrSort) });
  }
  for (const pk of pmoOrder) {
    const sections = [];
    for (const a of SP.APS) for (const fy of fys) { const s = section(a.id, fy, pk); if (s) sections.push(s); }
    if (!sections.length && !ufrKept.some(l => l.mand && l.pmoKey === pk)) continue;
    const p = (M.pmos || []).find(x => x.key === pk);
    const rows = p ? p.rows.filter(r => fySet.has(r.fy)).slice().sort((x, y) => SP.APS.findIndex(a => a.id === x.ap) - SP.APS.findIndex(a => a.id === y.ap) || x.fy - y.fy) : [];
    const label = pmoLabel.get(pk), code = SP.pmoCode(label);
    finish({ id: 'pmo:' + pk, kind: 'pmo', ap: null, pmoKey: pk, label, long: label, code, file: 'APEX Spend Plan - PMO ' + (code || label),
      sections, stoplight: { rows, total: stopTotal(rows), pmoRows: [] },
      ufr: ufrKept.filter(l => l.pmoKey === pk).sort(ufrSort) });
  }
  // every CCaR record published, once, for the Descriptions list: by title, then number
  const recs = new Map();
  for (const d of docs) if (d.kind === 'ap') for (const s of d.sections) for (const g of s.groups) for (const r of g.records) {
    if (r.key === '') continue;
    const q = recs.get(r.key);
    if (!q) recs.set(r.key, { key: r.key, ccar: r.ccar, title: r.title, desc: r.desc, n: 1 }); else q.n++;
  }
  const records = [...recs.values()].sort((x, y) => pb_cmp(SP.normKey(x.title), SP.normKey(y.title)) || pb_cmp(x.key, y.key));
  return { fys, allFys, docs, records, flags, ufrSkipped, ufrLines: ufrKept.length };
}
// §112 (item 196): THE PUBLISH FIGURES ARE WORKED OUT ONCE FOR WHAT THEY READ. Publish, SFWG mode, the outlook's unfunded
// lists, the Unfunded view and Settings each asked for them on every draw, about 230 ms each with a pull 30 times the test
// pull's length, though nothing they read had moved. The answer is kept beside the model it was worked out from (a model is
// built afresh whenever the plan, a pull or a switch changes, and never changed after) and under everything else it reads,
// as text: the unfunded lists, the publishing settings, the years asked for and the settings. Any of them different is a
// different answer, worked out again; a wrong figure kept would be worse than a slow one, so nothing else decides. The last
// four answers are kept per model. The answer is read, never written, by every caller.
const PB_MEMO = new WeakMap();
SP.publishData = function publishData(M, ufr, pub, opts) {
  if (!M || typeof M !== 'object') return pb_publishWork(M, ufr, pub, opts);
  let key;
  try { key = JSON.stringify([ufr === undefined ? null : ufr, pub === undefined ? null : pub, opts && opts.fys !== undefined ? opts.fys : null, opts && opts.settings !== undefined ? opts.settings : null]); }
  catch (e) { return pb_publishWork(M, ufr, pub, opts); }
  let m = PB_MEMO.get(M);
  if (!m) { m = new Map(); PB_MEMO.set(M, m); }
  if (m.has(key)) return m.get(key);
  const D = pb_publishWork(M, ufr, pub, opts);
  if (m.size >= 4) m.delete(m.keys().next().value);
  m.set(key, D);
  return D;
};

// ---------------------------------------------------------------------------------------------------------------
// §33.4 THE PAGES. Letter, landscape, in points. Every page carries the CUI marking top and bottom, the document's name
// and "Page n of N". A record's block of service rows is never split across pages.
//   ctx: { program, fm: {om, ff, sp, opn: each appropriation's FM Lead}, asOfLabel, today ('YYYY-MM-DD'), dataDay ('YYYY-MM-DD': the oldest
//          CCaR pull's import day, or ''), uploaded (text), emblem (Uint8Array of a JPEG, or null),
//          bae (a BAE report is loaded), marks: {text for each mark printed}, ufrFiles: [{fy, name, day}] }
// Whole dollars, as the template prints them: each figure is rounded from its own exact cents, a total from its exact
// sum, so a total can differ by a dollar from the rounded figures above it. The stoplight page says so.
// ---------------------------------------------------------------------------------------------------------------
// THE PAGE IS USED TO ITS EDGES (Brad, 17 Nov 2026: "I want to maximize the landscape of each PDF"): a quarter-inch margin
// left and right, which is as close as an office printer prints, and the body runs down to the CUI line.
const PB = Object.freeze({ W: 792, H: 612, L: 18, R: 774, bodyEnd: 592, rowH: 9.5,
  // §123 Spotlight: the page-1 band in royal blue (white words over it read at 5.2:1 or better), the obligated bar and the
  // goal's magenta mark
  spot: '#1D4ED8', spotHi: '#4A7BE8', goal: '#DB2777', track: '#E6EBF3',
  band: '#8EAADB', deep: '#2A5BA8', rule: '#555555', soft: '#EEF1F5', head: '#CBD9E8', red: '#B00000', ink: '#000000', mut: '#444444',
  status: Object.freeze({ green: '#00B050', yellow: '#FFD700', red: '#C00000' }),
  statusInk: Object.freeze({ green: '#FFFFFF', yellow: '#000000', red: '#FFFFFF' }) });
// whole dollars: 123456789 cents -> '1,234,568'; negative in parentheses; zero '-'
SP.fmtWhole = function fmtWhole(cents) {
  if (typeof cents !== 'number' || !isFinite(cents)) return '';
  const d = Math.round(Math.abs(cents) / 100);
  if (d === 0) return '-';
  const s = String(d).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return cents < 0 ? '(' + s + ')' : s;
};
// a colour between two, t from 0 (the first) to 1 (the second)
function pb_mix(a, b, t) {
  const h = (c, i) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  return '#' + [0, 1, 2].map(i => Math.round(h(a, i) + (h(b, i) - h(a, i)) * t).toString(16).padStart(2, '0')).join('').toUpperCase();
}
function pb_isoWords(iso) { return pb_dateWords(iso) || String(iso || ''); }

// the plan event titles as a record's list prints them: where EVERY title begins with the same short tag and a dash
// ("OGC - CAD/PAD Shipping", "OGC - CAD/PAD Seat Cartridges"), the tag is left off each. One title that differs, or a
// title that is nothing but the tag, and they are printed as they are.
SP.publishEventNames = function publishEventNames(events) {
  const list = (events || []).map(e => String(e));
  const tag = e => { const m = /^\s*([A-Za-z0-9&/]{1,10})\s+-\s+(\S.*)$/.exec(e); return m ? [m[1].toLowerCase(), m[2].trim()] : null; };
  const t = list.map(tag);
  if (!list.length || t.some(x => !x) || t.some(x => x[0] !== t[0][0])) return list;
  return t.map(x => x[1]);
};
// §119 PULSE ON PAGE 1 OF EVERY SPEND PLAN PDF (Brad, 21 Dec 2026: "Let's also add the pulse to the first page of each of the
// spend plan PDFs and include the POCs chart as well. Only show the PMO specific ones on the PMO specific spend plans except add
// the roles for the ones I added individually ... Keep the original contents of the first page as well. I need all this to fit
// on the first page"; of three layouts drawn for him, "Go with option C"; on an appropriation's PDF, "That appropriation's").
// What one document prints from Pulse (ctx.pulse, ui_pubPulse's): the newest message and the next five dates, every role (on
// every PDF), and the contacts that are the document's own. An appropriation's PDF: that appropriation's column (its id, or a
// column named as the appropriation is) for every office, then its All PMOs lines. A PMO's PDF: that office's row alone (by its
// name, or the short name in its brackets), every column. Null when it has nothing to print: page 1 is then as it was.
const PB_PULSE_INK = Object.freeze(['#1546A8', '#2E7D32', '#BF360C', '#7B1FA2', '#00646D', '#C2185B']);
SP.publishPulseFor = function publishPulseFor(doc, pulse) {
  if (!pulse || typeof pulse !== 'object' || !doc) return null;
  const K = SP.normKey, A = v => (Array.isArray(v) ? v : []);
  const pk = c => (c && (pb_txt(c.n) || pb_txt(c.r) || pb_txt(c.e)) ? { n: pb_txt(c.n), r: pb_txt(c.r), e: pb_txt(c.e) } : null);
  const cols = A(pulse.cols), rows = A(pulse.rows);
  let pocs = null;
  if (doc.kind === 'ap') {
    const apL = K(SP.apLabel(doc.ap)), apLong = K(PB_AP_LONG[doc.ap] || SP.apLabel(doc.ap));
    let at = cols.findIndex(c => c && c.id === doc.ap);
    if (at < 0) at = cols.findIndex(c => c && (K(c.l) === apL || K(c.l) === apLong));
    const lines = [];
    if (at >= 0) for (const r of rows) {
      const c = r && r.c ? r.c[cols[at].id] : null;
      if (!r || (c && c.na)) continue;
      lines.push({ o: pb_txt(r.l), p: pk(c && c.p), a: pk(c && c.a) });
    }
    for (const x of A(pulse.all)) if (x && (K(x.l) === apL || K(x.l) === apLong)) { const p = pk(x.p), a = pk(x.a); if (p || a) lines.push({ o: 'All PMOs', p, a }); }
    if (lines.some(l => l.p || l.a)) pocs = { kind: 'ap', title: doc.label + ' points of contact, by PMO', ink: PB_PULSE_INK[(at < 0 ? 0 : at) % PB_PULSE_INK.length], lines };
  } else if (doc.kind === 'pmo') {
    const row = rows.find(r => r && K(r.l) === K(doc.label)) || (doc.code ? rows.find(r => r && /\(/.test(r.l) && K(SP.pmoCode(r.l)) === K(doc.code)) : null);
    if (row) {
      const cs = cols.map((c, i) => { const v = row.c ? row.c[c.id] : null; return v && v.na ? null : { l: pb_txt(c.l), ink: PB_PULSE_INK[i % PB_PULSE_INK.length], p: pk(v && v.p), a: pk(v && v.a) }; }).filter(Boolean);
      if (cs.some(c => c.p || c.a)) pocs = { kind: 'pmo', title: doc.label + ' points of contact', cols: cs };
    }
  }
  const m = pulse.msg;
  const msg = m && pb_txt(m.h) ? { ym: typeof m.ym === 'string' ? m.ym : '', h: pb_txt(m.h), t: typeof m.t === 'string' ? m.t : '' } : null;
  const dates = A(pulse.dates).filter(d => d && d.day).slice(0, 5).map(d => ({ day: pb_txt(d.day), nm: pb_txt(d.nm), w: pb_txt(d.w), when: pb_txt(d.when) }));
  const roles = A(pulse.roles).filter(o => o && (pb_txt(o.r) || pb_txt(o.n))).map(o => ({ r: pb_txt(o.r), n: pb_txt(o.n) }));
  if (!msg && !dates.length && !roles.length && !pocs) return null;
  return { month: pb_txt(pulse.month), msg, dates, roles, pocs };
};
SP.publishPages = function publishPages(doc, ctx) {
  const C = ctx || {};
  const pages = [];
  let pg = null, y = 0;
  // §51 THE TAGS. Every text drawn goes into `cur`, a node of the structure tree (a heading, a paragraph, a table cell), or,
  // with cur null, is an Artifact a screen reader skips: a header or table heading repeated on a continued page, the page
  // frame. The tree is built in reading order as the pages are laid out; rules, fills and the emblem are never content.
  const root = { role: 'Document', kids: [] };
  const nd = (role, parent, attrs) => { const n = { role, kids: [] }; if (attrs) n.attrs = attrs; (parent || root).kids.push(n); return n; };
  let cur = null;
  const into = (n, fn) => { const was = cur; cur = n; try { fn(); } finally { cur = was; } };
  const T = (x, yy, s, o) => pg.ops.push(Object.assign({ t: 'text', x, y: yy, s: String(s) }, cur ? { sn: cur } : {}, o || {}));
  const Rc = (x, yy, w, h, o) => pg.ops.push(Object.assign({ t: 'rect', x, y: yy, w, h }, o || {}));
  const Ln = (x1, y1, x2, y2, o) => pg.ops.push(Object.assign({ t: 'line', x1, y1, x2, y2, stroke: PB.rule, lw: 0.4 }, o || {}));
  const newPage = () => { pg = { w: PB.W, h: PB.H, ops: [] }; pages.push(pg); y = 24; };
  const prog = pb_txt(C.program);
  const docLine = doc.kind === 'ap' ? doc.long : doc.label;
  // THE FM LEAD IS THE APPROPRIATION'S (Brad, 18 Nov 2026: "let's switch to Appropriation FM Lead. I have a different name for
  // each Appropriation, so I need to input four names. I don't need the extra BFM input"). A page about one appropriation
  // names that appropriation's FM Lead; a PMO's stoplight page, which covers several, names each of theirs.
  const fmOf = ap => pb_txt(C.fm && typeof C.fm === 'object' ? C.fm[ap] : '');
  const whoOf = aps => { const one = aps.length === 1; return aps.filter(ap => fmOf(ap)).map(ap => (one ? SP.apLabel(ap) + ' FM Lead: ' : SP.apLabel(ap) + ': ') + fmOf(ap)); };
  const whoText = aps => { const w = whoOf(aps); return !w.length ? '' : aps.length === 1 ? w[0] : 'FM Leads: ' + w.join(' | '); };
  // WHEN, ON EVERY PAGE (review I82): the day the data came in, by the OLDEST CCaR pull behind it (§30: a figure is only as
  // fresh as the oldest pull), then the month it runs through, then the day this PDF was made. It was the print day under
  // "Data as of", so a PDF made weeks after the upload looked fresher than its figures. With no pull, the print day alone.
  const asOf = [C.dataDay ? 'Data uploaded ' + pb_isoWords(C.dataDay) : '', C.asOfLabel ? 'Data through ' + C.asOfLabel : '', 'Printed ' + pb_isoWords(C.today)].filter(Boolean).join('  |  ');

  // on a page with no full header (a continued page, the unfunded list) the emblem is small, at the top left, and the
  // page's heading starts to its right: "the top left of every spend plan" is every page of it
  const emblemAt = (x, yy, box) => {
    const info = SP.jpegInfo(C.emblem) || { w: 1, h: 1 }, k = Math.min(box / info.w, box / info.h);
    pg.ops.push({ t: 'img', name: 'emblem', x: x + (box - info.w * k) / 2, y: yy + (box - info.h * k) / 2, w: info.w * k, h: info.h * k });
  };
  const mini = () => { if (!C.emblem) return PB.L; emblemAt(PB.L, 21, 20); return PB.L + 25; };
  // §123 the band from royal blue to a lighter blue, in strips that lap by half a point, as the emblem's fade is drawn
  const spotBand = (a, b) => { const n = 30, w = (b - a) / n; for (let i = 0; i < n; i++) Rc(a + i * w, 57, w + (i < n - 1 ? 0.5 : 0), 12, { fill: pb_mix(PB.spot, PB.spotHi, i / (n - 1)) }); };
  // the full header: emblem, two title lines, the band, who and when. `right` is where the title area ends
  const header = (line1, line2, bandText, right, who, hl) => {
    const hasEmb = !!C.emblem;
    const xl = hasEmb ? PB.L + 62 : PB.L, cx = (xl + right) / 2;
    const P = t => (hl ? nd(t) : null);
    into(P(hl), () => { T(cx, 37, line1, { size: 12, bold: true, align: 'c' }); T(cx, 51, line2, { size: 12, bold: true, align: 'c' }); });
    if (hasEmb) {
      // THE EMBLEM SITS IN THE BAND, not beside it (Brad, 17 Nov 2026: "make it fit seamlessly so that it doesn't stick out like
      // a sore thumb with color fading"). The band runs out from behind the emblem, starting in the emblem's own blue and
      // fading into the band's colour over its first 150 points, so the two read as one piece. The fade is thin strips, each
      // lapping the next by half a point: two that only touch show a hairline between them in some readers.
      const x0 = PB.L + 27, fade = 150, n = 30, w = fade / n;
      for (let i = 0; i < n; i++) Rc(x0 + i * w, 57, w + 0.5, 12, { fill: pb_mix(PB.deep, PB.spot, i / (n - 1)) });
      spotBand(x0 + fade, right);
      emblemAt(PB.L, 24, 54);
    } else spotBand(xl, right);
    into(P('P'), () => T(cx, 66, bandText, { size: 8.5, bold: true, align: 'c', color: '#FFFFFF' }));
    if (who) into(P('P'), () => T(xl, 79, who, { size: 7 }));
    into(P('P'), () => T(xl, who ? 88 : 79, asOf, { size: 7 }));
    y = 98;
  };
  const money = (x, w, yy, cents, o) => {
    const s = SP.fmtWhole(cents), col = o && o.red && cents < 0 ? PB.red : PB.ink, size = (o && o.size) || 6.5, bold = !!(o && o.bold);
    if (s !== '-' && !(o && o.bare)) T(x + 2.5, yy, '$', { size, bold, color: col });
    T(x + w - 2.5, yy, s, { size, bold, color: col, align: 'r' });
  };
  const FIGS = ['required', 'approved', 'obligated', 'remaining', 'delta'];
  const FIG_HEAD = ['Required', 'Approved', 'Obligated', 'Remaining', 'Delta (+/-)'];

  // ---- the stoplight page ----
  newPage();
  header((prog ? prog + ' - ' : '') + 'Spend Plan', docLine, 'Execution status' + (doc.sections.length ? ' - ' + [...new Set(doc.sections.map(s => SP.fyText(s.fy)))].join(', ') : ''), PB.R,
    whoText(doc.kind === 'ap' ? [doc.ap] : SP.APS.map(a => a.id).filter(ap => doc.sections.some(x => x.ap === ap))), 'H1');
  // §119 with Pulse on page 1 the tables stop above its foot there (LIM1), and the rows and notes may be set smaller (RH, RS,
  // NS, NH) so that they fit; with nothing from Pulse every one of these is what it always was, and so is the page
  const PU = SP.publishPulseFor(doc, C.pulse);
  let LIM1 = PB.bodyEnd, RH = 11, RS = 7, NS = 7, NH = 9;
  const lim = () => (pages.length === 1 ? LIM1 : PB.bodyEnd);
  const PUL = { bg: '#F7F5FB', edge: '#B7C2D0', pur: '#7B1FA2', blue: '#1546A8', org: '#BF360C', navy: '#1F3A68', vac: '#C2185B', box: '#EEF1F6', tag: '#E4E8EE' };
  // a run of pieces on one line from x, each cut short (...) where the room ends, the rest then left off; a tag is a word on a grey ground
  const run = (x, base, xEnd, parts) => {
    for (const q of parts) {
      if (!q || !q.s) continue;
      const size = q.size || 7, room = xEnd - x - (q.tag ? 5 : 0);
      if (room < 8) break;
      // a piece marked whole (a role, an email) is printed whole or left off: an email cut short is no address
      if (q.whole && SP.pdfTextWidth(q.s, size, !!q.bold) > room) continue;
      const s0 = SP.pdfWrap(q.s, size, !!q.bold, room, 1)[0] || '', w = SP.pdfTextWidth(s0, size, !!q.bold);
      if (q.tag) { Rc(x, base - size + 0.5, w + 5, size + 2.5, { fill: q.fill || PUL.tag }); T(x + 2.5, base, s0, { size, bold: !!q.bold, color: q.color || PB.mut }); x += w + 5 + 3; }
      else { T(x, base, s0, { size, bold: !!q.bold, color: q.color || PB.ink }); x += w + (q.gap === undefined ? 3 : q.gap); }
      if (s0 !== q.s) break;
    }
    return x;
  };
  if (PU && (PU.msg || PU.dates.length)) {
    // the strip under the header: the month's message on the left, Coming up on the right (the whole width when it is alone)
    const y0 = y + 2, xm = PB.L + 9, xr = PB.R - 7, split = PU.msg && PU.dates.length ? PB.L + Math.round((PB.R - PB.L) * 0.58) : xr;
    let ml = [], cut = false;
    if (PU.msg) {
      for (const para of PU.msg.t.split(/\n\s*\n/)) { const ls = SP.pdfWrap(para, 7, false, split - xm); ls.forEach((s0, i) => ml.push({ s: s0, gap: i === 0 && ml.length ? 2 : 0 })); }
      if (ml.length > 4) { ml = ml.slice(0, 3); cut = true; }
    }
    const leftH = PU.msg ? 25 + ml.reduce((a, l) => a + 8.5 + l.gap, 0) + (cut ? 8.5 : 0) : 0, rightH = PU.dates.length ? 19 + PU.dates.length * 8.5 : 0;
    const h = Math.max(leftH, rightH) + 3;
    Rc(PB.L, y0, PB.R - PB.L, h, { fill: PUL.bg, stroke: PUL.edge, lw: 0.6 });
    Rc(PB.L, y0, 3, h, { fill: PUL.pur });
    if (PU.msg) {
      const mw = SP.monthWords(PU.msg.ym);
      into(nd('H2'), () => { T(xm, y0 + 9, (mw ? mw.toUpperCase() + ' ' : '') + 'MESSAGE', { size: 6, bold: true, color: PUL.pur }); T(xm, y0 + 18.5, SP.pdfWrap(PU.msg.h, 8, true, split - xm, 1)[0], { size: 8, bold: true }); });
      let yy = y0 + 25;
      into(nd('P'), () => {
        for (const l of ml) { yy += l.gap; T(xm, yy + 6, l.s, { size: 7 }); yy += 8.5; }
        if (cut) T(xm, yy + 6, 'The whole message is on Pulse in APEX.', { size: 6.5, color: PB.mut });
      });
    }
    if (PU.dates.length) {
      const dx = PU.msg ? split + 12 : xm;
      into(nd('H2'), () => T(dx, y0 + 10, 'Coming up', { size: 7.5, bold: true, color: PUL.blue }));
      Ln(dx, y0 + 13, xr, y0 + 13, { stroke: PUL.edge, lw: 0.5 });
      let yy = y0 + 21;
      for (const d of PU.dates) {
        into(nd('P'), () => {
          T(dx, yy, d.day, { size: 7, bold: true });
          const ww = d.when ? SP.pdfTextWidth(d.when, 7, true) : 0;
          if (d.when) T(xr, yy, d.when, { size: 7, bold: true, color: PUL.blue, align: 'r' });
          run(dx + 34, yy, xr - ww - 8, [{ s: d.nm, bold: true, gap: 4 }, { s: d.w, color: PB.mut }]);
        });
        yy += 8.5;
      }
    }
    y = y0 + h + 6;
  }
  // the foot: who supports you, laid out once to be measured (draw false) and once on page 1 after the notes. §122 (Brad, 22 Dec
  // 2026: "Let's clean this section of the spend plan PDFs up. A lot going on and not blocked in a good reading format"; of three
  // layouts, "Go with option C"): a navy bar, the roles in a grid of boxes wide enough to print each whole, then one card per
  // column (a PMO's PDF) or per office (an appropriation's), its name on a coloured head, Primary above Alternate
  const foot = (top, draw) => {
    const W = PB.R - PB.L;
    let yy = top;
    const D = fn => { if (draw) fn(); };
    D(() => { Rc(PB.L, top, W, 11, { fill: PUL.navy }); into(nd('H2'), () => T(PB.L + 6, top + 8, 'WHO SUPPORTS YOU' + (PU.month ? ' · ' + PU.month.toUpperCase() : ''), { size: 7.5, bold: true, color: '#FFFFFF' })); });
    // the roles' heading stands at the bar's right end, over the boxes it names: a line of its own did not leave page 1 room
    yy += 13;
    const sub = t => { D(() => into(nd('H3'), () => T(PB.L + 2, yy + 7, t, { size: 7, bold: true, color: PUL.navy }))); yy += 10; };
    // an office's name too long for its room keeps its short name in brackets: "Business Oper... (BOP)"
    const fitName = (o, size, room) => {
      const br = /^(.*\S)\s*(\([^()]*\))$/.exec(o);
      if (br && SP.pdfTextWidth(o, size, true) > room) { const tail = ' ' + br[2], left = room - SP.pdfTextWidth(tail, size, true); if (left > 20) return SP.pdfWrap(br[1], size, true, left, 1)[0] + tail; }
      return o;
    };
    if (PU.roles.length) {
      D(() => into(nd('H3'), () => T(PB.R - 6, top + 8, 'Key leadership and roles', { size: 7, color: '#FFFFFF', align: 'r' })));
      // a box a role, the role on the left and the name on the right of one line; as many boxes to a row (eight down to four)
      // as print every role and name whole, at most three rows, the last box then saying how many more
      const n = PU.roles.length, gap = 2, bh = 13, wR = o => SP.pdfTextWidth(o.r, 6, false), wN = o => SP.pdfTextWidth(o.n, 7.5, true);
      const fits = per => { const bw = (W - gap * (per - 1)) / per; return PU.roles.slice(0, per * 3).every(o => wR(o) + wN(o) + 14 <= bw); };
      let per = 8;
      while (per > 4 && !fits(per)) per--;
      per = Math.ceil(Math.min(n, per * 3) / Math.ceil(Math.min(n, per * 3) / per));   // the rows even: eight in fives is four and four
      const bw = (W - gap * (per - 1)) / per, cap = per * 3, show = n > cap ? cap - 1 : n, boxes = Math.min(n, cap), rows = Math.ceil(boxes / per);
      D(() => {
        for (let i = 0; i < boxes; i++) {
          const bx = PB.L + (i % per) * (bw + gap), by = yy + Math.floor(i / per) * (bh + gap);
          Rc(bx, by, bw, bh, { fill: '#FFFFFF', stroke: PUL.edge, lw: 0.5 });
          into(nd('P'), () => {
            if (i >= show) { T(bx + 4, by + 9, SP.pdfWrap('and ' + (n - show) + ' more on Pulse in APEX', 6.5, false, bw - 8, 1)[0], { size: 6.5, color: PB.mut }); return; }
            const o = PU.roles[i], nm = SP.pdfWrap(o.n, 7.5, true, bw - 8, 1)[0] || '', room = bw - 14 - SP.pdfTextWidth(nm, 7.5, true);
            if (o.r && room > 12) T(bx + 4, by + 9, SP.pdfWrap(o.r, 6, false, room, 1)[0] || '', { size: 6, color: PB.mut });
            T(bx + bw - 4, by + 9, nm, { size: 7.5, bold: true, align: 'r', color: /^vacant$/i.test(o.n) ? PUL.vac : PB.ink });
          });
        }
      });
      yy += rows * (bh + gap) + 2;
    }
    // a PMO's card: a coloured head with the column's name, then the primary and the alternate, each a line with a tag and
    // the name, and under it the role and email (each printed whole or left off)
    const CARD_H = 50;
    const card = (cx, cy, cw, head, ink, p, a) => {
      Rc(cx, cy, cw, 11, { fill: ink });
      Rc(cx, cy + 11, cw, CARD_H - 11, { fill: '#FFFFFF', stroke: PUL.edge, lw: 0.5 });
      into(nd('P'), () => {
        T(cx + 4, cy + 8, fitName(head, 7, cw - 8), { size: 7, bold: true, color: '#FFFFFF' });
        if (!p && !a) { T(cx + 4, cy + 21, 'No one named yet', { size: 6.5, color: PB.mut }); return; }
        let by = cy + 20.5;
        const x0 = cx + 4 + SP.pdfTextWidth('Alternate', 5.8, true) + 8;   // both names start where the wider tag ends
        for (const [v, w] of [[p, 'Primary'], [a, 'Alternate']]) {
          run(cx + 4, by, x0, [{ s: w, tag: true, size: 5.8, bold: true }]);
          if (v) {
            run(x0, by, cx + cw - 4, [{ s: v.n || 'No name given', bold: true, size: 7.5 }]);
            run(x0, by + 8, cx + cw - 4, [v.r ? { s: v.r, color: PB.mut, size: 6.2, whole: true } : null, v.e ? { s: (v.r ? '· ' : '') + v.e, color: PUL.blue, size: 6.2, whole: true } : null]);
          } else T(x0, by, '—', { size: 7, color: PB.mut });
          by += 17;
        }
      });
    };
    const P0 = PU.pocs;
    if (P0 && P0.kind === 'ap') {
      // one card in the appropriation's colour, its title on the head; inside, the offices in three columns, each a ruled table
      // of PMO | Primary | Alternate, at most four rows to a column (the last line then says how many more)
      const nc = 3, maxR = 4, pad = 5, gap = 12, n = P0.lines.length, cap = nc * maxR, show = n > cap ? cap - 1 : n;
      const rows = Math.ceil(Math.min(n, cap) / nc), cw = (W - pad * 2 - gap * (nc - 1)) / nc, rh = 9, hh = 10 + 1 + 8 + rows * rh + 2;
      D(() => {
        Rc(PB.L, yy, W, 10, { fill: P0.ink || PUL.navy });
        Rc(PB.L, yy + 10, W, hh - 10, { fill: '#FFFFFF', stroke: PUL.edge, lw: 0.5 });
        into(nd('H3'), () => T(PB.L + 6, yy + 7.5, P0.title, { size: 7, bold: true, color: '#FFFFFF' }));
        const ty = yy + 11;
        for (let k = 0; k < nc && k * rows < Math.min(n, cap); k++) {
          const cx = PB.L + pad + k * (cw + gap), px = cx + Math.round(cw * 0.45), ax = cx + Math.round(cw * 0.73);
          into(null, () => { for (const [x, h] of [[cx, 'PMO'], [px, 'Primary'], [ax, 'Alternate']]) T(x, ty + 6, h, { size: 6, bold: true, color: PB.mut }); });
          Ln(cx, ty + 8, cx + cw, ty + 8, { stroke: PUL.edge, lw: 0.5 });
        }
        for (let i = 0; i < Math.min(n, cap); i++) {
          const k = Math.floor(i / rows), cx = PB.L + pad + k * (cw + gap), by = ty + 8 + (i % rows) * rh;
          const px = cx + Math.round(cw * 0.45), ax = cx + Math.round(cw * 0.73);
          if (i % rows < rows - 1) Ln(cx, by + rh, cx + cw, by + rh, { stroke: PUL.box, lw: 0.5 });
          into(nd('P'), () => {
            if (i >= show) { T(cx, by + 7, 'and ' + (n - show) + ' more on Pulse in APEX', { size: 6.5, color: PB.mut }); return; }
            const l = P0.lines[i];
            run(cx, by + 7, px - 4, [{ s: fitName(l.o, 7, px - 4 - cx), bold: true }]);
            if (!l.p && !l.a) { T(px, by + 7, 'No one named yet', { size: 6.5, color: PB.mut }); return; }
            if (l.p) run(px, by + 7, ax - 4, [{ s: l.p.n || 'No name given' }]); else T(px, by + 7, '—', { size: 7, color: PB.mut });
            if (l.a) run(ax, by + 7, cx + cw, [{ s: l.a.n || 'No name given' }]); else T(ax, by + 7, '—', { size: 7, color: PB.mut });
          });
        }
      });
      yy += hh;
    } else if (P0 && P0.kind === 'pmo') {
      sub(P0.title);
      // one card a column, side by side, each with its role and email under the name
      const n = P0.cols.length, gap = 8, cw = (W - gap * (n - 1)) / n;
      D(() => P0.cols.forEach((c, i) => card(PB.L + i * (cw + gap), yy, cw, c.l, c.ink, c.p, c.a)));
      yy += CARD_H + 2;
    }
    return yy - top + 1;
  };
  const FOOT = PU && (PU.roles.length || PU.pocs) ? foot(0, false) : 0;
  if (FOOT) LIM1 = PB.bodyEnd - FOOT - 6;
  const need = h => { if (y + h > lim()) { newPage(); into(null, () => T(mini(), 36, docLine + ' - execution status (continued)', { size: 9, bold: true })); y = 46; } };
  const stopTable = (title, cols, rows) => {
    need(30);
    into(nd('H2'), () => T(PB.L, y + 8, title, { size: 8, bold: true })); y += 12;
    const tab = nd('Table');
    // the column headings are the table's first row once; repeated on a continued page they are an Artifact
    const headRow = first => {
      let x = PB.L;
      const tr = first ? nd('TR', tab) : null;
      for (const c of cols) { Rc(x, y, c.w, 12, { fill: PB.head, stroke: PB.rule, lw: 0.4 }); into(tr ? nd('TH', tr, { Scope: 'Column' }) : null, () => T(x + c.w / 2, y + 8.5, c.h, { size: 7, bold: true, align: 'c' })); x += c.w; }
      y += 12;
    };
    headRow(true);
    for (const r of rows) {
      if (y + RH > lim()) { need(1e9); headRow(false); }
      let x = PB.L;
      const tr = nd('TR', tab);
      for (const c of cols) {
        cur = c === cols[0] ? nd('TH', tr, { Scope: 'Row' }) : nd('TD', tr);
        const v = c.v(r);
        if (c.meter) {
          // §123 the obligated bar: blue to Obl %, a magenta mark at the OSD goal; its words are the Obl % and OSD Goal % cells
          Rc(x, y, c.w, RH, { fill: r.total ? PB.soft : null, stroke: PB.rule, lw: 0.4 });
          const tx = x + 4, tw = c.w - 8, th = Math.min(5, RH - 4), ty = y + (RH - th) / 2, f = v => Math.min(1, Math.max(0, v));
          Rc(tx, ty, tw, th, { fill: PB.track });
          if (typeof r.oblPct === 'number' && isFinite(r.oblPct) && r.oblPct > 0) Rc(tx, ty, tw * f(r.oblPct), th, { fill: PB.spot });
          if (!r.total && typeof r.goal === 'number' && isFinite(r.goal)) Rc(tx + tw * f(r.goal) - 0.75, ty - 1.5, 1.5, th + 3, { fill: PB.goal });
        } else if (c.status) {
          const st = r.status;
          Rc(x, y, c.w, RH, { fill: st && PB.status[st] ? PB.status[st] : (r.total ? PB.soft : null), stroke: PB.rule, lw: 0.4 });
          if (st && PB.status[st]) T(x + c.w / 2, y + RH - 3, SP.statusWord(st), { size: RS, bold: true, align: 'c', color: PB.statusInk[st] });
        } else {
          Rc(x, y, c.w, RH, { fill: r.total ? PB.soft : null, stroke: PB.rule, lw: 0.4 });
          if (c.left) T(x + 4, y + RH - 3, v, { size: RS, bold: true }); else T(x + c.w - 4, y + RH - 3, v, { size: RS, bold: !!r.total, align: 'r' });
        }
        x += c.w;
      }
      cur = null;
      y += RH;
    }
    y += 10;
  };
  const marks = new Set();
  const mApp = r => { const m = r.total ? '' : SP.approvedMark(r, C.model); if (m) marks.add(m); return SP.fmtM(r.approved) + m; };
  const mAuth = r => { const m = r.total ? '' : SP.authMark(r, C.model); if (m) marks.add(m); return SP.fmtM(r.authorized) + m; };
  const figCols = [
    { h: 'Approved ($M)', w: 70, v: mApp }, { h: 'Authorized ($M)', w: 70, v: mAuth }, { h: 'Obligated ($M)', w: 70, v: r => SP.fmtM(r.obligated) },
    { h: 'Unobligated ($M)', w: 74, v: r => SP.fmtM(r.unobligated) }, { h: 'Obl %', w: 56, v: r => (r.oblPct === null || r.oblPct === undefined ? '' : SP.fmtPct(r.oblPct)) },
    { h: 'Obl % bar · goal mark', w: 100, meter: true, v: () => '' },
    { h: 'OSD Goal %', w: 60, v: r => (r.total || r.goal === null || r.goal === undefined ? '' : SP.fmtPct(r.goal)) },
    { h: 'Delta (pp)', w: 56, v: r => (r.total || r.delta === null || r.delta === undefined ? '' : SP.fmtDelta(r.delta)) },
    { h: 'Status', w: 64, status: true, v: () => '' }];
  const S = doc.stoplight;
  const totalRow = Object.assign({ total: true, fyText: 'Total', apLabel: 'Total', pmoLabel: 'Total' }, S.total);
  const tabs = [];
  if (!S.rows.length) { /* the line below says so */ }
  else if (doc.kind === 'ap') {
    tabs.push([doc.label + ' by fiscal year', [{ h: 'FY', w: 60, left: true, v: r => (r.total ? 'Total' : SP.fyText(r.fy)) }].concat(figCols), S.rows.concat([totalRow])]);
    if (S.pmoRows.length) tabs.push(['Each PMO in ' + doc.label, [{ h: 'PMO', w: 170, left: true, v: r => r.pmoLabel }, { h: 'FY', w: 40, left: true, v: r => SP.fyText(r.fy) }]
      .concat(figCols.filter(c => c.h !== 'Authorized ($M)' && c.h !== 'Unobligated ($M)')), S.pmoRows]);
  } else {
    tabs.push([doc.label + ' by appropriation and fiscal year', [{ h: 'Appropriation', w: 90, left: true, v: r => (r.total ? 'Total' : r.apLabel) },
      { h: 'FY', w: 40, left: true, v: r => (r.total ? '' : SP.fyText(r.fy)) }].concat(figCols), S.rows.concat([totalRow])]);
  }
  const notesOf = () => {
  const noteLines = [];
  if (C.mandOff) noteLines.push('Discretionary: Approved, Obligated and Remaining in this PDF are the Discretionary money alone. Every Mandatory plan event of the CCaR pull is unfunded here: it is in its CCaR record’s Required and Delta, and listed on the unfunded list at the end.');
  noteLines.push(SP.STATUS_LEGEND_TEXT);
  for (const m of ['†', '‡', '§']) if (marks.has(m)) noteLines.push(m + ' ' + SP.markText(m, C.model));
  if (C.bae) noteLines.push('On this page Approved and Authorized are the BAE report’s where it covers a block, as on the APEX Summary. The spend plan pages list the CCaR plan events.');
  if (C.uploaded) noteLines.push(C.uploaded);
  noteLines.push('How to read the spend plan pages: Approved is the CCaR amount in the record’s plan events; Obligated is what CCaR marks Actual Execution; '
    + 'Remaining = Approved - Obligated; Required = Approved + the unfunded list’s amount for that CCaR record; Delta = Approved - Required.');
  noteLines.push('Figures on the spend plan pages are whole dollars, each rounded from its exact cents, so a total can differ by a dollar from the figures above it.');
  noteLines.push((C.ufrFiles && C.ufrFiles.length ? 'Unfunded list: ' + C.ufrFiles.map(f => SP.fyText(f.fy) + ' loaded ' + pb_isoWords(f.day) + (f.name ? ' (' + f.name + ')' : '')).join('; ') + '.'
    : 'No unfunded list is loaded: Required equals Approved on every line.'));
  return noteLines;
  };
  if (FOOT || y > 98) {
    // §119 the largest rows and notes that fit above the foot: a dry pass over the cells first, as the marks († ‡ §) they set
    // decide how many notes there are
    for (const t of tabs) for (const r of t[2]) for (const c of t[1]) c.v(r);
    const nl = notesOf(), W = PB.R - PB.L;
    for (const [rh, rs, ns, nh] of [[11, 7, 7, 9], [10, 7, 6.5, 8], [9.5, 7, 6.5, 8], [9, 6.5, 6.5, 8], [8.5, 6, 6, 7.2]]) {
      [RH, RS, NS, NH] = [rh, rs, ns, nh];
      const tot = tabs.reduce((a, t) => a + 34 + t[2].length * rh, 0) + (tabs.length ? 0 : 20) + nl.reduce((a, n) => a + SP.pdfWrap(n, ns, false, W).length * nh, 0) + 1;
      if (y + tot <= LIM1) break;
    }
  }
  if (!S.rows.length) { cur = nd('P'); T(PB.L, y + 8, 'No plan event in the spend plan is under this ' + (doc.kind === 'pmo' ? 'PMO' : 'appropriation') + ': there is no execution status to show.', { size: 8 }); cur = null; y += 20; }
  for (const t of tabs) stopTable(t[0], t[1], t[2]);
  for (const n of notesOf()) { const np = nd('P'); for (const l of SP.pdfWrap(n, NS, false, PB.R - PB.L)) { need(NH + 1); into(np, () => T(PB.L, y + NH - 2, l, { size: NS, color: PB.mut })); y += NH; } }
  // §119 the foot, on page 1 whatever the tables did, drawn after the notes so the tagged PDF reads it there
  if (FOOT) { const was = pg; pg = pages[0]; foot(PB.bodyEnd - FOOT, true); pg = was; }

  // ---- the spend plan sections ----
  const X = [18, 76, 204, 338, 424, 484, 542, 600, 658, 716, 774];
  let tab = null;                            // the section's spend plan table, one table across its pages
  const colHead = first => {
    const hs = [doc.kind === 'ap' ? 'PMO' : 'Group', 'Requirement Title', 'Description', 'Award Date', 'Service'].concat(FIG_HEAD);
    const tr = first ? nd('TR', tab) : null;
    hs.forEach((h, i) => into(tr ? nd('TH', tr, { Scope: 'Column' }) : null, () => T((X[i] + X[i + 1]) / 2, y + 8.5, h, { size: 7, bold: true, align: 'c' })));
    Ln(PB.L, y + 12, PB.R, y + 12, { stroke: PB.ink, lw: 0.8 });
    y += 13;
  };
  const dateH = 7.4;
  for (const sec of doc.sections) {
    const line1 = (prog ? prog + ' - ' : '') + SP.fyText(sec.fy) + ' Spend Plan';
    const line2 = doc.kind === 'ap' ? doc.long : doc.label + ' - ' + (PB_AP_LONG[sec.ap] || sec.apLabel);
    // EVERY PAGE OF A SECTION CARRIES ITS FULL HEADER AND ITS COLUMN HEADINGS (Brad, 17 Nov 2026: "I always need the header at
    // the top that has the summary information to be there. I also need the header labels to stay static"): the emblem,
    // the titles, the band, who and when, the section's totals by service at the top right, then the column headings. A
    // page after the first says "(continued)" in its band.
    const tx = 450, lw = 54, cw = 54, nS = sec.svc.length, rh = 8.6;
    const band = doc.kind === 'ap' ? 'Consolidated Sustainment Spend Plan' : 'PMO Spend Plan - ' + sec.apLabel + ' ' + SP.fyText(sec.fy);
    const top = contd => {
      newPage();
      const bt = contd ? null : nd('Table'), btr = bt ? nd('TR', bt) : null;
      if (btr) nd('TD', btr);
      FIG_HEAD.forEach((h, i) => into(btr ? nd('TH', btr, { Scope: 'Column' }) : null, () => T(tx + lw + cw * i + cw / 2, 31, h, { size: 6.5, bold: true, align: 'c' })));
      for (let i = 0; i <= nS; i++) {
        const tot = i === nS, f = tot ? sec.total : sec.svc[i], yy = 34 + rh * i, tr = bt ? nd('TR', bt) : null;
        Rc(tx, yy, lw, rh, { fill: tot ? PB.soft : null, stroke: PB.rule, lw: 0.4 });
        into(tr ? nd('TH', tr, { Scope: 'Row' }) : null, () => T(tx + lw / 2, yy + 6.4, tot ? 'TOTAL' : PB_SVC_LABEL[i], { size: i === PB_NSVC ? 5.2 : 6.3, bold: tot, align: 'c' }));
        FIGS.forEach((k, j) => { Rc(tx + lw + cw * j, yy, cw, rh, { fill: tot ? PB.soft : null, stroke: PB.rule, lw: 0.4 }); into(tr ? nd('TD', tr) : null, () => money(tx + lw + cw * j, cw, yy + 6.4, f[k], { red: k === 'delta', bold: tot, size: 6.3 })); });
      }
      // drawn after the box, as always (a long title is drawn over the box's rules), and read before it
      header(line1, line2, band + (contd ? ' (continued)' : ''), tx - 8, whoText([sec.ap]), contd ? null : 'H2');
      if (bt) { root.kids.splice(root.kids.indexOf(bt), 1); root.kids.push(bt); }
      y = Math.max(y, 34 + rh * (nS + 1) + 6);
      if (!contd) tab = nd('Table');
      colHead(!contd);
    };
    // A BREAK PAGE OPENS EACH SECTION (Brad, 18 Nov 2026: "Let's add a break page in between appropriations and/or fiscal years
    // in the pdf"). A page of its own that says which appropriation and fiscal year the pages after it are, with the
    // section's size and totals, so a reader leafing through a printed plan sees where one ends and the next begins.
    {
      newPage(); pg.kind = 'break';
      const cx = PB.W / 2;
      if (C.emblem) emblemAt(cx - 60, 136, 120);
      const y0 = C.emblem ? 290 : 230;
      if (prog) into(nd('P'), () => T(cx, y0, prog, { size: 16, bold: true, align: 'c', color: PB.mut }));
      cur = nd('H1');
      T(cx, y0 + 40, SP.fyText(sec.fy) + ' Spend Plan', { size: 34, bold: true, align: 'c' });
      const bw = 520, bx = cx - bw / 2, n = 40, w = bw / 2 / n;
      // the band, fading in from both ends to royal blue at the middle (§123)
      for (let i = 0; i < n; i++) { const c = pb_mix(PB.spotHi, PB.spot, i / (n - 1)); Rc(bx + i * w, y0 + 56, w + 0.5, 30, { fill: c }); Rc(bx + bw - (i + 1) * w - 0.5, y0 + 56, w + 0.5, 30, { fill: c }); }
      T(cx, y0 + 78, PB_AP_LONG[sec.ap] || sec.apLabel, { size: 20, bold: true, align: 'c', color: '#FFFFFF' });
      if (doc.kind === 'pmo') T(cx, y0 + 108, doc.label, { size: 15, bold: true, align: 'c' });
      cur = null;
      const yy = y0 + (doc.kind === 'pmo' ? 132 : 112);
      const w1 = whoText([sec.ap]);
      if (w1) into(nd('P'), () => T(cx, yy, w1, { size: 10, align: 'c' }));
      cur = nd('P');
      // a requirement here is a CCaR record, and one on the unfunded list with no plan event is one too (§33): said apart, so
      // the count can be laid beside the screen's, which counts the plan's own (review I83). With a BAE report loaded,
      // Approved here is the CCaR plan, and the stoplight's Approved is the report's: named so (review I15, as P4-2)
      T(cx, yy + (w1 ? 16 : 0), SP.fmtInt(sec.n) + ' requirement' + (sec.n === 1 ? '' : 's') + (sec.ufrOnly ? ' (' + SP.fmtInt(sec.ufrOnly) + ' unfunded only, no plan event)' : '')
        + '   |   Required $' + SP.fmtWhole(sec.total.required).replace(/^-$/, '0') + '   |   Approved' + (C.bae ? ' (CCaR plan)' : '') + ' $' + SP.fmtWhole(sec.total.approved).replace(/^-$/, '0')
        + '   |   Obligated $' + SP.fmtWhole(sec.total.obligated).replace(/^-$/, '0'), { size: 9, align: 'c', color: PB.mut });
      cur = nd('P');
      T(cx, yy + (w1 ? 30 : 14), asOf, { size: 8, align: 'c', color: PB.mut });
      cur = null;
    }
    top(false);
    const cont = () => top(true);
    let run = null;                          // the group band being drawn on this page: {label, y0}
    const closeRun = () => {
      if (!run) return;
      const h = y - run.y0;
      Rc(X[0], run.y0, X[1] - X[0], h, { fill: run.color || PB.band, stroke: PB.rule, lw: 0.4 });
      const ls = SP.pdfWrap(run.label, 7, true, X[1] - X[0] - 6, Math.max(1, Math.floor((h - 4) / 8.2)));
      cur = run.node;
      ls.forEach((l, i) => T((X[0] + X[1]) / 2, run.y0 + h / 2 - (ls.length * 8.2) / 2 + 6.4 + i * 8.2, l, { size: 7, bold: true, align: 'c' }));
      cur = null;
      run = null;
    };
    let dividerDone = false;
    const gDone = new Set();
    for (const g of sec.groups) {
      if (!g.prime && !dividerDone && sec.groups.some(q => q.prime)) {
        dividerDone = true;
        if (y + 13 + 70 > PB.bodyEnd) cont();
        into(nd('TD', nd('TR', tab), { ColSpan: 10 }), () => T(PB.L, y + 9, 'All Other ' + sec.apLabel + ' Contracts' + (doc.kind === 'ap' ? ' - separated by PMO' : ''), { size: 7.5, bold: true }));
        y += 13;
      }
      for (const r of g.records) {
        const nRows = r.svc.length + 1;
        // A RECORD'S BLOCK IS ITS ROWS AND NO TALLER (Brad, 18 Nov 2026: "I don't want the Total row to be extended"; then, of rows
        // made to share a taller block, "Don't adjust the row heights"). Every row is PB.rowH, so the block is its service
        // rows and its Total. What sits beside them is cut to fit that height, and says so: the award months past what two
        // columns hold end "+N more", and so does the plan-event list.
        const h = nRows * PB.rowH;
        const dateFit = 2 * Math.max(1, Math.floor((h - 5) / dateH));
        const shown = r.dates.length > dateFit ? r.dates.slice(0, dateFit - 1).concat(['+' + (r.dates.length - dateFit + 1) + ' more']) : r.dates;
        // THE DESCRIPTION (§33.10). Unless one was typed:
        //   - a prime contract's is its Requirement Title (Brad, 18 Nov 2026, of a prime listing sixty CLIN-level plan events:
        //     "My prime contracts are too wordy with all the CLIN information in there. Let's just carry the Requirement
        //     Title over for those");
        //   - any other record's is its plan event titles, as a bulleted list in the order they fall ("let's default to the
        //     Plan Event Title and have them listed"; then, of the first layout, "let's find a better way to list the Plan
        //     Events"). Each title has its own bullet and wraps squarely under itself, with a little air between titles, so
        //     where one ends and the next begins is plain. The tag every title of the record begins with ("OGC - ") is
        //     said once by the Requirement Title beside it and is left off the list (SP.publishEventNames). The list holds
        //     as many titles as fit the block; when some do not, its last line says how many more there are.
        const dW = X[3] - X[2] - 8, evH = 7.4, evGap = 1.2, evRoom = h - 5;
        const descText = r.desc || (g.prime ? r.title : '');
        let evLines = null, evTall = 0;
        if (!descText && Array.isArray(r.events) && r.events.length) {
          evLines = [];
          const names = SP.publishEventNames(r.events);
          let left = names.length;
          for (const e of names) {
            const ls = SP.pdfWrap(e, 6.3, false, dW - 7);
            // room for this title, and, unless it is the last, for the line that says how many are left
            const need = (evLines.length ? evGap : 0) + ls.length * evH + (left > 1 ? evGap + evH : 0);
            if (evTall + need > evRoom && evLines.length) break;
            if (evLines.length) evTall += evGap;
            ls.slice(0, Math.max(1, Math.floor((evRoom - evTall) / evH))).forEach((l, k) => { evLines.push({ s: l, first: k === 0, dy: evTall }); evTall += evH; });
            left--;
          }
          if (left > 0) { evTall += evGap; evLines.push({ s: '+' + left + ' more plan event' + (left === 1 ? '' : 's'), more: true, dy: evTall }); evTall += evH; }
        }
        if (y + h > PB.bodyEnd) { closeRun(); cont(); }
        // the record's rows, made before anything is drawn in them: the first holds the group (once, spanning every row of
        // the group), the title (a row heading), the description and the award dates, each spanning the record's rows
        const rows = [];
        for (let i = 0; i < nRows; i++) rows.push(nd('TR', tab));
        if (!run) {
          let gn = null;
          if (!gDone.has(g)) { gDone.add(g); gn = nd('TD', rows[0], { RowSpan: g.records.reduce((n, q) => n + q.svc.length + 1, 0) }); }
          run = { label: g.label, y0: y, color: g.color, node: gn };
        }
        const cTitle = nd('TH', rows[0], { Scope: 'Row', RowSpan: nRows }), cDesc = nd('TD', rows[0], { RowSpan: nRows }), cAw = nd('TD', rows[0], { RowSpan: nRows });
        // title and CCaR number
        const tl = SP.pdfWrap(r.title, 7, true, X[2] - X[1] - 8, Math.max(1, Math.floor((h - 14) / 8.2)));
        const th = tl.length * 8.2 + (r.ccar ? 8 : 0);
        Rc(X[1], y, X[2] - X[1], h, { stroke: PB.rule, lw: 0.4 });
        cur = cTitle;
        tl.forEach((l, i) => T((X[1] + X[2]) / 2, y + h / 2 - th / 2 + 6.4 + i * 8.2, l, { size: 7, bold: true, align: 'c' }));
        if (r.ccar) T((X[1] + X[2]) / 2, y + h / 2 - th / 2 + 6.4 + tl.length * 8.2, 'CCaR ' + r.ccar, { size: 6, align: 'c', color: PB.mut });
        // description
        cur = cDesc;
        Rc(X[2], y, X[3] - X[2], h, { stroke: PB.rule, lw: 0.4 });
        if (evLines) {
          const y0 = y + h / 2 - evTall / 2 + 5.6;
          for (const l of evLines) {
            if (l.first) T(X[2] + 4, y0 + l.dy, '\u2022', { size: 6.3 });
            T(X[2] + (l.more ? 4 : 10), y0 + l.dy, l.s, { size: 6.3, color: l.more ? PB.mut : PB.ink });
          }
        } else {
          const dl = SP.pdfWrap(descText, 6.5, false, dW, Math.max(1, Math.floor((h - 5) / 7.6)));
          dl.forEach((l, i) => T((X[2] + X[3]) / 2, y + h / 2 - (dl.length * 7.6) / 2 + 5.8 + i * 7.6, l, { size: 6.5, align: 'c' }));
        }
        // award dates, in order, down then across
        cur = cAw;
        Rc(X[3], y, X[4] - X[3], h, { stroke: PB.rule, lw: 0.4 });
        const perCol = Math.max(1, Math.floor((h - 5) / dateH)), nc = Math.max(1, Math.ceil(shown.length / perCol)), cwD = (X[4] - X[3]) / nc;
        const used = Math.min(perCol, shown.length);
        shown.forEach((d, i) => T(X[3] + cwD * Math.floor(i / perCol) + cwD / 2, y + h / 2 - (used * dateH) / 2 + 5.6 + (i % perCol) * dateH, d, { size: 6, align: 'c' }));
        // the service rows and the Total
        for (let i = 0; i < nRows; i++) {
          const tot = i === nRows - 1, f = tot ? r.total : r.svc[i], hh = PB.rowH, yy = y + hh * i, pad = 0;
          for (let c = 4; c < 10; c++) Rc(X[c], yy, X[c + 1] - X[c], hh, { fill: tot ? PB.soft : null, stroke: PB.rule, lw: 0.4 });
          into(nd('TH', rows[i], { Scope: 'Row' }), () => T((X[4] + X[5]) / 2, yy + pad + 6.9, tot ? 'Total' : PB_SVC_LABEL[i], { size: i === PB_NSVC && !tot ? 5 : 6.5, bold: tot, align: 'c' }));
          FIGS.forEach((k, j) => into(nd('TD', rows[i]), () => money(X[5 + j], X[6 + j] - X[5 + j], yy + pad + 6.9, f[k], { red: k === 'delta', bold: tot })));
          if (tot) Ln(X[4], yy, X[10], yy, { stroke: PB.ink, lw: 0.9 });
        }
        cur = null;
        y += h;
      }
      closeRun();
    }
  }

  // ---- the unfunded list, filtered to this document ----
  const U = doc.ufr;
  const ux = [18, 44, 68, 210, 270, 322, 364, 406, 448, 490, 532, 574, 624, 680, 722, 774];
  const uHead = ['FY', 'Rank', 'Requirement Title', doc.kind === 'ap' ? 'PMO' : 'Appropriation', 'CCaR Record', 'USAF', 'ANG', 'AFRC', 'STOVL', 'USMC CV', 'USN CV', 'Total',
    'Funding Status', 'Exec Ready?', 'SFCB Action'];
  let utab = null;
  const uTop = contd => {
    newPage();
    const ex = mini(), was = cur;
    cur = null;
    into(contd ? null : nd('H1'), () => T(ex, 35, 'Unfunded requirements' + (contd ? ' (continued)' : ''), { size: 11, bold: true }));
    into(contd ? null : nd('P'), () => T(ex, 45, (doc.kind === 'ap' ? doc.long : doc.label) + ': the unfunded list, filtered to what this spend plan presents. Whole dollars.', { size: 7, color: PB.mut }));
    y = 56;
    if (!contd) utab = nd('Table');
    const tr = contd ? null : nd('TR', utab);
    uHead.forEach((h, i) => { Rc(ux[i], y, ux[i + 1] - ux[i], 12, { fill: PB.head, stroke: PB.rule, lw: 0.4 }); into(tr ? nd('TH', tr, { Scope: 'Column' }) : null, () => T((ux[i] + ux[i + 1]) / 2, y + 8.3, h, { size: 6, bold: true, align: 'c' })); });
    y += 12;
    cur = was;
  };
  uTop(false);
  if (!U.length) {
    cur = nd('P');
    T(PB.L, y + 12, C.ufrFiles && C.ufrFiles.length ? 'The unfunded list holds no line for what this spend plan presents.' : 'No unfunded list is loaded.', { size: 8 });
  } else {
    const sumRow = (label, ls, strong) => {
      if (y + 11 > PB.bodyEnd) uTop(true);
      const tr = nd('TR', utab);
      Rc(ux[0], y, ux[5] - ux[0], 11, { fill: PB.soft, stroke: PB.rule, lw: 0.4 });
      into(nd('TH', tr, { Scope: 'Row', ColSpan: 5 }), () => T(ux[5] - 4, y + 7.8, label, { size: 6.5, bold: true, align: 'r' }));
      for (let i = 0; i < 7; i++) {
        const v = i < 6 ? ls.reduce((n, l) => n + l.cents[i], 0) : ls.reduce((n, l) => n + l.total, 0);
        Rc(ux[5 + i], y, ux[6 + i] - ux[5 + i], 11, { fill: PB.soft, stroke: PB.rule, lw: 0.4 });
        into(nd('TD', tr), () => money(ux[5 + i], ux[6 + i] - ux[5 + i], y + 7.8, v, { bare: true, bold: true, size: 6 }));
      }
      nd('TD', tr, { ColSpan: 3 });
      Rc(ux[12], y, ux[15] - ux[12], 11, { fill: PB.soft, stroke: PB.rule, lw: 0.4 });
      if (strong) Ln(ux[0], y, ux[15], y, { stroke: PB.ink, lw: 0.9 });
      y += 11;
    };
    let cur = null, part = [];
    const closePart = () => { if (cur !== null && part.length) sumRow('Subtotal - ' + cur, part, false); part = []; };
    for (const l of U) {
      const k = SP.apLabel(l.ap) + ' ' + SP.fyText(l.fy);
      if (k !== cur) {
        closePart(); cur = k;
        if (y + 11 + 12 > PB.bodyEnd) uTop(true);
        Rc(ux[0], y, ux[15] - ux[0], 11, { fill: PB.band, stroke: PB.rule, lw: 0.4 });
        into(nd('TD', nd('TR', utab), { ColSpan: 15 }), () => T(ux[0] + 4, y + 7.8, k, { size: 7, bold: true })); y += 11;
      }
      const tl = SP.pdfWrap(l.title || '(no title)', 6.3, false, ux[3] - ux[2] - 6, 3);
      const sl = SP.pdfWrap(l.both ? (l.status ? l.status + ' + Mandatory' : 'Mandatory') : l.status, 6, false, ux[13] - ux[12] - 4, 3), al = SP.pdfWrap(l.sfcb, 6, false, ux[15] - ux[14] - 4, 3);
      const pl = SP.pdfWrap(doc.kind === 'ap' ? l.pmoLabel : SP.apLabel(l.ap), 6, false, ux[4] - ux[3] - 4, 3);
      const h = Math.max(10, Math.max(tl.length, sl.length, al.length, pl.length) * 7.2 + 3.5);
      if (y + h > PB.bodyEnd) { uTop(true); Rc(ux[0], y, ux[15] - ux[0], 11, { fill: PB.band, stroke: PB.rule, lw: 0.4 }); T(ux[0] + 4, y + 7.8, k + ' (continued)', { size: 7, bold: true }); y += 11; }
      for (let i = 0; i < 15; i++) Rc(ux[i], y, ux[i + 1] - ux[i], h, { stroke: PB.rule, lw: 0.4 });
      const mid = y + 7.2, tr = nd('TR', utab), td = fn => into(nd('TD', tr), fn);
      td(() => T((ux[0] + ux[1]) / 2, mid, SP.fyText(l.fy), { size: 6, align: 'c' }));
      td(() => T((ux[1] + ux[2]) / 2, mid, l.rank, { size: 6, align: 'c' }));
      into(nd('TH', tr, { Scope: 'Row' }), () => tl.forEach((s, i) => T(ux[2] + 3, mid + i * 7.2, s, { size: 6.3 })));
      td(() => pl.forEach((s, i) => T(ux[3] + 2, mid + i * 7.2, s, { size: 6 })));
      td(() => T(ux[4] + 2, mid, SP.pdfWrap(l.ccar, 6, false, ux[5] - ux[4] - 4, 1)[0] || '', { size: 6 }));
      for (let i = 0; i < 6; i++) td(() => money(ux[5 + i], ux[6 + i] - ux[5 + i], mid, l.cents[i], { bare: true, size: 6 }));
      td(() => money(ux[11], ux[12] - ux[11], mid, l.total, { bare: true, size: 6, bold: true }));
      td(() => sl.forEach((s, i) => T(ux[12] + 2, mid + i * 7.2, s, { size: 6 })));
      td(() => T((ux[13] + ux[14]) / 2, mid, SP.pdfWrap(l.exec, 6, false, ux[14] - ux[13] - 4, 1)[0] || '', { size: 6, align: 'c' }));
      td(() => al.forEach((s, i) => T(ux[14] + 2, mid + i * 7.2, s, { size: 6 })));
      part.push(l); y += h;
    }
    closePart();
    sumRow('Total unfunded', U, true);
    // §67 a tracker line a Mandatory plan event was added into says so, and how much of it is Mandatory
    if (U.some(l => l.both)) { y += 4; if (y + 30 > PB.bodyEnd) uTop(true); cur = nd('P'); for (const s0 of SP.pdfWrap('Lines whose Funding Status ends + Mandatory are a UFR tracker line with the Mandatory plan events of the same requirement added in: the tracker gives the shortfall beyond Mandatory, so the line is the two together, each service its own sum.', 6.5, false, PB.R - PB.L)) { if (y + 8 > PB.bodyEnd) uTop(true); T(PB.L, y + 7, s0, { size: 6.5, color: PB.mut }); y += 8; } cur = null; }
    if (U.some(l => l.mand)) { y += 4; if (y + 30 > PB.bodyEnd) uTop(true); cur = nd('P'); for (const s0 of SP.pdfWrap('Lines whose Funding Status is Mandatory are Mandatory plan events from the CCaR pull, listed as unfunded because Mandatory funding has not been received. ' + (C.mandOff ? 'The spend plan pages above are the Discretionary money alone, and each of these lines is in its CCaR record’s Required and Delta there.' : 'The spend plan pages above still count them as Approved, and they are not in any Required.'), 6.5, false, PB.R - PB.L)) { T(PB.L, y + 7, s0, { size: 6.5, color: PB.mut }); y += 8; } cur = null; }
    if (U.some(l => l.cents[PB_NSVC])) { y += 4; cur = nd('P'); T(PB.L, y + 7, 'A Total larger than its services holds an amount the tracker gave under no service.', { size: 6.5, color: PB.mut }); }
  }

  // ---- the frame of every page ----
  const N = pages.length, cui = String(C.cui === undefined ? SP.CUI : C.cui), name = doc.file.replace(/\.pdf$/i, '');
  // the marking is read once, first thing in the document; on every other page it and the page frame are an Artifact
  const cuiNode = { role: 'P', kids: [] };
  root.kids.unshift(cuiNode);
  pages.forEach((p, i) => {
    p.ops.push(Object.assign({ t: 'text', x: PB.W / 2, y: 15, s: cui, size: 8, bold: true, align: 'c' }, i === 0 ? { sn: cuiNode } : {}));
    p.ops.push({ t: 'text', x: PB.W / 2, y: 603, s: cui, size: 8, bold: true, align: 'c' });
    p.ops.push({ t: 'text', x: PB.L, y: 603, s: name, size: 6.5, color: PB.mut });
    p.ops.push({ t: 'text', x: PB.R, y: 603, s: 'Page ' + (i + 1) + ' of ' + N, size: 6.5, color: PB.mut, align: 'r' });
  });
  return { title: name, pages, images: C.emblem ? { emblem: C.emblem } : {}, struct: root };
};
SP.publishPdf = function publishPdf(doc, ctx) { return SP.pdfBytes(SP.publishPages(doc, ctx)); };

// ---------------------------------------------------------------------------------------------------------------
// §33.6 A LIST OF DESCRIPTIONS, from a file. Brad: each CCaR record "has a short description in it. That could be pulled
// from a separate import or typed. Once typed, I'd want it saved". Any sheet whose heading row names a CCaR number and a
// description is read; a number given twice keeps its first description that is not blank.
//   wb: {sheets: [{name, rows}]}   ->  { ok: true, map: {normKey(CCaR number): text}, n, sheet } | { ok: false, why }
// ---------------------------------------------------------------------------------------------------------------
const PB_DESC_CCAR = ['ccar record', 'ccar no', 'ccar no.', 'ccar number', 'ccar #', 'ccar'];
const PB_DESC_TEXT = ['short description', 'description', 'ccar description', 'record description'];
SP.readDescriptions = function readDescriptions(wb) {
  const sheets = wb && Array.isArray(wb.sheets) ? wb.sheets : [];
  for (const sh of sheets) {
    const rows = Array.isArray(sh.rows) ? sh.rows : [];
    for (let i = 0; i < Math.min(rows.length, 30); i++) {
      const ks = rows[i].map(pb_hkey);
      const ci = PB_DESC_CCAR.map(k => ks.indexOf(k)).find(x => x >= 0), di = PB_DESC_TEXT.map(k => ks.indexOf(k)).find(x => x >= 0);
      if (ci === undefined || di === undefined) continue;
      const map = {};
      let n = 0;
      for (let j = i + 1; j < rows.length; j++) {
        const k = SP.normKey(rows[j][ci]), t = pb_txt(rows[j][di]);
        if (k === '' || t === '' || Object.prototype.hasOwnProperty.call(map, k)) continue;
        map[k] = t; n++;
      }
      return { ok: true, map, n, sheet: String(sh.name || '') };
    }
  }
  return { ok: false, why: 'no sheet in it has a heading row naming both a CCaR number (CCaR Record or CCaR No) and a Description' };
};

// ---------------------------------------------------------------------------------------------------------------
// §44 THE SRRB LIST. Brad, 20 Nov 2026: "a consolidated list of requirements that require an approved Service Requirements
// Review Board form ... I need anything with Yes to populate in a listing format ... the Requirement name (Plan Event
// Title), PMO, Service funding broken out by service." And of the questions asked before it was built: "One line per
// consolidated plan event title. I only want those that show Yes to populate on this list. I want all listed whether
// obligated or not. Plan Event amounts. Leave off list for No and blank."
//
//   M      the model as the switches show it (SP.buildModel with this browser's view): a service or lane switched off is
//          left out here as on every other view
//   pulls  the pulls the model was built from, to say whether any of them has an SRRB column at all
//   view   this browser's switches: a service switched off has no column
//   F      { pmo, ap, fy, q, ob }   each null/'' for all; ob 'unob': Unobligated only (§76: the rows marked Yes and not marked
//          Actual Execution, as every Unobligated list counts them; a plan event all obligated leaves the list)
//   -> { has (a pull has the column), all (lines before the pickers), n, svc: [{i, label}], picks: {pmos, aps, fys},
//        groups: [{ap, apLabel, fy, lines}], lines: [{id, ap, fy, title, ccars: [text], pmos: [{key, label}], months: [ym],
//        nodate, amt: [cents by service column], sum, other (cents of the plan event's rows not marked Yes), obl (cents of its
//        rows marked Yes and obligated, left out under Unobligated only; 0 otherwise), rows}], unob (Unobligated only is on),
//        total: {amt, sum}, byPmo: [{key, label, sum, color}], bySvc: [{label, sum}] }
// A line is one plan event title within an appropriation and fiscal year, over every CCaR record and PMO it is on: its
// rows marked Yes, added up by service. Rows of the same plan event not marked Yes are not in its amounts.
SP.srrbView = function srrbView(M, pulls, view, F) {
  const f = F || {}, unob = f.ob === 'unob';
  const has = Object.keys(pulls && typeof pulls === 'object' ? pulls : {}).some(k => pulls[k] && Array.isArray(pulls[k].headers) && pulls[k].headers.some(h => SP.normKey(h) === 'srrb'));
  const pmoAt = new Map(), pmoLabel = new Map();
  (M.pmos || []).forEach((p, i) => { pmoAt.set(p.key, i); pmoLabel.set(p.key, p.label); });
  const svcAt = pb_svcAt;
  const all = [];
  for (const b of M.blocks || []) {
    const by = new Map(), other = new Map(), obl = new Map();
    for (const r of b.rows || []) {
      const d = r.d, k = d.k.pe;
      if (!SP.srrbYes(d.srrb)) { other.set(k, (other.get(k) || 0) + r.cents); continue; }
      if (unob && d.status === 'exec') { obl.set(k, (obl.get(k) || 0) + r.cents); continue; }
      let q = by.get(k);
      if (!q) by.set(k, (q = { sp: new Map(), ccars: new Map(), pmos: new Map(), months: new Set(), nodate: false, cents: pb_zeros(), byPmo: new Map(), rows: 0 }));
      pb_tally(q.sp, String(d.pe === null || d.pe === undefined ? '' : d.pe).trim());
      const cc = String(d.ccar === null || d.ccar === undefined ? '' : d.ccar).trim();
      if (cc && !q.ccars.has(d.k.ccar)) q.ccars.set(d.k.ccar, cc);
      if (!q.pmos.has(d.k.pmo)) q.pmos.set(d.k.pmo, pmoLabel.get(d.k.pmo) || String(d.pmo || '(no PMO)').trim());
      if (typeof d.date === 'string' && /^\d{4}-\d{2}/.test(d.date)) q.months.add(d.date.slice(0, 7)); else q.nodate = true;
      q.cents[svcAt(d.svc)] += r.cents; q.rows++;
      q.byPmo.set(d.k.pmo, (q.byPmo.get(d.k.pmo) || 0) + r.cents);
    }
    for (const [k, q] of by) {
      const pmos = [...q.pmos].map(([key, label]) => ({ key, label })).sort((x, y) => (pmoAt.has(x.key) ? pmoAt.get(x.key) : 1e9) - (pmoAt.has(y.key) ? pmoAt.get(y.key) : 1e9) || pb_cmp(x.label, y.label));
      all.push({ id: b.ap + '|' + b.fy + '|' + k, ap: b.ap, apLabel: b.apLabel, fy: b.fy, key: k, title: pb_major(q.sp, '(no plan event title)'), ccars: [...q.ccars.values()], pmos,
        months: [...q.months].sort(), nodate: q.nodate, cents: q.cents, byPmo: q.byPmo, other: other.get(k) || 0, obl: obl.get(k) || 0, rows: q.rows });
    }
  }
  // the service columns: the six, in their order, and "No service" only when a marked row has none
  const svcIdx = [];
  for (let i = 0; i <= PB_NSVC; i++) if (i < PB_NSVC ? !(view && view.svc && view.svc[SP.SERVICES[i]] === false) : all.some(l => l.cents[PB_NSVC])) svcIdx.push(i);
  for (const l of all) { l.amt = svcIdx.map(i => l.cents[i] || 0); l.sum = l.cents.reduce((a, c) => a + c, 0); }
  const apAt = id => SP.APS.findIndex(a => a.id === id);
  const first = l => (l.pmos.length && pmoAt.has(l.pmos[0].key) ? pmoAt.get(l.pmos[0].key) : 1e9);
  all.sort((x, y) => apAt(x.ap) - apAt(y.ap) || x.fy - y.fy || first(x) - first(y) || pb_cmp(SP.normKey(x.title), SP.normKey(y.title)));
  const uniq = (list, key, label) => { const m = new Map(); for (const x of list) { const k = key(x); if (!m.has(k)) m.set(k, label(x)); } return [...m]; };
  const picks = {
    pmos: uniq(all.flatMap(l => l.pmos), p => p.key, p => p.label).sort((a, b) => (pmoAt.has(a[0]) ? pmoAt.get(a[0]) : 1e9) - (pmoAt.has(b[0]) ? pmoAt.get(b[0]) : 1e9) || pb_cmp(a[1], b[1])),
    aps: SP.APS.filter(a => all.some(l => l.ap === a.id)).map(a => [a.id, a.label]),
    fys: uniq(all, l => String(l.fy), l => SP.fyText(l.fy)).sort((a, b) => Number(a[0]) - Number(b[0])),
  };
  const q = SP.normKey(f.q);
  const lines = all.filter(l => (f.pmo === null || f.pmo === undefined || l.pmos.some(p => p.key === f.pmo)) && (!f.ap || l.ap === f.ap) && (!f.fy || String(l.fy) === String(f.fy))
    && (q === '' || SP.normKey(l.title).includes(q) || l.ccars.some(c => SP.normKey(c).includes(q))));
  const groups = [];
  for (const l of lines) { const g = groups[groups.length - 1]; if (g && g.ap === l.ap && g.fy === l.fy) g.lines.push(l); else groups.push({ ap: l.ap, apLabel: l.apLabel, fy: l.fy, lines: [l] }); }
  const sumOf = ls => ls.reduce((n, l) => n + l.sum, 0);
  // a plan event on two PMOs is in each one's bar by that PMO's own rows; the list names both on its one line
  const byPmo = picks.pmos.map(([key, label]) => ({ key, label, sum: lines.reduce((n, l) => n + (l.byPmo.get(key) || 0), 0), color: SP.publishColor(key, false) })).filter(x => x.sum !== 0)
    .sort((a, b) => b.sum - a.sum || pb_cmp(a.label, b.label));
  return { has, unob, all: all.length, n: lines.length, svc: svcIdx.map(i => ({ i, label: PB_UFR_SVC[i] })), picks, groups, lines,
    total: { amt: svcIdx.map((_, k) => lines.reduce((n, l) => n + l.amt[k], 0)), sum: sumOf(lines) },
    byPmo, bySvc: svcIdx.map((i, k) => ({ label: PB_UFR_SVC[i], sum: lines.reduce((n, l) => n + l.amt[k], 0) })) };
};

// §45 MANDATORY PLAN EVENTS AS UNFUNDED LINES. Brad, 20 Nov 2026: "It is looking like our Mandatory funding will not be coming
// to us and these items will need to be treated as unfundeds ... we're tracking them in CCaR until told otherwise." His
// answers: all Mandatory; none of it is obligated; "For now, let's only affect the Unfunded page"; "I have multiple Plan
// Events in a CCaR Record in some instances. On the unfunded list, they need to be viewed separately"; marked Mandatory.
//
//   SP.ufrMandatory(Mfull) -> [line]   one line a plan event within a CCaR record, appropriation and fiscal year, over its
//     rows on a Mandatory budget (SP.laneRule): { ap, fy, sheet: 'CCaR pull', row, rank: '', title (the plan event's
//     title), pmo, ccar, cents[7], total, status: 'Mandatory', exec: '', sfcb: '', mand: true, record (the record's title),
//     obligated }. Mfull is the model with every switch on. In the pull's order.
//   SP.ufrWithMandatory(ufr, Mfull, set) -> { ufr, n, cents, overlap: [text] }   the lists with those lines added to their fiscal
//     year (a year with no tracker gets an entry of its own, mandOnly: true), and the CCaR records that are on a tracker
//     and have Mandatory plan events too, to be checked for counting twice. set is the keeper's Exec ready? and SFCB
//     action for Mandatory lines ({SP.ufrMandKey(line): {exec, sfcb}}, §49).
// Nothing here changes a figure on any other page: the spend plan still counts this money as Approved (§45).
SP.ufrMandatory = function ufrMandatory(Mfull) {
  const out = [];
  let n = 0;
  for (const b of (Mfull && Mfull.blocks) || []) {
    const by = new Map();
    for (const r of b.rows || []) {
      const d = r.d;
      if (d.lane !== 'mand') continue;
      const k = d.k.ccar + '\u0001' + d.k.pe;
      let q = by.get(k);
      if (!q) by.set(k, (q = { pe: new Map(), ccar: new Map(), rec: new Map(), pmo: new Map(), cents: pb_zeros(), obligated: 0 }));
      pb_tally(q.pe, pb_txt(d.pe)); pb_tally(q.ccar, pb_txt(d.ccar)); pb_tally(q.rec, pb_txt(d.title)); pb_tally(q.pmo, pb_txt(d.pmo));
      const i = SP.SERVICES.indexOf(d.svc);
      q.cents[i < 0 ? PB_NSVC : i] += r.cents;
      if (d.status === 'exec') q.obligated += r.cents;
    }
    for (const q of by.values()) {
      out.push({ ap: b.ap, fy: b.fy, sheet: 'CCaR pull', row: ++n, rank: '', title: pb_major(q.pe, '(no plan event title)'), pmo: pb_major(q.pmo, ''), ccar: pb_major(q.ccar, ''),
        cents: q.cents, total: q.cents.reduce((a, c) => a + c, 0), status: 'Mandatory', exec: '', sfcb: '', mand: true, record: pb_major(q.rec, ''), obligated: q.obligated });
    }
  }
  return out;
};
// §49 a Mandatory line's Exec ready? and SFCB action are the keeper's (the CCaR pull has neither): kept by the line's
// appropriation, fiscal year, CCaR record and plan event title, as a ranking keeps a line, so a new pull keeps them
SP.ufrMandKey = function ufrMandKey(l) { return l.ap + '|' + l.fy + '|' + SP.normKey(l.ccar) + '\u0001' + SP.normKey(l.title); };
// §67 ONE LINE FOR A REQUIREMENT ON THE TRACKER WITH MANDATORY FUNDING NOT RECEIVED. Brad, 2 Dec 2026: "In some cases,
// mandatory funding is allocated to a requirement, but this still short funding and is on my UFR list. Can we consolidate into
// one UFR line? How do we handle a slight change in the Plan Event/Requirement Title name?" and "the tracker shows the
// shortfall beyond Mandatory": so a Mandatory plan event and the tracker's line for the same requirement are ADDED into the
// tracker's line (the tracker's title, rank, status, Exec ready? and SFCB action), each service its own sum.
// Which pairs: within an appropriation, fiscal year and CCaR record (a line with no record is never paired),
//   - the keeper's own answer for the pair first (SP.setUfrPair: 'y' combine, 'n' keep apart), kept by the pair's key;
//   - else, one tracker line and one Mandatory plan event on the record: combined, whatever the titles;
//   - else, a Mandatory plan event whose title is one tracker line's, read word by word (SP.ufrTitleWords: case, spacing,
//     punctuation and word order aside): combined;
//   - else the Mandatory plan event is a pair to confirm with the tracker line whose title is nearest it, and both lines stay
//     as they are until the keeper answers. A record on the tracker with a Mandatory plan event is never left silently
//     counted twice: each such plan event is combined, waiting for an answer, or kept apart by the keeper.
//   SP.ufrWithMandatory(ufr, Mfull, set, pairs) -> { ufr, n, cents, combined: [{ap, fy, ccar, title, n}], pairs: [{key, ap,
//     fy, ccar, trk, mand}], apart: [same], overlap: [] }   n and cents are every Mandatory plan event's, combined or not.
//     A combined line: the tracker's line with cents and total the sums, both: true, trk: {cents, total} (its own figures),
//     mand: false, parts: [{title, record, cents, total, obligated, key}] (the plan events it took in), mandCents, mandTotal,
//     mandObligated, absorbed: [rank keys of the plan events, so a ranking made before keeps quiet about them].
SP.ufrTitleWords = function ufrTitleWords(t) { return String(t ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean).sort().join(' '); };
SP.ufrPairKey = function ufrPairKey(ap, fy, ccar, mandTitle, trkTitle) { return ap + '|' + fy + '|' + SP.normKey(ccar) + '\u0001' + SP.normKey(mandTitle) + '\u0002' + SP.normKey(trkTitle); };
function pb_words(a, b) {
  const A = new Set(SP.ufrTitleWords(a).split(' ').filter(Boolean)), B = new Set(SP.ufrTitleWords(b).split(' ').filter(Boolean));
  if (!A.size || !B.size) return 0;
  let n = 0; for (const w of A) if (B.has(w)) n++;
  return 2 * n / (A.size + B.size);
}
SP.ufrWithMandatory = function ufrWithMandatory(ufr, Mfull, set, pairs) {
  const S = set && typeof set === 'object' ? set : {}, P = pairs && typeof pairs === 'object' ? pairs : {};
  const ans = k => Object.prototype.hasOwnProperty.call(P, k) ? P[k] : '';
  const lines = SP.ufrMandatory(Mfull).map(l => { const k = SP.ufrMandKey(l), v = Object.prototype.hasOwnProperty.call(S, k) && S[k] && typeof S[k] === 'object' ? S[k] : null;
    return v ? Object.assign({}, l, { exec: typeof v.exec === 'string' ? v.exec : '', sfcb: typeof v.sfcb === 'string' ? v.sfcb : '' }) : l; });
  const out = {}, src = ufr && typeof ufr === 'object' ? ufr : {};
  // the tracker's lines, copied, by appropriation, fiscal year and CCaR record
  const trk = new Map();
  for (const k of Object.keys(src)) {
    const f = src[k];
    if (!f || !Array.isArray(f.lines)) { out[k] = f; continue; }
    const ls = f.lines.map(l => Object.assign({}, l));
    out[k] = Object.assign({}, f, { lines: ls });
    for (const l of ls) { const ck = SP.normKey(l.ccar); if (ck === '') continue; const g = l.ap + '|' + l.fy + '|' + ck; if (!trk.has(g)) trk.set(g, []); trk.get(g).push(l); }
  }
  const mandOf = new Map();
  for (const m of lines) { const ck = SP.normKey(m.ccar); if (ck === '') continue; const g = m.ap + '|' + m.fy + '|' + ck; if (!mandOf.has(g)) mandOf.set(g, []); mandOf.get(g).push(m); }
  const combined = new Map(), pend = [], apart = [], taken = new Set();
  const join = (t, m) => {
    if (!t.both) { t.trk = { cents: t.cents.slice(), total: t.total }; t.both = true; t.parts = []; t.absorbed = []; t.mandCents = pb_zeros(); t.mandTotal = 0; t.mandObligated = 0; }
    t.cents = t.cents.map((c, i) => c + (m.cents[i] || 0)); t.total += m.total;
    for (let i = 0; i <= PB_NSVC; i++) t.mandCents[i] += m.cents[i] || 0;
    t.mandTotal += m.total; t.mandObligated += m.obligated || 0;
    t.parts.push({ title: m.title, record: m.record, cents: m.cents, total: m.total, obligated: m.obligated || 0, key: SP.ufrMandKey(m) });
    t.absorbed.push(SP.normKey(m.ccar) + '\u0001' + SP.normKey(m.title));
    const ck = t.ap + '|' + t.fy + '|' + SP.normKey(t.ccar) + '\u0001' + t.row;
    if (!combined.has(ck)) combined.set(ck, { ap: t.ap, fy: t.fy, ccar: t.ccar, title: t.title, n: 0 });
    combined.get(ck).n++;
    taken.add(m);
  };
  for (const [g, Ms] of mandOf) {
    const T = trk.get(g);
    if (!T) continue;
    for (const m of Ms) {
      const key = t => SP.ufrPairKey(m.ap, m.fy, m.ccar, m.title, t.title);
      const yes = T.find(t => ans(key(t)) === 'y');
      if (yes) { join(yes, m); continue; }
      // each pair the keeper kept apart is said (so it can be combined instead); the plan event is then offered with a line left
      for (const t of T) if (ans(key(t)) === 'n') apart.push({ key: key(t), ap: m.ap, fy: m.fy, ccar: m.ccar, trk: t.title, mand: m.title });
      const open = T.filter(t => ans(key(t)) !== 'n');
      if (!open.length) continue;
      if (T.length === 1 && Ms.length === 1) { join(T[0], m); continue; }
      const same = open.filter(t => SP.ufrTitleWords(t.title) === SP.ufrTitleWords(m.title));
      if (same.length === 1) { join(same[0], m); continue; }
      const best = open.slice().sort((a, b) => pb_words(m.title, b.title) - pb_words(m.title, a.title))[0];
      pend.push({ key: key(best), ap: m.ap, fy: m.fy, ccar: m.ccar, trk: best.title, mand: m.title });
      best.pend = (best.pend || []).concat([m.title]); m.pend = [best.title];
    }
  }
  // each Mandatory plan event not taken in: a line of its own after the tracker's lines of its appropriation and year
  const last = new Map();
  for (const k of Object.keys(src)) for (const l of (src[k] && Array.isArray(src[k].lines) ? src[k].lines : [])) {
    if (l.added) continue;   // §69 a line the keeper added comes after these, and takes no tracker number
    const gk = l.ap + '|' + l.fy, n = Number(l.rank);
    last.set(gk, Math.max((last.get(gk) || 0) + 1, isFinite(n) && l.rank !== '' ? n : 0));
  }
  for (const l0 of lines) {
    if (taken.has(l0)) continue;
    const gk = l0.ap + '|' + l0.fy, at = (last.get(gk) || 0) + 1;
    last.set(gk, at);
    const l = Object.assign({}, l0, { rank: String(at) });
    const k = String(l.fy);
    const f = out[k] && Array.isArray(out[k].lines) ? out[k] : { fy: l.fy, name: '', importedAt: '', lines: [], notes: [], mandOnly: true };
    out[k] = Object.assign({}, f, { lines: f.lines.concat([l]) });
  }
  return { ufr: out, n: lines.length, cents: lines.reduce((a, l) => a + l.total, 0), combined: [...combined.values()], pairs: pend, apart, overlap: [] };
};

// §69 THE KEEPER'S OWN LINES: ADD, EDIT AND DELETE ON THE UNFUNDED LIST. Brad, 2 Dec 2026: "I need the ability to have an edit
// button that allows me to change the requirement title, record number, PMO, and dollar amounts", "I will need an add and
// delete button", and "I eventually want to use this tool exclusively." Only the keeper edits (the working copy); programme
// offices bring new requirements to the SFWG. The edits sit on top of the imported tracker, so importing it again does not
// undo them: an edit is kept by the line it was made to (its CCaR record and title AS THE TRACKER HAS THEM, the key a ranking
// keeps a line by, §43), and the line keeps that key whatever the edit renames, so it keeps its rank too.
//   E   { add: [{id, ap, fy, title, ccar, pmo, cents[7], exec, sfcb, at}],          lines the keeper added
//         edit: {key: {title, ccar, pmo, cents[7], exec?, sfcb?, was: {title, ccar, pmo, cents, exec, sfcb}, at}},   a tracker line as the keeper has it
//               (exec and sfcb only where the keeper's differ from the tracker's, §74);
//               was is the tracker's line when it was edited, to say when the tracker has changed it since
//         del: {key: {line: {ap, fy, title, ccar, pmo, cents, total, added}, at}},  lines taken off (a tracker's or an added one)
//         log: [{at, act, where, title, said}] }                                    every change, newest last
//   key   'ap|fy' + U+0002 + the line's rank key: a tracker line's CCaR record and title as imported, an added line's 'add' + id
//   SP.ufrEdited(ufr, E) -> { ufr, deleted: [{key, at, line}], orphan: [{key, kind, title, ccar, where, at}], flags: [text] }
//     ufr      the lists as given with the edits in: every line carries rkKeep (its rank key); an edited line its edit (edited:
//              the fields it changed, trk: the tracker's own); an added line added: true, sheet 'Added in APEX'. A deleted
//              line is not in them. An added line of a year no tracker is loaded for is a list of its own.
//     orphan   an edit or a deletion of a line the tracker no longer has (kept, and said, until the keeper drops it)
//     flags    a line the tracker has changed since the keeper edited it: the keeper's edit is used, and this says so
const PB_ADDED_SHEET = 'Added in APEX';
SP.ufrEditKey = function ufrEditKey(ap, fy, rk) { return ap + '|' + fy + '\u0002' + rk; };
function pb_ufrSame(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
SP.ufrEdited = function ufrEdited(ufr, E) {
  const src = ufr && typeof ufr === 'object' ? ufr : {}, X = E && typeof E === 'object' ? E : {};
  const own = (o, k) => !!o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);
  const ED = X.edit && typeof X.edit === 'object' ? X.edit : {}, DL = X.del && typeof X.del === 'object' ? X.del : {}, AD = Array.isArray(X.add) ? X.add : [];
  const out = {}, used = new Set(), deleted = [], flags = [], num = r => { const n = Number(r); return r !== '' && r !== null && r !== undefined && isFinite(n) ? n : 1e9; };
  const where = (ap, fy) => SP.apLabel(ap) + ' ' + SP.fyText(fy);
  const byGroup = new Map();
  for (const fk of Object.keys(src)) {
    const f = src[fk];
    if (!f || !Array.isArray(f.lines)) { out[fk] = f; continue; }
    const lines = f.lines.map(l => Object.assign({}, l));
    out[fk] = Object.assign({}, f, { lines });
    for (const l of lines) { const gk = l.ap + '|' + l.fy; if (!byGroup.has(gk)) byGroup.set(gk, []); byGroup.get(gk).push(l); }
  }
  // each tracker line's rank key, worked out as SP.ufrRanked does on the tracker as imported. §35 a line a view-only copy wrote
  // keeps the key it was written with: the copy's lists are as the keeper's page showed them (edits in, deleted lines out),
  // and the copy's ranking is kept by those keys, which name no tracker title the copy does not show
  for (const [, all] of byGroup) {
    const seen = new Map();
    for (const l of all.slice().sort((a, b) => num(a.rank) - num(b.rank) || a.row - b.row)) {
      const base = SP.normKey(l.ccar) + '\u0001' + SP.normKey(l.title), n = (seen.get(base) || 0) + 1;
      seen.set(base, n); l.rkKeep = typeof l.rkKeep === 'string' && l.rkKeep !== '' ? l.rkKeep : n === 1 ? base : base + '\u0001' + n;
    }
  }
  for (const fk of Object.keys(out)) {
    const f = out[fk];
    if (!f || !Array.isArray(f.lines)) continue;
    const keep = [];
    for (const l of f.lines) {
      const key = SP.ufrEditKey(l.ap, l.fy, l.rkKeep);
      if (own(DL, key)) { used.add(key); f.delRk = (f.delRk || []).concat([l.rkKeep]); deleted.push({ key, at: DL[key].at || '', line: DL[key].line || { ap: l.ap, fy: l.fy, title: l.title, ccar: l.ccar, pmo: l.pmo, cents: l.cents, total: l.total } }); continue; }
      if (own(ED, key)) {
        used.add(key);
        const e = ED[key], trk = { title: l.title, ccar: l.ccar, pmo: l.pmo, cents: l.cents.slice(), exec: String(l.exec || ''), sfcb: String(l.sfcb || '') }, changed = [];
        for (const k of ['title', 'ccar', 'pmo']) if (typeof e[k] === 'string' && e[k] !== l[k]) { changed.push(k); l[k] = e[k]; }
        // §74 the keeper's Exec ready? and SFCB Action, where set, over the tracker's
        for (const k of ['exec', 'sfcb']) if (typeof e[k] === 'string' && e[k] !== trk[k]) { changed.push(k); l[k] = e[k]; }
        if (Array.isArray(e.cents) && e.cents.length === PB_NSVC + 1 && !pb_ufrSame(e.cents, l.cents)) { changed.push('cents'); l.cents = e.cents.slice(); l.total = l.cents.reduce((a, c) => a + c, 0); }
        l.trk0 = trk; l.edited = changed; l.editAt = e.at || '';
        if (e.was && typeof e.was === 'object') {
          const moved = ['title', 'ccar', 'pmo'].filter(k => typeof e.was[k] === 'string' && e.was[k] !== trk[k]).concat(Array.isArray(e.was.cents) && !pb_ufrSame(e.was.cents, trk.cents) ? ['cents'] : [])
            .concat(['exec', 'sfcb'].filter(k => typeof e[k] === 'string' && typeof e.was[k] === 'string' && e.was[k] !== trk[k]));
          if (moved.length) flags.push(where(l.ap, l.fy) + ': “' + (l.title || '(no title)') + '” — the tracker has changed its ' + moved.map(k => ({ title: 'title', ccar: 'CCaR record', pmo: 'PMO', cents: 'amounts', exec: 'Exec ready?', sfcb: 'SFCB Action' })[k]).join(', ')
            + ' since you edited it; your edit is used. “Back to the tracker’s” on the line takes the tracker’s.');
        }
      }
      keep.push(l);
    }
    f.lines = keep;
  }
  // the lines the keeper added, after the tracker's (rank '' puts them at the bottom of their group until the keeper moves them)
  AD.forEach((a, i) => {
    if (!a || typeof a !== 'object' || typeof a.id !== 'string') return;
    const rk = 'add\u0001' + a.id, key = SP.ufrEditKey(a.ap, a.fy, rk);
    const cents = Array.isArray(a.cents) && a.cents.length === PB_NSVC + 1 ? a.cents.slice() : pb_zeros();
    const l = { ap: a.ap, fy: a.fy, sheet: PB_ADDED_SHEET, row: 900000 + i, rank: '', title: String(a.title || ''), pmo: String(a.pmo || ''), ccar: String(a.ccar || ''),
      cents, total: cents.reduce((s, c) => s + c, 0), status: 'Unfunded', exec: String(a.exec || ''), sfcb: String(a.sfcb || ''), rkKeep: rk, added: true, addId: a.id, editAt: a.at || '' };
    // the ranking reads every list's delRk, so the key goes on the year's list, or any list when that year has none
    if (own(DL, key)) { used.add(key); const k0 = String(a.fy) in out && out[String(a.fy)] && Array.isArray(out[String(a.fy)].lines) ? String(a.fy) : Object.keys(out).find(k => out[k] && Array.isArray(out[k].lines)); if (k0) out[k0] = Object.assign({}, out[k0], { delRk: (out[k0].delRk || []).concat([rk]) }); deleted.push({ key, at: DL[key].at || '', line: Object.assign({ added: true }, DL[key].line || l) }); return; }
    const k = String(a.fy);
    const f = out[k] && Array.isArray(out[k].lines) ? out[k] : { fy: a.fy, name: '', importedAt: '', lines: [], notes: [], addedOnly: true };
    out[k] = Object.assign({}, f, { lines: f.lines.concat([l]) });
  });
  // an edit or deletion whose line the tracker no longer has: kept, and said
  const orphan = [];
  const split = key => { const i = key.indexOf('\u0002'), g = key.slice(0, i).split('|'); return { ap: g[0], fy: g[1] }; };
  for (const [kind, M] of [['edit', ED], ['delete', DL]]) for (const key of Object.keys(M)) {
    if (used.has(key) || /\u0002add\u0001/.test(key)) continue;
    const e = M[key] || {}, w = e.was || e.line || {}, g = split(key);
    orphan.push({ key, kind, title: String(w.title || e.title || ''), ccar: String(w.ccar || e.ccar || ''), where: where(g.ap, g.fy), at: e.at || '' });
  }
  deleted.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  return { ufr: out, deleted, orphan, flags };
};

// §43 MY RANKING OF THE UNFUNDED LIST. Brad, 20 Nov 2026: "I want the unfunded section to allow me to be able to adjust the
// rank from 1-N ... My ranking overrides any imported data. For any disconnects, flag it. Imported tables should overwrite
// all other data, based on a combination of CCaR Record and Plan Event Title."
//
// A line is known by its CCaR record and its title together (SP.normKey of each), within its appropriation and fiscal
// year: that is what a ranking is kept by, so a tracker imported again replaces every figure and word of a line and the
// ranking stays on it. Two lines of one group with the same record and title are told apart by their order on the tracker.
//
//   ranks   { 'ap|fy': [{k, c, t}] }   the keeper's order of that group, first is rank 1; c and t are the record and title
//                                      as they read when ranked, for a line the tracker no longer has
//   SP.ufrRanked(ufr, ranks) -> { ufr, groups: {'ap|fy': {n, mine, order: [k], gone}}, flags: [text] }
//     ufr      the lists as given, every line with rk (its key) and rankFile (the tracker's rank); in a group the keeper
//              has ranked, rank is the line's place 1..N: the keeper's lines in the keeper's order, then any line the
//              keeper has not ranked, in the tracker's order. A group never ranked is as the tracker has it.
//     flags    the disconnects: a line on the tracker the keeper has not ranked, a ranked line the tracker no longer has
SP.ufrRanked = function ufrRanked(ufr, ranks) {
  const out = {}, groups = {}, flags = [];
  const R = ranks && typeof ranks === 'object' ? ranks : {};
  const byGroup = new Map();
  for (const fk of Object.keys(ufr && typeof ufr === 'object' ? ufr : {}).sort()) {
    const f = ufr[fk];
    if (!f || !Array.isArray(f.lines)) { out[fk] = f; continue; }
    const lines = f.lines.map(l => Object.assign({}, l, { rankFile: l.rank }));
    out[fk] = Object.assign({}, f, { lines });
    for (const l of lines) { const gk = l.ap + '|' + l.fy; if (!byGroup.has(gk)) byGroup.set(gk, []); byGroup.get(gk).push(l); }
  }
  // §69 a line the keeper deleted is not "no longer on the tracker": its place in the ranking is kept for a Restore
  const delRk = Object.keys(ufr && typeof ufr === 'object' ? ufr : {}).flatMap(k => ufr[k] && Array.isArray(ufr[k].delRk) ? ufr[k].delRk : []);
  const num = r => { const n = Number(r); return r !== '' && r !== null && r !== undefined && isFinite(n) ? n : 1e9; };
  const name = (t, c) => '“' + (t || '(no title)') + '”' + (c ? ' (CCaR ' + c + ')' : '');
  for (const [gk, all] of byGroup) {
    // the tracker's order, and each line's key in it
    const ls = all.slice().sort((a, b) => num(a.rankFile) - num(b.rankFile) || a.row - b.row);
    const seen = new Map();
    // §69 a line the keeper edited keeps the key it had on the tracker (SP.ufrEdited), so its rank stays with it
    for (const l of ls) { const base = SP.normKey(l.ccar) + '\u0001' + SP.normKey(l.title), n = (seen.get(base) || 0) + 1; seen.set(base, n); l.rk = typeof l.rkKeep === 'string' && l.rkKeep ? l.rkKeep : n === 1 ? base : base + '\u0001' + n; }
    const mine = Array.isArray(R[gk]) ? R[gk].filter(e => e && typeof e.k === 'string') : null;
    const g = groups[gk] = { n: ls.length, mine: !!mine, order: ls.map(l => l.rk), gone: 0 };
    // §69 in a group never ranked, a line the keeper added has no tracker number: it is numbered on from the last
    if (!mine) { let top = ls.reduce((m, l) => (num(l.rankFile) !== 1e9 ? Math.max(m, num(l.rankFile)) : m), 0); for (const l of ls) if (l.added && num(l.rankFile) === 1e9) l.rank = String(++top); continue; }
    const have = new Map(ls.map(l => [l.rk, l])), at = new Set(mine.map(e => e.k));
    // §67 a Mandatory plan event ranked before it was combined into a tracker line is in that line now, not gone
    const absorbed = new Set(ls.flatMap(l => Array.isArray(l.absorbed) ? l.absorbed : []).concat(delRk));
    const order = mine.filter(e => have.has(e.k)).map(e => have.get(e.k)).concat(ls.filter(l => !at.has(l.rk)));
    const where = SP.apLabel(ls[0].ap) + ' ' + SP.fyText(ls[0].fy);
    g.order = order.map(l => l.rk);
    order.forEach((l, i) => {
      l.rank = String(i + 1);
      l.rankNew = !at.has(l.rk);
    });
    // §73 a line ranked differently from the tracker is not said, on the line or in this list (Brad, 3 Dec 2026: "Let's remove
    // the tracker position reference"): the keeper's ranking is the ranking, and the tracker's number is only where a new line starts
    const fresh = order.filter(l => l.rankNew), gone = mine.filter(e => !have.has(e.k) && !absorbed.has(e.k));
    for (const l of fresh) flags.push(where + ': ' + name(l.title, l.ccar) + (l.mand ? ' is a Mandatory plan event from the CCaR pull' : ' is on the tracker') + ' and not in your ranking; it is ' + l.rank + ', after the lines you ranked.');
    g.gone = gone.length;
    for (const e of gone) flags.push(where + ': ' + name(e.t, e.c) + (e.m ? ' is in your ranking and is not listed: it was a Mandatory plan event, and the Mandatory switch is off or the pull no longer has it.'
      : ' is in your ranking and is no longer on the tracker; it is not listed.'));
  }
  // a ranking kept for a group no loaded list has
  for (const gk of Object.keys(R)) {
    if (byGroup.has(gk) || !Array.isArray(R[gk]) || !R[gk].length) continue;
    const [ap, fy] = gk.split('|');
    groups[gk] = { n: 0, mine: true, order: [], gone: R[gk].length };
    flags.push(SP.apLabel(ap) + ' ' + SP.fyText(fy) + ': your ranking of ' + R[gk].length + ' line' + (R[gk].length === 1 ? '' : 's') + ' is kept, and no unfunded list is loaded for it.');
  }
  return { ufr: out, groups, flags };
};
// the keeper's order of a group after one line is moved to a place (1..N): every line of the group as it now stands, the
// moved one at that place; the ranked lines the tracker no longer has are kept after them
SP.ufrMove = function ufrMove(ufr, ranks, gk, key, to) {
  const X = SP.ufrRanked(ufr, ranks), g = X.groups[gk];
  if (!g || !g.order.includes(key)) return null;
  const by = new Map();
  for (const fk of Object.keys(X.ufr)) for (const l of (X.ufr[fk] && X.ufr[fk].lines) || []) if (l.ap + '|' + l.fy === gk) by.set(l.rk, l);
  const order = g.order.filter(k => k !== key);
  const pos = Math.min(order.length + 1, Math.max(1, Math.round(Number(to)) || 1));
  order.splice(pos - 1, 0, key);
  const old = ranks && Array.isArray(ranks[gk]) ? ranks[gk] : [];
  return order.map(k => Object.assign({ k, c: by.get(k).ccar || '', t: by.get(k).title || '' }, by.get(k).mand ? { m: 1 } : {})).concat(old.filter(e => e && typeof e.k === 'string' && !by.has(e.k)));
};

// §37 THE UNFUNDED LIST ON SCREEN (Brad, 19 Nov 2026: "we need to create a UFR section under Browse. Once I upload the UFR
// listing, I want the list to be seen there with other features like filtering, PMO filter, etc."). Everything the
// Unfunded (UFR) view draws, worked out here so the view only draws. Nothing is a new rule: a line's PMO and its place in
// the spend plan are SP.publishData's (the same record a published plan puts it on), so the screen and the PDFs cannot
// say different things about one unfunded line.
//   Mfull   the model with every switch on (as SP.publishData takes)
//   view    this browser's switches: a service switched off is left out of every amount, column and total here, as it is
//           on every other view. The lanes do not apply to the tracker's lines: it has none. The Mandatory lane switch takes
//           off §45's Mandatory lines (tiles.mand.hidden counts those it takes off).
//   F       { pmo, ap, fy, status, q }   each null/'' for all (there is no Exec ready picker: Brad, 19 Nov 2026, "No need for an
//           exec filter"; the Exec ready? column and the Exec ready tile stay)
//   -> { files: [{fy, name, at}], all (lines before the pickers), n, svc: [{i, label}], picks: {pmos, aps, fys, statuses},
//        groups: [{ap, apLabel, fy, lines}], lines: [line + {amt: [cents by shown service], sum, plan: null | {approved, obligated}}],
//        total: {amt, sum}, tiles: {sum, n, aps, exec: {sum, n}, sfcb: {sum, n}, only}, byPmo: [{key, label, sum, color}],
//        bySvc: [{label, sum}], skipped }
// "Exec ready" counts a line whose Exec Ready? cell begins with Y; "SFCB approved" one whose SFCB Action says approv(ed).
// ---------------------------------------------------------------------------------------------------------------
const PB_UFR_SVC = Object.freeze(['USAF', 'ANG', 'AFRC', 'STOVL', 'USMC CV', 'USN CV', 'No service']);
// whole thousands of dollars, as the tracker is kept: 1234567800 cents -> '12,346'; negative in parentheses; zero '-'
SP.fmtK = function fmtK(cents) {
  if (typeof cents !== 'number' || !isFinite(cents)) return '';
  const k = Math.round(Math.abs(cents) / 100000);
  if (k === 0) return '-';
  const t = String(k).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return cents < 0 ? '(' + t + ')' : t;
};
SP.ufrView = function ufrView(Mfull, view, ufr, pub, settings, F) {
  const f = F || {};
  const D = SP.publishData(Mfull, ufr, pub, { settings });
  const on = i => { const name = i < PB_NSVC ? SP.SERVICES[i] : SP.SVC_UNKNOWN; return !(view && view.svc && view.svc[name] === false); };
  // the record each line sits on in the spend plan, as an appropriation's published plan has it
  const recs = new Map();
  for (const d of D.docs) if (d.kind === 'ap') for (const sec of d.sections) for (const g of sec.groups) for (const r of g.records)
    recs.set(sec.ap + '|' + sec.fy + '|' + (g.prime ? '*' : g.pmoKey) + '|' + (r.key !== '' ? r.key : '\u0001' + SP.normKey(r.title)), r);
  const special = new Set(Array.isArray(Mfull.special) ? Mfull.special : []);
  const svcIdx = [];
  const raw = D.docs.filter(d => d.kind === 'ap').flatMap(d => d.ufr);
  for (let i = 0; i <= PB_NSVC; i++) if (on(i) && (i < PB_NSVC || raw.some(l => l.cents[PB_NSVC]))) svcIdx.push(i);
  // §45's Mandatory lines have a lane, and the Filter's Mandatory switch takes them off as it takes Mandatory off every other
  // page; the tracker's lines have none, and the lane switches leave them alone (§37). §67 a combined line keeps its tracker
  // part with the switch off, and is the tracker's line alone again.
  const mandLaneOn = !(view && view.lane && view.lane.mand === false);
  const all = raw.map(l0 => {
    const l = l0.both && !mandLaneOn ? Object.assign({}, l0, { cents: l0.trk.cents, total: l0.trk.total, both: false, parts: [], mandCents: pb_zeros(), mandTotal: 0, mandHid: l0.parts.length }) : l0;
    const ck = SP.normKey(l.ccar), prime = ck !== '' && special.has(ck);
    const r = recs.get(l.ap + '|' + l.fy + '|' + (prime ? '*' : l.pmoKey) + '|' + (ck !== '' ? ck : '\u0001' + SP.normKey(l.title)));
    const amt = svcIdx.map(i => l.cents[i] || 0);
    let plan = null;
    if (r && !r.ufrOnly) { plan = { approved: 0, obligated: 0 }; r.svc.forEach((x, i) => { if (on(i)) { plan.approved += x.approved; plan.obligated += x.obligated; } }); }
    // §45 a Mandatory plan event IS in the plan: what the plan carries for it is its own amount, the one listed here
    if (l.mand) plan = { approved: amt.reduce((a, b) => a + b, 0), obligated: l.obligated || 0 };
    const mandAmt = l.both ? svcIdx.map(i => l.mandCents[i] || 0) : null;
    return Object.assign({}, l, { amt, sum: amt.reduce((a, b) => a + b, 0), plan, prime, mandSum: mandAmt ? mandAmt.reduce((a, b) => a + b, 0) : 0,
      statusOut: l.both ? (l.status ? l.status + ' + Mandatory' : 'Mandatory') : l.status,
      execReady: /^\s*y/i.test(l.exec), sfcbApproved: /approv/i.test(l.sfcb), id: l.ap + '|' + l.fy + '|' + l.sheet + '|' + l.row });
  });
  const uniq = (list, key, label) => { const m = new Map(); for (const x of list) { const k = key(x); if (k !== '' && k !== null && k !== undefined && !m.has(k)) m.set(k, label(x)); } return [...m]; };
  const picks = {
    pmos: uniq(all, l => l.pmoKey, l => l.pmoLabel).sort((a, b) => pb_cmp(SP.normKey(a[1]), SP.normKey(b[1]))),
    aps: SP.APS.filter(a => all.some(l => l.ap === a.id)).map(a => [a.id, a.label]),
    fys: uniq(all, l => String(l.fy), l => SP.fyText(l.fy)).sort((a, b) => Number(a[0]) - Number(b[0])),
    statuses: uniq(all, l => l.status, l => l.status).sort((a, b) => pb_cmp(SP.normKey(a[0]), SP.normKey(b[0]))),
  };
  const q = SP.normKey(f.q);
  // a Mandatory line's rank is given before this, so a line hidden here keeps its number (review I81)
  const shown = all.filter(l => (f.pmo === null || f.pmo === undefined || l.pmoKey === f.pmo) && (!f.ap || l.ap === f.ap) && (!f.fy || String(l.fy) === String(f.fy))
    && (f.status === null || f.status === undefined || f.status === '' || l.status === f.status)
    && (!f.kind || (f.kind === 'mand' ? !!(l.mand || l.both) : !l.mand))   // §57 Show: 'trk' the tracker's lines, 'mand' the Mandatory plan events (§67 a combined line is both)
    && (q === '' || SP.normKey(l.title).includes(q) || SP.normKey(l.ccar).includes(q)));
  const lines = mandLaneOn ? shown : shown.filter(l => !l.mand), mandHidden = shown.length - lines.length + shown.reduce((n, l) => n + (l.mandHid || 0), 0);
  const sumOf = ls => ls.reduce((n, l) => n + l.sum, 0);
  const groups = [];
  for (const l of lines) { const g = groups[groups.length - 1]; if (g && g.ap === l.ap && g.fy === l.fy) g.lines.push(l); else groups.push({ ap: l.ap, apLabel: SP.apLabel(l.ap), fy: l.fy, lines: [l] }); }
  const byPmo = picks.pmos.map(([key, label]) => ({ key, label, sum: sumOf(lines.filter(l => l.pmoKey === key)), color: SP.publishColor(key, false) })).filter(x => x.sum !== 0)
    .sort((a, b) => b.sum - a.sum || pb_cmp(a.label, b.label));
  const files = Object.keys(ufr && typeof ufr === 'object' ? ufr : {}).sort().map(k => ({ fy: ufr[k].fy, name: ufr[k].name || '', at: ufr[k].importedAt || '', mandOnly: ufr[k].mandOnly === true }));
  const mand = lines.filter(l => l.mand), both = lines.filter(l => l.both);
  return { files, all: all.length, n: lines.length, svc: svcIdx.map(i => ({ i, label: PB_UFR_SVC[i] })), picks, groups, lines,
    total: { amt: svcIdx.map((_, k) => lines.reduce((n, l) => n + l.amt[k], 0)), sum: sumOf(lines) },
    tiles: { sum: sumOf(lines), n: lines.length, aps: new Set(lines.map(l => l.ap)).size, exec: { sum: sumOf(lines.filter(l => l.execReady)), n: lines.filter(l => l.execReady).length },
      sfcb: { sum: sumOf(lines.filter(l => l.sfcbApproved)), n: lines.filter(l => l.sfcbApproved).length }, only: lines.filter(l => !l.plan).length,
      mand: Object.assign({ sum: sumOf(mand) + both.reduce((n, l) => n + l.mandSum, 0), n: mand.length + both.reduce((n, l) => n + l.parts.length, 0) }, both.length ? { combined: both.length } : {}, mandHidden ? { hidden: mandHidden } : {}) },
    byPmo, bySvc: svcIdx.map((i, k) => ({ label: PB_UFR_SVC[i], sum: lines.reduce((n, l) => n + l.amt[k], 0) })),
    skipped: D.ufrSkipped.reduce((n, x) => n + x.n, 0) };
};


// ---------------------------------------------------------------------------------------------------------------
// §75 CONTINUING RESOLUTION (CR) CASH NEEDS (Brad, 4 Dec 2026: "input a time frame and then pull award data for that time
// frame blocked together by month and by service", to brief senior leaders on the cash a CR period needs). His answers:
// the money is UNOBLIGATED DISCRETIONARY funding (every counted row not Actual Execution, lane Discretionary), placed by
// its award date (the pull's Date); only the fiscal year the CR funds; the month the CR starts in is one column, every
// later month two, 1-15 and 16 to its end, through the month it ends in.
//
//   SP.crCols(start, end) -> {ok, why, fy, cols:[{from, to, label, sub}]}   dates 'YYYY-MM-DD'
//   SP.crView(M, {start, end}) -> {ok, why, fy, cols, aps:[{ap, apLabel, svcs:[{i, label, lines, amt, sum}], amt, sum, n}],
//        total:{amt, sum}, n, out:{before, nodate, after, prior, mand, obligated}}
//        offices:[{key, label, out}]
//     a line: {key, title, ccar, pmo, pmoKey, events:[{pe, date}], tags:[text], amt:[cents by column], sum}
//     offices: every PMO with money counted here or left out, in the offices' order (eng_pmoKeyCmp), each with its own out
//       (§106, item 205: the page for one PMO says what of that office's money is left out). A line's pmo is its office's
//       label, so one office is one spelling on the page and in the workbook (whose By PMO sheet finds its lines by it).
//     out: the money left out, each said beside the figures so the total is never mistaken for the whole plan:
//       before   this FY's unobligated discretionary dated before the CR starts (late, still to award)
//       nodate   the same with no award date
//       after    the same dated after the CR ends
//       prior    unobligated discretionary of an earlier FY dated inside the CR (a CR does not limit it)
//       mand     this FY's unobligated Mandatory dated inside the CR (Brad: Discretionary only)
//       obligated  this FY's Discretionary already Actual Execution dated inside the CR
// Nothing here works a figure out a second way: each cell is the counted rows' own cents (the Filter's switches and the
// model's rules apply, as they do to every figure), added by the column their date falls in.
// ---------------------------------------------------------------------------------------------------------------
function cr_ok(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  if (!m) return null;
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > cr_dim(y, mo)) return null;
  return { y, mo, d };
}
function cr_dim(y, mo) { return new Date(Date.UTC(y, mo, 0)).getUTCDate(); }
function cr_iso(y, mo, d) { return y + '-' + SP.pad2(mo) + '-' + SP.pad2(d); }
SP.crFyOf = function crFyOf(iso) { const a = cr_ok(iso); return a ? SP.fyOfMonth(a.y, a.mo) : null; };
SP.crCols = function crCols(start, end) {
  const a = cr_ok(start), b = cr_ok(end);
  if (!a || !b) return { ok: false, why: 'Enter the date the CR starts and the date it ends.' };
  if (end < start) return { ok: false, why: 'The CR ends before it starts.' };
  const fy = SP.crFyOf(start);
  if (SP.crFyOf(end) !== fy) return { ok: false, why: 'A CR funds one fiscal year: it must end by 30 Sep ' + fy + ' (' + SP.fyText(fy) + ').' };
  const M3 = SP.CAL_MONTHS, cols = [];
  const push = (y, mo, d1, d2, whole) => {
    const from = cr_iso(y, mo, d1), to = cr_iso(y, mo, d2), dim = cr_dim(y, mo);
    cols.push({ from, to, label: whole ? M3[mo - 1] + ' ' + y : d1 + '–' + d2 + ' ' + M3[mo - 1],
      sub: whole ? (d1 === 1 && d2 === dim ? 'the month' : d1 + '–' + d2 + ' ' + M3[mo - 1]) : M3[mo - 1] + ' ' + y });
  };
  // the month the CR starts in: one column, from its start (Brad: "it should just show December")
  push(a.y, a.mo, a.d, a.y === b.y && a.mo === b.mo ? b.d : cr_dim(a.y, a.mo), true);
  let y = a.y, mo = a.mo;
  for (;;) {
    mo++; if (mo > 12) { mo = 1; y++; }
    if (y > b.y || (y === b.y && mo > b.mo)) break;
    const last = y === b.y && mo === b.mo ? b.d : cr_dim(y, mo);
    push(y, mo, 1, Math.min(15, last), false);
    if (last > 15) push(y, mo, 16, last, false);
  }
  return { ok: true, why: '', fy, cols, dim: cr_dim };
};
const CR_TAG = { unprog: 'Unprogrammed', na: 'Not Allocated' };
// §75 a requirement's plan events in words, for the page and the workbook alike (Brad, 4 Dec 2026, of a record with dozens:
// "I have a ton of plan events in some records. Let's clean that up"). Up to CR_EV_NAMES are named, each with its award date;
// more are counted, and their award dates listed with how many fall on each (the first CR_EV_DATES dates, then how many more):
//   'Lot 1 (20 Dec 2026); Lot 2 (10 Jan 2027)'
//   '48 plan events: 15 Dec 2026 (46); 12 Feb 2027 (2)'
const CR_EV_NAMES = 3, CR_EV_DATES = 4;
SP.crEventsText = function crEventsText(l) {
  const ev = (l && l.events) || [], day = SP.dayWords;
  if (ev.length <= CR_EV_NAMES) return ev.map(e => e.pe + ' (' + day(e.date) + ')').join('; ');
  const by = new Map();
  for (const e of ev) by.set(e.date, (by.get(e.date) || 0) + 1);
  const dates = [...by.keys()].sort(), shown = dates.slice(0, CR_EV_DATES).map(d => day(d) + ' (' + by.get(d) + ')');
  return ev.length + ' plan events: ' + shown.join('; ') + (dates.length > CR_EV_DATES ? '; +' + (dates.length - CR_EV_DATES) + ' more dates' : '');
};
SP.crView = function crView(M, opt) {
  const o = opt || {}, C = SP.crCols(o.start, o.end);
  const zOut = () => ({ before: 0, nodate: 0, after: 0, prior: 0, mand: 0, obligated: 0 }), out = zOut();
  if (!C.ok) return { ok: false, why: C.why, fy: null, cols: [], aps: [], total: { amt: [], sum: 0 }, n: 0, out, offices: [] };
  const nc = C.cols.length, colOf = iso => { for (let i = 0; i < nc; i++) if (iso >= C.cols[i].from && iso <= C.cols[i].to) return i; return -1; };
  const pmoLabel = new Map(); (M.pmos || []).forEach(p => pmoLabel.set(p.key, p.label));
  const svcAt = pb_svcAt;
  const apMap = new Map();
  // §106 each office: the spellings its rows use (for its label) and what of its money is left out, added as out is
  const offs = new Map();
  const offOf = d => { let o = offs.get(d.k.pmo); if (!o) offs.set(d.k.pmo, (o = { sp: new Map(), out: zOut() })); pb_tally(o.sp, String(d.pmo === null || d.pmo === undefined ? '' : d.pmo).trim()); return o; };
  const left = (f, d, c) => { out[f] += c; offOf(d).out[f] += c; };
  for (const b of M.blocks || []) {
    for (const r of b.rows || []) {
      const d = r.d, dated = typeof d.date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(d.date), iso = dated ? d.date.slice(0, 10) : '';
      const inWin = dated && iso >= o.start && iso <= o.end, exec = d.status === 'exec', disc = d.lane !== 'mand';
      if (b.fy !== C.fy) { if (b.fy < C.fy && inWin && disc && !exec) left('prior', d, r.cents); continue; }
      if (!inWin) { if (disc && !exec) { if (!dated) left('nodate', d, r.cents); else if (iso < o.start) left('before', d, r.cents); else left('after', d, r.cents); } continue; }
      if (exec) { if (disc) left('obligated', d, r.cents); continue; }
      if (!disc) { left('mand', d, r.cents); continue; }
      offOf(d);
      const ci = colOf(iso);
      let A = apMap.get(b.ap);
      if (!A) apMap.set(b.ap, (A = { ap: b.ap, apLabel: b.apLabel, svc: new Map() }));
      const si = svcAt(d.svc);
      let S = A.svc.get(si);
      if (!S) A.svc.set(si, (S = new Map()));
      const k = d.k.pmo + '\u0000' + d.k.title + '\u0000' + d.k.ccar;
      let q = S.get(k);
      if (!q) S.set(k, (q = { pmoKey: d.k.pmo, sp: [new Map(), new Map(), new Map()], ev: new Map(), tags: new Set(), amt: new Array(nc).fill(0) }));
      pb_tally(q.sp[0], String(d.pmo === null || d.pmo === undefined ? '' : d.pmo).trim());
      pb_tally(q.sp[1], String(d.title === null || d.title === undefined ? '' : d.title).trim());
      pb_tally(q.sp[2], String(d.ccar === null || d.ccar === undefined ? '' : d.ccar).trim());
      const pe = String(d.pe === null || d.pe === undefined ? '' : d.pe).trim() || '(no plan event)';
      q.ev.set(SP.normKey(pe) + '\u0000' + iso, { pe, date: iso });
      if (CR_TAG[d.status]) q.tags.add(CR_TAG[d.status]);
      else if (d.status === 'other') q.tags.add(String(d.alloc || '').trim() || '(blank Alloc)');
      q.amt[ci] += r.cents;
    }
  }
  const offLabel = new Map();
  for (const [k, o] of offs) offLabel.set(k, pmoLabel.get(k) || pb_major(o.sp, '') || '(no PMO)');
  const zero = () => new Array(nc).fill(0), add = (x, y) => { for (let i = 0; i < nc; i++) x[i] += y[i]; return x; }, sum = a => a.reduce((n, c) => n + c, 0);
  const aps = [], total = zero();
  let n = 0;
  for (const A0 of SP.APS) {
    const A = apMap.get(A0.id);
    if (!A) continue;
    const svcs = [], apAmt = zero();
    for (const si of [...A.svc.keys()].sort((x, y) => x - y)) {
      const lines = [...A.svc.get(si).values()].map(q => {
        const title = pb_major(q.sp[1], '(no title)'), ccar = pb_major(q.sp[2], ''), pmo = offLabel.get(q.pmoKey);
        return { key: q.pmoKey + '|' + SP.normKey(title) + '|' + SP.normKey(ccar), title, ccar, pmo, pmoKey: q.pmoKey,
          events: [...q.ev.values()].sort((x, y) => pb_cmp(x.date, y.date) || pb_cmp(x.pe, y.pe)), tags: [...q.tags].sort(), amt: q.amt, sum: sum(q.amt) };
      }).filter(l => l.sum !== 0 || l.amt.some(c => c !== 0))
        .sort((x, y) => y.sum - x.sum || pb_cmp(SP.normKey(x.title), SP.normKey(y.title)) || pb_cmp(x.ccar, y.ccar));
      if (!lines.length) continue;
      const amt = lines.reduce((t, l) => add(t, l.amt), zero());
      svcs.push({ i: si, label: PB_UFR_SVC[si], lines, amt, sum: sum(amt) });
      add(apAmt, amt); n += lines.length;
    }
    if (!svcs.length) continue;
    aps.push({ ap: A.ap, apLabel: A.apLabel, svcs, amt: apAmt, sum: sum(apAmt), n: svcs.reduce((t, s) => t + s.lines.length, 0) });
    add(total, apAmt);
  }
  const offices = [...offs.keys()].sort(eng_pmoKeyCmp).map(k => ({ key: k, label: offLabel.get(k), out: offs.get(k).out }));
  return { ok: true, why: '', fy: C.fy, start: o.start, end: o.end, cols: C.cols, aps, total: { amt: total, sum: sum(total) }, n, out, offices };
};
// §106 CR CASH NEEDS FOR ONE PMO (item 205; Brad, 15 Dec 2026: "Add new feature to also filter CR needs by PMO."). Every
// figure is SP.crView's own: one office's page keeps the lines that name it and adds its services, appropriations and total up
// from them as crView adds the whole; what is left out is the office's own (crView counts it as it goes). Nothing is worked
// out a second way, so the offices add up to the roll-up in every period. The workbook is always the whole portfolio (Brad:
// "The Excel pulls everything"); its By PMO sheet is SP.crByPmo's.
//   SP.crPmosOf(V) -> [{key, label}]            every office crView names, in the offices' order
//   SP.crPmoOf(V, key) -> V for that office, with pmo:{key, label}; V itself for null (All PMOs)
//   SP.crByPmo(V) -> [{key, label, amt, sum, n}]  each office with a line in the CR, its need by period, in the same order
SP.crPmosOf = function crPmosOf(V) { return (V && V.offices ? V.offices : []).map(o => ({ key: o.key, label: o.label })); };
SP.crPmoOf = function crPmoOf(V, key) {
  if (!V || !V.ok || key === null || key === undefined) return V;
  const off = (V.offices || []).find(o => o.key === key) || null, nc = V.cols.length;
  const zero = () => new Array(nc).fill(0), add = (x, y) => { for (let i = 0; i < nc; i++) x[i] += y[i]; return x; }, sum = a => a.reduce((n, c) => n + c, 0);
  const aps = [], total = zero();
  let n = 0;
  for (const A of V.aps) {
    const svcs = [], apAmt = zero();
    for (const S of A.svcs) {
      const lines = S.lines.filter(l => l.pmoKey === key);
      if (!lines.length) continue;
      const amt = lines.reduce((t, l) => add(t, l.amt), zero());
      svcs.push({ i: S.i, label: S.label, lines, amt, sum: sum(amt) });
      add(apAmt, amt); n += lines.length;
    }
    if (!svcs.length) continue;
    aps.push({ ap: A.ap, apLabel: A.apLabel, svcs, amt: apAmt, sum: sum(apAmt), n: svcs.reduce((t, s) => t + s.lines.length, 0) });
    add(total, apAmt);
  }
  const out = off ? Object.assign({}, off.out) : { before: 0, nodate: 0, after: 0, prior: 0, mand: 0, obligated: 0 };
  return Object.assign({}, V, { aps, total: { amt: total, sum: sum(total) }, n, out, offices: off ? [off] : [], pmo: { key, label: off ? off.label : key } });
};
SP.crByPmo = function crByPmo(V) {
  if (!V || !V.ok) return [];
  const nc = V.cols.length, by = new Map();
  for (const A of V.aps) for (const S of A.svcs) for (const l of S.lines) {
    let o = by.get(l.pmoKey);
    if (!o) by.set(l.pmoKey, (o = { key: l.pmoKey, label: l.pmo, amt: new Array(nc).fill(0), sum: 0, n: 0 }));
    for (let i = 0; i < nc; i++) o.amt[i] += l.amt[i];
    o.sum += l.sum; o.n++;
  }
  return [...by.values()].sort((a, b) => eng_pmoKeyCmp(a.key, b.key));
};
// the line under the title on one office's page
SP.crPmoLine = function crPmoLine(P) {
  return 'PMO: ' + P.label + ' only. Every figure is this office’s; All PMOs shows the whole portfolio. The Excel download is always the whole portfolio, with a By PMO sheet.';
};
