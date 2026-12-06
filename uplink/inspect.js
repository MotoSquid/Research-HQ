'use strict';
// All metadata comes from the bounded in-memory index and observed events.
function pick(points,x,y){
 const labels=points.filter(p=>p.label&&y===p.y&&x>=p.x&&x<=p.end);
 if(labels.length===1)return labels[0].key;
 const candidates=points.filter(p=>!p.label).map(p=>({...p,d:Math.hypot(p.x-x,(p.y-y)*1.65)})).filter(p=>p.d<=2.4).sort((a,b)=>a.d-b.d);
 if(!candidates.length||candidates.length>1&&Math.abs(candidates[0].d-candidates[1].d)<.01)return null;
 return candidates[0].key;
}
function details(key,graph,files,events,agents){
 const n=graph?.nodes.get(key),m=files?.get(key),folder=!!n?.folder;
 const recent=events.filter(e=>e.file===key||(folder&&(!key||e.file.startsWith(key+'/')))).slice(-8).reverse();
 const who=agents.filter(a=>a.target&&a.target.file===key).map(a=>a.agent+' · '+(a.target.mode||'location'));
 return {key,name:n?.name||key.split('/').at(-1)||'WORKSPACE',folder,count:n?.count??0,meta:m||null,recent,who,known:!!n||!!m};
}
function wrap(s,width){const text=String(s);if(!text)return [''];const out=[];for(let i=0;i<text.length;i+=width)out.push(text.slice(i,i+width));return out;}
module.exports={pick,details,wrap};
