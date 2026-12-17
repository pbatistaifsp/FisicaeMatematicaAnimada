/* JÚPITER NO MODELO GEOCÊNTRICO — Prompt 3 consolidado
   Fonte: https://www.desmos.com/calculator/u4rwnscqjo
   Cole todo o conteúdo em sketch.js. Dependência: p5.js, modo global.
   Testado com p5.js 1.11.13; não utiliza p5.sound.
*/

// 1. CONSTANTES E PARÂMETROS
const JUP = Object.freeze({
  r1: 1, r2: 5.2, w1: 1, w2: 1 / 11.86,
  min: 0, max: 25 * Math.PI, curveMax: 25 * Math.PI,
  period: 40, step: 0.1, samples: 6000,
  bounds: Object.freeze({
    xmin: -10.265759836270016, xmax: 10.43314008152594,
    ymin: -6.764233986094554, ymax: 8.222041175839866
  })
});
// Hipótese de interface: começar pausado, pois o arquivo não confirma
// se a reprodução estava ativa. A posição inicial salva t1 = 0 é mantida.
const jState = { t: 0, playing: false, speed: 1, last: null, cycles: 0 };
const jLayers = { orbit: true, epicycle: true, segments: true, labels: true };
const jUI = {};
const jView = { zoom:1, dx:0, dy:0, fit:true,  palette:'Original',
  grid:false, axes:false, progressive:false, centerOrbit:true, selected:'', drag:null };
const jPalettes = {
 Original:['#ffa45c','#7cb7ff','#f3f6fc'],
 Bauhaus:['#ff746e','#7aaeff','#ffce32'],
 Oceano:['#ffae71','#60d1d9','#c5a1ff']
};
function jColor(i){return jPalettes[jView.palette][i];}
function jInk(){return '#e4edf7';}
let jCanvas, jHost;
let jPath = []; // Dados em coordenadas matemáticas; gerados uma única vez.

// 2. MODELO MATEMÁTICO — independente do desenho
function jPosition(t) {
  const T = { x: 0, y: 0 };
  const S = { x: JUP.r1 * Math.cos(JUP.w1 * t),
              y: JUP.r1 * Math.sin(JUP.w1 * t) };
  const J = { x: S.x + JUP.r2 * Math.cos(JUP.w2 * t),
              y: S.y + JUP.r2 * Math.sin(JUP.w2 * t) };
  return { T, S, J };
}
function jMeasures(t) {
  const { T, S, J } = jPosition(t);
  const ts = Math.hypot(S.x, S.y);
  const sj = Math.hypot(J.x - S.x, J.y - S.y);
  const rg = Math.hypot(J.x, J.y);
  const dx = -JUP.r1*JUP.w1*Math.sin(JUP.w1*t)-JUP.r2*JUP.w2*Math.sin(JUP.w2*t);
  const dy = JUP.r1*JUP.w1*Math.cos(JUP.w1*t)+JUP.r2*JUP.w2*Math.cos(JUP.w2*t);
  const angularRate = (J.x*dy-J.y*dx)/(rg*rg);
  const expected = Math.sqrt(JUP.r1 ** 2 + JUP.r2 ** 2 +
    2 * JUP.r1 * JUP.r2 * Math.cos((JUP.w1 - JUP.w2) * t));
  return { T, S, J, ts, sj, rg, expected, angularRate };
}

// 3. GERAÇÃO DOS OBJETOS
function jBuildPath() {
  // A trajetória original usa w1 = 1. Os parâmetros permanecem fixos.
  jPath = Array.from({ length: JUP.samples + 1 }, (_, i) => {
    const t = JUP.curveMax * i / JUP.samples;
    return jPosition(t).J;
  });
}

