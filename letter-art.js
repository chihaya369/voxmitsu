// The type, paint and subtractive mask stay independent, including in saved projects.
const Letters = (() => {
  const fonts = [
    ['ゴシック','900','"Arial Black","Yu Gothic","Hiragino Kaku Gothic ProN","Malgun Gothic",sans-serif',3,0],
    ['丸文字','700','"Arial Rounded MT Bold","Hiragino Maru Gothic ProN","Yu Gothic","Meiryo",sans-serif',10,0],
    ['明朝','700','Georgia,"Yu Mincho","Hiragino Mincho ProN","Songti SC","Batang",serif',.8,0],
    ['手書き風','600','"Segoe Print","Comic Sans MS","HGS行書体","Kaiti SC","Yu Mincho",cursive',2,-.14],
    ['ポップ','900','Impact,"Arial Black","Hiragino Sans","Meiryo",sans-serif',7,-.22],
    ['タイプ','600','"Courier New","MS Gothic","Osaka-Mono",monospace',1.4,0]
  ];
  // name, top, bottom, outline, offset color, outline thickness, offset
  const looks = [
    ['シンプル','#5067e9','#5067e9','#263b91','#1c2b6d',0,0],
    ['キャンディ','#ff91cc','#ff387c','#ffffff','#a22a73',11,14],
    ['ソーダ','#6cf9ee','#3ab7ff','#193a98','#51dfec',10,12],
    ['レモン','#fff298','#ffac21','#703d18','#ff7950',9,14],
    ['ベリー','#db92ff','#824bf3','#ffe8ff','#5526a4',10,15],
    ['ミント','#cbffa2','#15daa9','#164850','#ffbfce',10,10]
  ];
  const valid = c => typeof c==='string' && /^#[0-9a-f]{6}$/i.test(c);
  function style(s){
    const a=s.letter||{},num=(v,def,lo,hi)=>Number.isFinite(v)?clip(v,lo,hi):def;
    return {keep:!!a.keep,font:Math.round(num(a.font,0,0,fonts.length-1)),size:num(a.size,86,30,100),
      x:num(a.x,0,-220,220),y:num(a.y,0,-220,220),line:num(a.line,0,0,24),depth:num(a.depth,0,0,30),
      border:valid(a.border)?a.border:'#27326b',shadow:valid(a.shadow)?a.shadow:'#2c2359',
      end:valid(a.end)?a.end:s.color==='#ffbb55'?'#e44482':s.color==='#41e6be'?'#4964eb':'#ff522e',trace:!!a.trace};
  }
  function preset(s,k){
    const [,color,end,border,shadow,line,depth]=looks[k];
    Object.assign(s.letter,{end,border,shadow,line,depth});
    s.color=color;s.grad=color!==end;
  }
  function glyph(s){
    const page=canvas(512),g=page.getContext('2d'),a=style(s),text=s.text.trim();
    if(!text)return page;
    const [,weight,font,bold,shear]=fonts[a.font];
    g.font=weight+' 160px '+font;
    const m=g.measureText(text),w=m.actualBoundingBoxLeft+m.actualBoundingBoxRight,h=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
    if(!(w>0&&h>0))return page;
    const room=496*a.size/100-2*a.line-a.depth;
    let sx=room/(w+bold+Math.abs(shear)*h),sy=room/(h+bold);
    if(a.keep)sx=sy=Math.min(sx,sy);
    // Keep the ornament thickness uniform even when the lettering fills a square.
    const layer=canvas(512),ctx=layer.getContext('2d');
    ctx.font=g.font;ctx.lineJoin='round';ctx.lineCap='round';
    ctx.translate(256+a.x-a.depth/2,256+a.y-a.depth/2);
    ctx.transform(sx,0,sx*shear,sy,0,0);
    const x=(m.actualBoundingBoxLeft-m.actualBoundingBoxRight)/2,y=(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2;
    ctx.lineWidth=bold;ctx.strokeText(text,x,y);ctx.fillText(text,x,y);
    const rim=canvas(512),r=rim.getContext('2d');
    r.drawImage(layer,0,0);
    if(a.line){
      for(let j=0,count=Math.max(12,Math.ceil(a.line*2));j<count;j++){
        const angle=j*2*Math.PI/count;
        r.drawImage(layer,a.line*Math.cos(angle),a.line*Math.sin(angle));
      }
      r.globalCompositeOperation='source-in';r.fillStyle=a.border;r.fillRect(0,0,512,512);
    }
    if(a.depth){
      for(let d=1;d<=a.depth;d+=2)g.drawImage(rim,d,d);
      g.globalCompositeOperation='source-in';g.fillStyle=a.shadow;g.fillRect(0,0,512,512);
      g.globalCompositeOperation='source-over';
    }
    if(a.line)g.drawImage(rim,0,0);
    const height=(h+bold)*sy;
    const fill=ctx.createLinearGradient(0,-height/2/sy,0,height/2/sy);
    fill.addColorStop(0,s.color);fill.addColorStop(1,a.end);
    ctx.globalCompositeOperation='source-in';ctx.fillStyle=s.grad?fill:s.color;
    ctx.fillRect(-5000,-5000,10000,10000);
    g.drawImage(layer,0,0);
    return page;
  }
  function compose(s,c,preview=false){
    const g=c.getContext('2d');
    g.clearRect(0,0,c.width,c.height);
    if(!s.letter.trace||preview){
      g.globalAlpha=s.letter.trace ? .21 : 1;
      g.drawImage(s.glyph||glyph(s),0,0,c.width,c.height);
      g.globalAlpha=1;
      if(s.cut){g.globalCompositeOperation='destination-out';g.drawImage(s.cut,0,0,c.width,c.height);g.globalCompositeOperation='source-over'}
    }
    if(s.ink)g.drawImage(s.ink,0,0,c.width,c.height);
  }
  function bitmap(original){
    const c=canvas(512);
    if(original)c.getContext('2d').drawImage(original,0,0,512,512);
    return c;
  }
  function hasInk(c){
    const data=c.getContext('2d').getImageData(0,0,512,512).data;
    for(let j=3;j<data.length;j+=4)if(data[j]>101)return true;
    return false;
  }
  const stamps=[
    ['ハート','M0 43C-13 32-48 9-48-16C-48-48-15-50 0-28C15-50 48-48 48-16C48 9 13 32 0 43Z'],
    ['星','M0-48 14-16 48-13 23 10 30 44 0 26-30 44-23 10-48-13-14-16Z'],
    ['きらめき','M0-50Q4-6 42 0Q4 6 0 50Q-4 6-42 0Q-4-6 0-50M30-48Q31-33 45-30Q31-27 30-12Q28-27 15-30Q28-33 30-48'],
    ['花','M-13-14C-36-53 36-53 13-14C48-39 59 18 19 9C56 34-9 60 0 21C9 60-56 34-19 9C-59 18-48-39-13-14Z'],
    ['リボン','M-7-12Q-49-48-48-10L-48 8Q-48 34-10 11L-25 39L-8 35L0 13L8 35L25 39L10 11Q48 34 48 8L48-10Q49-48 7-12Z'],
    ['王冠','M-38 22-48-29-20-9 0-43 20-9 48-29 38 22ZM-38 29H38V41H-38Z']
  ];
  function stamp(g,index,x,y,size,color){
    g.save();g.translate(x,y);g.scale(size/100,size/100);
    const path=new Path2D(stamps[index][1]);
    g.strokeStyle='#ffffff';g.lineJoin='round';g.lineWidth=9;g.stroke(path);
    g.fillStyle=color;g.fill(path);g.restore();
  }
  return {fonts,looks,style,preset,glyph,compose,bitmap,hasInk,stamps,stamp};
})();
