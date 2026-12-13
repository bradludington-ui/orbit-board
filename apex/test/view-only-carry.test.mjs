// WHAT A VIEW-ONLY COPY CARRIES (CONTRACT §35). Brad, 5 Dec 2026, on the readiness review: the copy "carries only what its
// screens show": no deleted Unfunded lines, no tracker originals, no Settings or Import Report sheet in its workbook, and Raw
// Data sheets with only the columns some screen or export of the copy uses. The people's names, left out then, are carried
// again (§81, Brad, 5 Dec 2026: "Names need to stay. This isn't PII."): the copy's Raw Data sheets print them. A copy is a file anyone can open
// in a blank APEX with Import from last version, so what it leaves out has to be out of the FILE, not only off its screens.
// Invented data throughout.
//
// The copy (C) is held to two things at once, on a plan with something in every part of it:
//   1. NOTHING IT LEAVES OUT IS IN IT. Every column of every row of both pulls holds its own word (the people's names among
//      them: those, and only those, of the pull on screen are in it, §81), the BAE report has columns nothing reads, an unfunded line is deleted and one edited (the tracker's originals),
//      the edits are logged, the ranking names a line the tracker no longer has, the SFWG has notes. None of those words is
//      anywhere in the copy's file, and no pull row says which file it was read from.
//   2. IT SHOWS WHAT A PAGE HOLDING ALL OF IT WOULD SHOW. F is the keeper's whole plan opened as a view-only page (the copy as
//      it was written before 5 Dec 2026). F and C are drawn view by view, with every picker tried and every opener pressed,
//      Help too, and every export is made in both -- the workbook, each list, the CR workbook, every spend plan PDF, both PDF
//      zips and (in Chromium) every picture -- and each is the same, to the byte (an export's clock aside). A screen or export
//      that starts to read a column the copy leaves out shows it in F and not in C, and this fails: such a column belongs in
//      SP.COPY_COLS (30-import.js).
// Also held: the copy's Unfunded lists are the keeper's as shown (A1); its workbook has no Settings or Import Report sheet
// and its Raw Data and BAE Report sheets only the columns it holds (A2, A3); its words send no reader to a view it lacks (A4);
// a plan taken out of a copy says it was one and what it lacks (A6); and the version (SP.VERSION) is in Help, in a saved
// file and in a copy.
//
//   node apex/test/view-only-carry.test.mjs
process.env.TZ = 'America/New_York';
import { inflateRawSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadTool, pageHtml, checks, scratchDir } from './harness.mjs';

const C = checks('view-only-carry');
const J = x => JSON.stringify(x);
const settle = (ms = 15) => new Promise(res => setTimeout(res, ms));
const errs = t => t.errors.filter(e => !/^Not implemented: (Window's scrollTo\(\) method|HTMLInputElement\.prototype\.click|HTMLCanvasElement)/.test(String(e)));
const NOW = '2026-11-20T15:00:00.000Z';

// ---- THE PULLS. The 32 headings of CONTRACT §2 (SP.RAW_HEADERS, read from the page once it is open), then SRRB (§44, read by
// its heading) and a column nothing reads.
let HEAD32 = [], HEADERS = [];
const heads = S => { HEAD32 = [...S.RAW_HEADERS]; HEADERS = HEAD32.concat(['SRRB', 'Spare Note']); };
// the people's names (Brad, 5 Dec 2026: "Names need to stay. This isn't PII.": a copy carries them, §81), restated here as his
// decision, not read from the tool
const PEOPLE = ['Contracting POC', 'Material Lead', 'PM/TPOC'];
// a column's own word in one row of one pull: "zq" (found nowhere else), the heading's letters, the pull and the row
const slug = h => h.replace(/[^A-Za-z]/g, '');
const tok = (h, p, i) => 'zq' + slug(h) + '-' + p + i;
const pad = n => String(n).padStart(2, '0');
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => q(o[h])).join(','))).join('\n');
const NA = 'Not Allocated', EX = 'Actual Execution is allocated', AV = 'Air Vehicle (AV)', PP = 'Propulsion (PP)';
const BU = { usaf: 'USAF O&M- Tessa Base Discretionary', mand: 'USAF O&M- Tessa Base Mandatory', usn: 'USN CV O&M Tessa', ff: 'USAF APN Tessa Full Fund',
  ffSheet: 'USAF APN Tessa Base Lot', sp: 'USAF APN Spares Tessa Base Initial', none: 'Tessa Unplaced Line' };
