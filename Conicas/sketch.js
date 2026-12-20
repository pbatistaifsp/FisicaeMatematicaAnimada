// Cônicas - Interseção de um plano com um cone circular reto duplo. Sketch autônomo para p5.js em modo global.
// A cena usa projeção ortográfica de coordenadas 3D no canvas 2D.
const fonteP3 = typeof document === 'undefined' ? '' : document.currentScript?.src;
const tauP3 = 2 * Math.PI;
const limiteP3 = 16;
const parametrosP3 = { c: 7.632, a: -.97, b: -.1, vel: 1 };
const faixasP3 = { c: [1, 10, .001], a: [-2, 2, .01], b: [-2, 2, .01], vel: [.05, 1, .05] };
const vistaP3 = { azimute: -.65, elevacao: .36, zoom: 1 };
const camadasP3 = { cone: true, plano: true, secao: true, eixos: true, geratriz: true, maisC: false, menosC: false };
const sP3 = { ...parametrosP3, ...vistaP3, camadas: { ...camadasP3 }, animar: 'c', ativo: false, sentido: 1, valorAnimado: null, fundo: 'escuro' };
const uiP3 = {};
const fmtP3 = (n, casas = 3) => n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
const limitarP3 = (n, min, max) => Math.max(min, Math.min(max, n));

function classificarP3(a, b) {
  const m2 = a * a + b * b;
  if (Math.abs(m2 - 1) < 1e-12) return 'Parábola';
  if (m2 === 0) return 'Círculo';
  return m2 < 1 ? 'Elipse' : 'Hipérbole';
}

function secaoP3(a, b, c, folha, amostras = 280) {
  const m = Math.hypot(a, b);
  const rotacao = Math.atan2(b, a);
  // Em z = folha·r, r = c/(folha − m cos θ). O recorte impõe r ≤ limiteP3.
  const corte = m === 0 ? (folha >= c / limiteP3 ? 1 : -Infinity) : (folha - c / limiteP3) / m;
  if (corte < -1) return [];
  const inicio = Math.acos(Math.min(1, corte));
  return Array.from({ length: amostras + 1 }, (_, i) => {
    const t = inicio + (tauP3 - 2 * inicio) * i / amostras;
    const r = c / (folha - m * Math.cos(t));
    return [r * Math.cos(t + rotacao), r * Math.sin(t + rotacao), folha * r];
  });
}

function animarP3(dt) {
  const id = sP3.animar;
  const [min, max, passo] = faixasP3[id];
  const velocidade = sP3.vel * (max - min) / 7;
  const origem = sP3.valorAnimado ?? sP3[id];
  let valor = origem + sP3.sentido * velocidade * dt;
  if (valor > max || valor < min) {
    valor = valor > max ? 2 * max - valor : 2 * min - valor;
    sP3.sentido *= -1;
  }
  sP3.valorAnimado = valor;
  sP3[id] = Number((min + Math.round((valor - min) / passo) * passo).toFixed(3));
}

function projetorP3() {
  const ca = Math.cos(sP3.azimute), sa = Math.sin(sP3.azimute);
  const ce = Math.cos(sP3.elevacao), se = Math.sin(sP3.elevacao);
  const escala = Math.min(width, height) * sP3.zoom / (2.64 * limiteP3);
  return ([x, y, z]) => [
    width / 2 + escala * (ca * x + sa * y),
    height / 2 - escala * (-sa * se * x + ca * se * y + ce * z),
    sa * ce * x - ca * ce * y + se * z
  ];
}

function faceP3(projetar, pontos, cor) {
  const vertices = pontos.map(projetar);
  return { vertices, cor, profundidade: vertices.reduce((soma, v) => soma + v[2], 0) / vertices.length };
}

function pontoConeP3(raio, angulo, folha) {
  return [raio * Math.cos(angulo), raio * Math.sin(angulo), folha * raio];
}

function facesConeP3(projetar, cores) {
  const faces = [];
  for (const folha of [-1, 1]) {
    for (let j = 0; j < 6; j++) {
      const r = limiteP3 * j / 6, R = limiteP3 * (j + 1) / 6;
      for (let k = 0; k < 36; k++) {
        const t = tauP3 * k / 36, u = tauP3 * (k + 1) / 36;
        const pontos = [pontoConeP3(r, t, folha), pontoConeP3(R, t, folha), pontoConeP3(R, u, folha), pontoConeP3(r, u, folha)];
        faces.push(faceP3(projetar, pontos, cores[folha > 0 ? 0 : 1]));
      }
    }
  }
  return faces;
}

