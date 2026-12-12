// Bounded relaxation on the exposed grid edges. Each lattice vertex has a single
// displacement shared by all faces, including the seams between filament parts.
const Forms=(()=>{
  let level=0;
  function surface(m,N,kind){
    const L=N+1,T=L*L,V=T*L;
    const links=new Uint8Array(V),deltas=new Int8Array(3*V),normals=new Int8Array(3*V);
    const active=new Uint32Array(Math.min(V,m.faces.length*4)),steps=[1,-1,L,-L,T,-T];
    const shifts=corners.map(([x,y,z])=>x+L*y+T*z);
    let count=0;
    for(const f of m.faces){
      const base=f[0]+L*f[1]+T*f[2],dir=f[3],q=quads[dir];
      for(let j=0;j<4;j++){
        const v=q[j],k=base+shifts[v];
        if(!links[k])active[count++]=k;
        for(let a=0;a<3;a++)if(a!==(dir>>1))links[k]|=1<<(a*2+((v>>a)&1));
        normals[k*3+(dir>>1)]+=dir%2?-1:1;
      }
    }
    const next=new Int8Array(count*3),passes=kind===2?1:5;
    for(let pass=0;pass<passes;pass++){
      for(let j=0;j<count;j++){
        const k=active[j],bits=links[k];
        let x=0,y=0,z=0,d=0;
        for(let b=0;b<6;b++)if(bits&(1<<b)){
          const off=(k+steps[b])*3;
          x+=deltas[off]+(b===0?256:b===1?-256:0);
          y+=deltas[off+1]+(b===2?256:b===3?-256:0);
          z+=deltas[off+2]+(b===4?256:b===5?-256:0);d++;
        }
        // Lock the print bed. Limit displacement to preserve thin webs and cavities.
        const scale=k<T?0:Math.min((kind===2 ? .55 : .94)/d,94/(Math.hypot(x,y,z)||1));
        next[3*j]=Math.round(x*scale);next[3*j+1]=Math.round(y*scale);next[3*j+2]=Math.round(z*scale);
      }
      for(let j=0;j<count;j++){
        const off=active[j]*3;
        deltas[off]=next[3*j];deltas[off+1]=next[3*j+1];deltas[off+2]=next[3*j+2];
      }
    }
    // Average adjacent faces, then diffuse normals along the mesh, never across gaps.
    for(let pass=0;pass<(kind===2?1:4);pass++){
      for(let j=0;j<count;j++){
        const k=active[j],bits=links[k],off=k*3;
        let x=normals[off]*3,y=normals[off+1]*3,z=normals[off+2]*3;
        if(pass)for(let b=0;b<6;b++)if(bits&(1<<b)){
          const t=(k+steps[b])*3;x+=normals[t];y+=normals[t+1];z+=normals[t+2];
        }
        const scale=127/(Math.hypot(x,y,z)||1);
        next[3*j]=Math.round(x*scale);next[3*j+1]=Math.round(y*scale);next[3*j+2]=Math.round(z*scale);
      }
      for(let j=0;j<count;j++){
        const off=active[j]*3;
        normals[off]=next[3*j];normals[off+1]=next[3*j+1];normals[off+2]=next[3*j+2];
      }
    }
    return {deltas,normals};
  }
  function prepare(){
    const k=carving()?0:level;
    if(!model)return;
    if(model.form!==k){
      model.relief=k>1&&model.blocks?surface(model,n,k):null;
      model.form=k;
    }
    $('fineRes').value=n;$('fineValue').value=n;
    select('formMode',level);
    $('formInfo').hidden=level<2;
    $('formInfo').textContent=carving()?'彫り込み中は角丸加工を休止します。':'丸みは出力にも反映されます。一致率と印刷チェックは加工前の目安です。';
  }
  function canSample(v){
    if(src.every(s=>raster(s,v).some(Boolean)))return true;
    $('fineValue').value=$('fineRes').value=n;
    note('絵柄が消える面があるため、解像度を維持しました。線を太くするか、解像度を上げてください。');
    return false;
  }
  function init(){
    buttons('formMode',['ボクセル','フラット','角丸','スムーズ'],0,i=>{
      level=i;prepare();refreshGPU();schedule();Works.dirty();
    });
    $('realLook').onclick=()=>{
      if(!canSample(Math.max(96,n)))return;
      level=3;n=Math.max(96,n);
      $('engrave').checked=false;
      $('surface').value='1';$('surface').dispatchEvent(new Event('change'));
      select('res',resList.indexOf(n));generate();view(0,true);
      if(matchMedia('(max-width:50em)').matches)$('stage').scrollIntoView({block:'nearest'});
    };
    $('fineRes').oninput=e=>{$('fineValue').value=e.target.value};
    $('fineValue').onchange=$('fineRes').onchange=e=>{
      const v=clip(Math.round(+e.target.value||n),16,128);
      $('fineValue').value=$('fineRes').value=v;
      if(v!==n&&canSample(v)){n=v;select('res',resList.indexOf(n));generate()}
    };
  }
  return {surface,prepare,canSample,init,get level(){return level},restore(k){level=[0,1,2,3].includes(k)?k:0}};
})();
