// 表示設定、造形候補比較、彫り込みと減色
"use strict";

const resList=[32,48,64,80,96];
let lastBuild=null;
function generate(){
 let maps=src.map(s=>raster(s,n));maps.forEach((a,i)=>{paint($("src"+i),a);let s=src[i];$("name"+i).toggleAttribute("data-user-file",s.type==="image"&&!!s.userFile);$("name"+i).textContent=s.type==="kitten"?"茶白猫 ・ 作例":s.type==="kuro"?"黒猫":s.type==="cat"?"三毛猫":s.type=='text'?"文字 ・ "+s.text:s.name});
 const mask=[n,$('join').checked,$('tune').checked,$('feet').checked].join('/');
 if(lastBuild&&lastBuild.mask===mask&&maps.every((map,i)=>map===lastBuild.maps[i])){
   model.projs=lastBuild.projs.map(a=>a.slice());
   model.faces.forEach((f,i)=>{f[4]=lastBuild.rgb[i]});
 }else{
 model=build(maps,n,$('join').checked,$('tune').checked,$('feet').checked,["kitten","kuro"].includes(src[0].type)?1.5:1);
 lastBuild={maps,mask,projs:model.projs.map(a=>a.slice()),rgb:Uint32Array.from(model.faces,f=>f[4])};
 }
 decorate();let error=!model.blocks?"共通する部分がありません。太い文字や余白の少ない画像を選んでください。":model.ambiguous?"点・辺だけで接する箇所があります。自動接続を有効にするか解像度を変えてください。":"";
 $("err").hidden=!error;$("err").textContent=error;$("export").disabled=!!error;$("qaBtn").disabled=!model.blocks;
 model.projs.forEach((a,i)=>{paint($('res'+i),a);$('score'+i).textContent=model.scores[i].toFixed(1)+'%';$('bar'+i).style.width=model.scores[i]+'%'});
 scaleUI();printLab.refresh();schedule()
}
function scaleUI(){
 Works.dirty();
 renderDepth();let m=model;$("width").value=size;$("size").value=size;
 $("pitch").textContent=m.blocks?(size/m.max).toFixed(2)+" mm / 個":"—";
 $("stats").innerHTML=icon("cube")+"<strong>"+m.blocks.toLocaleString("ja")+"</strong> 個 <i></i>"+(m.blocks?dims()+" mm":"—");
 let warn=m.margin<=0||m.parts!=1||m.ambiguous||size/m.max<1||!m.blocks;
 $("status").className="flat mini status "+(warn?'warn':'ok');$("status").innerHTML=icon(warn?"alert":"check")+(!m.blocks?"モデルなし":m.ambiguous?"接触箇所あり":m.parts>1?m.parts+" パーツに分離":m.margin<=0?"転倒に注意":size/m.max<1?"細部に注意":"1パーツに接続済み")
}
function dims(){return model.dim.map((d,i)=>+((d-(i===1?(model.frontTrim||0):0))*size/model.max).toFixed(2)).join(" × ")}
function sync(){setLook(0);select("res",resList.indexOf(n));generate();view(1,true)}
function resetAll(){if(!confirm(VoxLang.t("現在の入力を作例に戻しますか？")))return;src=defaults();n=64;size=120;restoreOptions({});$('feet').checked=false;$("join").checked=$("tune").checked=true;sync()}
$('size').onchange=e=>{size=clip(Math.round(+e.target.value||size),20,500);scaleUI()};$('width').oninput=e=>{size=+e.target.value;scaleUI()};$('feet').onchange=$('join').onchange=$('tune').onchange=generate;

