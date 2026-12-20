// SUSTAINMENT PULSE (CONTRACT §110). Brad, 19-20 Dec 2026: "a Sustainment Message section ... my monthly message, POCs by PMO
// and appropriation, and have a timeline for SFWGs and SFCBs"; "Go with Pop and Sustainment Pulse"; "Go on 211".
// Held here, on made-up data throughout:
//   1. THE STORE. The keeper's setters write st.pulse in its one shape and refuse what is wrong by name, changing nothing; a
//      view-only copy refuses every one; the door (st_check) refuses a file whose pulse is out of shape; a saved file and a
//      copy carry it; Import from last version takes what this page lacks and never writes over what it has.
//   2. THE PAGE. First under Briefing in the keeper's page and in a copy; the newest message, the past months to read; the
//      meetings in date order, the next lit and counted, past ones greyed, today's line between; the contacts by PMO and
//      appropriation, Budget office first. The keeper writes all three through the page's own
//      forms; a copy draws no button that changes anything.
//
//   node apex/test/pulse.test.mjs
process.env.TZ = 'America/New_York';
import { loadTool, pageHtml, checks } from './harness.mjs';

const C = checks('pulse');
const J = x => JSON.stringify(x);
const settle = (ms = 20) => new Promise(res => setTimeout(res, ms));
const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description',
  'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC', 'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code',
  'IPT', 'Spares WBS', 'Quantity', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];   // CONTRACT §2, restated
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => q(o[h])).join(','))).join('\n');
const row = (ccar, Title, PMO) => ({ FY: 2027, 'CCaR No': ccar, Title, Budget: 'USAF O&M- Tessa Base Discretionary', 'Plan Event': 'E ' + ccar,
  Date: '2027-02-01', Amount: '1000000', Alloc: 'Not Allocated', PMO });
