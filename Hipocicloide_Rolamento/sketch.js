// Hipocicloide — sketch global p5.js. No editor, substitua o conteúdo de sketch.js.
const hipoTau = 2 * Math.PI;
const hipoFinalGeo = 62.83185;
const hipoInicial = { r1: 3.9, r2: 1.1, w1: -3, w2: 6.4 };
const hipoTempoInicial = 39.99;
const hipoRolamento = { R: 5, r: 1.1 };
const hipoCamadas = { locus: true, circulo: true, bracos: false, centro: false, interno: false, limite: true, radial: true, rastro: true, grade: false, rotulos: false };
const hipo = {
  modo: 'geo', geo: { ...hipoInicial }, rolar: { ...hipoRolamento },
  t: hipoTempoInicial, sentido: 1, animar: false, velocidade: 1,
  zoom: 1, dx: 0, dy: 0, camadas: { ...hipoCamadas },
  cache: null, rastroMin: hipoTempoInicial, rastroMax: hipoTempoInicial, ui: {}, drag: null
};

function hipoMdc(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

function hipoModelo() {
  if (hipo.modo === 'geo') {
    const { r1, r2, w1, w2 } = hipo.geo;
    const d = hipoMdc(r1 ? 5 * w1 : 0, r2 ? Math.round(5 * w2) : 0);
    return { r1, r2, w1, w2, periodo: d ? 5 * hipoTau / d : 0, fim: hipoFinalGeo };
  }
  const { R, r } = hipo.rolar;
  const a = Math.round(10 * R);
  const b = Math.round(10 * r);
  const periodo = hipoTau * b / hipoMdc(a, b);
  return { R, r1: R - r, r2: r, w1: 1, w2: -(R - r) / r, periodo, fim: periodo };
}

function hipoPonto(m, t) {
  const cx = m.r1 * Math.cos(m.w1 * t);
  const cy = m.r1 * Math.sin(m.w1 * t);
  const x = cx + m.r2 * Math.cos(m.w2 * t);
  const y = cy + m.r2 * Math.sin(m.w2 * t);
  return { cx, cy, x, y };
}

function hipoTrajetoria(m) {
  const fim = hipo.modo === 'geo' ? Math.min(5 * hipoTau, m.periodo) : m.periodo;
  const segmentos = m.R ? Math.round(m.periodo * m.R / (hipoTau * m.r2)) : 1;
  const passos = segmentos * Math.max(1, Math.ceil(fim * Math.max(Math.abs(m.w1), Math.abs(m.w2)) * 18 / segmentos));
  const pts = Array.from({ length: passos + 1 }, (_, i) => hipoPonto(m, fim * i / passos));
  return pts;
}

function hipoFormato(n, casas = 2) {
  return (Math.abs(n) < .5 * 10 ** -casas ? 0 : n).toLocaleString('pt-BR', {
    minimumFractionDigits: casas, maximumFractionDigits: casas
  });
}

function hipoLimparRastro() {
  hipo.rastroMin = hipo.t;
  hipo.rastroMax = hipo.t;
}

function hipoMudar() {
  hipo.cache = null;
  hipo.t = Math.min(hipoModelo().fim, hipo.t);
  hipoLimparRastro();
  hipoAtualizar();
  redraw();
}

function hipoTrocarModo(modo) {
  hipo.modo = modo;
  hipo.t = modo === 'geo' ? hipoTempoInicial : 0;
  hipo.sentido = 1;
  hipo.animar = false;
  noLoop();
  hipoCentralizar();
  hipoMudar();
}

function hipoCentralizar() {
  Object.assign(hipo, { zoom: 1, dx: 0, dy: 0 });
}

function hipoRestaurar() {
  Object.assign(hipo, {
    geo: { ...hipoInicial }, rolar: { ...hipoRolamento }, velocidade: 1,
    camadas: { ...hipoCamadas }
  });
  hipoTrocarModo('geo');
}

function hipoAtualizar() {
  const m = hipoModelo();
  const p = hipoPonto(m, hipo.t);
  const u = hipo.ui;
  const geo = hipo.modo === 'geo';
  u.modo.value = hipo.modo;
  u.geo.hidden = !geo;
  u.rolar.hidden = geo;
  u.r.max = (Math.round(10 * hipo.rolar.R) - 1) / 10;
  for (const [chave, valor] of Object.entries({ ...hipo.geo, ...hipo.rolar, velocidade: hipo.velocidade })) {
    u[chave].value = valor;
    u[chave + 'Valor'].textContent = hipoFormato(valor, chave === 'w1' ? 0 : chave === 'velocidade' ? 2 : 1);
  }
  u.tempo.max = Math.ceil(m.fim * 100);
  u.tempo.value = Math.round(hipo.t * 100);
  if (hipo.t === m.fim) u.tempo.value = u.tempo.max;
  u.tempoValor.textContent = hipoFormato(hipo.t) + (geo ? ' u.t.' : ' rad');
  u.tempo.setAttribute('aria-valuetext', u.tempoValor.textContent);
  u.play.textContent = hipo.animar ? 'Pausar' : 'Reproduzir';
  u.play.setAttribute('aria-pressed', String(hipo.animar));
  u.zoom.textContent = Math.round(100 * hipo.zoom) + '%';
  for (const [chave, valor] of Object.entries(hipo.camadas)) u[chave].checked = valor;
  u.estado.textContent = geo ? 'Construção do GeoGebra' : 'Rolamento sem deslizamento';
  u.contato.hidden = geo;
  u.rastro.closest('label').hidden = !geo;
  u.interno.closest('label').hidden = !geo;
  u.centroValor.textContent = '(' + hipoFormato(p.cx) + '; ' + hipoFormato(p.cy) + ')';
  u.pontoValor.textContent = '(' + hipoFormato(p.x) + '; ' + hipoFormato(p.y) + ')';
  u.razaoValor.textContent = geo
    ? (m.w1 ? hipoFormato(m.w2 / m.w1) : 'Indefinida (ω₁ = 0)')
    : hipoFormato(m.R / m.r) + ' · ω₂/ω₁ = ' + hipoFormato(m.w2);
  u.razaoNome.textContent = geo ? 'Razão angular ω₂/ω₁' : 'Razões R/r e ω₂/ω₁';
  if (geo) {
    const min = m.w1 === m.w2
      ? (m.r1 + m.r2) * m.w2
      : Math.abs(Math.abs(m.r1 * m.w1) - m.r2 * m.w2);
    u.leitura.textContent = 'Rapidez mínima do ponto: ' + hipoFormato(min) + ' u/u.t.';
  } else {
    const a = Math.round(10 * m.R);
    const b = Math.round(10 * m.r2);
    const d = hipoMdc(a, b);
    u.leitura.textContent = a === 2 * b
      ? 'Segmento de Tusi: P percorre um diâmetro e inverte o movimento nas duas extremidades.'
      : 'A curva fecha após ' + b / d + (b === d ? ' volta do centro e tem ' : ' voltas do centro e tem ') + a / d + (a === d ? ' cúspide por período.' : ' cúspides por período.');
  }
}

function hipoEscala(m) {
  return Math.min(width, height) * .42 * hipo.zoom / Math.max(1, m.r1 + m.r2);
}

function hipoDisco(x, y, raio, cor) {
  if (raio <= 0) return;
  noFill();
  stroke(cor);
  strokeWeight(1.4);
  circle(x, y, raio * 2);
}

function hipoGuia(m, raio, z, cor) {
  if (m.w1) hipoDisco(0, 0, Math.abs(raio) * z, cor);
  else if (raio) hipoMarca(raio * z, 0, cor, '');
}

function hipoDesenharRastro(m, z, cor) {
  const span = Math.min(m.periodo, hipo.rastroMax - hipo.rastroMin);
  if (span <= 0) return;
  const passos = Math.min(360, Math.ceil(span * 25));
  push();
  const tinta = color(cor);
  tinta.setAlpha(42);
  stroke(tinta);
  strokeWeight(1);
  beginShape(LINES);
  for (let i = 0; i <= passos; i++) {
    const p = hipoPonto(m, hipo.rastroMin + span * i / passos);
    vertex(0, 0);
    vertex(p.x * z, -p.y * z);
  }
  endShape();
  pop();
}

function hipoMarca(x, y, cor, nome) {
  noStroke();
  fill(cor);
  circle(x, y, 9);
  if (hipo.camadas.rotulos) {
    textSize(13);
    text(nome, x + 8, y - 8);
  }
}

function draw() {
  const m = hipoModelo();
  if (hipo.animar) {
    const taxa = hipo.modo === 'geo' ? hipoFinalGeo / 200 : 1;
    hipo.t += hipo.sentido * Math.min(deltaTime / 1000, .1) * hipo.velocidade * taxa;
    if (hipo.t >= m.fim || hipo.t <= 0) {
      hipo.t = Math.max(0, Math.min(m.fim, hipo.t));
      hipo.sentido = hipo.t === 0 ? 1 : -1;
    }
    hipo.rastroMin = Math.min(hipo.rastroMin, hipo.t);
    hipo.rastroMax = Math.max(hipo.rastroMax, hipo.t);
    hipoAtualizar();
  }
  // Oceano
  const pal = {
    fundo: '#000000', grade: '#293342', eixo: '#8295a6', fixo: '#ffa86c',
    curva: '#4fcedc', movel: '#bd97f3', centro: '#ffa86c', ponto: '#4fcedc',
    bracos: '#bd97f3', origem: '#e8edf5', radial: '#4fcedc', contato: '#bd97f3'
  };
  const z = hipoEscala(m);
  const p = hipoPonto(m, hipo.t);
  const { camadas: c } = hipo;
  background(pal.fundo);
  translate(width / 2 + hipo.dx, height / 2 + hipo.dy);
  if (c.grade) {
    const passo = z * Math.max(1, Math.ceil(22 / z));
    const esquerda = -width / 2 - hipo.dx;
    const acima = -height / 2 - hipo.dy;
    strokeWeight(1);
    stroke(pal.grade);
    for (let i = Math.floor(esquerda / passo) * passo; i < esquerda + width; i += passo) line(i, acima, i, acima + height);
    for (let i = Math.floor(acima / passo) * passo; i < acima + height; i += passo) line(esquerda, i, esquerda + width, i);
    stroke(pal.eixo);
    line(esquerda, 0, esquerda + width, 0);
    line(0, acima, 0, acima + height);
  }
  if (c.limite) hipoGuia(m, m.r1 + m.r2, z, pal.fixo);
  if (c.centro) hipoGuia(m, m.r1, z, pal.fixo);
  if (c.interno && hipo.modo === 'geo') hipoGuia(m, m.r1 - m.r2, z, pal.fixo);
  if (c.rastro && c.radial && hipo.modo === 'geo') hipoDesenharRastro(m, z, pal.radial);
  if (c.locus) {
    hipo.cache ??= hipoTrajetoria(m);
    noFill();
    stroke(pal.curva);
    strokeWeight(2.1);
    beginShape();
    for (const q of hipo.cache) vertex(q.x * z, -q.y * z);
    endShape();
    if (hipo.modo === 'geo' && !m.periodo) hipoMarca(p.x * z, -p.y * z, pal.curva, 'Trajetória');
  }
  if (c.circulo) {
    if (m.w2) hipoDisco(p.cx * z, -p.cy * z, m.r2 * z, pal.movel);
    else hipoMarca(p.x * z, -p.y * z, pal.movel, 'P');
  }
  if (c.bracos) {
    stroke(pal.bracos);
    strokeWeight(1.3);
    line(0, 0, p.cx * z, -p.cy * z);
    line(p.cx * z, -p.cy * z, p.x * z, -p.y * z);
  }
  if (c.radial) {
    stroke(pal.radial);
    strokeWeight(1.2);
    line(0, 0, p.x * z, -p.y * z);
  }
  if (m.R) hipoMarca(m.R * z * Math.cos(hipo.t), -m.R * z * Math.sin(hipo.t), pal.contato, 'T');
  hipoMarca(0, 0, pal.origem, 'O');
  hipoMarca(p.cx * z, -p.cy * z, pal.centro, 'C');
  hipoMarca(p.x * z, -p.y * z, pal.ponto, 'P');
}

function hipoAcao(id, funcao) {
  hipo.ui[id].addEventListener('click', funcao);
}

function hipoZoom(fator) {
  hipo.zoom = Math.max(.5, Math.min(5, hipo.zoom * fator));
  hipoAtualizar();
  redraw();
}

function hipoMedir() {
  const w = Math.max(260, Math.floor(hipo.ui.tela.clientWidth));
  return [w, Math.min(570, Math.max(285, Math.round(w * .72)))];
}

function windowResized() {
  if (hipo.ui.tela) resizeCanvas(...hipoMedir());
}

function hipoIntervalo(id, nome, min, max, step) {
  return '<label class="hipo-range" for="hipo-' + id + '"><span>' + nome +
    '</span><output id="hipo-' + id + 'Valor"></output><input id="hipo-' + id +
    '" type="range" min="' + min + '" max="' + max + '" step="' + step + '"></label>';
}

function hipoControle(chave, label) {
  return '<label><input type="checkbox" id="hipo-' + chave + '"> ' + label + '</label>';
}

function hipoBotao(id, label, classe = '') {
  return '<button type="button" id="hipo-' + id + '" class="' + classe + '">' + label + '</button>';
}

function setup() {
  const codigo = [...document.scripts].find(script => {
    return script.src && new URL(script.src).pathname.endsWith('/sketch.js');
  });
  document.title = 'Hipocicloide';
  const estilo = document.createElement('style');
  estilo.textContent = `
    :root{color-scheme:dark}
    body{margin:0;background:#000000;color:#eef5ec;font:16px/1.5 system-ui,sans-serif}
    #hipo-app{--linha:#394741;--muted:#b4c4ba;--accent:#4fcedc;max-width:1280px;margin:auto;padding:36px clamp(14px,4vw,54px) 50px}
    #hipo-app *{box-sizing:border-box}
    #hipo-app [hidden]{display:none!important}
    #hipo-app header{margin:0 0 25px;padding:0 0 24px;border-bottom:1px solid var(--linha)}
    #hipo-app h1{font-family:Georgia,serif;letter-spacing:-.04em;font-weight:500;font-size:clamp(3.2rem,7vw,6rem);line-height:1;margin:0 0 10px}
    #hipo-app h2{font-size:1.24rem;margin:0 0 12px}
    #hipo-app p{margin:.55em 0;color:var(--muted)}
    .hipo-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(285px,345px);gap:18px;align-items:start}
    .hipo-panel{background:#111a17;border:1px solid var(--linha);border-radius:14px;padding:16px}
    .hipo-plot{padding:0;overflow:hidden}
    .hipo-heading{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:4px 10px;padding:10px 14px}
    .hipo-heading h2{margin:0!important}.hipo-heading span{font-size:.88rem;color:var(--accent)}
    #hipo-tela{background:#000;line-height:0;overflow:hidden}
    #hipo-tela canvas{display:block;touch-action:none;cursor:grab}
    #hipo-tela canvas:active{cursor:grabbing}
    .hipo-legenda{display:flex;gap:8px 16px;flex-wrap:wrap;padding:10px 14px;color:var(--muted);font-size:.87rem}
    .hipo-legenda span::before{content:'';display:inline-block;width:.58em;height:.58em;border-radius:100%;background:var(--cor);margin-right:.5em}
    .hipo-controles{display:grid;gap:12px}
    .hipo-controles h2{margin-bottom:0!important}
    #hipo-app button,#hipo-app select,#hipo-download{font:inherit;font-size:.9rem;color:#f2f8f3;background:#182720;border:1px solid #52685b;border-radius:7px;padding:6px 10px;min-height:36px}
    #hipo-app button{cursor:pointer}
    #hipo-app button:hover,#hipo-download:hover{background:#253e31}
    #hipo-app .hipo-primario{color:#091712;background:#4fcedc;font-weight:700}
    #hipo-app .hipo-primario:hover{background:#a5f6cb}
    #hipo-app :focus-visible{outline:2px solid #9cf6c9;outline-offset:3px}
    #hipo-app select{width:100%;margin-top:4px}
    #hipo-app input{accent-color:#4fcedc}
    .hipo-botoes{display:flex;flex-wrap:wrap;gap:7px;align-items:center}
    .hipo-range{display:grid;grid-template-columns:1fr auto;gap:3px 8px;font-size:.91rem}
    .hipo-range output{font-variant-numeric:tabular-nums;color:var(--accent)}
    .hipo-range input{grid-column:1/-1;width:100%;margin:3px 0}
    .hipo-checks{display:grid;grid-template-columns:1fr 1fr;gap:5px 8px;font-size:.86rem}
    .hipo-checks label{display:flex;gap:4px;align-items:flex-start}
    #hipo-app details summary{cursor:pointer;color:#eef5ec;font-weight:650}
    #hipo-app details[open] summary{margin-bottom:9px}
    .hipo-links{display:flex;flex-wrap:wrap;gap:7px}
    #hipo-download{text-decoration:none;display:inline-flex;align-items:center}
    .hipo-abaixo{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin:18px 0}
    .hipo-param{display:grid;gap:8px}
    #hipo-app dl{display:grid;grid-template-columns:1fr auto;gap:8px 12px;margin:0;font-size:.92rem}
    #hipo-app dd{margin:0;color:var(--accent);text-align:right;font-variant-numeric:tabular-nums}
    .hipo-texto{max-width:84ch}
    .hipo-texto li{margin-bottom:.4em}
    .hipo-formula{display:block;overflow-wrap:anywhere;padding:.5em .75em;border-left:3px solid var(--accent);color:#e7faef}
    @media(max-width:820px){.hipo-layout,.hipo-abaixo{grid-template-columns:1fr}}
    @media(max-width:460px){#hipo-app dl{grid-template-columns:1fr;gap:2px}#hipo-app dd{text-align:left;margin-bottom:6px}}
  `;
  document.head.append(estilo);
  const app = document.createElement('main');
  app.id = 'hipo-app';
  app.innerHTML = `
    <header><h1>Hipocicloide</h1><p>Explore o movimento de um ponto num círculo que rola pelo interior de outro.</p></header>
    <div class="hipo-layout">
      <section class="hipo-panel hipo-plot" aria-labelledby="hipo-plano">
        <div class="hipo-heading"><h2 id="hipo-plano">Plano da construção</h2><span id="hipo-estado"></span></div>
        <div id="hipo-tela"></div>
        <div class="hipo-legenda">
          <span style="--cor:#e8edf5">O · origem</span><span style="--cor:#ffa86c">C · centro móvel</span>
          <span style="--cor:#4fcedc">P · ponto gerador</span><span id="hipo-contato" style="--cor:#bd97f3">T · contato</span>
        </div>
      </section>
      <section class="hipo-panel hipo-controles" aria-label="Controles da construção">
        <h2>Controles</h2>
        <label for="hipo-modo">Construção<select id="hipo-modo"><option value="geo">GeoGebra · rotações independentes</option><option value="rolar">Hipocicloide · rolamento sem deslizamento</option></select></label>
        ${hipoIntervalo('tempo','Tempo ou ângulo',0,6284,1)}
        ${hipoIntervalo('velocidade','Velocidade da animação (×)',.25,4,.25)}
        <div class="hipo-botoes">${hipoBotao('play','Reproduzir','hipo-primario')}${hipoBotao('reiniciar','Reiniciar')}</div>
        <details open>
          <summary>Camadas do plano</summary>
          <div class="hipo-checks">
            ${hipoControle('locus','Trajetória')}${hipoControle('circulo','Círculo móvel')}
            ${hipoControle('bracos','Raios O–C e C–P')}${hipoControle('centro','Percurso de C')}
            ${hipoControle('limite','Círculo externo')}${hipoControle('radial','Segmento O–P')}
            ${hipoControle('interno','Círculo auxiliar interno')}${hipoControle('rastro','Rastro de O–P')}
            ${hipoControle('grade','Eixos e grade')}${hipoControle('rotulos','Rótulos')}
          </div>
        </details>
        <div class="hipo-botoes">${hipoBotao('menos','Reduzir zoom')} <output id="hipo-zoom"></output> ${hipoBotao('mais','Ampliar zoom')} ${hipoBotao('centralizar','Centralizar')}</div>
        <div class="hipo-links">${hipoBotao('png','Exportar PNG')} <a id="hipo-download" download="sketch.js">Baixar sketch.js completo</a></div>
        <div>${hipoBotao('restaurar','Restaurar configuração inicial')}</div>
      </section>
    </div>
    <div class="hipo-abaixo">
      <section class="hipo-panel"><h2>Parâmetros</h2>
        <div id="hipo-geo" class="hipo-param">
          ${hipoIntervalo('r1','r₁ · raio do percurso de C',0,5,.1)}${hipoIntervalo('r2','r₂ · raio do círculo móvel',0,5,.1)}
          ${hipoIntervalo('w1','ω₁ · velocidade angular de C (rad/u.t.)',-10,10,1)}${hipoIntervalo('w2','ω₂ · velocidade angular de P em torno de C (rad/u.t.)',0,20,.2)}
        </div>
        <div id="hipo-rolar" class="hipo-param" hidden>
          ${hipoIntervalo('R','R · raio do círculo fixo',.2,8,.1)}${hipoIntervalo('r','r · raio do círculo móvel',.1,7.9,.1)}
          <div class="hipo-botoes">${hipoBotao('tusi','Tusi (R/r = 2)')}${hipoBotao('deltoide','Deltoide (R/r = 3)')}${hipoBotao('astroide','Astroide (R/r = 4)')}</div>
        </div>
      </section>
      <section class="hipo-panel"><h2>Leituras instantâneas</h2><dl>
        <dt>Centro móvel C</dt><dd id="hipo-centroValor"></dd>
        <dt>Ponto gerador P</dt><dd id="hipo-pontoValor"></dd>
        <dt id="hipo-razaoNome"></dt><dd id="hipo-razaoValor"></dd>
      </dl><p id="hipo-leitura"></p></section>
    </div>
    <section class="hipo-panel hipo-texto" aria-labelledby="hipo-como">
      <h2 id="hipo-como">Como a curva se forma</h2>
      <p>No GeoGebra, o centro C gira em torno de O, enquanto P gira em torno de C. As duas velocidades são ajustadas de forma independente.</p>
      <span class="hipo-formula">P(t) = r₁(cos ω₁t, sen ω₁t) + r₂(cos ω₂t, sen ω₂t)</span>
      <p>Na configuração salva, r₁ = 3,9, r₂ = 1,1, ω₁ = −3 e ω₂ = 6,4. As rotações têm sentidos opostos e o traçado fecha em 10π. O segmento O–P deixa um rastro enquanto a animação avança.</p>
      <p>No rolamento interno, o círculo móvel tem raio r e seu centro percorre um círculo de raio R − r. A velocidade angular em torno de C tem sentido oposto ao da rotação de C em torno de O. A relação entre elas faz a velocidade no contato ser nula.</p>
      <span class="hipo-formula">P(θ) = (R − r)(cos θ, sen θ) + r(cos kθ, −sen kθ), com k = (R − r)/r</span>
      <p>Quando P coincide com o ponto de contato T, sua velocidade é nula. Se R/r = p/q em termos irredutíveis, o traçado fecha após q voltas de C, com p contatos. Em geral eles formam cúspides. Para R = 2r, o traçado se reduz a um diâmetro, com inversão nas extremidades.</p>
      <h2>Experimente</h2>
      <ol>
        <li>Compare o traçado do GeoGebra com o rolamento usando R = 5 e r = 1,1. Observe o que muda ao vincular as velocidades.</li>
        <li>Use os botões Tusi, Deltoide e Astroide. Conte as inversões no diâmetro ou as cúspides ao longo da curva.</li>
        <li>Ajuste R = 2,5 e r = 1. Confira as cinco cúspides em duas voltas do centro.</li>
      </ol>
      <details><summary>Correspondência com o GeoGebra</summary><p>O arquivo abre em t = 39,99, com fundo preto, eixos e grade ocultos. O, P1 e P2 correspondem a O, C e P. O lugar geométrico usa 0 a 10π, e o controle de tempo percorre 0 a aproximadamente 20π em ida e volta. O rastro registra o intervalo percorrido pela animação e é limpo quando se reposiciona o tempo ou se alteram os parâmetros.</p></details>
    </section>`;
  document.body.append(app);
  for (const no of app.querySelectorAll('[id^="hipo-"]')) hipo.ui[no.id.slice("hipo-".length)] = no;
  const cv = createCanvas(...hipoMedir());
  cv.parent(hipo.ui.tela);
  describe('Plano da curva e posições dos pontos O, C, P e, no modo rolamento, T. As coordenadas aparecem no painel de leituras.');
  hipoVincular(cv, codigo?.src);
  hipoAtualizar();
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    hipo.animar = true;
    hipoAtualizar();
  } else {
    noLoop();
  }
}

