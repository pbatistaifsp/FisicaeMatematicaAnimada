// Anti-floco Ortogonal com Simetria Quádrupla — sketch único, p5.js em modo global.
// Fonte: RectanglewithElipses_1, ppbr, fOyF8_S7Q.
const antiFlocoFonte = typeof document === 'undefined' ? '' : document.currentScript?.src;
const antiFlocoInicial = { fator:.80, reducao:.50, afastamento:.65, tamanho:1000, velocidade:1, geracao:0, repetir:false, zoom:1, dx:0, dy:0 };
const antiFloco = {...antiFlocoInicial, animando:false, tempo:0, arrasto:null};
const antiFlocoUI = {};
const antiFlocoProporcao = 3 / 2;
const antiFlocoLarguraMinima = 7.5;
const antiFlocoTamanhoMaximo = 1000;
const antiFlocoAmpliacaoVertical = 1.15;
const antiFlocoMargemVertical = 1;
const antiFlocoDiagonais = [[1,-1],[-1,-1],[1,1],[-1,1]];
let antiFlocoChave = '';

function antiFlocoQuadro(larguraBase, alturaBase, reducao, passo, tamanho) {
  const ocupacao = Math.max(1, 2 * passo / (1 - reducao));
  const larguraQueCabe = .94 * Math.min(larguraBase, antiFlocoProporcao * alturaBase) / ocupacao;
  const largura = Math.min(.7 * antiFlocoTamanhoMaximo, larguraQueCabe) * tamanho / antiFlocoTamanhoMaximo;
  let nivel = 0;
  let larguraAtual = largura;
  let distancia = 0;
  let alcance = largura / (2 * antiFlocoProporcao);
  while (larguraAtual > antiFlocoLarguraMinima) {
    nivel++;
    distancia += passo * larguraAtual / antiFlocoProporcao;
    larguraAtual *= reducao;
    alcance = Math.max(alcance, distancia + larguraAtual / (2 * antiFlocoProporcao));
  }
  const borda = alcance * antiFlocoAmpliacaoVertical + antiFlocoMargemVertical;
  const altura = Math.max(alturaBase, Math.ceil(2 * borda));
  const centro = altura / 2;
  return {largura, alturaBase, altura, centro, nivel};
}

function antiFlocoPercorrer(largura, reducao, passo, ultimo, visitar) {
  function visitarRetangulo(x, y, w, nivel) {
    const h = w / antiFlocoProporcao;
    visitar(x, y, w, h, nivel);
    if (nivel === ultimo || w <= antiFlocoLarguraMinima) return;
    for (const [dx, dy] of antiFlocoDiagonais) {
      visitarRetangulo(x + dx * passo * w, y + dy * passo * h, reducao * w, nivel + 1);
    }
  }
  visitarRetangulo(0, 0, largura, 0);
}

function antiFlocoMedidas(largura, reducao, geracao) {
  const w = largura * reducao ** geracao;
  return {atual:4 ** geracao, total:(4 ** (geracao + 1) - 1) / 3, w, h:w / antiFlocoProporcao};
}

function antiFlocoAvancar(dt, maximo) {
  antiFloco.tempo += dt * antiFloco.velocidade;
  if (antiFloco.tempo + 1e-9 < 1) return;
  antiFloco.tempo = Math.max(0, antiFloco.tempo - 1);
  if (antiFloco.geracao < maximo) antiFloco.geracao++;
  else if (antiFloco.repetir) antiFloco.geracao = 0;
  if (!antiFloco.repetir && antiFloco.geracao >= maximo) antiFloco.animando = false;
}

