// Four-Hole Cross Carpet Fractal, arquivo único para o editor p5.js em modo global.
// Fonte de ppbr: Four-Hole Cross Carpet_0a (bILxG15qu).

const fourHoleSource = typeof document === 'undefined' ? '' : document.currentScript?.src;
const fourHoleInitial = { generation: 1, speed: 1, square: false, edges: true, zoom: 1, dx: 0, dy: 0 };
const fourHole = { ...fourHoleInitial, playing: false, elapsed: 0, drag: null };
const fourHoleUi = {};
const fourHoleLast = 4;
let fourHoleKey = '';

function fourHoleKeep(column, row, terminal) {
  const cross = Math.abs(column - 2) + Math.abs(row - 2) === 1;
  const extra = terminal && (column + row === 1 || column + row === 7);
  return !cross && !extra;
}

function fourHoleTiles(generation, visit, visible = () => true) {
  function walk(x, y, size, level) {
    if (!visible(x, y, size)) return;
    if (level === generation) {
      visit(x, y, size);
      return;
    }
    const step = size / 5;
    const terminal = level === generation - 1;
    for (let i = 0; i < 5; i++) {
      for (let j = 0; j < 5; j++) {
        if (fourHoleKeep(i, j, terminal)) walk(x + i * step, y + j * step, step, level + 1);
      }
    }
  }
  walk(0, 0, 1, 0);
}

function fourHoleMetrics(generation) {
  if (generation === 0) return {cells: 1, area: 1};
  const cells = 17 * 21 ** (generation - 1);
  return {cells, area: cells / 25 ** generation};
}

function fourHoleAdvance(seconds) {
  fourHole.elapsed += seconds * fourHole.speed;
  const steps = Math.floor(fourHole.elapsed + 1e-10);
  fourHole.elapsed = Math.max(0, fourHole.elapsed - steps);
  fourHole.generation = Math.min(fourHoleLast, fourHole.generation + steps);
  if (fourHole.generation === fourHoleLast) fourHole.playing = false;
}

function fourHoleColor(x, canvasWidth) {
  const clamp = value => Math.round(Math.max(0, Math.min(255, value)));
  const alpha = Math.min(1, 5 * (105 + 150 * x / canvasWidth) / 255);
  return {rgb: [.5 * (105 + 150 * x / canvasWidth), .85 * x, 425 - .5 * x].map(clamp), alpha};
}

// Cada dígito em base 5 usa cinco bits, um por coluna.
function fourHoleColumnMask(index, generation) {
  let mask = 0;
  for (let level = 0; level < generation; level++) {
    mask |= 1 << (5 * level + index % 5);
    index = Math.floor(index / 5);
  }
  return mask;
}

function fourHoleRowMask(index, generation) {
  let mask = 0;
  for (let level = 0; level < generation; level++) {
    const row = index % 5;
    for (let column = 0; column < 5; column++) {
      // O dígito menos significativo identifica a última subdivisão.
      if (!fourHoleKeep(column, row, level === 0)) mask |= 1 << (5 * level + column);
    }
    index = Math.floor(index / 5);
  }
  return mask;
}

