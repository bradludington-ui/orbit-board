// The CR's two dates typed with the keyboard, in Chromium (CONTRACT §75; review B1). Chromium fires a change on a date box
// each time the parts typed make a whole date, so "01 15 2027" arrives as 5 Jan, 15 Jan, 0002, 0020, 0202 and 2027: the page
// took the first and redrew, the keyboard went to the page and the rest of the typing went nowhere. A typed date is taken
// when the box is left or Enter is pressed; a date picked from the calendar (a change with no key pressed) at once; one
// half typed and left is put back, saying why; and a date this browser remembers that is not one (0002-02-07, from an
// earlier APEX) is passed over. A change sent by hand never reproduces any of this, so the digits are typed with the real
// keyboard. Invented data.
//
//   node apex/test/cr-typing.test.mjs
process.env.TZ = 'America/New_York';
import { chromium } from 'playwright-core';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CHROME } from '../../tools/chrome.mjs';
import { pageHtml, scratchDir, checks } from './harness.mjs';

const C = checks('cr-typing');
const J = x => JSON.stringify(x);
const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description', 'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC',
  'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code', 'IPT', 'Spares WBS', 'Quantity', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];   // CONTRACT §2, restated
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => q(o[h])).join(','))).join('\n');
const row = (ccar, Title, pe, Date, Amount) => ({ FY: 2027, 'CCaR No': ccar, Title, Budget: 'USAF O&M- Tessa Base Discretionary', 'Plan Event': pe, Date, Amount, Alloc: 'Not Allocated', PMO: 'Air Vehicle (AV)' });
const OM = [row('K1', 'Lark Repair', 'Lot 1', '2027-01-20', '1000000'), row('K2', 'Wren Overhaul', 'Phase I', '2027-02-16', '300000'), row('K3', 'Kite Spares', 'Kit', '2027-03-20', '200000')];
const OUT = process.env.APEX_SHOTS || '';   // a folder for the screenshot of the dates after typing, when asked for

