// The readiness review's data-path findings (reviewer C, 5 Dec 2026), each held on a small file made here. Every name and
// figure below is invented, and every expectation is worked out from the rows this file writes, never read back from the tool.
//
// What it holds the tool to:
//   C1   rows the same in every column are kept and counted, and said: a warning naming the extra rows and the money they add,
//        by appropriation, listed in the Import report (on screen, in the workbook's Import Report sheet, and for a pull kept
//        from an earlier import). Rows that differ in any column (an extra one included), unreadable rows and $0.00 rows are
//        not repeats
//   C2   dates written 12/20/26, 20-Dec-26 (a two-digit year is 20YY), "Dec 20, 2026", 2026/12/20 and 12-20-2026 are read; a
//        form of two meanings (Dec-26, 12-20-26, 20/12/2026) is not; a Date that could not be read makes the message a
//        warning naming the money it puts in No date, by appropriation
//   C3   rows hidden or filtered out in Excel are imported, and said with their money in the message and the Import report
//   C4   a value merged down a column is read on every row its range covers, and said; a title merged above the header is
//        not data, and a range running past the last row makes no rows
//   C5   a workbook whose parts have other names, or other letter case, is read through its relationships
//   C6   a refusal names what is wrong with the sheet that came closest to being read
//   C7   a CSV whose UTF-8 sequences and stray bytes tie is read as UTF-8
//   C8   Excel's accounting zero ("-", "$ -") is $0.00, not an unreadable row
//   C9   a BAE report's number cell is read to the cent exactly as a pull's is
//   C10  a PDF writes the characters its font lacks in a readable form, and the message that hands it over says how many it
//        could not print
//   C11  a saved plan whose rows hold an FY or Amount that cannot be read says so when it is opened or taken; plans saved by
//        earlier builds open exactly as they did
//
//   node apex/test/import-review3.test.mjs
//   ONLY=C1,C5 node apex/test/import-review3.test.mjs     (the named blocks only)
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadTool, checks, scratchDir } from './harness.mjs';

