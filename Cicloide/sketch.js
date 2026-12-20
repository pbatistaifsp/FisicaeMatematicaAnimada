/* CICLOIDE — Prompt 3 consolidado. Cole em sketch.js.
   Fonte: ParametricCurves_Ciclóide_1.ggb.
   Dependência: p5.js em modo global, sem p5.sound.
*/

// 1. CONSTANTES E PARÂMETROS
const YC = Object.freeze({
  min: Math.PI, max: 3 * Math.PI, a0: 10,
  theta0: Math.PI + 3.7, speed0: 0.35, samples: 1400,
  view: { xmin: -2.8868946887361915, xmax: 131.69008207150344,
          ymin: -40.80828149553566, ymax: 38.9034075532542 }
});
const ym = { a: YC.a0, curve: [], builds: 0 };
const ya = { theta: YC.theta0, speed: YC.speed0,
             playing: true, last: null, cycles: 0 };
const yv = { progressive: false, circle: true, segments: true,
             labels: true, axes: false, fit: true };
const yu = {};
let yCanvas, yHost;
const ycam = { zoom: 1, dx: 0, dy: 0 };
const yextra = { grid:false, selected:null, drag:null, moved:false };
const yOceano = Object.freeze(['#4fcedc','#bd97f3','#ffa86c']);
function yColor(i){return yOceano[i]}
function yInk(){return '#ecf3fa'}

