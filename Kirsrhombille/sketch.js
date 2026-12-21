// KISRHOMBILLE — ETAPA 5: EXPLORADOR CONSOLIDADO
// Cole integralmente em sketch.js. Requer apenas p5.js.

const K3 = (() => {
  // ==========================================================
  // CONSTANTES E TOLERÂNCIAS
  // ==========================================================

  const S = Math.sqrt(3);
  const LIMIT = 8;
  const MAX_FINAL = 768;
  const MAX_AUX = 1200;
  const MAX_ORIGINAL = 800;
  const MAX_DUAL = 1400;

  const tolerance = b => ({
    length: b * 1e-7,
    area: b * b * 1e-7,
    angle: 1e-6
  });

  // ==========================================================
  // GEOMETRIA AUXILIAR
  // ==========================================================

  const P = (x, y) => ({ x, y });

  const add = (p, q) => P(p.x + q.x, p.y + q.y);
  const sub = (p, q) => P(p.x - q.x, p.y - q.y);
  const mul = (p, t) => P(p.x * t, p.y * t);

  const dot = (p, q) => p.x * q.x + p.y * q.y;

  const dist = (p, q) =>
    Math.hypot(p.x - q.x, p.y - q.y);

  const mean = v =>
    mul(v.reduce(add, P(0, 0)), 1 / v.length);

  const cross = (p, q, r) => {
    const u = sub(q, p);
    const v = sub(r, p);
    return u.x * v.y - u.y * v.x;
  };

  // Triangulação relativa para reduzir cancelamento numérico.
  const area = v =>
    v.length < 3
      ? 0
      : v.slice(1, -1).reduce(
          (sum, p, k) =>
            sum + cross(v[0], p, v[k + 2]) / 2,
          0
        );

  const normalize = v =>
    area(v) < 0 ? v.slice().reverse() : v.slice();

  const center = (i, j, b) =>
    P(S * b * (2 * i + j), 3 * b * j);

  const regular = (c, n, r, t) =>
    Array.from({ length: n }, (_, k) =>
      add(
        c,
        P(
          r * Math.cos(t + k * 2 * Math.PI / n),
          r * Math.sin(t + k * 2 * Math.PI / n)
        )
      )
    );

  function angle(v, k) {
    const u = sub(v[(k + v.length - 1) % v.length], v[k]);
    const w = sub(v[(k + 1) % v.length], v[k]);

    const cosine =
      dot(u, w) /
      (Math.hypot(u.x, u.y) * Math.hypot(w.x, w.y));

    return (
      Math.acos(Math.max(-1, Math.min(1, cosine))) *
      180 / Math.PI
    );
  }

  const box = v => ({
    x0: Math.min(...v.map(p => p.x)),
    x1: Math.max(...v.map(p => p.x)),
    y0: Math.min(...v.map(p => p.y)),
    y1: Math.max(...v.map(p => p.y))
  });

  const touches = (a, b) =>
    a.x0 <= b.x1 &&
    b.x0 <= a.x1 &&
    a.y0 <= b.y1 &&
    b.y0 <= a.y1;

  // Índice espacial para seleção, visibilidade e validação.
  class Grid {
    constructor(size) {
      this.size = size;
      this.bins = new Map();
      this.items = new Map();
    }

    insert(id, item, bounds) {
      this.items.set(id, { item, bounds });

      const s = this.size;

      for (
        let x = Math.floor(bounds.x0 / s);
        x <= Math.floor(bounds.x1 / s);
        x++
      ) {
        for (
          let y = Math.floor(bounds.y0 / s);
          y <= Math.floor(bounds.y1 / s);
          y++
        ) {
          const key = `${x},${y}`;

          if (!this.bins.has(key)) {
            this.bins.set(key, new Set());
          }

          this.bins.get(key).add(id);
        }
      }
    }

    query(bounds) {
      const ids = new Set();
      const s = this.size;

      const x0 = Math.floor(bounds.x0 / s);
      const x1 = Math.floor(bounds.x1 / s);
      const y0 = Math.floor(bounds.y0 / s);
      const y1 = Math.floor(bounds.y1 / s);

      if (
        (x1 - x0 + 1) * (y1 - y0 + 1) >
        this.bins.size * 2
      ) {
        for (const [key, list] of this.bins) {
          const [x, y] = key.split(",").map(Number);

          if (x >= x0 && x <= x1 && y >= y0 && y <= y1) {
            for (const id of list) ids.add(id);
          }
        }
      } else {
        for (let x = x0; x <= x1; x++) {
          for (let y = y0; y <= y1; y++) {
            for (
              const id of this.bins.get(`${x},${y}`) || []
            ) {
              ids.add(id);
            }
          }
        }
      }

      return [...ids]
        .map(id => this.items.get(id))
        .filter(entry => touches(entry.bounds, bounds))
        .map(entry => entry.item);
    }
  }

  function incidence(faces, eps) {
    const points = [];
    const bins = new Map();
    const vertices = new Map();
    const edges = new Map();

    function weld(p) {
      const x = Math.floor(p.x / eps);
      const y = Math.floor(p.y / eps);

      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          for (
            const id of bins.get(`${x + dx},${y + dy}`) || []
          ) {
            if (dist(points[id], p) <= eps) return id;
          }
        }
      }

      const id = points.length;
      const key = `${x},${y}`;

      points.push(p);

      if (!bins.has(key)) bins.set(key, []);
      bins.get(key).push(id);

      return id;
    }

    for (const f of faces) {
      f.vid = f.v.map(weld);

      f.vid.forEach((id, k) => {
        if (!vertices.has(id)) vertices.set(id, []);

        vertices.get(id).push({ f, k });

        const ids = [
          id,
          f.vid[(k + 1) % f.v.length]
        ].sort((a, b) => a - b);

        const key = ids.join(":");

        if (!edges.has(key)) {
          edges.set(key, { ids, faces: [] });
        }

        edges.get(key).faces.push(f);
      });
    }

    return { points, vertices, edges };
  }

  function clip(subject, window, eps) {
    let out = subject.slice();

    for (let k = 0; k < window.length; k++) {
      const A = window[k];
      const B = window[(k + 1) % window.length];
      const input = out;

      out = [];

      if (!input.length) break;

      for (let j = 0; j < input.length; j++) {
        const p = input[j];
        const q = input[(j + 1) % input.length];

        const fp = cross(A, B, p);
        const fq = cross(A, B, q);

        const ip = fp >= -eps;
        const iq = fq >= -eps;

        if (ip) out.push(p);

        if (ip !== iq) {
          const t = fp / (fp - fq);
          out.push(add(p, mul(sub(q, p), t)));
        }
      }
    }

    return out;
  }

  // União geométrica por intervalos verticais.
  // Eventos: vértices e interseções locais de segmentos.
  function unionArea(polys, eps) {
    polys = polys.filter(v => v.length >= 3);

    if (!polys.length) return 0;

    const segments = polys.flatMap(v =>
      v.map((p, k) => [p, v[(k + 1) % v.length]])
    );

    let xs = polys.flatMap(v => v.map(p => p.x));

    const bounds = box(polys.flat());

    const span = Math.max(
      bounds.x1 - bounds.x0,
      bounds.y1 - bounds.y0
    );

    const grid = new Grid(Math.max(span / 6, eps * 10));

    segments.forEach(([p, q], id) => {
      const bb = box([p, q]);
      const u = sub(q, p);

      for (const [r, s] of grid.query(bb)) {
        const v = sub(s, r);
        const w = sub(r, p);

        const den = u.x * v.y - u.y * v.x;

        if (Math.abs(den) <= eps * eps) continue;

        const t = (w.x * v.y - w.y * v.x) / den;
        const h = (w.x * u.y - w.y * u.x) / den;

        if (t > 0 && t < 1 && h > 0 && h < 1) {
          xs.push(p.x + t * u.x);
        }
      }

      grid.insert(id, [p, q], bb);
    });

    xs.sort((a, b) => a - b);

    xs = xs.filter(
      (x, k) => k === 0 || x - xs[k - 1] > eps
    );

    let result = 0;

    for (let k = 0; k < xs.length - 1; k++) {
      const x = (xs[k] + xs[k + 1]) / 2;
      const intervals = [];

      for (const v of polys) {
        const ys = [];

        for (let j = 0; j < v.length; j++) {
          const p = v[j];
          const q = v[(j + 1) % v.length];

          if (
            x > Math.min(p.x, q.x) &&
            x < Math.max(p.x, q.x)
          ) {
            ys.push(
              p.y + (x - p.x) * (q.y - p.y) / (q.x - p.x)
            );
          }
        }

        if (ys.length >= 2) {
          intervals.push([
            Math.min(...ys),
            Math.max(...ys)
          ]);
        }
      }

      intervals.sort((a, b) => a[0] - b[0]);

      let length = 0;
      let lo = null;
      let hi = null;

      for (const [a, b] of intervals) {
        if (lo === null) {
          lo = a;
          hi = b;
        } else if (a <= hi + eps) {
          hi = Math.max(hi, b);
        } else {
          length += hi - lo;
          lo = a;
          hi = b;
        }
      }

      if (lo !== null) length += hi - lo;

      result += length * (xs[k + 1] - xs[k]);
    }

    return result;
  }

  // ==========================================================
  // CONSTRUÇÃO DOS TRIÂNGULOS
  // ==========================================================

  function motif(i, j, b, selected) {
    const c = center(i, j, b);
    const v = regular(c, 6, 2 * b, Math.PI / 6);

    const mids = v.map((p, k) =>
      mean([p, v[(k + 1) % 6]])
    );

    const faces = [];

    for (let k = 0; k < 6; k++) {
      for (let h = 0; h < 2; h++) {
        let tags =
          h === 0
            ? [
                { p: c, a: 30 },
                { p: v[k], a: 60 },
                { p: mids[k], a: 90 }
              ]
            : [
                { p: c, a: 30 },
                { p: mids[k], a: 90 },
                { p: v[(k + 1) % 6], a: 60 }
              ];

        if (area(tags.map(t => t.p)) < 0) {
          tags.reverse();
        }

        const vv = tags.map(t => t.p);

        faces.push({
          id: `T:${i},${j},${k},${h}`,
          i,
          j,
          k,
          h,
          selected,
          origin: c,
          v: vv,
          angles: tags.map(t => t.a),
          c: mean(vv),
          box: box(vv)
        });
      }
    }

    return {
      id: `M:${i},${j}`,
      i,
      j,
      c,
      v,
      mids,
      faces,
      selected
    };
  }

  // ==========================================================
  // CONSTRUÇÃO DUAL E GEOMETRIA ORIGINAL
  // ==========================================================

  function original(selected, b) {
    const owners = new Map();

    // Proprietários necessários às faces incidentes.
    for (const m of selected) {
      for (
        const [di, dj] of [
          [0, 0],
          [-1, 0],
          [0, -1],
          [1, -1],
          [-1, -1]
        ]
      ) {
        owners.set(
          `${m.i + di},${m.j + dj}`,
          [m.i + di, m.j + dj]
        );
      }
    }

    const a = 2 * b / (1 + S);
    const R = a / (2 * Math.sin(Math.PI / 12));

    const ds = new Map();
    const faces = [];

    function get(i, j) {
      const key = `${i},${j}`;

      if (!ds.has(key)) {
        ds.set(
          key,
          regular(center(i, j, b), 12, R, Math.PI / 12)
        );
      }

      return ds.get(key);
    }

    function put(type, id, v) {
      v = normalize(v);

      faces.push({
        type,
        id,
        v,
        c: mean(v)
      });
    }

    function facing(v, c, q) {
      let best = -Infinity;
      let result;

      v.forEach((p, k) => {
        const r = v[(k + 1) % v.length];

        const score = dot(
          sub(mean([p, r]), c),
          sub(q, c)
        );

        if (score > best) {
          best = score;
          result = [p, r];
        }
      });

      return result;
    }

    for (const [i, j] of owners.values()) {
      const c = center(i, j, b);

      put("D", `D:${i},${j}`, get(i, j));

      for (
        const [di, dj] of [[1, 0], [0, 1], [-1, 1]]
      ) {
        const q = center(i + di, j + dj, b);

        const v = facing(get(i, j), c, q).concat(
          facing(get(i + di, j + dj), q, c)
        );

        const g = mean(v);

        v.sort(
          (p, r) =>
            Math.atan2(p.y - g.y, p.x - g.x) -
            Math.atan2(r.y - g.y, r.x - g.x)
        );

        const id =
          "Q:" +
          [[i, j], [i + di, j + dj]]
            .map(t => t.join(","))
            .sort()
            .join("|");

        put("Q", id, v);
      }

      for (
        const t of [
          [[i, j], [i + 1, j], [i, j + 1]],
          [[i + 1, j], [i, j + 1], [i + 1, j + 1]]
        ]
      ) {
        const g = mean(
          t.map(([x, y]) => center(x, y, b))
        );

        const id =
          "H:" +
          t.map(x => x.join(",")).sort().join("|");

        put("H", id, regular(g, 6, a, 0));
      }
    }

    return {
      a,
      owners,
      ds,
      faces,
      inc: incidence(faces, b * 1e-7)
    };
  }

  function setError(v, w) {
    return Math.max(
      ...v.map(p => Math.min(...w.map(q => dist(p, q)))),
      ...w.map(p => Math.min(...v.map(q => dist(p, q))))
    );
  }

  // ==========================================================
  // VALIDAÇÃO PERIÓDICA E SOBREPOSIÇÕES
  // ==========================================================

  function periodic(base, b) {
    const unit = 1e-8;
    const N = Math.round(1 / unit);

    const mod = x =>
      ((Math.round(x / unit) % N) + N) % N;

    const key = p => {
      const v = p.y / (3 * b);
      const u = p.x / (2 * S * b) - v / 2;

      return `${mod(u)},${mod(v)}`;
    };

    const vertices = new Map();
    const edges = new Map();

    for (const f of base.faces) {
      for (let k = 0; k < 3; k++) {
        const p = f.v[k];
        const q = f.v[(k + 1) % 3];

        const kp = key(p);
        const kq = key(q);

        if (!vertices.has(kp)) vertices.set(kp, []);
        vertices.get(kp).push(f.angles[k]);

        // O ponto médio distingue arestas periódicas.
        const e =
          [kp, kq].sort().join("|") +
          "@" +
          key(mean([p, q]));

        edges.set(e, (edges.get(e) || 0) + 1);
      }
    }

    const classes = { 4: 0, 6: 0, 12: 0 };
    let bad = 0;

    for (const angles of vertices.values()) {
      const expected = Math.round(360 / angles[0]);

      const sum = angles.reduce((s, a) => s + a, 0);

      if (
        angles.length !== expected ||
        angles.some(a => a !== angles[0]) ||
        Math.abs(sum - 360) > 1e-6
      ) {
        bad++;
      } else {
        classes[expected]++;
      }
    }

    return {
      V: vertices.size,
      E: edges.size,
      F: base.faces.length,
      classes,
      bad,
      paired: [...edges.values()].every(n => n === 2)
    };
  }

  function overlaps(faces, b, tol) {
    const grid = new Grid(2 * b);

    let count = 0;
    let max = 0;

    faces.forEach((f, k) => {
      for (const g of grid.query(f.box)) {
        const A = Math.abs(
          area(clip(f.v, g.v, b * b * 1e-12))
        );

        max = Math.max(max, A);

        if (A > tol) count++;
      }

      grid.insert(k, f, f.box);
    });

    return { count, max };
  }

  // ==========================================================
  // MALHA E PERTENCIMENTO
  // ==========================================================

  function build(n1, n2, b, withDual = true) {
    if (
      !Number.isInteger(n1) ||
      !Number.isInteger(n2) ||
      n1 < 1 ||
      n2 < 1 ||
      n1 > LIMIT ||
      n2 > LIMIT ||
      !Number.isFinite(b) ||
      b < 10 ||
      b > 150
    ) {
      throw Error(
        "Limites: N1 e N2 de 1 a 8; b de 10 a 150."
      );
    }

    const tol = tolerance(b);
    const eL = tol.length;
    const eA = tol.area;
    const eT = tol.angle;

    const selectedKeys = new Set();
    const required = new Map();

    for (let i = 0; i < n1; i++) {
      for (let j = 0; j < n2; j++) {
        selectedKeys.add(`${i},${j}`);
      }
    }

    // Uma camada completa todas as estrelas tocadas pelo recorte.
    for (let i = 0; i < n1; i++) {
      for (let j = 0; j < n2; j++) {
        for (
          const [di, dj] of [
            [0, 0],
            [1, 0],
            [0, 1],
            [-1, 1],
            [-1, 0],
            [0, -1],
            [1, -1]
          ]
        ) {
          required.set(
            `${i + di},${j + dj}`,
            [i + di, j + dj]
          );
        }
      }
    }

    const motives = [...required.values()].map(
      ([i, j]) =>
        motif(i, j, b, selectedKeys.has(`${i},${j}`))
    );

    const selectedMotives = motives.filter(m => m.selected);
    const aux = motives.flatMap(m => m.faces);
    const final = aux.filter(f => f.selected);

    if (
      final.length > MAX_FINAL ||
      aux.length > MAX_AUX
    ) {
      throw Error("Limite de faces excedido.");
    }

    const inc = incidence(aux, eL);

    const base = withDual
      ? original(selectedMotives, b)
      : {
          owners: new Map(),
          ds: new Map(),
          faces: [],
          inc: {
            vertices: new Map(),
            edges: new Map(),
            points: []
          }
        };

    const duals = [];
    const dualGrid = new Grid(2 * b);

    // Somente encontros originais completos D-H-Q.
    for (const [id, entries] of base.inc.vertices) {
      if (
        entries.length !== 3 ||
        entries.map(e => e.f.type).sort().join("") !== "DHQ"
      ) {
        continue;
      }

      const orig = entries.map(e => e.f);
      const v = normalize(orig.map(f => f.c));

      const d = {
        id: "U:" + orig.map(f => f.id).sort().join("/"),
        v,
        c: mean(v),
        originalFaces: orig,
        source: id,
        box: box(v)
      };

      duals.push(d);
      dualGrid.insert(d.id, d, d.box);
    }

    if (
      base.faces.length > MAX_ORIGINAL ||
      duals.length > MAX_DUAL
    ) {
      throw Error(
        "Limite da construcao original ou dual excedido."
      );
    }

    // ========================================================
    // VALIDAÇÃO DA MALHA INTEIRA
    // ========================================================

    const rows = [];

    const check = (
      name,
      want,
      got,
      error,
      tolerance
    ) => {
      rows.push({
        name,
        want,
        got,
        error,
        tolerance,
        pass:
          Number.isFinite(error) &&
          error <= tolerance
      });
    };

    const exact = (name, want, got) =>
      check(name, want, got, Math.abs(got - want), 0);

    let noDual = 0;
    let ambiguous = 0;
    let matchError = 0;

    const used = new Set();
    const shownFaces = new Map();

    if (withDual) {
      for (const f of final) {
        const candidates = dualGrid
          .query({
            x0: f.c.x - eL,
            x1: f.c.x + eL,
            y0: f.c.y - eL,
            y1: f.c.y + eL
          })
          .map(d => ({
            d,
            error: setError(f.v, d.v)
          }))
          .sort((a, b) => a.error - b.error);

        const hit = candidates[0];

        matchError = Math.max(
          matchError,
          hit ? hit.error : Infinity
        );

        const near = candidates.filter(x => x.error <= eL);

        if (
          near.length !== 1 ||
          used.has(near[0]?.d.id)
        ) {
          if (!near.length) noDual++;
          else ambiguous++;

          continue;
        }

        f.dual = near[0].d;
        used.add(f.dual.id);

        f.dual.originalFaces.forEach(p =>
          shownFaces.set(p.id, p)
        );
      }
    }

    exact("Triangulos finais", 12 * n1 * n2, final.length);

    exact(
      "Motivos selecionados",
      n1 * n2,
      selectedMotives.length
    );

    exact(
      "IDs duplicados na vizinhanca",
      0,
      aux.length - new Set(aux.map(f => f.id)).size
    );

    let finite = 0;
    let distinct = 0;
    let orient = 0;
    let sides = 0;
    let angles = 0;
    let areas = 0;
    let weld = 0;

    for (const f of final) {
      const lengths = f.v
        .map((p, k) => dist(p, f.v[(k + 1) % 3]))
        .sort((a, b) => a - b);

      if (
        f.v.some(
          p => !Number.isFinite(p.x) || !Number.isFinite(p.y)
        )
      ) {
        finite++;
      }

      if (lengths[0] <= eL) distinct++;
      if (area(f.v) <= 0) orient++;

      sides = Math.max(
        sides,
        ...lengths.map(
          (x, k) => Math.abs(x - [b, S * b, 2 * b][k])
        )
      );

      angles = Math.max(
        angles,
        ...f.v.map(
          (_, k) => Math.abs(angle(f.v, k) - f.angles[k])
        )
      );

      areas = Math.max(
        areas,
        Math.abs(area(f.v) - S * b * b / 2)
      );

      weld = Math.max(
        weld,
        ...f.v.map(
          (p, k) => dist(p, inc.points[f.vid[k]])
        )
      );
    }

    exact("Coordenadas invalidas", 0, finite);
    exact("Vertices repetidos", 0, distinct);
    exact("Orientacoes invalidas", 0, orient);

    check("Erro de lados", 0, sides, sides, eL);
    check("Erro angular graus", 0, angles, angles, eT);
    check("Erro de area por face", 0, areas, areas, eA);
    check("Extremos coincidentes", 0, weld, weld, eL);

    let internal = 0;
    let boundary = 0;
    let badEdges = 0;

    const borderVertices = new Set();

    for (const e of inc.edges.values()) {
      const chosen = e.faces.filter(f => f.selected);

      if (!chosen.length) continue;

      if (e.faces.length !== 2) {
        badEdges++;
        continue;
      }

      if (chosen.length === 2) {
        internal++;
      } else if (
        chosen.length === 1 &&
        e.faces.some(f => !f.selected)
      ) {
        boundary++;
        e.ids.forEach(id => borderVertices.add(id));
      } else {
        badEdges++;
      }
    }

    const counts = { 4: 0, 6: 0, 12: 0 };
    const vertexInfo = new Map();

    let badVertices = 0;
    let sumError = 0;
    let incomplete = 0;

    for (const [id, all] of inc.vertices) {
      const chosen = all.filter(e => e.f.selected);

      if (!chosen.length) continue;

      const p = inc.points[id];
      const deg = all[0].f.angles[all[0].k];
      const expected = Math.round(360 / deg);

      const ordered = chosen.slice().sort(
        (e, f) =>
          Math.atan2(e.f.c.y - p.y, e.f.c.x - p.x) -
          Math.atan2(f.f.c.y - p.y, f.f.c.x - p.x)
      );

      const actualAngles = ordered.map(e =>
        angle(e.f.v, e.k)
      );

      const sum = actualAngles.reduce((s, a) => s + a, 0);

      const full =
        all.length === expected &&
        all.every(e => e.f.angles[e.k] === deg);

      const complete =
        full && chosen.length === expected;

      if (
        !full ||
        (!borderVertices.has(id) && !complete)
      ) {
        badVertices++;
      }

      if (complete) {
        counts[expected]++;

        sumError = Math.max(
          sumError,
          Math.abs(sum - 360)
        );
      } else {
        incomplete++;
      }

      vertexInfo.set(id, {
        id,
        p,
        deg,
        expected,
        count: chosen.length,
        sum,
        complete,
        sequence: ordered.map(e => e.f.id),
        angles: actualAngles
      });
    }

    exact("Falhas de arestas e borda", 0, badEdges);

    exact(
      "Falhas de estrelas completas",
      0,
      badVertices
    );

    check(
      "Soma angular interna",
      0,
      sumError,
      sumError,
      eT
    );

    if (withDual) {
      exact("Triangulos sem dual", 0, noDual);
      exact("Duais ambiguos", 0, ambiguous);

      check(
        "Correspondencia independente",
        0,
        matchError,
        matchError,
        eL
      );
    }

    // Correspondência aresta original → aresta dual.
    const origEdgePairs = new Map();

    for (const e of base.inc.edges.values()) {
      if (e.faces.length === 2) {
        origEdgePairs.set(
          e.faces.map(f => f.id).sort().join("|"),
          e
        );
      }
    }

    const dualEdges = new Map();

    let badCross = 0;
    let perp = 0;
    let mid = 0;
    let between = 0;

    for (const f of final) {
      if (!f.dual) continue;

      const fs = f.dual.originalFaces;

      for (let k = 0; k < 3; k++) {
        const p = fs[k];
        const q = fs[(k + 1) % 3];
        const key = [p.id, q.id].sort().join("|");

        if (dualEdges.has(key)) continue;

        dualEdges.set(key, { p: p.c, q: q.c });

        const edge = origEdgePairs.get(key);

        if (!edge) {
          badCross++;
          continue;
        }

        const [A, B] = edge.ids.map(
          id => base.inc.points[id]
        );

        const m = mean([A, B]);
        const u = sub(q.c, p.c);
        const v = sub(B, A);

        perp = Math.max(
          perp,
          Math.abs(dot(u, v)) /
            (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y))
        );

        const projection = add(
          p.c,
          mul(u, dot(sub(m, p.c), u) / dot(u, u))
        );

        mid = Math.max(mid, dist(m, projection));

        between = Math.max(
          between,
          Math.abs(
            dist(p.c, m) +
            dist(q.c, m) -
            dist(p.c, q.c)
          )
        );
      }
    }

    if (withDual) {
      exact("Arestas originais ausentes", 0, badCross);

      check(
        "Perpendicularidade",
        0,
        perp,
        perp,
        1e-7
      );

      check(
        "Cruzamento no ponto medio",
        0,
        mid,
        mid,
        eL
      );

      check(
        "Ponto medio no segmento dual",
        0,
        between,
        between,
        eL
      );
    }

    const over = overlaps(final, b, eA);

    exact("Sobreposicoes interiores", 0, over.count);

    // Cobertura por união geométrica, além da soma das áreas.
    let coverageDirect = 0;
    let coverageDual = 0;
    let multiplicity = 0;
    let symmetric = 0;
    let motifArea = 0;

    for (const m of selectedMotives) {
      const direct = m.faces.map(f =>
        clip(f.v, m.v, b * b * 1e-12)
      );

      const independent = dualGrid
        .query(box(m.v))
        .map(d => clip(d.v, m.v, b * b * 1e-12))
        .filter(
          v =>
            v.length >= 3 &&
            Math.abs(area(v)) > b * b * 1e-10
        );

      const A = area(m.v);
      const ud = unionArea(direct, b * 1e-9);

      const ui = withDual
        ? unionArea(independent, b * 1e-9)
        : ud;

      const both = unionArea(
        direct.concat(independent),
        b * 1e-9
      );

      coverageDirect = Math.max(
        coverageDirect,
        Math.abs(A - ud)
      );

      coverageDual = Math.max(
        coverageDual,
        Math.abs(A - ui)
      );

      symmetric = Math.max(
        symmetric,
        Math.abs(2 * both - ud - ui)
      );

      const sum = v =>
        v.reduce((s, p) => s + Math.abs(area(p)), 0);

      multiplicity = Math.max(
        multiplicity,
        Math.abs(sum(direct) - ud),
        withDual ? Math.abs(sum(independent) - ui) : 0
      );

      motifArea = Math.max(
        motifArea,
        Math.abs(sum(direct) - A)
      );
    }

    check(
      "Area por motivo",
      0,
      motifArea,
      motifArea,
      eA
    );

    check(
      "Lacunas na uniao direta",
      0,
      coverageDirect,
      coverageDirect,
      eA
    );

    if (withDual) {
      check(
        "Lacunas na uniao dual",
        0,
        coverageDual,
        coverageDual,
        eA
      );
    }

    check(
      "Multiplicidade da cobertura",
      0,
      multiplicity,
      multiplicity,
      eA
    );

    if (withDual) {
      check(
        "Diferenca simetrica direta dual",
        0,
        symmetric,
        symmetric,
        eA
      );
    }

    if (!withDual) {
      rows.push({
        name: "Correspondencia, cruzamentos e cobertura dual",
        want: "ativar original",
        got: "desativado",
        error: null,
        tolerance: null,
        pass: null
      });
    }

    const torus = periodic(
      selectedMotives.find(m => m.i === 0 && m.j === 0),
      b
    );

    for (
      const [key, want] of [
        ["V", 6],
        ["E", 18],
        ["F", 12]
      ]
    ) {
      exact("Periodico " + key, want, torus[key]);
    }

    exact(
      "Euler periodico",
      0,
      torus.V - torus.E + torus.F
    );

    exact(
      "Falhas de pareamento periodico",
      0,
      torus.paired ? 0 : 1
    );

    exact("Estrelas periodicas invalidas", 0, torus.bad);

    for (
      const [val, want] of [[4, 3], [6, 2], [12, 1]]
    ) {
      exact(
        "Periodico valencia " + val,
        want,
        torus.classes[val]
      );
    }

    const spatial = new Grid(2 * b);

    final.forEach(f => spatial.insert(f.id, f, f.box));

    const xrange = [
      Math.min(...motives.map(m => m.i)),
      Math.max(...motives.map(m => m.i))
    ];

    const yrange = [
      Math.min(...motives.map(m => m.j)),
      Math.max(...motives.map(m => m.j))
    ];

    const index = (items, key, vertices) => {
      const g = new Grid(2 * b);

      items.forEach((f, k) =>
        g.insert(key(f, k), f, box(vertices(f)))
      );

      return g;
    };

    const selectedOriginal = [...shownFaces.values()];

    const indices = {
      vertices: index(
        [...vertexInfo.values()],
        v => v.id,
        v => [v.p]
      ),

      motives: index(
        motives,
        m => m.id,
        m => m.v
      ),

      original: index(
        selectedOriginal,
        f => f.id,
        f => f.v
      ),

      centers: index(
        selectedOriginal,
        f => f.id,
        f => [f.c]
      ),

      dual: index(
        [...dualEdges.values()],
        (_, k) => k,
        e => [e.p, e.q]
      ),

      cells: index(
        selectedMotives,
        m => m.id,
        m => [
          m.c,
          P(m.c.x + 2 * S * b, m.c.y),
          P(m.c.x + 3 * S * b, m.c.y + 3 * b),
          P(m.c.x + S * b, m.c.y + 3 * b)
        ]
      )
    };

    return {
      withDual,
      indices,
      tol,
      n1,
      n2,
      b,
      motives,
      selectedMotives,
      aux,
      final,
      inc,
      base,
      duals,
      dualEdges,
      shownFaces: [...shownFaces.values()],
      spatial,
      rows,
      counts,
      vertexInfo,
      internal,
      boundary,
      incomplete,
      torus,
      xrange,
      yrange,
      pass: rows.every(r => r.pass !== false)
    };
  }

  return {
    build,
    dist,
    area,
    cross,
    Grid,
    box,
    LIMIT,
    MAX_FINAL,
    MAX_AUX,
    MAX_ORIGINAL,
    MAX_DUAL
  };
})();

