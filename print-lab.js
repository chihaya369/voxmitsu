// Multi-material workspace. Plans are invalidated when the source geometry changes.
"use strict";
const printLab=(()=>{
  const factory=()=>({locks:[null,null,null,null],priority:0,budget:0,layer:.2,nozzle:.4});
  let prefs=factory(),enabled=false,plan=null,base=null,busy=false,serial=0,worker=null,error='',slice=0,original=false;
  const opened=()=>$('box').open&&!!$('printLab');
  const tick=()=>new Promise(resolve=>setTimeout(resolve,24));
  const hex=Filaments.hex;
  const sp=i=>'F'+String(i+1).padStart(2,'0');
  function restore(value) {
    enabled=false;prefs=factory();
    if(!value||!Array.isArray(value.locks)||value.locks.length<2||value.locks.length>16)return;
    if(!value.locks.every(v=>v===null||typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)))return;
    prefs.locks=value.locks.slice();enabled=value.enabled===true;
    for(const [k,allowed] of Object.entries({priority:[-1,0,1,2],layer:[.08,.12,.16,.2,.24,.28,.32],nozzle:[.2,.25,.4,.6,.8],budget:[-1,0,2,3,4]})){
      if(allowed.includes(value[k]))prefs[k]=value[k];
    }
  }
  function showPhysical(on) {
    if(!base||base.model!==model)return;
    const p=on&&plan;
    if(p){
      const L=n+2;
      for(const f of model.faces){
        const id=p.cells[p.first+f[0]+L*(f[1]+L*f[2])];
        f[4]=p.colors[id-1];
      }
      model.projs=p.actual;
    }else{
      model.faces.forEach((f,i)=>f[4]=base.colors[i]);
      model.projs=base.projs;
    }
    model.projs.forEach((a,i)=>paint($('res'+i),a));
    $('projectionTitle').textContent=p?'多色印刷・輪郭一致率':'投影と一致率';
    refreshGPU();schedule();
  }
  function summary(){
    const ready=!!plan&&enabled;
    $('materialState').textContent=busy?'計算中…':error?'設定を確認':ready?plan.counts.filter(Boolean).length+'色を反映中':'色別に分割';
    $('materialCompare').hidden=!plan;
    $('materialCompare').textContent=ready?'元の配色を見る':'印刷配色を見る';
    $('materialButton').disabled=!model?.blocks||!!model.ambiguous;
    $('materialButton').classList.toggle('printing',ready);
    $('materialDots').replaceChildren(...(plan?plan.colors.slice(0,5):[0xffb052,0x4edbc4,0x7063df]).map(c=>{
      const el=document.createElement('i');el.style.background=hex(c);return el
    }));
  }
  async function run(method,args,id){
    if(typeof Worker!=='undefined'&&location.protocol!=='file:'){
      try{
        const answer=await new Promise((resolve,reject)=>{
          const w=new Worker('./filaments.js');
          worker={stop(){w.terminate();resolve(null)}};
          w.onmessage=e=>{w.terminate();resolve(e.data)};
          w.onerror=e=>{e.preventDefault();w.terminate();reject(Error('worker'))};
          w.postMessage({method,args});
        });
        if(!answer||id!==serial)return null;
        if(answer.error)return {error:answer.error};
        return answer;
      }catch{ /* Embedded viewers may not support workers. */ }
    }
    await tick();
    if(id!==serial)return null;
    return {result:Filaments[method](args)};
  }
  function cancel(){
    serial++;worker?.stop();worker=null;busy=false;
  }
  function refresh(){
    cancel();plan=null;error='';
    base={model,colors:Uint32Array.from(model.faces,f=>f[4]),projs:model.projs};
    $('projectionTitle').textContent='投影と一致率';
    slice=Math.max(0,Math.floor(model.dim[2]/2));summary();
    if(enabled&&model.blocks&&!model.ambiguous)compute();
  }
  function toggle(){
    if(!plan||busy)return;
    enabled=!enabled;Works.dirty();setLook(0);showPhysical(enabled);summary();
  }
  async function compute(){
    Works.dirty();
    cancel();
    const id=serial;
    if(plan)showPhysical(false);
    plan=null;busy=true;error='';summary();update();
    const args={grid:model.grid,origin:model.origin,dim:model.dim,maps:model.maps,N:n,prefs};
    try {
      const ans=await run('plan',args,id);
      if(id!==serial||!ans)return;
      if(ans.error)throw Error(ans.error);
      plan=ans.result;
      if(enabled)showPhysical(true);
    }catch(e){if(id===serial){error=e.message;note(error)}}
    finally{if(id===serial){busy=false;worker=null;summary();update()}}
  }
  function tag(name,label,choices){
    return '<label>'+label+'<select id="mp-'+name+'">'+choices.map(([v,t])=>'<option value="'+v+'" '+(v===prefs[name]?'selected':'')+'>'+t+'</option>').join('')+'</select></label>';
  }
  function open(){
    if(!model.blocks||model.ambiguous)return;
    original=false;
    modal('多色印刷',`
    <div id="printLab">
      <div class="mpHeader"><span>3方向のプレビュー</span><button class="mini" id="mpFlip">元の絵を見る</button></div>
      <div class="mpTriptych">${names.map((name,i)=>'<button id="mpView'+i+'"><canvas id="mpFace'+i+'"></canvas><span>'+name+'</span></button>').join('')}</div>
      <div class="mpFields">
        <label>フィラメント数<select id="mpCount">${Array.from({length:15},(_,i)=>'<option '+(i+2===prefs.locks.length?'selected':'')+' value="'+(i+2)+'">'+(i+2)+' 色</option>').join('')}</select></label>
        ${tag('priority','優先する面',[[-1,'3面均等'],[0,'正面'],[1,'右側面'],[2,'上面']])}
        ${tag('budget','高さごとの色数',[[0,'制限なし'],[-1,'自動節約'],[2,'最大 2 色'],[3,'最大 3 色'],[4,'最大 4 色']])}
      </div>
      <div class="mpHeader">使用する色<button class="mini" id="mpReset">全色を自動選択</button></div>
      <div id="mpSpools"></div>
      <p class="mpHelp">色をタップして手持ちの色に固定できます。割合は中実の体積比です。</p>
      <div id="mpInfo" role="status"></div>
      <details id="mpDetails">
        <summary>断面・色交換の見積もり</summary>
        <div class="mpFields">
          ${tag('layer','積層ピッチ',[.08,.12,.16,.2,.24,.28,.32].map(v=>[v,v+' mm']))}
          ${tag('nozzle','ノズル径',[.2,.25,.4,.6,.8].map(v=>[v,v+' mm']))}
        </div>
        <div class="mpSlice"><canvas id="mpSection" aria-label="上から見た色別断面"></canvas><div>
          <label for="mpZ" id="mpHeight"></label><input type="range" id="mpZ" min="0" max="${model.dim[2]-1}" value="${slice}">
          <div id="mpSliceColors"></div></div>
        </div>
        <p id="mpChecks"></p>
        <p>自動節約は希望色との差の増加を見ながら各段の色を絞ります。色数制限はボクセルの高さごとに適用します。推定交換回数は各印刷層の中央で色数を数え、層内の色数から1を引いた値と、前の層と共通色がない場合の交換を合計した目安です。サポート、パージ、実機の順序は含みません。</p>
      </details>
      <div class="mpActions"><button id="mpApply">立体で見る</button><button id="mpZip">色別 STL 一式</button><button id="mpSave" class="primary">多色 3MF を保存</button></div>
      <p class="mpHelp">スライサーでは1モデルの複数パーツとして開き、F番号と実機のフィラメントを対応させてください。各パーツの位置は変えずに、接地・サポートと造形順を確認してください。</p>
    </div>`);
    $('box').classList.add('materialDialog');
    for(let i=0;i<3;i++)$('mpView'+i).onclick=()=>apply(i+1);
    $('mpCount').onchange=e=>{
      prefs.locks=Array.from({length:+e.target.value},(_,i)=>prefs.locks[i]||null);compute();
    };
    for(const k of ['priority','budget','layer','nozzle'])$('mp-'+k).onchange=e=>{
      prefs[k]=+e.target.value;Works.dirty();
      if(k==='priority'||k==='budget')compute();else update();
    };
    $('mpZ').oninput=e=>{slice=+e.target.value;section()};
    $('mpFlip').onclick=()=>{original=!original;preview()};
    $('mpReset').onclick=()=>{prefs.locks.fill(null);compute()};
    $('mpApply').onclick=()=>apply(0);
    $('mpSave').onclick=()=>save('3mf');
    $('mpZip').onclick=()=>save('stls');
    if(plan||busy)update();else compute();
  }
  function apply(viewIndex){
    if(!plan||busy)return;
    enabled=true;Works.dirty();setLook(0);showPhysical(true);summary();$('box').close();view(viewIndex,true);
    if(matchMedia('(max-width:50em)').matches)$('stage').scrollIntoView({block:'nearest'});
  }
  function preview(){
    const show=original||!plan;
    $('mpFlip').textContent=original?'印刷配色を見る':'元の絵を見る';
    $('mpFlip').setAttribute('aria-pressed',String(original));
    for(let i=0;i<3;i++)paint($('mpFace'+i),show?model.maps[i]:plan.actual[i]);
  }
  function section(){
    if(!plan||!opened())return;
    const c=$('mpSection'),p=plan,L=n+2;
    c.width=c.height=n;const g=c.getContext('2d');
    const mask=p.after[slice],colors=p.colors.map(hex);
    const used=colors.map((v,i)=>mask&(1<<i)?sp(i):null).filter(Boolean);
    for(let y=0;y<p.dim[1];y++)for(let x=0;x<p.dim[0];x++){
      const id=p.cells[p.first+x+L*(y+L*slice)];
      if(id){g.fillStyle=colors[id-1];g.fillRect(x+p.origin[0],n-1-y-p.origin[1],1,1)}
    }
    $('mpHeight').textContent='高さ '+((slice+.5)*size/model.max).toFixed(2)+' mm';
    $('mpSliceColors').textContent=used.length+' 色　'+used.join(' / ');
  }
  function update(){
    if(!opened())return;
    const p=plan;
    preview();
    for(const key of ['mpApply','mpSave','mpZip','mpFlip','mpView0','mpView1','mpView2'])$(key).disabled=busy||!p;
    for(const key of ['mpCount','mp-priority','mp-budget','mpReset','mp-nozzle','mp-layer'])$(key).disabled=busy&&!!p;
    $('mpInfo').textContent=error||(busy?(p?'パーツごとにデータを作成中…':'3方向の配色を計算中…'):'');
    $('mpDetails').hidden=!p;
    if(!p){$('mpSpools').replaceChildren();return}
    $('mpSpools').replaceChildren(...p.colors.map((c,i)=>{
      const row=document.createElement('div');row.className='mpSpool';
      const name=sp(i),pct=p.counts[i]/model.blocks*100;
      row.innerHTML='<label><input type="color" aria-label="'+name+' の色" value="'+hex(c)+'"><span>'+name+'<small>'+(pct>0&&pct<.1?'&lt;0.1':pct.toFixed(1))+'%</small></span></label><button class="mini" aria-label="'+name+' の色を固定" aria-pressed="'+!!prefs.locks[i]+'">'+(prefs.locks[i]?'固定':'自動')+'</button>';
      const btn=row.querySelector('button'),input=row.querySelector('input');
      btn.disabled=input.disabled=busy;
      input.onchange=()=>{prefs.locks[i]=input.value;compute()};
      btn.onclick=()=>{prefs.locks[i]=prefs.locks[i]?null:hex(c);compute()};
      row.title=hex(c);return row;
    }));
    if(busy)return;
    const pitch=size/model.max;
    const before=Filaments.changes(p.before,pitch,prefs.layer);
    const after=Filaments.changes(p.after,pitch,prefs.layer);
    const diff=before.changes-after.changes;
    let used=p.counts.filter(Boolean).length;
    let msg=used+'色を使用　推定交換 '+after.changes.toLocaleString('ja-JP')+'回';
    if(diff)msg+='（制限なし比 '+(diff>0?'−':'+')+Math.abs(diff).toLocaleString('ja-JP')+'回）';
    $('mpInfo').textContent=msg;
    const alerts=[];
    if(pitch<prefs.nozzle*2)alerts.push('1マスがノズル径の2倍未満です。細部を確認してください。');
    if(prefs.layer>=pitch)alerts.push('積層ピッチが1マスの高さ以上です。');
    if(prefs.layer>prefs.nozzle*.8)alerts.push('積層ピッチがノズル径に対して大きめです。');
    if(used<prefs.locks.length)alerts.push('0% の色は出力しません。');
    if(carving())alerts.push('断面・体積比・見積もりは彫り込み前の値です。');
    if(alerts.length)$('mpInfo').append(document.createElement('br'),alerts.join(' '));
    $('mpChecks').textContent='全 '+after.total+' 層のうち複数色が '+after.multi+' 層。1マス '+pitch.toFixed(2)+' mm。内部の基本色は '+sp(p.base-1)+'。方向によって希望色が異なる箇所は '+p.collisions+' 個、色の境界で点・辺だけの接触を避けるため基本色に残した箇所は '+p.protectedCells+' 個です。';
    $('mpChecks').append(document.createElement('br'),'平均色差（OKLab × 100）　'+p.errors.map((v,i)=>names[i]+' '+v.toFixed(1)).join(' ／ ')+'。元の絵と重なる箇所の平均です。小さいほど近い色です。');
    section();
  }
  async function save(format){
    if(busy||!plan)return;
    const id=++serial,ref=$('mpInfo');
    busy=true;error='';update();
    try{
      const ans=await run('pack',{plan,size,format,lang:document.documentElement.lang,offset:model.offset,deltas:model.relief?.deltas,layer:prefs.layer,prefs},id);
      if(id!==serial||!ans||!ref.isConnected||!opened())return;
      if(ans.error)throw Error(ans.error);
      const suffix=format==='3mf'?'.3mf':'_STL.zip';
      const offered=saveBlob(ans.result,'VoxMitsu_'+size+'mm_'+plan.counts.filter(Boolean).length+'colors'+suffix);
      if(!offered)note('ファイルを作成しました。ダウンロード先をご確認ください。');
    }catch(e){if(id===serial){error=e.message;note('書き出せませんでした。解像度を下げてお試しください。')}}
    finally{if(id===serial){worker=null;busy=false;update();if(error&&opened())$('mpInfo').textContent=error}}
  }
  function init(){
    $('materialButton').onclick=open;
    $('materialCompare').onclick=toggle;
    $('box').addEventListener('close',()=>{
      if(!$('box').open){
        $('box').classList.remove('materialDialog');
        if(busy&&plan){cancel();summary()}
      }
    });
  }
  return {init,open,refresh,restore,physical:()=>!!plan&&enabled,settings:()=>({...prefs,enabled})};
})();

