/* SATURNO — modelo geocêntrico. Cole em sketch.js.
   Dependência: p5.js em modo global, sem bibliotecas adicionais.
   Fonte: https://www.desmos.com/calculator/fces0fjzdt */

// 1. CONSTANTES E PARÂMETROS
const SAT = Object.freeze({
  r1:1, r2:9.58, w1:1, w2:1/29.46,
  initial:9.7, max:60*Math.PI, pathMax:60*Math.PI,
  period:20, samples:12000,
  xmin:-20.6721085029498, xmax:22.172337277742056,
  ymin:-14.743722538501913, ymax:16.27621843324021
});
// Início pausado: a fonte não confirma se a reprodução estava ativa.
const sa = { t:SAT.initial, speed:1, playing:false, last:null, cycles:0 };
const sv = { path:true, epicycle:false, segment:true, labels:true };
const su = {};
let saHost, saCanvas, saPath=[];

// 2. MODELO MATEMÁTICO — todas as posições em unidades normalizadas
function saPosition(t) {
  const earth={x:0,y:0};
  const sun={x:SAT.r1*Math.cos(SAT.w1*t),y:SAT.r1*Math.sin(SAT.w1*t)};
  const planet={x:sun.x+SAT.r2*Math.cos(SAT.w2*t),
                y:sun.y+SAT.r2*Math.sin(SAT.w2*t)};
  return {earth,sun,planet};
}
function saMeasures(t) {
  const o=saPosition(t);
  const ts=Math.hypot(o.sun.x,o.sun.y);
  const sj=Math.hypot(o.planet.x-o.sun.x,o.planet.y-o.sun.y);
  const rg=Math.hypot(o.planet.x,o.planet.y);
  const expected=Math.sqrt(SAT.r1**2+SAT.r2**2+
    2*SAT.r1*SAT.r2*Math.cos((SAT.w1-SAT.w2)*t));
  return {...o,ts,sj,rg,expected};
}

// 3. GERAÇÃO DOS OBJETOS — executada uma única vez
function saBuild() {
  saPath=Array.from({length:SAT.samples+1},(_,i)=>
    saPosition(SAT.pathMax*i/SAT.samples).planet);
}

// 4. COORDENADAS MATEMÁTICAS E COORDENADAS DE TELA
function saOriginalCamera() {
  return {x:(SAT.xmin+SAT.xmax)/2,y:(SAT.ymin+SAT.ymax)/2,
    scale:Math.min(width/(SAT.xmax-SAT.xmin),height/(SAT.ymax-SAT.ymin))};
}
function saScreen(p,c) {
  return {x:width/2+(p.x-c.x)*c.scale,y:height/2-(p.y-c.y)*c.scale};
}

// 5. ANIMAÇÃO — avanço pelo tempo decorrido, sem depender dos quadros
function saAdvanceValue(t,seconds,speed) {
  const raw=t+seconds*SAT.max*speed/SAT.period;
  return {t:((raw%SAT.max)+SAT.max)%SAT.max,cycles:Math.floor(raw/SAT.max)};
}
function saAdvance(now) {
  if(!sa.playing)return;
  if(sa.last!==null){
    const next=saAdvanceValue(sa.t,Math.max(0,now-sa.last)/1000,sa.speed);
    sa.t=next.t;sa.cycles+=next.cycles;
  }
  sa.last=now;
}
function saRun() {
  sa.last=sa.playing?performance.now():null;
  if(sa.playing)loop();else noLoop();
}
function saToggle() {
  saAdvance(performance.now());sa.playing=!sa.playing;saRun();saRefresh();
}
function saManual(value) {
  if(!Number.isFinite(value))return;
  sa.t=Math.max(0,Math.min(SAT.max,value>=SAT.max-.05?SAT.max:Math.round(value*10)/10));
  sa.playing=false;saRun();saRefresh();
}
function saRestart() {
  Object.assign(sa,{t:0,playing:false,last:null,cycles:0});saRun();saRefresh();
}
function saOriginalRestore() {
  Object.assign(sa,{t:SAT.initial,speed:1,playing:false,last:null,cycles:0});
  Object.assign(sv,{path:true,epicycle:false,segment:true,labels:true});
  for(const k of Object.keys(sv))su[k].checked=sv[k];
  saRun();saRefresh();
}

