/*
 Explorador didático: equação de Kepler aplicada às órbitas elípticas.
 Abra https://editor.p5js.org/, crie um sketch e cole este arquivo em sketch.js.
 O modelo usa unidades normalizadas: mu=1 e semieixo maior a fixo no valor comum
 aos casos A e B do notebook Problema_de_Dois_Corpos.
*/

// -----------------------------------------------------------------------------
// 1. Constantes, estado e parâmetros do modelo
// -----------------------------------------------------------------------------
const MU = 1.0;
const A_ORBITAL = 1.6280982076272765;
const TAU = 2 * Math.PI;
const E_MIN = 0.0;
const E_MAX = 0.99; // mantém e < 1: apenas órbitas elípticas

const PRESETS = {
  A: { label: "Caso A do notebook", e: 0.9495924546984904,
       M0: 0.49154538901584166, omega: 245.94234533981856 },
  B: { label: "Caso B do notebook", e: 0.33990067693775367,
       M0: 2 * Math.PI - 0.8604779867974569, omega: 318.0750732860007 }
};

let model = { e: PRESETS.A.e, M0: PRESETS.A.M0, omega: PRESETS.A.omega,
              q: 0.25, speed: 1.0 };
let simulationTime = 0;
let isPlaying = false;
let zoomFactor = 1.0;
let panX = 0;
let panY = 0;
let dragStart = null;
let mainCanvas;
let plotCanvases = {};
let ui = {};
let lastControlUpdate = 0;

// -----------------------------------------------------------------------------
// 2. Modelo matemático e cálculos
// -----------------------------------------------------------------------------
function wrapAngle(angle) {
  return ((angle % TAU) + TAU) % TAU;
}

// Newton protegido por intervalo: permanece estável para 0 <= e <= 0,99.
function solveKepler(meanAnomaly, eccentricity) {
  const e = constrain(eccentricity, E_MIN, E_MAX);
  const turns = Math.floor(meanAnomaly / TAU);
  const M = meanAnomaly - turns * TAU;
  let lo = 0;
  let hi = TAU;
  let E = e < 0.8 ? M + e * Math.sin(M) : (M < Math.PI ? Math.PI : M);

  for (let iter = 0; iter < 80; iter++) {
    const F = E - e * Math.sin(E) - M;
    if (Math.abs(F) < 1e-12) return E + turns * TAU;
    if (F > 0) hi = E; else lo = E;
    const derivative = 1 - e * Math.cos(E);
    const newton = E - F / derivative;
    E = (newton > lo && newton < hi) ? newton : 0.5 * (lo + hi);
  }
  return E + turns * TAU;
}

function orbitalPeriod() {
  return TAU * Math.sqrt(Math.pow(A_ORBITAL, 3) / MU);
}

function stateAtTime(t) {
  const e = model.e;
  const a = A_ORBITAL;
  const b = a * Math.sqrt(1 - e * e);
  const n = Math.sqrt(MU / (a * a * a));
  const M = model.M0 + n * t;
  const E = solveKepler(M, e);
  const denominator = 1 - e * Math.cos(E);
  const EDot = n / denominator;

  // Coordenadas no plano orbital, medidas a partir do foco ocupado pelo Sol.
  const xp = a * (Math.cos(E) - e);
  const yp = b * Math.sin(E);
  const vxp = -a * Math.sin(E) * EDot;
  const vyp = b * Math.cos(E) * EDot;
  const w = radians(model.omega);
  const c = Math.cos(w), s = Math.sin(w);

  const x = c * xp - s * yp;
  const y = s * xp + c * yp;
  const vx = c * vxp - s * vyp;
  const vy = s * vxp + c * vyp;
  const r = Math.hypot(x, y);
  const nu = Math.atan2(Math.sqrt(1 - e * e) * Math.sin(E), Math.cos(E) - e);
  const kinetic = 0.5 * (vx * vx + vy * vy);
  const potential = -MU / r;

  return { x, y, vx, vy, r, M, E, nu, kinetic, potential,
           energy: kinetic + potential, time: t };
}

