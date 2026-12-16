// Queda Livre dos corpos — Galileu e Da Vinci
// Faça uma cópia deste arquivo em sketch.js no editor p5.js.
// Fonte do modelo: QuedaLivre_GalileoeDaVinci.ggb.

// 1. Parâmetros e modelo matemático
const QL = Object.freeze({ altura: 210, alturaMin: 0, alturaMax: 210,
  tempoMax: 6, ultimaMarca: 7, passoTempo: 0.01, passoAltura: 1, velocidadeInicial: 0.75, d: 5 });

const modelosQueda = [
  { nome: 'Galileu', x: 50, fator: t => t * t, taxa: t => 2 * t },
  { nome: 'Da Vinci', x: 150, fator: t => t * (t + 1) / 2, taxa: t => t + 0.5 },
];

function calcularQueda(modelo, tempo, altura) {
  const distancia = QL.d * modelo.fator(tempo);
  return { distancia, y: altura - distancia, velocidade: -QL.d * modelo.taxa(tempo) };
}

function marcasQueda(modelo, altura) {
  return Array.from({ length: QL.ultimaMarca + 1 }, (_, n) => ({
    n, ...calcularQueda(modelo, n, altura), legenda: n === 0 ? '0' : modelo.fator(n) + 'd',
  }));
}

// 2. Estado e câmera. O enquadramento não altera as equações.
const tituloQueda = 'Queda Livre dos corpos — Galileu e Da Vinci';
const enderecoSketch = document.currentScript?.src;
const estadoQueda = {
  altura: QL.altura, tempo: 0, velocidade: QL.velocidadeInicial, tocando: false,
  tema: 'geogebra', marcas: true, segmentos: true, grade: false, zoom: 1, dx: 0, dy: 0,
};
const coresMarcas = ['#6557d2', '#b91c33', '#a33e00', '#26713d', '#165aab', '#6341ac', '#525a67', '#323942'];
const coresMarcasEscuras = ['#c9baff', '#ff899a', '#ffae73', '#8bd6a4', '#8cc8ff', '#c4a8ff', '#c6cedb', '#edf2fa'];
const vistaQueda = { minY: -49, maxY: QL.altura + 14 };
const temasQueda = {
  geogebra: { fundo: '#fcfdff', texto: '#182941', grade: '#cdd7e3', segmento: '#576577', ponto: '#078858', borda: '#004e35', marcas: coresMarcas },
  escuro: { fundo: '#000000', texto: '#ebf0fa', grade: '#303c4b', segmento: '#98a6ba', ponto: '#57eba6', borda: '#146644', marcas: coresMarcasEscuras },
};
const numeroQueda = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
let qlUI, qlCanvas, qlArraste, qlUltimoInstante;

function setup() {
  construirInterfaceQueda();
  pixelDensity(Math.min(2, window.devicePixelRatio || 1));
  qlCanvas = createCanvas(1, 1);
  qlCanvas.parent(qlUI.visual);
  describe('Comparação vertical entre Galileu e Da Vinci. Os valores numéricos estão na tabela abaixo.');
  redimensionarQueda();
  new ResizeObserver(redimensionarQueda).observe(qlUI.visual);
  configurarArrasteQueda();
  noLoop();
  atualizarQueda();
}

function redimensionarQueda() {
  const largura = Math.max(1, qlUI.visual.clientWidth);
  const altura = Math.round(Math.min(620, Math.max(420, largura * 0.73)));
  if (largura === width && altura === height) return;
  resizeCanvas(largura, altura, true);
  redraw();
}

function transformarQueda(x, y) {
  const { minY, maxY } = vistaQueda;
  const px = width * (0.06 + 0.88 * x / 200);
  const py = 57 + (maxY - y) * (height - 76) / (maxY - minY);
  const { zoom, dx, dy } = estadoQueda;
  return [width / 2 + (px - width / 2) * zoom + dx, height / 2 + (py - height / 2) * zoom + dy];
}

