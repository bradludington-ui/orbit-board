// One rule in one place, and no work done twice (CONTRACT §98; Brad, 12 Dec 2026: "make sure it is efficient with the coating
// there's no overlapping code no double tapping dead code etc"; "Let's go for it"). The shared helpers give the answers written
// out by hand below; no module keeps a copy of its own; and a model build reads each line of a pull once, not twice.
//   node apex/test/one-rule.test.mjs
process.env.TZ = 'America/New_York';
import { readFileSync, readdirSync } from 'node:fs';
import { loadTool, pageHtml, checks } from './harness.mjs';

const C = checks('one-rule');
const settle = (ms = 40) => new Promise(res => setTimeout(res, ms));
try {
  const A = loadTool({ html: pageHtml({}) }), S = A.SP, W = A.window;
  for (let i = 0; i < 200 && !W.document.getElementById('uiMain'); i++) await settle(5);

  // the answers, by hand
  C.eq('an appropriation’s name', ['om', 'ff', 'sp', 'opn'].map(S.apLabel), ['O&M', 'Full Fund', 'Initial Spares', 'OPN']);
  C.eq('… anything else is said as given', [S.apLabel('xyz'), S.apLabel('unidentified')], ['xyz', 'unidentified']);
  C.eq('the fiscal year of a month: September is this year’s, October starts the next',
    [S.fyOfMonth(2026, 9), S.fyOfMonth(2026, 10), S.fyOfMonth(2026, 12), S.fyOfMonth(2027, 1)], [2026, 2027, 2027, 2027]);
  C.eq('… the execution year and the CR’s year read it', [S.execYear('2026-09'), S.execYear('2026-10'), S.crFyOf('2026-09-30'), S.crFyOf('2026-10-01')],
    [2026, 2027, 2026, 2027]);
  C.eq('two digits', [S.pad2(3), S.pad2(12)], ['03', '12']);
  C.eq('a day on this computer’s calendar: 9:30 pm in Virginia on 2 Dec is 2 Dec, though it is 3 Dec in UTC',
    S.localDay(new W.Date('2026-12-03T02:30:00Z')), '2026-12-02');
  const t = new Date();
  C.eq('… with no Date, today', S.localDay(), t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'));

  // no copies: each rule is written in 10-util.js and nowhere else
  const dir = new URL('../src/', import.meta.url), src = {};
  for (const f of readdirSync(dir).filter(f => f.endsWith('.js'))) src[f] = readFileSync(new URL(f, dir), 'utf8');
  const where = re => Object.entries(src).flatMap(([f, s]) => (s.match(re) || []).map(() => f));
  C.eq('an appropriation’s name is looked up in one place', where(/\?\s*a\.label\s*:|SP\.APS\.find\([^)]*\)\s*\|\|\s*\{\s*label:|Object\.fromEntries\(SP\.APS\.map\(a => \[a\.id, a\.label\]\)\)|const a = SP\.APS\.find\(x => x\.id === \w+\);\s*return a \? a\.label/g), ['10-util.js']);
  C.eq('the fiscal year of a month is worked out in one place', where(/>= 10 \? [\w.]+ \+ 1 : [\w.]+/g), ['10-util.js']);
  C.eq('a day is written YYYY-MM-DD in one place', where(/getFullYear\(\) \+ '-'/g), ['10-util.js']);
  C.eq('two digits are padded in one place (money’s cents and a colour’s hex are their own)',
    where(/padStart\(2, '0'\)/g).filter((f, i, a) => true), ['10-util.js', '10-util.js', '10-util.js', '10-util.js', '46-publish.js']);
  C.eq('… those others are cents and hex', (src['10-util.js'].match(/String\((?:q|a|h) % 100\)\.padStart\(2, '0'\)/g) || []).length
    + (src['46-publish.js'].match(/toString\(16\)\.padStart\(2, '0'\)/g) || []).length, 4);

  // each line read once a build
  const H = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description', 'OPR', 'PMT PID#', 'PMO'];
  const rows = [];
  for (let i = 1; i <= 40; i++) rows.push([i <= 30 ? 2027 : 2026, '', 'K' + i, 'Item ' + i, 'USAF O&M- Tessa Base Discretionary', '', '', 'Ev',
    '2026-' + String(1 + i % 12).padStart(2, '0') + '-10', i % 10 === 0 ? '0' : String(1000 * i), 'Not Allocated', '', '', '', 'Air Vehicle (AV)'].join(','));
  S.applyImport(await S.parseFiles([{ name: 'om.csv', data: [H.join(',')].concat(rows).join('\n') }], { now: '2026-12-02T12:00:00.000Z' }));
  const pulls = S.state.pulls.current, n = pulls.om.rows.length;
  C.eq('the pull holds the 40 lines', n, 40);
  const real = S.deriveRow;
  let calls = 0;
  S.deriveRow = function () { calls++; return real.apply(this, arguments); };
  const build = set => { calls = 0; const M = S.buildModel(pulls, Object.assign({ asOf: '2026-11' }, set), S.defaultView(), null); return [calls, M]; };
  const [c1, M1] = build({ keepZero: false });            // the four $0 lines are taken out: every line is read to decide it
  const [c2, M2] = build({ keepZero: false, leftOut: ['om|2026'] });
  const [c3] = build({ keepZero: true, leftOut: [] });    // nothing taken out: no line is read to decide it
  S.deriveRow = real;
  C.eq('a build that takes $0 lines out reads each line once (40, not 80)', c1, n);
  C.eq('… and with a year left out as well', c2, n);
  C.eq('… and with nothing taken out', c3, n);
  C.chk('… and the model is worked out: the $0 lines are out, FY26 is out when left out', M1 && M2 && M1.blocks.some(b => b.fy === 2026) && !M2.blocks.some(b => b.fy === 2026),
    JSON.stringify([M1 && M1.blocks.map(b => b.key), M2 && M2.blocks.map(b => b.key)]));
  // every view draws: a helper renamed in one place and not the next is a view that cannot be drawn (the first full run of
  // §98 found 27 test files failing on four lookups whose call lost its name)
  S.setSettings({ asOf: '2026-11' }); await settle(80);
  const doc = W.document, drawn = [];
  const seen = [];
  for (const v of [...doc.querySelectorAll('#uiNav [data-v]')].map(b => b.getAttribute('data-v'))) {
    // the button found again each time: a draw replaces the menu, and a press on the button it replaced goes nowhere
    const b = doc.querySelector('#uiNav [data-v="' + v + '"]');
    b.dispatchEvent(new W.MouseEvent('click', { bubbles: true })); await settle(30);
    if (b.isConnected || doc.querySelector('#uiNav [data-v="' + v + '"][aria-pressed="true"]')) seen.push(v);
    const look = w => { const t = doc.getElementById('uiMain').textContent; if (/could not be drawn/.test(t)) drawn.push(b.getAttribute('data-v') + w + ': ' + (t.match(/could not be drawn[^.]*/) || [''])[0]); };
    look('');
    // and with each of its pickers on its second choice (the PMO page draws its tables only once a PMO is picked)
    for (let k = 0; k < 6; k++) {
      const sel = [...doc.querySelectorAll('#uiMain select[data-act]')][k];
      if (!sel || sel.options.length < 2) continue;
      sel.value = sel.options[1].value; sel.dispatchEvent(new W.Event('change', { bubbles: true })); await settle(20);
      look(' with ' + sel.getAttribute('data-act') + ' = ' + sel.options[1].textContent);
    }
  }
  C.chk('every view in the menu draws, with the pull loaded', seen.length >= 20 && seen.length === doc.querySelectorAll('#uiNav [data-v]').length && !drawn.length,
    seen.length + ' views opened of ' + doc.querySelectorAll('#uiNav [data-v]').length + '; ' + JSON.stringify(drawn));
  A.close();
} catch (e) { C.fail ? C.fail('the run threw', String(e && e.stack || e)) : C.chk('the run threw', false, String(e && e.stack || e)); }
C.done();
