// Exec ready? and SFCB Action on the UFR tracker's own lines (CONTRACT §74). Brad, 3 Dec 2026: "I need to be able to adjust UFR
// imported item columns for Exec Ready? and SFCB action. Also make the a on Action capital". The keeper's working copy only, on
// the full list and in Rack & Stack; a pick sits on top of the imported tracker (§69's edit), so importing it again does not undo
// it. Invented data (the pull and tracker of ufr-edit.test.mjs); every expectation is written out by hand below.
//
//   node apex/test/ufr-status.test.mjs
process.env.TZ = 'America/New_York';
import { loadTool, pageHtml, checks } from './harness.mjs';

const C = checks('ufr-status');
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
  tl(3, 'Simulator Upgrade', 'AV', 'K2', [700, 0, 0, 0, 0, 0, 0]), tl(4, 'Depot tooling', 'AV', 'K9', [900, 0, 0, 0, 0, 0, 0]),
  Object.assign(tl(1, 'Echo Spares Kit', 'PP', 'K5', [0, 0, 0, 250, 0, 0, 0]), { ap: 'sp', sheet: 'Initial Spares' })] };
// O&M FY2027 with the Mandatory switch on (§67 combining), in the tracker's ranks, $K:
//   1 Engine Depot Repair - Lot 2   PP  tracker 7,000 + Mandatory 4,000 = 11,000   running 11,000
//   2 Overhaul, Phase II            AV  tracker 1,500 + Mandatory 2,000 =  3,500   running 14,500
//   3 Simulator Upgrade             AV  tracker   700                            running 15,200
//   4 Depot tooling                 AV  tracker   900                            running 16,100
//   5 Option Year Spares            AV  Mandatory 500 (a pair to confirm)        running 16,600
//   6 Kit                           AV  Mandatory 800                            running 17,400
//   tracker 10,100, Mandatory 7,300, total 17,400. In the spend plan (Approved, the Summary's): 4,000 + 3,000 + 2,000 + 500 + 800 = 10,300.
const NOW = '2026-11-09T12:00:00.000Z';
const errs = t => t.errors.filter(e => !/^Not implemented: (Window's scrollTo\(\) method|HTMLInputElement\.prototype\.click|HTMLCanvasElement)/.test(String(e)));
// THE STARTING LIST, O&M FY2027, Mandatory switch on ($K), after Depot tooling is moved to the top:
//   1 Depot tooling 900 · 2 Engine Depot Repair - Lot 2 11,000 (tracker 7,000 + Mandatory 4,000) · 3 Overhaul, Phase II 3,500
//   (tracker 1,500 + Mandatory 2,000) · 4 Simulator Upgrade 700 · 5 Option Year Spares 500 (Mandatory) · 6 Kit 800 (Mandatory)
//   tracker 10,100, Mandatory 7,300, total 17,400
const TRK2 = usaf => Object.assign({}, TRK, { lines: TRK.lines.map(l => l.title === 'Simulator Upgrade' ? Object.assign({}, l, { cents: [K(usaf), 0, 0, 0, 0, 0, 0], total: K(usaf) }) : l) });
const TRK3 = Object.assign({}, TRK, { lines: TRK.lines.filter(l => l.title !== 'Depot tooling') });


try {
  const A = loadTool({ html: pageHtml({}) }), Wd = A.window, doc = Wd.document, S = A.SP;
  for (let i = 0; i < 200 && !doc.getElementById('uiMain'); i++) await settle(5);
  const main = () => doc.getElementById('uiMain');
  const click = async el => { if (!el) throw new Error('nothing to press'); el.dispatchEvent(new Wd.MouseEvent('click', { bubbles: true })); await settle(); };
  const pick = async (sel, v) => { if (!sel) throw new Error('no picker'); sel.value = v; sel.dispatchEvent(new Wd.Event('change', { bubbles: true })); await settle(); };
  S.applyImport(await S.parseFiles([{ name: 'om.csv', data: csv(OM) }], { now: NOW }));
  S.setSettings({ asOf: '2026-10' });
  S.setUfr(TRK, '2026-11-10T12:00:00.000Z'); S.setUfrMandatory(true);
  await settle(60);
  await click(doc.querySelector('#uiNav [data-v="ufr"]'));
  // the full list: rows by title
  const frows = () => [...main().querySelectorAll('#uiUfrT tbody tr[data-ufr]')];
  const frow = t => frows().find(tr => tr.querySelector('.tg') && tr.querySelector('.tg').textContent === t);
  const cellOf = (tr, f) => tr.querySelector(f === 'exec' ? 'select.umx' : 'select.ums');
  const heads = () => [...main().querySelectorAll('#uiUfrT thead th')].map(th => th.textContent);
  C.chk('the full list heads its columns Exec ready? and SFCB Action, the A a capital', heads().includes('Exec ready?') && heads().includes('SFCB Action') && !heads().includes('SFCB action'), J(heads()));
  // every tracker line, combined or not, has both pickers, set to the tracker's own
  const trkTitles = ['Engine Depot Repair - Lot 2', 'Overhaul, Phase II', 'Simulator Upgrade', 'Depot tooling'];
  C.eq('every line from the tracker has both pickers, showing the tracker’s own: Exec ready? Yes on rank 1, blank elsewhere; SFCB Action blank',
    J(trkTitles.map(t => { const tr = frow(t); return tr ? [!!cellOf(tr, 'exec'), cellOf(tr, 'exec') && cellOf(tr, 'exec').value, !!cellOf(tr, 'sfcb'), cellOf(tr, 'sfcb') && cellOf(tr, 'sfcb').value] : null; })),
    J([[true, 'Yes', true, ''], [true, '', true, ''], [true, '', true, ''], [true, '', true, '']]));
  C.eq('SFCB Action offers the tracker’s four, as a Mandatory line’s does', J([...cellOf(frow('Depot tooling'), 'sfcb').options].map(o => o.textContent)), J(['—', 'Approved', 'Denied', 'Info Requested', 'Deferred']));
  // set two values on two tracker lines
  await pick(cellOf(frow('Depot tooling'), 'sfcb'), 'Approved');
  C.chk('SFCB Action Approved on Depot tooling: the list says so, and the message names the line', cellOf(frow('Depot tooling'), 'sfcb').value === 'Approved' && /SFCB Action for “Depot tooling” is “Approved”/.test(doc.body.textContent));
  await pick(cellOf(frow('Simulator Upgrade'), 'exec'), 'No');
  await pick(cellOf(frow('Engine Depot Repair - Lot 2'), 'exec'), 'No');
  const E = () => S.state.ufrEdits || {};
  const key = t => Object.keys(E().edit || {}).find(k => E().edit[k].title === t);
  C.eq('kept as the line’s edit, only the field changed; the title, CCaR, PMO and amounts are the tracker’s',
    J(['Depot tooling', 'Simulator Upgrade', 'Engine Depot Repair - Lot 2'].map(t => { const e = E().edit[key(t)] || {}; return [t, e.exec, e.sfcb, e.cents && e.cents[0] / 100000]; })),
    J([['Depot tooling', undefined, 'Approved', 900], ['Simulator Upgrade', 'No', undefined, 700], ['Engine Depot Repair - Lot 2', 'No', undefined, 6000]]));
  C.chk('the combined line keeps its Mandatory part and its total', frow('Engine Depot Repair - Lot 2').querySelector('.utot').firstChild.textContent === '11,000');
  C.chk('… and the change log says what changed', (E().log || []).some(x => /SFCB Action — → Approved/.test(x.said) && x.title === 'Depot tooling') && (E().log || []).some(x => /Exec ready\? Yes → No/.test(x.said)), J(E().log));
  C.chk('the page is unsaved', S.isDirty());
  // back to the tracker's own: the edit comes off
  await pick(cellOf(frow('Engine Depot Repair - Lot 2'), 'exec'), 'Yes');
  C.chk('Yes picked again on Engine Depot Repair: the tracker’s own, so its edit is taken off', !key('Engine Depot Repair - Lot 2') && cellOf(frow('Engine Depot Repair - Lot 2'), 'exec').value === 'Yes' && /the tracker’s own/.test(doc.body.textContent));
  // Rack & Stack: the same pickers, the same values
  await click(main().querySelector('#uiRsBtn'));
  const rrow = t => [...main().querySelectorAll('#uiRsT tbody tr.rsrow')].find(tr => tr.querySelector('.rsn1 .tg').textContent === t);
  C.eq('Rack & Stack shows the same: Depot tooling Approved, Simulator Upgrade No',
    J([cellOf(rrow('Depot tooling'), 'sfcb').value, cellOf(rrow('Simulator Upgrade'), 'exec').value]), J(['Approved', 'No']));
  await pick(cellOf(rrow('Overhaul, Phase II'), 'sfcb'), 'Deferred');
  C.chk('… and is set there too: Overhaul, Phase II Deferred', cellOf(rrow('Overhaul, Phase II'), 'sfcb').value === 'Deferred' && (E().edit[key('Overhaul, Phase II')] || {}).sfcb === 'Deferred');
  // the edit form shows them too, on a tracker line
  await click(rrow('Depot tooling').querySelector('[data-act=ufredit]'));
  const F = main().querySelector('#uiUfrEd');
  C.chk('the edit form of a tracker line offers Exec ready? and SFCB Action, with the keeper’s values', !!F && F.querySelector('[data-f=sfcb]').value === 'Approved' && F.querySelector('[data-f=exec]').value === '' && /SFCB Action/.test(F.textContent), F && F.textContent.slice(0, 300));
  F.querySelector('[data-f=exec]').value = 'Yes'; await click(F.querySelector('[data-act=ufredsave]'));
  C.eq('saved from the form: Depot tooling Yes and Approved, its amounts as they were', J([cellOf(rrow('Depot tooling'), 'exec').value, cellOf(rrow('Depot tooling'), 'sfcb').value, (E().edit[key('Depot tooling')] || {}).cents[0] / 100000]), J(['Yes', 'Approved', 900]));
  await click(main().querySelector('button.rsback'));
  // the workbook of the list
  const L = Wd.SP.listOfUfr(Wd.ui_ufrData(Wd.ui_model()));
  const sh = L.cols.map(c => c.h), lr = n => L.rows.find(r => r.k === 'line' && r.c[1] === n);
  C.eq('Download this list: headed SFCB Action, and the keeper’s values on the tracker lines', J([sh.includes('SFCB Action'), lr('Depot tooling').c[sh.indexOf('Exec ready?')], lr('Depot tooling').c[sh.indexOf('SFCB Action')], lr('Simulator Upgrade').c[sh.indexOf('Exec ready?')]]), J([true, 'Yes', 'Approved', 'No']));
  // ---- imported again: the picks stay, and a value the tracker changes under one is said
  const T2 = Object.assign({}, TRK, { lines: TRK.lines.map(l => l.title === 'Depot tooling' ? Object.assign({}, l, { sfcb: 'Denied' }) : l.title === 'Overhaul, Phase II' ? Object.assign({}, l, { exec: 'Yes' }) : l) });
  S.setUfr(T2, '2026-11-20T12:00:00.000Z'); await settle(60); await click(doc.querySelector('#uiNav [data-v="ufr"]'));
  C.eq('after the tracker is imported again, every pick stays', J([cellOf(frow('Depot tooling'), 'sfcb').value, cellOf(frow('Simulator Upgrade'), 'exec').value, cellOf(frow('Overhaul, Phase II'), 'sfcb').value]), J(['Approved', 'No', 'Deferred']));
  C.chk('… a value the keeper did not set follows the tracker: Overhaul, Phase II’s Exec ready? is now the tracker’s Yes', cellOf(frow('Overhaul, Phase II'), 'exec').value === 'Yes');
  C.chk('… and the tracker’s change under a pick is said: Depot tooling’s SFCB Action', /“Depot tooling” — the tracker has changed its SFCB Action since you edited it; your edit is used/.test(main().textContent), main().textContent.slice(0, 600));
  // a Mandatory line is as it was (§49)
  C.chk('a Mandatory plan event keeps its own pickers (§49), not an edit', !!main().querySelector('tr.umand select.umx[data-act=ufrmx]') && !main().querySelector('tr.umand [data-act=ufrlx]'));
  // ---- saved and opened again, Import from last version, a view-only copy
  const html = S.savedHtml(), re = loadTool({ html });
  for (let i = 0; i < 200 && !re.window.document.getElementById('uiMain'); i++) await settle(5);
  C.eq('saved and opened again, the picks are as they were', J(re.SP.state.ufrEdits.edit), J(S.state.ufrEdits.edit));
  re.close();
  const nw = loadTool({ html: pageHtml({}) });
  for (let i = 0; i < 200 && !nw.window.document.getElementById('uiMain'); i++) await settle(5);
  const tk = nw.SP.takeSettings(html, 'APEX last.html');
  C.eq('Import from last version brings them', J(tk.ok && nw.SP.state.ufrEdits.edit), J(S.state.ufrEdits.edit));
  nw.close();
  const vo = loadTool({ html: S.viewOnlyHtml('2026-12-03T13:00:00.000Z') }), vd = vo.window.document;
  for (let i = 0; i < 200 && !vd.getElementById('uiMain'); i++) await settle(5);
  vd.querySelector('#uiNav [data-v=ufr]').dispatchEvent(new vo.window.MouseEvent('click', { bubbles: true })); await settle(60);
  const vr = [...vd.querySelectorAll('#uiUfrT tbody tr[data-ufr]')].find(tr => tr.querySelector('.tg') && tr.querySelector('.tg').textContent === 'Depot tooling');
  C.chk('a view-only copy shows the keeper’s values as text, with no picker', !!vr && !vd.querySelector('#uiUfrT select.umx, #uiUfrT select.ums') && [...vr.children].some(td => td.textContent === 'Approved'));
  vo.close();
  // a file whose edit carries an Exec ready? that is not text is refused
  const keep = S.state.ufrEdits; S.state.ufrEdits = JSON.parse(JSON.stringify(keep)); S.state.ufrEdits.edit[Object.keys(keep.edit)[0]].exec = 7;
  const badHtml = S.savedHtml(); S.state.ufrEdits = keep;
  const bp = loadTool({ html: pageHtml({}) });
  for (let i = 0; i < 200 && !bp.window.document.getElementById('uiMain'); i++) await settle(5);
  const br = bp.SP.takePlan(badHtml, 'bad.html');
  C.chk('a plan whose edit’s Exec ready? is not text is refused, saying why', !br.ok && /own lines on the unfunded list are not in the shape/.test(br.message), br.message);
  bp.close();
  C.eq('no script error', J(errs(A)), '[]');
  A.close();
} catch (e) { C.chk('the test ran to its end', false, (e && e.stack) || String(e)); }
C.done();
