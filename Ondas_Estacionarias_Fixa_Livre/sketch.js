// Ondas estacionárias em uma corda com extremidades fixa e livre.
// Explorador consolidado: cole em sketch.js. Dependência: p5.js com DOM.

// 1. CONSTANTES E PARÂMETROS
const MF = {
  L: 1, xmin: 0, xmax: 1, ymin: -2, ymax: 2,
  tMin: 0, tMax: 20, samples: 1600,
  initial: { n: 4, omega: 1.4, t: 1, speed: 1 },
  colors: ['#388c46', '#2d70b3', '#c74440']
};
let mfP = { ...MF.initial };
let mfPlaying = false, mfLastTime = 0;
let mfBasisDirty = true, mfCurvesDirty = true;
let mfData = [], mfUI = {}, mfRoot, mfCanvasBox;
let mfPlot;
let mfView = { zoom: 1, cx: 0.5, cy: 0 };
let mfLayers = { y1: true, y2: true, sum: true, grid: true, axes: true, labels: true, guides: false, envelope: false, probe: false };
let mfColors = [...MF.colors];
let mfSelection = { x: 0.5, curve: 'sum' };
let mfDrag = null;

// 2. MODELO MATEMÁTICO — sem pixels ou funções gráficas
function mfModel(x, t = mfP.t) {
  const k = (2 * mfP.n - 1) * Math.PI / (2 * MF.L);
  const phase = mfP.omega * t;
  return {
    y1: Math.sin(k * x - phase),
    y2: Math.sin(k * x + phase),
    sum: 2 * Math.sin(k * x) * Math.cos(phase),
    slope: 2 * k * Math.cos(k * x) * Math.cos(phase)
  };
}

// 3. GERAÇÃO DOS OBJETOS — dados em coordenadas matemáticas
function mfUpdateData() {
  if (mfBasisDirty) {
    const k = (2 * mfP.n - 1) * Math.PI / (2 * MF.L);
    mfData = Array.from({ length: MF.samples + 1 }, (_, i) => {
      const x = MF.xmin + i * (MF.xmax - MF.xmin) / MF.samples;
      return { x, sin: Math.sin(k * x), cos: Math.cos(k * x) };
    });
    mfBasisDirty = false;
    mfCurvesDirty = true;
  }
  if (!mfCurvesDirty) return;
  const c = Math.cos(mfP.omega * mfP.t);
  const s = Math.sin(mfP.omega * mfP.t);
  for (const p of mfData) {
    p.y1 = p.sin * c - p.cos * s;
    p.y2 = p.sin * c + p.cos * s;
    p.sum = p.y1 + p.y2;
  }
  mfCurvesDirty = false;
}

// 4. TRANSFORMAÇÃO DE COORDENADAS
// Escalas independentes: mesma escolha da janela do Desmos.
function mfWindow() {
  return { xmin: mfView.cx - 0.5 / mfView.zoom, xmax: mfView.cx + 0.5 / mfView.zoom,
    ymin: mfView.cy - 2 / mfView.zoom, ymax: mfView.cy + 2 / mfView.zoom };
}
function mfScreenX(x) {
  const v = mfWindow();
  return mfPlot.left + (x - v.xmin) * mfPlot.w / (v.xmax - v.xmin);
}
function mfScreenY(y) {
  const v = mfWindow();
  return mfPlot.top + (v.ymax - y) * mfPlot.h / (v.ymax - v.ymin);
}
function mfMathX(px) {
  const v = mfWindow();
  return v.xmin + (px - mfPlot.left) * (v.xmax - v.xmin) / mfPlot.w;
}
function mfMathY(py) {
  const v = mfWindow();
  return v.ymax - (py - mfPlot.top) * (v.ymax - v.ymin) / mfPlot.h;
}
function mfLayout() {
  mfPlot = { left: 48, top: 18, w: width - 68, h: height - 56 };
}

// 5. ANIMAÇÃO — independente da taxa de quadros
function mfAdvance(seconds) {
  if (!(seconds > 0)) return;
  const span = MF.tMax - MF.tMin;
  const next = mfP.t + seconds * mfP.speed;
  mfP.t = next >= MF.tMax
    ? MF.tMin + ((next - MF.tMin) % span)
    : next;
  mfCurvesDirty = true;
}
function mfTick() {
  const now = performance.now();
  if (mfPlaying && !document.hidden) mfAdvance((now - mfLastTime) / 1000);
  mfLastTime = now;
}
function mfSetPlaying(value) {
  if (mfPlaying) mfTick();
  mfPlaying = value;
  mfLastTime = performance.now();
  mfUI.play.html(value ? 'Pausar' : 'Reproduzir');
  if (value) loop();
  else { noLoop(); redraw(); }
}
function mfRefresh() {
  if (!mfPlaying) redraw();
}

