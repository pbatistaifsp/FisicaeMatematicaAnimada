/*
  Explorador didático: Osciladores Acoplados

  Sistema físico: duas massas iguais m ligadas por três molas iguais k.
  As massas se deslocam horizontalmente em relação ao equilíbrio.

  Equações:
    m x1'' = -2k x1 + k x2
    m x2'' =  k x1 - 2k x2

  Coordenadas normais:
    q1 = x1 - x2, com frequência omega1 = sqrt(3k/m) (modo antissimétrico)
    q2 = x1 + x2, com frequência omega2 = sqrt(k/m)   (modo simétrico)

  Reconstrução correta:
    x1 = (q1 + q2)/2       x2 = (q2 - q1)/2
    v1 = (qdot1 + qdot2)/2 v2 = (qdot2 - qdot1)/2

  Diferença numérica em relação ao notebook: em vez de solve_ivp/RK45,
  usa-se a solução analítica exata dos dois osciladores normais. Assim, as
  séries seguem exatamente as equações físicas, sem erro de integração.
  Não há amortecimento nem força externa neste modelo.
*/

// ---------------------------------------------------------------------------
// 1. Constantes, parâmetros e estado da simulação
// ---------------------------------------------------------------------------
const SAMPLE_COUNT = 5001;
const SPEED_STEP = 1;
const DEFAULT_MASS = 2.0;
const DEFAULT_SPRING_K = 0.1;
const DEFAULT_AMPLITUDE = 2.0;
const DEFAULT_DURATION = 100;
const DEFAULT_MODE = 'sym';

let massValue = DEFAULT_MASS;
let springKValue = DEFAULT_SPRING_K;
let initialAmplitude = DEFAULT_AMPLITUDE;
let durationValue = DEFAULT_DURATION;
let playbackSpeed = 2.0;
let currentTime = 0;
let isPlaying = false;
let selectedMode = DEFAULT_MODE;
let randomQ1Unit = 0.25;
let randomQ2Unit = -0.6;
let omegaAnti = 0;
let omegaSym = 0;
let simulationData = [];
let modalInitial = { q1: 0, vq1: 0, q2: 1, vq2: 0 };

let appRoot, viewColumn, controlsColumn, detailsArea;
let canvasElement, canvasLayout = {};
let modeSelect, massSlider, springSlider, amplitudeSlider, durationSlider, speedSlider, timeSlider;
let massValueText, springValueText, amplitudeValueText, durationValueText, speedValueText, timeValueText;
let statusBox, resultsCard, modelCard, explorationCard;

// ---------------------------------------------------------------------------
// 2. Interface e inicialização
// ---------------------------------------------------------------------------
function setup() {
  pixelDensity(1);
  buildInterface();
  syncControlsToModel();
  resizeExplorer();
  updateReadouts();
}

