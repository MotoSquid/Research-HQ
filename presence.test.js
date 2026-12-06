const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{Presence,readTargets}=require('./shared/presence'),{Oracle}=require('./oracle'),{Tracker}=require('./shared/core');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hq-presence-'));
try{
 const root=path.join(tmp,'workspace'),outside=path.join(tmp,'outside'),f=path.join(root,'src/a.js'),g=path.join(root,'src/b.js'),log=path.join(tmp,'events.jsonl'),chat=path.join(tmp,'chat_history.jsonl');fs.mkdirSync(root);
 const now=Date.now(),p=new Presence(),o=new Oracle();o.reset([root]);
 fs.writeFileSync(chat,JSON.stringify({type:'assistant',tool_calls:[{id:'ok',name:'write',arguments:{file_path:'src/b.js',content:'not retained'}},{id:'bad',name:'search_replace',arguments:{file_path:outside}},{id:'read',name:'read_file',arguments:{file_path:'src/a.js'}}]})+'\n');
 const targets=readTargets(chat,root,[root]);assert.deepEqual([...targets.keys()],['ok','read']);assert.deepEqual(targets.get('ok'),{path:g,name:'write'});
 const event=(x)=>({t:now-2000,kind:'edit',write:true,file:f,...x});
 const session=(agent,events,extra={})=>({agent,id:agent,turn:'running',started:now-10000,last:{t:now-1000},events,pending:[],f:log,cwd:root,...extra});
 let sessions=[session('Codex',[event({})]),session('Claude',[event({failed:true})],{pending:[event({kind:'call',t:now-500,file:g})]}),session('Grok',[event({kind:'command',name:'write',id:'ok',file:null,write:false,failed:false})])];
 const snap=(ss,t=now,valid=()=>true)=>p.snapshot(ss,[root],valid,x=>o.item(x),t);
 let result=snap(sessions);assert.equal(result[0].target.file,'src/a.js');assert.equal(result[1].target.kind,'pending');assert.equal(result[2].target.file,'src/b.js');assert.equal(result[2].target.kind,'logged');
 result=snap(sessions,now,()=>false);assert(result.every(x=>!x.target));
 result=snap(sessions,now+310000);assert(result.every(x=>!x.target&&x.state==='idle'));
 result=snap([session('Grok',[event({kind:'command',name:'search_replace',id:'ok',file:null,write:false})])]);assert.equal(result[2].target.mode,'workspace');
 result=snap([session('Grok',[event({kind:'command',name:'write',id:'ok',failed:true})])]);assert.equal(result[2].target.mode,'workspace');
 result=snap([session('Codex',[event({})],{turn:'finished'})]);assert.equal(result[0].state,'idle');assert.equal(result[0].target.file,'src/a.js');
 result=snap([session('Codex',[event({})],{started:now-500})]);assert.equal(result[0].target.mode,'workspace');
 result=snap([session('Claude',[],{turn:'running'})]);assert.equal(result[1].target.mode,'workspace');
 console.log('Presence tests PASS: exact target, pending target, matched Grok tool ID, failed/mismatched/excluded targets, stale/previous-turn expiry, idle and unknown states');
}catch(e){console.error(e);process.exitCode=1;}finally{fs.rmSync(tmp,{recursive:true,force:true});}
