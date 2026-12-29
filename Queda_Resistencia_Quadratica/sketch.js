/*
  Explorador didático: queda livre de Galileu e arrasto quadrático.
  Sketch completo em modo global, executável no editor p5.js.

  Convenção do modelo-fonte: y é a altura, positiva para cima, e as
  velocidades iniciais negativas indicam movimento para baixo. Neste
  sketch, u = -v é a velocidade de queda, positiva para baixo.

  k é o coeficiente quadrático por unidade de massa, em m^-1. No notebook,
  B = -1/2 C rho A e a aceleração do arrasto é escrita para m = 1 kg.
  A relação usada aqui é k = |B|/m. Com os dados do notebook, k ≈ 0,20034 m^-1;
  a malha de controle de 0,02 usa k = 0,20 m^-1 como valor inicial próximo.
*/

// -----------------------------------------------------------------------------
// 1. Constantes, parâmetros e estado da aplicação
// -----------------------------------------------------------------------------
const G = 9.8;                 // aceleração gravitacional (m/s²)
const Y0 = 100;                // altura inicial (m)
const DELTA_T_ODD = 1;         // intervalos iguais para a lei de Galileu (s)
const SPEED_STEP = 0.05;        // passo da velocidade da animação
const SPEED_MAX_INDEX = 20;     // velocidade varia de 0,05× a 1,00×

let kDrag = 0.20;               // coeficiente quadrático por unidade de massa (m⁻¹)
let animationSpeed = 1.00;      // fator de velocidade da animação
let showGalileo = true;
let showDrag0 = true;
let isPlaying = false;
let simTime = 0;
let frameCounter = 0;
let lastMetricsFrame = -100;
let hostRoot;
let canvasHolder;

const PALETTE = {
  page: '#080b10',
  panel: '#111820',
  panelDeep: '#0c1219',
  border: '#293541',
  grid: '#2b3742',
  text: '#f3f5f7',
  muted: '#b2bdc8',
  red: '#f04e37',
  blue: '#3c83e6',
  yellow: '#f2c230',
  teal: '#49c2b0',
  cursor: '#ffffff'
};

const SERIES = [
  { id: 'galileo', label: 'Queda livre, v₀ = 0', color: PALETTE.red, initialDownSpeed: 0, drag: false },
  { id: 'variable', color: PALETTE.yellow, initialDownSpeed: 10, drag: true,
    get label() { return `Arrasto quadrático, v₀ = −${this.initialDownSpeed} m/s`; } },
  { id: 'drag0', label: 'Arrasto quadrático, v₀ = 0', color: PALETTE.teal, initialDownSpeed: 0, drag: true }
];

// -----------------------------------------------------------------------------
// 2. Modelo matemático e cálculos
// -----------------------------------------------------------------------------
// u = -v é a velocidade positiva para baixo. Para k > 0:
//     du/dt = g - k u²
// O notebook usa v positiva para cima e B negativo: dv/dt = -g - Bv².
function fallDistanceFree(t, u0 = 0) {
  return u0 * t + 0.5 * G * t * t;
}

function fallSpeedFree(t, u0 = 0) {
  return u0 + G * t;
}

function logCosh(x) {
  const ax = Math.abs(x);
  return ax + Math.log1p(Math.exp(-2 * ax)) - Math.LN2;
}

function logSinhPositive(x) {
  if (x < 1e-5) return Math.log(Math.sinh(x));
  return x + Math.log1p(-Math.exp(-2 * x)) - Math.LN2;
}

// Solução analítica do arrasto quadrático. Os dois ramos são necessários:
// u0 < vt aproxima-se de vt por baixo (tanh); u0 > vt aproxima-se por cima (coth).
function fallSpeedQuadratic(t, k, u0) {
  if (k <= 1e-12) return fallSpeedFree(t, u0);

  const terminalSpeed = Math.sqrt(G / k);
  const rate = Math.sqrt(G * k);
  const ratio = u0 / terminalSpeed;

  if (Math.abs(ratio - 1) < 1e-10) return terminalSpeed;

  if (ratio < 1) {
    const z = Math.atanh(ratio);
    return terminalSpeed * Math.tanh(rate * t + z);
  }

  const z = 0.5 * Math.log((ratio + 1) / (ratio - 1)); // arccoth(ratio)
  return terminalSpeed / Math.tanh(rate * t + z);
}

