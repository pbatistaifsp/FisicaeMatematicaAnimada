// Construção Recursiva a partir de Polígonos — sketch único, p5.js em modo global.
// Fonte: PolígonosRecursivosPaletaBauhaus_1, ppbr, q8X7EbVBoH.
const polyFonte = typeof document === 'undefined' ? '' : document.currentScript?.src;
const polyInicial = { lados:4, minimo:100, escala:.601, velocidade:1, geracao:0, ajustar:true, repetir:true, zoom:1, dx:0, dy:0 };
const poly = {...polyInicial, animando:false, tempo:0, quadro:0, arrasto:null};
const polyUI = {};
const polyLimite = 4;
const polyPeriodo = 1 / .75;
let polyChave = '';
let polyPaleta;

function polyProfundidade(raio, minimo) {
  let nivel = 0;
  while (nivel < polyLimite && raio > minimo) {
    nivel++;
    raio /= 2;
  }
  return nivel;
}

function polyPercorrer(lados, raio, ultimo, visitar) {
  const direcoes = Array.from({length:lados}, (_, i) => {
    const angulo = i * 2 * Math.PI / lados;
    return [Math.cos(angulo), Math.sin(angulo)];
  });
  function visitarFigura(x, y, r, nivel) {
    visitar(x, y, r, nivel, direcoes);
    if (nivel === ultimo) return;
    const meio = r / 2;
    for (const [dx, dy] of direcoes) visitarFigura(x + dx * meio, y + dy * meio, meio, nivel + 1);
  }
  visitarFigura(0, 0, raio, 0);
}

function polyMedidas(lados, geracao) {
  const atual = lados ** geracao;
  const total = (lados ** (geracao + 1) - 1) / (lados - 1);
  return {atual, total, contornos:total * 2};
}

function polyAvancar(dt, maximo) {
  poly.tempo += dt * poly.velocidade;
  if (poly.tempo + 1e-9 < polyPeriodo) return;
  poly.tempo = Math.max(0, poly.tempo - polyPeriodo);
  poly.quadro++;
  if (poly.geracao < maximo) poly.geracao++;
  else if (poly.repetir) poly.geracao = 0;
  if (!poly.repetir && poly.geracao >= maximo) poly.animando = false;
}

function setup() {
  polyMontar();
  const canvas = createCanvas(...polyTamanho());
  canvas.parent(polyUI.plano);
  for (const el of document.querySelectorAll('body > main:empty')) el.remove();
  colorMode(HSB, 360, 100, 255, 255);
  polyPaleta = [color(150, 10, 200), color(10, 100, 250), color(250, 60, 20)];
  noiseSeed(100);
  if (typeof describe === 'function') describe('Polígonos concêntricos em cores Bauhaus sobre fundo preto.');
  canvas.elt.tabIndex = 0;
  canvas.elt.setAttribute('aria-label','Plano da construção. Use as setas para deslocar a vista.');
  canvas.elt.addEventListener('keydown', event => {
    const passos = {ArrowLeft:[-20,0], ArrowRight:[20,0], ArrowUp:[0,-20], ArrowDown:[0,20]};
    const passo = passos[event.key];
    if (!passo) return;
    event.preventDefault();
    poly.dx += passo[0];
    poly.dy += passo[1];
    redraw();
  });
  canvas.elt.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    canvas.elt.setPointerCapture(event.pointerId);
    poly.arrasto = {id:event.pointerId, x:event.clientX-poly.dx, y:event.clientY-poly.dy};
  });
  canvas.elt.addEventListener('pointermove', event => {
    if (poly.arrasto?.id !== event.pointerId) return;
    poly.dx = event.clientX - poly.arrasto.x;
    poly.dy = event.clientY - poly.arrasto.y;
    redraw();
  });
  canvas.elt.addEventListener('lostpointercapture', () => {poly.arrasto=null;});
  polyConectar();
  polyAtualizar();
  noLoop();
}

function polyTamanho() {
  const w = Math.max(1, polyUI.plano.clientWidth);
  return [w, Math.max(275, Math.round(.76 * w))];
}

function polyRaio() { return .5 * Math.min(width, height); }
function polyMaximo() { return polyProfundidade(polyRaio(), poly.minimo); }

function windowResized() {
  if (!polyUI.plano) return;
  resizeCanvas(...polyTamanho(), true);
  poly.geracao = Math.min(poly.geracao, polyMaximo());
  polyChave = '';
  polyAtualizar();
  redraw();
}

