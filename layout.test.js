'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
class E{
 constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.attrs={};this.className='';this.textContent='';this.open=false;this.scrollTop=0;this.value='';this.classList={add:x=>{this.className+=' '+x;},toggle:()=>{},contains:x=>this.className.split(' ').includes(x)};}
 append(...items){this.children.push(...items.filter(Boolean));}
 replaceChildren(...items){this.children=items;}
 getAttribute(k){return this.attrs[k]??null;}
 setAttribute(k,v){this.attrs[k]=v;if(k==='class')this.className=v;}
 focus(){}
 addEventListener(type,cb){(this.listeners??={})[type]=cb;}
 getBoundingClientRect(){return {left:0,top:0,width:340,height:340};}
 setPointerCapture(id){this.pointer=id;}
 hasPointerCapture(id){return this.pointer===id;}
 releasePointerCapture(){this.pointer=null;}
 querySelector(sel){return all(this).find(e=>sel[0]==='.'?e.className.split(' ').includes(sel.slice(1)):e.tagName===sel)||null;}
}
function all(e){return [e,...e.children.flatMap(all)];}
const ids=Object.fromEntries(['main','controls','scope','refresh'].map(x=>[x,new E('div')])),messages=[];
let state={};const document={createElement:x=>new E(x),createElementNS:(_,x)=>new E(x),getElementById:x=>ids[x],querySelectorAll:()=>[],activeElement:null};
const ctx=vm.createContext({document,window:{addEventListener(){}},acquireVsCodeApi:()=>({postMessage:m=>messages.push(m),getState:()=>state,setState:s=>{state=s;}}),console,Date});
const code=fs.readFileSync('view.html','utf8').match(/<script nonce="__NONCE__">([\s\S]*?)<\/script>/)[1];
vm.runInContext(code,ctx);
const now=Date.now(),names=['Codex','Claude','Grok'],agents=names.map(agent=>({agent,count:1,known:1,core:25,share:2,rss:1000000,top:[]}));
const tracked={agent:'Codex',state:'active',reason:'Recent logged edit',target:{root:'0',file:'a.js',path:'/tmp/a.js',kind:'logged',mode:'edit',t:now}};
const base={roots:['Test'],updated:now,tab:'Live',filter:'All',follow:'Off',r:{system:{cpu:10,used:100,total:200,cores:8,fans:[]},agents,other:{share:1,residual:2,top:[]},solvers:[]},short:[],sessions:names.map(agent=>({agent,id:agent,status:'Recent activity',last:now,latest:'Tool',pending:0})),ops:[{op:'DEMO003',name:'STATUS.md',path:'/tmp/STATUS.md',flags:[]}],slots:[],history:[{agent:'Grok',t:now,kind:'edit',name:'Write',file:'a.js',path:'/tmp/a.js'}],historyCount:12,matchingCount:1,samples:[],git:null,openCode:{presence:{agent:"OpenCode",state:"idle",reason:"No recent session"},children:[]},oracle:{rev:1,generation:1,roots:[{id:'0',name:'Test'}],files:[{root:'0',file:'a.js',path:'/tmp/a.js'}],events:[{root:'0',file:'a.js',name:'Changed',t:now}],presence:[tracked],status:'Live',capped:false}};
function render(tab,extra={}){ctx.payload={...base,tab,...extra};vm.runInContext('render(payload)',ctx);}
const nodes=()=>all(ids.main),fold=k=>nodes().find(e=>e.dataset.fold===k),clickFold=k=>fold(k).children[0].onclick({preventDefault(){}});
render('Live');assert.equal(nodes().filter(e=>e.className.includes('compact-agent')).length,4);assert(!nodes().some(e=>e.textContent.includes('CHATGPT')));
assert(nodes().findIndex(e=>e.textContent==='Latest assignment record')>nodes().findIndex(e=>e.textContent==='OPENCODE'));
assert.equal(fold('live-trends').open,false);clickFold('live-trends');assert.equal(state.opened.includes('live-trends'),true);assert(messages.some(m=>m.type==='trends'&&m.value===true));
render('Live',{samples:[{t:now,agents:names.map(name=>({name,core:10,rss:1000}))}]});assert(fold('live-trends').open);assert(nodes().some(e=>e.textContent==='Recorded activity · past 24h'));clickFold('live-trends');render('Live');assert(!fold('live-trends').open);
render('History');assert(!all(ids.controls).some(e=>e.value==='ChatGPT'));assert(!fold('history-operations').open&&!fold('history-sessions').open);assert(nodes().some(e=>e.textContent==='Showing 1 of 1 matching events · 12 retained'));clickFold('history-operations');render('History');assert(fold('history-operations').open);clickFold('history-operations');render('History');assert(!fold('history-operations').open);
render('Oracle');assert(nodes().some(e=>e.textContent==='a.js'));assert(nodes().find(e=>e.tagName==='button'&&e.textContent==='Up').disabled);assert(!fold('oracle-browser').open);assert(nodes().findIndex(e=>e.className==='oracle-events')<nodes().findIndex(e=>e.dataset.fold==='oracle-browser'));assert(nodes().some(e=>e.className.includes('presence-marker')&&e.attrs['aria-label'].startsWith('Codex')));clickFold('oracle-browser');render('Oracle',{oracle:{...base.oracle,rev:2}});assert(fold('oracle-browser').open);clickFold('oracle-browser');render('Oracle',{oracle:{...base.oracle,rev:3}});assert(!fold('oracle-browser').open);
render('Oracle',{oracle:{...base.oracle,rev:4,generation:2,roots:[{id:'0',name:'Test'},{id:'1',name:'Other'}]}});assert(nodes().some(e=>e.textContent==='Test'));assert(nodes().some(e=>e.textContent==='Other'));
render('Oracle',{oracle:{...base.oracle,rev:5,generation:3}});assert(nodes().some(e=>e.textContent==='a.js'));
assert(!fs.readFileSync('view.html','utf8').includes('data-tab="Analytics"'));assert(!fs.readFileSync('view.html','utf8').includes('max-height:285px'));