function fallDistanceQuadratic(t, k, u0) {
  if (k <= 1e-12) return fallDistanceFree(t, u0);

  const terminalSpeed = Math.sqrt(G / k);
  const rate = Math.sqrt(G * k);
  const ratio = u0 / terminalSpeed;

  if (Math.abs(ratio - 1) < 1e-10) return terminalSpeed * t;

  if (ratio < 1) {
    const z = Math.atanh(ratio);
    return (logCosh(rate * t + z) - logCosh(z)) / k;
  }

  const z = 0.5 * Math.log((ratio + 1) / (ratio - 1));
  return (logSinhPositive(rate * t + z) - logSinhPositive(z)) / k;
}

function heightFor(series, t) {
  const distance = series.drag
    ? fallDistanceQuadratic(t, kDrag, series.initialDownSpeed)
    : fallDistanceFree(t, series.initialDownSpeed);
  return Math.max(0, Y0 - distance);
}

function downwardSpeedFor(series, t) {
  return series.drag
    ? fallSpeedQuadratic(t, kDrag, series.initialDownSpeed)
    : fallSpeedFree(t, series.initialDownSpeed);
}

// Bisseção para localizar o primeiro instante em que a altura chega a zero.
function impactTime(series) {
  let low = 0;
  let high = Math.max(1, Math.sqrt((2 * Y0) / G));
  const distanceAt = t => series.drag
    ? fallDistanceQuadratic(t, kDrag, series.initialDownSpeed)
    : fallDistanceFree(t, series.initialDownSpeed);

  while (distanceAt(high) < Y0 && high < 1e6) high *= 2;
  for (let i = 0; i < 72; i++) {
    const mid = 0.5 * (low + high);
    if (distanceAt(mid) < Y0) low = mid;
    else high = mid;
  }
  return 0.5 * (low + high);
}

function selectedSeries() {
  const selected = [];
  if (showGalileo) selected.push(SERIES[0]);
  selected.push(SERIES[1]);
  if (showDrag0) selected.push(SERIES[2]);
  return selected;
}

function updateLegend() {
  document.getElementById('fa-legend').innerHTML = selectedSeries().map(s =>
    `<span><i class="fa-swatch" style="background:${s.color}"></i>${s.label}</span>`
  ).join('');
}

function endTime() {
  return Math.max(...selectedSeries().map(impactTime));
}

function resetAnimation() {
  isPlaying = false;
  simTime = 0;
  updatePlayButton();
  updateReadouts(true);
}