let browser = null, scratch = null;
try {
  scratch = scratchDir('apex-crt-');
  const file = join(scratch.dir, 'apex.html');
  writeFileSync(file, pageHtml({}));
  browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const cx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const p = await cx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  // The CR dates default to today through the end of the fourth month after, so on 12 Dec 2026 the default WAS the two dates
  // this test picks, a pick changed nothing and nothing was kept (it failed that day on main as well). The browser's clock is
  // held on a day of its own, so what is picked always differs from the default, whatever day the test runs.
  await p.clock.setFixedTime(new Date('2026-11-14T15:00:00'));
  await p.goto(pathToFileURL(file).href);
  await p.waitForSelector('#uiMain');
  await p.evaluate(async text => { SP.applyImport(await SP.parseFiles([{ name: 'om.csv', data: text }], { now: '2026-11-09T12:00:00.000Z' })); SP.setSettings({ asOf: '2026-11' }); }, csv(OM));
  const state = await p.evaluate(() => JSON.parse(JSON.stringify(SP.state)));
  const go = async () => { await p.waitForSelector('#uiNav button[data-v=cr]', { state: 'attached' }); await p.evaluate(() => document.querySelector('#uiNav button[data-v=cr]').click()); await p.waitForTimeout(150); };
  await go();
  const read = () => p.evaluate(() => ({ start: ui.cr.start, end: ui.cr.end, boxes: [...document.querySelectorAll('input[data-act=crd]')].map(i => i.value),
    kept: (() => { try { return JSON.parse(localStorage.getItem('sfcbsp.cr') || 'null'); } catch (e) { return 'unreadable'; } })(),
    focus: document.activeElement ? (document.activeElement.getAttribute('data-fkey') || document.activeElement.tagName) : null, msg: document.getElementById('uiMsg').textContent,
    bad: !!document.getElementById('uiCrBad') }));
  const pick = (f, v) => p.evaluate(([f, v]) => { const el = document.querySelector('input[data-fkey="crd:' + f + '"]'); el.focus(); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
    return ui.cr[f]; }, [f, v]);
  // the box's first part (the month), pressed with the mouse as a person would
  const into = async f => { const r = await (await p.$('input[data-fkey="crd:' + f + '"]')).boundingBox(); await p.mouse.click(r.x + 12, r.y + r.height / 2); await p.waitForTimeout(80); };
  const type = async s => { for (const ch of s) { await p.keyboard.type(ch); await p.waitForTimeout(40); } };
  // Tab inside a date box moves from part to part and to its calendar button before it leaves the box: pressed until the
  // keyboard is out of it, and nothing may be taken before then
  const leave = async f => { const held = [];
    for (let i = 0; i < 6; i++) { await p.keyboard.press('Tab'); await p.waitForTimeout(150);
      const s = await p.evaluate(f => ({ in: document.activeElement === document.querySelector('input[data-fkey="crd:' + f + '"]'), v: ui.cr[f] }), f);
      if (!s.in) return held; held.push(s.v); }
    return held; };

  // ---------------------------------------------------------------- a date picked from the calendar: taken at once
  C.eq('a date picked from the calendar (a change with no key pressed in the box) is taken at once', await pick('start', '2026-12-12'), '2026-12-12');
  await p.waitForTimeout(80);
  C.eq('… and the keyboard stays in the box', (await read()).focus, 'crd:start');
  await pick('end', '2027-04-30'); await p.waitForTimeout(80);
  let r = await read();
  C.eq('the two dates picked, kept in this browser', J([r.start, r.end, r.kept]), J(['2026-12-12', '2027-04-30', { start: '2026-12-12', end: '2027-04-30' }]));

  // ---------------------------------------------------------------- typed: nothing is taken until the box is left
  await into('start');
  await type('01');
  r = await read();
  C.eq('typing "01" into CR starts takes nothing yet, and the box keeps the keyboard', J([r.start, r.kept.start, r.focus]), J(['2026-12-12', '2026-12-12', 'crd:start']));
  await type('152');
  r = await read();
  C.eq('… nor does a year typed as far as its first digit (0002)', J([r.start, r.kept.start, r.focus]), J(['2026-12-12', '2026-12-12', 'crd:start']));
  await type('027');
  r = await read();
  C.eq('… nor the whole date, 01/15/2027, while the box has the keyboard', J([r.start, r.kept.start, r.focus, r.boxes[0]]), J(['2026-12-12', '2026-12-12', 'crd:start', '2027-01-15']));
  C.chk('… and the message line says it is used once the box is left or Enter is pressed', /CR starts 15 Jan 2027 is used once you leave the box or press Enter/.test(r.msg), r.msg);
  C.chk('Tab moving inside the box (to its calendar button) takes nothing either', (await leave('start')).every(v => v === '2026-12-12'));
  r = await read();
  C.eq('Tab out of the box: 15 Jan 2027 is taken and kept in this browser, and the keyboard is on CR ends', J([r.start, r.kept.start, r.focus, r.boxes[0]]), J(['2027-01-15', '2027-01-15', 'crd:end', '2027-01-15']));
  C.chk('… and it is said', /CR starts set to 15 Jan 2027/.test(r.msg), r.msg);

  // CR ends, typed straight after the Tab, with its year typed digit by digit
  await type('0331');
  await type('2');
  r = await read();
  C.eq('a year typed into CR ends is not taken at 0002', J([r.end, r.kept.end, r.focus]), J(['2027-04-30', '2027-04-30', 'crd:end']));
  await type('027');
  C.chk('… nor at 2027 while the keyboard is still inside the box', (await leave('end')).every(v => v === '2027-04-30'));
  r = await read();
  C.eq('Tab out: CR ends is 31 Mar 2027, kept, and the keyboard is on the next control, Download (never on the page)', J([r.end, r.kept.end, r.focus, r.bad]), J(['2027-03-31', '2027-03-31', 'crdl', false]));
  if (OUT) { mkdirSync(OUT, { recursive: true }); await p.screenshot({ path: join(OUT, 'cr-dates-typed.png') }); }

  // ---------------------------------------------------------------- Enter takes it, and the keyboard stays
  await into('start');
  await type('12122026');
  r = await read();
  C.eq('typed again, not yet taken', r.start, '2027-01-15');
  await p.keyboard.press('Enter'); await p.waitForTimeout(150);
  r = await read();
  C.eq('Enter takes 12 Dec 2026, and the keyboard stays in CR starts', J([r.start, r.kept.start, r.focus, r.boxes[0]]), J(['2026-12-12', '2026-12-12', 'crd:start', '2026-12-12']));

  // ---------------------------------------------------------------- half typed and left: put back, and said
  await into('end');
  await p.keyboard.press('Backspace'); await p.waitForTimeout(60);
  r = await read();
  C.chk('a part cleared: the box no longer holds a whole date, and CR ends is not changed', r.boxes[1] === '' && r.end === '2027-03-31', J(r));
  C.chk('Tab through its parts changes nothing', (await leave('end')).every(v => v === '2027-03-31'));
  r = await read();
  C.eq('left half typed: the box is put back to 31 Mar 2027, nothing changed, and the keyboard moved on', J([r.end, r.kept.end, r.boxes[1], r.focus]), J(['2027-03-31', '2027-03-31', '2027-03-31', 'crdl']));
  C.chk('… and the message says why', /CR ends must be a whole date from 1 Jan 1990 to 31 Dec 2100; the box was left empty\. It was not changed: it stays 31 Mar 2027\./.test(r.msg), r.msg);
  C.eq('no script error', J(errs), '[]');

  // ---------------------------------------------------------------- a date this browser remembers that is not one
  const file2 = join(scratch.dir, 'apex-plan.html');
  writeFileSync(file2, pageHtml({ state }));
  const p2 = await cx.newPage(), errs2 = [];
  p2.on('pageerror', e => errs2.push(String(e)));
  await p2.clock.setFixedTime(new Date('2026-11-14T15:00:00'));
  await p2.goto(pathToFileURL(file2).href);
  await p2.waitForSelector('#uiNav button[data-v=cr]', { state: 'attached' });
  // seeded from the loaded page (never from an init script), as an earlier APEX left it, then opened again
  await p2.evaluate(() => localStorage.setItem('sfcbsp.cr', JSON.stringify({ start: '0002-02-07', end: '2027-02-30' })));
  await p2.reload();
  await p2.waitForSelector('#uiNav button[data-v=cr]', { state: 'attached' });
  await p2.evaluate(() => document.querySelector('#uiNav button[data-v=cr]').click()); await p2.waitForTimeout(150);
  const s1 = await p2.evaluate(() => { const today = ui_crToday(), y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7)) + 4, yy = y + Math.floor((m - 1) / 12), mm = (m - 1) % 12 + 1;
    return { boxes: [...document.querySelectorAll('input[data-act=crd]')].map(i => i.value), want: [today, yy + '-' + String(mm).padStart(2, '0') + '-' + String(new Date(Date.UTC(yy, mm, 0)).getUTCDate()).padStart(2, '0')],
      bad: document.getElementById('uiCrBad') ? document.getElementById('uiCrBad').textContent : '' }; });
  C.eq('remembered as 0002-02-07 and 2027-02-30 (neither a date the boxes take): both passed over, today and the end of the fourth month after shown', J(s1.boxes), J(s1.want));
  C.chk('… and the page is not refused for them', !/0002|ends before|one fiscal year/.test(s1.bad), s1.bad);
  await p2.evaluate(() => localStorage.setItem('sfcbsp.cr', JSON.stringify({ start: '2026-12-12', end: '0002-02-07' })));
  await p2.reload();
  await p2.waitForSelector('#uiNav button[data-v=cr]', { state: 'attached' });
  await p2.evaluate(() => document.querySelector('#uiNav button[data-v=cr]').click()); await p2.waitForTimeout(150);
  C.eq('a good start kept with a bad end: the start is shown, the end worked out from it', J(await p2.evaluate(() => [...document.querySelectorAll('input[data-act=crd]')].map(i => i.value))), J(['2026-12-12', '2027-04-30']));
  C.eq('no script error on the page opened again', J(errs2), '[]');
  await cx.close();
} catch (err) {
  console.error(err);
  C.chk('the test ran to its end', false, (err && err.message) || String(err));
} finally {
  if (browser) await browser.close();
  if (scratch) scratch.rm();
}
C.done();
