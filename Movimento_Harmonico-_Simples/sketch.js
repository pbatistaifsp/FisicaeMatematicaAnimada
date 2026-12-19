// EXPLORADOR DE MOVIMENTO HARMÔNICO SIMPLES — PROMPT 3
// Cole tudo em sketch.js. Dependência: somente p5.js, modo global.

// 1. CONSTANTES, MODELO E ESTADO
const MHS_END = 8 * Math.PI;
const MHS_RATE = MHS_END / (80 / 7);
const MHS_VIEW = { xmin: -4.188129503839335, xmax: 25.379801353476395,
  ymin: -6.056315606394885, ymax: 5.916063630578756 };
const MHS_PALETTES = {
  Oceano: ['#59acb2','#be81a9','#849f64']

};
const MHS_NAMES = ['Posição', 'Velocidade', 'Aceleração'];
const MHS_UNITS = ['m', 'm/s', 'm/s²'];
let mhs = { A: 1.2, omega: 1.56, phi: 0, t: 0, speed: 1 };
let mhsLayers = { x: true, v: true, a: true, mass: true,
  points: true, labels: true, axes: true, grid: false };
let mhsCamera = { zoom: 1, dx: 0, dy: 0, auto: false };
let mhsColors = [...MHS_PALETTES.Oceano];
let mhsPlaying = false, mhsLast = 0, mhsCurves = [], mhsBuilds = 0;
let mhsSelected = null, mhsDrag = null;
let mhsRoot, mhsCanvas, mhsPanel, mhsMessage, mhsPlayButton;
let mhsFields = {}, mhsChecks = {};
let mhsZoomInput, mhsZoomText, mhsAutoInput;

// SI é uma convenção didática; o Desmos não explicita unidades.
function mhsState(t) {
  const theta = mhs.omega * t + mhs.phi;
  return { x: mhs.A * Math.cos(theta),
    v: -mhs.A * mhs.omega * Math.sin(theta),
    a: -mhs.A * mhs.omega ** 2 * Math.cos(theta) };
}
function mhsAdvance(t, seconds, speed) {
  return (t + seconds * speed * MHS_RATE) % MHS_END;
}
function mhsValues(s) { return [s.x, s.v, s.a]; }

// 2. GERAÇÃO DAS CURVAS — cache depende apenas de A, omega e phi
function mhsBuildCurves() {
  const n = Math.max(1000, Math.ceil(160 * mhs.omega * MHS_END / (2 * Math.PI)));
  mhsCurves = [[], [], []];
  for (let i = 0; i <= n; i++) {
    const t = MHS_END * i / n;
    mhsValues(mhsState(t)).forEach((y, k) => mhsCurves[k].push({ x: t, y }));
  }
  mhsBuilds++;
}

// 3. CÂMERA E TRANSFORMAÇÕES — nunca modificam o modelo
function mhsPlot() { return { l: 24, r: width - 24, t: 24, b: height - 28 }; }
function mhsBounds() {
  let ymin = MHS_VIEW.ymin, ymax = MHS_VIEW.ymax;
  if (mhsCamera.auto) {
    const limit = 1.15 * Math.max(1.5, mhs.A, mhs.A * mhs.omega,
      mhs.A * mhs.omega ** 2);
    ymin = -limit; ymax = limit;
  }
  const cx = (MHS_VIEW.xmin + MHS_VIEW.xmax) / 2 + mhsCamera.dx;
  const cy = (ymin + ymax) / 2 + mhsCamera.dy;
  const hx = (MHS_VIEW.xmax - MHS_VIEW.xmin) / (2 * mhsCamera.zoom);
  const hy = (ymax - ymin) / (2 * mhsCamera.zoom);
  return { xmin: cx - hx, xmax: cx + hx, ymin: cy - hy, ymax: cy + hy };
}
function mhsX(x) {
  const p = mhsPlot(), b = mhsBounds();
  return p.l + (x - b.xmin) * (p.r - p.l) / (b.xmax - b.xmin);
}
function mhsY(y) {
  const p = mhsPlot(), b = mhsBounds();
  return p.b - (y - b.ymin) * (p.b - p.t) / (b.ymax - b.ymin);
}
function mhsWorld(x, y) {
  const p = mhsPlot(), b = mhsBounds();
  return { x: b.xmin + (x - p.l) * (b.xmax - b.xmin) / (p.r - p.l),
    y: b.ymin + (p.b - y) * (b.ymax - b.ymin) / (p.b - p.t) };
}
function mhsSetZoom(value, anchor) {
  const before = anchor ? mhsWorld(anchor.x, anchor.y) : null;
  mhsCamera.zoom = Math.max(0.5, Math.min(5, value));
  if (anchor) {
    const after = mhsWorld(anchor.x, anchor.y);
    mhsCamera.dx += before.x - after.x;
    mhsCamera.dy += before.y - after.y;
  }
  mhsZoomInput.value(mhsCamera.zoom);
  mhsZoomText.html(mhsCamera.zoom.toFixed(2) + '×');
  mhsRefresh();
}
function mhsCenter() {
  mhsCamera.dx = 0; mhsCamera.dy = 0; mhsSetZoom(1);
}

