// Triângulo de Sierpiński por Espaço Negativo — sketch único, p5.js em modo global.
// Fonte: TrianglewithElipses_1, ppbr, 5Qh7utSo3.
const negTriFonte = typeof document === 'undefined' ? '' : document.currentScript?.src;
const negTriInicial = { modo:'original', fator:.85, reducao:.52, afastamento:1.75, tamanho:1200, velocidade:1, geracao:0, repetir:false, zoom:1, dx:0, dy:0 };
const negTri = {...negTriInicial, animando:false, tempo:0, arrasto:null};
const negTriUI = {};
const negTriRaiz3 = Math.sqrt(3);
const negTriLadoMinimo = 7.5;
const negTriTamanhoMaximo = 1200;
const negTriAmpliacao = 1.15;
const negTriDirecoes = [[0,-1],[-negTriRaiz3/2,.5],[negTriRaiz3/2,.5]];
let negTriChave = '';

function negTriLadoInicial(w, h, reducao, passo, tamanho) {
  const ocupacao = Math.max(1, passo / (1 - reducao));
  const ladoQueCabe = .94 * Math.min(w / negTriAmpliacao, h * negTriRaiz3 / 2) / ocupacao;
  return Math.min(negTriTamanhoMaximo, ladoQueCabe) * tamanho / negTriTamanhoMaximo;
}

function negTriProfundidade(lado, reducao) {
  let nivel = 0;
  while (lado > negTriLadoMinimo) {
    nivel++;
    lado *= reducao;
  }
  return nivel;
}

function negTriPercorrer(lado, reducao, passo, ultimo, visitar) {
  function visitarTriangulo(x, y, ladoAtual, nivel) {
    visitar(x, y, ladoAtual, nivel);
    if (nivel === ultimo || ladoAtual <= negTriLadoMinimo) return;
    const deslocamento = passo * ladoAtual / negTriRaiz3;
    for (const [dx, dy] of negTriDirecoes) {
      visitarTriangulo(x + dx * deslocamento, y + dy * deslocamento, reducao * ladoAtual, nivel + 1);
    }
  }
  visitarTriangulo(0, 0, lado, 0);
}

function negTriMedidas(lado, reducao, geracao) {
  const atual = 3 ** geracao;
  return { atual, total: (3 * atual - 1) / 2, removidos: (atual - 1) / 2,
    area: (.75) ** geracao, lado: lado * reducao ** geracao };
}

function negTriAvancar(dt, maximo) {
  negTri.tempo += dt * negTri.velocidade;
  if (negTri.tempo + 1e-9 < 1) return;
  negTri.tempo = Math.max(0, negTri.tempo - 1);
  if (negTri.geracao < maximo) negTri.geracao++;
  else if (negTri.repetir) negTri.geracao = 0;
  if (!negTri.repetir && negTri.geracao >= maximo) negTri.animando = false;
}

function setup() {
  negTriMontar();
  const canvas = createCanvas(...negTriTamanho());
  canvas.parent(negTriUI.plano);
  for (const el of document.querySelectorAll('body > main:empty')) el.remove();
  if (typeof describe === 'function') describe('Triângulos equiláteros em camadas ou triângulo de Sierpiński construído por remoções centrais.');
  canvas.elt.tabIndex = 0;
  canvas.elt.setAttribute('aria-label','Plano da construção. Use as setas para deslocar a vista.');
  canvas.elt.addEventListener('keydown', event => {
    const passos = {ArrowLeft:[-20,0], ArrowRight:[20,0], ArrowUp:[0,-20], ArrowDown:[0,20]};
    const passo = passos[event.key];
    if (!passo) return;
    event.preventDefault();
    negTri.dx += passo[0];
    negTri.dy += passo[1];
    redraw();
  });
  canvas.elt.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    canvas.elt.setPointerCapture(event.pointerId);
    negTri.arrasto = {id:event.pointerId, x:event.clientX-negTri.dx, y:event.clientY-negTri.dy};
  });
  canvas.elt.addEventListener('pointermove', event => {
    if (negTri.arrasto?.id !== event.pointerId) return;
    negTri.dx = event.clientX - negTri.arrasto.x;
    negTri.dy = event.clientY - negTri.arrasto.y;
    redraw();
  });
  canvas.elt.addEventListener('lostpointercapture', () => {negTri.arrasto=null;});
  negTri.geracao = negTriMaximo();
  negTriConectar();
  negTriAtualizar();
  noLoop();
}

