/* The installation prompt is optional. Safari uses the browser share menu. */
let installRequest = null;
let offlineReady = false;
const repository = 'https://github.com/chihaya369/voxmitsu';
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const appleMobile = /iPhone|iPod|iPad/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function updateInstallUI() {
  for (const label of document.querySelectorAll('#installLabel, .installLabel')) {
    label.textContent = standalone() ? 'アプリの情報' : 'ホーム画面に追加';
  }
  if ($('offlineState')) {
    $('offlineState').textContent = offlineReady
      ? 'オフラインで起動できます。作業中の作品は「保存」で残してください。'
      : '初回はインターネットに接続して開いてください。';
  }
  if ($('installNow')) $('installNow').hidden = !installRequest || standalone();
}
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  installRequest = e;
  updateInstallUI();
});
window.addEventListener('appinstalled', () => {
  installRequest = null;
  updateInstallUI();
  note('ホーム画面への追加が完了しました');
});
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  Promise.resolve().then(()=>navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' }))
    .then(() => navigator.serviceWorker.ready)
    .then(() => { offlineReady = true; updateInstallUI(); })
    .catch(() => { offlineReady = false; updateInstallUI(); });
}
let textScale = '100';
try {
  const saved = localStorage.getItem('voxmitsu.textScale');
  if (['125','150','200'].includes(saved)) textScale = saved;
} catch { /* Browser storage may be disabled. */ }
function applyScale() {
  document.documentElement.style.fontSize = textScale + '%';
  adaptToText();
  schedule();
}
function textControl() {
  const label = document.createElement('label');
  label.className = 'textSize';
  label.textContent = '文字サイズ';
  const select = document.createElement('select');
  for (const value of ['100','125','150','200']) {
    select.add(new Option(value === '100' ? '端末の設定' : value + '%', value));
  }
  select.value = textScale;
  select.onchange = () => {
    textScale = select.value;
    applyScale();
    try {
      if (textScale === '100') localStorage.removeItem('voxmitsu.textScale');
      else localStorage.setItem('voxmitsu.textScale', textScale);
    } catch { /* The chosen scale still applies to this page. */ }
    select.scrollIntoView({block:'nearest'});
  };
  label.appendChild(select);
  $('box').firstElementChild.after(label);
}
function studioCredit(){
  return document.querySelector('#showcase .studioCredit').cloneNode(true);
}
function installGuide() {
  const ios = '<h3>iPhone・iPad</h3><p>Safari の「共有」から「ホーム画面に追加」を選びます。「Webアプリとして開く」が表示されたらオンにして「追加」をタップします。</p>';
  const android = '<h3>Android</h3><p>Chrome のメニューから「ホーム画面に追加」を選び、「インストール」または「ショートカットを作成」を選びます。</p>';
  modal(standalone() ? 'アプリの情報' : 'ホーム画面に追加',
    '<div class="appIdentity"><img src="./icon-192.png" alt="" width="54" height="54"><div><b>VoxMitsu Studio</b><br><small>ブラウザ版 4.0</small></div></div>' +
    '<button hidden id="installNow" class="primary wide">アプリをインストール</button>' +
    (standalone() ? '<p>アプリとして起動しています。</p>' : (appleMobile ? ios + android : android + ios) +
    '<h3>PCやその他のブラウザ</h3><p>アドレスバーやメニューのインストールを選びます。項目がない場合はブックマークから使えます。アプリ内ブラウザでは標準ブラウザで開き直してください。</p>') +
    '<div class="info" id="offlineState"></div><p>立体を作成した後の変更は、このブラウザに自動保存されます。サイトデータを消すと作品も消えます。大切な作品はファイルにも保存してください。</p>' +
    '<details><summary style="cursor:pointer;padding:.8rem 0">アプリの詳細</summary>' +
    '<a class="codeLink" href="' + repository + '" target="_blank" rel="noopener noreferrer">GitHub でソースを見る</a><a class="licenseLink" href="' + repository + '/blob/main/LICENSE" target="_blank" rel="noopener noreferrer">MIT ライセンス（改造・再配布可）</a></details>');
  textControl();
  $('box').querySelector('.appIdentity').after(studioCredit());
  if(!standalone())BrowserGuide.link($('box').querySelector('.appIdentity').parentElement);
  updateInstallUI();
  $('installNow').onclick = async () => {
    const prompt = installRequest;
    if (!prompt) return;
    installRequest = null;
    updateInstallUI();
    try { await prompt.prompt(); await prompt.userChoice; }
    catch { $('offlineState').textContent = 'ブラウザのメニューから追加してください。'; }
  };
}
function appMenu() {
  modal('VoxMitsu Studio',
    '<nav class="menuList">' +
    '<button id="installMenu">'+icon('install')+'<span class="installLabel">ホーム画面に追加</span></button>' +
    '<button id="menuOpen">'+icon('folder')+'プロジェクトを開く</button>' +
    '<button id="menuSave">'+icon('save')+'プロジェクトを保存</button>' +
    '<button id="menuShot">'+icon('share')+'作品をシェア</button>' +
    '<button id="menuHelp">'+icon('help')+'使い方</button></nav>');
  textControl();
  if(!standalone())BrowserGuide.link($('box').querySelector('.menuList'));
  $('box').append(studioCredit());
  $('menuSave').hidden=$('menuShot').hidden= document.body.classList.contains('creating');
  $('menuOpen').onclick = () => { Works.open(); };
  $('menuSave').onclick = () => { Works.open(true); };
  $('menuShot').onclick = () => { captureImage(); };
  $('menuHelp').onclick = showHelp;
  $('installMenu').onclick = installGuide;
  updateInstallUI();
}

// Use the actual text metrics. Mobile font scaling can differ from viewport zoom.
const gauge = document.createElement('span');
gauge.className = 'textGauge';
gauge.textContent = 'ああああああああああ';
gauge.setAttribute('aria-hidden', 'true');
document.body.appendChild(gauge);
function adaptToText() {
  const large = gauge.getBoundingClientRect().width > 184 ||
    parseFloat(getComputedStyle(document.documentElement).fontSize) > 18;
  document.documentElement.classList.toggle('largeType', large);
}
applyScale();
if (window.ResizeObserver) new ResizeObserver(adaptToText).observe(gauge);
window.addEventListener('resize', adaptToText);
$('scene').tabIndex = 0;
$('scene').addEventListener('keydown', e => {
  const step = Math.PI / 36;
  if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) {
    e.preventDefault();
    stop(); select('views',0);
    if (e.key==='ArrowLeft') yaw-=step;
    if (e.key==='ArrowRight') yaw+=step;
    if (e.key==='ArrowUp') pitch+=step;
    if (e.key==='ArrowDown') pitch-=step;
    schedule();
  } else if (e.key==='Home') view(0,true);
  else if (e.key==='+' || e.key==='=') zoomBy(1.16);
  else if (e.key==='-') zoomBy(1/1.16);
});
updateInstallUI();
