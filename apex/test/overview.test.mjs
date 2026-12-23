// APEX's Overview and frame (CONTRACT §18). The Overview works out nothing of its own, so these checks hold it two ways:
// against figures worked out by hand from a small invented plan, and against the Summary's table and the slide blocks of the
// same page, which it must never disagree with. Since §99 (Brad, 13 Dec 2026: "Let's merge Summary and Overview into an
// Overview section"; "Go with dropping the tiles") the Summary's table is the Overview's top, and its four tiles and status
// counts are gone. Every name and amount here is invented.
//
//   node apex/test/overview.test.mjs
process.env.TZ = 'America/New_York';
import { loadTool, pageHtml, checks } from './harness.mjs';
const fy2 = y => 'FY' + String(y).slice(-2);   // CONTRACT §96: a fiscal year reads FY27, worked out here, not by the page

const C = checks('overview');
const J = x => JSON.stringify(x);
const settle = (ms = 20) => new Promise(res => setTimeout(res, ms));
const NOW = '2026-11-09T12:00:00.000Z';
const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description',
  'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC', 'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code',
  'IPT', 'Spares WBS', 'Quantity', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];   // CONTRACT §2, restated
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => q(o[h])).join(','))).join('\n');
const BAE_H = ['Budget Name', 'Budget FY Numeric', 'Budget Approved Amount', 'Budget Authorized Amount', 'Budget Flex 01', 'Budget Flex 02', 'Budget Flex 03'];
const baeCsv = rows => [BAE_H.join(',')].concat(rows.map(r => BAE_H.map((_, i) => q(r[i])).join(','))).join('\n');
const EX = 'Actual Execution is allocated', NA = 'Not Allocated';
const row = (FY, ccar, Title, Budget, pe, Date, Amount, Alloc) => ({ FY, 'CCaR No': ccar, Title, Budget, 'Plan Event': pe, Date, Amount, Alloc, PMO: 'Air Vehicle (AV)' });
const B_OM = 'USAF O&M- Tessa Base Discretionary AV', B_SP = 'USAF APN Spares Tessa Base Initial';
// O&M FY2027: 8.0M planned, 3.0M obligated in October. O&M FY2026: 4.0M, 2.0M obligated. Initial Spares FY2027: 1.0M, none.
const OM = [
  row(2027, 'TS0001', 'Tessa A', B_OM, 'T1', '2026-10-15', '3000000', EX),
  row(2027, 'TS0002', 'Tessa B', B_OM, 'T2', '2027-03-10', '5000000', NA),
  row(2026, 'TS0003', 'Tessa C', B_OM, 'T3', '2025-12-01', '2000000', EX),
  row(2026, 'TS0004', 'Tessa D', B_OM, 'T4', '2026-12-05', '2000000', NA),
];
const SPR = [row(2027, 'TS0005', 'Tessa E', B_SP, 'T5', '2027-06-01', '1000000', NA)];
const D = d => Math.round(d * 100);
// Approved by appropriation added up, read off the page: the FY picker's one figure since §99 took the tiles away
const apSum = m => [...m.querySelectorAll('.ovaps tbody td[data-c]')].reduce((s, td) => s + Number(td.getAttribute('data-c')), 0);
// §99 the Overview holds no tile and no status count, and no way to a Summary page
const noTiles = m => !m.querySelector('.tiles, .tile, .ovstatus') && !m.querySelector('[data-v=summary]');

