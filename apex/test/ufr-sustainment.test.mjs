// A tracker line whose PMO is the word Sustainment is PSM's (CONTRACT §94). Brad, 12 Dec 2026: "anything that is listed as
// Sustainment for the PMO belongs to PSM"; "It's only affected by the UFR upload right now. Stick with the exact spelling. They
// should keep their sub PMO. APEX only". Invented data; every expectation is written by hand from the plan and lines below.
//
//   node apex/test/ufr-sustainment.test.mjs
process.env.TZ = 'America/New_York';
import { loadTool, checks } from './harness.mjs';

const C = checks('ufr-sustainment');
const J = x => JSON.stringify(x);
const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description', 'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC',
  'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code', 'IPT', 'Spares WBS', 'Quantity', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];   // CONTRACT §2, restated
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => q(o[h])).join(','))).join('\n');
const NA = 'Not Allocated', PSM = 'Product Support Management (PSM)', AV = 'Air Vehicle (AV)';
const BUD = 'USAF O&M- Tessa Base Discretionary';
const row = (ccar, Title, pe, Amount, PMO, sub) => ({ FY: 2027, 'CCaR No': ccar, Title, Budget: BUD, 'Plan Event': pe, Date: '2027-02-01', Amount, Alloc: NA, PMO, 'Sub-PMO': sub || '' });
// THE PULL, O&M FY2027:  TS1 "Tessa One" under PSM (Sub-PMO Kilo);  TS2 "Tessa Two" under AV
const OM = [row('TS1', 'Tessa One', 'Lot', '1000000', PSM, 'Kilo'), row('TS2', 'Tessa Two', 'Lot', '2000000', AV)];
// THE UNFUNDED LIST, O&M FY2027, $K, all USAF:
//   1 PSM line            PSM                  TS1   100   -> PSM (as before)
//   2 Sust, plan PSM      Sustainment          TS1   200   -> PSM, no note of a difference
//   3 Sust, plan AV       "  SUSTAINMENT "     TS2   300   -> PSM, and the note that the plan has TS2 under AV
//   4 Sust, no plan       sustainment          TS9   400   -> PSM, unfunded only
//   5 Another spelling    Sustainment Office   TS8   500   -> not PSM: today's rules (an office of its own)
//   6 Unknown office      Widgets              TS7   600   -> an office of its own
const K = k => k * 100000;
const tl = (rank, title, pmo, ccar, k) => ({ ap: 'om', fy: 2027, sheet: 'O&M', row: 9 + rank, rank: String(rank), title, pmo, ccar, cents: [K(k), 0, 0, 0, 0, 0, 0], total: K(k), status: 'Unfunded', exec: '', sfcb: '' });
const TRK = { ok: true, fy: 2027, name: 'UFR FY27.xlsx', unit: 1000, tabs: [], notes: [], ignored: [], lines: [
  tl(1, 'PSM line', 'PSM', 'TS1', 100), tl(2, 'Sust plan PSM', 'Sustainment', 'TS1', 200), tl(3, 'Sust plan AV', '  SUSTAINMENT ', 'TS2', 300),
  tl(4, 'Sust no plan', 'sustainment', 'TS9', 400), tl(5, 'Another spelling', 'Sustainment Office', 'TS8', 500), tl(6, 'Unknown office', 'Widgets', 'TS7', 600)] };
const MODS = ['util', 'xlsx-read', 'import', 'engine', 'publish', 'pdf', 'xlsx-write', 'store'];
const NOW = '2026-11-09T12:00:00.000Z';

