/*
 Pêndulo Elástico — sketch completo p5.js
 Modelo de origem (notebook):
   θ¨ = −(g/r) sen θ − (2/r) ṙ θ̇
   r¨ = −(k/m)(r − l) + g cos θ + r θ̇²
 Estado: (θ, θ̇, r, ṙ), integrado por RK4 de passo fixo.
 As frequências de pequena oscilação são avaliadas no equilíbrio estático.
 */

// 1. Constantes e estado da aplicação
const PE_G = 9.8;
const PE_M = 10 / 9.8;
const PE_L0 = 1.0;
const PE_DT = 0.004;
const PE_TMAX = 24;
const PE_RMIN = 0.05; // proteção numérica antes da singularidade r = 0
const PE_SAMPLE_EVERY = 2;
const PE_COLORS = { theta: '#5aa8e8', radius: '#5bc0be', phase: '#b38be2', mass: '#f06d6d', grid: '#263541', text: '#c7d1d9', amber: '#f0c674' };

let peParams = { mode: 'resonance', theta0: 10, radius0: 0.91, speed: 0.6 };
let peSamples = [];
let peTime = 0;
let peRunning = false;
let peLastFrame = 0;
let peCanvas;
let peCanvasWidth = 1000;
let peCanvasHeight = 680;
let peControl = {};
let peRadiusPeak = 1;

function setup() {
  const host = document.getElementById('canvas-host');
  peCanvasWidth = Math.max(300, host.clientWidth || 850);
  peCanvasHeight = canvasHeightForWidth(peCanvasWidth);
  peCanvas = createCanvas(peCanvasWidth, peCanvasHeight);
  peCanvas.parent(host);
  pixelDensity(Math.min(window.devicePixelRatio || 1, 2));
  colorMode(RGB, 255, 255, 255, 255);
  textFont('system-ui, sans-serif');
  bindControls();
  recalculateModel(true);
}

function canvasHeightForWidth(w) {
  return w < 620 ? Math.max(940, w * 2.4) : Math.max(700, Math.min(900, w * 0.8));
}

function draw() {
  background('#0b1118');
  const compact = width < 620;
  const margin = compact ? 10 : 16;
  const topH = compact ? Math.max(270, width * 0.65) : Math.max(320, Math.min(440, width * 0.42));
  drawPhysicalAnimation(margin, 8, width - 2 * margin, topH);
  const plotY = topH + 24;
  const gap = compact ? 12 : 12;
  const plotH = compact ? Math.max(190, (height - plotY - margin - 2 * gap) / 3) : height - plotY - margin;
  const plotW = compact ? width - 2 * margin : (width - 2 * margin - 2 * gap) / 3;
  drawTimePlot(margin, plotY, plotW, plotH, 'theta');
  if (compact) {
    drawTimePlot(margin, plotY + plotH + gap, plotW, plotH, 'radius');
    drawPhasePlot(margin, plotY + 2 * (plotH + gap), plotW, plotH);
  } else {
    drawTimePlot(margin + plotW + gap, plotY, plotW, plotH, 'radius');
    drawPhasePlot(margin + 2 * (plotW + gap), plotY, plotW, plotH);
  }
  updateReadouts();
  if (peRunning) advanceSimulation();
}

// 2. Modelo matemático e integração RK4
function currentSpringConstant() { return peParams.mode === 'resonance' ? 3 * PE_M * PE_G / PE_L0 : 40; }

function equilibriumData() {
  const k = currentSpringConstant();
  const req = PE_L0 + PE_M * PE_G / k;
  const wr = Math.sqrt(k / PE_M);
  const wt = Math.sqrt(PE_G / req);
  return { k, req, wr, wt, ratio: wr / wt };
}

// Estado: [theta, angular velocity, r, radial velocity].
function derivatives(s) {
  const [theta, omega, radius, radialVelocity] = s;
  const safeR = Math.max(radius, PE_RMIN);
  const k = currentSpringConstant();
  return [
    omega,
    -(PE_G / safeR) * Math.sin(theta) - (2 * radialVelocity * omega) / safeR,
    radialVelocity,
    -(k / PE_M) * (radius - PE_L0) + PE_G * Math.cos(theta) + radius * omega * omega
  ];
}

