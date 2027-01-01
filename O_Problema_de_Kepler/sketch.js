/*
 * PROBLEMA DE KEPLER — explorador didático em p5.js
 *
 * Modelo relativo do notebook (unidades normalizadas G = 1 e m1 + m2 = 1):
 *   r = (x,y), rho = sqrt(x*x + y*y), mu = G(m1+m2) = 1
 *   x'' = -mu*x/rho^3; y'' = -mu*y/rho^3
 *   estado S = [x, vx, y, vy]
 *
 * A integração usa RK4 com controle de passo por comparação de um passo inteiro
 * com dois meios passos. A cada amostra uniforme, o estado é interpolado entre
 * passos aceitos. O limite rho <= 1e-5 encerra a integração antes da singularidade.
 *
 * Como usar: cole este arquivo inteiro no sketch.js do editor p5.js e execute.
 */

// -----------------------------------------------------------------------------
// 1. Constantes, parâmetros e estado
// -----------------------------------------------------------------------------
const KEPLER_MU = 1.0;
const COLLISION_LIMIT = 1e-5;
const SAMPLE_RATE = 100; // 100 amostras por unidade de tempo, como no widget
const STATE_DEFAULTS = {
  vx0: 0.85,
  vy0: -0.45,
  q: 0.10,
  duration: 40,
  mode: 'Posição',
  speed: 1.00,
  zoom: 1.00
};
const PAL = {
  background: '#070b10', panel: '#0d151d', border: '#293947', grid: '#263640',
  text: '#e0e7ed', muted: '#a8b5bf', blue: '#58a6e8', copper: '#e2835e',
  green: '#63c7a5', gold: '#f2d36b', purple: '#b88be8', white: '#f4f7f8'
};

let controls = { ...STATE_DEFAULTS };
let samples = [];
let orbitInfo = {};
let currentTime = 0;
let isPlaying = false;
let lastFrameMillis = 0;
let chartCanvas;
let chartWidth = 900;
let cameraView = { zoom: 1, dx: 0, dy: 0, dragging: false, lastX: 0, lastY: 0 };
let statusText = 'Pronto para explorar.';
let simEndedAtCollision = false;

// -----------------------------------------------------------------------------
// 2. Modelo matemático e integração numérica
// -----------------------------------------------------------------------------
function derivativeKepler(state) {
  const x = state[0], vx = state[1], y = state[2], vy = state[3];
  const rho = Math.hypot(x, y);
  if (!Number.isFinite(rho) || rho <= COLLISION_LIMIT) return null;
  const factor = -KEPLER_MU / (rho * rho * rho);
  return [vx, factor * x, vy, factor * y];
}

function addState(a, b, scale) {
  return [a[0] + scale*b[0], a[1] + scale*b[1], a[2] + scale*b[2], a[3] + scale*b[3]];
}

function rk4Step(state, dt) {
  const k1 = derivativeKepler(state);
  if (!k1) return null;
  const k2 = derivativeKepler(addState(state, k1, dt / 2));
  if (!k2) return null;
  const k3 = derivativeKepler(addState(state, k2, dt / 2));
  if (!k3) return null;
  const k4 = derivativeKepler(addState(state, k3, dt));
  if (!k4) return null;
  const result = state.map((v, i) => v + dt * (k1[i] + 2*k2[i] + 2*k3[i] + k4[i]) / 6);
  return result.every(Number.isFinite) ? result : null;
}

function stateErrorNorm(a, b) {
  let worst = 0;
  for (let i = 0; i < 4; i++) {
    const localScale = 1e-12 + 1e-9 * Math.max(Math.abs(a[i]), Math.abs(b[i]));
    worst = Math.max(worst, Math.abs(a[i] - b[i]) / (15 * localScale));
  }
  return worst;
}

function mixState(a, b, f) {
  return a.map((v, i) => v + (b[i] - v) * f);
}

function hermiteState(start, end, dt, fraction) {
  // Interpolação cúbica usando estado e derivada nas extremidades; melhora a
  // representação da malha de saída sem modificar a órbita integrada.
  const f0 = derivativeKepler(start);
  const f1 = derivativeKepler(end);
  if (!f0 || !f1) return mixState(start, end, fraction);
  const u = fraction, u2 = u*u, u3 = u2*u;
  const h00 = 2*u3 - 3*u2 + 1;
  const h10 = u3 - 2*u2 + u;
  const h01 = -2*u3 + 3*u2;
  const h11 = u3 - u2;
  return start.map((value, i) => h00*value + h10*dt*f0[i] + h01*end[i] + h11*dt*f1[i]);
}

