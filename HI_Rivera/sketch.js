// H-I Rivera Fractal, arquivo único para o editor p5.js em modo global.
// Fonte de ppbr: H-I_Rivera_0 (DEG4ROXSA).

const riveraSource = typeof document === 'undefined' ? '' : document.currentScript?.src;
const riveraInitial = { generation: 1, speed: 1, square: false, edges: true, zoom: 1, dx: 0, dy: 0 };
const rivera = { ...riveraInitial, playing: false, elapsed: 0, drag: null };
const riveraUi = {};
const riveraLast = 5;
let riveraKey = '';

function riveraKeep(column, row) {
  return column !== 1 || row === 1;
}

function riveraTiles(generation, visit, visible = () => true) {
  function walk(x, y, size, level) {
    if (!visible(x, y, size)) return;
    if (level === generation) {
      visit(x, y, size);
      return;
    }
    const step = size / 3;
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        if (riveraKeep(i, j)) walk(x + i * step, y + j * step, step, level + 1);
      }
    }
  }
  walk(0, 0, 1, 0);
}

function riveraMetrics(generation) {
  return {
    cells: 7 ** generation,
    area: (7 / 9) ** generation,
    dimension: Math.log(7) / Math.log(3)
  };
}

function riveraAdvance(seconds) {
  rivera.elapsed += seconds * rivera.speed;
  const steps = Math.floor(rivera.elapsed + 1e-10);
  rivera.elapsed = Math.max(0, rivera.elapsed - steps);
  rivera.generation = Math.min(riveraLast, rivera.generation + steps);
  if (rivera.generation === riveraLast) rivera.playing = false;
}

function riveraColor(x, canvasWidth) {
  const clamp = value => Math.round(Math.max(0, Math.min(255, value)));
  const alpha = 155 + 100 * x / canvasWidth;
  const rgb = [.5 * alpha, 505 - .5 * x, 425 - .5 * x];
  // O alpha original, 10 × alpha, sempre satura em 255.
  return 'rgb(' + rgb.map(clamp).join(',') + ')';
}

function setup() {
  riveraMount();
  const canvas = createCanvas(...riveraSize());
  canvas.parent(riveraUi.plane);
  for (const main of document.querySelectorAll('body > main:empty')) main.remove();
  describe('Fractal H-I Rivera com sete células conservadas em cada subdivisão.');
  canvas.elt.tabIndex = 0;
  canvas.elt.setAttribute('aria-label', 'Plano do fractal. Use as setas para deslocar a imagem.');
  canvas.elt.addEventListener('keydown', event => {
    const shifts = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] };
    if (!shifts[event.key]) return;
    event.preventDefault();
    const [dx, dy] = shifts[event.key];
    rivera.dx += dx;
    rivera.dy += dy;
    redraw();
  });
  canvas.elt.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    canvas.elt.setPointerCapture(event.pointerId);
    rivera.drag = { id: event.pointerId, x: event.clientX - rivera.dx, y: event.clientY - rivera.dy };
  });
  canvas.elt.addEventListener('pointermove', event => {
    if (rivera.drag?.id !== event.pointerId) return;
    rivera.dx = event.clientX - rivera.drag.x;
    rivera.dy = event.clientY - rivera.drag.y;
    redraw();
  });
  canvas.elt.addEventListener('lostpointercapture', () => { rivera.drag = null; });
  riveraConnect();
  riveraUpdate();
  noLoop();
}

function riveraSize() {
  const w = Math.max(1, riveraUi.plane.clientWidth);
  return [w, Math.max(260, Math.round(w * .74))];
}

function windowResized() {
  if (!riveraUi.plane) return;
  resizeCanvas(...riveraSize(), true);
  riveraKey = '';
  redraw();
}

function draw() {
  if (rivera.playing) {
    const previous = rivera.generation;
    riveraAdvance(Math.min(deltaTime / 1000, .15));
    if (previous !== rivera.generation) riveraUpdate();
    if (!rivera.playing) noLoop();
  }
  const key = [width, height, rivera.generation, rivera.square, rivera.edges, rivera.zoom, rivera.dx, rivera.dy].join('|');
  if (key === riveraKey) return;
  riveraKey = key;
  riveraDraw();
}

