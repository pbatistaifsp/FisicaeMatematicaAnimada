/* MARTE, JÚPITER E SATURNO - MODELO GEOCÊNTRICO
 * Sketch completo: p5.js 1.11.13 em modo global, sem complementos.
 * Modelo extraído do arquivo GeoGebra fornecido; Terra corrigida para (0,0).
 */

// 1. CONSTANTES E PARÂMETROS
const PT=Object.freeze({r1:5,w1:1,min:0,max:60*Math.PI,initial:60*Math.PI,step:.1,duration:20,samples:18000,
 xmin:-139.9664235895023,xmax:145.49422003076648,ymin:-72.14698539306593,ymax:66.17560609727207});
const PB=Object.freeze({
 marte:{name:'Marte',r:7.6,w:.52,size:10},
 jupiter:{name:'Júpiter',r:26,w:.084,size:9},
 saturno:{name:'Saturno',r:47.5,w:1/29.457,size:10}
});
const ps={t:PT.initial,speed:.2,playing:false,last:null};
const pv={marte:true,jupiter:true,saturno:true,paths:true,progressive:false,labels:true,centers:false,
 deferents:false,epicycles:false,vectors:false,line:false,axes:false,grid:false,palette:'Original',background:'Preto',selected:'saturno'};
const pc={x:0,y:0,zoom:1,original:false};
// Ordem das cores: Terra, Sol, Marte, Júpiter, Saturno.
const palettes={Original:['#6699ff','#c75000','#ff0000','#ffeacd','#7f00ff'],Bauhaus:['#288be1','#edbe26','#e83c3c','#f5f5f0','#4d8cff'],Oceano:['#79baff','#ffc568','#f58886','#45d9c1','#c69aff']};
const pu={};let pCanvas,pHost,pPaths={},pDrag=null;

// 2. MODELO MATEMÁTICO — todos os dados em coordenadas matemáticas
function positions(t){
 const earth={x:0,y:0},sun={x:PT.r1*Math.cos(t),y:PT.r1*Math.sin(t)},centers={},planets={};
 for(const [k,b] of Object.entries(PB)){const a={x:b.r*Math.cos(b.w*t),y:b.r*Math.sin(b.w*t)};centers[k]=a;planets[k]={x:a.x+sun.x,y:a.y+sun.y};}
 return {earth,sun,centers,planets};
}
function distance(a,b={x:0,y:0}){return Math.hypot(a.x-b.x,a.y-b.y);}
function measures(t){
 const p=positions(t),values={};let error=Math.abs(distance(p.sun)-5);
 for(const [k,b] of Object.entries(PB)){
  const q=p.planets[k],d=distance(q),expected=Math.sqrt(25+b.r*b.r+10*b.r*Math.cos((b.w-1)*t));
  const epicycle=distance(q,p.centers[k]),sunDistance=distance(q,p.sun);
  error=Math.max(error,Math.abs(d-expected),Math.abs(epicycle-5),Math.abs(sunDistance-b.r));
  values[k]={d,epicycle,sunDistance};
 }
 return {p,values,error};
}

// 3. GERAÇÃO DOS OBJETOS — somente uma vez; parâmetros orbitais fixos
function buildObjects(){
 for(const k of Object.keys(PB))pPaths[k]=[];
 for(let i=0;i<=PT.samples;i++){const p=positions(PT.max*i/PT.samples);for(const k of Object.keys(PB))pPaths[k].push(p.planets[k]);}
}

// 4. COORDENADAS MATEMÁTICAS E COORDENADAS DE TELA
function getCamera(){
 const base=pc.original?{x:(PT.xmin+PT.xmax)/2,y:(PT.ymin+PT.ymax)/2,scale:Math.min(width/(PT.xmax-PT.xmin),height/(PT.ymax-PT.ymin))}:{x:0,y:0,scale:Math.min(width,height)/116};
 return {x:base.x+pc.x,y:base.y+pc.y,scale:base.scale*pc.zoom};
}
function screenPoint(p,c){return {x:width/2+(p.x-c.x)*c.scale,y:height/2-(p.y-c.y)*c.scale};}
function mathPoint(p,c){return {x:c.x+(p.x-width/2)/c.scale,y:c.y-(p.y-height/2)/c.scale};}

