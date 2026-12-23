/*
 Marte e a equação de Kepler • adaptação de ppbr/Z4nKjqttP
 Cole em sketch.js no editor p5.js. Modelo plano de dois corpos.
 JPL, tabela 1, elementos fixos em J2000 (a, e):
 https://ssd.jpl.nasa.gov/planets/approx_pos.html
 https://ssd.jpl.nasa.gov/astro_par.html
 Origem temporal didática no periélio, sem data de calendário.
*/
const AU = 149597870.7; // km
const DAY = 86400; // s
const V = AU / DAY; // UA/dia -> km/s
const MU = (132712440041.27942 + 42828.375816) * DAY**2 / AU**3;
const A_ORBITAL = 1.52371034;
const TAU = 2 * Math.PI;
const E_MIN = 0, E_MAX = 0.99;
const PRESETS = {
  A: {e:0.09339410, M0:0, omega:0},
  B: {e:0, M0:0, omega:0}
};

let model = {
  e: PRESETS.A.e,
  M0: PRESETS.A.M0,
  omega: PRESETS.A.omega,
  
  speed: 1.0
};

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

// Download da versão consolidada hospedada junto à página.
function downloadCompleteSketch() {
  const link = document.createElement("a");
  link.href = new URL("./sketch.js", window.location.href).href;
  link.download = "Kepler_Marte.js";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

// 2. Modelo matemático e cálculos
function wrapAngle(angle) {
  return ((angle % TAU) + TAU) % TAU;
}

// Newton com proteção por intervalo; estável para 0 <= e <= 0,99.
function solveKepler(meanAnomaly, eccentricity) {
  const e = constrain(eccentricity, E_MIN, E_MAX);
  const turns = Math.floor(meanAnomaly / TAU);
  const M = meanAnomaly - turns * TAU;

  let lo = 0;
  let hi = TAU;
  let E = e < 0.8
    ? M + e * Math.sin(M)
    : (M < Math.PI ? Math.PI : M);

  for (let iter = 0; iter < 80; iter++) {
    const F = E - e * Math.sin(E) - M;

    if (Math.abs(F) < 1e-12) {
      return E + turns * TAU;
    }

    if (F > 0) hi = E;
    else lo = E;

    const derivative = 1 - e * Math.cos(E);
    const newton = E - F / derivative;

    E = (newton > lo && newton < hi)
      ? newton
      : 0.5 * (lo + hi);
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
  const c = Math.cos(w);
  const s = Math.sin(w);

  const x = c * xp - s * yp;
  const y = s * xp + c * yp;
  const vx = c * vxp - s * vyp;
  const vy = s * vxp + c * vyp;
  const r = Math.hypot(x, y);
  const nu = Math.atan2(
    Math.sqrt(1 - e * e) * Math.sin(E),
    Math.cos(E) - e
  );
  const kinetic = 0.5 * (vx * vx + vy * vy);
  const potential = -MU / r;

  return {
    x, y, vx, vy, r, M, E, nu: nu + TAU*Math.round((E-nu)/TAU),
    kinetic,
    potential,
    energy: kinetic + potential,
    time: t
  };
}

function currentState() {
  return stateAtTime(simulationTime);
}

// 3. Interface responsiva
function setup() {
  noCanvas();
  pixelDensity(1);
  frameRate(30);

  document.body.style.margin = "0";
  document.body.style.background = "#000";
  document.body.style.color = "#e9f0f5";
  document.body.style.fontFamily =
    "Inter, system-ui, -apple-system, Segoe UI, sans-serif";

  const css = createElement("style", `
    * { box-sizing: border-box; }
    body { background:#000; color:#e9f0f5; }
    #kepler-app {
      max-width:1500px;
      margin:0 auto;
      padding:24px clamp(14px,2.2vw,34px) 42px;
    }
    .page-title {
      margin:0 0 8px;
      font-size:clamp(27px,3vw,40px);
      line-height:1.13;
      font-weight:300; color:white; font-family:Manrope,system-ui,sans-serif;
      letter-spacing:-.025em;
    }
    .lead {
      max-width:1000px;
      margin:0 0 22px;
      color:#aab8c4;
      line-height:1.55;
    }
    .main-grid {
      display:grid;
      grid-template-columns:minmax(0,1.55fr) minmax(300px,.9fr);
      gap:16px;
      align-items:stretch;
    }
    .panel, .plot-card, .info-card {
      background:#0e151d;
      border:1px solid #263441;
      border-radius:14px;
      box-shadow:0 12px 28px #0003;
    }
    .panel { padding:14px; min-width:0; }
    .panel-title {
      margin:0 0 5px;
      font-size:16px;
      font-weight:600;
    }
    .subtle {
      color:#9cabb8;
      font-size:12px;
      line-height:1.45;
    }
    #orbit-host {
      width:100%;
      min-height:420px;
      margin-top:8px;
      overflow:hidden;
      border-radius:10px;
      background:#000;
    }
    #orbit-host canvas { display:block; }
    .control-panel { padding:17px; }
    .control-section {
      border-top:1px solid #23313d;
      margin-top:14px;
      padding-top:13px;
    }
    .control-section h3 {
      margin:0 0 10px;
      font-size:13px;
      color:#c7d3dc;
      font-weight:650;
    }
    .control-row { margin:11px 0 14px; }
    .control-label {
      display:flex;
      justify-content:space-between;
      gap:12px;
      font-size:12px;
      margin-bottom:5px;
      color:#dce5eb;
    }
    .control-value {
      color:#71d5c5;
      white-space:nowrap;
      font-variant-numeric:tabular-nums;
    }
    input[type=range] { width:100%; accent-color:#47c7b5; }
    select {
      width:100%;
      background:#111e28;
      border:1px solid #334553;
      border-radius:7px;
      color:#e9f0f5;
      padding:8px;
    }
    .button-row { display:flex; flex-wrap:wrap; gap:7px; }
    button {
      background:#153d47;
      color:#efffff;
      border:1px solid #31747a;
      border-radius:7px;
      padding:8px 11px;
      cursor:pointer;
      font:inherit;
      font-size:12px;
    }
    button:hover { background:#1b5960; }
    button.secondary {
      background:#17232d;
      border-color:#3b4b58;
    }
    button:focus-visible,
    input:focus-visible,
    select:focus-visible {
      outline:2px solid #78e0d1;
      outline-offset:2px;
    }
    .live-readout {
      margin-top:12px;
      padding:10px;
      background:#0a1118;
      border-radius:8px;
      color:#b7c5cf;
      font-size:12px;
      line-height:1.65;
    }
    .below {
      margin-top:16px;
      display:grid;
      grid-template-columns:1fr;
      gap:14px;
    }
    .results {
      display:grid;
      grid-template-columns:repeat(4,minmax(0,1fr));
      gap:9px;
    }
    .metric {
      padding:11px 12px;
      background:#101a23;
      border:1px solid #253541;
      border-radius:9px;
    }
    .metric .k {
      color:#94a6b4;
      font-size:11px;
      margin-bottom:4px;
    }
    .metric .v {
      color:#eff7fa;
      font-size:15px;
      font-variant-numeric:tabular-nums;
    }
    .equation {
      font-family:Georgia,serif;
      font-size:20px;
      color:#f3d27a;
      margin:7px 0;
    }
    .info-card {
      padding:15px 17px;
      line-height:1.55;
      color:#b5c2cb;
      font-size:13px;
    }
    .plots {
      display:grid;
      grid-template-columns:repeat(2,minmax(0,1fr));
      gap:12px;
    }
    .plot-card { padding:10px 11px 8px; min-width:0; }
    .plot-title {
      margin:0 0 4px;
      font-size:13px;
      color:#dfe9ee;
    }
    .plot-host canvas {
      width:100% !important;
      height:auto !important;
      display:block;
    }
    @media (max-width:900px) {
      .main-grid { grid-template-columns:1fr; }
      #orbit-host { min-height:360px; }
    }
    @media (max-width:620px) {
      #kepler-app { padding:16px 11px 28px; }
      .plots { grid-template-columns:1fr; }
      .results { grid-template-columns:repeat(2,minmax(0,1fr)); }
      .control-panel { padding:13px; }
    }
  `);
  css.parent(document.head);

  const app = createDiv().id("kepler-app").parent(document.body);

  createElement("h1", "Marte e a equação de Kepler")
    .addClass("page-title")
    .parent(app);

  createP(
    "Marte parte do periélio. Acompanhe uma volta e observe como o ângulo percorrido em torno do Sol varia em intervalos de tempo iguais."
  ).addClass("lead").parent(app);

  const main = createDiv().addClass("main-grid").parent(app);
  const visual = createDiv().addClass("panel").parent(main);

  createElement("h2", "Órbita elíptica e posição instantânea")
    .addClass("panel-title")
    .parent(visual);

  createDiv(
    "A elipse é desenhada com o Sol em um foco. Arraste a área para deslocar a vista."
  ).addClass("subtle").parent(visual);

  const orbitHost = createDiv().id("orbit-host").parent(visual);
  mainCanvas = createCanvas(700, 500);
  mainCanvas.parent(orbitHost);

  const controls = createDiv()
    .addClass("panel control-panel")
    .parent(main);

  createElement("h2", "Controles")
    .addClass("panel-title")
    .parent(controls);

  createDiv(
    "Altere e para simular órbitas hipotéticas com o mesmo período. A 1×, uma volta dura 30 segundos."
  ).addClass("subtle").parent(controls);

  const presetWrap = createDiv().addClass("control-row").parent(controls);
  createDiv("Condição inicial de referência")
    .addClass("control-label")
    .parent(presetWrap);

  ui.preset = createSelect().parent(presetWrap);
  ui.preset.option("Marte · início no periélio", "A");
  ui.preset.option("Comparação · órbita circular", "B");
  ui.preset.option("Exploração livre", "livre");
  ui.preset.selected("A");
  ui.preset.attribute("aria-label","Condição inicial");
  ui.preset.changed(() => {
    const key = ui.preset.value();
    if (PRESETS[key]) setPreset(key);
  });

  ui.e = makeSlider(
    controls,
    "Excentricidade e (0 ≤ e < 1)",
    0,
    E_MAX,
    model.e,
    0.0000001,
    value => {
      model.e = Number(value);
      markFree();
      resetTime();
      updateReadouts();
    },
    value => Number(value).toFixed(7)
  );

  ui.M0 = makeSlider(
    controls,
    "Anomalia média inicial M₀ (graus)",
    0,
    360,
    degrees(model.M0),
    0.1,
    value => {
      model.M0 = radians(Number(value));
      markFree();
      resetTime();
      updateReadouts();
    },
    value => `${Number(value).toFixed(1)}°`
  );

  ui.omega = makeSlider(
    controls,
    "Orientação do periélio ω (graus)",
    0,
    360,
    model.omega,
    0.1,
    value => {
      model.omega = Number(value);
      markFree();
      redraw();
    },
    value => `${Number(value).toFixed(1)}°`
  );

  ui.phase = makeSlider(visual, "Tempo desde o início", 0, 10000, 0, 1,
    value => {
      isPlaying = false;
      simulationTime = orbitalPeriod() * value / 10000;
      updateReadouts();
    }, value => (orbitalPeriod()*value/10000).toFixed(2)+" dias");
  ui.readout = createDiv().addClass("live-readout").parent(visual);

  const viewSection = createDiv()
    .addClass("control-section")
    .parent(controls);

  createElement("h3", "Visualização e reprodução").parent(viewSection);

  ui.zoom = makeSlider(
    viewSection,
    "Zoom da vista (não altera o modelo)",
    0.50,
    1.50,
    zoomFactor,
    0.05,
    value => {
      zoomFactor = Number(value);
      redraw();
    },
    value => `${Number(value).toFixed(2)}×`
  );

  ui.speed = makeSlider(
    viewSection,
    "Velocidade de reprodução",
    0.05, 1, model.speed, 0.05,

    value => {
      model.speed = Number(value);
      updateReadouts();
    },
    value => `${Number(value).toFixed(2)}×`
  );

  const buttons = createDiv().addClass("button-row").parent(viewSection);
  ui.play = createButton("Reproduzir").parent(buttons);
  ui.pause = createButton("Pausar").addClass("secondary").parent(buttons);
  ui.restart = createButton("Reiniciar").addClass("secondary").parent(buttons);
  ui.center = createButton("Centralizar vista").addClass("secondary").parent(buttons);
  ui.restore = createButton("Restaurar padrão").addClass("secondary").parent(buttons);
  ui.export = createButton("Exportar órbita PNG").addClass("secondary").parent(buttons);
  ui.download = createButton("Baixar sketch.js completo").addClass("secondary").parent(buttons);

  ui.play.elt.addEventListener("click", () => {
    if (simulationTime >= orbitalPeriod()) simulationTime = 0;
    isPlaying = true;
    updateReadouts();
  });

  ui.pause.elt.addEventListener("click", () => {
    isPlaying = false;
    updateReadouts();
  });

  ui.restart.elt.addEventListener("click", () => {
    simulationTime = 0;
    isPlaying = false;
    updateReadouts();
    redraw();
  });

  ui.center.elt.addEventListener("click", () => {
    zoomFactor = 1;
    panX = 0;
    panY = 0;
    setSlider(ui.zoom, zoomFactor);
    redraw();
  });

  ui.restore.elt.addEventListener("click", restoreDefaults);
  ui.export.elt.addEventListener("click", () =>
    saveCanvas(mainCanvas, "equacao_de_kepler_orbita", "png")
  );
  ui.download.elt.addEventListener("click", downloadCompleteSketch);

  

  const below = createDiv().addClass("below").parent(app);
  const resultPanel = createDiv().addClass("panel").parent(below);

  createElement("h2", "Resultados instantâneos e parâmetros")
    .addClass("panel-title")
    .parent(resultPanel);

  ui.metrics = createDiv().addClass("results").parent(resultPanel);

  const equationPanel = createDiv().addClass("info-card").parent(below);
  createElement("strong", "Equação central").parent(equationPanel);
  createDiv("E − e sen(E) = M")
    .addClass("equation")
    .parent(equationPanel);

  createDiv(
    "M(t) = M₀ + nt cresce uniformemente. A anomalia excêntrica E é obtida pelo método de Newton, em radianos. Já a anomalia verdadeira ν e a distância r variam de forma não uniforme. A posição no plano orbital é [a(cos E − e), a√(1 − e²) sen E], depois rotacionada pela orientação ω."
  ).parent(equationPanel);

  createDiv(
    "Em T/4, M = 90° para a partida no periélio. Compare E e ν com M. Repita na órbita circular. Por que os três ângulos coincidem nesse caso?"
  ).style("margin-top", "8px").parent(equationPanel);

  createDiv("Usamos n = √(μ/a³), r = a(1 − e cos E) e v = √[μ(2/r − 1/a)]. O ângulo ν é medido no foco a partir do periélio. Os gráficos acumulam os ângulos ao longo da volta.").parent(equationPanel);
  createDiv('Modelo de dois corpos com semieixo maior e excentricidade fixos em cada simulação. Os valores de Marte vêm da <a style="color:#87cbff" href="https://ssd.jpl.nasa.gov/planets/approx_pos.html" target="_blank" rel="noopener">tabela 1 do JPL</a> (J2000). O tempo é relativo e ω orienta a elipse na tela. Os tamanhos dos astros são ilustrativos.').parent(equationPanel);
  const plotSection = createDiv().addClass("plots").parent(below);
  createPlot(plotSection, "x(t) — posição horizontal", "x", "posX");
  createPlot(plotSection, "y(t) — posição vertical", "y", "posY");
  createPlot(plotSection, "Anomalias M(t), E(t) e ν(t)", "ângulo (graus)", "angles");
  createPlot(plotSection, "Energia específica", "energia", "energy");

  createPlot(plotSection,"Distância ao Sol","UA","distance");
  createPlot(plotSection,"Velocidade orbital","km/s","speed");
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
  pg.canvas.style.setProperty("display","block","important");
  plotCanvases[key] = pg;
}

function markFree() {
  if (ui.preset && ui.preset.value() !== "livre") {
    ui.preset.selected("livre");
  }
}

function setPreset(key) {
  const preset = PRESETS[key];

  model.e = preset.e;
  model.M0 = preset.M0;
  model.omega = preset.omega;

  setSlider(ui.e, model.e);
  setSlider(ui.M0, degrees(model.M0));
  setSlider(ui.omega, model.omega);

  simulationTime = 0;
  isPlaying = false;
  updateReadouts();
  redraw();
}

function restoreDefaults() {
  model = {
    e: PRESETS.A.e,
    M0: PRESETS.A.M0,
    omega: PRESETS.A.omega,
    
    speed: 1.0
  };

  simulationTime = 0;
  isPlaying = false;
  zoomFactor = 1.0;
  panX = 0;
  panY = 0;

  ui.preset.selected("A");
  setSlider(ui.e, model.e);
  setSlider(ui.M0, degrees(model.M0));
  setSlider(ui.omega, model.omega);

  setSlider(ui.zoom, zoomFactor);
  setSlider(ui.speed, model.speed);

  updateReadouts();
  redraw();
}

function resetTime() {
  simulationTime = 0;
  isPlaying = false;
}

// 4. Animação, desenho e transformação entre modelo e tela
let lastFrameKey = "";
function draw() {
  if (isPlaying) {
    simulationTime += (deltaTime / 1000) * model.speed * orbitalPeriod()/30;

    if (simulationTime >= orbitalPeriod()) {
      simulationTime = orbitalPeriod();
      isPlaying = false;
    }

    if (!isPlaying || millis() - lastControlUpdate > 50) {
      updateReadouts();
      lastControlUpdate = millis();
    }
  }

  const frameKey = [width,height,model.e,model.M0,model.omega,simulationTime,zoomFactor,panX,panY].join("|");
  if (lastFrameKey===frameKey) return;
  lastFrameKey=frameKey;
  drawOrbit();
  drawAllPlots();
}

function drawOrbit() {
  const w = width;
  const h = height;

  background("#000");

  noStroke();
  fill("#d9e3ea");
  textAlign(LEFT, TOP);
  textSize(13);
  text("Plano orbital · referencial heliocêntrico", 18, 15);

  fill("#94a7b5");
  textSize(11);
  text("e = "+model.e.toFixed(7)+"    t = "+simulationTime.toFixed(2)+" dias",18,36);
  const margin = { left: 42, right: 30, top: 76, bottom: 42 };
  const bounds = orbitBounds(model.e, radians(model.omega));
  const worldW = Math.max(bounds.maxX - bounds.minX, 0.01);
  const worldH = Math.max(bounds.maxY - bounds.minY, 0.01);

  const scale =
    Math.min(
      (w - margin.left - margin.right) / worldW,
      (h - margin.top - margin.bottom) / worldH
    ) * 0.88 * zoomFactor;

  const centerWorldX = 0.5 * (bounds.minX + bounds.maxX);
  const centerWorldY = 0.5 * (bounds.minY + bounds.maxY);
  const centerScreenX = 0.5 * (margin.left + w - margin.right) + panX;
  const centerScreenY = 0.5 * (margin.top + h - margin.bottom) + panY;

  const toScreen = (x, y) => ({
    x: centerScreenX + (x - centerWorldX) * scale,
    y: centerScreenY - (y - centerWorldY) * scale
  });

  // Grade visual e eixos físicos.
  stroke("#1b2a35");
  strokeWeight(1);

  for (let i = 0; i <= 8; i++) {
    const gx = margin.left + i * (w - margin.left - margin.right) / 8;
    const gy = margin.top + i * (h - margin.top - margin.bottom) / 8;

    line(gx, margin.top, gx, h - margin.bottom);
    line(margin.left, gy, w - margin.right, gy);
  }

  const origin = toScreen(0, 0);

  stroke("#647583");
  strokeWeight(1);

  if (origin.x > margin.left && origin.x < w - margin.right) {
    line(origin.x, margin.top, origin.x, h - margin.bottom);
  }

  if (origin.y > margin.top && origin.y < h - margin.bottom) {
    line(margin.left, origin.y, w - margin.right, origin.y);
  }

  // Elipse fechada em um foco.
  noFill();
  stroke("#62b4f0");
  strokeWeight(2);
  beginShape();

  for (let i = 0; i <= 360; i++) {
    const E = TAU * i / 360;
    const point = orbitalPoint(E, model.e, radians(model.omega));
    const screenPoint = toScreen(point.x, point.y);
    vertex(screenPoint.x, screenPoint.y);
  }

  endShape();

  // Periastro e afélio.
  const periPoint = orbitalPoint(0, model.e, radians(model.omega));
  const apoPoint = orbitalPoint(Math.PI, model.e, radians(model.omega));
  const peri = toScreen(periPoint.x, periPoint.y);
  const apo = toScreen(apoPoint.x, apoPoint.y);

  noStroke();
  fill("#e4aa54");
  circle(peri.x, peri.y, 8);

  fill("#71808a");
  circle(apo.x, apo.y, 7);

  fill("#d9e3ea");
  textSize(11);
  textAlign(LEFT, CENTER);
  if(model.e>0){
    textAlign(CENTER,CENTER);
    text("Periélio",constrain(peri.x,23,w-23),peri.y-18);
    text("Afélio",constrain(apo.x,22,w-22),apo.y-18);
  }

  // Raio vetor e posições dos corpos no mesmo instante.
  const state = currentState();
  const currentPoint = toScreen(state.x, state.y);

  stroke("#d9c07b");
  strokeWeight(1.5);
  line(origin.x, origin.y, currentPoint.x, currentPoint.y);

  noStroke();
  fill("#f3c969");
  circle(origin.x, origin.y, 13);
  fill("#fff1b7");
  circle(origin.x, origin.y, 5);

  fill("#ff8764");
  circle(currentPoint.x, currentPoint.y, 13);
  textAlign(CENTER,CENTER);
  fill("#ffd870");
  text("Sol",origin.x,origin.y+17);
  fill("#ffab90");
  text(model.e===PRESETS.A.e ? "Marte" : "Planeta",constrain(currentPoint.x,26,w-26),currentPoint.y+18);
  fill("#bacad6");
  textAlign(LEFT,BOTTOM);
  text("r = "+state.r.toFixed(4)+" UA     v = "+(Math.hypot(state.vx,state.vy)*V).toFixed(2)+" km/s",12,h-8);
}

function orbitalPoint(E, e, omega) {
  const a = A_ORBITAL;
  const b = a * Math.sqrt(1 - e * e);
  const xp = a * (Math.cos(E) - e);
  const yp = b * Math.sin(E);

  return {
    x: Math.cos(omega) * xp - Math.sin(omega) * yp,
    y: Math.sin(omega) * xp + Math.cos(omega) * yp
  };
}

function orbitBounds(e, omega) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i <= 360; i++) {
    const point = orbitalPoint(TAU * i / 360, e, omega);
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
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

function mouseReleased() {
  dragStart = null;
}

// 5. Gráficos temporais sincronizados
function dataForPlots() {
  const count = 361;
  const T = orbitalPeriod();
  const times = [];
  const states = [];

  for (let i = 0; i < count; i++) {
    const t = T * i / (count - 1);
    times.push(t);
    states.push(stateAtTime(t));
  }

  return { times, states, M:states.map(s=>s.M), E:states.map(s=>s.E), nu:states.map(s=>s.nu) };

}

function drawAllPlots() {
  const data = dataForPlots();
  // Insira a amostra instantânea para que o marcador coincida com o relógio.
  const k = Math.round(simulationTime/orbitalPeriod()*(data.times.length-1));
  const now = currentState();
  data.times[k]=simulationTime;
  data.states[k]=now;
  for(const angle of ["M","E","nu"]) data[angle][k]=now[angle];
  drawLinePlot(plotCanvases.distance,"UA",data.times,[{values:data.states.map(s=>s.r),color:"#61b6f3",label:"r(t)"}],simulationTime);
  drawLinePlot(plotCanvases.speed,"km/s",data.times,[{values:data.states.map(s=>V*Math.hypot(s.vx,s.vy)),color:"#ff8764",label:"v(t)"}],simulationTime);

  drawLinePlot(
    plotCanvases.posX,
    "x (UA)",
    data.times,
    [{ values: data.states.map(state => state.x), color: "#61b6f3", label: "x(t)" }],
    simulationTime
  );

  drawLinePlot(
    plotCanvases.posY,
    "y (UA)",
    data.times,
    [{ values: data.states.map(state => state.y), color: "#55d0b8", label: "y(t)" }],
    simulationTime
  );

  drawLinePlot(
    plotCanvases.angles,
    "graus",
    data.times,
    [
      { values: data.M.map(degrees), color: "#e7bd65", label: "M" },
      { values: data.E.map(degrees), color: "#67b5f1", label: "E" },
      { values: data.nu.map(degrees), color: "#c48af0", label: "ν" }
    ],
    simulationTime
  );

  drawLinePlot(
    plotCanvases.energy,
    "km²/s²",
    data.times,
    [
      { values: data.states.map(state => state.kinetic*V*V), color: "#61b6f3", label: "K" },
      { values: data.states.map(state => state.potential*V*V), color: "#ed926b", label: "U" },
      { values: data.states.map(state => state.energy*V*V), color: "#58d0aa", label: "ε = K + U" }
    ],
    simulationTime
  );
}

function drawLinePlot(pg, yLabel, times, series, markerTime) {
  if (!pg) return;

  const w = pg.width;
  const h = pg.height;
  pg.background("#0e151d");

  const L = 65;
  const R = 27;
  const T = 28;
  const B = 43;
  const pw = w - L - R;
  const ph = h - T - B;

  let ymin = Infinity;
  let ymax = -Infinity;

  for (const lineSeries of series) {
    for (const value of lineSeries.values) {
      ymin = Math.min(ymin, value);
      ymax = Math.max(ymax, value);
    }
  }

  if (!Number.isFinite(ymin) || !Number.isFinite(ymax)) return;
  if (Math.abs(ymax - ymin) < 1e-9) {
    ymin -= 1;
    ymax += 1;
  }

  const pad = (ymax - ymin) * 0.09;
  ymin -= pad;
  ymax += pad;

  const X = t => L + (t / orbitalPeriod()) * pw;
  const Y = value => T + ph - (value - ymin) / (ymax - ymin) * ph;

  pg.stroke("#22313d");
  pg.strokeWeight(1);
  pg.textSize(15);
  pg.textAlign(RIGHT, CENTER);
  pg.fill("#91a1ad");

  for (let i = 0; i <= 4; i++) {
    const yy = T + ph * i / 4;
    pg.line(L, yy, w - R, yy);
    const value = ymax - (ymax - ymin) * i / 4;
    pg.noStroke();
    pg.text(value.toFixed(Math.abs(ymax - ymin) < 2 ? 2 : 1), L - 6, yy);
    pg.stroke("#22313d");
  }

  for (let i = 0; i <= 4; i++) {
    const xx = L + pw * i / 4;
    pg.line(xx, T, xx, T + ph);
    pg.noStroke();
    pg.textAlign(CENTER, TOP);
    pg.text((orbitalPeriod() * i / 4).toFixed(1), xx, T + ph + 5);
    pg.stroke("#22313d");
  }

  pg.noFill();

  for (const lineSeries of series) {
    pg.stroke(lineSeries.color);
    pg.strokeWeight(2);
    pg.beginShape();

    for (let i = 0; i < lineSeries.values.length; i++) {
      pg.vertex(X(times[i]), Y(lineSeries.values[i]));
    }

    pg.endShape();
  }

  const index = Math.max(
    0,
    Math.min(
      times.length - 1,
      Math.round(markerTime / orbitalPeriod() * (times.length - 1))
    )
  );

  for (const lineSeries of series) {
    pg.noStroke();
    pg.fill(lineSeries.color);
    pg.circle(X(times[index]), Y(lineSeries.values[index]), 7);
  }

  pg.noStroke();
  pg.fill("#dbe5eb");
  pg.textAlign(LEFT, TOP);
  pg.textSize(15);
  pg.text(yLabel, 5, 5);

  let legendX = L+20;

  for (const lineSeries of series) {
    pg.fill(lineSeries.color);
    pg.textAlign(LEFT, TOP);
    pg.text(lineSeries.label, legendX, 5);
    legendX += pg.textWidth(lineSeries.label) + 22;
  }

  pg.fill("#9eacb7");
  pg.textAlign(CENTER, BOTTOM);
  pg.text("t (dias)", L + pw / 2, h - 2);
}

function updateReadouts() {
  if (!ui.readout || !ui.metrics) return;

  const state = currentState();
  const n = Math.sqrt(MU / Math.pow(A_ORBITAL, 3));
  const f = (x,d=2)=>x.toFixed(d).replace(".",",");
  const speed = Math.hypot(state.vx,state.vy)*V;
  const residual = Math.abs(state.E-model.e*Math.sin(state.E)-state.M);
  setSlider(ui.phase,10000*simulationTime/orbitalPeriod());
  ui.readout.html("<b>"+(isPlaying?"Em movimento":simulationTime>=orbitalPeriod()?"Volta completa":"Pausado")+
    "</b> · "+f(simulationTime)+" dias<br>M = "+f(degrees(state.M))+"°　 E = "+f(degrees(state.E))+"°　 ν = "+f(degrees(state.nu))+
    "°<br>r = "+f(state.r,5)+" UA　 v = "+f(speed,3)+" km/s");
  const metrics = [
    ["Excentricidade e",f(model.e,7)],
    ["Semieixo maior a",f(A_ORBITAL,8)+" UA"],
    ["Período T",f(orbitalPeriod(),3)+" dias"],
    ["Movimento médio n",f(degrees(n),6)+" °/dia"],
    ["Distância mínima",f(A_ORBITAL*(1-model.e),5)+" UA"],
    ["Distância máxima",f(A_ORBITAL*(1+model.e),5)+" UA"],
    ["x(t)",f(state.x,5)+" UA"],["y(t)",f(state.y,5)+" UA"],
    ["Energia específica ε",f(state.energy*V*V,4)+" km²/s²"],
    ["Momento angular específico h",((state.x*state.vy-state.y*state.vx)*AU*V).toExponential(6)+" km²/s"],
    ["Correção E − M",f(degrees(state.E-state.M),4)+"°"],
    ["|E − e sen E − M|",residual.toExponential(2)+" rad"]
  ];

  ui.metrics.html(
    metrics.map(item =>
      `<div class="metric"><div class="k">${item[0]}</div>` +
      `<div class="v">${item[1]}</div></div>`
    ).join("")
  );
}

function windowResized() {
  const host = document.getElementById("orbit-host");

  if (host && mainCanvas) {
    const w = Math.max(210, Math.floor(host.clientWidth));
    const h = Math.max(360, Math.min(620, Math.floor(w * 0.95)));
    lastFrameKey = "";
    resizeCanvas(w, h);
  }
}

function keyPressed(){
  if (/INPUT|BUTTON|SELECT/.test(document.activeElement.tagName)) return;
  if(key===" "){
    if(simulationTime>=orbitalPeriod()) simulationTime=0;
    isPlaying=!isPlaying;
    updateReadouts();
    return false;
  }
  if(key==="r"||key==="R"){resetTime();updateReadouts();}
}

