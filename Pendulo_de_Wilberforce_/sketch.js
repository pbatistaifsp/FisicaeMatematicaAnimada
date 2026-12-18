/*
  PÊNDULO DE WILBERFORCE — explorador didático em p5.js
  Adaptação do notebook Python Pendulo_de_Wilberforce(1).ipynb.

  Modelo (ângulo em radianos; r positivo para baixo):
    x = r - r_eq
    I θ¨ = -κ θ - c x
    m r¨ = -k x - c θ

  A gravidade já está incorporada no equilíbrio estático r_eq.
  Integração explícita por Runge–Kutta de quarta ordem, passo interno 0,002 s.
  Para executar: crie um sketch no editor p5.js e cole este arquivo em sketch.js.
*/

// 1. Constantes físicas, limites do modelo e estado
const G = 9.8;
const MASS = 1.0;             // kg
const K_LINEAR = 50.0;        // N/m
const K_TORSION = 0.50;       // N m/rad
const R_EQUILIBRIUM = 1.00;   // m (referência do notebook)
const I_RESONANCE = MASS * K_TORSION / K_LINEAR;
const T_END = 24.0;           // s no explorador interativo do notebook
const INTEGRATION_DT = 0.002; // s; RK4 fixo
const OUTPUT_DT = 0.01;       // amostragem visual uniforme
const SUBSTEPS_PER_SAMPLE = Math.round(OUTPUT_DT / INTEGRATION_DT);
const COLORS = {
  bg: '#070b10', panel: '#0d151d', border: '#263746', grid: '#22313d',
  text: '#dce5ec', muted: '#9eacb7', vertical: '#55a6e8', torsion: '#ee805e',
  coupling: '#62c7a5', total: '#d9c66c', mass: '#4386bd', spring: '#76c9d8',
  marker: '#f3d46b', white: '#f5f7f9'
};

let params = { theta0Deg: 0, radius0: 1.03, inertiaRatio: 1.0, eta: 0.08, speed: 1.0 };
let trajectory = [];
let simTime = 0;
let playing = false;
let lastFrameMs = 0;
let sketchCanvas;
let canvasW = 900;
let canvasH = 780;
let appRoot;

// 2. Modelo e integração numérica
function momentOfInertia() { return params.inertiaRatio * I_RESONANCE; }
function couplingConstant() { return params.eta * Math.sqrt(K_LINEAR * K_TORSION); }
function parametersAreStable() {
  const c = couplingConstant();
  return c * c < K_LINEAR * K_TORSION;
}
function naturalFrequencies() {
  const inertia = momentOfInertia();
  const wVertical2 = K_LINEAR / MASS;
  const wTorsion2 = K_TORSION / inertia;
  const c2Term = couplingConstant() ** 2 / (MASS * inertia);
  const center = (wVertical2 + wTorsion2) / 2;
  const spread = Math.sqrt(((wVertical2 - wTorsion2) / 2) ** 2 + c2Term);
  return { uncoupledVertical: Math.sqrt(wVertical2), uncoupledTorsion: Math.sqrt(wTorsion2),
    lower: Math.sqrt(Math.max(0, center - spread)), upper: Math.sqrt(Math.max(0, center + spread)) };
}

