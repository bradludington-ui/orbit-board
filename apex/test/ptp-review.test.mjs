// The review of the start of the year and Performance to Plan (CONTRACT §84, its review of 9 Dec 2026). Brad, 9 Dec 2026:
// "Complete a thorough review to ensure data loss is mitigated, that the buttons and holds for these new functions work, etc."
// Each block below holds one thing the review found, and fails on the code as it was before it:
//   - an import of the same month left the What moved card and Plan vs Actual showing the pull it had replaced (an import
//     writes the pulls on screen in place, and both kept their comparison while the tables were the same);
//   - the months' one Total column added three different spans (the year's plan, the actual of closed months and No date,
//     the difference to date): To date and Year now, each adding up, and an obligation dated in a month not yet closed is shown;
//   - once a start of the year was set, nothing on screen could set another: it is offered, and asks first, naming both pulls;
//     the very pull already set changes nothing and leaves nothing to save;
//   - Import from last version left the start of the year behind (the year's baseline, which no later import brings back);
//     taking a whole plan did not say that this page's start of the year goes with it;
//   - a file whose start of the year and start-of-year pulls were not for the same appropriations opened, the half kept unseen;
//   - the picture printed the switches' line §42 took off every picture; start mode's notes said "comparing with" the last
//     pull and "against the one before it"; Help named neither; the messages named a place the menu calls Plan vs Actual;
//   - the keyboard fell to the view after Clear, Hold and Release.
// And §86 (Brad, 9 Dec 2026: "Move Plan vs Actual to the bottom of the Spend Plans section under OPN"): where the view is in
// the menu, read off the menu as drawn, in the keeper's page and in a view-only copy; and the three sentences that tell a
// reader where it is (the message when a start of the year is set, the note above the start-of-year rows, Help) each name
// the group the menu draws it under, so a move of the item that leaves a sentence behind turns a check red.
// Invented data; every expectation is worked out by hand below.
//
//   node apex/test/ptp-review.test.mjs
process.env.TZ = 'America/New_York';
import { readFileSync } from 'node:fs';
import { loadTool, pageHtml, checks } from './harness.mjs';

const C = checks('ptp-review');
const J = x => JSON.stringify(x);
const settle = (ms = 40) => new Promise(res => setTimeout(res, ms));
const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description', 'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC',
  'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code', 'IPT', 'Spares WBS', 'Quantity', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => q(o[h])).join(','))).join('\n');
