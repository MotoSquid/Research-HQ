'use strict';
const fs=require('fs'),os=require('os'),path=require('path'),crypto=require('crypto'),{spawnSync}=require('child_process');
const id=s=>crypto.createHash('sha256').update(s).digest('hex').slice(0,20);
function snapshot(roots,valid,item,now=Date.now(),db=path.join(process.env.XDG_DATA_HOME||path.join(os.homedir(),'.local','share'),'opencode','opencode.db')){
 const unknown=reason=>({presence:{agent:'OpenCode',state:'unknown',reason,target:null},children:[]});
 if(!roots.length||!fs.existsSync(db))return unknown('No local OpenCode database');
 const p=spawnSync('python3',[path.join(__dirname,'opencode-read.py')],{input:JSON.stringify({db,roots,now}),encoding:'utf8',timeout:1500,maxBuffer:131072,windowsHide:true});
 let data;try{data=JSON.parse(p.stdout||'');}catch{return unknown('OpenCode telemetry unavailable');}
 if(p.error||p.status!==0||!data.ok||!Array.isArray(data.sessions))return unknown('OpenCode database unavailable or unsupported');
 const rows=data.sessions.filter(r=>typeof r.id==='string'&&valid(r.cwd)&&r.last<=now+5000),byId=new Map(rows.map(r=>[r.id,r]));
 const rootOf=r=>{const seen=new Set();while(r.parent){if(seen.has(r.id)||!byId.has(r.parent))return null;seen.add(r.id);r=byId.get(r.parent);}return r;};
 const activeKids=rows.filter(r=>r.parent&&r.active&&rootOf(r)).sort((a,b)=>b.last-a.last);
 const parents=rows.filter(r=>!r.parent).sort((a,b)=>b.last-a.last);
 const main=parents.find(r=>r.active)||rootOf(activeKids[0]||{})||parents[0];
 // rootOf({}) is not a real parent.
 const selected=main?.id?main:parents[0];
 if(!selected)return unknown('No workspace OpenCode session');
 const kids=activeKids.filter(r=>rootOf(r)?.id===selected.id).slice(0,8);
 function mapped(r,context=false){
  const t=r.target;
  if(t&&valid(t.path)){const m=item(t.path);if(m)return {...m,t:t.t,kind:t.kind,mode:t.mode};}
  if(context&&valid(r.cwd)){const m=item(r.cwd);if(m)return {...m,t:r.last,kind:'context',mode:'workspace'};}
  return null;
 }
 const target=mapped(selected,selected.active||kids.length>0);
 const reason=selected.active?(target?.kind==='context'?'Busy session · file unknown':'Busy session · logged target'):kids.length?'Parent idle · active child session(s)':target?'Idle · last logged target':'No recent edit target';
 return {presence:{agent:'OpenCode',session:id(selected.id),state:selected.active?'active':kids.length?'recent':'idle',last:selected.last,reason,target},
 children:kids.map(r=>{const t=mapped(r,false);return {agent:'OpenCode',id:id(r.id),short:id(r.id).slice(-5),parent:id(r.parent),role:r.role,child:true,state:'active',last:r.last,reason:t?'Verified child session · '+(t.kind==='pending'?'pending target':'logged target'):'Verified child session · target unknown',target:t};})};
}
module.exports={snapshot};
