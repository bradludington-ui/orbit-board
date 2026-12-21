// Find a requirement and the quiet frame (CONTRACT §20). Every expectation is worked by hand from the small invented plan
// below, and the list is held to the Summary of the same page: what the requirements add up to is what a block states.
//
//   node apex/test/find.test.mjs
process.env.TZ = 'America/New_York';
import { loadTool, pageHtml, checks } from './harness.mjs';

const C = checks('find');
const J = x => JSON.stringify(x);
const settle = (ms = 20) => new Promise(res => setTimeout(res, ms));
const NOW = '2026-11-09T12:00:00.000Z';
const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description',
  'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC', 'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code',
  'IPT', 'Spares WBS', 'Quantity', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];   // CONTRACT §2, restated
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => q(o[h])).join(','))).join('\n');
const baeCsv = rows => ['Budget Name,Budget FY Numeric,Budget Approved Amount,Budget Authorized Amount'].concat(rows.map(r => r.map(q).join(','))).join('\n');
const EX = 'Actual Execution is allocated', NA = 'Not Allocated';
const row = (FY, ccar, Title, Budget, pe, Date, Amount, Alloc, PMO) => ({ FY, 'CCaR No': ccar, Title, Budget, 'Plan Event': pe, Date, Amount, Alloc, PMO: PMO || 'Air Vehicle (AV)' });
const B_OM = 'USAF O&M- Tessa Base Discretionary AV', B_SP = 'USAF APN Spares Tessa Base Initial';
// Data through Oct-2026. Seven requirements:
//   O&M FY2026  Tessa C  2.0M awarded Dec 2025                                   -> Awarded
//               Tessa D  2.0M planned Dec 2026                                   -> Dec 2026
//   O&M FY2027  Garnet Rework  0.7M, no date                                     -> No date
//               Tessa A  3.0M awarded Oct 2026                                   -> Awarded
//               Tessa B  5.0M planned Mar 2027                                   -> Mar 2027
//               Tessa F  1.0M awarded Oct 2026; 0.5M planned Aug 2026 (closed, not awarded); 2.0M planned Feb 2027 -> Was Aug 2026
//   Initial Spares FY2027  Tessa E  1.0M planned Jun 2027, another PMO           -> Jun 2027
const OM = [
  row(2027, 'TS0001', 'Tessa A', B_OM, 'T1', '2026-10-15', '3000000', EX),
  row(2027, 'TS0002', 'Tessa B', B_OM, 'T2', '2027-03-10', '5000000', NA),
  row(2026, 'TS0003', 'Tessa C', B_OM, 'T3', '2025-12-01', '2000000', EX),
  row(2026, 'TS0004', 'Tessa D', B_OM, 'T4', '2026-12-05', '2000000', NA),
  row(2027, 'TS0006', 'Tessa F', B_OM, 'T6 lot one', '2026-10-05', '1000000', EX),
  row(2027, 'TS0006', 'Tessa F', B_OM, 'T6 lot two', '2026-08-10', '500000', NA),
  row(2027, 'TS0006', 'Tessa F', B_OM, 'T6 lot three', '2027-02-01', '2000000', NA),
  row(2027, 'TS0007', 'Garnet Rework', B_OM, 'T7', '', '700000', NA),
];
const SPR = [row(2027, 'TS0005', 'Tessa E', B_SP, 'T5', '2027-06-01', '1000000', NA, 'Propulsion (PP)')];
const D = d => Math.round(d * 100);
const WANT = [   // [block, title, CCaR, planned, awarded, still to award, state, next]
  ['om|2026', 'Tessa C', 'TS0003', D(2e6), D(2e6), 0, 'awarded', null],
  ['om|2026', 'Tessa D', 'TS0004', D(2e6), 0, D(2e6), 'planned', '2026-12'],
  ['om|2027', 'Garnet Rework', 'TS0007', D(0.7e6), 0, D(0.7e6), 'nodate', null],
  ['om|2027', 'Tessa A', 'TS0001', D(3e6), D(3e6), 0, 'awarded', null],
  ['om|2027', 'Tessa B', 'TS0002', D(5e6), 0, D(5e6), 'planned', '2027-03'],
  ['om|2027', 'Tessa F', 'TS0006', D(3.5e6), D(1e6), D(2.5e6), 'late', '2026-08'],
  ['sp|2027', 'Tessa E', 'TS0005', D(1e6), 0, D(1e6), 'planned', '2027-06'],
];