// 6. DESENHO
function setup() {
  saInterface();saCanvas=createCanvas(900,650);saCanvas.parent(saHost);
  saCanvas.elt.setAttribute('role','img');
  saCanvas.elt.setAttribute('aria-label','Terra fixa, Sol móvel e trajetória geocêntrica de Saturno');
  pixelDensity(1);saBuild();saResize();saEvents();saRun();saRefresh();
  document.addEventListener('visibilitychange',()=>{sa.last=null;});
}
function draw() {saAdvance(performance.now());saRender();saPanel();}
function saOriginalRender() {
  background(0);
  const c=saCamera(),o=saPosition(sa.t);
  const e=saScreen(o.earth,c),s=saScreen(o.sun,c),p=saScreen(o.planet,c);
  noFill();stroke('#2d70b3');strokeWeight(1);
  // O domínio 0..4π cobre duas vezes a mesma circunferência.
  circle(e.x,e.y,2*SAT.r1*c.scale);
  if(sv.path){
    noFill();stroke('#fa7e19');strokeWeight(1.5);beginShape();
    for(const q of saPath){const z=saScreen(q,c);vertex(z.x,z.y);}
    endShape(); // Não fechar artificialmente o traçado.
  }
  if(sv.epicycle){
    // 60π*ω2 > 2π: a imagem geométrica é a circunferência inteira.
    drawingContext.setLineDash([5,4]);stroke('#2d70b3');strokeWeight(.8);noFill();
    circle(s.x,s.y,2*SAT.r2*c.scale);drawingContext.setLineDash([]);
  }
  if(sv.segment){stroke('#fa7e19');strokeWeight(5);line(e.x,e.y,p.x,p.y);}
  // Diâmetros dos marcadores em pixels, sem significado de raio físico.
  noStroke();fill('#2d70b3');circle(s.x,s.y,20);
  fill('#c74440');circle(e.x,e.y,10);
  fill('#fa7e19');circle(p.x,p.y,10);
  if(sv.labels){
    saLabel('Terra',e.x-18,e.y+23,'#c74440');
    saLabel('Sol',s.x+14,s.y-14,'#2d70b3');
    saLabel('Saturno',p.x+10,p.y-12,'#b85000');
  }
  noStroke();fill('#333');textSize(13);
  text(`t₁ = ${saFmt(sa.t,3)}; reprodução ${saFmt(sa.speed,2)}×`,12,22);
}
function saLabel(name,x,y,ink) {
  textSize(14);stroke(255);strokeWeight(4);fill(ink);text(name,x,y);noStroke();
}

