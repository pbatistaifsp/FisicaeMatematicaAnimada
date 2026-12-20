// Hipocicloide de N cúspides. Sketch único para p5.js em modo global.
const epFonte = typeof document === 'undefined' ? '' : document.currentScript?.src;
const epTau = 2 * Math.PI;
const epTempoMax = 62.83185;
const epInicial = { N: 5, r1: 5, t: 52.63, velocidade: 1 };
const epCamadas = { curva: true, fixa: true, movel: true, vetores: false, guiaInterna: false, contato: false, cuspides: false, eixos: false, grade: false, rotulos: false };
const ep = { ...epInicial, camadas: { ...epCamadas }, ativo: false, sentido: 1, zoom: 1, dx: 0, dy: 0, arrasto: null };
const epUI = {};
const epFmt = (n, casas = 2) => (Math.abs(n) < .5 * 10 ** -casas ? 0 : n)
  .toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });

function epModelo(N, r1) {
  const n = N - 1;
  const r2 = r1 / n;
  return { n, N, r1, r2, R: r1 + r2, w1: 1, w2: -n };
}

function epPosicao({ n, r1, r2, R }, angulo) {
  const cos = Math.cos(angulo), sen = Math.sin(angulo);
  const P1 = [r1 * cos, r1 * sen];
  const P2 = [P1[0] + r2 * Math.cos(n * angulo), P1[1] - r2 * Math.sin(n * angulo)];
  return { P1, P2, contato: [R * cos, R * sen] };
}

function epCuspides(m) {
  if (m.R === 0) return [];
  return Array.from({ length: m.N }, (_, k) => epPosicao(m, epTau * k / m.N).contato);
}

function epAvancar(dt) {
  const incremento = dt * ep.velocidade * ep.sentido;
  let t = ep.t + incremento;
  if (t > epTempoMax || t < 0) {
    t = t > epTempoMax ? 2 * epTempoMax - t : -t;
    ep.sentido *= -1;
  }
  ep.t = t;
}

function setup() {
  epMontar();
  const cv = createCanvas(...epTamanho());
  cv.parent(epUI.plano);
  describe('A circunferência móvel, centrada em P1, rola internamente sobre a fixa. P2 percorre a hipocicloide.');
  cv.elt.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    cv.elt.setPointerCapture(e.pointerId);
    ep.arrasto = { id: e.pointerId, x: e.clientX - ep.dx, y: e.clientY - ep.dy };
  });
  cv.elt.addEventListener('pointermove', e => {
    if (ep.arrasto?.id !== e.pointerId) return;
    ep.dx = e.clientX - ep.arrasto.x;
    ep.dy = e.clientY - ep.arrasto.y;
    redraw();
  });
  cv.elt.addEventListener('lostpointercapture', () => { ep.arrasto = null; });
  epConectar();
  epAtualizar();
  noLoop();
}

function epTamanho() {
  const w = epUI.plano.clientWidth;
  return [w, Math.min(630, Math.max(335, Math.round(w * .75)))];
}

function windowResized() {
  if (epUI.plano) resizeCanvas(...epTamanho());
}

function epProjecao() {
  const s = ep.zoom * Math.min(width, height) / 17.2;
  const x0 = width / 2 + ep.dx, y0 = height / 2 + ep.dy;
  return { s, x0, y0, projetar: ([x, y]) => [x0 + s * x, y0 - s * y] };
}

