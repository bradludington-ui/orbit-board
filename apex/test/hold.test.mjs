// Holding a pull as the baseline (CONTRACT §77). Brad, 4 Dec 2026: "how do I lock in a specific prior pull? I find myself
// uploading new data multiple times a day as we work through data integrity. I want it to pick up a specific prior pull."
// Held, an appropriation's earlier pull is not replaced by the next import: What changed and What moved keep comparing with
// it until it is released. Invented data; every expectation is written out by hand.
//
//   node apex/test/hold.test.mjs
process.env.TZ = 'America/New_York';
import { loadTool, pageHtml, checks } from './harness.mjs';

const C = checks('hold');
const J = x => JSON.stringify(x);
const settle = (ms = 40) => new Promise(res => setTimeout(res, ms));
const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description', 'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC',
  'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code', 'IPT', 'Spares WBS', 'Quantity', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => q(o[h])).join(','))).join('\n');
const BUD = 'USAF O&M- Tessa Base Discretionary', AV = 'Air Vehicle (AV)';
const row = (pe, date, k) => ({ FY: 2027, 'CCaR No': 'K1', Title: 'Lark Repair', Budget: BUD, 'Plan Event': pe, Date: date, Amount: String(k * 1000), Alloc: 'Forecast', PMO: AV });
// four pulls of O&M in one day: the morning's, then three re-uploads while the data is cleaned up
const P1 = [row('Lot 1', '2027-01-10', 100)];                                   // 08:00
const P2 = [row('Lot 1', '2027-02-10', 100)];                                   // 10:00 Lot 1 moved a month later
const P3 = [row('Lot 1', '2027-03-10', 100), row('Lot 2', '2027-04-01', 50)];   // 12:00 later again, and a new plan event
const P4 = [row('Lot 1', '2027-03-10', 120), row('Lot 2', '2027-04-01', 50)];   // 14:00 an amount changed
const T = ['2026-12-04T13:00:00.000Z', '2026-12-04T15:00:00.000Z', '2026-12-04T17:00:00.000Z', '2026-12-04T19:00:00.000Z'];
const errs = t => t.errors.filter(e => !/^Not implemented: (Window's scrollTo\(\) method|HTMLInputElement\.prototype\.click|HTMLCanvasElement)/.test(String(e)));
const wait = async t => { for (let i = 0; i < 200 && !t.window.document.getElementById('uiMain'); i++) await settle(5); };

try {
  const A = loadTool({ html: pageHtml({}) }), W = A.window, doc = W.document, S = A.SP;
  await wait(A);
  const main = () => doc.getElementById('uiMain');
  const click = async el => { el.dispatchEvent(new W.MouseEvent('click', { bubbles: true })); await settle(); };
  const imp = async (rows, at) => { const r = S.applyImport(await S.parseFiles([{ name: 'om.csv', data: csv(rows) }], { now: at })); await settle(60); return r; };
  const view = async v => { await click(doc.querySelector('#uiNav [data-v="' + v + '"]')); return main(); };
  const prevAt = () => S.state.pulls.previous.om && S.state.pulls.previous.om.importedAt;
  const bar = () => [...main().querySelectorAll('#uiHold li')].map(li => [li.querySelector('.hlab').textContent, li.querySelector('.hwhat').textContent, [...li.querySelectorAll('button')].map(b => b.textContent)]);
  const msg = () => doc.querySelector('.msg') ? doc.querySelector('.msg').textContent : '';

  await imp(P1, T[0]); S.setSettings({ asOf: '2026-11' });
  await view('changes');
  C.eq('one pull: nothing to compare with yet, and only the pull loaded now can be held', J(bar()), J([['O&M', 'No earlier pull yet', ['Hold the pull loaded now']]]));

  await imp(P2, T[1]);
  C.eq('without a hold, each import compares with the pull it replaced (as before)', prevAt(), T[0]);
  await view('changes');
  C.eq('the bar names the pull compared with, and offers to hold it or the pull loaded now', J(bar()),
    J([['O&M', 'Comparing with the last pull, of 2026-12-04 08:00', ['Hold that pull', 'Hold the pull loaded now']]]));
  // hold the morning's pull (it is the earlier pull now)
  await click(main().querySelector('#uiHold button[data-act=hold][data-w=previous]'));
  C.chk('Hold that pull: it is held, the page says so, and the file has a change to save', !!S.holdOf('om') && /O&M: the pull of .* is held/.test(msg()) && S.isDirty(), msg());
  C.eq('the bar now says Held, and offers Release', J(bar().map(r => [r[0], r[1].replace(/, held .*/, ''), r[2]])), J([['O&M', 'Held: comparing with the pull of 2026-12-04 08:00', ['Release']]]));

  const r3 = await imp(P3, T[2]);
  C.eq('a later import keeps the held pull as the earlier one', prevAt(), T[0]);
  C.chk('… and its message says so', /What changed still compares O&M with the held pull/.test(r3.message) && !/O&M pull it replaces is kept/.test(r3.message), r3.message);
  await imp(P4, T[3]);
  C.eq('… and another', prevAt(), T[0]);
  await view('changes');
  C.eq('What changed: the held pull of 08:00 against the pull of 14:00', main().querySelector('section.chg[data-ap=om] h3').textContent, 'O&M: held pull of 2026-12-04 08:00 → pull of 2026-12-04 14:00');
  await view('charts');
  const card = () => main().querySelector('[data-ch=moved]');
  C.eq('What moved: since the held pull, against it, all day’s movement in it', J([card().querySelector('h3').textContent, /This pull against the held pull/.test(card().textContent),
    Number(card().querySelector('#uiMvLater').getAttribute('data-c')), Number(card().querySelector('#uiMvNew').getAttribute('data-c'))]),
    J(['What moved since the held pull ($M)', true, 10000000, 5000000]));   // Lot 1's $0.10M moved later; its +$0.02M is in place
  C.chk('… naming the two pulls by their time, both being of one day', /O&M: imported 2026-12-04 14:00, against 2026-12-04 08:00/.test(card().textContent), card().querySelector('.cardnote:not(.holdbar .cardnote)') && card().textContent.slice(0, 400));
  C.chk('… and the card carries the bar too', !!card().querySelector('#uiHoldC li.held button[data-act=release]'));

  // saved and opened again: the hold stays
  const html = S.savedHtml(), re = loadTool({ html }); await wait(re);
  C.chk('saved and opened again, the pull is still held', !!re.SP.holdOf('om') && re.SP.state.pulls.previous.om.importedAt === T[0]);
  re.close();
  // a view-only copy (Brad, 4 Dec 2026): What moved is there, against the held pull, but nothing can be held or released
  const vo = loadTool({ html: S.viewOnlyHtml('2026-12-04T20:00:00.000Z') }); await wait(vo);
  vo.window.document.querySelector('#uiNav [data-v="charts"]').dispatchEvent(new vo.window.MouseEvent('click', { bubbles: true })); await settle(60);
  const vc = vo.window.document.querySelector('[data-ch=moved]');
  C.eq('a view-only copy: What moved is there, as the keeper’s reads it', J(vc && [vc.querySelector('h3').textContent, Number(vc.querySelector('#uiMvLater').getAttribute('data-c')), Number(vc.querySelector('#uiMvNew').getAttribute('data-c'))]),
    J(['What moved since the held pull ($M)', 10000000, 5000000]));
  C.chk('… with no hold bar and no hold button, and holding or releasing is refused', !vo.window.document.querySelector('#uiHoldC, #uiHold, [data-act=hold], [data-act=release]') && !vo.SP.holdPull('om', 'current').ok && !vo.SP.releasePull('om').ok && !!vo.SP.holdOf('om'));
  C.eq('no script error in the view-only copy', J(errs(vo)), '[]');
  vo.close();
  // a plan whose holds are not in the shape this page reads is refused
  const keep = S.state.hold; S.state.hold = { om: { setAt: 5 } };
  const badHtml = S.savedHtml(); S.state.hold = keep;
  const bp = loadTool({ html: pageHtml({}) }); await wait(bp);
  const br = bp.SP.takePlan(badHtml, 'bad.html');
  C.chk('a plan whose held pulls are not in its shape is refused, saying why', !br.ok && /held pulls are not in the shape/.test(br.message), br.message);
  bp.close();

  // Hold the pull loaded now: it becomes the earlier pull, so nothing has moved against it yet
  await view('changes');
  await click(main().querySelector('#uiHold button[data-act=release]'));
  C.chk('Release: nothing held, and the earlier pull is as it was until the next import', !S.holdOf('om') && S.state.hold === undefined && prevAt() === T[0] && /released/.test(msg()));
  await click(main().querySelector('#uiHold button[data-act=hold][data-w=current]'));
  C.chk('Hold the pull loaded now: the 14:00 pull is the earlier pull, held', !!S.holdOf('om') && prevAt() === T[3]);
  await view('charts');
  C.eq('… and nothing has moved since it', J([Number(card().querySelector('#uiMvLater').getAttribute('data-c')), Number(card().querySelector('#uiMvNew').getAttribute('data-c'))]), J([0, 0]));
  // released, the next import compares with the pull it replaced again
  await view('changes');
  await click(main().querySelector('#uiHold button[data-act=release]'));
  await imp(P1, '2026-12-04T21:00:00.000Z');
  C.eq('released: the next import replaces the earlier pull, as before', prevAt(), T[3]);
  C.chk('holding a pull of an appropriation with none is refused', !S.holdPull('ff', 'current').ok && !S.releasePull('ff').ok);
  C.eq('no script error on the page', J(errs(A)), '[]');
  A.close();
} catch (e) { C.chk('the test ran to its end', false, e && e.stack); }
C.done();
