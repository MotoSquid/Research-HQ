'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path'),{scan,diff,build,Canvas,safe,clean}=require('./atlas');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'oracle-uplink-'));
try{
 fs.mkdirSync(path.join(tmp,'src'));fs.mkdirSync(path.join(tmp,'.private'));fs.writeFileSync(path.join(tmp,'src/a.js'),'a');fs.writeFileSync(path.join(tmp,'.private/hidden'),'secret');fs.writeFileSync(path.join(tmp,'.env'),'secret');fs.symlinkSync('/etc/passwd',path.join(tmp,'escape'));
 const a=scan(tmp);assert.deepEqual([...a.files.keys()],['src/a.js']);assert(!safe(tmp,path.join(tmp,'escape')));assert(!safe(tmp,path.join(tmp,'.env')));
 fs.writeFileSync(path.join(tmp,'src/a.js'),'abc');fs.writeFileSync(path.join(tmp,'b.js'),'b');const b=scan(tmp);assert.deepEqual(diff(a.files,b.files).map(x=>x.name).sort(),['Changed','Created']);fs.unlinkSync(path.join(tmp,'b.js'));assert.equal(diff(b.files,scan(tmp).files)[0].name,'Deleted');
 const many=new Map(Array.from({length:500},(_,i)=>['dir'+i%5+'/f'+i,{}]));const g=build(many,[{target:{file:'dir4/f499'}}],true,70,3,'classic');assert.equal(g.nodes.size,70);assert(g.nodes.has('dir4/f499'));assert.equal(g.root.children.length,5);assert(g.root.children.every(n=>n.children.length>0));assert.equal(g.locate('dir1/unseen').key,'dir1');
 const c=new Canvas(20,10);c.dot(0,0,75);c.dot(1,3,75);assert.equal(c.lines(false)[0][0],String.fromCharCode(0x2881));assert.equal(c.lines(false).length,10);assert(c.lines(false).every(l=>l.length===20));assert(!clean('\x1b[31m').includes('\x1b'));
 const overview=build(many,[{target:{file:'dir4/f499'}}],true,60,1);assert(overview.nodes.size<40);assert(overview.nodes.has('dir4/f499'));assert(overview.root.children.every(n=>Math.abs(Math.hypot(n.x,n.y)-.60)<1e-9));assert.equal(overview.nodes.get('dir0').count,100);
const labels=new Canvas(40,10);assert(labels.label(40,12,'backend',110,6));assert(!labels.label(40,12,'GROK',177,10));assert(labels.lines(false)[3].includes('backend'));
 // The old file and directory caps must not truncate large workspaces.
 const big=path.join(tmp,'large');fs.mkdirSync(big);
 for(let i=0;i<510;i++){const dir=path.join(big,'d'+i);fs.mkdirSync(dir);for(let j=0;j<6;j++)fs.writeFileSync(path.join(dir,'f'+j+'.txt'),'');}
 const full=scan(big);assert.equal(full.files.size,3060);assert.equal(full.dirs,511);assert.equal(full.errors,0);assert.equal(full.capped,false);
 const bounded=build(full.files,[],true,350,5,'hub');assert(bounded.nodes.size<=350);assert.equal(bounded.root.count,3060);
 fs.unlinkSync(path.join(big,'d509','f5.txt'));const less=scan(big);assert.equal(less.files.size,3059);assert.equal(diff(full.files,less.files).filter(e=>e.name==='Deleted').length,1);
 console.log('Full-index PASS: 3,060 files in 511 directories; render cap independent; deletion beyond old cap detected');
console.log('Uplink tests PASS: bounded hierarchy, balanced branches, active targets, create/change/delete, secret and symlink exclusion, Braille rendering, terminal text sanitization');
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
