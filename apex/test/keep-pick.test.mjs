// A pick nothing shown is kept, and said (CONTRACT §78; review B6). Requirements, the Award calendar, Charts and SRRB set a
// PMO, appropriation or FY back to All the moment a switch left it with nothing: Services None, then USAF ticked, showed
// every PMO's requirements where the person had been reading one PMO's, and nothing said the filter had gone (the
// Unobligated list, ui_vNa, had kept its pick since SEAM-10). Now each box keeps its choice, offered as "<name> (no items
// shown)", with its chip in the bar; the view says so, and the list comes back narrowed when the switch shows it again. The
// chip's ✕ and Clear all take it off. Every expectation is written out by hand from the rows below. Invented data.
//
//   node apex/test/keep-pick.test.mjs
process.env.TZ = 'America/New_York';
import { loadTool, pageHtml, checks } from './harness.mjs';

const C = checks('keep-pick');
const J = x => JSON.stringify(x);
const settle = (ms = 30) => new Promise(res => setTimeout(res, ms));
// the pull's 32 column headings (CONTRACT §2, restated), column Y headed SRRB in place of Quantity (§44)
const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description', 'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC',
  'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code', 'IPT', 'Spares WBS', 'SRRB', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => q(o[h])).join(','))).join('\n');
const AV = 'Air Vehicle (AV)', PP = 'Propulsion (PP)', SE = 'Support Equipment (SE)', NA = 'Not Allocated';
const USAF = 'USAF O&M- Tessa Base Discretionary', USN = 'USN CV O&M Tessa';
const row = (FY, ccar, Title, Budget, pe, Date, Amount, PMO) => ({ FY, 'CCaR No': ccar, Title, Budget, 'Plan Event': pe, Date, Amount, Alloc: NA, PMO, SRRB: 'Yes' });
// THE PULL (O&M, Data through Oct-2026), every row marked Yes in the SRRB column:
//   FY2027  K1 Lark Repair  "Lot 1"   USAF     Jan 2027  1,000,000  AV
//           K2 Wren Overhaul "Phase I" USN CV  Feb 2027    300,000  PP
//           K4 Heron Tools  "Tools"   USAF     Mar 2027    400,000  PP    <- PP's one USAF requirement
//           K5 Gull Stands  "Stands"  USN CV   Apr 2027    200,000  SE    <- SE has USN CV rows only
//   FY2028  K3 Finch Kit    "Kit"     USAF     Nov 2027    500,000  AV    <- FY2028 has this one requirement
const OM = [row(2027, 'K1', 'Lark Repair', USAF, 'Lot 1', '2027-01-15', '1000000', AV), row(2027, 'K2', 'Wren Overhaul', USN, 'Phase I', '2027-02-16', '300000', PP),
  row(2027, 'K4', 'Heron Tools', USAF, 'Tools', '2027-03-10', '400000', PP), row(2027, 'K5', 'Gull Stands', USN, 'Stands', '2027-04-12', '200000', SE),
  row(2028, 'K3', 'Finch Kit', USAF, 'Kit', '2027-11-01', '500000', AV)];
// what a note says of one kept pick, and of several
const one = (w, what) => 'The filter chosen, ' + w + ', has no ' + what + ' that counts with these switches. It stays chosen, so the list comes back when the switches show it; its chip’s ✕';
const many = (w, what) => 'The filters chosen, ' + w + ', have no ' + what + ' that counts with these switches. They stay chosen, so the list comes back when the switches show them; their chips’ ✕';

const tt = loadTool({ html: pageHtml({}) });
const W = tt.window, doc = W.document;
const main = () => doc.getElementById('uiMain');
// a click; on a control that is not there, a failure is recorded and the run goes on
const click = (el, what) => { if (el) el.dispatchEvent(new W.MouseEvent('click', { bubbles: true })); else C.chk('a control to press: ' + (what || 'missing'), false); };
const view = async v => { click(doc.querySelector('[data-act=view][data-v="' + v + '"]')); await settle(); };
const box = k => doc.querySelector('#uiPicks select[data-fkey="' + k + '"]');
const picked = k => { const s = box(k); return s ? s.options[s.selectedIndex].textContent.trim() : null; };
const pick = async (k, label) => { const s = box(k), o = s && [...s.options].find(x => x.textContent.trim() === label);
  if (!o) { C.chk('a choice “' + label + '” in ' + k, false, s ? J([...s.options].map(x => x.textContent)) : 'no such box'); return; }
  s.value = o.value; s.dispatchEvent(new W.Event('change', { bubbles: true })); await settle(); };
