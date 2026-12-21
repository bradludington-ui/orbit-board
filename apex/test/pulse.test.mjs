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
//   3. §111 (Brad, 20 Dec 2026: "I like the fiscal year clock"; "I want to be able to add more than just SFWG and SFCB dates.
//      I want the coming up, but need the list to be visible if someone wants it"): an Other date with a name of its own, in
//      the store and through the form; the fiscal year the day falls in, its length and the part gone; the clock, each date
//      at the angle its own day gives, worked out here from the date, never asked of the page; Coming up; Every date, shut
//      until it is pressed.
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
    // §113 a plan with no table: the four appropriations' columns, the Budget office then the program's PMOs by name, no contact
    const pmo0 = SP.PMO_ORDER.slice().sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
    C.eq('a new plan holds no Sustainment Pulse: no message, no date, and the table it starts with, empty', J(SP.pulseOf()),
      J({ msg: {}, meet: [], poc: { v: 2, cols: [{ id: 'om', l: 'O&M' }, { id: 'ff', l: 'Full Fund' }, { id: 'sp', l: 'Initial Spares' }, { id: 'opn', l: 'OPN' }],
        rows: ['Budget office'].concat(pmo0).map((l, i) => ({ id: 'r' + (i + 1), l, c: {} })), all: [], roles: [], note: '' } }));
    C.chk('… and nothing is written for it', SP.state.pulse === undefined);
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
    // §117 a message opened, its Month changed to a month that has its own, both boxes emptied: the one it came from goes, the
    // other month's stays whole (it once took both, and said it worked)
    SP.pulseSetMsg('2026-09', 'September words', 'Kept', NOW);
    const msgs = () => (SP.state.pulse || {}).msg || {};   // read null-safely: a mistake that empties the store fails here by name
    const dec = J(msgs()['2026-12']);
    C.chk('(December holds its message, and September one of its own)', typeof dec === 'string' && !!msgs()['2026-09'], J(msgs()));
    r = SP.pulseSetMsg('2026-12', '', '', NOW, '2026-09');
    C.chk('§117 emptied and moved onto a month with its own message: the month it came from is taken off, the other is kept whole', r.ok && r.changed
      && J(Object.keys(msgs())) === J(['2026-12']) && J(msgs()['2026-12']) === dec, J(msgs()));
    SP.pulseSetMsg('2026-09', 'September words', 'Kept', NOW);
    r = SP.pulseSetMsg('2026-08', '', '', NOW, '2026-09');
    C.chk('§117 … and moved onto an empty month, the same: the month it came from is taken off, nothing is written', r.ok && r.changed && J(Object.keys(msgs())) === J(['2026-12']), J(msgs()));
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
    C.chk('changing a meeting no longer listed is refused', SP.pulseSetMeet('m99', { d: '2027-02-03', k: 'sfwg' }, NOW).why === 'that date is no longer listed' && J(SP.state) === s2);
    r = SP.pulseSetMeet('m2', { d: '2027-02-11', k: 'sfwg', w: 'Moved' }, NOW);
    C.chk('a meeting changed keeps its id and moves into its place by date', r.ok && J(SP.state.pulse.meet.map(m => m.id)) === J(['m1', 'm3', 'm2']));
    // the view of a day: the next meeting, the next of the other kind, the days to them
    const V = SP.pulseView('2026-12-18');
    C.chk('pulseView: the next meeting and the days to it, and then the next of the other kind', V.next.id === 'm1' && V.next.days === 27 && V.after.id === 'm3' && V.after.days === 34);
    C.chk('pulseView: a meeting on the day itself is not past and is 0 days away', SP.pulseView('2027-01-14').next.days === 0 && !SP.pulseView('2027-01-14').meet[0].past
      && SP.pulseView('2027-01-15').meet[0].past === true);
    C.chk('pulseView: after the last meeting there is none next', SP.pulseView('2027-03-01').next === null);
    // §111 an Other date: a name of its own, held to 40 characters; two on one day only under two names
    const s5 = J(SP.state);
    r = SP.pulseSetMeet(null, { d: '2027-01-30', k: 'other', n: '', w: 'x' }, NOW);
    C.chk('§111 an Other date with no name is refused, by name, changing nothing', !r.ok && r.why === 'give the date a name (for example, Spend plans due)' && J(SP.state) === s5, J(r));
    r = SP.pulseSetMeet(null, { d: '2027-01-30', k: 'other', n: 'x'.repeat(41) }, NOW);
    C.chk('§111 … a name over 40 characters is refused', !r.ok && r.why === 'a name is at most 40 characters (this one is 41)' && J(SP.state) === s5, J(r));
    const oa = SP.pulseSetMeet(null, { d: '2027-01-30', k: 'other', n: '  Spend  plans due ', w: 'Every PMO' }, NOW);
    const ob = SP.pulseSetMeet(null, { d: '2027-01-30', k: 'other', n: 'PBR inputs due' }, NOW);
    C.chk('§111 Other dates are added, two on one day under two names', oa.ok && ob.ok && oa.id !== ob.id);
    C.eq('§111 … kept with their names on one line, in date order, a name only on an Other date', J(SP.state.pulse.meet.map(m => [m.d, m.k, m.n === undefined ? '-' : m.n])),
      J([['2027-01-14', 'sfwg', '-'], ['2027-01-21', 'sfcb', '-'], ['2027-01-30', 'other', 'PBR inputs due'], ['2027-01-30', 'other', 'Spend plans due'], ['2027-02-11', 'sfwg', '-']]));
    const s6 = J(SP.state);
    r = SP.pulseSetMeet(null, { d: '2027-01-30', k: 'other', n: 'SPEND PLANS DUE' }, NOW);
    C.chk('§111 … the same name that day again, whatever its case, is refused, naming it', !r.ok && r.why === '“SPEND PLANS DUE” on 30 Jan 2027 is already listed' && J(SP.state) === s6, J(r));
    r = SP.pulseSetMeet(oa.id, { d: '2027-01-30', k: 'sfcb', n: 'Spend plans due', w: '' }, NOW);
    C.chk('§111 … an Other date made an SFCB loses its name', r.ok && !('n' in SP.state.pulse.meet.find(m => m.id === oa.id)));
    SP.pulseDelMeet(oa.id); SP.pulseDelMeet(ob.id);
    r = SP.pulseSetMeet(null, { d: '2027-01-30', k: 'other', n: 'Spend plans due', w: 'Every PMO' }, NOW);
    // the fiscal year a day falls in: worked out here from the calendar, not asked of the page
    const dz = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 864e5;
    const Y = SP.pulseView('2026-12-20').year;
    C.eq('§111 the year of 20 Dec 2026: FY2027, 1 Oct 2026 to 30 Sep 2027, 365 days, 80 gone (31 + 30 + 19), 22%', J(Y),
      J({ fy: 2027, start: '2026-10-01', end: '2027-09-30', len: 365, gone: 80, pct: 22 }));
    C.chk('§111 … 1 Oct is none gone, 30 Sep is the last day', SP.pulseView('2026-10-01').year.gone === 0 && SP.pulseView('2027-09-30').year.gone === 364 && SP.pulseView('2027-09-30').year.fy === 2027
      && SP.pulseView('2027-10-01').year.fy === 2028);
    C.chk('§111 … a year holding 29 Feb is 366 days', SP.pulseView('2028-03-01').year.len === 366 && SP.pulseView('2027-03-01').year.len === 365);
    const V2 = SP.pulseView('2026-12-20');
    C.eq('§111 … each date’s place: days since 1 Oct, worked out from its own day', J(V2.meet.map(m => [m.d, m.pos])), J(V2.meet.map(m => [m.d, dz(m.d) - dz('2026-10-01')])));
    const t9 = fresh(); t9.SP.pulseSetMeet(null, { d: '2026-09-30', k: 'sfwg' }, NOW); t9.SP.pulseSetMeet(null, { d: '2027-10-01', k: 'sfwg' }, NOW); t9.SP.pulseSetMeet(null, { d: '2026-10-01', k: 'sfcb' }, NOW);
    C.eq('§111 … a date outside the year has no place in it', J(t9.SP.pulseView('2026-12-20').meet.map(m => [m.d, m.pos])), J([['2026-09-30', null], ['2026-10-01', 0], ['2027-10-01', null]]));
    t9.close();
    // contacts
    const s3 = J(SP.state);
    r = SP.pulseSetPoc('Air Vehicle (AV)', 'om', { n: 'Dana Reyes', r: 'Fin mgr', e: 'not an email' });
    C.chk('a contact with an email that is not one is refused, naming it', !r.ok && /“not an email” is not an email address/.test(r.why) && J(SP.state) === s3);
    C.chk('a column that is not one is refused', !SP.pulseSetPoc('Air Vehicle (AV)', 'xx', { n: 'A' }).ok && J(SP.state) === s3);
    r = SP.pulseSetPocs('Air Vehicle (AV)', { om: { n: 'Dana Reyes', r: 'Fin mgr', e: 'd.reyes@example.mil' }, ff: { n: 'Dana Reyes', r: '', e: 'oops' } });
    C.chk('setting a PMO’s four at once checks every one first: a bad one leaves all as they were', !r.ok && /^Full Fund: /.test(r.why) && J(SP.state) === s3, J(r));
    r = SP.pulseSetPocs('Air Vehicle (AV)', { om: { n: 'Dana Reyes', r: 'Fin mgr', e: 'd.reyes@example.mil' }, ff: { n: 'Dana Reyes', r: '', e: '' }, sp: { n: '', r: '', e: '' } });
    const rowOf = l => SP.state.pulse.poc.rows.find(x => x.l === l);
    C.chk('… good ones are written as the row’s primary contacts, and the whole table with them, in §113’s shape', r.ok && r.changed && SP.state.pulse.poc.v === 2
      && J(rowOf('Air Vehicle (AV)').c) === J({ om: { p: { n: 'Dana Reyes', r: 'Fin mgr', e: 'd.reyes@example.mil' } }, ff: { p: { n: 'Dana Reyes', r: '', e: '' } } })
      && J(SP.state.pulse.poc.rows.map(x => x.l)) === J(['Budget office'].concat(pmo0)), J(SP.state.pulse.poc));
    SP.pulseSetPoc(null, 'opn', { n: 'Ana Cole', r: 'OPN analyst', e: 'a.cole@example.mil' });
    C.eq('the Budget office’s contacts are its own row’s', J(rowOf('Budget office').c), J({ opn: { p: { n: 'Ana Cole', r: 'OPN analyst', e: 'a.cole@example.mil' } } }));
    // the door
    const ok = J(SP.state.pulse);
    const door = p => { const s = JSON.parse(J(SP.state)); s.pulse = p; return t.ev('st_check')(s); };
    C.chk('the door takes the shape the setters write', !door(JSON.parse(ok)), door(JSON.parse(ok)));
    const bad = [
      ['a meeting of another kind', p => { p.meet[0].k = 'ipt'; }],
      ['a meeting on no real day', p => { p.meet[0].d = '2027-02-30'; }],
      ['a message for no real month', p => { p.msg['2026-13'] = p.msg['2026-12']; }],
      ['a message with no headline', p => { p.msg['2026-12'].h = ''; }],
      ['a contact with a bad email', p => { p.poc.rows[0].c.opn.p.e = 'a b@c'; }],
      ['a contact for no column', p => { p.poc.rows[0].c.xx = p.poc.rows[0].c.opn; }],
      ['§113 a table with no column', p => { p.poc.cols = []; }],
      ['§113 a table with seven columns', p => { for (let i = 0; i < 3; i++) p.poc.cols.push({ id: 'c' + (i + 9), l: 'Col ' + i }); }],
      ['§113 two rows with one id', p => { p.poc.rows[1].id = p.poc.rows[0].id; }],
      ['§113 a row with no name', p => { p.poc.rows[0].l = ''; }],
      ['§113 a cell both N/A and named', p => { p.poc.rows[0].c.opn.na = true; }],
      ['§113 a cell with nobody in it', p => { p.poc.rows[0].c.om = {}; }],
      ['§113 a role with no one holding it', p => { p.poc.roles = [{ id: 'o1', r: 'Chief' }]; }],
      ['§113 a table of another version', p => { p.poc.v = 3; }],
      ['a meeting list that is not a list', p => { p.meet = {}; }],
      ['two meetings with one id', p => { p.meet[1].id = p.meet[0].id; }],
      ['§111 an Other date with no name', p => { delete p.meet.find(m => m.k === 'other').n; }],
      ['§111 an Other date with a name over 40 characters', p => { p.meet.find(m => m.k === 'other').n = 'x'.repeat(41); }],
      ['§111 an SFWG with a name', p => { p.meet.find(m => m.k === 'sfwg').n = 'Named'; }],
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
    C.chk('Import from last version says what it took of Sustainment Pulse', r.ok && /Sustainment Pulse \(0 messages, 3 dates, 2 parts of the points of contact\)/.test(r.message), r.message);
    const row2 = l => P2.poc.rows.find(x => x.l === l);
    C.chk('… this page’s own message, meeting and contact are kept, not written over', P2.msg['2026-12'].h === 'This page’s own'
      && P2.meet.find(m => m.d === '2027-01-14').w === 'This page’s own words' && row2('Air Vehicle (AV)').c.om.p.n === 'Kim Patel');
    C.eq('… and the meetings and the empty cells it lacked are taken', J([P2.meet.map(m => m.d + m.k), Object.keys(row2('Air Vehicle (AV)').c).sort(), Object.keys(row2('Budget office').c)]),
      J([['2027-01-14sfwg', '2027-01-21sfcb', '2027-01-30other', '2027-02-11sfwg'], ['ff', 'om'], ['opn']]));
    const t3 = fresh(); t3.window.confirm = () => true;
    const r3 = t3.SP.takeSettings(file, 'APEX last.html');
    const canon = x => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(n => [n, v[n]])) : v);
    C.chk('a blank page takes all of it', r3.ok && canon(t3.SP.state.pulse) === canon(JSON.parse(ok)), r3.message);
    C.eq('no script error in the store checks', [t.errors, t2.errors, t3.errors].flat(), []);
    t.close(); t2.close(); t3.close();
  }

  // ============================================================================================ 1b. §113 the table kept by hand
  {
    const t = fresh(), SP = t.SP, K = x => J(x);
    // a plan saved before §113: its contacts in §110's shape, read in §113's, written only on the first change
    const old = { msg: {}, meet: [], poc: { bo: { om: { n: 'Pat Lin', r: 'O&M analyst', e: 'p.lin@example.mil' } },
      pmo: { 'zeta office (zo)': { l: 'Zeta Office (ZO)', ap: { ff: { n: 'Mo Silva', r: '', e: '' } } } } } };
    SP.state.pulse = JSON.parse(K(old));
    C.chk('§113 the door still takes a plan saved in §110’s shape', !t.ev('st_check')(JSON.parse(K(SP.state))), t.ev('st_check')(JSON.parse(K(SP.state))));
    const V = SP.pulseOf().poc;
    C.chk('§113 … shown in §113’s shape: the four columns, the Budget office first, the program’s PMOs and its own by name, every contact in place',
      V.v === 2 && K(V.cols.map(c => c.id)) === K(['om', 'ff', 'sp', 'opn']) && V.rows[0].l === 'Budget office' && K(V.rows[0].c) === K({ om: { p: old.poc.bo.om } })
      && K(V.rows.find(r => r.l === 'Zeta Office (ZO)').c) === K({ ff: { p: old.poc.pmo['zeta office (zo)'].ap.ff } })
      && SP.PMO_ORDER.every(l => V.rows.some(r => r.l === l)) && K(V.rows.slice(1).map(r => r.l)) === K(V.rows.slice(1).map(r => r.l).slice().sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }))), K(V));
    C.eq('§113 … and nothing is written until a contact changes', K(SP.state.pulse), K(old));
    const zo = V.rows.find(r => r.l === 'Zeta Office (ZO)');
    let r = SP.pulseSetRow(zo.id, { l: 'Zeta Office (ZO)', c: { ff: { p: { n: 'Mo Silva', r: '', e: '' }, a: { n: 'Ana Cole', r: 'Backup', e: '' } } } });
    C.chk('§113 the first change writes the whole table in §113’s shape, the old contacts kept', r.ok && r.changed && SP.state.pulse.poc.v === 2 && !SP.state.pulse.poc.bo
      && K(SP.state.pulse.poc.rows[0].c) === K({ om: { p: old.poc.bo.om } }) && K(SP.state.pulse.poc.rows.find(x => x.id === zo.id).c.ff.a) === K({ n: 'Ana Cole', r: 'Backup', e: '' }));
    const s0 = K(SP.state);
    const no = [
      ['a row with no name', () => SP.pulseSetRow(null, { l: '  ' }), /give the row a name/],
      ['a row named like another, in other capitals', () => SP.pulseSetRow(null, { l: 'zeta office (zo)' }), /already a row named/],
      ['a row’s name over 120 characters', () => SP.pulseSetRow(null, { l: 'x'.repeat(121) }), /at most 120 characters \(this one is 121\)/],
      ['a row no longer in the table', () => SP.pulseSetRow('r999', { l: 'X' }), /no longer in the points of contact/],
      ['a cell for a column not in the table', () => SP.pulseSetRow(zo.id, { l: 'Zeta Office (ZO)', c: { zz: { p: { n: 'A' } } } }), /column is no longer/],
      ['an alternate with no primary', () => SP.pulseSetRow(zo.id, { l: 'Zeta Office (ZO)', c: { om: { a: { n: 'A' } } } }), /^O&M: the alternate needs a primary/],
      ['a bad email in an alternate, naming the column', () => SP.pulseSetRow(zo.id, { l: 'Zeta Office (ZO)', c: { sp: { p: { n: 'A' }, a: { n: 'B', e: 'nope' } } } }), /^Initial Spares, alternate: “nope” is not an email/],
      ['no column at all', () => SP.pulseSetCols([{ id: 'om', l: ' ' }]), /at least one column/],
      ['seven columns', () => SP.pulseSetCols([...Array(7)].map((_, i) => ({ id: null, l: 'C' + i }))), /at most 6 columns/],
      ['two columns of one name', () => SP.pulseSetCols([{ id: 'om', l: 'Same' }, { id: 'ff', l: 'same' }]), /same name/],
      ['a column listed twice', () => SP.pulseSetCols([{ id: 'om', l: 'A' }, { id: 'om', l: 'B' }]), /listed twice/],
      ['a column’s name over 40 characters', () => SP.pulseSetCols([{ id: 'om', l: 'x'.repeat(41) }]), /at most 40 characters/],
      ['a line for all PMOs with no primary', () => SP.pulseSetAll(null, { l: 'Spares' }), /primary contact/],
      ['a line for all PMOs with no label', () => SP.pulseSetAll(null, { l: '', p: { n: 'A' } }), /label/],
      ['a role no one holds', () => SP.pulseSetRole(null, { r: 'Chief', n: '' }), /VACANT/],
      ['a note over 150 characters', () => SP.pulseSetNote('x'.repeat(151)), /at most 150 characters/],
      ['a move of a kind that is not one', () => SP.pulsePocMove('cols', 'om', 1), /not part of the points of contact/],
    ];
    for (const [what, f, re] of no) { const x = f(); C.chk('§113 refused, naming why, nothing changed: ' + what, !x.ok && re.test(x.why) && K(SP.state) === s0, K(x)); }
    // limits: 100 rows, 12 lines, 24 roles
    const t5 = fresh(); for (let i = 0; t5.SP.pulseOf().poc.rows.length < 100; i++) t5.SP.pulseSetRow(null, { l: 'Row ' + i });
    C.chk('§113 a hundredth row is the last', !t5.SP.pulseSetRow(null, { l: 'One more' }).ok && t5.SP.pulseOf().poc.rows.length === 100);
    for (let i = 0; i < 12; i++) t5.SP.pulseSetAll(null, { l: 'Line ' + i, p: { n: 'A' } });
    for (let i = 0; i < 24; i++) t5.SP.pulseSetRole(null, { r: 'Role ' + i, n: 'VACANT' });
    C.chk('§113 twelve lines for all PMOs and twenty-four roles are the most', !t5.SP.pulseSetAll(null, { l: 'More', p: { n: 'A' } }).ok && !t5.SP.pulseSetRole(null, { r: 'More', n: 'A' }).ok);
    C.chk('§113 the door takes the fullest table the setters can write', !t5.ev('st_check')(JSON.parse(K(t5.SP.state))));
    t5.close();
    // move: up and down, and already first
    const ids = () => SP.pulseOf().poc.rows.map(x => x.id), first = ids()[0], second = ids()[1];
    r = SP.pulsePocMove('rows', second, -1);
    C.chk('§113 Move up swaps a row with the one above', r.ok && r.changed && ids()[0] === second && ids()[1] === first);
    C.eq('§113 … and the first moved up again changes nothing', K(SP.pulsePocMove('rows', second, -1)), K({ ok: true, changed: false }));
    // a column renamed keeps its contacts; one taken off takes them, and pulseColsLoss counts them first
    const cols = SP.pulseOf().poc.cols;
    C.eq('§113 pulseColsLoss counts the contacts a column’s going takes (a primary and an alternate are two)', SP.pulseColsLoss(cols.filter(c => c.id !== 'ff')), 2);
    r = SP.pulseSetCols([{ id: 'om', l: 'Sustainment O&M' }, { id: 'sp', l: 'Initial Spares' }, { id: null, l: 'Support Equipment' }]);
    const P3 = SP.pulseOf().poc;
    C.chk('§113 columns set: renamed, kept, added, taken off with their cells', r.ok && K(P3.cols.map(c => c.l)) === K(['Sustainment O&M', 'Initial Spares', 'Support Equipment'])
      && P3.rows[P3.rows.findIndex(x => x.l === 'Budget office')].c.om.p.n === 'Pat Lin' && !P3.rows.some(x => x.c.ff || x.c.opn), K(P3.cols));
    // all PMOs, roles, the note, deletion
    const a = SP.pulseSetAll(null, { l: 'Initial Spares', p: { n: 'Lee Tran', e: 'l.tran@example.mil' }, a: { n: 'Kim Patel' } });
    const o1 = SP.pulseSetRole(null, { r: 'Branch Chief', n: 'Alex Moreau' }), o2 = SP.pulseSetRole(null, { r: 'Deputy', n: 'VACANT' });
    SP.pulseSetNote('  Takes effect   1 January  ');
    const P4 = SP.pulseOf().poc;
    C.eq('§113 a line for all PMOs, two roles (one VACANT) and the note, spaces made plain', K([P4.all, P4.roles, P4.note]),
      K([[{ id: a.id, l: 'Initial Spares', p: { n: 'Lee Tran', r: '', e: 'l.tran@example.mil' }, a: { n: 'Kim Patel', r: '', e: '' } }], [{ id: o1.id, r: 'Branch Chief', n: 'Alex Moreau' }, { id: o2.id, r: 'Deputy', n: 'VACANT' }], 'Takes effect 1 January']));
    SP.pulsePocDel('roles', o1.id); SP.pulsePocDel('rows', zo.id);
    C.chk('§113 a role and a row taken off', K(SP.pulseOf().poc.roles.map(x => x.r)) === K(['Deputy']) && !SP.pulseOf().poc.rows.some(x => x.id === zo.id));
    // a view-only copy refuses every §113 setter
    const vo = loadTool({ html: SP.viewOnlyHtml(NOW) }); vo.SP.storeInit(); const vs = K(vo.SP.state);
    const ro = [vo.SP.pulseSetRow(null, { l: 'X' }), vo.SP.pulseSetCols([{ id: null, l: 'X' }]), vo.SP.pulseSetAll(null, { l: 'X', p: { n: 'X' } }), vo.SP.pulseSetRole(null, { r: 'X', n: 'X' }),
      vo.SP.pulseSetNote('X'), vo.SP.pulsePocDel('rows', 'r1'), vo.SP.pulsePocMove('rows', 'r1', 1)];
    C.chk('§113 a view-only copy refuses every one and changes nothing', ro.every(x => !x.ok && x.why === 'a view-only copy cannot be changed') && K(vo.SP.state) === vs, K(ro));
    C.eq('§113 … and carries the table whole', K(vo.SP.state.pulse.poc), K(SP.state.pulse.poc));
    vo.close();
    // Import from last version, table to table: what this page lacks comes across; what it has stays
    const seC = SP.pulseOf().poc.cols.find(c => c.l === 'Support Equipment').id, pp = SP.pulseOf().poc.rows.find(x => x.l === 'Propulsion (PP)');
    SP.pulseSetRow(pp.id, { l: pp.l, c: { [seC]: { p: { n: 'Ray Diaz', r: 'SE lead', e: '' } } } });
    const file = SP.savedHtml();
    const t6 = fresh(), S6 = t6.SP; t6.window.confirm = () => true;
    S6.pulseSetCols([{ id: 'om', l: 'SUSTAINMENT O&M' }, { id: 'ff', l: 'Full Fund' }]);
    const bo6 = S6.pulseOf().poc.rows.find(x => x.l === 'Budget office');
    S6.pulseSetRow(bo6.id, { l: 'Budget office', c: { om: { p: { n: 'Page Own', r: '', e: '' } } } });
    S6.pulseSetRole(null, { r: 'Deputy', n: 'VACANT' }); S6.pulseSetNote('This page’s own line');
    r = S6.takeSettings(file, 'APEX last.html');
    const P6 = S6.pulseOf().poc;
    C.chk('§113 Import from last version names how many parts it took', r.ok && /Sustainment Pulse \(0 messages, 0 dates, \d+ parts? of the points of contact\)/.test(r.message), r.message);
    C.chk('§113 … a column matched by its name in other capitals, a column it lacked added with its cell (one with no contact in it is not), this page’s own cell, role and line kept',
      K(P6.cols.map(c => c.l)) === K(['SUSTAINMENT O&M', 'Full Fund', 'Support Equipment']) && P6.rows.find(x => x.l === 'Propulsion (PP)').c[P6.cols[2].id].p.n === 'Ray Diaz' && P6.rows.find(x => x.l === 'Budget office').c.om.p.n === 'Page Own'
      && P6.note === 'This page’s own line' && K(P6.roles.map(x => x.r + ':' + x.n)) === K(['Deputy:VACANT']) && K(P6.all.map(x => x.l)) === K(['Initial Spares']), K(P6));
    const t7 = fresh(); t7.window.confirm = () => true;
    for (let i = 0; i < 5; i++) t7.SP.pulseSetCols(t7.SP.pulseOf().poc.cols.concat([{ id: null, l: 'Extra ' + i }]).slice(0, 6));
    const bo7 = t7.SP.pulseOf().poc.rows.find(x => x.l === 'Budget office');
    const r7 = t7.SP.takeSettings(file, 'APEX last.html');
    C.chk('§113 a page with six columns already leaves behind the cells of the two columns it does not have (Sustainment O&M and Support Equipment), and says how many', t7.SP.pulseOf().poc.cols.length === 6 && /2 contacts in columns past six left behind/.test(r7.message), r7.message);
    // §117 the same page with nothing else to take: no message, no date, no row, line or role it does not hold, only the
    // contacts in its two missing columns. The import once said nothing about them, since it took nothing
    const s8 = fresh(); s8.window.confirm = () => true;
    s8.SP.pulseSetCols([{ id: null, l: 'Support Equipment' }, { id: null, l: 'Test Equipment' }]);
    const c8 = s8.SP.pulseOf().poc.cols, bo8 = s8.SP.pulseOf().poc.rows.find(x => x.l === 'Budget office');
    s8.SP.pulseSetRow(bo8.id, { l: 'Budget office', c: { [c8[0].id]: { p: { n: 'Ana Cole', r: '', e: '' } }, [c8[1].id]: { p: { n: 'Ray Diaz', r: '', e: '' } } } });
    const t8 = fresh(); t8.window.confirm = () => true;
    for (let i = 0; i < 5; i++) t8.SP.pulseSetCols(t8.SP.pulseOf().poc.cols.concat([{ id: null, l: 'Extra ' + i }]).slice(0, 6));
    const before8 = K(t8.SP.pulseOf().poc);
    C.chk('(the page taking it has six columns, neither of the two)', t8.SP.pulseOf().poc.cols.length === 6 && !t8.SP.pulseOf().poc.cols.some(c => /Equipment/.test(c.l)));
    const r8 = t8.SP.takeSettings(s8.SP.savedHtml(), 'APEX last.html');
    C.chk('§117 an import that takes nothing still says what it left behind', r8.ok && /Sustainment Pulse \(0 messages, 0 dates, 0 parts of the points of contact; 2 contacts in columns past six left behind\)/.test(r8.message), r8.message);
    C.eq('§117 … and changes none of its contacts', K(t8.SP.pulseOf().poc), before8);
    C.eq('no script error in the §113 store checks', [t.errors, t6.errors, t7.errors, s8.errors, t8.errors].flat(), []);
    t.close(); t6.close(); t7.close(); s8.close(); t8.close(); void bo7;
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
    // §116 (Brad, 21 Dec 2026: "Go with the cards by office"): a card for each row, the lines for all PMOs the last card
    const cards = () => $$('#uiPlPoc > section.plo:not(.ploall)');
    const rowsTxt = () => cards().map(c => (c.querySelector('.ploh') || {}).textContent);
    const editOf = i => cards()[i].querySelector('.ploh [data-act=pledpoc]');
    const tagsOf = c => [...c.querySelectorAll('.plol > li')].map(li => li.className + ':' + (li.querySelector('.pltag') || {}).textContent);
    C.chk('§116 the contacts are a card for each row, the Budget office first, then the plan’s PMOs, each card’s name a button that edits its row', !SP.state.pulse && !$('#uiPlContacts table') && rowsTxt()[0] === 'Budget office'
      && rowsTxt().includes('Air Vehicle (AV)') && rowsTxt().includes('Propulsion (PP)') && cards().length === SP.pulseOf().poc.rows.length
      && cards().every((c, i) => c.querySelectorAll('.ploh [data-act=pledpoc]').length === 1 && editOf(i).textContent === rowsTxt()[i] && editOf(i).getAttribute('data-v') === SP.pulseOf().poc.rows[i].id)
      && !rowsTxt().includes('(no PMO)'), J(rowsTxt()));
    C.chk('§116 … with no one named, every card is the quiet one: it says so, with Add a contact opening that card’s row', cards().every((c, i) => c.classList.contains('ploempty') && !c.querySelector('.plol')
      && /^No one named yet · Add a contact$/.test((c.querySelector('.plonone') || {}).textContent) && (c.querySelector('.plonone button.ploadd[data-act=pledpoc]') || {}).getAttribute('data-v') === SP.pulseOf().poc.rows[i].id));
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
    C.chk('§111 Every date is shut until pressed: the button says how many, not pressed', !$('#uiPlTl') && !$('#uiPlAll') && $('[data-act=plall]').getAttribute('aria-pressed') === 'false'
      && $('[data-act=plall]').textContent === 'Every date (3)');
    await press('[data-act=plall]');
    C.chk('§111 … pressed, it shows every date and says it is on', !!$('#uiPlAll #uiPlTl') && $('[data-act=plall]').getAttribute('aria-pressed') === 'true');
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
    C.chk('Take it off removes it, and the keyboard goes to Add a date', SP.state.pulse.meet.length === 2 && !SP.state.pulse.meet.some(m => m.id === 'm2')
      && doc.activeElement && doc.activeElement.getAttribute('data-fkey') === 'pledmeet:new');
    // §111 an Other date through the form: its Name box shows when Other is chosen, and it must be filled
    await press('[data-act=pledmeet][data-v=""]');
    C.chk('§111 the form offers SFWG, SFCB and Other, and no Name box for an SFWG', J([...$('[data-f=k]').options].map(o => o.value)) === J(['sfwg', 'sfcb', 'other']) && !$('[data-f=n]'));
    type('[data-f=k]', 'other'); await settle();
    C.chk('§111 … choosing Other shows its Name box', !!$('[data-f=n]') && $('[data-f=k]').value === 'other');
    type('[data-f=d]', plus(today, 12)); type('[data-f=w]', 'Every PMO'); await press('[data-act=plsave]');
    C.chk('§111 … an Other date with no name is not saved, and the form says why', !!$('#uiPlErr') && $('#uiPlErr').textContent === 'Not saved: give the date a name (for example, Spend plans due).' && SP.state.pulse.meet.length === 2);
    type('[data-f=n]', 'Spend plans due'); await press('[data-act=plsave]');
    C.chk('§111 … named, it is saved as an Other date with its name', !$('#uiPlEd') && SP.state.pulse.meet.some(m => m.k === 'other' && m.n === 'Spend plans due' && m.d === plus(today, 12) && m.w === 'Every PMO'));
    // the clock and Coming up, against the dates as this check set them (today + 9 SFWG, + 12 Other, + 16 SFCB)
    const fyOf = d => +d.slice(5, 7) >= 10 ? +d.slice(0, 4) + 1 : +d.slice(0, 4), fy0 = fyOf(today) - 1 + '-10-01';
    const dz = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 864e5, len = dz(fyOf(today) + '-10-01') - dz(fy0), gone = dz(today) - dz(fy0);
    const dates = [[plus(today, 9), 'sfwg', 'SFWG', 9], [plus(today, 12), 'other', 'Spend plans due', 12], [plus(today, 16), 'sfcb', 'SFCB', 16]];
    const inYr = dates.filter(x => fyOf(x[0]) === fyOf(today));
    const svg = $('#uiPlClock');
    C.chk('§111 the clock: a picture drawn to its viewBox, labelled in words with the year, the part gone, today and the next date', !!svg && svg.getAttribute('role') === 'img' && svg.getAttribute('viewBox') === '0 0 400 400'
      && svg.getAttribute('aria-label').startsWith('FY' + String(fyOf(today)).slice(2) + ' as a clock, 1 October to 30 September: ' + Math.round(100 * gone / len) + '% of the year gone, today ')
      && svg.getAttribute('aria-label').includes(' Next: SFWG, '), svg && svg.getAttribute('aria-label'));
    C.eq('§111 … twelve months, October at the top', [...svg.querySelectorAll('text.plmon')].map(x => x.textContent), ['Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep']);
    // where a mark sits: its angle clockwise from the top, and its distance from the middle
    const polar = (x, y) => { const dx = x - 200, dy = y - 200; return [(Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360, Math.hypot(dx, dy)]; };
    const markAt = g => { const cs = g.querySelectorAll('circle'), c = cs[cs.length - 1], rc = g.querySelector('rect');
      return g.classList.contains('plmk-sfwg') ? polar(+c.getAttribute('cx'), +c.getAttribute('cy')) : polar(+rc.getAttribute('x') + 7, +rc.getAttribute('y') + 7); };
    const RING = { sfwg: 132, sfcb: 102, other: 162 };
    const marks = [...svg.querySelectorAll('g.plmk')];
    C.chk('§111 … one mark for each date in the year, drawn as its kind', marks.length === inYr.length && inYr.every(x => marks.filter(g => g.classList.contains('plmk-' + x[1])).length === 1), marks.length + ' of ' + inYr.length);
    const off = inYr.map(x => { const g = marks.find(m => m.classList.contains('plmk-' + x[1])), [a, r] = markAt(g), want = 360 * (dz(x[0]) - dz(fy0)) / len;
      return Math.min(Math.abs(a - want), 360 - Math.abs(a - want)) < 0.05 && Math.abs(r - RING[x[1]]) < 0.05 ? '' : x[2] + ' at ' + a.toFixed(2) + ' deg r ' + r.toFixed(1) + ', want ' + want.toFixed(2) + ' deg r ' + RING[x[1]]; }).filter(Boolean);
    C.eq('§111 … each at the angle its own day gives (days since 1 Oct over the year’s days), on its kind’s ring', off, []);
    const hand = svg.querySelector('g.plhandg line'), ha = polar(+hand.getAttribute('x2'), +hand.getAttribute('y2'))[0], hwant = 360 * gone / len;
    C.chk('§111 … the hand points at today', Math.min(Math.abs(ha - hwant), 360 - Math.abs(ha - hwant)) < 0.05, ha.toFixed(2) + ' want ' + hwant.toFixed(2));
    C.chk('§111 … the next date sits on a yellow ring; none is faded, none being past', svg.querySelectorAll('g.plmknext').length === (inYr.length ? 1 : 0)
      && (!inYr.length || svg.querySelector('g.plmknext').classList.contains('plmk-' + inYr[0][1])) && !svg.querySelector('g.plmkpast'));
    C.eq('§111 Coming up: the dates of the year in order, each named, with the days to it', $$('#uiPlCu > li').map(li => [li.querySelector('.plw b').textContent, li.querySelector('.pldue').textContent, li.className.match(/pl-(\w+)/)[1]]),
      inYr.map(x => [x[2], 'in ' + x[3] + ' days', x[1]]));
    // the past ones fade, and the last one held heads Coming up; a date in another year is not on the clock
    SP.pulseSetMeet(null, { d: plus(today, -3), k: 'sfcb', w: '' }); SP.pulseSetMeet(null, { d: plus(today, -20), k: 'sfwg', w: '' }); SP.pulseSetMeet(null, { d: plus(today, 400), k: 'sfwg', w: 'Next year' });
    click(doc.querySelector('#uiNav [data-v=pulse]')); await settle();
    const held = [plus(today, -20), plus(today, -3)].filter(d => fyOf(d) === fyOf(today));
    C.chk('§111 … the dates held this year are faded on the clock; next year’s is not drawn', $$('#uiPlClock g.plmkpast').length === held.length
      && $$('#uiPlClock g.plmk').length === inYr.length + held.length, $$('#uiPlClock g.plmk').length + ' marks');
    C.eq('§111 … Coming up starts with the last date held this year, marked held', $$('#uiPlCu > li').map(li => li.querySelector('.pldue').textContent).slice(0, 2),
      (held.length ? ['held'] : []).concat(inYr.map(x => 'in ' + x[3] + ' days')).slice(0, 2));
    C.chk('§111 … and Every date counts all six', $('[data-act=plall]').textContent === 'Every date (6)');
    for (const id of SP.pulseOf().meet.filter(m => m.d === plus(today, -3) || m.d === plus(today, -20) || m.d === plus(today, 400)).map(m => m.id)) SP.pulseDelMeet(id);
    // more than eight ahead: the rest are counted, and Every date holds them
    for (let i = 1; i <= 11; i++) SP.pulseSetMeet(null, { d: plus(today, 20 + i), k: 'other', n: 'Date ' + i });
    click(doc.querySelector('#uiNav [data-v=pulse]')); await settle();
    const ahead = dates.concat([...Array(11)].map((_, i) => [plus(today, 21 + i)])).filter(x => fyOf(x[0]) === fyOf(today)).length;
    C.chk('§111 … at most eight ahead are listed, and the rest are counted, pointing to Every date', $$('#uiPlCu > li').length === Math.min(8, ahead)
      && (ahead <= 8 || $('#uiPlRh .plmore').textContent === 'And ' + (ahead - 8) + ' more later in FY' + String(fyOf(today)).slice(2) + ': Every date lists them.'), $$('#uiPlCu > li').length + ' listed, ' + ahead + ' ahead');
    for (const id of SP.pulseOf().meet.filter(m => /^Date \d+$/.test(m.n || '')).map(m => m.id)) SP.pulseDelMeet(id);
    click(doc.querySelector('#uiNav [data-v=pulse]')); await settle();
    // contacts, through the form (§113: a row's name, a primary and an alternate in each column, or N/A)
    const avAt = rowsTxt().indexOf('Air Vehicle (AV)');
    click(cards()[avAt].querySelector('.ploadd') || editOf(avAt)); await settle();
    C.chk('§116 Add a contact on an empty card opens its row: its name, and a primary and an alternate under each column: its name, and a primary and an alternate under each column', $('#uiPlEd h4').textContent === 'The row Air Vehicle (AV)'
      && $('[data-f=l]').value === 'Air Vehicle (AV)' && $$('#uiPlEd fieldset legend').map(x => x.textContent).join('|') === 'O&M|Full Fund|Initial Spares|OPN'
      && $$('#uiPlEd input[type=text], #uiPlEd input[type=email]').length === 1 + 4 * 6 && $$('#uiPlEd input[type=checkbox]').length === 4);
    type('[data-f="om.p.n"]', 'Dana Reyes'); type('[data-f="om.p.r"]', 'Fin mgr'); type('[data-f="om.p.e"]', 'bad mail');
    type('[data-f="opn.p.n"]', 'Lee Tran'); await press('[data-act=plsave]');
    C.chk('a bad email is not saved, naming the column, and nothing is written', /^Not saved: O&M, primary: “bad mail” is not an email address/.test($("#uiPlErr").textContent) && !SP.state.pulse.poc, ($('#uiPlErr') || {}).textContent + ' / ' + J(SP.state.pulse));
    type('[data-f="om.p.e"]', 'd.reyes@example.mil'); type('[data-f="om.a.n"]', 'Jo Park'); type('[data-f="om.a.e"]', 'j.park@example.mil');
    const na = $('[data-f="sp.na"]'); na.checked = true; na.dispatchEvent(new W.Event('change', { bubbles: true })); await settle();
    C.chk('§113 N/A on a column takes its boxes away and keeps what was typed in the others', !$('[data-f="sp.p.n"]') && $('[data-f="om.a.n"]').value === 'Jo Park');
    await press('[data-act=plsave]');
    const avRow = cards()[avAt];
    C.chk('saved: the card shows each contact with role and an email link, the primary marked Primary (§118)', !$('#uiPlEd') && !avRow.classList.contains('ploempty') && !avRow.querySelector('.plonone')
      && (avRow.querySelector('li.pc0 .plpri .pln') || {}).textContent === 'Dana Reyes'
      && (avRow.querySelector('li.pc0 .plpri > .plkey:first-child') || {}).textContent === 'Primary' && (avRow.querySelector('li.pc3 .plpri > .plkey:first-child') || {}).textContent === 'Primary'
      && !$('#uiPulse .plav') && (avRow.querySelector('li.pc0 .plpri a') || { getAttribute: () => '' }).getAttribute('href') === 'mailto:d.reyes@example.mil'
      && (avRow.querySelector('li.pc3 .pln') || {}).textContent === 'Lee Tran' && !avRow.querySelector('li.pc3 a'));
    C.chk('§113 … the alternate under the primary, marked Alt, and N/A where it was ticked', (avRow.querySelector('li.pc0 .plalt > .plkey:first-child') || {}).textContent === 'Alt' && avRow.querySelectorAll('li.pc0 .plkey').length === 2
      && (avRow.querySelector('li.pc0 .plalt .pln') || {}).textContent === 'Jo Park' && (avRow.querySelector('li.pc2 .plnav') || {}).textContent === 'N/A' && !avRow.querySelector('li.pc2 .plp'));
    C.eq('§116 … the card lists only the columns that hold someone or N/A, in the columns’ order, each under a tag of its column’s colour', tagsOf(avRow),
      ['pc0:O&M', 'pc2:Initial Spares', 'pc3:OPN']);
    C.eq('§113 … stored as a primary and an alternate, and N/A', J(SP.pulseOf().poc.rows.find(x => x.l === 'Air Vehicle (AV)').c),
      J({ om: { p: { n: 'Dana Reyes', r: 'Fin mgr', e: 'd.reyes@example.mil' }, a: { n: 'Jo Park', r: '', e: 'j.park@example.mil' } }, sp: { na: true }, opn: { p: { n: 'Lee Tran', r: '', e: '' } } }));
    C.chk('§116 … and every other card stays the quiet one', cards().every((c, i) => i === avAt || c.classList.contains('ploempty')) && !$('#uiPlPocList'));
    // §113 the row renamed, moved and a new one added; the columns renamed, one added, one taken off with its contacts
    click(editOf(avAt)); await settle();
    type('[data-f=l]', 'Air Vehicle Office'); await press('[data-act=plsave]');
    C.chk('§113 a row renamed keeps its place and its contacts', rowsTxt()[avAt] === 'Air Vehicle Office' && /Dana Reyes/.test(cards()[avAt].textContent));
    click(editOf(avAt)); await settle(); await press('[data-act=plmove][data-v="-1"]');
    C.chk('§113 Move up moves it one place, the form staying open on it', rowsTxt()[avAt - 1] === 'Air Vehicle Office' && !!$('#uiPlEd') && /Moved up/.test(doc.getElementById('uiMsg') ? doc.getElementById('uiMsg').textContent : 'Moved up'));
    await press('[data-act=plcancel]');
    const nBefore = rowsTxt().length;
    await press('[data-act=pladd][data-v=poc]');
    type('[data-f=l]', 'Air Vehicle Office'); await press('[data-act=plsave]');
    C.chk('§113 a second row of the same name is refused, naming it', /^Not saved: there is already a row named “Air Vehicle Office”/.test($('#uiPlErr').textContent));
    type('[data-f=l]', 'Test Equipment (TE)'); type('[data-f="ff.p.n"]', 'Ivy Moss'); await press('[data-act=plsave]');
    C.chk('§113 Add a row adds it at the end', rowsTxt().length === nBefore + 1 && rowsTxt().slice(-1)[0] === 'Test Equipment (TE)');
    await press('[data-act=pladd][data-v=cols]');
    C.chk('§113 Columns… lists the four and two empty boxes', $$('#uiPlEd [data-f^=c]').map(x => x.value).join('|') === 'O&M|Full Fund|Initial Spares|OPN||');
    type('[data-f=c0]', 'Operations & Maintenance'); type('[data-f=c4]', 'Support Equipment'); type('[data-f=c3]', '');
    let asked = ''; W.confirm = q => { asked = q; return false; };
    await press('[data-act=plsave]');
    C.chk('§113 emptying a column with contacts asks first, counting them; No changes nothing', /^Take off the contact in the column you emptied\?$/.test(asked) && !!$('#uiPlEd')
      && J(SP.pulseOf().poc.cols.map(c => c.l)) === J(['O&M', 'Full Fund', 'Initial Spares', 'OPN']), asked);
    W.confirm = () => true; await press('[data-act=plsave]');
    const ids = SP.pulseOf().poc.cols.map(c => c.id);
    C.chk('§113 … Yes: the renamed column keeps its id and contacts, the emptied one goes, the new one is added with an id of its own',
      J(SP.pulseOf().poc.cols.map(c => c.l)) === J(['Operations & Maintenance', 'Full Fund', 'Initial Spares', 'Support Equipment'])
      && J(tagsOf(cards()[rowsTxt().indexOf('Air Vehicle Office')])) === J(['pc0:Operations & Maintenance', 'pc2:Initial Spares'])
      && J(tagsOf(cards()[rowsTxt().indexOf('Test Equipment (TE)')])) === J(['pc1:Full Fund'])
      && J(ids.slice(0, 3)) === J(['om', 'ff', 'sp']) && /^c\d+$/.test(ids[3]), J(ids) + ' ' + J(cards().map(tagsOf)));
    C.chk('§113 … and the contact under the column taken off is gone with it', !/Lee Tran/.test($('#uiPlPoc').textContent) && /Dana Reyes/.test($('#uiPlPoc').textContent));
    // §113 a line for all PMOs, roles, the note
    await press('[data-act=pladd][data-v=all]');
    type('[data-f=l]', 'Initial Spares'); type('[data-f="a.n"]', 'Kim Patel'); await press('[data-act=plsave]');
    C.chk('§113 an alternate with no primary is refused', /^Not saved: the alternate needs a primary contact first/.test($('#uiPlErr').textContent));
    type('[data-f="p.n"]', 'Lee Tran'); type('[data-f="p.e"]', 'l.tran@example.mil'); await press('[data-act=plsave]');
    C.chk('§113 the line shows under All PMOs, the primary and the alternate', /^Initial SparesPrimaryLee Tranl\.tran@example\.milAltKim Patel$/.test(($('#uiPlAllPmo li') || {}).textContent), $('#uiPlAllPmo') && $('#uiPlAllPmo').textContent);
    C.chk('§116 … All PMOs is the last card, after every row’s, its line’s subject a tag that edits it', ($('#uiPlPoc') || {}).lastElementChild === $('#uiPlAllPmo') && ($('#uiPlAllPmo .ploh') || {}).textContent === 'All PMOs'
      && !!$('#uiPlAllPmo li > .pltag.pltagn > button[data-act=pledall]') && $$('#uiPlPoc > section.plo').length === cards().length + 1);
    await press('[data-act=pladd][data-v=role]'); type('[data-f=r]', 'Branch Chief'); type('[data-f=n]', 'Alex Moreau'); await press('[data-act=plsave]');
    await press('[data-act=pladd][data-v=role]'); type('[data-f=r]', 'Deputy'); type('[data-f=n]', ''); await press('[data-act=plsave]');
    C.chk('§113 a role with no one holding it is refused, saying to write VACANT', /VACANT when no one does/.test($('#uiPlErr').textContent));
    type('[data-f=n]', 'VACANT'); await press('[data-act=plsave]');
    C.chk('§113 the roles in the keeper’s order, VACANT marked', J($$('#uiPlRoles li b').map(b => b.textContent)) === J(['Branch Chief', 'Deputy']) && !!$('#uiPlRoles li:nth-child(2) .plvac'));
    // §115 (Brad, 21 Dec 2026, with his slide): a box each, under Key leadership and roles; in each box the position first, a
    // button with the pencil, then who holds it
    C.eq('§115 the roles are boxes under “Key leadership and roles”: in each the position (pressable, with its pencil), then who holds it',
      [($('#uiPlRoles') || {}).previousElementSibling && $('#uiPlRoles').previousElementSibling.textContent,
        $$('#uiPlRoles > li').map(li => [...li.children].map(c => c.tagName + (c.querySelector('button.plnm .plpen') ? '+pen' : '') + ':' + c.textContent))],
      ['Key leadership and roles', [['B+pen:Branch Chief', 'SPAN:Alex Moreau'], ['B+pen:Deputy', 'SPAN:VACANT']]]);
    click($$('#uiPlRoles [data-act=pledrole]')[1]); await settle(); await press('[data-act=plmove][data-v="-1"]'); await press('[data-act=plcancel]');
    C.eq('§113 a role moved up', $$('#uiPlRoles li b').map(b => b.textContent), ['Deputy', 'Branch Chief']);
    click($$('#uiPlRoles [data-act=pledrole]')[0]); await settle();
    asked = ''; W.confirm = q => { asked = q; return true; }; await press('[data-act=pldel]');
    C.chk('§113 a role taken off, after asking', asked === 'Take the role “Deputy” off?' && J($$('#uiPlRoles li b').map(b => b.textContent)) === J(['Branch Chief']));
    await press('[data-act=pladd][data-v=note]'); type('[data-f=t]', 'Takes effect 1 January'); await press('[data-act=plsave]');
    C.chk('§113 the line under the contacts', ($('#uiPlNote') || {}).textContent === 'Takes effect 1 January');
    const at = el => [...$('#uiPlContacts').querySelectorAll('*')].indexOf(el);
    C.chk('§116 the key leadership and roles first, then the cards, then the note', at($('#uiPlRoles')) > -1 && at($('#uiPlRoles')) < at($('#uiPlPoc')) && at($('#uiPlPoc')) < at($('#uiPlNote')),
      [at($('#uiPlRoles')), at($('#uiPlPoc')), at($('#uiPlNote'))].join());
    // §113 a row taken off, after a question that counts its contacts
    const avNow = rowsTxt().indexOf('Air Vehicle Office');
    click(editOf(avNow)); await settle();
    asked = ''; W.confirm = q => { asked = q; return false; }; await press('[data-act=pldel]');
    C.chk('§113 taking a row off asks first, counting its contacts; No keeps it', asked === 'Take the row “Air Vehicle Office” off the points of contact?\n\nIts 2 contacts go with it.' && rowsTxt().includes('Air Vehicle Office'), asked);
    W.confirm = () => true; await press('[data-act=pldel]');
    C.chk('§113 … Yes takes it off', !rowsTxt().includes('Air Vehicle Office') && !$('#uiPlEd'));
    W.confirm = () => true;
    // no picker narrows the contacts: the page has no filter bar to carry a chip and Clear all (§78)
    C.chk('the contacts have no picker: every row is a card', !$('#uiPlContacts select') && cards().length === SP.pulseOf().poc.rows.length)
    C.eq('no script error on the keeper’s page', tt.errors.filter(e => !/^Not implemented/.test(String(e))), []);

    // the copy shows it all and changes none of it
    const vo = loadTool({ html: SP.viewOnlyHtml(NOW) }); const vd = vo.window.document;
    for (let i = 0; i < 200 && !vd.getElementById('uiMain'); i++) await settle(5);
    await settle(40);
    vd.querySelector('#uiNav [data-v=pulse]').dispatchEvent(new vo.window.MouseEvent('click', { bubbles: true })); await settle();
    const vm = vd.getElementById('uiMain');
    vm.querySelector('[data-act=plall]').dispatchEvent(new vo.window.MouseEvent('click', { bubbles: true })); await settle();
    C.eq('a view-only copy: Sustainment Pulse first under Briefing there too', [...vd.querySelectorAll('#uiNav .navg[aria-label=Briefing] button')].map(b => b.textContent)[0], 'Pulse');
    C.chk('… it shows the message, the dates and the contacts', vm.querySelector('#uiPlMsg h3.plhead').textContent === 'Confirm award dates <b>now</b>'
      && vm.querySelectorAll('#uiPlTl li.plm').length === 3 && !!vm.querySelector('#uiPlClock') && /Ivy Moss/.test(vm.querySelector('#uiPlPoc').textContent)
      && /Lee Tran/.test((vm.querySelector('#uiPlAllPmo') || {}).textContent) && /Branch Chief/.test((vm.querySelector('#uiPlRoles') || {}).textContent) && (vm.querySelector('#uiPlNote') || {}).textContent === 'Takes effect 1 January');
    C.chk('… and draws no button that writes, edits or adds', !vm.querySelector('[data-act=pledmsg], [data-act=pledmeet], [data-act=pledpoc], [data-act=pledall], [data-act=pledrole], [data-act=pladd], [data-act=plmove], [data-act=plsave], [data-act=pldel], #uiPlEd'));
    C.chk('§116 … its cards are the same, a card’s name plain words, an empty card saying so with nothing to press',
      [...vm.querySelectorAll('#uiPlPoc > section.plo:not(.ploall) .ploh')].map(h => h.innerHTML).join('|') === SP.pulseOf().poc.rows.map(r => r.l).join('|')
      && [...vm.querySelectorAll('#uiPlPoc .ploempty')].length > 0 && [...vm.querySelectorAll('#uiPlPoc .ploempty .plonone')].every(x => x.innerHTML === 'No one named yet')
      && !vm.querySelector('#uiPlPoc button'));
    C.eq('§115 … its roles are the same boxes, the position as plain words with no pencil', [...vm.querySelectorAll('#uiPlRoles > li')].map(li => [...li.children].map(c => c.tagName + ':' + c.innerHTML)), [['B:Branch Chief', 'SPAN:Alex Moreau']]);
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
