// Subdivisão Heptagonal Recursiva — p5.js em modo global.
// Modo original adaptado de HeptagonwithElipses_1, ppbr (t94GvuAeq).
const recursivoFonte = typeof document === 'undefined' ? '' : document.currentScript?.src;
const recursivoInicial = {
  fator:1, reducao:.40, afastamento:.75, tamanho:500, espessura:.357,
  poligonos:false, bordas:true, preto:true, gradiente:true, semente:10,
  velocidade:1, geracao:0, repetir:false, zoom:1, dx:0, dy:0
};
const recursivo = {...recursivoInicial, animando:false, tempo:0, arrasto:null};
const recursivoUI = {};
const recursivoLarguraMinima = 10;
const recursivoLimitePecas = 30000;
const numeroDeLados = 7;
const vertices = Array.from({length:numeroDeLados}, (_, i) => {
  const angulo = i * 2 * Math.PI / numeroDeLados;
  return [Math.cos(angulo),Math.sin(angulo)];
});
// Preserva a ordem de sobreposição do sketch original.
const ramos = [0,1,6,2,5,3,4].map(i => vertices[i]);
let recursivoChave = '';
let recursivoChavePecas = '';
let recursivoPecas = [];

function recursivoNivelMaximo(diametro, reducao) {
  let nivel = 0;
  while (diametro > recursivoLarguraMinima) {
    diametro *= reducao;
    nivel++;
  }
  return nivel;
}

function recursivoPercorrer(diametro, reducao, deslocamento, ultimo, visitar) {
  function visitarElipse(x, y, d, nivel) {
    visitar(x, y, d, nivel);
    if (nivel === ultimo || d <= recursivoLarguraMinima) return;
    for (const [dx, dy] of ramos) {
      visitarElipse(x + dx * deslocamento * d, y + dy * deslocamento * d, reducao * d, nivel + 1);
    }
  }
  visitarElipse(0, 0, diametro, 0);
}

function recursivoMedidas(diametro, reducao, geracao) {
  return {
    atual:numeroDeLados ** geracao,
    total:(numeroDeLados ** (geracao + 1) - 1) / (numeroDeLados - 1),
    diametro:diametro * reducao ** geracao
  };
}

function recursivoAvancar(dt, maximo) {
  recursivo.tempo += dt * recursivo.velocidade;
  if (recursivo.tempo + 1e-9 < 1) return;
  recursivo.tempo = Math.max(0, recursivo.tempo - 1);
  if (recursivo.geracao < maximo) recursivo.geracao++;
  else if (recursivo.repetir) recursivo.geracao = 0;
  if (!recursivo.repetir && recursivo.geracao >= maximo) recursivo.animando = false;
}

function setup() {
  recursivoMontar();
  const canvas = createCanvas(...recursivoTamanho());
  canvas.parent(recursivoUI.plano);
  // p5.js cria um contêiner vazio quando o canvas ainda não tem um elemento pai.
  document.querySelector('body > main:empty')?.remove();
  if (typeof describe === 'function') describe('Mosaico de círculos ou heptágonos regulares, com sete ramos por peça.');
  canvas.elt.tabIndex = 0;
  canvas.elt.setAttribute('aria-label','Plano da construção. Use as setas para deslocar a vista.');
  canvas.elt.addEventListener('keydown', event => {
    const passos = {ArrowLeft:[-20,0], ArrowRight:[20,0], ArrowUp:[0,-20], ArrowDown:[0,20]};
    const passo = passos[event.key];
    if (!passo) return;
    event.preventDefault();
    recursivo.dx += passo[0];
    recursivo.dy += passo[1];
    redraw();
  });
  canvas.elt.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    canvas.elt.setPointerCapture(event.pointerId);
    recursivo.arrasto = {id:event.pointerId, x:event.clientX-recursivo.dx, y:event.clientY-recursivo.dy};
  });
  canvas.elt.addEventListener('pointermove', event => {
    if (recursivo.arrasto?.id !== event.pointerId) return;
    recursivo.dx = event.clientX - recursivo.arrasto.x;
    recursivo.dy = event.clientY - recursivo.arrasto.y;
    redraw();
  });
  canvas.elt.addEventListener('lostpointercapture', () => {recursivo.arrasto=null;});
  recursivo.geracao = recursivoMaximo();
  recursivoConectar();
  recursivoAtualizar();
  noLoop();
}

