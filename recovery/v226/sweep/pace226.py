# Pace of the v2.26 sweep: prices every id left on each machine and divides by what each machine has done per hour.
import json, subprocess, sys, statistics as st
REPO='/home/user/orbit-board'; OUT='/home/user/sweep226-out'
old={}
for l in open(REPO+'/recovery/v225/sweep/results.jsonl'):
    if l.strip():
        r=json.loads(l); old[r['id']]=r
import os
def _rd(n): return [l.strip() for l in open(n) if l.strip()] if os.path.exists(n) else []
def ids(x): return (_rd('%s/ids-%s-own.txt'%(OUT,x)) or _rd('%s/ids-%s.txt'%(OUT,x)))+_rd('%s/ids-%s2.txt'%(OUT,x))+_rd('%s/ids-%s3.txt'%(OUT,x))   # after a cut: own list up to the cut, plus any list given
def rows(t):
    o=[]
    for l in t.splitlines():
        try: o.append(json.loads(l))
        except Exception: pass
    return o
def at(x, rev):
    s=subprocess.run(['git','-C',REPO,'show','%s:recovery/v226/sweep-%s/results.jsonl'%(rev,x)],capture_output=True,text=True)
    return rows(s.stdout) if s.returncode==0 else []
def cat(i):
    o=old.get(i)
    if not o: return 'new'
    return {'caught':'was-caught','equivalent':'was-equiv'}.get(o['status'],'was-surv')
# every machine's rows now, and at earlier pushes (for a window)
now={'a':rows(open(OUT+'/run/results.jsonl').read())}
hist={}
for x in 'bcd':
    br='ccr-d04818fa-1edv6r-sweep226-'+x
    subprocess.run(['git','-C',REPO,'fetch','-q','origin',br])
    log=subprocess.run(['git','-C',REPO,'log','--format=%H %cI','FETCH_HEAD','-3'],capture_output=True,text=True).stdout.split('\n')
    revs=[l.split() for l in log if l.strip()]
    hist[x]=[(t,len(at(x,h))) for h,t in revs]
    now[x]=at(x,revs[0][0])
alld=[r for x in now for r in now[x]]
# what each category really costs now
obs={}
for r in alld:
    c=cat(r['id']); o=old.get(r['id'])
    obs.setdefault(c,[]).append((r['ms'], o['ms'] if o else None))
cm5=st.mean(o['ms'] for o in old.values() if o['status']=='caught')
print('5 Dec caught mean %.1f min'%(cm5/60000))
for c,v in sorted(obs.items()):
    ratio=sum(a for a,b in v if b)/sum(b for a,b in v if b) if any(b for a,b in v) else float('nan')
    print('  %-11s n=%3d  now mean %.1f min   now/5Dec %.2f'%(c,len(v),st.mean(a for a,b in v)/60000,ratio))
rat={c:(sum(a for a,b in v if b)/sum(b for a,b in v if b) if any(b for a,b in v) else 1.0) for c,v in obs.items()}
survmean=st.mean(a for a,b in obs.get('was-surv',[(3.6e6,None)]))
newmean=st.mean(a for a,b in obs['new']) if len(obs.get('new',[]))>=5 else cm5
def price(i):
    c=cat(i); o=old.get(i)
    if c=='was-surv': return survmean
    if c=='new': return newmean
    return o['ms']*rat.get(c,1.0)
print('pricing: was-surv %.1f min, new %.1f min'%(survmean/60000,newmean/60000))
tot=0
for x in 'abcd':
    done={r['id'] for r in now[x]}; left=[i for i in ids(x) if i not in done]
    rem=sum(price(i) for i in left)/3.6e6
    cats={}
    for i in left: cats[cat(i)]=cats.get(cat(i),0)+1
    print('%s: done %d, left %d (%s), left priced %.0f job-hours'%(x.upper(),len(done),len(left),', '.join('%s %d'%kv for kv in sorted(cats.items())),rem))
    tot+=rem
print('all left %.0f job-hours'%tot)
print('pushes:',json.dumps(hist))
json.dump({x:[r['id'] for r in now[x]] for x in now},open('/tmp/claude-0/-home-user/644eb7fa-b525-5522-9b60-64274b1ba160/scratchpad/pace/done.json','w'))
# throughput: job-hours finished per wall hour, over the window between pushes (A: since its ids began)
from datetime import datetime, timezone, timedelta
def ts(s): return datetime.fromisoformat(s)
EST=timezone(timedelta(hours=-5))
nowt=datetime.now(timezone.utc)
for x in 'abcd':
    done={r['id'] for r in now[x]}; left=[i for i in ids(x) if i not in done]
    rem=sum(price(i) for i in left)/3.6e6
    if x=='a':
        t0=ts('2026-12-17T13:43:33+00:00'); t1=nowt; win=now[x]
        # A: also the last two hours alone (rows 34..)
        w2=now[x][33:]; t2=ts('2026-12-17T16:57:00+00:00')
        p2=sum(r['ms'] for r in w2)/3.6e6/((t1-t2).total_seconds()/3600)
    else:
        (t1s,n1),(_,_),(t0s,n0)=hist[x][0],hist[x][1],hist[x][2]
        t0,t1=ts(t0s),ts(t1s); win=now[x][n0:n1]
        (t2s,n2)=hist[x][1]; w2=now[x][n2:n1]; t2=ts(t2s)
        p2=sum(r['ms'] for r in w2)/3.6e6/((t1-t2).total_seconds()/3600)
    hrs=(t1-t0).total_seconds()/3600
    p=sum(r['ms'] for r in win)/3.6e6/hrs
    fin=nowt+timedelta(hours=rem/p)
    print('%s: %d done in window of %.1f h -> %.2f job-h per hour (last 2 h: %.2f); %.0f job-h left -> %.0f h -> %s EST'%(
        x.upper(),len(win),hrs,p,p2,rem,rem/p,fin.astimezone(EST).strftime('%a %d %b %I %p')))
