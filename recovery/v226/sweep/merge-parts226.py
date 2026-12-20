# The v2.26 sweep's four parts (17 Dec 2026), checked and (with --write) merged into this machine's results.jsonl.
#   python3 -I merge-parts226.py           report each part: recorded of its own share, what is left, what was not caught
#   python3 -I merge-parts226.py --write   only when every part is complete: back up results.jsonl, add every other
#                                          part's result whose id is not there yet, and name any id two machines
#                                          recorded with different statuses
# A is this machine (run/results.jsonl; its share is ids-a.txt, plus any ids-a2.txt and ids-a3.txt). B, C and D are read from their
# branches (ccr-d04818fa-1edv6r-sweep226-<x>, file recovery/v226/sweep-<x>/results.jsonl), fetched into
# /home/user/orbit-board. A part's share is ids-<x>.txt plus any ids-<x>2.txt and ids-<x>3.txt (lists given it after a rebalance);
# after a cut, ids-<x>-own.txt (ids-<x>.txt up to the cut; the rest moved to another part's ids-<y>2.txt or ids-<y>3.txt) replaces ids-<x>.txt.
# Changes nothing but results.jsonl, and that only with --write. Adapted from recovery/v225/sweep/merge-parts.py.
import json, os, subprocess, sys, time

OUT = '/home/user/sweep226-out'
REPO = '/home/user/orbit-board'
RES = OUT + '/run/results.jsonl'

def ids(name):
    p = os.path.join(OUT, name)
    return [l.strip() for l in open(p) if l.strip()] if os.path.exists(p) else []

def rows(text):
    # each result with its line as written, so a merged file keeps every line byte for byte
    out = []
    for l in text.splitlines():
        if l.strip():
            try: r = json.loads(l)
            except ValueError: continue      # a line still being written
            r['_line'] = l.rstrip('\n'); out.append(r)
    return out

def part_rows(p):
    br = 'ccr-d04818fa-1edv6r-sweep226-' + p.lower()
    f = subprocess.run(['git', '-C', REPO, 'fetch', '-q', 'origin', br], capture_output=True, text=True)
    if f.returncode != 0:
        return None, 'fetch failed: ' + (f.stderr.strip().splitlines() or ['?'])[-1]
    s = subprocess.run(['git', '-C', REPO, 'show', 'FETCH_HEAD:recovery/v226/sweep-%s/results.jsonl' % p.lower()],
                       capture_output=True, text=True)
    if s.returncode != 0:
        return [], 'no results pushed yet'
    when = subprocess.run(['git', '-C', REPO, 'log', '-1', '--format=%cI %s', 'FETCH_HEAD'], capture_output=True, text=True).stdout.strip()
    return rows(s.stdout), when

a = rows(open(RES).read()) if os.path.exists(RES) else []
share, got, note = {}, {'A': a}, {'A': 'this machine'}
for p in 'ABCD':
    share[p] = (ids('ids-%s-own.txt' % p.lower()) or ids('ids-%s.txt' % p.lower())) + ids('ids-%s2.txt' % p.lower()) + ids('ids-%s3.txt' % p.lower())
for p in 'BCD':
    got[p], note[p] = part_rows(p)

complete = True
for p in 'ABCD':
    if got[p] is None:
        print('%s: %s' % (p, note[p])); complete = False; continue
    seen = {r['id'] for r in got[p]}
    left = [i for i in share[p] if i not in seen]
    odd = [r['id'] + ' ' + r['status'] for r in got[p] if r['status'] not in ('caught', 'equivalent')]
    print('%s: %d of %d recorded, %d left  (%s)' % (p, len(share[p]) - len(left), len(share[p]), len(left), note[p]))
    if odd:
        print('   not caught: ' + '; '.join(odd))
    if left: complete = False

alls = ids('ids-all.txt')
# the shares must cover ids-all.txt: an id in no share would never run (a gap); one in two runs twice (overlap, allowed)
_n = {}
for p in 'ABCD':
    for i in share[p]: _n[i] = _n.get(i, 0) + 1
_gap = [i for i in alls if i not in _n]; _extra = [i for i in _n if i not in set(alls)]; _twice = [i for i, k in _n.items() if k > 1]
if _gap or _extra:
    print('shares do not cover ids-all.txt: %d in no share (%s); %d not in ids-all.txt (%s)' % (len(_gap), ', '.join(_gap[:5]), len(_extra), ', '.join(_extra[:5])))
    complete = False
if _twice: print('in two shares (run twice): %d (%s)' % (len(_twice), ', '.join(_twice[:5])))
if '--write' not in sys.argv:
    print('complete' if complete else 'not complete'); sys.exit(0)
if not complete:
    print('not complete: nothing written'); sys.exit(1)

have, merged, clash = {}, [], []
for r in a:
    if r['id'] in have:
        if have[r['id']]['status'] != r['status']:
            clash.append('%s: recorded twice here, %s and %s' % (r['id'], have[r['id']]['status'], r['status']))
        continue
    have[r['id']] = r; merged.append(r)
for p in 'BCD':
    for r in got[p]:
        if r['id'] in have:
            if have[r['id']]['status'] != r['status']:
                clash.append('%s: %s here, %s on %s' % (r['id'], have[r['id']]['status'], r['status'], p))
            continue
        have[r['id']] = r; merged.append(r)
dups = len(a) - len({r['id'] for r in a})
missing = [i for i in alls if i not in have]
bak = RES + '.pre-merge.%d' % int(time.time())
os.replace(RES, bak)
with open(RES, 'w') as f:
    for r in merged: f.write(r['_line'] + '\n')
print('merged: %d lines (was %d; backup %s); %d of %d ids recorded, %d missing; %d duplicate id(s) already here'
      % (len(merged), len(a), bak, len(alls) - len(missing), len(alls), len(missing), dups))
for c in clash: print('   recorded differently: ' + c)
for i in missing[:20]: print('   missing: ' + i)
