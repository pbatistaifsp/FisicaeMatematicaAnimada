// Fractal Heptagonal com Fronteira Dentada — p5.js em modo global.
// Modo original adaptado de HeptagonwithElipses_1a, ppbr (ac2CiDve5).
const heptagonalFonte = typeof document === 'undefined' ? '' : document.currentScript?.src;
const heptagonalInicial = {
  modo:'dentada', reducao:.45, afastamento:.50, tamanho:750, espessura:.2,
  heptagonos:false, bordas:true, preto:true, radial:false, semente:10,
  velocidade:1, geracao:0, repetir:false, zoom:1, dx:0, dy:0
};
const heptagonal = {...heptagonalInicial, animando:false, tempo:0, arrasto:null};
const heptagonalUI = {};
const heptagonalLarguraMinima = 7.5;
const heptagonalAlturaPaleta = 840;
const heptagonalLimitePecas = 30000;
const fronteiraNivelLimite = 6;
const heptagonalRamos = Array.from({length:7}, (_, i) => [
  Math.cos(i * 2 * Math.PI / 7), -Math.sin(i * 2 * Math.PI / 7)
]);
let heptagonalChave = '';
let heptagonalChavePecas = '';
let heptagonalPecas = [];

function fronteiraVertices(raio, geracao) {
  const pontos = heptagonalRamos.map(([x,y]) => [raio*x, raio*y]);
  const resultado = [];
  function dividir(x, y, xf, yf, nivel) {
    if (nivel === 0) {
      resultado.push([x,y]);
      return;
    }
    const dx = (xf-x)/3;
    const dy = (yf-y)/3;
    const ax = x+dx;
    const ay = y+dy;
    const bx = x+2*dx;
    const by = y+2*dy;
    // Os vértices têm área orientada negativa no canvas. A normal à esquerda é externa.
    const px = x+1.5*dx-Math.sqrt(3)*dy/2;
    const py = y+1.5*dy+Math.sqrt(3)*dx/2;
    dividir(x,y,ax,ay,nivel-1);
    dividir(ax,ay,px,py,nivel-1);
    dividir(px,py,bx,by,nivel-1);
    dividir(bx,by,xf,yf,nivel-1);
  }
  pontos.forEach(([x,y], i) => dividir(x,y,...pontos[(i+1)%pontos.length],geracao));
  return resultado;
}

function heptagonalNivelMaximo(diametro, reducao) {
  let nivel = 0;
  while (diametro > heptagonalLarguraMinima) {
    diametro *= reducao;
    nivel++;
  }
  return nivel;
}

function heptagonalPercorrer(diametro, reducao, afastamento, ultimo, visitar) {
  function visitarElipse(x, y, d, nivel) {
    visitar(x, y, d, nivel);
    if (nivel === ultimo || d <= heptagonalLarguraMinima) return;
    for (const [dx, dy] of heptagonalRamos) {
      visitarElipse(x + dx * afastamento * d, y + dy * afastamento * d, reducao * d, nivel + 1);
    }
  }
  visitarElipse(0, 0, diametro, 0);
}

function heptagonalMedidas(diametro, reducao, geracao) {
  return {
    atual:7 ** geracao,
    total:(7 ** (geracao + 1) - 1) / 6,
    diametro:diametro * reducao ** geracao
  };
}

function heptagonalAvancar(dt, maximo) {
  heptagonal.tempo += dt * heptagonal.velocidade;
  if (heptagonal.tempo + 1e-9 < 1) return;
  heptagonal.tempo = Math.max(0, heptagonal.tempo - 1);
  if (heptagonal.geracao < maximo) heptagonal.geracao++;
  else if (heptagonal.repetir) heptagonal.geracao = 0;
  if (!heptagonal.repetir && heptagonal.geracao >= maximo) heptagonal.animando = false;
}

