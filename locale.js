// Keep the source language on the DOM nodes, separate from editable project data.
const VoxLang = (() => {
  let language = VoxLocale.index;
  const phrases = new Map(), patterns = [];
  const variables = {face:'(正面|右側面|上面|横|上)', fmt:'(GLB|FBX|3MF|STL)', n:'([+−-]?[0-9,.\u00a0\u202f]+)'};
  for (const row of [...VoxMessages,...VoxMore,...WorkshopLang]) {
    const pieces = row[0].split(/\[(face|fmt|n)\]/g);
    if (pieces.length === 1) phrases.set(row[0],row);
    else {
      const pattern = pieces.map((s,i) => i%2 ? variables[s] : s.replace(/[.*+?^$()|[\]{}\\]/g,'\\$&')).join('');
      patterns.push([new RegExp('^'+pattern+'$'),row]);
    }
  }
  function t(s) {
    if (!language || !/[ぁ-ヿ一-龥]/.test(s)) return s;
    if (phrases.has(s)) return phrases.get(s)[language];
    for (const [pattern,row] of patterns) {
      const match = pattern.exec(s);
      if (!match) continue;
      let template = row[language];
      if (language === 1) {
        template = template.replace(/\{(\d+)\} (colors|parts|blocks|faces|triangles|layers|voxels)\b/g,
          (all,i,word) => match[1+Number(i)] === '1' ? '{'+i+'} '+word.slice(0,-1) : all);
        if (match[5] === '1') template = template.replace('voxel have','voxel has');
        if (match[6] === '1') template = template.replace('{5} keep','{5} keeps');
      }
      return template.replace(/\{(\d+)\}/g,(_,i) => {
        const value = match[1+Number(i)];
        return phrases.get(value)?.[language] ?? value;
      });
    }
    if (s.startsWith('文字 ・ ')) return t('文字')+s.slice(2);
    if (s.includes('　·　')) return s.split('　·　').map(t).join('　·　');
    if (s.includes(' 色　F')) return s.split('　').map(t).join('　');
    const delta = s.indexOf('（制限なし比 ');
    if (delta>0) return t(s.slice(0,delta))+' '+t(s.slice(delta)).trimStart();
    if (s.startsWith('平均色差（')) return s.replace(/平均色差（OKLab × 100）|正面|右側面|上面|。元の絵.*$/g,key => phrases.get(key)?.[language] ?? key);
    if (s.includes('。 ')) return s.replace(/。 +/g,'。\n').split('\n').map(t).join(' ');
    if (s.startsWith('作成できませんでした。')) return t('作成できませんでした。')+' '+t(s.slice('作成できませんでした。'.length).trim());
    return s;
  }

  const records = new WeakMap(), attrs = ['title','aria-label','placeholder','alt'];
  function translate(node,attr) {
    const value = attr ? node.getAttribute(attr) : node.data;
    if (!value) return;
    const record = records.get(node) || {};
    const old = record[attr];
    const source = old?.last === value ? old.source : value;
    if (!/[ぁ-ヿ一-龥]/.test(source)) {
      delete record[attr];
      return;
    }
    const last = source.replace(/^(\s*)([\s\S]*?)(\s*)$/,(_,a,b,c)=>a+t(b)+c);
    record[attr] = {source,last};
    records.set(node,record);
    if (last !== value) {
      if (attr) node.setAttribute(attr,last);
      else node.data = last;
    }
  }
  const skip = 'svg,script,style,textarea,.textGauge,.languagePicker,[data-user-file]';
  function scan(node) {
    if (node.nodeType === 3) return translate(node,'');
    if (node.nodeType !== 1 || node.matches(skip)) return;
    for (const attr of attrs) if (node.hasAttribute(attr)) translate(node,attr);
    for (const child of node.childNodes) scan(child);
  }
  const pickers = [];
  function picker(container) {
    const label = document.createElement('label');
    label.className = 'languagePicker';
    label.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9.4"/><ellipse cx="12" cy="12" rx="4.3" ry="9.4"/><path d="M3 9h18M3 15h18"/></svg><span aria-hidden="true"></span><select></select>';
    const select = label.querySelector('select');
    select.add(new Option('Auto','auto'));
    VoxLocale.names.forEach((name,i) => {
      const option = new Option(name,VoxLocale.codes[i]);
      option.lang = option.value;
      select.add(option);
    });
    select.onchange = () => { VoxLocale.select(select.value); refresh(); };
    pickers.push({label,select});
    container.prepend(label);
  }
  function refresh() {
    language = VoxLocale.index;
    document.documentElement.lang = VoxLocale.codes[language];
    for (const {label,select} of pickers) {
      label.querySelector('span').textContent = ['JA','EN','简','繁','KO'][language];
      select.options[0].text = ['ブラウザに合わせる','Browser default','跟随浏览器','依瀏覽器設定','브라우저 기본 언어'][language];
      select.value = VoxLocale.choice;
      select.setAttribute('aria-label',t('言語'));
      select.title = t('言語')+' / Language';
    }
    scan(document.querySelector('title'));
    translate(document.querySelector('meta[name=description]'),'content');
    scan(document.body);
  }
  function start() {
    picker(document.querySelector('.showMenu'));
    picker(document.querySelector('header .actions'));
    refresh();
    // Only scan changed UI fragments. Animation canvases and slider values need no localization.
    new MutationObserver(changes => {
      for (const change of changes) {
        const node = change.target;
        if (!node.isConnected || (node.nodeType === 1 ? node : node.parentElement)?.closest(skip)) continue;
        if (change.type === 'attributes') translate(node,change.attributeName);
        else if (change.type === 'characterData') translate(node,'');
        else for (const child of change.addedNodes) if (child.isConnected) scan(child);
      }
    }).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs});
    window.addEventListener('languagechange',()=>{ if (VoxLocale.choice==='auto') refresh(); });
  }
  return {t,start,get examples(){return ['夢空星','ABC','梦空星','夢空星','꿈빛별'][language]}};
})();
VoxLang.start();