// ============================================================
// TRANSFORMAÇÕES E FAMÍLIAS GEOMÉTRICAS
// ============================================================

const K4 = {
  world(p, v, w, h) {
    return {
      x: v.x + (p.x - w / 2) / v.k,
      y: v.y + (p.y - h / 2) / v.k
    };
  },

  screen(p, v, w, h) {
    return {
      x: w / 2 + (p.x - v.x) * v.k,
      y: h / 2 + (p.y - v.y) * v.k
    };
  },

  fit(faces, w, h) {
    const bb = K3.box(faces.flatMap(f => f.v));

    const k = 0.9 * Math.min(
      w / (bb.x1 - bb.x0),
      h / (bb.y1 - bb.y0)
    );

    return {
      x: (bb.x0 + bb.x1) / 2,
      y: (bb.y0 + bb.y1) / 2,
      k,
      fit: k
    };
  },

  zoom(v, p, factor, w, h) {
    const q = this.world(p, v, w, h);

    const k = Math.max(
      v.fit * 0.15,
      Math.min(v.fit * 20, v.k * factor)
    );

    return {
      ...v,
      k,
      x: q.x - (p.x - w / 2) / k,
      y: q.y - (p.y - h / 2) / k
    };
  },

  orientation(f) {
    const p = f.v[f.angles.indexOf(30)];
    const q = f.v[f.angles.indexOf(60)];
    const r = f.v[f.angles.indexOf(90)];

    const theta = (
      (
        Math.atan2(q.y - p.y, q.x - p.x) *
        180 / Math.PI
      ) % 360 + 360
    ) % 360;

    const direction = (
      Math.round((theta - 30) / 60) % 6 + 6
    ) % 6;

    const chirality = K3.cross(p, q, r) > 0 ? 0 : 1;

    return {
      theta,
      direction,
      chirality,
      family: 2 * direction + chirality
    };
  }
};