function draw() {
  if (poly.animando) {
    const antes = poly.quadro;
    polyAvancar(Math.min(.2, deltaTime / 1000), polyMaximo());
    if (poly.quadro !== antes) polyAtualizar();
    if (!poly.animando) noLoop();
  }
  const chave = [width,height,poly.lados,poly.escala,poly.geracao,poly.quadro,poly.ajustar,poly.zoom,poly.dx,poly.dy].join('|');
  if (chave === polyChave) return;
  polyChave = chave;
  polyDesenhar();
}

function polyCor(x, y) {
  const n = noise(x * poly.escala, y * poly.escala, 100);
  const [c1,c2,c3] = polyPaleta;
  const cor = n < .45 ? lerpColor(c1, c2, n * 2) : lerpColor(c2, c3, (n - .5) * 2);
  cor.setAlpha(constrain(randomGaussian(60, 15), 20, 100));
  return cor;
}

function polyDesenhar() {
  background(0);
  // A semente fixa em cada quadro evita mudar a cor ao deslocar ou ampliar a vista.
  randomSeed(321 + poly.quadro);
  const escalaVista = (poly.ajustar ? .93 : 1) * poly.zoom;
  push();
  translate(width / 2 + poly.dx, height / 2 + poly.dy);
  scale(escalaVista);
  stroke(0);
  strokeWeight(.25);
  polyPercorrer(poly.lados, polyRaio(), poly.geracao, (x,y,r,nivel,direcoes) => {
    const densidade = pixelDensity();
    fill(polyCor((x + width / 2) * densidade, (y + height / 2) * densidade));
    for (const raio of [r, r / 2]) {
      beginShape();
      for (const [dx,dy] of direcoes) vertex(x + raio * dx, y + raio * dy);
      endShape(CLOSE);
    }
  });
  pop();
}

function polySlider(id, nome, min, max, passo) {
  return `<div class="po-slider"><label for="po-${id}">${nome}</label>
    <output id="po-${id}Valor" for="po-${id}"></output>
    <input id="po-${id}" type="range" min="${min}" max="${max}" step="${passo}"></div>`;
}

