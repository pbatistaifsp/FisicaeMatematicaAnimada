// Construção Recursiva a partir de Triângulos — arquivo único, p5.js em modo global.
// Construções de ppbr: Fm3bD-rXE e vEqGjGA9Y.
const stSource = typeof document === 'undefined' ? '' : document.currentScript?.src;
const stRules = {
  comments: { fractions: [1 / 12, 6 / 12], labels: ['1/12', '1/2'], max: 7, slope: .5, opacity: 2, id: 'Fm3bD-rXE', title: 'RecursiveExperimental Triangle_Comentários' },
  eleven: { fractions: [2 / 24, 16 / 24], labels: ['1/12', '2/3'], max: 6, slope: .45, opacity: 5, id: 'vEqGjGA9Y', title: 'RecursiveExperimental Triangle_11' }
};
const stDefaults = { mode: 'comments', depth: 1, speed: 1, repeat: true, guides: false, equilateral: false, zoom: 1, dx: 0, dy: 0 };
const st = { ...stDefaults, playing: false, time: 0, drag: null };
const stUI = {};
let stKey = '';

function stMix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function stRoot() {
  return [[.5, 0], [0, 1], [1, 1]];
}

function stBranches([a, b, c], [small, large]) {
  const abSmall = stMix(a, b, small), acSmall = stMix(a, c, small), bcSmall = stMix(b, c, small);
  const abLarge = stMix(a, b, large), acLarge = stMix(a, c, large), bcLarge = stMix(b, c, large);
  // Cada vértice gera dois ramos. A ordem do original determina as sobreposições.
  return [
    [a, abSmall, acSmall], [a, abLarge, acLarge],
    [b, abSmall, bcSmall], [b, abLarge, bcLarge],
    [c, bcSmall, acSmall], [c, bcLarge, acLarge]
  ];
}

function stWalk(cell, depth, fractions, visit) {
  if (depth === 0) {
    visit(cell);
    return;
  }
  for (const child of stBranches(cell, fractions)) stWalk(child, depth - 1, fractions, visit);
}

function stMeasures(rule, depth) {
  // Para cada fração t, as três razões de área são t², t(1−t) e (1−t)².
  const factor = rule.fractions.reduce((sum, t) => sum + 1 - t + t * t, 0);
  return { triangles: 6 ** depth, areaSum: factor ** depth };
}

function stMax() {
  return stRules[st.mode].max;
}

function stAdvance(seconds) {
  st.time += Math.min(seconds, .2) * st.speed;
  if (st.time + 1e-9 < 1) return;
  st.time = Math.max(0, st.time - 1);
  if (st.depth < stMax()) st.depth++;
  else if (st.repeat) st.depth = 0;
  if (!st.repeat && st.depth === stMax()) st.playing = false;
  stRefresh();
}