// 3. Animação pelo tempo decorrido e desenho das duas colunas.
function draw() {
  if (estadoQueda.tocando) {
    const agora = performance.now();
    const dt = (agora - qlUltimoInstante) / 1000;
    qlUltimoInstante = agora;
    estadoQueda.tempo = Math.min(QL.tempoMax, estadoQueda.tempo + dt * estadoQueda.velocidade);
    if (estadoQueda.tempo >= QL.tempoMax) {
      estadoQueda.tocando = false;
      noLoop();
    }
    sincronizarQueda();
  }
  const tema = temasQueda[estadoQueda.tema];
  background(tema.fundo);
  if (estadoQueda.grade) desenharGradeQueda(tema);
  for (const modelo of modelosQueda) desenharModeloQueda(modelo, tema);
}

function desenharGradeQueda(tema) {
  stroke(tema.grade);
  strokeWeight(1);
  const passo = 25;
  const { zoom } = estadoQueda;
  const origem = transformarQueda(0, 0)[1];
  const escala = zoom * (height - 76) / (vistaQueda.maxY - vistaQueda.minY);
  const primeira = Math.ceil((origem - height) / (passo * escala)) * passo;
  const ultima = Math.floor(origem / (passo * escala)) * passo;
  for (let y = primeira; y <= ultima; y += passo) {
    const py = transformarQueda(0, y)[1];
    line(0, py, width, py);
    push();
    noStroke();
    fill(tema.texto);
    textSize(11);
    textAlign(LEFT, BOTTOM);
    text(y, 6, py - 2);
    pop();
  }
}

function desenharModeloQueda(modelo, tema) {
  const { x, nome } = modelo;
  const { altura, tempo, segmentos, marcas } = estadoQueda;
  const [px, py] = transformarQueda(x, calcularQueda(modelo, tempo, altura).y);
  const topo = transformarQueda(x, altura)[1];
  noStroke();
  fill(tema.texto);
  textStyle(BOLD);
  textSize(width < 420 ? 14 : 17);
  textAlign(CENTER, CENTER);
  const titulo = transformarQueda(x, altura + 26);
  text(nome, ...titulo);
  textStyle(NORMAL);
  if (segmentos) {
    drawingContext.setLineDash([5, 5]);
    stroke(tema.segmento);
    strokeWeight(1.6);
    line(px, topo, px, py);
    drawingContext.setLineDash([]);
  }
  if (marcas) {
    for (const marca of marcasQueda(modelo, altura)) {
      const [esquerda, y] = transformarQueda(x - 25, marca.y);
      const [direita] = transformarQueda(x + 25, marca.y);
      const cor = tema.marcas[marca.n];
      stroke(cor);
      strokeWeight(2);
      line(esquerda, y, direita, y);
      if (marca.n === 0) continue;
      noStroke();
      fill(cor);
      textAlign(LEFT, CENTER);
      textSize(12);
      text(marca.legenda, direita + 5, y);
    }
  }
  stroke(tema.borda);
  strokeWeight(2);
  fill(tema.ponto);
  circle(px, py, 15);
}

function atualizarQueda() {
  sincronizarQueda();
  if (!estadoQueda.tocando) redraw();
}

function sincronizarQueda() {
  const { altura, tempo, velocidade, tocando, zoom } = estadoQueda;
  qlUI.tempo.value = tempo;
  qlUI.altura.value = altura;
  qlUI.velocidade.value = velocidade;
  qlUI.tempoValor.textContent = numeroQueda.format(tempo) + ' s';
  qlUI.alturaValor.textContent = altura + ' u';
  qlUI.velocidadeValor.textContent = numeroQueda.format(velocidade) + '×';
  qlUI.play.textContent = tocando ? 'Pausar' : 'Reproduzir';
  qlUI.zoom.textContent = Math.round(zoom * 100) + '%';
  for (const [index, modelo] of modelosQueda.entries()) {
    const resultado = calcularQueda(modelo, tempo, altura);
    qlUI.resultados[index].forEach((cell, i) => {
      cell.textContent = numeroQueda.format([resultado.y, resultado.distancia, resultado.velocidade][i]);
    });
  }
}

function pausarQueda() {
  estadoQueda.tocando = false;
  noLoop();
}

