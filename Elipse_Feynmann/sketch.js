// Elipse — A lição esquecida de Feynman.
// Arquivo único para o editor p5.js (modo global). O sketch monta a própria interface.
const fonteFeynman = typeof document === 'undefined' ? '' : document.currentScript?.src;
const voltaFeynman = 2 * Math.PI;
const C = { x: 0, y: 0 };
const A = { x: 12.56519, y: -0.18581 };
const distanciaFocal = Math.hypot(A.x - C.x, A.y - C.y);
// O primeiro centésimo estritamente maior que AC mantém A dentro do círculo.
const raioMinimo = (Math.floor(distanciaFocal * 100) + 1) / 100;
const raioMaximo = 60;
const configuracoes = {
  a: { raio: 15, angulo: 0, maxAngulo: 5 * Math.PI, passo: .01 },
  b: { raio: 28.85, angulo: .8, maxAngulo: 6.28319, passo: .1 }
};
const camadasIniciais = {
  circulo: true, segmentos: true, mediatriz: true, pontos: true,
  rastro: true, elipse: false, eixos: true, rotulos: true
};
const fx = {
  modo: 'a',
  modelos: { a: novoModelo('a'), b: novoModelo('b') },
  velocidade: 1, reproduzindo: false, saldo: 0, zoom: 1, dx: 0, dy: 0,
  camadas: { ...camadasIniciais }
};
const ui = {};
const numero = (n, casas = 3) => n.toLocaleString('pt-BR', {
  minimumFractionDigits: casas, maximumFractionDigits: casas
});
const modelo = () => fx.modelos[fx.modo];

function novoModelo(modo) {
  const { raio, angulo, passo } = configuracoes[modo];
  return { raio, angulo, passo, rastros: [] };
}

// A mediatriz satisfaz 2 X·(B−A) = r²−|A|². Na reta CB, X = ρ (cos t, sen t).
function geometria(raio, t) {
  const u = { x: Math.cos(t), y: Math.sin(t) };
  const B = { x: raio * u.x, y: raio * u.y };
  const normal = { x: B.x - A.x, y: B.y - A.y };
  const meio = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
  const norma = Math.hypot(normal.x, normal.y);
  if (norma < 1e-10) return { B, E: null, meio, tangente: null, motivo: 'A e B coincidem. A mediatriz fica indeterminada.' };
  const tangente = { x: -normal.y / norma, y: normal.x / norma };
  const denominador = 2 * (normal.x * u.x + normal.y * u.y);
  const ρ = Math.abs(denominador) > 1e-11
    ? (raio - distanciaFocal) * (raio + distanciaFocal) / denominador : NaN;
  // O GeoGebra cruza a mediatriz com o segmento CB.
  const E = raio > 0 && ρ >= -1e-10 && ρ <= raio + 1e-10
    ? { x: ρ * u.x, y: ρ * u.y } : null;
  return { B, E, meio, tangente, motivo: 'A mediatriz não cruza o segmento CB neste ângulo.' };
}

function guardarRastro(m) {
  const ultimo = m.rastros.at(-1);
  if (ultimo !== undefined && Math.abs(ultimo - m.angulo) < .009) return;
  const limite = fx.modo === 'a' ? 1700 : 700;
  if (m.rastros.length >= limite) m.rastros.shift();
  m.rastros.push(m.angulo);
}

function reproduzir(dt) {
  const m = modelo();
  const max = configuracoes[fx.modo].maxAngulo;
  if (!fx.reproduzindo || m.passo === 0) return;
  fx.saldo += dt * fx.velocidade;
  let mudou = false;
  while (fx.saldo + 1e-12 >= m.passo) {
    fx.saldo -= m.passo;
    m.angulo = m.angulo >= max ? 0 : Math.min(max, m.angulo + m.passo);
    guardarRastro(m);
    mudou = true;
  }
  if (mudou) atualizarLeituras();
}

