// GIF89a writer. A shared, sampled palette keeps the sky and captions stable.
// Frames are encoded immediately, so long sequences need only one RGBA buffer.
function loopGIF(canvas,draw,count,delay){
  const {width:w,height:h}=canvas,g=canvas.getContext('2d');
  const chunks=[],hist=new Uint32Array(32768),map=new Int16Array(32768).fill(-1);
  const rgb=(p,i)=>(p[i]>>3)<<10|(p[i+1]>>3)<<5|p[i+2]>>3;
  let palette,previous,lastControl,bytes=0;
  function append(a){chunks.push(a);bytes+=a.length}
  function sample(i){
    draw(i/count);
    const p=g.getImageData(0,0,w,h).data;
    for(let j=0;j<p.length;j+=4)hist[rgb(p,j)]++;
  }
  function quantize(){
    const colors=[];
    for(let i=0;i<hist.length;i++)if(hist[i])
      colors.push([(i>>10)*8+4,(i>>5&31)*8+4,(i&31)*8+4,Math.sqrt(hist[i])]);
    function box(list){
      const low=[256,256,256],high=[0,0,0];let weight=0;
      for(const c of list){
        weight+=c[3];
        for(let k=0;k<3;k++){low[k]=Math.min(low[k],c[k]);high[k]=Math.max(high[k],c[k])}
      }
      const range=high.map((x,k)=>x-low[k]),span=Math.max(...range);
      return {list,weight,axis:range.indexOf(span),score:weight*span*span};
    }
    const boxes=[box(colors)];
    while(boxes.length<256){
      const best=boxes.reduce((a,b)=>a.score>b.score?a:b);
      if(!best.score)break;
      const {axis,list,weight}=best;
      list.sort((a,b)=>a[axis]-b[axis]);
      let cut=0,sum=0;
      while(sum<weight/2&&cut<list.length-1)sum+=list[cut++][3];
      boxes[boxes.indexOf(best)]=box(list.slice(0,cut));boxes.push(box(list.slice(cut)));
    }
    return boxes.map(({list,weight})=>[0,1,2].map(k=>
      Math.round(list.reduce((v,c)=>v+c[k]*c[3],0)/weight)));
  }
  function nearest(code){
    if(map[code]!==-1)return map[code];
    const r=(code>>10)*8+4,g=(code>>5&31)*8+4,b=(code&31)*8+4;
    let best=Infinity,index=0;
    for(let i=0;i<palette.length;i++){
      const c=palette[i],d=(r-c[0])**2+1.25*(g-c[1])**2+(b-c[2])**2;
      if(d<best){best=d;index=i}
    }
    return map[code]=index;
  }
  function begin(){
    palette=quantize();
    const table=new Uint8Array(768);table.set(palette.flat());
    append(Uint8Array.of(71,73,70,56,57,97,w,w>>8,h,h>>8,247,0,0));
    append(table);
    append(Uint8Array.of(33,255,11,78,69,84,83,67,65,80,69,50,46,48,3,1,0,0,0));
  }
  // Prefix code plus suffix byte is the dictionary key. GIF packs least significant bit first.
  const keys=new Int32Array(8192),values=new Uint16Array(8192);
  function compress(index,x0,y0,x1,y1){
    const out=new Uint8Array((x1-x0+1)*(y1-y0+1)*2+32);
    let size=9,next=258,bits=0,buffer=0,length=0,prefix=-1;
    function write(code){
      buffer|=code<<bits;bits+=size;
      while(bits>=8){out[length++]=buffer;buffer>>>=8;bits-=8}
      if(next===1<<size&&size<12)size++;
    }
    keys.fill(-1);write(256);
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const color=index[y*w+x];
      if(prefix<0){prefix=color;continue}
      const key=prefix*256+color;
      let slot=Math.imul(key,0x9e3779b1)>>>19;
      while(keys[slot]!==-1&&keys[slot]!==key)slot=(slot+1)&8191;
      if(keys[slot]===key){prefix=values[slot];continue}
      write(prefix);
      if(next<4096){keys[slot]=key;values[slot]=next++}
      else{write(256);keys.fill(-1);size=9;next=258}
      prefix=color;
    }
    write(prefix);write(257);if(bits)out[length++]=buffer;
    const packed=new Uint8Array(length+Math.ceil(length/255)+1);
    for(let i=0,j=0;i<length;i+=255){
      const n=Math.min(255,length-i);packed[j++]=n;packed.set(out.subarray(i,i+n),j);j+=n;
    }
    append(packed);
  }
  function frame(i){
    if(!palette)begin();
    draw(i/count);
    const p=g.getImageData(0,0,w,h).data,index=new Uint8Array(w*h);
    let x0=w,y0=h,x1=-1,y1=-1;
    for(let j=0;j<index.length;j++){
      const c=index[j]=nearest(rgb(p,j*4));
      if(previous&&previous[j]===c)continue;
      const x=j%w,y=j/w|0;
      if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;y1=y;
    }
    if(x1<0){
      const duration=lastControl[4]+256*lastControl[5]+delay;
      lastControl[4]=duration;lastControl[5]=duration>>8;return;
    }
    previous=index;
    const dx=x1-x0+1,dy=y1-y0+1;
    lastControl=Uint8Array.of(33,249,4,4,delay,delay>>8,0,0,44,x0,x0>>8,y0,y0>>8,dx,dx>>8,dy,dy>>8,0,8);
    append(lastControl);compress(index,x0,y0,x1,y1);
    if(bytes>16000000)throw Error('GIF size');
  }
  return {sample,frame,finish:()=>new Blob([...chunks,Uint8Array.of(59)],{type:'image/gif'})};
}
