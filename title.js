// The opening sculpture is built from three original drawings with the same
// silhouette intersection and repair pass as the editable studio model.
(()=>{
'use strict';
const root=$('showcase'),area=$('showOrbit'),sky=$('stardust'),halo=$('showGlow'),surface=$('showGL'),soft=$('showCPU');
const context=sky.getContext('2d'),blur=halo.getContext('2d');
const pi=Math.PI,turn=2*pi,rand=(()=>{let seed=752;return()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)})();
function artwork(){
  return ['蝶','ハート','星'].map((name,i)=>{
    const image=canvas(600),g=image.getContext('2d');
    g.scale(6,6);
    const fill=(d,col)=>{const path=new Path2D(d);g.fillStyle=col;g.fill(path);return path};
    function gradient(a,b,c,d,...cols){
      const v=g.createLinearGradient(a,b,c,d);cols.forEach((t,j)=>v.addColorStop(j/(cols.length-1),t));return v;
    }
    function dot(x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,turn);g.fill()}
    if(!i){
      for(let side=0;side<2;side++){
        g.save();if(side){g.translate(100,0);g.scale(-1,1)}
        fill('M49 48 Q39 19 9 6 Q1 2 3 16 Q4 40 21 52 C1 59 14 88 26 88 L23 97 Q32 94 36 86 Q49 79 50 56Z',
          gradient(8,6,37,92,'#1be9f7','#205fce','#4a30ca','#f59bff'));
        fill('M47 49 Q33 20 9 12 Q13 24 47 49',gradient(9,12,47,48,'#ebffff','#04e5df','#4079ff'));
        fill('M45 50 Q24 33 10 26 Q12 38 22 44Z',gradient(12,30,40,48,'#71ffeb','#13c7ff','#4848de'));
        fill('M45 53 L19 45 Q24 54 32 54Z','#85fffa');
        fill('M46 55 Q33 56 17 61 Q14 72 21 77Z',gradient(21,62,29,79,'#5483fc','#96dbff','#b16dff'));
        fill('M46 58 L24 81 Q43 87 46 58','#cf93ff');
        fill('M45 58 L32 78 Q38 77 45 58','#733cf3');
        for(const [x,y,r] of [[7,13,2.3],[7.8,22,1.6],[13,41,1.4],[21,57,1.8],[17.8,73,2],[26,84,1.7],[31,25,1.8]])dot(x,y,r,'#bfffff');
        g.beginPath();g.moveTo(50,44);g.quadraticCurveTo(49,33,41,27);g.lineWidth=2.4;g.strokeStyle='#5beff0';g.stroke();dot(41,27,2.2,'#c7fffa');
        g.restore()
      }
      fill('M50 36 Q58 40 52 72L50 78 48 72Q42 40 50 36','#514ae3');
      // The centre jewel carries the upper lobes of the heart when viewed sideways.
      fill('M50 5 52 14 57 16 52 18 51 40 49 40 48 18 43 16 48 14Z','#75ecff');
      dot(50,7,2.4,'#cefffc');dot(50,41,3.7,'#abfaff');
    }else if(i===1){
      const border=fill('M50 95 10 54 Q-7 31 13 12 Q32 -3 50 16 Q69 -3 87 12 Q106 31 90 54Z',gradient(0,6,65,91,'#ffce95','#ff6479','#e81d73','#9441ea'));
      g.clip(border);
      fill('M0 5H100L50 16 31 35 8 29Z','#ff999d');
      fill('M0 29 31 35 50 95 9 55Z','#ff4076');
      fill('M31 35 50 16 72 34 50 62Z','#ff6375');
      fill('M31 35 50 62 50 95Z','#ef2777');
      fill('M50 62 72 34 96 28 50 95Z','#cf1a69');
      fill('M50 16 91 2 72 34Z','#ff81a9');
      fill('M12 26 Q20 10 32 14 L27 22Z','#ffe3da');
    }else{
      const points=Array.from({length:10},(_,k)=>{let a=k*pi/5,r=k%2?25:50;return[50+r*Math.sin(a),51-r*Math.cos(a)]});
      const shade=['#ffec96','#ffd060','#ff9e34','#ffca41','#ff882e','#ffe776','#ffba28','#fff2a4','#ffbf30','#fff7ce'];
      fill('M'+points.join('L')+'Z','#ffc15c');
      points.forEach((p,j)=>fill('M50 51L'+p+'L'+points[(j+1)%10]+'Z',shade[j]));
    }
    return {type:'image',image,name,color:hues[i],level:235,mode:0,stretch:true};
  })
}
const sources=artwork();
const prefers=matchMedia('(prefers-reduced-motion: reduce)');
const poses=[[0,0],[pi/2,0],[0,pi/2]];
const themes=[[58,174,254],[255,69,144],[255,165,52]];
const buttons=[...$('showAngles').children];
let playing=!prefers.matches,visible=false,raf=0,prev=0,elapsed=0,age=0,which=0,aim=null,hold=0,drag=null,vx=0,vy=0,shake=-10;
let yawT=.55,pitchT=.26,W,H,CX,CY,diam,r=1,sculpt,glDraw,dirty=true,scaleLimit=1.65,slows=0;
const stars=Array.from({length:610},()=>[rand(),rand(),rand(),rand()*turn]);
const wisps=Array.from({length:86},()=>[rand()*turn,rand(),rand(),rand()]);
function measure(){
  if(!visible)return;
  const b=root.getBoundingClientRect(),a=area.getBoundingClientRect();
  W=b.width;H=b.height;CX=a.x-b.x+a.width/2;CY=a.y-b.y+a.height*.49;
  diam=Math.max(1,Math.min(a.width,a.height));
  r=Math.min(scaleLimit,devicePixelRatio||1,1700/Math.max(W,H));
  for(const c of [sky,surface,soft,halo]){
    const f=c===halo?.19:r;
    c.width=Math.max(1,Math.round((c===sky?W:a.width)*f));c.height=Math.max(1,Math.round((c===sky?H:a.height)*f));
  }
  context.setTransform(r,0,0,r,0,0);dirty=true;wake();
}
function backdrop(t,glint){
  const g=context;
  g.clearRect(0,0,W,H);
  for(const [u,v,s,p] of stars){
    const x=u*W,y=v*H+Math.sin(t*.33+p)*s*4;
    const alpha=(.22+.18*Math.sin(p+t*.86)+.5*s*s)*(.35+.65*u);
    g.globalAlpha=alpha;g.fillStyle=p>4?'#a4e8ff':'#e7e4ff';
    const k=.65+s**5*1.65;g.fillRect(x,y,k,k);
    if(s>.973){g.globalAlpha*=.52;g.fillRect(x-3,y+.6,8,1);g.fillRect(x+.6,y-3,1,8)}
  }
  g.globalAlpha=1;g.save();g.translate(CX,CY);
  const tint=themes[which].join(',');
  const fade=g.createRadialGradient(0,0,0,0,0,.73*diam);
  fade.addColorStop(0,'rgba('+tint+',.30)');fade.addColorStop(.55,'rgba('+tint+',.08)');fade.addColorStop(1,'rgba('+tint+',0)');
  g.fillStyle=fade;g.fillRect(-diam,-diam,2*diam,2*diam);
  g.globalCompositeOperation='lighter';
  for(let j=0;j<3;j++){
    g.save();g.rotate([-.42,.34,-.92][j]+.11*Math.sin(t*.45+j)+.11*Math.sin(yawT));
    const R=diam*[.68,.6,.54][j],h=R*(.34+.14*j+.065*Math.sin(.5*t+j)),angle=t*(.48+j*.12)+2.17*j;
    g.beginPath();g.ellipse(0,0,R,h,0,0,turn);
    g.strokeStyle=['#61e2ff3a','#a186ff4a','#62b5fc23'][j];g.lineWidth=1;
    if(j===2)g.setLineDash([1,6]);g.stroke();g.setLineDash([]);
    const color=['122,232,255','182,147,255',tint][j];
    const x=R*Math.cos(angle),y=h*Math.sin(angle);
    for(let k=0;k<16;k++){
      g.beginPath();g.ellipse(0,0,R,h,0,angle-.055*(k+1),angle-.055*k+.003);
      g.strokeStyle='rgba('+color+','+(.6*(1-k/16)**2)+')';g.lineWidth=1.6;g.stroke();
    }
    const spark=g.createRadialGradient(x,y,0,x,y,15);
    spark.addColorStop(0,'white');spark.addColorStop(.21,'rgba('+color+',.8)');spark.addColorStop(1,'rgba('+color+',0)');
    g.fillStyle=spark;g.fillRect(x-16,y-16,32,32);
    g.restore();
  }
  for(const [a,b,c,d] of wisps){
    const th=a+t*(c-.4)*.19,rad=diam*(.34+.28*b+.13*glint),x=rad*Math.cos(th),y=rad*.78*Math.sin(th),w=diam*(.002+.012*c**6);
    g.globalAlpha=.25+d*.53;g.fillStyle=c>.56?'rgb('+tint+')':'#9ccfff';
    g.save();g.translate(x,y);g.rotate(a+.45*t);g.fillRect(-w,-w,w*2,w*2);
    g.fillStyle='#ffffff88';g.fillRect(-w,-w,w*2,w*.45);g.restore();
  }
  g.restore();
}

