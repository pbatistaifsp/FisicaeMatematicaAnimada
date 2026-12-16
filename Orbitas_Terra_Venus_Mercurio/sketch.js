// Órbitas da Terra, Vênus e Mercúrio. Use este arquivo como sketch.js no editor p5.js.
const orbTau = 2 * Math.PI;
const orbFim = 10 * Math.PI * 2;
const orbPasso = .00346;
const orbVelMin = .05;
const orbVelMax = 1;
const orbVelPasso = .05;
const orbPlanetas = [
  { id:'terra', nome:'Terra', p:15, e:.0167, eGeoGebra:.0167, periodo:365, dia:'#185fad', noite:'#78bbff' },
  { id:'venus', nome:'Vênus', p:15 * .72336, e:.00678, eGeoGebra:Math.E * .00678, periodo:224.6, dia:'#08776c', noite:'#60e3cd' },
  { id:'mercurio', nome:'Mercúrio', p:5.8, e:.2056, eGeoGebra:.20, periodo:88, dia:'#ac4026', noite:'#ff9e80' }
];
const orbPadrao = { terra:true, venus:true, mercurio:true, pontoMercurio:false, h:true, g:false,
  rastroH:true, rastroG:false, reta:false, grade:false, rotulos:true, apsides:false };
const orb = { tempo:0, fator:1, ativo:false, usarGeoGebra:false, claro:false, camadas:{...orbPadrao},
  zoom:1, dx:0, dy:0, rastroDesde:0, curvas:null, ui:{}, ariaTempo:-1, drag:null };

function orbCoef(planeta) {
  return orb.usarGeoGebra ? planeta.eGeoGebra : planeta.e;
}

function orbPosicao(planeta, tempo) {
  const theta = 365 * tempo / planeta.periodo;
  const r = planeta.p / (1 - orbCoef(planeta) * Math.cos(theta));
  return { x:r * Math.cos(theta), y:r * Math.sin(theta), r, theta };
}

function orbDistancia(A, B) {
  return Math.hypot(B.x - A.x, B.y - A.y);
}

function orbElongacao(T, P) {
  const vx = P.x - T.x;
  const vy = P.y - T.y;
  return Math.atan2(Math.abs(T.y * vx - T.x * vy), -T.x * vx - T.y * vy);
}

function orbNumero(v, casas = 2) {
  return (Math.abs(v) < .5 * 10 ** -casas ? 0 : v).toLocaleString('pt-BR', {
    minimumFractionDigits:casas, maximumFractionDigits:casas
  });
}

function orbLeituras() {
  const u = orb.ui;
  const t = orb.tempo;
  u.tempo.value = t === orbFim ? u.tempo.max : Math.round(t / orbPasso);
  u.tempoVal.textContent = orbNumero(t, 5) + ' rad';
  if (orb.ariaTempo !== t) {
    u.tempo.setAttribute('aria-valuetext', u.tempoVal.textContent);
    orb.ariaTempo = t;
  }
  u.dias.textContent = orbNumero(t * 365 / orbTau, 1) + ' dias do modelo';
  const [T, V, M] = orbPlanetas.map(p => orbPosicao(p, t));
  for (const [i, q] of [T, V, M].entries()) {
    const id = orbPlanetas[i].id;
    u[id + 'R'].textContent = orbNumero(q.r, 4);
    const graus = ((q.theta * 180 / Math.PI) % 360 + 360) % 360;
    u[id + 'Theta'].textContent = orbNumero((Math.round(graus * 10) % 3600) / 10, 1) + '°';
    u[id + 'E'].textContent = orbNumero(orbCoef(orbPlanetas[i]), 5);
  }
  u.distV.textContent = orbNumero(orbDistancia(T, V), 4) + ' u';
  u.distM.textContent = orbNumero(orbDistancia(T, M), 4) + ' u';
  u.elongV.textContent = orbNumero(orbElongacao(T, V) * 180 / Math.PI, 2) + '°';
  u.elongM.textContent = orbNumero(orbElongacao(T, M) * 180 / Math.PI, 2) + '°';
}

