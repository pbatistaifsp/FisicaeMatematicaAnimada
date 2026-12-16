/*
  Explorador didático: Pêndulo simples — amplitudes arbitrárias
  Sketch único em modo global, para executar no editor p5.js.

  Modelo: u'' + k1 u' + (g/l) sin(u) = 0, com u medido da vertical
  inferior. Nesta aplicação, w0 = 0 e k1 = 0 permanecem fixos, como
  definidos no código executável do notebook.

  O notebook Python usa scipy.solve_ivp (DOP853 em uma parte e o método
  padrão em outra). Como SciPy não existe diretamente no p5.js, os dados
  são calculados com Runge–Kutta de quarta ordem (RK4), em passos fixos,
  usando quatro subpassos por amostra exibida. A integração é determinística;
  pequenas diferenças numéricas em relação ao solver adaptativo são esperadas.
*/

// -----------------------------------------------------------------------------
// 1. Constantes, parâmetros físicos e estado
// -----------------------------------------------------------------------------
const G = 9.8;                       // m/s²
const PENDULUM_LENGTH = 0.5;          // m
const DAMPING_K1 = 0.0;              // s⁻¹; fixo conforme decisão aprovada
const INITIAL_ANGULAR_VELOCITY = 0.0; // rad/s; w0 fixo
const SINGLE_T_MAX = 5 * Math.PI;    // duração do modo de trajetória única (s)
const FAMILY_T_MAX = 10 * Math.PI;   // duração do modo de amplitudes múltiplas (s)
const SAMPLE_COUNT = 1000;            // amostras de saída, como no notebook
const RK4_SUBSTEPS = 4;               // refinamento interno do passo de saída
const ANIMATION_SPEED_MIN = 0.05;
const ANIMATION_SPEED_MAX = 1.00;
const ANIMATION_SPEED_STEP = 0.05;
const FAMILY_AMPLITUDES_DEG = [15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165];
const FAMILY_COLORS = [
  '#2457C5', '#2384C6', '#2BA6A4', '#4AA65D', '#8BAA3B',
  '#D09A2D', '#DF762D', '#D94D3F', '#B8417A', '#7E55A4', '#554B9B'
];

let appRoot, workspace, visualColumn, controlColumn, canvasElement;
let singleControls, familyControls, familyLegend, speedLabel, angleLabel;
let modeSelect, singleAngleSlider, familyAngleSelect, speedSlider;
let timeReadout, stateReadout, energyReadout, modeReadout;
let simMode = 'single';
let selectedAngleDeg = 70;
let animationSpeed = 1.0;
let phaseZoom = 1.0;
let phasePanX = 0;
let phasePanY = 0;
let zoomSlider, zoomLabel;
let simulationTime = 0;
let isPlaying = false;
let singleTrajectory = null;
let familyTrajectories = [];
let currentTrajectory = null;
let canvasLayout = {};

// -----------------------------------------------------------------------------
// 2. Interface: página, controles e textos didáticos
// -----------------------------------------------------------------------------
function setup() {
  pixelDensity(1);
  buildInterface();
  buildFamilyTrajectories();
  updateModeFromControls();
  resizeExplorerCanvas();
  updateReadouts();
}

