/* MERCÚRIO E VÊNUS — MODELO GEOCÊNTRICO
 * Sketch completo para p5.js 1.11.13 em modo global, sem complementos.
 * Fonte: arquivo GeoGebra fornecido pelo usuário.
 * Valores e associações seguem as correções posteriores do usuário.
 */

// 1. CONSTANTES E PARÂMETROS
const MV = Object.freeze({
  r1:10, r2:3.9, r3:7.2, w1:1, w2:4.15, w3:13/8,
  min:-Math.PI, max:20*Math.PI, initial:2.558407346410207,
  step:.01, duration:20, samples:14000,
  xmin:-25.344902704443395, xmax:39.460824532840974,
  ymin:-20.900994748944814, ymax:21.955206481535193
});
const mvState = {t:MV.initial, direction:1, speed:1, playing:true, last:null};
const mvView = {
  venus:true, mercurio:true, paths:true, progressive:false,
  epicycles:false, vectors:false, labels:true, axes:false, grid:false,
  palette:'Original', background:'Preto', selected:'venus'
};
const mvCamera = {zoom:1, x:0, y:0, original:false};
const mvPalettes = {
  Original:['#6699ff','#c75000','#7f00ff','#ff0033'],
  Bauhaus:['#2864dd','#edb900','#e43d35','#34a6d1'],
  Oceano:['#70b8ff','#ffbd69','#36d6bc','#f58bc7']
};
const mvUI={};
let mvCanvas,mvHost,mvPaths={},mvDrag=null;

// 2. MODELO MATEMÁTICO — coordenadas normalizadas, independentes da câmera
function mvPositions(t){
  const terra={x:0,y:0};
  const sol={x:MV.r1*Math.cos(MV.w1*t),y:MV.r1*Math.sin(MV.w1*t)};
  const venus={x:sol.x+MV.r3*Math.cos(MV.w3*t),y:sol.y+MV.r3*Math.sin(MV.w3*t)};
  const mercurio={x:sol.x+MV.r2*Math.cos(MV.w2*t),y:sol.y+MV.r2*Math.sin(MV.w2*t)};
  return {terra,sol,venus,mercurio};
}
function mvDistance(a,b={x:0,y:0}){return Math.hypot(a.x-b.x,a.y-b.y);}
function mvExpected(r,w,t){return Math.sqrt(MV.r1**2+r**2+2*MV.r1*r*Math.cos((w-MV.w1)*t));}
function mvMeasures(t){
  const p=mvPositions(t),tv=mvDistance(p.venus),tm=mvDistance(p.mercurio);
  const err=Math.max(Math.abs(mvDistance(p.sol)-MV.r1),
    Math.abs(mvDistance(p.venus,p.sol)-MV.r3),Math.abs(mvDistance(p.mercurio,p.sol)-MV.r2),
    Math.abs(tv-mvExpected(MV.r3,MV.w3,t)),Math.abs(tm-mvExpected(MV.r2,MV.w2,t)));
  return {p,tv,tm,err};
}

// 3. GERAÇÃO DOS OBJETOS — uma única vez; apresentação não recria dados
function mvBuild(){
  mvPaths={venus:[],mercurio:[]};
  for(let i=0;i<=MV.samples;i++){
    const p=mvPositions(MV.min+(MV.max-MV.min)*i/MV.samples);
    mvPaths.venus.push(p.venus);mvPaths.mercurio.push(p.mercurio);
  }
}

// 4. TRANSFORMAÇÃO ENTRE COORDENADAS MATEMÁTICAS E PIXELS
function mvGetCamera(){
  const base=mvCamera.original?
    {x:(MV.xmin+MV.xmax)/2,y:(MV.ymin+MV.ymax)/2,
     scale:Math.min(width/(MV.xmax-MV.xmin),height/(MV.ymax-MV.ymin))}:
    {x:0,y:0,scale:Math.min(width,height)/39};
  return {x:base.x+mvCamera.x,y:base.y+mvCamera.y,scale:base.scale*mvCamera.zoom};
}
function mvScreen(p,c){return {x:width/2+(p.x-c.x)*c.scale,y:height/2-(p.y-c.y)*c.scale};}
function mvMath(p,c){return {x:c.x+(p.x-width/2)/c.scale,y:c.y-(p.y-height/2)/c.scale};}

