// Ilha de Minkowski Invertida — p5.js em modo global.
// Modo original adaptado de OctogonwithElipses_2a, ppbr (E82N1Q5u_).
const octogonalFonte = typeof document === 'undefined' ? '' : document.currentScript?.src;
const octogonalInicial = {
  modo:'ilha', reducao:.40, afastamento:.25, tamanho:850, paleta:'horizontal',
  velocidade:1, geracao:0, repetir:false, zoom:1, dx:0, dy:0
};
const octogonal = {...octogonalInicial, animando:false, tempo:0, arrasto:null};
const octogonalUI = {};
const octogonalLarguraMinima = 20;
const diagonal = 2.25 * Math.SQRT1_2;
const fronteiraNivelLimite = 4;
// Coordenadas em quartos de segmento, com o desvio positivo apontado para dentro.
const geradorMinkowski = [[1,0],[1,1],[2,1],[2,0],[2,-1],[3,-1],[3,0]];
const verticesOctogono = Array.from({length:8}, (_, i) => [
  Math.cos(i * Math.PI / 4), -Math.sin(i * Math.PI / 4)
]);
// Ordem de sobreposição e amplificação diagonal do sketch original.
const octogonalRamos = [
  [-1,0], [1,0], [0,-1], [0,1],
  [-diagonal,diagonal], [diagonal,-diagonal], [-diagonal,-diagonal], [diagonal,diagonal]
];
let octogonalChave = '';

function fronteiraVertices(raio, geracao) {
  const pontos = verticesOctogono.map(([x,y]) => [raio*x, raio*y]);
  const resultado = [];
  function dividir(x, y, xf, yf, nivel) {
    if (nivel === 0) {
      resultado.push([x,y]);
      return;
    }
    const dx = (xf-x)/4;
    const dy = (yf-y)/4;
    let anteriorX = x;
    let anteriorY = y;
    // Com a ordem dos vértices usada aqui, (dy, -dx) aponta para o interior.
    for (const [avanco, normal] of geradorMinkowski) {
      const proximoX = x + avanco*dx + normal*dy;
      const proximoY = y + avanco*dy - normal*dx;
      dividir(anteriorX,anteriorY,proximoX,proximoY,nivel-1);
      anteriorX = proximoX;
      anteriorY = proximoY;
    }
    dividir(anteriorX,anteriorY,xf,yf,nivel-1);
  }
  pontos.forEach(([x,y], i) => dividir(x,y,...pontos[(i+1)%pontos.length],geracao));
  return resultado;
}

function octogonalNivelMaximo(diametro, reducao) {
  let nivel = 0;
  while (diametro > octogonalLarguraMinima) {
    diametro *= reducao;
    nivel++;
  }
  return nivel;
}

function octogonalPercorrer(diametro, reducao, afastamento, ultimo, visitar) {
  function visitarElipse(x, y, d, nivel) {
    visitar(x, y, d, nivel);
    if (nivel === ultimo || d <= octogonalLarguraMinima) return;
    for (const [dx, dy] of octogonalRamos) {
      visitarElipse(x + dx * afastamento * d, y + dy * afastamento * d, reducao * d, nivel + 1);
    }
  }
  visitarElipse(0, 0, diametro, 0);
}

function octogonalMedidas(diametro, reducao, geracao) {
  return {
    atual:8 ** geracao,
    total:(8 ** (geracao + 1) - 1) / 7,
    diametro:diametro * reducao ** geracao
  };
}

function octogonalAvancar(dt, maximo) {
  octogonal.tempo += dt * octogonal.velocidade;
  if (octogonal.tempo + 1e-9 < 1) return;
  octogonal.tempo = Math.max(0, octogonal.tempo - 1);
  if (octogonal.geracao < maximo) octogonal.geracao++;
  else if (octogonal.repetir) octogonal.geracao = 0;
  if (!octogonal.repetir && octogonal.geracao >= maximo) octogonal.animando = false;
}

