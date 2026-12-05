// The keyboard leaving an open list of the filter bar closes it (CONTRACT §78; review B7), in Chromium with the real
// keyboard. Services ▾ opened and left with Tab stayed open over the controls after it: typed into, the Find box ran its
// text under the list, and Esc pressed there pulled the keyboard back to Services ▾. Now Tab out of a list (or Shift+Tab
// from its button) closes it, and the keyboard stays where it went; moving inside the list, ticking a box in it, or a
// press on the list's own background keeps it open. Invented data.
//
//   node apex/test/fdd-leave.test.mjs
process.env.TZ = 'America/New_York';
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CHROME } from '../../tools/chrome.mjs';
import { pageHtml, scratchDir, checks } from './harness.mjs';

const C = checks('fdd-leave');
const J = x => JSON.stringify(x);
const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description', 'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC',
  'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code', 'IPT', 'Spares WBS', 'Quantity', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];   // CONTRACT §2, restated
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => q(o[h])).join(','))).join('\n');
const row = (ccar, Title, Budget, Date, Amount, PMO) => ({ FY: 2027, 'CCaR No': ccar, Title, Budget, 'Plan Event': 'Lot', Date, Amount, Alloc: 'Not Allocated', PMO });
const OM = [row('K1', 'Lark Repair', 'USAF O&M- Tessa Base Discretionary', '2027-01-15', '1000000', 'Air Vehicle (AV)'), row('K2', 'Wren Overhaul', 'USN CV O&M Tessa', '2027-02-16', '300000', 'Propulsion (PP)'),
  row('K3', 'Kite Spares', 'USAF O&M- Tessa Base Mandatory', '2027-03-20', '200000', 'Air Vehicle (AV)')];