// -----------------------------------------------------------------------------
// 3. Interface e controles didáticos
// -----------------------------------------------------------------------------
function installStyles() {
  const style = document.createElement('style');
  style.textContent = `
    html, body { margin:0; min-height:100%; background:${PALETTE.page}; color:${PALETTE.text};
      font-family:Arial,Helvetica,sans-serif; }
    #fall-app { max-width:1480px; margin:0 auto; padding:22px; box-sizing:border-box; }
    #fall-app * { box-sizing:border-box; }
    .fa-head { margin:0 0 18px; }
    .fa-head h1 { margin:0 0 8px; font-size:clamp(25px,3vw,36px); color:#fff; }
    .fa-head p { max-width:1100px; margin:0; color:${PALETTE.muted}; line-height:1.55; font-size:16px; }
    .fa-layout { display:grid; grid-template-columns:minmax(0,2.15fr) minmax(290px,.9fr); gap:18px; align-items:start; }
    .fa-card { background:${PALETTE.panel}; border:1px solid ${PALETTE.border}; border-radius:12px; padding:16px; }
    .fa-chart-card { padding:0; border:0; min-width:0; position:relative; }
    #fa-canvas-holder { width:100%; position:relative; }
    #fa-canvas-holder canvas { position:absolute; inset:0; display:block; width:100% !important; height:100% !important; border-radius:8px; }
    .fa-card h2 { margin:0 0 12px; font-size:18px; }
    .fa-group { border-top:1px solid ${PALETTE.border}; margin-top:13px; padding-top:13px; }
    .fa-label { display:flex; justify-content:space-between; align-items:baseline; gap:10px; margin-bottom:7px; font-weight:700; }
    .fa-value { color:${PALETTE.yellow}; font-variant-numeric:tabular-nums; }
    .fa-help { color:${PALETTE.muted}; font-size:14px; line-height:1.45; margin:6px 0 0; }
    input[type=range] { width:100%; accent-color:${PALETTE.yellow}; }
    .fa-check { display:flex; align-items:flex-start; gap:9px; margin:10px 0; line-height:1.4; font-size:14px; }
    .fa-check input { margin-top:3px; accent-color:${PALETTE.red}; }
    .fa-stops { display:flex; justify-content:space-between; font-size:13px; color:${PALETTE.muted}; }
    #fa-v0-value { white-space:nowrap; }
    .fa-check.teal input { accent-color:${PALETTE.teal}; }
    .fa-buttons { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; }
    .fa-buttons button, .fa-action { min-height:40px; padding:9px 8px; border-radius:7px; border:1px solid #4a5967;
      color:#fff; background:#202c38; font-weight:700; cursor:pointer; }
    .fa-buttons button:hover, .fa-action:hover { background:#30404f; }
    .fa-buttons button:focus-visible, .fa-action:focus-visible, input:focus-visible { outline:2px solid ${PALETTE.yellow}; outline-offset:2px; }
    .fa-readouts { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
    .fa-metric { min-width:0; padding:9px; border-radius:8px; background:${PALETTE.panelDeep}; }
    .fa-metric small { display:block; margin-bottom:4px; color:${PALETTE.muted}; font-size:12px; }
    .fa-metric strong { font-size:14px; font-variant-numeric:tabular-nums; }
    .fa-legend { display:flex; flex-wrap:wrap; gap:10px 16px; padding:12px 14px; color:#e3e8ed; font-size:13px; }
    .fa-legend span { display:flex; align-items:center; gap:7px; }
    .fa-swatch { display:inline-block; width:12px; height:12px; border-radius:50%; }
    .fa-below { display:grid; grid-template-columns:1.1fr 1fr; gap:18px; margin-top:18px; }
    .fa-equation { font-family:Georgia,serif; font-size:18px; line-height:1.6; color:#fff; }
    .fa-note { color:${PALETTE.muted}; font-size:14px; line-height:1.55; }
    .fa-odd-cards { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; }
    .fa-odd-card { padding:9px; border:1px solid #3a4652; background:${PALETTE.panelDeep}; border-radius:8px; }
    .fa-odd-card b { display:block; color:${PALETTE.yellow}; margin-bottom:3px; }
    .fa-odd-card span { color:#e1e7ed; font-size:13px; }
    .fa-activities { padding-left:20px; color:#e1e7ed; font-size:14px; line-height:1.55; }
    .fa-action { display:inline-flex; align-items:center; justify-content:center; width:100%; text-decoration:none; text-align:center; }
    #fa-status { min-height:40px; }
    @media(max-width:880px) { #fall-app{padding:14px}.fa-layout,.fa-below{grid-template-columns:1fr} }
    @media(max-width:480px) { .fa-odd-cards{grid-template-columns:repeat(2,minmax(0,1fr))}.fa-buttons{grid-template-columns:1fr 1fr} }
  `;
  document.head.appendChild(style);
}