function setup() {
  criarInterface();
  const cv = createCanvas(...tamanhoCanvas());
  cv.parent(ui.tela);
  describe('Círculo de centro C, ponto B, mediatriz de AB e interseção E sobre o segmento CB.');
  cv.elt.addEventListener('pointerdown', iniciarDeslocamento);
  cv.elt.addEventListener('pointermove', deslocar);
  cv.elt.addEventListener('lostpointercapture', () => { fx.arrasto = null; });
  configurarInterface();
  atualizarControles();
  noLoop();
}

function tamanhoCanvas() {
  const largura = Math.max(1, ui.tela.clientWidth);
  return [largura, Math.round(Math.min(635, Math.max(320, largura * .74)))];
}

function windowResized() {
  if (ui.tela) resizeCanvas(...tamanhoCanvas());
}

function iniciarDeslocamento(evento) {
  if (evento.button !== 0) return;
  evento.currentTarget.setPointerCapture(evento.pointerId);
  fx.arrasto = { id: evento.pointerId, x: evento.clientX - fx.dx, y: evento.clientY - fx.dy };
}

function deslocar(evento) {
  if (fx.arrasto?.id !== evento.pointerId) return;
  fx.dx = evento.clientX - fx.arrasto.x;
  fx.dy = evento.clientY - fx.arrasto.y;
  redraw();
}

function projecaoPlano(raio) {
  const escala = fx.zoom * Math.min(width, height) / (2.28 * Math.max(raio, distanciaFocal));
  return P => [width / 2 + fx.dx + escala * P.x, height / 2 + fx.dy - escala * P.y];
}

function draw() {
  reproduzir(Math.min(deltaTime / 1000, .1));
  const m = modelo();
  const g = geometria(m.raio, m.angulo);
  const px = projecaoPlano(m.raio);
  // Oceano
  const cor = {
    fundo: '#000000',
    eixo: '#2a3a40',
    texto: '#eef7f3',
    circulo: '#ffa86c',
    mediatriz: '#bd97f3',
    ramal: '#899aa3',
    foco: '#ffffff',
    elipse: '#4fcedc',
    linhasRastro: '#bd97f335',
    segmentoRastro: '#ffa86c2a',
    pontosRastro: '#4fcedc9c'
  };
  background(cor.fundo);
  if (fx.camadas.eixos) desenharEixos(px, cor);
  if (fx.camadas.circulo && m.raio > 0) {
    const diam = 2 * (px({ x: m.raio, y: 0 })[0] - px(C)[0]);
    noFill(); stroke(cor.circulo); strokeWeight(1.5); circle(...px(C), diam);
  }
  if (fx.camadas.elipse && m.raio > distanciaFocal) desenharElipse(px, m.raio, cor.elipse);
  if (fx.camadas.rastro) desenharRastro(px, m, cor);
  if (fx.camadas.segmentos) {
    segmento(px, C, g.B, cor.ramal, 1);
    segmento(px, A, g.B, cor.circulo, 1, [4, 5]);
    if (g.E) {
      segmento(px, C, g.E, cor.mediatriz, 2);
      segmento(px, A, g.E, cor.foco, 2, [5, 4]);
    }
  }
  if (fx.camadas.mediatriz && g.tangente) reta(px, g, cor.mediatriz, 1.6);
  if (fx.camadas.pontos) {
    ponto(px, C, cor.foco, cor.texto, 'C', -11, 20);
    ponto(px, A, cor.foco, cor.texto, 'A', 8, 20);
    ponto(px, g.B, cor.circulo, cor.texto, 'B', 8, -8);
    if (g.E) ponto(px, g.E, cor.elipse, cor.texto, 'E', 8, -9);
  }
}

function segmento(px, P, Q, cor, espessura, tracejado = []) {
  stroke(cor); strokeWeight(espessura);
  drawingContext.setLineDash(tracejado);
  line(...px(P), ...px(Q));
  drawingContext.setLineDash([]);
}

function reta(px, g, cor, espessura) {
  const [x, y] = px(g.meio);
  const comprimento = Math.hypot(x - width / 2, y - height / 2) + Math.hypot(width, height);
  const dx = g.tangente.x * comprimento;
  const dy = -g.tangente.y * comprimento;
  stroke(cor); strokeWeight(espessura); line(x - dx, y - dy, x + dx, y + dy);
}

