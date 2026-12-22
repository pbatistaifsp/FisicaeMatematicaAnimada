// Sierpinski Carpet Fractal, arquivo único para o editor p5.js em modo global.
// Fontes de ppbr: Sierpinski Carpet-6 (2XiHuUHzu) e Sierpinski Carpet-8 (mEcbnNPes).

const carpetSource = typeof document === 'undefined' ? '' : document.currentScript?.src;
const carpetModes = {
  3: { n: 3, min: 1, max: 1, kept: 8, id: '2XiHuUHzu', title: 'Sierpinski Carpet-6' },
  4: { n: 4, min: 1, max: 2, kept: 12, id: 'mEcbnNPes', title: 'Sierpinski Carpet-8' }
};
const carpetInitial = { mode: 3, generation: 1, speed: 1, square: false, edges: true, zoom: 1, dx: 0, dy: 0 };
const carpet = { ...carpetInitial, playing: false, elapsed: 0, drag: null };
const carpetUi = {};
const carpetLast = 5;
let carpetKey = '';

function carpetTiles(mode, generation, visit, visible = () => true) {
  function walk(x, y, size, level) {
    if (!visible(x, y, size)) return;
    if (level === generation) {
      visit(x, y, size);
      return;
    }
    const step = size / mode.n;
    for (let i = 0; i < mode.n; i++) {
      for (let j = 0; j < mode.n; j++) {
        const remove = i >= mode.min && i <= mode.max && j >= mode.min && j <= mode.max;
        if (!remove) walk(x + i * step, y + j * step, step, level + 1);
      }
    }
  }
  walk(0, 0, 1, 0);
}

function carpetMetrics(mode, generation) {
  const ratio = mode.kept / mode.n ** 2;
  return {
    cells: mode.kept ** generation,
    area: ratio ** generation,
    holes: (mode.kept ** generation - 1) / (mode.kept - 1),
    dimension: Math.log(mode.kept) / Math.log(mode.n)
  };
}

function carpetAdvance(seconds) {
  carpet.elapsed += seconds * carpet.speed;
  const steps = Math.floor(carpet.elapsed + 1e-10);
  carpet.elapsed = Math.max(0, carpet.elapsed - steps);
  carpet.generation = Math.min(carpetLast, carpet.generation + steps);
  if (carpet.generation === carpetLast) carpet.playing = false;
}

function carpetColor(mode, x, modelWidth) {
  const clamp = value => Math.round(Math.max(0, Math.min(255, value)));
  const alpha = mode.n === 3 ? 180 + 75 * x / modelWidth : 105 + 150 * x / modelWidth;
  const rgb = mode.n === 3 ? [5 * alpha, 100 - 1.5 * x, 200 - 1.5 * x]
    : [.5 * alpha, 505 - .5 * x, 425 - .5 * x];
  return 'rgb(' + rgb.map(clamp).join(',') + ')';
}

function setup() {
  carpetMount();
  const canvas = createCanvas(...carpetSize());
  canvas.parent(carpetUi.plane);
  for (const main of document.querySelectorAll('body > main:empty')) main.remove();
  describe('Tapete recursivo formado por uma malha com a região central removida a cada geração.');
  canvas.elt.tabIndex = 0;
  canvas.elt.setAttribute('aria-label', 'Plano do fractal. Use as setas para deslocar a imagem.');
  canvas.elt.addEventListener('keydown', event => {
    const shifts = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] };
    if (!shifts[event.key]) return;
    event.preventDefault();
    const [dx, dy] = shifts[event.key];
    carpet.dx += dx;
    carpet.dy += dy;
    redraw();
  });
  canvas.elt.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    canvas.elt.setPointerCapture(event.pointerId);
    carpet.drag = { id: event.pointerId, x: event.clientX - carpet.dx, y: event.clientY - carpet.dy };
  });
  canvas.elt.addEventListener('pointermove', event => {
    if (carpet.drag?.id !== event.pointerId) return;
    carpet.dx = event.clientX - carpet.drag.x;
    carpet.dy = event.clientY - carpet.drag.y;
    redraw();
  });
  canvas.elt.addEventListener('lostpointercapture', () => { carpet.drag = null; });
  carpetConnect();
  carpetUpdate();
  noLoop();
}

function carpetSize() {
  const w = Math.max(1, carpetUi.plane.clientWidth);
  return [w, Math.max(260, Math.round(w * .74))];
}

