#!/usr/bin/env python3
"""Capture the real Live dashboard with fictional, reproducible telemetry."""
from pathlib import Path
import json, math, subprocess, tempfile, time
from PIL import Image

root=Path(__file__).resolve().parents[1]
assets=root/'docs/assets'
now=int(time.time()*1000)
MiB=1024**2
GiB=1024**3
spec=[
    ('Codex',5,74.2,1.82,'frontend/components/Timeline.tsx','Write','demo-codex'),
    ('Claude',4,41.6,1.36,'backend/api/sessions.ts','Read','demo-claude'),
    ('Grok',3,28.4,.94,'tests/unit/graph.test.ts','Edit','demo-grok'),
]
def target(file,mode,kind='logged'):
    return {'root':'0','file':file,'path':'/demo/workspace/'+file,'mode':mode,'kind':kind,'t':now-1500}
def proc(name,pid,core,rss):
    return {'name':name,'pid':pid,'core':core,'rss':int(rss*GiB),'share':core/16}
agents=[];sessions=[];history=[]
for i,(name,count,core,rss,file,action,session) in enumerate(spec):
    agents.append({'agent':name,'count':count,'known':count,'core':core,'share':core/16,'rss':int(rss*GiB),
                   'top':[proc(name.lower(),4100+i*100,core*.8,rss*.8),proc('node',4101+i*100,core*.2,rss*.2)]})
    sessions.append({'agent':name,'id':session,'status':'Recent activity','last':now-2000-i*1400,
                     'op':'DEMO001','latest':action,'detail':action+' file','file':file,'path':'/demo/workspace/'+file,'pending':0})
    for j,(f,act) in enumerate([(file,action),(['frontend/components/StatusCard.tsx','backend/storage/schema.sql','tests/unit/session.test.ts'][i],'Read')]):
        history.append({'agent':name,'id':session,'t':now-3000-i*2000-j*16000,
                        'kind':'edit' if act in ('Write','Edit') else 'result','name':act,
                        'file':f,'path':'/demo/workspace/'+f,'op':'DEMO001'})
history.sort(key=lambda e:e['t'],reverse=True)
short=[]
for j in range(31):
    short.append({'t':now-(30-j)*2000,'agents':[
        {'name':name,'core':round(max(1,core*(.56+.31*math.sin(j*.47+i)+.14*math.cos(j*.93+i))),1),
         'rss':int(rss*GiB*(.83+.10*j/30+.04*math.sin(j*.39+i)))} for i,(name,_,core,rss,*_) in enumerate(spec)]})
samples=[]
for j in range(289):
    samples.append({'t':now-(288-j)*300000,'agents':[
        {'name':name,'core':round(max(0,core*(.32+.39*math.sin(j*.065+i)+.35*math.cos(j*.19+i)) + (core*.65 if j%47<3 else 0)),1),
         'rss':int(rss*GiB*(.65+.18*math.sin(j*.04+i)+.12*math.cos(j*.1+i)))} for i,(name,_,core,rss,*_) in enumerate(spec)]})
oc={'agent':'OpenCode','state':'active','session':'demo-oc','reason':'Recent logged activity','target':target('shared/models/agent.ts','read')}
children=[]
for i,file in enumerate(['frontend/pages/Workspace.tsx','backend/storage/schema.sql','shared/utils/time.ts'],1):
    children.append({'agent':'OpenCode','id':f'demo-child-{i}','short':f'child{i}','role':'general',
                     'parent':'demo-oc' if i<3 else 'demo-child-1','state':'active','target':target(file,'read')})
coord={'agent':'ChatGPT','state':'recent','reason':'Coordinator-reported edit','target':target('docs/guides/usage.md','edit','reported')}
payload={'type':'state','tab':'Live','roots':['studio-demo'],'updated':now,'filter':'All','follow':'Off',
         'r':{'system':{'cpu':24.8,'used':int(11.8*GiB),'total':32*GiB,'cores':16,'cpuTemp':57,'gpuBusy':8.2,'gpuTemp':46,'fans':[2100,1850]},
              'agents':agents,'other':{'share':15.8,'residual':.3,'top':[proc('code',5300,12.4,.8),proc('node',5301,4.3,.3)]},'solvers':[]},
         'short':short,'sessions':sessions,'history':history,'historyCount':len(history),'matchingCount':len(history),
         'samples':samples,'openCode':{'presence':oc,'children':children},'coordinator':coord,
         'ops':[{'op':'DEMO001','path':'/demo/workspace/assignments/DEMO001/STATUS.md','name':'STATUS.md','flags':['VERIFIED'],'t':now-30000}],
         'slots':[]}
