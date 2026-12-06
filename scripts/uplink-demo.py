#!/usr/bin/env python3
"""Documentation-only capture of the real Uplink renderer with synthetic state.

No live session data is read. The runtime sources are never modified.
Requires Pillow and fontconfig, in addition to the normal Node.js runtime.
"""
from pathlib import Path
import json, os, re, subprocess, tempfile
from PIL import Image, ImageDraw, ImageFont

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'docs/assets/uplink-demo.png'
branches={
 'app': ['components','pages','state','styles'],
 'api': ['routes','handlers','middleware','validation'],
 'data': ['models','migrations','queries','fixtures'],
 'docs': ['guides','reference','examples'],
 'shared': ['types','utils','config','events'],
 'tests': ['unit','integration','e2e','helpers'],
}
targets=[
 ('Codex','api/routes/sessions.ts','edit','codex-demo'),
 ('Claude','app/components/Timeline.tsx','read','claude-demo'),
 ('Grok','tests/unit/graph.test.ts','edit','grok-demo'),
 ('ChatGPT','docs/guides/setup.md','edit','coordinator-demo'),
 ('OpenCode','shared/types/agent.ts','read','opencode-demo'),
]
child_targets=[
 ('data/models/workspace.ts','opencode-demo'),
 ('app/state/activity.ts','demo-child-1'),
 ('shared/utils/paths.ts','opencode-demo'),
]
with tempfile.TemporaryDirectory(prefix='uplink-demo-') as td:
    tmp=Path(td); workspace=tmp/'studio-demo'; workspace.mkdir()
    home=tmp/'home';home.mkdir()
    for branch,dirs in branches.items():
        for d in dirs:
            for name in ['index.ts','config.ts','helpers.ts','types.ts','format.ts','validate.ts','state.ts','schema.ts','service.ts','adapter.ts','cache.ts','registry.ts']:
                p=workspace/branch/d/name;p.parent.mkdir(parents=True,exist_ok=True);p.write_text('synthetic fixture\n')
    for f in [a[1] for a in targets]+[a[0] for a in child_targets]:
        p=workspace/f;p.parent.mkdir(parents=True,exist_ok=True);p.write_text('synthetic fixture\n')
    fixture={'targets':targets,'children':child_targets}
    fixture_path=tmp/'fixture.json';fixture_path.write_text(json.dumps(fixture))
    # Execute the unmodified source up to its normal snapshot entry point.
    # Replace only the entry-point invocation in memory so the capture uses
    # fixture metadata, not tracker.refresh or the user's actual logs.
    harness=tmp/'capture.cjs'
    harness.write_text("""
const fs=require('fs'),path=require('path'),vm=require('vm'),{createRequire}=require('module');
const [source,workspace,fixtureFile,style,level]=process.argv.slice(2);
const req=createRequire(source),fixture=JSON.parse(fs.readFileSync(fixtureFile,'utf8'));
const raw=fs.readFileSync(source,'utf8');
const entry="if(snapshot){poll(Date.now(),true);console.log(display(Date.now()));process.exit(0);}";
if(raw.split(entry).length!==2)throw Error('Snapshot entry point changed');
const proc=Object.create(process);
Object.defineProperties(proc,{argv:{value:['node',source,'--project',workspace,'--snapshot']},stdout:{value:{columns:125,rows:48,isTTY:false}},stdin:{value:{isTTY:false}}});
const demo=String.raw§
if(snapshot){
 const start=Date.now();let now=start;idx=scan(root);indexRevision=1;status='LIVE';layoutStyle=demoStyle;zoom=demoZoom;
 agents=demoFixture.targets.map(([agent,file,mode,session])=>({agent,session,state:agent==='ChatGPT'?'recent':'active',reason:'Demo fixture',target:{...item(path.join(root,file)),mode,kind:agent==='ChatGPT'?'reported':'logged',t:now-1000}}));
 children=demoFixture.children.map(([file,parent],i)=>({agent:'OpenCode',id:'demo-child-'+(i+1),parent,short:'child'+(i+1),role:'general',state:'active',target:{...item(path.join(root,file)),mode:'read',kind:'logged',t:now-1000}}));
 if(agents.some(a=>!a.target.path)||children.some(a=>!a.target.path))throw Error('Fixture target not indexed');
 events=[{file:agents[0].target.file,name:'Changed',t:now-15000},{file:agents[2].target.file,name:'Created',t:now-8000},{file:agents[3].target.file,name:'Changed',t:now-5000}];
 for(const a of agents){const branch=a.target.file.split('/')[0];const previous=[...idx.files.keys()].find(f=>f.startsWith(branch+'/')&&f!==a.target.file);if(previous)trailLog.set(a.agent,[{file:previous,t:now-22000},{file:a.target.file,t:now-1000}]);}
 const frames=[];
 const route=(file,k)=>{const parts=file.split('/');const dir=parts.slice(0,-1).join('/');const branch=parts[0];const group=[...idx.files.keys()].filter(f=>f.startsWith(dir+'/')&&f!==file);const branchFiles=[...idx.files.keys()].filter(f=>f.startsWith(branch+'/')&&!f.startsWith(dir+'/'));return k%2===0?branchFiles[(k*11+3)%branchFiles.length]:group[(k*3+1)%group.length];};
 const initial=agents.map(a=>a.target.file),initialChildren=children.map(a=>a.target.file);
 showHeat=true;
 for(let k=0;k<6;k++){
  now=start+k*1800;
  if(k===2){key('+');key('5');}
  if(k===4){key('f');key('c');key('+');}
  if(k===5){key('f');key('c');key('c');}
  for(let i=0;i<agents.length;i++){
   const a=agents[i],file=k===0?initial[i]:route(initial[i],k+i);a.target={...a.target,...item(path.join(root,file)),t:now};
   if(a.target.mode==='edit')events.push({file,name:'Changed',t:now});
  }
  for(let i=0;i<children.length;i++){
   const a=children[i],file=k===0?initialChildren[i]:route(initialChildren[i],k+i+1);a.target={...a.target,...item(path.join(root,file)),t:now};
  }
  for(let j=0;j<6;j++)frames.push(display(now+j*140));
 }
 console.log(JSON.stringify(frames));
}else throw Error('Demo requires snapshot');
§;
vm.runInNewContext(raw.slice(0,raw.indexOf(entry))+demo,{require:req,process:proc,console,Buffer,Date,Map,Set,Math,JSON,demoFixture:fixture,demoStyle:style,demoZoom:Number(level)}, {filename:source});
""".replace('§',chr(96)))
    env={**os.environ,'HOME':str(home),'XDG_DATA_HOME':str(home/'data'),'CODEX_HOME':str(home/'codex'),'CLAUDE_CONFIG_DIR':str(home/'claude'),'TERM':'xterm-256color'}
    env.pop('NO_COLOR',None)
    frames=json.loads(subprocess.check_output(['node',str(harness),str(ROOT/'uplink/uplink.js'),str(workspace),str(fixture_path),'constellation','1'],env=env,text=True,timeout=20))
    frame=frames[5]
    assert 'studio-demo' in frame and 'CONSTELLATION' in frame and 'OPENCODE' in frame
    for name,*_ in targets:assert name in frame
    assert 'OC/child3' in frame
    ansi=re.compile(r'\x1b\[([0-9;]*)m')
    def rgb(n):
        if n<16:return ['#000000','#800000','#008000','#808000','#000080','#800080','#008080','#c0c0c0','#808080','#ff0000','#00ff00','#ffff00','#0000ff','#ff00ff','#00ffff','#ffffff'][n]
        if n>=232:
            v=8+(n-232)*10;return (v,v,v)
        cube=[0,95,135,175,215,255];return tuple(cube[k] for k in ((n-16)//36,((n-16)//6)%6,(n-16)%6))
    # Render actual ANSI cells. Braille dots use the cell's exact 2x4 grid
    # so adjacent cells do not break the graph into disconnected glyphs.
    fontfile=subprocess.check_output(['fc-match','JetBrains Mono','-f','%{file}'],text=True).strip()
    font=ImageFont.truetype(fontfile,20)
    cell=round(font.getlength('M'));line=24
    def render_frame(frame):
        rows=frame.rstrip('\n').splitlines();cols=max(len(ansi.sub('',r)) for r in rows)
        width=cols*cell+48;height=len(rows)*line+80
        bg_default='#0d1117';canvas=Image.new('RGB',(width,height),bg_default);draw=ImageDraw.Draw(canvas)
        draw.rounded_rectangle((1,1,width-2,height-2),radius=15,outline='#35414d',width=2,fill='#10151d')
        draw.rounded_rectangle((2,2,width-3,45),radius=13,fill='#1b222c')
        draw.rectangle((2,33,width-3,45),fill='#1b222c')
        for i,col in enumerate(['#f28c82','#e7b65e','#55d99b']):draw.ellipse((19+i*19,17,29+i*19,27),fill=col)
        draw.text((90,12),'UPLINK  /  STUDIO-DEMO',font=font,fill='#dce4ef')
        draw.text((width-235,12),'SYNTHETIC SESSION',font=font,fill='#9baabb')
        for iy,row in enumerate(rows):
            x=24;y=57+iy*line;fg='#dce4ef';bg='#10151d';last=0
            for m in list(ansi.finditer(row))+[None]:
                stop=m.start() if m else len(row)
                for ch in row[last:stop]:
                    if bg!='#10151d':draw.rectangle((x,y,x+cell-1,y+line-1),fill=bg)
                    if 0x2800<=ord(ch)<=0x28ff:
                        bits=ord(ch)-0x2800
                        for bit,dx,dy in [(0,0,0),(1,0,1),(2,0,2),(3,1,0),(4,1,1),(5,1,2),(6,0,3),(7,1,3)]:
                            if bits&(1<<bit):
                                cx=x+(dx+.5)*cell/2;cy=y+(dy+.5)*line/4
                                draw.ellipse((cx-1.45,cy-1.45,cx+1.45,cy+1.45),fill=fg)
                    elif ch!=' ':draw.text((x,y+line/2),ch,font=font,fill=fg,anchor='lm')
                    x+=cell
                if m is None:break
                v=[int(k) for k in m.group(1).split(';') if k]
                if v==[0]:fg='#dce4ef';bg='#10151d'
                elif len(v)==3 and v[1]==5:
                    if v[0]==38:fg=rgb(v[2])
                    elif v[0]==48:bg=rgb(v[2])
                last=m.end()
        assert len(rows)==48 and cols==124,(len(rows),cols)
        assert sum(0x2801<=ord(ch)<=0x28ff for ch in ansi.sub('',frame))>150
        return canvas
    images=[render_frame(f) for f in frames]
    images[5].save(OUT,optimize=True)
    palette=images[5].quantize(colors=192)
    images=[im.quantize(palette=palette,dither=Image.Dither.NONE) for im in images]
    gif=OUT.with_suffix('.gif')
    images[0].save(gif,save_all=True,append_images=images[1:],duration=180,loop=0,optimize=True,disposal=1)
    print('Uplink GIF:',len(images),'frames;',gif.stat().st_size,'bytes')
    print('Actual terminal frames, synthetic agent activity and real zoom/follow/layout controls.')
