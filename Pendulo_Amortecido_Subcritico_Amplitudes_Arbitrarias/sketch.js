/*
  Explorador didático: Pêndulo amortecido no regime subcrítico
  Modo global do p5.js. Cole este arquivo no sketch.js do editor p5.js.

  Modelo não linear:
    du/dt = omega
    domega/dt = -k1*omega - (g/l)*sin(u)

  Valores mantidos do código executável do notebook:
    g = 9.8 m/s², l = 0.5 m, k1 = 0.5 s⁻¹, omega0 = 0 rad/s.
  O texto do notebook contém trechos contraditórios; nesta implementação
  prevalecem os valores das células executáveis e a confirmação do usuário.

  SciPy solve_ivp não existe diretamente em p5.js. As trajetórias usam
  Runge–Kutta de quarta ordem (RK4), com passo fixo e subpassos internos.
  Pequenas diferenças numéricas em relação a DOP853/RK45 são possíveis.
*/

// ---------------------------------------------------------------------------
// 1. Constantes do modelo, dados e estado da aplicação
// ---------------------------------------------------------------------------
const G = 9.8;                         // aceleração da gravidade (m/s²)
const LENGTH = 0.5;                    // comprimento do pêndulo (m)
const K1 = 0.5;                        // amortecimento fixo (s⁻¹)
const OMEGA0 = 0.0;                    // velocidade angular inicial (rad/s)
const SINGLE_DURATION = 5 * Math.PI;   // duração do modo individual (s)
const FAMILY_DURATION = 10 * Math.PI;  // duração do modo família (s)
const SINGLE_SAMPLES = 1200;           // amostras do notebook
const FAMILY_SAMPLES = 1500;           // amostras do notebook
const RK4_SUBSTEPS = 8;                // refinamento numérico por amostra
const FAMILY_ANGLES = [15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165];
const FAMILY_COLORS = [
  '#4267d5', '#3488d0', '#28a7bd', '#36a878', '#73ad55',
  '#b4a641', '#d99836', '#e8753f', '#dc5a68', '#bb5b9d', '#815eb5'
];
const SPEED_STEP = 0.05;

let root, workspace, viewColumn, controlColumn, information;
let canvasElement, canvasLayout = {};
let modeControl, singleGroup, familyGroup, singleAngleControl;
let familyAngleControl, speedControl, speedOutput, zoomControl, zoomOutput;
let modeOutput, timeOutput, stateOutput, energyOutput, familyLegend;
let mode = 'single';
let selectedAngle = 70;
let playbackSpeed = 1.0;
let simulationTime = 0;
let playing = false;
let phaseZoom = 1.0;
let phasePanX = 0;
let phasePanY = 0;
let singleTrajectory = null;
let familyTrajectories = [];
let activeTrajectory = null;

// ---------------------------------------------------------------------------
// 2. Interface e inicialização
// ---------------------------------------------------------------------------
function setup() {
  pixelDensity(1);
  buildPage();
  buildFamilyTrajectories();
  updateMode();
  resizeExplorer();
  updateReadouts();
}

