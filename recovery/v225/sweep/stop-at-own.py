# Stops a running sweep once every id of its own share is recorded, so the ids past its share,
# which another machine runs, are not run twice. Nothing is restarted and no result is lost:
# what the sweep is running when it stops is on the other machine's list.
#   python3 -I stop-at-own.py <own-ids.txt> <results.jsonl> <sweep.pid> <stopper.log>
# sweep.pid holds the pid of the `sh -c` that runs sweep-shards.mjs. Checked once a minute.
# Stops by pid only: the sweep first (paused, so it can start nothing more, then SIGTERM),
# then each suite it was running. sweep.done then reads "exit 130", which is the finish.
import json, os, signal, subprocess, sys, time

own_f, res_f, pid_f, log_f = sys.argv[1:5]
own = [l.strip() for l in open(own_f) if l.strip()]

def log(s):
    with open(log_f, 'a') as f:
        f.write(time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()) + ' ' + s + '\n')

def left():
    seen = set()
    try:
        with open(res_f) as f:
            for l in f:
                try: seen.add(json.loads(l)['id'])
                except Exception: pass          # a line still being written
    except FileNotFoundError:
        return len(own)
    return sum(1 for i in own if i not in seen)

def kids(pid):
    r = subprocess.run(['pgrep', '-P', str(pid)], capture_output=True, text=True)
    return [int(x) for x in r.stdout.split()]

def cmd(pid):
    try:
        with open('/proc/%d/cmdline' % pid, 'rb') as f: return f.read().decode(errors='replace')
    except OSError: return ''

log('watching: %d own ids, %d not yet recorded' % (len(own), left()))
while True:
    if left() == 0:
        try: sh = int(open(pid_f).read().strip())
        except Exception: sh = None
        nodes = [p for p in kids(sh) if 'sweep-shards' in cmd(p)] if sh else []
        for node in nodes:
            os.kill(node, signal.SIGSTOP)
            running = kids(node)
            os.kill(node, signal.SIGTERM)
            os.kill(node, signal.SIGCONT)
            for c in running:
                try: os.kill(c, signal.SIGTERM)
                except ProcessLookupError: pass
            log('every own id recorded: stopped sweep %d and the %d suite(s) it was running %s' % (node, len(running), running))
        if not nodes:
            log('every own id recorded; no sweep was running')
        break
    time.sleep(60)
