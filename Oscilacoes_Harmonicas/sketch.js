// OSCILAÇÕES HARMÔNICAS — EXPLORADOR CONSOLIDADO
// Cole todo este arquivo em sketch.js. Requer apenas p5.js.

// 1. CONSTANTES, MODELO E ESTADO
const OH_TAU = 2 * Math.PI;
const OH_END = 4 * Math.PI;
const OH_RATE = OH_END / (80 / 3); // Desmos: 26,667 s reais por passagem
const OH_INITIAL = { a: 10, w: 1, phi: 0, t: 7.47 };
let oh = { ...OH_INITIAL };
let ohPlaying = false, ohSpeed = 1, ohClock = 0;
let ohCurve = [], ohBuilds = 0;
let ohZoom = 1, ohPan = { x: 0, y: 0 }, ohView = {};
let ohSelected = '', ohGesture = null;
let ohRoot, ohCanvas, ohPanel, ohMessage, ohUI = {};
let ohPalette = 'Oceano';
const OH_LAYERS = {
  axes: true, grid: false, labels: true, guides: true,
  curve: true, oscillator: true, point: true, connector: true, trace: false
};
let ohLayers = { ...OH_LAYERS };
const OH_COLORS = {
  Oceano: { bg:'#000000',curve:'#59acb2',point:'#be81a9',trace:'#849f64',ink:'#edf5fa',guide:'#566772',grid:'#25323c' }

};
function ohPosition(t) { return oh.a * Math.cos(oh.w * t + oh.phi); }
function ohVelocity(t) { return -oh.a * oh.w * Math.sin(oh.w * t + oh.phi); }
function ohAcceleration(t) { return -oh.w * oh.w * ohPosition(t); }
function ohClamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }
function ohAdvance(t, seconds, speed) {
  return ((t + seconds * OH_RATE * speed) % OH_END + OH_END) % OH_END;
}
function ohNumber(x, digits = 3) {
  return (Math.abs(x) < 0.5 * Math.pow(10, -digits) ? 0 : x).toFixed(digits);
}

// 2. GERAÇÃO E CACHE EM COORDENADAS MATEMÁTICAS
function ohRebuild() {
  const n = Math.max(1000, Math.ceil(160 * oh.w * OH_END / OH_TAU));
  ohCurve = Array.from({ length: n + 1 }, (_, i) => {
    const t = OH_END * i / n;
    return { x: t, y: ohPosition(t) };
  });
  ohBuilds++;
}

// 3. CÂMERA E CONVERSÃO DE COORDENADAS
function ohLayout() {
  const a = Math.max(oh.a, 1);
  ohView = {
    xmin: -7.744920185565732, xmax: 19.107572829821684,
    ymin: Math.min(-18.94088880466062, -1.45 * a),
    ymax: Math.max(17.746247457994638, 1.35 * a),
    left: 48, right: width - 26, top: 56, bottom: height - 42
  };
  ohView.cx = (ohView.left + ohView.right) / 2;
  ohView.cy = (ohView.top + ohView.bottom) / 2;
  ohView.mx = (ohView.xmin + ohView.xmax) / 2;
  ohView.my = (ohView.ymin + ohView.ymax) / 2;
  ohView.sx = (ohView.right - ohView.left) / (ohView.xmax - ohView.xmin);
  ohView.sy = (ohView.bottom - ohView.top) / (ohView.ymax - ohView.ymin);
}
function ohX(x) { return ohView.cx + ohPan.x + (x - ohView.mx) * ohView.sx * ohZoom; }
function ohY(y) { return ohView.cy + ohPan.y - (y - ohView.my) * ohView.sy * ohZoom; }
function ohWorld(px, py) {
  return {
    x: ohView.mx + (px - ohView.cx - ohPan.x) / (ohView.sx * ohZoom),
    y: ohView.my - (py - ohView.cy - ohPan.y) / (ohView.sy * ohZoom)
  };
}
function ohSetZoom(value, px = ohView.cx, py = ohView.cy) {
  const anchor = ohWorld(px, py);
  ohZoom = ohClamp(value, 0.25, 6);
  ohPan.x = px - ohView.cx - (anchor.x - ohView.mx) * ohView.sx * ohZoom;
  ohPan.y = py - ohView.cy + (anchor.y - ohView.my) * ohView.sy * ohZoom;
  ohUI.zoom.range.value(ohZoom); ohUI.zoom.number.value(ohZoom);
  ohRefresh();
}
function ohCenter() {
  ohZoom = 1; ohPan = { x: 0, y: 0 };
  ohUI.zoom.range.value(1); ohUI.zoom.number.value(1); ohRefresh();
}