// 6. DESENHO
function setup() {
  pixelDensity(Math.min(window.devicePixelRatio || 1, 2));
  mfBuildInterface();
  const size = mfCanvasSize();
  const canvas = createCanvas(size.w, size.h).parent(mfCanvasBox);
  canvas.elt.style.touchAction = 'none';
  canvas.elt.setAttribute('aria-label', 'Ondas componentes e onda estacionária na corda de 0 a 1');
  mfLayout();
  mfLastTime = performance.now();
  noLoop();
  document.addEventListener('visibilitychange', () => {
    mfLastTime = performance.now(); // não acumula o tempo da aba oculta
  });
}
function draw() {
  if (mfPlaying) mfTick();
  mfUpdateData();
  background(0);
  mfDrawGrid();
  push();
  drawingContext.beginPath();
  drawingContext.rect(mfPlot.left, mfPlot.top, mfPlot.w, mfPlot.h);
  drawingContext.clip();
  mfDrawAuxiliary();
  ['y1', 'y2', 'sum'].forEach((key, i) => {
    if (!mfLayers[key]) return;
    noFill(); stroke(mfColors[i]); strokeWeight(i === 2 ? 2.5 : 1.8);
    beginShape();
    for (const p of mfData) vertex(mfScreenX(p.x), mfScreenY(p[key]));
    endShape();
  });
  mfDrawProbe();
  pop();
  mfSyncCamera();
  mfSyncInterface();
}
function mfDrawGrid() {
  const v = mfWindow(), ink = 230;
  const grid = 45;
  const stepX = mfNiceStep((v.xmax - v.xmin) / 10);
  const stepY = mfNiceStep((v.ymax - v.ymin) / 8);
  textSize(12);
  for (let x = Math.ceil(v.xmin / stepX) * stepX; x <= v.xmax + stepX * 0.01; x += stepX) {
    const px = mfScreenX(x);
    if (mfLayers.grid) { stroke(grid); strokeWeight(1); line(px, mfPlot.top, px, mfPlot.top + mfPlot.h); }
    if (mfLayers.labels) { noStroke(); fill(ink); textAlign(CENTER, TOP); text(mfFormatTick(x), px, mfPlot.top + mfPlot.h + 7); }
  }
  for (let y = Math.ceil(v.ymin / stepY) * stepY; y <= v.ymax + stepY * 0.01; y += stepY) {
    const py = mfScreenY(y);
    if (mfLayers.grid) { stroke(grid); strokeWeight(1); line(mfPlot.left, py, mfPlot.left + mfPlot.w, py); }
    if (mfLayers.labels) { noStroke(); fill(ink); textAlign(RIGHT, CENTER); text(mfFormatTick(y), mfPlot.left - 7, py); }
  }
  if (mfLayers.axes) {
    stroke(ink); strokeWeight(1.4);
    if (v.xmin <= 0 && v.xmax >= 0) line(mfScreenX(0), mfPlot.top, mfScreenX(0), mfPlot.top + mfPlot.h);
    if (v.ymin <= 0 && v.ymax >= 0) line(mfPlot.left, mfScreenY(0), mfPlot.left + mfPlot.w, mfScreenY(0));
  }
  if (mfLayers.labels) {
    noStroke(); fill(ink); textSize(15); textAlign(RIGHT, BOTTOM);
    text('x', mfPlot.left + mfPlot.w - 4, mfPlot.top + mfPlot.h - 4);
    textAlign(LEFT, TOP); text('y(x)', mfPlot.left + 7, mfPlot.top + 3);
  }
}
function mfNiceStep(value) {
  const unit = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 5, 10].find(n => n * unit >= value) * unit;
}
function mfFormatTick(x) { return Number(x.toFixed(3)).toString(); }
function mfDrawAuxiliary() {
  const ink = 180;
  if (mfLayers.envelope) {
    stroke(ink); strokeWeight(1); noFill(); drawingContext.setLineDash([5, 5]);
    for (const sign of [-1, 1]) {
      beginShape();
      for (const p of mfData) vertex(mfScreenX(p.x), mfScreenY(sign * 2 * Math.abs(p.sin)));
      endShape();
    }
    drawingContext.setLineDash([]);
  }
  if (mfLayers.guides) {
    for (let j = 0; j < mfP.n; j++) {
      const px = mfScreenX(2 * j / (2 * mfP.n - 1));
      stroke(ink); strokeWeight(1); drawingContext.setLineDash([3, 5]);
      line(px, mfScreenY(-2), px, mfScreenY(2)); drawingContext.setLineDash([]);
      fill(ink); noStroke(); circle(px, mfScreenY(0), 7);
    }
    for (let j = 0; j < mfP.n; j++) {
      const px = mfScreenX((2 * j + 1) / (2 * mfP.n - 1));
      noFill(); stroke(ink); strokeWeight(1.3);
      circle(px, mfScreenY(2), 7); circle(px, mfScreenY(-2), 7);
    }
  }
}
function mfDrawProbe() {
  if (!mfLayers.probe) return;
  const p = mfModel(mfSelection.x), index = ['y1', 'y2', 'sum'].indexOf(mfSelection.curve);
  const px = mfScreenX(mfSelection.x), py = mfScreenY(p[mfSelection.curve]);
  stroke(220); strokeWeight(1); drawingContext.setLineDash([3, 4]);
  line(px, mfPlot.top, px, mfPlot.top + mfPlot.h); drawingContext.setLineDash([]);
  fill(mfColors[index]); stroke(255); strokeWeight(2); circle(px, py, 10);
}