// ============================================================
// ESTADO DO EXPLORADOR
// ============================================================

let k4Model;
let k4Canvas;
let k4Root;
let k4Summary;
let k4Inspection;
let k4Diagnostics;
let k4Legend;

let k4N1 = 3;
let k4N2 = 3;
let k4B = 55;

let k4View = { x: 0, y: 0, k: 1, fit: 1 };

let k4WithDual = true;
let k4DiagnosticText = "";

let k4Selected = null;
let k4Gesture = null;

let k4Mode = "setor";
let k4NoiseScale = 0.35;

let k4Colors = new Map();
let k4Orientations = new Map();

let k4Builds = 0;
let k4Caches = 0;
let k4Visible = 0;

const k4Seed = 20261004;
const k4Controls = {};

const k4Defaults = {
  triangles: true,
  hexagons: false,
  centers: false,
  midpoints: false,
  ids: false,
  original: false,
  dual: false,
  vertices: false,
  complete: false,
  auxiliary: false,
  cells: false,
  vectors: false
};

const k4Layers = { ...k4Defaults };

const k4Labels = {
  triangles: "Triângulos",
  hexagons: "Hexágonos auxiliares",
  centers: "Centros auxiliares",
  midpoints: "Pontos médios",
  ids: "Identificadores",
  original: "Tesselação original",
  dual: "Correspondência dual",
  vertices: "Vértices e valências",
  complete: "Encontros completos",
  auxiliary: "Vizinhança adicional",
  cells: "Células fundamentais",
  vectors: "Vetores de translação"
};

