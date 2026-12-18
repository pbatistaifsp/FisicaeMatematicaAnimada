// INTERFERÊNCIA ENTRE ONDAS CIRCULARES — EXPLORADOR DIDÁTICO
// Um único sketch em modo global. Dependência: p5.js com DOM.

// 1. CONSTANTES E PARÂMETROS
const IC = {
  xmin: -60, xmax: 60,
  ymin: -43.412547680977205, ymax: 43.412547680977205,
  initialK: 300, initialD: 2, color: '#c74440'
};
let icK = IC.initialK, icD = IC.initialD;
let icRadii = [], icFamilies = [];
let icView = { zoom: 1, cx: 0, cy: 0 };
let icLayers = { one: true, two: true, sources: false, axes: false, grid: false, labels: false, selection: false };
let icColors = { one: IC.color, two: IC.color, sources: '#dca617' };
let icPoint = { x: 0, y: 0 }, icDistances;
let icRoot, icBox, icUI = {}, icMap, icDrag = null;

// 2. MODELO MATEMÁTICO
function icCreateModel(k0, d) {
  return [{ x: 0, y: 0, count: k0 + 1 }, { x: d, y: 0, count: k0 + 1 }];
}
function icPointModel(x, y, d) {
  const r1 = Math.hypot(x, y), r2 = Math.hypot(x - d, y);
  const delta = r2 - r1;
  return { r1, r2, delta, separation: Math.abs(d),
    boundOK: Math.abs(delta) <= Math.abs(d) + 1e-10 * Math.max(1, r1, r2) };
}
function icIntersectsWindow(cx, cy, r, bounds) {
  const dx = Math.max(bounds.xmin - cx, 0, cx - bounds.xmax);
  const dy = Math.max(bounds.ymin - cy, 0, cy - bounds.ymax);
  const near = Math.hypot(dx, dy);
  const far = Math.hypot(
    Math.max(Math.abs(bounds.xmin - cx), Math.abs(bounds.xmax - cx)),
    Math.max(Math.abs(bounds.ymin - cy), Math.abs(bounds.ymax - cy))
  );
  return r >= near && r <= far;
}

// 3. GERAÇÃO DOS OBJETOS E DEPENDÊNCIAS
function icGenerateRadii() {
  icRadii = Array.from({ length: icK + 1 }, (_, r) => r);
}
function icUpdateCenters() {
  icFamilies = icCreateModel(icK, icD);
}
function icUpdatePoint() {
  icDistances = icPointModel(icPoint.x, icPoint.y, icD);
}
function icSetK(value) { icK = value; icGenerateRadii(); icUpdateCenters(); icRefresh(); }
function icSetD(value) { icD = value; icUpdateCenters(); icUpdatePoint(); icRefresh(); }

// 4. TRANSFORMAÇÃO ENTRE COORDENADAS MATEMÁTICAS E PIXELS
function icLayout() {
  const spanX = (IC.xmax - IC.xmin) / icView.zoom;
  const spanY = (IC.ymax - IC.ymin) / icView.zoom;
  const scale = Math.min(width / spanX, height / spanY);
  icMap = { scale, xmin: icView.cx - spanX / 2, xmax: icView.cx + spanX / 2,
    ymin: icView.cy - spanY / 2, ymax: icView.cy + spanY / 2,
    left: (width - spanX * scale) / 2, top: (height - spanY * scale) / 2,
    w: spanX * scale, h: spanY * scale };
}
function icX(x) { return icMap.left + (x - icMap.xmin) * icMap.scale; }
function icY(y) { return icMap.top + (icMap.ymax - y) * icMap.scale; }
function icMathX(x) { return icMap.xmin + (x - icMap.left) / icMap.scale; }
function icMathY(y) { return icMap.ymax - (y - icMap.top) / icMap.scale; }
function icSize() {
  const w = Math.max(1, Math.floor(icBox.elt.getBoundingClientRect().width));
  return { w, h: Math.max(1, Math.round(w * (IC.ymax - IC.ymin) / (IC.xmax - IC.xmin))) };
}

// 5. ANIMAÇÃO
// Construção estática, sem tempo, amplitude ou lei de propagação.
// As propriedades parciais de animação dos sliders do original não são
// suficientes para definir uma propagação física. Não se inventa R(t).
// noLoop() em repouso; redraw() após interação.

