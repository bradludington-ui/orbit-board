// Plan vs Actual for one PMO (CONTRACT §105, item 204). Brad, 14 Dec 2026: "For Plans vs Actuals, can we make this filterable
// by PMO as well? I like the total roll up but it would be useful for the PMOs as well. Allows them to see what changed over
// time to assist with briefings." Invented data; every expectation is worked out by hand below, never asked of the code.
//
//   node apex/test/ptp-pmo.test.mjs
process.env.TZ = 'America/New_York';
import { loadTool, pageHtml, checks } from './harness.mjs';

const C = checks('ptp-pmo');
const J = x => JSON.stringify(x);
const settle = (ms = 40) => new Promise(res => setTimeout(res, ms));
const HEADERS = ['FY', 'CCaR No', 'Title', 'Budget', 'Plan Event', 'Date', 'Amount', 'Alloc', 'PMO', 'Sub-PMO'];
const AV = 'Air Vehicle (AV)', BOP = 'Business Operations (BOP)', BUD = 'USAF O&M- Tessa Base Discretionary';
const r = (k, t, pe, d, amt, al, pmo, sub) => [2027, k, t, BUD, pe, d, amt * 1000, al || 'Forecast', pmo, sub || ''].join(',');
const csv = rows => HEADERS.join(',') + '\n' + rows.join('\n');
// The start of the year (1 Oct), $K: Air Vehicle holds Lark Repair Lots 1-3 (Oct 100, Nov 200, Mar 300) and Heron Link Lot M
// (Feb 70) = 670; Business Operations holds Tern Desk Lots A and B (Oct 40, Jan 60) = 100. The portfolio: 770.
const START = [r('K1', 'Lark Repair', 'Lot 1', '2026-10-15', 100, '', AV, 'Wren'), r('K1', 'Lark Repair', 'Lot 2', '2026-11-10', 200, '', AV),
  r('K1', 'Lark Repair', 'Lot 3', '2027-03-01', 300, '', AV), r('K3', 'Heron Link', 'Lot M', '2027-02-01', 70, '', AV),
  r('K2', 'Tern Desk', 'Lot A', '2026-10-20', 40, '', BOP, 'Kite'), r('K2', 'Tern Desk', 'Lot B', '2027-01-12', 60, '', BOP)];
// Now (8 Dec): Lot 1 obligated (100); Lot 2 obligated at 150 (-50 in place); Lot 3 moved to June (later 300); Lot 5 new (+80);
// Heron Link Lot M now names Business Operations (dropped 70 at AV, new 70 at BOP); Lot A obligated (40); Lot B as it was.
// AV now: 670 + 80 - 70 - 50 = 630. BOP now: 100 + 70 = 170. The portfolio: 800.
const NOW = [r('K1', 'Lark Repair', 'Lot 1', '2026-10-15', 100, 'Actual Execution', AV, 'Wren'), r('K1', 'Lark Repair', 'Lot 2', '2026-11-10', 150, 'Actual Execution', AV),
  r('K1', 'Lark Repair', 'Lot 3', '2027-06-01', 300, '', AV), r('K1', 'Lark Repair', 'Lot 5', '2027-01-05', 80, '', AV), r('K3', 'Heron Link', 'Lot M', '2027-02-01', 70, '', BOP),
  r('K2', 'Tern Desk', 'Lot A', '2026-10-20', 40, 'Actual Execution', BOP, 'Kite'), r('K2', 'Tern Desk', 'Lot B', '2027-01-12', 60, '', BOP)];
