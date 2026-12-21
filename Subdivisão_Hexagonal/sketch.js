// Subdivisão Hexagonal Recursiva — sketch único, p5.js em modo global.
// Fonte: ppbr, HexagonwithElipses_3 (iQeGvBMqc).
const hexagonalFonte = typeof document === 'undefined' ? '' : document.currentScript?.src;
const hexagonalInicial = {reducao:.45, afastamento:.75, fator:.50, tamanho:800, velocidade:1, geracao:0, repetir:false, zoom:1, dx:0, dy:0};
const hexagonal = {...hexagonalInicial, animando:false, tempo:0, arrasto:null};
const hexagonalUI = {};
const hexagonalLarguraMinima = 7.5;
const hexagonalAlturaPaleta = 800;
const hexagonalAfastamentoMaximo = 1.25 * .75;
const hexagonalAlcanceMaximo = hexagonalAfastamentoMaximo * 800 / (1 - .45);
const hexagonalDiagonalY = Math.sqrt(3) / 2;
// Ordem de desenho do sketch original, importante nas sobreposições.
const hexagonalRamos = [
  [-1,0], [1,0],
  [-.5,hexagonalDiagonalY], [.5,-hexagonalDiagonalY],
  [-.5,-hexagonalDiagonalY], [.5,hexagonalDiagonalY],
];
let hexagonalChave = '';

function hexagonalNivelMaximo(diametro, reducao) {
  let nivel = 0;
  while (diametro > hexagonalLarguraMinima) {
    diametro *= reducao;
    nivel++;
  }
  return nivel;
}

function hexagonalPercorrer(diametro, reducao, afastamento, ultimo, visitar) {
  function visitarElipse(x, y, d, nivel) {
    visitar(x, y, d, nivel);
    if (nivel === ultimo || d <= hexagonalLarguraMinima) return;
    for (const [dx, dy] of hexagonalRamos) {
      visitarElipse(x + dx * afastamento * d, y + dy * afastamento * d, reducao * d, nivel + 1);
    }
  }
  visitarElipse(0, 0, diametro, 0);
}

function hexagonalMedidas(diametro, reducao, geracao) {
  return {
    atual:6 ** geracao,
    total:(6 ** (geracao + 1) - 1) / 5,
    diametro:diametro * reducao ** geracao
  };
}

function hexagonalAvancar(dt, maximo) {
  hexagonal.tempo += dt * hexagonal.velocidade;
  if (hexagonal.tempo + 1e-9 < 1) return;
  hexagonal.tempo = Math.max(0, hexagonal.tempo - 1);
  if (hexagonal.geracao < maximo) hexagonal.geracao++;
  else if (hexagonal.repetir) hexagonal.geracao = 0;
  if (!hexagonal.repetir && hexagonal.geracao >= maximo) hexagonal.animando = false;
}

function setup() {
  hexagonalMontar();
  const canvas = createCanvas(...hexagonalTamanho());
  canvas.parent(hexagonalUI.plano);
  // p5.js cria um contêiner vazio quando o canvas ainda não tem um elemento pai.
  document.querySelector('body > main:empty')?.remove();
  if (typeof describe === 'function') describe('Círculos semitransparentes sobre fundo preto. Cada círculo gera seis cópias em direções separadas por 60 graus.');
  canvas.elt.tabIndex = 0;
  canvas.elt.setAttribute('aria-label','Plano da construção. Use as setas para deslocar a vista.');
  canvas.elt.addEventListener('keydown', event => {
    const passos = {ArrowLeft:[-20,0], ArrowRight:[20,0], ArrowUp:[0,-20], ArrowDown:[0,20]};
    const passo = passos[event.key];
    if (!passo) return;
    event.preventDefault();
    hexagonal.dx += passo[0];
    hexagonal.dy += passo[1];
    redraw();
  });
  canvas.elt.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    canvas.elt.setPointerCapture(event.pointerId);
    hexagonal.arrasto = {id:event.pointerId, x:event.clientX-hexagonal.dx, y:event.clientY-hexagonal.dy};
  });
  canvas.elt.addEventListener('pointermove', event => {
    if (hexagonal.arrasto?.id !== event.pointerId) return;
    hexagonal.dx = event.clientX - hexagonal.arrasto.x;
    hexagonal.dy = event.clientY - hexagonal.arrasto.y;
    redraw();
  });
  canvas.elt.addEventListener('lostpointercapture', () => {hexagonal.arrasto=null;});
  hexagonal.geracao = hexagonalMaximo();
  hexagonalConectar();
  hexagonalAtualizar();
  noLoop();
}

function hexagonalDiametro() {
  return hexagonal.tamanho;
}

function hexagonalTamanho() {
  const w = Math.max(1, hexagonalUI.plano.clientWidth);
  return [w, Math.max(285, Math.round(.81 * w))];
}