function negTriTamanho() {
  const w = Math.max(1, negTriUI.plano.clientWidth);
  return [w, Math.max(275, Math.round(.76 * w))];
}

function negTriExato() { return negTri.modo === 'exato'; }

function negTriEscala() { return negTriExato() ? .5 : negTri.reducao; }

function negTriPasso() {
  return negTriExato() ? .5 : Math.SQRT2 * negTri.fator * negTri.afastamento;
}

function negTriLado() {
  return negTriLadoInicial(width, height, negTriEscala(), negTriPasso(), negTri.tamanho);
}

function negTriMaximo() { return negTriProfundidade(negTriLado(), negTriEscala()); }

function windowResized() {
  if (!negTriUI.plano) return;
  const completa = negTri.geracao === negTriMaximo() && !negTri.animando;
  resizeCanvas(...negTriTamanho(), true);
  negTri.geracao = completa ? negTriMaximo() : Math.min(negTri.geracao, negTriMaximo());
  negTriChave = '';
  negTriAtualizar();
  redraw();
}

function draw() {
  if (negTri.animando) {
    const antes = negTri.geracao;
    negTriAvancar(Math.min(.2, deltaTime / 1000), negTriMaximo());
    if (negTri.geracao !== antes || !negTri.animando) negTriAtualizar();
    if (!negTri.animando) noLoop();
  }
  const chave = [width,height,negTri.modo,negTri.fator,negTri.reducao,negTri.afastamento,negTri.tamanho,negTri.geracao,negTri.zoom,negTri.dx,negTri.dy].join('|');
  if (chave === negTriChave) return;
  negTriChave = chave;
  negTriDesenhar();
}

function negTriCor(x,y,h) {
  const s = .6 * Math.hypot(x, y + .10 * h);
  const vermelho = 50 + 155 * (s - .05 * h) / (.45 * h);
  const limitar = c => Math.max(0, Math.min(255, c));
  return [vermelho, 470 - 1.75 * s, 375 - 1.75 * s].map(limitar);
}

function negTriForma(ctx, x, y, lado, orientacao = 1) {
  const raio = orientacao * lado / negTriRaiz3;
  ctx.moveTo(x, y - raio);
  ctx.lineTo(x - lado / 2, y + raio / 2);
  ctx.lineTo(x + lado / 2, y + raio / 2);
  ctx.closePath();
}

function negTriDesenhar() {
  background(0);
  const ctx = drawingContext;
  const lado = negTriLado();
  ctx.save();
  ctx.translate(width / 2 + negTri.dx, .6 * height + negTri.dy);
  ctx.scale(negTriAmpliacao * negTri.zoom, negTriAmpliacao * negTri.zoom);
  if (negTriExato()) {
    // O recorte central tem o mesmo centro do triângulo pai, meia aresta e orientação invertida.
    ctx.beginPath();
    negTriForma(ctx, 0, 0, lado);
    if (negTri.geracao > 0) {
      negTriPercorrer(lado, .5, .5, negTri.geracao - 1, (x,y,pai) => {
        negTriForma(ctx, x, y, pai / 2, -1);
      });
    }
    ctx.fillStyle = '#b7ebc8';
    ctx.fill('evenodd');
  } else {
    ctx.strokeStyle = 'rgba(0,0,0,0.980392)';
    ctx.lineWidth = .25;
    negTriPercorrer(lado, negTriEscala(), negTriPasso(), negTri.geracao, (x,y,ladoAtual) => {
      const rgb = negTriCor(x,y,height);
      ctx.fillStyle = 'rgba(' + rgb.join(',') + ',0.666667)';
      ctx.beginPath();
      negTriForma(ctx, x, y, ladoAtual);
      ctx.fill();
      ctx.stroke();
    });
  }
  ctx.restore();
}

