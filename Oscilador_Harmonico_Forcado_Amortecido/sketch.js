/*
  Explorador didático: Oscilador Harmônico Forçado

  Modelo do notebook:
    m x'' + c x' + k x = F0 cos(omega t)
    x(0) = 0, v(0) = 0

  Parâmetros comuns aos blocos interativos: m=1 kg, k=1 N/m, F0=1 N.
  A faixa unificada de c é 0 a 0,50 N s/m, passo 0,05. A faixa de omega
  é 0 a 2 rad/s, passo 0,2. O intervalo 0..200 s e 1000 amostras vêm do
  bloco que mostra x(t) e v(t), o mais longo do notebook.

  Diferenças numéricas: odeint/SciPy (passo adaptativo) é substituído por
  RK4 com passo fixo e 8 subpassos por amostra. Pequenas diferenças podem
  ocorrer. A fase usa atan2 para corrigir o quadrante de omega > omega0;
  o notebook usa arctan de uma razão e pode errar esse quadrante.

  No caso c=0 e omega=omega0, a resposta permanente finita não existe.
  Nesse caso, os gráficos de x_permanente e x_transiente indicam a
  singularidade; x_total e v(t) continuam sendo integrados e exibidos.
*/

// ---------------------------------------------------------------------------
// 1. Constantes e estado
// ---------------------------------------------------------------------------
const MASS = 1.0;                 // kg
const SPRING_K = 1.0;             // N/m
const FORCE_AMPLITUDE = 1.0;      // N
const NATURAL_OMEGA = Math.sqrt(SPRING_K / MASS); // rad/s
const T_MAX = 200.0;              // s: maior intervalo temporal do notebook
const SAMPLE_COUNT = 1000;         // pontos de saída
const RK4_SUBSTEPS = 8;            // refinamento interno do passo fixo
const SPEED_STEP = 0.05;
const C_STEP = 0.05;
const OMEGA_STEP = 0.2;
const SINGULAR_TOLERANCE = 1e-10;

let appRoot, visualColumn, controlColumn, infoArea;
let canvasElement, canvasLayout = {};
let dampingSlider, frequencySlider, speedSlider, timeSlider;
let dampingReadout, frequencyReadout, speedReadout, timeReadout;
let resultCard, modelCard, useCard, statusNote;

let damping = 0.05;               // valor do exemplo estático inicial do notebook
let drivingOmega = 1.2;
let playbackSpeed = 1.0;
let currentTime = 0;
let playing = false;
let totalData = [];
let steadyData = [];
let transientData = [];
let velocityData = [];
let steadyAmplitude = null;
let phaseLag = null;
let noFiniteSteadyState = false;

// ---------------------------------------------------------------------------
// 2. Inicialização e interface
// ---------------------------------------------------------------------------
function setup() {
  pixelDensity(1);
  buildPage();
  recomputeTrajectory();
  resizeExplorer();
  updateInterfaceReadouts();
}

