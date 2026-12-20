# A range for the finish: each 5 Dec catching suite priced as it runs now (model 0 = pace226.py's one ratio; 1 = import-caught +N min; 2 = import- and recon-caught +N min, new ids as board). Changes nothing.
import json, os, subprocess, statistics as st, datetime as dt
REPO='/home/user/orbit-board'; OUT='/home/user/sweep226-out'
old={json.loads(l)['id']:json.loads(l) for l in open(REPO+'/recovery/v225/sweep/results.jsonl') if l.strip()}
def rows(t): return [json.loads(l) for l in t.splitlines() if l.strip().startswith('{')]
def _rd(n): return [l.strip() for l in open(n) if l.strip()] if os.path.exists(n) else []
def share(x): return (_rd('%s/ids-%s-own.txt'%(OUT,x)) or _rd('%s/ids-%s.txt'%(OUT,x)))+_rd('%s/ids-%s2.txt'%(OUT,x))+_rd('%s/ids-%s3.txt'%(OUT,x))   # after a cut: own list up to the cut, plus any list given
now={'a':rows(open(OUT+'/run/results.jsonl').read())}
for x in 'bcd':
    subprocess.run(['git','-C',REPO,'fetch','-q','origin','ccr-d04818fa-1edv6r-sweep226-'+x])
    now[x]=rows(subprocess.run(['git','-C',REPO,'show','FETCH_HEAD:recovery/v226/sweep-%s/results.jsonl'%x],capture_output=True,text=True).stdout)
fam=lambda by:(by or '').split('[')[0] or 'none'
pairs={}
for x in now:
    for r in now[x]:
        o=old.get(r['id'])
        if o and o['status']=='caught': pairs.setdefault(fam(o.get('by')),[]).append((r['ms'],o['ms']))
allp=[p for v in pairs.values() for p in v]; pooled=sum(a for a,b in allp)/sum(b for a,b in allp)
ratio={k:sum(a for a,b in v)/sum(b for a,b in v) for k,v in pairs.items() if len(v)>=20}
imp=pairs['import']; add=(sum(a for a,b in imp)-sum(b for a,b in imp))/len(imp)
surv=st.mean(r['ms'] for x in now for r in now[x] if r['id'] in old and old[r['id']]['status'] not in ('caught','equivalent'))
eq=[(r['ms'],old[r['id']]['ms']) for x in now for r in now[x] if r['id'] in old and old[r['id']]['status']=='equivalent']; eqr=sum(a for a,b in eq)/sum(b for a,b in eq)
cm5=st.mean(o['ms'] for o in old.values() if o['status']=='caught'); boardnow=st.mean(a for a,b in pairs['board'])
print('pooled %.2f; ratios used %s; import +%.1f min each; was-surv %.1f min; equivalent x%.2f'%(pooled,{k:round(v,2) for k,v in ratio.items()},add/6e4,surv/6e4,eqr))
def price(i,v):
    o=old.get(i)
    if not o: return cm5 if v<2 else boardnow
    if o['status']=='equivalent': return o['ms']*eqr
    if o['status']!='caught': return surv
    f=fam(o.get('by'))
    if v==0: return o['ms']*pooled
    if f=='import' or (v==2 and f=='recon'): return o['ms']+add
    return o['ms']*ratio.get(f,1.0)
rate={'a':3.7,'b':3.8,'c':4.45,'d':3.8}
EST=dt.timezone(dt.timedelta(hours=-5)); t0=dt.datetime.now(dt.timezone.utc)
names={0:'as now (one ratio for all)',1:'import-caught +%.0f min each'%(add/6e4),2:'import- and recon-caught +%.0f min, new ids priced as board'%(add/6e4)}
for v in (0,1,2):
    tot=0; per=[]
    for x in 'abcd':
        done={r['id'] for r in now[x]}; left=[i for i in share(x) if i not in done]
        jh=sum(price(i,v) for i in left)/3.6e6; tot+=jh
        per.append('%s %.0f (%s)'%(x.upper(),jh,(t0+dt.timedelta(hours=jh/rate[x])).astimezone(EST).strftime('%a %d %I%p')))
    fin=t0+dt.timedelta(hours=tot/sum(rate.values()))
    print('model %d, %s: %.0f job-h -> rebalanced, about %s EST | alone: %s'%(v,names[v],tot,fin.astimezone(EST).strftime('%a %d %b %I %p'),', '.join(per)))
    six=t0+dt.timedelta(hours=1)+dt.timedelta(hours=tot/(sum(rate.values())+2*3.8))
    print('          with six machines (two more from about now, after an hour of start-up): about %s EST'%six.astimezone(EST).strftime('%a %d %b %I %p'))