// 2. MODELO MATEMÁTICO — v = a, sem coordenadas em pixels
function yPoint(theta, a = ym.a) {
  return { x: a * (theta + Math.sin(theta)), y: a * Math.cos(theta) };
}
function yObjects(theta = ya.theta, a = ym.a) {
  const P = yPoint(theta, a), C = { x: a * theta, y: 0 };
  return { P, C, E: { x: C.x, y: -a },
    O: { x: Math.PI * a, y: -a }, B: { x: Math.PI * a, y: a },
    F: { x: Math.PI * a, y: P.y }, H: { x: P.x, y: -a },
    phi: theta - Math.PI,
    // O ângulo geométrico retorna a zero após uma volta completa.
    alpha: a === 0 ? null : ((theta - Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI)
  };
}
function yAdvanceValue(theta, seconds, speed) {
  const span = YC.max - YC.min;
  const raw = theta - YC.min + seconds * span * speed / 10;
  return { theta: YC.min + ((raw % span) + span) % span,
           cycles: Math.floor(raw / span) };
}

// 3. GERAÇÃO DOS OBJETOS — somente a altera a curva completa
function yBuild() {
  ym.curve = Array.from({ length: YC.samples + 1 }, (_, i) => {
    const theta = YC.min + (YC.max - YC.min) * i / YC.samples;
    return { theta, ...yPoint(theta) };
  });
  ym.builds++;
}
function ySetA(value) {
  if (!Number.isFinite(value) || value < 0 || value > 10) {
    yu.message.textContent = 'Use a entre 0 e 10, com passo 0,1.'; return;
  }
  yAdvance(performance.now()); ym.a = Math.round(value * 10) / 10;
  if (ym.a === 0) { ya.playing = false; ya.last = null; }
  yBuild(); yRun(); yUpdate();
}

// 4. TRANSFORMAÇÃO ENTRE COORDENADAS MATEMÁTICAS E TELA
function yBaseCamera() {
  const b = YC.view, a = Math.max(ym.a, 0.5);
  if (yv.fit) return { cx: 2 * Math.PI * a, cy: 0,
    scale: Math.min((width - 80) / (2 * Math.PI * a + 2 * a),
                    (height - 80) / (3 * a)) };
  return { cx: (b.xmin + b.xmax) / 2, cy: (b.ymin + b.ymax) / 2,
    scale: Math.min(width / (b.xmax - b.xmin), height / (b.ymax - b.ymin)) };
}
function yCamera() {
 const c = yBaseCamera(); return {cx:c.cx+ycam.dx, cy:c.cy+ycam.dy, scale:c.scale*ycam.zoom};
}
function yScreen(p, cam) {
  return { x: width / 2 + (p.x - cam.cx) * cam.scale,
           y: height / 2 - (p.y - cam.cy) * cam.scale };
}

// 5. ANIMAÇÃO — usa tempo decorrido, não quantidade de quadros
function yAdvance(now) {
  if (!ya.playing) return;
  if (ya.last !== null) {
    const next = yAdvanceValue(ya.theta, Math.max(0, now - ya.last) / 1000, ya.speed);
    ya.theta = next.theta; ya.cycles += next.cycles;
  }
  ya.last = now;
}
function yRun() {
  ya.last = ya.playing ? performance.now() : null;
  if (ya.playing) loop(); else noLoop();
}
function yToggle() {
  yAdvance(performance.now());
  if (ym.a === 0) return;
  ya.playing = !ya.playing; yRun(); yUpdate();
}
function yRestart() {
  ya.playing = false; ya.theta = YC.min; ya.cycles = 0;
  yRun(); yUpdate();
}
function yManual(value) {
  if (!Number.isFinite(value)) return;
  // Malha de 0,1 rad ancorada em pi; extremos exatos preservados.
  let theta = value >= YC.max - 0.05 ? YC.max :
    YC.min + Math.round((value - YC.min) / 0.1) * 0.1;
  ya.theta = Math.max(YC.min, Math.min(YC.max, theta));
  ya.playing = false; yRun(); yUpdate();
}
function ySetSpeed(value) {
  if (!Number.isFinite(value) || value < 0.05 || value > 2) return;
  yAdvance(performance.now()); ya.speed = value; yUpdate();
}

// 6. DESENHO
function setup() {
  yInterface(); yEnhanceInterface(); yCanvas = createCanvas(800, 460); yCanvas.parent(yHost);
  yCanvas.elt.setAttribute('aria-label', 'Geração de uma cicloide por rolamento sem deslizamento');
  yCanvas.elt.style.touchAction='none';
  yCanvas.elt.addEventListener('wheel', yWheel, {passive:false});
  pixelDensity(1); yBuild(); yResize(); yRun(); yUpdate();
  document.addEventListener('visibilitychange', () => {
    if (ya.playing) ya.last = performance.now();
  });
}
function draw() { yAdvance(performance.now()); yRender(); yPanel(); }
function yLine(p, q, cam) {
  const A = yScreen(p, cam), B = yScreen(q, cam); line(A.x, A.y, B.x, B.y);
}
function yRender() {
  background("#000000");
  const cam = yCamera(), o = yObjects(), p = yScreen(o.P, cam), c = yScreen(o.C, cam);
  if (yextra.grid) yDrawGrid(cam);
  if (yv.axes) {
    stroke(65); strokeWeight(1); const z = yScreen({x:0,y:0},cam);
    line(0,z.y,width,z.y); line(z.x,0,z.x,height);
  }
  const ground = yScreen({ x: 0, y: -ym.a }, cam).y;
  stroke("#aab6c2"); strokeWeight(2); line(0,ground,width,ground);
  noFill(); stroke(yColor(0)); strokeWeight(3.5);
  beginShape();
  for (const q of ym.curve) {
    if (yv.progressive && q.theta > ya.theta) break;
    const s = yScreen(q,cam); vertex(s.x,s.y);
  }
  if (yv.progressive) vertex(p.x,p.y);
  endShape();
  if (yv.circle && ym.a > 0) {
    noFill(); stroke(yColor(1)); strokeWeight(1.2);
    circle(c.x,c.y,2*ym.a*cam.scale);
  }
  if (yv.segments) {
    strokeWeight(1.6); stroke(yInk()); yLine(o.B,o.O,cam);
    strokeWeight(1); stroke(yColor(0)); yLine(o.C,o.E,cam); yLine(o.C,o.P,cam);
    stroke(yColor(2)); yLine(o.O,o.P,cam); yLine(o.F,o.P,cam); yLine(o.P,o.H,cam);
  }
  // Ângulo PCE orientado no sentido anti-horário em coordenadas matemáticas.
  if (yv.segments && o.alpha !== null && o.alpha > 1e-10) {
    const radius = Math.min(30,ym.a*cam.scale*.55);
    const start = Math.PI/2-ya.theta;
    stroke(yColor(0)); strokeWeight(.8); const sector=color(yColor(0));sector.setAlpha(25);fill(sector);
    beginShape(); vertex(c.x,c.y);
    const count = Math.max(4,Math.ceil(50*o.alpha/(2*Math.PI)));
    for(let i=0;i<=count;i++){
      const angle=start+o.alpha*i/count;
      vertex(c.x+radius*Math.cos(angle),c.y-radius*Math.sin(angle));
    }
    endShape(CLOSE);
    if(yv.labels){
      noStroke();fill(yColor(0));textSize(13);
      const middle=start+o.alpha/2;
      text('α',c.x+(radius+12)*Math.cos(middle),c.y-(radius+12)*Math.sin(middle));
    }
  }
  noStroke();fill(yColor(0));circle(c.x,c.y,5);
  const e=yScreen(o.E,cam);circle(e.x,e.y,5);
  fill(yColor(2));circle(p.x,p.y,8);
  if(yv.labels){
    textSize(13);text('P',p.x-13,p.y-10);
    fill(yColor(0));text('C',c.x+8,c.y-4);text('E',e.x+7,e.y+19);
  }
  yDrawSelection(cam,o);
}

// 7. INTERFACE E EVENTOS — controles no painel lateral
function yEl(tag,parent,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(parent)parent.appendChild(e);return e;}
function yButton(parent,label,fn){const b=yEl('button',parent,label);b.type='button';b.onclick=fn;return b;}
function ySlider(parent,key,label,min,max,step,value,fn){
  const l=yEl('label',parent,label),out=yEl('output',l),input=yEl('input',l);
  Object.assign(input,{type:'range',min,max,step,value});input.setAttribute('aria-label',label);
  input.oninput=()=>fn(Number(input.value));
  if(key==='theta')input.onkeydown=e=>{
    if(['ArrowLeft','ArrowDown','ArrowRight','ArrowUp','Home','End'].includes(e.key)){
      e.preventDefault();fn(e.key==='Home'?YC.min:e.key==='End'?YC.max:
        Number(input.value)+(['ArrowLeft','ArrowDown'].includes(e.key)?-.1:.1));
    }
  };
  yu[key]={input,out};
}
function yInterface(){
  yEl('style',document.head,`
    body{margin:0;background:#000;color:#edf4f7;font:16px/1.5 Arial,sans-serif}
    .y-root{max-width:1100px;margin:auto;padding:22px;box-sizing:border-box}
    .y-root h1{font-size:28px;margin:0 0 10px}.y-host{width:100%;background:#000}
    .y-host canvas{display:block;max-width:100%;height:auto}
    .y-controls{margin-top:16px;padding:18px;background:#1c2b37;border-radius:10px}
    .y-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:18px}
    .y-grid label{display:block;font-size:14px}.y-grid output{float:right;color:#8ee5cd}
    input[type=range]{display:block;width:100%;margin-top:12px;accent-color:#5cd4b2}
    .y-buttons{display:flex;gap:10px;flex-wrap:wrap;margin:18px 0}
    .y-root button{background:#29465a;color:white;border:1px solid #7995a6;border-radius:6px;padding:10px;font:inherit;cursor:pointer}
    .y-root button:disabled{opacity:.5;cursor:default}.y-root :focus-visible{outline:3px solid #ffda85;outline-offset:3px}
    .y-check{display:inline-flex;align-items:center;gap:7px;margin:8px 18px 8px 0}
    .y-root pre{white-space:pre-wrap;background:#16232e;padding:16px;font:15px/1.65 Arial,sans-serif}
    .y-note{font-size:14px;color:#bfceda}.y-message{color:#ffd18b}
    @media(max-width:600px){.y-root{padding:12px}.y-root h1{font-size:24px}}
  `);
  const root=yEl('main',document.body);root.className='y-root';
  yEl('h1',root,'Cicloide — rolamento sem deslizamento');
  yEl('p',root,'Um ponto da circunferência gera a curva enquanto o centro se desloca. O vínculo v = a preserva o rolamento sem deslizamento.');
  yHost=yEl('div',root);yHost.className='y-host';
  const controls=yEl('section',root);controls.className='y-controls';yu.root=root;yu.controls=controls;
  const grid=yEl('div',controls);grid.className='y-grid';
  ySlider(grid,'a','Raio a (u)',0,10,.1,ym.a,ySetA);
  ySlider(grid,'theta','Parâmetro θ (rad)',YC.min,YC.max,'any',ya.theta,yManual);
  ySlider(grid,'speed','Velocidade de apresentação',.05,2,.05,ya.speed,ySetSpeed);
  yu.link=yEl('p',controls);
  const buttons=yEl('div',controls);buttons.className='y-buttons';
  yu.play=yButton(buttons,'Pausar',yToggle);
  yButton(buttons,'Reiniciar em π',yRestart);
  yButton(buttons,'Mostrar fim',()=>{ya.theta=YC.max;ya.playing=false;yRun();yUpdate();});
  yButton(buttons,'Restaurar configuração',yRestore);
  yu.fit=yButton(buttons,'Enquadrar construção',()=>{yv.fit=!yv.fit;Object.assign(ycam,{zoom:1,dx:0,dy:0});yUpdate();});
  for(const [key,label] of [['progressive','Trajetória progressiva'],['circle','Circunferência'],['segments','Segmentos e ângulo'],['labels','Rótulos'],['axes','Eixos']]){
    const l=yEl('label',controls);l.className='y-check';const i=yEl('input',l);i.type='checkbox';i.checked=yv[key];yu[key]=i;
    l.appendChild(document.createTextNode(label));i.onchange=()=>{yv[key]=i.checked;yUpdate();};
  }
  yu.message=yEl('p',controls,'');yu.message.className='y-message';yu.message.setAttribute('role','status');
  yEl('p',controls,'a: 0 a 10, passo 0,1; v acompanha a. θ: π a 3π, passo manual 0,1 rad e extremos exatos. Reprodução: 0,05 a 2, passo 0,05; inicial 0,35. O ajuste manual pausa. Reiniciar pausa em π; Restaurar recupera o estado salvo em reprodução.').className='y-note';
  yu.panel=yEl('pre',root,'');
  yEl('p',root,'Modelo: P(θ) = (a(θ + sen θ), a cos θ), C = (aθ,0), E = (aθ,−a), O = (πa,−a) e B = (πa,a). F e H são as projeções horizontal e vertical de P.');
  yEl('p',root,'φ = θ − π é o ângulo percorrido desde o início. A translação do centro é aφ, igual ao comprimento de arco aφ da circunferência. O ângulo geométrico α = ∠PCE é orientado e volta a zero após uma volta completa; φ conserva o valor 2π no fim.');
  yEl('p',root,'O parâmetro θ não é tempo físico. A velocidade de apresentação usa a convenção nominal de 10/velocidade segundos por travessia. A animação cresce de π a 3π e retorna ao início, com salto horizontal de −2πa. A trajetória completa é o padrão; a opção progressiva termina exatamente em P e recomeça a cada ciclo.').className='y-note';
}
function yFmt(n,d=3){return n.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});}
function yPanel(){
  const o=yObjects(),radius=Math.hypot(o.P.x-o.C.x,o.P.y-o.C.y),travel=o.C.x-o.O.x,arc=ym.a*o.phi;
  yu.a.input.value=ym.a;yu.a.out.textContent=yFmt(ym.a,1);
  yu.theta.input.value=ya.theta;yu.theta.out.textContent=yFmt(ya.theta,4);
  yu.speed.input.value=ya.speed;yu.speed.out.textContent=yFmt(ya.speed,2);
  yu.link.textContent=`v = a = ${yFmt(ym.a,1)} u/rad numericamente; v não é ajustado de forma independente.`;
  yu.play.textContent=ya.playing?'Pausar':'Reproduzir';yu.play.disabled=ym.a===0;
  yu.fit.textContent=yv.fit?'Voltar à janela original':'Enquadrar construção';
  yu.message.textContent=ym.a===0?'a = 0: curva e circunferência degeneram; α não é definido. A animação foi pausada.':'';
  yu.panel.textContent=`${ya.playing?'Reproduzindo':'Pausado'}; ciclos: ${ya.cycles}\n`+
    `P = (${yFmt(o.P.x)}, ${yFmt(o.P.y)}) u\nC = (${yFmt(o.C.x)}, 0) u\n`+
    `θ = ${yFmt(ya.theta,6)} rad; φ = ${yFmt(o.phi,6)} rad\n`+
    `α = ${o.alpha===null?'indefinido':yFmt(o.alpha,6)+' rad = '+yFmt(o.alpha*180/Math.PI,3)+'°'}\n`+
    `|CP| = ${yFmt(radius,6)} u; erro em |CP| = a: ${Math.abs(radius-ym.a).toExponential(2)} u\n`+
    `Translação desde o início: ${yFmt(travel,6)} u\nArco da roda aφ: ${yFmt(arc,6)} u\n`+
    `Erro da condição de rolamento: ${Math.abs(travel-arc).toExponential(2)} u\n`+
    `Travessia nominal: ${yFmt(10/ya.speed)} s de apresentação`;
  if(yu.selection) ySelectionPanel(o);
  if(yu.zoom) {yu.zoom.input.value=ycam.zoom;yu.zoom.out.textContent=yFmt(ycam.zoom,2)+'×';}
}
function yUpdate(){yPanel();if(!ya.playing)redraw();}
function yRestore(){
  Object.assign(ycam,{zoom:1,dx:0,dy:0});Object.assign(yextra,{grid:false,selected:null});
  yu.grid.checked=false;
  ym.a=YC.a0;Object.assign(ya,{theta:YC.theta0,speed:YC.speed0,playing:true,last:null,cycles:0});
  Object.assign(yv,{progressive:false,circle:true,segments:true,labels:true,axes:false,fit:true});
  for(const key of ['progressive','circle','segments','labels','axes'])yu[key].checked=yv[key];
  yBuild();yRun();yUpdate();
}
function yResize(){const w=Math.max(240,Math.floor(yHost.clientWidth));resizeCanvas(w,Math.max(360,Math.min(620,Math.round(w*.68))));}
function windowResized(){yResize();yUpdate();}

