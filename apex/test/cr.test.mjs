// Continuing Resolution (CR) cash needs (CONTRACT §75). Brad, 4 Dec 2026: a time frame typed in; the award data in it by month
// and by service; a tab per appropriation, each broken out by service, the requirements listed; the month the CR starts in one
// column, every later month in halves (1-15, 16-end). His answers: unobligated funding, Discretionary only, by award date; only
// the fiscal year the CR funds. Invented data; every expectation is written out by hand below.
//
//   node apex/test/cr.test.mjs
process.env.TZ = 'America/New_York';
import { loadTool, pageHtml, checks } from './harness.mjs';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const C = checks('cr');
const J = x => JSON.stringify(x);
const settle = (ms = 40) => new Promise(res => setTimeout(res, ms));
const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description', 'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC',
  'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code', 'IPT', 'Spares WBS', 'Quantity', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => q(o[h])).join(','))).join('\n');
const AV = 'Air Vehicle (AV)', PP = 'Propulsion (PP)';
const B = { disc: 'USAF O&M- Tessa Base Discretionary', ang: 'USAF ANG O&M Tessa Discretionary', mand: 'USAF O&M- Tessa Base Mandatory', ff: 'STOVL Full Fund Tessa Discretionary' };
const row = (FY, ccar, Title, Budget, pe, Date, k, Alloc, PMO) => ({ FY, 'CCaR No': ccar, Title, Budget, 'Plan Event': pe, Date, Amount: String(k * 1000), Alloc, PMO });
const F = 'Forecast', X = 'Actual Execution', NA = 'Not Allocated';
// THE PULL ($K). The CR: 12 Dec 2026 to 30 Apr 2027, so FY2027.
//   O&M FY2027
//     K1 Lark Repair     USAF disc  Lot 1         20 Dec 2026  1,000  Forecast        -> Dec 2026
//     K1 Lark Repair     USAF disc  Lot 2         10 Jan 2027    500  Forecast        -> 1-15 Jan
//     K2 Wren Overhaul   USAF disc  Phase I       16 Jan 2027    300  Forecast        -> 16-31 Jan
//     K3 Kite Spares     ANG disc   Kit           30 Apr 2027    200  Forecast        -> 16-30 Apr
//     K2 Wren Overhaul   USAF disc  Phase 0       15 Dec 2026    400  Actual Execution -> obligated, not counted
//     K4 Moth Tooling    USAF mand  Tools          1 Feb 2027    600  Forecast        -> Mandatory, not counted
//     K5 Gull Support    USAF disc  Early         11 Dec 2026     50  Forecast        -> before the CR, not counted
//     K5 Gull Support    USAF disc  Late           1 May 2027     70  Forecast        -> after the CR, not counted
//     K5 Gull Support    USAF disc  Undated       (none)          80  Forecast        -> no date, not counted
//   O&M FY2026
//     K6 Owl Legacy      USAF disc  Carry          5 Jan 2027     90  Forecast        -> an earlier FY, not counted
//   Full Fund FY2027
//     K7 Hawk Engines    STOVL disc Buy           15 Mar 2027    250  Not Allocated   -> 1-15 Mar
//     K7 Hawk Engines    STOVL disc Buy 2         16 Mar 2027    150  Forecast        -> 16-31 Mar
// Columns: Dec 2026 | 1-15 Jan | 16-31 Jan | 1-15 Feb | 16-28 Feb | 1-15 Mar | 16-31 Mar | 1-15 Apr | 16-30 Apr
// O&M:   USAF  Lark 1,000 . 500 ; Wren . . 300            USAF subtotal 1,000 500 300 0 0 0 0 0 0 = 1,800
//        ANG   Kite 0 ... 200                            ANG subtotal  200 (last column)
//        O&M total 2,000
// FF:    STOVL Hawk 250 (1-15 Mar), 150 (16-31 Mar) = 400
// Every appropriation: 2,400.
const OM = [row(2027, 'K1', 'Lark Repair', B.disc, 'Lot 1', '2026-12-20', 1000, F, PP), row(2027, 'K1', 'Lark Repair', B.disc, 'Lot 2', '2027-01-10', 500, F, PP),
  row(2027, 'K2', 'Wren Overhaul', B.disc, 'Phase I', '2027-01-16', 300, F, AV), row(2027, 'K3', 'Kite Spares', B.ang, 'Kit', '2027-04-30', 200, F, AV),
  row(2027, 'K2', 'Wren Overhaul', B.disc, 'Phase 0', '2026-12-15', 400, X, AV), row(2027, 'K4', 'Moth Tooling', B.mand, 'Tools', '2027-02-01', 600, F, AV),
  row(2027, 'K5', 'Gull Support', B.disc, 'Early', '2026-12-11', 50, F, AV), row(2027, 'K5', 'Gull Support', B.disc, 'Late', '2027-05-01', 70, F, AV),
  row(2027, 'K5', 'Gull Support', B.disc, 'Undated', '', 80, F, AV), row(2026, 'K6', 'Owl Legacy', B.disc, 'Carry', '2027-01-05', 90, F, AV)];
