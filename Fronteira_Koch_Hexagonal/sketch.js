// Fronteira de Koch em Domínio Hexagonal — p5.js em modo global.
// Modo original adaptado de HexagonwithElipses3a, ppbr (k9JpRJ2mN).
const hexagonalFonte = typeof document === 'undefined' ? '' : document.currentScript?.src;
const hexagonalInicial = {
  modo:'koch', reducao:.45, afastamento:.50, tamanho:750, espessura:.2,
  hexagonos:false, bordas:true, preto:true, radial:false, semente:10,
  velocidade:1, geracao:0, repetir:false, zoom:1, dx:0, dy:0
};
const hexagonal = {...hexagonalInicial, animando:false, tempo:0, arrasto:null};
const hexagonalUI = {};
const hexagonalLarguraMinima = 7.5;
const hexagonalAlturaPaleta = 840;
const hexagonalLimitePecas = 30000;
const kochNivelLimite = 6;
const hexagonalRamos = Array.from({length:6}, (_, i) => [
  Math.cos(i * Math.PI / 3), -Math.sin(i * Math.PI / 3)
]);
let hexagonalChave = '';
let hexagonalChavePecas = '';
let hexagonalPecas = [];

function kochVertices(raio, geracao) {
  const pontos = hexagonalRamos.map(([x,y]) => [raio*x, raio*y]);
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
  pontos.forEach(([x,y], i) => dividir(x,y,...pontos[(i+1)%6],geracao));
  return resultado;
}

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
  if (typeof describe === 'function') describe('Hexágono regular com fronteira de Koch ou mosaico do sketch original. O seletor alterna a construção.');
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
  hexagonalConectar();
  hexagonalAtualizar();
  noLoop();
}

function hexagonalDiametro() {
  return .755 * hexagonal.tamanho;
}

function hexagonalTamanho() {
  const w = Math.max(1, hexagonalUI.plano.clientWidth);
  return [w, Math.max(285, Math.round(.81 * w))];
}

function hexagonalMaximo() {
  if (hexagonal.modo === 'koch') return kochNivelLimite;
  let limite = hexagonalNivelMaximo(hexagonalDiametro(), hexagonal.reducao);
  while (hexagonalMedidas(1,1,limite).total > hexagonalLimitePecas) limite--;
  return limite;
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
  const chave = [width,height,hexagonal.modo,hexagonal.reducao,hexagonal.afastamento,hexagonal.tamanho,hexagonal.espessura,hexagonal.hexagonos,hexagonal.bordas,hexagonal.preto,hexagonal.radial,hexagonal.semente,hexagonal.geracao,hexagonal.zoom,hexagonal.dx,hexagonal.dy].join('|');
  if (chave === hexagonalChave) return;
  hexagonalChave = chave;
  hexagonalDesenhar();
}

function hexagonalCor(x, y) {
  const s = .5 * Math.hypot(x, y);
  const intensidade = 100 + 155 * (s - .05 * hexagonalAlturaPaleta) / (.45 * hexagonalAlturaPaleta);
  const limitar = canal => Math.max(0, Math.min(255, canal));
  return [1.20 * intensidade, 470 - 1.75*s, 375 - 1.75*s, 250].map(limitar);
}

function hexagonalAtualizarPecas() {
  const d = hexagonalDiametro();
  const {reducao,afastamento,semente,radial} = hexagonal;
  const chave = [d,reducao,afastamento,semente,radial].join('|');
  if (chave === hexagonalChavePecas) return;
  hexagonalChavePecas = chave;
  hexagonalPecas = [];
  randomSeed(semente);
  const c1 = [150,10,200], c2 = [10,255,250], c3 = [250,60,20];
  hexagonalPercorrer(d,reducao,afastamento,hexagonalMaximo(),(x,y,diametro,nivel) => {
    let rgba;
    if (radial) rgba = hexagonalCor(x,y);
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
    hexagonalPecas.push({x,y,raio:diametro/2,nivel,cor});
  });
}

function tracarPoligono(ctx, vertices) {
  ctx.beginPath();
  for (const [x,y] of vertices) ctx.lineTo(x,y);
  ctx.closePath();
}