function buildInterface() {
  injectPageStyles();

  appRoot = createDiv();
  appRoot.id('pendulum-explorer');

  const header = createDiv();
  header.addClass('pe-header');
  header.parent(appRoot);
  createElement('h1', 'Pêndulo simples — amplitudes arbitrárias').parent(header);
  createP('Investigue o movimento não linear, a conservação da energia e os retratos de fase para diferentes ângulos iniciais.').parent(header);

  workspace = createDiv();
  workspace.addClass('pe-workspace');
  workspace.parent(appRoot);

  visualColumn = createDiv();
  visualColumn.addClass('pe-visual-column');
  visualColumn.parent(workspace);
  createCanvas(900, 760).parent(visualColumn);
  canvasElement = select('canvas');
  if (canvasElement) canvasElement.addClass('pe-canvas');

  controlColumn = createDiv();
  controlColumn.addClass('pe-controls');
  controlColumn.parent(workspace);
  createElement('h2', 'Controles').parent(controlColumn);
  createP('Escolha uma exploração. Os parâmetros físicos fixos são g = 9,8 m/s², ℓ = 0,5 m, ω₀ = 0 e k₁ = 0.').parent(controlColumn);

  modeSelect = createSelect();
  modeSelect.option('Trajetória única: 0° a 70°', 'single');
  modeSelect.option('Família de amplitudes: 15° a 165°', 'family');
  addLabeledControl(controlColumn, 'Modo de exploração', modeSelect, 'pe-control');
  modeSelect.changed(updateModeFromControls);

  singleControls = createDiv();
  singleControls.addClass('pe-control-group');
  singleControls.parent(controlColumn);
  singleAngleSlider = createSlider(0, 70, 70, 5);
  singleAngleSlider.attribute('aria-label', 'Ângulo inicial u zero, de 0 a 70 graus, passo 5 graus');
  addLabeledControl(singleControls, 'Ângulo inicial u₀ (°)', singleAngleSlider, 'pe-control');
  angleLabel = createDiv('70°');
  angleLabel.addClass('pe-value');
  angleLabel.parent(singleControls);
  singleAngleSlider.changed(() => {
    selectedAngleDeg = constrain(Number(singleAngleSlider.value()) || 0, 0, 70);
    angleLabel.html(`${selectedAngleDeg}°`);
    singleTrajectory = integrateTrajectory(selectedAngleDeg, SINGLE_T_MAX);
    selectActiveTrajectory();
    restartAnimation();
  });

  familyControls = createDiv();
  familyControls.addClass('pe-control-group');
  familyControls.parent(controlColumn);
  familyAngleSelect = createSelect();
  FAMILY_AMPLITUDES_DEG.forEach((angle) => familyAngleSelect.option(`${angle}°`, String(angle)));
  familyAngleSelect.selected('15');
  familyAngleSelect.attribute('aria-label', 'Ângulo inicial escolhido entre as amplitudes do retrato de fase');
  addLabeledControl(familyControls, 'Trajetória destacada', familyAngleSelect, 'pe-control');
  familyAngleSelect.changed(() => {
    selectedAngleDeg = constrain(Number(familyAngleSelect.value()) || 15, 15, 165);
    selectActiveTrajectory();
    restartAnimation();
  });

  const transport = createDiv();
  transport.addClass('pe-button-row');
  transport.parent(controlColumn);
  makeButton(transport, 'Reproduzir', 'pe-button pe-primary', playAnimation);
  makeButton(transport, 'Pausar', 'pe-button', pauseAnimation);
  makeButton(transport, 'Reiniciar', 'pe-button', restartAnimation);

  speedSlider = createSlider(1, 20, 20, 1);
  speedSlider.attribute('aria-label', 'Velocidade da animação de 0,05 a 1,00 vezes, passo de 0,05');
  addLabeledControl(controlColumn, 'Velocidade da animação', speedSlider, 'pe-control');
  speedLabel = createDiv('1,00×');
  speedLabel.addClass('pe-value');
  speedLabel.parent(controlColumn);
  speedSlider.input(() => {
    const index = constrain(Number(speedSlider.value()) || 1, 1, 20);
    animationSpeed = Number((index * ANIMATION_SPEED_STEP).toFixed(2));
    speedLabel.html(`${animationSpeed.toFixed(2).replace('.', ',')}×`);
  });

  zoomSlider = createSlider(15, 40, 20, 1);
  zoomSlider.attribute('aria-label', 'Zoom do espaço de fase de 0,75 a 2,00 vezes, passo 0,05');
  addLabeledControl(controlColumn, 'Zoom do espaço de fase', zoomSlider, 'pe-control');
  zoomLabel = createDiv('1,00×');
  zoomLabel.addClass('pe-value');
  zoomLabel.parent(controlColumn);
  zoomSlider.input(() => {
    phaseZoom = constrain(Number(zoomSlider.value()) || 20, 15, 40) / 20;
    zoomLabel.html(`${phaseZoom.toFixed(2).replace('.', ',')}×`);
  });

  const cameraRow = createDiv();
  cameraRow.addClass('pe-button-row pe-camera-row');
  cameraRow.parent(controlColumn);
  const panLeft = makeButton(cameraRow, '←', 'pe-button', () => panPhaseView(-1, 0));
  const panRight = makeButton(cameraRow, '→', 'pe-button', () => panPhaseView(1, 0));
  const panUp = makeButton(cameraRow, '↑', 'pe-button', () => panPhaseView(0, 1));
  const panDown = makeButton(cameraRow, '↓', 'pe-button', () => panPhaseView(0, -1));
  panLeft.attribute('aria-label', 'Deslocar o espaço de fase para a esquerda');
  panRight.attribute('aria-label', 'Deslocar o espaço de fase para a direita');
  panUp.attribute('aria-label', 'Deslocar o espaço de fase para cima');
  panDown.attribute('aria-label', 'Deslocar o espaço de fase para baixo');
  makeButton(cameraRow, 'Centralizar', 'pe-button', centerPhaseView);

  const utilities = createDiv();
  utilities.addClass('pe-button-row');
  utilities.parent(controlColumn);
  makeButton(utilities, 'Restaurar configuração inicial', 'pe-button pe-wide', restoreDefaults);
  makeButton(utilities, 'Exportar visualização PNG', 'pe-button pe-wide', exportCanvasPNG);
  makeButton(utilities, 'Baixar sketch.js completo', 'pe-button pe-wide', downloadCompleteSketch);

  const note = createDiv('A velocidade altera apenas a reprodução. O modelo continua com ω₀ = 0 e k₁ = 0.');
  note.addClass('pe-note');
  note.parent(controlColumn);

  const information = createDiv();
  information.addClass('pe-information');
  information.parent(appRoot);

  const resultPanel = createDiv();
  resultPanel.addClass('pe-info-card');
  resultPanel.parent(information);
  createElement('h2', 'Parâmetros e resultados').parent(resultPanel);
  modeReadout = createP(''); modeReadout.parent(resultPanel);
  timeReadout = createP(''); timeReadout.parent(resultPanel);
  stateReadout = createP(''); stateReadout.parent(resultPanel);
  energyReadout = createP(''); energyReadout.parent(resultPanel);

  const modelPanel = createDiv();
  modelPanel.addClass('pe-info-card');
  modelPanel.parent(information);
  createElement('h2', 'Modelo matemático').parent(modelPanel);
  createP('O ângulo u é medido a partir da vertical inferior. O sistema integrado é du/dt = ω e dω/dt = −(g/ℓ) sen(u), sem aproximação de pequenos ângulos. O amortecimento fica fixo em k₁ = 0, então a energia mecânica por unidade de massa é conservada no modelo.').parent(modelPanel);
  createP('Energia específica: e = ½ℓ²ω² + gℓ[1 − cos(u)]. O comprimento ℓ define a escala física do pêndulo; sua representação em pixels não altera os cálculos.').parent(modelPanel);

  const usePanel = createDiv();
  usePanel.addClass('pe-info-card');
  usePanel.parent(information);
  createElement('h2', 'Como usar e investigar').parent(usePanel);
  createP('No modo de trajetória única, escolha u₀ de 0° a 70° em passos de 5°. No modo de amplitudes múltiplas, escolha uma das 11 condições de 15° a 165° em passos de 15°; o gráfico de fase mostra todas as trajetórias e destaca a selecionada. Use reproduzir, pausar e reiniciar para acompanhar o ponto móvel nos gráficos. O zoom e as setas deslocam apenas a janela do espaço de fase; Centralizar restaura sua vista inicial.').parent(usePanel);
  createP('Investigue: como muda o período para ângulos iniciais maiores? Onde a velocidade angular se anula? Em que região |ω| é máximo? Como o retrato de fase se transforma ao aproximar u₀ de 180°? A energia permanece constante ao longo da trajetória numérica?').parent(usePanel);

  familyLegend = createDiv();
  familyLegend.addClass('pe-legend');
  familyLegend.parent(usePanel);
  updateFamilyLegend();

  const methodNote = createP('Integração numérica: o notebook usa solve_ivp do SciPy com passo adaptativo; esta versão usa RK4 com passo fixo e 4 subpassos por amostra, guardando 1000 amostras por trajetória. Podem ocorrer pequenas diferenças numéricas.');
  methodNote.addClass('pe-method-note');
  methodNote.parent(information);
  const runNote = createP('Execução: abra o editor p5.js, substitua o conteúdo de sketch.js por este código e pressione Reproduzir. Nenhuma biblioteca externa é necessária.');
  runNote.addClass('pe-method-note');
  runNote.parent(information);
}

