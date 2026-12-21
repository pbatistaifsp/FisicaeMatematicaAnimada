// Subdivisão Pentagonal Recursiva — sketch único, p5.js em modo global.
// Fonte: ppbr, PentagonwithElipses_1a (lTqtEDRcI).
const pentagonalFonte = typeof document === 'undefined' ? '' : document.currentScript?.src;
const pentagonalInicial = {reducao:.45, afastamento:.50, tamanho:750, velocidade:1, geracao:0, repetir:false, zoom:1, dx:0, dy:0};
const pentagonal = {...pentagonalInicial, animando:false, tempo:0, arrasto:null};
const pentagonalUI = {};
const pentagonalLarguraMinima = 7.5;
const pentagonalEscalaRaiz = .755;
const pentagonalDiametroMaximo = pentagonalEscalaRaiz * 750;
const pentagonalAlcanceMaximo = .65 * pentagonalDiametroMaximo / (1 - .45);
const pentagonalDirecoes = [0,-72,-144,72,144].map(graus => {
  const radianos = graus * Math.PI / 180;
  return [Math.cos(radianos), Math.sin(radianos)];
});
let pentagonalChave = '';

function pentagonalNivelMaximo(diametro, reducao) {
  let nivel = 0;
  while (diametro > pentagonalLarguraMinima) {
    diametro *= reducao;
    nivel++;
  }
  return nivel;
}

function pentagonalPercorrer(diametro, reducao, afastamento, ultimo, visitar) {
  function visitarElipse(x, y, d, nivel) {
    visitar(x, y, d, nivel);
    if (nivel === ultimo || d <= pentagonalLarguraMinima) return;
    for (const [dx, dy] of pentagonalDirecoes) {
      visitarElipse(x + dx * afastamento * d, y + dy * afastamento * d, reducao * d, nivel + 1);
    }
  }
  visitarElipse(0, 0, diametro, 0);
}

function pentagonalMedidas(diametro, reducao, geracao) {
  return {
    atual:5 ** geracao,
    total:(5 ** (geracao + 1) - 1) / 4,
    diametro:diametro * reducao ** geracao
  };
}

function pentagonalAvancar(dt, maximo) {
  pentagonal.tempo += dt * pentagonal.velocidade;
  if (pentagonal.tempo + 1e-9 < 1) return;
  pentagonal.tempo = Math.max(0, pentagonal.tempo - 1);
  if (pentagonal.geracao < maximo) pentagonal.geracao++;
  else if (pentagonal.repetir) pentagonal.geracao = 0;
  if (!pentagonal.repetir && pentagonal.geracao >= maximo) pentagonal.animando = false;
}

function setup() {
  pentagonalMontar();
  const canvas = createCanvas(...pentagonalTamanho());
  canvas.parent(pentagonalUI.plano);
  // p5.js cria um contêiner vazio quando o canvas ainda não tem um elemento pai.
  document.querySelector('body > main:empty')?.remove();
  if (typeof describe === 'function') describe('Círculos sobre fundo preto que se ramificam em cinco direções pentagonais.');
  canvas.elt.tabIndex = 0;
  canvas.elt.setAttribute('aria-label','Plano da construção. Use as setas para deslocar a vista.');
  canvas.elt.addEventListener('keydown', event => {
    const passos = {ArrowLeft:[-20,0], ArrowRight:[20,0], ArrowUp:[0,-20], ArrowDown:[0,20]};
    const passo = passos[event.key];
    if (!passo) return;
    event.preventDefault();
    pentagonal.dx += passo[0];
    pentagonal.dy += passo[1];
    redraw();
  });
  canvas.elt.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    canvas.elt.setPointerCapture(event.pointerId);
    pentagonal.arrasto = {id:event.pointerId, x:event.clientX-pentagonal.dx, y:event.clientY-pentagonal.dy};
  });
  canvas.elt.addEventListener('pointermove', event => {
    if (pentagonal.arrasto?.id !== event.pointerId) return;
    pentagonal.dx = event.clientX - pentagonal.arrasto.x;
    pentagonal.dy = event.clientY - pentagonal.arrasto.y;
    redraw();
  });
  canvas.elt.addEventListener('lostpointercapture', () => {pentagonal.arrasto=null;});
  pentagonal.geracao = pentagonalMaximo();
  pentagonalConectar();
  pentagonalAtualizar();
  noLoop();
}

function pentagonalDiametro() {
  return pentagonalEscalaRaiz * pentagonal.tamanho;
}

function pentagonalTamanho() {
  const w = Math.max(1, pentagonalUI.plano.clientWidth);
  return [w, Math.max(285, Math.round(.81 * w))];
}

function pentagonalMaximo() {
  return pentagonalNivelMaximo(pentagonalDiametro(), pentagonal.reducao);
}