function riveraDraw() {
  background(0);
  const rectW = width;
  const rectH = height;
  const baseW = rivera.square ? Math.min(rectW, rectH) : rectW;
  const baseH = rivera.square ? baseW : rectH;
  const w = baseW * rivera.zoom;
  const h = baseH * rivera.zoom;
  const left = (width - w) / 2 + rivera.dx;
  const top = (height - h) / 2 + rivera.dy;
  const grid = 3 ** rivera.generation;
  const colors = Array.from({ length: grid }, (_, i) => riveraColor(i / grid * baseW, width));
  const edges = rivera.edges && Math.min(w, h) / grid >= 3;
  const ctx = drawingContext;
  const visible = (x, y, s) => left + (x + s) * w >= 0 && left + x * w <= width
    && top + (y + s) * h >= 0 && top + y * h <= height;
  const outline = edges ? new Path2D() : null;
  riveraTiles(rivera.generation, (x, y, s) => {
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

function riveraSlider(id, label, min, max, step) {
  return `<div class="sc-slider"><label for="sc-${id}">${label}</label>
    <output id="sc-${id}Value" for="sc-${id}"></output>
    <input id="sc-${id}" type="range" min="${min}" max="${max}" step="${step}"></div>`;
}

function riveraMount() {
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
    <header><h1>H-I Rivera Fractal</h1><p>Acompanhe a subdivisão recursiva. Em cada malha 3 × 3, sete das nove células seguem para a próxima geração.</p></header>
    <div class="sc-layout">
      <section class="sc-card"><h2>Construção</h2><div id="sc-plane"></div>
        <p class="sc-note">Arraste a imagem ou use as setas com o plano em foco.</p>
      </section>
      <section class="sc-card"><h2>Controles</h2>
        ${riveraSlider('generation','Geração',0,riveraLast,1)}
        <div class="sc-row">
          <button id="sc-play" type="button" class="sc-play">Reproduzir</button>
          <button id="sc-start" type="button">Ir à geração 0</button>
          <button id="sc-step" type="button">Próxima geração</button>
        </div>
        ${riveraSlider('speed','Velocidade da animação',.05,1,.05)}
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
        <p>Divida cada célula em uma malha 3 × 3 e retire a célula central da primeira e da última linha. A geração <var>g</var> tem 7<sup><var>g</var></sup> células, que ocupam (7/9)<sup><var>g</var></sup> da área inicial.</p>
        <div id="sc-mascara" class="sc-mask" role="img" aria-label="Malha 3 por 3 com as duas células centrais das linhas superior e inferior removidas"></div>
        <p>A geração 0 é a região inicial preenchida. As gerações de 1 a 5 correspondem aos valores de 0 a 4 no controle original.</p>
        <p>Avance uma geração por vez e observe onde o padrão se repete. Compare o aumento da contagem com a redução da fração de área.</p>
        <p><a href="https://editor.p5js.org/ppbr/sketches/DEG4ROXSA" target="_blank" rel="noopener noreferrer">Abrir H-I_Rivera_0 no editor p5.js</a></p>
      </section>
    </div>`;
  for (const el of main.querySelectorAll('[id^="sc-"]')) riveraUi[el.id.slice(3)] = el;
}

function riveraUpdate() {
  const format = (value, decimals = 0) => value.toLocaleString('pt-BR', {
    minimumFractionDigits: decimals, maximumFractionDigits: decimals
  });
  const { cells, area, dimension } = riveraMetrics(rivera.generation);
  riveraUi.square.checked = rivera.square;
  riveraUi.edges.checked = rivera.edges;
  for (const [id, decimals, unit] of [['generation', 0, ''], ['speed', 2, '×']]) {
    const label = format(rivera[id], decimals) + unit;
    riveraUi[id].value = rivera[id];
    riveraUi[id + 'Value'].textContent = label;
    riveraUi[id].setAttribute('aria-valuetext', label);
  }
  riveraUi.cells.textContent = format(cells);
  riveraUi.area.textContent = format(100 * area, 2) + '%';
  riveraUi.dimension.textContent = format(dimension, 4);
  riveraUi.zoom.textContent = format(100 * rivera.zoom) + '%';
  riveraUi.play.textContent = rivera.playing ? 'Pausar' : 'Reproduzir';
  riveraUi.step.disabled = rivera.generation === riveraLast;

}

function riveraPause() {
  rivera.playing = false;
  noLoop();
}

function riveraChange(action) {
  action();
  riveraUpdate();
  redraw();
}

function riveraSetGeneration(generation) {
  riveraPause();
  rivera.generation = generation;
  rivera.elapsed = 0;
}

function riveraConnect() {
  riveraUi.download.href = riveraSource || 'sketch.js';
  riveraUi.mascara.replaceChildren(...Array.from({ length: 9 }, (_, cell) => {
    const tile = document.createElement('span');
    tile.className = riveraKeep(cell % 3, Math.floor(cell / 3)) ? 'sc-kept' : '';
    return tile;
  }));
  riveraUi.generation.oninput = () => riveraChange(() => riveraSetGeneration(riveraUi.generation.valueAsNumber));
  riveraUi.speed.oninput = () => riveraChange(() => { rivera.speed = riveraUi.speed.valueAsNumber; });
  riveraUi.play.onclick = () => riveraChange(() => {
    if (rivera.playing) {
      riveraPause();
      return;
    }
    if (rivera.generation === riveraLast) riveraSetGeneration(0);
    rivera.playing = true;
    loop();
  });
  riveraUi.start.onclick = () => riveraChange(() => riveraSetGeneration(0));
  riveraUi.step.onclick = () => riveraChange(() => riveraSetGeneration(Math.min(riveraLast, rivera.generation + 1)));
  riveraUi.square.onchange = () => riveraChange(() => { rivera.square = riveraUi.square.checked; });
  riveraUi.edges.onchange = () => riveraChange(() => { rivera.edges = riveraUi.edges.checked; });
  riveraUi.less.onclick = () => riveraChange(() => { rivera.zoom = Math.max(.4, rivera.zoom / 1.25); });
  riveraUi.more.onclick = () => riveraChange(() => { rivera.zoom = Math.min(8, rivera.zoom * 1.25); });
  riveraUi.center.onclick = () => riveraChange(() => Object.assign(rivera, { dx: 0, dy: 0, zoom: 1 }));
  riveraUi.reset.onclick = () => riveraChange(() => {
    riveraPause();
    Object.assign(rivera, riveraInitial, { elapsed: 0 });
  });
  riveraUi.png.onclick = () => saveCanvas('h-i-rivera-fractal', 'png');
}
