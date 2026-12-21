/*
  PÊNDULO DE FOUCAULT — Explorador didático p5.js

  Modelo horizontal linearizado do notebook:
    x'' = -ω₀² x + 2β y'
    y'' = -ω₀² y - 2β x'
    ω₀² = g/L;  β = Ω sen(λ)

  Estado: [x, vx, y, vy]. Posições em m, velocidades em m/s e tempo em s.
  Integração: RK4 com passo fixo de 0,01 s; amostras a cada 0,05 s.
  A solução analítica do notebook é usada para conferir o erro numérico.

  Para executar no editor p5.js, cole o arquivo inteiro em sketch.js e execute.
*/

// 1. Constantes, parâmetros e estado
const G = 9.81;
const OMEGA_EARTH = 2 * Math.PI / 86164;
const T_END = 120;
const SAMPLE_DT = 0.05;
const RK_DT = 0.01;
const SUBSTEPS = Math.round(SAMPLE_DT / RK_DT);
const PREC_HOURS_PER_REAL_SECOND = 1;
const C = {
  bg: '#070b10', panel: '#0d151d', border: '#293947', grid: '#263640',
  text: '#e0e7ed', muted: '#a8b5bf', blue: '#58a6e8', green: '#63c7a5',
  copper: '#e2835e', gold: '#f2d36b', purple: '#b88be8', white: '#f4f7f8'
};
const DEFAULTS = {
  latitude: -23, length: 30, amplitude: 1,
  direction: 'east', horizon: 6, speed: 1, zoom: 1
};

let params = { ...DEFAULTS };
let trajectory = [];
let numericalError = 0;
let energyDrift = 0;
let t = 0;
let precessionHours = 0;
let playing = false;
let playingPrecession = false;
let previousFrameMs = 0;
let app, canvas, canvasW = 900;
let view = { zoom: 1, dx: 0, dy: 0, dragging: false, px: 0, py: 0 };

// 2. Modelo matemático, integração RK4 e solução analítica
function modelCoefficients() {
  return {
    omega02: G / params.length,
    beta: OMEGA_EARTH * Math.sin(radians(params.latitude))
  };
}

function initialState() {
  return params.direction === 'north'
    ? [0, 0, params.amplitude, 0]
    : [params.amplitude, 0, 0, 0];
}

function derivative(s, omega02, beta) {
  const [x, vx, y, vy] = s;
  return [vx, -omega02 * x + 2 * beta * vy,
          vy, -omega02 * y - 2 * beta * vx];
}

function addScaled(a, b, f) { return a.map((v, i) => v + f * b[i]); }

function rk4(s, dt, omega02, beta) {
  const k1 = derivative(s, omega02, beta);
  const k2 = derivative(addScaled(s, k1, dt / 2), omega02, beta);
  const k3 = derivative(addScaled(s, k2, dt / 2), omega02, beta);
  const k4 = derivative(addScaled(s, k3, dt), omega02, beta);
  return s.map((v, i) => v + dt * (k1[i] + 2*k2[i] + 2*k3[i] + k4[i]) / 6);
}

function energies(s) {
  const m = 1; // kg; fixo no notebook
  const omega02 = G / params.length;
  return {
    K: 0.5 * m * (s[1]**2 + s[3]**2),
    U: 0.5 * m * omega02 * (s[0]**2 + s[2]**2)
  };
}

function sample(time, s) {
  const e = energies(s);
  return { t: time, x: s[0], vx: s[1], y: s[2], vy: s[3],
    K: e.K, U: e.U, E: e.K + e.U };
}

function integrate() {
  const { omega02, beta } = modelCoefficients();
  let s = initialState();
  const data = [sample(0, s)];
  const count = Math.round(T_END / SAMPLE_DT);
  for (let n = 1; n <= count; n++) {
    for (let j = 0; j < SUBSTEPS; j++) s = rk4(s, RK_DT, omega02, beta);
    data.push(sample(n * SAMPLE_DT, s));
  }
  return data;
}

