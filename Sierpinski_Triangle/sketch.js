// Sierpinski Triangle Fractal — arquivo único, p5.js em modo global.
// Construções de ppbr: 2_kd_pOQx e 8srK-RBhB.
const stSource = typeof document === 'undefined' ? '' : document.currentScript?.src;
const stLimit = 7;
const stDefaults = { variant: false, depth: 0, speed: 1, repeat: true, guides: false, equilateral: false, zoom: 1, dx: 0, dy: 0 };
const st = { ...stDefaults, playing: false, time: 0, drag: null };
const stUI = {};
let stKey = '';

function stMix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function stRoot() {
  return [[.5, 0], [0, 1], [1, 1], [.5, 2 / 3]];
}

function stBranches([a, b, c, g], variant) {
  const ab = stMix(a, b, .5), ac = stMix(a, c, .5), bc = stMix(b, c, .5);
  const ag = stMix(a, g, .5), bg = stMix(b, g, .5), cg = stMix(c, g, .5);
  const branches = [[a, ab, ac, ag], [ab, b, bc, bg], [ac, bc, c, cg]];
  if (variant) branches.push([ag, bg, cg, g]);
  return branches;
}

function stMotif([a, b, c, g], variant) {
  const t = variant ? 1 / 3 : .5;
  const ab1 = stMix(a, b, t), ab2 = stMix(a, b, variant ? 2 / 3 : .5);
  const ac1 = stMix(a, c, t), ac2 = stMix(a, c, variant ? 2 / 3 : .5);
  const bc1 = stMix(b, c, t), bc2 = stMix(b, c, variant ? 2 / 3 : .5);
  // Com pontos médios, três chamadas do original são segmentos de área zero.
  // A ordem e os vértices dessas chamadas são conservados no desenho.
  return [[a, ab1, ac1], [ab2, g, ab1], [ac2, g, ac1], [b, ab2, bc1], [c, ac2, bc2], [g, bc1, bc2]];
}

function stWalk(cell, depth, variant, visit) {
  if (depth === 0) {
    visit(cell);
    return;
  }
  for (const child of stBranches(cell, variant)) stWalk(child, depth - 1, variant, visit);
}

function stMeasures(variant, depth) {
  const cells = (variant ? 4 : 3) ** depth;
  return { cells, painted: cells * (variant ? 6 : 3), areaSum: variant ? 2 / 3 : (.75) ** (depth + 1) };
}

function stAdvance(seconds) {
  st.time += Math.min(seconds, .2) * st.speed;
  if (st.time + 1e-9 < 1) return;
  st.time = Math.max(0, st.time - 1);
  if (st.depth < stLimit) st.depth++;
  else if (st.repeat) st.depth = 0;
  if (!st.repeat && st.depth === stLimit) st.playing = false;
  stRefresh();
}

function setup() {
  stMount();
  const canvas = createCanvas(...stSize());
  canvas.parent(stUI.plano);
  for (const empty of document.querySelectorAll('body > main:empty')) empty.remove();
  if (typeof describe === 'function') describe('Triângulos recursivos em fundo preto. Use os controles para escolher a construção e a profundidade.');
  canvas.elt.tabIndex = 0;
  canvas.elt.setAttribute('aria-label', 'Plano do fractal. Use as setas para deslocar a vista.');
  canvas.elt.addEventListener('keydown', e => {
    const move = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key];
    if (!move) return;
    e.preventDefault();
    st.dx += move[0];
    st.dy += move[1];
    redraw();
  });
  canvas.elt.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    canvas.elt.setPointerCapture(e.pointerId);
    st.drag = { id: e.pointerId, x: e.clientX - st.dx, y: e.clientY - st.dy };
  });
  canvas.elt.addEventListener('pointermove', e => {
    if (st.drag?.id !== e.pointerId) return;
    st.dx = e.clientX - st.drag.x;
    st.dy = e.clientY - st.drag.y;
    redraw();
  });
  canvas.elt.addEventListener('lostpointercapture', () => { st.drag = null; });
  stConnect();
  stRefresh();
  noLoop();
}

function stSize() {
  const w = Math.max(1, stUI.plano.clientWidth);
  return [w, Math.max(270, Math.round(.76 * w))];
}

function windowResized() {
  if (!stUI.plano) return;
  resizeCanvas(...stSize(), true);
  stKey = '';
  redraw();
}