function draw() {
  if (ep.ativo) { epAvancar(Math.min(deltaTime / 1000, .1)); epAtualizar(); }
  const m = epModelo(ep.N, ep.r1);
  const { P1, P2, contato } = epPosicao(m, ep.t);
  const { s, x0, y0, projetar: p } = epProjecao();
  const l = ep.camadas;
  // Oceano — mesmas cores do epiciclo de referência.
  const cor = { fundo:'#000000', curva:'#4fcedc', guia:'#ffa86c', movel:'#bd97f3', eixo:'#8295a6', grade:'#293342', texto:'#e8edf5', cusp:'#bd97f3' };
  background(cor.fundo);
  if (l.grade) {
    const passo = s * Math.max(1, Math.ceil(20 / s));
    stroke(cor.grade); strokeWeight(1);
    for (let x = ((x0 % passo) + passo) % passo; x < width; x += passo) line(x, 0, x, height);
    for (let y = ((y0 % passo) + passo) % passo; y < height; y += passo) line(0, y, width, y);
  }
  if (l.eixos) {
    stroke(cor.eixo); strokeWeight(1); line(0, y0, width, y0); line(x0, 0, x0, height);
    if (l.rotulos) {
      noStroke(); fill(cor.texto); textSize(12);
      text('x', width - 16, y0 - 8); text('y', x0 + 8, 15);
    }
  }
  if (l.fixa && m.R > 0) {
    noFill(); stroke(cor.guia); strokeWeight(1); circle(...p([0, 0]), 2 * m.R * s);
  }
  if (l.movel && m.r2 > 0) {
    drawingContext.setLineDash([5, 5]);
    noFill(); stroke(cor.movel); strokeWeight(1); circle(...p(P1), 2 * m.r2 * s);
    drawingContext.setLineDash([]);
  }
  if (l.curva) {
    if (m.r1 > 0) {
      noFill(); stroke(cor.curva); strokeWeight(2.5);
      beginShape();
      const nAmostras = 160 * m.N;
      for (let k = 0; k <= nAmostras; k++) vertex(...p(epPosicao(m, epTau * k / nAmostras).P2));
      endShape();
    } else epPonto(p, [0, 0], cor.curva, '', 7);
  }
  if (l.guiaInterna && m.r1 > 0) {
    noFill(); stroke(cor.eixo); strokeWeight(1);
    circle(...p([0, 0]), 2 * (m.r1 - m.r2) * s);
  }
  stroke(cor.guia); strokeWeight(1.2);
  line(...p([0, 0]), ...p(P1));
  if (l.cuspides) {
    epCuspides(m).forEach((P, i) => epPonto(p, P, cor.cusp, 'C' + (i + 1), 7));
  }
  if (l.vetores) {
    stroke(cor.guia); strokeWeight(1.2);
    stroke(cor.movel); line(...p(P1), ...p(P2));
    stroke(cor.curva); line(...p([0, 0]), ...p(P2));
  }
  if (l.contato && m.R > 0) epPonto(p, contato, cor.cusp, "T", 6);
  epPonto(p, [0, 0], cor.guia, 'O', 6);
  epPonto(p, P1, cor.guia, 'P₁', 7);
  epPonto(p, P2, cor.curva, 'P₂', 9);
}

function epPonto(p, P, cor, rotulo, diametro) {
  const [x, y] = p(P);
  noStroke(); fill(cor); circle(x, y, diametro);
  if (ep.camadas.rotulos && rotulo) { textSize(13); text(rotulo, x + 7, y - 7); }
}

function epSlider(id, rotulo, min, max, passo) {
  return `<div class="ep-slider"><label for="ep-${id}">${rotulo}</label><output id="ep-${id}Valor" for="ep-${id}" aria-live="off"></output><input type="range" id="ep-${id}" min="${min}" max="${max}" step="${passo}"></div>`;
}