// 4. ANIMAÇÃO — segundos reais, loop/noLoop/redraw
function mhsPlay(on) {
  mhsPlaying = on; mhsLast = performance.now();
  mhsPlayButton.html(on ? 'Pausar' : 'Reproduzir');
  if (on) loop(); else { noLoop(); redraw(); }
}
function mhsSetTime(t) {
  mhs.t = Math.max(0, Math.min(MHS_END, t));
  mhsLast = performance.now(); mhsRefresh();
}
function mhsRefresh() { if (!mhsPlaying) redraw(); }
function mhsTick() {
  const now = performance.now();
  if (mhsPlaying && !document.hidden) {
    mhs.t = mhsAdvance(mhs.t, Math.max(0, now - mhsLast) / 1000, mhs.speed);
  }
  mhsLast = now;
}

// 5. CANVAS E DESENHO
function setup() {
  pixelDensity(1);
  mhsRoot = createDiv().attribute('id', 'mhs-explorer');
  mhsRoot.style('max-width', '1180px').style('margin', '20px auto')
    .style('font-family', 'Arial, sans-serif').style('color', '#edf5fa');
  createElement('style', `
    #mhs-explorer * {box-sizing:border-box}
    #mhs-explorer h1 {text-align:center;font-size:clamp(22px,4vw,32px);margin:0 0 10px}
    #mhs-explorer h2 {font-size:18px;margin:0 0 12px}
    #mhs-explorer p {line-height:1.6}
    #mhs-explorer button {padding:8px 12px;border:1px solid #bdc5d1;
      border-radius:6px;background:white;color:#edf5fa;cursor:pointer}
    #mhs-explorer button:hover {background:#e8edf5}
    #mhs-explorer input[type=number] {padding:5px;border:1px solid #bdc5d1;border-radius:4px}
    #mhs-explorer input[type=range] {vertical-align:middle}
    #mhs-explorer label {line-height:1.6}
    #mhs-explorer table {width:100%;border-collapse:collapse;font-size:14px}
    #mhs-explorer th,#mhs-explorer td {text-align:left;padding:7px;border-bottom:1px solid #dce1e8}
    #mhs-explorer li {margin-bottom:10px;line-height:1.6}
  `).parent(mhsRoot);
  createElement('h1', 'Movimento Harmônico Simples').parent(mhsRoot);
  createElement('p', 'Explore a posição, a velocidade e a aceleração de um oscilador. ' +
    'As três curvas e a massa vertical representam o mesmo instante.').parent(mhsRoot)
    .style('text-align', 'center').style('margin', '0 12px 16px');
  mhsCreateUI();
  mhsCanvas = createCanvas(mhsWidth(), mhsHeight());
  mhsCanvas.parent(oceanHost).style('display', 'block').style('width', '100%')
    .style('border', '1px solid #d8dce3').style('touch-action', 'none');
  mhsBuildCurves(); mhsBindPointer(); noLoop();
  document.addEventListener('visibilitychange', () => { mhsLast = performance.now(); });
}
function mhsGridStep(span) {
  const raw = span / 9, base = 10 ** Math.floor(Math.log10(raw));
  const ratio = raw / base;
  return (ratio <= 1 ? 1 : ratio <= 2 ? 2 : ratio <= 5 ? 5 : 10) * base;
}
function draw() {
  mhsTick(); background('#000000');
  const p = mhsPlot(), b = mhsBounds(), s = mhsState(mhs.t);
  drawingContext.save(); drawingContext.beginPath();
  drawingContext.rect(p.l, p.t, p.r - p.l, p.b - p.t); drawingContext.clip();
  if (mhsLayers.grid) {
    stroke('#25323c'); strokeWeight(1);
    const sx = mhsGridStep(b.xmax - b.xmin), sy = mhsGridStep(b.ymax - b.ymin);
    for (let x = Math.ceil(b.xmin / sx) * sx; x <= b.xmax; x += sx)
      line(mhsX(x), p.t, mhsX(x), p.b);
    for (let y = Math.ceil(b.ymin / sy) * sy; y <= b.ymax; y += sy)
      line(p.l, mhsY(y), p.r, mhsY(y));
  }
  if (mhsLayers.axes) {
    stroke('#93a7b8'); strokeWeight(1);
    line(p.l, mhsY(0), p.r, mhsY(0));
    line(mhsX(0), p.t, mhsX(0), p.b);
  }
  // Sem as três linhas horizontais de referência retiradas pelo usuário.
  noFill();
  mhsCurves.forEach((curve, k) => {
    if (!mhsLayers[['x', 'v', 'a'][k]]) return;
    stroke(mhsColors[k]); strokeWeight(2.3); beginShape();
    curve.forEach(q => vertex(mhsX(q.x), mhsY(q.y))); endShape();
  });
  if (mhsLayers.mass) {
    noStroke(); fill('#edf5fa'); circle(mhsX(-1.5), mhsY(s.x), width < 500 ? 32 : 44);
  }
  if (mhsLayers.points) {
    mhsValues(s).forEach((y, k) => {
      if (!mhsLayers[['x', 'v', 'a'][k]]) return;
      noStroke(); fill(mhsColors[k]); circle(mhsX(mhs.t), mhsY(y), k === 2 ? 11 : 17);
    });
  }
  if (mhsSelected !== null) {
    const k = mhsSelected, y = k === 3 ? s.x : mhsValues(s)[k];
    const visible = k === 3 ? mhsLayers.mass : mhsLayers.points && mhsLayers[['x','v','a'][k]];
    if (visible) {
      noFill(); stroke('#edf5fa'); strokeWeight(1.5);
      circle(mhsX(k === 3 ? -1.5 : mhs.t), mhsY(y), k === 3 ? 54 : 27);
    }
  }
  if (mhsLayers.labels) {
    noStroke(); textSize(12);
    const placed = [];
    mhsValues(s).forEach((y, k) => {
      if (!mhsLayers.points || !mhsLayers[['x', 'v', 'a'][k]]) return;
      const px = mhsX(mhs.t), py = mhsY(y);
      if (px < p.l || px > p.r || py < p.t || py > p.b) return;
      let ly = Math.max(p.t + 10, py - 15);
      while (placed.some(v => Math.abs(v - ly) < 15)) ly += 15;
      if (ly > p.b - 10) ly = p.b - 10 - k * 15;
      placed.push(ly);
      const right = px < p.r - 50;
      fill(mhsColors[k]); textAlign(right ? LEFT : RIGHT, CENTER);
      text(['x(t)', 'v(t)', 'a(t)'][k], px + (right ? 13 : -13), ly);
    });
    if (mhsLayers.mass) {
      fill('#edf5fa'); textAlign(CENTER, CENTER);
      text('MHS', mhsX(-1.5), mhsY(s.x) - (width < 500 ? 26 : 33));
    }
  }
  drawingContext.restore();
  if (mhsLayers.axes && mhsLayers.labels) {
    noStroke(); fill('#bccdd8'); textSize(12); textAlign(RIGHT, CENTER);
    text('t (s)', p.r, Math.max(p.t + 10, Math.min(p.b - 9, mhsY(0) + 17)));
    textAlign(LEFT, CENTER);
    text('x, v, a', Math.max(p.l, Math.min(p.r - 50, mhsX(0) + 7)), p.t - 10);
  }
  mhsUpdatePanel(s);
}

