// Ondas circulares progressivas — explorador consolidado.
// Cole em sketch.js. Dependência: p5.js com DOM.

// 1. CONSTANTES E PARÂMETROS
const CP = {
  xmin: -36.91415346079947, xmax: 37.789166539200565,
  ymin: -27.349931904466246, ymax: 28.65006809553371,
  min: 0, max: 27, initial: 7, period: 8,
  color: '#c74440'
};
let cpTime = CP.initial, cpPhase = CP.initial;
let cpSpeed = 1, cpPlaying = false, cpLast = 0;
let cpUniform = true;
let cpReferences = [], cpFronts = [], cpDirty = true;
let cpRoot, cpBox, cpUI = {}, cpMap;
const CP_CENTER = { x: (CP.xmin + CP.xmax) / 2, y: (CP.ymin + CP.ymax) / 2 };
let cpView = { zoom: 1, cx: CP_CENTER.x, cy: CP_CENTER.y };
let cpLayers = { fronts: true, references: true, origin: true, axes: false, grid: false, labels: false, selection: false };
let cpColors = { fronts: '#c74440', references: '#c74440', origin: '#c74440' };
let cpSelected = 0, cpDrag = null;

// 2. MODELO MATEMÁTICO
// Condições originais: emissões em 2 e 4 usam >; demais usam ≥.
function cpModel(t) {
  const fronts = [];
  for (let j = 0; j < 14; j++) {
    const emission = 2 * j;
    const active = j === 0 ||
      ((j === 1 || j === 2) ? t > emission : t >= emission);
    if (active) fronts.push({ id: j, emission, radius: t - emission });
  }
  return fronts;
}

// 3. GERAÇÃO DOS OBJETOS — unidades matemáticas
function cpGenerateReferences() {
  cpReferences = Array.from({ length: 28 }, (_, radius) => ({ radius }));
}
function cpUpdateData() {
  if (!cpDirty) return;
  cpFronts = cpModel(cpTime);
  cpDirty = false;
}

// 4. TRANSFORMAÇÃO ENTRE COORDENADAS MATEMÁTICAS E PIXELS
function cpLayout() {
  const pad = 16;
  const spanX = (CP.xmax - CP.xmin) / cpView.zoom;
  const spanY = (CP.ymax - CP.ymin) / cpView.zoom;
  let sx = (width - 2 * pad) / spanX, sy = (height - 2 * pad) / spanY;
  if (cpUniform) sx = sy = Math.min(sx, sy);
  cpMap = { sx, sy, xmin: cpView.cx - spanX / 2, ymax: cpView.cy + spanY / 2,
    left: (width - sx * spanX) / 2, top: (height - sy * spanY) / 2,
    w: sx * spanX, h: sy * spanY };
}
function cpScreenX(x) { return cpMap.left + (x - cpMap.xmin) * cpMap.sx; }
function cpScreenY(y) { return cpMap.top + (cpMap.ymax - y) * cpMap.sy; }
function cpMathX(px) { return cpMap.xmin + (px - cpMap.left) / cpMap.sx; }
function cpMathY(py) { return cpMap.ymax - (py - cpMap.top) / cpMap.sy; }

// 5. ANIMAÇÃO — relógio contínuo, parâmetro exibido inteiro
function cpAdvance(seconds) {
  if (!(seconds > 0)) return;
  const span = CP.max - CP.min;
  cpPhase = CP.min +
    ((cpPhase - CP.min + seconds * span / CP.period * cpSpeed) % span);
  const next = Math.round(cpPhase + 1e-10); // tolerância no limite entre dois inteiros
  if (next !== cpTime) { cpTime = next; cpDirty = true; }
}
function cpTick() {
  const now = performance.now();
  if (cpPlaying && !document.hidden) cpAdvance((now - cpLast) / 1000);
  cpLast = now;
}
function cpPlay(value) {
  if (cpPlaying) cpTick();
  cpPlaying = value;
  cpLast = performance.now();
  cpUI.play.html(value ? 'Pausar' : 'Reproduzir');
  if (value) loop();
  else { noLoop(); redraw(); }
}
function cpRefresh() { if (!cpPlaying) redraw(); }
function cpSetTime(value) {
  if (!Number.isInteger(value) || value < CP.min || value > CP.max) return;
  cpPlay(false);
  cpTime = cpPhase = value;
  cpDirty = true;
  cpRefresh();
}
function cpRestart() {
  cpTime = cpPhase = CP.min;
  cpLast = performance.now();
  cpDirty = true;
  cpRefresh(); // mantém o estado de reprodução ou pausa
}

