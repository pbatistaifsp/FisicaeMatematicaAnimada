// Ondas estacionárias em uma corda com extremidades fixas.
// Explorador consolidado: cole em sketch.js. Dependência: p5.js com DOM.

// 1. CONSTANTES E PARÂMETROS
const OE = {
  L: 1, xmin: 0, xmax: 1, ymin: -2, ymax: 2,
  tMin: 0, tMax: 20, samples: 1600,
  initial: { n: 7, omega: 1.8, t: 13.3, speed: 1 },
  colors: ['#c74440', '#2d70b3', '#6042a6']
};
let oeP = { ...OE.initial };
let oePlaying = false, oeLastTime = 0;
let oeBasisDirty = true, oeCurvesDirty = true;
let oeData = [], oeUI = {}, oeRoot, oeCanvasBox;
let oePlot;
let oeView = { zoom: 1, cx: 0.5, cy: 0 };
let oeLayers = { y1: true, y2: true, sum: true, grid: true, axes: true, labels: true, guides: false, envelope: false, probe: false };
let oeColors = [...OE.colors];
let oeSelection = { x: 0.5, curve: 'sum' };
let oeDrag = null;

// 2. MODELO MATEMÁTICO — sem pixels ou funções gráficas
function oeModel(x, t = oeP.t) {
  const k = oeP.n * Math.PI / OE.L;
  const phase = oeP.omega * t;
  return {
    y1: Math.sin(k * x - phase),
    y2: Math.sin(k * x + phase),
    sum: 2 * Math.sin(k * x) * Math.cos(phase)
  };
}

// 3. GERAÇÃO DOS OBJETOS — dados em coordenadas matemáticas
function oeUpdateData() {
  if (oeBasisDirty) {
    const k = oeP.n * Math.PI / OE.L;
    oeData = Array.from({ length: OE.samples + 1 }, (_, i) => {
      const x = OE.xmin + i * (OE.xmax - OE.xmin) / OE.samples;
      return { x, sin: Math.sin(k * x), cos: Math.cos(k * x) };
    });
    oeBasisDirty = false;
    oeCurvesDirty = true;
  }
  if (!oeCurvesDirty) return;
  const c = Math.cos(oeP.omega * oeP.t);
  const s = Math.sin(oeP.omega * oeP.t);
  for (const p of oeData) {
    p.y1 = p.sin * c - p.cos * s;
    p.y2 = p.sin * c + p.cos * s;
    p.sum = p.y1 + p.y2;
  }
  oeCurvesDirty = false;
}

// 4. TRANSFORMAÇÃO DE COORDENADAS
// Escalas independentes: mesma escolha da janela do Desmos.
function oeWindow() {
  return { xmin: oeView.cx - 0.5 / oeView.zoom, xmax: oeView.cx + 0.5 / oeView.zoom,
    ymin: oeView.cy - 2 / oeView.zoom, ymax: oeView.cy + 2 / oeView.zoom };
}
function oeScreenX(x) {
  const v = oeWindow();
  return oePlot.left + (x - v.xmin) * oePlot.w / (v.xmax - v.xmin);
}
function oeScreenY(y) {
  const v = oeWindow();
  return oePlot.top + (v.ymax - y) * oePlot.h / (v.ymax - v.ymin);
}
function oeMathX(px) {
  const v = oeWindow();
  return v.xmin + (px - oePlot.left) * (v.xmax - v.xmin) / oePlot.w;
}
function oeMathY(py) {
  const v = oeWindow();
  return v.ymax - (py - oePlot.top) * (v.ymax - v.ymin) / oePlot.h;
}
function oeLayout() {
  oePlot = { left: 48, top: 18, w: width - 68, h: height - 56 };
}

// 5. ANIMAÇÃO — independente da taxa de quadros
function oeAdvance(seconds) {
  if (!(seconds > 0)) return;
  const span = OE.tMax - OE.tMin;
  const next = oeP.t + seconds * oeP.speed;
  oeP.t = next >= OE.tMax
    ? OE.tMin + ((next - OE.tMin) % span)
    : next;
  oeCurvesDirty = true;
}
function oeTick() {
  const now = performance.now();
  if (oePlaying && !document.hidden) oeAdvance((now - oeLastTime) / 1000);
  oeLastTime = now;
}
function oeSetPlaying(value) {
  if (oePlaying) oeTick();
  oePlaying = value;
  oeLastTime = performance.now();
  oeUI.play.html(value ? 'Pausar' : 'Reproduzir');
  if (value) loop();
  else { noLoop(); redraw(); }
}
function oeRefresh() {
  if (!oePlaying) redraw();
}