// 6. INTERFACE — grupos abaixo do canvas
function mhsGroup(parent, title) {
  const g = createDiv().parent(parent);
  g.style('flex', '1 1 310px').style('padding', '16px')
    .style('background', '#0a1218').style('border-radius', '8px');
  createElement('h2', title).parent(g); return g;
}
function mhsButton(parent, title, action) {
  const b = createButton(title).parent(parent);
  b.style('margin', '4px 6px 4px 0').mousePressed(action); return b;
}
let oceanHost;
function mhsCreateUI() {
  const groups = createDiv().parent(mhsRoot);
  groups.style('display', 'flex').style('flex-wrap', 'wrap')
    .style('gap', '12px').style('margin-top', '12px');
  oceanHost = createDiv().parent(mhsRoot);
  oceanLayout(mhsRoot.elt,oceanHost.elt,groups.elt);
  const model = mhsGroup(groups, 'Parâmetros matemáticos');
  mhsField(model, 'A', 'Amplitude A (m)', 0, 5, 0.1);
  mhsField(model, 'omega', 'Frequência angular ω (rad/s)', 0.5, 5, 'any');
  mhsField(model, 'phi', 'Fase φ (rad)', 0, 2 * Math.PI, 'any');
  const playback = mhsGroup(groups, 'Animação');
  mhsField(playback, 't', 'Tempo t₁ (s)', 0, MHS_END, 0.1);
  mhsField(playback, 'speed', 'Reprodução (×)', 0.1, 4, 0.1);
  mhsPlayButton = mhsButton(playback, 'Reproduzir', () => mhsPlay(!mhsPlaying));
  mhsButton(playback, 'Reiniciar', () => mhsSetTime(0));
  createElement('p', '1×: 0 a 8π em 11,43 s reais. Ao final, retorna a zero. ' +
    'O ajuste manual do tempo pausa a reprodução.').parent(playback).style('font-size', '13px');
  const camera = mhsGroup(groups, 'Visualização');
  createElement('label', 'Zoom de tela (0,5× a 5×)').parent(camera).attribute('for', 'mhs-zoom');
  mhsZoomInput = createInput('1', 'range').parent(camera);
  mhsZoomInput.attribute('id', 'mhs-zoom').attribute('min', 0.5).attribute('max', 5)
    .attribute('step', 'any').style('width', '70%');
  mhsZoomText = createSpan('1,00×').parent(camera);
  mhsZoomInput.input(() => mhsSetZoom(Number(mhsZoomInput.value())));
  mhsAutoInput = createCheckbox('Ajustar escala vertical ao modelo', false).parent(camera);
  mhsAutoInput.changed(() => { mhsCamera.auto = mhsAutoInput.checked(); mhsRefresh(); });
  mhsButton(camera, 'Centralizar', mhsCenter);
  createElement('p', 'Arraste o fundo para deslocar a câmera. Use a roda do mouse para zoom. ' +
    'Arraste o ponto de posição para mudar o tempo.').parent(camera).style('font-size', '13px');
  const layer = mhsGroup(groups, 'Camadas');
  const names = { x: 'Posição', v: 'Velocidade', a: 'Aceleração', mass: 'Massa vertical',
    points: 'Pontos sincronizados', labels: 'Rótulos', axes: 'Eixos', grid: 'Grade' };
  Object.keys(names).forEach(k => {
    const c = createCheckbox(names[k], mhsLayers[k]).parent(layer);
    c.style('display', 'inline-block').style('margin', '4px 12px 4px 0');
    c.changed(() => { mhsLayers[k] = c.checked(); mhsRefresh(); }); mhsChecks[k] = c;
  });

  const actions = mhsGroup(groups, 'Configuração e imagem');
  mhsButton(actions, 'Restaurar configuração inicial', mhsRestore);
  mhsButton(actions, 'Exportar PNG', mhsExport);
  createElement('p', 'O PNG contém o canvas. A restauração recupera parâmetros, tempo, ' +
    'câmera, e camadas iniciais.').parent(actions).style('font-size', '13px');
  document.querySelector('.ocean-notes').append(...groups.elt.querySelectorAll('p'));
  mhsMessage = createDiv().parent(mhsRoot).attribute('role', 'status');
  mhsMessage.style('color', '#ffb4be').style('padding', '8px');
  mhsPanel = createDiv().parent(mhsRoot).style('padding', '16px')
    .style('background', '#0a1218').style('border-radius', '8px');
  mhsCreateExplanation();
}
function mhsField(parent, key, label, min, max, step) {
  const row = createDiv().parent(parent).style('margin-bottom', '12px');
  const id = 'mhs-' + key;
  createElement('label', label).parent(row).attribute('for', id).style('display', 'block');
  const slider = createInput(String(mhs[key]), 'range').parent(row);
  slider.attribute('id', id).attribute('min', min).attribute('max', max)
    .attribute('step', step).style('width', '66%');
  const input = createInput(String(mhs[key]), 'number').parent(row);
  input.attribute('min', min).attribute('max', max).attribute('step', 'any')
    .attribute('aria-label', label + ' — valor numérico').style('width', '30%');
  createDiv('Intervalo: ' + min.toFixed(2) + ' a ' + max.toFixed(4) +
    (step === 'any' ? ' · ajuste contínuo' : ' · passo do slider: ' + step))
    .parent(row).style('font-size', '12px').style('color', '#bccdd8');
  mhsFields[key] = { slider, input, min, max };
  slider.input(() => mhsSetValue(key, Number(slider.value())));
  input.changed(() => {
    const raw = String(input.value()).trim();
    mhsSetValue(key, raw === '' ? NaN : Number(raw));
  });
}
function mhsSetValue(key, value) {
  const f = mhsFields[key];
  if (!Number.isFinite(value) || value < f.min || value > f.max) {
    mhsMessage.html('Valor inválido: use um número entre ' + f.min.toFixed(2) +
      ' e ' + f.max.toFixed(4) + '.'); f.input.value(mhs[key]); return;
  }
  if (key === 'A' || key === 'speed') value = Math.round(value * 10) / 10;
  if (key === 't') mhsPlay(false);
  const changed = mhs[key] !== value;
  mhs[key] = value; mhsLast = performance.now();
  f.slider.value(value); f.input.value(value); mhsMessage.html('');
  if (changed && ['A', 'omega', 'phi'].includes(key)) mhsBuildCurves();
  mhsRefresh();
}
function mhsRestore() {
  mhsPlay(false); mhs = { A: 1.2, omega: 1.56, phi: 0, t: 0, speed: 1 };
  mhsCamera = { zoom: 1, dx: 0, dy: 0, auto: false };
  mhsSelected = null; mhsDrag = null;
  Object.keys(mhsLayers).forEach(k => { mhsLayers[k] = k !== 'grid'; mhsChecks[k].checked(mhsLayers[k]); });
  Object.keys(mhsFields).forEach(k => {
    mhsFields[k].slider.value(mhs[k]); mhsFields[k].input.value(mhs[k]);
  });

  mhsAutoInput.checked(false); mhsZoomInput.value(1); mhsZoomText.html('1,00×');
  mhsMessage.html(''); mhsBuildCurves(); mhsRefresh();
}
function mhsExport() {
  if (!mhsPlaying) redraw();
  saveCanvas(mhsCanvas, 'movimento-harmonico-simples', 'png');
}

