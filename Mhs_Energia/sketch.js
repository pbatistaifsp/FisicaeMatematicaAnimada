// MHS ENERGIA — EXPLORADOR DIDÁTICO — ETAPA 3
// Cole este arquivo completo em sketch.js no editor p5.js.
// Dependência: somente p5.js. Interface criada pelo próprio sketch.

// 1. CONSTANTES E PARÂMETROS
const EN = {
  tMax: 4 * Math.PI, duration: 20, samples: 1400,
  initial: { a: 1.35, w: 0.5, t: 0.7, speed: 1 },
  limits: { a: [1, 5, 0.01], w: [0.5, 2, 0.1],
    t: [0, 4 * Math.PI, 0.01], speed: [0.1, 3, 0.1] },
  view: { xmin: -3.3175132910911724, xmax: 12.808668330616515,
    ymin: -2.334573999722217, ymax: 4.195093664582039 },
  palettes: { Oceano: ['#59acb2','#be81a9'] }

};
let en = { ...EN.initial }, enPlaying = false, enLast = null;
let enTheme = 'Fundo Preto';
let enColors = [...EN.palettes.Oceano];
let enLayers = { potential: true, kinetic: true, points: true,
  mass: true, reference: true, axes: true, grid: false, labels: true };
let enCamera = { x: 0, y: 0, zoom: 1 };
let enCurves = [], enBuilds = 0, enSelected = null, enDrag = null;
let enRoot, enCanvas, enHost, enPanel, enMessage;
let enFields = {}, enChecks = {}, enUI = {}, enPlot;

// 2. MODELO MATEMÁTICO
// U* e K* são energias reduzidas, sem unidade em joules definida.
function enModel(t, a = en.a, w = en.w) {
  const phase = w * t, c = Math.cos(phase), s = Math.sin(phase);
  return { t, phase, x: a * c, u: a * a * c * c,
    k: a * a * s * s, total: a * a, my: -a / 4 + a * c };
}
function enClamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }
function enAdvance(t, seconds, speed) {
  const p = EN.tMax;
  return ((t + seconds * p / EN.duration * speed) % p + p) % p;
}

// 3. GERAÇÃO DOS OBJETOS — CACHE SOMENTE DO MODELO
function enBuild() {
  enCurves = Array.from({ length: EN.samples + 1 }, (_, i) =>
    enModel(EN.tMax * i / EN.samples));
  enBuilds++;
}

// 4. TRANSFORMAÇÕES E CÂMERA
// Escalas independentes como squareAxes=false no Desmos.
function enBounds() {
  const v = EN.view, z = enCamera.zoom;
  const cx = (v.xmin + v.xmax) / 2 + enCamera.x;
  const cy = (v.ymin + v.ymax) / 2 + enCamera.y;
  const hx = (v.xmax - v.xmin) / (2 * z);
  const hy = (v.ymax - v.ymin) / (2 * z);
  return { xmin: cx - hx, xmax: cx + hx, ymin: cy - hy, ymax: cy + hy };
}
function enLayout() {
  enPlot = { l: 48, r: width - 22, t: 58, b: height - 40 };
}
function enSX(x) {
  const b = enBounds();
  return enPlot.l + (x - b.xmin) / (b.xmax - b.xmin) * (enPlot.r - enPlot.l);
}
function enSY(y) {
  const b = enBounds();
  return enPlot.b - (y - b.ymin) / (b.ymax - b.ymin) * (enPlot.b - enPlot.t);
}
function enWorld(px, py) {
  const b = enBounds();
  return { x: b.xmin + (px - enPlot.l) / (enPlot.r - enPlot.l) * (b.xmax - b.xmin),
    y: b.ymax - (py - enPlot.t) / (enPlot.b - enPlot.t) * (b.ymax - b.ymin) };
}
function enInside(x, y) {
  const b = enBounds();
  return x >= b.xmin && x <= b.xmax && y >= b.ymin && y <= b.ymax;
}
function enSetZoom(z, px = (enPlot.l + enPlot.r) / 2,
  py = (enPlot.t + enPlot.b) / 2) {
  const before = enWorld(px, py);
  enCamera.zoom = enClamp(z, 0.5, 5);
  const after = enWorld(px, py);
  enCamera.x += before.x - after.x;
  enCamera.y += before.y - after.y;
  enUI.zoom.value = enCamera.zoom;
  enRefresh();
}

