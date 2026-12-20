// Hipérbole — diferença das distâncias aos focos, em modo global do p5.js.
const fonteHip = typeof document === 'undefined' ? '' : document.currentScript?.src;
const inicialHip = { a: 1.9, b: 2.4, t: -1.2074, ramo: 1, velocidade: 1, animar: 't' };
const limitesHip = { a: [.1, 10, .1], b: [.1, 10, .1], t: [-2, 2, .0001], velocidade: [.05, 1, .05] };
const camadasHip = { segmentos: true, assintotas: true, vertices: true, grade: true, rotulos: true };
const hip = { ...inicialHip, camadas: { ...camadasHip }, ativo: false, sentido: 1, zoom: 1, dx: 0, dy: 0 };
const uiHip = {};
const numHip = (valor, casas = 4) => (Math.abs(valor) < .5 * 10 ** -casas ? 0 : valor)
  .toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });

function calcularHip(a, b, t, ramo) {
  const c = Math.hypot(a, b);
  const P = { x: ramo * a * Math.cosh(t), y: b * Math.sinh(t) };
  const r1 = Math.hypot(P.x - c, P.y);
  const r2 = Math.hypot(P.x + c, P.y);
  return { c, P, r1, r2, diferenca: r2 - r1, e: c / a };
}

function avancarHip(estado, dt) {
  const parametro = estado.animar;
  const [min, max, passo] = limitesHip[parametro];
  // A 1,00× o percurso de um extremo ao outro leva seis segundos.
  const delta = dt * estado.velocidade * (max - min) / 6;
  const origem = estado.posicaoAnimada ?? estado[parametro];
  let proxima = origem + delta * estado.sentido;
  if (proxima >= max) {
    proxima = 2 * max - proxima;
    estado.sentido = -1;
  } else if (proxima <= min) {
    proxima = 2 * min - proxima;
    estado.sentido = 1;
  }
  estado.posicaoAnimada = proxima;
  estado[parametro] = Number((min + Math.round((proxima - min) / passo) * passo).toFixed(4));
}

function setup() {
  criarInterfaceHip();
  const cv = createCanvas(...dimensoesHip());
  cv.parent(uiHip.plano);
  describe('Plano cartesiano com os dois ramos da hipérbole, os focos F1 e F2 e os segmentos que ligam P aos focos.');
  cv.elt.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    hip.arrasto = { id: e.pointerId, x: e.clientX - hip.dx, y: e.clientY - hip.dy };
  });
  cv.elt.addEventListener('pointermove', e => {
    if (hip.arrasto?.id !== e.pointerId) return;
    hip.dx = e.clientX - hip.arrasto.x;
    hip.dy = e.clientY - hip.arrasto.y;
    redraw();
  });
  cv.elt.addEventListener('lostpointercapture', () => { hip.arrasto = null; });
  conectarHip();
  atualizarHip(calcularHip(hip.a, hip.b, hip.t, hip.ramo));
  noLoop();
}

function dimensoesHip() {
  const w = uiHip.plano.clientWidth;
  return [w, Math.min(620, Math.max(315, Math.round(w * .77)))];
}

function windowResized() {
  if (uiHip.plano) resizeCanvas(...dimensoesHip());
}

function telaHip() {
  const alcanceX = Math.max(8.8, hip.a * Math.cosh(2) + .7, Math.hypot(hip.a, hip.b) + .7);
  const alcanceY = Math.max(7.6, hip.b * Math.sinh(2) + .8);
  const s = Math.min(width / (2 * alcanceX), height / (2 * alcanceY)) * hip.zoom;
  const x0 = width / 2 + hip.dx;
  const y0 = height / 2 + hip.dy;
  return { s, x0, y0, xy: (x, y) => [x0 + x * s, y0 - y * s] };
}