// Estado numérico: [θ, θ̇, r, ṙ].
function acceleration(state) {
  const theta = state[0], omega = state[1], radius = state[2], radialV = state[3];
  const x = radius - R_EQUILIBRIUM;
  const inertia = momentOfInertia();
  const c = couplingConstant();
  return [omega, (-K_TORSION * theta - c * x) / inertia,
    radialV, (-K_LINEAR * x - c * theta) / MASS];
}
function addScaled(a, b, scale) { return a.map((v, i) => v + b[i] * scale); }
function derivative(state) { return acceleration(state); }
function rk4Step(state, dt) {
  const k1 = derivative(state);
  const k2 = derivative(addScaled(state, k1, dt / 2));
  const k3 = derivative(addScaled(state, k2, dt / 2));
  const k4 = derivative(addScaled(state, k3, dt));
  return state.map((v, i) => v + dt * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) / 6);
}
function energyComponents(state) {
  const theta = state[0], omega = state[1], radius = state[2], radialV = state[3];
  const x = radius - R_EQUILIBRIUM, inertia = momentOfInertia(), c = couplingConstant();
  const vertical = 0.5 * MASS * radialV * radialV + 0.5 * K_LINEAR * x * x;
  const torsion = 0.5 * inertia * omega * omega + 0.5 * K_TORSION * theta * theta;
  const interaction = c * x * theta;
  return { vertical, torsion, interaction, total: vertical + torsion + interaction };
}
function simulate() {
  trajectory = [];
  const state = [radians(params.theta0Deg), 0, params.radius0, 0];
  let s = state.slice();
  const sampleCount = Math.round(T_END / OUTPUT_DT);
  trajectory.push({ t: 0, state: s.slice(), energy: energyComponents(s) });
  for (let sample = 1; sample <= sampleCount; sample++) {
    for (let j = 0; j < SUBSTEPS_PER_SAMPLE; j++) s = rk4Step(s, INTEGRATION_DT);
    const t = sample * OUTPUT_DT;
    if (s.every(Number.isFinite)) trajectory.push({ t, state: s.slice(), energy: energyComponents(s) });
    else break; // proteção contra estado numérico inválido
  }
  simTime = 0;
  playing = false;
  updateReadouts();
}
function sampleAt(time) {
  if (!trajectory.length) return { t: 0, state: [0, 0, R_EQUILIBRIUM, 0], energy: energyComponents([0, 0, R_EQUILIBRIUM, 0]) };
  const t = constrain(time, 0, trajectory[trajectory.length - 1].t);
  const index = Math.min(trajectory.length - 2, Math.floor(t / OUTPUT_DT));
  if (index < 0) return trajectory[0];
  const a = trajectory[index], b = trajectory[index + 1];
  const f = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
  const state = a.state.map((v, i) => lerp(v, b.state[i], f));
  // A energia armazenada pelo integrador é interpolada separadamente. Isso
  // evita que a interpolação linear do estado crie uma falsa deriva de E(t).
  const energy = {
    vertical: lerp(a.energy.vertical, b.energy.vertical, f),
    torsion: lerp(a.energy.torsion, b.energy.torsion, f),
    interaction: lerp(a.energy.interaction, b.energy.interaction, f),
    total: lerp(a.energy.total, b.energy.total, f)
  };
  return { t, state, energy };
}
function recalculate() {
  // Valores do notebook são restritos pelos próprios sliders e novamente limitados aqui.
  params.theta0Deg = constrain(Number(params.theta0Deg) || 0, 0, 180);
  params.radius0 = constrain(Number(params.radius0) || 1.03, 0.90, 1.10);
  params.inertiaRatio = constrain(Number(params.inertiaRatio) || 1.0, 0.50, 1.50);
  params.eta = constrain(Number(params.eta) || 0, 0, 0.20);
  if (!parametersAreStable()) params.eta = 0;
  simulate();
  syncControls();
}