function orbControles() {
  const u = orb.ui;
  u.vel.value = orb.fator;
  u.velVal.textContent = orbNumero(orb.fator) + '×';
  u.vel.setAttribute('aria-valuetext', u.velVal.textContent);
  u.play.textContent = orb.ativo ? 'Pausar' : 'Reproduzir';
  u.play.setAttribute('aria-pressed', String(orb.ativo));
  u.fundo.value = orb.claro ? 'claro' : 'preto';
  u.modelo.value = orb.usarGeoGebra ? 'geogebra' : 'ajustado';
  u.zoomVal.textContent = orbNumero(orb.zoom * 100, 0) + '%';
  for (const [id, visivel] of Object.entries(orb.camadas)) u[id].checked = visivel;
  orbLeituras();
}

function orbEditar(fn) {
  fn();
  orbControles();
  redraw();
}

function orbPausar() {
  orb.ativo = false;
  noLoop();
}

function orbInicio() {
  orb.tempo = 0;
  orb.rastroDesde = 0;
}

function orbCentralizar() {
  Object.assign(orb, { zoom:1, dx:0, dy:0 });
}

function orbCurvas() {
  return orbPlanetas.map(p => Array.from({length:361}, (_, i) => orbPosicao(p, orbTau * i / 360 * p.periodo / 365)));
}

function orbGuia(x1, y1, x2, y2, cor) {
  stroke(cor);
  strokeWeight(1);
  line(x1,y1,x2,y2);
}

function orbCamadaTracos(planeta, escala, cor) {
  const intervalo = orb.tempo - orb.rastroDesde;
  if (intervalo <= .0001) return;
  const n = Math.max(1, Math.min(640, Math.ceil(intervalo / .10)));
  const tinta = color(cor);
  tinta.setAlpha(23);
  stroke(tinta);
  strokeWeight(1);
  noFill();
  beginShape(LINES);
  for (let i = 0; i <= n; i++) {
    const t = orb.rastroDesde + intervalo * i / n;
    const T = orbPosicao(orbPlanetas[0], t);
    const P = orbPosicao(planeta, t);
    vertex(T.x * escala, -T.y * escala);
    vertex(P.x * escala, -P.y * escala);
  }
  endShape();
}

function orbMarcador(q, cor, titulo, d) {
  noStroke();
  fill(cor);
  circle(q.x, q.y, d);
  if (!orb.camadas.rotulos) return;
  textSize(13);
  textAlign(q.x > width * .34 ? RIGHT : LEFT, BOTTOM);
  text(titulo, q.x + (q.x > width * .34 ? -9 : 9), q.y - 7);
}

function draw() {
  if (orb.ativo) {
    // A taxa de referência percorre o intervalo completo em 50 s.
    orb.tempo = Math.min(orbFim, orb.tempo + Math.min(deltaTime, 100) / 1000 * orbFim / 50 * orb.fator);
    if (orb.tempo >= orbFim) {
      orbPausar();
      orbControles();
    } else orbLeituras();
  }
  const v = orb.camadas;
  const guia = orb.claro ? '#b0bac2' : '#3d536a';
  const cores = orbPlanetas.map(p => orb.claro ? p.dia : p.noite);
  const s = Math.min(width,height) * .425 * orb.zoom / (15 / (1 - .0167));
  const ox = width / 2 + orb.dx;
  const oy = height / 2 + orb.dy;
  background(orb.claro ? '#f8f6ef' : '#000000');
  if (v.grade) {
    const d = 3 * s;
    for (let x = ((ox % d) + d) % d; x < width; x += d) orbGuia(x,0,x,height,guia);
    for (let y = ((oy % d) + d) % d; y < height; y += d) orbGuia(0,y,width,y,guia);
    const eixo = orb.claro ? '#708093' : '#6b89a4';
    orbGuia(ox,0,ox,height,eixo);
    orbGuia(0,oy,width,oy,eixo);
  }
  push();
  translate(ox,oy);
  if (v.rastroH && v.h) orbCamadaTracos(orbPlanetas[1], s, cores[1]);
  if (v.rastroG && v.g) orbCamadaTracos(orbPlanetas[2], s, cores[2]);
  orb.curvas ??= orbCurvas();
  for (const [i, p] of orbPlanetas.entries()) {
    if (!v[p.id]) continue;
    stroke(cores[i]);
    noFill();
    strokeWeight(1.15);
    beginShape();
    for (const q of orb.curvas[i]) vertex(q.x * s,-q.y * s);
    endShape();
    if (v.apsides) {
      const e=orbCoef(p);
      noStroke();
      fill(cores[i]);
      square(s * p.p / (1 - e), 0, 5);
      square(-s * p.p / (1 + e), 0, 5);
    }
  }
  const [T,V,M] = orbPlanetas.map(p => {
    const q=orbPosicao(p,orb.tempo);
    return { x:q.x*s, y:-q.y*s };
  });
  if (v.reta) {
    const dx = M.x - T.x;
    const dy = M.y - T.y;
    const comprimento = Math.hypot(dx,dy);
    const k = (Math.hypot(width,height) + Math.hypot(orb.dx,orb.dy) + Math.hypot(T.x,T.y)) / comprimento;
    drawingContext.setLineDash([5,5]);
    orbGuia(T.x-k*dx,T.y-k*dy,T.x+k*dx,T.y+k*dy,guia);
    drawingContext.setLineDash([]);
  }
  if (v.h) orbGuia(T.x,T.y,V.x,V.y,cores[1]);
  if (v.g) orbGuia(T.x,T.y,M.x,M.y,cores[2]);
  orbMarcador({x:0,y:0},orb.claro?'#b5500e':'#ffbd67','Sol',14);
  if (v.terra) orbMarcador(T,cores[0],'Terra',10);
  if (v.venus) orbMarcador(V,cores[1],'Vênus',9);
  if (v.pontoMercurio) orbMarcador(M,cores[2],'Mercúrio',8);
  pop();
}