function setup() {
  octogonalMontar();
  const canvas = createCanvas(...octogonalTamanho());
  canvas.parent(octogonalUI.plano);
  // p5.js cria um contêiner vazio quando o canvas ainda não tem um elemento pai.
  document.querySelector('body > main:empty')?.remove();
  if (typeof describe === 'function') describe('Octógono com fronteira de Minkowski ou fractal de círculos do sketch original.');
  canvas.elt.tabIndex = 0;
  canvas.elt.setAttribute('aria-label','Plano da construção. Use as setas para deslocar a vista.');
  canvas.elt.addEventListener('keydown', event => {
    const passos = {ArrowLeft:[-20,0], ArrowRight:[20,0], ArrowUp:[0,-20], ArrowDown:[0,20]};
    const passo = passos[event.key];
    if (!passo) return;
    event.preventDefault();
    octogonal.dx += passo[0];
    octogonal.dy += passo[1];
    redraw();
  });
  canvas.elt.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    canvas.elt.setPointerCapture(event.pointerId);
    octogonal.arrasto = {id:event.pointerId, x:event.clientX-octogonal.dx, y:event.clientY-octogonal.dy};
  });
  canvas.elt.addEventListener('pointermove', event => {
    if (octogonal.arrasto?.id !== event.pointerId) return;
    octogonal.dx = event.clientX - octogonal.arrasto.x;
    octogonal.dy = event.clientY - octogonal.arrasto.y;
    redraw();
  });
  canvas.elt.addEventListener('lostpointercapture', () => {octogonal.arrasto=null;});
  octogonalConectar();
  octogonalAtualizar();
  noLoop();
}

function octogonalDiametro() {
  return octogonal.tamanho;
}

function octogonalTamanho() {
  const w = Math.max(1, octogonalUI.plano.clientWidth);
  return [w, Math.max(285, Math.round(.81 * w))];
}

function octogonalMaximo() {
  if (octogonal.modo === 'ilha') return fronteiraNivelLimite;
  return octogonalNivelMaximo(octogonalDiametro(), octogonal.reducao);
}

function windowResized() {
  if (!octogonalUI.plano) return;
  resizeCanvas(...octogonalTamanho(), true);
  octogonalChave = '';
  octogonalAtualizar();
  redraw();
}

function draw() {
  if (octogonal.animando) {
    const antes = octogonal.geracao;
    octogonalAvancar(Math.min(.2, deltaTime / 1000), octogonalMaximo());
    if (octogonal.geracao !== antes || !octogonal.animando) octogonalAtualizar();
    if (!octogonal.animando) noLoop();
  }
  const chave = [width,height,octogonal.modo,octogonal.reducao,octogonal.afastamento,octogonal.tamanho,octogonal.paleta,octogonal.geracao,octogonal.zoom,octogonal.dx,octogonal.dy].join('|');
  if (chave === octogonalChave) return;
  octogonalChave = chave;
  octogonalDesenhar();
}

function octogonalAlcance(d, q, a) {
  let deslocamento = 0;
  let alcance = d / 2;
  while (d > octogonalLarguraMinima) {
    deslocamento += diagonal * a * d;
    d *= q;
    alcance = Math.max(alcance, deslocamento + d/2);
  }
  return alcance;
}

function octogonalCor(x, y, horizontal, w, h) {
  const limitar = canal => Math.max(0, Math.min(255, canal));
  if (horizontal) {
    const absoluto = x + w/2;
    const intensidade = 25 + 230 * (absoluto - .25*h) / (.70*h);
    return [1.5*intensidade, 470-.5*absoluto, 375-.5*absoluto, 250].map(limitar);
  }
  const s = .6 * Math.hypot(x,y);
  const intensidade = 50 + 155 * (s - .05*h) / (.45*h);
  return [intensidade,470-1.75*s,375-1.75*s,170].map(limitar);
}

