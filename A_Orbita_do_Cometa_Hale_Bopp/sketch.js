/*
 * A ÓRBITA DO COMETA HALE-BOPP — Explorador didático em p5.js
 *
 * Modelo relativo Sol–cometa Hale-Bopp, no SI:
 *   r¨ = -μ r/|r|³
 *   μ ≃ GM_Sol (massa do cometa desprezível)
 *
 * Integração adaptativa Dormand–Prince 5(4), com detecção numérica do retorno
 * à semirreta inicial para medir o período das órbitas fechadas.
 *
 * Elementos orbitais de referência aproximados da página NASA NSSDC de Hale-Bopp
 * (https://nssdc.gsfc.nasa.gov/planetary/halebopp.html).
 * O período kepleriano calculado com q e e arredondados não inclui perturbações
 * planetárias nem forças não gravitacionais sobre o cometa.
 * O modelo mantém a aproximação newtoniana planar de dois corpos.
 */

// -----------------------------------------------------------------------------
// 1. Constantes, parâmetros e estado
// -----------------------------------------------------------------------------
const G = 6.67430e-11;
const GM_SOL = 1.32712440041279419e20;
const MU = GM_SOL; // aproximação de partícula-teste: massa do cometa desprezível frente à solar

const AU = 149597870700; // m
const E_REF = 0.9951; // excentricidade aproximada indicada para Hale-Bopp
const Q_REF = 0.9141 * AU; // distância de periélio aproximada, NASA NSSDC, em m
const A_REF = Q_REF / (1 - E_REF); // semieixo maior coerente com q = a(1-e)
const R0 = [Q_REF, 0]; // condição inicial no periélio, m
const SECONDS_PER_YEAR = 365.25 * 86400;
const MILLION_KM_PER_METER = 1e-9;
const COLLISION_LIMIT = 1e6; // m; evita avaliar a singularidade r = 0

const VC = Math.sqrt(MU / R0[0]);
const VESC = Math.sqrt(2 * MU / R0[0]);
const ORIGINAL_FACTOR = Math.sqrt(1 + E_REF); // v no periélio / v_c local em R0

const DEFAULTS = {
  factor: ORIGINAL_FACTOR,
  progress: 0,
  speed: 0.4,
  zoom: 1.00
};

const COLORS = {
  background: "#070b10",
  panel: "#0d151d",
  border: "#293947",
  grid: "#263640",
  text: "#e0e7ed",
  muted: "#a8b5bf",
  blue: "#58a6e8",
  copper: "#e2835e",
  green: "#63c7a5",
  gold: "#f2d36b",
  purple: "#b88be8",
  white: "#f4f7f8"
};

let controls = { ...DEFAULTS };
let simulation = null;
let lawTests = [];
let timeNow = 0;
let playing = false;
let lastFrame = 0;
let orbitCanvas;
let viewCamera = { zoom: 1, dx: 0, dy: 0, dragging: false, px: 0, py: 0 };
let currentStatus = "Pronto para explorar.";
let lastPlotRefresh = 0;
let cachedBoundsSamples = null;
let cachedOrbitBounds = null;

// -----------------------------------------------------------------------------
// 2. Modelo matemático, invariantes e elementos orbitais
// -----------------------------------------------------------------------------
function derivative(state) {
  const x = state[0];
  const vx = state[1];
  const y = state[2];
  const vy = state[3];
  const r = Math.hypot(x, y);

  if (!Number.isFinite(r) || r < COLLISION_LIMIT) return null;

  const f = -MU / (r * r * r);
  return [vx, f * x, vy, f * y];
}

function addScaled(base, terms, h) {
  const out = base.slice();
  for (const [weight, vector] of terms) {
    for (let i = 0; i < out.length; i++) out[i] += h * weight * vector[i];
  }
  return out;
}

// Um passo Dormand–Prince 5(4), com estimativa embutida do erro local.
function dp54Step(y, h) {
  const k1 = derivative(y);
  if (!k1) return null;

  const k2 = derivative(addScaled(y, [[1 / 5, k1]], h));
  const k3 = derivative(addScaled(y, [[3 / 40, k1], [9 / 40, k2]], h));
  const k4 = derivative(addScaled(y, [
    [44 / 45, k1], [-56 / 15, k2], [32 / 9, k3]
  ], h));
  const k5 = derivative(addScaled(y, [
    [19372 / 6561, k1], [-25360 / 2187, k2],
    [64448 / 6561, k3], [-212 / 729, k4]
  ], h));
  const k6 = derivative(addScaled(y, [
    [9017 / 3168, k1], [-355 / 33, k2],
    [46732 / 5247, k3], [49 / 176, k4], [-5103 / 18656, k5]
  ], h));

  if (!k2 || !k3 || !k4 || !k5 || !k6) return null;

  const y5 = addScaled(y, [
    [35 / 384, k1], [500 / 1113, k3], [125 / 192, k4],
    [-2187 / 6784, k5], [11 / 84, k6]
  ], h);
  const k7 = derivative(y5);
  if (!k7) return null;

  const y4 = addScaled(y, [
    [5179 / 57600, k1], [7571 / 16695, k3], [393 / 640, k4],
    [-92097 / 339200, k5], [187 / 2100, k6], [1 / 40, k7]
  ], h);

  let error = 0;
  const atol = [1e-3, 1e-9, 1e-3, 1e-9];
  for (let i = 0; i < y.length; i++) {
    const scale = atol[i] + 1e-11 * Math.max(Math.abs(y[i]), Math.abs(y5[i]));
    error = Math.max(error, Math.abs(y5[i] - y4[i]) / scale);
  }
  return { state: y5, error };
}

function invariants(state) {
  const x = state[0], vx = state[1], y = state[2], vy = state[3];
  const r = Math.hypot(x, y);
  const K = (vx * vx + vy * vy) / 2;
  const U = -MU / r;
  return { K, U, energy: K + U, h: x * vy - y * vx, r };
}

