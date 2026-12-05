// The filter bar's Services list on a small phone (CONTRACT §78; review B5), in Chromium with a touch screen. The list was
// fixed to the screen with no height limit, so at 360×640 its last service (Service not identified) and at 360×568 USN
// too sat under the bottom CUI line, where a tap reached the line and not the box; and it was left where the bar sits with
// the page at its top, so on a scrolled page it opened away from its button. Now it is placed from its button, never under
// either CUI line, and what does not fit scrolls inside it. Every service in it is brought into view inside the list,
// found at its centre (elementFromPoint) and tapped there; the tap must turn it off and a second tap on again, the list
// keeping its place and how far it was scrolled. Invented data.
//
//   node apex/test/fmenu-phone.test.mjs
process.env.TZ = 'America/New_York';
import { chromium } from 'playwright-core';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CHROME } from '../../tools/chrome.mjs';
import { pageHtml, scratchDir, checks } from './harness.mjs';

const C = checks('fmenu-phone');
const J = x => JSON.stringify(x);
const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description', 'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC',
  'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code', 'IPT', 'Spares WBS', 'Quantity', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];   // CONTRACT §2, restated
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => q(o[h])).join(','))).join('\n');
// every service's budget, and one no rule names (Service not identified, §3); twelve requirements, so the page scrolls
const SV = ['USAF O&M- Tessa Base Discretionary', 'USAF ANG O&M Tessa', 'USAF AFRC O&M Tessa', 'USN STOVL O&M Tessa', 'USN USMC CV O&M Tessa', 'USN CV O&M Tessa', 'Tessa Shared O&M Discretionary'];
const ROWS = [];
for (let i = 0; i < 12; i++) ROWS.push({ FY: 2027, 'CCaR No': 'TS' + (100 + i), Title: 'Invented requirement ' + i, Budget: SV[i % SV.length], 'Plan Event': 'Lot ' + i,
  Date: '2027-' + String(1 + (i % 9)).padStart(2, '0') + '-10', Amount: String(100000 * (i + 1)), Alloc: 'Not Allocated', PMO: i % 2 ? 'Propulsion (PP)' : 'Air Vehicle (AV)' });
const OUT = process.env.APEX_SHOTS || '';   // a folder for the screenshot of the list on a 360×568 phone, when asked for