// 4. ANIMAÇÃO E CONTROLES DO MODELO
function ohPlay(value) {
  ohPlaying = value; ohClock = performance.now();
  ohUI.play.html(value ? 'Pausar' : 'Reproduzir');
  if (value) loop(); else { noLoop(); redraw(); }
}
function ohTick() {
  const now = performance.now();
  const dt = Math.max(0, (now - ohClock) / 1000); ohClock = now;
  if (ohPlaying) { oh.t = ohAdvance(oh.t, dt, ohSpeed); ohSyncTime(); }
}
function ohRefresh() { if (!ohPlaying) redraw(); }
function ohSync(control, value, digits = 3) {
  control.range.value(value);
  if (document.activeElement !== control.number.elt)
    control.number.value(ohNumber(value, digits));
}
function ohSyncTime() { ohSync(ohUI.t, oh.t, 2); }
function ohSetTime(value) {
  if (!Number.isFinite(value)) return;
  oh.t = ohClamp(value, 0, OH_END); ohSyncTime(); ohRefresh();
}
function ohSetModel(key, value) {
  const limits = { a: [0, 1e6], w: [0.5, OH_TAU], phi: [0, OH_TAU] };
  const [lo, hi] = limits[key];
  if (!Number.isFinite(value) || value < lo || value > hi) {
    ohMessage.html('Valor inválido: ' + key + ' deve estar entre ' + lo + ' e ' + hi + '.');
    ohUI[key].number.value(oh[key]); return;
  }
  const changed = oh[key] !== value; oh[key] = value;
  if (key === 'a') ohUI.a.range.attribute('max', Math.max(20, Math.ceil(value)));
  ohSync(ohUI[key], value);
  if (changed) {
    ohRebuild();
    if (key === 'a') ohLayout();
  }
  ohMessage.html('Parâmetros atualizados. Zoom e deslocamento alteram somente a visualização.');
  ohRefresh();
}
function ohRestore() {
  ohPlay(false); oh = { ...OH_INITIAL }; ohSpeed = 1;
  ohPalette = 'Oceano'; ohLayers = { ...OH_LAYERS }; ohSelected = '';

  for (const key of ['a', 'w', 'phi']) ohSync(ohUI[key], oh[key]);
  ohUI.a.range.attribute('max', 20); ohSyncTime(); ohSync(ohUI.speed, 1);
  for (const key of Object.keys(ohLayers)) ohUI.layers[key].checked(ohLayers[key]);
  ohRebuild(); ohLayout(); ohCenter();
  ohMessage.html('Configuração inicial restaurada. Reprodução pausada.');
}

