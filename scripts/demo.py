#!/usr/bin/env python3
"""Generate documentation captures from the real renderers, using fictional data.

Optional docs-only dependencies: Firefox, Pillow, fc-match, a Braille-capable
monospace font. These are not needed by the application or test suite.
"""
from pathlib import Path
import json, os, re, subprocess, tempfile, time
from PIL import Image, ImageDraw, ImageFont

root=Path(__file__).resolve().parents[1]
assets=root/'docs/assets'
assets.mkdir(exist_ok=True)
# Explicitly fictional, portable file names; no workspace/log discovery for GUI.
branches={
    'frontend':{'components':['Button.tsx','Dialog.tsx','Timeline.tsx','Sidebar.tsx','StatusCard.tsx'],
                'pages':['Home.tsx','Workspace.tsx','Settings.tsx'],'styles':['theme.css','layout.css']},
    'backend':{'api':['routes.ts','health.ts','sessions.ts','events.ts'],'storage':['index.ts','schema.sql','cache.ts']},
    'shared':{'models':['agent.ts','event.ts','workspace.ts'],'utils':['time.ts','paths.ts','format.ts']},
    'tests':{'unit':['graph.test.ts','index.test.ts','session.test.ts'],'integration':['api.test.ts','presence.test.ts']},
    'docs':{'guides':['setup.md','usage.md','privacy.md']},
    'scripts':{'tools':['build.js','verify.js','demo.js']},
}
files=[f'{b}/{d}/{f}' for b,ds in branches.items() for d,fs in ds.items() for f in fs]
files+=['README.md','package.json','LICENSE']
now=int(time.time()*1000)
def target(f,mode='read',kind='logged',age=0):
    return {'root':'0','file':f,'path':'/demo/workspace/'+f,'mode':mode,'kind':kind,'t':now-age}
def agent(name,f,mode,session,state='active',kind='logged'):
    return {'agent':name,'session':session,'state':state,'last':now-1000,
            'reason':'Synthetic '+('reported action' if kind=='reported' else 'logged target'),'target':target(f,mode,kind,1000)}
presence=[
    agent('Codex','frontend/components/Timeline.tsx','edit','demo-codex'),
    agent('Claude','backend/api/sessions.ts','read','demo-claude'),
    agent('Grok','tests/unit/graph.test.ts','edit','demo-grok'),
    agent('OpenCode','shared/models/agent.ts','command','demo-opencode'),
    agent('ChatGPT','docs/guides/usage.md','edit','demo-coordinator','recent','reported'),
]
children=[]
for i,(f,parent,role) in enumerate([
    ('frontend/pages/Workspace.tsx','demo-opencode','general'),
    ('backend/storage/schema.sql','demo-opencode','general'),
    ('shared/utils/time.ts','demo-child-1','general')
],1):
    children.append({'agent':'OpenCode','id':f'demo-child-{i}','short':f'child{i}','role':role,'parent':parent,
                     'child':True,'state':'active','last':now-1000,'reason':'Verified child session · demo fixture',
                     'target':target(f,'read','logged',1000)})
events=[{'root':'0','file':f,'name':'Changed','t':now-2500-i*1700} for i,f in enumerate([
    'frontend/components/Timeline.tsx','tests/unit/graph.test.ts','backend/api/sessions.ts','docs/guides/usage.md'])]
data={'type':'state','tab':'Oracle','roots':['studio-demo'],'updated':now,'filter':'All','follow':'Off',
      'oracle':{'rev':1,'generation':1,'roots':[{'id':'0','name':'studio-demo'}],
        'files':[{'root':'0','file':f,'path':'/demo/workspace/'+f} for f in files],
        'events':events,'presence':presence,'children':children,'status':'Live','scanned':True,'capped':False}}
with tempfile.TemporaryDirectory(prefix='research-hq-demo-') as tmp:
    tmp=Path(tmp)
    nonce='demo-only'
    html=(root/'view.html').read_text().replace('__NONCE__',nonce)
    css=':root{--vscode-font-family:system-ui,sans-serif;--vscode-editor-background:#10151d;--vscode-sideBar-background:#171d26;--vscode-foreground:#dce4ef;--vscode-panel-border:#35414d;--vscode-descriptionForeground:#96a5b6;--vscode-button-secondaryBackground:#222c37;--vscode-button-secondaryForeground:#dce4ef}html{background:#10151d}body{max-width:810px;margin:0 auto;padding:16px 18px} .oracle-map{max-height:690px} .presence-dock{grid-template-columns:repeat(2,minmax(0,1fr))} .presence-beacon,.flare{animation:none!important}'
    html=html.replace('</style>',css+'</style>',1)
    bridge='<script nonce="'+nonce+'">window.acquireVsCodeApi=()=>({getState:()=>({atlasMode:"web"}),setState:()=>{},postMessage:()=>{}})</script>'
    html=html.replace('<script nonce="'+nonce+'">',bridge+'<script nonce="'+nonce+'">',1)
    # Render using the real webview code, not a mock drawing.
    html=html.replace('</script></body></html>','\nrender('+json.dumps(data)+');\n</script></body></html>')
    page=tmp/'demo.html';page.write_text(html)
    profile=tmp/'firefox-profile';profile.mkdir()
    (profile/'user.js').write_text('user_pref("toolkit.telemetry.enabled", false);\nuser_pref("datareporting.healthreport.uploadEnabled", false);\nuser_pref("browser.safebrowsing.downloads.enabled", false);\nuser_pref("network.captive-portal-service.enabled", false);\nuser_pref("network.connectivity-service.enabled", false);\nuser_pref("browser.newtabpage.enabled", false);\n')
    subprocess.run(['firefox','--headless','--no-remote','--profile',str(profile),'--screenshot',str(assets/'oracle-demo.png'),'--window-size','850,1390',page.as_uri()],check=True,timeout=40,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    img=Image.open(assets/'oracle-demo.png')
    assert img.width==850 and img.height==1390 and len(img.getcolors(10000000))>50
# Capture the Live dashboard and analytics using fictional telemetry.
subprocess.run(['python3',str(root/'scripts/live-demo.py')],check=True,timeout=90)
# Use the dedicated terminal demo capture rather than the old empty snapshot.
subprocess.run(['python3',str(root/'scripts/uplink-demo.py')],check=True,timeout=30)
print('Generated:',*(p.name for p in assets.glob('*.png')))