function setup() {
  antiFlocoMontar();
  const canvas = createCanvas(...antiFlocoTamanho());
  canvas.parent(antiFlocoUI.plano);
  for (const el of document.querySelectorAll('body > main:empty')) el.remove();
  if (typeof describe === 'function') describe('Retângulos semitransparentes sobre fundo preto com quatro cópias diagonais por retângulo.');
  canvas.elt.tabIndex = 0;
  canvas.elt.setAttribute('aria-label','Plano da construção. Use as setas para deslocar a vista.');
  canvas.elt.addEventListener('keydown', event => {
    const passos = {ArrowLeft:[-20,0], ArrowRight:[20,0], ArrowUp:[0,-20], ArrowDown:[0,20]};
    const passo = passos[event.key];
    if (!passo) return;
    event.preventDefault();
    antiFloco.dx += passo[0];
    antiFloco.dy += passo[1];
    redraw();
  });
  canvas.elt.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    canvas.elt.setPointerCapture(event.pointerId);
    antiFloco.arrasto = {id:event.pointerId, x:event.clientX-antiFloco.dx, y:event.clientY-antiFloco.dy};
  });
  canvas.elt.addEventListener('pointermove', event => {
    if (antiFloco.arrasto?.id !== event.pointerId) return;
    antiFloco.dx = event.clientX - antiFloco.arrasto.x;
    antiFloco.dy = event.clientY - antiFloco.arrasto.y;
    redraw();
  });
  canvas.elt.addEventListener('lostpointercapture', () => {antiFloco.arrasto=null;});
  antiFloco.geracao = antiFlocoMaximo();
  antiFlocoConectar();
  antiFlocoAtualizar();
  noLoop();
}

function antiFlocoPasso() {
  return antiFloco.fator * antiFloco.afastamento * Math.SQRT1_2;
}

function antiFlocoGeometria(w = width) {
  const alturaBase = Math.max(275, Math.round(.76 * w));
  return antiFlocoQuadro(w, alturaBase, antiFloco.reducao, antiFlocoPasso(), antiFloco.tamanho);
}

function antiFlocoTamanho() {
  const w = Math.max(1, antiFlocoUI.plano.clientWidth);
  return [w, antiFlocoGeometria(w).altura];
}

function antiFlocoMaximo() { return antiFlocoGeometria().nivel; }

function windowResized() {
  if (!antiFlocoUI.plano) return;
  const completa = antiFloco.geracao === antiFlocoMaximo() && !antiFloco.animando;
  resizeCanvas(...antiFlocoTamanho(), true);
  antiFloco.geracao = completa ? antiFlocoMaximo() : Math.min(antiFloco.geracao, antiFlocoMaximo());
  antiFlocoChave = '';
  antiFlocoAtualizar();
  redraw();
}

function draw() {
  const quadro = antiFlocoGeometria();
  if (height !== quadro.altura) resizeCanvas(width, quadro.altura, true);
  if (antiFloco.animando) {
    const antes = antiFloco.geracao;
    antiFlocoAvancar(Math.min(.2, deltaTime / 1000), antiFlocoMaximo());
    if (antiFloco.geracao !== antes || !antiFloco.animando) antiFlocoAtualizar();
    if (!antiFloco.animando) noLoop();
  }
  const chave = [width,height,antiFloco.fator,antiFloco.reducao,antiFloco.afastamento,antiFloco.tamanho,antiFloco.geracao,antiFloco.zoom,antiFloco.dx,antiFloco.dy].join('|');
  if (chave === antiFlocoChave) return;
  antiFlocoChave = chave;
  antiFlocoDesenhar(quadro);
}

function antiFlocoCor(x,y,h) {
  const s = .6 * Math.hypot(x, y);
  const vermelho = 50 + 155 * (s - .05 * h) / (.45 * h);
  const limitar = c => Math.max(0, Math.min(255, c));
  return [vermelho, 470 - 1.75 * s, 375 - 1.75 * s].map(limitar);
}

function antiFlocoDesenhar(quadro) {
  background(0);
  const ctx = drawingContext;
  ctx.save();
  ctx.translate(width / 2 + antiFloco.dx, quadro.centro + antiFloco.dy);
  ctx.scale(antiFloco.zoom, antiFlocoAmpliacaoVertical * antiFloco.zoom);
  ctx.strokeStyle = 'rgba(0,0,0,0.980392)';
  ctx.lineWidth = .25;
  antiFlocoPercorrer(quadro.largura, antiFloco.reducao, antiFlocoPasso(), antiFloco.geracao, (x,y,w,h) => {
    const rgb = antiFlocoCor(x,y,quadro.alturaBase);
    ctx.fillStyle = 'rgba(' + rgb.join(',') + ',0.666667)';
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.strokeRect(x - w / 2, y - h / 2, w, h);
  });
  ctx.restore();
}

