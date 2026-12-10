// SFWG mode's funded ranking (CONTRACT §89). Brad, 10 Dec 2026: "For SFWG, can we also add in the ability to rack and stack funded
// priorities to what we already have"; asked how: "One overall ranking." (one list, every PMO together), "No." (shown nowhere outside
// SFWG mode) and "Keep it separate. I only want to be able to rank the funded items." Invented data; every figure below is written
// out by hand from the rows.
//
//   node apex/test/sfwg-rank.test.mjs
process.env.TZ = 'America/New_York';
import { loadTool, pageHtml, checks } from './harness.mjs';

const C = checks('sfwg-rank');
const J = x => JSON.stringify(x);
const settle = (ms = 40) => new Promise(res => setTimeout(res, ms));
const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description', 'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC',
  'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code', 'IPT', 'Spares WBS', 'Quantity', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];   // CONTRACT §2, restated
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => q(o[h])).join(','))).join('\n');
const NA = 'Not Allocated', EX = 'Actual Execution is allocated', AV = 'Air Vehicle (AV)', PP = 'Propulsion (PP)';
const B = { usaf: 'USAF O&M- Tessa Base Discretionary', ang: 'USAF ANG O&M Tessa', stovl: 'USN STOVL O&M Tessa', cv: 'USN CV O&M Tessa', mUsaf: 'USAF O&M- Tessa Base Mandatory' };
const row = (FY, ccar, Title, Budget, pe, Date, Amount, Alloc, PMO) => ({ FY, 'CCaR No': ccar, Title, Budget, 'Plan Event': pe, Date, Amount, Alloc, PMO });
const K = k => String(k * 1000);
// THE PULL, O&M, Data through Oct 2026 (execution year FY2027), $K:
//   FY2027  K1 Alpha Bundle  AV  USAF Disc 5,000 (Oct 2026, awarded) + STOVL Disc 2,000 (Jan 2027) = 7,000; USAF Mandatory 9,000 (not funded here)
//           K2 Bravo Kit     AV  ANG Disc 1,500 (15 Oct 2026, not awarded: Late)                   = 1,500
//           K3 Charlie Pool  PP  USAF Disc 12,000 + USN CV Disc 3,000 (Mar 2027)                    = 15,000
//           K4 Delta Lift    PP  USAF Mandatory 4,000 only: not on the funded list
//   FY2028  K5 Echo Spares   AV  USAF Disc 1,000
// Ranked 1–N, never moved: largest first, every PMO together: 1 Charlie Pool 15,000 (Running 15,000), 2 Alpha Bundle 7,000
// (22,000), 3 Bravo Kit 1,500 (23,500).
const OM = [row(2027, 'K1', 'Alpha Bundle', B.usaf, 'Base year award', '2026-10-05', K(5000), EX, AV), row(2027, 'K1', 'Alpha Bundle', B.stovl, 'STOVL option', '2027-01-10', K(2000), NA, AV),
  row(2027, 'K1', 'Alpha Bundle', B.mUsaf, 'Mandatory part', '2027-02-10', K(9000), NA, AV),
  row(2027, 'K2', 'Bravo Kit', B.ang, 'ANG kit buy', '2026-10-15', K(1500), NA, AV),
  row(2027, 'K3', 'Charlie Pool', B.usaf, 'Pool award', '2027-03-01', K(12000), NA, PP), row(2027, 'K3', 'Charlie Pool', B.cv, 'Pool award', '2027-03-01', K(3000), NA, PP),
  row(2027, 'K4', 'Delta Lift', B.mUsaf, 'Lift', '2027-04-01', K(4000), NA, PP),
  row(2028, 'K5', 'Echo Spares', B.usaf, 'Spares', '2027-11-01', K(1000), NA, AV)];