// 7. INTERFACE E EVENTOS — controles no painel lateral
function mfBuildInterface() {
  const style = createElement('style');
  style.html(`
    body { margin:0; background:#000; color:#fff; font-family:Arial,sans-serif; }
    .mf-root { max-width:1100px; margin:0 auto; padding:18px; box-sizing:border-box; }
    .mf-root h1 { text-align:center; font-size:clamp(21px,3vw,30px); }
    .mf-root p { line-height:1.5; }
    .mf-canvas canvas { display:block; }
    .mf-controls { display:grid; grid-template-columns:repeat(auto-fit,minmax(210px,1fr)); gap:14px; margin:18px 0; }
    .mf-control { padding:12px; border:1px solid #555; border-radius:8px; }
    .mf-control label { display:block; color:#fff; margin-bottom:8px; }
    .mf-control input { width:100%; accent-color:#ba9bff; }
    .mf-control input[type=checkbox] { width:auto; }
    .mf-root input[type=number], .mf-root select { box-sizing:border-box; background:#171717; color:#fff; border:1px solid #777; padding:7px; border-radius:4px; max-width:100%; }
    .mf-root fieldset { min-width:0; margin:16px 0; border:1px solid #555; border-radius:8px; }
    .mf-root legend { padding:0 8px; font-weight:bold; }
    .mf-root li { line-height:1.6; margin:8px 0; }
    .mf-status { min-height:1.4em; color:#ffdf75; }
    .mf-readouts { display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:10px; margin:10px 0; }
    .mf-card { border:1px solid #555; border-radius:6px; padding:10px; }
    .mf-canvas { overflow:hidden; border-radius:8px; }
    .mf-root a { color:#c5b3ff; }
    .mf-actions { display:flex; flex-wrap:wrap; gap:10px; }
    .mf-root button { color:#fff; background:#292929; border:1px solid #888; border-radius:6px; padding:10px 16px; cursor:pointer; }
    .mf-root button:focus-visible, .mf-root input:focus-visible { outline:2px solid #fff; outline-offset:3px; }
    .mf-results { margin-top:16px; padding:12px; border:1px solid #555; line-height:1.6; }
  `);
  mfRoot = createDiv().class('mf-root');
  createElement('h1', 'Ondas estacionárias — extremidades fixa e livre').parent(mfRoot);
  waveLayout(mfRoot);
  createP('Corda de comprimento l = 1, fixa em x = 0 e livre em x = 1. Explore as duas ondas progressivas e sua soma.').class("intro").parent(waveNotes);
  mfCanvasBox = waveHost.addClass('mf-canvas');
  const modelGroup = mfGroup('Modelo matemático');
  const controls = createDiv().class('mf-controls').parent(modelGroup);
  const animationGroup = mfGroup('Animação');
  waveSide.elt.prepend(animationGroup.elt);
  const animationControls = createDiv().class('mf-controls').parent(animationGroup);
  mfSlider(controls, 'n', 'Modo n', 1, 10, mfP.n, 1, value => {
    mfP.n = value; mfBasisDirty = true; mfRefresh();
  });
  mfSlider(controls, 'omega', 'Frequência angular w', 1, 5, mfP.omega, 0.2, value => {
    if (mfPlaying) mfTick();
    mfP.omega = value; mfCurvesDirty = true; mfRefresh();
  });
  mfSlider(animationControls, 't', 'Parâmetro temporal t', 0, 20, mfP.t, 0.05, value => {
    mfSetPlaying(false);
    mfP.t = value; mfCurvesDirty = true; mfRefresh();
  });
  mfSlider(animationControls, 'speed', 'Velocidade de reprodução', 0.5, 2, mfP.speed, 0.1, value => {
    if (mfPlaying) mfTick();
    mfP.speed = value; mfRefresh();
  });
  const actions = createDiv().class('mf-actions').parent(animationGroup);
  mfUI.play = createButton('Reproduzir').parent(actions);
  mfUI.play.mousePressed(() => mfSetPlaying(!mfPlaying));
  createButton('Reiniciar em t = 0').parent(actions).mousePressed(() => {
    mfP.t = 0; mfLastTime = performance.now();
    mfCurvesDirty = true; mfRefresh();
  });
  mfBuildExtraControls();
  mfUI.status = createDiv().class('mf-status').parent(mfRoot);
  mfUI.status.attribute('role', 'status');
  createElement('h2', 'Parâmetros e resultados').parent(mfRoot);
  mfUI.results = createDiv().class('mf-results').parent(mfRoot);
  mfBuildExplanation();
  createP('As unidades físicas não foram especificadas no Desmos. A reprodução 1× avança uma unidade de t por segundo; o ciclo retorna de 20 para 0 e pode apresentar um salto.').parent(mfRoot);
}
function mfSlider(parent, key, title, min, max, initial, step, handler) {
  const box = createDiv().class('mf-control').parent(parent);
  const label = createElement('label').parent(box);
  const slider = createSlider(min, max, initial, step).parent(box);
  const id = `mf-${key}`;
  slider.id(id); label.attribute('for', id);
  const input = createInput(String(initial), 'number').parent(box);
  input.attribute('min', min); input.attribute('max', max); input.attribute('step', step);
  input.attribute('aria-label', title);
  mfUI[key] = { slider, input, label, title, min, max, step };
  slider.input(() => { const v = Number(slider.value()); input.value(v); handler(v); mfMessage(''); });
  input.changed(() => {
    const v = Number(input.value()), steps = (v - min) / step;
    if (input.value().trim() === '' || !Number.isFinite(v) || v < min || v > max || Math.abs(steps - Math.round(steps)) > 1e-6) {
      mfMessage(`${title}: use um valor de ${min} a ${max}, em passos de ${step}.`); return;
    }
    slider.value(v); handler(v); mfMessage('');
  });
}
function mfSyncInterface() {
  for (const key of ['n', 'omega', 't', 'speed']) {
    const item = mfUI[key], digits = key === 'n' ? 0 : key === 't' ? 2 : 1;
    item.label.html(`${item.title}: ${mfP[key].toFixed(digits)}${key === 'speed' ? '×' : ''} (${item.min}–${item.max}; passo ${item.step})`);
    if (key === 't') {
      item.slider.value(mfP.t);
      if (document.activeElement !== item.input.elt) item.input.value(mfP.t.toFixed(2));
    }
  }
  const k = (2 * mfP.n - 1) * Math.PI / (2 * MF.L), p = mfModel(mfSelection.x);
  const R = 2 * Math.abs(Math.sin(k * mfSelection.x));
  const velocity = mfSelection.curve === 'y1' ? -mfP.omega * Math.cos(k * mfSelection.x - mfP.omega * mfP.t)
    : mfSelection.curve === 'y2' ? mfP.omega * Math.cos(k * mfSelection.x + mfP.omega * mfP.t)
    : -2 * mfP.omega * Math.sin(k * mfSelection.x) * Math.sin(mfP.omega * mfP.t);
  const slope = mfSelection.curve === 'y1' ? k * Math.cos(k * mfSelection.x - mfP.omega * mfP.t)
    : mfSelection.curve === 'y2' ? k * Math.cos(k * mfSelection.x + mfP.omega * mfP.t)
    : p.slope;
  const fixed = Math.abs(mfModel(0).sum), free = Math.abs(mfModel(1).slope);
  const nodes = Array.from({ length: mfP.n }, (_, j) => (2 * j / (2 * mfP.n - 1)).toFixed(3)).join('; ');
  const antinodes = Array.from({ length: mfP.n }, (_, j) => ((2 * j + 1) / (2 * mfP.n - 1)).toFixed(3)).join('; ');
  mfUI.results.html(`<div class="mf-readouts">
    <div class="mf-card">Comprimento l = 1<br>Modo n = ${mfP.n}<br>Fator ímpar 2n − 1 = ${2 * mfP.n - 1}<br>Amplitudes A₁ = A₂ = 1</div>
    <div class="mf-card">k = ${k.toFixed(5)}<br>λ = ${(4 / (2 * mfP.n - 1)).toFixed(5)}<br>w = ${mfP.omega.toFixed(1)}</div>
    <div class="mf-card">T = ${(2 * Math.PI / mfP.omega).toFixed(5)}<br>c = ${(mfP.omega / k).toFixed(5)}<br>${mfPlaying ? 'Reproduzindo' : 'Pausado'} · ${mfP.speed.toFixed(1)}×</div>
    </div><b>${mfP.n} nós:</b> ${nodes}<br><b>${mfP.n} ventres:</b> ${antinodes}<br>
    <b>Fixa à esquerda:</b> yₜ(0,t) = ${mfModel(0).sum.toExponential(2)} · ${fixed < 1e-12 ? 'verificado' : 'verifique'}.<br>
    <b>Livre à direita:</b> ∂yₜ/∂x(1,t) = ${mfModel(1).slope.toExponential(2)} · ${free < 1e-10 ? 'verificado' : 'verifique'}.<br>
    Deslocamento da extremidade livre: yₜ(1,t) = ${mfModel(1).sum.toFixed(5)}.
    ${mfLayers.probe ? `<hr><b>Ponto selecionado — ${mfCurveName(mfSelection.curve)}</b><br>x = ${mfSelection.x.toFixed(5)} · y = ${p[mfSelection.curve].toFixed(5)}<br>
    ∂y/∂x = ${slope.toFixed(5)} · ∂y/∂t = ${velocity.toFixed(5)}<br>
    Amplitude local da resultante R(x) = ${R.toFixed(5)} · ${R < 1e-10 ? 'nó permanente da resultante' : Math.abs(R - 2) < 1e-10 ? 'ventre da resultante' : 'posição intermediária'}<br>|yₜ| ≤ R: ${Math.abs(p.sum) <= R + 1e-12 ? 'satisfeito' : 'verifique'}` : ''}
    <hr>Valores em unidades não especificadas. Se x e y forem medidos em metros e t em segundos, k é dado em rad/m, w em rad/s, c em m/s e a inclinação ∂y/∂x é adimensional.`);
}