function buildPage() {
  addStyles();
  root = createDiv();
  root.id('pendulum-app');

  const header = createDiv();
  header.addClass('pa-header');
  header.parent(root);
  createElement('h1', 'Pêndulo amortecido — amplitudes arbitrárias').parent(header);
  createP('Explore o movimento não linear, a dissipação de energia e a evolução das trajetórias no espaço de fase.').parent(header);
  makeButton(header, 'Baixar sketch.js completo', 'pa-button pa-primary', downloadSketchFile);

  workspace = createDiv();
  workspace.addClass('pa-workspace');
  workspace.parent(root);

  viewColumn = createDiv();
  viewColumn.addClass('pa-view-column');
  viewColumn.parent(workspace);
  canvasElement = createCanvas(920, 800);
  canvasElement.parent(viewColumn);
  canvasElement.addClass('pa-canvas');

  controlColumn = createDiv();
  controlColumn.addClass('pa-controls');
  controlColumn.parent(workspace);
  createElement('h2', 'Controles').parent(controlColumn);
  createP('Parâmetros fixos: g = 9,8 m/s²; ℓ = 0,5 m; k₁ = 0,5 s⁻¹; ω₀ = 0 rad/s.').parent(controlColumn);

  modeControl = createSelect();
  modeControl.option('Trajetória individual (0°–70°)', 'single');
  modeControl.option('Família no espaço de fase (15°–165°)', 'family');
  addControl(controlColumn, 'Modo de exploração', modeControl);
  modeControl.changed(updateMode);

  singleGroup = createDiv();
  singleGroup.addClass('pa-control-group');
  singleGroup.parent(controlColumn);
  singleAngleControl = createSlider(0, 70, 70, 5);
  singleAngleControl.attribute('aria-label', 'Ângulo inicial de zero a setenta graus, passo de cinco graus');
  addControl(singleGroup, 'Ângulo inicial u₀ (°)', singleAngleControl);
  const singleValue = createDiv('70°');
  singleValue.addClass('pa-value');
  singleValue.parent(singleGroup);
  singleAngleControl.input(function() {
    singleValue.html(boundedNumber(Number(singleAngleControl.value()), 0, 70) + '°');
  });
  singleAngleControl.changed(function() {
    selectedAngle = boundedNumber(Number(singleAngleControl.value()), 0, 70);
    singleValue.html(selectedAngle + '°');
    singleTrajectory = calculateTrajectory(selectedAngle, SINGLE_DURATION, SINGLE_SAMPLES);
    selectActiveTrajectory();
    restart();
  });

  familyGroup = createDiv();
  familyGroup.addClass('pa-control-group');
  familyGroup.parent(controlColumn);
  familyAngleControl = createSelect();
  for (let i = 0; i < FAMILY_ANGLES.length; i++) {
    familyAngleControl.option(FAMILY_ANGLES[i] + '°', String(FAMILY_ANGLES[i]));
  }
  familyAngleControl.selected('15');
  familyAngleControl.attribute('aria-label', 'Escolha a trajetória destacada entre onze amplitudes');
  addControl(familyGroup, 'Trajetória sincronizada', familyAngleControl);
  familyAngleControl.changed(function() {
    selectedAngle = Number(familyAngleControl.value());
    selectActiveTrajectory();
    restart();
  });

  const transport = createDiv();
  transport.addClass('pa-button-row');
  transport.parent(controlColumn);
  makeButton(transport, 'Reproduzir', 'pa-button pa-primary', play);
  makeButton(transport, 'Pausar', 'pa-button', pause);
  makeButton(transport, 'Reiniciar', 'pa-button', restart);

  speedControl = createSlider(1, 20, 20, 1);
  speedControl.attribute('aria-label', 'Velocidade de zero vírgula zero cinco a uma vez, passo de zero vírgula zero cinco');
  addControl(controlColumn, 'Velocidade da animação', speedControl);
  speedOutput = createDiv('1,00×');
  speedOutput.addClass('pa-value');
  speedOutput.parent(controlColumn);
  speedControl.input(function() {
    playbackSpeed = Number((Number(speedControl.value()) * SPEED_STEP).toFixed(2));
    speedOutput.html(formatDecimal(playbackSpeed, 2) + '×');
  });

  zoomControl = createSlider(15, 40, 20, 1);
  zoomControl.attribute('aria-label', 'Zoom do espaço de fase de zero vírgula setenta e cinco a duas vezes');
  addControl(controlColumn, 'Zoom do retrato de fase', zoomControl);
  zoomOutput = createDiv('1,00×');
  zoomOutput.addClass('pa-value');
  zoomOutput.parent(controlColumn);
  zoomControl.input(function() {
    phaseZoom = Number(zoomControl.value()) / 20;
    zoomOutput.html(formatDecimal(phaseZoom, 2) + '×');
  });

  const cameraControls = createDiv();
  cameraControls.addClass('pa-button-row pa-camera');
  cameraControls.parent(controlColumn);
  makeButton(cameraControls, '←', 'pa-button', function() { movePhase(-1, 0); });
  makeButton(cameraControls, '→', 'pa-button', function() { movePhase(1, 0); });
  makeButton(cameraControls, '↑', 'pa-button', function() { movePhase(0, 1); });
  makeButton(cameraControls, '↓', 'pa-button', function() { movePhase(0, -1); });
  makeButton(cameraControls, 'Centralizar', 'pa-button', centerPhase);

  const utility = createDiv();
  utility.addClass('pa-button-row');
  utility.parent(controlColumn);
  makeButton(utility, 'Restaurar configuração inicial', 'pa-button pa-wide', restoreDefaults);
  makeButton(utility, 'Exportar visualização PNG', 'pa-button pa-wide', exportPNG);

  const note = createDiv('Zoom e deslocamento alteram apenas a janela do gráfico de fase. Os parâmetros físicos permanecem fixos.');
  note.addClass('pa-note');
  note.parent(controlColumn);

  information = createDiv();
  information.addClass('pa-information');
  information.parent(root);

  const results = infoCard(information, 'Parâmetros e resultados');
  modeOutput = createP('').parent(results);
  timeOutput = createP('').parent(results);
  stateOutput = createP('').parent(results);
  energyOutput = createP('').parent(results);

  const model = infoCard(information, 'Modelo matemático');
  createP('O ângulo u é medido a partir da vertical para baixo. O sistema é du/dt = ω e dω/dt = −k₁ω − (g/ℓ) sen(u). O termo sen(u) mantém o modelo não linear, sem aproximação de pequenos ângulos.').parent(model);
  createP('Energia específica: e = ½ℓ²ω² + gℓ[1 − cos(u)]. Sua taxa de variação é de/dt = −k₁ℓ²ω²; portanto, o amortecimento dissipa energia durante o movimento.').parent(model);
  createP('Para pequenas oscilações, ζ = k₁/[2√(g/ℓ)] ≈ 0,0565 < 1, caracterizando o regime subcrítico linearizado.').parent(model);

  const instructions = infoCard(information, 'Como usar e investigar');
  createP('No modo individual, escolha u₀ de 0° a 70°, em passos de 5°. No modo família, escolha uma das 11 trajetórias com u₀ entre 15° e 165°, em passos de 15°. Os gráficos temporais, a energia e o pêndulo sincronizam com a trajetória selecionada.').parent(instructions);
  createP('Investigue: como varia a energia ao longo do tempo? Onde ω muda de sinal? Como o amortecimento altera os pontos de retorno e a espiral no espaço de fase? Compare os tempos de amortecimento para amplitudes iniciais diferentes.').parent(instructions);
  familyLegend = createDiv();
  familyLegend.addClass('pa-legend');
  familyLegend.parent(instructions);
  fillFamilyLegend();

  const method = createP('Método numérico: RK4 de passo fixo, com oito subpassos por amostra. O notebook usa DOP853 na exploração individual e RK45 no bloco da família; diferenças numéricas pequenas são esperadas.');
  method.addClass('pa-footnote');
  method.parent(information);
  const run = createP('Execução: no editor p5.js, substitua o conteúdo de sketch.js por este arquivo e pressione Reproduzir. Nenhuma biblioteca externa é necessária.');
  run.addClass('pa-footnote');
  run.parent(information);
}