// 6. DESENHO
function setup() {
  icBuildInterface();
  const size = icSize(), canvas = createCanvas(size.w, size.h);
  canvas.parent(icBox); canvas.style('display', 'block');
  canvas.elt.setAttribute('aria-label', 'Duas famílias de circunferências. Clique para selecionar um ponto; arraste para deslocar a câmera.');
  canvas.elt.style.touchAction = 'pan-y';
  pixelDensity(1);
  icGenerateRadii(); icUpdateCenters(); icUpdatePoint();
  noLoop();
}
function draw() {
  icLayout();
  background('#000000');
  const ctx = drawingContext;
  ctx.save(); ctx.beginPath(); ctx.rect(icMap.left, icMap.top, icMap.w, icMap.h); ctx.clip();
  icDrawGrid();
  const counts = [0, 0];
  icFamilies.forEach((family, index) => {
    const key = index === 0 ? 'one' : 'two';
    noFill(); stroke(icColors[key]); strokeWeight(1);
    for (const r of icRadii) {
      // R=0 é degenerado; os marcadores opcionais pertencem à camada Fontes.
      if (r === 0 || !icIntersectsWindow(family.x, family.y, r, icMap)) continue;
      counts[index]++;
      if (icLayers[key]) circle(icX(family.x), icY(family.y), 2 * r * icMap.scale);
    }
  });
  if (icLayers.sources) icDrawSources();
  if (icLayers.selection) icDrawSelection();
  ctx.restore();
  icSyncInterface(counts);
}
function icNiceStep() {
  const target = 65 / icMap.scale, power = 10 ** Math.floor(Math.log10(target));
  const ratio = target / power;
  return (ratio <= 1 ? 1 : ratio <= 2 ? 2 : ratio <= 5 ? 5 : 10) * power;
}
function icDrawGrid() {
  const step = icNiceStep();
  const x0 = Math.ceil(icMap.xmin / step) * step, y0 = Math.ceil(icMap.ymin / step) * step;
  if (icLayers.grid) {
    stroke('#292929'); strokeWeight(0.7);
    for (let x = x0; x <= icMap.xmax; x += step) line(icX(x), icMap.top, icX(x), icMap.top + icMap.h);
    for (let y = y0; y <= icMap.ymax; y += step) line(icMap.left, icY(y), icMap.left + icMap.w, icY(y));
  }
  if (icLayers.axes) {
    stroke('#aaaaaa'); strokeWeight(1);
    if (icMap.ymin <= 0 && icMap.ymax >= 0) line(icMap.left, icY(0), icMap.left + icMap.w, icY(0));
    if (icMap.xmin <= 0 && icMap.xmax >= 0) line(icX(0), icMap.top, icX(0), icMap.top + icMap.h);
  }
  if (icLayers.labels) {
    noStroke(); fill('#ffffff'); textSize(11); textAlign(CENTER, TOP);
    for (let x = x0; x <= icMap.xmax; x += step) text(icFormat(x, 2), icX(x), icMap.top + icMap.h - 16);
    textAlign(LEFT, CENTER);
    for (let y = y0; y <= icMap.ymax; y += step) text(icFormat(y, 2), icMap.left + 5, icY(y));
  }
}
function icDrawSources() {
  for (let i = 0; i < icFamilies.length; i++) {
    const f = icFamilies[i]; stroke('#ffffff'); strokeWeight(1);
    fill(icColors.sources); circle(icX(f.x), icY(f.y), 8);
    if (icLayers.labels) {
      noStroke(); fill('#ffffff'); textSize(12); textAlign(LEFT, TOP);
      text(`S${i + 1}`, icX(f.x) + 7, icY(f.y) + (i ? 9 : -23));
    }
  }
}
function icDrawSelection() {
  const ctx = drawingContext;
  ctx.setLineDash([5, 4]); stroke('#dedede'); strokeWeight(1.4);
  for (const f of icFamilies) line(icX(f.x), icY(f.y), icX(icPoint.x), icY(icPoint.y));
  ctx.setLineDash([]);
  fill('#27b9b3'); stroke('#ffffff'); strokeWeight(1.5);
  circle(icX(icPoint.x), icY(icPoint.y), 10);
  if (icLayers.labels) {
    noStroke(); fill('#ffffff'); textAlign(LEFT, TOP); textSize(12);
    text('P', icX(icPoint.x) + 8, icY(icPoint.y) + 5);
  }
}