// 7. INTERFACE E EVENTOS — controles abaixo do canvas
function saEl(tag,parent,textValue) {
  const e=document.createElement(tag);
  if(textValue!==undefined)e.textContent=textValue;
  if(parent)parent.appendChild(e);return e;
}
function saButton(parent,label,action) {
  const b=saEl('button',parent,label);b.type='button';b.onclick=action;return b;
}
function saOriginalInterface() {
  saEl('style',document.head,`
    body{margin:0;background:#101820;color:#edf4f7;font:16px/1.5 Arial,sans-serif}
    .sa-root{max-width:1100px;margin:auto;padding:24px;box-sizing:border-box}
    .sa-root h1{font-size:28px;margin:0 0 12px}.sa-host{width:100%;background:#000}
    .sa-host canvas{display:block;max-width:100%;height:auto}
    .sa-controls{margin-top:16px;background:#1c2b37;padding:18px;border-radius:10px}
    .sa-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:22px}
    .sa-grid label{font-size:15px}.sa-grid output{float:right;color:#8ee5cd}
    .sa-grid input{display:block;width:100%;margin-top:12px;accent-color:#5cd4b2}
    .sa-buttons{display:flex;gap:10px;flex-wrap:wrap;margin:18px 0}
    .sa-root button{background:#29465a;color:white;border:1px solid #7995a6;padding:10px 14px;border-radius:6px;font:inherit;cursor:pointer}
    .sa-root :focus-visible{outline:3px solid #ffda85;outline-offset:3px}
    .sa-check{display:inline-flex;align-items:center;gap:6px;margin:6px 18px 6px 0}
    .sa-root pre{white-space:pre-wrap;background:#16232e;padding:18px;font:15px/1.65 Arial,sans-serif}
    .sa-note{font-size:14px;color:#c5d2dc}
    @media(max-width:600px){.sa-root{padding:12px}.sa-root h1{font-size:23px}}
  `);
  const root=saEl('main',document.body);root.className='sa-root';
  saEl('h1',root,'A órbita de Saturno segundo o modelo geocêntrico');
  saEl('p',root,'Terra fixa, Sol como centro móvel do epiciclo e Saturno em uma composição de movimentos circulares.');
  saHost=saEl('div',root);saHost.className='sa-host';
  const controls=saEl('section',root);controls.className='sa-controls';
  const grid=saEl('div',controls);grid.className='sa-grid';
  const lt=saEl('label',grid,'Parâmetro t₁');su.tOut=saEl('output',lt);su.t=saEl('input',lt);
  Object.assign(su.t,{type:'range',min:0,max:SAT.max,step:'any',value:sa.t});
  su.t.setAttribute('aria-label','Parâmetro t₁');su.t.oninput=()=>saManual(Number(su.t.value));
  su.t.onkeydown=e=>{
    if(!['Home','End','ArrowLeft','ArrowDown','ArrowRight','ArrowUp'].includes(e.key))return;
    e.preventDefault();saManual(e.key==='Home'?0:e.key==='End'?SAT.max:
      sa.t+(['ArrowLeft','ArrowDown'].includes(e.key)?-.1:.1));
  };
  const ls=saEl('label',grid,'Velocidade de reprodução');su.speedOut=saEl('output',ls);su.speed=saEl('input',ls);
  Object.assign(su.speed,{type:'range',min:.25,max:2,step:.25,value:1});
  su.speed.setAttribute('aria-label','Velocidade de reprodução');
  su.speed.oninput=()=>{
    const value=Number(su.speed.value);if(!Number.isFinite(value)||value<.25||value>2)return;
    saAdvance(performance.now());sa.speed=value;saRefresh();
  };
  const buttons=saEl('div',controls);buttons.className='sa-buttons';
  su.play=saButton(buttons,'Reproduzir',saToggle);
  saButton(buttons,'Reiniciar em zero',saRestart);
  saButton(buttons,'Mostrar extremo 60π',()=>{sa.t=SAT.max;sa.playing=false;saRun();saRefresh();});
  saButton(buttons,'Restaurar configuração',saRestore);
  for(const [key,label] of [['path','Trajetória completa'],['epicycle','Epiciclo auxiliar'],['segment','Segmento Terra–Saturno'],['labels','Rótulos']]){
    const l=saEl('label',controls);l.className='sa-check';const b=saEl('input',l);
    b.type='checkbox';b.checked=sv[key];su[key]=b;l.appendChild(document.createTextNode(label));
    b.onchange=()=>{sv[key]=b.checked;saRefresh();};
  }
  saEl('p',controls,'t₁: 0 a 60π; passo manual 0,1 e extremo exato. O ajuste manual pausa. Velocidade: 0,25× a 2×, passo 0,25×. Reiniciar pausa em zero; Restaurar retorna a t₁ = 9,7.').className='sa-note';
  su.panel=saEl('pre',root);
  saEl('p',root,'Parâmetros fixos: r₁ = 1; r₂ = 9,58; ω₁ = 1; ω₂ = 1/29,46. Comprimentos em unidades normalizadas (u); os marcadores dos astros não representam tamanhos físicos.');
  saEl('p',root,'Modelo: S(t₁) = (cos t₁, sen t₁); Jg(t₁) = S(t₁) + 9,58(cos(t₁/29,46), sen(t₁/29,46)). A trajetória completa usa 0 ≤ τ ≤ 60π, não sendo um histórico acumulado.');
  saEl('p',root,'t₁ é um parâmetro de fase, não tempo físico. Em 1×, a travessia de 0 a 60π leva 20 s de apresentação. O retorno é crescente e descontínuo: o ponto em 60π não coincide com o inicial. O epiciclo auxiliar começa oculto, conforme o Desmos.').className='sa-note';
}
function saFmt(n,d=4) {return n.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});}
function saOriginalPanel() {
  const m=saMeasures(sa.t);
  su.t.value=sa.t;su.tOut.textContent=saFmt(sa.t);
  su.speed.value=sa.speed;su.speedOut.textContent=saFmt(sa.speed,2)+'×';
  su.play.textContent=sa.playing?'Pausar':'Reproduzir';
  su.panel.textContent=`${sa.playing?'Reproduzindo':'Pausado'}; ciclos: ${sa.cycles}\n`+
    `t₁ = ${saFmt(sa.t,6)}\nSol: (${saFmt(m.sun.x)}, ${saFmt(m.sun.y)}) u\n`+
    `Saturno: (${saFmt(m.planet.x)}, ${saFmt(m.planet.y)}) u\n`+
    `Distância Terra–Saturno: ${saFmt(m.rg,6)} u; intervalo teórico [8,58; 10,58] u\n`+
    `Erro em |TS| = 1: ${Math.abs(m.ts-SAT.r1).toExponential(2)} u\n`+
    `Erro em |SJg| = 9,58: ${Math.abs(m.sj-SAT.r2).toExponential(2)} u\n`+
    `Erro na fórmula de r_g: ${Math.abs(m.rg-m.expected).toExponential(2)} u\n`+
    `Travessia na velocidade atual: ${saFmt(SAT.period/sa.speed,2)} s de apresentação`;
}
function saRefresh() {saPanel();if(!sa.playing)redraw();}
function saResize() {
  const w=Math.max(240,Math.floor(saHost.clientWidth));
  resizeCanvas(w,Math.round(w*(SAT.ymax-SAT.ymin)/(SAT.xmax-SAT.xmin)));
}
function windowResized() {saResize();saRefresh();}