const C = checks('import-review3');
const tmp = scratchDir('apex-imprev3-');
const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map(s => s.trim())) : null;
const J = x => JSON.stringify(x);
const T1 = '2026-12-01T15:00:00Z', T2 = '2026-12-02T15:00:00Z';
const NA = 'Not Allocated', OMB = 'USAF O&M Discretionary', FFB = 'USAF Full Fund Discretionary';
// the 32 headers and the BAE report's four, as the tool names them: a test keeps no copy of a list the source owns
const H0 = loadTool({ modules: ['util', 'xlsx-read', 'import'] });
const HEADERS = [...H0.SP.RAW_HEADERS], BAE_H = H0.SP.baeCols({});
H0.close();
const ROW = { FY: 2027, Title: 'Invented Title', PMO: 'Alpha Wing (AW)', 'Plan Event': 'Event one', Date: '2027-01-10', Alloc: NA, Budget: OMB };
const usd = c => { const a = Math.abs(c), s = '$' + String(Math.floor(a / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + String(a % 100).padStart(2, '0'); return c < 0 ? '-' + s : s; };
const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const settle = (ms = 20) => new Promise(r => setTimeout(r, ms));
async function refusal(p) { try { await p; return null; } catch (e) { return e; } }

// A CSV of the 32 headers (and any extra ones), RFC 4180 quoting
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = (rows, extra = []) => [HEADERS.concat(extra).map(q).join(',')].concat(rows.map(o => HEADERS.concat(extra).map(h => q(o[h])).join(','))).join('\n');

// the page opens on DOMContentLoaded, after loadTool returns: nothing is read or imported before it has (its opening resets
// the state, and says what it opened)
async function up(t) {
  for (let i = 0; i < 200 && !t.window.document.getElementById('uiMain'); i++) await settle(5);
  await settle(40);
  return t;
}
async function boot(state, html) {
  const t = await up(html ? loadTool({ html }) : loadTool({ state }));
  const asked = [];
  t.window.confirm = qq => { asked.push(String(qq)); return true; };
  const doc = t.window.document;
  return {
    t, SP: t.SP, doc, asked,
    parse(files, now) { return t.SP.parseFiles(files.map(([name, data]) => ({ name, data })), { now: now || T1 }); },
    async imp(files, now) { return t.SP.applyImport(await this.parse(files, now)); },
    async ui(files) {
      await t.window.ui_import(files.map(([name, data]) => ({
        name, arrayBuffer: async () => (typeof data === 'string' ? new TextEncoder().encode(data).buffer : data) })));
      return this.msg();
    },
    msg() { const m = doc.getElementById('uiMsg'); return { text: m ? m.textContent : '', cls: m ? m.className : '' }; },
    view(v) {
      if (typeof t.SP.uiRender === 'function') t.SP.uiRender();
      const b = doc.querySelector('[data-act=view][data-v="' + v + '"]');
      if (b) b.dispatchEvent(new t.window.MouseEvent('click', { bubbles: true }));
      return doc.getElementById('uiMain') || doc.body;
    },
    model() { return t.SP.buildModel(t.SP.state.pulls.current, t.SP.state.settings, t.SP.defaultView()); },
    approved(ap) { const a = this.model().aps.find(x => x.ap === ap); return a ? a.total.approved : 0; },
    lines() { return t.SP.importReportLines(t.SP.state.lastImport.report); },
  };
}
async function block(name, fn) {
  if (ONLY && !ONLY.has(name)) return;
  try { await fn(); } catch (e) { C.chk(name + ': the checks stopped part way: ' + String((e && e.stack) || e).split('\n').slice(0, 3).join(' | '), false); }
}

// ---------------------------------------------------------------------------------------------------------------------
// WORKBOOKS, written part by part here and zipped by Python: another writer than the tool's own, so the reader is never
// checked only against itself, and every part name and relationship is the test's to choose
// ---------------------------------------------------------------------------------------------------------------------
function zipParts(file, parts) {
  const spec = join(tmp.dir, file + '.parts.json');
  writeFileSync(spec, JSON.stringify(parts));
  const py = 'import json, sys, zipfile\nparts = json.load(open(sys.argv[2], encoding="utf-8"))\n'
    + 'with zipfile.ZipFile(sys.argv[1], "w", zipfile.ZIP_DEFLATED) as z:\n    for n, t in parts:\n        z.writestr(n, t)\n';
  const out = join(tmp.dir, file);
  const r = spawnSync('python3', ['-I', '-c', py, out, spec], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('the zip writer failed: ' + r.stderr);
  const b = readFileSync(out);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
}
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', RNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const RT = t => 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/' + t;
const XH = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const xs = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const colL = i => { let n = i + 1, s = ''; while (n > 0) { s = String.fromCharCode(65 + (n - 1) % 26) + s; n = Math.floor((n - 1) / 26); } return s; };
const relsXml = list => XH + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
  + list.map(([id, type, target]) => '<Relationship Id="' + id + '" Type="' + type + '" Target="' + xs(target) + '"/>').join('') + '</Relationships>';
// sheets: [{name, xml}]. o.wb: the workbook's part name; o.root: the officeDocument target in _rels/.rels; o.sheetPart(i) and
// o.sheetTarget(i): each sheet's part name and its target in the workbook's relationships; o.sst: {part, target, strings}
function book(file, sheets, o = {}) {
  const wb = o.wb || 'xl/workbook.xml', dir = wb.slice(0, wb.lastIndexOf('/') + 1);
  const sheetPart = o.sheetPart || (i => dir + 'worksheets/sheet' + (i + 1) + '.xml');
  const sheetTarget = o.sheetTarget || (i => 'worksheets/sheet' + (i + 1) + '.xml');
  const over = [['/' + wb, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml']]
    .concat(sheets.map((s, i) => ['/' + sheetPart(i), 'application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml']))
    .concat(o.sst ? [['/' + o.sst.part, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml']] : []);
  const parts = [
    ['[Content_Types].xml', XH + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
      + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'
      + over.map(([p, t]) => '<Override PartName="' + xs(p) + '" ContentType="' + t + '"/>').join('') + '</Types>'],
    ['_rels/.rels', relsXml([['rId1', RT('officeDocument'), o.root || wb]])],
    [wb, XH + '<workbook xmlns="' + NS + '" xmlns:r="' + RNS + '"><sheets>'
      + sheets.map((s, i) => '<sheet name="' + xs(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets></workbook>'],
    [o.wbRels || dir + '_rels/' + wb.slice(dir.length) + '.rels', relsXml(sheets.map((s, i) => ['rId' + (i + 1), RT('worksheet'), sheetTarget(i)])
      .concat(o.sst ? [['rId' + (sheets.length + 1), RT('sharedStrings'), o.sst.target]] : []))],
  ];
  sheets.forEach((s, i) => parts.push([sheetPart(i), s.xml]));
  if (o.sst) parts.push([o.sst.part, XH + '<sst xmlns="' + NS + '" count="' + o.sst.strings.length + '" uniqueCount="' + o.sst.strings.length + '">'
    + o.sst.strings.map(t => '<si><t xml:space="preserve">' + xs(t) + '</t></si>').join('') + '</sst>']);
  return zipParts(file, parts);
}
// lines: [{r, cells: [value…], hidden}]. A string is inline text, or a shared string when o.ss (a list) is given; a number is a
// number cell. o.merges: refs written in <mergeCells>, after the sheet's data as the format orders it.
function sheetXml(lines, o = {}) {
  const cell = (r, i, v) => {
    const a = colL(i) + r;
    if (typeof v === 'number') return '<c r="' + a + '"><v>' + v + '</v></c>';
    if (o.ss) { let k = o.ss.indexOf(String(v)); if (k < 0) { o.ss.push(String(v)); k = o.ss.length - 1; } return '<c r="' + a + '" t="s"><v>' + k + '</v></c>'; }
    return '<c r="' + a + '" t="inlineStr"><is><t xml:space="preserve">' + xs(v) + '</t></is></c>';
  };
  return XH + '<worksheet xmlns="' + NS + '"><sheetData>' + lines.map(L => '<row r="' + L.r + '"' + (L.hidden ? ' hidden="' + L.hidden + '"' : '') + '>'
    + L.cells.map((v, i) => (v === null || v === undefined || v === '' ? '' : cell(L.r, i, v))).join('') + '</row>').join('') + '</sheetData>'
    + (o.merges && o.merges.length ? '<mergeCells count="' + o.merges.length + '">' + o.merges.map(m => '<mergeCell ref="' + m + '"/>').join('') + '</mergeCells>' : '')
    + '</worksheet>';
}
// a pull: the 32 headers on row `head`, then each row (an object keyed by header; _hidden marks it hidden in Excel)
const pullLines = (rows, head = 1) => [{ r: head, cells: HEADERS }].concat(rows.map((o, k) => ({ r: head + 1 + k, cells: HEADERS.map(h => o[h]), hidden: o._hidden })));
// a BAE report: its four headers on row 1, then [name, fy, approved, authorized] (and a hidden mark)
const baeLines = rows => [{ r: 1, cells: BAE_H }].concat(rows.map((v, k) => ({ r: 2 + k, cells: v.slice(0, 4), hidden: v[4] })));
const PMO_COL = colL(HEADERS.indexOf('PMO'));
async function workbookText(SP) {
  // the workbook the page exports, read back: every cell of the Import Report sheet as one line of text per row
  const got = [];
  const keep = SP.download;
  SP.download = (name, data) => { got.push(data); return name; };
  try { await SP.exportExcel(); } finally { SP.download = keep; }
  if (!got.length) return null;
  const wb = await SP.readXlsx(got[0]);
  const sh = wb.sheets.find(s => s.name === 'Import Report');
  return sh ? sh.rows.map(r => r.filter(v => v !== '' && v !== null && v !== undefined).join(' ')) : null;
}

try {
  // ===================================================================================================================
  // C1 — rows the same in every column
  // ===================================================================================================================
  await block('C1', async () => {
    const R = (k, amt, more) => ({ ...ROW, 'CCaR No': k, Amount: String(amt), ...more });
    // rows 2..11 (header on row 1): rows 6 and 7 repeat row 2; row 4 repeats row 3; row 5 differs from row 3 in its Plan Event
    // alone; rows 8 and 9 are the same and unreadable (Amount n/a); rows 10 and 11 are the same at $0.00
    const OM = [R('XX100', 1000), R('XX101', 2000), R('XX101', 2000), R('XX101', 2000, { 'Plan Event': 'Event two' }), R('XX100', 1000),
      R('XX100', 1000), R('XX102', 'n/a'), R('XX102', 'n/a'), R('XX103', 0), R('XX103', 0)];
    const FF = [R('YY100', 500, { Budget: FFB }), R('YY100', 500, { Budget: FFB }), R('YY101', 700, { Budget: FFB })];   // row 3 repeats row 2
    const omCents = OM.filter(o => o.Amount !== 'n/a').reduce((a, o) => a + Number(o.Amount) * 100, 0), ffCents = FF.reduce((a, o) => a + Number(o.Amount) * 100, 0);
    // what the repeats add: O&M two copies of $1,000.00 and one of $2,000.00; Full Fund one of $500.00
    const want = 'Check: 3 O&M rows (' + usd(2 * 100000 + 200000) + ') and 1 Full Fund row (' + usd(50000) + ') repeat an earlier row of their pull in every column: '
      + 'they are kept and counted, as two real rows can be alike. If rows were pasted in twice, take out the copies and import again (see the Import report).';
    const T = await boot();
    const r = await T.imp([['om.csv', csv(OM)], ['ff.csv', csv(FF)]]);
    C.chk('C1: the import is a warning that names the repeated rows and the money they add, by appropriation', r.ok === true && r.warn === true && r.message.includes(want), J(r));
    C.eq('C1: every repeated row is kept and counted (O&M and Full Fund Approved are every readable row of each)', [T.approved('om'), T.approved('ff'), T.SP.state.pulls.current.om.rows.length],
      [omCents, ffCents, OM.length]);
    const L = T.lines(), h = L.findIndex(l => /^Rows that repeat an earlier row of their pull in every column/.test(l));
    C.chk('C1: the Import report heads them with how many copies there are (4) and what to do', h >= 0 && /: 4\.$/.test(L[h]) && /take out the copies and import again/.test(L[h]), J(L));
    const sec = L.slice(h + 1).filter(l => /^ {2}\S/.test(l)).slice(0, 3);
    C.chk('C1: …each group on its own line: the rows, the row they repeat, what identifies them and the money of each',
      sec.length === 3 && /rows 6 and 7 repeat row 2 \(O&M\): CCaR “XX100”, Title “Invented Title”, Plan Event “Event one”, Date 2027-01-10, \$1,000\.00 each\.$/.test(sec[0])
      && /row 4 repeats row 3 \(O&M\): CCaR “XX101”, .*Plan Event “Event one”, .*\$2,000\.00 each\.$/.test(sec[1])
      && /row 3 repeats row 2 \(Full Fund\): CCaR “YY100”, .*\$500\.00 each\.$/.test(sec[2]), J(sec));
    C.chk('C1: a row that differs in one column (its Plan Event), unreadable rows and $0.00 rows are not repeats', !L.some(l => /row 5 |XX102|XX103/.test(l) && /repeat/.test(l)), J(L));
    // on screen, and in the workbook's Import Report sheet
    const main = T.view('report');
    C.chk('C1: the Import report view lists them', main.textContent.includes('rows 6 and 7 repeat row 2 (O&M): CCaR “XX100”') && main.textContent.includes(L[h]), main.textContent.slice(0, 400));
    const W = await workbookText(T.SP);
    C.chk('C1: the workbook’s Import Report sheet lists them', !!W && W.some(l => l.includes(L[h])) && W.some(l => /rows 6 and 7 repeat row 2 \(O&M\)/.test(l)), J(W && W.slice(0, 40)));
    // a pull kept from an earlier import still lists its repeats, from its own rows
    await T.imp([['ff2.csv', csv([R('YY200', 900, { Budget: FFB })])]], T2);
    const K = T.SP.keptPullLines(T.SP.state.pulls.current, T.SP.state.lastImport.report);
    C.chk('C1: a pull kept from an earlier import lists its repeated rows too (3 copies, both groups)',
      K.some(l => /^ {2}Rows that repeat an earlier row of their pull in every column .*: 3\.$/.test(l)) && K.some(l => /rows 6 and 7 repeat row 2 \(O&M\)/.test(l))
      && K.some(l => /row 4 repeats row 3 \(O&M\)/.test(l)), J(K));
    T.t.close();
    // control: rows that differ in a single column, even one outside the 32, are not repeats, and say nothing
    const P = await boot();
    const same = R('XX300', 400);
    const rc = await P.imp([['om.csv', csv([{ ...same, Note: 'first' }, { ...same, Note: 'second' }, { ...same, Date: '2027-01-11' }], ['Note'])]]);
    C.chk('C1 (control): rows that differ in one column (an extra column, or the Date) are no repeat, and the import is a plain success',
      rc.ok === true && rc.warn === false && !/repeat/.test(rc.message) && !P.lines().some(l => /repeat an earlier row/.test(l)), J(rc));
    P.t.close();
    // the page's own Import button: a warning, never a plain success
    const U = await boot();
    const m = await U.ui([['om.csv', csv(OM)], ['ff.csv', csv(FF)]]);
    C.chk('C1 (page): the message line is a warning and names the repeats', /msg-warn/.test(m.cls) && m.text.includes(want), J(m));
    U.t.close();
  });

  // ===================================================================================================================
  // C1 and §35 together: a view-only copy keeps only the columns its screens show, so a plan taken out of one cannot say
  // that two of its rows are the same in every column. Two rows that differ only in a column the copy leaves out (the
  // Contracting POC, a name) must not be listed as a repeat once the copy is taken into a page.
  // ===================================================================================================================
  await block('C1copy', async () => {
    const R = poc => ({ ...ROW, 'CCaR No': 'XX400', Amount: '1500', 'Contracting POC': poc });
    const K = await boot();
    await K.imp([['om.csv', csv([R('Pat Invented'), R('Sam Invented')])]]);
    await K.imp([['ff.csv', csv([{ ...ROW, 'CCaR No': 'YY400', Amount: '700', Budget: FFB }])]], T2);
    const keeper = K.SP.keptPullLines(K.SP.state.pulls.current, K.SP.state.lastImport.report);
    C.chk('C1copy (control): in the keeper’s page the two rows differ (their Contracting POC) and are no repeat, and the O&M pull is listed as kept',
      keeper.some(l => /^O&M: 2 rows/.test(l)) && !keeper.some(l => /repeat/.test(l)), J(keeper));
    const html = K.SP.viewOnlyHtml();
    K.t.close();
    const B = await boot();
    const r = B.SP.takePlan(html, 'copy.html');
    C.chk('C1copy: the copy is taken into a blank page', r && r.ok === true, J(r));
    const L = B.SP.keptPullLines(B.SP.state.pulls.current, B.SP.state.lastImport && B.SP.state.lastImport.report);
    C.chk('C1copy: the copy’s O&M pull is listed, and its two rows are not called a repeat (the column that told them apart is not in the copy)',
      L.some(l => /^O&M: 2 rows/.test(l)) && !L.some(l => /repeat/.test(l)), J(L));
    const main = B.view('report');
    C.chk('C1copy: …nor on the Import report view', !/repeat an earlier row/.test(main.textContent), main.textContent.slice(0, 600));
    B.t.close();
  });

  // ===================================================================================================================
  // C2 — dates with two-digit years, and other single-meaning forms; an unread Date is a warning with its money
  // ===================================================================================================================
  await block('C2', async () => {
    const T = await boot();
    const SP = T.SP;
    const READ = [['12/20/26', '2026-12-20'], ['1/5/27', '2027-01-05'], ['12/20/2026', '2026-12-20'], ['12-20-2026', '2026-12-20'], ['20-Dec-26', '2026-12-20'],
      ['20 Dec 26', '2026-12-20'], ['20 December 2026', '2026-12-20'], ['20-dec-26', '2026-12-20'], ['Dec 20, 2026', '2026-12-20'], ['December 20 2026', '2026-12-20'],
      ['Dec. 20, 2026', '2026-12-20'], ['Sept 3, 2026', '2026-09-03'], ['2026/12/20', '2026-12-20'], ['2026/1/5', '2026-01-05'], ['2026-1-5', '2026-01-05'],
      ['12/20/26 14:05', '2026-12-20'], ['20-Dec-26 2:05 PM', '2026-12-20'], ['2026-12-20T08:00:00Z', '2026-12-20'],
      // the forms read before, unchanged
      ['2026-01-31', '2026-01-31'], ['5 Feb 2026', '2026-02-05'], ['Mar-2026', '2026-03-01'], ['1/5/2026', '2026-01-05']];
    C.eq('C2: the two-digit-year and other single-meaning forms are read (a two-digit year is 20YY)', READ.map(([v]) => SP.readDate(v)), READ.map(([, d]) => d));
    const NOT = ['Dec-26', '12-20-26', '20/12/2026', '2/30/27', '13/1/26', 'Foo 3, 2026', '20-Foo-26', '2026/12/20/1', '20.12.2026', 'soon'];
    C.eq('C2: a form of two meanings, or a day that is not one, is still not read', NOT.map(v => SP.readDate(v)), NOT.map(() => null));
    // a pull written 12/20/26: every row lands in its month, none in No date
    const MONTHS = [[2026, 10], [2026, 11], [2026, 12], [2027, 1], [2027, 2], [2027, 3], [2027, 4], [2027, 5], [2027, 6], [2027, 7], [2027, 8], [2027, 9]];
    const rows = Array.from({ length: 20 }, (_, k) => { const [y, m] = MONTHS[k % 12]; return { ...ROW, 'CCaR No': 'DD' + (100 + k), Date: m + '/15/' + String(y).slice(2), Amount: String(1000 * (k + 1)) }; });
    const want = new Array(15).fill(0);
    rows.forEach((o, k) => { const [y, m] = MONTHS[k % 12]; want[(y - 2026) * 12 + (m - 10) + 1] += Number(o.Amount) * 100; });
    const r = await T.imp([['om.csv', csv(rows)]]);
    const b = T.model().blocks.find(x => x.key === 'om|2027');
    C.eq('C2: a pull written M/D/YY puts each row in its month, and nothing in No date', b && b.cols, want);
    C.chk('C2: …and the import says no Date was unreadable', r.ok === true && !/Date that could not be read/.test(r.message), J(r));
    T.t.close();
    // an unread Date: a warning naming the money in No date, by appropriation
    const P = await boot();
    const om = [1, 2, 3, 4].map(k => ({ ...ROW, 'CCaR No': 'XX' + k, Amount: '1000', Date: k === 2 ? 'soon' : '2027-01-10' }));
    const ff = [1, 2, 3].map(k => ({ ...ROW, Budget: FFB, 'CCaR No': 'YY' + k, Amount: '2000', Date: k === 1 ? '2027-01-10' : k === 2 ? 'Mar-26' : '12-20-26' }));
    const r2 = await P.imp([['om.csv', csv(om)], ['ff.csv', csv(ff)]]);
    const said = '3 rows have a Date that could not be read: they are in the No date column, in no month, holding ' + usd(100000) + ' of O&M’s ' + usd(400000)
      + ' (25.00%) and ' + usd(400000) + ' of Full Fund’s ' + usd(600000) + ' (66.67%) (see the Import report for the dates it reads).';
    C.chk('C2: an unread Date makes the import a warning that says how much money it puts in No date, by appropriation', r2.ok === true && r2.warn === true && r2.message.includes(said), J(r2));
    const b2 = P.model().blocks.find(x => x.key === 'om|2027');
    C.eq('C2: …and that is where the money is', b2 && b2.cols[14], 100000);
    P.t.close();
    const U = await boot();
    const m = await U.ui([['om.csv', csv(om)]]);
    C.chk('C2 (page): the message line is a warning', /msg-warn/.test(m.cls) && m.text.includes('1 row has a Date that could not be read: it is in the No date column, in no month, holding '
      + usd(100000) + ' of O&M’s ' + usd(400000) + ' (25.00%)'), J(m));
    U.t.close();
  });

  // ===================================================================================================================
  // C3 — rows hidden or filtered out in Excel
  // ===================================================================================================================
  await block('C3', async () => {
    const amt = [100, 200, 300, 400, 500];
    const rows = (hide) => amt.map((a, k) => ({ ...ROW, 'CCaR No': 'HH' + k, Amount: a, _hidden: hide ? (k === 1 ? '1' : k === 3 ? 'true' : '') : '' }));
    const T = await boot();
    const r = await T.imp([['hidden.xlsx', book('hidden.xlsx', [{ name: 'O&M Raw Data', xml: sheetXml(pullLines(rows(true))) }])]]);
    const want = 'Check: 2 O&M rows (' + usd(20000 + 40000) + ') were hidden or filtered out in Excel: they are imported like every other row, as a file is imported whole, '
      + 'whatever Excel shows (see the Import report).';
    C.chk('C3: the import is a warning that says how many rows were hidden in Excel, and their money', r.ok === true && r.warn === true && r.message.includes(want), J(r));
    C.eq('C3: every row is imported, the hidden ones included', [T.SP.state.pulls.current.om.rows.length, T.approved('om')], [5, amt.reduce((a, x) => a + x * 100, 0)]);
    const L = T.lines();
    C.chk('C3: the sheet’s line in the Import report says so', L.some(l => /^ {2}Sheet “O&M Raw Data”: used — .*; 2 rows hidden or filtered out in Excel, imported like every other/.test(l)), J(L));
    const h = L.findIndex(l => /^Rows hidden or filtered out in Excel \(imported like every other row: a pull is imported whole, whatever Excel shows\): 2\.$/.test(l));
    C.chk('C3: the Import report lists each hidden row with its money', h >= 0 && /“hidden\.xlsx” › “O&M Raw Data” row 3 \(O&M\): \$200\.00\.$/.test(L[h + 1] || '')
      && /row 5 \(O&M\): \$400\.00\.$/.test(L[h + 2] || ''), J(L.slice(h, h + 3)));
    const W = await workbookText(T.SP);
    C.chk('C3: the workbook’s Import Report sheet lists them too', !!W && W.some(l => /^Rows hidden or filtered out in Excel/.test(l)) && W.some(l => /row 5 \(O&M\): \$400\.00\./.test(l)), J(W && W.slice(0, 30)));
    T.t.close();
    // control: the same workbook with no row hidden says nothing
    const P = await boot();
    const r0 = await P.imp([['shown.xlsx', book('shown.xlsx', [{ name: 'O&M Raw Data', xml: sheetXml(pullLines(rows(false))) }])]]);
    C.chk('C3 (control): with no row hidden the import says nothing of it, and is a plain success', r0.warn === false && !/hidden/.test(r0.message) && !P.lines().some(l => /hidden/.test(l)), J(r0));
    P.t.close();
    // a BAE report's hidden row
    const B = await boot();
    const bae = [['Invented Budget One', 2027, 2500000, 2500000], ['Invented Budget Two', 2027, 1500000, 1500000, '1'], ['Invented Budget Three', 2027, 900000, 900000]];
    const rb = await B.imp([['bae.xlsx', book('bae.xlsx', [{ name: 'Report', xml: sheetXml(baeLines(bae)) }])]]);
    C.chk('C3: a BAE report’s hidden row is said too', rb.ok === true && rb.warn === true && rb.message.includes('Check: 1 row of the BAE report was hidden or filtered out in Excel: it is imported like every other row')
      && B.SP.state.bae.current.rows.length === 3, J(rb));
    B.t.close();
  });

  // ===================================================================================================================
  // C4 — merged cells in the data
  // ===================================================================================================================
  await block('C4', async () => {
    // a title merged across row 1, the header on row 2, the PMO merged down rows 3-5, and a merge from row 6 past the last row
    const data = [{ ...ROW, 'CCaR No': 'MM1', Amount: 100, PMO: 'Alpha Wing (AW)' }, { ...ROW, 'CCaR No': 'MM2', Amount: 200, PMO: '' },
      { ...ROW, 'CCaR No': 'MM3', Amount: 300, PMO: '' }, { ...ROW, 'CCaR No': 'MM4', Amount: 400, PMO: 'Beta Wing (BW)' }];
    const lines = [{ r: 1, cells: ['Invented pull, December'] }].concat(pullLines(data, 2));
    const xml = sheetXml(lines, { merges: ['A1:F1', PMO_COL + '3:' + PMO_COL + '5', PMO_COL + '6:' + PMO_COL + '9'] });
    const T = await boot();
    const r = await T.imp([['merged.xlsx', book('merged.xlsx', [{ name: 'O&M Raw Data', xml }])]]);
    const pmo = HEADERS.indexOf('PMO');
    C.eq('C4: the PMO merged down rows 3-5 is read on each of them; a merge past the last row makes no rows', T.SP.state.pulls.current.om.rows.map(x => x.c[pmo]),
      ['Alpha Wing (AW)', 'Alpha Wing (AW)', 'Alpha Wing (AW)', 'Beta Wing (BW)']);
    C.chk('C4: the import says how many merged cells it filled, and stays a plain success',
      r.ok === true && r.warn === false && r.message.includes('2 merged cells were read as the value Excel shows in them, the first cell of their range (see the Import report).'), J(r));
    const L = T.lines();
    C.chk('C4: the sheet’s line in the Import report names the range (the title above the header is not data)',
      L.some(l => l.includes('2 merged cells filled from the first cell of its range (' + PMO_COL + '3:' + PMO_COL + '5)')) && !L.some(l => /A1:F1/.test(l)), J(L));
    C.chk('C4: no requirement is filed under no PMO', !T.SP.state.pulls.current.om.rows.some(x => x.c[pmo] === ''));
    T.t.close();
    // a BAE report whose Budget Name is merged down over two of its FY rows
    const B = await boot();
    const xb = sheetXml(baeLines([['Invented Budget One', 2027, 2500000, 2500000], ['', 2028, 1500000, 1500000], ['Invented Budget Two', 2027, 900000, 900000]]), { merges: ['A2:A3'] });
    const rb = await B.imp([['bae.xlsx', book('bae.xlsx', [{ name: 'Report', xml: xb }])]]);
    C.eq('C4: a BAE report’s Budget Name merged over two rows names both', B.SP.state.bae.current.rows.map(x => [x.c[0], x.c[1], !!(x.bad && x.bad.length)]),
      [['Invented Budget One', 2027, false], ['Invented Budget One', 2028, false], ['Invented Budget Two', 2027, false]]);
    C.chk('C4: …and is said', rb.message.includes('1 merged cell was read as the value Excel shows in it, the first cell of its range'), J(rb));
    B.t.close();
  });

  // ===================================================================================================================
  // C5 — workbook parts under other names
  // ===================================================================================================================
  await block('C5', async () => {
    const data = [1, 2, 3].map(k => ({ ...ROW, 'CCaR No': 'SS' + k, Title: 'Shared title ' + k, Amount: 1000 * k }));
    const T = await boot();
    const variant = async (label, file, o) => {
      const ss = [];
      const xml = sheetXml(pullLines(data), { ss });
      const buf = book(file, [{ name: 'O&M Raw Data', xml }], Object.assign({}, o, o.sst ? { sst: Object.assign({ strings: ss }, o.sst) } : {}));
      const p = await refusal(T.parse([[file, buf]]));
      const ok = p === null;
      const got = ok ? await T.parse([[file, buf]]) : null;
      C.chk('C5 (' + label + '): read, every row and its text', ok && got.report.refusedFiles.length === 0 && J(got.pulls.om.rows.map(x => [x.c[2], x.c[3]]))
        === J(data.map(d => [d['CCaR No'], d.Title])), ok ? J(got.report.refusedFiles) : String(p && p.message));
    };
    await variant('shared strings named xl/SharedStrings.xml', 'case.xlsx', { sst: { part: 'xl/SharedStrings.xml', target: 'SharedStrings.xml' } });
    await variant('shared strings named xl/strings1.xml', 'other.xlsx', { sst: { part: 'xl/strings1.xml', target: 'strings1.xml' } });
    await variant('a relationship naming the part in another letter case', 'mixed.xlsx', { sst: { part: 'xl/SharedStrings.xml', target: 'sharedStrings.xml' } });
    await variant('the workbook named xl/Workbook.xml', 'wbcase.xlsx', { wb: 'xl/Workbook.xml', sst: { part: 'xl/sharedStrings.xml', target: 'sharedStrings.xml' } });
    await variant('every part outside xl/', 'book.xlsx', { wb: 'book/main.xml', sheetPart: () => 'book/sheets/s1.xml', sheetTarget: () => 'sheets/s1.xml',
      sst: { part: 'book/text.xml', target: 'text.xml' } });
    await variant('targets written from the package root', 'abs.xlsx', { sheetTarget: () => '/xl/worksheets/sheet1.xml', sst: { part: 'xl/sharedStrings.xml', target: '/xl/sharedStrings.xml' } });
    // control: a workbook whose cells point at shared strings it does not have is still damaged, and said so
    const ss = [];
    const broken = book('nosst.xlsx', [{ name: 'O&M Raw Data', xml: sheetXml(pullLines(data), { ss }) }]);
    const e = await refusal(T.parse([['nosst.xlsx', broken]]));
    C.chk('C5 (control): cells pointing at shared strings the file does not hold are still refused as damaged', !!e && /not a readable \.xlsx|shared-string table/.test(e.message), String(e && e.message));
    T.t.close();
  });

  // ===================================================================================================================
  // C6 — the refusal names what is wrong with the sheet that came closest
  // ===================================================================================================================
  await block('C6', async () => {
    const T = await boot();
    const one = [{ ...ROW, 'CCaR No': 'RR1', Amount: 100 }];
    // two Amount columns (J and the 33rd, AG)
    const dupLines = [{ r: 1, cells: HEADERS.concat(['Amount']) }, { r: 2, cells: HEADERS.map(h => one[0][h]).concat([5]) }];
    const amtCol = colL(HEADERS.indexOf('Amount')), extraCol = colL(HEADERS.length);
    const e1 = await refusal(T.parse([['dup.xlsx', book('dup.xlsx', [{ name: 'Notes', xml: sheetXml([{ r: 1, cells: ['nothing here'] }]) }, { name: 'Pull', xml: sheetXml(dupLines) }])]]));
    C.chk('C6: two Amount columns: the refusal says so, naming the sheet and both columns', !!e1 && e1.message.includes('The closest is the sheet “Pull”: two columns are headed “Amount” ('
      + amtCol + ' and ' + extraCol + '), so the tool cannot tell which to read.'), String(e1 && e1.message));
    // a header renamed "Amount ($)"
    const ren = HEADERS.map(h => (h === 'Amount' ? 'Amount ($)' : h));
    const renLines = [{ r: 1, cells: ren }, { r: 2, cells: HEADERS.map(h => one[0][h]) }];
    const e2 = await refusal(T.parse([['ren.xlsx', book('ren.xlsx', [{ name: 'Pull', xml: sheetXml(renLines) }])]]));
    C.chk('C6: a renamed header: the refusal names the header the closest sheet lacks', !!e2 && e2.message.includes('The closest is the sheet “Pull”: row 1 comes closest but has no “Amount”.'), String(e2 && e2.message));
    const e3 = await refusal(T.parse([['ren.csv', [ren.map(q).join(',')].concat([HEADERS.map(h => q(one[0][h])).join(',')]).join('\n')]]));
    C.chk('C6: …in a CSV too, as a sentence of its own', !!e3 && e3.message.includes('. Row 1 comes closest but has no “Amount”.'), String(e3 && e3.message));
    // a sheet with the headers and no rows is closer than one missing a header
    const e4 = await refusal(T.parse([['two.xlsx', book('two.xlsx', [{ name: 'Old', xml: sheetXml(renLines) }, { name: 'Empty', xml: sheetXml([{ r: 1, cells: HEADERS }]) }])]]));
    C.chk('C6: the sheet with every header and no data rows is the closest', !!e4 && e4.message.includes('The closest is the sheet “Empty”: it has the column headers (row 1) but no data rows below them.'), String(e4 && e4.message));
    // control: a workbook nothing in which comes close names no sheet
    const e5 = await refusal(T.parse([['far.xlsx', book('far.xlsx', [{ name: 'Notes', xml: sheetXml([{ r: 1, cells: ['a', 'b'] }]) }])]]));
    C.chk('C6 (control): nothing close, nothing named', !!e5 && !/The closest/.test(e5.message), String(e5 && e5.message));
    T.t.close();
  });

  // ===================================================================================================================
  // C7 — a mostly-UTF-8 CSV whose counts tie
  // ===================================================================================================================
  await block('C7', async () => {
    const enc = new TextEncoder();
    const head = enc.encode(csv([]) + '\n');
    const rowText = HEADERS.map(h => q({ ...ROW, 'CCaR No': 'EE1', Amount: '100', Title: 'Café', PMO: 'Alpha Wing @@' }[h])).join(',');
    const body = enc.encode(rowText);
    const at = rowText.indexOf('@@');
    // one é as UTF-8 (two bytes) and one stray Windows-1252 en dash (0x96) in place of the "@@": one good sequence, one bad byte
    const pre = enc.encode(rowText.slice(0, at)), post = enc.encode(rowText.slice(at + 2));
    const bytes = new Uint8Array(head.length + pre.length + 1 + post.length);
    bytes.set(head, 0); bytes.set(pre, head.length); bytes[head.length + pre.length] = 0x96; bytes.set(post, head.length + pre.length + 1);
    const T = await boot();
    const p = await T.parse([['tie.csv', bytes.buffer]]);
    const row = p.pulls.om.rows[0];
    C.eq('C7: on a tie the file is UTF-8: “Café” stays “Café”, and only the stray byte is �', [row.c[HEADERS.indexOf('Title')], row.c[HEADERS.indexOf('PMO')]], ['Café', 'Alpha Wing \uFFFD']);
    C.chk('C7: the note says it is UTF-8 with one byte that is not, never “read as Windows-1252”',
      p.report.files[0].notes.some(n => /^It is UTF-8 text, but 1 byte in it is not/.test(n)) && !p.report.files[0].notes.some(n => /Windows-1252/.test(n)), J(p.report.files[0].notes));
    // control: a Windows-1252 file (é as the one byte 0xE9, no UTF-8 at all) is still read as Windows-1252
    const w = enc.encode(rowText.replace('@@', '').replace('Café', 'Caf@'));
    const wb = new Uint8Array(head.length + w.length);
    wb.set(head, 0); wb.set(w, head.length); wb[head.length + rowText.replace('@@', '').indexOf('Café') + 3] = 0xE9;
    const pw = await T.parse([['cp.csv', wb.buffer]]);
    C.chk('C7 (control): a Windows-1252 file is still read as Windows-1252', pw.pulls.om.rows[0].c[HEADERS.indexOf('Title')] === 'Café'
      && pw.report.files[0].notes.some(n => /read as Windows-1252/.test(n)), J(pw.report.files[0].notes));
    T.t.close();
  });

  // ===================================================================================================================
  // C8 — Excel's accounting zero
  // ===================================================================================================================
  await block('C8', async () => {
    const T = await boot();
    const SP = T.SP;
    const DASH = ['-', ' - ', '$ -', '$  -   ', '\u2212', '-$'];
    C.eq('C8: a lone dash, with or without its $ and spaces, is $0.00', DASH.map(v => SP.parseAmount(v)), DASH.map(() => ({ cents: 0, how: 'dash' })));
    C.eq('C8 (control): a dash with a figure, two dashes, or $ alone, read as before', ['-5', '--', '- -', '$', '$-0'].map(v => SP.parseAmount(v)),
      [{ cents: -500, how: 'text' }, { cents: null, how: 'bad' }, { cents: null, how: 'bad' }, { cents: null, how: 'bad' }, { cents: 0, how: 'dollar' }]);
    const rows = [{ ...ROW, 'CCaR No': 'ZZ1', Amount: '1000' }].concat(['-', ' $ -   ', '$-', '-'].map((a, k) => ({ ...ROW, 'CCaR No': 'ZZ' + (k + 2), Amount: a })));
    const r = await T.imp([['om.csv', csv(rows)]]);
    C.chk('C8: rows whose Amount is the accounting zero are read, and the import is a plain success', r.ok === true && r.warn === false && !/could not be read/.test(r.message), J(r));
    C.eq('C8: …each at $0.00, none unreadable', T.SP.state.pulls.current.om.rows.map(x => [x.c[HEADERS.indexOf('Amount')], !!(x.bad && x.bad.length)]),
      [[100000, false], [0, false], [0, false], [0, false], [0, false]]);
    C.chk('C8: the Import report counts them as a conversion', T.lines().some(l => /^Conversions: .*4 amounts written as a dash \(Excel’s accounting zero, such as "\$ -"\), read as \$0/.test(l)), J(T.lines()));
    T.t.close();
    // in a BAE report, a dash is the report's zero too
    const B = await boot();
    await B.imp([['bae.xlsx', book('bae.xlsx', [{ name: 'Report', xml: sheetXml(baeLines([['Invented Budget One', 2027, 2500000, '-'], ['Invented Budget Two', 2027, '$ -', 900000]])) }])]]);
    C.eq('C8: a BAE report’s dash reads as $0.00, the row readable', B.SP.state.bae.current.rows.map(x => [x.c[2], x.c[3], !!(x.bad && x.bad.length)]),
      [[250000000, 0, false], [0, 90000000, false]]);
    B.t.close();
  });

  // ===================================================================================================================
  // C9 — a BAE report's number read to the cent as a pull's is
  // ===================================================================================================================
  await block('C9', async () => {
    // 1.005 and -0.005 dollars, written as the number cells Excel writes: half a cent each, half away from zero (CONTRACT §2):
    // $1.01 and -$0.01. Math.round(v*100) read the float's binary (1.00499…) and rounded a half toward +infinity: $1.00, $0.00.
    const T = await boot();
    const pull = [{ ...ROW, 'CCaR No': 'CC1', Amount: 1.005 }, { ...ROW, 'CCaR No': 'CC2', Amount: -0.005 }, { ...ROW, 'CCaR No': 'CC3', Amount: 2500000.125 }];
    const bae = [['Invented Budget One', 2027, 1.005, -0.005], ['Invented Budget Two', 2027, 2500000.125, 2500000]];
    await T.imp([['both.xlsx', book('both.xlsx', [{ name: 'O&M Raw Data', xml: sheetXml(pullLines(pull)) }, { name: 'Report', xml: sheetXml(baeLines(bae)) }])]]);
    const amt = HEADERS.indexOf('Amount');
    C.eq('C9: the pull reads its numbers to the cent, half away from zero', T.SP.state.pulls.current.om.rows.map(x => x.c[amt]), [101, -1, 250000013]);
    C.eq('C9: the BAE report reads the same numbers the same way', T.SP.state.bae.current.rows.map(x => [x.c[2], x.c[3]]), [[101, -1], [250000013, 250000000]]);
    T.t.close();
  });

  // ===================================================================================================================
  // C10 — PDFs: characters the font lacks
  // ===================================================================================================================
  await block('C10', async () => {
    const T = await boot();
    const SP = T.SP;
    const txt = 'Sensor ≥ 5 → upgrade ✓ • “ok” … a\u00a0b\u2009c ﬁ 日本 Ω';
    const b = SP.pdfBytes({ title: 'x', pages: [{ w: 400, h: 100, ops: [{ t: 'text', x: 10, y: 20, s: txt, size: 9 }] }] });
    writeFileSync(join(tmp.dir, 'c10.pdf'), b);
    const pt = spawnSync('pdftotext', [join(tmp.dir, 'c10.pdf'), '-'], { encoding: 'utf8' });
    C.eq('C10: the symbols the font lacks are written as what they mean; what has no such form is “?”', J([pt.stdout.trim(), pt.stderr]),
      J(['Sensor >= 5 -> upgrade Yes • “ok” … a b c fi ?? ?', '']));
    C.eq('C10: the PDF carries how many characters it could not print, and which', J(b.unprinted), J({ n: 3, chars: ['日', '本', 'Ω'] }));
    C.eq('C10: the sentence for the message', SP.pdfUnprintedSay(b), ' The PDF could not print 3 characters, which show as “?”: “日”, “本” and “Ω”.');
    C.eq('C10: for several PDFs it says so, counting each', SP.pdfUnprintedSay([b, b]), ' The PDFs could not print 6 characters, which show as “?”: “日”, “本” and “Ω”.');
    const clean = SP.pdfBytes({ title: 'x', pages: [{ w: 200, h: 100, ops: [{ t: 'text', x: 10, y: 20, s: 'Plain text — “é”', size: 9 }] }] });
    C.eq('C10 (control): a PDF that printed everything says nothing', [clean.unprinted.n, SP.pdfUnprintedSay(clean)], [0, '']);
    const b2 = SP.pdfBytes({ title: 'x', pages: [{ w: 400, h: 100, ops: [{ t: 'text', x: 10, y: 20, s: txt, size: 9 }] }] });
    C.chk('C10: the same input still gives the same bytes', Buffer.compare(Buffer.from(b), Buffer.from(b2)) === 0);
    T.t.close();
  });
  // the page: a title the font cannot print, downloaded from Publish PDFs (a block of its own, so it runs whatever the writer
  // above did). The document prints some "?" of its own (a heading asks one), so what the title adds is the same
  // document's count with a plain title taken from it
  await block('C10', async () => {
    const pubOf = async (title, zip) => {
      const U = await boot();
      const rows = [{ ...ROW, 'CCaR No': 'JSF0001', Title: title, Amount: '5000000' }, { ...ROW, 'CCaR No': 'JSF0002', Title: 'Plain title', Amount: '2000000' }];
      await U.ui([['om.csv', csv(rows)]]);
      const got = [];
      U.SP.download = (name, data) => { got.push({ name, data }); return name; };
      const main = U.view('publish');
      await settle(40);
      const btn = main.querySelector('button[data-act=pubdoc][data-m="dm"][data-k="ap:om"]');
      if (!btn) { U.t.close(); return null; }
      btn.dispatchEvent(new U.t.window.MouseEvent('click', { bubbles: true }));
      for (let i = 0; i < 200 && !got.length; i++) await settle(10);
      await settle(40);   // the button's work ends after the download is handed over
      const file = join(tmp.dir, 'c10ui-' + (title === 'Plain title' ? 'plain' : 'odd') + '.pdf');
      writeFileSync(file, got[0].data);
      const text = spawnSync('pdftotext', [file, '-'], { encoding: 'utf8' }).stdout;
      const out = { text, marks: (text.match(/\?/g) || []).length, msg: U.msg() };
      if (zip) {
        const keep = got.length;
        U.view('publish');
        const z = U.doc.querySelector('button[data-act=pubzip][data-m="dm"]');
        if (z) z.dispatchEvent(new U.t.window.MouseEvent('click', { bubbles: true }));
        for (let i = 0; i < 300 && got.length === keep; i++) await settle(10);
        await settle(40);
        out.zipMsg = U.msg();
      }
      U.t.close();
      return out;
    };
    const odd = await pubOf('Sensor ≥ 5 → upgrade ✓ 日本', true), plain = await pubOf('Plain title', false);
    C.chk('C10 (page): Publish PDFs offers the O&M document', !!odd && !!plain);
    if (odd && plain) {
      const added = odd.marks - plain.marks;
      C.chk('C10 (page): the PDF prints the title readably', /Sensor >= 5 -> upgrade Yes \?\?/.test(odd.text), odd.text.slice(0, 600));
      C.chk('C10 (page): the message is a warning that says how many characters the PDF could not print, the count the PDF shows',
        /msg-warn/.test(odd.msg.cls) && added > 0 && odd.msg.text.includes(' The PDF could not print ' + added + ' characters, which show as “?”: “日” and “本”.'), J([odd.msg, added]));
      C.chk('C10 (page): Download all says it of the PDFs together', /msg-warn/.test(odd.zipMsg.cls)
        && /The PDFs could not print \d+ characters, which show as “\?”: “日” and “本”\./.test(odd.zipMsg.text), J(odd.zipMsg));
      C.chk('C10 (page, control): a PDF that prints everything is handed over as a plain success, saying nothing of it',
        /msg-ok/.test(plain.msg.cls) && !/could not print/.test(plain.msg.text), J(plain.msg));
    }
  });

  // ===================================================================================================================
  // C11 — rows a saved plan holds that cannot be read, and plans saved by earlier builds
  // ===================================================================================================================
  await block('C11', async () => {
    const amt = HEADERS.indexOf('Amount'), fy = HEADERS.indexOf('FY');
    // a plan made by this build: an O&M pull (one of its rows unreadable as imported: Amount n/a), then a second import, so an
    // earlier O&M pull is kept for What changed
    const mk = (n, a) => Array.from({ length: n }, (_, k) => ({ ...ROW, 'CCaR No': 'KK' + k, Amount: String(a) }));
    const A = await boot();
    await A.imp([['om.csv', csv(mk(3, 2000))]]);
    await A.imp([['om.csv', csv(mk(4, 1000).concat([{ ...ROW, 'CCaR No': 'KK9', Amount: 'n/a' }]))]], T2);
    const good = JSON.parse(J(A.SP.state));
    A.t.close();
    const bad = JSON.parse(J(good));
    bad.pulls.current.om.rows[0].c[amt] = 100000.5;      // not whole cents
    bad.pulls.current.om.rows[1].c[fy] = '2027';         // an FY that is text
    bad.pulls.previous.om.rows[2].c[amt] = null;         // an Amount gone, with no reason given
    const want = ' Check: 2 rows of the O&M pull and 1 row of the earlier O&M pull (kept for What changed) have an FY or Amount that cannot be read (an FY must be '
      + 'a whole year and an Amount whole cents), so they are counted in no figure. The file was changed after they were imported: import the pull again to read '
      + 'them from its CCaR file.';
    // opened: the page says so, as a warning, and opens the rest
    const O = await boot(bad);
    const m = O.msg();
    C.chk('C11: opening a plan whose rows cannot be read says so, as a warning', /msg-warn/.test(m.cls) && m.text.includes(want), J(m));
    C.chk('C11: …the row unreadable as imported (it says why) is not among them, and the plan opens', /^Opened the saved plan/.test(m.text) && O.SP.state.pulls.current.om.rows.length === 5);
    C.eq('C11: …and those rows count in no figure, as before (O&M is its two good $1,000.00 rows)', O.approved('om'), 200000);
    O.t.close();
    const S = loadTool({ modules: ['util', 'xlsx-read', 'import', 'engine', 'store'], state: bad });
    const si = S.SP.storeInit();
    C.chk('C11: the store says it, with warn set', si.ok === true && si.warn === true && si.message.endsWith(want), J(si));
    S.close();
    // taken into a page from a file
    const SV = await boot(bad), html = SV.SP.savedHtml();
    SV.t.close();
    const P = await boot();
    const tk = await P.ui([['plan.html', html]]);
    C.chk('C11: taking such a plan says it too, as a warning', /msg-warn/.test(tk.cls) && tk.text.includes(want), J(tk));
    P.t.close();
    // control: the same plan undamaged opens as a plain success that says nothing of it
    const G = await boot(good);
    const mg = G.msg();
    C.chk('C11 (control): a plan whose rows all read opens as before', !/msg-warn|msg-err/.test(mg.cls) && !/Check:/.test(mg.text) && /^Opened the saved plan/.test(mg.text), J(mg));
    G.t.close();

    // PLANS SAVED BY EARLIER BUILDS open exactly as they did: the same message, the same figures and the same Import report as
    // the build before this change opens them with
    const BEFORE = ['9a7ba79', '76619fa', '563fca2', '503647b'], MAIN = '503647b';
    const builds = {};
    for (const c of BEFORE) builds[c] = await assembleAt(c);
    if (!C.chk('C11: the earlier builds are in this clone (' + BEFORE.join(', ') + '); in a shallow clone run git fetch --unshallow', BEFORE.every(c => builds[c]))) return;
    const withState = (h, st) => h.replace('<script id="spState" type="application/json">null</script>',
      () => '<script id="spState" type="application/json">' + J(st).replace(/</g, '\\u003c') + '</script>');
    const stateOf = h => { const x = /<script id="spState" type="application\/json">([\s\S]*?)<\/script>/.exec(h); return x ? JSON.parse(x[1]) : null; };
    const mainPage = builds[MAIN]({});
    const look = t => {
      const SPx = t.SP, msg = t.window.document.getElementById('uiMsg');
      return J({ msg: msg ? [msg.textContent, msg.className] : null,
        model: SPx.buildModel(SPx.state.pulls.current, SPx.state.settings, SPx.defaultView(), SPx.state.bae ? SPx.state.bae.current : null),
        report: SPx.state.lastImport ? SPx.importReportLines(SPx.state.lastImport.report) : [] });
    };
    for (const c of BEFORE) {
      const tb = await up(loadTool({ html: builds[c]({}) }));
      tb.window.confirm = () => true;
      const rows = mk(3, 1500).concat([{ ...ROW, 'CCaR No': 'KK8', Amount: 'n/a' }, { ...ROW, 'CCaR No': 'KK7', Amount: '250', Date: 'soon' }, mk(1, 1500)[0]]);
      tb.SP.applyImport(await tb.SP.parseFiles([{ name: 'om.csv', data: csv(rows) }, { name: 'ff.csv', data: csv(mk(2, 3000).map(o => ({ ...o, Budget: FFB }))) }], { now: T1 }));
      const st = stateOf(tb.SP.savedHtml());
      tb.close();
      if (!C.chk('C11 (' + c + '): that build saved a plan', !!st)) continue;
      const before = await up(loadTool({ html: withState(mainPage, st) })), now = await up(loadTool({ state: st }));
      C.eq('C11 (' + c + '): a plan that build saved opens as it did before this change: the same message, figures and Import report', look(now), look(before));
      C.chk('C11 (' + c + '): …and opens, with no word of rows that cannot be read', !/Check:/.test(now.window.document.getElementById('uiMsg').textContent));
      before.close(); now.close();
    }
  });
} catch (e) {
  C.chk('the run stopped before the end: ' + String((e && e.stack) || e).split('\n').slice(0, 3).join(' | '), false);
} finally {
  tmp.rm();
}
C.done();

// an earlier build of the page, assembled from this clone's history by that build's own build.mjs
async function assembleAt(commit) {
  if (spawnSync('git', ['-C', REPO, 'cat-file', '-e', commit + '^{commit}']).status !== 0) return null;
  const root = join(tmp.dir, 'at-' + commit, 'apex');
  const ls = spawnSync('git', ['-C', REPO, 'ls-tree', '-r', '--name-only', commit, 'apex/src/', 'apex/build.mjs', 'apex/assets/'], { encoding: 'utf8' });
  const files = ls.stdout.split('\n').filter(Boolean);
  if (!files.includes('apex/build.mjs')) return null;
  for (const f of files) {
    const r = spawnSync('git', ['-C', REPO, 'show', commit + ':' + f], { maxBuffer: 1 << 28 });
    if (r.status !== 0) return null;
    const out = join(root, f.replace(/^apex\//, ''));
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, r.stdout);
  }
  const { assemble } = await import(pathToFileURL(join(root, 'build.mjs')).href);
  return assemble;
}