function epMontar() {
  const estilo = document.createElement('style');
  estilo.textContent = `
    :root{color-scheme:dark;background:#000000;color:#eef7f7;font-family:system-ui,sans-serif}
    body{margin:0} .ep-main *{box-sizing:border-box}
    .ep-main{max-width:1300px;margin:auto;padding:clamp(16px,3.2vw,42px)}
    .ep-main :is(h1,h2){color:#f6fbfb;margin:0}
    .ep-main h1{font:500 clamp(2.3rem,5.6vw,4.4rem)/1.02 Georgia,serif}
    .ep-main h2{font-size:1.1rem;margin-bottom:.8rem}
    .ep-main p,.ep-main li{color:#c0d3db;line-height:1.55}
    .ep-main header p{margin:.95rem 0 1.4rem;max-width:75ch}
    .ep-layout,.ep-abaixo{display:grid;gap:15px;align-items:start}
    .ep-layout{grid-template-columns:minmax(0,1fr) minmax(280px,340px)}
    .ep-abaixo{grid-template-columns:1fr 1fr;margin-top:15px}
    .ep-card{min-width:0;background:#182a34;border:1px solid #36545f;border-radius:13px;padding:clamp(13px,1.8vw,19px)}
    #ep-plano{border:1px solid #405e66;border-radius:9px;overflow:hidden;background:#000000}
    #ep-plano canvas{display:block;touch-action:none;cursor:grab}
    #ep-plano canvas:active{cursor:grabbing}
    .ep-linha,.ep-legenda{display:flex;flex-wrap:wrap;align-items:center;gap:7px 10px;margin:.65rem 0}
    .ep-legenda{font-size:.9rem;color:#d1e4e7;margin-bottom:0}
    .ep-legenda span::before{content:'';display:inline-block;width:.62rem;height:.62rem;border-radius:50%;background:var(--cor);margin-right:5px}
    .ep-slider{display:grid;grid-template-columns:1fr auto;gap:4px;margin:.65rem 0}
    .ep-slider input{grid-column:1/-1;width:100%;margin:3px 0;accent-color:#4fcedc}
    .ep-main :is(button,select,.ep-download){background:#243e49;color:#f3fafb;border:1px solid #54747e;border-radius:7px;min-height:39px;padding:6px 8px;cursor:pointer;font:inherit;font-size:.9rem}
    .ep-main :is(button,.ep-download):hover{background:#335867}
    .ep-main button:disabled{cursor:default;opacity:.55}
    .ep-main .ep-play{background:#4fcedc;color:#14372d;border-color:#4fcedc;font-weight:700}
    .ep-main .ep-play:hover{background:#b2f4de}
    .ep-main select{width:100%;margin-top:4px}
    .ep-main .ep-download{display:inline-flex;align-items:center;text-decoration:none}
    .ep-main :focus-visible{outline:2px solid #ffdb99;outline-offset:3px}
    .ep-main :is(label,summary){font-size:.91rem}
    .ep-main summary{cursor:pointer;margin:.72rem 0 .43rem;font-weight:600}
    .ep-pares,.ep-checks{display:grid;grid-template-columns:1fr 1fr;gap:5px 10px}
    .ep-checks label{display:flex;align-items:center;gap:5px;min-height:27px}
    .ep-checks input{margin:0;accent-color:#4fcedc}
    .ep-main dl{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:7px 10px;margin:0}
    .ep-main dt{color:#c0d3db} .ep-main dd{margin:0;text-align:right}
    .ep-main :is(dd,output){font-variant-numeric:tabular-nums}
    .ep-main .ep-nota{min-height:1.55em;margin-bottom:0;font-size:.92rem}
    .ep-explica{margin-top:15px}
    @media(max-width:760px){.ep-layout,.ep-abaixo{grid-template-columns:1fr}}
  `;
  document.head.append(estilo);
  const main = document.createElement('main');
  main.className = 'ep-main';
  const camadas = { curva:'Hipocicloide', fixa:'Circunferência fixa', movel:'Circunferência móvel', vetores:'Segmentos auxiliares', guiaInterna:'Guia de raio mínimo', contato:'Ponto de contato', cuspides:'Marcas das cúspides', eixos:'Eixos', grade:'Grade', rotulos:'Rótulos' };
  main.innerHTML = `
    <header><h1>Hipocicloide de N cúspides</h1>
      <p>Acompanhe P₂ enquanto a circunferência móvel rola no interior da fixa. Mude N para ver como a razão entre os raios determina o número de cúspides.</p></header>
    <div class="ep-layout">
      <section class="ep-card"><h2>Rolamento e trajetória</h2><div id="ep-plano"></div>
        <div class="ep-legenda"><span style="--cor:#4fcedc">Trajetória e ponto P₂</span><span style="--cor:#ffa86c">Referência e centro P₁</span><span style="--cor:#bd97f3">Círculo móvel, contato e cúspides</span></div>
        <p class="ep-nota">Arraste o plano para deslocar a vista.</p>
      </section>
      <section class="ep-card"><h2>Controles</h2>
        ${epSlider('N','Número de cúspides N',3,11,1)}
        ${epSlider('r1','Distância OP₁',0,5,.01)}
        ${epSlider('t','Parâmetro t₁',0,Math.ceil(epTempoMax*100),1)}
        <div class="ep-linha"><button type="button" id="ep-play" class="ep-play">Reproduzir</button><button type="button" id="ep-zero">Voltar a t₁ = 0</button><button type="button" id="ep-cuspide">Ir à primeira cúspide</button></div>
        ${epSlider('velocidade','Velocidade da animação',.05,1,.05)}
        <details open><summary>Camadas</summary><div class="ep-checks">
          ${Object.entries(camadas).map(([id, label])=>`<label><input type="checkbox" id="ep-${id}">${label}</label>`).join('')}
        </div></details>
        <details open><summary>Vista e exportação</summary>
          <div class="ep-linha"><button id="ep-menos" type="button" aria-label="Reduzir zoom">−</button><output id="ep-zoom">100%</output>
            <button id="ep-mais" type="button" aria-label="Ampliar zoom">+</button><button id="ep-centro" type="button">Recentrar</button></div>
          <div class="ep-linha"><button id="ep-repor" type="button">Restaurar GeoGebra</button>
            <button id="ep-png" type="button">Exportar PNG</button><a id="ep-download" class="ep-download" download="sketch.js">Baixar sketch.js completo</a></div>
        </details>
      </section>
    </div>
    <div class="ep-abaixo">
      <section class="ep-card"><h2>Parâmetros e posição</h2>
        <dl><dt>n no GeoGebra</dt><dd id="ep-n"></dd><dt>Raio fixo R = r₁ + r₂</dt><dd id="ep-R"></dd>
          <dt>Raio móvel r₂ = r₁/n</dt><dd id="ep-r2"></dd><dt>Velocidade ω₂ = −nω₁</dt><dd id="ep-w2"></dd>
          <dt>Coordenadas de P₂</dt><dd id="ep-posicao"></dd></dl>
        <p id="ep-nota" class="ep-nota"></p>
      </section>
      <section class="ep-card"><h2>Experimente</h2>
        <ol><li>Ative as marcas das cúspides. Compare N = 3 (deltoide), N = 4 (astroide) e N = 5.</li>
          <li>Ative o ponto de contato e use <strong>Ir à primeira cúspide</strong>. Observe a coincidência entre P₂ e o contato.</li>
          <li>Mude a distância OP₁ e compare o tamanho da curva e a contagem das cúspides.</li></ol>
      </section>
    </div>
    <section class="ep-card ep-explica"><h2>Por que aparecem N cúspides?</h2>
      <p>No GeoGebra, o centro P₁ está à distância r₁ de O, a circunferência móvel tem raio r₂ = r₁/n e a fixa tem raio R = r₁ + r₂. Logo, R/r₂ = n + 1 = N quando os raios são positivos.</p>
      <p>Com θ = ω₁t₁ e ω₁ = 1, o ponto traçador é P₂ = r₁(cos θ, sen θ) + r₂(cos nθ, −sen nθ). O sinal oposto na rotação do raio móvel produz o rolamento interno. As velocidades dos dois movimentos se cancelam quando Nθ é múltiplo de 2π. Numa volta de P₁, há N posições assim, todas sobre a circunferência fixa.</p>
      <p>A curva salva no GeoGebra percorre cinco voltas no mesmo lugar geométrico. O desenho usa uma volta completa. A animação inicia pausada no instante salvo, t₁ = 52,63.</p>
    </section>`;
  document.body.append(main);
  for (const e of main.querySelectorAll('[id^="ep-"]')) epUI[e.id.slice(3)] = e;
}