function integrateKepler() {
  const duration = controls.duration;
  const initial = [1, controls.vx0, 1, controls.vy0];
  const result = [{ t: 0, s: initial.slice() }];
  let state = initial.slice();
  let time = 0;
  let step = 0.01;
  let targetIndex = 1;
  const targetCount = Math.round(duration * SAMPLE_RATE);
  const maxSteps = 500000;
  let attempts = 0;
  let acceptedSteps = 0;
  simEndedAtCollision = false;

  for (; attempts < maxSteps && time < duration; ) {
    const rho = Math.hypot(state[0], state[2]);
    if (!Number.isFinite(rho) || rho <= COLLISION_LIMIT) {
      simEndedAtCollision = true;
      break;
    }
    step = Math.min(step, duration - time, 0.05);
    if (step < 1e-7) {
      statusText = 'Integração interrompida: o passo ficou abaixo do limite numérico.';
      break;
    }

    const full = rk4Step(state, step);
    const half1 = rk4Step(state, step / 2);
    const half2 = half1 ? rk4Step(half1, step / 2) : null;
    attempts++;
    if (!full || !half1 || !half2) {
      step *= 0.35;
      if (step < 1e-7) {
        simEndedAtCollision = true;
        break;
      }
      continue;
    }

    const err = stateErrorNorm(half2, full);
    if (err <= 1) {
      const nextTime = time + step;
      // Hermite samples use the accepted endpoints and their derivatives,
      // approximating the dense output while preserving the integrated state.
      while (targetIndex <= targetCount && targetIndex / SAMPLE_RATE <= nextTime + 1e-12) {
        const targetTime = targetIndex / SAMPLE_RATE;
        if (targetTime >= time - 1e-12) {
          const fraction = (targetTime - time) / step;
          result.push({ t: targetTime, s: hermiteState(state, half2, step, Math.max(0, Math.min(1, fraction))) });
        }
        targetIndex++;
      }
      state = half2;
      time = nextTime;
      acceptedSteps++;
      const factor = err <= 1e-12 ? 2.5 : Math.max(0.25, Math.min(2.5, 0.9 * Math.pow(1 / err, 0.2)));
      step *= factor;

      if (Math.hypot(state[0], state[2]) <= COLLISION_LIMIT) {
        simEndedAtCollision = true;
        break;
      }
    } else {
      step *= Math.max(0.1, Math.min(0.5, 0.9 * Math.pow(1 / err, 0.2)));
    }
  }

  const finalTime = result.length ? result[result.length - 1].t : 0;
  if (time >= duration - 1e-10 && result[result.length - 1].t < duration - 1e-10) {
    result.push({ t: duration, s: state.slice() });
  }
  if (attempts >= maxSteps) statusText = 'Integração encerrada pelo limite de passos computacionais.';
  else if (simEndedAtCollision) statusText = `Separação mínima numérica atingida; integração encerrada em t ≈ ${fmt(finalTime, 3)}.`;
  else statusText = 'Solução calculada.';
  return result;
}

function stateAt(time) {
  if (!samples.length) return [1, 0, 1, 0];
  const last = samples.length - 1;
  if (time <= samples[0].t) return samples[0].s.slice();
  if (time >= samples[last].t) return samples[last].s.slice();
  const index = Math.min(last - 1, Math.max(0, Math.floor(time * SAMPLE_RATE)));
  const a = samples[index], b = samples[index + 1];
  const f = (time - a.t) / Math.max(1e-15, b.t - a.t);
  return mixState(a.s, b.s, f);
}

function invariantValues(state) {
  const x = state[0], vx = state[1], y = state[2], vy = state[3];
  const rho = Math.hypot(x, y);
  const kinetic = 0.5 * (vx*vx + vy*vy);
  const potential = -KEPLER_MU / Math.max(rho, COLLISION_LIMIT);
  return { kinetic, potential, energy: kinetic + potential, h: x*vy - y*vx, rho };
}

function classifyOrbit() {
  const s0 = [1, controls.vx0, 1, controls.vy0];
  const iv = invariantValues(s0);
  const epsilon = iv.energy, h = iv.h;
  const e2 = 1 + 2 * epsilon * h * h / (KEPLER_MU * KEPLER_MU);
  const eccentricity = Math.sqrt(Math.max(0, e2));
  let type;
  if (Math.abs(h) < 1e-12) type = 'Movimento radial';
  else if (Math.abs(epsilon) < 1e-12) type = 'Parábola';
  else if (epsilon > 0) type = 'Hipérbole';
  else if (eccentricity < 1e-7) type = 'Circunferência';
  else type = 'Elipse';
  const semiMajor = (type === 'Elipse' || type === 'Circunferência') ? -KEPLER_MU / (2 * epsilon) : null;
  const period = semiMajor !== null ? 2 * Math.PI * Math.sqrt(semiMajor**3 / KEPLER_MU) : null;

  const e0 = invariantValues(s0).energy;
  let maxEnergyDrift = 0;
  let maxAngularDrift = 0;
  for (const row of samples) {
    const v = invariantValues(row.s);
    if (Math.abs(e0) > 1e-14) maxEnergyDrift = Math.max(maxEnergyDrift, Math.abs(v.energy / e0 - 1));
    if (Math.abs(h) > 1e-14) maxAngularDrift = Math.max(maxAngularDrift, Math.abs(v.h / h - 1));
  }
  return { type, epsilon, h, eccentricity, semiMajor, period,
    escapeSpeed: Math.sqrt(2 * KEPLER_MU / Math.hypot(1, 1)), maxEnergyDrift, maxAngularDrift };
}

function recalculate() {
  controls.vx0 = clampStep(controls.vx0, 0.40, 1.65, 0.05, 1.00);
  controls.vy0 = clampStep(controls.vy0, -0.80, 1.20, 0.05, -0.30);
  controls.q = clampStep(controls.q, 0.05, 2.00, 0.05, 0.25);
  controls.duration = controls.duration === 250 ? 250 : 40;
  currentTime = 0;
  isPlaying = false;
  samples = integrateKepler();
  orbitInfo = classifyOrbit();
  syncControlValues();
  updateReadouts();
}

function clampStep(value, min, max, step, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  const bounded = Math.max(min, Math.min(max, n));
  return Math.max(min, Math.min(max, min + Math.round((bounded - min) / step) * step));
}

