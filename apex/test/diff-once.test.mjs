// The two pulls compared once per change (CONTRACT §120, item 207.3). Changes compared every line of both pulls again on each
// redraw, while Charts kept its answer; now both read one kept answer. Counted here: SP.diffPulls is called once for a pair of
// pulls and settings, however often Changes and Charts are drawn, and again whenever one of them changes (an import, which
// moves both the pull on screen and the pull compared with; a hold, a settings change). An error is kept with it: Changes
// says it, Charts shows nothing moved. Invented data.
//
//   node apex/test/diff-once.test.mjs
process.env.TZ = 'America/New_York';
import { loadTool, pageHtml, checks } from './harness.mjs';

const C = checks('diff-once');
const J = x => JSON.stringify(x);
const settle = (ms = 40) => new Promise(res => setTimeout(res, ms));
const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description', 'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC',
  'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code', 'IPT', 'Spares WBS', 'Quantity', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => q(o[h])).join(','))).join('\n');
const row = (pe, date, k) => ({ FY: 2027, 'CCaR No': 'K1', Title: 'Lark Repair', Budget: 'USAF O&M- Tessa Base Discretionary', 'Plan Event': pe, Date: date, Amount: String(k * 1000), Alloc: 'Forecast', PMO: 'Air Vehicle (AV)' });
const P1 = [row('Lot 1', '2027-01-10', 100)];
const P2 = [row('Lot 1', '2027-02-10', 100)];
const P3 = [row('Lot 1', '2027-03-10', 100), row('Lot 2', '2027-04-01', 50)];
const T = ['2026-12-04T13:00:00.000Z', '2026-12-04T15:00:00.000Z', '2026-12-04T17:00:00.000Z'];
const wait = async t => { for (let i = 0; i < 200 && !t.window.document.getElementById('uiMain'); i++) await settle(5); };

try {
  const A = loadTool({ html: pageHtml({}) }), W = A.window, doc = W.document, S = A.SP;
  await wait(A);
  const main = () => doc.getElementById('uiMain');
  const click = async el => { el.dispatchEvent(new W.MouseEvent('click', { bubbles: true })); await settle(); };
  const imp = async (rows, at) => { const r = S.applyImport(await S.parseFiles([{ name: 'om.csv', data: csv(rows) }], { now: at })); await settle(60); return r; };
  const view = async v => { await click(doc.querySelector('#uiNav [data-v="' + v + '"]')); return main(); };
  const head = () => (main().querySelector('section.chg[data-ap=om] h3') || {}).textContent || '';
  // every comparison counted; the engine's own answer otherwise
  const real = S.diffPulls;
  let n = 0, fail = false;
  S.diffPulls = function () { n++; if (fail) throw new Error('planted failure'); return real.apply(this, arguments); };

  await imp(P1, T[0]); S.setSettings({ asOf: '2026-11' });
  await imp(P2, T[1]);
  n = 0;
  await view('changes');
  const h1 = head();
  C.chk('(Changes compares the two pulls)', n === 1 && /08:00 → pull of 2026-12-04 10:00/.test(h1), J({ n, h1 }));
  await view('changes'); await view('charts'); await view('changes'); await view('charts');
  C.eq('§120 drawn again and again, Changes and Charts read the one answer: one comparison in all', n, 1);

  await imp(P3, T[2]);
  await view('changes');
  C.chk('§120 an import (a new pull on screen, and a new pull compared with): compared again, and the heading follows', n === 2 && /10:00 → pull of 2026-12-04 12:00/.test(head()), J({ n, h: head() }));
  await view('charts'); await view('changes');
  C.eq('… once', n, 2);

  await click(main().querySelector('#uiHold button[data-act=hold][data-w=previous]'));
  await view('changes');
  C.chk('§120 a hold: compared again', n === 3 && !!S.holdOf('om'), J({ n }));

  S.setSettings({ asOf: '2026-12' }); await settle(60);
  await view('changes');
  C.eq('§120 a settings change: compared again', n, 4);
  await view('charts');
  C.eq('… and Charts reads that answer', n, 4);

  // an error is kept with the answer: Changes says it, Charts shows nothing moved, and neither asks again
  fail = true;
  S.setSettings({ asOf: '2026-11' }); await settle(60);
  await view('changes');
  const said = (main().querySelector('p.err') || {}).textContent || '';
  await view('charts'); await view('changes');
  C.chk('§120 a comparison that fails: Changes says why, and it is not tried again on each draw', /could not be worked out: planted failure/.test(said) && n === 5, J({ n, said }));
  fail = false;
  S.setSettings({ asOf: '2026-12' }); await settle(60);
  await view('changes');
  C.chk('… and the next change compares again, and it is shown', n === 6 && !main().querySelector('p.err') && /held pull/.test(head()), J({ n, h: head() }));
  // the comparison switched to the start of the year: the pull compared with changes and nothing in the plan does, so nothing
  // drops the kept answer; it is the pull compared with that must
  const ys = S.setYearStart('om', 'current', '2026-12-04T18:00:00.000Z');
  await view('changes');
  const n0 = n;
  await click(main().querySelector('[data-act=since][data-w=start]'));
  const hs = head();
  await click(main().querySelector('[data-act=since][data-w=last]'));
  const hl = head();
  C.chk('§120 switched to the start of the year and back: compared again each time, and the heading follows', ys && ys.ok && n === n0 + 2 && hs !== hl && /held pull/.test(hl), J({ ys, n0, n, hs, hl }));
  S.diffPulls = real;
  C.eq('(no error on the page)', J(A.errors.filter(e => !/^Not implemented: (Window's scrollTo\(\) method|HTMLInputElement\.prototype\.click|HTMLCanvasElement)/.test(String(e)))), '[]');
} catch (e) {
  C.chk('(the test ran to its end)', false, String(e && e.stack || e));
}
C.done();