// 6. DESENHO
function setup() {
  pixelDensity(Math.min(window.devicePixelRatio || 1, 2));
  cpBuildInterface();
  const size = cpSize();
  const canvas = createCanvas(size.w, size.h).parent(cpBox);
  canvas.elt.style.touchAction = 'none';
  canvas.elt.setAttribute('aria-label', 'Frentes circulares progressivas emitidas pela origem');
  cpLayout();
  cpGenerateReferences();
  cpLast = performance.now();
  noLoop(); // inicia pausado em t₀ = 7
  document.addEventListener('visibilitychange', () => {
    cpLast = performance.now(); // descarta o tempo da aba oculta
  });
}
function draw() {
  if (cpPlaying) cpTick();
  cpUpdateData();
  background(0);
  cpDrawGrid();
  push(); drawingContext.beginPath();
  drawingContext.rect(cpMap.left, cpMap.top, cpMap.w, cpMap.h); drawingContext.clip();
  noFill();
  if (cpLayers.references) {
    stroke(cpColors.references); strokeWeight(0.5); drawingContext.setLineDash([4, 4]);
    for (const reference of cpReferences) cpDrawCircle(reference.radius);
    drawingContext.setLineDash([]);
  }
  if (cpLayers.fronts) {
    stroke(cpColors.fronts); strokeWeight(2.2);
    for (const front of cpFronts) cpDrawCircle(front.radius);
  }
  if (cpLayers.selection) {
    const front = cpFronts.find(f => f.id === cpSelected);
    if (front) {
      noFill(); stroke('#ffdf75'); strokeWeight(3.5);
      drawingContext.setLineDash([9, 5]);
      if (front.radius > 0) cpDrawCircle(front.radius);
      else circle(cpScreenX(0), cpScreenY(0), 12);
      drawingContext.setLineDash([]);
    }
  }
  if (cpLayers.origin) {
    noStroke(); fill(cpColors.origin); circle(cpScreenX(0), cpScreenY(0), 7);
  }
  pop();
  cpSyncCamera(); cpSyncInterface();
}
function cpDrawGrid() {
  const ink = 210, grid = 40;
  const minX = cpMap.xmin, maxX = cpMap.xmin + cpMap.w / cpMap.sx;
  const maxY = cpMap.ymax, minY = cpMap.ymax - cpMap.h / cpMap.sy;
  const step = cpNiceStep(Math.max(maxX - minX, maxY - minY) / 10);
  textSize(12);
  for (let x = Math.ceil(minX / step) * step; x <= maxX + step * 0.01; x += step) {
    const px = cpScreenX(x);
    if (cpLayers.grid) { stroke(grid); strokeWeight(1); line(px, cpMap.top, px, cpMap.top + cpMap.h); }
    if (cpLayers.labels) { noStroke(); fill(ink); textAlign(CENTER, BOTTOM); text(Number(x.toFixed(2)), px, cpMap.top + cpMap.h - 3); }
  }
  for (let y = Math.ceil(minY / step) * step; y <= maxY + step * 0.01; y += step) {
    const py = cpScreenY(y);
    if (cpLayers.grid) { stroke(grid); strokeWeight(1); line(cpMap.left, py, cpMap.left + cpMap.w, py); }
    if (cpLayers.labels) { noStroke(); fill(ink); textAlign(LEFT, CENTER); text(Number(y.toFixed(2)), cpMap.left + 3, py); }
  }
  if (cpLayers.axes) {
    stroke(ink); strokeWeight(1.2);
    if (minX <= 0 && maxX >= 0) line(cpScreenX(0), cpMap.top, cpScreenX(0), cpMap.top + cpMap.h);
    if (minY <= 0 && maxY >= 0) line(cpMap.left, cpScreenY(0), cpMap.left + cpMap.w, cpScreenY(0));
  }
}
function cpNiceStep(v) {
  const unit = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 5, 10].find(n => n * unit >= v) * unit;
}
function cpDrawCircle(radius) {
  if (radius <= 0) return; // raio zero coincide com o ponto da origem
  ellipse(cpScreenX(0), cpScreenY(0),
    2 * radius * cpMap.sx, 2 * radius * cpMap.sy);
}