let browser = null, scratch = null;
try {
  scratch = scratchDir('apex-fmp-');
  const file = join(scratch.dir, 'apex.html');
  writeFileSync(file, pageHtml({}));
  browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  for (const [width, height] of [[360, 640], [360, 568], [320, 568]]) {
    const at = width + '×' + height;
    const cx = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true });
    const p = await cx.newPage(), errs = [];
    p.on('pageerror', e => errs.push(String(e)));
    await p.goto(pathToFileURL(file).href);
    await p.waitForSelector('#uiMain');
    await p.evaluate(async text => { SP.applyImport(await SP.parseFiles([{ name: 'om.csv', data: text }], { now: '2026-11-09T12:00:00.000Z' })); SP.setSettings({ asOf: '2026-10' }); }, csv(ROWS));
    await p.waitForTimeout(200);
    await p.evaluate(() => { document.getElementById('uiNavBtn').click(); });
    await p.waitForTimeout(150);
    await p.evaluate(() => document.querySelector('#uiNav button[data-v=find]').click());
    await p.waitForTimeout(200);
    // where the list sits against its button and the two CUI lines
    const where = () => p.evaluate(() => {
      const m = document.getElementById('uiFdd-svc'), b = document.querySelector('[data-fkey="fdd:svc"]'), r = m.getBoundingClientRect(), rb = b.getBoundingClientRect();
      const top = document.querySelector('.cui-top').getBoundingClientRect().bottom, bot = document.querySelector('.cui-bottom').getBoundingClientRect().top;
      return { open: !m.hidden, top: Math.round(r.top), bottom: Math.round(r.bottom), btnTop: Math.round(rb.top), btnBottom: Math.round(rb.bottom), cuiTop: Math.round(top), cuiBottom: Math.round(bot),
        scrolls: m.scrollHeight > m.clientHeight + 1, n: m.querySelectorAll('input[data-act=svc]').length };
    });
    // placed from its button: under it (its top 4 px below the button) or, with more room above, over it (its bottom 4 px above)
    const fromBtn = W => Math.abs(W.top - (W.btnBottom + 4)) <= 1 || Math.abs(W.bottom - (W.btnTop - 4)) <= 1;
    await p.tap('[data-fkey="fdd:svc"]'); await p.waitForTimeout(200);
    let W = await where();
    C.chk(at + ': the list opens from its button, between the two CUI lines', W.open && W.top >= W.cuiTop && W.bottom <= W.cuiBottom && fromBtn(W), J(W));
    C.eq(at + ': it holds all seven services', W.n, 7);
    if (OUT && width === 360 && height === 568) { mkdirSync(OUT, { recursive: true }); await p.screenshot({ path: join(OUT, 'services-360x568.png') }); }
    // every service: brought into view inside the list, its centre is its own box, and a tap there turns it off, then on
    const names = await p.$$eval('#uiFdd-svc input[data-act=svc]', xs => xs.map(x => x.getAttribute('data-fkey')));
    const bad = [];
    for (const k of names) {
      const spot = () => p.evaluate(k => {
        const m = document.getElementById('uiFdd-svc'), i = m.querySelector('[data-fkey="' + k + '"]'), l = i.closest('label');
        // into view inside the list, as a finger scrolling it would bring it
        const lr = l.getBoundingClientRect(), mr = m.getBoundingClientRect();
        if (lr.top < mr.top) m.scrollTop -= mr.top - lr.top + 2; else if (lr.bottom > mr.bottom) m.scrollTop += lr.bottom - mr.bottom + 2;
        const r = l.getBoundingClientRect(), x = r.left + Math.min(40, r.width / 2), y = r.top + r.height / 2, hit = document.elementFromPoint(x, y);
        return { x, y, mine: !!hit && l.contains(hit), what: hit ? (hit.className || hit.tagName) : null, checked: i.checked, scroll: m.scrollTop,
          inView: r.top >= mr.top - 1 && r.bottom <= mr.bottom + 1 && r.bottom <= document.querySelector('.cui-bottom').getBoundingClientRect().top };
      }, k);
      const s = await spot();
      if (!s.mine || !s.inView) { bad.push(k + ' not reachable: ' + J(s)); continue; }
      await p.touchscreen.tap(s.x, s.y); await p.waitForTimeout(250);
      const s2 = await p.evaluate(([k, x, y]) => { const m = document.getElementById('uiFdd-svc'), i = m && m.querySelector('[data-fkey="' + k + '"]'), hit = document.elementFromPoint(x, y);
        return { open: !!m && !m.hidden, checked: i ? i.checked : null, still: !!hit && !!i && i.closest('label').contains(hit), scroll: m ? m.scrollTop : null }; }, [k, s.x, s.y]);
      if (!s2.open || s2.checked !== false || !s2.still || s2.scroll !== s.scroll) { bad.push(k + ' tapped: ' + J(s2) + ' (before ' + J(s) + ')'); continue; }
      await p.touchscreen.tap(s.x, s.y); await p.waitForTimeout(250);
      if (await p.evaluate(k => document.querySelector('#uiFdd-svc [data-fkey="' + k + '"]').checked, k) !== true) bad.push(k + ': a second tap did not turn it back on');
    }
    C.eq(at + ': every service in the list is reached and turned off and on with a tap at its centre, the list open and scrolled as it was', bad, []);
    W = await where();
    C.chk(at + ': the list is still within the two CUI lines after its switches were drawn again', W.open && W.top >= W.cuiTop && W.bottom <= W.cuiBottom, J(W));
    // the page scrolled: the list opens from its button where the button now is, and follows it while the page scrolls
    await p.tap('[data-fkey="fdd:svc"]'); await p.waitForTimeout(150);
    await p.evaluate(() => window.scrollTo(0, 40)); await p.waitForTimeout(150);
    await p.tap('[data-fkey="fdd:svc"]'); await p.waitForTimeout(200);
    W = await where();
    C.chk(at + ': with the page scrolled, it opens from its button where the button now is', W.open && fromBtn(W) && W.top >= W.cuiTop && W.bottom <= W.cuiBottom, J(W));
    await p.evaluate(() => window.scrollTo(0, 20)); await p.waitForTimeout(200);
    W = await where();
    C.chk(at + ': and it follows its button as the page scrolls', W.open && fromBtn(W) && W.top >= W.cuiTop && W.bottom <= W.cuiBottom, J(W));
    C.eq(at + ': no script error', errs, []);
    await cx.close();
  }
} catch (e) {
  C.chk('the run stopped before the end: ' + String((e && e.stack) || e).split('\n').slice(0, 3).join(' | '), false);
} finally {
  if (browser) await browser.close();
  if (scratch) scratch.rm();
}
C.done();
