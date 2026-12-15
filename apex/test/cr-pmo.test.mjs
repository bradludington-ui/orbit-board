// CR Cash Needs for one PMO, and the By PMO summary (CONTRACT §106, item 205). Brad, 15 Dec 2026: "Add new feature to also
// filter CR needs by PMO."; his answers: the Excel stays the whole portfolio ("No. The Excel pulls everything."), the
// view-only copy offers the picker ("Yes."), and a PMO summary ("Yes. I need a PMO summary in the excel"). Invented data;
// every expectation is worked out by hand below, never asked of the code.
//
//   node apex/test/cr-pmo.test.mjs
process.env.TZ = 'America/New_York';
import { loadTool, pageHtml, checks } from './harness.mjs';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const C = checks('cr-pmo');
const J = x => JSON.stringify(x);
const settle = (ms = 40) => new Promise(res => setTimeout(res, ms));
const HEADERS = ['FY', 'CCaR No', 'Title', 'Budget', 'Plan Event', 'Date', 'Amount', 'Alloc', 'PMO'];
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => q(o[h])).join(','))).join('\n');
const AV = 'Air Vehicle (AV)', PP = 'Propulsion (PP)';
const B = { disc: 'USAF O&M- Tessa Base Discretionary', ang: 'USAF ANG O&M Tessa Discretionary', mand: 'USAF O&M- Tessa Base Mandatory', ff: 'STOVL Full Fund Tessa Discretionary' };
const row = (FY, ccar, Title, Budget, pe, Date, k, Alloc, PMO) => ({ FY, 'CCaR No': ccar, Title, Budget, 'Plan Event': pe, Date, Amount: String(k * 1000), Alloc, PMO });
const F = 'Forecast', X = 'Actual Execution', NA = 'Not Allocated';
// THE PULL ($K), cr.test's, with its two offices. The CR: 12 Dec 2026 to 30 Apr 2027 (FY2027), nine periods:
//   Dec 2026 | 1-15 Jan | 16-31 Jan | 1-15 Feb | 16-28 Feb | 1-15 Mar | 16-31 Mar | 1-15 Apr | 16-30 Apr
// Propulsion (PP):
//   O&M USAF  Lark Repair (K1)    Lot 1 20 Dec 1,000; Lot 2 10 Jan 500           -> 1,000 | 500 | . ...        = 1,500
//   FF  STOVL Hawk Engines (K7)   Buy 15 Mar 250 (Not Allocated); Buy 2 16 Mar 150 -> 1-15 Mar 250, 16-31 Mar 150 = 400
//   PP's CR need 1,900, two lines; nothing of PP's is left out.
// Air Vehicle (AV):
//   O&M USAF  Wren Overhaul (K2)  Phase I 16 Jan 300                              -> 16-31 Jan 300
//   O&M ANG   Kite Spares (K3)    Kit 30 Apr 200                                  -> 16-30 Apr 200
//   AV's CR need 500, two lines. Left out, all AV's: Wren Phase 0 obligated 400, Moth Tooling Mandatory 600, Gull Support
//   Early (before the CR) 50, Late (after) 70, Undated 80, Owl Legacy FY2026 inside the CR 90.
// The two add to the portfolio's 2,400: Dec 1,000 | 500 | 300 | 0 | 0 | 250 | 150 | 0 | 200.
const OM = [row(2027, 'K1', 'Lark Repair', B.disc, 'Lot 1', '2026-12-20', 1000, F, PP), row(2027, 'K1', 'Lark Repair', B.disc, 'Lot 2', '2027-01-10', 500, F, PP),
  row(2027, 'K2', 'Wren Overhaul', B.disc, 'Phase I', '2027-01-16', 300, F, AV), row(2027, 'K3', 'Kite Spares', B.ang, 'Kit', '2027-04-30', 200, F, AV),
  row(2027, 'K2', 'Wren Overhaul', B.disc, 'Phase 0', '2026-12-15', 400, X, AV), row(2027, 'K4', 'Moth Tooling', B.mand, 'Tools', '2027-02-01', 600, F, AV),
  row(2027, 'K5', 'Gull Support', B.disc, 'Early', '2026-12-11', 50, F, AV), row(2027, 'K5', 'Gull Support', B.disc, 'Late', '2027-05-01', 70, F, AV),
  row(2027, 'K5', 'Gull Support', B.disc, 'Undated', '', 80, F, AV), row(2026, 'K6', 'Owl Legacy', B.disc, 'Carry', '2027-01-05', 90, F, AV)];