function stateOfBodies(relativeState) {
  const q = model.q;
  return {
    r1: { x: -q / (1 + q) * relativeState.x,
          y: -q / (1 + q) * relativeState.y },
    r2: { x: 1 / (1 + q) * relativeState.x,
          y: 1 / (1 + q) * relativeState.y }
  };
}

function currentState() { return stateAtTime(simulationTime); }

// -----------------------------------------------------------------------------
// 3. Interface HTML responsiva (o modelo continua separado dos elementos visuais)
// -----------------------------------------------------------------------------
function setup() {
  noCanvas();
  document.body.style.margin = "0";
  document.body.style.background = "#070b10";
  document.body.style.color = "#e9f0f5";
  document.body.style.fontFamily = "Inter, system-ui, -apple-system, Segoe UI, sans-serif";

  const css = createElement("style", `
    * { box-sizing: border-box; }
    body { background:#070b10; color:#e9f0f5; }
    #kepler-app { max-width:1500px; margin:0 auto; padding:24px clamp(14px,2.2vw,34px) 42px; }
    .page-title { margin:0 0 8px; font-size:clamp(27px,3vw,40px); line-height:1.13; font-weight:650; letter-spacing:-.025em; }
    .lead { max-width:1000px; margin:0 0 22px; color:#aab8c4; line-height:1.55; }
    .main-grid { display:grid; grid-template-columns:minmax(0,1.55fr) minmax(300px,.9fr); gap:16px; align-items:stretch; }
    .panel, .plot-card, .info-card { background:#0e151d; border:1px solid #263441; border-radius:14px; box-shadow:0 12px 28px #0003; }
    .panel { padding:14px; min-width:0; }
    .panel-title { margin:0 0 5px; font-size:16px; font-weight:600; }
    .subtle { color:#9cabb8; font-size:12px; line-height:1.45; }
    #orbit-host { width:100%; min-height:420px; margin-top:8px; overflow:hidden; border-radius:10px; background:#091018; }
    #orbit-host canvas { display:block; }
    .control-panel { padding:17px; }
    .control-section { border-top:1px solid #23313d; margin-top:14px; padding-top:13px; }
    .control-section h3 { margin:0 0 10px; font-size:13px; color:#c7d3dc; font-weight:650; }
    .control-row { margin:11px 0 14px; }
    .control-label { display:flex; justify-content:space-between; gap:12px; font-size:12px; margin-bottom:5px; color:#dce5eb; }
    .control-value { color:#71d5c5; white-space:nowrap; font-variant-numeric:tabular-nums; }
    input[type=range] { width:100%; accent-color:#47c7b5; }
    select { width:100%; background:#111e28; border:1px solid #334553; border-radius:7px; color:#e9f0f5; padding:8px; }
    .button-row { display:flex; flex-wrap:wrap; gap:7px; }
    button { background:#153d47; color:#efffff; border:1px solid #31747a; border-radius:7px; padding:8px 11px; cursor:pointer; font:inherit; font-size:12px; }
    button:hover { background:#1b5960; }
    button.secondary { background:#17232d; border-color:#3b4b58; }
    button:focus-visible, input:focus-visible, select:focus-visible { outline:2px solid #78e0d1; outline-offset:2px; }
    .live-readout { margin-top:12px; padding:10px; background:#0a1118; border-radius:8px; color:#b7c5cf; font-size:12px; line-height:1.65; }
    .below { margin-top:16px; display:grid; grid-template-columns:1fr; gap:14px; }
    .results { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:9px; }
    .metric { padding:11px 12px; background:#101a23; border:1px solid #253541; border-radius:9px; }
    .metric .k { color:#94a6b4; font-size:11px; margin-bottom:4px; }
    .metric .v { color:#eff7fa; font-size:15px; font-variant-numeric:tabular-nums; }
    .equation { font-family:Georgia,serif; font-size:20px; color:#f3d27a; margin:7px 0; }
    .info-card { padding:15px 17px; line-height:1.55; color:#b5c2cb; font-size:13px; }
    .plots { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; }
    .plot-card { padding:10px 11px 8px; min-width:0; }
    .plot-title { margin:0 0 4px; font-size:13px; color:#dfe9ee; }
    .plot-host canvas { width:100%; height:auto; display:block; }
    .legend { color:#aab8c4; font-size:11px; margin:2px 2px 0; }
    @media (max-width:900px) { .main-grid { grid-template-columns:1fr; } #orbit-host { min-height:360px; } }
    @media (max-width:620px) { #kepler-app { padding:16px 11px 28px; } .plots { grid-template-columns:1fr; } .results { grid-template-columns:repeat(2,minmax(0,1fr)); } .control-panel { padding:13px; } }
  `);
  css.parent(document.head);

  const app = createDiv().id("kepler-app").parent(document.body);
  createElement("h1", "A equação de Kepler").addClass("page-title").parent(app);
  createP("Da anomalia média à posição orbital: explore como a excentricidade muda a relação entre tempo, ângulo e distância em uma órbita elíptica.")
    .addClass("lead").parent(app);

  const main = createDiv().addClass("main-grid").parent(app);
  const visual = createDiv().addClass("panel").parent(main);
  createElement("h2", "Órbita elíptica e posição instantânea").addClass("panel-title").parent(visual);
  createDiv("A elipse é desenhada com o Sol em um foco. Arraste a área para deslocar a vista.")
    .addClass("subtle").parent(visual);
  const orbitHost = createDiv().id("orbit-host").parent(visual);
  mainCanvas = createCanvas(700, 500);
  mainCanvas.parent(orbitHost);

  const controls = createDiv().addClass("panel control-panel").parent(main);
  createElement("h2", "Controles").addClass("panel-title").parent(controls);
  createDiv("Os casos A e B são referências do notebook. Os controles e/m₀ permitem explorar outras elipses com o mesmo μ e a.")
    .addClass("subtle").parent(controls);

  const presetWrap = createDiv().addClass("control-row").parent(controls);
  createDiv("Condição inicial de referência").addClass("control-label").parent(presetWrap);
  ui.preset = createSelect().parent(presetWrap);
  ui.preset.option("Caso A — referência", "A");
  ui.preset.option("Caso B — referência", "B");
  ui.preset.option("Exploração livre", "livre");
  ui.preset.selected("A");
  ui.preset.changed(() => {
    const key = ui.preset.value();
    if (PRESETS[key]) setPreset(key);
  });

  ui.e = makeSlider(controls, "Excentricidade e (0 ≤ e < 1)", 0, E_MAX, model.e, 0.001, v => {
    model.e = Number(v); markFree(); resetTime(); updateReadouts();
  }, v => Number(v).toFixed(3));
  ui.M0 = makeSlider(controls, "Anomalia média inicial M₀ (graus)", 0, 360, degrees(model.M0), 0.1, v => {
    model.M0 = radians(Number(v)); markFree(); resetTime(); updateReadouts();
  }, v => `${Number(v).toFixed(1)}°`);
  ui.omega = makeSlider(controls, "Orientação do periastro ω (graus)", 0, 360, model.omega, 0.1, v => {
    model.omega = Number(v); markFree(); redraw();
  }, v => `${Number(v).toFixed(1)}°`);
  ui.q = makeSlider(controls, "Razão de massas q = m₂/m₁", 0.05, 2.0, model.q, 0.05, v => {
    model.q = Number(v); updateReadouts(); redraw();
  }, v => Number(v).toFixed(2));

  const viewSection = createDiv().addClass("control-section").parent(controls);
  createElement("h3", "Visualização e reprodução").parent(viewSection);
  ui.zoom = makeSlider(viewSection, "Zoom da vista (não altera o modelo)", 0.50, 1.50, zoomFactor, 0.05, v => {
    zoomFactor = Number(v); redraw();
  }, v => `${Number(v).toFixed(2)}×`);
  ui.speed = makeSlider(viewSection, "Velocidade de reprodução", 0.2, 2.0, model.speed, 0.1, v => {
    model.speed = Number(v); updateReadouts();
  }, v => `${Number(v).toFixed(1)}×`);
  const buttons = createDiv().addClass("button-row").parent(viewSection);
  ui.play = createButton("Reproduzir").parent(buttons);
  ui.pause = createButton("Pausar").addClass("secondary").parent(buttons);
  ui.restart = createButton("Reiniciar").addClass("secondary").parent(buttons);
  ui.center = createButton("Centralizar vista").addClass("secondary").parent(buttons);
  ui.restore = createButton("Restaurar padrão").addClass("secondary").parent(buttons);
  ui.export = createButton("Exportar órbita PNG").addClass("secondary").parent(buttons);
  ui.download = createButton("Baixar sketch.js completo").addClass("secondary").parent(buttons);
  ui.play.mousePressed(() => { if (simulationTime >= orbitalPeriod()) simulationTime = 0; isPlaying = true; updateReadouts(); });
  ui.pause.mousePressed(() => { isPlaying = false; updateReadouts(); });
  ui.restart.mousePressed(() => { simulationTime = 0; isPlaying = false; updateReadouts(); redraw(); });
  ui.center.mousePressed(() => { zoomFactor = 1; panX = 0; panY = 0; setSlider(ui.zoom, zoomFactor); redraw(); });
  ui.restore.mousePressed(restoreDefaults);
  ui.export.mousePressed(() => saveCanvas(mainCanvas, "equacao_de_kepler_orbita", "png"));
  ui.download.mousePressed(() => {
    const link = document.createElement("a");
    link.href = "./sketch.js";
    link.download = "sketch.js";
    document.body.appendChild(link);
    link.click();
    link.remove();
  });

  ui.readout = createDiv().addClass("live-readout").parent(viewSection);

  const below = createDiv().addClass("below").parent(app);
  const resultPanel = createDiv().addClass("panel").parent(below);
  createElement("h2", "Resultados instantâneos e parâmetros").addClass("panel-title").parent(resultPanel);
  ui.metrics = createDiv().addClass("results").parent(resultPanel);
  const equationPanel = createDiv().addClass("info-card").parent(below);
  createElement("strong", "Equação central").parent(equationPanel);
  createDiv("E − e sen(E) = M").addClass("equation").parent(equationPanel);
  createDiv("M(t) = M₀ + nt cresce uniformemente. A anomalia excêntrica E é obtida numericamente; a anomalia verdadeira ν e a distância r variam de forma não uniforme. A posição no plano orbital é [a(cos E − e), a√(1 − e²) sen E], depois rotacionada pela orientação ω.")
    .parent(equationPanel);
  createDiv("Explore: aumente e e compare os trechos próximos ao periastro e ao apoastro. Para o mesmo M, como muda E? Como a distância r acompanha essas anomalias?")
    .style("margin-top", "8px").parent(equationPanel);

  const plotSection = createDiv().addClass("plots").parent(below);
  createPlot(plotSection, "x(t) — posição horizontal", "x", "posX");
  createPlot(plotSection, "y(t) — posição vertical", "y", "posY");
  createPlot(plotSection, "Anomalias M(t), E(t) e ν(t)", "ângulo (graus)", "angles");
  createPlot(plotSection, "Energia específica", "energia", "energy");

  windowResized();
  updateReadouts();
}