function ponto(px, P, cor, corTexto, nome, dx, dy) {
  const [x, y] = px(P);
  noStroke(); fill(cor); circle(x, y, 8);
  if (fx.camadas.rotulos) { fill(corTexto); textSize(13); text(nome, x + dx, y + dy); }
}

function desenharEixos(px, cor) {
  const [x, y] = px(C);
  stroke(cor.eixo); strokeWeight(1); line(0, y, width, y); line(x, 0, x, height);
  if (fx.camadas.rotulos) {
    noStroke(); fill(cor.texto); textSize(11); text('x', width - 18, y - 8); text('y', x + 8, 16);
  }
}

function desenharElipse(px, raio, cor) {
  const a = raio / 2;
  const b = Math.sqrt((raio - distanciaFocal) * (raio + distanciaFocal)) / 2;
  const [x, y] = px({ x: A.x / 2, y: A.y / 2 });
  const escala = px({ x: 1, y: 0 })[0] - px(C)[0];
  push(); translate(x, y); rotate(-Math.atan2(A.y, A.x));
  stroke(cor); strokeWeight(1.4); noFill(); ellipse(0, 0, 2 * a * escala, 2 * b * escala); pop();
}

function desenharRastro(px, m, cor) {
  const amostras = m.rastros.map(t => geometria(m.raio, t));
  const salto = Math.max(1, Math.ceil(amostras.length / 180));
  for (let i = 0; i < amostras.length; i += salto) {
    const g = amostras[i];
    if (fx.camadas.segmentos) {
      segmento(px, A, g.B, cor.segmentoRastro, .7);
      if (fx.modo === 'b' && g.E) segmento(px, A, g.E, cor.segmentoRastro, .7);
    }
    if (fx.modo === 'b' && fx.camadas.mediatriz && g.tangente) reta(px, g, cor.linhasRastro, .7);
  }
  if (fx.camadas.pontos) {
    noStroke(); fill(cor.pontosRastro);
    for (const { E } of amostras) if (E) circle(...px(E), 2.7);
  }
}

function rangeFx(id, titulo, min, max, passo) {
  return `<div class="fx-range"><label for="fx-${id}">${titulo}</label><output id="fx-${id}Valor" for="fx-${id}"></output><input id="fx-${id}" type="range" min="${min}" max="${max}" step="${passo}"></div>`;
}

