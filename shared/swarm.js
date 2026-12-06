'use strict';
const fs=require('fs'),path=require('path'),os=require('os'),{discover,eventList,fold,within}=require('./core');
const MAX=512*1024;
function readPart(f,tail=false){let fd;try{fd=fs.openSync(f,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);const st=fs.fstatSync(fd);if(!st.isFile())return [];const n=Math.min(st.size,tail?MAX:65536),start=tail?st.size-n:0,b=Buffer.alloc(n);let text=b.subarray(0,fs.readSync(fd,b,0,n,start)).toString('utf8');if(start)text=text.slice(text.indexOf('\n')+1);return text.split('\n').flatMap(l=>{try{return [JSON.parse(l)];}catch{return [];}});}catch{return [];}finally{if(fd!==undefined)fs.closeSync(fd);}}
const ident=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{4,100}$/.test(x);
function metadata(f,agent){const rows=readPart(f);if(agent==='Codex'){const m=rows.find(x=>x.type==='session_meta')?.payload;if(!m||!ident(m.id)||typeof m.cwd!=='string')return null;const child=!!m.source?.subagent&&ident(m.parent_thread_id);return {id:m.id,parent:child?m.parent_thread_id:null,child,cwd:m.cwd};}
 const m=rows.find(x=>x.isSidechain===true&&ident(x.agentId)&&ident(x.sessionId)&&typeof x.cwd==='string');if(!m||m.sessionId!==path.basename(path.dirname(path.dirname(f))))return null;return {id:m.agentId,parent:m.sessionId,child:true,cwd:m.cwd};}
function recentChildren(roots,sessions,valid,item,now=Date.now()){
 const candidates=[],parents=new Map();
 // Parent identities are local metadata, not inferred from timestamps.
 for(const s of sessions){if(s.agent==='Codex'){const m=metadata(s.f,'Codex');if(m&&!m.child)parents.set('Codex:'+m.id,m);}else if(s.agent==='Claude'){const id=path.basename(s.f,'.jsonl');if(ident(id))parents.set('Claude:'+id,{cwd:s.cwd});}}
 for(const f of discover(roots).filter(f=>f.agent==='Codex'&&now-f.mtime<180000).slice(0,32)){const m=metadata(f.f,'Codex');if(m?.child)candidates.push({...f,...m});}
 for(const s of sessions.filter(s=>s.agent==='Claude').slice(0,6)){const dir=path.join(path.dirname(s.f),path.basename(s.f,'.jsonl'),'subagents');try{for(const d of fs.readdirSync(dir,{withFileTypes:true}).slice(0,80)){if(!d.isFile()||!d.name.endsWith('.jsonl'))continue;const f=path.join(dir,d.name),st=fs.statSync(f);if(now-st.mtimeMs>180000)continue;const m=metadata(f,'Claude');if(m)candidates.push({f,agent:'Claude',mtime:st.mtimeMs,...m});}}catch{}}
 const out=[],seen=new Set();
 for(const s of candidates.sort((a,b)=>b.mtime-a.mtime).slice(0,16)){
  const parent=parents.get(s.agent+':'+s.parent),id=s.agent+':'+s.id;
  if(!parent||!roots.some(r=>within(s.cwd,r)&&within(parent.cwd,r))||seen.has(id))continue;seen.add(id);
  const events=readPart(s.f,true).flatMap(x=>eventList(x,s.agent,s.cwd,roots)).slice(-300),f=fold(events,s.agent);
  if(!f.last||f.turn==='finished'||f.turn==='aborted'||now-f.last.t>120000||f.last.t>now+5000)continue;
  let target=null;
  for(const e of events){if(e.failed||e.t<Math.max(now-120000,f.started||0))continue;const p=e.write&&['edit','result'].includes(e.kind)?e.file:e.kind==='result'?e.context?.path:null;if(p&&valid(p))target={path:p,t:e.t,mode:e.write?'edit':e.context.mode,kind:'logged'};}
  for(const e of f.pending){const p=e.write?e.file:e.context?.path;if(p&&e.t>=now-120000&&valid(p)&&(!target||e.t>=target.t))target={path:p,t:e.t,mode:e.write?'edit':e.context.mode,kind:'pending'};}
  const mapped=target&&item(target.path);
  out.push({agent:s.agent,id,short:s.id.slice(-5),parent:s.parent,child:true,state:'recent',reason:mapped?'Verified child session · recent target':'Verified child session · target unknown',target:mapped?{...mapped,t:target.t,mode:target.mode,kind:target.kind}:null,last:f.last.t});
 }
 return out.slice(0,8);
}
module.exports={metadata,recentChildren};
