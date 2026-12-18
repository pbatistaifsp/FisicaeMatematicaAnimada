/*
  Projéteis — arrasto quadrático | sketch p5.js completo
  Modelo de origem: m dv/dt = -B |v| v - m g y_hat.
  B é o coeficiente de arrasto total, controlado diretamente em kg/m.
  B = 0 usa as equações analíticas do lançamento sem arrasto.
  B > 0 usa RK4 com passo fixo de 0,005 s e encerra no impacto.
*/

// -----------------------------------------------------------------------------
// Constantes do modelo e estado da aplicação
// -----------------------------------------------------------------------------
const GRAVITY = 9.8;          // m/s²
const MASS = 17.6;             // kg (fixa, como na construção de origem)
const INTEGRATION_DT = 0.005;  // s
const MAX_FLIGHT_TIME = 10;    // s; limite de segurança para a integração
const DRAG_STEP = 0.05;        // kg/m
const SPEED_STEP = 0.2;        // fator de reprodução
const CANVAS_BG = '#080d13';
const COLOR = {
  panel: '#111a23', border: '#2d3b49', grid: '#2a3743', axis: '#9eabb8',
  text: '#edf3f8', muted: '#a9b6c3', drag: '#45a5ff', vacuum: '#f2c94c',
  marker: '#f16d5c', zero: '#637281'
};

let canvasRenderer;
let visualWidth = 900;
let visualHeight = 430;
let v0 = 20;
let launchAngleDeg = 45;
let dragB = 0.10;
let playbackSpeed = 0.6;
let simulationTime = 0;
let isPlaying = false;
let lastFrameMs = 0;
let dragFlight = [];
let vacuumFlight = [];
let dragImpactTime = 0;
let vacuumImpactTime = 0;
let dragRange = 0;
let vacuumRange = 0;
let dragMaxHeight = 0;
let vacuumMaxHeight = 0;
let dragRangeMax = 1;
let heightMax = 1;
let ui = {};

// -----------------------------------------------------------------------------
// Vetores de estado e equações diferenciais
// state = [x, y, vx, vy], com y positivo para cima.
// -----------------------------------------------------------------------------
function initialState() {
  const angle = radians(launchAngleDeg);
  return [0, 0, v0 * cos(angle), v0 * sin(angle)];
}

function acceleration(state, B) {
  const vx = state[2];
  const vy = state[3];
  const speed = Math.sqrt(vx * vx + vy * vy);
  const factor = B / MASS;
  return [-factor * speed * vx, -GRAVITY - factor * speed * vy];
}

function derivative(state, B) {
  const acc = acceleration(state, B);
  return [state[2], state[3], acc[0], acc[1]];
}

function addScaled(base, delta, scale) {
  return base.map((value, index) => value + delta[index] * scale);
}

function rk4Step(state, dt, B) {
  const k1 = derivative(state, B);
  const k2 = derivative(addScaled(state, k1, dt / 2), B);
  const k3 = derivative(addScaled(state, k2, dt / 2), B);
  const k4 = derivative(addScaled(state, k3, dt), B);
  return state.map((value, index) => value + dt * (
    k1[index] + 2 * k2[index] + 2 * k3[index] + k4[index]
  ) / 6);
}

// Solução exata quando B = 0: útil como referência para comparar o arrasto.
function buildVacuumFlight() {
  const state0 = initialState();
  const vx0 = state0[2];
  const vy0 = state0[3];
  const impact = 2 * vy0 / GRAVITY;
  const points = [];
  const count = Math.floor(impact / INTEGRATION_DT);
  for (let i = 0; i <= count; i++) {
    const t = i * INTEGRATION_DT;
    points.push({
      t,
      x: vx0 * t,
      y: Math.max(0, vy0 * t - 0.5 * GRAVITY * t * t),
      vx: vx0,
      vy: vy0 - GRAVITY * t
    });
  }
  if (!points.length || points[points.length - 1].t < impact) {
    points.push({ t: impact, x: vx0 * impact, y: 0, vx: vx0, vy: -vy0 });
  } else {
    points[points.length - 1] = { t: impact, x: vx0 * impact, y: 0, vx: vx0, vy: -vy0 };
  }
  return points;
}