function makeSlider(parent, title, minV, maxV, value, step, callback, formatter) {
  const row = createDiv().addClass("control-row").parent(parent);
  const label = createDiv().addClass("control-label").parent(row);
  createSpan(title).parent(label);
  const output = createSpan("").addClass("control-value").parent(label);
  const slider = createSlider(minV, maxV, value, step).parent(row);
  slider.elt.setAttribute("aria-label", title);
  const refresh = () => {
    output.html(formatter(slider.value()));
    callback(slider.value());
  };
  output.html(formatter(value));
  slider.input(() => refresh());
  return { slider, output, formatter };
}

function setSlider(control, value) {
  control.slider.value(value);
  control.output.html(control.formatter(value));
}

function createPlot(parent, title, yLabel, key) {
  const card = createDiv().addClass("plot-card").parent(parent);
  createElement("h3", title).addClass("plot-title").parent(card);
  const host = createDiv().addClass("plot-host").parent(card);
  const pg = createGraphics(620, 275);
  host.elt.appendChild(pg.canvas);
  plotCanvases[key] = pg;
}

function markFree() {
  if (ui.preset && ui.preset.value() !== "livre") ui.preset.selected("livre");
}

function setPreset(key) {
  const p = PRESETS[key];
  model.e = p.e;
  model.M0 = p.M0;
  model.omega = p.omega;
  setSlider(ui.e, model.e);
  setSlider(ui.M0, degrees(model.M0));
  setSlider(ui.omega, model.omega);
  simulationTime = 0;
  isPlaying = false;
  updateReadouts();
  redraw();
}