function buildPage() {
  addPageStyles();
  appRoot = createDiv().id('forced-oscillator-app');

  const header = createDiv().addClass('fo-header').parent(appRoot);
  createElement('h1', 'Oscilador Harmônico Forçado').parent(header);
  createP('Explore a resposta transitória, o regime permanente e a velocidade de uma massa sob força periódica e amortecimento.').parent(header);

  const workArea = createDiv().addClass('fo-work').parent(appRoot);
  visualColumn = createDiv().addClass('fo-visual').parent(workArea);
  canvasElement = createCanvas(920, 720);
  canvasElement.parent(visualColumn);
  canvasElement.addClass('fo-canvas');
  describe('Massa presa a uma mola sob força periódica; quatro gráficos mostram as respostas transitória, permanente, total e a velocidade.');

  controlColumn = createDiv().addClass('fo-controls').parent(workArea);
  createElement('h2', 'Controles').parent(controlColumn);
  createP('Um único conjunto de parâmetros atualiza a animação e todos os gráficos.').parent(controlColumn);

  // c: [0, 0.50], passo 0.05. Assim, o limite superior coincide com a grade.
  dampingSlider = createSlider(0, 10, 1, 1);
  dampingSlider.attribute('aria-label', 'Coeficiente de amortecimento c de zero a 0,50 newton segundo por metro, passo 0,05');
  addControl(controlColumn, 'Amortecimento c (N·s/m)', dampingSlider);
  dampingReadout = createDiv().addClass('fo-value').parent(controlColumn);
  dampingSlider.input(function() {
    damping = Number(dampingSlider.value()) * C_STEP;
    changeModelParameters();
  });

  // omega: [0, 2.0], passo 0.2; inclui a faixa comum aos blocos do notebook.
  frequencySlider = createSlider(0, 10, 6, 1);
  frequencySlider.attribute('aria-label', 'Frequência da força omega de zero a dois radianos por segundo, passo 0,2');
  addControl(controlColumn, 'Frequência da força ω (rad/s)', frequencySlider);
  frequencyReadout = createDiv().addClass('fo-value').parent(controlColumn);
  frequencySlider.input(function() {
    drivingOmega = Number(frequencySlider.value()) * OMEGA_STEP;
    changeModelParameters();
  });

  const transport = createDiv().addClass('fo-button-row').parent(controlColumn);
  makeButton(transport, 'Reproduzir', 'fo-button fo-primary', playSimulation);
  makeButton(transport, 'Pausar', 'fo-button', pauseSimulation);
  makeButton(transport, 'Reiniciar', 'fo-button', restartSimulation);

  speedSlider = createSlider(1, 20, 20, 1);
  speedSlider.attribute('aria-label', 'Velocidade de reprodução de 0,05 a 1,00 vezes, passo 0,05');
  addControl(controlColumn, 'Velocidade da animação', speedSlider);
  speedReadout = createDiv().addClass('fo-value').parent(controlColumn);
  speedSlider.input(function() {
    playbackSpeed = Number(speedSlider.value()) * SPEED_STEP;
    updateInterfaceReadouts();
  });

  timeSlider = createSlider(0, SAMPLE_COUNT - 1, 0, 1);
  timeSlider.attribute('aria-label', 'Instante da simulação entre zero e duzentos segundos');
  addControl(controlColumn, 'Instante da simulação (s)', timeSlider);
  timeReadout = createDiv().addClass('fo-value').parent(controlColumn);
  timeSlider.input(function() {
    playing = false;
    currentTime = T_MAX * Number(timeSlider.value()) / (SAMPLE_COUNT - 1);
    updateInterfaceReadouts();
  });

  const actionRow = createDiv().addClass('fo-button-row fo-vertical-buttons').parent(controlColumn);
  makeButton(actionRow, 'Restaurar configuração inicial', 'fo-button fo-wide', restoreDefaults);
  makeButton(actionRow, 'Exportar visualização PNG', 'fo-button fo-wide', exportPNG);
  makeButton(actionRow, 'Baixar sketch.js completo', 'fo-button fo-wide', downloadSketch);

  statusNote = createDiv().addClass('fo-note').parent(controlColumn);

  infoArea = createDiv().addClass('fo-info').parent(appRoot);
  resultCard = infoCard(infoArea, 'Parâmetros e resultados');
  modelCard = infoCard(infoArea, 'Modelo matemático e método numérico');
  useCard = infoCard(infoArea, 'Como usar e investigar');
  updateInformationCards();
}

