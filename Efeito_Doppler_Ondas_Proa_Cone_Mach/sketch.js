// EFEITO DOPPLER, ONDAS DE PROA E CONE DE MACH — EXPLORADOR CONSOLIDADO
// Dependência: p5.js em modo global, com recursos DOM padrão.

// 1. CONSTANTES E PARÂMETROS
const DP = {
  xmin: -34.926338421559095, xmax: 35.38266829524305,
  ymin: -26.83027629812103, ymax: 27.52868598049334,
  tMin: 0, tMax: 20, cycleSeconds: 8, color: '#c74440'
};
let dp = { t: 18, u: 0.3, v: 1.4, T: 1.4, speed: 1 };
let dpPhase = 18, dpPlaying = false, dpLast = 0;
let dpEmissions = [], dpFronts = [], dpArrivalLists = [];
let dpFrameDirty = true, dpMap, dpRoot, dpBox, dpUI = {};
const DP_CENTER = { x: (DP.xmin + DP.xmax) / 2, y: (DP.ymin + DP.ymax) / 2 };
let dpView = { zoom: 1, cx: DP_CENTER.x, cy: DP_CENTER.y };
let dpLayers = { fronts: true, centers: true, source: true, observers: true,
  labels: true, axes: false, grid: false, trajectory: false, envelope: false,
  selection: false, arrivals: false };
let dpColors = { fronts: DP.color, source: DP.color, centers: DP.color,
  observers: '#ffffff', auxiliary: '#7b3fb5' };
let dpSelected = 0, dpDrag = null, dpReception = [], dpEnvelope = null;
let dpPanelKey = '';
const dpObservers = [{ x: 25, y: 0, name: 'O1' }, { x: -25, y: 0, name: 'O2' }];

// 2. MODELO MATEMÁTICO
function dpArrival(emission, observer, u, v) {
  return emission + Math.hypot(observer.x - u * emission, observer.y) / v;
}
function dpFrontModel(time, emissions, v) {
  return emissions.filter(e => e.time <= time + 1e-10).map(e => ({
    id: e.id, emission: e.time, x: e.x, y: 0,
    radius: v * Math.max(0, time - e.time)
  }));
}
function dpMach() { return dp.u / dp.v; }
function dpRegime() {
  if (Math.abs(dp.u - dp.v) < 1e-10) return 'u = v — regime limite';
  return dp.u < dp.v ? 'u < v — fonte mais lenta' : 'u > v — fonte mais rápida';
}

// 3. GERAÇÃO DOS OBJETOS E CACHES
// Recalcular somente quando u, v ou T mudarem.
function dpBuildModel() {
  const N = Math.floor(DP.tMax / dp.T + 1e-10);
  dpEmissions = Array.from({ length: N + 1 }, (_, j) => ({
    id: j, time: j * dp.T, x: dp.u * j * dp.T
  }));
  dpArrivalLists = dpObservers.map(o => dpEmissions.map(e => ({
    id: e.id, emission: e.time,
    time: dpArrival(e.time, o, dp.u, dp.v)
  })).sort((a, b) => a.time - b.time || a.id - b.id));
  dpSelected = Math.min(dpSelected, N);
  dpRebuildSelection(); dpBuildArrivalTable();
  dpFrameDirty = true;
}
function dpUpdateFronts() {
  if (!dpFrameDirty) return;
  dpFronts = dpFrontModel(dp.t, dpEmissions, dp.v);
  dpEnvelope = dpEnvelopeModel(dp.t, dp.u, dp.v);
  dpReception = dpArrivalLists.map(list => ({
    received: list.filter(a => a.time <= dp.t + 1e-10),
    next: list.find(a => a.time > dp.t + 1e-10),
    recent: list.filter(a => a.time > dp.t - 1 + 1e-10 && a.time <= dp.t + 1e-10)
  }));
  dpFrameDirty = false;
}

// 4. TRANSFORMAÇÃO ENTRE COORDENADAS MATEMÁTICAS E PIXELS
function dpLayout() {
  const spanX = (DP.xmax - DP.xmin) / dpView.zoom;
  const spanY = (DP.ymax - DP.ymin) / dpView.zoom;
  const scale = Math.min(width / spanX, height / spanY);
  dpMap = { scale, xmin: dpView.cx - spanX / 2, xmax: dpView.cx + spanX / 2,
    ymin: dpView.cy - spanY / 2, ymax: dpView.cy + spanY / 2,
    left: (width - spanX * scale) / 2, top: (height - spanY * scale) / 2,
    w: spanX * scale, h: spanY * scale };
}
function dpX(x) { return dpMap.left + (x - dpMap.xmin) * dpMap.scale; }
function dpY(y) { return dpMap.top + (dpMap.ymax - y) * dpMap.scale; }
function dpMathX(x) { return dpMap.xmin + (x - dpMap.left) / dpMap.scale; }
function dpMathY(y) { return dpMap.ymax - (y - dpMap.top) / dpMap.scale; }
function dpSize() {
  const w = Math.max(1, Math.floor(dpBox.elt.getBoundingClientRect().width));
  return { w, h: Math.max(1, Math.round(w * (DP.ymax - DP.ymin) / (DP.xmax - DP.xmin))) };
}