function draw() {
  if (st.playing) {
    stAdvance(deltaTime / 1000);
    if (!st.playing) noLoop();
  }
  const key = [width, height, st.variant, st.depth, st.guides, st.equilateral, st.zoom, st.dx, st.dy].join('|');
  if (key === stKey) return;
  stKey = key;
  stRender();
}

function stRender() {
  background(0);
  const pad = Math.min(width, height) * .045;
  let w = width - 2 * pad, h = height - 2 * pad;
  if (st.equilateral) {
    w = Math.min(w, 2 * h / Math.sqrt(3));
    h = Math.sqrt(3) * w / 2;
  }
  const dx = width / 2 + st.dx, dy = height / 2 + st.dy;
  const screen = ([x, y]) => [dx + (x - .5) * w * st.zoom, dy + (y - .5) * h * st.zoom];
  const root = stRoot(), ctx = drawingContext;
  const bound = n => Math.round(Math.min(255, Math.max(0, n)));
  const colors = new Map();
  const shape = (path, vertices) => {
    const [a, b, c] = vertices.map(screen);
    path.moveTo(...a);
    path.lineTo(...b);
    path.lineTo(...c);
    path.closePath();
  };
  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#000';
  stWalk(root, st.depth, st.variant, cell => {
    const y = cell[1][1] * height;
    if (!colors.has(y)) {
      const rgb = st.variant ? [.85 * y, 405 - .55 * y, 325 - .55 * y]
        : [.5 * (105 + 150 * y / width), 405 - .5 * y, 325 - .5 * y];
      colors.set(y, 'rgb(' + rgb.map(bound).join(',') + ')');
    }
    ctx.fillStyle = colors.get(y);
    for (const vertices of stMotif(cell, st.variant)) {
      ctx.beginPath();
      shape(ctx, vertices);
      ctx.fill();
      ctx.stroke();
    }
  });
  if (st.guides) {
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#f8e4b5';
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    for (const cell of stBranches(root, st.variant)) shape(ctx, cell.slice(0, 3));
    ctx.stroke();
    ctx.setLineDash([]);
    const [x, y] = screen(root[3]);
    ctx.fillStyle = '#ffe2a5';
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.restore();
}

function stSlider(id, title, min, max, step) {
  return `<div class="st-slider"><label for="st-${id}">${title}</label><output id="st-${id}Valor" for="st-${id}"></output>
    <input id="st-${id}" type="range" min="${min}" max="${max}" step="${step}"></div>`;
}

function stMount() {
  const style = document.createElement('style');
  style.textContent = `
    :root{color-scheme:dark;background:#111923;color:#eef5f7;font-family:system-ui,sans-serif}
    body{margin:0}
    .st{max-width:1300px;margin:auto;padding:clamp(16px,3.3vw,42px)}
    .st *{box-sizing:border-box}
    .st :is(h1,h2){margin:0;color:#f5f8fc}
    .st h1{font:500 clamp(2.3rem,6vw,4.4rem)/1.05 Georgia,serif}
    .st h2{font-size:1.13rem;margin-bottom:.75rem}
    .st p,.st li{color:#ced8e4;line-height:1.55}
    .st header p{max-width:68ch;margin:.9rem 0 1.4rem}
    .st-layout,.st-readings{display:grid;gap:15px;align-items:start}
    .st-layout{grid-template-columns:minmax(0,1fr) minmax(265px,330px)}
    .st-readings{grid-template-columns:1fr 1fr;margin-top:15px}
    .st-card{min-width:0;background:#1b2937;border:1px solid #3c5166;border-radius:13px;padding:clamp(12px,1.8vw,19px)}
    #st-plano{overflow:hidden;border:1px solid #455c6d;border-radius:8px;background:#000}
    #st-plano canvas{display:block;touch-action:none;cursor:grab}
    #st-plano canvas:active{cursor:grabbing}
    .st p.st-note{margin-bottom:0;font-size:.92rem}
    .st-row{display:flex;flex-wrap:wrap;align-items:center;gap:7px 9px;margin:.65rem 0}
    .st :is(button,.st-download){min-height:40px;padding:6px 9px;background:#2a4056;border:1px solid #56708b;border-radius:7px;color:#f3f7fb;font:inherit;font-size:.9rem;cursor:pointer}
    .st :is(button,.st-download):hover{background:#355570}
    .st .st-play{background:#e6bc85;color:#252016;border-color:#e6bc85;font-weight:700}
    .st .st-play:hover{background:#f7d6a6}
    .st button:disabled{cursor:default;opacity:.5}
    .st .st-download{display:inline-flex;align-items:center;text-decoration:none}
    .st :focus-visible{outline:2px solid #ffd790;outline-offset:2px}
    #st-plano canvas:focus-visible{outline-offset:-3px}
    .st-slider{display:grid;grid-template-columns:1fr auto;gap:4px;margin:.75rem 0}
    .st-slider input{grid-column:1/-1;width:100%;margin:2px 0;accent-color:#e6bc85}
    .st label,.st summary{font-size:.91rem}
    .st summary{cursor:pointer;margin:.8rem 0 .45rem;font-weight:600}
    .st dl{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:7px 10px;margin:0}
    .st dt{color:#ced8e4}.st dd{text-align:right;margin:0}
    .st :is(dd,output){font-variant-numeric:tabular-nums}
    .st a{color:#f6d9ae}
    @media(max-width:750px){.st-layout,.st-readings{grid-template-columns:1fr}}
  `;
  style.textContent += `
    .st select{width:100%;margin:.35rem 0 .65rem;padding:.45rem;background:#111923;color:#f5f8fc;border:1px solid #56708b;border-radius:5px;font:inherit}
    .st input[type=checkbox]{accent-color:#e6bc85}
  `;
  document.head.append(style);
  const main = [...document.querySelectorAll('body > main')].find(el => !el.hasChildNodes())
    ?? document.body.appendChild(document.createElement('main'));
  main.className = 'st';
  main.innerHTML = `
    <header><h1>Sierpinski Triangle Fractal</h1>
      <p>Compare a construção por pontos médios com a variação que acrescenta um ramo no baricentro.</p></header>
    <div class="st-layout">
      <section class="st-card"><h2>Construção</h2><div id="st-plano"></div>
        <p class="st-note">Arraste a figura ou use as setas com o plano em foco.</p></section>
      <section class="st-card"><h2>Controles</h2>
        <label for="st-mode">Construção de referência</label>
        <select id="st-mode"><option value="classic">Triângulo de Sierpiński</option><option value="variant">Variação com quatro ramos</option></select>
        ${stSlider('depth','Profundidade da recursão',0,stLimit,1)}
        <div class="st-row"><button id="st-play" type="button" class="st-play">Reproduzir</button>
          <button id="st-start" type="button">Voltar ao motivo inicial</button>
          <button id="st-next" type="button">Próximo nível</button></div>
        ${stSlider('speed','Velocidade da animação',.05,1,.05)}
        <label><input type="checkbox" id="st-repeat"> Repetir animação</label>
        <details open><summary>Vista e exportação</summary>
          <div class="st-row"><label><input type="checkbox" id="st-guides"> Guias da primeira subdivisão</label>
            <label><input type="checkbox" id="st-equilateral"> Triângulo equilátero</label></div>
          <div class="st-row"><button id="st-less" type="button" aria-label="Reduzir zoom">−</button>
            <output id="st-zoom"></output><button id="st-more" type="button" aria-label="Ampliar zoom">+</button>
            <button id="st-center" type="button">Recentrar</button></div>
          <div class="st-row"><button id="st-reset" type="button">Restaurar configuração inicial</button>
            <button id="st-png" type="button">Exportar PNG</button>
            <a class="st-download" id="st-download" download="sketch.js">Baixar sketch.js completo</a></div>
        </details>
      </section>
    </div>
    <div class="st-readings">
      <section class="st-card"><h2>Medidas da construção</h2>
        <dl><dt>Células na profundidade atual</dt><dd id="st-cells"></dd>
          <dt>Triângulos com área positiva</dt><dd id="st-painted"></dd>
          <dt id="st-areaLabel"></dt><dd id="st-area"></dd></dl>
        <p id="st-areaNote"></p>
      </section>
      <section class="st-card"><h2>Regra de construção</h2>
        <p id="st-rule"></p>
        <p>Na profundidade 0, o desenho já mostra o motivo final de uma única célula. Na velocidade 1,00×, a animação avança um nível por segundo.</p>
        <p>Ative as guias e alterne os modos na profundidade 1. Observe de onde partem os três ramos de vértice e o quarto ramo da variação.</p>
        <p><a id="st-reference" target="_blank" rel="noopener noreferrer"></a></p>
      </section>
    </div>`;
  for (const el of main.querySelectorAll('[id^="st-"]')) stUI[el.id.slice(3)] = el;
}

function stRefresh() {
  const fmt = (n, places = 0) => n.toLocaleString('pt-BR', { minimumFractionDigits: places, maximumFractionDigits: places });
  const measures = stMeasures(st.variant, st.depth);
  stUI.mode.value = st.variant ? 'variant' : 'classic';
  for (const choice of ['repeat', 'guides', 'equilateral']) stUI[choice].checked = st[choice];
  for (const [id, places, unit] of [['depth', 0, ''], ['speed', 2, '×']]) {
    stUI[id].value = st[id];
    const value = fmt(st[id], places) + unit;
    stUI[id + 'Valor'].textContent = value;
    stUI[id].setAttribute('aria-valuetext', value);
  }
  stUI.play.textContent = st.playing ? 'Pausar' : 'Reproduzir';
  stUI.next.disabled = st.depth === stLimit;
  stUI.zoom.textContent = fmt(100 * st.zoom) + '%';
  stUI.cells.textContent = fmt(measures.cells);
  stUI.painted.textContent = fmt(measures.painted);
  stUI.areaLabel.textContent = st.variant ? 'Soma das áreas das peças' : 'Fração preenchida';
  stUI.area.textContent = fmt(measures.areaSum * 100, 2) + '%';
  stUI.areaNote.textContent = st.variant
    ? 'A porcentagem tem como referência o triângulo inicial. Áreas de peças sobrepostas entram na soma mais de uma vez.'
    : 'A porcentagem tem como referência o triângulo inicial. Cada nível mantém 3/4 da área do nível anterior.';
  stUI.rule.textContent = st.variant
    ? 'Os três ramos dos vértices e o quarto ramo centrado no baricentro têm escala 1/2. O motivo final desenha seis triângulos usando os terços das arestas e o baricentro.'
    : 'Os pontos médios definem três ramos nos vértices, cada um com escala 1/2. O motivo final preenche três triângulos de canto e deixa livre o triângulo central.';
  const original = st.variant ? '8srK-RBhB' : '2_kd_pOQx';
  stUI.reference.href = 'https://editor.p5js.org/ppbr/sketches/' + original;
  stUI.reference.textContent = st.variant ? 'Abrir Recursive Variations Sierpinski Triangle _2026' : 'Abrir Recursive Sierpinski Triangle _2026';
}

function stChange(action) {
  action();
  stRefresh();
  redraw();
}

function stSetDepth(depth) {
  st.playing = false;
  st.depth = depth;
  st.time = 0;
  noLoop();
}

function stConnect() {
  stUI.download.href = stSource || 'sketch.js';
  stUI.mode.onchange = () => stChange(() => { st.variant = stUI.mode.value === 'variant'; });
  stUI.depth.oninput = () => stChange(() => stSetDepth(stUI.depth.valueAsNumber));
  stUI.speed.oninput = () => stChange(() => { st.speed = stUI.speed.valueAsNumber; });
  for (const choice of ['repeat', 'guides', 'equilateral']) {
    stUI[choice].onchange = () => stChange(() => { st[choice] = stUI[choice].checked; });
  }
  stUI.play.onclick = () => stChange(() => {
    st.playing = !st.playing;
    if (st.playing) {
      if (!st.repeat && st.depth === stLimit) { st.depth = 0; st.time = 0; }
      loop();
    } else noLoop();
  });
  stUI.start.onclick = () => stChange(() => stSetDepth(0));
  stUI.next.onclick = () => stChange(() => stSetDepth(Math.min(stLimit, st.depth + 1)));
  stUI.less.onclick = () => stChange(() => { st.zoom = Math.max(.4, st.zoom / 1.25); });
  stUI.more.onclick = () => stChange(() => { st.zoom = Math.min(6, st.zoom * 1.25); });
  stUI.center.onclick = () => stChange(() => Object.assign(st, { zoom: 1, dx: 0, dy: 0 }));
  stUI.reset.onclick = () => stChange(() => { stSetDepth(0); Object.assign(st, stDefaults); });
  stUI.png.onclick = () => saveCanvas('sierpinski-triangle-fractal', 'png');
}