function criarInterface() {
  const estilo = document.createElement('style');
  estilo.textContent = `
    :root{color-scheme:dark;background:#000000;color:#eaf4f0;font-family:system-ui,sans-serif}
    body{margin:0} .fx-main{max-width:1290px;margin:auto;padding:clamp(16px,3vw,40px)}
    .fx-main *{box-sizing:border-box} .fx-main h1,.fx-main h2{margin:0;color:#f3faf7}
    .fx-main h1{font-family:Georgia,serif;font-weight:500;font-size:clamp(2rem,5vw,3.85rem);line-height:1.05;max-width:25ch}
    .fx-main h2{font-size:1.12rem;margin-bottom:.8rem}
    .fx-main p,.fx-main li{line-height:1.55;color:#b9cdc7}
    .fx-main header p{max-width:65ch;margin:1rem 0 1.5rem}
    .fx-layout,.fx-dados{display:grid;gap:16px}
    .fx-layout{grid-template-columns:minmax(0,1fr) minmax(290px,350px);align-items:start}
    .fx-dados{grid-template-columns:1fr 1fr;margin-top:16px}
    .fx-card{border:1px solid #314846;background:#142023;border-radius:14px;padding:16px;min-width:0}
    #fx-tela{overflow:hidden;border:1px solid #38504e;border-radius:9px;background:#000000}
    #fx-tela canvas{display:block;touch-action:none;cursor:grab} #fx-tela canvas:active{cursor:grabbing}
    .fx-main label,.fx-main summary{font-size:.92rem} .fx-main summary{cursor:pointer;margin:.8rem 0;font-weight:600}
    .fx-main button,.fx-main select,.fx-main a[download]{
      min-height:40px;padding:7px 9px;font:inherit;font-size:.9rem;color:inherit;background:#1d3234;
      border:1px solid #49625e;border-radius:7px;cursor:pointer
    }
    .fx-main a[download]{display:inline-flex;align-items:center;text-decoration:none}
    .fx-main button:hover,.fx-main a[download]:hover{background:#2a4341}
    .fx-main :focus-visible{outline:2px solid #bd97f3;outline-offset:3px}
    .fx-main .fx-play{background:#4fcedc;color:#102522;font-weight:700;border-color:#4fcedc}
    .fx-main .fx-play:hover{background:#83e1ec}
    .fx-main button:disabled{opacity:.55;cursor:default}
    .fx-main select{width:100%;margin-top:5px}
    .fx-range{display:grid;grid-template-columns:1fr auto;gap:3px;margin:.8rem 0}
    .fx-range input{grid-column:1/-1;width:100%;margin:5px 0;accent-color:#4fcedc}
    .fx-range output, .fx-valor, .fx-main dd{font-variant-numeric:tabular-nums;color:#eafff7}
    .fx-botoes,.fx-legenda{display:flex;flex-wrap:wrap;align-items:center;gap:7px;margin:.55rem 0}
    .fx-legenda{gap:8px 18px;font-size:.9rem;margin:.8rem 0 0;color:#d0e0db}
    .fx-legenda span::before{display:inline-block;content:'';width:.63rem;height:.63rem;margin-right:6px;background:var(--cor);border-radius:50%}
    .fx-checks{display:grid;grid-template-columns:1fr 1fr;gap:6px}
    .fx-checks label{display:flex;align-items:center;gap:5px;min-height:27px}
    .fx-checks input{accent-color:#4fcedc;margin:0}
    .fx-main dl{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:7px 12px;margin:0}
    .fx-main dd{margin:0;text-align:right} .fx-main dt{color:#b9cdc7}
    .fx-main .fx-nota{font-size:.9rem;margin-bottom:0}
    .fx-main .fx-formula{display:inline-block;max-width:100%;color:#bd97f3;background:#000000;padding:9px 14px;border-radius:8px}
    .fx-explica{margin-top:16px}
    @media(max-width:740px){.fx-layout,.fx-dados{grid-template-columns:1fr}}
  `;
  document.head.append(estilo);
  const main = document.createElement('main');
  main.className = 'fx-main';
  const rotulos = {
    circulo: 'Círculo auxiliar', segmentos: 'Segmentos', mediatriz: 'Mediatriz', pontos: 'Pontos A, B, C, E',
    rastro: 'Rastros', elipse: 'Elipse de referência', eixos: 'Eixos', rotulos: 'Rótulos'
  };
  main.innerHTML = `
  <header><h1>Elipse — A lição esquecida de Feynman</h1>
    <p>Mova B ao redor do círculo. A mediatriz de AB traça a envoltória e o ponto E marca o contato com a elipse.</p>
  </header>
  <div class="fx-layout">
    <section class="fx-card"><h2>Construção geométrica</h2><div id="fx-tela"></div>
      <div class="fx-legenda"><span style="--cor:#ffffff">Focos A e C</span><span style="--cor:#ffa86c">Ponto B e círculo</span><span style="--cor:#bd97f3">Mediatriz</span><span style="--cor:#4fcedc">Ponto E e elipse</span></div>
    </section>
    <section class="fx-card"><h2>Controles</h2>
      <label for="fx-modo">Construção do GeoGebra</label>
      <select id="fx-modo"><option value="a">0a · Lugar geométrico</option><option value="b">0b · Envoltória de mediatrizes</option></select>
      ${rangeFx('angulo', 'Ângulo de B (t)', 0, 1, 1)}
      <div class="fx-botoes">
        <button type="button" class="fx-play" id="fx-play">Reproduzir</button>
        <button type="button" id="fx-zero">Ir para zero</button>
        <button type="button" id="fx-avancar">Avançar um passo</button>
      </div>
      ${rangeFx('velocidade','Velocidade da animação',.05,1,.05)}
      ${rangeFx('raio','Raio do círculo',raioMinimo,raioMaximo,.01)}
      <div id="fx-passoGrupo">${rangeFx('passo','Passo angular (Δt)',0,.5,.01)}</div>
      <p class="fx-nota" id="fx-notaPasso" role="status" hidden>Defina Δt acima de zero para avançar ou animar.</p>
      <details open><summary>Camadas da construção</summary><div class="fx-checks">
        ${Object.entries(rotulos).map(([id, texto]) => `<label><input type="checkbox" id="fx-${id}">${texto}</label>`).join('')}
      </div></details>
      <div class="fx-botoes"><button type="button" id="fx-menos" aria-label="Reduzir zoom">−</button>
        <output id="fx-zoom" class="fx-valor">100%</output><button type="button" id="fx-mais" aria-label="Ampliar zoom">+</button>
        <button type="button" id="fx-recentrar">Recentrar</button>
      </div>
      <div class="fx-botoes"><button type="button" id="fx-limpar">Limpar rastros</button>
        <button type="button" id="fx-restaurar">Restaurar construção</button>
        <button type="button" id="fx-png">Exportar PNG</button>
        <a id="fx-download" download="sketch.js">Baixar sketch.js completo</a>
      </div>
    </section>
  </div>
  <div class="fx-dados">
    <section class="fx-card"><h2>Distâncias e parâmetros</h2>
      <dl><dt>Distância focal AC</dt><dd id="fx-focal"></dd><dt>CE</dt><dd id="fx-ce"></dd>
        <dt>EA</dt><dd id="fx-ea"></dd><dt>CE + EA</dt><dd id="fx-soma"></dd>
        <dt>Excentricidade AC/r</dt><dd id="fx-exc"></dd></dl>
      <p id="fx-situacao" class="fx-nota"></p>
    </section>
    <section class="fx-card"><h2>Explore as duas construções</h2>
      <ol><li>Na versão 0a, reproduza a animação e acompanhe o rastro de E.</li>
      <li>Na versão 0b, use <strong>Avançar um passo</strong> para acumular mediatrizes. Compare o resultado com dois valores de Δt.</li>
      <li>Ative a elipse de referência para comparar sua posição com os pontos E e as tangentes.</li></ol>
    </section>
  </div>
  <section class="fx-card fx-explica"><h2>Por que aparece uma elipse?</h2>
    <p>O ponto E está na mediatriz de AB, portanto EA = EB. Como E pertence ao segmento CB, CE + EB = CB. Assim, a soma das distâncias de E aos focos A e C é constante.</p>
    <p class="fx-formula">CE + EA = CE + EB = r = 2a</p>
    <p>Quando r &gt; AC, cada mediatriz é tangente nesse ponto. Para qualquer outro ponto X da mediatriz, XA = XB e a desigualdade triangular dá CX + XA = CX + XB &gt; CB. Por isso, a reta toca a elipse apenas em E.</p>
    <p>Na demonstração geométrica de Feynman, direções extraídas do círculo de velocidades são relacionadas às tangentes da órbita. Aqui, o controle de velocidade regula a animação da construção geométrica. O ângulo t parametriza B no círculo auxiliar.</p>
  </section>`;
  document.body.append(main);
  for (const no of main.querySelectorAll('[id^="fx-"]')) ui[no.id.slice(3)] = no;
}

