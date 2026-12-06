'use strict';
const fs=require('fs'),os=require('os'),path=require('path'),crypto=require('crypto'),{within}=require('./core');
const MODES=['edit','read','command','workspace'],MAX=256*1024,TTL=300000;
const store=()=>path.join(os.homedir(),'.local','share','research-hq','coordinator-events');
function logPath(root,base=store()){return path.join(base,crypto.createHash('sha256').update(root).digest('hex')+'.jsonl');}
function privatePath(p){return /(^|[\/])(?:\.git|\.private|private|\.ssh|\.gnupg|\.aws|node_modules|credentials?|secrets?)([\/]|$)/i.test(p)||/(credential|secret|token|\.env|authorization)|\.(pem|key|p12|pfx)$/i.test(path.basename(p));}
function record(root,target,mode,base=store()){
 if(!path.isAbsolute(root)||!path.isAbsolute(target)||!MODES.includes(mode))throw Error('Expected absolute workspace and target paths and a valid mode');
 root=path.resolve(root);target=path.resolve(target);
 if(!within(target,root)||privatePath(target)||!within(fs.realpathSync(target),fs.realpathSync(root))||privatePath(fs.realpathSync(target)))throw Error('Target excluded or outside workspace');
 fs.mkdirSync(base,{recursive:true,mode:0o700});
 const f=logPath(root,base),event={t:Date.now(),id:crypto.randomUUID(),root,path:target,mode};
 // Single bounded append; rotate old records only when needed.
 try{if(fs.lstatSync(f).size>MAX)fs.renameSync(f,f+'.old');}catch(e){if(e.code!=='ENOENT')throw e;}
 const fd=fs.openSync(f,fs.constants.O_APPEND|fs.constants.O_CREAT|fs.constants.O_WRONLY|fs.constants.O_NOFOLLOW,0o600);
 try{fs.writeSync(fd,JSON.stringify(event)+'\n');}finally{fs.closeSync(fd);}
 return event;
}
function read(roots,valid,base=store(),now=Date.now()){
 const out=[];
 for(const root of roots)for(const f of [logPath(root,base)+'.old',logPath(root,base)]){
  let fd;try{fd=fs.openSync(f,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);const st=fs.fstatSync(fd);if(!st.isFile())continue;const n=Math.min(st.size,MAX),b=Buffer.alloc(n);let txt=b.subarray(0,fs.readSync(fd,b,0,n,st.size-n)).toString('utf8');if(st.size>n)txt=txt.slice(txt.indexOf('\n')+1);
   for(const line of txt.split('\n')){let e;try{e=JSON.parse(line);}catch{continue;}if(e.root!==root||!MODES.includes(e.mode)||typeof e.id!=='string'||typeof e.path!=='string'||!Number.isFinite(e.t)||e.t>now+5000||e.t<now-7*86400000||!within(e.path,root)||privatePath(e.path)||!valid(e.path))continue;out.push({t:e.t,id:e.id,path:e.path,mode:e.mode});}
  }catch{}finally{if(fd!==undefined)fs.closeSync(fd);}
 }
 return out.sort((a,b)=>a.t-b.t).slice(-500);
}
function snapshot(events,item,now=Date.now()){
 const e=events.at(-1),mapped=e&&now-e.t<=TTL&&item(e.path);
 return {agent:'ChatGPT',state:mapped?'recent':'idle',last:e?.t??null,reason:mapped?'Coordinator-reported '+e.mode:'No recent reported workspace action',target:mapped?{...mapped,t:e.t,kind:'reported',mode:e.mode}:null};
}
module.exports={record,read,snapshot};
if(require.main===module){try{const [root,mode,target]=process.argv.slice(2);const e=record(root,target,mode);console.log('Coordinator event recorded: '+e.mode);}catch(e){console.error(e.message);process.exitCode=1;}}