function draw() {
  if (hip.ativo) avancarHip(hip, Math.min(deltaTime / 1000, .1));
  const g = calcularHip(hip.a, hip.b, hip.t, hip.ramo);
  atualizarHip(g);
  const tela = telaHip();
  // Oceano
  const cor = { fundo: '#000000', grade: '#263842', eixo: '#7194a6', curva: '#4fcedc', foco1: '#bd97f3', foco2: '#ffa86c', ass: '#a1afbc', p: '#4fcedc', tinta: '#e7f3fa' };
  background(cor.fundo);
  desenharGradeHip(tela, cor);
  if (hip.camadas.assintotas) {
    const { x0, y0 } = tela;
    const alcance = Math.max(Math.abs(x0), Math.abs(width - x0)) + 1;
    const inclinacao = hip.b / hip.a;
    drawingContext.setLineDash([6, 6]);
    stroke(cor.ass); strokeWeight(1.1);
    for (const sinal of [-1, 1]) line(x0 - alcance, y0 + sinal * alcance * inclinacao, x0 + alcance, y0 - sinal * alcance * inclinacao);
    drawingContext.setLineDash([]);
  }
  desenharRamosHip(tela, cor.curva);
  const px = g.P.x, py = g.P.y;
  if (hip.camadas.segmentos) {
    tracoHip(tela, g.c, 0, px, py, cor.foco1, 2);
    tracoHip(tela, -g.c, 0, px, py, cor.foco2, 2);
    if (hip.camadas.rotulos) {
      textoHip(tela, (g.c + px) / 2, py / 2, 'r₁', cor.foco1, 5, -7);
      textoHip(tela, (-g.c + px) / 2, py / 2, 'r₂', cor.foco2, 5, 15);
    }
  }
  if (hip.camadas.vertices) {
    marcaHip(tela, hip.a, 0, 'V₁', cor.tinta, 5, -11, 6);
    marcaHip(tela, -hip.a, 0, 'V₂', cor.tinta, -19, -11, 6);
    marcaHip(tela, 0, 0, 'O', cor.eixo, 5, 15, 4);
  }
  marcaHip(tela, g.c, 0, 'F₁', cor.foco1, 5, 17);
  marcaHip(tela, -g.c, 0, 'F₂', cor.foco2, -22, 17);
  marcaHip(tela, px, py, 'P', cor.p, 9, -9, 10);
}

function desenharGradeHip(tela, cor) {
  const { s, x0, y0 } = tela;
  if (hip.camadas.grade) {
    const bruto = 45 / s;
    const ordem = 10 ** Math.floor(Math.log10(bruto));
    const passo = [1, 2, 5, 10].map(n => n * ordem).find(n => n >= bruto);
    const px = passo * s;
    stroke(cor.grade); strokeWeight(1);
    for (let x = ((x0 % px) + px) % px; x < width; x += px) line(x, 0, x, height);
    for (let y = ((y0 % px) + px) % px; y < height; y += px) line(0, y, width, y);
    if (hip.camadas.rotulos) {
      noStroke(); fill(cor.tinta); textSize(11);
      const yMarca = Math.max(13, Math.min(height - 6, y0 + 16));
      const xMarca = Math.max(4, Math.min(width - 44, x0 + 5));
      const casas = Math.max(0, Math.ceil(-Math.log10(passo)));
      for (let i = Math.ceil(-x0 / px); x0 + i * px < width; i++) if (i) text(numHip(i * passo, casas), x0 + i * px + 3, yMarca);
      for (let i = Math.ceil((y0 - height) / px); y0 - i * px > 0; i++) if (i) text(numHip(i * passo, casas), xMarca, y0 - i * px - 4);
    }
  }
  stroke(cor.eixo); strokeWeight(1);
  line(0, y0, width, y0); line(x0, 0, x0, height);
}

function desenharRamosHip(tela, cor) {
  const { xy, s, y0 } = tela;
  const yMin = (y0 - height - 2) / s;
  const yMax = (y0 + 2) / s;
  noFill(); stroke(cor); strokeWeight(2.5);
  for (const sinal of [-1, 1]) {
    beginShape();
    for (let i = 0; i <= 400; i++) {
      const y = yMin + (yMax - yMin) * i / 400;
      vertex(...xy(sinal * hip.a * Math.hypot(1, y / hip.b), y));
    }
    endShape();
  }
}

function tracoHip(tela, x1, y1, x2, y2, cor, esp) {
  stroke(cor); strokeWeight(esp); line(...tela.xy(x1, y1), ...tela.xy(x2, y2));
}

function textoHip(tela, x, y, nome, cor, dx, dy) {
  const [sx, sy] = tela.xy(x, y);
  noStroke(); fill(cor); textSize(13); text(nome, sx + dx, sy + dy);
}

