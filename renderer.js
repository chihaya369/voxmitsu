// WebGL 2、Canvas 2D、演出とタッチ操作
"use strict";

function paintSky(){
 let w=sky.clientWidth,h=sky.clientHeight;if(!w||!h)return;sky.width=w*2;sky.height=h*2;
 let g=sky.getContext("2d");g.scale(2,2);let a=173;
 const ran=()=>((a=Math.imul(a,1664525)+1013904223>>>0)/4294967296);
 for(let j=0;j<w*h/1600;j++){
 let x=ran()*w,y=ran()*h,r=.3+ran()**6*1.2;
 g.fillStyle=ran()>.35?"#b0c8ff":"#f3eaff";g.globalAlpha=.2+ran()*.64;g.beginPath();g.arc(x,y,r,0,7);g.fill();
 if(r>1.25){g.globalAlpha=.35;g.fillRect(x-.4,y-4,.8,8);g.fillRect(x-4,y-.4,8,.8)}
 }
 g.save();g.translate(w/2,h*.5);let r=Math.min(h-96,w-28)*.505;
 for(let i=0;i<3;i++){g.beginPath();g.strokeStyle=['#bddaff55','#c1caff33','#9099ef22'][i];g.globalAlpha=.65;g.lineWidth=1;
 g.setLineDash(i===1?[1,5]:[]);g.arc(0,0,Math.max(1,r*(1+i*.085)),0,Math.PI*2);g.stroke()}
 g.restore()
}
function viewScale(w,h){
 const stacked=getComputedStyle($("stage")).display==="grid";
 let extent=Math.max(Math.abs(Math.cos(yaw))+Math.abs(Math.sin(yaw)),Math.abs(Math.cos(pitch))+Math.abs(Math.sin(pitch))*(Math.abs(Math.cos(yaw))+Math.abs(Math.sin(yaw))));
 return Math.max(1,(stacked?Math.min(w-26,h-12):Math.min(w-52,h-104)))*Math.min(.875,1.06/extent)*zoom/model.max
}
function draw(){
 if(!model||!scene.clientWidth||!scene.clientHeight)return;
 if(sky.width!==sky.clientWidth*2||sky.height!==sky.clientHeight*2)paintSky();
 if(engine&&model.blocks){gpu.hidden=false;scene.style.opacity=0;engine.draw();return}
 gpu.hidden=true;scene.style.opacity=1;renderCanvas();
 if(burst>0&&model.blocks){
 let w=scene.width,h=scene.height;ctx.globalCompositeOperation='destination-in';ctx.fillStyle='rgba(0,0,0,'+(1-burst)+')';ctx.fillRect(0,0,w,h);ctx.globalCompositeOperation='source-over';
 ctx.globalAlpha=burst;let scale=viewScale(scene.clientWidth,scene.clientHeight)*w/scene.clientWidth;
 for(let i=0;i<model.faces.length;i+=8){let [x,y,z,d,c]=model.faces[i],r=burst*.55*Math.min(w,h)*Math.sin(i*71.53),a=i*.511+burst*2;
 ctx.fillStyle='rgb('+(c>>16)+','+(c>>8&255)+','+(c&255)+')';ctx.fillRect(w*.5+(x-model.dim[0]/2)*scale+r*Math.cos(a),h*.5-(z-model.dim[2]/2)*scale+r*Math.sin(a),3,3)}
 ctx.globalAlpha=1
 }
}
function explode(){
 stop();if(!model.blocks)return;
 if(mode===2)setLook(0);
 let start=sparkStart=performance.now();function tick(t){if(start!==sparkStart||spin||dragging){burst=0;schedule();return}
 let f=Math.min(1,(t-start)/2450);burst=Math.sin(Math.PI*f)**2;draw();if(f<1)requestAnimationFrame(tick);else{burst=0;schedule()}}
 requestAnimationFrame(tick)
}
function refreshGPU(){if(engine)engine.upload()}