// 5. ANIMAÇÃO — reflexão nos limites e avanço pelo tempo decorrido
function mvNext(t,direction,seconds,speed){
  const span=MV.max-MV.min,period=2*span;
  let phase=direction>0?t-MV.min:period-(t-MV.min);
  phase=((phase+Math.max(0,seconds)*span*speed/MV.duration)%period+period)%period;
  return phase<span?{t:MV.min+phase,direction:1}:{t:MV.max-(phase-span),direction:-1};
}
function mvAdvance(now){
  if(!mvState.playing)return;
  if(mvState.last!==null)Object.assign(mvState,mvNext(mvState.t,mvState.direction,(now-mvState.last)/1000,mvState.speed));
  mvState.last=now;
}
function mvRun(){mvState.last=mvState.playing?performance.now():null;if(mvState.playing)loop();else noLoop();}
function mvToggle(){mvAdvance(performance.now());mvState.playing=!mvState.playing;mvRun();mvRefresh();}
function mvSetTime(value,exact=false){
  if(!Number.isFinite(value)||value<MV.min-1e-8||value>MV.max+1e-8){mvUI.message.textContent='Informe t₁ entre −π e 20π.';return;}
  mvUI.message.textContent='';
  const snapped=exact?value:MV.min+Math.round((value-MV.min)/MV.step)*MV.step;
  mvState.t=Math.max(MV.min,Math.min(MV.max,snapped));mvState.playing=false;mvRun();mvRefresh();
}
function mvRestart(){Object.assign(mvState,{t:MV.min,direction:1,playing:false,last:null});mvRun();mvRefresh();}
function mvCenter(original=false){Object.assign(mvCamera,{zoom:1,x:0,y:0,original});mvRefresh();}
function mvRestore(){
  Object.assign(mvState,{t:MV.initial,direction:1,speed:1,playing:true,last:null});
  Object.assign(mvView,{venus:true,mercurio:true,paths:true,progressive:false,epicycles:false,vectors:false,
    labels:true,axes:false,grid:false,palette:'Original',background:'Preto',selected:'venus'});
  Object.assign(mvCamera,{zoom:1,x:0,y:0,original:false});mvUI.message.textContent='';mvRun();mvRefresh();
}

