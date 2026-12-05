// §81 Three small fixes from the screenshots of 5 Dec 2026 (Brad: "Go"). Invented data; every expectation is written out
// by hand from the rows below.
//   1. Help draws no filter bar: nothing on Help is narrowed by one, and it sat over the guide.
//   2. The empty Requirements list offers what puts it back. It said "Clear the search" with the Find box empty when a kept
//      pick or a switch had emptied the list, and that button reset every pick while saying it cleared the search. Now
//      "Clear the search" is offered while the box has words and empties the box alone; "Clear all" is offered while
//      anything else narrows, and is the filter bar's own Clear all.
//   3. The message line's note on unread Dates says the Import report lists each one (it said "see the Import report for
//      the dates it reads", which read as if the report listed the forms of date it reads).
//   4. The keeper's Help opens with the steps, in order, for whoever keeps the plan (Brad: "it can be updated without me").
//
//   node apex/test/polish-81.test.mjs
process.env.TZ = 'America/New_York';
import { loadTool, pageHtml, checks } from './harness.mjs';

const C = checks('polish-81');
const J = x => JSON.stringify(x);
const settle = (ms = 40) => new Promise(res => setTimeout(res, ms));
// the pull's 32 column headings (CONTRACT §2, restated), column Y headed SRRB in place of Quantity (§44)
const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description', 'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC',
  'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code', 'IPT', 'Spares WBS', 'SRRB', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => q(o[h])).join(','))).join('\n');
const AV = 'Air Vehicle (AV)', PP = 'Propulsion (PP)', SE = 'Support Equipment (SE)', NA = 'Not Allocated';
const USAF = 'USAF O&M- Tessa Base Discretionary', USN = 'USN CV O&M Tessa';
const row = (FY, ccar, Title, Budget, pe, Date, Amount, PMO) => ({ FY, 'CCaR No': ccar, Title, Budget, 'Plan Event': pe, Date, Amount, Alloc: NA, PMO });
// THE PULL (O&M, Data through Oct-2026):
//   FY2027  K1 Lark Repair   "Lot 1"   USAF    Jan 2027  1,000,000  AV
//           K2 Wren Overhaul "Phase I" USN CV  Feb 2027    300,000  PP
//           K4 Heron Tools   "Tools"   USAF    Mar 2027    400,000  PP
//           K5 Gull Stands   "Stands"  USN CV  Apr 2027    200,000  SE
//   FY2028  K3 Finch Kit     "Kit"     USAF    Nov 2027    500,000  AV
const OM = [row(2027, 'K1', 'Lark Repair', USAF, 'Lot 1', '2027-01-15', '1000000', AV), row(2027, 'K2', 'Wren Overhaul', USN, 'Phase I', '2027-02-16', '300000', PP),
  row(2027, 'K4', 'Heron Tools', USAF, 'Tools', '2027-03-10', '400000', PP), row(2027, 'K5', 'Gull Stands', USN, 'Stands', '2027-04-12', '200000', SE),
  row(2028, 'K3', 'Finch Kit', USAF, 'Kit', '2027-11-01', '500000', AV)];
const ALL5 = ['Finch Kit', 'Gull Stands', 'Heron Tools', 'Lark Repair', 'Wren Overhaul'];

const tt = loadTool({ html: pageHtml({}) });
const W = tt.window, doc = W.document;
const main = () => doc.getElementById('uiMain');
const click = (el, what) => { if (el) el.dispatchEvent(new W.MouseEvent('click', { bubbles: true })); else C.chk('a control to press: ' + (what || 'missing'), false); };
const view = async v => { click(doc.querySelector('[data-act=view][data-v="' + v + '"]'), 'view ' + v); await settle(); };
const box = k => doc.querySelector('#uiPicks select[data-fkey="' + k + '"]');
const picked = k => { const s = box(k); return s ? s.options[s.selectedIndex].textContent.trim() : null; };
const pick = async (k, label) => { const s = box(k), o = s && [...s.options].find(x => x.textContent.trim() === label);
  if (!o) { C.chk('a choice “' + label + '” in ' + k, false, s ? J([...s.options].map(x => x.textContent)) : 'no such box'); return; }
  s.value = o.value; s.dispatchEvent(new W.Event('change', { bubbles: true })); await settle(); };
const svcAll = async on => { click(doc.querySelector('[data-fkey="fdd:svc"]'), 'Services ▾'); await settle();
  click(doc.querySelector('[data-act=fsvcall][data-v="' + (on ? 1 : 0) + '"]'), 'Services ' + (on ? 'All' : 'None')); await settle();
  click(doc.querySelector('[data-fkey="fdd:svc"]'), 'Services ▾'); await settle(); };