// Forma complexa q=x+iy da solução exata das equações linearizadas.
function analyticState(time, s0) {
  const { omega02, beta } = modelCoefficients();
  const nu = Math.sqrt(omega02 + beta * beta);
  const [x0, vx0, y0, vy0] = s0;
  const dR = (vx0 - beta * y0) / nu;
  const dI = (vy0 + beta * x0) / nu;
  const c = Math.cos(nu * time), s = Math.sin(nu * time);
  const uR = x0 * c + dR * s;
  const uI = y0 * c + dI * s;
  const cb = Math.cos(beta * time), sb = Math.sin(beta * time);
  const x = cb * uR + sb * uI;
  const y = cb * uI - sb * uR;
  const vR = nu * (dR * c - x0 * s) + beta * uI;
  const vI = nu * (dI * c - y0 * s) - beta * uR;
  const vx = cb * vR + sb * vI;
  const vy = cb * vI - sb * vR;
  return [x, vx, y, vy];
}

function maxNumericalError() {
  const s0 = initialState();
  let error = 0;
  for (const p of trajectory) {
    const exact = analyticState(p.t, s0);
    [p.x, p.vx, p.y, p.vy].forEach((v, i) => {
      error = Math.max(error, Math.abs(v - exact[i]));
    });
  }
  return error;
}

function atTime(time) {
  if (!trajectory.length) return null;
  const clamped = constrain(time, 0, T_END);
  const i = constrain(Math.floor(clamped / SAMPLE_DT), 0, trajectory.length - 2);
  const a = trajectory[i], b = trajectory[i + 1];
  const f = (clamped - a.t) / (b.t - a.t);
  const mix = key => lerp(a[key], b[key], f);
  return { t: clamped, x: mix('x'), vx: mix('vx'), y: mix('y'), vy: mix('vy'),
    K: mix('K'), U: mix('U'), E: mix('E') };
}

function precessionRate() {
  const { beta } = modelCoefficients();
  return -degrees(beta) * 3600; // graus por hora, com sinal
}

function precessionAngle(hours) { return precessionRate() * hours; }

function precessionPeriod() {
  const { beta } = modelCoefficients();
  return Math.abs(beta) < 1e-15 ? Infinity : 2 * Math.PI / Math.abs(beta) / 3600;
}

function fmt(v, digits = 3) {
  return Number(v).toLocaleString('pt-BR', {
    minimumFractionDigits: digits, maximumFractionDigits: digits
  });
}

function safeNumber(v, min, max, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? constrain(n, min, max) : fallback;
}

function recalculate() {
  params.latitude = safeNumber(params.latitude, -90, 90, -23);
  params.length = safeNumber(params.length, 15, 80, 30);
  params.amplitude = safeNumber(params.amplitude, 0.1, 1.5, 1);
  params.horizon = safeNumber(params.horizon, 1, 24, 6);
  t = 0;
  playing = false;
  precessionHours = constrain(precessionHours, 0, params.horizon);
  trajectory = integrate();
  numericalError = maxNumericalError();
  const E0 = trajectory[0]?.E || 1;
  energyDrift = trajectory.reduce((max, q) => Math.max(max, Math.abs(q.E / E0 - 1)), 0);
  refreshReadouts();
  syncControls();
}

// 3. Interface responsiva em HTML gerada pelo próprio sketch
function setup() {
  buildInterface();
  const host = document.getElementById('canvas-host');
  canvasW = Math.max(320, host.clientWidth || 900);
  canvas = createCanvas(canvasW, canvasHeight(canvasW));
  canvas.parent(host);
  pixelDensity(1);
  textFont('system-ui, sans-serif');
  bindControls();
  recalculate();
}

