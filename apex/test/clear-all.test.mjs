// The filter bar's chips and Clear all, in Chromium (CONTRACT §78; reviews B3 and A5). Every control that narrows what a
// screen shows has a chip: the bar's switches and boxes, and the view's own (Projected award and the Find box on
// Requirements; the appropriation buttons, Show, Funding status and the Find box on Unfunded; Show and the Find box on SRRB;
// Show in SFWG mode; the "show only" tick on Publish). Clear all puts every one of them back, draws the page once, says
// exactly what it put back, and leaves the keyboard on Services ▾. A chip's ✕ puts back that one and hands the keyboard to
// the chip that took its place, else the one before it, else Services ▾. Before: those controls had no chip, Clear all left
// them as they were while saying every box was back at All, and it drew the page once per box, the keyboard ending on the
// page. The keyboard is the real one; every expectation is written out by hand from the rows below. Invented data.
//
//   node apex/test/clear-all.test.mjs
process.env.TZ = 'America/New_York';
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CHROME } from '../../tools/chrome.mjs';
import { pageHtml, scratchDir, checks } from './harness.mjs';

const C = checks('clear-all');
const J = x => JSON.stringify(x);
// the pull's 32 column headings (CONTRACT §2, restated), column Y headed SRRB in place of Quantity (§44)
const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description', 'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC',
  'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code', 'IPT', 'Spares WBS', 'SRRB', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => q(o[h])).join(','))).join('\n');
const AV = 'Air Vehicle (AV)', PP = 'Propulsion (PP)', NA = 'Not Allocated', EX = 'Actual Execution is allocated';
const B = { disc: 'USAF O&M- Tessa Base Discretionary', mand: 'USAF O&M- Tessa Base Mandatory', sp: 'USAF APN Spares Tessa Base Initial' };
const row = (FY, ccar, Title, Budget, pe, Date, Amount, Alloc, PMO, SRRB) => ({ FY, 'CCaR No': ccar, Title, Budget, 'Plan Event': pe, Date, Amount, Alloc, PMO, SRRB });
// THE PULL (Data through Oct-2026):
//   O&M FY2027  K1 Lark Repair    "Lot 1"    Discretionary  Sep 2026  1,000,000  planned   AV  Yes   <- Sep has closed: late
//               K2 Wren Overhaul  "Phase I"  Discretionary  Feb 2027    300,000  planned   PP  Yes
//               K3 Kite Spares    "Kit"      Discretionary  Mar 2027    200,000  awarded   AV  Yes   <- obligated: not Unobligated
//               K4 Heron Tools    "Tools"    Mandatory      Jan 2027    400,000  planned   PP        <- a Mandatory plan event
//   O&M FY2028  K5 Finch Kit      "Kit"      Discretionary  Nov 2027    500,000  planned   AV
//   Spares 2027 K6 Robin Spares   "Kit"      Discretionary  Apr 2027    700,000  planned   PP  Yes
const OM = [row(2027, 'K1', 'Lark Repair', B.disc, 'Lot 1', '2026-09-15', '1000000', NA, AV, 'Yes'), row(2027, 'K2', 'Wren Overhaul', B.disc, 'Phase I', '2027-02-16', '300000', NA, PP, 'Yes'),
  row(2027, 'K3', 'Kite Spares', B.disc, 'Kit', '2027-03-20', '200000', EX, AV, 'Yes'), row(2027, 'K4', 'Heron Tools', B.mand, 'Tools', '2027-01-10', '400000', NA, PP, ''),
  row(2028, 'K5', 'Finch Kit', B.disc, 'Kit', '2027-11-01', '500000', NA, AV, '')];