function windowResized() {
  if (!pentagonalUI.plano) return;
  resizeCanvas(...pentagonalTamanho(), true);
  pentagonalChave = '';
  pentagonalAtualizar();
  redraw();
}

function draw() {
  if (pentagonal.animando) {
    const antes = pentagonal.geracao;
    pentagonalAvancar(Math.min(.2, deltaTime / 1000), pentagonalMaximo());
    if (pentagonal.geracao !== antes || !pentagonal.animando) pentagonalAtualizar();
    if (!pentagonal.animando) noLoop();
  }
  const chave = [width,height,pentagonal.reducao,pentagonal.afastamento,pentagonal.tamanho,pentagonal.geracao,pentagonal.zoom,pentagonal.dx,pentagonal.dy].join('|');
  if (chave === pentagonalChave) return;
  pentagonalChave = chave;
  pentagonalDesenhar();
}

function pentagonalCor(x, y, alturaModelo) {
  const s = .5 * Math.hypot(x, y - .01 * alturaModelo);
  const alfa = 100 + 155 * (s - .05 * alturaModelo) / (.45 * alturaModelo);
  const limitar = canal => Math.max(0, Math.min(255, canal));
  return [1.20 * alfa, 470 - 1.75 * s, 375 - 1.75 * s].map(limitar);
}

