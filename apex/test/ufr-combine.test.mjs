// A Mandatory plan event and the UFR tracker's line for the same requirement, combined into one line (CONTRACT §67). Brad,
// 2 Dec 2026: "Can we consolidate into one UFR line? How do we handle a slight change in the Plan Event/Requirement Title
// name?"; the tracker shows the shortfall beyond Mandatory, so the two are ADDED. Invented data; every expectation is written
// out by hand from the rows below.
//
//   node apex/test/ufr-combine.test.mjs
process.env.TZ = 'America/New_York';
import { loadTool, pageHtml, checks } from './harness.mjs';

const C = checks('ufr-combine');
const J = x => JSON.stringify(x);
const settle = (ms = 40) => new Promise(res => setTimeout(res, ms));
const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description', 'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC',
  'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code', 'IPT', 'Spares WBS', 'Quantity', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];   // CONTRACT §2, restated
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => q(o[h])).join(','))).join('\n');
const NA = 'Not Allocated', AV = 'Air Vehicle (AV)', PP = 'Propulsion (PP)';
const B = { disc: 'USAF O&M- Tessa Base Discretionary', mUsaf: 'USAF O&M- Tessa Base Mandatory', mStovl: 'USN STOVL O&M Tessa Mandatory', mAfrc: 'USAF AFRC O&M Tessa Mandatory' };
const row = (ccar, Title, Budget, pe, Date, Amount, PMO) => ({ FY: 2027, 'CCaR No': ccar, Title, Budget, 'Plan Event': pe, Date, Amount, Alloc: NA, PMO });
// THE PULL, O&M FY2027 ($K):
//   K1 Tessa A  "Lot 2 Engine Repair"   USAF Mandatory 4,000; USAF Discretionary 3,000      PP
//   K2 Tessa B  "Phase II Overhaul"     STOVL Mandatory 2,000                               AV
//   K2 Tessa B  "Option Year Spares"    USAF Mandatory 500                                  AV
//   K3 Tessa C  "Kit"                   AFRC Mandatory 800                                  AV
//   Mandatory in all: 4 plan events, $7,300K.
const OM = [row('K1', 'Tessa A', B.mUsaf, 'Lot 2 Engine Repair', '2026-12-01', '4000000', PP), row('K1', 'Tessa A', B.disc, 'Lot 2 Engine Repair', '2026-12-01', '3000000', PP),
  row('K2', 'Tessa B', B.mStovl, 'Phase II Overhaul', '2027-01-01', '2000000', AV), row('K2', 'Tessa B', B.mUsaf, 'Option Year Spares', '2027-02-01', '500000', AV),
  row('K3', 'Tessa C', B.mAfrc, 'Kit', '2027-03-01', '800000', AV)];
// THE UFR TRACKER, O&M FY2027 ($K):
//   1 Engine Depot Repair - Lot 2   K1 PP  USAF 6,000 ANG 1,000   -> one tracker line and one Mandatory plan event on K1: combined,
//                                                                     though the titles differ: USAF 10,000, ANG 1,000 = 11,000
//   2 Overhaul, Phase II            K2 AV  USAF 1,500             -> "Phase II Overhaul" is the same words: combined, STOVL 2,000 = 3,500
//   3 Simulator Upgrade             K2 AV  USAF 700               -> K2's other plan event, "Option Year Spares", matches neither title:
//                                                                     a pair to confirm with the first line it is nearest (none share a word)
//   4 Depot tooling                 K9 AV  USAF 900               -> no Mandatory plan event
//   Tracker in all $10,100K; with Mandatory $17,400K.
const K = k => k * 100000;
const tl = (rank, title, pmo, ccar, c) => ({ ap: 'om', fy: 2027, sheet: 'O&M', row: 9 + rank, rank: String(rank), title, pmo, ccar, cents: c.map(K), total: K(c.reduce((a, b) => a + b, 0)), status: 'Unfunded', exec: rank === 1 ? 'Yes' : '', sfcb: '' });
const TRK = { ok: true, fy: 2027, name: 'UFR FY27.xlsx', unit: 1000, tabs: [], notes: [], ignored: [], lines: [
  tl(1, 'Engine Depot Repair - Lot 2', 'PP', 'K1', [6000, 1000, 0, 0, 0, 0, 0]), tl(2, 'Overhaul, Phase II', 'AV', 'K2', [1500, 0, 0, 0, 0, 0, 0]),
  tl(3, 'Simulator Upgrade', 'AV', 'K2', [700, 0, 0, 0, 0, 0, 0]), tl(4, 'Depot tooling', 'AV', 'K9', [900, 0, 0, 0, 0, 0, 0])] };
