"use strict";
// Make the file before the share click so the native share sheet keeps user activation.
function captureImage(initial=0){
  if(!model?.blocks){note('モデルなし');return}
  stop();sparkStart=0;burst=0;schedule();
  const tr=VoxLang.t,box=$('box');
  modal('作品をシェア',`
    <div id="social">
      <section class="socialPreview">
        <canvas id="socialFrame" aria-label="作品のプレビュー"></canvas>
        <img id="socialImage" alt="作品のプレビュー" hidden>
        <video id="socialMovie" aria-label="作品のプレビュー" controls loop playsinline muted hidden></video>
      </section>
      <section class="socialTools">
        <div id="socialTypes" class="socialSwitch"></div>
        <div class="socialOptions">
          <select id="socialRatio" aria-label="縦横比"><option value="square">正方形 1:1</option><option value="tall">縦長 9:16</option></select>
          <select id="socialColor" aria-label="背景"><option value="night">星空</option><option value="day">パステル</option></select>
          <label><input type="checkbox" id="socialLogo" checked>ロゴ</label>
        </div>
        <div class="socialOptions" id="motionTools" hidden>
          <select id="socialMotion" aria-label="動き"></select>
          <select id="gifSize" aria-label="GIFサイズ"><option value="normal">標準</option><option value="small">軽量</option></select>
        </div>
        <div id="socialBuild" hidden><button id="makeMovie">${icon('play')}<span id="buildLabel"></span></button>
          <button id="cancelMovie" hidden>中止</button><progress id="movieProgress" max="8" value="0" hidden></progress>
        </div>
        <div class="socialMain">
          <button id="sendSocial" class="primary" disabled>${icon('share')}<span id="sendMedia"></span></button>
          <button id="saveSocial" disabled>${icon('export')}<span id="socialSaveLabel">画像を保存</span></button>
        </div>
        <div role="status" id="socialState"></div>
        <div class="socialCaption"><label for="socialText">投稿文</label><button id="copyCaption" class="mini flat">投稿文をコピー</button></div>
        <textarea rows="3" id="socialText" maxlength="500"></textarea>
        <section id="xSteps" hidden aria-labelledby="xHeading">
          <strong id="xHeading">Xに作品を添付する</strong>
          <div class="socialMain">
            <button id="copyArt" disabled>① 画像をコピー</button>
            <button id="openPost" disabled>② Xを開く</button>
          </div>
          <p id="xHint" role="status"></p>
        </section>
      </section>
    </div>`);
  const root=$('social'),frame=$('socialFrame'),image=$('socialImage'),movie=$('socialMovie');
  const send=$('sendSocial'),save=$('saveSocial'),state=$('socialState'),caption=$('socialText');
  const steps=$('xSteps'),copy=$('copyArt'),openPost=$('openPost'),hint=$('xHint');
  const create=$('makeMovie'),cancel=$('cancelMovie'),progress=$('movieProgress');
  const labels=['正面','横','上'].map(tr),settings={format:initial,portrait:false,light:mode===2,brand:initial!==1,angle:[yaw,pitch]};
  const branding=[true,false,true,true];
  $('socialMotion').innerHTML=VoxMotion.labels.map((label,i)=>'<option value="'+i+'">'+label+'</option>').join('');
  const helper=typeof BrowserGuide!=='undefined'?BrowserGuide:null;
  const download=!helper||helper.canDownload();
  const canRecord=!!(window.MediaRecorder&&frame.captureStream);
  if(helper&&(helper.kind||!download))helper.link(root.querySelector('.socialTools'));
  $('socialMotion').value=$('stageMotion').value;
  const painter=ShareArt.painter();
  const previewPlayer=VoxMotion.player((id,t)=>{
    if(!alive()||session){previewPlayer.pause();return}
    render(8*t);
  },65);
  let revision=0,file=null,objectURL=null,session=null,render=null,disposed=false;
  const alive=()=>!disposed&&root.isConnected&&box.open;
  const controls=()=>root.querySelectorAll('#socialTypes button,.socialOptions input,.socialOptions select');
  caption.value=tr('見る角度で絵柄が変わる立体を作りました！')+'\n#VoxMitsu\n'+tr('作成アプリ')+' https://chihaya369.github.io/voxmitsu/start.html?guide=1';
  function say(message){state.textContent=message}
  let prepared='',canCopy=false;
  function prepareX(method=''){
    prepared=method;
    openPost.disabled=!method;
    copy.hidden=!canCopy;
    copy.disabled=!file;
    openPost.textContent=canCopy?'② Xを開く':'Xの投稿画面を開く';
    const mobile=navigator.maxTouchPoints>0&&!matchMedia('(pointer:fine)').matches;
    if(method==='clipboard'){
      hint.textContent=mobile?'画像をコピーしました。Xの投稿欄を長押しして貼り付け、画像を確認してください。':
        '画像をコピーしました。Xの投稿文の末尾をクリックし、Ctrl+V（Macは⌘V）で貼り付けてください。';
    }else if(method==='download'){
      hint.textContent='Xの投稿欄の画像アイコンから、保存したファイルを添付してください。';
      openPost.textContent='Xの投稿画面を開く';
    }else if(canCopy){
      hint.textContent='画像は自動添付されません。コピーしてから、Xの投稿欄に貼り付けてください。';
    }else{
      hint.textContent=file?.type==='video/webm'?'この動画はWebMです。Xで添付できない場合は画像をお使いください。':
        '先に作品を保存し、Xの投稿欄の画像アイコンから添付してください。';
    }
  }
  function revoke(){
    movie.pause();movie.removeAttribute('src');movie.load();image.removeAttribute('src');
    if(objectURL)URL.revokeObjectURL(objectURL);
    objectURL=null;file=null;send.disabled=save.disabled=true;
    steps.hidden=true;openPost.disabled=copy.disabled=true;prepared='';canCopy=false;
    movie.hidden=image.hidden=true;frame.hidden=false;
  }
  function ready(blob,video){
    if(!blob?.size){say(video?'動画を作成できませんでした。画像をお試しください。':'画像を生成できませんでした');return}
    const gif=settings.format===3;
    const type=gif?'image/gif':video?(blob.type.includes('mp4')?'video/mp4':'video/webm'):'image/png';
    const name='VoxMitsu-'+(gif||video?VoxMotion.names[settings.motion]:['views','photo'][settings.format])+'.'+type.split('/')[1];
    let shareable=true;
    try{file=new File([blob],name,{type})}
    catch{file=blob;shareable=false}
    objectURL=URL.createObjectURL(file);
    const preview=video?movie:image;
    preview.src=objectURL;preview.hidden=false;frame.hidden=true;
    save.hidden=!download;save.disabled=!download;
    try{canCopy=type==='image/png'&&!!(navigator.clipboard?.write&&window.ClipboardItem)}catch{canCopy=false}
    steps.hidden=false;
    prepareX();
    let supported=false;
    try{supported=!!(shareable&&navigator.share&&navigator.canShare?.({files:[file]}))}catch{}
    send.hidden=!supported;send.disabled=!supported;
    save.classList.toggle('primary',!supported);
    steps.hidden=!download&&!canCopy;
    if(!video&&(!download||helper?.kind))say('保存できない場合は、プレビューを長押しして画像を保存してください。');
    else if(!download&&!supported)say('このブラウザではファイルを保存できません。');
    else say(supported?'': '保存した画像や動画をSNSで選んでください。');
    if(gif){
      $('socialBuild').hidden=true;
      say('GIF · '+(file.size/1e6).toFixed(2)+' MB'+(state.textContent?'　'+tr(state.textContent):''));
      if(!settings.compact&&file.size>5000000)say(state.textContent+' '+tr('容量を減らすには「軽量」を選んでください。'));
    }else if(video){
      create.hidden=true;
      $('socialBuild').hidden=true;
      movie.play().catch(()=>{});
    }
  }
  function refresh(){
    previewPlayer.pause();
    const v=++revision;
    revoke();say('');
    settings.portrait=$('socialRatio').value==='tall';
    settings.light=$('socialColor').value==='day';settings.brand=$('socialLogo').checked;
    const video=settings.format===2,gif=settings.format===3;
    settings.motion=Number($('socialMotion').value)||0;
    settings.compact=$('gifSize').value==='small';
    $('motionTools').hidden=!video&&!gif;
    $('gifSize').hidden=!gif;
    $('buildLabel').textContent=gif?'GIFを作る（6秒）':'動画を作る（8秒）';
    $('sendMedia').textContent=gif?'GIFを共有':video?'動画を共有':'画像を共有';
    $('socialBuild').hidden=!gif&&(!video||!canRecord);
    $('socialSaveLabel').textContent=gif?'GIFを保存':video?'動画を保存':'画像を保存';
    send.hidden=!navigator.share;save.hidden=!download;create.hidden=false;
    create.disabled=true;
    root.classList.toggle('socialTall',settings.portrait);
    select('socialTypes',settings.format);
    requestAnimationFrame(()=>{
      if(!alive()||v!==revision)return;
      try{
        render=ShareArt.compose(frame,painter,settings,labels);
        if(video||gif){
          if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
            previewPlayer.play(settings.motion,true,gif?6:8);
          if(video&&!canRecord)say('このブラウザでは動画を作れません。画像をお試しください。');
          else {create.disabled=false;say('作成中はこの画面を開いたままにしてください。')}
        }else frame.toBlob(b=>{if(alive()&&v===revision)ready(b,false)},'image/png');
      }catch{say('画像を生成できませんでした')}
    });
  }
  buttons('socialTypes',['3方向カード','今の角度','回転動画','GIF'],initial,k=>{
    branding[settings.format]=$('socialLogo').checked;
    settings.format=k;$('socialLogo').checked=branding[k];refresh();
  });
  $('socialColor').value=settings.light?'day':'night';
  $('socialLogo').checked=settings.brand;
  for(const id of ['socialLogo','socialRatio','socialColor','socialMotion','gifSize'])$(id).onchange=refresh;
  function finish(job,blob,reason){
    if(!job||session!==job)return;
    session=null;
    cancelAnimationFrame(job.raf);clearTimeout(job.deadline);
    if(job.recorder&&job.recorder.state!=='inactive')try{job.recorder.stop()}catch{}
    job.stream?.getTracks().forEach(t=>t.stop());
    if(!alive())return;
    for(const node of controls())node.disabled=false;
    create.hidden=false;cancel.hidden=progress.hidden=true;
    if(blob?.size)ready(blob,settings.format===2);
    else{
      if(reason) say(reason);else say('動画の作成を中止しました。');
    }
  }
  function makeGIF(){
    if(session||!render||settings.format!==3)return;
    const job=session={},count=settings.compact?60:75,delay=settings.compact?10:8;
    const samples=12;
    let i=-samples,encoder;
    for(const node of controls())node.disabled=true;
    create.hidden=true;cancel.hidden=progress.hidden=false;progress.value=0;
    say('作成中はこの画面を開いたままにしてください。');
    function tick(){
      if(session!==job)return;
      if(!alive()||document.hidden)return finish(job);
      try{
        encoder??=loopGIF(frame,t=>render(8*t),count,delay);
        if(i<0)encoder.sample(Math.floor((samples+i)*count/samples));
        else encoder.frame(i);
        progress.value=8*(++i+samples)/(count+samples);
        if(i===count)return finish(job,encoder.finish());
        job.raf=requestAnimationFrame(tick);
      }catch{finish(job,null,'GIFを作成できませんでした。解像度を下げてお試しください。')}
    }
    job.raf=requestAnimationFrame(tick);
  }
  function record(){
    if(session||!render||settings.format!==2)return;
    const job=session={parts:[]};
    const failure=()=>finish(job,null,'動画を作成できませんでした。画像をお試しください。');
    try{
      movie.hidden=true;frame.hidden=false;
      job.stream=frame.captureStream(30);
      const types=['video/mp4;codecs=avc1.42E01F','video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm',''];
      for(const mimeType of types){
        try{
          if(mimeType&&MediaRecorder.isTypeSupported&&!MediaRecorder.isTypeSupported(mimeType))continue;
          job.recorder=new MediaRecorder(job.stream,{...(mimeType?{mimeType}:{}),videoBitsPerSecond:5000000});
          break;
        }catch{}
      }
      const rec=job.recorder;
      if(!rec)throw Error();
      for(const node of controls())node.disabled=true;
      create.hidden=true;cancel.hidden=progress.hidden=false;progress.value=0;
      say('作成中はこの画面を開いたままにしてください。');
      rec.onerror=failure;
      rec.ondataavailable=e=>{if(e.data.size&&session===job)job.parts.push(e.data)};
      rec.onstop=()=>{
        if(session!==job)return;
        if(!job.complete||!job.parts.length)return failure();
        const type=rec.mimeType||job.parts[0].type;
        if(!/^video\/(mp4|webm)/i.test(type))return failure();
        finish(job,new Blob(job.parts,{type}));
      };
      rec.start();render(0);
      const start=performance.now();
      function tick(){
        if(session!==job)return;
        if(!alive()||document.hidden)return finish(job);
        try{
          const t=Math.min(8,(performance.now()-start)/1000);
          render(t);progress.value=t;
          if(t>=8){job.complete=true;rec.stop()}
          else job.raf=requestAnimationFrame(tick);
        }catch{failure()}
      }
      job.raf=requestAnimationFrame(tick);
      job.deadline=setTimeout(failure,19000);
    }catch{failure()}
  }
  create.onclick=()=>{previewPlayer.pause();settings.format===3?makeGIF():record()};cancel.onclick=()=>finish(session);
  const pause=()=>{if(document.hidden&&session)finish(session)};
  document.addEventListener('visibilitychange',pause);
  box.addEventListener('close',()=>{
    disposed=true;revision++;previewPlayer.pause();finish(session);
    document.removeEventListener('visibilitychange',pause);
    revoke();painter.dispose();schedule();
  },{once:true});
  save.onclick=()=>{
    if(!file||!download)return;
    try{
      const suffix=file.type.split('/')[1];
      saveBlob(file,file.name||'VoxMitsu.'+suffix);
      prepareX('download');
      if(helper?.kind)say(file.type==='image/png'?'保存できない場合は、プレビューを長押しして画像を保存してください。':'保存先にファイルがあることを確認してから閉じてください。');
    }catch{say('このブラウザではファイルを保存できません。')}
  };
  send.onclick=async()=>{
    if(!file)return;
    // Some targets discard the attachment when both text and files are sent.
    try{
      await navigator.share({files:[file]});
    }catch(e){
      if(e.name!=='AbortError')say('シェアできませんでした。ファイルを保存してSNSに添付してください。');
    }
  };
  copy.onclick=async()=>{
    if(!file||!canCopy||copy.disabled)return;
    const current=file;
    copy.disabled=openPost.disabled=true;
    try{
      await navigator.clipboard.write([new ClipboardItem({'image/png':current})]);
      if(alive()&&file===current){say('');prepareX('clipboard')}
    }catch{
      if(!alive()||file!==current)return;
      canCopy=false;prepareX(prepared==='download'?'download':'');
      if(!download){steps.hidden=true;say('保存できない場合は、プレビューを長押しして画像を保存してください。')}
      else hint.textContent='画像をコピーできませんでした。画像を保存してXで添付してください。';
    }
  };
  $('copyCaption').onclick=async()=>{
    if(prepared==='clipboard')prepareX();
    try{await navigator.clipboard.writeText(caption.value);say('投稿文をコピーしました')}
    catch{caption.focus();caption.select();say('選択した投稿文をコピーしてください。')}
  };
  openPost.onclick=()=>{
    if(!file||!prepared||openPost.disabled)return;
    window.open('https://x.com/intent/tweet?text='+encodeURIComponent(caption.value),'_blank','noopener,noreferrer');
  };
  refresh();
}