function startGL(){
 const gl=gpu.getContext("webgl2",{alpha:true,antialias:true,preserveDrawingBuffer:true});
 if(!gl)return null;
 const vert=`#version 300 es
 precision highp float;
 layout(location=0) in vec4 base;
 layout(location=1) in vec3 rgb;
 layout(location=2) in vec4 depths;
 layout(location=3) in vec3 move0;layout(location=4) in vec3 norm0;
 layout(location=5) in vec3 move1;layout(location=6) in vec3 norm1;
 layout(location=7) in vec3 move2;layout(location=8) in vec3 norm2;
 layout(location=9) in vec3 move3;layout(location=10) in vec3 norm3;
 uniform highp int form;
 out vec3 surfaceNormal;
 out float crevice;
 uniform vec3 size;
 uniform vec2 viewport;
 uniform vec2 camera;
 uniform float spread;
 out vec3 color;
 out vec2 uv;
 out vec3 position;
 flat out float sparkle;
 const ivec4 corners[6]=ivec4[6](ivec4(1,3,7,5),ivec4(0,4,6,2),ivec4(2,6,7,3),ivec4(0,1,5,4),ivec4(4,5,7,6),ivec4(0,2,3,1));
 const int order[6]=int[6](0,1,2,0,2,3);
 float hashPoint(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
 void main(){
 int i=order[gl_VertexID],c=corners[int(base.w)][i];
 vec3 corner=vec3(c&1,(c>>1)&1,c>>2);corner.y+=depths[i];
 vec3 delta=i==0?move0:i==1?move1:i==2?move2:move3;
 vec3 normalIn=(i==0?norm0:i==1?norm1:i==2?norm2:norm3)/127.;
 corner+=delta/256.;
 crevice=dot(normalIn,delta)/94.;
 uv=vec2(i==1||i==2?1.:0.,i>=2?1.:0.);
 vec3 p=base.xyz+.5-size*.5+(corner-.5)*(1.-spread*.58);
 float r=hashPoint(base.xyz+3.),s=hashPoint(base.zxy+8.),t=hashPoint(base.yzx+2.);
 sparkle=s;
 float th=spread*(2.+3.*t),b=sin(th),a=cos(th);
 p.xy=mat2(a,b,-b,a)*p.xy;
 p+=spread*max(max(size.x,size.y),size.z)*vec3(r-.5,s-.5,t-.5)*1.75;
 float sy=sin(camera.x),cy=cos(camera.x),sp=sin(camera.y),cp=cos(camera.y);
 float X=cy*p.x+sy*p.y,Y=cy*p.y-sy*p.x;
 float ny=cy*normalIn.y-sy*normalIn.x;
 surfaceNormal=vec3(cy*normalIn.x+sy*normalIn.y,ny*sp+normalIn.z*cp,-ny*cp+normalIn.z*sp);
 position=vec3(X,Y*sp+p.z*cp,-Y*cp+p.z*sp);
 gl_Position=vec4(position.xy*viewport,-position.z/512.,1.);
 color=rgb;
 }`;
 const frag=`#version 300 es
 precision highp float;
 in vec3 color;
 in vec2 uv;
 in vec3 position;
 flat in float sparkle;
 in vec3 surfaceNormal;
 in float crevice;
 uniform highp int form;
 uniform int style;
 uniform int finish;
 uniform vec2 camera;
 uniform float spread;
 out vec4 result;
 void main(){
 if(style==2){result=vec4(.095,.08,.165,1.);return;}
 vec3 N=normalize(cross(dFdx(position),dFdy(position)));
 if(form>=2&&length(surfaceNormal)>.05)N=normalize(mix(N,normalize(surfaceNormal),form==3?.98:.58));
 float shade=clamp(.81+.19*N.z+.065*N.y-.03*N.x,.55,1.1);
 vec3 v=color*shade;
 if(style==1){
 vec3 L=normalize(vec3(-.9,1.,.48));
 float k=max(0.,dot(N,L)),edge=pow(1.-abs(N.z),2.);
 v=vec3(.26,.31,.43)+vec3(.85,.82,.77)*k+vec3(.21,.22,.23)*N.z+edge*vec3(.04,.055,.11);
 }
 if(style==0&&finish>0){
   vec3 R=reflect(vec3(0.,0.,-1.),N);
   float edge=pow(1.-abs(N.z),2.);
   float soft=pow(max(0.,dot(N,normalize(vec3(-.22,.37,1.)))),12.);
   float stripe=pow(.5+.5*cos(R.y*6.+R.x*2.+position.z*.04),6.);
   if(finish==1)v+=.25*soft+.13*edge+.12*stripe;
   if(finish==2)v=color*(.52+stripe*.86+edge*.32)+vec3(.18,.21,.28)*soft;
   if(finish==3)v=mix(v,vec3(1.),.07)+.22*soft+.12*edge;
   if(finish==4)v=color*1.24+.1*sqrt(color)+edge*.13;
   if(finish==5)v+=.23*soft+.45*edge+.07*stripe;
   if(finish==6)v+=(.21+.5*edge)*(.5+.5*cos(6.283185*(position.y*.027+edge+camera.x*.2+vec3(0.,.33,.67))));
 }
 if(form>=2){
   float gloss=finish==1?.6:finish==2?.88:finish==3?.38:finish==5?.8:.14;
   vec3 R=reflect(vec3(0.,0.,-1.),N);
   vec3 key=normalize(vec3(-.6,.74,.65)),bg=normalize(vec3(.65,.38,-.62));
   float diffuse=.5+.5*dot(N,key),rim=pow(1.-max(0.,N.z),3.);
   float box=pow(max(0.,dot(R,key)),mix(10.,55.,gloss));
   float edge=pow(max(0.,dot(R,bg)),8.);
   float env=.5+.5*R.y;
   float ao=clamp(.96-.34*crevice,.6,1.);
   vec3 albedo=style==1?vec3(.84,.87,.96):color;
   vec3 lit=albedo*(vec3(.35,.38,.5)+diffuse*vec3(.75,.68,.58))*ao;
   lit+=vec3(.95,.97,1.)*(box*gloss*.7+edge*.26+rim*.12);
   if(style==0&&finish==2)lit=mix(lit,albedo*(.35+env*.7+.65*smoothstep(.65,.78,env))+box*.72+edge*.56,.75);
   if(style==0&&finish>=4)lit=mix(lit,v,.62);
   v=mix(v,lit,form==3?1.:.56);
 }
 vec2 u=min(uv,1.-uv)/max(fwidth(uv),vec2(.00001));
 float grid=smoothstep(.05,.65,min(u.x,u.y));if(form==0)v*=mix(style==1?.96:.88,1.,grid);
 v+=spread*(vec3(.12,.22,.37)+vec3(1.)*pow(sparkle,12.));
 float alpha=(style==0&&finish==5)?.68:1.;
 result=vec4(v*alpha,alpha);
 }`;
 let pr=gl.createProgram();
 for(let [type,src] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
 let sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));gl.attachShader(pr,sh)}
 gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));gl.useProgram(pr);
 let buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);
 for(let [a,l,o] of [[0,4,0],[1,3,4],[2,4,8]]){gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,l,gl.UNSIGNED_BYTE,a!==0,12,o);gl.vertexAttribDivisor(a,1)}
 const detailBuf=gl.createBuffer(),loc=k=>gl.getUniformLocation(pr,k),form=loc("form"),sz=loc("size"),vp=loc("viewport"),cam=loc("camera"),style=loc("style"),finish=loc("finish"),spread=loc("spread");
 return {upload(){
 let data=new Uint8Array(model.faces.length*12),k=0;
 for(let [x,y,z,d,c] of model.faces){
 data[k++]=x;data[k++]=y;data[k++]=z;data[k++]=d;data[k++]=c>>16;data[k++]=c>>8;data[k++]=c;k++;
 if(model.offset){for(let t of quads[d]){let o=corners[t];data[k++]=Math.round(255*inset(x+o[0],y+o[1],z+o[2]))}}else k+=4
 }gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
 const shape=model.relief;
 if(shape){
   const L=n+1,details=new Int8Array(model.faces.length*24);
   let at=0;
   for(const [x,y,z,d] of model.faces)for(const j of quads[d]){
     const p=corners[j],t=3*(x+p[0]+L*(y+p[1]+L*(z+p[2])));
     for(let a=0;a<3;a++)details[at++]=shape.deltas[t+a];
     for(let a=0;a<3;a++)details[at++]=shape.normals[t+a];
   }
   gl.bindBuffer(gl.ARRAY_BUFFER,detailBuf);gl.bufferData(gl.ARRAY_BUFFER,details,gl.STATIC_DRAW);
 }
 for(let a=3;a<11;a++){
   if(shape){
     gl.enableVertexAttribArray(a);
     gl.vertexAttribPointer(a,3,gl.BYTE,false,24,3*(a-3));gl.vertexAttribDivisor(a,1);
   }else gl.disableVertexAttribArray(a);
 }
 gl.bindBuffer(gl.ARRAY_BUFFER,buf);
 gl.uniform1i(form,model.form||0);
 },draw(){
 let w=scene.clientWidth,h=scene.clientHeight,scale=viewScale(w,h),r=Math.min(devicePixelRatio||1,2,2100/Math.max(w,h));
 if(gpu.width!==Math.round(w*r)||gpu.height!==Math.round(h*r)){gpu.width=Math.round(w*r);gpu.height=Math.round(h*r)}
 gl.viewport(0,0,gpu.width,gpu.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.uniform2f(vp,2*scale/w,2*scale/h);gl.uniform2f(cam,yaw,pitch);gl.uniform3fv(sz,model.dim);gl.uniform1i(style,mode);gl.uniform1i(finish,digital.style);gl.uniform1f(spread,burst);
 gl.drawArraysInstanced(gl.TRIANGLES,0,6,model.faces.length)
 }}
}
async function captureImage(){
 stop();draw();let c=canvas(1440),g=c.getContext("2d"),drawn=engine&&model.blocks?gpu:scene;
 let gradient=g.createRadialGradient(720,680,35,720,720,950);
 gradient.addColorStop(0,mode===2?"#fff8d6":"#5263ac");gradient.addColorStop(1,mode===2?"#e99363":"#0b1025");
 g.fillStyle=gradient;g.fillRect(0,0,1440,1440);
 let k=1370/Math.min(drawn.width,drawn.height);if(mode!==2)g.drawImage(sky,(1440-sky.width*1370/Math.min(sky.width,sky.height))/2,(1440-sky.height*1370/Math.min(sky.width,sky.height))/2,sky.width*1370/Math.min(sky.width,sky.height),sky.height*1370/Math.min(sky.width,sky.height));
 g.drawImage(drawn,720-drawn.width*k/2,720-drawn.height*k/2,drawn.width*k,drawn.height*k);
 let b=await new Promise(r=>c.toBlob(r,'image/png'));if(!b)return note('画像を生成できませんでした');
 let file=new File([b],'VoxMitsu.png',{type:'image/png'}),share=navigator.canShare?.({files:[file]});
 modal('作品を撮影','<img id="shot" alt="作品のプレビュー"><div class="end">'+(share?'<button id="share">共有</button>':'')+'<button class="primary" id="png">画像を保存</button></div>');
 let url=URL.createObjectURL(b);$('shot').src=url;$('box').addEventListener("close",()=>URL.revokeObjectURL(url),{once:true});
 $("png").onclick=()=>saveBlob(b,file.name);if(share)$("share").onclick=async()=>{try{await navigator.share({files:[file]})}catch(e){if(e.name!=='AbortError')saveBlob(b,file.name)}}
}