function pausa() {
  fx.reproduzindo = false;
  fx.saldo = 0;
  noLoop();
}

function editar(mudar) {
  mudar();
  atualizarControles();
  redraw();
}

function atualizarLeituras() {
  const m = modelo();
  const max = configuracoes[fx.modo].maxAngulo;
  const { E, motivo } = geometria(m.raio, m.angulo);
  ui.angulo.value = m.angulo >= max ? Math.ceil(max * 100) : Math.round(m.angulo * 100);
  ui.anguloValor.textContent = numero(m.angulo, 4) + ' rad';
  ui.angulo.setAttribute('aria-valuetext', ui.anguloValor.textContent);
  ui.focal.textContent = numero(distanciaFocal, 5);
  const ce = E && Math.hypot(E.x, E.y);
  const ea = E && Math.hypot(E.x - A.x, E.y - A.y);
  ui.ce.textContent = E ? numero(ce) : '—';
  ui.ea.textContent = E ? numero(ea) : '—';
  ui.soma.textContent = E ? numero(ce + ea) : '—';
  ui.exc.textContent = m.raio > distanciaFocal ? numero(distanciaFocal / m.raio, 4) : '—';
  ui.situacao.textContent = E
    ? 'O raio é sempre maior que AC. A soma constante define uma elipse.'
    : motivo;
}