// 6. DESENHO
function setup(){
  mvInterface();mvCanvas=createCanvas(900,720);mvCanvas.parent(mvHost);pixelDensity(1);
  mvCanvas.elt.setAttribute('role','img');mvCanvas.elt.setAttribute('aria-label','Órbitas de Mercúrio e Vênus com Terra fixa');
  mvBuild();mvResize();mvEvents();mvRun();mvRefresh();
  document.addEventListener('visibilitychange',()=>{mvState.last=null;});
}
function draw(){mvAdvance(performance.now());mvRender();mvPanel();}
function mvRender(){
  const dark=mvView.background==='Preto',bg=dark?'#000000':'#ffffff',ink=dark?'#eff5fa':'#182b3b';
  background(bg);const c=mvGetCamera(),p=mvPositions(mvState.t),colors=mvPalettes[mvView.palette];
  mvGrid(c,dark,ink);
  const s=mvScreen(p.sol,c),o=mvScreen(p.terra,c);
  noFill();stroke(colors[1]);strokeWeight(1);circle(o.x,o.y,2*MV.r1*c.scale);
  for(const [key,color,r] of [['venus',colors[2],MV.r3],['mercurio',colors[3],MV.r2]]){
    if(!mvView[key])continue;
    if(mvView.paths){
      noFill();stroke(color);strokeWeight(1.25);beginShape();
      const count=mvView.progressive?Math.floor((mvState.t-MV.min)/(MV.max-MV.min)*MV.samples):MV.samples;
      for(let i=0;i<=Math.max(0,Math.min(MV.samples,count));i++){const q=mvScreen(mvPaths[key][i],c);vertex(q.x,q.y);}
      if(mvView.progressive){const q=mvScreen(p[key],c);vertex(q.x,q.y);}endShape();
    }
    if(mvView.epicycles){noFill();stroke(color);strokeWeight(1);drawingContext.setLineDash([5,5]);circle(s.x,s.y,2*r*c.scale);drawingContext.setLineDash([]);}
    if(mvView.vectors){const q=mvScreen(p[key],c);mvArrow(s,q,color);mvArrow(o,q,color);}
  }
  if(mvView.vectors)mvArrow(o,s,colors[1]);
  const objects=[['sol','Sol',colors[1],14],['terra','Terra',colors[0],9],
    ['venus','Vênus',colors[2],9],['mercurio','Mercúrio',colors[3],8]];
  for(const [key,label,col,size] of objects){
    if((key==='venus'||key==='mercurio')&&!mvView[key])continue;
    const q=mvScreen(p[key],c);
    if(mvView.selected===key){noFill();stroke(ink);strokeWeight(1.5);circle(q.x,q.y,size+10);}
    noStroke();fill(col);circle(q.x,q.y,size);
    if(mvView.labels){
      const below=key==='terra'||key==='mercurio',tx=Math.min(width-85,Math.max(8,q.x+12)),ty=Math.min(height-10,Math.max(18,q.y+(below?23:-14)));
      stroke(bg);strokeWeight(4);fill(col);textSize(14);text(label,tx,ty);noStroke();
    }
  }
  noStroke();fill(ink);textSize(13);text(`t₁ = ${mvFmt(mvState.t,3)}  ·  ${mvState.playing?'Reproduzindo':'Pausado'}`,14,23);
}
function mvGrid(c,dark,ink){
  if(mvView.grid){
    stroke(dark?'#1c2935':'#e1e8ef');strokeWeight(1);
    const step=c.scale<12?5:1;
    const left=c.x-width/(2*c.scale),right=c.x+width/(2*c.scale),low=c.y-height/(2*c.scale),high=c.y+height/(2*c.scale);
    for(let x=Math.ceil(left/step)*step;x<=right;x+=step){const q=mvScreen({x,y:0},c);line(q.x,0,q.x,height);}
    for(let y=Math.ceil(low/step)*step;y<=high;y+=step){const q=mvScreen({x:0,y},c);line(0,q.y,width,q.y);}
  }
  if(mvView.axes){const z=mvScreen({x:0,y:0},c);stroke(ink);strokeWeight(1);line(z.x,0,z.x,height);line(0,z.y,width,z.y);noStroke();fill(ink);textSize(13);text('x (u)',width-45,Math.min(height-8,Math.max(16,z.y-7)));text('y (u)',Math.min(width-45,Math.max(8,z.x+8)),42);}
}
function mvArrow(a,b,col){
  const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);if(len<1)return;
  stroke(col);strokeWeight(1.5);line(a.x,a.y,b.x,b.y);
  const ux=dx/len,uy=dy/len,h=Math.min(8,len*.25);
  noStroke();fill(col);triangle(b.x,b.y,b.x-h*ux+h*.45*uy,b.y-h*uy-h*.45*ux,b.x-h*ux-h*.45*uy,b.y-h*uy+h*.45*ux);
}