function octogonalDesenhar() {
  const d = octogonalDiametro();
  const ilha = octogonal.modo === 'ilha';
  const horizontal = octogonal.paleta === 'horizontal';
  const alcance = ilha ? d/2 + d*Math.sin(Math.PI/8)/3 : octogonalAlcance(d,octogonal.reducao,octogonal.afastamento);
  const escala = Math.min(1,.47 * Math.min(width,height) / alcance) * octogonal.zoom;
  background(0);
  const ctx = drawingContext;
  ctx.save();
  ctx.translate(width/2 + octogonal.dx,height/2 + octogonal.dy);
  ctx.scale(escala,escala);
  ctx.lineJoin = 'round';
  if (ilha) {
    ctx.beginPath();
    for (const [x,y] of fronteiraVertices(d/2,octogonal.geracao)) ctx.lineTo(x,y);
    ctx.closePath();
    ctx.fillStyle = '#143d46';
    ctx.strokeStyle = '#77e5d0';
    ctx.lineWidth = 1.35 / escala;
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.strokeStyle = horizontal ? 'rgba(50,50,50,0.980392)' : 'rgba(0,0,0,0.980392)';
    ctx.lineWidth = horizontal ? .357 : .25;
    octogonalPercorrer(d,octogonal.reducao,octogonal.afastamento,octogonal.geracao,(x,y,diametro) => {
      const [r,g,b,a] = octogonalCor(x,y,horizontal,width,height);
      ctx.fillStyle = `rgba(${r},${g},${b},${a/255})`;
      ctx.beginPath();
      ctx.arc(x,y,diametro/2,0,2*Math.PI);
      ctx.fill();
      ctx.stroke();
    });
  }
  ctx.restore();
}

function octogonalSlider(id, nome, min, max, passo) {
  return `<div class="po-slider"><label for="po-${id}">${nome}</label>
    <output id="po-${id}Valor" for="po-${id}"></output>
    <input id="po-${id}" type="range" min="${min}" max="${max}" step="${passo}"></div>`;
}