const BUD = 'USAF O&M- Tessa Base Discretionary', AV = 'Air Vehicle (AV)', AE = 'Actual Execution';
// a column a view-only copy does not keep (Event Description is kept; OPR is not): the copy's start-of-year pull loses it
const row = (pe, date, k, alloc, sub) => ({ FY: 2027, 'CCaR No': 'K1', Title: 'Lark Repair', Budget: BUD, 'Plan Event': pe, Date: date, Amount: String(k * 1000), Alloc: alloc || 'Forecast', PMO: AV, 'Sub-PMO': sub || '', OPR: 'Desk ' + pe });
const FFROW = { FY: 2027, 'CCaR No': 'K9', Title: 'Finch Kit', Budget: 'USAF Full Fund- Tessa Base Discretionary', 'Plan Event': 'Kit', Date: '2027-02-01', Amount: '40000', Alloc: 'Forecast', PMO: AV };
// THE PULLS ($K; Data through Nov 2026 throughout):
//   START (1 Oct)  Lot 1 Oct 100 · Lot 2 Nov 200 · Lot 3 Mar 300 · Lot 4 May 50          plan 650, all Forecast
//   NOW   (8 Dec)  Lot 1 Oct 100 obligated · Lot 2 Nov 150 obligated · Lot 3 Jun 300 · Lot 5 Jan 80
//   NOW2  (8 Dec, later the same day)  as NOW, but Lot 5 obligated and dated Feb 2027, a month not yet closed
// Against the start of the year, NOW2: plan for the year 650, to date (Prior Yr to Nov) 300; actual to date 250 (Oct 100,
// Nov 150); obligated now 330 (Lot 5's 80 is dated Feb, after Data through). By month the actual is Oct 100, Nov 150, Feb 80:
// 330, the Year; the difference to date -50, for the year 330 - 650 = -320.
// What moved, NOW against START: Lot 3 March to June, later 300. NOW2 against NOW: Lot 5 January to February, later 80.
const START = [row('Lot 1', '2026-10-15', 100, '', 'Wren'), row('Lot 2', '2026-11-10', 200), row('Lot 3', '2027-03-01', 300), row('Lot 4', '2027-05-01', 50)];
const NOW = [row('Lot 1', '2026-10-15', 100, AE, 'Wren'), row('Lot 2', '2026-11-10', 150, AE), row('Lot 3', '2027-06-01', 300), row('Lot 5', '2027-01-05', 80)];
const NOW2 = [row('Lot 1', '2026-10-15', 100, AE, 'Wren'), row('Lot 2', '2026-11-10', 150, AE), row('Lot 3', '2027-06-01', 300), row('Lot 5', '2027-02-05', 80, AE)];
const T = ['2026-10-01T13:00:00.000Z', '2026-12-08T15:00:00.000Z', '2026-12-08T18:00:00.000Z', '2026-12-08T19:00:00.000Z'];
const K = n => n * 1000 * 100;   // $K -> cents
const errs = t => t.errors.filter(e => !/^Not implemented: (Window's scrollTo\(\) method|HTMLInputElement\.prototype\.click|HTMLCanvasElement)/.test(String(e)));
const om = rows => ({ name: 'om.csv', data: csv(rows) });

// a page, and its handles
async function page(html) {
  const t = loadTool({ html: html || pageHtml({}) }), W = t.window, doc = W.document, S = t.SP;
  for (let i = 0; i < 200 && !doc.getElementById('uiMain'); i++) await settle(5);
  const main = () => doc.getElementById('uiMain');
  // a control that is not there is pressed by no one: the check after it fails by what it reads, never by a throw that would
  // stop every block after it from being judged
  const click = async el => { if (!el) return false; el.dispatchEvent(new W.MouseEvent('click', { bubbles: true })); await settle(); return true; };
  // pressed from the keyboard: the control has it first, as Enter or Space finds it
  const press = async el => { if (!el) return false; el.focus(); el.dispatchEvent(new W.MouseEvent('click', { bubbles: true })); await settle(60); return true; };
  const imp = async (files, at) => { const r = S.applyImport(await S.parseFiles(files, { now: at })); await settle(60); return r; };
  const view = async v => { await click(doc.querySelector('#uiNav [data-v="' + v + '"]')); return main(); };
  const msg = () => (doc.querySelector('.msg') || {}).textContent || '';
  const fkey = () => doc.activeElement && doc.activeElement.getAttribute && doc.activeElement.getAttribute('data-fkey');
  return { t, W, doc, S, main, click, press, imp, view, msg, fkey };
}
const ptpOf = S => S.ptpOf(S.yearStartPulls(), S.state.pulls.current, S.state.settings, S.getView(), 10);
const blockOf = (X, key) => X.blocks.find(b => b.key === key) || null;
const cellC = td => (td && td.hasAttribute('data-c') ? Number(td.getAttribute('data-c')) : null);

try {
  // ======== A PAGE THROUGH THE YEAR: the start of the year is START; NOW comes in; Plan vs Actual and Charts are drawn
  const A = await page();
  const S = A.S;
  await A.imp([om(START), { name: 'ff.csv', data: csv([FFROW]) }], T[0]);
  const r0 = S.setYearStart('om', 'current', '2026-10-01T14:00:00.000Z');
  C.chk('set: START is the start of the year for O&M', r0.ok && S.yearStartOf('om').importedAt === T[0]);
  // ---- §86 WHERE THE VIEW IS, and §114 (Brad, 21 Dec 2026: "Let's move Plan vs Actual to tools"): last under Tools, after
  // SRRB, and out of Briefing and Spend Plans. Read off the menu as it is drawn.
  const navOf = doc => [...doc.querySelectorAll('#uiNav .navg')].map(g => [g.getAttribute('aria-label') || '', [...g.querySelectorAll('button')].map(b => b.textContent)]);
  const itemOf = doc => doc.querySelector('#uiNav [data-v="ptp"]');
  const placeOf = doc => { const g = itemOf(doc) && itemOf(doc).closest('.navg'); return g ? g.getAttribute('aria-label') : null; };
  C.eq('§114 the menu: Briefing is Pulse (Sustainment Pulse, §110), Overview (the Summary its top since §99), Monthly Outlook (§90), Slide Blocks and Spend Plan PDFs; Spend Plans ends at OPN; Tools ends SRRB, Plan vs Actual',
    J(navOf(A.doc).filter(g => g[0] === 'Briefing' || g[0] === 'Spend Plans' || g[0] === 'Tools')),
    J([['Briefing', ['Pulse', 'Overview', 'Outlook', 'Slide Blocks', 'Spend Plan PDFs']], ['Spend Plans', ['PMO Spend Plan', 'O&M', 'Full Fund', 'Initial Spares', 'OPN']], ['Tools', ['Unfunded', 'CR Cash Needs', 'SRRB', 'Plan vs Actual']]]));
  C.eq('… it is in the menu once, the item above it is SRRB, and nothing in its group is below it',
    J([A.doc.querySelectorAll('#uiNav [data-v="ptp"]').length, ((itemOf(A.doc) || {}).previousElementSibling || {}).textContent, !!(itemOf(A.doc) || {}).nextElementSibling]), J([1, 'SRRB', false]));
  // the place a sentence must name is the menu's own heading over the item, never a word kept here
  const PLACE = placeOf(A.doc);
  C.eq('… so the group a sentence names is Tools', PLACE, 'Tools');
  C.chk('the message when a start of the year is set names the view as the menu does, and the group it is under: Plan vs Actual (Tools)',
    r0.message.includes('. Plan vs Actual (' + PLACE + '), and What changed') && !/Briefing/.test(r0.message) && !/Performance to Plan/.test(r0.message), r0.message);
  await A.imp([om(NOW)], T[1]);
  C.eq('Data through is Nov 2026, as the fixture needs', S.state.settings.asOf, '2026-11');
  let pv = await A.view('ptp');
  // the first table's cells after the FY: plan for the year, plan to date, actual to date, difference, % to date, obligated now
  const ob0 = cellC(pv.querySelectorAll('#uiPtpTop tr[data-bk="om|2027"] td')[6]);
  C.eq('Plan vs Actual drawn with NOW: obligated now 250', ob0, K(250));
  let ch = await A.view('charts');
  C.eq('the What moved card drawn with NOW against START: moved later 300 (Lot 3)', Number((ch.querySelector('#uiMvLater') || { getAttribute: () => NaN }).getAttribute('data-c')), K(300));
  const noteC = (ch.querySelector('#uiYsBarC p.cardnote') || {}).textContent || '';
  C.chk('§86 the note above the start-of-year rows on the What moved card names the group too', noteC.includes('the pull Plan vs Actual (' + PLACE + ') measures against') && !/Briefing/.test(noteC), noteC);

  // ---- STALE COMPARISONS: NOW2 imported the same day, with Charts on screen
  const curRef = S.state.pulls.current, prevRef = S.state.pulls.previous, setJ = J(S.state.settings);
  await A.imp([om(NOW2)], T[2]);
  C.chk('the fixture reaches the fault: the import wrote the pulls on screen in place, and Data through did not move',
    S.state.pulls.current === curRef && S.state.pulls.previous === prevRef && J(S.state.settings) === setJ);
  C.eq('the What moved card, redrawn by the import, compares NOW2 with NOW: moved later 80 (Lot 5), not the 300 it showed before',
    Number((A.main().querySelector('#uiMvLater') || { getAttribute: () => NaN }).getAttribute('data-c')), K(80));
  pv = await A.view('ptp');
  const topTds = pv.querySelectorAll('#uiPtpTop tr[data-bk="om|2027"] td');
  C.eq('Plan vs Actual measures NOW2: obligated now 330, not the 250 it showed before', cellC(topTds[6]), K(330));

  // ---- THE MONTHS ADD UP: To date and Year
  const X = ptpOf(S), b = blockOf(X, 'om|2027');
  C.eq('the model: the year 650, to date 300, actual to date 250, obligated now 330', J([b.planYear, b.planToDate, b.actualToDate, b.obligated]), J([K(650), K(300), K(250), K(330)]));
  const feb = b.months.find(m => m.id === 'm5');
  C.eq('February, not yet closed, shows the 80 obligated in it; it has no difference and no cumulative actual', J([feb.label, feb.actual, feb.diff, feb.cumActual]), J(['Feb', K(80), null, null]));
  C.eq('the actual of every month adds up to obligated now', b.months.reduce((a, m) => a + (m.actual || 0), 0), b.obligated);
  const mt = pv.querySelector('section.ptpblk[data-bk="om|2027"] table.ptpm');
  const heads = mt ? [...mt.querySelectorAll('tr.hd th')].map(th => th.textContent) : [];
  C.eq('the months table ends To date, Year (it had one Total)', heads.slice(-2), ['To date', 'Year']);
  const rowTds = r => (mt ? [...mt.querySelectorAll('tr[data-r="' + r + '"] td')] : []);
  const ends = r => rowTds(r).slice(-2).map(cellC);
  C.eq('Plan: to date 300, the year 650', ends('plan'), [K(300), K(650)]);
  C.eq('Actual: to date 250, the year 330 (obligated now)', ends('actual'), [K(250), K(330)]);
  C.eq('Difference: to date -50, the year -320', ends('diff'), [-K(50), -K(320)]);
  C.eq('… and the actual cells drawn add up to the Year drawn', rowTds('actual').slice(0, -2).reduce((a, td) => a + (cellC(td) || 0), 0), K(330));
  C.eq('… as the plan cells do', rowTds('plan').slice(0, -2).reduce((a, td) => a + (cellC(td) || 0), 0), K(650));
  C.chk('the view says what To date and Year are', /Year = every month, No date included/.test(pv.querySelector('.l2') ? pv.querySelector('.l2').textContent : ''));
  // the workbook's sheet, as the view
  const M = S.buildModel(S.state.pulls.current, S.state.settings, S.getView(), null);
  const sh = S.excelSpec(M, S.state.pulls.current, S.state.settings, { ptp: X }).sheets.find(s => s.name === 'Performance to Plan');
  const shRow = lab => (sh ? sh.rows.find(r => r.cells[0] && r.cells[0].v === lab) : null);
  const mh = shRow('By month ($M)');
  C.eq('the workbook: the months end To date, Year', mh ? mh.cells.slice(-2).map(c => c.v) : null, ['To date', 'Year']);
  C.eq('… Plan 0.30 and 0.65, Actual 0.25 and 0.33, Difference -0.05 and -0.32 ($M)', ['Plan (start of the year)', 'Actual (obligated)', 'Difference'].map(l => { const r = shRow(l); return r ? r.cells.slice(-2).map(c => c.v) : null; }),
    [[0.3, 0.65], [0.25, 0.33], [-0.05, -0.32]]);
  // No date holds nothing here, so it is not shown: 14 months, then To date and Year, within the sheet's 18 columns
  C.eq('… its header is the label, the months shown, To date and Year, within the sheet’s columns', [mh && mh.cells.length, sh && sh.cols.length], [1 + 14 + 2, 18]);

  // ---- THE PICTURE: no words above the table (§42), To date and Year. jsdom draws nothing: a canvas that records what is written
  const drawn = [];
  const ctx = new Proxy({ measureText: s => ({ width: String(s).length * 9, actualBoundingBoxAscent: 11, actualBoundingBoxDescent: 3 }), fillText: s => drawn.push(String(s)) },
    { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
  A.W.HTMLCanvasElement.prototype.getContext = () => ctx;
  const SHOWN = 'Services shown: USAF; lanes shown: Discretionary';
  const cvShown = S.blockCanvas(b, null, { ptp: true, shown: SHOWN });
  const said = drawn.slice();
  drawn.length = 0;
  const cvPlain = S.blockCanvas(b, null, { ptp: true, shown: '' });
  C.chk('the picture prints no switches’ line above its table (§42), and is no taller for it', !said.includes(SHOWN) && cvShown.height === cvPlain.height, J([said.includes(SHOWN), cvShown.height, cvPlain.height]));
  C.chk('… and its months end To date, Year', said.includes('To date') && said.includes('Year') && !said.includes('Total'), J(said.slice(0, 24)));
  C.chk('… with the year’s figures in them: 0.65, 0.33 and -0.32', ['0.65', '0.33'].every(x => said.includes(x)) && said.some(x => /0\.32/.test(x) && /-|\(/.test(x)), J(said));

  // ---- A SAVED COPY of this page while the start of the year is START (taken into newer pages below)
  const htmlA = S.savedHtml(), voA = S.viewOnlyHtml('2026-12-08T20:00:00.000Z'), XA = X;

  // ---- START MODE'S WORDS: the same pull again, a hold row
  await A.imp([om(NOW2)], T[3]);
  C.chk('NOW2 again: the page keeps the comparison and marks the same pull', S.state.pulls.current.om.sameSince === T[2], S.state.pulls.current.om.sameSince);
  let cv = await A.view('changes');
  const noteW = (cv.querySelector('#uiYsBar p.cardnote') || {}).textContent || '';
  C.chk('§86 … and on What changed', noteW.includes('the pull Plan vs Actual (' + PLACE + ') measures against') && !/Briefing/.test(noteW), noteW);
  C.chk('What changed since the last pull: the hold row says what it compares with', /^Comparing with the last pull, of /.test((cv.querySelector('#uiHold li[data-hold=om] .hwhat') || {}).textContent || ''));
  C.chk('… and the same pull is what changed against the one before it', /against the one before it\.$/.test((cv.querySelector('p.same[data-same=om]') || {}).textContent || ''));
  await A.click(cv.querySelector('[data-act=since][data-w=start]'));
  cv = A.main();
  C.chk('Since the start of the year: the same pull is what changed against the start of the year', /against the start of the year\.$/.test((cv.querySelector('p.same[data-same=om]') || {}).textContent || ''),
    (cv.querySelector('p.same[data-same=om]') || {}).textContent);
  C.chk('… and the hold row no longer says it compares with the last pull', /^The last pull, of /.test((cv.querySelector('#uiHold li[data-hold=om] .hwhat') || {}).textContent || ''),
    (cv.querySelector('#uiHold li[data-hold=om] .hwhat') || {}).textContent);
  C.chk('… Full Fund, with no start of the year, still says it compares with its last pull', /^(Comparing with|No earlier pull)/.test((cv.querySelector('#uiHold li[data-hold=ff] .hwhat') || {}).textContent || ''));
  await A.click(cv.querySelector('[data-act=since][data-w=last]'));

  // ---- SETTING ANOTHER: offered while one is set, asking first, naming both pulls
  cv = A.main();
  const ysb = w => A.main().querySelector('#uiYearStart li[data-ys=om] button[data-act=ystart][data-w=' + w + ']');
  C.chk('with a start of the year set, both pulls are still offered, and Clear', !!ysb('current') && !!ysb('previous') && !!cv.querySelector('#uiYearStart li[data-ys=om] button[data-act=yclear]'));
  let asked = '';
  A.W.confirm = m => { asked = m; return false; };
  await A.click(ysb('previous'));
  C.chk('Use the earlier pull asks, naming both pulls; No keeps the start of the year', /^Use the pull of 2026-12-08 .* as the start of the year for O&M, in place of the pull of 2026-10-01/.test(asked)
    && S.yearStartOf('om').importedAt === T[0] && /The start of the year for O&M is kept: the pull of 2026-10-01/.test(A.msg()), asked + ' | ' + A.msg());
  asked = '';
  A.W.confirm = m => { asked = m; return true; };
  await A.click(ysb('previous'));
  C.chk('… Yes sets the earlier pull (NOW), and the message names the one it replaced', !!asked && S.yearStartOf('om').importedAt === T[1] && /in place of the pull of/.test(A.msg()), A.msg());
  asked = '';
  await A.click(ysb('previous'));
  C.chk('the same pull again asks nothing and changes nothing', asked === '' && S.yearStartOf('om').importedAt === T[1] && /already the start of the year\. Nothing changed\./.test(A.msg()), asked + ' | ' + A.msg());
  const re = await page(S.savedHtml());
  const rs = re.S.setYearStart('om', 'previous');
  C.chk('… and, on a page with nothing to save, leaves nothing to save', rs.ok && rs.same === true && !re.S.isDirty(), J([rs, re.S.isDirty()]));
  re.t.close();

  // ---- THE KEYBOARD: Clear, Hold and Release hand it to the button that undoes them
  A.W.confirm = () => true;
  await A.press(A.main().querySelector('#uiYearStart li[data-ys=om] button[data-act=yclear]'));
  C.chk('Clear (Yes): the start of the year is gone, and the keyboard is on Use the pull loaded now', S.yearStartOf('om') === null && A.fkey() === 'ystart:om:current', A.fkey());
  await A.press(A.main().querySelector('#uiHold li[data-hold=om] button[data-act=hold][data-w=current]'));
  C.chk('Hold the pull loaded now: held, and the keyboard is on Release', !!S.holdOf('om') && A.fkey() === 'release:om', A.fkey());
  await A.press(A.main().querySelector('#uiHold li[data-hold=om] button[data-act=release]'));
  C.chk('Release: released, and the keyboard is on Hold the pull loaded now', !S.holdOf('om') && A.fkey() === 'hold:om:current', A.fkey());

  // ---- HELP names the start of the year and its view
  await A.click(A.doc.querySelector('[data-act=help]'));
  const hd = [...A.main().querySelectorAll('h3.sub')].map(h => h.textContent);
  C.chk('Help has a section on the start of the year and Plan vs Actual', hd.includes('The start of the year, and Plan vs Actual'), J(hd));
  const hs = [...A.main().querySelectorAll('h3.sub')].find(h => h.textContent === 'The start of the year, and Plan vs Actual');
  const hl = hs && hs.nextElementSibling ? [...hs.nextElementSibling.querySelectorAll('li')].map(li => li.textContent) : [];
  C.chk('§114 … and its first line says where the view is: Plan vs Actual, under Tools', hl.length >= 4 && hl[0].startsWith('Plan vs Actual, under ' + PLACE + ', is Performance to Plan') && !hl.some(t => /Briefing/.test(t)), J(hl.map(t => t.slice(0, 70))));
  C.eq('§114 … with Help open the menu is as it was: the item still last under Tools', J([placeOf(A.doc), ((itemOf(A.doc) || {}).previousElementSibling || {}).textContent]), J(['Tools', 'SRRB']));
  const mv = [...A.main().querySelectorAll('h3.sub')].find(h => h.textContent === 'Moving to a new version of APEX');
  C.chk('… and Moving to a new version says the start of the year comes too', !!mv && /start of the year/.test(mv.nextElementSibling ? mv.nextElementSibling.textContent : ''));
  C.eq('no script error on the page', J(errs(A.t)), '[]');
  A.t.close();

  // ======== IMPORT FROM LAST VERSION: a new page that already holds a pull takes the start of the year
  const B = await page();
  await B.imp([om(NOW2)], T[2]);
  C.chk('the new page holds a pull and no start of the year', !!B.S.state.pulls.current.om && B.S.yearStartOf('om') === null);
  const tb = B.S.takeSettings(htmlA, 'APEX last.html');
  C.chk('Import from last version takes the start of the year, naming it', tb.ok && /the start of the year for O&M \(the pull of 2026-10-01/.test(tb.message), tb.message);
  C.chk('… the record and its pull, as the last version held them', B.S.yearStartOf('om') && B.S.yearStartOf('om').importedAt === T[0]
    && J(B.S.state.pulls.yearStart.om.rows) === J(JSON.parse(/<script id="spState" type="application\/json">([\s\S]*?)<\/script>/.exec(htmlA)[1]).pulls.yearStart.om.rows) && B.S.isDirty());
  C.eq('… and Plan vs Actual on the new page is the last version’s, to the cent', J(ptpOf(B.S).blocks), J(XA.blocks));
  C.chk('… this page’s own pulls are as they were', B.S.state.pulls.current.om.importedAt === T[2] && B.S.yearStartOf('ff') === null);
  const again = B.S.takeSettings(htmlA, 'APEX last.html');
  C.chk('taken again: nothing new comes, and the start of the year is not said to be kept as another', again.ok && !/keeps its own start of the year/.test(again.message), again.message);
  B.t.close();
  // out of a view-only copy: its start-of-year pull holds only the copy's columns, and gives the same figures
  const Cp = await page();
  await Cp.imp([om(NOW2)], T[2]);
  const tc = Cp.S.takeSettings(voA, 'APEX copy.html');
  const cutOK = Cp.S.state.pulls.yearStart && Cp.S.state.pulls.yearStart.om && Cp.S.state.pulls.yearStart.om.rows.every(r => r.c[HEADERS.indexOf('OPR')] === '');
  C.chk('out of a view-only copy: taken, the copy named as one', tc.ok && /the start of the year for O&M/.test(tc.message) && /view-only copy/.test(tc.message) && cutOK, tc.message);
  C.eq('… and its start of the year, cut to the copy’s columns, gives Plan vs Actual to the cent', J(ptpOf(Cp.S).blocks), J(XA.blocks));
  Cp.t.close();
  // §86 the copy's own menu: a reader finds the view where the keeper does, and it draws there
  const Vo = await page(voA);
  C.eq('§114 a view-only copy: Briefing, Spend Plans and Tools as the keeper’s page draws them, the Monthly Outlook with them (§95), Plan vs Actual last under Tools after SRRB', J(navOf(Vo.doc).filter(g => g[0] === 'Briefing' || g[0] === 'Spend Plans' || g[0] === 'Tools')),
    J([['Briefing', ['Pulse', 'Overview', 'Outlook', 'Slide Blocks', 'Spend Plan PDFs']], ['Spend Plans', ['PMO Spend Plan', 'O&M', 'Full Fund', 'Initial Spares', 'OPN']], ['Tools', ['Unfunded', 'CR Cash Needs', 'SRRB', 'Plan vs Actual']]]));
  const vm = await Vo.view('ptp');
  C.chk('… pressed there, it is the item pressed, and the view draws O&M FY27',
    (Vo.doc.querySelector('#uiNav [aria-pressed=true]') || {}).textContent === 'Plan vs Actual' && vm.querySelectorAll('section.ptpblk[data-bk="om|2027"]').length === 1,
    J([(Vo.doc.querySelector('#uiNav [aria-pressed=true]') || {}).textContent, vm.querySelectorAll('section.ptpblk').length]));
  C.eq('… no script error in the copy', J(errs(Vo.t)), '[]');
  Vo.t.close();
  // a page with its own start of the year keeps it, and says so
  const D = await page();
  await D.imp([om(NOW)], T[1]);
  D.S.setYearStart('om', 'current');
  await D.imp([om(NOW2)], T[2]);
  const td = D.S.takeSettings(htmlA, 'APEX last.html');
  C.chk('a page with its own start of the year keeps it, and says how to take the file’s', td.ok && D.S.yearStartOf('om').importedAt === T[1] && /keeps its own start of the year for O&M .*clear it first/.test(td.message), td.message);
  D.t.close();

  // ======== TAKING A WHOLE PLAN says what becomes of this page's start of the year
  const st0 = JSON.parse(/<script id="spState" type="application\/json">([\s\S]*?)<\/script>/.exec(htmlA)[1]);
  const none = JSON.parse(J(st0)); delete none.yearStart; delete none.pulls.yearStart;
  const E = await page(htmlA);
  let q2 = '';
  E.W.confirm = m => { q2 = m; return true; };
  const te = E.S.takePlan(pageHtml({ state: none }), 'older.html');
  C.chk('taking a plan with none: the question says this page’s start of the year goes', /This page’s start of the year \(O&M\) goes with it: the plan has none/.test(q2), q2);
  C.chk('… taken, the message says so', te.ok && /It has no start of the year/.test(te.message) && E.S.yearStartOf('om') === null, te.message);
  E.t.close();
  const E2 = await page(htmlA);
  q2 = '';
  E2.W.confirm = m => { q2 = m; return true; };
  const te2 = E2.S.takePlan(htmlA, 'APEX last.html');
  C.chk('taking a plan with one, on a page with one: the question says the plan brings its own', /This page’s start of the year \(O&M\) goes with it: the plan brings its own \(O&M\)/.test(q2)
    && te2.ok && E2.S.yearStartOf('om').importedAt === T[0] && /start of the year/.test(te2.message), q2);
  E2.t.close();

  // ======== THE DOOR: the start of the year and its pulls come together
  const F = await page();
  const half1 = JSON.parse(J(st0)); delete half1.pulls.yearStart;
  const half2 = JSON.parse(J(st0)); delete half2.yearStart;
  const r1 = F.S.takePlan(pageHtml({ state: half1 }), 'half.html'), r2 = F.S.takePlan(pageHtml({ state: half2 }), 'half.html');
  C.chk('a start of the year with no pull is refused, saying why', !r1.ok && /start of the year and the start-of-year pulls it keeps are not for the same appropriations/.test(r1.message), r1.message);
  C.chk('… and a start-of-year pull with no start of the year', !r2.ok && /not for the same appropriations/.test(r2.message), r2.message);
  F.t.close();
  const G = await page(pageHtml({ state: half1 }));
  C.chk('… opened, the page opens empty and says why', !G.S.state.pulls.current.om && /not for the same appropriations/.test(G.msg()), G.msg());
  G.t.close();
  const H = await page(pageHtml({ state: st0 }));
  C.chk('a whole one opens', H.S.yearStartOf('om') && H.S.yearStartOf('om').importedAt === T[0]);
  H.t.close();

  // ======== THE SCREENS USE NO STORE HELPER (the review found one written again in the screens' file)
  const ui = readFileSync(new URL('../src/90-ui.js', import.meta.url), 'utf8');
  C.eq('the screens call and define no st_ helper', ui.match(/\bst_[A-Za-z]+\s*\(/g), null);
} catch (e) { C.chk('the test ran to its end', false, e && e.stack); }
C.done();