// 4. TRANSFORMAÇÃO ENTRE COORDENADAS MATEMÁTICAS E TELA
function jBaseCamera() {
 if(jView.fit)return {x:0,y:0,scale:Math.min(width,height)/(2*6.8)};
  const b = JUP.bounds;
  return {
    x: (b.xmin + b.xmax) / 2, y: (b.ymin + b.ymax) / 2,
    scale: Math.min(width / (b.xmax - b.xmin),
                    height / (b.ymax - b.ymin))
  };
}
function jCamera(){const b=jBaseCamera();return {x:b.x+jView.dx,y:b.y+jView.dy,scale:b.scale*jView.zoom};}
function jScreen(p, cam) {
  return { x: width / 2 + (p.x - cam.x) * cam.scale,
           y: height / 2 - (p.y - cam.y) * cam.scale };
}

// 5. ANIMAÇÃO — tempo decorrido, independente da taxa de quadros
function jAdvanceValue(t, seconds, speed) {
  const span = JUP.max - JUP.min;
  const raw = t - JUP.min + seconds * span * speed / JUP.period;
  return { t: JUP.min + ((raw % span) + span) % span,
           cycles: Math.floor(raw / span) };
}
function jAdvance(now) {
  if (!jState.playing) return;
  if (jState.last !== null) {
    const dt = Math.max(0, now - jState.last) / 1000;
    const next = jAdvanceValue(jState.t, dt, jState.speed);
    jState.t = next.t;
    jState.cycles += next.cycles;
  }
  jState.last = now;
}
function jRun() {
  jState.last = jState.playing ? performance.now() : null;
  if (jState.playing) loop(); else noLoop();
}
function jToggle() {
  jAdvance(performance.now());
  jState.playing = !jState.playing;
  jRun(); jRefresh();
}
function jRestart() {
  Object.assign(jState, { t: 0, playing: false, last: null, cycles: 0 });
  jRun(); jRefresh();
}
function jManual(value) {
  if (!Number.isFinite(value)) return;
  // O extremo 25pi é acessível, embora não seja múltiplo de 0,1.
  const t = value >= JUP.max - 0.05 ? JUP.max :
    Math.round(value / JUP.step) * JUP.step;
  jState.t = Math.max(JUP.min, Math.min(JUP.max, t));
  jState.playing = false;
  jRun(); jRefresh();
}
function jSpeed(value) {
  if (!Number.isFinite(value) || value < 0.25 || value > 2) return;
  jAdvance(performance.now());
  jState.speed = value;
  jRefresh();
}