// RK4 para B > 0. O último estado é interpolado até y = 0 para representar
// o evento de impacto no instante correspondente, e não após atravessar o solo.
function buildDragFlight(B) {
  if (B <= 0) return buildVacuumFlight();
  const points = [{ t: 0, x: 0, y: 0, vx: initialState()[2], vy: initialState()[3] }];
  let state = initialState();
  let time = 0;
  let steps = 0;
  while (time < MAX_FLIGHT_TIME && steps < Math.ceil(MAX_FLIGHT_TIME / INTEGRATION_DT)) {
    const next = rk4Step(state, INTEGRATION_DT, B);
    const nextTime = time + INTEGRATION_DT;
    if (![...next, nextTime].every(Number.isFinite)) break;
    if (next[1] <= 0 && nextTime > 0) {
      const fraction = state[1] / (state[1] - next[1]);
      const impact = state.map((value, index) => value + (next[index] - value) * fraction);
      const impactTime = time + INTEGRATION_DT * fraction;
      impact[1] = 0;
      points.push({ t: impactTime, x: impact[0], y: 0, vx: impact[2], vy: impact[3] });
      return points;
    }
    time = nextTime;
    state = next;
    points.push({ t: time, x: state[0], y: state[1], vx: state[2], vy: state[3] });
    steps++;
  }
  // Fallback finito caso um evento não seja encontrado dentro do limite.
  return points;
}

function maximumOf(points, key) {
  let maximum = 0;
  for (const point of points) maximum = Math.max(maximum, point[key]);
  return maximum;
}

function interpolateState(points, time) {
  if (!points.length) return { t: 0, x: 0, y: 0, vx: 0, vy: 0 };
  if (time <= points[0].t) return points[0];
  const final = points[points.length - 1];
  if (time >= final.t) return final;
  let low = 0;
  let high = points.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (points[middle].t < time) low = middle;
    else high = middle;
  }
  const a = points[low];
  const b = points[high];
  const f = (time - a.t) / (b.t - a.t);
  return {
    t: time,
    x: a.x + f * (b.x - a.x),
    y: Math.max(0, a.y + f * (b.y - a.y)),
    vx: a.vx + f * (b.vx - a.vx),
    vy: a.vy + f * (b.vy - a.vy)
  };
}

// -----------------------------------------------------------------------------
// Parâmetros da interface e atualização de resultados
// -----------------------------------------------------------------------------
function readNumber(id, fallback, min, max) {
  const element = document.getElementById(id);
  const parsed = Number(element && element.value);
  return Number.isFinite(parsed) ? constrain(parsed, min, max) : fallback;
}