const MODS = ['util', 'xlsx-read', 'import', 'engine', 'publish', 'pdf', 'xlsx-write', 'store'];
const NOW = '2026-11-09T12:00:00.000Z';
const errs = t => t.errors.filter(e => !/^Not implemented: (Window's scrollTo\(\) method|HTMLInputElement\.prototype\.click|HTMLCanvasElement)/.test(String(e)));
const lines = W => W.ufr[2027].lines;
const byT = (W, t) => lines(W).find(l => l.title === t);
const sumAll = W => lines(W).reduce((a, l) => a + l.total, 0);

try {
  // ============================================================================ the combining
  const t = loadTool({ modules: MODS }), SP = t.SP;
  SP.storeInit();
  SP.applyImport(await SP.parseFiles([{ name: 'om.csv', data: csv(OM) }], { now: NOW }));
  SP.setSettings({ asOf: '2026-10' });
  const M = SP.buildModel(SP.state.pulls.current, SP.state.settings, SP.defaultView(), null);
  const keep = J(TRK);
  const W = SP.ufrWithMandatory({ 2027: TRK }, M);
  C.eq('combined: K1 on its record alone (titles differ), K2’s "Phase II Overhaul" by its words', J(W.combined.map(x => [x.ccar, x.title, x.n])), J([['K1', 'Engine Depot Repair - Lot 2', 1], ['K2', 'Overhaul, Phase II', 1]]));
  const a = byT(W, 'Engine Depot Repair - Lot 2');
  C.eq('K1: one line, the tracker’s title, rank, status and Exec ready?, each service the two added', J([a.rank, a.status, a.exec, a.cents, a.total, a.both, !!a.mand]),
    J(['1', 'Unfunded', 'Yes', [K(10000), K(1000), 0, 0, 0, 0, 0], K(11000), true, false]));
  C.eq('… and it keeps what each part was', J([a.trk.total, a.mandTotal, a.mandCents, a.parts.map(p => [p.title, p.total])]), J([K(7000), K(4000), [K(4000), 0, 0, 0, 0, 0, 0], [['Lot 2 Engine Repair', K(4000)]]]));
  C.eq('K2 "Overhaul, Phase II" takes "Phase II Overhaul" (word order and punctuation aside): USAF 1,500 + STOVL 2,000', J([byT(W, 'Overhaul, Phase II').cents, byT(W, 'Overhaul, Phase II').total]), J([[K(1500), 0, 0, K(2000), 0, 0, 0], K(3500)]));
  C.eq('K2’s other plan event is a pair to confirm, not combined', J(W.pairs.map(x => [x.ccar, x.trk, x.mand])), J([['K2', 'Overhaul, Phase II', 'Option Year Spares']]));
  C.eq('every line, in order: the tracker’s four, then the Mandatory plan events not combined, numbered after them', J(lines(W).map(l => [l.rank, l.title, !!l.mand, !!l.both, !!(l.pend && l.pend.length)])),
    J([['1', 'Engine Depot Repair - Lot 2', false, true, false], ['2', 'Overhaul, Phase II', false, true, true], ['3', 'Simulator Upgrade', false, false, false], ['4', 'Depot tooling', false, false, false],
      ['5', 'Option Year Spares', true, false, true], ['6', 'Kit', true, false, false]]));
  C.eq('nothing counted twice and nothing lost: the lines add to the tracker’s 10,100 and the Mandatory 7,300; n and cents are every Mandatory plan event', J([sumAll(W), W.n, W.cents, W.overlap]), J([K(17400), 4, K(7300), []]));
  C.chk('the tracker’s own list is not changed', J(TRK) === keep);
  const kY = W.pairs[0].key, kK1 = SP.ufrPairKey('om', 2027, 'K1', 'Lot 2 Engine Repair', 'Engine Depot Repair - Lot 2');
  const Wy = SP.ufrWithMandatory({ 2027: TRK }, M, null, { [kY]: 'y' });
  C.eq('Combine on the pair: "Option Year Spares" joins "Overhaul, Phase II" (1,500 + 2,000 + 500), no pair left, the total unchanged',
    J([byT(Wy, 'Overhaul, Phase II').total, byT(Wy, 'Overhaul, Phase II').parts.map(p => p.title), Wy.pairs, !!byT(Wy, 'Option Year Spares'), sumAll(Wy)]), J([K(4000), ['Phase II Overhaul', 'Option Year Spares'], [], false, K(17400)]));
  const Wn = SP.ufrWithMandatory({ 2027: TRK }, M, null, { [kY]: 'n', [kK1]: 'n' });
  C.eq('Keep separate: kept apart and said, the Mandatory line stays its own, even on a record with one of each (K1); on K2 the plan event is then offered with the record’s other tracker line',
    J([Wn.pairs.map(x => [x.ccar, x.trk, x.mand]), Wn.apart.map(x => [x.ccar, x.trk, x.mand]).sort(), Wn.combined.map(x => x.ccar), byT(Wn, 'Engine Depot Repair - Lot 2').total, !!byT(Wn, 'Lot 2 Engine Repair').mand, sumAll(Wn)]),
    J([[['K2', 'Simulator Upgrade', 'Option Year Spares']], [['K1', 'Engine Depot Repair - Lot 2', 'Lot 2 Engine Repair'], ['K2', 'Overhaul, Phase II', 'Option Year Spares']], ['K2'], K(7000), true, K(17400)]));
  const nos = SP.ufrWithMandatory({ 2027: Object.assign({}, TRK, { lines: TRK.lines.map(l => Object.assign({}, l, { ccar: '' })) }) }, M);
  C.eq('a tracker line with no CCaR record is never paired', J([nos.combined, nos.pairs]), J([[], []]));
  C.eq('the title words: case, spacing, punctuation and order aside', [SP.ufrTitleWords('Overhaul,  Phase-II'), SP.ufrTitleWords('phase ii OVERHAUL')], ['ii overhaul phase', 'ii overhaul phase']);

  // ============================================================================ the ranking
  const R = { 'om|2027': [{ k: 'k1\u0001engine depot repair - lot 2', c: 'K1', t: 'Engine Depot Repair - Lot 2' }, { k: 'k2\u0001phase ii overhaul', c: 'K2', t: 'Phase II Overhaul', m: 1 },
    { k: 'k7\u0001gone line', c: 'K7', t: 'Gone line' }] };
  const X = SP.ufrRanked(W.ufr, R);
  C.chk('a Mandatory plan event ranked before it was combined is not flagged as gone; a line truly gone still is',
    !X.flags.some(f => /Phase II Overhaul/.test(f)) && X.flags.some(f => /Gone line/.test(f)) && X.groups['om|2027'].gone === 1, J(X.flags));

  // ============================================================================ the Unfunded page's figures
  const V0 = SP.defaultView(), F = { pmo: null, status: null };
  const U = SP.ufrView(M, V0, W.ufr, {}, SP.state.settings, F);
  const ua = U.lines.find(l => l.title === 'Engine Depot Repair - Lot 2');
  C.eq('the view: K1 at 11,000 with its Mandatory part 4,000 and its status read with + Mandatory; the total 17,400; the Mandatory tile counts all four plan events, two combined',
    J([ua.sum, ua.mandSum, ua.statusOut, U.total.sum, U.tiles.mand]), J([K(11000), K(4000), 'Unfunded + Mandatory', K(17400), { sum: K(7300), n: 4, combined: 2 }]));
  const V1 = SP.defaultView(); V1.lane.mand = false;
  const Uo = SP.ufrView(M, V1, W.ufr, {}, SP.state.settings, F);
  C.eq('the Filter’s Mandatory lane off: each combined line is the tracker’s alone, the Mandatory lines are off, the tile counts the four taken off',
    J([Uo.lines.map(l => [l.title, l.sum, !!l.both]), Uo.total.sum, Uo.tiles.mand]),
    J([[['Engine Depot Repair - Lot 2', K(7000), false], ['Overhaul, Phase II', K(1500), false], ['Simulator Upgrade', K(700), false], ['Depot tooling', K(900), false]], K(10100), { sum: 0, n: 0, hidden: 4 }]));
  C.eq('Show Mandatory: the lines that carry Mandatory money, combined ones too; Show UFR tracker: the tracker’s four',
    J([SP.ufrView(M, V0, W.ufr, {}, SP.state.settings, Object.assign({}, F, { kind: 'mand' })).lines.map(l => l.title), SP.ufrView(M, V0, W.ufr, {}, SP.state.settings, Object.assign({}, F, { kind: 'trk' })).lines.map(l => l.title)]),
    J([['Engine Depot Repair - Lot 2', 'Overhaul, Phase II', 'Option Year Spares', 'Kit'], ['Engine Depot Repair - Lot 2', 'Overhaul, Phase II', 'Simulator Upgrade', 'Depot tooling']]));

  // ============================================================================ the Discretionary PDF
  const Vd = SP.defaultView(); Vd.lane.mand = false;
  const Md = SP.buildModel(SP.state.pulls.current, SP.state.settings, Vd, null);
  const pdfSum = WW => SP.publishData(Md, WW.ufr, {}, { settings: SP.state.settings }).docs.filter(d => d.kind === 'ap').flatMap(d => d.ufr).reduce((n, l) => n + l.total, 0);
  C.eq('the Discretionary PDF’s unfunded list is the same money combined or kept apart', [pdfSum(W), pdfSum(Wn)], [K(17400), K(17400)]);
  const Dk1 = SP.publishData(Md, W.ufr, {}, { settings: SP.state.settings }).docs.filter(d => d.kind === 'ap').flatMap(d => d.ufr).find(l => l.ccar === 'K1');
  C.eq('… and its K1 line is the one combined line', J([Dk1.title, Dk1.total, Dk1.both]), J(['Engine Depot Repair - Lot 2', K(11000), true]));

  // ============================================================================ the store
  C.chk('an answer is kept, marks the plan unsaved, the same again changes nothing, and a bad one is refused',
    SP.setUfrPair(kY, 'y') === true && SP.setUfrPair(kY, 'y') === false && SP.state.ufrPairs[kY] === 'y' && SP.isDirty() && SP.setUfrPair(kY, 'maybe') === false);
  const saved = SP.savedHtml();
  C.chk('answering nothing takes it out of the plan', SP.setUfrPair(kY, '') === true && SP.state.ufrPairs === undefined);
  t.close();
  const t2 = loadTool({ html: saved }); t2.SP.storeInit();
  C.chk('a saved plan opens with its answers', t2.SP.state.ufrPairs && t2.SP.state.ufrPairs[kY] === 'y');
  t2.close();
  const bad = loadTool({ html: saved.replace('"ufrPairs":{', '"ufrPairs":{"x":"maybe",') }); bad.SP.storeInit();
  C.chk('a saved plan whose answers are not yes or no is not opened as a plan', bad.SP.state.ufrPairs === undefined && !Object.keys(bad.SP.state.pulls.current).length);
  bad.close();

  // ============================================================================ on the page
  const A = loadTool({ html: pageHtml({}) }), Wd = A.window, doc = Wd.document, S = A.SP;
  for (let i = 0; i < 200 && !doc.getElementById('uiMain'); i++) await settle(5);
  const main = () => doc.getElementById('uiMain');
  const click = async el => { el.dispatchEvent(new Wd.MouseEvent('click', { bubbles: true })); await settle(); };
  S.applyImport(await S.parseFiles([{ name: 'om.csv', data: csv(OM) }], { now: NOW }));
  S.setSettings({ asOf: '2026-10' });
  S.setUfr(TRK, '2026-11-10T12:00:00.000Z'); S.setUfrMandatory(true);
  await settle(60);
  await click(doc.querySelector('#uiNav [data-v="ufr"]'));
  const rowOf = t0 => [...main().querySelectorAll('#uiUfrT tbody tr[data-ufr]')].find(tr => tr.querySelector('.tg').textContent === t0);
  const r1 = rowOf('Engine Depot Repair - Lot 2');
  C.eq('the combined line: marked, the Mandatory plan event named under its title, the split under its total, its status with + Mandatory',
    J([r1.classList.contains('uboth'), r1.querySelector('.ubn').textContent, r1.querySelector('.utot').textContent, r1.querySelector('.ubtag').textContent, !!rowOf('Lot 2 Engine Repair')]),
    J([true, '+ Mandatory “Lot 2 Engine Repair”', '11,000tracker 7,000 · Mand 4,000', '+ Mandatory', false]));
  C.eq('the card: what was combined, and the pair to confirm with its two answers', J([main().querySelector('#uiUfrComb').textContent, [...main().querySelectorAll('#uiUfrPairs li button')].map(b => b.textContent)]),
    J(['Engine Depot Repair - Lot 2 (K1) · Overhaul, Phase II (K2). Each is one line below.', ['Combine', 'Keep separate']]));
  C.chk('the old "check it is not counted twice" list is gone', !main().querySelector('#uiUfrMandChk') && !/counted twice/.test(main().textContent));
  await click(main().querySelector('#uiUfrPairs button.upy'));
  C.chk('Combine pressed: the pair is gone, "Option Year Spares" is in "Overhaul, Phase II" (4,000), and the answer is kept',
    !main().querySelector('#uiUfrPairs') && !rowOf('Option Year Spares') && rowOf('Overhaul, Phase II').querySelector('.utot').textContent.startsWith('4,000')
      && S.state.ufrPairs && Object.values(S.state.ufrPairs).join() === 'y' && /Combined into one line/.test(doc.querySelector('.msg').textContent), doc.querySelector('.msg').textContent);
  await click(main().querySelector('#uiUfrT tr.uboth .tg'));
  C.chk('a combined line opened says what it is made of', /One line for the tracker’s shortfall and Mandatory funding not received: the tracker’s \$7,000K beyond Mandatory, plus “Lot 2 Engine Repair” \$4,000K/.test(main().querySelector('tr.udetail').textContent), main().querySelector('tr.udetail').textContent);
  C.eq('no script error', J(errs(A)), '[]');
  A.close();
} catch (e) { C.chk('ran without throwing', false, e && e.stack); }
C.done();