const SPR = [row(2027, 'K6', 'Robin Spares', B.sp, 'Kit', '2027-04-01', '700000', NA, PP, 'Yes')];
// THE UFR TRACKER, FY2027, $K: O&M 1 Depot tooling AV 900 Unfunded; O&M 2 Field kits PP 500 Pending; Spares 1 Spares kits PP 300 Unfunded
const K = k => k * 100000;
const tl = (ap, rank, title, pmo, ccar, k, status) => ({ ap, fy: 2027, sheet: ap === 'om' ? 'O&M' : 'Initial Spares', row: 9 + rank, rank: String(rank), title, pmo, ccar, cents: [K(k), 0, 0, 0, 0, 0, 0], total: K(k), status, exec: 'Yes', sfcb: '' });
const TRK = { ok: true, fy: 2027, name: 'UFR Tracker FY27.xlsx', unit: 1000, tabs: [], notes: [], ignored: [],
  lines: [tl('om', 1, 'Depot tooling', 'AV', 'TS9', 900, 'Unfunded'), tl('om', 2, 'Field kits', 'PP', 'TS8', 500, 'Pending'), tl('sp', 1, 'Spares kits', 'PP', 'TS7', 300, 'Unfunded')] };

let browser = null, scratch = null;
try {
  scratch = scratchDir('apex-clr-');
  const file = join(scratch.dir, 'apex.html');
  writeFileSync(file, pageHtml({}));
  browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const cx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await cx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  p.on('dialog', d => d.dismiss().catch(() => {}));
  await p.goto(pathToFileURL(file).href);
  await p.waitForSelector('#uiMain');
  await p.evaluate(async ([om, sp, trk]) => {
    SP.applyImport(await SP.parseFiles([{ name: 'om.csv', data: om }, { name: 'sp.csv', data: sp }], { now: '2026-11-09T12:00:00.000Z' }));
    SP.setSettings({ asOf: '2026-10' });
    SP.setUfr(trk, '2026-11-14T15:00:00.000Z');
    SP.setUfrMandatory(true);
  }, [csv(OM), csv(SPR), TRK]);
  // a whole draw of the view replaces what #uiMain holds; the bar put back at its top, and a list drawn again under its own
  // Find box, are not whole draws
  await p.evaluate(() => { window.__draws = 0; new MutationObserver(rs => { for (const r of rs) if ([...r.addedNodes].some(n => n.nodeType === 1 && n.id !== 'uiFilters')) window.__draws++; })
    .observe(document.getElementById('uiMain'), { childList: true }); });
  const go = async v => { await p.evaluate(v => document.querySelector('#uiNav button[data-v="' + v + '"]').click(), v); await p.waitForTimeout(150); };
  const look = () => p.evaluate(() => ({ chips: [...document.querySelectorAll('#uiChips:not([hidden]) .fchip')].map(c => c.firstChild.textContent),
    keys: [...document.querySelectorAll('#uiChips:not([hidden]) [data-act=fchip]')].map(b => b.getAttribute('data-k')),
    clear: !document.querySelector('#uiFilters .fclear').hidden, focus: document.activeElement ? (document.activeElement.getAttribute('data-fkey') || document.activeElement.id || document.activeElement.tagName) : null,
    msg: document.getElementById('uiMsg').textContent.trim(), draws: window.__draws, outlined: [...document.querySelectorAll('#uiMain .fon')].map(x => x.getAttribute('data-fkey')) }));
  const pickBy = async (sel, label) => { const v = await p.$eval(sel, (s, l) => ([...s.options].find(o => o.textContent.trim() === l) || {}).value, label); await p.selectOption(sel, v); await p.waitForTimeout(150); };
  const typeIn = async (sel, text) => { await p.click(sel); for (const ch of text) { await p.keyboard.type(ch); await p.waitForTimeout(40); } await p.waitForTimeout(120); };
  // a control pressed from the keyboard, the draws counted from there; one that is not on the page fails by name, and the run goes on
  const press = async (sel, key = 'Enter') => { if (!await p.$(sel)) { C.chk('a control to press: ' + sel, false); return; }
    await p.focus(sel); await p.evaluate(() => { window.__draws = 0; }); await p.keyboard.press(key); await p.waitForTimeout(250); };
  const chipX = k => '#uiChips [data-act=fchip][data-k="' + k + '"]';

  // ============================================================================ Requirements
  await go('find');
  const nAll = await p.$eval('#uiFindCount', e => e.textContent);
  await p.click('[data-fkey="fdd:lane"]'); await p.click('#uiFdd-lane input[data-l=mand]'); await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  await pickBy('#uiPicks select[data-fkey="findf:pmo"]', AV);
  await pickBy('select[data-fkey="findf:st"]', 'Past its projected date');
  await typeIn('#uiFindQ', 'Lark');
  let L = await look();
  C.eq('Requirements: a chip for the lane off, the PMO, the words in the Find box and Projected award, in the order the page shows them',
    L.chips, ['Mandatory not counted', 'PMO: ' + AV, 'Find: “Lark”', 'Projected award: Past its projected date']);
  C.chk('… the Find box keeps the keyboard and its words while its chip comes, and the Find box and Projected award are outlined',
    L.focus === 'findq' && await p.$eval('#uiFindQ', e => e.value) === 'Lark' && J(L.outlined) === J(['findq', 'findf:st']), J(L));
  C.chk('… one requirement listed', /^1 requirement\b/.test(await p.$eval('#uiFindCount', e => e.textContent)), await p.$eval('#uiFindCount', e => e.textContent));
  await press('#uiFilters .fclear');
  L = await look();
  C.chk('Clear all from the keyboard: no chip, Clear all gone, every requirement listed again', !L.chips.length && !L.clear && await p.$eval('#uiFindCount', e => e.textContent) === nAll, J(L));
  C.eq('… every control back: the lane counted, the PMO and Projected award at All, the Find box empty',
    await p.evaluate(() => [SP.getView().lane.mand, document.querySelector('#uiPicks select[data-fkey="findf:pmo"]').selectedIndex, document.querySelector('select[data-fkey="findf:st"]').selectedIndex,
      document.getElementById('uiFindQ').value, ui.find.pmo, ui.find.st, ui.find.q]), [true, 0, 0, '', null, null, '']);
  C.eq('… the message says exactly what it put back', L.msg, 'Clear all: Mandatory is counted again; PMO and Projected award are back at All; the Find box is emptied.');
  C.chk('… the page is drawn once, and the keyboard is on Services ▾ (review A5: a switch and a PMO left it on the page)', L.draws === 1 && L.focus === 'fdd:svc', J([L.draws, L.focus]));
  // a chip's ✕: that one alone, the keyboard to the chip that took its place, else the one before it, else Services ▾
  await pickBy('#uiPicks select[data-fkey="findf:pmo"]', AV);
  await pickBy('select[data-fkey="findf:st"]', 'Past its projected date');
  await typeIn('#uiFindQ', 'Lark');
  await press(chipX('findq'));
  L = await look();
  C.chk('the ✕ of the Find box’s chip: the Find box emptied, the PMO and Projected award kept, drawn once',
    J(L.chips) === J(['PMO: ' + AV, 'Projected award: Past its projected date']) && await p.$eval('#uiFindQ', e => e.value) === '' && await p.$eval('select[data-fkey="findf:st"]', s => s.selectedIndex) === 1 && L.draws === 1, J(L));
  C.eq('… the keyboard on the chip that took its place', L.focus, 'fchip:findf:st');
  await p.keyboard.press('Enter'); await p.waitForTimeout(250);
  L = await look();
  C.chk('the ✕ of the last chip: Projected award back at All, the keyboard on the chip before it', J(L.chips) === J(['PMO: ' + AV]) && await p.$eval('select[data-fkey="findf:st"]', s => s.selectedIndex) === 0 && L.focus === 'fchip:findf:pmo', J(L));
  await p.keyboard.press('Enter'); await p.waitForTimeout(250);
  L = await look();
  C.chk('the ✕ of the only chip: the PMO at All, no chip, the keyboard on Services ▾', !L.chips.length && L.focus === 'fdd:svc', J(L));

  // ============================================================================ Unfunded
  await go('ufr');
  const lines = () => p.$eval('#uiUfrN', e => e.textContent);
  const nUfr = await lines();
  await pickBy('#uiPicks select[data-fkey="ufrf:fy"]', 'FY27');
  await p.click('[data-act=ufrap][data-v=om]'); await p.waitForTimeout(150);
  await p.click('[data-act=ufrkind][data-v=trk]'); await p.waitForTimeout(150);
  await pickBy('select[data-fkey="ufrf:status"]', 'Unfunded');
  await typeIn('#uiUfrQ', 'Depot');
  L = await look();
  C.eq('Unfunded: a chip for the FY, the appropriation pressed, Show, Funding status and the Find box',
    L.chips, ['FY: FY27', 'Appropriation: O&M', 'Show: UFR tracker', 'Funding status: Unfunded', 'Find: “Depot”']);
  C.chk('… one line of ' + nUfr, /^1 of \d+ lines$/.test(await lines()), await lines());
  await press('#uiFilters .fclear');
  L = await look();
  C.eq('Clear all: every one of them back, and the lines all listed', [L.chips, await lines(), await p.evaluate(() => [ui.ufr.pmo, ui.ufr.ap, ui.ufr.fy, ui.ufr.status, ui.ufr.kind, ui.ufr.q])], [[], nUfr, [null, null, null, null, null, '']]);
  C.eq('… its own message', L.msg, 'Clear all: FY and Funding status are back at All; Appropriation is back at All appropriations; Show is back at All lines; the Find box is emptied.');
  C.chk('… drawn once, the keyboard on Services ▾, and the page’s own Clear filters has nothing left to clear', L.draws === 1 && L.focus === 'fdd:svc' && await p.$eval('[data-act=ufrclear]', b => b.disabled), J(L));

  // ============================================================================ SRRB
  await go('srrb');
  await p.click('[data-act=srrbob][data-v=unob]'); await p.waitForTimeout(150);
  await typeIn('#uiSrrbQ', 'Lot');
  L = await look();
  C.eq('SRRB: a chip for Show and for the Find box', L.chips, ['Show: Unobligated only', 'Find: “Lot”']);
  await press(chipX('srrbob:*'));
  L = await look();
  C.chk('the ✕ of Show’s chip: every line shown again, the words kept, drawn once, the keyboard on the Find box’s chip',
    J(L.chips) === J(['Find: “Lot”']) && await p.evaluate(() => ui.srrb.ob === null && ui.srrb.q === 'Lot') && L.draws === 1 && L.focus === 'fchip:srrbq', J(L));
  await p.keyboard.press('Enter'); await p.waitForTimeout(250);
  L = await look();
  C.chk('… then its ✕: the Find box emptied, no chip, the keyboard on Services ▾', !L.chips.length && await p.$eval('#uiSrrbQ', e => e.value) === '' && L.focus === 'fdd:svc', J(L));

  // ============================================================================ SFWG mode and Publish
  await go('sfwg');
  await p.selectOption('select[data-fkey=sfshow]', 'late'); await p.waitForTimeout(150);
  L = await look();
  C.chk('SFWG mode: Show set to Late only has its chip, and its box is outlined', J(L.chips) === J(['Show: Late only']) && J(L.outlined) === J(['sfshow']), J(L));
  await press('#uiFilters .fclear');
  L = await look();
  C.chk('… Clear all puts it back at All, says so, drawn once, the keyboard on Services ▾',
    !L.chips.length && await p.evaluate(() => ui.sfwg.show) === '' && L.msg === 'Clear all: Show is back at All.' && L.draws === 1 && L.focus === 'fdd:svc', J(L));
  await p.click('[data-act=sfwg][data-v=off]'); await p.waitForTimeout(150);
  await go('publish');
  await p.click('input[data-act=pubmiss]'); await p.waitForTimeout(150);
  L = await look();
  C.chk('Publish: showing only the records with no description typed has its chip', J(L.chips) === J(['Descriptions: none typed only']), J(L));
  await press(chipX('pubmiss'));
  L = await look();
  C.chk('… its ✕ unticks it, and the keyboard is on Services ▾', !L.chips.length && await p.evaluate(() => ui.pub.miss === false && !document.querySelector('input[data-act=pubmiss]').checked) && L.focus === 'fdd:svc', J(L));
  await p.click('input[data-act=pubmiss]'); await p.waitForTimeout(150);
  await press('#uiFilters .fclear');
  // nine records with no description typed: the pull's six CCaR records and the tracker's three
  C.eq('… and Clear all says so in the tick’s own words', (await look()).msg, 'Clear all: “Show only the 9 with none typed” is unticked.');

  // ============================================================================ the Monthly Outlook's PMO (§93)
  await go('outlook');
  await pickBy('select[data-fkey="olpmo"]', AV);
  L = await look();
  C.chk('Monthly Outlook: the PMO picked has its chip, and the header names it (§93)', J(L.chips) === J(['PMO: ' + AV])
    && /· AV · Monthly Outlook/.test(await p.$eval('#uiOlTitle', e => e.textContent)), J([L.chips, await p.$eval('#uiOlTitle', e => e.textContent)]));
  await press('#uiFilters .fclear');
  L = await look();
  C.chk('… Clear all puts it back at All PMOs, says so, draws the page once', !L.chips.length && await p.evaluate(() => ui.ol.pmo === null && document.querySelector('select[data-fkey="olpmo"]').selectedIndex === 0)
    && L.msg === 'Clear all: PMO is back at All PMOs.' && L.draws === 1 && !/· AV ·/.test(await p.$eval('#uiOlTitle', e => e.textContent)), J(L));

  // ============================================================================ nothing that narrows goes without a chip
  // Read off every screen: a box whose first choice is All, a Find box, a row of buttons whose first is All, a "show only"
  // tick. Each is in the bar or marked data-narrow, which is what gives it its chip, so a control added later without one
  // fails here by name.
  const unmarked = () => p.evaluate(() => [...document.querySelectorAll('#uiMain select, #uiMain input[type=search], #uiMain [role=group], #uiMain input[type=checkbox]')].filter(el => {
    if (el.closest('#uiFilters') || el.hasAttribute('data-narrow')) return false;
    if (el.tagName === 'SELECT') return !!el.options[0] && /^All\b/.test(el.options[0].textContent.trim());
    if (el.type === 'search') return true;
    if (el.type === 'checkbox') return /^Show only\b/.test((el.closest('label') || el).textContent.trim());
    const b = el.querySelector('button');
    return !!b && /^All\b/.test(b.textContent.trim());
  }).map(el => ui.view + ': ' + (el.getAttribute('data-fkey') || (el.querySelector('[data-fkey]') || el).getAttribute('data-fkey') || el.outerHTML.slice(0, 60))));
  const missed = [];
  for (const v of await p.evaluate(() => [...document.querySelectorAll('#uiNav button[data-v]')].map(b => b.getAttribute('data-v')))) {
    await go(v);
    missed.push(...await unmarked());
    if (v === 'sfwg') { await p.click('[data-act=sftab][data-v=ufr]'); await p.waitForTimeout(150); missed.push(...await unmarked()); await p.click('[data-act=sfwg][data-v=off]'); await p.waitForTimeout(150); }
    if (v === 'ufr') { await p.click('#uiRsBtn'); await p.waitForTimeout(150); missed.push(...await unmarked()); await p.click('[data-act=rs][data-v=off]'); await p.waitForTimeout(150); }
  }
  C.eq('every control that can narrow a screen is in the bar or carries its chip, on every view', missed, []);
  C.eq('no script error', errs, []);
} catch (e) {
  C.chk('the run stopped before the end: ' + String((e && e.stack) || e).split('\n').slice(0, 3).join(' | '), false);
} finally {
  if (browser) await browser.close();
  if (scratch) scratch.rm();
}
C.done();
