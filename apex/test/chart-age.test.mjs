// Charts › Late awards: every age has its colour, and each colour's class can be found in the page (review B, code quality).
// The bar of a late award is darker as it ages (style.css .chlbar.a0 to .a4, "Darker is older"). The class was built as
// 'chlbar a' + age, so npm run deadcode, which reads a class built by concatenation only from a prefix of two letters or
// more, read .a0, .a1 and .a2 as matching nothing: three rules that are drawn, offered for removal. Each class is now
// written out whole. The list of ages is read from the page's own style rules, never restated here. Invented data.
//
//   node apex/test/chart-age.test.mjs
process.env.TZ = 'America/New_York';
import { loadTool, pageHtml, checks } from './harness.mjs';

const C = checks('chart-age');
const J = x => JSON.stringify(x);
const settle = (ms = 60) => new Promise(res => setTimeout(res, ms));
const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description', 'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC',
  'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code', 'IPT', 'Spares WBS', 'Quantity', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];   // CONTRACT §2, restated
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => (o[h] === undefined ? '' : String(o[h]))).join(','))).join('\n');

const tt = loadTool({ html: pageHtml({}) });
const W = tt.window, doc = W.document, SP = tt.SP;
try {
  // the colours, from the page's own style: [class, background], in the order the page writes them
  const style = [...doc.querySelectorAll('style')].map(s => s.textContent).join('\n');
  const AGES = [...style.matchAll(/\.chlbar\.(a\d+)\{background:([^}]+)\}/g)].map(m => [m[1], m[2].trim()]);
  C.chk('the page styles a late award’s bar by its age, in more than one colour, each its own', AGES.length >= 2 && new Set(AGES.map(a => a[1])).size === AGES.length, J(AGES));
  // each class written out whole, where a reader and npm run deadcode can find it
  const script = [...doc.querySelectorAll('script')].map(s => s.textContent).join('\n');
  C.eq('each age’s class is written out whole in the page’s code, not built from "a" and a number',
    AGES.map(a => [a[0], new RegExp('[\'"]chlbar ' + a[0] + '[\'"]').test(script)]), AGES.map(a => [a[0], true]));

  // one late award at each age the style names, and one older than the last: Data through Oct 2026, each award planned
  // that many months before, none awarded
  const last = AGES.length - 1, ages = AGES.map((a, i) => i).concat([last + 2]);
  const rows = ages.map(k => { const n = 2026 * 12 + 9 - k, y = Math.floor(n / 12), mo = n % 12;
    return { FY: mo >= 9 ? y + 1 : y, 'CCaR No': 'K' + k, Title: 'Kestrel ' + k, Budget: 'USAF O&M- Tessa Base Discretionary', 'Plan Event': 'Lot', Date: y + '-' + String(mo + 1).padStart(2, '0') + '-05',
      Amount: String(900000 - k * 10000), Alloc: 'Not Allocated', PMO: 'Air Vehicle (AV)' }; });
  SP.applyImport(await SP.parseFiles([{ name: 'om.csv', data: csv(rows) }], { now: '2026-11-09T12:00:00.000Z' }));
  SP.setSettings({ asOf: '2026-10' });
  await settle(80);
  doc.querySelector('#uiNav [data-act=view][data-v="charts"]').dispatchEvent(new W.MouseEvent('click', { bubbles: true }));
  await settle(80);
  const drawn = [...doc.querySelectorAll('.chlate tbody tr')].map(tr => [Number(tr.querySelector('.chdue').getAttribute('data-age')), tr.querySelector('.chlbar').className])
    .sort((a, b) => a[0] - b[0]);
  C.eq('every age is drawn in its own colour, and an award older than the last age in the last one', drawn, ages.map(k => [k, 'chlbar ' + AGES[Math.min(last, k)][0]]));
  C.eq('no script error', tt.errors.filter(e => !/^Not implemented/.test(String(e))), []);
} catch (e) {
  C.chk('the run stopped before the end: ' + String((e && e.stack) || e).split('\n').slice(0, 3).join(' | '), false);
} finally {
  tt.close();
}
C.done();
