// Local projects use one atomic transaction for the thumbnail and the editable data.
// Only small metadata is read when browsing the shelf.
const Works = (()=>{
  let dbPromise, id, title='', timer, changed=false, sequence=0;
  const newId=()=>Array.from(crypto.getRandomValues(new Uint32Array(4)),x=>x.toString(36)).join('-');
  const status=key=>{ $('saveStatus').textContent=key };
  function database(){
    if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
      const req=indexedDB.open('VoxMitsuProjects',1);
      req.onupgradeneeded=()=>{
        req.result.createObjectStore('covers',{keyPath:'id'});
        req.result.createObjectStore('projects');
      };
      req.onerror=()=>reject(req.error);
      req.onsuccess=()=>{
        const db=req.result;
        db.onversionchange=()=>{db.close();dbPromise=null};
        resolve(db);
      };
    }).catch(e=>{dbPromise=null;throw e});
    return dbPromise;
  }
  async function operation(action,key,cover,data){
    const db=await database();
    return new Promise((resolve,reject)=>{
      const editing=action==='put'||action==='remove';
      const tx=db.transaction(['covers','projects'],editing?'readwrite':'readonly');
      const covers=tx.objectStore('covers'),projects=tx.objectStore('projects');
      let response;
      tx.onabort=()=>reject(tx.error);
      tx.oncomplete=()=>resolve(response?.result);
      if(action==='list')response=covers.getAll();
      if(action==='get')response=projects.get(key);
      if(action==='put'){covers.put(cover);projects.put(data,key)}
      if(action==='remove'){covers.delete(key);projects.delete(key)}
    });
  }
  function snapshot(key,name,auto){
    const image=canvas(240);image.height=80;
    const g=image.getContext('2d');g.imageSmoothingEnabled=false;
    for(let j=0;j<3;j++)g.drawImage($('src'+j),80*j+3,3,74,74);
    const cover={id:key,auto,name,time:Date.now(),thumb:image.toDataURL(),n,size};
    return operation('put',key,cover,projectData());
  }
  function begin(item){
    flush();
    id=item?.auto?item.id:newId();
    title=item?.name||'';
    sequence++;
  }
  function dirty(){
    if(!model||!id)return;
    changed=true;sequence++;
    clearTimeout(timer);timer=setTimeout(flush,480);
    status('保存中…');
  }
  async function flush(){
    if(!changed)return;
    clearTimeout(timer);changed=false;
    const current=sequence;
    try{
      await snapshot(id,title,true);
      if(current===sequence)status('自動保存済み');
    }catch{
      if(current===sequence){changed=true;status('保存できません。ファイルに保存してください。')}
    }
  }
  function open(save=false){
    flush();
    const editing=!!model&&!document.body.classList.contains('creating');
    modal('マイ作品',`
      <div id="myWorks">
        <p>立体を作成した後の変更は、このブラウザに自動保存されます。サイトデータを消すと作品も消えます。大切な作品はファイルにも保存してください。</p>
        ${editing?`<div class="saveCopy"><input id="copyName" placeholder="作品名" aria-label="作品名" maxlength="40" autocomplete="off"><button id="keepCopy" class="primary">名前を付けて保存</button></div>`:''}
        <div class="fileActions">
          <button id="importWork">${icon('folder')}ファイルを開く</button>
          ${editing?'<button id="storeFile">'+icon('save')+'ファイルに保存</button>':''}
        </div>
        <details class="pasteWork"><summary>作品データを貼り付けて開く</summary>
          <textarea id="pastedProject" dir="ltr" autocomplete="off" spellcheck="false" aria-label="作品データ" rows="3"></textarea>
          <button class="wide" id="readProject">貼り付けた作品を開く</button>
        </details>
        <p id="workMessage" role="status"></p><div id="workGrid"></div>
      </div>`);
    const root=$('myWorks'),message=$('workMessage'),grid=$('workGrid'),name=$('copyName');
    let serial=0;
    if(editing){
      name.value=title;
      if(save)name.focus();
      $('storeFile').onclick=()=>{
        if(!saveProject(name.value.trim()||title||'VoxMitsu'))message.textContent='ファイルを作成しました。ダウンロード先をご確認ください。';
      };
      $('keepCopy').onclick=async e=>{
        const key=newId(),value=name.value.trim()||new Date().toLocaleString(document.documentElement.lang);
        e.target.disabled=true;
        try{
          await snapshot(key,value,false);
          if(!root.isConnected)return;
          title=value;name.value=value;dirty();flush();
          await list();message.textContent='コピーを保存しました';
        }catch{message.textContent='保存できません。ファイルに保存してください。'}
        finally{e.target.disabled=false}
      };
    }
    $('importWork').onclick=()=>$('project').click();
    $('readProject').onclick=()=>importProject(new Blob([$('pastedProject').value],{type:'application/json'}),true);
    if(BrowserGuide.kind)BrowserGuide.link(root.querySelector('.fileActions'));
    if(editing){
      const backup=document.createElement('button');
      backup.className='flat';backup.textContent='作品データをコピー';
      backup.onclick=()=>saveProject(name.value.trim()||title||'VoxMitsu',true);
      root.querySelector('.pasteWork').before(backup);
    }
    function card(item){
      const tile=document.createElement('article'),open=document.createElement('button');
      open.className='workCard';
      open.innerHTML='<img alt=""><strong></strong><small></small><span></span>';
      open.querySelector('img').src=item.thumb;
      const strong=open.querySelector('strong');
      if(item.name){strong.setAttribute('data-user-file','');strong.textContent=item.name}
      else strong.textContent='下書き';
      open.querySelector('small').textContent=new Date(item.time).toLocaleString(document.documentElement.lang,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})+' · '+item.n+'³';
      open.querySelector('span').textContent=item.id===id?'編集中の作品に戻る':item.auto?'自動保存':'保存した作品';
      open.onclick=async()=>{
        const request=++workRequest;
        if(item.id===id){
          $('box').close();
          if(!$('showcase').hidden)$('showGo').click();
          if(document.body.classList.contains('creating'))$('backWork').click();
          return;
        }
        open.disabled=true;
        try{
          const data=await operation('get',item.id);
          if(request===workRequest)await loadWork(data,item,root,request);
        }catch{if(request===workRequest)message.textContent='作品を開けませんでした。'}
        finally{open.disabled=false}
      };
      tile.append(open);
      if(item.id!==id){
        const remove=document.createElement('button');remove.className='deleteWork flat';
        remove.textContent='削除';
        remove.onclick=async()=>{
          if(!confirm(VoxLang.t('この端末から作品を削除しますか？元に戻せません。')))return;
          try{await operation('remove',item.id);await list()}
          catch{message.textContent='削除できませんでした。'}
        };
        tile.append(remove);
      }
      return tile;
    }
    async function list(){
      const turn=++serial;
      try{
        const items=await operation('list');
        if(turn!==serial||!root.isConnected)return;
        items.sort((a,b)=>b.time-a.time);
        grid.replaceChildren(...items.map(card));
        message.textContent=items.length?'':'まだ保存した作品はありません。';
      }catch{message.textContent='このブラウザでは端末内の保存を利用できません。ファイルをご利用ください。'}
    }
    list();
  }
  function init(){
    $('showOpen').onclick=$('openWork').onclick=$('workShelf').onclick=()=>open();
    window.addEventListener('pagehide',flush);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
  }
  return {open,init,begin,dirty,flush};
})();