// 8. EXPLORAÇÃO DIDÁTICA, CÂMERA, SELEÇÃO E EXPORTAÇÃO
function yEnhanceInterface(){
 yEl('style',document.head,`
 .y-root{max-width:1500px;padding:28px}.y-root h1{letter-spacing:-.03em;font-size:32px}
 .y-stage{display:grid;grid-template-columns:minmax(0,1fr) 350px;gap:20px;align-items:start}
 .y-host{border-radius:12px;overflow:hidden;position:sticky;top:16px}
 .y-controls{margin:0;padding:20px}.y-grid{grid-template-columns:1fr;gap:20px}
 .y-root h2{font-size:22px}.y-root h3{font-size:17px;margin:18px 0 12px}
 .y-grid input{cursor:pointer}.y-buttons{gap:8px}.y-root button{font-size:14px}
 .y-check{display:flex;margin:10px 0;font-size:14px}.y-check input{width:17px;height:17px}
 .y-controls p{font-size:14px}.y-info{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:24px}
 .y-box{background:#182632;padding:22px;border-radius:12px}.y-root pre{margin:0;background:none;padding:0}
 .y-root select{width:100%;padding:10px;margin:8px 0;background:#29465a;color:white;border:1px solid #7995a6;border-radius:6px;font:inherit}
 .y-root a{color:#8ee5cd}.y-root li{margin:12px 0}.y-root p{max-width:100ch}

 .y-controls{min-width:0;box-sizing:border-box;max-height:var(--altura,620px);overflow-y:auto;scrollbar-gutter:stable}
 .y-controls h2{margin:0 0 16px}.y-controls a{display:block;margin-top:10px;font-size:14px}
 .y-controls input{accent-color:#4fcedc}.y-controls h2,.y-controls h3{color:#a3e8ee}
 .y-host{min-width:0;outline:1px solid #354653}.y-notes p{margin:7px 0}.y-notes{margin-top:16px}
 .y-box{min-width:0;overflow-wrap:anywhere}.y-root select{box-sizing:border-box}
 @media(max-width:800px){.y-controls{max-height:none;overflow:visible;scrollbar-gutter:auto}}
 @media(max-width:800px){.y-stage{grid-template-columns:1fr}.y-host{position:static}.y-grid{grid-template-columns:repeat(auto-fit,minmax(200px,1fr))}.y-info{grid-template-columns:1fr}}
 @media(max-width:600px){.y-root{padding:12px}.y-root h1{font-size:25px}}
 `);
 const root=yu.root,stage=yEl('div');stage.className='y-stage';root.insertBefore(stage,yHost);
 stage.append(yHost,yu.controls);
 const title=yEl('h2',null,'Parâmetros e construção');title.style.fontSize='20px';yu.controls.prepend(title);
 const camTitle=yEl('h3',yu.controls,'Câmera');
 ySlider(yu.controls,'zoom','Zoom (apenas visual)',.3,4,.05,1,n=>{ycam.zoom=n;yUpdate();});
 const row=yEl('div',yu.controls);row.className='y-buttons';
 yButton(row,'Centralizar',()=>{Object.assign(ycam,{dx:0,dy:0});yUpdate();});
 yButton(row,'Exportar PNG',()=>{yAdvance(performance.now());yRender();saveCanvas(yCanvas,'cicloide','png');});
 yEl('p',yu.controls,'Arraste o canvas para deslocar a câmera. Use a roda do mouse para zoom. Clique em P, C, E, O, B, F ou H para selecionar.').className='y-note';
 yEl('h3',yu.controls,'Grade e seleção');
 for(const [key,label] of [['grid','Grade']]){

  const l=yEl('label',yu.controls);l.className='y-check';const i=yEl('input',l);i.type='checkbox';yu[key]=i;
  l.append(document.createTextNode(label));i.onchange=()=>{yextra[key]=i.checked;yUpdate();};
 }
 const info=yEl('section');info.className='y-info';root.insertBefore(info,yu.panel);
 const results=yEl('div',info);results.className='y-box';yEl('h2',results,'Parâmetros e verificações');results.append(yu.panel);
 const selected=yEl('div',info);selected.className='y-box';yEl('h2',selected,'Objeto selecionado');yu.selection=yEl('p',selected);
 const selLabel=yEl('label',yu.controls,'Selecionar ponto');yu.objectSelect=yEl('select',selLabel);yu.objectSelect.setAttribute('aria-label','Selecionar ponto');
 for(const name of ['', 'P','C','E','O','B','F','H']){const op=yEl('option',yu.objectSelect,name||'Nenhum');op.value=name;}
 yu.objectSelect.onchange=()=>{yextra.selected=yu.objectSelect.value||null;yUpdate();};
 yEl('p',selected,'Coordenadas em unidades de comprimento (u). Ângulos em radianos. θ é um parâmetro geométrico; a velocidade controla apenas a apresentação.').className='y-note';
 const explanation=yEl('h2',null,'A matemática da cicloide');root.insertBefore(explanation,info.nextSibling);
 const activities=yEl('section',root);activities.className='y-box';yEl('h2',activities,'Propostas de exploração');const list=yEl('ol',activities);
 for(const text of [
 'Varie a entre 1 e 10. Observe a altura 2a e a largura 2πa do arco. Investigue por que a razão largura/altura permanece igual a π.',
 'Pause, use Reiniciar e depois Mostrar fim. Compare a translação do centro com o arco aφ: ambos crescem de 0 a 2πa.',
 'Ative a trajetória progressiva e acompanhe P. Em θ = 2π a altura é a; nos extremos θ = π e 3π, P toca a reta y = −a. Verifique que a velocidade paramétrica se anula nas cúspides.',
 'Selecione C, E ou P, pause e altere zoom e deslocamento. Verifique que as coordenadas e |CP| permanecem iguais.',
 'Reduza a até zero. Observe a degeneração da curva e explique por que ∠PCE deixa de ser definido.'
 ])yEl('li',list,text);
 const foot=yEl('p',root);foot.className='y-note';foot.textContent='Adaptação de ParametricCurves_Ciclóide_1.ggb: os pontos auxiliares foram vinculados ao raio; o objeto de interseção indefinido foi omitido. A curva é amostrada em 1.400 segmentos. A escala de reprodução é nominal e não foi calibrada com o relógio do GeoGebra.';
 const source=yEl('a',foot,' Construção original no GeoGebra');source.href='https://www.geogebra.org/calculator/hqtybsna';source.target='_blank';source.rel='noopener';
 const download=yEl('a',yu.controls,'Baixar sketch.js completo');download.href='sketch.js';download.download='Cicloide_sketch.js';
 const notes=yEl('div');notes.className='y-notes';
 const intro=root.querySelector(':scope > p');
 stage.after(notes);notes.append(intro,...yu.controls.querySelectorAll('p'));
 new ResizeObserver(()=>yu.controls.style.setProperty('--altura',yHost.offsetHeight+'px')).observe(yHost);

 // No editor, o link de download é substituído pela exportação do próprio arquivo hospedado.
}
function yDrawGrid(cam){
 const unit=10**Math.floor(Math.log10(70/cam.scale));
 const step=[1,2,5,10].map(x=>x*unit).find(x=>x*cam.scale>=35)||10*unit;
 const xmin=cam.cx-width/(2*cam.scale),xmax=cam.cx+width/(2*cam.scale),ymin=cam.cy-height/(2*cam.scale),ymax=cam.cy+height/(2*cam.scale);
 stroke(35);strokeWeight(1);
 for(let x=Math.ceil(xmin/step)*step;x<=xmax;x+=step)yLine({x,y:ymin},{x,y:ymax},cam);
 for(let y=Math.ceil(ymin/step)*step;y<=ymax;y+=step)yLine({x:xmin,y},{x:xmax,y},cam);
}
function yDrawSelection(cam,o){
 if(!yextra.selected)return;const s=yScreen(o[yextra.selected],cam);
 noFill();stroke(yInk());strokeWeight(2);circle(s.x,s.y,19);
 noStroke();fill(yInk());textSize(14);text(yextra.selected,s.x+14,s.y-12);
}
function ySelectionPanel(o){
 const name=yextra.selected;if(yu.objectSelect)yu.objectSelect.value=name||'';if(!name){yu.selection.textContent='Clique em um ponto no canvas para consultar suas coordenadas. Pontos coincidentes podem ser alternados por cliques sucessivos.';return;}
 const definitions={P:'Ponto gerador sobre a circunferência',C:'Centro da roda',E:'Contato da roda com a reta y = −a',O:'Cúspide inicial da cicloide',B:'Extremo superior da referência vertical',F:'Projeção horizontal de P na referência vertical',H:'Projeção vertical de P na reta de apoio'};
 yu.selection.textContent=`${name} — ${definitions[name]}. (${yFmt(o[name].x,5)}, ${yFmt(o[name].y,5)}) u.`;
}
function yWheel(e){
 e.preventDefault();const old=yCamera(),rect=yCanvas.elt.getBoundingClientRect();
 const px=(e.clientX-rect.left)*width/rect.width,py=(e.clientY-rect.top)*height/rect.height;
 const wx=old.cx+(px-width/2)/old.scale,wy=old.cy-(py-height/2)/old.scale;
 ycam.zoom=Math.max(.3,Math.min(4,ycam.zoom*Math.exp(-e.deltaY*.001)));
 const next=yCamera();ycam.dx+=wx-(next.cx+(px-width/2)/next.scale);ycam.dy+=wy-(next.cy-(py-height/2)/next.scale);yUpdate();
}
function mousePressed(e){
 if(!e||e.target!==yCanvas.elt||e.button!==0)return;
 yextra.drag={x:mouseX,y:mouseY,dx:ycam.dx,dy:ycam.dy,scale:yCamera().scale};yextra.moved=false;
}
function mouseDragged(){
 const d=yextra.drag;if(!d)return;
 if(Math.hypot(mouseX-d.x,mouseY-d.y)>3)yextra.moved=true;
 ycam.dx=d.dx-(mouseX-d.x)/d.scale;ycam.dy=d.dy+(mouseY-d.y)/d.scale;yUpdate();return false;
}
function mouseReleased(){
 const d=yextra.drag;if(!d)return;yextra.drag=null;
 if(!yextra.moved){const o=yObjects(),cam=yCamera();const names=['P','C','E','O','B','F','H'].filter(n=>{const p=yScreen(o[n],cam);return Math.hypot(mouseX-p.x,mouseY-p.y)<14;});
 const i=names.indexOf(yextra.selected);yextra.selected=names.length?names[(i+1)%names.length]:null;yUpdate();}
}