function fourHoleRaster(ctx, left, top, w, h, colors) {
  const transform = ctx.getTransform();
  const densityX = transform.a, densityY = transform.d;
  const pixelW = ctx.canvas.width, pixelH = ctx.canvas.height;
  const startX = Math.max(0, Math.floor(left * densityX));
  const startY = Math.max(0, Math.floor(top * densityY));
  const endX = Math.min(pixelW, Math.ceil((left + w) * densityX));
  const endY = Math.min(pixelH, Math.ceil((top + h) * densityY));
  const outW = endX - startX, outH = endY - startY;
  if (outW <= 0 || outH <= 0) return;

  const grid = colors.length;
  const columns = colors.map((_, i) => fourHoleColumnMask(i, fourHole.generation));
  const rows = colors.map((_, i) => fourHoleRowMask(i, fourHole.generation));
  const premultiplied = colors.map(({rgb, alpha}) => rgb.map(value => value * alpha));
  // Duas amostras por eixo aproximam a cobertura de cada pixel.
  function samples(size, start, density, origin, extent) {
    return Array.from({length: size * 2}, (_, i) => {
      const position = (start + (i + .5) / 2) / density;
      return Math.floor((position - origin) / extent * grid);
    });
  }
  const xs = samples(outW, startX, densityX, left, w);
  const ys = samples(outH, startY, densityY, top, h);
  const output = ctx.createImageData(outW, outH);
  let p = 0;
  for (let j = 0; j < outH; j++) {
    for (let i = 0; i < outW; i++) {
      let red = 0, green = 0, blue = 0;
      for (let k = 0; k < 2; k++) {
        const y = rows[ys[2 * j + k]];
        if (y === undefined) continue;
        for (let l = 0; l < 2; l++) {
          const column = xs[2 * i + l];
          const x = columns[column];
          if (x === undefined || (x & y)) continue;
          const rgb = premultiplied[column];
          red += rgb[0]; green += rgb[1]; blue += rgb[2];
        }
      }
      output.data[p++] = red / 4;
      output.data[p++] = green / 4;
      output.data[p++] = blue / 4;
      output.data[p++] = 255;
    }
  }
  ctx.putImageData(output, startX, startY);
}

function setup() {
  fourHoleMount();
  const canvas = createCanvas(...fourHoleSize());
  canvas.parent(fourHoleUi.plane);
  for (const main of document.querySelectorAll('body > main:empty')) main.remove();
  describe('Tapete recursivo 5 por 5 com quatro remoções intermediárias e oito na última subdivisão.');
  canvas.elt.tabIndex = 0;
  canvas.elt.setAttribute('aria-label', 'Plano do fractal. Use as setas para deslocar a imagem.');
  canvas.elt.addEventListener('keydown', event => {
    const shifts = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] };
    if (!shifts[event.key]) return;
    event.preventDefault();
    const [dx, dy] = shifts[event.key];
    fourHole.dx += dx;
    fourHole.dy += dy;
    redraw();
  });
  canvas.elt.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    canvas.elt.setPointerCapture(event.pointerId);
    fourHole.drag = { id: event.pointerId, x: event.clientX - fourHole.dx, y: event.clientY - fourHole.dy };
  });
  canvas.elt.addEventListener('pointermove', event => {
    if (fourHole.drag?.id !== event.pointerId) return;
    fourHole.dx = event.clientX - fourHole.drag.x;
    fourHole.dy = event.clientY - fourHole.drag.y;
    redraw();
  });
  canvas.elt.addEventListener('lostpointercapture', () => { fourHole.drag = null; });
  fourHoleConnect();
  fourHoleUpdate();
  noLoop();
}

function fourHoleSize() {
  const w = Math.max(1, fourHoleUi.plane.clientWidth);
  return [w, Math.max(260, Math.round(w * .74))];
}

function windowResized() {
  if (!fourHoleUi.plane) return;
  resizeCanvas(...fourHoleSize(), true);
  fourHoleKey = '';
  redraw();
}

function draw() {
  if (fourHole.playing) {
    const previous = fourHole.generation;
    fourHoleAdvance(Math.min(deltaTime / 1000, .15));
    if (previous !== fourHole.generation) fourHoleUpdate();
    if (!fourHole.playing) noLoop();
  }
  const key = [width, height, fourHole.generation, fourHole.square, fourHole.edges, fourHole.zoom, fourHole.dx, fourHole.dy].join('|');
  if (key === fourHoleKey) return;
  fourHoleKey = key;
  fourHoleDraw();
}