function orbRange(id, nome, min, max, step) {
  return '<label class="stl-range" for="orb-' + id + '"><span>' + nome +
    '</span><output id="orb-' + id + 'Val"></output><input id="orb-' + id +
    '" type="range" min="' + min + '" max="' + max + '" step="' + step + '"></label>';
}

function orbCheck(id, nome) {
  return '<label><input type="checkbox" id="orb-' + id + '"> ' + nome + '</label>';
}

function orbDimensoes() {
  const w = Math.max(200, Math.floor(orb.ui.tela.clientWidth));
  return [w, Math.min(560, Math.max(300, Math.round(w * .79)))];
}

function windowResized() {
  if (orb.ui.tela) resizeCanvas(...orbDimensoes());
}

function setup() {
  const fonte = [...document.scripts].find(s => s.src && new URL(s.src).pathname.endsWith('/sketch.js'));
  document.title = 'Órbitas da Terra, Vênus e Mercúrio';
  const style = document.createElement('style');
  style.textContent = `
    :root{color-scheme:dark}
    body{margin:0;background:#0b1017;color:#f2f3ef;font:16px/1.55 system-ui,sans-serif}
    #orb-app{--linha:#354657;--suave:#bac6d0;--azul:#a3d5ff;max-width:1350px;margin:auto;padding:32px clamp(13px,4vw,54px) 44px}
    #orb-app *{box-sizing:border-box}
    #orb-app header{margin:0 0 22px;padding:0 0 21px;border-bottom:1px solid var(--linha)}
    #orb-app h1{font:500 clamp(2.65rem,6vw,5.2rem)/1.05 Georgia,serif;letter-spacing:-.045em;margin:0 0 11px}
    #orb-app h2{font-size:1.22rem;margin:0 0 12px}
    #orb-app p{color:var(--suave);margin:.6em 0}
    #orb-app header p{margin:0}
    .stl-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(260px,322px);gap:16px;align-items:start}
    .stl-card{min-width:0;background:#131e2a;border:1px solid var(--linha);border-radius:13px;padding:15px}
    .stl-plot{padding:0;overflow:hidden}
    .stl-head,.stl-legend{display:flex;align-items:center;flex-wrap:wrap;gap:7px 13px;padding:10px 14px}
    .stl-head{justify-content:space-between}
    .stl-head h2{margin:0!important}
    .stl-head output{color:var(--azul);font-size:.87rem}
    .stl-legend{font-size:.86rem;color:var(--suave)}
    .stl-legend span::before{content:'';display:inline-block;width:.58em;height:.58em;border-radius:50%;margin-right:.45em;background:var(--cor)}
    #orb-tela{line-height:0;background:#000;overflow:hidden}
    #orb-tela canvas{display:block;cursor:grab;touch-action:none}
    #orb-tela canvas:active{cursor:grabbing}
    .stl-controls{display:grid;gap:10px}
    .stl-controls h2{margin:0!important}
    #orb-app label{font-size:.89rem}
    #orb-app button,#orb-app a,#orb-app select,#orb-app input[type=number]{font:inherit;font-size:.9rem;color:#f0f5f9;border:1px solid #536d84;background:#1a2b3c;border-radius:7px;padding:6px 9px;min-height:36px}
    #orb-app button{cursor:pointer}
    #orb-app button:hover,#orb-app a:hover{background:#29425a}
    #orb-app .stl-primary{font-weight:700;color:#0b1f31;background:#a3d5ff}
    #orb-app .stl-primary:hover{background:#c7e7ff}
    #orb-app select,#orb-app input[type=number]{width:100%;margin-top:3px}
    #orb-app :focus-visible{outline:2px solid #a3d5ff;outline-offset:3px}
    #orb-app input{accent-color:#a3d5ff}
    #orb-app a{text-decoration:none;display:inline-flex;align-items:center}
    #orb-app summary{cursor:pointer;font-weight:650}
    #orb-app details[open] summary{margin-bottom:8px}
    .stl-buttons{display:flex;align-items:center;flex-wrap:wrap;gap:7px}
    .stl-range{display:grid;grid-template-columns:1fr auto;gap:2px 8px}
    .stl-range input{grid-column:1/-1;width:100%;margin:3px 0}
    .stl-range output,#orb-zoomVal{color:var(--azul);font-variant-numeric:tabular-nums}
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
    .orb-dados{width:100%;border-collapse:collapse;font-size:.9rem;font-variant-numeric:tabular-nums}
    .orb-dados th,.orb-dados td{padding:.5rem .3rem;border-bottom:1px solid var(--linha);text-align:right}
    .orb-dados th:first-child,.orb-dados td:first-child{text-align:left}
    .orb-dados td{color:var(--azul)}
    .orb-dados th{font-weight:650}
    #orb-app .orb-tempo{display:block;font-size:.85rem;color:var(--suave);margin-top:-7px}
    @media(max-width:810px){.stl-layout,.stl-abaixo{grid-template-columns:1fr}}
    @media(max-width:430px){.stl-read{grid-template-columns:1fr}.stl-read dd{text-align:left;margin-bottom:.3em}}
  `;
  document.head.append(style);
  const app = document.createElement('main');
  app.id = 'orb-app';
  app.innerHTML = `
    <header><h1>Órbitas da Terra, Vênus e Mercúrio</h1>
      <p>Compare as órbitas heliocêntricas e observe a direção dos planetas interiores a partir da Terra.</p>
    </header>
    <div class="stl-layout">
      <section class="stl-card stl-plot" aria-labelledby="orb-plano">
        <div class="stl-head"><h2 id="orb-plano">Plano orbital</h2></div>
        <div id="orb-tela"></div>
        <div class="stl-legend"><span style="--cor:#ffbd67">Sol</span><span style="--cor:#78bbff">Terra</span>
          <span style="--cor:#60e3cd">Vênus</span><span style="--cor:#ff9e80">Mercúrio</span></div>
      </section>
      <section class="stl-card stl-controls" aria-label="Controles da simulação">
        <h2>Controles</h2>
        ${orbRange('tempo','Parâmetro t',0,Math.ceil(orbFim/orbPasso),1)}
        <output id="orb-dias" class="orb-tempo"></output>
        <div class="stl-buttons">
          <button type="button" class="stl-primary" id="orb-play">Reproduzir</button>
          <button type="button" id="orb-inicio">Ir para t = 0</button>
        </div>
        ${orbRange('vel','Velocidade da animação',orbVelMin,orbVelMax,orbVelPasso)}
        <details open><summary>Camadas do plano</summary>
          <div class="stl-checks">
            ${orbCheck('terra','Órbita e posição da Terra')}${orbCheck('venus','Órbita e posição de Vênus')}
            ${orbCheck('mercurio','Órbita de Mercúrio')}${orbCheck('pontoMercurio','Posição de Mercúrio')}
            ${orbCheck('h','Segmento Terra–Vênus')}${orbCheck('g','Segmento Terra–Mercúrio')}
            ${orbCheck('rastroH','Rastro Terra–Vênus')}${orbCheck('rastroG','Rastro Terra–Mercúrio')}
            ${orbCheck('reta','Reta Terra–Mercúrio')}${orbCheck('apsides','Periélio e afélio')}
            ${orbCheck('grade','Eixos e grade')}${orbCheck('rotulos','Rótulos')}
          </div>
        </details>
        <label for="orb-fundo">Fundo do plano<select id="orb-fundo">
          <option value="preto">Fundo Preto</option><option value="claro">Janela clara</option></select></label>
        <div class="stl-buttons">
          <button type="button" id="orb-menos" aria-label="Reduzir zoom">−</button>
          <output id="orb-zoomVal"></output>
          <button type="button" id="orb-mais" aria-label="Ampliar zoom">+</button>
          <button type="button" id="orb-centro">Centralizar</button>
        </div>
        <div class="stl-buttons"><button type="button" id="orb-limpar">Limpar rastros</button>
          <button type="button" id="orb-png">Exportar PNG</button>
          <a id="orb-download" download="sketch.js">Baixar sketch.js completo</a></div>
        <div><button type="button" id="orb-restaurar">Restaurar configuração</button></div>
      </section>
    </div>
    <div class="stl-abaixo">
      <section class="stl-card">
        <h2>Parâmetros das órbitas</h2>
        <label for="orb-modelo">Excentricidades<select id="orb-modelo">
          <option value="ajustado">Mercúrio 0,2056 · Vênus 0,00678</option>
          <option value="geogebra">Comparar com o arquivo GeoGebra</option>
        </select></label>
        <table class="orb-dados" aria-label="Parâmetros das órbitas">
          <thead><tr><th scope="col">Planeta</th><th scope="col">p (u)</th><th scope="col">e</th><th scope="col">Período (dias)</th></tr></thead>
          <tbody>${orbPlanetas.map(p=>'<tr><th scope="row">'+p.nome+'</th><td>'+orbNumero(p.p,p.id==='venus'?4:2)+'</td><td id="orb-'+p.id+'E"></td><td>'+orbNumero(p.periodo,p.id==='venus'?1:0)+'</td></tr>').join('')}</tbody>
        </table>
        <p class="stl-note">O parâmetro p é o semilatus rectum. O Sol ocupa um foco de cada elipse.</p>
      </section>
      <section class="stl-card">
        <h2>Leituras instantâneas</h2>
        <table class="orb-dados" aria-label="Distâncias ao Sol e ângulos heliocêntricos">
          <thead><tr><th scope="col">Planeta</th><th scope="col">Distância ao Sol (u)</th><th scope="col">Ângulo polar</th></tr></thead>
          <tbody>${orbPlanetas.map(p=>'<tr><th scope="row">'+p.nome+'</th><td id="orb-'+p.id+'R"></td><td id="orb-'+p.id+'Theta"></td></tr>').join('')}</tbody>
        </table>
        <dl class="stl-read" style="margin-top:10px">
          <dt>Distância Terra–Vênus</dt><dd id="orb-distV"></dd><dt>Distância Terra–Mercúrio</dt><dd id="orb-distM"></dd>
          <dt>Elongação de Vênus</dt><dd id="orb-elongV"></dd><dt>Elongação de Mercúrio</dt><dd id="orb-elongM"></dd>
        </dl>
      </section>
    </div>
    <section class="stl-card stl-text" aria-labelledby="orb-modeloTexto">
      <h2 id="orb-modeloTexto">Como o modelo funciona</h2>
      <p>O Sol está na origem. Cada planeta percorre uma elipse dada pela distância polar r. O ângulo da Terra coincide com o parâmetro t. Os ângulos de Vênus e Mercúrio avançam de acordo com a razão entre o período terrestre e o período de cada planeta.</p>
      <div class="stl-formula">r(θ) = p/(1 − e cos θ)<br>θ = (365/P)t, com P em dias</div>
      <p>Com o sinal usado no GeoGebra, o afélio fica em θ = 0 e o periélio em θ = π. A construção faz o ângulo polar aumentar a uma taxa constante. Para uma órbita excêntrica, isso produz áreas varridas diferentes em tempos iguais. A segunda lei de Kepler exige áreas iguais em tempos iguais.</p>
      <p>A elongação é o ângulo entre as direções do Sol e do planeta, vistas da Terra. Os rastros acumulam segmentos Terra–planeta durante a animação. Mover o controle de tempo inicia um novo rastro.</p>
      <h2>Experimente</h2>
      <ol>
        <li>Ative a posição de Mercúrio e os dois segmentos Terra–planeta. Em t = 0, compare as elongações e as distâncias.</li>
        <li>Marque periélio e afélio. Percorra uma volta da Terra e compare quanto a distância ao Sol varia para cada planeta.</li>
        <li>Alterne as excentricidades no painel e compare os traçados. Use a velocidade de 0,05× para observar a variação das elongações.</li>
      </ol>
      <details><summary>Correspondência com o GeoGebra</summary>
        <p>O explorador inicia com e = 0,2056 para Mercúrio e e = 0,00678 para Vênus. Na opção de comparação, Mercúrio usa e = 0,20 e Vênus usa e = ℯ × 0,00678, conforme as expressões do arquivo, em que ℯ é o número de Euler. A Terra usa 0,0167 nos dois casos.</p>
        <p>O arquivo abre pausado em t = 0, com fundo preto, as três curvas, os pontos da Terra e de Vênus e o segmento Terra–Vênus. A posição de Mercúrio e suas conexões podem ser ativadas. O intervalo original vai até 20π. A velocidade de 1,00× percorre esse intervalo em 50 segundos de animação.</p>
      </details>
    </section>`;
  document.body.append(app);
  for (const el of app.querySelectorAll('[id^="orb-"]')) orb.ui[el.id.slice('orb-'.length)] = el;
  const cv = createCanvas(...orbDimensoes());
  cv.parent(orb.ui.tela);
  describe('Órbitas elípticas da Terra, Vênus e Mercúrio ao redor do Sol. Distâncias e ângulos são exibidos no painel de leituras.');
  orbVincular(cv, fonte?.src ?? 'sketch.js');
  orbControles();
  noLoop();
}