const k4Palette = [
  "#F2CE65",
  "#D98236",
  "#319E99",
  "#E6A33C",
  "#65B5AA",
  "#F1DE93"
];

const k4VertexColors = {
  4: "#F2CE65",
  6: "#E98E43",
  12: "#65D3C4"
};

let k4CanvasHost;
let k4Background = '#000000';
let k4Status;
let k4Zoom;
let k4ZoomValue;
let k4PaletteChoice;
let k4BackgroundChoice;
const k4OriginalPalette = [...k4Palette];
const k4Palettes = {
 original:k4OriginalPalette,
 bauhaus:['#E53935','#F2C744','#2463C9','#E53935','#F2C744','#2463C9'],
 oceano:['#087F8C','#5FD5C6','#1976A3','#79BFE0','#305D7A','#A6E8DD'],
 violeta:['#8355BA','#DD81A6','#B2A0E6','#E9B46A','#9864BF','#F0ABAC']
};
function k4Dimensions() {
 const w=Math.max(240,Math.floor(k4CanvasHost ? k4CanvasHost.clientWidth : 900));
 return {w,h:Math.max(340,Math.min(760,Math.round(w*.78)))};
}

// ============================================================
// CACHE CROMÁTICO
// ============================================================

function k4ColorCache() {
  noiseSeed(k4Seed);

  const colors = new Map();

  for (const f of k4Model.final) {
    let c;

    if (k4Mode === "ruido") {
      const n = noise(
        1000 + f.c.x / k4Model.b * k4NoiseScale,
        1000 + f.c.y / k4Model.b * k4NoiseScale,
        17
      );

      const t = Math.max(
        0,
        Math.min(1, (n - 0.25) / 0.5)
      );

      c = t < 0.5
        ? lerpColor(
            color(k4Palette[0]),
            color(k4Palette[1]),
            2 * t
          )
        : lerpColor(
            color(k4Palette[1]),
            color(k4Palette[2]),
            2 * t - 1
          );
    } else {
      const o = k4Orientations.get(f.id);

      const index =
        k4Mode === "setor" ? f.k : o.direction;

      const half =
        k4Mode === "setor" ? f.h : o.chirality;

      c = lerpColor(
        color(k4Palette[index]),
        color("#FFF3CE"),
        half * 0.28
      );
    }

    colors.set(f.id, c);
  }

  k4Colors = colors;
  k4Caches++;

  k4Legend.elt.textContent =
    "Todas as faces são triângulos escalenos retângulos " +
    "congruentes. As cores representam posição ou orientação. " +
    (
      k4Mode === "setor"
        ? "Setor: seis cores; metade 1 recebe uma tonalidade mais clara."
        : k4Mode === "orientacao"
          ? "Orientação: direção da hipotenusa de 30° para 60°; " +
            "a tonalidade distingue as duas imagens por reflexão."
          : "Ruído suave em coordenadas geométricas/b. " +
            `Semente fixa ${k4Seed}; ` +
            `escala ${k4NoiseScale.toFixed(2)}.`
    );
}

