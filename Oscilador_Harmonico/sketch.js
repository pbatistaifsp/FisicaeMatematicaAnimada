/*
  Explorador didático: Oscilador Harmônico
  Cole este arquivo integralmente em sketch.js no editor p5.js.

  Casos reproduzidos a partir das células executáveis do notebook:
  - simples: m=1, k=1, b=0, x(0)=1, v(0)=0, 0 <= t <= 10;
  - amortecido subcrítico: b=0.2, x(0)=1, v(0)=0, 0 <= t <= 30;
  - amortecido supercrítico: b=20, x(0)=0.5, v(0)=0, 0 <= t <= 30;
  - amortecimento crítico: b=2, x(0)=1, v(0)=0, 0 <= t <= 30.

  Em todos os casos, m=1, k=1 e omega0=sqrt(k/m)=1.
  O notebook não especifica unidades. Os eixos mantêm as grandezas e os
  valores numéricos usados na origem, sem atribuir unidades não informadas.

  O notebook usa scipy.integrate.solve_ivp com RK45 e 100 tempos de avaliação.
  Aqui foi implementado o par Dormand-Prince 5(4), com controle adaptativo de
  passo e tolerâncias próximas dos padrões do solve_ivp. A grade de saída tem
  100 amostras como no notebook. Pequenas diferenças podem ocorrer devido às
  decisões de passo e à interpolação densa interna usadas pelo SciPy.

  Nota sobre o trecho supercrítico do notebook: a célula que integra sol2
  altera b para 20, embora uma célula imediatamente anterior tenha calculado
  b/(2*omega0)=5 quando b=10. O explorador preserva o valor efetivamente
  usado na integração: b=20, portanto b/(2*omega0)=10.

  O trecho de oscilação forçada do notebook não contém parâmetros nem células
  executáveis completas e, por isso, não é apresentado como um caso calculado.
*/

// ---------------------------------------------------------------------------
// 1. Constantes, parâmetros dos casos e estado da aplicação
// ---------------------------------------------------------------------------
const OMEGA_NATURAL = 1;           // sqrt(k/m) para m=1 e k=1
const MASS = 1;                    // valor numérico do notebook
const SPRING_K = 1;                // valor numérico do notebook
const OUTPUT_SAMPLES = 100;        // quantidade de tempos de avaliação do notebook
const RK45_RTOL = 1e-3;            // tolerância relativa padrão aproximada do SciPy
const RK45_ATOL = 1e-6;            // tolerância absoluta padrão aproximada do SciPy
const PLAYBACK_INCREMENT = 0.05;  // velocidade de apresentação: 0,05x a 1,00x

const OSCILLATOR_CASES = {
  simple: {
    label: 'Oscilador harmônico simples',
    b: 0,
    x0: 1,
    v0: 0,
    tMax: 10,
    regime: 'Sem amortecimento'
  },
  subcritical: {
    label: 'Amortecimento subcrítico',
    b: 0.2,
    x0: 1,
    v0: 0,
    tMax: 30,
    regime: 'b < 2ω₀'
  },
  supercritical: {
    label: 'Amortecimento supercrítico',
    b: 20,
    x0: 0.5,
    v0: 0,
    tMax: 30,
    regime: 'b > 2ω₀'
  },
  critical: {
    label: 'Amortecimento crítico',
    b: 2,
    x0: 1,
    v0: 0,
    tMax: 30,
    regime: 'b = 2ω₀'
  }
};

let appRoot, workArea, visualColumn, controlColumn, infoArea;
let sketchCanvas, canvasLayout = {};
let caseSelect, speedSlider, speedReadout, timeSlider, timeReadout;
let zoomSlider, zoomReadout, resultCase, resultTime, resultState;
let currentCaseId = 'simple';
let trajectory = [];
let currentTime = 0;
let playbackSpeed = 1;
let isPlaying = false;
let phaseZoom = 1;
let phasePanX = 0;
let phasePanY = 0;

// ---------------------------------------------------------------------------
// 2. Inicialização e interface
// ---------------------------------------------------------------------------
function setup() {
  pixelDensity(1);
  buildPage();
  calculateCurrentTrajectory();
  resizeExplorer();
  updateReadouts();
}

