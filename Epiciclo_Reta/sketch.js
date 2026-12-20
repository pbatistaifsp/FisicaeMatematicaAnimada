// Epiciclo e Reta. Sketch único para p5.js em modo global.
const epFonte = typeof document === 'undefined' ? '' : document.currentScript?.src;
const epTau = 2 * Math.PI;
const epTempoMax = 62.83185;
const epInicial = { sinal: -1, r1: 10, w1: 2.7, t: 0, fase: .96, velocidade: 1, modo: 'geogebra' };
const epCamadas = { curva: true, guia: true, movel: true, vetores: true, resultante: false, rastros: true, eixos: false, grade: false, rotulos: false };
const ep = { ...epInicial, camadas: { ...epCamadas }, ativo: false, sentido: 1, zoom: 1, dx: 0, dy: 0, arrasto: null, trilha: [] };
const epUI = {};
const epFmt = (n, casas = 2) => (Math.abs(n) < .5 * 10 ** -casas ? 0 : n)
  .toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });

function epModelo(r1, sinal, w1) {
  return { r1, r2: sinal * r1, w1, w2: -w1, sinal };
}

function epPosicao({ r1, r2 }, angulo) {
  const cos = Math.cos(angulo), sen = Math.sin(angulo);
  const P1 = [r1 * cos, r1 * sen];
  const segundo = [r2 * cos, -r2 * sen];
  return { P1, segundo, P2: [P1[0] + segundo[0], P1[1] + segundo[1]] };
}

function epGuardarRastro() {
  if (!ep.camadas.rastros || ep.r1 === 0 || ep.w1 === 0) return;
  const angulo = ep.w1 * ep.t;
  const anterior = ep.trilha.at(-1);
  if (anterior !== undefined && Math.abs(angulo - anterior) < .09) return;
  ep.trilha.push(angulo);
  if (ep.trilha.length > 180) ep.trilha.shift();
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
  describe('Dois movimentos circulares de igual amplitude e sentidos opostos. P2 percorre um segmento horizontal ou vertical.');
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
  const s = ep.zoom * Math.min(width, height) / (2.24 * Math.max(20, 2 * Math.abs(ep.r1)));
  const x0 = width / 2 + ep.dx, y0 = height / 2 + ep.dy;
  return { s, x0, y0, projetar: ([x, y]) => [x0 + s * x, y0 - s * y] };
}

function draw() {
  if (ep.ativo) { epAvancar(Math.min(deltaTime / 1000, .1)); epGuardarRastro(); epAtualizar(); }
  const m = epModelo(ep.r1, ep.sinal, ep.w1);
  const { P1, P2 } = epPosicao(m, ep.w1 * ep.t);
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
  // Os três lugares geométricos do GeoGebra usam parâmetro de 0 a 2π.
  const alcance = ep.modo === 'geometrico' ? epTau : Math.min(epTau * Math.abs(m.w1), epTau);
  if (l.guia) epCircunferencia(p, [0, 0], m.r1, -ep.fase, alcance, m.w1, cor.guia);
  if (l.movel) epCircunferencia(p, P1, m.r2, 0, alcance, m.w2, cor.movel, [5, 5]);
  if (l.rastros) {
    stroke('#4fcedc27'); strokeWeight(1);
    for (const angulo of ep.trilha) {
      const passado = epPosicao(m, angulo);
      line(...p([0, 0]), ...p(passado.P1));
      line(...p(passado.P1), ...p(passado.P2));
    }
  }
  if (l.curva) {
    if (alcance > 0 && m.r1 !== 0) {
      noFill(); stroke(cor.curva); strokeWeight(3);
      beginShape();
      for (let k = 0; k <= 240; k++) {
        const theta = (Math.sign(m.w1) || 1) * alcance * k / 240;
        vertex(...p(epPosicao(m, theta).P2));
      }
      endShape();
    } else epPonto(p, epPosicao(m, 0).P2, cor.curva, '', 7);
  }
  if (l.vetores) {
    stroke(cor.guia); strokeWeight(1.5); line(...p([0, 0]), ...p(P1));
    stroke(cor.movel); line(...p(P1), ...p(P2));
  }
  if (l.resultante) {
    stroke(cor.curva); strokeWeight(1.2); line(...p([0, 0]), ...p(P2));
  }
  epPonto(p, [0, 0], cor.guia, 'O', 6);
  epPonto(p, P1, cor.guia, 'P₁', 7);
  epPonto(p, P2, cor.curva, 'P₂', 9);
}

