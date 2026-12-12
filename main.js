// 書き出しダイアログと初期化
"use strict";

function exportBox(){
 if($('export').disabled)return;
 modal("モデルを書き出す",'<button class="wide" id="mpExport" data-i="palette">多色印刷（3MF・色別STL）</button><div class="group" id="format"></div><p id="desc"></p><div class="info" id="summary"></div><div class="end"><button onclick="$(\'box\').close()">キャンセル</button><button id="saveModel" class="primary">'+icon('export')+'保存する</button></div>');
 $("mpExport").onclick=printLab.open;
 let mode=0;
 function choose(i){mode=i;select("format",i);$("desc").textContent=["3Dプリント用の単色メッシュです。単位は mm です。色は保存されません。","面ごとの色を含む 3MF です。色別パーツが必要な場合は「多色印刷」を選んでください。対応ソフト向けで、フィラメントの自動割り当ては含みません。スライサーによっては色が表示されません。","Blender・Unity 用のバイナリ FBX です。色は頂点カラー Color に保存します。表示には頂点カラー対応のマテリアルが必要です。"][i];
 $("summary").innerHTML=(carving()?"正面に彫り込みあり<br>":"")+dims()+" mm　・　"+model.parts+" パーツ<br>"+(i===2?model.faces.length.toLocaleString()+" 四角形":(model.faces.length*2).toLocaleString()+" 三角形")+(i!=2?"<br>接地と内部のサポート除去を確認してください。":"")+(model.parts>1?"<br>離れたパーツがあります。":"")}
 buttons("format",["STL","表面色 3MF","FBX"],0,choose);choose(0);
 $("saveModel").onclick=()=>{let b=$("saveModel");b.disabled=true;b.textContent="作成中…";let i=mode;
 setTimeout(()=>{try{let blob=[stl,threeMF,fbx][i](mesh());saveBlob(blob,"VoxMitsu_"+size+"mm."+["stl","3mf","fbx"][i]);$("box").close();note("ファイルを作成しました。ダウンロード先をご確認ください。")}catch(e){$("box").close();note("書き出せません。解像度を下げてください。")}},45)}
}
initStudio();printLab.init();sourceUI();buttons("res",resList,2,i=>{n=resList[i];select('res',i);generate()});buttons('views',['3D','正面','右側面','上面'],0,i=>view(i,true));sync();