// Draw the exposed voxel faces as instances. The six faces of a voxel share a
// seed so the sculpture breaks into coherent fragments during a burst.
function renderer(){
 const gl=surface.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
 if(!gl)return null;
 const vertex=`#version 300 es
 precision highp float;
 layout(location=0) in vec4 cell;
 layout(location=1) in vec3 tint;
 uniform vec3 extent;
 uniform vec2 camera;
 uniform vec2 scale;
 uniform float spread;
 uniform float time;
 out vec2 uv;
 flat out vec3 color;
 flat out float spark;
 const ivec4 faces[6]=ivec4[6](ivec4(1,3,7,5),ivec4(0,4,6,2),ivec4(2,6,7,3),ivec4(0,1,5,4),ivec4(4,5,7,6),ivec4(0,2,3,1));
 const int tri[6]=int[6](0,1,2,0,2,3);
 float hash3(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
 mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
 void main(){
   int j=tri[gl_VertexID],k=faces[int(cell.w)][j];
   uv=vec2(j==1||j==2?1.:0.,j>=2?1.:0.);
   vec3 local=vec3(k&1,(k>>1)&1,k>>2)-.5;
   vec3 center=cell.xyz+.5-extent*.5;
   vec3 seed=vec3(hash3(cell.xyz+7.),hash3(cell.zxy+3.),hash3(cell.yzx+2.));
   float f=spread*(.4+.6*seed.y);
   local.yz=rot(f*7.)*local.yz;
   local.xy=rot(f*10.)*local.xy;
   vec3 p=center+extent*f*(seed-.5)*2.;
   p.xy=rot(f*4.5)*p.xy;
   p+=local*(1.-.83*spread);
   p.xy=rot(-camera.x)*p.xy;
   p.yz=rot(camera.y)*p.yz;
   gl_Position=vec4(p.xz*scale,p.y/192.,1.);
   float wave=sin((center.x+center.z*.72)*.16-time*2.4+seed.x*.42);
   spark=pow(max(0.,wave),18.)*(.24+.76*seed.y);
   float bright=.80+.21*seed.x+.15*p.z/extent.z-.28*p.y/extent.y;
   color=tint*bright+spark*vec3(.21,.26,.31)+spread*vec3(.16,.29,.42);
 }`;
 const pixel=`#version 300 es
 precision highp float;
 in vec2 uv;
 flat in vec3 color;
 flat in float spark;
 out vec4 result;
 void main(){
   vec2 dist=min(uv,1.-uv)/max(vec2(.0001),fwidth(uv));
   float edge=min(dist.x,dist.y);
   float grid=smoothstep(.0,.85,edge);
   float highlight=(1.-smoothstep(.0,.76,edge))*max(uv.y,1.-uv.x);
   vec3 c=color*(.72+.28*grid)+highlight*(.17+spark*.38);
   result=vec4(c,1.);
 }`;
 const program=gl.createProgram();
 for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,pixel]]){
   const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);
   if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
   gl.attachShader(program,sh);gl.deleteShader(sh);
 }
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);gl.enable(gl.CULL_FACE);gl.enable(gl.DEPTH_TEST);
 const buffer=gl.createBuffer(),data=new Uint8Array(sculpt.faces.length*8);let off=0;
 for(const [x,y,z,d,c] of sculpt.faces){
   data[off++]=x;data[off++]=y;data[off++]=z;data[off++]=d;data[off++]=c>>16;data[off++]=c>>8;data[off++]=c;off++;
 }
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
 for(const i of [0,1]){
   gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i?3:4,gl.UNSIGNED_BYTE,!!i,8,i*4);gl.vertexAttribDivisor(i,1);
 }
 const loc=k=>gl.getUniformLocation(program,k),cam=loc('camera'),scale=loc('scale'),spread=loc('spread'),time=loc('time');
 gl.uniform3fv(loc('extent'),sculpt.dim);
 return (t,s,k)=>{
   const w=surface.width,h=surface.height;
   gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.uniform2f(cam,yawT,pitchT);gl.uniform2f(scale,2*k/w,2*k/h);
   gl.uniform1f(spread,s);gl.uniform1f(time,t);
   gl.drawArraysInstanced(gl.TRIANGLES,0,6,sculpt.faces.length);
 }
}
// Canvas fallback uses the same geometry, including drag and automatic turns.
let points;
function software(t,s,k){
 const g=soft.getContext('2d'),w=soft.width,h=soft.height;
 if(!points){
   const seen=new Set();points=[];
   for(const [x,y,z,d] of sculpt.faces){
     const id=x+128*y+16384*z;
     if(seen.has(id))continue;
     seen.add(id);
     const [a,b,c]=sculpt.origin,X=a+x,Y=b+y,Z=c+z,N=sculpt.maps[0].length**.5;
     const colors=[(N-1-Z)*N+X,(N-1-Z)*N+Y,(N-1-Y)*N+X].map((index,i)=>'#'+((sculpt.maps[i][index]||0x7c83ec)&0xffffff).toString(16).padStart(6,'0'));
     points.push([x+.5-sculpt.dim[0]/2,y+.5-sculpt.dim[1]/2,z+.5-sculpt.dim[2]/2,colors,rand(),rand(),rand()]);
   }
 }
 const cy=Math.cos(yawT),sy=Math.sin(yawT),cp=Math.cos(pitchT),sp=Math.sin(pitchT);
 const l=[Math.abs(cy*cp),Math.abs(sy*cp),Math.abs(sp)],face=l.indexOf(Math.max(...l)),d=k*(1.2-s*.91);
 g.clearRect(0,0,w,h);
 const projected=points.map(([x,y,z,cols,u,v,b])=>{
   let depth=y*cy-x*sy;
   return [w/2+k*(x*cy+y*sy+(u-.5)*s*48),h/2-k*(depth*sp+z*cp+(v-.5)*s*48),depth*cp-z*sp,cols[face],b];
 });
 projected.sort((a,b)=>b[2]-a[2]);
 for(const [x,y,z,col,b] of projected){
   g.globalAlpha=.89+b*.11;g.fillStyle=col;g.fillRect(x-d*.5,y-d*.5,d,d);
 }
 g.globalAlpha=1;
}
function initModel(){
 const N=typeof WebGL2RenderingContext==='undefined'?32:48;
 sculpt=build(sources.map(o=>rasterInput(o,N)),N,true,false,false);
 try{glDraw=renderer()}catch(e){console.warn(e.message)}
 surface.hidden=!glDraw;soft.hidden=!!glDraw;
}
function paint(t,s){
 const extent=Math.max(Math.abs(Math.sin(yawT))+Math.abs(Math.cos(yawT)),Math.abs(Math.sin(pitchT))+Math.abs(Math.cos(pitchT)));
 const unit=diam*r*(.81-.14*(extent-1)-.18*s)/sculpt.max;
 backdrop(t,s);
 (glDraw||software)(t,s,unit);
 if(dirty||!playing||t-lastGlow>=.045||t<lastGlow){
   blur.clearRect(0,0,halo.width,halo.height);blur.drawImage(glDraw?surface:soft,0,0,halo.width,halo.height);
   lastGlow=t;
 }
 dirty=false;
}
let lastGlow=-1;