try {
  const t = loadTool({ modules: MODS }), SP = t.SP;
  SP.storeInit();
  SP.applyImport(await SP.parseFiles([{ name: 'om.csv', data: csv(OM) }], { now: NOW }));
  C.chk('(the unfunded list is taken)', SP.setUfr(TRK, NOW) === true);
  const Mf = SP.buildModel(SP.state.pulls.current, SP.state.settings, SP.defaultView(), null);
  const psmKey = Mf.pmos.find(p => p.label === PSM).key, avKey = Mf.pmos.find(p => p.label === AV).key;
  C.chk('(the plan has PSM and AV, nothing else)', Mf.pmos.length === 2 && !!psmKey && !!avKey, J(Mf.pmos.map(p => p.label)));
  const V = SP.ufrView(Mf, SP.defaultView(), SP.state.ufr, {}, SP.state.settings, { pmo: null, ap: null, fy: null, status: null, kind: null, q: '' });
  const lines = V.groups.flatMap(g => g.lines);
  const by = title => lines.find(l => l.title === title) || {};
  C.eq('every line of the list is listed once', J(lines.map(l => l.title).sort()), J(TRK.lines.map(l => l.title).sort()));
  C.eq('the word Sustainment, in any case and with spaces around it, is PSM, as the line reading PSM is',
    J(['PSM line', 'Sust plan PSM', 'Sust plan AV', 'Sust no plan'].map(x => by(x).pmoKey)), J([psmKey, psmKey, psmKey, psmKey]));
  C.chk('… and named PSM', ['Sust plan PSM', 'Sust plan AV', 'Sust no plan'].every(x => by(x).pmoLabel === PSM), J(lines.map(l => [l.title, l.pmoLabel])));
  C.chk('another spelling is not PSM: it keeps today\'s rules, an office of its own', by('Another spelling').pmoKey !== psmKey && by('Another spelling').pmoLabel === 'Sustainment Office', J([by('Another spelling').pmoKey, by('Another spelling').pmoLabel]));
  C.chk('an office APEX does not know stays its own', by('Unknown office').pmoLabel === 'Widgets');
  C.eq('the PMO picker (the offices with a line): PSM and the two offices of their own, and no Sustainment', J(V.picks.pmos.map(p => p[1]).sort()), J([PSM, 'Sustainment Office', 'Widgets'].sort()));
  const Vp = SP.ufrView(Mf, SP.defaultView(), SP.state.ufr, {}, SP.state.settings, { pmo: psmKey, ap: null, fy: null, status: null, kind: null, q: '' });
  const pl = Vp.groups.flatMap(g => g.lines);
  C.eq('PSM picked: its four lines, $1,000K (100 + 200 + 300 + 400)', J([pl.map(l => l.title).sort(), pl.reduce((s, l) => s + l.total, 0)]), J([['PSM line', 'Sust no plan', 'Sust plan AV', 'Sust plan PSM'], K(1000)]));
  C.eq('the total is the list\'s, $2,100K: nothing added or lost', lines.reduce((s, l) => s + l.total, 0), K(2100));
  // the notes the upload's report carries
  const D = SP.publishData(Mf, SP.state.ufr, {}, { settings: SP.state.settings });
  const said = D.flags.filter(f => /Sustainment is PSM/.test(f));
  C.eq('it is said once, however many lines read Sustainment', said.length, 1);
  C.chk('… naming the word as the list wrote it and PSM', /“Sustainment” is read as Product Support Management \(PSM\)/.test(said[0] || ''), said[0]);
  C.chk('the line whose record the plan has under AV stays PSM\'s, and the note says the plan has it under AV',
    D.flags.some(f => /Sust plan AV/.test(f) && /the unfunded list says Product Support Management \(PSM\), the spend plan has that CCaR record under Air Vehicle \(AV\)/.test(f)), J(D.flags));
  C.chk('a Sustainment line whose record the plan has under PSM has no note of a difference', !D.flags.some(f => /Sust plan PSM/.test(f)), J(D.flags));
  // the record keeps its Sub-PMO: the spend plan's TS1 under PSM, read from the CCaR pull (the list has no Sub-PMO column)
  const reqs = SP.requirementsOf(Mf), r1 = reqs.find(r => r.ccar === 'TS1');
  C.eq('TS1, under PSM, keeps its Sub-PMO from the pull', J([r1.pmoKey, r1.sub]), J([psmKey, ['Kilo']]));
  // a saved plan opens the same way
  const saved = SP.savedHtml();
  t.close();
  const t2 = loadTool({ html: saved }), S2 = t2.SP;
  S2.storeInit();
  const M2 = S2.buildModel(S2.state.pulls.current, S2.state.settings, S2.defaultView(), null);
  const V2 = S2.ufrView(M2, S2.defaultView(), S2.state.ufr, {}, S2.state.settings, { pmo: null, ap: null, fy: null, status: null, kind: null, q: '' });
  C.eq('a saved plan opens with the same places', J(V2.groups.flatMap(g => g.lines).map(l => [l.title, l.pmoLabel]).sort()), J(lines.map(l => [l.title, l.pmoLabel]).sort()));
  t2.close();
} catch (e) { C.chk('no throw: ' + ((e && e.stack) || e), false); }
C.done();
