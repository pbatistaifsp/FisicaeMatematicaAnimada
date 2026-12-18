// Ondas estacionárias em uma corda com extremidades livres.
// Explorador consolidado: cole em sketch.js. Dependência: p5.js com DOM.

// 1. CONSTANTES E PARÂMETROS
const OL = {
  L: 1, xmin: 0, xmax: 1, ymin: -2, ymax: 2,
  tMin: 0, tMax: 20, samples: 1600, baseRate: 1.75,
  initial: { n: 4, omega: 1.6, t: 1.95, speed: 1 },
  colors: ['#c74440']
};
let olP = { ...OL.initial };
let olPlaying = false, olLastTime = 0;
let olBasisDirty = true, olCurvesDirty = true;
let olData = [], olUI = {}, olRoot, olCanvasBox;
let olPlot;
let olView = { zoom: 1, cx: 0.5, cy: 0 };
let olLayers = { y: true, grid: true, axes: true, labels: true, guides: false, envelope: false, probe: false };
let olColors = [...OL.colors];
let olSelection = { x: 0.5, curve: 'y' };
let olDrag = null;

// 2. MODELO MATEMÁTICO — sem pixels ou funções gráficas
function olModel(x, t = olP.t) {
  const k = olP.n * Math.PI / OL.L;
  const phase = olP.omega * t;
  return {
    y: 2 * Math.cos(k * x) * Math.cos(phase),
    slope: -2 * k * Math.sin(k * x) * Math.cos(phase),
    velocity: -2 * olP.omega * Math.cos(k * x) * Math.sin(phase)
  };
}

// 3. GERAÇÃO DOS OBJETOS — dados em coordenadas matemáticas
function olUpdateData() {
  if (olBasisDirty) {
    const k = olP.n * Math.PI / OL.L;
    olData = Array.from({ length: OL.samples + 1 }, (_, i) => {
      const x = OL.xmin + i * (OL.xmax - OL.xmin) / OL.samples;
      return { x, cos: Math.cos(k * x) };
    });
    olBasisDirty = false;
    olCurvesDirty = true;
  }
  if (!olCurvesDirty) return;
  const c = Math.cos(olP.omega * olP.t);
  for (const p of olData) p.y = 2 * p.cos * c;
  olCurvesDirty = false;
}

// 4. TRANSFORMAÇÃO DE COORDENADAS
// Escalas independentes: mesma escolha da janela do Desmos.
function olWindow() {
  return { xmin: olView.cx - 0.5 / olView.zoom, xmax: olView.cx + 0.5 / olView.zoom,
    ymin: olView.cy - 2 / olView.zoom, ymax: olView.cy + 2 / olView.zoom };
}
function olScreenX(x) {
  const v = olWindow();
  return olPlot.left + (x - v.xmin) * olPlot.w / (v.xmax - v.xmin);
}
function olScreenY(y) {
  const v = olWindow();
  return olPlot.top + (v.ymax - y) * olPlot.h / (v.ymax - v.ymin);
}
function olMathX(px) {
  const v = olWindow();
  return v.xmin + (px - olPlot.left) * (v.xmax - v.xmin) / olPlot.w;
}
function olMathY(py) {
  const v = olWindow();
  return v.ymax - (py - olPlot.top) * (v.ymax - v.ymin) / olPlot.h;
}
function olLayout() {
  olPlot = { left: 48, top: 18, w: width - 68, h: height - 56 };
}

// 5. ANIMAÇÃO — independente da taxa de quadros
function olAdvance(seconds) {
  if (!(seconds > 0)) return;
  const span = OL.tMax - OL.tMin;
  const next = olP.t + seconds * OL.baseRate * olP.speed;
  olP.t = next >= OL.tMax
    ? OL.tMin + ((next - OL.tMin) % span)
    : next;
  olCurvesDirty = true;
}
function olTick() {
  const now = performance.now();
  if (olPlaying && !document.hidden) olAdvance((now - olLastTime) / 1000);
  olLastTime = now;
}
function olSetPlaying(value) {
  if (olPlaying) olTick();
  olPlaying = value;
  olLastTime = performance.now();
  olUI.play.html(value ? 'Pausar' : 'Reproduzir');
  if (value) loop();
  else { noLoop(); redraw(); }
}
function olRefresh() {
  if (!olPlaying) redraw();
}