// 7. INTERFACE E EVENTOS
function icBuildInterface() {
  document.body.style.margin = '0'; document.body.style.background = '#000'; document.body.style.color = '#fff';
  const style = createElement('style', `
    #ic-explorer{max-width:1100px;margin:auto;padding:20px;font:16px/1.55 Arial,sans-serif;color:#fff}
    #ic-explorer *{box-sizing:border-box}#ic-explorer h1{font-size:clamp(24px,4vw,36px);line-height:1.2;text-align:center;margin:12px 0}
    #ic-explorer h2{font-size:23px;margin-top:26px}#ic-explorer p{margin:10px 0 18px}
    #ic-explorer fieldset{border:1px solid #555;border-radius:6px;margin:16px 0;padding:14px 16px}
    #ic-explorer legend{font-weight:bold;padding:0 8px}#ic-explorer button,#ic-explorer select,#ic-explorer input[type=number]{background:#202020;color:#fff;border:1px solid #888;border-radius:4px;padding:9px;font:inherit}
    #ic-explorer button{cursor:pointer;margin:6px 8px 6px 0}#ic-explorer button:hover{background:#383838}
    #ic-explorer input[type=number]{width:120px;max-width:100%}#ic-explorer input[type=range]{width:100%;accent-color:#e9b824;margin:10px 0}
    #ic-explorer input[type=checkbox]{accent-color:#e9b824}#ic-explorer input[type=color]{width:56px;height:36px;vertical-align:middle;border:0;padding:0}
    #ic-explorer a{color:#8edbd6}#ic-explorer :focus-visible{outline:3px solid #e9b824;outline-offset:3px}
    #ic-explorer .ic-controls{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:16px}
    #ic-explorer .ic-status{color:#ffe08a;min-height:24px}#ic-explorer .ic-results{overflow-wrap:anywhere}#ic-explorer li{margin-bottom:14px}
    #ic-explorer .ic-check{display:inline-block;margin:6px 16px 6px 0}#ic-explorer .ic-palette{display:inline-block;margin:8px 14px 8px 0}
    @media(max-width:500px){#ic-explorer{padding:12px}#ic-explorer fieldset{padding:10px}}
  `);
  icRoot = createDiv(); icRoot.id('ic-explorer');
  createElement('h1', 'Interferência entre ondas circulares').parent(icRoot);
  waveLayout(icRoot);
  createP('Duas famílias de circunferências, dois centros e um padrão de sobreposição. Explore a geometria e compare os percursos até um ponto.').class("intro").parent(waveNotes);
  icBox = waveHost; icBox.style('width', '100%');
  const model = icGroup('Modelo matemático'), controls = createDiv().class('ic-controls').parent(model);
  icSlider(controls, 'k', 'K₀ — maior raio por família', 100, 300, icK, 25, icSetK);
  icSlider(controls, 'd', 'd — deslocamento horizontal', -12, 12, icD, 1, icSetD);
  createP('K₀: 100 a 300, passo 25. d: −12 a 12, passo 1. A distância entre as fontes é |d|. Unidades físicas não declaradas.').parent(waveNotes);
  const camera = icGroup('Visualização'), view = createDiv().class('ic-controls').parent(camera);
  icSlider(view, 'zoom', 'Zoom da câmera', 0.5, 8, 1, 0.1, v => { icView.zoom = v; icRefresh(); });
  icSlider(view, 'cx', 'Centro horizontal', -200, 200, 0, 0.1, v => { icView.cx = v; icRefresh(); });
  icSlider(view, 'cy', 'Centro vertical', -200, 200, 0, 0.1, v => { icView.cy = v; icRefresh(); });
  createButton('Centralizar').parent(camera).mousePressed(icCenter);
  createP('Clique no canvas para inspecionar um ponto. Arraste para deslocar; use a roda para zoom. No celular, use os controles da câmera. Zoom e deslocamento não alteram o modelo.').parent(waveNotes);
  const layers = icGroup('Camadas'); icUI.layers = {};
  for (const [key, title] of Object.entries({one:'Família 1',two:'Família 2',sources:'Fontes',axes:'Eixos',grid:'Grade',labels:'Rótulos e números',selection:'Ponto P e percursos'})) {
    const check = createCheckbox(title, icLayers[key]).parent(layers).class('ic-check');
    check.changed(() => { icLayers[key] = check.checked(); icRefresh(); }); icUI.layers[key] = check;
  }
  const colors = icGroup('Cores'); icUI.palette = createSelect().parent(colors); icUI.palette.attribute('aria-label', 'Paleta');
  ['Desmos', 'Bauhaus', 'Personalizada'].forEach(s => icUI.palette.option(s));
  icUI.pickers = {};
  for (const [key, title] of Object.entries({one:'Família 1',two:'Família 2',sources:'Fontes'})) {
    const row = createDiv().class('ic-palette').parent(colors); createSpan(title + ' ').parent(row);
    const picker = createColorPicker(icColors[key]).parent(row); picker.attribute('aria-label', 'Cor de ' + title);
    picker.input(() => { icColors[key] = picker.value(); icUI.palette.value('Personalizada'); icRefresh(); }); icUI.pickers[key] = picker;
  }
  icUI.palette.changed(icPalette);
  const inspect = icGroup('Inspeção de um ponto'), pointControls = createDiv().class('ic-controls').parent(inspect);
  icPointInput(pointControls, 'px', 'Coordenada x de P', 'x');
  icPointInput(pointControls, 'py', 'Coordenada y de P', 'y');
  createButton('P na mediatriz').parent(inspect).mousePressed(() => icSetPoint(icD / 2, 10));
  createButton('P à direita das fontes').parent(inspect).mousePressed(() => icSetPoint(Math.max(0, icD) + 10, 0));
  createButton('P na origem').parent(inspect).mousePressed(() => icSetPoint(0, 0));
  createP('Clique para escolher P ou digite coordenadas de −1000 a 1000. O painel mostra r₁, r₂ e Δr = r₂ − r₁. As linhas tracejadas são percursos geométricos, não raios de energia.').parent(waveNotes);
  const files = icGroup('Configuração e exportação');
  createButton('Restaurar configuração inicial').parent(files).mousePressed(icRestore);
  createButton('Exportar PNG').parent(files).mousePressed(() => saveCanvas('interferencia-ondas-circulares', 'png'));
  if (typeof location !== 'undefined' && location.hostname.endsWith('.chatgpt.site')) createA('./sketch.js', 'Baixar sketch.js').parent(files).attribute('download', 'sketch.js');
  icUI.status = createDiv().class('ic-status').parent(icRoot); icUI.status.attribute('role', 'status');
  createElement('h2', 'Parâmetros e resultados').parent(icRoot);
  icUI.results = createDiv().class('ic-results').parent(icRoot);
  icExplanation();
}
function icGroup(title) {
  const group = createElement('fieldset').parent(waveSide); createElement('legend', title).parent(group); return group;
}
function icMessage(message) { icUI.status.html(message); }
function icSlider(parent, key, title, min, max, value, step, handler) {
  const box = createDiv().parent(parent), label = createElement('label', title).parent(box);
  const slider = createSlider(min, max, value, step).parent(box); slider.id('ic-' + key); label.attribute('for', 'ic-' + key);
  const input = createInput(String(value), 'number').parent(box);
  input.attribute('min', min); input.attribute('max', max); input.attribute('step', key === 'cx' || key === 'cy' || key === 'zoom' ? 'any' : step); input.attribute('aria-label', title);
  icUI[key] = { slider, input, label, title, min, max, step };
  slider.input(() => { const v = Number(slider.value()); input.value(v); icMessage(''); handler(v); });
  input.changed(() => {
    const raw = input.value(), v = Number(raw), q = (v - min) / step;
    if (raw.trim() === '' || !Number.isFinite(v) || v < min || v > max ||
      ((key !== 'cx' && key !== 'cy' && key !== 'zoom') && Math.abs(q - Math.round(q)) > 1e-6)) {
      icMessage(`${title}: use valores de ${min} a ${max}${key === 'cx' || key === 'cy' || key === 'zoom' ? '.' : ', em passos de ' + step + '.'}`); return;
    }
    slider.value(v); icMessage(''); handler(v);
  });
}
function icPointInput(parent, key, title, coordinate) {
  const box = createDiv().parent(parent), label = createElement('label', title).parent(box);
  const input = createInput('0', 'number').parent(box); input.id('ic-' + key); label.attribute('for', 'ic-' + key);
  input.style('display', 'block'); input.attribute('min', -1000); input.attribute('max', 1000); input.attribute('step', 'any');
  icUI[key] = input;
  input.changed(() => {
    const raw = input.value(), v = Number(raw);
    if (raw.trim() === '' || !Number.isFinite(v) || v < -1000 || v > 1000) { icMessage(`${title}: use um número entre −1000 e 1000.`); return; }
    icSetPoint(coordinate === 'x' ? v : icPoint.x, coordinate === 'y' ? v : icPoint.y);
  });
}
function icFormat(v, digits = 4) { return Math.abs(v) < 0.5 * 10 ** -digits ? (0).toFixed(digits) : v.toFixed(digits); }
function icSyncInterface(counts) {
  const values = { k: icK, d: icD, zoom: icView.zoom, cx: icView.cx, cy: icView.cy };
  for (const [key, value] of Object.entries(values)) {
    const ui = icUI[key]; ui.slider.value(value);
    if (document.activeElement !== ui.input.elt) ui.input.value(key === 'cx' || key === 'cy' ? icFormat(value) : value);
    ui.label.html(`${ui.title}: ${icFormat(value, key === 'k' || key === 'd' ? 0 : 2)} (${ui.min} a ${ui.max})`);
  }
  for (const key of ['x', 'y']) if (document.activeElement !== icUI['p' + key].elt) icUI['p' + key].value(icFormat(icPoint[key]));
  const visibleRendered = (icLayers.one ? counts[0] : 0) + (icLayers.two ? counts[1] : 0);
  const p = icDistances;
  const selected = icLayers.selection ? `P = (${icFormat(icPoint.x)}, ${icFormat(icPoint.y)}).<br>
    r₁ = √(x² + y²) = ${icFormat(p.r1)}; r₂ = √((x − d)² + y²) = ${icFormat(p.r2)}.<br>
    Δr = r₂ − r₁ = ${icFormat(p.delta)}; |Δr| = ${icFormat(Math.abs(p.delta))}.<br>
    Verificação |Δr| ≤ |d|: ${p.boundOK ? 'satisfeita' : 'verificar os valores'}.
    ${Math.abs(icD) < 1e-12 ? 'Centros coincidentes: r₁ = r₂ em todo ponto.' : Math.abs(p.delta) < 1e-8 ? 'P equidistante dos centros, na mediatriz x = d/2.' : ''}`
    : 'Selecione um ponto no canvas ou use os campos de inspeção para comparar os percursos.';
  icUI.results.html(`Estado: construção estática, sem variável temporal.<br>
    K₀ = ${icK}; d = ${icD}; fontes S₁ = (0,0) e S₂ = (${icD},0); distância |d| = ${Math.abs(icD)}.<br>
    Raios por família: 0, 1, …, ${icK}; espaçamento radial = 1.<br>
    Elementos gerados: ${2 * (icK + 1)}; circunferências positivas: ${2 * icK}; casos degenerados: 2.<br>
    Circunferências positivas que intersectam a janela: ${counts[0]} da família 1 e ${counts[1]} da família 2.
    Desenhadas nas camadas ativas: ${visibleRendered}. Contagens por família, antes de sobreposições.<br>
    ${icD === 0 ? 'As famílias coincidem: há somente ' + icK + ' circunferências positivas distintas no modelo.<br>' : ''}
    Zoom: ${icFormat(icView.zoom, 2)}×. Janela x: ${icFormat(icMap.xmin, 2)} a ${icFormat(icMap.xmax, 2)};
    y: ${icFormat(icMap.ymin, 2)} a ${icFormat(icMap.ymax, 2)}.
    <hr><b>Inspeção geométrica</b><br>${selected}
    <hr>Unidades físicas não declaradas. Não se calculam amplitude, intensidade ou classificação de interferência construtiva e destrutiva.`);
}