function buildInterface() {
  addStyles();
  appRoot = createDiv().id('coupled-oscillator-app');

  const header = createDiv().addClass('co-header').parent(appRoot);
  createElement('h1', 'Osciladores Acoplados').parent(header);
  createP('Investigue os modos normais de duas massas ligadas por molas e observe como a superposição desses modos produz o movimento dos corpos.').parent(header);
  const downloadButton = createButton('Baixar sketch.js completo').parent(header);
  downloadButton.addClass('co-button co-download');
  downloadButton.attribute('aria-label', 'Baixar o código-fonte completo do explorador como sketch.js');
  downloadButton.mousePressed(downloadCompleteSketch);

  const workArea = createDiv().addClass('co-work').parent(appRoot);
  viewColumn = createDiv().addClass('co-view').parent(workArea);
  canvasElement = createCanvas(1000, 900);
  canvasElement.parent(viewColumn);
  canvasElement.addClass('co-canvas');
  describe('Duas massas ligadas entre si e a paredes por três molas. Os gráficos mostram posições, velocidades e retratos de fase físicos.');

  controlsColumn = createDiv().addClass('co-controls').parent(workArea);
  createElement('h2', 'Controles').parent(controlsColumn);
  createP('Os parâmetros do modelo recalculam as trajetórias. A velocidade altera somente a reprodução.').parent(controlsColumn);

  modeSelect = createSelect();
  modeSelect.option('Modo simétrico', 'sym');
  modeSelect.option('Modo antissimétrico', 'anti');
  modeSelect.option('Condição arbitrária do notebook', 'arbitrary');
  modeSelect.option('Condições aleatórias', 'random');
  modeSelect.option('Batimentos: uma massa inicialmente deslocada', 'beats');
  modeSelect.selected(DEFAULT_MODE);
  modeSelect.attribute('aria-label', 'Selecione o modo de oscilação');
  addLabeledControl(controlsColumn, 'Caso de movimento', modeSelect);
  modeSelect.changed(function() {
    selectedMode = modeSelect.value();
    resetAndRecompute();
  });

  massSlider = createSlider(20, 40, 20, 5); // décimos de kg: 2,0 a 4,0, passo 0,5
  massSlider.attribute('aria-label', 'Massa de cada corpo entre 2 e 4 quilogramas, passo 0,5');
  addLabeledControl(controlsColumn, 'Massa de cada corpo m (kg), 2,0 a 4,0; passo 0,5', massSlider);
  massValueText = createDiv().addClass('co-value').parent(controlsColumn);
  massSlider.input(resetAndRecompute);

  springSlider = createSlider(1, 10, 10, 1); // centésimos de N/m: 0,01 a 0,10
  springSlider.attribute('aria-label', 'Constante elástica de cada mola entre 0,01 e 0,1 newton por metro, passo 0,01');
  addLabeledControl(controlsColumn, 'Constante de cada mola k (N/m), 0,01 a 0,10; passo 0,01', springSlider);
  springValueText = createDiv().addClass('co-value').parent(controlsColumn);
  springSlider.input(resetAndRecompute);

  amplitudeSlider = createSlider(20, 50, 20, 5); // décimos de metro: 2,0 a 5,0, passo 0,5
  amplitudeSlider.attribute('aria-label', 'Escala inicial das condições entre 2 e 5 metros, passo 0,5');
  addLabeledControl(controlsColumn, 'Escala das condições iniciais A (m), 2,0 a 5,0; passo 0,5', amplitudeSlider);
  amplitudeValueText = createDiv().addClass('co-value').parent(controlsColumn);
  amplitudeSlider.input(resetAndRecompute);

  const randomButton = createButton('Sortear novas condições aleatórias');
  randomButton.addClass('co-button co-wide');
  randomButton.parent(controlsColumn);
  randomButton.mousePressed(function() {
    randomQ1Unit = random(-1, 1);
    randomQ2Unit = random(-1, 1);
    selectedMode = 'random';
    modeSelect.selected('random');
    resetAndRecompute();
  });

  durationSlider = createSlider(100, 500, DEFAULT_DURATION, 50);
  durationSlider.attribute('aria-label', 'Duração entre 100 e 500 segundos, passo 50');
  addLabeledControl(controlsColumn, 'Duração do intervalo (s), 100 a 500; passo 50', durationSlider);
  durationValueText = createDiv().addClass('co-value').parent(controlsColumn);
  durationSlider.input(resetAndRecompute);

  const playbackButtons = createDiv().addClass('co-button-row').parent(controlsColumn);
  makeButton(playbackButtons, 'Reproduzir', 'co-button co-primary', playSimulation);
  makeButton(playbackButtons, 'Pausar', 'co-button', pauseSimulation);
  makeButton(playbackButtons, 'Reiniciar', 'co-button', restartSimulation);

  speedSlider = createSlider(2, 6, 2, 1); // fatores de 2× a 6×, passo 1×
  speedSlider.attribute('aria-label', 'Velocidade de propagação entre 2 e 6 vezes, passo 1');
  addLabeledControl(controlsColumn, 'Velocidade de propagação, 2× a 6×; passo 1×', speedSlider);
  speedValueText = createDiv().addClass('co-value').parent(controlsColumn);
  speedSlider.input(function() {
    playbackSpeed = Number(speedSlider.value()) * SPEED_STEP;
    updateReadouts();
  });

  timeSlider = createSlider(0, SAMPLE_COUNT - 1, 0, 1);
  timeSlider.attribute('aria-label', 'Instante da simulação, ajustável entre zero e o fim do intervalo');
  addLabeledControl(controlsColumn, 'Instante t (s)', timeSlider);
  timeValueText = createDiv().addClass('co-value').parent(controlsColumn);
  timeSlider.input(function() {
    isPlaying = false;
    currentTime = durationValue * Number(timeSlider.value()) / (SAMPLE_COUNT - 1);
    updateReadouts();
  });

  const actions = createDiv().addClass('co-button-row').parent(controlsColumn);
  makeButton(actions, 'Restaurar configuração inicial', 'co-button co-wide', restoreDefaults);
  makeButton(actions, 'Exportar visualização PNG', 'co-button co-wide', exportPNG);
  statusBox = createDiv().addClass('co-status').parent(controlsColumn);

  detailsArea = createDiv().addClass('co-details').parent(appRoot);
  resultsCard = infoCard(detailsArea, 'Parâmetros e estado atual');
  modelCard = infoCard(detailsArea, 'Modelo matemático e método de cálculo');
  explorationCard = infoCard(detailsArea, 'Como usar e investigar');
}

