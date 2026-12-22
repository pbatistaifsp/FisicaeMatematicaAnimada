// Vicsek Fractal, arquivo único para o editor p5.js em modo global.
// Fontes de ppbr: Vicsek fractal_0 (71OuLY0z3) e Vicsek fractal_1 (RwlYYk0YD).

const vicsekSource = typeof document === 'undefined' ? '' : document.currentScript?.src;
const vicsekModes = {
  cross: { columns: .6, id: '71OuLY0z3', title: 'Vicsek fractal_0', description: 'os quatro vizinhos do centro que compartilham uma aresta' },
  diagonal: { columns: .5, id: 'RwlYYk0YD', title: 'Vicsek fractal_1', description: 'os quatro cantos' }
};
const vicsekInitial = { mode: 'cross', generation: 1, speed: 1, square: false, edges: true, zoom: 1, dx: 0, dy: 0 };
const vicsek = { ...vicsekInitial, playing: false, elapsed: 0, drag: null };
const vicsekUi = {};
const vicsekLast = 6;
let vicsekKey = '';

function vicsekKeep(mode, i, j) {
  const center = i === 1 && j === 1;
  return mode === 'cross' ? i === 1 || j === 1 : center || (i !== 1 && j !== 1);
}

function vicsekTiles(mode, generation, visit, visible = () => true) {
  function walk(x, y, size, level) {
    if (!visible(x, y, size)) return;
    if (level === generation) {
      visit(x, y, size);
      return;
    }
    const step = size / 3;
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        if (vicsekKeep(mode, i, j)) walk(x + i * step, y + j * step, step, level + 1);
      }
    }
  }
  walk(0, 0, 1, 0);
}

function vicsekMetrics(generation) {
  return {
    cells: 5 ** generation,
    area: (5 / 9) ** generation,
    dimension: Math.log(5) / Math.log(3)
  };
}

function vicsekAdvance(seconds) {
  vicsek.elapsed += seconds * vicsek.speed;
  const steps = Math.floor(vicsek.elapsed + 1e-10);
  vicsek.elapsed = Math.max(0, vicsek.elapsed - steps);
  vicsek.generation = Math.min(vicsekLast, vicsek.generation + steps);
  if (vicsek.generation === vicsekLast) vicsek.playing = false;
}

function vicsekColor(x, canvasWidth) {
  const clamp = value => Math.round(Math.max(0, Math.min(255, value)));
  const alpha = 105 + 150 * x / canvasWidth;
  const rgb = [.5 * alpha, 505 - .5 * x, 425 - .5 * x];
  return 'rgba(' + rgb.map(clamp).join(',') + ',' + (.8 * alpha / 255) + ')';
}

function setup() {
  vicsekMount();
  const canvas = createCanvas(...vicsekSize());
  canvas.parent(vicsekUi.plane);
  for (const main of document.querySelectorAll('body > main:empty')) main.remove();
  describe('Fractal de Vicsek em cruz ou em X, com cinco células conservadas em cada subdivisão.');
  canvas.elt.tabIndex = 0;
  canvas.elt.setAttribute('aria-label', 'Plano do fractal. Use as setas para deslocar a imagem.');
  canvas.elt.addEventListener('keydown', event => {
    const shifts = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] };
    if (!shifts[event.key]) return;
    event.preventDefault();
    const [dx, dy] = shifts[event.key];
    vicsek.dx += dx;
    vicsek.dy += dy;
    redraw();
  });
  canvas.elt.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    canvas.elt.setPointerCapture(event.pointerId);
    vicsek.drag = { id: event.pointerId, x: event.clientX - vicsek.dx, y: event.clientY - vicsek.dy };
  });
  canvas.elt.addEventListener('pointermove', event => {
    if (vicsek.drag?.id !== event.pointerId) return;
    vicsek.dx = event.clientX - vicsek.drag.x;
    vicsek.dy = event.clientY - vicsek.drag.y;
    redraw();
  });
  canvas.elt.addEventListener('lostpointercapture', () => { vicsek.drag = null; });
  vicsekConnect();
  vicsekUpdate();
  noLoop();
}

function vicsekSize() {
  const w = Math.max(1, vicsekUi.plane.clientWidth);
  return [w, Math.max(260, Math.round(w * .74))];
}

function windowResized() {
  if (!vicsekUi.plane) return;
  resizeCanvas(...vicsekSize(), true);
  vicsekKey = '';
  redraw();
}

