'use strict';
const fs=require('fs'),path=require('path'),os=require('os'),assert=require('node:assert/strict'),{spawnSync}=require('child_process'),{snapshot}=require('./opencode');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hq-opencode-')),root=path.join(tmp,'project'),other=path.join(tmp,'project-other'),db=path.join(tmp,'test.db'),now=Date.now();
try{
 fs.mkdirSync(root);fs.mkdirSync(other);
 for(const n of ['a.js','b.js','c.js','.env'])fs.writeFileSync(path.join(root,n),'fixture');
 fs.writeFileSync(path.join(other,'outside.js'),'fixture');fs.symlinkSync(path.join(other,'outside.js'),path.join(root,'escape.js'));
 const setup=String.raw`import sqlite3,sys,json,os
db,root,other,now=sys.argv[1:];now=int(now);c=sqlite3.connect(db)
c.executescript('CREATE TABLE session_v2(id TEXT PRIMARY KEY,parent_id TEXT,directory TEXT,agent TEXT,time_updated INTEGER,time_busy INTEGER,time_idle INTEGER,time_archived INTEGER);CREATE TABLE session_part(session_id TEXT,type TEXT,time_updated INTEGER,data TEXT);')
def session(id,parent,dir,busy,idle,updated,role='general'):
 c.execute('INSERT INTO session_v2 VALUES(?,?,?,?,?,?,?,NULL)',(id,parent,dir,role,updated,busy,idle))
def tool(id,name,state,delta,inp):
 c.execute('INSERT INTO session_part VALUES(?,?,?,?)',(id,'tool',now-delta,json.dumps({'name':name,'state':{'status':state,'input':inp,'content':'not returned','metadata':{'private':'not returned'}}})))
session('parent',None,root,now-10000,now-9000,now-9000,'build')
session('child','parent',root,now-8000,None,now-1000)
session('nested','child',root,now-7000,None,now-1100)
session('unknown','parent',root,now-6000,None,now-1200)
session('finished','parent',root,now-5000,now-2000,now-2000)
session('stale','parent',root,now-300000,None,now-180000)
session('foreign','parent',other,now-5000,None,now-500)
session('orphan','foreign',root,now-5000,None,now-500)
tool('parent','read','completed',9500,{'path':'a.js'})
tool('child','edit','completed',2000,{'path':'b.js','newString':'not returned'})
tool('child','edit','error',1000,{'path':'c.js'})
tool('nested','read','streaming',1100,{'path':'c.js'})
tool('unknown','read','completed',1300,{'path':'.env'})
tool('unknown','read','completed',1400,{'path':'escape.js'})
tool('unknown','shell','completed',1500,{'command':'cat a.js b.js'})
tool('unknown','shell','completed',1600,{'command':'echo $(cat a.js)'})
tool('finished','write','completed',3000,{'path':'a.js'})
tool('foreign','read','completed',1000,{'path':'outside.js'})
c.commit();c.close()`;
 const setupResult=spawnSync('python3',['-c',setup,db,root,other,String(now)],{encoding:'utf8'});assert.equal(setupResult.status,0,setupResult.stderr);
 const valid=p=>typeof p==='string'&&(p===root||p.startsWith(root+'/'))&&fs.existsSync(p),item=p=>({root:'0',file:path.relative(root,p),path:p});
 const before=fs.readFileSync(db),r=snapshot([root],valid,item,now,db);
 assert.equal(r.presence.state,'recent');assert.match(r.presence.reason,/Parent idle/);assert.equal(r.children.length,3);
 const child=r.children.find(c=>c.target?.file==='b.js'),nested=r.children.find(c=>c.target?.file==='c.js'),unknown=r.children.find(c=>!c.target);
 assert(child&&nested&&unknown);assert.equal(child.target.mode,'edit');assert.equal(child.target.kind,'logged');assert.equal(child.parent,r.presence.session);assert.equal(nested.parent,child.id);assert.equal(nested.target.kind,'pending');
 assert(!JSON.stringify(r).includes('not returned'));assert(!JSON.stringify(r).includes('outside.js'));assert(!JSON.stringify(r).includes('.env'));
 assert.equal(snapshot([root],valid,item,now+600000,db).children.length,0);
 assert.equal(snapshot([root],valid,item,now,path.join(tmp,'missing.db')).presence.state,'unknown');
 assert(before.equals(fs.readFileSync(db)));
 console.log('OpenCode tests PASS: read-only DB, scope, busy child with idle parent, nested linkage, successful/pending targets, failed/private/outside/ambiguous rejection, stale/finished exclusion, no output or source collection');
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
