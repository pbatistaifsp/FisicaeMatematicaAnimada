// Sistema Sol, Terra e Lua · p5.js em modo global.
// No editor p5.js, substitua o conteúdo do arquivo sketch.js por este código.

const stlPi2 = 2 * Math.PI;
const stlOriginal = { r1: 1, R: 1 / 389, w1: 1, w2: 13, t: .18 };
const stlVisibilidade = {
  orbitaTerra: true, orbitaLua: true, circuloLocal: false,
  solTerra: false, terraLua: true, solLua: false,
  detalhe: true, grade: false, rotulos: true
};
const stl = {
  modelo: { ...stlOriginal }, vis: { ...stlVisibilidade },
  camera: { zoom: 1, x: 0, y: 0 },
  quadro: 'sol', volta: false, rodando: false, sentido: 1, velocidade: 1,
  claro: false, trajetorias: null, ui: {}, ponteiro: null
};

function stlPonto(m, tempo = m.t) {
  const theta = m.w1 * tempo;
  const phi = m.w2 * tempo;
  const r2 = m.R * m.r1;
  const ex = m.r1 * Math.cos(theta);
  const ey = m.r1 * Math.sin(theta);
  const dx = r2 * Math.cos(phi);
  const dy = r2 * Math.sin(phi);
  return { ex, ey, dx, dy, lx: ex + dx, ly: ey + dy, theta, phi, r2 };
}

function stlTracar(m) {
  const num = Math.max(180, Math.ceil(90 * Math.max(m.w1, m.w2)));
  return Array.from({ length: num + 1 }, (_, i) => stlPonto(m, stlPi2 * i / num));
}

function stlLimite() {
  return stl.volta ? stlPi2 : Math.PI;
}

function stlAngulo(rad) {
  return ((rad % stlPi2) + stlPi2) % stlPi2;
}

const stlNumero = (x, casas = 2) => (Math.abs(x) < .5 * 10 ** -casas ? 0 : x).toLocaleString('pt-BR', {
  minimumFractionDigits: casas, maximumFractionDigits: casas
});

function stlLer() {
  const u = stl.ui;
  const m = stl.modelo;
  const p = stlPonto(m);
  const graus = valor => stlNumero(stlAngulo(valor) * 180 / Math.PI, 1) + '°';
  u.t.max = Math.ceil(stlLimite() * 100);
  u.t.value = m.t === stlLimite() ? u.t.max : Math.round(m.t * 100);
  u.tVal.textContent = stlNumero(m.t, m.t === stlLimite() ? 4 : 2) + ' u.t.';
  u.t.setAttribute('aria-valuetext', u.tVal.textContent);
  u.play.textContent = stl.rodando ? 'Pausar' : 'Reproduzir';
  u.play.setAttribute('aria-pressed', String(stl.rodando));
  u.posTerra.textContent = '(' + stlNumero(p.ex, 6) + '; ' + stlNumero(p.ey, 6) + ')';
  u.posLua.textContent = '(' + stlNumero(p.lx, 6) + '; ' + stlNumero(p.ly, 6) + ')';
  u.distSL.textContent = stlNumero(Math.hypot(p.lx, p.ly), 6) + ' u';
  u.distTL.textContent = stlNumero(p.r2, 6) + ' u';
  u.razao.textContent = m.r1 > 0 ? stlNumero(1 / m.R, Number.isInteger(1 / m.R) ? 0 : 2) + ' : 1' : 'Indefinida';
  u.angTerra.textContent = m.r1 > 0 ? graus(p.theta) : 'Indefinido';
  u.angLua.textContent = p.r2 > 0 ? graus(p.phi) : 'Indefinido';
  u.angRel.textContent = p.r2 > 0 ? graus(p.phi - p.theta) : 'Indefinido';
  u.zoomVal.textContent = stlNumero(stl.camera.zoom * 100, 0) + '%';
}

