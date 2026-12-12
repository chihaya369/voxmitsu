// VoxMitsu • volume colouring. This module runs in a worker or directly on file://.
"use strict";
const Filaments = (() => {
  const hex = value => '#' + (value & 0xffffff).toString(16).toUpperCase().padStart(6,'0');
  const rgb = s => parseInt(s.slice(1),16);
  const linear = Array.from({length:256},(_,i)=>{
    let c=i/255;
    return c<=.04045 ? c/12.92 : ((c+.055)/1.055)**2.4;
  });
  function lab(v) {
    const r=linear[v>>16&255],g=linear[v>>8&255],b=linear[v&255];
    const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b);
    const m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b);
    const s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
    return [.2104542553*l+.793617785*m-.0040720468*s,
      1.9779984951*l-2.428592205*m+.4505937099*s,
      .0259040371*l+.7827717662*m-.808675766*s];
  }
  const dist = (a,b) => (a[0]-b[0])**2+2*(a[1]-b[1])**2+2*(a[2]-b[2])**2;
  // Deterministic weighted k-means in OKLab. Locked spools never move.
  function palette(hist,locks) {
    const points=Array.from(hist,([v,w])=>({v,w,p:lab(v),best:Infinity}));
    const colors=locks.map(c=>c?rgb(c):null);
    function add(v){
      const p=lab(v);
      for(const q of points)q.best=Math.min(q.best,dist(p,q.p));
    }
    for(const v of colors)if(v!==null)add(v);
    for(let i=0;i<colors.length;i++)if(colors[i]===null){
      let best=-1,pick=points[0];
      for(const q of points){
        const score=isFinite(q.best)?q.best*Math.sqrt(q.w):q.w;
        if(score>best){best=score;pick=q}
      }
      colors[i]=pick.v;add(pick.v);
    }
    const centers=colors.map(lab);
    for(let pass=0;pass<8;pass++){
      const sums=centers.map(()=>[0,0,0,0]);
      for(const q of points){
        let k=0,e=Infinity;
        for(let j=0;j<centers.length;j++){
          const d=dist(centers[j],q.p);
          if(d<e){e=d;k=j}
        }
        q.k=k;const a=sums[k];
        for(let t=0;t<3;t++)a[t]+=q.w*q.p[t];
        a[3]+=q.w;
      }
      for(let i=0;i<centers.length;i++)if(!locks[i]&&sums[i][3]){
        for(let j=0;j<3;j++)centers[i][j]=sums[i][j]/sums[i][3];
      }
    }
    // Use a real input swatch nearest each centroid to avoid out-of-gamut colours.
    const best=centers.map(()=>Infinity);
    for(const q of points)if(!locks[q.k]){
      const d=dist(centers[q.k],q.p);
      if(d<best[q.k]){best[q.k]=d;colors[q.k]=q.v}
    }
    return colors;
  }

  // An interface at a grid vertex must have no alternating edge quadrants
  // and no opposite, isolated material (or air) corners.
  const valid=Uint8Array.from({length:256},(_,m)=>{
    if([129,66,36,24,126,189,219,231].includes(m))return 0;
    for(const axis of [1,2,4]){
      const a=axis===1?2:1,b=axis===4?2:4;
      for(const i of [0,axis]){
        const bit=t=>(m>>(i+t))&1;
        if(bit(0)===bit(a+b)&&bit(a)===bit(b)&&bit(a)!==bit(0))return 0;
      }
    }
    return 1;
  });
  function assign(grid,step,goals,base,count) {
    const jumps=[0,1,step,step+1,step*step,step*step+1,step*step+step,step*step+step+1];
    const masks=Array.from({length:count+1},()=>new Uint8Array(grid.length));
    const cells=new Uint8Array(grid.length);
    for(let i=0;i<grid.length;i++)if(grid[i]){
      cells[i]=base;
      for(let k=0;k<8;k++)masks[base][i+jumps[k]]|=1<<k;
    }
    if(masks[base].some(v=>!valid[v]))throw Error('外形に点・辺だけの接触があります。自動接続をオンにするか、解像度を変えてください。');
    // Repaint only when both the donor and recipient remain closed solids.
    let pending=goals.filter(g=>g.spool!==base);
    const needed=new Uint8Array(grid.length);
    for(const g of goals)needed[g.i]=1;
    function flip(i,s){
      for(let k=0;k<8;k++){
        const j=i+jumps[k],f=1<<k;
        masks[base][j]^=f;masks[s][j]^=f;
      }
    }
    function safePatch(ids,s){
      for(const i of ids)flip(i,s);
      for(const i of ids)for(const d of jumps){
        const j=i+d;
        if(!valid[masks[base][j]]||!valid[masks[s][j]]){
          for(const u of ids)flip(u,s);
          return false;
        }
      }
      for(const i of ids)cells[i]=s;
      return true;
    }
    for(let pass=0;pass<16&&pending.length;pass++){
      const next=[];
      for(const g of pending){
        const i=g.i,old=masks[base],dest=masks[g.spool];
        let safe=true;
        for(let k=0;k<8;k++){
          const j=i+jumps[k],f=1<<k;
          if(!valid[old[j]^f]||!valid[dest[j]|f]){safe=false;break}
        }
        if(!safe){
          if(pass>=2){
            // Grow a short rib into hidden material if the outermost cell
            // alone would create a pinched interface.
            const adj=[step,-1,1,-step];
            if(!g.limited)adj.push(-step*step,step*step);
            for(const d of adj){
              const j=i+d;
              if(cells[j]!==base||needed[j])continue;
              if(safePatch([i,j],g.spool)){safe=true;break}
              if(pass<3)continue;
              for(const e of adj){
                if(e===-d||cells[j+e]!==base||needed[j+e])continue;
                if(safePatch([i,j,j+e],g.spool)){safe=true;break}
              }
              if(safe)break;
            }
          }
          if(!safe)next.push(g);
          continue;
        }
        cells[i]=g.spool;
        for(let k=0;k<8;k++){
          const j=i+jumps[k],f=1<<k;
          old[j]^=f;dest[j]|=f;
        }
      }
      if(pass>=3&&next.length===pending.length)break;
      pending=next.reverse();
    }
    return {cells,protectedCells:pending.length};
  }

  // First hit along -Y (front), +X (right), +Z (top). All rays use the same cells.
  function plan({grid,N,origin,dim,maps,prefs}) {
    const L=N+2,P=L*L,S=N*N;
    const rays=maps.map(()=>new Uint32Array(S));
    for(let z=0;z<N;z++)for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      const i=x+1+(y+1)*L+(z+1)*P;
      if(!grid[i])continue;
      const row=(N-1-z)*N;
      if(!rays[0][row+x])rays[0][row+x]=i;
      rays[1][row+y]=i;rays[2][(N-1-y)*N+x]=i;
    }
    const hist=new Map(),targets=new Map();
    for(let k=0;k<3;k++){
      const weight=prefs.priority===k?4:1;
      for(let j=0;j<S;j++){
        const i=rays[k][j],v=maps[k][j]&0xffffff;
        if(!i||!maps[k][j])continue;
        hist.set(v,(hist.get(v)||0)+Math.sqrt(weight));
        if(!targets.has(i))targets.set(i,{i,p:[0,0,0],w:0,z:Math.floor(i/P)-1-origin[2]});
        const t=targets.get(i),p=lab(v);
        for(let b=0;b<3;b++)t.p[b]+=p[b]*weight;
        t.w+=weight;
      }
    }
    if(!hist.size)throw Error('配色できる面がありません。モチーフを変更してください。');
    const colors=palette(hist,prefs.locks),pal=colors.map(lab),K=colors.length;
    const votes=new Float64Array(K),rows=Array.from({length:dim[2]},()=>[]);
    let collisions=0;
    const goals=Array.from(targets.values());
    for(const g of goals){
      g.p=g.p.map(n=>n/g.w);
      g.error=pal.map(p=>dist(p,g.p));
      g.spool=g.error.indexOf(Math.min(...g.error))+1;
      votes[g.spool-1]+=g.w;
      rows[g.z].push(g);
    }
    goals.sort((a,b)=>b.w-a.w);
    const base=votes.indexOf(Math.max(...votes))+1;
    const full=assign(grid,L,goals,base,K);
    function countMasks(cells){
      const masks=new Uint32Array(dim[2]);
      for(let i=0;i<cells.length;i++)if(cells[i])masks[Math.floor(i/P)-1-origin[2]]|=1<<(cells[i]-1);
      return masks;
    }
    const before=countMasks(full.cells);
    let result=full;
    if(prefs.budget!==0&&prefs.budget<K){
      // Greedy facility selection per Z band, including the core. Prefer
      // existing spools on ties to limit churn between adjacent bands.
      const adaptive=prefs.budget===-1;
      let last=0;
      for(const row of rows){
        if(!row.length)continue;
        let mask=1<<(base-1);
        const totalWeight=row.reduce((s,g)=>s+g.w,0);
        const ideal=row.reduce((s,g)=>s+g.w*g.error[g.spool-1],0);
        for(const g of row){g.spool=base;g.limited=true}
        for(let round=1;round<(adaptive?K:prefs.budget);round++){
          if(adaptive){
            const current=row.reduce((s,g)=>s+g.w*g.error[g.spool-1],0);
            if(current-ideal<=totalWeight*.0025)break;
          }
          let id=-1,high=0;
          for(let k=0;k<K;k++)if(!(mask&(1<<k))){
            let gain=0;
            for(const g of row)gain+=g.w*Math.max(0,g.error[g.spool-1]-g.error[k]);
            gain*=last&(1<<k)?1.03:1;
            if(gain>high){id=k;high=gain}
          }
          if(id<0)break;
          mask|=1<<id;
          for(const g of row)if(g.error[id]<g.error[g.spool-1])g.spool=id+1;
        }
        last=mask;
      }
      result=assign(grid,L,goals,base,K);
      if(adaptive){
        const count=a=>a.reduce((s,m)=>{while(m){s++;m&=m-1}return s},0);
        if(count(countMasks(result.cells))>=count(before))result=full;
      }
    }
    const {cells,protectedCells}=result,after=countMasks(cells);
    const counts=new Uint32Array(K);
    for(const value of cells)if(value)counts[value-1]++;
    const actual=rays.map(arr=>arr.map(i=>i?0x1000000+colors[cells[i]-1]:0));
    const errors=maps.map((arr,k)=>{
      let err=0,seen=0;
      for(let j=0;j<S;j++)if(arr[j]&&rays[k][j]){
        err+=Math.sqrt(dist(lab(arr[j]),pal[cells[rays[k][j]]-1]));seen++;
      }
      return seen?100*err/seen:0;
    });
    const wanted=new Uint8Array(cells.length);
    for(let k=0;k<3;k++)for(let j=0;j<S;j++){
      const i=rays[k][j];if(!i||!maps[k][j])continue;
      const p=lab(maps[k][j]),d=pal.map(v=>dist(v,p)),id=1+d.indexOf(Math.min(...d));
      if(wanted[i]&&wanted[i]!==id&&wanted[i]!==255){collisions++;wanted[i]=255}
      if(!wanted[i])wanted[i]=id;
    }
    return {cells,colors,counts,actual,errors,before,after,base,protectedCells,collisions,
      origin,dim,N,first:origin[0]+1+(origin[1]+1)*L+(origin[2]+1)*P};
  }
  function changes(masks,pitch,layer){
    // Sample the material set at the midpoint of each physical layer.
    const total=Math.ceil(masks.length*pitch/layer-1e-8);
    let changes=0,last=0,multi=0;
    for(let i=0;i<total;i++){
      let mask=masks[Math.min(masks.length-1,Math.floor((i+.5)*layer/pitch))];
      if(!mask)continue;
      if(last&&!(mask&last))changes++;
      if(mask&(mask-1))multi++;
      last=mask;
      while(mask&(mask-1)){changes++;mask&=mask-1}
    }
    return {changes,multi,total};
  }
  const corners3=Array.from({length:8},(_,i)=>[i&1,(i>>1)&1,i>>2]);
  const faces3=[[1,3,7,5],[0,4,6,2],[2,6,7,3],[0,1,5,4],[4,5,7,6],[0,2,3,1]];
  function boundaries(plan) {
    const {cells,N,first,dim,colors}=plan;
    const L=N+2,P=L*L,steps=[1,-1,L,-L,P,-P];
    const lists=colors.map(()=>[]);
    let total=0;
    for(let z=0;z<dim[2];z++)for(let y=0;y<dim[1];y++)for(let x=0;x<dim[0];x++){
      const i=first+x+y*L+z*P,v=cells[i];
      if(!v)continue;
      for(let d=0;d<6;d++)if(cells[i+steps[d]]!==v){
        if(++total>1000000)throw Error('色の境界が多すぎます。分割数を下げてください。');
        lists[v-1].push((x<<17)|(y<<10)|(z<<3)|d);
      }
    }
    return lists;
  }
  function partMesh(list,N,mm,offset,deltas) {
    const L=N+1,lookup=new Uint32Array(L**3),indices=new Uint32Array(list.length*4),verts=[];
    let j=0;
    for(const code of list){
      const x=code>>17,y=code>>10&127,z=code>>3&127;
      for(const p of faces3[code&7]){
        const a=corners3[p],X=x+a[0],Y=y+a[1],Z=z+a[2],k=X+L*(Y+L*Z);
        if(!lookup[k]){
          lookup[k]=1+verts.length/3;
          if(deltas)verts.push((X+deltas[3*k]/256)*mm,(Y+deltas[3*k+1]/256)*mm,(Z+deltas[3*k+2]/256)*mm);
          else verts.push(X*mm,(Y+(offset?offset[k]:0))*mm,Z*mm);
        }
        indices[j++]=lookup[k]-1;
      }
    }
    return {verts,indices};
  }
  function binarySTL({verts:v,indices:q}) {
    const out=new Uint8Array(84+25*q.length),b=new DataView(out.buffer);
    b.setUint32(80,q.length/2,true);
    let pos=84;
    function emit(value){b.setFloat32(pos,value,true);pos+=4}
    for(let i=0;i<q.length;i+=4)for(let k=1;k<=2;k++){
      const a=3*q[i],u=3*q[i+k],w=3*q[i+k+1];
      const x=v[u]-v[a],y=v[u+1]-v[a+1],z=v[u+2]-v[a+2];
      const X=v[w]-v[a],Y=v[w+1]-v[a+1],Z=v[w+2]-v[a+2];
      const nx=y*Z-z*Y,ny=z*X-x*Z,nz=x*Y-y*X,d=Math.hypot(nx,ny,nz);
      if(!d)throw Error('面積ゼロの三角形が見つかりました。');
      emit(nx/d);emit(ny/d);emit(nz/d);
      for(const p of [a,u,w]){emit(v[p]);emit(v[p+1]);emit(v[p+2])}
      pos+=2;
    }
    return out;
  }
  function pack({plan:p,size,offset,deltas,format,layer,prefs,lang}) {
    const mm=size/Math.max(...p.dim),lists=boundaries(p);
    const active=p.colors.map((c,i)=>({i,color:hex(c),name:'F'+String(i+1).padStart(2,'0')+'_'+hex(c).slice(1),blocks:p.counts[i]})).filter(s=>s.blocks);
    if(!active.length)throw Error('空のモデルです。');
    const info={format:'VoxMitsu 3',unit:'mm',cellSize:mm,dimensions:p.dim,spools:active,core:p.base,settings:prefs,
      estimate:changes(p.after,mm,layer),protectedCells:p.protectedCells,conflicts:p.collisions};
    const report=new TextEncoder().encode(JSON.stringify(info,null,2));
    if(format==='stls'){
      const files=active.map(s=>[s.name+'.stl',binarySTL(partMesh(lists[s.i],p.N,mm,offset,deltas))]);
      const note={
        'zh-Hans':'将所有 STL 一起导入为同一模型的多个零件，保留共同原点。请勿单独移动或贴底。按 F 编号分配耗材，打印前检查支撑与切片。',
        'zh-Hant':'將所有 STL 一起匯入為同一模型的多個零件，保留共同原點。請勿個別移動或貼底。依 F 編號指派線材，列印前確認支撐與切片。',
        ko:'모든 STL을 한 모델의 여러 부품으로 함께 불러오세요. 공통 원점을 유지하고 부품을 개별적으로 옮기거나 바닥에 맞추지 마세요. F 번호에 맞춰 필라멘트를 지정하고 출력 전 서포트와 슬라이스를 확인하세요.'
      }[lang];
      files.push(['VoxMitsu.json',report],['README.txt',new TextEncoder().encode(
        'VoxMitsu • mm\r\n'+(note?note+'\r\n':'')+'全STLを同時に1モデルの複数パーツとして読み込み、個別に移動・接地せずに同じ原点を保ちます。F番号ごとに実機のフィラメントを指定してください。\r\nImport all STLs together as parts of one object. Keep the common origin. Assign tools by F number. Check supports and slicing before printing.\r\n'+active.map(s=>s.name+'  '+s.color).join('\r\n'))]);
      return zip(files).slice(0,undefined,'application/zip');
    }
    const xml='<?xml version="1.0" encoding="UTF-8"?>',chunks=[],encoder=new TextEncoder();
    let s=xml+'<model unit="millimeter" xml:lang="ja-JP" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Application">VoxMitsu Studio 3</metadata><resources><basematerials id="1">';
    function flush(){chunks.push(encoder.encode(s));s=''}
    for(const a of active)s+='<base name="'+a.name+'" displaycolor="'+a.color+'"/>';
    s+='</basematerials>';
    for(const [id,spool] of active.entries()){
      const {indices:q,verts:v}=partMesh(lists[spool.i],p.N,mm,offset,deltas);
      s+='<object id="'+(id+2)+'" type="model" pid="1" pindex="'+id+'" name="'+spool.name+'"><mesh><vertices>';
      for(let i=0;i<v.length;i+=3){
        s+='<vertex x="'+ +v[i].toFixed(6)+'" y="'+ +v[i+1].toFixed(6)+'" z="'+ +v[i+2].toFixed(6)+'"/>';
        if(s.length>262144)flush();
      }
      s+='</vertices><triangles>';
      for(let i=0;i<q.length;i+=4){
        for(let k=1;k<=2;k++)s+='<triangle v1="'+q[i]+'" v2="'+q[i+k]+'" v3="'+q[i+k+1]+'"/>';
        if(s.length>262144)flush();
      }
      s+='</triangles></mesh></object>';
    }
    const id=active.length+2;
    s+='<object id="'+id+'" type="model" name="VoxMitsu"><components>';
    for(let i=0;i<active.length;i++)s+='<component objectid="'+(2+i)+'"/>';
    s+='</components></object></resources><build><item objectid="'+id+'"/></build></model>';flush();
    const data=new Uint8Array(chunks.reduce((n,b)=>n+b.length,0));
    let at=0;for(const b of chunks){data.set(b,at);at+=b.length}
    return zip([
      ['[Content_Types].xml',xml+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/><Default Extension="json" ContentType="application/json"/></Types>'],
      ['_rels/.rels',xml+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'],
      ['3D/3dmodel.model',data],['Metadata/VoxMitsu.json',report]
    ]);
  }
  return {hex,plan,changes,pack,boundaries,partMesh};
})();
if(typeof importScripts==='function'&&typeof document==='undefined'){
  importScripts('./mesh.js');
  self.onmessage=({data})=>{
    try {self.postMessage({result:Filaments[data.method](data.args)})}
    catch(e){self.postMessage({error:e.message})}
  };
}
