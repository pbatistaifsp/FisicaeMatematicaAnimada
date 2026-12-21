// Subdivisão Triangular Recursiva — sketch único, p5.js em modo global.
// Fonte: TrianglewithElipses_1a, ppbr, WaS36U6Ap.
const triRecFonte = typeof document === 'undefined' ? '' : document.currentScript?.src;
const triRecInicial = { reducao:.65, afastamento:.60, tamanho:1500, velocidade:1, geracao:0, repetir:false, zoom:1, dx:0, dy:0 };
const triRec = {...triRecInicial, animando:false, tempo:0, arrasto:null};
const triRecUI = {};
const triRecRaiz3 = Math.sqrt(3);
const triRecLadoMinimo = 7.5;
const triRecTamanhoMaximo = 1500;
const triRecAmpliacao = 1.15;
const triRecDirecoes = [[0,-1],[-triRecRaiz3/2,.5],[triRecRaiz3/2,.5]];
let triRecChave = '';

function triRecLadoInicial(w, h, reducao, afastamento, tamanho) {
  const ocupacao = Math.max(1, 2 * afastamento / (1 - reducao));
  const ladoQueCabe = .98 * Math.min(w / triRecAmpliacao, h * triRecRaiz3 / 2) / ocupacao;
  return Math.min(.85 * triRecTamanhoMaximo, ladoQueCabe) * tamanho / triRecTamanhoMaximo;
}

function triRecProfundidade(lado, reducao) {
  let nivel = 0;
  while (lado > triRecLadoMinimo) {
    nivel++;
    lado *= reducao;
  }
  return nivel;
}

function triRecPercorrer(lado, reducao, afastamento, ultimo, visitar) {
  function visitarTriangulo(x, y, ladoAtual, nivel) {
    visitar(x, y, ladoAtual, nivel);
    if (nivel === ultimo || ladoAtual <= triRecLadoMinimo) return;
    const deslocamento = 2 * afastamento * ladoAtual / triRecRaiz3;
    for (const [dx, dy] of triRecDirecoes) {
      visitarTriangulo(x + dx * deslocamento, y + dy * deslocamento, reducao * ladoAtual, nivel + 1);
    }
  }
  visitarTriangulo(0, 0, lado, 0);
}

function triRecMedidas(lado, reducao, geracao) {
  return { atual:3 ** geracao, total:(3 ** (geracao + 1) - 1) / 2, lado:lado * reducao ** geracao };
}

function triRecAvancar(dt, maximo) {
  triRec.tempo += dt * triRec.velocidade;
  if (triRec.tempo + 1e-9 < 1) return;
  triRec.tempo = Math.max(0, triRec.tempo - 1);
  if (triRec.geracao < maximo) triRec.geracao++;
  else if (triRec.repetir) triRec.geracao = 0;
  if (!triRec.repetir && triRec.geracao >= maximo) triRec.animando = false;
}

function setup() {
  triRecMontar();
  const canvas = createCanvas(...triRecTamanho());
  canvas.parent(triRecUI.plano);
  for (const el of document.querySelectorAll('body > main:empty')) el.remove();
  if (typeof describe === 'function') describe('Sobreposição de triângulos equiláteros em fundo preto. Cada triângulo gera três filhos.');
  canvas.elt.tabIndex = 0;
  canvas.elt.setAttribute('aria-label','Plano da construção. Use as setas para deslocar a vista.');
  canvas.elt.addEventListener('keydown', event => {
    const passos = {ArrowLeft:[-20,0], ArrowRight:[20,0], ArrowUp:[0,-20], ArrowDown:[0,20]};
    const passo = passos[event.key];
    if (!passo) return;
    event.preventDefault();
    triRec.dx += passo[0];
    triRec.dy += passo[1];
    redraw();
  });
  canvas.elt.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    canvas.elt.setPointerCapture(event.pointerId);
    triRec.arrasto = {id:event.pointerId, x:event.clientX-triRec.dx, y:event.clientY-triRec.dy};
  });
  canvas.elt.addEventListener('pointermove', event => {
    if (triRec.arrasto?.id !== event.pointerId) return;
    triRec.dx = event.clientX - triRec.arrasto.x;
    triRec.dy = event.clientY - triRec.arrasto.y;
    redraw();
  });
  canvas.elt.addEventListener('lostpointercapture', () => {triRec.arrasto=null;});
  triRec.geracao = triRecMaximo();
  triRecConectar();
  triRecAtualizar();
  noLoop();
}

function triRecTamanho() {
  const w = Math.max(1, triRecUI.plano.clientWidth);
  return [w, Math.max(275, Math.round(.76 * w))];
}