// Exercise camera state, web layout, mode switching and evidence-only trails.
render('Live');assert(!all(ids.controls).some(e=>e.textContent==='Follow edits:'));
const many=Array.from({length:350},(_,i)=>({root:'0',file:'dir'+(i%12)+'/sub'+(i%5)+'/file'+i+'.js',path:'/tmp/f'+i}));
const webData={...base.oracle,rev:6,generation:4,files:many,events:[],presence:[{...tracked,target:{...tracked.target,file:many[0].file}}]};
render('Oracle',{oracle:webData});let button=label=>nodes().find(e=>e.tagName==='button'&&e.textContent===label);
button('Project web').onclick();assert(nodes().some(e=>e.textContent.startsWith('Project web ·')));let svg=()=>nodes().find(e=>e.className==='oracle-map');
assert.equal(svg().attrs.viewBox,'0 0 1200 1200');button('2×').onclick();assert.equal(svg().attrs.viewBox,'300 300 600 600');assert.equal(svg().attrs['data-zoom'],'2');
render('Oracle',{oracle:{...webData,rev:7}});assert.equal(svg().attrs.viewBox,'300 300 600 600');button('3×').onclick();assert.equal(svg().attrs.viewBox,'400 400 400 400');button('Fit').onclick();assert.equal(svg().attrs.viewBox,'0 0 1200 1200');
svg().listeners.wheel({preventDefault(){},deltaY:-100,clientX:170,clientY:170});assert.equal(svg().attrs['data-zoom'],'2');
svg().listeners.pointerdown({button:0,clientX:170,clientY:170,pointerId:1});svg().listeners.pointermove({clientX:204,clientY:170,pointerId:1});assert.equal(svg().attrs.viewBox,'240 300 600 600');svg().listeners.pointerup({pointerId:1});
render('Oracle',{oracle:{...webData,rev:8,presence:[{...tracked,target:{...tracked.target,file:many[1].file,t:now+1}}]}});assert.equal(svg().attrs.viewBox,'240 300 600 600');assert(all(svg()).some(e=>e.tagName==='animateTransform'));assert(all(svg()).some(e=>e.tagName==='line'&&e.attrs['stroke-dasharray']==='3 5'));button('Fit').onclick();