let browser = null, scratch = null;
try {
  scratch = scratchDir('apex-fddl-');
  const file = join(scratch.dir, 'apex.html');
  writeFileSync(file, pageHtml({}));
  browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const cx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await cx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  await p.goto(pathToFileURL(file).href);
  await p.waitForSelector('#uiMain');
  await p.evaluate(async text => { SP.applyImport(await SP.parseFiles([{ name: 'om.csv', data: text }], { now: '2026-11-09T12:00:00.000Z' })); SP.setSettings({ asOf: '2026-10' }); }, csv(OM));
  await p.waitForTimeout(200);
  await p.evaluate(() => document.querySelector('#uiNav button[data-v=find]').click());
  await p.waitForTimeout(200);
  const at = () => p.evaluate(() => { const a = document.activeElement; return a ? (a.getAttribute('data-fkey') || a.id || a.tagName) : null; });
  const open = () => p.evaluate(() => [...document.querySelectorAll('#uiFilters .fmenu')].filter(m => !m.hidden).map(m => m.id));
  const expanded = w => p.$eval('[data-fkey="fdd:' + w + '"]', b => b.getAttribute('aria-expanded'));
  const key = async (k, ms = 200) => { await p.keyboard.press(k); await p.waitForTimeout(ms); };
  const services = await p.$$eval('#uiFdd-svc input[data-act=svc]', xs => xs.map(x => x.getAttribute('data-fkey')));
  // a list opened from its button with Enter, from nothing open (Esc first closes a list left open: Enter on its own button
  // would close it instead)
  const openList = async (w, what) => { if ((await open()).length) await key('Escape'); await p.focus('[data-fkey="fdd:' + w + '"]'); await key('Enter');
    C.eq(what + ': ' + (w === 'svc' ? 'Services' : 'Lanes') + ' ▾ is open', await open(), ['uiFdd-' + w]); };

  // ------------------------------------------------------------------ Tab out of Services ▾, onto Lanes ▾
  await p.focus('[data-fkey="fdd:svc"]'); await key('Enter');
  C.eq('Services ▾ opens with Enter', [await open(), await expanded('svc')], [['uiFdd-svc'], 'true']);
  // Tab through the list: All, None, then each service; the list stays open while the keyboard is inside it
  const inside = [];
  for (let i = 0; i < 2 + services.length; i++) { await key('Tab', 120); inside.push([await at(), (await open()).join()]); }
  C.eq('Tab moves through the list, All, None and every service, and it stays open', inside, ['fsvcall:1', 'fsvcall:0'].concat(services).map(k => [k, 'uiFdd-svc']));
  await key('Tab');
  C.eq('Tab from its last service: the list closes, and the keyboard is on Lanes ▾, not opened', [await at(), await open(), await expanded('svc'), await expanded('lane')], ['fdd:lane', [], 'false', 'false']);

  // ------------------------------------------------------------------ the reviewer's case: Tab on to the Find box and type
  await openList('svc', 'the reviewer’s case');
  for (let i = 0; i < 40 && await at() !== 'findq'; i++) await key('Tab', 80);
  C.eq('Tab on to the Find box: no list is open', [await at(), await open()], ['findq', []]);
  await p.keyboard.type('Lark', { delay: 30 }); await p.waitForTimeout(300);
  const typed = await p.evaluate(() => { const a = document.activeElement, r = a.getBoundingClientRect(), hit = document.elementFromPoint(r.left + 20, r.top + r.height / 2);
    return { focus: a.getAttribute('data-fkey'), value: a.value, start: hit === a }; });
  C.eq('… typed into, the box shows its own text: nothing lies over its start', typed, { focus: 'findq', value: 'Lark', start: true });
  await key('Escape');
  C.eq('… and Esc there leaves the keyboard in the box', [await at(), await open()], ['findq', []]);
  await p.fill('#uiFindQ', ''); await p.dispatchEvent('#uiFindQ', 'input'); await p.waitForTimeout(150);

  // ------------------------------------------------------------------ Shift+Tab from the list's button
  await openList('lane', 'Shift+Tab');
  await key('Shift+Tab');
  C.eq('Shift+Tab from Lanes ▾: the list closes, and the keyboard is on the control before it', [await open(), await expanded('lane'), (await at()).startsWith('svc:') || (await at()) === 'fdd:svc'], [[], 'false', true]);

  // ------------------------------------------------------------------ what keeps it open
  await openList('svc', 'what keeps it open');
  await key('Tab'); await key('Tab'); await key('Tab');   // All, None, the first service
  const first = await at();
  await key('Space', 300);
  C.eq('a service ticked off with Space: the list is drawn again and stays open, the keyboard on that box', [await at(), await open(), await p.$eval('[data-fkey="' + first + '"]', x => x.checked)], [first, ['uiFdd-svc'], false]);
  await key('Space', 300);
  C.eq('… and on again', [await at(), await open(), await p.$eval('[data-fkey="' + first + '"]', x => x.checked)], [first, ['uiFdd-svc'], true]);
  await p.click('#uiFdd-svc .fmhd > span:first-child'); await p.waitForTimeout(250);
  C.eq('a press on the list’s own heading keeps it open', await open(), ['uiFdd-svc']);
  await p.click('[data-fkey="' + services[1] + '"]'); await p.waitForTimeout(250);
  C.eq('a box in it clicked keeps it open, and the box takes the keyboard', [await open(), await at()], [['uiFdd-svc'], services[1]]);
  await p.click('[data-fkey="' + services[1] + '"]'); await p.waitForTimeout(250);
  // the keyboard in the list, then a click on another control of the bar: the click reaches that control. Pressed as a
  // hand presses, the button held down a moment (a redraw between the press and its release would lose the click)
  const press = async sel => { const r = await p.$eval(sel, e => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
    await p.mouse.move(r[0], r[1]); await p.mouse.down(); await p.waitForTimeout(150); await p.mouse.up(); await p.waitForTimeout(250); };
  await p.focus('[data-fkey="' + services[0] + '"]'); await key('Tab');
  await press('[data-fkey="fdd:lane"]');
  C.eq('the keyboard in Services ▾, then Lanes ▾ clicked: Lanes ▾ opens in its place', await open(), ['uiFdd-lane']);
  await p.focus('[data-fkey="lane:mand"]'); await key('Space', 300);
  C.eq('… Mandatory ticked off there with Space', await p.$eval('[data-fkey="lane:mand"]', x => x.checked), false);
  await press('.fclear');
  C.eq('… then Clear all clicked: it is cleared, and the list is closed', [await p.$eval('[data-fkey="lane:mand"]', x => x.checked), await open(), (await p.$eval('#uiMsg', e => e.textContent)).trim()],
    [true, [], 'Clear all: Mandatory is counted again.']);
  await p.click('[data-fkey="fdd:svc"]'); await p.waitForTimeout(150);
  await key('Escape');
  C.eq('Esc inside the list still closes it and puts the keyboard on its button', [await open(), await at()], [[], 'fdd:svc']);
  await p.click('[data-fkey="fdd:svc"]'); await p.waitForTimeout(150);
  await p.click('#uiFindCount'); await p.waitForTimeout(250);
  C.eq('a click outside still closes it', await open(), []);
  C.eq('no script error', errs, []);
} catch (e) {
  C.chk('the run stopped before the end: ' + String((e && e.stack) || e).split('\n').slice(0, 3).join(' | '), false);
} finally {
  if (browser) await browser.close();
  if (scratch) scratch.rm();
}
C.done();
