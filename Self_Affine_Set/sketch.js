// Self Affine Set Fractal, arquivo único para o editor p5.js em modo global.
// Fonte de ppbr: Self-Affine-set_0 (0FMnKIGnZ).

const affineSource = typeof document === 'undefined' ? '' : document.currentScript?.src;
const affineInitial = { generation: 1, speed: 1, square: false, edges: true, zoom: 1, dx: 0, dy: 0 };
const affine = { ...affineInitial, playing: false, elapsed: 0, drag: null };
const affineUi = {};
const affineLast = 5;
let affineKey = '';

function affineKeep(column, row) {
  return column !== 1 || row !== 0;
}

function affineTiles(generation, visit, visible = () => true) {
  function walk(x, y, w, h, level) {
    if (!visible(x, y, w, h)) return;
    if (level === generation) {
      visit(x, y, w, h);
      return;
    }
    const stepX = w / 3, stepY = h / 2;
    for (let column = 0; column < 3; column++) {
      for (let row = 0; row < 2; row++) {
        if (affineKeep(column, row)) {
          walk(x + column * stepX, y + row * stepY, stepX, stepY, level + 1);
        }
      }
    }
  }
  walk(0, 0, 1, 1, 0);
}

function affineMetrics(generation) {
  return {
    cells: 5 ** generation,
    area: (5 / 6) ** generation,
    columns: 3 ** generation,
    rows: 2 ** generation
  };
}

function affineAdvance(seconds) {
  affine.elapsed += seconds * affine.speed;
  const steps = Math.floor(affine.elapsed + 1e-10);
  affine.elapsed = Math.max(0, affine.elapsed - steps);
  affine.generation = Math.min(affineLast, affine.generation + steps);
  if (affine.generation === affineLast) affine.playing = false;
}

function affineColor(x, canvasWidth) {
  const clamp = value => Math.round(Math.max(0, Math.min(255, value)));
  const alpha = 105 + 150 * x / canvasWidth;
  const rgb = [.5 * alpha, 505 - .5 * x, 425 - .5 * x];
  // O alpha original, 5 × alpha, sempre satura em 255.
  return 'rgb(' + rgb.map(clamp).join(',') + ')';
}

function setup() {
  affineMount();
  const canvas = createCanvas(...affineSize());
  canvas.parent(affineUi.plane);
  for (const main of document.querySelectorAll('body > main:empty')) main.remove();
  describe('Tapete autoafim. Cada subdivisão conserva cinco das seis células de uma malha com três colunas e duas linhas.');
  canvas.elt.tabIndex = 0;
  canvas.elt.setAttribute('aria-label', 'Plano do fractal. Use as setas para deslocar a imagem.');
  canvas.elt.addEventListener('keydown', event => {
    const shifts = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] };
    if (!shifts[event.key]) return;
    event.preventDefault();
    const [dx, dy] = shifts[event.key];
    affine.dx += dx;
    affine.dy += dy;
    redraw();
  });
  canvas.elt.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    canvas.elt.setPointerCapture(event.pointerId);
    affine.drag = { id: event.pointerId, x: event.clientX - affine.dx, y: event.clientY - affine.dy };
  });
  canvas.elt.addEventListener('pointermove', event => {
    if (affine.drag?.id !== event.pointerId) return;
    affine.dx = event.clientX - affine.drag.x;
    affine.dy = event.clientY - affine.drag.y;
    redraw();
  });
  canvas.elt.addEventListener('lostpointercapture', () => { affine.drag = null; });
  affineConnect();
  affineUpdate();
  noLoop();
}

function affineSize() {
  const w = Math.max(1, affineUi.plane.clientWidth);
  return [w, Math.max(260, Math.round(w * .74))];
}

function windowResized() {
  if (!affineUi.plane) return;
  resizeCanvas(...affineSize(), true);
  affineKey = '';
  redraw();
}

function draw() {
  if (affine.playing) {
    const previous = affine.generation;
    affineAdvance(Math.min(deltaTime / 1000, .15));
    if (previous !== affine.generation) affineUpdate();
    if (!affine.playing) noLoop();
  }
  const key = [width, height, affine.generation, affine.square, affine.edges, affine.zoom, affine.dx, affine.dy].join('|');
  if (key === affineKey) return;
  affineKey = key;
  affineDraw();
}