// THE UFR TRACKER, O&M FY2027: Foxtrot Gap, AV, USAF $600K; Golf Gap, PP, USN CV $250K (Rack & Stack's own list, not touched here)
const tl = (rank, title, pmo, ccar, c) => ({ ap: 'om', fy: 2027, sheet: 'O&M', row: 9 + rank, rank: String(rank), title, pmo, ccar, cents: c.map(x => x * 100000), total: c.reduce((a, b) => a + b, 0) * 100000, status: 'Unfunded', exec: '', sfcb: '' });
const TRK = { ok: true, fy: 2027, name: 'UFR FY27.xlsx', unit: 1000, tabs: [], notes: [], ignored: [], lines: [tl(1, 'Foxtrot Gap', 'AV', 'K9', [600, 0, 0, 0, 0, 0, 0]), tl(2, 'Golf Gap', 'PP', 'K8', [0, 0, 0, 0, 0, 250, 0])] };
const NOW = '2026-11-09T12:00:00.000Z';
const errs = t => t.errors.filter(e => !/^Not implemented: (Window's scrollTo\(\) method|HTMLInputElement\.prototype\.click|HTMLCanvasElement)/.test(String(e)));
const wait = async T => { for (let i = 0; i < 200 && !T.window.document.getElementById('uiMain'); i++) await settle(5); };

try {
  const A = loadTool({ html: pageHtml({}) }), Wd = A.window, doc = Wd.document, S = A.SP;
  await wait(A);
  const main = () => doc.getElementById('uiMain');
  const msg = () => doc.getElementById('uiMsg').textContent;
  const click = async el => { if (!el) throw new Error('nothing to press'); el.dispatchEvent(new Wd.MouseEvent('click', { bubbles: true })); await settle(); };
  const change = async (el, v) => { if (!el) throw new Error('no such box'); if (v !== undefined) { if (el.type === 'checkbox') el.checked = v; else el.value = v; } el.dispatchEvent(new Wd.Event('change', { bubbles: true })); await settle(); };
  S.applyImport(await S.parseFiles([{ name: 'om.csv', data: csv(OM) }], { now: NOW }));
  S.setSettings({ asOf: '2026-10' });
  S.setUfr(TRK, '2026-11-10T12:00:00.000Z');
  await settle(60);
  const R = S.requirementsOf(Wd.eval('ui_model()')), key = c => { const r = R.find(x => x.ccar === c && String(x.fy) === (c === 'K5' ? '2028' : '2027')); if (!r) throw new Error('no requirement ' + c); return r.key; };
  const kA = key('K1'), kB = key('K2'), kC = key('K3'), GK = 'om|2027';
  // what nothing here may change: the Summary as drawn, the model's summary and the requirements' figures, and Rack & Stack's ranking
  await click(doc.querySelector('#uiNav [data-v="summary"]'));
  const sumTxt = () => main().textContent.replace(/\s+/g, ' ');
  const figs = () => J([Wd.eval('ui_model()').summary, S.requirementsOf(Wd.eval('ui_model()')).map(r => [r.key, r.planned, r.awarded, r.svc])]);
  const s0 = sumTxt(), f0 = figs();
  C.chk('the Summary was read (it holds the plan’s figures)', /23,500|28,500|36,500/.test(s0.replace(/\$|K|M/g, '')) || s0.length > 500, s0.slice(0, 120));

  await click(doc.querySelector('#uiNav [data-v="sfwg"]'));
  const by = () => [...main().querySelectorAll('[data-act=sfby]')].map(b => [b.textContent, b.getAttribute('aria-pressed')]);
  C.eq('the Funded tab offers By PMO (chosen) and Ranked 1–N', J(by()), J([['By PMO', 'true'], ['Ranked 1–N', 'false']]));
  await click(main().querySelector('[data-act=sfby][data-v=rank]'));
  C.eq('pressed, Ranked 1–N is chosen', J(by()), J([['By PMO', 'false'], ['Ranked 1–N', 'true']]));
  C.chk('… Sort is not offered (the order is the ranking); Show still is', !main().querySelector('select[data-act=sfsort]') && !!main().querySelector('select[data-act=sfshow]'));
  const heads = () => [...main().querySelectorAll('#uiSfT thead tr.hd th')].map(x => x.textContent);
  C.eq('the columns: Rank, the requirement, PMO, each service, Total, Running, Awarded, Still to award, Next award, Status, Discussed', J(heads()),
    J(['Rank', 'Requirement · CCaR record', 'PMO', 'USAF', 'ANG', 'AFRC', 'STOVL', 'USMC CV', 'USN CV', 'Total ($K)', 'Running ($K)', 'Awarded', 'Still to award', 'Next award', 'Status', 'Discussed']));
  const rowsOf = () => [...main().querySelectorAll('#uiSfT tbody tr.sfreq')].map(tr => {
    const c = [...tr.children];
    return [c[0].querySelector('input[data-act=sfrank]').value, c[1].querySelector('[data-act=sfopen]').textContent.replace(/^[▸▾] /, ''), c[2].textContent].concat(c.slice(3, 15).map(x => x.textContent));
  });
  C.eq('never moved: one list, every PMO together, largest first, with each one’s figures and the Running total', J(rowsOf()), J([
    ['1', 'Charlie Pool', 'PP', '12,000', '-', '-', '-', '-', '3,000', '15,000', '15,000', '-', '15,000', 'Mar 2027', 'On track'],
    ['2', 'Alpha Bundle', 'AV', '5,000', '-', '-', '2,000', '-', '-', '7,000', '22,000', '5,000', '2,000', 'Jan 2027', 'On track'],
    ['3', 'Bravo Kit', 'AV', '-', '1,500', '-', '-', '-', '-', '1,500', '23,500', '-', '1,500', 'Oct 2026', 'Late']]));
  const tot = () => [...main().querySelector('#uiSfT tr.utotal').children].map(x => x.textContent);
  C.eq('… and its total row', J(tot()), J(['Total, O&M FY2027 · 3 requirements', '17,000', '1,500', '-', '2,000', '-', '3,000', '23,500', '', '5,000', '18,500', '']));
  C.chk('… it says it is not yet ranked, and looking ranked nothing', /Not yet ranked: largest first/.test(main().querySelector('#uiSfRk').textContent) && S.state.sfwg === undefined && !main().querySelector('[data-act=sfrkoff]'));
  const names = () => rowsOf().map(r => r[1]);
  const mv = (t, w) => [...main().querySelectorAll('#uiSfT tr.sfreq')].find(tr => tr.textContent.includes(t)).querySelector('[data-act=sfmv][data-to=' + w + ']');
  const rk = t => [...main().querySelectorAll('#uiSfT tr.sfreq')].find(tr => tr.textContent.includes(t)).querySelector('input[data-act=sfrank]');
  C.chk('the first line’s ▲ and Top, and the last line’s ▼, are off', mv('Charlie', 'up').disabled && mv('Charlie', 'top').disabled && mv('Bravo', 'down').disabled && !mv('Bravo', 'up').disabled);

  // ---- moves
  await click(mv('Bravo', 'top'));
  C.eq('Top on Bravo Kit: Bravo, Charlie, Alpha', J(names()), J(['Bravo Kit', 'Charlie Pool', 'Alpha Bundle']));
  C.eq('… the ranking is the SFWG’s, every requirement in it, kept by the requirements’ keys', J(S.state.sfwg && S.state.sfwg.rank), J({ [GK]: [kB, kC, kA] }));
  C.chk('… the move is lit “was #3 → #1”, the page has unsaved work, and the message says to Save', /was #3 → #1/.test(main().querySelector('#uiSfT tr.rsmoved').textContent) && S.isDirty() && /“Bravo Kit” is rank 1 of 3 among the funded requirements\. Save to keep/.test(msg()), msg());
  C.eq('… Running follows the new order: 1,500, 16,500, 23,500', J(rowsOf().map(r => r[10])), J(['1,500', '16,500', '23,500']));
  C.chk('… and the bar says the list is in the SFWG’s ranking, with Back to largest first', /In the SFWG’s ranking/.test(main().querySelector('#uiSfRk').textContent) && !!main().querySelector('[data-act=sfrkoff]'));
  await click(mv('Bravo', 'down'));
  C.eq('▼ on Bravo Kit: Charlie, Bravo, Alpha', J(names()), J(['Charlie Pool', 'Bravo Kit', 'Alpha Bundle']));
  await click(mv('Alpha', 'up'));
  C.eq('▲ on Alpha Bundle: Charlie, Alpha, Bravo', J(names()), J(['Charlie Pool', 'Alpha Bundle', 'Bravo Kit']));
  await change(rk('Charlie'), '3');
  C.eq('rank 3 typed on Charlie Pool: Alpha, Bravo, Charlie', J(names()), J(['Alpha Bundle', 'Bravo Kit', 'Charlie Pool']));
  await change(rk('Charlie'), '1');
  await change(rk('Alpha'), '9');
  C.chk('rank 9 typed on Alpha Bundle: last, and the message says 9 is outside 1 to 3', J(names()) === J(['Charlie Pool', 'Bravo Kit', 'Alpha Bundle']) && /9 is outside 1 to 3/.test(msg()), J(names()) + ' ' + msg());
  const before = J(S.state.sfwg.rank);
  await change(rk('Alpha'), '');
  C.chk('a rank left blank moves nothing, and says so', J(S.state.sfwg.rank) === before && /stays at 3/.test(msg()), msg());
  // the drag: Charlie Pool by its name, dropped on the lower half of Bravo Kit's row
  const trOf = t => [...main().querySelectorAll('#uiSfT tr.sfreq')].find(tr => tr.textContent.includes(t));
  trOf('Charlie').querySelector('th.lab').dispatchEvent(new Wd.MouseEvent('mousedown', { bubbles: true }));
  trOf('Charlie').dispatchEvent(new Wd.MouseEvent('dragstart', { bubbles: true }));
  trOf('Bravo').dispatchEvent(new Wd.MouseEvent('drop', { bubbles: true, cancelable: true, clientY: 10 }));
  await settle();
  C.eq('dragged by its name below Bravo Kit, Charlie Pool is second', J(names()), J(['Bravo Kit', 'Charlie Pool', 'Alpha Bundle']));
  // Alt with the up or down arrow on a name
  const alt = async (t, key) => { trOf(t).querySelector('[data-act=sfopen]').dispatchEvent(new Wd.KeyboardEvent('keydown', { key, altKey: true, bubbles: true, cancelable: true })); await settle(); };
  await alt('Charlie', 'ArrowUp');
  C.eq('Alt with the up arrow on Charlie Pool moves it up one', J(names()), J(['Charlie Pool', 'Bravo Kit', 'Alpha Bundle']));
  await alt('Bravo', 'ArrowDown');
  C.eq('Alt with the down arrow on Bravo Kit moves it down one', J(names()), J(['Charlie Pool', 'Alpha Bundle', 'Bravo Kit']));
  C.eq('the ranking kept: Charlie, Alpha, Bravo', J(S.state.sfwg.rank[GK]), J([kC, kA, kB]));

  // ---- Show narrows the lines, never the ranks; the tick and the note work here as on By PMO
  await change(main().querySelector('select[data-act=sfshow]'), 'late');
  C.eq('Show “Late only”: Bravo Kit alone, keeping its rank 3 and its Running 23,500', J(rowsOf().map(r => [r[0], r[1], r[10]])), J([['3', 'Bravo Kit', '23,500']]));
  await change(main().querySelector('select[data-act=sfshow]'), '');
  await change(trOf('Alpha').querySelector('input[data-act=sfdone]'), true);
  C.chk('Discussed ticked here is the same tick', !!S.state.sfwg.done[kA] && main().querySelector('#uiSfCount').textContent === '1 of 3 discussed');

  // ---- By PMO is as it was; Rack & Stack's ranking and every figure are untouched
  await click(main().querySelector('[data-act=sfby][data-v=pmo]'));
  C.eq('back on By PMO: grouped by PMO, largest first, as before', J([...main().querySelectorAll('#uiSfT tr.sfreq [data-act=sfopen]')].map(b => b.textContent.replace(/^[▸▾] /, ''))), J(['Alpha Bundle', 'Bravo Kit', 'Charlie Pool']));
  C.chk('… and the unfunded list’s ranking was never written', S.state.ufrRank === undefined);
  await click(main().querySelector('[data-act=sftab][data-v=ufr]'));
  C.eq('Rack & Stack’s lines are in the tracker’s order', J([...main().querySelectorAll('#uiRsT tbody tr.rsrow .rsnmt')].map(x => x.textContent)), J(['Foxtrot Gap', 'Golf Gap']));
  await click(main().querySelector('[data-act=sftab][data-v=funded]'));
  C.chk('the funded list remembers Ranked 1–N was not chosen when it was left (the choice is not saved)', by()[0][1] === 'true');
  await click(main().querySelector('[data-act=sfby][data-v=rank]'));
  await change(main().querySelector('select[data-act=sffy]'), '2028');
  C.eq('FY2028 is a list of its own, not ranked', J([names(), /Not yet ranked/.test(main().querySelector('#uiSfRk').textContent)]), J([['Echo Spares'], true]));
  await change(main().querySelector('select[data-act=sffy]'), '2027');
  await click(main().querySelector('[data-act=sfwg][data-v=off]'));
  C.chk('after every move, the Summary reads the same', sumTxt() === s0);
  C.chk('… and the model’s summary and every requirement’s figures are the same', figs() === f0);

  // ---- saved, opened again, Import from last version, a view-only copy
  const html = S.savedHtml(), re = loadTool({ html });
  await wait(re);
  C.eq('saved and opened again, the ranking is as it was', J(re.SP.state.sfwg.rank), J({ [GK]: [kC, kA, kB] }));
  await click(re.window.document.querySelector('#uiNav [data-v="sfwg"]'));
  await click(re.window.document.querySelector('[data-act=sfby][data-v=rank]'));
  C.eq('… and drawn in that order', J([...re.window.document.querySelectorAll('#uiSfT tr.sfreq [data-act=sfopen]')].map(b => b.textContent.replace(/^[▸▾] /, ''))), J(['Charlie Pool', 'Alpha Bundle', 'Bravo Kit']));
  re.close();
  const nw = loadTool({ html: pageHtml({}) }); await wait(nw);
  const tk = nw.SP.takeSettings(html, 'APEX last.html');
  C.chk('Import from last version brings the ranking, and says so', tk.ok && /the funded ranking of 1 appropriation and year/.test(tk.message), tk.message);
  C.eq('… as it was', J(nw.SP.state.sfwg.rank), J({ [GK]: [kC, kA, kB] }));
  nw.close();
  const own = loadTool({ html: pageHtml({}) }); await wait(own);
  own.SP.state.sfwg = { done: {}, note: {}, rank: { [GK]: [kB, kA, kC] } };
  own.SP.takeSettings(html, 'APEX last.html');
  C.eq('a page with its own ranking of that year keeps its own', J(own.SP.state.sfwg.rank[GK]), J([kB, kA, kC]));
  own.close();
  const vo = loadTool({ html: S.viewOnlyHtml('2026-12-10T13:00:00.000Z') }); await wait(vo);
  C.chk('a view-only copy carries no ranking, and its store refuses one', vo.SP.state.sfwg === undefined && vo.SP.sfwgSetRank(GK, [kA]) === false);
  vo.close();
  // a file whose ranking is not a list of requirements, each once, is refused
  const keep = S.state.sfwg; S.state.sfwg = Object.assign({}, keep, { rank: { [GK]: [kA, kA] } });
  const badHtml = S.savedHtml(); S.state.sfwg = keep;
  const bp = loadTool({ html: pageHtml({}) }); await wait(bp);
  const br = bp.SP.takePlan(badHtml, 'bad.html');
  C.chk('a plan whose funded ranking names a requirement twice is refused, saying why', !br.ok && /ranking of the funded requirements is not a list of them, each once/.test(br.message), br.message);
  bp.close();
  C.eq('the store refuses a ranking with a key of another year, or one twice', J([S.sfwgSetRank(GK, [key('K5')]), S.sfwgSetRank(GK, [kA, kA]), S.sfwgSetRank('om', [kA])]), J([false, false, false]));

  // ---- a new pull: a requirement new to the list follows the ranked ones; one no longer funded is named and can be taken out
  const OM2 = OM.filter(r => r['CCaR No'] !== 'K1').concat([row(2027, 'K6', 'Foxglove Repair', B.usaf, 'Repair award', '2027-02-01', K(20000), NA, PP), row(2027, 'K7', 'Hazel Kit', B.ang, 'Kit', '2027-02-01', K(500), NA, AV)]);
  S.applyImport(await S.parseFiles([{ name: 'om.csv', data: csv(OM2) }], { now: '2026-11-20T12:00:00.000Z' }));
  await settle(60);
  await click(doc.querySelector('#uiNav [data-v="sfwg"]'));
  await click(main().querySelector('[data-act=sfby][data-v=rank]'));
  C.eq('after a new pull without Alpha Bundle and with two new requirements: the ranked ones first (Charlie, Bravo), then the new ones largest first (Foxglove 20,000, Hazel 500)',
    J(rowsOf().map(r => [r[0], r[1], r[9], r[10]])), J([['1', 'Charlie Pool', '15,000', '15,000'], ['2', 'Bravo Kit', '1,500', '16,500'], ['3', 'Foxglove Repair', '20,000', '36,500'], ['4', 'Hazel Kit', '500', '37,000']]));
  const bar = () => main().querySelector('#uiSfRk').textContent;
  C.chk('… the bar says requirements never ranked follow, and that 1 ranked requirement is no longer funded', /requirements never ranked follow, largest first/.test(bar()) && /1 ranked requirement is no longer funded in O&M FY2027/.test(bar()), bar());
  C.eq('… the ranking itself is unchanged until someone decides', J(S.state.sfwg.rank[GK]), J([kC, kA, kB]));
  const R2 = S.requirementsOf(Wd.eval('ui_model()')), k2 = c => (R2.find(x => x.ccar === c) || { key: 'missing ' + c }).key;
  await click(mv('Hazel', 'top'));
  C.eq('a move now ranks every requirement on the list (Hazel, Charlie, Bravo, Foxglove), and keeps Alpha Bundle’s key at the end until someone takes it out', J(S.state.sfwg.rank[GK]), J([k2('K7'), kC, kB, k2('K6'), kA]));
  await click(main().querySelector('[data-act=sfrkgone]'));
  C.chk('Take it out of the ranking: Alpha Bundle’s key is gone, the order stays, and the bar no longer names it', J(S.state.sfwg.rank[GK]) === J([k2('K7'), kC, kB, k2('K6')]) && !/no longer funded/.test(bar()), J(S.state.sfwg.rank[GK]));
  // ---- Back to largest first
  Wd.confirm = () => false;
  await click(main().querySelector('[data-act=sfrkoff]'));
  C.chk('Back to largest first, answered Cancel, changes nothing', !!(S.state.sfwg.rank || {})[GK]);
  Wd.confirm = () => true;
  await click(main().querySelector('[data-act=sfrkoff]'));
  C.chk('answered OK, the year is back to largest first, and the tick on Alpha Bundle stays', !(S.state.sfwg.rank || {})[GK] && J(names()) === J(['Foxglove Repair', 'Charlie Pool', 'Bravo Kit', 'Hazel Kit']) && !!S.state.sfwg.done[kA], J(names()));
  C.eq('no script error on the page', J(errs(A)), '[]');
  A.close();
} catch (err) {
  console.error(err);
  C.chk('the test ran to its end', false, (err && err.message) || String(err));
}
C.done();