const T = ['2026-10-01T13:00:00.000Z', '2026-12-08T15:00:00.000Z'];
const K = n => n * 1000 * 100;   // $K -> cents
const errs = t => t.errors.filter(e => !/^Not implemented: (Window's scrollTo\(\) method|HTMLInputElement\.prototype\.click|HTMLCanvasElement)/.test(String(e)));
const wait = async t => { for (let i = 0; i < 200 && !t.window.document.getElementById('uiMain'); i++) await settle(5); };
const cellC = td => (td && td.hasAttribute('data-c') ? Number(td.getAttribute('data-c')) : null);

try {
  const A = loadTool({ html: pageHtml({}) }), W = A.window, doc = W.document, S = A.SP;
  await wait(A);
  const main = () => doc.getElementById('uiMain');
  const click = async el => { el.dispatchEvent(new W.MouseEvent('click', { bubbles: true })); await settle(); };
  const imp = async (rows, at) => { S.applyImport(await S.parseFiles([{ name: 'om.csv', data: csv(rows) }], { now: at })); await settle(60); };
  await imp(START, T[0]); S.setSettings({ asOf: '2026-11' });
  C.chk('the start of the year is set', S.setYearStart('om', 'current', T[0]).ok);
  await imp(NOW, T[1]);

  const X = S.ptpOf(S.yearStartPulls(), S.state.pulls.current, S.state.settings, S.getView(), 10);
  const offices = S.ptpPmosOf(X);
  C.eq('the offices, in PMO order', offices.map(p => p.label), [AV, BOP]);
  const av = offices[0].key, bop = offices[1].key;
  C.chk('All PMOs is the roll-up itself', S.ptpPmoOf(X, null) === X);
  const XA = S.ptpPmoOf(X, av), XB = S.ptpPmoOf(X, bop);
  const a = XA.blocks[0], b = XB.blocks[0], all = X.blocks[0];
  C.eq('each office is named on its answer and its block', [XA.pmo.label, a.pmo.label, XB.pmo.label, b.pmo.label], [AV, AV, BOP, BOP]);

  // ---- AIR VEHICLE, by hand
  C.eq('AV: plan 670, to date 300 (Oct 100 + Nov 200), actual to date 250, difference -50, obligated 250 ($K)',
    [a.planYear, a.planToDate, a.actualToDate, a.diffToDate, a.obligated], [K(670), K(300), K(250), -K(50), K(250)]);
  C.eq('… % of plan to date 250/300, of the year 250/670', [a.pctToDate, a.pctOfPlan], [250 / 300, 250 / 670]);
  // the months by place, as ptp.test reads them: Prior Yr, Oct … Sep, the year after, No date
  const IX = { oct: 1, nov: 2, dec: 3, jan: 4, feb: 5, mar: 6 }, mo = (blk, id) => blk.months[IX[id]];
  C.eq('the months are fifteen columns, Oct second', [a.months.length, a.months[1].label], [15, 'Oct']);
  C.eq('AV months: Oct 100/100, Nov 200/150 (-50), Feb plan 70 (Heron Link at the start), Mar 300, Jan nothing',
    [mo(a, 'oct').plan, mo(a, 'oct').actual, mo(a, 'nov').plan, mo(a, 'nov').actual, mo(a, 'nov').diff, mo(a, 'feb').plan, mo(a, 'mar').plan, mo(a, 'jan').plan],
    [K(100), K(100), K(200), K(150), -K(50), K(70), K(300), 0]);
  C.eq('… cumulative: Nov 300 and 250, Feb 370, Mar 670 (100%)', [mo(a, 'nov').cumPlan, mo(a, 'nov').cumActual, mo(a, 'feb').cumPlan, mo(a, 'mar').cumPlan, mo(a, 'mar').cumPlanPct],
    [K(300), K(250), K(370), K(670), 1]);
  C.eq('… Dec is not closed: no actual, no difference', [mo(a, 'dec').actual, mo(a, 'dec').diff, mo(a, 'dec').cumActual], [null, null, null]);
  C.eq('AV: one PMO row, its IPT Wren 100 obligated', [a.pmos.length, a.pmos[0].label, a.pmos[0].ipts.map(i => [i.label, i.planYear, i.obligated])], [1, AV, [['Wren', K(100), K(100)]]]);
  C.eq('AV why: start 670, new 80, dropped 70, changed -50, now 630, later 300, earlier 0',
    [a.why.start, a.why.added, a.why.dropped, a.why.inPlace, a.why.unread, a.why.now, a.why.later, a.why.earlier], [K(670), K(80), K(70), -K(50), 0, K(630), K(300), 0]);
  C.eq('… the check: 670 + 80 - 70 - 50 = 630', a.why.check, { want: K(630), got: K(630) });
  C.eq('… its changed lines are AV’s only: Lots 1, 2, 3, 5 and Heron Link', a.why.lines.map(l => l.pe).sort(), ['Lot 1', 'Lot 2', 'Lot 3', 'Lot 5', 'Lot M']);
  C.eq('… Heron Link went to Business Operations, $70K', a.why.moved, [{ dir: 'out', title: 'Heron Link', pe: 'Lot M', pmo: BOP, cents: K(70) }]);
  C.eq('AV status: 37.3% of the year against the block’s goal for Nov (16.67%) is on track', [a.goal, all.goal, a.status], [all.goal, 0.1667, 'green']);

  // ---- BUSINESS OPERATIONS, by hand
  C.eq('BOP: plan 100, to date 40 (Oct), actual to date 40, obligated 40', [b.planYear, b.planToDate, b.actualToDate, b.diffToDate, b.obligated], [K(100), K(40), K(40), 0, K(40)]);
  C.eq('BOP months: Oct 40/40, Jan 60, Feb nothing (Heron Link was AV’s at the start)', [mo(b, 'oct').plan, mo(b, 'oct').actual, mo(b, 'jan').plan, mo(b, 'feb').plan, mo(b, 'jan').cumPlan],
    [K(40), K(40), K(60), 0, K(100)]);
  C.eq('BOP why: start 100, new 70 (Heron Link), now 170', [b.why.start, b.why.added, b.why.dropped, b.why.inPlace, b.why.now, b.why.check.got], [K(100), K(70), 0, 0, K(170), K(170)]);
  C.eq('… its lines: Heron Link (new) and Lot A (obligated)', b.why.lines.map(l => [l.title, S.ptpKind(l)]).sort(), [['Heron Link', 'new'], ['Tern Desk', 'obligated']]);
  C.eq('… Heron Link came from Air Vehicle', b.why.moved.map(m => [m.dir, m.pmo, m.cents]), [['in', AV, K(70)]]);
  C.chk('the note says where it went and that All PMOs counts it once', /Heron Link, Lot M, \$0\.07M, went to Business Operations \(BOP\)\. .*reads here as dropped.*All PMOs counts each once/.test(S.ptpMovedText(a))
    && /came from Air Vehicle \(AV\)\. .*reads here as new/.test(S.ptpMovedText(b)), S.ptpMovedText(a) + ' | ' + S.ptpMovedText(b));
  C.eq('… and a block with nothing moved says nothing', S.ptpMovedText(all), '');

  // ---- THE OFFICES ADD UP TO THE ROLL-UP, in every figure
  const add = ['planYear', 'planNow', 'planToDate', 'actualToDate', 'obligated', 'diffToDate'];
  C.eq('the two offices add to the roll-up: every figure of the first table', add.map(k => a[k] + b[k]), add.map(k => all[k]));
  const mf = ['plan', 'actual', 'diff', 'cumPlan', 'cumActual'];
  const bad = [];
  all.months.forEach((m, i) => { for (const f of mf) { const x = a.months[i][f], y = b.months[i][f]; const s = x === null && y === null ? null : (x || 0) + (y || 0); if (s !== m[f]) bad.push(m.id + '.' + f); } });
  C.eq('… every month, every row', bad, []);
  const wf = ['start', 'added', 'dropped', 'inPlace', 'unread', 'now', 'later', 'earlier'];
  C.eq('… Why it differs, every step', wf.map(k => a.why[k] + b.why[k]), wf.map(k => all.why[k]));
  C.eq('… the changed lines, between them, are the roll-up’s', a.why.lines.length + b.why.lines.length, all.why.lines.length);
  C.eq('… and each office’s total is its block', [XA.total.planYear, XA.total.obligated, XB.total.planYear, XB.total.obligated], [K(670), K(250), K(100), K(40)]);
  C.eq('an office no pull holds: no block', S.ptpPmoOf(X, 'no such office').blocks.length, 0);
  const X2 = S.ptpOf(S.yearStartPulls(), S.state.pulls.current, S.state.settings, S.getView(), 2), a2 = S.ptpPmoOf(X2, av).blocks[0];
  C.eq('the largest changes: an office lists its own largest, up to the limit, and counts the rest', [a2.why.top.length, a2.why.restN, a2.why.top.map(l => l.pe)], [2, 3, ['Lot 3', 'Lot 2']]);   // by size: Lot 3 moved 300, Lot 2 obligated 150, Lot 1 100, Lot 5 80, Lot M 70

  // ---- THE PAGE
  await click(doc.querySelector('#uiNav [data-v="ptp"]'));
  const sel = () => main().querySelector('#uiPtpPmo');
  C.chk('the PMO picker: All PMOs first, then each office', !!sel() && J([...sel().options].map(o => o.textContent)) === J(['All PMOs', AV, BOP]) && sel().selectedIndex === 0 && sel().hasAttribute('data-narrow'));
  C.chk('… All PMOs: the page as it was, no PMO line', !main().querySelector('#uiPtpPmoLine') && cellC(main().querySelector('#uiPtpTop tbody tr td[data-c]')) === K(770));
  sel().selectedIndex = 2; sel().dispatchEvent(new W.Event('change', { bubbles: true })); await settle(60);
  const tds = q => [...main().querySelectorAll(q)];
  C.eq('BOP picked: the top row is its plan 100, to date 40, actual 40', tds('#uiPtpTop tbody tr td[data-c]').slice(0, 3).map(cellC), [K(100), K(40), K(40)]);
  C.eq('… the TOTAL is its own', cellC(main().querySelector('#uiPtpTop tfoot td[data-c]')), K(100));
  C.chk('… the line under the title names it', /^PMO: Business Operations \(BOP\) only\./.test((main().querySelector('#uiPtpPmoLine') || {}).textContent || ''));
  C.chk('… and the block’s heading', /plan against actual · Business Operations \(BOP\)$/.test((main().querySelector('.ptpblk h3') || {}).textContent || ''));
  C.eq('… the months: its plan row adds to 100', tds('.ptpm tr[data-r=plan] td[data-c]').slice(0, -2).reduce((s, td) => s + (cellC(td) || 0), 0), K(100));
  C.eq('… the PMO table: BOP and its IPT Kite only', tds('.ptpp tbody th').map(t => t.textContent), [BOP, 'IPT Kite']);
  C.eq('… the largest changes: its own lines only', [...new Set(tds('.ptpl tbody tr td:nth-of-type(1)').map(t => t.textContent))], [BOP]);
  C.chk('… the moved note', /came from Air Vehicle/.test((main().querySelector('.ptpmv') || {}).textContent || ''));
  const chips = () => [...doc.querySelectorAll('#uiChips:not([hidden]) .fchip')].map(c => c.firstChild.textContent);
  C.eq('… it has its chip', chips(), ['PMO: ' + BOP]);
  // the workbook, from the button, follows the picker
  let got = null;
  const realBytes = S.excelBytes, realDl = S.download;
  S.excelBytes = async (m, p, st, meta) => { got = meta.ptp; return realBytes(m, p, st, meta); };
  S.download = n => n;
  await click(doc.querySelector('[data-act=export]')); for (let i = 0; i < 100 && !got; i++) await settle(20);
  S.excelBytes = realBytes; S.download = realDl;
  C.chk('Export Excel with BOP picked: the sheet is BOP’s', !!got && got.pmo && got.pmo.key === bop && got.blocks.length === 1 && got.blocks[0].planYear === K(100), J(got && got.pmo));
  const M = S.buildModel(S.state.pulls.current, S.state.settings, S.getView(), null);
  const sh = S.excelSpec(M, S.state.pulls.current, S.state.settings, { ptp: XB }).sheets.find(s => s.name === 'Performance to Plan');
  const txt = sh ? sh.rows.map(rw => rw.cells.map(c => (c && c.v !== undefined ? String(c.v) : '')).join('|')) : [];
  C.chk('… its title names the office', /^Performance to Plan - Business Operations \(BOP\) - the start of the year to now/.test(txt[0] || ''), txt[0]);
  C.chk('… a line says the other sheets are the whole portfolio', txt.some(t => /^PMO: Business Operations \(BOP\) only\..*The other sheets are the whole portfolio\./.test(t)));
  C.chk('… the block’s bar names it, and the moved note is there', txt.some(t => /^O&M FY27 - plan against actual - Business Operations \(BOP\)/.test(t)) && txt.some(t => /came from Air Vehicle/.test(t)));
  C.chk('… the TOTAL row is its 0.10', txt.some(t => /^TOTAL\|\|0\.1\|/.test(t)), J(txt.filter(t => /^TOTAL/.test(t))));
  const shAll = S.excelSpec(M, S.state.pulls.current, S.state.settings, { ptp: X }).sheets.find(s => s.name === 'Performance to Plan');
  C.chk('… and with All PMOs the title is as it was', /^Performance to Plan - the start of the year to now/.test(String(shAll.rows[0].cells[0].v)));
  // the picture
  C.eq('the slide picture’s name carries the office', S.pictureName(b, { ptp: true, ptpPmo: b.pmo }), 'PMO Business Operations (BOP) - O&M FY27 Performance to Plan');
  const drawn = [];
  const ctx = new Proxy({ measureText: s => ({ width: String(s).length * 9, actualBoundingBoxAscent: 11, actualBoundingBoxDescent: 3 }), fillText: s => drawn.push(String(s)) },
    { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
  const realCtx = W.HTMLCanvasElement.prototype.getContext;
  W.HTMLCanvasElement.prototype.getContext = () => ctx;
  S.blockCanvas(b, null, { ptp: true, ptpPmo: b.pmo });
  W.HTMLCanvasElement.prototype.getContext = realCtx;
  C.chk('… and its heading, with the office’s Year 0.10', drawn.includes('O&M FY27 - Business Operations (BOP) - Performance to Plan ($M)') && drawn.includes('0.10'), J(drawn.slice(0, 6)));
  // Clear all puts it back
  await click(doc.querySelector('[data-act=fclear]')); await settle(60);
  C.chk('Clear all: All PMOs again, the roll-up', sel().selectedIndex === 0 && !main().querySelector('#uiPtpPmoLine') && cellC(main().querySelector('#uiPtpTop tbody tr td[data-c]')) === K(770) && !chips().length, J(chips()));
  C.eq('no script error', J(errs(A)), '[]');

  // ---- THE VIEW-ONLY COPY offers the picker too
  const vo = loadTool({ html: S.viewOnlyHtml('2026-12-08T20:00:00.000Z') }); await wait(vo);
  const vd = vo.window.document;
  vd.querySelector('#uiNav [data-v="ptp"]').dispatchEvent(new vo.window.MouseEvent('click', { bubbles: true })); await settle(60);
  const vs = vd.querySelector('#uiPtpPmo');
  C.chk('a view-only copy: the picker is there', !!vs && vs.options.length === 3);
  if (vs) { vs.selectedIndex = 1; vs.dispatchEvent(new vo.window.Event('change', { bubbles: true })); await settle(60); }
  // the row's figures: plan, to date, actual, difference, obligated (the % cells carry no figure)
  C.eq('… AV picked: its plan 670 and obligated 250', [...vd.querySelectorAll('#uiPtpTop tbody tr td[data-c]')].map(cellC).filter((_, i) => i === 0 || i === 4), [K(670), K(250)]);
  C.eq('no script error in the view-only copy', J(errs(vo)), '[]');
  vo.close();
  A.close();
} catch (e) {
  C.chk('the test ran to the end', false, (e && e.stack) || String(e));
}
C.done();
