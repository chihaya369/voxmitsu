// 入力画像、作例、編集ダイアログ
"use strict";


const $=x=>document.getElementById(x), names=["正面","右側面","上面"], hues=["#4767e9","#f48a41","#10aeae"],clip=(v,a,b)=>Math.min(b,Math.max(a,v));
const paths={share:'M15.5 7.5 8.5 11m7 5.5-7-3.5 M20.8 6a2.8 2.8 0 1 1-5.6 0 2.8 2.8 0 1 1 5.6 0 M8.8 12a2.8 2.8 0 1 1-5.6 0 2.8 2.8 0 1 1 5.6 0 M20.8 18a2.8 2.8 0 1 1-5.6 0 2.8 2.8 0 1 1 5.6 0',install:'M5 3h10v5m0 8v5H5Z M10 17h.1 M12 12h10m-5-5v10',menu:'M3 5h18M3 12h18M3 19h18',code:'M7 6l-6 6 6 6m10-12 6 6-6 6M14 3l-4 18',camera:'M3 7H7L9 4H15L17 7H21V20H3Z M16 13a4 4 0 1 0-8 0 4 4 0 1 0 8 0',spark:'M10 3 12 10 19 12 12 14 10 21 8 14 1 12 8 10zM19 2v6m-3-3h6',edit:'M4 16 17 3 21 7 8 20 3 21Z M14 6l4 4',help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2.2Q12 12 12 14M12 17v.1',folder:'M2 6q0-2 2-2h5l3 3h8q2 0 2 2v10H2z M2 10h20',save:'M4 3h13l4 4v14H3V3z M8 3v6h8V3M7 21v-8h10v8',export:'M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5',reset:'M3 11a9 9 0 1 1 2 7M3 4v7h7',check:'M12 2l9 4v6q-1 7-9 10Q4 19 3 12V6z M8 12l3 3 5-6',palette:'M12 2C0 2-2 19 10 22q4 0 3-4t4-3C25 16 23 2 12 2zM7 9h.2M11 6h.2M16 8h.2M6 14h.2',play:'M6 3v18l14-9z',pause:'M7 4v16M17 4v16',plus:'M5 12h14M12 5v14',minus:'M5 12h14',home:'M3 10l9-8 9 8v11H3zM9 21v-8h6v8',mouse:'M5 10q0-8 7-8t7 8v4q0 8-7 8t-7-8zM12 6v4',next:'M9 5l7 7-7 7',x:'M5 5l14 14M5 19 19 5',cube:'M12 2 22 7v11l-10 5-10-5V7zM2 7l10 5 10-5M12 12v11',alert:'M12 3 2 21h20z M12 10v4m0 3v.2'};
function icon(k){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'}
document.querySelectorAll('[data-i]').forEach(e=>e.insertAdjacentHTML('afterbegin',icon(e.dataset.i)));
function buttons(el,arr,sel,fn){$(el).replaceChildren(...arr.map((a,i)=>{let b=document.createElement('button');b.textContent=a;b.setAttribute("aria-pressed",String(sel===i));b.className=sel==i?'active':'';b.onclick=()=>fn(i);return b}))}
function select(el,i){[...$(el).children].forEach((b,j)=>{if(b.classList.contains("active")!==(i===j)){b.classList.toggle("active",i===j);b.setAttribute("aria-pressed",String(i===j))}})}
function canvas(n){let c=document.createElement('canvas');c.height=c.width=n;return c}
function modal(title,body){if(spin){stop();schedule()}$('box').classList.remove("materialDialog");$('box').innerHTML='<div class="between"><h2 id="boxTitle">'+title+'</h2><button class="square flat" title="閉じる" onclick="$(\'box\').close()">'+icon("x")+'</button></div>'+body;if(!$("box").open)$("box").showModal();$("box").scrollTop=0}
let toastTimer;function note(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3400)}

const defaults=()=>[{type:"kitten"},{type:"text",text:"猫",color:"#ffbb55",grad:true},{type:"text",text:"CAT",color:"#41e6be",grad:true}];
let src=defaults(),n=64,size=120,model=null,editing,draft;
const modeNames=["透明部分だけ除去","白い背景を除去","黒い背景を除去","暗い部分を単色化","明るい部分を単色化"];
// One drawing shared by the voxel input and the home-screen icon.
function kitten(c) {
  c.scale(6,6);
  c.lineJoin='round';
  c.lineCap='round';
  const ink='#422a36', white='#fff9e9', shadow='#f1d0ae', orange='#ffad4f', stripe='#db652b';
  function path(d,fill,stroke,width=2) {
    const p=new Path2D(d);
    if(fill){ c.fillStyle=fill; c.fill(p); }
    if(stroke){ c.strokeStyle=stroke; c.lineWidth=width; c.stroke(p); }
  }
  function dot(x,y,rx,ry,fill){
    c.beginPath(); c.ellipse(x,y,rx,ry,0,0,Math.PI*2); c.fillStyle=fill; c.fill();
  }
  function pair(fn) {
    for(let i=0;i<2;i++){
      c.save();
      if(i){ c.translate(100,0); c.scale(-1,1); }
      fn(i); c.restore();
    }
  }
  // A flat base below the paws keeps the silhouette in one piece.
  path('M16 93Q16 65 50 64Q84 65 84 93Q81 98 69 98H31Q19 98 16 93Z',shadow,ink,3);
  const face='M10 37Q7 15 13 5Q16 -1 33 15Q50 10 67 15Q84 -1 87 5Q93 15 90 37C107 62 93 82 50 82C7 82 -7 62 10 37Z';
  path(face,white);
  path('M10 37Q7 15 13 5Q16 -1 33 15Q50 10 67 15Q84 -1 87 5Q93 15 90 37Q94 43 95 49Q67 47 54 26Q50 19 46 26Q31 45 7 43Z',orange);
  path('M35 15L39 14Q39 29 35 28Q32 27 35 15M61 14L66 15Q69 26 65 28Q61 28 61 14',stripe);
  path('M3 55Q10 73 50 74Q90 73 97 55C96 73 80 82 50 82C20 82 4 73 3 55Z',shadow);
  path(face,null,ink,3.2);
  pair(()=>{
    path('M16 30Q14 19 17 11Q21 12 28 21Z','#ff8c84','#ae4c32',2);
    path('M18 29L18 16L25 21Z','#ffbcaa');
    path('M21 36L27 33',null,'#ae4c32',2.6);
    dot(19,60,7,4,'#ff9b8f');
    path('M5 52L12 54M5 61L11 60',null,ink,2.25);
  });
  for(const x of [31,69]){
    dot(x,48,9,10.8,ink);
    dot(x,50,7.1,7.3,'#ba6228');
    dot(x,46,7.8,8.2,'#281d30');
    dot(x-3,43.6,3.6,3.6,'#ffffff');
    dot(x+3.2,50.6,1.6,1.6,'#ffedb3');
  }
  path('M44 58Q50 57 56 58Q55 67 50 67Q45 67 44 58Z','#fc7c84',ink,2.2);
  path('M41.5 57Q45 61.5 50 56Q55 61.5 58.5 57',null,ink,2.5);
  path('M46 53Q50 51 54 53Q50 60 46 53Z',ink);
  path('M29 77Q50 84 71 77L68 87Q50 94 32 87Z','#42dbc9',ink,2.2);
  pair(()=>{
    path('M12 90C11 74 37 74 37 90Q37 98 29 98H20Q12 98 12 90Z',white,ink,3);
    path('M20 96L21 92M28 96L28 92',null,'#c88150',2);
  });
  path('M50 75L62 81V93L50 99L38 93V81Z',ink,ink,1);
  path('M50 77L60 82L50 87L40 82Z','#97eaff');
  path('M40 84L49 89V96L40 91Z','#5569ff');
  path('M60 84L51 89V96L60 91Z','#23d3b8');
}

// Earlier project files preserve their original mascots.
function kuro(c){
 c.scale(6,6);c.lineCap='round';c.lineJoin='round';
 const ink='#0e0c1a',fur='#212033',shine='#403b59',gold='#ffce4b',cream='#fff5cd',rose='#f699ae';
 function path(d,f,s,w=2){let p=new Path2D(d);if(f){c.fillStyle=f;c.fill(p)}if(s){c.lineWidth=w;c.strokeStyle=s;c.stroke(p)}return p}
 function e(x,y,a,b,f){c.beginPath();c.ellipse(x,y,a,b,0,0,Math.PI*2);c.fillStyle=f;c.fill()}
 function star(x,y,r,f){let p='';for(let i=0;i<10;i++){let a=i*Math.PI/5-Math.PI/2,b=i%2?r*.52:r;p+=(i?'L':'M')+(x+Math.cos(a)*b)+' '+(y+Math.sin(a)*b)}path(p+'Z',f)}
 function both(fn){for(let i=0;i<2;i++){c.save();if(i){c.translate(100,0);c.scale(-1,1)}fn(i);c.restore()}}
 path('M17 94 Q18 66 50 64 Q82 66 83 94 Q80 98 67 98 H33 Q20 98 17 94Z',fur,ink,3);
 let outline='M9 38 Q4 18 9 4 Q12 -2 32 17 Q50 12 68 17 Q88 -2 91 4 Q96 18 91 38 C107 61 94 83 50 83 C6 83 -7 61 9 38Z';
 c.save();c.clip(path(outline,fur));
 path('M4 49 Q9 32 16 28 Q34 9 60 18 Q24 18 4 49Z',shine);
 path('M2 53 Q12 75 50 75 Q88 75 98 53 V89H2Z','#171526');
 both(()=>{
 path('M13 32 Q10 19 13 9 Q17 10 27 21Z',ink,ink,2);
 path('M14 29 Q13 18 15 13 Q19 15 24 21Z',rose);
 path('M19 31 Q22 26 30 24',null,shine,2.6);
 path('M16 60L4 57 M15 66L4 68',null,'#a6a0c3',1.9);
 e(23,63,6.3,2.9,'#c97595');
 e(31,46,13.8,14.3,ink);e(31,46.7,11.7,12.2,'#ff982b');e(31,48.6,11,10.25,gold);
 e(31,50.5,9,7.1,'#ffec8b');e(31.6,45.6,7.65,10.2,'#100f1e')
 });
 c.restore();path(outline,null,ink,3.2);
 for(let x of [31.6,68.4]){e(x-3.5,40.6,3.75,3.75,'white');e(x+3.6,49.3,1.7,1.7,cream)}
 path('M44 21 C40 33 56 33 57 23 C61 34 43 39 41 28 Q40 24 44 21Z',gold);
 path('M46 55 Q50 53 54 55 Q50 61 46 55Z',rose);
 path('M50 58V60 M43 61 Q46 66 50 60 Q54 66 57 61',null,'#ffe2db',2.15);
 path('M29 78 Q50 85 71 78 L69 85 Q50 92 31 85Z','#35d0b7',ink,1.9);
 both(()=>{
 path('M12 91 C11 76 34 73 37 90 Q39 98 29 98 H20 Q12 98 12 91Z','#302d45',ink,3);
 path('M16 87Q21 81 28 83',null,'#514b6c',2.4);
 path('M20 96L21 91 M28 96L28 91',null,'#100f1e',2.3)
 });
 star(50,89,11.3,ink);star(50,89,9.3,gold);e(48.7,88.5,1.8,1.8,cream)
}

function neko(c){
 c.scale(6,6);let ink="#29243a",white="#fff4dd";
 function line(p,f,st,w=2){let v=new Path2D(p);if(f){c.fillStyle=f;c.fill(v)}if(st){c.lineWidth=w;c.strokeStyle=st;c.stroke(v)}return v}
 function oval(x,y,a,b,f){c.fillStyle=f;c.beginPath();c.ellipse(x,y,a,b,0,0,Math.PI*2);c.fill()}
 c.lineCap="round";c.lineJoin="round";
 line("M24 79 Q50 94 76 79 L71 89 Q50 99 29 89Z","#ef4844",ink,3);
 let head="M10 42 Q7 26 12 6 Q14 0 35 18 Q50 15 65 18 Q85 0 88 6 Q93 26 90 42 Q103 62 87 77 C70 94 30 94 13 77 Q-3 62 10 42Z";
 c.save();c.clip(line(head,white));
 line("M0 0H49 Q47 38 4 52H0Z","#ff9931");line("M55 0H100V51 Q60 49 55 0Z","#383249");
 line("M21 13L23 28 29 16M32 14L34 26 40 16","#de6626");c.restore();line(head,null,ink,3.8);
 for(let u of [0,1]){c.save();if(u){c.translate(100,0);c.scale(-1,1)}
 line("M16 31Q15 23 17 13L29 23Z","#ff9490",ink,2.5);
 oval(21,67,8,3.6,"#ffaba0");oval(32,52,9.8,12,ink);oval(32,55,7,7.8,"#32cfcb");oval(32,50,6.8,8,ink);oval(29,46,3.7,3.7,"#fff");oval(36,54,1.7,1.7,"white");
 line("M22 38L27 36 M3 59L14 61 M3 70L14 67",null,ink,2.6);c.restore()}
 line("M44 65 Q50 69 56 65 Q57 76 50 76 Q43 76 44 65","#fa7979",ink,2.3);
 line("M40 63 Q44 69 50 63 Q56 69 60 63 M50 63V60",null,ink,2.4);
 line("M46 58 Q50 56 54 58L50 62Z",ink,ink,1);
 oval(50,91,8.7,8.7,ink);oval(50,91,6,6,"#ffcb40");line("M44 90H56M50 94V99",null,ink,2);oval(50,94,2,2,ink)
}
// Only committed, immutable source snapshots are cached. Drafts change in place.
const sourceCache=new WeakMap();
function raster(s,N){
 if(s===draft||!src.includes(s))return rasterInput(s,N);
 let sizes=sourceCache.get(s);
 if(!sizes){sizes=new Map();sourceCache.set(s,sizes)}
 if(!sizes.has(N))sizes.set(N,rasterInput(s,N));
 return sizes.get(N);
}
function rasterInput(s,N){
 let c=canvas(600),g=c.getContext("2d",{willReadFrequently:true});
 if(s.type==="kitten")kitten(g);else if(s.type=="kuro")kuro(g);else if(s.type=="cat")neko(g);
 else if(s.type==="text"&&s.letter)Letters.compose(s,c);
 else if(s.type=="text"){
 let t=s.text.trim();g.font='900 150px "Arial Black","BIZ UDGothic","Meiryo",sans-serif';let m=g.measureText(t);
 let w=m.actualBoundingBoxRight+m.actualBoundingBoxLeft,h=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
 if(!w||!h)return new Uint32Array(N*N);
 g.scale(552/(w+6),552/(h+6));g.translate(m.actualBoundingBoxLeft+(w+6)*.043,m.actualBoundingBoxAscent+(h+6)*.043);
 g.lineWidth=/^[\x20-\x7E]*$/.test(t)?2:5;g.lineJoin="round";g.strokeText(t,0,0);g.fillText(t,0,0)
 }else if(s.image){let im=s.image,k=600/Math.max(im.width,im.height);g.drawImage(im,0,0,im.width*k,im.height*k)}
 let p=g.getImageData(0,0,600,600),d=p.data,x0=600,y0=600,x1=-1,y1=-1;
 for(let i=0;i<360000;i++){let j=i*4;if(d[j+3]<75) {d[j+3]=0;continue}
 if(s.type=='image'){let v=(d[j]*3+d[j+1]*6+d[j+2])/10;
 if((s.mode==1&&Math.min(d[j],d[j+1],d[j+2])>=s.level)||(s.mode==2&&Math.max(d[j],d[j+1],d[j+2])<=s.level)||(s.mode==3&&v>s.level)||(s.mode==4&&v<s.level)){d[j+3]=0;continue}}
 let x=i%600,y=i/600|0;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
 let out=new Uint32Array(N*N);if(x1<x0)return out;g.resetTransform();g.putImageData(p,0,0);let a=canvas(N),b=a.getContext("2d");let w=x1-x0+1,h=y1-y0+1,fx=N,fy=N;
 if(s.type=='image'&&!s.stretch||s.type==='text'&&s.letter?.keep){fx=Math.round(N*w/Math.max(w,h));fy=Math.round(N*h/Math.max(w,h))}
 b.imageSmoothingQuality='high';b.drawImage(c,x0,y0,w,h,Math.floor((N-fx)/2),Math.floor((N-fy)/2),fx,fy);
 let q=b.getImageData(0,0,N,N).data;
 for(let i=0;i<N*N;i++){let j=i*4;if(q[j+3]<102)continue;
 let v=q[j]*65536+q[j+1]*256+q[j+2];
 if(s.type=='text'&&!s.letter||s.type=='image'&&s.mode>=3){v=parseInt(s.color.slice(1),16);if(s.type=='text'&&s.grad){let f=(i/N|0)/(N-1),end=s.text==='CAT'&&s.color==="#20dddb"?0x2588fa:s.color==="#41e6be"?0x4964eb:s.color==="#ffbb55"?0xe44482:0xff522e;
 v=[16,8,0].reduce((r,k)=>r+(Math.round((v>>k&255)*(1-f)+(end>>k&255)*f)<<k),0)}}
 out[i]=0x1000000+v}
 return out
}
function paint(c,arr,N=n){c.width=c.height=N;let g=c.getContext('2d'),im=g.createImageData(N,N);for(let i=0;i<arr.length;i++){let v=arr[i];if(!v)continue;im.data.set([v>>16&255,v>>8&255,v&255,255],i*4)}g.putImageData(im,0,0)}
function sourceUI(){
 names.forEach((a,i)=>{let b=document.createElement('button');b.className='source';b.setAttribute("aria-label",a+"のモチーフを編集");b.style.setProperty('--c',hues[i]);b.innerHTML='<canvas id="src'+i+'"></canvas><span><b><i class="dot"></i>'+a+'</b><small id="name'+i+'"></small></span>'+icon('edit');b.onclick=()=>edit(i);drop(b,file=>{edit(i,"image");loadImage(file)});$('sources').append(b);
 let r=document.createElement('button');r.className="result";r.setAttribute("aria-label",a+"から見る");r.style.setProperty("--c",hues[i]);r.innerHTML='<canvas id="res'+i+'"></canvas><span><i class="dot"></i>'+a+'<strong id="score'+i+'">—</strong><div class="bar"><div id="bar'+i+'"></div></div></span>';r.onclick=()=>view(i+1,true);$('cards').append(r)})
}
function drop(b,fn){b.ondragover=e=>{e.preventDefault();b.classList.add('drag')};b.ondragleave=()=>b.classList.remove('drag');b.ondrop=e=>{e.preventDefault();b.classList.remove('drag');if(e.dataTransfer.files[0])fn(e.dataTransfer.files[0])}}
function edit(i,type){editing=i;draft={text:VoxLang.examples[i],color:hues[i],mode:1,level:235,stretch:true,...src[i]};if(type)draft.type=type;editUI()}
function editUI(){
 let s=draft,t=s.type;
 modal(names[editing]+"のモチーフ",'<div class="group" id="modes"></div><canvas id="editPreview"></canvas><div id="settings"></div><div id="editErr" class="warn sub"></div><div class="end"><button onclick="$(\'box\').close()">キャンセル</button><button class="primary" id="apply">適用する</button></div>');
 const modes=["image","text","kitten","kuro","cat"];
 buttons("modes",["画像","文字","茶白猫","黒猫","三毛猫"],modes.indexOf(t),i=>{s.type=modes[i];editUI()});
 for(let i=2;i<modes.length;i++){
   const thumb=canvas(48);
   thumb.setAttribute("aria-hidden","true");
   paint(thumb,raster({type:modes[i]},48),48);
   $("modes").children[i].prepend(thumb);
 }
 $("modes").insertAdjacentHTML("afterend",'<button id="drawNew" class="wide">手描きでつくる</button>');
 function decorate(paint){
   letterStudio(editing,s,im=>{
     if(im){
       draft={...s,...im};
       if(im.type==='image'||!im.ink)delete draft.ink;
       if(im.type==='image'||!im.cut)delete draft.cut;
       if(im.type==='image'){delete draft.glyph;delete draft.letter;draft.text=''}
     }
     editUI()
   },paint)
 }
 $("drawNew").onclick=()=>decorate(true);
 let body=$("settings");
 if(t=="image"){
 body.innerHTML='<div class="drop" id="drop"><button class="mini" id="pick">画像を選択</button><p id="imgName"></p>PNG・JPEG・WebP をドロップ</div><div class="field"><select class="wide" id="mode"></select></div><div id="threshold"><label>しきい値　<span id="val"></span></label><input id="level" type="range" min="0" max="255"></div><label class="between check">枠いっぱいに伸縮<input id="stretch" type="checkbox"></label>';
 $("drop").onclick=()=>$('upload').click();drop($("drop"),loadImage);$("imgName").toggleAttribute("data-user-file",!!s.userFile);$("imgName").textContent=s.name||"透明背景の画像がおすすめです";
 modeNames.forEach((m,i)=>$("mode").add(new Option(m,i)));$("mode").value=s.mode;$("mode").onchange=e=>{s.mode=+e.target.value;s.level=[128,235,20,128,128][s.mode];editUI()};
 $("threshold").hidden=!s.mode;$('level').value=s.level;$('val').textContent=s.level;$('level').oninput=e=>{$('val').textContent=s.level=+e.target.value;preview()};$("stretch").checked=!!s.stretch;$("stretch").onchange=e=>{s.stretch=e.target.checked;preview()}
 }else if(t=="text"){
 body.innerHTML='<input class="wide" id="txt" maxlength="12" placeholder="文字を入力"><button id="styleText" class="wide">文字デコ</button><p>太めの文字を正方形に収めます。1〜3文字がおすすめです。</p><label class="between check">グラデーション<input type="checkbox" id="grad"></label>';
 $("styleText").onclick=()=>decorate(false);$("txt").value=s.text;$("txt").oninput=e=>{s.text=e.target.value;delete s.glyph;preview()};$('grad').checked=!!s.grad;$('grad').onchange=e=>{s.grad=e.target.checked;delete s.glyph;preview()}
 }
 if(t=="text"||t=="image"&&s.mode>=3){body.insertAdjacentHTML("beforeend",'<label class="between check">色<input type="color" id="color"></label>');$("color").value=s.color;$("color").oninput=e=>{s.color=e.target.value;delete s.glyph;s.grad=false;if($("grad"))$("grad").checked=false;preview()}}
 $("apply").onclick=()=>{src[editing]={...s};$("box").close();generate();view(editing+1,true)};preview()
}
let pendingImage=null;
function preview(){
 const a=raster(draft,n),waiting=pendingImage?.source===draft&&draft.type==='image';
 paint($("editPreview"),a);
 $('apply').disabled=waiting||!a.some(Boolean);
 $('editErr').textContent=waiting?'画像を読み込み中…':$('apply').disabled?'模様がありません。画像・しきい値・文字を確認してください。':'';
}
function decode(url){return new Promise((ok,no)=>{let im=new Image();im.onload=()=>ok(im);im.onerror=no;im.src=url})}
async function loadImage(file){
 const s=draft,url=URL.createObjectURL(file),job=pendingImage={source:s};
 const current=()=>pendingImage===job&&s===draft&&$('box').open&&$('editErr')&&s.type==='image';
 try{
 $('apply').disabled=true;$('editErr').textContent='画像を読み込み中…';
 if(!/^image\/(png|jpeg|jpg|webp|heic|heif)$/i.test(file.type)||file.size>32e6)throw Error();
 const im=await decode(url);
 if(!current())return;
 const k=Math.min(1,1024/Math.max(im.width,im.height)),c=canvas(Math.max(1,Math.round(im.width*k)));
 c.height=Math.max(1,Math.round(im.height*k));c.getContext("2d").drawImage(im,0,0,c.width,c.height);
 const next={...s,image:c,name:file.name,userFile:true,level:235,mode:c.getContext('2d').getImageData(0,0,1,1).data[3]<128?0:1};
 if(next.mode&&!rasterInput(next,n).some(Boolean))next.mode=0;
 Object.assign(s,next);pendingImage=null;editUI();
 }catch{
   if(current()){pendingImage=null;preview();$('editErr').textContent='画像を読み込めません。32 MB 以下の PNG・JPEG・WebP をお試しください。'}
 }finally{if(pendingImage===job)pendingImage=null;URL.revokeObjectURL(url)}
}
$('upload').onchange=e=>{let f=e.target.files[0];if(f)loadImage(f);e.target.value=""};