// ============================================================
// ATUALIZAÇÃO GEOMÉTRICA E CENTRALIZAÇÃO
// ============================================================

function k4Fit() {
  if (!k4Model) return;

  k4View = K4.fit(k4Model.final, width, height);
  redraw();
}

function k4Rebuild() {
  try {
    if (
      k4Model &&
      k4Model.n1 === k4N1 &&
      k4Model.n2 === k4N2 &&
      k4Model.b === k4B &&
      k4Model.withDual === k4WithDual
    ) {
      k4Selected = null;
      k4ColorCache();
      k4Fit();
      k4Update();
      return;
    }

    const start = performance.now();

    const candidate = K3.build(
      k4N1,
      k4N2,
      k4B,
      k4WithDual
    );

    if (!candidate.pass) throw Error("A nova construção falhou nos testes; a malha anterior foi preservada.");
    k4Model = candidate;
    k4Model.buildMs = performance.now() - start;
    k4Builds++;

    k4DiagnosticText = k4Model.rows.map(r =>
      `${r.name} | ${r.want} | ${r.got} | ` +
      `${r.error ?? "—"} | ${r.tolerance ?? "—"} | ` +
      (
        r.pass === null
          ? "PENDENTE"
          : r.pass
            ? "PASSOU"
            : "FALHOU"
      )
    ).join("\n");

    k4Orientations = new Map(
      k4Model.final.map(f => [
        f.id,
        K4.orientation(f)
      ])
    );

    k4Selected = null;
    k4Gesture = null;

    k4ColorCache();
    k4Fit();
    k4Update();
  } catch (e) {
    k4Summary.elt.textContent = e.message;
    console.error(e);
  }
}

// ============================================================
// SELEÇÃO E INSPEÇÃO
// ============================================================

function k4DualAt(p, faces) {
  return faces.filter(
    f => K3.dist(f.c, p) <= k4Model.b * 1e-7
  );
}

function k4PointText(p) {
  return `(${p.x.toFixed(3)}, ${p.y.toFixed(3)})`;
}

function k4SelectionText() {
  const sel = k4Selected;
  const m = k4Model;

  if (!sel) {
    return (
      "Clique para selecionar; arraste para deslocar; " +
      "use a roda ou o slider de zoom. " +
      "Vértices têm prioridade até 9 pixels."
    );
  }

  if (sel.type === "face") {
    const f = sel.item;
    const o = k4Orientations.get(f.id);

    const lengths = f.v.map(
      (p, k) => K3.dist(p, f.v[(k + 1) % 3])
    );

    let s =
      `${f.id}\n` +
      `Motivo (${f.i},${f.j}); setor ${f.k}; metade ${f.h}.\n` +
      "Hipotenusa orientada 30° → 60°: " +
      `${o.theta.toFixed(3)}°; ` +
      `família ${o.family}; reflexão ${o.chirality}.\n` +
      "Lados na ordem das arestas: " +
      lengths.map(x => x.toFixed(6)).join(", ") +
      ".\n" +
      `Ângulos: ${f.angles.join("°, ")}°. ` +
      `Área: ${K3.area(f.v).toFixed(6)}.\n` +
      f.v.map(
        (p, k) =>
          `Vértice ${f.angles[k]}°: ${k4PointText(p)}`
      ).join("\n");

    if (k4Layers.dual || k4Layers.original) {
      s += "\nCentros originais correspondentes:\n";

      s += f.dual
        ? f.v.map((p, k) => {
            const orig = k4DualAt(
              p,
              f.dual.originalFaces
            )[0];

            return (
              `${f.angles[k]}° → ` +
              (
                orig
                  ? orig.id + " " + k4PointText(orig.c)
                  : "ausente"
              )
            );
          }).join("\n")
        : "Construção dual desativada ou correspondência ausente.";
    }

    return s;
  }

  const v = sel.item;

  let s =
    `Vértice ${v.id}: ${k4PointText(v.p)}\n` +
    `Valência esperada: ${v.expected}; ` +
    `incidências finais observadas: ${v.count}.\n` +
    "Ângulos observados: " +
    v.angles.map(x => x.toFixed(3) + "°").join(", ") +
    ".\n" +
    `Soma angular: ${v.sum.toFixed(6)}°. ` +
    (
      v.complete
        ? "Encontro completo."
        : "Encontro incompleto no recorte; não é uma falha interna."
    ) +
    "\nOrdem cíclica: " +
    v.sequence.join(" → ");

  if (k4Layers.dual || k4Layers.original) {
    const orig = k4DualAt(v.p, m.shownFaces);

    s += "\nCentro original: " +
      (
        orig.length
          ? orig.map(
              f => f.id + " " + k4PointText(f.c)
            ).join("; ")
          : "ausente"
      );
  }

  return s;
}

function k4Update() {
  if (!k4Model) return;

  const m = k4Model;

  k4Summary.elt.textContent =
    `Malha ${m.n1} × ${m.n2}: ` +
    `${m.final.length} triângulos finais; ` +
    `${k4Visible} potencialmente visíveis.\n` +

    `${m.selectedMotives.length} motivos selecionados; ` +
    `${m.motives.length - m.selectedMotives.length} ` +
    "auxiliares adicionais; " +
    `${m.aux.length} triângulos com vizinhança.\n` +

    `Original: ${m.shownFaces.length} polígonos usados, ` +
    `${m.base.faces.length} gerados; ` +
    `${m.duals.length} duais candidatos. ` +
    `Arestas internas ${m.internal}; ` +
    `bordas legítimas ${m.boundary}.\n` +

    `Encontros completos: valência 4 = ${m.counts[4]}, ` +
    `6 = ${m.counts[6]}, 12 = ${m.counts[12]}; ` +
    `incompletos ${m.incomplete}.\n` +

    `Periódico: V=${m.torus.V}, E=${m.torus.E}, ` +
    `F=${m.torus.F}; ` +
    `Euler=${m.torus.V - m.torus.E + m.torus.F}.\n` +

    `Construção original ${m.withDual ? "ativa" : "desativada"}; ` +
    `geração e validação ${m.buildMs.toFixed(1)} ms.\n` +

    `Reconstruções ${k4Builds}; ` +
    `atualizações cromáticas ${k4Caches}. ` +
    (
      m.pass
        ? "TESTES GEOMÉTRICOS PASSARAM"
        : "HÁ FALHAS GEOMÉTRICAS"
    );

  k4Inspection.elt.textContent = k4SelectionText();

  k4Diagnostics.elt.textContent =
    "Teste | Esperado | Obtido | Erro | Tolerância | Estado\n" +
    k4DiagnosticText;
}

