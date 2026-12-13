// Plan vs Actual follows the Services and Lanes switches in every figure, Why it differs with the rest (CONTRACT §88). Brad,
// 9 Dec 2026: "For plan vs actuals, when I turn off mandatory, I need all the numbers throughout the page to reflect that
// change.  Under the Why It Differs section, the numbers reflect mandatory". Until this section Why it differs read every
// row of both pulls whatever the switches (§84): with Mandatory off the tables showed the discretionary plan, and Why it
// differs still explained the whole one.
//
// Invented data: one O&M plan, two services, two lanes, two pulls. Every row below carries its own service and lane, and
// each expectation is worked out from those tags: by hand in the notes, and by want(), which restates the rule from the
// rows. None is read back from the page. First in jsdom (the model, the page through its own switches, the workbook's
// sheet, a view-only copy), then in Chromium with the real mouse, the exported workbook read by openpyxl.
//
//   node apex/test/ptp-switches.test.mjs
process.env.TZ = 'America/New_York';
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { CHROME } from '../../tools/chrome.mjs';
import { loadTool, pageHtml, scratchDir, checks } from './harness.mjs';

const C = checks('ptp-switches');
const J = x => JSON.stringify(x);
const settle = (ms = 40) => new Promise(res => setTimeout(res, ms));
const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description', 'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC',
  'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code', 'IPT', 'Spares WBS', 'Quantity', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const AV = 'Air Vehicle (AV)', MX = 'Maintenance Systems (MxS)';
// The Budget a service and a lane are written as. APEX reads the service and the lane from this name; the test from the tags.
const BUD = { USAF: { disc: 'USAF O&M- Tessa Base Discretionary', mand: 'USAF O&M- Tessa Base Mandatory' }, USN: { disc: 'USN O&M- Tessa Base Discretionary', mand: 'USN O&M- Tessa Base Mandatory' } };
const OBB = 'USAF O&M- OBBBA Tessa Discretionary';      // FY2025 O&M OBBBA funding: left out of every figure (§15)
const SVC = { USAF: 'USAF', USN: 'USN (USN CV)' };      // the switch each tag is
// a row: fiscal year, CCaR, title, PMO, plan event, service, lane, date, $K (or a text that is no amount), and o.ex (obligated:
// Actual Execution), o.obbba (written on the OBBBA budget)
const R = (fy, ccar, title, pmo, pe, svc, lane, date, k, o) => Object.assign({ fy, ccar, title, pmo, pe, svc, lane, date, k }, o || {});
const EX = { ex: true };
const csv = rows => [HEADERS.join(',')].concat(rows.map(r => ({ FY: r.fy, 'CCaR No': r.ccar, Title: r.title, Budget: r.obbba ? OBB : BUD[r.svc][r.lane], 'Plan Event': r.pe, Date: r.date,
  Amount: typeof r.k === 'number' ? String(r.k * 1000) : r.k, Alloc: r.ex ? 'Actual Execution' : 'Forecast', PMO: r.pmo })).map(o => HEADERS.map(h => q(o[h])).join(','))).join('\n');

// THE START OF THE YEAR, FY2027 ($K): 820. Discretionary 420 (100 + 200 + 50 + 70), mandatory 400 (40 + 300 + 60).
// USAF 710 (100 + 40 + 200 + 300 + 70), USN 110 (50 + 60). Air Vehicle 710, Maintenance Systems 110.
const START = [
  R(2027, 'K1', 'Lark Repair', AV, 'Lot 1', 'USAF', 'disc', '2026-10-15', 100), R(2027, 'K1', 'Lark Repair', AV, 'Lot 1', 'USAF', 'mand', '2026-10-20', 40),   // one line, both lanes
  R(2027, 'K1', 'Lark Repair', AV, 'Lot 2', 'USAF', 'disc', '2026-11-10', 200),
  R(2027, 'K2', 'Heron Depot', AV, 'Lot 3', 'USAF', 'mand', '2027-03-01', 300),
  R(2027, 'K3', 'Swift Spares', MX, 'Lot 4', 'USN', 'disc', '2027-05-01', 50),
  R(2027, 'K3', 'Swift Spares', MX, 'Lot 5', 'USN', 'mand', '2027-02-01', 60),
  R(2027, 'K4', 'Crane Tooling', AV, 'Lot 6', 'USAF', 'disc', '2027-01-15', 70),
  // FY2025 (left out by default, §23; put back for the last part): 110 counts (90 + 20), 500 is OBBBA funding
  R(2025, 'K7', 'Egret Overhaul', AV, 'Lot 9', 'USAF', 'disc', '2025-03-01', 90), R(2025, 'K8', 'Egret Recon', AV, 'Lot 10', 'USAF', 'disc', '2025-04-01', 500, { obbba: true }),
  R(2025, 'K3', 'Swift Spares', MX, 'Lot 11', 'USN', 'mand', '2025-05-01', 20),
];
// NOW, FY2027 ($K): 840. Discretionary 330 (100 + 150 + 80), mandatory 510 (55 + 300 + 60 + 70 + 25).
// USAF 755 (100 + 55 + 150 + 300 + 70 + 80), USN 85 (60 + 25). Air Vehicle 755, Maintenance Systems 85.
const NOW = [
  R(2027, 'K1', 'Lark Repair', AV, 'Lot 1', 'USAF', 'disc', '2026-10-15', 100, EX), R(2027, 'K1', 'Lark Repair', AV, 'Lot 1', 'USAF', 'mand', '2026-10-20', 55, EX),   // mandatory 40 -> 55; both obligated
  R(2027, 'K1', 'Lark Repair', AV, 'Lot 2', 'USAF', 'disc', '2026-11-10', 150, EX),          // 200 -> 150, obligated
  R(2027, 'K2', 'Heron Depot', AV, 'Lot 3', 'USAF', 'mand', '2027-06-01', 300),              // March to June: moved later, 300
  // Lot 4 is gone
  R(2027, 'K3', 'Swift Spares', MX, 'Lot 5', 'USN', 'mand', '2026-12-01', 60),               // February to December: moved earlier, 60
  R(2027, 'K4', 'Crane Tooling', AV, 'Lot 6', 'USAF', 'mand', '2027-01-15', 70),             // the same money in the same month, now on the mandatory budget
  R(2027, 'K5', 'Robin Mods', AV, 'Lot 7', 'USAF', 'disc', '2027-01-05', 80),                // new
  R(2027, 'K6', 'Wren Kits', MX, 'Lot 8', 'USN', 'mand', '2027-04-01', 25),                  // new
  R(2025, 'K7', 'Egret Overhaul', AV, 'Lot 9', 'USAF', 'disc', '2025-03-01', 120), R(2025, 'K8', 'Egret Recon', AV, 'Lot 10', 'USAF', 'disc', '2025-04-01', 450, { obbba: true }),
  R(2025, 'K3', 'Swift Spares', MX, 'Lot 11', 'USN', 'mand', '2025-05-01', 20),              // as it was: a PMO none of whose lines changed
];
// NOW with one more row, which cannot be read: a mandatory row of Lot 2 whose Amount is not a number
const NOW_BAD = NOW.concat([R(2027, 'K1', 'Lark Repair', AV, 'Lot 2', 'USAF', 'mand', '2026-11-12', 'n/a')]);
// NOW with twelve more new lines (USN, discretionary, 1 to 12, 78 in all), so the list of the largest has more than it shows
const NOW_MANY = NOW.concat(Array.from({ length: 12 }, (_, i) => R(2027, 'K9', 'Plover Parts', MX, 'Batch ' + String(i + 1).padStart(2, '0'), 'USN', 'disc', '2027-02-' + String(i + 1).padStart(2, '0'), i + 1)));
const T = ['2026-10-01T13:00:00.000Z', '2026-12-08T15:00:00.000Z', '2026-12-08T17:00:00.000Z', '2026-12-08T19:00:00.000Z'];
const K = n => n * 1000 * 100;          // $K -> cents
const ALL = { USAF: true, USN: true, disc: true, mand: true };
const off = (...names) => { const o = Object.assign({}, ALL); for (const n of names) o[n] = false; return o; };
const COMBOS = []; for (let i = 0; i < 16; i++) COMBOS.push({ USAF: !(i & 1), USN: !(i & 2), disc: !(i & 4), mand: !(i & 8) });
const name = on => Object.keys(on).filter(k => !on[k]).join(' and ') + (Object.values(on).every(Boolean) ? 'every switch on' : ' off');