// Quads with outward winding, shared by rendering and all file formats.
const corners=Array.from({length:8},(_,i)=>[i&1,(i>>1)&1,i>>2]),quads=[[1,3,7,5],[0,4,6,2],[2,6,7,3],[0,1,5,4],[4,5,7,6],[0,2,3,1]];
let yaw=.31,pitch=.21,zoom=1,spin=false,mono=false,dragging=null,frame=0,last=0;
let mode=0,limit=0,burst=0,engine=null,sky=$("sky"),gpu=$("gpu"),sparkStart=0;
const carving=()=>$('engrave').checked,limits=[0,4,8,16,32];
function initStudio(){
 buttons("panes",["モチーフ","造形","仕上げ"],0,pane);
 buttons("limits",["原色",4,8,16,32],0,i=>{limit=limits[i];select('limits',i);generate()});
 buttons("looks",["カラー","白磁","影絵"],0,setLook);
 $('strength').oninput=()=>{renderDepth();setLook(1);carveModel();refreshGPU();schedule()};
 $('engrave').onchange=()=>{setLook(carving()?1:0);view(1,true);carveModel();renderDepth();refreshGPU();schedule()};
 try{engine=startGL()}catch(e){console.warn(e.message)}
 gpu.onwebglcontextlost=e=>{e.preventDefault();engine=null;gpu.hidden=true;schedule()};
 gpu.onwebglcontextrestored=()=>{try{engine=startGL();refreshGPU();schedule()}catch{}};
 pane(0);paintSky()
}
function pane(i){
 select('panes',i);['motifs','build','finish'].forEach((id,j)=>$(id).classList.toggle('shown',i==j));
 if(matchMedia('(max-width:760px)').matches)document.querySelector('aside').scrollTop=0
}
function restoreOptions(o){
 Forms.restore(o.form);
 printLab.restore(o.filaments);digital.restore(o.digital);
 limit=limits.includes(o.limit)?o.limit:0;select("limits",limits.indexOf(limit));
 $('engrave').checked=!!o.engrave;$('strength').value=Number.isFinite(o.strength)?clip(o.strength,10,75):55
}
function setLook(i){
 mode=i;mono=i===1;select("looks",i);$("stage").classList.toggle("shadow",i===2);
 $("hint").textContent=i===2?"ドラッグで光の向きを変更":i===1?"白磁の陰影プレビュー":"ドラッグで回転 ・ ホイールで拡大";schedule()
}
function renderDepth(){
 $("cutBox").hidden=!carving();
 if(model?.max>0)$("cutDepth").textContent="最大 "+(size/model.max* +$('strength').value/100).toFixed(2)+" mm"
}
function normal(v,i,j,k){
 let u=3*i,a=3*j,b=3*k,x=v[a]-v[u],y=v[a+1]-v[u+1],z=v[a+2]-v[u+2],p=v[b]-v[u],q=v[b+1]-v[u+1],r=v[b+2]-v[u+2];
 let l=y*r-z*q,m=z*p-x*r,h=x*q-y*p,t=Math.hypot(l,m,h)||1;return [l/t,m/t,h/t]
}
function stability(points,com){
 if(!points.length)return 0;
 points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 function half(ps){let q=[];for(let u of ps){while(q.length>=2&&cross(q.at(-2),q.at(-1),u)<=0)q.pop();q.push(u)}q.pop();return q}
 let poly=half(points).concat(half(points.reverse())),margin=Infinity;
 for(let i=0;i<poly.length;i++){let a=poly[i],b=poly[(i+1)%poly.length];margin=Math.min(margin,cross(a,b,com)/(Math.hypot(a[0]-b[0],a[1]-b[1])||1))}
 return margin
}
let compareWorker,compareRequest=0;
function compareModel(m,N,adjust,feet,cost){
 const local=()=>build(m,N,true,adjust,feet,cost);
 if(!window.Worker||location.protocol==='file:')return local();
 return new Promise(resolve=>{
   try{
     const w=compareWorker??=new Worker('./compare.js');
     const id=++compareRequest;
     w.onmessage=e=>{if(e.data.id===id)resolve(e.data)};
     w.onerror=e=>{e.preventDefault();w.terminate();compareWorker=null;resolve(local())};
     w.postMessage({id,m,N,adjust,feet,cost});
   }catch{resolve(local())}
 });
}
async function optimize(){
 modal("造形候補を比較",'<p>5段階の解像度で補正の有無を試し、輪郭の一致率・細い部分・下向き面・接地を比較します。自動接続はオン、脚は現在の設定で計算します。</p><progress id="compare" max="10" value="0"></progress><p id="finding"></p><div id="rank"></div><p class="sub">一致率は3面の平均です。形状からの目安で、印刷の成功率ではありません。</p>');
 const box=$('compare'),stats=[],feet=$("feet").checked;
 for(let N of resList){
 let m=src.map(s=>raster(s,N));
 if(m.some(a=>!a.some(Boolean))){box.value+=2;continue}
 for(let adjust of [false,true]){
 if(!box.isConnected||!$('box').open)return;
 $('finding').textContent=N+' 分割を計算中…';await new Promise(r=>setTimeout(r,30));
 if(!box.isConnected||!$('box').open)return;
 const cost=["kitten","kuro"].includes(src[0].type)?1.5:1;
 let x=await compareModel(m,N,adjust,feet,cost);
 if(!box.isConnected||!$('box').open)return;
 box.value++;
 if(x.ambiguous||!x.blocks||x.parts!==1)continue;
 let avg=x.scores.reduce((s,v)=>s+v,0)/3,pitch=size/x.max;
 let grade=avg*.65+Math.min(...x.scores)*.35-10*x.down/x.blocks-85*x.thin/x.blocks-(x.margin<=0?20:0)-Math.max(0,1.4-pitch)*4;
 stats.push({N,avg,grade,pitch,adjust,thin:x.thin,down:x.down,margin:x.margin})
 }}
 let top=stats.sort((a,b)=>b.grade-a.grade).filter((r,i,a)=>a.findIndex(z=>z.N===r.N)===i);
 $('finding').textContent=top.length?'各解像度で評価が高かった方を表示します。選ぶと反映されます。':'接続できる形状が見つかりません。余白を減らすか、太い文字でお試しください。';
 $('rank').replaceChildren(...top.map((r,i)=>{
 let b=document.createElement("button");b.className=i?'':'pick';b.innerHTML='<span>'+(i?'':'おすすめ　')+r.N+' 分割<small>補正'+(r.adjust?'あり':'なし')+' ・ '+r.pitch.toFixed(2)+' mm / 個</small></span><b>'+r.avg.toFixed(2)+'%<small>'+(r.margin<=0?'転倒に注意':'細い部分 '+r.thin+' 個')+'</small></b>';
 b.onclick=()=>{n=r.N;$('join').checked=true;$('tune').checked=r.adjust;select('res',resList.indexOf(n));$('box').close();generate();note(n+' 分割で再生成しました')};return b
 }))
}