let scene=$('scene'),ctx=scene.getContext("2d"),bitmap,depth;
// Software fallback for browsers without WebGL 2.
function softRelief(data,depth,W,H,A,B,C,zero){
 const {deltas,normals}=model.relief,L=n+1,p=new Float32Array(16);
 function triangle(a,b,c,r,g,blue){
   const x=p[a],y=p[a+1],dx=p[b]-x,dy=p[b+1]-y,ex=p[c]-x,ey=p[c+1]-y,det=dx*ey-dy*ex;
   if(det>=-.000001)return;
   const x0=Math.max(0,Math.ceil(Math.min(x,p[b],p[c]))),x1=Math.min(W-1,Math.max(x,p[b],p[c]));
   const y0=Math.max(0,Math.ceil(Math.min(y,p[b+1],p[c+1]))),y1=Math.min(H-1,Math.max(y,p[b+1],p[c+1]));
   for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
     const u=((i-x)*ey-(j-y)*ex)/det,v=((j-y)*dx-(i-x)*dy)/det,w=1-u-v;
     if(u<-.00001||v<-.00001||w<-.00001)continue;
     const at=j*W+i,z=w*p[a+2]+u*p[b+2]+v*p[c+2];
     if(z<depth[at])continue;
     depth[at]=z;
     const t=mode===2?1:w*p[a+3]+u*p[b+3]+v*p[c+3];
     data[at]=0xff000000|Math.min(255,r*t)|(Math.min(255,g*t)<<8)|(Math.min(255,blue*t)<<16);
   }
 }
 const inv=1/(Math.hypot(A[0],B[0])||1);
 for(const [x,y,z,d,rgb] of model.faces){
   let j=0;
   for(const corner of quads[d]){
     const pt=corners[corner],k=3*(x+pt[0]+L*(y+pt[1]+L*(z+pt[2])));
     const X=x+pt[0]+deltas[k]/256,Y=y+pt[1]+deltas[k+1]/256,Z=z+pt[2]+deltas[k+2]/256;
     for(let i=0;i<3;i++)p[j++]=zero[i]+X*A[i]+Y*B[i]+Z*C[i]-(i===2?0:.5);
     const a=normals[k]/127,b=normals[k+1]/127,c=normals[k+2]/127;
     const nx=(a*A[0]+b*B[0])*inv,ny=-(a*A[1]+b*B[1]+c*C[1])*inv,nz=a*A[2]+b*B[2]+c*C[2];
     p[j++]=.71+.22*nz+.18*ny-.14*nx+.25*Math.pow(Math.max(0,-.3*nx+.4*ny+.86*nz),20);
   }
   const v=mode===2?0x1b1830:mono?0xe0e6fa:rgb,r=v>>16,g=v>>8&255,b=v&255;
   triangle(0,4,8,r,g,b);triangle(0,8,12,r,g,b);
 }
}
function renderCanvas(){
 if(!model)return;
 let w=scene.clientWidth,h=scene.clientHeight;if(!w||!h)return;
 let ratio=dragging||spin?Math.min(1,700/Math.min(w,h)):Math.min(2,Math.max(1.35,devicePixelRatio));
 let W=Math.round(w*ratio),H=Math.round(h*ratio);
 if(W!=scene.width||H!=scene.height||!bitmap){scene.width=W;scene.height=H;bitmap=ctx.createImageData(W,H);depth=new Float32Array(W*H)}
 ctx.clearRect(0,0,W,H);if(!model.blocks)return;
 let sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
 let s=viewScale(w,h)*ratio;
 let A=[cy*s,sy*sp*s,sy*cp],B=[sy*s,-cy*sp*s,-cy*cp],C=[0,-cp*s,sp];
 let zero=[0,1,2].map(k=>[W*.5,H*.50,0][k]-(model.dim[0]*A[k]+model.dim[1]*B[k]+model.dim[2]*C[k])*.5);
 let pts=corners.map(([x,y,z])=>zero.map((v,i)=>v+x*A[i]+y*B[i]+z*C[i]));
 let plans=quads.map(([i,j,k,l],d)=>{
 let ray=[A,B,C][d>>1][2]*(d%2?-1:1);if(ray<.00001)return null;
 let O=pts[i],a=pts[j].map((v,t)=>v-O[t]),b=pts[l].map((v,t)=>v-O[t]),det=a[0]*b[1]-a[1]*b[0];
 return {O,a,b,ux:b[1]/det,uy:-b[0]/det,vx:-a[1]/det,vy:a[0]/det,left:Math.min(0,a[0])+Math.min(0,b[0]),top:Math.min(0,a[1])+Math.min(0,b[1]),right:Math.max(0,a[0])+Math.max(0,b[0]),bottom:Math.max(0,a[1])+Math.max(0,b[1]),light:mono?[.71,.82,.83,.94,1.04,.59][d]:.82+.18*ray}
 });
 depth.fill(-1e8);let data=new Uint32Array(bitmap.data.buffer);data.fill(0);
 let edge=clip(.40/s,.012,.09);
 if(model.relief)softRelief(data,depth,W,H,A,B,C,zero);else for(let F of model.faces){
 let x=F[0],y=F[1],z=F[2],plan=plans[F[3]];if(!plan)continue;
 let {O,a,b,ux,uy,vx,vy,left,top,right,bottom,light}=plan,ox=O[0]+x*A[0]+y*B[0]-.5,oy=O[1]+x*A[1]+y*B[1]+z*C[1]-.5,oz=O[2]+x*A[2]+y*B[2]+z*C[2];
 let x0=Math.max(0,Math.ceil(ox+left-.0001)),y0=Math.max(0,Math.ceil(oy+top-.0001)),x1=Math.min(W-1,ox+right+.0001),y1=Math.min(H-1,oy+bottom+.0001);
 if(mode===2)light=1;else if(mono&&F[3]===3&&carving())light*=F[5];let v=mode===2?0x1b1830:mono?0xe0e6fa:F[4],r=Math.min(255,(v>>16)*light),g=Math.min(255,(v>>8&255)*light),bv=Math.min(255,(v&255)*light);
 let color=0xff000000|r|g<<8|bv<<16,grid=mode===2||model.form?color:0xff000000|r*.86|g*.86<<8|bv*.86<<16;
 for(let j=y0;j<=y1;j++){let q=j*W+x0,U=ux*(x0-ox)+uy*(j-oy),V=vx*(x0-ox)+vy*(j-oy);
 for(let i=x0;i<=x1;i++,q++,U+=ux,V+=vx){
 if(U<-.00001||U>1.00001||V<-.00001||V>1.00001)continue;
 let D=oz+U*a[2]+V*b[2];if(D<depth[q])continue;depth[q]=D;
 data[q]=(U<edge||V<edge||U>1-edge||V>1-edge)?grid:color
 }}}
 ctx.putImageData(bitmap,0,0);
 ctx.save();ctx.globalCompositeOperation="destination-over";ctx.translate(W*.49,H*.514+s*model.max*.56);ctx.scale(s*model.max*.58,s*model.max*.061);let shadow=ctx.createRadialGradient(0,0,0,0,0,1);shadow.addColorStop(0,"#13284d26");shadow.addColorStop(1,"#26395a00");ctx.fillStyle=shadow;ctx.fillRect(-1,-1,2,2);ctx.restore()
}
function schedule(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw()})}
function view(i,reset){stop();sparkStart=0;burst=0;select('views',i);yaw=[.48,0,Math.PI/2,0][i];pitch=[.30,0,0,Math.PI/2][i];if(reset)zoomBy(0);schedule()}
function zoomBy(k){zoom=k?clip(zoom*k,.35,4):1;$("zoom").textContent=Math.round(zoom*100)+"%";schedule()}
function toggleMono(){setLook(mono?0:1)}
function stop(){spin=false;cancelAnimationFrame(anim);$("spin").classList.remove('active');$("spin").innerHTML=icon('play')+'<span>自動回転</span>'}
let anim=0;
function animateToggle(){burst=0;
 if(spin){stop();schedule();return}
 spin=true;$("spin").classList.add("active");$("spin").innerHTML=icon('pause')+'<span>停止</span>';
 const pi=Math.PI/2,keys=[[yaw,pitch],[Math.round(yaw/(4*pi))*4*pi,0],[pi,0],[0,pi],[0,0]];
 keys[2][0]+=keys[1][0];keys[3][0]=keys[4][0]=keys[1][0];
 let start=performance.now(),i=0,hold=false;
 function tick(t){
 if(!spin)return;
 let f=clip((t-start)/(i?1500:700),0,1),u=f*f*(3-2*f);
 if(!hold){select("views",0);yaw=keys[i][0]*(1-u)+keys[i+1][0]*u;pitch=keys[i][1]*(1-u)+keys[i+1][1]*u;
 if(f===1){hold=true;start=t;select("views",[1,2,3,1][i]);spin=false;draw();spin=true}else draw()}
 else if(t-start>1900){hold=false;i=i===3?1:i+1;start=t}
 anim=requestAnimationFrame(tick)
 }anim=requestAnimationFrame(tick)
}
scene.onwheel=e=>{e.preventDefault();zoomBy(Math.exp(-.001*e.deltaY))};
const fingers=new Map();let tapTime=0,pairDistance=0,pairZoom=1;
function separation(){let [a,b]=fingers.values();return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}
scene.onpointerdown=e=>{
 stop();sparkStart=0;burst=0;scene.setPointerCapture(e.pointerId);fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(fingers.size===1){dragging=[e.clientX,e.clientY,yaw,pitch,performance.now()]}
 else{pairDistance=separation();pairZoom=zoom;tapTime=0;dragging[4]=0}
};
scene.onpointermove=e=>{
 if(!fingers.has(e.pointerId)||!dragging)return;
 fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(fingers.size>=2){zoomBy((pairZoom*separation()/pairDistance)/zoom);return}
 let dx=dragging[0]-e.clientX,dy=e.clientY-dragging[1];if(Math.abs(dx)+Math.abs(dy)>3)select("views",0);
 yaw=dragging[2]+dx*.009;pitch=dragging[3]+dy*.009;schedule()
};
scene.onlostpointercapture=e=>{
 if(!fingers.delete(e.pointerId))return;
 if(fingers.size){let p=fingers.values().next().value;dragging=[p.x,p.y,yaw,pitch,0];return}
 let t=performance.now();
 if(dragging&&dragging[4]&&t-dragging[4]<260&&Math.abs(yaw-dragging[2])+Math.abs(pitch-dragging[3])<.065){
 if(tapTime&&t-tapTime<350){view(0,true);tapTime=0}else tapTime=t
 }
 dragging=null;schedule()
};


if(window.ResizeObserver)new ResizeObserver(schedule).observe(scene);else window.addEventListener('resize',schedule);document.querySelectorAll("button[title]").forEach(b=>b.setAttribute("aria-label",b.title));