function recortarAlturaP3(poligono, nivel, sinal) {
  return poligono.flatMap((P, i) => {
    const Q = poligono[(i + 1) % poligono.length];
    const dentroP = sinal * (P[2] - nivel) <= 0;
    const dentroQ = sinal * (Q[2] - nivel) <= 0;
    if (dentroP === dentroQ) return dentroP ? [P] : [];
    const t = (nivel - P[2]) / (Q[2] - P[2]);
    const X = [P[0] + t * (Q[0] - P[0]), P[1] + t * (Q[1] - P[1]), nivel];
    return dentroP ? [P, X] : [X];
  });
}

function facesPlanoP3(projetar, altura, cor) {
  const faces = [];
  const n = 10;
  for (let i = 0; i < n; i++) {
    const x = limiteP3 * (2 * i / n - 1), X = x + 2 * limiteP3 / n;
    for (let j = 0; j < n; j++) {
      const y = limiteP3 * (2 * j / n - 1), Y = y + 2 * limiteP3 / n;
      const pontos = [[x, y], [X, y], [X, Y], [x, Y]].map(([u, v]) => [u, v, altura(u, v)]);
      const recorte = recortarAlturaP3(recortarAlturaP3(pontos, limiteP3, 1), -limiteP3, -1);
      if (recorte.length >= 3) faces.push(faceP3(projetar, recorte, cor));
    }
  }
  return faces;
}

function desenharFacesP3(faces) {
  noStroke();
  faces.sort((A, B) => A.profundidade - B.profundidade);
  for (const face of faces) {
    fill(face.cor);
    beginShape();
    for (const [x, y] of face.vertices) vertex(x, y);
    endShape(CLOSE);
  }
}

function caminhoP3(projetar, pontos, tinta, espessura, tracejado = []) {
  if (!pontos.length) return;
  drawingContext.setLineDash(tracejado);
  noFill(); stroke(tinta); strokeWeight(espessura);
  beginShape();
  for (const ponto of pontos) {
    const [x, y] = projetar(ponto);
    vertex(x, y);
  }
  endShape();
  drawingContext.setLineDash([]);
}

function desenharMalhaP3(projetar, tinta) {
  for (const folha of [-1, 1]) {
    for (const raio of [4, 8, 12, 16]) {
      const anel = Array.from({ length: 73 }, (_, k) => pontoConeP3(raio, tauP3 * k / 72, folha));
      caminhoP3(projetar, anel, tinta, .8);
    }
    for (let k = 0; k < 12; k++) {
      caminhoP3(projetar, [[0, 0, 0], pontoConeP3(limiteP3, tauP3 * k / 12, folha)], tinta, .8);
    }
  }
}

function eixosP3(projetar, tinta) {
  for (const [i, letra] of ['x', 'y', 'z'].entries()) {
    const eixo = [0, 0, 0], oposto = [0, 0, 0];
    eixo[i] = 1.11 * limiteP3;
    oposto[i] = -eixo[i];
    caminhoP3(projetar, [oposto, eixo], tinta, 1, [4, 5]);
    const [x, y] = projetar(eixo);
    noStroke(); fill(tinta); textSize(13); text(letra, x + 5, y - 5);
  }
}