function vectorAddScaled(a, b, scale) { return a.map((value, i) => value + scale * b[i]); }

function rk4Step(s, dt) {
  const k1 = derivatives(s);
  const k2 = derivatives(vectorAddScaled(s, k1, dt / 2));
  const k3 = derivatives(vectorAddScaled(s, k2, dt / 2));
  const k4 = derivatives(vectorAddScaled(s, k3, dt));
  return s.map((value, i) => value + (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
}

function recalculateModel(resetTime) {
  let s = [radians(peParams.theta0), 0, peParams.radius0, 0];
  peRadiusPeak = Math.max(PE_L0, s[2]);
  peSamples = [{ t: 0, theta: s[0], omega: s[1], radius: s[2], radialVelocity: s[3] }];
  const steps = Math.floor(PE_TMAX / PE_DT);
  for (let i = 1; i <= steps; i++) {
    s = rk4Step(s, PE_DT);
    const t = i * PE_DT;
    if (!s.every(Number.isFinite)) break;
    peRadiusPeak = Math.max(peRadiusPeak, s[2]);
    if (i % PE_SAMPLE_EVERY === 0 || s[2] <= PE_RMIN || i === steps) {
      peSamples.push({ t, theta: s[0], omega: s[1], radius: s[2], radialVelocity: s[3] });
    }
    if (s[2] <= PE_RMIN) break;
  }
  if (resetTime) peTime = 0;
  peTime = constrain(peTime, 0, simulationEndTime());
  peRunning = false;
  syncControlValues();
  updateEquilibriumReadouts();
}

function simulationEndTime() { return peSamples.length ? peSamples[peSamples.length - 1].t : 0; }

function stateAtTime(t) {
  if (!peSamples.length) return { t: 0, theta: 0, omega: 0, radius: PE_L0, radialVelocity: 0 };
  const step = PE_DT * PE_SAMPLE_EVERY;
  const index = Math.min(Math.floor(t / step), peSamples.length - 1);
  const a = peSamples[index];
  const b = peSamples[Math.min(index + 1, peSamples.length - 1)];
  if (a === b || b.t <= a.t) return a;
  const f = constrain((t - a.t) / (b.t - a.t), 0, 1);
  return { t, theta: lerp(a.theta, b.theta, f), omega: lerp(a.omega, b.omega, f), radius: lerp(a.radius, b.radius, f), radialVelocity: lerp(a.radialVelocity, b.radialVelocity, f) };
}

// 3. Animação física: a posição da massa e a extensão da mola vêm do mesmo estado.
function drawPhysicalAnimation(x, y, w, h) {
  noStroke(); fill('#101922'); rect(x, y, w, h, 10);
  stroke('#263641'); strokeWeight(1); noFill(); rect(x, y, w, h, 10);
  noStroke(); fill(PE_COLORS.text); textAlign(LEFT, TOP); textSize(width < 620 ? 12 : 14);
  text('Massa e mola · animação física', x + 12, y + 10);
  const s = stateAtTime(peTime);
  const anchor = { x: x + w * 0.5, y: y + (width < 620 ? 58 : 62) };
  // Escala visual: a extensão radial máxima calculada ocupa ~75% da altura
  // livre do quadro, preservando a variação física de r durante a animação.
  const scale = Math.max(1, 0.75 * (h - 80) / Math.max(peRadiusPeak, PE_RMIN));
  const massX = anchor.x + scale * s.radius * Math.sin(s.theta);
  const massY = anchor.y + scale * s.radius * Math.cos(s.theta);
  stroke('#8294a1'); strokeWeight(2); line(anchor.x - 45, anchor.y - 10, anchor.x + 45, anchor.y - 10);
  noStroke(); fill('#d6e0e8'); circle(anchor.x, anchor.y, 11);
  stroke(PE_COLORS.radius); strokeWeight(3); drawSpring(anchor.x, anchor.y + 8, massX, massY - 15, 13, 9);
  stroke('#8b9aa5'); strokeWeight(2); line(anchor.x, anchor.y, massX, massY);
  noStroke(); fill(PE_COLORS.mass); circle(massX, massY, 34); fill('#fff'); textAlign(CENTER, CENTER); textSize(13); text('m', massX, massY);
  stroke('#758590'); strokeWeight(1); drawingContext.setLineDash([5, 5]); line(anchor.x, anchor.y, anchor.x, y + h - 18); drawingContext.setLineDash([]);
  noStroke(); fill(PE_COLORS.amber); textAlign(LEFT, TOP); textSize(12);
  text(`θ = ${formatNumber(degrees(s.theta), 1)}°`, x + 14, y + 38);
  text(`r = ${formatNumber(s.radius, 3)} m`, x + 14, y + 56);
  text(`k = ${formatNumber(currentSpringConstant(), 1)} N/m`, x + w - 155, y + 14);
  stroke('#43515b'); strokeWeight(1); line(x + 15, y + h - 18, x + w - 15, y + h - 18);
}

function drawSpring(x1, y1, x2, y2, coils, amplitude) {
  const dx = x2 - x1, dy = y2 - y1, span = Math.sqrt(dx * dx + dy * dy) || 1;
  const nx = -dy / span, ny = dx / span;
  noFill(); beginShape(); vertex(x1, y1);
  const count = coils * 2;
  for (let i = 1; i < count; i++) {
    const q = i / count; const offset = (i % 2 ? 1 : -1) * amplitude;
    vertex(x1 + q * dx + nx * offset, y1 + q * dy + ny * offset);
  }
  vertex(x2, y2); endShape();
}

// 4. Gráficos sincronizados
function drawTimePlot(x, y, w, h, quantity) {
  const title = quantity === 'theta' ? 'Ângulo θ(t)' : 'Comprimento radial r(t)';
  const color = quantity === 'theta' ? PE_COLORS.theta : PE_COLORS.radius;
  drawPlotFrame(x, y, w, h, title);
  const pad = { l: 44, r: 10, t: 30, b: 32 };
  const px = x + pad.l, py = y + pad.t, pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;
  let lo, hi, getter, ylabel;
  if (quantity === 'theta') {
    lo = -60; hi = 60; getter = q => degrees(q.theta); ylabel = 'θ (°)';
  }
  else { lo = 0.9; hi = 1.8; getter = q => q.radius; ylabel = 'r (m)'; }
  drawGrid(px, py, pw, ph, lo, hi, simulationEndTime());
  drawingContext.save(); drawingContext.beginPath(); drawingContext.rect(px, py, pw, ph); drawingContext.clip();
  noFill(); stroke(color); strokeWeight(2); beginShape();
  peSamples.forEach(q => vertex(map(q.t, 0, simulationEndTime() || 1, px, px + pw), map(getter(q), lo, hi, py + ph, py)));
  endShape();
  drawCurrentMarker(x, y, w, h, px, py, pw, ph, getter(stateAtTime(peTime)), lo, hi, color);
  drawingContext.restore();
  drawAxesLabels(px, py, pw, ph, ylabel, 't (s)', lo, hi, simulationEndTime());
}

function drawPhasePlot(x, y, w, h) {
  drawPlotFrame(x, y, w, h, 'Retrato físico r(θ)');
  const pad = { l: 44, r: 10, t: 30, b: 32 };
  const px = x + pad.l, py = y + pad.t, pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;
  const rlo = 0.9, rhi = 1.8;
  const thetaLimit = 60;
  drawGrid(px, py, pw, ph, rlo, rhi, 0, true);
  drawingContext.save(); drawingContext.beginPath(); drawingContext.rect(px, py, pw, ph); drawingContext.clip();
  noFill(); stroke(PE_COLORS.phase); strokeWeight(2); beginShape();
  peSamples.forEach(q => vertex(map(degrees(q.theta), -thetaLimit, thetaLimit, px, px + pw), map(q.radius, rlo, rhi, py + ph, py)));
  endShape();
  const s = stateAtTime(peTime);
  noStroke(); fill(PE_COLORS.mass); circle(map(degrees(s.theta), -thetaLimit, thetaLimit, px, px + pw), map(s.radius, rlo, rhi, py + ph, py), 9);
  drawingContext.restore();
  drawPhaseLabels(px, py, pw, ph, rlo, rhi, thetaLimit);
}

function drawPlotFrame(x, y, w, h, title) {
  noStroke(); fill('#0b131b'); rect(x, y, w, h, 8);
  stroke('#2b3945'); strokeWeight(1); noFill(); rect(x, y, w, h, 8);
  noStroke(); fill('#d5dfe7'); textAlign(LEFT, TOP); textSize(width < 620 ? 12 : 13); text(title, x + 10, y + 8);
}

function drawGrid(px, py, pw, ph, vmin, vmax, tmax, phase) {
  stroke(PE_COLORS.grid); strokeWeight(1);
  const rows = 4, cols = phase ? 4 : 4;
  for (let i = 0; i <= rows; i++) { const yy = py + (ph * i) / rows; line(px, yy, px + pw, yy); }
  if (!phase) for (let i = 0; i <= cols; i++) { const xx = px + (pw * i) / cols; line(xx, py, xx, py + ph); }
  stroke('#71808b');
  if (!phase && vmin < 0 && vmax > 0) { const zeroY = map(0, vmin, vmax, py + ph, py); line(px, zeroY, px + pw, zeroY); }
}

function drawCurrentMarker(x, y, w, h, px, py, pw, ph, value, vmin, vmax, color) {
  const timeX = map(peTime, 0, simulationEndTime() || 1, px, px + pw);
  const valueY = map(value, vmin, vmax, py + ph, py);
  stroke('#e6c877'); strokeWeight(1); drawingContext.setLineDash([4, 4]); line(timeX, py, timeX, py + ph); drawingContext.setLineDash([]);
  noStroke(); fill(color); circle(timeX, valueY, 8);
}

function drawAxesLabels(px, py, pw, ph, ylabel, xlabel, vmin, vmax, tmax) {
  noStroke(); fill('#aebbc6'); textSize(9); textAlign(RIGHT, CENTER);
  const yDigits = ylabel.includes('°') ? (Math.abs(vmax) < 10 ? 1 : 0) : 2;
  for (let i = 0; i <= 4; i++) { const val = lerp(vmax, vmin, i / 4); text(formatNumber(val, yDigits), px - 5, py + (ph * i) / 4); }
  textAlign(CENTER, TOP);
  for (let i = 0; i <= 4; i++) text(formatNumber((tmax * i) / 4, 1), px + (pw * i) / 4, py + ph + 5);
  textSize(10); text(xlabel, px + pw / 2, py + ph + 18);
}

function drawPhaseLabels(px, py, pw, ph, rlo, rhi, thetaLimit) {
  noStroke(); fill('#aebbc6'); textSize(9); textAlign(RIGHT, CENTER);
  for (let i = 0; i <= 4; i++) text(formatNumber(lerp(rhi, rlo, i / 4), 2), px - 5, py + ph * i / 4);
  textAlign(CENTER, TOP);
  for (let i = 0; i <= 4; i++) text(formatNumber(-thetaLimit + (2 * thetaLimit * i) / 4, 0), px + pw * i / 4, py + ph + 5);
  textSize(10); text('θ (°)', px + pw / 2, py + ph + 18);
}

// 5. Interface, sincronização e utilidades
function bindControls() {
  peControl.mode = document.getElementById('mode-select');
  peControl.theta = document.getElementById('theta-slider');
  peControl.radius = document.getElementById('radius-slider');
  peControl.speed = document.getElementById('speed-slider');
  peControl.time = document.getElementById('time-slider');
  peControl.mode.addEventListener('change', () => { peParams.mode = peControl.mode.value; recalculateModel(true); });
  peControl.theta.addEventListener('input', () => { peParams.theta0 = clampNumber(peControl.theta.value, -60, 60, 10); recalculateModel(true); });
  peControl.radius.addEventListener('input', () => { peParams.radius0 = clampNumber(peControl.radius.value, 91, 110, 91) / 100; recalculateModel(true); });
  peControl.speed.addEventListener('input', () => { peParams.speed = clampNumber(peControl.speed.value, 0.2, 1, 0.6); document.getElementById('speed-value').value = `${formatNumber(peParams.speed, 1)}×`; });
  peControl.time.addEventListener('input', () => { peRunning = false; peTime = clampNumber(peControl.time.value, 0, simulationEndTime(), 0); });
  document.getElementById('play-button').addEventListener('click', () => { if (peTime >= simulationEndTime()) peTime = 0; peRunning = true; peLastFrame = millis(); setStatus('Animação em reprodução.'); });
  document.getElementById('pause-button').addEventListener('click', () => { peRunning = false; setStatus('Animação pausada.'); });
  document.getElementById('restart-button').addEventListener('click', () => { peRunning = false; peTime = 0; setStatus('Animação reiniciada em t = 0.'); });
  document.getElementById('restore-button').addEventListener('click', restoreDefaults);
  document.getElementById('export-button').addEventListener('click', () => saveCanvas(peCanvas, 'pendulo-elastico', 'png'));
  syncControlValues();
}

function syncControlValues() {
  if (!peControl.mode) return;
  peControl.mode.value = peParams.mode;
  peControl.theta.value = String(peParams.theta0);
  peControl.radius.value = String(Math.round(peParams.radius0 * 100));
  peControl.speed.value = String(peParams.speed);
  peControl.time.max = String(simulationEndTime());
  peControl.time.value = String(peTime);
  document.getElementById('theta-value').value = `${peParams.theta0}°`;
  document.getElementById('radius-value').value = `${formatNumber(peParams.radius0, 2)} m`;
  document.getElementById('speed-value').value = `${formatNumber(peParams.speed, 1)}×`;
  document.getElementById('time-value').value = `${formatNumber(peTime, 2)} s`;
  const endHint = document.getElementById('time-end-hint');
  endHint.textContent = simulationEndTime() < PE_TMAX ? `evento em ${formatNumber(simulationEndTime(), 2)} s` : 'até 24 s';
}

function updateEquilibriumReadouts() {
  const q = equilibriumData();
  document.getElementById('k-result').textContent = `${formatNumber(q.k, 2)} N/m`;
  document.getElementById('req-result').textContent = `${formatNumber(q.req, 3)} m`;
  document.getElementById('ratio-result').textContent = `${formatNumber(q.ratio, 3)} : 1`;
  document.getElementById('wr-result').textContent = `${formatNumber(q.wr, 3)} rad/s`;
  document.getElementById('wt-result').textContent = `${formatNumber(q.wt, 3)} rad/s`;
  const note = document.getElementById('resonance-note');
  note.textContent = peParams.mode === 'resonance'
    ? `Para r_eq = l + mg/k, a razão local 2:1 requer k/m = 4g/r_eq; portanto k = 3mg/l = ${formatNumber(q.k, 2)} N/m.`
    : 'Com k = 40 N/m, a razão de frequências de pequenas oscilações em torno do equilíbrio deixa de ser 2:1.';
}

function updateReadouts() {
  const s = stateAtTime(peTime);
  document.getElementById('time-readout').textContent = `t = ${formatNumber(peTime, 2)} s · θ = ${formatNumber(degrees(s.theta), 1)}° · r = ${formatNumber(s.radius, 3)} m`;
  if (peControl.time) {
    peControl.time.max = String(simulationEndTime());
    peControl.time.value = String(peTime);
    document.getElementById('time-value').value = `${formatNumber(peTime, 2)} s`;
  }
}

function advanceSimulation() {
  const now = millis();
  const elapsed = Math.min(0.08, Math.max(0, (now - peLastFrame) / 1000));
  peLastFrame = now;
  peTime += elapsed * peParams.speed;
  if (peTime >= simulationEndTime()) { peTime = simulationEndTime(); peRunning = false; setStatus('Fim da simulação: horizonte de 24 s ou raio mínimo atingido.'); }
}

function restoreDefaults() {
  peParams = { mode: 'resonance', theta0: 10, radius0: 0.91, speed: 0.6 };
  recalculateModel(true);
  setStatus('Configuração inicial restaurada.');
}

function setStatus(message) { document.getElementById('status-message').textContent = message; }
function clampNumber(value, min, max, fallback) { const n = Number(value); return Number.isFinite(n) ? constrain(n, min, max) : fallback; }
function formatNumber(value, digits) { return Number(value).toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits }); }

function windowResized() {
  const host = document.getElementById('canvas-host');
  if (!host || !peCanvas) return;
  peCanvasWidth = Math.max(300, host.clientWidth);
  peCanvasHeight = canvasHeightForWidth(peCanvasWidth);
  resizeCanvas(peCanvasWidth, peCanvasHeight);
}