// 6. DESENHO
function setup() {
  jInterface(); jEnhance();
  jCanvas = createCanvas(800, 580);
  jCanvas.parent(jHost);
  jCanvas.elt.setAttribute('role', 'img');
  jCanvas.elt.setAttribute('aria-label',
    'Terra fixa, Sol como centro móvel do epiciclo e trajetória de Júpiter');
  jCanvas.elt.style.touchAction='none';
  jCanvas.elt.addEventListener('wheel',jWheel,{passive:false});
  jCanvas.elt.addEventListener('pointerdown',jPointerDown);
  jCanvas.elt.addEventListener('pointermove',jPointerMove);
  jCanvas.elt.addEventListener('pointerup',jPointerUp);
  jCanvas.elt.addEventListener('pointercancel',()=>jView.drag=null);
  pixelDensity(1);
  jBuildPath(); jResize(); jRun(); jRefresh();
  document.addEventListener('visibilitychange', () => {
    // Não somar o período em que a aba ficou oculta.
    jState.last = null;
  });
}
function draw() {
  jAdvance(performance.now());
  jRender(); jPanel();
}
function jSegment(a, b, cam) {
  const A = jScreen(a, cam), B = jScreen(b, cam);
  line(A.x, A.y, B.x, B.y);
}
function jRender() {
  background('#000000');
  const cam = jCamera(), o = jPosition(jState.t);
  const T = jScreen(o.T, cam), S = jScreen(o.S, cam), J = jScreen(o.J, cam);
  jDrawGrid(cam);
  noFill(); stroke(jColor(1)); strokeWeight(0.6);
  // A parametrização 0..4pi percorre duas vezes a mesma circunferência.
  if(jView.centerOrbit)circle(T.x, T.y, 2 * JUP.r1 * cam.scale);
  if (jLayers.orbit) {
    stroke(jColor(2)); strokeWeight(1.6);
    beginShape();
    for (let i=0;i<jPath.length;i++) {
      if(jView.progressive && i*JUP.curveMax/JUP.samples>jState.t)break;
      const q = jScreen(jPath[i], cam); vertex(q.x, q.y);
    }
    if(jView.progressive)vertex(J.x,J.y);
    endShape(); // Sem CLOSE: a trajetória não é fechada nesse domínio.
  }
  if (jLayers.epicycle) {
    // 25pi*w2 > 2pi: a imagem geométrica é a circunferência inteira.
    drawingContext.setLineDash([5, 4]);
    noFill(); stroke(jColor(1)); strokeWeight(0.9);
    circle(S.x, S.y, 2 * JUP.r2 * cam.scale);
    drawingContext.setLineDash([]);
  }
  if (jLayers.segments) {
    stroke(jColor(2)); strokeWeight(1.2); jSegment(o.T, o.J, cam);
    stroke(jColor(0)); strokeWeight(1.6); jSegment(o.T, o.S, cam);
    stroke(jColor(1)); strokeWeight(2); jSegment(o.S, o.J, cam);
  }
  // Marcadores em pixels; seus diâmetros não são raios físicos.
  noStroke(); fill(jColor(1)); circle(S.x, S.y, 30);
  fill(jColor(0)); circle(T.x, T.y, 11);
  fill(jColor(2)); circle(J.x, J.y, 11);
  if (jLayers.labels) {
    jLabel('Terra', T.x - 15, T.y + 22, jColor(0));
    jLabel('Sol', S.x + 19, S.y - 18, jColor(1));
    jLabel('Júpiter', J.x + 10, J.y - 12, jColor(2));
  }
  jDrawSelection(cam,o);
  noStroke(); fill(jInk()); textSize(13);
  text(`t₁ = ${jFmt(jState.t, 3)}; reprodução ${jFmt(jState.speed, 2)}×`, 12, 22);
}
function jLabel(label, x, y, colorValue) {
  // Contorno branco mantém os rótulos legíveis sobre linhas.
  textSize(14); stroke('#000000'); strokeWeight(4); fill(colorValue);
  text(label, x, y); noStroke();
}