const chips = () => [...doc.querySelectorAll('#uiChips:not([hidden]) .fchip')].map(c => c.firstChild.textContent.trim());
const note = () => { const n = main().querySelector('.note.lost'); return n ? [n.getAttribute('data-lost'), n.textContent] : null; };
const svcAll = async on => { click(doc.querySelector('[data-fkey="fdd:svc"]')); await settle(); click(doc.querySelector('[data-act=fsvcall][data-v="' + (on ? 1 : 0) + '"]')); await settle(); click(doc.querySelector('[data-fkey="fdd:svc"]')); await settle(); };
const svc = async (i, on) => { const b = doc.querySelector('#uiFdd-svc input[data-act=svc][data-i="' + i + '"]'); if (b.checked !== on) { b.checked = on; b.dispatchEvent(new W.Event('change', { bubbles: true })); await settle(); } };
const svcI = name => String(tt.SP.SERVICES.indexOf(name));   // a service's switch, by its place in the list (USAF 0, USN (USN CV) 5)
// a chip's ✕; with no such chip, a failure is recorded and the run goes on
const chipX = async text => { const c = [...doc.querySelectorAll('#uiChips .fchip')].find(x => x.firstChild.textContent.trim() === text);
  if (!c) { C.chk('a chip “' + text + '” to take off', false, J(chips())); return; } click(c.querySelector('button')); await settle(); };
// what each view lists: its requirements' titles (SRRB: its plan events' titles), or its "nothing" line
const LIST = {
  find: () => [...main().querySelectorAll('#uiFindRes tbody tr .tg')].map(b => b.textContent),
  cal: () => [...main().querySelectorAll('table.calt tbody tr[data-rk] .tg')].map(b => b.textContent),
  charts: () => { const c = doc.getElementById('uiChCount'); return c ? c.textContent.split('.')[0] : (main().querySelector('p.none') || {}).textContent; },
  srrb: () => [...main().querySelectorAll('#uiSrrbT tr[data-srrb] .tg')].map(b => b.textContent),
};
const NONE = { find: [], cal: [], charts: 'No requirement is counted.', srrb: [] };
const WHAT = { find: 'requirement', cal: 'requirement', charts: 'requirement', srrb: 'SRRB requirement' };
const ACT = { find: 'findf', cal: 'calf', charts: 'chf', srrb: 'srrbf' };
const LAB = { find: 'PMO', cal: 'PMO', charts: 'PMO', srrb: 'Choose your PMO' };   // the box's label, which its chip begins with