function marcaHip(tela, x, y, nome, cor, dx, dy, tamanho = 8) {
  noStroke(); fill(cor); circle(...tela.xy(x, y), tamanho);
  if (hip.camadas.rotulos) textoHip(tela, x, y, nome, cor, dx, dy);
}

function sliderHip(id, rotulo) {
  const [min, max, passo] = limitesHip[id];
  return `<div class="h-slider"><label for="h-${id}">${rotulo}</label><output id="h-${id}Val" for="h-${id}" aria-live="off"></output><input type="range" id="h-${id}" min="${min}" max="${max}" step="${passo}"></div>`;
}

function criarInterfaceHip() {
  const css = document.createElement('style');
  css.textContent = `
    :root{color-scheme:dark;background:#000000;color:#edf5f7;font-family:system-ui,sans-serif}
    body{margin:0} .h-main *{box-sizing:border-box}
    .h-main{max-width:1320px;margin:auto;padding:clamp(16px,3vw,42px)}
    .h-main h1,.h-main h2{margin:0;color:#f1f7f9}
    .h-main h1{font-family:Georgia,serif;font-size:clamp(2rem,4.6vw,3.6rem);line-height:1.04;font-weight:500;max-width:27ch}
    .h-main h2{font-size:1.12rem;margin-bottom:.75rem}
    .h-main p,.h-main li{color:#c1d4dc;line-height:1.55}
    .h-main header p{margin:1rem 0 1.5rem;max-width:70ch}
    .h-grade,.h-abaixo{display:grid;gap:15px;align-items:start}
    .h-grade{grid-template-columns:minmax(0,1fr) minmax(280px,330px)}
    .h-abaixo{grid-template-columns:1fr 1fr;margin-top:15px}
    .h-cartao{min-width:0;border:1px solid #38505d;background:#182833;border-radius:12px;padding:clamp(12px,2vw,19px)}
    #h-plano{overflow:hidden;border:1px solid #425a64;border-radius:8px}
    #h-plano canvas{display:block;touch-action:none;cursor:grab}
    #h-plano canvas:active{cursor:grabbing}
    .h-legenda,.h-linha{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin:.7rem 0 0}
    .h-legenda{font-size:.89rem;color:#d6e3e9}
    .h-legenda span::before{content:'';display:inline-block;width:.65rem;height:.65rem;margin-right:6px;border-radius:50%;background:var(--cor)}
    .h-main label,.h-main summary{font-size:.91rem}
    .h-main summary{cursor:pointer;margin:.85rem 0 .45rem}
    .h-main button,.h-main select,.h-main .h-download{min-height:40px;padding:7px 9px;color:#f2f8f9;background:#223c48;border:1px solid #50707e;border-radius:7px;font:inherit;font-size:.89rem;cursor:pointer}
    .h-main :is(button,.h-download):hover{background:#315364}
    .h-main .h-reproduzir{background:#4fcedc;border-color:#4fcedc;color:#102b27;font-weight:700}
    .h-main .h-reproduzir:hover{background:#87e3ec}
    .h-main .h-download{display:inline-flex;align-items:center;text-decoration:none}
    .h-main select{width:100%;margin-top:3px}
    .h-main :focus-visible{outline:2px solid #ffa86c;outline-offset:3px}
    .h-pares,.h-camadas{display:grid;grid-template-columns:1fr 1fr;gap:8px}
    .h-camadas label{display:flex;align-items:center;gap:6px;min-height:27px}
    .h-camadas input{margin:0;accent-color:#4fcedc}
    .h-slider{display:grid;grid-template-columns:1fr auto;gap:5px;margin:.7rem 0}
    .h-slider input{grid-column:1/-1;width:100%;margin:2px 0;accent-color:#4fcedc}
    .h-main output,.h-main dd{font-variant-numeric:tabular-nums}
    .h-destaque{background:#11232c;border:1px solid #416471;border-radius:9px;padding:11px;font:500 clamp(1.17rem,2vw,1.6rem) Georgia,serif;color:#edf9f5;margin:0 0 .65rem}
    .h-destaque output{color:#4fcedc}
    .h-main dl{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:7px 10px;margin:0}
    .h-main dt{color:#c1d4dc} .h-main dd{margin:0;text-align:right}
    .h-main a{color:#87e3ec}
    .h-main ol{padding-left:1.5rem}
    .h-modelo{margin-top:15px}
    @media(max-width:760px){.h-grade,.h-abaixo{grid-template-columns:1fr}}
  `;
  document.head.append(css);
  const main = document.createElement('main');
  main.className = 'h-main';
  const rotulos = { segmentos: 'Segmentos focais', assintotas: 'Assíntotas', vertices: 'Vértices e origem', grade: 'Grade', rotulos: 'Rótulos' };
  main.innerHTML = `
    <header>
      <h1>Hipérbole — diferença das distâncias aos focos</h1>
      <p>Mova P sobre a hipérbole e acompanhe como as duas distâncias variam enquanto o módulo da diferença permanece igual a 2a.</p>
    </header>
    <div class="h-grade">
      <section class="h-cartao"><h2>Plano cartesiano</h2><div id="h-plano"></div>
        <div class="h-legenda"><span style="--cor:#4fcedc">Hipérbole</span><span style="--cor:#bd97f3">F₁ e r₁</span><span style="--cor:#ffa86c">F₂ e r₂</span></div>
      </section>
      <section class="h-cartao"><h2>Controles</h2>
        <div class="h-pares">
          <label>Ramo de P<select id="h-ramo"><option value="1">Direito</option><option value="-1">Esquerdo</option></select></label>
          <label>Animar<select id="h-animar"><option value="t">Posição t₁</option><option value="a">Parâmetro a</option><option value="b">Parâmetro b</option></select></label>
        </div>
        ${sliderHip('t','Posição t₁')}
        <div class="h-linha"><button type="button" class="h-reproduzir" id="h-play">Reproduzir</button><button type="button" id="h-vertice">Ir ao vértice</button></div>
        ${sliderHip('velocidade','Velocidade da animação')}
        <div class="h-pares">${sliderHip('a','Semieixo a')}${sliderHip('b','Parâmetro b')}</div>
        <details open><summary>Camadas do gráfico</summary><div class="h-camadas">
          ${Object.entries(rotulos).map(([id, nome]) => `<label><input type="checkbox" id="h-${id}">${nome}</label>`).join('')}
        </div></details>
        <div class="h-linha"><button type="button" id="h-menos" aria-label="Reduzir zoom">−</button>
          <output id="h-zoom">100%</output><button type="button" id="h-mais" aria-label="Ampliar zoom">+</button>
          <button type="button" id="h-centro">Recentrar</button>
        </div>
        <div class="h-linha"><button type="button" id="h-reset">Restaurar valores</button>
          <button type="button" id="h-png">Exportar PNG</button><a class="h-download" id="h-download" download="sketch.js">Baixar sketch.js completo</a>
        </div>
      </section>
    </div>
    <div class="h-abaixo">
      <section class="h-cartao"><h2>Distâncias aos focos</h2>
        <div class="h-destaque">|r₂ − r₁| = <output id="h-absoluto" aria-live="off"></output> u</div>
        <dl><dt>r₁ = distância de P a F₁</dt><dd id="h-r1"></dd>
          <dt>r₂ = distância de P a F₂</dt><dd id="h-r2"></dd>
          <dt>Diferença com sinal r₂ − r₁</dt><dd id="h-assinada"></dd>
          <dt>Valor esperado 2a</dt><dd id="h-doisa"></dd>
          <dt>Verificação do Desmos (r₂ − r₁)/(2a)</dt><dd id="h-q"></dd></dl>
      </section>
      <section class="h-cartao"><h2>Parâmetros e posição</h2>
        <dl><dt>Coordenadas de P</dt><dd id="h-coordenadas"></dd><dt>Distância do centro a cada foco c</dt><dd id="h-c"></dd>
          <dt>Excentricidade e = c/a</dt><dd id="h-e"></dd><dt>Inclinação positiva b/a</dt><dd id="h-inclinacao"></dd></dl>
        <ol><li>Anime t₁ e acompanhe r₁, r₂ e o módulo da diferença.</li><li>Troque P de ramo e observe o sinal de r₂ − r₁.</li><li>Altere b com a fixo. Em seguida, altere a e compare o valor de 2a.</li></ol>
      </section>
    </div>
    <section class="h-cartao h-modelo"><h2>Por que a diferença é constante?</h2>
      <p>A equação cartesiana é x²/a² − y²/b² = 1. Os focos são F₁ = (c, 0) e F₂ = (−c, 0), com c = √(a² + b²). No ramo direito, P = (a cosh t₁, b senh t₁). No esquerdo, a primeira coordenada muda de sinal.</p>
      <p>No ramo direito, as distâncias se reduzem a r₁ = c cosh t₁ − a e r₂ = c cosh t₁ + a. Sua diferença é 2a. No esquerdo, r₁ e r₂ trocam de valor, e o módulo da diferença continua igual a 2a. As assíntotas são y = ±(b/a)x.</p>
      <p><a href="https://www.desmos.com/calculator/3aeb0ec63a" target="_blank" rel="noopener noreferrer">Ver construção original no Desmos</a></p>
    </section>`;
  document.body.append(main);
  for (const e of main.querySelectorAll('[id^="h-"]')) uiHip[e.id.slice(2)] = e;
}