// 7. INTERFACE E EVENTOS — controles abaixo do canvas
function jEl(tag, parent, textValue) {
  const e = document.createElement(tag);
  if (textValue !== undefined) e.textContent = textValue;
  if (parent) parent.appendChild(e);
  return e;
}
function jButton(parent, label, action) {
  const b = jEl('button', parent, label);
  b.type = 'button'; b.onclick = action; return b;
}
function jInterface() {
  jEl('style', document.head, `
    body{margin:0;background:#101820;color:#edf4f7;font:16px/1.5 Arial,sans-serif}
    .j-root{max-width:1080px;padding:24px;margin:auto;box-sizing:border-box}
    .j-root h1{font-size:28px;margin:0 0 12px}
    .j-host{width:100%;background:#000}.j-host canvas{display:block;max-width:100%;height:auto}
    .j-controls{padding:18px;background:#1c2b37;margin-top:16px;border-radius:10px}
    .j-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:22px}
    .j-grid label{font-size:15px}.j-grid output{float:right;color:#8ee5cd}
    .j-grid input{width:100%;display:block;margin-top:12px;accent-color:#5cd4b2}
    .j-buttons{display:flex;gap:10px;flex-wrap:wrap;margin:18px 0}
    .j-root button{background:#29465a;border:1px solid #7995a6;color:#fff;
      padding:10px 14px;font:inherit;border-radius:6px;cursor:pointer}
    .j-root :focus-visible{outline:3px solid #ffda85;outline-offset:3px}
    .j-check{display:inline-flex;gap:6px;align-items:center;margin:6px 18px 6px 0}
    .j-root pre{white-space:pre-wrap;font:15px/1.65 Arial,sans-serif;background:#16232e;padding:18px}
    .j-note{color:#c5d2dc;font-size:14px}
    @media(max-width:600px){.j-root{padding:12px}.j-root h1{font-size:23px}}
  `);
  const root = jEl('main', document.body); root.className = 'j-root';
  jEl('h1', root, 'A órbita de Júpiter segundo o modelo geocêntrico');
  jEl('p', root, 'Composição de movimentos circulares: Terra fixa, Sol como centro móvel e Júpiter sobre o epiciclo.');
  jHost = jEl('div', root); jHost.className = 'j-host';
  const controls = jEl('section', root); controls.className = 'j-controls'; jUI.root=root;jUI.controls=controls;
  const grid = jEl('div', controls); grid.className = 'j-grid';
  const lt = jEl('label', grid, 'Parâmetro t₁');
  jUI.tOut = jEl('output', lt);
  jUI.t = jEl('input', lt);
  Object.assign(jUI.t, {type:'range', min:0, max:JUP.max, step:'any', value:0});
  jUI.t.setAttribute('aria-label', 'Parâmetro t₁');
  jUI.t.oninput = () => jManual(Number(jUI.t.value));
  jUI.t.onkeydown = e => {
    if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key)) {
      e.preventDefault();
      jManual(e.key === 'Home' ? 0 : e.key === 'End' ? JUP.max :
        jState.t + (['ArrowLeft','ArrowDown'].includes(e.key) ? -0.1 : 0.1));
    }
  };
  const ls = jEl('label', grid, 'Velocidade de reprodução');
  jUI.speedOut = jEl('output', ls);
  jUI.speed = jEl('input', ls);
  Object.assign(jUI.speed, {type:'range', min:0.25, max:2, step:0.25, value:1});
  jUI.speed.setAttribute('aria-label', 'Velocidade de reprodução');
  jUI.speed.oninput = () => jSpeed(Number(jUI.speed.value));
  const buttons = jEl('div', controls); buttons.className = 'j-buttons';
  jUI.play = jButton(buttons, 'Reproduzir', jToggle);
  jButton(buttons, 'Reiniciar', jRestart);
  jButton(buttons, 'Mostrar extremo 25π', () => {
    jState.t = JUP.max; jState.playing = false; jRun(); jRefresh();
  });
  jButton(buttons, 'Restaurar configuração', jRestore);
  for (const [key, label] of [['orbit','Trajetória completa'],['epicycle','Epiciclo'],
    ['segments','Segmentos auxiliares'],['labels','Rótulos']]) {
    const l = jEl('label', controls); l.className = 'j-check';
    const box = jEl('input', l); box.type = 'checkbox'; box.checked = jLayers[key];
    l.appendChild(document.createTextNode(label)); jUI[key] = box;
    box.onchange = () => { jLayers[key] = box.checked; jRefresh(); };
  }
  jEl('p', controls, 't₁: 0 a 25π; passo manual 0,1, com extremo exato. Ajustar t₁ ou reiniciar pausa a reprodução. Velocidade: 0,25× a 2×; passo 0,25×.').className = 'j-note';
  jUI.panel = jEl('pre', root);
  jEl('p', root, 'Parâmetros fixos: r₁ = 1; r₂ = 5,2; ω₁ = 1; ω₂ = 1/11,86. Comprimentos em unidades normalizadas (u).');
  jEl('p', root, 'Modelo: S(t₁) = (cos t₁, sen t₁); J(t₁) = S(t₁) + 5,2(cos(t₁/11,86), sen(t₁/11,86)). A trajetória completa usa 0 ≤ τ ≤ 25π e não é um histórico acumulado.');
  jEl('p', root, 't₁ é um parâmetro de fase, não tempo físico. Em 1×, a travessia de 0 a 25π leva 40 s de apresentação. O retorno é crescente e descontínuo: a posição em 25π não coincide com a inicial.').className = 'j-note';
}
function jFmt(n, decimals = 4) {
  return n.toLocaleString('pt-BR', {minimumFractionDigits:decimals, maximumFractionDigits:decimals});
}
function jPanel() {
  const m = jMeasures(jState.t);
  jUI.t.value = jState.t; jUI.tOut.textContent = jFmt(jState.t);
  jUI.speed.value = jState.speed; jUI.speedOut.textContent = jFmt(jState.speed, 2) + '×';
  jUI.play.textContent = jState.playing ? 'Pausar' : 'Reproduzir';
  jUI.panel.textContent = `${jState.playing ? 'Reproduzindo' : 'Pausado'}; ciclos: ${jState.cycles}\n` +
    `t₁ = ${jFmt(jState.t, 6)}\n` +
    `Sol: (${jFmt(m.S.x)}, ${jFmt(m.S.y)}) u\n` +
    `Júpiter: (${jFmt(m.J.x)}, ${jFmt(m.J.y)}) u\n` +
    `Distância Terra–Júpiter: ${jFmt(m.rg, 6)} u; intervalo teórico [4,2; 6,2] u\n` +
    `Erro em |TS| = 1: ${Math.abs(m.ts - JUP.r1).toExponential(2)} u\n` +
    `Erro em |SJ| = 5,2: ${Math.abs(m.sj - JUP.r2).toExponential(2)} u\n` +
    `Erro na fórmula de r_g: ${Math.abs(m.rg - m.expected).toExponential(2)} u\n` +
    `Travessia na velocidade atual: ${jFmt(JUP.period / jState.speed, 2)} s de apresentação\n`+
    `Direção aparente: ${m.angularRate < -1e-8?'retrógrada':m.angularRate > 1e-8?'direta':'estacionária'}\n`+
    `Derivada do ângulo geocêntrico: ${jFmt(m.angularRate,6)} rad por unidade de t₁`;
  if(jUI.zoom){jUI.zoom.value=jView.zoom;jUI.zoomOut.textContent=jFmt(jView.zoom,2)+'×';jUI.cameraButton.textContent=jView.fit?'Janela do Desmos':'Enquadrar construção';jSelectionPanel(m);}
}
function jRefresh() { jPanel(); if (!jState.playing) redraw(); }
function jRestore() {
  Object.assign(jView,{zoom:1,dx:0,dy:0,fit:true,palette:'Original',grid:false,axes:false,progressive:false,centerOrbit:true,selected:''});
  if(jUI.palette){jUI.palette.value='Original';for(const key of ['grid','axes','progressive','centerOrbit'])jUI[key].checked=jView[key];}
  Object.assign(jState, {t:0, playing:false, speed:1, last:null, cycles:0});
  for (const key of Object.keys(jLayers)) {
    jLayers[key] = true; jUI[key].checked = true;
  }
  jRun(); jRefresh(); // Não reconstrói a curva: o modelo é fixo.
}
function jResize() {
  const w = Math.max(240, Math.floor(jHost.clientWidth));
  const b = JUP.bounds;
  resizeCanvas(w,Math.max(350,Math.min(680,Math.round(w*.86))));
}
function windowResized() { jResize(); jRefresh(); }