function k4Pick(p) {
  const q = K4.world(p, k4View, width, height);

  let closest = null;
  let best = 9 / k4View.k;

  const candidates = k4Model.indices.vertices.query({
    x0: q.x - best,
    x1: q.x + best,
    y0: q.y - best,
    y1: q.y + best
  });

  for (const v of candidates) {
    const d = K3.dist(q, v.p);

    if (d < best) {
      best = d;
      closest = v;
    }
  }

  if (closest) {
    k4Selected = {
      type: "vertex",
      item: closest
    };
  } else {
    const f = k4Model.spatial.query({
      x0: q.x,
      x1: q.x,
      y0: q.y,
      y1: q.y
    }).find(f =>
      f.v.every(
        (v, k) =>
          K3.cross(v, f.v[(k + 1) % 3], q) >=
          -k4Model.b * k4Model.b * 1e-9
      )
    );

    k4Selected = f
      ? { type: "face", item: f }
      : null;
  }

  k4Update();
  redraw();
}

// ============================================================
// NAVEGAÇÃO: CLIQUE, ARRASTO E ZOOM
// ============================================================

function k4BindCamera() {
  const el = k4Canvas.elt;

  const point = e => {
    const r = el.getBoundingClientRect();

    return {
      x: (e.clientX - r.left) * width / r.width,
      y: (e.clientY - r.top) * height / r.height
    };
  };

  el.addEventListener("pointerdown", e => {
    if (k4Gesture || e.button !== 0) return;

    const p = point(e);

    el.setPointerCapture(e.pointerId);

    k4Gesture = {
      id: e.pointerId,
      p,
      view: { ...k4View },
      moved: false
    };

    e.preventDefault();
  });

  el.addEventListener("pointermove", e => {
    const g = k4Gesture;

    if (!g || g.id !== e.pointerId) return;

    const p = point(e);
    const dx = p.x - g.p.x;
    const dy = p.y - g.p.y;

    if (Math.hypot(dx, dy) > 4) {
      g.moved = true;
    }

    if (g.moved) {
      k4View = {
        ...g.view,
        x: g.view.x - dx / g.view.k,
        y: g.view.y - dy / g.view.k
      };

      redraw();
    }

    e.preventDefault();
  });

  el.addEventListener("pointerup", e => {
    const g = k4Gesture;

    if (!g || g.id !== e.pointerId) return;

    const p = point(e);
    k4Gesture = null;

    if (el.hasPointerCapture(e.pointerId)) {
      el.releasePointerCapture(e.pointerId);
    }

    if (
      !g.moved &&
      p.x >= 0 &&
      p.x <= width &&
      p.y >= 0 &&
      p.y <= height
    ) {
      k4Pick(p);
    }
  });

  el.addEventListener("pointercancel", () => {
    k4Gesture = null;
  });

  el.addEventListener("lostpointercapture", () => {
    k4Gesture = null;
  });

  el.addEventListener("wheel", e => {
    e.preventDefault();

    if (k4Gesture) return;

    const delta = e.deltaY * (
      e.deltaMode === 1
        ? 16
        : e.deltaMode === 2
          ? height
          : 1
    );

    k4View = K4.zoom(
      k4View,
      point(e),
      Math.exp(-delta * 0.001),
      width,
      height
    );

    redraw();
  }, { passive: false });
}

// ============================================================
// INTERFACE E REINÍCIO
// ============================================================

function k4Reset() {
  k4N1 = 3;
  k4N2 = 3;
  k4B = 55;

  k4Mode = "setor";
  k4NoiseScale = 0.35;
  k4WithDual = true;

  k4Controls.generate.checked(true);

  for (
    const [key, value] of [
      ["n1", 3],
      ["n2", 3],
      ["b", 55],
      ["noise", 0.35]
    ]
  ) {
    k4Controls[key].s.value(value);
    k4Controls[key].v.elt.textContent = String(value);
  }

  k4Controls.mode.value(k4Mode);

  for (const key of Object.keys(k4Layers)) {
    k4Layers[key] = k4Defaults[key];
    k4Controls[key].checked(k4Layers[key]);
  }

  k4Rebuild();
}

