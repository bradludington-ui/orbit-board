// Every button of the start of the year, the holds and Plan vs Actual (CONTRACT §84 and its review of 9 Dec 2026; §77's holds),
// pressed in Chromium with the real mouse and keyboard, on the page built from src: set; set again over another (it asks: No
// keeps it, Yes replaces it); the same pull again (nothing changes); the earlier pull; Hold and Release (where the keyboard
// lands); the comparison choice; What moved redrawn by an import; Plan vs Actual's To date and Year, and its FY switch; Copy
// picture; Save picture; Export Excel, read by openpyxl; save and open again; Clear (No, then Yes); the view-only copy, by its
// button; Import from last version, by its button and the file chooser. The page's clock is fixed for each import (an import
// sets Data through from it, and each pull keeps its own import time); every figure is worked out by hand from the rows below.
// Invented data.
//
//   node apex/test/ptp-buttons.test.mjs
process.env.TZ = 'America/New_York';
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { CHROME } from '../../tools/chrome.mjs';
import { pageHtml, scratchDir, checks } from './harness.mjs';

const C = checks('ptp-buttons');
const scratch = scratchDir('apex-ptpb-'), OUT = scratch.dir, PAGE = join(OUT, 'apex.html');
writeFileSync(PAGE, pageHtml({}));
const url = f => pathToFileURL(f).href;

const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description', 'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC',
  'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code', 'IPT', 'Spares WBS', 'Quantity', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => q(o[h])).join(','))).join('\n');
const BUD = 'USAF O&M- Tessa Base Discretionary', AV = 'Air Vehicle (AV)', AE = 'Actual Execution';
const row = (pe, date, k, alloc, sub) => ({ FY: 2027, 'CCaR No': 'K1', Title: 'Lark Repair', Budget: BUD, 'Plan Event': pe, Date: date, Amount: String(k * 1000), Alloc: alloc || 'Forecast', PMO: AV, 'Sub-PMO': sub || '' });
const FFROW = { FY: 2027, 'CCaR No': 'K9', Title: 'Finch Kit', Budget: 'USAF Full Fund- Tessa Base Discretionary', 'Plan Event': 'Kit', Date: '2027-02-01', Amount: '40000', Alloc: 'Forecast', PMO: AV };
const START = [row('Lot 1', '2026-10-15', 100, '', 'Wren'), row('Lot 2', '2026-11-10', 200), row('Lot 3', '2027-03-01', 300), row('Lot 4', '2027-05-01', 50)];
const NOW = [row('Lot 1', '2026-10-15', 100, AE, 'Wren'), row('Lot 2', '2026-11-10', 150, AE), row('Lot 3', '2027-06-01', 300), row('Lot 5', '2027-01-05', 80)];
const NOW2 = [row('Lot 1', '2026-10-15', 100, AE, 'Wren'), row('Lot 2', '2026-11-10', 150, AE), row('Lot 3', '2027-06-01', 300), row('Lot 5', '2027-02-05', 80, AE)];
const file = (name, rows) => ({ name, mimeType: 'text/csv', buffer: Buffer.from(csv(rows), 'utf8') });

const chk = (name, ok, detail) => C.chk(name, ok, ok || detail === undefined ? '' : typeof detail === 'string' ? detail : JSON.stringify(detail));
const br = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
const cx = await br.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
await cx.grantPermissions(['clipboard-read', 'clipboard-write']);
// the clock each import reads: Data through is the last full month before it (Nov 2026 throughout), and each pull keeps its own time
const at = iso => cx.clock.setFixedTime(new Date(iso));
await at('2026-12-08T13:00:00.000Z');
async function open(url) {
  const p = await cx.newPage(), errs = [], dialogs = [];
  p.answers = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  p.on('dialog', d => { dialogs.push(d.type() + ': ' + d.message()); const a = p.answers.length ? p.answers.shift() : false; (a ? d.accept() : d.dismiss()).catch(() => {}); });
  await p.goto(url); await p.waitForSelector('#uiMain');
  return { p, errs, dialogs };
}
const fk = p => p.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-fkey'));
const msg = p => p.evaluate(() => (document.getElementById('uiMsg') || {}).textContent || '');
const nav = async (p, v) => { await p.locator('#uiNav [data-v="' + v + '"]').click(); await p.waitForTimeout(250); };
const key = async (p, sel) => { await p.locator(sel).focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(300); };
// Manage data is a toggle: open it only when it is closed (an empty page opens with it open)
const manage = async p => { const b = p.locator('#uiManageBtn'); if (await b.getAttribute('aria-expanded') !== 'true') await b.click(); await p.waitForTimeout(150); };
const imp = async (p, files) => { await p.setInputFiles('#uiFile', files); await p.waitForTimeout(1200); };

