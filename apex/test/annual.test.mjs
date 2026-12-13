// The Annual Outlook: the year in review (CONTRACT §101). Brad, 12 Dec 2026: "I need the end of year to be a solid enhancement
// over the monthly outlook. This is the end of year summary. I'm ok with it being two pages"; "Let's add the unfunded start
// against end. If we can add IPT split too, that would be good, but only for PMO reports"; "Go consolidated and an
// appropriation review. Do both". Invented data; every expectation is worked out by hand below, never asked of the code.
//
//   node apex/test/annual.test.mjs
process.env.TZ = 'America/New_York';
import { loadTool, pageHtml, checks } from './harness.mjs';

const C = checks('annual');
const J = x => JSON.stringify(x);
const settle = (ms = 40) => new Promise(res => setTimeout(res, ms));
const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description', 'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC',
  'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code', 'IPT', 'Spares WBS', 'Quantity', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => q(o[h])).join(','))).join('\n');
const OM = 'USAF O&M- Tessa Base Discretionary', FF = 'USAF Full Fund- Tessa Base Discretionary', AV = 'Air Vehicle (AV)', PP = 'Propulsion (PP)', AE = 'Actual Execution';
const r = (cc, t, pmo, sub, pe, date, k, alloc, bud) => ({ FY: 2027, 'CCaR No': cc, Title: t, Budget: bud || OM, 'Plan Event': pe, Date: date, Amount: String(k * 1000), Alloc: alloc || 'Forecast', PMO: pmo, 'Sub-PMO': sub || '' });
// THE START OF THE YEAR (2 Oct 2026), $K. O&M 8,500: Lark Repair Lot 1 Oct 1,200 and Lot 2 Nov 2,000 (AV, IPT Wren), Heron Spares
// Mar 3,000 (AV, Kite), Ibis Overhaul May 1,500 (PP), Tern Support Jun 800 (PP). Full Fund 900: Plover Kit Feb (PP).
const START = [r('K1', 'Lark Repair', AV, 'Wren', 'Lot 1', '2026-10-15', 1200), r('K1', 'Lark Repair', AV, 'Wren', 'Lot 2', '2026-11-10', 2000), r('K2', 'Heron Spares', AV, 'Kite', 'Buy', '2027-03-01', 3000),
  r('K3', 'Ibis Overhaul', PP, '', 'Phase 1', '2027-05-01', 1500), r('K5', 'Tern Support', PP, '', 'Year', '2027-06-01', 800), r('K4', 'Plover Kit', PP, '', 'Kit', '2027-02-01', 900, '', FF)];
// THE YEAR END (2 Oct 2027). Lot 1 awarded in Oct (on time); Lot 2 awarded in Dec at 1,700 (1 month late, -300 in place);
// Heron in Jul (4 months late: 3+); Ibis in May (on time); Tern Support gone (dropped, -800); Avocet Test new, awarded in Jan
// (AV, Kite, +600); Plover Kit moved to Nov 2027, not awarded (into FY28). O&M 8,000, all obligated; Full Fund 900, none.
const NOW = [r('K1', 'Lark Repair', AV, 'Wren', 'Lot 1', '2026-10-15', 1200, AE), r('K1', 'Lark Repair', AV, 'Wren', 'Lot 2', '2026-12-10', 1700, AE), r('K2', 'Heron Spares', AV, 'Kite', 'Buy', '2027-07-01', 3000, AE),
  r('K3', 'Ibis Overhaul', PP, '', 'Phase 1', '2027-05-01', 1500, AE), r('K6', 'Avocet Test', AV, 'Kite', 'Test', '2027-01-05', 600, AE), r('K4', 'Plover Kit', PP, '', 'Kit', '2027-11-01', 900, '', FF)];