function polyMontar() {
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
    <header><h1>Construção Recursiva a partir de Polígonos</h1><p>Compare o crescimento de triângulos, quadrados e hexágonos sobrepostos com a paleta Bauhaus.</p></header>
    <div class="po-layout">
      <section class="po-card"><h2>Construção</h2><div id="po-plano"></div>
        <p class="po-note">Arraste a figura ou use as setas com o plano em foco.</p></section>
      <section class="po-card"><h2>Controles</h2>
        <label for="po-lados">Polígono</label>
        <select id="po-lados"><option value="3">Triângulo</option><option value="4">Quadrado</option><option value="6">Hexágono</option></select>
        ${polySlider('minimo','Raio mínimo para subdivisão',50,200,25)}
        ${polySlider('escala','Escala do ruído',.001,.70,.025)}
        ${polySlider('geracao','Geração visível',0,polyLimite,1)}
        <div class="po-row"><button id="po-play" type="button" class="po-play">Reproduzir</button>
          <button id="po-inicio" type="button">Ir à geração 0</button><button id="po-passo" type="button">Próxima geração</button></div>
        ${polySlider('velocidade','Velocidade da animação',.05,1,.05)}
        <label><input type="checkbox" id="po-repetir"> Repetir animação</label>
        <details open><summary>Vista e exportação</summary>
          <label><input type="checkbox" id="po-ajustar"> Margem no plano</label>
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
        <dl><dt>Figuras nesta geração</dt><dd id="po-atual"></dd><dt>Figuras acumuladas</dt><dd id="po-total"></dd>
          <dt>Polígonos desenhados</dt><dd id="po-contornos"></dd><dt>Raio externo nesta geração</dt><dd id="po-raio"></dd>
          <dt>Última geração possível</dt><dd id="po-maximo"></dd></dl>
      </section>
      <section class="po-card"><h2>Regra de construção</h2>
        <p>Cada figura é formada por dois polígonos concêntricos, com raios <var>R</var> e <var>R</var>/2. Se <var>R</var> exceder o limiar, cada direção de vértice recebe uma figura filha, a uma distância <var>R</var>/2 do centro e com raio externo <var>R</var>/2. A recursão chega até a geração 4.</p>
        <p>Para um polígono de <var>m</var> lados, compare as <var>m</var><sup><var>g</var></sup> figuras da geração <var>g</var>. Altere a escala do ruído e observe como as cores mudam sem afetar a contagem.</p>
        <p>A 1,00×, a animação avança uma geração a cada 1,33 s. A transparência varia a cada quadro da animação.</p>
        <p><a href="https://editor.p5js.org/ppbr/sketches/q8X7EbVBoH" target="_blank" rel="noopener noreferrer">Abrir o sketch original no editor p5.js</a></p>
      </section>
    </div>`;
  document.body.append(main);
  for (const el of main.querySelectorAll('[id^="po-"]')) polyUI[el.id.slice(3)] = el;
}

function polyAtualizar() {
  const fmt = (n, casas=0) => n.toLocaleString('pt-BR',{minimumFractionDigits:casas,maximumFractionDigits:casas});
  const maximo = polyMaximo();
  const {atual,total,contornos} = polyMedidas(poly.lados,poly.geracao);
  polyUI.lados.value = poly.lados;
  polyUI.geracao.max = maximo;
  polyUI.passo.disabled = poly.geracao >= maximo;
  polyUI.play.textContent = poly.animando ? 'Pausar' : 'Reproduzir';
  for (const id of ['repetir','ajustar']) polyUI[id].checked = poly[id];
  for (const [id, casas, unidade] of [['minimo',0,' px'],['escala',3,''],['geracao',0,''],['velocidade',2,'×']]) {
    polyUI[id].value = poly[id];
    const valor = fmt(poly[id],casas) + unidade;
    polyUI[id + 'Valor'].textContent = valor;
    polyUI[id].setAttribute('aria-valuetext', valor);
  }
  polyUI.atual.textContent = fmt(atual);
  polyUI.total.textContent = fmt(total);
  polyUI.contornos.textContent = fmt(contornos);
  polyUI.raio.textContent = fmt(polyRaio() / 2 ** poly.geracao, 1) + ' px';
  polyUI.maximo.textContent = maximo;
  polyUI.zoom.textContent = fmt(poly.zoom * 100) + '%';
}

function polyMudar(acao) {
  acao();
  polyAtualizar();
  redraw();
}

function polyIr(geracao) {
  poly.geracao = Math.min(geracao,polyMaximo());
  poly.tempo = 0;
  poly.animando = false;
  noLoop();
}

function polyConectar() {
  polyUI.download.href = polyFonte || 'sketch.js';
  polyUI.lados.onchange = () => polyMudar(() => {poly.lados=Number(polyUI.lados.value);});
  for (const id of ['minimo','escala','velocidade','geracao']) {
    polyUI[id].oninput = () => polyMudar(() => {
      poly[id] = polyUI[id].valueAsNumber;
      if (id === 'minimo' || id === 'geracao') polyIr(poly.geracao);
    });
  }
  for (const id of ['repetir','ajustar']) polyUI[id].onchange = () => polyMudar(() => {poly[id]=polyUI[id].checked;});
  polyUI.play.onclick = () => polyMudar(() => {
    if (poly.animando) {
      poly.animando=false;
      noLoop();
      return;
    }
    if (poly.geracao === polyMaximo() && !poly.repetir) polyIr(0);
    poly.animando=true;
    loop();
  });
  polyUI.inicio.onclick = () => polyMudar(() => polyIr(0));
  polyUI.passo.onclick = () => polyMudar(() => polyIr(poly.geracao + 1));
  polyUI.menos.onclick = () => polyMudar(() => {poly.zoom=Math.max(.4,poly.zoom / 1.25);});
  polyUI.mais.onclick = () => polyMudar(() => {poly.zoom=Math.min(6,poly.zoom * 1.25);});
  polyUI.centro.onclick = () => polyMudar(() => Object.assign(poly,{dx:0,dy:0,zoom:1}));
  polyUI.repor.onclick = () => polyMudar(() => {polyIr(0); Object.assign(poly,polyInicial,{quadro:0});});
  polyUI.png.onclick = polyPNG;
}

function polyPNG() {
  saveCanvas('Poligono_Recursivo_' + poly.lados + '_Lados_Bauhaus','png');
}

function keyPressed(event) {
  if (/^[sS]$/.test(event?.key) && !event.ctrlKey && !event.metaKey &&
      !event.target?.closest?.('input,select,textarea,button,a,[contenteditable="true"]')) polyPNG();
}