function negTriSlider(id, nome, min, max, passo) {
  return `<div class="po-slider"><label for="po-${id}">${nome}</label>
    <output id="po-${id}Valor" for="po-${id}"></output>
    <input id="po-${id}" type="range" min="${min}" max="${max}" step="${passo}"></div>`;
}

function negTriMontar() {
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
    .po select{width:100%;margin:.35rem 0 .65rem;padding:.45rem;background:#111923;color:#f5f8fc;border:1px solid #56708b;border-radius:5px;font:inherit}
    .po input[type=checkbox]{accent-color:#e6bc85}
  `;
  document.head.append(style);
  const main = document.createElement('main');
  main.className = 'po';
  main.innerHTML = `
    <header><h1>Triângulo de Sierpiński por Espaço Negativo</h1><p>Compare os vazios entre triângulos sobrepostos com o recorte central exato de Sierpiński.</p></header>
    <div class="po-layout">
      <section class="po-card"><h2>Construção</h2><div id="po-plano"></div>
        <p class="po-note">Arraste a figura ou use as setas com o plano em foco.</p></section>
      <section class="po-card"><h2>Controles</h2>
        <label for="po-modo">Construção</label>
        <select id="po-modo"><option value="original">Sketch original · Triângulos em camadas</option><option value="exato">Sierpiński · Recorte central exato</option></select>
        <div id="po-parametros">
          ${negTriSlider('fator','Fator de deslocamento',.5,1.2,.025)}
          ${negTriSlider('afastamento','Afastamento',.5,1.75,.25)}
          ${negTriSlider('reducao','Escala das cópias',.48,.52,.01)}
        </div>
        ${negTriSlider('tamanho','Tamanho',750,1200,50)}
        ${negTriSlider('geracao','Geração visível',0,1,1)}
        <div class="po-row"><button id="po-play" type="button" class="po-play">Reproduzir</button>
          <button id="po-inicio" type="button">Ir à geração 0</button><button id="po-passo" type="button">Próxima geração</button></div>
        ${negTriSlider('velocidade','Velocidade da animação',.05,1,.05)}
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
        <dl><dt>Triângulos nesta geração</dt><dd id="po-atual"></dd><dt id="po-totalRotulo"></dt><dd id="po-total"></dd>
          <dt id="po-areaRotulo">Fração de área mantida</dt><dd id="po-area"></dd>
          <dt>Lado nesta geração</dt><dd id="po-lado"></dd><dt>Última geração possível</dt><dd id="po-maximo"></dd></dl>
        <p>Os comprimentos são medidos antes da ampliação da vista.</p>
      </section>
      <section class="po-card"><h2>Regras de construção</h2>
        <p><strong>Sketch original.</strong> Cada triângulo recebe três cópias na direção dos vértices. A distância entre centros é √2 × fator × afastamento × raio circunscrito do pai. A escala das cópias determina seus lados.</p>
        <p><strong>Recorte central exato.</strong> Una os pontos médios e retire o triângulo invertido. Os três triângulos de canto têm metade do lado do pai. Na geração <var>g</var>, a área mantida é (3/4)<sup><var>g</var></sup> da inicial.</p>
        <p>Em ambos os modos, um lado menor ou igual a 7,5 px encerra o ramo. A 1,00×, a animação avança uma geração por segundo.</p>
        <p><a href="https://editor.p5js.org/ppbr/sketches/5Qh7utSo3" target="_blank" rel="noopener noreferrer">Abrir TrianglewithElipses_1 no editor p5.js</a></p>
      </section>
    </div>`;
  document.body.append(main);
  for (const el of main.querySelectorAll('[id^="po-"]')) negTriUI[el.id.slice(3)] = el;
}

function negTriAtualizar() {
  const fmt = (n, casas=0) => n.toLocaleString('pt-BR',{minimumFractionDigits:casas,maximumFractionDigits:casas});
  const maximo = negTriMaximo();
  const {atual,total,removidos,area,lado} = negTriMedidas(negTriLado(),negTriEscala(),negTri.geracao);
  const exato = negTriExato();
  negTriUI.modo.value = negTri.modo;
  negTriUI.parametros.hidden = exato;
  negTriUI.areaRotulo.hidden = negTriUI.area.hidden = !exato;
  negTriUI.area.textContent = fmt(100 * area,2) + '%';
  negTriUI.totalRotulo.textContent = exato ? 'Recortes acumulados' : 'Triângulos desenhados';
  negTriUI.geracao.max = maximo;
  negTriUI.passo.disabled = negTri.geracao >= maximo;
  negTriUI.play.textContent = negTri.animando ? 'Pausar' : 'Reproduzir';
  negTriUI.repetir.checked = negTri.repetir;
  negTriUI.play.disabled = maximo === 0;
  for (const [id, casas, unidade] of [['fator',3,''],['reducao',2,''],['afastamento',2,''],['tamanho',0,''],['geracao',0,''],['velocidade',2,'×']]) {
    negTriUI[id].value = negTri[id];
    const valor = fmt(negTri[id],casas) + unidade;
    negTriUI[id + 'Valor'].textContent = valor;
    negTriUI[id].setAttribute('aria-valuetext', valor);
  }
  negTriUI.atual.textContent = fmt(atual);
  negTriUI.total.textContent = fmt(exato ? removidos : total);
  negTriUI.lado.textContent = fmt(lado,1) + ' px';
  negTriUI.maximo.textContent = maximo;
  negTriUI.zoom.textContent = fmt(negTri.zoom * 100) + '%';
}

function negTriMudar(acao) {
  acao();
  negTriAtualizar();
  redraw();
}

function negTriIr(geracao) {
  negTri.geracao = Math.min(geracao,negTriMaximo());
  negTri.tempo = 0;
  negTri.animando = false;
  noLoop();
}

function negTriConectar() {
  negTriUI.download.href = negTriFonte || 'sketch.js';
  negTriUI.modo.onchange = () => negTriMudar(() => {
    negTri.modo = negTriUI.modo.value;
    negTriIr(negTri.geracao);
  });
  for (const id of ['fator','reducao','afastamento','tamanho']) {
    negTriUI[id].oninput = () => negTriMudar(() => {
      const completa = negTri.geracao === negTriMaximo() && !negTri.animando;
      negTri[id] = negTriUI[id].valueAsNumber;
      negTriIr(completa ? negTriMaximo() : negTri.geracao);
    });
  }
  negTriUI.geracao.oninput = () => negTriMudar(() => negTriIr(negTriUI.geracao.valueAsNumber));
  negTriUI.velocidade.oninput = () => negTriMudar(() => {negTri.velocidade = negTriUI.velocidade.valueAsNumber;});
  negTriUI.repetir.onchange = () => negTriMudar(() => {negTri.repetir = negTriUI.repetir.checked;});
  negTriUI.play.onclick = () => negTriMudar(() => {
    if (negTri.animando) {
      negTri.animando=false;
      noLoop();
      return;
    }
    if (negTri.geracao === negTriMaximo()) negTriIr(0);
    negTri.animando=true;
    loop();
  });
  negTriUI.inicio.onclick = () => negTriMudar(() => negTriIr(0));
  negTriUI.passo.onclick = () => negTriMudar(() => negTriIr(negTri.geracao + 1));
  negTriUI.menos.onclick = () => negTriMudar(() => {negTri.zoom=Math.max(.4,negTri.zoom / 1.25);});
  negTriUI.mais.onclick = () => negTriMudar(() => {negTri.zoom=Math.min(6,negTri.zoom * 1.25);});
  negTriUI.centro.onclick = () => negTriMudar(() => Object.assign(negTri,{dx:0,dy:0,zoom:1}));
  negTriUI.repor.onclick = () => negTriMudar(() => {
    Object.assign(negTri,negTriInicial);
    negTriIr(negTriMaximo());
  });
  negTriUI.png.onclick = () => saveCanvas('triangulo-sierpinski-espaco-negativo','png');
}