// 3. Construção da interface responsiva
function setup() {
  buildInterface();
  const host = document.getElementById('visual');
  canvasW = Math.max(320, host.clientWidth || 900);
  canvasH = heightForWidth(canvasW);
  sketchCanvas = createCanvas(canvasW, canvasH);
  sketchCanvas.parent(host);
  pixelDensity(Math.min(window.devicePixelRatio || 1, 2));
  textFont('system-ui, sans-serif');
  recalculate();
  bindInterface();
}
function buildInterface() {
  document.body.style.margin = '0';
  document.body.style.background = COLORS.bg;
  document.body.style.color = COLORS.text;
  document.body.style.fontFamily = 'system-ui, sans-serif';
  document.body.style.fontSize = '16px';
  const css = document.createElement('style');
  css.textContent = `
    #wilberforce-app{max-width:1500px;margin:0 auto;padding:20px;box-sizing:border-box;color:${COLORS.text};}
    #wilberforce-app *{box-sizing:border-box}
    #wilberforce-app h1{font-size:clamp(1.5rem,3vw,2.25rem);margin:0 0 8px}
    #wilberforce-app .intro{color:#b6c2cc;margin:0 0 12px;line-height:1.5}
    #wilberforce-app .sketch-download{display:inline-block;margin:0 0 18px;background:#173543;color:#f4f7f8;border:1px solid #355563;border-radius:7px;padding:9px 12px;text-decoration:none;font-weight:600}
    #wilberforce-app .sketch-download:hover{background:#215064}
    #wilberforce-app .work{display:grid;grid-template-columns:minmax(0,1fr) 310px;gap:16px;align-items:start}
    #wilberforce-app .visual-shell,#wilberforce-app .controls,#wilberforce-app .info{background:#0a1118;border:1px solid ${COLORS.border};border-radius:12px;overflow:hidden}
    #wilberforce-app .visual-shell{padding:8px;min-width:0}
    #wilberforce-app .visual-shell canvas{display:block;width:100%!important;height:auto!important}
    #wilberforce-app .controls{padding:16px;position:sticky;top:12px}
    #wilberforce-app h2{font-size:1.05rem;margin:0 0 12px}
    #wilberforce-app .control{margin:14px 0}
    #wilberforce-app .control label{display:block;font-weight:600;margin-bottom:6px}
    #wilberforce-app .value{float:right;color:#a9d7ef;font-variant-numeric:tabular-nums}
    #wilberforce-app input[type=range]{width:100%;accent-color:#54b9c0}
    #wilberforce-app .limits{display:flex;justify-content:space-between;color:#aab6bf;font-size:.82rem;margin-top:2px}
    #wilberforce-app .buttons{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-top:14px}
    #wilberforce-app button{background:#173543;color:#f4f7f8;border:1px solid #355563;border-radius:7px;padding:9px 7px;font:inherit;cursor:pointer}
    #wilberforce-app button:hover{background:#215064}
    #wilberforce-app button:focus-visible,#wilberforce-app input:focus-visible{outline:2px solid #f3d46b;outline-offset:2px}
    #wilberforce-app .status{font-size:.9rem;color:#bdd0d8;min-height:2.5em;margin-top:12px}
    #wilberforce-app .info{margin-top:16px;padding:16px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;line-height:1.5}
    #wilberforce-app .info p{margin:6px 0;color:#b7c3cc}
    #wilberforce-app .readouts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
    #wilberforce-app .chip{background:#111c25;border-radius:7px;padding:9px;font-size:.9rem}
    @media(max-width:900px){#wilberforce-app .work{grid-template-columns:1fr}#wilberforce-app .controls{position:static}#wilberforce-app .info{grid-template-columns:1fr}}
    @media(max-width:560px){#wilberforce-app{padding:12px}#wilberforce-app .readouts{grid-template-columns:1fr 1fr}}
  `;
  document.head.appendChild(css);
  appRoot = createDiv();
  appRoot.id('wilberforce-app');
  appRoot.html(`
    <header>
      <h1>Pêndulo de Wilberforce</h1>
      <p class="intro">Explore o acoplamento entre a oscilação vertical da massa e a torção em torno do próprio eixo. Observe a sintonia, os batimentos e a transferência de energia.</p>
      <a class="sketch-download" href="./sketch.js" download="sketch.js">Baixar sketch.js completo</a>
    </header>
    <section class="work" aria-label="Animação, gráficos e controles">
      <div class="visual-shell"><div id="visual"></div></div>
      <aside class="controls">
        <h2>Condições iniciais e parâmetros</h2>
        <p style="color:#b6c2cc;margin:0">O corpo parte do repouso. Os sliders usam os intervalos do notebook.</p>
        <div class="control"><label for="theta0">Torção inicial θ₀ <span class="value" id="theta0-value"></span></label><input id="theta0" type="range" min="0" max="180" step="1" value="0"><div class="limits"><span>0°</span><span>180° · passo 1°</span></div></div>
        <div class="control"><label for="radius0">Posição vertical inicial r₀ <span class="value" id="radius0-value"></span></label><input id="radius0" type="range" min="0.90" max="1.10" step="0.01" value="1.03"><div class="limits"><span>0,90 m</span><span>1,10 m · passo 0,01 m</span></div></div>
        <div class="control"><label for="inertia">Momento de inércia I/I<sub>res</sub> <span class="value" id="inertia-value"></span></label><input id="inertia" type="range" min="0.50" max="1.50" step="0.05" value="1.00"><div class="limits"><span>0,50</span><span>1,50 · passo 0,05</span></div></div>
        <div class="control"><label for="eta">Acoplamento η = c/√(kκ) <span class="value" id="eta-value"></span></label><input id="eta" type="range" min="0" max="0.20" step="0.01" value="0.08"><div class="limits"><span>0</span><span>0,20 · passo 0,01</span></div></div>
        <div class="control"><label for="speed">Velocidade da reprodução <span class="value" id="speed-value"></span></label><input id="speed" type="range" min="0.25" max="2" step="0.25" value="1"><div class="limits"><span>0,25×</span><span>2× · passo 0,25×</span></div></div>
        <div class="control"><label for="time">Instante da simulação <span class="value" id="time-value"></span></label><input id="time" type="range" min="0" max="24" step="0.01" value="0"><div class="limits"><span>0 s</span><span>24 s</span></div></div>
        <div class="buttons"><button id="play">Reproduzir</button><button id="pause">Pausar</button><button id="restart">Reiniciar</button></div>
        <div class="buttons"><button id="restore">Restaurar valores iniciais</button><button id="export">Exportar PNG</button></div>
        <div class="status" id="status">Pronto. A solução representa 24 s de movimento.</div>
      </aside>
    </section>
    <section class="info">
      <div><h2>Parâmetros e frequências</h2><div class="readouts" id="parameter-readouts"></div><p id="frequency-readout"></p><p id="stability-readout"></p></div>
      <div><h2>Como explorar</h2><p>Compare η = 0 com η &gt; 0; depois varie I/I<sub>res</sub> em torno de 1. A sintonia dos osciladores desacoplados ocorre em I = I<sub>res</sub>. Com acoplamento, as frequências modais se separam.</p><p>Observe se os máximos de energia torsional acompanham os mínimos da envoltória vertical. Experimente alterar θ₀ e r₀ separadamente.</p><p><strong>Nota do modelo:</strong> trata-se de uma aproximação linear para pequenas deformações, sem atrito. A animação é esquemática; as curvas e energias vêm da integração das equações.</p></div>
    </section>
  `);
}
function bindInterface() {
  const inputs = { theta0: 'theta0', radius0: 'radius0', inertia: 'inertia', eta: 'eta' };
  Object.entries(inputs).forEach(([key, id]) => document.getElementById(id).addEventListener('input', event => {
    params[key === 'theta0' ? 'theta0Deg' : key === 'radius0' ? 'radius0' : key === 'inertia' ? 'inertiaRatio' : 'eta'] = Number(event.target.value);
    recalculate(); setStatus('Parâmetros atualizados; a integração foi recalculada.');
  }));
  document.getElementById('speed').addEventListener('input', e => { params.speed = Number(e.target.value); syncControls(); });
  document.getElementById('time').addEventListener('input', e => { playing = false; simTime = Number(e.target.value); updateReadouts(); });
  document.getElementById('play').addEventListener('click', () => { if (simTime >= T_END) simTime = 0; playing = true; lastFrameMs = millis(); setStatus('Reprodução em andamento.'); });
  document.getElementById('pause').addEventListener('click', () => { playing = false; setStatus('Reprodução pausada.'); });
  document.getElementById('restart').addEventListener('click', () => { playing = false; simTime = 0; updateReadouts(); setStatus('Simulação reiniciada em t = 0.'); });
  document.getElementById('restore').addEventListener('click', () => {
    params = { theta0Deg: 0, radius0: 1.03, inertiaRatio: 1.0, eta: 0.08, speed: 1.0 };
    recalculate(); setStatus('Configuração inicial restaurada.');
  });
  document.getElementById('export').addEventListener('click', () => saveCanvas(sketchCanvas, 'pendulo-de-wilberforce', 'png'));
}
function syncControls() {
  const values = { 'theta0': `${params.theta0Deg}°`, 'radius0': `${format(params.radius0, 2)} m`,
    'inertia': format(params.inertiaRatio, 2), 'eta': format(params.eta, 2), 'speed': `${format(params.speed, 2)}×`, 'time': `${format(simTime, 2)} s` };
  for (const id of Object.keys(values)) {
    const input = document.getElementById(id), output = document.getElementById(`${id}-value`);
    if (input && id !== 'time') input.value = String(id === 'theta0' ? params.theta0Deg : id === 'radius0' ? params.radius0 : id === 'inertia' ? params.inertiaRatio : id === 'eta' ? params.eta : params.speed);
    if (output) output.textContent = values[id];
  }
  const time = document.getElementById('time'); if (time) time.value = String(simTime);
}
function updateReadouts() {
  syncControls();
  const q = sampleAt(simTime), f = naturalFrequencies(), energy0 = trajectory[0]?.energy.total || 0;
  const e = q.energy;
  const energyDrift = energy0 !== 0 ? 100 * (e.total - energy0) / Math.abs(energy0) : 0;
  const parts = [
    `<div class="chip">m = ${format(MASS, 2)} kg</div>`,
    `<div class="chip">I = ${format(momentOfInertia(), 4)} kg·m²</div>`,
    `<div class="chip">k = ${format(K_LINEAR, 1)} N/m</div>`,
    `<div class="chip">κ = ${format(K_TORSION, 2)} N·m/rad</div>`,
    `<div class="chip">c = ${format(couplingConstant(), 3)} N/rad</div>`,
    `<div class="chip">r<sub>eq</sub> = ${format(R_EQUILIBRIUM, 2)} m</div>`
  ];
  const p = document.getElementById('parameter-readouts'); if (p) p.innerHTML = parts.join('');
  const fr = document.getElementById('frequency-readout');
  if (fr) fr.innerHTML = `ω<sub>0</sub> = ${format(f.uncoupledVertical, 3)} rad/s; ω<sub>1</sub> = ${format(f.uncoupledTorsion, 3)} rad/s.<br>Modos acoplados: ω<sub>−</sub> = ${format(f.lower, 3)} e ω<sub>+</sub> = ${format(f.upper, 3)} rad/s.`;
  const sr = document.getElementById('stability-readout');
  if (sr) sr.textContent = `Energia total atual: ${format(e.total * 1000, 3)} mJ; variação relativa em relação ao início: ${format(energyDrift, 5)}%.`;
}
function setStatus(message) { const el = document.getElementById('status'); if (el) el.textContent = message; }
function format(value, digits) { return Number(value).toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits }); }