function hipoVincular(cv, fonte) {
  const u = hipo.ui;
  u.download.href = fonte || 'sketch.js';
  u.modo.addEventListener('change', () => hipoTrocarModo(u.modo.value));
  u.tempo.addEventListener('input', () => {
    hipo.animar = false;
    hipo.t = Math.min(Number(u.tempo.value) / 100, hipoModelo().fim);
    hipoLimparRastro();
    noLoop();
    hipoAtualizar();
    redraw();
  });
  u.velocidade.addEventListener('input', () => {
    hipo.velocidade = Number(u.velocidade.value);
    hipoAtualizar();
  });
  for (const grupo of [hipo.geo, hipo.rolar]) {
    for (const chave of Object.keys(grupo)) {
      u[chave].addEventListener('input', () => {
        // A restauração pode substituir os objetos. Aponte para o grupo atual.
        const parametros = chave in hipo.geo ? hipo.geo : hipo.rolar;
        parametros[chave] = Number(u[chave].value);
        if (chave === 'R') {
          parametros.r = Math.min(parametros.r, (Math.round(10 * parametros.R) - 1) / 10);
        }
        hipoMudar();
      });
    }
  }
  for (const chave of Object.keys(hipo.camadas)) {
    u[chave].addEventListener('change', () => {
      hipo.camadas[chave] = u[chave].checked;
      redraw();
    });
  }

  hipoAcao('play', () => {
    hipo.animar = !hipo.animar;
    hipoAtualizar();
    if (hipo.animar) loop();
    else noLoop();
  });
  hipoAcao('reiniciar', () => {
    hipo.t = 0;
    hipoLimparRastro();
    hipo.sentido = 1;
    hipoAtualizar();
    redraw();
  });
  hipoAcao('menos', () => hipoZoom(1 / 1.2));
  hipoAcao('mais', () => hipoZoom(1.2));
  hipoAcao('centralizar', () => {
    hipoCentralizar();
    hipoAtualizar();
    redraw();
  });
  hipoAcao('restaurar', hipoRestaurar);
  hipoAcao('png', () => saveCanvas(cv, 'hipocicloide', 'png'));
  const preset = R => {
    hipo.rolar = { R, r: 1 };
    hipoTrocarModo('rolar');
  };
  hipoAcao('tusi', () => preset(2));
  hipoAcao('deltoide', () => preset(3));
  hipoAcao('astroide', () => preset(4));
  const canvas = cv.elt;
  canvas.addEventListener('pointerdown', e => {
    if (hipo.drag || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    hipo.drag = { id: e.pointerId, x: e.clientX - hipo.dx, y: e.clientY - hipo.dy };
  });
  canvas.addEventListener('pointermove', e => {
    if (hipo.drag?.id !== e.pointerId) return;
    hipo.dx = e.clientX - hipo.drag.x;
    hipo.dy = e.clientY - hipo.drag.y;
    redraw();
  });
  canvas.addEventListener('lostpointercapture', e => {
    if (hipo.drag?.id === e.pointerId) hipo.drag = null;
  });
}