// 5. DESENHO E CAMADAS
function setup() {
  pixelDensity(1); ohInterface();
  ohCanvas = createCanvas(ohWidth(), ohHeight()); ohCanvas.parent(ohUI.canvasHost);
  ohCanvas.elt.style.display = 'block'; ohCanvas.elt.style.width = '100%';
  ohCanvas.elt.style.touchAction = 'none';
  for (const [event, handler] of Object.entries({ pointerdown: ohDown,
    pointermove: ohMove, pointerup: ohUp, pointercancel: ohUp }))
    ohCanvas.elt.addEventListener(event, handler);
  ohCanvas.elt.addEventListener('wheel', ohWheel, { passive: false });
  document.addEventListener('visibilitychange', () => { ohClock = performance.now(); });
  ohRebuild(); ohLayout(); noLoop();
}
function draw() {
  ohTick(); const c = OH_COLORS[ohPalette]; background(c.bg);
  // O título permanece fixo e centralizado durante a navegação.
  noStroke(); fill(c.ink); textSize(18); textAlign(CENTER, CENTER);
  text('Oscilações Harmônicas', width / 2, 25);
  drawingContext.save(); drawingContext.beginPath();
  drawingContext.rect(ohView.left, ohView.top,
    ohView.right - ohView.left, ohView.bottom - ohView.top);
  drawingContext.clip();
  ohDrawReferences(c);
  if (ohLayers.curve) ohDrawCurve(c.curve, false);
  if (ohLayers.trace) ohDrawCurve(c.trace, true);
  const y = ohPosition(oh.t);
  if (ohLayers.connector) {
    stroke(c.point); strokeWeight(1.2); drawingContext.setLineDash([6, 5]);
    line(ohX(-4), ohY(y), ohX(oh.t), ohY(y)); drawingContext.setLineDash([]);
  }
  if (ohLayers.oscillator) ohDrawPoint(-4, y, 26, 'Oscilador', c);
  if (ohLayers.point) ohDrawPoint(oh.t, y, 20, 'P', c);
  drawingContext.restore();
  // Rótulos fixos evitam perder os nomes dos eixos no zoom.
  if (ohLayers.labels && ohLayers.axes) {
    noStroke(); fill(c.ink); textSize(12); textAlign(RIGHT, CENTER);
    text('Tempo (s)', width - 26, height - 20);
    push(); translate(17, height / 2); rotate(-Math.PI / 2);
    textAlign(CENTER, CENTER); text('Posição (m)', 0, 0); pop();
  }
  ohResults();
}
function ohDrawCurve(colorValue, partial) {
  noFill(); stroke(colorValue); strokeWeight(partial ? 3.5 : 2.5); beginShape();
  for (const p of ohCurve) {
    if (partial && p.x > oh.t) break;
    vertex(ohX(p.x), ohY(p.y));
  }
  if (partial) vertex(ohX(oh.t), ohY(ohPosition(oh.t)));
  endShape();
}
function ohDrawPoint(x, y, size, name, c) {
  noStroke(); fill(c.point); circle(ohX(x), ohY(y), size);
  if (ohSelected === name) {
    noFill(); stroke(c.ink); strokeWeight(1.5); circle(ohX(x), ohY(y), size + 9);
  }
  if (ohLayers.labels) {
    noStroke(); fill(c.ink); textSize(12); textAlign(LEFT, BOTTOM);
    text(name, ohX(x) + size / 2 + 6, ohY(y) - 5);
  }
}
function ohDrawReferences(c) {
  const v = ohView;
  if (ohLayers.grid) {
    const lo = ohWorld(v.left, v.bottom), hi = ohWorld(v.right, v.top);
    const dx = ohNiceStep((hi.x - lo.x) / 10), dy = ohNiceStep((hi.y - lo.y) / 8);
    stroke(c.grid); strokeWeight(1);
    // Limites explícitos garantem quantidade finita de linhas.
    for (let i = 0, x = Math.ceil(lo.x / dx) * dx; i < 30 && x <= hi.x; i++, x += dx)
      line(ohX(x), v.top, ohX(x), v.bottom);
    for (let i = 0, y = Math.ceil(lo.y / dy) * dy; i < 30 && y <= hi.y; i++, y += dy)
      line(v.left, ohY(y), v.right, ohY(y));
  }
  if (ohLayers.guides) {
    stroke(c.guide); strokeWeight(1);
    for (const y of [-oh.a, oh.a]) line(ohX(0), ohY(y), ohX(16 * Math.PI), ohY(y));
    line(ohX(-4), ohY(-oh.a), ohX(-4), ohY(oh.a));
  }
  if (ohLayers.axes) {
    stroke(c.ink); strokeWeight(1.2);
    line(v.left, ohY(0), v.right, ohY(0)); line(ohX(0), v.top, ohX(0), v.bottom);
  }
}
function ohNiceStep(value) {
  const scale = Math.pow(10, Math.floor(Math.log10(value)));
  const normalized = value / scale;
  return (normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10) * scale;
}
function ohResults() {
  const x = ohPosition(oh.t), v = ohVelocity(oh.t), acc = ohAcceleration(oh.t);
  const checks = Math.abs(x) <= oh.a + Math.max(1, oh.a) * 1e-10 &&
    Math.abs(acc + oh.w * oh.w * x) <= Math.max(1, Math.abs(acc)) * 1e-10;
  const selection = ohSelected ? '<br><b>Selecionado:</b> ' + ohSelected +
    (ohSelected === 'P' ? ' · tempo ' + ohNumber(oh.t, 2) + ' s' : ' · movimento vertical') +
    ' · posição ' + ohNumber(x) + ' m' : '';
  ohPanel.html('<b>' + (ohPlaying ? 'Reproduzindo' : 'Pausado') + '</b>' +
    ' · a = ' + ohNumber(oh.a) + ' m · ω = ' + ohNumber(oh.w) + ' rad/s · φ = ' + ohNumber(oh.phi) + ' rad' +
    '<br>t = ' + ohNumber(oh.t, 2) + ' s · posição = ' + ohNumber(x) + ' m · velocidade = ' + ohNumber(v) +
    ' m/s · aceleração = ' + ohNumber(acc) + ' m/s²' +
    '<br>Período = ' + ohNumber(OH_TAU / oh.w) + ' s · frequência = ' + ohNumber(oh.w / OH_TAU) + ' Hz' +
    ' · reprodução = ' + ohNumber(ohSpeed, 2) + '× (' + ohNumber(OH_RATE * ohSpeed) + ' s do modelo/s real)' +
    '<br>Verificações: ' + (checks ? '|posição| ≤ amplitude e aceleração = −ω² posição' : 'conferir valores') + selection);
}

