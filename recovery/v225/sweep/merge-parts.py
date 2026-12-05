# The sweep's four parts, checked and (with --write) merged into this machine's results.jsonl.
#   python3 -I merge-parts.py           report each part: recorded of its own share, and what is left
#   python3 -I merge-parts.py --write   only when every part is complete: back up results.jsonl, add
#                                       every other part's result whose id is not there yet, and name
#                                       any id two machines recorded with different statuses
# A is this machine (run/results.jsonl; its share is ids-a-own.txt). B, C and D are read from their
# branches in /home/user/orbit-board, fetched here. Changes nothing but results.jsonl, and that only
# with --write.
import json, os, subprocess, sys, time

OUT = '/home/user/sweep-out'
REPO = '/home/user/orbit-board'
RES = OUT + '/run/results.jsonl'
# B and C each run a second list after their own share (5 Dec, D's list cut at 273): a part's share
# here is all of its files. D, finished first (22:24 UTC), runs ids-d2.txt: A's last id and C's last.
PARTS = [('B', ['ids-b-own.txt', 'ids-b2.txt']), ('C', ['ids-c-own.txt', 'ids-c2.txt']), ('D', ['ids-d-own.txt', 'ids-d2.txt'])]

def ids(name):
    return [l.strip() for l in open(os.path.join(OUT, name)) if l.strip()]

def rows(text):
    # each result with its line as written, so a merged file keeps every line byte for byte
    out = []
    for l in text.splitlines():
        if l.strip():
            r = json.loads(l); r['_line'] = l.rstrip('\n'); out.append(r)
    return out

def part_rows(p):
    br = 'ccr-d04818fa-1edv6r-sweep-' + p.lower()
    f = subprocess.run(['git', '-C', REPO, 'fetch', '-q', 'origin', br], capture_output=True, text=True)
    if f.returncode != 0:
        return None, 'fetch failed: ' + (f.stderr.strip().splitlines() or ['?'])[-1]
    s = subprocess.run(['git', '-C', REPO, 'show', 'FETCH_HEAD:recovery/v225/sweep-%s/results.jsonl' % p.lower()],
                       capture_output=True, text=True)
    if s.returncode != 0:
        return [], 'no results pushed yet'
    when = subprocess.run(['git', '-C', REPO, 'log', '-1', '--format=%cI %s', 'FETCH_HEAD'], capture_output=True, text=True).stdout.strip()
    return rows(s.stdout), when

a = rows(open(RES).read())
share = {'A': ids('ids-a-own.txt')}
got = {'A': a}
note = {'A': 'this machine'}
for p, fs in PARTS:
    share[p] = [i for f in fs for i in ids(f)]
    got[p], note[p] = part_rows(p)

complete = True
for p in ['A', 'B', 'C', 'D']:
    if got[p] is None:
        print('%s: %s' % (p, note[p])); complete = False; continue
    seen = {r['id'] for r in got[p]}
    left = [i for i in share[p] if i not in seen]
    odd = [r['id'] + ' ' + r['status'] for r in got[p] if r['status'] not in ('caught', 'equivalent')]
    print('%s: %d of %d recorded, %d left  (%s)' % (p, len(share[p]) - len(left), len(share[p]), len(left), note[p]))
    if p != 'A' and odd:
        print('   not caught: ' + '; '.join(odd))
    if left: complete = False

alls = ids('ids-all.txt')
if '--write' not in sys.argv:
    print('complete' if complete else 'not complete'); sys.exit(0)
if not complete:
    print('not complete: nothing written'); sys.exit(1)

have = {}
merged = []
clash = []
for r in a:
    if r['id'] in have:
        if have[r['id']]['status'] != r['status']:
            clash.append('%s: recorded twice here, %s and %s' % (r['id'], have[r['id']]['status'], r['status']))
        continue
    have[r['id']] = r; merged.append(r)
for p, _ in PARTS:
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