function epCircunferencia(p, centro, raio, fase, alcance, omega, cor, tracejado = []) {
  const ponto = theta => [centro[0] + raio * Math.cos(theta), centro[1] + raio * Math.sin(theta)];
  if (alcance === 0 || raio === 0) {
    epPonto(p, ponto(fase), cor, '', 4);
    return;
  }
  const sentido = Math.sign(omega) || 1;
  drawingContext.setLineDash(tracejado);
  noFill(); stroke(cor); strokeWeight(1);
  beginShape();
  for (let k = 0; k <= 160; k++) vertex(...p(ponto(fase + sentido * alcance * k / 160)));
  endShape();
  drawingContext.setLineDash([]);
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
  const camadas = { curva:'Trajetória de P₂', guia:'Circunferência auxiliar', movel:'Circunferência móvel', vetores:'Segmentos da composição', resultante:'Segmento OP₂', rastros:'Rastros dos segmentos', eixos:'Eixos', grade:'Grade', rotulos:'Rótulos' };
  main.innerHTML = `
    <header><h1>Epiciclo e Reta</h1>
      <p>Some dois movimentos circulares e observe uma componente se cancelar. Alterne o sinal de r₂ para obter um segmento vertical ou horizontal.</p></header>
    <div class="ep-layout">
      <section class="ep-card"><h2>Composição e trajetória</h2><div id="ep-plano"></div>
        <div class="ep-legenda"><span style="--cor:#4fcedc">Trajetória e ponto P₂</span><span style="--cor:#ffa86c">Primeiro segmento e centro P₁</span><span style="--cor:#bd97f3">Segundo segmento</span></div>
        <p class="ep-nota">Arraste o plano para deslocar a vista.</p>
      </section>
      <section class="ep-card"><h2>Controles</h2>
        <label>Trajetória<select id="ep-sinal"><option value="-1">Vertical (s = −1)</option><option value="1">Horizontal (s = +1)</option></select></label>
        <div class="ep-pares">${epSlider('r1','Amplitude r₁',-5,20,.01)}${epSlider('w1','Velocidade angular ω₁',-10,10,.01)}</div>
        ${epSlider('t','Parâmetro t₁',0,Math.ceil(epTempoMax*100),1)}
        <div class="ep-linha"><button type="button" id="ep-play" class="ep-play">Reproduzir</button><button type="button" id="ep-zero">Voltar a t₁ = 0</button><button type="button" id="ep-limpar">Limpar rastros</button></div>
        ${epSlider('velocidade','Velocidade da animação',.05,1,.05)}
        ${epSlider('fase','Fase t₂ da circunferência auxiliar',0,315,1)}
        <label>Trecho da curva<select id="ep-modo"><option value="geogebra">Trecho do GeoGebra</option><option value="geometrico">Uma volta geométrica</option></select></label>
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
        <dl><dt>Amplitude r₂ = s·r₁</dt><dd id="ep-r2"></dd>
          <dt>Velocidade ω₂ = −ω₁</dt><dd id="ep-w2"></dd>
          <dt>Componente x</dt><dd id="ep-x"></dd><dt>Componente y</dt><dd id="ep-y"></dd>
          <dt>Posição de P₂</dt><dd id="ep-posicao"></dd><dt>Comprimento do segmento completo</dt><dd id="ep-comprimento"></dd></dl>
        <p id="ep-nota" class="ep-nota"></p>
      </section>
      <section class="ep-card"><h2>Experimente</h2>
        <ol><li>Ative os eixos e alterne entre <strong>Vertical</strong> e <strong>Horizontal</strong>. Observe qual componente é zero.</li>
          <li>Reduza a velocidade da animação para acompanhar a soma dos vetores e a inversão do movimento nos extremos do segmento.</li>
          <li>Varie t₂. Essa fase atua na circunferência auxiliar e deixa a posição de P₂ intacta.</li></ol>
      </section>
    </div>
    <section class="ep-card ep-explica"><h2>Por que a trajetória fica sobre uma reta?</h2>
      <p>Para θ = ω₁t₁, o primeiro vetor é r₁(cos θ, sen θ) e o segundo é sr₁(cos θ, −sen θ). A soma dá x = (1 + s)r₁ cos θ e y = (1 − s)r₁ sen θ.</p>
      <p>Em s = −1, o ponto oscila no segmento vertical. Em s = +1, oscila no horizontal. Em uma volta completa, as extremidades ficam a 2|r₁| da origem. O seletor <strong>Uma volta geométrica</strong> mostra o segmento completo, inclusive quando o tempo parametrizado no GeoGebra cobre menos de uma volta.</p>
      <p>O arquivo salva r₁ = 10, ω₁ = 2,7, s = −1 e t₂ = 0,96. O controle de r₁ usa o intervalo registrado no arquivo. Os rastros mostram as últimas posições dos dois segmentos enquanto a animação avança.</p>
    </section>`;
  document.body.append(main);
  for (const e of main.querySelectorAll('[id^="ep-"]')) epUI[e.id.slice(3)] = e;
}