// 5. ANIMAÇÃO
// Fase contínua, t exibido inteiro. Ciclo nominal de 8/speed segundos.
// O arredondamento é uma convenção explícita da adaptação:
// os extremos permanecem metade do intervalo de um valor interior.
function dpAdvance(seconds) {
  if (!(seconds > 0)) return;
  const span = DP.tMax - DP.tMin;
  dpPhase = DP.tMin + ((dpPhase - DP.tMin + seconds * span / DP.cycleSeconds * dp.speed) % span);
  const next = Math.min(DP.tMax, Math.round(dpPhase + 1e-10));
  if (next !== dp.t) { dp.t = next; dpFrameDirty = true; }
}
function dpTick() {
  const now = performance.now();
  if (dpPlaying && !document.hidden) dpAdvance(Math.max(0, (now - dpLast) / 1000));
  dpLast = now;
}
function dpPlay(playing) {
  dpPlaying = playing; dpLast = performance.now();
  dpUI.play.html(dpPlaying ? 'Pausar' : 'Reproduzir');
  if (dpPlaying) loop(); else { noLoop(); redraw(); }
}
function dpSetTime(value) {
  // Ajuste manual pausa, mantendo os demais parâmetros.
  dp.t = value; dpPhase = value; dpFrameDirty = true;
  dpPlay(false);
}
function dpRestart() {
  dp.t = dpPhase = 0; dpFrameDirty = true; dpLast = performance.now();
  if (!dpPlaying) redraw();
}

// 6. DESENHO E CAMADAS
function setup() {
  dpBuildInterface();
  const size = dpSize(), canvas = createCanvas(size.w, size.h);
  canvas.parent(dpBox); canvas.style('display', 'block');
  canvas.elt.setAttribute('aria-label', 'Frentes circulares de uma fonte móvel. Clique perto de uma frente para selecioná-la; arraste para mover a câmera.');
  canvas.elt.style.touchAction = 'pan-y';
  pixelDensity(1); dpBuildModel(); dpLast = performance.now();
  document.addEventListener('visibilitychange', () => { dpLast = performance.now(); });
  noLoop();
}
function draw() {
  dpTick(); dpUpdateFronts(); dpLayout();
  background('#000000');
  const ctx = drawingContext;
  ctx.save(); ctx.beginPath(); ctx.rect(dpMap.left, dpMap.top, dpMap.w, dpMap.h); ctx.clip();
  dpDrawGrid();
  if (dpLayers.trajectory) {
    ctx.setLineDash([5, 4]); stroke('#b0b0b0'); strokeWeight(1);
    line(dpX(0), dpY(0), dpX(dp.u * dp.t), dpY(0)); ctx.setLineDash([]);
  }
  if (dpLayers.fronts) {
    noFill(); stroke(dpColors.fronts); strokeWeight(2);
    for (const front of dpFronts) if (front.radius > 0) circle(dpX(front.x), dpY(0), 2 * front.radius * dpMap.scale);
  }
  if (dpLayers.centers) {
    noStroke(); fill(dpColors.centers);
    for (const front of dpFronts) circle(dpX(front.x), dpY(0), 2);
  }
  if (dpLayers.envelope) dpDrawEnvelope();
  if (dpLayers.selection) dpDrawSelected();
  if (dpLayers.source) {
    noStroke(); fill(dpColors.source); circle(dpX(dp.u * dp.t), dpY(0), 4);
  }
  if (dpLayers.observers) {
    dpObservers.forEach((observer, i) => {
      const recent = dpLayers.arrivals && dpReception[i].recent.length > 0;
      if (recent) {
        noFill(); stroke('#18a999'); strokeWeight(3);
        circle(dpX(observer.x), dpY(0), 18);
      }
      noStroke(); fill(dpColors.observers); circle(dpX(observer.x), dpY(0), 8);
      if (dpLayers.labels) {
        fill('#ffffff'); textSize(12); textAlign(CENTER, TOP);
        text(observer.name, dpX(observer.x), dpY(0) + 9);
      }
    });
  }
  ctx.restore(); dpSyncInterface();
}
// Tangentes do modelo de emissão contínua, somente no trecho de história 0..t.
// Os extremos estão sobre a primeira frente, não em raios infinitos.
function dpEnvelopeModel(time, u, v) {
  if (u <= v + 1e-10) return null;
  return { tipX: u * time, x: v * v * time / u,
    y: v * time * Math.sqrt(Math.max(0, 1 - (v / u) ** 2)),
    angle: Math.asin(v / u) };
}
function dpDrawEnvelope() {
  const e = dpEnvelope;
  if (!e) return;
  const ctx = drawingContext; ctx.setLineDash([7, 4]);
  stroke(dpColors.auxiliary); strokeWeight(2.5);
  line(dpX(e.tipX), dpY(0), dpX(e.x), dpY(e.y));
  line(dpX(e.tipX), dpY(0), dpX(e.x), dpY(-e.y));
  ctx.setLineDash([]);
}
function dpDrawSelected() {
  const f = dpFronts.find(front => front.id === dpSelected);
  if (!f) return;
  const ctx = drawingContext; ctx.setLineDash([5, 4]);
  noFill(); stroke('#ffffff'); strokeWeight(2.5);
  circle(dpX(f.x), dpY(0), f.radius > 0 ? 2 * f.radius * dpMap.scale : 12);
  ctx.setLineDash([]);
  stroke(dpColors.auxiliary); strokeWeight(1.5);
  const q = f.radius / Math.sqrt(2);
  line(dpX(f.x), dpY(0), dpX(f.x + q), dpY(q));
  noStroke(); fill(dpColors.auxiliary); circle(dpX(f.x), dpY(0), 6);
}
function dpGridStep() {
  const target = 65 / dpMap.scale, power = 10 ** Math.floor(Math.log10(target));
  const r = target / power;
  return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 5 ? 5 : 10) * power;
}
function dpDrawGrid() {
  const step = dpGridStep(), startX = Math.ceil(dpMap.xmin / step) * step, startY = Math.ceil(dpMap.ymin / step) * step;
  if (dpLayers.grid) {
    stroke('#292929'); strokeWeight(0.7);
    for (let x = startX; x <= dpMap.xmax; x += step) line(dpX(x), dpMap.top, dpX(x), dpMap.top + dpMap.h);
    for (let y = startY; y <= dpMap.ymax; y += step) line(dpMap.left, dpY(y), dpMap.left + dpMap.w, dpY(y));
  }
  if (dpLayers.axes) {
    stroke('#999999'); strokeWeight(1);
    if (dpMap.ymin <= 0 && dpMap.ymax >= 0) line(dpMap.left, dpY(0), dpMap.left + dpMap.w, dpY(0));
    if (dpMap.xmin <= 0 && dpMap.xmax >= 0) line(dpX(0), dpMap.top, dpX(0), dpMap.top + dpMap.h);
    if (dpLayers.labels) {
      noStroke(); fill('#ffffff'); textSize(11); textAlign(CENTER, TOP);
      for (let x = startX; x <= dpMap.xmax; x += step) {
        if (dpLayers.observers && dpObservers.some(o => Math.abs(dpX(x) - dpX(o.x)) < 22)) continue;
        text(dpF(x, 1), dpX(x), dpClamp(dpY(0) + 4, dpMap.top + 2, dpMap.top + dpMap.h - 16));
      }
      textAlign(LEFT, CENTER);
      for (let y = startY; y <= dpMap.ymax; y += step) if (Math.abs(y) > 1e-8) text(dpF(y, 1), dpClamp(dpX(0) + 4, dpMap.left + 2, dpMap.left + dpMap.w - 38), dpY(y));
    }
  }
}

