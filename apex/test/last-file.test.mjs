// Every file box takes the same file twice in a row (CONTRACT §34, §33; review B8), in Chromium, through the page's own
// buttons and the browser's file chooser. Import from last version's box is drawn once, with the page, and was never
// emptied: after an import it still held the file, and choosing that file again changed nothing in the box, so the browser
// fired no change and nothing happened, with no word said (a file refused, fixed and chosen again). Publish's Import
// descriptions and Load another emblem boxes did the same after a refusal, which does not draw the view again. The import
// box empties itself after use for this reason; every file box now does, as soon as its files are taken. Invented data.
//
//   node apex/test/last-file.test.mjs
process.env.TZ = 'America/New_York';
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CHROME } from '../../tools/chrome.mjs';
import { pageHtml, scratchDir, checks } from './harness.mjs';

const C = checks('last-file');
const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description', 'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC',
  'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code', 'IPT', 'Spares WBS', 'Quantity', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];   // CONTRACT §2, restated
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => (o[h] === undefined ? '' : String(o[h]))).join(','))).join('\n');
const OM = [{ FY: 2027, 'CCaR No': 'K1', Title: 'Lark Repair', Budget: 'USAF O&M- Tessa Base Discretionary', 'Plan Event': 'Lot 1', Date: '2027-01-15', Amount: '1000000', Alloc: 'Not Allocated', PMO: 'Air Vehicle (AV)' }];

let browser = null, scratch = null;
try {
  scratch = scratchDir('apex-last-');
  const file = join(scratch.dir, 'apex.html'), last = join(scratch.dir, 'APEX last.html'), wrong = join(scratch.dir, 'wrong.html');
  const badDesc = join(scratch.dir, 'descriptions.csv'), badEmb = join(scratch.dir, 'emblem.png');
  writeFileSync(file, pageHtml({}));
  writeFileSync(wrong, '<!doctype html><title>Not APEX</title><p>Some other page.</p>');
  writeFileSync(badDesc, 'Colour,Size\nblue,3\n');           // no CCaR or Description column: refused
  writeFileSync(badEmb, 'not a picture at all');              // named .png, but no picture: refused
  browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const cx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await cx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  await p.goto(pathToFileURL(file).href);
  await p.waitForSelector('#uiMain');
  // the last version: this page with a pull and a month, saved; then a page with a pull of its own takes its settings
  const saved = await p.evaluate(async text => { SP.applyImport(await SP.parseFiles([{ name: 'om.csv', data: text }], { now: '2026-11-09T12:00:00.000Z' })); SP.setSettings({ asOf: '2026-10' }); return SP.savedHtml(); }, csv(OM));
  writeFileSync(last, saved);
  // every file the page reads through Import from last version is counted, whatever it makes of it
  await p.evaluate(() => { const t = SP.takeSettings, w = SP.takePlan; window.__took = [];
    SP.takeSettings = (text, name) => { window.__took.push(name); return t(text, name); }; SP.takePlan = (text, name) => { window.__took.push(name); return w(text, name); }; });
  // the file chosen as a person chooses it: the page's own button, then the browser's file chooser
  const choose = async (path, act = 'lastpick', box = 'uiLastFile') => {
    const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 5000 }), p.evaluate(a => document.querySelector('[data-act=' + a + ']').click(), act)]);
    await fc.setFiles(path); await p.waitForTimeout(600);
    return p.evaluate(b => ({ took: window.__took.slice(), box: document.getElementById(b).value, msg: document.getElementById('uiMsg').textContent.trim() }), box);
  };
  if (!await p.$('[data-act=lastpick]')) await p.evaluate(() => { const b = document.querySelector('[data-act=manage], #uiManageBtn'); if (b) b.click(); });
  let r = await choose(last);
  C.eq('the last version chosen: read once, and the box emptied after', [r.took, r.box], [['APEX last.html'], '']);
  C.chk('… and the page says what it took', /APEX last\.html/.test(r.msg), r.msg);
  await p.evaluate(() => ui_say('', 'info'));
  r = await choose(last);
  C.eq('the same file chosen again: read again, and said again', [r.took, r.box, /APEX last\.html/.test(r.msg)], [['APEX last.html', 'APEX last.html'], '', true]);
  // a file refused, then chosen again (as after looking at it): refused again, not silence
  r = await choose(wrong);
  C.chk('a file that is not an APEX file: refused, and said', r.took.length === 3 && r.took[2] === 'wrong.html' && r.box === '' && r.msg !== '', JSON.stringify(r));
  await p.evaluate(() => ui_say('', 'info'));
  r = await choose(wrong);
  C.chk('… chosen again: refused again, and said again', r.took.length === 4 && r.took[3] === 'wrong.html' && r.msg !== '', JSON.stringify(r));
  // Publish's descriptions and emblem: a file refused, then chosen again, is refused again and said again
  await p.evaluate(() => document.querySelector('#uiNav button[data-v=publish]').click()); await p.waitForTimeout(300);
  for (const [what, path, act, box, said] of [['Import descriptions', badDesc, 'descpick', 'uiDescFile', /^“descriptions\.csv” was not imported/],
    ['Load another emblem', badEmb, 'embpick', 'uiEmbFile', /emblem\.png/]]) {
    await p.evaluate(() => ui_say('', 'info'));
    r = await choose(path, act, box);
    C.chk(what + ': a file it cannot use, refused and said, and the box emptied', said.test(r.msg) && r.box === '', JSON.stringify(r));
    await p.evaluate(() => ui_say('', 'info'));
    r = await choose(path, act, box);
    C.chk('… chosen again: refused again, and said again', said.test(r.msg) && r.box === '', JSON.stringify(r));
  }
  C.eq('no script error', errs, []);
} catch (e) {
  C.chk('the run stopped before the end: ' + String((e && e.stack) || e).split('\n').slice(0, 3).join(' | '), false);
} finally {
  if (browser) await browser.close();
  if (scratch) scratch.rm();
}
C.done();