function buildInterface() {
  document.body.style.cssText = `margin:0;background:${C.bg};color:${C.text};font-family:system-ui,sans-serif`;
  const css = document.createElement('style');
  css.textContent = `
    #foucault-app{max-width:1540px;margin:auto;padding:20px;box-sizing:border-box;color:${C.text};font:16px system-ui,sans-serif}
    #foucault-app *{box-sizing:border-box} #foucault-app h1{font-size:clamp(1.55rem,3vw,2.2rem);margin:0 0 8px}
    #foucault-app h2{font-size:1.05rem;margin:0 0 10px} #foucault-app p{line-height:1.5;color:#bdc8d0;margin:8px 0}
    #foucault-app .intro{margin:0 0 16px} #foucault-app .layout{display:grid;grid-template-columns:minmax(0,1fr) 325px;gap:16px;align-items:start}
    #foucault-app .visual,#foucault-app .controls,#foucault-app .below{background:#0a1118;border:1px solid ${C.border};border-radius:12px;overflow:hidden}
    #foucault-app .visual{padding:8px;min-width:0} #foucault-app canvas{display:block;width:100%!important;height:auto!important}
    #foucault-app .controls{padding:15px;position:sticky;top:12px} #foucault-app .control{margin:12px 0}
    #foucault-app label{display:block;font-weight:600;margin-bottom:5px} #foucault-app .val{float:right;color:#a9d9ed;font-variant-numeric:tabular-nums}
    #foucault-app input[type=range]{width:100%;accent-color:#57bfc0} #foucault-app select{width:100%;padding:8px;color:${C.text};background:#111c25;border:1px solid #355563;border-radius:6px;font:inherit}
    #foucault-app .limits{display:flex;justify-content:space-between;color:#aab7c0;font-size:.8rem}
    #foucault-app .buttons{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin-top:10px}
    #foucault-app button{padding:9px 6px;color:#f4f7f8;background:#173543;border:1px solid #355563;border-radius:7px;font:inherit;cursor:pointer}
    #foucault-app button:hover{background:#215064} #foucault-app button:focus-visible,#foucault-app input:focus-visible,#foucault-app select:focus-visible{outline:2px solid ${C.gold};outline-offset:2px}
    #foucault-app .download{width:100%;margin-top:8px;background:#245044} #foucault-app .status{min-height:2.4em;margin-top:10px;color:#c9d5dc;font-size:.9rem}
    #foucault-app .below{margin-top:16px;padding:16px;display:grid;grid-template-columns:1fr 1fr;gap:18px;line-height:1.5}
    #foucault-app .chips{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:10px 0}
    #foucault-app .chip{background:#111c25;border-radius:7px;padding:8px;font-size:.9rem}
    @media(max-width:980px){#foucault-app .layout{grid-template-columns:1fr}#foucault-app .controls{position:static}#foucault-app .below{grid-template-columns:1fr}}
    @media(max-width:560px){#foucault-app{padding:11px}#foucault-app .chips{grid-template-columns:1fr 1fr}#foucault-app .buttons{grid-template-columns:1fr 1fr}}
  `;
  document.head.appendChild(css);
  const root = createDiv();
  root.id('foucault-app');
  root.html(`
    <h1>Pêndulo de Foucault — oscilação e precessão</h1>
    <p class="intro">Explore como a rotação terrestre acopla os movimentos leste–oeste e norte–sul. A latitude determina o sentido e a taxa de precessão do plano de oscilação.</p>
    <section class="layout" aria-label="Visualização e controles do pêndulo de Foucault">
      <div class="visual"><div id="canvas-host"></div></div>
      <aside class="controls">
        <h2>Parâmetros físicos</h2>
        <div class="control"><label for="latitude">Latitude λ <span class="val" id="latitude-val"></span></label><input id="latitude" type="range" min="-90" max="90" step="1" value="-23"><div class="limits"><span>−90°</span><span>+90° · passo 1°</span></div></div>
        <div class="control"><label for="length">Comprimento L <span class="val" id="length-val"></span></label><input id="length" type="range" min="15" max="80" step="1" value="30"><div class="limits"><span>15 m</span><span>80 m · passo 1 m</span></div></div>
        <div class="control"><label for="amplitude">Deslocamento inicial A <span class="val" id="amplitude-val"></span></label><input id="amplitude" type="range" min="0.1" max="1.5" step="0.1" value="1"><div class="limits"><span>0,1 m</span><span>1,5 m · passo 0,1 m</span></div></div>
        <div class="control"><label for="direction">Direção inicial</label><select id="direction"><option value="east">Leste–oeste (x₀=A, y₀=0)</option><option value="north">Norte–sul (x₀=0, y₀=A)</option></select></div>
        <h2>Oscilação · tempo em segundos</h2>
        <div class="control"><label for="sim-time">Instante t <span class="val" id="sim-time-val"></span></label><input id="sim-time" type="range" min="0" max="120" step="0.05" value="0"><div class="limits"><span>0 s</span><span>120 s</span></div></div>
        <div class="control"><label for="speed">Velocidade <span class="val" id="speed-val"></span></label><input id="speed" type="range" min="0.25" max="2" step="0.25" value="1"><div class="limits"><span>0,25×</span><span>2× · passo 0,25×</span></div></div>
        <div class="buttons"><button id="play">Reproduzir</button><button id="pause">Pausar</button><button id="restart">Reiniciar</button></div>
        <h2 style="margin-top:18px">Precessão · tempo em horas</h2>
        <div class="control"><label for="horizon">Horizonte <span class="val" id="horizon-val"></span></label><input id="horizon" type="range" min="1" max="24" step="1" value="6"><div class="limits"><span>1 h</span><span>24 h · passo 1 h</span></div></div>
        <div class="control"><label for="prec-time">Hora exibida <span class="val" id="prec-time-val"></span></label><input id="prec-time" type="range" min="0" max="6" step="0.01" value="0"><div class="limits"><span>0 h</span><span id="prec-limit">6 h</span></div></div>
        <div class="buttons"><button id="prec-play">Reproduzir giro</button><button id="prec-pause">Pausar giro</button><button id="prec-restart">Reiniciar giro</button></div>
        <div class="control"><label for="zoom">Zoom da animação <span class="val" id="zoom-val"></span></label><input id="zoom" type="range" min="0.7" max="1.6" step="0.05" value="1"><div class="limits"><span>0,70×</span><span>1,60× · arraste as vistas</span></div></div>
        <div class="buttons"><button id="restore">Restaurar</button><button id="png">Exportar PNG</button><button id="center">Centralizar</button></div>
        <button class="download" id="download">Baixar sketch.js completo</button>
        <div class="status" id="status" role="status">Pronto para explorar.</div>
      </aside>
    </section>
    <section class="below">
      <div><h2>Modelo e resultados</h2><div class="chips" id="chips"></div><p id="current"></p><p id="energy"></p><p id="check"></p></div>
      <div><h2>Como explorar</h2><p>Compare o deslocamento inicial para leste e para norte. Inverta o sinal da latitude para observar a mudança do sentido de precessão. No equador, β=0 e não há precessão.</p><p>Aumente L e compare o período das oscilações. Observe K e U e confira a conservação de E. Na vista lateral, a posição horizontal foi ampliada apenas para tornar o movimento legível.</p><p>O relógio da oscilação marca segundos e cobre 0–120 s. O relógio da precessão é independente e acelerado: em 1×, representa uma hora do fenômeno por segundo real. Essa aceleração muda somente a reprodução visual.</p><p><strong>Hipóteses:</strong> massa pontual, fio ideal e inextensível, pequenos ângulos, gravidade efetiva uniforme e ausência de dissipação. As equações são a aproximação linearizada do notebook.</p></div>
    </section>
  `);
}

