// Interactive feedback lives outside the render and export canvases.
const Pet = (() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const controls = document.querySelectorAll('.petSound');
  const Audio = window.AudioContext || window.webkitAudioContext;
  const key = 'voxmitsu.sound';
  let enabled = true, audio, bus, lastVoice = -Infinity;
  try { enabled = localStorage.getItem(key) !== 'off' } catch {}
  function sync() {
    controls.forEach(b => {
      b.hidden = !Audio;
      b.setAttribute('aria-pressed', String(enabled));
      b.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3Z"/><path d="' +
        (enabled ? 'M15.5 8.5q3 3.5 0 7M18.5 5q6 7 0 14' : 'M16 10l5 5m0-5-5 5') + '"/></svg>';
    });
  }
  function unlock() {
    if (!enabled || !Audio) return;
    try {
      if (!audio) {
        audio = new Audio();
        bus = audio.createGain();
        bus.connect(audio.destination);
      }
      if (audio.state !== 'running') audio.resume().catch(()=>{});
    } catch {}
  }
  // A soft attack and a continuous pitch curve give each syllable its own inflection.
  function note(delay, duration, pitches, amplitude, wave='sine') {
    const start = audio.currentTime + delay, stop = start + duration;
    const osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = wave;
    pitches.forEach((hz,i) => {
      if (!i) osc.frequency.setValueAtTime(hz,start);
      else osc.frequency.exponentialRampToValueAtTime(hz,start+duration*i/(pitches.length-1));
    });
    gain.gain.setValueAtTime(0,start);
    gain.gain.linearRampToValueAtTime(amplitude,start+.014);
    gain.gain.exponentialRampToValueAtTime(.0001,stop);
    osc.connect(gain);gain.connect(bus);
    osc.start(start);osc.stop(stop+.01);
  }
  function voice(mood) {
    unlock();
    if (!enabled || !bus || document.hidden || (mood!=='star' && performance.now()-lastVoice<85)) return;
    lastVoice = performance.now();
    const tune = .96 + Math.random()*.08;
    if(taps && mood!=='star'){
      const f=[0,523,659,784,1047][taps];
      note(0,.26,[f*.94,f,f],.052);
    }
    if (mood==='love') {
      for (let i=0;i<8;i++) note(i*.078,.165,[160+i*4,236+i*3,132],.048,'triangle');
      note(.29,.48,[385,517,502,370],.053);
    } else if (mood==='star') {
      note(0,.38,[235,76,42],.18,'triangle');
      [523,659,784,1047,1319].forEach((f,i)=>note(i*.068,.42,[f*.96,f,f],.068-i*.006));
    } else if (mood==='curious') {
      note(0,.34,[430,714,784,633].map(v=>v*tune),.097);
      note(.12,.26,[960,1200,960],.018);
    } else if (mood==='happy') {
      note(0,.15,[565,875,650],.082);
      note(.108,.24,[721,1024,918].map(v=>v*tune),.068);
    } else if (mood==='pop') {
      note(0,.23,[350,620,418,285].map(v=>v*tune),.104);
    } else note(0,.1,[524,742],.032);
  }
  controls.forEach(b => b.onclick = () => {
    enabled = !enabled;
    try { localStorage.setItem(key,enabled?'on':'off') } catch {}
    if (bus) bus.gain.setTargetAtTime(enabled?1:0,audio.currentTime,.008);
    sync();
    if (enabled) { lastVoice=-Infinity; voice('happy') }
  });
  sync();
  document.addEventListener('click',e=>{
    if (e.isTrusted && e.target.closest('#showGo,#showEdit,#showOpen,#showAngles button,#showAgain,#blast,#spin,#views button,#looks button')) voice('tick');
  },true);

  const faces = {
    curious:'M14 21v2m14-2v2M20 25q1-2 2 0q-1 2-2 0',
    happy:'M11 22q3-6 6 0m8 0q3-6 6 0M18 24q3 6 6 0',
    pop:'M12 19l4 3-4 1m18-4-4 3 4 1M19 24q2 5 4 0',
    love:'M11 21q3 4 6 0m8 0q3 4 6 0M17 25q2 3 4 0q2 3 4 0',
    star:'M14 17v8m-4-4h8m10-4v8m-4-4h8M18 25q3 5 6 0'
  };
  const colors = ['#ff8aca','#8cfff2','#ffe18c','#c6a8ff'];
  let bubble, timer, animations=[];
  function clear() {
    clearTimeout(timer);
    bubble?.remove();
    bubble=null;
    animations.forEach(a=>a.cancel());
    animations=[];
  }
  function emote(area,x,y,mood) {
    clear();
    const box=area.getBoundingClientRect(), title=area.id==='showOrbit';
    const host=title?area:area.parentElement;
    const bounds=host.getBoundingClientRect();
    const node=document.createElement('div');
    node.className='petBubble '+mood;
    node.setAttribute('aria-hidden','true');
    const cx=Math.max(45,Math.min(box.width-45,x-box.left));
    const cy=Math.max(56,Math.min(box.height-38,y-box.top-55));
    node.style.left=(box.left-bounds.left+cx)+'px';
    node.style.top=(box.top-bounds.top+cy)+'px';
    const accent=mood==='love'?'#ff97ca':mood==='star'?'#ffe18c':'#73fbeb';
    node.innerHTML='<svg viewBox="0 0 42 40" aria-hidden="true"><path fill="#131738" stroke="'+accent+'" stroke-width="1.6" d="M5 16Q3 1 8 4L16 9Q21 8 26 9L34 4Q39 1 37 16C43 28 32 33 25 33L21 38L17 33C9 33-1 28 5 16Z"/><path stroke="#ff92bc" stroke-width="3" stroke-linecap="round" d="M10 26h2m18 0h2"/><path fill="none" stroke="white" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="'+faces[mood]+'"/></svg>';
    if(taps){
      const meter=document.createElement('b');
      meter.style.background='linear-gradient(90deg,#77ffed,#ffe980 '+(taps*20)+'%,#393963 '+(taps*20)+'%)';
      node.append(meter);
    }
    host.append(node);bubble=node;
    timer=setTimeout(clear,mood==='love'?1350:1050);
    if (reduced.matches || !node.animate) return;
    const big=mood==='star', love=mood==='love', sign=cx>box.width/2?-1:1;
    const count=big?14:love?8:5;
    for (let i=0;i<count;i++) {
      const dot=document.createElement('i');
      const heart=love || (!big && i%3===0);
      const a=(i+.18)*Math.PI*2/count, r=(big?85:47)+Math.random()*24;
      dot.style.color=heart?colors[0]:colors[1+i%3];
      dot.innerHTML='<svg viewBox="0 0 20 20" fill="currentColor"><path d="'+(heart?'M10 18C-9 6 5-3 10 5C15-3 29 6 10 18':'M10 0Q11 9 20 10Q11 11 10 20Q9 11 0 10Q9 9 10 0')+'"/></svg>';
      node.append(dot);
      const dx=r*Math.cos(a),dy=r*Math.sin(a);
      dot.animate([{transform:'scale(.1)',opacity:0},{transform:'translate('+dx*.65+'px,'+dy*.65+'px) scale(1)',opacity:1,offset:.32},
        {transform:'translate('+dx+'px,'+(dy-38)+'px) rotate('+dx+'deg) scale(.35)',opacity:0}],
        {duration:780,delay:i*14,fill:'both',easing:'ease-out'});
    }
    const poses = love?[[0,0],[2,4],[-2,1],[2,4],[-2,1],[0,0]]:
      mood==='curious'?[[0,0],[5,-4],[5,-4],[-1,0],[0,0]]:
      mood==='pop'?[[0,0],[-4,1],[4,-3],[-3,0],[2,0],[0,0]]:
      [[0,0],[-2,4],[4,big?-24:-14],[-2,2],[1,-4],[0,0]];
    const canvases=title?area.querySelectorAll('canvas'):[area,document.getElementById('gpu')];
    for (const canvas of canvases) if (!canvas.hidden) {
      animations.push(canvas.animate(poses.map(([roll,lift])=>({
        transform:'translateY('+lift+'px) rotate('+roll*sign+'deg)'
      })),{duration:love?880:big?680:480,easing:'ease-in-out'}));
    }
  }

  let active, taps=0, previous, lastTap=0, index=0;
  let expiry,charged=[];
  function resetCharge(){
    clearTimeout(expiry);
    for(const c of charged)c.style.scale='';
    charged=[];taps=0;
  }
  function scatter(seconds){
    if(seconds<0||seconds>=1.55)return 0;
    if(seconds<.31)return 1-(1-seconds/.31)**3;
    const t=Math.max(0,(seconds-.45)/1.1);
    return 1-t*t*(3-2*t);
  }
  const moods=['happy','curious','pop'];
  function react(area,x,y) {
    const time=performance.now();
    if(area!==previous || time-lastTap>1400)resetCharge();
    previous=area;lastTap=time;
    const special=++taps===5;
    if(!reduced.matches){
      charged=area.id==='showOrbit'?[...area.querySelectorAll('canvas')]:[area,document.getElementById('gpu')];
      for(const c of charged)c.style.scale=String(1+taps*.085);
    }
    clearTimeout(expiry);
    expiry=setTimeout(resetCharge,special?105:1400);
    const mood=special?'star':moods[index++%moods.length];
    emote(area,x,y,mood);voice(mood);
    if(special)taps=0;
    return special?'star':'tap';
  }
  function keypress(area) {
    const b=area.getBoundingClientRect();
    return react(area,b.left+b.width/2,b.top+b.height/2);
  }
  function cancel() {
    clearTimeout(active?.wait);active=null;resetCharge();
    clear();
  }
  function begin(e) {
    if (active || e.isPrimary===false || e.button!==0) { cancel();return }
    unlock();
    const p=active={area:e.currentTarget,id:e.pointerId,x:e.clientX,y:e.clientY};
    p.wait=setTimeout(()=>{
      if (active!==p || document.hidden) return;
      resetCharge();p.pet=true;p.last=performance.now();
      emote(p.area,p.x,p.y,'love');voice('love');
    },440);
  }
  function move(e) {
    const p=active;
    if (!p || p.id!==e.pointerId) return false;
    const distance=Math.hypot(p.x-e.clientX,p.y-e.clientY);
    if (!p.pet) {
      if (distance>=5) cancel();
      return !!active;
    }
    if (distance>84) { cancel();return false }
    if (distance>12 && performance.now()-p.last>620) {
      p.x=e.clientX;p.y=e.clientY;p.last=performance.now();
      emote(p.area,p.x,p.y,'love');voice('love');
    }
    return true;
  }
  function end(e) {
    const p=active;
    if (!p || p.id!==e.pointerId) return;
    clearTimeout(p.wait);active=null;
    if (e.type!=='pointerup') { cancel();return }
    if (p.pet) return 'love';
    if (Math.hypot(p.x-e.clientX,p.y-e.clientY)<5) return react(p.area,e.clientX,e.clientY);
  }
  window.addEventListener('blur',cancel);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) cancel()});
  reduced.addEventListener?.('change',cancel);
  return {begin,move,end,cancel,keypress,scatter,resetCharge};
})();