// 6. DESENHO
function setup() {
  pixelDensity(Math.min(window.devicePixelRatio || 1, 2));
  oeBuildInterface();
  const size = oeCanvasSize();
  const canvas = createCanvas(size.w, size.h).parent(oeCanvasBox);
  canvas.elt.style.touchAction = 'none';
  canvas.elt.setAttribute('aria-label', 'Ondas componentes e onda estacionária na corda de 0 a 1');
  oeLayout();
  oeLastTime = performance.now();
  noLoop();
  document.addEventListener('visibilitychange', () => {
    oeLastTime = performance.now(); // não acumula o tempo da aba oculta
  });
}
function draw() {
  if (oePlaying) oeTick();
  oeUpdateData();
  background(0);
  oeDrawGrid();
  push();
  drawingContext.beginPath();
  drawingContext.rect(oePlot.left, oePlot.top, oePlot.w, oePlot.h);
  drawingContext.clip();
  oeDrawAuxiliary();
  ['y1', 'y2', 'sum'].forEach((key, i) => {
    if (!oeLayers[key]) return;
    noFill(); stroke(oeColors[i]); strokeWeight(i === 2 ? 2.5 : 1.8);
    beginShape();
    for (const p of oeData) vertex(oeScreenX(p.x), oeScreenY(p[key]));
    endShape();
  });
  oeDrawProbe();
  pop();
  oeSyncCamera();
  oeSyncInterface();
}
function oeDrawGrid() {
  const v = oeWindow(), ink = 230;
  const grid = 45;
  const stepX = oeNiceStep((v.xmax - v.xmin) / 10);
  const stepY = oeNiceStep((v.ymax - v.ymin) / 8);
  textSize(12);
  for (let x = Math.ceil(v.xmin / stepX) * stepX; x <= v.xmax + stepX * 0.01; x += stepX) {
    const px = oeScreenX(x);
    if (oeLayers.grid) { stroke(grid); strokeWeight(1); line(px, oePlot.top, px, oePlot.top + oePlot.h); }
    if (oeLayers.labels) { noStroke(); fill(ink); textAlign(CENTER, TOP); text(oeFormatTick(x), px, oePlot.top + oePlot.h + 7); }
  }
  for (let y = Math.ceil(v.ymin / stepY) * stepY; y <= v.ymax + stepY * 0.01; y += stepY) {
    const py = oeScreenY(y);
    if (oeLayers.grid) { stroke(grid); strokeWeight(1); line(oePlot.left, py, oePlot.left + oePlot.w, py); }
    if (oeLayers.labels) { noStroke(); fill(ink); textAlign(RIGHT, CENTER); text(oeFormatTick(y), oePlot.left - 7, py); }
  }
  if (oeLayers.axes) {
    stroke(ink); strokeWeight(1.4);
    if (v.xmin <= 0 && v.xmax >= 0) line(oeScreenX(0), oePlot.top, oeScreenX(0), oePlot.top + oePlot.h);
    if (v.ymin <= 0 && v.ymax >= 0) line(oePlot.left, oeScreenY(0), oePlot.left + oePlot.w, oeScreenY(0));
  }
  if (oeLayers.labels) {
    noStroke(); fill(ink); textSize(15); textAlign(RIGHT, BOTTOM);
    text('x', oePlot.left + oePlot.w - 4, oePlot.top + oePlot.h - 4);
    textAlign(LEFT, TOP); text('y(x)', oePlot.left + 7, oePlot.top + 3);
  }
}
function oeNiceStep(value) {
  const unit = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 5, 10].find(n => n * unit >= value) * unit;
}
function oeFormatTick(x) { return Number(x.toFixed(3)).toString(); }
function oeDrawAuxiliary() {
  const ink = 180;
  if (oeLayers.envelope) {
    stroke(ink); strokeWeight(1); noFill(); drawingContext.setLineDash([5, 5]);
    for (const sign of [-1, 1]) {
      beginShape();
      for (const p of oeData) vertex(oeScreenX(p.x), oeScreenY(sign * 2 * Math.abs(p.sin)));
      endShape();
    }
    drawingContext.setLineDash([]);
  }
  if (oeLayers.guides) {
    for (let j = 0; j <= oeP.n; j++) {
      const px = oeScreenX(j / oeP.n);
      stroke(ink); strokeWeight(1); drawingContext.setLineDash([3, 5]);
      line(px, oeScreenY(-2), px, oeScreenY(2)); drawingContext.setLineDash([]);
      fill(ink); noStroke(); circle(px, oeScreenY(0), 7);
    }
    for (let j = 0; j < oeP.n; j++) {
      const px = oeScreenX((j + 0.5) / oeP.n);
      noFill(); stroke(ink); strokeWeight(1.3);
      circle(px, oeScreenY(2), 7); circle(px, oeScreenY(-2), 7);
    }
  }
}
function oeDrawProbe() {
  if (!oeLayers.probe) return;
  const p = oeModel(oeSelection.x), index = ['y1', 'y2', 'sum'].indexOf(oeSelection.curve);
  const px = oeScreenX(oeSelection.x), py = oeScreenY(p[oeSelection.curve]);
  stroke(220); strokeWeight(1); drawingContext.setLineDash([3, 4]);
  line(px, oePlot.top, px, oePlot.top + oePlot.h); drawingContext.setLineDash([]);
  fill(oeColors[index]); stroke(255); strokeWeight(2); circle(px, py, 10);
}