// 7. PAINEL E EXPLORAÇÃO DIDÁTICA
function mhsUpdatePanel(s) {
  mhsFields.t.slider.value(mhs.t);
  if (document.activeElement !== mhsFields.t.input.elt) mhsFields.t.input.value(mhs.t.toFixed(4));
  const vmax = mhs.A * mhs.omega, amax = mhs.A * mhs.omega ** 2;
  const check = Math.abs(s.a + mhs.omega ** 2 * s.x) < 1e-9;
  const b = mhsBounds();
  const outside = Math.max(mhs.A, vmax, amax) > Math.min(-b.ymin, b.ymax);
  const rows = mhsValues(s).map((v, k) => '<tr><td><span style="color:' + mhsColors[k] +
    '">●</span> ' + MHS_NAMES[k] + '</td><td>' + v.toFixed(4) + ' ' + MHS_UNITS[k] +
    '</td><td>' + [mhs.A, vmax, amax][k].toFixed(4) + ' ' + MHS_UNITS[k] + '</td></tr>').join('');
  let selected = '';
  if (mhsSelected !== null) {
    const k = mhsSelected;
    selected = '<p><strong>Objeto selecionado:</strong> ' + (k === 3 ? 'Massa vertical' : MHS_NAMES[k]) +
      '. ' + (k === 3 ? 'Abscissa de apresentação: −1,5; deslocamento físico: ' + s.x.toFixed(4) + ' m.' :
        'Coordenadas no gráfico: (' + mhs.t.toFixed(4) + ' s; ' + mhsValues(s)[k].toFixed(4) + ' ' + MHS_UNITS[k] + ').') + '</p>';
  }
  mhsPanel.html('<h2>Parâmetros e resultados</h2><p>A = ' + mhs.A.toFixed(2) +
    ' m · ω = ' + mhs.omega.toFixed(4) + ' rad/s · φ = ' + mhs.phi.toFixed(4) +
    ' rad<br>t₁ = ' + mhs.t.toFixed(4) + ' s · ' + (mhsPlaying ? 'Reproduzindo' : 'Pausado') +
    ' · velocidade ' + mhs.speed.toFixed(1) + '×</p><table><thead><tr><th>Grandeza</th>' +
    '<th>Valor atual</th><th>Máximo em módulo</th></tr></thead><tbody>' + rows +
    '</tbody></table><p>T = ' + (2 * Math.PI / mhs.omega).toFixed(4) +
    ' s · f = ' + (mhs.omega / (2 * Math.PI)).toFixed(4) + ' Hz<br>' +
    'Verificação a + ω²x = 0: ' + (check ? 'satisfeita' : 'verifique os valores') +
    '. Zoom: ' + mhsCamera.zoom.toFixed(2) + '×.</p>' +
    (outside ? '<p>Parte das curvas pode estar fora da janela. Use o ajuste de escala e centralize.</p>' : '') + selected);
}
function mhsCreateExplanation() {
  const section = createDiv().parent(mhsRoot).style('padding', '20px 8px');
  section.html('<h2>Modelo matemático</h2>' +
    '<p>x(t) = A cos(ωt + φ)<br>v(t) = −Aω sin(ωt + φ)<br>a(t) = −Aω² cos(ωt + φ) = −ω²x(t)</p>' +
    '<p>A velocidade é a derivada da posição; a aceleração é a derivada da velocidade. ' +
    'O período é T = 2π/ω e a frequência é f = ω/(2π). As três curvas usam a mesma escala numérica ' +
    'vertical, com unidades diferentes. Não são normalizadas.</p>' +
    '<p>O tempo t₁ pertence ao modelo físico. A velocidade de reprodução modifica sua evolução ' +
    'na tela: em 1×, avançam aproximadamente 2,1991 s do modelo por segundo real. ' +
    'A retomada em t₁ = 0 pode produzir um salto, pois 8π não corresponde necessariamente a um ' +
    'número inteiro de períodos. Zoom e deslocamento alteram apenas a câmera.</p>' +
    '<h2>Sugestões de exploração</h2><ol>' +
    '<li><strong>Amplitude:</strong> mantenha ω e φ e varie A. Observe os máximos das três curvas ' +
    'e o período. Investigue xₘáx = A, |v|ₘáx = Aω e |a|ₘáx = Aω².</li>' +
    '<li><strong>Frequência angular:</strong> mantenha A, varie ω e ajuste a escala vertical. ' +
    'Observe o número de ciclos e compare como os máximos de velocidade e aceleração crescem.</li>' +
    '<li><strong>Fase:</strong> pause em t₁ = 0 e varie φ de 0 a 2π. Observe o estado inicial da massa ' +
    'e os sinais de velocidade e aceleração. Investigue as condições iniciais.</li>' +
    '<li><strong>Quartos de período:</strong> use φ = 0, pause e digite T/4, T/2 e 3T/4 no campo ' +
    'numérico do tempo, usando os valores calculados. Observe extremos e cruzamentos por zero; ' +
    'compare a defasagem entre as grandezas.</li>' +
    '<li><strong>Aceleração restauradora:</strong> varie o tempo manualmente e selecione os pontos. ' +
    'Compare x e a: têm sinais opostos e a/x = −ω² quando x ≠ 0. Em A = 0, verifique que ' +
    'as três grandezas permanecem nulas.</li></ol>');
}

