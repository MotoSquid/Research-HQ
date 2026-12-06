const {codexContext,commandReference,resultExit}=require('./codex-context');
const fs=require('fs'), path=require('path'), os=require('os');
const HOME=os.homedir(), MAX=1024*1024;
function within(p,root){if(!p||!root||!path.isAbsolute(p))return false;const r=path.relative(root,p);return r===''||(!r.startsWith('..'+path.sep)&&r!=='..'&&!path.isAbsolute(r));}
function cleanName(s){return typeof s==='string'&&/^[\w .:/-]{1,80}$/.test(s)?s:'Tool';}
function safePath(s,cwd,roots){if(typeof s!=='string'||s.length>400||/[\r\n\x00]/.test(s))return null;const p=path.resolve(cwd||roots[0]||HOME,s);return roots.some(r=>within(p,r))?p:null;}
function fileLabel(p,roots){const root=roots.find(r=>within(p,r));return root?path.relative(root,p):null;}
function readRange(f,start,len){const fd=fs.openSync(f,'r');try{const b=Buffer.alloc(len);const n=fs.readSync(fd,b,0,len,start);return b.subarray(0,n);}finally{fs.closeSync(fd);}}
function lines(buf,skipFirst=false){let s=buf.toString('utf8');if(skipFirst){const i=s.indexOf('\n');if(i<0)return [];s=s.slice(i+1);}return s.split('\n').flatMap(l=>{try{return [JSON.parse(l)];}catch{return [];}});}
function cwdFrom(f,agent){if(agent==='Grok'){try{const cwd=decodeURIComponent(path.basename(path.dirname(path.dirname(f))));return path.isAbsolute(cwd)?cwd:null;}catch{return null;}}try{for(const x of lines(readRange(f,0,65536))){const cwd=agent==='Codex'? (x.type==='session_meta'&&x.payload?.cwd):x.cwd;if(typeof cwd==='string')return cwd;}}catch{}return null;}
function parseArgs(v){if(v&&typeof v==='object')return v;try{return JSON.parse(v);}catch{return {};}}
function opFrom(v){const parts=typeof v==='string'?[v]:Array.isArray(v)?v.filter(x=>x&&['text','input_text'].includes(x.type)).map(x=>x.text):[];const m=parts.filter(x=>typeof x==='string').join(' ').slice(0,2500).match(/\b(?:[A-Z][A-Z0-9]{1,11}?)\d{3,}(?:-[A-Z]\d+)?\b/i);return m?m[0].toUpperCase():null;}
function shellContext(raw,cwd,roots,workdir){
 const literal=s=>typeof s==='string'&&s.length<400&&/^[A-Za-z0-9_./+@ -]+$/.test(s);
 const resolve=s=>literal(s)?safePath(s,cwd,roots):null;
 if(typeof raw!=='string')return null;
 // Recognize explicit leading cd and simple literal read commands only.
 const cd=raw.match(/^\s*cd\s+(?:"([^"]+)"|'([^']+)'|([A-Za-z0-9_./+@-]+))\s*(?:&&|;|$)/);
 if(cd){const p=resolve(cd[1]||cd[2]||cd[3]);if(p)return {path:p,mode:'command',reason:'Explicit command directory'};}
 const read=raw.match(/^\s*(?:cat|head|tail|wc|ls|stat)\s+(?:(?:-[A-Za-z]+|[0-9]+)\s+)*(?:"([^"]+)"|'([^']+)'|([A-Za-z0-9_./+@-]+))\s*$/);
 if(read){const p=resolve(read[1]||read[2]||read[3]);if(p)return {path:p,mode:'read',reason:'Literal inspection command target'};}
 if(literal(workdir)){const p=resolve(workdir);if(p)return {path:p,mode:'command',reason:'Tool working directory'};}
 return null;
}
function toolContext(name,a,cwd,roots){
 const p=a.file_path??a.path??a.filename??a.target_file??a.target_directory;
 if(/^(Read|read_file|Glob|Grep|grep|list_dir)$/i.test(name)){const f=safePath(p,cwd,roots);if(f)return {path:f,mode:'read',reason:'Logged inspection target'};}
 if(/^(Bash|exec|exec_command|run_terminal_command)$/i.test(name))return shellContext(a.command??a.cmd,cwd,roots,a.workdir??a.cwd);
 return null;
}
function eventList(x,agent,cwd,roots){const out=[];const t=Date.parse((agent==='Grok'?x.ts:x.timestamp)||'');if(!Number.isFinite(t))return out;
const add=(kind,name,id,file,failed=false,extra={})=>out.push({t,kind,name:cleanName(name),id:typeof id==='string'?id:'',file:safePath(file,cwd,roots),failed,...extra});
if(agent==='Grok'){
 if(x.type==='turn_started')add('start','Turn');
 else if(x.type==='turn_ended')add(x.outcome==='completed'?'done':'abort','Turn');
 else if(x.type==='tool_started')add('call',x.tool_name,'',null);
 else if(x.type==='tool_completed')add('command',x.tool_name,x.tool_call_id,null,x.outcome!=='success',{duration:Number.isFinite(x.duration_ms)?x.duration_ms:null});
 return out;
}
if(agent==='Codex'){const p=x.payload||{};if(x.type==='response_item'&&p.type==='message'&&p.role==='user'){const op=opFrom(p.content);if(op)add('assignment','Assignment','',null,false,{op});}if(x.type==='event_msg'&&p.type==='item_completed'&&p.item?.type==='UserMessage'){const op=opFrom(p.item.content);if(op)add('assignment','Assignment','',null,false,{op});}
if(x.type==='event_msg'&&['task_started','task_complete','turn_aborted'].includes(p.type))add(p.type==='task_started'?'start':p.type==='task_complete'?'done':'abort','Turn','',null,false,{duration:Number.isFinite(p.duration_ms)?p.duration_ms:null});
if(x.type==='event_msg'&&p.type==='item_completed'){const i=p.item||{};if(i.type==='CommandExecution'){const label=commandCategory(i.command)||'Command';add('command',label,i.id,null,Number.isInteger(i.exit_code)&&i.exit_code!==0,{exit:Number.isInteger(i.exit_code)?i.exit_code:null});}if(i.type==='FileChange'){const c=i.changes||{};for(const f of (Array.isArray(c)?c.map(a=>a.path||a.file_path):Object.keys(c)).slice(0,20))add('edit','FileChange',i.id,f,/fail|error|abort/i.test(String(i.status)),{write:true});}}
if(x.type==='response_item'&&['function_call','custom_tool_call'].includes(p.type)){const raw=p.arguments??p.input,a=parseArgs(raw)||{};const context=toolContext(p.name,a,cwd,roots)||(p.name==='exec'&&typeof raw==='string'?codexContext(raw,cwd,roots):null)||(/^(exec_command|exec)$/.test(p.name)?commandReference(a.cmd??a.command,cwd,roots,a.workdir??a.cwd):null);add('call',p.name,p.call_id,a.file_path??a.path??a.filename,false,{detail:commandCategory(a.command??p.input),context,write:/^(write_file|edit_file|apply_patch)$/.test(p.name)});}
if(x.type==='response_item'&&['function_call_output','custom_tool_call_output'].includes(p.type)){const exit=resultExit(p.output);add('result','Tool result',p.call_id,null,exit!==null&&exit!==0,{exit});}
}else if(agent==='Claude'&&Array.isArray(x.message?.content)){if(x.type==='user'){const op=opFrom(x.message.content);if(op)add('assignment','Assignment','',null,false,{op});}for(const b of x.message.content){if(b.type==='tool_use'){const a=b.input||{};add('call',b.name,b.id,a.file_path??a.path??a.filename,false,{detail:commandCategory(a.command),context:toolContext(b.name,a,cwd,roots),write:/^(Write|Edit|MultiEdit|NotebookEdit)$/.test(b.name)});}else if(b.type==='tool_result')add('result','Tool result',b.tool_use_id,null,!!b.is_error);}}
if(agent==='Claude'&&x.type==='user'&&typeof x.message?.content==='string'){const op=opFrom(x.message.content);if(op)add('assignment','Assignment','',null,false,{op});}
if(agent==='Claude'&&x.type==='assistant'&&x.message?.stop_reason==='end_turn')add('done','Turn');
return out;}
function commandCategory(raw){if(typeof raw!=='string')return null;if(/\b(?:lake\s+(?:env\s+lean|build)|lean\s+[^\n]*\.lean)\b/i.test(raw))return 'Lean command';if(/\b(?:kissat|cadical|z3|cvc5|minisat|cryptominisat|pysat)\b/i.test(raw))return 'Solver command';if(/\bgit\s+(?:status|diff|log|show|rev-parse)\b/i.test(raw))return 'Git inspection';if(/\b(?:pytest|unittest|cargo\s+test|npm\s+test)\b/i.test(raw))return 'Test command';if(/\b(?:python3?|node|bash|sh)\b/i.test(raw))return 'Script command';return null;}
function fold(events,agent){let turn=null;const pending=new Map(), names=new Map();let last=null,op=null,started=null,duration=null,lastAction=null;for(const e of events){if(e.kind==='assignment'){op=e.op;started=e.t;duration=null;turn='running';}else if(e.kind==='start'){turn='running';started=e.t;duration=null;pending.clear();}else if(e.kind==='done'||e.kind==='abort'){turn=e.kind==='done'?'finished':'aborted';duration=e.duration??(started!==null?Math.max(0,e.t-started):null);pending.clear();}else if(e.kind==='call'){if(e.id){pending.set(e.id,e);names.set(e.id,e);}turn='running';}else if(e.kind==='result'){const p=names.get(e.id);if(p){e.name=p.name;e.file=e.file||p.file;e.detail=p.detail;e.context=p.context;e.write=p.write&&!e.failed;}pending.delete(e.id);}if(['call','result','command','edit'].includes(e.kind)){lastAction=e;const m=e.file?.match(/(?:^|[\/])((?:[A-Z][A-Z0-9]{1,11}?)\d{3,})(?:[\/.-]|$)/i);if(m&&(!op||!op.startsWith(m[1].toUpperCase())))op=m[1].toUpperCase();}last=e;}return {turn,pending:[...pending.values()],last,op,started,duration,lastAction};}
function status(f,now=Date.now()){const e=f.last;if(!e)return 'No recorded activity';if(f.turn==='finished')return 'Turn completed';if(f.turn==='aborted')return 'Turn aborted';const age=now-e.t;if(f.pending.length)return age<120000?'Tool pending (logged)':'Unresolved tool call';return age<30000?'Recent activity':'No recent activity';}
function discover(roots=[]){const found=[];const dirs=(p)=>{try{return fs.readdirSync(p,{withFileTypes:true});}catch{return [];}};function collect(dir,agent,depth){for(const d of dirs(dir)){const p=path.join(dir,d.name);if(d.isDirectory()&&depth>0)collect(p,agent,depth-1);else if(d.isFile()&&d.name.endsWith('.jsonl')){try{found.push({f:p,agent,mtime:fs.statSync(p).mtimeMs});}catch{}}}}
const base=process.env.CODEX_HOME||path.join(HOME,'.codex');const days=new Set();for(let i=0;i<7;i++){const d=new Date(Date.now()-i*86400000);for(const utc of [true,false]){const y=utc?d.getUTCFullYear():d.getFullYear(),m=(utc?d.getUTCMonth():d.getMonth())+1,day=utc?d.getUTCDate():d.getDate();days.add(path.join(base,'sessions',String(y),String(m).padStart(2,'0'),String(day).padStart(2,'0')));}}for(const d of days)collect(d,'Codex',0);
const cl=process.env.CLAUDE_CONFIG_DIR||path.join(HOME,'.claude');collect(path.join(cl,'projects'),'Claude',1);
const grok=path.join(HOME,'.grok','sessions');
for(const d of dirs(grok)){if(!d.isDirectory())continue;let cwd;try{cwd=decodeURIComponent(d.name);}catch{continue;}if(!roots.some(r=>within(cwd,r)))continue;const folder=path.join(grok,d.name);for(const session of dirs(folder)){if(!session.isDirectory())continue;const f=path.join(folder,session.name,'events.jsonl');try{const st=fs.lstatSync(f);if(st.isFile())found.push({f,agent:'Grok',mtime:st.mtimeMs});}catch{}}}
return found.sort((a,b)=>b.mtime-a.mtime);}
class Tracker{constructor(){this.cache=new Map();this.cwds=new Map();this.selected=[];this.roots=[];this.lastScan=0;}
refresh(roots,force=false){const now=Date.now();if(JSON.stringify(roots)!==JSON.stringify(this.roots)){this.cache.clear();this.selected=[];this.roots=roots;force=true;}if(!roots.length)return [];
if(force||now-this.lastScan>15000){this.lastScan=now;const found=discover(roots);const counts={Codex:0,Claude:0,Grok:0};this.selected=[];for(const f of found){if(counts[f.agent]>=6)continue;if(f.agent==='Codex'){try{const m=lines(readRange(f.f,0,65536)).find(x=>x.type==='session_meta')?.payload;if(m?.source?.subagent&&m.parent_thread_id)continue;}catch{}}let cwd=this.cwds.get(f.f);if(!cwd){cwd=cwdFrom(f.f,f.agent);if(cwd)this.cwds.set(f.f,cwd);}if(cwd&&roots.some(r=>within(cwd,r))){this.selected.push({...f,cwd});counts[f.agent]++;}if(counts.Codex>=6&&counts.Claude>=6&&counts.Grok>=6)break;}const keep=new Set(this.selected.map(x=>x.f));for(const k of this.cache.keys())if(!keep.has(k))this.cache.delete(k);}
for(const s of this.selected){try{const st=fs.statSync(s.f);let c=this.cache.get(s.f);if(!c||st.size<c.offset||st.size-c.offset>MAX){const start=Math.max(0,st.size-MAX);c={offset:start,events:[],partial:Buffer.alloc(0),skip:start>0};}if(st.size>c.offset){const chunk=readRange(s.f,c.offset,Math.min(MAX,st.size-c.offset));c.offset+=chunk.length;let b=Buffer.concat([c.partial,chunk]);if(c.skip){const n=b.indexOf(10);if(n>=0){b=b.subarray(n+1);c.skip=false;}else{c.partial=Buffer.alloc(0);this.cache.set(s.f,c);continue;}}
const last=b.lastIndexOf(10);if(last>=0){for(const x of lines(b.subarray(0,last+1)))c.events.push(...eventList(x,s.agent,s.cwd,roots));c.partial=b.subarray(last+1);}else c.partial=b;if(c.partial.length>MAX){c.partial=Buffer.alloc(0);c.skip=true;}c.events=c.events.slice(-300);}this.cache.set(s.f,c);}catch{}}
return this.selected.map(s=>{const events=this.cache.get(s.f)?.events||[];const summary=fold(events,s.agent);return {...s,id:(s.agent==='Grok'?path.basename(path.dirname(s.f)):path.basename(s.f,'.jsonl')).slice(-8),events,...summary,status:status(summary,now)};}).filter(s=>s.last).sort((a,b)=>b.last.t-a.last.t);}}
module.exports={Tracker,eventList,fold,status,within,fileLabel,discover,cwdFrom,commandCategory,shellContext,toolContext};