function restoreDefaults() {
  model = { e: PRESETS.A.e, M0: PRESETS.A.M0, omega: PRESETS.A.omega, q: 0.25, speed: 1.0 };
  simulationTime = 0;
  isPlaying = false;
  zoomFactor = 1.0;
  panX = 0;
  panY = 0;
  ui.preset.selected("A");
  setSlider(ui.e, model.e);
  setSlider(ui.M0, degrees(model.M0));
  setSlider(ui.omega, model.omega);
  setSlider(ui.q, model.q);
  setSlider(ui.zoom, zoomFactor);
  setSlider(ui.speed, model.speed);
  updateReadouts();
  redraw();
}

function resetTime() {
  simulationTime = 0;
  isPlaying = false;
}

// -----------------------------------------------------------------------------
// 4. Animação, desenho e transformações modelo/tela
// -----------------------------------------------------------------------------
function draw() {
  if (isPlaying) {
    simulationTime += (deltaTime / 1000) * model.speed;
    if (simulationTime >= orbitalPeriod()) {
      simulationTime = orbitalPeriod();
      isPlaying = false;
    }
    if (millis() - lastControlUpdate > 100) {
      updateReadouts();
      lastControlUpdate = millis();
    }
  }
  drawOrbit();
  drawAllPlots();
}

