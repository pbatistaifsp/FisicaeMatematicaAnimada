// Subdivisão Retangular Recursiva — sketch único, p5.js em modo global.
// Fonte: RectangleswithElipses_1a, ppbr, lfgcgcq5j.
const retRecFonte = typeof document === 'undefined' ? '' : document.currentScript?.src;
const retRecInicial = { reducao:.50, afastamento:.45, tamanho:700, velocidade:1, geracao:0, repetir:false, zoom:1, dx:0, dy:0 };
const retRec = {...retRecInicial, animando:false, tempo:0, arrasto:null};
const retRecUI = {};
const retRecProporcao = 3 / 2;
const retRecLarguraMinima = 7.5;
const retRecTamanhoMaximo = 800;
const retRecAmpliacaoVertical = 1.15;
const retRecMargemVertical = 1;
const retRecDiagonais = [[1,-1],[-1,-1],[1,1],[-1,1]];
let retRecChave = '';

function retRecQuadro(larguraBase, alturaBase, reducao, afastamento, tamanho) {
  const ocupacao = 2 * afastamento / (1 - reducao);
  const larguraQueCabe = .94 * Math.min(larguraBase, retRecProporcao * alturaBase) / ocupacao;
  const largura = Math.min(.755 * retRecTamanhoMaximo, larguraQueCabe) * tamanho / retRecTamanhoMaximo;
  let nivel = 0;
  let larguraAtual = largura;
  let distancia = 0;
  let alcance = largura / (2 * retRecProporcao);
  while (larguraAtual > retRecLarguraMinima) {
    nivel++;
    distancia += afastamento * larguraAtual / retRecProporcao;
    larguraAtual *= reducao;
    alcance = Math.max(alcance, distancia + larguraAtual / (2 * retRecProporcao));
  }
  const borda = alcance * retRecAmpliacaoVertical + retRecMargemVertical;
  const altura = Math.max(alturaBase, Math.ceil(2 * borda));
  const centro = Math.min(altura - borda, Math.max(borda, .49 * alturaBase));
  return {largura, alturaBase, altura, centro, nivel};
}

function retRecPercorrer(largura, reducao, afastamento, ultimo, visitar) {
  function visitarRetangulo(x, y, w, nivel) {
    const h = w / retRecProporcao;
    visitar(x, y, w, h, nivel);
    if (nivel === ultimo || w <= retRecLarguraMinima) return;
    for (const [dx, dy] of retRecDiagonais) {
      visitarRetangulo(x + dx * afastamento * w, y + dy * afastamento * h, reducao * w, nivel + 1);
    }
  }
  visitarRetangulo(0, 0, largura, 0);
}

function retRecMedidas(largura, reducao, geracao) {
  const w = largura * reducao ** geracao;
  return {atual:4 ** geracao, total:(4 ** (geracao + 1) - 1) / 3, w, h:w / retRecProporcao};
}

function retRecAvancar(dt, maximo) {
  retRec.tempo += dt * retRec.velocidade;
  if (retRec.tempo + 1e-9 < 1) return;
  retRec.tempo = Math.max(0, retRec.tempo - 1);
  if (retRec.geracao < maximo) retRec.geracao++;
  else if (retRec.repetir) retRec.geracao = 0;
  if (!retRec.repetir && retRec.geracao >= maximo) retRec.animando = false;
}

function setup() {
  retRecMontar();
  const canvas = createCanvas(...retRecTamanho());
  canvas.parent(retRecUI.plano);
  for (const el of document.querySelectorAll('body > main:empty')) el.remove();
  if (typeof describe === 'function') describe('Retângulos em fundo preto. Cada retângulo gera quatro cópias diagonais.');
  canvas.elt.tabIndex = 0;
  canvas.elt.setAttribute('aria-label','Plano da construção. Use as setas para deslocar a vista.');
  canvas.elt.addEventListener('keydown', event => {
    const passos = {ArrowLeft:[-20,0], ArrowRight:[20,0], ArrowUp:[0,-20], ArrowDown:[0,20]};
    const passo = passos[event.key];
    if (!passo) return;
    event.preventDefault();
    retRec.dx += passo[0];
    retRec.dy += passo[1];
    redraw();
  });
  canvas.elt.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    canvas.elt.setPointerCapture(event.pointerId);
    retRec.arrasto = {id:event.pointerId, x:event.clientX-retRec.dx, y:event.clientY-retRec.dy};
  });
  canvas.elt.addEventListener('pointermove', event => {
    if (retRec.arrasto?.id !== event.pointerId) return;
    retRec.dx = event.clientX - retRec.arrasto.x;
    retRec.dy = event.clientY - retRec.arrasto.y;
    redraw();
  });
  canvas.elt.addEventListener('lostpointercapture', () => {retRec.arrasto=null;});
  retRec.geracao = retRecMaximo();
  retRecConectar();
  retRecAtualizar();
  noLoop();
}