function mfCanvasSize() {
  const w = Math.max(240, Math.floor(mfCanvasBox.elt.getBoundingClientRect().width));
  return { w, h: Math.round(Math.max(280, Math.min(520, w * 0.52))) };
}
function windowResized() {
  const size = mfCanvasSize();
  resizeCanvas(size.w, size.h, true);
  mfLayout(); mfRefresh(); // não refaz os dados matemáticos
}

// 8. EXPLORAÇÃO: CÂMERA, CAMADAS, CORES E SELEÇÃO
function mfGroup(title) {
  const group = createElement('fieldset').parent(waveSide);
  createElement('legend', title).parent(group); return group;
}
function mfMessage(text) { if (mfUI.status) mfUI.status.html(text); }
function mfCurveName(key) { return { y1: 'onda à direita', y2: 'onda à esquerda', sum: 'resultante' }[key]; }
function mfBuildExtraControls() {
  const view = mfGroup('Visualização — não altera o modelo');
  const viewControls = createDiv().class('mf-controls').parent(view);
  mfSlider(viewControls, 'zoom', 'Zoom', 0.5, 8, 1, 0.1, v => { mfView.zoom = v; mfRefresh(); });
  mfSlider(viewControls, 'cx', 'Centro horizontal', 0, 1, 0.5, 0.01, v => { mfView.cx = v; mfRefresh(); });
  mfSlider(viewControls, 'cy', 'Centro vertical', -3, 3, 0, 0.1, v => { mfView.cy = v; mfRefresh(); });
  createButton('Centralizar').parent(view).mousePressed(() => { mfView.zoom = 1; mfView.cx = 0.5; mfView.cy = 0; mfSyncCamera(); mfRefresh(); });
  createP('Arraste no canvas para deslocar. Use a roda do mouse para zoom. Clique perto de uma curva para inspecioná-la. A corda permanece em 0 ≤ x ≤ 1.').parent(waveNotes);
  const layers = mfGroup('Camadas'); mfUI.layers = {};
  const names = { y1: 'Onda à direita', y2: 'Onda à esquerda', sum: 'Resultante', grid: 'Grade', axes: 'Eixos', labels: 'Rótulos', guides: 'Nós e ventres', envelope: 'Envoltórias ±R(x)', probe: 'Ponto selecionado' };
  for (const [key, name] of Object.entries(names)) {
    const check = createCheckbox(name, mfLayers[key]).parent(layers);
    check.style('display', 'inline-block'); check.style('margin', '7px 12px 7px 0');
    check.changed(() => { mfLayers[key] = check.checked(); mfRefresh(); }); mfUI.layers[key] = check;
  }
  const colorGroup = mfGroup('Cores');
  mfUI.palette = createSelect().parent(colorGroup);
  for (const name of ['Desmos', 'Bauhaus', 'Personalizada']) mfUI.palette.option(name);
  mfUI.palette.attribute('aria-label', 'Paleta de cores');
  mfUI.pickers = [];
  ['y1', 'y2', 'sum'].forEach((key, i) => {
    const box = createDiv().parent(colorGroup).style('display', 'inline-block').style('margin', '10px');
    createSpan(mfCurveName(key) + ' ').parent(box);
    const picker = createColorPicker(mfColors[i]).parent(box);
    picker.attribute('aria-label', 'Cor da ' + mfCurveName(key));
    picker.input(() => { mfColors[i] = picker.value(); mfUI.palette.value('Personalizada'); mfRefresh(); }); mfUI.pickers.push(picker);
  });
  mfUI.palette.changed(() => {
    if (mfUI.palette.value() === 'Personalizada') return;
    mfColors = mfUI.palette.value() === 'Bauhaus' ? ['#2866c7', '#e9b824', '#d63132'] : [...MF.colors];
    mfUI.pickers.forEach((p, i) => p.value(mfColors[i])); mfRefresh();
  });
  const inspect = mfGroup('Inspeção de pontos');
  mfUI.curve = createSelect().parent(inspect);
  for (const key of ['y1', 'y2', 'sum']) mfUI.curve.option(mfCurveName(key), key);
  mfUI.curve.value('sum'); mfUI.curve.attribute('aria-label', 'Curva selecionada');
  mfUI.curve.changed(() => { mfSelection.curve = mfUI.curve.value(); mfEnableProbe(); });
  mfUI.x = createInput('0.5', 'number').parent(inspect);
  mfUI.x.attribute('min', 0); mfUI.x.attribute('max', 1); mfUI.x.attribute('step', 'any'); mfUI.x.attribute('aria-label', 'Posição x, de 0 a 1');
  mfUI.x.changed(() => {
    const x = Number(mfUI.x.value());
    if (mfUI.x.value().trim() === '' || !Number.isFinite(x) || x < 0 || x > 1) { mfMessage('A posição x deve estar entre 0 e 1.'); return; }
    mfSelection.x = x; mfMessage(''); mfEnableProbe();
  });
  createButton('Primeiro nó interno').parent(inspect).mousePressed(() => {
    if (mfP.n === 1) { mfMessage('O modo 1 não possui nó interno; seu único nó é a extremidade fixa em x = 0.'); return; }
    mfSelection.x = 2 / (2 * mfP.n - 1); mfSelection.curve = 'sum'; mfSyncSelection(); mfEnableProbe();
  });
  createButton('Primeiro ventre').parent(inspect).mousePressed(() => {
    mfSelection.x = 1 / (2 * mfP.n - 1); mfSelection.curve = 'sum'; mfSyncSelection(); mfEnableProbe();
  });
  createButton('Extremidade fixa').parent(inspect).mousePressed(() => {
    mfSelection.x = 0; mfSelection.curve = 'sum'; mfSyncSelection(); mfEnableProbe();
  });
  createButton('Extremidade livre').parent(inspect).mousePressed(() => {
    mfSelection.x = 1; mfSelection.curve = 'sum'; mfSyncSelection(); mfEnableProbe();
  });
  const files = mfGroup('Configuração e exportação');
  createButton('Restaurar configuração inicial').parent(files).mousePressed(mfRestore);
  createButton('Exportar PNG').parent(files).mousePressed(() => saveCanvas('ondas-estacionarias', 'png'));
  if (location.hostname.endsWith('.chatgpt.site')) createA('./sketch.js', 'Baixar sketch.js').parent(files).attribute('download', 'sketch.js').style('margin-left', '16px');
}
function mfEnableProbe() { mfLayers.probe = true; mfUI.layers.probe.checked(true); mfRefresh(); }
function mfSyncSelection() { mfUI.curve.value(mfSelection.curve); mfUI.x.value(mfSelection.x.toFixed(6)); mfMessage(''); }
function mfSyncCamera() {
  for (const key of ['zoom', 'cx', 'cy']) {
    const c = mfUI[key]; c.slider.value(mfView[key]); if (document.activeElement !== c.input.elt) c.input.value(mfView[key].toFixed(3)); c.label.html(`${c.title}: ${mfView[key].toFixed(2)} (${c.min}–${c.max})`);
  }
}
function mfRestore() {
  mfSetPlaying(false); mfP = { ...MF.initial };
  mfView = { zoom: 1, cx: 0.5, cy: 0 }; mfColors = [...MF.colors];
  mfLayers = { y1: true, y2: true, sum: true, grid: true, axes: true, labels: true, guides: false, envelope: false, probe: false };
  mfSelection = { x: 0.5, curve: 'sum' }; mfBasisDirty = true; mfCurvesDirty = true;
  for (const key of ['n', 'omega', 't', 'speed']) { mfUI[key].slider.value(mfP[key]); mfUI[key].input.value(mfP[key]); }
  for (const key of Object.keys(mfLayers)) mfUI.layers[key].checked(mfLayers[key]);
  mfUI.palette.value('Desmos'); mfUI.pickers.forEach((p, i) => p.value(mfColors[i]));
  mfSyncCamera(); mfSyncSelection(); mfRefresh();
}
function mfClamp(value, min, max) { return Math.min(max, Math.max(min, value)); }
function mfInside(px, py) { return px >= mfPlot.left && px <= mfPlot.left + mfPlot.w && py >= mfPlot.top && py <= mfPlot.top + mfPlot.h; }
function mousePressed() {
  if (!mfInside(mouseX, mouseY)) return;
  mfDrag = { x: mouseX, y: mouseY, cx: mfView.cx, cy: mfView.cy, moved: false };
}
function mouseDragged() {
  if (!mfDrag) return;
  const dx = mouseX - mfDrag.x, dy = mouseY - mfDrag.y;
  if (Math.hypot(dx, dy) < 4 && !mfDrag.moved) return;
  mfDrag.moved = true;
  mfView.cx = mfClamp(mfDrag.cx - dx / mfPlot.w / mfView.zoom, 0, 1);
  mfView.cy = mfClamp(mfDrag.cy + dy * 4 / mfPlot.h / mfView.zoom, -3, 3);
  mfSyncCamera(); mfRefresh(); return false;
}
function mouseReleased() {
  if (!mfDrag) return;
  if (!mfDrag.moved && mfInside(mouseX, mouseY)) {
    const x = mfMathX(mouseX);
    if (x >= 0 && x <= 1) {
      const p = mfModel(x); let best = null, distance = 22;
      for (const key of ['sum', 'y1', 'y2']) {
        if (!mfLayers[key]) continue;
        const d = Math.abs(mfScreenY(p[key]) - mouseY);
        if (d < distance) { distance = d; best = key; }
      }
      if (best) { mfSelection = { x, curve: best }; mfSyncSelection(); mfEnableProbe(); }
    }
  }
  mfDrag = null;
}
function mouseWheel(event) {
  if (!mfInside(mouseX, mouseY)) return;
  const x = mfMathX(mouseX), y = mfMathY(mouseY);
  mfView.zoom = mfClamp(mfView.zoom * Math.exp(-event.delta * 0.001), 0.5, 8);
  mfView.cx = mfClamp(x - ((mouseX - mfPlot.left) / mfPlot.w - 0.5) / mfView.zoom, 0, 1);
  mfView.cy = mfClamp(y + ((mouseY - mfPlot.top) / mfPlot.h - 0.5) * 4 / mfView.zoom, -3, 3);
  mfSyncCamera(); mfRefresh(); return false;
}
// 9. EXPLICAÇÃO MATEMÁTICA E ATIVIDADES
function mfBuildExplanation() {
  createElement('h2', 'Modelo matemático').parent(mfRoot);
  createP('y₁(x,t) = sen(kx − wt), y₂(x,t) = sen(kx + wt). A soma yₜ = 2 sen(kx) cos(wt) é desenhada em vermelho. k = (2n − 1)π/(2l), l = 1 e 0 ≤ x ≤ 1.').parent(mfRoot);
  createP('Fixa à esquerda: yₜ(0,t) = 0. Livre à direita: ∂yₜ/∂x(1,t) = 0. A extremidade livre pode mover-se; a condição é de inclinação nula. Essas condições se aplicam à soma, não a cada componente isolada.').parent(mfRoot);
  createP('Nós: xⱼ = 2j/(2n − 1), j = 0,…,n−1. Ventres: xⱼ = (2j + 1)/(2n − 1), j = 0,…,n−1. Há n nós e n ventres. R(x) = 2|sen(kx)| é a amplitude local, constante no tempo. Uma passagem instantânea pelo equilíbrio não cria um nó permanente.').parent(mfRoot);
  createP('λ = 4/(2n − 1), T = 2π/w e c = w/k. c é a magnitude da velocidade de fase das componentes, em sentidos opostos. A derivada ∂y/∂t no ponto selecionado é a velocidade transversal local.').parent(mfRoot);
  createP('O Desmos permite n e w independentes. Para modos de uma mesma corda com tensão e densidade fixas, mantenha c constante: wₙ = (2n − 1)w₁. Os fatores são 1, 3, 5, 7,…; n é o índice do modo, não o número da harmônica.').parent(mfRoot);
  createElement('h2', 'Sugestões de exploração').parent(mfRoot);
  const list = createElement('ol').parent(mfRoot);
  const activities = [
    'Modos e quartos de onda: ative Nós e ventres e compare n = 1, 2 e 4. Conte n nós e n ventres; investigue l = (2n − 1)λ/4 e a distância λ/4 entre um nó e o ventre adjacente.',
    'Condições de contorno: use os botões Extremidade fixa e Extremidade livre e reproduza. Na soma, observe yₜ = 0 à esquerda e inclinação nula à direita. Selecione as componentes e verifique como seus deslocamentos ou inclinações se cancelam.',
    'Nó e ventre: no modo n = 2, use Primeiro nó interno e Primeiro ventre com as envoltórias ativadas. Compare x = 2/3 e x = 1/3: amplitudes locais 0 e 2. Observe a diferença entre um nó permanente e uma passagem pelo equilíbrio.',
    'Período e reprodução: mantenha n fixo e compare w = 1 e w = 2. T cai pela metade e os nós não mudam. Depois altere somente a velocidade de reprodução: T calculado permanece igual, mudando apenas a duração observada no relógio real.',
    'Frequências ímpares de uma mesma corda: compare (n,w) = (1,1), (2,3) e (3,5). Verifique c = 2/π nos três casos e a relação wₙ = (2n − 1)w₁. Depois mantenha w fixo ao alterar n e observe a mudança de c.'
  ];
  activities.forEach(text => createElement('li', text).parent(list));
}