const FF = [row(2027, 'K7', 'Hawk Engines', B.ff, 'Buy', '2027-03-15', 250, NA, PP), row(2027, 'K7', 'Hawk Engines', B.ff, 'Buy 2', '2027-03-16', 150, F, PP)];
const K = k => k * 100000;
const NOW = '2026-12-04T12:00:00.000Z';
const PPA = [K(1000), K(500), 0, 0, 0, K(250), K(150), 0, 0], AVA = [0, 0, K(300), 0, 0, 0, 0, 0, K(200)];
const ZOUT = { before: 0, nodate: 0, after: 0, prior: 0, mand: 0, obligated: 0 };
const AVOUT = { before: K(50), nodate: K(80), after: K(70), prior: K(90), mand: K(600), obligated: K(400) };
const errs = t => t.errors.filter(e => !/^Not implemented/.test(String(e)));

try {
  const A = loadTool({ html: pageHtml({}) }), Wd = A.window, doc = Wd.document, S = A.SP;
  for (let i = 0; i < 200 && !doc.getElementById('uiMain'); i++) await settle(5);
  const main = () => doc.getElementById('uiMain');
  const got = [];
  S.download = (name, bytes, mime) => { got.push({ name, bytes, mime }); return name; };
  const click = async el => { if (!el) throw new Error('nothing to press'); el.dispatchEvent(new Wd.MouseEvent('click', { bubbles: true })); await settle(); };
  const setDate = async (f, v) => { const el = main().querySelector('input[data-act=crd][data-f=' + f + ']'); el.value = v; el.dispatchEvent(new Wd.Event('change', { bubbles: true })); await settle(); };
  S.applyImport(await S.parseFiles([{ name: 'om.csv', data: csv(OM) }, { name: 'ff.csv', data: csv(FF) }], { now: NOW }));
  S.setSettings({ asOf: '2026-11' });
  await settle(60);
  await click(doc.querySelector('#uiNav [data-v="cr"]'));
  await setDate('start', '2026-12-12'); await setDate('end', '2027-04-30');

  // ---- THE MODEL, by hand
  const V = S.crView(Wd.eval('ui_model()'), { start: '2026-12-12', end: '2027-04-30' });
  const offOf = lab => V.offices.find(o => o.label === lab) || null;
  const av = offOf(AV), pp = offOf(PP);
  C.chk('crView names both offices', !!av && !!pp && V.offices.length === 2, J(V.offices));
  C.eq('… what each leaves out: all of it Air Vehicle’s, none of it Propulsion’s', J([av && av.out, pp && pp.out]), J([AVOUT, ZOUT]));
  C.eq('… and the picker’s list is crView’s, in its order', J(S.crPmosOf(V)), J(V.offices.map(o => ({ key: o.key, label: o.label }))));
  C.chk('All PMOs is the roll-up itself', S.crPmoOf(V, null) === V);
  const Va = S.crPmoOf(V, av.key), Vp = S.crPmoOf(V, pp.key);
  C.eq('Air Vehicle: O&M only, USAF (Wren Overhaul) and ANG (Kite Spares)', J(Va.aps.map(a => [a.apLabel, a.svcs.map(s => [s.label, s.lines.map(l => [l.title, l.pmo, l.amt]), s.amt, s.sum]), a.sum])),
    J([['O&M', [['USAF', [['Wren Overhaul', AV, [0, 0, K(300), 0, 0, 0, 0, 0, 0]]], [0, 0, K(300), 0, 0, 0, 0, 0, 0], K(300)],
      ['ANG', [['Kite Spares', AV, [0, 0, 0, 0, 0, 0, 0, 0, K(200)]]], [0, 0, 0, 0, 0, 0, 0, 0, K(200)], K(200)]], K(500)]]));
  C.eq('… its total 500 by period, two lines, its own out, and it is named', J([Va.total.amt, Va.total.sum, Va.n, Va.out, Va.pmo]), J([AVA, K(500), 2, AVOUT, { key: av.key, label: AV }]));
  C.eq('Propulsion: O&M USAF (Lark Repair) and Full Fund STOVL (Hawk Engines)', J(Vp.aps.map(a => [a.apLabel, a.svcs.map(s => [s.label, s.lines.map(l => [l.title, l.sum])]), a.sum])),
    J([['O&M', [['USAF', [['Lark Repair', K(1500)]]]], K(1500)], ['Full Fund', [['STOVL', [['Hawk Engines', K(400)]]]], K(400)]]));
  C.eq('… its total 1,900 by period, two lines, nothing left out', J([Vp.total.amt, Vp.total.sum, Vp.n, Vp.out]), J([PPA, K(1900), 2, ZOUT]));
  C.eq('the offices add up to the roll-up in every period, every count and every amount left out',
    J([Va.total.amt.map((c, i) => c + Vp.total.amt[i]), Va.n + Vp.n, Object.keys(ZOUT).map(k => Va.out[k] + Vp.out[k])]), J([V.total.amt, V.n, Object.keys(ZOUT).map(k => V.out[k])]));
  C.chk('… and the roll-up is the fixture’s 2,400', V.total.sum === K(2400));
  C.chk('narrowing writes nothing into the roll-up', V.n === 4 && V.aps.length === 2 && V.total.sum === K(2400) && J(V.out) === J(Object.fromEntries(Object.keys(ZOUT).map(k => [k, AVOUT[k]]))));
  const BP = S.crByPmo(V);
  C.eq('By PMO: each office’s need by period, its lines, in the picker’s order', J(BP.map(o => [o.label, o.amt, o.sum, o.n])),
    J(V.offices.map(o => o.label === AV ? [AV, AVA, K(500), 2] : [PP, PPA, K(1900), 2])));
  C.eq('… adding up to the total in every period', J(BP.reduce((t, o) => t.map((c, i) => c + o.amt[i]), new Array(9).fill(0))), J(V.total.amt));

  // ---- THE PAGE
  const sel = () => main().querySelector('#uiCrPmo');
  const pick = async lab => { const s = sel(); s.selectedIndex = [...s.options].findIndex(o => o.textContent === lab); s.dispatchEvent(new Wd.Event('change', { bubbles: true })); await settle(60); };
  const rowsOf = id => [...main().querySelectorAll('#' + id + ' tbody tr')].map(tr => [...tr.children].map(c => c.querySelector('.tg') ? c.querySelector('.tg').textContent : c.textContent));
  const tabs = () => [...main().querySelectorAll('button[data-act=crtab]')].map(b => b.textContent);
  const tile = id => { const t = main().querySelector('[data-tile="' + id + '"] .tv'); return t ? Number(t.getAttribute('data-c')) : null; };
  const chips = () => [...doc.querySelectorAll('#uiChips:not([hidden]) .fchip')].map(c => c.firstChild.textContent);
  C.chk('the PMO picker is in the CR bar, All PMOs first, then each office', !!sel() && !!sel().closest('.crbar') && sel().hasAttribute('data-narrow') && sel().options[0].textContent === 'All PMOs'
    && J([...sel().options].slice(1).map(o => o.textContent)) === J(V.offices.map(o => o.label)));
  C.eq('All PMOs: the By PMO table under the Summary, each office then the total ($M)', J(rowsOf('uiCrP').map(r => [r[0], r[r.length - 1]])),
    J(V.offices.map(o => o.label === AV ? [AV + '2 requirement lines', '0.50'] : [PP + '2 requirement lines', '1.90']).concat([['Total CR cash need, every PMO', '2.40']])));
  C.eq('… Air Vehicle’s row by period', J((rowsOf('uiCrP').find(r => r[0].startsWith(AV)) || []).slice(1)), J(['-', '-', '0.30', '-', '-', '-', '-', '-', '0.20', '0.50']));
  C.chk('… and no PMO line', !main().querySelector('#uiCrPmoLine'));
  const saved0 = String(S.savedHtml());
  await pick(AV);
  C.chk('picking a PMO changes nothing in the saved file', String(S.savedHtml()) === saved0);
  C.chk('Air Vehicle picked: the line under the title names it, and says the Excel is the whole portfolio', /^PMO: Air Vehicle \(AV\) only\..*The Excel download is always the whole portfolio, with a By PMO sheet\.$/.test((main().querySelector('#uiCrPmoLine') || {}).textContent || ''));
  C.eq('… the tiles: its 0.50, and O&M’s 0.50', J([tile('sum'), tile('ap-om'), tile('ap-ff')]), J([K(500), K(500), null]));
  C.eq('… the tabs: Summary and O&M only', J(tabs()), J(['Summary', 'O&M']));
  C.eq('… the Summary, row by row ($M)', J(rowsOf('uiCrS')), J([['O&M FY27'], ['USAF', '-', '-', '0.30', '-', '-', '-', '-', '-', '-', '0.30'], ['ANG', '-', '-', '-', '-', '-', '-', '-', '-', '0.20', '0.20'],
    ['Subtotal, O&M', '-', '-', '0.30', '-', '-', '-', '-', '-', '0.20', '0.50'], ['Total CR cash need, every appropriation', '-', '-', '0.30', '-', '-', '-', '-', '-', '0.20', '0.50']]));
  C.eq('… the By PMO table: its row alone, no total', J(rowsOf('uiCrP').map(r => r[0])), J([AV + '2 requirement lines']));
  const note = () => (main().querySelector('#uiCrNote') || {}).textContent || '';
  C.chk('… the note names everything of its own not counted', /\$0\.05M dated before/.test(note()) && /\$0\.08M with no award date/.test(note()) && /\$0\.07M dated after/.test(note())
    && /\$0\.09M of earlier fiscal years/.test(note()) && /\$0\.60M of Mandatory/.test(note()) && /\$0\.40M of FY27 Discretionary .*already obligated/.test(note()), note());
  C.eq('… it has its chip', chips(), ['PMO: ' + AV]);
  await click(main().querySelector('button[data-act=crtab][data-v=om]'));
  C.eq('… the O&M tab: its lines only', J(rowsOf('uiCrT').map(r => r.length > 1 ? [r[0], r[r.length - 1]] : r)),
    J([['USAF'], ['Wren Overhaul', '0.30'], ['Subtotal, USAF', '0.30'], ['ANG'], ['Kite Spares', '0.20'], ['Subtotal, ANG', '0.20'], ['Total, O&M FY27', '0.50']]));
  await pick(PP);
  C.eq('Propulsion picked: the tabs come back as it has them, O&M showing', J([tabs(), main().querySelector('button[data-act=crtab][aria-pressed=true]').textContent]), J([['Summary', 'O&M', 'Full Fund'], 'O&M']));
  C.eq('… the O&M tab: Lark Repair alone', J(rowsOf('uiCrT').map(r => r.length > 1 ? [r[0], r[r.length - 1]] : r)), J([['USAF'], ['Lark Repair', '1.50'], ['Subtotal, USAF', '1.50'], ['Total, O&M FY27', '1.50']]));
  await click(main().querySelector('button[data-act=crtab][data-v=""]'));
  C.eq('… the tiles: 1.90, O&M 1.50, Full Fund 0.40', J([tile('sum'), tile('ap-om'), tile('ap-ff')]), J([K(1900), K(1500), K(400)]));
  C.chk('… nothing of its own is left out, and the note says so', /Nothing else of FY27 Discretionary is left out\./.test(note()) && !/Not counted/.test(note()), note());

  // ---- THE DOWNLOAD stays the whole portfolio, with a By PMO sheet
  got.length = 0;
  await click(main().querySelector('button[data-act=crdl]'));
  for (let i = 0; i < 300 && !got.length; i++) await settle(10);
  const d = got[0];
  C.chk('with Propulsion picked, the file’s name is the whole portfolio’s', !!d && /^APEX FY27 - CR cash needs 2026-12-12 to 2027-04-30 - data through Nov-2026 - \d{4}-\d{2}-\d{2}\.xlsx$/.test(d.name), d && d.name);
  C.chk('… and the message names the By PMO sheet', /a Summary, a By PMO sheet and 2 appropriation tabs/.test(doc.body.textContent));
  const wb = await S.readXlsx(d.bytes.buffer.slice(d.bytes.byteOffset, d.bytes.byteOffset + d.bytes.byteLength));
  const cells = s => s.rows.map(r => (r || []).map(v => (v === undefined || v === null ? '' : v)));
  const wbSh = nm => wb.sheets.find(s => s.name === nm);
  C.eq('the sheets: Summary, By PMO, then each appropriation', J(wb.sheets.map(s => s.name)), J(['Summary', 'By PMO', 'O&M', 'Full Fund']));
  C.eq('… the Summary is every office’s: its total 2.40', J((cells(wbSh('Summary')).find(r => r[0] === 'Total CR cash need, every appropriation') || []).slice(-1)), J([2.4]));
  C.chk('… the O&M sheet keeps Air Vehicle’s lines', cells(wbSh('O&M')).some(r => r[0] === 'Wren Overhaul (K2)' && r[1] === AV));
  const bp = cells(wbSh('By PMO'));
  C.eq('the By PMO sheet’s title', bp[1][0], 'FY27 CR Cash Needs by PMO');
  C.eq('… its heading row', J(bp.find(r => r[0] === 'PMO')), J(['PMO', 'Dec 2026\n12–31', 'Jan 2027\n1–15', 'Jan 2027\n16–31', 'Feb 2027\n1–15', 'Feb 2027\n16–28', 'Mar 2027\n1–15', 'Mar 2027\n16–31', 'Apr 2027\n1–15', 'Apr 2027\n16–30', 'Total']));
  C.eq('… each office by period, the total and the cumulative ($M)', J(bp.filter(r => [AV, PP, 'Total CR cash need, every PMO', 'Cumulative cash need'].includes(r[0]))),
    J(V.offices.map(o => o.label === AV ? [AV, 0, 0, 0.3, 0, 0, 0, 0, 0, 0.2, 0.5] : [PP, 1, 0.5, 0, 0, 0, 0.25, 0.15, 0, 0, 1.9]).concat([
      ['Total CR cash need, every PMO', 1, 0.5, 0.3, 0, 0, 0.25, 0.15, 0, 0.2, 2.4], ['Cumulative cash need', 1, 1.5, 1.8, 1.8, 1.8, 2.05, 2.2, 2.2, 2.4, 2.4]])));
  C.chk('… it carries the CUI marking at its top and foot and says what is not counted', bp[0][0] === S.CUI && bp[bp.length - 1][0] === S.CUI && bp.some(r => r[0] === 'Not counted'));
  // the live math: an office's period reads the appropriation sheets' lines that name it
  const spec = S.crSpec(V, {}), specSh = nm => spec.sheets.find(s => s.name === nm);
  const fOf = c => c && c.v && typeof c.v === 'object' && typeof c.v.f === 'string' ? c.v.f : '';
  const rowOf = (sh, lab) => sh.rows.findIndex(r => r.cells[0] && r.cells[0].v === lab) + 1;
  const sB = specSh('By PMO'), sO = specSh('O&M'), sF = specSh('Full Fund');
  const ppR = rowOf(sB, PP), avR = rowOf(sB, AV), tR = rowOf(sB, 'Total CR cash need, every PMO');
  const oA = rowOf(sO, 'Lark Repair (K1)'), oB = rowOf(sO, 'Kite Spares (K3)'), fA = rowOf(sF, 'Hawk Engines (K7)');
  C.eq('Propulsion’s December reads the O&M and Full Fund sheets; Air Vehicle’s the O&M sheet alone; each total adds its periods',
    J([fOf(sB.rows[ppR - 1].cells[1]), fOf(sB.rows[avR - 1].cells[1]), fOf(sB.rows[ppR - 1].cells[10])]),
    J(["SUMPRODUCT(EXACT('O&M'!$B$" + oA + ':$B$' + oB + ',$A' + ppR + ")*'O&M'!D$" + oA + ':D$' + oB + ")+SUMPRODUCT(EXACT('Full Fund'!$B$" + fA + ':$B$' + fA + ',$A' + ppR + ")*'Full Fund'!D$" + fA + ':D$' + fA + ')',
      "SUMPRODUCT(EXACT('O&M'!$B$" + oA + ':$B$' + oB + ',$A' + avR + ")*'O&M'!D$" + oA + ':D$' + oB + ')', 'SUM(B' + ppR + ':J' + ppR + ')']));
  C.eq('… the total adds the offices', fOf(sB.rows[tR - 1].cells[1]), 'SUM(' + [avR, ppR].sort((a, b) => a - b).map(r => 'B' + r).join(',') + ')');
  C.chk('… every formula carries its figure now', sB.rows.every(r => r.cells.every(c => !fOf(c) || typeof c.v.v === 'number')));
  // a figure changed by hand on the O&M sheet is carried to Propulsion's row and the total, never to Air Vehicle's. Written with
  // the old figures beside the formulas, so only a workbook that is worked out again on opening can pass.
  sO.rows[oA - 1].cells[3] = Object.assign({}, sO.rows[oA - 1].cells[3], { v: 6 });
  const loDir = mkdtempSync(join(tmpdir(), 'crp-lo-')), xf = join(loDir, 'crp.xlsx');
  writeFileSync(xf, await S.writeXlsx(spec));
  mkdirSync(join(loDir, 'profile', 'user'), { recursive: true });
  writeFileSync(join(loDir, 'profile', 'user', 'registrymodifications.xcu'), '<?xml version="1.0" encoding="UTF-8"?><oor:items xmlns:oor="http://openoffice.org/2001/registry" xmlns:xs="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">'
    + '<item oor:path="/org.openoffice.Office.Calc/Formula/Load"><prop oor:name="OOXMLRecalcMode" oor:op="fuse"><value>0</value></prop></item></oor:items>');
  const lo = spawnSync('soffice', ['-env:UserInstallation=file://' + join(loDir, 'profile'), '--headless', '--norestore', '--convert-to',
    'csv:Text - txt - csv (StarCalc):44,34,76,1,,0,false,true,true,false,false,-1', xf, '--outdir', loDir], { encoding: 'utf8', timeout: 240000 });
  const parseCsv = t => { const rows = [[]]; let cur = '', qq = false; for (let i = 0; i < t.length; i++) { const ch = t[i];
    if (qq) { if (ch === '"' && t[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') qq = false; else cur += ch; }
    else if (ch === '"') qq = true; else if (ch === ',') { rows[rows.length - 1].push(cur); cur = ''; } else if (ch === '\n') { rows[rows.length - 1].push(cur); cur = ''; rows.push([]); } else cur += ch; }
    rows[rows.length - 1].push(cur); return rows; };
  const loB = (() => { const f = readdirSync(loDir).find(x => x.endsWith('-By PMO.csv')); return f ? parseCsv(readFileSync(join(loDir, f), 'utf8')) : []; })();
  // a zero is written '-' (the sheet's money format)
  const at = (r, c) => { const t = String((loB[r - 1] || [])[c]).trim(); return t === '-' ? 0 : Number(t.replace(/[$M,]/g, '')); };
  C.chk('LibreOffice opened the workbook', lo.status === 0 && loB.length > 0, lo.stderr);
  C.eq('Lark Repair’s December changed to 6: Propulsion’s December and total, the total’s, and Air Vehicle’s untouched',
    J([at(ppR, 1), at(ppR, 10), at(tR, 1), at(tR, 10), at(avR, 1), at(avR, 10)]), J([6, 6.9, 6, 7.4, 0, 0.5]));
  rmSync(loDir, { recursive: true, force: true });

  // ---- AN OFFICE WITH NOTHING IN THE CR: March alone. Propulsion has Hawk Engines; Air Vehicle has nothing dated in March,
  // and left out: Wren Phase I (16 Jan) 300 and Gull Early 50 before the CR (350), Kite (30 Apr) 200 and Gull Late 70
  // after it (270), Gull Undated 80. (Wren Phase 0, Moth and Owl are dated outside March and are not Discretionary still to award: not counted.)
  await setDate('start', '2027-03-01'); await setDate('end', '2027-03-31');
  C.eq('a CR in March: Propulsion still picked', sel().options[sel().selectedIndex].textContent, PP);
  await pick(AV);
  C.chk('Air Vehicle picked: the page says it has nothing in this CR', /^Air Vehicle \(AV\) has no FY27 Discretionary money still to obligate with an award date in this CR\.$/.test((main().querySelector('#uiCrNone') || {}).textContent || ''));
  C.chk('… and names what of its own is left out', /\$0\.35M dated before the CR starts/.test(note()) && /\$0\.08M with no award date/.test(note()) && /\$0\.27M dated after the CR ends/.test(note()), note());
  C.chk('… the download is still offered: the portfolio has Hawk Engines', !!main().querySelector('button[data-act=crdl]'));
  // Clear all puts it back
  await click(doc.querySelector('[data-act=fclear]')); await settle(60);
  C.chk('Clear all: All PMOs again, the roll-up', sel().selectedIndex === 0 && !main().querySelector('#uiCrPmoLine') && tile('sum') === K(400) && !chips().length, J(chips()));
  C.eq('no script error', J(errs(A)), '[]');

  // ---- THE VIEW-ONLY COPY offers the picker too
  const vo = loadTool({ html: S.viewOnlyHtml('2026-12-08T20:00:00.000Z') });
  for (let i = 0; i < 200 && !vo.window.document.getElementById('uiMain'); i++) await settle(5);
  const vd = vo.window.document;
  vo.window.eval("ui.cr.start = '2026-12-12'; ui.cr.end = '2027-04-30';");
  vd.querySelector('#uiNav [data-v="cr"]').dispatchEvent(new vo.window.MouseEvent('click', { bubbles: true })); await settle(60);
  const vs = vd.querySelector('#uiCrPmo');
  C.chk('a view-only copy: the picker is there, with both offices', !!vs && vs.options.length === 3);
  if (vs) { vs.selectedIndex = [...vs.options].findIndex(o => o.textContent === PP); vs.dispatchEvent(new vo.window.Event('change', { bubbles: true })); await settle(60); }
  const vt = vd.querySelector('#uiMain [data-tile="sum"] .tv');
  C.eq('… Propulsion picked: its 1.90', vt ? Number(vt.getAttribute('data-c')) : null, K(1900));
  C.eq('no script error in the view-only copy', J(errs(vo)), '[]');
  vo.close();
  A.close();
} catch (e) {
  C.chk('the test ran to the end', false, (e && e.stack) || String(e));
}
C.done();