// 4. Escalas e transformação de coordenadas da tela
function heightForWidth(w) { return w < 760 ? 290 + 3 * 212 + 212 + 54 : 285 + 246 + 220 + 52; }
function windowResized() {
  const host = document.getElementById('visual'); if (!host || !sketchCanvas) return;
  canvasW = Math.max(320, host.clientWidth || 900); canvasH = heightForWidth(canvasW);
  resizeCanvas(canvasW, canvasH);
}
function formatTick(v, digits = 2) { return format(v, digits); }
function panelFrame(x, y, w, h, title) {
  noStroke(); fill(COLORS.panel); rect(x, y, w, h, 9);
  stroke(COLORS.border); strokeWeight(1); noFill(); rect(x, y, w, h, 9);
  noStroke(); fill(COLORS.text); textAlign(LEFT, TOP); textSize(width < 560 ? 11 : 13); text(title, x + 10, y + 8);
}

// 5. Animação física esquemática: extensão vertical e orientação torsional
function drawPhysicalAnimation(x, y, w, h) {
  panelFrame(x, y, w, h, 'Animação sincronizada — deslocamento vertical e torção');
  const q = sampleAt(simTime), s = q.state;
  noStroke(); fill(COLORS.muted); textSize(11); textAlign(LEFT, TOP);
  text(`t = ${format(simTime, 2)} s   θ = ${format(degrees(s[0]), 2)}°   r = ${format(s[2], 3)} m   x = ${format(s[2] - R_EQUILIBRIUM, 3)} m`, x + 12, y + 30);
  const leftX = x + w * 0.32, anchorY = y + 64, bottomY = y + h - 28;
  const rValues = trajectory.map(a => a.state[2]);
  let rMin = Math.min(...rValues), rMax = Math.max(...rValues);
  const span = Math.max(0.18, rMax - rMin); rMin -= span * 0.18; rMax += span * 0.18;
  const yMass = map(s[2], rMin, rMax, anchorY + 52, bottomY - 46);
  const yEq = map(R_EQUILIBRIUM, rMin, rMax, anchorY + 52, bottomY - 46);
  stroke('#b6c4ce'); strokeWeight(5); line(leftX - 82, anchorY, leftX + 82, anchorY);
  stroke(COLORS.muted); strokeWeight(2); line(leftX - 72, anchorY, leftX + 72, anchorY);
  // Linha tracejada indica o equilíbrio estático; r é medido para baixo.
  drawingContext.save(); drawingContext.setLineDash([5, 5]); stroke('#85939d'); strokeWeight(1); line(x + 24, yEq, x + w * 0.59, yEq); drawingContext.restore();
  noStroke(); fill(COLORS.muted); textSize(10); textAlign(LEFT, CENTER); text('rₑq', x + 27, yEq - 9);
  drawSpring(leftX, anchorY + 3, yMass - 25);
  noStroke(); fill(COLORS.mass); rect(leftX - 48, yMass - 24, 96, 48, 8);
  stroke('#a8d9e8'); strokeWeight(1.5); noFill(); ellipse(leftX, yMass - 23, 96, 15);
  noStroke(); fill(COLORS.white); textAlign(CENTER, CENTER); textSize(13); text('massa m', leftX, yMass + 1);
  noStroke(); fill(COLORS.muted); textAlign(LEFT, TOP); textSize(10); text('Vista lateral', x + 18, y + 52);
  // Vista superior: a marca radial acompanha o ângulo de torção θ(t).
  const cx = x + w * 0.76, cy = y + h * 0.56, diskR = Math.min(76, h * 0.29, w * 0.12);
  noStroke(); fill(COLORS.muted); textAlign(CENTER, BOTTOM); textSize(10); text('Vista superior — orientação da massa', cx, cy - diskR - 8);
  stroke(COLORS.border); strokeWeight(2); fill('#14232e'); circle(cx, cy, 2 * diskR);
  push(); translate(cx, cy); rotate(s[0]);
  stroke(COLORS.torsion); strokeWeight(5); line(0, 0, diskR * 0.82, 0);
  noStroke(); fill(COLORS.torsion); circle(diskR * 0.82, 0, 10);
  stroke('#f2c6b7'); strokeWeight(2); line(-diskR * 0.52, 0, diskR * 0.52, 0);
  pop();
  noStroke(); fill(COLORS.text); textAlign(CENTER, TOP); textSize(11); text(`θ = ${format(degrees(s[0]), 1)}°`, cx, cy + diskR + 8);
  textAlign(LEFT, BOTTOM); fill(COLORS.muted); text('Representação esquemática; a escala gráfica não altera a integração.', x + 12, y + h - 6);
}
function drawSpring(cx, y1, y2) {
  const end = Math.max(y1 + 12, y2), turns = 12, amp = 14;
  stroke(COLORS.spring); strokeWeight(2); noFill(); beginShape();
  vertex(cx, y1); vertex(cx, y1 + 5);
  const usable = end - y1 - 10;
  for (let i = 1; i <= turns * 2; i++) vertex(cx + (i % 2 ? amp : -amp), y1 + 5 + usable * i / (turns * 2));
  vertex(cx, end); endShape();
}