function retRecGeometria(w = width) {
  const alturaBase = Math.max(275, Math.round(.76 * w));
  return retRecQuadro(w, alturaBase, retRec.reducao, retRec.afastamento, retRec.tamanho);
}

function retRecTamanho() {
  const w = Math.max(1, retRecUI.plano.clientWidth);
  return [w, retRecGeometria(w).altura];
}

function retRecMaximo() { return retRecGeometria().nivel; }

function windowResized() {
  if (!retRecUI.plano) return;
  const completa = retRec.geracao === retRecMaximo() && !retRec.animando;
  resizeCanvas(...retRecTamanho(), true);
  retRec.geracao = completa ? retRecMaximo() : Math.min(retRec.geracao, retRecMaximo());
  retRecChave = '';
  retRecAtualizar();
  redraw();
}

function draw() {
  const quadro = retRecGeometria();
  if (height !== quadro.altura) resizeCanvas(width, quadro.altura, true);
  if (retRec.animando) {
    const antes = retRec.geracao;
    retRecAvancar(Math.min(.2, deltaTime / 1000), retRecMaximo());
    if (retRec.geracao !== antes || !retRec.animando) retRecAtualizar();
    if (!retRec.animando) noLoop();
  }
  const chave = [width,height,retRec.reducao,retRec.afastamento,retRec.tamanho,retRec.geracao,retRec.zoom,retRec.dx,retRec.dy].join('|');
  if (chave === retRecChave) return;
  retRecChave = chave;
  retRecDesenhar(quadro);
}

function retRecCor(x,y,h) {
  const s = .5 * Math.hypot(x, y - .01 * h);
  const intensidade = 100 + 155 * (s - .05 * h) / (.45 * h);
  const limitar = c => Math.max(0, Math.min(255, c));
  return [1.20 * intensidade, 470 - 1.75 * s, 375 - 1.75 * s].map(limitar);
}

function retRecDesenhar(quadro) {
  background(0);
  const ctx = drawingContext;
  ctx.save();
  ctx.translate(width / 2 + retRec.dx, quadro.centro + retRec.dy);
  ctx.scale(retRec.zoom, retRecAmpliacaoVertical * retRec.zoom);
  ctx.strokeStyle = 'rgba(0,0,0,0.980392)';
  ctx.lineWidth = .20;
  retRecPercorrer(quadro.largura, retRec.reducao, retRec.afastamento, retRec.geracao, (x,y,w,h) => {
    const rgb = retRecCor(x,y,quadro.alturaBase);
    ctx.fillStyle = 'rgba(' + rgb.join(',') + ',0.980392)';
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.strokeRect(x - w / 2, y - h / 2, w, h);
  });
  ctx.restore();
}

function retRecSlider(id, nome, min, max, passo) {
  return `<div class="po-slider"><label for="po-${id}">${nome}</label>
    <output id="po-${id}Valor" for="po-${id}"></output>
    <input id="po-${id}" type="range" min="${min}" max="${max}" step="${passo}"></div>`;
}