// 7. INTERFACE E EVENTOS — controles no painel lateral
function cpBuildInterface() {
  createElement('style', `
    body { margin:0; background:#000; color:#fff; font-family:Arial,sans-serif; }
    .cp-root { max-width:1100px; margin:auto; padding:18px; box-sizing:border-box; }
    .cp-root h1 { text-align:center; font-size:clamp(22px,3vw,30px); }
    .cp-root p, .cp-root li { line-height:1.6; }
    .cp-root li { margin:8px 0; }
    .cp-canvas { border-radius:8px; overflow:hidden; }
    .cp-canvas canvas { display:block; }
    .cp-controls { display:grid; grid-template-columns:repeat(auto-fit,minmax(210px,1fr)); gap:14px; margin:14px 0; }
    .cp-control { border:1px solid #555; border-radius:8px; padding:12px; }
    .cp-control label { display:block; color:#fff; margin-bottom:8px; }
    .cp-control input { width:100%; accent-color:#ec7777; }
    .cp-root input[type=number], .cp-root select { box-sizing:border-box; color:#fff; background:#171717; border:1px solid #777; padding:7px; border-radius:4px; max-width:100%; }
    .cp-root fieldset { min-width:0; border:1px solid #555; border-radius:8px; margin:16px 0; }
    .cp-root legend { font-weight:bold; padding:0 8px; }
    .cp-actions { display:flex; gap:10px; flex-wrap:wrap; margin:12px 0; }
    .cp-root button { color:#fff; background:#292929; border:1px solid #888; padding:10px 16px; border-radius:6px; cursor:pointer; }
    .cp-root button:focus-visible, .cp-root input:focus-visible, .cp-root select:focus-visible { outline:2px solid #fff; outline-offset:3px; }
    .cp-results { border:1px solid #555; padding:12px; line-height:1.7; margin-top:16px; }
    .cp-status { min-height:1.4em; color:#ffdf75; }
    .cp-root a { color:#c5b3ff; }
  `);
  cpRoot = createDiv().class('cp-root');
  createElement('h1', 'Ondas circulares progressivas').parent(cpRoot);
  waveLayout(cpRoot);
  createP('Frentes emitidas pela origem a cada duas unidades de t₀. Compare o raio de cada frente com seu tempo desde a emissão.').class("intro").parent(waveNotes);
  cpBox = waveHost.addClass('cp-canvas');
  const animation = cpGroup('Animação');
  const controls = createDiv().class('cp-controls').parent(animation);
  cpSlider(controls, 'time', 'Parâmetro t₀', 0, 27, 7, 1, cpSetTime);
  cpSlider(controls, 'speed', 'Velocidade relativa', 0.5, 2, 1, 0.1, value => {
    if (cpPlaying) cpTick(); cpSpeed = value; cpRefresh();
  });
  const actions = createDiv().class('cp-actions').parent(animation);
  cpUI.play = createButton('Reproduzir').parent(actions);
  cpUI.play.mousePressed(() => cpPlay(!cpPlaying));
  createButton('Reiniciar em t₀ = 0').parent(actions).mousePressed(cpRestart);
  createButton('Passo anterior').parent(actions).mousePressed(() => cpSetTime(Math.max(0, cpTime - 1)));
  createButton('Próximo passo').parent(actions).mousePressed(() => cpSetTime(Math.min(27, cpTime + 1)));
  const view = cpGroup('Visualização — não altera o modelo');
  const camera = createDiv().class('cp-controls').parent(view);
  cpSlider(camera, 'zoom', 'Zoom', 0.5, 8, 1, 0.1, value => { cpView.zoom = value; cpLayout(); cpRefresh(); });
  cpSlider(camera, 'cx', 'Centro horizontal', -100, 100, CP_CENTER.x, 0.1, value => { cpView.cx = value; cpLayout(); cpRefresh(); });
  cpSlider(camera, 'cy', 'Centro vertical', -100, 100, CP_CENTER.y, 0.1, value => { cpView.cy = value; cpLayout(); cpRefresh(); });
  cpUI.uniform = createCheckbox('Preservar proporção circular', true).parent(view);
  cpUI.uniform.changed(() => { cpUniform = cpUI.uniform.checked(); cpLayout(); cpRefresh(); });
  createButton('Centralizar').parent(view).mousePressed(cpCenter);
  createP('Arraste para deslocar; use a roda do mouse para zoom. Clique perto de uma frente contínua para selecioná-la. Desmarcar a proporção aplica escalas independentes: a aparência pode ficar elíptica, sem mudar os raios.').parent(waveNotes);
  const layers = cpGroup('Camadas'); cpUI.layers = {};
  const names = { fronts: 'Frentes emitidas', references: 'Referências tracejadas', origin: 'Fonte', axes: 'Eixos', grid: 'Grade', labels: 'Números', selection: 'Destacar seleção' };
  for (const [key, title] of Object.entries(names)) {
    const check = createCheckbox(title, cpLayers[key]).parent(layers);
    check.style('display', 'inline-block'); check.style('margin', '7px 12px 7px 0');
    check.changed(() => { cpLayers[key] = check.checked(); cpRefresh(); }); cpUI.layers[key] = check;
  }
  const colors = cpGroup('Cores');
  cpUI.palette = createSelect().parent(colors);
  ['Desmos', 'Bauhaus', 'Personalizada'].forEach(name => cpUI.palette.option(name));
  cpUI.palette.attribute('aria-label', 'Paleta de cores'); cpUI.pickers = {};
  for (const [key, title] of Object.entries({ fronts: 'Frentes', references: 'Referências', origin: 'Fonte' })) {
    const box = createDiv().parent(colors).style('display', 'inline-block').style('margin', '10px');
    createSpan(title + ' ').parent(box);
    const picker = createColorPicker(cpColors[key]).parent(box); picker.attribute('aria-label', 'Cor de ' + title);
    picker.input(() => { cpColors[key] = picker.value(); cpUI.palette.value('Personalizada'); cpRefresh(); }); cpUI.pickers[key] = picker;
  }
  cpUI.palette.changed(() => {
    if (cpUI.palette.value() === 'Personalizada') return;
    cpColors = cpUI.palette.value() === 'Bauhaus'
      ? { fronts: '#d63132', references: '#2866c7', origin: '#e9b824' }
      : { fronts: CP.color, references: CP.color, origin: CP.color };
    for (const key of Object.keys(cpColors)) cpUI.pickers[key].value(cpColors[key]); cpRefresh();
  });
  const inspect = cpGroup('Inspeção das frentes');
  cpUI.selected = createSelect().parent(inspect);
  for (let j = 0; j < 14; j++) cpUI.selected.option(`Frente ${j + 1} — emissão τ = ${2 * j}`, String(j));
  cpUI.selected.value('0'); cpUI.selected.attribute('aria-label', 'Frente selecionada');
  cpUI.selected.changed(() => { cpSelected = Number(cpUI.selected.value()); cpEnableSelection(); });
  createP('A seleção mantém a identidade da frente. Se ela ainda não existir no instante atual, o painel informa sua condição de aparecimento.').parent(waveNotes);
  const files = cpGroup('Configuração e exportação');
  createButton('Restaurar configuração inicial').parent(files).mousePressed(cpRestore);
  createButton('Exportar PNG').parent(files).mousePressed(() => saveCanvas('ondas-circulares-progressivas', 'png'));
  if (location.hostname.endsWith('.chatgpt.site')) createA('./sketch.js', 'Baixar sketch.js').parent(files).attribute('download', 'sketch.js').style('margin-left', '16px');
  cpUI.status = createDiv().class('cp-status').parent(cpRoot); cpUI.status.attribute('role', 'status');
  createElement('h2', 'Parâmetros e resultados').parent(cpRoot);
  cpUI.results = createDiv().class('cp-results').parent(cpRoot);
  cpExplanation();
}
function cpGroup(title) {
  const field = createElement('fieldset').parent(waveSide);
  createElement('legend', title).parent(field); return field;
}
function cpMessage(text) { if (cpUI.status) cpUI.status.html(text); }
function cpSlider(parent, key, title, min, max, value, step, handler) {
  const box = createDiv().class('cp-control').parent(parent), label = createElement('label').parent(box);
  const slider = createSlider(min, max, value, step).parent(box); slider.id('cp-' + key); label.attribute('for', 'cp-' + key);
  const input = createInput(String(value), 'number').parent(box);
  input.attribute('min', min); input.attribute('max', max); input.attribute('step', key === 'cx' || key === 'cy' ? 'any' : step); input.attribute('aria-label', title);
  cpUI[key] = { slider, input, label, title, min, max, step };
  slider.input(() => { const v = Number(slider.value()); input.value(v); handler(v); cpMessage(''); });
  input.changed(() => {
    const v = Number(input.value()), q = (v - min) / step;
    if (input.value().trim() === '' || !Number.isFinite(v) || v < min || v > max ||
      ((key !== 'cx' && key !== 'cy') && Math.abs(q - Math.round(q)) > 1e-6)) {
      cpMessage(`${title}: use valores de ${min} a ${max}${key === 'cx' || key === 'cy' ? '.' : ', em passos de ' + step + '.'}`); return;
    }
    slider.value(v); handler(v); cpMessage('');
  });
}
function cpSyncInterface() {
  cpUI.time.label.html(`Parâmetro t₀: ${cpTime} (0–27; passo 1)`); cpUI.time.slider.value(cpTime);
  if (document.activeElement !== cpUI.time.input.elt) cpUI.time.input.value(cpTime);
  cpUI.speed.label.html(`Velocidade relativa: ${cpSpeed.toFixed(1)}× (0,5–2; passo 0,1)`);
  const positive = cpFronts.filter(f => f.radius > 0), front = cpFronts.find(f => f.id === cpSelected), emission = 2 * cpSelected;
  const condition = cpSelected === 0 ? 't₀ ≥ 0' : cpSelected === 1 || cpSelected === 2 ? 't₀ > ' + emission : 't₀ ≥ ' + emission;
  const spacingOK = positive.every((f, i) => i === 0 || positive[i - 1].radius - f.radius === 2);
  cpUI.results.html(`${cpPlaying ? 'Reproduzindo' : 'Pausado'} · t₀ = ${cpTime} · ${cpSpeed.toFixed(1)}×<br>
    Frentes ativas: ${cpFronts.length} de 14; raios positivos: ${positive.length}; casos de raio zero: ${cpFronts.length - positive.length}.<br>
    Raios: ${positive.map(f => f.radius).join(', ') || 'nenhum'}.<br>
    Referências: 27 circunferências de raios 1 a 27 e o caso degenerado K = 0.<br>
    Intervalo de emissão Δτ = 2; velocidade radial do modelo c = 1 unidade de distância por unidade de t₀.<br>
    Separação entre frentes consecutivas: ${positive.length < 2 ? 'ainda não há duas frentes de raio positivo' : spacingOK ? 'Δr = 2, verificada' : 'verifique os dados'}.<br>
    Duração do ciclo: ${(CP.period / cpSpeed).toFixed(2)} s reais; taxa nominal do relógio: ${(27 / 8 * cpSpeed).toFixed(4)} unidades de t₀/s real.
    <hr><b>Frente ${cpSelected + 1}</b> · emissão τ = ${emission} · condição ${condition}.<br>
    ${front ? `Ativa: idade t₀ − τ = ${front.radius}; raio r = ${front.radius}; diâmetro = ${2 * front.radius}; comprimento = ${(2 * Math.PI * front.radius).toFixed(4)}.<br>
    Equação: x² + y² = ${front.radius ** 2}. ${front.radius === 0 ? 'Frente degenerada na origem.' : ''}` : 'Frente ainda não ativa neste instante; não se desenha um raio negativo.'}
    <hr>Unidades físicas não especificadas. Se t₀ e as coordenadas forem s e m, c = 1 m/s. A velocidade de reprodução não altera essa relação matemática.`);
}
function cpSize() {
  const w = Math.max(240, Math.floor(cpBox.elt.getBoundingClientRect().width));
  return { w, h: Math.round(Math.max(260, Math.min(680, w * 0.75))) };
}
function windowResized() {
  const size = cpSize();
  resizeCanvas(size.w, size.h, true);
  cpLayout(); cpRefresh(); // câmera não altera as frentes nem as referências
}

