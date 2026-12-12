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
        <div id="socialBuild" hidden><button id="makeMovie">${icon('play')}回転動画を作る（8秒）</button>
          <button id="cancelMovie" hidden>中止</button><progress id="movieProgress" max="8" value="0" hidden></progress>
        </div>
        <div class="socialMain">
          <button id="sendSocial" class="primary" disabled>${icon('share')}シェア</button>
          <button id="saveSocial" disabled>${icon('export')}<span id="socialSaveLabel">画像を保存</span></button>
        </div>
        <div role="status" id="socialState"></div>
        <div class="socialCaption"><label for="socialText">投稿文</label><button id="copyCaption" class="mini flat">投稿文をコピー</button></div>
        <textarea rows="3" id="socialText" maxlength="500"></textarea>
        <button id="openPost" class="wide">Xの投稿画面を開く</button>
        <p>画像・動画は保存してからXで添付してください。投稿文のリンクはアプリを開きます。</p>
      </section>
    </div>`);
  const root=$('social'),frame=$('socialFrame'),image=$('socialImage'),movie=$('socialMovie');
  const send=$('sendSocial'),save=$('saveSocial'),state=$('socialState'),caption=$('socialText');
  const create=$('makeMovie'),cancel=$('cancelMovie'),progress=$('movieProgress');
  const labels=['正面','横','上'].map(tr),settings={format:initial,portrait:false,light:mode===2,brand:initial!==1,angle:[yaw,pitch]};
  const branding=[true,false,true];
  const canRecord=!!(window.MediaRecorder&&frame.captureStream);
  const painter=ShareArt.painter();
  let revision=0,file=null,objectURL=null,session=null,render=null,disposed=false;
  const alive=()=>!disposed&&root.isConnected&&box.open;
  const controls=()=>root.querySelectorAll('#socialTypes button,.socialOptions input,.socialOptions select');
  caption.value=tr('見る角度で絵柄が変わる立体を作りました！')+'\n#VoxMitsu\nhttps://chihaya369.github.io/voxmitsu/start.html';
  function say(message){state.textContent=message}
  function revoke(){
    movie.pause();movie.removeAttribute('src');movie.load();image.removeAttribute('src');
    if(objectURL)URL.revokeObjectURL(objectURL);
    objectURL=null;file=null;send.disabled=save.disabled=true;
    movie.hidden=image.hidden=true;frame.hidden=false;
  }
  function ready(blob,video){
    if(!blob?.size){say(video?'動画を作成できませんでした。画像をお試しください。':'画像を生成できませんでした');return}
    const type=video?(blob.type.includes('mp4')?'video/mp4':'video/webm'):'image/png';
    const name='VoxMitsu-'+['views','photo','spin'][settings.format]+'.'+type.split('/')[1];
    file=new File([blob],name,{type});
    objectURL=URL.createObjectURL(file);
    const preview=video?movie:image;
    preview.src=objectURL;preview.hidden=false;frame.hidden=true;
    save.disabled=false;
    let supported=false;
    try{supported=!!(navigator.share&&navigator.canShare?.({files:[file]}))}catch{}
    send.hidden=!supported;send.disabled=!supported;
    save.classList.toggle('primary',!supported);
    say(supported?'': '保存した画像や動画をSNSで選んでください。');
    if(video){
      create.hidden=true;
      $('socialBuild').hidden=true;
      movie.play().catch(()=>{});
    }
  }
  function refresh(){
    const v=++revision;
    revoke();say('');
    settings.portrait=$('socialRatio').value==='tall';
    settings.light=$('socialColor').value==='day';settings.brand=$('socialLogo').checked;
    const video=settings.format===2;
    $('socialBuild').hidden=!video||!canRecord;
    $('socialSaveLabel').textContent=video?'動画を保存':'画像を保存';
    send.hidden=!navigator.share;create.hidden=false;
    create.disabled=true;
    root.classList.toggle('socialTall',settings.portrait);
    select('socialTypes',settings.format);
    requestAnimationFrame(()=>{
      if(!alive()||v!==revision)return;
      try{
        render=ShareArt.compose(frame,painter,settings,labels);
        if(video){
          if(!canRecord)say('このブラウザでは動画を作れません。画像をお試しください。');
          else {create.disabled=false;say('作成中はこの画面を開いたままにしてください。')}
        }else frame.toBlob(b=>{if(alive()&&v===revision)ready(b,false)},'image/png');
      }catch{say('画像を生成できませんでした')}
    });
  }
  buttons('socialTypes',['3方向カード','今の角度','回転動画'],initial,k=>{
    branding[settings.format]=$('socialLogo').checked;
    settings.format=k;$('socialLogo').checked=branding[k];refresh();
  });
  $('socialColor').value=settings.light?'day':'night';
  $('socialLogo').checked=settings.brand;
  for(const id of ['socialLogo','socialRatio','socialColor'])$(id).onchange=refresh;
  function finish(job,blob,reason){
    if(!job||session!==job)return;
    session=null;
    cancelAnimationFrame(job.raf);clearTimeout(job.deadline);
    if(job.recorder&&job.recorder.state!=='inactive')try{job.recorder.stop()}catch{}
    job.stream?.getTracks().forEach(t=>t.stop());
    if(!alive())return;
    for(const node of controls())node.disabled=false;
    create.hidden=false;cancel.hidden=progress.hidden=true;
    if(blob?.size)ready(blob,true);
    else{
      if(reason) say(reason);else say('動画の作成を中止しました。');
    }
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
  create.onclick=record;cancel.onclick=()=>finish(session);
  const pause=()=>{if(document.hidden&&session)finish(session)};
  document.addEventListener('visibilitychange',pause);
  box.addEventListener('close',()=>{
    disposed=true;revision++;finish(session);
    document.removeEventListener('visibilitychange',pause);
    revoke();painter.dispose();schedule();
  },{once:true});
  save.onclick=()=>{if(file)saveBlob(file,file.name)};
  send.onclick=async()=>{
    if(!file)return;
    const payload={files:[file]},withText={...payload,text:caption.value};
    try{
      await navigator.share(caption.value&&navigator.canShare(withText)?withText:payload);
    }catch(e){
      if(e.name!=='AbortError')say('シェアできませんでした。ファイルを保存してSNSに添付してください。');
    }
  };
  $('copyCaption').onclick=async()=>{
    try{await navigator.clipboard.writeText(caption.value);say('投稿文をコピーしました')}
    catch{caption.focus();caption.select();say('選択した投稿文をコピーしてください。')}
  };
  $('openPost').onclick=()=>window.open('https://twitter.com/intent/tweet?text='+encodeURIComponent(caption.value),'_blank','noopener,noreferrer');
  refresh();
}
