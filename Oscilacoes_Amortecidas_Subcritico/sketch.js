// OSCILAÇÕES HARMÔNICAS AMORTECIDAS — EXPLORADOR SUBCRÍTICO
// Sketch único, modo global. Dependência: somente p5.js.
// Original: https://www.desmos.com/calculator/l7tncbwawy?lang=pt-BR

// 1. CONSTANTES E PARÂMETROS
const OA_INITIAL = { m: 0.7, k: 7, b: 0.45, A: 6 };
const OA_VIEW = { xmin: -1.9746999692921072, xmax: 29.030500778377746,
  ymin: -6.328277258559162, ymax: 8.958014231240405 };
const OA_PALETTES = { Oceano: ['#59acb2','#be81a9'] };
const OA_MAX_SAMPLES = 20000;
let oa = { ...OA_INITIAL }, oaDerived, oaData = [], oaBuilds = 0;
let oaTime = 0, oaEnd = OA_VIEW.xmax, oaSpeed = 1, oaPlaying = false, oaRepeat = false;
let oaLast = 0, oaPanelLast = -Infinity, oaResolution = false;
let oaCamera = { zoom: 1, dx: 0, dy: 0, fit: false };
let oaLayers = { curve: true, envelopes: true, axes: true, grid: false, labels: true, cursor: false };
let oaColors = [...OA_PALETTES.Oceano], oaTheme = 'Fundo preto';
let oaSelected = null, oaDrag = null;
let oaRoot, oaCanvas, oaMessage, oaPanel, oaPlayButton, oaBRange;
let oaInputs = {}, oaSliders = {}, oaChecks = {};
let oaTimeSlider, oaTimeInput, oaEndInput, oaSpeedInput, oaRepeatInput;
let oaZoomInput, oaZoomLabel, oaFitInput;

// 2. MODELO MATEMÁTICO — SI adotado como convenção didática
function oaModel(p) {
  const w0 = Math.sqrt(p.k / p.m), gamma = p.b / (2 * p.m);
  const bc = 2 * p.m * w0, zeta = p.b / bc;
  const w = w0 * Math.sqrt((1 - zeta) * (1 + zeta));
  return { w0, gamma, bc, zeta, w, T: 2 * Math.PI / w, tau: 1 / gamma };
}
// Extensão contínua em t = 0 usada apenas para mostrar as condições iniciais.
function oaState(t, p = oa, d = oaDerived) {
  const envelope = p.A * Math.exp(-d.gamma * t);
  const c = Math.cos(d.w * t), s = Math.sin(d.w * t);
  return { t, y: envelope * c, upper: envelope, lower: -envelope,
    v: envelope * (-d.gamma * c - d.w * s),
    a: envelope * ((d.gamma ** 2 - d.w ** 2) * c + 2 * d.gamma * d.w * s) };
}
function oaAt(t, p = oa, d = oaDerived) { return t > 0 ? oaState(t, p, d) : null; }
function oaBSliderMax(p) {
  return Math.floor((2 * Math.sqrt(p.m * p.k) * (1 - 1e-12)) / 0.05) * 0.05;
}
function oaAdvance(t, seconds, speed, end, repeat) {
  const next = t + seconds * speed;
  if (next < end) return { t: next, finished: false };
  return repeat ? { t: next % end, finished: false } : { t: end, finished: true };
}

// 3. GERAÇÃO DOS OBJETOS — cache apenas do modelo e do intervalo exibido
function oaBuild() {
  oaDerived = oaModel(oa);
  const requested = Math.max(1400, Math.ceil(160 * oaDerived.w * oaEnd / (2 * Math.PI)));
  const n = Math.min(OA_MAX_SAMPLES, requested);
  oaResolution = requested > OA_MAX_SAMPLES;
  oaData = [];
  const epsilon = Math.min(1e-8, oaEnd / 10000);
  for (let i = 0; i <= n; i++) oaData.push(oaAt(epsilon + (oaEnd - epsilon) * i / n));
  oaBuilds++;
}

