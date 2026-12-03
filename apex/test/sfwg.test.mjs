// SFWG mode (CONTRACT §70). Brad, 3 Dec 2026: "an SFWG mode for the dashboard ... the unfunded portion we just knocked out is part
// of it" and "a better way to see all funded requirements listed to be reviewed and discussed in this group setting"; from the
// mock-up: grouped by PMO, a Discussed tick and a note saved in the file, Discretionary only, one appropriation and year at a
// time, not in a view-only copy. Invented data; every figure below is written out by hand from the rows.
//
//   node apex/test/sfwg.test.mjs
process.env.TZ = 'America/New_York';
import { loadTool, pageHtml, checks } from './harness.mjs';

const C = checks('sfwg');
const J = x => JSON.stringify(x);
const settle = (ms = 40) => new Promise(res => setTimeout(res, ms));
const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description', 'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC',
  'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code', 'IPT', 'Spares WBS', 'Quantity', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];   // CONTRACT §2, restated
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => q(o[h])).join(','))).join('\n');
const NA = 'Not Allocated', EX = 'Actual Execution is allocated', AV = 'Air Vehicle (AV)', PP = 'Propulsion (PP)';
const B = { usaf: 'USAF O&M- Tessa Base Discretionary', ang: 'USAF ANG O&M Tessa', stovl: 'USN STOVL O&M Tessa', cv: 'USN CV O&M Tessa', mUsaf: 'USAF O&M- Tessa Base Mandatory' };
const row = (FY, ccar, Title, Budget, pe, Date, Amount, Alloc, PMO) => ({ FY, 'CCaR No': ccar, Title, Budget, 'Plan Event': pe, Date, Amount, Alloc, PMO });
// THE PULL, O&M, Data through Oct 2026 (execution year FY2027), $K:
//   FY2027
//   K1 Alpha Bundle   AV  USAF Discretionary 5,000, Oct 2026, Actual Execution (awarded)
//                         STOVL Discretionary  2,000, Jan 2027, not awarded
//                         USAF Mandatory       9,000, Feb 2027  <- Mandatory: not on the funded list
//   K2 Bravo Kit      AV  ANG Discretionary    1,500, 15 Oct 2026, not awarded  -> Late (Oct 2026 is the Data through month)
//   K3 Charlie Pool   PP  USAF Discretionary  12,000, Mar 2027; USN CV Discretionary 3,000, Mar 2027
//   K4 Delta Lift     PP  USAF Mandatory       4,000  <- Mandatory only: not listed at all
//   FY2028
//   K5 Echo Spares    AV  USAF Discretionary   1,000, Nov 2027
// The funded list, O&M FY2027, Discretionary, grouped by PMO (AV before PP, the spend plan's PMO order), largest first:
//   AV  USAF 5,000 ANG 1,500 STOVL 2,000 = 8,500; Awarded 5,000; Still to award 3,500
//     1 Alpha Bundle   USAF 5,000 STOVL 2,000 = 7,000; Awarded 5,000; Still 2,000; Next Jan 2027; On track
//     2 Bravo Kit      ANG 1,500 = 1,500; Awarded 0; Still 1,500; Next Oct 2026; Late
//   PP  USAF 12,000 USN CV 3,000 = 15,000; Awarded 0; Still 15,000
//     3 Charlie Pool   USAF 12,000 USN CV 3,000 = 15,000; Next Mar 2027; On track
//   Total 23,500; Awarded 5,000; Still to award 18,500; 3 requirements; 1 late
const K = k => String(k * 1000);
const OM = [row(2027, 'K1', 'Alpha Bundle', B.usaf, 'Base year award', '2026-10-05', K(5000), EX, AV), row(2027, 'K1', 'Alpha Bundle', B.stovl, 'STOVL option', '2027-01-10', K(2000), NA, AV),
  row(2027, 'K1', 'Alpha Bundle', B.mUsaf, 'Mandatory part', '2027-02-10', K(9000), NA, AV),
  row(2027, 'K2', 'Bravo Kit', B.ang, 'ANG kit buy', '2026-10-15', K(1500), NA, AV),
  row(2027, 'K3', 'Charlie Pool', B.usaf, 'Pool award', '2027-03-01', K(12000), NA, PP), row(2027, 'K3', 'Charlie Pool', B.cv, 'Pool award', '2027-03-01', K(3000), NA, PP),
  row(2027, 'K4', 'Delta Lift', B.mUsaf, 'Lift', '2027-04-01', K(4000), NA, PP),
  row(2028, 'K5', 'Echo Spares', B.usaf, 'Spares', '2027-11-01', K(1000), NA, AV)];
