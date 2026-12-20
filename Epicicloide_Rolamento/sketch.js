// Epicicloide — sketch global p5.js. No editor, substitua o conteúdo de sketch.js.
const epiTau = 2 * Math.PI;
const epiFinalGeo = 62.83185;
const epiInicial = { r1: 4, r2: 1.1, w1: 1, w2: 9 };
const epiRolamento = { R: 3, r: 1 };
const epiCamadas = { locus: true, circulo: true, bracos: true, centro: false, limite: false, radial: false, grade: false, rotulos: false };
const epi = {
  modo: 'geo', geo: { ...epiInicial }, rolar: { ...epiRolamento },
  t: .73, sentido: 1, animar: false, velocidade: 1,
  zoom: 1, dx: 0, dy: 0, camadas: { ...epiCamadas },
  cache: null, ui: {}, drag: null
};

function epiMdc(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

function epiModelo() {
  if (epi.modo === 'geo') {
    const { r1, r2, w1, w2 } = epi.geo;
    const d = epiMdc(r1 ? w1 : 0, r2 ? w2 : 0);
    return { r1, r2, w1, w2, s: 1, periodo: d ? epiTau / d : 0, fim: epiFinalGeo };
  }
  const { R, r } = epi.rolar;
  const a = Math.round(10 * R);
  const b = Math.round(10 * r);
  const periodo = epiTau * b / epiMdc(a, b);
  return { R, r1: R + r, r2: r, w1: 1, w2: (R + r) / r, s: -1, periodo, fim: periodo };
}

function epiPonto(m, t) {
  const cx = m.r1 * Math.cos(m.w1 * t);
  const cy = m.r1 * Math.sin(m.w1 * t);
  const x = cx + m.s * m.r2 * Math.cos(m.w2 * t);
  const y = cy + m.s * m.r2 * Math.sin(m.w2 * t);
  return { cx, cy, x, y };
}

function epiTrajetoria(m) {
  const fim = epi.modo === 'geo' ? Math.min(5 * epiTau, m.periodo) : m.periodo;
  const segmentos = m.R ? Math.round(m.periodo * m.R / (epiTau * m.r2)) : 1;
  const passos = segmentos * Math.max(1, Math.ceil(fim * Math.max(Math.abs(m.w1), m.w2) * 18 / segmentos));
  const pts = Array.from({ length: passos + 1 }, (_, i) => epiPonto(m, fim * i / passos));
  return pts;
}

function epiFormato(n, casas = 2) {
  return (Math.abs(n) < .5 * 10 ** -casas ? 0 : n).toLocaleString('pt-BR', {
    minimumFractionDigits: casas, maximumFractionDigits: casas
  });
}

function epiMudar() {
  epi.cache = null;
  epi.t = Math.min(epiModelo().fim, epi.t);
  epiAtualizar();
  redraw();
}

function epiTrocarModo(modo) {
  epi.modo = modo;
  epi.t = modo === 'geo' ? .73 : 0;
  epi.sentido = 1;
  epi.animar = false;
  noLoop();
  epiCentralizar();
  epiMudar();
}

function epiCentralizar() {
  Object.assign(epi, { zoom: 1, dx: 0, dy: 0 });
}

function epiRestaurar() {
  Object.assign(epi, {
    geo: { ...epiInicial }, rolar: { ...epiRolamento }, velocidade: 1,
    camadas: { ...epiCamadas }
  });
  epiTrocarModo('geo');
}

function epiAtualizar() {
  const m = epiModelo();
  const p = epiPonto(m, epi.t);
  const u = epi.ui;
  const geo = epi.modo === 'geo';
  u.modo.value = epi.modo;
  u.geo.hidden = !geo;
  u.rolar.hidden = geo;
  for (const [chave, valor] of Object.entries({ ...epi.geo, ...epi.rolar, velocidade: epi.velocidade })) {
    u[chave].value = valor;
    u[chave + 'Valor'].textContent = epiFormato(valor, chave.startsWith('w') ? 0 : chave === 'velocidade' ? 2 : 1);
  }
  u.tempo.max = Math.ceil(m.fim * 100);
  u.tempo.value = Math.round(epi.t * 100);
  if (epi.t === m.fim) u.tempo.value = u.tempo.max;
  u.tempoValor.textContent = epiFormato(epi.t) + (geo ? ' u.t.' : ' rad');
  u.tempo.setAttribute('aria-valuetext', u.tempoValor.textContent);
  u.play.textContent = epi.animar ? 'Pausar' : 'Reproduzir';
  u.play.setAttribute('aria-pressed', String(epi.animar));
  u.zoom.textContent = Math.round(100 * epi.zoom) + '%';
  for (const [chave, valor] of Object.entries(epi.camadas)) u[chave].checked = valor;
  u.estado.textContent = geo ? 'Construção do GeoGebra' : 'Rolamento sem deslizamento';
  u.contato.hidden = geo;
  u.centroValor.textContent = '(' + epiFormato(p.cx) + '; ' + epiFormato(p.cy) + ')';
  u.pontoValor.textContent = '(' + epiFormato(p.x) + '; ' + epiFormato(p.y) + ')';
  u.razaoValor.textContent = geo
    ? (m.w1 ? epiFormato(m.w2 / m.w1) : 'Indefinida (ω₁ = 0)')
    : epiFormato(m.R / m.r) + ' · ω₂/ω₁ = ' + epiFormato(m.w2);
  u.razaoNome.textContent = geo ? 'Razão angular ω₂/ω₁' : 'Razões R/r e ω₂/ω₁';
  if (geo) {
    const min = m.w1 === m.w2
      ? (m.r1 + m.r2) * m.w2
      : Math.abs(Math.abs(m.r1 * m.w1) - m.r2 * m.w2);
    u.leitura.textContent = 'Rapidez mínima do ponto: ' + epiFormato(min) + ' u/u.t.';
  } else {
    const a = Math.round(10 * m.R);
    const b = Math.round(10 * m.r2);
    const d = epiMdc(a, b);
    u.leitura.textContent = 'A curva fecha após ' + b / d + (b === d ? ' volta do centro e tem ' : ' voltas do centro e tem ') + a / d + (a === d ? ' cúspide por período.' : ' cúspides por período.');
  }
}

function epiEscala(m) {
  return Math.min(width, height) * .42 * epi.zoom / Math.max(1, m.r1 + m.r2);
}

function epiDisco(x, y, raio, cor) {
  if (raio <= 0) return;
  noFill();
  stroke(cor);
  strokeWeight(1.4);
  circle(x, y, raio * 2);
}

function epiMarca(x, y, cor, nome) {
  noStroke();
  fill(cor);
  circle(x, y, 9);
  if (epi.camadas.rotulos) {
    textSize(13);
    text(nome, x + 8, y - 8);
  }
}

function draw() {
  const m = epiModelo();
  if (epi.animar) {
    epi.t += epi.sentido * Math.min(deltaTime / 1000, .1) * epi.velocidade;
    if (epi.t >= m.fim || epi.t <= 0) {
      epi.t = Math.max(0, Math.min(m.fim, epi.t));
      epi.sentido = epi.t === 0 ? 1 : -1;
    }
    epiAtualizar();
  }
  // Oceano
  const pal = {
    fundo: '#000000', grade: '#293342', eixo: '#8295a6', fixo: '#ffa86c',
    curva: '#4fcedc', movel: '#bd97f3', centro: '#ffa86c', ponto: '#4fcedc',
    bracos: '#bd97f3', origem: '#e8edf5', radial: '#4fcedc', contato: '#bd97f3'
  };
  const z = epiEscala(m);
  const p = epiPonto(m, epi.t);
  const { camadas: c } = epi;
  background(pal.fundo);
  translate(width / 2 + epi.dx, height / 2 + epi.dy);
  if (c.grade) {
    const passo = z * Math.max(1, Math.ceil(22 / z));
    const esquerda = -width / 2 - epi.dx;
    const acima = -height / 2 - epi.dy;
    strokeWeight(1);
    stroke(pal.grade);
    for (let i = Math.floor(esquerda / passo) * passo; i < esquerda + width; i += passo) line(i, acima, i, acima + height);
    for (let i = Math.floor(acima / passo) * passo; i < acima + height; i += passo) line(esquerda, i, esquerda + width, i);
    stroke(pal.eixo);
    line(esquerda, 0, esquerda + width, 0);
    line(0, acima, 0, acima + height);
  }
  if (m.R) epiDisco(0, 0, m.R * z, pal.fixo);
  if (c.centro) epiDisco(0, 0, m.r1 * z, pal.fixo);
  if (c.limite) epiDisco(0, 0, (m.r1 + m.r2) * z, pal.fixo);
  if (c.locus) {
    epi.cache ??= epiTrajetoria(m);
    noFill();
    stroke(pal.curva);
    strokeWeight(2.1);
    beginShape();
    for (const q of epi.cache) vertex(q.x * z, -q.y * z);
    endShape();
    if (epi.modo === 'geo' && !m.periodo) epiMarca(p.x * z, -p.y * z, pal.curva, 'Trajetória');
  }
  if (c.circulo && m.w2 !== 0) epiDisco(p.cx * z, -p.cy * z, m.r2 * z, pal.movel);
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
  if (m.R) epiMarca(m.R * z * Math.cos(epi.t), -m.R * z * Math.sin(epi.t), pal.contato, 'T');
  epiMarca(0, 0, pal.origem, 'O');
  epiMarca(p.cx * z, -p.cy * z, pal.centro, 'C');
  epiMarca(p.x * z, -p.y * z, pal.ponto, 'P');
}

function epiAcao(id, funcao) {
  epi.ui[id].addEventListener('click', funcao);
}

function epiZoom(fator) {
  epi.zoom = Math.max(.5, Math.min(5, epi.zoom * fator));
  epiAtualizar();
  redraw();
}

function epiMedir() {
  const w = Math.max(260, Math.floor(epi.ui.tela.clientWidth));
  return [w, Math.min(570, Math.max(285, Math.round(w * .72)))];
}

function windowResized() {
  if (epi.ui.tela) resizeCanvas(...epiMedir());
}

function epiIntervalo(id, nome, min, max, step) {
  return '<label class="epi-range" for="epi-' + id + '"><span>' + nome +
    '</span><output id="epi-' + id + 'Valor"></output><input id="epi-' + id +
    '" type="range" min="' + min + '" max="' + max + '" step="' + step + '"></label>';
}

function epiControle(chave, label) {
  return '<label><input type="checkbox" id="epi-' + chave + '"> ' + label + '</label>';
}

function epiBotao(id, label, classe = '') {
  return '<button type="button" id="epi-' + id + '" class="' + classe + '">' + label + '</button>';
}

function setup() {
  const codigo = [...document.scripts].find(script => {
    return script.src && new URL(script.src).pathname.endsWith('/sketch.js');
  });
  document.title = 'Epicicloide';
  const estilo = document.createElement('style');
  estilo.textContent = `
    :root{color-scheme:dark}
    body{margin:0;background:#000000;color:#eef5ec;font:16px/1.5 system-ui,sans-serif}
    #epi-app{--linha:#394741;--muted:#b4c4ba;--accent:#4fcedc;max-width:1280px;margin:auto;padding:36px clamp(14px,4vw,54px) 50px}
    #epi-app *{box-sizing:border-box}
    #epi-app [hidden]{display:none!important}
    #epi-app header{margin:0 0 25px;padding:0 0 24px;border-bottom:1px solid var(--linha)}
    #epi-app h1{font-family:Georgia,serif;letter-spacing:-.04em;font-weight:500;font-size:clamp(3.2rem,7vw,6rem);line-height:1;margin:0 0 10px}
    #epi-app h2{font-size:1.24rem;margin:0 0 12px}
    #epi-app p{margin:.55em 0;color:var(--muted)}
    .epi-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(285px,345px);gap:18px;align-items:start}
    .epi-panel{background:#111a17;border:1px solid var(--linha);border-radius:14px;padding:16px}
    .epi-plot{padding:0;overflow:hidden}
    .epi-heading{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:4px 10px;padding:10px 14px}
    .epi-heading h2{margin:0!important}.epi-heading span{font-size:.88rem;color:var(--accent)}
    #epi-tela{background:#000;line-height:0;overflow:hidden}
    #epi-tela canvas{display:block;touch-action:none;cursor:grab}
    #epi-tela canvas:active{cursor:grabbing}
    .epi-legenda{display:flex;gap:8px 16px;flex-wrap:wrap;padding:10px 14px;color:var(--muted);font-size:.87rem}
    .epi-legenda span::before{content:'';display:inline-block;width:.58em;height:.58em;border-radius:100%;background:var(--cor);margin-right:.5em}
    .epi-controles{display:grid;gap:12px}
    .epi-controles h2{margin-bottom:0!important}
    #epi-app button,#epi-app select,#epi-download{font:inherit;font-size:.9rem;color:#f2f8f3;background:#182720;border:1px solid #52685b;border-radius:7px;padding:6px 10px;min-height:36px}
    #epi-app button{cursor:pointer}
    #epi-app button:hover,#epi-download:hover{background:#253e31}
    #epi-app .epi-primario{color:#091712;background:#4fcedc;font-weight:700}
    #epi-app .epi-primario:hover{background:#a5f6cb}
    #epi-app :focus-visible{outline:2px solid #9cf6c9;outline-offset:3px}
    #epi-app select{width:100%;margin-top:4px}
    #epi-app input{accent-color:#4fcedc}
    .epi-botoes{display:flex;flex-wrap:wrap;gap:7px;align-items:center}
    .epi-range{display:grid;grid-template-columns:1fr auto;gap:3px 8px;font-size:.91rem}
    .epi-range output{font-variant-numeric:tabular-nums;color:var(--accent)}
    .epi-range input{grid-column:1/-1;width:100%;margin:3px 0}
    .epi-checks{display:grid;grid-template-columns:1fr 1fr;gap:5px 8px;font-size:.86rem}
    .epi-checks label{display:flex;gap:4px;align-items:flex-start}
    #epi-app details summary{cursor:pointer;color:#eef5ec;font-weight:650}
    #epi-app details[open] summary{margin-bottom:9px}
    .epi-links{display:flex;flex-wrap:wrap;gap:7px}
    #epi-download{text-decoration:none;display:inline-flex;align-items:center}
    .epi-abaixo{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin:18px 0}
    .epi-param{display:grid;gap:8px}
    #epi-app dl{display:grid;grid-template-columns:1fr auto;gap:8px 12px;margin:0;font-size:.92rem}
    #epi-app dd{margin:0;color:var(--accent);text-align:right;font-variant-numeric:tabular-nums}
    .epi-texto{max-width:84ch}
    .epi-texto li{margin-bottom:.4em}
    .epi-formula{display:block;overflow-wrap:anywhere;padding:.5em .75em;border-left:3px solid var(--accent);color:#e7faef}
    @media(max-width:820px){.epi-layout,.epi-abaixo{grid-template-columns:1fr}}
    @media(max-width:460px){#epi-app dl{grid-template-columns:1fr;gap:2px}#epi-app dd{text-align:left;margin-bottom:6px}}
  `;
  document.head.append(estilo);
  const app = document.createElement('main');
  app.id = 'epi-app';
  app.innerHTML = `
    <header><h1>Epicicloide</h1><p>Compare a composição de duas rotações com o rolamento de um círculo que produz cúspides.</p></header>
    <div class="epi-layout">
      <section class="epi-panel epi-plot" aria-labelledby="epi-plano">
        <div class="epi-heading"><h2 id="epi-plano">Plano da construção</h2><span id="epi-estado"></span></div>
        <div id="epi-tela"></div>
        <div class="epi-legenda">
          <span style="--cor:#e8edf5">O · origem</span><span style="--cor:#ffa86c">C · centro móvel</span>
          <span style="--cor:#4fcedc">P · ponto gerador</span><span id="epi-contato" style="--cor:#bd97f3">T · contato</span>
        </div>
      </section>
      <section class="epi-panel epi-controles" aria-label="Controles da construção">
        <h2>Controles</h2>
        <label for="epi-modo">Construção<select id="epi-modo"><option value="geo">GeoGebra · rotações independentes</option><option value="rolar">Epicicloide · rolamento sem deslizamento</option></select></label>
        ${epiIntervalo('tempo','Tempo ou ângulo',0,6284,1)}
        ${epiIntervalo('velocidade','Velocidade da animação (×)',.25,4,.25)}
        <div class="epi-botoes">${epiBotao('play','Reproduzir','epi-primario')}${epiBotao('reiniciar','Reiniciar')}</div>
        <details open>
          <summary>Camadas do plano</summary>
          <div class="epi-checks">
            ${epiControle('locus','Trajetória')}${epiControle('circulo','Círculo móvel')}
            ${epiControle('bracos','Raios O–C e C–P')}${epiControle('centro','Percurso de C')}
            ${epiControle('limite','Círculo externo')}${epiControle('radial','Segmento O–P')}
            ${epiControle('grade','Eixos e grade')}${epiControle('rotulos','Rótulos')}
          </div>
        </details>
        <div class="epi-botoes">${epiBotao('menos','Reduzir zoom')} <output id="epi-zoom"></output> ${epiBotao('mais','Ampliar zoom')} ${epiBotao('centralizar','Centralizar')}</div>
        <div class="epi-links">${epiBotao('png','Exportar PNG')} <a id="epi-download" download="sketch.js">Baixar sketch.js completo</a></div>
        <div>${epiBotao('restaurar','Restaurar configuração inicial')}</div>
      </section>
    </div>
    <div class="epi-abaixo">
      <section class="epi-panel"><h2>Parâmetros</h2>
        <div id="epi-geo" class="epi-param">
          ${epiIntervalo('r1','r₁ · raio do percurso de C',0,5,.1)}${epiIntervalo('r2','r₂ · raio do círculo móvel',0,5,.1)}
          ${epiIntervalo('w1','ω₁ · velocidade angular de C (rad/u.t.)',-10,10,1)}${epiIntervalo('w2','ω₂ · velocidade angular de P em torno de C (rad/u.t.)',0,20,1)}
        </div>
        <div id="epi-rolar" class="epi-param" hidden>
          ${epiIntervalo('R','R · raio do círculo fixo',.1,5,.1)}${epiIntervalo('r','r · raio do círculo móvel',.1,5,.1)}
          <div class="epi-botoes">${epiBotao('cardioide','Cardioide (R/r = 1)')}${epiBotao('nefroide','Nefroide (R/r = 2)')}</div>
        </div>
      </section>
      <section class="epi-panel"><h2>Leituras instantâneas</h2><dl>
        <dt>Centro móvel C</dt><dd id="epi-centroValor"></dd>
        <dt>Ponto gerador P</dt><dd id="epi-pontoValor"></dd>
        <dt id="epi-razaoNome"></dt><dd id="epi-razaoValor"></dd>
      </dl><p id="epi-leitura"></p></section>
    </div>
    <section class="epi-panel epi-texto" aria-labelledby="epi-como">
      <h2 id="epi-como">Como a curva se forma</h2>
      <p>No GeoGebra, o centro C dá voltas em torno da origem e o ponto P gira em torno de C. A soma de dois vetores no plano fixa as coordenadas de P.</p>
      <span class="epi-formula">P(t) = r₁(cos ω₁t, sen ω₁t) + r₂(cos ω₂t, sen ω₂t)</span>
      <p>Na configuração salva, r₁ = 4, r₂ = 1,1, ω₁ = 1 e ω₂ = 9. A curva fecha em 2π e apresenta oito ondulações. A rapidez mínima é 5,9 u/u.t., por isso P nunca para nessas condições.</p>
      <p>No rolamento externo, o centro móvel percorre um círculo de raio R + r. O ponto P parte do contato T, e o círculo móvel gira de modo que sua velocidade no contato seja instantaneamente nula.</p>
      <span class="epi-formula">P(θ) = (R + r)(cos θ, sen θ) − r(cos kθ, sen kθ), com k = (R + r)/r</span>
      <p>Uma cúspide aparece sempre que P retorna ao contato, isto é, quando (R/r)θ é múltiplo de 2π. Se R/r = p/q em termos irredutíveis, são q voltas do centro e p cúspides por período.</p>
      <h2>Experimente</h2>
      <ol>
        <li>No modo GeoGebra, iguale ω₁ e ω₂ e observe o círculo resultante.</li>
        <li>Selecione a cardioide e a nefroide. Compare o número de cúspides e a posição de P em relação a T.</li>
        <li>No modo de rolamento, ajuste R = 1,5 e r = 1. Verifique as três cúspides em duas voltas do centro.</li>
      </ol>
      <details><summary>Correspondência com o GeoGebra</summary><p>A construção original abre em t = 0,73, com fundo preto. O original mostra o lugar geométrico, o círculo móvel e os pontos O, P1 e P2, aqui chamados O, C e P. O lugar geométrico original usa o intervalo de 0 a 10π. Como as frequências desse modo são inteiras, basta desenhar um período para obter o mesmo traçado. As camadas permitem revelar o percurso do centro e os círculos auxiliares.</p></details>
    </section>`;
  document.body.append(app);
  for (const no of app.querySelectorAll('[id^="epi-"]')) epi.ui[no.id.slice(4)] = no;
  const cv = createCanvas(...epiMedir());
  cv.parent(epi.ui.tela);
  describe('Plano da curva e posições dos pontos O, C, P e, no modo rolamento, T. As coordenadas aparecem no painel de leituras.');
  epiVincular(cv, codigo?.src);
  epiAtualizar();
  noLoop();
}

function epiVincular(cv, fonte) {
  const u = epi.ui;
  u.download.href = fonte || 'sketch.js';
  u.modo.addEventListener('change', () => epiTrocarModo(u.modo.value));
  u.tempo.addEventListener('input', () => {
    epi.animar = false;
    epi.t = Math.min(Number(u.tempo.value) / 100, epiModelo().fim);
    noLoop();
    epiAtualizar();
    redraw();
  });
  u.velocidade.addEventListener('input', () => {
    epi.velocidade = Number(u.velocidade.value);
    epiAtualizar();
  });
  for (const grupo of [epi.geo, epi.rolar]) {
    for (const chave of Object.keys(grupo)) {
      u[chave].addEventListener('input', () => {
        // A restauração pode substituir os objetos. Aponte para o grupo atual.
        const parametros = chave in epi.geo ? epi.geo : epi.rolar;
        parametros[chave] = Number(u[chave].value);
        epiMudar();
      });
    }
  }
  for (const chave of Object.keys(epi.camadas)) {
    u[chave].addEventListener('change', () => {
      epi.camadas[chave] = u[chave].checked;
      redraw();
    });
  }

  epiAcao('play', () => {
    epi.animar = !epi.animar;
    epiAtualizar();
    if (epi.animar) loop();
    else noLoop();
  });
  epiAcao('reiniciar', () => {
    epi.t = 0;
    epi.sentido = 1;
    epiAtualizar();
    redraw();
  });
  epiAcao('menos', () => epiZoom(1 / 1.2));
  epiAcao('mais', () => epiZoom(1.2));
  epiAcao('centralizar', () => {
    epiCentralizar();
    epiAtualizar();
    redraw();
  });
  epiAcao('restaurar', epiRestaurar);
  epiAcao('png', () => saveCanvas(cv, 'epicicloide', 'png'));
  const preset = R => {
    epi.rolar = { R, r: 1 };
    epiTrocarModo('rolar');
  };
  epiAcao('cardioide', () => preset(1));
  epiAcao('nefroide', () => preset(2));
  const canvas = cv.elt;
  canvas.addEventListener('pointerdown', e => {
    if (epi.drag || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    epi.drag = { id: e.pointerId, x: e.clientX - epi.dx, y: e.clientY - epi.dy };
  });
  canvas.addEventListener('pointermove', e => {
    if (epi.drag?.id !== e.pointerId) return;
    epi.dx = e.clientX - epi.drag.x;
    epi.dy = e.clientY - epi.drag.y;
    redraw();
  });
  canvas.addEventListener('lostpointercapture', e => {
    if (epi.drag?.id === e.pointerId) epi.drag = null;
  });
}