function addPageStyles() {
  if (document.getElementById('fo-styles')) return;
  const style = document.createElement('style');
  style.id = 'fo-styles';
  style.textContent = [
    'html,body{margin:0;min-height:100%;padding:0;background:#000;color:#e7edf3;font-family:Arial,Helvetica,sans-serif}',
    '#forced-oscillator-app{max-width:1580px;margin:0 auto;padding:18px;box-sizing:border-box}',
    '.fo-header{padding:4px 2px 16px}.fo-header h1{margin:0 0 9px;font-size:clamp(1.5rem,2.6vw,2.2rem);color:#f3f6f9}',
    '.fo-header p{max-width:1050px;margin:0;color:#bdc9d4;line-height:1.55;font-size:1rem}',
    '.fo-work{display:flex;align-items:flex-start;gap:16px}',
    '.fo-visual{flex:1 1 760px;min-width:0;background:#05080c;border:1px solid #263747;border-radius:12px;overflow:hidden}',
    '.fo-canvas{display:block;width:100%!important;height:auto!important}',
    '.fo-controls{flex:0 0 310px;box-sizing:border-box;padding:16px;border:1px solid #263747;border-radius:12px;background:#0d131a}',
    '.fo-controls h2,.fo-card h2{margin:0 0 10px;color:#dce9f4;font-size:1.12rem}',
    '.fo-controls p,.fo-card p{font-size:.94rem;line-height:1.5;color:#c3ced8}',
    '.fo-control{display:block;margin:14px 0 5px;color:#e0e7ee;font-weight:600;font-size:.94rem}',
    '.fo-control input[type=range]{display:block;width:100%;margin-top:8px;accent-color:#64b5ed}',
    '.fo-value{text-align:right;color:#9bd3fb;font-weight:700;font-variant-numeric:tabular-nums}',
    '.fo-button-row{display:flex;flex-wrap:wrap;gap:7px;margin:13px 0}',
    '.fo-button{border:1px solid #46596a;border-radius:7px;padding:9px 11px;background:#18232d;color:#e6edf4;font-weight:600;cursor:pointer;font-size:.9rem}',
    '.fo-button:hover{background:#263949}.fo-button:focus-visible,input:focus-visible{outline:3px solid #64b5ed;outline-offset:2px}',
    '.fo-primary{background:#246f9e;border-color:#246f9e;color:#fff}.fo-primary:hover{background:#2b82b7}',
    '.fo-wide{flex:1 1 100%}.fo-note{padding:10px;border-left:4px solid #58a1cd;background:#13232f;border-radius:4px;line-height:1.45;font-size:.9rem;color:#d2dde6}.fo-note.fo-warning{border-left-color:#e7a73b;background:#302416;color:#ffe2a8}',
    '.fo-info{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:16px}',
    '.fo-card{min-width:0;padding:16px;border:1px solid #263747;border-radius:10px;background:#0d131a}',
    '.fo-card p{margin:7px 0}.fo-muted{color:#9daebb!important}',
    '@media(max-width:1050px){.fo-work{flex-direction:column}.fo-visual,.fo-controls{width:100%;flex:auto}.fo-info{grid-template-columns:1fr 1fr}}',
    '@media(max-width:620px){#forced-oscillator-app{padding:10px}.fo-controls{padding:13px}.fo-info{grid-template-columns:1fr}}'
  ].join('\n');
  document.head.appendChild(style);
}

function addControl(parent, labelText, control) {
  const label = createElement('label', labelText).addClass('fo-control');
  label.parent(parent);
  control.parent(label);
}

function makeButton(parent, labelText, className, callback) {
  const button = createButton(labelText);
  button.addClass(className);
  button.parent(parent);
  button.mousePressed(callback);
  return button;
}

function infoCard(parent, title) {
  const card = createDiv().addClass('fo-card').parent(parent);
  createElement('h2', title).parent(card);
  return card;
}

// ---------------------------------------------------------------------------
// 3. Modelo, regime permanente e integração RK4
// ---------------------------------------------------------------------------
function derivativeAt(t, x, v) {
  const force = FORCE_AMPLITUDE * Math.cos(drivingOmega * t);
  return { dx: v, dv: (force - damping * v - SPRING_K * x) / MASS };
}

function rk4Step(t, x, v, h) {
  const a1 = derivativeAt(t, x, v);
  const a2 = derivativeAt(t + h / 2, x + h * a1.dx / 2, v + h * a1.dv / 2);
  const a3 = derivativeAt(t + h / 2, x + h * a2.dx / 2, v + h * a2.dv / 2);
  const a4 = derivativeAt(t + h, x + h * a3.dx, v + h * a3.dv);
  return {
    x: x + h * (a1.dx + 2 * a2.dx + 2 * a3.dx + a4.dx) / 6,
    v: v + h * (a1.dv + 2 * a2.dv + 2 * a3.dv + a4.dv) / 6
  };
}