// 4. TRANSFORMAÇÕES E CÂMERA — independentes do modelo
function oaPlot() { return { l: 24, r: width - 24, t: 24, b: height - 30 }; }
function oaBounds() {
  const ymin = oaCamera.fit ? -1.12 * oa.A : OA_VIEW.ymin;
  const ymax = oaCamera.fit ? 1.12 * oa.A : OA_VIEW.ymax;
  const cx = (OA_VIEW.xmin + OA_VIEW.xmax) / 2 + oaCamera.dx;
  const cy = (ymin + ymax) / 2 + oaCamera.dy;
  const hx = (OA_VIEW.xmax - OA_VIEW.xmin) / (2 * oaCamera.zoom);
  const hy = (ymax - ymin) / (2 * oaCamera.zoom);
  return { xmin: cx - hx, xmax: cx + hx, ymin: cy - hy, ymax: cy + hy };
}
function oaX(t) {
  const p = oaPlot(), b = oaBounds();
  return p.l + (t - b.xmin) / (b.xmax - b.xmin) * (p.r - p.l);
}
function oaY(y) {
  const p = oaPlot(), b = oaBounds();
  return p.b - (y - b.ymin) / (b.ymax - b.ymin) * (p.b - p.t);
}
function oaWorld(x, y) {
  const p = oaPlot(), b = oaBounds();
  return { x: b.xmin + (x - p.l) / (p.r - p.l) * (b.xmax - b.xmin),
    y: b.ymin + (p.b - y) / (p.b - p.t) * (b.ymax - b.ymin) };
}
function oaSetZoom(value, anchor) {
  const before = anchor ? oaWorld(anchor.x, anchor.y) : null;
  oaCamera.zoom = Math.max(0.5, Math.min(8, value));
  if (anchor) {
    const after = oaWorld(anchor.x, anchor.y);
    oaCamera.dx += before.x - after.x; oaCamera.dy += before.y - after.y;
  }
  oaZoomInput.value(oaCamera.zoom); oaZoomLabel.html(oaCamera.zoom.toFixed(2) + '×');
  oaRefresh();
}
function oaCenter() { oaCamera.dx = 0; oaCamera.dy = 0; oaSetZoom(1); }

// 5. ANIMAÇÃO OPCIONAL — o original Desmos é estático
// Em 1×, um segundo real corresponde a um segundo do modelo.
// O padrão é parar no final. Repetição é uma escolha de apresentação.
function oaPlay(on) {
  if (on && oaTime >= oaEnd) oaTime = 0;
  oaPlaying = on; oaLast = performance.now(); oaPanelLast = -Infinity;
  if (on) { oaLayers.cursor = true; oaChecks.cursor.checked(true); }
  oaPlayButton.html(on ? 'Pausar' : 'Reproduzir cursor');
  if (on) loop(); else { noLoop(); redraw(); }
}
function oaSetTime(value) {
  if (!Number.isFinite(value) || value < 0 || value > oaEnd) {
    oaMessage.html('Tempo inválido: use 0 ≤ t ≤ ' + oaEnd.toFixed(4) + ' s.');
    oaTimeInput.value(oaTime); return;
  }
  oaPlay(false); oaTime = value; oaSelected = null;
  oaLayers.cursor = true; oaChecks.cursor.checked(true);
  oaLast = performance.now(); oaMessage.html(''); oaRefresh();
}
function oaRestart() { oaTime = 0; oaLast = performance.now(); oaSelected = null; oaRefresh(); }
function oaTick() {
  const now = performance.now();
  if (oaPlaying && !document.hidden) {
    const next = oaAdvance(oaTime, Math.max(0, now - oaLast) / 1000, oaSpeed, oaEnd, oaRepeat);
    oaTime = next.t;
    if (next.finished) {
      oaPlaying = false; oaPlayButton.html('Reproduzir cursor'); noLoop();
    }
  }
  oaLast = now;
}
function oaRefresh() { oaPanelLast = -Infinity; if (!oaPlaying) redraw(); }

