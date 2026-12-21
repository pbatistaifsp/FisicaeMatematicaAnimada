/*
  PÊNDULO CÔNICO E PÊNDULO ESFÉRICO — Explorador Didático
  Modelo adaptado de Pendulo_Conico(1).ipynb.

  Estado S = [theta, thetaDot, phi, phiDot], com theta em radianos.
  theta'' = sen(theta) [cos(theta) phiDot² - g/L]
  phi''   = -2 cot(theta) thetaDot phiDot
  x=L sen(theta) cos(phi); y=L sen(theta) sen(phi); z=-L cos(theta).

  q = phiDot(0)/omega_c. Para q=1 ocorre o movimento cônico uniforme;
  q diferente de 1 produz o movimento geral do pêndulo esférico.

  Integração em JavaScript: RK4 com passo fixo de 0,001 s; saída a cada
  0,005 s. O notebook utiliza solve_ivp/RK45 com passo adaptativo.
  Uso: crie um sketch no editor p5.js e cole este arquivo em sketch.js.
*/

// 1. Constantes, parâmetros e estado
const G = 9.81;                 // m/s²
const T_FINAL = 8.0;             // s: intervalo dos gráficos do notebook
const DT = 0.001;                // s: passo do RK4
const SAMPLE_DT = 0.005;         // s: 1601 amostras em 8 s
const SUBSTEPS = Math.round(SAMPLE_DT / DT);
const THETA_SINGULAR = 1e-5;     // proteção da coordenada azimutal em theta=0
const PALETTE = {
  bg: '#070b10', panel: '#0d151d', border: '#293947', grid: '#263640',
  text: '#e0e7ed', muted: '#a8b5bf', blue: '#58a6e8', green: '#63c7a5',
  copper: '#e2835e', gold: '#f2d36b', purple: '#b88be8', white: '#f4f7f8'
};
const DEFAULTS = { thetaDeg: 30, length: 1.0, mass: 1.0, q: 1.0, speed: 1.0 };
let params = { ...DEFAULTS };
let trajectory = [], referenceTrajectory = [];
let simTime = 0, simEnd = T_FINAL, isPlaying = false, lastFrame = 0;
let stopMessage = '';
let sketchCanvas, appRoot, sketchWidth = 900;
let cameraView = { zoom: 1, dx: 0, dy: 0, dragging: false, px: 0, py: 0 };