function draw() {
  if (vicsek.playing) {
    const previous = vicsek.generation;
    vicsekAdvance(Math.min(deltaTime / 1000, .15));
    if (previous !== vicsek.generation) vicsekUpdate();
    if (!vicsek.playing) noLoop();
  }
  const key = [width, height, vicsek.mode, vicsek.generation, vicsek.square, vicsek.edges, vicsek.zoom, vicsek.dx, vicsek.dy].join('|');
  if (key === vicsekKey) return;
  vicsekKey = key;
  vicsekDraw();
}

function vicsekDraw() {
  background(0);
  const mode = vicsekModes[vicsek.mode];
  const rectW = mode.columns * width;
  const rectH = .9 * height;
  const baseW = vicsek.square ? Math.min(rectW, rectH) : rectW;
  const baseH = vicsek.square ? baseW : rectH;
  const w = baseW * vicsek.zoom;
  const h = baseH * vicsek.zoom;
  const left = (width - w) / 2 + vicsek.dx;
  const top = (height - h) / 2 + vicsek.dy;
  const grid = 3 ** vicsek.generation;
  const colors = Array.from({ length: grid }, (_, i) => vicsekColor(i / grid * baseW, width));
  const edges = vicsek.edges && Math.min(w, h) / grid >= 3;
  const ctx = drawingContext;
  const visible = (x, y, s) => left + (x + s) * w >= 0 && left + x * w <= width
    && top + (y + s) * h >= 0 && top + y * h <= height;
  const outline = edges ? new Path2D() : null;
  vicsekTiles(vicsek.mode, vicsek.generation, (x, y, s) => {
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

function vicsekSlider(id, label, min, max, step) {
  return `<div class="sc-slider"><label for="sc-${id}">${label}</label>
    <output id="sc-${id}Value" for="sc-${id}"></output>
    <input id="sc-${id}" type="range" min="${min}" max="${max}" step="${step}"></div>`;
}

function vicsekMount() {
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
    .sc-mask{display:grid;width:max-content;grid-template-columns:repeat(3,1.3rem);gap:.18rem;margin-block:.65rem}
    .sc-mask span{width:1.3rem;height:1.3rem;border:1px solid #7890a5;border-radius:2px;background:#101821}
    .sc-mask .sc-kept{background:#e6bc85;border-color:#e6bc85}
  `;
  document.head.append(style);
  const main = [...document.querySelectorAll('body > main')].find(el => !el.hasChildNodes())
    ?? document.body.appendChild(document.createElement('main'));
  main.className = 'sc';
  main.innerHTML = `
    <header><h1>Vicsek Fractal</h1><p>Compare a cruz e o X. As duas variantes conservam cinco células por subdivisão, em posições diferentes.</p></header>
    <div class="sc-layout">
      <section class="sc-card"><h2>Construção</h2><div id="sc-plane"></div>
        <p class="sc-note">Arraste a imagem ou use as setas com o plano em foco.</p>
      </section>
      <section class="sc-card"><h2>Controles</h2>
        <label for="sc-mode">Construção de referência</label>
        <select id="sc-mode"><option value="cross">Em cruz · Vicsek fractal_0</option><option value="diagonal">Em X · Vicsek fractal_1</option></select>
        ${vicsekSlider('generation','Geração',0,vicsekLast,1)}
        <div class="sc-row">
          <button id="sc-play" type="button" class="sc-play">Reproduzir</button>
          <button id="sc-start" type="button">Ir à geração 0</button>
          <button id="sc-step" type="button">Próxima geração</button>
        </div>
        ${vicsekSlider('speed','Velocidade da animação',.05,1,.05)}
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
          <dt>Dimensão de autossimilaridade</dt><dd id="sc-dimension"></dd></dl>
      </section>
      <section class="sc-card"><h2>Regra de construção</h2>
        <p id="sc-rule"></p>
        <div id="sc-mascara" class="sc-mask" role="img"></div>
        <p>A geração 0 é a região inicial preenchida. As gerações de 1 a 6 correspondem aos valores de 0 a 5 dos controles originais.</p>
        <p>Alterne as variantes na mesma geração. Como mudam os pontos de contato entre as células? Por que a contagem e a fração da área inicial são iguais?</p>
        <p><a id="sc-reference" target="_blank" rel="noopener noreferrer"></a></p>
      </section>
    </div>`;
  for (const el of main.querySelectorAll('[id^="sc-"]')) vicsekUi[el.id.slice(3)] = el;
}

function vicsekUpdate() {
  const format = (value, decimals = 0) => value.toLocaleString('pt-BR', {
    minimumFractionDigits: decimals, maximumFractionDigits: decimals
  });
  const mode = vicsekModes[vicsek.mode];
  const { cells, area, dimension } = vicsekMetrics(vicsek.generation);
  vicsekUi.mode.value = vicsek.mode;
  vicsekUi.square.checked = vicsek.square;
  vicsekUi.edges.checked = vicsek.edges;
  for (const [id, decimals, unit] of [['generation', 0, ''], ['speed', 2, '×']]) {
    const label = format(vicsek[id], decimals) + unit;
    vicsekUi[id].value = vicsek[id];
    vicsekUi[id + 'Value'].textContent = label;
    vicsekUi[id].setAttribute('aria-valuetext', label);
  }
  vicsekUi.cells.textContent = format(cells);
  vicsekUi.area.textContent = format(100 * area, 2) + '%';
  vicsekUi.dimension.textContent = format(dimension, 4);
  vicsekUi.zoom.textContent = format(100 * vicsek.zoom) + '%';
  vicsekUi.play.textContent = vicsek.playing ? 'Pausar' : 'Reproduzir';
  vicsekUi.step.disabled = vicsek.generation === vicsekLast;
  vicsekUi.rule.innerHTML = `Divida cada célula em uma malha 3 × 3. Mantenha o centro e ${mode.description}. A geração <var>g</var> tem 5<sup><var>g</var></sup> células, com área total igual a (5/9)<sup><var>g</var></sup> da área inicial.`;
  vicsekUi.mascara.setAttribute('aria-label', 'Malha 3 por 3. Células mantidas: centro e ' + mode.description + '.');
  vicsekUi.mascara.replaceChildren(...Array.from({ length: 9 }, (_, cell) => {
    const tile = document.createElement('span');
    tile.className = vicsekKeep(vicsek.mode, cell % 3, Math.floor(cell / 3)) ? 'sc-kept' : '';
    return tile;
  }));
  vicsekUi.reference.href = 'https://editor.p5js.org/ppbr/sketches/' + mode.id;
  vicsekUi.reference.textContent = 'Abrir ' + mode.title + ' no editor p5.js';
}

function vicsekPause() {
  vicsek.playing = false;
  noLoop();
}

function vicsekChange(action) {
  action();
  vicsekUpdate();
  redraw();
}

function vicsekSetGeneration(generation) {
  vicsekPause();
  vicsek.generation = generation;
  vicsek.elapsed = 0;
}

function vicsekConnect() {
  vicsekUi.download.href = vicsekSource || 'sketch.js';
  vicsekUi.mode.onchange = () => vicsekChange(() => {
    vicsek.mode = vicsekUi.mode.value;
    vicsekSetGeneration(vicsek.generation);
  });
  vicsekUi.generation.oninput = () => vicsekChange(() => vicsekSetGeneration(vicsekUi.generation.valueAsNumber));
  vicsekUi.speed.oninput = () => vicsekChange(() => { vicsek.speed = vicsekUi.speed.valueAsNumber; });
  vicsekUi.play.onclick = () => vicsekChange(() => {
    if (vicsek.playing) {
      vicsekPause();
      return;
    }
    if (vicsek.generation === vicsekLast) vicsekSetGeneration(0);
    vicsek.playing = true;
    loop();
  });
  vicsekUi.start.onclick = () => vicsekChange(() => vicsekSetGeneration(0));
  vicsekUi.step.onclick = () => vicsekChange(() => vicsekSetGeneration(Math.min(vicsekLast, vicsek.generation + 1)));
  vicsekUi.square.onchange = () => vicsekChange(() => { vicsek.square = vicsekUi.square.checked; });
  vicsekUi.edges.onchange = () => vicsekChange(() => { vicsek.edges = vicsekUi.edges.checked; });
  vicsekUi.less.onclick = () => vicsekChange(() => { vicsek.zoom = Math.max(.4, vicsek.zoom / 1.25); });
  vicsekUi.more.onclick = () => vicsekChange(() => { vicsek.zoom = Math.min(8, vicsek.zoom * 1.25); });
  vicsekUi.center.onclick = () => vicsekChange(() => Object.assign(vicsek, { dx: 0, dy: 0, zoom: 1 }));
  vicsekUi.reset.onclick = () => vicsekChange(() => {
    vicsekPause();
    Object.assign(vicsek, vicsekInitial, { elapsed: 0 });
  });
  vicsekUi.png.onclick = () => saveCanvas('vicsek-fractal-' + vicsek.mode, 'png');
}
