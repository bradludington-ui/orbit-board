// The save state beside Save is never "Saved" when the store cannot say (review B, code quality). ui_saveText asked the store
// for saveStatus, then isDirty; a throw from both was swallowed and read as saved, so the page said "Saved", and hid it,
// over work that may never have been saved. Now it says it cannot tell, shown and marked as work not yet saved is. The store
// answering, or one of its two answering, is read as before. Invented data.
//
//   node apex/test/save-text.test.mjs
process.env.TZ = 'America/New_York';
import { loadTool, pageHtml, checks } from './harness.mjs';

const C = checks('save-text');
const J = x => JSON.stringify(x);
const settle = (ms = 40) => new Promise(res => setTimeout(res, ms));
const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description', 'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC',
  'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code', 'IPT', 'Spares WBS', 'Quantity', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];   // CONTRACT §2, restated
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => (o[h] === undefined ? '' : String(o[h]))).join(','))).join('\n');
const OM = [{ FY: 2027, 'CCaR No': 'K1', Title: 'Lark Repair', Budget: 'USAF O&M- Tessa Base Discretionary', 'Plan Event': 'Lot 1', Date: '2027-01-15', Amount: '1000000', Alloc: 'Not Allocated', PMO: 'Air Vehicle (AV)' }];

const tt = loadTool({ html: pageHtml({}) });
const W = tt.window, doc = W.document, SP = tt.SP;
const boom = () => { throw new Error('the store could not say'); };
// the save state as drawn: its words, whether it is shown, and whether it is marked clean
const state = async () => { tt.ev('ui_render()'); await settle(); const e = doc.getElementById('uiSave'); return [e.textContent, !e.hidden, e.classList.contains('clean')]; };
try {
  SP.applyImport(await SP.parseFiles([{ name: 'om.csv', data: csv(OM) }], { now: '2026-11-09T12:00:00.000Z' }));
  SP.setSettings({ asOf: '2026-10' });
  await settle(60);
  const status = SP.saveStatus, dirty = SP.isDirty;
  C.eq('the store answers: an import not yet saved is Unsaved changes, shown', await state(), ['Unsaved changes', true, false]);
  // both throw: never "Saved"
  SP.saveStatus = boom; SP.isDirty = boom;
  C.eq('saveStatus and isDirty both throw: the page says it cannot tell, shown and not marked clean', await state(), ['Cannot tell if saved', true, false]);
  // both missing (a store without them)
  SP.saveStatus = undefined; SP.isDirty = undefined;
  C.eq('… and with neither there, the same', await state(), ['Cannot tell if saved', true, false]);
  // one of the two answering is read as before
  SP.saveStatus = boom; SP.isDirty = () => true;
  C.eq('saveStatus throws and isDirty says unsaved: Unsaved changes, as before', await state(), ['Unsaved changes', true, false]);
  SP.isDirty = () => false;
  const sv = await state();
  C.eq('saveStatus throws and isDirty says saved: Saved, as before, marked clean and shown only while Manage data is open', [sv[0], sv[2], sv[1] === !!tt.ev('ui.manage')], ['Saved', true, true]);
  SP.saveStatus = () => 'downloaded';
  C.eq('saveStatus says downloaded: as before', (await state())[0], 'Downloaded, not in the file yet');
  SP.saveStatus = status; SP.isDirty = dirty;
  C.eq('the store back: Unsaved changes', (await state())[0], 'Unsaved changes');
  C.eq('no script error', tt.errors.filter(e => !/^Not implemented/.test(String(e))), []);
} catch (e) {
  C.chk('the run stopped before the end: ' + String((e && e.stack) || e).split('\n').slice(0, 3).join(' | '), false);
} finally {
  tt.close();
}
C.done();