function hexagonalDesenhar() {
  const d = hexagonalDiametro();
  const koch = hexagonal.modo === 'koch';
  const alcance = koch ? d / Math.sqrt(3) : d * Math.max(.5, hexagonal.afastamento / (1-hexagonal.reducao));
  const escala = .45 * Math.min(width,height) / alcance * hexagonal.zoom;
  background(hexagonal.preto ? 0 : 248);
  const ctx = drawingContext;
  ctx.save();
  ctx.translate(width/2 + hexagonal.dx,height/2 + hexagonal.dy);
  ctx.scale(escala,escala);
  ctx.lineJoin = 'round';
  if (koch) {
    tracarPoligono(ctx,kochVertices(d/2,hexagonal.geracao));
    ctx.fillStyle = hexagonal.preto ? '#143849' : '#d9ecf0';
    ctx.strokeStyle = hexagonal.preto ? '#7be5dc' : '#12575b';
    ctx.lineWidth = 1.35 / escala;
    ctx.fill();
    ctx.stroke();
  } else {
    hexagonalAtualizarPecas();
    ctx.strokeStyle = hexagonal.preto ? '#000' : '#1e1e1e';
    ctx.lineWidth = hexagonal.espessura / escala;
    for (const {x,y,raio,nivel,cor} of hexagonalPecas) {
      if (nivel > hexagonal.geracao) continue;
      if (hexagonal.hexagonos) {
        tracarPoligono(ctx,hexagonalRamos.map(([dx,dy]) => [x+raio*dx,y+raio*dy]));
      } else {
        ctx.beginPath();
        ctx.arc(x,y,raio,0,2*Math.PI);
      }
      ctx.fillStyle = cor;
      ctx.fill();
      if (hexagonal.bordas) ctx.stroke();
    }
  }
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
    <header><h1>Fronteira de Koch em Domínio Hexagonal</h1><p>Investigue a fronteira de Koch aplicada aos seis lados de um hexágono e compare com o mosaico recursivo do sketch original.</p></header>
    <div class="po-layout">
      <section class="po-card"><h2>Construção</h2><div id="po-plano"></div>
        <p class="po-note">Arraste a figura ou use as setas com o plano em foco.</p></section>
      <section class="po-card"><h2>Controles</h2>
        <label for="po-modo">Construção exibida</label>
        <select id="po-modo"><option value="koch">Fronteira de Koch</option><option value="original">Mosaico recursivo original</option></select>
        ${hexagonalSlider('tamanho','Tamanho da figura inicial',500,750,50)}
        <div id="po-originalControle" hidden>
          ${hexagonalSlider('reducao','Escala das cópias',.40,.45,.025)}
          ${hexagonalSlider('afastamento','Afastamento',.50,.65,.05)}
          ${hexagonalSlider('espessura','Espessura dos contornos',.1,2,.1)}
          <div class="po-row"><label><input type="checkbox" id="po-hexagonos"> Hexágonos regulares</label>
            <label><input type="checkbox" id="po-bordas"> Exibir contornos</label>
            <label><input type="checkbox" id="po-radial"> Cores radiais do original</label>
            <button id="po-paleta" type="button">Novas cores Bauhaus</button></div>
        </div>
        <label><input type="checkbox" id="po-preto"> Fundo preto</label>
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
        <div id="po-dadosKoch">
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
        <div id="po-regraKoch">
          <p>Comece com um hexágono regular. Divida cada lado em três segmentos iguais e substitua o terço central por dois lados de um triângulo equilátero voltado para fora. Aplique a mesma regra a cada segmento da nova fronteira.</p>
          <p>Se o lado inicial mede <var>L</var>, na geração <var>n</var> há 6 × 4<sup><var>n</var></sup> segmentos de comprimento <var>L</var>/3<sup><var>n</var></sup>. Avance uma geração e compare os perímetros. A cada passo, o perímetro é multiplicado por 4/3.</p>
        </div>
        <div id="po-regraOriginal" hidden>
          <p>Cada peça gera seis cópias em direções separadas por 60°. Para um diâmetro <var>D</var>, cada cópia recebe diâmetro <var>qD</var> e seu centro é deslocado por <var>sD</var>, em que <var>q</var> é a escala e <var>s</var> é o afastamento.</p>
          <p>O diâmetro inicial é 0,755 vezes o tamanho selecionado. O ramo termina ao atingir diâmetro de 7,5 unidades ou menos, respeitando o limite original de 30.000 peças. Alterne entre círculos e hexágonos e compare as sobreposições.</p>
        </div>
        <p>A 1,00×, a animação avança uma geração por segundo.</p>
        <p><a href="https://editor.p5js.org/ppbr/sketches/k9JpRJ2mN" target="_blank" rel="noopener noreferrer">Abrir o sketch original no editor p5.js</a></p>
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
  for (const [id, casas, unidade] of [['reducao',3,''],['afastamento',2,''],['espessura',1,' px'],['tamanho',0,''],['geracao',0,''],['velocidade',2,'×']]) {
    hexagonalUI[id].value = hexagonal[id];
    const valor = fmt(hexagonal[id],casas) + unidade;
    hexagonalUI[id + 'Valor'].textContent = valor;
    hexagonalUI[id].setAttribute('aria-valuetext', valor);
  }
  hexagonalUI.atual.textContent = fmt(atual);
  hexagonalUI.total.textContent = fmt(total);
  hexagonalUI.dimensoes.textContent = fmt(diametro,2) + ' u';
  hexagonalUI.maximo.textContent = maximo;
  const koch = hexagonal.modo === 'koch';
  hexagonalUI.modo.value = hexagonal.modo;
  for (const id of ['hexagonos','bordas','radial','preto']) hexagonalUI[id].checked = hexagonal[id];
  for (const id of ['originalControle','regraOriginal','dadosOriginal']) hexagonalUI[id].hidden = koch;
  for (const id of ['regraKoch','dadosKoch']) hexagonalUI[id].hidden = !koch;
  const segmentos = 6 * 4 ** hexagonal.geracao;
  const comprimento = hexagonalDiametro()/2 / 3 ** hexagonal.geracao;
  hexagonalUI.segmentos.textContent = fmt(segmentos);
  hexagonalUI.segmento.textContent = fmt(comprimento,2) + ' u';
  hexagonalUI.perimetro.textContent = fmt(segmentos*comprimento,2) + ' u';
  hexagonalUI.limite.textContent = !koch && maximo < hexagonalNivelMaximo(hexagonalDiametro(),hexagonal.reducao)
    ? 'Limite de 30.000 peças aplicado.' : '';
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
  for (const id of ['reducao','afastamento','tamanho']) {
    hexagonalUI[id].oninput = () => hexagonalMudar(() => {
      const completa = hexagonal.geracao === hexagonalMaximo() && !hexagonal.animando;
      hexagonal[id] = hexagonalUI[id].valueAsNumber;
      hexagonalIr(completa ? hexagonalMaximo() : hexagonal.geracao);
    });
  }
  hexagonalUI.modo.onchange = () => hexagonalMudar(() => {
    hexagonal.modo = hexagonalUI.modo.value;
    Object.assign(hexagonal,{dx:0,dy:0,zoom:1});
    hexagonalIr(hexagonal.modo === 'koch' ? 0 : hexagonalMaximo());
  });
  hexagonalUI.espessura.oninput = () => hexagonalMudar(() => {hexagonal.espessura = hexagonalUI.espessura.valueAsNumber;});
  for (const id of ['hexagonos','bordas','radial','preto']) {
    hexagonalUI[id].onchange = () => hexagonalMudar(() => {hexagonal[id] = hexagonalUI[id].checked;});
  }
  hexagonalUI.paleta.onclick = () => hexagonalMudar(() => {
    hexagonal.semente++;
    hexagonal.radial = false;
  });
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
    hexagonalIr(hexagonalInicial.geracao);
  });
  hexagonalUI.png.onclick = () => saveCanvas('fronteira-koch-dominio-hexagonal','png');
}