// Disposição da visualização e dos controles
let waveHost, waveSide, waveNotes;
function waveLayout(root) {
  createElement('style', `
    .mf-root *{box-sizing:border-box}
    html{scrollbar-gutter:stable}
    .mf-root{box-sizing:border-box;max-width:1640px;margin:auto;padding:24px;background:#000;overflow-wrap:anywhere}
    .mf-root h1{margin:0 0 22px;font:normal clamp(26px,3vw,40px)/1.2 Georgia,serif}
    .mf-root .work{display:grid;grid-template-columns:minmax(0,1fr) 350px;align-items:start;gap:20px;margin-bottom:18px}
    .mf-root .visual{min-width:0;position:sticky;top:16px;background:#000;box-shadow:0 0 0 1px #455668;border-radius:7px;overflow:hidden}
    .mf-root .visual canvas{display:block;max-width:100%;border:0;touch-action:none}
    .mf-root .side{contain:size;align-self:stretch;min-height:340px;min-width:0;max-height:min(750px,calc(100dvh - 48px));overflow-y:auto;scrollbar-gutter:stable;padding:4px 7px 4px 3px;scrollbar-color:#607b92 #101823}
    .mf-root .side fieldset,.mf-root .side section{min-width:0;margin:0 0 12px;padding:14px;background:#151e2a;border:1px solid #384b60;border-radius:7px}
    .mf-root .side h2,.mf-root .side legend{font:bold 17px/1.3 Arial,sans-serif;color:#f2f6fa}
    .mf-root .side input,.mf-root .side select,.mf-root .side button{max-width:100%;min-width:0}
    .mf-root .side input[type=number]{flex-shrink:0}
    .mf-root .side .groups{display:block;margin:0}
    .mf-root .side .buttons{margin-bottom:4px}
    .mf-root .side button,.mf-root .side select,.mf-root .side input[type=number]{background:#09111b;border-color:#506579}
    .mf-root .side button:hover{background:#30475e}
    .mf-root .side :focus-visible{outline:2px solid #ffd35e;outline-offset:2px}
    .mf-root .notes{line-height:1.55;color:#cedbe7;margin-top:14px}
    .mf-root .notes p,.mf-root .notes small{display:block;margin:6px 0;font-size:15px;color:inherit}
    .mf-root .notes .intro{text-align:left;margin:0 0 10px;font-size:17px}
    @media(max-width:800px){
      .mf-root{padding:16px 12px}
      .mf-root .work{grid-template-columns:minmax(0,1fr);gap:14px}
      .mf-root .visual{position:static}
      .mf-root .side{contain:none;min-height:0;max-height:none;overflow:visible;padding:0}
    }
  `);
  const work=createDiv().class('work').parent(root);
  waveHost=createDiv().class('visual').parent(work);
  waveSide=createElement('aside').class('side').attribute('aria-label','Controles do explorador').parent(work);
  waveNotes=createDiv().class('notes').parent(root);
}