function drawOrbit() {
  const w = width, h = height;
  background("#091018");
  noStroke(); fill("#d9e3ea"); textAlign(LEFT, TOP); textSize(13);
  text("Sistema relativo e corpos no centro de massa", 18, 15);
  fill("#94a7b5"); textSize(11);
  text(`e = ${model.e.toFixed(4)}   M₀ = ${degrees(model.M0).toFixed(1)}°   t = ${simulationTime.toFixed(3)} / ${orbitalPeriod().toFixed(3)}`, 18, 34);

  const margin = { left: 42, right: 30, top: 76, bottom: 42 };
  const bounds = orbitBounds(model.e, radians(model.omega));
  const worldW = Math.max(bounds.maxX - bounds.minX, 0.01);
  const worldH = Math.max(bounds.maxY - bounds.minY, 0.01);
  const scale = Math.min((w - margin.left - margin.right) / worldW,
                         (h - margin.top - margin.bottom) / worldH) * 0.88 * zoomFactor;
  const centerWorldX = 0.5 * (bounds.minX + bounds.maxX);
  const centerWorldY = 0.5 * (bounds.minY + bounds.maxY);
  const centerScreenX = 0.5 * (margin.left + w - margin.right) + panX;
  const centerScreenY = 0.5 * (margin.top + h - margin.bottom) + panY;
  const toScreen = (x, y) => ({ x: centerScreenX + (x - centerWorldX) * scale,
                                y: centerScreenY - (y - centerWorldY) * scale });

  // Grade discreta e eixos físicos, independentes dos parâmetros matemáticos.
  stroke("#1b2a35"); strokeWeight(1);
  for (let i = 0; i <= 8; i++) {
    const gx = margin.left + i * (w - margin.left - margin.right) / 8;
    const gy = margin.top + i * (h - margin.top - margin.bottom) / 8;
    line(gx, margin.top, gx, h - margin.bottom);
    line(margin.left, gy, w - margin.right, gy);
  }
  const origin = toScreen(0, 0);
  stroke("#647583"); strokeWeight(1);
  if (origin.x > margin.left && origin.x < w - margin.right) line(origin.x, margin.top, origin.x, h - margin.bottom);
  if (origin.y > margin.top && origin.y < h - margin.bottom) line(margin.left, origin.y, w - margin.right, origin.y);

  // Elipse fechada em um foco; a orientação ω pode ser ajustada.
  noFill(); stroke("#62b4f0"); strokeWeight(2);
  beginShape();
  for (let i = 0; i <= 360; i++) {
    const E = TAU * i / 360;
    const p = orbitalPoint(E, model.e, radians(model.omega));
    const s = toScreen(p.x, p.y);
    vertex(s.x, s.y);
  }
  endShape();

  // Posições de periastro e apoastro.
  const peri = toScreen(...pointPair(orbitalPoint(0, model.e, radians(model.omega))));
  const apo = toScreen(...pointPair(orbitalPoint(Math.PI, model.e, radians(model.omega))));
  noStroke(); fill("#e4aa54"); circle(peri.x, peri.y, 8);
  fill("#71808a"); circle(apo.x, apo.y, 7);
  fill("#d9e3ea"); textSize(11); textAlign(LEFT, CENTER); text("periastro", peri.x + 8, peri.y - 8); text("apoastro", apo.x + 8, apo.y - 8);

  // Raio vetor e os dois corpos do sistema no mesmo instante.
  const sNow = currentState();
  const pNow = toScreen(sNow.x, sNow.y);
  stroke("#d9c07b"); strokeWeight(1.5); line(origin.x, origin.y, pNow.x, pNow.y);
  noStroke(); fill("#f3c969"); circle(origin.x, origin.y, 13); fill("#fff1b7"); circle(origin.x, origin.y, 5);
  const bodies = stateOfBodies(sNow);
  const p1 = toScreen(bodies.r1.x, bodies.r1.y);
  const p2 = toScreen(bodies.r2.x, bodies.r2.y);
  stroke("#657989"); strokeWeight(1); line(p1.x, p1.y, p2.x, p2.y);
  noStroke(); fill("#dc7a64"); circle(p1.x, p1.y, 9);
  fill("#68d1c0"); circle(p2.x, p2.y, 9);
  fill("#e8eef2"); circle(pNow.x, pNow.y, 11);
  fill("#aab8c4"); textSize(10); textAlign(LEFT, CENTER);
  text("m₁", p1.x + 8, p1.y); text("m₂", p2.x + 8, p2.y);

  fill("#a9bac5"); textSize(10); textAlign(LEFT, BOTTOM);
  text("Órbita relativa em unidades normalizadas; o Sol ocupa o foco na origem.", 18, h - 11);
}