function windowResized() {
  if (!carpetUi.plane) return;
  resizeCanvas(...carpetSize(), true);
  carpetKey = '';
  redraw();
}

function draw() {
  if (carpet.playing) {
    const previous = carpet.generation;
    carpetAdvance(Math.min(deltaTime / 1000, .15));
    if (previous !== carpet.generation) carpetUpdate();
    if (!carpet.playing) noLoop();
  }
  const key = [width, height, carpet.mode, carpet.generation, carpet.square, carpet.edges, carpet.zoom, carpet.dx, carpet.dy].join('|');
  if (key === carpetKey) return;
  carpetKey = key;
  carpetDraw();
}

function carpetDraw() {
  background(0);
  const mode = carpetModes[carpet.mode];
  const baseW = carpet.square ? Math.min(width, height) : width;
  const baseH = carpet.square ? baseW : height;
  const w = baseW * carpet.zoom;
  const h = baseH * carpet.zoom;
  const left = (width - w) / 2 + carpet.dx;
  const top = (height - h) / 2 + carpet.dy;
  const grid = mode.n ** carpet.generation;
  const colors = Array.from({ length: grid }, (_, i) => carpetColor(mode, i / grid * baseW, baseW));
  const edges = carpet.edges && Math.min(w, h) / grid >= 3;
  const ctx = drawingContext;
  const visible = (x, y, s) => left + (x + s) * w >= 0 && left + x * w <= width
    && top + (y + s) * h >= 0 && top + y * h <= height;
  const outline = edges ? new Path2D() : null;
  carpetTiles(mode, carpet.generation, (x, y, s) => {
    ctx.fillStyle = colors[Math.round(x * grid)];
    const px = left + x * w, py = top + y * h;
    ctx.fillRect(px, py, s * w, s * h);
    if (outline) outline.rect(px, py, s * w, s * h);
  }, visible);
  if (outline) {
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#fff';
    ctx.stroke(outline);
  }
}

function carpetSlider(id, label, min, max, step) {
  return `<div class="sc-slider"><label for="sc-${id}">${label}</label>
    <output id="sc-${id}Value" for="sc-${id}"></output>
    <input id="sc-${id}" type="range" min="${min}" max="${max}" step="${step}"></div>`;
}

