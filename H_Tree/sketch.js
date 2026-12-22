// H-Tree Fractal. Arquivo único para o editor p5.js em modo global.
// Adaptação do sketch “H-Tree_3” de ppbr.
const htFonte = typeof document === 'undefined' ? '' : document.currentScript?.src;
const htInicial = { limite: 75, velocidade: 1, zoom: 1, dx: 0, dy: 0 };
const ht = { ...htInicial, geracao: -1, ativo: false, tempo: 0, arrasto: null };
const htUi = {};
let htChave = '';
let htTela;

function htProfundidade(comprimento, limite) {
  let nivel = -1;
  while (comprimento > limite) {
    comprimento /= 2;
    nivel++;
  }
  return nivel;
}

function htMaximo() {
  return htProfundidade(.4 * width, ht.limite);
}

function htPercorrer(comprimento, limite, nivelMaximo, desenhar) {
  function visitar(x, y, l, nivel) {
    if (l <= limite || nivel > nivelMaximo) return;
    desenhar(x, y, l, nivel);
    const meio = l / 2;
    visitar(x - meio, y - meio, meio, nivel + 1);
    visitar(x + meio, y - meio, meio, nivel + 1);
    visitar(x - meio, y + meio, meio, nivel + 1);
    visitar(x + meio, y + meio, meio, nivel + 1);
  }
  visitar(0, 0, comprimento, 0);
}

function htSegmentos(x, y, l) {
  const meio = l / 2;
  return [
    [x - meio, y, x + meio, y],
    [x - meio, y - meio, x - meio, y + meio],
    [x + meio, y - meio, x + meio, y + meio]
  ];
}

function htAvancar(dt) {
  ht.tempo += dt * ht.velocidade;
  while (ht.tempo + 1e-12 >= 1 && ht.geracao < htMaximo()) {
    ht.tempo = Math.max(0, ht.tempo - 1);
    ht.geracao++;
  }
  if (ht.geracao === htMaximo()) ht.ativo = false;
}

function setup() {
  htMontar();
  const cv = createCanvas(...htTamanho());
  cv.parent(htUi.plano);
  describe('Uma árvore em H. Cada célula tem três segmentos e origina quatro células de metade do tamanho nas pontas.');
  cv.elt.tabIndex = 0;
  cv.elt.setAttribute('aria-label', 'Plano do fractal. Use as setas para deslocar a vista.');
  cv.elt.addEventListener('keydown', e => {
    const passos = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] };
    if (!passos[e.key]) return;
    e.preventDefault();
    const [dx, dy] = passos[e.key];
    ht.dx += dx;
    ht.dy += dy;
    redraw();
  });
  cv.elt.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    cv.elt.setPointerCapture(e.pointerId);
    ht.arrasto = { id: e.pointerId, x: e.clientX - ht.dx, y: e.clientY - ht.dy };
  });
  cv.elt.addEventListener('pointermove', e => {
    if (ht.arrasto?.id !== e.pointerId) return;
    ht.dx = e.clientX - ht.arrasto.x;
    ht.dy = e.clientY - ht.arrasto.y;
    redraw();
  });
  cv.elt.addEventListener('lostpointercapture', () => { ht.arrasto = null; });
  htTela = document.createElement('canvas');
  ht.geracao = htMaximo();
  htConectar();
  htAtualizar();
  noLoop();
}

function htTamanho() {
  const largura = htUi.plano.clientWidth;
  return [largura, Math.max(285, Math.round(largura * .84))];
}

function windowResized() {
  if (!htUi.plano) return;
  const completo = ht.geracao === htMaximo();
  resizeCanvas(...htTamanho(), true);
  const maximo = htMaximo();
  if (completo || ht.geracao < 0) ht.geracao = maximo;
  else ht.geracao = Math.min(ht.geracao, maximo);
  if (ht.geracao === maximo) htParar();
  htAtualizar();
  redraw();
}

