// Bulbos Fractais com Simetria Quíntupla — sketch único, p5.js em modo global.
// Fonte: ppbr, PentagonwithElipses_2a (Z8cksqRAO).
const bulbosFonte = typeof document === 'undefined' ? '' : document.currentScript?.src;
const bulbosInicial = {reducao:.48, afastamento:.65, fator:.80, tamanho:750, velocidade:1, geracao:0, repetir:false, zoom:1, dx:0, dy:0};
const bulbos = {...bulbosInicial, animando:false, tempo:0, arrasto:null};
const bulbosUI = {};
const bulbosLarguraMinima = 7.5;
const bulbosEscalaRaiz = .70;
const bulbosDiametroMaximo = bulbosEscalaRaiz * 1000;
const bulbosAlcanceMaximo = .85 * bulbosDiametroMaximo / (1 - .48);
const bulbosDirecoes = [0,-72,-144,72,144].map(graus => {
  const radianos = graus * Math.PI / 180;
  return [Math.cos(radianos), Math.sin(radianos)];
});
const bulbosRamos = [[0,0], ...bulbosDirecoes];
let bulbosChave = '';

function bulbosNivelMaximo(diametro, reducao) {
  let nivel = 0;
  while (diametro > bulbosLarguraMinima) {
    diametro *= reducao;
    nivel++;
  }
  return nivel;
}

function bulbosPercorrer(diametro, reducao, afastamento, ultimo, visitar) {
  function visitarElipse(x, y, d, nivel) {
    visitar(x, y, d, nivel);
    if (nivel === ultimo || d <= bulbosLarguraMinima) return;
    for (const [dx, dy] of bulbosRamos) {
      visitarElipse(x + dx * afastamento * d, y + dy * afastamento * d, reducao * d, nivel + 1);
    }
  }
  visitarElipse(0, 0, diametro, 0);
}

function bulbosMedidas(diametro, reducao, geracao) {
  return {
    atual:6 ** geracao,
    total:(6 ** (geracao + 1) - 1) / 5,
    diametro:diametro * reducao ** geracao
  };
}

function bulbosAvancar(dt, maximo) {
  bulbos.tempo += dt * bulbos.velocidade;
  if (bulbos.tempo + 1e-9 < 1) return;
  bulbos.tempo = Math.max(0, bulbos.tempo - 1);
  if (bulbos.geracao < maximo) bulbos.geracao++;
  else if (bulbos.repetir) bulbos.geracao = 0;
  if (!bulbos.repetir && bulbos.geracao >= maximo) bulbos.animando = false;
}

function setup() {
  bulbosMontar();
  const canvas = createCanvas(...bulbosTamanho());
  canvas.parent(bulbosUI.plano);
  // p5.js cria um contêiner vazio quando o canvas ainda não tem um elemento pai.
  document.querySelector('body > main:empty')?.remove();
  if (typeof describe === 'function') describe('Círculos semitransparentes sobre fundo preto. Cada círculo gera uma cópia concêntrica e cinco ao redor.');
  canvas.elt.tabIndex = 0;
  canvas.elt.setAttribute('aria-label','Plano da construção. Use as setas para deslocar a vista.');
  canvas.elt.addEventListener('keydown', event => {
    const passos = {ArrowLeft:[-20,0], ArrowRight:[20,0], ArrowUp:[0,-20], ArrowDown:[0,20]};
    const passo = passos[event.key];
    if (!passo) return;
    event.preventDefault();
    bulbos.dx += passo[0];
    bulbos.dy += passo[1];
    redraw();
  });
  canvas.elt.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    canvas.elt.setPointerCapture(event.pointerId);
    bulbos.arrasto = {id:event.pointerId, x:event.clientX-bulbos.dx, y:event.clientY-bulbos.dy};
  });
  canvas.elt.addEventListener('pointermove', event => {
    if (bulbos.arrasto?.id !== event.pointerId) return;
    bulbos.dx = event.clientX - bulbos.arrasto.x;
    bulbos.dy = event.clientY - bulbos.arrasto.y;
    redraw();
  });
  canvas.elt.addEventListener('lostpointercapture', () => {bulbos.arrasto=null;});
  bulbos.geracao = bulbosMaximo();
  bulbosConectar();
  bulbosAtualizar();
  noLoop();
}

function bulbosDiametro() {
  return bulbosEscalaRaiz * bulbos.tamanho;
}

function bulbosTamanho() {
  const w = Math.max(1, bulbosUI.plano.clientWidth);
  return [w, Math.max(285, Math.round(.81 * w))];
}

function bulbosMaximo() {
  return bulbosNivelMaximo(bulbosDiametro(), bulbos.reducao);
}

