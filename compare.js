// Geometry assessment worker. Send only compact statistics back to the UI.
"use strict";
importScripts('./voxels.js');
function stability(points,com){
 if(!points.length)return 0;
 points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 function half(ps){let q=[];for(let u of ps){while(q.length>=2&&cross(q.at(-2),q.at(-1),u)<=0)q.pop();q.push(u)}q.pop();return q}
 let poly=half(points).concat(half(points.reverse())),margin=Infinity;
 for(let i=0;i<poly.length;i++){let a=poly[i],b=poly[(i+1)%poly.length];margin=Math.min(margin,cross(a,b,com)/(Math.hypot(a[0]-b[0],a[1]-b[1])||1))}
 return margin
}

self.onmessage=({data:{id,m,N,adjust,feet,cost}})=>{
  const {ambiguous,blocks,parts,scores,max,down,thin,margin}=build(m,N,true,adjust,feet,cost);
  self.postMessage({id,ambiguous,blocks,parts,scores,max,down,thin,margin});
};