// 7. INTERFACE E EVENTOS — informações abaixo do conjunto lateral
function mvEl(tag,parent,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(parent)parent.appendChild(e);return e;}
function mvButton(parent,text,action){const b=mvEl('button',parent,text);b.type='button';b.onclick=action;return b;}
function mvGroup(parent,title){const g=mvEl('section',parent);g.className='mv-group';mvEl('h2',g,title);return g;}
function mvCheck(parent,key,title){const l=mvEl('label',parent);l.className='mv-check';const i=mvEl('input',l);i.type='checkbox';i.checked=mvView[key];l.append(title);i.onchange=()=>{mvView[key]=i.checked;mvRefresh();};mvUI[key]=i;}
function mvSelect(parent,title,key,options,action){const l=mvEl('label',parent,title+' '),s=mvEl('select',l);for(const [value,name] of options){const o=mvEl('option',s,name);o.value=value;}s.setAttribute('aria-label',title);s.onchange=()=>action(s.value);mvUI[key]=s;return s;}
function mvInterface(){
 mvEl('style',document.head,`
 *{box-sizing:border-box}body{margin:0;background:#0c131c;color:#edf3f8;font:16px/1.55 Arial,sans-serif}
 .mv-root{max-width:1480px;margin:auto;padding:28px}.mv-root h1{font-size:clamp(24px,2.6vw,34px);line-height:1.25;margin:0 0 12px}.mv-intro{max-width:950px;color:#bbcbd9;margin:0 0 24px}.mv-stage{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:20px;align-items:start}.mv-host{background:#000;border:1px solid #304053;border-radius:14px;overflow:hidden;min-width:0}.mv-host canvas{display:block;max-width:100%;height:auto}.mv-controls,.mv-card{background:#152231;border:1px solid #2b3c4e;border-radius:14px;padding:20px}.mv-group+.mv-group{border-top:1px solid #33475b;margin-top:20px;padding-top:18px}.mv-root h2{font-size:18px;margin:0 0 12px}.mv-root input[type=range]{display:block;width:100%;accent-color:#68d7be;margin:10px 0 18px}.mv-slider{display:block;font-size:15px}.mv-slider output{float:right;color:#8ee4cd}.mv-buttons{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}.mv-root button,.mv-root select,.mv-root input[type=number]{background:#253c52;color:#fff;border:1px solid #657e95;border-radius:7px;padding:9px 11px;font:inherit;max-width:100%}.mv-root button{cursor:pointer}.mv-root select{appearance:none;padding-right:28px;background-image:linear-gradient(45deg,transparent 50%,#d5e4f3 50%),linear-gradient(135deg,#d5e4f3 50%,transparent 50%);background-position:calc(100% - 15px) 50%,calc(100% - 10px) 50%;background-size:5px 5px;background-repeat:no-repeat}.mv-check{display:flex;gap:8px;align-items:center;margin:8px 0;font-size:15px}.mv-check input{accent-color:#68d7be}.mv-note{font-size:14px;color:#b6c7d7}.mv-root :focus-visible{outline:3px solid #ffd275;outline-offset:3px}.mv-info{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:20px}.mv-root pre{white-space:pre-wrap;overflow-wrap:anywhere;font:15px/1.75 Arial,sans-serif;margin:0}.mv-root a{color:#8ee4cd}.mv-root li{margin:12px 0}.mv-full{margin-top:20px}.mv-message{color:#ffce88;font-size:14px;min-height:1.5em}.mv-manual{display:flex;gap:8px;align-items:center}.mv-manual input{width:145px}.mv-root p{overflow-wrap:anywhere}@media(max-width:900px){.mv-stage{grid-template-columns:1fr}.mv-info{grid-template-columns:1fr}}@media(max-width:600px){.mv-root{padding:12px}.mv-controls,.mv-card{padding:16px}}
 `);
 const root=mvEl('main',document.body);root.className='mv-root';
 mvEl('h1',root,'As órbitas de Mercúrio e Vênus segundo o modelo geocêntrico');
 mvEl('p',root,'Componha movimentos circulares com a Terra fixa. Compare as trajetórias, revele seu traçado progressivamente e examine posições e distâncias.').className='mv-intro';
 const stage=mvEl('div',root);stage.className='mv-stage';mvHost=mvEl('div',stage);mvHost.className='mv-host';
 const controls=mvEl('aside',stage);controls.className='mv-controls';controls.setAttribute('aria-label','Controles da exploração');
 const playback=mvGroup(controls,'Animação');
 const lt=mvEl('label',playback,'Parâmetro t₁');lt.className='mv-slider';mvUI.tOut=mvEl('output',lt);mvUI.t=mvEl('input',lt);
 Object.assign(mvUI.t,{type:'range',min:MV.min,max:MV.max,step:'any',value:mvState.t});mvUI.t.setAttribute('aria-label','Parâmetro t₁');mvUI.t.oninput=()=>mvSetTime(Number(mvUI.t.value));
 mvUI.t.onkeydown=e=>{if(!['Home','End','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();if(e.key==='Home')mvSetTime(MV.min,true);else if(e.key==='End')mvSetTime(MV.max,true);else mvSetTime(Math.max(MV.min,Math.min(MV.max,mvState.t+(['ArrowLeft','ArrowDown'].includes(e.key)?-MV.step:MV.step))));};
 const ls=mvEl('label',playback,'Velocidade');ls.className='mv-slider';mvUI.speedOut=mvEl('output',ls);mvUI.speed=mvEl('input',ls);Object.assign(mvUI.speed,{type:'range',min:.25,max:2,step:.25,value:1});mvUI.speed.setAttribute('aria-label','Velocidade de reprodução');mvUI.speed.oninput=()=>{mvAdvance(performance.now());mvState.speed=Number(mvUI.speed.value);mvRefresh();};
 const bs=mvEl('div',playback);bs.className='mv-buttons';mvUI.play=mvButton(bs,'Pausar',mvToggle);mvButton(bs,'Reiniciar',mvRestart);mvButton(bs,'Extremo −π',()=>mvSetTime(MV.min,true));mvButton(bs,'Extremo 20π',()=>mvSetTime(MV.max,true));
 const manual=mvEl('div',playback);manual.className='mv-manual';mvUI.manual=mvEl('input',manual);Object.assign(mvUI.manual,{type:'number',min:MV.min,max:MV.max,step:'any',value:mvState.t});mvUI.manual.setAttribute('aria-label','Valor manual de t₁');mvButton(manual,'Aplicar',()=>mvSetTime(mvUI.manual.value.trim()===''?NaN:Number(mvUI.manual.value)));mvUI.manual.onkeydown=e=>{if(e.key==='Enter')mvSetTime(mvUI.manual.value.trim()===''?NaN:Number(mvUI.manual.value));};
 mvUI.message=mvEl('div',playback);mvUI.message.className='mv-message';mvUI.message.setAttribute('role','status');
 mvEl('p',playback,'−π ≤ t₁ ≤ 20π; passo manual 0,01. Ajustar t₁ pausa. Repetição nos dois sentidos. 1×: 20 s por percurso.').className='mv-note';
 const layers=mvGroup(controls,'Camadas');for(const [k,t] of [['venus','Vênus'],['mercurio','Mercúrio'],['paths','Trajetórias'],['progressive','Construção progressiva'],['epicycles','Epiciclos auxiliares'],['vectors','Vetores de composição'],['labels','Rótulos'],['axes','Eixos'],['grid','Grade']])mvCheck(layers,k,t);
 const cam=mvGroup(controls,'Câmera e aparência');const zl=mvEl('label',cam,'Zoom');zl.className='mv-slider';mvUI.zoomOut=mvEl('output',zl);mvUI.zoom=mvEl('input',zl);Object.assign(mvUI.zoom,{type:'range',min:.5,max:4,step:'any',value:1});mvUI.zoom.setAttribute('aria-label','Zoom');mvUI.zoom.oninput=()=>{mvCamera.zoom=Number(mvUI.zoom.value);mvRefresh();};
 mvSelect(cam,'Paleta','palette',Object.keys(mvPalettes).map(k=>[k,k]),v=>{mvView.palette=v;mvRefresh();});mvEl('p',cam);
 mvSelect(cam,'Fundo','background',[['Preto','Preto'],['Branco','Branco']],v=>{mvView.background=v;mvRefresh();});
 const cb=mvEl('div',cam);cb.className='mv-buttons';mvButton(cb,'Centralizar',()=>mvCenter(false));mvButton(cb,'Janela original',()=>mvCenter(true));mvButton(cb,'Restaurar tudo',mvRestore);mvButton(cb,'Exportar PNG',()=>saveCanvas(mvCanvas,'mercurio-venus-geocentrico','png'));
 const dl=mvEl('a',cam,'Baixar sketch.js completo');dl.href='sketch.js';dl.download='sketch.js';
 mvEl('p',cam,'Arraste a imagem para deslocar; use a roda para zoom. Clique em um astro para selecioná-lo. A câmera não altera o modelo.').className='mv-note';
 const info=mvEl('div',root);info.className='mv-info';const stats=mvEl('section',info);stats.className='mv-card';mvEl('h2',stats,'Parâmetros e verificações');mvUI.panel=mvEl('pre',stats);
 const selection=mvEl('section',info);selection.className='mv-card';mvEl('h2',selection,'Objeto selecionado');mvSelect(selection,'Astro','selected',[['terra','Terra'],['sol','Sol'],['venus','Vênus'],['mercurio','Mercúrio']],v=>{mvView.selected=v;mvRefresh();});mvUI.properties=mvEl('pre',selection);mvUI.properties.style.marginTop='16px';
 const model=mvEl('section',root);model.className='mv-card mv-full';mvEl('h2',model,'Modelo e interpretação');
 for(const t of [
  'T = (0,0); S(t₁) = 10(cos t₁, sen t₁). M(t₁) = S(t₁) + 3,9(cos(4,15t₁), sen(4,15t₁)). V(t₁) = S(t₁) + 7,2(cos((13/8)t₁), sen((13/8)t₁)).',
  'Associação preservada conforme as correções solicitadas: r₂ e ω₂ pertencem a Mercúrio; r₃ e ω₃ pertencem a Vênus. Os parâmetros orbitais permanecem fixos. As tabelas incorporadas ao arquivo original não foram reutilizadas.',
  'As duas curvas usam −π ≤ τ ≤ 20π. τ é o parâmetro empregado na geração das curvas; t₁ controla os marcadores. A trajetória completa aparece desde o início. No modo progressivo, o trecho [−π,t₁] cresce na ida e diminui na volta: é uma revelação do domínio, não um histórico acumulado.',
  't₁ é um parâmetro de fase. Os segundos medem a apresentação, sem conversão para dias ou anos físicos. Foi adotada a convenção de 20 s por percurso em 1×; a ida e a volta completas duram 40 s. Não se atribui essa duração ao ajuste 0,2 salvo no GeoGebra.',
  'Comprimentos em unidades normalizadas (u); ângulos trigonométricos em radianos. A janela espacial mostra x e y, não posição em função do tempo. Os marcadores não têm escala física. O modelo usa círculos uniformes e não representa excentricidades ou inclinações reais.',
  'Para cada planeta: d² = r₁² + r² + 2r₁r cos[(ω−ω₁)t₁]. Assim, Terra–Vênus varia entre 2,8 e 17,2 u; Terra–Mercúrio, entre 6,1 e 13,9 u. Na visualização vetorial: TP = TS + SP.'
 ])mvEl('p',model,t);
 mvEl('p',model,'A referência lateral não foi lida externamente; foi aplicada a disposição explicitamente solicitada. O enquadramento inicial foi centralizado para aproveitar o canvas; “Janela original” recupera os limites da construção.').className='mv-note';
 const activities=mvEl('section',root);activities.className='mv-card mv-full';mvEl('h2',activities,'Propostas de exploração');const list=mvEl('ol',activities);
 for(const t of [
  'Pause e ajuste t₁. Observe que Terra–Sol, Sol–Vênus e Sol–Mercúrio permanecem constantes, enquanto as distâncias dos planetas à Terra variam. Investigue a identidade de d² no painel.',
  'Ative epiciclos e vetores. Oculte alternadamente cada planeta para examinar a soma TP = TS + SP e a origem das voltas das trajetórias.',
  'Ative a construção progressiva e reproduza até a inversão em 20π. Observe a redução do traçado na volta e compare-a com a trajetória completa.',
  'Compare 0,5×, 1× e 2×. Investigue por que as posições em um mesmo t₁ permanecem iguais, embora cada percurso dure 40, 20 ou 10 segundos de apresentação.',
  'Selecione um astro, pause e altere zoom, deslocamento e paleta. Confirme que suas coordenadas e distâncias permanecem idênticas. Use “Janela original” e compare os enquadramentos.'
 ])mvEl('li',list,t);
}
function mvFmt(n,d=4){return n.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});}
function mvPanel(){
 const m=mvMeasures(mvState.t);mvUI.t.value=mvState.t;mvUI.tOut.textContent=mvFmt(mvState.t,3);mvUI.speed.value=mvState.speed;mvUI.speedOut.textContent=mvFmt(mvState.speed,2)+'×';mvUI.play.textContent=mvState.playing?'Pausar':'Reproduzir';
 if(document.activeElement!==mvUI.manual)mvUI.manual.value=mvState.t.toFixed(8);
 mvUI.zoom.value=mvCamera.zoom;mvUI.zoomOut.textContent=mvFmt(mvCamera.zoom,2)+'×';
 for(const k of ['venus','mercurio','paths','progressive','epicycles','vectors','labels','axes','grid'])mvUI[k].checked=mvView[k];
 mvUI.palette.value=mvView.palette;mvUI.background.value=mvView.background;mvUI.selected.value=mvView.selected;
 mvUI.panel.textContent=`${mvState.playing?'Reproduzindo':'Pausado'} · sentido ${mvState.direction>0?'crescente':'decrescente'}\nt₁ = ${mvFmt(mvState.t,6)}; intervalo [−π; 20π]\nr₁ = 10; r₂ = 3,9; r₃ = 7,2 u\nω₁ = 1; ω₂ = 4,15; ω₃ = 13/8\nTerra–Vênus: ${mvFmt(m.tv)} u; faixa [2,8; 17,2]\nTerra–Mercúrio: ${mvFmt(m.tm)} u; faixa [6,1; 13,9]\nErro máximo nas identidades: ${m.err.toExponential(2)} u\nCada percurso: ${mvFmt(MV.duration/mvState.speed,2)} s de apresentação`;
 const p=m.p[mvView.selected],names={terra:'Terra',sol:'Sol',venus:'Vênus',mercurio:'Mercúrio'};
 mvUI.properties.textContent=`${names[mvView.selected]}${(mvView.selected==='venus'||mvView.selected==='mercurio')&&!mvView[mvView.selected]?' — camada oculta':''}\nx = ${mvFmt(p.x,6)} u\ny = ${mvFmt(p.y,6)} u\nDistância à Terra: ${mvFmt(mvDistance(p),6)} u\nDistância ao Sol: ${mvFmt(mvDistance(p,m.p.sol),6)} u\n${mvView.selected==='terra'?'Origem fixa do referencial.':'Marcador sem escala de tamanho físico.'}`;
}
function mvRefresh(){mvPanel();if(!mvState.playing)redraw();}
function mvResize(){const w=Math.max(200,Math.floor(mvHost.clientWidth));resizeCanvas(w,Math.round(w*.82));}
function windowResized(){mvResize();mvRefresh();}
function mvPointer(e){const r=mvCanvas.elt.getBoundingClientRect();return {x:(e.clientX-r.left)*width/r.width,y:(e.clientY-r.top)*height/r.height};}
function mvEvents(){
 const el=mvCanvas.elt;el.style.touchAction='none';
 el.addEventListener('pointerdown',e=>{const p=mvPointer(e);mvDrag={p,x:mvCamera.x,y:mvCamera.y,scale:mvGetCamera().scale,moved:false};el.setPointerCapture(e.pointerId);});
 el.addEventListener('pointermove',e=>{if(!mvDrag)return;const p=mvPointer(e),dx=p.x-mvDrag.p.x,dy=p.y-mvDrag.p.y;if(Math.hypot(dx,dy)>4)mvDrag.moved=true;if(mvDrag.moved){mvCamera.x=mvDrag.x-dx/mvDrag.scale;mvCamera.y=mvDrag.y+dy/mvDrag.scale;mvRefresh();}});
 el.addEventListener('pointerup',e=>{if(mvDrag&&!mvDrag.moved){const p=mvPointer(e),c=mvGetCamera();let best=22;for(const [k,q] of Object.entries(mvPositions(mvState.t))){if((k==='venus'||k==='mercurio')&&!mvView[k])continue;const z=mvScreen(q,c),d=Math.hypot(p.x-z.x,p.y-z.y);if(d<best){best=d;mvView.selected=k;}}}mvDrag=null;mvRefresh();});
 for(const event of ['pointercancel','lostpointercapture'])el.addEventListener(event,()=>{mvDrag=null;});
 el.addEventListener('wheel',e=>{e.preventDefault();const p=mvPointer(e),a=mvMath(p,mvGetCamera());mvCamera.zoom=Math.max(.5,Math.min(4,mvCamera.zoom*Math.exp(-e.deltaY*.001)));const b=mvMath(p,mvGetCamera());mvCamera.x+=a.x-b.x;mvCamera.y+=a.y-b.y;mvRefresh();},{passive:false});
}