// 6. DESENHO
function setup() {
  pixelDensity(Math.min(window.devicePixelRatio || 1, 2));
  olBuildInterface();
  const size = olCanvasSize();
  const canvas = createCanvas(size.w, size.h).parent(olCanvasBox);
  canvas.elt.style.touchAction = 'none';
  canvas.elt.setAttribute('aria-label', 'Onda estacionária com extremidades livres na corda de 0 a 1');
  olLayout();
  olLastTime = performance.now();
  noLoop();
  document.addEventListener('visibilitychange', () => {
    olLastTime = performance.now(); // não acumula o tempo da aba oculta
  });
}
function draw() {
  if (olPlaying) olTick();
  olUpdateData();
  background(0);
  olDrawGrid();
  push();
  drawingContext.beginPath();
  drawingContext.rect(olPlot.left, olPlot.top, olPlot.w, olPlot.h);
  drawingContext.clip();
  olDrawAuxiliary();
  if (olLayers.y) {
    noFill(); stroke(olColors[0]); strokeWeight(2.5);
    beginShape();
    for (const p of olData) vertex(olScreenX(p.x), olScreenY(p.y));
    endShape();
  }
  olDrawProbe();
  pop();
  olSyncCamera();
  olSyncInterface();
}
function olDrawGrid() {
  const v = olWindow(), ink = 230;
  const grid = 45;
  const stepX = olNiceStep((v.xmax - v.xmin) / 10);
  const stepY = olNiceStep((v.ymax - v.ymin) / 8);
  textSize(12);
  for (let x = Math.ceil(v.xmin / stepX) * stepX; x <= v.xmax + stepX * 0.01; x += stepX) {
    const px = olScreenX(x);
    if (olLayers.grid) { stroke(grid); strokeWeight(1); line(px, olPlot.top, px, olPlot.top + olPlot.h); }
    if (olLayers.labels) { noStroke(); fill(ink); textAlign(CENTER, TOP); text(olFormatTick(x), px, olPlot.top + olPlot.h + 7); }
  }
  for (let y = Math.ceil(v.ymin / stepY) * stepY; y <= v.ymax + stepY * 0.01; y += stepY) {
    const py = olScreenY(y);
    if (olLayers.grid) { stroke(grid); strokeWeight(1); line(olPlot.left, py, olPlot.left + olPlot.w, py); }
    if (olLayers.labels) { noStroke(); fill(ink); textAlign(RIGHT, CENTER); text(olFormatTick(y), olPlot.left - 7, py); }
  }
  if (olLayers.axes) {
    stroke(ink); strokeWeight(1.4);
    if (v.xmin <= 0 && v.xmax >= 0) line(olScreenX(0), olPlot.top, olScreenX(0), olPlot.top + olPlot.h);
    if (v.ymin <= 0 && v.ymax >= 0) line(olPlot.left, olScreenY(0), olPlot.left + olPlot.w, olScreenY(0));
  }
  if (olLayers.labels) {
    noStroke(); fill(ink); textSize(15); textAlign(RIGHT, BOTTOM);
    text('x', olPlot.left + olPlot.w - 4, olPlot.top + olPlot.h - 4);
    textAlign(LEFT, TOP); text('y(x)', olPlot.left + 7, olPlot.top + 3);
  }
}
function olNiceStep(value) {
  const unit = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 5, 10].find(n => n * unit >= value) * unit;
}
function olFormatTick(x) { return Number(x.toFixed(3)).toString(); }
function olDrawAuxiliary() {
  const ink = 180;
  if (olLayers.envelope) {
    stroke(ink); strokeWeight(1); noFill(); drawingContext.setLineDash([5, 5]);
    for (const sign of [-1, 1]) {
      beginShape();
      for (const p of olData) vertex(olScreenX(p.x), olScreenY(sign * 2 * Math.abs(p.cos)));
      endShape();
    }
    drawingContext.setLineDash([]);
  }
  if (olLayers.guides) {
    for (let j = 0; j < olP.n; j++) {
      const px = olScreenX((j + 0.5) / olP.n);
      stroke(ink); strokeWeight(1); drawingContext.setLineDash([3, 5]);
      line(px, olScreenY(-2), px, olScreenY(2)); drawingContext.setLineDash([]);
      fill(ink); noStroke(); circle(px, olScreenY(0), 7);
    }
    for (let j = 0; j <= olP.n; j++) {
      const px = olScreenX(j / olP.n);
      noFill(); stroke(ink); strokeWeight(1.3);
      circle(px, olScreenY(2), 7); circle(px, olScreenY(-2), 7);
    }
  }
}