// 6. INTERFACE — TÍTULO, CANVAS, CONTROLES, RESULTADOS, EXPLORAÇÃO
function ohInterface() {
  document.body.style.margin = '0'; document.body.style.background = '#000000';
  ohRoot = createDiv(); ohRoot.style('max-width', '1140px'); ohRoot.style('margin', 'auto');
  ohRoot.style('padding', '18px'); ohRoot.style('font-family', 'Arial, sans-serif');
  ohRoot.style('color', '#f5f5f5'); ohRoot.style('box-sizing', 'border-box');
  ohText('h1', 'Oscilações Harmônicas', ohRoot);
  ohText('p', 'Explore o movimento vertical e sua posição no tempo. Arraste P para escolher o instante; arraste o fundo para deslocar a imagem.', ohRoot);
  ohUI.canvasHost = createDiv(); ohUI.canvasHost.parent(ohRoot);
  const controls = createDiv(); controls.parent(ohRoot);
  controls.style('display', 'grid'); controls.style('gap', '12px'); controls.style('margin-top', '14px');
  const modelBox = ohGroup('Parâmetros do movimento', controls);
  ohUI.a = ohControl(modelBox, 'Amplitude (m)', 0, 20, oh.a, 1, 1, v => ohSetModel('a', v));
  ohUI.a.number.attribute('max', 1e6);
  ohUI.w = ohControl(modelBox, 'Frequência angular (rad/s)', 0.5, OH_TAU, oh.w, 'any', 0.01, v => ohSetModel('w', v));
  ohUI.phi = ohControl(modelBox, 'Fase inicial (rad)', 0, OH_TAU, oh.phi, 'any', 0.01, v => ohSetModel('phi', v));
  ohText('small', 'Amplitude ≥ 0 (teto numérico 1.000.000 m); ω entre 0,5 e 2π rad/s; φ entre 0 e 2π rad.', modelBox);
  const animation = ohGroup('Animação', controls);
  ohUI.t = ohControl(animation, 'Instante (s)', 0, OH_END, oh.t, 0.01, 0.01,
    v => { ohPlay(false); ohSetTime(v); });
  ohUI.speed = ohControl(animation, 'Velocidade de reprodução (×)', 0.1, 4, 1, 0.1, 0.1,
    v => { ohSpeed = v; ohSync(ohUI.speed, v); ohRefresh(); });
  const buttons = ohRow(animation);
  ohUI.play = ohButton('Reproduzir', buttons, () => ohPlay(!ohPlaying));
  ohButton('Reiniciar tempo', buttons, () => { ohSetTime(0); ohClock = performance.now(); });
  ohButton('Restaurar tudo', buttons, ohRestore);
  const view = ohGroup('Visualização e exportação', controls);
  ohUI.zoom = ohControl(view, 'Zoom de tela (×)', 0.25, 6, 1, 'any', 0.1, v => ohSetZoom(v));
  const tools = ohRow(view); ohButton('Centralizar', tools, ohCenter);
  ohButton('Exportar PNG', tools, ohExport);

  const layers = ohGroup('Camadas', controls); const layerRow = ohRow(layers);
  const labels = { axes: 'Eixos', grid: 'Grade', labels: 'Rótulos', guides: 'Guias de amplitude',
    curve: 'Curva completa', oscillator: 'Oscilador', point: 'Ponto P', connector: 'Ligação', trace: 'Trecho percorrido' };
  ohUI.layers = {};
  for (const [key, labelText] of Object.entries(labels)) {
    const box = createCheckbox(labelText, ohLayers[key]); box.parent(layerRow);
    box.changed(() => { ohLayers[key] = box.checked(); ohRefresh(); }); ohUI.layers[key] = box;
  }
  oceanLayout(ohRoot.elt,ohUI.canvasHost.elt,controls.elt);
  ohMessage = ohText('p', 'Use a roda do mouse sobre o canvas para zoom. A seleção de P pausa a animação.', ohRoot);
  ohText('h2', 'Parâmetros e resultados', ohRoot);
  ohPanel = createDiv(); ohPanel.parent(ohRoot); ohPanel.style('line-height', '1.8');
  ohText('h2', 'Modelo matemático', ohRoot);
  ohText('p', 'Posição: x(t) = a cos(ωt + φ). Velocidade: v(t) = −aω sen(ωt + φ). Aceleração: aₓ(t) = −ω²x(t). Período: T = 2π/ω. Frequência: f = ω/(2π). A amplitude a é o afastamento máximo do equilíbrio.', ohRoot);
  ohText('p', 'A posição horizontal do oscilador serve apenas à composição visual. No gráfico, a coordenada horizontal representa o tempo. A velocidade de reprodução modifica a apresentação; ω modifica o movimento físico. O intervalo 0 a 4π s se repete, podendo haver salto ao retornar ao início.', ohRoot);
  ohText('h2', 'Sugestões de exploração', ohRoot);
  const list = createElement('ol'); list.parent(ohRoot);
  for (const item of [
    'Amplitude: mantenha ω e φ fixos e varie a. Observe os extremos e confira que o período permanece constante.',
    'Frequência angular: compare ω = 1 e ω = 2 rad/s. Conte os ciclos no mesmo intervalo e confira que o período cai pela metade.',
    'Fase: pause em t = 0 e compare φ = 0, π/2 e π. Observe posições a, zero e −a.',
    'Velocidade e aceleração: arraste P até um extremo e até uma passagem pelo equilíbrio. Confira velocidade nula nos extremos e aceleração nula no equilíbrio.',
    'Reprodução e câmera: altere a velocidade, o zoom e o deslocamento. Verifique que o período físico calculado permanece o mesmo.'
  ]) ohText('li', item, list);
}
function ohText(tag, textValue, parent) {
  const element = createElement(tag, textValue); element.parent(parent);
  element.style('line-height', '1.6'); return element;
}
function ohGroup(title, parent) {
  const group = createElement('fieldset'); group.parent(parent);
  group.style('border', '1px solid #424b5c'); group.style('border-radius', '8px');
  group.style('padding', '12px'); group.style('min-width', '0');
  ohText('legend', title, group); return group;
}
function ohRow(parent) {
  const row = createDiv(); row.parent(parent); row.style('display', 'flex');
  row.style('gap', '12px'); row.style('flex-wrap', 'wrap'); row.style('align-items', 'center');
  row.style('margin', '8px 0'); return row;
}
function ohButton(title, parent, action) {
  const button = createButton(title); button.parent(parent);
  button.style('padding', '9px 14px'); button.style('cursor', 'pointer');
  button.mousePressed(action); return button;
}
function ohControl(parent, title, min, max, value, step, numberStep, action) {
  const row = ohRow(parent), label = createSpan(title); label.parent(row);
  label.style('width', '225px'); label.style('font-size', '14px');
  const range = createElement('input'); range.parent(row); range.attribute('type', 'range');
  for (const [key, val] of Object.entries({ min, max, step, 'aria-label': title })) range.attribute(key, val);
  range.value(value); range.style('flex', '1 1 160px');
  const number = createInput(String(value), 'number'); number.parent(row);
  for (const [key, val] of Object.entries({ min, max, step: numberStep, 'aria-label': title })) number.attribute(key, val);
  number.style('width', '100px'); number.style('padding', '7px');
  range.input(() => action(Number(range.value())));
  number.changed(() => {
    const v = Number(number.value()), upper = Number(number.elt.max);
    if (number.value().trim() === '' || !Number.isFinite(v) || v < min || v > upper) {
      ohMessage.html('Valor inválido para ' + title + ': use de ' + min + ' a ' + upper + '.');
      number.value(range.value()); return;
    }
    action(v);
  });
  return { range, number };
}