function buildInterface() {
  installStyles();
  hostRoot = document.createElement('main');
  hostRoot.id = 'fall-app';
  hostRoot.innerHTML = `
    <header class="fa-head">
      <h1>Queda dos corpos sob a influência da resistência do ar - Arrasto quadrático</h1>
      <p>Compare a queda livre a partir do repouso — que evidencia a lei dos números ímpares — com duas quedas sob arrasto quadrático. Uma parte do repouso e a outra tem velocidade inicial ajustável. As trajetórias compartilham a mesma escala de tempo.</p>
    </header>
    <section class="fa-layout">
      <div class="fa-card fa-chart-card">
        <div id="fa-canvas-holder"></div>
        <div id="fa-legend" class="fa-legend" aria-label="Legenda dos gráficos"></div>
      </div>
      <aside class="fa-card" aria-label="Controles do explorador">
        <h2>Controles</h2>
        <div class="fa-group">
          <div class="fa-label"><label for="fa-k">Coeficiente quadrático por unidade de massa k</label><output id="fa-k-value" class="fa-value">0,20 m⁻¹</output></div>
          <input id="fa-k" type="range" min="0.02" max="0.20" step="0.02" value="${kDrag}" aria-describedby="fa-k-help">
          <p class="fa-help" id="fa-k-help">Faixa de 0,02 a 0,20 m⁻¹, com passo de 0,02 m⁻¹. No notebook, k = |B|/m ≈ 0,20034 m⁻¹; o valor inicial do controle é 0,20 m⁻¹.</p>
        </div>
        <div class="fa-group">
          <div class="fa-label"><label for="fa-v0">Velocidade inicial v₀ com arrasto</label><output id="fa-v0-value" for="fa-v0" class="fa-value">−10 m/s</output></div>
          <input id="fa-v0" type="range" min="10" max="30" step="10" value="10" aria-valuetext="−10 m/s">
          <div class="fa-stops" aria-hidden="true"><span>−10</span><span>−20</span><span>−30</span></div>
        </div>
        <div class="fa-group">
          <strong>Trajetórias de comparação</strong>
          <label class="fa-check"><input id="fa-galileo" type="checkbox" checked><span>Queda livre, v₀ = 0 (lei dos números ímpares)</span></label>
          <label class="fa-check teal"><input id="fa-drag0" type="checkbox" checked><span>Arrasto quadrático, v₀ = 0</span></label>
        </div>
        <div class="fa-group">
          <div class="fa-label"><label for="fa-speed">Velocidade da animação</label><output id="fa-speed-value" class="fa-value">1,00×</output></div>
          <input id="fa-speed" type="range" min="1" max="${SPEED_MAX_INDEX}" step="1" value="${SPEED_MAX_INDEX}" aria-label="Velocidade da animação de 0,05 a 1,00 vezes, passo 0,05">
          <p class="fa-help">Faixa: 0,05× a 1,00×, passo 0,05×.</p>
        </div>
        <div class="fa-group fa-buttons">
          <button id="fa-play" type="button">Reproduzir</button>
          <button id="fa-pause" type="button">Pausar</button>
          <button id="fa-reset" type="button">Reiniciar</button>
        </div>
        <div class="fa-group"><button id="fa-export" class="fa-action" type="button">Exportar gráficos como PNG</button></div>
        <div class="fa-group">
          <h2>Valores no instante atual</h2>
          <div id="fa-readouts" class="fa-readouts"></div>
        </div>
        <p id="fa-status" class="fa-help" aria-live="polite">Pronto para iniciar. A animação termina quando as trajetórias visíveis atingem o solo.</p>
      </aside>
    </section>
    <section class="fa-below">
      <article class="fa-card">
        <h2>Lei dos números ímpares de Galileu</h2>
        <div class="fa-equation">s(t) = ½gt² &nbsp;&nbsp; Δs<sub>n</sub> = ½g(Δt)²(2n − 1)</div>
        <p class="fa-note">Para a queda livre a partir do repouso, os espaços percorridos em intervalos consecutivos iguais estão na razão 1 : 3 : 5 : 7 : … . Os cartões abaixo mostram os valores dos intervalos completos de 1 s. O intervalo final parcial até o impacto não pertence à sequência.</p>
        <div id="fa-odd-cards" class="fa-odd-cards"></div>
      </article>
      <article class="fa-card">
        <h2>Modelo e propostas de exploração</h2>
        <p class="fa-note">A altura inicial é 100 m e g = 9,8 m/s². Com arrasto quadrático, du/dt = g − ku², onde u = −v é a velocidade para baixo e k é o coeficiente por unidade de massa. A velocidade terminal de queda é u<sub>t</sub> = √(g/k). Para k = 0, o arrasto desaparece.</p>
        <ul class="fa-activities">
          <li>Compare os tempos de impacto para as três velocidades iniciais.</li>
          <li>Observe como a velocidade se aproxima do valor terminal quando k &gt; 0.</li>
          <li>Compare a queda livre com a trajetória de arrasto iniciada do repouso.</li>
          <li>Verifique os deslocamentos de 1 s e a razão 1 : 3 : 5 na queda livre.</li>
        </ul>
        <a class="fa-action" href="sketch.js" download="sketch.js">Baixar sketch.js completo</a>
      </article>
    </section>
  `;
  document.body.appendChild(hostRoot);
  canvasHolder = document.getElementById('fa-canvas-holder');
  bindControls();
  buildOddCards();
  updateReadouts(true);
}