// 7. INTERFACE E EVENTOS — controles no painel lateral
function oeBuildInterface() {
  const style = createElement('style');
  style.html(`
    body { margin:0; background:#000; color:#fff; font-family:Arial,sans-serif; }
    .oe-root { max-width:1100px; margin:0 auto; padding:18px; box-sizing:border-box; }
    .oe-root h1 { text-align:center; font-size:clamp(21px,3vw,30px); }
    .oe-root p { line-height:1.5; }
    .oe-canvas canvas { display:block; }
    .oe-controls { display:grid; grid-template-columns:repeat(auto-fit,minmax(210px,1fr)); gap:14px; margin:18px 0; }
    .oe-control { padding:12px; border:1px solid #555; border-radius:8px; }
    .oe-control label { display:block; color:#fff; margin-bottom:8px; }
    .oe-control input { width:100%; accent-color:#ba9bff; }
    .oe-control input[type=checkbox] { width:auto; }
    .oe-root input[type=number], .oe-root select { box-sizing:border-box; background:#171717; color:#fff; border:1px solid #777; padding:7px; border-radius:4px; max-width:100%; }
    .oe-root fieldset { min-width:0; margin:16px 0; border:1px solid #555; border-radius:8px; }
    .oe-root legend { padding:0 8px; font-weight:bold; }
    .oe-root li { line-height:1.6; margin:8px 0; }
    .oe-status { min-height:1.4em; color:#ffdf75; }
    .oe-readouts { display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:10px; margin:10px 0; }
    .oe-card { border:1px solid #555; border-radius:6px; padding:10px; }
    .oe-canvas { overflow:hidden; border-radius:8px; }
    .oe-root a { color:#c5b3ff; }
    .oe-actions { display:flex; flex-wrap:wrap; gap:10px; }
    .oe-root button { color:#fff; background:#292929; border:1px solid #888; border-radius:6px; padding:10px 16px; cursor:pointer; }
    .oe-root button:focus-visible, .oe-root input:focus-visible { outline:2px solid #fff; outline-offset:3px; }
    .oe-results { margin-top:16px; padding:12px; border:1px solid #555; line-height:1.6; }
  `);
  oeRoot = createDiv().class('oe-root');
  createElement('h1', 'Ondas estacionárias — extremidades fixas').parent(oeRoot);
  waveLayout(oeRoot);
  createP('Superposição de ondas que se propagam em sentidos opostos em uma corda de comprimento l = 1.').class("intro").parent(waveNotes);
  oeCanvasBox = waveHost.addClass('oe-canvas');
  const modelGroup = oeGroup('Modelo matemático');
  const controls = createDiv().class('oe-controls').parent(modelGroup);
  const animationGroup = oeGroup('Animação');
  waveSide.elt.prepend(animationGroup.elt);
  const animationControls = createDiv().class('oe-controls').parent(animationGroup);
  oeSlider(controls, 'n', 'Modo n', 1, 10, oeP.n, 1, value => {
    oeP.n = value; oeBasisDirty = true; oeRefresh();
  });
  oeSlider(controls, 'omega', 'Frequência angular w', 1, 5, oeP.omega, 0.2, value => {
    if (oePlaying) oeTick();
    oeP.omega = value; oeCurvesDirty = true; oeRefresh();
  });
  oeSlider(animationControls, 't', 'Parâmetro temporal t', 0, 20, oeP.t, 0.05, value => {
    oeSetPlaying(false);
    oeP.t = value; oeCurvesDirty = true; oeRefresh();
  });
  oeSlider(animationControls, 'speed', 'Velocidade de reprodução', 0.5, 2, oeP.speed, 0.1, value => {
    if (oePlaying) oeTick();
    oeP.speed = value; oeRefresh();
  });
  const actions = createDiv().class('oe-actions').parent(animationGroup);
  oeUI.play = createButton('Reproduzir').parent(actions);
  oeUI.play.mousePressed(() => oeSetPlaying(!oePlaying));
  createButton('Reiniciar em t = 0').parent(actions).mousePressed(() => {
    oeP.t = 0; oeLastTime = performance.now();
    oeCurvesDirty = true; oeRefresh();
  });
  oeBuildExtraControls();
  oeUI.status = createDiv().class('oe-status').parent(oeRoot);
  oeUI.status.attribute('role', 'status');
  createElement('h2', 'Parâmetros e resultados').parent(oeRoot);
  oeUI.results = createDiv().class('oe-results').parent(oeRoot);
  oeBuildExplanation();
  createP('As unidades físicas não foram especificadas no Desmos. A reprodução 1× avança uma unidade de t por segundo; o ciclo retorna de 20 para 0 e pode apresentar um salto.').parent(oeRoot);
}
function oeSlider(parent, key, title, min, max, initial, step, handler) {
  const box = createDiv().class('oe-control').parent(parent);
  const label = createElement('label').parent(box);
  const slider = createSlider(min, max, initial, step).parent(box);
  const id = `oe-${key}`;
  slider.id(id); label.attribute('for', id);
  const input = createInput(String(initial), 'number').parent(box);
  input.attribute('min', min); input.attribute('max', max); input.attribute('step', step);
  input.attribute('aria-label', title);
  oeUI[key] = { slider, input, label, title, min, max, step };
  slider.input(() => { const v = Number(slider.value()); input.value(v); handler(v); oeMessage(''); });
  input.changed(() => {
    const v = Number(input.value()), steps = (v - min) / step;
    if (input.value().trim() === '' || !Number.isFinite(v) || v < min || v > max || Math.abs(steps - Math.round(steps)) > 1e-6) {
      oeMessage(`${title}: use um valor de ${min} a ${max}, em passos de ${step}.`); return;
    }
    slider.value(v); handler(v); oeMessage('');
  });
}
function oeSyncInterface() {
  for (const key of ['n', 'omega', 't', 'speed']) {
    const item = oeUI[key], digits = key === 'n' ? 0 : key === 't' ? 2 : 1;
    item.label.html(`${item.title}: ${oeP[key].toFixed(digits)}${key === 'speed' ? '×' : ''} (${item.min}–${item.max}; passo ${item.step})`);
    if (key === 't') {
      item.slider.value(oeP.t);
      if (document.activeElement !== item.input.elt) item.input.value(oeP.t.toFixed(2));
    }
  }
  const k = oeP.n * Math.PI / OE.L, p = oeModel(oeSelection.x);
  const R = 2 * Math.abs(Math.sin(k * oeSelection.x));
  const velocity = oeSelection.curve === 'y1' ? -oeP.omega * Math.cos(k * oeSelection.x - oeP.omega * oeP.t)
    : oeSelection.curve === 'y2' ? oeP.omega * Math.cos(k * oeSelection.x + oeP.omega * oeP.t)
    : -2 * oeP.omega * Math.sin(k * oeSelection.x) * Math.sin(oeP.omega * oeP.t);
  const residual = Math.max(Math.abs(oeModel(0).sum), Math.abs(oeModel(1).sum));
  const nodes = Array.from({ length: oeP.n + 1 }, (_, j) => (j / oeP.n).toFixed(3)).join('; ');
  const antinodes = Array.from({ length: oeP.n }, (_, j) => ((j + 0.5) / oeP.n).toFixed(3)).join('; ');
  oeUI.results.html(`<div class="oe-readouts">
    <div class="oe-card">Comprimento l = 1<br>Modo n = ${oeP.n}<br>Amplitudes A₁ = A₂ = 1</div>
    <div class="oe-card">k = ${k.toFixed(5)}<br>λ = ${(2 / oeP.n).toFixed(5)}<br>w = ${oeP.omega.toFixed(1)}</div>
    <div class="oe-card">T = ${(2 * Math.PI / oeP.omega).toFixed(5)}<br>c = ${(oeP.omega / k).toFixed(5)}<br>${oePlaying ? 'Reproduzindo' : 'Pausado'} · ${oeP.speed.toFixed(1)}×</div>
    </div><b>${oeP.n + 1} nós:</b> ${nodes}<br><b>${oeP.n} ventres:</b> ${antinodes}<br>
    <b>Extremidades fixas:</b> ${residual < 1e-12 ? 'verificação satisfeita' : 'verifique o modelo'} (resíduo ≤ ${residual.toExponential(2)}).
    ${oeLayers.probe ? `<hr><b>Ponto selecionado — ${oeCurveName(oeSelection.curve)}</b><br>x = ${oeSelection.x.toFixed(5)} · y = ${p[oeSelection.curve].toFixed(5)} · ∂y/∂t = ${velocity.toFixed(5)}<br>
    Amplitude local da resultante R(x) = ${R.toFixed(5)} · ${R < 1e-10 ? 'nó permanente da resultante' : Math.abs(R - 2) < 1e-10 ? 'ventre da resultante' : 'posição intermediária'}<br>|yₜ| ≤ R: ${Math.abs(p.sum) <= R + 1e-12 ? 'satisfeito' : 'verifique'}` : ''}
    <hr>Valores em unidades não especificadas. Se x e y forem medidos em metros e t em segundos, k é dado em rad/m, w em rad/s e c em m/s.`);
}
function oeCanvasSize() {
  const w = Math.max(240, Math.floor(oeCanvasBox.elt.getBoundingClientRect().width));
  return { w, h: Math.round(Math.max(280, Math.min(520, w * 0.52))) };
}
function windowResized() {
  const size = oeCanvasSize();
  resizeCanvas(size.w, size.h, true);
  oeLayout(); oeRefresh(); // não refaz os dados matemáticos
}

