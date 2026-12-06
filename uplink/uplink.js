#!/usr/bin/env node
'use strict';
const fs=require('fs'),os=require('os'),path=require('path');
const {Tracker}=require('../shared/core'),{Resources}=require('../shared/telemetry'),{Presence}=require('../shared/presence'),coordinator=require('../shared/coordinator');
const {scan,diff,build,Canvas,safe,clean,colors,clusterEdge,clusterLabelBudget}=require('./atlas');
const {recentChildren}=require('../shared/swarm');
const opencode=require('../shared/opencode');
const {Input,toolbar,panbar,hit,MAX_ZOOM}=require('./touch');
const {pick,details,wrap}=require('./inspect');
const {tier,guides}=require('./hub');
const args=process.argv.slice(2),home=os.homedir();
if(args.includes('--help')){console.log('headquarters-oracle [--project PATH] [--snapshot] [--no-color] [--no-mouse] [--touch-debug]\nDefault: current Git workspace, otherwise current directory. Use --project PATH for another workspace.\nTap zoom and directional pan controls; drag the map if your terminal forwards drag events. Use --no-mouse to disable terminal mouse tracking.\nKeys: +/- zoom (web and directory 1-10x), arrows pan, F fit, W directory/web, C constellation/classic, I close inspector, T trails, M heat, B pulses, S child sessions, 1-5 follow (again to release), P pause, H health, E events, Q quit.');process.exit(0);}
let requested=null,snapshot=false,noColor=false,noMouse=false,touchDebug=false;
for(let i=0;i<args.length;i++){if(args[i]==='--project'&&args[i+1])requested=args[++i];else if(args[i]==='--snapshot')snapshot=true;else if(args[i]==='--no-color')noColor=true;else if(args[i]==='--no-mouse')noMouse=true;else if(args[i]==='--touch-debug')touchDebug=true;else{console.error('Unknown or incomplete option: '+clean(args[i]));process.exit(2);}}
function defaultRoot(){let p=process.cwd();while(p!==path.dirname(p)){if(fs.existsSync(path.join(p,'.git')))return p;p=path.dirname(p);}return process.cwd();}
let root;
try{const input=requested?(requested.startsWith('~/' )?path.join(home,requested.slice(2)):path.resolve(requested)):defaultRoot();root=fs.realpathSync(input);if(!fs.statSync(root).isDirectory()||root==='/'||root===home)throw Error('Choose a project directory, not your home or filesystem root.');}catch(e){console.error('Cannot open project: '+clean(e.message));process.exit(2);}
const tty=process.stdin.isTTY&&process.stdout.isTTY,ansi=!noColor&&process.env.TERM!=='dumb'&&!process.env.NO_COLOR;
const mouseEnabled=tty&&!snapshot&&!noMouse&&process.env.TERM!=='dumb';
if(!snapshot&&!tty){console.error('Interactive ORACLE needs a terminal. Use SSH -t or --snapshot.');process.exit(2);}
const tracker=new Tracker(),presence=new Presence(),resources=new Resources();
let indexRevision=0,scanEvery=3000,idx=null,agents=[],children=[],events=[],health=null,lastPoll=0,lastScan=0,lastHealth=0,paused=false,web=true,trails=true,showHeat=false,pulses=true,showChildren=true,showHealth=false,showEvents=true,zoom=1,pan={x:0,y:0},focus=null,graph=null,graphKey='',targets=new Map(),trailLog=new Map(),status='Starting',closed=false,timer=null,lastFrame='',lastDraw=0,redraw=true;
let layoutStyle='hub',inspected=null,inspectPage=0;
let touchLayout=null,gesture=null,lastPress=null,touchCount=0,touchStatus="Waiting for touch",touchAction="",touchActionAt=0;
const names=['Codex','Claude','Grok','ChatGPT','OpenCode'],clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const valid=p=>safe(root,p);
function item(p){return valid(p)?{root:'0',file:path.relative(root,p).split(path.sep).join('/'),path:p}:null;}
function poll(now,force=false){
 if(force||now-lastScan>=scanEvery){lastScan=now;try{const started=Date.now(),fresh=scan(root);scanEvery=Math.max(3000,Math.min(30000,(Date.now()-started)*30));if(idx){let changes=diff(idx.files,fresh.files,now);if(changes.some(e=>e.name==='Created'||e.name==='Deleted'))indexRevision++;if(idx.capped||fresh.capped||idx.errors||fresh.errors)changes=changes.filter(e=>e.name==='Changed');events.push(...changes);events=events.slice(-100);}else indexRevision++;idx=fresh;status=fresh.errors?'PARTIAL INDEX':'LIVE';redraw=true;}catch{status='INDEX ERROR';}}
 if(force||now-lastPoll>=5000){lastPoll=now;try{const ss=tracker.refresh([root],force),oc=opencode.snapshot([root],valid,item,now);agents=[...presence.snapshot(ss,[root],valid,item,now),coordinator.snapshot(coordinator.read([root],valid),item,now),oc.presence];children=[...recentChildren([root],ss,valid,item,now),...oc.children];redraw=true;}catch{status='TELEMETRY ERROR';}}
 if(showHealth&&(force||now-lastHealth>=5000)){lastHealth=now;try{health=resources.sample([root]);}catch{health=null;}redraw=true;}
}
function dimensions(){return {cols:Math.min(180,Math.max(1,(process.stdout.columns||100)-1)),rows:Math.min(75,Math.max(1,process.stdout.rows||40))};}
function fmtTime(t){return new Date(t).toLocaleTimeString('en-GB',{hour12:false});}
function paint(s,c){return ansi?'\x1b[38;5;'+c+'m'+s+'\x1b[0m':s;}
function lineText(s,cols,c=colors.text){return paint(clean(s).slice(0,cols).padEnd(cols,' '),c);}
function inspectDisplay(cols,rows,now){
 const d=details(inspected,graph,idx?.files,events,[...agents,...children]),lines=[lineText(' ORACLE / UPLINK 2.4  ·  NODE INSPECTOR',cols,220),lineText(' '+(d.folder?'DIRECTORY':'FILE')+'  |  '+d.name,cols,colors.folder)];
 const content=[...wrap('Path: '+(d.key||'.'),cols-2),d.folder?'Indexed descendants: '+d.count:d.meta?'Size: '+d.meta.size.toLocaleString()+' bytes':'File metadata unavailable',...(d.meta?['Modified: '+new Date(d.meta.mtime).toISOString()]:[]),'','Current logged targets:',...(d.who.length?d.who:['None at this exact path']),'','Recent observed filesystem events:',...(d.recent.length?d.recent.flatMap(e=>wrap(fmtTime(e.t)+' '+e.name+' '+e.file,cols-2)):['None observed while connected'])];
 const pageSize=rows-5,pages=Math.max(1,Math.ceil(content.length/pageSize));inspectPage=clamp(inspectPage,0,pages-1);
 for(let i=0;i<pageSize;i++)lines.push(lineText(' '+(content[inspectPage*pageSize+i]||''),cols,colors.text));
 const zones=[{label:'[ PREV ]',key:'j',disabled:inspectPage===0},{label:'[ NEXT ]',key:'k',disabled:inspectPage===pages-1},{label:'[ CLOSE ]',key:'i'}].map((b,i)=>({...b,x:Math.floor(i*cols/3)+1,end:Math.floor((i+1)*cols/3)-(i===2?0:1)}));
 lines.push(bar(zones,cols),lineText(' Page '+(inspectPage+1)+'/'+pages+' | I close | J/K page',cols,220),lineText(' Read-only index metadata; no file content loaded.',cols,colors.muted));
 touchLayout={cols,rows,modal:true,buttons:zones,barRow:rows-2};
 return lines.join('\n');
}
function bar(buttons,cols,blank=false,panControls=false){let out='',col=1;for(const b of buttons){const width=b.end-b.x+1,label=blank?'':b.label,pad=Math.max(0,Math.floor((width-label.length)/2)),txt=' '.repeat(pad)+label+' '.repeat(Math.max(0,width-pad-label.length));out+=' '.repeat(b.x-col)+(ansi?'\x1b[48;5;'+(b.disabled?233:panControls?236:235)+'m'+paint(txt,b.disabled?244:panControls?117:221):txt);col=b.end+1;}return out+' '.repeat(Math.max(0,cols-col+1));}
function display(now){
 const {cols,rows}=dimensions();
 if(cols<42||rows<18){touchLayout=null;return [lineText('ORACLE / enlarge terminal',cols,220),lineText('Minimum: 42 columns x 18 rows',cols),lineText('Q quit',cols)].join('\n');}
 if(inspected!==null)return inspectDisplay(cols,rows,now);
 const eventRows=showEvents?Math.min(rows>=32?5:3,Math.max(1,rows-19)):0,healthRows=showHealth&&rows>=20?1:0;
 const ocKids=showChildren?children.filter(c=>c.agent==='OpenCode'):[];
 const childRows=rows>=28?Math.min(4,ocKids.length):0;
 const mapRows=Math.max(3,rows-13-eventRows-healthRows-childRows),c=new Canvas(cols,mapRows);
 const compact=web&&layoutStyle==="constellation",hub=web&&layoutStyle==='hub';
 const cap=Math.min(hub?tier(zoom).cap:zoom===1?60:zoom===2?110:compact?140:220,Math.max(28,Math.floor(cols*mapRows/(zoom===1?40:zoom===2?22:15))));
 // Stable geometry until the actual set of files or view mode changes.
 const detail=Math.min(5,zoom);
 const k=web+'|'+layoutStyle+'|'+detail+'|'+cap+'|'+indexRevision;
 const visibleChildren=showChildren?children:[],allAgents=[...agents,...visibleChildren];
 const missing=allAgents.some(a=>a.target?.file&&idx?.files.has(a.target.file)&&!graph?.nodes.has(a.target.file));
 const targetSig=allAgents.map(a=>a.target?.file||'').join('\0');
 if(k!==graphKey||(web&&missing&&targetSig!==display.lastTargets)){graph=build(idx?.files||new Map(),allAgents,web,cap,detail,layoutStyle);graphKey=k;display.lastTargets=targetSig;}
 const sx=(x)=>c.w/2+(x-pan.x)*Math.max(5,(c.w-22)/2)*zoom,sy=(y)=>c.h/2+(y-pan.y)*Math.max(5,(c.h-16)/2)*zoom;
 if(focus){const a=agents.find(a=>a.agent===focus),n=a?.target&&graph.locate(a.target.file);if(n){const factor=paused?1:Math.min(1,Math.max(.12,(now-followAt)/350));pan={x:pan.x+(n.x-pan.x)*factor,y:pan.y+(n.y-pan.y)*factor};if(Math.abs(n.x-pan.x)+Math.abs(n.y-pan.y)<.005)pan={x:n.x,y:n.y};followAt=now;}}
 const changed=new Map(),heatCounts=new Map(),pulseNodes=new Map();for(const e of events){const age=now-e.t;if(age<0||age>300000)continue;const n=graph.locate(e.file);if(!n)continue;heatCounts.set(n.key,(heatCounts.get(n.key)||0)+1);if(age<60000)changed.set(n.key,e.name);if(age<2200)pulseNodes.set(n.key,e);}
 if(showHeat)for(const [key,count] of heatCounts){const n=graph.nodes.get(key),color=count>=8?203:count>=4?214:220;c.ring(sx(n.x),sy(n.y),Math.min(11,4+Math.sqrt(count)*2),color,2);}

 if(hub)guides(c,sx,sy,zoom);
 const activeKeys=new Set();for(const a of allAgents){let n=a.target&&graph.locate(a.target.file);while(n&&n!==graph.root){activeKeys.add(n.key);n=graph.nodes.get(n.parent);}}
 for(const n of graph.nodes.values()){if(n===graph.root||compact&&!clusterEdge(n,activeKeys))continue;const p=graph.nodes.get(n.parent);c.line(sx(p.x),sy(p.y),sx(n.x),sy(n.y),n.depth===1?103:hub&&activeKeys.has(n.key)?110:hub?241:colors.edge);}
 for(const n of graph.nodes.values()){const col=n===graph.root?colors.root:colors[changed.get(n.key)]||colors[n.folder?'folder':'file'];const x=sx(n.x),y=sy(n.y);if(hub&&(n===graph.root||n.depth===1&&n.folder))c.ring(x,y,n===graph.root?6:3,col,3);c.marker(x,y,col,n===graph.root?8:4,n===graph.root||hub&&n.depth===1&&n.folder?255:n.folder?126:54);}
 if(pulses)for(const [key,e] of pulseNodes){const n=graph.nodes.get(key),age=now-e.t;c.ring(sx(n.x),sy(n.y),3+age/220,colors[e.name],3);}
 const points=[];for(const n of graph.nodes.values()){const x=Math.round(sx(n.x)/2)+1,y=Math.round(sy(n.y)/4)+5;if(x>=1&&x<=cols&&y>=5&&y<=mapRows+4)points.push({key:n.key,x,y});}
 const seen=new Set();
 for(const a of agents){if(!a.target)continue;const n=graph.locate(a.target.file);if(!n)continue;seen.add(a.agent);
  const old=targets.get(a.agent),key=n.key;
  if(!old){targets.set(a.agent,{key,x:n.x,y:n.y,fromX:n.x,fromY:n.y,at:now});}
  else if(old.key!==key||old.x!==n.x||old.y!==n.y){const t=clamp((now-old.at)/400,0,1);targets.set(a.agent,{key,x:n.x,y:n.y,fromX:old.fromX+(old.x-old.fromX)*t,fromY:old.fromY+(old.y-old.fromY)*t,at:now});}
  if(!paused&&a.target.kind!=='context'){const list=trailLog.get(a.agent)||[],last=list.at(-1);if(!last||last.file!==a.target.file)list.push({file:a.target.file,t:a.target.t});else last.t=Math.max(last.t,a.target.t);trailLog.set(a.agent,list.filter(t=>now-t.t<300000).slice(-8));}
 }
 for(const key of targets.keys())if(!seen.has(key))targets.delete(key);
 if(trails)for(const [agent,list] of trailLog){let last=null;for(const t of list){const age=now-t.t;if(age>300000){last=null;continue;}const n=graph.locate(t.file);if(last&&last!==n){const x=sx(last.x),y=sy(last.y),xx=sx(n.x),yy=sy(n.y);const shade=age>180000?240:age>90000?244:colors[agent];c.line(x,y,xx,yy,shade,2);if(age<60000){const phase=(now%1800)/1800;c.marker(x+(xx-x)*phase,y+(yy-y)*phase,colors[agent],5,60);}}last=n;}}
 function labelNear(x,y,text,col,rank,nodeKey){for(const [dx,dy] of [[0,7],[0,-8],[0,12],[0,-13],[text.length+4,0],[-text.length-4,0],[text.length+4,8],[-text.length-4,8]])if(c.label(x+dx,y+dy,text,col,rank)){if(nodeKey!==undefined){const x0=Math.round((x+dx)/2-text.length/2)+1;points.push({key:nodeKey,label:true,x:x0,end:x0+text.length-1,y:Math.round((y+dy)/4)+5});}return true;}return false;}
 const stacks=new Map();
 for(const a of agents){const p=targets.get(a.agent);if(!p)continue;const stack=stacks.get(p.key)||[];stack.push(a);stacks.set(p.key,stack);}
 for(const [key,list] of stacks){list.forEach((a,i)=>{const p=targets.get(a.agent),t=clamp((now-p.at)/400,0,1),x=sx(p.fromX+(p.x-p.fromX)*t)+(i-(list.length-1)/2)*8,y=sy(p.fromY+(p.y-p.fromY)*t)-5,col=colors[a.agent];c.line(sx(p.x),sy(p.y),x,y,col,3);c.ring(x,y,hub?5:4,col,8);c.marker(x,y,col,9,255);const label=a.agent==='ChatGPT'?'GPT':a.agent.toUpperCase();labelNear(x,y-10,label,col,10);});}
 const childPositions=new Map();for(const [i,child] of visibleChildren.entries()){if(!child.target)continue;const n=graph.locate(child.target.file);childPositions.set(child.id,{x:sx(n.x)+(i%3)*5+4,y:sy(n.y)+5+Math.floor(i/3)*4});}
 for(const child of visibleChildren){if(!child.target)continue;const n=graph.locate(child.target.file),parent=targets.get(child.agent),{x,y}=childPositions.get(child.id),col=colors[child.agent],nested=child.agent==='OpenCode'?childPositions.get(child.parent):null;if(nested)c.line(nested.x,nested.y,x,y,col,2);if(parent&&agents.some(p=>p.agent===child.agent&&p.session&&(child.agent==='OpenCode'?child.parent===p.session:child.parent.endsWith(p.session))))c.line(sx(parent.x),sy(parent.y),x,y,col,2);c.line(sx(n.x),sy(n.y),x,y,col,3);c.marker(x,y,col,8,18);labelNear(x,y,(child.agent==='OpenCode'?'OC':child.agent[0])+'-'+child.short,col,9);}
 labelNear(sx(0),sy(0),'WORKSPACE',colors.root,7,'');
 for(const n of graph.nodes.values())if(n.depth===1)labelNear(sx(n.x),sy(n.y),(n.name+(n.folder?' '+n.count:'')).slice(0,18),colors[n.folder?'folder':'file'],6,n.key);
 if(zoom>=2){
  const labelCounts=new Map(),exact=new Set(allAgents.map(a=>a.target&&graph.locate(a.target.file)?.key).filter(Boolean));
  const candidates=[...graph.nodes.values()].filter(n=>n.depth>1&&(n.folder||zoom>=3||changed.has(n.key)||exact.has(n.key))).sort((a,b)=>Number(exact.has(b.key))-Number(exact.has(a.key))||Number(changed.has(b.key))-Number(changed.has(a.key))||Number(b.folder)-Number(a.folder)||a.depth-b.depth||a.key.localeCompare(b.key));
  for(const n of candidates){
   const top=n.key.split('/')[0],used=labelCounts.get(top)||0;
   if(zoom>5&&(sx(n.x)<0||sx(n.x)>=c.w||sy(n.y)<0||sy(n.y)>=c.h))continue;
   if((compact||hub)&&used>=(hub?tier(zoom).labels:clusterLabelBudget(zoom))&&!exact.has(n.key))continue;
   if(compact&&!n.folder&&!changed.has(n.key)&&!exact.has(n.key)&&zoom<3)continue;
   const maxName=zoom>5?Math.min(40,Math.max(18,Math.floor(cols/3))):18;
   const name=n.name.length>maxName?n.name.slice(0,maxName-3)+'...':n.name;
   if(labelNear(sx(n.x),sy(n.y),name,colors[n.folder?'folder':'file'],5,n.key))labelCounts.set(top,used+1);
  }
 }

 const lines=[lineText(' ORACLE / UPLINK 2.4   '+(paused?'PAUSED':status)+'   '+(web?'PROJECT WEB':'DIRECTORY')+'   '+zoom+'x'+(showHeat?' HEAT':'')+(focus?' FOLLOW '+focus:'')+(web?' '+(layoutStyle==='hub'?'HUB':layoutStyle==='constellation'?'CONSTELLATION':'CLASSIC'):''),cols,220),lineText(' '+path.basename(root)+'  |  '+(idx?.files.size||0).toLocaleString('en-US')+(status==='INDEX ERROR'?' (stale)':idx?.errors?' (partial)':'')+' indexed / '+(graph.nodes.size-1)+' nodes'+(graph.omitted?' / '+graph.omitted+' files collapsed':''),cols,colors.muted)];
 const buttons=toolbar(cols,web,zoom),panButtons=panbar(cols,zoom);
 if(touchDebug)lines[1]=lineText(' TOUCH '+touchCount+' | '+touchStatus+' | X '+pan.x.toFixed(2)+' Y '+pan.y.toFixed(2),cols,colors.muted);
 else if(touchAction&&Date.now()-touchActionAt<3000)lines[1]=lineText(' TOUCH '+touchAction+' | '+zoom+'x | X '+pan.x.toFixed(2)+' Y '+pan.y.toFixed(2),cols,colors.root);
 lines.push(bar(buttons,cols),bar(buttons,cols,true),...c.lines(ansi),bar(panButtons,cols,false,true),bar(panButtons,cols,true,true));
 touchLayout={cols,rows,mapStart:5,mapEnd:mapRows+4,mapRows,buttons,panButtons,barRow:3,barEnd:4,panRow:mapRows+5,panEnd:mapRows+6,points};
 for(const name of names){const a=agents.find(a=>a.agent===name),state=a?.state||'unknown',target=a?.target,kind=target?.mode||'--';lines.push(lineText(' '+name.padEnd(8)+' '+state.padEnd(7)+' '+kind.padEnd(9)+' '+(visibleChildren.some(c=>c.agent===name)?'['+visibleChildren.filter(c=>c.agent===name).length+' child] ':'')+(target?(target.file||'workspace root'):a?.reason||'No session'),cols,colors[name]));}
 for(const child of ocKids.slice(0,childRows))lines.push(lineText('   OC/'+child.short+' '+(child.role||'child')+' '+child.state+' '+(child.target?.file||'Target unknown'),cols,colors.OpenCode));
 if(healthRows){const s=health?.system;lines.push(lineText(s?' CPU '+(Number.isFinite(s.cpu)?s.cpu.toFixed(0)+'%':'sampling')+' | RAM '+(s.used/1073741824).toFixed(1)+'/'+(s.total/1073741824).toFixed(1)+' GiB | TEMP '+(s.tempCpu??'--')+' C':' Health: sampling',cols,colors.root));}
 if(showEvents){lines.push(lineText(' FILESYSTEM / observed while connected',cols,colors.muted));const latest=events.slice(-(eventRows-1)).reverse();for(let i=0;i<eventRows-1;i++){const e=latest[i];lines.push(e?lineText(' '+fmtTime(e.t)+' '+e.name.toUpperCase().padEnd(7)+' '+e.file,cols,colors[e.name]):lineText(i===0?' Waiting for changes...':'',cols,colors.muted));}}
 lines.push(lineText(' +/- Zoom | Arrows | F Fit | W Web | T Trail | M Heat',cols,220),lineText(' 1-5 Follow | C Layout | Tap node | P Pause | H/E/S | Q',cols,220));
 return lines.slice(0,rows).join('\n');
}
function cleanup(code=0){if(closed)return;closed=true;if(timer)clearInterval(timer);if(tty&&!snapshot){try{process.stdin.setRawMode(false);}catch{}process.stdin.pause();process.stdout.write((mouseEnabled?'\x1b[?1002l\x1b[?1000l\x1b[?1006l':'')+'\x1b[0m\x1b[?25h\x1b[?1049l');}process.exitCode=code;}
function key(s){if(inspected!==null&&!['q','\x03'].includes(s)){if(s==='i'){inspected=null;inspectPage=0;lastFrame='';}else if(s==='j'||s==='\x1b[A')inspectPage=Math.max(0,inspectPage-1);else if(s==='k'||s==='\x1b[B')inspectPage++;redraw=true;return;}switch(s){case 'c':layoutStyle=layoutStyle==='hub'?'classic':layoutStyle==='classic'?'constellation':'hub';focus=null;pan={x:0,y:0};targets.clear();break;case 'q':case '\x03':cleanup();return;case '+':case '=':focus=null;zoom=Math.min(MAX_ZOOM,zoom+1);break;case '-':focus=null;zoom=Math.max(1,zoom-1);if(zoom===1)pan={x:0,y:0};break;case 'f':zoom=1;focus=null;pan={x:0,y:0};break;case 'w':web=!web;focus=null;pan={x:0,y:0};zoom=1;targets.clear();break;case 't':trails=!trails;break;case 'm':showHeat=!showHeat;break;case 's':showChildren=!showChildren;break;case 'b':pulses=!pulses;break;case 'p':paused=!paused;if(!paused)lastPoll=lastScan=0;break;case 'h':showHealth=!showHealth;lastHealth=0;break;case 'e':showEvents=!showEvents;break;case '1':case '2':case '3':case '4':case '5':{const next=names[Number(s)-1];focus=focus===next?null:next;zoom=Math.max(2,zoom);followAt=0;break;}case '\x1b[A':case '\x1b[B':case '\x1b[C':case '\x1b[D':focus=null;const d=.2/zoom;if(s.endsWith('A'))pan.y-=d;if(s.endsWith('B'))pan.y+=d;if(s.endsWith('C'))pan.x+=d;if(s.endsWith('D'))pan.x-=d;pan.x=clamp(pan.x,-1.5,1.5);pan.y=clamp(pan.y,-1.5,1.5);break;}redraw=true;}
function mouse(e){
 if(!mouseEnabled||!touchLayout||closed)return;
 const l=touchLayout,{x,y,b,release}=e;
 if(l.modal){if(release){if(gesture?.kind==='modal'){gesture=null;return;}if(y===l.barRow&&(b&3)===0){const k=hit(l.buttons,x);if(k)key(k);}return;}if(!(b&64)&&!(b&32)&&y===l.barRow&&(b&3)===0){const k=hit(l.buttons,x);gesture={kind:'modal'};if(k)key(k);}return;}
 const inside=x>=1&&x<=l.cols&&y>=l.mapStart&&y<=l.mapEnd;
 touchCount++;touchStatus=(release?'up':'down')+' '+x+','+y+' b='+b;redraw=true;
 const onZoom=y>=l.barRow&&y<=l.barEnd,onPan=y>=l.panRow&&y<=l.panEnd,onBar=onZoom||onPan;
 const action=()=>onBar?hit(onPan?l.panButtons:l.buttons,x):null;
 function invoke(k){if(!k)return;key(k);touchAction=({'-':'Zoom out','+':'Zoom in',f:'Fit',w:'Switch view','\x1b[A':'Pan up','\x1b[B':'Pan down','\x1b[C':'Pan right','\x1b[D':'Pan left'})[k]||'Control';touchActionAt=Date.now();touchStatus+=' -> '+touchAction;lastFrame='';}
 if(b&64){gesture={kind:"wheel"};if(!inside||zoom<=1)return;focus=null;const step=.18/zoom;switch(b&3){case 0:pan.y-=step;break;case 1:pan.y+=step;break;case 2:pan.x-=step;break;case 3:pan.x+=step;break;}pan.x=clamp(pan.x,-1.5,1.5);pan.y=clamp(pan.y,-1.5,1.5);redraw=true;return;}
 if(release){const k=action();const paired=lastPress&&Date.now()-lastPress.t<2000&&lastPress.x===x&&lastPress.y===y;
  if(k&&!gesture&&!paired&&(b&3)===0)invoke(k);
  else if(inside&&(gesture?.kind==='map'&&!gesture.moved&&Math.abs(x-gesture.x)<=1&&Math.abs(y-gesture.y)<=1||!gesture&&!paired&&(b&3)===0)){const node=pick(l.points,x,y);if(node!==null){inspected=node;inspectPage=0;lastFrame='';}}
  gesture=null;lastPress=null;return;}
 if(b&32){
  if(gesture?.kind!=='map'||(b&3)!==0)return;
  gesture.moved=true;if(zoom<=1)return;
  focus=null;const dx=x-gesture.x,dy=y-gesture.y;
  pan.x=clamp(gesture.pan.x-dx*2/(Math.max(5,(l.cols*2-22)/2)*zoom),-1.5,1.5);
  pan.y=clamp(gesture.pan.y-dy*4/(Math.max(5,(l.mapRows*4-16)/2)*zoom),-1.5,1.5);
  redraw=true;return;
 }
 if((b&3)!==0)return;
 if(onBar){gesture={kind:'button'};lastPress={x,y,t:Date.now()};invoke(action());return;}
 gesture=inside?{kind:'map',x,y,pan:{...pan}}:null;
}
let freezeTime=0,followAt=0;
function tick(){if(closed)return;const now=Date.now();if(process.stdout.writableNeedDrain)return;if(!paused){freezeTime=now;poll(now);}const moving=!paused&&([...targets.values()].some(p=>now-p.at<450)||focus||pulses&&events.some(e=>now-e.t<2200)||trails&&[...trailLog.values()].some(v=>v.length>1&&now-v.at(-1).t<60000));if(!redraw&&!moving&&now-lastDraw<1000)return;const frame=display(paused?freezeTime||now:now);lastDraw=now;redraw=false;if(frame!==lastFrame){process.stdout.write('\x1b[H'+frame.replace(/\n/g,'\x1b[K\r\n')+'\x1b[J');lastFrame=frame;}}
if(snapshot){poll(Date.now(),true);console.log(display(Date.now()));process.exit(0);}
process.on('SIGINT',()=>cleanup());process.on('SIGTERM',()=>cleanup());process.on('SIGHUP',()=>cleanup());process.on('uncaughtException',e=>{cleanup(1);console.error(clean(e.message));});process.stdout.on('resize',()=>{lastFrame='';gesture=null;lastPress=null;touchLayout=null;redraw=true;});process.stdin.on('end',()=>cleanup());
process.stdin.setRawMode(true);process.stdin.resume();process.stdin.setEncoding('utf8');
const input=new Input(key,mouse);
process.stdin.on('data',chunk=>{if(!closed)input.feed(chunk);});
process.stdout.write('\x1b[?1049h\x1b[?25l\x1b[2J'+(mouseEnabled?'\x1b[?1000h\x1b[?1002h\x1b[?1006h':''));
tick();timer=setInterval(tick,125);