function addStyles() {
  if (document.getElementById('pa-styles')) return;
  const style = document.createElement('style');
  style.id = 'pa-styles';
  style.textContent = [
    'html,body{margin:0;padding:0;background:#070a0e;color:#e8eef5;font-family:Arial,Helvetica,sans-serif}',
    '#pendulum-app{max-width:1580px;margin:0 auto;padding:18px;box-sizing:border-box}',
    '.pa-header{padding:4px 2px 14px}.pa-header h1{margin:0 0 8px;font-size:clamp(1.45rem,2.5vw,2.1rem);color:#f4f7fa}',
    '.pa-header p{max-width:950px;margin:0;color:#b5c2ce;line-height:1.55}',
    '.pa-workspace{display:flex;align-items:flex-start;gap:16px}',
    '.pa-view-column{flex:1 1 780px;min-width:0;background:#0d131a;border:1px solid #253443;border-radius:12px;overflow:hidden}',
    '.pa-canvas{display:block;width:100%!important;height:auto!important}',
    '.pa-controls{flex:0 0 310px;box-sizing:border-box;padding:17px;border:1px solid #253443;border-radius:12px;background:#0d131a}',
    '.pa-controls h2,.pa-info-card h2{margin:0 0 10px;color:#d7e8f6;font-size:1.13rem}',
    '.pa-controls p,.pa-info-card p{font-size:.94rem;line-height:1.52;color:#c1ccd7}',
    '.pa-control{display:block;margin:12px 0 4px;color:#d7e1eb;font-weight:600;font-size:.93rem}',
    '.pa-control select,.pa-control input[type=range]{display:block;width:100%;margin-top:7px}',
    '.pa-control select{padding:8px;border:1px solid #455768;border-radius:6px;background:#101923;color:#ecf2f7;font-size:.95rem}',
    '.pa-control input[type=range]{accent-color:#4d9ddd}',
    '.pa-value{text-align:right;color:#92caf2;font-weight:700}',
    '.pa-control-group{padding:9px 10px;margin:8px 0;background:#141e28;border-radius:8px}',
    '.pa-button-row{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}',
    '.pa-button{border:1px solid #46596a;border-radius:7px;padding:9px 11px;background:#18232d;color:#e4edf5;font-weight:600;cursor:pointer;font-size:.9rem}',
    '.pa-button:hover{background:#263949}.pa-button:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid #64b5ed;outline-offset:2px}',
    '.pa-primary{background:#236d9f;border-color:#236d9f;color:#fff}.pa-primary:hover{background:#2a7eb4}',
    '.pa-wide{flex:1 1 100%}.pa-camera .pa-button{flex:1 1 38px;padding:8px}',
    '.pa-note{padding:10px;border-left:4px solid #4f99c2;background:#13232f;border-radius:4px;line-height:1.45;font-size:.88rem;color:#d0dce6}',
    '.pa-information{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:16px}',
    '.pa-info-card{min-width:0;padding:16px;border:1px solid #253443;border-radius:10px;background:#0d131a}',
    '.pa-info-card p{margin:7px 0}.pa-footnote{grid-column:1/-1;margin:0 2px 4px;color:#a9b7c5;font-size:.88rem;line-height:1.45}',
    '.pa-legend{display:none;margin-top:10px;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px 8px}',
    '.pa-legend-item{font-size:.8rem;color:#c4d0dc;white-space:nowrap}.pa-swatch{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:5px;vertical-align:middle}',
    '@media(max-width:1050px){.pa-workspace{flex-direction:column}.pa-view-column,.pa-controls{width:100%;flex:auto}.pa-information{grid-template-columns:1fr 1fr}}',
    '@media(max-width:620px){#pendulum-app{padding:10px}.pa-controls{padding:14px}.pa-information{grid-template-columns:1fr}.pa-legend{grid-template-columns:repeat(3,minmax(0,1fr))}}'
  ].join('\n');
  document.head.appendChild(style);
}