function bindControls() {
  for (const id of ['latitude','length','amplitude']) {
    document.getElementById(id).addEventListener('input', e => {
      params[id === 'latitude' ? 'latitude' : id === 'length' ? 'length' : 'amplitude'] = Number(e.target.value);
      recalculate();
    });
  }
  document.getElementById('direction').addEventListener('change', e => { params.direction=e.target.value; recalculate(); });
  document.getElementById('horizon').addEventListener('input', e => {
    params.horizon=Number(e.target.value); precessionHours=Math.min(precessionHours,params.horizon);
    playingPrecession=false; refreshReadouts(); syncControls();
  });
  document.getElementById('sim-time').addEventListener('input', e => {
    playing=false; t=constrain(Number(e.target.value),0,T_END); refreshReadouts(); syncControls();
  });
  document.getElementById('prec-time').addEventListener('input', e => {
    playingPrecession=false; precessionHours=constrain(Number(e.target.value),0,params.horizon);
    refreshReadouts(); syncControls();
  });
  document.getElementById('speed').addEventListener('input', e => { params.speed=Number(e.target.value); syncControls(); });
  document.getElementById('zoom').addEventListener('input', e => { view.zoom=Number(e.target.value); syncControls(); });
  document.getElementById('play').onclick=()=>{ if(t>=T_END)t=0; playing=true; previousFrameMs=millis(); setStatus('Oscilação em reprodução.'); };
  document.getElementById('pause').onclick=()=>{ playing=false; setStatus('Oscilação pausada.'); };
  document.getElementById('restart').onclick=()=>{ playing=false; t=0; refreshReadouts(); syncControls(); setStatus('Oscilação reiniciada em t=0 s.'); };
  document.getElementById('prec-play').onclick=()=>{ if(precessionHours>=params.horizon)precessionHours=0; playingPrecession=true; previousFrameMs=millis(); setStatus('Precessão acelerada em reprodução.'); };
  document.getElementById('prec-pause').onclick=()=>{ playingPrecession=false; setStatus('Relógio da precessão pausado.'); };
  document.getElementById('prec-restart').onclick=()=>{ playingPrecession=false; precessionHours=0; refreshReadouts(); syncControls(); setStatus('Precessão reiniciada em 0 h.'); };
  document.getElementById('restore').onclick=()=>{
    params={...DEFAULTS}; view={zoom:1,dx:0,dy:0,dragging:false,px:0,py:0};
    precessionHours=0; playingPrecession=false; recalculate(); setStatus('Configuração restaurada.');
  };
  document.getElementById('center').onclick=()=>{ view.dx=0; view.dy=0; view.zoom=1; syncControls(); };
  document.getElementById('png').onclick=()=>saveCanvas(canvas,'pendulo-de-foucault','png');
  document.getElementById('download').onclick=async()=>{
    try {
      const response=await fetch(new URL('./sketch.js',window.location.href),{cache:'no-store'});
      if(!response.ok)throw new Error(`HTTP ${response.status}`);
      const blob=await response.blob(), url=URL.createObjectURL(blob), link=document.createElement('a');
      link.href=url; link.download='sketch.js'; document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
      setStatus('Download de sketch.js iniciado.');
    } catch (_) { setStatus('Não foi possível iniciar o download neste contexto.'); }
  };
}