function atualizarHip(g) {
  for (const [id, casas, sufixo] of [['t',4,''], ['velocidade',2,'×'], ['a',1,''], ['b',1,'']]) {
    uiHip[id].value = hip[id];
    const saida = numHip(hip[id], casas) + sufixo;
    uiHip[id + 'Val'].textContent = saida;
    uiHip[id].setAttribute('aria-valuetext', saida);
  }
  const leituras = {
    absoluto: numHip(Math.abs(g.diferenca)), r1: numHip(g.r1) + ' u', r2: numHip(g.r2) + ' u',
    assinada: numHip(g.diferenca) + ' u', doisa: numHip(2 * hip.a) + ' u',
    q: numHip(g.diferenca / (2 * hip.a), 2), coordenadas: `(${numHip(g.P.x, 3)}; ${numHip(g.P.y, 3)})`,
    c: numHip(g.c) + ' u', e: numHip(g.e), inclinacao: numHip(hip.b / hip.a)
  };
  for (const [id, valor] of Object.entries(leituras)) uiHip[id].textContent = valor;
  uiHip.ramo.value = hip.ramo;
  uiHip.animar.value = hip.animar;
  uiHip.play.textContent = hip.ativo ? 'Pausar' : 'Reproduzir';
  uiHip.zoom.textContent = Math.round(100 * hip.zoom) + '%';
  for (const [id, valor] of Object.entries(hip.camadas)) uiHip[id].checked = valor;
}

