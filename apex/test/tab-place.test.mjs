// A box typed in and left with Tab keeps the keyboard's place (WCAG 2.4.3; review B4), in Chromium with the real keyboard.
// A text box's change comes as it is left: a page that redraws inside that change hands the keyboard to the page, and the
// next Tab starts again at the top. The rank boxes of Unfunded and Rack & Stack, the Spend Plan PDFs' Program title, FM
// Lead and Description boxes, and SFWG mode's note now wait for the keyboard to reach the next control before they redraw,
// as Settings' boxes always have. For each: where Tab goes from the box untouched is noted, then a value is typed and the
// box left with Tab; the keyboard must be on that same control, and the value taken. Invented data.
//
//   node apex/test/tab-place.test.mjs
process.env.TZ = 'America/New_York';
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CHROME } from '../../tools/chrome.mjs';
import { pageHtml, scratchDir, checks } from './harness.mjs';

const C = checks('tab-place');
const J = x => JSON.stringify(x);
const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description', 'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC',
  'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code', 'IPT', 'Spares WBS', 'Quantity', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];   // CONTRACT §2, restated
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => q(o[h])).join(','))).join('\n');
const row = (ccar, Title, pe, Date, Amount, PMO) => ({ FY: 2027, 'CCaR No': ccar, Title, Budget: 'USAF O&M- Tessa Base Discretionary', 'Plan Event': pe, Date, Amount, Alloc: 'Not Allocated', PMO });
const OM = [row('K1', 'Lark Repair', 'Lot 1', '2026-12-15', '1000000', 'Air Vehicle (AV)'), row('K2', 'Wren Overhaul', 'Phase I', '2027-02-16', '300000', 'Propulsion (PP)'),
  row('K3', 'Kite Spares', 'Kit', '2027-03-20', '200000', 'Air Vehicle (AV)')];
// THE UFR TRACKER, O&M FY2027, $K: 1 Depot tooling AV 900; 2 Field kits PP 500; 3 Test sets AV 300
const K = k => k * 100000;
const tl = (rank, title, pmo, ccar, k) => ({ ap: 'om', fy: 2027, sheet: 'O&M', row: 9 + rank, rank: String(rank), title, pmo, ccar, cents: [K(k), 0, 0, 0, 0, 0, 0], total: K(k), status: 'Unfunded', exec: 'Yes', sfcb: '' });
const TRK = { ok: true, fy: 2027, name: 'UFR Tracker FY27.xlsx', unit: 1000, tabs: [], notes: [], ignored: [],
  lines: [tl(1, 'Depot tooling', 'AV', 'TS9', 900), tl(2, 'Field kits', 'PP', 'TS8', 500), tl(3, 'Test sets', 'AV', 'TS7', 300)] };