function orbitalElements(state) {
  const inv = invariants(state);
  const { energy, h, r } = inv;
  const vx = state[1], vy = state[3];
  const ev = [
    h * vy / MU - state[0] / r,
    -h * vx / MU - state[2] / r
  ];
  const e = Math.hypot(ev[0], ev[1]);
  const p = h * h / MU;
  const result = {
    e, ev, p, eps: energy, h, a: null, b: null,
    rp: null, ra: null, T: null, type: "Radial"
  };

  if (Math.abs(h) < 1e-13 * Math.sqrt(MU * r)) return result;

  result.rp = p / (1 + e);
  if (Math.abs(energy) <= 1e-13 * MU / r) {
    result.type = "Parábola";
    return result;
  }

  const a = -MU / (2 * energy);
  result.a = a;
  result.b = Math.sqrt(Math.abs(a) * p);

  if (energy > 0) {
    result.type = "Hipérbole";
  } else {
    result.type = e < 1e-12 ? "Circunferência" : "Elipse";
    result.ra = a * (1 + e);
    result.T = 2 * Math.PI * Math.sqrt(a * a * a / MU);
  }
  return result;
}

function interpolateState(a, b, q) {
  return a.map((value, i) => value + q * (b[i] - value));
}

function eventValue(state) {
  // Produto vetorial r0 × r(t): zero quando a posição volta à linha inicial.
  return R0[0] * state[2] - R0[1] * state[0];
}

// -----------------------------------------------------------------------------
// 3. Integração adaptativa, retorno orbital e amostragem
// -----------------------------------------------------------------------------
function integrateOrbit(factor) {
  const initialSpeed = factor * VC;
  const initial = [R0[0], 0, R0[1], initialSpeed]; // orientação direta no plano orbital esquemático
  const elements = orbitalElements(initial);
  const closed = elements.T !== null;
  const maximumTime = closed ? 1.2 * elements.T : 4 * R0[0] / VC;

  let t = 0;
  let state = initial.slice();
  let hStep = Math.min(1200, maximumTime / 500);
  const accepted = [{ t, state: state.slice() }];
  let returnTime = null;
  let previousState = state.slice();
  let previousTime = 0;
  let previousEvent = eventValue(previousState);
  let steps = 0;

  while (t < maximumTime && steps < 180000) {
    steps++;
    hStep = Math.min(hStep, maximumTime - t);
    const result = dp54Step(state, hStep);

    if (!result || !Number.isFinite(result.error)) {
      hStep *= 0.25;
      if (hStep < 1e-7) break;
      continue;
    }

    if (result.error <= 1) {
      previousState = state.slice();
      previousTime = t;
      previousEvent = eventValue(previousState);

      t += hStep;
      state = result.state;
      accepted.push({ t, state: state.slice() });

      if (closed && t > 1e-7 * elements.T) {
        const currentEvent = eventValue(state);
        const direction = Math.sign(invariants(initial).h);
        const crossed = direction >= 0
          ? previousEvent < 0 && currentEvent >= 0
          : previousEvent > 0 && currentEvent <= 0;
        const sameRay = R0[0] * state[0] + R0[1] * state[2] > 0;

        if (crossed && sameRay) {
          const fraction = Math.abs(previousEvent) /
            Math.max(1e-300, Math.abs(previousEvent) + Math.abs(currentEvent));
          returnTime = previousTime + fraction * (t - previousTime);
          accepted[accepted.length - 1] = {
            t: returnTime,
            state: interpolateState(previousState, state, fraction)
          };
          break;
        }
      }

      const factorStep = result.error === 0
        ? 4
        : Math.max(0.2, Math.min(4, 0.9 * Math.pow(result.error, -0.2)));
      hStep *= factorStep;
    } else {
      hStep *= Math.max(0.1, 0.9 * Math.pow(result.error, -0.2));
    }

    hStep = Math.max(1e-6, Math.min(hStep, 2e7));
  }

  const duration = returnTime || (closed ? elements.T : maximumTime);
  const sim = { accepted, duration, elements, factor, returnTime, closed };
  return sim;
}

function stateAtSimulation(sim, time) {
  const rows = sim.accepted;
  if (time <= rows[0].t) return rows[0].state.slice();
  if (time >= rows[rows.length - 1].t) return rows[rows.length - 1].state.slice();

  let lo = 0, hi = rows.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (rows[mid].t <= time) lo = mid;
    else hi = mid;
  }

  const a = rows[lo], b = rows[hi];
  const q = (time - a.t) / Math.max(1e-30, b.t - a.t);
  return interpolateState(a.state, b.state, q);
}

function stateNow() {
  return stateAtSimulation(simulation, timeNow);
}

function resetSimulation() {
  simulation = integrateOrbit(controls.factor);
  timeNow = simulation.duration * controls.progress / 100;
  currentStatus = simulation.closed
    ? "Órbita fechada: a animação acompanha uma volta."
    : "Órbita aberta: a animação mostra um trecho finito, sem período orbital.";
  refreshReadouts();
  refreshPlots();
}

// -----------------------------------------------------------------------------
// 4. Construção da interface HTML e controles
// -----------------------------------------------------------------------------
function setup() {
  createInterface();
  const host = document.getElementById("orbit-host");
  orbitCanvas = createCanvas(Math.max(360, host.clientWidth || 760), Math.max(360, host.clientHeight || 520));
  orbitCanvas.parent(host);
  pixelDensity(1);
  textFont("system-ui, sans-serif");
  bindCometControls();

  simulation = integrateOrbit(controls.factor);
  timeNow = 0;
  calculateThirdLawTests();
  lastFrame = millis();
  refreshReadouts();
  refreshPlots();
}

