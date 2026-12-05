#!/usr/bin/env node
// Runs every apex/test/*.test.mjs, one process each, in file-name order, and fails if any fails.
//   node apex/test/run-all.mjs            all of them
//   node apex/test/run-all.mjs engine     only the files whose name contains "engine"
import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const filter = process.argv.slice(2);
const files = readdirSync(HERE).filter(f => f.endsWith('.test.mjs')).sort()
  .filter(f => !filter.length || filter.some(x => f.includes(x)));
// On GitHub (.github/workflows/apex-tests.yml) each file's output is also read, so a failing file's failing checks are written
// as an annotation, which the pull request shows beside the run and the checks API serves without the log. A step keeps ten
// such annotations: the first nine failing files get one each, and the last says how many failed, naming them all.
const CI = process.env.GITHUB_ACTIONS === 'true';
const enc = (s, prop) => { s = String(s).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A'); return prop ? s.replace(/:/g, '%3A').replace(/,/g, '%2C') : s; };
let bad = 0;
const failed = [];
for (const f of files) {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, ['--max-old-space-size=4096', join(HERE, f)], CI ? { encoding: 'utf8', maxBuffer: 1 << 28 } : { stdio: 'inherit' });
  if (CI) { process.stdout.write(r.stdout || ''); process.stderr.write(r.stderr || ''); }
  const s = ((Date.now() - t0) / 1000).toFixed(1);
  if (r.status !== 0) {
    bad++; failed.push(f); console.log('✗ ' + f + ' failed (exit ' + r.status + ', ' + s + ' s)');
    if (CI && failed.length < 10) {
      const out = (r.stdout || '') + (r.stderr || ''), lines = out.split('\n');
      const why = lines.filter(l => /^\s*✗ /.test(l)).slice(0, 12);
      console.log('::error title=' + enc(f + ' failed', true) + '::' + enc((why.length ? why : lines.filter(Boolean).slice(-12)).join('\n').slice(0, 6000)));
    }
  }
  else console.log('✓ ' + f + ' (' + s + ' s)');
}
if (!files.length) { console.log('no test files matched'); process.exit(1); }
console.log(bad ? bad + ' of ' + files.length + ' test files FAILED' : 'all ' + files.length + ' test files passed');
if (CI && bad) console.log('::error title=' + enc('APEX tests', true) + '::' + enc(bad + ' of ' + files.length + ' test files failed: ' + failed.join(', ')));
process.exit(bad ? 1 : 0);