function addControl(parent, textLabel, control) {
  const label = createElement('label', textLabel);
  label.addClass('pa-control');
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
  const card = createDiv();
  card.addClass('pa-info-card');
  card.parent(parent);
  createElement('h2', title).parent(card);
  return card;
}

function fillFamilyLegend() {
  const html = FAMILY_ANGLES.map(function(angle, i) {
    return '<span class="pa-legend-item"><i class="pa-swatch" style="background:' +
      FAMILY_COLORS[i] + '"></i>' + angle + '°</span>';
  }).join('');
  familyLegend.html('<strong>Condições iniciais da família:</strong><div class="pa-legend-grid">' + html + '</div>');
  const grid = familyLegend.elt.querySelector('.pa-legend-grid');
  grid.style.display = 'grid';
  grid.style.gridTemplateColumns = 'repeat(4,minmax(0,1fr))';
  grid.style.gap = '5px 8px';
}

// ---------------------------------------------------------------------------
// 3. Modelo matemático e integração numérica RK4
// ---------------------------------------------------------------------------
function derivative(u, omega) {
  return [omega, -K1 * omega - (G / LENGTH) * Math.sin(u)];
}

function rk4Step(u, omega, h) {
  const a = derivative(u, omega);
  const b = derivative(u + h * a[0] / 2, omega + h * a[1] / 2);
  const c = derivative(u + h * b[0] / 2, omega + h * b[1] / 2);
  const d = derivative(u + h * c[0], omega + h * c[1]);
  return [
    u + h * (a[0] + 2 * b[0] + 2 * c[0] + d[0]) / 6,
    omega + h * (a[1] + 2 * b[1] + 2 * c[1] + d[1]) / 6
  ];
}

function specificEnergy(u, omega) {
  return 0.5 * LENGTH * LENGTH * omega * omega +
    G * LENGTH * (1 - Math.cos(u));
}

function calculateTrajectory(angleDegrees, duration, sampleCount) {
  const t = new Array(sampleCount);
  const u = new Array(sampleCount);
  const omega = new Array(sampleCount);
  const energy = new Array(sampleCount);
  let angle = angleDegrees * Math.PI / 180;
  let velocity = OMEGA0;
  const outputStep = duration / (sampleCount - 1);
  const internalStep = outputStep / RK4_SUBSTEPS;

  t[0] = 0;
  u[0] = angle;
  omega[0] = velocity;
  energy[0] = specificEnergy(angle, velocity);

  for (let i = 1; i < sampleCount; i++) {
    for (let sub = 0; sub < RK4_SUBSTEPS; sub++) {
      const state = rk4Step(angle, velocity, internalStep);
      angle = state[0];
      velocity = state[1];
    }
    t[i] = i * outputStep;
    u[i] = angle;
    omega[i] = velocity;
    energy[i] = specificEnergy(angle, velocity);
  }
  return { angleDegrees, duration, t, u, omega, energy };
}

