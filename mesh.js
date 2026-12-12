// 三角形と頂点、STL・3MF・FBXの生成
"use strict";

function mesh(){
 let lookup=new Int32Array((n+1)**3);lookup.fill(-1);let verts=[],indices=new Int32Array(model.faces.length*4),colors=new Uint32Array(model.faces.length),step=size/model.max;
 let k=0;for(let f of model.faces){let [x,y,z,d,c]=f;colors[k/4]=c;for(let j of quads[d]){
 let p=corners[j],X=x+p[0],Y=y+p[1],Z=z+p[2],id=X+(n+1)*(Y+(n+1)*Z);
 if(lookup[id]<0){lookup[id]=verts.length/3;verts.push(X*step,(Y+inset(X,Y,Z))*step,Z*step)}
 indices[k++]=lookup[id]
 }}
 return {verts,indices,colors}
}
function stl(m){
 let {verts:v,indices:q}=m,buf=new ArrayBuffer(84+q.length*25),b=new DataView(buf);b.setUint32(80,q.length/2,true);let t=84;
 function f(x){b.setFloat32(t,x,true);t+=4}
 for(let k=0;k<q.length;k+=4){let d=m.dirs?m.dirs[k/4]:model.faces[k/4][3];for(let j=0;j<2;j++){
 if(m.faceNormals){let a=q[k]*3,u=q[k+j+1]*3,w=q[k+j+2]*3,x=v[u]-v[a],y=v[u+1]-v[a+1],z=v[u+2]-v[a+2],X=v[w]-v[a],Y=v[w+1]-v[a+1],Z=v[w+2]-v[a+2],nx=y*Z-z*Y,ny=z*X-x*Z,nz=x*Y-y*X,l=Math.hypot(nx,ny,nz)||1;f(nx/l);f(ny/l);f(nz/l)}else if(carving()) {let norm=normal(v,q[k],q[k+j+1],q[k+j+2]);for(let x of norm)f(x)}else for(let i=0;i<3;i++)f(i==(d>>1)?(d%2?-1:1):0);
 for(let u=0;u<3;u++){let r=3*q[k+(u?u+j:0)];f(v[r]);f(v[r+1]);f(v[r+2])}t+=2
 }}
 return new Blob([buf],{type:'model/stl'})
}
const utf=s=>new TextEncoder().encode(s);
let crcTable=Uint32Array.from({length:256},(_,v)=>{for(let j=0;j<8;j++)v=(v>>>1)^((v&1)?0xedb88320:0);return v});
function zip(files){
 let parts=[],headers=[],cursor=0,hsize=0;
 for(let [name,data] of files){
 let p=utf(name),v=typeof data=="string"?utf(data):data,crc=-1;for(let b of v)crc=(crc>>>8)^crcTable[(crc^b)&255];crc^=-1;
 for(let central of [false,true]){
 let a=new Uint8Array((central?46:30)+p.length),d=new DataView(a.buffer),t=0;
 function u(x){d.setUint16(t,x,true);t+=2}function l(x){d.setUint32(t,x,true);t+=4}
 l(central?0x02014b50:0x04034b50);if(central)u(20);u(20);u(0);u(0);u(0);u(33);l(crc);l(v.length);l(v.length);u(p.length);u(0);
 if(central){u(0);u(0);u(0);l(0);l(cursor)}
 a.set(p,t);if(central){headers.push(a);hsize+=a.length;cursor+=30+p.length+v.length}else parts.push(a,v)
 }}
 let e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,hsize,true);e.setUint32(16,cursor,true);
 return new Blob([...parts,...headers,e.buffer],{type:"model/3mf"})
}
function threeMF(m){
 let {verts:v,indices:q,colors:c}=m,pal=new Map();for(let x of c)if(!pal.has(x))pal.set(x,pal.size);
 const header='<?xml version="1.0" encoding="UTF-8"?>';
 let chunks=[],s=header+'<model unit="millimeter" xml:lang="ja-JP" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:m="http://schemas.microsoft.com/3dmanufacturing/material/2015/02"><resources><m:colorgroup id="1">';
 function flush(){chunks.push(utf(s));s=""}
 for(let color of pal.keys())s+='<m:color color="#'+color.toString(16).padStart(6,'0').toUpperCase()+'"/>';
 s+='</m:colorgroup><object id="2" type="model" name="VoxMitsu" pid="1" pindex="0"><mesh><vertices>';
 for(let i=0;i<v.length;i+=3){s+='<vertex x="'+ +v[i].toFixed(6)+'" y="'+ +v[i+1].toFixed(6)+'" z="'+ +v[i+2].toFixed(6)+'"/>';if(s.length>500000)flush()}
 s+='</vertices><triangles>';
 for(let i=0;i<q.length;i+=4){let j=pal.get(c[i/4]);for(let h=0;h<2;h++)s+='<triangle v1="'+q[i]+'" v2="'+q[i+h+1]+'" v3="'+q[i+h+2]+'" pid="1" p1="'+j+'" p2="'+j+'" p3="'+j+'"/>';if(s.length>500000)flush()}
 s+='</triangles></mesh></object></resources><build><item objectid="2"/></build></model>';flush();
 let xml=new Uint8Array(chunks.reduce((a,b)=>a+b.length,0)),pos=0;for(let b of chunks){xml.set(b,pos);pos+=b.length}
 return zip([["[Content_Types].xml",header+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'],["_rels/.rels",header+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'],["3D/3dmodel.model",xml]])
}
// FBX 7.4 binary. Centimetres, Z up, polygon corner colours.
function fbx(m){
 let {verts:v,indices:q,colors:c}=m;
 let vertices=Float64Array.from(v,(x,i)=>(x-(i%3==2?0:(m.dim?m.dim[i%3]*m.step:model.dim[i%3]*size/model.max)/2))/10),polys=Int32Array.from(q,(x,i)=>i%4==3?-x-1:x);
 let colors=new Float64Array(q.length*4),normals=new Float64Array(q.length*3);
 for(let i=0;i<q.length;i++){let d=m.dirs?m.dirs[i>>2]:model.faces[i>>2][3],rgb=c[i>>2];if(m.smooth&&(m.smooth[3*q[i]]||m.smooth[3*q[i]+1]||m.smooth[3*q[i]+2])){for(let a=0;a<3;a++)normals[i*3+a]=m.smooth[3*q[i]+a]}else if(m.faceNormals){let s=(i>>2)*3;for(let a=0;a<3;a++)normals[i*3+a]=m.faceNormals[s+a]}else if(carving()){let k=i&~3;normals.set(normal(v,q[k],q[k+1],q[k+3]),3*i)}else normals[3*i+(d>>1)]=d%2?-1:1;
 colors[i*4]=(rgb>>16)/255;colors[i*4+1]=(rgb>>8&255)/255;colors[i*4+2]=(rgb&255)/255;colors[i*4+3]=1}
 const N=(name,args=[],kids=[])=>({name,args,kids}),F=(k,x)=>N(k,[x]),prop=(k,v)=>N("P",[k,"int","Integer","",v]);
 let tree=[N("FBXHeaderExtension",[],[F("FBXHeaderVersion",1003),F("FBXVersion",7400),F("Creator","VoxMitsu")]),
 N("GlobalSettings",[],[F("Version",1000),N("Properties70",[],[prop("UpAxis",2),prop("UpAxisSign",1),prop("FrontAxis",1),prop("FrontAxisSign",-1),prop("CoordAxis",0),prop("CoordAxisSign",1),N("P",["UnitScaleFactor","double","Number","",1.0])])]),
 N("Definitions",[],[F("Version",100),F("Count",2),N("ObjectType",["Geometry"],[F("Count",1)]),N("ObjectType",["Model"],[F("Count",1)])]),
 N("Objects",[],[N("Geometry",[1001n,"VoxMitsu\x00\x01Geometry","Mesh"],[F("GeometryVersion",124),F("Vertices",vertices),F("PolygonVertexIndex",polys),
 ...["Normal","Color"].map((t,i)=>N("LayerElement"+t,[0],[F("Version",101),F("Name",i?"Color":""),F("MappingInformationType","ByPolygonVertex"),F("ReferenceInformationType","Direct"),F(t+"s",i?colors:normals)])),
 N("Layer",[0],[F("Version",100),...["Normal","Color"].map(t=>N("LayerElement",[],[F("Type","LayerElement"+t),F("TypedIndex",0)]))])]),
 N("Model",[1002n,"VoxMitsu\x00\x01Model","Mesh"],[F("Version",232),N("Properties70"),F("Culling","CullingOff")])]),
 N("Connections",[],[N("C",["OO",1001n,1002n]),N("C",["OO",1002n,0n])])];
 let out=[],pos=0;function add(bytes){out.push(bytes);pos+=bytes.byteLength}
 function u(x){let d=new DataView(new ArrayBuffer(4));d.setUint32(0,x,true);add(d.buffer)}
 function write({name,args,kids}){
 let d=new DataView(new ArrayBuffer(13));add(d.buffer);d.setUint32(4,args.length,true);d.setUint8(12,name.length);add(utf(name));let start=pos;
 for(let x of args){
 if(typeof x=='string'){let b=utf(x);add(utf("S"));u(b.length);add(b)}
 else if(typeof x=='bigint'){add(utf("L"));add(new BigInt64Array([x]))}
 else if(typeof x=='number'){if(name=="P"&&args[1]=="double"){add(utf("D"));add(new Float64Array([x]))}else{add(utf("I"));u(x)}}
 else{add(utf(x instanceof Int32Array?"i":"d"));u(x.length);u(0);u(x.byteLength);add(x)}
 }
 d.setUint32(8,pos-start,true);kids.forEach(write);if(kids.length||name=="Properties70")add(new Uint8Array(13));d.setUint32(0,pos,true)
 }
 add(utf("Kaydara FBX Binary  \x00\x1a\x00"));u(7400);tree.forEach(write);add(new Uint8Array(13));add(new Uint8Array([250,188,171,9,208,200,212,102,177,118,251,131,28,247,38,126]));add(new Uint8Array(16-pos%16));u(0);u(7400);add(new Uint8Array(120));add(new Uint8Array([248,90,140,106,222,245,217,126,236,233,12,227,117,143,41,11]));
 return new Blob(out,{type:'application/octet-stream'})
}
