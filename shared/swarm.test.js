'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path'),{metadata,recentChildren}=require('./swarm');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'oracle-swarm-'));
try{
 process.env.CODEX_HOME=path.join(tmp,'empty-codex');process.env.CLAUDE_CONFIG_DIR=path.join(tmp,'empty-claude');
 const root=path.join(tmp,'project'),parentId='parent-12345',dir=path.join(tmp,'logs',parentId,'subagents'),parentFile=path.join(tmp,'logs',parentId+'.jsonl'),file=path.join(root,'src.js'),now=Date.now();fs.mkdirSync(root);fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(file,'test');fs.writeFileSync(parentFile,'');
 const child=path.join(dir,'agent-child.jsonl'),stamp=new Date(now-1000).toISOString();
 const base={cwd:root,isSidechain:true,sessionId:parentId,agentId:'child-12345',timestamp:stamp};
 function write(rows){fs.writeFileSync(child,rows.map(x=>JSON.stringify(x)).join('\n')+'\n');}
 const call={...base,type:'assistant',message:{content:[{type:'tool_use',name:'Read',id:'call-1',input:{file_path:file}}]}};
 const result={...base,type:'user',message:{content:[{type:'tool_result',tool_use_id:'call-1',is_error:false}]}};
 const parents=[{agent:'Claude',f:parentFile,cwd:root}],valid=p=>p===file,item=p=>({root:'0',file:path.relative(root,p),path:p});
 write([call,result]);assert.equal(metadata(child,'Claude').parent,parentId);let kids=recentChildren([root],parents,valid,item,now);assert.equal(kids.length,1);assert.equal(kids[0].target.file,'src.js');assert.equal(kids[0].target.mode,'read');
 assert.equal(recentChildren([root],[],valid,item,now).length,0);assert.equal(recentChildren([root],parents,()=>false,item,now)[0].target,null);
 write([call,{...result,message:{content:[{type:'tool_result',tool_use_id:'call-1',is_error:true}]}}]);assert.equal(recentChildren([root],parents,valid,item,now)[0].target,null);
 write([call,result,{...base,type:'assistant',message:{content:[],stop_reason:'end_turn'}}]);assert.equal(recentChildren([root],parents,valid,item,now).length,0);
 write([{...call,sessionId:'wrong-parent'}]);assert.equal(metadata(child,'Claude'),null);
 const codex=path.join(tmp,'codex.jsonl');fs.writeFileSync(codex,JSON.stringify({type:'session_meta',payload:{id:'child-codex',parent_thread_id:'parent-codex',cwd:root,source:{subagent:{thread_spawn:{}}}}})+'\n');assert.equal(metadata(codex,'Codex').parent,'parent-codex');
 console.log('Swarm tests PASS: explicit child/parent metadata, matched read target, unknown/failed target, unrelated parent rejection, completed child removal');
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