function triRecLado() {
  return triRecLadoInicial(width, height, triRec.reducao, triRec.afastamento, triRec.tamanho);
}

function triRecMaximo() { return triRecProfundidade(triRecLado(), triRec.reducao); }

function windowResized() {
  if (!triRecUI.plano) return;
  const completa = triRec.geracao === triRecMaximo() && !triRec.animando;
  resizeCanvas(...triRecTamanho(), true);
  triRec.geracao = completa ? triRecMaximo() : Math.min(triRec.geracao, triRecMaximo());
  triRecChave = '';
  triRecAtualizar();
  redraw();
}

function draw() {
  if (triRec.animando) {
    const antes = triRec.geracao;
    triRecAvancar(Math.min(.2, deltaTime / 1000), triRecMaximo());
    if (triRec.geracao !== antes || !triRec.animando) triRecAtualizar();
    if (!triRec.animando) noLoop();
  }
  const chave = [width,height,triRec.reducao,triRec.afastamento,triRec.tamanho,triRec.geracao,triRec.zoom,triRec.dx,triRec.dy].join('|');
  if (chave === triRecChave) return;
  triRecChave = chave;
  triRecDesenhar();
}

function triRecCor(x,y,h) {
  const s = .5 * Math.hypot(x, y + .075 * h);
  const intensidade = 100 + 155 * (s - .05 * h) / (.45 * h);
  const limitar = c => Math.max(0, Math.min(255, c));
  return [1.20 * intensidade, 470 - 1.75 * s, 375 - 1.75 * s].map(limitar);
}

