// Shared by the first-visit launcher and the offline studio.
const VoxLocale = (() => {
  const codes = ['ja','en','zh-Hans','zh-Hant','ko'];
  const names = ['日本語','English','简体中文','繁體中文','한국어'];
  const key = 'voxmitsu.locale';
  function detect(languages) {
    for (const language of languages) {
      const parts = language.toLowerCase().split(/[-_]/);
      const base = parts.shift();
      if (base === 'zh') {
        if (parts.includes('hans')) return 'zh-Hans';
        return parts.some(p => ['hant','tw','hk','mo'].includes(p)) ? 'zh-Hant' : 'zh-Hans';
      }
      if (codes.includes(base)) return base;
    }
    return 'en';
  }
  let choice = 'auto';
  try {
    const saved = localStorage.getItem(key);
    if (codes.includes(saved)) choice = saved;
  } catch {}
  function select(value) {
    choice = codes.includes(value) ? value : 'auto';
    try {
      if (choice === 'auto') localStorage.removeItem(key);
      else localStorage.setItem(key,choice);
    } catch {}
  }
  return {
    codes, names, detect, select,
    get choice(){ return choice; },
    get index(){
      const langs = navigator.languages?.length ? navigator.languages : [navigator.language || 'en'];
      return codes.indexOf(choice === 'auto' ? detect(langs) : choice);
    }
  };
})();
