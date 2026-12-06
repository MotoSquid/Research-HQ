'use strict';
const fs=require('fs'),path=require('path'),{within,toolContext}=require('./core');
const AGENTS=['Codex','Claude','Grok'],MAX=1024*1024,TTL=300000;
function readTargets(f,cwd,roots){
 const out=new Map();let fd;
 try{
  fd=fs.openSync(f,'r');const size=fs.fstatSync(fd).size,start=Math.max(0,size-MAX),buf=Buffer.alloc(size-start);
  const n=fs.readSync(fd,buf,0,buf.length,start);let text=buf.subarray(0,n).toString('utf8');
  if(start){const i=text.indexOf('\n');if(i<0)return out;text=text.slice(i+1);}
  for(const line of text.split('\n')){
   let x;try{x=JSON.parse(line);}catch{continue;}
   if(x?.type!=='assistant'||!Array.isArray(x.tool_calls))continue;
   for(const t of x.tool_calls){
    if(!['write','search_replace','read_file','grep','list_dir','run_terminal_command'].includes(t?.name)||typeof t.id!=='string')continue;
    let a=t.arguments;if(typeof a==='string'){try{a=JSON.parse(a);}catch{continue;}}
    if(!a||typeof a!=='object')continue;const context=toolContext(t.name,a,cwd,roots);if(context){out.set(t.id,{path:context.path,name:t.name,mode:context.mode,reason:context.reason});continue;}if(!['write','search_replace'].includes(t.name))continue;const raw=a?.file_path;if(typeof raw!=='string'||raw.length>400||/[\r\n\x00]/.test(raw))continue;
    const p=path.resolve(cwd,raw);if(roots.some(r=>within(p,r)))out.set(t.id,{path:p,name:t.name});
   }
  }
 }catch{}finally{if(fd!==undefined)fs.closeSync(fd);}
 return out;
}
class Presence{
 constructor(){this.cache=new Map();}
 reset(){this.cache.clear();}
 targets(s,roots){
  const f=path.join(path.dirname(s.f),'chat_history.jsonl');try{
   const st=fs.lstatSync(f);if(!st.isFile())return new Map();
   const key=st.size+':'+st.mtimeMs;const old=this.cache.get(f);
   if(old?.key===key)return old.targets;
   const targets=readTargets(f,s.cwd,roots);this.cache.set(f,{key,targets});
   if(this.cache.size>12)this.cache.delete(this.cache.keys().next().value);
   return targets;
  }catch{return new Map();}
 }
 snapshot(sessions,roots,valid,item,now=Date.now()){
  const output=[];
  for(const agent of AGENTS){
   const candidates=sessions.filter(s=>s.agent===agent&&s.last&&s.last.t<=now+5000).sort((a,b)=>b.last.t-a.last.t);
   // Prefer a recently active session over a completed session, never an old unresolved turn.
   const active=s=>s.turn==='running'&&now-s.last.t<=120000;
   const s=candidates.find(active)||candidates[0];
   if(!s){output.push({agent,state:'unknown',reason:'No workspace session'});continue;}
   let target=null;
   const since=Math.max(now-TTL,s.started||0);
   const events=s.events.filter(e=>e.t>=since&&e.t<=now+5000);
   if(agent==='Grok'){
    const targets=this.targets(s,roots);
    for(const e of events){
     if(e.kind!=='command'||e.failed)continue;
     const hit=targets.get(e.id);
     if(hit&&hit.name===e.name&&valid(hit.path))target={path:hit.path,t:e.t,evidence:hit.reason||'Completed write · matched tool ID',kind:'logged',mode:hit.mode||'edit'};
    }
   }else{
    for(const e of events){
     if(e.failed)continue;
     if(e.context&&valid(e.context.path)&&e.kind==='result'&&(!target||e.t>=target.t))target={path:e.context.path,t:e.t,evidence:e.context.reason,kind:e.kind==='call'?'pending':'logged',mode:e.context.mode};
     if(!e.write||!e.file||!valid(e.file))continue;
     if(e.kind==='edit'||e.kind==='result')target={path:e.file,t:e.t,evidence:'Logged edit target',kind:'logged',mode:'edit'};
    }
    if(active(s))for(const e of s.pending||[]){
     if(e.context&&e.t>=since&&now-e.t<=120000&&valid(e.context.path)&&(!target||e.t>=target.t))target={path:e.context.path,t:e.t,evidence:e.context.reason,kind:'pending',mode:e.context.mode};
     if(e.write&&e.file&&e.t>=since&&now-e.t<=120000&&valid(e.file)&&(!target||e.t>=target.t))target={path:e.file,t:e.t,evidence:'Pending write request',kind:'pending',mode:'edit'};
    }
   }
   // A session's known workspace is context, never evidence of editing.
   if(!target&&active(s)&&valid(s.cwd))target={path:s.cwd,t:s.last.t,evidence:'Session working directory · file unknown',kind:'context',mode:'workspace'};
   const mapped=target&&item(target.path);
   const state=active(s)?'active':s.turn==='finished'||s.turn==='aborted'?'idle':now-s.last.t<=120000?'recent':'idle';
   output.push({agent,state,session:s.id,last:s.last.t,reason:mapped?target.evidence:state==='active'?'Active · location unknown':'No recent edit target',target:mapped?{...mapped,t:target.t,kind:target.kind,mode:target.mode}:null});
  }
  return output;
 }
}
module.exports={Presence,readTargets};