function stlForm() {
  const { ui: u, modelo: m } = stl;
  u.quadro.value = stl.quadro;
  u.intervalo.value = stl.volta ? 'completo' : 'original';
  u.fundo.value = stl.claro ? 'claro' : 'preto';
  u.velocidade.value = stl.velocidade;
  u.velocidadeVal.textContent = stlNumero(stl.velocidade, 2) + '×';
  u.velocidade.setAttribute('aria-valuetext', u.velocidadeVal.textContent);
  u.r1.value = m.r1;
  u.distancias.value = 1 / m.R;
  u.w1.value = m.w1;
  u.w2.value = m.w2;
  for (const chave of Object.keys(stl.vis)) u[chave].checked = stl.vis[chave];
  u.detalhe.disabled = stl.quadro === 'terra';
  u.vista.textContent = stl.quadro === 'sol' ? 'Vista heliocêntrica' : 'Vista centrada na Terra';
  stlLer();
}

function stlMudar(funcao) {
  funcao();
  stlForm();
  redraw();
}

function stlParar() {
  stl.rodando = false;
  noLoop();
}

function stlCentra() {
  Object.assign(stl.camera, { zoom: 1, x: 0, y: 0 });
}

function stlCores() {
  return stl.claro
    ? { fundo: '#faf6ea', painel: '#fffaf0', texto: '#262c35', guia: '#b1b6bc', grade: '#e1ddd2',
        sol: '#bd550c', terra: '#1c63b1', lua: '#4f5967', lunar: '#334c70', raio: '#735171' }
    : { fundo: '#000000', painel: '#101923', texto: '#f0f2ee', guia: '#516173', grade: '#253242',
        sol: '#ffb657', terra: '#69b6ff', lua: '#e7edf7', lunar: '#c1ccda', raio: '#d1a9e6' };
}

function stlSegmento(ax, ay, bx, by, c, tracos = []) {
  stroke(c);
  strokeWeight(1.25);
  drawingContext.setLineDash(tracos);
  line(ax, ay, bx, by);
  drawingContext.setLineDash([]);
}

function stlCirculo(x, y, r, c, tracos = []) {
  if (r <= 0) return;
  stroke(c);
  strokeWeight(1.15);
  noFill();
  drawingContext.setLineDash(tracos);
  circle(x, y, 2 * r);
  drawingContext.setLineDash([]);
}

function stlAstro(x, y, d, cor, nome, ox, oy) {
  noStroke();
  fill(cor);
  circle(x, y, d);
  if (stl.vis.rotulos) {
    textSize(13);
    textAlign(ox < 0 ? RIGHT : LEFT, CENTER);
    text(nome, x + ox, y + oy);
  }
}

function stlGrade(ox, oy, passo, c) {
  const delta = passo * Math.max(1, Math.ceil(30 / passo));
  for (let x = ((ox % delta) + delta) % delta; x < width; x += delta) stlSegmento(x, 0, x, height, c.grade);
  for (let y = ((oy % delta) + delta) % delta; y < height; y += delta) stlSegmento(0, y, width, y, c.grade);
  stlSegmento(ox, 0, ox, height, c.guia);
  stlSegmento(0, oy, width, oy, c.guia);
}

function stlVistaSol(p, c, base) {
  const m = stl.modelo;
  const s = base * stl.camera.zoom;
  const v = stl.vis;
  const ox = width / 2 + stl.camera.x;
  const oy = height / 2 + stl.camera.y;
  if (v.grade) stlGrade(ox, oy, s / 5, c);
  push();
  translate(ox, oy);
  if (v.orbitaTerra && m.w1) stlCirculo(0, 0, m.r1 * s, c.terra, [6, 6]);
  if (v.orbitaLua) {
    stl.trajetorias ??= stlTracar(m);
    noFill();
    stroke(c.lunar);
    strokeWeight(1.05);
    drawingContext.setLineDash([2, 5]);
    beginShape();
    for (const q of stl.trajetorias) vertex(q.lx * s, -q.ly * s);
    endShape();
    drawingContext.setLineDash([]);
  }
  const x = p.ex * s;
  const y = -p.ey * s;
  const lx = p.lx * s;
  const ly = -p.ly * s;
  if (v.circuloLocal && m.w2) stlCirculo(x, y, p.r2 * s, c.guia, [3, 4]);
  if (v.solTerra) stlSegmento(0, 0, x, y, c.sol, [5, 4]);
  if (v.solLua) stlSegmento(0, 0, lx, ly, c.raio, [3, 5]);
  if (v.terraLua) stlSegmento(x, y, lx, ly, c.lua, [4, 3]);

  stlAstro(0, 0, 14, c.sol, 'Sol', 12, -10);
  const juntos = Math.hypot(lx - x, ly - y) < 18;
  // Rótulo único quando os marcadores se sobrepõem na escala do sistema.
  stlAstro(x, y, 10, c.terra, juntos ? 'Terra + Lua' : 'Terra', x > width / 5 ? -10 : 10, 13);
  stlAstro(lx, ly, 4, c.lua, juntos ? '' : 'Lua', lx > width / 5 ? -10 : 10, -13);
  pop();
  if (v.detalhe) stlDetalhe(p, c, base);
}

