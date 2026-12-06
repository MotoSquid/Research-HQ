'use strict';
const fs=require('fs'),path=require('path');
const {tier,layoutHub}=require('./hub');
const MAX_NODES=350;
const colors={root:220,folder:117,file:250,edge:240,Created:84,Changed:220,Deleted:203,Codex:75,Claude:221,Grok:177,ChatGPT:43,OpenCode:210,text:252,muted:245};
const excluded=p=>/(^|[\/])(?:\.git|\.private|private|\.ssh|\.gnupg|\.aws|\.lake|node_modules|build|dist|\.venv|\.research-hq|lean-env[^/]*|\.cache|__pycache__|target|\.next|coverage|credentials?|secrets?)([\/]|$)/i.test(p)||/(authorization|credential|secret|\.env|token|claim\.json)|\.(pem|key|p12|pfx)$/i.test(path.basename(p));
const clean=s=>String(s??'').replace(/[^\x20-\x7e]/g,'?');
function safe(root,p){try{if(typeof p!=='string'||excluded(p))return false;const r=path.relative(root,p);if(r==='..'||r.startsWith('../')||path.isAbsolute(r))return false;const real=fs.realpathSync(p),rel=path.relative(root,real);return !excluded(real)&&rel!=='..'&&!rel.startsWith('../')&&!path.isAbsolute(rel);}catch{return false;}}
function scan(root){const files=new Map(),queue=[root];let dirs=0,errors=0;
 for(let i=0;i<queue.length;i++){const dir=queue[i];dirs++;let es;try{es=fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name));}catch{errors++;continue;}
 for(const e of es){const p=path.join(dir,e.name);if(excluded(p)||e.isSymbolicLink())continue;if(e.isDirectory())queue.push(p);else if(e.isFile()){try{const st=fs.lstatSync(p);if(st.isFile())files.set(path.relative(root,p),{mtime:st.mtimeMs,ctime:st.ctimeMs,size:st.size,ino:st.ino});}catch{errors++;}}}}
 return {files,capped:false,errors,dirs};
}
function diff(before,after,now=Date.now()){const out=[];for(const [f,v] of after){const old=before.get(f);if(!old)out.push({file:f,name:'Created',t:now});else if(old.mtime!==v.mtime||old.ctime!==v.ctime||old.size!==v.size||old.ino!==v.ino)out.push({file:f,name:'Changed',t:now});}for(const f of before.keys())if(!after.has(f))out.push({file:f,name:'Deleted',t:now});return out;}
function build(files,agents,web=true,limit=MAX_NODES,detail=1,style="constellation"){
 const root={key:'',name:'WORKSPACE',children:[],depth:0,folder:true,count:files.size},nodes=new Map([['',root]]);
 function ensure(key,parent,folder){if(nodes.has(key))return nodes.get(key);if(nodes.size>=limit)return null;const n={key,name:path.basename(key),parent:parent.key,children:[],depth:parent.depth+1,folder,count:0};nodes.set(key,n);parent.children.push(n);return n;}
 const priority=new Set(agents.map(a=>a.target?.file).filter(Boolean));const sorted=[...files.keys()].sort((a,b)=>a.localeCompare(b));
 const branches=new Map();
 for(const f of sorted){const parts=f.split('/');ensure(parts[0],root,parts.length>1);if(!branches.has(parts[0]))branches.set(parts[0],[]);branches.get(parts[0]).push(f);}
 // Overview expands one level beyond the major branches, plus the
 // observed target's branch. Deep files are summarized by visible ancestors.
 const hub=web&&style==="hub",policy=tier(detail);
 const maxDepth=hub?policy.depth:detail===1?2:detail===2?4:Infinity;
 function addFile(f,active=false){const parts=f.split('/');let p=root;for(let i=0;i<Math.min(parts.length,web?(active&&(!hub||detail>=2)?Infinity:maxDepth):1);i++){const key=parts.slice(0,i+1).join('/');if(detail===1&&i>0&&!active&&!nodes.has(key)&&p.children.length>=3)break;const n=ensure(key,p,i<parts.length-1);if(!n)break;p=n;}}
 for(const f of priority)if(files.has(f))addFile(f,true);else if(f){const child=sorted.find(x=>x.startsWith(f+'/'));if(child){if(web&&(style==='constellation'||hub)){const parts=f.split('/');let p=root;for(let i=0;i<Math.min(parts.length,hub&&detail===1?1:Infinity);i++){const n=ensure(parts.slice(0,i+1).join('/'),p,true);if(!n)break;p=n;}}else addFile(child,true);}}
 // Constellations are a summary, not an attempt to draw every file.
 // Allocate independent per-branch budgets and expand directories breadth-first.
 if(web&&(style==='constellation'||hub)){
  const branchBudget=hub?policy.branch:detail===1?3:detail===2?7:12;
  const pools=new Map(),counts=new Map(),leafCounts=new Map();
  for(const [top,list] of branches){
   const unique=new Map();
   for(const f of list){const parts=f.split('/');for(let i=1;i<Math.min(parts.length,maxDepth);i++){const key=parts.slice(0,i+1).join('/');unique.set(key,{key,folder:i<parts.length-1,depth:i+1});}}
   pools.set(top,[...unique.values()].sort((a,b)=>a.depth-b.depth||Number(b.folder)-Number(a.folder)||a.key.localeCompare(b.key)));
   counts.set(top,[...nodes.keys()].filter(k=>k.startsWith(top+'/')).length);
   leafCounts.set(top,[...nodes.values()].filter(n=>n.key.startsWith(top+'/')&&!n.folder).length);
  }
  let added=true;
  while(added&&nodes.size<limit){added=false;for(const [top,pool] of pools){
   if(counts.get(top)>=branchBudget)continue;
   while(pool.length){const n=pool.shift();if(nodes.has(n.key)||hub&&!n.folder&&leafCounts.get(top)>=policy.leaves)continue;const parent=nodes.get(path.dirname(n.key));if(!parent)continue;
    if(ensure(n.key,parent,n.folder)){counts.set(top,counts.get(top)+1);if(!n.folder)leafCounts.set(top,leafCounts.get(top)+1);added=true;}break;
   }
   if(nodes.size>=limit)break;
  }}
 }else{
  const queues=[...branches.values()].map(v=>({v,i:0}));let remaining=true;
  while(remaining&&nodes.size<limit){remaining=false;for(const q of queues)if(q.i<q.v.length){remaining=true;addFile(q.v[q.i++]);if(nodes.size>=limit)break;}}
 }
 for(const f of sorted){const parts=f.split('/');for(let i=0;i<parts.length;i++){const n=nodes.get(parts.slice(0,i+1).join('/'));if(n)n.count++;else break;}}
 function order(n){n.children.sort((a,b)=>a.name.localeCompare(b.name));n.weight=n.children.length?n.children.reduce((s,c)=>s+order(c),0):1;return n.weight;}
 order(root);root.x=0;root.y=0;
 // Equal angular space for major branches. Descendant sectors stay separated,
 // and the first ring never collapses toward the center as depth increases.
 function layout(n,start,end){const weights=n.children.map(c=>detail===1||n===root?1:Math.sqrt(c.weight)),total=weights.reduce((a,b)=>a+b,0);let off=start;
 for(let i=0;i<n.children.length;i++){const c=n.children[i],span=(end-start)*weights[i]/total,angle=off+span/2,r=c.depth===1?.53:c.depth===2?.85:1-.15*Math.pow(.5,c.depth-2);
 c.x=r*Math.cos(angle);c.y=r*Math.sin(angle);const inset=span*.13;layout(c,off+inset,off+span-inset);off+=span;}}
 if(hub)layoutHub(root);else layout(root,-Math.PI/2,Math.PI*1.5);
 // Space major branches apart; give each bounded local constellation
 // separate inner folder and outer file orbits. No dependency edges implied.
 if(web&&style==='constellation'){
  const major=root.children.length,reach=Math.min(.30,.54*Math.sin(Math.PI/Math.max(2,major)));
  root.children.forEach((branch,i)=>{
   const angle=-Math.PI/2+2*Math.PI*i/Math.max(1,major);
   branch.x=.60*Math.cos(angle);branch.y=.60*Math.sin(angle);
   const descendants=[];function visit(n){for(const c of n.children){descendants.push(c);visit(c);}}visit(branch);
   const folders=descendants.filter(n=>n.folder),leaves=descendants.filter(n=>!n.folder);
   for(const [group,r,phase] of [[folders,leaves.length?.53:.86,0],[leaves,.94,.5]]){
    group.forEach((n,j)=>{const a=angle+2*Math.PI*(j+phase)/Math.max(1,group.length);n.x=branch.x+reach*r*Math.cos(a);n.y=branch.y+reach*r*Math.sin(a);});
   }
  });
 }

 function locate(f){if(typeof f!=='string')return null;while(f&&!nodes.has(f))f=path.dirname(f)==='.'?'':path.dirname(f);return nodes.get(f)||root;}
 return {nodes,root,locate,omitted:web?Math.max(0,files.size-[...nodes.values()].filter(n=>!n.folder).length):0};
}
class Canvas{
 constructor(cols,rows){this.cols=cols;this.rows=rows;this.w=cols*2;this.h=rows*4;this.cells=Array.from({length:cols*rows},()=>({bits:0,color:colors.edge,rank:0,ch:''}));}
 dot(x,y,color,rank=1){x=Math.round(x);y=Math.round(y);if(x<0||x>=this.w||y<0||y>=this.h)return;const c=this.cells[(y>>2)*this.cols+(x>>1)];if(rank<c.rank&&c.rank>=4)return;c.bits|=[[1,8],[2,16],[4,32],[64,128]][y%4][x%2];if(rank>=c.rank){c.color=color;c.rank=rank;}}
 line(x,y,x2,y2,color,rank=1){const n=Math.min(10000,Math.ceil(Math.max(Math.abs(x2-x),Math.abs(y2-y))));for(let i=0;i<=n;i++){const t=n?i/n:0;this.dot(x+(x2-x)*t,y+(y2-y)*t,color,rank);}}
 marker(x,y,color,rank=4,bits=0x3c){x=Math.round(x/2);y=Math.round(y/4);if(x<0||y<0||x>=this.cols||y>=this.rows)return;const c=this.cells[y*this.cols+x];if(rank>=c.rank){c.bits=bits;c.color=color;c.rank=rank;}}
 ring(x,y,r,color,rank=4){for(let i=0;i<36;i++){const a=i*Math.PI/18;this.dot(x+r*Math.cos(a),y+r*Math.sin(a),color,rank);}}
 label(x,y,text,color,rank=5){const s=clean(text);const xx=Math.round(x/2-s.length/2),yy=Math.round(y/4);if(yy<0||yy>=this.rows||xx<0||xx+s.length>this.cols)return false;for(let i=Math.max(0,xx-1);i<Math.min(this.cols,xx+s.length+1);i++){const c=this.cells[yy*this.cols+i];if(c.ch||(c.bits&&c.rank>=4))return false;}for(let i=0;i<s.length;i++){const c=this.cells[yy*this.cols+xx+i];c.ch=s[i];c.color=color;c.rank=rank;}return true;}
 lines(ansi=true){const lines=[];for(let y=0;y<this.rows;y++){let s='',last=-1;for(let x=0;x<this.cols;x++){const c=this.cells[y*this.cols+x];if(ansi&&last!==c.color){s+='\x1b[38;5;'+c.color+'m';last=c.color;}s+=c.ch|| (c.bits?String.fromCharCode(0x2800+c.bits):' ');}lines.push(s+(ansi?'\x1b[0m':''));}return lines;}
}
function clusterEdge(n,active){return n.depth===1||active.has(n.key);}
function clusterLabelBudget(detail){return detail<=1?0:detail===2?3:5;}
module.exports={clusterEdge,clusterLabelBudget,scan,diff,build,Canvas,safe,clean,colors,MAX_NODES};