function draw() {
  if (ht.ativo) {
    const nivel = ht.geracao;
    htAvancar(Math.min(deltaTime / 1000, .15));
    if (ht.geracao !== nivel) htAtualizar();
    if (!ht.ativo) noLoop();
  }
  const chave = [width, height, pixelDensity(), ht.limite, ht.geracao, ht.zoom, ht.dx, ht.dy].join('|');
  if (chave === htChave) return;
  htChave = chave;
  htDesenhar();
  drawingContext.drawImage(htTela, 0, 0, width, height);
}

function htDesenhar() {
  const densidade = pixelDensity();
  htTela.width = Math.round(width * densidade);
  htTela.height = Math.round(height * densidade);
  const ctx = htTela.getContext('2d');
  ctx.setTransform(densidade, 0, 0, densidade, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, width, height);
  const cx = width / 2 + ht.dx, cy = height / 2 + ht.dy;
  const limitar = n => Math.round(Math.max(0, Math.min(255, n)));
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  htPercorrer(.4 * width, ht.limite, ht.geracao, (x, y, l) => {
    // A cor acompanha a posição na vista inicial, antes de zoom ou deslocamento.
    const corX = width / 2 + x;
    const alpha = 105 + 150 * corX / width;
    ctx.strokeStyle = `rgba(${limitar(.75 * alpha)},${limitar(505 - .5 * corX)},${limitar(425 - .5 * corX)},${Math.min(1, 1.5 * alpha / 255)})`;
    for (const [x1,y1,x2,y2] of htSegmentos(x,y,l)) {
      ctx.beginPath();
      ctx.moveTo(cx + ht.zoom * x1, cy + ht.zoom * y1);
      ctx.lineTo(cx + ht.zoom * x2, cy + ht.zoom * y2);
      ctx.stroke();
    }
  });
}

function htSlider(id, label, min, max, step) {
  return `<div class="ht-slider"><label for="ht-${id}">${label}</label><output id="ht-${id}Valor" for="ht-${id}" aria-live="off"></output><input id="ht-${id}" type="range" min="${min}" max="${max}" step="${step}"></div>`;
}