function pointPair(p) { return [p.x, p.y]; }

function orbitalPoint(E, e, omega) {
  const a = A_ORBITAL;
  const b = a * Math.sqrt(1 - e * e);
  const xp = a * (Math.cos(E) - e);
  const yp = b * Math.sin(E);
  return { x: Math.cos(omega) * xp - Math.sin(omega) * yp,
           y: Math.sin(omega) * xp + Math.cos(omega) * yp };
}

function orbitBounds(e, omega) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i <= 360; i++) {
    const p = orbitalPoint(TAU * i / 360, e, omega);
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  return { minX, maxX, minY, maxY };
}

function mousePressed() {
  if (mouseX >= 0 && mouseX <= width && mouseY >= 0 && mouseY <= height) {
    dragStart = { x: mouseX, y: mouseY, panX, panY };
  }
}
function mouseDragged() {
  if (dragStart) {
    panX = dragStart.panX + mouseX - dragStart.x;
    panY = dragStart.panY + mouseY - dragStart.y;
  }
}
function mouseReleased() { dragStart = null; }

// -----------------------------------------------------------------------------
// 5. Gráficos temporais sincronizados
// -----------------------------------------------------------------------------
function dataForPlots() {
  const count = 241;
  const T = orbitalPeriod();
  const times = [];
  const states = [];
  for (let i = 0; i < count; i++) {
    const t = T * i / (count - 1);
    times.push(t);
    states.push(stateAtTime(t));
  }
  const M0 = model.M0;
  const n = Math.sqrt(MU / Math.pow(A_ORBITAL, 3));
  const M = times.map(t => M0 + n * t);
  const E = M.map(value => solveKepler(value, model.e));
  const nu = [];
  let previous = null;
  for (const eccentric of E) {
    let angle = Math.atan2(Math.sqrt(1 - model.e * model.e) * Math.sin(eccentric), Math.cos(eccentric) - model.e);
    if (previous === null) angle = wrapAngle(angle);
    else {
      while (angle - previous < -Math.PI) angle += TAU;
      while (angle - previous > Math.PI) angle -= TAU;
    }
    nu.push(angle);
    previous = angle;
  }
  return { times, states, M, E, nu };
}