// 6. DESENHO E INICIALIZAÇÃO
function setup() {
  pixelDensity(1); document.body.style.backgroundColor = '#000000';
  oaRoot = createDiv().attribute('id', 'oa-explorer');
  oaRoot.style('max-width', '1180px').style('margin', '22px auto')
    .style('font-family', 'Arial, sans-serif').style('color', '#ffffff');
  createElement('style', `
    #oa-explorer * {box-sizing:border-box}
    #oa-explorer h1 {font-size:clamp(24px,4vw,36px);text-align:center;margin:0 0 10px;color:white}
    #oa-explorer h2 {font-size:18px;margin:0 0 14px;color:white}
    #oa-explorer p,#oa-explorer li {line-height:1.65}
    #oa-explorer label {color:white;line-height:1.6}
    #oa-explorer input,#oa-explorer select,#oa-explorer button {font:inherit;color:white}
    #oa-explorer input[type=number],#oa-explorer select,#oa-explorer button {
      background:#181818;border:1px solid #777;border-radius:6px;padding:7px 10px}
    #oa-explorer button {cursor:pointer;margin:4px 6px 4px 0}
    #oa-explorer button:hover {background:#303030}
    #oa-explorer input[type=range],#oa-explorer input[type=checkbox] {accent-color:white}
    #oa-explorer input[type=color] {padding:0;width:46px;height:28px;border:0;vertical-align:middle}
    #oa-explorer :focus-visible {outline:2px solid white;outline-offset:3px}
    #oa-explorer table {border-collapse:collapse;width:100%;font-size:14px}
    #oa-explorer th,#oa-explorer td {padding:9px 7px;border-bottom:1px solid #444;text-align:left}
    #oa-explorer li {margin-bottom:12px}
    #oa-explorer a {color:white}
    @media(max-width:420px){#oa-explorer th,#oa-explorer td{font-size:12px;padding:7px 3px}}
  `).parent(oaRoot);
  createElement('h1', 'Oscilações Harmônicas Amortecidas').parent(oaRoot);
  createElement('p', 'Regime subcrítico · Explore a oscilação, suas envoltórias e o decaimento da amplitude.')
    .parent(oaRoot).style('text-align', 'center').style('margin', '0 8px 20px');
  oaCreateUI();
  oaCanvas = createCanvas(oaWidth(), oaHeight());
  oaCanvas.parent(oceanHost).style('display', 'block').style('width', '100%')
    .style('border', '1px solid #777').style('touch-action', 'none');
  oaBuild(); oaSync(); oaBindPointer(); noLoop();
  document.addEventListener('visibilitychange', () => { oaLast = performance.now(); });
}
function oaGridStep(span) {
  const raw = span / 9, base = 10 ** Math.floor(Math.log10(raw)), r = raw / base;
  return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 5 ? 5 : 10) * base;
}
function draw() {
  oaTick();
  const dark = oaTheme === 'Fundo preto';
  background(dark ? '#000000' : '#ffffff');
  const p = oaPlot(), b = oaBounds(), s = oaState(oaTime);
  const axisColor = dark ? '#cccccc' : '#171717';
  drawingContext.save(); drawingContext.beginPath();
  drawingContext.rect(p.l, p.t, p.r - p.l, p.b - p.t); drawingContext.clip();
  if (oaLayers.grid) {
    stroke(dark ? '#252525' : '#e6e9ed'); strokeWeight(1);
    const sx = oaGridStep(b.xmax - b.xmin), sy = oaGridStep(b.ymax - b.ymin);
    for (let x = Math.ceil(b.xmin / sx) * sx; x <= b.xmax; x += sx) line(oaX(x), p.t, oaX(x), p.b);
    for (let y = Math.ceil(b.ymin / sy) * sy; y <= b.ymax; y += sy) line(p.l, oaY(y), p.r, oaY(y));
  }
  if (oaLayers.axes) {
    stroke(axisColor); strokeWeight(1.3); line(p.l, oaY(0), p.r, oaY(0)); line(oaX(0), p.t, oaX(0), p.b);
  }
  noFill(); drawingContext.setLineDash([]);
  if (oaLayers.curve) {
    stroke(oaColors[0]); strokeWeight(2.5); beginShape();
    oaData.forEach(q => vertex(oaX(q.t), oaY(q.y))); endShape();
  }
  if (oaLayers.envelopes) {
    drawingContext.lineCap = 'round'; drawingContext.setLineDash([1, 5]);
    stroke(oaColors[1]); strokeWeight(1);
    ['upper', 'lower'].forEach(key => {
      beginShape(); oaData.forEach(q => vertex(oaX(q.t), oaY(q[key]))); endShape();
    });
  }
  drawingContext.setLineDash([]);
  if (oaLayers.cursor) {
    stroke(dark ? '#666666' : '#aab2be'); strokeWeight(1);
    drawingContext.setLineDash([4, 5]); line(oaX(oaTime), p.t, oaX(oaTime), p.b);
    drawingContext.setLineDash([]);
    [s.y, s.upper, s.lower].forEach((y, k) => {
      if (!(k === 0 ? oaLayers.curve : oaLayers.envelopes)) return;
      stroke(k === 0 ? oaColors[0] : oaColors[1]); strokeWeight(2);
      if (oaTime === 0) noFill(); else fill(k === 0 ? oaColors[0] : oaColors[1]);
      circle(oaX(oaTime), oaY(y), k === 0 ? 13 : 9);
      if (oaSelected === k) { noFill(); stroke(axisColor); circle(oaX(oaTime), oaY(y), 24); }
    });
  }
  drawingContext.restore();
  if (oaLayers.axes && oaLayers.labels) {
    noStroke(); fill(axisColor); textSize(15); textAlign(LEFT, CENTER);
    text('y(t)', Math.max(p.l, Math.min(p.r - 40, oaX(0) + 10)), p.t - 10);
    textAlign(RIGHT, CENTER); text('t', p.r - 4, Math.max(p.t + 10, Math.min(p.b - 10, oaY(0) + 18)));
  }
  if (oaLayers.cursor && oaLayers.labels && oaX(oaTime) >= p.l && oaX(oaTime) <= p.r) {
    noStroke(); fill(axisColor); textSize(12); textAlign(CENTER, CENTER);
    text('t = ' + oaTime.toFixed(2) + ' s', Math.max(p.l + 46, Math.min(p.r - 46, oaX(oaTime))), p.b + 15);
  }
  oaUpdatePanel(s);
}

