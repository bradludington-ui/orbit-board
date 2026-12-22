// Money on a service APEX does not know (CONTRACT §121; Brad, 22 Dec 2026: "Go on test"). A pull row whose Budget names no
// service is read as "Service not identified". The SRRB list and CR Cash Needs put its money in their last place, after the six
// services, and never under one of the six (pb_svcAt, written once in item 223; no test pull held such a row before). Invented
// data; every expectation is written out by hand from the rows below.
//
//   node apex/test/unknown-svc.test.mjs
process.env.TZ = 'America/New_York';
import { loadTool, checks } from './harness.mjs';

const C = checks('unknown-svc');
const J = x => JSON.stringify(x);
const H = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description', 'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC',
  'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code', 'IPT', 'Spares WBS', 'SRRB', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => [H.join(',')].concat(rows.map(o => H.map(h => q(o[h])).join(','))).join('\n');
const AV = 'Air Vehicle (AV)';
const row = (ccar, Title, Budget, pe, Date, k) => ({ FY: 2027, 'CCaR No': ccar, Title, Budget, 'Plan Event': pe, Date, Amount: String(k * 1000), Alloc: 'Forecast', PMO: AV, SRRB: 'Yes' });
const K = k => k * 100000;   // $K in cents
// THE PULL (O&M FY2027, every row marked SRRB Yes, every row forecast):
//   K1 Lark Repair   USAF O&M- Tessa Base Discretionary   "Depot Work"  20 Dec 2026  $100K   <- USAF, the first service
//   K2 Wren Overhaul O&M- Tessa Base Discretionary        "Field Reps"  10 Jan 2027  $250K   <- names no service
//   K3 Kite Spares   USAF ANG O&M Tessa Discretionary     "Depot Work"  15 Jan 2027   $40K   <- ANG
const OM = [row('K1', 'Lark Repair', 'USAF O&M- Tessa Base Discretionary', 'Depot Work', '2026-12-20', 100),
  row('K2', 'Wren Overhaul', 'O&M- Tessa Base Discretionary', 'Field Reps', '2027-01-10', 250),
  row('K3', 'Kite Spares', 'USAF ANG O&M Tessa Discretionary', 'Depot Work', '2027-01-15', 40)];

try {
  const t = loadTool({ modules: ['util', 'xlsx-read', 'import', 'engine', 'publish', 'pdf', 'xlsx-write', 'export', 'store'] }), SP = t.SP;
  SP.storeInit();
  SP.applyImport(await SP.parseFiles([{ name: 'om.csv', data: csv(OM) }], { now: '2026-11-09T12:00:00.000Z' }));
  SP.setSettings({ asOf: '2026-10' });
  const M = SP.buildModel(SP.state.pulls.current, SP.state.settings, SP.defaultView(), null);
  const rows = M.blocks.flatMap(b => b.rows.map(r => [r.d.ccar, r.d.svc, r.cents]));
  C.eq('(the pull: three rows, the one whose Budget names no service read as Service not identified)', J(rows.sort()),
    J([['K1', 'USAF', K(100)], ['K2', 'Service not identified', K(250)], ['K3', 'USAF ANG', K(40)]].sort()));

  // SRRB: the six services, then No service, which holds the unknown money alone
  const V = SP.srrbView(M, SP.state.pulls.current, SP.defaultView(), {});
  C.eq('§121 SRRB: the six services, then No service, shown because a marked row has none', J(V.svc.map(s => s.label)), J(['USAF', 'ANG', 'AFRC', 'STOVL', 'USMC CV', 'USN CV', 'No service']));
  C.eq('§121 SRRB: Field Reps’ $250K is under No service, and USAF holds only Depot Work’s own', J(V.lines.map(l => [l.title, l.amt, l.sum])),
    J([['Depot Work', [K(100), K(40), 0, 0, 0, 0, 0], K(140)], ['Field Reps', [0, 0, 0, 0, 0, 0, K(250)], K(250)]]));

  // CR Cash Needs: a service group a place, the unknown one last, its own requirement in it alone
  const R = SP.crView(M, { start: '2026-12-01', end: '2027-01-31' });
  const om = R.aps.find(a => a.ap === 'om');
  C.chk('(CR: O&M is drawn for the window)', !!om && R.ok !== false, J(R.why || null));
  C.eq('§121 CR: USAF, ANG, then No service last, each with its own requirement and figure', J(om.svcs.map(s => [s.label, s.lines.map(l => l.title), s.sum])),
    J([['USAF', ['Lark Repair'], K(100)], ['ANG', ['Kite Spares'], K(40)], ['No service', ['Wren Overhaul'], K(250)]]));
  C.eq('§121 CR: the appropriation’s total counts the unknown money once', om.sum, K(390));
  C.eq('(no error)', J(t.errors.filter(e => !/^Not implemented/.test(String(e)))), '[]');
} catch (e) {
  C.chk('(the test ran to its end)', false, String(e && e.stack || e));
}
C.done();