// 5. ANIMAÇÃO — TEMPO DECORRIDO, NÃO CONTAGEM DE QUADROS
function enTick() {
  if (!enPlaying) return;
  const now = performance.now();
  if (enLast !== null) en.t = enAdvance(en.t, (now - enLast) / 1000, en.speed);
  enLast = now;
}
function enPlay(on) {
  enPlaying = on; enLast = null;
  enUI.play.textContent = on ? 'Pausar' : 'Reproduzir';
  if (on) loop(); else { noLoop(); redraw(); }
}
function enRefresh() { if (!enPlaying) redraw(); }

// 6. DESENHO
function setup() {
  enInterface();
  const size = enSize();
  enCanvas = createCanvas(size.w, size.h);
  enCanvas.parent(enHost);
  enCanvas.style('display', 'block').style('width', '100%').style('height', 'auto')
    .style('touch-action', 'none');
  pixelDensity(Math.min(window.devicePixelRatio || 1, 2));
  textFont('Arial'); enLayout(); enBuild(); enBindPointer();
  document.addEventListener('visibilitychange', () => { enLast = null; });
  noLoop();
}
function draw() {
  enTick(); enLayout();
  const dark = enTheme === 'Fundo Preto', fg = dark ? '#eeeeee' : '#111111';
  background(dark ? '#000000' : '#ffffff');
  noStroke(); fill(fg); textSize(width < 540 ? 14 : 18); textAlign(LEFT, TOP);
  text('MHS · Energia potencial e cinética', 14, 10);
  textSize(12);
  fill(enColors[0]); text('● U* potencial', 14, 36);
  fill(enColors[1]); text('● K* cinética', 135, 36);
  fill(fg); text('● M', 252, 36);
  const ctx = drawingContext;
  ctx.save(); ctx.beginPath(); ctx.rect(enPlot.l, enPlot.t,
    enPlot.r - enPlot.l, enPlot.b - enPlot.t); ctx.clip();
  if (enLayers.grid) enGrid(dark);
  stroke(fg); strokeWeight(1);
  if (enLayers.axes) {
    line(enPlot.l, enSY(0), enPlot.r, enSY(0));
    line(enSX(0), enPlot.t, enSX(0), enPlot.b);
  }
  if (enLayers.reference) {
    ctx.setLineDash([6, 5]); stroke(dark ? '#999999' : '#aaaaaa');
    line(enSX(0), enSY(en.a * en.a), enSX(16 * Math.PI), enSY(en.a * en.a));
    line(enSX(0), enSY(0), enSX(16 * Math.PI), enSY(0));
    ctx.setLineDash([]);
    if (enLayers.labels) {
      noStroke(); fill(fg); textAlign(RIGHT, CENTER); textSize(12);
      text('E', enSX(0) - 7, enSY(en.a * en.a));
      text('0', enSX(0) - 7, enSY(0) + 10);
    }
  }
  if (enLayers.potential) enCurve('u', enColors[0]);
  if (enLayers.kinetic) enCurve('k', enColors[1]);
  const m = enModel(en.t);
  if (enLayers.points && enLayers.potential)
    enDot(en.t, m.u, 20, enColors[0], 'Energia Potencial', -18, 'u');
  if (enLayers.points && enLayers.kinetic)
    enDot(en.t, m.k, 20, enColors[1], 'Energia Cinética', 19, 'k');
  if (enLayers.mass) enDot(-1, m.my, 29, fg, 'M', -25, 'm');
  ctx.restore();
  if (enLayers.axes && enLayers.labels) {
    noStroke(); fill(fg); textSize(15); textAlign(RIGHT, TOP);
    text('t', enPlot.r, enPlot.b + 12);
    push(); translate(15, (enPlot.t + enPlot.b) / 2); rotate(-Math.PI / 2);
    textAlign(CENTER, CENTER); text('Energia reduzida', 0, 0); pop();
  }
  enUpdatePanel();
}
function enCurve(key, col) {
  noFill(); stroke(col); strokeWeight(2.5); beginShape();
  for (const m of enCurves) vertex(enSX(m.t), enSY(m[key]));
  endShape();
}
function enDot(x, y, size, col, label, dy, id) {
  if (!enInside(x, y)) return;
  const px = enSX(x), py = enSY(y);
  noStroke(); fill(col); circle(px, py, size);
  if (enSelected === id) {
    noFill(); stroke(enTheme === 'Fundo Preto' ? '#ffcf40' : '#444444');
    strokeWeight(2); circle(px, py, size + 8);
  }
  if (enLayers.labels) {
    noStroke(); fill(col); textSize(12);
    const left = px > enPlot.r - 150;
    textAlign(left ? RIGHT : LEFT, CENTER);
    text(label, px + (left ? -14 : 14), py + dy);
  }
}
function enGrid(dark) {
  const b = enBounds(); stroke(dark ? '#252525' : '#eeeeee'); strokeWeight(1);
  const step = span => {
    const base = 10 ** Math.floor(Math.log10(span / 8));
    const r = span / 8 / base;
    return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 5 ? 5 : 10) * base;
  };
  const sx = step(b.xmax - b.xmin), sy = step(b.ymax - b.ymin);
  for (let x = Math.ceil(b.xmin / sx) * sx; x <= b.xmax; x += sx)
    line(enSX(x), enPlot.t, enSX(x), enPlot.b);
  for (let y = Math.ceil(b.ymin / sy) * sy; y <= b.ymax; y += sy)
    line(enPlot.l, enSY(y), enPlot.r, enSY(y));
}
function enSize() {
  const w = Math.max(280, Math.min(1180, enHost.clientWidth || windowWidth - 32));
  return { w, h: Math.max(360, Math.min(600, w * 0.52)) };
}
function windowResized() {
  const s = enSize(); resizeCanvas(s.w, s.h); enLayout(); enRefresh();
}