function bindControls() {
  const kSlider = document.getElementById('fa-k');
  const speedSlider = document.getElementById('fa-speed');
  const v0Slider = document.getElementById('fa-v0');
  updateLegend();
  v0Slider.addEventListener('input', () => {
    // O controle mede u₀ = −v₀, positivo para baixo.
    SERIES[1].initialDownSpeed = Number(v0Slider.value);
    const label = `−${v0Slider.value} m/s`;
    document.getElementById('fa-v0-value').textContent = label;
    v0Slider.setAttribute('aria-valuetext', label);
    updateLegend();
    resetAnimation();
  });

  kSlider.addEventListener('input', () => {
    kDrag = Number(kSlider.value);
    document.getElementById('fa-k-value').textContent = `${kDrag.toFixed(2).replace('.', ',')} m⁻¹`;
    resetAnimation();
  });

  for (const id of ['fa-galileo', 'fa-drag0']) {
    document.getElementById(id).addEventListener('change', event => {
      if (id === 'fa-galileo') showGalileo = event.target.checked;
      else showDrag0 = event.target.checked;
      updateLegend();
      resetAnimation();
    });
  }

  speedSlider.addEventListener('input', () => {
    animationSpeed = Number(speedSlider.value) * SPEED_STEP;
    document.getElementById('fa-speed-value').textContent = `${animationSpeed.toFixed(2).replace('.', ',')}×`;
  });

  document.getElementById('fa-play').addEventListener('click', () => {
    if (simTime >= endTime()) simTime = 0;
    isPlaying = true;
    updatePlayButton();
  });
  document.getElementById('fa-pause').addEventListener('click', () => {
    isPlaying = false;
    updatePlayButton();
  });
  document.getElementById('fa-reset').addEventListener('click', resetAnimation);
  document.getElementById('fa-export').addEventListener('click', () => saveCanvas('queda-galileu-arrasto-quadratico', 'png'));
}

function updatePlayButton() {
  const button = document.getElementById('fa-play');
  if (button) button.textContent = isPlaying ? 'Em reprodução' : 'Reproduzir';
}

function buildOddCards() {
  const holder = document.getElementById('fa-odd-cards');
  if (!holder) return;
  holder.innerHTML = '';

  for (let n = 1; n <= 6; n++) {
    const distance = 0.5 * G * DELTA_T_ODD * DELTA_T_ODD * (2 * n - 1);
    const card = document.createElement('div');
    card.className = 'fa-odd-card';
    card.innerHTML = `<b>Intervalo ${n}</b><span>Δs = ${distance.toFixed(1).replace('.', ',')} m<br>termo ímpar: ${2 * n - 1}</span>`;
    holder.appendChild(card);
  }
}

function updateReadouts(force = false) {
  const holder = document.getElementById('fa-readouts');
  if (!holder || (!force && frameCounter - lastMetricsFrame < 7)) return;
  lastMetricsFrame = frameCounter;
  const parts = [];
  const t = simTime;

  for (const series of selectedSeries()) {
    const ti = impactTime(series);
    const tc = Math.min(t, ti);
    const label = series.drag ? `Arrasto, v₀=${-series.initialDownSpeed} m/s` : 'Queda livre, v₀=0';
    parts.push(`<div class="fa-metric"><small>${label} · altura</small><strong>${heightFor(series, tc).toFixed(2)} m</strong></div>`);
    parts.push(`<div class="fa-metric"><small>${label} · velocidade para baixo</small><strong>${downwardSpeedFor(series, tc).toFixed(2)} m/s</strong></div>`);
    parts.push(`<div class="fa-metric"><small>${label} · impacto</small><strong>${ti.toFixed(2)} s</strong></div>`);
  }

  if (kDrag > 0) {
    parts.push(`<div class="fa-metric"><small>Velocidade terminal</small><strong>${Math.sqrt(G / kDrag).toFixed(2)} m/s</strong></div>`);
  }

  holder.innerHTML = parts.join('');
  const status = document.getElementById('fa-status');
  if (status) {
    if (isPlaying) status.textContent = `Tempo simulado: ${t.toFixed(2)} s.`;
    else if (t >= endTime()) status.textContent = 'As trajetórias visíveis alcançaram o solo.';
    else if (t <= 0) status.textContent = 'Pronto para iniciar. A animação termina quando as trajetórias visíveis atingem o solo.';
    else status.textContent = `Pausado em t = ${t.toFixed(2)} s.`;
  }
}