// a row: what the screens read is given; every other column gets its own word. Month, read as a date, gets a day of 2031
// that nothing else holds.
let rowNo = 0;
function row(p, o) {
  const i = ++rowNo, r = {};
  for (const h of HEADERS) r[h] = tok(h, p, i);
  r.Month = '2031-' + (p === 'a' ? '01' : '02') + '-' + pad(i % 28 + 1);
  r['Event Description'] = 'Event words ' + p + i; r['PMT PID#'] = 'PID-' + p + i; r['Sub-PMO'] = o.sub || 'Sub One'; r.SRRB = o.srrb || '';
  return Object.assign(r, { FY: o.fy || 2027, 'CCaR No': o.ccar, Title: o.title, Budget: o.budget, 'Plan Event': o.pe, Date: o.date, Amount: o.amt, Alloc: o.alloc || NA, PMO: o.pmo || AV });
}
// pull a (the earlier one, the 9 Oct import) and pull b (the 9 Nov import): seven O&M plan events move later between them, so
// What moved has more than it lists
function pull(p) {
  rowNo = p === 'a' ? 0 : 100;
  const later = d => (p === 'a' ? d : d.replace(/^2026-12/, '2027-05'));
  const om = [
    row(p, { ccar: 'TC0001', title: 'Tessa One', budget: BU.usaf, pe: 'Depot Work', date: '2026-11-15', amt: '1000000', srrb: 'Yes', sub: 'Sub Alpha' }),
    row(p, { ccar: 'TC0001', title: 'Tessa One', budget: BU.usaf, pe: 'Depot Work Two', date: '2026-10-20', amt: '500000', alloc: EX, sub: 'Sub Alpha' }),
    row(p, { ccar: 'TC0002', title: 'Tessa Two', budget: BU.usn, pe: 'Repair', date: '2027-02-01', amt: '3000000', pmo: PP, srrb: 'No', sub: 'Sub Bravo' }),
    row(p, { ccar: 'TC0003', title: 'Tessa Three', budget: BU.mand, pe: 'Mand Event', date: '2027-03-01', amt: '2000000' }),
    row(p, { ccar: 'TC0004', title: 'Tessa Four', budget: BU.mand, pe: 'Echo Mand Part', date: '2027-04-01', amt: '700000', pmo: PP }),
    ...[5, 6, 7, 8, 9, 10, 11].map(n => row(p, { ccar: 'TC00' + pad(n), title: 'Tessa ' + n, budget: BU.usaf, pe: 'Move ' + n, date: later('2026-12-' + pad(n)), amt: String(n * 100000 + 50000), pmo: n % 2 ? AV : PP, srrb: n === 7 ? 'Y' : '' })),
    row(p, { ccar: 'TC0012', title: 'Tessa Twelve', budget: BU.usaf, pe: 'Unread', date: '2027-01-05', amt: 'not a figure' }),
  ];
  const ff = [
    row(p, { ccar: 'TC0020', title: 'Foxtrot Lot', budget: BU.ff, pe: 'Lot Buy', date: '2026-12-01', amt: '4000000', pmo: PP }),
    row(p, { ccar: 'TC0021', title: 'Foxtrot Sheet', budget: BU.ffSheet, pe: 'By Its Sheet', date: '2027-03-15', amt: '1500000', alloc: EX }),
    row(p, { fy: 2025, ccar: 'TC0022', title: 'Foxtrot Old', budget: BU.ff, pe: 'Old Money', date: '2025-03-01', amt: '800000' }),
  ];
  const sp = [row(p, { ccar: 'TC0030', title: 'Golf Kit', budget: BU.sp, pe: 'Spares Kit', date: '2027-02-15', amt: '600000', pmo: PP, srrb: 'Y' })];
  const misc = [row(p, { ccar: 'TC0040', title: 'Hotel Loose', budget: BU.none, pe: 'Loose', date: '2027-01-20', amt: '250000' })];
  return [{ name: 'om.csv', data: csv(om) }, { name: 'FF pull.csv', data: csv(ff) }, { name: 'spares.csv', data: csv(sp) }, { name: 'misc.csv', data: csv(misc) }];
}
// ---- THE BAE REPORT: the four columns read, Budget Flex 02 (§17.1), and three columns nothing reads; a total row; an earlier
// report the later one replaces
const BH = ['Budget Name', 'Budget FY Numeric', 'Budget Approved Amount', 'Budget Authorized Amount', 'Budget Flex 02', 'APPN SFIS', 'Budget Exec Years', 'Fund Owner'];
function bae(p, stamp) {
  const rows = [[BU.usaf, 2027, 9000000, 8000000], [BU.mand, 2027, 4000000, 4000000], [BU.usn, 2027, 3500000, 3000000], [BU.ff, 2027, 6000000, 5000000],
    [BU.sp, 2027, 1000000, 900000], ['USAF O&M- Tessa Spare Budget', 2027, 1200000, 1000000]];
  const out = rows.map((r, i) => r.concat([p === 'a' ? 'zqOldFlex' + i : '', tok('APPN SFIS', 'bae' + p, i), tok('Budget Exec Years', 'bae' + p, i), tok('Fund Owner', 'bae' + p, i)]));
  out.push(['', '', rows.reduce((s, r) => s + r[2], 0), rows.reduce((s, r) => s + r[3], 0), '', tok('APPN SFIS', 'bae' + p, 'total'), '', '']);
  return { name: 'Report__BAE_ALL_Services_USAF_and_DoN_' + stamp + '.csv', data: [BH.join(',')].concat(out.map(r => r.map(q).join(','))).join('\n') };
}
// ---- THE UFR TRACKER, FY2027, $K
const K = k => k * 100000;
const tl = (ap, rank, title, pmo, ccar, svc, k, exec, sfcb) => { const c = [0, 0, 0, 0, 0, 0, 0]; c[svc] = K(k);
  return { ap, fy: 2027, sheet: ap === 'om' ? 'O&M' : ap === 'ff' ? 'Full Fund' : 'Spares', row: 9 + rank, rank: String(rank), title, pmo, ccar, cents: c, total: K(k), status: 'Unfunded', exec, sfcb }; };
const TRK = { ok: true, fy: 2027, name: 'UFR Tracker FY27.xlsx', unit: 1000, tabs: [], notes: ['O&M row 14: no CCaR number'], ignored: [], lines: [
  tl('om', 1, 'Alpha Rework', 'AV', 'TC0001', 0, 100, 'Yes', 'Approved'), tl('om', 2, 'Bravo zqOrigBravo', 'PP', 'TC0002', 5, 200, 'No', 'Deferred'),
  tl('om', 3, 'Charlie zqDeletedCharlie', 'AV', 'TC0005', 0, 300, '', ''), tl('om', 4, 'Delta Support', 'PP', 'TC0099', 0, 400, '', ''),
  tl('om', 5, 'Echo Combined', 'PP', 'TC0004', 0, 150, '', ''), tl('om', 6, 'Echo Second', 'PP', 'TC0004', 0, 60, '', ''),
  tl('ff', 1, 'Foxtrot Need', 'AV', 'TC0020', 0, 250, '', ''), tl('sp', 1, 'Golf Need', 'PP', 'TC0030', 0, 50, '', '')] };