function formatNumber(value, digits = 2) {
  if (!Number.isFinite(value)) return '—';
  return value.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

function updateReadouts() {
  if (!ui.v0Value) return;
  ui.v0Value.textContent = `${formatNumber(v0, 0)} m/s`;
  ui.angleValue.textContent = `${formatNumber(launchAngleDeg, 0)}°`;
  ui.dragValue.textContent = `${formatNumber(dragB, 2)} kg/m`;
  ui.speedValue.textContent = `${formatNumber(playbackSpeed, 1)}×`;
  ui.time.max = '1000';
  ui.time.value = String(Math.round(1000 * simulationTime / Math.max(dragImpactTime, 1e-12)));
  ui.timeValue.textContent = `${formatNumber(simulationTime, 2)} s`;
  ui.instantReadout.textContent = `t = ${formatNumber(simulationTime, 2)} s · x = ${formatNumber(interpolateState(dragFlight, simulationTime).x, 2)} m · y = ${formatNumber(interpolateState(dragFlight, simulationTime).y, 2)} m`;
  ui.rangeDrag.textContent = `${formatNumber(dragRange)} m`;
  ui.heightDrag.textContent = `${formatNumber(dragMaxHeight)} m`;
  ui.rangeVacuum.textContent = `${formatNumber(vacuumRange)} m`;
  ui.heightVacuum.textContent = `${formatNumber(vacuumMaxHeight)} m`;
  ui.flightTime.textContent = `${formatNumber(dragImpactTime)} s`;
}

function recalculateModel(resetClock = true) {
  v0 = readNumber('v0', 20, 10, 30);
  launchAngleDeg = readNumber('angle', 45, 40, 50);
  dragB = readNumber('drag', 2, 0, 10) * DRAG_STEP;
  playbackSpeed = readNumber('speed', 3, 1, 5) * SPEED_STEP;
  dragFlight = buildDragFlight(dragB);
  vacuumFlight = buildVacuumFlight();
  dragImpactTime = dragFlight[dragFlight.length - 1].t;
  vacuumImpactTime = vacuumFlight[vacuumFlight.length - 1].t;
  dragRange = dragFlight[dragFlight.length - 1].x;
  vacuumRange = vacuumFlight[vacuumFlight.length - 1].x;
  dragMaxHeight = maximumOf(dragFlight, 'y');
  vacuumMaxHeight = maximumOf(vacuumFlight, 'y');
  dragRangeMax = Math.max(dragRange, vacuumRange, 1);
  heightMax = Math.max(dragMaxHeight, vacuumMaxHeight, 1);
  if (resetClock) {
    simulationTime = 0;
    isPlaying = false;
  } else {
    simulationTime = constrain(simulationTime, 0, dragImpactTime);
  }
  updateReadouts();
  if (ui.status) ui.status.textContent = dragB === 0
    ? 'B = 0: as duas curvas coincidem com a solução analítica sem arrasto.'
    : 'Trajetórias recalculadas; a curva azul usa integração RK4.';
}

function attachControls() {
  ui.v0Value = document.getElementById('v0-value');
  ui.angleValue = document.getElementById('angle-value');
  ui.dragValue = document.getElementById('drag-value');
  ui.speedValue = document.getElementById('speed-value');
  ui.time = document.getElementById('time');
  ui.timeValue = document.getElementById('time-value');
  ui.instantReadout = document.getElementById('instant-readout');
  ui.rangeDrag = document.getElementById('range-drag');
  ui.heightDrag = document.getElementById('height-drag');
  ui.rangeVacuum = document.getElementById('range-vacuum');
  ui.heightVacuum = document.getElementById('height-vacuum');
  ui.flightTime = document.getElementById('flight-time');
  ui.status = document.getElementById('status');

  ['v0', 'angle', 'drag'].forEach(id => {
    document.getElementById(id).addEventListener('input', () => recalculateModel(true));
  });
  document.getElementById('speed').addEventListener('input', () => {
    playbackSpeed = readNumber('speed', 3, 1, 5) * SPEED_STEP;
    updateReadouts();
  });
  ui.time.addEventListener('input', () => {
    isPlaying = false;
    const fraction = Number(ui.time.value) / 1000;
    simulationTime = constrain(fraction * dragImpactTime, 0, dragImpactTime);
    updateReadouts();
  });
  document.getElementById('play').addEventListener('click', () => {
    if (simulationTime >= dragImpactTime) simulationTime = 0;
    isPlaying = true;
    lastFrameMs = millis();
    ui.status.textContent = 'Reprodução em andamento.';
  });
  document.getElementById('pause').addEventListener('click', () => {
    isPlaying = false;
    ui.status.textContent = 'Animação pausada.';
  });
  document.getElementById('restart').addEventListener('click', () => {
    simulationTime = 0;
    isPlaying = false;
    updateReadouts();
    ui.status.textContent = 'Animação reiniciada em t = 0.';
  });
  document.getElementById('restore').addEventListener('click', () => {
    document.getElementById('v0').value = '20';
    document.getElementById('angle').value = '45';
    document.getElementById('drag').value = '2';
    document.getElementById('speed').value = '3';
    recalculateModel(true);
    ui.status.textContent = 'Configuração inicial restaurada.';
  });
  document.getElementById('export').addEventListener('click', () => saveCanvas(canvasRenderer, 'projetil-arrasto-quadratico', 'png'));
}

// -----------------------------------------------------------------------------
// Dimensões responsivas e transformação modelo → tela
// -----------------------------------------------------------------------------
function resizeExplorer() {
  if (!canvasRenderer) return;
  const holder = document.getElementById('canvas-holder');
  const measured = holder ? holder.clientWidth : 900;
  visualWidth = Math.max(300, measured || 900);
  visualHeight = visualWidth < 700
    ? Math.max(690, Math.round(visualWidth * 1.18))
    : Math.max(350, Math.round(visualWidth * 0.47));
  resizeCanvas(visualWidth, visualHeight);
}

function mapX(value, min, max, left, right) {
  const span = Math.max(max - min, 1e-9);
  return left + (value - min) / span * (right - left);
}
function mapY(value, min, max, top, bottom) {
  const span = Math.max(max - min, 1e-9);
  return bottom - (value - min) / span * (bottom - top);
}

function chartPanel(panelRect, title, xLabel, yLabel, type) {
  const { x, y, w, h } = panelRect;
  push();
  noStroke();
  fill(COLOR.panel);
  rect(x, y, w, h, 10);
  stroke(COLOR.border);
  noFill();
  rect(x + 0.5, y + 0.5, w - 1, h - 1, 10);
  noStroke();
  fill(COLOR.text);
  textAlign(LEFT, TOP);
  textSize(w < 300 ? 12 : 14);
  text(title, x + 10, y + 9);

  const marginLeft = w < 300 ? 39 : 47;
  const marginRight = 12;
  const marginTop = 37;
  const marginBottom = 43;
  const plot = { left: x + marginLeft, right: x + w - marginRight, top: y + marginTop, bottom: y + h - marginBottom };
  const isTime = type === 'xt' || type === 'yt';
  const xMax = isTime ? Math.max(dragImpactTime, 0.1) : Math.max(dragRangeMax, 1);
  const yMax = type === 'xt' ? Math.max(dragRangeMax, 1) : type === 'yt' ? Math.max(heightMax, 1) : Math.max(heightMax, 1);
  const divisions = 4;
  const smallText = w < 300 ? 9 : 10;

  stroke(COLOR.grid);
  strokeWeight(1);
  for (let i = 0; i <= divisions; i++) {
    const px = lerp(plot.left, plot.right, i / divisions);
    const py = lerp(plot.top, plot.bottom, i / divisions);
    line(px, plot.top, px, plot.bottom);
    line(plot.left, py, plot.right, py);
  }
  // Os eixos coincidem com zero no limite inferior/esquerdo das grandezas exibidas.
  stroke(COLOR.axis);
  line(plot.left, plot.bottom, plot.right, plot.bottom);
  line(plot.left, plot.top, plot.left, plot.bottom);

  noStroke();
  fill(COLOR.muted);
  textSize(smallText);
  textAlign(CENTER, TOP);
  for (let i = 0; i <= divisions; i++) {
    const value = xMax * i / divisions;
    const px = lerp(plot.left, plot.right, i / divisions);
    text(formatNumber(value, xMax < 10 ? 1 : 0), px, plot.bottom + 4);
  }
  textAlign(RIGHT, CENTER);
  for (let i = 0; i <= divisions; i++) {
    const value = yMax * i / divisions;
    const py = lerp(plot.bottom, plot.top, i / divisions);
    text(formatNumber(value, yMax < 10 ? 1 : 0), plot.left - 5, py);
  }
  textAlign(CENTER, BOTTOM);
  textSize(smallText + 1);
  text(xLabel, (plot.left + plot.right) / 2, y + h - 4);
  push();
  translate(x + 12, (plot.top + plot.bottom) / 2);
  rotate(-HALF_PI);
  textAlign(CENTER, TOP);
  text(yLabel, 0, 0);
  pop();

  const project = point => {
    const xValue = isTime ? point.t : point.x;
    const yValue = type === 'xt' ? point.x : point.y;
    return [mapX(xValue, 0, xMax, plot.left, plot.right), mapY(yValue, 0, yMax, plot.top, plot.bottom)];
  };
  drawCurve(dragFlight, project, COLOR.drag, dragImpactTime, type, xMax);
  drawCurve(vacuumFlight, project, COLOR.vacuum, dragImpactTime, type, xMax);

  // A linha de instante nos gráficos temporais mantém x(t) e y(t) sincronizados.
  const currentTime = Math.min(simulationTime, dragImpactTime);
  if (isTime) {
    const cursorX = mapX(currentTime, 0, xMax, plot.left, plot.right);
    stroke('#dbe6ef77');
    drawingContext.setLineDash([3, 4]);
    line(cursorX, plot.top, cursorX, plot.bottom);
    drawingContext.setLineDash([]);
  }
  drawMarker(interpolateState(dragFlight, currentTime), project, COLOR.drag);
  drawMarker(interpolateState(vacuumFlight, currentTime), project, COLOR.vacuum);
  pop();
}

function drawCurve(points, project, color, impactLimit, type, xMax) {
  if (!points || points.length < 2) return;
  stroke(color);
  strokeWeight(2.1);
  noFill();
  beginShape();
  for (const point of points) {
    if (point.t > impactLimit + 1e-9) break;
    const p = project(point);
    if (Number.isFinite(p[0]) && Number.isFinite(p[1])) vertex(p[0], p[1]);
  }
  endShape();
}

function drawMarker(point, project, color) {
  const p = project(point);
  if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) return;
  noStroke();
  fill(color);
  circle(p[0], p[1], 8);
  stroke(CANVAS_BG);
  strokeWeight(1.2);
  noFill();
  circle(p[0], p[1], 8);
}