function injectPageStyles() {
  if (document.getElementById('pe-styles')) return;
  const style = document.createElement('style');
  style.id = 'pe-styles';
  style.textContent = `
    html, body { margin:0; padding:0; background:#070b10; color:#edf2f7; font-family:Arial,Helvetica,sans-serif; }
    #pendulum-explorer { max-width:1500px; margin:0 auto; padding:18px; box-sizing:border-box; }
    .pe-header { padding:4px 2px 14px; }
    .pe-header h1 { margin:0 0 8px; font-size:clamp(1.45rem,2.5vw,2.1rem); color:#f1f5f9; }
    .pe-header p { max-width:900px; margin:0; line-height:1.5; color:#b9c6d3; }
    .pe-workspace { display:flex; align-items:flex-start; gap:16px; }
    .pe-visual-column { flex:1 1 700px; min-width:0; background:#111821; border:1px solid #263443; border-radius:12px; overflow:hidden; box-shadow:0 2px 8px rgba(18,42,68,.08); }
    .pe-canvas { display:block; width:100% !important; height:auto !important; }
    .pe-controls { flex:0 0 300px; box-sizing:border-box; padding:18px; border:1px solid #d7e0e9; border-radius:12px; background:#111821; box-shadow:0 2px 8px rgba(0,0,0,.3); }
    .pe-controls h2, .pe-info-card h2 { margin:0 0 10px; color:#e1eaf3; font-size:1.15rem; }
    .pe-controls p, .pe-info-card p { font-size:.95rem; line-height:1.5; color:#c3cfdb; }
    .pe-control { display:block; margin:12px 0 4px; font-weight:600; font-size:.92rem; color:#d7e1eb; }
    .pe-control select, .pe-control input[type=range] { display:block; width:100%; margin-top:7px; }
    .pe-control select { padding:8px; border:1px solid #435364; border-radius:6px; background:#0d141c; color:#edf2f7; font-size:.95rem; }
    .pe-control input[type=range] { accent-color:#2469a5; }
    .pe-value { text-align:right; color:#83c3f0; font-weight:700; }
    .pe-control-group { padding:9px 10px; margin:8px 0; background:#18232e; border-radius:8px; }
    .pe-button-row { display:flex; flex-wrap:wrap; gap:8px; margin:12px 0; }
    .pe-button { border:1px solid #435364; border-radius:7px; padding:9px 12px; background:#1a2632; color:#e3ebf3; font-weight:600; cursor:pointer; font-size:.9rem; }
    .pe-button:hover { background:#263748; }
    .pe-button:focus-visible, select:focus-visible, input:focus-visible { outline:3px solid #75b8eb; outline-offset:2px; }
    .pe-primary { background:#236da6; color:white; border-color:#236da6; }
    .pe-primary:hover { background:#1a547f; }
    .pe-wide { flex:1 1 100%; }
    .pe-camera-row .pe-button { flex:1 1 38px; padding:8px 9px; }
    .pe-note { padding:10px; border-left:4px solid #4d91be; background:#152532; border-radius:4px; line-height:1.45; font-size:.88rem; }
    .pe-information { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:14px; margin-top:16px; }
    .pe-info-card { min-width:0; padding:16px; border:1px solid #263443; border-radius:10px; background:#111821; }
    .pe-info-card p { margin:7px 0; }
    .pe-method-note { grid-column:1/-1; margin:0 2px 4px; color:#aab8c7; font-size:.88rem; line-height:1.45; }
    .pe-legend { display:none; margin-top:10px; grid-template-columns:repeat(4,minmax(0,1fr)); gap:5px 8px; }
    .pe-legend-item { font-size:.78rem; color:#c0ccd8; white-space:nowrap; }
    .pe-swatch { display:inline-block; width:10px; height:10px; border-radius:50%; margin-right:4px; vertical-align:middle; }
    @media (max-width:980px) { .pe-workspace { flex-direction:column; } .pe-visual-column, .pe-controls { width:100%; flex:auto; } .pe-information { grid-template-columns:1fr 1fr; } }
    @media (max-width:620px) { #pendulum-explorer { padding:10px; } .pe-controls { padding:14px; } .pe-information { grid-template-columns:1fr; } .pe-legend { grid-template-columns:repeat(3,minmax(0,1fr)); } }
  `;
  document.head.appendChild(style);
}

