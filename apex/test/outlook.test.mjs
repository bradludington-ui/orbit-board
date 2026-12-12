// The Monthly Outlook (CONTRACT §90). Brad, 11 Dec 2026: "In my view, not the published view, I need to be able to view and print
// on one page, a 30-60-90 day outlook. I need to be able to print this monthly. It needs to show that data and then my key
// execution metrics"; of the sample: "Add top 5 unfunded and expiring money; include prior years"; and "Top 5 per appropriation,
// yes, next three months, Print only". Invented data; every figure below is written out by hand from the rows. That it prints on
// one sheet is measured in Chromium by test/outlook-print.test.mjs. Laid out again in CONTRACT §91 (Brad, 11 Dec 2026: "For the
// one pager let's do the following"; "Let's expand to five requirements for the 30, 60, 90 day section"; "For number 3 there
// will not be OPN unfundeds"): five tiles, five requirements a month and no Late list, O&M, Full Fund and Initial Spares
// unfunded only, a bar over each of the two lists, expiring money beside the charts, no import dates on the printed line.
//
//   node apex/test/outlook.test.mjs
process.env.TZ = 'America/New_York';
import { loadTool, pageHtml, checks } from './harness.mjs';

const C = checks('outlook');
const J = x => JSON.stringify(x);
const settle = (ms = 40) => new Promise(res => setTimeout(res, ms));
const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description', 'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC',
  'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code', 'IPT', 'Spares WBS', 'Quantity', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];   // CONTRACT §2, restated
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => q(o[h])).join(','))).join('\n');
const NA = 'Not Allocated', EX = 'Actual Execution is allocated', AV = 'Air Vehicle (AV)', PP = 'Propulsion (PP)';
const B = { usaf: 'USAF O&M- Tessa Base Discretionary', ang: 'USAF ANG O&M Tessa' };
const row = (FY, ccar, Title, Budget, pe, Date, Amount, Alloc, PMO) => ({ FY, 'CCaR No': ccar, Title, Budget, 'Plan Event': pe, Date, Amount, Alloc, PMO });
const K = k => String(k * 1000);
// THE PULL, O&M, Data through Nov 2026 (execution year FY2027; the windows are Dec 2026, Jan 2027 and Feb 2027), $K:
//   FY2027 (O&M's first year: its last year to obligate, expiring 30 Sep 2027)
//     K1 Alpha Bundle   AV  5,000 Oct 2026 awarded; 2,000 Dec 2026
//     K2 Bravo Kit      AV  1,500 Nov 2026, not awarded: Late
//     K3 Charlie Pool   PP  12,000 Jan 2027
//     K4 Delta Lift     PP  3,000 Dec 2026; 1,000 Feb 2027
//     K5 Echo Gear      PP  800 Dec 2026
//     K6 Foxtrot Pad    AV  600 Dec 2026
//     K7 Golf Rig       AV  400 Mar 2027 (in no window)
//     K8 Hotel Bay      AV  700 Oct 2027 (after 30 Sep: not planned before the money expires)
//     Approved (the CCaR plan) 27,000; obligated 5,000; unobligated 22,000
//   FY2026 (O&M's second year: expired)
//     K9 India Deck     AV  2,500 Oct 2025 awarded; 1,000 Dec 2026     Approved 3,500, obligated 2,500, unobligated 1,000
// Windows: Dec 2026 = Delta 3,000, Alpha 2,000, India 1,000, Echo 800, Foxtrot 600 = 7,400 (5); listed: the three largest, and
// none more (§91: five a month). Jan 2027 = Charlie 12,000. Feb 2027 = Delta 1,000. Late = Bravo 1,500.
// FY2027's Obligation % by month (as its slide block plans it: actual through Nov, then each month's plan added; the late
// 1,500 in its own month, November): Dec (5,000 + 1,500 + 6,400) / 27,000 = 47.78%; Jan + 12,000 = 92.22%; Feb + 1,000 =
// 95.93%; against om1's goal, 25.00, 33.33 and 41.67. FY2026: Dec (2,500 + 1,000) / 3,500 = 100.00% against om2's 100.
// Executed against plan to date: the events dated through Nov 2026, Alpha 5,000 + India 2,500 awarded of those and Bravo
// 1,500: 7,500 of 9,000 = 83.33%. Planned, next 90 days: 7,400 + 12,000 + 1,000 = 20,400 across 6 requirements.
// Expiring: FY2027, unobligated 22,000, planned by 30 Sep 2027 2,000 + 1,500 + 12,000 + 3,000 + 1,000 + 800 + 600 + 400
// = 21,300, not planned 700. Expired: FY2026, 1,000 unobligated.
const OM = [
  row(2027, 'K1', 'Alpha Bundle', B.usaf, 'Base award', '2026-10-05', K(5000), EX, AV), row(2027, 'K1', 'Alpha Bundle', B.usaf, 'Option', '2026-12-10', K(2000), NA, AV),
  row(2027, 'K2', 'Bravo Kit', B.ang, 'Kit buy', '2026-11-15', K(1500), NA, AV),
  row(2027, 'K3', 'Charlie Pool', B.usaf, 'Pool award', '2027-01-20', K(12000), NA, PP),
  row(2027, 'K4', 'Delta Lift', B.usaf, 'Lift one', '2026-12-01', K(3000), NA, PP), row(2027, 'K4', 'Delta Lift', B.usaf, 'Lift two', '2027-02-01', K(1000), NA, PP),
  row(2027, 'K5', 'Echo Gear', B.usaf, 'Gear', '2026-12-15', K(800), NA, PP),
  row(2027, 'K6', 'Foxtrot Pad', B.ang, 'Pad', '2026-12-20', K(600), NA, AV),
  row(2027, 'K7', 'Golf Rig', B.usaf, 'Rig', '2027-03-03', K(400), NA, AV),
  row(2027, 'K8', 'Hotel Bay', B.usaf, 'Bay', '2027-10-05', K(700), NA, AV),
  row(2026, 'K9', 'India Deck', B.usaf, 'Deck', '2025-10-20', K(2500), EX, AV), row(2026, 'K9', 'India Deck', B.usaf, 'Deck two', '2026-12-05', K(1000), NA, AV)];