// 7. INTERFACE, ENTRADAS E EVENTOS
function dpBuildInterface() {
  document.body.style.margin = '0'; document.body.style.background = '#000'; document.body.style.color = '#fff';
  createElement('style', `
    #dp-explorer{max-width:1100px;margin:auto;padding:18px;font:16px/1.55 Arial,sans-serif;color:#fff}
    #dp-explorer *{box-sizing:border-box}#dp-explorer h1{text-align:center;font-size:clamp(23px,4vw,35px);line-height:1.2}
    #dp-explorer h2{font-size:23px;margin-top:28px}#dp-explorer p{margin:10px 0 18px}
    #dp-explorer fieldset{border:1px solid #555;border-radius:6px;margin:16px 0;padding:14px 16px}
    #dp-explorer legend{font-weight:bold;padding:0 8px}#dp-explorer label{display:block}
    #dp-explorer .dp-controls{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:16px}
    #dp-explorer input[type=range]{width:100%;display:block;margin:9px 0;accent-color:#e9b824}
    #dp-explorer button,#dp-explorer select,#dp-explorer input[type=number]{background:#222;color:#fff;border:1px solid #888;border-radius:4px;padding:9px;font:inherit}
    #dp-explorer input[type=number]{width:130px;max-width:100%}#dp-explorer button{cursor:pointer;margin:6px 9px 6px 0}
    #dp-explorer button:hover{background:#383838}#dp-explorer input[type=checkbox]{accent-color:#e9b824}
    #dp-explorer input[type=color]{width:52px;height:34px;vertical-align:middle;border:0;padding:0}
    #dp-explorer .dp-check{display:inline-block;margin:6px 14px 6px 0}#dp-explorer .dp-check label{display:inline}
    #dp-explorer .dp-color{display:inline-block;margin:8px 14px 8px 0}#dp-explorer .dp-color label{display:inline}
    #dp-explorer .dp-status{color:#ffe08a;min-height:25px}#dp-explorer .dp-panel{overflow-wrap:anywhere}
    #dp-explorer .dp-table{max-height:300px;overflow:auto;margin:14px 0;border:1px solid #555}
    #dp-explorer table{border-collapse:collapse;width:100%;font-size:14px}#dp-explorer th,#dp-explorer td{padding:8px;border-bottom:1px solid #444;text-align:right}
    #dp-explorer th{background:#242424;position:sticky;top:0}#dp-explorer summary{cursor:pointer;font-weight:bold}
    #dp-explorer a{color:#8edbd6}#dp-explorer :focus-visible{outline:3px solid #e9b824;outline-offset:3px}
    #dp-explorer li{margin-bottom:14px}@media(max-width:500px){#dp-explorer{padding:12px}#dp-explorer fieldset{padding:10px}}
  `);
  dpRoot = createDiv(); dpRoot.id('dp-explorer');
  createElement('h1', 'Efeito Doppler, Ondas de Proa e Cone de Mach').parent(dpRoot);
  waveLayout(dpRoot);
  createP('Acompanhe uma fonte móvel, as frentes emitidas e suas chegadas a dois observadores. Compare os regimes u < v, u = v e u > v.').class("intro").parent(waveNotes);
  dpBox = waveHost; dpBox.style('width', '100%');
  const model = dpGroup('Parâmetros do modelo'), parameters = createDiv().class('dp-controls').parent(model);
  dpSlider(parameters, 'u', 'Velocidade da fonte u', 0, 1.5, 0.1, () => { dpBuildModel(); dpRefresh(); });
  dpSlider(parameters, 'v', 'Velocidade da onda v', 0.2, 2, 0.1, () => { dpBuildModel(); dpRefresh(); });
  dpSlider(parameters, 'T', 'Intervalo de emissão T', 0.5, 4, 0.1, () => { dpBuildModel(); dpRefresh(); });
  createButton('Exemplo u < v').parent(model).mousePressed(() => dpPreset(0.3, 1.4));
  createButton('Exemplo u = v').parent(model).mousePressed(() => dpPreset(1.5, 1.5));
  createButton('Exemplo u > v').parent(model).mousePressed(() => dpPreset(1.5, 1));
  createP('Unidades físicas não declaradas: u e v são distância/tempo; T é tempo. Os exemplos pausam e alteram somente u e v. Mudar u, v ou T recalcula a história inteira com parâmetros constantes.').parent(waveNotes);
  const animation = dpGroup('Animação'), timing = createDiv().class('dp-controls').parent(animation);
  waveSide.elt.prepend(animation.elt);
  dpSlider(timing, 't', 'Parâmetro temporal t₀', 0, 20, 1, () => dpSetTime(dp.t));
  dpSlider(timing, 'speed', 'Velocidade de reprodução', 0.5, 2, 0.1, () => { dpLast = performance.now(); dpRefresh(); });
  dpUI.play = createButton('Reproduzir').parent(animation); dpUI.play.mousePressed(() => dpPlay(!dpPlaying));
  createButton('Reiniciar em t₀ = 0').parent(animation).mousePressed(dpRestart);
  createButton('Etapa anterior').parent(animation).mousePressed(() => dpSetTime(Math.max(0, dp.t - 1)));
  createButton('Próxima etapa').parent(animation).mousePressed(() => dpSetTime(Math.min(20, dp.t + 1)));
  createP('Ajustar t₀ ou avançar uma etapa pausa. Reiniciar conserva pausa ou reprodução. O ciclo é crescente e repetitivo, com reinício da apresentação em zero.').parent(waveNotes);
  const camera = dpGroup('Visualização'), view = createDiv().class('dp-controls').parent(camera);
  dpCameraControl(view, 'zoom', 'Zoom', 0.5, 8, 0.1);
  dpCameraControl(view, 'cx', 'Centro horizontal', -100, 100, 0.1);
  dpCameraControl(view, 'cy', 'Centro vertical', -100, 100, 0.1);
  createButton('Centralizar').parent(camera).mousePressed(dpCenter);
  createP('Arraste para deslocar e use a roda para zoom. No celular, use os controles de câmera. A câmera não muda velocidades, raios ou chegadas.').parent(waveNotes);
  const layers = dpGroup('Camadas'); dpUI.layers = {};
  for (const [key, title] of Object.entries({ fronts:'Frentes', centers:'Centros emitidos', source:'Fonte atual', observers:'Observadores', labels:'Rótulos', axes:'Eixos', grid:'Grade', trajectory:'Trajetória', envelope:'Envoltória de Mach', selection:'Destacar frente selecionada', arrivals:'Realçar chegadas da etapa' })) {
    const check = createCheckbox(title, dpLayers[key]).parent(layers).class('dp-check');
    check.changed(() => { dpLayers[key] = check.checked(); dpRefresh(); }); dpUI.layers[key] = check;
  }
  createP('O realce verde identifica chegadas no intervalo (t₀ − 1,t₀]. A envoltória tracejada é uma extensão analítica, disponível somente para u > v.').parent(waveNotes);
  const colors = dpGroup('Cores'); dpUI.palette = createSelect().parent(colors); dpUI.palette.attribute('aria-label', 'Paleta');
  ['Desmos', 'Bauhaus', 'Personalizada'].forEach(name => dpUI.palette.option(name)); dpUI.pickers = {};
  for (const [key, title] of Object.entries({ fronts:'Frentes', source:'Fonte', centers:'Centros', observers:'Observadores', auxiliary:'Auxiliares' })) {
    const row = createDiv().class('dp-color').parent(colors); createSpan(title + ' ').parent(row);
    const picker = createColorPicker(dpColors[key]).parent(row); picker.attribute('aria-label', 'Cor de ' + title);
    picker.input(() => { dpColors[key] = picker.value(); dpUI.palette.value('Personalizada'); dpRefresh(); }); dpUI.pickers[key] = picker;
  }
  dpUI.palette.changed(dpPalette);
  const inspect = dpGroup('Inspeção das frentes'); dpUI.selected = createSelect().parent(inspect);
  dpUI.selected.attribute('aria-label', 'Frente selecionada');
  dpUI.selected.changed(() => { dpSelected = Number(dpUI.selected.value()); dpEnableSelection(); });
  createP('Clique perto de uma frente visível ou escolha sua emissão. O painel mantém a identidade selecionada, mesmo quando a frente ainda não nasceu.').parent(waveNotes);
  const files = dpGroup('Configuração e exportação');
  createButton('Restaurar configuração inicial').parent(files).mousePressed(dpRestore);
  createButton('Exportar PNG').parent(files).mousePressed(() => saveCanvas('efeito-doppler-ondas-proa-cone-mach', 'png'));
  if (typeof location !== 'undefined' && location.hostname.endsWith('.chatgpt.site')) createA('./sketch.js', 'Baixar sketch.js').parent(files).attribute('download', 'sketch.js');
  dpUI.status = createDiv().class('dp-status').parent(dpRoot); dpUI.status.attribute('role', 'status');
  createElement('h2', 'Parâmetros e resultados').parent(dpRoot);
  dpUI.panel = createDiv().class('dp-panel').parent(dpRoot);
  dpUI.detail = createElement('details').parent(dpRoot);
  createElement('summary', 'Tabela de chegadas previstas').parent(dpUI.detail);
  createP('Cada linha registra uma emissão até E ≤ 20. As chegadas podem ultrapassar o fim da animação. A tabela está em ordem de emissão; os contadores usam a ordem de recepção.').parent(dpUI.detail);
  dpUI.table = createDiv().class('dp-table').parent(dpUI.detail); dpUI.table.attribute('tabindex', '0'); dpUI.table.attribute('aria-label', 'Tabela de chegadas, com rolagem');
  dpExplanation();
}
function dpGroup(title) {
  const group = createElement('fieldset').parent(waveSide); createElement('legend', title).parent(group); return group;
}
function dpMessage(message) { dpUI.status.html(message); }
function dpMakeControl(parent, key, title, min, max, step, value, continuous, changed) {
  const row = createDiv().parent(parent), label = createElement('label').parent(row);
  const slider = createSlider(min, max, value, step).parent(row); slider.id('dp-' + key); label.attribute('for', 'dp-' + key);
  const input = createInput(String(value), 'number').parent(row);
  input.attribute('min', min); input.attribute('max', max); input.attribute('step', continuous ? 'any' : step); input.attribute('aria-label', title);
  dpUI[key] = { slider, input, label, title, min, max, step };
  slider.input(() => { const v = Number(slider.value()); input.value(v); dpMessage(''); changed(v); });
  input.changed(() => {
    const raw = input.value(), value = Number(raw), q = (value - min) / step;
    if (raw.trim() === '' || !Number.isFinite(value) || value < min || value > max || (!continuous && Math.abs(q - Math.round(q)) > 1e-6)) {
      dpMessage(`${title}: use valores de ${min} a ${max}${continuous ? '.' : ', em passos de ' + step + '.'}`); return;
    }
    slider.value(value); dpMessage(''); changed(value);
  });
}
function dpSlider(parent, key, title, min, max, step, changed) {
  dpMakeControl(parent, key, title, min, max, step, dp[key], false, value => { dp[key] = value; changed(); });
}
function dpCameraControl(parent, key, title, min, max, step) {
  dpMakeControl(parent, key, title, min, max, step, dpView[key], true, value => { dpView[key] = value; dpRefresh(); });
}
function dpRebuildSelection() {
  if (!dpUI.selected || dpUI.selectionT === dp.T) return;
  dpUI.selected.elt.innerHTML = '';
  for (const e of dpEmissions) dpUI.selected.option(`Frente ${e.id + 1} — emissão E = ${dpF(e.time, 2)}`, String(e.id));
  dpUI.selected.value(String(dpSelected)); dpUI.selectionT = dp.T;
}
function dpBuildArrivalTable() {
  if (!dpUI.table) return;
  let html = '<table><thead><tr><th scope="col">Frente</th><th scope="col">Emissão E</th><th scope="col">Centro x</th><th scope="col">Chegada O1</th><th scope="col">Chegada O2</th></tr></thead><tbody>';
  for (const e of dpEmissions) html += `<tr><td>${e.id + 1}</td><td>${dpF(e.time)}</td><td>${dpF(e.x)}</td><td>${dpF(dpArrival(e.time, dpObservers[0], dp.u, dp.v))}</td><td>${dpF(dpArrival(e.time, dpObservers[1], dp.u, dp.v))}</td></tr>`;
  dpUI.table.html(html + '</tbody></table>');
}
function dpRefresh() { if (!dpPlaying) redraw(); }
function dpF(value, digits = 4) { return (Math.abs(value) < 0.5 * 10 ** -digits ? 0 : value).toFixed(digits); }
function dpSyncInterface() {
  for (const key of ['u', 'v', 'T', 't', 'speed', 'zoom', 'cx', 'cy']) {
    const value = key in dp ? dp[key] : dpView[key], ui = dpUI[key];
    if (ui.last === value) continue;
    ui.last = value; ui.slider.value(value);
    if (document.activeElement !== ui.input.elt) ui.input.value(key === 'cx' || key === 'cy' ? dpF(value, 5) : value);
    ui.label.html(`${ui.title}: ${dpF(value, key === 't' ? 0 : key === 'cx' || key === 'cy' || key === 'zoom' ? 2 : 1)}${key === 'speed' || key === 'zoom' ? '×' : ''} (${ui.min} a ${ui.max})`);
  }
  const signature = JSON.stringify([dp, dpPlaying, dpSelected, dpLayers.selection, dpLayers.envelope, dpLayers.arrivals]);
  if (signature === dpPanelKey) return;
  dpPanelKey = signature;
  const M = dpMach(), critical = Math.abs(dp.u - dp.v) < 1e-10;
  let frequency;
  if (critical) frequency = 'Ramo de aproximação: limite singular; sem frequência finita. Emissões anteriores à passagem por O1 chegam simultaneamente no modelo ideal.';
  else if (dp.u > dp.v) frequency = 'u > v: a fórmula de aproximação não representa uma frequência negativa. A ordem das chegadas pode inverter; consulte a tabela.';
  else frequency = `Ramo de aproximação: f = ${dpF(dp.v / (dp.T * (dp.v - dp.u)))}; válido para emissões com uE < 25. Espaçamento dianteiro: (v − u)T = ${dpF((dp.v - dp.u) * dp.T)}.`;
  const angle = dp.u > dp.v + 1e-10 ? `Semiângulo μ = arcsen(v/u) = ${dpF(Math.asin(dp.v / dp.u) * 180 / Math.PI, 2)}°.` : 'Ângulo de Mach definido neste explorador somente para u > v.';
  const reception = dpReception.map((r, i) => `${dpObservers[i].name}: ${r.received.length} frentes recebidas; primeira chegada prevista ${dpF(dpArrivalLists[i][0].time)}; ${r.recent.length} chegadas em (t₀ − 1,t₀].<br>` +
    (r.next ? `Próxima chegada: ${dpF(r.next.time)}, emissão E = ${dpF(r.next.emission)}${r.next.time > 20 ? ' — fora do intervalo da animação' : ''}.` : 'Todas as emissões desta sequência já chegaram.')).join('<br>');
  const e = dpEmissions[dpSelected], f = dpFronts.find(front => front.id === dpSelected);
  const selected = dpLayers.selection ? `<hr><b>Frente ${dpSelected + 1}</b>: emissão E = ${dpF(e.time)}; centro C = (${dpF(e.x)},0).<br>` +
    (f ? `Idade = ${dpF(dp.t - e.time)}; raio = ${dpF(f.radius)}; diâmetro = ${dpF(2 * f.radius)}.<br>
      Equação: (x − ${dpF(e.x)})² + y² = ${dpF(f.radius ** 2)}. ${f.radius === 0 ? 'Caso degenerado: raio zero.' : ''}<br>` : 'Frente ainda não emitida neste instante; não se desenha um raio negativo.<br>') +
    `Chegadas: O1 em ${dpF(dpArrival(e.time, dpObservers[0], dp.u, dp.v))}; O2 em ${dpF(dpArrival(e.time, dpObservers[1], dp.u, dp.v))}.` : '';
  dpUI.panel.html(`${dpPlaying ? 'Reproduzindo' : 'Pausado'} · ${dpRegime()} · M = u/v = ${dpF(M)}.<br>
    t₀ = ${dp.t}; F = (${dpF(dp.u * dp.t)},0); u = ${dpF(dp.u, 1)}; v = ${dpF(dp.v, 1)}; T = ${dpF(dp.T, 1)}; f₀ = 1/T = ${dpF(1 / dp.T)}.<br>
    Emissões potenciais: ${dpEmissions.length}; frentes ativas: ${dpFronts.length}; raios positivos: ${dpFronts.filter(f => f.radius > 0).length}.<br>
    Ciclo nominal: ${dpF(DP.cycleSeconds / dp.speed, 2)} s reais; taxa nominal: ${dpF(2.5 * dp.speed, 2)} unidades de t₀/s real.
    <hr>${frequency}<br>Ramo de afastamento: f = ${dpF(dp.v / (dp.T * (dp.v + dp.u)))}; espaçamento (v + u)T = ${dpF((dp.v + dp.u) * dp.T)}.
    Aplica-se a O2 e às emissões posteriores à passagem por O1.<br>
    ${dp.u * dp.t >= 25 ? 'A fonte já alcançou ou ultrapassou O1. Não se atribui a ele uma única frequência de aproximação.<br>' : ''}${angle}<br>
    ${dpLayers.envelope && dp.u <= dp.v + 1e-10 ? 'A camada de envoltória está ativada, mas não desenha segmentos para u ≤ v.<br>' : ''}
    <hr>Chegada da emissão E = 0 aos dois observadores: 25/v = ${dpF(25 / dp.v)}.<br>${reception}
    ${selected}<hr>Unidades físicas não declaradas. Tempos de chegada corrigidos pela distância ao centro de cada emissão; não se calculam amplitude, pressão ou intensidade.`);
}