function buildFamilyTrajectories() {
  familyTrajectories = FAMILY_ANGLES.map(function(angle) {
    return calculateTrajectory(angle, FAMILY_DURATION, FAMILY_SAMPLES);
  });
}

// ---------------------------------------------------------------------------
// 4. Modos, leitura do estado e animação
// ---------------------------------------------------------------------------
function updateMode() {
  mode = modeControl.value() === 'family' ? 'family' : 'single';
  singleGroup.elt.style.display = mode === 'single' ? 'block' : 'none';
  familyGroup.elt.style.display = mode === 'family' ? 'block' : 'none';
  familyLegend.elt.style.display = mode === 'family' ? 'block' : 'none';

  if (mode === 'single') {
    selectedAngle = boundedNumber(Number(singleAngleControl.value()), 0, 70);
    singleTrajectory = calculateTrajectory(selectedAngle, SINGLE_DURATION, SINGLE_SAMPLES);
  } else {
    selectedAngle = Number(familyAngleControl.value());
  }
  selectActiveTrajectory();
  restart();
}

function selectActiveTrajectory() {
  if (mode === 'single') {
    if (!singleTrajectory || singleTrajectory.angleDegrees !== selectedAngle) {
      singleTrajectory = calculateTrajectory(selectedAngle, SINGLE_DURATION, SINGLE_SAMPLES);
    }
    activeTrajectory = singleTrajectory;
  } else {
    activeTrajectory = familyTrajectories.find(function(item) {
      return item.angleDegrees === selectedAngle;
    }) || familyTrajectories[0];
  }
}

function play() {
  if (!activeTrajectory) return;
  if (simulationTime >= activeTrajectory.duration) simulationTime = 0;
  playing = true;
}

function pause() {
  playing = false;
}

function restart() {
  playing = false;
  simulationTime = 0;
  updateReadouts();
}

function updateClock() {
  if (!playing || !activeTrajectory) return;
  simulationTime += Math.min(deltaTime, 100) / 1000 * playbackSpeed;
  if (simulationTime >= activeTrajectory.duration) {
    simulationTime = activeTrajectory.duration;
    playing = false;
  }
}

function stateAt(trajectory, time) {
  const fraction = boundedNumber(time / trajectory.duration, 0, 1);
  const location = fraction * (trajectory.t.length - 1);
  const i = Math.min(Math.floor(location), trajectory.t.length - 2);
  const f = location - i;
  return {
    u: lerp(trajectory.u[i], trajectory.u[i + 1], f),
    omega: lerp(trajectory.omega[i], trajectory.omega[i + 1], f),
    energy: lerp(trajectory.energy[i], trajectory.energy[i + 1], f)
  };
}

function restoreDefaults() {
  modeControl.selected('single');
  singleAngleControl.value(70);
  familyAngleControl.selected('15');
  speedControl.value(20);
  zoomControl.value(20);
  playbackSpeed = 1;
  phaseZoom = 1;
  phasePanX = 0;
  phasePanY = 0;
  speedOutput.html('1,00×');
  zoomOutput.html('1,00×');
  updateMode();
}

function exportPNG() {
  saveCanvas('pendulo-amortecido-subcritico-amplitudes-arbitrarias', 'png');
}

