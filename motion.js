// One cycle, sampled from the same model for the browser, GLB and creation kit.
const VoxMotion=(()=>{
  const names=['Views','Spin','Float','Sway','Jump'];
  const labels=['3方向を巡る','一回転','ふわふわ','ゆらゆら','ジャンプ'];
  const pi=Math.PI;
  function pose(id,t){
    const phase=t*2*pi,s=Math.sin(phase),wave=Math.sin(2*phase);
    // yaw, tilt, rise in longest-side units, uniform scale, highlighted view
    switch(id){
      case 1:return [phase,0,0,1,-1];
      case 2:return [.26*s,.09*(1-Math.cos(phase)),.095*(1-Math.cos(2*phase)),1,-1];
      case 3:return [.76*wave,.18*s,0,1,-1];
      case 4:{
        const u=(t*3)%1,arc=4*u*(1-u);
        return [.37*Math.sin(2*pi*u)*arc,.2*arc,.26*arc,1-.1*(1-arc)**5,-1];
      }
      default:{
        const k=Math.min(2,Math.floor(t*3)),p=t*3-k;
        const f=Math.max(0,Math.min(1,(p-.35)/.65)),u=f*f*(3-2*f),arc=Math.sin(pi*u);
        return [(k===0?u:k===1?1-u:0)*pi/2+(k===2?.68*arc:0),
          (k===0?0:k===1?u:1-u)*pi/2+(k===0?.32*arc:0),0,1,f===0?k:-1];
      }
    }
  }
  function clips(choice){
    if(!choice||choice==='none')return [];
    return names.flatMap((name,id)=>{
      if(choice!=='all'&&choice!==name)return [];
      const duration=[6,6,5,4,3][id],n=duration*20,keys=[];
      for(let i=0;i<=n;i++){
        const [yaw,tilt,rise,scale]=pose(id,i/n);
        const a=-yaw/2,b=tilt/2;
        // X tilt after Y turn, glTF quaternion order xyzw.
        keys.push([i/20,Math.sin(b)*Math.cos(a),Math.cos(b)*Math.sin(a),
          Math.sin(b)*Math.sin(a),Math.cos(b)*Math.cos(a),rise,scale].map(x=>+x.toFixed(7)));
      }
      return [{name,id,keys}];
    });
  }
  return {names,labels,pose,clips};
})();
