'use strict';
const assert=require('node:assert/strict'),{Input,toolbar,hit}=require('./touch');
const keys=[],mouse=[],p=new Input(k=>keys.push(k),m=>mouse.push(m));
const esc=String.fromCharCode(27);
p.feed(esc+'[<0;2');p.feed('0;34M');p.feed(esc+'[<0;20;34m'+esc+'[A+');
assert.deepEqual(keys,[esc+'[A','+']);assert.deepEqual(mouse,[{b:0,x:20,y:34,release:false},{b:0,x:20,y:34,release:true}]);
p.feed(esc+'[<32;22;10M'+esc+'[<65;12;11M'+esc+'[15~');assert.equal(mouse[2].b,32);assert.equal(mouse[3].b,65);assert.equal(keys.length,2);
p.feed(esc+'[M'+String.fromCharCode(32,52,66));assert.equal(mouse[4].x,20);assert.equal(mouse[4].y,34);
for(const cols of [42,55,89,180]){const b=toolbar(cols,true,1);assert(b[3].end<=cols);assert.equal(hit(b,b[0].x),null);assert.equal(hit(b,b[1].x),'+');assert.equal(hit(b,b[2].end),'f');assert.equal(hit(b,b[3].x),'w');assert.equal(hit(toolbar(cols,true,3),b[1].x),'+');assert.equal(hit(toolbar(cols,false,4),b[1].x),'+');assert.equal(hit(toolbar(cols,false,5),b[1].x),'+');assert.equal(hit(toolbar(cols,true,5),b[1].x),'+');}
for(const web of [true,false])for(const z of [6,7,8,9,10]){const b=toolbar(89,web,z);assert.equal(hit(b,b[1].x),z<10?'+':null);}
console.log('Touch unit tests PASS: fragmented SGR, release, drag, wheel, legacy X10, keyboard isolation, hit testing and mode limits');