// 8. CÂMERA, SELEÇÃO, CORES E RESTAURAÇÃO
function icRefresh() { redraw(); }
function icClamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
function icInside(x, y) { return icMap && x >= icMap.left && x <= icMap.left + icMap.w && y >= icMap.top && y <= icMap.top + icMap.h; }
function icCenter() { icView.zoom = 1; icView.cx = icView.cy = 0; icMessage(''); icRefresh(); }
function icSetPoint(x, y) {
  icPoint = { x: icClamp(x, -1000, 1000), y: icClamp(y, -1000, 1000) };
  icUpdatePoint(); icLayers.selection = true; icUI.layers.selection.checked(true); icMessage(''); icRefresh();
}
function icPalette() {
  if (icUI.palette.value() === 'Personalizada') return;
  icColors = icUI.palette.value() === 'Bauhaus'
    ? { one: '#d63132', two: '#2866c7', sources: '#e9b824' }
    : { one: IC.color, two: IC.color, sources: '#dca617' };
  for (const key of Object.keys(icColors)) icUI.pickers[key].value(icColors[key]); icRefresh();
}
function icRestore() {
  icK = IC.initialK; icD = IC.initialD; icPoint = { x: 0, y: 0 };
  icView = { zoom: 1, cx: 0, cy: 0 };
  icLayers = { one: true, two: true, sources: false, axes: false, grid: false, labels: false, selection: false };
  icColors = { one: IC.color, two: IC.color, sources: '#dca617' };
  icUI.palette.value('Desmos');
  for (const key of Object.keys(icLayers)) icUI.layers[key].checked(icLayers[key]);
  for (const key of Object.keys(icColors)) icUI.pickers[key].value(icColors[key]);
  icGenerateRadii(); icUpdateCenters(); icUpdatePoint(); icMessage(''); icRefresh();
}
function mousePressed() {
  if (!icInside(mouseX, mouseY)) return;
  icDrag = { x: mouseX, y: mouseY, cx: icView.cx, cy: icView.cy, moved: false };
}
function mouseDragged() {
  if (!icDrag) return;
  const dx = mouseX - icDrag.x, dy = mouseY - icDrag.y;
  if (Math.hypot(dx, dy) < 4 && !icDrag.moved) return;
  icDrag.moved = true;
  icView.cx = icClamp(icDrag.cx - dx / icMap.scale, -200, 200);
  icView.cy = icClamp(icDrag.cy + dy / icMap.scale, -200, 200);
  icRefresh(); return false;
}
function mouseReleased() {
  if (!icDrag) return;
  if (!icDrag.moved && icInside(mouseX, mouseY)) icSetPoint(icMathX(mouseX), icMathY(mouseY));
  icDrag = null;
}
function mouseWheel(event) {
  if (!icInside(mouseX, mouseY)) return;
  const x = icMathX(mouseX), y = icMathY(mouseY);
  icView.zoom = icClamp(icView.zoom * Math.exp(-event.delta * 0.001), 0.5, 8); icLayout();
  icView.cx = icClamp(icView.cx + x - icMathX(mouseX), -200, 200);
  icView.cy = icClamp(icView.cy + y - icMathY(mouseY), -200, 200);
  icRefresh(); return false;
}
function windowResized() {
  if (!icBox) return;
  const size = icSize(); resizeCanvas(size.w, size.h, true); icRefresh();
}

