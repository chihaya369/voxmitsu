// One editor for new work and each face of an existing sculpture.
function letterStudio(i,source,done,paintFirst=false){
  const L=Letters, input=source?.type==='text'?source:null;
  const sketch=source?.type==='image'&&source.name==='手描き'&&!source.userFile?source.image:null;
  const s={type:'text',text:input?.text||'',color:input?.color||hues[i],grad:!!input?.grad,
    letter:L.style(input||{}),ink:L.bitmap(input?.ink||sketch),cut:L.bitmap(input?.cut),glyph:input?.glyph};
  const a=s.letter;
  if(!s.glyph)s.glyph=L.glyph(s);
  modal(names[i]+'の文字デコ',`
    <div id="deco">
      <div class="letter-pad">
        <canvas id="letterCanvas" width="512" height="512" aria-label="指やマウスで描く"></canvas>
        <div class="penHistory"><button id="undoInk" aria-label="元に戻す" title="元に戻す">↶</button><button id="redoInk" aria-label="やり直す" title="やり直す">↷</button>
          <span id="padTip"></span><button id="clearInk" aria-label="描いた線を消す" title="描いた線を消す">${icon('reset')}</button></div>
      </div>
      <div class="decoPanel">
        <div class="decoTabs"><button id="typeMode">${icon('spark')}文字デコ</button><button id="penMode">${icon('edit')}手描き</button></div>
        <section id="typeTools">
          <input id="word" maxlength="12" autocomplete="off" placeholder="文字を入力" aria-label="文字を入力">
          <div class="decoChoices" id="faces" role="group" aria-label="フォント"></div>
          <div class="decoChoices" id="looksList" role="group" aria-label="文字のスタイル"></div>
          <label class="decoRange">大きさ<input type="range" id="typeSize" min="30" max="100"></label>
          <div class="typeColors"><label>文字<input id="typeColor" type="color"></label>
            <label><input type="checkbox" id="typeGrad">グラデーション</label><input type="color" id="typeEnd" aria-label="グラデーションの終点"></div>
          <label class="decoRange">縁取り<input type="color" id="typeBorder" aria-label="縁の色"><input type="range" id="typeLine" min="0" max="24"></label>
          <label class="decoRange">影<input type="color" id="typeShadow" aria-label="影の色"><input type="range" id="typeDepth" min="0" max="30"></label>
          <label class="decoRange"><input id="keepRatio" type="checkbox">縦横比を保つ</label><button class="wide" id="centerType">文字を中央に戻す</button>
        </section>
        <section id="inkTools">
          <div id="penTypes"></div>
          <nav id="stamps" aria-label="スタンプ"></nav>
          <label class="decoRange">太さ<input id="inkWidth" aria-label="ペンの太さ" type="range" min="5" max="180" value="42"></label>
          <div id="inkColors" role="group" aria-label="ペンの色"></div>
          <details><summary><span id="inkSample"></span>色を調整</summary>
            <div id="inkRGB"></div><label>カラーコード<input id="inkHex" type="text" maxlength="7" autocomplete="off" spellcheck="false"></label></details>
          <label id="traceRow"><input type="checkbox" id="trace">文字は下絵だけに使う</label>
        </section>
      </div>
    </div>
    <div class="decoEnd"><button id="cancelInk">キャンセル</button><button id="useInk" class="primary">${icon('check')}この絵を使う</button></div>`);
  const box=$('box'),c=$('letterCanvas'),g=s.ink.getContext('2d'),cut=s.cut.getContext('2d');
  const undo=[],redo=[],color=creator.penPalette(hues[i]);
  const inkTools=$('inkTools');
  inkTools.querySelector('#penTypes').after($('traceRow'));
  let painting=paintFirst,tool=0,sticker=0,active=null,prev,dist=0;
  function sync(){
    $('undoInk').disabled=!undo.length;$('redoInk').disabled=!redo.length;
    const drawing=L.hasInk(s.ink);
    $('clearInk').disabled=!drawing&&!L.hasInk(s.cut);
    $('useInk').disabled=!drawing&&(!s.text.trim()||a.trace||!L.hasInk(c));
    $('traceRow').hidden=!s.text.trim();
    $('padTip').textContent=painting?(a.trace&&s.text.trim()?'描いた線だけが立体になります':tool===3?'タップでスタンプ':'指やマウスで描く'):'ドラッグで文字を移動';
  }
  function show(rebuild=false){
    if(rebuild)s.glyph=L.glyph(s);
    L.compose(s,c,true);
  }
  function update(){show(true);sync()}
  function mode(p){
    painting=p;
    $('typeMode').setAttribute('aria-pressed',String(!p));$('penMode').setAttribute('aria-pressed',String(p));
    $('typeTools').hidden=p;$('inkTools').hidden=!p;c.style.cursor=p?'crosshair':'move';
    $('deco').querySelector('.decoPanel').scrollTop=0;
    sync();
  }
  $('typeMode').onclick=()=>mode(false);$('penMode').onclick=()=>mode(true);
  $('word').value=s.text;
  $('word').oninput=e=>{s.text=e.target.value;if(!s.text.trim())a.trace=$('trace').checked=false;update()};
  $('trace').checked=a.trace;
  $('trace').onchange=e=>{a.trace=e.target.checked;show();sync()};
  $('keepRatio').checked=a.keep;
  $('keepRatio').onchange=e=>{a.keep=e.target.checked;update()};
  $('centerType').onclick=()=>{a.x=a.y=0;update()};
  const fields={typeSize:[a,'size'],typeColor:[s,'color'],typeEnd:[a,'end'],typeLine:[a,'line'],typeBorder:[a,'border'],typeDepth:[a,'depth'],typeShadow:[a,'shadow']};
  function reflect(){
    for(const [id,[obj,key]] of Object.entries(fields))$(id).value=obj[key];
    $('typeGrad').checked=s.grad;$('typeEnd').disabled=!s.grad;
  }
  $('typeGrad').onchange=e=>{s.grad=e.target.checked;select('looksList',-1);reflect();update()};
  for(const [id,[obj,key]] of Object.entries(fields))$(id).oninput=e=>{
    obj[key]=e.target.type==='range'?+e.target.value:e.target.value;
    if(id==='typeBorder'&&!a.line)a.line=9;
    if(id==='typeShadow'&&!a.depth)a.depth=12;
    reflect();select('looksList',-1);update();
  };
  function samples(id,items,chosen,action){
    buttons(id,items.map(it=>it[0]),chosen,k=>{action(k);select(id,k);reflect();update()});
    Array.from($(id).children).forEach((b,k)=>{
      const mini=canvas(104),test={text:VoxLang.examples[0],color:'#273258',letter:{...L.style({}),size:94}};
      if(id==='faces')test.letter.font=k;else {test.text='A';test.letter.font=1;L.preset(test,k)}
      mini.getContext('2d').drawImage(L.glyph(test),0,0,104,104);mini.setAttribute('aria-hidden','true');
      b.prepend(mini);b.title=items[k][0];
    });
  }
  samples('faces',L.fonts,a.font,k=>{a.font=k});
  const chosen=L.looks.findIndex(([,color,end,border,shadow,line,depth])=>s.color===color&&s.grad===(color!==end)&&a.end===end&&a.border===border&&a.shadow===shadow&&a.line===line&&a.depth===depth);
  samples('looksList',L.looks,chosen,k=>L.preset(s,k));
  reflect();
  const widths=[42,36,48,104];
  function setTool(k){
    widths[tool]=+$('inkWidth').value;tool=k;$('inkWidth').value=widths[k];
    select('penTypes',k);
    $('stamps').hidden=k!==3;
    $('inkColors').hidden=k===1||k===2;
    $('inkTools').querySelector('details').hidden=k===1||k===2;
    sync();
  }
  buttons('penTypes',['ペン','虹色','消しゴム','スタンプ'],0,setTool);
  buttons('stamps',L.stamps.map(it=>it[0]),0,k=>{sticker=k;select('stamps',k)});
  Array.from($('stamps').children).forEach((b,k)=>{
    const tile=canvas(96);L.stamp(tile.getContext('2d'),k,48,48,84,['#ff5397','#ffa529','#9964f8','#ef78c1','#4d74fc','#f29428'][k]);
    b.title=L.stamps[k][0];b.setAttribute('aria-label',b.title);b.replaceChildren(tile);
  });
  function snapshot(){return [g,cut].map(ctx=>ctx.getImageData(0,0,512,512))}
  function remember(){redo.length=0;if(undo.length===14)undo.shift();undo.push(snapshot())}
  function restore(from,to){
    if(!from.length||active!==null)return;
    to.push(snapshot());from.pop().forEach((im,j)=>[g,cut][j].putImageData(im,0,0));show();sync();
  }
  $('undoInk').onclick=()=>restore(undo,redo);
  $('redoInk').onclick=()=>restore(redo,undo);
  $('clearInk').onclick=()=>{remember();g.clearRect(0,0,512,512);cut.clearRect(0,0,512,512);show();sync()};
  function pos(e){const r=c.getBoundingClientRect();return [(e.clientX-r.left)*512/r.width,(e.clientY-r.top)*512/r.height]}
  function mark([x,y]){
    const size=+$('inkWidth').value;
    if(tool===3){L.stamp(g,sticker,x,y,size,color());return}
    const [px,py]=prev;
    const len=Math.hypot(x-px,y-py),steps=tool===1?Math.ceil(len/6)||1:1;
    for(const ctx of tool===2?[g,cut]:[g]){
      ctx.save();ctx.lineWidth=size;ctx.lineCap='round';
      if(tool===2&&ctx===g)ctx.globalCompositeOperation='destination-out';
      for(let j=0;j<steps;j++){
        ctx.strokeStyle=ctx.fillStyle=tool===1?'hsl('+((dist+len*j/steps)*1.1%360)+',94%,60%)':color();
        ctx.beginPath();
        if(len===0){ctx.arc(x,y,size/2,0,Math.PI*2);ctx.fill()}
        else{
          ctx.moveTo(px+(x-px)*j/steps,py+(y-py)*j/steps);
          ctx.lineTo(px+(x-px)*(j+1)/steps,py+(y-py)*(j+1)/steps);ctx.stroke();
        }
      }
      ctx.restore();
    }
    dist+=len;
  }
  c.onpointerdown=e=>{
    if(active!==null||e.button!==0)return;
    active=e.pointerId;c.setPointerCapture(active);prev=pos(e);
    if(painting){remember();mark(prev);show()}
  };
  c.onpointermove=e=>{
    if(e.pointerId!==active)return;
    const p=pos(e);
    if(!painting){a.x=clip(a.x+p[0]-prev[0],-220,220);a.y=clip(a.y+p[1]-prev[1],-220,220)}
    else if(tool!==3)mark(p);
    prev=p;show(!painting);
  };
  c.onpointerup=c.onpointercancel=c.onlostpointercapture=e=>{if(active===e.pointerId){active=null;sync()}};
  function finish(value){
    box.oncancel=null;box.close();done(value);
  }
  box.oncancel=e=>{e.preventDefault();finish(null)};
  box.querySelector('.square').onclick=() => finish(null);
  $('cancelInk').onclick=()=>finish(null);
  $('useInk').onclick=()=>{
    if(!s.text.trim()){
      finish({type:'image',name:'手描き',userFile:false,image:s.ink,mode:0,level:235,stretch:true,color:hues[i]});return;
    }
    const test=canvas(512);L.compose(s,test);
    if(!L.hasInk(test)){note('形が見えません。太い文字や絵をお試しください。');return}
    if(!L.hasInk(s.ink))delete s.ink;
    if(!L.hasInk(s.cut))delete s.cut;
    finish(s);
  };
  show();setTool(0);mode(paintFirst);
}
