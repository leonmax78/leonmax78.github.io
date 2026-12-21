import json,collections
G=json.load(open('graph.json'));L=json.load(open('lines.json'))
nb=collections.defaultdict(list)
for a,b in G['edges']: nb[a].append(b); nb[b].append(a)
fw=collections.defaultdict(list)
for k in G['detail']:
    a,b=k.split('>')
    if b not in fw[a]: fw[a].append(b)
for l in L['lines']+[{'stops':e[:2]} for e in L.get('spEdges',[])]:
    for a,b in zip(l['stops'],l['stops'][1:]):
        if a.startswith('@') or b.startswith('@'): continue
        for x,y in ((a,b),(b,a)):
            if y not in fw[x]: fw[x].append(y)
data=dict(L);data['nb']={n:[m for m in fw[n] if not m.startswith('聯動') and m not in L['special'] and m not in L.get('hide',{}).get(n,[])] for n in L['pos'] if not n.startswith('@')};data['detail']={k:v for k,v in G['detail'].items() if k.split('>')[0] in L['pos']}
data['grp']={n:G['nodes'][n]['group'] for n in G['nodes']}
data['ids']={n:G['nodes'][n]['ids'] for n in L['pos'] if not n.startswith('@')};data['names']={str(i):G['names'][str(i)] for n in L['pos'] if not n.startswith('@') for i in G['nodes'][n]['ids']}
SKIPT={'義勇軍校場','試煉之窟','萬魔蜃樓陣檢錄處','結婚場景','封獸擂台','通寶花園','聖誕村','晉職聖殿','山林地訓練營','葬劍崖護法院','黑水潭地龍穴','紫霞山養心觀','踏雲頂梵天寺'}
canon={}
for n,v in G['nodes'].items():
    for i in v['ids']: canon[i]=n
stn=json.load(open('../../data/stage_maps.json'))['stages'];snm={s['stageId']:s['stageName'] for s in stn}
tele=collections.defaultdict(list)
for o in json.load(open('tele_npcs.json')):
    here=canon.get(o['sid'])
    if here not in L['pos']: continue
    ds=[]
    for k in o['dest']:
        k=int(k);nm=canon.get(k,snm.get(k,str(k)))
        if snm.get(k) in SKIPT or nm in SKIPT or nm==here or nm in ds: continue
        ds.append(nm)
    if ds and not any(t['npc']==o['npc'] and t['d']==ds for t in tele[here]): tele[here].append({'npc':o['npc'],'x':o['x'],'y':o['y'],'d':ds})
data['tele']=tele
# ---- route dashed edges around solid lines / stations
import math
Pp={k:v for k,v in L['pos'].items()}
solid=[]
for l in L['lines']:
    for a,b in zip(l['stops'],l['stops'][1:]): solid.append((a,b))
for e in L.get('spEdges',[]):
    st=[e[0]]+e[3]+[e[1]]; solid+=list(zip(st,st[1:]))
def xs(p1,p2,p3,p4):
    o=lambda a,b,c:(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    return o(p3,p4,p1)*o(p3,p4,p2)<0 and o(p1,p2,p3)*o(p1,p2,p4)<0
dash=[]
solidset=set(solid)
for h,ms in L.get('yizhan',[]):
    for m in ms:
        if m in Pp: dash.append((h,m))
for a,ts in tele.items():
    for t in ts:
        if t['npc'].endswith('驛站伙計'): continue
        for b in t['d']:
            if (a,b) in solidset or (b,a) in solidset: continue
            if b in Pp and (a,b) not in dash and (b,a) not in dash: dash.append((a,b))
stations=[k for k in Pp if not k.startswith('@')]
placed=[]
dc={}
for a,b in dash:
    (x1,y1),(x2,y2)=Pp[a],Pp[b];dx,dy=x2-x1,y2-y1;ln=math.hypot(dx,dy) or 1
    best=None
    KS=[0,.1,-.1,.2,-.2] if ln>8 else [0,.12,-.12,.25,-.25,.4,-.4,.6,-.6,.85,-.85,1.1,-1.1,1.5,-1.5,2,-2]
    for k in KS:
        cx,cy=(x1+x2)/2-dy*k,(y1+y2)/2+dx*k
        pts=[((1-t)**2*x1+2*(1-t)*t*cx+t*t*x2,(1-t)**2*y1+2*(1-t)*t*cy+t*t*y2) for t in [i/40 for i in range(41)]]
        cr=0
        for (c,d) in solid:
            if a in(c,d) or b in(c,d): continue
            for i in range(40):
                if xs(pts[i],pts[i+1],Pp[c],Pp[d]): cr+=1
        near=0
        for n in stations:
            if n in(a,b): continue
            if min(math.hypot(px-Pp[n][0],py-Pp[n][1]) for px,py in pts)<0.45: near+=1
        oth=sum(1 for q in placed for i in range(0,40,2) for j in range(0,40,2) if xs(pts[i],pts[i+2],q[j],q[j+2]))
        sc=cr*10+near*10+oth*1+abs(k)*2
        if best is None or sc<best[0]: best=(sc,cx,cy,pts,cr,near)
    placed.append(best[3]); dc['|'.join(sorted((a,b)))]=[round(best[1],3),round(best[2],3)]
    if best[4] or best[5]: print('still',a,b,'cross',best[4],'near',best[5])
data['dc']=dc
data['solidPairs']=['|'.join(sorted(x)) for x in solidset]
dk={}
for a,ts in tele.items():
    for t in ts:
        if t['npc'] in L['qlNpc']:
            for b in t['d']: dk['|'.join(sorted((a,b)))]='ql'
        elif '驛站領隊' in t['npc']:
            for b in t['d']: dk['|'.join(sorted((a,b)))]='ld'
data['dk']=dk
open('metro3.html','w').write(open('tpl3.html').read().replace('/*DATA*/',json.dumps(data,ensure_ascii=False)))
import os
if os.environ.get('WM_SITE'):
    keep={k:v for k,v in data.items() if k not in ('grp',)}
    keep['grp']={n:g for n,g in data['grp'].items() if n in L['pos'] or any(n in v for v in data['nb'].values()) or any(n in t['d'] for ts in tele.values() for t in ts)}
    open(os.environ['WM_SITE'],'w').write(json.dumps(keep,ensure_ascii=False,separators=(',',':')))