// 7. INTERFACE E EVENTOS — ferramentas agrupadas abaixo do canvas
function oaGroup(parent, title) {
  const g = createDiv().parent(parent).style('flex', '1 1 320px').style('min-width', '0')
    .style('padding', '18px').style('background', '#111111')
    .style('border', '1px solid #333333').style('border-radius', '8px');
  createElement('h2', title).parent(g); return g;
}
function oaButton(parent, title, action) {
  const b = createButton(title).parent(parent); b.mousePressed(action); return b;
}
let oceanHost;
function oaCreateUI() {
  const groups = createDiv().parent(oaRoot).style('display', 'flex').style('flex-wrap', 'wrap')
    .style('gap', '12px').style('margin-top', '14px');
  oceanHost = createDiv().parent(oaRoot);
  oceanLayout(oaRoot.elt,oceanHost.elt,groups.elt);
  const model = oaGroup(groups, 'Parâmetros físicos');
  oaField(model, 'm', 'Massa m (kg)', 0.1, 1, 0.1);
  oaField(model, 'k', 'Constante elástica k (N/m)', 0.5, null, 0.5);
  oaField(model, 'b', 'Amortecimento b (kg/s)', 0.05, oaBSliderMax(oa), 0.05);
  oaField(model, 'A', 'Amplitude A (m)', 1, null, 1);
  const playback = oaGroup(groups, 'Cursor e reprodução opcional');
  createElement('label', 'Tempo do cursor t (s)').parent(playback).attribute('for', 'oa-time');
  oaTimeSlider = createInput('0', 'range').parent(playback).attribute('id', 'oa-time')
    .attribute('min', 0).attribute('max', oaEnd).attribute('step', 'any').style('width', '68%');
  oaTimeInput = createInput('0', 'number').parent(playback).attribute('min', 0)
    .attribute('max', oaEnd).attribute('step', 'any').attribute('aria-label', 'Tempo do cursor em segundos')
    .style('width', '29%');
  oaTimeSlider.input(() => oaSetTime(Number(oaTimeSlider.value())));
  oaTimeInput.changed(() => oaSetTime(oaReadNumber(oaTimeInput)));
  const endRow = createDiv().parent(playback).style('margin-top', '12px');
  createElement('label', 'Intervalo exibido até t_f (s) ').parent(endRow).attribute('for', 'oa-end');
  oaEndInput = createInput(String(oaEnd), 'number').parent(endRow).attribute('id', 'oa-end')
    .attribute('min', 0.1).attribute('step', 'any').style('width', '115px');
  oaEndInput.changed(() => oaSetEnd(oaReadNumber(oaEndInput)));
  const speedRow = createDiv().parent(playback).style('margin-top', '12px');
  createElement('label', 'Velocidade 0,1× a 4× ').parent(speedRow).attribute('for', 'oa-speed');
  oaSpeedInput = createInput('1', 'number').parent(speedRow).attribute('id', 'oa-speed')
    .attribute('min', 0.1).attribute('max', 4).attribute('step', 0.1).style('width', '85px');
  oaSpeedInput.changed(() => {
    const v = oaReadNumber(oaSpeedInput);
    if (!Number.isFinite(v) || v < 0.1 || v > 4 || Math.abs(v * 10 - Math.round(v * 10)) > 1e-7) {
      oaMessage.html('Velocidade inválida: use 0,1× a 4×, em passos de 0,1.'); oaSpeedInput.value(oaSpeed); return;
    }
    oaSpeed = v; oaLast = performance.now(); oaMessage.html(''); oaRefresh();
  });
  oaRepeatInput = createCheckbox('Repetir intervalo e reiniciar t', false).parent(playback).style('margin-top', '12px');
  oaRepeatInput.changed(() => { oaRepeat = oaRepeatInput.checked(); oaRefresh(); });
  oaPlayButton = oaButton(playback, 'Reproduzir cursor', () => oaPlay(!oaPlaying));
  oaButton(playback, 'Reiniciar t', oaRestart);
  createElement('p', '1× = 1 s do modelo por segundo real. Sem repetição, o cursor para em t_f. ' +
    'A repetição reinicia a apresentação; não representa um retorno físico da oscilação amortecida.')
    .parent(playback).style('font-size', '13px');
  const camera = oaGroup(groups, 'Câmera e apresentação');
  createElement('label', 'Zoom de tela 0,5× a 8×').parent(camera).attribute('for', 'oa-zoom');
  oaZoomInput = createInput('1', 'range').parent(camera).attribute('id', 'oa-zoom')
    .attribute('min', 0.5).attribute('max', 8).attribute('step', 'any').style('width', '75%');
  oaZoomLabel = createSpan('1,00×').parent(camera);
  oaZoomInput.input(() => oaSetZoom(Number(oaZoomInput.value())));
  oaFitInput = createCheckbox('Ajustar escala vertical à amplitude', false).parent(camera).style('margin-top', '10px');
  oaFitInput.changed(() => { oaCamera.fit = oaFitInput.checked(); oaRefresh(); });
  oaButton(camera, 'Centralizar', oaCenter);

  createElement('p', 'Arraste o fundo para deslocar a câmera. Use a roda do mouse para zoom. ' +
    'Arraste os marcadores do cursor para ajustar o tempo. O zoom não altera o modelo.')
    .parent(camera).style('font-size', '13px');
  const layers = oaGroup(groups, 'Camadas');
  const names = { curve: 'Oscilação', envelopes: 'Envoltórias', axes: 'Eixos', grid: 'Grade',
    labels: 'Rótulos', cursor: 'Cursor temporal e pontos' };
  Object.keys(names).forEach(k => {
    const c = createCheckbox(names[k], oaLayers[k]).parent(layers).style('margin', '7px 0');
    c.changed(() => {
      oaLayers[k] = c.checked();
      if (k === 'cursor' && !oaLayers.cursor && oaPlaying) oaPlay(false);
      oaRefresh();
    }); oaChecks[k] = c;
  });

  const actions = oaGroup(groups, 'Configuração e exportação');
  oaButton(actions, 'Restaurar configuração inicial', oaRestore);
  oaButton(actions, 'Exportar PNG', oaExport);
  createElement('p', 'A restauração recupera parâmetros, câmera, e camadas, oculta o cursor ' +
    'e pausa a reprodução. O PNG contém somente o canvas.').parent(actions).style('font-size', '13px');
  document.querySelector('.ocean-notes').append(...groups.elt.querySelectorAll('p'));
  oaMessage = createDiv().parent(oaRoot).attribute('role', 'status')
    .style('color', '#ffffff').style('padding', '12px 8px');
  oaPanel = createDiv().parent(oaRoot).style('padding', '20px')
    .style('background', '#111111').style('border', '1px solid #333333').style('border-radius', '8px');
  oaExplanation();
}
function oaReadNumber(input) { const raw = String(input.value()).trim(); return raw === '' ? NaN : Number(raw); }
function oaField(parent, key, label, min, max, step) {
  const row = createDiv().parent(parent).style('margin-bottom', '14px');
  createElement('label', label).parent(row).attribute('for', 'oa-' + key).style('display', 'block');
  const input = createInput(String(oa[key]), 'number').parent(row).attribute('id', 'oa-' + key)
    .attribute('min', min).attribute('step', step).style('width', '115px');
  if (max !== null) {
    input.attribute('max', max);
    const slider = createInput(String(oa[key]), 'range').parent(row).attribute('min', min)
      .attribute('max', max).attribute('step', step).attribute('aria-label', label).style('width', '100%');
    slider.input(() => oaSet(key, Number(slider.value()))); oaSliders[key] = slider;
  }
  const range = createDiv(key === 'b' ? '' : 'Mínimo ' + min +
    (max === null ? ' · sem máximo explícito' : ' · máximo ' + max) + ' · passo ' + step)
    .parent(row).style('font-size', '12px').style('margin-top', '5px');
  if (key === 'b') oaBRange = range;
  oaInputs[key] = input; input.changed(() => oaSet(key, oaReadNumber(input)));
}
function oaSet(key, value) {
  const min = { m: 0.1, k: 0.5, b: 0.05, A: 1 }[key], step = { m: 0.1, k: 0.5, b: 0.05, A: 1 }[key];
  if (!Number.isFinite(value) || value < min || (key === 'm' && value > 1) ||
    Math.abs(value / step - Math.round(value / step)) > 1e-7) {
    oaMessage.html('Valor inválido: use ' + key + ' ≥ ' + min + (key === 'm' ? ' e ≤ 1' : '') +
      ', em incrementos de ' + step + '.'); oaSync(); return;
  }
  const next = { ...oa, [key]: value }, bc = 2 * Math.sqrt(next.m * next.k);
  let adjusted = false;
  if (key === 'b' && value >= bc) {
    oaMessage.html('Regime subcrítico exige b < ' + bc.toFixed(5) + ' kg/s. A igualdade é crítica.'); oaSync(); return;
  }
  if (next.b >= bc) { next.b = oaBSliderMax(next); adjusted = true; }
  const d = oaModel(next), initial = oaState(0, next, d);
  if (![d.w0, d.gamma, d.bc, d.w, d.T, d.tau, d.w * oaEnd, initial.v, initial.a, oaY(next.A)].every(Number.isFinite)
    || !(d.zeta < 1) || !(d.w > 0)) {
    oaMessage.html('Valores fora da capacidade numérica. Reduza os parâmetros.'); oaSync(); return;
  }
  const changed = Object.keys(oa).some(k => oa[k] !== next[k]); oa = next;
  oaMessage.html(adjusted ? 'b foi reduzido para ' + oa.b.toFixed(2) +
    ' kg/s após mudar m ou k, para preservar o regime subcrítico.' : '');
  if (changed) oaBuild(); oaSync(); oaRefresh();
}
function oaSetEnd(value) {
  if (!Number.isFinite(value) || value < 0.1 || !Number.isFinite(value * oaDerived.w)) {
    oaMessage.html('Intervalo inválido: t_f deve ser finito e ≥ 0,1 s.'); oaEndInput.value(oaEnd); return;
  }
  if (value !== oaEnd) {
    oaEnd = value; oaTime = Math.min(oaTime, oaEnd); oaBuild(); oaLast = performance.now();
    oaTimeSlider.attribute('max', oaEnd); oaTimeInput.attribute('max', oaEnd);
  }
  oaEndInput.value(oaEnd); oaMessage.html(''); oaRefresh();
}
function oaSync() {
  Object.keys(oaInputs).forEach(k => oaInputs[k].value(oa[k]));
  const max = oaBSliderMax(oa);
  oaInputs.b.attribute('max', max); oaSliders.b.attribute('max', max);
  Object.keys(oaSliders).forEach(k => oaSliders[k].value(oa[k]));
  oaBRange.html('0,05 ≤ b < ' + (2 * Math.sqrt(oa.m * oa.k)).toFixed(5) +
    ' · passo 0,05 · máximo no passo ' + max.toFixed(2));
}
function oaRestore() {
  oaPlay(false);
  const rebuild = Object.keys(oa).some(k => oa[k] !== OA_INITIAL[k]) || oaEnd !== OA_VIEW.xmax;
  oa = { ...OA_INITIAL }; oaTime = 0; oaEnd = OA_VIEW.xmax; oaSpeed = 1; oaRepeat = false;
  oaCamera = { zoom: 1, dx: 0, dy: 0, fit: false }; oaSelected = null; oaDrag = null;
  Object.keys(oaLayers).forEach(k => { oaLayers[k] = !['grid','cursor'].includes(k); oaChecks[k].checked(oaLayers[k]); });

  oaZoomInput.value(1); oaZoomLabel.html('1,00×'); oaFitInput.checked(false);
  oaEndInput.value(oaEnd); oaSpeedInput.value(1); oaRepeatInput.checked(false);
  oaTimeSlider.attribute('max', oaEnd).value(0); oaTimeInput.attribute('max', oaEnd).value(0);
  if (rebuild) oaBuild(); oaSync(); oaMessage.html(''); oaRefresh();
}
function oaExport() { if (!oaPlaying) redraw(); saveCanvas(oaCanvas, 'oscilacoes-amortecidas-subcritico', 'png'); }