function desenharP3() {
  const p = projetorP3();
  const { a, b, c, camadas: l } = sP3;
  const claro = sP3.fundo === 'claro';
  const cor = claro
    ? { fundo: '#f4fafb', cone: ['#22858525', '#3c7da82c'], malha: '#306b8182', plano: '#d38c3733', corte: '#8d370c', eixo: '#41616e', geratriz: '#673995', circ: '#126b96', horizontal: '#7a97c229' }
    : { fundo: '#0a151f', cone: ['#53c9be25', '#64a5dc31'], malha: '#94cbd46b', plano: '#ffb85939', corte: '#ffe2a4', eixo: '#b1cad8', geratriz: '#d7acf9', circ: '#9cd8ff', horizontal: '#a9bbff28' };
  background(cor.fundo);
  if (l.eixos) eixosP3(p, cor.eixo);
  const faces = [];
  if (l.cone) faces.push(...facesConeP3(p, cor.cone));
  if (l.plano) faces.push(...facesPlanoP3(p, (x, y) => c + a * x + b * y, cor.plano));
  for (const sinal of [-1, 1]) {
    if (sinal > 0 ? l.maisC : l.menosC) faces.push(...facesPlanoP3(p, () => sinal * c, cor.horizontal));
  }
  desenharFacesP3(faces);
  if (l.cone) desenharMalhaP3(p, cor.malha);
  if (l.secao) {
    for (const folha of [-1, 1]) caminhoP3(p, secaoP3(a, b, c, folha), cor.corte, 3);
  }
  for (const sinal of [-1, 1]) {
    if (sinal > 0 ? l.maisC : l.menosC) {
      const anel = Array.from({ length: 97 }, (_, i) => [c * Math.cos(tauP3 * i / 96), c * Math.sin(tauP3 * i / 96), sinal * c]);
      caminhoP3(p, anel, cor.circ, 2);
    }
  }
  if (l.geratriz && Math.hypot(a, b) > 0) {
    const t = Math.atan2(b, a);
    caminhoP3(p, [[0, 0, 0], pontoConeP3(limiteP3, t, 1)], cor.geratriz, 2, [6, 4]);
  }
}

function setup() {
  montarP3();
  const cv = createCanvas(...tamanhoP3());
  cv.parent(uiP3.cena);
  describe('Cone duplo em perspectiva ortográfica, plano inclinado e curva de interseção. Os controles permitem girar a cena e ajustar o plano.');
  cv.elt.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    cv.elt.setPointerCapture(e.pointerId);
    sP3.arrasto = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  cv.elt.addEventListener('pointermove', e => {
    const arrasto = sP3.arrasto;
    if (arrasto?.id !== e.pointerId) return;
    girarP3((e.clientX - arrasto.x) * .01, (e.clientY - arrasto.y) * .01);
    Object.assign(arrasto, { x: e.clientX, y: e.clientY });
    redraw();
  });
  cv.elt.addEventListener('lostpointercapture', () => { sP3.arrasto = null; });
  conectarP3();
  atualizarP3();
  noLoop();
}

function tamanhoP3() {
  const w = uiP3.cena.clientWidth;
  return [w, Math.min(630, Math.max(350, Math.round(w * .76)))];
}

function windowResized() {
  if (uiP3.cena) resizeCanvas(...tamanhoP3());
}

function draw() {
  if (sP3.ativo) {
    animarP3(Math.min(deltaTime / 1000, .1));
    atualizarP3();
  }
  desenharP3();
}

function girarP3(azimute, elevacao) {
  sP3.azimute = (sP3.azimute + azimute) % tauP3;
  sP3.elevacao = limitarP3(sP3.elevacao + elevacao, -Math.PI / 2, Math.PI / 2);
}

function sliderP3(id, label) {
  const [min, max, passo] = faixasP3[id];
  return `<div class="p3-range"><label for="p3-${id}">${label}</label><output id="p3-${id}Valor" for="p3-${id}" aria-live="off"></output><input id="p3-${id}" type="range" min="${min}" max="${max}" step="${passo}"></div>`;
}