// ---- reading what a page writes
// a .xlsx or .zip's parts, read with Node's own inflate
function unzip(u8) {
  const b = Buffer.from(u8), out = {};
  let e = b.length - 22; while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--;
  let p = b.readUInt32LE(e + 16);
  for (let i = 0, n = b.readUInt16LE(e + 10); i < n; i++) {
    const meth = b.readUInt16LE(p + 10), csz = b.readUInt32LE(p + 20), nl = b.readUInt16LE(p + 28), xl = b.readUInt16LE(p + 30), cl = b.readUInt16LE(p + 32), off = b.readUInt32LE(p + 42);
    const name = b.slice(p + 46, p + 46 + nl).toString();
    const ds = off + 30 + b.readUInt16LE(off + 26) + b.readUInt16LE(off + 28), data = b.slice(ds, ds + csz);
    out[name] = meth === 8 ? inflateRawSync(data) : data;
    p += 46 + nl + xl + cl;
  }
  return out;
}
// a download as text to compare: a zip's parts by name (a workbook's clock in docProps/core.xml set aside), else its bytes
function asText(d) {
  const u8 = d.bytes instanceof Uint8Array ? d.bytes : typeof d.bytes === 'string' ? Buffer.from(d.bytes, 'utf8') : new Uint8Array(d.bytes);
  if (u8.length > 4 && u8[0] === 0x50 && u8[1] === 0x4b) {
    const z = unzip(u8);
    return Object.keys(z).sort().map(k => k + '\n' + (k === 'docProps/core.xml' ? z[k].toString('utf8').replace(/<dcterms:(created|modified)[^>]*>[^<]*</g, '<dcterms:$1>') : z[k].toString('latin1'))).join('\n---\n');
  }
  return Buffer.from(u8).toString('latin1');
}
// the text of a workbook's sheets, by name
function sheetsOf(u8) {
  const z = unzip(u8), wb = z['xl/workbook.xml'].toString('utf8'), rels = z['xl/_rels/workbook.xml.rels'].toString('utf8');
  const ss = z['xl/sharedStrings.xml'] ? [...z['xl/sharedStrings.xml'].toString('utf8').matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => m[1].replace(/<[^>]+>/g, '')) : [];
  const out = {};
  for (const m of wb.matchAll(/<sheet [^>]*name="([^"]*)"[^>]*r:id="([^"]*)"/g)) {
    const target = new RegExp('Id="' + m[2] + '"[^>]*Target="([^"]*)"').exec(rels) || new RegExp('Target="([^"]*)"[^>]*Id="' + m[2] + '"').exec(rels);
    const xml = z['xl/' + target[1].replace(/^\/?xl\//, '')].toString('utf8');
    const rows = [...xml.matchAll(/<row [^>]*>([\s\S]*?)<\/row>/g)].map(r => [...r[1].matchAll(/<c ([^>]*?)(\/>|>([\s\S]*?)<\/c>)/g)].map(c => {
      const t = /t="([^"]*)"/.exec(c[1]), v = /<v>([\s\S]*?)<\/v>/.exec(c[3] || ''), is = /<is>([\s\S]*?)<\/is>/.exec(c[3] || '');
      if (t && t[1] === 's' && v) return ss[Number(v[1])];
      if (is) return is[1].replace(/<[^>]+>/g, '');
      return v ? v[1] : '';
    }));
    out[m[1].replace(/&amp;/g, '&')] = rows;
  }
  return out;
}

async function boot(html) {
  const t = loadTool({ html });
  for (let i = 0; i < 200 && !t.window.document.getElementById('uiMain'); i++) await settle(5);
  const W = t.window, doc = W.document, S = t.SP, got = [];
  S.download = (name, bytes, mime) => { got.push({ name, bytes, mime }); return name; };
  const X = { t, W, doc, S, got, main: () => doc.getElementById('uiMain'),
    async click(el) { el.dispatchEvent(new W.MouseEvent('click', { bubbles: true })); await settle(); },
    async change(el) { el.dispatchEvent(new W.Event('change', { bubbles: true })); await settle(); },
    async view(v) { await X.click(doc.querySelector('#uiNav [data-act=view][data-v="' + v + '"]')); return X.main(); },
    // a download started by a click: waits for it
    async take(el) { const n = got.length; await X.click(el); for (let i = 0; i < 400 && got.length === n; i++) await settle(10); return got.length > n ? got[got.length - 1] : null; } };
  return X;
}

// EVERY STATE A READER CAN REACH, DRAWN: each view of the menu, its folds open; each of its pickers at each of its choices;
// each of its openers pressed (a requirement, a line, a tab, a group); every view again with the Mandatory lane off and with
// USN CV off; and Help. -> [[what, the page's #app as drawn]]. look(what, root) sees each state too.
const OPEN = new Set(['findsel', 'reqopen', 'reqfind', 'pmogo', 'tg', 'ufrap', 'ufrkind', 'ufropen', 'crtab', 'srrbob', 'ovfy']);
// after each press the view goes back as it was, so every press starts from the view as drawn: a choice of a segmented
// control (SEG) is put back to the one it had, a fold or an opened line (TOG) is pressed again
const SEG = new Set(['ufrap', 'ufrkind', 'srrbob', 'crtab', 'ovfy']), TOG = new Set(['tg', 'ufropen', 'findsel']);
async function walk(P, look) {
  const out = [], app = () => P.doc.getElementById('app');
  const snap = what => { for (const d of P.main().querySelectorAll('details')) d.open = true; out.push([what, app().innerHTML]); if (look) look(what, app()); };
  // a control by its data-fkey (the page's own name for it), else its action and place
  const keyOf = (el, i) => el.getAttribute('data-fkey') || el.getAttribute('data-act') + '#' + i;
  const find = (sel, k) => [...P.main().querySelectorAll(sel)].find((el, i) => keyOf(el, i) === k);
  const views = [...P.doc.querySelectorAll('#uiNav [data-act=view]')].map(b => b.getAttribute('data-v'));
  for (const v of views) {
    await P.view(v); snap(v);
    const SEL = 'select[data-act]';
    for (const k of [...P.main().querySelectorAll(SEL)].map(keyOf)) {
      const s0 = find(SEL, k);
      if (!s0) continue;
      const was = s0.value;
      for (const val of [...s0.options].map(o => o.value)) { const s = find(SEL, k); if (!s) break; s.value = val; await P.change(s); snap(v + ' ' + k + '=' + val); }
      const s = find(SEL, k); if (s) { s.value = was; await P.change(s); }
    }
    const BTN = 'button[data-act]';
    const was = {};
    [...P.main().querySelectorAll(BTN)].forEach((b, i) => { if (SEG.has(b.getAttribute('data-act')) && b.getAttribute('aria-pressed') === 'true') was[b.getAttribute('data-act')] = keyOf(b, i); });
    for (const k of [...P.main().querySelectorAll(BTN)].map((b, i) => [b, i]).filter(x => OPEN.has(x[0].getAttribute('data-act'))).map(x => keyOf(x[0], x[1]))) {
      const b = find(BTN, k);
      if (!b) { out.push([v + ' ' + k, '(not there)']); continue; }
      const act = b.getAttribute('data-act');
      await P.click(b); snap(v + ' ' + k);
      await P.view(v);
      const back = TOG.has(act) ? find(BTN, k) : SEG.has(act) && was[act] ? find(BTN, was[act]) : null;
      if (back) { await P.click(back); await P.view(v); }
    }
  }
  const sw = sel => P.doc.querySelector('#uiFilters ' + sel);
  for (const [what, sel] of [['Mandatory lane off', 'input[data-act=lane][data-l=mand]'], ['USN CV off', 'input[data-act=svc][data-i="' + P.S.SERVICES.findIndex(x => /USN CV/.test(x)) + '"]']]) {
    const i0 = sw(sel);
    if (!i0) throw new Error('walk: no switch ' + sel + ' on ' + P.t.ev('ui.view') + ': ' + (P.doc.getElementById('uiFilters') ? P.doc.getElementById('uiFilters').innerHTML.slice(0, 300) : 'no #uiFilters'));
    i0.checked = false; await P.change(i0);
    for (const v of views) { await P.view(v); snap(v + ' (' + what + ')'); }
    const i1 = sw(sel); i1.checked = true; await P.change(i1);
  }
  await P.click(P.doc.querySelector('[data-act=help]')); snap('help');
  return out;
}
// every export a reader can make: the workbook, the four lists, the CR workbook, each spend plan PDF and both zips
async function downloads(P) {
  const out = [];
  // each with the message the page shows once it is made
  const take = async (what, el) => { const d = el ? await P.take(el) : null, m = P.doc.getElementById('uiMsg'); out.push([what, d ? d.name : '(none)', d ? asText(d) : '', m ? m.textContent : '']); };
  await P.view('overview');
  await take('Export Excel', P.doc.querySelector('[data-act=export]'));
  for (const v of ['find', 'mypmo', 'ufr', 'srrb']) { await P.view(v); await take('list: ' + v, P.main().querySelector('button[data-act=listdl]')); }
  await P.view('cr'); await take('CR cash needs', P.main().querySelector('button[data-act=crdl]'));
  await P.view('publish');
  for (const k of [...P.main().querySelectorAll('button[data-act=pubdoc], button[data-act=pubzip]')].map(b => b.getAttribute('data-fkey'))) {
    await P.view('publish');
    await take(k, [...P.main().querySelectorAll('button[data-act]')].find(b => b.getAttribute('data-fkey') === k));
  }
  return out;
}
// A4 the words a view-only copy must not show its reader: views and buttons it has not got, and importing. Help is the
// keeper's guide too (review I08): its opening note names each of these as the keeper's, and is checked on its own.
const NOT_IN_A_COPY = /\b(Import report|Import Report|What changed|What Changed|Settings|Manage data|Data checks|Set up)\b|\bImport (a|the|CCaR|from|unfunded)\b|\bimport a newer\b|\bSave\b(?! (picture|all pictures))/;
function scanWords(what, root, hits) {
  if (what === 'help') return;
  const W = root.ownerDocument.defaultView;
  const walkT = n => { for (const c of n.childNodes) {
    if (c.nodeType === 3) { const m = NOT_IN_A_COPY.exec(c.textContent); if (m) hits.push(what + ': “' + m[0] + '” in “' + c.textContent.trim().slice(0, 120) + '”'); }
    else if (c.nodeType === 1 && !c.hasAttribute('hidden') && c.tagName !== 'SCRIPT' && c.tagName !== 'STYLE') {
      const t = c.getAttribute('title') || c.getAttribute('aria-label') || '';
      const m = NOT_IN_A_COPY.exec(t); if (m) hits.push(what + ': “' + m[0] + '” in the tip “' + t.slice(0, 120) + '”');
      walkT(c);
    } } };
  walkT(root);
  if (W && hits.length > 200) hits.length = 200;
}
// where two drawings first part, for a failure's detail
function firstDiff(a, b) { let i = 0; while (i < a.length && a[i] === b[i]) i++; return 'F: …' + a.slice(Math.max(0, i - 160), i + 240) + '\nC: …' + b.slice(Math.max(0, i - 160), i + 240); }