function fmt(value, digits = 3) {
  if (!Number.isFinite(value)) return '—';
  return Number(value).toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

// -----------------------------------------------------------------------------
// 3. Interface responsiva e controles
// -----------------------------------------------------------------------------
function setup() {
  createInterface();
  const host = document.getElementById('kepler-canvas-host');
  chartWidth = Math.max(320, host.clientWidth || 900);
  chartCanvas = createCanvas(chartWidth, canvasHeight(chartWidth));
  chartCanvas.parent(host);
  pixelDensity(1);
  textFont('system-ui, sans-serif');
  bindInterface();
  recalculate();
  lastFrameMillis = millis();
}

function createInterface() {
  document.body.style.cssText = `margin:0;background:${PAL.background};color:${PAL.text};font-family:system-ui,sans-serif`;
  const style = document.createElement('style');
  style.textContent = `
    #kepler-app{max-width:1540px;margin:auto;padding:20px;box-sizing:border-box;color:${PAL.text};font:16px system-ui,sans-serif}
    #kepler-app *{box-sizing:border-box} #kepler-app h1{font-size:clamp(1.55rem,3vw,2.2rem);margin:0 0 8px}
    #kepler-app h2{font-size:1.05rem;margin:0 0 10px} #kepler-app p{line-height:1.5;color:#bdc8d0;margin:8px 0}
    #kepler-app .intro{margin:0 0 16px} #kepler-app .layout{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:16px;align-items:start}
    #kepler-app .visual,#kepler-app .controls,#kepler-app .below{background:#0a1118;border:1px solid ${PAL.border};border-radius:12px;overflow:hidden}
    #kepler-app .visual{padding:8px;min-width:0} #kepler-app canvas{display:block;width:100%!important;height:auto!important}
    #kepler-app .controls{padding:15px;position:sticky;top:12px} #kepler-app .control{margin:12px 0}
    #kepler-app label{display:block;font-weight:600;margin-bottom:5px} #kepler-app .val{float:right;color:#a9d9ed;font-variant-numeric:tabular-nums}
    #kepler-app input[type=range]{width:100%;accent-color:#57bfc0} #kepler-app select{width:100%;padding:8px;color:${PAL.text};background:#111c25;border:1px solid #355563;border-radius:6px;font:inherit}
    #kepler-app .limits{display:flex;justify-content:space-between;color:#aab7c0;font-size:.8rem}
    #kepler-app .buttons{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin-top:10px}
    #kepler-app button{padding:9px 6px;color:#f4f7f8;background:#173543;border:1px solid #355563;border-radius:7px;font:inherit;cursor:pointer}
    #kepler-app button:hover{background:#215064} #kepler-app button:focus-visible,#kepler-app input:focus-visible,#kepler-app select:focus-visible{outline:2px solid ${PAL.gold};outline-offset:2px}
    #kepler-app .download-link{display:block;text-align:center;padding:9px 8px;color:#f4f7f8;background:#173543;border:1px solid #355563;border-radius:7px;text-decoration:none;font:inherit}
    #kepler-app .download-link:hover{background:#215064}
    #kepler-app .download-link:focus-visible{outline:2px solid ${PAL.gold};outline-offset:2px}
    #kepler-app .status{min-height:2.4em;margin-top:10px;color:#c9d5dc;font-size:.9rem}
    #kepler-app .below{margin-top:16px;padding:16px;display:grid;grid-template-columns:1fr 1fr;gap:18px;line-height:1.5}
    #kepler-app .chips{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:10px 0}
    #kepler-app .chip{background:#111c25;border-radius:7px;padding:8px;font-size:.9rem}
    @media(max-width:1124px){#kepler-app .layout{grid-template-columns:1fr}#kepler-app .controls{position:static}#kepler-app .below{grid-template-columns:1fr}}
    @media(max-width:560px){#kepler-app{padding:11px}#kepler-app .chips{grid-template-columns:1fr 1fr}#kepler-app .buttons{grid-template-columns:1fr 1fr}}
  `;
  document.head.appendChild(style);
  const root = createDiv();
  root.id('kepler-app');
  root.html(`
    <h1>O problema de Kepler — órbitas gravitacionais</h1>
    <p class="intro">Investigue o movimento relativo de dois corpos sob gravitação mútua. Compare órbitas, hodógrafas e planos de fase; acompanhe os corpos em torno do centro de massa e observe energia e momento angular.</p>
    <section class="layout" aria-label="Visualização e controles do problema de Kepler">
      <div class="visual"><div id="kepler-canvas-host"></div></div>
      <aside class="controls">
        <h2>Condições iniciais relativas</h2>
        <div class="control"><label for="vx0">Velocidade horizontal inicial vₓ₀ <span class="val" id="vx0-val"></span></label><input id="vx0" type="range" min="0.40" max="1.65" step="0.05" value="0.85"><div class="limits"><span>0,40</span><span>1,65 · passo 0,05</span></div></div>
        <div class="control"><label for="vy0">Velocidade vertical inicial vᵧ₀ <span class="val" id="vy0-val"></span></label><input id="vy0" type="range" min="-0.80" max="1.20" step="0.05" value="-0.45"><div class="limits"><span>−0,80</span><span>1,20 · passo 0,05</span></div></div>
        <p>A posição inicial permanece (x₀,y₀) = (1,1), conforme o widget do notebook. As grandezas são normalizadas.</p>
        <div class="control"><label for="duration">Duração da integração</label><select id="duration"><option value="40" selected>40 unidades de tempo</option><option value="250">250 unidades de tempo</option></select></div>
        <div class="control"><label for="mode">Representação dos três gráficos</label><select id="mode"><option>Posição</option><option>Velocidade</option><option>Fase x</option><option>Fase y</option></select></div>
        <h2 style="margin-top:18px">Sistema no centro de massa</h2>
        <div class="control"><label for="q">Razão de massas q = m₂/m₁ <span class="val" id="q-val"></span></label><input id="q" type="range" min="0.05" max="2.00" step="0.05" value="0.10"><div class="limits"><span>0,05</span><span>2,00 · passo 0,05</span></div></div>
        <h2 style="margin-top:18px">Animação</h2>
        <div class="control"><label for="sim-time">Instante t <span class="val" id="sim-time-val"></span></label><input id="sim-time" type="range" min="0" max="40" step="0.01" value="0"><div class="limits"><span>0</span><span id="time-limit">40</span></div></div>
        <div class="control"><label for="speed">Velocidade de reprodução <span class="val" id="speed-val"></span></label><input id="speed" type="range" min="0.25" max="2" step="0.25" value="1"><div class="limits"><span>0,25×</span><span>2× · passo 0,25×</span></div></div>
        <div class="buttons"><button id="play">Reproduzir</button><button id="pause">Pausar</button><button id="restart">Reiniciar</button></div>
        <div class="control"><label for="zoom">Zoom das duas vistas <span class="val" id="zoom-val"></span></label><input id="zoom" type="range" min="0.20" max="1.00" step="0.05" value="1"><div class="limits"><span>0,20×</span><span>1,00× · passo 0,05×; arraste para deslocar</span></div></div>
        <div class="buttons"><button id="restore">Restaurar</button><button id="png">Exportar PNG</button><button id="center">Centralizar</button></div>
        <div class="control"><a class="download-link" href="./sketch.js" download="sketch.js">Baixar sketch.js completo</a></div>
        <div class="status" id="status" role="status">Pronto para explorar.</div>
      </aside>
    </section>
    <section class="below">
      <div><h2>Modelo e resultados</h2><div class="chips" id="chips"></div><p id="current"></p><p id="invariants"></p><p id="numerics"></p></div>
      <div><h2>Como explorar</h2><p>No quadro superior, m₁ e m₂ orbitam o centro de massa (CM). No inferior, representamos a separação <strong>r = r₂ − r₁</strong> a partir do CM. A partícula de massa reduzida μ = m₁m₂/(m₁ + m₂) é uma representação equivalente do movimento relativo. Cada quadro ajusta sua escala à trajetória.</p><p>Compare vᵧ₀ = +0,80 e −0,80 mantendo vₓ₀ = 0,40. A rapidez inicial é igual, mas o momento angular muda de sinal. Altere q para ver como as órbitas individuais se repartem em torno do centro de massa; a órbita relativa não muda.</p><p>Com vᵧ₀ = 0, compare velocidades horizontais próximas à velocidade de escape indicada. Observe como a energia específica e a excentricidade classificam a órbita. Os quatro modos do seletor reproduzem as famílias de gráficos do notebook.</p><p><strong>Hipóteses:</strong> dois corpos puntiformes isolados, interação gravitacional newtoniana e movimento plano. O notebook usa G = 1 e massa total igual a 1; portanto as grandezas são normalizadas, sem unidades SI atribuídas.</p></div>
    </section>
  `);
}

function bindInterface() {
  document.getElementById('vx0').addEventListener('input', e => { controls.vx0 = Number(e.target.value); recalculate(); });
  document.getElementById('vy0').addEventListener('input', e => { controls.vy0 = Number(e.target.value); recalculate(); });
  document.getElementById('q').addEventListener('input', e => { controls.q = Number(e.target.value); updateReadouts(); });
  document.getElementById('duration').addEventListener('change', e => { controls.duration = Number(e.target.value); recalculate(); });
  document.getElementById('mode').addEventListener('change', e => { controls.mode = e.target.value; });
  document.getElementById('sim-time').addEventListener('input', e => { currentTime = Number(e.target.value); isPlaying = false; });
  document.getElementById('speed').addEventListener('input', e => { controls.speed = Number(e.target.value); });
  document.getElementById('zoom').addEventListener('input', e => { cameraView.zoom = Math.max(0.20, Math.min(1.00, Number(e.target.value))); });
  document.getElementById('play').addEventListener('click', () => { if (currentTime >= lastSampleTime()) currentTime = 0; isPlaying = true; statusText = 'Reprodução em andamento.'; });
  document.getElementById('pause').addEventListener('click', () => { isPlaying = false; statusText = 'Animação pausada.'; });
  document.getElementById('restart').addEventListener('click', () => { currentTime = 0; isPlaying = false; statusText = 'Animação reiniciada em t = 0.'; });
  document.getElementById('restore').addEventListener('click', () => { controls = { ...STATE_DEFAULTS }; cameraView = { zoom: 1, dx: 0, dy: 0, dragging: false, lastX: 0, lastY: 0 }; recalculate(); statusText = 'Configuração inicial restaurada.'; });
  document.getElementById('center').addEventListener('click', () => { cameraView.dx = 0; cameraView.dy = 0; cameraView.zoom = 1; syncControlValues(); });
  document.getElementById('png').addEventListener('click', () => saveCanvas('problema-de-kepler', 'png'));
}

function syncControlValues() {
  for (const id of ['vx0','vy0','q','duration','mode','speed','zoom']) {
    const element = document.getElementById(id);
    if (element) element.value = String(id === 'zoom' ? cameraView.zoom : controls[id]);
  }
  const time = document.getElementById('sim-time');
  if (time) { time.max = String(lastSampleTime()); time.value = String(Math.min(currentTime, lastSampleTime())); }
  const limit = document.getElementById('time-limit');
  if (limit) limit.textContent = fmt(lastSampleTime(), 2);
}

function updateReadouts() {
  const setText = (id, value) => { const e = document.getElementById(id); if (e) e.textContent = value; };
  setText('vx0-val', fmt(controls.vx0, 2));
  setText('vy0-val', fmt(controls.vy0, 2));
  setText('q-val', fmt(controls.q, 2));
  setText('speed-val', `${fmt(controls.speed, 2)}×`);
  setText('zoom-val', `${fmt(cameraView.zoom, 2)}×`);
  setText('sim-time-val', fmt(currentTime, 2));
  setText('status', statusText);
  const chips = document.getElementById('chips');
  if (chips) {
    const m1 = 1 / (1 + controls.q), m2 = controls.q / (1 + controls.q);
    chips.innerHTML = `<div class="chip">Tipo: <strong>${orbitInfo.type || '—'}</strong></div><div class="chip">ε = ${fmt(orbitInfo.epsilon, 5)}</div><div class="chip">h = ${fmt(orbitInfo.h, 5)}</div><div class="chip">e = ${fmt(orbitInfo.eccentricity, 5)}</div><div class="chip">m₁ = ${fmt(m1, 3)}</div><div class="chip">m₂ = ${fmt(m2, 3)}</div>`;
  }
  const s = stateAt(currentTime);
  const iv = invariantValues(s);
  setText('current', `t = ${fmt(currentTime, 2)} · r = (${fmt(s[0], 4)}, ${fmt(s[2], 4)}) · v = (${fmt(s[1], 4)}, ${fmt(s[3], 4)}).`);
  setText('invariants', `ε(t) = ${fmt(iv.energy, 7)} · h(t) = ${fmt(iv.h, 7)} · vₑₛc(r₀) = ${fmt(orbitInfo.escapeSpeed, 5)}.` + (orbitInfo.semiMajor ? ` · a = ${fmt(orbitInfo.semiMajor, 5)} · T = ${fmt(orbitInfo.period, 5)}.` : ''));
  setText('numerics', `Variação relativa máxima amostrada: energia ${fmt(orbitInfo.maxEnergyDrift * 100, 7)}% · momento angular ${fmt(orbitInfo.maxAngularDrift * 100, 7)}%. ${samples.length ? `${samples.length.toLocaleString('pt-BR')} amostras.` : ''}`);
}

function lastSampleTime() { return samples.length ? samples[samples.length - 1].t : 0; }

// -----------------------------------------------------------------------------
// 4. Animação e transformações de coordenadas
// -----------------------------------------------------------------------------
function draw() {
  background(PAL.background);
  const now = millis();
  const delta = Math.min(0.1, Math.max(0, (now - lastFrameMillis) / 1000));
  lastFrameMillis = now;
  if (isPlaying) {
    currentTime += delta * controls.speed;
    if (currentTime >= lastSampleTime()) {
      currentTime = lastSampleTime();
      isPlaying = false;
      statusText = simEndedAtCollision ? 'A animação terminou no limite de separação.' : 'A animação chegou ao fim da integração.';
    }
  }
  if (document.getElementById('sim-time')) document.getElementById('sim-time').value = String(currentTime);
  drawExplorerCanvas();
  updateReadouts();
}

const columnHeadingHeight = 40;

function canvasHeight(w) {
  const narrow = w < 720;
  const graphHeight = narrow ? 210 : 190;
  const graphStack = 4 * graphHeight + 3 * 10;
  return narrow
    ? 2 * columnHeadingHeight + 2 * 260 + 10 + graphStack + 20
    : columnHeadingHeight + graphStack + 20;
}

function resizeExplorer() {
  const host = document.getElementById('kepler-canvas-host');
  if (!host) return;
  const nextWidth = Math.max(320, host.clientWidth || 900);
  chartWidth = nextWidth;
  resizeCanvas(chartWidth, canvasHeight(chartWidth));
}

function windowResized() { resizeExplorer(); }

// Nome próprio para evitar colisão com worldToScreen() do p5.js 2.x.
function modelScale(area, relative) {
  // Ajusta a escala ao maior afastamento físico de qualquer corpo ao CM,
  // para que as duas órbitas completas caibam no painel sem deformação.
  const q = controls.q;
  const maxFactor = relative ? 1 : Math.max(q / (1 + q), 1 / (1 + q));
  let maxRelativeRadius = 0;
  for (const row of samples) {
    const radius = Math.hypot(row.s[0], row.s[2]);
    if (Number.isFinite(radius)) maxRelativeRadius = Math.max(maxRelativeRadius, radius);
  }
  const physicalRadius = Math.max(maxRelativeRadius * maxFactor, 1e-9);
  const availableWidth = Math.max(40, area.w - 30);
  const availableHeight = Math.max(40, area.h - 58);
  const fitScale = Math.min(availableWidth, availableHeight) / (2.2 * physicalRadius);
  return fitScale * cameraView.zoom;
}

function modelToCanvas(x, y, area, scale) {
  return [area.x + area.w / 2 + cameraView.dx + x * scale,
          area.y + area.h / 2 + cameraView.dy - y * scale];
}

function mousePressed() {
  const area = sceneArea();
  if (mouseX >= area.x && mouseX <= area.x + area.w && mouseY >= area.y && mouseY <= area.y + area.h) {
    cameraView.dragging = true; cameraView.lastX = mouseX; cameraView.lastY = mouseY;
  }
}

function mouseDragged() {
  if (!cameraView.dragging) return;
  cameraView.dx += mouseX - cameraView.lastX;
  cameraView.dy += mouseY - cameraView.lastY;
  cameraView.lastX = mouseX; cameraView.lastY = mouseY;
}

function mouseReleased() { cameraView.dragging = false; }

function mouseWheel(event) {
  const area = sceneArea();
  if (mouseX >= area.x && mouseX <= area.x + area.w && mouseY >= area.y && mouseY <= area.y + area.h) {
    // A roda respeita os mesmos limites e passos do controle de zoom.
    const direction = event.delta > 0 ? -1 : 1;
    cameraView.zoom = Math.max(0.20, Math.min(1.00, Math.round((cameraView.zoom + direction * 0.05) * 20) / 20));
    syncControlValues();
    return false;
  }
}

function sceneArea() {
  const innerWidth = width - 32;
  if (width < 720) {
    return { x: 16, y: columnHeadingHeight, w: innerWidth, h: 530 };
  }
  // A órbita recebe 60% da área de desenho; os gráficos ocupam os 40% restantes.
  const sceneWidth = innerWidth * 0.60;
  return { x: 16, y: columnHeadingHeight, w: sceneWidth, h: 4 * 190 + 3 * 10 };
}

// -----------------------------------------------------------------------------
// 5. Desenho da cena, órbitas e gráficos
// -----------------------------------------------------------------------------
function drawExplorerCanvas() {
  background(PAL.background);
  const scene = sceneArea();
  const half = (scene.h - 10) / 2;
  const state = stateAt(currentTime);
  drawScene({ ...scene, h: half }, state, false);
  drawScene({ ...scene, y: scene.y + half + 10, h: half }, state, true);
  const narrow = width < 720;
  const panelHeight = narrow ? 210 : 190;
  const panelGap = 10;
  const panelX = narrow ? 16 : scene.x + scene.w + 12;
  const panelWidth = narrow ? width - 32 : width - panelX - 16;
  const chartY = narrow ? scene.y + scene.h + columnHeadingHeight : scene.y;
  push();
  noStroke();
  fill(PAL.white);
  textAlign(CENTER, CENTER);
  textSize(17);
  textStyle(BOLD);
  text('Órbitas', scene.x + scene.w / 2, scene.y - columnHeadingHeight / 2);
  text('Centro de Massa', panelX + panelWidth / 2, chartY - columnHeadingHeight / 2);
  pop();
  const data = graphModeData();
  for (let i = 0; i < 3; i++) {
    const y = chartY + i * (panelHeight + panelGap);
    drawPlotPanel({
      x: panelX,
      y,
      w: panelWidth,
      h: panelHeight,
      title: data[i].title,
      xlabel: data[i].xlabel,
      ylabel: data[i].ylabel,
      series: [{ points: data[i].points, color: data[i].color }],
      cursor: data[i].cursor,
      equalAxes: data[i].equalAxes
    });
  }
  const energyY = chartY + 3 * (panelHeight + panelGap);
  drawEnergyPanel({ x: panelX, y: energyY, w: panelWidth, h: panelHeight });
}

function drawPanelFrame(area, title) {
  noStroke(); fill(PAL.panel); rect(area.x, area.y, area.w, area.h, 9);
  stroke(PAL.border); noFill(); rect(area.x, area.y, area.w, area.h, 9);
  noStroke(); fill(PAL.text); textAlign(LEFT, TOP); textSize(12); text(title, area.x + 9, area.y + 7);
}

function drawScene(area, state, relative) {
  const title = relative ? 'Órbita relativa da massa reduzida' : 'Dois corpos no referencial do centro de massa';
  drawPanelFrame(area, area.w < 310 && !relative ? 'Dois corpos no referencial do CM' : title);
  const scale = modelScale(area, relative);
  const [cx, cy] = modelToCanvas(0, 0, area, scale);
  const q = controls.q;
  const bodies = relative
    ? [{ k: 1, label: 'μ', ink: PAL.green }]
    : [{ k: -q / (1 + q), label: 'm₁', ink: PAL.blue },
       { k: 1 / (1 + q), label: 'm₂', ink: PAL.copper }];
  const ctx = drawingContext;
  push();
  ctx.beginPath();
  ctx.rect(area.x + 2, area.y + 24, area.w - 4, area.h - 48);
  ctx.clip();
  stroke(PAL.grid); strokeWeight(1);
  line(area.x + 10, cy, area.x + area.w - 10, cy);
  line(cx, area.y + 24, cx, area.y + area.h - 24);
  noStroke(); fill(PAL.muted); textSize(10);
  text('x', area.x + area.w - 18, cy - 14);
  text('y', cx + 7, area.y + 26);
  for (const body of bodies) {
    const f = scale * body.k;
    body.x = cx + f * state[0];
    body.y = cy - f * state[2];
    ctx.save();
    ctx.strokeStyle = body.ink;
    ctx.lineJoin = 'round';
    for (const past of [false, true]) {
      ctx.globalAlpha = past ? 1 : 0.38;
      ctx.lineWidth = past ? 2.2 : 1.2;
      ctx.beginPath();
      for (const row of samples) {
        if (past && row.t > currentTime) break;
        ctx.lineTo(cx + f * row.s[0], cy - f * row.s[2]);
      }
      if (past) ctx.lineTo(body.x, body.y);
      ctx.stroke();
    }
    ctx.restore();
  }
  const start = relative ? {x:cx, y:cy} : bodies[0];
  const end = bodies[bodies.length - 1];
  stroke(PAL.muted); strokeWeight(1); line(start.x, start.y, end.x, end.y);
  stroke(PAL.gold); strokeWeight(1.3);
  line(cx - 5, cy, cx + 5, cy); line(cx, cy - 5, cx, cy + 5);
  noStroke(); fill(PAL.gold); textSize(10);
  text('CM', cx + 7, cy + 6);
  for (const body of bodies) {
    fill(body.ink); stroke(PAL.white); strokeWeight(1.3);
    circle(body.x, body.y, 13);
    noStroke(); fill(PAL.text); textSize(12);
    text(body.label, body.x + (body.x < cx ? -23 : 9), body.y - 13);
  }
  pop();
  const info = relative ? 'μ = ' + fmt(q / (1 + q) ** 2, 4) : 'q = ' + fmt(q, 2);
  noStroke(); fill(PAL.muted); textAlign(LEFT, BOTTOM); textSize(11);
  text(`t = ${fmt(currentTime, 2)}   ·   r = ${fmt(Math.hypot(state[0], state[2]), 4)}   ·   ${info}`, area.x + 10, area.y + area.h - 7);
}

function graphModeData() {
  const tMax = Math.max(lastSampleTime(), 1e-9);
  const tRows = samples;
  const states = tRows.map(row => row.s);
  const current = stateAt(currentTime);
  const make = (x, y) => ({ x, y });
  if (controls.mode === 'Velocidade') return [
    { title: 'Velocidade horizontal vₓ(t)', xlabel: 't', ylabel: 'vₓ', color: PAL.blue,
      points: tRows.map(row => make(row.t, row.s[1])), cursor: make(currentTime, current[1]) },
    { title: 'Velocidade vertical vᵧ(t)', xlabel: 't', ylabel: 'vᵧ', color: PAL.green,
      points: tRows.map(row => make(row.t, row.s[3])), cursor: make(currentTime, current[3]) },
    { title: 'Hodógrafa (vₓ,vᵧ)', xlabel: 'vₓ', ylabel: 'vᵧ', color: PAL.purple,
      points: states.map(s => make(s[1], s[3])), cursor: make(current[1], current[3]), equalAxes: true }
  ];
  if (controls.mode === 'Fase x') return [
    { title: 'Posição x(t)', xlabel: 't', ylabel: 'x', color: PAL.blue,
      points: tRows.map(row => make(row.t, row.s[0])), cursor: make(currentTime, current[0]) },
    { title: 'Velocidade vₓ(t)', xlabel: 't', ylabel: 'vₓ', color: PAL.green,
      points: tRows.map(row => make(row.t, row.s[1])), cursor: make(currentTime, current[1]) },
    { title: 'Plano de fase (x,vₓ)', xlabel: 'x', ylabel: 'vₓ', color: PAL.purple,
      points: states.map(s => make(s[0], s[1])), cursor: make(current[0], current[1]), equalAxes: true }
  ];
  if (controls.mode === 'Fase y') return [
    { title: 'Posição y(t)', xlabel: 't', ylabel: 'y', color: PAL.blue,
      points: tRows.map(row => make(row.t, row.s[2])), cursor: make(currentTime, current[2]) },
    { title: 'Velocidade vᵧ(t)', xlabel: 't', ylabel: 'vᵧ', color: PAL.green,
      points: tRows.map(row => make(row.t, row.s[3])), cursor: make(currentTime, current[3]) },
    { title: 'Plano de fase (y,vᵧ)', xlabel: 'y', ylabel: 'vᵧ', color: PAL.purple,
      points: states.map(s => make(s[2], s[3])), cursor: make(current[2], current[3]), equalAxes: true }
  ];
  return [
    { title: 'Posição horizontal x(t)', xlabel: 't', ylabel: 'x', color: PAL.blue,
      points: tRows.map(row => make(row.t, row.s[0])), cursor: make(currentTime, current[0]) },
    { title: 'Posição vertical y(t)', xlabel: 't', ylabel: 'y', color: PAL.green,
      points: tRows.map(row => make(row.t, row.s[2])), cursor: make(currentTime, current[2]) },
    { title: 'Órbita relativa (x,y)', xlabel: 'x', ylabel: 'y', color: PAL.purple,
      points: states.map(s => make(s[0], s[2])), cursor: make(current[0], current[2]), equalAxes: true }
  ];
}

function finiteBounds(points, xKey, yKey) {
  let xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity;
  for (const p of points) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    xmin = Math.min(xmin, p.x); xmax = Math.max(xmax, p.x);
    ymin = Math.min(ymin, p.y); ymax = Math.max(ymax, p.y);
  }
  if (!Number.isFinite(xmin) || xmin === xmax) { xmin = -1; xmax = 1; }
  if (!Number.isFinite(ymin) || ymin === ymax) { ymin = -1; ymax = 1; }
  const xpad = 0.08 * (xmax - xmin), ypad = 0.10 * (ymax - ymin);
  return { xmin: xmin - xpad, xmax: xmax + xpad, ymin: ymin - ypad, ymax: ymax + ypad };
}