function setup() {
  heptagonalMontar();
  const canvas = createCanvas(...heptagonalTamanho());
  canvas.parent(heptagonalUI.plano);
  // p5.js cria um contêiner vazio quando o canvas ainda não tem um elemento pai.
  document.querySelector('body > main:empty')?.remove();
  if (typeof describe === 'function') describe('Heptágono regular com fronteira dentada ou mosaico do sketch original. O seletor alterna a construção.');
  canvas.elt.tabIndex = 0;
  canvas.elt.setAttribute('aria-label','Plano da construção. Use as setas para deslocar a vista.');
  canvas.elt.addEventListener('keydown', event => {
    const passos = {ArrowLeft:[-20,0], ArrowRight:[20,0], ArrowUp:[0,-20], ArrowDown:[0,20]};
    const passo = passos[event.key];
    if (!passo) return;
    event.preventDefault();
    heptagonal.dx += passo[0];
    heptagonal.dy += passo[1];
    redraw();
  });
  canvas.elt.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    canvas.elt.setPointerCapture(event.pointerId);
    heptagonal.arrasto = {id:event.pointerId, x:event.clientX-heptagonal.dx, y:event.clientY-heptagonal.dy};
  });
  canvas.elt.addEventListener('pointermove', event => {
    if (heptagonal.arrasto?.id !== event.pointerId) return;
    heptagonal.dx = event.clientX - heptagonal.arrasto.x;
    heptagonal.dy = event.clientY - heptagonal.arrasto.y;
    redraw();
  });
  canvas.elt.addEventListener('lostpointercapture', () => {heptagonal.arrasto=null;});
  heptagonalConectar();
  heptagonalAtualizar();
  noLoop();
}

function heptagonalDiametro() {
  return .755 * heptagonal.tamanho;
}

function heptagonalTamanho() {
  const w = Math.max(1, heptagonalUI.plano.clientWidth);
  return [w, Math.max(285, Math.round(.81 * w))];
}

function heptagonalMaximo() {
  if (heptagonal.modo === 'dentada') return fronteiraNivelLimite;
  let limite = heptagonalNivelMaximo(heptagonalDiametro(), heptagonal.reducao);
  while (heptagonalMedidas(1,1,limite).total > heptagonalLimitePecas) limite--;
  return limite;
}

function windowResized() {
  if (!heptagonalUI.plano) return;
  resizeCanvas(...heptagonalTamanho(), true);
  heptagonalChave = '';
  heptagonalAtualizar();
  redraw();
}

function draw() {
  if (heptagonal.animando) {
    const antes = heptagonal.geracao;
    heptagonalAvancar(Math.min(.2, deltaTime / 1000), heptagonalMaximo());
    if (heptagonal.geracao !== antes || !heptagonal.animando) heptagonalAtualizar();
    if (!heptagonal.animando) noLoop();
  }
  const chave = [width,height,heptagonal.modo,heptagonal.reducao,heptagonal.afastamento,heptagonal.tamanho,heptagonal.espessura,heptagonal.heptagonos,heptagonal.bordas,heptagonal.preto,heptagonal.radial,heptagonal.semente,heptagonal.geracao,heptagonal.zoom,heptagonal.dx,heptagonal.dy].join('|');
  if (chave === heptagonalChave) return;
  heptagonalChave = chave;
  heptagonalDesenhar();
}

function heptagonalCor(x, y) {
  const s = .5 * Math.hypot(x, y);
  const intensidade = 100 + 155 * (s - .05 * heptagonalAlturaPaleta) / (.45 * heptagonalAlturaPaleta);
  const limitar = canal => Math.max(0, Math.min(255, canal));
  return [1.20 * intensidade, 470 - 1.75*s, 375 - 1.75*s, 250].map(limitar);
}

function heptagonalAtualizarPecas() {
  const d = heptagonalDiametro();
  const {reducao,afastamento,semente,radial} = heptagonal;
  const chave = [d,reducao,afastamento,semente,radial].join('|');
  if (chave === heptagonalChavePecas) return;
  heptagonalChavePecas = chave;
  heptagonalPecas = [];
  randomSeed(semente);
  const c1 = [150,10,200], c2 = [10,255,250], c3 = [250,60,20];
  heptagonalPercorrer(d,reducao,afastamento,heptagonalMaximo(),(x,y,diametro,nivel) => {
    let rgba;
    if (radial) rgba = heptagonalCor(x,y);
    else {
      const primeiro = random() < .5;
      const t = random();
      const origem = primeiro ? c1 : c2;
      const destino = primeiro ? c2 : c3;
      rgba = origem.map((canal, i) => canal + (destino[i]-canal)*t);
      rgba.push(Math.max(50, Math.min(255, randomGaussian(200,25))));
    }
    const [r,g,b,a] = rgba;
    const cor = `rgba(${r},${g},${b},${a/255})`;
    heptagonalPecas.push({x,y,raio:diametro/2,nivel,cor});
  });
}