function downloadSketchFile() {
  const link = document.createElement('a');
  link.href = 'sketch.js';
  link.download = 'sketch.js';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

// A câmera do espaço de fase altera somente sua janela gráfica.
function phaseBaseX() {
  return mode === 'family'
    ? Math.PI * 1.08
    : Math.max(0.35, Math.abs(selectedAngle * Math.PI / 180) * 1.18);
}

function phaseBaseY() {
  let maximum = 0;
  const trajectories = mode === 'family' ? familyTrajectories : [activeTrajectory];
  trajectories.forEach(function(tr) {
    if (!tr) return;
    tr.omega.forEach(function(value) { maximum = Math.max(maximum, Math.abs(value)); });
  });
  return Math.max(0.8, maximum * 1.12);
}

function movePhase(dx, dy) {
  phasePanX += dx * phaseBaseX() / phaseZoom * 0.12;
  phasePanY += dy * phaseBaseY() / phaseZoom * 0.12;
}

function centerPhase() {
  phasePanX = 0;
  phasePanY = 0;
  phaseZoom = 1;
  zoomControl.value(20);
  zoomOutput.html('1,00×');
}

// ---------------------------------------------------------------------------
// 5. Layout responsivo e transformação entre coordenadas
// ---------------------------------------------------------------------------
function resizeExplorer() {
  if (!viewColumn || !viewColumn.elt) return;
  const w = Math.max(320, Math.floor(viewColumn.elt.clientWidth));
  const mobile = w < 760;
  const graphH = mobile ? 220 : 220;
  const top = 320;
  const gap = 12;
  const h = mobile ? top + 4 * (graphH + gap) + 8 : top + 2 * (graphH + gap) + 8;
  if (width !== w || height !== h) resizeCanvas(w, h);
  canvasLayout = { mobile, sceneH: 304, graphTop: top, graphH, gap };
}

function windowResized() {
  resizeExplorer();
}

function draw() {
  updateClock();
  background('#070a0e');
  if (!activeTrajectory) return;
  const state = stateAt(activeTrajectory, simulationTime);
  drawPendulum(state);
  drawGraphs(state);
  if (frameCount % 6 === 0) updateReadouts(state);
}

function drawPendulum(state) {
  const pivotX = width / 2;
  const pivotY = 82;
  const radius = Math.min(145, width * 0.22);
  const bobX = pivotX + radius * Math.sin(state.u);
  const bobY = pivotY + radius * Math.cos(state.u);
  const initial = selectedAngle * Math.PI / 180;

  push();
  noStroke();
  fill('#e4edf5');
  textAlign(LEFT, TOP);
  textSize(15);
  text('Pêndulo e gráficos sincronizados', 16, 12);
  fill('#acbbc9');
  textSize(12);
  text('u₀ = ' + selectedAngle + '°   ω₀ = 0 rad/s   k₁ = 0,5 s⁻¹', 16, 34);

  // Arco de oscilação previsto pela trajetória amortecida selecionada.
  noFill();
  stroke('#344656');
  strokeWeight(1.3);
  beginShape();
  for (let i = 0; i <= 100; i++) {
    const a = map(i, 0, 100, -Math.abs(initial), Math.abs(initial));
    vertex(pivotX + radius * Math.sin(a), pivotY + radius * Math.cos(a));
  }
  endShape();

  stroke('#718293');
  strokeWeight(1);
  drawingContext.setLineDash([4, 5]);
  line(pivotX, pivotY - 10, pivotX, pivotY + radius + 20);
  drawingContext.setLineDash([]);

  stroke('#b4c1cd');
  strokeWeight(5);
  line(pivotX, pivotY, bobX, bobY);
  noStroke();
  fill('#e1eaf2');
  circle(pivotX, pivotY, 13);
  fill('#ed604f');
  stroke('#ffb1a3');
  strokeWeight(1.5);
  circle(bobX, bobY, 25);

  noStroke();
  fill('#a8d8ff');
  textAlign(LEFT, CENTER);
  text('u = ' + (state.u * 180 / Math.PI).toFixed(1) + '°', pivotX + 45, pivotY + 40);
  textAlign(LEFT, TOP);
  fill('#aebdca');
  textSize(11);
  text('ℓ físico = ' + LENGTH.toFixed(2) + ' m; ℓ desenhado = ' + radius.toFixed(0) + ' px', 16, 275);
  text('A animação termina no horizonte temporal do modo selecionado.', 16, 292);
  pop();
}

function drawGraphs(state) {
  const margin = 12;
  const gap = canvasLayout.gap;
  const boxes = [];
  if (canvasLayout.mobile) {
    const w = width - 2 * margin;
    for (let i = 0; i < 4; i++) {
      boxes.push({ x: margin, y: canvasLayout.graphTop + i * (canvasLayout.graphH + gap), w, h: canvasLayout.graphH });
    }
  } else {
    const w = (width - 2 * margin - gap) / 2;
    const h = canvasLayout.graphH;
    boxes.push({ x: margin, y: canvasLayout.graphTop, w, h });
    boxes.push({ x: margin + w + gap, y: canvasLayout.graphTop, w, h });
    boxes.push({ x: margin, y: canvasLayout.graphTop + h + gap, w, h });
    boxes.push({ x: margin + w + gap, y: canvasLayout.graphTop + h + gap, w, h });
  }

  const tr = activeTrajectory;
  const tMax = tr.duration;
  const maxU = mode === 'family' ? Math.PI * 1.08 : Math.max(0.35, Math.abs(selectedAngle * Math.PI / 180) * 1.18);
  const maxW = phaseBaseY();
  const maxE = Math.max(0.1, tr.energy[0] * 1.08);
  const vertical = 2 * Math.PI * Math.round(tr.u[tr.u.length - 1] / (2 * Math.PI));

  drawPlot(boxes[0], 'Ângulo em função do tempo', 'Tempo t (s)', 'Ângulo u (rad)',
    0, tMax, -maxU, maxU, [plotSeries(tr, '#3c83e0')], 't', 'u', state,
    { x: simulationTime, y: state.u, horizontal: vertical });

  drawPlot(boxes[1], 'Velocidade angular', 'Tempo t (s)', 'ω (rad/s)',
    0, tMax, -maxW, maxW, [plotSeries(tr, '#33b4a0')], 't', 'omega', state,
    { x: simulationTime, y: state.omega, horizontal: 0 });

  drawPlot(boxes[2], 'Energia mecânica específica', 'Tempo t (s)', 'e (J/kg)',
    0, tMax, 0, maxE, [plotSeries(tr, '#e4ad43')], 't', 'energy', state,
    { x: simulationTime, y: state.energy });

  const phaseSeries = mode === 'family'
    ? familyTrajectories.map(function(item, index) {
        return {
          trajectory: item,
          color: FAMILY_COLORS[index],
          highlighted: item.angleDegrees === selectedAngle
        };
      })
    : [plotSeries(tr, '#a77be3')];

  const xHalf = phaseBaseX() / phaseZoom;
  const yHalf = phaseBaseY() / phaseZoom;
  drawPlot(boxes[3], mode === 'family' ? 'Espaço de fase — 11 trajetórias' : 'Espaço de fase',
    'Ângulo u (rad)', 'ω (rad/s)',
    phasePanX - xHalf, phasePanX + xHalf,
    phasePanY - yHalf, phasePanY + yHalf,
    phaseSeries, 'u', 'omega', state,
    { x: state.u, y: state.omega, horizontal: 0, vertical: 0 });
}

function plotSeries(trajectory, color) {
  return { trajectory, color, highlighted: true };
}

function drawPlot(box, title, xLabel, yLabel, xMin, xMax, yMin, yMax, series, xKey, yKey, activeState, reference) {
  const x = box.x, y = box.y, w = box.w, h = box.h;
  const left = w < 300 ? 43 : 52;
  const right = 10, top = 34, bottom = 34;
  const plot = { x: x + left, y: y + top, w: Math.max(60, w - left - right), h: Math.max(70, h - top - bottom) };

  push();
  stroke('#263746');
  strokeWeight(1);
  fill('#0e151d');
  rect(x, y, w, h, 8);
  noStroke();
  fill('#e0e9f1');
  textSize(w < 320 ? 11 : 12);
  textAlign(LEFT, TOP);
  text(title, x + 8, y + 7, w - 16, 25);

  // Grade e marcas numeradas na escala dos dados.
  const divisions = 4;
  textSize(9);
  textAlign(CENTER, TOP);
  fill('#aab9c7');
  for (let i = 0; i <= divisions; i++) {
    const px = plot.x + plot.w * i / divisions;
    const value = lerp(xMin, xMax, i / divisions);
    stroke('#24323e');
    line(px, plot.y, px, plot.y + plot.h);
    noStroke();
    text(tick(value), px, plot.y + plot.h + 4);
  }
  textAlign(RIGHT, CENTER);
  for (let i = 0; i <= divisions; i++) {
    const py = plot.y + plot.h * i / divisions;
    const value = lerp(yMax, yMin, i / divisions);
    stroke('#24323e');
    line(plot.x, py, plot.x + plot.w, py);
    noStroke();
    text(tick(value), plot.x - 5, py);
  }

  // Referências de equilíbrio: vertical no ângulo mais próximo de 2πn e ω=0.
  if (reference && reference.horizontal !== undefined && reference.horizontal >= yMin && reference.horizontal <= yMax) {
    const ry = map(reference.horizontal, yMin, yMax, plot.y + plot.h, plot.y);
    drawingContext.save();
    drawingContext.setLineDash([4, 4]);
    stroke('#758596');
    line(plot.x, ry, plot.x + plot.w, ry);
    drawingContext.restore();
  }
  if (reference && reference.vertical !== undefined && reference.vertical >= xMin && reference.vertical <= xMax) {
    const rx = map(reference.vertical, xMin, xMax, plot.x, plot.x + plot.w);
    drawingContext.save();
    drawingContext.setLineDash([4, 4]);
    stroke('#758596');
    line(rx, plot.y, rx, plot.y + plot.h);
    drawingContext.restore();
  }

  // Recorte evita que zoom e deslocamento desenhem fora do quadro do gráfico.
  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.rect(plot.x, plot.y, plot.w, plot.h);
  drawingContext.clip();
  for (const item of series) {
    const trajectory = item.trajectory;
    const highlighted = item.highlighted !== false;
    noFill();
    stroke(item.color);
    strokeWeight(highlighted ? 2 : 1);
    if (!highlighted) drawingContext.globalAlpha = 0.62;
    beginShape();
    for (let i = 0; i < trajectory.t.length; i++) {
      const xv = xKey === 't' ? trajectory.t[i] : trajectory[xKey][i];
      const yv = trajectory[yKey][i];
      vertex(map(xv, xMin, xMax, plot.x, plot.x + plot.w),
        map(yv, yMin, yMax, plot.y + plot.h, plot.y));
    }
    endShape();
    drawingContext.globalAlpha = 1;

    if (xKey !== 't' && yKey === 'omega') {
      const startX = map(trajectory.u[0], xMin, xMax, plot.x, plot.x + plot.w);
      const startY = map(trajectory.omega[0], yMin, yMax, plot.y + plot.h, plot.y);
      noStroke();
      fill(item.color);
      circle(startX, startY, highlighted ? 6 : 4);
    }
  }

  let markerX, markerY;
  if (xKey === 't') markerX = simulationTime;
  else markerX = activeState.u;
  markerY = yKey === 'u' ? activeState.u : (yKey === 'energy' ? activeState.energy : activeState.omega);
  const mx = map(markerX, xMin, xMax, plot.x, plot.x + plot.w);
  const my = map(markerY, yMin, yMax, plot.y + plot.h, plot.y);
  if (mx >= plot.x && mx <= plot.x + plot.w && my >= plot.y && my <= plot.y + plot.h) {
    noStroke();
    fill('#ff6759');
    circle(mx, my, 8);
  }
  drawingContext.restore();

  fill('#becbd7');
  noStroke();
  textSize(9);
  textAlign(CENTER, TOP);
  text(xLabel, plot.x + plot.w / 2, y + h - 15);
  push();
  translate(x + 11, plot.y + plot.h / 2);
  rotate(-HALF_PI);
  textAlign(CENTER, TOP);
  text(yLabel, 0, 0);
  pop();
  pop();
}

function tick(value) {
  if (Math.abs(value) < 1e-8) return '0';
  return Number(value.toFixed(2)).toString();
}

// ---------------------------------------------------------------------------
// 6. Resultados, validação de entradas e utilidades
// ---------------------------------------------------------------------------
function updateReadouts(state) {
  if (!activeTrajectory || !modeOutput) return;
  const current = state || stateAt(activeTrajectory, simulationTime);
  const initialEnergy = activeTrajectory.energy[0];
  const finalEnergy = activeTrajectory.energy[activeTrajectory.energy.length - 1];
  const title = mode === 'single'
    ? 'Modo individual; 1200 amostras em 5π s.'
    : 'Modo família; 11 trajetórias de 1500 amostras em 10π s.';
  modeOutput.html('<strong>' + title + ' u₀ selecionado = ' + selectedAngle + '°.</strong>');
  timeOutput.html('<strong>Tempo:</strong> ' + simulationTime.toFixed(3) + ' s / ' + activeTrajectory.duration.toFixed(3) + ' s');
  stateOutput.html('<strong>Estado:</strong> u = ' + (current.u * 180 / Math.PI).toFixed(2) + '° (' + current.u.toFixed(4) + ' rad); ω = ' + current.omega.toFixed(4) + ' rad/s');
  energyOutput.html('<strong>Energia específica:</strong> inicial ' + initialEnergy.toFixed(6) + '; atual ' + current.energy.toFixed(6) + '; final ' + finalEnergy.toFixed(6) + ' J/kg.');
}

function boundedNumber(value, minValue, maxValue) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(minValue, Math.min(maxValue, number)) : minValue;
}

function formatDecimal(value, places) {
  return Number(value).toFixed(places).replace('.', ',');
}