function syncControls() {
  const values={
    'latitude-val':`${fmt(params.latitude,0)}°`, 'length-val':`${fmt(params.length,0)} m`,
    'amplitude-val':`${fmt(params.amplitude,1)} m`, 'sim-time-val':`${fmt(t,2)} s`,
    'speed-val':`${fmt(params.speed,2)}×`, 'horizon-val':`${fmt(params.horizon,0)} h`,
    'prec-time-val':`${fmt(precessionHours,2)} h`, 'zoom-val':`${fmt(view.zoom,2)}×`
  };
  for(const [id,value] of Object.entries(values)){const el=document.getElementById(id);if(el)el.textContent=value;}
  const pt=document.getElementById('prec-time'); if(pt){pt.max=String(params.horizon);pt.value=String(precessionHours);}
  const limit=document.getElementById('prec-limit'); if(limit)limit.textContent=`${fmt(params.horizon,0)} h`;
  const ts=document.getElementById('sim-time'); if(ts)ts.value=String(t);
  const sp=document.getElementById('speed'); if(sp)sp.value=String(params.speed);
  const zm=document.getElementById('zoom'); if(zm)zm.value=String(view.zoom);
  const dir=document.getElementById('direction'); if(dir)dir.value=params.direction;
}

function refreshReadouts() {
  if(!trajectory.length)return;
  const {omega02,beta}=modelCoefficients();
  const omega0=Math.sqrt(omega02), period=2*Math.PI/omega0, rate=precessionRate();
  const p=atTime(t), periodPrec=precessionPeriod();
  const precText=Number.isFinite(periodPrec)?`${fmt(periodPrec,3)} h (360°)`:'indefinido no equador';
  document.getElementById('chips').innerHTML=[
    `ω₀ = ${fmt(omega0,5)} rad/s`,`T₀ = ${fmt(period,3)} s`,`β = ${fmt(beta,8)} rad/s`,
    `Precessão = ${fmt(rate,3)} °/h`,`Período = ${precText}`,'m = 1,0 kg'
  ].map(v=>`<div class="chip">${v}</div>`).join('');
  document.getElementById('current').textContent=
    `t=${fmt(p.t,2)} s · x=${fmt(p.x,5)} m · y=${fmt(p.y,5)} m · vx=${fmt(p.vx,5)} m/s · vy=${fmt(p.vy,5)} m/s.`;
  document.getElementById('energy').textContent=
    `K=${fmt(p.K,7)} J · U=${fmt(p.U,7)} J · E=${fmt(p.E,7)} J · desvio relativo máximo de E=${fmt(100*energyDrift,8)}%.`;
  document.getElementById('check').textContent=
    `Erro máximo de RK4 frente à solução analítica, nas amostras: ${fmt(numericalError,10)} (máximo entre posições e velocidades).`;
  syncControls();
}

function setStatus(message){const el=document.getElementById('status');if(el)el.textContent=message;}

// 4. Coordenadas da tela, desenho dos gráficos e da animação
function canvasHeight(w){
  const gap=10, top=300, energy=230, prec=260;
  const chartH=w>=800?220:185, rows=w>=800?1:3;
  return 20+top+gap+rows*chartH+(rows-1)*gap+gap+energy+gap+prec;
}

function windowResized(){
  const host=document.getElementById('canvas-host'); if(!host||!canvas)return;
  canvasW=Math.max(320,host.clientWidth||900); resizeCanvas(canvasW,canvasHeight(canvasW));
}