function hexagonalMaximo() {
  return hexagonalNivelMaximo(hexagonalDiametro(), hexagonal.reducao);
}

function windowResized() {
  if (!hexagonalUI.plano) return;
  resizeCanvas(...hexagonalTamanho(), true);
  hexagonalChave = '';
  hexagonalAtualizar();
  redraw();
}

function draw() {
  if (hexagonal.animando) {
    const antes = hexagonal.geracao;
    hexagonalAvancar(Math.min(.2, deltaTime / 1000), hexagonalMaximo());
    if (hexagonal.geracao !== antes || !hexagonal.animando) hexagonalAtualizar();
    if (!hexagonal.animando) noLoop();
  }
  const chave = [width,height,hexagonal.reducao,hexagonal.afastamento,hexagonal.fator,hexagonal.tamanho,hexagonal.geracao,hexagonal.zoom,hexagonal.dx,hexagonal.dy].join('|');
  if (chave === hexagonalChave) return;
  hexagonalChave = chave;
  hexagonalDesenhar();
}

function hexagonalCor(x, y) {
  const s = .6 * Math.hypot(x, y);
  const vermelho = 50 + 155 * (s - .05 * hexagonalAlturaPaleta) / (.45 * hexagonalAlturaPaleta);
  const limitar = canal => Math.max(0, Math.min(255, canal));
  return [vermelho, 470 - 1.75 * s, 375 - 1.75 * s].map(limitar);
}