function omegaConica(theta, length) { return Math.sqrt(G / (length * Math.cos(theta))); }
function conicRadius(theta, length) { return length * Math.sin(theta); }
function stateDerivative(state, length) {
  const [theta, thetaDot, phi, phiDot] = state;
  if (!state.every(Number.isFinite) || Math.abs(Math.sin(theta)) < THETA_SINGULAR) return null;
  return [
    thetaDot,
    Math.sin(theta) * (Math.cos(theta) * phiDot * phiDot - G / length),
    phiDot,
    -2 * (Math.cos(theta) / Math.sin(theta)) * thetaDot * phiDot
  ];
}
function addVector(a, b, factor) { return a.map((v, i) => v + factor * b[i]); }
function validState(s, length, mass) {
  if (!s || !s.every(Number.isFinite) || Math.abs(Math.sin(s[0])) < THETA_SINGULAR) return false;
  return stringTension(s, length, mass) > 0;
}
function rk4(state, dt, length, mass) {
  const k1 = stateDerivative(state, length); if (!k1) return null;
  const k2 = stateDerivative(addVector(state, k1, dt / 2), length); if (!k2) return null;
  const k3 = stateDerivative(addVector(state, k2, dt / 2), length); if (!k3) return null;
  const k4 = stateDerivative(addVector(state, k3, dt), length); if (!k4) return null;
  const next = state.map((v, i) => v + dt * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) / 6);
  return validState(next, length, mass) ? next : null;
}
function initialState(thetaDeg, length, q) {
  const theta = radians(thetaDeg);
  return [theta, 0, 0, q * omegaConica(theta, length)];
}
function kineticEnergy(s, length, mass) {
  return 0.5 * mass * length * length * (s[1] * s[1] + Math.sin(s[0]) ** 2 * s[3] * s[3]);
}
function potentialEnergy(s, length, mass) { return mass * G * length * (1 - Math.cos(s[0])); }
function angularMomentumZ(s, length, mass) { return mass * length * length * Math.sin(s[0]) ** 2 * s[3]; }
function stringTension(s, length, mass) {
  return mass * (G * Math.cos(s[0]) + length * (s[1] * s[1] + Math.sin(s[0]) ** 2 * s[3] ** 2));
}
function makeSample(t, state, length, mass) {
  const [theta, thetaDot, phi, phiDot] = state;
  const K = kineticEnergy(state, length, mass), U = potentialEnergy(state, length, mass);
  return {
    t, s: state.slice(), x: length * Math.sin(theta) * Math.cos(phi),
    y: length * Math.sin(theta) * Math.sin(phi), z: -length * Math.cos(theta),
    K, U, E: K + U, J: angularMomentumZ(state, length, mass), tension: stringTension(state, length, mass)
  };
}
function integrateFor(qValue) {
  const length = params.length, mass = params.mass;
  let s = initialState(params.thetaDeg, length, qValue), t = 0;
  const result = [makeSample(0, s, length, mass)];
  let reason = '';
  const outputCount = Math.round(T_FINAL / SAMPLE_DT);
  for (let n = 1; n <= outputCount; n++) {
    let stopped = false;
    for (let k = 0; k < SUBSTEPS; k++) {
      const next = rk4(s, DT, length, mass);
      if (!next) { stopped = true; break; }
      s = next; t += DT;
    }
    if (stopped) {
      reason = Math.abs(Math.sin(s[0])) < THETA_SINGULAR * 10
        ? 'Integração interrompida: coordenadas angulares próximas da singularidade θ = 0° ou 180°.'
        : 'Integração interrompida: a tração deixou de ser positiva; o fio ideal não pode empurrar a massa.';
      result.push(makeSample(t, s, length, mass));
      break;
    }
    t = n * SAMPLE_DT;
    result.push(makeSample(t, s, length, mass));
  }
  return { data: result, end: result[result.length - 1].t, reason };
}
function calculateModel() {
  isPlaying = false; simTime = 0; stopMessage = '';
  params.thetaDeg = clampNumber(params.thetaDeg, 5, 80, 30);
  params.length = clampNumber(params.length, 0.5, 2.5, 1.0);
  params.mass = clampNumber(params.mass, 0.1, 3.0, 1.0);
  params.q = clampNumber(params.q, 0.70, 1.20, 1.0);
  const selected = integrateFor(params.q);
  const reference = params.q === 1 ? selected : integrateFor(1);
  trajectory = selected.data; referenceTrajectory = reference.data;
  simEnd = selected.end; stopMessage = selected.reason;
  updateReadouts(); syncControls();
}
function clampNumber(value, min, max, fallback) {
  const n = Number(value); return Number.isFinite(n) ? constrain(n, min, max) : fallback;
}
function currentSample(data = trajectory, time = simTime) {
  if (!data.length) return null;
  const t = constrain(time, 0, data[data.length - 1].t);
  let lo = 0, hi = data.length - 1;
  while (lo + 1 < hi) { const mid = (lo + hi) >> 1; if (data[mid].t <= t) lo = mid; else hi = mid; }
  const a = data[lo], b = data[hi], f = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
  const mix = key => lerp(a[key], b[key], f);
  return { t, s: a.s.map((v, i) => lerp(v, b.s[i], f)), x: mix('x'), y: mix('y'), z: mix('z'), K: mix('K'), U: mix('U'), E: mix('E'), J: mix('J'), tension: mix('tension') };
}
function fmt(v, digits = 3) { return Number(v).toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits }); }