// CONSOLIDAÇÃO: câmera, camadas, seleção e exploração didática.
const sc={zoom:1,x:0,y:0,grid:false,axes:false,palette:'Original',progressive:false,selection:'planet'};
const sp={Original:['#c74440','#2d70b3','#fa7e19'],Bauhaus:['#e53935','#2265d8','#edb900'],Oceano:['#b253af','#00a7ab','#ef7750']};
function saCamera(){const c=saOriginalCamera();return {x:c.x+sc.x,y:c.y+sc.y,scale:c.scale*sc.zoom};}
function saRender(){
 const bg='#000000',ink='#edf4f7';background(bg);
 const c=saCamera(),o=saPosition(sa.t),colors=sp[sc.palette];
 if(sc.grid||sc.axes){
  strokeWeight(1);for(let i=-60;i<=60;i++){
   if(sc.grid){stroke('#253141');const a=saScreen({x:i,y:0},c),b=saScreen({x:0,y:i},c);line(a.x,0,a.x,height);line(0,b.y,width,b.y);}
  }
  if(sc.axes){stroke(ink);const z=saScreen({x:0,y:0},c);line(z.x,0,z.x,height);line(0,z.y,width,z.y);}
 }
 const e=saScreen(o.earth,c),s=saScreen(o.sun,c),p=saScreen(o.planet,c);
 noFill();stroke(colors[1]);strokeWeight(1);circle(e.x,e.y,2*c.scale);
 if(sv.path){stroke(colors[2]);strokeWeight(1.5);beginShape();
  const count=sc.progressive?Math.floor(sa.t/SAT.pathMax*SAT.samples):SAT.samples;
  for(let i=0;i<=count;i++){const z=saScreen(saPath[i],c);vertex(z.x,z.y);}
  if(sc.progressive)vertex(p.x,p.y);endShape();
 }
 if(sv.epicycle){drawingContext.setLineDash([5,4]);stroke(colors[1]);strokeWeight(1);circle(s.x,s.y,2*SAT.r2*c.scale);drawingContext.setLineDash([]);}
 if(sv.segment){stroke(colors[2]);strokeWeight(3);line(e.x,e.y,p.x,p.y);}
 for(const [k,z,name,col,diam] of [['sun',s,'Sol',colors[1],20],['earth',e,'Terra',colors[0],10],['planet',p,'Saturno',colors[2],12]]){
  if(sc.selection===k){noFill();stroke(ink);strokeWeight(1.5);circle(z.x,z.y,diam+9);}
  noStroke();fill(col);circle(z.x,z.y,diam);
  if(sv.labels){textSize(14);stroke(bg);strokeWeight(4);fill(col);text(name,z.x+14,z.y+(k==='earth'?24:-12));noStroke();}
 }
 noStroke();fill(ink);textSize(13);text('t₁ = '+saFmt(sa.t,3)+' · '+(sa.playing?'Reproduzindo':'Pausado'),12,22);
}
function saInterface(){
 saOriginalInterface();const root=document.querySelector('.sa-root'),controls=document.querySelector('.sa-controls');
 const stage=saEl('div');stage.className='sa-stage';root.insertBefore(stage,saHost);stage.append(saHost,controls);
 saEl('style',document.head,`.sa-root{max-width:1450px}.sa-stage{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:18px;align-items:start}.sa-controls{margin:0}.sa-grid{display:block}.sa-grid label{display:block;margin-bottom:18px}.sa-host{border-radius:12px;overflow:hidden}.sa-controls h2{font-size:18px}.sa-root select{padding:8px;background:#29465a;color:white;border:1px solid #7995a6;border-radius:6px;max-width:100%}.sa-extra{margin-top:22px;padding:20px;background:#16232e;border-radius:10px}.sa-root a{color:#8ee5cd}.sa-root li{margin:12px 0}@media(max-width:850px){.sa-stage{grid-template-columns:1fr}.sa-controls{margin-top:0}}`);
 saEl('h2',controls,'Câmera e aparência');
 function check(key,label){const l=saEl('label',controls);l.className='sa-check';const b=saEl('input',l);b.type='checkbox';l.append(label);b.onchange=()=>{sc[key]=b.checked;saRefresh();};su['c_'+key]=b;}
 for(const [k,t] of [['grid','Grade (1 u)'],['axes','Eixos'],['progressive','Crescimento sincronizado']])check(k,t);
 const zl=saEl('label',controls,'Zoom da câmera');su.zoom=saEl('input',zl);Object.assign(su.zoom,{type:'range',min:.5,max:5,step:.1,value:1});su.zoom.style.width='100%';su.zoom.oninput=()=>{sc.zoom=Number(su.zoom.value);saRefresh();};
 const pal=saEl('label',controls,'Paleta ');su.palette=saEl('select',pal);for(const k of Object.keys(sp)){const op=saEl('option',su.palette,k);op.value=k;}su.palette.onchange=()=>{sc.palette=su.palette.value;saRefresh();};
 const bs=saEl('div',controls);bs.className='sa-buttons';
 saButton(bs,'Centralizar',()=>{sc.x=0;sc.y=0;sc.zoom=1;su.zoom.value=1;saRefresh();});
 saButton(bs,'Exportar PNG',()=>saveCanvas(saCanvas,'saturno-modelo-geocentrico','png'));
 const a=saEl('a',controls,'Baixar sketch.js completo');a.href='sketch.js';a.download='sketch.js';
 saEl('p',controls,'Arraste a imagem para deslocar a câmera; use a roda para zoom. Clique em um astro para selecioná-lo. Nenhum desses gestos altera o modelo.').className='sa-note';
 const section=saEl('section',root);section.className='sa-extra';saEl('h2',section,'Objeto selecionado');
 su.select=saEl('select',section);for(const [k,t] of [['planet','Saturno'],['sun','Sol'],['earth','Terra']]){const op=saEl('option',su.select,t);op.value=k;}su.select.onchange=()=>{sc.selection=su.select.value;saRefresh();};su.selected=saEl('p',section);
 saEl('h2',section,'Relações e propostas de exploração');
 saEl('p',section,'r_g² = 1 + 9,58² + 2·9,58·cos[(1 − 1/29,46)t₁]. O modelo compõe círculos uniformes: não incorpora excentricidade, inclinação orbital ou tamanhos reais.');
 const list=saEl('ol',section);for(const t of [
 'Pause e mova t₁: verifique que Terra–Sol permanece 1 u e Sol–Saturno permanece 9,58 u. Observe a variação de Terra–Saturno entre 8,58 e 10,58 u.',
 'Ative o epiciclo auxiliar e o segmento Terra–Saturno. Compare os dois vetores cuja soma fornece a posição de Saturno.',
 'Alterne entre trajetória completa e crescimento sincronizado. A primeira mostra 0 ≤ τ ≤ 60π; a segunda revela apenas 0 ≤ τ ≤ t₁. O ciclo animado termina em 60π e reinicia o trecho.',
 'Compare 0,5×, 1× e 2×: a geometria permanece idêntica; a travessia demora 40, 20 e 10 segundos de apresentação, respectivamente.',
 'Mude zoom, desloque a câmera e troque a paleta. Confirme no painel que posições e distâncias não se alteram.'])saEl('li',list,t);
 saEl('p',section,'A referência lateral não pôde ser lida externamente; foi aplicada a organização especificada. O traçado é amostrado em 12.001 posições e não é fechado artificialmente. O estado inicial é pausado; a velocidade corresponde ao período de apresentação salvo, sem conversão para anos físicos.').className='sa-note';
 const source=saEl('a',section,'Construção original no Desmos');source.href='https://www.desmos.com/calculator/fces0fjzdt';source.target='_blank';source.rel='noopener';
}
function saPanel(){saOriginalPanel();if(su.selected){const p=saPosition(sa.t)[sc.selection];su.select.value=sc.selection;su.selected.textContent=`Posição: (${saFmt(p.x)}, ${saFmt(p.y)}) u. Distância à Terra: ${saFmt(Math.hypot(p.x,p.y))} u. Marcadores sem escala de tamanho físico.`;}}
function saRestore(){Object.assign(sc,{zoom:1,x:0,y:0,grid:false,axes:false,palette:'Original',progressive:false,selection:'planet'});for(const k of ['grid','axes','progressive'])su['c_'+k].checked=false;su.palette.value='Original';su.zoom.value=1;saOriginalRestore();}
function saEvents(){
 let drag=null;const el=saCanvas.elt;el.style.touchAction='none';
 el.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,px:sc.x,py:sc.y,moved:false};el.setPointerCapture(e.pointerId);});
 el.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>4)drag.moved=true;const c=saCamera();sc.x=drag.px-dx/c.scale;sc.y=drag.py+dy/c.scale;saRefresh();});
 el.addEventListener('pointerup',e=>{if(drag&&!drag.moved){const r=el.getBoundingClientRect(),x=(e.clientX-r.left)*width/r.width,y=(e.clientY-r.top)*height/r.height,c=saCamera();let best=22;for(const [k,p] of Object.entries(saPosition(sa.t))){const z=saScreen(p,c),d=Math.hypot(z.x-x,z.y-y);if(d<best){best=d;sc.selection=k;}}}drag=null;saRefresh();});
 el.addEventListener('pointercancel',()=>{drag=null;});
 el.addEventListener('wheel',e=>{e.preventDefault();sc.zoom=Math.max(.5,Math.min(5,sc.zoom*Math.exp(-e.deltaY*.001)));su.zoom.value=sc.zoom;saRefresh();},{passive:false});
}