function affineDraw() {
  background(0);
  const rectW = .5 * width;
  const rectH = height;
  const baseW = affine.square ? Math.min(rectW, rectH) : rectW;
  const baseH = affine.square ? baseW : rectH;
  const w = baseW * affine.zoom;
  const h = baseH * affine.zoom;
  const left = (width - w) / 2 + affine.dx;
  const top = (height - h) / 2 + affine.dy;
  const {columns, rows} = affineMetrics(affine.generation);
  const colors = Array.from({length: columns}, (_, i) => affineColor(i / columns * baseW, width));
  const edges = affine.edges && Math.min(w / columns, h / rows) >= 3;
  const ctx = drawingContext;
  const visible = (x, y, cellW, cellH) => left + (x + cellW) * w >= 0 && left + x * w <= width
    && top + (y + cellH) * h >= 0 && top + y * h <= height;
  const outline = edges ? new Path2D() : null;
  affineTiles(affine.generation, (x, y, cellW, cellH) => {
    ctx.fillStyle = colors[Math.round(x * columns)];
    const px = left + x * w, py = top + y * h;
    ctx.fillRect(px, py, cellW * w, cellH * h);
    if (outline) outline.rect(px, py, cellW * w, cellH * h);
  }, visible);
  if (outline) {
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#fff';
    ctx.stroke(outline);
  }
}

function affineSlider(id, label, min, max, step) {
  return `<div class="sc-slider"><label for="sc-${id}">${label}</label>
    <output id="sc-${id}Value" for="sc-${id}"></output>
    <input id="sc-${id}" type="range" min="${min}" max="${max}" step="${step}"></div>`;
}