function recomputeTrajectory() {
  totalData = [];
  steadyData = [];
  transientData = [];
  velocityData = [];

  const outputStep = T_MAX / (SAMPLE_COUNT - 1);
  const internalStep = outputStep / RK4_SUBSTEPS;
  let x = 0.0;
  let v = 0.0;
  totalData.push({ t: 0, value: x });
  velocityData.push({ t: 0, value: v });

  for (let i = 1; i < SAMPLE_COUNT; i++) {
    const startT = (i - 1) * outputStep;
    for (let j = 0; j < RK4_SUBSTEPS; j++) {
      const stepT = startT + j * internalStep;
      const next = rk4Step(stepT, x, v, internalStep);
      x = next.x;
      v = next.v;
    }
    const t = i * outputStep;
    totalData.push({ t, value: x });
    velocityData.push({ t, value: v });
  }

  const frequencyDifference = NATURAL_OMEGA * NATURAL_OMEGA - drivingOmega * drivingOmega;
  const dampingTerm = damping * drivingOmega / MASS;
  const denominator = MASS * Math.hypot(frequencyDifference, dampingTerm);
  noFiniteSteadyState = denominator < SINGULAR_TOLERANCE;

  if (noFiniteSteadyState) {
    steadyAmplitude = null;
    phaseLag = null;
    // ODE response remains defined for every finite t, but its decomposition
    // into a finite steady sinusoid and transient is undefined at this point.
    steadyData = totalData.map(sample => ({ t: sample.t, value: null }));
    transientData = totalData.map(sample => ({ t: sample.t, value: null }));
  } else {
    steadyAmplitude = FORCE_AMPLITUDE / denominator;
    // atan2 preserves the quadrant when omega > omega0. The notebook's
    // one-argument arctan of a ratio loses this information.
    phaseLag = Math.atan2(dampingTerm, frequencyDifference);
    steadyData = totalData.map(sample => ({
      t: sample.t,
      value: steadyAmplitude * Math.cos(drivingOmega * sample.t - phaseLag)
    }));
    transientData = totalData.map((sample, i) => ({
      t: sample.t,
      value: sample.value - steadyData[i].value
    }));
  }
}

function changeModelParameters() {
  damping = boundValue(Number(dampingSlider.value()) * C_STEP, 0, 0.5);
  drivingOmega = boundValue(Number(frequencySlider.value()) * OMEGA_STEP, 0, 2.0);
  playing = false;
  currentTime = 0;
  timeSlider.value(0);
  recomputeTrajectory();
  updateInterfaceReadouts();
}

function sampleAtTime(series, t) {
  if (!series.length) return null;
  const position = boundValue(t / T_MAX, 0, 1) * (series.length - 1);
  const i0 = Math.floor(position);
  const i1 = Math.min(series.length - 1, i0 + 1);
  const fraction = position - i0;
  const a = series[i0].value;
  const b = series[i1].value;
  if (a === null || b === null || !Number.isFinite(a) || !Number.isFinite(b)) return null;
  return a + (b - a) * fraction;
}

function currentPhysicalState() {
  return {
    t: currentTime,
    x: sampleAtTime(totalData, currentTime) ?? 0,
    v: sampleAtTime(velocityData, currentTime) ?? 0,
    force: FORCE_AMPLITUDE * Math.cos(drivingOmega * currentTime)
  };
}

// ---------------------------------------------------------------------------
// 4. Playback and interface actions
// ---------------------------------------------------------------------------
function playSimulation() {
  if (currentTime >= T_MAX) currentTime = 0;
  playing = true;
}

function pauseSimulation() {
  playing = false;
}

function restartSimulation() {
  playing = false;
  currentTime = 0;
  timeSlider.value(0);
  updateInterfaceReadouts();
}

function restoreDefaults() {
  damping = 0.05;
  drivingOmega = 1.2;
  playbackSpeed = 1.0;
  dampingSlider.value(1);
  frequencySlider.value(6);
  speedSlider.value(20);
  restartSimulation();
  recomputeTrajectory();
  updateInterfaceReadouts();
}

function exportPNG() {
  saveCanvas(canvasElement, 'oscilador-harmonico-forcado', 'png');
}