function draw(){
  background(C.bg);
  advanceClocks();
  const m=10,g=10,wide=width>=800,topH=300,chartH=wide?220:185;
  let y=m;
  drawAnimation(m,y,width-2*m,topH); y+=topH+g;
  if(wide){
    const cw=(width-2*m-2*g)/3;
    drawPositionChart(m,y,cw,chartH,'x'); drawPositionChart(m+cw+g,y,cw,chartH,'y');
    drawPhaseChart(m+2*(cw+g),y,cw,chartH); y+=chartH+g;
  }else{
    const cw=width-2*m;
    drawPositionChart(m,y,cw,chartH,'x'); y+=chartH+g;
    drawPositionChart(m,y,cw,chartH,'y'); y+=chartH+g;
    drawPhaseChart(m,y,cw,chartH); y+=chartH+g;
  }
  drawEnergyChart(m,y,width-2*m,230); y+=240;
  drawPrecession(m,y,width-2*m,260);
}

function panel(x,y,w,h,title){
  noStroke();fill(C.panel);rect(x,y,w,h,9);stroke(C.border);strokeWeight(1);noFill();rect(x,y,w,h,9);
  noStroke();fill(C.text);textAlign(LEFT,TOP);textSize(width<560?11:13);text(title,x+10,y+7);
}

function drawAnimation(x,y,w,h){
  panel(x,y,w,h,'Animação física — vistas lateral e superior');
  const gap=12, iy=y+28, ih=h-37, half=(w-3*gap)/2;
  drawSideView(x+gap,iy,half,ih); drawTopView(x+2*gap+half,iy,half,ih);
  const p=atTime(t); noStroke();fill(C.muted);textSize(10);textAlign(LEFT,BOTTOM);
  text(`t=${fmt(t,2)} s · x=${fmt(p.x,3)} m · y=${fmt(p.y,3)} m`,x+12,y+h-4);
}

function drawSideView(x,y,w,h){
  const p=atTime(t), r=Math.hypot(p.x,p.y), ox=x+w*.47+view.dx, oy=y+16+view.dy;
  const lengthPx=Math.min(h*.70,185)*view.zoom;
  const horizontalScale=Math.min(30,w*.24/Math.max(params.amplitude,.1));
  const bx=ox+r*horizontalScale, by=oy+lengthPx;
  stroke('#70818c');strokeWeight(1);line(ox,oy-8,ox,oy+lengthPx+15);
  stroke(C.white);strokeWeight(4);line(ox-30,oy,ox+30,oy);
  stroke(C.blue);strokeWeight(2);line(ox,oy,bx,by);
  drawingContext.save();drawingContext.setLineDash([4,4]);stroke(C.muted);strokeWeight(1);line(ox,by,bx,by);drawingContext.restore();
  const a=Math.atan2(oy-by,ox-bx); drawArrow(bx,by,bx+Math.cos(a)*36,by+Math.sin(a)*36,C.green,'T');
  drawArrow(bx,by,bx,by+38,C.copper,'mg');
  noStroke();fill(C.copper);circle(bx,by,15);stroke(C.white);noFill();circle(bx,by,15);
  noStroke();fill(C.muted);textSize(10);textAlign(LEFT,BOTTOM);text('Vista lateral · deslocamento ampliado',x+5,y+h-2);
}

function drawTopView(x,y,w,h){
  const p=atTime(t);let extent=.1;
  for(const q of trajectory)extent=Math.max(extent,Math.abs(q.x),Math.abs(q.y));
  extent*=1.22;
  const side=Math.min(w-55,h-45),cx=x+w/2+view.dx,cy=y+h/2+view.dy,scale=side/(2*extent)*view.zoom;
  stroke(C.grid);strokeWeight(1);line(cx-extent*scale,cy,cx+extent*scale,cy);line(cx,cy-extent*scale,cx,cy+extent*scale);
  const mapXY=(a,b)=>[cx+a*scale,cy-b*scale];
  noFill();stroke(C.blue);strokeWeight(1.7);beginShape();for(const q of trajectory){const z=mapXY(q.x,q.y);vertex(z[0],z[1]);}endShape();
  const cur=mapXY(p.x,p.y);stroke(C.copper);line(cx,cy,cur[0],cur[1]);noStroke();fill(C.copper);circle(cur[0],cur[1],10);fill(C.white);circle(cx,cy,5);
  fill(C.muted);textSize(10);textAlign(LEFT,TOP);text('x: leste',cx+extent*scale-45,cy+4);text('y: norte',cx+4,cy-extent*scale+2);
  textAlign(LEFT,BOTTOM);text('Vista superior · trajetória x-y',x+5,y+h-2);
}