// 5. ANIMAÇÃO — crescente, única, encerrada em 60π
// Convenção: 1× = 20 s por percurso; 0,2× = 100 s.
function nextTime(t,seconds,speed){return Math.min(PT.max,t+Math.max(0,seconds)*PT.max*speed/PT.duration);}
function advance(now){
 if(!ps.playing)return;
 if(ps.last!==null){ps.t=nextTime(ps.t,(now-ps.last)/1000,ps.speed);if(ps.t>=PT.max){ps.t=PT.max;ps.playing=false;ps.last=null;noLoop();return;}}
 ps.last=now;
}
function configureLoop(){ps.last=ps.playing?performance.now():null;if(ps.playing)loop();else noLoop();}
function togglePlayback(){advance(performance.now());if(ps.playing)ps.playing=false;else{if(ps.t>=PT.max)ps.t=0;ps.playing=true;}configureLoop();refresh();}
function setTime(v,exact=false){
 if(!Number.isFinite(v)||v<0||v>PT.max){pu.message.textContent='Informe t₁ entre 0 e 60π.';return;}
 pu.message.textContent='';ps.t=exact?v:Math.max(0,Math.min(PT.max,Math.round(v*10)/10));ps.playing=false;configureLoop();refresh();
}
function restart(){Object.assign(ps,{t:0,playing:false,last:null});configureLoop();refresh();}
function centerCamera(original=false){Object.assign(pc,{x:0,y:0,zoom:1,original});refresh();}
function restore(){
 Object.assign(ps,{t:PT.initial,speed:.2,playing:false,last:null});
 Object.assign(pv,{marte:true,jupiter:true,saturno:true,paths:true,progressive:false,labels:true,centers:false,deferents:false,epicycles:false,vectors:false,line:false,axes:false,grid:false,palette:'Original',background:'Preto',selected:'saturno'});
 Object.assign(pc,{x:0,y:0,zoom:1,original:false});pu.message.textContent='';configureLoop();refresh();
}