function olDrawProbe() {
  if (!olLayers.probe) return;
  const p = olModel(olSelection.x), index = 0;
  const px = olScreenX(olSelection.x), py = olScreenY(p[olSelection.curve]);
  stroke(220); strokeWeight(1); drawingContext.setLineDash([3, 4]);
  line(px, olPlot.top, px, olPlot.top + olPlot.h); drawingContext.setLineDash([]);
  fill(olColors[index]); stroke(255); strokeWeight(2); circle(px, py, 10);
}

// 7. INTERFACE E EVENTOS — controles no painel lateral
function olBuildInterface() {
  const style = createElement('style');
  style.html(`
    body { margin:0; background:#000; color:#fff; font-family:Arial,sans-serif; }
    .ol-root { max-width:1100px; margin:0 auto; padding:18px; box-sizing:border-box; }
    .ol-root h1 { text-align:center; font-size:clamp(21px,3vw,30px); }
    .ol-root p { line-height:1.5; }
    .ol-canvas canvas { display:block; }
    .ol-controls { display:grid; grid-template-columns:repeat(auto-fit,minmax(210px,1fr)); gap:14px; margin:18px 0; }
    .ol-control { padding:12px; border:1px solid #555; border-radius:8px; }
    .ol-control label { display:block; color:#fff; margin-bottom:8px; }
    .ol-control input { width:100%; accent-color:#ba9bff; }
    .ol-control input[type=checkbox] { width:auto; }
    .ol-root input[type=number], .ol-root select { box-sizing:border-box; background:#171717; color:#fff; border:1px solid #777; padding:7px; border-radius:4px; max-width:100%; }
    .ol-root fieldset { min-width:0; margin:16px 0; border:1px solid #555; border-radius:8px; }
    .ol-root legend { padding:0 8px; font-weight:bold; }
    .ol-root li { line-height:1.6; margin:8px 0; }
    .ol-status { min-height:1.4em; color:#ffdf75; }
    .ol-readouts { display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:10px; margin:10px 0; }
    .ol-card { border:1px solid #555; border-radius:6px; padding:10px; }
    .ol-canvas { overflow:hidden; border-radius:8px; }
    .ol-root a { color:#c5b3ff; }
    .ol-actions { display:flex; flex-wrap:wrap; gap:10px; }
    .ol-root button { color:#fff; background:#292929; border:1px solid #888; border-radius:6px; padding:10px 16px; cursor:pointer; }
    .ol-root button:focus-visible, .ol-root input:focus-visible { outline:2px solid #fff; outline-offset:3px; }
    .ol-results { margin-top:16px; padding:12px; border:1px solid #555; line-height:1.6; }
  `);
  olRoot = createDiv().class('ol-root');
  createElement('h1', 'Ondas estacionárias — extremidades livres').parent(olRoot);
  waveLayout(olRoot);
  createP('Onda estacionária em uma corda de comprimento l = 1, com inclinação nula nas duas extremidades.').class("intro").parent(waveNotes);
  olCanvasBox = waveHost.addClass('ol-canvas');
  const modelGroup = olGroup('Modelo matemático');
  const controls = createDiv().class('ol-controls').parent(modelGroup);
  const animationGroup = olGroup('Animação');
  waveSide.elt.prepend(animationGroup.elt);
  const animationControls = createDiv().class('ol-controls').parent(animationGroup);
  olSlider(controls, 'n', 'Modo n', 1, 10, olP.n, 1, value => {
    olP.n = value; olBasisDirty = true; olRefresh();
  });
  olSlider(controls, 'omega', 'Frequência angular w', 1, 5, olP.omega, 0.2, value => {
    if (olPlaying) olTick();
    olP.omega = value; olCurvesDirty = true; olRefresh();
  });
  olSlider(animationControls, 't', 'Parâmetro temporal t', 0, 20, olP.t, 0.05, value => {
    olSetPlaying(false);
    olP.t = value; olCurvesDirty = true; olRefresh();
  });
  olSlider(animationControls, 'speed', 'Velocidade de reprodução', 0.5, 2, olP.speed, 0.1, value => {
    if (olPlaying) olTick();
    olP.speed = value; olRefresh();
  });
  const actions = createDiv().class('ol-actions').parent(animationGroup);
  olUI.play = createButton('Reproduzir').parent(actions);
  olUI.play.mousePressed(() => olSetPlaying(!olPlaying));
  createButton('Reiniciar em t = 0').parent(actions).mousePressed(() => {
    olP.t = 0; olLastTime = performance.now();
    olCurvesDirty = true; olRefresh();
  });
  olBuildExtraControls();
  olUI.status = createDiv().class('ol-status').parent(olRoot);
  olUI.status.attribute('role', 'status');
  createElement('h2', 'Parâmetros e resultados').parent(olRoot);
  olUI.results = createDiv().class('ol-results').parent(olRoot);
  olBuildExplanation();
  createP('As unidades físicas não foram especificadas no Desmos. A reprodução 1× avança 1,75 unidades de t por segundo (percurso de 20 unidades em aproximadamente 11,4286 s); o ciclo retorna de 20 para 0 e pode apresentar um salto.').parent(olRoot);
}
function olSlider(parent, key, title, min, max, initial, step, handler) {
  const box = createDiv().class('ol-control').parent(parent);
  const label = createElement('label').parent(box);
  const slider = createSlider(min, max, initial, step).parent(box);
  const id = `ol-${key}`;
  slider.id(id); label.attribute('for', id);
  const input = createInput(String(initial), 'number').parent(box);
  input.attribute('min', min); input.attribute('max', max); input.attribute('step', step);
  input.attribute('aria-label', title);
  olUI[key] = { slider, input, label, title, min, max, step };
  slider.input(() => { const v = Number(slider.value()); input.value(v); handler(v); olMessage(''); });
  input.changed(() => {
    const v = Number(input.value()), steps = (v - min) / step;
    if (input.value().trim() === '' || !Number.isFinite(v) || v < min || v > max || Math.abs(steps - Math.round(steps)) > 1e-6) {
      olMessage(`${title}: use um valor de ${min} a ${max}, em passos de ${step}.`); return;
    }
    slider.value(v); handler(v); olMessage('');
  });
}
function olSyncInterface() {
  for (const key of ['n', 'omega', 't', 'speed']) {
    const item = olUI[key], digits = key === 'n' ? 0 : key === 't' ? 2 : 1;
    item.label.html(`${item.title}: ${olP[key].toFixed(digits)}${key === 'speed' ? '×' : ''} (${item.min}–${item.max}; passo ${item.step})`);
    if (key === 't') {
      item.slider.value(olP.t);
      if (document.activeElement !== item.input.elt) item.input.value(olP.t.toFixed(2));
    }
  }
  const k = olP.n * Math.PI / OL.L, p = olModel(olSelection.x);
  const R = 2 * Math.abs(Math.cos(k * olSelection.x));
  const residual = Math.max(Math.abs(olModel(0).slope), Math.abs(olModel(1).slope));
  const nodes = Array.from({ length: olP.n }, (_, j) => ((j + 0.5) / olP.n).toFixed(3)).join('; ');
  const antinodes = Array.from({ length: olP.n + 1 }, (_, j) => (j / olP.n).toFixed(3)).join('; ');
  olUI.results.html(`<div class="ol-readouts">
    <div class="ol-card">Comprimento l = 1<br>Modo n = ${olP.n}<br>Amplitude local máxima = 2</div>
    <div class="ol-card">k = ${k.toFixed(5)}<br>λ = ${(2 / olP.n).toFixed(5)}<br>w = ${olP.omega.toFixed(1)}</div>
    <div class="ol-card">T = ${(2 * Math.PI / olP.omega).toFixed(5)}<br>c = ${(olP.omega / k).toFixed(5)}<br>${olPlaying ? 'Reproduzindo' : 'Pausado'} · ${olP.speed.toFixed(1)}×</div>
    </div><b>${olP.n} nós:</b> ${nodes}<br><b>${olP.n + 1} ventres:</b> ${antinodes}<br>
    <b>Extremidades livres:</b> inclinações nulas ${residual < 1e-10 ? 'verificadas' : 'não verificadas'} (resíduo ≤ ${residual.toExponential(2)}).<br>
    y(0,t) = ${olModel(0).y.toFixed(5)} · y(1,t) = ${olModel(1).y.toFixed(5)}.
    ${olLayers.probe ? `<hr><b>Ponto selecionado na onda estacionária</b><br>x = ${olSelection.x.toFixed(5)} · y = ${p.y.toFixed(5)}<br>
    ∂y/∂x = ${p.slope.toFixed(5)} · ∂y/∂t = ${p.velocity.toFixed(5)}<br>
    Amplitude local R(x) = ${R.toFixed(5)} · ${R < 1e-10 ? 'nó permanente' : Math.abs(R - 2) < 1e-10 ? 'ventre' : 'posição intermediária'}<br>|y| ≤ R: ${Math.abs(p.y) <= R + 1e-12 ? 'satisfeito' : 'verifique'}` : ''}
    <hr>Valores em unidades não especificadas. Se x e y forem medidos em metros e t em segundos, k é dado em rad/m, w em rad/s, c em m/s e ∂y/∂x é adimensional.`);
}