function windowResized() {
  if (!bulbosUI.plano) return;
  resizeCanvas(...bulbosTamanho(), true);
  bulbosChave = '';
  bulbosAtualizar();
  redraw();
}

function draw() {
  if (bulbos.animando) {
    const antes = bulbos.geracao;
    bulbosAvancar(Math.min(.2, deltaTime / 1000), bulbosMaximo());
    if (bulbos.geracao !== antes || !bulbos.animando) bulbosAtualizar();
    if (!bulbos.animando) noLoop();
  }
  const chave = [width,height,bulbos.reducao,bulbos.afastamento,bulbos.fator,bulbos.tamanho,bulbos.geracao,bulbos.zoom,bulbos.dx,bulbos.dy].join('|');
  if (chave === bulbosChave) return;
  bulbosChave = chave;
  bulbosDesenhar();
}

function bulbosCor(x, y, alturaModelo) {
  const s = .6 * Math.hypot(x, y);
  const vermelho = 50 + 155 * (s - .05 * alturaModelo) / (.45 * alturaModelo);
  const limitar = canal => Math.max(0, Math.min(255, canal));
  return [vermelho, 470 - 1.75 * s, 375 - 1.75 * s].map(limitar);
}

function bulbosDesenhar() {
  background(0);
  // Enquadramento fixo em unidades do modelo, independente dos controles geométricos.
  const escalaVista = .93 * Math.min(width, height) / (2 * bulbosAlcanceMaximo);
  const ctx = drawingContext;
  ctx.save();
  ctx.translate(width / 2 + bulbos.dx, height / 2 + bulbos.dy);
  ctx.scale(escalaVista * bulbos.zoom, escalaVista * bulbos.zoom);
  ctx.strokeStyle = 'rgba(0,0,0,0.980392)';
  ctx.lineWidth = .25;
  const alturaModelo = height / escalaVista;
  bulbosPercorrer(bulbosDiametro(), bulbos.reducao, bulbos.fator * bulbos.afastamento,
    bulbos.geracao, (x, y, diametro) => {
      const rgb = bulbosCor(x, y, alturaModelo);
      ctx.fillStyle = 'rgba(' + rgb.join(',') + ',0.666667)';
      ctx.beginPath();
      ctx.arc(x, y, diametro / 2, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();
    });
  ctx.restore();
}

function bulbosSlider(id, nome, min, max, passo) {
  return `<div class="po-slider"><label for="po-${id}">${nome}</label>
    <output id="po-${id}Valor" for="po-${id}"></output>
    <input id="po-${id}" type="range" min="${min}" max="${max}" step="${passo}"></div>`;
}

function bulbosMontar() {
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
    <header><h1>Bulbos Fractais com Simetria Quíntupla</h1><p>Explore como uma cópia concêntrica e cinco cópias periféricas formam um padrão com simetria de rotação de 72°.</p></header>
    <div class="po-layout">
      <section class="po-card"><h2>Construção</h2><div id="po-plano"></div>
        <p class="po-note">Arraste a figura ou use as setas com o plano em foco.</p></section>
      <section class="po-card"><h2>Controles</h2>
        ${bulbosSlider('reducao','Escala das cópias',.40,.48,.02)}
        ${bulbosSlider('afastamento','Afastamento',.45,.85,.05)}
        ${bulbosSlider('fator','Fator de deslocamento',.60,1,.05)}
        ${bulbosSlider('tamanho','Parâmetro de tamanho',500,1000,50)}
        ${bulbosSlider('geracao','Geração visível',0,1,1)}
        <div class="po-row"><button id="po-play" type="button" class="po-play">Reproduzir</button>
          <button id="po-inicio" type="button">Ir à geração 0</button><button id="po-passo" type="button">Próxima geração</button></div>
        ${bulbosSlider('velocidade','Velocidade da animação',.05,1,.05)}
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
        <p>O sketch desenha elipses de eixos iguais. Cada círculo de diâmetro <var>D</var> gera seis círculos de diâmetro <var>pD</var>. Uma cópia tem o mesmo centro do círculo pai. As outras cinco ficam nos vértices de um pentágono regular, à distância <var>fsD</var> do centro do pai. <var>p</var> é a escala das cópias, <var>f</var> é o fator de deslocamento e <var>s</var> é o afastamento.</p>
        <p>O diâmetro inicial é 0,70 vezes o parâmetro de tamanho. Um círculo com diâmetro menor ou igual a 7,5 encerra seu ramo. A geração <var>n</var> contém 6<sup><var>n</var></sup> círculos, incluindo as cópias concêntricas.</p>
        <p>Selecione a geração 1 e varie o afastamento. Compare a sobreposição das cinco cópias externas com a posição fixa da cópia concêntrica. Depois avance uma geração para observar a repetição da regra em cada cópia. A 1,00×, a animação avança uma geração por segundo.</p>
        <p><a href="https://editor.p5js.org/ppbr/sketches/Z8cksqRAO" target="_blank" rel="noopener noreferrer">Abrir o sketch original no editor p5.js</a></p>
      </section>
    </div>`;
  document.body.append(main);
  for (const el of main.querySelectorAll('[id^="po-"]')) bulbosUI[el.id.slice(3)] = el;
}

function bulbosAtualizar() {
  const fmt = (n, casas=0) => n.toLocaleString('pt-BR',{minimumFractionDigits:casas,maximumFractionDigits:casas});
  const maximo = bulbosMaximo();
  const {atual,total,diametro} = bulbosMedidas(bulbosDiametro(),bulbos.reducao,bulbos.geracao);
  bulbosUI.geracao.max = maximo;
  bulbosUI.passo.disabled = bulbos.geracao >= maximo;
  bulbosUI.play.textContent = bulbos.animando ? 'Pausar' : 'Reproduzir';
  bulbosUI.repetir.checked = bulbos.repetir;
  bulbosUI.play.disabled = maximo === 0;
  for (const [id, casas, unidade] of [['reducao',2,''],['afastamento',2,''],['fator',2,''],['tamanho',0,''],['geracao',0,''],['velocidade',2,'×']]) {
    bulbosUI[id].value = bulbos[id];
    const valor = fmt(bulbos[id],casas) + unidade;
    bulbosUI[id + 'Valor'].textContent = valor;
    bulbosUI[id].setAttribute('aria-valuetext', valor);
  }
  bulbosUI.atual.textContent = fmt(atual);
  bulbosUI.total.textContent = fmt(total);
  bulbosUI.dimensoes.textContent = fmt(diametro,2) + ' u';
  bulbosUI.maximo.textContent = maximo;
  bulbosUI.distancia.textContent = fmt(bulbos.fator * bulbos.afastamento,4);
  bulbosUI.zoom.textContent = fmt(bulbos.zoom * 100) + '%';
}

function bulbosMudar(acao) {
  acao();
  bulbosAtualizar();
  redraw();
}

function bulbosIr(geracao) {
  bulbos.geracao = Math.min(geracao,bulbosMaximo());
  bulbos.tempo = 0;
  bulbos.animando = false;
  noLoop();
}

function bulbosConectar() {
  bulbosUI.download.href = bulbosFonte || 'sketch.js';
  for (const id of ['reducao','afastamento','fator','tamanho']) {
    bulbosUI[id].oninput = () => bulbosMudar(() => {
      const completa = bulbos.geracao === bulbosMaximo() && !bulbos.animando;
      bulbos[id] = bulbosUI[id].valueAsNumber;
      bulbosIr(completa ? bulbosMaximo() : bulbos.geracao);
    });
  }
  bulbosUI.geracao.oninput = () => bulbosMudar(() => bulbosIr(bulbosUI.geracao.valueAsNumber));
  bulbosUI.velocidade.oninput = () => bulbosMudar(() => {bulbos.velocidade = bulbosUI.velocidade.valueAsNumber;});
  bulbosUI.repetir.onchange = () => bulbosMudar(() => {bulbos.repetir = bulbosUI.repetir.checked;});
  bulbosUI.play.onclick = () => bulbosMudar(() => {
    if (bulbos.animando) {
      bulbos.animando=false;
      noLoop();
      return;
    }
    if (bulbos.geracao === bulbosMaximo()) bulbosIr(0);
    bulbos.animando=true;
    loop();
  });
  bulbosUI.inicio.onclick = () => bulbosMudar(() => bulbosIr(0));
  bulbosUI.passo.onclick = () => bulbosMudar(() => bulbosIr(bulbos.geracao + 1));
  bulbosUI.menos.onclick = () => bulbosMudar(() => {bulbos.zoom=Math.max(.4,bulbos.zoom / 1.25);});
  bulbosUI.mais.onclick = () => bulbosMudar(() => {bulbos.zoom=Math.min(6,bulbos.zoom * 1.25);});
  bulbosUI.centro.onclick = () => bulbosMudar(() => Object.assign(bulbos,{dx:0,dy:0,zoom:1}));
  bulbosUI.repor.onclick = () => bulbosMudar(() => {
    Object.assign(bulbos,bulbosInicial);
    bulbosIr(bulbosMaximo());
  });
  bulbosUI.png.onclick = () => saveCanvas('bulbos-fractais-simetria-quintupla','png');
}