const PULL = [row('TS0001', 'Tessa A', 'Air Vehicle (AV)'), row('TS0002', 'Tessa B', 'Propulsion (PP)')];
const MODS = ['util', 'xlsx-read', 'import', 'engine', 'publish', 'pdf', 'xlsx-write', 'store'];
const fresh = () => { const t = loadTool({ modules: MODS }); t.SP.storeInit(); return t; };
const NOW = '2026-12-18T15:00:00.000Z';
// a day n days from d ('YYYY-MM-DD'), worked out here, not by the page
const plus = (d, n) => { const t = new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) + n * 864e5); return t.toISOString().slice(0, 10); };
const localToday = () => { const n = new Date(); return n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0'); };

try {
  // ============================================================================================ 1. the store
  {
    const t = fresh(), SP = t.SP;
    const st0 = J(SP.state);
    C.eq('a new plan holds no Sustainment Pulse', J(SP.pulseOf()), J({ msg: {}, meet: [], poc: { bo: {}, pmo: {} } }));
    // the message
    let r = SP.pulseSetMsg('2026-12', '', 'Text with no headline', NOW);
    C.chk('a message with no headline is refused, naming why, and nothing changes', !r.ok && r.why === 'a message needs a headline' && J(SP.state) === st0, J(r));
    r = SP.pulseSetMsg('2026-13', 'H', 'T', NOW);
    C.chk('a month that is not one is refused', !r.ok && /month/.test(r.why) && J(SP.state) === st0);
    r = SP.pulseSetMsg('2026-12', 'x'.repeat(151), 'T', NOW);
    C.chk('a headline over 150 characters is refused, naming its length', !r.ok && /at most 150 characters \(this one is 151\)/.test(r.why) && J(SP.state) === st0);
    r = SP.pulseSetMsg('2026-12', '  Year-end push  ', 'Line one\r\nline two\n\nNew paragraph  ', NOW);
    C.chk('a message is written, its ends trimmed and its line breaks made plain', r.ok && r.changed && J(SP.state.pulse.msg) === J({ '2026-12': { h: 'Year-end push', t: 'Line one\nline two\n\nNew paragraph', at: NOW } }), J(SP.state.pulse));
    C.eq('… and the same again changes nothing', J(SP.pulseSetMsg('2026-12', 'Year-end push', 'Line one\nline two\n\nNew paragraph', NOW)), J({ ok: true, changed: false }));
    SP.pulseSetMsg('2026-11', 'November words', 'Older', NOW);
    r = SP.pulseSetMsg('2026-12', 'Moved', 'onto December', NOW, '2026-11');
    C.chk('moving a message onto a month that has one is refused, naming the month', !r.ok && r.why === 'December 2026 already has a message: open it to change it');
    r = SP.pulseSetMsg('2026-10', 'November words', 'Older', NOW, '2026-11');
    C.chk('moving a message to an empty month moves it', r.ok && J(Object.keys(SP.state.pulse.msg).sort()) === J(['2026-10', '2026-12']));
    r = SP.pulseSetMsg('2026-10', '', '', NOW);
    C.chk('both boxes blank takes the month’s message off', r.ok && r.changed && J(Object.keys(SP.state.pulse.msg)) === J(['2026-12']));
    // meetings
    const ma = SP.pulseSetMeet(null, { d: '2027-01-14', k: 'sfwg', w: ' Unfunded  ranking ' }, NOW);
    const mb = SP.pulseSetMeet(null, { d: '2026-12-10', k: 'sfwg', w: '' }, NOW);
    const mc = SP.pulseSetMeet(null, { d: '2027-01-21', k: 'sfcb', w: 'Q2 decisions' }, NOW);
    C.chk('meetings are added with new ids', ma.ok && mb.ok && mc.ok && ma.id === 'm1' && mb.id === 'm2' && mc.id === 'm3');
    C.eq('… kept in date order, what each covers on one line', J(SP.state.pulse.meet.map(m => [m.id, m.d, m.k, m.w])),
      J([['m2', '2026-12-10', 'sfwg', ''], ['m1', '2027-01-14', 'sfwg', 'Unfunded ranking'], ['m3', '2027-01-21', 'sfcb', 'Q2 decisions']]));
    const s1 = J(SP.state);
    r = SP.pulseSetMeet(null, { d: '2027-01-14', k: 'sfwg', w: '' }, NOW);
    C.chk('the same kind on the same day is refused, naming it', !r.ok && r.why === 'an SFWG on 14 Jan 2027 is already listed' && J(SP.state) === s1, J(r));
    r = SP.pulseSetMeet(null, { d: '2027-01-14', k: 'sfcb', w: '' }, NOW);
    C.chk('… another kind that day is not', r.ok && r.id === 'm4');
    SP.pulseDelMeet('m4');
    const s2 = J(SP.state);
    C.chk('a day that is not one (30 Feb) is refused', !SP.pulseSetMeet(null, { d: '2027-02-30', k: 'sfwg' }, NOW).ok && J(SP.state) === s2);
    C.chk('a kind that is neither SFWG nor SFCB is refused', !SP.pulseSetMeet(null, { d: '2027-02-03', k: 'ipt' }, NOW).ok && J(SP.state) === s2);
    C.chk('changing a meeting no longer listed is refused', SP.pulseSetMeet('m99', { d: '2027-02-03', k: 'sfwg' }, NOW).why === 'that meeting is no longer listed' && J(SP.state) === s2);
    r = SP.pulseSetMeet('m2', { d: '2027-02-11', k: 'sfwg', w: 'Moved' }, NOW);
    C.chk('a meeting changed keeps its id and moves into its place by date', r.ok && J(SP.state.pulse.meet.map(m => m.id)) === J(['m1', 'm3', 'm2']));
    // the view of a day: the next meeting, the next of the other kind, the days to them
    const V = SP.pulseView('2026-12-18');
    C.chk('pulseView: the next meeting and the days to it, and then the next of the other kind', V.next.id === 'm1' && V.next.days === 27 && V.after.id === 'm3' && V.after.days === 34);
    C.chk('pulseView: a meeting on the day itself is not past and is 0 days away', SP.pulseView('2027-01-14').next.days === 0 && !SP.pulseView('2027-01-14').meet[0].past
      && SP.pulseView('2027-01-15').meet[0].past === true);
    C.chk('pulseView: after the last meeting there is none next', SP.pulseView('2027-03-01').next === null);
    // contacts
    const s3 = J(SP.state);
    r = SP.pulseSetPoc('Air Vehicle (AV)', 'om', { n: 'Dana Reyes', r: 'Fin mgr', e: 'not an email' });
    C.chk('a contact with an email that is not one is refused, naming it', !r.ok && /“not an email” is not an email address/.test(r.why) && J(SP.state) === s3);
    C.chk('an appropriation that is not one is refused', !SP.pulseSetPoc('Air Vehicle (AV)', 'xx', { n: 'A' }).ok && J(SP.state) === s3);
    r = SP.pulseSetPocs('Air Vehicle (AV)', { om: { n: 'Dana Reyes', r: 'Fin mgr', e: 'd.reyes@example.mil' }, ff: { n: 'Dana Reyes', r: '', e: 'oops' } });
    C.chk('setting a PMO’s four at once checks every one first: a bad one leaves all as they were', !r.ok && /^Full Fund: /.test(r.why) && J(SP.state) === s3, J(r));
    r = SP.pulseSetPocs('Air Vehicle (AV)', { om: { n: 'Dana Reyes', r: 'Fin mgr', e: 'd.reyes@example.mil' }, ff: { n: 'Dana Reyes', r: '', e: '' }, sp: { n: '', r: '', e: '' } });
    C.chk('… good ones are written, keyed by the PMO, its name as given', r.ok && r.changed
      && J(SP.state.pulse.poc.pmo) === J({ 'air vehicle (av)': { l: 'Air Vehicle (AV)', ap: { om: { n: 'Dana Reyes', r: 'Fin mgr', e: 'd.reyes@example.mil' }, ff: { n: 'Dana Reyes', r: '', e: '' } } } }), J(SP.state.pulse.poc));
    SP.pulseSetPoc(null, 'opn', { n: 'Ana Cole', r: 'OPN analyst', e: 'a.cole@example.mil' });
    C.eq('the Budget office’s contacts are their own', J(SP.state.pulse.poc.bo), J({ opn: { n: 'Ana Cole', r: 'OPN analyst', e: 'a.cole@example.mil' } }));
    // the door
    const ok = J(SP.state.pulse);
    const door = p => { const s = JSON.parse(J(SP.state)); s.pulse = p; return t.ev('st_check')(s); };
    C.chk('the door takes the shape the setters write', !door(JSON.parse(ok)), door(JSON.parse(ok)));
    const bad = [
      ['a meeting of another kind', p => { p.meet[0].k = 'ipt'; }],
      ['a meeting on no real day', p => { p.meet[0].d = '2027-02-30'; }],
      ['a message for no real month', p => { p.msg['2026-13'] = p.msg['2026-12']; }],
      ['a message with no headline', p => { p.msg['2026-12'].h = ''; }],
      ['a contact with a bad email', p => { p.poc.bo.opn.e = 'a b@c'; }],
      ['a contact for no appropriation', p => { p.poc.bo.xx = p.poc.bo.opn; }],
      ['a meeting list that is not a list', p => { p.meet = {}; }],
      ['two meetings with one id', p => { p.meet[1].id = p.meet[0].id; }],
    ];
    for (const [what, f] of bad) { const p = JSON.parse(ok); f(p); const why = door(p); C.chk('the door refuses ' + what + ', naming Sustainment Pulse', typeof why === 'string' && /Sustainment Pulse/.test(why), why); }
    // saved, and carried by a copy
    const file = SP.savedHtml(), copy = SP.viewOnlyHtml(NOW);
    const back = loadTool({ html: file }); back.SP.storeInit();
    C.eq('a saved file carries it whole', J(back.SP.state.pulse), ok); back.close();
    const vo = loadTool({ html: copy }); vo.SP.storeInit();
    C.eq('a view-only copy carries it whole', J(vo.SP.state.pulse), ok);
    const vs = J(vo.SP.state);
    const ro = [vo.SP.pulseSetMsg('2027-01', 'H', 'T'), vo.SP.pulseSetMeet(null, { d: '2027-05-01', k: 'sfwg' }), vo.SP.pulseDelMeet('m1'),
      vo.SP.pulseSetPoc(null, 'om', { n: 'X' }), vo.SP.pulseSetPocs(null, { om: { n: 'X' } })];
    C.chk('a view-only copy refuses every setter and changes nothing', ro.every(x => !x.ok && x.why === 'a view-only copy cannot be changed') && J(vo.SP.state) === vs);
    vo.close();
    // Import from last version: what this page lacks is taken; what it has is kept
    const t2 = fresh(), S2 = t2.SP; t2.window.confirm = () => true;
    S2.pulseSetMsg('2026-12', 'This page’s own', 'Kept', NOW);
    S2.pulseSetMeet(null, { d: '2027-01-14', k: 'sfwg', w: 'This page’s own words' }, NOW);
    S2.pulseSetPoc('Air Vehicle (AV)', 'om', { n: 'Kim Patel', r: '', e: '' });
    r = S2.takeSettings(file, 'APEX last.html');
    const P2 = S2.pulseOf();
    C.chk('Import from last version says what it took of Sustainment Pulse', r.ok && /Sustainment Pulse \(0 messages, 2 meetings, 2 points of contact\)/.test(r.message), r.message);
    C.chk('… this page’s own message, meeting and contact are kept, not written over', P2.msg['2026-12'].h === 'This page’s own'
      && P2.meet.find(m => m.d === '2027-01-14').w === 'This page’s own words' && P2.poc.pmo['air vehicle (av)'].ap.om.n === 'Kim Patel');
    C.eq('… and the meetings and contacts it lacked are taken', J([P2.meet.map(m => m.d + m.k), Object.keys(P2.poc.pmo['air vehicle (av)'].ap).sort(), Object.keys(P2.poc.bo)]),
      J([['2027-01-14sfwg', '2027-01-21sfcb', '2027-02-11sfwg'], ['ff', 'om'], ['opn']]));
    const t3 = fresh(); t3.window.confirm = () => true;
    const r3 = t3.SP.takeSettings(file, 'APEX last.html');
    const canon = x => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(n => [n, v[n]])) : v);
    C.chk('a blank page takes all of it', r3.ok && canon(t3.SP.state.pulse) === canon(JSON.parse(ok)), r3.message);
    C.eq('no script error in the store checks', [t.errors, t2.errors, t3.errors].flat(), []);
    t.close(); t2.close(); t3.close();
  }

  // ============================================================================================ 2. the page
  {
    const tt = loadTool({ html: pageHtml({}) }); const W = tt.window, doc = W.document, SP = tt.SP;
    for (let i = 0; i < 200 && !doc.getElementById('uiMain'); i++) await settle(5);
    SP.applyImport(await SP.parseFiles([{ name: 'om.csv', data: csv(PULL) }], { now: NOW }));
    SP.setSettings({ asOf: '2026-11' }); await settle(40);
    const click = el => el.dispatchEvent(new W.MouseEvent('click', { bubbles: true }));
    const main = () => doc.getElementById('uiMain');
    const $ = s => main().querySelector(s), $$ = s => [...main().querySelectorAll(s)];
    const type = (s, v) => { const el = $(s); el.value = v; el.dispatchEvent(new W.Event('input', { bubbles: true })); el.dispatchEvent(new W.Event('change', { bubbles: true })); };
    const press = async s => { click($(s)); await settle(); };
    const nav = () => [...doc.querySelectorAll('#uiNav .navg')].map(g => [g.getAttribute('aria-label'), [...g.querySelectorAll('button')].map(b => b.textContent)]);
    C.eq('Sustainment Pulse is first under Briefing, named Pulse there (Brad, 20 Dec 2026)', J(nav().find(g => g[0] === 'Briefing')), J(['Briefing', ['Pulse', 'Overview', 'Outlook', 'Slide Blocks', 'Spend Plan PDFs']]));
    C.chk('the page still opens on the Overview (§99)', doc.querySelector('#uiNav [aria-pressed=true]').getAttribute('data-v') === 'overview');
    click(doc.querySelector('#uiNav [data-v=pulse]')); await settle();
    const today = localToday();
    C.chk('an empty Pulse: its name and this month, no message, no dates, and the keeper’s ways to add each', $('h2.pltitle') && /^Sustainment Pulse · \w+ \d{4}$/.test($('h2.pltitle').textContent)
      && !!$('#uiPlNoMsg') && !!$('#uiPlNoMeet') && !$('#uiPlNext') && !!$('[data-act=pledmsg]') && !!$('[data-act=pledmeet]') && !main().querySelector('#uiFilters .filtbar'));
    C.chk('… the contacts table lists the Budget office first, then the plan’s PMOs, each with an Edit', $$('#uiPlPoc tbody th').map(th => th.textContent)[0] === 'Budget office'
      && $$('#uiPlPoc tbody th').some(th => th.textContent === 'Air Vehicle (AV)') && $$('#uiPlPoc tbody th').some(th => th.textContent === 'Propulsion (PP)')
      && $$('#uiPlPoc [data-act=pledpoc]').length === $$('#uiPlPoc tbody tr').length);
    C.eq('… with a column for each appropriation, in their order', $$('#uiPlPoc thead th').map(th => th.textContent), ['PMO', 'O&M', 'Full Fund', 'Initial Spares', 'OPN', 'Edit']);
    // a message, written through the form
    await press('[data-act=pledmsg]');
    C.chk('Write a message opens the form on this month', !!$('#uiPlEd') && $('[data-f=ym]').value === today.slice(0, 7));
    type('[data-f=h]', ''); type('[data-f=t]', 'No headline here'); await press('[data-act=plsave]');
    C.chk('a message with no headline is not saved, and the form says why', !!$('#uiPlErr') && $('#uiPlErr').textContent === 'Not saved: a message needs a headline.' && !SP.state.pulse);
    type('[data-f=h]', 'Confirm award dates <b>now</b>'); type('[data-f=t]', 'First <i>line</i>\nsecond line\n\nNew paragraph'); await press('[data-act=plsave]');
    C.chk('saved: the message is drawn, its headline as text, a blank line a paragraph and a break a line', !$('#uiPlEd') && $('#uiPlMsg h3.plhead').textContent === 'Confirm award dates <b>now</b>'
      && $$('#uiPlMsg .pltext p').length === 2 && $$('#uiPlMsg .pltext p')[0].querySelectorAll('br').length === 1 && !$('#uiPlMsg b, #uiPlMsg i')
      && $$('#uiPlMsg .pltext p')[0].textContent === 'First <i>line</i>second line');
    C.chk('… the page is marked unsaved', SP.state && /unsaved|not saved/i.test(doc.body.textContent));
    // an older month's message, read from the list under it
    SP.pulseSetMsg(plus(today, -40).slice(0, 7) === today.slice(0, 7) ? plus(today, -70).slice(0, 7) : plus(today, -40).slice(0, 7), 'Older words', 'Older text', NOW);
    click(doc.querySelector('#uiNav [data-v=pulse]')); await settle();
    const link = $('#uiPlMsg [data-act=plread][data-v]:not([data-v=""])');
    C.chk('the months before are listed under the message', !!link && /^Past messages: /.test($('#uiPlMsg .plpast').textContent));
    await press('#uiPlMsg [data-act=plread][data-v]:not([data-v=""])');
    C.chk('… pressing one shows it, marked an earlier month, with a way back', $('#uiPlMsg h3.plhead').textContent === 'Older words' && /an earlier month/.test($('#uiPlMsg .plkk').textContent)
      && !!$('#uiPlMsg [data-act=plread][data-v=""]'));
    await press('#uiPlMsg [data-act=plread][data-v=""]');
    C.chk('… and back to the newest', $('#uiPlMsg h3.plhead').textContent === 'Confirm award dates <b>now</b>');
    // meetings, through the form, around today
    const addMeet = async (d, k, w) => { await press('[data-act=pledmeet][data-v=""]'); type('[data-f=d]', d); type('[data-f=k]', k); type('[data-f=w]', w); await press('[data-act=plsave]'); };
    await addMeet(plus(today, 9), 'sfwg', 'Next one');
    await addMeet(plus(today, -8), 'sfwg', 'Held already');
    await addMeet(plus(today, 16), 'sfcb', 'The board');
    await addMeet(plus(today, 9), 'sfwg', 'Twice');
    C.chk('the same kind on the same day is refused in the form, by name', !!$('#uiPlErr') && /is already listed\.$/.test($('#uiPlErr').textContent));
    await press('[data-act=plcancel]');
    C.chk('Cancel closes the form and changes nothing', !$('#uiPlEd') && SP.state.pulse.meet.length === 3);
    const items = $$('#uiPlTl > li');
    C.eq('the timeline: in date order, today’s line after the past one', items.map(li => li.classList.contains('pltoday') ? 'today' : li.querySelector('.plw b').textContent + (li.classList.contains('plpastm') ? ' (past)' : '') + (li.classList.contains('plnextm') ? ' (next)' : '')),
      ['Sustainment Financial Working Group (past)', 'today', 'Sustainment Financial Working Group (next)', 'Sustainment Financial Control Board']);
    C.chk('… the next is counted, and the heading’s box names it and the one after', /SFWG · in 9 days/.test($('#uiPlTl .plnextm .plc').textContent)
      && /^Next: SFWG, /.test($('#uiPlNext b').textContent) && /^in 9 days · then SFCB, /.test($('#uiPlNext span').textContent));
    C.chk('… each meeting is drawn as its kind, and read out with its day', $$('#uiPlTl li.pl-sfwg').length === 2 && $$('#uiPlTl li.pl-sfcb').length === 1
      && $$('#uiPlTl .plsr').every(s => /\d{1,2} \w{3} \d{4}, (past|in \d+ days|today|tomorrow)/.test(s.textContent)));
    // change one, then take one off
    await press('[data-act=pledmeet][data-v="m2"]');
    C.chk('Edit opens the meeting as it is', $('[data-f=d]').value === plus(today, -8) && $('[data-f=w]').value === 'Held already');
    await press('[data-act=pldel]');
    C.chk('Take it off removes it, and the keyboard goes to Add a meeting', SP.state.pulse.meet.length === 2 && !SP.state.pulse.meet.some(m => m.id === 'm2')
      && doc.activeElement && doc.activeElement.getAttribute('data-fkey') === 'pledmeet:new');
    // contacts, through the form
    const avAt = $$('#uiPlPoc tbody th').findIndex(th => th.textContent === 'Air Vehicle (AV)');
    click($$('#uiPlPoc [data-act=pledpoc]')[avAt]); await settle();
    C.chk('a PMO’s Edit opens its four appropriations', $('#uiPlEd h4').textContent === 'Points of contact for Air Vehicle (AV)' && $$('#uiPlEd input').length === 12);
    type('[data-f="om.n"]', 'Dana Reyes'); type('[data-f="om.r"]', 'Fin mgr'); type('[data-f="om.e"]', 'bad mail');
    type('[data-f="opn.n"]', 'Lee Tran'); await press('[data-act=plsave]');
    C.chk('a bad email is not saved, naming the appropriation, and nothing is written', /^Not saved: O&M: “bad mail” is not an email address/.test($('#uiPlErr').textContent) && !SP.pulseOf().poc.pmo['air vehicle (av)']);
    type('[data-f="om.e"]', 'd.reyes@example.mil'); await press('[data-act=plsave]');
    const avRow = $$('#uiPlPoc tbody tr')[avAt];
    C.chk('saved: the row shows each contact with initials, role and an email link', !$('#uiPlEd') && avRow.querySelector('td.pa-om .pln').textContent === 'Dana Reyes'
      && avRow.querySelector('td.pa-om .plav').textContent === 'DR' && avRow.querySelector('td.pa-om a').getAttribute('href') === 'mailto:d.reyes@example.mil'
      && avRow.querySelector('td.pa-opn .pln').textContent === 'Lee Tran' && !avRow.querySelector('td.pa-opn a'));
    C.chk('… and the phone’s list says the same under the PMO', $$('#uiPlPocList h4').some(h => h.textContent === 'Air Vehicle (AV)')
      && /Dana Reyes · Fin mgr/.test($$('#uiPlPocList h4').find(h => h.textContent === 'Air Vehicle (AV)').nextElementSibling.textContent));
    // no picker narrows the contacts: the page has no filter bar to carry a chip and Clear all (§78)
    C.chk('the contacts have no picker: every PMO and every appropriation is shown', !$('#uiPlContacts select') && $$('#uiPlPoc thead th').length === 6)
    C.eq('no script error on the keeper’s page', tt.errors.filter(e => !/^Not implemented/.test(String(e))), []);

    // the copy shows it all and changes none of it
    const vo = loadTool({ html: SP.viewOnlyHtml(NOW) }); const vd = vo.window.document;
    for (let i = 0; i < 200 && !vd.getElementById('uiMain'); i++) await settle(5);
    await settle(40);
    vd.querySelector('#uiNav [data-v=pulse]').dispatchEvent(new vo.window.MouseEvent('click', { bubbles: true })); await settle();
    const vm = vd.getElementById('uiMain');
    C.eq('a view-only copy: Sustainment Pulse first under Briefing there too', [...vd.querySelectorAll('#uiNav .navg[aria-label=Briefing] button')].map(b => b.textContent)[0], 'Pulse');
    C.chk('… it shows the message, the dates and the contacts', vm.querySelector('#uiPlMsg h3.plhead').textContent === 'Confirm award dates <b>now</b>'
      && vm.querySelectorAll('#uiPlTl li.plm').length === 2 && /Dana Reyes/.test(vm.querySelector('#uiPlPoc').textContent));
    C.chk('… and draws no button that writes, edits or adds', !vm.querySelector('[data-act=pledmsg], [data-act=pledmeet], [data-act=pledpoc], [data-act=plsave], [data-act=pldel], #uiPlEd')
      && !vm.querySelector('#uiPlPoc th.plact, #uiPlPoc td.plact'));
    C.eq('no script error in the copy', vo.errors.filter(e => !/^Not implemented/.test(String(e))), []);
    vo.close();

    // a copy of a plan with no contacts says so, rather than drawing an empty table
    const t4 = loadTool({ html: pageHtml({}) }); for (let i = 0; i < 200 && !t4.window.document.getElementById('uiMain'); i++) await settle(5);
    t4.SP.applyImport(await t4.SP.parseFiles([{ name: 'om.csv', data: csv(PULL) }], { now: NOW })); t4.SP.setSettings({ asOf: '2026-11' });
    const v4 = loadTool({ html: t4.SP.viewOnlyHtml(NOW) }); const d4 = v4.window.document;
    for (let i = 0; i < 200 && !d4.getElementById('uiMain'); i++) await settle(5);
    await settle(40);
    d4.querySelector('#uiNav [data-v=pulse]').dispatchEvent(new v4.window.MouseEvent('click', { bubbles: true })); await settle();
    C.chk('a copy with nothing in its Pulse says so in each part', !!d4.querySelector('#uiPlNoMsg') && !!d4.querySelector('#uiPlNoMeet') && !!d4.querySelector('#uiPlNoPoc') && !d4.querySelector('#uiPlPoc'));
    t4.close(); v4.close(); tt.close();
  }
} catch (e) {
  C.chk('the checks ran to the end', false, e && e.stack || String(e));
}
C.done();