// 8. PAINEL E CONTEÚDO DIDÁTICO
function oaUpdatePanel(s) {
  oaTimeSlider.value(oaTime);
  if (document.activeElement !== oaTimeInput.elt) oaTimeInput.value(oaTime.toFixed(4));
  const now = performance.now();
  if (oaPlaying && now - oaPanelLast < 100) return;
  oaPanelLast = now;
  const d = oaDerived, b = oaBounds();
  const residual = oa.m * s.a + oa.b * s.v + oa.k * s.y;
  const scale = Math.max(1, Math.abs(oa.m*s.a), Math.abs(oa.b*s.v), Math.abs(oa.k*s.y));
  const verified = Math.abs(residual) < 1e-10 * scale;
  const outside = oa.A > Math.min(-b.ymin, b.ymax);
  const selection = oaSelected === null ? '' : '<p><strong>Objeto selecionado:</strong> ' +
    ['Oscilação y(t)', 'Envoltória superior', 'Envoltória inferior'][oaSelected] +
    ', coordenadas (' + oaTime.toFixed(4) + ' s; ' + [s.y,s.upper,s.lower][oaSelected].toFixed(4) + ' m).</p>';
  oaPanel.html('<h2>Parâmetros e resultados</h2><p>m = ' + oa.m.toFixed(2) + ' kg · k = ' +
    oa.k.toFixed(2) + ' N/m · b = ' + oa.b.toFixed(2) + ' kg/s · A = ' + oa.A.toFixed(2) +
    ' m</p><table><thead><tr><th>Grandeza</th><th>Valor</th></tr></thead><tbody>' +
    '<tr><td>Frequência natural ω₀</td><td>' + d.w0.toFixed(5) + ' rad/s</td></tr>' +
    '<tr><td>Fator de amortecimento γ</td><td>' + d.gamma.toFixed(5) + ' s⁻¹</td></tr>' +
    '<tr><td>Razão de amortecimento ζ</td><td>' + d.zeta.toFixed(5) + '</td></tr>' +
    '<tr><td>Frequência amortecida ω</td><td>' + d.w.toFixed(5) + ' rad/s</td></tr>' +
    '<tr><td>Período amortecido T</td><td>' + d.T.toFixed(5) + ' s</td></tr>' +
    '<tr><td>Tempo de decaimento τ</td><td>' + d.tau.toFixed(5) + ' s</td></tr>' +
    '<tr><td>Amortecimento crítico b_c</td><td>' + d.bc.toFixed(5) + ' kg/s</td></tr>' +
    '</tbody></table><p><strong>Regime subcrítico:</strong> ζ < 1 e γ < ω₀.<br>' +
    'Verificação m y″ + b y′ + k y = 0: ' + (verified ? 'satisfeita' : 'verifique os valores') + '.</p>' +
    (oaLayers.cursor ? '<p><strong>Valores no cursor</strong><br>t = ' + oaTime.toFixed(4) +
      ' s · y = ' + s.y.toFixed(4) + ' m · v = ' + s.v.toFixed(4) + ' m/s · a = ' +
      s.a.toFixed(4) + ' m/s²<br>Envoltórias: ±' + s.upper.toFixed(4) + ' m.<br>' +
      (oaTime === 0 ? 'Em t = 0, mostram-se os limites iniciais; o domínio original é t > 0.<br>' : '') +
      (oaPlaying ? 'Reproduzindo' : 'Pausado') + ' · ' + oaSpeed.toFixed(1) + '×.</p>' :
      '<p>Visualização estática. Ative o cursor ou reproduza para inspecionar instantes.</p>') + selection +
    '<p>Curvas exibidas em 0 &lt; t ≤ ' + oaEnd.toFixed(4) + ' s. O modelo permanece definido para todo t > 0.</p>' +
    (outside ? '<p>Parte das curvas pode estar fora da janela. Ajuste a escala vertical e centralize.</p>' : '') +
    (oaResolution ? '<p>A amostragem atingiu seu limite; frequências muito altas podem perder detalhes.</p>' : ''));
}
function oaExplanation() {
  const section = createDiv().parent(oaRoot).style('padding', '24px 8px');
  section.html('<h2>Modelo matemático</h2><p>ω₀ = √(k/m), γ = b/(2m), ζ = γ/ω₀ e ω = √(ω₀² − γ²).</p>' +
    '<p>y(t) = A exp(−γt) cos(ωt), para t > 0.<br>Envoltórias: ±A exp(−γt).<br>' +
    'Equação do movimento: m y″ + b y′ + k y = 0.</p>' +
    '<p>O regime subcrítico exige 0 < b < 2√(mk). Em b = 2√(mk), o regime é crítico e não é ' +
    'admitido nesta versão. O período amortecido é T = 2π/ω; o tempo τ = 1/γ indica quando a ' +
    'envoltória fica reduzida a A/e. Os extremos locais da oscilação não coincidem necessariamente ' +
    'com os extremos de um cosseno sem amortecimento.</p>' +
    '<p>A fase está fixada em zero. As condições iniciais correspondentes são y(0⁺) = A e ' +
    'v(0⁺) = −γA; portanto a massa não parte do repouso. As unidades SI são uma convenção didática. ' +
    'O cursor é um recurso adicional: a construção original no Desmos é estática.</p>' +
    '<h2>Como explorar</h2><ol>' +
    '<li><strong>Amplitude:</strong> mantenha m, k e b e varie A. Compare o tamanho da curva e das ' +
    'envoltórias. Investigue por que T e τ não mudam e o deslocamento cresce proporcionalmente a A.</li>' +
    '<li><strong>Amortecimento:</strong> mantenha m e k e aumente b. Observe γ, ζ, ω e o decaimento. ' +
    'Compare como a amplitude desaparece mais rapidamente e a frequência amortecida diminui.</li>' +
    '<li><strong>Massa e rigidez:</strong> altere m e depois k, mantendo os demais parâmetros quando ' +
    'o regime permitir. Observe ω₀ = √(k/m), γ = b/(2m) e o limite b_c. Leia qualquer ajuste automático de b.</li>' +
    '<li><strong>Tempo de decaimento:</strong> ative o cursor, pause e digite o valor de τ mostrado ' +
    'no painel. Compare a envoltória com A/e. Em 2τ, ela vale A/e²; não confunda envoltória com y(t).</li>' +
    '<li><strong>Fronteira crítica:</strong> aumente b até o maior passo permitido abaixo de b_c. ' +
    'Observe o aumento de T e a redução de ω. A igualdade é crítica; valores acima dela exigem outro modelo.</li>' +
    '</ol><p>Arraste o fundo para navegar; a câmera não altera valores físicos. As curvas são ' +
    'amostradas até t_f: para investigar tempos posteriores, amplie esse intervalo. Alterações de ' +
    'camadas e câmera reutilizam o cache das curvas.</p>');
}