function tracarPoligono(ctx, vertices) {
  ctx.beginPath();
  for (const [x,y] of vertices) ctx.lineTo(x,y);
  ctx.closePath();
}

function heptagonalDesenhar() {
  const d = heptagonalDiametro();
  const dentada = heptagonal.modo === 'dentada';
  const alcance = dentada ? d * (.5 + Math.sqrt(3) * Math.sin(Math.PI / 7) / 4) : d * Math.max(.5, heptagonal.afastamento / (1-heptagonal.reducao));
  const escala = .45 * Math.min(width,height) / alcance * heptagonal.zoom;
  background(heptagonal.preto ? 0 : 248);
  const ctx = drawingContext;
  ctx.save();
  ctx.translate(width/2 + heptagonal.dx,height/2 + heptagonal.dy);
  ctx.scale(escala,escala);
  ctx.lineJoin = 'round';
  if (dentada) {
    tracarPoligono(ctx,fronteiraVertices(d/2,heptagonal.geracao));
    ctx.fillStyle = heptagonal.preto ? '#143849' : '#d9ecf0';
    ctx.strokeStyle = heptagonal.preto ? '#7be5dc' : '#12575b';
    ctx.lineWidth = 1.35 / escala;
    ctx.fill();
    ctx.stroke();
  } else {
    heptagonalAtualizarPecas();
    ctx.strokeStyle = heptagonal.preto ? '#000' : '#1e1e1e';
    ctx.lineWidth = heptagonal.espessura / escala;
    for (const {x,y,raio,nivel,cor} of heptagonalPecas) {
      if (nivel > heptagonal.geracao) continue;
      if (heptagonal.heptagonos) {
        tracarPoligono(ctx,heptagonalRamos.map(([dx,dy]) => [x+raio*dx,y+raio*dy]));
      } else {
        ctx.beginPath();
        ctx.arc(x,y,raio,0,2*Math.PI);
      }
      ctx.fillStyle = cor;
      ctx.fill();
      if (heptagonal.bordas) ctx.stroke();
    }
  }
  ctx.restore();
}

function heptagonalSlider(id, nome, min, max, passo) {
  return `<div class="po-slider"><label for="po-${id}">${nome}</label>
    <output id="po-${id}Valor" for="po-${id}"></output>
    <input id="po-${id}" type="range" min="${min}" max="${max}" step="${passo}"></div>`;
}