function buildPage() {
  addPageStyles();

  appRoot = createDiv();
  appRoot.id('oscillator-app');

  const header = createDiv().addClass('oh-header').parent(appRoot);
  createElement('h1', 'Oscilador Harmônico: movimento e amortecimento').parent(header);
  createP('Investigue como a força restauradora e o amortecimento determinam a posição, a velocidade e a trajetória no espaço de fase.').parent(header);

  workArea = createDiv().addClass('oh-work').parent(appRoot);
  visualColumn = createDiv().addClass('oh-visual').parent(workArea);
  sketchCanvas = createCanvas(960, 710);
  sketchCanvas.parent(visualColumn);
  sketchCanvas.addClass('oh-canvas');
  describe('Animação esquemática de uma massa ligada a uma mola, acompanhada por gráficos de posição, velocidade e espaço de fase.');

  controlColumn = createDiv().addClass('oh-controls').parent(workArea);
  createElement('h2', 'Controles').parent(controlColumn);
  createP('Os parâmetros físicos são os valores dos casos executáveis do notebook. Selecione um caso para comparar os regimes.').parent(controlColumn);

  caseSelect = createSelect();
  caseSelect.option(OSCILLATOR_CASES.simple.label, 'simple');
  caseSelect.option(OSCILLATOR_CASES.subcritical.label, 'subcritical');
  caseSelect.option(OSCILLATOR_CASES.critical.label, 'critical');
  caseSelect.option(OSCILLATOR_CASES.supercritical.label, 'supercritical');
  addControl(controlColumn, 'Modelo', caseSelect);
  caseSelect.changed(changeCase);

  const transport = createDiv().addClass('oh-button-row').parent(controlColumn);
  makeButton(transport, 'Reproduzir', 'oh-button oh-primary', playSimulation);
  makeButton(transport, 'Pausar', 'oh-button', pauseSimulation);
  makeButton(transport, 'Reiniciar', 'oh-button', restartSimulation);

  speedSlider = createSlider(1, 20, 20, 1);
  speedSlider.attribute('aria-label', 'Velocidade de reprodução de 0,05 a 1,00 vezes, em passos de 0,05');
  addControl(controlColumn, 'Velocidade de reprodução', speedSlider);
  speedReadout = createDiv('1,00×').addClass('oh-value').parent(controlColumn);
  speedSlider.input(function() {
    playbackSpeed = Number((Number(speedSlider.value()) * PLAYBACK_INCREMENT).toFixed(2));
    speedReadout.html(formatNumber(playbackSpeed, 2) + '×');
  });

  timeSlider = createSlider(0, OUTPUT_SAMPLES - 1, 0, 1);
  timeSlider.attribute('aria-label', 'Posição temporal da simulação, em 100 amostras');
  addControl(controlColumn, 'Instante da simulação', timeSlider);
  timeReadout = createDiv('0,00').addClass('oh-value').parent(controlColumn);
  timeSlider.input(function() {
    const index = safeBound(Number(timeSlider.value()), 0, OUTPUT_SAMPLES - 1);
    currentTime = caseParameters().tMax * index / (OUTPUT_SAMPLES - 1);
    updateReadouts();
  });

  zoomSlider = createSlider(5, 30, 10, 1);
  zoomSlider.attribute('aria-label', 'Zoom do gráfico de fase de 0,5 a 3 vezes');
  addControl(controlColumn, 'Zoom do espaço de fase', zoomSlider);
  zoomReadout = createDiv('1,00×').addClass('oh-value').parent(controlColumn);
  zoomSlider.input(function() {
    phaseZoom = Number(zoomSlider.value()) / 10;
    zoomReadout.html(formatNumber(phaseZoom, 2) + '×');
  });

  const panControls = createDiv().addClass('oh-button-row oh-pan').parent(controlColumn);
  makeButton(panControls, '←', 'oh-button', function() { panPhase(-1, 0); });
  makeButton(panControls, '→', 'oh-button', function() { panPhase(1, 0); });
  makeButton(panControls, '↑', 'oh-button', function() { panPhase(0, 1); });
  makeButton(panControls, '↓', 'oh-button', function() { panPhase(0, -1); });
  makeButton(panControls, 'Centralizar', 'oh-button', centerPhaseView);

  const tools = createDiv().addClass('oh-button-row').parent(controlColumn);
  makeButton(tools, 'Restaurar configuração inicial', 'oh-button oh-wide', restoreDefaults);
  makeButton(tools, 'Exportar visualização PNG', 'oh-button oh-wide', exportPNG);
  makeButton(tools, 'Baixar sketch.js completo', 'oh-button oh-wide oh-download', downloadCompleteSketch);

  const note = createDiv('Zoom e deslocamento atuam apenas no gráfico de fase; não alteram a trajetória calculada nem os parâmetros físicos.');
  note.addClass('oh-note').parent(controlColumn);

  infoArea = createDiv().addClass('oh-info').parent(appRoot);
  const results = infoCard(infoArea, 'Parâmetros e resultados');
  resultCase = createP('').parent(results);
  resultTime = createP('').parent(results);
  resultState = createP('').parent(results);

  const modelCard = infoCard(infoArea, 'Modelo matemático');
  createP('O sistema é escrito como duas equações de primeira ordem: x′ = v e v′ = −b v − ω₀²x, com ω₀² = k/m. No modo simples, b = 0; nos demais modos, b assume o valor indicado no notebook.').parent(modelCard);
  createP('No espaço de fase, cada ponto representa um par (x, v). No modelo sem amortecimento, a trajetória se fecha; com amortecimento, a trajetória se aproxima do equilíbrio. O retrato de fase é exibido como visualização derivada dos dados x(t) e v(t).').parent(modelCard);
  createP('O notebook não especifica unidades para x, m, k ou t. Por isso, o explorador mantém os valores numéricos e indica as grandezas sem atribuir unidades não fornecidas.').parent(modelCard);

  const method = infoCard(infoArea, 'Método numérico e escopo');
  createP('O notebook calcula 100 pontos em cada intervalo temporal com scipy.solve_ivp e RK45. O sketch implementa Dormand–Prince 5(4), com passo adaptativo e tolerâncias aproximadas. Pequenas diferenças devidas às estratégias de passo e interpolação do SciPy são possíveis.').parent(method);
  createP('O bloco de oscilação forçada está descrito em texto, mas suas células de cálculo estão vazias e não informam parâmetros completos. Ele não foi incluído como simulação. No trecho supercrítico, a trajetória executada usa b = 20; o valor 5 mostrado antes corresponde a b = 10 e não à trajetória final.').parent(method);

  const explore = infoCard(infoArea, 'Como usar e investigar');
  createP('Escolha um dos quatro casos executáveis, reproduza ou pause o movimento e use o controle temporal para inspecionar instantes específicos. Ajuste a velocidade da apresentação. O zoom, as setas e a centralização afetam somente o enquadramento do espaço de fase.').parent(explore);
  createP('Investigue: qual caso oscila em torno do equilíbrio? Em qual regime a posição diminui sem cruzar o equilíbrio? Compare x(t), v(t) e a forma de v(x) entre os regimes. Como b altera a amplitude e a duração do movimento?').parent(explore);

  const footnote = createP('Execução: no editor p5.js, substitua o conteúdo de sketch.js por este arquivo e pressione Reproduzir. Na versão hospedada, a biblioteca p5.js é carregada pelo CDN.');
  footnote.addClass('oh-footnote').parent(infoArea);
}

