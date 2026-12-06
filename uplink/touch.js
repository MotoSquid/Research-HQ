'use strict';
// Parse terminal input as a stream. Never dispatch bytes inside an escape
// sequence as keyboard shortcuts, including fragmented mouse reports.
class Input {
 constructor(key,mouse){this.key=key;this.mouse=mouse;this.buffer='';}
 reset(){this.buffer='';}
 feed(chunk){
  this.buffer+=chunk;
  while(this.buffer.length){
   if(this.buffer[0]!=='\x1b'){const k=this.buffer[0];this.buffer=this.buffer.slice(1);this.key(k.toLowerCase());continue;}
   if(this.buffer.length<2)return;
   if(this.buffer[1]!=='['&&this.buffer[1]!=='O'){this.buffer=this.buffer.slice(2);continue;}
   if(this.buffer[1]==='['&&this.buffer[2]==='M'){
    // Legacy X10 packets, which may be emitted by older terminal clients.
    if(this.buffer.length<6)return;
    const [b,x,y]=[...this.buffer.slice(3,6)].map(c=>c.charCodeAt(0)-32);
    this.buffer=this.buffer.slice(6);
    if(x>0&&y>0&&b>=0)this.mouse({b,x,y,release:(b&3)===3&&!(b&64)});
    continue;
   }
   const m=this.buffer.match(/^\x1b(?:\[|O)([0-?]*)([ -/]*)([@-~])/);
   if(!m){if(this.buffer.length>128)this.reset();return;}
   this.buffer=this.buffer.slice(m[0].length);
   const sgr=m[1].match(/^<(\d{1,4});(\d{1,5});(\d{1,5})$/);
   if(sgr&&['M','m'].includes(m[3])){const [,b,x,y]=sgr.map(Number);if(x>0&&y>0)this.mouse({b,x,y,release:m[3]==='m'});}
   else if(m[1]===''&&m[2]===''&&/^[ABCD]$/.test(m[3]))this.key('\x1b['+m[3]);
  }
 }
}
function zones(cols,items){return items.map((b,i)=>{const x=Math.floor(i*cols/items.length)+1,end=Math.floor((i+1)*cols/items.length)-(i===items.length-1?0:1);return {...b,x,end};});}
const MAX_ZOOM=10;
function toolbar(cols,web,zoom){
 const max=MAX_ZOOM;
 const items=[{label:'[  -  ]',key:'-',disabled:zoom<=1},{label:'[  +  ]',key:'+',disabled:zoom>=max},{label:'[ FIT ]',key:'f'},{label:web?'[ DIR ]':'[ WEB ]',key:'w'}];
 // Four wide touch zones across the screen, with a one-column gap.
 return zones(cols,items);
}
function hit(buttons,x){return buttons.find(b=>x>=b.x&&x<=b.end&&!b.disabled)?.key||null;}
function panbar(cols,zoom){return zones(cols,[{label:'[ LEFT ]',key:'\x1b[D'},{label:'[  UP  ]',key:'\x1b[A'},{label:'[ DOWN ]',key:'\x1b[B'},{label:'[ RIGHT ]',key:'\x1b[C'}].map(b=>({...b,disabled:zoom<=1}))); }
module.exports={Input,toolbar,panbar,hit,MAX_ZOOM};