// 8. CÂMERA, SELEÇÃO E RESTAURAÇÃO
function cpSyncCamera() {
  for (const key of ['zoom', 'cx', 'cy']) {
    const c = cpUI[key]; c.slider.value(cpView[key]);
    if (document.activeElement !== c.input.elt) c.input.value(cpView[key].toFixed(4));
    c.label.html(`${c.title}: ${cpView[key].toFixed(2)} (${c.min}–${c.max})`);
  }
}
function cpCenter() { cpView.zoom = 1; cpView.cx = CP_CENTER.x; cpView.cy = CP_CENTER.y; cpLayout(); cpRefresh(); }
function cpEnableSelection() { cpLayers.selection = true; cpUI.layers.selection.checked(true); cpRefresh(); }
function cpRestore() {
  cpPlay(false); cpTime = cpPhase = CP.initial; cpSpeed = 1; cpUniform = true;
  cpView = { zoom: 1, cx: CP_CENTER.x, cy: CP_CENTER.y };
  cpLayers = { fronts: true, references: true, origin: true, axes: false, grid: false, labels: false, selection: false };
  cpColors = { fronts: CP.color, references: CP.color, origin: CP.color }; cpSelected = 0;
  cpUI.speed.slider.value(1); cpUI.speed.input.value(1); cpUI.uniform.checked(true);
  for (const key of Object.keys(cpLayers)) cpUI.layers[key].checked(cpLayers[key]);
  cpUI.palette.value('Desmos'); for (const key of Object.keys(cpColors)) cpUI.pickers[key].value(cpColors[key]);
  cpUI.selected.value('0'); cpDirty = true; cpLast = performance.now(); cpMessage(''); cpLayout(); cpRefresh();
}
function cpClamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
function cpInside(x, y) { return x >= cpMap.left && x <= cpMap.left + cpMap.w && y >= cpMap.top && y <= cpMap.top + cpMap.h; }
function mousePressed() {
  if (!cpInside(mouseX, mouseY)) return;
  cpDrag = { x: mouseX, y: mouseY, cx: cpView.cx, cy: cpView.cy, moved: false };
}
function mouseDragged() {
  if (!cpDrag) return;
  const dx = mouseX - cpDrag.x, dy = mouseY - cpDrag.y;
  if (Math.hypot(dx, dy) < 4 && !cpDrag.moved) return;
  cpDrag.moved = true;
  cpView.cx = cpClamp(cpDrag.cx - dx / cpMap.sx, -100, 100);
  cpView.cy = cpClamp(cpDrag.cy + dy / cpMap.sy, -100, 100);
  cpLayout(); cpRefresh(); return false;
}
function mouseReleased() {
  if (!cpDrag) return;
  if (!cpDrag.moved && cpInside(mouseX, mouseY) && cpLayers.fronts) {
    const x = cpMathX(mouseX), y = cpMathY(mouseY), rho = Math.hypot(x, y);
    const angle = Math.atan2(y, x), scale = Math.hypot(cpMap.sx * Math.cos(angle), cpMap.sy * Math.sin(angle));
    let best = null, distance = 14;
    for (const front of cpFronts) {
      const d = Math.abs(rho - front.radius) * scale;
      if (d < distance) { best = front; distance = d; }
    }
    if (best) { cpSelected = best.id; cpUI.selected.value(String(best.id)); cpEnableSelection(); }
  }
  cpDrag = null;
}
function mouseWheel(event) {
  if (!cpInside(mouseX, mouseY)) return;
  const x = cpMathX(mouseX), y = cpMathY(mouseY);
  cpView.zoom = cpClamp(cpView.zoom * Math.exp(-event.delta * 0.001), 0.5, 8); cpLayout();
  cpView.cx = cpClamp(cpView.cx + x - cpMathX(mouseX), -100, 100);
  cpView.cy = cpClamp(cpView.cy + y - cpMathY(mouseY), -100, 100);
  cpLayout(); cpRefresh(); return false;
}
// 9. EXPLICAÇÃO MATEMÁTICA E ATIVIDADES
function cpExplanation() {
  createElement('h2', 'Modelo matemático').parent(cpRoot);
  createP('Cada frente tem centro (0,0) e raio rⱼ = t₀ − τⱼ, com τⱼ = 2j e j = 0,…,13. Sua equação é x² + y² = rⱼ². A fonte permanece fixa; as referências K = 0,…,27 não se propagam.').parent(cpRoot);
  createP('A primeira frente existe desde t₀ = 0. As emissões em 2 e 4 usam t₀ > τ; as de 6 a 26 usam t₀ ≥ τ. Nas igualdades permitidas, o raio zero coincide com a origem. As restrições impedem frentes futuras de aparecerem por causa do quadrado (t₀ − τ)².').parent(cpRoot);
  createP('A velocidade radial do modelo é c = 1 e o intervalo de emissão é 2. A separação entre frentes consecutivas é 2. Se as frentes representarem uma mesma fase periódica, pode-se interpretar T = 2 e λ = 2, com c = λ/T. A construção não calcula amplitude, atenuação ou movimento das partículas do meio.').parent(cpRoot);
  createP('t₀ é um parâmetro inteiro, não o relógio real. Em 1×, o ciclo nominal dura 8 s. Um relógio contínuo percorre 27 unidades e é arredondado para inteiros, com permanência menor nos extremos. Essa convenção é explícita: a temporização exata dos extremos no Desmos não foi aferida. Ao retornar de 27 para 0, a sequência recomeça; não há contração física das ondas.').parent(cpRoot);
  createElement('h2', 'Sugestões de exploração').parent(cpRoot);
  const list = createElement('ol').parent(cpRoot);
  const items = [
    'Raio e idade: selecione a frente 2 (τ = 2). Compare t₀ = 7 e 11 pelo slider ou pelos passos. Verifique raios 5 e 9 e a relação r = t₀ − τ. A velocidade radial é Δr/Δt₀ = 1.',
    'Nascimento das frentes: compare t₀ = 2, 3, 4, 5 e 6. Selecione frentes emitidas em 2, 4 e 6 e observe as condições estritas e inclusivas. Em 6 existe uma frente degenerada de raio zero.',
    'Separação radial: em t₀ = 7, observe raios 7, 5, 3 e 1. Em t₀ = 27, compare 27, 25,…,1. Use as referências tracejadas e investigue Δr = cΔτ = 2.',
    'Geometria e câmera: pause, ative eixos e números, altere zoom e centro e depois compare a opção de proporção. Os raios do painel não mudam. Investigue por que escalas diferentes podem produzir elipses na tela para equações circulares.',
    'Modelo e reprodução: compare velocidades 0,5×, 1× e 2×. O ciclo dura 16, 8 e 4 segundos reais, mas as mesmas configurações inteiras e relações de emissão se repetem. O retorno ao início reinicia a representação.'
  ];
  items.forEach(text => createElement('li', text).parent(list));
}