// INTERFACE LATERAL — o modelo, as incidências e os testes originais são preservados.
function setup() {
 angleMode(RADIANS);pixelDensity(1);noLoop();
 const style=document.createElement('style');style.textContent=`
 *{box-sizing:border-box}body{margin:0;background:#0b1019;color:#f5f7fa;font:16px/1.6 system-ui,sans-serif}button,input,select{font:inherit}main{max-width:1500px;margin:auto;padding:28px}header{margin-bottom:22px}h1{font-size:clamp(28px,3vw,42px);line-height:1.15;margin:8px 0 12px;letter-spacing:-.03em}h2{font-size:22px;margin:0 0 14px}h3{font-size:17px;margin:0 0 10px}.eyebrow{color:#6edacb;letter-spacing:.13em;text-transform:uppercase;font-size:13px}p{margin:8px 0 14px}.muted,.hint{color:#bdc8da}.hint{font-size:14px}.workspace{display:grid;grid-template-columns:minmax(0,1fr) 310px;gap:18px;align-items:start}.stage{min-width:0;overflow:hidden;border:1px solid #344258;border-radius:14px;background:#000;position:sticky;top:16px}.stage canvas{display:block;max-width:100%;height:auto!important;touch-action:none}.caption{padding:12px 16px;background:#131d2c;font-size:14px;color:#d1dbeb}.controls,.card{background:#131d2c;border:1px solid #344258;padding:20px;border-radius:14px;min-width:0}.group+.group{border-top:1px solid #344258;margin-top:18px;padding-top:18px}.field{display:block;font-size:14px;margin:12px 0}.field input[type=range]{display:block;width:100%;accent-color:#6edacb}.field output{color:#6edacb;font-variant-numeric:tabular-nums;float:right}button,select{color:#fff;background:#223048;border:1px solid #4a5973;border-radius:8px;padding:9px 12px}button{cursor:pointer}button:hover{background:#344866}button:focus-visible,select:focus-visible,input:focus-visible,summary:focus-visible{outline:3px solid #6edacb;outline-offset:3px}select{width:100%;appearance:none;padding-right:28px;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='m1 1 5 5 5-5' fill='none' stroke='white' stroke-width='2'/%3E%3C/svg%3E");background-position:right 10px center;background-repeat:no-repeat}input[type=checkbox]{accent-color:#6edacb}.buttons{display:flex;gap:8px;flex-wrap:wrap}.buttons button{flex-grow:1}.below{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-top:18px}.wide{grid-column:1/-1}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.7 ui-monospace,monospace}.scroll{overflow:auto;max-height:380px}.notice{color:#f7ce79}.status{border-left:3px solid #6edacb;padding-left:12px}summary{cursor:pointer;font-weight:600}.explore li{margin:12px 0}a{color:#6edacb}footer{padding-top:24px;font-size:14px;color:#bdc8da}@media(max-width:850px){main{padding:16px}.workspace,.below{grid-template-columns:1fr}.wide{grid-column:auto}.controls{padding:16px}.stage{position:static}}
 `;document.head.appendChild(style);
 const el=(tag,parent,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;if(parent)parent.appendChild(e);return e;};
 const main=el('main',document.body),head=el('header',main);el('div',head,'Geometria • exploração interativa','eyebrow');el('h1',head,'Tesselação - Kirsrhombille');
 el('p',head,'Investigue triângulos de 30°, 60° e 90°, suas reflexões e os encontros de 4, 6 e 12 peças. Revele a construção dual e explore a periodicidade da malha.','muted');
 const work=el('div',main,null,'workspace'),stage=el('div',work,null,'stage');k4CanvasHost=el('div',stage);k4Root=createDiv().parent(main);k4Root.addClass('below');
 const d=k4Dimensions();k4Canvas=createCanvas(d.w,d.h);k4Canvas.parent(k4CanvasHost);k4Canvas.elt.setAttribute('role','img');k4Canvas.elt.setAttribute('aria-label','Tesselação Kisrhombille. Clique em um triângulo ou vértice para inspecionar.');
 el('div',stage,'Arraste para deslocar • use a roda para ampliar • clique para selecionar.','caption');
 const aside=el('aside',work,null,'controls');aside.setAttribute('aria-label','Controles da tesselação');
 const group=t=>{const g=el('section',aside,null,'group');el('h3',g,t);return g;};
 const button=(parent,label,fn)=>createButton(label).parent(parent).mousePressed(fn);
 const slider=(parent,key,label,min,max,value,step,fn,commit=false)=>{
  const l=el('label',parent,label,'field'),v=createElement('output',String(value)).parent(l),input=createSlider(min,max,value,step).parent(l);input.elt.setAttribute('aria-label',label);
  input.input(()=>{v.elt.textContent=input.value();if(!commit)fn(+input.value());});if(commit)input.changed(()=>fn(+input.value()));k4Controls[key]={s:input,v};return input;
 };
 const select=(parent,label,opts,value,fn)=>{const l=el('label',parent,label,'field'),e=createSelect().parent(l);e.elt.setAttribute('aria-label',label);opts.forEach(([v,t])=>e.option(t,v));e.selected(value);e.changed(()=>fn(e.value()));return e;};
 const mg=group('Malha');slider(mg,'n1','Motivos em t₁ (N₁)',1,8,3,1,x=>{k4N1=x;k4Rebuild();},true);slider(mg,'n2','Motivos em t₂ (N₂)',1,8,3,1,x=>{k4N2=x;k4Rebuild();},true);slider(mg,'b','Cateto menor b (u.g.)',10,150,55,1,x=>{k4B=x;k4Rebuild();},true);
 el('p',mg,'N₁ e N₂ inteiros de 1 a 8; b de 10 a 150, passo 1. Aplicados ao soltar o controle. Até 768 triângulos finais.','hint');
 const vg=group('Câmera');const zl=el('label',vg,'Zoom da câmera','field');k4ZoomValue=el('output',zl,'1 ×');k4Zoom=createSlider(.15,20,1,.01).parent(zl);k4Zoom.elt.setAttribute('aria-label','Zoom da câmera');k4Zoom.input(()=>{k4View=K4.zoom(k4View,{x:width/2,y:height/2},(+k4Zoom.value()*k4View.fit)/k4View.k,width,height);redraw();});
 const vb=el('div',vg,null,'buttons');button(vb,'Centralizar',k4Fit);button(vb,'Limpar seleção',()=>{k4Selected=null;k4Update();redraw();});el('p',vg,'A câmera não altera o modelo. A construção é estática: não há tempo físico ou reprodução.','hint');
 const cg=group('Cores');k4PaletteChoice=select(cg,'Paleta',[['original','Original'],['bauhaus','Bauhaus'],['oceano','Oceano'],['violeta','Violeta']],'original',v=>{k4Palette.splice(0,6,...k4Palettes[v]);k4ColorCache();k4Update();redraw();});
 k4Controls.mode=select(cg,'Regra de coloração',[['setor','Setor e metade'],['orientacao','Orientação e reflexão'],['ruido','Ruído suave']],k4Mode,v=>{k4Mode=v;k4ColorCache();k4Update();redraw();});
 slider(cg,'noise','Escala do ruído',.02,2,.35,.01,x=>{k4NoiseScale=x;k4ColorCache();k4Update();redraw();});
 k4BackgroundChoice=select(cg,'Fundo',[['#000000','Preto'],['#101b2c','Azul profundo']],'#000000',v=>{k4Background=v;redraw();});
 const lg=group('Camadas');const generate=createCheckbox('Gerar original e validar dual',true).parent(lg).class('field');k4Controls.generate=generate;
 generate.changed(()=>{k4WithDual=generate.checked();if(!k4WithDual){for(const k of ['original','dual']){k4Layers[k]=false;k4Controls[k].checked(false);}}k4Rebuild();});
 for(const key of Object.keys(k4Layers)){const c=createCheckbox(k4Labels[key],k4Layers[key]).parent(lg).class('field');k4Controls[key]=c;c.changed(()=>{if(['original','dual'].includes(key)&&c.checked()&&!k4WithDual){c.checked(false);k4Status.textContent='Ative “Gerar original e validar dual” para usar esta camada.';return;}k4Layers[key]=c.checked();k4Update();redraw();});}
 const tg=group('Ferramentas'),tb=el('div',tg,null,'buttons');button(tb,'Exportar PNG',k5ExportPNG);button(tb,'Diagnóstico TXT',k5ExportTXT);button(tg,'Restaurar configuração',()=>{k4Palette.splice(0,6,...k4OriginalPalette);k4PaletteChoice.selected('original');k4Background='#000000';k4BackgroundChoice.selected(k4Background);k4Status.textContent='';k4Reset();});
 el('p',tg,'PNG: apenas a vista atual, com camadas e seleção. TXT: verificações da malha inteira.','hint');
 const info=el('section',k4Root.elt,null,'card wide');el('h2',info,'Parâmetros e verificações');k4Status=el('p',info,null,'notice');k4Status.setAttribute('role','status');k4Summary=createElement('pre').parent(info);el('p',info,'Unidades geométricas arbitrárias (u.g.); áreas em u.g.². Na convenção do sketch original, y cresce para baixo e ângulos positivos aparecem no sentido horário.','hint');
 const details=el('details',info);el('summary',details,'Diagnóstico geométrico completo');k4Diagnostics=createElement('pre').parent(details).class('scroll');
 const pick=el('section',k4Root.elt,null,'card wide');el('h2',pick,'Seleção e propriedades');const pb=el('div',pick,null,'buttons');button(pb,'Selecionar triângulo',()=>{k4Selected={type:'face',item:k4Model.final[0]};k4Update();redraw();});
 [4,6,12].forEach(n=>button(pb,'Encontro de '+n,()=>{const v=[...k4Model.vertexInfo.values()].find(v=>v.complete&&v.expected===n);if(v){k4Selected={type:'vertex',item:v};k4Status.textContent='';k4Update();redraw();}else{k4Status.textContent='Este recorte não possui encontro completo de '+n+' peças. Aumente N₁ ou N₂.';}}));k4Inspection=createElement('pre').parent(pick);
 const math=el('section',k4Root.elt,null,'card');el('h2',math,'Geometria e periodicidade');
 el('p',math,'A tesselação Kisrhombille utiliza triângulos retângulos congruentes de ângulos 30°, 60° e 90°. Cada hexágono regular é dividido em 12 triângulos, por segmentos que ligam seu centro aos vértices e aos pontos médios.');
 el('pre',math,'Catetos: b e √3 b; hipotenusa: 2b\nÁrea do triângulo: √3 b²/2\nÁrea do motivo: 6√3 b²\nNúmero de triângulos: 12N₁N₂\nt₁ = (2√3 b, 0)\nt₂ = (√3 b, 3b)\n|det(t₁,t₂)| = 6√3 b²');
 el('p',math,'No interior, os encontros têm valências 4, 6 e 12: 4 × 90° = 6 × 60° = 12 × 30° = 360°. Um asterisco marca encontros incompletos na borda do recorte.');
 el('p',math,'Na construção dual, os vértices de 90°, 60° e 30° correspondem aos centros de quadrados, hexágonos e dodecágonos da malha original. Os testes duais ficam pendentes quando a geração da original é desativada.');
 k4Legend=createP().parent(math).class('hint');
 const exp=el('section',k4Root.elt,null,'card');el('h2',exp,'Propostas de exploração');const list=el('ol',exp,null,'explore');[
 'Altere b e selecione um triângulo. Compare catetos e hipotenusa; confirme a razão 1 : √3 : 2 e observe que dobrar b quadruplica a área.',
 'Use os botões de encontros de 4, 6 e 12 peças e ative “Vértices e valências”. Confira a soma angular e compare com os encontros incompletos da borda.',
 'Alterne “Setor e metade” e “Orientação e reflexão”. Compare as metades de um mesmo setor e investigue a reflexão na reta que passa pelo centro e pelo ponto médio.',
 'Ative células e vetores. Altere N₁ e N₂, verifique 12N₁N₂ e compare a área do motivo com |det(t₁,t₂)|; mude zoom e paleta e confirme as medidas.',
 'Ative a tesselação original e a correspondência dual. Selecione um triângulo e identifique os centros dos polígonos associados aos seus vértices de 90°, 60° e 30°.'
 ].forEach(t=>el('li',list,t));
 const footer=el('footer',main);el('span',footer,'Adaptação do sketch KirsrhombilleCellExtension_Consolidado • ');const link=el('a',footer,'Construção original');link.href='https://editor.p5js.org/ppbr/sketches/yQ4e5t9zV';link.target='_blank';link.rel='noopener';
 k4BindCamera();k4Rebuild();
}

// ============================================================
// VISUALIZAÇÃO — GEOMETRIA E MARCADORES NO CANVAS
// ============================================================

function k4Poly(v) {
  beginShape();

  for (const p of v) {
    vertex(p.x, p.y);
  }

  endShape(CLOSE);
}