function carpetMount() {
  const style = document.createElement('style');
  style.textContent = `
    :root{color-scheme:dark;background:#111923;color:#eef5f7;font-family:system-ui,sans-serif}
    body{margin:0}
    .sc{max-width:1300px;margin:auto;padding:clamp(16px,3.3vw,42px)}
    .sc *{box-sizing:border-box}
    .sc :is(h1,h2){margin:0;color:#f5f8fc}
    .sc h1{font:500 clamp(2.3rem,6vw,4.4rem)/1.05 Georgia,serif}
    .sc h2{font-size:1.13rem;margin-bottom:.75rem}
    .sc p,.sc li{color:#ced8e4;line-height:1.55}
    .sc header p{max-width:68ch;margin:.9rem 0 1.4rem}
    .sc-layout,.sc-readings{display:grid;gap:15px;align-items:start}
    .sc-layout{grid-template-columns:minmax(0,1fr) minmax(265px,330px)}
    .sc-readings{grid-template-columns:1fr 1fr;margin-top:15px}
    .sc-card{min-width:0;background:#1b2937;border:1px solid #3c5166;border-radius:13px;padding:clamp(12px,1.8vw,19px)}
    #sc-plane{overflow:hidden;border:1px solid #455c6d;border-radius:8px;background:#000}
    #sc-plane canvas{display:block;touch-action:none;cursor:grab}
    #sc-plane canvas:active{cursor:grabbing}
    .sc p.sc-note{margin-bottom:0;font-size:.92rem}
    .sc-row{display:flex;flex-wrap:wrap;align-items:center;gap:7px 9px;margin:.65rem 0}
    .sc :is(button,.sc-download){min-height:40px;padding:6px 9px;background:#2a4056;border:1px solid #56708b;border-radius:7px;color:#f3f7fb;font:inherit;font-size:.9rem;cursor:pointer}
    .sc :is(button,.sc-download):hover{background:#355570}
    .sc .sc-play{background:#e6bc85;color:#252016;border-color:#e6bc85;font-weight:700}
    .sc .sc-play:hover{background:#f7d6a6}
    .sc button:disabled{cursor:default;opacity:.5}
    .sc .sc-download{display:inline-flex;align-items:center;text-decoration:none}
    .sc :focus-visible{outline:2px solid #ffd790;outline-offset:2px}
    #sc-plane canvas:focus-visible{outline-offset:-3px}
    .sc-slider{display:grid;grid-template-columns:1fr auto;gap:4px;margin:.75rem 0}
    .sc-slider input{grid-column:1/-1;width:100%;margin:2px 0;accent-color:#e6bc85}
    .sc label,.sc summary{font-size:.91rem}
    .sc summary{cursor:pointer;margin:.8rem 0 .45rem;font-weight:600}
    .sc dl{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:7px 10px;margin:0}
    .sc dt{color:#ced8e4}.sc dd{text-align:right;margin:0}
    .sc :is(dd,output){font-variant-numeric:tabular-nums}
    .sc a{color:#f6d9ae}
    @media(max-width:750px){.sc-layout,.sc-readings{grid-template-columns:1fr}}
  `;
  style.textContent += `
    .sc select{width:100%;margin:.35rem 0 .65rem;padding:.45rem;background:#111923;color:#f5f8fc;border:1px solid #56708b;border-radius:5px;font:inherit}
    .sc input[type=checkbox]{accent-color:#e6bc85}
  `;
  document.head.append(style);
  const main = [...document.querySelectorAll('body > main')].find(el => !el.hasChildNodes())
    ?? document.body.appendChild(document.createElement('main'));
  main.className = 'sc';
  main.innerHTML = `
    <header><h1>Sierpinski Carpet Fractal</h1><p>Compare duas regras de remoção do centro e acompanhe como o tapete muda a cada geração.</p></header>
    <div class="sc-layout">
      <section class="sc-card"><h2>Construção</h2><div id="sc-plane"></div>
        <p class="sc-note">Arraste a imagem ou use as setas com o plano em foco.</p>
      </section>
      <section class="sc-card"><h2>Controles</h2>
        <label for="sc-mode">Construção de referência</label>
        <select id="sc-mode"><option value="3">Sierpinski Carpet-6 · 3 × 3</option><option value="4">Sierpinski Carpet-8 · 4 × 4</option></select>
        ${carpetSlider('generation','Geração',0,carpetLast,1)}
        <div class="sc-row">
          <button id="sc-play" type="button" class="sc-play">Reproduzir</button>
          <button id="sc-start" type="button">Ir à geração 0</button>
          <button id="sc-step" type="button">Próxima geração</button>
        </div>
        ${carpetSlider('speed','Velocidade da animação',.05,1,.05)}
        <details open><summary>Vista e exportação</summary>
          <div class="sc-row"><label><input type="checkbox" id="sc-square"> Moldura quadrada</label>
            <label><input type="checkbox" id="sc-edges"> Contorno das células</label></div>
          <div class="sc-row"><button id="sc-less" type="button" aria-label="Reduzir zoom">−</button>
            <output id="sc-zoom"></output><button id="sc-more" type="button" aria-label="Ampliar zoom">+</button>
            <button id="sc-center" type="button">Recentrar</button></div>
          <div class="sc-row"><button id="sc-reset" type="button">Restaurar configuração inicial</button>
            <button id="sc-png" type="button">Exportar PNG</button>
            <a id="sc-download" class="sc-download" download="sketch.js">Baixar sketch.js completo</a></div>
          <p class="sc-note">Contornos são omitidos quando as células ficam menores que 3 pixels na tela.</p>
        </details>
      </section>
    </div>
    <div class="sc-readings">
      <section class="sc-card"><h2>Medidas da geração</h2>
        <dl><dt>Células mantidas</dt><dd id="sc-cells"></dd>
          <dt>Fração da área inicial</dt><dd id="sc-area"></dd>
          <dt>Vazios centrais acumulados</dt><dd id="sc-holes"></dd>
          <dt>Dimensão de autossimilaridade</dt><dd id="sc-dimension"></dd></dl>
      </section>
      <section class="sc-card"><h2>Regra de construção</h2>
        <p id="sc-rule"></p>
        <p>A geração 0 é a região inicial preenchida. A geração 1 corresponde ao valor 0 do controle original. A opção de moldura quadrada muda a proporção do desenho.</p>
        <p>Compare os dois modos na mesma geração. Qual deles mantém mais células? Qual conserva a maior fração de área?</p>
        <p><a id="sc-reference" target="_blank" rel="noopener noreferrer"></a></p>
      </section>
    </div>`;
  for (const el of main.querySelectorAll('[id^="sc-"]')) carpetUi[el.id.slice(3)] = el;
}

