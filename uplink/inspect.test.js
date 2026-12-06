'use strict';
const assert=require('node:assert/strict'),{build,Canvas}=require('./atlas'),{pick,details,wrap}=require('./inspect');
const files=new Map(Array.from({length:400},(_,i)=>['group'+i%5+'/sub'+i%3+'/file-'+i+'.js',{size:12,mtime:1000}]));
const agents=[{agent:'Codex',target:{file:'group4/sub1/file-4.js',mode:'read'}}];
const g=build(files,agents,true,160,3),g2=build(files,agents,true,160,3),classic=build(files,agents,true,160,3,'classic');
assert(g.nodes.size<=1+5*15);assert(g.nodes.size<160);assert.equal(g.nodes.get(agents[0].target.file).folder,false);
for(const n of g.nodes.values()){assert(Number.isFinite(n.x)&&Number.isFinite(n.y));assert(Math.hypot(n.x,n.y)<1);assert.equal(n.x,g2.nodes.get(n.key).x);assert.equal(n.y,g2.nodes.get(n.key).y);if(n.depth>1){const parent=g.nodes.get(n.key.split('/')[0]);assert(Math.hypot(n.x-parent.x,n.y-parent.y)<=.31);}}
assert.notEqual(g.root.children[0].x,classic.root.children[0].x);
assert.equal(new Set([...g.nodes.values()].map(n=>n.x.toFixed(8)+','+n.y.toFixed(8))).size,g.nodes.size);
const c=new Canvas(40,10);assert(c.label(20,12,'alpha',250));assert(!c.label(30,12,'bravo',250));c.marker(50,16,220,8,255);assert(!c.label(50,16,'node',250));assert(c.label(60,24,'label',250));
const points=[{key:'a',x:10,y:10},{key:'b',x:14,y:10},{key:'a',label:true,x:7,end:12,y:12}];
assert.equal(pick(points,9,12),'a');assert.equal(pick(points,14,10),'b');assert.equal(pick(points,12,10),null);assert.equal(pick(points,30,30),null);
const d=details(agents[0].target.file,g,files,[{file:agents[0].target.file,name:'Changed',t:1000}],agents);assert.equal(d.meta.size,12);assert.equal(d.recent.length,1);assert.equal(d.who[0],'Codex · read');
assert.equal(details('group4',g,files,[{file:agents[0].target.file,name:'Changed',t:1000}],agents).recent.length,1);assert.equal(wrap('abcdefgh',3).join(''),'abcdefgh');
console.log('Constellation/inspector PASS: bounded distinct deterministic cluster geometry, classic fallback, label spacing and marker protection, exact hit/ambiguity rejection, metadata and events');