function drawPlotPanel(config) {
  const area = { x: config.x, y: config.y, w: config.w, h: config.h };
  drawPanelFrame(area, config.title);
  const margin = { left: 38, right: 9, top: 27, bottom: 30 };
  const plot = { x: area.x + margin.left, y: area.y + margin.top,
    w: Math.max(30, area.w - margin.left - margin.right), h: Math.max(30, area.h - margin.top - margin.bottom) };
  const points = config.series[0].points;
  let bounds = finiteBounds(points);
  if (config.equalAxes) {
    const span = Math.max(bounds.xmax - bounds.xmin, bounds.ymax - bounds.ymin);
    const cx = (bounds.xmax + bounds.xmin) / 2, cy = (bounds.ymax + bounds.ymin) / 2;
    bounds = { xmin: cx - span/2, xmax: cx + span/2, ymin: cy - span/2, ymax: cy + span/2 };
  }
  drawGrid(plot, bounds, config.xlabel, config.ylabel);
  for (const series of config.series) drawSeries(plot, bounds, series.points, series.color);
  if (config.cursor && Number.isFinite(config.cursor.x) && Number.isFinite(config.cursor.y)) {
    const cp = mapPoint(config.cursor, plot, bounds);
    noStroke(); fill(PAL.gold); circle(cp[0], cp[1], 7);
  }
}

