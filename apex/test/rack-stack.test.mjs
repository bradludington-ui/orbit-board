// Rack & Stack on the Unfunded page (CONTRACT §68). Brad, 2 Dec 2026, for the SFWG's rack and stack: "a button within the
// Unfunded area for me to click", "I also need to see all the US Services amounts, not just a total", "make sure we can
// clearly read everything and that words are not wrapping or numbers are not wrapping", and "Can I click and drag a
// requirement up or down in priority?". The keeper's working copy only. One appropriation and fiscal year at a time; a move
// here is the same ranking (§43) the full list, the PDFs and a view-only copy use. Invented data; every expectation is
// written out by hand from the rows below (the same pull and tracker as ufr-combine.test.mjs, and one Initial Spares line).
//
//   node apex/test/rack-stack.test.mjs
process.env.TZ = 'America/New_York';
import { loadTool, pageHtml, checks } from './harness.mjs';

const C = checks('rack-stack');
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

try {
  const A = loadTool({ html: pageHtml({}) }), Wd = A.window, doc = Wd.document, S = A.SP;
  for (let i = 0; i < 200 && !doc.getElementById('uiMain'); i++) await settle(5);
  const main = () => doc.getElementById('uiMain');
  const click = async el => { el.dispatchEvent(new Wd.MouseEvent('click', { bubbles: true })); await settle(); };
  const change = async (el, v) => { el.value = v; el.dispatchEvent(new Wd.Event('change', { bubbles: true })); await settle(); };
  S.applyImport(await S.parseFiles([{ name: 'om.csv', data: csv(OM) }], { now: NOW }));
  S.setSettings({ asOf: '2026-10' });
  S.setUfr(TRK, '2026-11-10T12:00:00.000Z'); S.setUfrMandatory(true);
  await settle(60);
  // §68 what Rack & Stack must leave alone: the spend plan pages (the appropriation's page, the Summary and the Overview) and the
  // PDFs' spend plan pages, read before any line is moved and again after
  const pdfOf = mode => { const R = Wd.eval('ui_pubData(ui_model(), ' + J(mode) + ')'), d = R.D.docs.find(x => x.id === 'ap:om');
    const txt = S.publishPages(d, Wd.eval('ui_pubCtx')(R.Mp, R.P)).pages.flatMap(pg => pg.ops.filter(o => o.t === 'text').map(o => o.s)).filter(z => !/^Printed |Printed \d|days ago/.test(z));
    const at = txt.indexOf('Unfunded requirements');
    return { body: txt.slice(0, at).map(z => z.replace(/\s*\|\s*Printed .*$/, '')), list: txt.slice(at) }; };
  const planSnap = async () => { const out = {};
    for (const v of ['om', 'overview']) { await click(doc.querySelector('#uiNav [data-v="' + v + '"]')); out[v] = main().textContent.replace(/\s+/g, ' '); }
    out.pdfDm = pdfOf('dm').body; out.pdfD = pdfOf('d').body; return out; };
  const plan0 = await planSnap();
  await click(doc.querySelector('#uiNav [data-v="ufr"]'));
  const shell = doc.getElementById('uiShell');
  C.chk('the full list has the Rack & Stack button, not pressed, and the left menu is there', !!main().querySelector('#uiRsBtn') && main().querySelector('#uiRsBtn').getAttribute('aria-pressed') === 'false' && !shell.classList.contains('rsfold'));
  // a filter on the full list, to see it kept for the way back
  await change(main().querySelector('select[data-act=ufrf][data-f=status]'), main().querySelector('select[data-act=ufrf][data-f=status] option:nth-child(2)').value);
  const listBefore = J(Object.assign({}, S.state.ufrRank || {}));
  const fBefore = main().querySelector('select[data-act=ufrf][data-f=status]').value;
  await click(main().querySelector('#uiRsBtn'));
  const rows = () => [...main().querySelectorAll('#uiRsT tbody tr.rsrow')];
  const cells = tr => [...tr.children].map(c => c.textContent);
  C.chk('on: Rack & Stack is drawn, the button pressed, Back offered, and the left menu folded away', !!main().querySelector('#uiRsT') && main().querySelector('.rsbtn[aria-pressed=true]') !== null && !!main().querySelector('.rsback') && shell.classList.contains('rsfold'));
  C.eq('one appropriation at a time: a button for each that has lines, O&M chosen; the fiscal year FY27',
    J([[...main().querySelectorAll('[data-act=rsap]')].map(b => [b.textContent, b.getAttribute('aria-pressed')]), [...main().querySelectorAll('select[data-act=rsfy] option')].map(o => [o.textContent, o.selected])]),
    J([[['O&M', 'true'], ['Initial Spares', 'false']], [['FY27', true]]]));
  C.eq('the strip: in the spend plan, on the tracker, Mandatory not received, and the total', J([...main().querySelectorAll('#uiRsStrip .rsc')].map(x => [x.querySelector('.rsl').textContent, x.querySelector('.rsv').textContent, x.querySelector('.rss').textContent])),
    J([['O&M FY27 · in the spend plan', '$10,300K', 'Approved, as on the Overview'], ['Unfunded · on the tracker', '$10,100K', 'the shortfall on your UFR tracker'],
      ['Mandatory · not received', '$7,300K', 'still on Mandatory budgets in CCaR'], ['Total unfunded', '$17,400K', '6 lines']]));
  C.eq('the strip is in the table’s head, so it stays pinned with the column headings', J([!!main().querySelector('#uiRsT thead #uiRsStrip'), [...main().querySelectorAll('#uiRsT thead tr.hd th')].map(t => t.textContent)]),
    J([true, ['Rank', 'Requirement', 'PMO', 'USAF', 'ANG', 'AFRC', 'STOVL', 'USMC CV', 'USN CV', 'Total ($K)', 'Running ($K)', 'Exec ready?', 'SFCB Action']]));
  const view = () => rows().map(tr => [tr.querySelector('input.urk').value, tr.querySelector('.rsn1 .tg').textContent, tr.querySelector('.rspill').textContent, tr.querySelector('.rspmo').textContent, tr.querySelector('.utot').textContent, tr.querySelector('.rsrun').textContent]);
  C.eq('every line of O&M FY27, every PMO, in rank order: its kind, the PMO’s letters, the total (a combined line’s split under it) and the running total',
    J(view()), J([['1', 'Engine Depot Repair - Lot 2', 'Tracker + Mandatory', 'PP', '11,000trk 7,000 · M 4,000', '11,000'], ['2', 'Overhaul, Phase II', 'Tracker + Mandatory', 'AV', '3,500trk 1,500 · M 2,000', '14,500'],
      ['3', 'Simulator Upgrade', 'Tracker', 'AV', '700', '15,200'], ['4', 'Depot tooling', 'Tracker', 'AV', '900', '16,100'], ['5', 'Option Year Spares', 'Mandatory, not received', 'AV', '500', '16,600'], ['6', 'Kit', 'Mandatory, not received', 'AV', '800', '17,400']]));
  C.eq('every service on each line: Engine Depot Repair USAF 10,000 and ANG 1,000; Kit AFRC 800', J([cells(rows()[0]).slice(3, 9), cells(rows()[5]).slice(3, 9)]), J([['10,000', '1,000', '-', '-', '-', '-'], ['-', '-', '800', '-', '-', '-']]));
  C.eq('the line’s second line: its CCaR record, and what Mandatory plan event was added in', J([rows()[0].querySelector('.rsn2').textContent, rows()[3].querySelector('.rsn2').textContent]), J(['Tracker + Mandatory K1 + Mandatory “Lot 2 Engine Repair”', 'Tracker K9']));
  C.eq('the total row adds the lines: USAF 10,000 + 1,500 + 700 + 900 + 500', cells(main().querySelector('#uiRsT tr.utotal')).join('|'), 'Total, O&M FY27|13,600|1,000|800|2,000|-|-|17,400|');
  C.chk('the PMO’s whole name is on hover', rows()[0].querySelector('.rspmo').getAttribute('title') === 'Propulsion (PP)', rows()[0].querySelector('.rspmo').getAttribute('title'));
  C.chk('a Mandatory line’s Exec ready? and SFCB Action can be set here, and a tracker line’s too, showing the tracker’s own until changed (§74)', !!rows()[5].querySelector('select.umx') && !!rows()[5].querySelector('select.ums') && !!rows()[0].querySelector('select.umx') && rows()[0].querySelector('select.umx').value === 'Yes');
  // ▲ ▼ Top
  const btn = (i, w) => rows()[i].querySelector('[data-act=rsmv][data-to=' + w + ']');
  C.chk('the first line cannot go up or to the top; the last cannot go down', btn(0, 'up').disabled && btn(0, 'top').disabled && btn(5, 'down').disabled && !btn(0, 'down').disabled && !btn(5, 'up').disabled);
  S.markSaved && S.markSaved();
  await click(btn(0, 'down'));
  C.eq('▼ on line 1: Engine Depot Repair is 2nd; the order is kept as the keeper’s ranking', J([view().map(r => r[1]), S.state.ufrRank['om|2027'].map(e => e.t)]),
    J([['Overhaul, Phase II', 'Engine Depot Repair - Lot 2', 'Simulator Upgrade', 'Depot tooling', 'Option Year Spares', 'Kit'], ['Overhaul, Phase II', 'Engine Depot Repair - Lot 2', 'Simulator Upgrade', 'Depot tooling', 'Option Year Spares', 'Kit']]));
  C.chk('the line just moved is lit and says where it came from; the plan is unsaved; the message says its rank',
    rows()[1].classList.contains('rsmoved') && rows()[1].querySelector('.rswas').textContent === 'was #1 → #2' && main().querySelectorAll('tr.rsmoved').length === 1 && S.isDirty() && /“Engine Depot Repair - Lot 2” is rank 2 of 6\./.test(doc.querySelector('.msg').textContent));
  C.eq('the running totals follow the new order', J(view().map(r => r[5])), J(['3,500', '14,500', '15,200', '16,100', '16,600', '17,400']));
  await click(btn(5, 'top'));
  C.eq('Top on the last line: Kit is 1st, and only Kit is lit', J([view().map(r => r[1]), rows()[0].querySelector('.rswas').textContent, main().querySelectorAll('tr.rsmoved').length]),
    J([['Kit', 'Overhaul, Phase II', 'Engine Depot Repair - Lot 2', 'Simulator Upgrade', 'Depot tooling', 'Option Year Spares'], 'was #6 → #1', 1]));
  await click(btn(3, 'up'));
  C.eq('▲ on line 4: Simulator Upgrade is 3rd', J(view().map(r => r[1])), J(['Kit', 'Overhaul, Phase II', 'Simulator Upgrade', 'Engine Depot Repair - Lot 2', 'Depot tooling', 'Option Year Spares']));
  // a typed rank and a drag work here as on the full list
  await change(rows()[5].querySelector('input.urk'), '2');
  C.eq('a rank typed in a box: Option Year Spares to 2', J(view().map(r => r[1])), J(['Kit', 'Option Year Spares', 'Overhaul, Phase II', 'Simulator Upgrade', 'Engine Depot Repair - Lot 2', 'Depot tooling']));
  const ev = (el, type, y) => { const e = new Wd.Event(type, { bubbles: true, cancelable: true }); Object.defineProperty(e, 'clientY', { value: y }); el.dispatchEvent(e); return e; };
  const drag = async (fi, ti, y) => { const f = rows()[fi], t = rows()[ti]; ev(f.querySelector('th.lab'), 'mousedown', 0); ev(f, 'dragstart', 0); ev(t.querySelector('th.lab'), 'dragover', y); ev(t.querySelector('th.lab'), 'drop', y); ev(f, 'dragend', 0); await settle(); };
  C.chk('every line can be dragged by its name cell', rows().every(tr => tr.classList.contains('mv') && tr.hasAttribute('data-o')));
  await drag(5, 0, -1);
  C.eq('Depot tooling dragged onto the top half of Kit goes first, and is lit', J([view().map(r => r[1]), rows()[0].classList.contains('rsmoved')]),
    J([['Depot tooling', 'Kit', 'Option Year Spares', 'Overhaul, Phase II', 'Simulator Upgrade', 'Engine Depot Repair - Lot 2'], true]));
  const order = view().map(r => r[1]);
  // the other appropriation
  await click(main().querySelector('[data-act=rsap][data-v=sp]'));
  C.eq('Initial Spares: its one line, no spend plan to show, nothing lit', J([view().map(r => [r[1], r[4]]), main().querySelector('#uiRsStrip .rsc .rsv').textContent, main().querySelectorAll('tr.rsmoved').length, main().querySelector('#uiRsStrip .rsl').textContent]),
    J([[['Echo Spares Kit', '250']], '—', 0, 'Initial Spares FY27 · in the spend plan']));
  await click(main().querySelector('[data-act=rsap][data-v=om]'));
  // the name opens the line on the full list
  await click(rows()[1].querySelector('.rsn1 .tg'));
  C.chk('pressing a name goes to the full list, O&M FY27, with that line open; the menu is back', !main().querySelector('#uiRsT') && !!main().querySelector('#uiUfrT tr.udetail') && !shell.classList.contains('rsfold')
    && main().querySelector('#uiUfrT tr.cur .tg').textContent === 'Kit');
  C.eq('the full list is in the order set in Rack & Stack', J([...main().querySelectorAll('#uiUfrT tbody tr[data-ufr]')].map(tr => tr.querySelector('.tg').textContent)), J(order));
  C.chk('the full list still has no up or down buttons (§49)', !main().querySelector('[data-act=rsmv], [data-act=ufrup], [data-act=ufrdown]'));
  // Back keeps the full list's own pickers
  await click(main().querySelector('#uiRsBtn'));
  await click(main().querySelector('.rsback'));
  C.chk('Back to the full list: the list, its pickers as they were left, the menu back', !!main().querySelector('#uiUfrT') && !main().querySelector('#uiRsT') && !shell.classList.contains('rsfold'));
  await click(main().querySelector('[data-act=ufrclear]'));
  await change(main().querySelector('select[data-act=ufrf][data-f=status]'), fBefore);
  await click(main().querySelector('#uiRsBtn'));
  await click(main().querySelector('.rsbtn[aria-pressed=true]'));
  C.chk('the pressed button turns it off too, and the full list’s status picker was kept', !main().querySelector('#uiRsT') && main().querySelector('select[data-act=ufrf][data-f=status]').value === fBefore);
  void listBefore;
  // with the Mandatory switch off, the strip is the tracker's alone
  S.setUfrMandatory(false); await settle(60);
  await click(main().querySelector('#uiRsBtn'));
  C.eq('Mandatory switch off: the tracker’s lines and figures alone', J([main().querySelector('#uiRsStrip').textContent.match(/\$[\d,]+K/g), view().length]), J([['$10,300K', '$10,100K', '$0K', '$10,100K'], 4]));
  S.setUfrMandatory(true); await settle(60);
  // the PDFs follow Rack & Stack: the Discretionary PDF's unfunded list is every line, in the order set there, ranked 1 to N,
  // each service and the total as Rack & Stack shows them; the Discretionary and Mandatory PDF's is the tracker's lines alone,
  // in the same order
  const rowsOf = list => { const out = []; for (let i = 0; i < list.length; i++) if (list[i] === 'FY27' && /^\d+$/.test(list[i + 1])) out.push(list.slice(i + 1, i + 3).concat(list.slice(i + 5, i + 12))); return out; };
  await click(doc.querySelector('#uiNav [data-v="ufr"]'));
  if (!main().querySelector('#uiRsT')) await click(main().querySelector('#uiRsBtn'));
  const rsNow = view().map(r => r[1]), rsAmt = rows().map(tr => cells(tr).slice(3, 9).concat([tr.querySelector('.utot').firstChild.textContent]).map(x => x === '-' ? '-' : x + ',000'));
  const LD = rowsOf(pdfOf('d').list), LDM = rowsOf(pdfOf('dm').list);
  C.eq('the Discretionary PDF’s unfunded list is in the Rack & Stack order, ranked 1 to N', J(LD.map(r => [r[0], r[1]])), J(rsNow.map((t, i) => [String(i + 1), t])));
  C.eq('and each line’s services and total are what Rack & Stack shows', J(LD.map(r => r.slice(2))), J(rsAmt));
  C.eq('the Discretionary and Mandatory PDF’s list is the tracker’s lines alone, in the same order',
    J(LDM.map(r => r[1])), J(rsNow.filter(t => !['Kit', 'Option Year Spares'].includes(t))));
  C.chk('the Discretionary PDF’s Total unfunded is the strip’s total, $17,400K', pdfOf('d').list.join('|').includes('Total unfunded|13,600,000|1,000,000|800,000|2,000,000|-|-|17,400,000'));
  await click(main().querySelector('.rsbtn[aria-pressed=true]'));
  // the spend plan pages did not move, and their figures are the pull's, worked out by hand from the rows above:
  //   Approved 4,000 + 3,000 + 2,000 + 500 + 800 = $10.30M; AV 2,000 + 500 + 800 = $3.30M, PP 7.00M; Dec 7.00, Jan 2.00, Feb 0.50, Mar 0.80
  //   PDF (both lanes): USAF 7,500,000, AFRC 800,000, STOVL 2,000,000, TOTAL Approved 10,300,000, Required 10,300,000 + the tracker's 10,100,000
  //   PDF (Discretionary): Approved 3,000,000; Delta (17,400,000), every unfunded dollar
  const plan1 = await planSnap();
  for (const k of Object.keys(plan0)) C.eq('Rack & Stack moved nothing on ' + k, J(plan1[k]), J(plan0[k]));
  C.chk('the O&M spend plan page: FY27 Approved 10.30, AV 3.30, PP 7.00, the months 7.00 2.00 0.50 0.80, cumulative to 10.30',
    /FY2710\.3010\.30†/.test(plan1.om) && /Air Vehicle \(AV\)3\.30/.test(plan1.om) && /Propulsion \(PP\)7\.00/.test(plan1.om) && /Monthly Totals10\.30---7\.002\.000\.500\.80-------10\.30/.test(plan1.om) && /Cumulative Totals10\.30---7\.009\.009\.5010\.30/.test(plan1.om), plan1.om.slice(0, 600));
  // §104 the card reads its caption and headings before O&M
  C.chk('the Overview’s table and its Approved by appropriation say $10.30M for O&M FY27, the strip’s “in the spend plan”', /O&MFY2710\.30/.test(plan1.overview) && /TOTAL - Sustainment10\.30/.test(plan1.overview)
    && /Approved by appropriation, FY27 ?Approved by appropriation, FY27 ?Appropriation ?Approved \(\$M\) ?Share of FY27 Approved ?O&M ?10\.30/.test(plan1.overview), plan1.overview.slice(plan1.overview.indexOf('Approved by appropriation'), plan1.overview.indexOf('Approved by appropriation') + 80));
  const bd = plan1.pdfDm.join('|'), bD = plan1.pdfD.join('|');
  C.chk('the PDF (both lanes): Approved by service and in total, Required = Approved + the tracker', bd.includes('USAF|$|16,600,000|$|7,500,000|-|$|7,500,000|$|(9,100,000)') && bd.includes('USAF AFRC|$|800,000|$|800,000') && bd.includes('USMC (F-35B)|$|2,000,000|$|2,000,000') && bd.includes('TOTAL|$|20,400,000|$|10,300,000|-|$|10,300,000|$|(10,100,000)') && bd.includes('Air Vehicle (AV)|FY27|3.30') && bd.includes('Propulsion (PP)|FY27|7.00'));
  C.chk('the PDF (Discretionary): Approved $3,000,000, and every unfunded dollar in the Delta', bD.includes('TOTAL|$|20,400,000|$|3,000,000|-|$|3,000,000|$|(17,400,000)') && bD.includes('FY27|3.00|3.00†'));
  // a view-only copy has no Rack & Stack
  const vo = loadTool({ html: S.viewOnlyHtml('2026-11-12T13:00:00.000Z') });
  for (let i = 0; i < 200 && !vo.window.document.getElementById('uiMain'); i++) await settle(5);
  vo.window.document.querySelector('#uiNav [data-v=ufr]').dispatchEvent(new vo.window.MouseEvent('click', { bubbles: true })); await settle(60);
  const vm = vo.window.document.getElementById('uiMain');
  C.chk('a view-only copy has no Rack & Stack button, and its list is drawn', !vm.querySelector('#uiRsBtn') && !vm.querySelector('[data-act=rs]') && !!vm.querySelector('#uiUfrT'));
  C.eq('the view-only copy’s list is in the keeper’s order, set in Rack & Stack', J([...vm.querySelectorAll('#uiUfrT tbody tr[data-ufr]')].filter(tr => !/Echo/.test(tr.textContent)).map(tr => tr.querySelector('.tg').textContent)), J(order));
  C.eq('no script error in the view-only copy', J(errs(vo)), '[]');
  vo.close();
  C.eq('no script error on the page', J(errs(A)), '[]');
  A.close();
} catch (err) {
  console.error(err);
  C.chk('the test ran to its end', false, (err && err.message) || String(err));
}
C.done();