function retRecMontar() {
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
    <header><h1>Subdivisão Retangular Recursiva</h1><p>Altere a redução e o afastamento para acompanhar as quatro cópias diagonais que nascem de cada retângulo.</p></header>
    <div class="po-layout">
      <section class="po-card"><h2>Construção</h2><div id="po-plano"></div>
        <p class="po-note">Arraste a figura ou use as setas com o plano em foco.</p></section>
      <section class="po-card"><h2>Controles</h2>
        ${retRecSlider('reducao','Fator de redução',.50,.52,.005)}
        ${retRecSlider('afastamento','Afastamento',.40,.50,.01)}
        ${retRecSlider('tamanho','Tamanho',700,800,50)}
        ${retRecSlider('geracao','Geração visível',0,1,1)}
        <div class="po-row"><button id="po-play" type="button" class="po-play">Reproduzir</button>
          <button id="po-inicio" type="button">Ir à geração 0</button><button id="po-passo" type="button">Próxima geração</button></div>
        ${retRecSlider('velocidade','Velocidade da animação',.05,1,.05)}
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
        <dl><dt>Retângulos nesta geração</dt><dd id="po-atual"></dd><dt>Retângulos acumulados</dt><dd id="po-total"></dd>
          <dt>Largura × altura nesta geração</dt><dd id="po-dimensoes"></dd><dt>Última geração possível</dt><dd id="po-maximo"></dd></dl>
        <p>As medidas correspondem aos retângulos antes da ampliação vertical de 15%. A contagem inclui os retângulos sobrepostos.</p>
      </section>
      <section class="po-card"><h2>Regra de construção</h2>
        <p>O retângulo inicial tem proporção 3:2. Cada pai de largura <var>L</var> e altura <var>H</var> gera quatro cópias com dimensões <var>rL</var> e <var>rH</var>. Os centros das cópias são deslocados por ±<var>aL</var> na horizontal e ±<var>aH</var> na vertical. O pai é desenhado primeiro. Uma largura menor ou igual a 7,5 px encerra o ramo.</p>
        <p>O desenho é ampliado em 15% só no eixo vertical, incluindo a distância entre as cópias. O enquadramento inicial se ajusta à extensão da figura. Compare como a redução muda o tamanho dos filhos e como o afastamento muda a sobreposição.</p>
        <p>A 1,00×, a animação avança uma geração por segundo.</p>
        <p><a href="https://editor.p5js.org/ppbr/sketches/lfgcgcq5j" target="_blank" rel="noopener noreferrer">Abrir RectangleswithElipses_1a no editor p5.js</a></p>
      </section>
    </div>`;
  document.body.append(main);
  for (const el of main.querySelectorAll('[id^="po-"]')) retRecUI[el.id.slice(3)] = el;
}

function retRecAtualizar() {
  const fmt = (n, casas=0) => n.toLocaleString('pt-BR',{minimumFractionDigits:casas,maximumFractionDigits:casas});
  const maximo = retRecMaximo();
  const {atual,total,w,h} = retRecMedidas(retRecGeometria().largura,retRec.reducao,retRec.geracao);
  retRecUI.geracao.max = maximo;
  retRecUI.passo.disabled = retRec.geracao >= maximo;
  retRecUI.play.textContent = retRec.animando ? 'Pausar' : 'Reproduzir';
  retRecUI.repetir.checked = retRec.repetir;
  retRecUI.play.disabled = maximo === 0;
  for (const [id, casas, unidade] of [['reducao',3,''],['afastamento',2,''],['tamanho',0,''],['geracao',0,''],['velocidade',2,'×']]) {
    retRecUI[id].value = retRec[id];
    const valor = fmt(retRec[id],casas) + unidade;
    retRecUI[id + 'Valor'].textContent = valor;
    retRecUI[id].setAttribute('aria-valuetext', valor);
  }
  retRecUI.atual.textContent = fmt(atual);
  retRecUI.total.textContent = fmt(total);
  retRecUI.dimensoes.textContent = fmt(w,1) + ' × ' + fmt(h,1) + ' px';
  retRecUI.maximo.textContent = maximo;
  retRecUI.zoom.textContent = fmt(retRec.zoom * 100) + '%';
}

function retRecMudar(acao) {
  acao();
  retRecAtualizar();
  redraw();
}

function retRecIr(geracao) {
  retRec.geracao = Math.min(geracao,retRecMaximo());
  retRec.tempo = 0;
  retRec.animando = false;
  noLoop();
}

function retRecConectar() {
  retRecUI.download.href = retRecFonte || 'sketch.js';
  for (const id of ['reducao','afastamento','tamanho']) {
    retRecUI[id].oninput = () => retRecMudar(() => {
      const completa = retRec.geracao === retRecMaximo() && !retRec.animando;
      retRec[id] = retRecUI[id].valueAsNumber;
      retRecIr(completa ? retRecMaximo() : retRec.geracao);
    });
  }
  retRecUI.geracao.oninput = () => retRecMudar(() => retRecIr(retRecUI.geracao.valueAsNumber));
  retRecUI.velocidade.oninput = () => retRecMudar(() => {retRec.velocidade = retRecUI.velocidade.valueAsNumber;});
  retRecUI.repetir.onchange = () => retRecMudar(() => {retRec.repetir = retRecUI.repetir.checked;});
  retRecUI.play.onclick = () => retRecMudar(() => {
    if (retRec.animando) {
      retRec.animando=false;
      noLoop();
      return;
    }
    if (retRec.geracao === retRecMaximo()) retRecIr(0);
    retRec.animando=true;
    loop();
  });
  retRecUI.inicio.onclick = () => retRecMudar(() => retRecIr(0));
  retRecUI.passo.onclick = () => retRecMudar(() => retRecIr(retRec.geracao + 1));
  retRecUI.menos.onclick = () => retRecMudar(() => {retRec.zoom=Math.max(.4,retRec.zoom / 1.25);});
  retRecUI.mais.onclick = () => retRecMudar(() => {retRec.zoom=Math.min(6,retRec.zoom * 1.25);});
  retRecUI.centro.onclick = () => retRecMudar(() => Object.assign(retRec,{dx:0,dy:0,zoom:1}));
  retRecUI.repor.onclick = () => retRecMudar(() => {
    Object.assign(retRec,retRecInicial);
    retRecIr(retRecMaximo());
  });
  retRecUI.png.onclick = () => saveCanvas('subdivisao-retangular-recursiva','png');
}
