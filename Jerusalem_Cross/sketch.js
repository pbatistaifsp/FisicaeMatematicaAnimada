// Jerusalem Cross Fractal, arquivo único para o editor p5.js em modo global.
// Fonte de ppbr: Jerusalem Cross Fractal_0 (rgS55u5m6).

const jerusalemSource = typeof document === 'undefined' ? '' : document.currentScript?.src;
const jerusalemInitial = { generation: 1, speed: 1, square: false, edges: true, zoom: 1, dx: 0, dy: 0 };
const jerusalem = { ...jerusalemInitial, playing: false, elapsed: 0, drag: null };
const jerusalemUi = {};
const jerusalemLast = 5;
let jerusalemKey = '';

function jerusalemKeep(column, row) {
  return Math.abs(column - 2) + Math.abs(row - 2) > 1;
}

function jerusalemTiles(generation, visit, visible = () => true) {
  function walk(x, y, size, level) {
    if (!visible(x, y, size)) return;
    if (level === generation) {
      visit(x, y, size);
      return;
    }
    const step = size / 5;
    for (let i = 0; i < 5; i++) {
      for (let j = 0; j < 5; j++) {
        if (jerusalemKeep(i, j)) walk(x + i * step, y + j * step, step, level + 1);
      }
    }
  }
  walk(0, 0, 1, 0);
}

function jerusalemMetrics(generation) {
  return {
    cells: 20 ** generation,
    area: (20 / 25) ** generation,
    dimension: Math.log(20) / Math.log(5)
  };
}

function jerusalemAdvance(seconds) {
  jerusalem.elapsed += seconds * jerusalem.speed;
  const steps = Math.floor(jerusalem.elapsed + 1e-10);
  jerusalem.elapsed = Math.max(0, jerusalem.elapsed - steps);
  jerusalem.generation = Math.min(jerusalemLast, jerusalem.generation + steps);
  if (jerusalem.generation === jerusalemLast) jerusalem.playing = false;
}

function jerusalemColor(x, canvasWidth) {
  const clamp = value => Math.round(Math.max(0, Math.min(255, value)));
  const alpha = Math.min(1, 2 * (105 + 150 * x / canvasWidth) / 255);
  return {rgb: [.85 * x, 1.5 * x, 425 - .5 * x].map(clamp), alpha};
}

// Cada bit corresponde a um dígito da coordenada em base 5.
function jerusalemDigits(index, generation) {
  let center = 0, inner = 0;
  for (let level = 0; level < generation; level++) {
    const digit = index % 5;
    if (digit === 2) center |= 1 << level;
    if (digit >= 1 && digit <= 3) inner |= 1 << level;
    index = Math.floor(index / 5);
  }
  return {center, inner};
}

function jerusalemRaster(ctx, left, top, w, h, colors) {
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
  const digits = colors.map((_, i) => jerusalemDigits(i, jerusalem.generation));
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
        const y = digits[ys[2 * j + k]];
        if (!y) continue;
        for (let l = 0; l < 2; l++) {
          const column = xs[2 * i + l];
          const x = digits[column];
          if (!x || (x.center & y.inner) || (y.center & x.inner)) continue;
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
  jerusalemMount();
  const canvas = createCanvas(...jerusalemSize());
  canvas.parent(jerusalemUi.plane);
  for (const main of document.querySelectorAll('body > main:empty')) main.remove();
  describe('Fractal da cruz de Jerusalém. Uma cruz de cinco células é retirada de cada malha 5 por 5.');
  canvas.elt.tabIndex = 0;
  canvas.elt.setAttribute('aria-label', 'Plano do fractal. Use as setas para deslocar a imagem.');
  canvas.elt.addEventListener('keydown', event => {
    const shifts = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] };
    if (!shifts[event.key]) return;
    event.preventDefault();
    const [dx, dy] = shifts[event.key];
    jerusalem.dx += dx;
    jerusalem.dy += dy;
    redraw();
  });
  canvas.elt.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    canvas.elt.setPointerCapture(event.pointerId);
    jerusalem.drag = { id: event.pointerId, x: event.clientX - jerusalem.dx, y: event.clientY - jerusalem.dy };
  });
  canvas.elt.addEventListener('pointermove', event => {
    if (jerusalem.drag?.id !== event.pointerId) return;
    jerusalem.dx = event.clientX - jerusalem.drag.x;
    jerusalem.dy = event.clientY - jerusalem.drag.y;
    redraw();
  });
  canvas.elt.addEventListener('lostpointercapture', () => { jerusalem.drag = null; });
  jerusalemConnect();
  jerusalemUpdate();
  noLoop();
}