// 7. INTERFACE E EVENTOS
// HTML nativo: o mesmo código funciona no editor e no site.
function enEl(tag, parent, text = '', cls = '') {
  const e = document.createElement(tag); e.textContent = text;
  if (cls) e.className = cls; parent.appendChild(e); return e;
}
function enButton(parent, title, action) {
  const b = enEl('button', parent, title); b.type = 'button';
  b.addEventListener('click', action); return b;
}
function enGroup(parent, title) {
  const g = enEl('section', parent, '', 'en-group'); enEl('h2', g, title); return g;
}
function enField(parent, key, title, hint) {
  const [min, max, step] = EN.limits[key];
  const row = enEl('div', parent, '', 'en-field');
  const label = enEl('label', row, title); label.htmlFor = 'en-' + key;
  const line = enEl('div', row, '', 'en-inputs');
  const range = enEl('input', line); range.type = 'range'; range.id = 'en-' + key;
  Object.assign(range, { min, max, step, value: en[key] });
  const num = enEl('input', line); num.type = 'number';
  Object.assign(num, { min, max, step: 'any', value: en[key] });
  num.setAttribute('aria-label', title + ' valor');
  enEl('small', row, hint);
  const set = value => {
    if (key === 't') enPlay(false);
    en[key] = value; enLast = null;
    if (key === 'a' || key === 'w') enBuild();
    range.value = value; num.value = value;
    num.removeAttribute('aria-invalid'); enMessage.textContent = ''; enRefresh();
  };
  range.addEventListener('input', () => set(Number(range.value)));
  num.addEventListener('change', () => {
    const value = Number(num.value);
    if (num.value.trim() === '' || !Number.isFinite(value) || value < min || value > max) {
      num.setAttribute('aria-invalid', 'true');
      enMessage.textContent = `${title}: informe um valor entre ${min} e ${max.toFixed(6)}. O modelo foi mantido.`;
      return;
    }
    if (key === 'w' && Math.abs((value - min) / step - Math.round((value - min) / step)) > 1e-8) {
      num.setAttribute('aria-invalid', 'true');
      enMessage.textContent = 'Frequência angular: use incrementos de 0,1 a partir de 0,5.'; return;
    }
    set(value);
  });
  enFields[key] = { range, num };
}
function enInterface() {
  const style = document.createElement('style');
  style.textContent = `
    body{margin:0;background:#000000;color:#edf5fa;font-family:Arial,sans-serif}
    #en-explorer{max-width:1180px;margin:24px auto;padding:0 16px 30px}
    #en-explorer *{box-sizing:border-box} #en-explorer h1{text-align:center;font-size:clamp(25px,4vw,36px);margin:0 0 10px}
    #en-explorer h2{font-size:18px;margin:0 0 12px} #en-explorer p,#en-explorer li{line-height:1.6}
    .en-description{text-align:center;margin:0 0 18px}.en-canvas{border:1px solid #d9dfe7;border-radius:8px;overflow:hidden}
    .en-groups{display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:12px;margin-top:12px}
    .en-group,.en-results{background:white;border:1px solid #d9dfe7;border-radius:8px;padding:16px}
    .en-field{margin:0 0 12px}.en-field label{display:block;margin-bottom:5px;font-size:14px}.en-inputs{display:flex;align-items:center;gap:8px}
    .en-inputs input[type=range]{flex:1;min-width:80px}.en-inputs input[type=number]{width:90px}
    #en-explorer small{display:block;color:#bccdd8;font-size:12px;line-height:1.5;margin-top:5px}
    #en-explorer button,#en-explorer select,#en-explorer input[type=number]{font:inherit;padding:7px;border:1px solid #bcc6d4;border-radius:5px;background:#fff;color:#edf5fa}
    #en-explorer button{cursor:pointer;margin:3px 5px 3px 0}#en-explorer button:hover{background:#eaf0f8}
    #en-explorer input[type=color]{width:45px;height:30px;vertical-align:middle;margin:5px 8px}
    #en-explorer :focus-visible{outline:3px solid #2356a8;outline-offset:2px}
    #en-explorer [aria-invalid=true]{outline:2px solid #bd3434}.en-check{display:inline-block;margin:5px 10px 5px 0;font-size:14px}
    .en-results{margin-top:8px}.en-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:10px}
    .en-metric{padding:10px 0}.en-metric span{display:block;color:#bccdd8;font-size:13px}.en-metric strong{display:block;font-size:22px;margin-top:6px}
    .en-message{color:#a52b2b;min-height:24px;padding:8px 0;font-size:14px}.en-note{font-size:13px}
    .en-explain{padding:24px 2px}.en-explain li{margin-bottom:12px}.en-math{font-size:17px;line-height:1.8}
    #en-explorer table{width:100%;border-collapse:collapse;font-size:14px}#en-explorer td{padding:8px 4px;border-bottom:1px solid #e2e6ed}
    @media(max-width:440px){#en-explorer{padding:0 8px}.en-groups{grid-template-columns:1fr}}
  `; document.head.appendChild(style);
  enRoot = enEl('main', document.body); enRoot.id = 'en-explorer';
  enEl('h1', enRoot, 'MHS Energia');
  enEl('p', enRoot, 'Explore a troca entre energia potencial e cinética e acompanhe o ponto oscilante M.', 'en-description');
  enHost = enEl('div', enRoot, '', 'en-canvas');
  const groups = enEl('div', enRoot, '', 'en-groups');
  const model = enGroup(groups, 'Parâmetros matemáticos');
  enField(model, 'a', 'Amplitude a', '1 a 5 · incremento 0,01 · unidade de comprimento não definida');
  enField(model, 'w', 'Frequência angular w', '0,5 a 2 · incremento 0,1 · rad por unidade de t');
  const play = enGroup(groups, 'Animação');
  enField(play, 't', 'Parâmetro t₁', '0 a 4π ≈ 12,566371 · incremento 0,01 · ajuste manual pausa');
  enField(play, 'speed', 'Velocidade de reprodução', '0,1× a 3× · em 1×, um percurso dura 20 s reais');
  enUI.play = enButton(play, 'Reproduzir', () => enPlay(!enPlaying));
  enButton(play, 'Reiniciar', () => { en.t = 0; enLast = null; enSync(); enRefresh(); });
  const view = enGroup(groups, 'Visualização e câmera');

  const zoomLabel = enEl('label', view, 'Zoom de tela ', 'en-field');
  enUI.zoom = enEl('input', zoomLabel); enUI.zoom.type = 'range';
  Object.assign(enUI.zoom, { min: 0.5, max: 5, step: 0.01, value: 1 });
  enUI.zoom.addEventListener('input', () => enSetZoom(Number(enUI.zoom.value)));
  enUI.zoomText = enEl('small', view, '1,00×');
  enButton(view, 'Centralizar', () => { enCamera = { x: 0, y: 0, zoom: 1 }; enUI.zoom.value = 1; enRefresh(); });
  enEl('small', view, 'Arraste o fundo para deslocar a câmera. A roda do mouse controla o zoom. Estas ações não alteram o modelo.');
  const layers = enGroup(groups, 'Camadas');
  const names = { potential: 'Curva potencial', kinetic: 'Curva cinética', points: 'Pontos de energia',
    mass: 'Ponto M', reference: 'Referências 0 e E', axes: 'Eixos', grid: 'Grade', labels: 'Rótulos' };
  for (const [key, title] of Object.entries(names)) {
    const label = enEl('label', layers, '', 'en-check');
    const c = enEl('input', label); c.type = 'checkbox'; c.checked = enLayers[key];
    enEl('span', label, ' ' + title); enChecks[key] = c;
    c.addEventListener('change', () => { enLayers[key] = c.checked; enRefresh(); });
  }

  const actions = enGroup(groups, 'Configuração e imagem');
  enButton(actions, 'Restaurar configuração inicial', enRestore);
  enButton(actions, 'Exportar PNG', () => {
    const wasPlaying = enPlaying;
    if (wasPlaying) enPlay(false);
    draw(); saveCanvas(enCanvas, 'MHS_Energia', 'png');
    if (wasPlaying) enPlay(true);
    enMessage.textContent = 'Imagem PNG solicitada. O arquivo contém o canvas na visualização atual.';
  });
  enEl('small', actions, 'A restauração recupera parâmetros, câmera e camadas e pausa a animação.');
  oceanLayout(enRoot,enHost,groups);
  enMessage = enEl('div', enRoot, '', 'en-message'); enMessage.setAttribute('role', 'status');
  enPanel = enEl('section', enRoot, '', 'en-results'); enPanel.setAttribute('aria-label', 'Parâmetros e resultados');
  const explain = enEl('section', enRoot, '', 'en-explain');
  explain.innerHTML = `<h2>Modelo matemático</h2>
    <p class="en-math">g(t) = a cos(wt)<br>U*(t) = a² cos²(wt)<br>K*(t) = a² sen²(wt)<br>U* + K* = a²</p>
    <p>O ponto M tem coordenadas (−1, −a/4 + a cos(wt₁)). Seu centro vertical é −a/4.
    O período do deslocamento é T = 2π/w; o período das energias é T/2 = π/w.</p>
    <p>As energias são reduzidas, com dimensão [a]². Para um oscilador massa–mola, a conversão física é
    U = (mω²/2)U* e K = (mω²/2)K*, tomando w = ω. Sem massa e unidades definidas, os valores não estão em joules.
    A velocidade física seria −aw sen(wt); a função a sen(wt) não é a velocidade.</p>
    <p>O parâmetro t₁ percorre 0 a 4π. Em 1×, dt₁/dτ = 4π/20, onde τ é o tempo real de reprodução em segundos.
    A fase é wt₁, em radianos. O retorno a zero é preservado e pode causar saltos se 4π não encerrar um ciclo.
    Ao voltar de uma aba oculta, a reprodução continua do último estado apresentado.</p>
    <h2>Propostas de exploração</h2><ol>
    <li><strong>Conservação:</strong> reproduza a animação ou arraste o ponto potencial. Observe U* e K* e verifique que a soma permanece igual a a².</li>
    <li><strong>Efeito da amplitude:</strong> pause e compare a = 1 com a = 2, mantendo w e t₁. Verifique que as energias quadruplicam. Use zoom e deslocamento para visualizar o nível E.</li>
    <li><strong>Períodos:</strong> compare w = 0,5 e w = 1. Observe a distância entre máximos das curvas e verifique π/w, enquanto o deslocamento tem período 2π/w.</li>
    <li><strong>Troca de energia:</strong> fixe w = 0,5 e use t₁ = 0, π/2, π e 2π. Observe energia potencial máxima, igualdade das energias, energia cinética máxima e o extremo oposto de M.</li>
    <li><strong>Reprodução e reinício:</strong> compare velocidades 0,5× e 2×. Os valores no mesmo t₁ são iguais; o tempo real de percurso muda. Compare o retorno em w = 0,5 e w = 0,6 e investigue a continuidade dos pontos.</li>
    </ol><p class="en-note">Base: <a href="https://www.desmos.com/calculator/afdceea45d?lang=pt-BR" target="_blank" rel="noopener">construção no Desmos</a>.</p>`;
}
function enSync() {
  for (const key of Object.keys(enFields)) {
    enFields[key].range.value = en[key];
    if (document.activeElement !== enFields[key].num && enFields[key].num.getAttribute('aria-invalid') !== 'true')
      enFields[key].num.value = key === 't' ? en[key].toFixed(6) : en[key];
  }
}
function enUpdatePanel() {
  enSync(); enUI.zoomText.textContent = enCamera.zoom.toFixed(2) + '×';
  const m = enModel(en.t), err = Math.abs(m.u + m.k - m.total);
  const f = x => x.toFixed(4).replace('.', ',');
  const metrics = [['t₁', f(en.t)], ['Fase wt₁ (rad)', f(m.phase)], ['U* ([a]²)', f(m.u)],
    ['K* ([a]²)', f(m.k)], ['Energia total a²', f(m.total)], ['Erro da soma', err.toExponential(1)]];
  let selection = 'Clique em um ponto para consultar suas propriedades. Arraste o ponto potencial para ajustar t₁.';
  if (enSelected === 'u') selection = `Ponto potencial: (${f(en.t)}, ${f(m.u)}). U* = a² cos²(wt₁).`;
  if (enSelected === 'k') selection = `Ponto cinético: (${f(en.t)}, ${f(m.k)}). K* = a² sen²(wt₁).`;
  if (enSelected === 'm') selection = `Ponto M: (−1, ${f(m.my)}). Deslocamento em relação ao centro: ${f(m.x)}.`;
  const b = enBounds();
  const cropped = en.a * en.a > b.ymax || -1.25 * en.a < b.ymin || 0 < b.xmin || EN.tMax > b.xmax;
  enPanel.innerHTML = `<h2>Parâmetros e resultados</h2><p>${enPlaying ? 'Em reprodução' : 'Pausado'} · ${f(en.speed)}× · percurso em ${f(20 / en.speed)} s reais</p>
    <div class="en-metrics">${metrics.map(([label, value]) => `<div class="en-metric"><span>${label}</span><strong>${value}</strong></div>`).join('')}</div>
    <table><tbody><tr><td>Amplitude a</td><td>${f(en.a)} · unidade não definida</td></tr>
    <tr><td>Frequência angular w</td><td>${f(en.w)} rad/unidade de t</td></tr>
    <tr><td>Período do deslocamento</td><td>${f(2 * Math.PI / en.w)} unidades de t</td></tr>
    <tr><td>Período das energias</td><td>${f(Math.PI / en.w)} unidades de t</td></tr></tbody></table>
    <p class="en-note">${err < 1e-10 ? 'Conservação verificada: U* + K* = a².' : 'Verifique a consistência numérica.'}</p>
    <p class="en-note">${selection}</p>${cropped ? '<p class="en-note">Parte da construção está fora da janela atual. Reduza o zoom ou arraste o fundo; os valores calculados permanecem válidos.</p>' : ''}`;
}
function enRestore() {
  en = { ...EN.initial }; enCamera = { x: 0, y: 0, zoom: 1 };

  enLayers = { potential: true, kinetic: true, points: true, mass: true,
    reference: true, axes: true, grid: false, labels: true };
  enSelected = null; enDrag = null;
  enUI.zoom.value = 1;

  Object.keys(enChecks).forEach(k => { enChecks[k].checked = enLayers[k]; });
  Object.values(enFields).forEach(f => f.num.removeAttribute('aria-invalid'));
  enMessage.textContent = ''; enBuild(); enSync(); enPlay(false);
}
function enHit(px, py) {
  const m = enModel(en.t), candidates = [];
  if (enLayers.points && enLayers.potential) candidates.push(['u', en.t, m.u, 18]);
  if (enLayers.points && enLayers.kinetic) candidates.push(['k', en.t, m.k, 18]);
  if (enLayers.mass) candidates.push(['m', -1, m.my, 23]);
  let best = null, distance = Infinity;
  for (const [id, x, y, radius] of candidates) {
    const d = Math.hypot(px - enSX(x), py - enSY(y));
    if (enInside(x, y) && d <= radius && d < distance) { best = id; distance = d; }
  }
  return best;
}
function enBindPointer() {
  const c = enCanvas.elt;
  const point = e => {
    const r = c.getBoundingClientRect();
    return { x: (e.clientX - r.left) * width / r.width, y: (e.clientY - r.top) * height / r.height };
  };
  c.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    const p = point(e);
    if (p.x < enPlot.l || p.x > enPlot.r || p.y < enPlot.t || p.y > enPlot.b) return;
    const hit = enHit(p.x, p.y); enSelected = hit;
    if (hit === 'u') enPlay(false);
    enDrag = { mode: hit === 'u' ? 'time' : hit ? 'select' : 'pan',
      pointer: e.pointerId, start: enWorld(p.x, p.y), camera: { ...enCamera } };
    c.setPointerCapture(e.pointerId); enRefresh();
  });
  c.addEventListener('pointermove', e => {
    if (!enDrag || e.pointerId !== enDrag.pointer) return;
    const p = point(e);
    if (enDrag.mode === 'time') {
      en.t = enClamp(enWorld(p.x, p.y).x, 0, EN.tMax); enSync();
    } else if (enDrag.mode === 'pan') {
      enCamera = { ...enDrag.camera };
      const now = enWorld(p.x, p.y);
      enCamera.x += enDrag.start.x - now.x; enCamera.y += enDrag.start.y - now.y;
    }
    enRefresh();
  });
  const end = e => { if (enDrag && e.pointerId === enDrag.pointer) enDrag = null; };
  c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
  c.addEventListener('lostpointercapture', () => { enDrag = null; });
  c.addEventListener('wheel', e => {
    const p = point(e); e.preventDefault();
    enSetZoom(enCamera.zoom * Math.exp(-e.deltaY * 0.001), p.x, p.y);
  }, { passive: false });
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
