'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path'),{codexContext,wrappedCommands,resultExit,commandReference}=require('./codex-context'),{eventList,fold}=require('./core'),{Presence}=require('./presence');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'hq-codex-'));
try{
 const dir=path.join(root,'backend'),f=path.join(dir,'server.js'),g=path.join(dir,'routes.js');fs.mkdirSync(dir);fs.writeFileSync(f,'');fs.writeFileSync(g,'');fs.writeFileSync(path.join(root,'.env'),'');fs.symlinkSync('/etc/passwd',path.join(root,'escape.txt'));
 const wrap=cmd=>'text(await tools.exec_command({cmd:'+JSON.stringify(cmd)+'}));';
 assert.equal(codexContext(wrap('rtk proxy sed -n "1,40p" backend/server.js'),root,[root]).path,f);
 assert.equal(codexContext(wrap('rtk read backend/server.js; rtk proxy cat backend/routes.js'),root,[root]).path,g);
 assert.match(codexContext(wrap('cat backend/server.js backend/routes.js'),root,[root]).reason,/Multiple/);
 assert.equal(codexContext(wrap('cat .env escape.txt /etc/passwd'),root,[root]),null);
 assert.equal(codexContext(wrap("python3 - <<'PY'\nopen('backend/server.js')\nPY"),root,[root]),null);
 assert.equal(codexContext('text(await tools.exec_command({cmd: dynamic}));',root,[root]),null);
 assert.equal(codexContext(wrap('cat backend/server.js')+wrap('cat backend/routes.js'),root,[root]),null);
 assert.equal(commandReference('cd backend && cat server.js',root,[root]).path,f);
 const tick=String.fromCharCode(96);assert.equal(codexContext('text(await tools.exec_command({cmd:'+tick+'rtk proxy tee backend/server.js > /dev/null'+tick+'}));',root,[root]).path,f);
 assert.equal(codexContext('text(await tools.exec_command({cmd:'+tick+'cat '+String.fromCharCode(36)+'{dynamic}'+tick+'}));',root,[root]),null);
 const now=Date.now(),timestamp=new Date(now).toISOString(),call={timestamp,type:'response_item',payload:{type:'custom_tool_call',name:'exec',call_id:'c1',input:wrap('rtk proxy cat backend/server.js')}};
 const output=exit=>({timestamp,type:'response_item',payload:{type:'custom_tool_call_output',call_id:'c1',output:[{type:'input_text',text:JSON.stringify({exit_code:exit,output:'ignored'})}]}});
 const events=[...eventList(call,'Codex',root,[root]),...eventList(output(0),'Codex',root,[root])],summary=fold(events,'Codex');
 assert.equal(events[1].context.path,f);assert.equal(events[1].failed,false);assert.equal(events[1].write,false);
 const s={agent:'Codex',cwd:root,id:'fixture',events,...summary};const item=p=>({root:'0',file:path.relative(root,p),path:p});
 const presence=new Presence();assert.equal(presence.snapshot([s],[root],p=>fs.existsSync(p),item,now)[0].target.file,'backend/server.js');
 const bad=[...eventList(call,'Codex',root,[root]),...eventList(output(1),'Codex',root,[root])],badSummary=fold(bad,'Codex');assert(bad[1].failed);assert.equal(presence.snapshot([{...s,events:bad,...badSummary}],[root],p=>fs.existsSync(p),item,now)[0].target.mode,'workspace');
 assert.equal(resultExit([{type:'input_text',text:'{"exit_code":3}'}]),3);
 console.log('Codex attribution tests PASS: literal wrappers, RTK, multi-path references, dynamic/heredoc rejection, workspace/private/symlink filtering, result exit, successful/failed presence');
}finally{fs.rmSync(root,{recursive:true,force:true});}
