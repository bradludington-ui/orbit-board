// §123 SPOTLIGHT on screen (Brad, 23 Dec 2026: "If I wanted some of the chart and image colors to pop more", then "Go with
// Spotlight, on the slides and PDFs too"): royal-blue bars shaded from the top, a magenta goal line named "Goal" at its end,
// white cards, and the month the data runs through lit with its figure printed. On the small invented plan of
// charts.test.mjs; every figure is worked by hand. The slides are held in pictures.test.mjs, the PDFs in publish.test.mjs.
//
//   node apex/test/spotlight.test.mjs
process.env.TZ = 'America/New_York';
import { loadTool, pageHtml, checks } from './harness.mjs';

const C = checks('spotlight');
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

// The figures below are worked by hand from this plan (as charts.test.mjs works them): data through Oct-2026; O&M FY2027
// plans 3.0 + 5.0 + 3.5 + 0.7 = 12.2M and has obligated 3.0 + 1.0 = 4.0M by October, so its Obligation % to date is
// 4.0 / 12.2 = 32.79%; the Award calendar's October column holds 4.0M awarded.
const LIT_PCT = '32.79%', LIT_M = '4.00';
// Restated from §123, never read from the tool: royal blue, its lighter top, its plan tint, magenta, pale amber
const TOK = { '--spot': '#1D4ED8', '--spotHi': '#3B82F6', '--spotPlan': '#c7d6f7', '--goal': '#DB2777', '--spotNow': '#fff4d6' };
const num = (el, a) => Number(el.getAttribute(a));
try {
  const T = await boot(pageHtml({}));
  T.SP.applyImport(await T.SP.parseFiles(files(null), { now: NOW }));
  T.SP.setSettings({ asOf: '2026-10' });
  await settle(40);
  const css = [...T.doc.querySelectorAll('style')].map(s => s.textContent).join('\n');

  // ---------------------------------------------------------------------------------------------- the colours
  C.chk('§123: the five Spotlight colours are set once, at the top', Object.entries(TOK).every(([k, v]) => css.split(k + ':' + v + ';').length === 2), J(Object.keys(TOK).filter(k => !css.includes(k + ':' + TOK[k]))));
  const grads = T.doc.querySelectorAll('#uiSpotGrad');
  C.chk('§123: the bars’ shading is drawn once in the page, lighter blue at the top to royal blue at the foot', grads.length === 1
    && J([...grads[0].querySelectorAll('stop')].map(s => [s.getAttribute('offset'), s.getAttribute('stop-color')])) === J([['0', TOK['--spotHi']], ['1', TOK['--spot']]]));
  C.chk('§123: every chart reads it, and its goal line is magenta and solid', ['.ovsvg .ba{fill:url(#uiSpotGrad) var(--spot)}', '.ovsvg .gline{fill:none;stroke:var(--goal);stroke-width:2.5}',
    '.burn .bgoal{fill:none;stroke:var(--goal);stroke-width:2.5}', '.chgoal{position:absolute;top:-4px;bottom:-4px;width:0;border-left:2px solid var(--goal)}'].every(r => css.includes(r)));
  C.chk('§123: the cards the charts sit on are white', /\.ovc\{[^}]*background:#fff;/.test(css) && /\.chsvg\{[^}]*background:#fff;/.test(css));

  // ---------------------------------------------------------------------------------------------- the Summary's chart
  let m = await T.view('overview');
  { const sv = m.querySelector('.ovc[data-bk="om|2027"] svg.ovsvg'), lit = sv && sv.querySelectorAll('rect.ovlit'), v = sv && sv.querySelectorAll('text.ovv');
    const bars = sv ? [...sv.querySelectorAll('rect.b')] : [];
    const oct = bars.find(b => /^Oct: /.test(b.querySelector('title').textContent));
    C.chk('Summary, O&M FY27: one month is lit, October, under its bar', !!oct && lit.length === 1 && num(lit[0], 'x') <= num(oct, 'x') && num(lit[0], 'x') + num(lit[0], 'width') >= num(oct, 'x') + num(oct, 'width'));
    C.chk('… its figure, 32.79%, is printed over its bar, and no other', v.length === 1 && v[0].textContent === LIT_PCT && num(v[0], 'y') < num(oct, 'y')
      && Math.abs(num(v[0], 'x') - (num(oct, 'x') + num(oct, 'width') / 2)) < 0.11, J([...v].map(t => t.textContent)));
    const pl = sv.querySelector('polyline.gline'), e = pl.getAttribute('points').trim().split(' ').pop().split(',').map(Number), g = sv.querySelectorAll('text.glab');
    C.chk('… the goal line says "Goal" at its end, above its last point', g.length === 1 && g[0].textContent === 'Goal' && num(g[0], 'x') < e[0] && num(g[0], 'y') < e[1] && num(g[0], 'y') > 0);
    C.chk('… and every word stays inside the picture', [...sv.querySelectorAll('text')].every(t => num(t, 'y') > 0 && num(t, 'y') <= Number(sv.getAttribute('viewBox').split(' ')[3]))); }

  // ---------------------------------------------------------------------------------------------- the Charts view
  m = await T.view('charts');
  { const sv = m.querySelector('.chsvg.chbars'), lit = sv.querySelectorAll('rect.chlit'), now = sv.querySelectorAll('text.chv.now');
    const lab = [...sv.querySelectorAll('text.ax.now')], octBar = sv.querySelector('rect.chb[data-k=awarded]:not([data-col="0"])');
    C.chk('Awards by month: October, the month the data runs through, is lit, behind its bar', lit.length === 1 && lab.length === 1 && lab[0].textContent === 'Oct'
      && num(lit[0], 'x') < num(lab[0], 'x') && num(lit[0], 'x') + num(lit[0], 'width') > num(lab[0], 'x')
      && [...sv.children].indexOf(lit[0]) < [...sv.children].indexOf(octBar));
    C.chk('… and its total, 4.00, is the one printed larger', now.length === 1 && now[0].textContent === LIT_M && Math.abs(num(now[0], 'x') - num(lab[0], 'x')) < 0.11, J([...now].map(t => [t.textContent, t.getAttribute('x'), lab[0].getAttribute('x')]))); }
  { const sv = m.querySelector('.chburn[data-bk="om|2027"] svg.burn'), lit = sv.querySelectorAll('rect.chlit'), now = sv.querySelectorAll('text.chv.now');
    const oct = [...sv.querySelectorAll('circle.bhit')].find(c => /^Oct: /.test(c.querySelector('title').textContent));
    C.chk('Burn-up, O&M FY27: October is lit, centred on its point', !!oct && lit.length === 1 && Math.abs(num(lit[0], 'x') + num(lit[0], 'width') / 2 - num(oct, 'cx')) < 0.11);
    C.chk('… its figure, 32.79%, printed above the point', now.length === 1 && now[0].textContent === LIT_PCT && num(now[0], 'y') < num(oct, 'cy') && Math.abs(num(now[0], 'x') - num(oct, 'cx')) < 0.11);
    const g = sv.querySelectorAll('text.glab'), e = sv.querySelector('polyline.bgoal').getAttribute('points').trim().split(' ').pop().split(',').map(Number);
    C.chk('… and the goal line says "Goal" at its end', g.length === 1 && g[0].textContent === 'Goal' && num(g[0], 'x') < e[0] && num(g[0], 'y') < e[1] && num(g[0], 'y') > 0); }
  C.eq('no error was thrown', T.errors(), []);
} catch (e) { C.chk('the test ran to its end', false, e && e.stack); }
C.done();