function drawArrow(x1,y1,x2,y2,color,label){
  stroke(color);strokeWeight(2);line(x1,y1,x2,y2);const a=Math.atan2(y2-y1,x2-x1);
  line(x2,y2,x2-8*Math.cos(a-.45),y2-8*Math.sin(a-.45));line(x2,y2,x2-8*Math.cos(a+.45),y2-8*Math.sin(a+.45));
  noStroke();fill(color);textSize(10);textAlign(LEFT,CENTER);text(label,x2+5,y2);
}

function chartFrame(x,y,w,h,title,xLabel,yLabel,xMin,xMax,yMin,yMax){
  panel(x,y,w,h,title);const p={l:x+47,t:y+31,w:w-58,h:h-62};
  stroke(C.grid);strokeWeight(1);
  for(let i=0;i<=4;i++){
    const xx=p.l+p.w*i/4,yy=p.t+p.h*i/4;line(xx,p.t,xx,p.t+p.h);line(p.l,yy,p.l+p.w,yy);
    noStroke();fill(C.muted);textSize(8);textAlign(CENTER,TOP);text(fmt(lerp(xMin,xMax,i/4),1),xx,p.t+p.h+3);
    textAlign(RIGHT,CENTER);text(fmt(lerp(yMax,yMin,i/4),2),p.l-4,yy);stroke(C.grid);
  }
  noStroke();fill(C.muted);textSize(9);textAlign(CENTER,TOP);text(xLabel,p.l+p.w/2,p.t+p.h+17);
  push();translate(x+12,p.t+p.h/2);rotate(-HALF_PI);text(yLabel,0,0);pop();return p;
}

function plotSeries(p,data,fx,fy,color,xmin,xmax,ymin,ymax){
  if(!data.length)return;drawingContext.save();drawingContext.beginPath();drawingContext.rect(p.l,p.t,p.w,p.h);drawingContext.clip();
  noFill();stroke(color);strokeWeight(1.7);beginShape();
  for(const q of data){const xx=map(fx(q),xmin,xmax,p.l,p.l+p.w),yy=map(fy(q),ymin,ymax,p.t+p.h,p.t);if(Number.isFinite(xx)&&Number.isFinite(yy))vertex(xx,yy);}
  endShape();drawingContext.restore();
}

function dot(p,xv,yv,xmin,xmax,ymin,ymax,color){
  const xx=map(xv,xmin,xmax,p.l,p.l+p.w),yy=map(yv,ymin,ymax,p.t+p.h,p.t);
  if(Number.isFinite(xx)&&Number.isFinite(yy)){noStroke();fill(color);circle(xx,yy,7);}
}

function drawPositionChart(x,y,w,h,which){
  const key=which==='x'?'x':'y', label=which==='x'?'Leste–oeste x(t)':'Norte–sul y(t)', color=which==='x'?C.blue:C.green;
  let extent=.1;for(const q of trajectory)extent=Math.max(extent,Math.abs(q[key]));extent*=1.15;
  const p=chartFrame(x,y,w,h,`Posição ${label}`,'t (s)',`${key} (m)`,0,T_END,-extent,extent);
  plotSeries(p,trajectory,q=>q.t,q=>q[key],color,0,T_END,-extent,extent);
  const cur=atTime(t);dot(p,t,cur[key],0,T_END,-extent,extent,C.gold);
}

function drawPhaseChart(x,y,w,h){
  let extent=.1;for(const q of trajectory)extent=Math.max(extent,Math.abs(q.x),Math.abs(q.y));extent*=1.15;
  const p=chartFrame(x,y,w,h,'Trajetória vista de cima','x (m)','y (m)',-extent,extent,-extent,extent);
  plotSeries(p,trajectory,q=>q.x,q=>q.y,C.purple,-extent,extent,-extent,extent);
  const cur=atTime(t);dot(p,cur.x,cur.y,-extent,extent,-extent,extent,C.copper);
}