// 8. CÂMERA, SELEÇÃO, CORES E RESTAURAÇÃO
function dpClamp(value, min, max) { return Math.min(max, Math.max(min, value)); }
function dpInside(x, y) { return dpMap && x >= dpMap.left && x <= dpMap.left + dpMap.w && y >= dpMap.top && y <= dpMap.top + dpMap.h; }
function dpCenter() { dpView.zoom = 1; dpView.cx = DP_CENTER.x; dpView.cy = DP_CENTER.y; dpRefresh(); }
function dpEnableSelection() { dpLayers.selection = true; dpUI.layers.selection.checked(true); dpRefresh(); }
function dpPreset(u, v) { dp.u = u; dp.v = v; dpBuildModel(); dpMessage(''); dpPlay(false); }
function dpPalette() {
  if (dpUI.palette.value() === 'Personalizada') return;
  dpColors = dpUI.palette.value() === 'Bauhaus'
    ? { fronts: '#d63132', source: '#e9b824', centers: '#2866c7', observers: '#e9b824', auxiliary: '#27b9b3' }
    : { fronts: DP.color, source: DP.color, centers: DP.color, observers: '#ffffff', auxiliary: '#7b3fb5' };
  for (const key of Object.keys(dpColors)) dpUI.pickers[key].value(dpColors[key]); dpRefresh();
}
function dpRestore() {
  dpPlaying = false; noLoop(); dpUI.play.html('Reproduzir');
  dp = { t: 18, u: 0.3, v: 1.4, T: 1.4, speed: 1 }; dpPhase = 18;
  dpView = { zoom: 1, cx: DP_CENTER.x, cy: DP_CENTER.y };
  dpLayers = { fronts: true, centers: true, source: true, observers: true, labels: true,
    axes: false, grid: false, trajectory: false, envelope: false, selection: false, arrivals: false };
  dpColors = { fronts: DP.color, source: DP.color, centers: DP.color, observers: '#ffffff', auxiliary: '#7b3fb5' };
  dpSelected = 0; dpDrag = null; dpUI.selected.value('0'); dpUI.palette.value('Desmos');
  for (const key of Object.keys(dpLayers)) dpUI.layers[key].checked(dpLayers[key]);
  for (const key of Object.keys(dpColors)) dpUI.pickers[key].value(dpColors[key]);
  dpUI.selectionT = null; dpLast = performance.now(); dpPanelKey = '';
  for (const key of ['u', 'v', 'T', 't', 'speed', 'zoom', 'cx', 'cy']) {
    const value = key in dp ? dp[key] : dpView[key];
    dpUI[key].last = undefined; dpUI[key].slider.value(value); dpUI[key].input.value(value);
  }
  dpBuildModel(); dpMessage(''); redraw();
}
function mousePressed() {
  if (!dpInside(mouseX, mouseY)) return;
  dpDrag = { x: mouseX, y: mouseY, cx: dpView.cx, cy: dpView.cy, moved: false };
}
function mouseDragged() {
  if (!dpDrag) return;
  const dx = mouseX - dpDrag.x, dy = mouseY - dpDrag.y;
  if (Math.hypot(dx, dy) < 4 && !dpDrag.moved) return;
  dpDrag.moved = true;
  dpView.cx = dpClamp(dpDrag.cx - dx / dpMap.scale, -100, 100);
  dpView.cy = dpClamp(dpDrag.cy + dy / dpMap.scale, -100, 100); dpRefresh(); return false;
}
function mouseReleased() {
  if (!dpDrag) return;
  if (!dpDrag.moved && dpInside(mouseX, mouseY) && dpLayers.fronts) {
    const x = dpMathX(mouseX), y = dpMathY(mouseY); let best = null, distance = 12;
    for (const front of dpFronts) {
      const d = Math.abs(Math.hypot(x - front.x, y) - front.radius) * dpMap.scale;
      if (d < distance) { distance = d; best = front; }
    }
    if (best) { dpSelected = best.id; dpUI.selected.value(String(best.id)); dpEnableSelection(); }
  }
  dpDrag = null;
}
function mouseWheel(event) {
  if (!dpInside(mouseX, mouseY)) return;
  const x = dpMathX(mouseX), y = dpMathY(mouseY);
  dpView.zoom = dpClamp(dpView.zoom * Math.exp(-event.delta * 0.001), 0.5, 8); dpLayout();
  dpView.cx = dpClamp(dpView.cx + x - dpMathX(mouseX), -100, 100);
  dpView.cy = dpClamp(dpView.cy + y - dpMathY(mouseY), -100, 100); dpRefresh(); return false;
}
function windowResized() {
  if (!dpBox) return;
  const size = dpSize(); resizeCanvas(size.w, size.h, true); dpRefresh();
}