let browser = null, scratch = null;
try {
  scratch = scratchDir('apex-tab-');
  const file = join(scratch.dir, 'apex.html');
  writeFileSync(file, pageHtml({}));
  browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const cx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await cx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  p.on('dialog', d => d.dismiss().catch(() => {}));
  await p.goto(pathToFileURL(file).href);
  await p.waitForSelector('#uiMain');
  await p.evaluate(async ([om, trk]) => {
    SP.applyImport(await SP.parseFiles([{ name: 'om.csv', data: om }], { now: '2026-11-09T12:00:00.000Z' }));
    SP.setSettings({ asOf: '2026-10' });
    SP.setUfr(trk, '2026-11-14T15:00:00.000Z');
  }, [csv(OM), TRK]);
  const go = async v => { await p.evaluate(v => document.querySelector('#uiNav button[data-v="' + v + '"]').click(), v); await p.waitForTimeout(150); };
  const at = () => p.evaluate(() => { const a = document.activeElement; return a ? (a.getAttribute('data-fkey') || a.id || a.tagName) : null; });
  // the box by its data-fkey: where Tab goes from it untouched, then a value typed and the box left with Tab. moved: where
  // the keyboard belongs when the change itself has made that next control unable to take it (▲ on a line now at the top)
  const tabOut = async (what, fkey, value, moved) => {
    const sel = '[data-fkey="' + fkey + '"]';
    if (!await p.$(sel)) { C.chk(what + ': the box is on the page', false, fkey); return null; }
    await p.click(sel); await p.waitForTimeout(80);
    await p.keyboard.press('Tab'); await p.waitForTimeout(200);
    const next = await at();
    await p.click(sel); await p.waitForTimeout(80);
    await p.keyboard.press('ControlOrMeta+A');
    await p.keyboard.type(value, { delay: 20 });
    await p.keyboard.press('Tab'); await p.waitForTimeout(300);
    const now = await at(), want = moved ? moved(next) : next;
    C.chk(what + ': typed and left with Tab, the keyboard is on the next control (' + want + '), not the page', !!next && next !== fkey && now === want, J({ next, now }));
    await p.keyboard.press('Tab'); await p.waitForTimeout(150);
    const then = await at();
    C.chk(what + ': … and the next Tab goes on from there, not back to the top', !!then && then !== 'BODY' && then !== 'fdd:svc' && then !== now, J({ now, then }));
    return { next, now };
  };
  const valueOf = fkey => p.$eval('[data-fkey="' + fkey + '"]', e => e.value);

  // ============================================================================ Unfunded, and Rack & Stack
  await go('ufr');
  const id = await p.$$eval('input[data-act=ufrrank]', xs => xs[1].getAttribute('data-fkey'));   // Field kits, rank 2
  await tabOut('Unfunded’s rank box', id, '1');
  C.eq('… and Field kits is rank 1, first in the list', [await valueOf(id), await p.$$eval('input[data-act=ufrrank]', xs => xs[0].getAttribute('data-fkey'))], ['1', id]);
  await p.click('#uiRsBtn'); await p.waitForTimeout(200);
  const id2 = await p.$$eval('input[data-act=ufrrank]', xs => xs[2].getAttribute('data-fkey'));   // the third line
  // Tab from its rank box goes to its ▲; moved to the top, its ▲ cannot be pressed, and the keyboard goes on to its ▼
  const R = await tabOut('Rack & Stack’s rank box', id2, '1', next => next.replace(/^rsup:/, 'rsdn:'));
  C.chk('… that line is rank 1, and its ▲ is the control Tab went to and cannot take the keyboard now', await valueOf(id2) === '1' && !!R && /^rsup:/.test(R.next)
    && await p.$eval('[data-fkey="' + R.next + '"]', b => b.disabled), J(R));
  await p.click('[data-act=rs][data-v=off]'); await p.waitForTimeout(150);

  // ============================================================================ Spend Plan PDFs
  await go('publish');
  await tabOut('Program title', 'pubhead:program', 'Program Tessa');
  C.eq('… and it is kept', await valueOf('pubhead:program'), 'Program Tessa');
  await tabOut('O&M FM Lead', 'pubfm:om', 'Lee Tessa');
  C.eq('… and it is kept', await valueOf('pubfm:om'), 'Lee Tessa');
  const d = await p.$$eval('input[data-act=pubdesc]', xs => xs[0].getAttribute('data-fkey'));
  await tabOut('a record’s Description', d, 'Repairs the lark');
  C.eq('… and it is kept', await valueOf(d), 'Repairs the lark');

  // ============================================================================ SFWG mode's note
  await go('sfwg');
  await p.click('[data-act=sfopen]'); await p.waitForTimeout(200);
  const n = await p.$eval('textarea[data-act=sfnote]', e => e.getAttribute('data-fkey'));
  await tabOut('an SFWG note', n, 'Asked for a quote');
  C.eq('… and it is kept', await valueOf(n), 'Asked for a quote');
  C.eq('no script error', errs, []);
} catch (e) {
  C.chk('the run stopped before the end: ' + String((e && e.stack) || e).split('\n').slice(0, 3).join(' | '), false);
} finally {
  if (browser) await browser.close();
  if (scratch) scratch.rm();
}
C.done();