function montarP3() {
  const estilo = document.createElement('style');
  estilo.textContent = `
    :root{color-scheme:dark;background:#0d1923;color:#edf5f9;font-family:system-ui,sans-serif}
    body{margin:0} .p3 *{box-sizing:border-box}
    .p3{max-width:1310px;margin:auto;padding:clamp(15px,3vw,42px)}
    .p3 :is(h1,h2){margin:0;color:#f1f7fb}
    .p3 h1{font:500 clamp(2rem,5vw,3.8rem)/1.04 Georgia,serif}
    .p3 h2{font-size:1.1rem;margin-bottom:.75rem}
    .p3 p,.p3 li{color:#c4d6e2;line-height:1.55}
    .p3 header p{margin:1rem 0 1.45rem;max-width:66ch}
    .p3-grade,.p3-abaixo{display:grid;gap:15px;align-items:start}
    .p3-grade{grid-template-columns:minmax(0,1fr) minmax(275px,348px)}
    .p3-abaixo{grid-template-columns:1fr 1fr;margin-top:15px}
    .p3-cartao{padding:clamp(12px,1.8vw,18px);border:1px solid #36505f;border-radius:13px;background:#162734;min-width:0}
    #p3-cena{overflow:hidden;border:1px solid #3b5569;border-radius:8px;background:#0a151f}
    #p3-cena canvas{display:block;touch-action:none;cursor:grab}
    #p3-cena canvas:active{cursor:grabbing}
    .p3-legenda,.p3-linha{display:flex;flex-wrap:wrap;align-items:center;gap:7px 10px;margin:.65rem 0}
    .p3-legenda{font-size:.9rem;color:#d5e4ed}
    .p3-legenda span::before{display:inline-block;content:'';margin-right:5px;background:var(--cor);width:9px;height:9px;border-radius:50%}
    .p3-gesto{font-size:.9rem;margin-bottom:0}
    .p3 :is(label,summary){font-size:.91rem}
    .p3 summary{font-weight:600;cursor:pointer;margin:.8rem 0 .55rem}
    .p3 :is(button,select,.p3-download){font:inherit;font-size:.88rem;min-height:38px;padding:6px 9px;color:#f1f7fb;background:#213a49;border:1px solid #507083;border-radius:7px;cursor:pointer}
    .p3 :is(button,.p3-download):hover{background:#34556a}
    .p3 .p3-principal{background:#ffe0a4;color:#382306;border-color:#ffe0a4;font-weight:700}
    .p3 .p3-principal:hover{background:#fff0cc}
    .p3 .p3-download{display:inline-flex;align-items:center;text-decoration:none}
    .p3 :focus-visible{outline:2px solid #ffc168;outline-offset:3px}
    .p3 select{margin:3px 0;width:100%}
    .p3-range{margin:.65rem 0;display:grid;grid-template-columns:1fr auto;gap:5px}
    .p3-range input{grid-column:1/-1;width:100%;margin:2px 0;accent-color:#ffda92}
    .p3-camadas,.p3-pares{display:grid;grid-template-columns:1fr 1fr;gap:6px 10px}
    .p3-camadas label{display:flex;align-items:center;gap:5px;min-height:25px}
    .p3-camadas input{accent-color:#ffda92;margin:0}
    .p3 dl{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:7px 10px;margin:0}
    .p3 dt{color:#c4d6e2} .p3 :is(dd,output){font-variant-numeric:tabular-nums}
    .p3 dd{text-align:right;margin:0} .p3 a{color:#bce9fb}
    .p3 .p3-tipo{display:block;font:500 1.65rem Georgia,serif;color:#ffe0a4;margin:0 0 12px}
    .p3-modelo{margin-top:15px} .p3-modelo p:last-child{margin-bottom:0}
    @media(max-width:760px){.p3-grade,.p3-abaixo{grid-template-columns:1fr}}
  `;
  document.head.append(estilo);
  const main = document.createElement('main');
  main.className = 'p3';
  const titulos = { cone:'Cone duplo', plano:'Plano inclinado', secao:'Interseção', eixos:'Eixos', geratriz:'Geratriz guia', maisC:'Corte z = c', menosC:'Corte z = −c' };
  main.innerHTML = `
    <header><h1>Cônicas - Interseção de um plano com um cone circular reto duplo</h1>
      <p>Gire o cone e incline o plano. Compare a elipse, a parábola e a hipérbole à medida que a inclinação cruza a condição de paralelismo com uma geratriz.</p>
    </header>
    <div class="p3-grade">
      <section class="p3-cartao"><h2>Cena tridimensional</h2><div id="p3-cena"></div>
        <div class="p3-legenda"><span style="--cor:#63c9c0">Cone</span><span style="--cor:#e7a34c">Plano</span>
          <span style="--cor:#ffe2a4">Interseção</span><span style="--cor:#d7acf9">Geratriz guia</span></div>
        <p class="p3-gesto">Arraste a cena para girar ou use os botões de rotação. A região desenhada vai de z = −16 a z = 16.</p>
      </section>
      <section class="p3-cartao"><h2>Controles</h2>
        <div class="p3-linha">
          <button type="button" id="p3-parabola" class="p3-principal">Parábola exata</button>
          <button type="button" id="p3-repor">Restaurar Desmos</button>
        </div>
        <div class="p3-pares">${sliderP3('a','Inclinação a')}${sliderP3('b','Inclinação b')}</div>
        ${sliderP3('c','Altura c')}
        <label>Parâmetro animado<select id="p3-animar"><option value="c">Altura c</option><option value="a">Inclinação a</option><option value="b">Inclinação b</option></select></label>
        <div class="p3-linha"><button id="p3-play" type="button">Reproduzir</button></div>
        ${sliderP3('vel','Velocidade da animação')}
        <details open><summary>Camadas</summary><div class="p3-camadas">
          ${Object.entries(titulos).map(([id, label]) => `<label><input id="p3-${id}" type="checkbox">${label}</label>`).join('')}
        </div></details>
        <details open><summary>Vista e zoom</summary>
          <div class="p3-linha">
            <button type="button" id="p3-planoFrente">Vista do plano</button><button type="button" id="p3-vista">Vista inicial</button>
          </div>
          <div class="p3-linha">
            <button type="button" id="p3-esq" aria-label="Girar à esquerda">←</button>
            <button type="button" id="p3-dir" aria-label="Girar à direita">→</button>
            <button type="button" id="p3-cima" aria-label="Girar para cima">↑</button>
            <button type="button" id="p3-baixo" aria-label="Girar para baixo">↓</button>
            <button type="button" id="p3-menos" aria-label="Reduzir zoom">−</button>
            <output id="p3-zoom" aria-live="off">100%</output>
            <button type="button" id="p3-mais" aria-label="Ampliar zoom">+</button>
          </div>
          <label>Fundo da cena<select id="p3-fundo"><option value="escuro">Escuro</option><option value="claro">Claro</option></select></label>
        </details>
        <div class="p3-linha"><button type="button" id="p3-png">Exportar PNG</button><a class="p3-download" id="p3-download" download="sketch.js">Baixar sketch.js completo</a></div>
      </section>
    </div>
    <div class="p3-abaixo">
      <section class="p3-cartao"><h2>Seção obtida</h2><output class="p3-tipo" id="p3-tipo" aria-live="off"></output>
        <dl><dt>Inclinação resultante √(a² + b²)</dt><dd id="p3-m"></dd>
          <dt>Ângulo com a horizontal</dt><dd id="p3-graus"></dd>
          <dt>Equação do plano</dt><dd id="p3-equacao"></dd></dl>
        <p id="p3-nota"></p>
      </section>
      <section class="p3-cartao"><h2>Experimente</h2>
        <ol><li>Escolha <strong>Parábola exata</strong> e gire a cena para comparar o plano e a geratriz.</li>
          <li>Anime c. Observe o deslocamento do plano com o tipo de seção fixo.</li>
          <li>Com b = 0, varie a de −0,90 a −1,10 para passar pela condição parabólica.</li></ol>
      </section>
    </div>
    <section class="p3-cartao p3-modelo"><h2>Do cone à parábola</h2>
      <p>O cone z² = x² + y² tem geratrizes que formam 45° com a horizontal. O plano z = c + ax + by faz um ângulo arctan(√(a² + b²)) com a horizontal. O corte é parabólico quando √(a² + b²) = 1, pois o plano fica paralelo à geratriz guia.</p>
      <p>Com c positivo, um plano horizontal produz um círculo. Uma inclinação entre 0 e 1 produz uma elipse. Uma inclinação maior que 1 produz uma hipérbole, com um ramo em cada folha do cone. O recorte da cena pode deixar parte da curva fora da janela.</p>
      <p><a href="https://www.desmos.com/3d/79dfd871b5" target="_blank" rel="noopener noreferrer">Ver construção original no Desmos 3D</a></p>
    </section>`;
  document.body.append(main);
  for (const e of main.querySelectorAll('[id^="p3-"]')) uiP3[e.id.slice(3)] = e;
}