// -----------------------------------------------------------------------------
// Reprodução e desenho
// -----------------------------------------------------------------------------
function ensureStandaloneInterface() {
  // A página hospedada já fornece os controles no HTML. Este bloco cria uma
  // versão compacta deles quando o sketch é colado sozinho no editor p5.js.
  if (document.getElementById('v0')) return;
  const style = document.createElement('style');
  style.textContent = `
    html,body{margin:0;background:#080d13;color:#edf3f8;font:15px/1.45 system-ui,sans-serif}
    #standalone-app{padding:12px;max-width:1500px;margin:auto}
    #standalone-app h1{font-size:24px;margin:0 0 4px}
    #standalone-app p{color:#a9b6c3;margin:4px 0 10px}
    #standalone-layout{display:grid;grid-template-columns:minmax(0,2fr) minmax(230px,.8fr);gap:12px;align-items:start}
    #canvas-holder{width:100%;min-width:0}#canvas-holder canvas{display:block;width:100%!important;height:auto!important}
    #standalone-controls{padding:12px;background:#111a23;border:1px solid #2d3b49;border-radius:10px}
    #standalone-controls label{display:block;margin:9px 0;font-size:14px}
    #standalone-controls input[type=range]{display:block;width:100%;accent-color:#39c4ae}
    #standalone-controls button{margin:3px;padding:7px 9px;border:1px solid #415264;border-radius:6px;background:#192532;color:#edf3f8;cursor:pointer}
    #standalone-results{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:10px}
    #standalone-results span{padding:7px;background:#0b1219;border-radius:6px;font-size:13px}
    @media(max-width:760px){#standalone-layout{grid-template-columns:1fr}}
  `;
  document.head.appendChild(style);
  document.body.insertAdjacentHTML('afterbegin', `
    <main id="standalone-app">
      <h1>Projéteis — Arrasto Quadrático</h1>
      <p>Gráficos x(t), y(t) e y(x) sincronizados. m = 17,6 kg; g = 9,8 m/s².</p>
      <div id="standalone-layout">
        <section><p id="instant-readout">t = 0,00 s</p><div id="canvas-holder"></div></section>
        <aside id="standalone-controls">
          <label>Velocidade inicial <b id="v0-value">20 m/s</b><input id="v0" type="range" min="10" max="30" step="5" value="20"></label>
          <label>Ângulo inicial <b id="angle-value">45°</b><input id="angle" type="range" min="40" max="50" step="1" value="45"></label>
          <label>Coeficiente B <b id="drag-value">0,10 kg/m</b><input id="drag" type="range" min="0" max="10" step="1" value="2"></label>
          <label>Velocidade de reprodução <b id="speed-value">0,6×</b><input id="speed" type="range" min="1" max="5" step="1" value="3"></label>
          <label>Instante <b id="time-value">0,00 s</b><input id="time" type="range" min="0" max="1000" step="1" value="0"></label>
          <button id="play" type="button">Reproduzir</button><button id="pause" type="button">Pausar</button><button id="restart" type="button">Reiniciar</button>
          <button id="restore" type="button">Restaurar</button><button id="export" type="button">Exportar PNG</button>
          <p id="status" role="status">Pronto para explorar.</p>
          <div id="standalone-results">
            <span>Alcance com arrasto: <b id="range-drag">—</b></span><span>Altura máxima: <b id="height-drag">—</b></span>
            <span>Alcance sem arrasto: <b id="range-vacuum">—</b></span><span>Altura máxima: <b id="height-vacuum">—</b></span>
            <span>Tempo até o impacto: <b id="flight-time">—</b></span>
          </div>
        </aside>
      </div>
    </main>`);
}