// -----------------------------------------------------------------------------
// 4. Transformação de coordenadas, eixos e gráficos
// -----------------------------------------------------------------------------
function makePlot(x, y, w, h, title, yLabel, yMin, yMax, yTicks, maxT, xLabel) {
  const margins = { left: 63, right: 15, top: 35, bottom: 40 };
  return {
    x, y, w, h, title, yLabel, yMin, yMax, yTicks, maxT, xLabel,
    gx: x + margins.left,
    gy: y + margins.top,
    gw: w - margins.left - margins.right,
    gh: h - margins.top - margins.bottom
  };
}

function plotX(plot, t) {
  return plot.gx + (t / plot.maxT) * plot.gw;
}

function plotY(plot, value) {
  return plot.gy + plot.gh - ((value - plot.yMin) / (plot.yMax - plot.yMin)) * plot.gh;
}

function drawPlotFrame(plot) {
  push();
  noStroke(); fill(PALETTE.panel); rect(plot.x, plot.y, plot.w, plot.h, 8);
  fill(PALETTE.text); textStyle(BOLD); textSize(14); textAlign(LEFT, TOP); text(textWidth(plot.title) > plot.w - 24 ? plot.title.split(" — ")[0] : plot.title, plot.x + 12, plot.y + 8);
  textStyle(NORMAL);

  stroke(PALETTE.grid); strokeWeight(1);
  for (let i = 0; i <= 5; i++) {
    const t = plot.maxT * i / 5;
    const px = plotX(plot, t);
    line(px, plot.gy, px, plot.gy + plot.gh);
    noStroke(); fill(PALETTE.muted); textSize(10); textAlign(CENTER, TOP);
    text(t.toFixed(t < 10 ? 1 : 0).replace('.', ','), px, plot.gy + plot.gh + 5);
    stroke(PALETTE.grid);
  }

  for (const value of plot.yTicks) {
    const py = plotY(plot, value);
    stroke(PALETTE.grid); line(plot.gx, py, plot.gx + plot.gw, py);
    noStroke(); fill(PALETTE.muted); textSize(10); textAlign(RIGHT, CENTER);
    text(String(value).replace('.', ','), plot.gx - 8, py);
  }

  stroke(PALETTE.axis); strokeWeight(1.3);
  line(plot.gx, plot.gy, plot.gx, plot.gy + plot.gh);
  line(plot.gx, plot.gy + plot.gh, plot.gx + plot.gw, plot.gy + plot.gh);
  noStroke(); fill(PALETTE.muted); textSize(11); textAlign(CENTER, TOP);
  text(plot.xLabel, plot.gx + plot.gw / 2, plot.y + plot.h - 15);
  push(); translate(plot.x + 14, plot.gy + plot.gh / 2); rotate(-HALF_PI);
  textAlign(CENTER, CENTER); text(plot.yLabel, 0, 0); pop();
  pop();
}

function plotValueFor(series, t, plot) {
  if (plot.title.startsWith('Altura')) return heightFor(series, t);
  return downwardSpeedFor(series, t);
}