// THE UFR TRACKER, O&M FY2027: Foxtrot Gap, AV, USAF $600K; Golf Gap, PP, USN CV $250K. The Mandatory switch is off, so Rack & Stack's
// total is $850K.
const tl = (rank, title, pmo, ccar, c) => ({ ap: 'om', fy: 2027, sheet: 'O&M', row: 9 + rank, rank: String(rank), title, pmo, ccar, cents: c.map(x => x * 100000), total: c.reduce((a, b) => a + b, 0) * 100000, status: 'Unfunded', exec: '', sfcb: '' });
const TRK = { ok: true, fy: 2027, name: 'UFR FY27.xlsx', unit: 1000, tabs: [], notes: [], ignored: [], lines: [tl(1, 'Foxtrot Gap', 'AV', 'K9', [600, 0, 0, 0, 0, 0, 0]), tl(2, 'Golf Gap', 'PP', 'K8', [0, 0, 0, 0, 0, 250, 0])] };
const NOW = '2026-11-09T12:00:00.000Z';
const errs = t => t.errors.filter(e => !/^Not implemented: (Window's scrollTo\(\) method|HTMLInputElement\.prototype\.click|HTMLCanvasElement)/.test(String(e)));
const wait = async T => { for (let i = 0; i < 200 && !T.window.document.getElementById('uiMain'); i++) await settle(5); };

try {
  const A = loadTool({ html: pageHtml({}) }), Wd = A.window, doc = Wd.document, S = A.SP;
  await wait(A);
  const main = () => doc.getElementById('uiMain');
  const click = async el => { el.dispatchEvent(new Wd.MouseEvent('click', { bubbles: true })); await settle(); };
  const change = async (el, v) => { if (v !== undefined) { if (el.type === 'checkbox') el.checked = v; else el.value = v; } el.dispatchEvent(new Wd.Event('change', { bubbles: true })); await settle(); };
  S.applyImport(await S.parseFiles([{ name: 'om.csv', data: csv(OM) }], { now: NOW }));
  S.setSettings({ asOf: '2026-10' });
  S.setUfr(TRK, '2026-11-10T12:00:00.000Z');
  await settle(60);

  // ---- the engine: each requirement's money by service adds to its Planned
  const M = Wd.eval('ui_model()'), R = S.requirementsOf(M);
  C.chk('every requirement’s money by service adds to its Planned', R.length > 0 && R.every(r => Array.isArray(r.svc) && r.svc.length === 7 && r.svc.reduce((a, b) => a + b, 0) === r.planned));
  C.eq('Alpha Bundle by service, both lanes (the requirement list itself is unchanged): USAF 14,000 (5,000 + 9,000 Mandatory), STOVL 2,000',
    J(R.find(r => r.ccar === 'K1').svc), J([1400000000, 0, 0, 0, 0, 0, 0].map((x, i) => i === 3 ? 200000000 : x)));

  await click(doc.querySelector('#uiNav [data-v="summary"]'));
  const navSf = doc.querySelector('#uiNav [data-v="sfwg"]');
  C.chk('the left menu offers SFWG', !!navSf && navSf.textContent === 'SFWG');
  await click(navSf);
  const shell = doc.getElementById('uiShell');
  C.chk('SFWG mode: its head, Exit SFWG mode, and the left menu folded away', !!main().querySelector('#uiSfHead') && !!main().querySelector('[data-act=sfwg][data-v=off]') && shell.classList.contains('rsfold'));
  C.eq('one appropriation and year: O&M (the only one with money or lines), FY2027 (the execution year) of FY2027 and FY2028; two tabs, Funded chosen',
    J([[...main().querySelectorAll('[data-act=sfap]')].map(b => [b.textContent, b.getAttribute('aria-pressed')]), [...main().querySelectorAll('select[data-act=sffy] option')].map(o => [o.textContent, o.selected]),
      [...main().querySelectorAll('[data-act=sftab]')].map(b => [b.textContent, b.getAttribute('aria-pressed')])]),
    J([[['O&M', 'true']], [['FY2027', true], ['FY2028', false]], [['Funded requirements', 'true'], ['Unfunded · Rack & Stack', 'false']]]));
  const tiles = () => [...main().querySelectorAll('#uiSfStrip .rsc')].map(x => [x.querySelector('.rsl').textContent, x.querySelector('.rsv').textContent, x.querySelector('.rss').textContent]);
  C.eq('the strip: in the spend plan (Discretionary), Awarded, Still to award, Late and the unfunded total', J(tiles()), J([
    ['O&M FY2027 · in the spend plan', '$23,500K', 'Discretionary, 3 requirements'], ['Awarded', '$5,000K', 'marked Actual Execution in CCaR'],
    ['Still to award', '$18,500K', 'in the spend plan, not yet awarded'], ['Late', '1 requirement', 'a month to award at Oct-2026 or earlier'], ['Unfunded · Rack & Stack', '$850K', 'the other tab']]));
  const heads = () => [...main().querySelectorAll('#uiSfT thead tr.hd th')].map(x => x.textContent);
  C.eq('the columns: #, the requirement, each service, Total, Awarded, Still to award, Next award, Status, Discussed', J(heads()),
    J(['#', 'Requirement · CCaR record', 'USAF', 'ANG', 'AFRC', 'STOVL', 'USMC CV', 'USN CV', 'Total ($K)', 'Awarded', 'Still to award', 'Next award', 'Status', 'Discussed']));
  const body = () => [...main().querySelectorAll('#uiSfT tbody tr')].filter(tr => !tr.classList.contains('sfdet')).map(tr => [...tr.children].map(c => c.querySelector('input') ? (c.querySelector('input').checked ? '☑' : '☐') : [...c.childNodes].map(x => x.textContent).join(' ').replace(/\s+/g, ' ').trim()));
  C.eq('grouped by PMO, AV then PP, largest first; Discretionary only (Alpha’s Mandatory 9,000 and Delta Lift are not on it); each PMO’s sums and the total', J(body()), J([
    ['▾ Air Vehicle (AV) 2 requirements', '5,000', '1,500', '-', '2,000', '-', '-', '8,500', '5,000', '3,500', ''],
    ['1', '▸ Alpha Bundle K1', '5,000', '-', '-', '2,000', '-', '-', '7,000', '5,000', '2,000', 'Jan 2027', 'On track', '☐'],
    ['2', '▸ Bravo Kit K2', '-', '1,500', '-', '-', '-', '-', '1,500', '-', '1,500', 'Oct 2026', 'Late', '☐'],
    ['▾ Propulsion (PP) 1 requirement', '12,000', '-', '-', '-', '-', '3,000', '15,000', '-', '15,000', ''],
    ['3', '▸ Charlie Pool K3', '12,000', '-', '-', '-', '-', '3,000', '15,000', '-', '15,000', 'Mar 2027', 'On track', '☐'],
    ['Total, O&M FY2027 · 3 requirements', '17,000', '1,500', '-', '2,000', '-', '3,000', '23,500', '5,000', '18,500', '']]));
  C.chk('… and no requirement on it carries Mandatory money', !/Delta Lift|Mandatory part/.test(main().querySelector('#uiSfT').textContent));

  // ---- a requirement opened: its plan events (Discretionary) and its note
  const reqBtn = t => [...main().querySelectorAll('#uiSfT [data-act=sfopen]')].find(b => b.textContent.includes(t));
  await click(reqBtn('Alpha Bundle'));
  const det = () => main().querySelector('#uiSfT tr.sfdet');
  C.eq('opened, Alpha Bundle lists its Discretionary plan events, in date order, with month, amount and whether awarded',
    J([...det().querySelectorAll('.sfpes li')].map(li => [...li.children].map(x => x.textContent))),
    J([['Base year award', 'Oct 2026', '$5,000K', 'awarded'], ['STOVL option', 'Jan 2027', '$2,000K', 'not yet awarded']]));
  C.chk('… and the button says it is open', reqBtn('Alpha Bundle').getAttribute('aria-expanded') === 'true');
  // the note
  const wasDirty = S.isDirty && S.isDirty();
  await change(det().querySelector('textarea[data-act=sfnote]'), '  Group agreed: award on time. ');
  const key1 = R.find(r => r.ccar === 'K1').key;
  C.eq('a note typed is kept, by the requirement’s key, its ends trimmed', J(S.state.sfwg.note[key1].t), J('Group agreed: award on time.'));
  C.chk('… the page has unsaved work, and the message says to Save', S.isDirty() && /Note on “Alpha Bundle” kept\. Save to keep it/.test(doc.getElementById('uiMsg').textContent), doc.getElementById('uiMsg').textContent + ' was dirty ' + wasDirty);
  C.chk('… and the row says it has a note', /note/.test([...main().querySelectorAll('#uiSfT tr.sfreq')].find(tr => tr.textContent.includes('Alpha')).querySelector('.sfcc').textContent));
  await change(det().querySelector('textarea[data-act=sfnote]'), 'x'.repeat(2001));
  C.chk('a note over 2,000 characters is refused, saying why, and the note kept is the one before', /was not kept: a note is at most 2000 characters/.test(doc.getElementById('uiMsg').textContent) && S.state.sfwg.note[key1].t === 'Group agreed: award on time.');

  // ---- Discussed
  const chk = t => [...main().querySelectorAll('#uiSfT tr.sfreq')].find(tr => tr.textContent.includes(t)).querySelector('input[data-act=sfdone]');
  await change(chk('Alpha Bundle'), true);
  C.chk('ticked Discussed: kept by the requirement’s key, and “1 of 3 discussed”', !!S.state.sfwg.done[key1] && main().querySelector('#uiSfCount').textContent === '1 of 3 discussed' && chk('Alpha Bundle').checked);
  await change(main().querySelector('select[data-act=sfshow]'), 'todo');
  C.eq('Show “Not yet discussed”: Alpha Bundle is left out, and AV says how many are shown', J(body().map(r => r[1] === undefined ? r[0] : r[0] + ' ' + r[1])),
    J(['▾ Air Vehicle (AV) 2 requirements, 1 shown 5,000', '1 ▸ Bravo Kit K2', '▾ Propulsion (PP) 1 requirement 12,000', '2 ▸ Charlie Pool K3', 'Total, O&M FY2027 · 3 requirements 17,000']));
  C.eq('… and the strip and the PMO sums are still the whole list', J(tiles()[0][1]), J('$23,500K'));
  await change(main().querySelector('select[data-act=sfshow]'), 'late');
  C.eq('Show “Late only”: Bravo Kit alone', J(body().filter(r => /^\d+$/.test(r[0])).map(r => r[1])), J(['▸ Bravo Kit K2']));
  await change(main().querySelector('select[data-act=sfshow]'), '');
  await change(main().querySelector('select[data-act=sfsort]'), 'late');
  C.eq('Sort “Late first”: Bravo Kit above Alpha Bundle within AV', J(body().filter(r => /^\d+$/.test(r[0])).map(r => r[1].replace(/^▸ |^▾ /, ''))), J(['Bravo Kit K2', 'Alpha Bundle K1 · note', 'Charlie Pool K3']));
  await change(main().querySelector('select[data-act=sfsort]'), 'next');
  C.eq('Sort “Next award”: Bravo Kit (Oct 2026), Alpha Bundle (Jan 2027); PP alone', J(body().filter(r => /^\d+$/.test(r[0])).map(r => r[1].replace(/^▸ |^▾ /, ''))), J(['Bravo Kit K2', 'Alpha Bundle K1 · note', 'Charlie Pool K3']));
  await change(main().querySelector('select[data-act=sfsort]'), 'big');
  // a PMO folded
  await click(main().querySelector('[data-act=sfpmo]'));
  C.eq('AV folded: its sums stay, its requirements are hidden, and the numbers run on', J(body().map(r => r[0])), J(['▸ Air Vehicle (AV) 2 requirements', '▾ Propulsion (PP) 1 requirement', '3', 'Total, O&M FY2027 · 3 requirements']));
  await click(main().querySelector('[data-act=sfpmo]'));
  // the other year
  await change(main().querySelector('select[data-act=sffy]'), '2028');
  C.eq('FY2028: Echo Spares alone, under AV', J(body().map(r => r[0] + (r[1] && /^\d/.test(r[0]) ? ' ' + r[1] : ''))), J(['▾ Air Vehicle (AV) 1 requirement', '1 ▸ Echo Spares K5', 'Total, O&M FY2028 · 1 requirement']));
  C.eq('… its strip: $1,000K, and no unfunded line that year', J([tiles()[0][1], tiles()[4][1]]), J(['$1,000K', '$0K']));
  await change(main().querySelector('select[data-act=sffy]'), '2027');

  // ---- the Unfunded tab: Rack & Stack for the same appropriation and year, inside the mode
  await click(main().querySelector('[data-act=sftab][data-v=ufr]'));
  C.chk('the Unfunded tab is Rack & Stack for O&M FY2027, inside the mode: no Back, no own appropriation picker, the menu still folded',
    !!main().querySelector('#uiSfHead') && !!main().querySelector('#uiRsT') && !main().querySelector('.rsback') && !main().querySelector('[data-act=rsap]') && !main().querySelector('[data-act=rsfy]') && shell.classList.contains('rsfold'));
  const rsNames = () => [...main().querySelectorAll('#uiRsT tbody tr.rsrow .rsnmt')].map(x => x.textContent);
  C.eq('… its lines in rank order', J(rsNames()), J(['Foxtrot Gap', 'Golf Gap']));
  C.chk('… a name does not leave the mode (no button to the full list)', !main().querySelector('#uiRsT [data-act=rsopen]'));
  await click([...main().querySelectorAll('#uiRsT [data-act=rsmv][data-to=down]')][0]);
  C.eq('a line moved down here is the ranking: Golf Gap is first', J(rsNames()), J(['Golf Gap', 'Foxtrot Gap']));
  C.chk('… the move is lit, and SFWG mode is still on its Unfunded tab', /was #1 → #2/.test(main().querySelector('#uiRsT').textContent) && main().querySelector('[data-act=sftab][data-v=ufr]').getAttribute('aria-pressed') === 'true');
  await click(main().querySelector('#uiRsAdd'));
  const ed = main().querySelector('.ufred');
  C.chk('＋ Add a line opens the form for O&M FY2027', !!ed && /O&M/.test(ed.querySelector('select[data-f=ap] option:checked') ? ed.querySelector('select[data-f=ap] option:checked').textContent : 'O&M') && !!main().querySelector('#uiSfHead'));
  await click(main().querySelector('[data-act=ufredcancel]') || main().querySelector('[data-act=sftab][data-v=funded]'));
  await click(main().querySelector('[data-act=sftab][data-v=funded]'));
  C.chk('back on the Funded tab, the tick is still there', chk('Alpha Bundle').checked);

  // ---- leaving: Exit SFWG mode goes back to the view it came from, the menu unfolded
  await click(main().querySelector('[data-act=sfwg][data-v=off]'));
  C.chk('Exit SFWG mode goes back to the Summary, with the left menu', !main().querySelector('#uiSfHead') && !shell.classList.contains('rsfold') && doc.querySelector('#uiNav [data-v=summary]').getAttribute('aria-pressed') === 'true');
  // the spend plan is not changed by any of it
  const sumTxt = () => main().textContent.replace(/\s+/g, ' ');
  const s0 = sumTxt();
  await click(doc.querySelector('#uiNav [data-v="sfwg"]')); await click(main().querySelector('[data-act=sfwg][data-v=off]'));
  C.chk('the Summary reads the same after the mode', sumTxt() === s0);

  // ---- saved, opened again, taken by Import from last version, and kept out of a view-only copy
  const html = S.savedHtml(), re = loadTool({ html });
  await wait(re);
  C.eq('saved and opened again, the tick and the note are as they were', J(re.SP.state.sfwg), J(S.state.sfwg));
  re.close();
  const nw = loadTool({ html: pageHtml({}) }); await wait(nw);
  const tk = nw.SP.takeSettings(html, 'APEX last.html');
  C.chk('Import from last version brings them, and says so', tk.ok && /the SFWG’s marks \(1 Discussed tick, 1 note\)/.test(tk.message), tk.message);
  C.eq('… every one of them', J(nw.SP.state.sfwg), J(S.state.sfwg));
  nw.close();
  const vo = loadTool({ html: S.viewOnlyHtml('2026-12-03T13:00:00.000Z') }); await wait(vo);
  C.chk('a view-only copy has no SFWG in its menu, and carries no ticks or notes', !vo.window.document.querySelector('#uiNav [data-v="sfwg"]') && vo.SP.state.sfwg === undefined);
  C.chk('… and its store refuses a tick', vo.SP.sfwgSetDiscussed(key1, true) === false && !vo.SP.sfwgSetNote(key1, 'x').ok);
  vo.close();
  // a file whose marks are not in the shape this page reads is refused
  const keep = S.state.sfwg; S.state.sfwg = { done: { a: 5 } };
  const badHtml = S.savedHtml(); S.state.sfwg = keep;
  const bp = loadTool({ html: pageHtml({}) }); await wait(bp);
  const br = bp.SP.takePlan(badHtml, 'bad.html');
  C.chk('a plan whose SFWG marks are not marks is refused, saying why', !br.ok && /SFWG ticks and notes are not in the shape/.test(br.message), br.message);
  bp.close();
  // Clear the ticks: the notes stay
  await click(doc.querySelector('#uiNav [data-v="sfwg"]'));
  Wd.confirm = () => true;
  await click(main().querySelector('[data-act=sfclear]'));
  C.chk('Clear the ticks takes the tick off O&M FY2027 and leaves the note', !(S.state.sfwg.done || {})[key1] && S.state.sfwg.note[key1].t === 'Group agreed: award on time.' && main().querySelector('#uiSfCount').textContent === '0 of 3 discussed');
  // a note cleared, with no tick left, removes the marks from the plan entirely
  await click(reqBtn('Alpha Bundle'));
  await change(det().querySelector('textarea[data-act=sfnote]'), '   ');
  C.chk('a note cleared to blank is taken off, and with nothing left the plan holds no SFWG marks', S.state.sfwg === undefined);

  C.eq('no script error on the page', J(errs(A)), '[]');
  A.close();
} catch (err) {
  console.error(err);
  C.chk('the test ran to its end', false, (err && err.message) || String(err));
}
C.done();