function focusView(i){
  which=i;
  buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
  root.style.setProperty('--halo',themes[i].join(','));
}
const closer=(a,b)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a));
function turnTo(i,seconds){
  focusView(i);
  aim={yaw:yawT,pitch:pitchT,x:closer(yawT,poses[i][0]),y:closer(pitchT,poses[i][1]),start:elapsed,seconds};
  hold=0;vx=vy=0;dirty=true;wake();
}
function setPlay(on){
  playing=on;
  const b=$('showPause'),msg=on?'自動回転を止める':'自動回転する';
  b.title=msg;b.setAttribute('aria-label',msg);
  b.innerHTML=icon(on?'pause':'play');
  if(!on){aim=null;vx=vy=0;shake=-10}
  else{hold=0;turnTo(which,.7)}
  dirty=true;wake();
}
function wake(){if(!raf&&visible&&!document.hidden)raf=requestAnimationFrame(frameTitle)}
function frameTitle(now){
  raf=0;
  if(!visible||document.hidden)return;
  const delta=prev?now-prev:16;
  if(prev&&!dirty&&delta<(glDraw?(W<700?24:15):51)){wake();return}
  if(playing&&delta>57&&delta<250&&scaleLimit>1)slows++;
  if(slows>10){slows=0;scaleLimit=Math.max(1,scaleLimit-.35);measure()}
  const dt=Math.min(.055,delta/1000);prev=now;elapsed+=dt;
  if(playing)age+=dt;
  const moving=!!aim||Math.abs(vx)+Math.abs(vy)>.03;
  if(!drag){
    if(aim){
      const u=aim.seconds?Math.min(1,(elapsed-aim.start)/aim.seconds):1,f=u*u*u*(10+u*(6*u-15));
      yawT=aim.yaw+(aim.x-aim.yaw)*f+(aim.dx||0)*u*aim.seconds*(1-u)**5;
      pitchT=aim.pitch+(aim.y-aim.pitch)*f+(aim.dy||0)*u*aim.seconds*(1-u)**5+(playing?.21:0)*Math.sin(pi*f);
      if(u===1)aim=null;
    }else if(moving){
      yawT+=vx*dt;pitchT+=vy*dt;vx*=Math.exp(-5*dt);vy*=Math.exp(-5*dt);
    }else if(playing){
      hold+=dt;
      if(hold>2.55)turnTo((which+1)%3,1.6);
      else{
        const wave=Math.sin(pi*Math.max(0,hold-.72)/1.83)**2;
        yawT=closer(yawT,poses[which][0])+wave*.115*Math.cos(age*1.44);
        pitchT=closer(pitchT,poses[which][1])+wave*.076;
      }
    }
  }
  const u=elapsed-shake;
  const burstT=Pet.scatter(u);
  const scatter=Math.max(burstT,playing?Math.max(0,1-age/1.28)**2:0);
  paint(age,scatter);
  if(playing||moving||burstT>0||u===0)wake();else prev=0;
}
function show(){
  root.hidden=false;document.body.classList.add('inShow');window.scrollTo(0,0);
  visible=true;prev=age=elapsed=hold=0;shake=-10;drag=aim=null;vx=vy=0;
  if(!sculpt)initModel();
  focusView(0);yawT=playing?.62:0;pitchT=playing?.32:0;
  measure();
  if(playing)turnTo(0,1.25);
}
function leave(){
  Pet.cancel();
  visible=false;root.hidden=true;document.body.classList.remove('inShow');
  cancelAnimationFrame(raf);raf=0;drag=null;window.scrollTo(0,0);
  $('showAgain').focus({preventScroll:true});
}
function release(e){
  if(!drag||drag.id!==e.pointerId)return;
  const tap=Pet.end(e);
  drag=null;
  if(tap==='star'&&!prefers.matches){shake=elapsed}
  if(prefers.matches||tap){vx=vy=0}
  if(playing){
    const target=which,fromY=yawT,fromP=pitchT;
    if(tap)turnTo(target,1.4);
    else{
      const arc=1.45;
      const endX=closer(fromY+vx*.15,poses[target][0]),endY=closer(fromP+vy*.15,poses[target][1]);
      aim={yaw:fromY,pitch:fromP,x:endX,y:endY,start:elapsed,seconds:arc,dx:vx,dy:vy};
      vx=vy=hold=0;
    }
  }
  dirty=true;wake();
}
area.onpointerdown=e=>{
  if(drag){Pet.cancel();return}
  if(e.button!==0||elapsed-shake<1.55)return;
  Pet.begin(e);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,a:yawT,b:pitchT,moved:false,t:e.timeStamp};
  area.setPointerCapture(e.pointerId);shake=-10;aim=null;vx=vy=0;
};
area.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  if(Pet.move(e))return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.moved&&Math.hypot(dx,dy)<4)return;
  drag.moved=true;
  const a=drag.a+dx*5/diam,b=drag.b+dy*5/diam,dt=Math.max(12,e.timeStamp-drag.t)*.001;
  vx=clip((a-yawT)/dt,-5,5);vy=clip((b-pitchT)/dt,-5,5);
  drag.t=e.timeStamp;yawT=a;pitchT=b;dirty=true;wake();
};
area.onpointerup=area.onpointercancel=area.onlostpointercapture=release;
area.onkeydown=e=>{
  if(e.key==='Enter'&&!e.repeat){
    e.preventDefault();
    if(elapsed-shake>=1.55&&Pet.keypress(area)==='star'&&!prefers.matches){shake=elapsed;wake()}
  }else if(e.key.startsWith('Arrow')){
    e.preventDefault();setPlay(false);
    yawT+=.18*((e.key==='ArrowRight')-(e.key==='ArrowLeft'));
    pitchT+=.18*((e.key==='ArrowDown')-(e.key==='ArrowUp'));
  }else if(e.key===' '){e.preventDefault();setPlay(!playing)}
};
buttons.forEach((b,i)=>b.onclick=()=>{setPlay(false);turnTo(i,prefers.matches?0:.87)});
$('showPause').onclick=()=>setPlay(!playing);
$('showGo').onclick=leave;
$('showOpen').onclick=()=>Works.open();
$('showEdit').onclick=()=>creator.example(sources.map(s=>({...s})));
$('showAgain').onclick=()=>{show();$('showGo').focus({preventScroll:true})};
document.addEventListener('visibilitychange',()=>{prev=0;if(document.hidden)cancelAnimationFrame(raf),raf=0;else wake()});
surface.addEventListener('webglcontextlost',e=>{e.preventDefault();surface.hidden=true;glDraw=null;soft.hidden=false;dirty=true;wake()});
surface.addEventListener('webglcontextrestored',()=>{if(sculpt){initModel();dirty=true;wake()}});
window.addEventListener('resize',measure);
if(window.ResizeObserver)new ResizeObserver(measure).observe(area);
prefers.addEventListener?.('change',e=>{if(e.matches)setPlay(false)});
setPlay(playing);
if(location.hash!=='#create')show();
})();