function antiFlocoSlider(id, nome, min, max, passo) {
  return `<div class="po-slider"><label for="po-${id}">${nome}</label>
    <output id="po-${id}Valor" for="po-${id}"></output>
    <input id="po-${id}" type="range" min="${min}" max="${max}" step="${passo}"></div>`;
}

function antiFlocoMontar() {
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
    <header><h1>Anti-floco Ortogonal com Simetria Quádrupla</h1><p>Acompanhe as quatro ramificações diagonais e observe como a transparência torna visíveis as sobreposições.</p></header>
    <div class="po-layout">
      <section class="po-card"><h2>Construção</h2><div id="po-plano"></div>
        <p class="po-note">Arraste a figura ou use as setas com o plano em foco.</p></section>
      <section class="po-card"><h2>Controles</h2>
        ${antiFlocoSlider('fator','Fator',.80,1,.02)}
        ${antiFlocoSlider('reducao','Escala das cópias',.47,.50,.005)}
        ${antiFlocoSlider('afastamento','Afastamento',.50,.80,.025)}
        ${antiFlocoSlider('tamanho','Tamanho',750,1000,50)}
        ${antiFlocoSlider('geracao','Geração visível',0,1,1)}
        <div class="po-row"><button id="po-play" type="button" class="po-play">Reproduzir</button>
          <button id="po-inicio" type="button">Ir à geração 0</button><button id="po-passo" type="button">Próxima geração</button></div>
        ${antiFlocoSlider('velocidade','Velocidade da animação',.05,1,.05)}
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
          <dt>Largura × altura nesta geração</dt><dd id="po-dimensoes"></dd><dt>Última geração possível</dt><dd id="po-maximo"></dd><dt>Coeficiente de deslocamento</dt><dd id="po-deslocamento"></dd></dl>
        <p>As medidas correspondem aos retângulos antes da ampliação vertical de 15%. A contagem inclui os retângulos sobrepostos.</p>
      </section>
      <section class="po-card"><h2>Regra de construção</h2>
        <p>Um retângulo de largura <var>L</var> e altura <var>H</var> gera quatro cópias com dimensões <var>rL</var> e <var>rH</var>. Os centros das cópias ficam a ±<var>pL</var> e ±<var>pH</var> do centro do pai, com <var>p</var> = fator × afastamento / √2. Uma largura menor ou igual a 7,5 px encerra o ramo.</p>
        <p>Os quatro ramos são relacionados por reflexões nos eixos horizontal e vertical, cuja composição dá uma rotação de 180°. A ampliação vertical de 15% preserva essas reflexões. Varie o afastamento para observar como as regiões sobrepostas mudam.</p>
        <p>A 1,00×, a animação avança uma geração por segundo.</p>
        <p><a href="https://editor.p5js.org/ppbr/sketches/fOyF8_S7Q" target="_blank" rel="noopener noreferrer">Abrir RectanglewithElipses_1 no editor p5.js</a></p>
      </section>
    </div>`;
  document.body.append(main);
  for (const el of main.querySelectorAll('[id^="po-"]')) antiFlocoUI[el.id.slice(3)] = el;
}

function antiFlocoAtualizar() {
  const fmt = (n, casas=0) => n.toLocaleString('pt-BR',{minimumFractionDigits:casas,maximumFractionDigits:casas});
  const maximo = antiFlocoMaximo();
  const {atual,total,w,h} = antiFlocoMedidas(antiFlocoGeometria().largura,antiFloco.reducao,antiFloco.geracao);
  antiFlocoUI.geracao.max = maximo;
  antiFlocoUI.passo.disabled = antiFloco.geracao >= maximo;
  antiFlocoUI.play.textContent = antiFloco.animando ? 'Pausar' : 'Reproduzir';
  antiFlocoUI.repetir.checked = antiFloco.repetir;
  antiFlocoUI.play.disabled = maximo === 0;
  for (const [id, casas, unidade] of [['fator',2,''],['reducao',3,''],['afastamento',3,''],['tamanho',0,''],['geracao',0,''],['velocidade',2,'×']]) {
    antiFlocoUI[id].value = antiFloco[id];
    const valor = fmt(antiFloco[id],casas) + unidade;
    antiFlocoUI[id + 'Valor'].textContent = valor;
    antiFlocoUI[id].setAttribute('aria-valuetext', valor);
  }
  antiFlocoUI.atual.textContent = fmt(atual);
  antiFlocoUI.total.textContent = fmt(total);
  antiFlocoUI.dimensoes.textContent = fmt(w,1) + ' × ' + fmt(h,1) + ' px';
  antiFlocoUI.maximo.textContent = maximo;
  antiFlocoUI.deslocamento.textContent = fmt(antiFlocoPasso(),3);
  antiFlocoUI.zoom.textContent = fmt(antiFloco.zoom * 100) + '%';
}

function antiFlocoMudar(acao) {
  acao();
  antiFlocoAtualizar();
  redraw();
}

function antiFlocoIr(geracao) {
  antiFloco.geracao = Math.min(geracao,antiFlocoMaximo());
  antiFloco.tempo = 0;
  antiFloco.animando = false;
  noLoop();
}

function antiFlocoConectar() {
  antiFlocoUI.download.href = antiFlocoFonte || 'sketch.js';
  for (const id of ['fator','reducao','afastamento','tamanho']) {
    antiFlocoUI[id].oninput = () => antiFlocoMudar(() => {
      const completa = antiFloco.geracao === antiFlocoMaximo() && !antiFloco.animando;
      antiFloco[id] = antiFlocoUI[id].valueAsNumber;
      antiFlocoIr(completa ? antiFlocoMaximo() : antiFloco.geracao);
    });
  }
  antiFlocoUI.geracao.oninput = () => antiFlocoMudar(() => antiFlocoIr(antiFlocoUI.geracao.valueAsNumber));
  antiFlocoUI.velocidade.oninput = () => antiFlocoMudar(() => {antiFloco.velocidade = antiFlocoUI.velocidade.valueAsNumber;});
  antiFlocoUI.repetir.onchange = () => antiFlocoMudar(() => {antiFloco.repetir = antiFlocoUI.repetir.checked;});
  antiFlocoUI.play.onclick = () => antiFlocoMudar(() => {
    if (antiFloco.animando) {
      antiFloco.animando=false;
      noLoop();
      return;
    }
    if (antiFloco.geracao === antiFlocoMaximo()) antiFlocoIr(0);
    antiFloco.animando=true;
    loop();
  });
  antiFlocoUI.inicio.onclick = () => antiFlocoMudar(() => antiFlocoIr(0));
  antiFlocoUI.passo.onclick = () => antiFlocoMudar(() => antiFlocoIr(antiFloco.geracao + 1));
  antiFlocoUI.menos.onclick = () => antiFlocoMudar(() => {antiFloco.zoom=Math.max(.4,antiFloco.zoom / 1.25);});
  antiFlocoUI.mais.onclick = () => antiFlocoMudar(() => {antiFloco.zoom=Math.min(6,antiFloco.zoom * 1.25);});
  antiFlocoUI.centro.onclick = () => antiFlocoMudar(() => Object.assign(antiFloco,{dx:0,dy:0,zoom:1}));
  antiFlocoUI.repor.onclick = () => antiFlocoMudar(() => {
    Object.assign(antiFloco,antiFlocoInicial);
    antiFlocoIr(antiFlocoMaximo());
  });
  antiFlocoUI.png.onclick = () => saveCanvas('anti-floco-ortogonal','png');
}