function addLabeledControl(parent, labelText, control, className) {
  const label = createElement('label', labelText);
  label.addClass(className || 'pe-control');
  label.parent(parent);
  control.parent(label);
}

function makeButton(parent, label, className, callback) {
  const button = createButton(label);
  button.addClass(className);
  button.parent(parent);
  button.mousePressed(callback);
  return button;
}

function updateFamilyLegend() {
  if (!familyLegend) return;
  const items = FAMILY_AMPLITUDES_DEG.map((angle, index) =>
    `<span class="pe-legend-item"><i class="pe-swatch" style="background:${FAMILY_COLORS[index]}"></i>${angle}°</span>`
  ).join('');
  familyLegend.html(`<strong>Amplitudes do retrato de fase</strong><div class="pe-legend-grid">${items}</div>`);
  const grid = familyLegend.elt.querySelector('.pe-legend-grid');
  if (grid) { grid.style.display = 'grid'; grid.style.gridTemplateColumns = 'repeat(4,minmax(0,1fr))'; grid.style.gap = '5px 8px'; }
  familyLegend.elt.style.display = 'none';
}

// -----------------------------------------------------------------------------
// 3. Modelo matemático: RK4 para o sistema do pêndulo
// -----------------------------------------------------------------------------
function pendulumDerivative(theta, omega) {
  return [omega, -DAMPING_K1 * omega - (G / PENDULUM_LENGTH) * Math.sin(theta)];
}