ctx.webData=webData;const summary=vm.runInContext('(()=>{const w=projectWeb(webData);return [w.map.size,w.omitted,w.find({root:"0",file:webData.files[0].file}).key]})()',ctx);
assert(summary[0]>350&&summary[0]<=650);assert.equal(summary[1],0);assert.equal(summary[2],'0/'+many[0].file);
const large={...webData,files:Array.from({length:2500},(_,i)=>({root:'0',file:'group'+(i%30)+'/f'+i,path:'/tmp/'+i}))};ctx.large=large;
const cap=vm.runInContext('(()=>{const w=projectWeb(large);return [w.map.size,w.omitted,[...w.map.values()].filter(n=>n.depth===1).length]})()',ctx);assert.equal(cap[0],650);assert(cap[1]>0);assert.equal(cap[2],30);
ctx.webData=webData;vm.runInContext('atlasZoom=1;atlasCenter=null',ctx);button('Directory view').onclick();assert(!nodes().some(e=>e.textContent.startsWith('Project web ·')));assert.equal(svg().attrs.viewBox,'0 0 340 340');
// V11: distinct pulses, heat, child avatar, and follow camera.
const child={agent:'Claude',id:'Claude:child-123',short:'d-123',parent:'parent-123',child:true,state:'recent',reason:'Verified child session · recent target',target:{root:'0',file:many[1].file,path:many[1].path,mode:'read',kind:'logged',t:now}};
const fx={...webData,generation:5,rev:10,children:[child],events:[{root:'0',file:many[1].file,name:'Changed',t:now}],presence:[{...tracked,session:'parent-123',agent:'Claude',target:{...tracked.target,file:many[0].file}}]};
render('Oracle',{oracle:fx});button('Project web').onclick();assert(nodes().some(e=>e.attrs.class==='file-shockwave'));button('Heat off').onclick();assert(nodes().some(e=>e.attrs.class==='activity-heat'));assert(nodes().some(e=>e.textContent==='Verified child sessions · 1'));assert(nodes().some(e=>e.textContent==='Child d-123 · Verified child session · recent target'));const follow=nodes().find(e=>e.className==='atlas-follow');follow.value='Claude';follow.onchange();assert.equal(svg().attrs['data-zoom'],'2');button('Fit').onclick();assert.equal(svg().attrs['data-zoom'],'1');assert.equal(nodes().find(e=>e.className==='atlas-follow').value,'');
button('Pulses on').onclick();assert(!nodes().some(e=>e.attrs.class==='file-shockwave'));
// Corrected zoom limits: directory 3x, web 10x.
assert(nodes().some(e=>e.textContent==='LIVE ATLAS · Project Web'));
for(let z=1;z<=10;z++)assert(button(z+'×'));
button('9×').onclick();button('+').onclick();assert.equal(svg().attrs['data-zoom'],'10');assert.equal(svg().attrs.viewBox,'540 540 120 120');
button('+').onclick();assert.equal(svg().attrs['data-zoom'],'10');
render('Oracle',{oracle:{...fx,rev:11}});assert.equal(svg().attrs.viewBox,'540 540 120 120');
button('9×').onclick();svg().listeners.wheel({preventDefault(){},deltaY:-100,clientX:170,clientY:170});assert.equal(svg().attrs['data-zoom'],'10');
svg().listeners.pointerdown({button:0,clientX:170,clientY:170,pointerId:2});svg().listeners.pointermove({clientX:204,clientY:170,pointerId:2});assert.equal(svg().attrs.viewBox,'528 540 120 120');svg().listeners.pointerup({pointerId:2});
button('Directory view').onclick();assert(nodes().some(e=>e.textContent==='LIVE ATLAS · Directory View'));assert(!button('4×')&&!button('10×'));assert.equal(svg().attrs['data-zoom'],'1');
button('3×').onclick();button('+').onclick();assert.equal(svg().attrs['data-zoom'],'3');
render('Oracle',{oracle:{...fx,rev:12}});assert.equal(svg().attrs['data-zoom'],'3');
button('2×').onclick();svg().listeners.wheel({preventDefault(){},deltaY:-100,clientX:170,clientY:170});assert.equal(svg().attrs['data-zoom'],'3');
button('Project web').onclick();assert.equal(svg().attrs['data-zoom'],'1');button('10×').onclick();assert.equal(svg().attrs['data-zoom'],'10');button('Fit').onclick();assert.equal(svg().attrs['data-zoom'],'1');
// OpenCode parent and independently located nested children.
const oc={agent:'OpenCode',state:'recent',session:'oc-parent',reason:'Parent idle · active child session(s)',target:{...tracked.target,file:many[0].file}};
const ocChild={agent:'OpenCode',id:'oc-child',short:'child',role:'general',parent:'oc-parent',state:'active',reason:'Verified child session · logged target',target:{...child.target,file:many[1].file}};
const ocNested={...ocChild,id:'oc-nested',short:'nestd',parent:'oc-child',target:{...child.target,file:many[2].file}};
render('Oracle',{oracle:{...fx,rev:14,presence:[oc],children:[ocChild,ocNested]}});
assert(nodes().some(e=>e.textContent.includes('OpenCode · Recent activity')));
assert(nodes().some(e=>e.textContent==='OpenCode / general / child'));
assert(nodes().some(e=>e.textContent==='OpenCode / general / nestd'));
assert(all(svg()).filter(e=>e.tagName==='line'&&e.attrs.stroke==='#f28c82'&&e.attrs['stroke-dasharray']==='1 4').length>=2);
assert(nodes().some(e=>e.tagName==='option'&&e.value==='OpenCode'));assert(!nodes().some(e=>e.tagName==='option'&&e.value==='ChatGPT'));
render('Live',{openCode:{presence:oc,children:[ocChild,ocNested]}});
assert(nodes().some(e=>e.textContent==='OPENCODE'));assert(nodes().some(e=>e.textContent==='general / child'));
// Real geometry changes, not merely camera scale. Dense sibling names
// overlap less at close zoom, and every hierarchy edge still refers to a node.
ctx.dense={...webData,files:Array.from({length:600},(_,i)=>({root:'0',file:'src/group'+(i%6)+'/long-individual-file-name-'+i+'.js',path:'/tmp/dense'+i})),presence:[],children:[]};
const spreadStats=vm.runInContext(`(()=>{
 const graphs=[1,4,7,10].map(z=>projectWeb(dense,z));
 function collisions(g){const n=[...g.map.values()].filter(x=>!x.folder);let hits=0;for(let i=0;i<n.length;i++)for(let j=i+1;j<n.length;j++){const a=n[i],b=n[j],gap=(webLabel(a,10).length+webLabel(b,10).length)*webFont(a,10)*.65/2+8;if(Math.abs(a.x-b.x)<gap&&Math.abs(a.y-b.y)<18)hits++;}return hits;}
 const first=graphs[0],last=graphs[3],repeat=projectWeb(dense,10);
 return {counts:graphs.map(collisions),size:last.map.size,changed:[...last.map.values()].filter(n=>Math.hypot(n.x-first.map.get(n.key).x,n.y-first.map.get(n.key).y)>1).length,stable:[...last.map.values()].every(n=>repeat.map.get(n.key).x===n.x&&repeat.map.get(n.key).y===n.y),valid:[...last.map.values()].every(n=>Number.isFinite(n.x)&&Number.isFinite(n.y)&&n.x>=0&&n.x<=1200&&n.y>=0&&n.y<=1200&&(!n.parent||last.map.has(n.parent)))};
})()`,ctx);
assert(spreadStats.size<=650&&spreadStats.changed>100&&spreadStats.stable&&spreadStats.valid);
assert(spreadStats.counts[3]===0,JSON.stringify(spreadStats));
// Zoom around a real file in the interior: its camera anchor survives the reflow.
render('Oracle',{oracle:{...ctx.dense,generation:9,rev:20}});
if(button('Project web'))button('Project web').onclick();
button('5×').onclick();
const anchored=vm.runInContext("(()=>{const n=[...atlasWeb.map.values()].find(n=>!n.folder&&n.x>260&&n.x<940&&n.y>260&&n.y<940);atlasCenter={x:n.x,y:n.y};atlasView(main.querySelector('.oracle-map'),1200);return n.key})()",ctx);
button('6×').onclick();
ctx.anchored=anchored;
assert(vm.runInContext("Math.hypot(atlasCenter.x-atlasWeb.map.get(anchored).x,atlasCenter.y-atlasWeb.map.get(anchored).y)<1e-6",ctx));
button('10×').onclick();assert.equal(svg().attrs['data-zoom'],'10');
assert(all(svg()).some(e=>e.attrs.class==='web-label web-file-label'&&Number(e.attrs['font-size'])<5));
button('Fit').onclick();assert.equal(svg().attrs.viewBox,'0 0 1200 1200');
assert.equal(vm.runInContext('atlasZoom',ctx),1);
console.log('Adaptive web spacing PASS:',JSON.stringify(spreadStats));
console.log('OpenCode webview PASS: parent avatar, child roles, nested links, follow selector and Live card');
console.log('V17 zoom tests PASS: directory 3x, web 10x, wheel, toolbar, mode switch and refresh persistence');
console.log('V11 effects tests PASS: file pulse, heat toggle, verified child marker, agent follow and fit reset');
console.log('Atlas tests PASS: follow header removed, mode switch, 1/2/3x zoom, fit, camera persistence, full 350-file tree, bounded 2500-file tree, top-level coverage');
console.log('Layout tests PASS: compact cards, tracked agent avatar, assignment order, merged analytics, trend subscription, collapsed history, filtered count, event-first ORACLE and fold state across redraws');