function jerusalemSize() {
  const w = Math.max(1, jerusalemUi.plane.clientWidth);
  return [w, Math.max(260, Math.round(w * .74))];
}

function windowResized() {
  if (!jerusalemUi.plane) return;
  resizeCanvas(...jerusalemSize(), true);
  jerusalemKey = '';
  redraw();
}

function draw() {
  if (jerusalem.playing) {
    const previous = jerusalem.generation;
    jerusalemAdvance(Math.min(deltaTime / 1000, .15));
    if (previous !== jerusalem.generation) jerusalemUpdate();
    if (!jerusalem.playing) noLoop();
  }
  const key = [width, height, jerusalem.generation, jerusalem.square, jerusalem.edges, jerusalem.zoom, jerusalem.dx, jerusalem.dy].join('|');
  if (key === jerusalemKey) return;
  jerusalemKey = key;
  jerusalemDraw();
}

function jerusalemDraw() {
  background(0);
  const rectW = width;
  const rectH = height;
  const baseW = jerusalem.square ? Math.min(rectW, rectH) : rectW;
  const baseH = jerusalem.square ? baseW : rectH;
  const w = baseW * jerusalem.zoom;
  const h = baseH * jerusalem.zoom;
  const left = (width - w) / 2 + jerusalem.dx;
  const top = (height - h) / 2 + jerusalem.dy;
  const grid = 5 ** jerusalem.generation;
  const colors = Array.from({ length: grid }, (_, i) => jerusalemColor(i / grid * baseW, width));
  const ctx = drawingContext;
  const cellSize = Math.min(w, h) / grid;
  if (cellSize < 3) {
    jerusalemRaster(ctx, left, top, w, h, colors);
    return;
  }
  const edges = jerusalem.edges;
  const fills = colors.map(({rgb, alpha}) => 'rgba(' + rgb.join(',') + ',' + alpha + ')');
  const visible = (x, y, s) => left + (x + s) * w >= 0 && left + x * w <= width
    && top + (y + s) * h >= 0 && top + y * h <= height;
  const outline = edges ? new Path2D() : null;
  jerusalemTiles(jerusalem.generation, (x, y, s) => {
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

function jerusalemSlider(id, label, min, max, step) {
  return `<div class="sc-slider"><label for="sc-${id}">${label}</label>
    <output id="sc-${id}Value" for="sc-${id}"></output>
    <input id="sc-${id}" type="range" min="${min}" max="${max}" step="${step}"></div>`;
}

function jerusalemMount() {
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
    .sc-mask{display:grid;width:max-content;grid-template-columns:repeat(5,1.3rem);gap:.18rem;margin-block:.65rem}
    .sc-mask span{width:1.3rem;height:1.3rem;border:1px solid #7890a5;border-radius:2px;background:#101821}
    .sc-mask .sc-kept{background:#e6bc85;border-color:#e6bc85}
  `;
  document.head.append(style);
  const main = [...document.querySelectorAll('body > main')].find(el => !el.hasChildNodes())
    ?? document.body.appendChild(document.createElement('main'));
  main.className = 'sc';
  main.innerHTML = `
    <header><h1>Jerusalem Cross Fractal</h1><p>Acompanhe o surgimento das cruzes. Em cada malha 5 × 5, vinte das vinte e cinco células seguem para a próxima geração.</p></header>
    <div class="sc-layout">
      <section class="sc-card"><h2>Construção</h2><div id="sc-plane"></div>
        <p class="sc-note">Arraste a imagem ou use as setas com o plano em foco.</p>
      </section>
      <section class="sc-card"><h2>Controles</h2>
        ${jerusalemSlider('generation','Geração',0,jerusalemLast,1)}
        <div class="sc-row">
          <button id="sc-play" type="button" class="sc-play">Reproduzir</button>
          <button id="sc-start" type="button">Ir à geração 0</button>
          <button id="sc-step" type="button">Próxima geração</button>
        </div>
        ${jerusalemSlider('speed','Velocidade da animação',.05,1,.05)}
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
        <p>Divida cada célula em uma malha 5 × 5 e retire o centro e seus quatro vizinhos imediatos na horizontal e na vertical. A geração <var>g</var> tem 20<sup><var>g</var></sup> células, que ocupam (4/5)<sup><var>g</var></sup> da área inicial.</p>
        <div id="sc-mascara" class="sc-mask" role="img" aria-label="Malha 5 por 5 com cinco células removidas em forma de cruz"></div>
        <p>A geração 0 é a região inicial preenchida. As gerações de 1 a 5 correspondem aos valores de 0 a 4 no controle original.</p>
        <p>Avance uma geração por vez e observe onde o padrão se repete. Compare o aumento da contagem com a redução da fração de área.</p>
        <p><a href="https://editor.p5js.org/ppbr/sketches/rgS55u5m6" target="_blank" rel="noopener noreferrer">Abrir Jerusalem Cross Fractal_0 no editor p5.js</a></p>
      </section>
    </div>`;
  for (const el of main.querySelectorAll('[id^="sc-"]')) jerusalemUi[el.id.slice(3)] = el;
}

function jerusalemUpdate() {
  const format = (value, decimals = 0) => value.toLocaleString('pt-BR', {
    minimumFractionDigits: decimals, maximumFractionDigits: decimals
  });
  const { cells, area, dimension } = jerusalemMetrics(jerusalem.generation);
  jerusalemUi.square.checked = jerusalem.square;
  jerusalemUi.edges.checked = jerusalem.edges;
  for (const [id, decimals, unit] of [['generation', 0, ''], ['speed', 2, '×']]) {
    const label = format(jerusalem[id], decimals) + unit;
    jerusalemUi[id].value = jerusalem[id];
    jerusalemUi[id + 'Value'].textContent = label;
    jerusalemUi[id].setAttribute('aria-valuetext', label);
  }
  jerusalemUi.cells.textContent = format(cells);
  jerusalemUi.area.textContent = format(100 * area, 2) + '%';
  jerusalemUi.dimension.textContent = format(dimension, 4);
  jerusalemUi.zoom.textContent = format(100 * jerusalem.zoom) + '%';
  jerusalemUi.play.textContent = jerusalem.playing ? 'Pausar' : 'Reproduzir';
  jerusalemUi.step.disabled = jerusalem.generation === jerusalemLast;

}

function jerusalemPause() {
  jerusalem.playing = false;
  noLoop();
}

function jerusalemChange(action) {
  action();
  jerusalemUpdate();
  redraw();
}

function jerusalemSetGeneration(generation) {
  jerusalemPause();
  jerusalem.generation = generation;
  jerusalem.elapsed = 0;
}

function jerusalemConnect() {
  jerusalemUi.download.href = jerusalemSource || 'sketch.js';
  jerusalemUi.mascara.replaceChildren(...Array.from({ length: 25 }, (_, cell) => {
    const tile = document.createElement('span');
    tile.className = jerusalemKeep(cell % 5, Math.floor(cell / 5)) ? 'sc-kept' : '';
    return tile;
  }));
  jerusalemUi.generation.oninput = () => jerusalemChange(() => jerusalemSetGeneration(jerusalemUi.generation.valueAsNumber));
  jerusalemUi.speed.oninput = () => jerusalemChange(() => { jerusalem.speed = jerusalemUi.speed.valueAsNumber; });
  jerusalemUi.play.onclick = () => jerusalemChange(() => {
    if (jerusalem.playing) {
      jerusalemPause();
      return;
    }
    if (jerusalem.generation === jerusalemLast) jerusalemSetGeneration(0);
    jerusalem.playing = true;
    loop();
  });
  jerusalemUi.start.onclick = () => jerusalemChange(() => jerusalemSetGeneration(0));
  jerusalemUi.step.onclick = () => jerusalemChange(() => jerusalemSetGeneration(Math.min(jerusalemLast, jerusalem.generation + 1)));
  jerusalemUi.square.onchange = () => jerusalemChange(() => { jerusalem.square = jerusalemUi.square.checked; });
  jerusalemUi.edges.onchange = () => jerusalemChange(() => { jerusalem.edges = jerusalemUi.edges.checked; });
  jerusalemUi.less.onclick = () => jerusalemChange(() => { jerusalem.zoom = Math.max(.4, jerusalem.zoom / 1.25); });
  jerusalemUi.more.onclick = () => jerusalemChange(() => { jerusalem.zoom = Math.min(8, jerusalem.zoom * 1.25); });
  jerusalemUi.center.onclick = () => jerusalemChange(() => Object.assign(jerusalem, { dx: 0, dy: 0, zoom: 1 }));
  jerusalemUi.reset.onclick = () => jerusalemChange(() => {
    jerusalemPause();
    Object.assign(jerusalem, jerusalemInitial, { elapsed: 0 });
  });
  jerusalemUi.png.onclick = () => saveCanvas('jerusalem-cross-fractal', 'png');
}