function octogonalMontar() {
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
    .po select{display:block;width:100%;margin:.3rem 0 .75rem;padding:.5rem;border-radius:6px;font:inherit;background:#213449;color:#eef5f7}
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
    <header><h1>Ilha de Minkowski Invertida</h1><p>Acompanhe a formação de degraus retangulares na fronteira de um octógono regular e explore a ramificação de círculos do sketch original.</p></header>
    <div class="po-layout">
      <section class="po-card"><h2>Construção</h2><div id="po-plano"></div>
        <p class="po-note">Arraste a figura ou use as setas com o plano em foco.</p></section>
      <section class="po-card"><h2>Controles</h2>
        <label for="po-modo">Construção exibida</label>
        <select id="po-modo"><option value="ilha">Ilha de Minkowski Invertida</option><option value="original">Fractal octogonal original</option></select>
        ${octogonalSlider('tamanho','Diâmetro inicial',550,850,10)}
        <div id="po-originalControle" hidden>
          ${octogonalSlider('reducao','Escala das cópias',.40,.45,.01)}
          ${octogonalSlider('afastamento','Afastamento',.20,.30,.01)}
          <label for="po-paleta">Paleta</label>
          <select id="po-paleta"><option value="horizontal">Gradiente horizontal</option><option value="radial">Gradiente radial</option></select>
        </div>
        ${octogonalSlider('geracao','Geração visível',0,1,1)}
        <div class="po-row"><button id="po-play" type="button" class="po-play">Reproduzir</button>
          <button id="po-inicio" type="button">Ir à geração 0</button><button id="po-passo" type="button">Próxima geração</button></div>
        ${octogonalSlider('velocidade','Velocidade da animação',.05,1,.05)}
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
        <div id="po-dadosIlha">
          <dl><dt>Segmentos na fronteira</dt><dd id="po-segmentos"></dd>
            <dt>Comprimento de um segmento</dt><dd id="po-segmento"></dd>
            <dt>Perímetro</dt><dd id="po-perimetro"></dd></dl>
        </div>
        <div id="po-dadosOriginal" hidden>
          <dl><dt>Peças nesta geração</dt><dd id="po-atual"></dd><dt>Peças acumuladas</dt><dd id="po-total"></dd>
            <dt>Diâmetro nesta geração</dt><dd id="po-dimensoes"></dd><dt>Última geração disponível</dt><dd id="po-maximo"></dd></dl>
        </div>
      </section>
      <section class="po-card"><h2>Regra de construção</h2>
        <div id="po-regraIlha">
          <p>Parta de um octógono regular. A cada etapa, substitua cada segmento por oito segmentos ortogonais com um quarto do comprimento. Na orientação usada aqui, o primeiro degrau vai para dentro e o segundo vai para fora.</p>
          <p>Para um lado inicial de comprimento <var>L</var>, a geração <var>n</var> tem 8 × 8<sup><var>n</var></sup> segmentos de comprimento <var>L</var>/4<sup><var>n</var></sup>. Avance uma geração e verifique que o perímetro dobra. Amplie a figura para identificar os novos degraus.</p>
          <p><a href="https://faculty.washington.edu/seattle/Fractals-2008/Intro-to-Fractals.pdf#page=19" target="_blank" rel="noopener noreferrer">Referência para o gerador de Minkowski</a></p>
        </div>
        <div id="po-regraOriginal" hidden>
          <p>Cada círculo de diâmetro <var>D</var> gera oito círculos de diâmetro <var>qD</var>. Os centros das quatro cópias axiais ficam a <var>aD</var> do centro do círculo pai. Os centros das quatro cópias diagonais ficam a 2,25<var>aD</var>. <var>q</var> é a escala e <var>a</var> é o afastamento.</p>
          <p>O ramo termina quando o diâmetro chega a 20 unidades ou menos. Ajuste o afastamento na geração 1 para distinguir as cópias axiais das diagonais. Alterne a paleta para observar as sobreposições.</p>
        </div>
        <p>A 1,00×, a animação avança uma geração por segundo.</p>
        <p><a href="https://editor.p5js.org/ppbr/sketches/E82N1Q5u_" target="_blank" rel="noopener noreferrer">Abrir o sketch original no editor p5.js</a></p>
      </section>
    </div>`;
  document.body.append(main);
  for (const el of main.querySelectorAll('[id^="po-"]')) octogonalUI[el.id.slice(3)] = el;
}

function octogonalAtualizar() {
  const fmt = (n, casas=0) => n.toLocaleString('pt-BR',{minimumFractionDigits:casas,maximumFractionDigits:casas});
  const maximo = octogonalMaximo();
  const {atual,total,diametro} = octogonalMedidas(octogonalDiametro(),octogonal.reducao,octogonal.geracao);
  octogonalUI.geracao.max = maximo;
  octogonalUI.passo.disabled = octogonal.geracao >= maximo;
  octogonalUI.play.textContent = octogonal.animando ? 'Pausar' : 'Reproduzir';
  octogonalUI.repetir.checked = octogonal.repetir;
  octogonalUI.play.disabled = maximo === 0;
  for (const [id, casas, unidade] of [['reducao',3,''],['afastamento',2,''],['tamanho',0,''],['geracao',0,''],['velocidade',2,'×']]) {
    octogonalUI[id].value = octogonal[id];
    const valor = fmt(octogonal[id],casas) + unidade;
    octogonalUI[id + 'Valor'].textContent = valor;
    octogonalUI[id].setAttribute('aria-valuetext', valor);
  }
  octogonalUI.atual.textContent = fmt(atual);
  octogonalUI.total.textContent = fmt(total);
  octogonalUI.dimensoes.textContent = fmt(diametro,2) + ' u';
  octogonalUI.maximo.textContent = maximo;
  const ilha = octogonal.modo === 'ilha';
  octogonalUI.modo.value = octogonal.modo;
  octogonalUI.paleta.value = octogonal.paleta;
  for (const id of ['originalControle','regraOriginal','dadosOriginal']) octogonalUI[id].hidden = ilha;
  for (const id of ['regraIlha','dadosIlha']) octogonalUI[id].hidden = !ilha;
  const segmentos = 8 * 8 ** octogonal.geracao;
  const comprimento = octogonalDiametro() * Math.sin(Math.PI / 8) / 4 ** octogonal.geracao;
  octogonalUI.segmentos.textContent = fmt(segmentos);
  octogonalUI.segmento.textContent = fmt(comprimento,2) + ' u';
  octogonalUI.perimetro.textContent = fmt(segmentos*comprimento,2) + ' u';
  octogonalUI.zoom.textContent = fmt(octogonal.zoom * 100) + '%';
}

function octogonalMudar(acao) {
  acao();
  octogonalAtualizar();
  redraw();
}

function octogonalIr(geracao) {
  octogonal.geracao = Math.min(geracao,octogonalMaximo());
  octogonal.tempo = 0;
  octogonal.animando = false;
  noLoop();
}

function octogonalConectar() {
  octogonalUI.download.href = octogonalFonte || 'sketch.js';
  for (const id of ['reducao','afastamento','tamanho']) {
    octogonalUI[id].oninput = () => octogonalMudar(() => {
      const completa = octogonal.geracao === octogonalMaximo() && !octogonal.animando;
      octogonal[id] = octogonalUI[id].valueAsNumber;
      octogonalIr(completa ? octogonalMaximo() : octogonal.geracao);
    });
  }
  octogonalUI.modo.onchange = () => octogonalMudar(() => {
    octogonal.modo = octogonalUI.modo.value;
    Object.assign(octogonal,{dx:0,dy:0,zoom:1});
    octogonalIr(octogonal.modo === 'ilha' ? 0 : octogonalMaximo());
  });
  octogonalUI.paleta.onchange = () => octogonalMudar(() => {octogonal.paleta = octogonalUI.paleta.value;});
  octogonalUI.geracao.oninput = () => octogonalMudar(() => octogonalIr(octogonalUI.geracao.valueAsNumber));
  octogonalUI.velocidade.oninput = () => octogonalMudar(() => {octogonal.velocidade = octogonalUI.velocidade.valueAsNumber;});
  octogonalUI.repetir.onchange = () => octogonalMudar(() => {octogonal.repetir = octogonalUI.repetir.checked;});
  octogonalUI.play.onclick = () => octogonalMudar(() => {
    if (octogonal.animando) {
      octogonal.animando=false;
      noLoop();
      return;
    }
    if (octogonal.geracao === octogonalMaximo()) octogonalIr(0);
    octogonal.animando=true;
    loop();
  });
  octogonalUI.inicio.onclick = () => octogonalMudar(() => octogonalIr(0));
  octogonalUI.passo.onclick = () => octogonalMudar(() => octogonalIr(octogonal.geracao + 1));
  octogonalUI.menos.onclick = () => octogonalMudar(() => {octogonal.zoom=Math.max(.4,octogonal.zoom / 1.25);});
  octogonalUI.mais.onclick = () => octogonalMudar(() => {octogonal.zoom=Math.min(6,octogonal.zoom * 1.25);});
  octogonalUI.centro.onclick = () => octogonalMudar(() => Object.assign(octogonal,{dx:0,dy:0,zoom:1}));
  octogonalUI.repor.onclick = () => octogonalMudar(() => {
    Object.assign(octogonal,octogonalInicial);
    octogonalIr(octogonalInicial.geracao);
  });
  octogonalUI.png.onclick = () => saveCanvas('ilha-de-minkowski-invertida','png');
}