function createInterface() {
  document.body.style.cssText =
    `margin:0;background:${COLORS.background};color:${COLORS.text};font-family:system-ui,sans-serif`;

  const style = document.createElement("style");
  style.textContent = `
    #halebopp-app{max-width:1500px;margin:auto;padding:20px;box-sizing:border-box;color:${COLORS.text};font:16px system-ui,sans-serif}
    #halebopp-app *{box-sizing:border-box}
    #halebopp-app h1{font-size:clamp(1.6rem,3vw,2.3rem);margin:0 0 8px}
    #halebopp-app h2{font-size:1.06rem;margin:0 0 10px}
    #halebopp-app h3{font-size:.96rem;margin:0 0 8px}
    #halebopp-app p{line-height:1.5;color:#bdc8d0;margin:8px 0}
    #halebopp-app .intro{margin:0 0 16px}
    #halebopp-app .layout{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:16px;align-items:stretch}
    #halebopp-app .card{background:#0a1118;border:1px solid ${COLORS.border};border-radius:12px;overflow:hidden}
    #halebopp-app .visual{padding:8px;min-width:0;display:flex;flex-direction:column}#halebopp-app #orbit-host{flex:1;min-height:0}
    #halebopp-app #orbit-host canvas{display:block;width:100%!important;height:auto!important;border-radius:8px}
    #halebopp-app .controls{padding:15px;position:sticky;top:12px}
    #halebopp-app .control{margin:12px 0}
    #halebopp-app label{display:block;font-weight:600;margin-bottom:5px}
    #halebopp-app .val{float:right;color:#a9d9ed;font-variant-numeric:tabular-nums}
    #halebopp-app input[type=range]{width:100%;accent-color:#57bfc0}
    #halebopp-app .limits{display:flex;justify-content:space-between;color:${COLORS.muted};font-size:.78rem;margin-top:3px}
    #halebopp-app .buttons{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}
    #halebopp-app button{color:${COLORS.text};background:#173543;border:1px solid #355563;border-radius:7px;padding:8px 10px;font:inherit;cursor:pointer}
    #halebopp-app button:hover{background:#215064}
    #halebopp-app .download-link{display:inline-block;color:${COLORS.text};background:#173543;border:1px solid #355563;border-radius:7px;padding:8px 10px;text-decoration:none;font-size:.9rem;margin:2px 0 8px}
    #halebopp-app .download-link:hover{background:#215064}
    #halebopp-app .download-link:focus-visible{outline:2px solid ${COLORS.gold};outline-offset:2px}
    #halebopp-app button:focus-visible,#halebopp-app input:focus-visible{outline:2px solid ${COLORS.gold};outline-offset:2px}
    #halebopp-app .status{min-height:40px;color:${COLORS.gold};font-size:.88rem;margin-top:10px}
    #halebopp-app .below{margin-top:16px;padding:15px}
    #halebopp-app .plots{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-top:16px}
    #halebopp-app .plot-card{background:${COLORS.panel};border:1px solid ${COLORS.border};border-radius:10px;padding:9px;min-width:0}
    #halebopp-app .plot-card canvas{display:block;width:100%;height:230px}
    #halebopp-app .plot-card.wide{grid-column:auto}
    #halebopp-app .readouts{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin:10px 0}
    #halebopp-app .chip{background:#111c25;border-radius:7px;padding:9px;font-size:.9rem}
    #halebopp-app table{width:100%;border-collapse:collapse;margin:10px 0;font-size:.9rem}
    #halebopp-app th,#halebopp-app td{padding:7px;border-bottom:1px solid #263640;text-align:right}
    #halebopp-app th:first-child,#halebopp-app td:first-child{text-align:left}
    #halebopp-app a{color:#8ecbf0}
    @media(max-width:980px){#halebopp-app .layout{grid-template-columns:1fr}#halebopp-app .controls{position:static}}
    @media(max-width:980px){#halebopp-app .plots{grid-template-columns:repeat(3,minmax(250px,1fr));overflow-x:auto}#halebopp-app .plot-card.wide{grid-column:auto}}@media(max-width:620px){#halebopp-app{padding:11px}}
  `;
  document.head.appendChild(style);

  const root = createDiv();
  root.id("halebopp-app");
  root.html(`
    <h1>A órbita do cometa Hale-Bopp</h1>
    <p class="intro">Explore a órbita elíptica quase parabólica de Hale-Bopp, com excentricidade aproximada 0,9951. A animação usa um modelo newtoniano de dois corpos no plano orbital, com a massa do cometa desprezível diante da massa solar.</p>
    <section class="layout" aria-label="Animação da órbita e controles">
      <div class="card visual"><div id="orbit-host"></div></div>
      <aside class="card controls">
        <h2>Condição inicial</h2>
        <a class="download-link" href="./sketch.js" download="sketch.js">Baixar sketch.js completo</a>
        <div class="control">
          <label for="factor">Rapidez inicial relativa v/v<sub>c</sub> <span class="val" id="factor-value"></span></label>
          <input id="factor" type="range" min="0.65" max="1.65" step="0.01">
          <div class="limits"><span>0,65</span><span>1,65 · passo 0,01</span></div>
        </div>
        <p>A posição inicial usa a distância de periélio aproximada de Hale-Bopp (${fmt(R0[0] * MILLION_KM_PER_METER, 3)} milhões de km do Sol). A velocidade inicial é tangente ao periélio e aponta no sentido direto do plano esquemático. Alterar a rapidez modifica os elementos orbitais resultantes.</p>
        <div class="buttons">
          <button id="escape">Selecionar escape</button>
          <button id="play">Reproduzir</button>
          <button id="pause">Pausar</button>
          <button id="restart">Reiniciar</button>
        </div>
        <div class="control">
          <label for="progress">Tempo da animação <span class="val" id="progress-value"></span></label>
          <input id="progress" type="range" min="0" max="100" step="0.1" value="0">
          <div class="limits"><span>0%</span><span>100%</span></div>
        </div>
        <div class="control">
          <label for="speed">Velocidade de reprodução <span class="val" id="speed-value"></span></label>
          <input id="speed" type="range" min="0.2" max="1" step="0.2" value="${DEFAULTS.speed}">
          <div class="limits"><span>0,2×</span><span>1,0× · passo 0,2×</span></div>
        </div>
        <div class="control">
          <label for="zoom">Zoom da vista orbital <span class="val" id="zoom-value"></span></label>
          <input id="zoom" type="range" min="0.20" max="1.00" step="0.05" value="${DEFAULTS.zoom}">
          <div class="limits"><span>0,20×</span><span>1,00× · passo 0,05×</span></div>
        </div>
        <div class="buttons">
          <button id="center">Centralizar</button>
          <button id="restore">Restaurar configuração inicial</button>
          <button id="png">Exportar órbita PNG</button>
        </div>
        <div class="status" id="status" role="status"></div>
      </aside>
    </section>

    <section class="card below">
      <h2>Gráficos da órbita</h2>
      <p>As posições e as energias usam anos e milhões de quilômetros. Para órbitas abertas, a janela mostra um trecho finito e não atribui período orbital.</p>
      <div class="plots">
        <div class="plot-card"><h3>Posição horizontal x(t)</h3><canvas id="plot-x"></canvas></div>
        <div class="plot-card"><h3>Posição vertical y(t)</h3><canvas id="plot-y"></canvas></div>
        <div class="plot-card wide"><h3>Conservação da energia específica</h3><canvas id="plot-energy"></canvas></div>
      </div>
    </section>

    <section class="card below">
      <h2>Resultados e modelo</h2>
      <div class="readouts" id="readouts"></div>
      <p id="current-state"></p>
      <p id="law-note"></p>
      <h3>Terceira lei — teste de sensibilidade do período</h3>
      <div id="third-law-table"></div>
      <h3>Referências orbitais aproximadas</h3>
      <p>Usamos q = 0,9141 au e e = 0,9951, valores aproximados publicados pelo NASA NSSDC. Eles dão a = q/(1 − e) ≈ 186,55 au e, no modelo isolado de dois corpos, um período kepleriano aproximado de 2.548 anos. Estimativas de retorno de Hale-Bopp podem diferir porque consideram elementos em épocas distintas e perturbações planetárias; estas não entram nesta integração. A inclinação orbital de cerca de 89,43° em relação à eclíptica também não é desenhada: a animação mostra o próprio plano orbital como plano x-y.</p>
      <div id="reference-table"></div>
      <h3>Como explorar</h3>
      <p>Compare v/v<sub>c</sub> = 0,90, o valor inicial e 1,15. Observe como a velocidade altera a excentricidade e o período. Selecione o limite de escape e compare o sinal da energia. Na órbita elíptica de referência, compare a rapidez e a distribuição do movimento entre periélio e afélio.</p>
      <p><strong>Hipóteses:</strong> dois corpos puntiformes isolados, gravitação newtoniana, movimento plano e unidades SI nos cálculos. Não são incluídas perturbações de outros planetas nem correções relativísticas.</p>
    </section>
  `);

  document.getElementById("factor").value = String(controls.factor);
  document.getElementById("speed").value = String(controls.speed);
  document.getElementById("zoom").value = String(controls.zoom);
  buildReferenceTable();
}