function heptagonalMontar() {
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
    <header><h1>Fractal Heptagonal com Fronteira Dentada</h1><p>Investigue a formação de dentes triangulares nos sete lados de um heptágono e compare com o mosaico recursivo do sketch original.</p></header>
    <div class="po-layout">
      <section class="po-card"><h2>Construção</h2><div id="po-plano"></div>
        <p class="po-note">Arraste a figura ou use as setas com o plano em foco.</p></section>
      <section class="po-card"><h2>Controles</h2>
        <label for="po-modo">Construção exibida</label>
        <select id="po-modo"><option value="dentada">Fronteira dentada</option><option value="original">Mosaico recursivo original</option></select>
        ${heptagonalSlider('tamanho','Tamanho da figura inicial',500,750,50)}
        <div id="po-originalControle" hidden>
          ${heptagonalSlider('reducao','Escala das cópias',.40,.45,.025)}
          ${heptagonalSlider('afastamento','Afastamento',.50,.65,.05)}
          ${heptagonalSlider('espessura','Espessura dos contornos',.1,2,.1)}
          <div class="po-row"><label><input type="checkbox" id="po-heptagonos"> Heptágonos regulares</label>
            <label><input type="checkbox" id="po-bordas"> Exibir contornos</label>
            <label><input type="checkbox" id="po-radial"> Cores radiais do original</label>
            <button id="po-paleta" type="button">Novas cores Bauhaus</button></div>
        </div>
        <label><input type="checkbox" id="po-preto"> Fundo preto</label>
        ${heptagonalSlider('geracao','Geração visível',0,1,1)}
        <div class="po-row"><button id="po-play" type="button" class="po-play">Reproduzir</button>
          <button id="po-inicio" type="button">Ir à geração 0</button><button id="po-passo" type="button">Próxima geração</button></div>
        ${heptagonalSlider('velocidade','Velocidade da animação',.05,1,.05)}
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
        <div id="po-dadosDentada">
          <dl><dt>Segmentos na fronteira</dt><dd id="po-segmentos"></dd>
            <dt>Comprimento de um segmento</dt><dd id="po-segmento"></dd>
            <dt>Perímetro</dt><dd id="po-perimetro"></dd></dl>
        </div>
        <div id="po-dadosOriginal" hidden>
          <dl><dt>Peças nesta geração</dt><dd id="po-atual"></dd><dt>Peças acumuladas</dt><dd id="po-total"></dd>
            <dt>Diâmetro nesta geração</dt><dd id="po-dimensoes"></dd><dt>Última geração disponível</dt><dd id="po-maximo"></dd></dl>
          <p id="po-limite"></p>
        </div>
      </section>
      <section class="po-card"><h2>Regra de construção</h2>
        <div id="po-regraDentada">
          <p>A regra de Koch é aplicada aos sete lados de um heptágono regular. Divida cada lado em três segmentos iguais e substitua o terço central por dois lados de um triângulo equilátero voltado para fora. Aplique a mesma regra a cada segmento da nova fronteira.</p>
          <p>Se o lado inicial mede <var>L</var>, na geração <var>n</var> há 7 × 4<sup><var>n</var></sup> segmentos de comprimento <var>L</var>/3<sup><var>n</var></sup>. Avance uma geração e compare os perímetros. A cada passo, o perímetro é multiplicado por 4/3.</p>
        </div>
        <div id="po-regraOriginal" hidden>
          <p>Cada peça gera sete cópias em direções separadas por 360°/7. Para um diâmetro <var>D</var>, cada cópia recebe diâmetro <var>qD</var> e seu centro é deslocado por <var>sD</var>, em que <var>q</var> é a escala e <var>s</var> é o afastamento.</p>
          <p>O diâmetro inicial é 0,755 vezes o tamanho selecionado. O ramo termina ao atingir diâmetro de 7,5 unidades ou menos, respeitando o limite original de 30.000 peças. Alterne entre círculos e heptágonos e compare as sobreposições.</p>
        </div>
        <p>A 1,00×, a animação avança uma geração por segundo.</p>
        <p><a href="https://editor.p5js.org/ppbr/sketches/ac2CiDve5" target="_blank" rel="noopener noreferrer">Abrir o sketch original no editor p5.js</a></p>
      </section>
    </div>`;
  document.body.append(main);
  for (const el of main.querySelectorAll('[id^="po-"]')) heptagonalUI[el.id.slice(3)] = el;
}

function heptagonalAtualizar() {
  const fmt = (n, casas=0) => n.toLocaleString('pt-BR',{minimumFractionDigits:casas,maximumFractionDigits:casas});
  const maximo = heptagonalMaximo();
  const {atual,total,diametro} = heptagonalMedidas(heptagonalDiametro(),heptagonal.reducao,heptagonal.geracao);
  heptagonalUI.geracao.max = maximo;
  heptagonalUI.passo.disabled = heptagonal.geracao >= maximo;
  heptagonalUI.play.textContent = heptagonal.animando ? 'Pausar' : 'Reproduzir';
  heptagonalUI.repetir.checked = heptagonal.repetir;
  heptagonalUI.play.disabled = maximo === 0;
  for (const [id, casas, unidade] of [['reducao',3,''],['afastamento',2,''],['espessura',1,' px'],['tamanho',0,''],['geracao',0,''],['velocidade',2,'×']]) {
    heptagonalUI[id].value = heptagonal[id];
    const valor = fmt(heptagonal[id],casas) + unidade;
    heptagonalUI[id + 'Valor'].textContent = valor;
    heptagonalUI[id].setAttribute('aria-valuetext', valor);
  }
  heptagonalUI.atual.textContent = fmt(atual);
  heptagonalUI.total.textContent = fmt(total);
  heptagonalUI.dimensoes.textContent = fmt(diametro,2) + ' u';
  heptagonalUI.maximo.textContent = maximo;
  const dentada = heptagonal.modo === 'dentada';
  heptagonalUI.modo.value = heptagonal.modo;
  for (const id of ['heptagonos','bordas','radial','preto']) heptagonalUI[id].checked = heptagonal[id];
  for (const id of ['originalControle','regraOriginal','dadosOriginal']) heptagonalUI[id].hidden = dentada;
  for (const id of ['regraDentada','dadosDentada']) heptagonalUI[id].hidden = !dentada;
  const segmentos = 7 * 4 ** heptagonal.geracao;
  const comprimento = heptagonalDiametro() * Math.sin(Math.PI / 7) / 3 ** heptagonal.geracao;
  heptagonalUI.segmentos.textContent = fmt(segmentos);
  heptagonalUI.segmento.textContent = fmt(comprimento,2) + ' u';
  heptagonalUI.perimetro.textContent = fmt(segmentos*comprimento,2) + ' u';
  heptagonalUI.limite.textContent = !dentada && maximo < heptagonalNivelMaximo(heptagonalDiametro(),heptagonal.reducao)
    ? 'Limite de 30.000 peças aplicado.' : '';
  heptagonalUI.zoom.textContent = fmt(heptagonal.zoom * 100) + '%';
}

function heptagonalMudar(acao) {
  acao();
  heptagonalAtualizar();
  redraw();
}

function heptagonalIr(geracao) {
  heptagonal.geracao = Math.min(geracao,heptagonalMaximo());
  heptagonal.tempo = 0;
  heptagonal.animando = false;
  noLoop();
}

function heptagonalConectar() {
  heptagonalUI.download.href = heptagonalFonte || 'sketch.js';
  for (const id of ['reducao','afastamento','tamanho']) {
    heptagonalUI[id].oninput = () => heptagonalMudar(() => {
      const completa = heptagonal.geracao === heptagonalMaximo() && !heptagonal.animando;
      heptagonal[id] = heptagonalUI[id].valueAsNumber;
      heptagonalIr(completa ? heptagonalMaximo() : heptagonal.geracao);
    });
  }
  heptagonalUI.modo.onchange = () => heptagonalMudar(() => {
    heptagonal.modo = heptagonalUI.modo.value;
    Object.assign(heptagonal,{dx:0,dy:0,zoom:1});
    heptagonalIr(heptagonal.modo === 'dentada' ? 0 : heptagonalMaximo());
  });
  heptagonalUI.espessura.oninput = () => heptagonalMudar(() => {heptagonal.espessura = heptagonalUI.espessura.valueAsNumber;});
  for (const id of ['heptagonos','bordas','radial','preto']) {
    heptagonalUI[id].onchange = () => heptagonalMudar(() => {heptagonal[id] = heptagonalUI[id].checked;});
  }
  heptagonalUI.paleta.onclick = () => heptagonalMudar(() => {
    heptagonal.semente++;
    heptagonal.radial = false;
  });
  heptagonalUI.geracao.oninput = () => heptagonalMudar(() => heptagonalIr(heptagonalUI.geracao.valueAsNumber));
  heptagonalUI.velocidade.oninput = () => heptagonalMudar(() => {heptagonal.velocidade = heptagonalUI.velocidade.valueAsNumber;});
  heptagonalUI.repetir.onchange = () => heptagonalMudar(() => {heptagonal.repetir = heptagonalUI.repetir.checked;});
  heptagonalUI.play.onclick = () => heptagonalMudar(() => {
    if (heptagonal.animando) {
      heptagonal.animando=false;
      noLoop();
      return;
    }
    if (heptagonal.geracao === heptagonalMaximo()) heptagonalIr(0);
    heptagonal.animando=true;
    loop();
  });
  heptagonalUI.inicio.onclick = () => heptagonalMudar(() => heptagonalIr(0));
  heptagonalUI.passo.onclick = () => heptagonalMudar(() => heptagonalIr(heptagonal.geracao + 1));
  heptagonalUI.menos.onclick = () => heptagonalMudar(() => {heptagonal.zoom=Math.max(.4,heptagonal.zoom / 1.25);});
  heptagonalUI.mais.onclick = () => heptagonalMudar(() => {heptagonal.zoom=Math.min(6,heptagonal.zoom * 1.25);});
  heptagonalUI.centro.onclick = () => heptagonalMudar(() => Object.assign(heptagonal,{dx:0,dy:0,zoom:1}));
  heptagonalUI.repor.onclick = () => heptagonalMudar(() => {
    Object.assign(heptagonal,heptagonalInicial);
    heptagonalIr(heptagonalInicial.geracao);
  });
  heptagonalUI.png.onclick = () => saveCanvas('fractal-heptagonal-fronteira-dentada','png');
}