function setup() {
  stMount();
  const canvas = createCanvas(...stSize());
  canvas.parent(stUI.plano);
  for (const empty of document.querySelectorAll('body > main:empty')) empty.remove();
  if (typeof describe === 'function') describe('Triângulos sobrepostos em fundo preto. Cada triângulo gera seis descendentes.');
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
  const key = [width, height, st.mode, st.depth, st.guides, st.equilateral, st.zoom, st.dx, st.dy].join('|');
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
  const rule = stRules[st.mode];
  const colors = new Map();
  const shape = ([a, b, c]) => {
    const ax = dx + (a[0] - .5) * w * st.zoom, ay = dy + (a[1] - .5) * h * st.zoom;
    const bx = dx + (b[0] - .5) * w * st.zoom, by = dy + (b[1] - .5) * h * st.zoom;
    const cx = dx + (c[0] - .5) * w * st.zoom, cy = dy + (c[1] - .5) * h * st.zoom;
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.lineTo(cx, cy);
    ctx.closePath();
  };
  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#000';
  stWalk(root, st.depth, rule.fractions, cell => {
    const y = cell[1][1] * height;
    if (!colors.has(y)) {
      const alpha = 105 + 150 * y / width;
      const rgb = [.5 * alpha, 405 - rule.slope * y, 325 - rule.slope * y];
      colors.set(y, 'rgba(' + rgb.map(bound).join(',') + ',' + Math.min(1, rule.opacity * alpha / 255) + ')');
    }
    ctx.fillStyle = colors.get(y);
    ctx.beginPath();
    shape(cell);
    ctx.fill();
    ctx.stroke();
  });
  if (st.guides) {
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#f8e4b5';
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    for (const cell of stBranches(root, rule.fractions)) shape(cell);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffe2a5';
    for (const vertex of root) {
      const [x, y] = screen(vertex);
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, 2 * Math.PI);
      ctx.fill();
    }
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
    <header><h1>Construção Recursiva a partir de Triângulos</h1>
      <p>Compare duas versões da mesma regra. A cada nível, seis triângulos surgem de pontos interpolados nas arestas.</p></header>
    <div class="st-layout">
      <section class="st-card"><h2>Construção</h2><div id="st-plano"></div>
        <p class="st-note">Arraste a figura ou use as setas com o plano em foco.</p></section>
      <section class="st-card"><h2>Controles</h2>
        <label for="st-mode">Construção de referência</label>
        <select id="st-mode"><option value="comments">Triangle · Comentários</option><option value="eleven">Triangle · Versão 11</option></select>
        ${stSlider('depth','Profundidade da recursão',0,stMax(),1)}
        <div class="st-row"><button id="st-play" type="button" class="st-play">Reproduzir</button>
          <button id="st-start" type="button">Voltar ao triângulo inicial</button>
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
        <dl><dt>Frações de interpolação</dt><dd id="st-fractions"></dd>
          <dt>Triângulos desenhados</dt><dd id="st-triangles"></dd>
          <dt>Soma das áreas / área inicial</dt><dd id="st-area"></dd></dl>
        <p>Áreas sobrepostas entram na soma mais de uma vez.</p>
      </section>
      <section class="st-card"><h2>Regra de construção</h2>
        <p id="st-rule"></p>
        <p>No nível 0, vê-se o triângulo inicial. No nível <var>n</var>, o desenho tem 6<sup><var>n</var></sup> triângulos. A 1,00×, a animação avança um nível por segundo.</p>
        <p>Ative as guias no nível 1 e alterne entre as versões. Observe como a sobreposição muda quando o segundo ponto de cada aresta passa de 1/2 para 2/3 do seu comprimento.</p>
        <p><a id="st-reference" target="_blank" rel="noopener noreferrer"></a></p>
      </section>
    </div>`;
  for (const el of main.querySelectorAll('[id^="st-"]')) stUI[el.id.slice(3)] = el;
}

function stRefresh() {
  const fmt = (n, places = 0) => n.toLocaleString('pt-BR', { minimumFractionDigits: places, maximumFractionDigits: places });
  const rule = stRules[st.mode];
  const measures = stMeasures(rule, st.depth);
  stUI.mode.value = st.mode;
  stUI.depth.max = rule.max;
  for (const choice of ['repeat', 'guides', 'equilateral']) stUI[choice].checked = st[choice];
  for (const [id, places, unit] of [['depth', 0, ''], ['speed', 2, '×']]) {
    stUI[id].value = st[id];
    const value = fmt(st[id], places) + unit;
    stUI[id + 'Valor'].textContent = value;
    stUI[id].setAttribute('aria-valuetext', value);
  }
  stUI.play.textContent = st.playing ? 'Pausar' : 'Reproduzir';
  stUI.next.disabled = st.depth === stMax();
  stUI.zoom.textContent = fmt(100 * st.zoom) + '%';
  stUI.fractions.textContent = rule.labels.join(' e ');
  stUI.triangles.textContent = fmt(measures.triangles);
  stUI.area.textContent = fmt(measures.areaSum * 100, 2) + '%';
  stUI.rule.textContent = 'A interpolação marca dois pontos em cada aresta. Cada vértice recebe dois triângulos definidos por esses pontos. A ordem de desenho dos seis ramos determina quais partes ficam visíveis onde eles se sobrepõem.';
  stUI.reference.href = 'https://editor.p5js.org/ppbr/sketches/' + rule.id;
  stUI.reference.textContent = 'Abrir ' + rule.title;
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
  stUI.mode.onchange = () => stChange(() => {
    st.mode = stUI.mode.value;
    stSetDepth(Math.min(st.depth, stMax()));
  });
  stUI.depth.oninput = () => stChange(() => stSetDepth(stUI.depth.valueAsNumber));
  stUI.speed.oninput = () => stChange(() => { st.speed = stUI.speed.valueAsNumber; });
  for (const choice of ['repeat', 'guides', 'equilateral']) {
    stUI[choice].onchange = () => stChange(() => { st[choice] = stUI[choice].checked; });
  }
  stUI.play.onclick = () => stChange(() => {
    st.playing = !st.playing;
    if (st.playing) {
      if (!st.repeat && st.depth === stMax()) { st.depth = 0; st.time = 0; }
      loop();
    } else noLoop();
  });
  stUI.start.onclick = () => stChange(() => stSetDepth(0));
  stUI.next.onclick = () => stChange(() => stSetDepth(Math.min(stMax(), st.depth + 1)));
  stUI.less.onclick = () => stChange(() => { st.zoom = Math.max(.4, st.zoom / 1.25); });
  stUI.more.onclick = () => stChange(() => { st.zoom = Math.min(6, st.zoom * 1.25); });
  stUI.center.onclick = () => stChange(() => Object.assign(st, { zoom: 1, dx: 0, dy: 0 }));
  stUI.reset.onclick = () => stChange(() => { stSetDepth(stDefaults.depth); Object.assign(st, stDefaults); });
  stUI.png.onclick = () => saveCanvas('construcao-recursiva-triangulos', 'png');
}
