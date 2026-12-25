/*
 Anomalias orbitais — explorador didático
 Editor p5.js: cole este arquivo inteiro em sketch.js e execute.
 O p5.js deve estar no modo global. A página e os controles são criados aqui.
 Modelo: órbita elíptica kepleriana, unidades UA e anos.
*/
const AnomaliasApp = (() => {
  // 1. Constantes e estado
  const TAU = 2 * Math.PI, DEG = 180 / Math.PI, MU = 4 * Math.PI ** 2;
  const defaults = { a: 1, e: 0.65, m0: 0, omega: 0 };
  const model = { ...defaults };
  const view = { zoom: 1, panX: 0, panY: 0, helpers: true, circle: true, labels: true };
  const clock = { fraction: 0, speed: 0.5, playing: false, loop: true };
  const colors = { m: '#bd91ff', E: '#62b5ff', nu: '#ff866e', orbit: '#49d3b0', aux: '#8294a8', sun: '#ffca60' };
  const sourceURL = document.currentScript?.src || '';
  let canvas, host, root, observer, samples = [], checks = {}, current = null;
  let chartCanvases = [], lastStamp = null, orbitRect = null;
  const $ = id => document.getElementById('ao-' + id);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const rad = d => d / DEG;
  const fmt = (v, digits = 2) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const positiveAngle = x => ((x % TAU) + TAU) % TAU;

  // 2. Modelo. A bisseção usa a raiz única em [M-e, M+e].
  function constants() {
    const { a, e } = model;
    const n = Math.sqrt(MU / (a ** 3));
    return { a, e, b: a * Math.sqrt(1 - e * e), n, T: TAU / n,
      rp: a * (1 - e), ra: a * (1 + e), m0: rad(model.m0), w: rad(model.omega) };
  }
  function solveKepler(M, e) {
    if (e === 0) return M;
    let lo = M - e, hi = M + e;
    for (let i = 0; i < 54; i++) {
      const mid = (lo + hi) / 2;
      if (mid - e * Math.sin(mid) < M) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }
  function stateAt(f, c = constants()) {
    const M = c.m0 + TAU * f;
    const E = solveKepler(M, c.e);
    const x = c.a * (Math.cos(E) - c.e), y = c.b * Math.sin(E);
    const raw = Math.atan2(y, x);
    // Desenrola o ângulo para evitar saltos nos gráficos a cada volta.
    const nu = raw + TAU * Math.round((E - raw) / TAU);
    return { f, M, E, nu, x, y, r: c.a * (1 - c.e * Math.cos(E)),
      U: [c.a * (Math.cos(M) - c.e), c.a * Math.sin(M)],
      Q: [x, c.a * Math.sin(E)], P: [x, y] };
  }
  function rotate(x, y, w) {
    return [x * Math.cos(w) - y * Math.sin(w), x * Math.sin(w) + y * Math.cos(w)];
  }
  function rebuild() {
    const c = constants();
    samples = Array.from({ length: 801 }, (_, i) => stateAt(i / 800, c));
    let residual = 0, radiusError = 0;
    for (const s of samples) {
      residual = Math.max(residual, Math.abs(s.E - c.e * Math.sin(s.E) - s.M));
      radiusError = Math.max(radiusError, Math.abs(Math.hypot(s.x, s.y) - s.r));
    }
    const p = stateAt(0, c), q = stateAt(1, c);
    checks = { residual, radiusError, closure: Math.hypot(p.x - q.x, p.y - q.y) };
    updateResults(c);
  }

  // 3. Interface HTML acessível
  function installUI() {
    const style = document.createElement('style');
    style.textContent = `
      *{box-sizing:border-box}html,body{margin:0;min-height:100%;background:#080d13;color:#eef3fa;font-family:Inter,system-ui,-apple-system,sans-serif}
      body{color-scheme:dark}button,input,select{font:inherit}button,input[type=range],input[type=checkbox]{accent-color:#63baff}
      #ao-root{max-width:1560px;margin:auto;padding:clamp(14px,2.6vw,40px)}
      .ao-eyebrow{font-size:12px;text-transform:uppercase;letter-spacing:.16em;color:#78bdff;font-weight:700}
      #ao-root h1{font-size:clamp(30px,4vw,54px);font-weight:600;letter-spacing:-.045em;line-height:1.1;margin:8px 0}
      #ao-root h2{font-size:20px;font-weight:600;margin:0 0 12px;letter-spacing:-.02em}
      #ao-root h3{font-size:16px;font-weight:600;margin:0 0 8px}
      #ao-root p{line-height:1.55;color:#afbecd;margin:6px 0 14px}
      .ao-grid{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:16px;align-items:stretch;margin-top:22px}
      .ao-card{background:#101923;border:1px solid #273747;border-radius:16px;overflow:hidden;min-width:0}
      .ao-visual{display:flex;flex-direction:column;min-width:0}
      .ao-cardhead{padding:17px 19px 9px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
      .ao-cardhead h2{margin:0}.ao-tag{color:#9fb5ca;font-size:13px}
      #ao-orbit{height:clamp(340px,38vw,530px);width:100%;position:relative;touch-action:none;cursor:grab;overflow:hidden;flex:1;min-height:340px}
      #ao-orbit canvas{display:block;max-width:100%}
      .ao-legend{display:flex;gap:13px;flex-wrap:wrap;padding:12px 18px;color:#c0cfdd;font-size:13px;border-top:1px solid #273747}
      .ao-dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:5px;vertical-align:baseline;background:var(--dot)}
      .ao-controls{padding:18px}.ao-controls h2{margin-bottom:14px}
      .ao-field{margin:0 0 15px}.ao-field label{display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:14px;color:#d5e1ec}
      .ao-field output{font-variant-numeric:tabular-nums;color:#8dc8ff;font-weight:600;white-space:nowrap}
      .ao-field input[type=range]{width:100%;margin:9px 0 0;cursor:pointer}
      .ao-buttons{display:flex;gap:8px;flex-wrap:wrap;margin:9px 0 14px}
      #ao-root button{border:1px solid #35495d;background:#192838;color:#eaf3fc;border-radius:9px;padding:9px 12px;font-size:14px;cursor:pointer}
      #ao-root button:hover{background:#25394c}#ao-root button:focus-visible,#ao-root input:focus-visible{outline:2px solid #90caff;outline-offset:3px}
      #ao-root button.ao-primary{background:#82c5ff;color:#092038;border-color:#82c5ff;font-weight:650}
      .ao-checks{display:flex;flex-wrap:wrap;gap:9px 15px;font-size:14px;color:#c4d3e1}
      .ao-checks label{display:flex;align-items:center;gap:5px}
      .ao-divider{border:0;border-top:1px solid #273747;margin:16px 0}
      .ao-charts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:16px}
      .ao-chart{padding:15px 13px 7px}.ao-chart canvas{width:100%;height:210px;display:block}
      .ao-chart-legend{display:flex;gap:10px;flex-wrap:wrap;font-size:12px;color:#bfcede;min-height:20px}
      .ao-info{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:16px}
      .ao-info section{padding:19px}.ao-values{display:grid;grid-template-columns:1fr 1fr;gap:10px}
      .ao-value{background:#162330;border-radius:10px;padding:10px 12px;color:#a9bacb;font-size:13px}
      .ao-value strong{display:block;font-size:17px;color:#f1f6fb;font-weight:600;font-variant-numeric:tabular-nums;margin-top:3px}
      .ao-formula{color:#dbe9f7!important;font-family:Georgia,serif;font-size:18px}
      .ao-small{font-size:13px;color:#9aafc2}.ao-section-title{margin-top:22px!important;margin-bottom:8px!important}
      #ao-root ul{color:#b7c7d6;padding-left:21px;line-height:1.65}
      @media(max-width:900px){.ao-grid{grid-template-columns:minmax(0,1fr) 260px}.ao-charts{grid-template-columns:1fr}.ao-chart canvas{height:230px}}
      @media(max-width:690px){.ao-grid,.ao-info{grid-template-columns:1fr}.ao-controls{padding:16px}#ao-orbit{height:350px;flex:none}.ao-cardhead{padding:14px}.ao-legend{padding:10px 14px}}
    `;
    document.head.appendChild(style);
    root = document.createElement('main'); root.id = 'ao-root';
    root.innerHTML = `
      <header><div class="ao-eyebrow">Física · Mecânica celeste</div>
      <h1>Anomalias orbitais</h1>
      <p>Explore como o relógio orbital, o círculo auxiliar e a posição real descrevem uma mesma órbita elíptica.</p></header>
      <div class="ao-grid">
        <section class="ao-card ao-visual" aria-label="Construção geométrica da órbita">
          <div class="ao-cardhead"><h2>Órbita e círculo auxiliar</h2><span class="ao-tag" id="ao-timeTag"></span></div>
          <div id="ao-orbit" aria-label="Animação da elipse, do foco e dos pontos auxiliares"></div>
          <div class="ao-legend">
            <span><i class="ao-dot" style="--dot:#bd91ff"></i>U · média M</span>
            <span><i class="ao-dot" style="--dot:#62b5ff"></i>Q · excêntrica E</span>
            <span><i class="ao-dot" style="--dot:#ff866e"></i>P · verdadeira ν</span>
            <span><i class="ao-dot" style="--dot:#49d3b0"></i>Elipse</span>
          </div>
        </section>
        <aside class="ao-card ao-controls" aria-label="Controles">
          <h2>Controles</h2>
          ${field('a','Semieixo maior a','UA',0.5,5,0.1)}
          ${field('e','Excentricidade e','',0,0.95,0.01)}
          ${field('m0','Anomalia média inicial M₀','°',0,360,5)}
          ${field('omega','Orientação ω','°',0,360,5)}
          <hr class="ao-divider">
          ${field('time','Fração do período','%',0,100,0.1)}
          ${field('speed','Velocidade','×',0.05,1,0.05)}
          <div class="ao-buttons"><button class="ao-primary" id="ao-play">Reproduzir</button><button id="ao-pause">Pausar</button><button id="ao-restart">Reiniciar</button></div>
          <div class="ao-checks"><label><input type="checkbox" id="ao-loop" checked> Repetir volta</label></div>
          <hr class="ao-divider">
          ${field('zoom','Zoom','×',0.5,2,0.05)}
          <div class="ao-buttons"><button id="ao-center">Centralizar</button><button id="ao-reset">Restaurar</button></div>
          <div class="ao-checks">
            <label><input type="checkbox" id="ao-helpers" checked> Vetores e arcos</label>
            <label><input type="checkbox" id="ao-circle" checked> Círculo</label>
            <label><input type="checkbox" id="ao-labels" checked> Rótulos</label>
          </div>
        </aside>
      </div>
      <h2 class="ao-section-title">Gráficos sincronizados</h2>
      <div class="ao-charts">
        <section class="ao-card ao-chart"><h3>Anomalias orbitais</h3><div class="ao-chart-legend"><span style="color:#bd91ff">M</span><span style="color:#62b5ff">E</span><span style="color:#ff866e">ν</span></div><canvas id="ao-chart0" aria-label="Anomalias em graus por fração do período"></canvas></section>
        <section class="ao-card ao-chart"><h3>Diferenças angulares</h3><div class="ao-chart-legend"><span style="color:#62b5ff">E − M</span><span style="color:#ff866e">ν − M</span></div><canvas id="ao-chart1" aria-label="Diferenças entre anomalias em graus"></canvas></section>
        <section class="ao-card ao-chart"><h3>Distância ao Sol</h3><div class="ao-chart-legend"><span style="color:#49d3b0">r (UA)</span></div><canvas id="ao-chart2" aria-label="Distância radial em unidades astronômicas"></canvas></section>
      </div>
      <div class="ao-info">
        <section class="ao-card"><h2>Resultados</h2><div id="ao-values" class="ao-values"></div></section>
        <section class="ao-card"><h2>Da posição no tempo à elipse</h2>
          <p class="ao-formula">M = M₀ + nt<br>E − e sen E = M<br>r = a(1 − e cos E)</p>
          <p>M cresce uniformemente. E localiza Q no círculo auxiliar e ν é o ângulo do vetor SP em relação ao periélio. A orientação ω gira toda a construção.</p>
          <p class="ao-small" id="ao-validation"></p>
        </section>
        <section class="ao-card"><h2>Como explorar</h2>
          <ul><li>Arraste a animação para deslocar a vista. O zoom altera apenas o desenho.</li>
          <li>Use e = 0 e observe a coincidência das três anomalias.</li>
          <li>Aumente e e compare as diferenças perto do periélio e do afélio.</li>
          <li>Altere ω. Quais resultados permanecem iguais?</li></ul>
        </section>
        <section class="ao-card"><h2>Arquivos e imagem</h2>
          <p>O sketch contém o modelo, os controles e os gráficos.</p>
          <div class="ao-buttons"><button id="ao-download">Baixar sketch.js completo</button><button id="ao-png">Exportar órbita PNG</button></div>
          <div class="ao-small" role="status" id="ao-status"></div>
        </section>
      </div>`;
    document.body.appendChild(root);
  }
  function field(id, label, unit, min, max, step) {
    return `<div class="ao-field"><label for="ao-${id}">${label}<output id="ao-${id}Out"></output></label>
      <input type="range" id="ao-${id}" min="${min}" max="${max}" step="${step}" aria-label="${label}${unit ? ' em ' + unit : ''}"></div>`;
  }
  const units = { a: ' UA', e: '', m0: '°', omega: '°', time: '%', speed: '×', zoom: '×' };
  function syncControls() {
    for (const [id, value] of Object.entries({ ...model, time: clock.fraction * 100, speed: clock.speed, zoom: view.zoom })) {
      $(id).value = value;
      $(id + 'Out').textContent = fmt(value, id === 'time' ? 1 : id === 'm0' || id === 'omega' ? 0 : 2) + units[id];
    }
    $('loop').checked = clock.loop;
    for (const key of ['helpers', 'circle', 'labels']) $(key).checked = view[key];
    $('play').textContent = clock.playing ? 'Reproduzindo' : 'Reproduzir';
  }
  function bindUI() {
    for (const key of ['a', 'e', 'm0', 'omega', 'time', 'speed', 'zoom']) {
      $(key).addEventListener('input', ev => {
        const el = ev.currentTarget, val = Number(el.value);
        if (!Number.isFinite(val)) return;
        const v = clamp(val, Number(el.min), Number(el.max));
        if (key in model) { model[key] = v; rebuild(); }
        else if (key === 'time') { clock.fraction = v / 100; clock.playing = false; }
        else if (key === 'speed') clock.speed = v;
        else view.zoom = v;
        syncControls();
      });
    }
    $('play').onclick = () => { if (clock.fraction >= 1) clock.fraction = 0; clock.playing = true; lastStamp = null; syncControls(); };
    $('pause').onclick = () => { clock.playing = false; lastStamp = null; syncControls(); };
    $('restart').onclick = () => { clock.fraction = 0; clock.playing = false; lastStamp = null; syncControls(); };
    $('loop').onchange = ev => { clock.loop = ev.target.checked; };
    for (const k of ['helpers', 'circle', 'labels']) $(k).onchange = ev => { view[k] = ev.target.checked; };
    $('center').onclick = () => { view.panX = view.panY = 0; };
    $('reset').onclick = () => {
      Object.assign(model, defaults);
      Object.assign(view, { zoom: 1, panX: 0, panY: 0, helpers: true, circle: true, labels: true });
      Object.assign(clock, { fraction: 0, speed: 0.5, playing: false, loop: true });
      lastStamp = null; rebuild(); syncControls();
    };
    let drag = null;
    host.addEventListener('pointerdown', ev => {
      if (ev.button !== 0) return;
      drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY };
      host.setPointerCapture(ev.pointerId); host.style.cursor = 'grabbing';
    });
    host.addEventListener('pointermove', ev => {
      if (!drag || drag.id !== ev.pointerId) return;
      const unit = orbitRect?.scale || 1;
      view.panX += (ev.clientX - drag.x) / unit;
      view.panY -= (ev.clientY - drag.y) / unit;
      drag.x = ev.clientX; drag.y = ev.clientY;
    });
    const endDrag = () => { drag = null; host.style.cursor = 'grab'; };
    host.addEventListener('pointerup', endDrag); host.addEventListener('pointercancel', endDrag);
    $('png').onclick = () => saveCanvas(canvas, 'anomalias-orbitais', 'png');
    $('download').onclick = downloadSketch;
  }
  async function downloadSketch() {
    const status = $('status');
    try {
      const url = sourceURL && /sketch\.js(?:[?#]|$)/.test(sourceURL) ? sourceURL : new URL('./sketch.js', location.href).href;
      const response = await fetch(url);
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const content = await response.text();
      if (!content.includes('const AnomaliasApp')) throw new Error('Fonte indisponível');
      const obj = URL.createObjectURL(new Blob([content], { type: 'text/javascript;charset=utf-8' }));
      const link = document.createElement('a'); link.href = obj; link.download = 'sketch.js';
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(obj), 1000);
      status.textContent = 'Download do sketch iniciado.';
    } catch (_) { status.textContent = 'Fonte indisponível neste ambiente. No editor p5.js, use Arquivo → Baixar.'; }
  }
  function updateResults(c) {
    const entries = [['Semieixo b', fmt(c.b, 4) + ' UA'], ['Periélio', fmt(c.rp, 4) + ' UA'],
      ['Afélio', fmt(c.ra, 4) + ' UA'], ['Período T', fmt(c.T, 4) + ' anos'],
      ['Movimento médio n', fmt(c.n, 4) + ' rad/ano'], ['Distância CS', fmt(c.a * c.e, 4) + ' UA']];
    $('values').innerHTML = entries.map(([label, val]) => `<div class="ao-value">${label}<strong>${val}</strong></div>`).join('');
    $('validation').textContent = 'Verificações numéricas · resíduo de Kepler ' + checks.residual.toExponential(1) +
      ' rad · erro radial ' + checks.radiusError.toExponential(1) + ' UA · fechamento ' + checks.closure.toExponential(1) + ' UA.';
  }

  // 4. Transformação da construção para a tela
  function projection(c, width, height) {
    const scale = Math.min(width, height) * 0.405 / c.a * view.zoom;
    const center = rotate(-c.a * c.e, 0, c.w);
    return { scale, map(x, y) {
      const [rx, ry] = rotate(x, y, c.w);
      return [width / 2 + (rx - center[0] - view.panX) * scale,
        height / 2 - (ry - center[1] - view.panY) * scale];
    } };
  }
  function path(ctx, points, color, width = 1.5, dash = []) {
    if (!points.length) return;
    ctx.beginPath(); ctx.setLineDash(dash); ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
    ctx.stroke(); ctx.setLineDash([]);
  }
  function dot(ctx, p, color, radius = 5) {
    ctx.beginPath(); ctx.arc(p[0], p[1], radius, 0, TAU); ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = '#101923'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  function label(ctx, p, text, color, dx = 9, dy = -10) {
    ctx.font = '600 13px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const x = p[0] + dx, y = p[1] + dy, w = ctx.measureText(text).width;
    ctx.fillStyle = '#101923'; ctx.fillRect(x - 3, y - 9, w + 6, 18);
    ctx.fillStyle = color; ctx.fillText(text, x, y);
  }

  // 5. Camadas da órbita
  function drawOrbit(ctx, width, height, c, s) {
    ctx.fillStyle = '#0c141d'; ctx.fillRect(0, 0, width, height);
    const tr = projection(c, width, height), map = tr.map;
    orbitRect = tr;
    const line = (arr, col, lw, dash) => path(ctx, arr.map(p => map(...p)), col, lw, dash);
    const ellipse = [], circle = [];
    for (let i = 0; i <= 360; i++) {
      const u = TAU * i / 360, x = c.a * (Math.cos(u) - c.e);
      ellipse.push([x, c.b * Math.sin(u)]);
      circle.push([x, c.a * Math.sin(u)]);
    }
    line([[-c.ra * 1.12, 0], [c.rp * 1.12, 0]], '#45576a', 1, [4, 5]);
    if (view.circle) line(circle, colors.aux, 1.3, [5, 5]);
    line(ellipse, colors.orbit, 2.6);
    const C = map(-c.a * c.e, 0), S = map(0, 0);
    if (view.helpers) {
      line([[s.x, 0], s.Q], colors.aux, 1.2, [3, 4]);
      const pts = [s.U, s.Q, s.P], ang = [s.M, s.E, s.nu], cols = [colors.m, colors.E, colors.nu];
      for (let j = 0; j < 3; j++) {
        const origin = j < 2 ? -c.a * c.e : 0;
        line([[origin, 0], pts[j]], cols[j], 1.5);
        const arc = [], delta = positiveAngle(ang[j]), rho = c.a * [0.16, 0.29, 0.23][j];
        for (let k = 0; k <= 90; k++) {
          const t = delta * k / 90;
          arc.push([origin + rho * Math.cos(t), rho * Math.sin(t)]);
        }
        line(arc, cols[j], 2);
      }
    }
    dot(ctx, C, colors.aux, 4); dot(ctx, S, colors.sun, 9);
    if (view.helpers) { dot(ctx, map(...s.U), colors.m, 6); dot(ctx, map(...s.Q), colors.E, 6); }
    dot(ctx, map(...s.P), colors.nu, 7);
    if (view.labels) {
      label(ctx, C, 'C', colors.aux, -18, 15); label(ctx, S, 'S', colors.sun, 12, 14);
      if (view.helpers) {
        label(ctx, map(...s.U), 'U', colors.m, 9, -16);
        label(ctx, map(...s.Q), 'Q', colors.E, -22, -15);
      }
      label(ctx, map(...s.P), 'P', colors.nu, 9, 15);
      label(ctx, map(c.rp, 0), 'Periélio', '#c0cfdd', 4, 19);
      label(ctx, map(-c.ra, 0), 'Afélio', '#c0cfdd', -13, 19);
    }
    ctx.font = '13px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillStyle = '#aabed0'; ctx.fillText('M ' + fmt(s.M * DEG, 1) + '°   E ' + fmt(s.E * DEG, 1) + '°   ν ' + fmt(s.nu * DEG, 1) + '°', 16, 12);
    ctx.fillText('r = ' + fmt(s.r, 3) + ' UA', 16, 31);
  }

  // 6. Gráficos. Cada tela usa sua própria escala e o mesmo cursor temporal.
  function drawChart(index, s) {
    const el = chartCanvases[index], rect = el.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width)), h = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) {
      el.width = Math.round(w * dpr); el.height = Math.round(h * dpr);
    }
    const ctx = el.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    const series = index === 0 ? [['M', colors.m], ['E', colors.E], ['nu', colors.nu]] :
      index === 1 ? [['EM', colors.E], ['nuM', colors.nu]] : [['r', colors.orbit]];
    const val = (p, key) => key === 'EM' ? (p.E - p.M) * DEG : key === 'nuM' ? (p.nu - p.M) * DEG :
      key === 'r' ? p.r : p[key] * DEG;
    let low = Infinity, high = -Infinity;
    for (const p of samples) for (const [key] of series) { const v = val(p, key); low = Math.min(low, v); high = Math.max(high, v); }
    const pad = Math.max((high - low) * 0.06, index === 2 ? 0.025 : 3);
    low -= pad; high += pad;
    const L = 50, R = w - 12, top = 12, B = h - 35;
    if (R <= L || B <= top) return;
    const X = f => L + f * (R - L), Y = v => B - (v - low) / (high - low) * (B - top);
    ctx.font = '11px system-ui, sans-serif'; ctx.lineWidth = 1; ctx.textBaseline = 'middle';
    for (let i = 0; i <= 4; i++) {
      const v = low + (high - low) * i / 4, y = Y(v);
      path(ctx, [[L, y], [R, y]], '#293847', 1);
      ctx.fillStyle = '#a9bbcb'; ctx.textAlign = 'right'; ctx.fillText(fmt(v, index === 2 ? 2 : 0), L - 5, y);
      const f = i / 4, x = X(f);
      path(ctx, [[x, top], [x, B]], '#293847', 1);
      ctx.textAlign = 'center'; ctx.fillText(fmt(f, 2), x, B + 13);
    }
    ctx.fillStyle = '#a9bbcb'; ctx.textAlign = 'center'; ctx.fillText('t / T', (L + R) / 2, h - 6);
    ctx.save(); ctx.beginPath(); ctx.rect(L, top, R - L, B - top); ctx.clip();
    for (const [key, color] of series) path(ctx, samples.map(p => [X(p.f), Y(val(p, key))]), color, 2);
    path(ctx, [[X(s.f), top], [X(s.f), B]], '#e0e9f3', 1, [3, 3]);
    for (const [key, color] of series) dot(ctx, [X(s.f), Y(val(s, key))], color, 4);
    ctx.restore();
  }

  // 7. Animação e ciclo p5.js
  function setupApp() {
    installUI(); host = $('orbit');
    pixelDensity(1);
    canvas = createCanvas(Math.max(1, host.clientWidth), Math.max(1, host.clientHeight));
    canvas.parent(host);
    chartCanvases = [0, 1, 2].map(i => $('chart' + i));
    rebuild(); bindUI(); syncControls();
    observer = new ResizeObserver(() => {
      const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
      if (width !== w || height !== h) resizeCanvas(w, h, true);
    });
    observer.observe(host);
  }
  function drawApp() {
    if (!host || !samples.length) return;
    const now = performance.now();
    if (clock.playing && lastStamp !== null) {
      // Uma volta ocupa 12 s na tela a 1×. O tempo físico é fT.
      clock.fraction += Math.min(0.1, (now - lastStamp) / 1000) * clock.speed / 12;
      if (clock.fraction >= 1) {
        if (clock.loop) clock.fraction %= 1;
        else { clock.fraction = 1; clock.playing = false; syncControls(); }
      }
    }
    lastStamp = now;
    const c = constants(); current = stateAt(clock.fraction, c);
    drawOrbit(drawingContext, width, height, c, current);
    for (let i = 0; i < 3; i++) drawChart(i, current);
    $('timeTag').textContent = 't = ' + fmt(clock.fraction * c.T, 3) + ' anos';
    if (clock.playing) {
      $('time').value = clock.fraction * 100;
      $('timeOut').textContent = fmt(clock.fraction * 100, 1) + '%';
    }
  }
  return { setup: setupApp, draw: drawApp };
})();

function setup() { AnomaliasApp.setup(); }
function draw() { AnomaliasApp.draw(); }
