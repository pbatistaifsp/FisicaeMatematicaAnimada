// T-Square Fractal. Arquivo único para o editor p5.js em modo global.
// Base geométrica e paleta adaptadas do sketch “T-Square fractal_1” de ppbr.
const tsFonte = typeof document === 'undefined' ? '' : document.currentScript?.src;
const tsRaiz = { largura: 600, altura: 380 };
const tsLimite = 3;
const tsFaixaEscala = { min: .4, max: .5, passo: .01 };
const tsInicial = { escala: tsFaixaEscala.min, contorno: .5, velocidade: 1, zoom: 1, dx: 0, dy: 0 };
const ts = { ...tsInicial, geracao: 0, ativo: false, tempo: 0, arrasto: null };
const tsUi = {};
let tsChave = '';
let tsTela;

function tsProfundidade(razao) {
  let largura = tsRaiz.largura, nivel = 0;
  while (largura > tsLimite) {
    largura *= razao;
    nivel++;
  }
  return nivel;
}

function tsPercorrer(razao, nivelMaximo, desenhar) {
  function visitar(x, y, largura, altura, nivel) {
    desenhar(x, y, largura, altura, nivel);
    if (nivel === nivelMaximo || largura <= tsLimite) return;
    const l = largura * razao, a = altura * razao;
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        visitar(x + sx * largura / 2, y + sy * altura / 2, l, a, nivel + 1);
      }
    }
  }
  visitar(0, 0, tsRaiz.largura, tsRaiz.altura, 0);
}

function tsAvancar(dt) {
  ts.tempo += dt * ts.velocidade;
  while (ts.tempo + 1e-12 >= 1 && ts.geracao < tsProfundidade(ts.escala)) {
    ts.tempo = Math.max(0, ts.tempo - 1);
    ts.geracao++;
  }
  if (ts.geracao === tsProfundidade(ts.escala)) ts.ativo = false;
}

function setup() {
  tsMontar();
  const cv = createCanvas(...tsTamanho());
  cv.parent(tsUi.plano);
  describe('Retângulo inicial no centro. Cada retângulo gera quatro cópias menores centradas nos seus vértices.');
  cv.elt.tabIndex = 0;
  cv.elt.setAttribute('aria-label', 'Plano do fractal. Use as setas para deslocar a vista.');
  cv.elt.addEventListener('keydown', e => {
    const passos = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] };
    if (!passos[e.key]) return;
    e.preventDefault();
    const [dx, dy] = passos[e.key];
    ts.dx += dx;
    ts.dy += dy;
    redraw();
  });
  cv.elt.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    cv.elt.setPointerCapture(e.pointerId);
    ts.arrasto = { id: e.pointerId, x: e.clientX - ts.dx, y: e.clientY - ts.dy };
  });
  cv.elt.addEventListener('pointermove', e => {
    if (ts.arrasto?.id !== e.pointerId) return;
    ts.dx = e.clientX - ts.arrasto.x;
    ts.dy = e.clientY - ts.arrasto.y;
    redraw();
  });
  cv.elt.addEventListener('lostpointercapture', () => { ts.arrasto = null; });
  tsTela = document.createElement('canvas');
  ts.geracao = tsProfundidade(ts.escala);
  tsConectar();
  tsAtualizar();
  noLoop();
}

function tsTamanho() {
  const largura = tsUi.plano.clientWidth;
  return [largura, Math.min(690, Math.max(320, Math.round(largura * .76)))];
}

function windowResized() {
  if (tsUi.plano) resizeCanvas(...tsTamanho());
}

function draw() {
  if (ts.ativo) {
    const nivel = ts.geracao;
    tsAvancar(Math.min(deltaTime / 1000, .15));
    if (ts.geracao !== nivel) tsAtualizar();
    if (!ts.ativo) noLoop();
  }
  const chave = [width, height, pixelDensity(), ts.escala, ts.contorno, ts.geracao, ts.zoom, ts.dx, ts.dy].join('|');
  if (chave === tsChave) return;
  tsChave = chave;
  tsDesenhar();
  drawingContext.drawImage(tsTela, 0, 0, width, height);
}