function olCanvasSize() {
  const w = Math.max(240, Math.floor(olCanvasBox.elt.getBoundingClientRect().width));
  return { w, h: Math.round(Math.max(280, Math.min(520, w * 0.52))) };
}
function windowResized() {
  const size = olCanvasSize();
  resizeCanvas(size.w, size.h, true);
  olLayout(); olRefresh(); // não refaz os dados matemáticos
}

// 8. EXPLORAÇÃO: CÂMERA, CAMADAS, CORES E SELEÇÃO
function olGroup(title) {
  const group = createElement('fieldset').parent(waveSide);
  createElement('legend', title).parent(group); return group;
}
function olMessage(text) { if (olUI.status) olUI.status.html(text); }
function olCurveName(key) { return 'onda estacionária'; }
function olBuildExtraControls() {
  const view = olGroup('Visualização — não altera o modelo');
  const viewControls = createDiv().class('ol-controls').parent(view);
  olSlider(viewControls, 'zoom', 'Zoom', 0.5, 8, 1, 0.1, v => { olView.zoom = v; olRefresh(); });
  olSlider(viewControls, 'cx', 'Centro horizontal', 0, 1, 0.5, 0.01, v => { olView.cx = v; olRefresh(); });
  olSlider(viewControls, 'cy', 'Centro vertical', -3, 3, 0, 0.1, v => { olView.cy = v; olRefresh(); });
  createButton('Centralizar').parent(view).mousePressed(() => { olView.zoom = 1; olView.cx = 0.5; olView.cy = 0; olSyncCamera(); olRefresh(); });
  createP('Arraste no canvas para deslocar. Use a roda do mouse para zoom. Clique perto de uma curva para inspecioná-la. A corda permanece em 0 ≤ x ≤ 1.').parent(waveNotes);
  const layers = olGroup('Camadas'); olUI.layers = {};
  const names = { y: 'Onda estacionária', grid: 'Grade', axes: 'Eixos', labels: 'Rótulos', guides: 'Nós e ventres', envelope: 'Envoltórias ±R(x)', probe: 'Ponto selecionado' };
  for (const [key, name] of Object.entries(names)) {
    const check = createCheckbox(name, olLayers[key]).parent(layers);
    check.style('display', 'inline-block'); check.style('margin', '7px 12px 7px 0');
    check.changed(() => { olLayers[key] = check.checked(); olRefresh(); }); olUI.layers[key] = check;
  }
  const colorGroup = olGroup('Cores');
  olUI.palette = createSelect().parent(colorGroup);
  for (const name of ['Desmos', 'Bauhaus', 'Personalizada']) olUI.palette.option(name);
  olUI.palette.attribute('aria-label', 'Paleta de cores');
  olUI.pickers = [];
  ['y'].forEach((key, i) => {
    const box = createDiv().parent(colorGroup).style('display', 'inline-block').style('margin', '10px');
    createSpan(olCurveName(key) + ' ').parent(box);
    const picker = createColorPicker(olColors[i]).parent(box);
    picker.attribute('aria-label', 'Cor da ' + olCurveName(key));
    picker.input(() => { olColors[i] = picker.value(); olUI.palette.value('Personalizada'); olRefresh(); }); olUI.pickers.push(picker);
  });
  olUI.palette.changed(() => {
    if (olUI.palette.value() === 'Personalizada') return;
    olColors = olUI.palette.value() === 'Bauhaus' ? ['#d63132'] : [...OL.colors];
    olUI.pickers.forEach((p, i) => p.value(olColors[i])); olRefresh();
  });
  const inspect = olGroup('Inspeção de pontos');
  createP('Selecione uma posição na onda estacionária ou clique perto da curva.').parent(waveNotes);
  olUI.x = createInput('0.5', 'number').parent(inspect);
  olUI.x.attribute('min', 0); olUI.x.attribute('max', 1); olUI.x.attribute('step', 'any'); olUI.x.attribute('aria-label', 'Posição x, de 0 a 1');
  olUI.x.changed(() => {
    const x = Number(olUI.x.value());
    if (olUI.x.value().trim() === '' || !Number.isFinite(x) || x < 0 || x > 1) { olMessage('A posição x deve estar entre 0 e 1.'); return; }
    olSelection.x = x; olMessage(''); olEnableProbe();
  });
  createButton('Primeiro nó').parent(inspect).mousePressed(() => {
    olSelection.x = 1 / (2 * olP.n); olSyncSelection(); olEnableProbe();
  });
  createButton('Primeiro ventre interno').parent(inspect).mousePressed(() => {
    if (olP.n === 1) { olMessage('O modo 1 tem ventres somente nas extremidades.'); return; }
    olSelection.x = 1 / olP.n; olSyncSelection(); olEnableProbe();
  });
  createButton('Extremidade esquerda').parent(inspect).mousePressed(() => {
    olSelection.x = 0; olSyncSelection(); olEnableProbe();
  });
  createButton('Extremidade direita').parent(inspect).mousePressed(() => {
    olSelection.x = 1; olSyncSelection(); olEnableProbe();
  });
  const files = olGroup('Configuração e exportação');
  createButton('Restaurar configuração inicial').parent(files).mousePressed(olRestore);
  createButton('Exportar PNG').parent(files).mousePressed(() => saveCanvas('ondas-estacionarias', 'png'));
  if (location.hostname.endsWith('.chatgpt.site')) createA('./sketch.js', 'Baixar sketch.js').parent(files).attribute('download', 'sketch.js').style('margin-left', '16px');
}
function olEnableProbe() { olLayers.probe = true; olUI.layers.probe.checked(true); olRefresh(); }
function olSyncSelection() { olUI.x.value(olSelection.x.toFixed(6)); olMessage(''); }
function olSyncCamera() {
  for (const key of ['zoom', 'cx', 'cy']) {
    const c = olUI[key]; c.slider.value(olView[key]); if (document.activeElement !== c.input.elt) c.input.value(olView[key].toFixed(3)); c.label.html(`${c.title}: ${olView[key].toFixed(2)} (${c.min}–${c.max})`);
  }
}
function olRestore() {
  olSetPlaying(false); olP = { ...OL.initial };
  olView = { zoom: 1, cx: 0.5, cy: 0 }; olColors = [...OL.colors];
  olLayers = { y: true, grid: true, axes: true, labels: true, guides: false, envelope: false, probe: false };
  olSelection = { x: 0.5, curve: 'y' }; olBasisDirty = true; olCurvesDirty = true;
  for (const key of ['n', 'omega', 't', 'speed']) { olUI[key].slider.value(olP[key]); olUI[key].input.value(olP[key]); }
  for (const key of Object.keys(olLayers)) olUI.layers[key].checked(olLayers[key]);
  olUI.palette.value('Desmos'); olUI.pickers.forEach((p, i) => p.value(olColors[i]));
  olSyncCamera(); olSyncSelection(); olRefresh();
}
function olClamp(value, min, max) { return Math.min(max, Math.max(min, value)); }
function olInside(px, py) { return px >= olPlot.left && px <= olPlot.left + olPlot.w && py >= olPlot.top && py <= olPlot.top + olPlot.h; }
function mousePressed() {
  if (!olInside(mouseX, mouseY)) return;
  olDrag = { x: mouseX, y: mouseY, cx: olView.cx, cy: olView.cy, moved: false };
}
function mouseDragged() {
  if (!olDrag) return;
  const dx = mouseX - olDrag.x, dy = mouseY - olDrag.y;
  if (Math.hypot(dx, dy) < 4 && !olDrag.moved) return;
  olDrag.moved = true;
  olView.cx = olClamp(olDrag.cx - dx / olPlot.w / olView.zoom, 0, 1);
  olView.cy = olClamp(olDrag.cy + dy * 4 / olPlot.h / olView.zoom, -3, 3);
  olSyncCamera(); olRefresh(); return false;
}
function mouseReleased() {
  if (!olDrag) return;
  if (!olDrag.moved && olInside(mouseX, mouseY)) {
    const x = olMathX(mouseX);
    if (x >= 0 && x <= 1) {
      const p = olModel(x); let best = null, distance = 22;
      for (const key of ['y']) {
        if (!olLayers[key]) continue;
        const d = Math.abs(olScreenY(p[key]) - mouseY);
        if (d < distance) { distance = d; best = key; }
      }
      if (best) { olSelection = { x, curve: best }; olSyncSelection(); olEnableProbe(); }
    }
  }
  olDrag = null;
}
function mouseWheel(event) {
  if (!olInside(mouseX, mouseY)) return;
  const x = olMathX(mouseX), y = olMathY(mouseY);
  olView.zoom = olClamp(olView.zoom * Math.exp(-event.delta * 0.001), 0.5, 8);
  olView.cx = olClamp(x - ((mouseX - olPlot.left) / olPlot.w - 0.5) / olView.zoom, 0, 1);
  olView.cy = olClamp(y + ((mouseY - olPlot.top) / olPlot.h - 0.5) * 4 / olView.zoom, -3, 3);
  olSyncCamera(); olRefresh(); return false;
}
function olBuildExplanation() {
  createElement('h2', 'Modelo matemático').parent(olRoot);
  createP('y(x,t) = 2 cos(kx) cos(wt), com k = nπ/l e l = 1, no domínio 0 ≤ x ≤ 1. R(x) = 2|cos(nπx)| é a amplitude local.').parent(olRoot);
  createP('Extremidades livres: ∂y/∂x = 0 em x = 0 e x = 1. A condição é de inclinação nula, e permite deslocamento não nulo. As duas extremidades são ventres. Nós: xⱼ = (j + 1/2)/n, j = 0,…,n−1; ventres: xⱼ = j/n, j = 0,…,n.').parent(olRoot);
  createP('λ = 2/n, T = 2π/w e c = w/(nπ). A derivada ∂y/∂t representa a velocidade transversal local; c é a magnitude da velocidade de fase das ondas contrapropagantes que podem gerar esta onda estacionária. Essas componentes não estão desenhadas no original.').parent(olRoot);
  createP('O controle w é independente de n, preservando o Desmos. Para uma mesma corda com tensão e densidade fixas, c deve ser constante e wₙ = nπc. Os modos oscilatórios começam em n = 1; o modo uniforme de frequência zero de uma corda livre não está incluído.').parent(olRoot);
  createElement('h2', 'Sugestões de exploração').parent(olRoot);
  const list = createElement('ol').parent(olRoot);
  const activities = [
    'Nós e ventres: ative as guias e compare n = 1, 4 e 10. Conte n nós e n + 1 ventres. Investigue λ = 2/n e a separação 1/(2n) entre um nó e um ventre adjacente.',
    'Extremidades livres: use os botões de seleção em x = 0 e x = 1; reproduza. Observe deslocamentos variáveis e inclinação sempre nula. Compare modos pares e ímpares: y(1,t) = (−1)ⁿ y(0,t).',
    'Nó e ventre: selecione o primeiro nó e uma extremidade, com Envoltórias ativadas. Compare R = 0 e R = 2. Quando toda a corda passa pelo equilíbrio, pontos de amplitude não nula continuam sendo ventres ou posições intermediárias.',
    'Período temporal: mantenha n fixo e compare w = 1 e w = 2. O período físico T = 2π/w cai pela metade e os nós não mudam. Depois altere somente a velocidade de reprodução: T calculado não muda, apenas o tempo real de apresentação.',
    'Uma mesma corda física: compare (n,w) = (1,1), (2,2) e (3,3). Verifique c = 1/π. Em seguida mantenha w fixo ao alterar n e observe a mudança de c; esse procedimento não conserva simultaneamente a tensão e a densidade linear.'
  ];
  activities.forEach(text => createElement('li', text).parent(list));
}