function printStats(){
 let p=size/model.max;return [["支持面の端までの重心余裕",(model.margin*p).toFixed(1)+" mm"],["中実体積の目安",Math.round(model.blocks*p**3/1000)+" cm³"],["判定条件","均一密度・彫り込み前"]]
}
function carveModel(){
 Forms.prepare();Works.dirty();
 model.frontTrim=0;model.offset=null;if(!carving()||!model.blocks)return;
 let L=n+1,sum=new Float32Array(L**3),num=new Uint8Array(L**3),amp=+$("strength").value/100;
 for(let [x,y,z,d,c] of model.faces)if(d===3){
 if(model.unpainted)c=model.unpainted.get(x+n*(y+n*z))??c;
 let level=clip((225-((c>>16)*.3+(c>>8&255)*.6+(c&255)*.1))/190,0,1);
 for(let j of quads[3]){let p=corners[j],id=x+p[0]+L*(y+L*(z+p[2]));sum[id]+=level;num[id]++}}
 for(let i=0;i<sum.length;i++)if(num[i])sum[i]=amp*sum[i]/num[i];
 model.offset=sum;let trim=1;for(let f of model.faces)if(f[3]===3&&f[1]===0)for(let j of quads[3])trim=Math.min(trim,inset(f[0]+corners[j][0],0,f[2]+corners[j][2]));model.frontTrim=trim;
 for(let f of model.faces)if(f[3]===3){
 let [x,y,z]=f,s=inset(x,y,z),b=inset(x+1,y,z),t=inset(x,y,z+1),u=inset(x+1,y,z+1);
 f[5]=clip(.97+(s-u)*.9+(t-b)*.22,.25,1.09)
 }
}
function inset(x,y,z){return model.offset?model.offset[x+(n+1)*(y+(n+1)*z)]:0}
function reducePalette(hist,k){
 const rgb=v=>[v>>16,v>>8&255,v&255],pack=a=>(Math.round(a[0])<<16)|(Math.round(a[1])<<8)|Math.round(a[2]);
 let entries=Array.from(hist,([v,w])=>({v,w,r:rgb(v),err:1e9,g:0}));
 let seeds=[entries.reduce((a,b)=>a.w>b.w?a:b).r];
 function assign(from){
 let worst=-1,choice;
 for(let e of entries){if(!from)e.err=1e9;
 for(let j=from;j<seeds.length;j++){let a=e.r,b=seeds[j],d=(a[0]-b[0])**2+1.3*(a[1]-b[1])**2+(a[2]-b[2])**2;
 if(d<e.err){e.err=d;e.g=j}}
 let v=e.err*Math.pow(e.w,.42);if(v>worst){worst=v;choice=e.r}}
 return choice}
 while(seeds.length<k)seeds.push(assign(seeds.length-1));
 for(let round=0;round<5;round++){assign(0);let sums=seeds.map(()=>[0,0,0,0]);for(let {r,g,w} of entries){let s=sums[g];for(let t=0;t<3;t++)s[t]+=r[t]*w;s[3]+=w}
 seeds=sums.map((s,i)=>s[3]?[s[0]/s[3],s[1]/s[3],s[2]/s[3]]:seeds[i])}
 assign(0);return new Map(entries.map(e=>[e.v,pack(seeds[e.g])]))
}
function decorate(){
 model.unpainted=new Map();for(const [x,y,z,d,c] of model.faces)if(d===3)model.unpainted.set(x+n*(y+n*z),c);
 carveModel();
 let hist=new Map();for(let f of model.faces)hist.set(f[4],(hist.get(f[4])||0)+1);
 if(limit&&hist.size>limit){
 let map=reducePalette(hist,limit);hist.clear();for(let f of model.faces){f[4]=map.get(f[4]);hist.set(f[4],1)}
 for(let a of model.projs)for(let i=0;i<a.length;i++)if(a[i])a[i]=0x1000000+(map.get(a[i]&0xffffff)??(a[i]&0xffffff))
 }
 $('colors').textContent=hist.size.toLocaleString()+" 色";let palette=Array.from(hist.keys());$('swatches').replaceChildren(...palette.slice(0,32).map(v=>{let e=document.createElement('i');e.style.background=e.title='#'+v.toString(16).padStart(6,'0');return e}));
 $('swatches').hidden=!limit;refreshGPU()
}
