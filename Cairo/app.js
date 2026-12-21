(() => {
  'use strict';

  const L = 1;
  const EPS = 1e-7;
  const LIMIT = 400;
  const MAX_AXIS = 12;
  const WARM = ['#f2c65d', '#1eadaa', '#eb823e', '#65c9ae'];
  const LOCAL = ['#e87637', '#f1ca61', '#137e80', '#54c1b2'];
  const canvas = document.querySelector('#tiling');
  const ctx = canvas.getContext('2d', { alpha: false });
  const $ = id => document.getElementById(id);

  const state = {
    nU: 3, nV: 3, mode: 'orientacao', noiseScale: .45,
    show: { vertices: false, indices: false, celulas: true,
      vetores: false, triplos: true, quadruplos: true },
    tiles: [], cells: [], vertices: [], meetings: [], diagnostic: {},
    camera: { scale: 1, x: 0, y: 0 }, generation: 0,
    canvasWidth: 1, canvasHeight: 1, frame: 0
  };

  const point = (x, y) => ({ x, y });
  const add = (a, b) => point(a.x + b.x, a.y + b.y);
  const rotate = (p, angle) => point(
    p.x * Math.cos(angle) - p.y * Math.sin(angle),
    p.x * Math.sin(angle) + p.y * Math.cos(angle)
  );
  const key = p => `${Math.round(p.x / EPS)},${Math.round(p.y / EPS)}`;
  const edgeKey = (a, b) => {
    const x = key(a), y = key(b);
    return x < y ? `${x}|${y}` : `${y}|${x}`;
  };
  function signedArea(vertices) {
    let twice = 0;
    for (let i = 0; i < vertices.length; i++) {
      const a = vertices[i], b = vertices[(i + 1) % vertices.length];
      twice += a.x * b.y - b.x * a.y;
    }
    return twice / 2;
  }
  function angleAt(poly, i) {
    const p = poly[i], a = poly[(i + 4) % 5], b = poly[(i + 1) % 5];
    const ux = a.x - p.x, uy = a.y - p.y;
    const vx = b.x - p.x, vy = b.y - p.y;
    return Math.atan2(Math.abs(ux * vy - uy * vx), ux * vx + uy * vy);
  }
  const mean = vertices => point(
    vertices.reduce((sum, p) => sum + p.x, 0) / vertices.length,
    vertices.reduce((sum, p) => sum + p.y, 0) / vertices.length
  );

  function boundaryOf(group) {
    const occurrences = new Map();
    for (const tile of group) {
      for (let i = 0; i < 5; i++) {
        const a = tile.vertices[i], b = tile.vertices[(i + 1) % 5];
        const k = edgeKey(a, b);
        if (!occurrences.has(k)) occurrences.set(k, []);
        occurrences.get(k).push({ a, b });
      }
    }
    return [...occurrences.values()].filter(a => a.length === 1).map(a => a[0]);
  }

  function generate() {
    const t = L / (2 * Math.sqrt(3));
    const source = [point(0, 0), point(t, L / 2), point(L - t, L / 2),
      point(L, 0), point(L / 2, -t)];
    const base = Array.from({ length: 4 }, (_, k) =>
      source.map(p => rotate(p, k * Math.PI / 2)));
    state.tiles = [];
    state.cells = [];
    for (let a = 0; a < state.nU; a++) {
      const i = a - Math.floor(state.nU / 2);
      for (let b = 0; b < state.nV; b++) {
        const j = b - Math.floor(state.nV / 2);
        const offset = point(L * (i + j), L * (i - j));
        const cell = { i, j, center: offset, tiles: [], boundary: [] };
        for (let k = 0; k < 4; k++) {
          const tile = { i, j, k, vertices: base[k].map(p => add(p, offset)) };
          cell.tiles.push(tile);
          state.tiles.push(tile);
        }
        cell.boundary = boundaryOf(cell.tiles);
        state.cells.push(cell);
      }
    }
    analyze();
    state.generation++;
    updateReadout();
  }

  function analyze() {
    const vertices = new Map(), edges = new Map();
    let finite = true, orientation = true, area = 0;
    for (const tile of state.tiles) {
      const signed = signedArea(tile.vertices);
      area += Math.abs(signed);
      if (!Number.isFinite(signed) || signed >= -EPS * EPS) orientation = false;
      for (let i = 0; i < 5; i++) {
        const a = tile.vertices[i], b = tile.vertices[(i + 1) % 5];
        if (!Number.isFinite(a.x) || !Number.isFinite(a.y)) finite = false;
        const vk = key(a), ek = edgeKey(a, b);
        if (!vertices.has(vk)) vertices.set(vk, { p: a, owners: new Set(), angle: 0 });
        const item = vertices.get(vk);
        item.owners.add(`${tile.i},${tile.j},${tile.k}`);
        item.angle += angleAt(tile.vertices, i);
        if (!edges.has(ek)) edges.set(ek, []);
        edges.get(ek).push({ i: tile.i, j: tile.j });
      }
    }
    state.vertices = [...vertices.values()].map(item => item.p);
    state.meetings = [...vertices.values()].filter(item =>
      (item.owners.size === 3 || item.owners.size === 4) &&
      Math.abs(item.angle - 2 * Math.PI) <= 1e-7);
    let within = 0, between = 0, boundary = 0, invalid = 0;
    for (const owners of edges.values()) {
      if (owners.length === 1) boundary++;
      else if (owners.length === 2) {
        if (owners[0].i === owners[1].i && owners[0].j === owners[1].j) within++;
        else between++;
      } else invalid++;
    }
    const expected = 4 * state.nU * state.nV;
    const expectedBetween = 3 * ((state.nU - 1) * state.nV +
      state.nU * (state.nV - 1));
    const valid = finite && orientation && invalid === 0 &&
      state.tiles.length === expected && state.tiles.length <= LIMIT &&
      within === 4 * state.nU * state.nV && between === expectedBetween &&
      boundary === 6 * (state.nU + state.nV) &&
      Math.abs(area - 2 * state.nU * state.nV * L * L) < 1e-8 * state.nU * state.nV;
    state.diagnostic = {
      expected, actual: state.tiles.length, cells: state.cells.length,
      triple: state.meetings.filter(v => v.owners.size === 3).length,
      quadruple: state.meetings.filter(v => v.owners.size === 4).length,
      between, boundary, area, valid
    };
  }

  // Smooth deterministic value noise. Sampling is in world coordinates.
  const smooth = t => t * t * (3 - 2 * t);
  function hash(x, y) {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + 27;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }
  function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const fx = smooth(x - xi), fy = smooth(y - yi);
    const a = hash(xi, yi) * (1 - fx) + hash(xi + 1, yi) * fx;
    const b = hash(xi, yi + 1) * (1 - fx) + hash(xi + 1, yi + 1) * fx;
    return a * (1 - fy) + b * fy;
  }
  function blend(a, b, t) {
    const x = Math.max(0, Math.min(1, t));
    const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
    const aa = hex(a), bb = hex(b);
    return `rgb(${aa.map((v, i) => Math.round(v + (bb[i] - v) * x)).join(',')})`;
  }
  const ramp = (a, b, n) => smooth(Math.max(0, Math.min(1, (n - a) / (b - a))));
  function tileColor(tile) {
    if (state.mode === 'orientacao') return WARM[tile.k];
    if (state.mode === 'posicao') return LOCAL[[2, 0, 3, 1][tile.k]];
    const c = mean(tile.vertices);
    const n = noise(c.x * state.noiseScale + 100, c.y * state.noiseScale + 100);
    const hot = blend('#f4ca60', '#e77738', ramp(.27, .51, n));
    const cool = blend('#5fcfbc', '#087a80', ramp(.48, .73, n));
    return blendRGB(hot, cool, ramp(.45, .58, n));
  }
  function blendRGB(a, b, t) {
    const channels = s => s.match(/\d+/g).map(Number);
    const x = channels(a), y = channels(b);
    return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`;
  }

  function bounds() {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const tile of state.tiles) for (const p of tile.vertices) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    }
    return { minX, minY, maxX, maxY };
  }
  function centerView() {
    const b = bounds(), w = state.canvasWidth, h = state.canvasHeight;
    const pad = Math.min(56, w * .07);
    const scale = Math.min((w - 2 * pad) / (b.maxX - b.minX),
      (h - 2 * pad) / (b.maxY - b.minY), 180);
    state.camera.scale = scale;
    state.camera.x = w / 2 - scale * (b.minX + b.maxX) / 2;
    state.camera.y = h / 2 - scale * (b.minY + b.maxY) / 2;
    scheduleDraw();
  }
  function zoom(factor, sx = state.canvasWidth / 2, sy = state.canvasHeight / 2) {
    const c = state.camera;
    const wx = (sx - c.x) / c.scale, wy = (sy - c.y) / c.scale;
    const next = Math.max(12, Math.min(700, c.scale * factor));
    if (next === c.scale) return;
    c.scale = next;
    c.x = sx - wx * next;
    c.y = sy - wy * next;
    scheduleDraw();
  }
  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.canvasWidth = rect.width;
    state.canvasHeight = rect.height;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    centerView();
  }
  function scheduleDraw() {
    if (state.frame) return;
    state.frame = requestAnimationFrame(() => { state.frame = 0; draw(); });
  }

  function arrow(x, y, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5 / state.camera.scale;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(x, y); ctx.stroke();
    const a = Math.atan2(y, x), r = 12 / state.camera.scale;
    ctx.beginPath();
    ctx.moveTo(x - r * Math.cos(a - Math.PI / 6), y - r * Math.sin(a - Math.PI / 6));
    ctx.lineTo(x, y);
    ctx.lineTo(x - r * Math.cos(a + Math.PI / 6), y - r * Math.sin(a + Math.PI / 6));
    ctx.stroke();
  }
  function draw() {
    const w = state.canvasWidth, h = state.canvasHeight, c = state.camera;
    ctx.fillStyle = '#17242e'; ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(c.x, c.y); ctx.scale(c.scale, c.scale);
    for (const tile of state.tiles) {
      ctx.beginPath();
      tile.vertices.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
      ctx.closePath();
      ctx.fillStyle = tileColor(tile); ctx.fill();
      ctx.strokeStyle = '#172630'; ctx.lineWidth = 1.15 / c.scale; ctx.stroke();
      if (state.show.indices) {
        const p = mean(tile.vertices);
        ctx.fillStyle = '#14242d';
        ctx.fillRect(p.x - 12 / c.scale, p.y - 8 / c.scale,
          24 / c.scale, 16 / c.scale);
        ctx.fillStyle = '#f7f4e9'; ctx.textAlign = 'center';
        ctx.textBaseline = 'middle'; ctx.font = `${10 / c.scale}px ui-monospace,monospace`;
        ctx.fillText(`P${tile.k}`, p.x, p.y);
      }
    }
    if (state.show.celulas) for (const cell of state.cells) {
      ctx.strokeStyle = '#f2e7c2'; ctx.lineWidth = 2.1 / c.scale;
      ctx.beginPath();
      for (const edge of cell.boundary) {
        ctx.moveTo(edge.a.x, edge.a.y); ctx.lineTo(edge.b.x, edge.b.y);
      }
      ctx.stroke();
      ctx.beginPath(); ctx.arc(cell.center.x, cell.center.y, 12 / c.scale, 0, Math.PI * 2);
      ctx.fillStyle = '#172632'; ctx.fill();
      ctx.fillStyle = '#f2e7c2'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `${10 / c.scale}px ui-monospace,monospace`;
      ctx.fillText(`${cell.i},${cell.j}`, cell.center.x, cell.center.y);
    }
    if (state.show.vertices) {
      ctx.fillStyle = '#f7f7e9';
      for (const p of state.vertices) {
        ctx.beginPath(); ctx.arc(p.x, p.y, 2.7 / c.scale, 0, Math.PI * 2); ctx.fill();
      }
    }
    for (const item of state.meetings) {
      const degree = item.owners.size;
      if (!state.show[degree === 3 ? 'triplos' : 'quadruplos']) continue;
      ctx.beginPath(); ctx.arc(item.p.x, item.p.y,
        (degree === 3 ? 7.5 : 10) / c.scale, 0, Math.PI * 2);
      ctx.strokeStyle = degree === 3 ? '#ffcf6a' : '#74ebdf';
      ctx.lineWidth = 2.1 / c.scale; ctx.stroke();
    }
    if (state.show.vetores) {
      arrow(L, L, '#ffcf6a'); arrow(L, -L, '#75e5d8');
      ctx.font = `${12 / c.scale}px ui-monospace,monospace`;
      ctx.fillStyle = '#ffcf6a'; ctx.fillText('u', L + 10 / c.scale, L);
      ctx.fillStyle = '#75e5d8'; ctx.fillText('v', L + 10 / c.scale, -L);
    }
    ctx.restore();
    $('zoom-value').textContent = `${Math.round(c.scale)} px/unid.`;
  }

  function canChange(du, dv) {
    const u = state.nU + du, v = state.nV + dv;
    return u >= 1 && v >= 1 && u <= MAX_AXIS && v <= MAX_AXIS &&
      4 * u * v <= LIMIT;
  }
  function updateReadout() {
    const d = state.diagnostic;
    $('count-u').textContent = state.nU;
    $('count-v').textContent = state.nV;
    $('header-size').textContent = `${state.nU} × ${state.nV} células`;
    $('header-tiles').textContent = `${d.actual} pentágonos`;
    $('cells-readout').textContent = d.cells;
    $('tiles-readout').textContent = `${d.actual} / ${d.expected}`;
    $('meetings-readout').textContent = `${d.triple} / ${d.quadruple}`;
    $('seams-readout').textContent = d.between;
    $('geometry-readout').textContent = d.valid ? 'OK' : 'Falha';
    $('geometry-readout').className = d.valid ? 'good' : 'bad';
    for (const [name, du, dv] of [['u-', -1, 0], ['u+', 1, 0],
      ['v-', 0, -1], ['v+', 0, 1]]) {
      document.querySelector(`[data-action="${name}"]`).disabled = !canChange(du, dv);
    }
  }

  document.querySelectorAll('[data-action]').forEach(button => {
    button.addEventListener('click', () => {
      const action = button.dataset.action;
      if (action === 'center') return centerView();
      if (action === 'zoom-in') return zoom(1.25);
      if (action === 'zoom-out') return zoom(1 / 1.25);
      if (action === 'reset') {
        if (state.nU !== 3 || state.nV !== 3) {
          state.nU = 3; state.nV = 3; generate();
        }
        return centerView();
      }
      const du = action === 'u+' ? 1 : action === 'u-' ? -1 : 0;
      const dv = action === 'v+' ? 1 : action === 'v-' ? -1 : 0;
      if (!canChange(du, dv)) return;
      state.nU += du; state.nV += dv;
      generate(); centerView();
    });
  });
  document.querySelectorAll('[data-layer]').forEach(input => {
    input.addEventListener('change', () => {
      state.show[input.dataset.layer] = input.checked;
      scheduleDraw();
    });
  });
  document.querySelectorAll('[data-mode]').forEach(button => {
    button.addEventListener('click', () => {
      state.mode = button.dataset.mode;
      document.querySelectorAll('[data-mode]').forEach(b =>
        b.setAttribute('aria-pressed', String(b === button)));
      scheduleDraw();
    });
  });
  $('noise-scale').addEventListener('input', event => {
    state.noiseScale = Number(event.target.value);
    $('noise-value').textContent = state.noiseScale.toFixed(2).replace('.', ',');
    scheduleDraw();
  });

  const pointer = { active: false, x: 0, y: 0 };
  canvas.addEventListener('pointerdown', event => {
    pointer.active = true; pointer.x = event.clientX; pointer.y = event.clientY;
    canvas.setPointerCapture(event.pointerId);
    canvas.classList.add('dragging');
  });
  canvas.addEventListener('pointermove', event => {
    if (!pointer.active) return;
    state.camera.x += event.clientX - pointer.x;
    state.camera.y += event.clientY - pointer.y;
    pointer.x = event.clientX; pointer.y = event.clientY;
    scheduleDraw();
  });
  function stopDrag() { pointer.active = false; canvas.classList.remove('dragging'); }
  canvas.addEventListener('pointerup', stopDrag);
  canvas.addEventListener('pointercancel', stopDrag);
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    zoom(Math.exp(-event.deltaY * .001), event.clientX - rect.left,
      event.clientY - rect.top);
  }, { passive: false });

  generate();
  new ResizeObserver(resizeCanvas).observe(canvas);
  window.CairoExplorer = { diagnostics: () => ({ ...state.diagnostic }),
    geometryGeneration: () => state.generation };
})();