function atualizarControles() {
  const m = modelo();
  const config = configuracoes[fx.modo];
  ui.modo.value = fx.modo;
  ui.angulo.max = Math.ceil(config.maxAngulo * 100);
  for (const [id, valor, sufixo] of [
    ['raio', m.raio, ' u'], ['velocidade', fx.velocidade, '×'], ['passo', m.passo, ' rad']
  ]) {
    ui[id].value = valor;
    ui[id + 'Valor'].textContent = numero(valor, 2) + sufixo;
    ui[id].setAttribute('aria-valuetext', ui[id + 'Valor'].textContent);
  }
  ui.passoGrupo.hidden = fx.modo === 'a';
  ui.notaPasso.hidden = m.passo > 0;
  ui.play.disabled = m.passo === 0;
  ui.avancar.disabled = m.passo === 0;
  ui.play.textContent = fx.reproduzindo ? 'Pausar' : 'Reproduzir';
  ui.zoom.textContent = Math.round(fx.zoom * 100) + '%';
  for (const [id, marcado] of Object.entries(fx.camadas)) ui[id].checked = marcado;
  atualizarLeituras();
}

function configurarInterface() {
  ui.download.href = fonteFeynman || 'sketch.js';
  ui.modo.onchange = () => editar(() => { pausa(); fx.modo = ui.modo.value; });
  ui.play.onclick = () => {
    if (fx.reproduzindo) pausa();
    else { guardarRastro(modelo()); fx.reproduzindo = true; loop(); }
    atualizarControles();
  };
  ui.zero.onclick = () => editar(() => { pausa(); modelo().angulo = 0; guardarRastro(modelo()); });
  ui.avancar.onclick = () => editar(() => {
    pausa();
    const m = modelo();
    const max = configuracoes[fx.modo].maxAngulo;
    m.angulo = m.angulo >= max ? 0 : Math.min(max, m.angulo + m.passo);
    guardarRastro(m);
  });
  ui.angulo.oninput = () => editar(() => {
    pausa();
    const max = configuracoes[fx.modo].maxAngulo;
    modelo().angulo = Number(ui.angulo.value) === Number(ui.angulo.max)
      ? max : Number(ui.angulo.value) / 100;
    guardarRastro(modelo());
  });
  ui.velocidade.oninput = () => editar(() => { fx.velocidade = Number(ui.velocidade.value); });
  ui.passo.oninput = () => editar(() => {
    modelo().passo = Number(ui.passo.value);
    if (modelo().passo === 0) pausa();
  });
  ui.raio.oninput = () => editar(() => {
    modelo().raio = Math.min(raioMaximo, Math.max(raioMinimo, ui.raio.valueAsNumber));
    modelo().rastros = [];
  });
  for (const id of Object.keys(fx.camadas)) {
    ui[id].onchange = () => editar(() => { fx.camadas[id] = ui[id].checked; });
  }
  ui.limpar.onclick = () => editar(() => { modelo().rastros = []; });
  ui.menos.onclick = () => editar(() => { fx.zoom = Math.max(.4, fx.zoom / 1.25); });
  ui.mais.onclick = () => editar(() => { fx.zoom = Math.min(8, fx.zoom * 1.25); });
  ui.recentrar.onclick = () => editar(() => { Object.assign(fx, { zoom: 1, dx: 0, dy: 0 }); });
  ui.restaurar.onclick = () => editar(() => {
    pausa();
    fx.modelos[fx.modo] = novoModelo(fx.modo);
    Object.assign(fx, { velocidade: 1, zoom: 1, dx: 0, dy: 0, camadas: { ...camadasIniciais } });
  });
  ui.png.onclick = () => saveCanvas('elipse-feynman', 'png');
}