const tmp = scratchDir('sfcbsp-vocarry-');
try {
  // ============================================================== the keeper's plan, with something in every part of it
  const A = await boot(pageHtml({}));
  const S = A.S;
  heads(S);
  C.chk('(fixture) the pull has the 32 columns, the people’s names among them', HEAD32.length === 32 && PEOPLE.every(h => HEAD32.includes(h)), J(HEAD32));
  S.applyImport(await S.parseFiles(pull('a').concat([bae('a', '2026-10-08_093000')]), { now: '2026-10-09T12:00:00.000Z' }));
  S.applyImport(await S.parseFiles(pull('b').concat([bae('b', '2026-11-08_093000')]), { now: '2026-11-09T12:00:00.000Z' }));
  S.setSettings({ asOf: '2026-10', firstFY: 2026, authorized: { 'om|2027': 950000000 }, special: ['TC0002'] });
  S.setPublish({ program: 'Tessa Program Office', desc: { [S.normKey('TC0001')]: 'A typed description of Tessa One' }, fm: { om: 'O. Lead', ff: 'F. Lead' } });
  C.chk('the keeper’s tracker loads', S.setUfr(TRK, '2026-11-10T12:00:00.000Z') === true);
  C.chk('the Mandatory switch goes on', S.setUfrMandatory(true) === true);
  await settle(40);
  const P0 = A.t.ev('ui_pubState()');
  const omLines = () => Object.values(A.t.ev('ui_pubState()').ufrAll).flatMap(f => f.lines).filter(l => l.ap === 'om' && l.fy === 2027);
  const byTitle = t => omLines().find(l => l.title === t);
  const key = l => S.ufrEditKey(l.ap, l.fy, l.rk);
  // a line added, one edited (the tracker's original kept as "was"), a ranking (with a line the tracker no longer has), then a
  // line deleted that the ranking holds (kept for Restore), the Mandatory answers, a pair answer, and the SFWG's notes
  const add = S.ufrAddLine({ ap: 'om', fy: 2027, title: 'India Added', ccar: 'TC0001', pmo: 'AV', cents: [K(120), 0, 0, 0, 0, 0, 0] }, '2026-11-11T12:00:00.000Z');
  C.chk('a line is added', add.ok === true, J(add));
  const bravo = byTitle('Bravo zqOrigBravo');
  const ed = S.ufrEditLine(key(bravo), { title: 'Bravo Rework', ccar: 'TC0002', pmo: 'PP', cents: [0, 0, 0, 0, 0, K(250), 0] },
    { title: bravo.title, ccar: bravo.ccar, pmo: bravo.pmo, cents: bravo.cents, exec: bravo.exec, sfcb: bravo.sfcb }, '2026-11-11T13:00:00.000Z');
  C.chk('a tracker line is edited', ed.ok === true, J(ed));
  const want = ['Delta Support', 'India Added', 'Mand Event', 'Alpha Rework', 'Bravo Rework', 'Charlie zqDeletedCharlie', 'Echo Combined', 'Echo Second'];
  const entries = want.map(t => byTitle(t)).filter(Boolean).map(l => Object.assign({ k: l.rk, c: l.ccar, t: l.title }, l.mand ? { m: 1 } : {}));
  C.eq('every line to rank is found', entries.length, want.length);
  C.chk('the keeper ranks them, a line the tracker no longer has kept in the ranking', S.setUfrRank('om|2027', entries.concat([{ k: 'zqstale\u0001zqstalerank', c: 'ZQSTALECC', t: 'zqStaleRank' }])) === true);
  const charlie = byTitle('Charlie zqDeletedCharlie');
  C.chk('a ranked line is deleted', S.ufrDeleteLine(key(charlie), Object.assign({}, charlie), '2026-11-12T12:00:00.000Z') === true);
  const mandEv = byTitle('Mand Event');
  C.chk('a Mandatory line’s SFCB Action is set', S.setUfrMandStatus(S.ufrMandKey(mandEv), 'sfcb', 'Deferred') === true);
  C.chk('… and one for a plan event the pull no longer has', S.setUfrMandStatus('om|2027|zqstalemand\u0001zqstalemandtitle', 'sfcb', 'Approved') === true);
  C.chk('a pair is answered: combine', S.setUfrPair(S.ufrPairKey('om', 2027, 'TC0004', 'Echo Mand Part', 'Echo Combined'), 'y') === true);
  C.chk('… and one for a line the tracker no longer has', S.setUfrPair(S.ufrPairKey('om', 2027, 'TC0098', 'zqStalePairMand', 'zqStalePairTrk'), 'n') === true);
  C.chk('the SFWG has a note and a tick', S.sfwgSetNote('om|2027|x', 'zqSfwgNote words') !== false && S.sfwgSetDiscussed('om|2027|x', true) !== false);
  await settle(40);
  C.chk('the keeper’s plan holds what the copy must not: an edit’s original, a deleted line, a log', !!(S.state.ufrEdits && S.state.ufrEdits.log.length >= 3 && Object.keys(S.state.ufrEdits.del).length === 1
    && Object.values(S.state.ufrEdits.edit)[0].was.title === 'Bravo zqOrigBravo'), J(S.state.ufrEdits && Object.keys(S.state.ufrEdits)));

  // ============================================================== C, the copy, and F, the page holding everything
  const copy = S.viewOnlyHtml(NOW);
  // F: the keeper's whole plan as a view-only page, as SP.viewOnlyHtml wrote a copy before 5 Dec 2026: every column, line,
  // original and answer in it, and only the import history, the last import report, the BAE report it replaced, the edits'
  // log and the SFWG's marks taken out
  const full = JSON.parse(J(S.state));
  Object.assign(full, { viewOnly: true, savedAt: NOW, history: [], lastImport: null });
  full.bae.previous = null;
  if (full.ufrEdits) full.ufrEdits.log = [];
  delete full.sfwg;
  const keeperFile = S.savedHtml();
  const Fv = await boot(pageHtml({ state: full })), Cv = await boot(copy);
  C.chk('both open as view-only pages, with no script error', Fv.S.isViewOnly() && Cv.S.isViewOnly() && !errs(Fv.t).length && !errs(Cv.t).length, J(errs(Fv.t).concat(errs(Cv.t))));

  // ---- 1. nothing the copy leaves out is in it (and, as a control, every such word is in the keeper's own saved file)
  // the columns a copy keeps are the source's own list (SP.COPY_COLS); a build without one keeps none, and fails below
  const kept = Array.isArray(Cv.S.COPY_COLS) ? Cv.S.COPY_COLS : [], dropped = HEAD32.filter(h => !kept.includes(h));
  C.chk('SP.COPY_COLS names pull columns, and leaves some out', kept.length > 0 && kept.every(h => HEAD32.includes(h)) && dropped.length > 0, J(Cv.S.COPY_COLS));
  C.chk('the people’s names are among the columns a copy keeps (Brad, 5 Dec 2026: “Names need to stay”)', PEOPLE.every(h => kept.includes(h)), J(kept));
  // the words to look for: every column left out that row() fills with its own word (the columns it gives a value, GIVEN,
  // are the fixture's), Month's days of 2031, and the column after the 32
  const GIVEN = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description', 'PMT PID#', 'PMO', 'Sub-PMO'];
  const pullWords = dropped.filter(h => !GIVEN.includes(h)).map(h => 'zq' + slug(h) + '-').concat(['zqSpareNote-'], dropped.includes('Month') ? ['2031-01-', '2031-02-'] : []);
  C.chk('(fixture) every column the copy leaves out but Month holds its own word', pullWords.length >= 18, J(pullWords));
  const baeWords = ['zqAPPNSFIS-', 'zqBudgetExecYears-', 'zqFundOwner-', 'zqOldFlex'];
  const ufrWords = ['zqorigbravo', 'zqdeletedcharlie', 'zqstale', 'zqsfwgnote'];
  const has = (text, w) => text.toLowerCase().includes(w.toLowerCase());
  // §81 the people's names of the pull on screen are in the copy, each row's own (pull b is the pull on screen; a, the earlier)
  const peopleOf = w => PEOPLE.map(h => 'zq' + slug(h) + '-' + w);
  C.eq('§81 the people’s names of the pull on screen are in the copy; the earlier pull’s are not (What moved reads none)',
    [peopleOf('b').filter(w => !has(copy, w)), peopleOf('a').filter(w => has(copy, w))], [[], []]);
  C.eq('(control) the keeper’s own saved file holds every one of those words', pullWords.concat(baeWords, ufrWords).filter(w => !has(keeperFile, w)), []);
  C.eq('no word of a pull column the copy leaves out is in the copy: every column no screen reads but the people’s names, Month, a column after the 32', pullWords.filter(w => has(copy, w)), []);
  C.eq('no word of a BAE report column no screen reads, and nothing of the report the later one replaced', baeWords.filter(w => has(copy, w)), []);
  C.eq('no deleted unfunded line, no tracker original of an edited one, no ranking or answer about a line the copy does not have, no SFWG note', ufrWords.filter(w => has(copy, w)), []);
  const cst = Cv.S.state;
  const rowsOf = P => Object.values(P || {}).flatMap(p => (p && Array.isArray(p.rows) ? p.rows : []));
  C.eq('no pull row says which file, sheet and row it was read from', ['current', 'previous'].map(w => rowsOf(cst.pulls[w]).filter(r => 'src' in r).length), [0, 0]);
  C.chk('… every row is there, in both pulls', ['current', 'previous'].every(w => rowsOf(cst.pulls[w]).length === rowsOf(S.state.pulls[w]).length && rowsOf(cst.pulls[w]).length > 15));
  // the earlier pull: What moved is its one reader in a copy (SP.COPY_PREV_COLS)
  const prevKept = Array.isArray(Cv.S.COPY_PREV_COLS) ? Cv.S.COPY_PREV_COLS : [], prevAt = new Set(prevKept.map(h => HEAD32.indexOf(h)));
  C.chk('SP.COPY_PREV_COLS names some of the columns a copy keeps: what it keeps of an earlier pull', prevKept.length > 0 && prevKept.length < kept.length && prevKept.every(h => kept.includes(h)), J(Cv.S.COPY_PREV_COLS));
  C.eq('the earlier pull keeps only those: every other column blank, and no extra column', rowsOf(cst.pulls.previous).filter(r => r.c.some((v, i) => !prevAt.has(i) && v !== '') || 'x' in r).length, 0);
  const aWords = ['Event words a', 'PID-a'];   // the earlier pull's (pull a's) own descriptions and PIDs, read only of the pull on screen
  C.eq('… so none of the earlier pull’s descriptions or PIDs is in the copy (control: the keeper’s file has them)', [aWords.filter(w => has(keeperFile, w)), aWords.filter(w => has(copy, w))], [aWords, []]);
  C.eq('the unfunded lists carry no edits, originals or log, the copy no SFWG marks: nothing a reader could restore', [('ufrEdits' in cst), ('sfwg' in cst), /"(was|trk0|delRk)"/.test(J(cst.ufr || {}))], [false, false, false]);

  // ---- 2. every view, picker and opener of C draws what F draws
  const hits = [];
  const wF = await walk(Fv), wC = await walk(Cv, (label, el) => scanWords(label, el, hits));
  C.eq('F and C are walked the same way: the same views, pickers and openers', wC.map(x => x[0]), wF.map(x => x[0]));
  const diffs = wC.map((x, i) => [x[0], x[1] === (wF[i] || [])[1]]).filter(x => !x[1]).map(x => x[0]);
  C.eq('every state of every view of the copy draws exactly what the page holding everything draws', diffs.slice(0, 10), []);
  if (diffs.length) console.log(firstDiff(wF.find(x => x[0] === diffs[0])[1], wC.find(x => x[0] === diffs[0])[1]));
  C.chk('(scale) the walk drew every view, many states of each', wC.length > 200, String(wC.length));
  // the same for every export, from pages opened afresh (the walk leaves its last choices behind)
  Fv.t.close(); Cv.t.close();
  const Fd = await boot(pageHtml({ state: full })), Cd = await boot(copy);
  const dF = await downloads(Fd), dC = await downloads(Cd);
  C.eq('F and C download the same files: the workbook, four lists, the CR workbook, every spend plan PDF and both zips', dC.map(x => x[0] + ' → ' + x[1]), dF.map(x => x[0] + ' → ' + x[1]));
  C.eq('… and each file is the same, part for part and byte for byte (a workbook’s clock aside)', dC.filter((x, i) => !dF[i] || x[2] !== dF[i][2]).map(x => x[0]), []);
  C.chk('(scale) every one of them was made', dC.length >= 17 && dC.every(x => x[1] !== '(none)' && x[2].length > 500), J(dC.map(x => [x[0], x[1], x[2].length])));

  // ---- A1: the copy's unfunded lists are the keeper's lists as shown, on the keeper's own page too
  const ufrRows = T => JSON.parse(T.t.ev('JSON.stringify(ui_ufrData(ui_model()).lines.map(l => [l.ap, l.fy, l.rank, l.title, l.ccar, l.pmoLabel, l.amt, l.sum, l.status, l.exec, l.sfcb, !!l.added, !!(l.edited && l.edited.length), !!l.mand, !!l.both]))'));
  const kRows = ufrRows(A), cRows = ufrRows(Cd);
  C.eq('A1: the copy’s Unfunded list is the keeper’s, line for line: rank, title, record, PMO, amounts, status, Exec ready?, SFCB Action, New and Edited', cRows, kRows);
  C.chk('A1 (fixture): it holds a line added, one edited, a Mandatory line, a combined line, and no deleted line', kRows.some(r => r[11]) && kRows.some(r => r[12] && r[3] === 'Bravo Rework') && kRows.some(r => r[13]) && kRows.some(r => r[14])
    && !kRows.some(r => /Charlie/.test(r[3])), J(kRows.map(r => r[3])));
  C.eq('A1: in the keeper’s ranking: O&M FY27 as the keeper ranked it', cRows.filter(r => r[0] === 'om').map(r => [r[2], r[3]]),
    [['1', 'Delta Support'], ['2', 'India Added'], ['3', 'Mand Event'], ['4', 'Alpha Rework'], ['5', 'Bravo Rework'], ['6', 'Echo Combined'], ['7', 'Echo Second']].concat(cRows.filter(r => r[0] === 'om').slice(7).map(r => [r[2], r[3]])));
  const pdfs = async T => { await T.view('publish'); const out = []; for (const k of [...T.main().querySelectorAll('button[data-act=pubdoc]')].map(b => b.getAttribute('data-fkey'))) { await T.view('publish'); const d = await T.take([...T.main().querySelectorAll('button[data-act=pubdoc]')].find(b => b.getAttribute('data-fkey') === k)); out.push([d.name, asText(d)]); } return out; };
  const kP = await pdfs(A), cP = await pdfs(Cd);
  C.eq('A1: every spend plan PDF of the copy, ending with its unfunded list, is the keeper’s own, byte for byte', cP.map(x => [x[0], x[1] === (kP.find(y => y[0] === x[0]) || [])[1]]), kP.map(x => [x[0], true]));
  await A.view('ufr'); await Cd.view('ufr');
  const kL = await A.take(A.main().querySelector('button[data-act=listdl]')), cL = await Cd.take(Cd.main().querySelector('button[data-act=listdl]'));
  C.chk('A1: the Unfunded list download of the copy is the keeper’s', !!kL && !!cL && kL.name === cL.name && asText(kL) === asText(cL));

  // ---- A2, A3: the copy's workbook
  const kX = await A.take(A.doc.querySelector('[data-act=export]')), cX = dC.find(x => x[0] === 'Export Excel');
  const ks = sheetsOf(kX.bytes), cs = sheetsOf(Cd.got.find(g => g.name === cX[1]).bytes);
  C.eq('A3: the keeper’s workbook has the Import Report and Settings sheets (control); the copy’s has neither', [['Import Report', 'Settings'].filter(n => n in ks), ['Import Report', 'Settings'].filter(n => n in cs)], [['Import Report', 'Settings'], []]);
  C.eq('A3: … and every other sheet of the keeper’s', Object.keys(cs), Object.keys(ks).filter(n => n !== 'Import Report' && n !== 'Settings'));
  // what the sheet adds after the pull's columns (what APEX made of each row) is the keeper's sheet's own, read from it
  const TAIL = ks['O&M Raw Data'][0].slice(HEADERS.length);
  C.eq('A2: the keeper’s O&M Raw Data has every column of the pull, then what APEX made of each row (control)', [ks['O&M Raw Data'][0].slice(0, HEADERS.length), TAIL.length > 0], [HEADERS, true]);
  C.eq('A2: the copy’s has the columns a copy keeps, in the pull’s order, and SRRB', cs['O&M Raw Data'][0], HEAD32.filter(h => kept.includes(h)).concat(['SRRB'], TAIL));
  C.eq('A2: … every row of it', cs['O&M Raw Data'].length, ks['O&M Raw Data'].length);
  C.eq('A2: the BAE Report sheet: the keeper’s every column (control), the copy’s the four read and Budget Flex 02', [ks['BAE Report'][0].slice(0, -5), cs['BAE Report'][0].slice(0, -5)],
    [BH, BH.slice(0, 5)]);
  const cText = J(cs);
  C.eq('A2: no word of a column the copy leaves out is in its workbook', pullWords.concat(baeWords).filter(w => has(cText, w)), []);
  C.eq('A2: §81 the copy’s O&M Raw Data has the three name columns, and every row’s names', [PEOPLE.filter(h => !cs['O&M Raw Data'][0].includes(h)),
    PEOPLE.map(h => cs['O&M Raw Data'].slice(1).filter(r => typeof r[cs['O&M Raw Data'][0].indexOf(h)] === 'string' && r[cs['O&M Raw Data'][0].indexOf(h)].startsWith('zq' + slug(h) + '-')).length)],
    [[], PEOPLE.map(() => cs['O&M Raw Data'].length - 1)]);
  C.chk('A4: the BAE Report sheet’s total row does not send the reader to an Import Report sheet the copy has not got', /APEX checks it against the rows when the report is imported/.test(cText) && !/Import Report/.test(cText));

  // ---- A4: nothing on the copy's screens sends its reader to a view, button or import it has not got
  C.eq('A4: no visible word on any view of the copy names Settings, the Import report, What changed, Manage data, Data checks, Save or an import', hits.slice(0, 12), []);
  {
    // (control) the same reading of the keeper's own page finds those words
    const kh = [];
    for (const v of ['overview', 'mypmo', 'cal', 'charts']) { await A.view(v); scanWords(v, A.doc.getElementById('app'), kh); }
    C.chk('A4 (control): read the same way, the keeper’s page names them', kh.length >= 3, J(kh));
    // … and in every file the copy writes: every part of its workbooks (each cell, each sheet's name) and its PDFs (APEX
    // writes a PDF's text as it is, uncompressed)
    const said = (what, t, out) => { for (const x of t.matchAll(new RegExp(NOT_IN_A_COPY.source, 'g'))) out.push(what + ': “' + x[0] + '” in “' + t.slice(Math.max(0, x.index - 60), x.index + 60).replace(/\s+/g, ' ') + '”'); return out; };
    const kx = await A.take(A.doc.querySelector('[data-act=export]'));
    C.chk('A4 (control): read the same way, the keeper’s workbook names them', said('keeper', asText(kx), []).length >= 3);
    C.eq('A4: no file the copy writes names them', dC.reduce((out, d) => said(d[0], d[2], out), []).slice(0, 12), []);
    C.chk('(fixture) the page says something once each file is made', dC.every(d => d[3].trim() !== ''), J(dC.map(d => [d[0], d[3]])));
    C.eq('A4: … nor does the message the copy shows once each is made', dC.reduce((out, d) => said(d[0] + ' (its message)', d[3], out), []).slice(0, 12), []);
  }
  {
    await Cd.view('overview');
    const notes = [...Cd.main().querySelectorAll('.notes li, ul.notes li, #uiNotes li')].map(li => li.textContent);
    C.chk('A4 (fixture): the copy’s Summary has the notes the keeper’s send to the Import report, each now saying whoever keeps the plan has it',
      notes.filter(n => /Whoever keeps this plan has the detail\./.test(n)).length >= 3, J(notes));
    await A.view('overview');
    C.chk('A4 (control): the keeper’s still say See the Import report', [...A.main().querySelectorAll('.notes li, ul.notes li, #uiNotes li')].filter(li => /See the Import report\./.test(li.textContent)).length >= 3);
    // the Summary's note on a pull imported before its data-through month ended: the keeper's says to import a newer one
    S.setSettings({ asOf: '2026-11' });
    await settle(40);
    await A.view('overview');
    const kN = A.main().textContent, S2 = await boot(S.viewOnlyHtml(NOW));
    await S2.view('overview');
    const cN = S2.main().textContent;
    C.chk('A4 (control): with its pull imported before the end of the data-through month, the keeper’s Summary says to import a newer one', /Import a newer pull to bring (it|them) up to date\./.test(kN));
    C.chk('A4: the copy’s says to ask whoever keeps the plan for a copy with a newer pull', /Ask whoever keeps this plan for a copy with a newer pull\./.test(cN) && !/Import a newer pull/.test(cN), cN.slice(0, 400));
    S2.t.close();
    S.setSettings({ asOf: '2026-10' });
    await settle(40);
  }

  // ---- A6: a plan taken out of a copy says it was one, and what it lacks
  {
    const B = await boot(pageHtml({}));
    const tk = B.S.takePlan(copy, 'APEX view only.html');
    C.chk('A6: taken into a blank APEX, the plan comes across', tk.ok === true && !B.S.isViewOnly(), J(tk));
    C.chk('A6: … and the message says it was a view-only copy, and what one does not carry', /is a view-only copy: it carries only what its screens show/.test(tk.message)
      && /no import history, no last import report/.test(tk.message) && /no deleted unfunded lines/.test(tk.message)
      && /only the pull columns its screens read and the three name columns \(Contracting POC, Material Lead, PM\/TPOC\)/.test(tk.message) && !/no people’s names/.test(tk.message), tk.message);
    C.chk('A6: … and does not say it brought an import history or a last import report', !/: its pulls, earlier pulls[^.]*import history/.test(tk.message), tk.message);
    // nothing restorable came with it: no deleted lines, no Restore, every line as the copy showed it, and the page draws
    for (let i = 0; i < 100 && !B.doc.querySelector('#uiNav [data-act=view][data-v="ufr"]'); i++) await settle(10);
    await B.view('ufr');
    C.eq('A1: taken out of the copy, the lists hold no deleted line and no edit to undo: nothing to restore, no Back to the tracker’s', [('ufrEdits' in B.S.state),
      !!B.main().querySelector('[data-act=ufrrestore]'), /Charlie|zqDeleted/i.test(B.main().textContent), errs(B.t).length], [false, false, false, 0]);
    C.eq('A1: … the lines and their ranking are the copy’s', ufrRows(B).map(r => [r[0], r[2], r[3], r[7]]), cRows.map(r => [r[0], r[2], r[3], r[7]]));
    const ed = [...B.main().querySelectorAll('button[data-act=ufropen]')].find(b => b.textContent === 'Bravo Rework');
    await B.click(ed);
    C.chk('A1: … and the line the keeper had edited opens, with nothing about a tracker line behind it', !!B.main().querySelector('.udetail') && !/The tracker has/.test(B.main().textContent) && !errs(B.t).length, J(errs(B.t)));
    // a plan of the keeper's own, saved, is taken as it always was
    const B2 = await boot(pageHtml({}));
    const tk2 = B2.S.takePlan(keeperFile, 'Tessa.html');
    C.chk('A6 (control): a saved plan that is not a copy is taken with the words it always had', tk2.ok === true && /: its pulls, earlier pulls, BAE reports, import history, settings and last import report\./.test(tk2.message) && !/view-only/.test(tk2.message), tk2.message);
    // a page with a plan of its own asks first, and the question says the same
    let asked = '';
    B2.W.confirm = m => { asked = m; return false; };
    const tk3 = B2.S.takePlan(copy, 'APEX view only.html');
    C.chk('A6: a page holding a plan asks first, saying the file is a view-only copy and what it lacks', tk3.ok === false && /It is a view-only copy: it carries only what its screens show/.test(asked) && !/import history, settings and last import report/.test(asked), asked);
    // Import from last version on a page with a pull of its own takes the lists, without the copy's Edited marks
    B2.W.confirm = () => true;
    const ts = B2.S.takeSettings(copy, 'APEX view only.html');
    await settle(40);
    await B2.view('ufr');
    C.chk('A1: Import from last version takes the copy’s lists without its Edited marks, and the page draws them', ts.ok === true && Object.values(B2.S.state.ufr).every(f => f.lines.every(l => !('edited' in l)))
      && !!B2.main().querySelector('button[data-act=ufropen]') && !errs(B2.t).length, J(ts) + J(errs(B2.t)));
    C.chk('A6: … and its message says the file was a view-only copy, and what one lacks', /“APEX view only\.html” is a view-only copy: it carries only what its screens show/.test(ts.message), ts.message);
    B.t.close(); B2.t.close();
  }

  // ---- A7: the hold says when in this computer's time; a copy's refusal says what is true
  {
    const r = S.holdPull('om', 'previous', '2026-11-20T16:00:00.000Z');
    C.chk('A7: Hold that pull names the pull by this computer’s time, as the card beside it does', r.ok === true && /^O&M: the pull of 2026-10-09 08:00 is held\./.test(r.message) && !/T\d\d:\d\d/.test(r.message), r.message);
    const v = Cd.S.holdPull('om', 'previous');
    C.chk('A7: in a copy it is refused, saying the copy carries the pull What moved compares with', v.ok === false && /What moved compares with the earlier pull the copy was published with/.test(v.message) && !/holds no earlier pull/.test(v.message), v.message);
  }

  // ---- the version: one stamp, in Help, in every saved file and in every copy
  {
    const ver = A.S.VERSION;
    C.chk('the version is a date, YYYY-MM-DD (a second the same day .2)', typeof ver === 'string' && /^\d{4}-\d{2}-\d{2}(\.\d+)?$/.test(ver), ver);
    const metas = h => (h.slice(0, h.search(/<\/head>/i)).match(/<meta name="apex-version" content="([^"]*)">/g) || []);
    C.eq('a saved file says it in its head, once', metas(keeperFile), ['<meta name="apex-version" content="' + ver + '">']);
    C.eq('a copy says it in its head, once', metas(copy), ['<meta name="apex-version" content="' + ver + '">']);
    C.eq('… and nowhere else in either file: a search of a file for the stamp finds it once', [keeperFile.split('apex-version').length - 1, copy.split('apex-version').length - 1], [1, 1]);
    const R = await boot(keeperFile);
    C.eq('a saved file opened and saved again still says it once', metas(R.S.savedHtml()), ['<meta name="apex-version" content="' + ver + '">']);
    for (const [who, T] of [['the keeper’s page', A], ['a copy', Cd]]) {
      await T.click(T.doc.querySelector('[data-act=help]'));
      const v = T.main().querySelector('#uiHelpVer');
      C.chk('Help in ' + who + ' says the version first, under its title and above the guide', !!v && v.textContent === 'This is APEX version ' + ver + '.'
        && T.main().querySelector('h2.title').nextElementSibling === v && v.nextElementSibling === T.main().querySelector('.help'), v && v.textContent);
    }
    C.chk('Help in a copy names every view the guide mentions that a copy lacks', /no Settings, no Manage data and no Data checks \(the Unobligated lists, the Import report and What changed\)/.test(Cd.main().querySelector('#uiVoHelp').textContent));
    R.t.close();
  }

  // ---- pictures, in Chromium: every block's and every PMO block's PNG, F against C
  {
    const { chromium } = await import('playwright-core');
    const { CHROME } = await import('../../tools/chrome.mjs');
    const fF = join(tmp.dir, 'F.html'), fC = join(tmp.dir, 'C.html');
    writeFileSync(fF, pageHtml({ state: full })); writeFileSync(fC, copy);
    const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
    try {
      const shots = async f => {
        const p = await browser.newPage(), errors = [];
        p.on('pageerror', e => errors.push(e.message));
        await p.goto(pathToFileURL(f).href);
        await p.waitForSelector('#uiMain');
        const b64 = await p.evaluate(async () => { const z = await SP.allPicturesZip(ui_model()); const u = new Uint8Array(await z.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); });
        await p.close();
        const z = unzip(Buffer.from(b64, 'base64'));
        return { errors, parts: Object.keys(z).sort().map(k => [k, z[k].toString('base64')]) };
      };
      const pF = await shots(fF), pC = await shots(fC);
      C.chk('the pictures are drawn in both, with no script error', pF.parts.length >= 6 && !pF.errors.length && !pC.errors.length, J([pF.parts.length, pF.errors, pC.errors]));
      C.eq('every picture of the copy, each block and each PMO’s, is the page holding everything’s, pixel for pixel', pC.parts.map(x => [x[0], x[1] === (pF.parts.find(y => y[0] === x[0]) || [])[1]]), pF.parts.map(x => [x[0], true]));
    } finally { await browser.close(); }
  }
  Fd.t.close(); Cd.t.close();
  A.t.close();
} catch (err) {
  console.error(err);
  C.chk('the test ran to its end', false, (err && err.message) || String(err));
} finally {
  tmp.rm();
}
C.done();