function addPageStyles() {
  if (document.getElementById('oh-styles')) return;
  const style = document.createElement('style');
  style.id = 'oh-styles';
  style.textContent = [
    'html,body{margin:0;padding:0;background:#000;color:#e7edf3;font-family:Arial,Helvetica,sans-serif}',
    '#oscillator-app{max-width:1580px;margin:0 auto;padding:18px;box-sizing:border-box}',
    '.oh-header{padding:4px 2px 16px}.oh-header h1{margin:0 0 9px;font-size:clamp(1.45rem,2.5vw,2.1rem);color:#f3f6f9}',
    '.oh-header p{max-width:1000px;margin:0;color:#bdc9d4;line-height:1.55}',
    '.oh-work{display:flex;align-items:flex-start;gap:16px}',
    '.oh-visual{flex:1 1 760px;min-width:0;background:#0d131a;border:1px solid #263747;border-radius:12px;overflow:hidden}',
    '.oh-canvas{display:block;width:100%!important;height:auto!important}',
    '.oh-controls{flex:0 0 310px;box-sizing:border-box;padding:16px;border:1px solid #263747;border-radius:12px;background:#0d131a}',
    '.oh-controls h2,.oh-info-card h2{margin:0 0 10px;color:#dce9f4;font-size:1.12rem}',
    '.oh-controls p,.oh-info-card p{font-size:.94rem;line-height:1.52;color:#c3ced8}',
    '.oh-control{display:block;margin:13px 0 5px;color:#e0e7ee;font-weight:600;font-size:.93rem}',
    '.oh-control select,.oh-control input[type=range]{display:block;width:100%;margin-top:7px}',
    '.oh-control select{padding:8px;border:1px solid #465a6d;border-radius:6px;background:#111a23;color:#f0f4f7;font-size:.95rem}',
    '.oh-control input[type=range]{accent-color:#64b5ed}',
    '.oh-value{text-align:right;color:#9bd3fb;font-weight:700;font-variant-numeric:tabular-nums}',
    '.oh-button-row{display:flex;flex-wrap:wrap;gap:7px;margin:12px 0}',
    '.oh-button{border:1px solid #46596a;border-radius:7px;padding:9px 11px;background:#18232d;color:#e6edf4;font-weight:600;cursor:pointer;font-size:.9rem}',
    '.oh-button:hover{background:#263949}.oh-button:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid #64b5ed;outline-offset:2px}',
    '.oh-primary{background:#246f9e;border-color:#246f9e;color:#fff}.oh-primary:hover{background:#2b82b7}',
    '.oh-wide{flex:1 1 100%}.oh-pan .oh-button{flex:1 1 38px;padding:8px}',
    '.oh-note{padding:10px;border-left:4px solid #58a1cd;background:#13232f;border-radius:4px;line-height:1.45;font-size:.88rem;color:#d2dde6}',
    '.oh-info{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:16px}',
    '.oh-info-card{min-width:0;padding:16px;border:1px solid #263747;border-radius:10px;background:#0d131a}',
    '.oh-info-card p{margin:7px 0}.oh-footnote{grid-column:1/-1;margin:0 2px 5px;color:#aebbc7;font-size:.88rem;line-height:1.5}',
    '@media(max-width:1050px){.oh-work{flex-direction:column}.oh-visual,.oh-controls{width:100%;flex:auto}.oh-info{grid-template-columns:1fr 1fr}}',
    '@media(max-width:620px){#oscillator-app{padding:10px}.oh-controls{padding:13px}.oh-info{grid-template-columns:1fr}}'
  ].join('\n');
  document.head.appendChild(style);
}