// 7. INTERAÇÃO, REDIMENSIONAMENTO E EXPORTAÇÃO
function ohWidth() { return Math.max(260, ohUI.canvasHost.elt.clientWidth); }
function ohHeight() { return Math.max(320, Math.min(600, window.innerHeight * 0.62)); }
function windowResized() {
  const center = ohWorld(ohView.cx, ohView.cy);
  resizeCanvas(ohWidth(), ohHeight()); ohLayout();
  ohPan.x = -(center.x - ohView.mx) * ohView.sx * ohZoom;
  ohPan.y = (center.y - ohView.my) * ohView.sy * ohZoom; ohRefresh();
}
function ohPointer(event) {
  const r = ohCanvas.elt.getBoundingClientRect();
  return { x: (event.clientX - r.left) * width / r.width,
    y: (event.clientY - r.top) * height / r.height };
}
function ohInside(p) {
  return p.x >= ohView.left && p.x <= ohView.right && p.y >= ohView.top && p.y <= ohView.bottom;
}
function ohDown(event) {
  if (event.button !== 0) return;
  const q = ohPointer(event); if (!ohInside(q)) return;
  const y = ohPosition(oh.t);
  const near = x => Math.hypot(q.x - ohX(x), q.y - ohY(y)) < 24;
  if (ohLayers.point && near(oh.t)) {
    ohSelected = 'P'; ohPlay(false); ohGesture = { mode: 'point' };
  } else if (ohLayers.oscillator && near(-4)) {
    ohSelected = 'Oscilador'; ohGesture = null; ohRefresh(); return;
  } else {
    ohSelected = ''; ohGesture = { mode: 'pan', x: q.x, y: q.y, px: ohPan.x, py: ohPan.y };
  }
  ohCanvas.elt.setPointerCapture(event.pointerId); event.preventDefault(); ohRefresh();
}
function ohMove(event) {
  if (!ohGesture) return; const q = ohPointer(event);
  if (ohGesture.mode === 'point') ohSetTime(ohWorld(q.x, q.y).x);
  else {
    ohPan.x = ohGesture.px + q.x - ohGesture.x;
    ohPan.y = ohGesture.py + q.y - ohGesture.y; ohRefresh();
  }
  event.preventDefault();
}
function ohUp() { ohGesture = null; }
function ohWheel(event) {
  const q = ohPointer(event); if (!ohInside(q)) return;
  event.preventDefault();
  // Limita a variação por evento, inclusive com rodas de alta resolução.
  ohSetZoom(ohZoom * Math.exp(ohClamp(-event.deltaY * 0.001, -0.5, 0.5)), q.x, q.y);
}
function ohExport() {
  // Exporta somente o canvas no estado atual, com título e camadas.
  if (!ohPlaying) redraw();
  saveCanvas(ohCanvas, 'Oscilacoes_Harmonicas', 'png');
  ohMessage.html('PNG exportado com a visualização atual.');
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