// 8. EXPLORADOR CONSOLIDADO — câmera, seleção e recursos didáticos
function jEnhance(){
 jEl('style',document.head,`
 .j-root{max-width:1480px;padding:28px}.j-root h1{font-size:32px;letter-spacing:-.025em}
 .j-stage{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:20px;align-items:start}
 .j-host{border-radius:12px;overflow:hidden;position:sticky;top:16px}.j-controls{margin:0;padding:20px}
 .j-grid{grid-template-columns:1fr;gap:20px}.j-check{display:flex;margin:10px 0;font-size:14px}
 .j-check input{width:17px;height:17px}.j-buttons{gap:8px}.j-root button{font-size:14px;padding:9px 12px}
 .j-root h2{font-size:21px}.j-root h3{font-size:17px;margin:18px 0 10px}.j-controls p{font-size:14px}
 .j-root select{width:100%;padding:10px;background:#29465a;color:white;border:1px solid #7995a6;border-radius:6px;font:inherit;margin:8px 0}
 .j-camera input{width:100%;accent-color:#5cd4b2;display:block;margin-top:10px}.j-camera output{float:right;color:#8ee5cd}
 .j-info{display:grid;grid-template-columns:1.2fr 1fr;gap:20px;margin:24px 0}
 .j-box{background:#182632;border-radius:12px;padding:22px}.j-root pre{margin:0;padding:0;background:none}
 .j-root li{margin:12px 0}.j-root a{color:#8ee5cd}.j-root code{font:inherit;color:#b5dcff}
 @media(max-width:900px){.j-stage{grid-template-columns:1fr}.j-host{position:static}.j-info{grid-template-columns:1fr}.j-grid{grid-template-columns:repeat(auto-fit,minmax(230px,1fr))}}
 @media(max-width:600px){.j-root{padding:12px}.j-root h1{font-size:24px}}
 `);
 const root=jUI.root,stage=jEl('div');stage.className='j-stage';root.insertBefore(stage,jHost);stage.append(jHost,jUI.controls);
 const title=jEl('h2',null,'Movimento e reprodução');jUI.controls.prepend(title);
 jEl('p',jUI.controls,'r₁ = 1; r₂ = 5,2; ω₁ = 1; ω₂ = 1/11,86. Parâmetros orbitais fixos.').className='j-note';
 const cam=jEl('section',jUI.controls);cam.className='j-camera';jEl('h3',cam,'Câmera');
 const zl=jEl('label',cam,'Zoom visual');jUI.zoomOut=jEl('output',zl);jUI.zoom=jEl('input',zl);
 Object.assign(jUI.zoom,{type:'range',min:.3,max:4,step:.05,value:1});jUI.zoom.setAttribute('aria-label','Zoom visual');
 jUI.zoom.oninput=()=>{jView.zoom=Number(jUI.zoom.value);jRefresh();};
 const br=jEl('div',cam);br.className='j-buttons';
 jButton(br,'Centralizar',()=>{jView.dx=0;jView.dy=0;jRefresh();});
 jUI.cameraButton=jButton(br,'Janela do Desmos',()=>{jView.fit=!jView.fit;Object.assign(jView,{zoom:1,dx:0,dy:0});jRefresh();});
 jButton(br,'Exportar PNG',()=>{jAdvance(performance.now());jRender();saveCanvas(jCanvas,'jupiter-geocentrico','png');});
 jEl('p',cam,'Arraste para deslocar a câmera; use a roda do mouse para zoom. A câmera não altera coordenadas nem distâncias.').className='j-note';
 jEl('h3',jUI.controls,'Camadas e aparência');
 for(const [key,label] of [['progressive','Crescimento progressivo'],['centerOrbit','Órbita do Sol'],['axes','Eixos'],['grid','Grade']]){
  const l=jEl('label',jUI.controls);l.className='j-check';const b=jEl('input',l);b.type='checkbox';b.checked=jView[key];jUI[key]=b;l.append(document.createTextNode(label));
  b.onchange=()=>{jView[key]=b.checked;jRefresh();};
 }
 const pl=jEl('label',jUI.controls,'Paleta');jUI.palette=jEl('select',pl);jUI.palette.setAttribute('aria-label','Paleta');
 for(const key of Object.keys(jPalettes)){const op=jEl('option',jUI.palette,key);op.value=key;}
 jUI.palette.onchange=()=>{jView.palette=jUI.palette.value;jRefresh();};
 const info=jEl('section');info.className='j-info';root.insertBefore(info,jUI.panel);
 const results=jEl('div',info);results.className='j-box';jEl('h2',results,'Parâmetros e verificações');results.append(jUI.panel);
 const objects=jEl('div',info);objects.className='j-box';jEl('h2',objects,'Objeto selecionado');
 const sl=jEl('label',objects,'Selecionar objeto');jUI.select=jEl('select',sl);jUI.select.setAttribute('aria-label','Selecionar objeto');
 for(const [key,label] of [['','Nenhum'],['T','Terra'],['S','Sol'],['J','Júpiter'],['epicycle','Epiciclo'],['solar','Órbita do Sol'],['orbit','Trajetória geocêntrica']]){
  const op=jEl('option',jUI.select,label);op.value=key;
 }
 jUI.select.onchange=()=>{jView.selected=jUI.select.value;jRefresh();};jUI.selection=jEl('p',objects);
 jEl('p',objects,'Clique em um corpo no canvas ou use o seletor. Comprimentos em unidades normalizadas (u); marcadores não representam os tamanhos físicos dos astros.').className='j-note';
 const heading=jEl('h2',null,'Composição dos movimentos e retrogradação');root.insertBefore(heading,info.nextSibling);
 jEl('p',root,'A direção aparente é calculada por dβ/dt₁ = (x y′ − y x′)/(x² + y²), onde β é o ângulo de Júpiter em relação à Terra. Valor negativo indica movimento retrógrado; isso não inverte as duas rotações componentes.');
 jEl('p',root,'A distância satisfaz r_g² = r₁² + r₂² + 2r₁r₂ cos((ω₁ − ω₂)t₁). Assim, 4,2 ≤ r_g ≤ 6,2. As duas velocidades angulares estão relacionadas ao parâmetro t₁; não há unidade de ano ou segundo físico atribuída ao modelo.');
 jEl('p',root,'O limite de t₁ foi ampliado para 25π. A trajetória completa foi estendida de 24π até 25π para acompanhar o ponto em todo o novo intervalo. O modo progressivo mostra [0,t₁], termina no ponto móvel e recomeça a cada retorno.').className='j-note';
 const act=jEl('section',root);act.className='j-box';jEl('h2',act,'Propostas de exploração');const list=jEl('ol',act);
 for(const text of [
 'Reproduza devagar e observe os laços. Pause quando o painel indicar direção retrógrada e compare com a orientação do segmento Terra–Júpiter.',
 'Mova t₁ manualmente e confira |TS| = 1 e |SJ| = 5,2. Investigue por que essas distâncias são constantes enquanto r_g varia entre 4,2 e 6,2.',
 'Ative o crescimento progressivo, reinicie e reproduza. Use Mostrar extremo 25π e compare com a trajetória completa: no extremo, os dois traçados coincidem. Investigue o que muda ao reiniciar o ciclo.',
 'Compare as velocidades 0,5× e 2× para um mesmo valor de t₁. Verifique que a geometria não muda e que o tempo de apresentação é inversamente proporcional à velocidade.',
 'Pause, selecione um objeto e altere zoom, deslocamento e paleta. Verifique que suas coordenadas e distâncias permanecem iguais. Use Mostrar extremo 25π e depois Reiniciar para observar a descontinuidade do ciclo.'
 ])jEl('li',list,text);
 const foot=jEl('p',root,'Modelo circular simplificado em referencial geocêntrico, sem dinâmica gravitacional ou órbitas elípticas. Início pausado adotado por ausência de confirmação do estado ativo no arquivo; rótulos e espessuras adaptados à tela.');foot.className='j-note';
 const source=jEl('a',root,'Construção original no Desmos');source.href='https://www.desmos.com/calculator/u4rwnscqjo';source.target='_blank';source.rel='noopener';
 const dl=jEl('p',root);const link=jEl('a',dl,'Baixar sketch.js completo');link.href='sketch.js';link.download='Jupiter_sketch.js';
}
function jDrawGrid(cam){
 const xmin=cam.x-width/(2*cam.scale),xmax=cam.x+width/(2*cam.scale),ymin=cam.y-height/(2*cam.scale),ymax=cam.y+height/(2*cam.scale);
 if(jView.grid){const base=10**Math.floor(Math.log10(55/cam.scale)),step=[1,2,5,10].map(n=>n*base).find(n=>n*cam.scale>=35)||10*base;
 stroke(32);strokeWeight(1);
 for(let x=Math.ceil(xmin/step)*step;x<=xmax;x+=step)jSegment({x,y:ymin},{x,y:ymax},cam);
 for(let y=Math.ceil(ymin/step)*step;y<=ymax;y+=step)jSegment({x:xmin,y},{x:xmax,y},cam);
 }
 if(jView.axes){stroke(90);strokeWeight(1);jSegment({x:xmin,y:0},{x:xmax,y:0},cam);jSegment({x:0,y:ymin},{x:0,y:ymax},cam);}
}
function jSelectionPanel(m){
 jUI.select.value=jView.selected;const k=jView.selected;
 if(['T','S','J'].includes(k)){const p=m[k];const names={T:'Terra — origem fixa',S:'Sol — centro móvel do epiciclo',J:'Júpiter — ponto sobre o epiciclo'};
 jUI.selection.textContent=`${names[k]}. Coordenadas: (${jFmt(p.x,6)}, ${jFmt(p.y,6)}) u.`;}
 else if(k==='epicycle')jUI.selection.textContent=`Centro no Sol: (${jFmt(m.S.x)}, ${jFmt(m.S.y)}) u; raio 5,2 u; comprimento ${jFmt(2*Math.PI*JUP.r2)} u.`;
 else if(k==='solar')jUI.selection.textContent=`Centro na Terra; raio 1 u; comprimento ${jFmt(2*Math.PI)} u.`;
 else if(k==='orbit')jUI.selection.textContent='Trajetória completa: domínio 0 a 25π, 6.000 segmentos. O traçado não é fechado nesse intervalo.';
 else jUI.selection.textContent='Selecione um objeto para consultar suas propriedades geométricas.';
}
function jDrawSelection(cam,o){
 const k=jView.selected;if(!k)return;noFill();stroke(jInk());strokeWeight(2);
 if(['T','S','J'].includes(k)){const q=jScreen(o[k],cam);circle(q.x,q.y,k==='S'?42:24);}
 else if(k==='epicycle'||k==='solar'){const q=jScreen(k==='solar'?o.T:o.S,cam);circle(q.x,q.y,2*(k==='solar'?1:JUP.r2)*cam.scale);}
}
function jPointer(e){const r=jCanvas.elt.getBoundingClientRect();return {x:(e.clientX-r.left)*width/r.width,y:(e.clientY-r.top)*height/r.height};}
function jPointerDown(e){if(e.button!==0)return;const p=jPointer(e);jView.drag={...p,dx:jView.dx,dy:jView.dy,scale:jCamera().scale,moved:false};jCanvas.elt.setPointerCapture(e.pointerId);}
function jPointerMove(e){const d=jView.drag;if(!d)return;const p=jPointer(e);if(Math.hypot(p.x-d.x,p.y-d.y)>3)d.moved=true;
 if(d.moved){jView.dx=d.dx-(p.x-d.x)/d.scale;jView.dy=d.dy+(p.y-d.y)/d.scale;jRefresh();}}
function jPointerUp(e){const d=jView.drag;if(!d)return;jView.drag=null;if(!d.moved){const p=jPointer(e),o=jPosition(jState.t),cam=jCamera();
 const hits=['T','S','J'].filter(k=>{const q=jScreen(o[k],cam);return Math.hypot(q.x-p.x,q.y-p.y)<(k==='S'?20:14);});
 jView.selected=hits.length?hits[(hits.indexOf(jView.selected)+1)%hits.length]:'';jRefresh();}}
function jWheel(e){e.preventDefault();const p=jPointer(e),old=jCamera();const wx=old.x+(p.x-width/2)/old.scale,wy=old.y-(p.y-height/2)/old.scale;
 jView.zoom=Math.max(.3,Math.min(4,jView.zoom*Math.exp(-e.deltaY*.001)));const c=jCamera();
 jView.dx+=wx-(c.x+(p.x-width/2)/c.scale);jView.dy+=wy-(c.y-(p.y-height/2)/c.scale);jRefresh();}