function stlSinalSol(p, raio, c, letras) {
  if (stl.modelo.r1 === 0) return;
  const x = -Math.cos(p.theta);
  const y = Math.sin(p.theta);
  const a = raio * .58;
  const b = raio * 1.32;
  stlSegmento(a * x, a * y, b * x, b * y, c.sol);
  push();
  translate(x * b, y * b);
  rotate(Math.atan2(y, x));
  noStroke();
  fill(c.sol);
  triangle(0, 0, -7, 3.5, -7, -3.5);
  pop();
  if (letras) {
    fill(c.sol);
    noStroke();
    textAlign(CENTER, CENTER);
    textSize(12);
    text('Sol', x * (b + 15), y * (b + 15));
  }
}

function stlVistaTerra(p, c, escala, mini) {
  const r = Math.min(width, height) * .28 * stl.camera.zoom;
  const x = p.r2 > 0 ? p.dx * escala : 0;
  const y = p.r2 > 0 ? -p.dy * escala : 0;
  if (!mini && stl.vis.grade) stlGrade(width / 2 + stl.camera.x, height / 2 + stl.camera.y, escala * Math.max(p.r2, .001) / 3, c);
  push();
  if (!mini) translate(width / 2 + stl.camera.x, height / 2 + stl.camera.y);
  const raio = p.r2 * escala;
  if (stl.modelo.w2 && (mini || stl.vis.orbitaLua || stl.vis.circuloLocal)) {
    stlCirculo(0, 0, raio, c.lunar, [3, 4]);
  }
  stlSinalSol(p, mini ? Math.max(raio, 25) : r, c, true);
  if (stl.vis.terraLua) stlSegmento(0, 0, x, y, c.raio, [4, 3]);
  stlAstro(0, 0, mini ? 8 : 12, c.terra, mini ? '' : 'Terra', 12, 11);
  stlAstro(x, y, mini ? 6 : 9, c.lua, mini ? '' : 'Lua', 10, -10);
  pop();
}

function stlDetalhe(p, c, base) {
  const w = Math.min(Math.round(width * .41), 190);
  const h = w + 4;
  const x = 11;
  const y = height - h - 11;
  const raio = w * .24;
  const escala = p.r2 > 0 ? raio / p.r2 : 0;
  push();
  stroke(c.guia);
  fill(c.painel);
  rect(x, y, w, h, 10);
  noStroke();
  fill(c.texto);
  textAlign(LEFT, TOP);
  textSize(12);
  text('Vizinhança da Terra', x + 9, y + 8);
  translate(x + w / 2, y + h * .52);
  stlVistaTerra(p, c, escala, true);
  noStroke();
  fill(c.texto);
  textAlign(CENTER, BOTTOM);
  textSize(11);
  const fator = escala / (base * stl.camera.zoom);
  text(fator > 0 ? 'Escala local ' + stlNumero(fator, fator >= 10 ? 0 : 1) + '×' : 'Distância Terra–Lua nula', 0, h * .45);
  pop();
}

function draw() {
  if (stl.rodando) {
    const limite = stlLimite();
    const dt = Math.min(deltaTime / 1000, .1);
    let t = stl.modelo.t + stl.sentido * dt * stl.velocidade * .5;
    if (t >= limite) { t = 2 * limite - t; stl.sentido = -1; }
    if (t <= 0) { t = -t; stl.sentido = 1; }
    stl.modelo.t = t;
    stlLer();
  }
  const p = stlPonto(stl.modelo);
  const c = stlCores();
  background(c.fundo);
  const lado = Math.min(width, height);
  if (stl.quadro === 'sol') {
    stlVistaSol(p, c, lado * .41 / Math.max(.05, stl.modelo.r1 + p.r2));
  } else {
    stlVistaTerra(p, c, lado * .28 * stl.camera.zoom / Math.max(p.r2, 1e-6), false);
  }
}