// WHAT THE RULE SAYS, restated from the rows' own tags (in $K). The rows shown are those whose service and lane are both on;
// FY2025 O&M OBBBA funding is never one. A line is a requirement's plan event. Among the rows shown it is new when it has
// none at the start, dropped when it has none now, and otherwise changed in place by the difference; a line with a shown row
// that cannot be read is counted apart. Two lines change month and nothing else: Lot 3 (USAF, mandatory), 300 from March to
// June, moved later; and Lot 5 (USN, mandatory), 60 from February to December, moved earlier.
function want(on, start, now, fy) {
  const shown = rows => rows.filter(r => r.fy === (fy || 2027) && on[r.svc] && on[r.lane] && !r.obbba);
  const amt = rows => rows.reduce((a, r) => a + (typeof r.k === 'number' ? r.k : 0), 0);
  const lk = r => r.title + '|' + r.pe;
  const s = shown(start), n = shown(now), out = { start: amt(s), added: 0, dropped: 0, inPlace: 0, unread: 0, now: amt(n), later: on.USAF && on.mand && (fy || 2027) === 2027 ? 300 : 0, earlier: on.USN && on.mand && (fy || 2027) === 2027 ? 60 : 0, pmo: {} };
  for (const key of new Set(s.concat(n).map(lk))) {
    const a = s.filter(r => lk(r) === key), b = n.filter(r => lk(r) === key), label = (a[0] || b[0]).pmo;
    const p = out.pmo[label] || (out.pmo[label] = { start: 0, added: 0, dropped: 0, inPlace: 0, unread: 0, now: 0, later: 0, earlier: 0 });
    const part = a.concat(b).some(r => typeof r.k !== 'number') ? 'unread' : !a.length ? 'added' : !b.length ? 'dropped' : 'inPlace';
    const v = part === 'added' ? amt(b) : part === 'dropped' ? amt(a) : amt(b) - amt(a);
    out[part] += v; p[part] += v; p.start += amt(a); p.now += amt(b);
  }
  if (out.later) out.pmo[AV].later = out.later;                                                               // Lot 3 is Air Vehicle's
  if (out.earlier) out.pmo[MX].earlier = out.earlier;                                                         // Lot 5 is Maintenance Systems'
  for (const k of Object.keys(out.pmo)) if (!Object.values(out.pmo[k]).some(Boolean)) delete out.pmo[k];     // a PMO with nothing shown has no row
  return out;
}
const flat = o => [o.start, o.added, o.dropped, o.inPlace, o.unread, o.now, o.later, o.earlier];
// what the model answers, in $K, in the same shape
const whyOf = b => b ? [b.why.start, b.why.added, b.why.dropped, b.why.inPlace, b.why.unread, b.why.now, b.why.later, b.why.earlier].map(c => c / K(1)) : null;
const pmoOf = b => b ? Object.fromEntries(b.why.byPmo.map(p => [p.label, { start: p.start / K(1), added: p.added / K(1), dropped: p.dropped / K(1), inPlace: p.inPlace / K(1), unread: p.unread / K(1), now: p.now / K(1), later: p.later / K(1), earlier: p.earlier / K(1) }])) : null;
const linesOf = (b, S) => b ? b.why.top.map(l => [l.pe, S.ptpKind(l), l.before / K(1), l.after / K(1)]) : null;

// THE WORDS (CONTRACT §88), written here and never read from the code
const NOTE = 'The plan at the start of the year becomes the plan now by new plan events, dropped ones and amounts changed in place, over the same rows as the tables above. Moved later and earlier are dollars whose month changed; they change no total.';
const NOTE_OFF = 'Only the services and lanes shown are counted, so money that moved to a budget not shown reads as dropped, and money that came from one reads as new.';
const MORE = ': What changed, set to Since the start of the year, lists every one', MORE_OFF = ': What changed, set to Since the start of the year, lists the lines that changed with every service and lane counted';
const OLD_WORDS = /reads every row|Every row of both pulls|whatever the switches/;

// What the page shows for O&M FY2027, read off its own elements (money as the cents each cell carries). Run in jsdom and in Chromium.
const READ = document => {
  const main = document.getElementById('uiMain'), sec = main && main.querySelector('section.ptpblk[data-bk="om|2027"]');
  const txt = e => e ? e.textContent.replace(/\s+/g, ' ').trim() : null;
  const cents = e => e && e.hasAttribute('data-c') ? Number(e.getAttribute('data-c')) : null;
  const one = (root, sel) => root ? root.querySelector(sel) : null, all = (root, sel) => root ? [...root.querySelectorAll(sel)] : [];
  const tiles = {}; for (const e of all(sec, '.chmv[data-k]')) tiles[e.getAttribute('data-k')] = Number(e.getAttribute('data-c'));
  const l3 = one(main, 'p.l3'), topRow = one(main, '#uiPtpTop tr[data-bk="om|2027"]'), chk = one(sec, '.ptpchk'), de = document.documentElement;
  const yearOf = one(sec, 'table.ptpm tr[data-r=plan]');
  return { shown: txt(l3), filtered: !!l3 && l3.classList.contains('filtered'), top: cents(topRow && topRow.children[2]), obligated: cents(topRow && topRow.children[7]),
    year: cents(yearOf && yearOf.lastElementChild), tiles, note: txt(one(sec, 'h4.sub + p.note')),
    chk: chk ? { want: Number(chk.getAttribute('data-want')), got: Number(chk.getAttribute('data-got')), text: txt(chk) } : null,
    pmoTop: Object.fromEntries(all(sec, 'table.ptpp tbody tr[data-pmo]').filter(r => !r.classList.contains('ipt')).map(r => [txt(r.children[0]), cents(r.children[1])])),
    pmoWhy: Object.fromEntries(all(sec, 'table.ptpw tbody tr[data-pmo]').map(r => [txt(r.children[0]), [1, 2, 3, 4, 5, 6, 7, 8].map(i => cents(r.children[i])).concat([txt(r.children[9])])])),
    lines: all(sec, 'table.ptpl tbody tr').map(r => [txt(r.children[2]), txt(r.children[3]), cents(r.children[4]), cents(r.children[5])]),
    foot: txt(one(sec, 'table.ptpl tfoot')) || '', text: txt(main) || '', sw: de.scrollWidth, cw: de.clientWidth };
};
// the same figures as the page must show them (cents), from a want()
const tilesOf = o => ({ start: K(o.start), added: K(o.added), dropped: -K(o.dropped), inPlace: K(o.inPlace), now: K(o.now), later: K(o.later), earlier: K(o.earlier) });
const pmoWhyOf = o => Object.fromEntries(Object.entries(o.pmo).map(([l, p]) => [l, [K(p.start), K(p.added), -K(p.dropped), K(p.inPlace), K(p.unread), K(p.now), K(p.later), K(p.earlier), '✓']]));