function bindCometControls() {
  const factor = document.getElementById("factor");
  factor.addEventListener("input", () => {
    controls.factor = Number(factor.value);
    updateReadoutText();
  });
  factor.addEventListener("change", () => {
    controls.factor = Number(factor.value);
    resetSimulation();
    calculateThirdLawTests();
  });

  document.getElementById("progress").addEventListener("input", e => {
    controls.progress = Number(e.target.value);
    timeNow = simulation.duration * controls.progress / 100;
    playing = false;
    refreshReadouts();
    refreshPlots();
  });
  document.getElementById("speed").addEventListener("input", e => {
    controls.speed = Number(e.target.value);
    refreshReadouts();
  });
  document.getElementById("zoom").addEventListener("input", e => {
    controls.zoom = Number(e.target.value);
    refreshReadouts();
  });

  document.getElementById("escape").addEventListener("click", () => {
    controls.factor = Math.SQRT2;
    document.getElementById("factor").value = String(controls.factor);
    resetSimulation();
  });
  document.getElementById("play").addEventListener("click", () => {
    if (controls.progress >= 100) controls.progress = 0;
    timeNow = simulation.duration * controls.progress / 100;
    playing = true;
    currentStatus = "Reprodução em andamento.";
    refreshReadouts();
  });
  document.getElementById("pause").addEventListener("click", () => {
    playing = false;
    currentStatus = "Animação pausada.";
    refreshReadouts();
  });
  document.getElementById("restart").addEventListener("click", () => {
    controls.progress = 0;
    timeNow = 0;
    playing = false;
    refreshReadouts();
    refreshPlots();
  });
  document.getElementById("restore").addEventListener("click", () => {
    controls = { ...DEFAULTS };
    playing = false;
    viewCamera = { zoom: 1, dx: 0, dy: 0, dragging: false, px: 0, py: 0 };
    document.getElementById("factor").value = String(controls.factor);
    document.getElementById("progress").value = "0";
    document.getElementById("speed").value = String(controls.speed);
    document.getElementById("zoom").value = String(controls.zoom);
    resetSimulation();
    calculateThirdLawTests();
  });
  document.getElementById("center").addEventListener("click", () => {
    viewCamera.dx = 0;
    viewCamera.dy = 0;
    viewCamera.zoom = controls.zoom = 1;
    document.getElementById("zoom").value = "1";
    refreshReadouts();
  });
  document.getElementById("png").addEventListener("click", () => saveCanvas("orbita-cometa-hale-bopp", "png"));
}