async function boot(html) {
  const tt = loadTool({ html });
  const W = tt.window, doc = W.document;
  for (let i = 0; i < 200 && !doc.getElementById('uiMain'); i++) await settle(5);
  const T = {
    t: tt, W, doc, SP: tt.SP, main: () => doc.getElementById('uiMain'),
    click(el) { el.dispatchEvent(new W.MouseEvent('click', { bubbles: true })); },
    async view(v) { T.click(doc.querySelector('[data-act=view][data-v="' + v + '"]')); await settle(); return T.main(); },
    async type(s) { const b = doc.getElementById('uiFindQ'); b.focus(); b.value = s; b.dispatchEvent(new W.Event('input', { bubbles: true })); await settle(); return T.main(); },
    async pick(f, label) { const s = T.main().querySelector('select[data-f=' + f + ']'); s.value = [...s.options].find(o => o.textContent === label).value; s.dispatchEvent(new W.Event('change', { bubbles: true })); await settle(); return T.main(); },
    rows: () => [...T.main().querySelectorAll('#uiFindRes tbody tr')].map(tr => { const n = [...tr.querySelectorAll('td.n')].map(td => Number(td.getAttribute('data-c') || 0));
      return [tr.querySelector('.tg').textContent, tr.querySelector('.fsub').textContent, tr.children[1].textContent, n[0], n[1], n[2], tr.querySelector('.when').textContent]; }),
    pressed: () => (doc.querySelector('#uiNav [aria-pressed=true]') || { getAttribute: () => '' }).getAttribute('data-v'),
    errors: () => tt.errors.filter(e => !/^Not implemented: (Window's scrollTo\(\) method|HTMLInputElement\.prototype\.click)/.test(String(e))),
  };
  return T;
}
const files = bae => [{ name: 'om.csv', data: csv(OM) }, { name: 'sp.csv', data: csv(SPR) }].concat(bae ? [{ name: 'bae.csv', data: baeCsv(bae) }] : []);
const modelOf = T => T.SP.buildModel(T.SP.state.pulls.current, T.SP.state.settings, T.SP.getView ? T.SP.getView() : T.SP.defaultView(), T.SP.state.bae && T.SP.state.bae.current);

try {
  // ============================================================================================ an empty file
  {
    const T = await boot(pageHtml({}));
    C.chk('an empty file opens with the Manage data bar open, since the first thing to do is import', !T.doc.getElementById('uiManage').hidden
      && T.doc.getElementById('uiManageBtn').getAttribute('aria-expanded') === 'true' && !!T.doc.querySelector('#uiManage [data-act=import]'));
    C.chk('… and no month to read yet', T.doc.getElementById('uiAsOfText').textContent === '');
    T.t.close();
  }

  // ============================================================================================ the list, with no report
  let saved = null;
  {
    const T = await boot(pageHtml({}));
    T.SP.applyImport(await T.SP.parseFiles(files(null), { now: NOW }));
    T.SP.setSettings({ asOf: '2026-10' });
    await settle(40);
    // the page opens on the Overview, the Summary's table at its top (§99; §29 had it open on the Summary); Find a requirement
    // is first under Explore (§83: Briefing is first in the menu)
    C.eq('the page opens on the Overview, the Summary’s table at its top', [T.pressed(), T.main().className, !!T.main().querySelector('.ovsum table.top')], ['overview', 'ov', true]);
    await T.view('find');
    C.eq('Find a requirement is one click away, first under Explore', [T.pressed(), T.main().className, !!T.doc.getElementById('uiFindQ'), (T.doc.querySelector('#uiNav .navg[aria-label="Explore"] button') || {}).getAttribute?.('data-v'), T.doc.querySelector('#uiNav button').getAttribute('data-v')], ['find', 'ov', true, 'find', 'pulse']);   // §110 Sustainment Pulse is the menu's first entry
    // ---------------------------------------------------------------- §30 when the data was uploaded, at the top
    { const U = T.SP.uploadAge, pick = x => x && [x.newest, x.oldest, x.age, x.ageOldest, x.level, x.text, x.more];
      C.eq('uploaded today', pick(U(['2026-11-16'], '2026-11-16')), ['2026-11-16', '2026-11-16', 0, 0, 'fresh', 'Data uploaded 16 Nov 2026 · today', '']);
      C.eq('uploaded yesterday', pick(U(['2026-11-15', '2026-11-15'], '2026-11-16')).slice(2), [1, 1, 'fresh', 'Data uploaded 15 Nov 2026 · yesterday', '']);
      C.eq('seven days is still fresh; eight is past a week', [U(['2026-11-09'], '2026-11-16').level, pick(U(['2026-11-08'], '2026-11-16')).slice(2, 6)], ['fresh', [8, 8, 'aging', 'Data uploaded 8 Nov 2026 · 8 days ago']]);
      C.eq('thirty days is past a week; thirty-one is old, across a month end', [U(['2026-10-17'], '2026-11-16').level, pick(U(['2026-10-16'], '2026-11-16')).slice(2, 6)], ['aging', [31, 31, 'old', 'Data uploaded 16 Oct 2026 · 31 days ago']]);
      C.eq('pulls of different days: the newest is named, the oldest said beside it, and the oldest decides the colour',
        pick(U(['2026-11-14', '2026-10-01', '2026-11-16'], '2026-11-16')), ['2026-11-16', '2026-10-01', 0, 46, 'old', 'Data uploaded 16 Nov 2026 · today', 'oldest pull 1 Oct 2026, 46 days ago']);
      C.eq('a clock behind the import never reads as a day in the future', pick(U(['2026-11-16'], '2026-11-15')).slice(2, 4), [0, 0]);
      C.eq('no day that reads, no line', [U([], '2026-11-16'), U(['soon'], '2026-11-16'), U(['2026-11-16'], '')], [null, null, null]);
      const el = T.doc.getElementById('uiUpd'), d = iso => { const x = new Date(iso); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
      const want = U([d(NOW)], d(new Date().toISOString()));
      C.eq('the top bar says it, beside the Data through month, in the colour of its age', [el.hidden, el.textContent, el.className, el.previousElementSibling.id], [false, want.text, 'upd upd-' + want.level, 'uiAsOfText']);
      C.chk('… and its tooltip names each pull’s import', /^O&M imported \d{4}-\d{2}-\d{2} .*; Initial Spares imported /.test(el.title), el.title); }
    const R = T.SP.requirementsOf(modelOf(T));
    C.eq('the requirements, each worked by hand: money, state and the next month to award',
      R.map(r => [r.ap + '|' + r.fy, r.title, r.ccar, r.planned, r.awarded, r.remaining, r.state, r.next]), WANT);
    const F = R.find(r => r.ccar === 'TS0006');
    C.eq('a requirement’s plan events run by month, each with its money and whether it is awarded or late',
      F.events.map(e => [e.pe, e.ym, e.cents, e.awarded, e.late]),
      [['T6 lot two', '2026-08', D(0.5e6), false, true], ['T6 lot one', '2026-10', D(1e6), true, false], ['T6 lot three', '2027-02', D(2e6), false, false]]);
    C.eq('a plan event with no date comes last and is never late', R.find(r => r.ccar === 'TS0007').events.map(e => [e.pe, e.ym, e.late]), [['T7', null, false]]);
    C.eq('the model as JSON does not carry the rows the list reads', J(modelOf(T)).includes('"rows":[{"d"'), false);
    // on screen
    C.eq('the list on screen, in the words a reader sees', T.rows(), [
      ['Tessa C', 'TS0003 · Air Vehicle (AV)', 'O&M FY26', D(2e6), D(2e6), 0, 'Awarded'],
      ['Tessa D', 'TS0004 · Air Vehicle (AV)', 'O&M FY26', D(2e6), 0, D(2e6), 'Dec 2026'],
      ['Garnet Rework', 'TS0007 · Air Vehicle (AV)', 'O&M FY27', D(0.7e6), 0, D(0.7e6), 'No date'],
      ['Tessa A', 'TS0001 · Air Vehicle (AV)', 'O&M FY27', D(3e6), D(3e6), 0, 'Awarded'],
      ['Tessa B', 'TS0002 · Air Vehicle (AV)', 'O&M FY27', D(5e6), 0, D(5e6), 'Mar 2027'],
      ['Tessa F', 'TS0006 · Air Vehicle (AV)', 'O&M FY27', D(3.5e6), D(1e6), D(2.5e6), 'Was Aug 2026'],
      ['Tessa E', 'TS0005 · Propulsion (PP)', 'Initial Spares FY27', D(1e6), 0, D(1e6), 'Jun 2027'],
    ]);
    // 2.0 + 2.0 + 0.7 + 3.0 + 5.0 + 3.5 + 1.0 = 17.2 planned; 2.0 + 3.0 + 1.0 = 6.0 awarded; 11.2 still to award
    C.eq('the count line adds them up: 17.20M planned, 6.00M awarded, 11.20M still to award',
      T.doc.getElementById('uiFindCount').textContent, '7 requirements · Planned 17.20 · Awarded 6.00 · Still to award 11.20 ($M)');
    // against the Summary of the same page: a block's requirements add up to the block
    const sum = [...(await T.view('overview')).querySelectorAll('table.top tr[data-bk]')].filter(tr => tr.getAttribute('data-bk') !== 'total')
      .map(tr => [tr.getAttribute('data-bk'), ...[...tr.querySelectorAll('td.n[data-c]')].map(td => Number(td.getAttribute('data-c')))]);
    for (const [k, approved, , obligated] of sum) {
      const mine = R.filter(r => r.ap + '|' + r.fy === k);
      C.eq(k + ': its requirements add up to the Summary’s Approved and Obligated', [mine.reduce((s, r) => s + r.planned, 0), mine.reduce((s, r) => s + r.awarded, 0)], [approved, obligated]);
    }
    await T.view('find');
    // typing narrows the list and leaves the keyboard in the box
    let m = await T.type('garn');
    C.eq('typing part of a title finds it', T.rows().map(r => r[0]), ['Garnet Rework']);
    C.chk('… and the box keeps the keyboard and what was typed', T.doc.activeElement === T.doc.getElementById('uiFindQ') && T.doc.getElementById('uiFindQ').value === 'garn');
    await T.type('ts0002'); C.eq('a CCaR number finds it', T.rows().map(r => r[0]), ['Tessa B']);
    await T.type('lot three'); C.eq('a plan event finds its requirement', T.rows().map(r => r[0]), ['Tessa F']);
    await T.type('tessa 2026'); C.eq('every word must be there: "tessa 2026" is the FY26 requirements', T.rows().map(r => r[0]), ['Tessa C', 'Tessa D']);
    m = await T.type('zzz');
    C.chk('nothing found is said, with a way back', /No requirement matches/.test(m.textContent) && !!m.querySelector('[data-act=findclear]'));
    T.click(m.querySelector('[data-act=findclear]')); await settle();
    C.eq('Clear the search brings every requirement back', T.rows().length, 7);
    // the pickers
    await T.pick('ap', 'Initial Spares'); C.eq('the Appropriation picker', T.rows().map(r => r[0]), ['Tessa E']);
    await T.pick('ap', 'All'); await T.pick('fy', 'FY26'); C.eq('the FY picker', T.rows().map(r => r[0]), ['Tessa C', 'Tessa D']);
    await T.pick('fy', 'All'); await T.pick('pmo', 'Propulsion (PP)'); C.eq('the PMO picker', T.rows().map(r => r[0]), ['Tessa E']);
    m = await T.pick('pmo', 'All');
    // review I12: a Projected award picker (All first, as the others) and an Order picker, whose first choice is the list's own order
    C.eq('All is offered first in each picker and shows everything', [T.rows().length, ...[...m.querySelectorAll('#uiPicks select, .findbar select')].map(s => s.options[0].textContent)], [7, 'All', 'All', 'All', 'All', 'Appropriation, FY, title']);
    C.eq('§78 the PMO, Appropriation and FY boxes are in the bar at the top; Projected award and Order stay with the search box',
      [[...m.querySelectorAll('#uiPicks select')].map(s => s.getAttribute('data-f')), [...m.querySelectorAll('.findbar select')].map(s => s.getAttribute('data-f'))], [['pmo', 'ap', 'fy'], ['st', 'ord']]);
    // opening one
    C.chk('before one is picked the side panel says so', /Pick a requirement/.test(T.doc.getElementById('uiFindDet').textContent));
    T.click([...m.querySelectorAll('#uiFindRes .tg')].find(b => b.textContent === 'Tessa F')); await settle();
    const det = T.doc.getElementById('uiFindDet');
    // §66: one line per plan event, most money first, a word only when it is Awarded, Part awarded or Late; each opens to its months
    const evRows = () => [...det.querySelectorAll('.fevg')].map(g => [g.querySelector('.fevn').textContent.replace(/\s+/g, ' ').trim(), g.querySelector('.fevm').textContent,
      [...g.querySelectorAll('.fmon')].map(x => x.textContent.replace(/\s+/g, ' ').trim())]);
    C.eq('the one picked lists its plan events, most money first, each with its months in words', evRows(),
      [['T6 lot three', '2.00', ['Feb 20272.00']], ['T6 lot one Awarded', '1.00', ['Oct 2026 · awarded1.00']], ['T6 lot two Late', '0.50', ['Aug 2026 · not awarded0.50']]]);
    C.chk('… each closed until clicked', [...det.querySelectorAll('.fevg')].every(g => !g.open));
    C.eq('… and its money, and where it sits on one line', [[...det.querySelectorAll('.ffig div')].map(k => k.textContent), /^[^ ·]+ · O&M FY27 · Air Vehicle \(AV\)$/.test(det.querySelector('.fctx').textContent)],
      [['Planned ($M)3.50', 'Awarded ($M)1.00', 'Still to award ($M)2.50'], true]);
    C.eq('… the bar says how much is awarded', [det.querySelector('.fbar').getAttribute('aria-label'), det.querySelector('.fbar i').style.width], ['29% of the planned money awarded', '29%']);
    C.eq('… and its budget folded behind its count', [det.querySelector('.fref summary').textContent, det.querySelector('.fref').open, /O&M/.test(det.querySelector('.frefl').textContent)], ['1 budget', false, true]);
    C.chk('… with nothing else on it', !det.querySelector('.kv, .fevs'));
    C.chk('its row is marked as the one open', T.main().querySelector('#uiFindRes tr.cur .tg').textContent === 'Tessa F'
      && T.main().querySelector('#uiFindRes tr.cur .tg').getAttribute('aria-expanded') === 'true');
    T.click(det.querySelector('[data-act=view]')); await settle();
    C.eq('Open O&M spend plan goes to the O&M view', T.pressed(), 'om');
    m = await T.view('find');
    C.chk('coming back, the one picked is still open', T.doc.getElementById('uiFindDet').querySelector('h3').textContent.startsWith('Tessa F'));
    // a month that has not closed is not late: with Data through Jul-2026, August is still to come
    T.SP.setSettings({ asOf: '2026-07' }); await settle(40);
    C.eq('with Data through Jul-2026, a plan event in August is projected, not late', T.rows().find(r => r[0] === 'Tessa F')[6], 'Aug 2026');
    T.SP.setSettings({ asOf: '2026-10' }); await settle(40);
    // the switches: every row here is USAF
    C.chk('§78 the switches are in the bar at the top of the view, in Services ▾, closed', !!m.querySelector('#uiFilters #uiFdd-svc input[data-act=svc]') && T.doc.getElementById('uiFdd-svc').hidden);
    T.doc.querySelector('input[data-act=svc][data-i="0"]').click(); await settle(40);
    m = T.main();
    C.chk('with USAF switched off no requirement is counted, and the page says what is shown', /^0 requirements/.test(T.doc.getElementById('uiFindCount').textContent)
      && !!m.querySelector('.ovshown.filtered') && /^5 of 6$|^\d+ of \d+$/.test(T.doc.querySelector('[data-fkey="fdd:svc"] b').textContent)
      && T.doc.querySelector('[data-fkey="fdd:svc"]').classList.contains('on') && /USAF left out/.test(T.doc.getElementById('uiChips').textContent));
    T.doc.querySelector('input[data-act=svc][data-i="0"]').click(); await settle(40);
    C.eq('no script error', T.errors(), []);
    saved = JSON.parse(J(T.SP.state));
    T.t.close();
  }

  // ============================================================================================ a reader opens the saved file
  {
    const T = await boot(pageHtml({ state: saved }));
    C.eq('a file that holds a plan opens on the Overview, with the Summary’s table drawn', [T.pressed(), !!T.main().querySelector('.ovsum table.top')], ['overview', true]);
    await T.view('find');
    C.eq('… and Find a requirement lists its seven requirements', [T.pressed(), T.rows().length], ['find', 7]);
    C.chk('… with the Manage data bar closed: no dates to set, no Import, no Save in sight', T.doc.getElementById('uiManage').hidden
      && T.doc.getElementById('uiManageBtn').getAttribute('aria-expanded') === 'false' && T.doc.getElementById('uiManage').contains(T.doc.getElementById('uiAsOf'))
      && T.doc.getElementById('uiManage').contains(T.doc.querySelector('[data-act=save]')) && T.doc.getElementById('uiManage').contains(T.doc.querySelector('[data-act=import]')));
    C.eq('… the month the figures run to, as words', T.doc.getElementById('uiAsOfText').textContent, 'Data through Oct-2026');
    C.chk('… "Saved" not shown to a reader, Export and Help in the top bar', T.doc.getElementById('uiSave').hidden && T.doc.getElementById('uiSave').textContent === 'Saved'
      && !T.doc.getElementById('uiManage').contains(T.doc.querySelector('[data-act=export]')) && !T.doc.getElementById('uiManage').contains(T.doc.getElementById('uiHelp')));
    const sb = () => T.doc.querySelector('[data-fkey="fdd:svc"]');
    C.chk('… §78 the switches behind Services ▾ and Lanes ▾, each saying what is shown, closed, and no chips', T.doc.getElementById('uiFdd-svc').hidden && T.doc.getElementById('uiFdd-lane').hidden
      && /^Services All \d+$/.test(sb().textContent.trim()) && /^Lanes Both$/.test(T.doc.querySelector('[data-fkey="fdd:lane"]').textContent.trim())
      && sb().getAttribute('aria-expanded') === 'false' && T.doc.getElementById('uiChips').hidden && T.doc.querySelector('.fclear').hidden);
    T.click(sb()); await settle();
    C.chk('Services ▾ opens its checkboxes, grouped, with All and None', !T.doc.getElementById('uiFdd-svc').hidden && sb().getAttribute('aria-expanded') === 'true'
      && T.doc.querySelectorAll('#uiFdd-svc input[data-act=svc]').length >= 6 && /Air Force/.test(T.doc.getElementById('uiFdd-svc').textContent) && !!T.doc.querySelector('[data-act=fsvcall][data-v="0"]'));
    T.click(sb()); await settle();
    C.chk('… and closes again', T.doc.getElementById('uiFdd-svc').hidden);
    T.doc.querySelector('input[data-act=lane][data-l="mand"]').click(); await settle(40);
    C.chk('a switch that is off: its box is outlined, a chip says so, and Clear all is offered, so a filtered page never hides what filtered it',
      T.doc.querySelector('[data-fkey="fdd:lane"]').classList.contains('on') && /Mandatory not counted/.test(T.doc.getElementById('uiChips').textContent) && !T.doc.querySelector('.fclear').hidden);
    T.click(T.doc.querySelector('#uiChips [data-act=fchip]')); await settle(40);
    C.chk('the chip’s ✕ turns it back on', T.SP.getView().lane.mand !== false && T.doc.getElementById('uiChips').hidden);
    T.click(T.doc.getElementById('uiManageBtn')); await settle();
    C.chk('Manage data opens the bar: the two dates, Import, Save and the pulls line', !T.doc.getElementById('uiManage').hidden
      && T.doc.getElementById('uiManageBtn').getAttribute('aria-expanded') === 'true' && T.doc.getElementById('uiAsOf').value === '2026-10'
      && /O&M imported/.test(T.doc.getElementById('uiPulls').textContent) && !T.doc.getElementById('uiSave').hidden);
    C.eq('the menu’s groups', [...T.doc.querySelectorAll('#uiNav .navg')].map(g => [g.getAttribute('aria-label') || '', g.querySelectorAll('button').length]),
      [['Briefing', 5], ['Spend Plans', 5], ['Tools', 4], ['Explore', 5], ['Data checks', 3], ['Set up', 1]]   /* §76 Tools, §83 the order and Explore, §84 Performance to Plan, §86 last under Spend Plans, §90 the Monthly Outlook, §110 Sustainment Pulse, §114 Plan vs Actual last under Tools */);
    // §78 every view's own pickers move into the bar; nothing narrowing is left in the view below it
    const picks = () => [...T.doc.querySelectorAll('#uiPicks select')].map(x => (x.getAttribute('data-act') + ':' + (x.getAttribute('data-f') || '')));
    const PICKS = { find: ['findf:pmo', 'findf:ap', 'findf:fy'], mypmo: ['pmof:pmo', 'pmof:fy'], cal: ['calf:pmo', 'calf:ap', 'calf:fy'],
      charts: ['chf:pmo', 'chf:ap', 'chf:fy'], na: ['naf:ap', 'naf:fy', 'naf:pmo'], pmos: ['pmo:'], overview: [] };
    for (const [v, want] of Object.entries(PICKS)) {
      await T.view(v);
      C.eq('§78 ' + v + ': its pickers are in the bar, in its own order', picks(), want);
      C.chk('§78 ' + v + ': the bar is the first thing in the view, and no picker it moved is left behind',
        T.main().firstElementChild === T.doc.getElementById('uiFilters') && ![...T.main().querySelectorAll('select[data-f=pmo], select[data-f=ap], select[data-f=fy]')].some(x => !x.closest('#uiPicks')));
    }
    // a picker that narrows: outlined, a chip names it, Clear all offered; the chip's ✕ puts it back at All
    await T.view('find');
    const chipTxt = () => (T.doc.getElementById('uiChips').hidden ? '' : T.doc.getElementById('uiChips').textContent);
    await T.pick('fy', 'FY27');
    C.chk('§78 a picker set to FY27: its box is outlined, a chip says "FY: FY27", Clear all is offered, and the list narrows',
      T.doc.querySelector('#uiPicks select[data-f=fy]').closest('label').classList.contains('on') && /FY: FY27/.test(chipTxt())
      && !T.doc.querySelector('.fclear').hidden && T.rows().length === 5, chipTxt() + ' / ' + T.rows().length);
    await T.view('cal');
    C.chk('§78 each screen keeps its own picks: the Calendar’s FY is still All, and no chip shows there', T.doc.querySelector('#uiPicks select[data-f=fy]').selectedIndex === 0 && chipTxt() === '', chipTxt());
    await T.view('find');
    C.chk('… and back on Find, FY27 is still picked', T.doc.querySelector('#uiPicks select[data-f=fy]').selectedIndex > 0 && /FY: FY27/.test(chipTxt()));
    T.click([...T.doc.querySelectorAll('#uiChips [data-act=fchip]')].find(b => /FY/.test(b.getAttribute('aria-label')))); await settle(40);
    C.chk('§78 the chip’s ✕ puts the picker back at All, and the list holds all seven again', T.doc.querySelector('#uiPicks select[data-f=fy]').selectedIndex === 0 && chipTxt() === '' && T.rows().length === 7);
    // My PMO always shows one PMO: its box has no All, so it never reads as narrowing
    await T.view('mypmo');
    C.chk('§78 My PMO: its PMO box has no All, and choosing a PMO is no chip', !/^All/.test(T.doc.querySelector('#uiPicks select[data-f=pmo]').options[0].textContent) && chipTxt() === '');
    const mp = T.doc.querySelector('#uiPicks select[data-f=pmo]'); mp.selectedIndex = 1; mp.dispatchEvent(new T.W.Event('change', { bubbles: true })); await settle(40);
    C.chk('… even with the second PMO chosen', T.doc.querySelector('#uiPicks select[data-f=pmo]').selectedIndex === 1 && chipTxt() === '' && T.doc.querySelector('.fclear').hidden);
    // All and None in Services ▾
    await T.view('find');
    T.click(T.doc.querySelector('[data-fkey="fdd:svc"]')); await settle();
    T.click(T.doc.querySelector('[data-act=fsvcall][data-v="0"]')); await settle(40);
    const nSvc = T.doc.querySelectorAll('#uiFdd-svc input[data-act=svc]').length;
    C.chk('§78 None turns every service off: every box unticked, the button says None, a chip for each', [...T.doc.querySelectorAll('#uiFdd-svc input[data-act=svc]')].every(x => !x.checked)
      && T.doc.querySelector('[data-fkey="fdd:svc"] b').textContent === 'None' && T.doc.querySelectorAll('#uiChips [data-fkey^="fchip:svc:"]').length === nSvc, chipTxt());
    C.chk('… and the menu stays open to pick from', !T.doc.getElementById('uiFdd-svc').hidden);
    T.click(T.doc.querySelector('[data-act=fsvcall][data-v="1"]')); await settle(40);
    C.chk('§78 All turns every service back on', [...T.doc.querySelectorAll('#uiFdd-svc input[data-act=svc]')].every(x => x.checked) && chipTxt() === '' && /^All \d+$/.test(T.doc.querySelector('[data-fkey="fdd:svc"] b').textContent));
    // Esc and a click elsewhere close a drop-down
    T.doc.querySelector('#uiFdd-svc input[data-act=svc]').dispatchEvent(new T.W.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await settle();
    C.chk('§78 Esc closes the drop-down and leaves the keyboard on its button', T.doc.getElementById('uiFdd-svc').hidden && T.doc.activeElement === T.doc.querySelector('[data-fkey="fdd:svc"]'));
    T.click(T.doc.querySelector('[data-fkey="fdd:lane"]')); await settle();
    C.chk('Lanes ▾ opens', !T.doc.getElementById('uiFdd-lane').hidden);
    T.click(T.doc.getElementById('uiFindCount')); await settle();
    C.chk('§78 a click outside closes it', T.doc.getElementById('uiFdd-lane').hidden);
    // Clear all: every switch back on and every picker on this screen back at All, in one press
    await T.pick('pmo', 'Propulsion (PP)');
    T.doc.querySelector('input[data-act=svc][data-i="1"]').click(); await settle(40);     // ANG: no row here is ANG, so the PMO stays pickable
    T.doc.querySelector('input[data-act=lane][data-l="mand"]').click(); await settle(40);
    C.chk('three things narrow the page: three chips', T.doc.querySelectorAll('#uiChips [data-act=fchip]').length === 3, chipTxt());
    T.click(T.doc.querySelector('.fclear')); await settle(60);
    const V = T.SP.getView();
    C.chk('§78 Clear all: every service and both lanes counted, the PMO back at All, no chips, Clear all gone, all seven listed',
      Object.values(V.svc || {}).every(x => x !== false) && Object.values(V.lane || {}).every(x => x !== false) && T.doc.querySelector('#uiPicks select[data-f=pmo]').selectedIndex === 0
      && chipTxt() === '' && T.doc.querySelector('.fclear').hidden && T.rows().length === 7, chipTxt());
    C.chk('… and says exactly what it put back (review B3: it said every box was back at All, whatever it had left)',
      T.doc.getElementById('uiMsg').textContent.trim() === 'Clear all: USAF ANG and Mandatory are counted again; PMO is back at All.', T.doc.getElementById('uiMsg').textContent);
    C.eq('a reader’s file: no script error', T.errors(), []);
    T.t.close();
  }

  // ============================================================================================ with a BAE report
  {
    const T = await boot(pageHtml({}));
    T.SP.applyImport(await T.SP.parseFiles(files([[B_OM, 2027, 10000000, 6000000]]), { now: NOW }));
    T.SP.setSettings({ asOf: '2026-10' });
    await settle(40);
    C.chk('the report is on screen', !!(T.SP.state.bae && T.SP.state.bae.current));
    C.eq('a requirement’s Planned is its CCaR plan, with or without the BAE report',
      T.SP.requirementsOf(modelOf(T)).map(r => [r.ap + '|' + r.fy, r.title, r.ccar, r.planned, r.awarded, r.remaining, r.state, r.next]), WANT);
    T.t.close();
  }
} catch (e) {
  C.chk('the run stopped before the end: ' + String((e && e.stack) || e).split('\n').slice(0, 3).join(' | '), false);
}
C.done();