function downloadSketch() {
  const source = document.querySelector('script[data-explorer-sketch]');
  if (source && source.src) {
    const link = document.createElement('a');
    link.href = source.src;
    link.download = 'sketch.js';
    document.body.appendChild(link);
    link.click();
    link.remove();
    return;
  }
  // Fallback para quando o sketch for colado diretamente no editor p5.js.
  const blob = new Blob([document.currentScript?.textContent || ''], { type: 'text/javascript' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'sketch.js';
  link.click();
  URL.revokeObjectURL(url);
}

function advancePlayback() {
  if (!playing) return;
  const elapsed = Math.min(deltaTime, 100) / 1000;
  currentTime += elapsed * playbackSpeed;
  if (currentTime >= T_MAX) {
    currentTime = T_MAX;
    playing = false;
  }
  const index = Math.round(currentTime / T_MAX * (SAMPLE_COUNT - 1));
  timeSlider.value(index);
}

function updateInterfaceReadouts() {
  if (!dampingReadout) return;
  dampingReadout.html('c = ' + formatNumber(damping, 2) + ' N·s/m');
  frequencyReadout.html('ω = ' + formatNumber(drivingOmega, 1) + ' rad/s');
  speedReadout.html(formatNumber(playbackSpeed, 2) + '×');
  timeReadout.html(formatNumber(currentTime, 2) + ' / ' + formatNumber(T_MAX, 2) + ' s');
  updateInformationCards();
}

function updateInformationCards() {
  if (!resultCard) return;
  const state = currentPhysicalState();
  const singularText = noFiniteSteadyState
    ? '<strong>Regime permanente:</strong> não há amplitude finita para c = 0 e ω = ω₀. A resposta total continua definida para tempos finitos.'
    : '<strong>Regime permanente:</strong> A = ' + formatNumber(steadyAmplitude, 5) + ' m; φ = ' + formatNumber(phaseLag, 5) + ' rad (' + formatNumber(phaseLag * 180 / Math.PI, 2) + '°).';
  resultCard.html('<h2>Parâmetros e resultados</h2>' +
    '<p>m = ' + MASS + ' kg; k = ' + SPRING_K + ' N/m; F₀ = ' + FORCE_AMPLITUDE + ' N; c = ' + formatNumber(damping, 2) + ' N·s/m; ω = ' + formatNumber(drivingOmega, 1) + ' rad/s; ω₀ = ' + formatNumber(NATURAL_OMEGA, 2) + ' rad/s.</p>' +
    '<p>Condições iniciais: x₀ = 0 m e v₀ = 0 m/s. Instante atual: t = ' + formatNumber(state.t, 3) + ' s; x = ' + formatNumber(state.x, 5) + ' m; v = ' + formatNumber(state.v, 5) + ' m/s; F(t) = ' + formatNumber(state.force, 5) + ' N.</p>' +
    '<p>' + singularText + '</p>');

  const dampingBehavior = damping === 0
    ? 'Com c = 0, a componente transitória não decai. Fora da ressonância existe uma solução particular periódica, mas a resposta total não converge para ela.'
    : 'Com c > 0, a componente transitória decai, e a resposta total se aproxima da solução permanente.';
  modelCard.html('<h2>Modelo matemático e método numérico</h2>' +
    '<p>m x″ + c x′ + kx = F₀ cos(ωt), com x(0) = 0 e v(0) = 0. A frequência natural é ω₀ = √(k/m). A solução permanente usa A = F₀/[m√((ω₀²−ω²)²+(cω/m)²)] e xₚ(t) = A cos(ωt−φ).</p>' +
    '<p>A fase é calculada por φ = atan2(cω/m, ω₀²−ω²). O notebook usa arctan((cω)/(m(ω₀²−ω²))); essa expressão pode escolher o quadrante errado para ω &gt; ω₀. O uso de atan2 corrige o quadrante e é uma diferença matemática explicitada.</p>' +
    '<p>' + dampingBehavior + ' Em c = 0 e ω = ω₀, a amplitude da solução permanente diverge: os painéis de transiente e permanente exibem esse aviso, sem representar uma amplitude finita. A animação e os gráficos de x(t) e v(t) continuam usando a integração numérica.</p>' +
    '<p>O notebook usa scipy.odeint, com passo adaptativo. Aqui a alternativa é RK4 de passo fixo, com 8 subpassos entre amostras. São usados 1000 pontos em 0–200 s, o horizonte mais longo do notebook; os blocos com 0–100 s ficam contidos na primeira metade da janela. Diferenças numéricas pequenas são esperadas.</p>');

  useCard.html('<h2>Como usar e investigar</h2>' +
    '<p>Ajuste c e ω. A faixa unificada é c = 0–0,50 N·s/m em passos de 0,05 e ω = 0–2 rad/s em passos de 0,2. Os controles atualizam ao mesmo tempo a mola, a resposta total, as curvas de decomposição e a velocidade.</p>' +
    '<p>O intervalo de c foi alinhado a partir de zero: o notebook tinha um controle começando em 0,005 com passo 0,05, cuja grade não alcançava exatamente 0,5. O valor 0,005 foi removido da grade unificada; o valor inicial do explorador é c = 0,05, do exemplo fixo do notebook. O intervalo de ω une as faixas das duas células interativas.</p>' +
    '<p>Use Reproduzir, Pausar, Reiniciar e a barra temporal para explorar o movimento. A velocidade altera somente o avanço da animação. Exportar visualização PNG salva o quadro atual.</p>' +
    '<p>Investigue: em que frequência a amplitude permanente cresce? Como c altera a amplitude e a duração do transiente? Como a fase muda ao passar por ω₀? O que muda quando c = 0? Por que em c = 0 e ω = ω₀ a resposta não se estabiliza?</p>' +
    '<p class="fo-muted">Execução: cole este arquivo em sketch.js no editor p5.js e pressione Reproduzir. O cálculo não requer bibliotecas adicionais.</p>');

  if (statusNote) {
    if (noFiniteSteadyState) {
      statusNote.html('Ressonância sem amortecimento: c = 0 e ω = ω₀. Não existe amplitude permanente finita; acompanhe x(t) e v(t) ao longo do intervalo finito.');
      statusNote.addClass('fo-warning');
    } else if (damping === 0) {
      statusNote.html('Sem amortecimento: a parte transitória não decai. A resposta total não se estabiliza na curva permanente.');
      statusNote.removeClass('fo-warning');
    } else {
      statusNote.html('A componente transitória é calculada como x_total − x_permanente. Zoom e controles de animação não alteram m, k, c, F₀ ou ω.');
      statusNote.removeClass('fo-warning');
    }
  }
}

// ---------------------------------------------------------------------------
// 5. Layout responsivo e coordenadas
// ---------------------------------------------------------------------------
function resizeExplorer() {
  if (!visualColumn || !visualColumn.elt) return;
  const canvasWidth = Math.max(320, Math.floor(visualColumn.elt.clientWidth));
  const compact = canvasWidth < 760;
  const sceneHeight = 250;
  const panelHeight = compact ? 205 : 230;
  const gap = 12;
  const columns = compact ? 1 : 2;
  const rows = compact ? 4 : 2;
  const canvasHeight = sceneHeight + rows * panelHeight + (rows + 1) * gap;
  if (width !== canvasWidth || height !== canvasHeight) resizeCanvas(canvasWidth, canvasHeight);
  canvasLayout = { compact, sceneHeight, panelHeight, gap, columns, rows };
}

function windowResized() {
  resizeExplorer();
}

function plotPanels() {
  const margin = 12;
  const { compact, sceneHeight, panelHeight, gap, columns } = canvasLayout;
  const panelWidth = compact ? width - 2 * margin : (width - 2 * margin - gap) / 2;
  return [0, 1, 2, 3].map(i => ({
    x: margin + (i % columns) * (panelWidth + gap),
    y: sceneHeight + gap + Math.floor(i / columns) * (panelHeight + gap),
    w: panelWidth,
    h: panelHeight
  }));
}

function toPlotX(t, minT, maxT, px, plotWidth) {
  return px + (t - minT) / (maxT - minT || 1) * plotWidth;
}

function toPlotY(value, minValue, maxValue, py, plotHeight) {
  return py + (1 - (value - minValue) / (maxValue - minValue || 1)) * plotHeight;
}

// ---------------------------------------------------------------------------
// 6. Desenho da animação, gráficos e camadas
// ---------------------------------------------------------------------------
function draw() {
  advancePlayback();
  background('#000000');
  if (!totalData.length) return;
  const state = currentPhysicalState();
  drawMassSpring(state);
  drawAllPlots(state);
  if (frameCount % 6 === 0) updateInterfaceReadouts();
}

function drawMassSpring(state) {
  const sceneHeight = canvasLayout.sceneHeight || 250;
  const equilibriumX = width * 0.54;
  const centerY = 144;
  const wallX = Math.max(42, width * 0.13);
  const radius = 22;
  const maxPosition = Math.max(0.2, ...totalData.map(s => Math.abs(s.value)));
  const amplitudePixels = Math.min(width * 0.18, 155);
  const massX = equilibriumX + state.x / maxPosition * amplitudePixels;
  const massY = centerY;
  const springStart = wallX;
  const springEnd = massX - radius;
  const p = currentPhysicalState();

  noStroke();
  fill('#e6edf3');
  textAlign(LEFT, TOP);
  textSize(15);
  text('Massa-mola sob força periódica', 16, 12);
  fill('#aebdca');
  textSize(12);
  text('t = ' + formatNumber(state.t, 2) + ' s   x = ' + formatNumber(state.x, 4) + ' m   v = ' + formatNumber(state.v, 4) + ' m/s', 16, 34);

  // Guia e parede fixa da mola.
  stroke('#91a0af');
  strokeWeight(4);
  line(wallX, centerY - 44, wallX, centerY + 44);
  stroke('#566473');
  strokeWeight(1);
  line(wallX, centerY + 34, width - 20, centerY + 34);
  stroke('#f0c75e');
  drawingContext.setLineDash([5, 5]);
  line(equilibriumX, centerY - 48, equilibriumX, centerY + 48);
  drawingContext.setLineDash([]);
  noStroke();
  fill('#f0c75e');
  textAlign(CENTER, BOTTOM);
  text('equilíbrio x = 0', equilibriumX, centerY - 50);

  // Mola helicoidal esquemática: o deslocamento em pixels é só visual.
  noFill();
  stroke('#57b3e6');
  strokeWeight(2.2);
  beginShape();
  vertex(springStart, centerY);
  const coils = 11;
  const zigzag = 9;
  for (let i = 1; i < coils * 2; i++) {
    const fraction = i / (coils * 2);
    vertex(springStart + (springEnd - springStart) * fraction, centerY + (i % 2 ? -zigzag : zigzag));
  }
  vertex(springEnd, centerY);
  endShape();

  // Massa móvel.
  noStroke();
  fill('#ed6657');
  stroke('#ffc0b7');
  strokeWeight(1.5);
  circle(massX, massY, radius * 2);
  noStroke();
  fill('#101820');
  textAlign(CENTER, CENTER);
  textSize(12);
  text('m', massX, massY);

  // Força externa indicada por uma seta cujo sentido acompanha F(t).
  const arrowY = centerY - 53;
  const direction = p.force >= 0 ? 1 : -1;
  const arrowStart = massX + direction * 30;
  const arrowEnd = massX + direction * 68;
  stroke('#f1c75b');
  strokeWeight(2);
  line(arrowStart, arrowY, arrowEnd, arrowY);
  const tip = arrowEnd;
  noStroke();
  fill('#f1c75b');
  triangle(tip, arrowY, tip - direction * 9, arrowY - 5, tip - direction * 9, arrowY + 5);
  textAlign(LEFT, TOP);
  textSize(11);
  text('F₀ cos(ωt) = ' + formatNumber(p.force, 3) + ' N', 16, 56);
  fill('#c2ced8');
  textAlign(LEFT, TOP);
  textSize(11);
  text('m = ' + MASS + ' kg   k = ' + SPRING_K + ' N/m   c = ' + formatNumber(damping, 2) + ' N·s/m   ω = ' + formatNumber(drivingOmega, 1) + ' rad/s', 16, sceneHeight - 20);
}

function drawAllPlots(state) {
  const panels = plotPanels();
  const limitTotal = symmetricLimit(totalData);
  const limitSteady = noFiniteSteadyState ? 1 : symmetricLimit(steadyData);
  const limitTransient = noFiniteSteadyState ? 1 : symmetricLimit(transientData);
  const limitVelocity = symmetricLimit(velocityData);
  drawPlot(panels[0], 'Resposta transitória x_trans(t)', 'x (m)', transientData, limitTransient, '#4b98e8', state, noFiniteSteadyState ? 'Indefinida: não há resposta permanente finita neste caso.' : '');
  drawPlot(panels[1], 'Regime permanente x_per(t)', 'x (m)', steadyData, limitSteady, '#f0a84a', state, noFiniteSteadyState ? 'Indefinido: c = 0 e ω = ω₀.' : '');
  drawPlot(panels[2], 'Resposta total x(t)', 'x (m)', totalData, limitTotal, '#39b79f', state, '');
  drawPlot(panels[3], 'Velocidade v(t)', 'v (m/s)', velocityData, limitVelocity, '#b184e8', state, '');
}

function symmetricLimit(series) {
  let maximum = 0;
  for (const point of series) if (Number.isFinite(point.value)) maximum = Math.max(maximum, Math.abs(point.value));
  return Math.max(0.1, maximum * 1.12);
}

function drawPlot(box, title, yLabel, series, yLimit, color, state, emptyMessage) {
  const x = box.x, y = box.y, w = box.w, h = box.h;
  const left = w < 350 ? 43 : 51;
  const right = 12, top = 33, bottom = 38;
  const plot = { x: x + left, y: y + top, w: Math.max(55, w - left - right), h: Math.max(55, h - top - bottom) };

  push();
  stroke('#263644');
  strokeWeight(1);
  fill('#0e151d');
  rect(x, y, w, h, 8);
  noStroke();
  fill('#e1eaf1');
  textAlign(LEFT, TOP);
  textSize(w < 350 ? 11 : 12);
  text(title, x + 9, y + 7, w - 18, 22);

  if (emptyMessage) {
    fill('#f2d28c');
    textAlign(CENTER, CENTER);
    textSize(12);
    text(emptyMessage, plot.x + 4, plot.y + plot.h * 0.28, plot.w - 8, plot.h * 0.45);
    fill('#9daebb');
    textSize(9);
    text('t (s)', plot.x + plot.w / 2, y + h - 15);
    pop();
    return;
  }

  const yMin = -yLimit, yMax = yLimit;
  const divisions = 4;
  textSize(9);
  fill('#aebbc7');
  textAlign(CENTER, TOP);
  for (let i = 0; i <= divisions; i++) {
    const t = T_MAX * i / divisions;
    const px = toPlotX(t, 0, T_MAX, plot.x, plot.w);
    stroke('#23313d');
    line(px, plot.y, px, plot.y + plot.h);
    noStroke();
    text(tickLabel(t), px, plot.y + plot.h + 4);
  }
  textAlign(RIGHT, CENTER);
  for (let i = 0; i <= divisions; i++) {
    const value = yMax - (yMax - yMin) * i / divisions;
    const py = toPlotY(value, yMin, yMax, plot.y, plot.h);
    stroke('#23313d');
    line(plot.x, py, plot.x + plot.w, py);
    noStroke();
    text(tickLabel(value), plot.x - 5, py);
  }

  const zeroY = toPlotY(0, yMin, yMax, plot.y, plot.h);
  stroke('#748697');
  line(plot.x, zeroY, plot.x + plot.w, zeroY);
  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.rect(plot.x, plot.y, plot.w, plot.h);
  drawingContext.clip();
  noFill();
  stroke(color);
  strokeWeight(2);
  beginShape();
  for (const point of series) {
    if (!Number.isFinite(point.value)) continue;
    vertex(toPlotX(point.t, 0, T_MAX, plot.x, plot.w), toPlotY(point.value, yMin, yMax, plot.y, plot.h));
  }
  endShape();

  // Linha e marcador sincronizados com o instante da animação.
  const cursorX = toPlotX(state.t, 0, T_MAX, plot.x, plot.w);
  drawingContext.save();
  drawingContext.setLineDash([4, 4]);
  stroke('#f3c85a');
  strokeWeight(1.2);
  line(cursorX, plot.y, cursorX, plot.y + plot.h);
  drawingContext.restore();
  const currentValue = sampleAtTime(series, state.t);
  if (currentValue !== null) {
    noStroke();
    fill('#ff6858');
    circle(cursorX, toPlotY(currentValue, yMin, yMax, plot.y, plot.h), 7);
  }
  drawingContext.restore();

  fill('#c4d0da');
  noStroke();
  textAlign(CENTER, TOP);
  textSize(9);
  text('Tempo t (s)', plot.x + plot.w / 2, y + h - 15);
  push();
  translate(x + 12, plot.y + plot.h / 2);
  rotate(-HALF_PI);
  textAlign(CENTER, TOP);
  text(yLabel, 0, 0);
  pop();
  pop();
}

// ---------------------------------------------------------------------------
// 7. Utilidades e validação de entrada
// ---------------------------------------------------------------------------
function boundValue(value, minimum, maximum) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return minimum;
  return Math.max(minimum, Math.min(maximum, numeric));
}

function formatNumber(value, digits) {
  if (!Number.isFinite(Number(value))) return '—';
  return Number(value).toFixed(digits).replace('.', ',');
}

function tickLabel(value) {
  if (Math.abs(value) < 1e-9) return '0';
  return Number(value.toFixed(Math.abs(value) >= 10 ? 1 : 2)).toString().replace('.', ',');
}