function htMontar() {
  const estilo = document.createElement('style');
  estilo.textContent = `
    :root{color-scheme:dark;background:#111923;color:#eef5f7;font-family:system-ui,sans-serif}
    body{margin:0}
    .ht{max-width:1300px;margin:auto;padding:clamp(16px,3.3vw,42px)}
    .ht *{box-sizing:border-box}
    .ht :is(h1,h2){margin:0;color:#f5f8fc}
    .ht h1{font:500 clamp(2.3rem,6vw,4.4rem)/1.05 Georgia,serif}
    .ht h2{font-size:1.13rem;margin-bottom:.75rem}
    .ht p,.ht li{color:#ced8e4;line-height:1.55}
    .ht header p{max-width:68ch;margin:.9rem 0 1.4rem}
    .ht-layout,.ht-leituras{display:grid;gap:15px;align-items:start}
    .ht-layout{grid-template-columns:minmax(0,1fr) minmax(265px,330px)}
    .ht-leituras{grid-template-columns:1fr 1fr;margin-top:15px}
    .ht-card{min-width:0;background:#1b2937;border:1px solid #3c5166;border-radius:13px;padding:clamp(12px,1.8vw,19px)}
    #ht-plano{overflow:hidden;border:1px solid #455c6d;border-radius:8px;background:#000}
    #ht-plano canvas{display:block;touch-action:none;cursor:grab}
    #ht-plano canvas:active{cursor:grabbing}
    .ht p.ht-nota{margin-bottom:0;font-size:.92rem}
    .ht-linha{display:flex;flex-wrap:wrap;align-items:center;gap:7px 9px;margin:.65rem 0}
    .ht :is(button,.ht-download){min-height:40px;padding:6px 9px;background:#2a4056;border:1px solid #56708b;border-radius:7px;color:#f3f7fb;font:inherit;font-size:.9rem;cursor:pointer}
    .ht :is(button,.ht-download):hover{background:#355570}
    .ht .ht-play{background:#e6bc85;color:#252016;border-color:#e6bc85;font-weight:700}
    .ht .ht-play:hover{background:#f7d6a6}
    .ht button:disabled{cursor:default;opacity:.5}
    .ht .ht-download{display:inline-flex;align-items:center;text-decoration:none}
    .ht :focus-visible{outline:2px solid #ffd790;outline-offset:2px}
    #ht-plano canvas:focus-visible{outline-offset:-3px}
    .ht-slider{display:grid;grid-template-columns:1fr auto;gap:4px;margin:.75rem 0}
    .ht-slider input{grid-column:1/-1;width:100%;margin:2px 0;accent-color:#e6bc85}
    .ht label,.ht summary{font-size:.91rem}
    .ht summary{cursor:pointer;margin:.8rem 0 .45rem;font-weight:600}
    .ht dl{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:7px 10px;margin:0}
    .ht dt{color:#ced8e4}.ht dd{text-align:right;margin:0}
    .ht :is(dd,output){font-variant-numeric:tabular-nums}
    .ht a{color:#f6d9ae}
    @media(max-width:750px){.ht-layout,.ht-leituras{grid-template-columns:1fr}}
  `;
  document.head.append(estilo);
  const main = document.createElement('main');
  main.className = 'ht';
  main.innerHTML = `
    <header><h1>H-Tree Fractal</h1><p>Veja quatro células menores nascerem nas pontas de cada H. Avance geração a geração para acompanhar a recursão.</p></header>
    <div class="ht-layout">
      <section class="ht-card"><h2>Construção</h2><div id="ht-plano"></div>
        <p class="ht-nota">Arraste para deslocar a vista ou use as setas com o plano em foco.</p>
      </section>
      <section class="ht-card"><h2>Controles</h2>
        ${htSlider('limite','Limiar de comprimento',5,75,5)}
        ${htSlider('geracao','Geração visível',0,8,1)}
        <div class="ht-linha"><button id="ht-play" type="button" class="ht-play">Reproduzir</button>
          <button id="ht-inicio" type="button">Ir à geração 0</button>
          <button id="ht-passo" type="button">Próxima geração</button></div>
        ${htSlider('velocidade','Velocidade da animação',.05,1,.05)}
        <details open><summary>Vista e exportação</summary>
          <div class="ht-linha"><button id="ht-menos" type="button" aria-label="Reduzir zoom">−</button>
            <output id="ht-zoom">100%</output><button id="ht-mais" type="button" aria-label="Ampliar zoom">+</button>
            <button id="ht-centro" type="button">Recentrar</button></div>
          <div class="ht-linha"><button id="ht-repor" type="button">Restaurar configuração inicial</button>
            <button id="ht-png" type="button">Exportar PNG</button><a id="ht-download" class="ht-download" download="sketch.js">Baixar sketch.js completo</a></div>
        </details>
      </section>
    </div>
    <div class="ht-leituras">
      <section class="ht-card"><h2>Contagem da recursão</h2>
        <dl><dt>Células H nesta geração</dt><dd id="ht-nivel"></dd>
          <dt>Células H desenhadas</dt><dd id="ht-total"></dd>
          <dt>Segmentos desenhados</dt><dd id="ht-segmentos"></dd>
          <dt>Última geração para este limiar</dt><dd id="ht-maximo"></dd>
          <dt>Comprimento nesta geração</dt><dd id="ht-dimensoes"></dd></dl>
      </section>
      <section class="ht-card"><h2>Como a construção cresce</h2>
        <p>A primeira célula tem comprimento igual a 40% da largura do plano. Cada H tem três segmentos de mesmo comprimento. As quatro extremidades recebem células com metade desse comprimento.</p>
        <p>Uma célula é desenhada apenas se seu comprimento for maior que o limiar. Ao reduzir o limiar, observe novas gerações e compare a contagem com 4<sup>k</sup> células na geração k.</p>
        <p><a href="https://editor.p5js.org/ppbr/sketches/o4ufu2V-O" target="_blank" rel="noopener noreferrer">Abrir H-Tree_3 no editor p5.js</a></p>
      </section>
    </div>`;
  document.body.append(main);
  for (const el of main.querySelectorAll('[id^="ht-"]')) htUi[el.id.slice(3)] = el;
}