function addStyles() {
  if (document.getElementById('co-styles')) return;
  const style = document.createElement('style');
  style.id = 'co-styles';
  style.textContent = [
    'html,body{margin:0;min-height:100%;padding:0;background:#000;color:#e8eef4;font-family:Arial,Helvetica,sans-serif}',
    '#coupled-oscillator-app{max-width:1600px;margin:0 auto;padding:18px;box-sizing:border-box}',
    '.co-header{padding:3px 2px 15px}.co-header h1{margin:0 0 8px;font-size:clamp(1.5rem,2.5vw,2.15rem);color:#f5f7f9}',
    '.co-header p{margin:0;max-width:1100px;color:#c1ccd6;line-height:1.5;font-size:1rem}',
    '.co-download{margin-top:12px}',
    '.co-work{display:flex;align-items:flex-start;gap:16px}',
    '.co-view{flex:1 1 760px;min-width:0;background:#05080c;border:1px solid #263747;border-radius:12px;overflow:hidden}',
    '.co-canvas{display:block;width:100%!important;height:auto!important}',
    '.co-controls{flex:0 0 320px;box-sizing:border-box;padding:15px;border:1px solid #263747;border-radius:12px;background:#0d131a}',
    '.co-controls h2,.co-card h2{margin:0 0 9px;color:#dce9f4;font-size:1.12rem}',
    '.co-controls p,.co-card p{font-size:.94rem;line-height:1.48;color:#c4cfd9;margin:6px 0}',
    '.co-control-label{display:block;margin:13px 0 5px;color:#e1e8ee;font-weight:600;font-size:.93rem}',
    '.co-control-label input,.co-control-label select{display:block;width:100%;margin-top:7px;box-sizing:border-box}',
    '.co-control-label input[type=range]{accent-color:#64b5ed}',
    '.co-control-label select{padding:8px;border-radius:6px;border:1px solid #445563;background:#141e27;color:#e8eef4;font-size:.95rem}',
    '.co-value{text-align:right;color:#9bd3fb;font-weight:700;font-variant-numeric:tabular-nums;font-size:.92rem}',
    '.co-button-row{display:flex;flex-wrap:wrap;gap:7px;margin:12px 0}',
    '.co-button{border:1px solid #46596a;border-radius:7px;padding:9px 10px;background:#18232d;color:#e6edf4;font-weight:600;cursor:pointer;font-size:.89rem}',
    '.co-button:hover{background:#263949}.co-button:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid #64b5ed;outline-offset:2px}',
    '.co-primary{background:#246f9e;border-color:#246f9e;color:#fff}.co-primary:hover{background:#2b82b7}',
    '.co-wide{flex:1 1 100%}.co-status{padding:10px;border-left:4px solid #58a1cd;background:#13232f;border-radius:4px;line-height:1.45;font-size:.9rem;color:#d2dde6}',
    '.co-details{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:16px}',
    '.co-card{min-width:0;padding:15px;border:1px solid #263747;border-radius:10px;background:#0d131a}',
    '.co-card .co-muted{color:#9daebb}',
    '@media(max-width:1080px){.co-work{flex-direction:column}.co-view,.co-controls{width:100%;flex:auto}.co-details{grid-template-columns:1fr 1fr}}',
    '@media(max-width:640px){#coupled-oscillator-app{padding:10px}.co-controls{padding:12px}.co-details{grid-template-columns:1fr}}'
  ].join('\n');
  document.head.appendChild(style);
}

function addLabeledControl(parent, labelText, control) {
  const label = createElement('label', labelText).addClass('co-control-label');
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
  const card = createDiv().addClass('co-card').parent(parent);
  createElement('h2', title).parent(card);
  return card;
}

// ---------------------------------------------------------------------------
// 3. Modelo físico, modos normais e transformação de coordenadas
// ---------------------------------------------------------------------------
function readParameters() {
  massValue = Number(massSlider.value()) / 10;
  springKValue = Number(springSlider.value()) / 100;
  initialAmplitude = Number(amplitudeSlider.value()) / 10;
  durationValue = Number(durationSlider.value());
  playbackSpeed = Number(speedSlider.value()) * SPEED_STEP;
  selectedMode = modeSelect.value();
  omegaAnti = Math.sqrt(3 * springKValue / massValue);
  omegaSym = Math.sqrt(springKValue / massValue);
}

function modalInitialConditions() {
  const A = initialAmplitude;
  if (selectedMode === 'sym') return { q1: 0, vq1: 0, q2: A, vq2: 0 };
  if (selectedMode === 'anti') return { q1: -A, vq1: 0, q2: 0, vq2: 0 };
  if (selectedMode === 'arbitrary') return { q1: -A, vq1: 0, q2: -A, vq2: 0 };
  if (selectedMode === 'beats') return { q1: A, vq1: 0, q2: A, vq2: 0 };
  return {
    q1: A * randomQ1Unit,
    vq1: 0,
    q2: A * randomQ2Unit,
    vq2: 0
  };
}