// 6. DESENHO
function setup(){
 createInterface();pCanvas=createCanvas(900,740);pCanvas.parent(pHost);pixelDensity(1);
 pCanvas.elt.setAttribute('role','img');pCanvas.elt.setAttribute('aria-label','Terra na origem e órbitas de Marte, Júpiter e Saturno');
 buildObjects();resizeExplorer();registerEvents();configureLoop();refresh();document.addEventListener('visibilitychange',()=>{ps.last=null;});
}
function draw(){advance(performance.now());renderScene();updatePanel();}
function renderScene(){
 const dark=pv.background==='Preto',bg=dark?'#000000':'#ffffff',ink=dark?'#eff5fa':'#172c41',colors=palettes[pv.palette];background(bg);
 const c=getCamera(),p=positions(ps.t),o=screenPoint(p.earth,c),s=screenPoint(p.sun,c);
 drawGrid(c,dark,ink);noFill();stroke(colors[1]);strokeWeight(1);circle(o.x,o.y,10*c.scale);
 let index=2;
 for(const [k,b] of Object.entries(PB)){
  const col=colors[index++];if(!pv[k])continue;
  const q=screenPoint(p.planets[k],c),a=screenPoint(p.centers[k],c);
  if(pv.paths){
   noFill();let lineColor=color(pv.palette==='Original'&&k==='saturno'?'#6557d2':col);lineColor.setAlpha(210);stroke(lineColor);strokeWeight(1.2);beginShape();
   const end=pv.progressive?Math.floor(ps.t/PT.max*PT.samples):PT.samples;
   for(let i=0;i<=Math.max(0,Math.min(PT.samples,end));i++){const z=screenPoint(pPaths[k][i],c);vertex(z.x,z.y);}if(pv.progressive)vertex(q.x,q.y);endShape();
  }
  if(pv.deferents&&k!=='marte'){noFill();stroke(col);strokeWeight(1);circle(o.x,o.y,2*b.r*c.scale);}
  if(pv.epicycles&&k!=='marte'){drawingContext.setLineDash([6,5]);noFill();stroke(col);strokeWeight(1);circle(a.x,a.y,10*c.scale);drawingContext.setLineDash([]);}
  if(pv.centers&&k!=='marte'){noStroke();fill(col);circle(a.x,a.y,5);if(pv.labels){stroke(bg);strokeWeight(3);textSize(13);fill(col);text(k==='jupiter'?'A':'D',a.x+8,a.y+16);noStroke();}}
  if(k==='jupiter'&&pv.vectors){arrow(o,s,colors[1]);arrow(s,q,col);arrow(o,q,col);}
  if(k==='jupiter'&&pv.line){const dx=q.x-o.x,dy=q.y-o.y,len=Math.hypot(dx,dy),ext=2*Math.hypot(width,height);if(len>1e-9){stroke(col);strokeWeight(1);line(o.x-dx/len*ext,o.y-dy/len*ext,o.x+dx/len*ext,o.y+dy/len*ext);}}
 }
 const bodies=[['earth','Terra',p.earth,colors[0],8],['sun','Sol',p.sun,colors[1],14],...Object.entries(PB).map(([k,b],i)=>[k,b.name,p.planets[k],colors[i+2],b.size])];
 for(const [k,name,pos,col,size] of bodies){
  if(PB[k]&&!pv[k])continue;const q=screenPoint(pos,c);if(pv.selected===k){noFill();stroke(ink);strokeWeight(1.5);circle(q.x,q.y,size+9);}noStroke();fill(col);circle(q.x,q.y,size);
  if(pv.labels){stroke(bg);strokeWeight(4);fill(col);textSize(14);text(name,q.x+(k==='earth'?-35:12),q.y+((k==='earth'||k==='marte')?23:-14));noStroke();}
 }
 noStroke();fill(ink);textSize(13);text(`t₁ = ${fmt(ps.t,3)} · ${fmt(ps.speed,1)}× · ${ps.playing?'Reproduzindo':'Pausado'}`,14,23);
}
function drawGrid(c,dark,ink){
 if(pv.grid){stroke(dark?'#1c2935':'#e1e8ef');strokeWeight(1);const step=c.scale<4?10:5;
 const left=c.x-width/(2*c.scale),right=c.x+width/(2*c.scale),low=c.y-height/(2*c.scale),high=c.y+height/(2*c.scale);
 for(let x=Math.ceil(left/step)*step;x<=right;x+=step){const z=screenPoint({x,y:0},c);line(z.x,0,z.x,height);}
 for(let y=Math.ceil(low/step)*step;y<=high;y+=step){const z=screenPoint({x:0,y},c);line(0,z.y,width,z.y);}}
 if(pv.axes){const z=screenPoint({x:0,y:0},c);stroke(ink);strokeWeight(1);line(z.x,0,z.x,height);line(0,z.y,width,z.y);fill(ink);noStroke();textSize(13);text('x (u)',width-45,Math.max(35,Math.min(height-8,z.y-8)));text('y (u)',Math.max(8,Math.min(width-45,z.x+8)),42);}
}
function arrow(a,b,col){const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);if(len<1)return;stroke(col);strokeWeight(1.5);line(a.x,a.y,b.x,b.y);const ux=dx/len,uy=dy/len,h=Math.min(8,len*.25);noStroke();fill(col);triangle(b.x,b.y,b.x-h*ux+h*.45*uy,b.y-h*uy-h*.45*ux,b.x-h*ux-h*.45*uy,b.y-h*uy+h*.45*ux);}