function drawSeriesCurve(plot, series) {
  const ti = impactTime(series);
  const tEnd = Math.min(simTime, ti);
  const steps = Math.max(1, Math.ceil(320 * tEnd / plot.maxT));

  push(); noFill(); stroke(series.color); strokeWeight(2.5); beginShape();
  for (let i = 0; i <= steps; i++) {
    const t = tEnd * i / steps;
    vertex(plotX(plot, t), plotY(plot, plotValueFor(series, t, plot)));
  }
  endShape();
  noStroke(); fill(series.color);
  circle(plotX(plot, tEnd), plotY(plot, plotValueFor(series, tEnd, plot)), 8);
  if (simTime >= ti) {
    const terminalY = plot.title.startsWith('Altura') ? 0 : downwardSpeedFor(series, ti);
    circle(plotX(plot, ti), plotY(plot, terminalY), 8);
  }
  pop();
}

function drawTimeCursor(plot) {
  const x = plotX(plot, Math.min(simTime, plot.maxT));
  push(); stroke(255, 110); strokeWeight(1); drawingContext.setLineDash([4, 5]);
  line(x, plot.gy, x, plot.gy + plot.gh); drawingContext.setLineDash([]); pop();
}

function velocityPlotMaximum() {
  let vmax = 10;
  for (const series of selectedSeries()) {
    const ti = impactTime(series);
    vmax = Math.max(vmax, series.initialDownSpeed, downwardSpeedFor(series, ti));
  }
  return Math.max(10, Math.ceil(vmax / 10) * 10);
}

// -----------------------------------------------------------------------------
// 5. Animação e desenho
// -----------------------------------------------------------------------------
function setup() {
  buildInterface();
  const controls = document.querySelector('.fa-layout > aside');
  // Dois gráficos empilhados, cada um com 35% da altura dos controles.
  const canvasHeight = () => controls.getBoundingClientRect().height * 0.70;
  const initialHeight = canvasHeight();
  canvasHolder.style.height = initialHeight + 'px';
  const plotCanvas = createCanvas(canvasHolder.clientWidth, Math.round(initialHeight));
  plotCanvas.parent(canvasHolder);
  pixelDensity(Math.min(window.devicePixelRatio || 1, 2));
  textFont('Arial');

  const observer = new ResizeObserver(() => {
    const h = canvasHeight();
    const w = canvasHolder.clientWidth;
    if (!w || !h) return;
    if (canvasHolder.style.height !== h + 'px') canvasHolder.style.height = h + 'px';
    if (width !== w || height !== Math.round(h)) resizeCanvas(w, Math.round(h), true);
  });
  observer.observe(controls, {box: 'border-box'});
  observer.observe(canvasHolder);
}

function draw() {
  frameCounter++;
  background(PALETTE.page);

  if (isPlaying) {
    simTime += Math.min(deltaTime, 100) / 1000 * animationSpeed;
    const stopAt = endTime();
    if (simTime >= stopAt) {
      simTime = stopAt;
      isPlaying = false;
      updatePlayButton();
    }
  }

  const pad = 7;
  const half = height / 2;
  const plotWidth = width - 2 * pad;
  const maxT = Math.max(0.01, endTime());
  const velocityMax = velocityPlotMaximum();
  const velocityTicks = [];
  for (let v = 0; v <= velocityMax; v += velocityMax / 5) velocityTicks.push(v);

  const altitudePlot = makePlot(
    pad, pad, plotWidth, half - 2 * pad,
    'Altura y(t) — comparação das trajetórias',
    'y (m)', 0, Y0, [0, 20, 40, 60, 80, 100], maxT, 'tempo t (s)'
  );
  const speedPlot = makePlot(
    pad, half + pad, plotWidth, half - 2 * pad,
    'Velocidade de queda −v(t)',
    '−v (m/s)', 0, velocityMax, velocityTicks, maxT, 'tempo t (s)'
  );

  drawPlotFrame(altitudePlot);
  drawPlotFrame(speedPlot);
  for (const series of selectedSeries()) {
    drawSeriesCurve(altitudePlot, series);
    drawSeriesCurve(speedPlot, series);
  }
  drawTimeCursor(altitudePlot);
  drawTimeCursor(speedPlot);

  if (showGalileo && showDrag0 && kDrag === 0) {
    push(); noStroke(); fill(PALETTE.yellow); textSize(11); textAlign(LEFT, TOP);
    text('k = 0: a queda livre e o arrasto com v₀ = 0 coincidem', altitudePlot.gx + 8, altitudePlot.gy + 7); pop();
  }

  updateReadouts(false);
}