// Solução exata q(t) para q'' + omega²q = 0.
function harmonicState(q0, v0, omega, t) {
  const phase = omega * t;
  const cosine = Math.cos(phase);
  const sine = Math.sin(phase);
  return {
    q: q0 * cosine + (v0 / omega) * sine,
    v: -q0 * omega * sine + v0 * cosine
  };
}

function computeStateAt(t, initial) {
  const anti = harmonicState(initial.q1, initial.vq1, omegaAnti, t);
  const symmetric = harmonicState(initial.q2, initial.vq2, omegaSym, t);
  return {
    t,
    q1: anti.q,
    vq1: anti.v,
    q2: symmetric.q,
    vq2: symmetric.v,
    x1: 0.5 * (anti.q + symmetric.q),
    x2: 0.5 * (symmetric.q - anti.q),
    v1: 0.5 * (anti.v + symmetric.v),
    v2: 0.5 * (symmetric.v - anti.v)
  };
}

function recomputeTrajectories() {
  readParameters();
  const initial = modalInitialConditions();
  modalInitial = initial;
  simulationData = new Array(SAMPLE_COUNT);
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const t = durationValue * i / (SAMPLE_COUNT - 1);
    simulationData[i] = computeStateAt(t, initial);
  }
  currentTime = 0;
  isPlaying = false;
  if (timeSlider) timeSlider.value(0);
  updateReadouts();
}

function sampleAtTime(t) {
  if (!simulationData.length) return null;
  // Estado animado calculado diretamente pela solução harmônica, sem erro de interpolação.
  const boundedTime = constrain(t, 0, durationValue);
  return computeStateAt(boundedTime, modalInitial);
}

function syncControlsToModel() {
  if (!massSlider) return;
  readParameters();
  recomputeTrajectories();
}

function resetAndRecompute() {
  if (!massSlider) return;
  recomputeTrajectories();
}

// ---------------------------------------------------------------------------
// 4. Animação e ações da interface
// ---------------------------------------------------------------------------
function playSimulation() {
  if (currentTime >= durationValue) currentTime = 0;
  isPlaying = true;
}

function pauseSimulation() {
  isPlaying = false;
}

function restartSimulation() {
  currentTime = 0;
  isPlaying = false;
  timeSlider.value(0);
  updateReadouts();
}

function restoreDefaults() {
  massSlider.value(20);
  springSlider.value(10);
  amplitudeSlider.value(20);
  durationSlider.value(DEFAULT_DURATION);
  speedSlider.value(2);
  modeSelect.selected(DEFAULT_MODE);
  selectedMode = DEFAULT_MODE;
  randomQ1Unit = 0.25;
  randomQ2Unit = -0.6;
  recomputeTrajectories();
}

function exportPNG() {
  saveCanvas(canvasElement, 'osciladores-acoplados', 'png');
}

