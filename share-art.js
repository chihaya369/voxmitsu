"use strict";
// Each frame is rendered from the model. No UI capture or uploaded source files.
const ShareArt=(()=>{
  const pi=Math.PI,angles=[[0,0],[pi/2,0],[0,pi/2]];
  function camera(seconds){
    const segment=Math.min(2,Math.floor(seconds*3/8)),p=seconds*3/8-segment;
    const f=Math.max(0,Math.min(1,(p-.35)/.65)),u=f*f*(3-2*f);
    const [a,b]=angles[segment],[x,y]=angles[(segment+1)%3],arc=Math.sin(pi*u);
    return [a+(x-a)*u+(segment===2 ? .68*arc:0),b+(y-b)*u+(segment===0 ? .32*arc:0),f===0?segment:-1];
  }
  function painter(){
    let surface=canvas(2),renderer=null;
    if(engine){
      try{renderer=startGL(surface);renderer?.upload()}
      catch{renderer=null}
      if(!renderer)surface=canvas(2);
    }
    const context=renderer?null:surface.getContext('2d');
    function view(g,x,y,width,a,b){
      const edge=Math.ceil(width*g.getTransform().a);
      const keep=[yaw,pitch,zoom,burst];
      try{
        yaw=a;pitch=b;zoom=1;burst=0;
        if(renderer)renderer.draw(edge);
        else renderCanvas(edge,surface,context);
        g.drawImage(surface,x-width/2,y-width/2,width,width);
      }finally{[yaw,pitch,zoom,burst]=keep}
    }
    function dispose(){
      if(renderer)surface.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
      surface.width=surface.height=1;
    }
    return {view,dispose};
  }
  function backdrop(g,h,light,center){
    const portrait=h>1100;
    const wash=g.createLinearGradient(0,0,840,h);
    wash.addColorStop(0,light?'#d5f6ff':'#081631');
    wash.addColorStop(.56,light?'#fffaff':'#201c50');
    wash.addColorStop(1,light?'#e3e3ff':'#080d25');
    g.fillStyle=wash;g.fillRect(0,0,1080,h);
    function glow(x,y,r,tint){
      const halo=g.createRadialGradient(x,y,0,x,y,r);
      halo.addColorStop(0,tint);halo.addColorStop(1,tint.slice(0,7)+'00');
      g.fillStyle=halo;g.fillRect(0,0,1080,h);
    }
    glow(260,center-160,580,light?'#bdeaffd0':'#169cdb50');
    glow(875,center+120,580,light?'#ffcfe688':'#9226f051');
    let seed=128;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const ink=light?'#6679c9':'#d0f4ff';
    g.save();g.fillStyle=ink;
    for(let j=0;j<h*.27;j++){
      const x=rand()*1080,y=rand()*h,r=.55+rand()**5*2;
      g.globalAlpha=(.25+rand()*.65)*(light ? .55 : 1);
      g.beginPath();g.arc(x,y,r,0,2*pi);g.fill();
      if(r>2.28){g.fillRect(x-1,y-7,2,14);g.fillRect(x-7,y-1,14,2)}
    }
    g.strokeStyle=ink;g.lineWidth=1.25;
    for(let j=0;j<3;j++){
      g.globalAlpha=.19-j*.035;g.beginPath();
      g.ellipse(540,center,portrait?780:680,210+j*36,-.37,0,2*pi);g.stroke();
    }
    g.restore();
  }
  function rect(g,x,y,w,h,r){
    g.beginPath();
    g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);
    g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();
  }
  function mark(g,y,color){
    g.save();g.translate(50,y);g.scale(1.18,1.18);
    const pieces=['M20 1 38 11 20 21 2 11Z','M2 14 10 18.5V28L18 32V39L2 30Z M13 20 18 23V29L13 26Z','M22 23 38 14V30L22 39V32L31 27V24L22 29Z'];
    pieces.forEach((d,i)=>{g.fillStyle=[color,'#777cff','#18c8be'][i];g.fill(new Path2D(d))});
    g.fillStyle=color;g.textAlign='left';g.textBaseline='middle';g.font='800 32px system-ui, sans-serif';g.fillText('VoxMitsu',51,19);
    g.restore();
  }
  function compose(target,paint,{format,portrait,light,brand,angle},labels){
    const movie=format===2,card=format===0;
    const h=portrait?1920:1080,edge=movie?720:1440;
    target.width=edge;target.height=edge*h/1080;
    const base=canvas(edge);base.height=target.height;
    const g=base.getContext('2d'),live=target.getContext('2d');
    const scale=edge/1080,center=card?(portrait?775:392):(portrait?920:540);
    const ink=light?'#182555':'#f2fbff',muted=light?'#4b5895':'#c0c9f5';
    const tones=light?['#008c91','#d62c77','#b76a00']:['#54f4e5','#ff8dbf','#ffda75'];
    g.scale(scale,scale);backdrop(g,h,light,center);
    if(brand)mark(g,portrait?190:46,ink);
    if(card){
      const y=portrait?1350:739,ht=portrait?346:295;
      g.fillStyle=muted;g.textAlign='right';g.textBaseline='middle';g.font='700 25px system-ui, sans-serif';
      g.fillText('01  /  02  /  03',1022,portrait?214:70);
      paint.view(g,540,center,portrait?1020:684,.53,.32);
      angles.forEach(([a,b],i)=>{
        const left=48+i*334,cx=left+158;
        rect(g,left,y,316,ht,35);
        g.fillStyle=light?'#ffffffbd':'#0a123096';g.fill();
        g.strokeStyle=light?'#b9c5ed':'#a4c7ff5e';g.lineWidth=2;g.stroke();
        paint.view(g,cx,y+(ht-51)/2,ht-72,a,b);
        g.font='700 30px system-ui, sans-serif';
        const label=labels[i],w=g.measureText(label).width;
        g.fillStyle=tones[i];g.beginPath();g.arc(cx-w/2-12,y+ht-39,7,0,2*pi);g.fill();
        g.textAlign='center';g.fillStyle=ink;g.fillText(label,cx+8,y+ht-40,260);
      });
    }
    if(format===1)paint.view(g,540,center,brand&&!portrait?890:1030,...angle);
    const frame=t=>{
      live.setTransform(1,0,0,1,0,0);
      live.drawImage(base,0,0);
      if(!movie)return;
      live.scale(scale,scale);
      const [a,b,active]=camera(t);
      paint.view(live,540,center,portrait?1030:827,a,b);
      const y=portrait?1540:988;
      live.textBaseline='middle';live.textAlign='center';live.font='700 34px system-ui, sans-serif';
      labels.forEach((label,i)=>{
        const x=540+(i-1)*250;
        if(active===i){
          rect(live,x-106,y-42,212,84,42);
          live.fillStyle=tones[i];live.fill();
        }
        live.fillStyle=active===i?(light?'#fff':'#112143'):muted;
        live.fillText(label,x,y-2,180);
      });
    };
    frame(0);
    return frame;
  }
  return {camera,painter,compose};
})();