// 9. EXPLICAÇÃO MATEMÁTICA E EXPLORAÇÃO
function icExplanation() {
  createElement('h2', 'Modelo matemático').parent(icRoot);
  createP('As famílias são x² + y² = R² e (x − d)² + y² = R², com R = 0,1,…,K₀. Os centros são S₁ = (0,0) e S₂ = (d,0). d é um deslocamento com sinal; a distância entre os centros é |d|. R = 0 é degenerado. A camada Fontes é um acréscimo para orientação.').parent(icRoot);
  createP('O original é uma representação geométrica estática. Não há tempo, amplitude resultante, intensidade, atenuação ou movimento de partículas. O cruzamento de linhas não identifica automaticamente máximos e mínimos físicos de interferência.').parent(icRoot);
  createP('Em um ponto P, r₁ = √(x² + y²), r₂ = √((x − d)² + y²) e Δr = r₂ − r₁. A desigualdade triangular garante |Δr| ≤ |d|. Para d ≠ 0, a mediatriz x = d/2 contém os pontos equidistantes. Circunferências de mesmo raio R se cruzam em x = d/2 e y = ±√(R² − d²/4), quando R ≥ |d|/2.').parent(icRoot);
  createP('Se forem acrescentadas fontes coerentes em fase e um comprimento de onda λ, a teoria permite investigar condições construtivas Δr = mλ e destrutivas Δr = (m + 1/2)λ. Essas hipóteses não pertencem às expressões recuperadas e não são usadas para classificar o ponto neste explorador. O espaçamento radial 1 não é automaticamente um λ físico.').parent(icRoot);
  createElement('h2', 'Sugestões de exploração').parent(icRoot);
  const list = createElement('ol').parent(icRoot);
  [
    'Coincidência: ajuste d = 0 e escolha Bauhaus. Ative uma família por vez. As equações e os centros coincidem; investigue por que as contagens por família diferem do número de circunferências distintas. A cor final depende da ordem de desenho, não de uma soma de intensidades.',
    'Simetria: compare d = 6 e d = −6, mantendo a câmera centralizada. Observe a reflexão do padrão em relação ao eixo vertical e confirme que a distância |d| permanece 6.',
    'Percursos iguais: use P na mediatriz, ative Fontes e Rótulos e varie a coordenada y de P. Confirme r₁ = r₂ e Δr = 0 para x = d/2. Ao mudar d, use novamente o botão para reposicionar P.',
    'Limite da diferença de percursos: escolha d = 6 e P à direita das fontes. Obtenha Δr = −6 e |Δr| = |d|. Altere y e observe |Δr| ≤ |d|; relacione o resultado à desigualdade triangular.',
    'Quantidade e câmera: na janela inicial, compare K₀ = 100 e 300. A imagem é a mesma porque os círculos acrescentados ficam fora da janela. Reduza o zoom para 0,5×, centralize os centros da câmera em zero e compare novamente. Agora parte dos raios maiores passa a intersectar a janela, sem mudar a geometria de nenhum círculo existente.'
  ].forEach(item => createElement('li', item).parent(list));
}