function pausaHip() {
  hip.ativo = false;
  hip.posicaoAnimada = null;
  noLoop();
}

function conectarHip() {
  uiHip.download.href = fonteHip || 'sketch.js';
  for (const id of ['a', 'b', 't', 'velocidade']) {
    uiHip[id].oninput = () => {
      if (id === hip.animar) pausaHip();
      hip[id] = uiHip[id].valueAsNumber;
      redraw();
    };
  }
  uiHip.ramo.onchange = () => { hip.ramo = Number(uiHip.ramo.value); redraw(); };
  uiHip.animar.onchange = () => { pausaHip(); hip.animar = uiHip.animar.value; hip.sentido = 1; redraw(); };
  uiHip.play.onclick = () => {
    if (hip.ativo) { pausaHip(); redraw(); }
    else {
      hip.ativo = true;
      hip.posicaoAnimada = hip[hip.animar];
      loop();
    }
  };
  uiHip.vertice.onclick = () => { pausaHip(); hip.t = 0; hip.sentido = 1; redraw(); };
  for (const id of Object.keys(hip.camadas)) {
    uiHip[id].onchange = () => { hip.camadas[id] = uiHip[id].checked; redraw(); };
  }
  const zoom = fator => { hip.zoom = Math.max(.5, Math.min(8, hip.zoom * fator)); redraw(); };
  uiHip.menos.onclick = () => zoom(.8);
  uiHip.mais.onclick = () => zoom(1.25);
  uiHip.centro.onclick = () => { Object.assign(hip, { dx: 0, dy: 0, zoom: 1 }); redraw(); };
  uiHip.reset.onclick = () => {
    pausaHip();
    Object.assign(hip, inicialHip, { camadas: { ...camadasHip }, dx: 0, dy: 0, zoom: 1, sentido: 1 });
    redraw();
  };
  uiHip.png.onclick = () => saveCanvas('hiperbole-distancias-aos-focos', 'png');
}
