"use strict";
// Detection is a hint for help text only. Actual actions use feature checks.
const BrowserGuide=(()=>{
  function identify(ua,ref,installed){
    if(installed)return '';
    if(/\bLine\/[\d.]+/i.test(ua))return 'line';
    if(/\b(?:Twitter(?:Android| for iPhone| for iPad)?|XAndroid|X-iOS)\b/i.test(ua))return 'x';
    if(/\b(?:Instagram|FBAN|FBAV|FB_IAB|Messenger|MicroMessenger|TikTok|BytedanceWebview|LinkedInApp|KAKAOTALK|GSA|wv)\b/i.test(ua))return 'app';
    if(/iPhone|iPad|iPod/i.test(ua)&&/AppleWebKit/i.test(ua)&&!/Safari|CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua))return 'app';
    // Some app browsers use the default browser's UA. Do not change download
    // behavior just because a visit comes from a social network.
    if(/Android|iPhone|iPad|iPod/i.test(ua)&&/^https:\/\/(?:[\w-]+\.)*(?:t\.co|x\.com|twitter\.com|instagram\.com|line\.me)\//i.test(ref))return 'link';
    return '';
  }
  const guided=!standalone()&&new URL(location.href).searchParams.get('guide')==='1';
  const kind=identify(navigator.userAgent,document.referrer,standalone())||(guided?'link':'');
  const embedded=!!kind&&kind!=='link';
  const url=new URL('start.html',location.href).href;
  const canDownload=()=> 'download' in document.createElement('a');
  function canSend(file){
    try{return !!(file&&navigator.share&&navigator.canShare?.({files:[file]}))}catch{return false}
  }
  function sheet(title,content){
    const dialog=document.createElement('dialog');
    dialog.className='browserSheet';
    const heading=document.getElementById('browserHeading')?'browserSubheading':'browserHeading';
    dialog.setAttribute('aria-labelledby',heading);
    dialog.innerHTML='<div class="between"><h2 id="'+heading+'"></h2><button type="button" class="flat square" aria-label="閉じる">'+icon('x')+'</button></div>'+content;
    dialog.querySelector('h2').textContent=title;
    dialog.querySelector('button').onclick=()=>dialog.close();
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    document.body.append(dialog);
    dialog.showModal();
    return dialog;
  }
  function copyControl(button,field,status){
    button.onclick=async()=>{
      try{
        await navigator.clipboard.writeText(field.value);
        status.textContent='コピーしました。';
      }catch{
        if(!field.isConnected)return;
        field.focus();field.select();field.setSelectionRange(0,field.value.length);
        status.textContent='選択した内容を長押ししてコピーしてください。';
      }
    };
  }
  function guide(){
    const d=sheet('外部ブラウザで開く',`
      <p>リンクで開くのはアプリだけです。作品は自動で移りません。</p>
      <p>制作中なら、先に「マイ作品」からファイルに保存し、移動先で「作品を開く」を選んでください。</p>
      ${kind==='line'?'<a class="externalLink" target="_blank" rel="noopener noreferrer">LINEから外部ブラウザで開く</a>':''}
      <p>アプリの「…」や共有メニューからブラウザで開きます。項目がなければ、下のURLをSafariやChromeに貼り付けてください。</p>
      <input type="text" dir="ltr" readonly aria-label="アプリのURL">
      <p>URLをコピーすると、先にコピーした作品データは上書きされます。</p>
      <button class="primary wide" data-copy>URLをコピー</button>
      <p role="status"></p>
      <button class="wide" data-stay>ここで続ける</button>`);
    if(kind==='line')d.querySelector('a').href=url+'?openExternalBrowser=1';
    const field=d.querySelector('input');
    field.value=url;
    copyControl(d.querySelector('[data-copy]'),field,d.querySelector('[role=status]'));
    d.querySelector('[data-stay]').onclick=()=>d.close();
  }
  function link(parent){
    const b=document.createElement('button');
    b.type='button';b.className='browserHelp';b.setAttribute('aria-haspopup','dialog');
    b.textContent='外部ブラウザで開く';b.onclick=guide;
    parent.append(b);
  }
  function init(){
    if(!kind)return;
    for(const parent of [document.querySelector('.showActions'),document.querySelector('#creator .intro')]){
      const note=document.createElement('div');
      note.className='browserNotice';
      note.innerHTML='<span>作品はブラウザごとに保存されます。</span>';
      link(note);parent.append(note);
    }
  }
  // A real tap on a download link keeps user activation even after a worker export.
  function offer(blob,name,force=false){
    if(!force&&!embedded&&!guided&&canDownload())return false;
    let file;
    try{file=new File([blob],name,{type:blob.type})}catch{}
    const d=sheet('ファイルを保存',`
      <p data-user-file dir="auto"></p>
      <a class="externalLink" hidden>ダウンロード</a>
      <button class="primary wide" hidden data-send>ファイルを共有</button>
      <p role="status">保存先にファイルがあることを確認してから閉じてください。</p>
      <div data-extra></div>`);
    d.querySelector('[data-user-file]').textContent=name;
    const a=d.querySelector('a'),send=d.querySelector('[data-send]'),status=d.querySelector('[role=status]');
    if(canDownload()){
      const href=URL.createObjectURL(blob);
      a.href=href;a.download=name;a.hidden=false;
      d.addEventListener('close',()=>setTimeout(()=>URL.revokeObjectURL(href),30000),{once:true});
    }
    if(canSend(file)){
      send.hidden=false;
      send.onclick=async()=>{
        try{await navigator.share({files:[file]})}
        catch(e){if(e.name!=='AbortError')status.textContent='共有できませんでした。別の保存方法をお試しください。'}
      };
    }
    if(a.hidden&&send.hidden)status.textContent='このブラウザではファイルを保存できません。';
    const extra=d.querySelector('[data-extra]');
    if(name.endsWith('.json')){
      extra.innerHTML='<details><summary>保存できないときは作品データをコピー</summary><p>元画像を含みます。移動先の「作品を開く」で貼り付けてください。SNSには貼らないでください。</p><textarea readonly aria-label="作品データ" dir="ltr" rows="2"></textarea><button class="wide" disabled>作品データをコピー</button><p role="status"></p></details>';
      const details=extra.querySelector('details'),field=extra.querySelector('textarea'),b=extra.querySelector('button');
      details.ontoggle=async()=>{
        if(!details.open||!b.disabled)return;
        try{field.value=await blob.text();b.disabled=false}
        catch{status.textContent='保存できません。ファイルに保存してください。'}
      };
      copyControl(b,field,extra.querySelector('[role=status]'));
      if(force||a.hidden&&send.hidden)details.open=true;
    }
    if(!name.endsWith('.json'))link(extra);
    return true;
  }
  return {identify,kind,embedded,canDownload,init,guide,link,offer};
})();