function epAtualizar() {
  const m = epModelo(ep.N, ep.r1);
  const P = epPosicao(m, ep.t).P2;
  for (const [id, casas, sufixo] of [['N',0,''], ['r1',2,' u'], ['t',2,''], ['velocidade',2,'×']]) {
    epUI[id].value = id === 't' ? (ep.t === epTempoMax ? Math.ceil(epTempoMax * 100) : Math.round(ep.t * 100)) : ep[id];
    const valor = epFmt(ep[id], casas) + sufixo;
    epUI[id + 'Valor'].textContent = valor;
    epUI[id].setAttribute('aria-valuetext', valor);
  }
  epUI.n.textContent = m.n;
  epUI.R.textContent = epFmt(m.R, 3) + ' u';
  epUI.r2.textContent = epFmt(m.r2, 3) + ' u';
  epUI.w2.textContent = epFmt(m.w2) + ' rad/u.t.';
  epUI.posicao.textContent = `(${epFmt(P[0], 3)}; ${epFmt(P[1], 3)})`;
  epUI.cuspide.disabled = m.R === 0;
  epUI.nota.textContent = m.R === 0 ? 'Com r₁ = 0, a construção se reduz à origem.'
    : 'P₂ coincide com o ponto de contato em cada cúspide.';
  epUI.play.textContent = ep.ativo ? 'Pausar' : 'Reproduzir';
  epUI.zoom.textContent = Math.round(100 * ep.zoom) + '%';
  for (const [id, valor] of Object.entries(ep.camadas)) epUI[id].checked = valor;
}