function addControl(parent, labelText, control) {
  const label = createElement('label', labelText);
  label.addClass('oh-control');
  label.parent(parent);
  control.parent(label);
}

function makeButton(parent, textLabel, className, callback) {
  const button = createButton(textLabel);
  button.addClass(className);
  button.parent(parent);
  button.mousePressed(callback);
  return button;
}

function infoCard(parent, title) {
  const card = createDiv().addClass('oh-info-card').parent(parent);
  createElement('h2', title).parent(card);
  return card;
}

// ---------------------------------------------------------------------------
// 3. Modelo matemático e integração Dormand-Prince RK45
// ---------------------------------------------------------------------------
function acceleration(state, damping) {
  return { x: state.v, v: -damping * state.v - OMEGA_NATURAL * OMEGA_NATURAL * state.x };
}

function addStages(base, h, stages, weights) {
  let x = base.x;
  let v = base.v;
  for (let i = 0; i < stages.length; i++) {
    x += h * weights[i] * stages[i].x;
    v += h * weights[i] * stages[i].v;
  }
  return { x, v };
}

// Um passo do par embutido Dormand-Prince de ordens 5 e 4.
function dormandPrinceStep(state, h, damping) {
  const k1 = acceleration(state, damping);
  const k2 = acceleration(addStages(state, h, [k1], [1 / 5]), damping);
  const k3 = acceleration(addStages(state, h, [k1, k2], [3 / 40, 9 / 40]), damping);
  const k4 = acceleration(addStages(state, h, [k1, k2, k3], [44 / 45, -56 / 15, 32 / 9]), damping);
  const k5 = acceleration(addStages(state, h, [k1, k2, k3, k4], [19372 / 6561, -25360 / 2187, 64448 / 6561, -212 / 729]), damping);
  const k6 = acceleration(addStages(state, h, [k1, k2, k3, k4, k5], [9017 / 3168, -355 / 33, 46732 / 5247, 49 / 176, -5103 / 18656]), damping);
  const fifth = addStages(state, h, [k1, k3, k4, k5, k6], [35 / 384, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84]);
  const k7 = acceleration(fifth, damping);
  const fourth = addStages(state, h, [k1, k3, k4, k5, k6, k7], [5179 / 57600, 7571 / 16695, 393 / 640, -92097 / 339200, 187 / 2100, 1 / 40]);
  return {
    fifth,
    errorX: fifth.x - fourth.x,
    errorV: fifth.v - fourth.v
  };
}

function integrateToTarget(integrator, targetTime, damping) {
  let guard = 0;
  while (integrator.t < targetTime - 1e-12 && guard < 200000) {
    guard++;
    const h = Math.min(integrator.h, targetTime - integrator.t);
    const step = dormandPrinceStep(integrator.state, h, damping);
    const scaleX = RK45_ATOL + RK45_RTOL * Math.max(Math.abs(integrator.state.x), Math.abs(step.fifth.x));
    const scaleV = RK45_ATOL + RK45_RTOL * Math.max(Math.abs(integrator.state.v), Math.abs(step.fifth.v));
    const error = Math.max(Math.abs(step.errorX) / scaleX, Math.abs(step.errorV) / scaleV);
    const factor = error === 0 ? 5 : safeBound(0.9 * Math.pow(error, -0.2), 0.2, 5);

    if (error <= 1 || h <= 1e-10) {
      integrator.t += h;
      integrator.state = step.fifth;
    }
    integrator.h = safeBound(h * factor, 1e-10, 0.25);
  }
  integrator.t = targetTime;
  return integrator.state;
}