// A visualização e os controles compartilham a primeira linha.
let waveHost, waveSide, waveNotes;
function waveLayout(root) {
  createElement('style', `
    html{scrollbar-gutter:stable}
    #ic-explorer{box-sizing:border-box;max-width:1640px;margin:auto;padding:24px;background:#000;overflow-wrap:anywhere}
    #ic-explorer h1{margin:0 0 22px;font:normal clamp(26px,3vw,40px)/1.2 Georgia,serif}
    #ic-explorer .work{display:grid;grid-template-columns:minmax(0,1fr) 350px;align-items:start;gap:20px;margin-bottom:18px}
    #ic-explorer .visual{min-width:0;position:sticky;top:16px;background:#000;box-shadow:0 0 0 1px #455668;border-radius:7px;overflow:hidden}
    #ic-explorer .visual canvas{display:block;max-width:100%;border:0;touch-action:none}
    #ic-explorer .side{contain:size;align-self:stretch;min-height:340px;min-width:0;max-height:min(750px,calc(100dvh - 48px));overflow-y:auto;scrollbar-gutter:stable;padding:4px 7px 4px 3px;scrollbar-color:#607b92 #101823}
    #ic-explorer .side fieldset,#ic-explorer .side section{min-width:0;margin:0 0 12px;padding:14px;background:#151e2a;border:1px solid #384b60;border-radius:7px}
    #ic-explorer .side h2,#ic-explorer .side legend{font:bold 17px/1.3 Arial,sans-serif;color:#f2f6fa}
    #ic-explorer .side input,#ic-explorer .side select,#ic-explorer .side button{max-width:100%;min-width:0}
    #ic-explorer .side input[type=number]{flex-shrink:0}
    #ic-explorer .side .groups{display:block;margin:0}
    #ic-explorer .side .buttons{margin-bottom:4px}
    #ic-explorer .side button,#ic-explorer .side select,#ic-explorer .side input[type=number]{background:#09111b;border-color:#506579}
    #ic-explorer .side button:hover{background:#30475e}
    #ic-explorer .side :focus-visible{outline:2px solid #ffd35e;outline-offset:2px}
    #ic-explorer .notes{line-height:1.55;color:#cedbe7;margin-top:14px}
    #ic-explorer .notes p,#ic-explorer .notes small{display:block;margin:6px 0;font-size:15px;color:inherit}
    #ic-explorer .notes .intro{text-align:left;margin:0 0 10px;font-size:17px}
    @media(max-width:800px){
      #ic-explorer{padding:16px 12px}
      #ic-explorer .work{grid-template-columns:minmax(0,1fr);gap:14px}
      #ic-explorer .visual{position:static}
      #ic-explorer .side{contain:none;min-height:0;max-height:none;overflow:visible;padding:0}
    }
  `);
  const work=createDiv().class('work').parent(root);
  waveHost=createDiv().class('visual').parent(work);
  waveSide=createElement('aside').class('side').attribute('aria-label','Controles do explorador').parent(work);
  waveNotes=createDiv().class('notes').parent(root);
}