// 8. EXPLORAÇÃO: CÂMERA, CAMADAS, CORES E SELEÇÃO
function oeGroup(title) {
  const group = createElement('fieldset').parent(waveSide);
  createElement('legend', title).parent(group); return group;
}
function oeMessage(text) { if (oeUI.status) oeUI.status.html(text); }
function oeCurveName(key) { return { y1: 'onda à direita', y2: 'onda à esquerda', sum: 'resultante' }[key]; }
function oeBuildExtraControls() {
  const view = oeGroup('Visualização — não altera o modelo');
  const viewControls = createDiv().class('oe-controls').parent(view);
  oeSlider(viewControls, 'zoom', 'Zoom', 0.5, 8, 1, 0.1, v => { oeView.zoom = v; oeRefresh(); });
  oeSlider(viewControls, 'cx', 'Centro horizontal', 0, 1, 0.5, 0.01, v => { oeView.cx = v; oeRefresh(); });
  oeSlider(viewControls, 'cy', 'Centro vertical', -3, 3, 0, 0.1, v => { oeView.cy = v; oeRefresh(); });
  createButton('Centralizar').parent(view).mousePressed(() => { oeView.zoom = 1; oeView.cx = 0.5; oeView.cy = 0; oeSyncCamera(); oeRefresh(); });
  createP('Arraste no canvas para deslocar. Use a roda do mouse para zoom. Clique perto de uma curva para inspecioná-la. A corda permanece em 0 ≤ x ≤ 1.').parent(waveNotes);
  const layers = oeGroup('Camadas'); oeUI.layers = {};
  const names = { y1: 'Onda à direita', y2: 'Onda à esquerda', sum: 'Resultante', grid: 'Grade', axes: 'Eixos', labels: 'Rótulos', guides: 'Nós e ventres', envelope: 'Envoltórias ±R(x)', probe: 'Ponto selecionado' };
  for (const [key, name] of Object.entries(names)) {
    const check = createCheckbox(name, oeLayers[key]).parent(layers);
    check.style('display', 'inline-block'); check.style('margin', '7px 12px 7px 0');
    check.changed(() => { oeLayers[key] = check.checked(); oeRefresh(); }); oeUI.layers[key] = check;
  }
  const colorGroup = oeGroup('Cores');
  oeUI.palette = createSelect().parent(colorGroup);
  for (const name of ['Desmos', 'Bauhaus', 'Personalizada']) oeUI.palette.option(name);
  oeUI.palette.attribute('aria-label', 'Paleta de cores');
  oeUI.pickers = [];
  ['y1', 'y2', 'sum'].forEach((key, i) => {
    const box = createDiv().parent(colorGroup).style('display', 'inline-block').style('margin', '10px');
    createSpan(oeCurveName(key) + ' ').parent(box);
    const picker = createColorPicker(oeColors[i]).parent(box);
    picker.attribute('aria-label', 'Cor da ' + oeCurveName(key));
    picker.input(() => { oeColors[i] = picker.value(); oeUI.palette.value('Personalizada'); oeRefresh(); }); oeUI.pickers.push(picker);
  });
  oeUI.palette.changed(() => {
    if (oeUI.palette.value() === 'Personalizada') return;
    oeColors = oeUI.palette.value() === 'Bauhaus' ? ['#2866c7', '#e9b824', '#d63132'] : [...OE.colors];
    oeUI.pickers.forEach((p, i) => p.value(oeColors[i])); oeRefresh();
  });
  const inspect = oeGroup('Inspeção de pontos');
  oeUI.curve = createSelect().parent(inspect);
  for (const key of ['y1', 'y2', 'sum']) oeUI.curve.option(oeCurveName(key), key);
  oeUI.curve.value('sum'); oeUI.curve.attribute('aria-label', 'Curva selecionada');
  oeUI.curve.changed(() => { oeSelection.curve = oeUI.curve.value(); oeEnableProbe(); });
  oeUI.x = createInput('0.5', 'number').parent(inspect);
  oeUI.x.attribute('min', 0); oeUI.x.attribute('max', 1); oeUI.x.attribute('step', 'any'); oeUI.x.attribute('aria-label', 'Posição x, de 0 a 1');
  oeUI.x.changed(() => {
    const x = Number(oeUI.x.value());
    if (oeUI.x.value().trim() === '' || !Number.isFinite(x) || x < 0 || x > 1) { oeMessage('A posição x deve estar entre 0 e 1.'); return; }
    oeSelection.x = x; oeMessage(''); oeEnableProbe();
  });
  createButton('Primeiro nó interno').parent(inspect).mousePressed(() => {
    if (oeP.n === 1) { oeMessage('O modo 1 não possui nó interno; seus nós são as extremidades.'); return; }
    oeSelection.x = 1 / oeP.n; oeSelection.curve = 'sum'; oeSyncSelection(); oeEnableProbe();
  });
  createButton('Primeiro ventre').parent(inspect).mousePressed(() => {
    oeSelection.x = 1 / (2 * oeP.n); oeSelection.curve = 'sum'; oeSyncSelection(); oeEnableProbe();
  });
  const files = oeGroup('Configuração e exportação');
  createButton('Restaurar configuração inicial').parent(files).mousePressed(oeRestore);
  createButton('Exportar PNG').parent(files).mousePressed(() => saveCanvas('ondas-estacionarias', 'png'));
  if (location.hostname.endsWith('.chatgpt.site')) createA('./sketch.js', 'Baixar sketch.js').parent(files).attribute('download', 'sketch.js').style('margin-left', '16px');
}
function oeEnableProbe() { oeLayers.probe = true; oeUI.layers.probe.checked(true); oeRefresh(); }
function oeSyncSelection() { oeUI.curve.value(oeSelection.curve); oeUI.x.value(oeSelection.x.toFixed(6)); oeMessage(''); }
function oeSyncCamera() {
  for (const key of ['zoom', 'cx', 'cy']) {
    const c = oeUI[key]; c.slider.value(oeView[key]); c.input.value(oeView[key].toFixed(3)); c.label.html(`${c.title}: ${oeView[key].toFixed(2)} (${c.min}–${c.max})`);
  }
}
function oeRestore() {
  oeSetPlaying(false); oeP = { ...OE.initial };
  oeView = { zoom: 1, cx: 0.5, cy: 0 }; oeColors = [...OE.colors];
  oeLayers = { y1: true, y2: true, sum: true, grid: true, axes: true, labels: true, guides: false, envelope: false, probe: false };
  oeSelection = { x: 0.5, curve: 'sum' }; oeBasisDirty = true; oeCurvesDirty = true;
  for (const key of ['n', 'omega', 't', 'speed']) { oeUI[key].slider.value(oeP[key]); oeUI[key].input.value(oeP[key]); }
  for (const key of Object.keys(oeLayers)) oeUI.layers[key].checked(oeLayers[key]);
  oeUI.palette.value('Desmos'); oeUI.pickers.forEach((p, i) => p.value(oeColors[i]));
  oeSyncCamera(); oeSyncSelection(); oeRefresh();
}
function oeClamp(value, min, max) { return Math.min(max, Math.max(min, value)); }
function oeInside(px, py) { return px >= oePlot.left && px <= oePlot.left + oePlot.w && py >= oePlot.top && py <= oePlot.top + oePlot.h; }
function mousePressed() {
  if (!oeInside(mouseX, mouseY)) return;
  oeDrag = { x: mouseX, y: mouseY, cx: oeView.cx, cy: oeView.cy, moved: false };
}
function mouseDragged() {
  if (!oeDrag) return;
  const dx = mouseX - oeDrag.x, dy = mouseY - oeDrag.y;
  if (Math.hypot(dx, dy) < 4 && !oeDrag.moved) return;
  oeDrag.moved = true;
  oeView.cx = oeClamp(oeDrag.cx - dx / oePlot.w / oeView.zoom, 0, 1);
  oeView.cy = oeClamp(oeDrag.cy + dy * 4 / oePlot.h / oeView.zoom, -3, 3);
  oeSyncCamera(); oeRefresh(); return false;
}
function mouseReleased() {
  if (!oeDrag) return;
  if (!oeDrag.moved && oeInside(mouseX, mouseY)) {
    const x = oeMathX(mouseX);
    if (x >= 0 && x <= 1) {
      const p = oeModel(x); let best = null, distance = 22;
      for (const key of ['sum', 'y1', 'y2']) {
        if (!oeLayers[key]) continue;
        const d = Math.abs(oeScreenY(p[key]) - mouseY);
        if (d < distance) { distance = d; best = key; }
      }
      if (best) { oeSelection = { x, curve: best }; oeSyncSelection(); oeEnableProbe(); }
    }
  }
  oeDrag = null;
}
function mouseWheel(event) {
  if (!oeInside(mouseX, mouseY)) return;
  const x = oeMathX(mouseX), y = oeMathY(mouseY);
  oeView.zoom = oeClamp(oeView.zoom * Math.exp(-event.delta * 0.001), 0.5, 8);
  oeView.cx = oeClamp(x - ((mouseX - oePlot.left) / oePlot.w - 0.5) / oeView.zoom, 0, 1);
  oeView.cy = oeClamp(y + ((mouseY - oePlot.top) / oePlot.h - 0.5) * 4 / oeView.zoom, -3, 3);
  oeSyncCamera(); oeRefresh(); return false;
}
function oeBuildExplanation() {
  createElement('h2', 'Modelo matemático').parent(oeRoot);
  createP('y₁(x,t) = sen(kx − wt), y₂(x,t) = sen(kx + wt). A resultante é yₜ(x,t) = 2 sen(kx) cos(wt), com k = nπ/l e l = 1.').parent(oeRoot);
  createP('Nós: xⱼ = j/n, j = 0,…,n. Ventres: xⱼ = (j + 1/2)/n, j = 0,…,n−1. A amplitude local R(x) = 2|sen(nπx)| permanece fixa no espaço. Passar por y = 0 em um instante não torna um ponto um nó permanente.').parent(oeRoot);
  createP('λ = 2/n, T = 2π/w e c = w/(nπ). A velocidade c é a velocidade de fase das componentes. A derivada temporal mostrada na seleção representa a velocidade transversal local. Apenas a soma satisfaz yₜ(0,t) = yₜ(1,t) = 0 em todos os instantes.').parent(oeRoot);
  createP('O controle w é independente de n, preservando o Desmos. Para uma única corda com tensão e densidade fixas, c deve ser constante e wₙ = nπc: selecione, por exemplo, n = 1, 2, 3 e w = 1, 2, 3, respectivamente.').parent(oeRoot);
  createElement('h2', 'Sugestões de exploração').parent(oeRoot);
  const list = createElement('ol').parent(oeRoot);
  const activities = [
    'Modos e geometria: ative Nós e ventres e compare n = 1, 2 e 7. Conte n + 1 nós e n ventres; investigue λ = 2/n e a distância 1/n entre nós.',
    'Cancelamento nas extremidades: selecione x = 0 e x = 1 em cada componente e na resultante; reproduza a animação. Observe valores opostos das componentes e soma sempre zero.',
    'Nó e ventre: use os botões de inspeção no modo n = 2. Compare x = 1/2 e x = 1/4 durante a reprodução, com Envoltórias ativadas. Investigue amplitudes locais 0 e 2.',
    'Período temporal: mantenha n fixo e compare w = 1 e w = 2. O período cai pela metade e os nós não mudam. Pause e ajuste t = 0: a deformação da resultante tem amplitude máxima em cada posição.',
    'Uma mesma corda física: compare os pares (n,w) = (1,1), (2,2) e (3,3). Verifique c = 1/π em todos os casos e a relação wₙ = n w₁. Depois mantenha w fixo ao alterar n e observe que c muda.'
  ];
  activities.forEach(text => createElement('li', text).parent(list));
}