// THE UFR TRACKERS, O&M: FY2027's six lines, written out of rank order, and FY2028's, which the outlook (FY2027) does not list
const tl = (rank, title, pmo, ccar, usaf, fy = 2027) => ({ ap: 'om', fy, sheet: 'O&M', row: 9 + rank, rank: String(rank), title, pmo, ccar, cents: [usaf * 100000, 0, 0, 0, 0, 0, 0], total: usaf * 100000, status: 'Unfunded', exec: '', sfcb: '' });
const TRK = { ok: true, fy: 2027, name: 'UFR FY27.xlsx', unit: 1000, tabs: [], notes: [], ignored: [], lines: [
  tl(3, 'Unf Three', 'AV', 'U3', 300), tl(1, 'Unf One', 'PP', 'U1', 100), tl(6, 'Unf Six', 'AV', 'U6', 600), tl(2, 'Unf Two', 'AV', 'U2', 200),
  tl(5, 'Unf Five', 'PP', 'U5', 500), tl(4, 'Unf Four', 'AV', 'U4', 400),
  // §91 an OPN line of the same year: the outlook lists no OPN unfunded ("Just keep it to the other three appropriations")
  Object.assign(tl(1, 'Opn Gap Line', 'AV', 'U7', 700), { ap: 'opn', sheet: 'OPN' })] };
const TRK28 = { ok: true, fy: 2028, name: 'UFR FY28.xlsx', unit: 1000, tabs: [], notes: [], ignored: [], lines: [tl(1, 'Next Year Gap', 'AV', 'U9', 9000, 2028)] };
const NOW = '2026-12-02T12:00:00.000Z';
const wait = async T => { for (let i = 0; i < 200 && !T.window.document.getElementById('uiMain'); i++) await settle(5); };
const M$ = k => (k / 1000).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');   // $K written by hand as the page's $M