function calculateTrajectory(caseId) {
  const parameters = OSCILLATOR_CASES[caseId] || OSCILLATOR_CASES.simple;
  const samples = [];
  const integrator = {
    t: 0,
    state: { x: parameters.x0, v: parameters.v0 },
    h: Math.min(0.05, parameters.tMax / (OUTPUT_SAMPLES - 1))
  };

  for (let i = 0; i < OUTPUT_SAMPLES; i++) {
    const targetTime = parameters.tMax * i / (OUTPUT_SAMPLES - 1);
    if (i > 0) integrateToTarget(integrator, targetTime, parameters.b);
    const x = integrator.state.x;
    const v = integrator.state.v;
    samples.push({ t: targetTime, x, v });
  }
  return samples;
}

function calculateCurrentTrajectory() {
  trajectory = calculateTrajectory(currentCaseId);
}

function caseParameters() {
  return OSCILLATOR_CASES[currentCaseId] || OSCILLATOR_CASES.simple;
}

function currentStateAt(time) {
  if (!trajectory.length) return { t: 0, x: 0, v: 0 };
  const duration = caseParameters().tMax;
  const boundedTime = safeBound(time, 0, duration);
  const position = boundedTime / duration * (trajectory.length - 1);
  const index = Math.min(Math.floor(position), trajectory.length - 2);
  const fraction = position - index;
  const a = trajectory[index];
  const b = trajectory[index + 1];
  return {
    t: boundedTime,
    x: linearInterpolate(a.x, b.x, fraction),
    v: linearInterpolate(a.v, b.v, fraction)
  };
}

// ---------------------------------------------------------------------------
// 4. Modos, controles temporais e câmera do gráfico de fase
// ---------------------------------------------------------------------------
function changeCase() {
  const requested = caseSelect.value();
  currentCaseId = Object.prototype.hasOwnProperty.call(OSCILLATOR_CASES, requested) ? requested : 'simple';
  calculateCurrentTrajectory();
  restartSimulation();
  updateReadouts();
}

function playSimulation() {
  if (currentTime >= caseParameters().tMax) currentTime = 0;
  isPlaying = true;
}

function pauseSimulation() {
  isPlaying = false;
}

function restartSimulation() {
  isPlaying = false;
  currentTime = 0;
  timeSlider.value(0);
  updateReadouts();
}

function restoreDefaults() {
  caseSelect.selected('simple');
  currentCaseId = 'simple';
  speedSlider.value(20);
  timeSlider.value(0);
  zoomSlider.value(10);
  playbackSpeed = 1;
  phaseZoom = 1;
  phasePanX = 0;
  phasePanY = 0;
  speedReadout.html('1,00×');
  zoomReadout.html('1,00×');
  calculateCurrentTrajectory();
  restartSimulation();
}

function advanceClock() {
  if (!isPlaying) return;
  const dt = Math.min(deltaTime, 100) / 1000 * playbackSpeed;
  currentTime += dt;
  if (currentTime >= caseParameters().tMax) {
    currentTime = caseParameters().tMax;
    isPlaying = false;
  }
  if (timeSlider) {
    const index = Math.round(currentTime / caseParameters().tMax * (OUTPUT_SAMPLES - 1));
    timeSlider.value(index);
  }
}

function phaseBaseX() {
  const maximum = Math.max(0, ...trajectory.map(sample => Math.abs(sample.x)));
  return Math.max(0.25, maximum * 1.2);
}

function phaseBaseY() {
  const maximum = Math.max(0, ...trajectory.map(sample => Math.abs(sample.v)));
  return Math.max(0.25, maximum * 1.2);
}

function panPhase(dx, dy) {
  phasePanX += dx * phaseBaseX() / phaseZoom * 0.12;
  phasePanY += dy * phaseBaseY() / phaseZoom * 0.12;
}

function centerPhaseView() {
  phasePanX = 0;
  phasePanY = 0;
  phaseZoom = 1;
  zoomSlider.value(10);
  zoomReadout.html('1,00×');
}

function exportPNG() {
  saveCanvas(sketchCanvas, 'oscilador-harmonico-explorador', 'png');
}