function tsDesenhar() {
  const densidade = pixelDensity();
  tsTela.width = Math.round(width * densidade);
  tsTela.height = Math.round(height * densidade);
  const ctx = tsTela.getContext('2d');
  ctx.setTransform(densidade, 0, 0, densidade, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, width, height);
  const ajuste = .92 * Math.min(width / (2 * tsRaiz.largura), height / (2 * tsRaiz.altura));
  const escala = ajuste * ts.zoom;
  const cx = width / 2 + ts.dx, cy = height / 2 + ts.dy;
  const limitar = n => Math.round(Math.max(0, Math.min(255, n)));
  ctx.lineWidth = ts.contorno;
  ctx.strokeStyle = '#0a0a0a';
  tsPercorrer(ts.escala, ts.geracao, (x, y, l, a) => {
    const w = l * escala, h = a * escala;
    const esquerda = cx + x * escala - w / 2, topo = cy + y * escala - h / 2;
    // Usa a posição do centro na vista inicial para conservar a gradação ao mover a câmera.
    const corX = width / 2 + x * ajuste;
    const alpha = 105 + 150 * corX / width;
    ctx.fillStyle = `rgba(${limitar(1.25 * alpha)},${limitar(505 - .5 * corX)},${limitar(425 - .5 * corX)},${.5 * alpha / 255})`;
    ctx.fillRect(esquerda, topo, w, h);
    if (ts.contorno > 0) ctx.strokeRect(esquerda, topo, w, h);
  });
}

function tsSlider(id, label, min, max, step) {
  return `<div class="ts-slider"><label for="ts-${id}">${label}</label><output id="ts-${id}Valor" for="ts-${id}" aria-live="off"></output><input id="ts-${id}" type="range" min="${min}" max="${max}" step="${step}"></div>`;
}