// 9. EXPLICAÇÃO MATEMÁTICA E ATIVIDADES
function dpExplanation() {
  createElement('h2', 'Modelo matemático').parent(dpRoot);
  createP('A fonte ocupa F = (ut₀,0). Emissões Eⱼ = jT, com j = 0,…,floor(20/T), geram frentes de centro Cⱼ = (uEⱼ,0) e raio Rⱼ = v(t₀ − Eⱼ), somente para t₀ ≥ Eⱼ. Cada centro fica fixo no meio; a fonte continua em movimento. Em T = 0,5 existem 41 emissões potenciais, incluindo E = 0.').parent(dpRoot);
  createP('As chegadas são aᵢⱼ = Eⱼ + distância(Cⱼ,Oᵢ)/v. Para a emissão inicial na origem, os dois observadores recebem essa frente em 25/v. Isso corrige as expressões 25/(v ± u) do documento original. Em u > v, a primeira emissão pode não ser a primeira recebida. A tabela registra todos os tempos previstos, inclusive além de t₀ = 20.').parent(dpRoot);
  createP('Para emissões anteriores à passagem por O1, a₁ = 25/v + E(1 − u/v). Se u < v, o intervalo entre chegadas é T(1 − u/v), e f = v/[T(v − u)]. Para O2, a₂ = 25/v + E(1 + u/v), com f = v/[T(v + u)]. Após a passagem por O1, as emissões posteriores também pertencem ao ramo de afastamento. Uma frequência de ramo não significa que o observador já recebeu um trem periódico.').parent(dpRoot);
  createP('Quando u = v, os pontos mais avançados de todas as frentes coincidem com a fonte: uE + v(t₀ − E) = ut₀. As chegadas do ramo anterior são simultâneas no modelo ideal, sem frequência finita. Quando u > v, a fonte ultrapassa as frentes; o semiângulo é μ = arcsen(v/u). A envoltória opcional desenha somente os segmentos tangentes compatíveis com emissões desde t₀ = 0. As emissões são discretas; a envoltória corresponde à idealização contínua.').parent(dpRoot);
  createP('O canvas é bidimensional: o cone de Mach aparece em seção. Não se calculam pressão, intensidade, amplitude ou formação não linear de choque. Unidades físicas não declaradas: se as coordenadas forem metros e o tempo do modelo segundos, u e v serão m/s e f será Hz. Essa é uma convenção de interpretação.').parent(dpRoot);
  createP('O relógio interno é contínuo, mas t₀ exibido é inteiro. Em 1×, o ciclo nominal de 20 unidades dura 8 s reais. O arredondamento dá permanência menor aos extremos; a temporização exata do Desmos não foi medida. Emissões entre inteiros podem surgir com raio positivo. O tempo de aba oculta é excluído. A volta a zero reinicia a simulação, sem representar contração das ondas.').parent(dpRoot);
  createElement('h2', 'Sugestões de exploração').parent(dpRoot);
  const list = createElement('ol').parent(dpRoot);
  [
    'Doppler abaixo do limiar: restaure e compare u = 0 e u = 0,3, mantendo v = 1,4 e T = 1,4. Observe centros e espaçamentos. Verifique (v − u)T = 1,54 à frente e (v + u)T = 2,38 atrás para u = 0,3. Compare as frequências dos ramos com f₀ = 1/T.',
    'Regime limite: escolha u = v = 1,5 e T = 1. Compare as etapas t₀ = 16 e 17, com realce de chegadas ativado. As emissões anteriores à passagem por O1 chegam em 25/1,5 ≈ 16,6667. Investigue a coincidência dos pontos dianteiros e por que a fórmula de aproximação se torna singular.',
    'Cone de Mach: escolha u = 1,5, v = 1 e t₀ = 18. Ative a envoltória e selecione uma frente. Confira M = 1,5 e μ ≈ 41,81°. Compare a tangência dos segmentos e a posição da fonte à frente dos círculos. A envoltória começa nas tangências com a primeira frente, sem extensão infinita para trás.',
    'Ordem de chegada: com u = 1,5, v = 1 e T = 1,4, abra a tabela. A emissão E = 0 chega a O1 em 25, mas a emissão E = 16,8 chega em 17. Compare com u < v e explique a mudança na ordem de recepção. Reduza T para 0,5 e verifique as 41 emissões potenciais.',
    'Modelo, câmera e reprodução: pause e registre o raio e as chegadas de uma frente selecionada. Altere zoom, centro, paleta e camadas: os valores matemáticos permanecem iguais. Compare reprodução em 0,5×, 1× e 2×: os ciclos duram 16, 8 e 4 segundos reais, sem mudar u/v ou os tempos calculados no modelo.'
  ].forEach(item => createElement('li', item).parent(list));
}