function setup() {
  ensureStandaloneInterface();
  const holder = document.getElementById('canvas-holder');
  canvasRenderer = createCanvas(900, 430);
  canvasRenderer.parent(holder);
  pixelDensity(1);
  attachControls();
  recalculateModel(true);
  resizeExplorer();
  lastFrameMs = millis();
  textFont('system-ui, sans-serif');
}

function draw() {
  background(CANVAS_BG);
  if (isPlaying) {
    const elapsed = Math.min(Math.max((millis() - lastFrameMs) / 1000, 0), 0.05);
    simulationTime += elapsed * playbackSpeed;
    if (simulationTime >= dragImpactTime) {
      simulationTime = dragImpactTime;
      isPlaying = false;
      if (ui.status) ui.status.textContent = 'Impacto: o projétil tocou o solo.';
    }
    updateReadouts();
  }
  lastFrameMs = millis();

  const gap = 9;
  if (visualWidth >= 700) {
    const panelWidth = (visualWidth - gap * 2) / 3;
    const types = [
      ['xt', 'Posição horizontal x(t)', 't (s)', 'x (m)'],
      ['yt', 'Posição vertical y(t)', 't (s)', 'y (m)'],
      ['yx', 'Trajetória y(x)', 'x (m)', 'y (m)']
    ];
    for (let i = 0; i < 3; i++) {
      chartPanel({ x: i * (panelWidth + gap), y: 0, w: panelWidth, h: visualHeight }, types[i][1], types[i][2], types[i][3], types[i][0]);
    }
  } else {
    const panelHeight = (visualHeight - gap * 2) / 3;
    const types = [
      ['xt', 'Posição horizontal x(t)', 't (s)', 'x (m)'],
      ['yt', 'Posição vertical y(t)', 't (s)', 'y (m)'],
      ['yx', 'Trajetória y(x)', 'x (m)', 'y (m)']
    ];
    for (let i = 0; i < 3; i++) {
      chartPanel({ x: 0, y: i * (panelHeight + gap), w: visualWidth, h: panelHeight }, types[i][1], types[i][2], types[i][3], types[i][0]);
    }
  }
}

function windowResized() {
  resizeExplorer();
}