try {
  tt.SP.applyImport(await tt.SP.parseFiles([{ name: 'om.csv', data: csv(OM) }], { now: '2026-11-09T12:00:00.000Z' }));
  tt.SP.setSettings({ asOf: '2026-10' });
  await settle(60);
  // ==================================================================== the reviewer's flow, on each of the four views
  // PMO Propulsion (PP), then Services None (nothing is counted), then USAF ticked: PP comes back, narrowed to Heron Tools
  const PP_USAF = { find: ['Heron Tools'], cal: ['Heron Tools'], charts: '1 requirement', srrb: ['Tools'] };
  for (const v of ['find', 'cal', 'charts', 'srrb']) {
    await view(v);
    const k = ACT[v] + ':pmo';
    await pick(k, PP);
    C.eq(v + ': PMO Propulsion (PP) picked', [picked(k), chips()], [PP, [LAB[v] + ': ' + PP]]);
    await svcAll(false);
    C.eq(v + ': Services None: the box keeps Propulsion (PP), said to show nothing', picked(k), PP + ' (no items shown)');
    C.chk(v + ': … and its chip says so, with a chip for each service left out', chips().includes(LAB[v] + ': ' + PP + ' (no items shown)') && chips().filter(c => / left out$/.test(c)).length >= 6, J(chips()));
    const n = note();
    C.chk(v + ': … and the view says the filter stays chosen', !!n && n[0] === PP && n[1].startsWith(one(PP, WHAT[v])), J(n));
    C.eq(v + ': … and nothing is listed', LIST[v](), NONE[v]);
    await svc(svcI('USAF'), true);
    C.eq(v + ': USAF ticked: Propulsion (PP) is still the pick, and the list is its USAF requirement', [picked(k), LIST[v](), note()], [PP, PP_USAF[v], null]);
    await chipX(LAB[v] + ': ' + PP);
    C.eq(v + ': its chip’s ✕ puts the box back at All', picked(k), 'All');
    if (picked(k) !== 'All') await pick(k, 'All');
    await svcAll(true);
  }
  // SRRB with every service off and no box picked draws no boxes, as before (a control)
  await view('srrb'); await svcAll(false);
  C.chk('SRRB, Services None, nothing picked: the page says nothing is marked Yes and draws no boxes, as before',
    !!doc.getElementById('uiSrrbEmpty') && !box('srrbf:pmo') && !note(), main().textContent.slice(0, 200));
  await svcAll(true);
  // ... and with a pick kept, its box is drawn, so it is seen and can be taken off
  await pick('srrbf:pmo', SE); await svcAll(false);
  C.eq('SRRB, Services None, Support Equipment (SE) picked: its box and note are drawn, and the page says nothing is marked Yes among what the bar shows',
    [picked('srrbf:pmo'), (note() || [])[0], (doc.getElementById('uiSrrbNone') || {}).textContent], [SE + ' (no items shown)', SE, 'No plan event is marked Yes in the SRRB column among what the filter bar shows.']);
  C.chk('… with Clear filters, its own button, named in the note', /Clear all or Clear filters takes it off\.$/.test((note() || [])[1] || ''), J(note()));
  click(doc.querySelector('[data-act=srrbclear]'), 'SRRB’s Clear filters'); await settle();
  C.eq('… which takes it off', [tt.ev('ui.srrb.pmo'), !!doc.getElementById('uiSrrbEmpty')], [null, true]);
  await svcAll(true);

  // ==================================================================== one switch, not all: the others stay listed
  await view('find');
  await pick('findf:pmo', SE);
  C.eq('Requirements, Support Equipment (SE): Gull Stands', LIST.find(), ['Gull Stands']);
  await svc(svcI('USN (USN CV)'), false);
  C.eq('USN (USN CV) left out: SE is kept, said to show nothing, and the other PMOs are still offered', [picked('findf:pmo'), [...box('findf:pmo').options].map(o => o.textContent.trim()), (note() || [])[0], LIST.find()],
    [SE + ' (no items shown)', ['All', AV, PP, SE + ' (no items shown)'], SE, []]);
  await svc(svcI('USN (USN CV)'), true);
  C.eq('USN (USN CV) back: SE again, and the list is its own', [picked('findf:pmo'), LIST.find(), note()], [SE, ['Gull Stands'], null]);
  // Clear all takes a kept pick off with the rest, and says so
  await svc(svcI('USN (USN CV)'), false);
  click(doc.querySelector('.fclear')); await settle();
  C.eq('Clear all with SE kept: the box back at All, every service counted, the whole list, and the message names both',
    [picked('findf:pmo'), LIST.find().length, (doc.getElementById('uiMsg') || {}).textContent.trim()], ['All', 5, 'Clear all: USN (USN CV) is counted again; PMO is back at All.']);

  // ==================================================================== two picks kept at once
  await view('cal');
  await pick('calf:pmo', AV); await pick('calf:fy', 'FY2028');
  C.eq('Award calendar, AV in FY2028: Finch Kit', LIST.cal(), ['Finch Kit']);
  await svc(svcI('USAF'), false);
  C.eq('USAF left out: both kept, both said', [picked('calf:pmo'), picked('calf:fy'), (note() || [])[0], LIST.cal()], [AV + ' (no items shown)', 'FY2028 (no items shown)', AV + '|FY2028', []]);
  C.chk('… in one sentence', ((note() || [])[1] || '').startsWith(many(AV + ' and FY2028', 'requirement')), J(note()));
  await svc(svcI('USAF'), true);
  C.eq('USAF back: both picks hold, and the list is Finch Kit again', [picked('calf:pmo'), picked('calf:fy'), LIST.cal(), note()], [AV, 'FY2028', ['Finch Kit'], null]);

  // ==================================================================== My PMO: its office and its FY
  // An office this browser remembers that the data never had still falls back to the first office (a control). A switch that
  // leaves the office nothing, with other offices still listed, set it to the first office and its FY to All; both are kept.
  // (this jsdom page has no storage, so the office storage would hand My PMO is set as the page reads it: ui.pmo.key)
  tt.ev("ui.pmo.key = 'no such office'");
  await view('mypmo');
  C.eq('My PMO, remembering an office this data has not got: the first office, and nothing kept', [picked('pmof:pmo'), note()], [AV, null]);
  await pick('pmof:fy', 'FY2028');
  C.eq('My PMO, Air Vehicle (AV) in FY2028: Finch Kit', [...main().querySelectorAll('table.findt tbody .tg')].map(b => b.textContent), ['Finch Kit']);
  await svc(svcI('USAF'), false);
  C.eq('USAF left out: the office and its FY are kept, each said to show nothing, and the heading is still the office',
    [picked('pmof:pmo'), picked('pmof:fy'), (note() || [])[0], main().querySelector('h2.ovtitle').textContent, main().querySelectorAll('table.findt tbody tr').length],
    [AV + ' (no items shown)', 'FY2028 (no items shown)', AV + '|FY2028', AV, 0]);
  C.chk('… and the page says so: another pick, not Clear all, moves off the office', ((note() || [])[1] || '') === 'The PMO chosen, ' + AV + ', has no requirement that counts with these switches. It stays chosen, '
    + 'and so does FY2028, so its requirements come back when the switches show them; pick another PMO to see that one.', J(note()));
  C.chk('… and the other offices are still offered', [...box('pmof:pmo').options].map(o => o.textContent.trim()).join('|') === [PP, SE, AV + ' (no items shown)'].join('|'), J([...box('pmof:pmo').options].map(o => o.textContent)));
  await svc(svcI('USAF'), true);
  C.eq('USAF back: Air Vehicle (AV) in FY2028 again, Finch Kit', [picked('pmof:pmo'), picked('pmof:fy'), [...main().querySelectorAll('table.findt tbody .tg')].map(b => b.textContent), note()], [AV, 'FY2028', ['Finch Kit'], null]);
  await pick('pmof:pmo', PP);
  C.eq('another office with no FY2028 takes the FY off, as before', [picked('pmof:pmo'), picked('pmof:fy'), note()], [PP, 'All', null]);
  await pick('pmof:fy', 'FY2027'); await pick('pmof:pmo', AV);
  C.eq('… and one with that year keeps it, as before', [picked('pmof:pmo'), picked('pmof:fy')], [AV, 'FY2027']);
  await pick('pmof:fy', 'All');

  // ==================================================================== a new pull without the PMO picked
  await view('charts');
  await pick('chf:pmo', SE);
  C.eq('Charts, Support Equipment (SE)', LIST.charts(), '1 requirement');
  tt.SP.applyImport(await tt.SP.parseFiles([{ name: 'om.csv', data: csv(OM.filter(r => r.PMO !== SE)) }], { now: '2026-11-10T12:00:00.000Z' }));
  await settle(80);
  C.eq('a new pull with no SE row: the pick is kept and said, by the name it was picked under', [picked('chf:pmo'), (note() || [])[0], LIST.charts()], [SE + ' (no items shown)', SE, 'No requirement is counted.']);
  C.eq('no script error', tt.errors.filter(e => !/^Not implemented/.test(String(e))), []);
} catch (e) {
  C.chk('the run stopped before the end: ' + String((e && e.stack) || e).split('\n').slice(0, 3).join(' | '), false);
} finally {
  tt.close();
}
C.done();