const FF = [row(2027, 'K7', 'Hawk Engines', B.ff, 'Buy', '2027-03-15', 250, NA, PP), row(2027, 'K7', 'Hawk Engines', B.ff, 'Buy 2', '2027-03-16', 150, F, PP)];
const K = k => k * 100000;
const NOW = '2026-12-04T12:00:00.000Z';

try {
  // the columns, by themselves
  const t0 = loadTool({ html: pageHtml({}) }), S0 = t0.SP;
  const cc = S0.crCols('2026-12-12', '2027-04-30');
  C.eq('Brad’s example, 12 Dec to the end of April: December whole, then each month in halves', J(cc.cols.map(c => [c.label, c.from, c.to])),
    J([['Dec 2026', '2026-12-12', '2026-12-31'], ['1–15 Jan', '2027-01-01', '2027-01-15'], ['16–31 Jan', '2027-01-16', '2027-01-31'], ['1–15 Feb', '2027-02-01', '2027-02-15'],
      ['16–28 Feb', '2027-02-16', '2027-02-28'], ['1–15 Mar', '2027-03-01', '2027-03-15'], ['16–31 Mar', '2027-03-16', '2027-03-31'], ['1–15 Apr', '2027-04-01', '2027-04-15'], ['16–30 Apr', '2027-04-16', '2027-04-30']]));
  C.eq('the FY is the one the CR starts in', cc.fy, 2027);
  C.eq('a CR inside one month is one column', J(S0.crCols('2026-12-11', '2026-12-31').cols.map(c => [c.label, c.from, c.to])), J([['Dec 2026', '2026-12-11', '2026-12-31']]));
  C.eq('a CR ending on the 10th ends its last month at the 10th', J(S0.crCols('2026-12-12', '2027-01-10').cols.map(c => [c.label, c.to])), J([['Dec 2026', '2026-12-31'], ['1–10 Jan', '2027-01-10']]));
  C.eq('a leap February ends on the 29th', S0.crCols('2027-12-01', '2028-02-29').cols.pop().label, '16–29 Feb');
  C.chk('an end before the start, a CR past 30 Sep, and a date that is not one are each refused, saying why',
    /ends before it starts/.test(S0.crCols('2027-01-01', '2026-12-31').why) && /30 Sep 2027/.test(S0.crCols('2027-01-01', '2027-10-15').why) && !S0.crCols('2027-02-30', '2027-03-01').ok);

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
  const nav = doc.querySelector('#uiNav [data-v="cr"]');
  C.chk('the menu has CR Cash Needs, right under Unfunded', !!nav && nav.textContent === 'CR Cash Needs' && nav.previousElementSibling && nav.previousElementSibling.getAttribute('data-v') === 'ufr');
  await click(nav);
  C.chk('the page opens with a start and an end date', !!main().querySelector('input[type=date][data-f=start]') && !!main().querySelector('input[type=date][data-f=end]'));
  await setDate('start', '2026-12-12'); await setDate('end', '2027-04-30');

  // the model, by hand
  const V = S.crView(Wd.eval('ui_model()'), { start: '2026-12-12', end: '2027-04-30' });
  C.eq('two appropriations, O&M then Full Fund', J(V.aps.map(a => a.apLabel)), J(['O&M', 'Full Fund']));
  C.eq('O&M: USAF then ANG, each with its requirements and figures', J(V.aps[0].svcs.map(s => [s.label, s.lines.map(l => [l.title, l.ccar, l.amt]), s.amt])),
    J([['USAF', [['Lark Repair', 'K1', [K(1000), K(500), 0, 0, 0, 0, 0, 0, 0]], ['Wren Overhaul', 'K2', [0, 0, K(300), 0, 0, 0, 0, 0, 0]]], [K(1000), K(500), K(300), 0, 0, 0, 0, 0, 0]],
       ['ANG', [['Kite Spares', 'K3', [0, 0, 0, 0, 0, 0, 0, 0, K(200)]]], [0, 0, 0, 0, 0, 0, 0, 0, K(200)]]]));
  C.eq('Full Fund: STOVL, Hawk Engines 250 then 150, marked Not Allocated for one of its rows', J(V.aps[1].svcs.map(s => [s.label, s.lines.map(l => [l.title, l.amt, l.tags])])),
    J([['STOVL', [['Hawk Engines', [0, 0, 0, 0, 0, K(250), K(150), 0, 0], ['Not Allocated']]]]]));
  C.eq('the totals: O&M 2,000, Full Fund 400, every appropriation 2,400', J([V.aps[0].sum, V.aps[1].sum, V.total.sum]), J([K(2000), K(400), K(2400)]));
  C.eq('what is not counted, each by its reason', J(V.out), J({ before: K(50), nodate: K(80), after: K(70), prior: K(90), mand: K(600), obligated: K(400) }));
  C.eq('a requirement’s plan events, with their award dates', J(V.aps[0].svcs[0].lines[0].events), J([{ pe: 'Lot 1', date: '2026-12-20' }, { pe: 'Lot 2', date: '2027-01-10' }]));

  // the page
  const tabs = () => [...main().querySelectorAll('button[data-act=crtab]')].map(b => b.textContent + (b.getAttribute('aria-pressed') === 'true' ? ' *' : ''));
  C.eq('a Summary tab, then one per appropriation', J(tabs()), J(['Summary *', 'O&M', 'Full Fund']));
  const heads = id => [...main().querySelectorAll('#' + id + ' thead th')].map(th => th.textContent);
  C.eq('the Summary’s columns', J(heads('uiCrS')), J(['Appropriation and service', 'Dec 2026', '1–15 Jan', '16–31 Jan', '1–15 Feb', '16–28 Feb', '1–15 Mar', '16–31 Mar', '1–15 Apr', '16–30 Apr', 'Total ($M)']));
  const rowsOf = id => [...main().querySelectorAll('#' + id + ' tbody tr')].map(tr => [...tr.children].map(c => c.querySelector('.tg') ? c.querySelector('.tg').textContent : c.textContent));
  C.eq('the Summary, row by row ($M)', J(rowsOf('uiCrS')), J([['O&M FY27'], ['USAF', '1.00', '0.50', '0.30', '-', '-', '-', '-', '-', '-', '1.80'], ['ANG', '-', '-', '-', '-', '-', '-', '-', '-', '0.20', '0.20'],
    ['Subtotal, O&M', '1.00', '0.50', '0.30', '-', '-', '-', '-', '-', '0.20', '2.00'], ['Full Fund FY27'], ['STOVL', '-', '-', '-', '-', '-', '0.25', '0.15', '-', '-', '0.40'],
    ['Subtotal, Full Fund', '-', '-', '-', '-', '-', '0.25', '0.15', '-', '-', '0.40'], ['Total CR cash need, every appropriation', '1.00', '0.50', '0.30', '-', '-', '0.25', '0.15', '-', '0.20', '2.40']]));
  C.chk('the note names everything not counted', /\$0\.05M dated before the CR starts/.test(main().textContent) && /\$0\.08M with no award date/.test(main().textContent) && /\$0\.07M dated after the CR ends/.test(main().textContent)
    && /\$0\.09M of earlier fiscal years/.test(main().textContent) && /\$0\.60M of Mandatory/.test(main().textContent) && /\$0\.40M of FY27 Discretionary .*already obligated/.test(main().textContent));
  await click(main().querySelector('button[data-act=crtab][data-v=om]'));
  C.eq('the O&M tab: each service, its requirements, its subtotal, the total', J(rowsOf('uiCrT').map(r => r.length > 1 ? r.slice(0, 3).concat(r.slice(-1)) : r)),
    J([['USAF'], ['Lark Repair', PP, 'Lot 1 (20 Dec 2026); Lot 2 (10 Jan 2027)', '1.50'], ['Wren Overhaul', AV, 'Phase I (16 Jan 2027)', '0.30'], ['Subtotal, USAF', '1.00', '0.50', '1.80'],
      ['ANG'], ['Kite Spares', AV, 'Kit (30 Apr 2027)', '0.20'], ['Subtotal, ANG', '-', '-', '0.20'], ['Total, O&M FY27', '1.00', '0.50', '2.00']]));
  C.chk('a requirement’s name opens it in Requirements', !!main().querySelector('#uiCrT .tg[data-act=reqfind]'));

  // the download
  await click(main().querySelector('button[data-act=crdl]'));
  for (let i = 0; i < 300 && !got.length; i++) await settle(10);
  const d = got[0];
  C.chk('the file is named for the FY, the CR and the data', !!d && /^APEX FY27 - CR cash needs 2026-12-12 to 2027-04-30 - data through Nov-2026 - \d{4}-\d{2}-\d{2}\.xlsx$/.test(d.name), d && d.name);
  const wb = await S.readXlsx(d.bytes.buffer.slice(d.bytes.byteOffset, d.bytes.byteOffset + d.bytes.byteLength));
  C.eq('a Summary sheet, the By PMO sheet (§106) and one per appropriation', J(wb.sheets.map(s => s.name)), J(['Summary', 'By PMO', 'O&M', 'Full Fund']));
  const wbSh = nm => wb.sheets.find(s => s.name === nm);
  const cells = s => s.rows.map(r => (r || []).map(v => (v === undefined || v === null ? '' : v)));
  const sum = cells(wbSh('Summary')), tot = sum.find(r => r[0] === 'Total CR cash need, every appropriation');
  C.eq('the Summary’s total row, in $M', J(tot), J(['Total CR cash need, every appropriation', 1, 0.5, 0.3, 0, 0, 0.25, 0.15, 0, 0.2, 2.4]));
  C.eq('the Summary’s title', sum[1][0], 'FY27 Continuing Resolution (CR) Cash Needs');
  C.eq('the headline: the total and each appropriation, in $M', J(sum.filter(r => ['Total CR cash need', 'O&M', 'Full Fund'].includes(r[0])).map(r => r.slice(0, 2).concat([r[3]]))),
    J([['Total CR cash need', 2.4, '4 requirement lines in 2 appropriations'], ['O&M', 2, '3 lines: USAF, ANG'], ['Full Fund', 0.4, '1 line: STOVL']]));
  C.eq('the cumulative row adds the total up, period by period', J(sum.find(r => r[0] === 'Cumulative cash need')), J(['Cumulative cash need', 1, 1.5, 1.8, 1.8, 1.8, 2.05, 2.2, 2.2, 2.4, 2.4]));
  C.eq('the cash need by period: each appropriation, its services beneath', J(sum.filter(r => /FY27$|^(USAF|ANG|STOVL)$/.test(r[0])).map(r => [r[0], r[r.length - 1]])),
    J([['O&M FY27', 2], ['USAF', 1.8], ['ANG', 0.2], ['Full Fund FY27', 0.4], ['STOVL', 0.4]]));
  C.eq('the largest requirements, to speak to', J(sum.filter(r => /^\d+\. /.test(r[0])).map(r => [r[0], r[1], r[r.length - 1]])),
    J([['1. Lark Repair (K1)', 'O&M · USAF · Propulsion (PP)', 1.5], ['2. Hawk Engines (K7)', 'Full Fund · STOVL · Propulsion (PP)', 0.4], ['3. Wren Overhaul (K2)', 'O&M · USAF · Air Vehicle (AV)', 0.3], ['4. Kite Spares (K3)', 'O&M · ANG · Air Vehicle (AV)', 0.2]]));
  const om = cells(wbSh('O&M'));
  C.chk('the O&M sheet’s heading row names each period in two lines, its month, then its days', om.some(r => r[0] === 'Requirement (CCaR)' && r[3] === 'Dec 2026\n12–31' && r[4] === 'Jan 2027\n1–15' && r[5] === 'Jan 2027\n16–31' && r[12] === 'Total'));
  C.eq('the O&M sheet: a bar per service, its subtotal, the total and the cumulative', J(om.filter(r => /^(USAF|ANG)  —|^Subtotal|^Total, |^Cumulative/.test(String(r[0]))).map(r => /  —  /.test(r[0]) ? [r[0]] : [r[0], r[r.length - 1]])),
    J([['USAF  —  2 requirements'], ['Subtotal, USAF', 1.8], ['ANG  —  1 requirement'], ['Subtotal, ANG', 0.2], ['Total, O&M FY27', 2], ['Cumulative cash need', 2]]));
  const lark = om.find(r => r[0] === 'Lark Repair (K1)');
  C.eq('Lark Repair’s line on the O&M sheet', J(lark), J(['Lark Repair (K1)', PP, 'Lot 1 (20 Dec 2026); Lot 2 (10 Jan 2027)', 1, 0.5, 0, 0, 0, 0, 0, 0, 0, 1.5]));
  C.chk('every sheet carries the CUI marking at its top and foot, and says what is not counted', wb.sheets.every(s => { const r = cells(s); return r[0][0] === S.CUI && r[r.length - 1][0] === S.CUI && r.some(x => x[0] === 'Not counted') && r.some(x => /dated before the CR starts/.test(String(x[0]))); }));
  const ffs = cells(wbSh('Full Fund'));
  C.chk('a Not Allocated line is not marked so on its sheet (Brad, 4 Dec 2026: "we don\u2019t need to list Not Allocated")', ffs.some(r => r[0] === 'Hawk Engines (K7)') && !ffs.some(r => /Not Allocated\]/.test(String(r[0]))));

  const spec = S.crSpec(V, {});
  C.chk('each sheet prints landscape, one page wide, with no gridlines and a coloured tab', spec.sheets.every(sh => sh.page.orientation === 'landscape' && sh.page.fitWidth === 1 && sh.grid === false && !!sh.tabColor));
  // LIVE MATH (Brad, 4 Dec 2026: "I need the Excel to run active math so that I can pull and make adjustments should I need to.
  // Appropriation math should feed to the summary tab"): a requirement's periods are figures, everything added up is a formula
  const fOf = c => c && c.v && typeof c.v === 'object' && typeof c.v.f === 'string' ? c.v.f : '';
  const rowOf = (sh, lab) => sh.rows.findIndex(r => r.cells[0] && r.cells[0].v === lab) + 1;
  const specSh = nm => spec.sheets.find(s => s.name === nm), [sS, sOm, sFf] = ['Summary', 'O&M', 'Full Fund'].map(specSh);
  const larkR = rowOf(sOm, 'Lark Repair (K1)'), wrenR = rowOf(sOm, 'Wren Overhaul (K2)'), subU = rowOf(sOm, 'Subtotal, USAF'), subA = rowOf(sOm, 'Subtotal, ANG'), totO = rowOf(sOm, 'Total, O&M FY27');
  C.eq('a requirement’s periods are figures and its total adds them up', [fOf(sOm.rows[larkR - 1].cells[3]), fOf(sOm.rows[larkR - 1].cells[12])], ['', 'SUM(D' + larkR + ':L' + larkR + ')']);
  C.eq('each service’s subtotal adds up its requirements, period by period and in total', [fOf(sOm.rows[subU - 1].cells[3]), fOf(sOm.rows[subU - 1].cells[12])], ['SUM(D' + larkR + ':D' + wrenR + ')', 'SUM(M' + larkR + ':M' + wrenR + ')']);
  C.eq('the appropriation’s total adds up its subtotals', fOf(sOm.rows[totO - 1].cells[4]), 'SUM(E' + subU + ',E' + subA + ')');
  C.eq('the cumulative adds each period’s total to the last', [fOf(sOm.rows[totO].cells[3]), fOf(sOm.rows[totO].cells[4]), fOf(sOm.rows[totO].cells[12])], ['D' + totO, 'D' + (totO + 1) + '+E' + totO, 'M' + totO]);
  C.eq('the appropriation’s headline figure is its total', fOf(sOm.rows.find(r => r.cells[0] && r.cells[0].v === 'O&M total').cells[1]), 'M' + totO);
  const sU = rowOf(sS, 'USAF'), sOmR = rowOf(sS, 'O&M FY27'), sFfR = rowOf(sS, 'Full Fund FY27'), sT = rowOf(sS, 'Total CR cash need, every appropriation');
  C.eq('on the Summary each service reads its appropriation sheet’s subtotal', [fOf(sS.rows[sU - 1].cells[1]), fOf(sS.rows[sU - 1].cells[10]), fOf(sS.rows[rowOf(sS, 'STOVL') - 1].cells[6])],
    ["'O&M'!D" + subU, "'O&M'!M" + subU, "'Full Fund'!I" + rowOf(sFf, 'Subtotal, STOVL')]);
  C.eq('on the Summary each appropriation adds up its services, and the total adds up the appropriations', [fOf(sS.rows[sOmR - 1].cells[1]), fOf(sS.rows[sT - 1].cells[10])],
    ['SUM(B' + (sOmR + 1) + ':B' + (sOmR + 2) + ')', 'SUM(K' + sOmR + ',K' + sFfR + ')']);
  C.eq('the Summary’s headline figures read its table', [fOf(sS.rows[rowOf(sS, 'Total CR cash need') - 1].cells[1]), fOf(sS.rows[rowOf(sS, 'O&M') - 1].cells[1])], ['K' + sT, 'K' + sOmR]);
  C.eq('the largest requirements read their totals on their sheets', fOf(sS.rows[rowOf(sS, '1. Lark Repair (K1)') - 1].cells[10]), "'O&M'!M" + larkR);
  C.chk('every formula carries its figure now', spec.sheets.every(sh => sh.rows.every(r => r.cells.every(c => !fOf(c) || typeof c.v.v === 'number'))));
  // the bug Brad saw: the first service's bar stayed on screen over every other service's requirements
  C.eq('each appropriation sheet keeps its heading row on screen, and no bar under it', [sOm.freeze, sFf.freeze], ['B' + (rowOf(sOm, 'Requirement (CCaR)') + 1), 'B' + (rowOf(sFf, 'Requirement (CCaR)') + 1)]);
  // the math runs: a figure changed by hand is carried through the subtotal, the total, the cumulative and the Summary. Written
  // with the old figures beside the formulas, so only a workbook that is worked out again on opening can pass.
  sOm.rows[larkR - 1].cells[3] = Object.assign({}, sOm.rows[larkR - 1].cells[3], { v: 6 });
  const loDir = mkdtempSync(join(tmpdir(), 'cr-lo-')), xf = join(loDir, 'cr.xlsx');
  writeFileSync(xf, await S.writeXlsx(spec));
  // LibreOffice keeps an Excel file's stored figures unless told to work them out again (Excel works them out, as the file asks)
  mkdirSync(join(loDir, 'profile', 'user'), { recursive: true });
  writeFileSync(join(loDir, 'profile', 'user', 'registrymodifications.xcu'), '<?xml version="1.0" encoding="UTF-8"?><oor:items xmlns:oor="http://openoffice.org/2001/registry" xmlns:xs="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">'
    + '<item oor:path="/org.openoffice.Office.Calc/Formula/Load"><prop oor:name="OOXMLRecalcMode" oor:op="fuse"><value>0</value></prop></item></oor:items>');
  const lo = spawnSync('soffice', ['-env:UserInstallation=file://' + join(loDir, 'profile'), '--headless', '--norestore', '--convert-to',
    'csv:Text - txt - csv (StarCalc):44,34,76,1,,0,false,true,true,false,false,-1', xf, '--outdir', loDir], { encoding: 'utf8', timeout: 240000 });
  const parseCsv = t => { const rows = [[]]; let cur = '', q = false; for (let i = 0; i < t.length; i++) { const ch = t[i];
    if (q) { if (ch === '"' && t[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { rows[rows.length - 1].push(cur); cur = ''; } else if (ch === '\n') { rows[rows.length - 1].push(cur); cur = ''; rows.push([]); } else cur += ch; }
    rows[rows.length - 1].push(cur); return rows; };
  const csvOf = nm => { const f = readdirSync(loDir).find(x => x.endsWith('-' + nm + '.csv')); return f ? parseCsv(readFileSync(join(loDir, f), 'utf8')) : []; };
  const loS = csvOf('Summary'), loO = csvOf('O&M'), at = (t, r, c) => Number(String((t[r - 1] || [])[c]).replace(/[$M,]/g, ''));
  C.chk('LibreOffice opened the workbook', lo.status === 0 && loS.length > 0 && loO.length > 0, lo.stderr);
  C.eq('a figure changed by hand is carried through: Lark’s total, USAF’s subtotal, O&M’s total and cumulative',
    [at(loO, larkR, 12), at(loO, subU, 3), at(loO, subU, 12), at(loO, totO, 12), at(loO, totO + 1, 12)], [6.5, 6, 6.8, 7, 7]);
  C.eq('… and on to the Summary: USAF, O&M, the total, the cumulative and the headline', [at(loS, sU, 1), at(loS, sOmR, 10), at(loS, sT, 1), at(loS, sT, 10), at(loS, sT + 1, 10), at(loS, rowOf(sS, 'Total CR cash need'), 1)],
    [6, 7, 6, 7.4, 7.4, 7.4]);
  rmSync(loDir, { recursive: true, force: true });
  const one = S.crView(Wd.eval('ui_model()'), { start: '2026-12-12', end: '2026-12-31' });
  C.chk('a CR of one period writes too', one.ok && one.cols.length === 1 && (await S.crBytes(one, {})).length > 1000);
  // a bad range on the page
  await setDate('end', '2026-12-01');
  C.chk('an end before the start: the page says so and offers no download', /ends before it starts/.test(main().querySelector('#uiCrBad').textContent) && !main().querySelector('button[data-act=crdl]'));
  // a CR with nothing in it
  await setDate('start', '2027-06-01'); await setDate('end', '2027-06-30');
  C.chk('a CR with no Discretionary still to obligate says so', !!main().querySelector('#uiCrNone'));
  C.chk('the dates are not kept in the file', !JSON.stringify(S.state).includes('2027-06-30') && !String(S.savedHtml()).includes('2027-06-30'));
  await click(doc.querySelector('#uiNav [data-v="ufr"]')); await click(doc.querySelector('#uiNav [data-v="cr"]'));
  C.eq('leaving the page and coming back keeps the dates', J([main().querySelector('input[data-f=start]').value, main().querySelector('input[data-f=end]').value]), J(['2027-06-01', '2027-06-30']));
  C.chk('no error on the page', !A.errors.filter(e => !/^Not implemented/.test(String(e))).length, J(A.errors));
  // MANY PLAN EVENTS (Brad, 4 Dec 2026: "I have a ton of plan events in some records. Let's clean that up"): over three, they
  // are counted and their award dates listed with how many fall on each, never named one by one
  const ev = (n, d) => ({ pe: 'Event ' + n, date: d });
  C.eq('three plan events are named, each with its date', S.crEventsText({ events: [ev(1, '2026-12-15'), ev(2, '2026-12-15'), ev(3, '2027-02-12')] }),
    'Event 1 (15 Dec 2026); Event 2 (15 Dec 2026); Event 3 (12 Feb 2027)');
  C.eq('six are counted, with their dates and how many on each', S.crEventsText({ events: [ev(1, '2026-12-15'), ev(2, '2026-12-15'), ev(3, '2026-12-15'), ev(4, '2026-12-15'), ev(5, '2027-02-12'), ev(6, '2027-04-09')] }),
    '6 plan events: 15 Dec 2026 (4); 12 Feb 2027 (1); 9 Apr 2027 (1)');
  C.eq('past four dates, how many more', S.crEventsText({ events: ['2026-12-15', '2027-01-04', '2027-01-20', '2027-02-02', '2027-03-03', '2027-04-01'].map((d, i) => ev(i, d)) }),
    '6 plan events: 15 Dec 2026 (1); 4 Jan 2027 (1); 20 Jan 2027 (1); 2 Feb 2027 (1); +2 more dates');
  {
    const T = loadTool({ html: pageHtml({}) }), W2 = T.window, S2 = T.SP;
    for (let i = 0; i < 200 && !W2.document.getElementById('uiMain'); i++) await settle(5);
    const many = [1, 2, 3, 4, 5].map(n => row(2027, 'K8', 'Tern Sustainment', B.disc, 'Task ' + n, n < 5 ? '2026-12-15' : '2027-02-12', 100, F, AV));
    S2.applyImport(await S2.parseFiles([{ name: 'om.csv', data: csv(many) }], { now: NOW }));
    S2.setSettings({ asOf: '2026-11' }); await settle(60);
    const V2 = S2.crView(W2.eval('ui_model()'), { start: '2026-12-12', end: '2027-04-30' });
    const want = '5 plan events: 15 Dec 2026 (4); 12 Feb 2027 (1)';
    W2.eval("ui.cr.start = '2026-12-12'; ui.cr.end = '2027-04-30'; ui.cr.tab = 'om';");
    W2.document.querySelector('#uiNav [data-v="cr"]').dispatchEvent(new W2.MouseEvent('click', { bubbles: true })); await settle();
    C.eq('a requirement with five plan events: the page counts them, with their dates', W2.document.querySelector('#uiCrT .crev').textContent, want);
    const wb2 = await S2.readXlsx((await S2.crBytes(V2, {})).buffer);
    const rowsOfWb = i => wb2.sheets.filter(s => s.name !== 'By PMO')[i].rows.map(r => (r || []).map(v => (v === undefined || v === null ? '' : v)));
    C.chk('… and so does the workbook, on the Summary and on the O&M sheet', rowsOfWb(0).some(r => r[0] === '1. Tern Sustainment (K8)' && r.includes(want))
      && rowsOfWb(1).some(r => r[0] === 'Tern Sustainment (K8)' && r[2] === want));
  }
  // A RECORD ON SEVERAL SERVICES IS ONE LINE in the Summary's largest (Brad, 4 Dec 2026: "consolidate all services by record ...
  // Right now it is just pulling the largest US Service amount"). Lark Repair gains an ANG plan event ($0.70M): its record is
  // $2.20M, the largest, over USAF and ANG; on the O&M sheet it is still a line a service.
  {
    const T = loadTool({ html: pageHtml({}) }), W3 = T.window, S3 = T.SP;
    for (let i = 0; i < 200 && !W3.document.getElementById('uiMain'); i++) await settle(5);
    S3.applyImport(await S3.parseFiles([{ name: 'om.csv', data: csv(OM.concat([row(2027, 'K1', 'Lark Repair', B.ang, 'Lot 3', '2027-02-05', 700, F, PP)])) }, { name: 'ff.csv', data: csv(FF) }], { now: NOW }));
    S3.setSettings({ asOf: '2026-11' }); await settle(60);
    const V3 = S3.crView(W3.eval('ui_model()'), { start: '2026-12-12', end: '2027-04-30' });
    const sp3 = S3.crSpec(V3, {}), sum3 = sp3.sheets.find(s => s.name === 'Summary'), om3 = sp3.sheets.find(s => s.name === 'O&M');
    const tops = sum3.rows.filter(r => r.cells[0] && /^\d+\. /.test(r.cells[0].v));
    const larkRows = om3.rows.map((r, i) => (r.cells[0] && r.cells[0].v === 'Lark Repair (K1)' ? i + 1 : 0)).filter(Boolean);
    C.eq('the largest requirements: Lark Repair once, USAF and ANG together, its plan events all named', J(tops.map(r => [r.cells[0].v, r.cells[1].v, r.cells[r.cells.length - 1].v.v])),
      J([['1. Lark Repair (K1)', 'O&M · USAF, ANG · Propulsion (PP)', 2.2], ['2. Hawk Engines (K7)', 'Full Fund · STOVL · Propulsion (PP)', 0.4], ['3. Wren Overhaul (K2)', 'O&M · USAF · Air Vehicle (AV)', 0.3], ['4. Kite Spares (K3)', 'O&M · ANG · Air Vehicle (AV)', 0.2]]));
    const mid = tops[0].cells.findIndex((c, i) => i > 1 && c && typeof c.v === 'string');
    C.eq('… its plan events', tops[0].cells[mid].v, 'Lot 1 (20 Dec 2026); Lot 2 (10 Jan 2027); Lot 3 (5 Feb 2027)');
    C.eq('… its total adds its service lines’ totals on the O&M sheet, and the O&M sheet keeps a line a service', [tops[0].cells[tops[0].cells.length - 1].v.f, larkRows.length],
      ["'O&M'!M" + larkRows[0] + "+'O&M'!M" + larkRows[1], 2]);
    T.close();
  }
} catch (e) { C.chk('the test ran to its end', false, e && e.stack); }
C.done();