// 2. Interface HTML responsiva
function setup() {
  buildInterface();
  const host = document.getElementById('canvas-host');
  sketchWidth = Math.max(320, host.clientWidth || 900);
  sketchCanvas = createCanvas(sketchWidth, canvasHeight(sketchWidth));
  sketchCanvas.parent(host); pixelDensity(Math.min(window.devicePixelRatio || 1, 2));
  textFont('system-ui, sans-serif'); bindControls(); calculateModel();
}
function buildInterface() {
  document.body.style.cssText = `margin:0;background:${PALETTE.bg};color:${PALETTE.text};font-family:system-ui,sans-serif`;
  const css = document.createElement('style');
  css.textContent = `
    #conic-app{max-width:1540px;margin:auto;padding:20px;box-sizing:border-box;color:${PALETTE.text};font:16px system-ui,sans-serif}
    #conic-app *{box-sizing:border-box} #conic-app h1{font-size:clamp(1.55rem,3vw,2.25rem);margin:0 0 7px}
    #conic-app h2{font-size:1.05rem;margin:0 0 10px} #conic-app p{line-height:1.48;color:#bdc8d0;margin:7px 0}
    #conic-app .intro{margin:0 0 17px} #conic-app .layout{display:grid;grid-template-columns:minmax(0,1fr) 325px;gap:16px;align-items:start}
    #conic-app .visual,#conic-app .controls,#conic-app .below{background:#0a1118;border:1px solid ${PALETTE.border};border-radius:12px;overflow:hidden}
    #conic-app .visual{padding:8px;min-width:0} #conic-app canvas{display:block;width:100%!important;height:auto!important}
    #conic-app .controls{padding:15px;position:sticky;top:12px} #conic-app .control{margin:12px 0}
    #conic-app label{display:block;font-weight:600;margin-bottom:5px} #conic-app .val{float:right;color:#a9d9ed;font-variant-numeric:tabular-nums}
    #conic-app input[type=range]{width:100%;accent-color:#57bfc0} #conic-app .limits{display:flex;justify-content:space-between;color:#aab7c0;font-size:.8rem}
    #conic-app .buttons{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-top:11px}
    #conic-app button{background:#173543;color:#f4f7f8;border:1px solid #355563;border-radius:7px;padding:9px 6px;font:inherit;cursor:pointer}
    #conic-app .download-row{margin-top:8px} #conic-app .download-row button{width:100%;background:#245044}
    #conic-app button:hover{background:#215064} #conic-app button:focus-visible,#conic-app input:focus-visible{outline:2px solid #f2d36b;outline-offset:2px}
    #conic-app .status{min-height:2.4em;margin-top:10px;color:#c9d5dc;font-size:.9rem}
    #conic-app .below{margin-top:16px;padding:16px;display:grid;grid-template-columns:1fr 1fr;gap:18px;line-height:1.5}
    #conic-app .chips{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:10px 0}
    #conic-app .chip{background:#111c25;border-radius:7px;padding:8px;font-size:.87rem}
    @media(max-width:980px){#conic-app .layout{grid-template-columns:1fr}#conic-app .controls{position:static}#conic-app .below{grid-template-columns:1fr}}
    @media(max-width:560px){#conic-app{padding:11px}#conic-app .chips{grid-template-columns:1fr 1fr}}
  `;
  document.head.appendChild(css);
  appRoot = createDiv(); appRoot.id('conic-app');
  appRoot.html(`
    <h1>Pêndulo Cônico — movimento e nutação</h1>
    <p class="intro">Explore a órbita cônica uniforme e o pêndulo esférico. A razão q compara a velocidade angular inicial com a necessária para manter a inclinação constante.</p>
    <section class="layout" aria-label="Visualização e controles do pêndulo cônico">
      <div class="visual"><div id="canvas-host"></div></div>
      <aside class="controls">
        <h2>Parâmetros físicos</h2>
        <div class="control"><label for="theta">Inclinação inicial θ₀ <span class="val" id="theta-val"></span></label><input id="theta" type="range" min="5" max="80" step="5" value="30"><div class="limits"><span>5°</span><span>80° · passo 5°</span></div></div>
        <div class="control"><label for="length">Comprimento L <span class="val" id="length-val"></span></label><input id="length" type="range" min="0.5" max="2.5" step="0.1" value="1"><div class="limits"><span>0,5 m</span><span>2,5 m · passo 0,1 m</span></div></div>
        <div class="control"><label for="mass">Massa m <span class="val" id="mass-val"></span></label><input id="mass" type="range" min="0.1" max="3" step="0.1" value="1"><div class="limits"><span>0,1 kg</span><span>3,0 kg · passo 0,1 kg</span></div></div>
        <div class="control"><label for="q">Razão de velocidade q <span class="val" id="q-val"></span></label><input id="q" type="range" min="0.7" max="1.2" step="0.05" value="1"><div class="limits"><span>0,70</span><span>1,20 · passo 0,05</span></div></div>
        <h2>Visualização e reprodução</h2>
        <div class="control"><label for="speed">Velocidade da animação <span class="val" id="speed-val"></span></label><input id="speed" type="range" min="0.25" max="2" step="0.25" value="1"><div class="limits"><span>0,25×</span><span>2,00× · passo 0,25×</span></div></div>
        <div class="control"><label for="time">Instante t <span class="val" id="time-val"></span></label><input id="time" type="range" min="0" max="8" step="0.005" value="0"><div class="limits"><span>0 s</span><span id="time-limit">8 s</span></div></div>
        <div class="control"><label for="zoom">Zoom da animação <span class="val" id="zoom-val"></span></label><input id="zoom" type="range" min="0.7" max="1.6" step="0.05" value="1"><div class="limits"><span>0,70×</span><span>1,60× · arraste para deslocar</span></div></div>
        <div class="buttons"><button id="play">Reproduzir</button><button id="pause">Pausar</button><button id="restart">Reiniciar</button></div>
        <div class="buttons"><button id="restore">Restaurar</button><button id="png">Exportar PNG</button><button id="center">Centralizar</button></div>
        <div class="download-row"><button id="download-code">Baixar sketch.js completo</button></div>
        <div class="status" id="status">Pronto para explorar.</div>
      </aside>
    </section>
    <section class="below">
      <div><h2>Modelo e resultados instantâneos</h2><div class="chips" id="chips"></div><p id="metrics"></p><p id="invariants"></p><p id="current"></p><p id="event"></p></div>
      <div><h2>Como explorar</h2><p>Com q = 1, a inclinação permanece constante e a massa descreve uma circunferência horizontal. Varie q para observar a nutação: q menor ou maior que 1 altera a evolução inicial de θ.</p><p>Compare os gráficos de θ(t), x(t) e y(t), a trajetória vista de cima e as energias para q = 1 e para o valor selecionado. Altere L e θ₀ e observe também o período e a tração previstos para a órbita cônica.</p><p><strong>Hipóteses:</strong> massa pontual, fio ideal e inextensível, gravidade uniforme e sem resistência do ar. O modelo exige tração positiva; quando essa condição falha, o fio real ficaria frouxo.</p></div>
    </section>
  `);
}
function bindControls() {
  const bindings = [['theta','thetaDeg'],['length','length'],['mass','mass'],['q','q']];
  bindings.forEach(([id,key]) => document.getElementById(id).addEventListener('input', e => { params[key]=Number(e.target.value); calculateModel(); }));
  document.getElementById('speed').addEventListener('input', e => { params.speed=Number(e.target.value); syncControls(); });
  document.getElementById('time').addEventListener('input', e => { isPlaying=false; simTime=constrain(Number(e.target.value),0,simEnd); updateCurrent(); });
  document.getElementById('zoom').addEventListener('input', e => { cameraView.zoom=Number(e.target.value); syncControls(); });
  document.getElementById('play').onclick=()=>{ if(simTime>=simEnd) simTime=0; isPlaying=true; lastFrame=millis(); setStatus('Animação em andamento.'); };
  document.getElementById('pause').onclick=()=>{ isPlaying=false; setStatus('Animação pausada.'); };
  document.getElementById('restart').onclick=()=>{ isPlaying=false; simTime=0; updateCurrent(); setStatus('Reiniciado em t = 0.'); };
  document.getElementById('restore').onclick=()=>{ params={...DEFAULTS}; cameraView={zoom:1,dx:0,dy:0,dragging:false,px:0,py:0}; calculateModel(); };
  document.getElementById('center').onclick=()=>{ cameraView.dx=0; cameraView.dy=0; cameraView.zoom=1; syncControls(); };
  document.getElementById('png').onclick=()=>saveCanvas(sketchCanvas,'pendulo-conico-explorador','png');
  document.getElementById('download-code').onclick=async()=>{
    try {
      const response=await fetch(new URL('./sketch.js',window.location.href),{cache:'no-store'});
      if(!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob=await response.blob(), url=URL.createObjectURL(blob), link=document.createElement('a');
      link.href=url; link.download='sketch.js'; document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
      setStatus('Download de sketch.js iniciado.');
    } catch(error) {
      setStatus('Não foi possível baixar sketch.js neste contexto.');
    }
  };
}
function syncControls() {
  const pairs={theta:`${params.thetaDeg}°`,length:`${fmt(params.length,1)} m`,mass:`${fmt(params.mass,1)} kg`,q:fmt(params.q,2),speed:`${fmt(params.speed,2)}×`,time:`${fmt(simTime,3)} s`,zoom:`${fmt(cameraView.zoom,2)}×`};
  Object.entries(pairs).forEach(([id,value])=>{const out=document.getElementById(`${id}-val`);if(out)out.textContent=value;});
  [['theta',params.thetaDeg],['length',params.length],['mass',params.mass],['q',params.q],['speed',params.speed],['time',simTime],['zoom',cameraView.zoom]].forEach(([id,v])=>{const e=document.getElementById(id);if(e)e.value=String(v);});
  const lim=document.getElementById('time-limit'); if(lim)lim.textContent=`${fmt(simEnd,3)} s`;
  const ti=document.getElementById('time'); if(ti)ti.max=String(simEnd);
}
function updateReadouts() {
  const theta=radians(params.thetaDeg), L=params.length, m=params.mass;
  const wc=omegaConica(theta,L), R=conicRadius(theta,L), h=L*Math.cos(theta), period=2*Math.PI/wc;
  const v=wc*R, FT=m*G/Math.cos(theta), fc=v*v/R, f=1/period;
  document.getElementById('chips').innerHTML=[
    `g = ${fmt(G,2)} m/s²`,`R₍c₎ = ${fmt(R,4)} m`,`h = ${fmt(h,4)} m`,
    `ω₍c₎ = ${fmt(wc,4)} rad/s`,`T₍c₎ = ${fmt(period,4)} s`,`f₍c₎ = ${fmt(f,4)} Hz`,
    `v₍c₎ = ${fmt(v,4)} m/s`,`Fₜ₍c₎ = ${fmt(FT,4)} N`,`a₍c₎ = ${fmt(fc,4)} m/s²`
  ].map(x=>`<div class="chip">${x}</div>`).join('');
  document.getElementById('metrics').innerHTML=`q = ${fmt(params.q,2)}; velocidade tangencial inicial = ${fmt(params.q*v,4)} m/s.<br>Para q = 1: ω₍c₎ = √[g/(L cos θ₀)], R = L sen θ₀ e Fₜ = mg/cos θ₀.`;
  let maxEerr=0,maxJerr=0,minT=Infinity,maxT=-Infinity,minTheta=Infinity,maxTheta=-Infinity;
  const E0=trajectory[0].E,J0=trajectory[0].J;
  trajectory.forEach(p=>{maxEerr=Math.max(maxEerr,Math.abs(p.E/E0-1));maxJerr=Math.max(maxJerr,Math.abs(p.J/J0-1));minT=Math.min(minT,p.tension);maxT=Math.max(maxT,p.tension);minTheta=Math.min(minTheta,p.s[0]);maxTheta=Math.max(maxTheta,p.s[0]);});
  document.getElementById('invariants').textContent=`Na trajetória selecionada: θ entre ${fmt(degrees(minTheta),2)}° e ${fmt(degrees(maxTheta),2)}°; tração entre ${fmt(minT,4)} e ${fmt(maxT,4)} N. Variação relativa máxima de E: ${fmt(100*maxEerr,6)}%; de Jz: ${fmt(100*maxJerr,6)}%.`;
  setStatus(stopMessage || (Math.abs(params.q-1)<1e-10 ? 'q = 1: movimento cônico uniforme.' : 'q ≠ 1: movimento geral do pêndulo esférico.'));
  updateCurrent();
}
function updateCurrent() {
  if(!trajectory.length)return;
  const s=currentSample(), [theta,thetaDot,phi,phiDot]=s.s;
  document.getElementById('current').textContent=`t = ${fmt(simTime,3)} s · θ = ${fmt(degrees(theta),3)}° · φ = ${fmt(degrees(phi),2)}° · x = ${fmt(s.x,4)} m · y = ${fmt(s.y,4)} m · z = ${fmt(s.z,4)} m`;
  document.getElementById('event').textContent=`E = ${fmt(s.E,6)} J · Jz = ${fmt(s.J,6)} kg·m²/s · Fₜ = ${fmt(s.tension,5)} N.`;
  syncControls();
}
function setStatus(message){const el=document.getElementById('status');if(el)el.textContent=message;}

// 3. Coordenadas do canvas e desenho
function canvasHeight(w){
  if(w<760)return 320+3*195+2*10+2*190+10+3*190+2*10+28;
  return 320+10+220+10+210+10+210+28;
}
function windowResized(){const host=document.getElementById('canvas-host');if(!host||!sketchCanvas)return;sketchWidth=Math.max(320,host.clientWidth||900);resizeCanvas(sketchWidth,canvasHeight(sketchWidth));}
function draw(){
  background(PALETTE.bg); const margin=10,gap=10,small=width<760;
  const topH=300; drawAnimationViews(margin,margin,width-2*margin,topH);
  let y=margin+topH+gap;
  if(small){const h=195,w=width-2*margin;drawThetaChart(margin,y,w,h);y+=h+gap;drawProjectionChart(margin,y,w,h);y+=h+gap;drawTopPathChart(margin,y,w,h);y+=h+gap;}
  else{const h=220,w=(width-2*margin-2*gap)/3;drawThetaChart(margin,y,w,h);drawProjectionChart(margin+w+gap,y,w,h);drawTopPathChart(margin+2*(w+gap),y,w,h);y+=h+gap;}
  if(small){const h=190,w=width-2*margin;drawEnergyChart(margin,y,w,h,referenceTrajectory,'Energias — q = 1, movimento cônico');y+=h+gap;drawEnergyChart(margin,y,w,h,trajectory,`Energias — q = ${fmt(params.q,2)}`);y+=h+gap;}
  else{const h=210,w=(width-2*margin-gap)/2;drawEnergyChart(margin,y,w,h,referenceTrajectory,'Energias — q = 1, movimento cônico');drawEnergyChart(margin+w+gap,y,w,h,trajectory,`Energias — q = ${fmt(params.q,2)}`);y+=h+gap;}
  if(small){const h=190,w=width-2*margin;drawParameterChart(margin,y,w,h,'radius');y+=h+gap;drawParameterChart(margin,y,w,h,'period');y+=h+gap;drawParameterChart(margin,y,w,h,'tension');}
  else{const h=210,w=(width-2*margin-2*gap)/3;drawParameterChart(margin,y,w,h,'radius');drawParameterChart(margin+w+gap,y,w,h,'period');drawParameterChart(margin+2*(w+gap),y,w,h,'tension');}
  if(isPlaying)advanceAnimation();
}
function panel(x,y,w,h,title){noStroke();fill(PALETTE.panel);rect(x,y,w,h,9);stroke(PALETTE.border);strokeWeight(1);noFill();rect(x,y,w,h,9);noStroke();fill(PALETTE.text);textAlign(LEFT,TOP);textSize(width<560?11:13);text(title,x+10,y+7);}
function drawAnimationViews(x,y,w,h){
  panel(x,y,w,h,'Animação física — vistas lateral e superior');
  const gap=10,innerY=y+27,innerH=h-36,half=(w-3*gap)/2;
  drawSideView(x+gap,innerY,half,innerH);drawTopView(x+2*gap+half,innerY,half,innerH);
}
function drawSideView(x,y,w,h){
  const p=currentSample(),s=p.s,theta=s[0],L=params.length;
  const originX=x+w*.48+cameraView.dx,originY=y+28+cameraView.dy;
  const scale=Math.min(w*.42/L,h*.66/L)*cameraView.zoom;
  const bx=originX+L*Math.sin(theta)*scale,by=originY+L*Math.cos(theta)*scale;
  stroke('#82919c');strokeWeight(1);line(originX,originY-8,originX,originY+L*scale+14);
  stroke('#c5d0d7');strokeWeight(4);line(originX-35,originY,originX+35,originY);
  stroke(PALETTE.muted);strokeWeight(2);line(originX,originY,bx,by);
  stroke('#71808b');strokeWeight(1);drawingContext.save();drawingContext.setLineDash([4,4]);line(originX,originY,originX,originY+L*scale);line(bx,by,originX,by);drawingContext.restore();
  noFill();stroke(PALETTE.gold);strokeWeight(1.4);beginShape();for(let a=0;a<=theta;a+=theta/30){vertex(originX+Math.sin(a)*32,originY+Math.cos(a)*32);}endShape();
  noStroke();fill(PALETTE.text);textSize(10);textAlign(LEFT,CENTER);text(`θ = ${fmt(degrees(theta),1)}°`,originX+38,originY+26);text(`h = ${fmt(-p.z,3)} m`,originX+7,(originY+by)/2);text(`R = ${fmt(Math.hypot(p.x,p.y),3)} m`,(originX+bx)/2,by+12);
  // Diagrama de forças esquemático na massa. Os comprimentos das setas são visuais.
  const tx=originX-bx,ty=originY-by,tn=Math.hypot(tx,ty)||1;
  arrow(bx,by,bx+tx/tn*38,by+ty/tn*38,PALETTE.copper,'Fₜ',-13,-8);
  arrow(bx,by,bx,by+43,PALETTE.gold,'mg',5,3);
  noStroke();fill(PALETTE.copper);circle(bx,by,18);stroke(PALETTE.white);strokeWeight(1);noFill();circle(bx,by,18);
  noStroke();fill(PALETTE.muted);textAlign(LEFT,BOTTOM);text('Vista lateral · forças sem escala',x+6,y+h-2);
}
function arrow(x1,y1,x2,y2,color,label,dx=5,dy=-5){stroke(color);strokeWeight(2);line(x1,y1,x2,y2);const a=Math.atan2(y2-y1,x2-x1);line(x2,y2,x2-8*Math.cos(a-.45),y2-8*Math.sin(a-.45));line(x2,y2,x2-8*Math.cos(a+.45),y2-8*Math.sin(a+.45));noStroke();fill(color);textSize(10);textAlign(LEFT,CENTER);text(label,x2+dx,y2+dy);}
function drawTopView(x,y,w,h){
  const p=currentSample(),L=params.length,lim=1.12*L,pad=34,side=Math.min(w-2*pad,h-2*pad),cx=x+w/2+cameraView.dx,cy=y+h/2+cameraView.dy,scale=side/(2*lim)*cameraView.zoom;
  stroke(PALETTE.grid);strokeWeight(1);line(cx-lim*scale,cy,cx+lim*scale,cy);line(cx,cy-lim*scale,cx,cy+lim*scale);
  noFill();stroke('#475865');drawingContext.save();drawingContext.setLineDash([3,4]);circle(cx,cy,2*L*Math.sin(radians(params.thetaDeg))*scale);drawingContext.restore();
  const mapXY=(xx,yy)=>[cx+xx*scale,cy-yy*scale];
  noFill();stroke(PALETTE.blue);strokeWeight(1.7);beginShape();for(const q of trajectory){const xy=mapXY(q.x,q.y);vertex(xy[0],xy[1]);}endShape();
  const point=mapXY(p.x,p.y);stroke(PALETTE.copper);strokeWeight(1);line(cx,cy,point[0],point[1]);noStroke();fill(PALETTE.copper);circle(point[0],point[1],12);fill(PALETTE.text);circle(cx,cy,5);
  noStroke();fill(PALETTE.muted);textSize(10);textAlign(LEFT,TOP);text('x',cx+lim*scale-8,cy+5);text('y',cx+5,cy-lim*scale+4);textAlign(LEFT,BOTTOM);text('Vista superior · trajetória x-y',x+6,y+h-2);
}
function drawChartFrame(x,y,w,h,title,xLabel,yLabel,xMin,xMax,yMin,yMax){
  panel(x,y,w,h,title);const p={l:x+47,t:y+31,w:w-59,h:h-62};stroke(PALETTE.grid);strokeWeight(1);
  for(let i=0;i<=4;i++){const xx=p.l+p.w*i/4,yy=p.t+p.h*i/4;line(xx,p.t,xx,p.t+p.h);line(p.l,yy,p.l+p.w,yy);noStroke();fill(PALETTE.muted);textSize(8);textAlign(CENTER,TOP);text(fmt(lerp(xMin,xMax,i/4),1),xx,p.t+p.h+3);textAlign(RIGHT,CENTER);text(fmt(lerp(yMax,yMin,i/4),2),p.l-4,yy);stroke(PALETTE.grid);}
  noStroke();fill(PALETTE.muted);textSize(9);textAlign(CENTER,TOP);text(xLabel,p.l+p.w/2,p.t+p.h+17);push();translate(x+12,p.t+p.h/2);rotate(-HALF_PI);text(yLabel,0,0);pop();return p;
}
function drawThetaChart(x,y,w,h){
  const all=trajectory.map(p=>degrees(p.s[0])),lo=Math.min(...all),hi=Math.max(...all),pad=Math.max(2,(hi-lo)*.12),xmin=0,xmax=simEnd,ymin=lo-pad,ymax=hi+pad;
  const p=drawChartFrame(x,y,w,h,'Inclinação θ(t)','t (s)','θ (°)',xmin,xmax,ymin,ymax);plotSeries(p,trajectory,q=>q.t,q=>degrees(q.s[0]),PALETTE.blue,xmin,xmax,ymin,ymax);
  const s=currentSample();plotDot(p,simTime,degrees(s.s[0]),xmin,xmax,ymin,ymax,PALETTE.gold);
}
function drawProjectionChart(x,y,w,h){
  const L=params.length,p=drawChartFrame(x,y,w,h,'Projeções horizontais','t (s)','x(t), y(t) (m)',0,simEnd,-1.15*L,1.15*L);
  plotSeries(p,trajectory,q=>q.t,q=>q.x,PALETTE.blue,0,simEnd,-1.15*L,1.15*L);plotSeries(p,trajectory,q=>q.t,q=>q.y,PALETTE.green,0,simEnd,-1.15*L,1.15*L);
  const c=currentSample();plotDot(p,simTime,c.x,0,simEnd,-1.15*L,1.15*L,PALETTE.blue);plotDot(p,simTime,c.y,0,simEnd,-1.15*L,1.15*L,PALETTE.green);
  drawLegend(x+54,y+24,[['x',PALETTE.blue],['y',PALETTE.green]]);
}
function drawTopPathChart(x,y,w,h){
  const L=params.length,lim=1.08*L,p=drawChartFrame(x,y,w,h,'Órbita vista de cima','x (m)','y (m)',-lim,lim,-lim,lim);
  plotSeries(p,trajectory,q=>q.x,q=>q.y,PALETTE.blue,-lim,lim,-lim,lim);const c=currentSample();plotDot(p,c.x,c.y,-lim,lim,-lim,lim,PALETTE.copper);
  drawLegend(x+54,y+24,[['ponto inicial',PALETTE.copper]]);
}
function drawEnergyChart(x,y,w,h,data,title){
  const max=Math.max(...data.map(p=>p.E)),p=drawChartFrame(x,y,w,h,title,'t (s)','Energia (J)',0,simEnd,0,Math.max(max*1.12,1e-8));
  plotSeries(p,data,q=>q.t,q=>q.K,PALETTE.blue,0,simEnd,0,max*1.12);plotSeries(p,data,q=>q.t,q=>q.U,PALETTE.copper,0,simEnd,0,max*1.12);plotSeries(p,data,q=>q.t,q=>q.E,PALETTE.green,0,simEnd,0,max*1.12);
  const c=currentSample(data,simTime);plotDot(p,simTime,c.E,0,simEnd,0,max*1.12,PALETTE.gold);drawLegend(x+52,y+24,[['K',PALETTE.blue],['U',PALETTE.copper],['E',PALETTE.green]]);
}
function drawParameterChart(x,y,w,h,kind){
  const angles=Array.from({length:401},(_,i)=>1+i*84/400),L=params.length,m=params.mass;
  let title='',label='',values=[];
  if(kind==='radius'){title='Raio cônico R(θ₀)';label='R (m)';values=angles.map(a=>L*Math.sin(radians(a)));}
  if(kind==='period'){title='Período cônico T(θ₀)';label='T (s)';values=angles.map(a=>2*Math.PI*Math.sqrt(L*Math.cos(radians(a))/G));}
  if(kind==='tension'){title='Tração cônica Fₜ(θ₀)';label='Fₜ (N)';values=angles.map(a=>m*G/Math.cos(radians(a)));}
  const ymax=Math.max(...values)*1.1,p=drawChartFrame(x,y,w,h,title,'θ₀ (°)',label,0,90,0,ymax);
  plotSeries(p,angles.map((a,i)=>({a,v:values[i]})),q=>q.a,q=>q.v,PALETTE.purple,0,90,0,ymax);
  const cur=kind==='radius'?L*Math.sin(radians(params.thetaDeg)):kind==='period'?2*Math.PI*Math.sqrt(L*Math.cos(radians(params.thetaDeg))/G):m*G/Math.cos(radians(params.thetaDeg));
  plotDot(p,params.thetaDeg,cur,0,90,0,ymax,PALETTE.copper);
}
function plotSeries(p,data,fx,fy,color,xmin,xmax,ymin,ymax){
  if(!data.length)return;drawingContext.save();drawingContext.beginPath();drawingContext.rect(p.l,p.t,p.w,p.h);drawingContext.clip();noFill();stroke(color);strokeWeight(1.7);beginShape();
  for(const q of data){const xx=map(fx(q),xmin,xmax,p.l,p.l+p.w),yy=map(fy(q),ymin,ymax,p.t+p.h,p.t);if(Number.isFinite(xx)&&Number.isFinite(yy))vertex(xx,yy);}endShape();drawingContext.restore();
}
function plotDot(p,xv,yv,xmin,xmax,ymin,ymax,color){noStroke();fill(color);circle(map(xv,xmin,xmax,p.l,p.l+p.w),map(yv,ymin,ymax,p.t+p.h,p.t),7);}
function drawLegend(x,y,items){let xx=x;for(const [label,color] of items){stroke(color);strokeWeight(3);line(xx,y,xx+12,y);noStroke();fill(PALETTE.text);textSize(8);textAlign(LEFT,CENTER);text(label,xx+16,y);xx+=62;}}
function advanceAnimation(){const now=millis(),dt=constrain((now-lastFrame)/1000,0,.08);lastFrame=now;simTime+=dt*params.speed;if(simTime>=simEnd){simTime=simEnd;isPlaying=false;setStatus(stopMessage||'Fim do intervalo de 8 s.');}updateCurrent();}
function mousePressed(){if(mouseY>=10&&mouseY<=310){cameraView.dragging=true;cameraView.px=mouseX;cameraView.py=mouseY;}}
function mouseDragged(){if(cameraView.dragging){cameraView.dx+=mouseX-cameraView.px;cameraView.dy+=mouseY-cameraView.py;cameraView.px=mouseX;cameraView.py=mouseY;}}
function mouseReleased(){cameraView.dragging=false;}
