// Digital meshes and binary exports. Printing uses the original unit faces.
"use strict";
const Atelier=(()=>{
  const cubeCorners=Array.from({length:8},(_,i)=>[i&1,(i>>1)&1,i>>2]);
  const faces=[[1,3,7,5],[0,4,6,2],[2,6,7,3],[0,1,5,4],[4,5,7,6],[0,2,3,1]];
  const linear=Float32Array.from({length:256},(_,i)=>i<=10?i/3294.6:((i/255+.055)/1.055)**2.4);
  const styles=[
    ['Matte','マット',0,.86],['Gloss','光沢',0,.21],['Metal','金属',.88,.25],
    ['Porcelain','陶器',.02,.33],['Neon','ネオン',0,.36],['Crystal','クリスタル',.12,.09],
    ['Holo','ホログラム',.35,.19]
  ];
  // Group by orientation and plane, then cover each flat single-colour tile run.
  function geometry(job,measure=false){
    const {packed,dim,size,N,offset,relief}=job;const smooth=relief?[]:null;
    const step=size/Math.max(...dim),L=N+1,compact=job.merge&&!offset&&!relief;
    const lookup=measure?null:new Int32Array(L**3);
    const verts=[],indices=[],colors=[],dirs=[],normals=[];
    let count=0;
    function rect(x,y,z,d,c,du,dv){
      count++;
      if(measure)return;
      const axis=d>>1,extent=[1,1,1];
      extent[(axis+1)%3]=du;extent[(axis+2)%3]=dv;
      for(const id of faces[d]){
        const a=cubeCorners[id],X=x+a[0]*extent[0],Y=y+a[1]*extent[1],Z=z+a[2]*extent[2];
        const key=X+L*(Y+L*Z);
        if(!lookup[key]){
          lookup[key]=verts.length/3+1;
          if(relief){
            const {deltas,normals}=relief,j=3*key;
            verts.push((X+deltas[j]/256)*step,(Y+deltas[j+1]/256)*step,(Z+deltas[j+2]/256)*step);
            smooth.push(normals[j]/127,normals[j+1]/127,normals[j+2]/127);
          }else verts.push(X*step,(Y+(offset?offset[key]:0))*step,Z*step);
        }
        indices.push(lookup[key]-1);
      }
      colors.push(c);dirs.push(d);
      if(offset||relief){
        const [a,b,e,f]=indices.slice(-4).map(k=>3*k);
        const u=verts[e]-verts[a],v=verts[e+1]-verts[a+1],w=verts[e+2]-verts[a+2];
        const U=verts[f]-verts[b],V=verts[f+1]-verts[b+1],W=verts[f+2]-verts[b+2];
        const nx=v*W-w*V,ny=w*U-u*W,nz=u*V-v*U,len=Math.hypot(nx,ny,nz)||1;
        normals.push(nx/len,ny/len,nz/len);
      }else{
        const dir=d%2?-1:1;normals.push(axis===0?dir:0,axis===1?dir:0,axis===2?dir:0);
      }
    }
    if(!compact){
      if(measure)return packed.length/2;
      for(let k=0;k<packed.length;k+=2){
        const r=packed[k];rect(r&255,r>>8&255,r>>16&255,r>>>24,packed[k+1],1,1);
      }
    }else{
      const groups=Array.from({length:6*N},()=>[]);
      for(let k=0;k<packed.length;k+=2){
        const r=packed[k],d=r>>>24,t=(r>>((d>>1)*8))&255;
        groups[d*N+t].push(k);
      }
      const plane=new Uint32Array(N*N);
      for(let j=0;j<groups.length;j++){
        if(!groups[j].length)continue;
        const d=Math.floor(j/N),a=d>>1,b=(a+1)%3,h=(a+2)%3;
        for(const k of groups[j]){
          const r=packed[k];plane[((r>>(b*8))&255)+N*((r>>(h*8))&255)]=1+packed[k+1];
        }
        const pos=[0,0,0];pos[a]=j%N;
        for(let v=0;v<N;v++)for(let u=0;u<N;u++){
          const i=u+v*N,c=plane[i];if(!c)continue;
          let width=1,height=1;
          while(u+width<N&&plane[i+width]===c)width++;
          outer:while(v+height<N){
            for(let t=0;t<width;t++)if(plane[i+N*height+t]!==c)break outer;
            height++;
          }
          for(let k=0;k<height;k++)plane.fill(0,i+N*k,i+N*k+width);
          pos[b]=u;pos[h]=v;
          rect(pos[0],pos[1],pos[2],d,c-1,width,height);
          u+=width-1;
        }
      }
    }
    if(measure)return count;
    return {verts,indices:Int32Array.from(indices),colors:Uint32Array.from(colors),dirs,faceNormals:normals,smooth,dim,step};
  }
  // Tiny lossless emissive atlas, only for the emissive preset.
  function png(w,h,data){
    const u32=n=>new Uint8Array([n>>>24,n>>>16,n>>>8,n]);
    const join=arr=>{const a=new Uint8Array(arr.reduce((n,p)=>n+p.length,0));let k=0;for(const p of arr){a.set(p,k);k+=p.length}return a};
    function chunk(name,bytes){
      const a=join([utf(name),bytes]);let crc=-1;
      for(const b of a)crc=(crc>>>8)^crcTable[(crc^b)&255];
      return join([u32(bytes.length),a,u32(~crc)]);
    }
    const stream=[new Uint8Array([120,1])];let a=1,b=0;
    for(const v of data){a=(a+v)%65521;b=(b+a)%65521}
    for(let i=0;i<data.length;i+=65535){
      const n=Math.min(data.length-i,65535);
      stream.push(new Uint8Array([+(i+n===data.length),n,n>>8,~n,(~n)>>8]),data.subarray(i,i+n));
    }
    stream.push(u32((b<<16)|a));
    return join([new Uint8Array([137,80,78,71,13,10,26,10]),chunk("IHDR",join([u32(w),u32(h),new Uint8Array([8,2,0,0,0])])),chunk("IDAT",join(stream)),chunk("IEND",new Uint8Array())]);
  }
  function glb(m,kind,motion){
    const {indices:q,verts:v,colors,faceNormals,dim,step}=m;
    const [name,,metallicFactor,roughnessFactor]=styles[kind];
    const material={name:'VoxMitsu '+name,pbrMetallicRoughness:{metallicFactor,roughnessFactor}};
    const doc={asset:{version:'2.0',generator:'VoxMitsu Studio 4'},scene:0,scenes:[{nodes:[0]}],
      nodes:[{name:'VoxMitsu',mesh:0}],materials:[material],buffers:[],bufferViews:[],accessors:[]};
    const parts=[];let length=0;
    function view(arr,target){
      const index=parts.length;
      const part=new Uint8Array(arr.buffer,arr.byteOffset,arr.byteLength);
      doc.bufferViews.push({buffer:0,byteOffset:length,byteLength:arr.byteLength,target});
      length+=(arr.byteLength+3)&~3;parts.push(part);return index;
    }
    function accessor(array,type,item,extras={},target=34962){
      const componentType=array instanceof Float32Array?5126:array instanceof Uint16Array?5123:5125;
      return doc.accessors.push({bufferView:view(array,target),componentType,type,count:array.length/item,...extras})-1;
    }
    const positions=new Float32Array(q.length*3),normals=new Float32Array(q.length*3);
    const rgba=new Uint16Array(q.length*4),idx=new (q.length<=65535?Uint16Array:Uint32Array)(q.length*1.5);
    const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x);
    const uv=kind===4?new Float32Array(q.length*2):null;
    const W=Math.ceil(Math.sqrt(colors.length)),H=Math.ceil(colors.length/W),row=1+3*W;
    const texture=uv?new Uint8Array(row*H):null;
    for(let i=0;i<q.length;i++){
      const k=i>>2,j=3*q[i],c=colors[k],n=3*k;
      // Z-up millimeters -> right-handed Y-up meters, origin on the base.
      positions[i*3]=(v[j]-dim[0]*step*.5)/1000;
      positions[i*3+1]=v[j+2]/1000;
      positions[i*3+2]=(dim[1]*step*.5-v[j+1])/1000;
      const soft=m.smooth&&(m.smooth[j]||m.smooth[j+1]||m.smooth[j+2]);
      const values=soft?m.smooth:faceNormals,off=soft?j:n;
      normals[i*3]=values[off];normals[i*3+1]=values[off+2];normals[i*3+2]=-values[off+1];
      for(let a=0;a<3;a++){
        const f=positions[3*i+a];lo[a]=Math.min(lo[a],f);hi[a]=Math.max(hi[a],f);
        rgba[4*i+a]=Math.round(65535*linear[(c>>(16-8*a))&255]);
      }
      rgba[4*i+3]=65535;
      if(!(i%4))idx.set([i,i+1,i+2,i,i+2,i+3],k*6);
      if(uv){
        const x=k%W,y=Math.floor(k/W),t=y*row+x*3+1;
        texture[t]=c>>16;texture[t+1]=c>>8;texture[t+2]=c;
        uv[i*2]=(x+.5)/W;uv[i*2+1]=(y+.5)/H;
      }
    }
    const attributes={POSITION:accessor(positions,'VEC3',3,{min:lo,max:hi}),NORMAL:accessor(normals,'VEC3',3),COLOR_0:accessor(rgba,'VEC4',4,{normalized:true})};
    doc.meshes=[{name:'VoxMitsu',primitives:[{attributes,indices:accessor(idx,'SCALAR',1,{},34963),material:0}]}];
    function extension(key,props){(doc.extensionsUsed??=[]).push(key);(material.extensions??={})[key]=props}
    if(kind===3)extension('KHR_materials_clearcoat',{clearcoatFactor:.65,clearcoatRoughnessFactor:.15});
    if(kind===4){
      attributes.TEXCOORD_0=accessor(uv,'VEC2',2);
      doc.images=[{bufferView:view(png(W,H,texture)),mimeType:'image/png'}];
      doc.textures=[{sampler:0,source:0}];doc.samplers=[{magFilter:9728,minFilter:9728,wrapS:33071,wrapT:33071}];
      material.emissiveFactor=[1,1,1];material.emissiveTexture={index:0};
      extension('KHR_materials_emissive_strength',{emissiveStrength:1.6});
    }
    if(kind===5){material.alphaMode='BLEND';material.doubleSided=true;material.pbrMetallicRoughness.baseColorFactor=[1,1,1,.56]}
    if(kind===6)extension('KHR_materials_iridescence',{iridescenceFactor:1,iridescenceIor:1.5,iridescenceThicknessMaximum:520});
    const clips=VoxMotion.clips(motion);
    if(clips.length){
      const half=dim[2]*step/2000,span=Math.max(...dim)*step/1000;
      doc.nodes=[{name:'VoxMitsu',children:[1],translation:[0,half,0]},
        {name:'Artwork',mesh:0,translation:[0,-half,0]}];
      doc.animations=clips.map(({name,keys})=>{
        function track(array,type,width,extras={}){
          const data=new Float32Array(array);
          return doc.accessors.push({bufferView:view(data),componentType:5126,type,count:data.length/width,...extras})-1;
        }
        const input=track(keys.map(k=>k[0]),'SCALAR',1,{min:[0],max:[keys[keys.length-1][0]]});
        const samplers=[],channels=[];
        function channel(path,output){
          channels.push({sampler:samplers.length,target:{node:0,path}});
          samplers.push({input,output,interpolation:'LINEAR'});
        }
        channel('rotation',track(keys.flatMap(k=>k.slice(1,5)),'VEC4',4));
        channel('translation',track(keys.flatMap(k=>[0,half+k[5]*span,0]),'VEC3',3));
        channel('scale',track(keys.flatMap(k=>[k[6],k[6],k[6]]),'VEC3',3));
        return {name,samplers,channels};
      });
    }
    doc.buffers.push({byteLength:length});
    const header=utf(JSON.stringify(doc)),padded=(header.length+3)&~3;
    const bytes=new Uint8Array(28+padded+length),dv=new DataView(bytes.buffer);
    const set=(i,v)=>dv.setUint32(i,v,true);
    set(0,0x46546c67);set(4,2);set(8,bytes.length);set(12,padded);set(16,0x4e4f534a);
    bytes.fill(32,20,20+padded);bytes.set(header,20);set(20+padded,length);set(24+padded,0x004e4942);
    parts.forEach((p,i)=>bytes.set(p,28+padded+doc.bufferViews[i].byteOffset));
    return new Blob([bytes],{type:'model/gltf-binary'});
  }
  async function run(job){
    if(job.format==='inspect')return geometry(job,true);
    if(job.packed.length>1200000)throw Error('面が多すぎます。解像度を下げてください。');
    const m=geometry(job),kind=job.kind||0;
    if(job.format==='glb')return glb(m,kind,job.motion);
    if(job.format==='stl')return stl(m);
    if(job.format==='3mf')return threeMF(m);
    if(job.format==='fbx')return fbx(m);
    const blob=fbx(m);
    return createKit(job,m,new Uint8Array(await blob.arrayBuffer()));
  }
  return {styles,geometry,glb,run};
})();
if(typeof importScripts==='function'&&typeof document==='undefined'){
  importScripts('./mesh.js','./motion.js','./kit.js');
  self.onmessage=async({data})=>{
    try{self.postMessage({value:await Atelier.run(data)})}
    catch(e){self.postMessage({error:e.message})}
  };
}