function recursivoDiametro() {
  return .75 * recursivo.tamanho;
}

function recursivoTamanho() {
  const w = Math.max(1, recursivoUI.plano.clientWidth);
  return [w, Math.max(285, Math.round(.81 * w))];
}

function recursivoMaximo() {
  let limite = recursivoNivelMaximo(recursivoDiametro(), recursivo.reducao);
  while (recursivoMedidas(1,1,limite).total > recursivoLimitePecas) limite--;
  return limite;
}

function windowResized() {
  if (!recursivoUI.plano) return;
  resizeCanvas(...recursivoTamanho(), true);
  recursivoChave = '';
  recursivoAtualizar();
  redraw();
}

function draw() {
  if (recursivo.animando) {
    const antes = recursivo.geracao;
    recursivoAvancar(Math.min(.2, deltaTime / 1000), recursivoMaximo());
    if (recursivo.geracao !== antes || !recursivo.animando) recursivoAtualizar();
    if (!recursivo.animando) noLoop();
  }
  const chave = [width,height,recursivo.fator,recursivo.reducao,recursivo.afastamento,recursivo.tamanho,recursivo.espessura,recursivo.poligonos,recursivo.bordas,recursivo.preto,recursivo.gradiente,recursivo.semente,recursivo.geracao,recursivo.zoom,recursivo.dx,recursivo.dy].join('|');
  if (chave === recursivoChave) return;
  recursivoChave = chave;
  recursivoDesenhar();
}

function recursivoCorHorizontal(x, altura) {
  const intensidade = 25 + 230 * (x - .25*altura) / (.70*altura);
  const limitar = canal => Math.max(0, Math.min(255, canal));
  return [1.5*intensidade, 470-.5*x, 375-.5*x, 250].map(limitar);
}

function recursivoAtualizarPecas() {
  const d = recursivoDiametro();
  const {reducao,afastamento,fator,semente,gradiente} = recursivo;
  const alturaReferencia = Math.max(1, Math.floor(.98 * windowHeight));
  const centroX = windowWidth / 2;
  const chave = [d,reducao,afastamento,fator,semente,gradiente,
    gradiente ? alturaReferencia : 0, gradiente ? centroX : 0].join('|');
  if (chave === recursivoChavePecas) return;
  recursivoChavePecas = chave;
  recursivoPecas = [];
  randomSeed(semente);
  const c1 = [150,10,200], c2 = [10,255,250], c3 = [250,60,20];
  recursivoPercorrer(d,reducao,fator*afastamento,recursivoMaximo(),(x,y,diametro,nivel) => {
    let rgba;
    if (gradiente) rgba = recursivoCorHorizontal(centroX+x,alturaReferencia);
    else {
      const primeiro = random() < .5;
      const t = random();
      const origem = primeiro ? c1 : c2;
      const destino = primeiro ? c2 : c3;
      rgba = origem.map((canal, i) => canal + (destino[i]-canal)*t);
      rgba.push(Math.max(50, Math.min(255, randomGaussian(200,25))));
    }
    const [r,g,b,a] = rgba;
    recursivoPecas.push({x,y,raio:diametro/2,nivel,cor:`rgba(${r},${g},${b},${a/255})`});
  });
}

function recursivoDesenhar() {
  const alcance = recursivoDiametro() * Math.max(.5, recursivo.fator * recursivo.afastamento / (1-recursivo.reducao));
  const escala = Math.min(1, .45 * Math.min(width,height) / alcance) * recursivo.zoom;
  background(recursivo.preto ? 0 : 248);
  const ctx = drawingContext;
  ctx.save();
  ctx.translate(width/2 + recursivo.dx,height/2 + recursivo.dy);
  ctx.scale(escala,escala);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(50,50,50,0.980392)';
  ctx.lineWidth = recursivo.espessura / escala;
  recursivoAtualizarPecas();
  for (const {x,y,raio,nivel,cor} of recursivoPecas) {
    if (nivel > recursivo.geracao) continue;
    ctx.beginPath();
    if (recursivo.poligonos) {
      for (const [dx,dy] of vertices) ctx.lineTo(x+raio*dx,y+raio*dy);
      ctx.closePath();
    } else ctx.arc(x,y,raio,0,2*Math.PI);
    ctx.fillStyle = cor;
    ctx.fill();
    if (recursivo.bordas) ctx.stroke();
  }
  ctx.restore();
}