function carpetUpdate() {
  const format = (value, decimals = 0) => value.toLocaleString('pt-BR', {
    minimumFractionDigits: decimals, maximumFractionDigits: decimals
  });
  const mode = carpetModes[carpet.mode];
  const { cells, area, holes, dimension } = carpetMetrics(mode, carpet.generation);
  const [n, k] = [mode.n, mode.kept];
  carpetUi.mode.value = carpet.mode;
  carpetUi.square.checked = carpet.square;
  carpetUi.edges.checked = carpet.edges;
  for (const [id, decimals, unit] of [['generation', 0, ''], ['speed', 2, '×']]) {
    const label = format(carpet[id], decimals) + unit;
    carpetUi[id].value = carpet[id];
    carpetUi[id + 'Value'].textContent = label;
    carpetUi[id].setAttribute('aria-valuetext', label);
  }
  carpetUi.cells.textContent = format(cells);
  carpetUi.area.textContent = format(100 * area, 2) + '%';
  carpetUi.holes.textContent = format(holes);
  carpetUi.dimension.textContent = format(dimension, 4);
  carpetUi.zoom.textContent = format(100 * carpet.zoom) + '%';
  carpetUi.play.textContent = carpet.playing ? 'Pausar' : 'Reproduzir';
  carpetUi.step.disabled = carpet.generation === carpetLast;
  carpetUi.rule.innerHTML = `Divida cada célula mantida em uma malha ${n} × ${n} e retire ${n === 3 ? 'a célula central' : 'o bloco central de 2 × 2'}. Na geração g, restam ${k}<sup>g</sup> células e (${k}/${n ** 2})<sup>g</sup> da área inicial.`;
  carpetUi.reference.href = 'https://editor.p5js.org/ppbr/sketches/' + mode.id;
  carpetUi.reference.textContent = 'Abrir ' + mode.title + ' no editor p5.js';
}

function carpetPause() {
  carpet.playing = false;
  noLoop();
}

function carpetChange(action) {
  action();
  carpetUpdate();
  redraw();
}

function carpetSetGeneration(generation) {
  carpetPause();
  carpet.generation = generation;
  carpet.elapsed = 0;
}

function carpetConnect() {
  carpetUi.download.href = carpetSource || 'sketch.js';
  carpetUi.mode.onchange = () => carpetChange(() => {
    carpet.mode = Number(carpetUi.mode.value);
    carpetSetGeneration(carpet.generation);
  });
  carpetUi.generation.oninput = () => carpetChange(() => carpetSetGeneration(carpetUi.generation.valueAsNumber));
  carpetUi.speed.oninput = () => carpetChange(() => { carpet.speed = carpetUi.speed.valueAsNumber; });
  carpetUi.play.onclick = () => carpetChange(() => {
    if (carpet.playing) {
      carpetPause();
      return;
    }
    if (carpet.generation === carpetLast) carpetSetGeneration(0);
    carpet.playing = true;
    loop();
  });
  carpetUi.start.onclick = () => carpetChange(() => carpetSetGeneration(0));
  carpetUi.step.onclick = () => carpetChange(() => carpetSetGeneration(Math.min(carpetLast, carpet.generation + 1)));
  carpetUi.square.onchange = () => carpetChange(() => { carpet.square = carpetUi.square.checked; });
  carpetUi.edges.onchange = () => carpetChange(() => { carpet.edges = carpetUi.edges.checked; });
  carpetUi.less.onclick = () => carpetChange(() => { carpet.zoom = Math.max(.4, carpet.zoom / 1.25); });
  carpetUi.more.onclick = () => carpetChange(() => { carpet.zoom = Math.min(8, carpet.zoom * 1.25); });
  carpetUi.center.onclick = () => carpetChange(() => Object.assign(carpet, { dx: 0, dy: 0, zoom: 1 }));
  carpetUi.reset.onclick = () => carpetChange(() => {
    carpetPause();
    Object.assign(carpet, carpetInitial, { elapsed: 0 });
  });
  carpetUi.png.onclick = () => saveCanvas('sierpinski-carpet-fractal', 'png');
}