// -----------------------------------------------------------------------------
// 5. Animação e transformação de coordenadas
// -----------------------------------------------------------------------------
function draw() {
  const now = millis();
  const dt = Math.min(0.1, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;

  if (playing) {
    timeNow += dt * controls.speed * simulation.duration / 12;
    if (timeNow >= simulation.duration) {
      timeNow = simulation.duration;
      controls.progress = 100;
      playing = false;
      currentStatus = "Animação concluída.";
    } else {
      controls.progress = 100 * timeNow / simulation.duration;
    }
    document.getElementById("progress").value = String(controls.progress);
  }

  drawOrbitScene();
  updateReadoutText();
  if (now - lastPlotRefresh > 90) refreshPlots();
}

function windowResized() {
  const host = document.getElementById("orbit-host");
  if (host && orbitCanvas) {
    resizeCanvas(Math.max(320, host.clientWidth || 760), Math.max(360, host.clientHeight || 520));
    refreshPlots();
  }
}

function sceneBounds() {
  // Ajusta o enquadramento aos limites x/y realmente percorridos. Usar apenas
  // o maior raio em torno do Sol desperdiçava largura para a órbita alongada.
  if (simulation && simulation.accepted === cachedBoundsSamples && cachedOrbitBounds) {
    return cachedOrbitBounds;
  }
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  for (const row of simulation.accepted) {
    const x = row.state[0], y = row.state[2];
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  // Margem mínima para estados degenerados e para manter o Sol dentro da vista.
  if (!Number.isFinite(minX) || !Number.isFinite(maxX)) {
    minX = -R0[0]; maxX = R0[0];
    minY = -R0[0]; maxY = R0[0];
  }
  if (maxX - minX < 1) { minX -= R0[0] * 0.05; maxX += R0[0] * 0.05; }
  if (maxY - minY < 1) { minY -= R0[0] * 0.05; maxY += R0[0] * 0.05; }
  cachedBoundsSamples = simulation ? simulation.accepted : null;
  cachedOrbitBounds = { minX, maxX, minY, maxY,
    centerX: (minX + maxX) / 2, centerY: (minY + maxY) / 2 };
  return cachedOrbitBounds;
}

function sceneScale() {
  const bounds = sceneBounds();
  const marginX = Math.max(48, width * 0.055);
  const marginY = 60;
  const spanX = bounds.maxX - bounds.minX;
  const spanY = bounds.maxY - bounds.minY;
  const fitX = (width - 2 * marginX) / spanX;
  const fitY = (height - 2 * marginY) / spanY;
  return Math.max(1e-12, Math.min(fitX, fitY) * controls.zoom);
}

function toScreen(x, y, scale) {
  const bounds = sceneBounds();
  const cx = width / 2 + viewCamera.dx;
  const cy = height / 2 + viewCamera.dy;
  return [cx + (x - bounds.centerX) * scale, cy - (y - bounds.centerY) * scale];
}

function mousePressed() {
  const x = mouseX, y = mouseY;
  if (x >= 0 && x <= width && y >= 0 && y <= height) {
    viewCamera.dragging = true;
    viewCamera.px = x;
    viewCamera.py = y;
  }
}

function mouseDragged() {
  if (!viewCamera.dragging) return;
  viewCamera.dx += mouseX - viewCamera.px;
  viewCamera.dy += mouseY - viewCamera.py;
  viewCamera.px = mouseX;
  viewCamera.py = mouseY;
}

function mouseReleased() {
  viewCamera.dragging = false;
}

// -----------------------------------------------------------------------------
// 6. Desenho da animação física
// -----------------------------------------------------------------------------
function drawOrbitScene() {
  background(COLORS.background);
  const scale = sceneScale();
  const center = toScreen(0, 0, scale);
  const current = stateNow();
  const currentPoint = toScreen(current[0], current[2], scale);

  noStroke();
  fill(COLORS.panel);
  rect(0, 0, width, height, 10);
  stroke(COLORS.border);
  noFill();
  rect(1, 1, width - 2, height - 2, 10);

  // Grade e eixos do plano orbital.
  stroke(COLORS.grid);
  strokeWeight(1);
  line(24, center[1], width - 24, center[1]);
  line(center[0], 35, center[0], height - 38);
  noStroke();
  fill(COLORS.muted);
  textSize(12);
  text("x", width - 30, center[1] - 10);
  text("y", center[0] + 7, 44);

  // Trajetória numérica completa, em tom discreto.
  noFill();
  stroke(COLORS.blue);
  strokeWeight(1.4);
  drawingContext.globalAlpha = 0.28;
  beginShape();
  for (const row of simulation.accepted) {
    const point = toScreen(row.state[0], row.state[2], scale);
    vertex(point[0], point[1]);
  }
  endShape();
  drawingContext.globalAlpha = 1;

  // Para órbitas fechadas, sobrepõe a cônica prevista pelos elementos orbitais.
  const el = simulation.elements;
  if (el.type === "Elipse" || el.type === "Circunferência") {
    const P = el.e > 1e-12 ? [el.ev[0] / el.e, el.ev[1] / el.e] : [1, 0];
    const signH = Math.sign(el.h) || 1;
    const Q = [-signH * P[1], signH * P[0]];
    noFill();
    stroke(COLORS.copper);
    strokeWeight(1.3);
    drawingContext.setLineDash([6, 5]);
    beginShape();
    for (let i = 0; i <= 360; i++) {
      const E = 2 * Math.PI * i / 360;
      const X = el.a * (Math.cos(E) - el.e);
      const Y = el.b * Math.sin(E);
      const px = X * P[0] + Y * Q[0];
      const py = X * P[1] + Y * Q[1];
      const point = toScreen(px, py, scale);
      vertex(point[0], point[1]);
    }
    endShape();
    drawingContext.setLineDash([]);
  }

  // Trecho percorrido até o instante atual.
  const path = simulation.accepted;
  let lo = 0, hi = path.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (path[mid].t <= timeNow) lo = mid;
    else hi = mid;
  }
  noFill();
  stroke(COLORS.blue);
  strokeWeight(2.5);
  beginShape();
  for (let i = 0; i <= lo; i++) {
    const point = toScreen(path[i].state[0], path[i].state[2], scale);
    vertex(point[0], point[1]);
  }
  vertex(currentPoint[0], currentPoint[1]);
  endShape();

  // Sol, foco oposto da elipse, vetor raio e cometa Hale-Bopp.
  const sun = toScreen(0, 0, scale);
  fill(COLORS.copper);
  stroke(COLORS.white);
  strokeWeight(1);
  circle(sun[0], sun[1], 16);
  noStroke();
  fill(COLORS.text);
  text("Sol", sun[0] + 11, sun[1] - 9);

  if (el.type === "Elipse") {
    const P = [el.ev[0] / el.e, el.ev[1] / el.e];
    const secondFocus = toScreen(-2 * el.a * el.e * P[0], -2 * el.a * el.e * P[1], scale);
    fill(COLORS.muted);
    circle(secondFocus[0], secondFocus[1], 7);
    text("outro foco", secondFocus[0] + 6, secondFocus[1] + 13);
  }

  stroke(COLORS.muted);
  strokeWeight(1);
  line(sun[0], sun[1], currentPoint[0], currentPoint[1]);
  fill(COLORS.blue);
  stroke(COLORS.white);
  strokeWeight(1.2);
  circle(currentPoint[0], currentPoint[1], 12);

  noStroke();
  fill(COLORS.text);
  textAlign(LEFT, TOP);
  textSize(14);
  text("Órbita do cometa Hale-Bopp — Sol no foco", 14, 12);
  textSize(12);
  fill(COLORS.muted);
  const inv = invariants(current);
  const timeYears = timeNow / SECONDS_PER_YEAR;
  text(
    `${el.type} · e = ${fmt(el.e, 5)} · t = ${fmt(timeYears, 3)} anos · r = ${fmt(inv.r * MILLION_KM_PER_METER, 3)} milhões de km`,
    14, 33
  );
  text("Arraste para deslocar a vista. O zoom altera apenas a exibição.", 14, height - 22);
}

// -----------------------------------------------------------------------------
// 7. Gráficos HTML Canvas
// -----------------------------------------------------------------------------
function fmt(value, digits = 3) {
  if (!Number.isFinite(value)) return "—";
  return Number(value).toLocaleString("pt-BR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  });
}

function preparePlot(id) {
  const canvas = document.getElementById(id);
  if (!canvas) return null;
  const cssWidth = Math.max(280, canvas.clientWidth || 420);
  const cssHeight = Math.max(180, canvas.clientHeight || 230);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(cssWidth * dpr) ||
      canvas.height !== Math.round(cssHeight * dpr)) {
    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssWidth, cssHeight);
  return { canvas, ctx, w: cssWidth, h: cssHeight };
}

function drawPlot(id, title, series, xLabel, yLabel, options = {}) {
  const plot = preparePlot(id);
  if (!plot) return;
  const { ctx, w, h } = plot;
  const margin = { left: 54, right: 14, top: 18, bottom: 37 };
  const pw = w - margin.left - margin.right;
  const ph = h - margin.top - margin.bottom;

  const points = series.flatMap(s => s.points || []).filter(p =>
    Number.isFinite(p.x) && Number.isFinite(p.y)
  );
  if (!points.length) {
    ctx.fillStyle = COLORS.muted;
    ctx.fillText("Sem dados para esta representação.", 14, 30);
    return;
  }

  let xmin = options.xmin ?? Math.min(...points.map(p => p.x));
  let xmax = options.xmax ?? Math.max(...points.map(p => p.x));
  let ymin = options.ymin ?? Math.min(...points.map(p => p.y));
  let ymax = options.ymax ?? Math.max(...points.map(p => p.y));
  if (xmin === xmax) { xmin -= 1; xmax += 1; }
  if (ymin === ymax) { ymin -= 1; ymax += 1; }
  const xpad = (xmax - xmin) * (options.xpad ?? 0.04);
  const ypad = (ymax - ymin) * (options.ypad ?? 0.10);
  if (options.xmin === undefined) { xmin -= xpad; xmax += xpad; }
  if (options.ymin === undefined) { ymin -= ypad; ymax += ypad; }

  const sx = x => margin.left + (x - xmin) / (xmax - xmin) * pw;
  const sy = y => margin.top + ph - (y - ymin) / (ymax - ymin) * ph;

  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  ctx.fillStyle = COLORS.muted;
  ctx.font = "10px system-ui, sans-serif";

  for (let i = 0; i <= 4; i++) {
    const gx = margin.left + pw * i / 4;
    const gy = margin.top + ph * i / 4;
    ctx.beginPath(); ctx.moveTo(gx, margin.top); ctx.lineTo(gx, margin.top + ph); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(margin.left, gy); ctx.lineTo(margin.left + pw, gy); ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillText(fmt(xmin + (xmax - xmin) * i / 4, 2), gx, h - 20);
    ctx.textAlign = "right";
    ctx.fillText(fmt(ymax - (ymax - ymin) * i / 4, 2), margin.left - 6, gy + 3);
  }

  ctx.strokeStyle = "#81909a";
  ctx.beginPath(); ctx.moveTo(margin.left, margin.top + ph); ctx.lineTo(margin.left + pw, margin.top + ph); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(margin.left, margin.top); ctx.lineTo(margin.left, margin.top + ph); ctx.stroke();

  for (const s of series) {
    ctx.strokeStyle = s.color || COLORS.blue;
    ctx.lineWidth = s.width || 1.8;
    ctx.setLineDash(s.dash || []);
    ctx.beginPath();
    let started = false;
    for (const point of s.points || []) {
      if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) { started = false; continue; }
      const px = sx(point.x), py = sy(point.y);
      if (!started) { ctx.moveTo(px, py); started = true; }
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    if (s.cursor) {
      const px = sx(s.cursor.x), py = sy(s.cursor.y);
      ctx.fillStyle = COLORS.gold;
      ctx.beginPath(); ctx.arc(px, py, 3.5, 0, 2 * Math.PI); ctx.fill();
    }
  }

  ctx.fillStyle = COLORS.text;
  ctx.font = "11px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(xLabel, margin.left + pw / 2, h - 3);
  ctx.save();
  ctx.translate(12, margin.top + ph / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(yLabel, 0, 0);
  ctx.restore();

  let legendX = margin.left + 4;
  for (const s of series) {
    ctx.fillStyle = s.color || COLORS.blue;
    ctx.fillRect(legendX, 3, 12, 3);
    ctx.fillStyle = COLORS.muted;
    ctx.textAlign = "left";
    ctx.fillText(s.name || "", legendX + 16, 8);
    legendX += 20 + ctx.measureText(s.name || "").width;
  }
}

function drawOrbitPlot() {
  const points = simulation.accepted.map(row => ({
    x: row.state[0] * MILLION_KM_PER_METER,
    y: row.state[2] * MILLION_KM_PER_METER
  }));
  const series = [{ name: "Newton", color: COLORS.blue, points }];

  if (simulation.closed &&
      (simulation.elements.type === "Elipse" || simulation.elements.type === "Circunferência")) {
    const el = simulation.elements;
    const P = el.e > 1e-12 ? [el.ev[0] / el.e, el.ev[1] / el.e] : [1, 0];
    const signH = Math.sign(el.h) || 1;
    const Q = [-signH * P[1], signH * P[0]];
    const analytic = [];
    for (let i = 0; i <= 500; i++) {
      const E = 2 * Math.PI * i / 500;
      const X = el.a * (Math.cos(E) - el.e);
      const Y = el.b * Math.sin(E);
      analytic.push({
        x: (X * P[0] + Y * Q[0]) * MILLION_KM_PER_METER,
        y: (X * P[1] + Y * Q[1]) * MILLION_KM_PER_METER
      });
    }
    series.push({ name: "Elipse prevista", color: COLORS.copper, dash: [5, 4], points: analytic });
  }

  drawPlot("plot-orbit", "", series, "x (milhões de km)", "y (milhões de km)");
}

function drawAreaPlot() {
  const plot = preparePlot("plot-areas");
  if (!plot) return;
  const { ctx, w, h } = plot;
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(0, 0, w, h);

  if (!simulation.closed) {
    ctx.fillStyle = COLORS.muted;
    ctx.font = "13px system-ui, sans-serif";
    ctx.fillText("Áreas por setor são apresentadas para uma órbita fechada.", 14, 28);
    return;
  }

  const sectorAreas = [];
  const substeps = 100;
  for (let sector = 0; sector < 12; sector++) {
    let area = 0;
    let previous = stateAtSimulation(simulation, simulation.duration * sector / 12);
    for (let j = 1; j <= substeps; j++) {
      const fraction = (sector + j / substeps) / 12;
      const current = stateAtSimulation(simulation, simulation.duration * fraction);
      area += Math.abs(previous[0] * current[2] - current[0] * previous[2]) / 2;
      previous = current;
    }
    sectorAreas.push(area / 1e20); // 10^14 km²
  }

  const left = 38, right = 12, top = 18, bottom = 34;
  const maxA = Math.max(...sectorAreas) * 1.15;
  const plotW = w - left - right, plotH = h - top - bottom;
  ctx.strokeStyle = COLORS.grid;
  ctx.fillStyle = COLORS.muted;
  ctx.font = "10px system-ui, sans-serif";
  for (let i = 0; i <= 4; i++) {
    const y = top + plotH * i / 4;
    ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(w - right, y); ctx.stroke();
    ctx.textAlign = "right";
    ctx.fillText(fmt(maxA * (1 - i / 4), 2), left - 4, y + 3);
  }
  const barGap = 4;
  const barW = (plotW - 11 * barGap) / 12;
  sectorAreas.forEach((value, i) => {
    const bh = value / maxA * plotH;
    const x = left + i * (barW + barGap);
    ctx.fillStyle = i % 2 ? COLORS.copper : COLORS.blue;
    ctx.fillRect(x, top + plotH - bh, barW, bh);
    ctx.fillStyle = COLORS.muted;
    ctx.textAlign = "center";
    ctx.fillText(String(i + 1), x + barW / 2, h - 14);
  });
  ctx.strokeStyle = COLORS.gold;
  ctx.setLineDash([4, 3]);
  const mean = sectorAreas.reduce((a, b) => a + b, 0) / sectorAreas.length;
  const meanY = top + plotH - mean / maxA * plotH;
  ctx.beginPath(); ctx.moveTo(left, meanY); ctx.lineTo(w - right, meanY); ctx.stroke();
  ctx.setLineDash([]);
}

function refreshPlots() {
  if (!simulation) return;
  const rows = simulation.accepted;
  const timeYears = rows.map(row => row.t / SECONDS_PER_YEAR);
  const current = stateNow();
  const tCurrent = timeNow / SECONDS_PER_YEAR;

  drawPlot("plot-x", "", [{
    name: "x(t)",
    color: COLORS.blue,
    points: rows.map(row => ({ x: row.t / SECONDS_PER_YEAR, y: row.state[0] * MILLION_KM_PER_METER })),
    cursor: { x: tCurrent, y: current[0] * MILLION_KM_PER_METER }
  }], "Tempo (anos)", "x (milhões de km)");

  drawPlot("plot-y", "", [{
    name: "y(t)",
    color: COLORS.green,
    points: rows.map(row => ({ x: row.t / SECONDS_PER_YEAR, y: row.state[2] * MILLION_KM_PER_METER })),
    cursor: { x: tCurrent, y: current[2] * MILLION_KM_PER_METER }
  }], "Tempo (anos)", "y (milhões de km)");


  const energySeries = [
    {
      name: "Cinética",
      color: COLORS.blue,
      points: rows.map(row => {
        const inv = invariants(row.state);
        return { x: row.t / SECONDS_PER_YEAR, y: inv.K / 1e6 };
      })
    },
    {
      name: "Potencial",
      color: COLORS.copper,
      points: rows.map(row => {
        const inv = invariants(row.state);
        return { x: row.t / SECONDS_PER_YEAR, y: inv.U / 1e6 };
      })
    },
    {
      name: "Mecânica",
      color: COLORS.green,
      points: rows.map(row => {
        const inv = invariants(row.state);
        return { x: row.t / SECONDS_PER_YEAR, y: inv.energy / 1e6 };
      })
    }
  ];
  drawPlot("plot-energy", "", energySeries, "Tempo (anos)", "Energia específica (km²/s²)");
  lastPlotRefresh = millis();
}

// -----------------------------------------------------------------------------
// 8. Resultados numéricos e tabelas
// -----------------------------------------------------------------------------
function updateReadoutText() {
  const set = (id, text) => {
    const element = document.getElementById(id);
    if (element) element.textContent = text;
  };
  set("factor-value", fmt(controls.factor, 2));
  set("progress-value", `${fmt(controls.progress, 1)}%`);
  set("speed-value", `${fmt(controls.speed, 1)}×`);
  set("zoom-value", `${fmt(controls.zoom, 2)}×`);
  set("status", currentStatus);
}

function refreshReadouts() {
  updateReadoutText();
  if (!simulation) return;

  const el = simulation.elements;
  const current = stateNow();
  const inv = invariants(current);
  const rows = [
    ["Tipo de órbita", el.type],
    ["Excentricidade e", fmt(el.e, 6)],
    ["Energia específica ε", `${fmt(el.eps / 1e6, 6)} km²/s²`],
    ["Momento angular específico h", `${fmt(el.h / 1e6, 6)} km²/s`],
    ["Periélio", el.rp === null ? "—" : `${fmt(el.rp * MILLION_KM_PER_METER, 5)} milhões de km`],
    ["Afélio", el.ra === null ? "—" : `${fmt(el.ra * MILLION_KM_PER_METER, 5)} milhões de km`],
    ["Semieixo maior a", el.a === null ? "—" : `${fmt(el.a * MILLION_KM_PER_METER, 5)} milhões de km`],
    ["Período", el.T === null ? "Não se aplica" : `${fmt(simulation.duration / SECONDS_PER_YEAR, 5)} anos`],
    ["Rapidez circular local", `${fmt(VC / 1000, 5)} km/s`],
    ["Rapidez de escape", `${fmt(VESC / 1000, 5)} km/s`]
  ];
  document.getElementById("readouts").innerHTML = rows
    .map(([label, value]) => `<div class="chip">${label}<br><strong>${value}</strong></div>`)
    .join("");

  document.getElementById("current-state").textContent =
    `t = ${fmt(timeNow / SECONDS_PER_YEAR, 4)} anos; ` +
    `r = ${fmt(inv.r * MILLION_KM_PER_METER, 5)} milhões de km; ` +
    `v = ${fmt(Math.hypot(current[1], current[3]) / 1000, 5)} km/s; ` +
    `K = ${fmt(inv.K / 1e6, 6)} km²/s²; ` +
    `U = ${fmt(inv.U / 1e6, 6)} km²/s²; ` +
    `ε = ${fmt(inv.energy / 1e6, 6)} km²/s².`;

  document.getElementById("law-note").textContent =
    simulation.closed
      ? `Retorno numérico detectado em ${fmt(simulation.duration / SECONDS_PER_YEAR, 6)} anos. O período previsto pelos elementos orbitais é ${fmt(el.T / SECONDS_PER_YEAR, 6)} anos.`
      : "Não foi detectado retorno à semirreta inicial. O trecho animado é finito e a trajetória não tem período orbital fechado.";
}

function calculateThirdLawTests() {
  const factors = [
    { label: "0,90 v_c", value: 0.90 },
    { label: "Estado inicial", value: ORIGINAL_FACTOR },
    { label: "1,15 v_c", value: 1.15 }
  ];
  lawTests = factors.map(item => {
    const sim = item.value === controls.factor ? simulation : integrateOrbit(item.value);
    const el = sim.elements;
    return {
      label: item.label,
      a: el.a,
      period: sim.closed ? sim.duration : null,
      ratio: sim.closed && el.a
        ? MU * sim.duration * sim.duration / (4 * Math.PI * Math.PI * el.a * el.a * el.a)
        : null
    };
  });

  const html = `
    <table>
      <thead><tr><th>Condição</th><th>a (milhões de km)</th><th>T numérico (anos)</th><th>μT²/(4π²a³)</th></tr></thead>
      <tbody>${lawTests.map(row => `
        <tr><td>${row.label}</td>
        <td>${row.a === null ? "—" : fmt(row.a * MILLION_KM_PER_METER, 6)}</td>
        <td>${row.period === null ? "—" : fmt(row.period / SECONDS_PER_YEAR, 6)}</td>
        <td>${row.ratio === null ? "—" : fmt(row.ratio, 8)}</td></tr>
      `).join("")}</tbody>
    </table>`;
  document.getElementById("third-law-table").innerHTML = html;
}

function buildReferenceTable() {
  const aRef = A_REF;
  const eRef = E_REF;
  const TRef = 2 * Math.PI * Math.sqrt(aRef ** 3 / MU); // período kepleriano derivado dos elementos aproximados
  const bRef = aRef * Math.sqrt(1 - eRef * eRef);
  const rpRef = aRef * (1 - eRef);
  const raRef = aRef * (1 + eRef);
  const hRef = Math.sqrt(MU * aRef * (1 - eRef * eRef));
  const epsRef = -MU / (2 * aRef);

  const initial = [R0[0], 0, R0[1], ORIGINAL_FACTOR * VC];
  const el = orbitalElements(initial);
  const rows = [
    ["Excentricidade", el.e, eRef, ""],
    ["a (milhões de km)", el.a * MILLION_KM_PER_METER, aRef * MILLION_KM_PER_METER, ""],
    ["b (milhões de km)", el.b * MILLION_KM_PER_METER, bRef * MILLION_KM_PER_METER, ""],
    ["Periélio (milhões de km)", el.rp * MILLION_KM_PER_METER, rpRef * MILLION_KM_PER_METER, ""],
    ["Afélio (milhões de km)", el.ra * MILLION_KM_PER_METER, raRef * MILLION_KM_PER_METER, ""],
    ["Período (anos)", el.T / SECONDS_PER_YEAR, TRef / SECONDS_PER_YEAR, ""],
    ["Energia específica (km²/s²)", el.eps / 1e6, epsRef / 1e6, ""],
    ["|h| (10⁶ km²/s)", Math.abs(el.h) / 1e9, hRef / 1e9, ""]
  ];
  document.getElementById("reference-table").innerHTML = `
    <table><thead><tr><th>Grandeza</th><th>Calculado</th><th>Referência adotada</th><th>Desvio (%)</th></tr></thead>
    <tbody>${rows.map(([name, calc, ref]) => {
      const deviation = 100 * (calc - ref) / Math.abs(ref);
      return `<tr><td>${name}</td><td>${fmt(calc, 7)}</td><td>${fmt(ref, 7)}</td><td>${fmt(deviation, 5)}%</td></tr>`;
    }).join("")}</tbody></table>`;
}

// -----------------------------------------------------------------------------
// Instrução breve: execute o sketch no editor p5.js com p5.js incluído.
// -----------------------------------------------------------------------------