function k4Mark(p, label, c) {
  fill(c);
  stroke("#000");
  strokeWeight(1 / k4View.k);

  circle(p.x, p.y, 7 / k4View.k);

  if (label) {
    noStroke();
    fill(c);

    textAlign(LEFT, BASELINE);
    textSize(11 / k4View.k);

    text(
      label,
      p.x + 6 / k4View.k,
      p.y - 6 / k4View.k
    );
  }
}

function k4Arrow(p, q, label, c) {
  const u = {
    x: q.x - p.x,
    y: q.y - p.y
  };

  const a = Math.atan2(u.y, u.x);
  const r = 9 / k4View.k;

  stroke(c);
  strokeWeight(2 / k4View.k);

  line(p.x, p.y, q.x, q.y);

  for (const sign of [-1, 1]) {
    line(
      q.x,
      q.y,
      q.x - r * Math.cos(a + sign * 0.45),
      q.y - r * Math.sin(a + sign * 0.45)
    );
  }

  k4Mark(
    {
      x: (p.x + q.x) / 2,
      y: (p.y + q.y) / 2
    },
    label,
    c
  );
}

function draw() {
  background(k4Background);
  if(k4Zoom){k4Zoom.value(k4View.k/k4View.fit);k4ZoomValue.textContent=(k4View.k/k4View.fit).toFixed(2)+" ×";}

  if (!k4Model) return;

  const m = k4Model;

  const A = K4.world(
    { x: 0, y: 0 },
    k4View,
    width,
    height
  );

  const B = K4.world(
    { x: width, y: height },
    k4View,
    width,
    height
  );

  const visible = m.spatial.query({
    x0: A.x,
    x1: B.x,
    y0: A.y,
    y1: B.y
  });

  k4Visible = visible.length;

  const viewBox = {
    x0: A.x - 20 / k4View.k,
    x1: B.x + 20 / k4View.k,
    y0: A.y - 20 / k4View.k,
    y1: B.y + 20 / k4View.k
  };

  const nearMotives = m.indices.motives.query(viewBox);
  const nearVertices = m.indices.vertices.query(viewBox);
  const nearOriginal = m.indices.original.query(viewBox);

  push();

  translate(width / 2, height / 2);
  scale(k4View.k);
  translate(-k4View.x, -k4View.y);

  if (k4Layers.triangles) {
    for (const f of visible) {
      fill(k4Colors.get(f.id));
      stroke("#151515");
      strokeWeight(1 / k4View.k);

      k4Poly(f.v);
    }
  }

  if (k4Layers.auxiliary) {
    noFill();
    stroke("#777");
    strokeWeight(1 / k4View.k);

    nearMotives
      .filter(x => !x.selected)
      .forEach(x => k4Poly(x.v));
  }

  if (k4Layers.original) {
    noFill();
    strokeWeight(1.4 / k4View.k);

    for (const f of nearOriginal) {
      stroke(
        f.type === "D"
          ? "#FFC45B"
          : f.type === "H"
            ? "#70E2D0"
            : "#FFF"
      );

      k4Poly(f.v);
    }
  }

  if (k4Layers.hexagons) {
    noFill();
    stroke("#FFF");
    strokeWeight(2 / k4View.k);

    nearMotives
      .filter(x => x.selected)
      .forEach(x => k4Poly(x.v));
  }

  if (k4Layers.dual) {
    stroke("#FF69C6");
    strokeWeight(2 / k4View.k);

    for (const e of m.indices.dual.query(viewBox)) {
      line(e.p.x, e.p.y, e.q.x, e.q.y);
    }

    for (const f of m.indices.centers.query(viewBox)) {
      k4Mark(f.c, f.type, "#FF69C6");
    }
  }

  if (k4Layers.cells) {
    const b = m.b;
    const s = Math.sqrt(3);

    noFill();
    stroke("#BA9AF5");
    strokeWeight(1.5 / k4View.k);

    for (const x of m.indices.cells.query(viewBox)) {
      const p = x.c;

      k4Poly([
        p,
        { x: p.x + 2 * s * b, y: p.y },
        { x: p.x + 3 * s * b, y: p.y + 3 * b },
        { x: p.x + s * b, y: p.y + 3 * b }
      ]);
    }
  }

  if (k4Layers.vectors) {
    const f =
      k4Selected?.type === "face"
        ? k4Selected.item
        : null;

    const p = f ? f.origin : { x: 0, y: 0 };
    const b = m.b;
    const s = Math.sqrt(3);

    k4Arrow(
      p,
      { x: p.x + 2 * s * b, y: p.y },
      "t₁",
      "#F2CE65"
    );

    k4Arrow(
      p,
      { x: p.x + s * b, y: p.y + 3 * b },
      "t₂",
      "#65D3C4"
    );
  }

  if (k4Layers.centers) {
    nearMotives
      .filter(x => x.selected)
      .forEach(x =>
        k4Mark(
          x.c,
          `C(${x.i},${x.j})`,
          "#FFF"
        )
      );
  }

  if (k4Layers.midpoints) {
    for (const v of nearVertices) {
      if (v.deg === 90) {
        k4Mark(v.p, "M", "#FF69C6");
      }
    }
  }

  if (k4Layers.vertices || k4Layers.complete) {
    for (const v of nearVertices) {
      if (!k4Layers.vertices && !v.complete) continue;

      if (k4Layers.complete && v.complete) {
        noFill();
        stroke(k4VertexColors[v.expected]);
        strokeWeight(2 / k4View.k);

        circle(v.p.x, v.p.y, 14 / k4View.k);
      }

      k4Mark(
        v.p,
        String(v.expected) + (v.complete ? "" : "*"),
        k4VertexColors[v.expected]
      );
    }
  }

  if (k4Layers.ids) {
    fill("#FFF");
    noStroke();
    textAlign(CENTER, CENTER);
    textSize(9 / k4View.k);

    visible.forEach(f =>
      text(
        `${f.i},${f.j},${f.k},${f.h}`,
        f.c.x,
        f.c.y
      )
    );
  }

  if (k4Selected?.type === "face") {
    const f = k4Selected.item;

    noFill();
    stroke("#FFF");
    strokeWeight(3 / k4View.k);

    k4Poly(f.v);

    f.v.forEach((p, k) =>
      k4Mark(p, f.angles[k] + "°", "#FFF")
    );

    if (k4Layers.dual && f.dual) {
      for (const orig of f.dual.originalFaces) {
        k4Mark(orig.c, orig.type, "#FF69C6");
      }

      k4Mark(
        m.base.inc.points[f.dual.source],
        "v original",
        "#FF69C6"
      );
    }
  }

  if (k4Selected?.type === "vertex") {
    const v = k4Selected.item;

    const entries = m.inc.vertices
      .get(v.id)
      .filter(e => e.f.selected);

    noFill();
    stroke("#FFF");
    strokeWeight(2 / k4View.k);

    entries.forEach(e => k4Poly(e.f.v));

    k4Mark(
      v.p,
      v.expected + (v.complete ? "" : "*"),
      "#FFF"
    );
  }

  pop();

  k4Update();
}

function windowResized() {
 const dimensions=k4Dimensions();resizeCanvas(dimensions.w,dimensions.h,true);
 k4Gesture=null;redraw(); // preserva centro e escala; não reconstrói a malha.
}

// ============================================================
// EXPORTAÇÃO
// ============================================================

function k5Report() {
  k4Update();

  return [
    "KISRHOMBILLE CONSOLIDADA",

    "Data: " + new Date().toISOString(),

    "Cores: " + k4Mode +
    "; escala ruido: " + k4NoiseScale +
    "; semente: " + k4Seed,

    "Camera: " + JSON.stringify(k4View),

    "Camadas: " + JSON.stringify(k4Layers),

    k4Summary.elt.textContent,
    k4Inspection.elt.textContent,
    k4Diagnostics.elt.textContent,

    "Limites: N1,N2 <= 8; finais <= 768; " +
    "diretos <= 1200; originais <= 800; " +
    "candidatos duais <= 1400.",

    "Testes do painel: numericos. " +
    "Testes reais de interacao e exportacao " +
    "devem ser verificados no navegador."
  ].join("\n\n");
}

function k5ExportPNG() {
 draw();
 k4Canvas.elt.toBlob(blob=>{
  if(!blob){k4Status.textContent='Não foi possível exportar o PNG.';return;}
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='kirsrhombille_vista.png';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
  k4Status.textContent='PNG exportado: vista atual do canvas.';
 },'image/png');
}

function k5ExportTXT() {
  const blob = new Blob(
    [k5Report()],
    { type: "text/plain;charset=utf-8" }
  );

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");

  a.href = url;
  a.download = "kisrhombille_consolidado.txt";

  document.body.appendChild(a);
  a.click();
  a.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}