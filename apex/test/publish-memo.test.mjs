// The publish figures are worked out once for what they read (CONTRACT §112, item 196). SP.publishData keeps its last answers
// beside the model they came from, under everything else it reads. A wrong answer kept is a wrong figure, so each input is
// changed in turn here and the answer must move with it, to exactly what a model built afresh (which nothing has been kept
// for) gives for the same inputs. Invented data; nothing here is read back from the code under test but the answers compared.
//
//   node apex/test/publish-memo.test.mjs
process.env.TZ = 'America/New_York';
import { loadTool, checks } from './harness.mjs';

const C = checks('publish-memo');
const J = x => JSON.stringify(x);
const NOW = '2026-11-09T12:00:00.000Z';
const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description',
  'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC', 'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code',
  'IPT', 'Spares WBS', 'Quantity', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => q(o[h])).join(','))).join('\n');
const AV = 'Air Vehicle (AV)', PP = 'Propulsion (PP)', USAF = 'USAF O&M- Tessa Base Discretionary', SPR = 'USAF APN Spares Tessa Base Initial';
const row = (FY, ccar, Title, Budget, pe, Date, Amount, PMO) => ({ FY, 'CCaR No': ccar, Title, Budget, 'Plan Event': pe, Date, Amount, Alloc: 'Not Allocated', PMO });
const OM = [row(2027, 'TS0002', 'Tessa B', USAF, 'T2a', '2026-10-20', '5000000', AV), row(2027, 'TS0007', 'Garnet Rework', USAF, 'T7', '2026-12-01', '700000', PP),
  row(2028, 'TS0008', 'Opal Kit', USAF, 'T8', '2027-11-01', '900000', PP)];
const SP_ROWS = [row(2027, 'TS0005', 'Tessa E', SPR, 'T5', '2027-06-01', '1000000', PP)];
const uline = (rank, title, pmo, ccar, k) => ({ ap: 'om', fy: 2027, sheet: 'O&M', row: 10 + rank, rank: String(rank), title, pmo, ccar, cents: [k * 1e5, 0, 0, 0, 0, 0, 0], total: k * 1e5, status: 'Unfunded', exec: '', sfcb: '' });
const UFR = () => ({ 2027: { ok: true, fy: 2027, name: 'UFR FY27.xlsx', unit: 1000, tabs: [], notes: [], ignored: [], lines: [uline(1, 'Tessa B', 'AV', 'TS0002', 300), uline(2, 'New thing', 'PP', 'TS0099', 400)] } });