// 9. PONTEIRO — câmera e seleção sem refazer as curvas
function oaBindPointer() {
  const el = oaCanvas.elt;
  const local = e => {
    const r = el.getBoundingClientRect();
    return { x: (e.clientX-r.left)*width/r.width, y: (e.clientY-r.top)*height/r.height };
  };
  el.addEventListener('pointerdown', e => {
    if (e.button !== undefined && e.button !== 0) return;
    const q = local(e), p = oaPlot(), s = oaState(oaTime);
    if (q.x < p.l || q.x > p.r || q.y < p.t || q.y > p.b) return;
    let hit = null;
    if (oaLayers.cursor) [s.y,s.upper,s.lower].some((y,k) => {
      const visible = k === 0 ? oaLayers.curve : oaLayers.envelopes;
      if (visible && Math.hypot(q.x-oaX(oaTime),q.y-oaY(y)) < 20) { hit=k; return true; }
      return false;
    });
    oaSelected = hit; oaDrag = { type: hit === null ? 'pan' : 'time', last: q };
    if (hit !== null) oaPlay(false);
    el.setPointerCapture(e.pointerId); e.preventDefault(); oaRefresh();
  });
  el.addEventListener('pointermove', e => {
    if (!oaDrag) return;
    const q = local(e);
    if (oaDrag.type === 'time') {
      oaTime = Math.max(0, Math.min(oaEnd, oaWorld(q.x,q.y).x)); oaLast = performance.now(); oaRefresh();
    } else {
      const prev = oaWorld(oaDrag.last.x,oaDrag.last.y), current = oaWorld(q.x,q.y);
      oaCamera.dx += prev.x-current.x; oaCamera.dy += prev.y-current.y; oaRefresh();
    }
    oaDrag.last = q; e.preventDefault();
  });
  ['pointerup','pointercancel','lostpointercapture'].forEach(event => el.addEventListener(event, () => { oaDrag=null; }));
  el.addEventListener('wheel', e => {
    oaSetZoom(oaCamera.zoom*Math.exp(-Math.max(-200,Math.min(200,e.deltaY))*0.002),local(e)); e.preventDefault();
  }, { passive:false });
}
function oaWidth() { return Math.max(280, oceanHost.elt.clientWidth); }
function oaHeight() { return Math.max(340, Math.min(650, Math.round(window.innerHeight*0.64))); }
function windowResized() { resizeCanvas(oaWidth(),oaHeight()); oaRefresh(); }
// Layout comum. A altura do painel acompanha a área de desenho.
function oceanLayout(root, host, side) {
  const style = document.createElement('style');
  style.textContent = `
    html,body{margin:0!important;padding:0!important;background:#000!important;color:#edf5fa!important;color-scheme:dark}
    html{overflow-y:scroll}
    .ocean{box-sizing:border-box;max-width:1640px!important;margin:auto!important;padding:24px!important;color:#edf5fa!important;overflow-wrap:anywhere}
    .ocean h1{text-align:center;margin:0 0 20px!important;line-height:1.2!important}
    .ocean-work{display:grid;grid-template-columns:minmax(0,1fr) 350px;gap:20px;align-items:start;margin-bottom:18px}
    .ocean-view{min-width:0;background:#000;position:sticky;top:16px}
    .ocean-view canvas{display:block;outline:1px solid #354653;border-radius:8px;border:0!important}
    .ocean-side{min-width:0;display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:12px;align-content:start;overflow:auto;scrollbar-gutter:stable;margin:0!important;padding-right:5px;max-height:var(--height,600px);scrollbar-color:#44656b #0a1218}
    .ocean-side>* , .ocean .hp-card,.ocean .en-results{min-width:0;background:#0a1218!important;border:1px solid #30414d!important;border-radius:9px;padding:15px!important;margin:0}
    .ocean-side h2,.ocean-side legend{color:#a1e3e6!important;font-size:17px!important}
    .ocean-side :is(input,select,button){max-width:100%;accent-color:#59acb2!important;box-sizing:border-box}
    .ocean-side :is(button,select,input[type=number]){color:#effaff!important;background:#11232e!important;border:1px solid #46616f!important;border-radius:6px;padding:7px}
    .ocean-side button:hover{background:#20424b!important}
    .ocean-side :focus-visible{outline:2px solid #87e7e9!important;outline-offset:2px}
    .ocean :is(small,.en-metric span){color:#bfced9!important}
    .ocean .en-message{color:#ffb4be}
    .ocean .hp-select-row{display:grid;gap:8px}.ocean .hp-select-row select{width:100%}
    .ocean-notes{line-height:1.6;color:#c6d9e2;margin:16px 0}
    .ocean-notes p,.ocean-notes small{display:block;font-size:15px!important;margin:6px 0!important;text-align:left!important}
    .ocean-notes p:first-child{color:white;font-size:17px!important}
    .ocean table{overflow-wrap:anywhere}
    @media(max-width:800px){.ocean{padding:14px 12px!important}.ocean-work{grid-template-columns:minmax(0,1fr);gap:14px}.ocean-view{position:static}.ocean-side{max-height:none;overflow:visible;padding:0;scrollbar-gutter:auto}}
  `;
  document.head.append(style);
  root.classList.add('ocean');
  const work = document.createElement('div'), notes = document.createElement('div');
  work.className='ocean-work'; notes.className='ocean-notes';
  host.classList.add('ocean-view'); side.classList.add('ocean-side');
  side.setAttribute('role','region'); side.setAttribute('aria-label','Controles da animação');
  root.querySelector('h1').after(work,notes);
  work.append(host,side);
  notes.append(...root.querySelectorAll(':scope > p:first-of-type,.hp-intro,.hp-hint,.hp-formula,.ocean-side p,.ocean-side fieldset > small,.ocean-side .en-group > small'));
  new ResizeObserver(()=>work.style.setProperty('--height',host.offsetHeight+'px')).observe(host);
}