function drawAllPlots() {
  const data = dataForPlots();
  drawLinePlot(plotCanvases.posX, "x", data.times, [
    { values: data.states.map(s => s.x), color: "#61b6f3", label: "x(t)" }
  ], simulationTime);
  drawLinePlot(plotCanvases.posY, "y", data.times, [
    { values: data.states.map(s => s.y), color: "#55d0b8", label: "y(t)" }
  ], simulationTime);
  drawLinePlot(plotCanvases.angles, "graus", data.times, [
    { values: data.M.map(degrees), color: "#e7bd65", label: "M" },
    { values: data.E.map(degrees), color: "#67b5f1", label: "E" },
    { values: data.nu.map(degrees), color: "#c48af0", label: "ν" }
  ], simulationTime);
  drawLinePlot(plotCanvases.energy, "energia específica", data.times, [
    { values: data.states.map(s => s.kinetic), color: "#61b6f3", label: "K" },
    { values: data.states.map(s => s.potential), color: "#ed926b", label: "U" },
    { values: data.states.map(s => s.energy), color: "#58d0aa", label: "ε = K + U" }
  ], simulationTime);
}

function drawLinePlot(pg, yLabel, times, series, markerTime) {
  if (!pg) return;
  const w = pg.width, h = pg.height;
  pg.background("#0e151d");
  const L = 48, R = 13, T = 28, B = 37;
  const pw = w - L - R, ph = h - T - B;
  let ymin = Infinity, ymax = -Infinity;
  for (const lineSeries of series) for (const v of lineSeries.values) {
    ymin = Math.min(ymin, v); ymax = Math.max(ymax, v);
  }
  if (!Number.isFinite(ymin) || !Number.isFinite(ymax)) return;
  if (Math.abs(ymax - ymin) < 1e-9) { ymin -= 1; ymax += 1; }
  const pad = (ymax - ymin) * 0.09;
  ymin -= pad; ymax += pad;
  const X = t => L + (t / orbitalPeriod()) * pw;
  const Y = v => T + ph - (v - ymin) / (ymax - ymin) * ph;

  pg.stroke("#22313d"); pg.strokeWeight(1);
  pg.textSize(10); pg.textAlign(pg.RIGHT, pg.CENTER); pg.fill("#91a1ad");
  for (let i = 0; i <= 4; i++) {
    const yy = T + ph * i / 4;
    pg.line(L, yy, w - R, yy);
    const value = ymax - (ymax - ymin) * i / 4;
    pg.noStroke(); pg.text(value.toFixed(Math.abs(ymax-ymin)<2 ? 2 : 1), L - 6, yy); pg.stroke("#22313d");
  }
  for (let i = 0; i <= 4; i++) {
    const xx = L + pw * i / 4;
    pg.line(xx, T, xx, T + ph);
    pg.noStroke(); pg.textAlign(pg.CENTER, pg.TOP); pg.text((orbitalPeriod() * i / 4).toFixed(1), xx, T + ph + 5); pg.stroke("#22313d");
  }
  pg.noFill();
  for (const lineSeries of series) {
    pg.stroke(lineSeries.color); pg.strokeWeight(2); pg.beginShape();
    for (let i = 0; i < lineSeries.values.length; i++) pg.vertex(X(times[i]), Y(lineSeries.values[i]));
    pg.endShape();
  }
  const index = Math.max(0, Math.min(times.length - 1, Math.round(markerTime / orbitalPeriod() * (times.length - 1))));
  for (const lineSeries of series) {
    pg.noStroke(); pg.fill(lineSeries.color); pg.circle(X(times[index]), Y(lineSeries.values[index]), 7);
  }

  pg.noStroke(); pg.fill("#dbe5eb"); pg.textAlign(pg.LEFT, pg.TOP); pg.textSize(11); pg.text(yLabel, 5, 5);
  let legendX = L;
  for (const lineSeries of series) {
    pg.fill(lineSeries.color); pg.textAlign(pg.LEFT, pg.TOP); pg.text(lineSeries.label, legendX, 13);
    legendX += pg.textWidth(lineSeries.label) + 22;
  }
  pg.fill("#9eacb7"); pg.textAlign(pg.CENTER, pg.BOTTOM); pg.text("t (unidades normalizadas)", L + pw / 2, h - 2);
}