// Disposição da visualização e dos controles
let waveHost, waveSide, waveNotes;
function waveLayout(root) {
  createElement('style', `
    .ol-root *{box-sizing:border-box}
    html{scrollbar-gutter:stable}
    .ol-root{box-sizing:border-box;max-width:1640px;margin:auto;padding:24px;background:#000;overflow-wrap:anywhere}
    .ol-root h1{margin:0 0 22px;font:normal clamp(26px,3vw,40px)/1.2 Georgia,serif}
    .ol-root .work{display:grid;grid-template-columns:minmax(0,1fr) 350px;align-items:start;gap:20px;margin-bottom:18px}
    .ol-root .visual{min-width:0;position:sticky;top:16px;background:#000;box-shadow:0 0 0 1px #455668;border-radius:7px;overflow:hidden}
    .ol-root .visual canvas{display:block;max-width:100%;border:0;touch-action:none}
    .ol-root .side{contain:size;align-self:stretch;min-height:340px;min-width:0;max-height:min(750px,calc(100dvh - 48px));overflow-y:auto;scrollbar-gutter:stable;padding:4px 7px 4px 3px;scrollbar-color:#607b92 #101823}
    .ol-root .side fieldset,.ol-root .side section{min-width:0;margin:0 0 12px;padding:14px;background:#151e2a;border:1px solid #384b60;border-radius:7px}
    .ol-root .side h2,.ol-root .side legend{font:bold 17px/1.3 Arial,sans-serif;color:#f2f6fa}
    .ol-root .side input,.ol-root .side select,.ol-root .side button{max-width:100%;min-width:0}
    .ol-root .side input[type=number]{flex-shrink:0}
    .ol-root .side .groups{display:block;margin:0}
    .ol-root .side .buttons{margin-bottom:4px}
    .ol-root .side button,.ol-root .side select,.ol-root .side input[type=number]{background:#09111b;border-color:#506579}
    .ol-root .side button:hover{background:#30475e}
    .ol-root .side :focus-visible{outline:2px solid #ffd35e;outline-offset:2px}
    .ol-root .notes{line-height:1.55;color:#cedbe7;margin-top:14px}
    .ol-root .notes p,.ol-root .notes small{display:block;margin:6px 0;font-size:15px;color:inherit}
    .ol-root .notes .intro{text-align:left;margin:0 0 10px;font-size:17px}
    @media(max-width:800px){
      .ol-root{padding:16px 12px}
      .ol-root .work{grid-template-columns:minmax(0,1fr);gap:14px}
      .ol-root .visual{position:static}
      .ol-root .side{contain:none;min-height:0;max-height:none;overflow:visible;padding:0}
    }
  `);
  const work=createDiv().class('work').parent(root);
  waveHost=createDiv().class('visual').parent(work);
  waveSide=createElement('aside').class('side').attribute('aria-label','Controles do explorador').parent(work);
  waveNotes=createDiv().class('notes').parent(root);
}