try {
  const A = loadTool({ html: pageHtml({}) }), Wd = A.window, doc = Wd.document, S = A.SP;
  await wait(A);
  const main = () => doc.getElementById('uiMain');
  const click = async el => { if (!el) throw new Error('nothing to press'); el.dispatchEvent(new Wd.MouseEvent('click', { bubbles: true })); await settle(); };
  const txt = el => (el || {}).textContent ? el.textContent.replace(/\s+/g, ' ').trim() : '';

  const navB = () => [...doc.querySelectorAll('#uiNav [data-v]')].map(b => b.getAttribute('data-v'));
  S.applyImport(await S.parseFiles([{ name: 'om.csv', data: csv(OM) }], { now: NOW }));
  S.setSettings({ asOf: '2026-11' });
  S.setUfr(TRK, '2026-12-02T13:00:00.000Z');
  S.setUfr(TRK28, '2026-12-02T13:00:00.000Z');
  await settle(60);
  const nb = navB();
  C.chk('the menu lists the Monthly Outlook under Briefing, right after Summary', nb.indexOf('outlook') === nb.indexOf('summary') + 1 && nb.indexOf('summary') >= 0, J(nb));
  C.eq('… named Monthly Outlook', txt(doc.querySelector('#uiNav [data-v="outlook"]')), 'Monthly Outlook');
  const sum0 = J(Wd.eval('ui_model()').summary);

  await click(doc.querySelector('#uiNav [data-v="outlook"]'));
  C.chk('it opens: its title, under the portfolio’s name (§95), and its own sheet', txt(main().querySelector('h2.oltitle')) === 'F-35 Sustainment Portfolio · Monthly Outlook: 30, 60 and 90 days' && /\bol\b/.test(main().className), txt(main().querySelector('h2.oltitle')));
  C.chk('the bar names Data through and the three months', /Data through Nov-2026 · 30 days: Dec 2026 · 60 days: Jan 2027 · 90 days: Feb 2027 · \$M/.test(txt(doc.getElementById('uiOlWhen'))), txt(doc.getElementById('uiOlWhen')));

  // the tiles
  const tile = k => txt(main().querySelector('.tile[data-tile="' + k + '"] .tv'));
  const tileS = k => txt(main().querySelector('.tile[data-tile="' + k + '"] .ts'));
  C.eq('Obligated: 5,000 + 2,500', tile('obligated'), M$(7500));
  C.chk('… of 30,500 Approved', tileS('obligated').includes(M$(30500) + ' Approved'), tileS('obligated'));
  C.eq('Executed against plan to date: 7,500 of 9,000', tile('todate'), '83.33%');
  C.chk('… its words', tileS('todate').includes(M$(7500) + ' awarded of ' + M$(9000)), tileS('todate'));
  C.eq('Late: Bravo’s 1,500', tile('late'), M$(1500));
  C.chk('… one requirement', /^1 requirement\b/.test(tileS('late')), tileS('late'));
  C.eq('Planned, next 90 days: 20,400', tile('next'), M$(20400));
  C.chk('… 6 requirements, Dec to Feb 2027', /^6 requirements, Dec to Feb 2027/.test(tileS('next')), tileS('next'));
  C.eq('Expiring 30 Sep: FY27’s unobligated 22,000', tile('expiring'), M$(22000));
  C.chk('… in one block', /in 1 block in its last year/.test(tileS('expiring')), tileS('expiring'));
  C.eq('§91 five tiles, the status tile gone (“Remove the Against the OSD Goal”)', J([...main().querySelectorAll('.oltiles > .tile')].map(t => t.getAttribute('data-tile'))),
    J(['obligated', 'todate', 'late', 'next', 'expiring']));

  // the table: a row a block, in the Summary's order
  const T = [...main().querySelectorAll('#uiOlT tbody tr')].map(tr => [...tr.children].map(x => txt(x)));
  C.eq('the table’s rows: O&M FY26, then FY27', J(T.map(r => r.slice(0, 2))), J([['O&M', 'FY26'], ['O&M', 'FY27']]));
  C.eq('FY26 (expired): Approved, Obligated, Obl % / goal now, Late; then each month: Planned, Obl % / goal', J(T[0].filter((x, i) => ![5, 9, 12, 15].includes(i))),
    J(['O&M', 'FY26', M$(3500), M$(2500), '71.43 / 100.00', '-', M$(1000), '100.00 / 100.00', '-', '100.00 / 100.00', '-', '100.00 / 100.00']));
  C.eq('FY27 (first year): Dec 6,400 (Delta, Alpha, Echo, Foxtrot), Jan 12,000, Feb 1,000, each month’s % against om1’s goal', J(T[1].filter((x, i) => ![5, 9, 12, 15].includes(i))),
    J(['O&M', 'FY27', M$(27000), M$(5000), '18.52 / 16.67', M$(1500), M$(6400), '47.78 / 25.00', M$(12000), '92.22 / 33.33', M$(1000), '95.93 / 41.67']));
  C.eq('… each month’s status', J([T[1][9], T[1][12], T[1][15]]), J(['On track', 'On track', 'On track']));
  const foot = [...main().querySelectorAll('#uiOlT tfoot tr.total > *')].map(x => txt(x));
  C.eq('TOTAL: Approved, Obligated, Obl %, Late and each month’s Planned', J([foot[1], foot[2], foot[3], foot[5], foot[6], foot[9], foot[12]]),
    J([M$(30500), M$(7500), '24.59', M$(1500), M$(7400), M$(12000), M$(1000)]));
  C.eq('the window headings', J([...main().querySelectorAll('#uiOlT th.olw')].map(x => txt(x))), J(['30 days · Dec 2026', '60 days · Jan 2027', '90 days · Feb 2027']));

  // §91 the two lists' bars
  C.chk('a bar over the planned awards, before the three months', txt(doc.getElementById('uiOlSecPlan')).startsWith('Planned awards: next 30, 60 and 90 days')
    && !!(doc.getElementById('uiOlSecPlan').compareDocumentPosition(doc.getElementById('uiOlHappen')) & Wd.Node.DOCUMENT_POSITION_FOLLOWING), txt(doc.getElementById('uiOlSecPlan')));
  C.chk('a bar over the unfunded, naming FY27', /^Unfunded: top 5 of each appropriation.*FY27/.test(txt(doc.getElementById('uiOlSecUfr'))), txt(doc.getElementById('uiOlSecUfr')));
  // what has to happen: five largest a month, the rest added up
  const box = ym => main().querySelector('#uiOlHappen section[data-ym="' + ym + '"]');
  const lines = el => [...el.querySelectorAll('table.olli tr')].map(tr => [...tr.children].map(x => txt(x)));
  C.eq('Dec 2026: 7,400 across 5 requirements', txt(box('2026-12').querySelector('h4 span')), M$(7400) + ' · 5 requirements');
  C.eq('… all five, largest first, no “and N more”', J(lines(box('2026-12'))), J([
    ['Delta Lift', 'PP', 'O&M FY27', M$(3000)], ['Alpha Bundle', 'AV', 'O&M FY27', M$(2000)], ['India Deck', 'AV', 'O&M FY26', M$(1000)],
    ['Echo Gear', 'PP', 'O&M FY27', M$(800)], ['Foxtrot Pad', 'AV', 'O&M FY27', M$(600)]]));
  C.eq('three month boxes side by side, nothing else in their row', J([...doc.querySelectorAll('#uiOlHappen > *')].map(x => x.getAttribute('data-ym'))), J(['2026-12', '2027-01', '2027-02']));
  C.eq('Jan 2027: Charlie alone', J(lines(box('2027-01'))), J([['Charlie Pool', 'PP', 'O&M FY27', M$(12000)]]));
  C.eq('Feb 2027: Delta’s second event', J(lines(box('2027-02'))), J([['Delta Lift', 'PP', 'O&M FY27', M$(1000)]]));
  C.chk('§91 no Late list (Late stays a tile and a column)', !doc.getElementById('uiOlLate') && !/Late: planned, not awarded/.test(txt(main())));

  // the top 5 unfunded, in the ranking, FY2027 only
  const ug = main().querySelector('#uiOlUfr .olug[data-ap="om"]');
  C.chk('the unfunded box lists O&M', !!ug);
  C.eq('… its 6 FY27 lines, 2,100 in all (FY28’s list is not counted)', txt(ug && ug.querySelector('h4 span')), M$(2100) + ' · 6 lines');
  C.eq('§91 no OPN group, its line listed nowhere', J([[...main().querySelectorAll('#uiOlUfr .olug')].map(g => g.getAttribute('data-ap')), /Opn Gap Line/.test(txt(main()))]), J([['om'], false]));
  C.eq('… the top 5 in rank order', J(ug ? lines(ug).map(r => r.slice(0, 2)) : []), J([['1', 'Unf One'], ['2', 'Unf Two'], ['3', 'Unf Three'], ['4', 'Unf Four'], ['5', 'Unf Five']]));

  // expiring and expired, beside the charts (§91 "D")
  C.chk('expiring money is the last box in the charts’ row', !!doc.getElementById('uiOlExp') && doc.getElementById('uiOlExp').parentElement === doc.getElementById('uiOlCharts')
    && doc.getElementById('uiOlCharts').lastElementChild === doc.getElementById('uiOlExp'));
  C.eq('Expiring: FY27, 22,000 unobligated, 21,300 planned by 30 Sep, 700 not', J(lines(doc.getElementById('uiOlExp')).filter(r => r[0] !== 'Block')), J([['O&M FY27', M$(22000), M$(21300), M$(700)]]));
  C.chk('Expired: FY26, 1,000 unobligated, named apart', /Expired, no longer to be obligated: O&M FY26 1\.00 unobligated/.test(txt(doc.getElementById('uiOlExpd'))), txt(doc.getElementById('uiOlExpd')));

  // §93 ONE PMO (Brad, 12 Dec 2026: "can we add a feature to filter by PMO?"; "always to All PMOs to start"; "reflection of just
  // that PMO"; "only reflect what's allocated to that PMO"). Written out by hand from the rows above, office by office:
  //   AV  FY2027 Alpha 5,000 awarded + 2,000 Dec, Bravo 1,500 late, Foxtrot 600 Dec, Golf 400 Mar, Hotel 700 Oct 2027:
  //            Approved 10,200, obligated 5,000, 49.02%; Dec planned 2,600, its plan (5,000 + 1,500 + 2,600) / 10,200 = 89.22%
  //       FY2026 India 2,500 awarded + 1,000 Dec: Approved 3,500, obligated 2,500
  //       tiles: obligated 7,500 of 13,700; to date 7,500 of 9,000; late 1,500 (1); next 90 days Dec 3,600 (Alpha, India,
  //       Foxtrot) = 3 requirements; expiring FY2027 5,200 unobligated, 4,500 planned by 30 Sep (2,000 + 1,500 + 600 + 400), 700 not
  //       unfunded: Unf Two, Three, Four, Six = 1,500 in 4 lines
  //   PP  FY2027 Charlie 12,000 Jan, Delta 3,000 Dec + 1,000 Feb, Echo 800 Dec: Approved 16,800, obligated 0; nothing to date;
  //       no late; next 90 days 3,800 + 12,000 + 1,000 = 16,800 (3 requirements); expiring 16,800, all planned; no FY2026
  //       unfunded: Unf One, Five = 600 in 2 lines
  // The two offices add to the whole page's 30,500 Approved, and differ from each other and from it in every figure checked.
  const pmoSel = () => doc.getElementById('uiOlPmo');
  C.eq('the PMO picker: All PMOs, then each office', J([...(pmoSel() || { options: [] }).options].map(o => o.textContent)), J(['All PMOs', AV, PP]));
  C.eq('… opening on All PMOs', (pmoSel() || {}).value, '*');
  const pickPmo = async label => { const sl = pmoSel(); sl.value = [...sl.options].find(o => o.textContent === label).value; sl.dispatchEvent(new Wd.Event('change', { bubbles: true })); await settle(); };
  await pickPmo(AV);
  C.eq('AV: the title names the portfolio and the office', txt(main().querySelector('h2.oltitle')), 'F-35 Sustainment Portfolio · AV · Monthly Outlook: 30, 60 and 90 days');
  C.eq('AV: the tiles', J(['obligated', 'todate', 'late', 'next', 'expiring'].map(tile)), J([M$(7500), '83.33%', M$(1500), M$(3600), M$(5200)]));
  C.chk('AV: … of 13,700 Approved; 3 requirements in the next 90 days', tileS('obligated').includes(M$(13700) + ' Approved') && /^3 requirements,/.test(tileS('next')), tileS('obligated') + ' | ' + tileS('next'));
  const TA = [...main().querySelectorAll('#uiOlT tbody tr')].map(tr => [...tr.children].map(x => txt(x)));
  C.eq('AV: the table, its own blocks: FY26 and FY27', J(TA.map(r => r.slice(0, 2))), J([['O&M', 'FY26'], ['O&M', 'FY27']]));
  C.eq('AV: FY27’s Approved, Obligated, Obl % / goal now, Late, Dec’s Planned and Obl % against the appropriation’s goal', J([TA[1][2], TA[1][3], TA[1][4], TA[1][6], TA[1][7], TA[1][8]]),
    J([M$(10200), M$(5000), '49.02 / 16.67', M$(1500), M$(2600), '89.22 / 25.00']));
  C.eq('AV: Dec lists its own three', J(lines(box('2026-12')).map(r => r[0])), J(['Alpha Bundle', 'India Deck', 'Foxtrot Pad']));
  C.chk('AV: Jan and Feb have nothing planned', /Nothing planned/.test(txt(box('2027-01'))) && /Nothing planned/.test(txt(box('2027-02'))));
  const ugA = main().querySelector('#uiOlUfr .olug[data-ap="om"]');
  C.eq('AV: its unfunded lines alone, in the ranking', J([txt(ugA && ugA.querySelector('h4 span')), ugA ? lines(ugA).map(r => r.slice(0, 2)) : []]),
    J([M$(1500) + ' · 4 lines', [['2', 'Unf Two'], ['3', 'Unf Three'], ['4', 'Unf Four'], ['6', 'Unf Six']]]));
  C.chk('AV: the unfunded bar names the office', /^Unfunded: top 5 of each appropriation, AV/.test(txt(doc.getElementById('uiOlSecUfr'))), txt(doc.getElementById('uiOlSecUfr')));
  C.eq('AV: expiring, its own money', J(lines(doc.getElementById('uiOlExp')).filter(r => r[0] !== 'Block')), J([['O&M FY27', M$(5200), M$(4500), M$(700)]]));
  const avChart = Wd.eval('SP.overviewOf(SP.outlookPmoModel(ui_model(), ' + J(Wd.eval('ui_model()').pmos.find(p => p.label === 'Air Vehicle (AV)').key) + '), ui_model().E).charts');
  C.eq('AV: its own burn-up (FY27, Dec’s plan 89.22%) against the appropriation’s goal', J(avChart.map(c => [c.fy, Math.round(c.months[2].v * 10000) / 100, Math.round(c.months[2].goal * 10000) / 100])), J([[2027, 89.22, 25]]));
  C.eq('AV: the page draws that chart, one of it', main().querySelectorAll('#uiOlCharts figure.olc').length, 1);
  await pickPmo(PP);
  C.eq('PP: the title', txt(main().querySelector('h2.oltitle')), 'F-35 Sustainment Portfolio · PP · Monthly Outlook: 30, 60 and 90 days');
  C.eq('PP: the tiles (nothing to date: —)', J(['obligated', 'todate', 'late', 'next', 'expiring'].map(tile)), J([M$(0), '—', M$(0), M$(16800), M$(16800)]));
  C.eq('PP: the table, FY27 alone', J([...main().querySelectorAll('#uiOlT tbody tr')].map(tr => txt(tr.children[1]) + ' ' + txt(tr.children[2]))), J(['FY27 ' + M$(16800)]));
  C.eq('PP: the months: Delta and Echo; Charlie; Delta', J(['2026-12', '2027-01', '2027-02'].map(ym => lines(box(ym)).map(r => r[0]))), J([['Delta Lift', 'Echo Gear'], ['Charlie Pool'], ['Delta Lift']]));
  const ugP = main().querySelector('#uiOlUfr .olug[data-ap="om"]');
  C.eq('PP: its unfunded lines', J(ugP ? lines(ugP).map(r => r.slice(0, 2)) : []), J([['1', 'Unf One'], ['5', 'Unf Five']]));
  C.chk('PP: no expired block (FY26 is AV’s)', !doc.getElementById('uiOlExpd'));
  // the two offices are the page, split: Approved adds up, and the Summary is untouched
  const Mw = Wd.eval('ui_model()'), keys = Mw.pmos.map(p => p.key);
  const sumA = keys.reduce((n, k) => n + S.outlookPmoModel(Mw, k).summary.total.approved, 0);
  C.eq('AV and PP’s Approved add to the whole page’s 30,500', sumA, Mw.summary.total.approved);
  C.eq('… and the model is not changed by reading an office', J(Wd.eval('ui_model()').summary), sum0);
  C.chk('a PMO the model does not have is null', S.outlookPmoModel(Mw, 'no such office') === null);
  // the printed line under it says nothing new; the title names the office on paper (the bar with the picker is not printed)
  C.chk('the picker sits in the bar that is not printed', !!pmoSel() && !!pmoSel().closest('.olbar'));
  // back to All, then away and back: All PMOs each time the page is opened ("always to All PMOs to start")
  await click(doc.querySelector('#uiNav [data-v="summary"]'));
  await click(doc.querySelector('#uiNav [data-v="outlook"]'));
  C.eq('opened again: All PMOs, the whole page', J([(pmoSel() || {}).value, txt(main().querySelector('h2.oltitle')), tile('obligated')]), J(['*', 'F-35 Sustainment Portfolio · Monthly Outlook: 30, 60 and 90 days', M$(7500)]));

  // the model the page draws (the same figures, held where a picture or a test reads them)
  const X = S.outlookOf(Wd.eval('ui_model()'), S.requirementsOf(Wd.eval('ui_model()')));
  C.eq('the model: the windows’ cents and counts', J(X.windows.map(w => [w.ym, w.cents, w.n, w.top.length, w.restN, w.restC])),
    J([['2026-12', 740000000, 5, 5, 0, 0], ['2027-01', 1200000000, 1, 1, 0, 0], ['2027-02', 100000000, 1, 1, 0, 0]]));
  C.eq('… to date', J(X.tiles.toDate), J({ awarded: 750000000, due: 900000000, pct: 750000000 / 900000000 }));
  C.eq('… expiring and expired', J([X.expiring.map(x => [x.fy, x.unobligated, x.toAward, x.noPlan]), X.expired.map(x => [x.fy, x.unobligated])]),
    J([[[2027, 2200000000, 2130000000, 70000000]], [[2026, 100000000]]]));
  C.eq('… five listed a month and five unfunded', J([S.OUTLOOK_LIST, S.OUTLOOK_TOP]), J([5, 5]));
  C.chk('… and no status count', !('status' in X.tiles), J(Object.keys(X.tiles)));

  // §91 the printed line: Data through, no import dates on this page; every other page keeps them
  const ph = () => (doc.getElementById('uiPrintHead') || {}).textContent || '';
  C.chk('the outlook’s printed line: Data through Nov-2026, no import dates', /^APEX FY27 · Data through Nov-2026 · /.test(ph()) && !/imported/.test(ph()), ph());
  await click(doc.querySelector('#uiNav [data-v="summary"]'));
  C.chk('… the Summary’s printed line still names them', /Data through Nov-2026/.test(ph()) && /imported/.test(ph()), ph());
  await click(doc.querySelector('#uiNav [data-v="outlook"]'));

  // Print: the browser's own print window, nothing else
  let printed = 0; Wd.print = () => { printed++; };
  const btns = [...main().querySelectorAll('button')].filter(b => !b.closest('#uiFilters,.filters,.fbar') && b.compareDocumentPosition(main().querySelector('h2.oltitle')) & Wd.Node.DOCUMENT_POSITION_PRECEDING);
  C.eq('below the Show bar, its one button is Print, the bar’s primary', J(btns.map(b => [b.textContent, b.className])), J([['Print', 'primary']]));
  await click(doc.getElementById('uiOlPrint'));
  C.eq('Print opens the print window once', printed, 1);
  Wd.print = () => { throw new Error('no printer'); };
  await click(doc.getElementById('uiOlPrint'));
  C.chk('… and says so when the browser cannot', /could not open its print window/.test(txt(doc.getElementById('uiMsg'))), txt(doc.getElementById('uiMsg')));
  C.eq('nothing on the page changed a figure', J(Wd.eval('ui_model()').summary), sum0);

  // with no unfunded list: said, not left blank; with only another year's, that year is named
  const A2 = loadTool({ html: pageHtml({}) }), d2 = A2.window.document; await wait(A2);
  A2.SP.applyImport(await A2.SP.parseFiles([{ name: 'om.csv', data: csv(OM) }], { now: NOW }));
  A2.SP.setSettings({ asOf: '2026-11' }); await settle(60);
  const open2 = async () => { d2.querySelector('#uiNav [data-v="outlook"]').dispatchEvent(new A2.window.MouseEvent('click', { bubbles: true })); await settle(60); };
  await open2();
  C.chk('no unfunded list loaded: the box says so', /No unfunded list is loaded\./.test(txt(d2.getElementById('uiOlUfr'))), txt(d2.getElementById('uiOlUfr')));
  A2.SP.setUfr(TRK28, '2026-12-02T13:00:00.000Z'); await settle(60); await open2();
  C.chk('only FY28’s list: no line for FY27, and the year it holds is named', /No unfunded line for FY27\. The unfunded list holds FY28; Rack & Stack ranks it there\./.test(txt(d2.getElementById('uiOlUfrNone'))), txt(d2.getElementById('uiOlUfr')));
  A2.close();

  // §95 IN THE PUBLISHED VIEW (Brad, 12 Dec 2026: "Let's make the Monthly Outlook available to all PMOs"; §90 had kept it out)
  const kept = { tiles: txt(main().querySelector('#uiOlTiles')), table: txt(doc.getElementById('uiOlT')), happen: txt(doc.getElementById('uiOlHappen')),
    ufr: txt(doc.getElementById('uiOlUfr')), exp: txt(doc.getElementById('uiOlExp')), charts: main().querySelectorAll('#uiOlCharts figure.olc').length };
  const vo = loadTool({ html: S.viewOnlyHtml('2026-12-03T13:00:00.000Z') }); await wait(vo);
  const vd = vo.window.document, vm = () => vd.getElementById('uiMain');
  const vnb = [...vd.querySelectorAll('#uiNav [data-v]')].map(b => b.getAttribute('data-v'));
  C.chk('a view-only copy lists the Monthly Outlook under Briefing, right after Summary', vnb.indexOf('outlook') === vnb.indexOf('summary') + 1 && vnb.indexOf('summary') >= 0, J(vnb));
  vd.querySelector('#uiNav [data-v="outlook"]').dispatchEvent(new vo.window.MouseEvent('click', { bubbles: true })); await settle(60);
  C.eq('… it opens there, under the same title', txt(vm().querySelector('h2.oltitle')), 'F-35 Sustainment Portfolio · Monthly Outlook: 30, 60 and 90 days');
  C.eq('… its figures the keeper’s, part by part', J({ tiles: txt(vm().querySelector('#uiOlTiles')), table: txt(vd.getElementById('uiOlT')), happen: txt(vd.getElementById('uiOlHappen')),
    ufr: txt(vd.getElementById('uiOlUfr')), exp: txt(vd.getElementById('uiOlExp')), charts: vm().querySelectorAll('#uiOlCharts figure.olc').length }), J(kept));
  C.chk('… with its Print and its PMO picker', !!vd.getElementById('uiOlPrint') && !!vd.getElementById('uiOlPmo'));
  const vs = vd.getElementById('uiOlPmo'); vs.value = [...vs.options].find(o => o.textContent === AV).value; vs.dispatchEvent(new vo.window.Event('change', { bubbles: true })); await settle(60);
  C.eq('… and the picker works there: AV', J([txt(vm().querySelector('h2.oltitle')), txt(vm().querySelector('.tile[data-tile="obligated"] .tv'))]), J(['F-35 Sustainment Portfolio · AV · Monthly Outlook: 30, 60 and 90 days', M$(7500)]));
  vo.close();
  A.close();
} catch (e) { C.fail('the run threw', String(e && e.stack || e)); }
C.done();