function recursivoSlider(id, nome, min, max, passo) {
  return `<div class="po-slider"><label for="po-${id}">${nome}</label>
    <output id="po-${id}Valor" for="po-${id}"></output>
    <input id="po-${id}" type="range" min="${min}" max="${max}" step="${passo}"></div>`;
}

function recursivoMontar() {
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
    .po [hidden]{display:none !important}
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
    <header><h1>Subdivisão Heptagonal Recursiva</h1><p>Explore como sete cópias menores formam um padrão recursivo com simetria heptagonal.</p></header>
    <div class="po-layout">
      <section class="po-card"><h2>Construção</h2><div id="po-plano"></div>
        <p class="po-note">Arraste a figura ou use as setas com o plano em foco.</p></section>
      <section class="po-card"><h2>Controles</h2>
        ${recursivoSlider('tamanho','Tamanho da figura inicial',400,500,20)}
        ${recursivoSlider('fator','Fator de deslocamento',.75,1.25,.05)}
        ${recursivoSlider('reducao','Escala das cópias',.40,.485,.005)}
        ${recursivoSlider('afastamento','Afastamento',.45,.75,.05)}
        ${recursivoSlider('geracao','Geração visível',0,1,1)}
        <div class="po-row"><button id="po-play" type="button" class="po-play">Reproduzir</button>
          <button id="po-inicio" type="button">Ir à geração 0</button><button id="po-passo" type="button">Próxima geração</button></div>
        ${recursivoSlider('velocidade','Velocidade da animação',.05,1,.05)}
        <label><input type="checkbox" id="po-repetir"> Repetir animação</label>
        <details><summary>Peças e cores</summary>
          ${recursivoSlider('espessura','Espessura dos contornos',.1,2,.001)}
          <div class="po-row">
            <label><input type="checkbox" id="po-poligonos"> Heptágonos regulares</label>
            <label><input type="checkbox" id="po-bordas"> Exibir contornos</label>
            <label><input type="checkbox" id="po-preto"> Fundo preto</label>
            <label><input type="checkbox" id="po-gradiente"> Gradiente horizontal do original</label>
            <button id="po-paleta" type="button">Novas cores Bauhaus</button>
          </div>
        </details>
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
        <dl><dt>Ramos por peça</dt><dd id="po-ramos"></dd>
          <dt>Peças nesta geração</dt><dd id="po-atual"></dd><dt>Peças acumuladas</dt><dd id="po-total"></dd>
          <dt>Diâmetro nesta geração</dt><dd id="po-dimensoes"></dd><dt>Última geração disponível</dt><dd id="po-maximo"></dd></dl>
        <p id="po-limite" hidden>Limite de 30.000 peças aplicado.</p>
      </section>
      <section class="po-card"><h2>Regra de construção</h2>
        <p>Os centros das cópias ficam nos vértices de um heptágono regular. Para uma peça de diâmetro <var>D</var>, cada cópia tem diâmetro <var>qD</var> e fica a uma distância <var>fsD</var> do centro da peça anterior. <var>q</var> é a escala, <var>f</var> é o fator de deslocamento e <var>s</var> é o afastamento.</p>
        <p>O diâmetro inicial é 0,75 vezes o tamanho selecionado. O ramo termina ao atingir diâmetro de 10 unidades ou menos, respeitando o limite original de 30.000 peças.</p>
        <p>Os sete ramos estão separados por ângulos de 360°/7. A geração <var>n</var> tem 7<sup><var>n</var></sup> peças. Selecione a geração 2 e confira as 49 peças. Varie o afastamento e observe como mudam as sobreposições.</p>
        <p>A 1,00×, a animação avança uma geração por segundo.</p>
        <p><a href="https://editor.p5js.org/ppbr/sketches/t94GvuAeq" target="_blank" rel="noopener noreferrer">Abrir o sketch original no editor p5.js</a></p>
      </section>
    </div>`;
  document.body.append(main);
  for (const el of main.querySelectorAll('[id^="po-"]')) recursivoUI[el.id.slice(3)] = el;
}

function recursivoAtualizar() {
  const fmt = (n, casas=0) => n.toLocaleString('pt-BR',{minimumFractionDigits:casas,maximumFractionDigits:casas});
  const maximo = recursivoMaximo();
  const {atual,total,diametro} = recursivoMedidas(recursivoDiametro(),recursivo.reducao,recursivo.geracao);
  recursivoUI.geracao.max = maximo;
  recursivoUI.passo.disabled = recursivo.geracao >= maximo;
  recursivoUI.play.textContent = recursivo.animando ? 'Pausar' : 'Reproduzir';
  recursivoUI.repetir.checked = recursivo.repetir;
  recursivoUI.play.disabled = maximo === 0;
  for (const [id, casas, unidade] of [['fator',2,''],['reducao',3,''],['afastamento',2,''],['espessura',3,' px'],['tamanho',0,''],['geracao',0,''],['velocidade',2,'×']]) {
    recursivoUI[id].value = recursivo[id];
    const valor = fmt(recursivo[id],casas) + unidade;
    recursivoUI[id + 'Valor'].textContent = valor;
    recursivoUI[id].setAttribute('aria-valuetext', valor);
  }
  recursivoUI.atual.textContent = fmt(atual);
  recursivoUI.total.textContent = fmt(total);
  recursivoUI.dimensoes.textContent = fmt(diametro,2) + ' u';
  recursivoUI.maximo.textContent = maximo;
  recursivoUI.ramos.textContent = numeroDeLados;
  for (const id of ['poligonos','bordas','gradiente','preto']) recursivoUI[id].checked = recursivo[id];
  recursivoUI.limite.hidden = maximo >= recursivoNivelMaximo(recursivoDiametro(),recursivo.reducao);
  recursivoUI.zoom.textContent = fmt(recursivo.zoom * 100) + '%';
}

function recursivoMudar(acao) {
  acao();
  recursivoAtualizar();
  redraw();
}

function recursivoIr(geracao) {
  recursivo.geracao = Math.min(geracao,recursivoMaximo());
  recursivo.tempo = 0;
  recursivo.animando = false;
  noLoop();
}

function recursivoConectar() {
  recursivoUI.download.href = recursivoFonte || 'sketch.js';
  for (const id of ['fator','reducao','afastamento','tamanho']) {
    recursivoUI[id].oninput = () => recursivoMudar(() => {
      const completa = recursivo.geracao === recursivoMaximo() && !recursivo.animando;
      recursivo[id] = recursivoUI[id].valueAsNumber;
      recursivoIr(completa ? recursivoMaximo() : recursivo.geracao);
    });
  }
  recursivoUI.espessura.oninput = () => recursivoMudar(() => {recursivo.espessura = recursivoUI.espessura.valueAsNumber;});
  for (const id of ['poligonos','bordas','gradiente','preto']) {
    recursivoUI[id].onchange = () => recursivoMudar(() => {recursivo[id] = recursivoUI[id].checked;});
  }
  recursivoUI.paleta.onclick = () => recursivoMudar(() => {
    recursivo.semente++;
    recursivo.gradiente = false;
  });
  recursivoUI.geracao.oninput = () => recursivoMudar(() => recursivoIr(recursivoUI.geracao.valueAsNumber));
  recursivoUI.velocidade.oninput = () => recursivoMudar(() => {recursivo.velocidade = recursivoUI.velocidade.valueAsNumber;});
  recursivoUI.repetir.onchange = () => recursivoMudar(() => {recursivo.repetir = recursivoUI.repetir.checked;});
  recursivoUI.play.onclick = () => recursivoMudar(() => {
    if (recursivo.animando) {
      recursivo.animando=false;
      noLoop();
      return;
    }
    if (recursivo.geracao === recursivoMaximo()) recursivoIr(0);
    recursivo.animando=true;
    loop();
  });
  recursivoUI.inicio.onclick = () => recursivoMudar(() => recursivoIr(0));
  recursivoUI.passo.onclick = () => recursivoMudar(() => recursivoIr(recursivo.geracao + 1));
  recursivoUI.menos.onclick = () => recursivoMudar(() => {recursivo.zoom=Math.max(.4,recursivo.zoom / 1.25);});
  recursivoUI.mais.onclick = () => recursivoMudar(() => {recursivo.zoom=Math.min(6,recursivo.zoom * 1.25);});
  recursivoUI.centro.onclick = () => recursivoMudar(() => Object.assign(recursivo,{dx:0,dy:0,zoom:1}));
  recursivoUI.repor.onclick = () => recursivoMudar(() => {
    Object.assign(recursivo,recursivoInicial);
    recursivoIr(recursivoMaximo());
  });
  recursivoUI.png.onclick = () => saveCanvas('subdivisao-heptagonal-recursiva','png');
}
