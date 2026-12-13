// 編集データの入出力と印刷前チェック
"use strict";

function saveBlob(blob,name,backup=false){
 if(typeof BrowserGuide!=='undefined'&&!/^(image|video)\//.test(blob.type)&&BrowserGuide.offer(blob,name,backup))return true;
 const a=document.createElement("a");
 a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);
 try{a.click()}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
 return false;
}
function packSource(s){
 const result={...s,image:s.type==='image'?s.image.toDataURL():undefined};
 for(const key of ['glyph','cut','ink'])delete result[key];
 if(s.type==='text'&&s.letter){
   result.glyph=(s.glyph||Letters.glyph(s)).toDataURL();
   for(const key of ['cut','ink'])if(s[key])result[key]=s[key].toDataURL();
 }else delete result.letter;
 return result;
}
async function unpackLetter(s){
 if(s.type!=='text'||!s.letter){
   for(const key of ['glyph','cut','ink','letter'])delete s[key];
   return;
 }
 if(typeof s.text!=='string'||!s.color||typeof s.letter!=='object')throw Error();
 s.letter=Letters.style(s);
 for(const key of ['glyph','cut','ink']){
   if(s[key]==null)continue;
   if(typeof s[key]!=='string'||!s[key].startsWith('data:image/png;base64,')||s[key].length>1800000)throw Error();
   const image=await decode(s[key]);
   if(image.width!==512||image.height!==512)throw Error();
   s[key]=Letters.bitmap(image);
 }
}
function projectData(){return {version:4,form:typeof Forms==="undefined"?0:Forms.level,digital:digital.settings(),filaments:printLab.settings(),limit,engrave:carving(),strength:+$("strength").value,n,size,feet:$("feet").checked,join:$("join").checked,tune:$("tune").checked,src:src.map(packSource)}}
function saveProject(name='VoxMitsu',backup=false){
 const filename=name.replace(/[\\/:*?"<>|]/g,'_')+'.json';
 return saveBlob(new Blob([JSON.stringify(projectData())],{type:'application/json'}),filename,backup)
}
// The latest file or shelf selection owns the result, including slow image decodes.
let workRequest=0;
$("project").onchange=async e=>{
 let f=e.target.files[0];if(!f)return;e.target.value="";
 return importProject(f);
};
async function importProject(f,pasted=false){
 const request=++workRequest,root=$('box').open?$('myWorks'):null;
 try{
   if(f.size>32e6)throw Error();
   const text=await f.text();
   if(request===workRequest)await loadWork(JSON.parse(text),null,root,request);
 }catch{
   if(request!==workRequest||root&&(!root.isConnected||!$('box').open))return;
   const error=pasted?"作品データを最後まで貼り付けてください。":"VoxMitsu のプロジェクトファイルを選択してください。";
   if(root)$('workMessage').textContent=error;else note(error);
 }
}
async function loadWork(o,item,root,request=++workRequest){
 const stale=()=>request!==workRequest||root&&(!root.isConnected||!$('box').open);
 if(stale())return;
 if(![1,2,3,4].includes(o.version)||!Number.isInteger(o.n)||o.n<16||o.n>128||!(Number.isInteger(o.size)&&o.size>=20&&o.size<=500)||!Array.isArray(o.src)||o.src.length!==3)throw Error();
 for(let s of o.src){if(!["kitten","kuro","cat","text","image"].includes(s.type)||s.color&&!/^#[0-9a-fA-F]{6}$/.test(s.color)||s.text!==undefined&&(typeof s.text!=='string'||s.text.length>12))throw Error();
 if(s.type=="image"){if(typeof s.image!=="string"||!s.image.startsWith('data:image/png;base64,')||typeof s.name!=="string"||![0,1,2,3,4].includes(s.mode)||!Number.isInteger(s.level))throw Error();
 let im=await decode(s.image);if(im.width>1024||im.height>1024)throw Error();s.image=canvas(im.width);s.image.height=im.height;s.image.getContext("2d").drawImage(im,0,0)}
 else delete s.image;await unpackLetter(s);if(stale())return}
 // A fine stroke may disappear when sampled on a coarse grid. Recover older
 // drafts from their original layers, keeping the saved resolution when possible.
 const resolution=[...new Set([o.n,64,96,128,80,48,32,16])].find(v=>o.src.every(s=>raster(s,v).some(Boolean)));
 if(!resolution)throw Error();
 if(stale())return;
 if(!creator.mayReplace())return;
 if($('box').open)$('box').close();
 creator.enter();if(typeof Works!=='undefined')Works.begin(item);restoreOptions(o);src=o.src;$("feet").checked=!!o.feet;n=resolution;size=o.size;$("join").checked=!!o.join;$("tune").checked=!!o.tune;sync();note(n===o.n?"プロジェクトを開きました":"細い線を復元するため、解像度を変更して開きました。")
}
function qaHTML(){let m=model,p=size/m.max;
 return '<div id="qa">'+[...printStats(),["外形寸法",dims()+" mm"],["接続パーツ数",m.initial+" → "+m.parts],["追加した接続 / 接触補正",m.added+" / "+m.fixed+" 個"],["点・辺だけの接触",m.ambiguous+" 箇所"],["1マス幅の細い棒状部分",m.thin+" 個"],["1マスの幅",p.toFixed(2)+" mm"],["底面以外の下向き面",m.down.toLocaleString()+" 面"],["展示用の脚",m.legs?m.legs+" 個のブロック":"なし"],["接地面積（合計）",Math.round(m.base*p*p)+" mm²"]].map(([k,v])=>'<div class="between">'+k+'<b>'+v+'</b></div>').join('')+'</div><div class="info">'+(m.parts>1?'複数パーツに分かれています。接続するには自動接続をオンにしてください。<br>':'')+(m.ambiguous?'接触補正が必要です。<br>':'')+(m.thin||p<1?'細い部分の破損に注意してください。<br>':'')+(m.down?'内部のサポートが抜けるか、スライサーの各層で確認してください。<br>':'')+'形状からの簡易判定です。実際の強度・転倒・印刷成功は保証できません。</div>'}
function qaBox(){if(!model.blocks)return;modal("印刷前チェック",qaHTML()+'<div class="end"><button onclick="$(\'box\').close()">閉じる</button><button class="primary" onclick="exportBox()" '+($("export").disabled?'disabled':'')+'>書き出しへ</button></div>')}
function showHelp(){modal("VoxMitsu の使い方",studioCredit().outerHTML+'<p>3つの方向から違う絵が見える立体を、ブラウザでつくれます。</p><p>作品ができたら、画面上部の「シェア」で画像や回転動画をSNSに送れます。</p><h3>1　自分の素材でつくる</h3><p>文字を入力するか、「画像」「手描き」から絵を入れて「立体をつくる」を押します。空いた面には最初の素材を使います。作成後も面ごとに変更できます。</p><p>入力欄の「Aa」で書体や縁取りを選び、「手描き」で描き足せます。「文字は下絵だけに使う」をオンにすると、なぞった線とスタンプだけが立体に反映されます。</p><p>正面・右側面・上面を押して、画像や文字、茶白猫・黒猫・三毛猫の作例を選べます。透明背景の太い模様が向いています。写真は「暗い部分を単色化」などで背景を調整できます。</p><h3>2　角度を合わせて確かめる</h3><p>指1本で回転、2本で拡大縮小。「3D」で斜めに戻ります。5回タップで立体がふくらんで星くずになります。星のボタンで粒子から立体を再構築します。影絵ではドラッグで平行光の方向が変わります。投影カードを押すと、その面を真っすぐ表示します。一致率は彫り込み前のボクセルについて、元と完成形の輪郭の重なり（共通面積 ÷ どちらかに含まれる面積）です。色は採点しません。</p><p>自動補正は欠けた輪郭を補い、自動接続は分かれた部分をつなぎます。灰色は元の絵からはみ出した部分です。大きく崩れる場合は余白を減らしてください。</p><h3>3　フィラメントで配色する</h3><p>「多色印刷」で色数と優先する面を選びます。色見本はタップして指定できます。1ブロックに使える色は1色です。断面や交換の見積もりを確認したら、「立体で見る」で配色を反映するか、多色3MFまたは色別STLを保存します。実機のスロットはスライサーで割り当ててください。</p><h3>4　印刷前にチェック</h3><p>「白磁」で STL の見え方を確認できます。カラーは面ごとの着色で、単色印刷では絵柄の色は出ません。「仕上げ」で正面の模様を彫ると明暗を凹凸に変換します。プレビューは陰影の目安です。カラー数は3MFとFBXに反映し、プリンターの材料は割り当てません。展示用の脚を追加すると、底に最大4本の脚を作ります。見え方と接地は作例ごとに確認してください。内部の空洞、サポート、接地と強度をスライサーで確認してください。</p><h3>5　Unity・Blenderで使う</h3><p>「書き出し」から「Unity・Blender」を選ぶとFBXと自動設定用のスクリプトをZIPで保存します。導入方法は同梱のREADMEをご覧ください。GLBは質感と頂点カラーを1ファイルにまとめます。デジタル用の軽量化と質感は印刷データに影響しません。</p><p class="info">立体を作成した後の変更は、このブラウザに自動保存されます。サイトデータを消すと作品も消えます。大切な作品はファイルにも保存してください。</p>')}
