'use strict';
const path=require('path');
const DEDUP_LIMIT=2500, HISTORY=500;
const EXCLUDE='**/{.git,.lake,node_modules,build,dist,.venv,.research-hq,lean-env*,private,.private,credentials*,secrets*,.cache,__pycache__,target,.next,coverage}/**';
class Oracle {
 constructor(){this.reset([]);}
 reset(roots,events=[]){this.roots=roots;this.files=new Map();this.events=events.filter(e=>e&&typeof e.file==='string'&&typeof e.root==='string'&&['Created','Changed','Deleted'].includes(e.name)&&Number.isFinite(e.t)).slice(-HISTORY);this.rev=(this.rev||0)+1;this.generation=(this.generation||0)+1;this.status='Not scanned';this.capped=false;this.scanning=false;this.scanned=false;this.lastScan=0;this.pending=new Map();this.last=new Map();}
 item(p){let root=this.roots.filter(r=>p===r||p.startsWith(r+path.sep)).sort((a,b)=>b.length-a.length)[0];if(!root)return null;const file=path.relative(root,p).split(path.sep).join('/');return {root:String(this.roots.indexOf(root)),file,path:p};}
 record(p,name,t=Date.now()){const item=this.item(p);if(!item)return false;const key=item.root+'/'+item.file;const prev=this.last.get(key);if(prev&&prev.name===name&&t-prev.t<1000)return false;const e={...item,name,t};if(name==='Deleted'){delete e.path;this.files.delete(key);}else this.files.set(key,item);if(this.scanning)this.pending.set(key,e);this.last.set(key,e);if(this.last.size>DEDUP_LIMIT)this.last.delete(this.last.keys().next().value);this.events.push(e);if(this.events.length>HISTORY)this.events.shift();this.rev++;return true;}
 async scan(vscode,ignore,valid){if(this.scanning)return;const gen=this.generation;this.scanning=true;this.pending.clear();this.capped=false;this.status='Indexing workspace…';this.rev++;
 try{const result=await vscode.workspace.findFiles('**/*',EXCLUDE);if(gen!==this.generation)return;const next=new Map();for(let i=0;i<result.length;i++){const u=result[i];if(u.scheme!=='file'||ignore(u.fsPath)||!valid(u.fsPath))continue;const item=this.item(u.fsPath);if(item)next.set(item.root+'/'+item.file,item);if(i%100===99){await new Promise(resolve=>setTimeout(resolve,0));if(gen!==this.generation)return;}}
 for(const [key,e] of this.pending){if(e.name==='Deleted')next.delete(key);else next.set(key,{root:e.root,file:e.file,path:e.path});}this.files=next;this.scanned=true;this.lastScan=Date.now();this.status='Live';}catch{if(gen===this.generation)this.status='Index failed · refresh to retry';}finally{if(gen===this.generation){this.scanning=false;this.pending.clear();this.rev++;}}}
 state(){return {rev:this.rev,generation:this.generation,roots:this.roots.map((r,i)=>({id:String(i),name:path.basename(r)})),files:[...this.files.values()],events:this.events.slice(-200),status:this.status,capped:this.capped,scanned:this.scanned,lastScan:this.lastScan};}
}
module.exports={Oracle,DEDUP_LIMIT};