// A visualização e os controles compartilham a primeira linha.
let waveHost, waveSide, waveNotes;
function waveLayout(root) {
  createElement('style', `
    html{scrollbar-gutter:stable}
    #dp-explorer{box-sizing:border-box;max-width:1640px;margin:auto;padding:24px;background:#000;overflow-wrap:anywhere}
    #dp-explorer h1{margin:0 0 22px;font:normal clamp(26px,3vw,40px)/1.2 Georgia,serif}
    #dp-explorer .work{display:grid;grid-template-columns:minmax(0,1fr) 350px;align-items:start;gap:20px;margin-bottom:18px}
    #dp-explorer .visual{min-width:0;position:sticky;top:16px;background:#000;box-shadow:0 0 0 1px #455668;border-radius:7px;overflow:hidden}
    #dp-explorer .visual canvas{display:block;max-width:100%;border:0;touch-action:none}
    #dp-explorer .side{contain:size;align-self:stretch;min-height:340px;min-width:0;max-height:min(750px,calc(100dvh - 48px));overflow-y:auto;scrollbar-gutter:stable;padding:4px 7px 4px 3px;scrollbar-color:#607b92 #101823}
    #dp-explorer .side fieldset,#dp-explorer .side section{min-width:0;margin:0 0 12px;padding:14px;background:#151e2a;border:1px solid #384b60;border-radius:7px}
    #dp-explorer .side h2,#dp-explorer .side legend{font:bold 17px/1.3 Arial,sans-serif;color:#f2f6fa}
    #dp-explorer .side input,#dp-explorer .side select,#dp-explorer .side button{max-width:100%;min-width:0}
    #dp-explorer .side input[type=number]{flex-shrink:0}
    #dp-explorer .side .groups{display:block;margin:0}
    #dp-explorer .side .buttons{margin-bottom:4px}
    #dp-explorer .side button,#dp-explorer .side select,#dp-explorer .side input[type=number]{background:#09111b;border-color:#506579}
    #dp-explorer .side button:hover{background:#30475e}
    #dp-explorer .side :focus-visible{outline:2px solid #ffd35e;outline-offset:2px}
    #dp-explorer .notes{line-height:1.55;color:#cedbe7;margin-top:14px}
    #dp-explorer .notes p,#dp-explorer .notes small{display:block;margin:6px 0;font-size:15px;color:inherit}
    #dp-explorer .notes .intro{text-align:left;margin:0 0 10px;font-size:17px}
    @media(max-width:800px){
      #dp-explorer{padding:16px 12px}
      #dp-explorer .work{grid-template-columns:minmax(0,1fr);gap:14px}
      #dp-explorer .visual{position:static}
      #dp-explorer .side{contain:none;min-height:0;max-height:none;overflow:visible;padding:0}
    }
  `);
  const work=createDiv().class('work').parent(root);
  waveHost=createDiv().class('visual').parent(work);
  waveSide=createElement('aside').class('side').attribute('aria-label','Controles do explorador').parent(work);
  waveNotes=createDiv().class('notes').parent(root);
}