function stlRange(id, rotulo, min, max, passo) {
  return '<label class="stl-range" for="stl-' + id + '"><span>' + rotulo +
    '</span><output id="stl-' + id + 'Val"></output><input id="stl-' + id +
    '" type="range" min="' + min + '" max="' + max + '" step="' + passo + '"></label>';
}

function stlCheck(id, rotulo) {
  return '<label><input id="stl-' + id + '" type="checkbox"> ' + rotulo + '</label>';
}

function stlNumber(id, rotulo, min, max, passo) {
  return '<label for="stl-' + id + '">' + rotulo + '<input id="stl-' + id +
    '" type="number" min="' + min + '" max="' + max + '" step="' + passo + '"></label>';
}

function stlDimensoes() {
  const w = Math.max(220, Math.floor(stl.ui.tela.clientWidth));
  return [w, Math.min(570, Math.max(320, Math.round(w * .78)))];
}

function windowResized() {
  if (stl.ui.tela) resizeCanvas(...stlDimensoes());
}

function setup() {
  const fonte = [...document.scripts].find(s => s.src && new URL(s.src).pathname.endsWith('/sketch.js'));
  document.title = 'Sistema Sol, Terra e Lua';
  const style = document.createElement('style');
  style.textContent = `
    :root{color-scheme:dark}
    body{margin:0;background:#0b1017;color:#f2f3ef;font:16px/1.55 system-ui,sans-serif}
    #stl-app{--linha:#354657;--suave:#bac6d0;--azul:#a3d5ff;max-width:1350px;margin:auto;padding:32px clamp(13px,4vw,54px) 44px}
    #stl-app *{box-sizing:border-box}
    #stl-app header{margin:0 0 22px;padding:0 0 21px;border-bottom:1px solid var(--linha)}
    #stl-app h1{font:500 clamp(2.65rem,6vw,5.2rem)/1.05 Georgia,serif;letter-spacing:-.045em;margin:0 0 11px}
    #stl-app h2{font-size:1.22rem;margin:0 0 12px}
    #stl-app p{color:var(--suave);margin:.6em 0}
    #stl-app header p{margin:0}
    .stl-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(260px,322px);gap:16px;align-items:start}
    .stl-card{min-width:0;background:#131e2a;border:1px solid var(--linha);border-radius:13px;padding:15px}
    .stl-plot{padding:0;overflow:hidden}
    .stl-head,.stl-legend{display:flex;align-items:center;flex-wrap:wrap;gap:7px 13px;padding:10px 14px}
    .stl-head{justify-content:space-between}
    .stl-head h2{margin:0!important}
    .stl-head output{color:var(--azul);font-size:.87rem}
    .stl-legend{font-size:.86rem;color:var(--suave)}
    .stl-legend span::before{content:'';display:inline-block;width:.58em;height:.58em;border-radius:50%;margin-right:.45em;background:var(--cor)}
    #stl-tela{line-height:0;background:#000;overflow:hidden}
    #stl-tela canvas{display:block;cursor:grab;touch-action:none}
    #stl-tela canvas:active{cursor:grabbing}
    .stl-controls{display:grid;gap:10px}
    .stl-controls h2{margin:0!important}
    #stl-app label{font-size:.89rem}
    #stl-app button,#stl-app a,#stl-app select,#stl-app input[type=number]{font:inherit;font-size:.9rem;color:#f0f5f9;border:1px solid #536d84;background:#1a2b3c;border-radius:7px;padding:6px 9px;min-height:36px}
    #stl-app button{cursor:pointer}
    #stl-app button:hover,#stl-app a:hover{background:#29425a}
    #stl-app .stl-primary{font-weight:700;color:#0b1f31;background:#a3d5ff}
    #stl-app .stl-primary:hover{background:#c7e7ff}
    #stl-app select,#stl-app input[type=number]{width:100%;margin-top:3px}
    #stl-app :focus-visible{outline:2px solid #a3d5ff;outline-offset:3px}
    #stl-app input{accent-color:#a3d5ff}
    #stl-app a{text-decoration:none;display:inline-flex;align-items:center}
    #stl-app summary{cursor:pointer;font-weight:650}
    #stl-app details[open] summary{margin-bottom:8px}
    .stl-buttons{display:flex;align-items:center;flex-wrap:wrap;gap:7px}
    .stl-range{display:grid;grid-template-columns:1fr auto;gap:2px 8px}
    .stl-range input{grid-column:1/-1;width:100%;margin:3px 0}
    .stl-range output,#stl-zoomVal{color:var(--azul);font-variant-numeric:tabular-nums}
    .stl-checks{display:grid;grid-template-columns:1fr 1fr;gap:4px 8px}
    .stl-checks label{display:flex;align-items:flex-start;gap:4px}
    .stl-checks label:has(input:disabled){opacity:.55}
    .stl-abaixo{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:16px 0}
    .stl-param{display:grid;grid-template-columns:1fr 1fr;gap:9px}
    .stl-read{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px 10px;margin:0;font-size:.9rem}
    .stl-read dd{margin:0;color:var(--azul);text-align:right;font-variant-numeric:tabular-nums}
    .stl-text{max-width:90ch}
    .stl-text li{margin-bottom:.45em}
    .stl-formula{overflow-wrap:anywhere;padding:.6em .8em;border-left:3px solid var(--azul);background:#101923}
    .stl-note{font-size:.88rem}
    @media(max-width:810px){.stl-layout,.stl-abaixo{grid-template-columns:1fr}}
    @media(max-width:430px){.stl-read{grid-template-columns:1fr}.stl-read dd{text-align:left;margin-bottom:.3em}}
  `;
  document.head.append(style);
  const app = document.createElement('main');
  app.id = 'stl-app';
  app.innerHTML = `
    <header><h1>Sistema Sol, Terra e Lua</h1>
      <p>Acompanhe a órbita da Terra e veja como o movimento da Lua se compõe com o da Terra.</p>
    </header>
    <div class="stl-layout">
      <section class="stl-card stl-plot" aria-labelledby="stl-plano">
        <div class="stl-head"><h2 id="stl-plano">Plano orbital</h2><output id="stl-vista"></output></div>
        <div id="stl-tela"></div>
        <div class="stl-legend">
          <span style="--cor:#ffb657">Sol</span><span style="--cor:#69b6ff">Terra</span><span style="--cor:#e7edf7">Lua</span>
          <span style="--cor:#c1ccda">Trajetória lunar pontilhada</span>
        </div>
      </section>
      <section class="stl-card stl-controls" aria-label="Controles da simulação">
        <h2>Controles</h2>
        <label for="stl-quadro">Referencial
          <select id="stl-quadro"><option value="sol">Sol no centro</option><option value="terra">Terra no centro</option></select>
        </label>
        ${stlRange('t','Tempo t',0,315,1)}
        <div class="stl-buttons">
          <button type="button" class="stl-primary" id="stl-play">Reproduzir</button>
          <button type="button" id="stl-reinicio">Ir para t = 0</button>
        </div>
        ${stlRange('velocidade','Velocidade da animação',.05,1,.05)}
        <label for="stl-intervalo">Intervalo de animação
          <select id="stl-intervalo"><option value="original">De 0 a π · GeoGebra</option><option value="completo">De 0 a 2π</option></select>
        </label>
        <details open><summary>Camadas do plano</summary>
          <div class="stl-checks">
            ${stlCheck('orbitaTerra','Órbita da Terra')}${stlCheck('orbitaLua','Trajetória da Lua')}
            ${stlCheck('circuloLocal','Órbita local da Lua')}${stlCheck('detalhe','Ampliação local')}
            ${stlCheck('solTerra','Segmento Sol–Terra')}${stlCheck('terraLua','Segmento Terra–Lua')}
            ${stlCheck('solLua','Segmento Sol–Lua')}${stlCheck('grade','Eixos e grade')}
            ${stlCheck('rotulos','Rótulos')}
          </div>
        </details>
        <label for="stl-fundo">Fundo do plano
          <select id="stl-fundo"><option value="preto">Fundo Preto</option><option value="claro">Janela clara</option></select>
        </label>
        <div class="stl-buttons">
          <button type="button" id="stl-menos" aria-label="Reduzir zoom">−</button>
          <output id="stl-zoomVal"></output>
          <button type="button" id="stl-mais" aria-label="Ampliar zoom">+</button>
          <button type="button" id="stl-centro">Centralizar</button>
        </div>
        <div class="stl-buttons"><button type="button" id="stl-png">Exportar PNG</button><a id="stl-download" download="sketch.js">Baixar sketch.js completo</a></div>
        <div><button type="button" id="stl-restaurar">Restaurar configuração</button></div>
      </section>
    </div>
    <div class="stl-abaixo">
      <section class="stl-card">
        <h2>Parâmetros do modelo</h2>
        <div class="stl-param">
          ${stlNumber('r1','Raio Sol–Terra r₁ (u)',0,1,.01)}
          ${stlNumber('distancias','Razão Sol–Terra / Terra–Lua',1,1000,1)}
          ${stlNumber('w1','ω₁ da Terra (rad/u.t.)',0,10,.1)}
          ${stlNumber('w2','ω₂ da Lua (rad/u.t.)',0,26,.1)}
        </div>
        <p class="stl-note">Os parâmetros começam nos valores do GeoGebra. Mude a razão para comparar diferentes distâncias, ou altere as velocidades angulares para explorar o movimento. O tempo está em unidades do modelo.</p>
      </section>
      <section class="stl-card">
        <h2>Leituras instantâneas</h2>
        <dl class="stl-read">
          <dt>Terra, coordenadas em relação ao Sol (u)</dt><dd id="stl-posTerra"></dd>
          <dt>Lua, coordenadas em relação ao Sol (u)</dt><dd id="stl-posLua"></dd>
          <dt>Distância Sol–Lua</dt><dd id="stl-distSL"></dd>
          <dt>Distância Terra–Lua (r₂)</dt><dd id="stl-distTL"></dd>
          <dt>Razão das distâncias</dt><dd id="stl-razao"></dd>
          <dt>Ângulo de Sol–Terra no plano</dt><dd id="stl-angTerra"></dd>
          <dt>Ângulo de Terra–Lua no plano</dt><dd id="stl-angLua"></dd>
          <dt>Diferença angular (Lua − Terra)</dt><dd id="stl-angRel"></dd>
        </dl>
      </section>
    </div>
    <section class="stl-card stl-text" aria-labelledby="stl-como">
      <h2 id="stl-como">Como o modelo funciona</h2>
      <p>O Sol fica na origem. A posição da Lua resulta da soma da posição da Terra e do vetor que aponta da Terra para a Lua. A vista centrada na Terra usa eixos com a mesma orientação da vista heliocêntrica. A seta laranja indica a direção do Sol.</p>
      <div class="stl-formula">T(t) = r₁(cos ω₁t, sen ω₁t)<br>
      L(t) = T(t) + r₂(cos ω₂t, sen ω₂t), com r₂ = Rr₁</div>
      <p>O GeoGebra usa r₁ = 1, R = 1/389, ω₁ = 1 e ω₂ = 13. No intervalo de 0 a 2π, a Terra completa uma volta e o vetor Terra–Lua gira 13 vezes em relação aos eixos fixos. Em relação à linha Sol–Terra, ele completa 12 voltas, pois o ângulo relativo é (ω₂ − ω₁)t.</p>
      <p>As órbitas deste modelo são circulares e coplanares. Os tamanhos dos marcadores são simbólicos. A ampliação local mostra a separação Terra–Lua sem alterar as distâncias usadas no cálculo.</p>
      <h2>Experimente</h2>
      <ol>
        <li>Com os valores originais, selecione <strong>Terra no centro</strong> e compare a direção da Lua com a seta que indica o Sol. Em t = 0, a Lua aponta na direção oposta à seta.</li>
        <li>Altere a razão de distâncias de 389 para 20. Compare quanto a trajetória heliocêntrica da Lua se afasta da órbita da Terra. Restaure os parâmetros para voltar à escala do arquivo.</li>
        <li>No intervalo de 0 a 2π, acompanhe a diferença angular. Com ω₂ = ω₁, essa diferença fica fixa durante todo o movimento.</li>
      </ol>
      <details><summary>Correspondência com o GeoGebra</summary><p>A construção abre pausada em t = 0,18 e mostra as trajetórias da Terra e da Lua e o segmento Terra–Lua. O controle original de tempo vai de 0 a π e inverte o sentido nas extremidades. As duas trajetórias são calculadas no intervalo de 0 a 2π. Os segmentos Sol–Terra e Sol–Lua e o círculo local estavam ocultos e podem ser exibidos pelas opções de camada.</p></details>
    </section>`;
  document.body.append(app);
  for (const el of app.querySelectorAll('[id^="stl-"]')) stl.ui[el.id.slice('stl-'.length)] = el;
  const cv = createCanvas(...stlDimensoes());
  cv.parent(stl.ui.tela);
  describe('Diagrama orbital do Sol, da Terra e da Lua. As coordenadas, as distâncias e os ângulos aparecem no painel de leituras.');
  stlVincular(cv, fonte?.src || 'sketch.js');
  stlForm();
  noLoop();
}