function atualizarP3() {
  for (const [id, casas, sufixo] of [['a',2,''], ['b',2,''], ['c',3,' u'], ['vel',2,'×']]) {
    uiP3[id].value = sP3[id];
    const texto = fmtP3(sP3[id], casas) + sufixo;
    uiP3[id + 'Valor'].textContent = texto;
    uiP3[id].setAttribute('aria-valuetext', texto);
  }
  uiP3.play.textContent = sP3.ativo ? 'Pausar' : 'Reproduzir';
  uiP3.animar.value = sP3.animar;
  uiP3.fundo.value = sP3.fundo;
  uiP3.zoom.textContent = Math.round(100 * sP3.zoom) + '%';
  for (const [id, valor] of Object.entries(sP3.camadas)) uiP3[id].checked = valor;
  const { a, b, c } = sP3;
  const tipo = classificarP3(a, b);
  const m = Math.hypot(a, b);
  const termo = (k, eixo) => `${k < 0 ? '−' : '+'} ${fmtP3(Math.abs(k), 2)}${eixo}`;
  uiP3.tipo.textContent = tipo;
  uiP3.m.textContent = fmtP3(m, 4);
  uiP3.graus.textContent = fmtP3(Math.atan(m) * 180 / Math.PI, 2) + '°';
  uiP3.equacao.textContent = `z = ${fmtP3(c)} ${termo(a, 'x')} ${termo(b, 'y')}`;
  uiP3.nota.textContent = {
    'Círculo':'O plano horizontal corta uma folha do cone.',
    'Elipse':'A inclinação é menor que 45°. A curva fechada pode ultrapassar o recorte da cena.',
    'Parábola':'O plano está a 45° e é paralelo à geratriz guia.',
    'Hipérbole':'A inclinação é maior que 45°. A curva se estende pelas duas folhas do cone.'
  }[tipo];
}