// 7. INTERFACE E EVENTOS — controles laterais, informações abaixo
function element(tag,parent,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(parent)parent.appendChild(e);return e;}
function button(parent,label,action){const b=element('button',parent,label);b.type='button';b.onclick=action;return b;}
function group(parent,title){const s=element('section',parent);s.className='pt-group';element('h2',s,title);return s;}
function checkbox(parent,key,label){const l=element('label',parent);l.className='pt-check';const i=element('input',l);i.type='checkbox';i.checked=pv[key];l.append(label);i.onchange=()=>{pv[key]=i.checked;refresh();};pu[key]=i;}
function selection(parent,label,key,options,action){const l=element('label',parent,label+' '),s=element('select',l);s.setAttribute('aria-label',label);for(const [v,t] of options){const o=element('option',s,t);o.value=v;}s.onchange=()=>action(s.value);pu[key]=s;}
function createInterface(){
 element('style',document.head,`
 *{box-sizing:border-box}body{margin:0;background:#0c131c;color:#edf3f8;font:16px/1.55 Arial,sans-serif}.pt-root{max-width:1480px;margin:auto;padding:28px}.pt-root h1{font-size:clamp(24px,2.6vw,34px);line-height:1.25;margin:0 0 12px}.pt-intro{max-width:950px;color:#bbcbd9;margin:0 0 24px}.pt-stage{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:20px;align-items:start}.pt-host{background:#000;border:1px solid #304053;border-radius:14px;overflow:hidden;min-width:0}.pt-host canvas{display:block;max-width:100%;height:auto}.pt-controls,.pt-card{background:#152231;border:1px solid #2b3c4e;border-radius:14px;padding:20px}.pt-group+.pt-group{border-top:1px solid #33475b;margin-top:20px;padding-top:18px}.pt-root h2{font-size:18px;margin:0 0 12px}.pt-root input[type=range]{display:block;width:100%;accent-color:#68d7be;margin:10px 0 18px}.pt-slider{display:block;font-size:15px}.pt-slider output{float:right;color:#8ee4cd}.pt-buttons{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}.pt-root button,.pt-root select,.pt-root input[type=number]{background:#253c52;color:#fff;border:1px solid #657e95;border-radius:7px;padding:9px 11px;font:inherit;max-width:100%}.pt-root button{cursor:pointer}.pt-root select{appearance:none;padding-right:28px;background-image:linear-gradient(45deg,transparent 50%,#d5e4f3 50%),linear-gradient(135deg,#d5e4f3 50%,transparent 50%);background-position:calc(100% - 15px) 50%,calc(100% - 10px) 50%;background-size:5px 5px;background-repeat:no-repeat}.pt-check{display:flex;gap:8px;align-items:center;margin:8px 0;font-size:15px}.pt-check input{accent-color:#68d7be}.pt-note{font-size:14px;color:#b6c7d7}.pt-root :focus-visible{outline:3px solid #ffd275;outline-offset:3px}.pt-info{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:20px}.pt-root pre{white-space:pre-wrap;overflow-wrap:anywhere;font:15px/1.75 Arial,sans-serif;margin:0}.pt-root a{color:#8ee4cd}.pt-root li{margin:12px 0}.pt-full{margin-top:20px}.pt-message{color:#ffce88;font-size:14px;min-height:1.5em}.pt-manual{display:flex;gap:8px;align-items:center}.pt-manual input{width:145px}.pt-root p{overflow-wrap:anywhere}@media(max-width:900px){.pt-stage,.pt-info{grid-template-columns:1fr}}@media(max-width:600px){.pt-root{padding:12px}.pt-controls,.pt-card{padding:16px}}
 `);
 const root=element('main',document.body);root.className='pt-root';element('h1',root,'Marte, Júpiter e Saturno - modelo geocêntrico');
 element('p',root,'Explore a composição de movimentos circulares com a Terra na origem. Compare as trajetórias dos três planetas e examine os centros, os epiciclos e as distâncias.').className='pt-intro';
 const stage=element('div',root);stage.className='pt-stage';pHost=element('div',stage);pHost.className='pt-host';const controls=element('aside',stage);controls.className='pt-controls';controls.setAttribute('aria-label','Controles do explorador');
 const anim=group(controls,'Animação');const lt=element('label',anim,'Parâmetro t₁');lt.className='pt-slider';pu.timeOut=element('output',lt);pu.time=element('input',lt);
 Object.assign(pu.time,{type:'range',min:0,max:PT.max,step:'any',value:ps.t});pu.time.setAttribute('aria-label','Parâmetro t₁');pu.time.oninput=()=>{const v=Number(pu.time.value);setTime(v,v===0||v>=PT.max);};
 pu.time.onkeydown=e=>{if(!['Home','End','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();if(e.key==='Home')setTime(0,true);else if(e.key==='End')setTime(PT.max,true);else setTime(Math.max(0,Math.min(PT.max,ps.t+(['ArrowLeft','ArrowDown'].includes(e.key)?-.1:.1))));};
 const ls=element('label',anim,'Velocidade');ls.className='pt-slider';pu.speedOut=element('output',ls);pu.speed=element('input',ls);Object.assign(pu.speed,{type:'range',min:.1,max:2,step:.1,value:.2});pu.speed.setAttribute('aria-label','Velocidade de apresentação');pu.speed.oninput=()=>{advance(performance.now());ps.speed=Number(pu.speed.value);refresh();};
 const bs=element('div',anim);bs.className='pt-buttons';pu.play=button(bs,'Reproduzir do início',togglePlayback);button(bs,'Reiniciar em zero',restart);button(bs,'Extremo 60π',()=>setTime(PT.max,true));
 const manual=element('div',anim);manual.className='pt-manual';pu.manual=element('input',manual);Object.assign(pu.manual,{type:'number',min:0,max:PT.max,step:'any',value:ps.t});pu.manual.setAttribute('aria-label','Valor manual de t₁');const apply=()=>setTime(pu.manual.value.trim()===''?NaN:Number(pu.manual.value));button(manual,'Aplicar',apply);pu.manual.onkeydown=e=>{if(e.key==='Enter')apply();};pu.message=element('div',anim);pu.message.className='pt-message';pu.message.setAttribute('role','status');
 element('p',anim,'0 ≤ t₁ ≤ 60π; passo manual 0,1. O ajuste manual pausa. Avanço crescente único, encerrado em 60π. Em 0,2×: 100 s por percurso.').className='pt-note';
 const layers=group(controls,'Camadas');for(const [k,t] of [['marte','Marte'],['jupiter','Júpiter'],['saturno','Saturno'],['paths','Trajetórias'],['progressive','Construção progressiva'],['labels','Rótulos'],['centers','Centros A e D'],['deferents','Círculos de Júpiter e Saturno'],['epicycles','Epiciclos de Júpiter e Saturno'],['vectors','Vetores para Júpiter'],['line','Reta Terra–Júpiter'],['axes','Eixos'],['grid','Grade']])checkbox(layers,k,t);
 const camera=group(controls,'Câmera e aparência');const zl=element('label',camera,'Zoom');zl.className='pt-slider';pu.zoomOut=element('output',zl);pu.zoom=element('input',zl);Object.assign(pu.zoom,{type:'range',min:.5,max:5,step:'any',value:1});pu.zoom.setAttribute('aria-label','Zoom');pu.zoom.oninput=()=>{pc.zoom=Number(pu.zoom.value);refresh();};
 selection(camera,'Paleta','palette',Object.keys(palettes).map(k=>[k,k]),v=>{pv.palette=v;refresh();});element('p',camera);selection(camera,'Fundo','background',[['Preto','Preto'],['Branco','Branco']],v=>{pv.background=v;refresh();});
 const cb=element('div',camera);cb.className='pt-buttons';button(cb,'Centralizar',()=>centerCamera(false));button(cb,'Janela original',()=>centerCamera(true));button(cb,'Restaurar tudo',restore);button(cb,'Exportar PNG',()=>saveCanvas(pCanvas,'marte-jupiter-saturno','png'));
 const dl=element('a',camera,'Baixar sketch.js completo');dl.href='sketch.js';dl.download='sketch.js';element('p',camera,'Arraste para deslocar a câmera; use a roda para zoom. Clique em um astro para selecioná-lo. Câmera, cores e camadas não alteram as posições calculadas.').className='pt-note';
 const info=element('div',root);info.className='pt-info';const stats=element('section',info);stats.className='pt-card';element('h2',stats,'Parâmetros e verificações');pu.panel=element('pre',stats);
 const selected=element('section',info);selected.className='pt-card';element('h2',selected,'Objeto selecionado');selection(selected,'Astro','selected',[['earth','Terra'],['sun','Sol'],['marte','Marte'],['jupiter','Júpiter'],['saturno','Saturno']],v=>{pv.selected=v;refresh();});pu.properties=element('pre',selected);pu.properties.style.marginTop='16px';
 const model=element('section',root);model.className='pt-card pt-full';element('h2',model,'Modelo e interpretação');
 for(const t of [
 'Terra: T = (0,0). Sol: S(t₁) = 5(cos t₁, sen t₁). Para cada planeta: P(t₁) = r(cos(ωt₁), sen(ωt₁)) + S(t₁). Marte: r₂ = 7,6; ω₂ = 0,52. Júpiter: r₃ = 26; ω₃ = 0,084. Saturno: r₄ = 47,5; ω₄ = 1/29,457.',
 'A correção coloca a Terra na origem usada pelas expressões. Os centros de Júpiter e Saturno são A = 26(cos(0,084t₁), sen(0,084t₁)) e D = 47,5(cos(t₁/29,457), sen(t₁/29,457)). Seus epiciclos têm raio 5 u. O arquivo não contém um epiciclo auxiliar explícito para Marte.',
 'As trajetórias usam o parâmetro τ em 0 ≤ τ ≤ 60π. t₁ determina as posições instantâneas. As curvas completas não são um histórico acumulado. A construção progressiva opcional revela o trecho [0,t₁], com o extremo ligado à posição exata do planeta.',
 't₁ é um parâmetro de fase; os segundos medem apenas a apresentação. Convenção adotada: 1× percorre o intervalo em 20 s; 0,2× em 100 s. Não há conversão para dias ou anos físicos. Ao atingir 60π, a animação pausa; “Reproduzir do início” inicia novo percurso em zero.',
 'As distâncias satisfazem d² = 25 + r² + 10r cos[(ω−1)t₁]. Faixas teóricas: Marte [2,6;12,6] u; Júpiter [21;31] u; Saturno [42,5;52,5] u. As distâncias de cada planeta ao centro de seu epiciclo são 5 u.',
 'Comprimentos em unidades normalizadas (u); argumentos trigonométricos em radianos. A vista é espacial x–y, não posição versus tempo. Os marcadores não representam tamanhos físicos. Esta composição circular simplificada não inclui equante, excentricidades ou inclinações orbitais.'
 ])element('p',model,t);
 element('p',model,'A referência lateral exigiu autenticação segundo a orientação fornecida; foi aplicada a organização descrita. O enquadramento inicial foi centralizado; “Janela original” recupera os limites salvos. Em telas estreitas, os controles ficam abaixo do canvas.').className='pt-note';
 const exploration=element('section',root);exploration.className='pt-card pt-full';element('h2',exploration,'Propostas de exploração');const list=element('ol',exploration);
 for(const t of [
 'Oculte dois planetas e ajuste t₁. Compare as voltas de cada trajetória e as diferentes razões entre a rotação comum e a componente lenta.',
 'Ative os centros A e D, os círculos e os epiciclos. Observe como a posição de Júpiter ou Saturno resulta de um círculo de raio 5 u cujo centro também se move.',
 'Ative os vetores para Júpiter e verifique TP = TS + SP. Compare o comprimento constante de SP com a distância variável da Terra ao planeta.',
 'Reinicie em zero e ative a construção progressiva. Compare 0,2× e 1×: o percurso dura 100 ou 20 s, mas os pontos de uma mesma posição t₁ são os mesmos. Observe o encerramento em 60π.',
 'Pause e selecione um astro. Altere zoom, deslocamento, fundo e paleta; verifique que suas coordenadas e distâncias permanecem iguais. Compare “Centralizar” e “Janela original”.'
 ])element('li',list,t);
}
function fmt(n,d=4){return n.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});}
function updatePanel(){
 const m=measures(ps.t);pu.time.value=ps.t;pu.timeOut.textContent=fmt(ps.t,3);pu.speed.value=ps.speed;pu.speedOut.textContent=fmt(ps.speed,1)+'×';pu.zoom.value=pc.zoom;pu.zoomOut.textContent=fmt(pc.zoom,2)+'×';pu.play.textContent=ps.playing?'Pausar':ps.t>=PT.max?'Reproduzir do início':'Reproduzir';if(document.activeElement!==pu.manual)pu.manual.value=ps.t.toFixed(8);
 for(const k of ['marte','jupiter','saturno','paths','progressive','labels','centers','deferents','epicycles','vectors','line','axes','grid'])pu[k].checked=pv[k];pu.palette.value=pv.palette;pu.background.value=pv.background;pu.selected.value=pv.selected;
 const lines=[ps.playing?'Reproduzindo':ps.t>=PT.max?'Pausado no extremo superior':'Pausado',`t₁ = ${fmt(ps.t,6)}; intervalo [0;60π]`,'r₁ = 5 u; ω₁ = 1','Terra = (0,0) u'];
 for(const [k,b] of Object.entries(PB))lines.push(`${b.name}: r = ${fmt(b.r,1)} u; ω = ${fmt(b.w,8)}`,`  Distância à Terra: ${fmt(m.values[k].d)} u; faixa [${fmt(b.r-5,1)};${fmt(b.r+5,1)}]`);
 lines.push(`Erro máximo nas identidades: ${m.error.toExponential(2)} u`,`Duração do percurso: ${fmt(PT.duration/ps.speed,1)} s de apresentação`);pu.panel.textContent=lines.join('\n');
 const k=pv.selected,q=k==='earth'?m.p.earth:k==='sun'?m.p.sun:m.p.planets[k],name=k==='earth'?'Terra':k==='sun'?'Sol':PB[k].name;
 const extra=PB[k]?`\nDistância ao centro do epiciclo: ${fmt(m.values[k].epicycle,6)} u`:'';
 pu.properties.textContent=`${name}${PB[k]&&!pv[k]?' — camada oculta':''}\nx = ${fmt(q.x,6)} u\ny = ${fmt(q.y,6)} u\nDistância à Terra: ${fmt(distance(q),6)} u\nDistância ao Sol: ${fmt(distance(q,m.p.sun),6)} u${extra}\n${k==='earth'?'Origem fixa do referencial.':'Marcador sem escala de tamanho físico.'}`;
}
function refresh(){updatePanel();if(!ps.playing)redraw();}
function resizeExplorer(){const w=Math.max(200,Math.floor(pHost.clientWidth));resizeCanvas(w,Math.round(w*.82));}
function windowResized(){resizeExplorer();refresh();}
function pointer(e){const r=pCanvas.elt.getBoundingClientRect();return {x:(e.clientX-r.left)*width/r.width,y:(e.clientY-r.top)*height/r.height};}
function registerEvents(){
 const el=pCanvas.elt;el.style.touchAction='none';
 el.addEventListener('pointerdown',e=>{pDrag={p:pointer(e),x:pc.x,y:pc.y,scale:getCamera().scale,moved:false};el.setPointerCapture(e.pointerId);});
 el.addEventListener('pointermove',e=>{if(!pDrag)return;const p=pointer(e),dx=p.x-pDrag.p.x,dy=p.y-pDrag.p.y;if(Math.hypot(dx,dy)>4)pDrag.moved=true;if(pDrag.moved){pc.x=pDrag.x-dx/pDrag.scale;pc.y=pDrag.y+dy/pDrag.scale;refresh();}});
 el.addEventListener('pointerup',e=>{if(pDrag&&!pDrag.moved){const p=pointer(e),c=getCamera(),o=positions(ps.t);let best=22;for(const [k,q] of Object.entries({earth:o.earth,sun:o.sun,...o.planets})){if(PB[k]&&!pv[k])continue;const z=screenPoint(q,c),d=Math.hypot(p.x-z.x,p.y-z.y);if(d<best){best=d;pv.selected=k;}}}pDrag=null;refresh();});
 for(const ev of ['pointercancel','lostpointercapture'])el.addEventListener(ev,()=>{pDrag=null;});
 el.addEventListener('wheel',e=>{e.preventDefault();const p=pointer(e),a=mathPoint(p,getCamera());pc.zoom=Math.max(.5,Math.min(5,pc.zoom*Math.exp(-e.deltaY*.001)));const b=mathPoint(p,getCamera());pc.x+=a.x-b.x;pc.y+=a.y-b.y;refresh();},{passive:false});
}
