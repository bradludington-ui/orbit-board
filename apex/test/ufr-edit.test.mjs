// Add, edit and delete on the unfunded list (CONTRACT §69). Brad, 2 Dec 2026: "I need the ability to have an edit button that
// allows me to change the requirement title, record number, PMO, and dollar amounts", "I will need an add and delete button",
// and "I eventually want to use this tool exclusively". The keeper's working copy only; the edits sit on top of the imported
// tracker, so importing it again does not undo them, and an edited line keeps its rank. Invented data (the pull and tracker of
// rack-stack.test.mjs); every expectation is written out by hand below.
//
//   node apex/test/ufr-edit.test.mjs
process.env.TZ = 'America/New_York';
import { loadTool, pageHtml, checks } from './harness.mjs';

const C = checks('ufr-edit');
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
  S.applyImport(await S.parseFiles([{ name: 'om.csv', data: csv(OM) }], { now: NOW }));
  S.setSettings({ asOf: '2026-10' });
  S.setUfr(TRK, '2026-11-10T12:00:00.000Z'); S.setUfrMandatory(true);
  await settle(60);
  await click(doc.querySelector('#uiNav [data-v="ufr"]'));
  C.chk('the full list offers ＋ Add a line in the working copy', !!main().querySelector('#uiUfrAdd'));
  await click(main().querySelector('#uiRsBtn'));
  const rows = () => [...main().querySelectorAll('#uiRsT tbody tr.rsrow')];
  const view = () => rows().map(tr => [tr.querySelector('input.urk').value, tr.querySelector('.rsn1 .tg').textContent, tr.querySelector('.utot').firstChild.textContent, tr.querySelector('.rsrun').textContent]);
  const names = () => view().map(r => r[1]);
  const row = t => rows().find(tr => tr.querySelector('.rsn1 .tg').textContent === t);
  const strip = () => [...main().querySelectorAll('#uiRsStrip .rsv')].slice(1).map(x => x.textContent);   // tracker, Mandatory, total
  const form = () => main().querySelector('#uiUfrEd');
  const fill = async (vals) => { const F = form(); for (const [k, v] of Object.entries(vals)) F.querySelector('[data-f="' + k + '"]').value = v; await click(F.querySelector('[data-act=ufredsave]')); };
  const said = () => (doc.getElementById('uiMsg') || doc.querySelector('.msg') || { textContent: '' }).textContent;
  await click(row('Depot tooling').querySelector('[data-act=rsmv][data-to=top]'));
  C.eq('the start: Depot tooling ranked first; tracker 10,100, Mandatory 7,300, total 17,400', J([names(), strip()]),
    J([['Depot tooling', 'Engine Depot Repair - Lot 2', 'Overhaul, Phase II', 'Simulator Upgrade', 'Option Year Spares', 'Kit'], ['$10,100K', '$7,300K', '$17,400K']]));
  C.chk('every tracker line has ✎ in Rack & Stack; a Mandatory line (Kit, Option Year Spares) has none', !!row('Simulator Upgrade').querySelector('.rsed') && !!row('Engine Depot Repair - Lot 2').querySelector('.rsed') && !row('Kit').querySelector('.rsed') && !row('Option Year Spares').querySelector('.rsed'));

  // ---- EDIT: Simulator Upgrade -> "Simulator Upgrade Block 4", USAF 700 -> 950, ANG 0 -> 50
  await click(row('Simulator Upgrade').querySelector('.rsed'));
  C.eq('✎ opens the form with the line as it stands: title, CCaR, PMO, USAF 700', J([form().querySelector('h3').textContent, ['title', 'ccar', 'pmo', 'k0', 'k1'].map(k => form().querySelector('[data-f="' + k + '"]').value)]),
    J(['Edit “Simulator Upgrade”', ['Simulator Upgrade', 'K2', 'AV', '700', '']]));
  const po = [...form().querySelectorAll('[data-f=pmo] option')];
  C.eq('the PMO picker shows the tracker’s “AV” as Air Vehicle (AV), once, chosen', J([po.find(o => o.selected).textContent, po.find(o => o.selected).value, po.filter(o => o.textContent === 'Air Vehicle (AV)').length]), J(['Air Vehicle (AV)', 'AV', 1]));
  await fill({ title: 'Simulator Upgrade Block 4', k0: '950', k1: '50' });
  C.eq('saved: the line keeps rank 4, its total is 1,000 (USAF 950 + ANG 50), and the running totals follow', J(view()),
    J([['1', 'Depot tooling', '900', '900'], ['2', 'Engine Depot Repair - Lot 2', '11,000', '11,900'], ['3', 'Overhaul, Phase II', '3,500', '15,400'], ['4', 'Simulator Upgrade Block 4', '1,000', '16,400'], ['5', 'Option Year Spares', '500', '16,900'], ['6', 'Kit', '800', '17,700']]));
  C.eq('the strip: tracker 10,100 - 700 + 1,000 = 10,400; total 17,700', J(strip()), J(['$10,400K', '$7,300K', '$17,700K']));
  C.chk('the line says Edited, and the form is closed', /Edited/.test(row('Simulator Upgrade Block 4').querySelector('.rsn2').textContent) && !form());
  const E1 = S.state.ufrEdits.edit, k1 = Object.keys(E1);
  C.eq('one edit is kept, by the line as the tracker has it, with the tracker’s figures beside it', J([k1.length, E1[k1[0]].was.title, E1[k1[0]].was.cents[0], E1[k1[0]].cents.slice(0, 2)]), J([1, 'Simulator Upgrade', K(700), [K(950), K(50)]]));

  // ---- ADD: Test Rig Spares, CCaR K7, Propulsion, USAF 300 + STOVL 200 = 500
  await click(main().querySelector('#uiRsAdd'));
  C.eq('＋ Add a line in Rack & Stack opens an empty form on O&M FY2027', J([form().querySelector('h3').textContent, form().querySelector('[data-f=ap]').value, form().querySelector('[data-f=fy]').value]), J(['Add a line to the unfunded list', 'om', '2027']));
  await fill({ title: 'Test Rig Spares', ccar: 'K7', pmo: 'Propulsion (PP)', k0: '300', k3: '200' });
  C.eq('added at the bottom, rank 7, total 500, running 18,200', J(view()[6]), J(['7', 'Test Rig Spares', '500', '18,200']));
  C.chk('it is marked New, under Propulsion', /New/.test(row('Test Rig Spares').querySelector('.rsn2').textContent) && row('Test Rig Spares').querySelector('.rspmo').textContent === 'PP');
  C.eq('the strip: tracker 10,400 + 500 = 10,900; total 18,200', J(strip()), J(['$10,900K', '$7,300K', '$18,200K']));

  // ---- the form refuses what is not a line, and nothing is added
  await click(main().querySelector('#uiRsAdd'));
  await fill({ title: '', k0: '5' });
  C.chk('a line with no title is refused, the form stays open and says why', !!form() && /needs a requirement title/.test(form().textContent));
  await fill({ title: 'Bad', k0: 'abc' });
  C.chk('an amount that is not a number is refused, naming the service', /USAF: “abc” is not an amount/.test(form().textContent));
  await fill({ title: 'Nothing', k0: '' });
  C.chk('a line added with no amount is refused', /needs an amount on at least one service/.test(form().textContent));
  await click(form().querySelector('[data-act=ufredcancel]'));
  C.eq('Cancel closes the form; still one line added', J([!!form(), S.state.ufrEdits.add.length]), J([false, 1]));

  // ---- DELETE a tracker line, then RESTORE it to its place
  await click(row('Depot tooling').querySelector('.rsed'));
  await click(form().querySelector('[data-act=ufreddel]'));
  C.eq('Depot tooling deleted: off the list; tracker 10,900 - 900 = 10,000, total 17,300', J([names(), strip()]),
    J([['Engine Depot Repair - Lot 2', 'Overhaul, Phase II', 'Simulator Upgrade Block 4', 'Option Year Spares', 'Kit', 'Test Rig Spares'], ['$10,000K', '$7,300K', '$17,300K']]));
  C.chk('it is listed under Deleted lines with its $900K and a Restore button', /Depot tooling/.test(main().querySelector('#uiUfrDeleted').textContent) && /900/.test(main().querySelector('#uiUfrDeleted').textContent) && !!main().querySelector('#uiUfrDeleted [data-act=ufrrestore]'));
  const flags = Wd.eval('ui_pubState().rank.flags');
  C.chk('the ranking check does not call a deleted line “no longer on the tracker”', !flags.some(f => /Depot tooling/.test(f) && /no longer on the tracker/.test(f)), J(flags));
  await click(main().querySelector('#uiUfrDeleted [data-act=ufrrestore]'));
  C.eq('Restore puts it back at rank 1, where it was', J(names()), J(['Depot tooling', 'Engine Depot Repair - Lot 2', 'Overhaul, Phase II', 'Simulator Upgrade Block 4', 'Option Year Spares', 'Kit', 'Test Rig Spares']));

  // ---- deleting a line combined with a Mandatory plan event takes off the tracker's part; the Mandatory part is CCaR's
  await click(row('Overhaul, Phase II').querySelector('.rsed'));
  C.chk('the form for a combined line shows the tracker’s part alone (USAF 1,500, no STOVL) and says the Mandatory part stays CCaR’s',
    form().querySelector('[data-f=k0]').value === '1500' && form().querySelector('[data-f=k3]').value === '' && /Phase II Overhaul/.test(form().textContent));
  await click(form().querySelector('[data-act=ufreddel]'));
  C.chk('deleted: the message says the Mandatory plan event stays', /Phase II Overhaul” it was combined with stays on the list as a Mandatory line/.test(doc.body.textContent));
  C.eq('Phase II Overhaul is its own Mandatory line now (STOVL 2,000); tracker 10,900 - 1,500 = 9,400, total 16,700',
    J([row('Phase II Overhaul') ? row('Phase II Overhaul').querySelector('.utot').firstChild.textContent : null, strip()]), J(['2,000', ['$9,400K', '$7,300K', '$16,700K']]));
  await click([...main().querySelectorAll('#uiUfrDeleted [data-act=ufrrestore]')][0]);
  C.eq('restored: combined again at rank 3, 3,500', J(view()[2]), J(['3', 'Overhaul, Phase II', '3,500', '15,400']));

  // ---- the full list: an Edit button in an open tracker line, none on a Mandatory line, and the marks
  await click(main().querySelector('.rsbtn[aria-pressed=true]'));
  const full = t => [...main().querySelectorAll('#uiUfrT tbody tr[data-ufr]')].find(tr => tr.querySelector('.tg').textContent === t);
  C.chk('the full list marks the added line New and the edited one Edited', /New/.test(full('Test Rig Spares').textContent) && /Edited/.test(full('Simulator Upgrade Block 4').textContent));
  await click(full('Simulator Upgrade Block 4').querySelector('[data-act=ufropen]'));
  C.chk('an open tracker line has “Edit or delete this line”, and says what was edited', !!main().querySelector('tr.udetail [data-act=ufredit]') && /Edited by you: title, amounts/.test(main().querySelector('tr.udetail').textContent));
  await click(full('Kit').querySelector('[data-act=ufropen]'));
  C.chk('an open Mandatory line has no Edit button', !main().querySelector('tr.udetail [data-act=ufredit]'));

  // ---- the PDFs carry the edits
  const pdfList = mode => { const R = Wd.eval('ui_pubData(ui_model(), ' + J(mode) + ')'), d = R.D.docs.find(x => x.id === 'ap:om');
    const txt = S.publishPages(d, Wd.eval('ui_pubCtx')(R.Mp, R.P)).pages.flatMap(pg => pg.ops.filter(o => o.t === 'text').map(o => o.s));
    return txt.slice(txt.indexOf('Unfunded requirements')); };
  const L = pdfList('d').join('|');
  C.chk('the Discretionary PDF lists the edited line with its new title and amounts', L.includes('4|Simulator Upgrade Block 4|Air Vehicle (AV)|K2|950,000|50,000|-|-|-|-|1,000,000'), L.slice(0, 900));
  C.chk('… and the added line at rank 7', L.includes('7|Test Rig Spares|Propulsion (PP)|K7|300,000|-|-|200,000|-|-|500,000'));
  C.chk('… and its Total unfunded is 18,200,000', L.includes('Total unfunded|') && L.includes('18,200,000'));

  // ---- a view-only copy shows the list as edited, with nothing to edit
  const vo = loadTool({ html: S.viewOnlyHtml('2026-12-02T13:00:00.000Z') }), vd = vo.window.document;
  for (let i = 0; i < 200 && !vd.getElementById('uiMain'); i++) await settle(5);
  vd.querySelector('#uiNav [data-v=ufr]').dispatchEvent(new vo.window.MouseEvent('click', { bubbles: true })); await settle(60);
  const vm = vd.getElementById('uiMain'), vt = [...vm.querySelectorAll('#uiUfrT tbody tr[data-ufr] .tg')].map(x => x.textContent);
  C.chk('the view-only copy lists the edited and the added line', vt.includes('Simulator Upgrade Block 4') && vt.includes('Test Rig Spares') && !vt.includes('Simulator Upgrade'));
  C.chk('… and offers no Add, no Edit, no Deleted lines and no log', !vm.querySelector('#uiUfrAdd, [data-act=ufradd], [data-act=ufredit], #uiUfrDeleted, #uiUfrLog'));
  C.chk('… and its copy of the plan carries no change log', !vo.SP.state.ufrEdits || !(vo.SP.state.ufrEdits.log || []).length);
  vo.close();

  // ---- saved and opened again: the same edits, the same list
  const html = S.savedHtml(), re = loadTool({ html });
  for (let i = 0; i < 200 && !re.window.document.getElementById('uiMain'); i++) await settle(5);
  C.eq('saved and opened again, the edits are as they were', J(re.SP.state.ufrEdits), J(S.state.ufrEdits));
  re.close();
  // taken into a new version with Import from last version
  const nw = loadTool({ html: pageHtml({}) });
  for (let i = 0; i < 200 && !nw.window.document.getElementById('uiMain'); i++) await settle(5);
  const tk = nw.SP.takeSettings(html, 'APEX last.html');
  C.chk('Import from last version brings them, and says so', tk.ok && /your own unfunded lines \(1 added, 1 edited, 0 deleted\)/.test(tk.message), tk.message);
  C.eq('… every one of them', J([nw.SP.state.ufrEdits.add, nw.SP.state.ufrEdits.edit]), J([S.state.ufrEdits.add, S.state.ufrEdits.edit]));
  nw.close();
  // a file whose edits are not in the shape this page reads is refused
  const keep = S.state.ufrEdits; S.state.ufrEdits = { add: [{ id: 'x', ap: 'om', fy: 2027, title: 't', cents: 'lots' }] };
  const badHtml = S.savedHtml(); S.state.ufrEdits = keep;
  const bp = loadTool({ html: pageHtml({}) });
  for (let i = 0; i < 200 && !bp.window.document.getElementById('uiMain'); i++) await settle(5);
  const br = bp.SP.takePlan(badHtml, 'bad.html');
  C.chk('a plan whose own lines are not lines is refused, saying why', !br.ok && /own lines on the unfunded list are not in the shape/.test(br.message), br.message);
  bp.close();

  // ---- the tracker imported again: the edit stays, and says when the tracker has changed the line
  S.setUfr(TRK2(750), '2026-12-02T15:00:00.000Z'); await settle(60);
  await click(doc.querySelector('#uiNav [data-v="ufr"]'));
  C.chk('imported again with Simulator Upgrade at 750: your edit (950 + 50) is still used', /1,000/.test(full('Simulator Upgrade Block 4').querySelector('.utot').textContent));
  C.chk('… and “Your edits: to check” says the tracker has changed its amounts since', /Simulator Upgrade Block 4” — the tracker has changed its amounts since you edited it; your edit is used/.test(main().querySelector('#uiUfrEdChk').textContent));
  await click(main().querySelector('#uiRsBtn'));
  C.eq('it keeps rank 4 after the import', J(view()[3].slice(0, 2)), J(['4', 'Simulator Upgrade Block 4']));
  await click(row('Simulator Upgrade Block 4').querySelector('.rsed'));
  await click(form().querySelector('[data-act=ufredback]'));
  C.eq('Back to the tracker’s: “Simulator Upgrade”, 750, still rank 4; the edit is taken off', J([view()[3], Object.keys(S.state.ufrEdits.edit).length]), J([['4', 'Simulator Upgrade', '750', '16,150'], 0]));
  // an edit that puts back every field the tracker has is no edit
  await click(row('Simulator Upgrade').querySelector('.rsed'));
  await fill({ k0: '800' }); await click(row('Simulator Upgrade').querySelector('.rsed')); await fill({ k0: '750' });
  C.eq('editing a line back to the tracker’s figures takes the edit off', Object.keys(S.state.ufrEdits.edit).length, 0);

  // ---- an edit to a line the tracker no longer has is kept and said, until dropped
  await click(row('Depot tooling').querySelector('.rsed')); await fill({ k1: '100' });
  S.setUfr(TRK3, '2026-12-02T16:00:00.000Z'); await settle(60);
  await click(main().querySelector('.rsbtn[aria-pressed=true]'));
  C.chk('the tracker without Depot tooling: your edit to it is listed to check, with Drop it', /your edit to “Depot tooling” \(CCaR K9\) is kept, and the tracker no longer has that line/.test(main().querySelector('#uiUfrEdChk').textContent));
  await click(main().querySelector('#uiUfrEdChk [data-act=ufrorph]'));
  C.chk('Drop it takes the edit off, and the note goes', !Object.keys(S.state.ufrEdits.edit).length && !(main().querySelector('#uiUfrEdChk') && /Depot tooling/.test(main().querySelector('#uiUfrEdChk').textContent)));

  // ---- back to the tracker's ranks: the list is numbered 1 to N with no gap, the added line last
  S.setUfrRank('om|2027', null); await settle(60);
  await click(main().querySelector('#uiRsBtn'));
  C.eq('with the tracker’s ranks, every line is numbered 1 to 6 with no gap, and the added line is 6th', J(view().map(r => [r[0], r[1]])),
    J([['1', 'Engine Depot Repair - Lot 2'], ['2', 'Overhaul, Phase II'], ['3', 'Simulator Upgrade'], ['4', 'Option Year Spares'], ['5', 'Kit'], ['6', 'Test Rig Spares']]));
  await click(main().querySelector('.rsbtn[aria-pressed=true]'));
  // ---- the log: every change, newest first
  doc.querySelector('#uiUfrLog').open = true;
  const log = [...main().querySelectorAll('#uiUfrLog tbody tr')].map(tr => tr.children[1].textContent);
  C.eq('the change log holds every change, newest first', J(log),
    J(['Dropped', 'Edited', 'Back to tracker', 'Edited', 'Back to tracker', 'Restored', 'Deleted', 'Restored', 'Deleted', 'Added', 'Edited']));
  C.chk('… each saying what changed', /USAF \$700K → \$950K; ANG \$0K → \$50K/.test(main().querySelector('#uiUfrLog').textContent) && /added: CCaR K7, PMO Propulsion \(PP\), USAF \$300K, STOVL \$200K \(total \$500K\)/.test(main().querySelector('#uiUfrLog').textContent));
  C.eq('no script error', J(errs(A)), '[]');
  A.close();
} catch (err) {
  console.error(err);
  C.chk('the test ran to its end', false, (err && err.message) || String(err));
}
C.done();
