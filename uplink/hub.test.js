'use strict';
const assert=require('node:assert/strict'),{build,Canvas}=require('./atlas'),{tier,guides}=require('./hub');
const files=new Map();for(const [branch,n] of [['frontend',516],['backend',31],['docs',22],['tests',150],['reports',68],['assignments',18]])for(let i=0;i<n;i++)files.set(branch+'/'+(branch==='frontend'?(i%3===0?'src':i%3===1?'evidence':'tests')+'/sub'+i%9+'/':'')+'file-'+i+'.js',{});
const target='frontend/src/sub0/file-0.js',agents=[{target:{file:target}}],counts=[],graphs=[];
for(let z=1;z<=5;z++){
 const g=build(files,agents,true,tier(z).cap,z,'hub');graphs.push(g);counts.push(g.nodes.size-1);
 assert(g.nodes.size<=tier(z).cap);assert.equal(g.root.count,805);assert.equal(g.nodes.get('frontend').count,516);
 assert(g.root.children.every(n=>Math.abs(Math.hypot(n.x,n.y)-.52)<1e-9));
 for(const n of g.nodes.values())if(n.depth>1){const p=g.nodes.get(n.parent);assert(Math.hypot(n.x,n.y)>Math.hypot(p.x,p.y));assert(Math.hypot(n.x,n.y)<.97);assert(Number.isFinite(n.x)&&Number.isFinite(n.y));}
 if(z===1){assert.equal(g.nodes.size,7);assert.equal(g.locate(target).key,'frontend');}else assert(g.nodes.has(target));
 if(z>1){assert(g.nodes.size>=graphs[z-2].nodes.size);for(const n of g.root.children){const p=graphs[0].nodes.get(n.key);assert.equal(n.x,p.x);assert.equal(n.y,p.y);}}
}
assert(counts[4]>counts[2]);assert(counts[1]>counts[0]);assert([...graphs[4].nodes.values()].filter(n=>!n.folder).length>[...graphs[2].nodes.values()].filter(n=>!n.folder).length);
const c=new Canvas(90,30);guides(c,x=>90+75*x,y=>60+45*y,1);assert(c.cells.filter(c=>c.bits).length>40);c.marker(90,60,220,8,255);c.dot(90,60,238,0);assert(c.cells[15*90+45].color===220);
console.log('Hub PASS: 805 files, five detail tiers '+counts.join(' / ')+' nodes, stable main branches, bounded sectors, target retention and orbital guides');