function fourHoleDraw() {
  background(0);
  const rectW = width;
  const rectH = height;
  const baseW = fourHole.square ? Math.min(rectW, rectH) : rectW;
  const baseH = fourHole.square ? baseW : rectH;
  const w = baseW * fourHole.zoom;
  const h = baseH * fourHole.zoom;
  const left = (width - w) / 2 + fourHole.dx;
  const top = (height - h) / 2 + fourHole.dy;
  const grid = 5 ** fourHole.generation;
  const colors = Array.from({ length: grid }, (_, i) => fourHoleColor(i / grid * baseW, width));
  const ctx = drawingContext;
  const cellSize = Math.min(w, h) / grid;
  if (cellSize < 3) {
    fourHoleRaster(ctx, left, top, w, h, colors);
    return;
  }
  const edges = fourHole.edges;
  const fills = colors.map(({rgb, alpha}) => 'rgba(' + rgb.join(',') + ',' + alpha + ')');
  const visible = (x, y, s) => left + (x + s) * w >= 0 && left + x * w <= width
    && top + (y + s) * h >= 0 && top + y * h <= height;
  const outline = edges ? new Path2D() : null;
  fourHoleTiles(fourHole.generation, (x, y, s) => {
    ctx.fillStyle = fills[Math.round(x * grid)];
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

function fourHoleSlider(id, label, min, max, step) {
  return `<div class="sc-slider"><label for="sc-${id}">${label}</label>
    <output id="sc-${id}Value" for="sc-${id}"></output>
    <input id="sc-${id}" type="range" min="${min}" max="${max}" step="${step}"></div>`;
}

function fourHoleMount() {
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
    .sc input[type=checkbox]{accent-color:#e6bc85}
    .sc-masks{display:flex;gap:.8rem 1.35rem;flex-wrap:wrap;margin-block:1rem}
    .sc-masks figure{margin:0}
    .sc-masks figcaption{font-weight:600}
    .sc-mask{display:grid;width:max-content;grid-template-columns:repeat(5,1.3rem);gap:.18rem;margin-block:.65rem}
    .sc-mask span{width:1.3rem;height:1.3rem;border:1px solid #7890a5;border-radius:2px;background:#101821}
    .sc-mask .sc-kept{background:#e6bc85;border-color:#e6bc85}
  `;
  document.head.append(style);
  const main = [...document.querySelectorAll('body > main')].find(el => !el.hasChildNodes())
    ?? document.body.appendChild(document.createElement('main'));
  main.className = 'sc';
  main.innerHTML = `
    <header><h1>Four-Hole Cross Carpet Fractal</h1><p>Compare as remoções nos níveis intermediários e na última subdivisão da malha 5 × 5.</p></header>
    <div class="sc-layout">
      <section class="sc-card"><h2>Construção</h2><div id="sc-plane"></div>
        <p class="sc-note">Arraste a imagem ou use as setas com o plano em foco.</p>
      </section>
      <section class="sc-card"><h2>Controles</h2>
        ${fourHoleSlider('generation','Geração',0,fourHoleLast,1)}
        <div class="sc-row">
          <button id="sc-play" type="button" class="sc-play">Reproduzir</button>
          <button id="sc-start" type="button">Ir à geração 0</button>
          <button id="sc-step" type="button">Próxima geração</button>
        </div>
        ${fourHoleSlider('speed','Velocidade da animação',.05,1,.05)}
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
          <dt>Malha de referência</dt><dd id="sc-grid"></dd></dl>
        <p>Para uma geração <var>g</var> ≥ 1, restam 17 × 21<sup><var>g</var>−1</sup> células, cada uma com 1/25<sup><var>g</var></sup> da área inicial.</p>
      </section>
      <section class="sc-card"><h2>Regra de construção</h2>
        <p>Divida cada célula em 25 partes. Nos níveis intermediários, retire os quatro vizinhos do centro. Na última subdivisão, retire também as duas células adjacentes a cada um de dois cantos opostos.</p>
        <div class="sc-masks">
          <figure><figcaption>Nível intermediário</figcaption><div id="sc-intermediaria" class="sc-mask" role="img" aria-label="21 células mantidas em uma malha 5 por 5"></div></figure>
          <figure><figcaption>Última subdivisão</figcaption><div id="sc-terminal" class="sc-mask" role="img" aria-label="17 células mantidas em uma malha 5 por 5"></div></figure>
        </div>
        <p>Avance da geração 1 para a 2 e observe quais vazios mudam de escala. A geração 0 mostra a região inteira. As gerações 1 a 4 correspondem aos valores 0 a 3 do controle original.</p>
        <p><a href="https://editor.p5js.org/ppbr/sketches/bILxG15qu" target="_blank" rel="noopener noreferrer">Abrir Four-Hole Cross Carpet_0a no editor p5.js</a></p>
      </section>
    </div>`;
  for (const el of main.querySelectorAll('[id^="sc-"]')) fourHoleUi[el.id.slice(3)] = el;
}

function fourHoleUpdate() {
  const format = (value, decimals = 0) => value.toLocaleString('pt-BR', {
    minimumFractionDigits: decimals, maximumFractionDigits: decimals
  });
  const { cells, area } = fourHoleMetrics(fourHole.generation);
  fourHoleUi.square.checked = fourHole.square;
  fourHoleUi.edges.checked = fourHole.edges;
  for (const [id, decimals, unit] of [['generation', 0, ''], ['speed', 2, '×']]) {
    const label = format(fourHole[id], decimals) + unit;
    fourHoleUi[id].value = fourHole[id];
    fourHoleUi[id + 'Value'].textContent = label;
    fourHoleUi[id].setAttribute('aria-valuetext', label);
  }
  fourHoleUi.cells.textContent = format(cells);
  fourHoleUi.area.textContent = format(100 * area, 2) + '%';
  const side = format(5 ** fourHole.generation);
  fourHoleUi.grid.textContent = side + ' × ' + side;
  fourHoleUi.zoom.textContent = format(100 * fourHole.zoom) + '%';
  fourHoleUi.play.textContent = fourHole.playing ? 'Pausar' : 'Reproduzir';
  fourHoleUi.step.disabled = fourHole.generation === fourHoleLast;

}

function fourHolePause() {
  fourHole.playing = false;
  noLoop();
}

function fourHoleChange(action) {
  action();
  fourHoleUpdate();
  redraw();
}

function fourHoleSetGeneration(generation) {
  fourHolePause();
  fourHole.generation = generation;
  fourHole.elapsed = 0;
}

function fourHoleConnect() {
  fourHoleUi.download.href = fourHoleSource || 'sketch.js';
  for (const [element, terminal] of [[fourHoleUi.intermediaria, false], [fourHoleUi.terminal, true]]) {
    element.replaceChildren(...Array.from({length: 25}, (_, cell) => {
      const tile = document.createElement('span');
      tile.className = fourHoleKeep(cell % 5, Math.floor(cell / 5), terminal) ? 'sc-kept' : '';
      return tile;
    }));
  }
  fourHoleUi.generation.oninput = () => fourHoleChange(() => fourHoleSetGeneration(fourHoleUi.generation.valueAsNumber));
  fourHoleUi.speed.oninput = () => fourHoleChange(() => { fourHole.speed = fourHoleUi.speed.valueAsNumber; });
  fourHoleUi.play.onclick = () => fourHoleChange(() => {
    if (fourHole.playing) {
      fourHolePause();
      return;
    }
    if (fourHole.generation === fourHoleLast) fourHoleSetGeneration(0);
    fourHole.playing = true;
    loop();
  });
  fourHoleUi.start.onclick = () => fourHoleChange(() => fourHoleSetGeneration(0));
  fourHoleUi.step.onclick = () => fourHoleChange(() => fourHoleSetGeneration(Math.min(fourHoleLast, fourHole.generation + 1)));
  fourHoleUi.square.onchange = () => fourHoleChange(() => { fourHole.square = fourHoleUi.square.checked; });
  fourHoleUi.edges.onchange = () => fourHoleChange(() => { fourHole.edges = fourHoleUi.edges.checked; });
  fourHoleUi.less.onclick = () => fourHoleChange(() => { fourHole.zoom = Math.max(.4, fourHole.zoom / 1.25); });
  fourHoleUi.more.onclick = () => fourHoleChange(() => { fourHole.zoom = Math.min(8, fourHole.zoom * 1.25); });
  fourHoleUi.center.onclick = () => fourHoleChange(() => Object.assign(fourHole, { dx: 0, dy: 0, zoom: 1 }));
  fourHoleUi.reset.onclick = () => fourHoleChange(() => {
    fourHolePause();
    Object.assign(fourHole, fourHoleInitial, { elapsed: 0 });
  });
  fourHoleUi.png.onclick = () => saveCanvas('four-hole-cross-carpet-fractal', 'png');
}