function tsMontar() {
  const estilo = document.createElement('style');
  estilo.textContent = `
    :root{color-scheme:dark;background:#111923;color:#eef5f7;font-family:system-ui,sans-serif}
    body{margin:0}
    .ts{max-width:1300px;margin:auto;padding:clamp(16px,3.3vw,42px)}
    .ts *{box-sizing:border-box}
    .ts :is(h1,h2){margin:0;color:#f5f8fc}
    .ts h1{font:500 clamp(2.3rem,6vw,4.4rem)/1.05 Georgia,serif}
    .ts h2{font-size:1.13rem;margin-bottom:.75rem}
    .ts p,.ts li{color:#ced8e4;line-height:1.55}
    .ts header p{max-width:68ch;margin:.9rem 0 1.4rem}
    .ts-layout,.ts-leituras{display:grid;gap:15px;align-items:start}
    .ts-layout{grid-template-columns:minmax(0,1fr) minmax(265px,330px)}
    .ts-leituras{grid-template-columns:1fr 1fr;margin-top:15px}
    .ts-card{min-width:0;background:#1b2937;border:1px solid #3c5166;border-radius:13px;padding:clamp(12px,1.8vw,19px)}
    #ts-plano{overflow:hidden;border:1px solid #455c6d;border-radius:8px;background:#000}
    #ts-plano canvas{display:block;touch-action:none;cursor:grab}
    #ts-plano canvas:active{cursor:grabbing}
    .ts p.ts-nota{margin-bottom:0;font-size:.92rem}
    .ts-linha{display:flex;flex-wrap:wrap;align-items:center;gap:7px 9px;margin:.65rem 0}
    .ts :is(button,.ts-download){min-height:40px;padding:6px 9px;background:#2a4056;border:1px solid #56708b;border-radius:7px;color:#f3f7fb;font:inherit;font-size:.9rem;cursor:pointer}
    .ts :is(button,.ts-download):hover{background:#355570}
    .ts .ts-play{background:#e6bc85;color:#252016;border-color:#e6bc85;font-weight:700}
    .ts .ts-play:hover{background:#f7d6a6}
    .ts button:disabled{cursor:default;opacity:.5}
    .ts .ts-download{display:inline-flex;align-items:center;text-decoration:none}
    .ts :focus-visible{outline:2px solid #ffd790;outline-offset:2px}
    #ts-plano canvas:focus-visible{outline-offset:-3px}
    .ts-slider{display:grid;grid-template-columns:1fr auto;gap:4px;margin:.75rem 0}
    .ts-slider input{grid-column:1/-1;width:100%;margin:2px 0;accent-color:#e6bc85}
    .ts label,.ts summary{font-size:.91rem}
    .ts summary{cursor:pointer;margin:.8rem 0 .45rem;font-weight:600}
    .ts dl{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:7px 10px;margin:0}
    .ts dt{color:#ced8e4}.ts dd{text-align:right;margin:0}
    .ts :is(dd,output){font-variant-numeric:tabular-nums}
    .ts a{color:#f6d9ae}
    @media(max-width:750px){.ts-layout,.ts-leituras{grid-template-columns:1fr}}
  `;
  document.head.append(estilo);
  const main = document.createElement('main');
  main.className = 'ts';
  main.innerHTML = `
    <header><h1>T-Square Fractal</h1><p>Veja quatro cópias menores nascerem nos vértices de cada retângulo. Avance por gerações para acompanhar a regra de recursão do sketch original.</p></header>
    <div class="ts-layout">
      <section class="ts-card"><h2>Construção</h2><div id="ts-plano"></div>
        <p class="ts-nota">Arraste para deslocar a vista ou use as setas com o plano em foco.</p>
      </section>
      <section class="ts-card"><h2>Controles</h2>
        ${tsSlider('escala','Fator de escala p',tsFaixaEscala.min,tsFaixaEscala.max,tsFaixaEscala.passo)}
        ${tsSlider('contorno','Espessura do contorno',0,.75,.05)}
        ${tsSlider('geracao','Geração visível',0,8,1)}
        <div class="ts-linha"><button id="ts-play" type="button" class="ts-play">Reproduzir</button>
          <button id="ts-inicio" type="button">Ir à geração 0</button>
          <button id="ts-passo" type="button">Próxima geração</button></div>
        ${tsSlider('velocidade','Velocidade da animação',.05,1,.05)}
        <details open><summary>Vista e exportação</summary>
          <div class="ts-linha"><button id="ts-menos" type="button" aria-label="Reduzir zoom">−</button>
            <output id="ts-zoom">100%</output><button id="ts-mais" type="button" aria-label="Ampliar zoom">+</button>
            <button id="ts-centro" type="button">Recentrar</button></div>
          <div class="ts-linha"><button id="ts-repor" type="button">Restaurar configuração inicial</button>
            <button id="ts-png" type="button">Exportar PNG</button><a id="ts-download" class="ts-download" download="sketch.js">Baixar sketch.js completo</a></div>
        </details>
      </section>
    </div>
    <div class="ts-leituras">
      <section class="ts-card"><h2>Contagem da recursão</h2>
        <dl><dt>Retângulos desta geração</dt><dd id="ts-nivel"></dd>
          <dt>Retângulos desenhados</dt><dd id="ts-total"></dd>
          <dt>Última geração para este fator</dt><dd id="ts-maximo"></dd>
          <dt>Dimensões nesta geração</dt><dd id="ts-dimensoes"></dd></dl>
        <p class="ts-nota">A contagem inclui cada retângulo desenhado, mesmo quando há sobreposição.</p>
      </section>
      <section class="ts-card"><h2>Como a construção cresce</h2>
        <p>O retângulo inicial mede 600 × 380 unidades do sketch. Cada filho tem as dimensões do pai multiplicadas por p. Um retângulo com largura de até 3 ainda é desenhado e encerra seu ramo.</p>
        <p>Compare p = 0,40 com p = 0,50. Na geração k há 4<sup>k</sup> retângulos. O fator de escala muda tanto o tamanho das cópias quanto a geração em que a recursão termina.</p>
        <p><a id="ts-origem" href="https://editor.p5js.org/ppbr/sketches/-yb-7LYli" target="_blank" rel="noopener noreferrer">Abrir T-Square fractal_1 no editor p5.js</a></p>
      </section>
    </div>`;
  document.body.append(main);
  for (const el of main.querySelectorAll('[id^="ts-"]')) tsUi[el.id.slice(3)] = el;
}

