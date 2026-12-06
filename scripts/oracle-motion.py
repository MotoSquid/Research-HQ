#!/usr/bin/env python3
"""Record the real ORACLE renderer with fictional telemetry. Firefox + Pillow."""
from pathlib import Path
from PIL import Image
import base64, io, json, socket, subprocess, tempfile, time
root=Path(__file__).resolve().parents[1]
assets=root/'docs/assets'
branches={
 'api':{'routes':['sessions','events','health','users','workspace'],'services':['scheduler','stream','validation','cache','index']},
 'app':{'components':['Timeline','Sidebar','StatusCard','AgentCard','Search'],'pages':['Home','Workspace','Settings','Overview','Dashboard'],'state':['activity','sessions','preferences','store']},
 'data':{'models':['agent','workspace','event','session','resource'],'queries':['history','index','metrics','presence'],'storage':['schema','cache','journal','adapter']},
 'docs':{'guides':['setup','usage','privacy','configuration'],'reference':['api','architecture','events','faq']},
 'shared':{'types':['agent','event','workspace','status'],'utils':['time','paths','format','guards','math'],'events':['bus','dispatch','listener','types']},
 'tests':{'unit':['graph','session','index','events','paths'],'integration':['api','presence','history','storage'],'fixtures':['sessions','workspace','resources']}}
files=[f'{b}/{d}/{f}'+('.md' if b=='docs' else '.tsx' if b=='app' and d in ('components','pages') else '.test.ts' if b=='tests' and d!='fixtures' else '.ts') for b,ds in branches.items() for d,fs in ds.items() for f in fs]
routes={
 'Codex':['api/routes/sessions.ts','api/services/stream.ts','app/state/sessions.ts','data/queries/presence.ts','api/routes/events.ts'],
 'Claude':['app/components/Timeline.tsx','app/pages/Workspace.tsx','shared/utils/format.ts','app/components/AgentCard.tsx','app/pages/Dashboard.tsx'],
 'Grok':['tests/unit/graph.test.ts','tests/integration/presence.test.ts','data/storage/journal.ts','tests/unit/events.test.ts','tests/integration/history.test.ts'],
 'OpenCode':['shared/types/agent.ts','shared/events/bus.ts','api/services/scheduler.ts','shared/utils/paths.ts','shared/events/dispatch.ts'],
 'ChatGPT':['docs/guides/setup.md','docs/reference/architecture.md','docs/guides/usage.md','docs/reference/events.md','docs/guides/configuration.md']}
kids=[('child1','opencode-demo',['data/models/workspace.ts','data/storage/schema.ts','data/queries/history.ts','data/models/event.ts','data/queries/index.ts']),('child2','opencode-demo',['app/state/activity.ts','app/components/StatusCard.tsx','app/pages/Settings.tsx','app/state/store.ts','app/pages/Overview.tsx']),('child3','child1',['shared/utils/time.ts','shared/utils/guards.ts','shared/types/event.ts','shared/utils/math.ts','shared/types/status.ts'])]
assert all(f in files for route in [*routes.values(),*(x[2] for x in kids)] for f in route)
base=int(time.time()*1000)
def target(f,t,mode,kind='logged'):
 return {'root':'0','file':f,'path':'/demo/workspace/'+f,'t':t,'mode':mode,'kind':kind}