try {
  const t = loadTool({ modules: ['util', 'xlsx-read', 'import', 'engine', 'publish', 'pdf', 'xlsx-write', 'store'] });
  const SP = t.SP;
  SP.storeInit();
  SP.applyImport(await SP.parseFiles([{ name: 'om.csv', data: csv(OM) }, { name: 'sp.csv', data: csv(SP_ROWS) }], { now: NOW }));
  SP.setSettings({ asOf: '2026-10' });
  const model = () => SP.buildModel(SP.state.pulls.current, SP.state.settings, SP.defaultView(), null);
  const set = () => JSON.parse(JSON.stringify(SP.state.settings));
  const M = model();
  C.chk('CONTROL: two models built from one plan are two objects', M !== model());
  const base = [UFR(), { desc: { ts0002: 'Repair of the B' } }, { settings: set() }];
  const D1 = SP.publishData(M, ...base);
  C.chk('CONTROL: the figures hold the unfunded lines and the plan', D1 && D1.ufrLines === 2 && D1.docs.length > 0, J(D1 && [D1.ufrLines, D1.docs.length]));
  // asked again with the same inputs (new objects, the same text): the answer kept
  const D2 = SP.publishData(M, UFR(), { desc: { ts0002: 'Repair of the B' } }, { settings: set() });
  C.chk('asked again for the same inputs, the answer is the one kept (not worked out again)', D2 === D1);
  C.eq('and it is what a model built afresh gives', J(D2), J(SP.publishData(model(), ...base)));
  // each input changed in turn: the answer moves, to what a fresh model gives for that input, and is not the one kept
  const cases = [
    ['an unfunded line\'s amount', () => { const u = UFR(); u[2027].lines[1] = uline(2, 'New thing', 'PP', 'TS0099', 450); return [u, base[1], base[2]]; }],
    ['an unfunded line taken off', () => { const u = UFR(); u[2027].lines.pop(); return [u, base[1], base[2]]; }],
    ['no unfunded list', () => [null, base[1], base[2]]],
    ['a description', () => [UFR(), { desc: { ts0002: 'Repair of the B, lot 2' } }, base[2]]],
    ['the years asked for', () => [UFR(), base[1], { fys: [2027], settings: set() }]],
    ['the settings (FY2027 O&M left out)', () => [UFR(), base[1], { settings: Object.assign(set(), { leftOut: ['om|2027'] }) }]],
  ];
  // each on a model of its own, its first answer kept just before, so the one kept for the old inputs is there to be given wrongly
  for (const [what, mk] of cases) {
    const Mi = model(), Di = SP.publishData(Mi, UFR(), base[1], { settings: set() });
    const D = SP.publishData(Mi, ...mk()), fresh = SP.publishData(model(), ...mk());
    C.chk(what + ': CONTROL: the first answer is kept', SP.publishData(Mi, UFR(), base[1], { settings: set() }) === Di);
    C.chk(what + ': changed, the figures move', J(D) !== J(Di), what);
    C.eq(what + ': and are exactly what a fresh model gives', J(D), J(fresh));
    C.chk(what + ': the one kept for the old inputs is not given', D !== Di);
  }
  // the plan changed: a new model (as every change builds one) is worked out afresh, never given the old model's answer
  const Ma = model(), Da = SP.publishData(Ma, ...base);
  SP.applyImport(await SP.parseFiles([{ name: 'om.csv', data: csv(OM.concat([row(2027, 'TS0011', 'Jade Run', USAF, 'T11', '2027-01-10', '250000', AV)])) }, { name: 'sp.csv', data: csv(SP_ROWS) }], { now: '2026-12-09T12:00:00.000Z' }));
  const M2 = model(), D3 = SP.publishData(M2, ...base);
  C.chk('the plan changed (a new pull): its new model\'s figures are not the ones kept for the old', D3 !== Da && J(D3) !== J(Da));
  C.chk('CONTROL: the new pull adds a record', J(D3.records).includes('Jade Run') && !J(Da.records).includes('Jade Run'));
  C.chk('asked again, the new model\'s answer is the one kept for it', SP.publishData(M2, UFR(), base[1], { settings: base[2].settings }) === D3);
  // four answers are kept a model at most: a fifth set of inputs pushes the oldest out, and it is worked out again to the same figures
  const M3 = model(), D4 = SP.publishData(M3, ...base);
  const many = [1, 2, 3, 4].map(k => SP.publishData(M3, UFR(), { desc: { ts0002: 'v' + k } }, { settings: set() }));
  C.chk('four more answers for one model: the first kept is worked out again (four kept at most), to the same figures',
    SP.publishData(M3, ...base) !== D4 && J(SP.publishData(M3, ...base)) === J(D4));
  C.chk('CONTROL: the four are four answers', new Set(many).size === 4);
  C.eq('nothing was written to the plan by asking', J(Object.keys(SP.state).includes('publishMemo')), J(false));
  // a cell with nothing to unescape is read as it is (§112's second part): the reader's answer is unchanged
  const xr = t.window.eval('typeof xr_unesc === "function" ? [xr_unesc("plain text"), xr_unesc("A &amp;lt; B &amp;amp; &#65;&#x42; &quot;q&quot;"), xr_unesc(null), xr_unesc(12), xr_unesc("&lt;b&gt;")] : null');
  C.eq('the workbook reader: plain text as it is; escaped text decoded once, &amp; last; an escape at the very start', J(xr), J(['plain text', 'A &lt; B &amp; AB "q"', '', '12', '<b>']));
} catch (e) {
  C.chk('the test ran', false, String((e && e.stack) || e).slice(0, 400));
}
C.done();