const type = async text => { const b = doc.getElementById('uiFindQ'); if (!b) { C.chk('the Find box', false); return; }
  b.focus(); b.value = text; b.dispatchEvent(new W.Event('input', { bubbles: true })); await settle(80); };
const listed = () => [...main().querySelectorAll('#uiFindRes tbody tr .tg')].map(b => b.textContent).sort();
// the empty list's two buttons: [shown?, shown?] for Clear the search and Clear all (null: no such button)
const none = () => main().querySelector('#uiFindNone');
const btns = () => { const n = none(); if (!n) return null;
  const s = n.querySelector('[data-act=findclear]'), a = n.querySelector('[data-act=fclear]');
  return [s ? !s.hidden : null, a ? !a.hidden : null]; };
const msg = () => (doc.getElementById('uiMsg') || {}).textContent || '';

try {
  tt.SP.applyImport(await tt.SP.parseFiles([{ name: 'om.csv', data: csv(OM) }], { now: '2026-11-09T12:00:00.000Z' }));
  tt.SP.setSettings({ asOf: '2026-10' });
  await settle(60);

  // ==================================================================== 1. Help draws no filter bar
  await view('find');
  C.chk('Requirements: the filter bar is drawn, with the view’s PMO box in it', !!doc.querySelector('#uiFilters .filtbar') && !!box('findf:pmo'));
  click(doc.getElementById('uiHelp'), 'Help'); await settle();
  C.eq('Help: no filter bar, no Services ▾, no picks, no chips', [!!doc.querySelector('.filtbar'), !!doc.querySelector('[data-fkey="fdd:svc"]'),
    !!doc.getElementById('uiPicks'), !!doc.getElementById('uiChips'), (doc.getElementById('uiFilters') || {}).textContent], [false, false, false, false, '']);
  C.chk('… and Help is on screen', !!main().querySelector('#uiHelpToc'), main().textContent.slice(0, 120));
  // a switch set before Help is still set after it: Help does not touch what the bar holds
  click(doc.getElementById('uiHelp'), 'Help (back)'); await settle();
  C.chk('back from Help: the bar and the PMO box are back', !!doc.querySelector('#uiFilters .filtbar') && !!box('findf:pmo'));
  await svcAll(false);
  click(doc.getElementById('uiHelp'), 'Help'); await settle();
  C.chk('Help with Services None: still no bar', !doc.querySelector('.filtbar'));
  click(doc.getElementById('uiHelp'), 'Help (back)'); await settle();
  C.eq('… and back, Services None is still set, its button says so', (doc.querySelector('[data-fkey="fdd:svc"] b') || {}).textContent, 'None');
  await svcAll(true);

  // ==================================================================== 2. the empty Requirements list
  // a. words alone: Clear the search, and no Clear all (nothing else narrows)
  await type('zzz');
  C.eq('“zzz”: nothing listed; Clear the search offered, Clear all not', [listed(), btns()], [[], [true, false]]);
  click(none() && none().querySelector('[data-act=findclear]'), 'Clear the search'); await settle();
  C.eq('Clear the search: the box emptied, the keyboard in it, every requirement back',
    [doc.getElementById('uiFindQ').value, doc.activeElement && doc.activeElement.id, listed()], ['', 'uiFindQ', ALL5]);

  // b. words and a PMO: both offered; Clear the search empties the box and keeps the PMO
  await pick('findf:pmo', PP);
  C.eq('PMO Propulsion (PP): its two requirements', listed(), ['Heron Tools', 'Wren Overhaul']);
  await type('zzz');
  C.eq('… then “zzz”: nothing listed; both buttons offered', [listed(), btns()], [[], [true, true]]);
  click(none() && none().querySelector('[data-act=findclear]'), 'Clear the search'); await settle();
  C.eq('Clear the search: the box emptied, Propulsion (PP) still picked, its two requirements back',
    [doc.getElementById('uiFindQ').value, picked('findf:pmo'), listed()], ['', PP, ['Heron Tools', 'Wren Overhaul']]);

  // c. the screenshots' case: the Find box empty, a kept pick and a switch empty the list
  await svcAll(false);
  C.eq('Propulsion (PP) kept, Services None: nothing listed; Clear all offered, Clear the search not', [picked('findf:pmo'), listed(), btns()],
    [PP + ' (no items shown)', [], [false, true]]);
  click(none() && none().querySelector('[data-act=fclear]'), 'Clear all'); await settle();
  C.eq('Clear all: every service counted, the PMO back at All, every requirement back',
    [(doc.querySelector('[data-fkey="fdd:svc"] b') || {}).textContent, picked('findf:pmo'), listed()], ['All 6', 'All', ALL5]);
  C.chk('… and the message says what it put back, as the bar’s Clear all does', /^Clear all: /.test(msg()) && msg().includes('PMO'), msg());

  // d. a switch alone: Clear all only
  await svcAll(false);
  C.eq('Services None alone: nothing listed; Clear all offered, Clear the search not', [listed(), btns()], [[], [false, true]]);
  await svcAll(true);
  C.eq('Services All: every requirement back, no empty-list line', [listed(), !!none()], [ALL5, false]);

  // ==================================================================== 3. the note on unread Dates
  const BAD = [row(2027, 'K9', 'Plover Test', USAF, 'Test', '31/12/2027', '250000', AV)];
  const r = tt.SP.applyImport(await tt.SP.parseFiles([{ name: 'om.csv', data: csv(OM.concat(BAD)) }], { now: '2026-11-10T12:00:00.000Z' }));
  await settle(80);
  const line = String((r && r.message) || '');   // the import's message, as the message line prints it
  C.chk('an unread Date: the message says the Import report lists each one', line.includes('(the Import report lists each one).'), line.slice(0, 400));
  C.chk('… and no longer says “the dates it reads”', !line.includes('dates it reads'), line.slice(0, 400));

  // ==================================================================== 4. the steps, in order, for whoever keeps the plan
  // (Brad, 5 Dec 2026: "it can be updated without me"): second in the keeper's Help, each button it names a real one, and
  // left out of a view-only copy's Help (a copy cannot be updated)
  const STEPS = 'Updating the plan, step by step';
  click(doc.getElementById('uiHelp'), 'Help'); await settle();
  const heads = [...main().querySelectorAll('h3.sub')].map(h => h.textContent);
  C.eq('the keeper’s Help: the steps are the second section, listed second in its list of sections', [heads.indexOf(STEPS), [...main().querySelectorAll('#uiHelpToc a')].map(a => a.textContent).indexOf(STEPS)], [1, 1]);
  const sec = [...main().querySelectorAll('h3.sub')].find(h => h.textContent === STEPS);
  const ol = sec && sec.nextElementSibling && sec.nextElementSibling.nextElementSibling;
  const steps = ol && ol.tagName === 'OL' ? [...ol.children].map(li => li.textContent) : [];
  const first = w => steps.findIndex(t => t.includes(w));
  C.eq('… eight steps, in order: export, open, import, read the message, Data through, Save, publish the copy, a new version',
    ['Export the CCaR pulls', 'Open the plan’s APEX file', 'Import CCaR pull…', 'Read the message line', 'Data through', 'Press Save', 'Publish view-only copy…', 'Import from last version…'].map(first),
    [0, 1, 2, 3, 4, 5, 6, 7]);
  const named = ol ? [...ol.querySelectorAll('strong')].map(b => b.textContent) : [];
  const labels = new Set([...doc.querySelectorAll('button')].map(b => b.textContent.trim()));
  C.eq('… every button a step names is a button on this page (Data through is the box in Manage data)', named.filter(n => n !== 'Data through' && !labels.has(n)), []);
  C.chk('… and Data through is a box in Manage data', !!doc.querySelector('#uiManage #uiAsOf'));
  click(doc.getElementById('uiHelp'), 'Help (back)'); await settle();
  const cp = loadTool({ html: tt.SP.viewOnlyHtml('2026-11-10T13:00:00.000Z') });
  try {
    for (let i = 0; i < 100 && !cp.window.document.getElementById('uiHelp'); i++) await settle(10);
    click(cp.window.document.getElementById('uiHelp'), 'the copy’s Help'); await settle();
    const ch = [...cp.window.document.querySelectorAll('#uiMain h3.sub')].map(h => h.textContent);
    C.chk('a view-only copy’s Help leaves the steps out (a copy cannot be updated), and is drawn', ch.length > 5 && !ch.includes(STEPS), J(ch));
  } finally { cp.close(); }

  C.eq('no script error', tt.errors.filter(e => !/^Not implemented/.test(String(e))), []);
} catch (e) {
  C.chk('the run stopped before the end: ' + String((e && e.stack) || e).split('\n').slice(0, 3).join(' | '), false);
} finally {
  tt.close();
}
C.done();