function affineMount() {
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
    .sc-mask{display:grid;width:max-content;grid-template-columns:repeat(3,1.3rem);gap:.18rem;margin-block:.65rem}
    .sc-mask span{width:1.3rem;height:1.3rem;border:1px solid #7890a5;border-radius:2px;background:#101821}
    .sc-mask .sc-kept{background:#e6bc85;border-color:#e6bc85}
  `;
  document.head.append(style);
  const main = [...document.querySelectorAll('body > main')].find(el => !el.hasChildNodes())
    ?? document.body.appendChild(document.createElement('main'));
  main.className = 'sc';
  main.innerHTML = `
    <header><h1>Self Affine Set Fractal</h1><p>Acompanhe o tapete autoafim. A cada geração, a largura de cada célula é dividida por 3 e a altura por 2.</p></header>
    <div class="sc-layout">
      <section class="sc-card"><h2>Construção</h2><div id="sc-plane"></div>
        <p class="sc-note">Arraste a imagem ou use as setas com o plano em foco.</p>
      </section>
      <section class="sc-card"><h2>Controles</h2>
        ${affineSlider('generation','Geração',0,affineLast,1)}
        <div class="sc-row">
          <button id="sc-play" type="button" class="sc-play">Reproduzir</button>
          <button id="sc-start" type="button">Ir à geração 0</button>
          <button id="sc-step" type="button">Próxima geração</button>
        </div>
        ${affineSlider('speed','Velocidade da animação',.05,1,.05)}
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
          <dt>Malha de referência</dt><dd id="sc-grid"></dd>
          <dt>Largura relativa de cada célula</dt><dd id="sc-relativeWidth"></dd>
          <dt>Altura relativa de cada célula</dt><dd id="sc-relativeHeight"></dd></dl>
      </section>
      <section class="sc-card"><h2>Regra de construção</h2>
        <p>Divida cada célula em três colunas e duas linhas e retire a célula central da fileira superior. Na geração <var>g</var>, há 5<sup><var>g</var></sup> células, que ocupam (5/6)<sup><var>g</var></sup> da área inicial.</p>
        <div id="sc-mascara" class="sc-mask" role="img" aria-label="Malha com três colunas e duas linhas. A célula central da fileira superior é removida."></div>
        <p>A geração 0 é a região inicial preenchida. As gerações de 1 a 5 correspondem aos valores de 0 a 4 no controle original.</p>
        <p>Ative a moldura quadrada e avance uma geração. Compare as proporções da moldura e das células filhas. A repetição do padrão com fatores de contração diferentes nos dois eixos caracteriza a autoafinidade.</p>
        <p><a href="https://editor.p5js.org/ppbr/sketches/0FMnKIGnZ" target="_blank" rel="noopener noreferrer">Abrir Self-Affine-set_0 no editor p5.js</a></p>
      </section>
    </div>`;
  for (const el of main.querySelectorAll('[id^="sc-"]')) affineUi[el.id.slice(3)] = el;
}

function affineUpdate() {
  const format = (value, decimals = 0) => value.toLocaleString('pt-BR', {
    minimumFractionDigits: decimals, maximumFractionDigits: decimals
  });
  const { cells, area, columns, rows } = affineMetrics(affine.generation);
  affineUi.square.checked = affine.square;
  affineUi.edges.checked = affine.edges;
  for (const [id, decimals, unit] of [['generation', 0, ''], ['speed', 2, '×']]) {
    const label = format(affine[id], decimals) + unit;
    affineUi[id].value = affine[id];
    affineUi[id + 'Value'].textContent = label;
    affineUi[id].setAttribute('aria-valuetext', label);
  }
  affineUi.cells.textContent = format(cells);
  affineUi.area.textContent = format(100 * area, 2) + '%';
  affineUi.grid.textContent = format(columns) + ' × ' + format(rows);
  affineUi.relativeWidth.textContent = columns === 1 ? '1' : '1/' + format(columns);
  affineUi.relativeHeight.textContent = rows === 1 ? '1' : '1/' + format(rows);
  affineUi.zoom.textContent = format(100 * affine.zoom) + '%';
  affineUi.play.textContent = affine.playing ? 'Pausar' : 'Reproduzir';
  affineUi.step.disabled = affine.generation === affineLast;

}

function affinePause() {
  affine.playing = false;
  noLoop();
}

function affineChange(action) {
  action();
  affineUpdate();
  redraw();
}

function affineSetGeneration(generation) {
  affinePause();
  affine.generation = generation;
  affine.elapsed = 0;
}

function affineConnect() {
  affineUi.download.href = affineSource || 'sketch.js';
  affineUi.mascara.replaceChildren(...Array.from({ length: 6 }, (_, cell) => {
    const tile = document.createElement('span');
    tile.className = affineKeep(cell % 3, Math.floor(cell / 3)) ? 'sc-kept' : '';
    return tile;
  }));
  affineUi.generation.oninput = () => affineChange(() => affineSetGeneration(affineUi.generation.valueAsNumber));
  affineUi.speed.oninput = () => affineChange(() => { affine.speed = affineUi.speed.valueAsNumber; });
  affineUi.play.onclick = () => affineChange(() => {
    if (affine.playing) {
      affinePause();
      return;
    }
    if (affine.generation === affineLast) affineSetGeneration(0);
    affine.playing = true;
    loop();
  });
  affineUi.start.onclick = () => affineChange(() => affineSetGeneration(0));
  affineUi.step.onclick = () => affineChange(() => affineSetGeneration(Math.min(affineLast, affine.generation + 1)));
  affineUi.square.onchange = () => affineChange(() => { affine.square = affineUi.square.checked; });
  affineUi.edges.onchange = () => affineChange(() => { affine.edges = affineUi.edges.checked; });
  affineUi.less.onclick = () => affineChange(() => { affine.zoom = Math.max(.4, affine.zoom / 1.25); });
  affineUi.more.onclick = () => affineChange(() => { affine.zoom = Math.min(8, affine.zoom * 1.25); });
  affineUi.center.onclick = () => affineChange(() => Object.assign(affine, { dx: 0, dy: 0, zoom: 1 }));
  affineUi.reset.onclick = () => affineChange(() => {
    affinePause();
    Object.assign(affine, affineInitial, { elapsed: 0 });
  });
  affineUi.png.onclick = () => saveCanvas('self-affine-set-fractal', 'png');
}