// 6. Gráficos das coordenadas físicas e da energia
function draw() {
  background(COLORS.bg);
  const margin = 10, gap = 10, compact = width < 760;
  const animationH = compact ? 260 : 270;
  drawPhysicalAnimation(margin, margin, width - 2 * margin, animationH);
  let y = margin + animationH + gap;
  if (compact) {
    const ph = 202, pw = width - 2 * margin;
    drawTimeChart(margin, y, pw, ph, 'theta'); y += ph + gap;
    drawTimeChart(margin, y, pw, ph, 'radius'); y += ph + gap;
    drawConfigurationChart(margin, y, pw, ph); y += ph + gap;
  } else {
    const pw = (width - 2 * margin - 2 * gap) / 3, ph = 236;
    drawTimeChart(margin, y, pw, ph, 'theta');
    drawTimeChart(margin + pw + gap, y, pw, ph, 'radius');
    drawConfigurationChart(margin + 2 * (pw + gap), y, pw, ph);
    y += ph + gap;
  }
  drawEnergyChart(margin, y, width - 2 * margin, 204);
  if (playing) advanceTime();
}
function plotBox(x, y, w, h) { return { l: 46, r: 10, t: 31, b: 34, px: x + 46, py: y + 31, pw: w - 56, ph: h - 65 }; }
function drawGridAndYLabels(px, py, pw, ph, lo, hi, digits, xLabel, yLabel) {
  stroke(COLORS.grid); strokeWeight(1);
  for (let i = 0; i <= 4; i++) { const yy = py + ph * i / 4; line(px, yy, px + pw, yy); }
  for (let i = 0; i <= 4; i++) { const xx = px + pw * i / 4; line(xx, py, xx, py + ph); }
  if (lo < 0 && hi > 0) { stroke('#82919d'); line(px, map(0, lo, hi, py + ph, py), px + pw, map(0, lo, hi, py + ph, py)); }
  noStroke(); fill(COLORS.muted); textSize(9); textAlign(RIGHT, CENTER);
  for (let i = 0; i <= 4; i++) text(formatTick(lerp(hi, lo, i / 4), digits), px - 5, py + ph * i / 4);
  textAlign(CENTER, TOP);
  for (let i = 0; i <= 4; i++) text(formatTick(T_END * i / 4, 1), px + pw * i / 4, py + ph + 4);
  textSize(10); text(xLabel, px + pw / 2, py + ph + 19);
  push(); translate(px - 34, py + ph / 2); rotate(-HALF_PI); text(yLabel, 0, 0); pop();
}
function drawTimeChart(x, y, w, h, kind) {
  const title = kind === 'theta' ? 'Torção θ(t)' : 'Posição vertical r(t)';
  panelFrame(x, y, w, h, title);
  const b = plotBox(x, y, w, h);
  let values, lo, hi, color, digits, ylabel;
  if (kind === 'theta') {
    values = trajectory.map(q => degrees(q.state[0]));
    const absMax = Math.max(1, ...values.map(v => Math.abs(v)));
    lo = -absMax * 1.12; hi = absMax * 1.12; color = COLORS.torsion; digits = 1; ylabel = 'θ (°)';
  } else {
    values = trajectory.map(q => q.state[2]);
    const minV = Math.min(...values), maxV = Math.max(...values), pad = Math.max(0.02, (maxV - minV) * 0.12);
    lo = minV - pad; hi = maxV + pad; color = COLORS.vertical; digits = 3; ylabel = 'r (m)';
  }
  drawGridAndYLabels(b.px, b.py, b.pw, b.ph, lo, hi, digits, 't (s)', ylabel);
  drawingContext.save(); drawingContext.beginPath(); drawingContext.rect(b.px, b.py, b.pw, b.ph); drawingContext.clip();
  noFill(); stroke(color); strokeWeight(2); beginShape();
  trajectory.forEach(q => { const val = kind === 'theta' ? degrees(q.state[0]) : q.state[2]; vertex(map(q.t, 0, T_END, b.px, b.px + b.pw), map(val, lo, hi, b.py + b.ph, b.py)); });
  endShape();
  const s = sampleAt(simTime).state, current = kind === 'theta' ? degrees(s[0]) : s[2];
  drawCursor(b.px, b.py, b.pw, b.ph, simTime, current, lo, hi, color);
  drawingContext.restore();
}
function drawConfigurationChart(x, y, w, h) {
  panelFrame(x, y, w, h, 'Plano físico de configurações r(θ)');
  const b = plotBox(x, y, w, h);
  const thetaValues = trajectory.map(q => degrees(q.state[0]));
  const rValues = trajectory.map(q => q.state[2]);
  let xlo = Math.min(...thetaValues), xhi = Math.max(...thetaValues), ylo = Math.min(...rValues), yhi = Math.max(...rValues);
  if (xhi - xlo < 0.5) { xlo -= 0.25; xhi += 0.25; }
  if (yhi - ylo < 0.02) { ylo -= 0.01; yhi += 0.01; }
  const xpad = (xhi - xlo) * 0.1, ypad = (yhi - ylo) * 0.1; xlo -= xpad; xhi += xpad; ylo -= ypad; yhi += ypad;
  stroke(COLORS.grid); strokeWeight(1);
  for (let i = 0; i <= 4; i++) { line(b.px, b.py + b.ph * i / 4, b.px + b.pw, b.py + b.ph * i / 4); line(b.px + b.pw * i / 4, b.py, b.px + b.pw * i / 4, b.py + b.ph); }
  noStroke(); fill(COLORS.muted); textSize(9); textAlign(RIGHT, CENTER);
  for (let i = 0; i <= 4; i++) text(format(lerp(yhi, ylo, i / 4), 3), b.px - 5, b.py + b.ph * i / 4);
  textAlign(CENTER, TOP);
  for (let i = 0; i <= 4; i++) text(format(lerp(xlo, xhi, i / 4), 1), b.px + b.pw * i / 4, b.py + b.ph + 4);
  textSize(10); text('θ (°)', b.px + b.pw / 2, b.py + b.ph + 19);
  push(); translate(b.px - 34, b.py + b.ph / 2); rotate(-HALF_PI); text('r (m)', 0, 0); pop();
  drawingContext.save(); drawingContext.beginPath(); drawingContext.rect(b.px, b.py, b.pw, b.ph); drawingContext.clip();
  noFill(); stroke(COLORS.coupling); strokeWeight(2); beginShape();
  trajectory.forEach(q => vertex(map(degrees(q.state[0]), xlo, xhi, b.px, b.px + b.pw), map(q.state[2], ylo, yhi, b.py + b.ph, b.py)));
  endShape();
  const s = sampleAt(simTime).state;
  noStroke(); fill(COLORS.marker); circle(map(degrees(s[0]), xlo, xhi, b.px, b.px + b.pw), map(s[2], ylo, yhi, b.py + b.ph, b.py), 8);
  drawingContext.restore();
}
function drawEnergyChart(x, y, w, h) {
  panelFrame(x, y, w, h, 'Energias sincronizadas — conservação da energia total');
  const b = plotBox(x, y, w, h);
  const maxAbs = Math.max(0.001, ...trajectory.map(q => Math.abs(q.energy.total)), ...trajectory.map(q => Math.abs(q.energy.vertical)), ...trajectory.map(q => Math.abs(q.energy.torsion)), ...trajectory.map(q => Math.abs(q.energy.interaction)));
  const lo = -0.08 * maxAbs, hi = maxAbs * 1.08;
  stroke(COLORS.grid); strokeWeight(1);
  for (let i = 0; i <= 4; i++) { line(b.px, b.py + b.ph * i / 4, b.px + b.pw, b.py + b.ph * i / 4); line(b.px + b.pw * i / 4, b.py, b.px + b.pw * i / 4, b.py + b.ph); }
  noStroke(); fill(COLORS.muted); textSize(9); textAlign(RIGHT, CENTER);
  for (let i = 0; i <= 4; i++) text(format(lerp(hi, lo, i / 4) * 1000, 2), b.px - 5, b.py + b.ph * i / 4);
  textAlign(CENTER, TOP); for (let i = 0; i <= 4; i++) text(format(T_END * i / 4, 1), b.px + b.pw * i / 4, b.py + b.ph + 4);
  textSize(10); text('t (s)', b.px + b.pw / 2, b.py + b.ph + 19);
  push(); translate(b.px - 34, b.py + b.ph / 2); rotate(-HALF_PI); text('E (mJ)', 0, 0); pop();
  const series = [ ['vertical', 'Vertical', COLORS.vertical], ['torsion', 'Torção', COLORS.torsion], ['interaction', 'Interação', COLORS.coupling], ['total', 'Total', COLORS.total] ];
  drawingContext.save(); drawingContext.beginPath(); drawingContext.rect(b.px, b.py, b.pw, b.ph); drawingContext.clip();
  for (const [key, label, color] of series) {
    noFill(); stroke(color); strokeWeight(key === 'total' ? 2.5 : 1.7); beginShape();
    trajectory.forEach(q => vertex(map(q.t, 0, T_END, b.px, b.px + b.pw), map(q.energy[key], lo, hi, b.py + b.ph, b.py)));
    endShape();
    if (key === 'total') {
      const e = sampleAt(simTime).energy.total;
      noStroke(); fill(color); circle(map(simTime, 0, T_END, b.px, b.px + b.pw), map(e, lo, hi, b.py + b.ph, b.py), 7);
    }
  }
  drawingContext.restore();
  let lx = b.px + 4;
  for (const [, label, color] of series) { stroke(color); strokeWeight(3); line(lx, y + 24, lx + 17, y + 24); noStroke(); fill(COLORS.text); textSize(9); textAlign(LEFT, CENTER); text(label, lx + 21, y + 24); lx += label.length * 6.2 + 44; }
}
function drawCursor(px, py, pw, ph, time, value, lo, hi, color) {
  const xx = map(time, 0, T_END, px, px + pw), yy = map(value, lo, hi, py + ph, py);
  drawingContext.save(); drawingContext.setLineDash([4, 4]); stroke(COLORS.marker); strokeWeight(1); line(xx, py, xx, py + ph); drawingContext.restore();
  noStroke(); fill(color); circle(xx, yy, 8);
}

// 7. Controle temporal e instruções de atualização
function advanceTime() {
  const now = millis();
  const elapsed = constrain((now - lastFrameMs) / 1000, 0, 0.08);
  lastFrameMs = now;
  simTime += elapsed * params.speed;
  if (simTime >= T_END) { simTime = T_END; playing = false; setStatus('Fim dos 24 s de solução.'); }
  updateReadouts();
}