function htAtualizar() {
  const maximo = htMaximo();
  const numero = (n, casas = 0) => n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
  htUi.geracao.max = Math.max(0, maximo);
  htUi.geracao.disabled = maximo < 0;
  for (const [id, casas, unidade] of [['limite',0,' px'], ['geracao',0,''], ['velocidade',2,'×']]) {
    htUi[id].value = ht[id];
    const valor = id === 'geracao' && maximo < 0 ? '—' : numero(ht[id], casas) + unidade;
    htUi[id + 'Valor'].textContent = valor;
    htUi[id].setAttribute('aria-valuetext', valor);
  }
  const temCelulas = ht.geracao >= 0;
  const total = temCelulas ? (4 ** (ht.geracao + 1) - 1) / 3 : 0;
  htUi.nivel.textContent = numero(temCelulas ? 4 ** ht.geracao : 0);
  htUi.total.textContent = numero(total);
  htUi.segmentos.textContent = numero(3 * total);
  htUi.maximo.textContent = maximo < 0 ? '—' : maximo;
  htUi.dimensoes.textContent = temCelulas ? numero(.4 * width / 2 ** ht.geracao, 2) + ' px' : '—';
  htUi.play.disabled = maximo <= 0;
  htUi.inicio.disabled = maximo < 0;
  htUi.play.textContent = ht.ativo ? 'Pausar' : 'Reproduzir';
  htUi.passo.disabled = ht.geracao === maximo;
  htUi.zoom.textContent = Math.round(ht.zoom * 100) + '%';
}

function htParar() { ht.ativo = false; noLoop(); }
function htEditar(acao) { acao(); htAtualizar(); redraw(); }

function htConectar() {
  htUi.download.href = htFonte || 'sketch.js';
  htUi.limite.oninput = () => htEditar(() => {
    htParar();
    const completo = ht.geracao === htMaximo();
    ht.limite = htUi.limite.valueAsNumber;
    const maximo = htMaximo();
    ht.geracao = completo ? maximo : Math.min(ht.geracao, maximo);
    ht.tempo = 0;
  });
  htUi.velocidade.oninput = () => htEditar(() => { ht.velocidade = htUi.velocidade.valueAsNumber; });
  htUi.geracao.oninput = () => htEditar(() => {
    htParar(); ht.geracao = htUi.geracao.valueAsNumber; ht.tempo = 0;
  });
  htUi.play.onclick = () => {
    if (ht.ativo) htParar();
    else {
      if (ht.geracao === htMaximo()) { ht.geracao = 0; ht.tempo = 0; }
      ht.ativo = true;
      loop();
    }
    htAtualizar(); redraw();
  };
  htUi.inicio.onclick = () => htEditar(() => { htParar(); ht.geracao = 0; ht.tempo = 0; });
  htUi.passo.onclick = () => htEditar(() => {
    htParar(); ht.geracao = Math.min(ht.geracao + 1, htMaximo()); ht.tempo = 0;
  });
  htUi.menos.onclick = () => htEditar(() => { ht.zoom = Math.max(.4, ht.zoom * .8); });
  htUi.mais.onclick = () => htEditar(() => { ht.zoom = Math.min(8, ht.zoom * 1.25); });
  htUi.centro.onclick = () => htEditar(() => Object.assign(ht, { zoom: 1, dx: 0, dy: 0 }));
  htUi.repor.onclick = () => htEditar(() => {
    htParar(); Object.assign(ht, htInicial, { tempo: 0 }); ht.geracao = htMaximo();
  });
  htUi.png.onclick = () => saveCanvas('h-tree-fractal', 'png');
}