def state(step):
 now=base+step*2200
 presence=[{'agent':a,'session':a.lower()+'-demo','state':'recent' if a=='ChatGPT' else 'active','last':now,'reason':'Reported edit' if a=='ChatGPT' else 'Recent logged target','target':target(r[step%5],now,'read' if a in ('Claude','OpenCode') else 'edit','reported' if a=='ChatGPT' else 'logged')} for a,r in routes.items()]
 children=[{'agent':'OpenCode','id':id,'parent':parent,'short':id,'role':'general','state':'active','last':now,'reason':'Demo child session','target':target(r[step%5],now,'read')} for id,parent,r in kids]
 events=[]
 for i,f in enumerate([routes['Codex'][0],routes['Grok'][0],routes['Claude'][0],kids[0][2][0],kids[1][2][0]]):
  for j in range(9 if i%2==0 else 5):events.append({'root':'0','file':f,'name':'Changed','t':base-44000+i*1800+j*2200})
 for k in range(step+1):
  for j,a in enumerate(('Codex','Grok','ChatGPT')):
   events.append({'root':'0','file':routes[a][k%5],'name':'Created' if (k+j)%5==0 else 'Changed','t':base+k*2200-j*250})
  events.append({'root':'0','file':kids[1][2][k%5],'name':'Changed','t':base+k*2200-700})
 events.sort(key=lambda e:e['t'])
 return {'type':'state','tab':'Oracle','roots':['studio-demo'],'updated':now,'filter':'All','follow':'Off','oracle':{'rev':step+1,'generation':1,'roots':[{'id':'0','name':'studio-demo'}],'files':[{'root':'0','file':f,'path':'/demo/workspace/'+f} for f in files],'events':events,'presence':presence,'children':children,'status':'Live','scanned':True,'capped':False}}