function alternarQueda() {
  if (estadoQueda.tocando) {
    pausarQueda();
  } else {
    if (estadoQueda.tempo >= QL.tempoMax) estadoQueda.tempo = 0;
    estadoQueda.tocando = true;
    qlUltimoInstante = performance.now();
    loop();
  }
  atualizarQueda();
}

function configurarArrasteQueda() {
  const canvas = qlCanvas.elt;
  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    qlArraste = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (qlArraste?.id !== event.pointerId) return;
    estadoQueda.dx += event.clientX - qlArraste.x;
    estadoQueda.dy += event.clientY - qlArraste.y;
    qlArraste.x = event.clientX;
    qlArraste.y = event.clientY;
    atualizarQueda();
  });
  canvas.addEventListener('lostpointercapture', () => { qlArraste = null; });
}

// 4. Interface, leituras e atividades. O CSS integra o próprio sketch.
function construirInterfaceQueda() {
  document.title = tituloQueda;
  document.documentElement.lang = 'pt-BR';
  const style = document.createElement('style');
  style.textContent = estiloQueda;
  document.head.append(style);
  const app = document.createElement('main');
  app.className = 'ql-app';
  app.innerHTML = `
    <header class="ql-header">
      <h1>${tituloQueda}</h1>
      <p>Compare dois modelos de queda com o mesmo relógio e observe como as distâncias crescem a cada segundo.</p>
    </header>
    <div class="ql-layout">
      <section class="ql-panel ql-view" aria-labelledby="ql-view-title">
        <div class="ql-panel-head"><h2 id="ql-view-title">Comparação da queda</h2><span>Tempo sincronizado</span></div>
        <div id="ql-vis"></div>
      </section>
      <aside class="ql-controls" aria-label="Controles da simulação">
        <fieldset class="ql-panel">
          <legend>Movimento</legend>
          <label for="ql-time">Tempo t <output id="ql-time-value" for="ql-time"></output></label>
          <input id="ql-time" type="range" min="0" max="${QL.tempoMax}" step="${QL.passoTempo}">
          <label for="ql-height">Altura inicial h <output id="ql-height-value" for="ql-height"></output></label>
          <input id="ql-height" type="range" min="${QL.alturaMin}" max="${QL.alturaMax}" step="${QL.passoAltura}">
          <label for="ql-speed">Velocidade de reprodução <output id="ql-speed-value" for="ql-speed"></output></label>
          <input id="ql-speed" type="range" min="0.25" max="2" step="0.25">
          <div class="ql-actions"><button id="ql-play" class="ql-primary" type="button">Reproduzir</button><button id="ql-restart" type="button">Reiniciar</button></div>
        </fieldset>
        <fieldset class="ql-panel">
          <legend>Visualização</legend>
          <label for="ql-theme">Fundo</label>
          <select id="ql-theme"><option value="geogebra">Janela do GeoGebra</option><option value="escuro">Fundo Preto</option></select>
          <div class="ql-layers">
            <label><input id="ql-marks" type="checkbox" checked> Marcas de distância</label>
            <label><input id="ql-segments" type="checkbox" checked> Segmentos de queda</label>
            <label><input id="ql-grid" type="checkbox"> Grade de altura</label>
          </div>
          <div class="ql-actions"><button id="ql-minus" type="button" aria-label="Reduzir zoom">−</button><output id="ql-zoom"></output><button id="ql-plus" type="button" aria-label="Aumentar zoom">+</button><button id="ql-center" type="button">Centralizar</button></div>
          <p class="ql-hint">Arraste a visualização para deslocá-la.</p>
        </fieldset>
        <div class="ql-actions ql-export">
          <button id="ql-png" type="button">Exportar PNG</button>
          <button id="ql-reset" type="button">Restaurar configuração</button>
          <a id="ql-download" class="ql-button" download="sketch.js">Baixar sketch.js completo</a>
        </div>
      </aside>
    </div>
    <section class="ql-panel ql-readings" aria-labelledby="ql-read-title">
      <h2 id="ql-read-title">Leituras da simulação</h2>
      <table>
        <thead><tr><th scope="col">Modelo</th><th scope="col">Posição (u)</th><th scope="col">Distância (u)</th><th scope="col">Velocidade vertical (u/s)</th></tr></thead>
        <tbody><tr><th scope="row">Galileu</th><td id="ql-g-y"></td><td id="ql-g-d"></td><td id="ql-g-v"></td></tr>
        <tr><th scope="row">Da Vinci</th><td id="ql-d-y"></td><td id="ql-d-d"></td><td id="ql-d-v"></td></tr></tbody>
      </table>
      <p><strong>u</strong> é a unidade de distância da construção. A marca elementar vale <strong>d = 5 u</strong>. Posições negativas são exibidas quando a equação cruza y = 0.</p>
    </section>
    <div class="ql-details">
      <section class="ql-panel">
        <h2>As duas leis de queda</h2>
        <p>Na coluna <strong>Galileu</strong>, y = h − 5t². Na coluna <strong>Da Vinci</strong>, y = h − 5t(t + 1)/2. Os nomes identificam as duas expressões do arquivo GeoGebra.</p>
        <p>Para tempos inteiros n, as distâncias acumuladas são n²d e n(n + 1)d/2. A sétima marca é uma referência além do intervalo de animação. Sua legenda na coluna de Galileu é 49d, conforme 7².</p>
        <p>A segunda expressão interpola continuamente os números triangulares. A velocidade da tabela é a derivada dessa expressão contínua. Se 1 u = 1 m, a primeira lei descreve a queda a partir do repouso com g = 10 m/s².</p>
      </section>
      <section class="ql-panel">
        <h2>Experimente</h2>
        <ol>
          <li>Ajuste t para 1, 2, 3 e 4 s. Compare a distância percorrida <em>em cada segundo</em> nos dois modelos.</li>
          <li>Em t = 6 s e h = 210 u, confira as posições de 30 u e 105 u. Altere h e observe o que acontece com as posições e as distâncias.</li>
          <li>Compare as velocidades no instante inicial. Use a grade para localizar um instante em que um dos modelos tem posição negativa.</li>
        </ol>
      </section>
    </div>`;
  document.body.append(app);

  const el = id => app.querySelector('#ql-' + id);
  qlUI = {
    visual: el('vis'), tempo: el('time'), altura: el('height'), velocidade: el('speed'),
    tempoValor: el('time-value'), alturaValor: el('height-value'), velocidadeValor: el('speed-value'),
    play: el('play'), zoom: el('zoom'),
    resultados: ['g','d'].map(prefixo => ['y','d','v'].map(campo => el(prefixo + '-' + campo))),
  };
  for (const campo of ['tempo', 'altura', 'velocidade']) {
    qlUI[campo].addEventListener('input', event => {
      if (campo === 'tempo') pausarQueda();
      estadoQueda[campo] = Number(event.target.value);
      atualizarQueda();
    });
  }
  el('play').addEventListener('click', alternarQueda);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && estadoQueda.tocando) {
      pausarQueda();
      sincronizarQueda();
    }
  });
  el('restart').addEventListener('click', () => {
    pausarQueda();
    estadoQueda.tempo = 0;
    atualizarQueda();
  });
  el('theme').addEventListener('change', event => {
    estadoQueda.tema = event.target.value;
    atualizarQueda();
  });
  for (const [id,campo] of [['marks','marcas'], ['segments','segmentos'], ['grid','grade']]) {
    el(id).addEventListener('change', event => {
      estadoQueda[campo] = event.target.checked;
      atualizarQueda();
    });
  }
  for (const [id,fator] of [['minus',1 / 1.2], ['plus',1.2]]) {
    el(id).addEventListener('click', () => {
      estadoQueda.zoom = Math.max(0.4, Math.min(3, estadoQueda.zoom * fator));
      atualizarQueda();
    });
  }
  el('center').addEventListener('click', () => {
    Object.assign(estadoQueda, { zoom: 1, dx: 0, dy: 0 });
    atualizarQueda();
  });
  el('reset').addEventListener('click', () => {
    pausarQueda();
    Object.assign(estadoQueda, { altura: QL.altura, tempo: 0, velocidade: QL.velocidadeInicial,
      tema: 'geogebra', marcas: true, segmentos: true, grade: false, zoom: 1, dx: 0, dy: 0 });
    el('theme').value = estadoQueda.tema;
    el('marks').checked = estadoQueda.marcas;
    el('segments').checked = estadoQueda.segmentos;
    el('grid').checked = estadoQueda.grade;
    atualizarQueda();
  });
  el('png').addEventListener('click', () => saveCanvas(qlCanvas, 'Queda_Livre_Galileu_Da_Vinci', 'png'));
  const download = el('download');
  if (enderecoSketch) download.href = enderecoSketch;
  else download.hidden = true;
}

