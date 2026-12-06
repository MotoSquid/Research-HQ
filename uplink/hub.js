'use strict';
// Overview first. All coordinates are normalized, and root sectors are fixed
// for a given set of top-level names independently of the detail tier.
const tiers=[
 {depth:1,branch:0,cap:60,labels:0,leaves:0},
 {depth:2,branch:6,cap:100,labels:3,leaves:0},
 {depth:3,branch:13,cap:160,labels:5,leaves:3},
 {depth:5,branch:25,cap:240,labels:8,leaves:10},
 {depth:Infinity,branch:42,cap:350,labels:12,leaves:24}
];
const tier=z=>tiers[Math.max(0,Math.min(4,z-1))];
function layoutHub(root){
 const major=root.children.length,span=2*Math.PI/Math.max(1,major);
 root.children.forEach((n,i)=>{
  const a=-Math.PI/2+i*span;
  n.x=.52*Math.cos(a);n.y=.52*Math.sin(a);
  function place(parent,lo,hi){
   const kids=parent.children,total=kids.length;
   for(let j=0;j<total;j++){
    const child=kids[j],w=(hi-lo)/total,mid=lo+(j+.5)*w;
    // Depth bands do not shift as new levels are revealed.
    const r=.52+.44*(1-Math.pow(.58,child.depth-1));
    child.x=r*Math.cos(mid);child.y=r*Math.sin(mid);
    place(child,lo+j*w+w*.08,lo+(j+1)*w-w*.08);
   }
  }
  place(n,a-span*.43,a+span*.43);
 });
}
function guides(c,sx,sy,z){
 for(const r of [.24,.52,.72,.94]){
  const rx=Math.abs(sx(r)-sx(0)),ry=Math.abs(sy(r)-sy(0));
  const count=Math.min(420,Math.max(40,Math.ceil(Math.PI*Math.max(rx,ry)/3)));
  for(let i=0;i<count;i++){const a=2*Math.PI*i/count;c.dot(sx(r*Math.cos(a)),sy(r*Math.sin(a)),238,0);}
 }
}
module.exports={tier,layoutHub,guides};