class Browser:
 def __init__(self,profile):
  with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
  (profile/'user.js').write_text(f'user_pref("marionette.port", {port});\nuser_pref("toolkit.telemetry.enabled", false);\nuser_pref("datareporting.healthreport.uploadEnabled", false);\nuser_pref("browser.startup.page", 0);\nuser_pref("layout.css.devPixelsPerPx", "1.0");\nuser_pref("network.captive-portal-service.enabled", false);\nuser_pref("network.connectivity-service.enabled", false);\n')
  self.proc=subprocess.Popen(['firefox','--headless','--no-remote','--profile',str(profile),'--marionette'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
  self.sock=None;self.serial=0
  try:
   for _ in range(100):
    try:self.sock=socket.create_connection(('127.0.0.1',port),timeout=10);break
    except OSError:time.sleep(.15)
   if self.sock is None:raise RuntimeError('Firefox automation unavailable')
   self.f=self.sock.makefile('rb');self.recv()
   self.call('WebDriver:NewSession',{'capabilities':{'alwaysMatch':{}}})
   self.call('WebDriver:SetWindowRect',{'width':960,'height':1600})
  except BaseException:self.close();raise
 def recv(self):
  size=b''
  while True:
   ch=self.f.read(1)
   if ch==b':':break
   if not ch:raise EOFError('Browser closed')
   size+=ch
  return json.loads(self.f.read(int(size)))
 def call(self,name,args):
  self.serial+=1;buf=json.dumps([0,self.serial,name,args],separators=(',',':')).encode()
  self.sock.sendall(str(len(buf)).encode()+b':'+buf);r=self.recv()
  if r[2]:raise RuntimeError(str(r[2]))
  return r[3]
 def js(self,script,*args):
  r=self.call('WebDriver:ExecuteScript',{'script':script,'args':list(args),'newSandbox':False,'sandbox':None,'scriptTimeout':10000})
  return r.get('value') if isinstance(r,dict) and 'value' in r else r
 def shot(self):
  r=self.call('WebDriver:TakeScreenshot',{'id':None,'full':False,'hash':False,'scroll':False})
  if isinstance(r,dict):r=r['value']
  return Image.open(io.BytesIO(base64.b64decode(r))).convert('RGB')
 def close(self):
  if self.sock:self.sock.close()
  if self.proc.poll() is None:
   self.proc.terminate()
   try:self.proc.wait(timeout=5)
   except subprocess.TimeoutExpired:self.proc.kill();self.proc.wait()
def capture():
 with tempfile.TemporaryDirectory(prefix='oracle-motion-') as d:
  tmp=Path(d);profile=tmp/'profile';profile.mkdir()
  nonce='demo-only';html=(root/'view.html').read_text().replace('__NONCE__',nonce)
  css=':root{--vscode-font-family:system-ui,sans-serif;--vscode-editor-background:#10151d;--vscode-sideBar-background:#171d26;--vscode-foreground:#dce4ef;--vscode-panel-border:#35414d;--vscode-descriptionForeground:#96a5b6;--vscode-button-secondaryBackground:#222c37;--vscode-button-secondaryForeground:#dce4ef}html{background:#10151d}body{max-width:900px;margin:auto;padding:12px 18px}.oracle-map{width:840px;height:840px;max-width:100%;max-height:840px;margin:8px auto}.presence-dock{grid-template-columns:repeat(2,minmax(0,1fr))}main>.grid{grid-template-columns:repeat(4,minmax(0,1fr))}main>.card:first-child>.row{justify-content:flex-start;gap:8px}main>.card:first-child>.row:first-child{justify-content:space-between}main>.card:first-child>.row:not(:first-child){display:inline-flex;margin:3px 10px 3px 0}main>.card:first-child>.oracle-search{margin-top:5px}'
  html=html.replace('</style>',css+'</style>',1)
  bridge='<script nonce="'+nonce+'">window.acquireVsCodeApi=()=>({getState:()=>({atlasMode:"web",atlasHeat:true,atlasTrailOn:true,atlasPulses:true}),setState:()=>{},postMessage:()=>{}})</script>'
  html=html.replace('<script nonce="'+nonce+'">',bridge+'<script nonce="'+nonce+'">',1)
  extra="""
window.demoRender=(d)=>{render(d);return {heat:main.querySelectorAll('.activity-heat').length,trails:main.querySelectorAll('.trail-particle').length,pulses:main.querySelectorAll('.file-shockwave').length,heads:main.querySelectorAll('.presence-marker').length,tab:[...document.querySelectorAll('[data-tab]')].map(x=>x.textContent),view:main.querySelector('.oracle-map').getBoundingClientRect().bottom};};
const note=document.createElement('div');note.className='muted';note.textContent='DEMO WORKSPACE / SYNTHETIC ACTIVITY';document.body.insertBefore(note,document.getElementById('scope'));
"""
  html=html.replace('</script></body></html>',extra+'</script></body></html>');page=tmp/'demo.html';page.write_text(html)
  b=Browser(profile);frames=[]
  try:
   b.call('WebDriver:Navigate',{'url':page.as_uri()})
   for k in range(3):
    r=b.js('return window.demoRender(arguments[0]);',state(k))
   print('Renderer evidence:',r,flush=True)
   assert r['heat']>=5 and r['trails']>=5 and r['pulses']>=3 and r['heads']==8 and r['tab']==['Live','ORACLE','History']
   # All frames come from the real browser. Update targets at regular intervals.
   for k in range(3,9):
    b.js('return window.demoRender(arguments[0]);',state(k))
    if k==6:
     b.js("const sel=main.querySelector('.atlas-follow');sel.value='Claude';sel.onchange();")
    if k==8:
     b.js("[...main.querySelectorAll('button')].find(b=>b.textContent==='Fit').click();")
    for j in range(8):
     frames.append(b.shot())
     time.sleep(.06)
   # Crop at the graph and first visible presence cards, without changing pixels.
   h=min(frames[0].height,int(r['view'])+285)
   assert r['view']<frames[0].height-80,(r['view'],frames[0].size)
   frames=[im.crop((0,0,im.width,h)) for im in frames]
   frames[15].save(assets/'oracle-motion.png',optimize=True)
   palette=frames[15].quantize(colors=192)
   frames=[im.quantize(palette=palette,dither=Image.Dither.NONE) for im in frames]
   frames[0].save(assets/'oracle-motion.gif',save_all=True,append_images=frames[1:],duration=150,loop=0,optimize=True,disposal=1)
   print('ORACLE GIF:',len(frames),'frames;', (assets/'oracle-motion.gif').stat().st_size,'bytes',flush=True)
  finally:b.close()
if __name__=='__main__':capture()
