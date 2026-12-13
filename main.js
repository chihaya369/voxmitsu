// Digital finishes and local file export. Surface styles do not alter the print mesh.
"use strict";
const digital=(()=>{
  let kind=0,merge=true;
  const options=Atelier.styles.map(([,label],i)=>'<option value="'+i+'">'+label+'</option>').join('');
  function change(k){
    kind=k;Works.dirty();
    $('surface').value=String(k);
    if($('surfaceBox'))$('surfaceBox').value=String(k);
    setLook(0);
    if(!engine&&k)note('この環境では色のみ表示します。質感はGLB・制作キットに反映されます。');
  }
  function init(){
    $('surface').innerHTML=options;
    $('surface').onchange=e=>{
      change(+e.target.value);
      if(matchMedia('(max-width:50em)').matches)$('stage').scrollIntoView({block:'nearest'});
    };
    $('quickKit').onclick=()=>exportBox('kit');
    $('quickGLB').onclick=()=>exportBox('glb');
  }
  function restore(s){
    kind=Number.isInteger(s?.kind)&&s.kind>=0&&s.kind<Atelier.styles.length?s.kind:0;
    merge=s?.merge!==false;
    $('surface').value=String(kind);
  }
  function pack(){
    const p=new Uint32Array(model.faces.length*2);
    let i=0;
    for(const f of model.faces){p[i++]=f[0]|(f[1]<<8)|(f[2]<<16)|(f[3]<<24);p[i++]=f[4]}
    return p;
  }
  function open(initial){
    const formats=['kit','glb','fbx','stl','3mf'];
    let format=formats.includes(initial)?initial:'kit';
    const instructions={
      kit:'FBX・頂点カラーシェーダー・Unityの自動生成スクリプト・Blender用スクリプトを同梱。Unity 2022.3 の Built-in 向けです。',
      glb:'頂点カラーとマテリアルを1ファイルに保存。Blenderなどで直接開けます。拡張表現の再現はビューアーによって異なります。',
      fbx:'頂点カラー付きのFBXです。質感の自動設定には制作キットを選んでください。',
      stl:'単色印刷用。色や質感は含みません。単位はmmです。',
      '3mf':'表面の色を保存します。色別の立体に分ける場合は「多色印刷」を選びます。'
    };
    modal('モデルを書き出す',`
      <div id="assetBox">
        <div class="axPrint"><button id="mpExport">${icon('palette')}多色印刷（3MF・色別STL）</button></div>
        <div class="axFormats" id="format"></div>
        <div id="axDigital">
          <div class="axModel">
            <div class="axStage">
              <canvas id="axPreview" width="360" height="360" aria-label="質感の参考表示。ドラッグで回転"></canvas>
              <div class="motionBar" id="axPlayback">
                <select id="axDemo" aria-label="プレビューの動き">${$('stageMotion').innerHTML}</select>
                <button id="axPlay" title="再生"></button>
              </div>
            </div>
            <div class="axControls">
              <label id="axStyle">質感<select id="surfaceBox">${options}</select></label>
              <label id="axAnimation">アニメーション
                <select id="axMotion">
                  <option value="all">全5種類を同梱</option>
                  ${VoxMotion.labels.map((label,i)=>'<option value="'+VoxMotion.names[i]+'">'+label+'</option>').join('')}
                  <option value="none">静止モデルのみ</option>
                </select>
              </label>
              <label class="axMerge"><input type="checkbox" id="axMerge">面をまとめて軽量化</label>
              <span id="axTip"></span>
            </div>
          </div>
        </div>
        <div id="axSize" role="status"></div>
        <p id="desc"></p>
        <div id="axError" class="warn" role="alert"></div>
        <div class="end"><button id="axCancel">閉じる</button><button class="primary" id="saveModel"></button></div>
      </div>`);
    const root=$('assetBox'),preview=$('axPreview'),box=$('box'),save=$('saveModel');
    const srcModel=model,style=$('surfaceBox'),reduce=$('axMerge');
    const input={N:n,size,dim:model.dim,offset:model.offset,relief:model.relief,packed:pack()};
    const total=input.packed.length;
    let active=null,mini=null,saving=false,pointer=null,angle=yaw,tilt=pitch,af=0;
    style.value=String(kind);
    const motion=$('axMotion'),choices={kit:'all',glb:'none'};
    const demo=$('axDemo'),play=$('axPlay'),painter=ShareArt.painter();
    let demoId=+$('stageMotion').value,scale=1,dy=0,disposed=false;
    const player=VoxMotion.player((id,t)=>{
      if(!current()){player.pause();return}
      const pose=VoxMotion.frame(id,t);
      angle=pose.a;tilt=pose.b;scale=pose.scale;dy=pose.dy;
      paintPreview();
    },engine?32:60);
    function pause(){
      player.pause();motionButton(play,false);
    }
    function playback(explicit=false){
      pause();scale=1;dy=0;
      const choice=choices[format],all=choice==='all';
      $('axPlayback').hidden=!choice||choice==='none';
      demo.hidden=!all;
      demo.value=String(demoId);
      if(!$('axPlayback').hidden&&(explicit||!matchMedia('(prefers-reduced-motion: reduce)').matches)){
        player.play(all?demoId:VoxMotion.names.indexOf(choice),true);
        motionButton(play,true);
      }else paintPreview();
    }
    play.onclick=()=>{
      if(player.playing)pause();
      else{
        player.play(choices[format]==='all'?demoId:VoxMotion.names.indexOf(choices[format]));
        motionButton(play,true);
      }
    };
    demo.onchange=()=>{demoId=+demo.value;playback(true)};
    motion.onchange=()=>{choices[format]=motion.value;info();playback(true)};
    reduce.checked=merge&&!carving()&&!model.relief;reduce.disabled=!!model.relief||carving();
    function current(){return root.isConnected&&box.open&&srcModel===model}
    function stopTask(){
      cancelAnimationFrame(af);pause();
      if(active){active.terminate();active=null}
    }
    function dispose(){
      if(disposed)return;
      disposed=true;stopTask();painter.dispose();
    }
    box.addEventListener('close',dispose,{once:true});
    $('axCancel').onclick=()=>box.close();
    $('mpExport').onclick=()=>{dispose();printLab.open()};
    function execute(job){
      return new Promise((resolve,reject)=>{
        async function local(){
          await new Promise(r=>setTimeout(r,18));
          if(!current())return;
          try{resolve(await Atelier.run(job))}catch(e){reject(e)}
        }
        if(!window.Worker||location.protocol==='file:'){local();return}
        try{
          const w=active=new Worker('./atelier.js');
          w.onmessage=e=>{
            w.terminate();if(active===w)active=null;
            if(e.data.error)reject(Error(e.data.error));else resolve(e.data.value);
          };
          w.onerror=e=>{e.preventDefault();w.terminate();if(active===w)active=null;local()};
          w.postMessage(job);
        }catch{local()}
      });
    }
    function paintPreview(){
      if(!current()||$('axDigital').hidden)return;
      const g=preview.getContext('2d');
      const keep=[mode,mono];
      try{
        mode=0;mono=false;
        g.clearRect(0,0,360,360);
        painter.view(g,180,180+dy*344,344*scale,angle,tilt);
      }finally{[mode,mono]=keep}
    }
    preview.onpointerdown=e=>{if(saving)return;pause();preview.setPointerCapture(e.pointerId);pointer=[e.clientX,e.clientY,angle,tilt]};
    preview.onlostpointercapture=()=>pointer=null;
    preview.onpointermove=e=>{
      if(!pointer)return;
      angle=pointer[2]+(pointer[0]-e.clientX)*.018;tilt=pointer[3]+(e.clientY-pointer[1])*.018;
      cancelAnimationFrame(af);af=requestAnimationFrame(paintPreview);
    };
    function info(){
      if(!current()||saving)return;
      const visual=['kit','glb','fbx'].includes(format);
      const optimized=visual&&reduce.checked;
      const k=optimized?mini:total;
      $('axSize').textContent=dims()+' mm　·　'+(k==null?'面を集計中…':k.toLocaleString()+' 三角形'+(optimized&&k<total?'（'+(100*(1-k/total)).toFixed(1)+'% 減）':''));
      $('axDigital').hidden=!visual;
      $('axStyle').hidden=format==='fbx';
      $('axAnimation').hidden=!(format in choices);
      if(format in choices)motion.value=choices[format];
      $('axTip').textContent=model.relief?'丸みを保つため軽量化はオフです。':carving()?'彫り込みの形を保つため軽量化はオフです。':
        format==='fbx'?'形状と色のみ保存します。':engine?'ドラッグで回転。質感は目安です。':'色だけをプレビューしています。';
      $('desc').textContent=instructions[format]+(visual&&kind===6&&format!=='fbx'?' 虹色の時間変化はUnity版のみです。':'')+
        (visual&&printLab.physical()?' 現在の印刷配色を使用します。':'')+
        (!visual?' 接地とサポートの除去を確認してください。':'');
      if(choices[format]&&choices[format]!=='none'){
        $('desc').append(' ',document.createTextNode(format==='kit'?
          'Unityでは静止版と動くPrefab、Blenderではアクションを生成します。':
          '動きはGLB内のクリップとして保存されます。'));
      }
      save.textContent={kit:'制作キットを保存（ZIP）',glb:'GLB を保存',fbx:'FBX を保存',stl:'STL を保存','3mf':'3MF を保存'}[format];
      select('format',formats.indexOf(format));
    }
    buttons('format',['Unity・Blender','GLB','FBX','STL','表面色 3MF'],formats.indexOf(format),i=>{
      format=formats[i];info();playback()
    });
    style.onchange=()=>{change(+style.value);info();paintPreview()};
    reduce.onchange=()=>{merge=reduce.checked;Works.dirty();info()};
    info();playback();
    if(!carving()&&!model.relief){
      execute({...input,format:'inspect',merge:true}).then(v=>{mini=v*2;info()}).catch(()=>{mini=total;info()});
    }
    save.onclick=async()=>{
      if(saving||!current())return;
      saving=true;stopTask();
      const token=Array.from(crypto.getRandomValues(new Uint8Array(6)),b=>b.toString(16).padStart(2,'0')).join('').toUpperCase();
      const controls=[...root.querySelectorAll('select,input,button')].filter(b=>!b.disabled&&b.id!=='axCancel');
      controls.forEach(b=>b.disabled=true);
      save.textContent='作成中…';$('axCancel').textContent='中止';$('axError').textContent='';
      try{
        const visual=['kit','glb','fbx'].includes(format);
        const blob=await execute({...input,kind,token,format,motion:choices[format],lang:document.documentElement.lang,surfaceLabel:VoxLang.t(Atelier.styles[kind][1]),merge:visual&&reduce.checked});
        if(!current())return;
        const name=format==='kit'?'VoxMitsu_'+token+'.zip':'VoxMitsu_'+size+'mm.'+format;
        const offered=saveBlob(blob,name);
        if(offered){
          saving=false;controls.forEach(b=>b.disabled=false);$('axCancel').textContent='閉じる';info();
        }else{box.close();note('ファイルを作成しました。ダウンロード先をご確認ください。')}
      }catch(e){
        if(!current())return;
        saving=false;controls.forEach(b=>b.disabled=false);$('axCancel').textContent='閉じる';
        $('axError').textContent='作成できませんでした。'+e.message;info();
      }
    };
  }
  return {init,restore,open,get style(){return kind},settings:()=>({kind,merge})};
})();
function exportBox(format){if(!$('export').disabled)digital.open(format)}
initStudio();initMotions();digital.init();printLab.init();sourceUI();buttons("res",resList,2,i=>{if(!Forms.canSample(resList[i]))return;n=resList[i];select('res',i);generate()});buttons('views',['3D','正面','右側面','上面'],0,i=>view(i,true));creator.init();