// Disposição da visualização e dos controles
let waveHost, waveSide, waveNotes;
function waveLayout(root) {
  createElement('style', `
    .cp-root *{box-sizing:border-box}
    html{scrollbar-gutter:stable}
    .cp-root{box-sizing:border-box;max-width:1640px;margin:auto;padding:24px;background:#000;overflow-wrap:anywhere}
    .cp-root h1{margin:0 0 22px;font:normal clamp(26px,3vw,40px)/1.2 Georgia,serif}
    .cp-root .work{display:grid;grid-template-columns:minmax(0,1fr) 350px;align-items:start;gap:20px;margin-bottom:18px}
    .cp-root .visual{min-width:0;position:sticky;top:16px;background:#000;box-shadow:0 0 0 1px #455668;border-radius:7px;overflow:hidden}
    .cp-root .visual canvas{display:block;max-width:100%;border:0;touch-action:none}
    .cp-root .side{contain:size;align-self:stretch;min-height:340px;min-width:0;max-height:min(750px,calc(100dvh - 48px));overflow-y:auto;scrollbar-gutter:stable;padding:4px 7px 4px 3px;scrollbar-color:#607b92 #101823}
    .cp-root .side fieldset,.cp-root .side section{min-width:0;margin:0 0 12px;padding:14px;background:#151e2a;border:1px solid #384b60;border-radius:7px}
    .cp-root .side h2,.cp-root .side legend{font:bold 17px/1.3 Arial,sans-serif;color:#f2f6fa}
    .cp-root .side input,.cp-root .side select,.cp-root .side button{max-width:100%;min-width:0}
    .cp-root .side input[type=number]{flex-shrink:0}
    .cp-root .side .groups{display:block;margin:0}
    .cp-root .side .buttons{margin-bottom:4px}
    .cp-root .side button,.cp-root .side select,.cp-root .side input[type=number]{background:#09111b;border-color:#506579}
    .cp-root .side button:hover{background:#30475e}
    .cp-root .side :focus-visible{outline:2px solid #ffd35e;outline-offset:2px}
    .cp-root .notes{line-height:1.55;color:#cedbe7;margin-top:14px}
    .cp-root .notes p,.cp-root .notes small{display:block;margin:6px 0;font-size:15px;color:inherit}
    .cp-root .notes .intro{text-align:left;margin:0 0 10px;font-size:17px}
    @media(max-width:800px){
      .cp-root{padding:16px 12px}
      .cp-root .work{grid-template-columns:minmax(0,1fr);gap:14px}
      .cp-root .visual{position:static}
      .cp-root .side{contain:none;min-height:0;max-height:none;overflow:visible;padding:0}
    }
  `);
  const work=createDiv().class('work').parent(root);
  waveHost=createDiv().class('visual').parent(work);
  waveSide=createElement('aside').class('side').attribute('aria-label','Controles do explorador').parent(work);
  waveNotes=createDiv().class('notes').parent(root);
}