try {
  const A = await open(url(PAGE)), p = A.p;
  await imp(p, [file('om.csv', START), { name: 'ff.csv', mimeType: 'text/csv', buffer: Buffer.from(csv([FFROW]), 'utf8') }]);
  chk('imported: the page holds O&M and Full Fund', await p.evaluate(() => !!SP.state.pulls.current.om && !!SP.state.pulls.current.ff));
  // ---- What changed (Data checks): set the start of the year with the mouse
  await nav(p, 'changes');
  chk('What changed offers each appropriation the pull loaded now, and nothing is set', await p.locator('#uiYearStart li[data-ys=om] [data-act=ystart][data-w=current]').count() === 1 && await p.evaluate(() => SP.yearStartOf('om') === null));
  await p.locator('#uiYearStart li[data-ys=om] [data-act=ystart][data-w=current]').click(); await p.waitForTimeout(300);
  chk('mouse: Use the pull loaded now sets O&M’s start of the year, asking nothing, and says so naming Plan vs Actual', await p.evaluate(() => !!SP.yearStartOf('om') && SP.yearStartOf('ff') === null) && A.dialogs.length === 0 && /O&M: the pull of .* is the start of the year\. Plan vs Actual \(Spend Plans\)/.test(await msg(p)), await msg(p));
  chk('… the row now says the pull, with Use the pull loaded now and Clear', /Start of the year: the pull of/.test(await p.locator('#uiYearStart li[data-ys=om]').innerText()) && await p.locator('#uiYearStart li[data-ys=om] button').count() === 2, await p.locator('#uiYearStart li[data-ys=om]').innerText());
  // ---- the next pull: the earlier pull is START now
  await at('2026-12-08T15:00:00.000Z');
  await imp(p, [file('om.csv', NOW)]);
  const t1 = await p.evaluate(() => SP.state.pulls.previous.om.importedAt), t2 = await p.evaluate(() => SP.state.pulls.current.om.importedAt);
  chk('NOW imported: the start of the year is unchanged (START, the earlier pull)', await p.evaluate(t => SP.yearStartOf('om').importedAt === t, t1) && t1 !== t2);
  chk('… the earlier pull is offered too', await p.locator('#uiYearStart li[data-ys=om] [data-act=ystart][data-w=previous]').count() === 1);
  // keyboard: Use the pull loaded now while one is set: asks, No keeps it, Yes replaces it
  p.answers.push(false);
  await key(p, '#uiYearStart li[data-ys=om] [data-act=ystart][data-w=current]');
  chk('keyboard: Use the pull loaded now while one is set asks first, naming both pulls', A.dialogs.length === 1 && /^confirm: Use the pull of .* as the start of the year for O&M, in place of the pull of /.test(A.dialogs[0]), A.dialogs);
  chk('… No keeps it, says so, and the keyboard stays on the button', await p.evaluate(t => SP.yearStartOf('om').importedAt === t, t1) && /is kept: the pull of/.test(await msg(p)) && await fk(p) === 'ystart:om:current', [await msg(p), await fk(p)]);
  p.answers.push(true);
  await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  chk('… Yes replaces it with the pull loaded now, naming the one replaced; the keyboard stays on the button', await p.evaluate(t => SP.yearStartOf('om').importedAt === t, t2)
    && /in place of the pull of/.test(await msg(p)) && await fk(p) === 'ystart:om:current', [await msg(p), await fk(p)]);
  const nd = A.dialogs.length;
  await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  chk('… pressed again (the same pull) it asks nothing and changes nothing', A.dialogs.length === nd && /already the start of the year\. Nothing changed\./.test(await msg(p)), await msg(p));
  // mouse: back to START by the earlier pull, asking
  p.answers.push(true);
  await p.locator('#uiYearStart li[data-ys=om] [data-act=ystart][data-w=previous]').click(); await p.waitForTimeout(300);
  chk('mouse: Use the earlier pull asks, and Yes puts the start of the year back on START', A.dialogs.length === nd + 1 && await p.evaluate(t => SP.yearStartOf('om').importedAt === t, t1), A.dialogs.slice(nd));
  // keyboard: Hold that pull, then Release: neither touches the start of the year
  await key(p, '#uiHold li[data-hold=om] [data-act=hold][data-w=previous]');
  chk('keyboard: Hold that pull holds it, and the keyboard is on Release', await p.evaluate(() => !!SP.holdOf('om')) && await fk(p) === 'release:om', await fk(p));
  await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  chk('keyboard: Enter on Release releases it, and the keyboard is on Hold the pull loaded now', await p.evaluate(() => !SP.holdOf('om')) && await fk(p) === 'hold:om:current', await fk(p));
  chk('… neither touched the start of the year', await p.evaluate(t => SP.yearStartOf('om').importedAt === t, t1));
  // the comparison choice
  await p.locator('[data-act=since][data-w=start]').click(); await p.waitForTimeout(300);
  chk('Since the start of the year: pressed, the title and the section say so', await p.locator('[data-act=since][data-w=start]').getAttribute('aria-pressed') === 'true'
    && /since the start of the year/.test(await p.locator('#uiMain h2.title').innerText()) && /start of the year, pull of/.test(await p.locator('section.chg[data-ap=om] h3').innerText()));
  chk('… Full Fund, with none, is named as not compared', /No start of the year is set for Full Fund/.test(await p.locator('#uiMain').innerText()));
  chk('… the O&M hold row no longer says it compares with the last pull', /^The last pull, of /.test(await p.locator('#uiHold li[data-hold=om] .hwhat').innerText()), await p.locator('#uiHold li[data-hold=om] .hwhat').innerText());
  // ---- Charts: the What moved card has the same bars; NOW2 comes in with it on screen, compared with the last pull
  await nav(p, 'charts');
  chk('Charts: the What moved card says since the start of the year, with its bars', /What moved since the start of the year/.test(await p.locator('section[data-ch=moved] h3').first().innerText()) && await p.locator('#uiYearStartC li[data-ys=om]').count() === 1);
  await p.locator('#uiMain [data-act=since][data-w=last]').click(); await p.waitForTimeout(300);
  const later0 = await p.locator('#uiMvLater').getAttribute('data-c');
  await at('2026-12-09T15:00:00.000Z');
  await imp(p, [file('om.csv', NOW2)]);
  const later1 = await p.locator('#uiMvLater').getAttribute('data-c');
  chk('NOW2 imported with the card on screen (since the last pull): redrawn, NOW2 against NOW, Lot 5 later 80 (it was START against NOW, 300)', later0 === String(300 * 1000 * 100) && later1 === String(80 * 1000 * 100), [later0, later1]);
  await p.locator('#uiMain [data-act=since][data-w=start]').click(); await p.waitForTimeout(300);
  chk('… since the start of the year, on the card: START against NOW2, Lot 3 later 300 (Lot 5 is new)', await p.locator('#uiMvLater').getAttribute('data-c') === String(300 * 1000 * 100), await p.locator('#uiMvLater').getAttribute('data-c'));
  // ---- Plan vs Actual
  await nav(p, 'ptp');
  chk('Plan vs Actual: its title, and the O&M FY2027 block', /Performance to Plan: the start of the year to now/.test(await p.locator('#uiMain h2.title').innerText()) && await p.locator('section.ptpblk[data-bk="om|2027"]').count() === 1);
  const ends = async r => p.$$eval('section.ptpblk[data-bk="om|2027"] table.ptpm tr[data-r="' + r + '"] td', tds => tds.slice(-2).map(td => td.getAttribute('data-c')));
  chk('… the months end To date and Year: plan 300 and 650, actual 250 and 330, difference -50 and -320 ($K)', JSON.stringify([await ends('plan'), await ends('actual'), await ends('diff')])
    === JSON.stringify([['30000000', '65000000'], ['25000000', '33000000'], ['-5000000', '-32000000']]), [await ends('plan'), await ends('actual'), await ends('diff')]);
  chk('… the check holds', await p.locator('section.ptpblk[data-bk="om|2027"] .ptpchk').getAttribute('data-want') === await p.locator('section.ptpblk[data-bk="om|2027"] .ptpchk').getAttribute('data-got'));
  // the FY switch, keyboard
  await key(p, '[data-act=ptpfy][data-fy=all]');
  chk('keyboard: All pressed, the keyboard stays on it', await p.locator('[data-act=ptpfy][data-fy=all]').getAttribute('aria-pressed') === 'true' && await fk(p) === 'ptpfy:all', await fk(p));
  await key(p, '[data-act=ptpfy][data-fy="2027"]');
  chk('keyboard: FY2027 pressed', await p.locator('[data-act=ptpfy][data-fy="2027"]').getAttribute('aria-pressed') === 'true' && await fk(p) === 'ptpfy:2027');
  // Copy picture: on the clipboard, 2000 wide
  await p.locator('section.ptpblk[data-bk="om|2027"] [data-act=ptppic][data-w=copy]').click(); await p.waitForTimeout(1500);
  const clip = await p.evaluate(async () => {
    try { const items = await navigator.clipboard.read(); const it = items.find(i => i.types.includes('image/png')); if (!it) return 'no png'; const bmp = await createImageBitmap(await it.getType('image/png')); return bmp.width + 'x' + bmp.height; }
    catch (e) { return 'error ' + e.message; }
  });
  chk('Copy picture: a PNG on the clipboard, 2000 px wide', /^2000x\d+$/.test(clip) && /on the clipboard/.test(await msg(p)), [clip, await msg(p)]);
  // Save picture: a download
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('section.ptpblk[data-bk="om|2027"] [data-act=ptppic][data-w=save]').click()]);
  const png = join(OUT, dl.suggestedFilename()); await dl.saveAs(png);
  const b = readFileSync(png);
  chk('Save picture: “O&M FY2027 Performance to Plan.png”, a PNG 2000 px wide', dl.suggestedFilename() === 'O&M FY2027 Performance to Plan.png' && b.slice(1, 4).toString() === 'PNG' && b.readUInt32BE(16) === 2000, [dl.suggestedFilename(), b.readUInt32BE(16), b.readUInt32BE(20)]);
  // Export Excel, read by openpyxl
  const [dx] = await Promise.all([p.waitForEvent('download'), p.locator('[data-act=export]').first().click()]);
  const xl = join(OUT, 'export.xlsx'); await dx.saveAs(xl);
  const py = execFileSync('python3', ['-I', '-c', `
import openpyxl, json, sys
wb = openpyxl.load_workbook(sys.argv[1], data_only=True)
ws = wb['Performance to Plan']
rows = [[c for c in r] for r in ws.iter_rows(values_only=True)]
out = {'sheets': wb.sheetnames[:3]}
for r in rows:
    if r and r[0] in ('By month ($M)', 'Plan (start of the year)', 'Actual (obligated)', 'Difference'):
        vals = [v for v in r if v is not None]
        out[r[0]] = vals[-2:]
print(json.dumps(out))`, xl]).toString();
  const xo = JSON.parse(py);
  chk('Export Excel (read by openpyxl): Performance to Plan after the Summary; its months end To date and Year, with the same figures',
    JSON.stringify(xo.sheets) === JSON.stringify(['Summary', 'Performance to Plan', 'Slide Snapshots']) && JSON.stringify(xo['By month ($M)']) === '["To date","Year"]'
    && JSON.stringify(xo['Plan (start of the year)']) === '[0.3,0.65]' && JSON.stringify(xo['Actual (obligated)']) === '[0.25,0.33]' && JSON.stringify(xo['Difference']) === '[-0.05,-0.32]', xo);
  // ---- saved and opened again
  const saved = await p.evaluate(() => SP.savedHtml());
  writeFileSync(join(OUT, 'saved.html'), saved);
  const R = await open(url(join(OUT, 'saved.html')));
  chk('saved and opened again: the start of the year is kept, and Plan vs Actual draws it', await R.p.evaluate(() => !!SP.yearStartOf('om') && SP.yearStartOf('ff') === null && !SP.isDirty()));
  await nav(R.p, 'ptp');
  chk('… the same figures', JSON.stringify(await R.p.$$eval('section.ptpblk[data-bk="om|2027"] table.ptpm tr[data-r="actual"] td', tds => tds.slice(-2).map(td => td.getAttribute('data-c')))) === '["25000000","33000000"]');
  // ---- Clear, keyboard: No keeps it; Yes clears it; the keyboard on Use the pull loaded now
  await nav(R.p, 'changes');
  R.p.answers.push(false);
  await key(R.p, '#uiYearStart li[data-ys=om] [data-act=yclear]');
  chk('keyboard: Clear asks, naming the pull; No keeps it; the keyboard stays on Clear', /^confirm: Clear the start of the year for O&M \(the pull of /.test(R.dialogs[0] || '') && await R.p.evaluate(() => !!SP.yearStartOf('om')) && await fk(R.p) === 'yclear:om', [R.dialogs, await fk(R.p)]);
  R.p.answers.push(true);
  await R.p.keyboard.press('Enter'); await R.p.waitForTimeout(300);
  chk('… Yes clears it, says so, and the keyboard is on Use the pull loaded now', await R.p.evaluate(() => SP.yearStartOf('om') === null && SP.isDirty()) && /is cleared/.test(await msg(R.p)) && await fk(R.p) === 'ystart:om:current', [await msg(R.p), await fk(R.p)]);
  chk('… and the choice is gone with it (nothing set anywhere)', await R.p.locator('[data-act=since]').count() === 0);
  await nav(R.p, 'ptp');
  chk('… Plan vs Actual says none is set, and where to set one', await R.p.locator('#uiPtpNone').count() === 1);
  chk('no script error on the opened file', R.errs.length === 0, R.errs);
  await R.p.close();
  // ---- the view-only copy: published by its button
  await manage(p);
  const [dv] = await Promise.all([p.waitForEvent('download'), p.locator('[data-act=viewcopy]').click()]);
  const vo = join(OUT, 'copy.html'); await dv.saveAs(vo);
  const V = await open(url(vo));
  await nav(V.p, 'ptp');
  chk('the view-only copy: Plan vs Actual draws O&M FY2027 with the same figures', JSON.stringify(await V.p.$$eval('section.ptpblk[data-bk="om|2027"] table.ptpm tr[data-r="actual"] td', tds => tds.slice(-2).map(td => td.getAttribute('data-c')))) === '["25000000","33000000"]');
  await nav(V.p, 'charts');
  chk('… on Charts the choice, and no set or clear button', await V.p.locator('[data-act=since]').count() === 2 && await V.p.locator('[data-act=ystart], [data-act=yclear], [data-act=hold], [data-act=release]').count() === 0);
  await V.p.locator('[data-act=since][data-w=start]').click(); await V.p.waitForTimeout(300);
  chk('… and pressing Since the start of the year works there', /What moved since the start of the year/.test(await V.p.locator('section[data-ch=moved] h3').first().innerText()));
  chk('no script error in the copy', V.errs.length === 0, V.errs);
  await V.p.close();
  // ---- Import from last version, by its button and the file chooser, into a page that already holds a newer pull
  await at('2026-12-10T15:00:00.000Z');   // a later pull than the file it takes from holds
  const N = await open(url(PAGE));
  await imp(N.p, [file('om.csv', NOW2)]);
  await manage(N.p);
  const [fc] = await Promise.all([N.p.waitForEvent('filechooser'), N.p.locator('[data-act=lastpick]').click()]);
  await fc.setFiles(join(OUT, 'saved.html')); await N.p.waitForTimeout(1500);
  chk('Import from last version (button, file chooser): the start of the year comes across, named in the message', await N.p.evaluate(() => !!SP.yearStartOf('om') && SP.isDirty()) && /the start of the year for O&M \(the pull of/.test(await msg(N.p)), await msg(N.p));
  await nav(N.p, 'ptp');
  chk('… and Plan vs Actual on the new page is the old page’s', JSON.stringify(await N.p.$$eval('section.ptpblk[data-bk="om|2027"] table.ptpm tr[data-r="actual"] td', tds => tds.slice(-2).map(td => td.getAttribute('data-c')))) === '["25000000","33000000"]');
  chk('no script error on the new page', N.errs.length === 0, N.errs);
  await N.p.close();
  chk('no script error on the page', A.errs.length === 0, A.errs);
} catch (e) { chk('the run reached its end', false, String((e && e.stack) || e).split('\n').slice(0, 4).join(' | ')); }
finally { await br.close(); scratch.rm(); }
C.done();