function drawGrid(plot, bounds, xlabel, ylabel) {
  stroke(PAL.grid); strokeWeight(1); fill(PAL.muted); textSize(9);
  for (let i = 0; i <= 4; i++) {
    const x = plot.x + i * plot.w / 4;
    line(x, plot.y, x, plot.y + plot.h);
    const val = bounds.xmin + (bounds.xmax - bounds.xmin) * i / 4;
    noStroke(); textAlign(CENTER, TOP); text(fmt(val, 2), x, plot.y + plot.h + 3); stroke(PAL.grid);
  }
  for (let i = 0; i <= 4; i++) {
    const y = plot.y + i * plot.h / 4;
    line(plot.x, y, plot.x + plot.w, y);
    const val = bounds.ymax - (bounds.ymax - bounds.ymin) * i / 4;
    noStroke(); textAlign(RIGHT, CENTER); text(fmt(val, 2), plot.x - 4, y); stroke(PAL.grid);
  }
  noStroke(); fill(PAL.muted); textAlign(CENTER, BOTTOM); textSize(9); text(xlabel, plot.x + plot.w/2, plot.y + plot.h + 25);
  push(); translate(plot.x - 29, plot.y + plot.h/2); rotate(-HALF_PI); textAlign(CENTER, TOP); text(ylabel, 0, 0); pop();
}