function epParar() { ep.ativo = false; noLoop(); }
function epEditar(fn) { fn(); epAtualizar(); redraw(); }

function epConectar() {
  epUI.download.href = epFonte || 'sketch.js';
  for (const id of ['N', 'r1', 'velocidade']) {
    epUI[id].oninput = () => epEditar(() => { ep[id] = epUI[id].valueAsNumber; });
  }
  epUI.t.oninput = () => epEditar(() => {
    epParar();
    ep.t = Math.min(epTempoMax, epUI.t.valueAsNumber / 100);
  });
  epUI.play.onclick = () => {
    if (ep.ativo) epParar();
    else { ep.ativo = true; loop(); }
    epAtualizar();
    redraw();
  };
  epUI.zero.onclick = () => epEditar(() => { epParar(); ep.t = 0; ep.sentido = 1; });
  epUI.cuspide.onclick = () => epEditar(() => { epParar(); ep.t = 0; ep.camadas.contato = true; ep.camadas.cuspides = true; ep.sentido = 1; });
  for (const id of Object.keys(ep.camadas)) {
    epUI[id].onchange = () => epEditar(() => { ep.camadas[id] = epUI[id].checked; });
  }
  epUI.menos.onclick = () => epEditar(() => { ep.zoom = Math.max(.5, ep.zoom * .8); });
  epUI.mais.onclick = () => epEditar(() => { ep.zoom = Math.min(8, ep.zoom * 1.25); });
  epUI.centro.onclick = () => epEditar(() => Object.assign(ep, { zoom: 1, dx: 0, dy: 0 }));
  epUI.repor.onclick = () => epEditar(() => {
    epParar();
    Object.assign(ep, epInicial, { camadas: { ...epCamadas }, zoom: 1, dx: 0, dy: 0, sentido: 1 });
  });
  epUI.png.onclick = () => saveCanvas('hipocicloide-n-cuspides', 'png');
}