function rk4Step(theta, omega, h) {
  const k1 = pendulumDerivative(theta, omega);
  const k2 = pendulumDerivative(theta + 0.5 * h * k1[0], omega + 0.5 * h * k1[1]);
  const k3 = pendulumDerivative(theta + 0.5 * h * k2[0], omega + 0.5 * h * k2[1]);
  const k4 = pendulumDerivative(theta + h * k3[0], omega + h * k3[1]);
  const nextTheta = theta + (h / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
  const nextOmega = omega + (h / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
  return [nextTheta, nextOmega];
}

function specificEnergy(theta, omega) {
  return 0.5 * PENDULUM_LENGTH * PENDULUM_LENGTH * omega * omega +
    G * PENDULUM_LENGTH * (1 - Math.cos(theta));
}

function integrateTrajectory(angleDegrees, duration) {
  const times = new Array(SAMPLE_COUNT);
  const thetaValues = new Array(SAMPLE_COUNT);
  const omegaValues = new Array(SAMPLE_COUNT);
  const energies = new Array(SAMPLE_COUNT);
  let theta = angleDegrees * Math.PI / 180;
  let omega = INITIAL_ANGULAR_VELOCITY;
  const outputStep = duration / (SAMPLE_COUNT - 1);
  const h = outputStep / RK4_SUBSTEPS;

  times[0] = 0;
  thetaValues[0] = theta;
  omegaValues[0] = omega;
  energies[0] = specificEnergy(theta, omega);

  for (let i = 1; i < SAMPLE_COUNT; i++) {
    for (let sub = 0; sub < RK4_SUBSTEPS; sub++) {
      [theta, omega] = rk4Step(theta, omega, h);
    }
    times[i] = i * outputStep;
    thetaValues[i] = theta;
    omegaValues[i] = omega;
    energies[i] = specificEnergy(theta, omega);
  }
  return { angleDegrees, duration, times, theta: thetaValues, omega: omegaValues, energy: energies };
}

function buildFamilyTrajectories() {
  familyTrajectories = FAMILY_AMPLITUDES_DEG.map((angle) => integrateTrajectory(angle, FAMILY_T_MAX));
}

// -----------------------------------------------------------------------------
// 4. Estado do explorador e transporte da animação
// -----------------------------------------------------------------------------
function updateModeFromControls() {
  if (!modeSelect) return;
  simMode = modeSelect.value() === 'family' ? 'family' : 'single';
  singleControls.elt.style.display = simMode === 'single' ? 'block' : 'none';
  familyControls.elt.style.display = simMode === 'family' ? 'block' : 'none';
  familyLegend.elt.style.display = simMode === 'family' ? 'block' : 'none';

  if (simMode === 'single') {
    selectedAngleDeg = constrain(Number(singleAngleSlider.value()) || 0, 0, 70);
    singleTrajectory = integrateTrajectory(selectedAngleDeg, SINGLE_T_MAX);
  } else {
    selectedAngleDeg = constrain(Number(familyAngleSelect.value()) || 15, 15, 165);
  }
  selectActiveTrajectory();
  restartAnimation();
}

function selectActiveTrajectory() {
  if (simMode === 'single') {
    if (!singleTrajectory || singleTrajectory.angleDegrees !== selectedAngleDeg) {
      singleTrajectory = integrateTrajectory(selectedAngleDeg, SINGLE_T_MAX);
    }
    currentTrajectory = singleTrajectory;
  } else {
    currentTrajectory = familyTrajectories.find((trajectory) => trajectory.angleDegrees === selectedAngleDeg) || familyTrajectories[0];
  }
}

function playAnimation() {
  if (!currentTrajectory) return;
  if (simulationTime >= currentTrajectory.duration) simulationTime = 0;
  isPlaying = true;
}

function pauseAnimation() { isPlaying = false; }

function restartAnimation() {
  isPlaying = false;
  simulationTime = 0;
  if (currentTrajectory) updateReadouts();
}

function restoreDefaults() {
  modeSelect.selected('single');
  singleAngleSlider.value(70);
  familyAngleSelect.selected('15');
  speedSlider.value(20);
  zoomSlider.value(20);
  phaseZoom = 1.0; phasePanX = 0; phasePanY = 0;
  zoomLabel.html('1,00×');
  animationSpeed = 1.0;
  speedLabel.html('1,00×');
  angleLabel.html('70°');
  updateModeFromControls();
}

function exportCanvasPNG() {
  saveCanvas('pendulo-simples-amplitudes-arbitrarias', 'png');
}

function downloadCompleteSketch() {
  const link = document.createElement('a');
  link.href = 'sketch.js';
  link.download = 'sketch.js';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

// A câmera muda somente a janela visível do retrato de fase; não altera o modelo.
function panPhaseView(directionX, directionY) {
  const xStep = getPhaseBaseXHalf() / phaseZoom * 0.12;
  const yStep = getFamilyOmegaLimit() / phaseZoom * 0.12;
  phasePanX += directionX * xStep;
  phasePanY += directionY * yStep;
}

function centerPhaseView() {
  phasePanX = 0; phasePanY = 0; phaseZoom = 1.0;
  if (zoomSlider) zoomSlider.value(20);
  if (zoomLabel) zoomLabel.html('1,00×');
}

function getPhaseBaseXHalf() {
  return simMode === 'family' ? Math.PI * 1.06 : Math.max(0.35, Math.abs(selectedAngleDeg * Math.PI / 180) * 1.18);
}

function updateAnimation() {
  if (!isPlaying || !currentTrajectory) return;
  const frameSeconds = Math.min(deltaTime, 100) / 1000;
  simulationTime += frameSeconds * animationSpeed;
  if (simulationTime >= currentTrajectory.duration) {
    simulationTime = currentTrajectory.duration;
    isPlaying = false;
  }
}

function stateAtTime(trajectory, t) {
  const fraction = constrain(t / trajectory.duration, 0, 1);
  const position = fraction * (SAMPLE_COUNT - 1);
  const i = Math.min(Math.floor(position), SAMPLE_COUNT - 2);
  const a = position - i;
  return {
    theta: lerp(trajectory.theta[i], trajectory.theta[i + 1], a),
    omega: lerp(trajectory.omega[i], trajectory.omega[i + 1], a),
    energy: lerp(trajectory.energy[i], trajectory.energy[i + 1], a)
  };
}

// -----------------------------------------------------------------------------
// 5. Transformações de coordenadas e desenho
// -----------------------------------------------------------------------------
function resizeExplorerCanvas() {
  if (!visualColumn || !visualColumn.elt) return;
  const w = Math.max(320, Math.floor(visualColumn.elt.clientWidth));
  const h = w < 720 ? 1080 : 760;
  if (width !== w || height !== h) resizeCanvas(w, h);
  canvasLayout = w < 720
    ? { mobile: true, sceneY: 0, sceneH: 300, graphY: 320, graphH: 235, gap: 12 }
    : { mobile: false, sceneY: 0, sceneH: 320, graphY: 342, graphH: 378, gap: 14 };
}

function windowResized() { resizeExplorerCanvas(); }

function draw() {
  updateAnimation();
  background('#070b10');
  if (!currentTrajectory) return;
  const state = stateAtTime(currentTrajectory, simulationTime);
  drawPendulumScene(state);
  drawAllGraphs(state);
  if (frameCount % 6 === 0) updateReadouts(state);
}

function drawPendulumScene(state) {
  const sceneH = canvasLayout.sceneH || 320;
  const pivotX = width * 0.5;
  const pivotY = canvasLayout.mobile ? 72 : 74;
  const radius = Math.min(canvasLayout.mobile ? 155 : 165, width * 0.26);
  const theta = state.theta;
  const bobX = pivotX + radius * Math.sin(theta);
  const bobY = pivotY + radius * Math.cos(theta);

  push();
  noStroke(); fill('#e1eaf3'); textAlign(LEFT, TOP); textSize(15);
  text('Pêndulo animado — ângulo medido a partir da vertical inferior', 16, 12);
  textSize(12); fill('#b4c2d0');
  text(`u₀ = ${selectedAngleDeg}°   ω₀ = 0 rad/s   k₁ = 0 s⁻¹`, 16, 34);

  // Arco de posições que a massa pode percorrer para esta condição inicial.
  noFill(); stroke('#425464'); strokeWeight(1.4);
  beginShape();
  const maxAngle = Math.abs(selectedAngleDeg * Math.PI / 180);
  for (let i = 0; i <= 100; i++) {
    const a = map(i, 0, 100, -maxAngle, maxAngle);
    vertex(pivotX + radius * Math.sin(a), pivotY + radius * Math.cos(a));
  }
  endShape();

  // Vertical inferior de referência.
  stroke('#6c7e8f'); strokeWeight(1); drawingContext.setLineDash([4, 5]);
  line(pivotX, pivotY - 12, pivotX, pivotY + radius + 28);
  drawingContext.setLineDash([]);

  // Haste e pivô.
  stroke('#aab8c5'); strokeWeight(5); line(pivotX, pivotY, bobX, bobY);
  noStroke(); fill('#dce5ed'); circle(pivotX, pivotY, 14);
  fill('#db4b42'); stroke('#a42f2a'); strokeWeight(1.5); circle(bobX, bobY, 26);

  // Indicação angular, sem alterar o valor do modelo.
  const arcR = 42;
  noFill(); stroke('#2469a5'); strokeWeight(2);
  beginShape();
  const direction = theta >= 0 ? 1 : -1;
  for (let i = 0; i <= 30; i++) {
    const a = direction * (Math.abs(theta) * i / 30);
    vertex(pivotX + arcR * Math.sin(a), pivotY + arcR * Math.cos(a));
  }
  endShape();
  noStroke(); fill('#9bd4ff'); textSize(12); textAlign(LEFT, CENTER);
  text(`u = ${(theta * 180 / Math.PI).toFixed(1)}°`, pivotX + 48, pivotY + 42);
  textAlign(LEFT, TOP); fill('#bdcad6'); textSize(11);
  text(`Representação: ℓ desenhado em ${radius.toFixed(0)} px; ℓ físico = ${PENDULUM_LENGTH.toFixed(2)} m`, 16, sceneH - 20);
  pop();
}

function drawAllGraphs(state) {
  const mobile = canvasLayout.mobile;
  const graphH = canvasLayout.graphH;
  const top = canvasLayout.graphY;
  let boxes;
  if (mobile) {
    const x = 12, w = width - 24;
    boxes = [0, 1, 2].map((i) => ({ x, y: top + i * (graphH + canvasLayout.gap), w, h: graphH }));
  } else {
    const margin = 12;
    const gap = canvasLayout.gap;
    const w = (width - 2 * margin - 2 * gap) / 3;
    boxes = [0, 1, 2].map((i) => ({ x: margin + i * (w + gap), y: top, w, h: graphH - 8 }));
  }

  const phaseAngleLimit = getPhaseBaseXHalf();
  const omegaMax = getFamilyOmegaLimit();
  const tMax = currentTrajectory.duration;

  drawGraph(boxes[0], 'Ângulo em função do tempo', 't (s)', 'u (rad)',
    0, tMax, -phaseAngleLimit, phaseAngleLimit,
    simMode === 'family' ? [currentTrajectory] : [currentTrajectory], 'time', 'theta', state, '#2457C5');
  drawGraph(boxes[1], 'Velocidade angular', 't (s)', 'ω (rad/s)',
    0, tMax, -omegaMax, omegaMax,
    [currentTrajectory], 'time', 'omega', state, '#168879');

  if (simMode === 'family') {
    const series = familyTrajectories.map((trajectory, index) => ({ trajectory, color: FAMILY_COLORS[index], highlighted: trajectory.angleDegrees === selectedAngleDeg }));
    drawGraph(boxes[2], 'Espaço de fase — amplitudes múltiplas', 'u (rad)', 'ω (rad/s)',
      phasePanX - phaseAngleLimit / phaseZoom, phasePanX + phaseAngleLimit / phaseZoom,
      phasePanY - omegaMax / phaseZoom, phasePanY + omegaMax / phaseZoom,
      series, 'theta', 'omega', state, '#7653A5');
  } else {
    drawGraph(boxes[2], 'Trajetória no espaço de fase', 'u (rad)', 'ω (rad/s)',
      phasePanX - phaseAngleLimit / phaseZoom, phasePanX + phaseAngleLimit / phaseZoom,
      phasePanY - omegaMax / phaseZoom, phasePanY + omegaMax / phaseZoom,
      [currentTrajectory], 'theta', 'omega', state, '#7653A5');
  }
}

function getFamilyOmegaLimit() {
  let maxOmega = 0;
  if (simMode === 'family') {
    for (const tr of familyTrajectories) {
      for (let i = 0; i < tr.omega.length; i++) maxOmega = Math.max(maxOmega, Math.abs(tr.omega[i]));
    }
  } else if (currentTrajectory) {
    for (let i = 0; i < currentTrajectory.omega.length; i++) maxOmega = Math.max(maxOmega, Math.abs(currentTrajectory.omega[i]));
  }
  return Math.max(0.8, maxOmega * 1.12);
}

function drawGraph(box, title, xLabel, yLabel, xMin, xMax, yMin, yMax, series, xKey, yKey, activeState, defaultColor) {
  const { x, y, w, h } = box;
  const left = w < 250 ? 42 : 48;
  const right = 9;
  const top = 34;
  const bottom = 36;
  const plot = { x: x + left, y: y + top, w: Math.max(80, w - left - right), h: Math.max(80, h - top - bottom) };

  push();
  noStroke(); fill('#e1eaf3'); textSize(w < 260 ? 11 : 12); textAlign(LEFT, TOP);
  text(title, x + 4, y + 5, w - 8, 28);
  stroke('#263443'); strokeWeight(1); fill('#111821'); rect(x, y, w, h, 8);
  noFill(); stroke('#263443'); rect(x, y, w, h, 8);

  // Grade e eixos nos dados do modelo.
  const ticks = 4;
  textSize(9); textAlign(CENTER, TOP); fill('#a8b7c6'); noStroke();
  for (let i = 0; i <= ticks; i++) {
    const px = plot.x + plot.w * i / ticks;
    const value = lerp(xMin, xMax, i / ticks);
    stroke('#253341'); line(px, plot.y, px, plot.y + plot.h);
    noStroke(); text(formatTick(value), px, plot.y + plot.h + 4);
  }
  textAlign(RIGHT, CENTER);
  for (let i = 0; i <= ticks; i++) {
    const py = plot.y + plot.h * i / ticks;
    const value = lerp(yMax, yMin, i / ticks);
    stroke('#253341'); line(plot.x, py, plot.x + plot.w, py);
    noStroke(); text(formatTick(value), plot.x - 5, py);
  }

  // Eixos u=0 ou ω=0, conforme a grandeza exibida.
  stroke('#718294'); strokeWeight(1.2);
  if (xMin <= 0 && xMax >= 0) {
    const zeroX = map(0, xMin, xMax, plot.x, plot.x + plot.w);
    line(zeroX, plot.y, zeroX, plot.y + plot.h);
  }
  if (yMin <= 0 && yMax >= 0) {
    const zeroY = map(0, yMin, yMax, plot.y + plot.h, plot.y);
    line(plot.x, zeroY, plot.x + plot.w, zeroY);
  }

  // Recorta linhas e marcador à área do gráfico, inclusive ao usar zoom e deslocamento.
  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.rect(plot.x, plot.y, plot.w, plot.h);
  drawingContext.clip();

  // Trajetórias completas, como os gráficos calculados pelo notebook.
  for (const item of series) {
    const tr = item.trajectory || item;
    const itemColor = item.color || defaultColor;
    const highlighted = item.highlighted !== false;
    noFill(); stroke(itemColor); strokeWeight(highlighted ? 2.0 : 1.05);
    if (!highlighted) drawingContext.globalAlpha = 0.64;
    beginShape();
    for (let i = 0; i < tr.times.length; i++) {
      const xv = xKey === 'time' ? tr.times[i] : tr[xKey][i];
      const yv = tr[yKey][i];
      vertex(map(xv, xMin, xMax, plot.x, plot.x + plot.w), map(yv, yMin, yMax, plot.y + plot.h, plot.y));
    }
    endShape();
    drawingContext.globalAlpha = 1;
  }

  // Marcador móvel sincronizado com o pêndulo e com os demais gráficos.
  const markerX = xKey === 'time' ? simulationTime : activeState.theta;
  const markerY = yKey === 'theta' ? activeState.theta : activeState.omega;
  const mx = map(markerX, xMin, xMax, plot.x, plot.x + plot.w);
  const my = map(markerY, yMin, yMax, plot.y + plot.h, plot.y);
  if (mx >= plot.x && mx <= plot.x + plot.w && my >= plot.y && my <= plot.y + plot.h) {
    noStroke(); fill('#dc443b'); circle(mx, my, 8);
  }
  drawingContext.restore();

  // Rótulos de eixos.
  fill('#bdcad6'); noStroke(); textSize(9); textAlign(CENTER, TOP);
  text(xLabel, plot.x + plot.w / 2, y + h - 14);
  push(); translate(x + 11, plot.y + plot.h / 2); rotate(-HALF_PI); textAlign(CENTER, TOP); text(yLabel, 0, 0); pop();
  pop();
}

function formatTick(value) {
  if (Math.abs(value) < 1e-8) return '0';
  return value.toFixed(1).replace(/\.0$/, '');
}

// -----------------------------------------------------------------------------
// 6. Resultados e atualização da interface
// -----------------------------------------------------------------------------
function updateReadouts(state) {
  if (!currentTrajectory || !modeReadout) return;
  const sample = state || stateAtTime(currentTrajectory, simulationTime);
  const e0 = currentTrajectory.energy[0];
  const ef = currentTrajectory.energy[SAMPLE_COUNT - 1];
  const modeText = simMode === 'single'
    ? `Modo: trajetória única; u₀ = ${selectedAngleDeg}°; 1000 amostras em 5π s.`
    : `Modo: família de amplitudes; trajetória destacada u₀ = ${selectedAngleDeg}°; 11 curvas em 10π s.`;
  modeReadout.html(`<strong>${modeText}</strong>`);
  timeReadout.html(`<strong>Tempo de simulação:</strong> ${simulationTime.toFixed(3)} s / ${currentTrajectory.duration.toFixed(3)} s`);
  stateReadout.html(`<strong>Estado atual:</strong> u = ${(sample.theta * 180 / Math.PI).toFixed(2)}° (${sample.theta.toFixed(4)} rad); ω = ${sample.omega.toFixed(4)} rad/s`);
  energyReadout.html(`<strong>Energia específica:</strong> inicial ${e0.toFixed(6)} J/kg; atual ${sample.energy.toFixed(6)} J/kg; final ${ef.toFixed(6)} J/kg`);
}