const split = rows => [{ name: 'om.csv', data: csv(rows.filter(x => x.Budget === OM)) }, { name: 'ff.csv', data: csv(rows.filter(x => x.Budget === FF)) }];
// the unfunded tracker, $K: at the start Tern Support 800 (PP, K5), Egret Study 400 (AV, K7), Stilt Data 250 (AV, K8), Avocet Test
// 600 (AV, K6). At year end: Stilt Data 300, Curlew Tooling 700 (PP, K9). So: Avocet left the list and is in the plan (funded);
// Tern and Egret left it and are not (removed, 1,200); Stilt stayed (+50); Curlew was added (700). 2,050 - 600 - 1,200 + 700 + 50 = 1,000.
const uline = (rank, title, pmo, ccar, k) => ({ ap: 'om', fy: 2027, sheet: 'O&M', row: 10 + rank, rank: String(rank), title, pmo, ccar, cents: [k * 1e5, 0, 0, 0, 0, 0, 0], total: k * 1e5, status: 'Unfunded', exec: '', sfcb: '' });
const UFR0 = [uline(1, 'Tern Support', 'PP', 'K5', 800), uline(2, 'Egret Study', 'AV', 'K7', 400), uline(3, 'Stilt Data', 'AV', 'K8', 250), uline(4, 'Avocet Test', 'AV', 'K6', 600)];
const UFR1 = [uline(1, 'Stilt Data', 'AV', 'K8', 300), uline(2, 'Curlew Tooling', 'PP', 'K9', 700)];
const ufrFile = (name, lines) => ({ ok: true, fy: 2027, name, unit: 1000, tabs: [], notes: [], ignored: [], lines });
const K = n => n * 1000 * 100;   // $K -> cents
const errs = t => t.errors.filter(e => !/^Not implemented: (Window's scrollTo\(\) method|HTMLInputElement\.prototype\.click|HTMLCanvasElement|window\.print)/.test(String(e)));
async function boot(html) {
  const t = loadTool({ html });
  for (let i = 0; i < 200 && !t.window.document.getElementById('uiMain'); i++) await settle(5);
  const W = t.window, doc = W.document;
  return { t, W, doc, S: t.SP, main: () => doc.getElementById('uiMain'),
    async click(el) { el.dispatchEvent(new W.MouseEvent('click', { bubbles: true })); await settle(); },
    async pick(sel, value) { const el = doc.querySelector(sel); el.value = value; el.dispatchEvent(new W.Event('change', { bubbles: true })); await settle(); } };
}
// the door a saved plan goes through on opening (st_check, at SP.storeInit): '' when it opens, else why it is refused
const door = state => { const tb = loadTool({ modules: ['util', 'xlsx-read', 'import', 'engine', 'publish', 'pdf', 'store'], state }); const x = tb.SP.storeInit(); tb.close(); return x.ok ? '' : String(x.message); };
const txt = el => (el ? el.textContent.replace(/\s+/g, ' ').trim() : null);
const cents = el => (el && el.hasAttribute('data-c') ? Number(el.getAttribute('data-c')) : null);

try {
  const A = await boot(pageHtml({})), S = A.S, doc = A.doc;
  const imp = async (files, at) => { const x = S.applyImport(await S.parseFiles(files, { now: at })); await settle(60); return x; };

  // ============================================================================ the store: what the start of the year keeps
  await imp(split(START), '2026-10-02T13:00:00.000Z');
  C.chk('the import record holds each office’s part of every figure (§101)', J(S.state.history[0].pmo) === J({ 'om|2027': { 'air vehicle (av)': [K(6200), 0], 'propulsion (pp)': [K(2300), 0] }, 'ff|2027': { 'propulsion (pp)': [K(900), 0] } }),
    J(S.state.history[0].pmo));
  S.setUfr(ufrFile('UFR FY27.xlsx', UFR0), '2026-10-02T14:00:00.000Z');
  // a line the keeper added and one the keeper deleted: the start of the year keeps the list as the keeper's screens have it
  S.state.ufrEdits = { add: [{ id: 'a1', ap: 'ff', fy: 2027, title: 'Full Fund line', cents: [K(50), 0, 0, 0, 0, 0, 0], ccar: 'K40', pmo: 'PP', at: '2026-10-02T14:10:00.000Z' }] };
  C.chk('set: O&M and Full Fund each have their start of the year', S.setYearStart('om', 'current', '2026-10-02T15:00:00.000Z').ok && S.setYearStart('ff', 'current', '2026-10-02T15:00:00.000Z').ok);
  const ysU = ap => S.state.yearStart[ap].ufr;
  C.eq('O&M keeps its own four unfunded lines, by fiscal year, as st.ufr keeps them', Object.keys(ysU('om')).map(k => [k, ysU('om')[k].lines.map(l => [l.title, l.ccar, l.total])]),
    [['2027', [['Tern Support', 'K5', K(800)], ['Egret Study', 'K7', K(400)], ['Stilt Data', 'K8', K(250)], ['Avocet Test', 'K6', K(600)]]]]);
  C.eq('… Full Fund its own line, the one the keeper added (SP.ufrEdited)', ysU('ff')['2027'].lines.map(l => [l.ap, l.title, l.total]), [['ff', 'Full Fund line', K(50)]]);
  C.eq('… and each line the fields a list’s line has, no more', Object.keys(ysU('om')['2027'].lines[0]).sort(), ['ap', 'ccar', 'cents', 'exec', 'fy', 'pmo', 'rank', 'row', 'sfcb', 'sheet', 'status', 'title', 'total']);
  C.chk('… and the plan as saved still passes the door (its own shape check)', door(JSON.parse(JSON.stringify(S.state))) === '', door(JSON.parse(JSON.stringify(S.state))));
  const bad = (f, why) => { const s = JSON.parse(JSON.stringify(S.state)); f(s); const w = door(s); C.chk('the door refuses a start of the year whose unfunded list ' + why, /unfunded list at the start of the year \(O&M\)/.test(w), w); };
  bad(s => { s.yearStart.om.ufr = []; }, 'is not a table');
  bad(s => { s.yearStart.om.ufr['2027'].lines[0].cents = [1, 2]; }, 'has a line whose amounts are not seven');
  bad(s => { s.yearStart.om.ufr['2027'].lines[0].ap = 'ff'; }, 'holds another appropriation’s line');
  S.state.ufrEdits = undefined; delete S.state.ufrEdits;
  // the year: three imports in it, then the year end; the tracker replaced at the end
  for (const at of ['2026-12-03T13:00:00.000Z', '2027-03-02T13:00:00.000Z', '2027-06-02T13:00:00.000Z']) await imp(split(NOW), at);
  await imp(split(NOW), '2027-10-02T13:00:00.000Z');
  // and a second import in September's close, earlier in the day than the one above: the record keeps the later
  S.state.history.splice(S.state.history.length - 1, 0, { importedAt: '2027-10-02T09:00:00.000Z', aps: ['om'], totals: { 'om|2027': { approved: 1, obligated: 1 } }, pmo: { 'om|2027': { 'air vehicle (av)': [1, 1] } } });
  S.setUfr(ufrFile('UFR FY27 b.xlsx', UFR1), '2027-10-02T14:00:00.000Z');
  C.eq('Data through is September 2027', S.state.settings.asOf, '2027-09');
  C.eq('the tracker loaded later leaves the start of the year’s list as it was', ysU('om')['2027'].lines.length, 4);
  const R = S.monthRecordOf(S.state.history);
  C.eq('the month record: each month’s last import, by its Data through (Sep 2026 the start, then Nov, Feb, May and Sep)', Object.keys(R.om), ['2026-09', '2026-11', '2027-02', '2027-05', '2027-09']);
  C.eq('… September’s is the later of its two imports', [R.om['2027-09'].at, R.om['2027-09'].totals['2027']], ['2027-10-02T13:00:00.000Z', { approved: K(8000), obligated: K(8000) }]);
  C.eq('… with each office’s part', R.om['2027-09'].pmo['2027'], { 'air vehicle (av)': [K(6500), K(6500)], 'propulsion (pp)': [K(1500), K(1500)] });
  C.eq('… an import before §101 (no office’s part) is recorded with pmo null', S.monthRecordOf([{ importedAt: '2027-01-05T12:00:00Z', aps: ['om'], totals: { 'om|2027': { approved: 5, obligated: 2 } } }]),
    { om: { '2026-12': { at: '2027-01-05T12:00:00Z', totals: { 2027: { approved: 5, obligated: 2 } }, pmo: null } } });
  C.eq('… and an entry it cannot read is passed over, never thrown on', S.monthRecordOf([null, { importedAt: 'x', aps: ['om'], totals: {} }, { importedAt: '2027-01-05T12:00:00Z', aps: ['nope'], totals: {} }, 7]), {});

  // ============================================================================ the engine, against the hand-worked plan
  const X = S.ptpOf(S.yearStartPulls(), S.state.pulls.current, S.state.settings, S.getView(), 10);
  const st = S.state, ufrLines = u => S.ufrView(S.buildModel(st.pulls.current, st.settings, S.getView(), null), S.getView(), u, st.publish, st.settings, {}).lines;
  const opts = o => Object.assign({ record: R, ufrStart: { om: ufrLines(ysU('om')), ff: ufrLines(ysU('ff')) }, ufrNow: ufrLines(S.ufrEdited(st.ufr, st.ufrEdits).ufr) }, o);
  const Y = S.annualOf(X, opts({}));
  C.eq('results: each block’s plan at the start and at year end, obligated, not obligated and its fate',
    Y.results.rows.map(x => [x.key, x.start, x.now, x.change, x.obligated, x.notObl, x.fate]),
    [['om|2027', K(8500), K(8000), K(-500), K(8000), 0, 'expires'], ['ff|2027', K(900), K(900), 0, 0, K(900), 'carries']]);
  C.eq('… the TOTAL', [Y.results.total.start, Y.results.total.now, Y.results.total.obligated, Y.results.total.carries, Y.results.total.expires], [K(9400), K(8900), K(8000), K(900), 0]);
  C.eq('… % of plan is obligated over the plan at year end', [Y.results.rows[0].pct, Y.results.rows[1].pct, Y.results.total.pct], [1, 0, 8000 / 8900]);
  const gO = Y.results.rows[0].goal, gF = Y.results.rows[1].goal;
  C.chk('… the TOTAL’s goal is the blocks’ goals weighted by their plan at year end', Math.abs(Y.results.total.goal - (gO * 8000 + gF * 900) / 8900) < 1e-12 && gO !== gF, J([gO, gF, Y.results.total.goal]));
  C.eq('months: obligated in each month (the year-end pull’s Actual Execution by date)', Y.months.map(m => m.inMonth), [1200, 0, 1700, 600, 0, 0, 0, 1500, 0, 3000, 0, 0].map(K));
  C.eq('… to date', Y.months.map(m => m.toDate), [1200, 1200, 2900, 3500, 3500, 3500, 3500, 5000, 5000, 8000, 8000, 8000].map(K));
  C.eq('… the plan at month end where an import of that month was recorded, else none', Y.months.map(m => m.approved), [null, K(8900), null, null, K(8900), null, null, K(8900), null, null, null, K(8900)]);
  C.eq('… and the change on the month recorded before it', Y.months.map(m => m.change), [null, null, null, null, 0, null, null, 0, null, null, null, 0]);
  C.eq('… % obligated is of that month’s plan, or of the plan at year end (est)', Y.months.map(m => [m.pct === null ? null : Math.round(m.pct * 8900 / 100) * 100, m.est]),
    [[1200, true], [1200, false], [2900, true], [3500, true], [3500, false], [3500, true], [3500, true], [5000, false], [5000, true], [8000, true], [8000, true], [8000, false]]);
  C.eq('quarters: Q1 Oct–Dec 2,900, Q2 600, Q3 1,500, Q4 3,000, each its share of 8,000', Y.quarters.map(x => [x.label, x.cents, x.share]),
    [['Q1', K(2900), 2900 / 8000], ['Q2', K(600), 600 / 8000], ['Q3', K(1500), 1500 / 8000], ['Q4', K(3000), 3000 / 8000]]);
  C.eq('awards: on time 2 (Lot 1, Ibis), 1–2 late 1 (Lot 2), 3+ late 1 (Heron), into FY28 1 (Plover Kit), dropped 1 (Tern)',
    ['ontime', 'early', 'late', 'late3', 'open', 'nextfy', 'later', 'dropped'].map(k => [k, Y.awards.by[k].n, Y.awards.by[k].cents]),
    [['ontime', 2, K(2700)], ['early', 0, 0], ['late', 1, K(2000)], ['late3', 1, K(3000)], ['open', 0, 0], ['nextfy', 1, K(900)], ['later', 0, 0], ['dropped', 1, K(800)]]);
  C.eq('… 6 plan events, 9,400 planned, all 6 due; on time 2 of 6; late by 1 and 4 months: 2.5 on average', [Y.awards.n, Y.awards.cents, Y.awards.due, Y.awards.onTime, Y.awards.lateAvg], [6, K(9400), 6, 2 / 6, 2.5]);
  // the line between 1–2 months late and 3 or more: Heron awarded in Jun, 3 months after its Mar, is 3+ (never 1–2);
  // and Ibis awarded in Apr, a month before its May, is early (never on time); Avocet with no IPT is its own row, named so
  { const N3 = NOW.map(x => (x === NOW[2] ? r('K2', 'Heron Spares', AV, 'Kite', 'Buy', '2027-06-01', 3000, AE) : x === NOW[3] ? r('K3', 'Ibis Overhaul', PP, '', 'Phase 1', '2027-04-01', 1500, AE) : x === NOW[4] ? r('K6', 'Avocet Test', AV, '', 'Test', '2027-01-05', 600, AE) : x));
    const P3 = await S.parseFiles(split(N3), { now: '2027-10-02T13:00:00.000Z' });
    const X3 = S.ptpOf(S.yearStartPulls(), Object.assign({}, S.state.pulls.current, P3.pulls), S.state.settings, S.getView(), 10);
    const Y3 = S.annualOf(X3, opts({}));
    C.eq('awarded exactly 3 months late (Heron, Mar to Jun) is 3 or more late; Lot 2 one month late is 1–2; Ibis a month early is early', [Y3.awards.by.ontime.n, Y3.awards.by.early.n, Y3.awards.by.late.n, Y3.awards.by.late3.n, Y3.awards.lateAvg], [1, 1, 1, 1, 2]);
    C.eq('… Air Vehicle by IPT: a requirement with no IPT is filed last, under No IPT given', S.annualOf(X3, opts({ pmo: 'air vehicle (av)' })).score.rows.map(x => [x.label, x.start, x.now]),
      [['Kite', K(3000), K(3000)], ['Wren', K(3200), K(2900)], ['No IPT given', 0, K(600)]]); }
  C.eq('… by the month the start of the year planned them', Y.awards.months.map(m => [m.ym, ...['ontime', 'late', 'late3', 'nextfy', 'dropped'].map(k => m.by[k].n)]).filter(x => x.slice(1).some(Boolean)),
    [['2026-10', 1, 0, 0, 0, 0], ['2026-11', 0, 1, 0, 0, 0], ['2027-02', 0, 0, 0, 1, 0], ['2027-03', 0, 0, 1, 0, 0], ['2027-05', 1, 0, 0, 0, 0], ['2027-06', 0, 0, 0, 0, 1]]);
  C.eq('scorecard (All PMOs): each office’s plan at start and year end, obligated, on time, new and dropped requirements', Y.score.rows.map(x => [x.label, x.start, x.now, x.obligated, x.onTime, x.lateAvg, x.newN, x.droppedN]),
    [['Air Vehicle (AV)', K(6200), K(6500), K(6500), 1 / 3, 2.5, 1, 0], ['Propulsion (PP)', K(3200), K(2400), K(1500), 1 / 3, null, 0, 1]]);
  C.eq('unfunded: 5 lines 2,100 at the start (Full Fund’s one among them); funded 1 (600), removed 3 (1,250), added 1 (700), still listed 1 (250 to 300); 2 lines 1,000 at year end',
    [Y.ufr.start, Y.ufr.funded, Y.ufr.removed, Y.ufr.added, Y.ufr.stayed, Y.ufr.end], [{ n: 5, cents: K(2100) }, { n: 1, cents: K(600) }, { n: 3, cents: K(1250) }, { n: 1, cents: K(700) }, { n: 1, start: K(250), end: K(300) }, { n: 2, cents: K(1000) }]);
  C.eq('… and its check holds', Y.ufr.check, { want: K(1000), got: K(1000) });
  C.eq('… the largest named, with what became of each', Y.ufr.top.map(t => [t.what, t.line.title, t.cents]), [['removed', 'Tern Support', K(800)], ['added', 'Curlew Tooling', K(700)], ['funded', 'Avocet Test', K(600)], ['removed', 'Egret Study', K(400)], ['removed', 'Full Fund line', K(50)]]);
  C.eq('into FY28: Full Fund 900 carries, nothing expires, Plover Kit moved from Feb 2027 to Nov 2027', [Y.next.fy, Y.next.carries, Y.next.expires, Y.next.moved, Y.next.top.map(u => [u.req.title, u.planYm, u.nextYm, u.cents])],
    [2028, K(900), 0, { n: 1, cents: K(900) }, [['Plover Kit', '2027-02', '2027-11', K(900)]]]);
  C.eq('what moved the plan: 9,400 + 600 new - 800 dropped - 300 in place = 8,900, one new and one dropped', [Y.bridge.start, Y.bridge.added, Y.bridge.dropped, Y.bridge.inPlace, Y.bridge.now, Y.bridge.n, Y.bridge.check],
    [K(9400), K(600), K(800), K(-300), K(8900), { added: 1, dropped: 1 }, { want: K(8900), got: K(8900) }]);
  C.eq('… nothing moved earlier', Y.bridge.earlier, 0);
  C.eq('the year in brief', Y.lines.slice(0, 2), ['Year-end result: obligated 8.00 of a 8.90 plan, 89.89%, against a ' + S.fmtPct(Y.results.total.goal) + ' goal: ' + S.statusWord(Y.results.total.status) + '.',
    'Money in its last year to obligate: O&M FY27, all obligated.']);
  C.chk('… the plan and the awards in words, from the same figures', Y.lines.includes('Plan stability: the plan shrank −0.50 net: 1 new plan event added 0.60, 1 dropped took 0.80 out, and changes in place moved it −0.30.')
    && Y.lines.includes('Awards against plan: 2 of 6 plan events due by Data through were awarded in their planned month (33.33%); 2 late, 1 of them 3 months or more; 1 not awarded, 1 of those now planned in FY28; 1 dropped from the plan.'), J(Y.lines));

  // one appropriation
  const Yo = S.annualOf(X, opts({ ap: 'om' }));
  C.eq('O&M alone: its block, its awards (Plover Kit is Full Fund’s), its unfunded lines', [Yo.results.rows.map(x => x.key), Yo.awards.n, Yo.awards.by.nextfy.n, Yo.ufr.start.n, Yo.ufr.end.n], [['om|2027'], 5, 0, 4, 2]);
  C.eq('… its months recorded with O&M’s figures alone', Yo.months.filter(m => m.approved !== null).map(m => m.approved), [K(8000), K(8000), K(8000), K(8000)]);
  const Yf = S.annualOf(X, opts({ ap: 'ff' }));
  C.eq('Full Fund alone: the line the keeper added, kept with its start of the year, has left the list', [Yf.ufr.start, Yf.ufr.removed.n, Yf.ufr.end.n], [{ n: 1, cents: K(50) }, 1, 0]);
  // one office: its own figures, and the scorecard by IPT
  const Ya = S.annualOf(X, opts({ pmo: 'air vehicle (av)' }));
  C.eq('Air Vehicle alone: its O&M part only (it has no Full Fund), and its name', [Ya.pmoLabel, Ya.results.rows.map(x => [x.key, x.start, x.now, x.obligated])], ['Air Vehicle (AV)', [['om|2027', K(6200), K(6500), K(6500)]]]);
  C.eq('… its months as recorded with its own part', Ya.months.filter(m => m.approved !== null).map(m => m.approved), [K(6500), K(6500), K(6500), K(6500)]);
  C.eq('… the scorecard is its IPTs: Wren (Lark Repair) and Kite (Heron, Avocet)', [Ya.score.by, Ya.score.rows.map(x => [x.label, x.start, x.now, x.obligated, x.onTime, x.newN])],
    ['ipt', [['Kite', K(3000), K(3600), K(3600), 0, 1], ['Wren', K(3200), K(2900), K(2900), 0.5, 0]]]);
  C.eq('… its unfunded: Avocet funded, Egret removed, Stilt +50', [Ya.ufr.start.cents, Ya.ufr.funded.cents, Ya.ufr.removed.cents, Ya.ufr.added.cents, Ya.ufr.end.cents, Ya.ufr.check.want === Ya.ufr.check.got],
    [K(1250), K(600), K(400), 0, K(300), true]);
  C.eq('… its bridge: 6,200 + 600 new - 300 in place = 6,500', [Ya.bridge.start, Ya.bridge.added, Ya.bridge.dropped, Ya.bridge.inPlace, Ya.bridge.now, Ya.bridge.check.got], [K(6200), K(600), 0, K(-300), K(6500), K(6500)]);
  // a month recorded before §101 for one office: that month has no plan for it, and % is of the plan at year end
  const R2 = JSON.parse(JSON.stringify(R)); R2.om['2027-02'].pmo = null;
  C.eq('one office, a month recorded with no office’s part: no plan at month end, est', S.annualOf(X, opts({ pmo: 'air vehicle (av)', record: R2 })).months.filter(m => m.ym === '2027-02').map(m => [m.approved, m.est]), [[null, true]]);
  C.eq('a start of the year set before §101 (no list kept): named, and counted nowhere', (() => { const Z = S.annualOf(X, opts({ ufrStart: { om: null, ff: ufrLines(ysU('ff')) } })); return [Z.ufr.kept, Z.ufr.notKept, Z.ufr.start.n]; })(),
    [['Full Fund'], ['O&M'], 1]);

  // ============================================================================ the page
  const main = A.main;
  await A.click(doc.querySelector('#uiNav [data-v="outlook"]'));
  C.chk('the Outlook opens on Month, with Month | Annual at its top', !!main().querySelector('#uiOl') && doc.querySelector('[data-act=olmode][data-m=month]').getAttribute('aria-pressed') === 'true');
  await A.click(doc.querySelector('[data-act=olmode][data-m=annual]'));
  C.chk('Annual: the year in review', !!main().querySelector('#uiAn') && /Annual Outlook: the year in review, FY27/.test(txt(main().querySelector('#uiOlTitle'))), txt(main().querySelector('#uiOlTitle')));
  C.eq('… Annual is the switch pressed', doc.querySelector('[data-act=olmode][data-m=annual]').getAttribute('aria-pressed'), 'true');
  C.eq('… its brief is the model’s lines', [...main().querySelectorAll('#uiAnBrief li')].map(txt), Y.lines);
  C.eq('… results by appropriation: the cells are the model’s', [...main().querySelectorAll('#uiAnRes tbody tr')].map(tr => [...tr.querySelectorAll('td[data-c]')].map(cents)),
    [[K(8500), K(8000), K(-500), K(8000), 0], [K(900), K(900), 0, 0, K(900)]]);
  C.eq('… its months: obligated in month and to date', [...main().querySelectorAll('#uiAnMon tbody tr')].map(tr => [...tr.querySelectorAll('td')].slice(2, 4).map(cents)).slice(0, 4),
    [[K(1200), K(1200)], [0, K(1200)], [K(1700), K(2900)], [K(600), K(3500)]]);
  C.chk('… the bridge and the unfunded say they add up', /✓/.test(txt(main().querySelector('#uiAnBr'))) && /✓ adds up/.test(txt(main().querySelector('#uiAnSecUfr').nextElementSibling)), txt(main().querySelector('#uiAnBr')));
  C.eq('… the sections, in order, page 2 from Awards', [...main().querySelectorAll('#uiAn h3.olsec')].map(h => h.id), ['uiAnSecRes', 'uiAnSecMon', 'uiAnSecAw', 'uiAnSecScore', 'uiAnSecUfr', 'uiAnSecNext', 'uiAnSecBr']);
  C.chk('… page 2 is its own block, and the printed class marks the Annual (two sheets)', !!main().querySelector('#uiAnP2 #uiAnSecAw') && /\bann\b/.test(main().className), main().className);
  await A.pick('#uiAnAp', '=om');
  C.chk('the appropriation picker: O&M’s review, named in the title', /O&M · Annual Outlook/.test(txt(main().querySelector('#uiOlTitle'))) && main().querySelectorAll('#uiAnRes tbody tr').length === 1, txt(main().querySelector('#uiOlTitle')));
  await A.pick('#uiAnAp', '*');
  await A.pick('#uiOlPmo', '=air vehicle (av)');
  C.chk('the PMO picker: its office, and the scorecard by IPT', /AV · Annual Outlook/.test(txt(main().querySelector('#uiOlTitle'))) && /IPTs: scorecard/.test(txt(main().querySelector('#uiAnSecScore')))
    && J([...main().querySelectorAll('#uiAnScore tbody th')].map(txt)) === J(['Kite', 'Wren']), txt(main().querySelector('#uiAnSecScore')));
  await A.click(doc.querySelector('[data-act=olmode][data-m=month]'));
  C.chk('Month again: the 30, 60 and 90 days, the PMO kept', !!main().querySelector('#uiOl') && !main().querySelector('#uiAn') && /AV · Monthly Outlook/.test(txt(main().querySelector('#uiOlTitle'))));
  await A.click(doc.querySelector('[data-act=olmode][data-m=annual]'));
  await A.pick('#uiOlPmo', '*');
  C.eq('no error on the page', errs(A.t), []);

  // ============================================================================ the view-only copy
  const html = S.viewOnlyHtml('2027-10-03T12:00:00.000Z');
  const B = await boot(html);
  C.chk('the copy carries the month record and no history', B.S.state.history.length === 0 && J(B.S.state.monthRecord) === J(R), J(Object.keys(B.S.state.monthRecord || {})));
  C.chk('… and its start of the year keeps its unfunded lists', J(B.S.state.yearStart.om.ufr) === J(ysU('om')));
  await B.click(B.doc.querySelector('#uiNav [data-v="outlook"]'));
  await B.click(B.doc.querySelector('[data-act=olmode][data-m=annual]'));
  C.eq('… its Annual is the keeper’s: the same brief', [...B.main().querySelectorAll('#uiAnBrief li')].map(txt), Y.lines);
  C.eq('… the same month-end plans', [...B.main().querySelectorAll('#uiAnMon tbody tr')].map(tr => cents(tr.querySelectorAll('td')[0])), Y.months.map(m => m.approved));
  C.chk('… and its months say whose record they are', /as recorded when this copy was published/.test(txt(B.main().querySelector('#uiAnSecMon'))));
  C.chk('… and no button to keep another unfunded list (the copy changes nothing)', !B.main().querySelector('#uiAnUfrKeep') && !B.main().querySelector('[data-act=anufr]'));
  C.eq('no error in the copy', errs(B.t), []);
  // a plan taken out of the copy is this page's: the record goes (the copy's stand-in for a history this page does not have)
  const D = await boot(pageHtml({}));
  D.W.confirm = () => true;
  const took = D.S.takePlan(html, 'copy.html');
  C.chk('a plan taken from the copy leaves the month record behind', took.ok && D.S.state.monthRecord === undefined && Array.isArray(D.S.state.history), took.message);
  const badRec = s => { const x = JSON.parse(JSON.stringify(B.S.state)); s(x); return door(x); };
  C.chk('the door refuses a month record not in its shape', /record of the year month by month/.test(badRec(x => { x.monthRecord.om['2027-09'].totals['2027'].approved = 1.5; }))
    && /record of the year month by month/.test(badRec(x => { x.monthRecord.zz = {}; })) && badRec(() => {}) === '', badRec(x => { x.monthRecord.om['2027-09'].totals['2027'].approved = 1.5; }));

  // no start of the year: Annual says so
  const E = await boot(pageHtml({}));
  await E.S.applyImport(await E.S.parseFiles(split(NOW), { now: '2027-10-02T13:00:00.000Z' })); await settle(60);
  await E.click(E.doc.querySelector('#uiNav [data-v="outlook"]'));
  await E.click(E.doc.querySelector('[data-act=olmode][data-m=annual]'));
  C.chk('with no start of the year set, Annual says so and where to set it', /No start of the year is set.*What Changed/.test(txt(E.main().querySelector('#uiAnNone'))), txt(E.main()).slice(0, 300));
  // the start of the year set before the unfunded list was loaded: it keeps none, and the keeper keeps the list loaded later
  const eUfr = () => E.S.state.yearStart.om.ufr;
  C.chk('set with no unfunded list loaded, the start of the year keeps none', E.S.setYearStart('om', 'current', '2026-10-02T14:00:00.000Z').ok && J(eUfr()) === '{}', J(eUfr()));
  E.S.setUfr(ufrFile('UFR FY27.xlsx', UFR0), '2026-10-02T15:00:00.000Z');
  await E.click(E.doc.querySelector('#uiNav [data-v="overview"]')); await E.click(E.doc.querySelector('#uiNav [data-v="outlook"]'));
  const ufrStartRow = () => [...E.main().querySelector('#uiAnUfr tbody tr').querySelectorAll('td')].map(txt);
  const keep = () => E.main().querySelector('#uiAnUfrKeep [data-act=anufr]');
  C.chk('… Annual offers to keep the list loaded now, for the appropriation it has a start for', !!keep() && keep().getAttribute('data-ap') === 'om' && J(ufrStartRow()) === J(['0', '-']),
    J(ufrStartRow()));
  let asked = '';
  E.W.confirm = q => { asked = q; return false; };
  await E.click(keep());
  C.chk('… it asks first, naming the appropriation; No keeps what was kept', /Keep the unfunded list loaded now as the start of the year’s, for O&M\?/.test(asked) && J(eUfr()) === '{}', asked);
  E.W.confirm = () => true;
  await E.click(keep());
  C.eq('… Yes keeps the list loaded now (its 4 lines), and the pull it was set with stays', [Object.values(eUfr()).flatMap(f => f.lines.map(l => l.title)), E.S.state.yearStart.om.setAt],
    [['Tern Support', 'Egret Study', 'Stilt Data', 'Avocet Test'], '2026-10-02T14:00:00.000Z']);
  C.eq('… and the Annual counts them at the start of the year', ufrStartRow(), ['4', '2.05']);
  C.eq('… with nothing set for it, it is refused by name', E.S.setYearStartUfr('ff').message, 'No start of the year is set for Full Fund, so there is nothing to keep the unfunded list with. Set the start of the year first.');
  C.eq('no error on the page with no start, then one', errs(E.t), []);

  // ============================================================================ §102 the math review (13 Dec 2026): month by month
  // agrees with Results. A second plan: the year end above, plus Nightjar Kit obligated on a USN budget in Dec 500, Petrel Pads
  // obligated with no date 200, and Godwit Fit obligated in Nov 2027, after the window, 100 ($K, O&M FY27). By hand: O&M's plan at
  // year end 8,800, all obligated; the months Oct to Sep hold 8,500 (1,200 Oct, 1,700 + 500 Dec, 600 Jan, 1,500 May, 3,000 Jul);
  // the 300 with no date or after September is in no month, and September's to date counts it, so it ends at 8,800 as Results.
  {
    const USN = 'USN O&M- Tessa USN CV Discretionary';
    const NOW2 = NOW.concat([r('K11', 'Nightjar Kit', PP, '', 'Kit', '2026-12-05', 500, AE, USN), r('K12', 'Petrel Pads', PP, '', 'Pads', '', 200, AE), r('K13', 'Godwit Fit', PP, '', 'Fit', '2027-11-02', 100, AE)]);
    const G = await boot(pageHtml({})), GS = G.S;
    const gimp = async (files, at) => { GS.applyImport(await GS.parseFiles(files, { now: at })); await settle(60); };
    const split2 = rows => [{ name: 'om.csv', data: csv(rows.filter(x => x.Budget !== FF)) }, { name: 'ff.csv', data: csv(rows.filter(x => x.Budget === FF)) }];
    await gimp(split2(START), '2026-10-02T13:00:00.000Z');
    GS.setYearStart('om', 'current', '2026-10-02T15:00:00.000Z');
    await gimp(split2(NOW2), '2027-10-02T13:00:00.000Z');
    const RG = GS.monthRecordOf(GS.state.history);
    const yOf = () => GS.annualOf(GS.ptpOf(GS.yearStartPulls(), GS.state.pulls.current, GS.state.settings, GS.getView(), 10), { ap: 'om', record: RG, ufrStart: {}, ufrNow: [] });
    const Z = yOf(), zm = ym => Z.months.find(m => m.ym === ym);
    C.eq('§102 the second plan: Results’ O&M plan at year end and obligated are 8,800 each (as worked out by hand)', [Z.results.total.now, Z.results.total.obligated], [K(8800), K(8800)]);
    C.eq('… obligated with no date or after September, in no month: 300', Z.undated, K(300));
    C.eq('… August’s to date is the months’ alone: 8,500', zm('2027-08').toDate, K(8500));
    C.eq('… September’s to date counts the 300 too, and ends where Results does: 8,800 (it was 8,500)', [zm('2027-09').toDate, zm('2027-09').toDate === Z.results.total.obligated], [K(8800), true]);
    C.eq('… September’s plan at month end is the record’s, all switches on: 8,800, so 100%, not estimated', [zm('2027-09').approved, zm('2027-09').pct, zm('2027-09').est, Z.byView], [K(8800), 1, false, false]);
    C.eq('… and Obligated in month is still the month’s own: September 0', zm('2027-09').inMonth, 0);
    // USAF switched off: only Nightjar Kit (USN, 500, obligated in December) is counted. The record keeps every service (8,800),
    // so it cannot be the base: each month is measured against the plan at year end as the switches leave it, 500, marked *
    const v = JSON.parse(JSON.stringify(GS.getView())); v.svc = Object.assign({}, v.svc, { USAF: false }); GS.setView(v);
    const Zo = yOf(), zo = ym => Zo.months.find(m => m.ym === ym);
    C.eq('§102 USAF off: Results counts Nightjar Kit alone, 500 planned and obligated', [Zo.results.total.now, Zo.results.total.obligated, Zo.results.total.pct], [K(500), K(500), 1]);
    C.eq('… months are measured against the plan as the switches leave it: September 500 of 500, 100% (it read 500 of 8,800)', [zo('2027-09').toDate, zo('2027-09').pct, zo('2027-09').est], [K(500), 1, true]);
    C.eq('… November 0 of 500, December 500 of 500', [zo('2026-11').pct, zo('2026-12').pct], [0, 1]);
    C.eq('… no month shows the record’s plan, every one is marked *, and byView says why', [Zo.byView, Zo.months.every(m => m.approved === null), Zo.months.filter(m => m.closed).every(m => m.est)], [true, true, true]);
    C.eq('… September’s to date equals Results with the switch off too', zo('2027-09').toDate, Zo.results.total.obligated);
    // the page says both
    await G.click(G.doc.querySelector('#uiNav [data-v="outlook"]'));
    await G.click(G.doc.querySelector('[data-act=olmode][data-m=annual]'));
    await G.pick('#uiAnAp', '=om');
    const note = () => txt([...G.main().querySelectorAll('#uiAnSecMon ~ p.olnote')][0]);
    C.chk('§102 the page, USAF off: the note says why every month is marked *', /Some services or lanes are switched off, and the import record keeps every service and both lanes: each month’s % is of the plan at year end as the switches leave it, and Plan at month end is not shown\./.test(note()), note());
    v.svc.USAF = true; GS.setView(v); await settle(60);
    await G.pick('#uiAnAp', '=om');
    C.chk('… every switch on: no such line, and September’s to date names the 300 with no date', !/switched off/.test(note()) && /Obligated to date in Sep 2027 also counts 0\.30 obligated with no date or dated after it, so it ends where Results does\./.test(note()), note());
    C.eq('… September’s row on the page: to date 8,800', cents([...G.main().querySelectorAll('#uiAnMon tbody tr')].find(tr => tr.getAttribute('data-ym') === '2027-09').querySelectorAll('td')[3]), K(8800));
    C.eq('no error on the second plan’s page', errs(G.t), []);
  }
  // §102 mid-year: the same plan imported with Data through February 2027. Closed: Oct to Feb, 4,000 dated in them (1,200 Oct,
  // 1,700 + 500 Dec, 600 Jan). Ibis Overhaul (May, 1,500) and Heron Spares (Jul, 3,000) are marked Actual Execution yet dated in
  // months not yet closed; with the 300 above, 4,800 is in no closed month. February's to date counts it: 8,800, as Results.
  {
    const H = await boot(pageHtml({})), HS = H.S;
    const himp = async (files, at) => { HS.applyImport(await HS.parseFiles(files, { now: at })); await settle(60); };
    const USN = 'USN O&M- Tessa USN CV Discretionary';
    const NOW2 = NOW.concat([r('K11', 'Nightjar Kit', PP, '', 'Kit', '2026-12-05', 500, AE, USN), r('K12', 'Petrel Pads', PP, '', 'Pads', '', 200, AE), r('K13', 'Godwit Fit', PP, '', 'Fit', '2027-11-02', 100, AE)]);
    const split2 = rows => [{ name: 'om.csv', data: csv(rows.filter(x => x.Budget !== FF)) }, { name: 'ff.csv', data: csv(rows.filter(x => x.Budget === FF)) }];
    await himp(split2(START), '2026-10-02T13:00:00.000Z');
    HS.setYearStart('om', 'current', '2026-10-02T15:00:00.000Z');
    await himp(split2(NOW2), '2027-03-02T13:00:00.000Z');
    C.eq('§102 mid-year: Data through is February 2027', HS.state.settings.asOf, '2027-02');
    const Zm = HS.annualOf(HS.ptpOf(HS.yearStartPulls(), HS.state.pulls.current, HS.state.settings, HS.getView(), 10), { ap: 'om', record: HS.monthRecordOf(HS.state.history), ufrStart: {}, ufrNow: [] });
    const zz = ym => Zm.months.find(m => m.ym === ym);
    C.eq('… obligated in no closed month: 4,800 (1,500 May, 3,000 Jul, 300 with no date or after September)', Zm.undated, K(4800));
    C.eq('… January’s to date 4,000; February’s 8,800, as Results; March is not closed', [zz('2027-01').toDate, zz('2027-02').toDate, Zm.results.total.obligated, zz('2027-03').toDate], [K(4000), K(8800), K(8800), null]);
    C.eq('no error on the mid-year plan', errs(H.t), []);
  }
} catch (e) {
  C.chk('the run finished', false, (e && e.stack) || String(e));
}
C.done();
process.exit(process.exitCode || 0);