function updateReadouts() {
  if (!ui.readout || !ui.metrics) return;
  const s = currentState();
  const n = Math.sqrt(MU / Math.pow(A_ORBITAL, 3));
  const bodies = stateOfBodies(s);
  const nuDisplay = wrapAngle(s.nu);
  ui.readout.html(
    `<b>Estado atual</b><br>` +
    `t = ${simulationTime.toFixed(3)} / ${orbitalPeriod().toFixed(3)}<br>` +
    `M = ${degrees(wrapAngle(s.M)).toFixed(1)}° &nbsp; E = ${degrees(wrapAngle(s.E)).toFixed(1)}° &nbsp; ν = ${degrees(nuDisplay).toFixed(1)}°<br>` +
    `r = ${s.r.toFixed(4)} &nbsp; ε = ${s.energy.toFixed(5)} &nbsp; h = ${(s.x*s.vy-s.y*s.vx).toFixed(5)}<br>` +
    `m₁/M = ${(1/(1+model.q)).toFixed(3)} &nbsp; m₂/M = ${(model.q/(1+model.q)).toFixed(3)}<br>` +
    `${isPlaying ? "Reprodução em andamento" : (simulationTime >= orbitalPeriod() ? "Uma órbita completa; reprodução encerrada" : "Pausado")}`
  );
  const metrics = [
    ["Excentricidade e", model.e.toFixed(4)],
    ["Semieixo maior a", `${A_ORBITAL.toFixed(4)} (fixo)`],
    ["Período T", orbitalPeriod().toFixed(4)],
    ["Movimento médio n", n.toFixed(5)],
    ["M₀ inicial", `${degrees(model.M0).toFixed(2)}°`],
    ["Energia específica ε", s.energy.toFixed(5)],
    ["Momento angular h", (s.x*s.vy-s.y*s.vx).toFixed(5)],
    ["Distância r(t)", s.r.toFixed(5)]
  ];
  ui.metrics.html(metrics.map(item => `<div class="metric"><div class="k">${item[0]}</div><div class="v">${item[1]}</div></div>`).join(""));
}

function windowResized() {
  const host = document.getElementById("orbit-host");
  if (host && mainCanvas) {
    const w = Math.max(320, Math.floor(host.clientWidth));
    const h = Math.max(360, Math.min(620, Math.floor(w * 0.72)));
    resizeCanvas(w, h);
  }
}

function keyPressed() {
  if (key === " ") { isPlaying = !isPlaying; return false; }
  if (key === "r" || key === "R") { simulationTime = 0; isPlaying = false; }
}