with tempfile.TemporaryDirectory(prefix='research-hq-live-') as tmp:
    tmp=Path(tmp); profile=tmp/'profile';profile.mkdir()
    (profile/'user.js').write_text('user_pref("toolkit.telemetry.enabled", false);\nuser_pref("datareporting.healthreport.uploadEnabled", false);\nuser_pref("network.captive-portal-service.enabled", false);\nuser_pref("network.connectivity-service.enabled", false);\n')
    nonce='demo-only'
    source=(root/'view.html').read_text().replace('__NONCE__',nonce)
    css=':root{--vscode-font-family:system-ui,sans-serif;--vscode-editor-background:#10151d;--vscode-sideBar-background:#171d26;--vscode-foreground:#dce4ef;--vscode-panel-border:#35414d;--vscode-descriptionForeground:#96a5b6;--vscode-button-secondaryBackground:#222c37;--vscode-button-secondaryForeground:#dce4ef;--vscode-textLink-foreground:#80b7e2}html{background:#10151d}body{max-width:690px;margin:0 auto;padding:14px 18px} progress{background:#2a3440;border:0} progress::-moz-progress-bar{background:#e7b65e} .compact-agent .chart{height:45px} .largechart{height:120px}'
    source=source.replace('</style>',css+'</style>',1)
    # Both images use the original renderer and ordinary expandable sections.
    # The second view is cropped to the actual expanded resource analytics.
    for kind in ('live','analytics','history'):
        opened=[name+suffix for name,*_ in spec for suffix in ('graphs','events')] if kind=='live' else ['live-trends'] if kind=='analytics' else ['history-operations']
        state=json.dumps({'opened':opened})
        bridge='<script nonce="'+nonce+'">window.acquireVsCodeApi=()=>({getState:()=>('+state+'),setState:()=>{},postMessage:()=>{}})</script>'
        html=source.replace('<script nonce="'+nonce+'">',bridge+'<script nonce="'+nonce+'">',1)
        extra="""
const capture=document.createElement('div');capture.textContent='DEMO WORKSPACE / SYNTHETIC TELEMETRY';capture.className='muted';document.body.insertBefore(capture,document.getElementById('scope'));
"""
        if kind=='live':
            # Screenshot crop: retain the dashboard through the coordinator card.
            extra+="""
const end=Array.from(main.children).find(n=>n.classList.contains('chatgpt'));
if(!end)throw Error('Live renderer failed');
for(let n=end.nextElementSibling;n;){const next=n.nextElementSibling;n.remove();n=next;}
"""
        elif kind=='analytics':
            extra+="""
const panel=main.querySelector('[data-fold="live-trends"]');
if(!panel||!panel.open||!panel.querySelector('svg'))throw Error('Analytics renderer failed');
main.replaceChildren(panel);
"""
        data=payload
        if kind=='history':
            timeline=[]
            for i,(file,action) in enumerate([
                ('frontend/components/Timeline.tsx','Write'),
                ('frontend/components/StatusCard.tsx','Read'),
                ('frontend/styles/theme.css','Edit'),
                ('frontend/pages/Workspace.tsx','Read'),
                ('frontend/state/activity.ts','Write'),
                ('tests/unit/session.test.ts','Read'),
                ('shared/models/event.ts','Edit'),
                ('docs/guides/setup.md','Read'),
                ('frontend/components/Sidebar.tsx','Write'),
            ]):
                timeline.append({'agent':'Codex','id':'demo-codex','t':now-3000-i*34000,
                                 'kind':'edit' if action!='Read' else 'result','name':action,
                                 'file':file,'path':'/demo/workspace/'+file,'op':'DEMO001'})
            data={**payload,'tab':'History','filter':'Codex','history':timeline,
                  'matchingCount':len(timeline),'historyCount':len(timeline)+4,
                  'git':{'total':3,'hidden':0,'files':[{'kind':'Modified','file':e['file'],'path':e['path']} for e in timeline[:3]]}}
        html=html.replace('</script></body></html>','\nrender('+json.dumps(data)+');\n'+extra+'\n</script></body></html>')
        page=tmp/(kind+'.html');page.write_text(html)
        raw=tmp/(kind+'.png');height=2300 if kind=='live' else 1200 if kind=='analytics' else 1500
        subprocess.run(['firefox','--headless','--no-remote','--profile',str(profile),'--screenshot',str(raw),'--window-size',f'720,{height}',page.as_uri()],check=True,timeout=40,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        im=Image.open(raw).convert('RGB')
        assert im.size==(720,height)
        bg=(16,21,29)
        # Remove only blank bottom padding; preserve all actual rendered pixels.
        pix=im.load()
        bottom=max(y for y in range(im.height) if any(pix[x,y]!=bg for x in range(24,im.width-24)))
        assert 350<bottom<height-5,(kind,bottom,height)
        im=im.crop((0,0,im.width,min(height,bottom+22)))
        assert len(im.getcolors(10000000))>100
        out=assets/({'live':'live-hub-demo.png','analytics':'live-analytics-demo.png','history':'history-demo.png'}[kind])
        im.save(out,optimize=True)
        print(out.name,im.size,out.stat().st_size,'bytes')
