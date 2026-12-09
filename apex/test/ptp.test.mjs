// The start of the year, and Performance to Plan (CONTRACT §84). Brad, 9 Dec 2026: "I want to be able to pull the end of
// year review at any point. We already have a what's changed form one month another but this would allow us to see the
// changes from the start of the year to now." Invented data; every expectation is worked out by hand below.
//
//   node apex/test/ptp.test.mjs
process.env.TZ = 'America/New_York';
import { loadTool, pageHtml, checks } from './harness.mjs';

const C = checks('ptp');
const J = x => JSON.stringify(x);
const settle = (ms = 40) => new Promise(res => setTimeout(res, ms));
const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description', 'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC',
  'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code', 'IPT', 'Spares WBS', 'Quantity', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => q(o[h])).join(','))).join('\n');
const BUD = 'USAF O&M- Tessa Base Discretionary', AV = 'Air Vehicle (AV)';
const row = (pe, date, k, alloc, sub) => ({ FY: 2027, 'CCaR No': 'K1', Title: 'Lark Repair', Budget: BUD, 'Plan Event': pe, Date: date, Amount: String(k * 1000), Alloc: alloc || 'Forecast', PMO: AV, 'Sub-PMO': sub || '' });
const FFROW = { FY: 2027, 'CCaR No': 'K9', Title: 'Finch Kit', Budget: 'USAF Full Fund- Tessa Base Discretionary', 'Plan Event': 'Kit', Date: '2027-02-01', Amount: '40000', Alloc: 'Forecast', PMO: AV };
// The start of the year (1 Oct): four lots, $650K, all Forecast. Plan by month: Oct 100, Nov 200, Mar 300, May 50.
const START = [row('Lot 1', '2026-10-15', 100, '', 'Wren'), row('Lot 2', '2026-11-10', 200), row('Lot 3', '2027-03-01', 300), row('Lot 4', '2027-05-01', 50)];
// A pull between (held for a while): Lot 2 moved into December, nothing else
const MID = [row('Lot 1', '2026-10-15', 100, '', 'Wren'), row('Lot 2', '2026-12-10', 200), row('Lot 3', '2027-03-01', 300), row('Lot 4', '2027-05-01', 50)];
// Now (8 Dec): Lot 1 obligated as planned; Lot 2 obligated at $150K (changed in place -50); Lot 3 moved to June (later 300);
// Lot 4 dropped (-50); Lot 5 new (+80). Plan now 630 = 650 + 80 - 50 - 50.
const NOW = [row('Lot 1', '2026-10-15', 100, 'Actual Execution', 'Wren'), row('Lot 2', '2026-11-10', 150, 'Actual Execution'), row('Lot 3', '2027-06-01', 300), row('Lot 5', '2027-01-05', 80)];
const T = ['2026-10-01T13:00:00.000Z', '2026-11-03T14:00:00.000Z', '2026-12-08T15:00:00.000Z'];
const K = n => n * 1000 * 100;   // $K -> cents
const errs = t => t.errors.filter(e => !/^Not implemented: (Window's scrollTo\(\) method|HTMLInputElement\.prototype\.click|HTMLCanvasElement)/.test(String(e)));
const wait = async t => { for (let i = 0; i < 200 && !t.window.document.getElementById('uiMain'); i++) await settle(5); };

try {
  const A = loadTool({ html: pageHtml({}) }), W = A.window, doc = W.document, S = A.SP;
  await wait(A);
  const main = () => doc.getElementById('uiMain');
  const click = async el => { el.dispatchEvent(new W.MouseEvent('click', { bubbles: true })); await settle(); };
  const imp = async (files, at) => { const r = S.applyImport(await S.parseFiles(files, { now: at })); await settle(60); return r; };
  const om = rows => ({ name: 'om.csv', data: csv(rows) });
  const view = async v => { await click(doc.querySelector('#uiNav [data-v="' + v + '"]')); return main(); };
  const msg = () => doc.querySelector('.msg') ? doc.querySelector('.msg').textContent : '';

  await imp([om(START), { name: 'ff.csv', data: csv([FFROW]) }], T[0]); S.setSettings({ asOf: '2026-11' });
  await view('ptp');
  C.chk('no start of the year: Performance to Plan says so, and where to set one', !!main().querySelector('#uiPtpNone') && /What Changed/.test(main().querySelector('#uiPtpNone').textContent), main().textContent.slice(0, 300));
  await view('changes');
  const ysBtn = w => main().querySelector('#uiYearStart li[data-ys=om] button[data-act=ystart][data-w=' + w + ']');
  C.chk('What changed offers the pull loaded now as the start of the year', !!ysBtn('current'));
  await click(ysBtn('current'));
  C.chk('set: it is the start of the year, the page says so, and the file has a change to save', S.yearStartOf('om') && S.yearStartOf('om').importedAt === T[0] && /O&M: the pull of .* is the start of the year/.test(msg()) && S.isDirty(), msg());
  C.chk('… only for the appropriation chosen: APEX never picks one', S.yearStartOf('ff') === null);

  // a later import keeps the start of the year; a hold between leaves it alone, and it leaves the hold alone
  await imp([om(MID)], T[1]);
  C.eq('an import keeps the start of the year', S.yearStartOf('om').importedAt, T[0]);
  C.chk('… and holding the pull between does not touch it', S.holdPull('om', 'current').ok && S.yearStartOf('om').importedAt === T[0]);
  await imp([om(NOW)], T[2]);
  C.chk('the next import: the held pull is the earlier one, the start of the year is still the first', S.state.pulls.previous.om.importedAt === T[1] && S.yearStartOf('om').importedAt === T[0]);
  C.chk('released, the start of the year stays', S.releasePull('om').ok && S.yearStartOf('om').importedAt === T[0]);

  // the figures, against the hand-worked plan
  const X = S.ptpOf(S.yearStartPulls(), S.state.pulls.current, S.state.settings, S.getView(), 10);
  C.eq('only O&M is reviewed; Full Fund has no start of the year and is named', J([X.aps.map(a => a.ap), X.missing.map(a => a.ap)]), J([['om'], ['ff']]));
  const b = X.blocks.find(x => x.key === 'om|2027');
  C.chk('the O&M FY2027 block is there', !!b);
  C.eq('the year: plan 650, to date 300, actual to date 250, difference -50, obligated 250 ($K)',
    J([b.planYear, b.planToDate, b.actualToDate, b.diffToDate, b.obligated]), J([K(650), K(300), K(250), -K(50), K(250)]));
  C.eq('… % of plan to date 250/300 and of the year 250/650', J([b.pctToDate, b.pctOfPlan]), J([250 / 300, 250 / 650]));
  const mo = id => b.months.find(m => m.id === id);
  const ids = b.months.map(m => m.id);
  C.chk('the months run Prior Yr, Oct … Sep, the year after, No date', ids.length === 15 && ids[ids.length - 1] === 'nodate', J(ids));
  const oct = b.months[1], nov = b.months[2], dec = b.months[3], mar = b.months[6], may = b.months[8];
  C.eq('Oct: plan 100, actual 100, nothing short; cumulative 100 and 100', J([oct.plan, oct.actual, oct.diff, oct.cumPlan, oct.cumActual]), J([K(100), K(100), 0, K(100), K(100)]));
  C.eq('Nov: plan 200, actual 150, 50 short; cumulative 300 and 250', J([nov.plan, nov.actual, nov.diff, nov.cumPlan, nov.cumActual]), J([K(200), K(150), -K(50), K(300), K(250)]));
  C.eq('Dec, after Data through: plan only, no actual', J([dec.plan, dec.actual, dec.diff, dec.cumActual]), J([0, null, null, null]));
  C.eq('Mar and May keep the start of the year’s plan (Lot 3 and Lot 4), whatever moved since', J([mar.plan, mar.cumPlan, may.plan, may.cumPlan, may.cumPlanPct]), J([K(300), K(600), K(50), K(650), 1]));
  C.chk('every month’s plan adds to the year’s plan', b.months.reduce((a, m) => a + m.plan, 0) === b.planYear);
  const ipt = b.pmos[0] && b.pmos[0].ipts.find(i => i.label === 'Wren');
  C.eq('by PMO: Air Vehicle, 650 to 250; its IPT Wren 100, all obligated', J([b.pmos.length, b.pmos[0].planYear, b.pmos[0].obligated, ipt && ipt.planYear, ipt && ipt.actualToDate]), J([1, K(650), K(250), K(100), K(100)]));
  const w = b.why;
  C.eq('why it differs: start 650, new 80, dropped 50, changed in place -50, now 630', J([w.start, w.added, w.dropped, w.inPlace, w.unread, w.now]), J([K(650), K(80), K(50), -K(50), 0, K(630)]));
  C.eq('… moved later 300 (Lot 3, March to June), earlier 0', J([w.later, w.earlier]), J([K(300), 0]));
  C.chk('… and every dollar is accounted for, for the block and for its PMO', w.check.want === w.check.got && w.check.want === K(630) && w.byPmo.length === 1 && w.byPmo[0].check.want === w.byPmo[0].check.got);
  C.eq('the largest lines, biggest first, as What changed sizes them (Lot 1 obligated its $100K): Lot 3, Lot 2, Lot 1, Lot 5, Lot 4', J(w.top.map(l => [l.pe, S.ptpKind(l)])), J([['Lot 3', 'dates moved'], ['Lot 2', 'amount, obligated'], ['Lot 1', 'obligated'], ['Lot 5', 'new'], ['Lot 4', 'dropped']]));

  // the view prints those figures
  await view('ptp');
  const top = main().querySelector('#uiPtpTop tr[data-bk="om|2027"]');
  C.chk('the view: O&M FY2027 in the first table, 650.00 and 0.25 obligated', !!top && /650/.test(top.textContent) && /0\.25/.test(top.textContent), top && top.textContent);
  const chk = main().querySelector('section.ptpblk[data-bk="om|2027"] .ptpchk');
  C.chk('… its check printed, and holding', !!chk && chk.getAttribute('data-want') === chk.getAttribute('data-got') && /✓/.test(chk.textContent));
  C.chk('… Full Fund named as having no start of the year', /Full Fund/.test((main().querySelector('#uiPtpMissing') || {}).textContent || ''));
  C.chk('… and each block offers its picture', !!main().querySelector('section.ptpblk[data-bk="om|2027"] [data-act=ptppic][data-w=copy]') && !!main().querySelector('section.ptpblk[data-bk="om|2027"] [data-act=ptppic][data-w=save]'));

  // What changed, since the last pull or since the start of the year
  await view('changes');
  C.chk('What changed compares with the last pull by default', !/since the start of the year/.test(main().querySelector('h2').textContent));
  await click(main().querySelector('[data-act=since][data-w=start]'));
  C.chk('set to Since the start of the year, it says so', /since the start of the year/.test(main().querySelector('h2').textContent) && /start of the year/.test(main().querySelector('section.chg[data-ap=om] h3').textContent), main().querySelector('h2').textContent);
  await click(main().querySelector('[data-act=since][data-w=last]'));

  // the workbook carries the review after the Summary, only with a start of the year
  const M = S.buildModel(S.state.pulls.current, S.state.settings, S.getView(), null);
  const names = S.excelSpec(M, S.state.pulls.current, S.state.settings, { ptp: X }).sheets.map(s => s.name);
  C.eq('Export Excel: Performance to Plan after the Summary', J(names.slice(0, 3)), J(['Summary', 'Performance to Plan', 'Slide Snapshots']));
  C.chk('… and none without a start of the year', !S.excelSpec(M, S.state.pulls.current, S.state.settings, {}).sheets.some(s => s.name === 'Performance to Plan'));
  C.eq('the picture is named for the block', S.pictureName(b, { ptp: true }), 'O&M FY2027 Performance to Plan');

  // setting again replaces, and says which it replaced
  const r2 = S.setYearStart('om', 'previous', '2026-12-08T16:00:00.000Z');
  C.chk('set again (the earlier pull): it replaces the first, naming it', r2.ok && S.yearStartOf('om').importedAt === T[1] && /in place of the pull of/.test(r2.message), r2.message);
  S.setYearStart('om', 'current', '2026-12-08T16:01:00.000Z'); S.setYearStart('om', 'previous', '2026-12-08T16:02:00.000Z');
  C.chk('nothing to set for an appropriation with no pull', !S.setYearStart('init', 'current').ok);

  // saved and opened again
  const html = S.savedHtml(), re = loadTool({ html }); await wait(re);
  C.chk('saved and opened again, the start of the year is kept', re.SP.yearStartOf('om') && re.SP.yearStartOf('om').importedAt === T[1]);
  re.close();
  // a view-only copy: the review is there; the start of the year cannot be set or cleared
  const vo = loadTool({ html: S.viewOnlyHtml('2026-12-08T20:00:00.000Z') }); await wait(vo);
  const vd = vo.window.document;
  vd.querySelector('#uiNav [data-v="ptp"]').dispatchEvent(new vo.window.MouseEvent('click', { bubbles: true })); await settle(60);
  C.chk('a view-only copy: Performance to Plan draws, O&M in it', !!vd.querySelector('#uiPtpTop tr[data-bk="om|2027"]') && !vd.querySelector('#uiMain p.err'));
  vd.querySelector('#uiNav [data-v="charts"]').dispatchEvent(new vo.window.MouseEvent('click', { bubbles: true })); await settle(60);
  C.chk('… What moved (Charts; the copy has no What changed) has the choice but no set or clear button, and both are refused', !!vd.querySelector('[data-act=since]') && !vd.querySelector('[data-act=ystart], [data-act=yclear]')
    && !vo.SP.setYearStart('om', 'current').ok && !vo.SP.clearYearStart('om').ok && !!vo.SP.yearStartOf('om'));
  C.eq('no script error in the view-only copy', J(errs(vo)), '[]');
  vo.close();
  // a start of the year not in its shape is refused; a file from before it opens as it did
  const keep = S.state.yearStart; S.state.yearStart = { om: { setAt: 5 } };
  const bad = S.savedHtml(); S.state.yearStart = keep;
  const bp = loadTool({ html: pageHtml({}) }); await wait(bp);
  const br = bp.SP.takePlan(bad, 'bad.html');
  C.chk('a start of the year not in its shape is refused, saying why', !br.ok && /start of the year is not in the shape/.test(br.message), br.message);
  const old = JSON.parse(JSON.stringify(S.state)); delete old.yearStart; delete old.pulls.yearStart;
  old.v = 1;   // §85 a plan saved before §84 is format 1 (this page holds a start of the year, so its own number is 2)
  const ok = bp.SP.takePlan(pageHtml({ state: old }), 'old.html');
  C.chk('a plan saved before §84 opens, with no start of the year', ok.ok && bp.SP.yearStartOf('om') === null, ok.message);
  bp.close();

  // Clear asks first, naming the pull; No keeps it
  await view('changes');
  let asked = '';
  W.confirm = m => { asked = m; return false; };
  await click(main().querySelector('#uiYearStart li[data-ys=om] button[data-act=yclear]'));
  C.chk('Clear asks, naming the pull; No keeps it', /Clear the start of the year for O&M \(the pull of 2026-11-03/.test(asked) && !!S.yearStartOf('om') && /is kept/.test(msg()), asked);
  W.confirm = () => true;
  await click(main().querySelector('#uiYearStart li[data-ys=om] button[data-act=yclear]'));
  C.chk('Yes clears it, and What changed is back to the last pull', S.yearStartOf('om') === null && S.state.yearStart === undefined && S.state.pulls.yearStart === undefined && /is cleared/.test(msg()), msg());
  C.chk('clearing what is not set is refused', !S.clearYearStart('om').ok);
  C.eq('no script error on the page', J(errs(A)), '[]');
  A.close();
} catch (e) { C.chk('the test ran to its end', false, e && e.stack); }
C.done();
