// Settings › Unfunded list › Remove asks first (CONTRACT §39; review B10). One press took a year's unfunded list out of the
// plan, and only importing the tracker again brings it back. Now the question names the year, the tracker's file, its lines
// and their total as the tracker has them, and says what is kept (lines added by hand, ranks, changes made to its lines);
// Cancel changes nothing at all. Found on the way: a year left with only lines added by hand was listed as “unnamed file”,
// loaded on no day, with a Remove that did nothing; it now says what it holds, with no Remove. Every expectation is written
// out by hand from the tracker below. Invented data.
//
//   node apex/test/ufr-remove.test.mjs
process.env.TZ = 'America/New_York';
import { loadTool, pageHtml, checks } from './harness.mjs';

const C = checks('ufr-remove');
const J = x => JSON.stringify(x);
const settle = (ms = 40) => new Promise(res => setTimeout(res, ms));
const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description', 'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC',
  'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code', 'IPT', 'Spares WBS', 'Quantity', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];   // CONTRACT §2, restated
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => (o[h] === undefined ? '' : String(o[h]))).join(','))).join('\n');
const OM = [{ FY: 2027, 'CCaR No': 'K1', Title: 'Lark Repair', Budget: 'USAF O&M- Tessa Base Discretionary', 'Plan Event': 'Lot 1', Date: '2027-01-15', Amount: '1000000', Alloc: 'Not Allocated', PMO: 'Air Vehicle (AV)' }];
// THE UFR TRACKER, O&M FY2027, $K: 1 Depot tooling AV 900; 2 Field kits PP 500; 3 Test sets AV 300 (total $1,700,000.00);
// then a line added by hand on the page, Added kit AV 100
const K = k => k * 100000;
const tl = (rank, title, pmo, ccar, k) => ({ ap: 'om', fy: 2027, sheet: 'O&M', row: 9 + rank, rank: String(rank), title, pmo, ccar, cents: [K(k), 0, 0, 0, 0, 0, 0], total: K(k), status: 'Unfunded', exec: 'Yes', sfcb: '' });
const TRK = { ok: true, fy: 2027, name: 'UFR Tracker FY27.xlsx', unit: 1000, tabs: [{ sheet: 'O&M' }], notes: [], ignored: [],
  lines: [tl(1, 'Depot tooling', 'AV', 'TS9', 900), tl(2, 'Field kits', 'PP', 'TS8', 500), tl(3, 'Test sets', 'AV', 'TS7', 300)] };
const ASK = 'Remove the FY2027 unfunded list, “UFR Tracker FY27.xlsx”: its 3 lines, $1,700,000.00, as the tracker has them? Only importing the tracker again brings them back. '
  + 'Lines added by hand, ranks and changes made to its lines are kept.';

const tt = loadTool({ html: pageHtml({}) });
const W = tt.window, doc = W.document, SP = tt.SP;
const main = () => doc.getElementById('uiMain');
const click = el => el.dispatchEvent(new W.MouseEvent('click', { bubbles: true }));
const view = async v => { click(doc.querySelector('#uiNav [data-act=view][data-v="' + v + '"]')); await settle(); };
const ufrTitles = () => [...main().querySelectorAll('input[data-act=ufrrank]')].map(i => i.closest('tr').querySelector('th').textContent);
try {
  SP.applyImport(await SP.parseFiles([{ name: 'om.csv', data: csv(OM) }], { now: '2026-11-09T12:00:00.000Z' }));
  SP.setSettings({ asOf: '2026-10' });
  SP.setUfr(TRK, '2026-11-14T15:00:00.000Z');
  SP.ufrAddLine({ ap: 'om', fy: 2027, title: 'Added kit', ccar: 'TS6', pmo: 'AV', cents: [K(100), 0, 0, 0, 0, 0, 0] });
  await settle(80);
  // a rank given on the page: Field kits to 1
  await view('ufr');
  const fk = [...main().querySelectorAll('input[data-act=ufrrank]')].find(i => /Field kits/.test(i.closest('tr').querySelector('th').textContent));
  fk.value = '1'; fk.dispatchEvent(new W.Event('change', { bubbles: true })); await settle(80);
  C.chk('the page lists the tracker’s three lines and the added one, Field kits ranked first', /Field kits/.test(ufrTitles()[0] || '') && ufrTitles().length === 4 && ufrTitles().some(t => /Added kit/.test(t)), J(ufrTitles()));
  const rank0 = J(SP.state.ufrRank), edits0 = J(SP.state.ufrEdits);
  C.chk('… and the rank and the added line are in the plan', !!SP.state.ufrRank && Object.keys(SP.state.ufrRank).length > 0 && SP.state.ufrEdits.add.length === 1, rank0);

  // ---------------------------------------------------------------- Remove, then Cancel: nothing changes
  await view('settings');
  const asked = [];
  W.confirm = m => { asked.push(m); return false; };
  const state0 = J(SP.state), dirty0 = SP.isDirty(), msg0 = doc.getElementById('uiMsg').textContent;
  click(main().querySelector('button[data-act=ufrdel][data-fy="2027"]')); await settle();
  C.eq('Remove asks first, naming the year, the file, its lines and their total, and what is kept', asked, [ASK]);
  C.eq('Cancel: the plan is as it was, nothing is marked unsaved, and nothing is said', [J(SP.state) === state0, SP.isDirty() === dirty0, doc.getElementById('uiMsg').textContent === msg0], [true, true, true]);
  C.chk('… and Settings still lists the FY2027 list, with its Remove', /^FY2027: “UFR Tracker FY27\.xlsx”/.test(main().querySelector('#uiUfrList li').textContent) && !!main().querySelector('button[data-act=ufrdel][data-fy="2027"]'),
    main().querySelector('#uiUfrList').textContent);

  // ---------------------------------------------------------------- Remove, then OK: the tracker's lines go, the rest is kept
  W.confirm = m => { asked.push(m); return true; };
  click(main().querySelector('button[data-act=ufrdel][data-fy="2027"]')); await settle();
  C.eq('OK: asked again, the same question', asked, [ASK, ASK]);
  C.chk('… the tracker’s list is out of the plan, and Settings says the year holds only the line added by hand, with no Remove',
    !SP.state.ufr && main().querySelector('#uiUfrList').textContent.trim() === 'FY2027: no tracker loaded · 1 line added by hand · $100,000.00' && !main().querySelector('button[data-act=ufrdel]'),
    J([!!SP.state.ufr, main().querySelector('#uiUfrList').textContent]));
  C.eq('… and the message says so', doc.getElementById('uiMsg').textContent.trim(), 'The FY2027 unfunded list was removed. Required on FY2027 lines is Approved again.');
  C.eq('… the ranks and the changes made to its lines are kept, as the question said', [J(SP.state.ufrRank) === rank0, J(SP.state.ufrEdits) === edits0], [true, true]);
  await view('ufr');
  C.chk('… and the Unfunded page lists only the line added by hand', ufrTitles().length === 1 && /Added kit/.test(ufrTitles()[0]), J(ufrTitles()));
  C.eq('no script error', tt.errors.filter(e => !/^Not implemented/.test(String(e))), []);
} catch (e) {
  C.chk('the run stopped before the end: ' + String((e && e.stack) || e).split('\n').slice(0, 3).join(' | '), false);
} finally {
  tt.close();
}
C.done();