function epAtualizar() {
  const m = epModelo(ep.r1, ep.sinal, ep.w1);
  const { P1, segundo, P2 } = epPosicao(m, ep.w1 * ep.t);
  for (const [id, casas, sufixo] of [['r1',2,' u'], ['w1',2,' rad/u.t.'], ['t',2,''], ['fase',3,' rad'], ['velocidade',2,'×']]) {
    const escalado = id === 't' || id === 'fase';
    const limite = id === 't' ? epTempoMax : Math.PI;
    epUI[id].value = escalado ? (ep[id] === limite ? Math.ceil(limite * 100) : Math.round(ep[id] * 100)) : ep[id];
    const valor = epFmt(ep[id], casas) + sufixo;
    epUI[id + 'Valor'].textContent = valor;
    epUI[id].setAttribute('aria-valuetext', valor);
  }
  epUI.r2.textContent = epFmt(m.r2) + ' u';
  epUI.w2.textContent = epFmt(m.w2) + ' rad/u.t.';
  epUI.posicao.textContent = `(${epFmt(P2[0], 3)}; ${epFmt(P2[1], 3)})`;
  [epUI.x, epUI.y].forEach((saida, i) => {
    saida.textContent = `${epFmt(P1[i], 3)} + (${epFmt(segundo[i], 3)}) = ${epFmt(P2[i], 3)}`;
  });
  epUI.comprimento.textContent = epFmt(4 * Math.abs(m.r1), 3) + ' u';
  epUI.nota.textContent = m.r1 === 0 ? 'Com r₁ = 0, os dois vetores se reduzem à origem.'
    : m.w1 === 0 ? 'Com ω₁ = 0, P₂ permanece parado.'
    : m.sinal < 0 ? 'As componentes horizontais se cancelam.' : 'As componentes verticais se cancelam.';
  epUI.play.textContent = ep.ativo ? 'Pausar' : 'Reproduzir';
  epUI.sinal.value = ep.sinal;
  epUI.modo.value = ep.modo;
  epUI.zoom.textContent = Math.round(100 * ep.zoom) + '%';
  for (const [id, valor] of Object.entries(ep.camadas)) epUI[id].checked = valor;
}

function epParar() { ep.ativo = false; noLoop(); }
function epEditar(fn) { fn(); epAtualizar(); redraw(); }

function epConectar() {
  epUI.download.href = epFonte || 'sketch.js';
  for (const id of ['r1', 'w1']) {
    epUI[id].oninput = () => epEditar(() => { ep[id] = epUI[id].valueAsNumber; ep.trilha = []; });
  }
  epUI.velocidade.oninput = () => epEditar(() => { ep.velocidade = epUI.velocidade.valueAsNumber; });
  epUI.sinal.onchange = () => epEditar(() => { ep.sinal = Number(epUI.sinal.value); ep.trilha = []; });
  epUI.fase.oninput = () => epEditar(() => { ep.fase = Math.min(Math.PI, epUI.fase.valueAsNumber / 100); });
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
  epUI.limpar.onclick = () => epEditar(() => { ep.trilha = []; });
  for (const id of Object.keys(ep.camadas)) {
    epUI[id].onchange = () => epEditar(() => { ep.camadas[id] = epUI[id].checked; });
  }
  for (const id of ['modo']) epUI[id].onchange = () => epEditar(() => { ep[id] = epUI[id].value; });
  epUI.menos.onclick = () => epEditar(() => { ep.zoom = Math.max(.5, ep.zoom * .8); });
  epUI.mais.onclick = () => epEditar(() => { ep.zoom = Math.min(8, ep.zoom * 1.25); });
  epUI.centro.onclick = () => epEditar(() => Object.assign(ep, { zoom: 1, dx: 0, dy: 0 }));
  epUI.repor.onclick = () => epEditar(() => {
    epParar();
    Object.assign(ep, epInicial, { camadas: { ...epCamadas }, zoom: 1, dx: 0, dy: 0, sentido: 1, trilha: [] });
  });
  epUI.png.onclick = () => saveCanvas('epiciclo-reta', 'png');
}