const estiloQueda = `
  * { box-sizing: border-box; }
  html { color-scheme: dark; }
  body { margin: 0; background: #0c1118; color: #edf2f8; font: 16px/1.55 system-ui, sans-serif; }
  .ql-app { max-width: 1360px; padding: clamp(16px, 4vw, 48px); margin: auto; }
  .ql-header { padding-bottom: 24px; }
  .ql-header h1 { max-width: 24ch; margin: 0; font: 500 clamp(2rem, 5vw, 3.6rem)/1.04 Georgia, serif; letter-spacing: -0.035em; }
  .ql-header p, .ql-hint, .ql-panel-head span { color: #adbdcf; }
  .ql-header p { margin: 12px 0 0; }
  .ql-layout { display: grid; grid-template-columns: minmax(0, 1fr) minmax(285px, 350px); gap: 18px; align-items: start; }
  .ql-panel { background: #141c28; border: 1px solid #334357; border-radius: 12px; min-width: 0; padding: 16px; }
  .ql-panel-head { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 6px 16px; align-items: baseline; padding: 0 0 12px; }
  .ql-panel h2 { margin: 0; font-size: 1.2rem; }
  .ql-panel-head span, .ql-hint { font-size: .875rem; }
  #ql-vis { width: 100%; overflow: hidden; border-radius: 8px; }
  #ql-vis canvas { display: block; cursor: grab; touch-action: none; }
  #ql-vis canvas:active { cursor: grabbing; }
  .ql-controls { display: grid; gap: 12px; }
  .ql-controls fieldset { margin: 0; }
  .ql-controls legend { padding: 0 6px; font-weight: 700; }
  .ql-controls label { display: flex; align-items: center; flex-wrap: wrap; justify-content: space-between; gap: 4px; font-size: .94rem; }
  .ql-controls input[type=range] { width: 100%; display: block; margin: 5px 0 14px; }
  .ql-controls input { accent-color: #a4dfc3; }
  .ql-controls select { width: 100%; margin-top: 6px; }
  .ql-layers { display: grid; margin: 12px 0; gap: 5px; }
  .ql-layers label { justify-content: flex-start; gap: 7px; }
  output { color: #a4dfc3; font-variant-numeric: tabular-nums; }
  .ql-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
  .ql-app button, .ql-app select, .ql-button { min-height: 40px; border-radius: 7px; border: 1px solid #51667c; background: #1e2b3b; color: #edf2f8; padding: 7px 12px; font: inherit; }
  .ql-app button, .ql-button { cursor: pointer; font-weight: 600; }
  .ql-button { text-decoration: none; }
  .ql-app .ql-primary { background: #a4dfc3; border-color: #a4dfc3; color: #0e251e; }
  .ql-app button:hover, .ql-button:hover { filter: brightness(1.13); }
  .ql-app :focus-visible { outline: 3px solid #ffc785; outline-offset: 2px; }
  .ql-hint { margin: 8px 0 0; }
  .ql-readings, .ql-details { margin-top: 18px; }
  .ql-readings table { width: 100%; margin-top: 8px; border-collapse: collapse; text-align: right; font-variant-numeric: tabular-nums; }
  .ql-readings th, .ql-readings td { padding: 8px 6px; border-bottom: 1px solid #334357; }
  .ql-readings th:first-child { text-align: left; }
  .ql-readings p, .ql-panel p:last-child, .ql-panel ol:last-child { margin-bottom: 0; }
  .ql-details { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 18px; }
  .ql-details li + li { margin-top: 8px; }
  @media (max-width: 795px) {
    .ql-layout, .ql-details { grid-template-columns: 1fr; }
    .ql-readings table { font-size: .875rem; }
  }
`;