function tsAtualizar() {
  const maximo = tsProfundidade(ts.escala);
  const numero = (n, casas = 0) => n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
  tsUi.geracao.max = maximo;
  for (const [id, casas, unidade] of [['escala',2,''], ['contorno',2,' px'], ['geracao',0,''], ['velocidade',2,'×']]) {
    tsUi[id].value = ts[id];
    const valor = numero(ts[id], casas) + unidade;
    tsUi[id + 'Valor'].textContent = valor;
    tsUi[id].setAttribute('aria-valuetext', valor);
  }
  tsUi.nivel.textContent = numero(4 ** ts.geracao);
  tsUi.total.textContent = numero((4 ** (ts.geracao + 1) - 1) / 3);
  tsUi.maximo.textContent = maximo;
  const fator = ts.escala ** ts.geracao;
  tsUi.dimensoes.textContent = `${numero(tsRaiz.largura * fator, 2)} × ${numero(tsRaiz.altura * fator, 2)}`;
  tsUi.play.textContent = ts.ativo ? 'Pausar' : 'Reproduzir';
  tsUi.passo.disabled = ts.geracao === maximo;
  tsUi.zoom.textContent = Math.round(ts.zoom * 100) + '%';
}

function tsParar() { ts.ativo = false; noLoop(); }
function tsEditar(acao) { acao(); tsAtualizar(); redraw(); }

function tsConectar() {
  tsUi.download.href = tsFonte || 'sketch.js';
  tsUi.escala.oninput = () => tsEditar(() => {
    tsParar();
    const completo = ts.geracao === tsProfundidade(ts.escala);
    ts.escala = tsUi.escala.valueAsNumber;
    const maximo = tsProfundidade(ts.escala);
    ts.geracao = completo ? maximo : Math.min(ts.geracao, maximo);
    ts.tempo = 0;
  });
  for (const id of ['contorno','velocidade']) {
    tsUi[id].oninput = () => tsEditar(() => { ts[id] = tsUi[id].valueAsNumber; });
  }
  tsUi.geracao.oninput = () => tsEditar(() => {
    tsParar(); ts.geracao = tsUi.geracao.valueAsNumber; ts.tempo = 0;
  });
  tsUi.play.onclick = () => {
    if (ts.ativo) tsParar();
    else {
      if (ts.geracao === tsProfundidade(ts.escala)) { ts.geracao = 0; ts.tempo = 0; }
      ts.ativo = true;
      loop();
    }
    tsAtualizar(); redraw();
  };
  tsUi.inicio.onclick = () => tsEditar(() => { tsParar(); ts.geracao = 0; ts.tempo = 0; });
  tsUi.passo.onclick = () => tsEditar(() => {
    tsParar(); ts.geracao = Math.min(ts.geracao + 1, tsProfundidade(ts.escala)); ts.tempo = 0;
  });
  tsUi.menos.onclick = () => tsEditar(() => { ts.zoom = Math.max(.4, ts.zoom * .8); });
  tsUi.mais.onclick = () => tsEditar(() => { ts.zoom = Math.min(8, ts.zoom * 1.25); });
  tsUi.centro.onclick = () => tsEditar(() => Object.assign(ts, { zoom: 1, dx: 0, dy: 0 }));
  tsUi.repor.onclick = () => tsEditar(() => {
    tsParar(); Object.assign(ts, tsInicial, { geracao: tsProfundidade(tsInicial.escala), tempo: 0 });
  });
  tsUi.png.onclick = () => saveCanvas('t-square-fractal', 'png');
}