// 8. INTERAÇÃO — seleção, arraste temporal, câmera e zoom
function mhsBindPointer() {
  const el = mhsCanvas.elt;
  const local = e => {
    const r = el.getBoundingClientRect();
    return { x: (e.clientX - r.left) * width / r.width,
      y: (e.clientY - r.top) * height / r.height };
  };
  el.addEventListener('pointerdown', e => {
    if (e.button !== undefined && e.button !== 0) return;
    const q = local(e), p = mhsPlot(), s = mhsState(mhs.t);
    if (q.x < p.l || q.x > p.r || q.y < p.t || q.y > p.b) return;
    let hit = null;
    if (mhsLayers.points) mhsValues(s).some((y, k) => {
      if (mhsLayers[['x','v','a'][k]] && Math.hypot(q.x - mhsX(mhs.t), q.y - mhsY(y)) < 20) {
        hit = k; return true;
      }
      return false;
    });
    if (hit === null && mhsLayers.mass && Math.hypot(q.x - mhsX(-1.5), q.y - mhsY(s.x)) < 26) hit = 3;
    mhsSelected = hit;
    mhsDrag = { type: hit === 0 ? 'time' : hit === null ? 'pan' : 'select', last: q };
    if (hit === 0) mhsPlay(false);
    el.setPointerCapture(e.pointerId); e.preventDefault(); mhsRefresh();
  });
  el.addEventListener('pointermove', e => {
    if (!mhsDrag) return;
    const q = local(e);
    if (mhsDrag.type === 'time') mhsSetTime(mhsWorld(q.x, q.y).x);
    if (mhsDrag.type === 'pan') {
      const previous = mhsWorld(mhsDrag.last.x, mhsDrag.last.y), current = mhsWorld(q.x, q.y);
      mhsCamera.dx += previous.x - current.x; mhsCamera.dy += previous.y - current.y;
      mhsRefresh();
    }
    mhsDrag.last = q; e.preventDefault();
  });
  ['pointerup','pointercancel','lostpointercapture'].forEach(event =>
    el.addEventListener(event, () => { mhsDrag = null; }));
  el.addEventListener('wheel', e => {
    const q = local(e);
    mhsSetZoom(mhsCamera.zoom * Math.exp(-Math.max(-200, Math.min(200, e.deltaY)) * 0.002), q);
    e.preventDefault();
  }, { passive: false });
}
function mhsWidth() { return Math.max(280, oceanHost.elt.clientWidth); }
function mhsHeight() { return Math.max(340, Math.min(640, Math.round(window.innerHeight * 0.62))); }
function windowResized() {
  resizeCanvas(mhsWidth(), mhsHeight()); mhsRefresh(); // mantém cache e câmera
}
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
