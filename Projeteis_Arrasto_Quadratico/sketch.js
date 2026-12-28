/*
  Projéteis — Arrasto quadrático
  Cole todo este arquivo em sketch.js no editor p5.js (modo global).
  A interface HTML e os gráficos são criados pelo próprio sketch.
*/
const ProjetilQuadratico = (() => {
  // 1. Constantes e estado
  const G = 9.8;
  const DEFAULT = { m: 17.6, b: 0.1, v0: 5, angle: 45, speed: 0.6 };
  const p = { ...DEFAULT };
  const view = { zoom: 1, dx: 0, dy: 0 };
  const clock = { t: 0, playing: false };
  const C = {
    bg: '#090f16', panel: '#101b25', grid: '#263746',
    text: '#edf4fc', muted: '#a7bacc', drag: '#62b6ff',
    vacuum: '#ffb867', accent: '#4bd5b1'
  };
  let host, renderer, root, chartEls, observer;
  let models, bounds, lastStamp = null, drag = null;
  const el = id => document.getElementById('pl-' + id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fmt = (v, n = 2) => Number(v).toLocaleString('pt-BR', {
    minimumFractionDigits: n, maximumFractionDigits: n
  });

  // 2. Modelo físico
  // Estado [x, y, vx, vy]. A força de arrasto é -B |v| v.
  // B em kg/m. RK4 com passo de 0,005 s e interpolação no impacto.
  function makeModel(b, v0 = p.v0, angle = p.angle) {
    const theta = angle * Math.PI / 180;
    const ux = v0 * Math.cos(theta), uy = v0 * Math.sin(theta);
    const dt = 0.005;
    function derivative(s) {
      const speed = Math.hypot(s[2], s[3]), k = b / p.m;
      return [s[2], s[3], -k * speed * s[2], -G - k * speed * s[3]];
    }
    function add(s, d, h) { return s.map((v, i) => v + h*d[i]); }
    function step(s, h) {
      const a = derivative(s), c = derivative(add(s, a, h/2));
      const d = derivative(add(s, c, h/2)), e = derivative(add(s, d, h));
      return s.map((v, i) => v + h*(a[i]+2*c[i]+2*d[i]+e[i])/6);
    }
    const points = [{ t: 0, x: 0, y: 0, vx: ux, vy: uy }];
    if (b === 0) {
      const T = 2*uy/G;
      for (let i = 1; i <= 240; i++) {
        const t = T*i/240;
        points.push({ t, x: ux*t, y: Math.max(0, uy*t-G*t*t/2), vx: ux, vy: uy-G*t });
      }
    } else {
      let s = [0, 0, ux, uy];
      for (let i = 0; i < 2000; i++) {
        const next = step(s, dt), t = (i+1)*dt;
        if (!next.every(Number.isFinite)) break;
        if (next[1] <= 0) {
          const f = s[1] / (s[1]-next[1]);
          const hit = s.map((v, j) => v + f*(next[j]-v));
          points.push({ t: i*dt+f*dt, x: hit[0], y: 0, vx: hit[2], vy: hit[3] });
          break;
        }
        points.push({ t, x: next[0], y: next[1], vx: next[2], vy: next[3] });
        s = next;
      }
    }
    const last = points[points.length-1];
    function state(t) {
      if (t <= 0) return { ...points[0] };
      if (t >= last.t) return { ...last };
      let lo = 0, hi = points.length-1;
      while (hi-lo > 1) {
        const mid = (lo+hi)>>1;
        if (points[mid].t < t) lo = mid; else hi = mid;
      }
      const a = points[lo], c = points[hi], f = (t-a.t)/(c.t-a.t);
      return { t, x: a.x+f*(c.x-a.x), y: Math.max(0,a.y+f*(c.y-a.y)),
        vx: a.vx+f*(c.vx-a.vx), vy: a.vy+f*(c.vy-a.vy) };
    }
    return { b, state, T: last.t, R: last.x,
      H: Math.max(...points.map(s => s.y)), points };
  }

  function rebuild() {
    models = [makeModel(p.b), makeModel(0)];
    bounds = {
      T: models[0].T,
      R: Math.max(...models.map(q => q.R)),
      H: Math.max(...models.map(q => q.H))
    };
    clock.t = 0;
    clock.playing = false;
    lastStamp = null;
    updateInfo();
  }

  function atTime(model, t) {
    const s = model.state(clamp(t, 0, model.T));
    if (t >= model.T) s.y = 0;
    return s;
  }

  // 3. Interface e estilos
  function field(id, label, min, max, step, unit) {
    return '<div class="pl-field"><label for="pl-' + id + '">' + label +
      '<output id="pl-' + id + '-out"></output></label>' +
      '<input type="range" id="pl-' + id + '" min="' + min + '" max="' + max +
      '" step="' + step + '" aria-label="' + label + '"></div>';
  }
  function installUI() {
    const style = document.createElement('style');
    style.textContent = [
      '*{box-sizing:border-box}html,body{margin:0;background:#090f16;color:#edf4fc}',
      'body{font-family:system-ui,-apple-system,sans-serif;color-scheme:dark}',
      '#pl-root{max-width:1500px;margin:auto;padding:clamp(14px,2.5vw,36px)}',
      '#pl-root h1{font-size:clamp(30px,4vw,50px);letter-spacing:-.04em;margin:6px 0}',
      '#pl-root h2{font-size:21px;margin:0 0 12px}#pl-root h3{font-size:16px;margin:0 0 8px}',
      '#pl-root p,#pl-root li{color:#b5c6d6;line-height:1.55}',
      '.pl-eyebrow{color:#62b6ff;text-transform:uppercase;letter-spacing:.15em;font-size:12px;font-weight:700}',
      '.pl-layout{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:16px;margin-top:20px}',
      '.pl-card{background:#101b25;border:1px solid #293b4b;border-radius:14px;min-width:0;overflow:hidden}',
      '.pl-pad{padding:18px}.pl-visual{display:grid;grid-template-rows:minmax(0,1fr) minmax(0,1fr);height:clamp(560px,76vh,820px);align-self:start}',
      '.pl-scene-pane{display:flex;flex-direction:column;min-height:0}',
      '.pl-head{padding:16px 18px 0}.pl-head h2{margin-bottom:5px}',
      '#pl-scene{width:100%;flex:1;min-height:0;position:relative;touch-action:none;cursor:grab}',
      '#pl-scene canvas{display:block;max-width:100%}',
      '.pl-legend{padding:12px 18px;border-top:1px solid #293b4b;display:flex;gap:16px;flex-wrap:wrap;font-size:14px}',
      '.pl-dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px}',
      '.pl-field{margin:0 0 14px}.pl-field label{display:flex;justify-content:space-between;gap:8px;font-size:14px;color:#d1dfec}',
      '.pl-field output{color:#83c6ff;font-weight:600;white-space:nowrap;font-variant-numeric:tabular-nums}',
      '#pl-root input[type=range]{width:100%;accent-color:#62b6ff;margin:9px 0 0}',
      '.pl-actions{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}',
      '#pl-root button,#pl-root select{font:inherit;font-size:14px;color:#edf4fc;background:#1b2b39;border:1px solid #395064;border-radius:8px;padding:8px 11px;cursor:pointer}',
      '#pl-root button:hover{background:#293e51}#pl-root button:focus-visible,#pl-root input:focus-visible,#pl-root select:focus-visible{outline:2px solid #83c6ff;outline-offset:3px}',
      '#pl-root .pl-primary{background:#62b6ff;color:#082039;font-weight:650}',
      '.pl-rule{border:0;border-top:1px solid #293b4b;margin:15px 0}',
      '.pl-charts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;padding:12px;min-height:0;border-top:1px solid #293b4b}',
      '.pl-chart{padding:12px 10px 8px;display:flex;flex-direction:column;min-height:0}',
      '.pl-chart canvas{display:block;width:100%;height:0;flex:1;min-height:0}',
      '.pl-key{font-size:12px;color:#b5c6d6;margin-bottom:5px}',
      '.pl-info{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:16px}',
      '.pl-values{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}',
      '.pl-value{background:#182633;border-radius:9px;padding:10px;font-size:13px;color:#a7bacc}',
      '.pl-value strong{display:block;color:#edf4fc;font-size:16px;margin-top:3px;font-variant-numeric:tabular-nums}',
      '.pl-muted{font-size:13px;color:#a7bacc}.pl-formula{font-family:Georgia,serif;font-size:19px}',
      '@media(max-width:950px){.pl-layout{grid-template-columns:minmax(0,1fr) 260px}.pl-key{font-size:11px}}',
      '@media(max-width:680px){.pl-layout,.pl-info{grid-template-columns:1fr}.pl-visual{height:clamp(500px,75vh,720px)}.pl-pad{padding:14px}.pl-charts{padding:8px;gap:8px}.pl-chart{padding:8px 5px}.pl-chart h3{font-size:14px}}'
    ].join('');
    document.head.appendChild(style);
    root = document.createElement('main');
    root.id = 'pl-root';
    root.innerHTML = [
      '<header><div class="pl-eyebrow">Física · Cinemática</div>',
      '<h1>Projéteis — Arrasto quadrático</h1>',
      '<p>Compare o lançamento oblíquo com resistência proporcional ao quadrado da rapidez e o movimento sem arrasto.</p></header>',
      '<div class="pl-layout"><section class="pl-card pl-visual">',
      '<div class="pl-scene-pane"><div class="pl-head"><h2>Trajetória no plano y(x)</h2><div class="pl-muted" id="pl-time-tag"></div></div>',
      '<div id="pl-scene" aria-label="Animação dos dois projéteis"></div>',
      '<div class="pl-legend"><span><i class="pl-dot" style="background:#62b6ff"></i>Arrasto quadrático</span>',
      '<span><i class="pl-dot" style="background:#ffb867"></i>Sem arrasto</span></div></div>',
      '<div class="pl-charts">',
      '<section class="pl-card pl-chart"><h3>Posição horizontal x(t)</h3><div class="pl-key">Azul · arrasto / Laranja · sem arrasto</div><canvas id="pl-chart0" aria-label="Posição horizontal no tempo"></canvas></section>',
      '<section class="pl-card pl-chart"><h3>Posição vertical y(t)</h3><div class="pl-key">Azul · arrasto / Laranja · sem arrasto</div><canvas id="pl-chart1" aria-label="Posição vertical no tempo"></canvas></section></div></section>',
      '<aside class="pl-card pl-pad"><h2>Controles</h2>',
      field('v0', 'Rapidez inicial', 5, 50, 5, 'm/s'),
      field('angle', 'Ângulo inicial', 40, 50, 1, '°'),
      field('b', 'Arrasto B', 0.01, 0.25, 0.01, 'kg/m'),
      '<hr class="pl-rule">',
      field('speed', 'Reprodução', 0.2, 1, 0.2, '×'),
      '<div class="pl-actions"><button class="pl-primary" id="pl-play">Reproduzir</button>',
      '<button id="pl-pause">Pausar</button><button id="pl-restart">Reiniciar</button></div>',
      field('time', 'Fração do voo', 0, 100, 0.1, '%'),
      '<hr class="pl-rule">', field('zoom', 'Zoom', 0.5, 2, 0.05, '×'),
      '<div class="pl-actions"><button id="pl-center">Centralizar</button>',
      '<button id="pl-reset">Restaurar</button><button id="pl-png">Exportar PNG</button></div>',
      '<div class="pl-actions"><button id="pl-download">Baixar sketch.js completo</button></div><p id="pl-status" class="pl-muted" role="status"></p>',
      '<p class="pl-muted">Arraste a cena para deslocar a vista. O zoom não altera os cálculos.</p></aside></div>',
      '<div class="pl-info"><section class="pl-card pl-pad"><h2>Resultados</h2><div id="pl-results" class="pl-values"></div></section>',
      '<section class="pl-card pl-pad"><h2>Modelo físico</h2>',
      '<p class="pl-formula">F<sub>d</sub> = −B |v| v<br>v̇<sub>x</sub> = −(B/m)|v|v<sub>x</sub><br>v̇<sub>y</sub> = −g − (B/m)|v|v<sub>y</sub></p>',
      '<p>O ar está em repouso, m = 17,6 kg e g = 9,8 m/s². Para B > 0 usamos RK4 com passo de 0,005 s e interpolação no impacto.</p>',
      '<p class="pl-muted">A reprodução termina no impacto do projétil com arrasto.</p></section>',
      '<section class="pl-card pl-pad"><h2>Instante atual</h2><div id="pl-live" class="pl-values"></div></section>',
      '<section class="pl-card pl-pad"><h2>Propostas de exploração</h2><ul>',
      '<li>Faça B = 0. As duas trajetórias coincidem?</li>',
      '<li>Aumente B e observe o alcance e a altura máxima.</li>',
      '<li>Compare 40° e 50°. Os alcances continuam iguais?</li>',
      '<li>Compare os tempos de voo com e sem resistência.</li></ul></section></div>',
    ].join('');
    document.body.appendChild(root);
    host = el('scene');
    chartEls = [0, 1].map(i => el('chart' + i));
  }

  // 4. Transformação de coordenadas e desenho
  function sceneTransform(w, h) {
    // Escala geométrica comum aos dois eixos.
    const scale = Math.min((w - 72) / Math.max(bounds.R, 1),
      (h - 82) / Math.max(bounds.H, 1)) * view.zoom * 0.92;
    const s = Math.max(0.01, scale);
    return { scale: s, X: x => 42 + x*s + view.dx,
      Y: y => h - 36 - y*s + view.dy };
  }
  function line(ctx, pts, color, width = 1, dash = []) {
    if (!pts.length) return;
    ctx.beginPath(); ctx.setLineDash(dash);
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke(); ctx.setLineDash([]);
  }
  function dot(ctx, x, y, color, r = 5) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, 2*Math.PI);
    ctx.fillStyle = color; ctx.fill();
  }
  function tickStep(span) {
    const raw = Math.max(span, 1e-9) / 5;
    const pow = Math.pow(10, Math.floor(Math.log10(raw)));
    const q = raw / pow;
    return (q <= 1 ? 1 : q <= 2 ? 2 : q <= 5 ? 5 : 10) * pow;
  }
  function drawScene(ctx, w, h) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h);
    const tr = sceneTransform(w, h), X = tr.X, Y = tr.Y;
    ctx.font = '12px system-ui'; ctx.textBaseline = 'middle';
    const step = tickStep(w / tr.scale);
    const xMin = Math.max(0, Math.ceil((-X(0)/tr.scale) / step) * step);
    // Grade limitada a um número pequeno de marcas.
    for (let i = 0; i < 25; i++) {
      const v = xMin + i*step, x = X(v);
      if (x > w) break;
      if (x < 0) continue;
      line(ctx, [[x, 0], [x, h]], C.grid);
      ctx.fillStyle = C.muted; ctx.textAlign = 'center';
      ctx.fillText(fmt(v, step < 1 ? 1 : 0), x, h - 17);
    }
    const yMin = Math.max(0, Math.ceil((-(h - Y(0))/tr.scale) / step) * step);
    for (let i = 0; i < 25; i++) {
      const v = yMin + i*step, y = Y(v);
      if (y < 0) break;
      if (y > h) continue;
      line(ctx, [[0, y], [w, y]], C.grid);
      if (v > 0) {
        ctx.fillStyle = C.muted; ctx.textAlign = 'left';
        ctx.fillText(fmt(v, step < 1 ? 1 : 0), 5, y);
      }
    }
    line(ctx, [[0, Y(0)], [w, Y(0)]], '#9aafc2', 1.5);
    ctx.fillStyle = C.muted; ctx.textAlign = 'right';
    ctx.fillText('x (m)', w - 8, h - 5);
    ctx.textAlign = 'left'; ctx.fillText('y (m)', 8, 12);
    // Desenhar o modelo de referência primeiro.
    for (const i of [1, 0]) {
      const q = models[i], color = i === 0 ? C.drag : C.vacuum;
      const visible = q.points.filter(s => s.t <= bounds.T);
      if (i && q.T > bounds.T) visible.push({ t: bounds.T, ...q.state(bounds.T) });
      line(ctx, visible.map(s => [X(s.x), Y(s.y)]), color, 2.4, i ? [7, 5] : []);
      const s = atTime(q, clock.t);
      dot(ctx, X(s.x), Y(s.y), color, i ? 8 : 5.5);
    }
    dot(ctx, X(0), Y(0), C.text, 3);
  }

  // Gráficos com canvas nativo, redimensionados para a densidade da tela.
  function chartContext(canvas) {
    const r = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    const d = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w*d) || canvas.height !== Math.round(h*d)) {
      canvas.width = Math.round(w*d); canvas.height = Math.round(h*d);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }
  function plotFrame(ctx, w, h, xmax, ymax, xlabel, ylabel) {
    const compact = w < 220;
    const L = compact ? 36 : 48, R = w - (compact ? 8 : 14), top = 15, B = h - 35;
    if (R <= L || B <= top) return null;
    const X = v => L + v / Math.max(xmax, 1e-9) * (R - L);
    const Y = v => B - v / Math.max(ymax, 1e-9) * (B - top);
    ctx.font = '11px system-ui'; ctx.textBaseline = 'middle';
    const divisions = compact ? 2 : 4;
    for (let i = 0; i <= divisions; i++) {
      const vx = xmax*i/divisions, vy = ymax*i/divisions;
      line(ctx, [[X(vx), top], [X(vx), B]], C.grid);
      line(ctx, [[L, Y(vy)], [R, Y(vy)]], C.grid);
      ctx.fillStyle = C.muted; ctx.textAlign = 'center';
      ctx.fillText(fmt(vx, xmax < 10 ? 1 : 0), X(vx), B + 12);
      ctx.textAlign = 'right';
      ctx.fillText(fmt(vy, ymax < 10 ? 1 : 0), L - 5, Y(vy));
    }
    ctx.fillStyle = C.muted; ctx.textAlign = 'center';
    ctx.fillText(xlabel, (L + R)/2, h - 5);
    ctx.save(); ctx.translate(10, (top+B)/2); ctx.rotate(-Math.PI/2);
    ctx.fillText(ylabel, 0, 0); ctx.restore();
    return { X, Y, L, R, top, B };
  }
  function drawChart(index) {
    const { ctx, w, h } = chartContext(chartEls[index]);
    const xmax = bounds.T;
    const ymax = index === 0 ? bounds.R : bounds.H;
    const f = plotFrame(ctx, w, h, xmax * 1.06, ymax * 1.08,
      't (s)', index === 0 ? 'x (m)' : 'y (m)');
    if (!f) return;
    const coords = s => [s.t, index === 0 ? s.x : s.y];
    for (const i of [1, 0]) {
      const q = models[i], color = i ? C.vacuum : C.drag;
      const visible = q.points.filter(s => s.t <= bounds.T);
      if (i && q.T > bounds.T) visible.push({ t: bounds.T, ...q.state(bounds.T) });
      line(ctx, visible.map(s => {
        const [x, y] = coords(s); return [f.X(x), f.Y(y)];
      }), color, 2, i ? [5, 4] : []);
      const t = Math.min(clock.t, q.T);
      const s = atTime(q, t);
      const [x, y] = coords({ t, ...s });
      dot(ctx, f.X(x), f.Y(y), color, 4);
    }
    line(ctx, [[f.X(clock.t), f.top], [f.X(clock.t), f.B]], '#a7bacc', 1, [3, 4]);
  }

  // 6. Resultados e controles
  function values(target, entries) {
    el(target).innerHTML = entries.map(([name, val]) =>
      '<div class="pl-value">' + name + '<strong>' + val + '</strong></div>').join('');
  }
  function updateInfo() {
    const [a, z] = models;
    values('results', [
      ['Tempo com arrasto', fmt(a.T, 4) + ' s'],
      ['Tempo sem arrasto', fmt(z.T, 4) + ' s'],
      ['Alcance com arrasto', fmt(a.R, 4) + ' m'],
      ['Alcance sem arrasto', fmt(z.R, 4) + ' m'],
      ['Altura com arrasto', fmt(a.H, 3) + ' m'],
      ['Altura sem arrasto', fmt(z.H, 3) + ' m'],
      ['Massa', fmt(p.m, 1) + ' kg'],
      ['Gravidade', fmt(G, 1) + ' m/s²']
    ]);
  }
  const units = { v0: ' m/s', angle: '°', b: ' kg/m', m: ' kg', speed: '×', zoom: '×' };
  function syncFields() {
    for (const key of ['v0', 'angle', 'b', 'speed', 'zoom']) {
      const v = key === 'zoom' ? view.zoom : p[key];
      el(key).value = v;
      el(key + '-out').textContent = fmt(v, key === 'angle' || key === 'v0' ? 0 : key === 'b' ? 2 : key === 'm' ? 1 : 2) + units[key];
    }
  }
  function bindUI() {
    for (const key of ['v0', 'angle', 'b', 'speed', 'zoom']) {
      el(key).addEventListener('input', ev => {
        const node = ev.currentTarget, v = Number(node.value);
        if (!Number.isFinite(v)) return;
        const q = clamp(v, Number(node.min), Number(node.max));
        if (key === 'zoom') view.zoom = q;
        else if (key === 'speed') p.speed = q;
        else { p[key] = q; rebuild(); }
        syncFields();
      });
    }
    el('play').onclick = () => {
      if (clock.t >= bounds.T) clock.t = 0;
      clock.playing = true; lastStamp = null;
    };
    el('pause').onclick = () => { clock.playing = false; lastStamp = null; };
    el('restart').onclick = () => { clock.t = 0; clock.playing = false; lastStamp = null; };
    el('time').oninput = ev => {
      const v = Number(ev.target.value);
      if (Number.isFinite(v)) clock.t = clamp(v, 0, 100) * bounds.T / 100;
      clock.playing = false; lastStamp = null;
    };
    el('center').onclick = () => { view.dx = 0; view.dy = 0; };
    el('reset').onclick = () => {
      Object.assign(p, DEFAULT);
      Object.assign(view, { zoom: 1, dx: 0, dy: 0 });
      rebuild(); syncFields();
    };
    el('download').onclick = async () => {
      try {
        const response = await fetch(new URL('./sketch.js', document.baseURI));
        if (!response.ok) throw new Error('Fonte indisponível');
        const source = await response.text();
        if (!source.includes('const ProjetilQuadratico')) throw new Error('Fonte inválida');
        const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript;charset=utf-8' }));
        const a = document.createElement('a');
        a.href = url; a.download = 'sketch.js';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        el('status').textContent = 'Download iniciado.';
      } catch (_) {
        el('status').textContent = 'Fonte indisponível neste ambiente. No editor p5.js, use Arquivo → Baixar.';
      }
    };
    el('png').onclick = () => saveCanvas(renderer, 'projetil-arrasto-quadratico', 'png');
    host.addEventListener('pointerdown', ev => {
      if (ev.button !== 0) return;
      drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY };
      host.setPointerCapture(ev.pointerId);
    });
    host.addEventListener('pointermove', ev => {
      if (!drag || drag.id !== ev.pointerId) return;
      view.dx = clamp(view.dx + ev.clientX - drag.x, -host.clientWidth, host.clientWidth);
      view.dy = clamp(view.dy + ev.clientY - drag.y, -host.clientHeight, host.clientHeight);
      drag.x = ev.clientX; drag.y = ev.clientY;
    });
    const end = () => { drag = null; };
    host.addEventListener('pointerup', end); host.addEventListener('pointercancel', end);
  }

  // 7. Animação
  function setupApp() {
    installUI();
    pixelDensity(1);
    renderer = createCanvas(Math.max(1, host.clientWidth), Math.max(1, host.clientHeight));
    renderer.parent(host);
    rebuild(); bindUI(); syncFields();
    observer = new ResizeObserver(() => {
      const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
      if (width !== w || height !== h) resizeCanvas(w, h, true);
    });
    observer.observe(host);
  }
  function drawApp() {
    if (!models) return;
    const now = performance.now();
    if (clock.playing && lastStamp !== null) {
      clock.t = Math.min(bounds.T, clock.t + Math.min(0.1, (now-lastStamp)/1000) * p.speed);
      if (clock.t >= bounds.T) clock.playing = false;
    }
    lastStamp = now;
    drawScene(drawingContext, width, height);
    for (let i = 0; i < 2; i++) drawChart(i);
    el('time-tag').textContent = 't = ' + fmt(clock.t, 3) + ' s / ' + fmt(bounds.T, 3) + ' s';
    const percent = bounds.T > 0 ? 100 * clock.t / bounds.T : 0;
    el('time').value = percent;
    el('time-out').textContent = fmt(clock.t, 2) + ' s';
    const s = atTime(models[0], clock.t);
    values('live', [
      ['x · arrasto', fmt(s.x, 2) + ' m'], ['y · arrasto', fmt(s.y, 2) + ' m'],
      ['vₓ · arrasto', fmt(s.vx, 2) + ' m/s'], ['vᵧ · arrasto', fmt(s.vy, 2) + ' m/s'],
      ['|v| · arrasto', fmt(Math.hypot(s.vx, s.vy), 2) + ' m/s'],
      ['Estado', clock.t >= models[0].T ? 'Impacto' : 'Em voo']
    ]);
  }
  return { setup: setupApp, draw: drawApp };
})();

function setup() { ProjetilQuadratico.setup(); }
function draw() { ProjetilQuadratico.draw(); }