function stlVincular(cv, fonte) {
  const u = stl.ui;
  u.download.href = fonte;
  u.play.onclick = () => {
    stl.rodando = !stl.rodando;
    stlLer();
    if (stl.rodando) loop();
    else noLoop();
  };
  u.t.oninput = () => stlMudar(() => {
    stlParar();
    stl.modelo.t = Math.min(stlLimite(), Number(u.t.value) / 100);
  });
  u.reinicio.onclick = () => stlMudar(() => {
    stl.modelo.t = 0;
    stl.sentido = 1;
  });
  u.velocidade.oninput = () => stlMudar(() => { stl.velocidade = Number(u.velocidade.value); });
  u.quadro.onchange = () => stlMudar(() => { stl.quadro = u.quadro.value; stlCentra(); });
  u.fundo.onchange = () => stlMudar(() => { stl.claro = u.fundo.value === 'claro'; });
  u.intervalo.onchange = () => stlMudar(() => {
    stl.volta = u.intervalo.value === 'completo';
    stl.modelo.t = Math.min(stl.modelo.t, stlLimite());
  });
  for (const chave of Object.keys(stl.vis)) {
    u[chave].onchange = () => stlMudar(() => { stl.vis[chave] = u[chave].checked; });
  }
  for (const chave of ['r1', 'distancias', 'w1', 'w2']) {
    u[chave].onchange = () => stlMudar(() => {
      const campo = u[chave];
      if (campo.value === '' || !Number.isFinite(campo.valueAsNumber)) return;
      const valor = Math.max(Number(campo.min), Math.min(Number(campo.max), campo.valueAsNumber));
      if (chave === 'distancias') stl.modelo.R = 1 / valor;
      else stl.modelo[chave] = valor;
      stl.trajetorias = null;
    });
  }
  const zoom = fator => stlMudar(() => { stl.camera.zoom = Math.max(.5, Math.min(6, stl.camera.zoom * fator)); });
  u.mais.onclick = () => zoom(1.25);
  u.menos.onclick = () => zoom(.8);
  u.centro.onclick = () => stlMudar(stlCentra);
  u.png.onclick = () => saveCanvas(cv, 'sistema-sol-terra-lua', 'png');
  u.restaurar.onclick = () => stlMudar(() => {
    stlParar();
    Object.assign(stl, {
      modelo: { ...stlOriginal }, vis: { ...stlVisibilidade }, quadro: 'sol',
      velocidade: 1, volta: false, sentido: 1, claro: false, trajetorias: null
    });
    stlCentra();
  });
  const canvas = cv.elt;
  canvas.onpointerdown = e => {
    if (stl.ponteiro || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    stl.ponteiro = { id: e.pointerId, x: e.clientX - stl.camera.x, y: e.clientY - stl.camera.y };
  };
  canvas.onpointermove = e => {
    if (e.pointerId !== stl.ponteiro?.id) return;
    stl.camera.x = e.clientX - stl.ponteiro.x;
    stl.camera.y = e.clientY - stl.ponteiro.y;
    redraw();
  };
  canvas.onlostpointercapture = e => {
    if (e.pointerId === stl.ponteiro?.id) stl.ponteiro = null;
  };
}