function triRecDesenhar() {
  background(0);
  const ctx = drawingContext;
  ctx.save();
  ctx.translate(width / 2 + triRec.dx, .575 * height + triRec.dy);
  ctx.scale(triRecAmpliacao * triRec.zoom, triRecAmpliacao * triRec.zoom);
  ctx.strokeStyle = 'rgba(0,0,0,0.980392)';
  ctx.lineWidth = .20;
  triRecPercorrer(triRecLado(), triRec.reducao, triRec.afastamento, triRec.geracao, (x,y,lado) => {
    const raio = lado / triRecRaiz3;
    const rgb = triRecCor(x,y,height);
    ctx.fillStyle = 'rgba(' + rgb.join(',') + ',0.980392)';
    ctx.beginPath();
    ctx.moveTo(x, y - raio);
    ctx.lineTo(x - lado / 2, y + raio / 2);
    ctx.lineTo(x + lado / 2, y + raio / 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });
  ctx.restore();
}

function triRecSlider(id, nome, min, max, passo) {
  return `<div class="po-slider"><label for="po-${id}">${nome}</label>
    <output id="po-${id}Valor" for="po-${id}"></output>
    <input id="po-${id}" type="range" min="${min}" max="${max}" step="${passo}"></div>`;
}

function triRecMontar() {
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
    <header><h1>Subdivisão Triangular Recursiva</h1><p>Altere a redução e o afastamento para acompanhar como três cópias nascem de cada triângulo equilátero.</p></header>
    <div class="po-layout">
      <section class="po-card"><h2>Construção</h2><div id="po-plano"></div>
        <p class="po-note">Arraste a figura ou use as setas com o plano em foco.</p></section>
      <section class="po-card"><h2>Controles</h2>
        ${triRecSlider('reducao','Fator de redução',.55,.65,.01)}
        ${triRecSlider('afastamento','Afastamento',.30,.90,.05)}
        ${triRecSlider('tamanho','Tamanho',1000,1500,50)}
        ${triRecSlider('geracao','Geração visível',0,1,1)}
        <div class="po-row"><button id="po-play" type="button" class="po-play">Reproduzir</button>
          <button id="po-inicio" type="button">Ir à geração 0</button><button id="po-passo" type="button">Próxima geração</button></div>
        ${triRecSlider('velocidade','Velocidade da animação',.05,1,.05)}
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
        <dl><dt>Triângulos nesta geração</dt><dd id="po-atual"></dd><dt>Triângulos acumulados</dt><dd id="po-total"></dd>
          <dt>Lado nesta geração</dt><dd id="po-lado"></dd><dt>Última geração possível</dt><dd id="po-maximo"></dd></dl>
        <p>Os comprimentos são medidos antes da ampliação da vista. A contagem inclui os triângulos sobrepostos.</p>
      </section>
      <section class="po-card"><h2>Regra de construção</h2>
        <p>Um triângulo de lado <var>L</var> tem raio circunscrito <var>L</var>/√3. Cada filho tem lado <var>rL</var>, em que <var>r</var> é o fator de redução, e seu centro fica a <var>2aL</var>/√3 do centro do pai, em que <var>a</var> é o afastamento. O triângulo é desenhado antes de seus descendentes. Um lado menor ou igual a 7,5 px encerra o ramo.</p>
        <p>Compare o que acontece ao variar apenas o afastamento e depois apenas a redução. O enquadramento acompanha esses parâmetros para manter a figura na tela.</p>
        <p>A 1,00×, a animação avança uma geração por segundo.</p>
        <p><a href="https://editor.p5js.org/ppbr/sketches/WaS36U6Ap" target="_blank" rel="noopener noreferrer">Abrir TrianglewithElipses_1a no editor p5.js</a></p>
      </section>
    </div>`;
  document.body.append(main);
  for (const el of main.querySelectorAll('[id^="po-"]')) triRecUI[el.id.slice(3)] = el;
}

function triRecAtualizar() {
  const fmt = (n, casas=0) => n.toLocaleString('pt-BR',{minimumFractionDigits:casas,maximumFractionDigits:casas});
  const maximo = triRecMaximo();
  const {atual,total,lado} = triRecMedidas(triRecLado(),triRec.reducao,triRec.geracao);
  triRecUI.geracao.max = maximo;
  triRecUI.passo.disabled = triRec.geracao >= maximo;
  triRecUI.play.textContent = triRec.animando ? 'Pausar' : 'Reproduzir';
  triRecUI.repetir.checked = triRec.repetir;
  triRecUI.play.disabled = maximo === 0;
  for (const [id, casas, unidade] of [['reducao',2,''],['afastamento',2,''],['tamanho',0,''],['geracao',0,''],['velocidade',2,'×']]) {
    triRecUI[id].value = triRec[id];
    const valor = fmt(triRec[id],casas) + unidade;
    triRecUI[id + 'Valor'].textContent = valor;
    triRecUI[id].setAttribute('aria-valuetext', valor);
  }
  triRecUI.atual.textContent = fmt(atual);
  triRecUI.total.textContent = fmt(total);
  triRecUI.lado.textContent = fmt(lado,1) + ' px';
  triRecUI.maximo.textContent = maximo;
  triRecUI.zoom.textContent = fmt(triRec.zoom * 100) + '%';
}

function triRecMudar(acao) {
  acao();
  triRecAtualizar();
  redraw();
}

function triRecIr(geracao) {
  triRec.geracao = Math.min(geracao,triRecMaximo());
  triRec.tempo = 0;
  triRec.animando = false;
  noLoop();
}

function triRecConectar() {
  triRecUI.download.href = triRecFonte || 'sketch.js';
  for (const id of ['reducao','afastamento','tamanho']) {
    triRecUI[id].oninput = () => triRecMudar(() => {
      const completa = triRec.geracao === triRecMaximo() && !triRec.animando;
      triRec[id] = triRecUI[id].valueAsNumber;
      triRecIr(completa ? triRecMaximo() : triRec.geracao);
    });
  }
  triRecUI.geracao.oninput = () => triRecMudar(() => triRecIr(triRecUI.geracao.valueAsNumber));
  triRecUI.velocidade.oninput = () => triRecMudar(() => {triRec.velocidade = triRecUI.velocidade.valueAsNumber;});
  triRecUI.repetir.onchange = () => triRecMudar(() => {triRec.repetir = triRecUI.repetir.checked;});
  triRecUI.play.onclick = () => triRecMudar(() => {
    if (triRec.animando) {
      triRec.animando=false;
      noLoop();
      return;
    }
    if (triRec.geracao === triRecMaximo()) triRecIr(0);
    triRec.animando=true;
    loop();
  });
  triRecUI.inicio.onclick = () => triRecMudar(() => triRecIr(0));
  triRecUI.passo.onclick = () => triRecMudar(() => triRecIr(triRec.geracao + 1));
  triRecUI.menos.onclick = () => triRecMudar(() => {triRec.zoom=Math.max(.4,triRec.zoom / 1.25);});
  triRecUI.mais.onclick = () => triRecMudar(() => {triRec.zoom=Math.min(6,triRec.zoom * 1.25);});
  triRecUI.centro.onclick = () => triRecMudar(() => Object.assign(triRec,{dx:0,dy:0,zoom:1}));
  triRecUI.repor.onclick = () => triRecMudar(() => {
    Object.assign(triRec,triRecInicial);
    triRecIr(triRecMaximo());
  });
  triRecUI.png.onclick = () => saveCanvas('subdivisao-triangular-recursiva','png');
}
