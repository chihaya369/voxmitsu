"use strict";
const creator=(()=>{
  const slots=[];
  let hasWork=false;
  const mayReplace=()=>!hasWork||confirm(VoxLang.t("編集中の立体を置き換えますか？ 未保存の変更は失われます。"));
  function enter(){
    if(!$('showcase').hidden)$('showGo').click();
    slots.forEach(s=>s.clear());hasWork=true;
    document.body.classList.remove("creating");
    window.scrollTo(0,0);
    document.querySelector('aside').scrollTop=0;
    pane(0);
    schedule();
  }
  function info(){
    const busy=slots.some(x=>x.busy),bad=slots.some(x=>x.invalid),count=slots.filter(x=>x.source).length;
    $('makeModel').disabled=busy||bad||!count;
    $('makeInfo').textContent=busy?'画像を読み込み中…':bad?'読み取れない面を変更するか、クリアしてください。':
      count===3?'3面の準備ができました。':count?'空いている面には'+names[slots.findIndex(s=>s.source)]+'と同じ絵柄を使います。':'1面から試せます。空いた面には同じ絵柄が入ります。';
  }
  function make(i){
    const el=document.createElement('article'),label=names[i];
    el.style.setProperty('--face',hues[i]);
    el.innerHTML='<div class="between"><h2><i class="dot"></i>'+label+'</h2><button class="clear flat" aria-label="'+label+'をクリア">'+icon('x')+'</button></div>'+
      '<div class="faceTile"><canvas hidden></canvas><svg viewBox="0 0 100 100" aria-hidden="true">'+
      ['M12 28 50 48V91L12 70Z','M50 48 88 28V70L50 91Z','M12 28 50 8 88 28 50 48Z'].map((d,k)=>'<path d="'+d+'" stroke="#fff" stroke-width="3" stroke-linejoin="round" fill="'+(i===k?'currentColor':['#d4def1','#bac9e4','#e0e8f6'][k])+'"/>').join('')+'</svg></div>'+
      '<div class="faceTools"><input type="text" maxlength="12" aria-label="'+label+'の文字" placeholder="文字を入力　例 '+['夢','空','星'][i]+'" autocomplete="off">'+
      '<div class="facePick"><button aria-label="'+label+'に画像を追加">'+icon('folder')+'画像</button><button aria-label="'+label+'に手描き">'+icon('edit')+'手描き</button></div></div>'+
      '<input type="file" hidden accept="image/png,image/jpeg,image/webp"><small role="status"></small>';
    $('faceInputs').append(el);
    const get=s=>el.querySelector(s),text=get('[type=text]'),file=get('[type=file]'),art=get('canvas'),empty=get('.faceTile svg'),clear=get('.clear'),status=get('small');
    const slot={source:null,busy:false,invalid:false};
    let seq=0;
    function set(source,error=''){
      seq++;slot.busy=false;
      const pixels=source?rasterInput(source,64):null;
      if(pixels&&!pixels.some(Boolean))error='形が見えません。太い文字や絵をお試しください。';
      slot.source=error?null:source;
      slot.invalid=!!error;
      status.textContent=error||'';
      status.hidden=!error;
      clear.disabled=!source&&!error&&!text.value;
      if(source?.type==='image'&&!error)text.value='';
      art.hidden=!slot.source;empty.style.display=slot.source?'none':'';
      if(slot.source)paint(art,pixels,64);
      el.classList.toggle('filled',!!slot.source);
      info();
    }
    slot.clear=()=>{text.value='';set(null)};
    clear.onclick=slot.clear;
    text.oninput=()=>set(text.value.trim()?{type:'text',text:text.value.trim(),color:hues[i]}:null);
    async function load(f){
      const id=++seq;
      slot.busy=true;clear.disabled=false;info();
      const url=URL.createObjectURL(f);
      try{
        if(!/^image\/(png|jpe?g|webp|heic|heif)$/i.test(f.type)||f.size>32e6)throw Error();
        const img=await decode(url);
        if(id!==seq)return;
        const k=Math.min(1,1024/Math.max(img.width,img.height));
        const c=canvas(Math.max(1,Math.round(k*img.width)));
        c.height=Math.max(1,Math.round(k*img.height));
        const g=c.getContext('2d');g.drawImage(img,0,0,c.width,c.height);
        const source={type:'image',name:f.name,userFile:true,image:c,mode:g.getImageData(0,0,1,1).data[3]<128?0:1,level:235,color:hues[i],stretch:true};
        if(source.mode&&!rasterInput(source,64).some(Boolean))source.mode=0;
        set(source);
      }catch{if(id===seq)set(null,'32 MB 以下の PNG、JPEG、WebP をお試しください。')}
      finally{URL.revokeObjectURL(url)}
    }
    const [pick,sketch]=el.querySelectorAll('.facePick button');
    pick.onclick=()=>file.click();
    file.onchange=()=>{if(file.files[0])load(file.files[0]);file.value=''};
    drop(el,load);
    el.onpaste=e=>{const f=e.clipboardData?.files[0];if(f){e.preventDefault();load(f)}};
    sketch.onclick=()=>draw(i,im=>{if(im)set(im)},slot.source?.name==='手描き'?slot.source.image:null);
    slot.clear();
    return slot;
  }
  function penPalette(initial){
    const colors=[
      ['黒','#202437'],['白','#ffffff'],['赤','#e63b49'],['オレンジ',hues[1]],['黄','#ffd23d'],['茶','#955331'],
      ['緑','#36ac57'],['青緑',hues[2]],['水色','#53bff9'],['青',hues[0]],['紫','#9353d7'],['ピンク','#ee63a2']
    ];
    const swatches=$('inkColors'), hex=$('inkHex'), rgb=$('inkRGB');
    let current=initial;
    function choose(value){
      current=value.toLowerCase();
      hex.value=current.toUpperCase();
      $('inkSample').style.backgroundColor=current;
      colors.forEach(([,color],j)=>swatches.children[j].setAttribute('aria-pressed',String(color===current)));
      channels.forEach((input,j)=>{input.value=parseInt(current.slice(1+j*2,3+j*2),16)});
    }
    for(const [name,color] of colors){
      const button=document.createElement('button');
      button.type='button';button.title=name;button.setAttribute('aria-label',name);
      button.style.setProperty('--ink-color',color);
      button.onclick=()=>choose(color);
      swatches.append(button);
    }
    const channels=['赤','緑','青'].map((name,j)=>{
      const label=document.createElement('label'),input=document.createElement('input');
      input.type='range';input.min=0;input.max=255;
      input.style.accentColor=['#db3445','#229655','#345ce8'][j];
      input.oninput=()=>choose('#'+channels.map(c=>(+c.value).toString(16).padStart(2,'0')).join(''));
      label.append(name,input);rgb.append(label);
      return input;
    });
    hex.oninput=()=>{if(/^#?[0-9a-f]{6}$/i.test(hex.value))choose('#'+hex.value.slice(-6))};
    hex.onblur=()=>{hex.value=current.toUpperCase()};
    choose(initial);
    return ()=>current;
  }
  function draw(i,done,original){
    modal(names[i]+'に手描き','<div id="ink"><canvas width="512" height="512" aria-label="指やマウスで描く"></canvas>'+
      '<section id="inkTools"><div id="inkColors" role="group" aria-label="ペンの色"></div>'+
      '<details><summary><span id="inkSample"></span>色を調整</summary>'+
      '<div id="inkRGB"></div><label>カラーコード<input id="inkHex" type="text" maxlength="7" autocomplete="off" spellcheck="false"></label></details>'+
      '<label>太さ<input id="inkWidth" aria-label="ペンの太さ" type="range" min="10" max="108" value="50"></label>'+
      '<div><button id="undoInk">元に戻す</button><button id="clearInk">全消去</button></div>'+
      '<div><button id="cancelInk">キャンセル</button><button id="useInk" class="primary">この絵を使う</button></div></section></div>');
    const penColor=penPalette(hues[i]);
    const c=$('ink').querySelector('canvas'),g=c.getContext('2d',{willReadFrequently:true}),stack=[];
    if(original)g.drawImage(original,0,0,512,512);
    let active=null;
    const syncInk=()=>{
      $('undoInk').disabled=!stack.length;
      $('useInk').disabled=$('clearInk').disabled=!g.getImageData(0,0,512,512).data.some((v,k)=>k%4===3&&v);
    };
    function remember(){if(stack.length>=20)stack.shift();stack.push(g.getImageData(0,0,512,512))}
    function pos(e){const r=c.getBoundingClientRect();return [(e.clientX-r.left)*512/r.width,(e.clientY-r.top)*512/r.height]}
    c.onpointerdown=e=>{
      if(active!==null||e.button!==0)return;
      remember();active=e.pointerId;c.setPointerCapture(active);
      const [x,y]=pos(e);
      g.strokeStyle=g.fillStyle=penColor();
      g.lineWidth=+$('inkWidth').value;g.lineCap='round';
      g.beginPath();g.arc(x,y,g.lineWidth/2,0,Math.PI*2);g.fill();g.beginPath();g.moveTo(x,y);
    };
    c.onpointermove=e=>{if(e.pointerId===active){const [x,y]=pos(e);g.lineTo(x,y);g.stroke();g.beginPath();g.moveTo(x,y)}};
    c.onpointerup=c.onpointercancel=c.onlostpointercapture=e=>{if(active===e.pointerId){active=null;syncInk()}};
    $('undoInk').onclick=()=>{if(stack.length)g.putImageData(stack.pop(),0,0);syncInk()};
    $('clearInk').onclick=()=>{remember();g.clearRect(0,0,512,512);syncInk()};
    $('cancelInk').onclick=()=>{$('box').close();done(null)};
    $('useInk').onclick=()=>{
      const image=canvas(512);image.getContext('2d').drawImage(c,0,0);
      $('box').close();done({type:'image',name:'手描き',userFile:false,image,mode:0,level:235,stretch:true,color:hues[i]});
    };
    syncInk();
  }
  function start(demo,art){
    const first=slots.find(s=>s.source)?.source;
    if(!demo&&(!first||$('makeModel').disabled)||!mayReplace())return;
    const inputs=art||(demo?defaults():slots.map(s=>({...s.source||first})));
    enter();src=inputs;size=120;n=art?48:64;
    restoreOptions({});$('feet').checked=false;$('join').checked=true;$('tune').checked=!art;
    sync();
    if(!demo)view(0,true);
    if(!model.blocks)note('重なる部分がありません。面を選んで絵柄を調整してください。');
    else if(!demo)note('正面・右側面・上面を切り替えて見てみましょう。');
  }
  function init(){
    names.forEach((_,i)=>slots.push(make(i)));
    $('makeModel').onclick=()=>start(false);
    $('seeDemo').onclick=()=>start(true);
    $('openWork').onclick=()=>$('project').click();
    $('backWork').onclick=()=>{
      document.body.classList.remove('creating');
      window.scrollTo(0,0);
      $('toStart').focus({preventScroll:true});
      schedule();
    };
    $('toStart').onclick=$('createNew').onclick=()=>{
      stop();
      $('toast').hidden=true;
      $('backWork').hidden=false;
      document.body.classList.add('creating');
      window.scrollTo(0,0);
      $('backWork').focus({preventScroll:true});
      info();
    };
    info();
  }
  return {init,enter,mayReplace,draw,example:art=>start(true,art)};
})();