async function boot(files, opt = {}) {
  const tt = loadTool({ html: pageHtml({}) });
  const W = tt.window, doc = W.document;
  for (let i = 0; i < 200 && !doc.getElementById('uiMain'); i++) await settle(5);
  const T = {
    t: tt, W, doc, SP: tt.SP, main: () => doc.getElementById('uiMain'),
    click(el) { el.dispatchEvent(new W.MouseEvent('click', { bubbles: true })); },
    async view(v) { T.click(doc.querySelector('[data-act=view][data-v="' + v + '"]')); await settle(); return T.main(); },
    async fy(f) { T.click(doc.querySelector('[data-act=ovfy][data-fy="' + f + '"]')); await settle(); return T.main(); },
    errors: () => tt.errors.filter(e => !/^Not implemented: (Window's scrollTo\(\) method|HTMLInputElement\.prototype\.click)/.test(String(e))),
  };
  if (files) {
    T.SP.applyImport(await T.SP.parseFiles(files, { now: NOW }));
    T.SP.setSettings({ asOf: opt.asOf || '2026-10' });
    await settle(40);
    // the page opens on the Overview (CONTRACT §99; apex/test/find.test.mjs); these checks are the Overview's
    T.opened = (doc.querySelector('#uiNav [aria-pressed=true]') || { getAttribute: () => '' }).getAttribute('data-v');
    await T.view('overview');
  }
  return T;
}
// the Summary table's rows (the Overview's top since §99), read off the page: {key, cents: [approved, authorized, obligated, unobligated], status}
const summaryRows = m => [...m.querySelectorAll('table.top tr[data-bk]')].map(tr => ({ k: tr.getAttribute('data-bk'),
  c: [...tr.querySelectorAll('td.n[data-c]')].slice(0, 4).map(td => Number(td.getAttribute('data-c'))), st: (tr.querySelector('td.st') || {}).textContent || '' }));

try {
  // ============================================================================================ the frame and the name
  {
    const T = await boot(null);
    C.eq('the page is titled APEX, marked (review I58)', T.doc.title, 'CUI - APEX');
    C.chk('the top names APEX, with what the letters stand for', /^APEX\s*Appropriation Planning & Execution/.test(T.doc.querySelector('h1.brand').textContent)
      && T.doc.querySelector('h1.brand').getAttribute('title') === 'Appropriation Planning & Execution');
    C.chk('the top carries the logo, drawn in the page itself and hidden from screen readers, with the name as text beside it', !!T.doc.querySelector('h1.brand svg.logo path[d]')
      && T.doc.querySelector('h1.brand svg.logo').getAttribute('aria-hidden') === 'true' && !T.doc.querySelector('h1.brand svg.logo [href], h1.brand svg.logo image')
      && T.doc.querySelector('h1.brand .bn').textContent === 'APEX');
    C.chk('the logo is the ring, its satellite and the T-Rex, and the ids it uses are used once', T.doc.querySelectorAll('h1.brand svg.logo circle').length >= 3
      && T.doc.querySelectorAll('#a-w-ring').length === 1 && T.doc.querySelectorAll('#a-w-out').length === 1);
    // §100 (item 200) the T-Rex breaks out of the ring: the ring is cut around it (its path is in the ring's mask) and,
    // being over the ring, it is clipped by the ring's outer edge, not its inner one
    { const L = T.doc.querySelector('h1.brand svg.logo'), rex = L && L.querySelector('path[clip-path="url(#a-w-out)"]'), cut = L && L.querySelector('#a-w-ring path');
      const clip = L && L.querySelector('#a-w-out circle');
      C.chk('§100: the T-Rex breaks out of the ring: the ring is cut around it and it is drawn out to the ring\'s outer edge',
        !!rex && !!cut && cut.getAttribute('d') === rex.getAttribute('d') && cut.getAttribute('stroke-width') === '7' && !!clip && clip.getAttribute('r') === '46'); }
    C.chk('no data yet: the menu is not drawn and the page is on a sheet', T.doc.getElementById('uiNav').hidden && T.main().className === 'sheet');
    C.chk('the page still carries the marker every saved file carries', !!T.doc.querySelector('meta[name="sfcb-spend-plan"]'));
    C.eq('no data yet: no script error', T.errors(), []);
    T.t.close();
  }

  // ============================================================================================ no report
  {
    const T = await boot([{ name: 'om.csv', data: csv(OM) }, { name: 'sp.csv', data: csv(SPR) }]);
    let m = T.main();
    const nav = [...T.doc.querySelectorAll('#uiNav button')];
    C.eq('the menu lists every view, grouped by what a reader is looking for', nav.map(b => b.textContent),
      ['Pulse', 'Overview', 'Outlook', 'Slide Blocks', 'Spend Plan PDFs', 'PMO Spend Plan', 'O&M', 'Full Fund', 'Initial Spares', 'OPN', 'Unfunded', 'CR Cash Needs', 'SRRB', 'Plan vs Actual', 'Requirements', 'My PMO', 'Calendar', 'Charts', 'SFWG', 'Unobligated', 'Import Report', 'What Changed', 'Settings']   /* §83 Briefing first, Explore under Tools; §86 Plan vs Actual after OPN, §114 then after SRRB */);
    C.chk('§99 the page opens on the Overview, a view on the dark frame', T.opened === 'overview' && T.doc.querySelector('#uiNav [data-v=overview]').getAttribute('aria-pressed') === 'true' && m.className === 'ov');
    C.chk('§99 the Summary’s table comes first, its title above it, then By fiscal year', [...m.children].filter(e => e.id !== 'uiFilters')[0].classList.contains('ovsum')
      && m.querySelector('.ovsum h2.title').textContent.startsWith('F-35 Sustainment Financial Execution - Top-Line Snapshot') && !!m.querySelector('.ovsum table.top')
      && !!m.querySelector('.ovsum table.legend') && m.querySelector('.ovsum').nextElementSibling.classList.contains('ovfyhead')
      && m.querySelector('.ovfyhead .ovtitle').textContent === 'By fiscal year');
    C.chk('§99 no tile, no status count, no Summary entry anywhere', noTiles(m) && !T.doc.querySelector('[data-v=summary]'));
    C.chk('the menu is beside the view, outside the sticky top', !T.doc.getElementById('uiTop').contains(T.doc.getElementById('uiNav'))
      && T.doc.getElementById('uiShell').contains(T.doc.getElementById('uiNav')) && T.doc.getElementById('uiShell').contains(m));
    // the execution year is FY2027 (Data through Oct-2026): the Overview opens on it
    C.eq('it opens on the execution year', [...m.querySelectorAll('[data-act=ovfy]')].map(b => b.textContent + ':' + b.getAttribute('aria-pressed')),
      ['FY26:false', 'FY27:true', 'All:false']);
    // the table at the top, worked by hand: every FY whatever is picked. O&M FY26 4.0/2.0, O&M FY27 8.0/3.0, Initial Spares
    // FY27 1.0/0; Authorized nobody entered is Approved, marked †
    C.eq('§99 the table at the top lists every FY, FY27 picked: O&M FY26 and FY27, Initial Spares FY27, then TOTAL 13.0, 13.0, 5.0, 8.0',
      summaryRows(m).map(r => [r.k, r.c]), [['om|2026', [D(4e6), D(4e6), D(2e6), D(2e6)]], ['om|2027', [D(8e6), D(8e6), D(3e6), D(5e6)]],
        ['sp|2027', [D(1e6), D(1e6), 0, D(1e6)]], ['total', [D(13e6), D(13e6), D(5e6), D(8e6)]]]);
    C.chk('an Authorized nobody entered carries †, explained once under the table, not again under the picker', /†/.test(m.querySelector('tr[data-bk=total]').textContent)
      && m.querySelectorAll('.mark-note[data-mark=dag]').length === 1 && !m.querySelector('.ovnotes .mark-note'));
    C.eq('FY27 by appropriation: O&M 8.0M (88.89%), Initial Spares 1.0M (11.11%)',
      [...m.querySelectorAll('.ovaps tbody tr')].map(tr => [tr.getAttribute('data-ap'), Number(tr.querySelector('td[data-c]').getAttribute('data-c')), tr.querySelectorAll('td')[1].textContent]),
      [['om', D(8e6), '88.89%'], ['sp', D(1e6), '11.11%']]);
    C.chk('the split is drawn, one arc per appropriation', m.querySelectorAll('svg.donut circle').length === 2);
    // §104 (item 203; Brad, 14 Dec 2026: "It's unclear what these percentages indicate.") the card names its columns and
    // closes on a Total: by hand, 8.0M + 1.0M = 9.0M at 100.00%, the table's Approved for FY27
    const head = t => [...m.querySelectorAll('.ovaps thead th')].map(th => th.textContent), foot = () => {
      const tr = m.querySelector('.ovaps tfoot tr'); return tr ? [tr.querySelector('th').textContent, Number(tr.querySelector('td[data-c]').getAttribute('data-c')), tr.querySelectorAll('td')[1].textContent] : null; };
    C.eq('§104 FY27: the card names its columns', head(), ['Appropriation', 'Approved ($M)', 'Share of FY27 Approved']);
    C.eq('§104 FY27: … and closes on a Total, 9.0M at 100.00%', foot(), ['Total', D(9e6), '100.00%']);
    C.eq('§104 FY27: … the table above\'s Approved for FY27', D(9e6), summaryRows(m).filter(r => r.k.endsWith('|2027')).reduce((a, r) => a + r.c[0], 0));
    m = await T.fy('all');
    C.eq('§104 every FY: the share is of all FYs\' Approved, and the Total is the table\'s TOTAL, 13.0M', [head()[2], foot()], ['Share of all FYs Approved', ['Total', D(13e6), '100.00%']]);
    m = await T.fy('2027');
    C.eq('FY27 has a chart for each of its blocks', [...m.querySelectorAll('.ovc')].map(f => f.getAttribute('data-bk')), ['om|2027', 'sp|2027']);
    // O&M FY2027 by month: October is closed, 3.0M of 8.0M obligated = 37.50% actual; November to February the plan is
    // still 3.0M of 8.0M; from March the plan is the whole 8.0M
    const O = T.SP.overviewOf(T.SP.buildModel(T.SP.state.pulls.current, T.SP.state.settings, T.SP.defaultView(), null), 2027);
    const om = O.charts.find(c => c.key === 'om|2027').months;
    C.eq('O&M FY27 by month: 37.50% actual in October, the plan after', om.map(x => [x.label, x.kind, x.v === null ? null : Math.round(x.v * 10000)]),
      [['Oct', 'actual', 3750], ['Nov', 'plan', 3750], ['Dec', 'plan', 3750], ['Jan', 'plan', 3750], ['Feb', 'plan', 3750], ['Mar', 'plan', 10000],
        ['Apr', 'plan', 10000], ['May', 'plan', 10000], ['Jun', 'plan', 10000], ['Jul', 'plan', 10000], ['Aug', 'plan', 10000], ['Sep', 'plan', 10000]]);
    const bars = [...m.querySelectorAll('.ovc[data-bk="om|2027"] svg rect.b')];
    C.chk('its chart draws one bar a month: one actual, eleven planned, each saying its month in words', bars.length === 12
      && bars.filter(b => b.classList.contains('ba')).length === 1 && bars.filter(b => b.classList.contains('bp')).length === 11
      && bars[0].querySelector('title').textContent.startsWith('Oct: 37.50% actual') && bars[5].querySelector('title').textContent.startsWith('Mar: 100.00% planned'));
    // a chart is its slide block: the same label, the same Obligation % and status as the Slide blocks view prints
    const blocks = T.SP.buildModel(T.SP.state.pulls.current, T.SP.state.settings, T.SP.defaultView(), null).blocks;
    const b27 = blocks.find(b => b.key === 'om|2027');
    C.eq('a chart carries its slide block’s own Obligation % label', m.querySelector('.ovc[data-bk="om|2027"] .ovlab').textContent, T.SP.oblLabel(b27, { cols: O.charts.length ? T.SP.buildModel(T.SP.state.pulls.current, T.SP.state.settings, T.SP.defaultView(), null).cols : [], asOfIndex: 1 }));
    C.eq('… and the block’s Obligation %', m.querySelector('.ovc[data-bk="om|2027"] .ovpct').textContent, '37.50%');

    // against the table at the top of the same page, for each choice of FY
    const sum = summaryRows(T.main());
    for (const f of ['2026', '2027', 'all']) {
      m = await T.fy(f);
      const mine = sum.filter(r => r.k !== 'total' && (f === 'all' || r.k.endsWith('|' + f)));
      const add = i => mine.reduce((s, r) => s + r.c[i], 0);
      C.eq('FY ' + f + ': the table does not move with the FY picked', J(summaryRows(m)), J(sum));
      C.eq('FY ' + f + ': Approved by appropriation adds up to the table’s Approved for that FY', apSum(m), add(0));
      C.chk('FY ' + f + ': no tile and no status count', noTiles(m));
      C.eq('FY ' + f + ': one chart per block', [...m.querySelectorAll('.ovc')].map(x => x.getAttribute('data-bk')), mine.map(r => r.k));
      // the charts are lined up: a row for each appropriation in the order every list prints them, a column for each FY
      {
        const fys = [...new Set(mine.map(r => Number(r.k.split('|')[1])))].sort((x, y) => x - y);
        const AP = { om: 'O&M', ff: 'Full Fund', sp: 'Initial Spares', opn: 'OPN' };
        const seq = [...m.querySelectorAll('.ovcharts > *')].map(e => (e.classList.contains('ovfyh') ? 'fy:' + e.textContent + '@' + e.getAttribute('style')
          : e.classList.contains('ovaph') ? 'ap:' + e.textContent : 'c:' + e.getAttribute('data-bk') + '@' + e.getAttribute('style')));
        const want = (fys.length > 1 ? fys.map((y, i) => 'fy:' + fy2(y) + '@grid-column:' + (i + 1)) : []).concat(['om', 'ff', 'sp', 'opn'].flatMap(a => {
          const ks = mine.filter(r => r.k.startsWith(a + '|')).map(r => r.k).sort((x, y) => Number(x.split('|')[1]) - Number(y.split('|')[1]));
          return ks.length ? ['ap:' + AP[a]].concat(ks.map(k => 'c:' + k + '@grid-column:' + (fys.indexOf(Number(k.split('|')[1])) + 1))) : [];
        }));
        C.eq('FY ' + f + ': the charts are lined up, a row for each appropriation and a column for each fiscal year', seq, want);
        C.chk('FY ' + f + ': the grid has a column for each fiscal year shown', m.querySelector('.ovcharts').getAttribute('data-cols') === String(fys.length)
          && m.querySelector('.ovtwo').classList.contains('ovwide') === (fys.length > 2));
      }
    }
    C.eq('every FY, worked by hand: Approved by appropriation adds up to 13.0M, the table’s TOTAL', [apSum(m), sum.find(r => r.k === 'total').c[0]], [D(13e6), D(13e6)]);
    m = await T.fy('2026');
    C.eq('FY26, worked by hand: Approved by appropriation is O&M’s 4.0M alone', [...m.querySelectorAll('.ovaps tbody tr')].map(tr => [tr.getAttribute('data-ap'), Number(tr.querySelector('td[data-c]').getAttribute('data-c'))]), [['om', D(4e6)]]);
    // its two ways out
    T.click(m.querySelector('.ovc[data-bk="om|2026"] .ovopen')); await settle();
    C.chk('a chart’s name opens its appropriation', T.doc.querySelector('#uiNav [data-v=om]').getAttribute('aria-pressed') === 'true' && T.main().className === 'sheet');
    m = await T.view('overview');
    C.chk('the Overview keeps the FY picked', m.querySelector('[data-act=ovfy][data-fy="2026"]').getAttribute('aria-pressed') === 'true');
    // a switch off: every row here is USAF, so every figure is zero, as the Summary's is, and the Overview says what is shown
    T.doc.querySelector('input[data-act=svc][data-i="0"]').click(); await settle(40);
    m = await T.view('overview'); m = await T.fy('all');
    C.eq('with USAF switched off the table’s TOTAL is zero', summaryRows(m).find(r => r.k === 'total').c, [0, 0, 0, 0]);
    C.chk('… the Overview says which services are shown, and draws no split of nothing', !!m.querySelector('.ovsum .l3.filtered')
      && /Services shown/.test(m.querySelector('.ovsum .l3').textContent) && !m.querySelector('svg.donut'));
    C.eq('no script error', T.errors(), []);
    // the workbook and the pictures are named APEX
    C.chk('the workbook is named APEX', /^APEX FY27 - data through Oct-2026 - 2026-11-09/.test(T.SP.excelFileName(T.SP.buildModel(T.SP.state.pulls.current, T.SP.state.settings, T.SP.defaultView(), null), '2026-11-09')));
    T.t.close();
  }

  // ============================================================================================ with a BAE report
  {
    // the report gives O&M FY2027 an Approved of 10.0M and an Authorized of 6.0M; it has no figure for Initial Spares FY2027
    const T = await boot([{ name: 'om.csv', data: csv(OM) }, { name: 'sp.csv', data: csv(SPR) }, { name: 'bae.csv', data: baeCsv([[B_OM, 2027, 10000000, 6000000, '', '', '']]) }]);
    const m = T.main();
    C.chk('the report is on screen', !!(T.SP.state.bae && T.SP.state.bae.current) && /BAE report/.test(m.querySelector('.ovsub').textContent));
    // Approved 10.0M + the plan's 1.0M (§); Authorized 6.0M + 1.0M standing in (†); Obligated 3.0M; Unobligated 8.0M
    C.eq('FY27 with the report, by hand: Approved by appropriation O&M 10.0M (the report’s), Initial Spares 1.0M (the plan’s, §)',
      [...m.querySelectorAll('.ovaps tbody tr')].map(tr => [tr.getAttribute('data-ap'), tr.querySelector('td[data-c]').textContent]), [['om', '10.00'], ['sp', '1.00§']]);
    C.chk('… the § is explained once, under the table', m.querySelectorAll('.mark-note[data-mark=sect]').length === 1 && !m.querySelector('.ovnotes .mark-note'));
    // the chart stays on the CCaR plan, as the slide block does (§14.3): 3.0M of 8.0M
    C.chk('a chart stays on the CCaR plan, and its label says so', m.querySelector('.ovc[data-bk="om|2027"] .ovpct').textContent === '37.50%'
      && /CCaR plan 8\.00M/.test(m.querySelector('.ovc[data-bk="om|2027"] .ovlab').textContent), m.querySelector('.ovc[data-bk="om|2027"] .ovlab').textContent);
    const all = await T.fy('all');
    // O&M FY27 the report's 10.0 / 6.0, O&M FY26 the plan's 4.0 / 4.0 (§ †), Initial Spares 1.0 / 1.0 (§ †): 15.0, 11.0; 5.0 obligated
    C.eq('every FY with the report, by hand: the table’s TOTAL is 15.0M, 11.0M, 5.0M, 10.0M', summaryRows(all).find(r => r.k === 'total').c, [D(15e6), D(11e6), D(5e6), D(10e6)]);
    C.eq('… and Approved by appropriation adds up to it', apSum(all), D(15e6));
    C.eq('§104 with a report: the card\'s Total is the TOTAL, marked § as a line of it is', all.querySelector('.ovaps tfoot td[data-c]').textContent, '15.00§');
    C.eq('with a report: no script error', T.errors(), []);
    T.t.close();
  }

  // ============================================================================================ the review of §18
  // Each block below holds a rule a planted mistake passed before it (review MC-7), or a finding of the review.
  const model = T => T.SP.buildModel(T.SP.state.pulls.current, T.SP.state.settings, T.SP.defaultView(), (T.SP.state.bae && T.SP.state.bae.current) || null);
  const B_OMN = 'USN O&M- Tessa Base Discretionary AV';

  // ---- a switch off (MC-1), a block for a later year (RF-1, the no-goal chip), a typed Authorized (‡), First FY
  {
    // FY2028 O&M: 2.0M planned for December 2027, after the execution year FY2027, so it has no OSD goal and nothing in
    // Oct to Sep. FY2026 gets a USN row, so that block still has figures with USAF switched off.
    const OM2 = OM.concat([row(2028, 'TS0006', 'Tessa F', B_OM, 'T6', '2027-12-01', '2000000', NA), row(2026, 'TS0007', 'Tessa G', B_OMN, 'T7', '2025-11-03', '1000000', EX)]);
    const T = await boot([{ name: 'om.csv', data: csv(OM2) }, { name: 'sp.csv', data: csv(SPR) }]);
    let m = await T.fy('all');
    const sumAll = summaryRows(m);
    C.eq('MC-7: a block for a later year has no status in the table', sumAll.find(r => r.k === 'om|2028').st, '');
    const f28 = m.querySelector('.ovc[data-bk="om|2028"]'), none28 = [...f28.querySelectorAll('svg text.ovnone')].map(t => t.textContent);
    C.eq('RF-1: its chart, with nothing in Oct to Sep, says so and where the plan is', none28,
      ['Nothing obligated or planned', 'in Oct to Sep, and no OSD goal', 'Obligation % in the FY28+ column: 100.00%']);
    C.chk('RF-1: … in the picture’s name too, and no other chart carries the line', /Nothing obligated or planned in Oct to Sep/.test(f28.querySelector('svg').getAttribute('aria-label'))
      && m.querySelectorAll('svg text.ovnone').length === 3 && !f28.querySelector('polyline.gline'), f28.querySelector('svg').getAttribute('aria-label'));
    C.eq('an FY the plan has no row for reads as every FY', [T.SP.overviewOf(model(T), 1999).fy, T.SP.overviewOf(model(T), 1999).rows.length], [null, 4]);

    // the goal line is the OSD goal BY MONTH (§18.3), read here from the settings' own table, not the block's one goal
    const b27 = model(T).blocks.find(b => b.key === 'om|2027'), g = T.SP.state.settings.goals[b27.curve];
    const titles = [...m.querySelectorAll('.ovc[data-bk="om|2027"] svg rect.b title')].map(t => t.textContent);
    C.chk('MC-7: the fixture’s OSD goal differs from month to month', new Set(g.slice(1, 13)).size > 3, J(g));
    C.eq('MC-7: each month’s bar names that month’s own OSD goal', titles.map(t => (t.match(/OSD goal ([0-9.]+%)/) || [])[1]), g.slice(1, 13).map(x => T.SP.fmtPct(x)));
    const ys = (m.querySelector('.ovc[data-bk="om|2027"] polyline.gline').getAttribute('points') || '').split(' ').map(p => Number(p.split(',')[1]));
    C.chk('MC-7: … and the line is drawn through twelve points that follow it', ys.length === 12 && new Set(ys).size > 3
      && ys.every((y, i) => i === 0 || (g[i + 1] > g[i] ? y < ys[i - 1] : g[i + 1] < g[i] ? y > ys[i - 1] : y === ys[i - 1])), J(ys));

    // USAF off: O&M FY2027, FY2028 and Initial Spares FY2027 have nothing shown. Two of them HAVE an OSD goal.
    T.doc.querySelector('input[data-act=svc][data-i="0"]').click(); await settle(40);
    const sumOff = summaryRows(await T.view('overview'));
    const goalOf = k => { const tr = [...T.main().querySelectorAll('table.top tr[data-bk]')].find(x => x.getAttribute('data-bk') === k); return tr.querySelectorAll('td')[tr.querySelectorAll('td').length - 3].textContent; };
    const goals = ['om|2027', 'sp|2027', 'om|2028'].map(goalOf);
    C.chk('MC-1: with USAF off the Summary still prints an OSD goal for O&M FY27 and Initial Spares FY27, and none for FY28',
      /%$/.test(goals[0]) && /%$/.test(goals[1]) && goals[2] === '' && sumOff.filter(r => r.k !== 'total' && !r.st).length === 3, J(goals));
    T.doc.querySelector('input[data-act=svc][data-i="0"]').click(); await settle(40);

    // a typed Authorized with a service switched off covers every service: ‡ (§4.5), on the tile as on the Summary's TOTAL
    T.SP.setSettings({ authorized: { 'om|2026': D(4.5e6) } }); await settle(40);
    const usn = [...T.doc.querySelectorAll('input[data-act=svc]')].find(i => /USN/.test(i.parentElement.textContent));
    usn.click(); await settle(40);
    m = await T.view('overview'); m = await T.fy('2026');
    const tot = m.querySelector('tr[data-bk=total]').textContent;
    C.chk('MC-7: a typed Authorized with a switch off carries ‡ on the table’s TOTAL, explained once under it', /‡/.test(tot)
      && m.querySelectorAll('.mark-note[data-mark=ddag]').length === 1 && !m.querySelector('.ovnotes .mark-note'), tot);
    usn.click(); await settle(40);

    // FY2026 is picked. First FY moves to 2027 and the plan has no FY2026 row any more: back to the execution year
    T.SP.setSettings({ firstFY: 2027 }); await settle(40);
    m = await T.view('overview');
    C.eq('MC-7: a picked FY that First FY drops falls back to the execution year, not to every FY',
      [...m.querySelectorAll('[data-act=ovfy]')].map(b => b.textContent + ':' + b.getAttribute('aria-pressed')), ['FY27:true', 'FY28:false', 'All:false']);
    C.eq('… and Approved by appropriation is FY27’s, 9.0M', apSum(m), D(9e6));
    C.eq('review blocks: no script error', T.errors(), []);
    T.t.close();
  }

  // ---- Obligation % above 100%, and a negative Approved
  {
    // Initial Spares FY2027: 4.0M obligated in October against a plan that nets to 2.0M: 200.00% actual.
    // O&M FY2026: its plan nets to -2.0M, so Approved by appropriation has a negative share for every FY.
    const OM3 = [row(2027, 'TS0001', 'Tessa A', B_OM, 'T1', '2026-10-15', '3000000', EX), row(2026, 'TS0003', 'Tessa C', B_OM, 'T3', '2026-10-15', '1000000', EX),
      row(2026, 'TS0004', 'Tessa D', B_OM, 'T4', '2027-03-10', '-6000000', NA)];
    const SP3 = [row(2027, 'TS0005', 'Tessa E', B_SP, 'T5', '2026-10-20', '4000000', EX), row(2027, 'TS0008', 'Tessa H', B_SP, 'T8', '2027-06-01', '-2000000', NA)];
    const T = await boot([{ name: 'om.csv', data: csv(OM3) }, { name: 'sp.csv', data: csv(SP3) }]);
    let m = T.main();
    const rects = [...m.querySelectorAll('.ovc[data-bk="sp|2027"] svg rect.b')];
    // the plot runs from y 14 to 118 since §123 gave its top room for "Goal" and the lit month's figure (it was 8 to 112)
    C.chk('MC-7: a bar above 100% says 200.00% and stays inside the plot', rects[0].querySelector('title').textContent.startsWith('Oct: 200.00% actual')
      && rects.every(r => Number(r.getAttribute('y')) >= 14 && Number(r.getAttribute('y')) + Number(r.getAttribute('height')) <= 118.05), J(rects.slice(0, 2).map(r => [r.getAttribute('y'), r.getAttribute('height')])));
    C.chk('… and FY27 alone, every share above zero, draws the split', m.querySelectorAll('svg.donut circle').length === 2);
    m = await T.fy('all');
    C.eq('MC-7: with a negative Approved (O&M -2.0M) the table still lists both', [...m.querySelectorAll('.ovaps tbody tr')].map(tr => [tr.getAttribute('data-ap'), Number(tr.querySelector('td[data-c]').getAttribute('data-c'))]),
      [['om', D(-2e6)], ['sp', D(2e6)]]);
    C.chk('MC-7: … and no ring is drawn of a negative share', !m.querySelector('svg.donut'));
    C.eq('above 100%: no script error', T.errors(), []);
    T.t.close();
  }

  // ---- a pull imported before the data-through month ended (MC-5)
  {
    const T = await boot([{ name: 'om.csv', data: csv(OM) }, { name: 'sp.csv', data: csv(SPR) }], { asOf: '2026-11' });
    const m = T.main();
    C.chk('MC-7: a stale pull’s chart label names the import its actuals stop at, as the slide block does', /actual through the 2026-11-09 import, plan after/.test(m.querySelector('.ovc[data-bk="om|2027"] .ovlab').textContent),
      m.querySelector('.ovc[data-bk="om|2027"] .ovlab').textContent);
    C.chk('MC-5: the sentence above the charts does not say “an actual through Nov”', !/through Nov\b/.test(m.querySelector('.cardnote').textContent)
      && /an actual through the month or import its label names, the plan after/.test(m.querySelector('.cardnote').textContent), m.querySelector('.cardnote').textContent);
    const sn = m.querySelector('.ovnotes .ovstale');
    C.chk('MC-5: the Overview names the pulls imported before the month ended, and their import day', !!sn && /before the end of Nov-2026/.test(sn.textContent)
      && /O&M 2026-11-09; Initial Spares 2026-11-09/.test(sn.textContent), sn && sn.textContent);
    const notes = [...m.querySelectorAll('ul.notes li')].map(l => l.textContent);
    C.chk('… as the table’s note on the same page does', notes.some(x => /O&M and Initial Spares pulls were imported before the end of Nov-2026/.test(x)));
    T.t.close();
    const T2 = await boot([{ name: 'om.csv', data: csv(OM) }, { name: 'sp.csv', data: csv(SPR) }]);
    C.chk('MC-5: a pull that reaches the data-through month has no such line, and the sentence names the month', !T2.main().querySelector('.ovstale')
      && /an actual through Oct, the plan after/.test(T2.main().querySelector('.cardnote').textContent) && !T2.main().querySelector('.cardnote.bae-plan'));
    T2.t.close();
  }

  // ---- with a BAE report whose Approved is far from the plan: two readings on one page (MC-2), § by appropriation (MC-3)
  {
    // the report gives O&M FY2027 100.0M (the plan is 8.0M) and O&M FY2026 2.0M (the plan is 4.0M); nothing for Initial Spares
    const T = await boot([{ name: 'om.csv', data: csv(OM) }, { name: 'sp.csv', data: csv(SPR) },
      { name: 'bae.csv', data: baeCsv([[B_OM, 2027, 100000000, 6000000, '', '', ''], [B_OM, 2026, 2000000, 2000000, '', '', '']]) }]);
    let m = await T.fy('all');
    const M = model(T), sl = k => T.SP.slideOf(M.blocks.find(b => b.key === k));
    const sum = summaryRows(m).filter(r => r.k !== 'total');
    const word = s => (s ? T.SP.statusWord(s) : '');
    C.chk('MC-7: the fixture’s Summary status and slide status differ for a block', sum.some(r => r.st !== word(sl(r.k).status)), J(sum.map(r => [r.k, r.st, word(sl(r.k).status)])));
    C.eq('MC-7: a chart’s badge and Obligation % are its slide block’s, not the Summary row’s',
      sum.map(r => { const f = m.querySelector('.ovc[data-bk="' + r.k + '"]'); return [(f.querySelector('figcaption .stc') || { textContent: '' }).textContent, f.querySelector('.ovpct').textContent]; }),
      sum.map(r => [word(sl(r.k).status), T.SP.fmtPct(sl(r.k).oblPct)]));
    const note = m.querySelector('.cardnote.bae-plan');
    C.chk('MC-2: the chart card says the charts measure the CCaR plan and the table above the report’s Approved, in the Slide blocks view’s words',
      !!note && note.textContent.startsWith(T.SP.SLIDES_PLAN_NOTE) && /The table above measures against its Approved\./.test(note.textContent), note && note.textContent);
    // Approved 100.0M + 2.0M + the plan's 1.0M (§) = 103.0M; Authorized 6.0M + 2.0M + 1.0M standing in = 9.0M
    C.eq('MC-7: the table’s TOTAL, by hand: Approved 103.0M, Authorized 9.0M', summaryRows(m).find(r => r.k === 'total').c.slice(0, 2), [D(103e6), D(9e6)]);
    const apCell = ap => m.querySelector('.ovaps tr[data-ap=' + ap + '] td[data-c]').textContent;
    C.eq('MC-3: Approved by appropriation marks the plan’s figure § and not the report’s', [apCell('om'), apCell('sp')], ['102.00', '1.00§']);
    C.chk('… as the Initial Spares view’s own total does', /1\.00§/.test((await T.view('sp')).querySelector('tr[data-bk=total]').textContent));
    C.eq('two readings: no script error', T.errors(), []);
    T.t.close();
  }
} catch (e) {
  C.chk('the run stopped before the end: ' + String((e && e.stack) || e).split('\n').slice(0, 3).join(' | '), false);
}
C.done();