// Disposição da visualização e dos controles
let waveHost, waveSide, waveNotes;
function waveLayout(root) {
  createElement('style', `
    .oe-root *{box-sizing:border-box}
    html{scrollbar-gutter:stable}
    .oe-root{box-sizing:border-box;max-width:1640px;margin:auto;padding:24px;background:#000;overflow-wrap:anywhere}
    .oe-root h1{margin:0 0 22px;font:normal clamp(26px,3vw,40px)/1.2 Georgia,serif}
    .oe-root .work{display:grid;grid-template-columns:minmax(0,1fr) 350px;align-items:start;gap:20px;margin-bottom:18px}
    .oe-root .visual{min-width:0;position:sticky;top:16px;background:#000;box-shadow:0 0 0 1px #455668;border-radius:7px;overflow:hidden}
    .oe-root .visual canvas{display:block;max-width:100%;border:0;touch-action:none}
    .oe-root .side{contain:size;align-self:stretch;min-height:340px;min-width:0;max-height:min(750px,calc(100dvh - 48px));overflow-y:auto;scrollbar-gutter:stable;padding:4px 7px 4px 3px;scrollbar-color:#607b92 #101823}
    .oe-root .side fieldset,.oe-root .side section{min-width:0;margin:0 0 12px;padding:14px;background:#151e2a;border:1px solid #384b60;border-radius:7px}
    .oe-root .side h2,.oe-root .side legend{font:bold 17px/1.3 Arial,sans-serif;color:#f2f6fa}
    .oe-root .side input,.oe-root .side select,.oe-root .side button{max-width:100%;min-width:0}
    .oe-root .side input[type=number]{flex-shrink:0}
    .oe-root .side .groups{display:block;margin:0}
    .oe-root .side .buttons{margin-bottom:4px}
    .oe-root .side button,.oe-root .side select,.oe-root .side input[type=number]{background:#09111b;border-color:#506579}
    .oe-root .side button:hover{background:#30475e}
    .oe-root .side :focus-visible{outline:2px solid #ffd35e;outline-offset:2px}
    .oe-root .notes{line-height:1.55;color:#cedbe7;margin-top:14px}
    .oe-root .notes p,.oe-root .notes small{display:block;margin:6px 0;font-size:15px;color:inherit}
    .oe-root .notes .intro{text-align:left;margin:0 0 10px;font-size:17px}
    @media(max-width:800px){
      .oe-root{padding:16px 12px}
      .oe-root .work{grid-template-columns:minmax(0,1fr);gap:14px}
      .oe-root .visual{position:static}
      .oe-root .side{contain:none;min-height:0;max-height:none;overflow:visible;padding:0}
    }
  `);
  const work=createDiv().class('work').parent(root);
  waveHost=createDiv().class('visual').parent(work);
  waveSide=createElement('aside').class('side').attribute('aria-label','Controles do explorador').parent(work);
  waveNotes=createDiv().class('notes').parent(root);
}