// O site publica este mesmo arquivo na raiz como sketch.js. O atributo
// download entrega o sketch integral sem expor parâmetros de acesso do Site.
function downloadCompleteSketch() {
  const link = document.createElement('a');
  link.href = new URL('sketch.js', window.location.href).href;
  link.download = 'sketch.js';
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

// ---------------------------------------------------------------------------
// 5. Layout responsivo e transformação de coordenadas
// ---------------------------------------------------------------------------
function resizeExplorer() {
  if (!visualColumn || !visualColumn.elt) return;
  const canvasWidth = Math.max(320, Math.floor(visualColumn.elt.clientWidth));
  // Três gráficos lado a lado no formato do explorador de referência;
  // em telas estreitas eles passam para uma coluna para manter legibilidade.
  const isNarrow = canvasWidth < 780;
  const graphHeight = 280;
  const gap = 12;
  const sceneHeight = 290;
  const graphRows = isNarrow ? 3 : 1;
  const canvasHeight = sceneHeight + graphRows * graphHeight + (graphRows + 1) * gap;
  if (width !== canvasWidth || height !== canvasHeight) resizeCanvas(canvasWidth, canvasHeight);
  canvasLayout = { isNarrow, sceneHeight, graphHeight, gap };
}

function windowResized() {
  resizeExplorer();
}

function chartBoxes() {
  const margin = 12;
  const { isNarrow, sceneHeight, graphHeight, gap } = canvasLayout;
  if (isNarrow) {
    const widthEach = width - 2 * margin;
    return [0, 1, 2].map(i => ({
      x: margin,
      y: sceneHeight + gap + i * (graphHeight + gap),
      w: widthEach,
      h: graphHeight
    }));
  }
  const chartWidth = (width - 2 * margin - 2 * gap) / 3;
  return [0, 1, 2].map(i => ({
    x: margin + i * (chartWidth + gap),
    y: sceneHeight + gap,
    w: chartWidth,
    h: graphHeight
  }));
}

function modelToPlot(value, minValue, maxValue, pixelStart, pixelLength, invert = false) {
  const range = maxValue - minValue || 1;
  const fraction = (value - minValue) / range;
  return invert ? pixelStart + pixelLength * (1 - fraction) : pixelStart + pixelLength * fraction;
}

// ---------------------------------------------------------------------------
// 6. Animação e desenho das camadas visuais
// ---------------------------------------------------------------------------
function draw() {
  advanceClock();
  background('#000000');
  if (!trajectory.length) return;
  const state = currentStateAt(currentTime);
  drawOscillatorSchematic(state);
  drawCharts(state);
  if (frameCount % 6 === 0) updateReadouts(state);
}

function drawOscillatorSchematic(state) {
  const sceneHeight = canvasLayout.sceneHeight || 210;
  const centerX = width * 0.55;
  const centerY = sceneHeight * 0.50;
  const amplitudeScale = Math.min(width * 0.18, 145);
  const maxPosition = Math.max(0.25, ...trajectory.map(sample => Math.abs(sample.x)));
  const massX = centerX + state.x / maxPosition * amplitudeScale;
  const massY = centerY;
  const wallX = Math.max(28, width * 0.12);
  const massRadius = 24;
  const supportY = centerY - 49;
  const p = caseParameters();

  noStroke();
  fill('#e7edf3');
  textAlign(LEFT, TOP);
  textSize(15);
  text('Animação esquemática e gráficos sincronizados', 16, 12);
  fill('#aebdca');
  textSize(12);
  text('t = ' + formatNumber(state.t, 2) + '   x = ' + formatNumber(state.x, 4) + '   v = ' + formatNumber(state.v, 4), 16, 34);

  // Parede e guia visual. A escala em pixels não altera a solução física.
  stroke('#91a0af');
  strokeWeight(4);
  line(wallX, supportY, wallX, centerY + 58);
  stroke('#586777');
  strokeWeight(1);
  line(wallX, centerY + 38, width - 24, centerY + 38);

  // Mola esquemática com comprimento variável segundo a posição calculada.
  const springStart = wallX;
  const springEnd = massX - massRadius;
  const coils = 11;
  const zigzag = 9;
  noFill();
  stroke('#57b3e6');
  strokeWeight(2.2);
  beginShape();
  vertex(springStart, centerY);
  for (let i = 1; i < coils * 2; i++) {
    const f = i / (coils * 2);
    vertex(linearInterpolate(springStart, springEnd, f), centerY + (i % 2 ? -zigzag : zigzag));
  }
  vertex(springEnd, centerY);
  endShape();

  noStroke();
  fill('#ed6657');
  stroke('#ffc0b7');
  strokeWeight(1.5);
  circle(massX, massY, massRadius * 2);
  noStroke();
  fill('#0b1117');
  textAlign(CENTER, CENTER);
  textSize(12);
  text('m', massX, massY);

  stroke('#f1c75b');
  strokeWeight(1.5);
  line(centerX, centerY - 42, centerX, centerY + 52);
  noStroke();
  fill('#f1c75b');
  textAlign(CENTER, BOTTOM);
  text('equilíbrio x = 0', centerX, centerY - 44);

  noStroke();
  fill('#c2ced8');
  textAlign(LEFT, TOP);
  textSize(11);
  text(p.label + '  |  ' + p.regime, 16, sceneHeight - 27);
  text('Esquema ilustrativo: a posição da massa é proporcional a x(t); m = ' + MASS + ', k = ' + SPRING_K + ', b = ' + p.b + ', ω₀ = ' + OMEGA_NATURAL, 16, sceneHeight - 12);
}

function drawCharts(state) {
  const boxes = chartBoxes();
  const p = caseParameters();
  const maxX = Math.max(0.25, ...trajectory.map(sample => Math.abs(sample.x))) * 1.15;
  const maxV = Math.max(0.25, ...trajectory.map(sample => Math.abs(sample.v))) * 1.15;

  drawPlot(boxes[0], {
    title: 'Posição em função do tempo', xLabel: 'Tempo t (unidades do notebook)', yLabel: 'Posição x',
    xMin: 0, xMax: p.tMax, yMin: -maxX, yMax: maxX,
    xKey: 't', yKey: 'x', marker: state
  });
  drawPlot(boxes[1], {
    title: 'Velocidade em função do tempo', xLabel: 'Tempo t (unidades do notebook)', yLabel: 'Velocidade v',
    xMin: 0, xMax: p.tMax, yMin: -maxV, yMax: maxV,
    xKey: 't', yKey: 'v', marker: state
  });
  drawPlot(boxes[2], {
    title: 'Espaço de fase v(x)', xLabel: 'Posição x', yLabel: 'Velocidade v',
    xMin: -maxX, xMax: maxX,
    yMin: -maxV,
    yMax: maxV,
    xKey: 'x', yKey: 'v', marker: state, phase: true
  });
}

function drawPlot(box, config) {
  const x = box.x, y = box.y, w = box.w, h = box.h;
  const left = w < 330 ? 44 : 52;
  const right = 12, top = 34, bottom = 37;
  const plot = { x: x + left, y: y + top, w: Math.max(55, w - left - right), h: Math.max(65, h - top - bottom) };
  let xMin = config.xMin, xMax = config.xMax;
  let yMin = config.yMin, yMax = config.yMax;
  if (config.phase) {
    const halfX = (xMax - xMin) / 2 / phaseZoom;
    const halfY = (yMax - yMin) / 2 / phaseZoom;
    const midX = phasePanX;
    const midY = phasePanY;
    xMin = midX - halfX; xMax = midX + halfX;
    yMin = midY - halfY; yMax = midY + halfY;
  }

  push();
  stroke('#263644');
  strokeWeight(1);
  fill('#0e151d');
  rect(x, y, w, h, 8);
  noStroke();
  fill('#e1eaf1');
  textAlign(LEFT, TOP);
  textSize(w < 330 ? 11 : 12);
  text(config.title, x + 9, y + 7, w - 18, 22);

  const divisions = 4;
  textSize(9);
  fill('#aebbc7');
  textAlign(CENTER, TOP);
  for (let i = 0; i <= divisions; i++) {
    const px = plot.x + plot.w * i / divisions;
    const value = linearInterpolate(xMin, xMax, i / divisions);
    stroke('#23313d');
    line(px, plot.y, px, plot.y + plot.h);
    noStroke();
    text(tickLabel(value), px, plot.y + plot.h + 4);
  }
  textAlign(RIGHT, CENTER);
  for (let i = 0; i <= divisions; i++) {
    const py = plot.y + plot.h * i / divisions;
    const value = linearInterpolate(yMax, yMin, i / divisions);
    stroke('#23313d');
    line(plot.x, py, plot.x + plot.w, py);
    noStroke();
    text(tickLabel(value), plot.x - 5, py);
  }

  // Eixos x=0 e v=0, quando estiverem dentro da janela representada.
  if (xMin <= 0 && xMax >= 0) {
    const zeroX = modelToPlot(0, xMin, xMax, plot.x, plot.w);
    stroke('#748697');
    line(zeroX, plot.y, zeroX, plot.y + plot.h);
  }
  if (yMin <= 0 && yMax >= 0) {
    const zeroY = modelToPlot(0, yMin, yMax, plot.y, plot.h, true);
    stroke('#748697');
    line(plot.x, zeroY, plot.x + plot.w, zeroY);
  }

  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.rect(plot.x, plot.y, plot.w, plot.h);
  drawingContext.clip();
  noFill();
  stroke(config.phase ? '#a979e8' : (config.yKey === 'x' ? '#4b98e8' : '#39b79f'));
  strokeWeight(2);
  beginShape();
  for (const sample of trajectory) {
    const dataX = config.xKey === 't' ? sample.t : sample.x;
    const dataY = sample[config.yKey];
    let px = modelToPlot(dataX, xMin, xMax, plot.x, plot.w);
    let py = modelToPlot(dataY, yMin, yMax, plot.y, plot.h, true);
    if (config.phase) {
      px = modelToPlot(dataX, xMin, xMax, plot.x, plot.w);
      py = modelToPlot(dataY, yMin, yMax, plot.y, plot.h, true);
    }
    vertex(px, py);
  }
  endShape();

  // Os pontos pequenos correspondem às 100 amostras registradas no notebook.
  noStroke();
  fill(config.phase ? '#c6a5f4' : (config.yKey === 'x' ? '#8fc9ff' : '#83e1cf'));
  for (const sample of trajectory) {
    const dataX = config.xKey === 't' ? sample.t : sample.x;
    const dataY = sample[config.yKey];
    const px = modelToPlot(dataX, xMin, xMax, plot.x, plot.w);
    const py = modelToPlot(dataY, yMin, yMax, plot.y, plot.h, true);
    circle(px, py, 3);
  }

  // Cursor temporal nos dois gráficos em função do tempo.
  if (config.xKey === 't') {
    const cursorX = modelToPlot(currentTime, xMin, xMax, plot.x, plot.w);
    drawingContext.save();
    drawingContext.setLineDash([4, 4]);
    stroke('#f3c85a');
    strokeWeight(1.2);
    line(cursorX, plot.y, cursorX, plot.y + plot.h);
    drawingContext.restore();
  }

  // O estado vem do objeto marker passado por drawCharts; o fallback mantém
  // drawPlot seguro caso seja chamada em outra camada no futuro.
  const markerState = config.marker || currentStateAt(currentTime);
  const markerX = config.xKey === 't' ? markerState.t : markerState.x;
  const markerY = markerState[config.yKey];
  const markerPx = modelToPlot(markerX, xMin, xMax, plot.x, plot.w);
  const markerPy = modelToPlot(markerY, yMin, yMax, plot.y, plot.h, true);
  noStroke();
  fill('#ff6858');
  circle(markerPx, markerPy, 8);
  drawingContext.restore();

  fill('#c4d0da');
  noStroke();
  textAlign(CENTER, TOP);
  textSize(9);
  text(config.xLabel, plot.x + plot.w / 2, y + h - 15);
  push();
  translate(x + 11, plot.y + plot.h / 2);
  rotate(-HALF_PI);
  textAlign(CENTER, TOP);
  text(config.yLabel, 0, 0);
  pop();
  pop();
}

// ---------------------------------------------------------------------------
// 7. Resultados numéricos e utilidades de validação
// ---------------------------------------------------------------------------
function updateReadouts(state) {
  if (!resultCase || !trajectory.length) return;
  const parameters = caseParameters();
  const current = state || currentStateAt(currentTime);
  resultCase.html('<strong>' + parameters.label + '.</strong> m = ' + MASS + ', k = ' + SPRING_K + ', ω₀ = ' + OMEGA_NATURAL + ', b = ' + parameters.b + '. Condições iniciais: x₀ = ' + parameters.x0 + ', v₀ = ' + parameters.v0 + '.');
  resultTime.html('<strong>Tempo:</strong> ' + formatNumber(currentTime, 3) + ' / ' + formatNumber(parameters.tMax, 3) + ' (100 amostras de saída).');
  resultState.html('<strong>Estado:</strong> x = ' + formatNumber(current.x, 5) + '; v = ' + formatNumber(current.v, 5) + '.');
  timeReadout.html(formatNumber(currentTime, 2) + ' / ' + formatNumber(parameters.tMax, 2));
}

function safeBound(value, minValue, maxValue) {
  const number = Number(value);
  if (!Number.isFinite(number)) return minValue;
  return Math.max(minValue, Math.min(maxValue, number));
}

function linearInterpolate(a, b, fraction) {
  if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(fraction)) return 0;
  return a + (b - a) * fraction;
}

function formatNumber(value, digits) {
  const safeValue = Number.isFinite(Number(value)) ? Number(value) : 0;
  return safeValue.toFixed(digits).replace('.', ',');
}

function tickLabel(value) {
  if (Math.abs(value) < 1e-9) return '0';
  const abs = Math.abs(value);
  const digits = abs >= 100 ? 0 : abs >= 10 ? 1 : 2;
  return Number(value.toFixed(digits)).toString();
}