function drawEnergyChart(x,y,w,h){
  let maxE=1e-8;for(const q of trajectory)maxE=Math.max(maxE,q.E);maxE*=1.15;
  const p=chartFrame(x,y,w,h,'Energia mecânica — K, U e E','t (s)','Energia (J)',0,T_END,0,maxE);
  plotSeries(p,trajectory,q=>q.t,q=>q.K,C.blue,0,T_END,0,maxE);
  plotSeries(p,trajectory,q=>q.t,q=>q.U,C.copper,0,T_END,0,maxE);
  plotSeries(p,trajectory,q=>q.t,q=>q.E,C.green,0,T_END,0,maxE);
  const cur=atTime(t);dot(p,t,cur.E,0,T_END,0,maxE,C.gold);
  legend(x+55,y+24,[['K — cinética',C.blue],['U — potencial',C.copper],['E — total',C.green]]);
}

function drawPrecession(x,y,w,h){
  panel(x,y,w,h,'Precessão do plano de oscilação');
  const gap=12,cy=y+30,ch=h-38,cw=(w-3*gap)/2;
  drawAxisSnapshots(x+gap,cy,cw,ch);
  drawPrecessionGraph(x+2*gap+cw,cy,cw,ch);
}

function drawAxisSnapshots(x,y,w,h){
  const cx=x+w/2,cy=y+h/2,r=Math.min(w*.33,h*.32),H=params.horizon;
  stroke(C.grid);line(cx-r,cy,cx+r,cy);line(cx,cy-r,cx,cy+r);
  noFill();stroke('#475865');circle(cx,cy,2*r);
  const times=[0,H/3,2*H/3,H],colors=[C.blue,C.green,C.copper,C.purple];
  times.forEach((hours,i)=>{
    const a=radians(precessionAngle(hours)),dx=Math.cos(a)*r,dy=-Math.sin(a)*r;
    stroke(colors[i]);strokeWeight(2);line(cx-dx,cy-dy,cx+dx,cy+dy);
  });
  const a=radians(precessionAngle(precessionHours)),dx=Math.cos(a)*r,dy=-Math.sin(a)*r;
  stroke(C.gold);strokeWeight(3);line(cx-dx,cy-dy,cx+dx,cy+dy);
  noStroke();fill(C.muted);textSize(9);textAlign(LEFT,BOTTOM);
  text(`Eixo em ${fmt(precessionHours,2)} h · Δα=${fmt(precessionAngle(precessionHours),3)}°`,x+3,y+h-2);
}

function drawPrecessionGraph(x,y,w,h){
  const H=params.horizon,final=precessionAngle(H),lo=Math.min(0,final),hi=Math.max(0,final),pad=Math.max(5,(hi-lo)*.12);
  const p=chartFrame(x,y,w,h,'Giro acumulado do eixo','Tempo (h)','Δα (°)',0,H,lo-pad,hi+pad);
  const data=Array.from({length:101},(_,i)=>{const hours=H*i/100;return{hours,angle:precessionAngle(hours)};});
  plotSeries(p,data,q=>q.hours,q=>q.angle,C.purple,0,H,lo-pad,hi+pad);
  dot(p,precessionHours,precessionAngle(precessionHours),0,H,lo-pad,hi+pad,C.gold);
}

function legend(x,y,items){let xx=x;for(const [name,color] of items){stroke(color);strokeWeight(3);line(xx,y,xx+12,y);noStroke();fill(C.text);textSize(8);textAlign(LEFT,CENTER);text(name,xx+16,y);xx+=105;}}

// 5. Reprodução; zoom e deslocamento alteram apenas as vistas da animação.
function advanceClocks(){
  if(!playing&&!playingPrecession)return;
  const now=millis(),dt=constrain((now-previousFrameMs)/1000,0,.08);previousFrameMs=now;
  if(playing){t+=dt*params.speed;if(t>=T_END){t=T_END;playing=false;setStatus('Fim do intervalo de 120 s.');}}
  if(playingPrecession){precessionHours+=dt*params.speed*PREC_HOURS_PER_REAL_SECOND;if(precessionHours>=params.horizon){precessionHours=params.horizon;playingPrecession=false;setStatus('Fim do horizonte de precessão.');}}
  refreshReadouts();
}

function mousePressed(){if(mouseY>=10&&mouseY<=310){view.dragging=true;view.px=mouseX;view.py=mouseY;}}
function mouseDragged(){if(view.dragging){view.dx+=mouseX-view.px;view.dy+=mouseY-view.py;view.px=mouseX;view.py=mouseY;}}
function mouseReleased(){view.dragging=false;}