function orbVincular(cv, fonte) {
  const u = orb.ui;
  u.download.href = fonte;
  u.play.onclick = () => {
    if (orb.ativo) orbPausar();
    else {
      if (orb.tempo === orbFim) orbInicio();
      orb.ativo = true;
      loop();
    }
    orbControles();
  };
  u.inicio.onclick = () => orbEditar(orbInicio);
  u.tempo.oninput = () => orbEditar(() => {
    orbPausar();
    orb.tempo = Math.min(orbFim, Number(u.tempo.value) * orbPasso);
    orb.rastroDesde = orb.tempo;
  });
  u.vel.oninput = () => orbEditar(() => { orb.fator = Number(u.vel.value); });
  u.fundo.onchange = () => orbEditar(() => { orb.claro = u.fundo.value === 'claro'; });
  u.modelo.onchange = () => orbEditar(() => {
    orb.usarGeoGebra = u.modelo.value === 'geogebra';
    orb.curvas = null;
    orb.rastroDesde = orb.tempo;
  });
  for (const chave of Object.keys(orb.camadas)) {
    u[chave].onchange = () => orbEditar(() => { orb.camadas[chave] = u[chave].checked; });
  }
  const zoom = fator => orbEditar(() => { orb.zoom = Math.min(5,Math.max(.5,orb.zoom * fator)); });
  u.mais.onclick = () => zoom(1.25);
  u.menos.onclick = () => zoom(.8);
  u.centro.onclick = () => orbEditar(orbCentralizar);
  u.limpar.onclick = () => orbEditar(() => { orb.rastroDesde = orb.tempo; });
  u.png.onclick = () => saveCanvas(cv, 'orbitas-terra-venus-mercurio', 'png');
  u.restaurar.onclick = () => orbEditar(() => {
    orbPausar();
    Object.assign(orb, { fator:1, claro:false, usarGeoGebra:false, curvas:null, camadas:{...orbPadrao} });
    orbInicio();
    orbCentralizar();
  });
  const canvas = cv.elt;
  canvas.onpointerdown = e => {
    if (orb.drag || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    orb.drag = { id:e.pointerId, x:e.clientX - orb.dx, y:e.clientY - orb.dy };
  };
  canvas.onpointermove = e => {
    if (orb.drag?.id !== e.pointerId) return;
    orb.dx = e.clientX - orb.drag.x;
    orb.dy = e.clientY - orb.drag.y;
    redraw();
  };
  canvas.onlostpointercapture = e => {
    if (orb.drag?.id === e.pointerId) orb.drag = null;
  };
}