function mapPoint(point, plot, bounds) {
  const x = plot.x + (point.x - bounds.xmin) / (bounds.xmax - bounds.xmin) * plot.w;
  const y = plot.y + (bounds.ymax - point.y) / (bounds.ymax - bounds.ymin) * plot.h;
  return [x, y];
}

function drawSeries(plot, bounds, points, color) {
  noFill(); stroke(color); strokeWeight(1.5); beginShape();
  for (const p of points) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    const pt = mapPoint(p, plot, bounds); vertex(pt[0], pt[1]);
  }
  endShape();
}

function drawEnergyPanel(area) {
  drawPanelFrame(area, 'Energias cinética, potencial e mecânica');
  const plot = { x: area.x + 44, y: area.y + 43, w: area.w - 56, h: area.h - 77 };
  const rows = samples;
  const energyRows = rows.map(row => ({ t: row.t, ...invariantValues(row.s) }));
  let ymin = Infinity, ymax = -Infinity;
  for (const row of energyRows) { ymin = Math.min(ymin, row.kinetic, row.potential, row.energy); ymax = Math.max(ymax, row.kinetic, row.potential, row.energy); }
  if (!Number.isFinite(ymin) || ymin === ymax) { ymin = -1; ymax = 1; }
  const pad = (ymax-ymin)*0.12 || 0.1; ymin -= pad; ymax += pad;
  drawGrid(plot, { xmin: 0, xmax: Math.max(lastSampleTime(), 1e-9), ymin, ymax }, 't', 'energia específica');
  const specs = [ ['kinetic', PAL.blue], ['potential', PAL.copper], ['energy', PAL.green] ];
  for (const [key, color] of specs) {
    const points = energyRows.map(row => ({ x: row.t, y: row[key] }));
    drawSeries(plot, { xmin: 0, xmax: Math.max(lastSampleTime(), 1e-9), ymin, ymax }, points, color);
  }
  const now = invariantValues(stateAt(currentTime));
  const cursor = mapPoint({ x: currentTime, y: now.energy }, plot,
    { xmin: 0, xmax: Math.max(lastSampleTime(), 1e-9), ymin, ymax });
  noStroke(); fill(PAL.gold); circle(cursor[0], cursor[1], 7);
  noStroke(); textAlign(LEFT, TOP); textSize(9);
  fill(PAL.blue); text('● cinética', area.x + 52, area.y + 24);
  fill(PAL.copper); text('● potencial', area.x + 120, area.y + 24);
  fill(PAL.green); text('● mecânica', area.x + 198, area.y + 24);
}

function keyPressed() {
  if (key === ' ') { isPlaying = !isPlaying; return false; }
  if (keyCode === LEFT_ARROW) { currentTime = Math.max(0, currentTime - 0.05); isPlaying = false; }
  if (keyCode === RIGHT_ARROW) { currentTime = Math.min(lastSampleTime(), currentTime + 0.05); isPlaying = false; }
}