function hexagonalDesenhar() {
  background(0);
  // Enquadramento fixo em unidades do modelo, independente dos controles geométricos.
  const escalaVista = .93 * Math.min(width, height) / (2 * hexagonalAlcanceMaximo);
  const ctx = drawingContext;
  ctx.save();
  ctx.translate(width / 2 + hexagonal.dx, height / 2 + hexagonal.dy);
  ctx.scale(escalaVista * hexagonal.zoom, escalaVista * hexagonal.zoom);
  ctx.strokeStyle = 'rgba(0,0,0,0.980392)';
  ctx.lineWidth = .25;
  hexagonalPercorrer(hexagonalDiametro(), hexagonal.reducao, hexagonal.fator * hexagonal.afastamento,
    hexagonal.geracao, (x, y, diametro) => {
      const rgb = hexagonalCor(x, y);
      ctx.fillStyle = 'rgba(' + rgb.join(',') + ',0.666667)';
      ctx.beginPath();
      ctx.arc(x, y, diametro / 2, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();
    });
  ctx.restore();
}

function hexagonalSlider(id, nome, min, max, passo) {
  return `<div class="po-slider"><label for="po-${id}">${nome}</label>
    <output id="po-${id}Valor" for="po-${id}"></output>
    <input id="po-${id}" type="range" min="${min}" max="${max}" step="${passo}"></div>`;
}

function hexagonalMontar() {
  const style = document.createElement('style');
  style.textContent = `
    :root{color-scheme:dark;background:#111923;color:#eef5f7;font-family:system-ui,sans-serif}
    body{margin:0}
    .po{max-width:1300px;margin:auto;padding:clamp(16px,3.3vw,42px)}
    .po *{box-sizing:border-box}
    .po :is(h1,h2){margin:0;color:#f5f8fc}
    .po h1{font:500 clamp(2.3rem,6vw,4.4rem)/1.05 Georgia,serif}
    .po h2{font-size:1.13rem;margin-bottom:.75rem}
    .po p,.po li{color:#ced8e4;line-height:1.55}
    .po header p{max-width:68ch;margin:.9rem 0 1.4rem}
    .po-layout,.po-readings{display:grid;gap:15px;align-items:start}
    .po-layout{grid-template-columns:minmax(0,1fr) minmax(265px,330px)}
    .po-readings{grid-template-columns:1fr 1fr;margin-top:15px}
    .po-card{min-width:0;background:#1b2937;border:1px solid #3c5166;border-radius:13px;padding:clamp(12px,1.8vw,19px)}
    #po-plano{overflow:hidden;border:1px solid #455c6d;border-radius:8px;background:#000}
    #po-plano canvas{display:block;touch-action:none;cursor:grab}
    #po-plano canvas:active{cursor:grabbing}
    .po p.po-note{margin-bottom:0;font-size:.92rem}
    .po-row{display:flex;flex-wrap:wrap;align-items:center;gap:7px 9px;margin:.65rem 0}
    .po :is(button,.po-download){min-height:40px;padding:6px 9px;background:#2a4056;border:1px solid #56708b;border-radius:7px;color:#f3f7fb;font:inherit;font-size:.9rem;cursor:pointer}
    .po :is(button,.po-download):hover{background:#355570}
    .po .po-play{background:#e6bc85;color:#252016;border-color:#e6bc85;font-weight:700}
    .po .po-play:hover{background:#f7d6a6}
    .po button:disabled{cursor:default;opacity:.5}
    .po .po-download{display:inline-flex;align-items:center;text-decoration:none}
    .po :focus-visible{outline:2px solid #ffd790;outline-offset:2px}
    #po-plano canvas:focus-visible{outline-offset:-3px}
    .po-slider{display:grid;grid-template-columns:1fr auto;gap:4px;margin:.75rem 0}
    .po-slider input{grid-column:1/-1;width:100%;margin:2px 0;accent-color:#e6bc85}
    .po label,.po summary{font-size:.91rem}
    .po summary{cursor:pointer;margin:.8rem 0 .45rem;font-weight:600}
    .po dl{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:7px 10px;margin:0}
    .po dt{color:#ced8e4}.po dd{text-align:right;margin:0}
    .po :is(dd,output){font-variant-numeric:tabular-nums}
    .po a{color:#f6d9ae}
    @media(max-width:750px){.po-layout,.po-readings{grid-template-columns:1fr}}
  `;
  style.textContent += `
    .po input[type=checkbox]{accent-color:#e6bc85}
  `;
  document.head.append(style);
  const main = document.createElement('main');
  main.className = 'po';
  main.innerHTML = `
    <header><h1>Subdivisão Hexagonal Recursiva</h1><p>Explore como seis cópias menores ao redor de cada círculo formam um padrão com simetria de rotação de 60°.</p></header>
    <div class="po-layout">
      <section class="po-card"><h2>Construção</h2><div id="po-plano"></div>
        <p class="po-note">Arraste a figura ou use as setas com o plano em foco.</p></section>
      <section class="po-card"><h2>Controles</h2>
        ${hexagonalSlider('reducao','Escala das cópias',.30,.45,.025)}
        ${hexagonalSlider('afastamento','Afastamento',.45,.75,.05)}
        ${hexagonalSlider('fator','Fator de deslocamento',.50,1.25,.25)}
        ${hexagonalSlider('tamanho','Diâmetro inicial',400,800,50)}
        ${hexagonalSlider('geracao','Geração visível',0,1,1)}
        <div class="po-row"><button id="po-play" type="button" class="po-play">Reproduzir</button>
          <button id="po-inicio" type="button">Ir à geração 0</button><button id="po-passo" type="button">Próxima geração</button></div>
        ${hexagonalSlider('velocidade','Velocidade da animação',.05,1,.05)}
        <label><input type="checkbox" id="po-repetir"> Repetir animação</label>
        <details open><summary>Vista e exportação</summary>
          <div class="po-row"><button id="po-menos" type="button" aria-label="Reduzir zoom">−</button>
            <output id="po-zoom"></output><button id="po-mais" type="button" aria-label="Ampliar zoom">+</button>
            <button id="po-centro" type="button">Recentrar</button></div>
          <div class="po-row"><button id="po-repor" type="button">Restaurar configurações</button>
            <button id="po-png" type="button">Exportar PNG</button>
            <a id="po-download" class="po-download" download="sketch.js">Baixar sketch.js completo</a></div>
        </details>
      </section>
    </div>
    <div class="po-readings">
      <section class="po-card"><h2>Medidas da construção</h2>
        <dl><dt>Círculos nesta geração</dt><dd id="po-atual"></dd><dt>Círculos acumulados</dt><dd id="po-total"></dd>
          <dt>Diâmetro nesta geração</dt><dd id="po-dimensoes"></dd><dt>Última geração possível</dt><dd id="po-maximo"></dd>
          <dt>Deslocamento relativo (<var>f</var> × <var>s</var>)</dt><dd id="po-distancia"></dd></dl>
        <p>As medidas estão em unidades do modelo. A contagem inclui círculos sobrepostos.</p>
      </section>
      <section class="po-card"><h2>Regra de construção</h2>
        <p>O sketch desenha elipses de eixos iguais. Cada círculo de diâmetro <var>D</var> gera seis círculos de diâmetro <var>pD</var>. Os centros ficam nos vértices de um hexágono regular, à distância <var>fsD</var> do centro do círculo pai. <var>p</var> é a escala das cópias, <var>f</var> é o fator de deslocamento e <var>s</var> é o afastamento.</p>
        <p>Um círculo com diâmetro menor ou igual a 7,5 encerra o ramo. A geração <var>n</var> contém 6<sup><var>n</var></sup> círculos. As cores seguem o gradiente radial do sketch, com uma altura de referência fixa de 800 unidades para manter o gradiente ao redimensionar a janela.</p>
        <p>Na geração 1, mantenha a escala e varie o afastamento. Observe em que ponto as cópias deixam de se sobrepor. Avance uma geração para ver a mesma regra aplicada a cada cópia. A 1,00×, a animação avança uma geração por segundo.</p>
        <p><a href="https://editor.p5js.org/ppbr/sketches/iQeGvBMqc" target="_blank" rel="noopener noreferrer">Abrir o sketch original no editor p5.js</a></p>
      </section>
    </div>`;
  document.body.append(main);
  for (const el of main.querySelectorAll('[id^="po-"]')) hexagonalUI[el.id.slice(3)] = el;
}

function hexagonalAtualizar() {
  const fmt = (n, casas=0) => n.toLocaleString('pt-BR',{minimumFractionDigits:casas,maximumFractionDigits:casas});
  const maximo = hexagonalMaximo();
  const {atual,total,diametro} = hexagonalMedidas(hexagonalDiametro(),hexagonal.reducao,hexagonal.geracao);
  hexagonalUI.geracao.max = maximo;
  hexagonalUI.passo.disabled = hexagonal.geracao >= maximo;
  hexagonalUI.play.textContent = hexagonal.animando ? 'Pausar' : 'Reproduzir';
  hexagonalUI.repetir.checked = hexagonal.repetir;
  hexagonalUI.play.disabled = maximo === 0;
  for (const [id, casas, unidade] of [['reducao',3,''],['afastamento',2,''],['fator',2,''],['tamanho',0,''],['geracao',0,''],['velocidade',2,'×']]) {
    hexagonalUI[id].value = hexagonal[id];
    const valor = fmt(hexagonal[id],casas) + unidade;
    hexagonalUI[id + 'Valor'].textContent = valor;
    hexagonalUI[id].setAttribute('aria-valuetext', valor);
  }
  hexagonalUI.atual.textContent = fmt(atual);
  hexagonalUI.total.textContent = fmt(total);
  hexagonalUI.dimensoes.textContent = fmt(diametro,2) + ' u';
  hexagonalUI.maximo.textContent = maximo;
  hexagonalUI.distancia.textContent = fmt(hexagonal.fator * hexagonal.afastamento,4);
  hexagonalUI.zoom.textContent = fmt(hexagonal.zoom * 100) + '%';
}

function hexagonalMudar(acao) {
  acao();
  hexagonalAtualizar();
  redraw();
}

function hexagonalIr(geracao) {
  hexagonal.geracao = Math.min(geracao,hexagonalMaximo());
  hexagonal.tempo = 0;
  hexagonal.animando = false;
  noLoop();
}

function hexagonalConectar() {
  hexagonalUI.download.href = hexagonalFonte || 'sketch.js';
  for (const id of ['reducao','afastamento','fator','tamanho']) {
    hexagonalUI[id].oninput = () => hexagonalMudar(() => {
      const completa = hexagonal.geracao === hexagonalMaximo() && !hexagonal.animando;
      hexagonal[id] = hexagonalUI[id].valueAsNumber;
      hexagonalIr(completa ? hexagonalMaximo() : hexagonal.geracao);
    });
  }
  hexagonalUI.geracao.oninput = () => hexagonalMudar(() => hexagonalIr(hexagonalUI.geracao.valueAsNumber));
  hexagonalUI.velocidade.oninput = () => hexagonalMudar(() => {hexagonal.velocidade = hexagonalUI.velocidade.valueAsNumber;});
  hexagonalUI.repetir.onchange = () => hexagonalMudar(() => {hexagonal.repetir = hexagonalUI.repetir.checked;});
  hexagonalUI.play.onclick = () => hexagonalMudar(() => {
    if (hexagonal.animando) {
      hexagonal.animando=false;
      noLoop();
      return;
    }
    if (hexagonal.geracao === hexagonalMaximo()) hexagonalIr(0);
    hexagonal.animando=true;
    loop();
  });
  hexagonalUI.inicio.onclick = () => hexagonalMudar(() => hexagonalIr(0));
  hexagonalUI.passo.onclick = () => hexagonalMudar(() => hexagonalIr(hexagonal.geracao + 1));
  hexagonalUI.menos.onclick = () => hexagonalMudar(() => {hexagonal.zoom=Math.max(.4,hexagonal.zoom / 1.25);});
  hexagonalUI.mais.onclick = () => hexagonalMudar(() => {hexagonal.zoom=Math.min(6,hexagonal.zoom * 1.25);});
  hexagonalUI.centro.onclick = () => hexagonalMudar(() => Object.assign(hexagonal,{dx:0,dy:0,zoom:1}));
  hexagonalUI.repor.onclick = () => hexagonalMudar(() => {
    Object.assign(hexagonal,hexagonalInicial);
    hexagonalIr(hexagonalMaximo());
  });
  hexagonalUI.png.onclick = () => saveCanvas('subdivisao-hexagonal-recursiva','png');
}