function pentagonalDesenhar() {
  background(0);
  // Enquadramento fixo em unidades do modelo, independente dos controles geométricos.
  const escalaVista = .93 * Math.min(width, height) / (2 * pentagonalAlcanceMaximo);
  const ctx = drawingContext;
  ctx.save();
  ctx.translate(width / 2 + pentagonal.dx, .49 * height + pentagonal.dy);
  ctx.scale(escalaVista * pentagonal.zoom, escalaVista * pentagonal.zoom);
  ctx.strokeStyle = 'rgba(0,0,0,0.980392)';
  ctx.lineWidth = .20;
  const alturaModelo = height / escalaVista;
  pentagonalPercorrer(pentagonalDiametro(), pentagonal.reducao, pentagonal.afastamento,
    pentagonal.geracao, (x, y, diametro) => {
      const rgb = pentagonalCor(x, y, alturaModelo);
      ctx.fillStyle = 'rgba(' + rgb.join(',') + ',0.980392)';
      ctx.beginPath();
      ctx.arc(x, y, diametro / 2, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();
    });
  ctx.restore();
}

function pentagonalSlider(id, nome, min, max, passo) {
  return `<div class="po-slider"><label for="po-${id}">${nome}</label>
    <output id="po-${id}Valor" for="po-${id}"></output>
    <input id="po-${id}" type="range" min="${min}" max="${max}" step="${passo}"></div>`;
}

function pentagonalMontar() {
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
    <header><h1>Subdivisão Pentagonal Recursiva</h1><p>Acompanhe a formação de um padrão com cinco ramificações e compare a escala e o afastamento das cópias em cada geração.</p></header>
    <div class="po-layout">
      <section class="po-card"><h2>Construção</h2><div id="po-plano"></div>
        <p class="po-note">Arraste a figura ou use as setas com o plano em foco.</p></section>
      <section class="po-card"><h2>Controles</h2>
        ${pentagonalSlider('reducao','Escala das cópias',.40,.45,.025)}
        ${pentagonalSlider('afastamento','Afastamento',.50,.65,.05)}
        ${pentagonalSlider('tamanho','Parâmetro de tamanho',500,750,50)}
        ${pentagonalSlider('geracao','Geração visível',0,1,1)}
        <div class="po-row"><button id="po-play" type="button" class="po-play">Reproduzir</button>
          <button id="po-inicio" type="button">Ir à geração 0</button><button id="po-passo" type="button">Próxima geração</button></div>
        ${pentagonalSlider('velocidade','Velocidade da animação',.05,1,.05)}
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
          <dt>Diâmetro nesta geração</dt><dd id="po-dimensoes"></dd><dt>Última geração possível</dt><dd id="po-maximo"></dd></dl>
        <p>As medidas estão em unidades do modelo. A contagem inclui círculos sobrepostos.</p>
      </section>
      <section class="po-card"><h2>Regra de construção</h2>
        <p>O sketch desenha elipses com eixos iguais, formando círculos. Cada círculo de diâmetro <var>D</var> gera cinco círculos de diâmetro <var>pD</var>. Seus centros ficam nos vértices de um pentágono regular, a uma distância <var>sD</var> do centro do círculo pai. <var>p</var> é a escala das cópias e <var>s</var> é o afastamento.</p>
        <p>O diâmetro inicial é 0,755 vezes o parâmetro de tamanho. Um círculo com diâmetro menor ou igual a 7,5 encerra o ramo. A geração <var>n</var> contém 5<sup><var>n</var></sup> círculos.</p>
        <p>Compare as gerações 1 e 2 com o mesmo afastamento. Depois aumente o afastamento para observar como ele altera as sobreposições. A 1,00×, a animação avança uma geração por segundo.</p>
        <p><a href="https://editor.p5js.org/ppbr/sketches/lTqtEDRcI" target="_blank" rel="noopener noreferrer">Abrir o sketch original no editor p5.js</a></p>
      </section>
    </div>`;
  document.body.append(main);
  for (const el of main.querySelectorAll('[id^="po-"]')) pentagonalUI[el.id.slice(3)] = el;
}

function pentagonalAtualizar() {
  const fmt = (n, casas=0) => n.toLocaleString('pt-BR',{minimumFractionDigits:casas,maximumFractionDigits:casas});
  const maximo = pentagonalMaximo();
  const {atual,total,diametro} = pentagonalMedidas(pentagonalDiametro(),pentagonal.reducao,pentagonal.geracao);
  pentagonalUI.geracao.max = maximo;
  pentagonalUI.passo.disabled = pentagonal.geracao >= maximo;
  pentagonalUI.play.textContent = pentagonal.animando ? 'Pausar' : 'Reproduzir';
  pentagonalUI.repetir.checked = pentagonal.repetir;
  pentagonalUI.play.disabled = maximo === 0;
  for (const [id, casas, unidade] of [['reducao',3,''],['afastamento',3,''],['tamanho',0,''],['geracao',0,''],['velocidade',2,'×']]) {
    pentagonalUI[id].value = pentagonal[id];
    const valor = fmt(pentagonal[id],casas) + unidade;
    pentagonalUI[id + 'Valor'].textContent = valor;
    pentagonalUI[id].setAttribute('aria-valuetext', valor);
  }
  pentagonalUI.atual.textContent = fmt(atual);
  pentagonalUI.total.textContent = fmt(total);
  pentagonalUI.dimensoes.textContent = fmt(diametro,2) + ' u';
  pentagonalUI.maximo.textContent = maximo;
  pentagonalUI.zoom.textContent = fmt(pentagonal.zoom * 100) + '%';
}

function pentagonalMudar(acao) {
  acao();
  pentagonalAtualizar();
  redraw();
}

function pentagonalIr(geracao) {
  pentagonal.geracao = Math.min(geracao,pentagonalMaximo());
  pentagonal.tempo = 0;
  pentagonal.animando = false;
  noLoop();
}

function pentagonalConectar() {
  pentagonalUI.download.href = pentagonalFonte || 'sketch.js';
  for (const id of ['reducao','afastamento','tamanho']) {
    pentagonalUI[id].oninput = () => pentagonalMudar(() => {
      const completa = pentagonal.geracao === pentagonalMaximo() && !pentagonal.animando;
      pentagonal[id] = pentagonalUI[id].valueAsNumber;
      pentagonalIr(completa ? pentagonalMaximo() : pentagonal.geracao);
    });
  }
  pentagonalUI.geracao.oninput = () => pentagonalMudar(() => pentagonalIr(pentagonalUI.geracao.valueAsNumber));
  pentagonalUI.velocidade.oninput = () => pentagonalMudar(() => {pentagonal.velocidade = pentagonalUI.velocidade.valueAsNumber;});
  pentagonalUI.repetir.onchange = () => pentagonalMudar(() => {pentagonal.repetir = pentagonalUI.repetir.checked;});
  pentagonalUI.play.onclick = () => pentagonalMudar(() => {
    if (pentagonal.animando) {
      pentagonal.animando=false;
      noLoop();
      return;
    }
    if (pentagonal.geracao === pentagonalMaximo()) pentagonalIr(0);
    pentagonal.animando=true;
    loop();
  });
  pentagonalUI.inicio.onclick = () => pentagonalMudar(() => pentagonalIr(0));
  pentagonalUI.passo.onclick = () => pentagonalMudar(() => pentagonalIr(pentagonal.geracao + 1));
  pentagonalUI.menos.onclick = () => pentagonalMudar(() => {pentagonal.zoom=Math.max(.4,pentagonal.zoom / 1.25);});
  pentagonalUI.mais.onclick = () => pentagonalMudar(() => {pentagonal.zoom=Math.min(6,pentagonal.zoom * 1.25);});
  pentagonalUI.centro.onclick = () => pentagonalMudar(() => Object.assign(pentagonal,{dx:0,dy:0,zoom:1}));
  pentagonalUI.repor.onclick = () => pentagonalMudar(() => {
    Object.assign(pentagonal,pentagonalInicial);
    pentagonalIr(pentagonalMaximo());
  });
  pentagonalUI.png.onclick = () => saveCanvas('subdivisao-pentagonal-recursiva','png');
}