function pararP3() {
  sP3.ativo = false;
  sP3.valorAnimado = null;
  noLoop();
}

function editarP3(fn) {
  fn();
  atualizarP3();
  redraw();
}

function conectarP3() {
  uiP3.download.href = fonteP3 || 'sketch.js';
  for (const id of Object.keys(faixasP3)) {
    uiP3[id].oninput = () => editarP3(() => {
      if (id === sP3.animar) pararP3();
      sP3[id] = uiP3[id].valueAsNumber;
    });
  }
  uiP3.animar.onchange = () => editarP3(() => { pararP3(); sP3.animar = uiP3.animar.value; sP3.sentido = 1; });
  uiP3.play.onclick = () => {
    if (sP3.ativo) pararP3();
    else { sP3.ativo = true; loop(); }
    atualizarP3();
    redraw();
  };
  uiP3.parabola.onclick = () => editarP3(() => { pararP3(); sP3.a = -1; sP3.b = 0; sP3.animar = 'c'; sP3.sentido = 1; });
  uiP3.repor.onclick = () => editarP3(() => {
    pararP3();
    Object.assign(sP3, parametrosP3, vistaP3, { animar:'c', sentido:1, fundo:'escuro', camadas:{ ...camadasP3 } });
  });
  for (const id of Object.keys(camadasP3)) uiP3[id].onchange = () => editarP3(() => { sP3.camadas[id] = uiP3[id].checked; });
  for (const [id, a, e] of [['esq',-.18,0], ['dir',.18,0], ['cima',0,.18], ['baixo',0,-.18]]) {
    uiP3[id].onclick = () => editarP3(() => girarP3(a, e));
  }
  uiP3.vista.onclick = () => editarP3(() => Object.assign(sP3, vistaP3));
  uiP3.planoFrente.onclick = () => editarP3(() => {
    sP3.azimute = Math.atan2(-sP3.a, sP3.b);
    sP3.elevacao = Math.atan2(1, Math.hypot(sP3.a, sP3.b));
  });
  const mudarZoom = fator => editarP3(() => { sP3.zoom = limitarP3(fator * sP3.zoom, .5, 3); });
  uiP3.mais.onclick = () => mudarZoom(1.25);
  uiP3.menos.onclick = () => mudarZoom(.8);
  uiP3.fundo.onchange = () => editarP3(() => { sP3.fundo = uiP3.fundo.value; });
  uiP3.png.onclick = () => saveCanvas('conicas-parabola-3d', 'png');
}