// ================================================================================================ jsdom
try {
  const A = loadTool({ html: pageHtml({}) }), W = A.window, doc = W.document, S = A.SP;
  for (let i = 0; i < 200 && !doc.getElementById('uiMain'); i++) await settle(5);
  const imp = async (rows, at) => { const r = S.applyImport(await S.parseFiles([{ name: 'om.csv', data: csv(rows) }], { now: at })); await settle(60); return r; };
  const copy = x => JSON.parse(JSON.stringify(x));
  await imp(START, T[0]); S.setSettings({ asOf: '2026-11' });
  C.chk('the start of the year is set on the first pull', S.setYearStart('om', 'current', T[0]).ok);
  await imp(NOW, T[1]);
  const SET = copy(S.state.settings), YS = copy(S.yearStartPulls()), CUR = copy(S.state.pulls.current);
  const viewOf = on => { const v = S.defaultView(); v.svc[SVC.USAF] = on.USAF; v.svc[SVC.USN] = on.USN; v.lane.disc = on.disc; v.lane.mand = on.mand; return v; };
  C.chk('the switches the test turns are the page’s own: USAF, USN (USN CV), Discretionary, Mandatory',
    S.SERVICES.includes(SVC.USAF) && S.SERVICES.includes(SVC.USN) && J(Object.keys(S.defaultView().lane).sort()) === J(['disc', 'mand']), J([S.SERVICES, S.defaultView().lane]));
  const ptp = (on, cur, set) => S.ptpOf(YS, cur || CUR, set || SET, viewOf(on), 10);
  const blk = (X, key) => X.blocks.find(b => b.key === (key || 'om|2027'));

  // ---- 1. the model, against figures worked out by hand ($K). Each line: the switches, then Why it differs as
  //         [start, new, dropped, changed in place, unreadable, now, moved later, moved earlier], each PMO's
  //         [start, new, dropped, changed in place, now, moved later, moved earlier], the first table's [plan to date, actual to
  //         date, obligated now], and
  //         the line that says what is shown.
  const SIX = 'USAF, USAF ANG, USAF AFRC, USMC B (STOVL), USMC C (USMC CV), USN (USN CV)';
  C.eq('the six services, in the order the line names them', S.SERVICES.join(', '), SIX);
  const HAND = [
    // 820 + 105 (Lot 7 80, Lot 8 25) - 50 (Lot 4) - 35 (Lot 1 +15, Lot 2 -50) = 840. Lot 6 is the same 70 in the same month: no line.
    // Lot 3's 300 moved later and Lot 5's 60 earlier: no total changes.
    // To date (through Nov): plan Lot 1 140 + Lot 2 200 = 340; actual 155 + 150 = 305.
    [ALL, [820, 105, 50, -35, 0, 840, 300, 60], { [AV]: [710, 80, 0, -35, 755, 300, 0], [MX]: [110, 25, 50, 0, 85, 0, 60] }, [340, 305, 305], 'All services, both lanes'],
    // Discretionary only. Start 100 + 200 + 50 + 70 = 420; now 100 + 150 + 80 = 330. New: Lot 7 80. Dropped: Lot 4 50, and Lot 6 70,
    // whose money is on the mandatory budget now. In place: Lot 2 -50 (Lot 1's 100 is as it was). 420 + 80 - 120 - 50 = 330.
    [off('mand'), [420, 80, 120, -50, 0, 330, 0, 0], { [AV]: [370, 80, 70, -50, 330, 0, 0], [MX]: [50, 0, 50, 0, 0, 0, 0] }, [300, 250, 250], 'Services shown: all; lanes shown: Discretionary'],
    // Mandatory only. Start 40 + 300 + 60 = 400; now 55 + 300 + 60 + 70 + 25 = 510. New: Lot 6 70 (it came from the discretionary
    // budget) and Lot 8 25. In place: Lot 1 +15. Lot 3 moved later, 300; Lot 5 earlier, 60. 400 + 95 + 15 = 510.
    [off('disc'), [400, 95, 0, 15, 0, 510, 300, 60], { [AV]: [340, 70, 0, 15, 425, 300, 0], [MX]: [60, 25, 0, 0, 85, 0, 60] }, [40, 55, 55], 'Services shown: all; lanes shown: Mandatory'],
    // USAF only. Start 710; now 755. New Lot 7 80; in place +15 - 50. 710 + 80 - 35 = 755.
    [off('USN'), [710, 80, 0, -35, 0, 755, 300, 0], { [AV]: [710, 80, 0, -35, 755, 300, 0] }, [340, 305, 305], 'Services shown: USAF, USAF ANG, USAF AFRC, USMC B (STOVL), USMC C (USMC CV); lanes shown: Discretionary, Mandatory'],
    // USN only. Start 50 + 60 = 110; now 60 + 25 = 85. New Lot 8 25; dropped Lot 4 50; Lot 5 moved earlier, 60. Nothing dated through Nov.
    [off('USAF'), [110, 25, 50, 0, 0, 85, 0, 60], { [MX]: [110, 25, 50, 0, 85, 0, 60] }, [0, 0, 0], 'Services shown: USAF ANG, USAF AFRC, USMC B (STOVL), USMC C (USMC CV), USN (USN CV); lanes shown: Discretionary, Mandatory'],
    // USAF, discretionary. Start 100 + 200 + 70 = 370; now 100 + 150 + 80 = 330. 370 + 80 - 70 - 50 = 330.
    [off('USN', 'mand'), [370, 80, 70, -50, 0, 330, 0, 0], { [AV]: [370, 80, 70, -50, 330, 0, 0] }, [300, 250, 250], 'Services shown: USAF, USAF ANG, USAF AFRC, USMC B (STOVL), USMC C (USMC CV); lanes shown: Discretionary'],
  ];
  for (const [on, why, pmo, table, shown] of HAND) {
    const X = ptp(on), b = blk(X), t = name(on);
    C.chk(t + ': the O&M FY27 block is there', !!b);
    if (!b) continue;
    C.eq(t + ': Why it differs is the hand-worked [start, new, dropped, in place, unreadable, now, later, earlier] ($K)', whyOf(b), why);
    C.eq(t + ': … and its start is the first table’s plan for the year, its end the plan now of the rows shown', [b.planYear / K(1), b.why.start / K(1), b.why.now / K(1)], [why[0], why[0], why[5]]);
    C.eq(t + ': the first table’s plan to date, actual to date and obligated now ($K)', [b.planToDate, b.actualToDate, b.obligated].map(c => c / K(1)), table);
    C.eq(t + ': Why it differs by PMO, [start, new, dropped, in place, now, moved later, moved earlier] ($K)', Object.fromEntries(Object.entries(pmoOf(b)).map(([l, p]) => [l, [p.start, p.added, p.dropped, p.inPlace, p.now, p.later, p.earlier]])), pmo);
    C.eq(t + ': … each PMO’s start is that PMO’s plan for the year in the table above it, which lists the same PMOs', Object.fromEntries(b.pmos.map(p => [p.label, p.planYear / K(1)])), Object.fromEntries(Object.entries(pmo).map(([l, v]) => [l, v[0]])));
    C.chk(t + ': … the months’ plan adds to the same figure', b.months.reduce((a, m) => a + m.plan, 0) === K(why[0]), String(b.months.reduce((a, m) => a + m.plan, 0)));
    C.chk(t + ': the check holds for the block and for each PMO, both sides stated', b.why.check.want === b.why.check.got && b.why.check.want === K(why[5]) && b.why.byPmo.every(p => p.check.want === p.check.got && p.check.want === p.now), J([b.why.check, b.why.byPmo.map(p => p.check)]));
    C.eq(t + ': the line that says what is shown', [X.shown.all, X.shown.text], [shown === 'All services, both lanes', shown]);
    C.eq(t + ': want(), the rule restated from the rows, gives the hand-worked figures too', flat(want(on, START, NOW)), why);
  }
  // the largest lines: with every switch on as before; with a lane off, of the rows shown ([plan event, what changed, start, now] in $K)
  C.eq('every switch on: the largest lines, as before', linesOf(blk(ptp(ALL)), S),
    [['Lot 3', 'dates moved', 300, 300], ['Lot 1', 'amount, obligated', 140, 155], ['Lot 2', 'amount, obligated', 200, 150], ['Lot 7', 'new', 0, 80], ['Lot 5', 'dates moved', 60, 60], ['Lot 4', 'dropped', 50, 0], ['Lot 8', 'new', 0, 25]]);
  C.eq('Mandatory off: the lines are the discretionary ones (Lot 1 is its 100, obligated; Lot 6 left for the mandatory budget; no mandatory line)', linesOf(blk(ptp(off('mand'))), S),
    [['Lot 2', 'amount, obligated', 200, 150], ['Lot 1', 'obligated', 100, 100], ['Lot 7', 'new', 0, 80], ['Lot 6', 'dropped', 70, 0], ['Lot 4', 'dropped', 50, 0]]);
  C.eq('Discretionary off: the mandatory ones (Lot 6 came from the discretionary budget)', linesOf(blk(ptp(off('disc'))), S),
    [['Lot 3', 'dates moved', 300, 300], ['Lot 6', 'new', 0, 70], ['Lot 5', 'dates moved', 60, 60], ['Lot 1', 'amount, obligated', 40, 55], ['Lot 8', 'new', 0, 25]]);

  // ---- 2. every one of the sixteen settings of the four switches, against want(): three pulls on screen
  for (const [pn, cur0] of [['the pull', NOW], ['the pull with a row not read', NOW_BAD], ['the pull with twelve more lines', NOW_MANY]]) {
    if (cur0 !== NOW) await imp(cur0, cur0 === NOW_BAD ? T[2] : T[3]);
    const cur = copy(S.state.pulls.current);
    let n = 0, bad = [];
    for (const on of COMBOS) {
      const X = ptp(on, cur), b = blk(X), o = want(on, START, cur0);
      const got = b ? { why: whyOf(b), pmo: pmoOf(b), plan: b.planYear / K(1), chk: b.why.check.want === b.why.check.got && b.why.byPmo.every(p => p.check.want === p.check.got) } : null;
      const exp = { why: flat(o), pmo: o.pmo, plan: o.start, chk: true };
      n++; if (J(got) !== J(exp)) bad.push(name(on) + ': got ' + J(got) + ', want ' + J(exp));
    }
    C.chk(pn + ': at each of the sixteen settings of USAF, USN, Discretionary and Mandatory, Why it differs, each PMO of it and the plan for the year are want()’s, and every check holds (' + n + ')', n === 16 && !bad.length, bad.join(' ¦ '));
    if (cur0 === NOW_BAD) {
      // Lot 2's mandatory row cannot be read. Every switch on: the line is counted apart, 150 - 200 = -50, and only Lot 1's +15 is in place.
      C.eq('a row not read, every switch on: its line is counted apart (-50), in place is Lot 1’s +15 ($K)', whyOf(blk(ptp(ALL, cur))), [820, 105, 50, 15, -50, 840, 300, 60]);
      C.chk('… and the line says a row was not read', linesOf(blk(ptp(ALL, cur)), S).some(l => l[0] === 'Lot 2' && /a row not read/.test(l[1])), J(linesOf(blk(ptp(ALL, cur)), S)));
      // Mandatory off: that row is a mandatory one, hidden with its lane, so Lot 2 is its discretionary 200 -> 150, changed in place.
      C.eq('… Mandatory off: the row is hidden with its lane; Lot 2 is changed in place (-50) and nothing is counted apart', whyOf(blk(ptp(off('mand'), cur))), [420, 80, 120, -50, 0, 330, 0, 0]);
      C.chk('… and no line there says a row was not read', !linesOf(blk(ptp(off('mand'), cur)), S).some(l => /a row not read/.test(l[1])), J(linesOf(blk(ptp(off('mand'), cur)), S)));
      // Discretionary off: Lot 2's only row shown is the one not read; it adds nothing and is listed
      C.eq('… Discretionary off: the row not read is shown, adds nothing, and its line is listed as not read', [whyOf(blk(ptp(off('disc'), cur))), linesOf(blk(ptp(off('disc'), cur)), S).filter(l => l[0] === 'Lot 2')],
        [[400, 95, 0, 15, 0, 510, 300, 60], [['Lot 2', 'a row not read', 0, 0]]]);
    }
  }
  // (the pull on screen is NOW_MANY from here: 12 more new lines, USN discretionary, 78)

  // ---- 3. What changed is as it was: every row, whatever the switches, so a line can differ from Plan vs Actual's while one is off
  const D = S.diffPulls(YS, CUR, SET).om;
  C.eq('What changed (the engine’s own reading) still compares every row: O&M FY27 is 820 and 840 ($K), whatever is shown', D.byBlock['om|2027'].approved, [K(820), K(840)]);
  C.chk('… and Lot 6, dropped on Plan vs Actual with Mandatory off, is no line of it (the same 70 in the same month), which is why the words after “And N more” change while a switch is off',
    !['new', 'gone', 'changed', 'unread'].some(k => D.leaves[k].some(l => l.pe === 'Lot 6')), J(D.leaves.changed.map(l => l.pe)));
  C.eq('the words after “And N more”: every one with everything shown; the lines counted for every service and lane while a switch is off', [S.ptpMore(ptp(ALL)), S.ptpMore(ptp(off('mand'))), S.ptpMore(ptp(off('USN')))], [MORE, MORE_OFF, MORE_OFF]);
  C.eq('the note over Why it differs: one sentence more while a switch is off', [S.ptpWhyNote(ptp(ALL)), S.ptpWhyNote(ptp(off('mand'))), S.ptpWhyNote(ptp(off('USAF')))], [NOTE, NOTE + ' ' + NOTE_OFF, NOTE + ' ' + NOTE_OFF]);

  // ---- 4. the page, through its own switches
  const click = async el => { el.click(); await settle(80); };
  doc.querySelector('#uiNav [data-v="ptp"]').dispatchEvent(new W.MouseEvent('click', { bubbles: true })); await settle(80);
  const lane = l => doc.querySelector('#uiFilters input[data-act=lane][data-l="' + l + '"]'), svc = s => doc.querySelector('#uiFilters input[data-act=svc][data-i="' + S.SERVICES.indexOf(SVC[s]) + '"]');
  C.chk('the page has a box for Mandatory, Discretionary, USAF and USN', !!lane('mand') && !!lane('disc') && !!svc('USAF') && !!svc('USN'));
  const pageIs = (t, on, P) => {
    const o = want(on, START, NOW_MANY), every = Object.values(on).every(Boolean);
    C.eq(t + ': the tiles of Why it differs (cents; Dropped as the page signs it)', P.tiles, tilesOf(o));
    C.eq(t + ': the plan at the start is the first table’s plan for the year and the months’ Year of Plan', [P.top, P.year, P.tiles.start], [K(o.start), K(o.start), K(o.start)]);
    C.eq(t + ': Why it differs by PMO: start, new, dropped, in place, unreadable, now, moved later, moved earlier, and its ✓', P.pmoWhy, pmoWhyOf(o));
    C.eq(t + ': each PMO’s start there is its plan for the year in the PMO table', Object.fromEntries(Object.entries(P.pmoWhy).filter(([l]) => l in P.pmoTop).map(([l, v]) => [l, v[0]])), Object.fromEntries(Object.entries(P.pmoTop).filter(([l]) => l in P.pmoWhy)));
    C.chk(t + ': … and every PMO of the table with a plan is in Why it differs', Object.entries(P.pmoTop).every(([l, c]) => !c || (P.pmoWhy[l] && P.pmoWhy[l][0] === c)), J([P.pmoTop, P.pmoWhy]));
    C.chk(t + ': the check is printed, holds, and its two sides are the plan now', !!P.chk && P.chk.want === P.chk.got && P.chk.want === K(o.now) && /✓$/.test(P.chk.text), J(P.chk));
    C.eq(t + ': the line under the heading is what is shown, and nothing more', [P.shown, P.filtered], [every ? 'All services, both lanes' : 'Services shown: ' + (on.USAF && on.USN ? 'all' : S.SERVICES.filter(x => x !== (on.USAF ? '' : SVC.USAF) && x !== (on.USN ? '' : SVC.USN)).join(', '))
      + '; lanes shown: ' + (on.disc && on.mand ? 'Discretionary, Mandatory' : on.disc ? 'Discretionary' : 'Mandatory'), !every]);
    C.eq(t + ': the note over Why it differs', P.note, every ? NOTE : NOTE + ' ' + NOTE_OFF);
    C.chk(t + ': nothing on the view says Why it differs reads every row', !OLD_WORDS.test(P.text), (OLD_WORDS.exec(P.text) || [''])[0]);
  };
  let P = READ(doc);
  pageIs('the page, every switch on', ALL, P);
  C.eq('the page, every switch on: nineteen lines changed, ten listed, and the rest are in What changed', [P.lines.length, P.foot], [10, 'And 9 more' + MORE]);
  await click(lane('mand')); P = READ(doc);
  C.chk('Mandatory’s box, pressed, is off', lane('mand') && !lane('mand').checked && S.getView().lane.mand === false);
  pageIs('the page, Mandatory off', off('mand'), P);
  C.eq('the page, Mandatory off: seventeen lines, ten listed; the words say What changed counts every service and lane', [P.lines.length, P.foot], [10, 'And 7 more' + MORE_OFF]);
  C.chk('the page, Mandatory off: no line listed is a mandatory one (Lot 3 and Lot 8 are gone), and Lot 6 reads dropped', !P.lines.some(l => l[0] === 'Lot 3' || l[0] === 'Lot 8') && P.lines.some(l => l[0] === 'Lot 6' && l[1] === 'dropped'), J(P.lines));
  await click(svc('USN')); P = READ(doc);
  pageIs('the page, Mandatory and USN off', off('mand', 'USN'), P);
  await click(lane('mand')); P = READ(doc);
  pageIs('the page, USN off (Mandatory back on)', off('USN'), P);
  await click(svc('USN')); await click(lane('disc')); P = READ(doc);
  pageIs('the page, Discretionary off', off('disc'), P);
  C.eq('the page, Discretionary off: five lines, all listed, so no “And N more”', [P.lines.map(l => l[0]), P.foot], [['Lot 3', 'Lot 6', 'Lot 5', 'Lot 1', 'Lot 8'], '']);
  await click(lane('disc')); P = READ(doc);
  pageIs('the page, every switch back on', ALL, P);

  // ---- 5. What changed, on the page, does not move with the switches (CONTRACT §88: not asked about, not changed)
  const chg = async () => { doc.querySelector('#uiNav [data-v="changes"]').dispatchEvent(new W.MouseEvent('click', { bubbles: true })); await settle(80);
    const b = doc.querySelector('#uiMain [data-act=since][data-w=start]'); if (b && b.getAttribute('aria-pressed') !== 'true') await click(b);
    // its lists of lines are each behind a Show button: open the three, so the lines themselves are read
    for (let i = 0; i < 6; i++) { const d = doc.querySelector('#uiMain section.chg[data-ap=om] [data-act=diff][aria-expanded=false]:not([disabled])'); if (!d) break; await click(d); }
    const s = doc.querySelector('#uiMain section.chg[data-ap=om]'); return s ? s.textContent.replace(/\s+/g, ' ').trim() : null; };
  const chgAll = await chg();
  await click(lane('mand'));
  const chgOff = await chg();
  await click(lane('mand'));
  C.chk('What changed, set to Since the start of the year, with its lists of lines open, reads the same with Mandatory off as on: it lists Lot 3 (a mandatory line) and not Lot 6 (the same money in the same month, whichever budget holds it)',
    !!chgAll && chgAll === chgOff && /Lot 3/.test(chgAll) && /Hide the 4 changed lines/.test(chgAll) && !/Lot 6/.test(chgAll), [chgAll && chgAll.length, chgOff && chgOff.length].join(' / '));

  // ---- 6. the workbook's sheet: the same model, the same words
  const sheetOf = on => { const v = viewOf(on), M = S.buildModel(S.state.pulls.current, S.state.settings, v, null), X = S.ptpOf(S.yearStartPulls(), S.state.pulls.current, S.state.settings, v, 10);
    return S.excelSpec(M, S.state.pulls.current, S.state.settings, { ptp: X }).sheets.find(s => s.name === 'Performance to Plan'); };
  const vals = r => r.cells.map(c => (c && c.v !== undefined ? c.v : null));
  for (const on of [ALL, off('mand')]) {
    const sh = sheetOf(on), t = 'the workbook, ' + name(on), o = want(on, START, NOW_MANY), every = Object.values(on).every(Boolean);
    C.chk(t + ': the Performance to Plan sheet is there', !!sh);
    if (!sh) continue;
    const first = sh.rows.map(r => (r.cells[0] && typeof r.cells[0].v === 'string' ? r.cells[0].v : ''));
    C.eq(t + ': its third line is what is shown, and nothing more', first[2], every ? 'All services, both lanes' : 'Services shown: all; lanes shown: Discretionary');
    C.chk(t + ': the note over Why it differs is the page’s', first.includes(every ? NOTE : NOTE + ' ' + NOTE_OFF), first.filter(x => /^The plan at the start/.test(x)).join(' ¦ '));
    C.chk(t + ': no line of the sheet says Why it differs reads every row', !first.some(x => OLD_WORDS.test(x)), first.filter(x => OLD_WORDS.test(x)).join(' ¦ '));
    const top = sh.rows.find(r => r.cells[0] && r.cells[0].v === 'O&M' && r.cells[1] && r.cells[1].v === 27);
    const at = first.indexOf('Why it differs, by PMO ($M)'), tot = sh.rows.slice(at).find(r => r.cells[0] && r.cells[0].v === 'TOTAL');
    C.eq(t + ': the first table’s plan for the year, and Why it differs’ TOTAL [start, new, dropped, in place, unreadable, now, later, earlier, ✓] ($M)', [top ? vals(top)[2] : null, tot ? vals(tot).slice(1) : null],
      [o.start / 1000, [o.start / 1000, o.added / 1000, -o.dropped / 1000, o.inPlace / 1000, 0, o.now / 1000, o.later / 1000, o.earlier / 1000, '✓']]);
    C.eq(t + ': each PMO’s row of Why it differs', Object.fromEntries(sh.rows.slice(at + 1, sh.rows.indexOf(tot)).map(r => [r.cells[0].v, vals(r).slice(1, 9)])),
      Object.fromEntries(Object.entries(o.pmo).map(([l, p]) => [l, [p.start / 1000, p.added / 1000, -p.dropped / 1000, p.inPlace / 1000, p.unread / 1000, p.now / 1000, p.later / 1000, p.earlier / 1000]])));
    C.chk(t + ': the lines past the ten listed are pointed to in the page’s words', first.includes('And ' + (every ? 9 : 7) + ' more' + (every ? MORE : MORE_OFF) + '.'), first.filter(x => /^And \d+ more/.test(x)).join(' ¦ '));
  }

  // ---- 7. a view-only copy follows its switches the same way
  const vo = loadTool({ html: S.viewOnlyHtml('2026-12-08T20:00:00.000Z') });
  for (let i = 0; i < 200 && !vo.window.document.getElementById('uiMain'); i++) await settle(5);
  const vd = vo.window.document;
  vd.querySelector('#uiNav [data-v="ptp"]').dispatchEvent(new vo.window.MouseEvent('click', { bubbles: true })); await settle(80);
  const vAll = READ(vd);
  const vm = vd.querySelector('#uiFilters input[data-act=lane][data-l="mand"]');
  if (vm) { vm.click(); await settle(80); }
  const vOff = READ(vd);
  C.eq('a view-only copy: every switch on, then Mandatory off by its own box: the tiles, and the table’s plan for the year', [vAll.tiles, vAll.top, vOff.tiles, vOff.top],
    [tilesOf(want(ALL, START, NOW_MANY)), K(want(ALL, START, NOW_MANY).start), tilesOf(want(off('mand'), START, NOW_MANY)), K(want(off('mand'), START, NOW_MANY).start)]);
  C.eq('… its words: what is shown, the note, and no pointer to What changed (a copy has none)', [vOff.shown, vOff.note, vOff.foot], ['Services shown: all; lanes shown: Discretionary', NOTE + ' ' + NOTE_OFF, 'And 7 more']);
  vo.close();

  // ---- 8. A plan whose settings keep O&M FY2025 (settings.leftOut emptied: §23 leaves the year out, and the page has no control
  // that puts it back): its OBBBA funding is in no figure of the page (§15), Why it differs included
  const SET25 = Object.assign(copy(S.state.settings), { leftOut: [] });
  const b25 = blk(ptp(ALL, copy(S.state.pulls.current), SET25), 'om|2025');
  C.chk('O&M FY25 put back: its block is on Plan vs Actual', !!b25);
  // FY2025: Lot 9 is 90 at the start and 120 now, changed in place +30; Lot 11 is 20 and 20. Lot 10 (500, then 450) is OBBBA
  // funding: in no figure.
  C.eq('… the plan for the year is 110, and Why it differs is 110, +30 in place, 140: the OBBBA funding (500, then 450) is in neither ($K)', [b25 && b25.planYear / K(1), whyOf(b25), linesOf(b25, S)],
    [110, [110, 0, 0, 30, 0, 140, 0, 0], [['Lot 9', 'amount', 90, 120]]]);
  // Maintenance Systems has one line there, unchanged: it is in Why it differs by PMO with its plan and nothing between, under
  // the name the PMO table gives it
  C.eq('… by PMO: Air Vehicle 90, +30, 120; Maintenance Systems, none of whose lines changed, 20 and 20 under its own name', [pmoOf(b25), b25 && b25.pmos.map(p => [p.label, p.planYear / K(1)])],
    [{ [AV]: { start: 90, added: 0, dropped: 0, inPlace: 30, unread: 0, now: 120, later: 0, earlier: 0 }, [MX]: { start: 20, added: 0, dropped: 0, inPlace: 0, unread: 0, now: 20, later: 0, earlier: 0 } }, [[AV, 90], [MX, 20]]]);
  C.eq('… want() agrees, block and PMOs, at each of the sixteen settings (Maintenance Systems is there only while USN and Mandatory are on)',
    COMBOS.map(on => { const b = blk(ptp(on, copy(S.state.pulls.current), SET25), 'om|2025'); return [whyOf(b), pmoOf(b)]; }), COMBOS.map(on => { const o = want(on, START, NOW_MANY, 2025); return [flat(o), o.pmo]; }));
  C.eq('… What changed still compares it (610 and 590), as it says it does', S.diffPulls(YS, CUR, SET25).om.byBlock['om|2025'].approved, [K(610), K(590)]);

  // ---- 8b. §103 (item 184): the same FY2025 money on a budget whose own name does not say OBBBA, marked only by the BAE
  // report's Budget Flex 02. By hand ($K): with no report it counts, 610 at the start (90 + 500 + 20) and 590 now
  // (120 + 450 + 20), the plan event first among the changes (500 to 450). With the report loaded, Plan vs Actual leaves it out
  // as the Summary does: 110 and 140, Lot 9 the one line, the start of the year judged by the report loaded now.
  {
    const PLAIN = 'USAF O&M- Tessa Special Discretionary';
    const rename = P => { const o = copy(P); for (const row of o.om.rows) if (row.c[4] === OBB) row.c[4] = PLAIN; return o; };
    const YSp = rename(YS), CURp = rename(CUR);
    C.chk('§103 the renamed budget is on both pulls, and its name does not say OBBBA', [YSp, CURp].every(P => P.om.rows.some(r => r.c[4] === PLAIN)) && !/obbba/i.test(PLAIN));
    const BAE = { headers: ['Budget', 'FY', 'Approved', 'Authorized', 'Budget Flex 02'], rows: [{ c: [PLAIN, 2025, K(450), K(450)], x: { 'Budget Flex 02': 'OBBBA' } }] };
    C.eq('… the report marks it, and that budget alone', [...S.baeObbbaKeys(BAE)], [S.normKey(PLAIN)]);
    const p0 = S.ptpOf(YSp, CURp, SET25, viewOf(ALL), 10, null), b0 = blk(p0, 'om|2025');
    C.eq('… with no report it counts: 610 at the start, 590 now, the marked plan event among the changes ($K)', [b0 && b0.planYear / K(1), b0 && b0.planNow / K(1), whyOf(b0)[0], whyOf(b0)[5], linesOf(b0, S).some(l => l[0] === 'Lot 10' && l[2] === 500 && l[3] === 450)],
      [610, 590, 610, 590, true]);
    const p1 = S.ptpOf(YSp, CURp, SET25, viewOf(ALL), 10, BAE), b1 = blk(p1, 'om|2025');
    C.eq('… with the report loaded it is in no figure: 110 at the start, 140 now, +30 in place, Lot 9 the one line ($K)', [b1 && b1.planYear / K(1), b1 && b1.planNow / K(1), whyOf(b1), linesOf(b1, S)],
      [110, 140, [110, 0, 0, 30, 0, 140, 0, 0], [['Lot 9', 'amount', 90, 120]]]);
    const Msum = S.buildModel(CURp, SET25, viewOf(ALL), BAE), sumPlan = Msum.blocks.find(b => b.key === 'om|2025');
    const counted = sumPlan ? sumPlan.rows.reduce((t, r) => t + r.cents, 0) : null;
    C.eq('… and its plan now is the Summary’s counted rows for O&M FY25, given the same report (140)', [b1 && b1.planNow, counted], [K(140), K(140)]);
    C.eq('… by PMO: Air Vehicle 90 to 120, Maintenance Systems 20 and 20', b1 && b1.pmos.map(p => [p.label, p.planYear / K(1), p.planNow / K(1)]), [[AV, 90, 120], [MX, 20, 20]]);
  }

  const errs = A.errors.filter(e => !/^Not implemented: (Window's scrollTo\(\) method|HTMLInputElement\.prototype\.click|HTMLCanvasElement)/.test(String(e)));
  C.eq('no script error on the page', J(errs), '[]');
  A.close();

  // ---- 9. §103 (item 185): Service not identified turned off by its own box while the start of the year had a budget naming no
  // service, then a pull whose budgets all name one. By hand ($K, O&M FY2027): the start of the year 140 (100 on a USAF budget,
  // 40 on one naming none), now 140 (both naming USAF). The switch hides the 40 of the start of the year: the page must offer
  // its box and say what is shown; turned back on by that box, the plan for the year is 140, 140 now, no line.
  {
    const B = loadTool({ html: pageHtml({}) }), BW = B.window, bd = B.window.document, BS = B.SP;
    for (let i = 0; i < 200 && !bd.getElementById('uiMain'); i++) await settle(5);
    const H9 = ['FY', 'CCaR No', 'Title', 'Budget', 'Plan Event', 'Date', 'Amount', 'Alloc', 'PMO'];
    const pull = noSvcBudget => [{ name: 'om.csv', data: H9.join(',') + '\n2027,K1,Wren Kit,USAF O&M- Tessa Base Discretionary,L1,2027-03-01,100000,Forecast,' + q(AV)
      + '\n2027,K2,Pipit Pool,' + noSvcBudget + ',L2,2027-04-01,40000,Forecast,' + q(AV) }];
    const bimp = async (files, at) => { BS.applyImport(await BS.parseFiles(files, { now: at })); await settle(60); };
    await bimp(pull('O&M- Tessa Pool Discretionary'), T[0]); BS.setSettings({ asOf: '2026-11' });
    C.chk('§103 the start of the year is set on the pull with a budget naming no service', BS.setYearStart('om', 'current', T[0]).ok);
    const box = () => bd.querySelector('#uiFilters input[data-act=svc][data-i="6"]');
    C.chk('… its box is offered while that pull is on screen', !!box() && box().checked);
    box().click(); await settle(80);
    C.chk('… and turned off by it', BS.getView().svc[BS.SVC_UNKNOWN] === false);
    await bimp(pull('USAF O&M- Tessa Pool Discretionary'), T[1]);
    bd.querySelector('#uiNav [data-v="ptp"]').dispatchEvent(new BW.MouseEvent('click', { bubbles: true })); await settle(80);
    const R9 = READ(bd);
    C.chk('… with the pull now on screen naming every service, the box is still offered, unticked (it hid nothing there before §103: no box)', !!box() && !box().checked);
    C.eq('… Plan vs Actual says what it does not show, and is marked filtered', [R9.shown, R9.filtered], ['Services shown: USAF, USAF ANG, USAF AFRC, USMC B (STOVL), USMC C (USMC CV), USN (USN CV); lanes shown: Discretionary, Mandatory', true]);
    C.eq('… the plan for the year is the 100 the switch leaves ($K)', R9.top / K(1), 100);
    C.chk('… and the filter bar offers Clear all (a switch is off)', [...bd.querySelectorAll('#uiFilters button, #uiFilters [data-act]')].some(b => /clear all/i.test(b.textContent || '')));
    box().click(); await settle(80);
    const R9b = READ(bd), X9 = BS.ptpOf(BS.yearStartPulls(), BS.state.pulls.current, BS.state.settings, BS.getView(), 10, null), b9 = X9.blocks.find(b => b.key === 'om|2027');
    C.eq('… its box ticked again: 140 at the start and 140 now, no line; the page says everything is shown', [R9b.top / K(1), whyOf(b9)[0], whyOf(b9)[5], b9.why.top.length, R9b.shown, R9b.filtered],
      [140, 140, 140, 0, 'All services, both lanes', false]);
    B.close();
  }
} catch (e) { C.chk('the jsdom part ran to its end', false, e && e.stack); }

// ================================================================================================ Chromium, the real mouse
const scratch = scratchDir('apex-ptpsw-'), OUT = scratch.dir, PAGE = join(OUT, 'apex.html');
writeFileSync(PAGE, pageHtml({}));
const br = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
try {
  const cx = await br.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true, timezoneId: 'America/New_York' });
  const p = await cx.newPage(), errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  p.on('dialog', d => d.accept().catch(() => {}));
  const file = rows => ({ name: 'om.csv', mimeType: 'text/csv', buffer: Buffer.from(csv(rows), 'utf8') });
  const read = pg => pg.evaluate('(' + READ.toString() + ')(document)');
  // both imports in December, so Data through is Nov 2026 for each (an import sets it from the clock)
  await cx.clock.setFixedTime(new Date('2026-12-07T13:00:00.000Z'));
  await p.goto(pathToFileURL(PAGE).href); await p.waitForSelector('#uiMain');
  await p.setInputFiles('#uiFile', [file(START)]); await p.waitForTimeout(1200);
  await p.locator('#uiNav [data-v="changes"]').click(); await p.waitForTimeout(250);
  await p.locator('#uiYearStart li[data-ys=om] [data-act=ystart][data-w=current]').click(); await p.waitForTimeout(300);
  await cx.clock.setFixedTime(new Date('2026-12-08T15:00:00.000Z'));
  await p.setInputFiles('#uiFile', [file(NOW)]); await p.waitForTimeout(1200);
  C.chk('Chromium: the plan is loaded, the start of the year is the first pull, Data through is Nov 2026',
    await p.evaluate(() => !!SP.yearStartOf('om') && SP.state.pulls.current.om.importedAt !== SP.yearStartOf('om').importedAt && SP.state.settings.asOf === '2026-11'), await p.evaluate(() => JSON.stringify([SP.state.settings.asOf, SP.yearStartOf('om')])));
  await p.locator('#uiNav [data-v="ptp"]').click(); await p.waitForSelector('section.ptpblk[data-bk="om|2027"]');
  const WA = want(ALL, START, NOW), WM = want(off('mand'), START, NOW), WMN = want(off('mand', 'USN'), START, NOW);
  let P = await read(p);
  C.eq('Chromium, every switch on: the tiles, the table’s plan for the year and the line under the heading', [P.tiles, P.top, P.shown, P.note], [tilesOf(WA), K(820), 'All services, both lanes', NOTE]);
  // Mandatory off, with the mouse: open Lanes, press its box, close
  await p.click('[data-fkey="fdd:lane"]'); await p.click('#uiFdd-lane input[data-l=mand]'); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  P = await read(p);
  C.eq('Chromium, Mandatory off with the mouse: Why it differs is the discretionary plan’s: 420, +80, (120), (50), 330, nothing moved ($K as cents)', P.tiles, tilesOf(WM));
  C.eq('… its start is the first table’s plan for the year and the months’ Year of Plan (420), and obligated now is 250', [P.top, P.year, P.tiles.start, P.obligated], [K(420), K(420), K(420), K(250)]);
  C.eq('… by PMO, in the PMO table and in Why it differs', [P.pmoTop, P.pmoWhy], [{ [AV]: K(370), [MX]: K(50) }, pmoWhyOf(WM)]);
  C.eq('… the lines are the discretionary ones', P.lines.map(l => [l[0], l[1], l[2], l[3]]), [['Lot 2', 'amount, obligated', K(200), K(150)], ['Lot 1', 'obligated', K(100), K(100)], ['Lot 7', 'new', 0, K(80)], ['Lot 6', 'dropped', K(70), 0], ['Lot 4', 'dropped', K(50), 0]]);
  C.eq('… the words: what is shown, and the note with its sentence about budgets not shown', [P.shown, P.filtered, P.note], ['Services shown: all; lanes shown: Discretionary', true, NOTE + ' ' + NOTE_OFF]);
  C.chk('… the check is printed and holds; nothing says “reads every row”; the page does not scroll sideways', !!P.chk && P.chk.want === P.chk.got && P.chk.want === K(330) && !OLD_WORDS.test(P.text) && P.sw <= P.cw, J([P.chk, P.sw, P.cw]));
  // Export Excel while Mandatory is off: the file another program reads
  const [dx] = await Promise.all([p.waitForEvent('download'), p.locator('[data-act=export]').first().click()]);
  const xl = join(OUT, 'export.xlsx'); await dx.saveAs(xl);
  const xo = JSON.parse(execFileSync('python3', ['-I', '-c', `
import openpyxl, json, sys
ws = openpyxl.load_workbook(sys.argv[1], data_only=True)['Performance to Plan']
rows = [list(r) for r in ws.iter_rows(values_only=True)]
a = [r[0] if isinstance(r[0], str) else '' for r in rows]
at = a.index('Why it differs, by PMO ($M)')
tot = next(r for r in rows[at:] if r[0] == 'TOTAL')
top = next(r for r in rows if r[0] == 'O&M' and r[1] == 27)
print(json.dumps({'line3': a[2], 'note': [x for x in a if x.startswith('The plan at the start')], 'old': [x for x in a if 'reads every row' in x or 'whatever the switches' in x],
  'top': top[2], 'total': list(tot[1:10]), 'pmo': {r[0]: list(r[1:9]) for r in rows[at + 1:rows.index(tot)]}}))`, xl]).toString());
  C.eq('Chromium, Export Excel with Mandatory off (read by openpyxl): the file says [filtered]; the sheet’s third line, its note, the first table’s plan for the year, and Why it differs’ TOTAL and PMO rows ($M)',
    [/\[filtered\]\.xlsx$/.test(dx.suggestedFilename()), xo.line3, xo.note, xo.old, xo.top, xo.total, xo.pmo],
    [true, 'Services shown: all; lanes shown: Discretionary', [NOTE + ' ' + NOTE_OFF], [], 0.42, [0.42, 0.08, -0.12, -0.05, 0, 0.33, 0, 0, '✓'], { [AV]: [0.37, 0.08, -0.07, -0.05, 0, 0.33, 0, 0], [MX]: [0.05, 0, -0.05, 0, 0, 0, 0, 0] }]);
  // USN off as well, by its box in Services
  const usn = await p.evaluate(() => SP.SERVICES.indexOf('USN (USN CV)'));
  await p.click('[data-fkey="fdd:svc"]'); await p.click('#uiFdd-svc input[data-i="' + usn + '"]'); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  P = await read(p);
  C.eq('Chromium, USN off as well: 370, +80, (70), (50), 330; the table says 370; only Air Vehicle is left', [P.tiles, P.top, Object.keys(P.pmoWhy), Object.keys(P.pmoTop)], [tilesOf(WMN), K(370), [AV], [AV]]);
  // Clear all puts every switch back, and the page is the whole plan's again
  await p.click('#uiFilters [data-act=fclear]'); await p.waitForTimeout(300);
  P = await read(p);
  C.eq('Chromium, Clear all: every switch is back on and Why it differs is the whole plan’s again', [P.tiles, P.top, P.shown, P.note], [tilesOf(WA), K(820), 'All services, both lanes', NOTE]);
  // saved, and opened on a phone: the same figures, Mandatory off there by its box, nothing past the screen
  const saved = join(OUT, 'saved.html'); writeFileSync(saved, await p.evaluate(() => SP.savedHtml()));
  const px = await br.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, timezoneId: 'America/New_York' });
  await px.clock.setFixedTime(new Date('2026-12-09T15:00:00.000Z'));
  const ph = await px.newPage(); ph.on('pageerror', e => errs.push('phone pageerror: ' + e.message));
  await ph.goto(pathToFileURL(saved).href); await ph.waitForSelector('#uiMain');
  await ph.evaluate(() => { const nb = document.getElementById('uiNavBtn'); if (nb && !nb.hidden && nb.getAttribute('aria-expanded') === 'false') nb.click(); document.querySelector('#uiNav [data-v="ptp"]').click(); });
  await ph.waitForSelector('section.ptpblk[data-bk="om|2027"]');
  await ph.tap('[data-fkey="fdd:lane"]'); await ph.tap('#uiFdd-lane input[data-l=mand]'); await ph.tap('[data-fkey="fdd:lane"]'); await ph.waitForTimeout(300);
  P = await read(ph);
  C.eq('on a phone (390 px), the saved plan, Mandatory off by its box: the same tiles and plan for the year', [P.tiles, P.top, P.note], [tilesOf(WM), K(420), NOTE + ' ' + NOTE_OFF]);
  C.chk('… and the page is no wider than the screen', P.sw <= P.cw && P.cw === 390, P.sw + ' px in a ' + P.cw + ' px window');
  await px.close();
  C.eq('Chromium: no script error', errs, []);
} catch (e) { C.chk('the Chromium part ran to its end', false, e && e.stack); }
finally { await br.close(); scratch.rm(); }
C.done();