function downloadCompleteSketch() {
  const link = document.createElement('a');
  link.href = 'sketch.js';
  link.download = 'sketch.js';
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function advanceAnimation() {
  if (!isPlaying) return;
  const elapsed = Math.min(deltaTime, 100) / 1000;
  currentTime += elapsed * playbackSpeed;
  if (currentTime >= durationValue) {
    currentTime = durationValue;
    isPlaying = false;
  }
  const index = Math.round(currentTime / durationValue * (SAMPLE_COUNT - 1));
  timeSlider.value(index);
}

function updateReadouts() {
  if (!massValueText) return;
  readParameters();
  massValueText.html('m = ' + formatNumber(massValue, 1) + ' kg');
  springValueText.html('k = ' + formatNumber(springKValue, 2) + ' N/m');
  amplitudeValueText.html('A = ' + formatNumber(initialAmplitude, 1) + ' m');
  durationValueText.html('Intervalo: 0 a ' + formatNumber(durationValue, 0) + ' s');
  speedValueText.html(formatNumber(playbackSpeed, 1) + '×');
  timeValueText.html(formatNumber(currentTime, 2) + ' / ' + formatNumber(durationValue, 0) + ' s');
  updateCards();
}

function modeName() {
  const names = {
    sym: 'simétrico', anti: 'antissimétrico', arbitrary: 'condição arbitrária',
    random: 'aleatório', beats: 'batimentos'
  };
  return names[selectedMode] || 'simétrico';
}

function initialStateDescription() {
  const initial = modalInitialConditions();
  const x1 = 0.5 * (initial.q1 + initial.q2);
  const x2 = 0.5 * (initial.q2 - initial.q1);
  return 'x₁(0) = ' + formatNumber(x1, 3) + ' m; x₂(0) = ' + formatNumber(x2, 3) + ' m; v₁(0) = v₂(0) = 0 m/s.';
}

function updateCards() {
  if (!resultsCard) return;
  const state = sampleAtTime(currentTime);
  const difference = Math.abs(omegaAnti - omegaSym);
  const beatPeriod = 2 * Math.PI / difference;
  resultsCard.html('<h2>Parâmetros e estado atual</h2>' +
    '<p>Modo: ' + modeName() + '. m = ' + formatNumber(massValue, 1) + ' kg; k = ' + formatNumber(springKValue, 2) + ' N/m.</p>' +
    '<p>Frequências: ω₁ = √(3k/m) = ' + formatNumber(omegaAnti, 4) + ' rad/s; ω₂ = √(k/m) = ' + formatNumber(omegaSym, 4) + ' rad/s.</p>' +
    '<p>Instante: t = ' + formatNumber(currentTime, 3) + ' s. x₁ = ' + formatNumber(state.x1, 4) + ' m; x₂ = ' + formatNumber(state.x2, 4) + ' m; v₁ = ' + formatNumber(state.v1, 4) + ' m/s; v₂ = ' + formatNumber(state.v2, 4) + ' m/s.</p>' +
    '<p>Condições iniciais: ' + initialStateDescription() + '</p>');

  modelCard.html('<h2>Modelo matemático e cálculo</h2>' +
    '<p>O sistema é formado por duas massas iguais e três molas iguais. As equações físicas são m x₁″ = −2k x₁ + k x₂ e m x₂″ = k x₁ − 2k x₂. A análise modal fornece ω₁ = √(3k/m), associada ao modo antissimétrico, e ω₂ = √(k/m), associada ao modo simétrico.</p>' +
    '<p>As trajetórias das posições e velocidades físicas são reconstruídas a partir dos dois modos. Os gráficos exibem somente x₁(t), x₂(t), v₁(t), v₂(t) e os retratos físicos (x₁,v₁), (x₂,v₂).</p>' +
    '<p>Em vez de solve_ivp/RK45 do notebook, o explorador usa a solução analítica exata das equações modais. Isso evita erro de integração. O notebook define ω₂ = 3ω₁ nas células, o que não corresponde às frequências deduzidas das equações físicas; aqui prevalecem ω₁ = √(3k/m) e ω₂ = √(k/m). A animação usa escala em pixels apenas para apresentação.</p>' +
    (selectedMode === 'beats' ? '<p>Com x₁(0) = A e x₂(0) = 0, os dois modos são excitados. A posição de x₁ contém a soma de oscilações de frequências distintas; o período entre máximos da envoltória é aproximadamente ' + formatNumber(beatPeriod, 3) + ' s.</p>' : ''));

  explorationCard.html('<h2>Como usar e investigar</h2>' +
    '<p>Escolha o modo, ajuste m, k, a escala A e a duração. Os valores de m e k são parâmetros do modelo; velocidade, instante e controles de reprodução afetam apenas a apresentação temporal.</p>' +
    '<p>O modo simétrico corresponde a x₁ = x₂; no antissimétrico, x₁ = −x₂. O caso aleatório sorteia condições iniciais dentro da escala A; o botão de sorteio gera outra realização.</p>' +
    '<p>O modo de batimentos parte de uma massa deslocada e outra em repouso. Investigue como as duas frequências próprias aparecem na resposta física e em sua envoltória. Compare posições, velocidades e retratos de fase físicos.</p>' +
    '<p>Use Reproduzir, Pausar, Reiniciar e a barra de tempo. A velocidade de propagação varia de 2× a 6×, em passos de 1×. A duração pode ser ajustada de 100 a 500 s, abrangendo as janelas temporais usadas no notebook.</p>' +
    '<p>Para executar no editor p5.js, copie todo este arquivo para sketch.js e execute. Não são necessárias bibliotecas externas além do próprio p5.js.</p>');

  if (statusBox) {
    if (selectedMode === 'beats') {
      statusBox.html('Batimentos: a condição inicial excita os dois modos próprios. A modulação observada resulta da superposição das frequências ω₁ e ω₂ nas posições físicas.');
    } else if (selectedMode === 'random') {
      statusBox.html('Caso aleatório: as condições iniciais físicas sorteadas permanecem fixas até novo sorteio ou alteração de parâmetros.');
    } else {
      statusBox.html('As três representações exibem apenas grandezas físicas: posições, velocidades e retratos de fase das duas massas.');
    }
  }
}

// ---------------------------------------------------------------------------
// 5. Layout responsivo, painéis e escalas dos gráficos
// ---------------------------------------------------------------------------
function resizeExplorer() {
  if (!viewColumn || !viewColumn.elt) return;
  const canvasWidth = Math.max(320, Math.floor(viewColumn.elt.clientWidth));
  const compact = canvasWidth < 760;
  const sceneHeight = 255;
  const gap = 12;
  const columns = compact ? 1 : 3;
  const panelCount = 3;
  const rows = Math.ceil(panelCount / columns);
  const margin = 12;
  // A moldura de cada painel é quadrada: sua altura usa a mesma medida da largura.
  const panelHeight = (canvasWidth - 2 * margin - gap * (columns - 1)) / columns;
  const canvasHeight = sceneHeight + gap + rows * (panelHeight + gap);
  if (width !== canvasWidth || height !== canvasHeight) resizeCanvas(canvasWidth, canvasHeight);
  canvasLayout = { compact, sceneHeight, panelHeight, gap, columns, rows };
}

function windowResized() {
  resizeExplorer();
}

function chartBoxes() {
  const { compact, sceneHeight, panelHeight, gap, columns } = canvasLayout;
  const margin = 12;
  const panelWidth = (width - 2 * margin - gap * (columns - 1)) / columns;
  const boxes = [];
  for (let i = 0; i < 3; i++) {
    boxes.push({
      x: margin + (i % columns) * (panelWidth + gap),
      y: sceneHeight + gap + Math.floor(i / columns) * (panelHeight + gap),
      w: panelWidth,
      h: panelHeight
    });
  }
  return boxes;
}

function symmetricRange(series, keys) {
  let maximum = 0;
  for (const point of series) {
    for (const key of keys) maximum = Math.max(maximum, Math.abs(point[key]));
  }
  return Math.max(0.05, maximum * 1.15);
}

function formatNumber(value, digits) {
  if (!Number.isFinite(Number(value))) return '—';
  return Number(value).toFixed(digits).replace('.', ',');
}

function niceTick(value) {
  if (Math.abs(value) < 1e-10) return '0';
  return Number(value.toFixed(Math.abs(value) < 1 ? 2 : 1)).toString().replace('.', ',');
}

// ---------------------------------------------------------------------------
// 6. Desenho da animação, gráficos e camadas visuais
// ---------------------------------------------------------------------------
function draw() {
  advanceAnimation();
  background('#000000');
  if (!simulationData.length) return;
  const current = sampleAtTime(currentTime);
  drawMassSpringScene(current);
  drawCharts(current);
  if (frameCount % 6 === 0) updateReadouts();
}

function drawMassSpringScene(state) {
  const sceneH = canvasLayout.sceneHeight || 255;
  const y = 150;
  const leftWall = width * 0.07;
  const rightWall = width * 0.93;
  const eq1 = width * 0.37;
  const eq2 = width * 0.63;
  const maxPx = Math.min(45, width * 0.09);
  const pxPerMeter = maxPx / 5.0;
  const radius = Math.max(11, Math.min(16, width * 0.045));
  const x1 = eq1 + state.x1 * pxPerMeter;
  const x2 = eq2 + state.x2 * pxPerMeter;

  noStroke();
  fill('#eef3f7');
  textAlign(LEFT, TOP);
  textSize(15);
  text('Duas massas e três molas', 15, 12);
  fill('#bac7d2');
  textSize(12);
  text('t = ' + formatNumber(state.t, 2) + ' s     x₁ = ' + formatNumber(state.x1, 3) + ' m     x₂ = ' + formatNumber(state.x2, 3) + ' m', 15, 34);

  // Paredes e guia de equilíbrio: a posição física é a base mais o deslocamento.
  stroke('#8998a6');
  strokeWeight(5);
  line(leftWall, y - 45, leftWall, y + 45);
  line(rightWall, y - 45, rightWall, y + 45);
  stroke('#4c5a66');
  strokeWeight(1);
  line(leftWall, y + 34, rightWall, y + 34);

  drawingContext.save();
  drawingContext.setLineDash([4, 5]);
  stroke('#657583');
  strokeWeight(1);
  line(eq1, y - 43, eq1, y + 43);
  line(eq2, y - 43, eq2, y + 43);
  drawingContext.restore();
  noStroke();
  fill('#9daebb');
  textAlign(CENTER, TOP);
  textSize(10);
  text('equilíbrio 1', eq1, y + 49);
  text('equilíbrio 2', eq2, y + 49);

  drawSpring(leftWall + 5, x1 - radius, y, '#57b3e6');
  drawSpring(x1 + radius, x2 - radius, y, '#f0a84a');
  drawSpring(x2 + radius, rightWall - 5, y, '#39b79f');

  noStroke();
  fill('#ed6657');
  stroke('#ffc0b7');
  strokeWeight(1.4);
  circle(x1, y, radius * 2);
  noStroke();
  fill('#151a20');
  textAlign(CENTER, CENTER);
  textSize(11);
  text('m₁', x1, y);

  fill('#5f93ec');
  stroke('#c3d8ff');
  strokeWeight(1.4);
  circle(x2, y, radius * 2);
  noStroke();
  fill('#101820');
  textAlign(CENTER, CENTER);
  textSize(11);
  text('m₂', x2, y);

  fill('#d0d9e1');
  textAlign(LEFT, TOP);
  textSize(11);
  text('m = ' + formatNumber(massValue, 1) + ' kg     k = ' + formatNumber(springKValue, 2) + ' N/m     ω₁ = ' + formatNumber(omegaAnti, 3) + ' rad/s     ω₂ = ' + formatNumber(omegaSym, 3) + ' rad/s', 15, sceneH - 19);
}

function drawSpring(x1, x2, y, color) {
  const start = Math.min(x1, x2);
  const end = Math.max(x1, x2);
  const length = Math.max(2, end - start);
  const turns = Math.max(5, Math.min(13, Math.floor(length / 10)));
  const amplitude = 8;
  noFill();
  stroke(color);
  strokeWeight(2.2);
  beginShape();
  vertex(start, y);
  for (let i = 1; i < turns * 2; i++) {
    const f = i / (turns * 2);
    vertex(start + length * f, y + (i % 2 ? -amplitude : amplitude));
  }
  vertex(end, y);
  endShape();
}

function drawCharts(current) {
  const boxes = chartBoxes();
  const physicalLimit = symmetricRange(simulationData, ['x1', 'x2']);
  const physicalVelocityLimit = symmetricRange(simulationData, ['v1', 'v2']);

  drawTimePlot(boxes[0], 'Posições físicas x₁(t), x₂(t)', 'x (m)', [
    { key: 'x1', label: 'x₁', color: '#ed6657' },
    { key: 'x2', label: 'x₂', color: '#5f93ec' }
  ], physicalLimit, current);
  drawTimePlot(boxes[1], 'Velocidades físicas v₁(t), v₂(t)', 'v (m/s)', [
    { key: 'v1', label: 'v₁', color: '#ed6657' },
    { key: 'v2', label: 'v₂', color: '#5f93ec' }
  ], physicalVelocityLimit, current);
  drawPhasePlot(boxes[2], 'Retratos de fase físicos', [
    { xKey: 'x1', yKey: 'v1', label: 'x₁, v₁', color: '#ed6657' },
    { xKey: 'x2', yKey: 'v2', label: 'x₂, v₂', color: '#5f93ec' }
  ], current);
}

function drawPanelFrame(box, title) {
  push();
  fill('#0d151d');
  stroke('#263747');
  strokeWeight(1);
  rect(box.x, box.y, box.w, box.h, 8);
  noStroke();
  fill('#e3ebf2');
  textAlign(LEFT, TOP);
  textSize(box.w < 350 ? 10 : 12);
  text(title, box.x + 9, box.y + 7, box.w - 18, 24);
  pop();
}

function drawLegend(items, x, y) {
  let lx = x;
  textSize(9);
  textAlign(LEFT, CENTER);
  for (const item of items) {
    stroke(item.color);
    strokeWeight(3);
    line(lx, y + 5, lx + 12, y + 5);
    noStroke();
    fill('#d0dae3');
    text(item.label, lx + 16, y + 5);
    lx += 56;
  }
}

function drawTimePlot(box, title, yLabel, items, yLimit, current) {
  drawPanelFrame(box, title);
  const left = box.w < 350 ? 42 : 50;
  const plot = { x: box.x + left, y: box.y + 38, w: Math.max(50, box.w - left - 12), h: Math.max(65, box.h - 78) };
  drawLegend(items, plot.x + 2, box.y + 28);

  const divisions = 4;
  for (let i = 0; i <= divisions; i++) {
    const x = plot.x + plot.w * i / divisions;
    const t = durationValue * i / divisions;
    stroke('#23313d');
    strokeWeight(1);
    line(x, plot.y, x, plot.y + plot.h);
    noStroke();
    fill('#aebbc7');
    textAlign(CENTER, TOP);
    textSize(8.5);
    text(niceTick(t), x, plot.y + plot.h + 3);
  }
  for (let i = 0; i <= divisions; i++) {
    const value = yLimit - (2 * yLimit) * i / divisions;
    const y = plot.y + plot.h * i / divisions;
    stroke('#23313d');
    line(plot.x, y, plot.x + plot.w, y);
    noStroke();
    fill('#aebbc7');
    textAlign(RIGHT, CENTER);
    textSize(8.5);
    text(niceTick(value), plot.x - 4, y);
  }

  const zeroY = plot.y + plot.h / 2;
  stroke('#718291');
  line(plot.x, zeroY, plot.x + plot.w, zeroY);
  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.rect(plot.x, plot.y, plot.w, plot.h);
  drawingContext.clip();
  noFill();
  for (const item of items) {
    stroke(item.color);
    strokeWeight(1.7);
    beginShape();
    const plotStride = Math.max(1, Math.floor(simulationData.length / 2200));
    for (let sampleIndex = 0; sampleIndex < simulationData.length; sampleIndex += plotStride) {
      const point = simulationData[sampleIndex];
      const px = plot.x + point.t / durationValue * plot.w;
      const py = plot.y + (1 - (point[item.key] + yLimit) / (2 * yLimit)) * plot.h;
      vertex(px, py);
    }
    endShape();
  }

  const cursorX = plot.x + currentTime / durationValue * plot.w;
  drawingContext.save();
  drawingContext.setLineDash([4, 4]);
  stroke('#f3c85a');
  strokeWeight(1.1);
  line(cursorX, plot.y, cursorX, plot.y + plot.h);
  drawingContext.restore();
  for (const item of items) {
    noStroke();
    fill(item.color);
    const val = current[item.key];
    const py = plot.y + (1 - (val + yLimit) / (2 * yLimit)) * plot.h;
    circle(cursorX, py, 6);
  }
  drawingContext.restore();

  noStroke();
  fill('#c4d0da');
  textAlign(CENTER, TOP);
  textSize(8.5);
  text('t (s)', plot.x + plot.w / 2, box.y + box.h - 15);
  push();
  translate(box.x + 11, plot.y + plot.h / 2);
  rotate(-HALF_PI);
  textAlign(CENTER, TOP);
  text(yLabel, 0, 0);
  pop();
}

function drawPhasePlot(box, title, items, current) {
  drawPanelFrame(box, title);
  const left = box.w < 350 ? 42 : 50;
  const plot = { x: box.x + left, y: box.y + 38, w: Math.max(50, box.w - left - 12), h: Math.max(65, box.h - 78) };
  drawLegend(items, plot.x + 2, box.y + 28);

  let xLimit = 0.05, yLimit = 0.05;
  for (const item of items) {
    const phaseStride = Math.max(1, Math.floor(simulationData.length / 2200));
    for (let sampleIndex = 0; sampleIndex < simulationData.length; sampleIndex += phaseStride) {
      const point = simulationData[sampleIndex];
      xLimit = Math.max(xLimit, Math.abs(point[item.xKey]));
      yLimit = Math.max(yLimit, Math.abs(point[item.yKey]));
    }
  }
  xLimit *= 1.12;
  yLimit *= 1.12;
  for (let i = 0; i <= 4; i++) {
    const px = plot.x + plot.w * i / 4;
    const py = plot.y + plot.h * i / 4;
    stroke('#23313d');
    strokeWeight(1);
    line(px, plot.y, px, plot.y + plot.h);
    line(plot.x, py, plot.x + plot.w, py);
    noStroke();
    fill('#aebbc7');
    textSize(8.5);
    textAlign(CENTER, TOP);
    text(niceTick(-xLimit + 2 * xLimit * i / 4), px, plot.y + plot.h + 3);
    textAlign(RIGHT, CENTER);
    text(niceTick(yLimit - 2 * yLimit * i / 4), plot.x - 4, py);
  }

  const zeroX = plot.x + plot.w / 2;
  const zeroY = plot.y + plot.h / 2;
  stroke('#718291');
  line(zeroX, plot.y, zeroX, plot.y + plot.h);
  line(plot.x, zeroY, plot.x + plot.w, zeroY);
  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.rect(plot.x, plot.y, plot.w, plot.h);
  drawingContext.clip();
  for (const item of items) {
    noFill();
    stroke(item.color);
    strokeWeight(1.7);
    beginShape();
    const phaseStride = Math.max(1, Math.floor(simulationData.length / 2200));
    for (let sampleIndex = 0; sampleIndex < simulationData.length; sampleIndex += phaseStride) {
      const point = simulationData[sampleIndex];
      const px = plot.x + (point[item.xKey] + xLimit) / (2 * xLimit) * plot.w;
      const py = plot.y + (1 - (point[item.yKey] + yLimit) / (2 * yLimit)) * plot.h;
      vertex(px, py);
    }
    endShape();
    const cx = plot.x + (current[item.xKey] + xLimit) / (2 * xLimit) * plot.w;
    const cy = plot.y + (1 - (current[item.yKey] + yLimit) / (2 * yLimit)) * plot.h;
    noStroke();
    fill(item.color);
    circle(cx, cy, 6);
  }
  drawingContext.restore();

  noStroke();
  fill('#c4d0da');
  textAlign(CENTER, TOP);
  textSize(8.5);
  text(items[0].xKey.includes('q') ? 'q (m)' : 'x (m)', plot.x + plot.w / 2, box.y + box.h - 15);
  push();
  translate(box.x + 11, plot.y + plot.h / 2);
  rotate(-HALF_PI);
  textAlign(CENTER, TOP);
  text(items[0].yKey.includes('vq') ? 'q̇ (m/s)' : 'v (m/s)', 0, 0);
  pop();
}

// ---------------------------------------------------------------------------
// 7. Redimensionamento e formato numérico
// ---------------------------------------------------------------------------
