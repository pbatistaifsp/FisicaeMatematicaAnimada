new p5((p) => {
  // ==========================================================
  // 1. CONSTANTES E TOLERÂNCIAS
  // ==========================================================

  const S = 100;
  const SQ3 = Math.sqrt(3);
  const A = SQ3 * S / 2;

  const MAX_N = 10;
  const MAX_FACES = 300;
  const MAX_AUX = 432;

  const EL = S * 1e-8;
  const EA = S * S * 1e-8;
  const ET = 1e-8;
  const EUNION = 10 * EA;

  const templates = [
    [[0, 0], [2, 0], [1, 1], [-1, 1]],
    [[0, 0], [-1, 1], [-2, 0], [-1, -1]],
    [[0, 0], [-1, -1], [1, -1], [2, 0]]
  ];

  const seeds = [
    [0, 0, 3],
    [1, 1, 3],
    [2, 2, 6]
  ];

  const layers = {
    aux: false,
    centers: false,
    edges: true,
    faces: true,
    debug: false,
    vertices: false,
    cells: false,
    vectors: false,
    meetings: false
  };

  let model;
  let root;
  let layout;
  let information;
  let report;
  let notice;

  const sliders = [];
  const values = [];

  const stats = {
    builds: 0,
    buildMs: 0
  };

  let pendingFrame = null;

  // ==========================================================
  // 2. GEOMETRIA
  // Eixo geométrico y positivo para cima.
  // Ângulos em radianos.
  // ==========================================================

  const sub = (a, b) => ({
    x: a.x - b.x,
    y: a.y - b.y
  });

  const cross = (a, b) =>
    a.x * b.y - a.y * b.x;

  const dot = (a, b) =>
    a.x * b.x + a.y * b.y;

  const length = (a, b) =>
    Math.hypot(a.x - b.x, a.y - b.y);

  const uvPoint = (u, v) => ({
    x: S * u / 2,
    y: SQ3 * S * v / 2,
    u,
    v,
    id: `${u},${v}`
  });

  const edgeId = (a, b) =>
    [a.id, b.id].sort().join("|");

  const faceId = points =>
    points.map(q => q.id).sort().join("|");

  const average = points => ({
    x: points.reduce((sum, q) => sum + q.x, 0) / points.length,
    y: points.reduce((sum, q) => sum + q.y, 0) / points.length
  });

  const area = points =>
    points.reduce(
      (sum, q, k) =>
        sum + cross(q, points[(k + 1) % points.length]),
      0
    ) / 2;

  const expectedArea = n =>
    n === 3
      ? SQ3 * A * A / 4
      : 3 * SQ3 * A * A / 2;

  const expectedAngle = n =>
    n === 3 ? Math.PI / 3 : 2 * Math.PI / 3;

  function angleAt(points, k) {
    const n = points.length;

    const u = sub(
      points[(k + n - 1) % n],
      points[k]
    );

    const v = sub(
      points[(k + 1) % n],
      points[k]
    );

    const denominator =
      Math.hypot(u.x, u.y) *
      Math.hypot(v.x, v.y);

    if (!(denominator > 0)) return NaN;

    return Math.acos(
      Math.max(
        -1,
        Math.min(1, dot(u, v) / denominator)
      )
    );
  }

  function metrics(points) {
    const n = points.length;

    return {
      finite: points.every(q =>
        Number.isFinite(q.x) &&
        Number.isFinite(q.y)
      ),

      area: area(points),

      convex: points.every((q, k) =>
        cross(
          sub(points[(k + 1) % n], q),
          sub(
            points[(k + 2) % n],
            points[(k + 1) % n]
          )
        ) > EA
      ),

      sideError: Math.max(
        ...points.map((q, k) =>
          Math.abs(
            length(q, points[(k + 1) % n]) - A
          )
        )
      ),

      angleError: Math.max(
        ...points.map((q, k) =>
          Math.abs(
            angleAt(points, k) - expectedAngle(n)
          )
        )
      )
    };
  }

  function bounds(points) {
    return {
      xmin: Math.min(...points.map(q => q.x)),
      xmax: Math.max(...points.map(q => q.x)),
      ymin: Math.min(...points.map(q => q.y)),
      ymax: Math.max(...points.map(q => q.y))
    };
  }

  // ==========================================================
  // 3. INTERSEÇÃO DE POLÍGONOS CONVEXOS
  // ==========================================================

  function clipConvex(subject, boundary) {
    let output = subject.map(q => ({
      x: q.x,
      y: q.y
    }));

    for (
      let k = 0;
      k < boundary.length && output.length;
      k++
    ) {
      const a = boundary[k];
      const b = boundary[(k + 1) % boundary.length];
      const edge = sub(b, a);

      const input = output;
      output = [];

      let previous = input[input.length - 1];
      let dp = cross(edge, sub(previous, a));

      for (const current of input) {
        const dc = cross(edge, sub(current, a));

        const previousInside = dp >= 0;
        const currentInside = dc >= 0;

        if (previousInside !== currentInside) {
          const t = dp / (dp - dc);

          output.push({
            x: previous.x + t * (current.x - previous.x),
            y: previous.y + t * (current.y - previous.y)
          });
        }

        if (currentInside) output.push(current);

        previous = current;
        dp = dc;
      }
    }

    return output;
  }

  function overlapArea(pointsA, pointsB) {
    const intersection = clipConvex(pointsA, pointsB);

    return intersection.length >= 3
      ? Math.abs(area(intersection))
      : 0;
  }

  // ==========================================================
  // 4. TOPOLOGIA E INCIDÊNCIAS
  // ==========================================================

  function topology(faces) {
    const edges = new Map();
    const vertices = new Map();

    for (const face of faces) {
      face.points.forEach((q, k) => {
        if (!vertices.has(q.id)) {
          vertices.set(q.id, {
            point: q,
            incidences: []
          });
        }

        vertices.get(q.id).incidences.push({
          face,
          index: k
        });

        const next =
          face.points[(k + 1) % face.points.length];

        const id = edgeId(q, next);

        if (!edges.has(id)) {
          edges.set(id, {
            id,
            a: q,
            b: next,
            faces: []
          });
        }

        edges.get(id).faces.push(face.id);
      });
    }

    return { edges, vertices };
  }

  // ==========================================================
  // 5. REFERÊNCIA GEOMÉTRICA INDEPENDENTE
  // ==========================================================

  function referenceFace(i, j, r) {
    const [u, v, n] = seeds[r];

    const origin = uvPoint(
      u + 3 * i,
      v + i + 2 * j
    );

    const radius = n === 3 ? S / 2 : A;

    const phase =
      r === 0
        ? Math.PI / 3
        : r === 1
          ? 0
          : Math.PI / 6;

    let residual = 0;

    const points = Array.from({ length: n }, (_, k) => {
      const theta = phase + 2 * Math.PI * k / n;

      const x = origin.x + radius * Math.cos(theta);
      const y = origin.y + radius * Math.sin(theta);

      const U = Math.round(8 * x / S);
      const V = Math.round(8 * y / (SQ3 * S));

      residual = Math.max(
        residual,
        Math.hypot(
          x - S * U / 8,
          y - SQ3 * S * V / 8
        )
      );

      return {
        x,
        y,
        id: `${U},${V}`
      };
    });

    return {
      id: `C(${i},${j})P${r}`,
      i,
      j,
      r,
      source: origin.id,
      points,
      center: average(points),
      box: bounds(points),
      residual
    };
  }

  // ==========================================================
  // 6. RHOMBILLE AUXILIAR, CONSTRUÇÃO DUAL E MALHA
  // ==========================================================

  function build(n1, n2) {
    const started = performance.now();

    if (
      !Number.isInteger(n1) ||
      !Number.isInteger(n2) ||
      n1 < 1 ||
      n2 < 1 ||
      n1 > MAX_N ||
      n2 > MAX_N ||
      3 * n1 * n2 > MAX_FACES ||
      3 * (n1 + 2) * (n2 + 2) > MAX_AUX
    ) {
      throw Error("Parâmetros fora dos limites de construção.");
    }

    const result = {
      n1,
      n2,
      rhombi: [],
      stars: new Map(),
      faces: [],
      reference: [],
      missing: [],
      tests: []
    };

    // Uma célula auxiliar ao redor de cada lado da região.
    for (let i = -1; i <= n1; i++) {
      for (let j = -1; j <= n2; j++) {
        templates.forEach((template, r) => {
          const points = template.map(([u, v]) =>
            uvPoint(u + 3 * i, v + i + 2 * j)
          );

          const U = points.reduce(
            (sum, q) => sum + q.u,
            0
          );

          const V = points.reduce(
            (sum, q) => sum + q.v,
            0
          );

          const center = {
            x: S * U / 8,
            y: SQ3 * S * V / 8,
            id: `${U},${V}`
          };

          const rhomb = {
            id: `C(${i},${j})R${r}`,
            i,
            j,
            r,
            points,
            center
          };

          result.rhombi.push(rhomb);

          points.forEach(q => {
            if (!result.stars.has(q.id)) {
              result.stars.set(q.id, {
                point: q,
                rhombi: []
              });
            }

            result.stars.get(q.id).rhombi.push(rhomb);
          });
        });
      }
    }

    for (let i = 0; i < n1; i++) {
      for (let j = 0; j < n2; j++) {
        seeds.forEach(([u, v, n], r) => {
          const id = `C(${i},${j})P${r}`;

          const source =
            `${u + 3 * i},${v + i + 2 * j}`;

          result.reference.push(referenceFace(i, j, r));

          const star = result.stars.get(source);

          if (!star || star.rhombi.length !== n) {
            result.missing.push({
              id,
              source,
              expected: n,
              obtained: star ? star.rhombi.length : 0
            });

            return;
          }

          const ordered = [...star.rhombi].sort((a, b) =>
            Math.atan2(
              a.center.y - star.point.y,
              a.center.x - star.point.x
            ) -
            Math.atan2(
              b.center.y - star.point.y,
              b.center.x - star.point.x
            )
          );

          const points = ordered.map(rhomb => ({
            ...rhomb.center,
            rhombId: rhomb.id
          }));

          if (area(points) < 0) points.reverse();

          result.faces.push({
            id,
            i,
            j,
            r,
            source,
            points,
            center: average(points),
            box: bounds(points),
            metrics: metrics(points)
          });
        });
      }
    }

    result.actualTopology = topology(result.faces);
    result.referenceTopology = topology(result.reference);

    diagnose(result);

    result.triangles = result.faces.filter(
      face => face.points.length === 3
    ).length;

    result.hexagons =
      result.faces.length - result.triangles;

    stats.builds++;
    stats.buildMs = performance.now() - started;

    return result;
  }

  // ==========================================================
  // 7. CANDIDATOS ESPACIAIS PARA INTERSEÇÃO
  // ==========================================================

  function spatialPairs(faces) {
    const grid = new Map();
    const pairs = new Set();
    const step = 2 * A;

    faces.forEach((face, k) => {
      const b = face.box;

      for (
        let x = Math.floor(b.xmin / step);
        x <= Math.floor(b.xmax / step);
        x++
      ) {
        for (
          let y = Math.floor(b.ymin / step);
          y <= Math.floor(b.ymax / step);
          y++
        ) {
          const id = `${x},${y}`;

          if (!grid.has(id)) grid.set(id, []);

          const list = grid.get(id);

          list.forEach(index =>
            pairs.add(`${index},${k}`)
          );

          list.push(k);
        }
      }
    });

    return [...pairs].map(id =>
      id.split(",").map(Number)
    );
  }

  // ==========================================================
  // 8. VALIDAÇÃO DA MALHA INTEIRA
  // ==========================================================

  function diagnose(result) {
    const test = (
      name,
      expected,
      obtained,
      error,
      tolerance,
      ok,
      warning = false
    ) => {
      result.tests.push({
        name,
        expected,
        obtained,
        error,
        tolerance,
        state: warning ? "AVISO" : ok ? "OK" : "FALHA"
      });
    };

    const count = (name, expected, obtained) =>
      test(
        name,
        expected,
        obtained,
        Math.abs(expected - obtained),
        0,
        expected === obtained
      );

    const maximum = (name, tolerance, obtained) =>
      test(
        name,
        0,
        obtained,
        obtained,
        tolerance,
        Number.isFinite(obtained) && obtained <= tolerance
      );

    const maxima = fn =>
      result.faces.length
        ? Math.max(...result.faces.map(fn))
        : Infinity;

    const n = result.n1 * result.n2;

    count(
      "Triângulos",
      2 * n,
      result.faces.filter(f => f.points.length === 3).length
    );

    count(
      "Hexágonos",
      n,
      result.faces.filter(f => f.points.length === 6).length
    );

    count("Faces finais", 3 * n, result.faces.length);

    count(
      "Losangos auxiliares",
      3 * (result.n1 + 2) * (result.n2 + 2),
      result.rhombi.length
    );

    count(
      "Encontros selecionados incompletos",
      0,
      result.missing.length
    );

    count(
      "Peças não finitas",
      0,
      result.faces.filter(f => !f.metrics.finite).length
    );

    count(
      "Peças não convexas",
      0,
      result.faces.filter(f => !f.metrics.convex).length
    );

    count(
      "Áreas nulas ou orientação incorreta",
      0,
      result.faces.filter(f => !(f.metrics.area > EA)).length
    );

    count(
      "Faces duplicadas",
      0,
      result.faces.length -
        new Set(result.faces.map(f => faceId(f.points))).size
    );

    maximum(
      "Maior erro de lado",
      EL,
      maxima(f => f.metrics.sideError)
    );

    maximum(
      "Maior erro angular em radianos",
      ET,
      maxima(f => f.metrics.angleError)
    );

    maximum(
      "Maior erro de área individual",
      EA,
      maxima(f =>
        Math.abs(
          f.metrics.area - expectedArea(f.points.length)
        )
      )
    );

    maximum(
      "Resíduo das chaves da referência",
      EL,
      Math.max(...result.reference.map(f => f.residual))
    );

    const references = new Map(
      result.reference.map(f => [f.id, f])
    );

    let symmetricError = 0;
    let symmetricTotal = 0;

    for (const face of result.faces) {
      const reference = references.get(face.id);

      const intersection = overlapArea(
        face.points,
        reference.points
      );

      const difference = Math.max(
        0,
        Math.abs(area(face.points)) +
          Math.abs(area(reference.points)) -
          2 * intersection
      );

      symmetricError = Math.max(
        symmetricError,
        difference
      );

      symmetricTotal += difference;
    }

    maximum(
      "Diferença simétrica por face com referência",
      EUNION,
      symmetricError
    );

    maximum(
      "Limite da diferença entre as uniões",
      result.reference.length * EUNION,
      symmetricTotal
    );

    const actual = result.actualTopology;
    const reference = result.referenceTopology;

    let internalBad = 0;
    let boundaryBad = 0;
    let extraEdges = 0;
    let coordinateError = 0;

    const boundaryVertices = new Set();

    for (const edge of reference.edges.values()) {
      const actualEdge = actual.edges.get(edge.id);

      const obtained = actualEdge
        ? actualEdge.faces.length
        : 0;

      if (edge.faces.length === 2) {
        if (obtained !== 2) internalBad++;
      } else if (edge.faces.length === 1) {
        boundaryVertices.add(edge.a.id);
        boundaryVertices.add(edge.b.id);

        if (obtained !== 1) boundaryBad++;
      } else {
        internalBad++;
      }

      if (actualEdge) {
        for (const point of [actualEdge.a, actualEdge.b]) {
          const target =
            point.id === edge.a.id ? edge.a : edge.b;

          coordinateError = Math.max(
            coordinateError,
            length(point, target)
          );
        }
      }
    }

    for (const edge of actual.edges.values()) {
      if (!reference.edges.has(edge.id)) extraEdges++;
    }

    count(
      "Arestas internas com incidência diferente de 2",
      0,
      internalBad
    );

    count(
      "Arestas externas com incidência diferente de 1",
      0,
      boundaryBad
    );

    count(
      "Arestas sem correspondência na referência",
      0,
      extraEdges
    );

    maximum(
      "Coincidência das coordenadas das arestas",
      EL,
      coordinateError
    );

    let vertexBad = 0;
    let sumError = 0;
    let internalCount = 0;

    for (const [id, vertex] of reference.vertices) {
      if (boundaryVertices.has(id)) continue;

      internalCount++;

      const actualVertex = actual.vertices.get(id);

      if (!actualVertex) {
        vertexBad++;
        continue;
      }

      const list = [...actualVertex.incidences].sort(
        (a, b) =>
          Math.atan2(
            a.face.center.y - vertex.point.y,
            a.face.center.x - vertex.point.x
          ) -
          Math.atan2(
            b.face.center.y - vertex.point.y,
            b.face.center.x - vertex.point.x
          )
      );

      const types = list.map(
        incidence => incidence.face.points.length
      );

      let ok = list.length === 4;

      ok =
        ok &&
        types.filter(type => type === 3).length === 2 &&
        types.filter(type => type === 6).length === 2;

      ok =
        ok &&
        types.every(
          (type, k) => type !== types[(k + 1) % types.length]
        );

      const angles = list.map(incidence =>
        angleAt(
          incidence.face.points,
          incidence.index
        )
      );

      ok =
        ok &&
        angles.every(
          (value, k) =>
            Math.abs(value - expectedAngle(types[k])) <= ET
        );

      const error = Math.abs(
        angles.reduce((sum, value) => sum + value, 0) -
          2 * Math.PI
      );

      sumError = Math.max(sumError, error);

      if (
        !ok ||
        !Number.isFinite(error) ||
        error > 4 * ET
      ) {
        vertexBad++;
      }
    }

    result.internalCount = internalCount;
    result.boundaryCount = boundaryVertices.size;
    result.boundaryVertices = boundaryVertices;

    count(
      "Vértices internos com configuração incorreta",
      0,
      vertexBad
    );

    maximum(
      "Erro da soma angular interna em radianos",
      4 * ET,
      sumError
    );

    let overlap = 0;
    let overlapCount = 0;
    let checks = 0;

    for (const [i, j] of spatialPairs(result.faces)) {
      const faceA = result.faces[i];
      const faceB = result.faces[j];

      const a = faceA.box;
      const b = faceB.box;

      if (
        a.xmax < b.xmin - EL ||
        b.xmax < a.xmin - EL ||
        a.ymax < b.ymin - EL ||
        b.ymax < a.ymin - EL
      ) {
        continue;
      }

      checks++;

      const value = overlapArea(
        faceA.points,
        faceB.points
      );

      overlap = Math.max(overlap, value);

      if (value > EA) overlapCount++;
    }

    result.intersectionChecks = checks;

    count(
      "Pares com sobreposição dos interiores",
      0,
      overlapCount
    );

    maximum(
      "Maior área de sobreposição",
      EA,
      overlap
    );

    const totalExpected = n * 2 * SQ3 * A * A;

    const total = result.faces.reduce(
      (sum, face) => sum + face.metrics.area,
      0
    );

    test(
      "Área total",
      totalExpected,
      total,
      Math.abs(total - totalExpected),
      n * EA,
      Math.abs(total - totalExpected) <= n * EA
    );

    const coverageOK =
      result.missing.length === 0 &&
      result.faces.length === result.reference.length &&
      new Set(result.faces.map(f => f.id)).size ===
        result.reference.length &&
      symmetricError <= EUNION &&
      symmetricTotal <= result.reference.length * EUNION &&
      overlapCount === 0;

    test(
      "União compatível com referência independente",
      "compatível",
      coverageOK ? "compatível" : "incompatível",
      coverageOK ? 0 : 1,
      0,
      coverageOK
    );

    test(
      "Vértices na borda do recorte",
      "permitidos",
      boundaryVertices.size,
      "—",
      "—",
      true,
      true
    );

    result.ok = result.tests.every(
      item => item.state !== "FALHA"
    );
  }

  p.thBuild = build;

  // ==========================================================
  // 9. TRANSFORMAÇÕES DA VISTA E COLORAÇÃO
  // ==========================================================

  const view = {
    scale: 1,
    base: 1,
    ox: 0,
    oy: 0
  };

  let canvas;
  let selection = null;
  let drag = null;
  let dragEnabled = true;

  let panel;
  let summary;
  let zoomSlider;
  let zoomLabel;
  let dragButton;
  let colorSelect;
  let noiseSlider;
  let noiseLabel;

  let mode = "motivo";
  let noiseScale = 0.004;
  let visible = [];

  const palette = [
    "#f4be38",
    "#ee7b32",
    "#138f96",
    "#28666e"
  ];

  function familyOf(face) {
    if (face.points.length === 6) return "hexagono";

    const center = average(face.points);
    const q = face.points[0];

    const theta = Math.atan2(
      q.y - center.y,
      q.x - center.x
    );

    return Math.cos(3 * theta) >= 0
      ? "triangulo-B"
      : "triangulo-A";
  }

  const screen = q => ({
    x: view.ox + q.x * view.scale,
    y: view.oy - q.y * view.scale
  });

  const world = q => ({
    x: (q.x - view.ox) / view.scale,
    y: (view.oy - q.y) / view.scale
  });

  function numeric(value) {
    if (typeof value !== "number") return value;
    if (!Number.isFinite(value)) return String(value);

    if (Math.abs(value) > 0 && Math.abs(value) < 0.001) {
      return value.toExponential(3);
    }

    return Number.isInteger(value)
      ? String(value)
      : value.toFixed(6);
  }

  function syncZoom() {
    zoomSlider.value(view.scale / view.base);

    zoomLabel.html(
      `Zoom: ${(view.scale / view.base).toFixed(2)} ×`
    );
  }

  function size() {
    const w = Math.max(240, Math.floor(root ? root.elt.clientWidth : p.windowWidth - 380));
    return {w, h:Math.max(340, Math.min(760, Math.round(w * .78)))};
  }

  function centerView() {
    const points = layers.aux
      ? model.rhombi.flatMap(r => r.points)
      : model.faces.flatMap(f => f.points);

    const b = bounds(points);
    const dimensions = size();

    if (
      p.width !== dimensions.w ||
      p.height !== dimensions.h
    ) {
      p.resizeCanvas(
        dimensions.w,
        dimensions.h,
        true
      );
    }

    view.base = 0.90 * Math.min(
      p.width / (b.xmax - b.xmin),
      p.height / (b.ymax - b.ymin)
    );

    view.scale = view.base;

    view.ox =
      p.width / 2 -
      (b.xmin + b.xmax) * view.scale / 2;

    view.oy =
      p.height / 2 +
      (b.ymin + b.ymax) * view.scale / 2;

    syncZoom();
    requestDraw();
  }

  function zoomAt(factor, anchor) {
    const q = world(anchor);

    view.scale = Math.max(
      view.base * 0.15,
      Math.min(
        view.base * 15,
        view.scale * factor
      )
    );

    view.ox = anchor.x - q.x * view.scale;
    view.oy = anchor.y + q.y * view.scale;

    syncZoom();
    requestDraw();
  }

  function noiseInput(face) {
    return [
      1000 + face.center.x * noiseScale,
      1000 + face.center.y * noiseScale
    ];
  }

  function fillColor(face) {
    if (mode === "tipo") {
      return face.points.length === 6
        ? palette[2]
        : palette[0];
    }

    if (mode === "motivo") {
      return face.family === "hexagono"
        ? palette[2]
        : face.family === "triangulo-A"
          ? palette[0]
          : palette[1];
    }

    const [x, y] = noiseInput(face);

    const t = Math.max(
      0,
      Math.min(1, p.noise(x, y, 17))
    );

    const z = t * (palette.length - 1);

    const k = Math.min(
      palette.length - 2,
      Math.floor(z)
    );

    return p.lerpColor(
      p.color(palette[k]),
      p.color(palette[k + 1]),
      z - k
    );
  }

  function updateColors() {
    if (!model) return;

    model.faces.forEach(face => {
      face.color = fillColor(face);
    });
  }

  // ==========================================================
  // 10. ÍNDICES ESPACIAIS
  // ==========================================================

  function createIndex(items) {
    const buckets = new Map();
    const step = 2 * A;

    items.forEach(item => {
      const b = item.box;

      for (
        let x = Math.floor(b.xmin / step);
        x <= Math.floor(b.xmax / step);
        x++
      ) {
        for (
          let y = Math.floor(b.ymin / step);
          y <= Math.floor(b.ymax / step);
          y++
        ) {
          const id = `${x},${y}`;

          if (!buckets.has(id)) buckets.set(id, []);

          buckets.get(id).push(item);
        }
      }
    });

    return { buckets, step };
  }

  function queryIndex(index, b) {
    const { buckets, step } = index;
    const found = new Set();

    const x0 = Math.floor(b.xmin / step);
    const x1 = Math.floor(b.xmax / step);
    const y0 = Math.floor(b.ymin / step);
    const y1 = Math.floor(b.ymax / step);

    const add = list => {
      if (list) {
        list.forEach(item => found.add(item));
      }
    };

    if (
      (x1 - x0 + 1) * (y1 - y0 + 1) >
      buckets.size
    ) {
      for (const [id, list] of buckets) {
        const [x, y] = id.split(",").map(Number);

        if (
          x >= x0 &&
          x <= x1 &&
          y >= y0 &&
          y <= y1
        ) {
          add(list);
        }
      }
    } else {
      for (let x = x0; x <= x1; x++) {
        for (let y = y0; y <= y1; y++) {
          add(buckets.get(`${x},${y}`));
        }
      }
    }

    return [...found].filter(item => {
      const q = item.box;

      return !(
        q.xmax < b.xmin ||
        q.xmin > b.xmax ||
        q.ymax < b.ymin ||
        q.ymin > b.ymax
      );
    });
  }

  function makeSceneIndexes() {
    model.faceIndex = createIndex(model.faces);

    model.rhombi.forEach(rhomb => {
      rhomb.box = bounds(rhomb.points);
    });

    model.rhombIndex = createIndex(model.rhombi);

    model.vertexItems = [
      ...model.actualTopology.vertices
    ].map(([id, vertex], index) => ({
      id,
      point: vertex.point,
      incidences: vertex.incidences,
      index,
      box: {
        xmin: vertex.point.x,
        xmax: vertex.point.x,
        ymin: vertex.point.y,
        ymax: vertex.point.y
      }
    }));

    model.vertexIndex = createIndex(model.vertexItems);
    model.cells = [];

    for (let i = 0; i < model.n1; i++) {
      for (let j = 0; j < model.n2; j++) {
        const origin = {
          x: 3 * S * i / 2,
          y: SQ3 * S * i / 2 + SQ3 * S * j
        };

        const points = [
          origin,
          {
            x: origin.x + 3 * S / 2,
            y: origin.y + SQ3 * S / 2
          },
          {
            x: origin.x + 3 * S / 2,
            y: origin.y + 3 * SQ3 * S / 2
          },
          {
            x: origin.x,
            y: origin.y + SQ3 * S
          }
        ];

        model.cells.push({
          i,
          j,
          points,
          box: bounds(points)
        });
      }
    }

    model.cellIndex = createIndex(model.cells);
  }

  // ==========================================================
  // 11. SELEÇÃO E PAINEL MATEMÁTICO
  // ==========================================================

  function vertexList(vertex) {
    return [...vertex.incidences].sort((a, b) =>
      Math.atan2(
        a.face.center.y - vertex.point.y,
        a.face.center.x - vertex.point.x
      ) -
      Math.atan2(
        b.face.center.y - vertex.point.y,
        b.face.center.x - vertex.point.x
      )
    );
  }

  function inside(points, q) {
    return points.every((a, k) =>
      cross(
        sub(points[(k + 1) % points.length], a),
        sub(q, a)
      ) >= -EA
    );
  }

  function selectAt(position) {
    const q = world(position);
    const radius = 10 / view.scale;

    const box = {
      xmin: q.x - radius,
      xmax: q.x + radius,
      ymin: q.y - radius,
      ymax: q.y + radius
    };

    let nearest = null;
    let best = radius;

    for (const vertex of queryIndex(model.vertexIndex, box)) {
      const distance = length(q, vertex.point);

      if (distance <= best) {
        best = distance;
        nearest = vertex.id;
      }
    }

    if (nearest) {
      selection = {
        kind: "vertex",
        id: nearest
      };
    } else {
      const tiny = {
        xmin: q.x - EL,
        xmax: q.x + EL,
        ymin: q.y - EL,
        ymax: q.y + EL
      };

      const face = queryIndex(
        model.faceIndex,
        tiny
      ).find(item => inside(item.points, q));

      selection = face
        ? { kind: "face", id: face.id }
        : null;
    }

    showSelection();
    requestDraw();
  }

  function showSelection() {
    if (!selection) {
      panel.html(`
        <h3>Exploração matemática</h3>
        <p>
          Clique em uma peça ou perto de um vértice.
          Um arrasto não seleciona.
        </p>
      `);

      return;
    }

    if (selection.kind === "face") {
      const face = model.faces.find(
        item => item.id === selection.id
      );

      const n = face.points.length;

      const rows = face.points.map((q, k) => `
        <tr>
          <td>${k}</td>
          <td>
            ${numeric(length(q, face.points[(k + 1) % n]))}
          </td>
          <td>
            ${numeric(angleAt(face.points, k) * 180 / Math.PI)}°
          </td>
        </tr>
      `).join("");

      panel.html(`
        <h3>Peça ${face.id}</h3>

        <p>
          Tipo:
          ${n === 3 ? "triângulo equilátero" : "hexágono regular"}.
          Família: ${face.family}.
          Posição: (${face.i},${face.j}).
          Origem Rhombille: (${face.source}).
        </p>

        <p>
          Centro:
          (${numeric(face.center.x)}, ${numeric(face.center.y)}).
          Área: ${numeric(area(face.points))}.
          Orientação geométrica: anti-horária.
          Lado esperado: ${numeric(A)}.
        </p>

        <table>
          <tr>
            <th>Vértice</th>
            <th>Lado seguinte</th>
            <th>Ângulo</th>
          </tr>
          ${rows}
        </table>

        <p>
          Losangos de origem:
          ${face.points.map(q => q.rhombId).join("; ")}.
        </p>
      `);
    } else {
      const vertex = model.actualTopology.vertices.get(
        selection.id
      );

      const list = vertexList(vertex);

      const total = list.reduce(
        (sum, incidence) =>
          sum + angleAt(
            incidence.face.points,
            incidence.index
          ),
        0
      );

      const boundary = model.boundaryVertices.has(
        selection.id
      );

      const rows = list.map(incidence => `
        <tr>
          <td>${incidence.face.id}</td>
          <td>${incidence.face.points.length}</td>
          <td>
            ${numeric(
              angleAt(
                incidence.face.points,
                incidence.index
              ) * 180 / Math.PI
            )}°
          </td>
        </tr>
      `).join("");

      panel.html(`
        <h3>Vértice (${selection.id})</h3>

        <p>
          Coordenadas:
          (${numeric(vertex.point.x)}, ${numeric(vertex.point.y)}).
          ${
            boundary
              ? "Encontro incompleto na borda do recorte."
              : "Encontro interno completo 3.6.3.6."
          }
        </p>

        <p>
          Incidências: ${list.length}.
          Sequência:
          ${list.map(item => item.face.points.length).join(" → ")}.
          Soma angular: ${numeric(total * 180 / Math.PI)}°.
        </p>

        <table>
          <tr>
            <th>Face</th>
            <th>Lados</th>
            <th>Ângulo</th>
          </tr>
          ${rows}
        </table>
      `);
    }

    panel.html(panel.html() + `
      <p>
        t₁ = (${numeric(3 * S / 2)}, ${numeric(SQ3 * S / 2)}).
        <br>
        t₂ = (0, ${numeric(SQ3 * S)}).
        <br>
        t₁ − t₂ =
        (${numeric(3 * S / 2)}, ${numeric(-SQ3 * S / 2)}).
      </p>
    `);
  }

  function refreshReport() {
    const rows = model.tests.map(test => `
      <tr>
        <td>${test.name}</td>
        <td>${numeric(test.expected)}</td>
        <td>${numeric(test.obtained)}</td>
        <td>${numeric(test.error)}</td>
        <td>${numeric(test.tolerance)}</td>
        <td>${test.state}</td>
      </tr>
    `).join("");

    report.html(`
      <h3>Diagnóstico da malha inteira</h3>

      <p>
        ${
          model.ok
            ? "Validação aprovada."
            : "FALHA: corrija antes de prosseguir."
        }

        ${model.n1} × ${model.n2} posições.
        Encontros internos completos: ${model.internalCount}.
        Vértices de borda: ${model.boundaryCount}.
        Construção e validação:
        ${stats.buildMs.toFixed(2)} ms.
      </p>

      <table>
        <tr>
          <th>Teste</th>
          <th>Esperado</th>
          <th>Obtido</th>
          <th>Erro</th>
          <th>Tolerância</th>
          <th>Estado</th>
        </tr>
        ${rows}
      </table>

      <p>
        Os testes incluem referência geométrica independente
        e interseções de interiores.
        Bordas incompletas são avisos.
        Limites: ${MAX_FACES} faces finais e
        ${MAX_AUX} losangos auxiliares.
      </p>
    `);

    // O relatório completo fica disponível no painel e na exportação TXT.

    if (model.missing.length) {
      console.error(model.missing);
    }
  }

  function rebuild() {
    const n1 = Number(sliders[0].value());
    const n2 = Number(sliders[1].value());

    values[0].html(`N₁ = ${n1}`);
    values[1].html(`N₂ = ${n2}`);

    if (
      model &&
      model.n1 === n1 &&
      model.n2 === n2
    ) {
      return;
    }

    try {
      const candidate = build(n1, n2);
      if (!candidate.ok) throw Error("A nova malha falhou na validação; a anterior foi preservada.");
      model = candidate;
      notice.html("");
    } catch (error) {
      notice.html(error.message);
      return;
    }

    model.faces.forEach(face => {
      face.family = familyOf(face);
    });

    updateColors();
    makeSceneIndexes();

    selection = null;
    drag = null;

    refreshReport();
    showSelection();
    centerView();
  }

  // ==========================================================
  // 12. EVENTOS DO PONTEIRO
  // ==========================================================

  function eventPoint(event) {
    const rectangle = canvas.elt.getBoundingClientRect();

    return {
      x:
        (event.clientX - rectangle.left) *
        p.width / rectangle.width,

      y:
        (event.clientY - rectangle.top) *
        p.height / rectangle.height
    };
  }

  function bindPointer() {
    const element = canvas.elt;

    element.style.touchAction = "none";
    element.style.cursor = "grab";

    element.addEventListener("pointerdown", event => {
      if (event.button !== 0 || drag) return;

      const q = eventPoint(event);

      drag = {
        id: event.pointerId,
        start: q,
        ox: view.ox,
        oy: view.oy,
        moved: false,
        pan: dragEnabled
      };

      element.setPointerCapture(event.pointerId);

      if (drag.pan) {
        element.style.cursor = "grabbing";
      }

      event.preventDefault();
    });

    element.addEventListener("pointermove", event => {
      if (!drag || event.pointerId !== drag.id) return;

      const q = eventPoint(event);
      const dx = q.x - drag.start.x;
      const dy = q.y - drag.start.y;

      if (Math.hypot(dx, dy) > 4) {
        drag.moved = true;
      }

      if (drag.pan && drag.moved) {
        view.ox = drag.ox + dx;
        view.oy = drag.oy + dy;
        requestDraw();
      }
    });

    element.addEventListener("pointerup", event => {
      if (!drag || event.pointerId !== drag.id) return;

      const q = eventPoint(event);

      if (
        Math.hypot(
          q.x - drag.start.x,
          q.y - drag.start.y
        ) > 4
      ) {
        drag.moved = true;
      }

      const click = !drag.moved;
      drag = null;

      if (element.hasPointerCapture(event.pointerId)) {
        element.releasePointerCapture(event.pointerId);
      }

      element.style.cursor = dragEnabled
        ? "grab"
        : "crosshair";

      if (
        click &&
        q.x >= 0 &&
        q.y >= 0 &&
        q.x <= p.width &&
        q.y <= p.height
      ) {
        selectAt(q);
      }
    });

    const cancel = () => {
      drag = null;

      element.style.cursor = dragEnabled
        ? "grab"
        : "crosshair";
    };

    element.addEventListener("pointercancel", cancel);
    element.addEventListener("lostpointercapture", cancel);

    element.addEventListener(
      "wheel",
      event => {
        event.preventDefault();

        if (drag) return;

        const delta = Math.max(
          -200,
          Math.min(200, event.deltaY)
        );

        zoomAt(
          Math.exp(-delta * 0.002),
          eventPoint(event)
        );
      },
      { passive: false }
    );
  }

  // ==========================================================
  // 13. INTERFACE INSPIRADA NA DIAGRAMAÇÃO DO CAIRO
  // ==========================================================

  // 13. INTERFACE LATERAL — separada do modelo geométrico.
  let backgroundColor = '#000000';
  const checkboxes = {};
  const customColors = [];
  let paletteSelect, backgroundSelect;
  const originals = ['#f4be38','#ee7b32','#138f96','#28666e'];
  const palettes = {original:originals,bauhaus:['#f2c744','#e53935','#2463c9','#f4f1e9'],oceano:['#65d4c6','#42a8c5','#126d86','#073848'],violeta:['#ec8ca8','#d1adf1','#8052bb','#46265d']};

  p.setup = () => {
    const style = document.createElement('style');
    style.textContent = `
      *{box-sizing:border-box}body{margin:0;background:#0b1019;color:#f5f7fa;font:16px/1.6 system-ui,sans-serif}button,input,select{font:inherit}main{max-width:1500px;margin:auto;padding:28px}header{margin-bottom:22px}h1{font-size:clamp(28px,3vw,42px);line-height:1.15;margin:8px 0 12px;letter-spacing:-.03em}h2{font-size:22px;margin:0 0 14px}h3{font-size:17px;margin:0 0 10px}.eyebrow{color:#6edacb;letter-spacing:.13em;text-transform:uppercase;font-size:13px}p{margin:8px 0 14px}.muted,.hint{color:#bdc8da}.hint{font-size:14px}.workspace{display:grid;grid-template-columns:minmax(0,1fr) 310px;gap:18px;align-items:start}.stage{min-width:0;overflow:hidden;border:1px solid #344258;border-radius:14px;background:#000}.stage canvas{display:block;max-width:100%;height:auto!important;touch-action:none}.caption{padding:12px 16px;background:#131d2c;font-size:14px;color:#d1dbeb}.controls,.card{background:#131d2c;border:1px solid #344258;padding:20px;border-radius:14px;min-width:0}.group+.group{border-top:1px solid #344258;margin-top:18px;padding-top:18px}.field{display:block;font-size:14px;margin:12px 0}.field input[type=range]{display:block;width:100%;accent-color:#6edacb}.field output{color:#6edacb;font-variant-numeric:tabular-nums;float:right}button,select{color:#fff;background:#223048;border:1px solid #4a5973;border-radius:8px;padding:9px 12px}button{cursor:pointer}button:hover{background:#344866}button:focus-visible,select:focus-visible,input:focus-visible,summary:focus-visible{outline:3px solid #6edacb;outline-offset:3px}select{width:100%;appearance:none;padding-right:28px;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='m1 1 5 5 5-5' fill='none' stroke='white' stroke-width='2'/%3E%3C/svg%3E");background-position:right 10px center;background-repeat:no-repeat}input[type=checkbox]{accent-color:#6edacb}.buttons{display:flex;gap:8px;flex-wrap:wrap}.buttons button{flex-grow:1}.color-row{display:flex;gap:8px}.color-row label{font-size:13px;flex:1}.color-row input{display:block;width:100%;height:32px;padding:0;border:0;background:transparent;cursor:pointer}.below{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-top:18px}.wide{grid-column:1/-1}table{border-collapse:collapse;width:100%;font-size:14px}th,td{text-align:left;padding:8px;border-bottom:1px solid #344258}th{background:#1c2a3f}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.7 ui-monospace,monospace}.scroll{overflow:auto;max-height:380px}.notice{color:#f7ce79}.status{border-left:3px solid #6edacb;padding-left:12px}summary{cursor:pointer;font-weight:600}.explore li{margin:12px 0}a{color:#6edacb}footer{padding-top:24px;font-size:14px;color:#bdc8da}@media(max-width:850px){main{padding:16px}.workspace,.below{grid-template-columns:1fr}.wide{grid-column:auto}.controls{padding:16px}}
    `;document.head.appendChild(style);
    const el=(tag,parent,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;if(parent)parent.appendChild(e);return e;};
    const main=el('main',document.body),head=el('header',main);
    el('div',head,'Geometria • exploração interativa','eyebrow');el('h1',head,'Tesselação - Trihexagonal');
    el('p',head,'Explore triângulos e hexágonos que recobrem o plano. Revele a malha Rhombille de origem e investigue o encontro 3.6.3.6.','muted');
    layout=p.createDiv().class('workspace').parent(main);
    const stage=el('div',layout.elt,null,'stage');root=p.createDiv().parent(stage);
    const dimensions=size();canvas=p.createCanvas(dimensions.w,dimensions.h).parent(root);
    canvas.elt.setAttribute('role','img');canvas.elt.setAttribute('aria-label','Tesselação trihexagonal. Clique em uma face ou próximo de um vértice para selecionar.');
    el('div',stage,'Arraste para deslocar • use a roda para ampliar • clique para selecionar.','caption');
    const aside=el('aside',layout.elt,null,'controls');aside.setAttribute('aria-label','Controles da tesselação');
    const group=title=>{const g=el('section',aside,null,'group');el('h3',g,title);return g;};
    const button=(parent,label,fn)=>{const b=p.createButton(label).parent(parent);b.mousePressed(fn);return b;};
    const field=(parent,label)=>{const l=el('label',parent,label,'field');return l;};
    const setLabel=(input,label)=>input.elt.setAttribute('aria-label',label);
    const g=group('Malha');
    for(let k=0;k<2;k++){
      const text=k?'Células em t₂ (N₂)':'Células em t₁ (N₁)',l=field(g,text);
      values[k]=p.createElement('output','3').parent(l);
      sliders[k]=p.createSlider(1,MAX_N,3,1).parent(l);setLabel(sliders[k],text);
      sliders[k].input(()=>values[k].html(sliders[k].value()));sliders[k].changed(rebuild);
    }
    el('p',g,'N₁, N₂: inteiros de 1 a 10. Aplicados ao soltar o controle. Até 300 faces finais e 432 losangos auxiliares.','hint');
    const vg=group('Câmera');const zh=field(vg,'Ampliação');zoomLabel=p.createElement('output','1 ×').parent(zh);
    zoomSlider=p.createSlider(.15,15,1,.01).parent(zh);setLabel(zoomSlider,'Zoom da câmera');
    zoomSlider.input(()=>zoomAt(Number(zoomSlider.value())*view.base/view.scale,{x:p.width/2,y:p.height/2}));
    const vb=el('div',vg,null,'buttons');button(vb,'Centralizar',centerView);
    dragButton=button(vb,'Arrastar: ATIVADO',()=>{dragEnabled=!dragEnabled;drag=null;dragButton.html('Arrastar: '+(dragEnabled?'ATIVADO':'DESATIVADO'));canvas.elt.style.cursor=dragEnabled?'grab':'crosshair';});
    el('p',vg,'Zoom e deslocamento alteram apenas a visualização. Construção estática: não há tempo físico ou animação.','hint');
    const cg=group('Cores');const ph=field(cg,'Paleta');paletteSelect=p.createSelect().parent(ph);setLabel(paletteSelect,'Paleta');
    [['original','Original'],['bauhaus','Bauhaus'],['oceano','Oceano'],['violeta','Violeta']].forEach(([v,t])=>paletteSelect.option(t,v));paletteSelect.selected('original');
    paletteSelect.changed(()=>{palette.splice(0,4,...palettes[paletteSelect.value()]);customColors.forEach((x,k)=>x.value=palette[k]);updateColors();requestDraw();});
    const ch=field(cg,'Regra de coloração');colorSelect=p.createSelect().parent(ch);setLabel(colorSelect,'Regra de coloração');
    [['tipo','Por tipo de polígono'],['motivo','Por posição no motivo'],['ruido','Ruído suave']].forEach(([v,t])=>colorSelect.option(t,v));colorSelect.selected('motivo');
    colorSelect.changed(()=>{mode=colorSelect.value();updateColors();requestDraw();});
    const cr=el('div',cg,null,'color-row');palette.forEach((c,k)=>{const l=el('label',cr,'Cor '+(k+1)),i=el('input',l);i.type='color';i.value=c;i.setAttribute('aria-label','Cor '+(k+1));i.oninput=()=>{palette[k]=i.value;updateColors();requestDraw();};customColors.push(i);});
    const nh=field(cg,'Escala do ruído');noiseLabel=p.createElement('output','0.004').parent(nh);noiseSlider=p.createSlider(.001,.03,noiseScale,.001).parent(nh);setLabel(noiseSlider,'Escala do ruído');noiseSlider.input(()=>{noiseScale=+noiseSlider.value();noiseLabel.html(noiseScale.toFixed(3));updateColors();requestDraw();});
    const bh=field(cg,'Fundo');backgroundSelect=p.createSelect().parent(bh);setLabel(backgroundSelect,'Fundo');backgroundSelect.option('Preto','#000000');backgroundSelect.option('Azul profundo','#101b2c');backgroundSelect.changed(()=>{backgroundColor=backgroundSelect.value();requestDraw();});
    const lg=group('Camadas');
    [['faces','Polígonos'],['edges','Arestas'],['vertices','Vértices'],['debug','Índices'],['cells','Células fundamentais'],['vectors','Vetores de translação'],['aux','Rhombille auxiliar'],['centers','Centros auxiliares'],['meetings','Encontros completos 3.6.3.6']].forEach(([key,label])=>{const c=p.createCheckbox(label,!!layers[key]).class('field').parent(lg);checkboxes[key]=c;c.changed(()=>{layers[key]=c.checked();requestDraw();});});
    const tg=group('Ferramentas'),tb=el('div',tg,null,'buttons');button(tb,'Exportar PNG',exportPNG);button(tb,'Diagnóstico TXT',exportText);
    button(tg,'Restaurar configuração',()=>{
      sliders.forEach(x=>x.value(3));Object.keys(layers).forEach(k=>{layers[k]=['faces','edges'].includes(k);checkboxes[k].checked(layers[k]);});
      palette.splice(0,4,...originals);customColors.forEach((x,k)=>x.value=palette[k]);mode='motivo';colorSelect.selected(mode);paletteSelect.selected('original');noiseScale=.004;noiseSlider.value(noiseScale);noiseLabel.html('0.004');backgroundColor='#000000';backgroundSelect.selected(backgroundColor);dragEnabled=true;dragButton.html('Arrastar: ATIVADO');drag=null;selection=null;
      rebuild();updateColors();showSelection();centerView();
    });
    el('p',tg,'O PNG exporta o canvas na resolução atual, com as camadas ativas. O TXT contém o diagnóstico completo.','hint');
    information=p.createDiv().class('below').parent(main);
    const info=el('section',information.elt,null,'card wide');el('h2',info,'Parâmetros e verificações');notice=p.createDiv().class('notice').parent(info);notice.elt.setAttribute('role','status');summary=p.createDiv().parent(info);
    el('p',info,'Lado Rhombille S = 100 u.g.; lado dos polígonos ℓ = √3 S/2 ≈ 86,602540 u.g. Medidas em unidades geométricas e áreas em u.g.².','hint');
    const details=el('details',info);el('summary',details,'Ver diagnóstico geométrico completo');report=p.createDiv().class('scroll').parent(details);
    const sel=el('section',information.elt,null,'card wide');el('h2',sel,'Seleção de objetos');const sb=el('div',sel,null,'buttons');
    button(sb,'Selecionar triângulo',()=>{const f=model.faces.find(x=>x.points.length===3);selection={kind:'face',id:f.id};showSelection();requestDraw();});
    button(sb,'Selecionar hexágono',()=>{const f=model.faces.find(x=>x.points.length===6);selection={kind:'face',id:f.id};showSelection();requestDraw();});
    button(sb,'Selecionar encontro interno',()=>{const v=model.vertexItems.find(x=>!model.boundaryVertices.has(x.id));if(v){selection={kind:'vertex',id:v.id};showSelection();requestDraw();}else notice.html('Este recorte não possui encontro interno completo. Aumente N₁ ou N₂.');});
    button(sb,'Limpar seleção',()=>{selection=null;showSelection();requestDraw();});panel=p.createDiv().parent(sel);
    const math=el('section',information.elt,null,'card');el('h2',math,'A geometria da tesselação');
    el('p',math,'A malha trihexagonal é formada por triângulos equiláteros e hexágonos regulares de mesmo lado. Em cada vértice interior, a sequência alterna 3.6.3.6 e a soma dos ângulos é 60° + 120° + 60° + 120° = 360°.');
    el('pre',math,'N_triângulos = 2N₁N₂\nN_hexágonos = N₁N₂\nN_faces = 3N₁N₂\nA_triângulo = √3 ℓ²/4\nA_hexágono = 3√3 ℓ²/2 = 6 A_triângulo\nt₁ = (3S/2, √3 S/2)\nt₂ = (0, √3 S)');
    el('p',math,'A construção une os centros dos losangos ao redor de cada vértice da Rhombille. Encontros de três losangos originam triângulos; encontros de seis originam hexágonos. Uma margem auxiliar garante os polígonos completos na borda.');
    el('p',math,'O motivo contém dois triângulos e um hexágono. Não o confunda com uma célula recortada da malha: o recorte pode ter vértices de borda incompletos, que são indicados como avisos.');
    const exp=el('section',information.elt,null,'card');el('h2',exp,'Propostas de exploração');const list=el('ol',exp,null,'explore');
    ['Altere N₁ e N₂ e confira as contagens: para cada hexágono, há dois triângulos. Investigue N = 3N₁N₂.','Ative “Encontros completos 3.6.3.6” e selecione um vértice interno; compare com um de borda e verifique a soma angular de 360°.','Selecione um triângulo e um hexágono. Compare seus lados e áreas: por que a área do hexágono é seis vezes a do triângulo?','Ative “Rhombille auxiliar” e “Centros auxiliares”. Observe como os centros formam os vértices da malha dual; use Centralizar para enquadrar a margem.','Mostre células e vetores, altere a paleta e o zoom. Identifique a periodicidade por t₁ e t₂ e confirme que cor e câmera preservam as medidas.'].forEach(t=>el('li',list,t));
    const footer=el('footer',main);el('span',footer,'Adaptação do sketch TesselaçãoTrihexagonal_Consolidado • ');const a=el('a',footer,'Construção original');a.href='https://editor.p5js.org/ppbr/sketches/onPGsSMD_';a.target='_blank';a.rel='noopener';
    p.angleMode(p.RADIANS);p.noiseSeed(42);p.pixelDensity(1);p.noLoop();bindPointer();rebuild();
  };

  // ==========================================================
  // 14. VISUALIZAÇÃO
  // ==========================================================

  function polygon(points) {
    p.beginShape();

    points.forEach(q => {
      const t = screen(q);
      p.vertex(t.x, t.y);
    });

    p.endShape(p.CLOSE);
  }

  function label(text, q) {
    const t = screen(q);

    p.stroke(0);
    p.strokeWeight(3);
    p.fill("#fff");
    p.text(text, t.x + 5, t.y - 5);
  }

  function arrow(a, b, name) {
    const u = screen(a);
    const v = screen(b);

    const theta = Math.atan2(
      v.y - u.y,
      v.x - u.x
    );

    const head = 10;

    p.stroke("#f4be38");
    p.strokeWeight(2);

    p.line(u.x, u.y, v.x, v.y);

    p.line(
      v.x,
      v.y,
      v.x - head * Math.cos(theta - 0.4),
      v.y - head * Math.sin(theta - 0.4)
    );

    p.line(
      v.x,
      v.y,
      v.x - head * Math.cos(theta + 0.4),
      v.y - head * Math.sin(theta + 0.4)
    );

    label(name, b);
  }

  p.draw = () => {
    p.background(backgroundColor);

    if (!model) return;

    const q1 = world({ x: 0, y: 0 });

    const q2 = world({
      x: p.width,
      y: p.height
    });

    const box = {
      xmin: Math.min(q1.x, q2.x),
      xmax: Math.max(q1.x, q2.x),
      ymin: Math.min(q1.y, q2.y),
      ymax: Math.max(q1.y, q2.y)
    };

    visible = queryIndex(model.faceIndex, box);

    const visibleRhombi =
      layers.aux || layers.centers
        ? queryIndex(model.rhombIndex, box)
        : [];

    const visibleVertices = queryIndex(
      model.vertexIndex,
      box
    );

    const windowPolygon = [
      { x: box.xmin, y: box.ymin },
      { x: box.xmax, y: box.ymin },
      { x: box.xmax, y: box.ymax },
      { x: box.xmin, y: box.ymax }
    ];

    visible = visible.filter(face =>
      overlapArea(face.points, windowPolygon) > EA
    );

    summary.html(`
      <h3>Resumo da construção</h3><p class="status">${model.ok ? "Malha validada" : "Falha de validação"} • ${model.tests.filter(t=>t.state==='OK').length} verificações aprovadas; ${model.tests.filter(t=>t.state==='AVISO').length} aviso(s) de borda.</p>
      <p>
        Malha: ${model.n1} × ${model.n2}<br>
        Triângulos: ${model.triangles}<br>
        Hexágonos: ${model.hexagons}<br>
        Faces geradas: ${model.faces.length}<br>
        Faces visíveis: ${visible.length}<br>
        Losangos auxiliares: ${model.rhombi.length}
      </p>
      <p>Encontros interiores: ${model.internalCount}; vértices de borda: ${model.boundaryCount}. Construção estática.</p><p class="hint">Gerações: ${stats.builds}. Última construção e validação: ${stats.buildMs.toFixed(2)} ms. Câmera, camadas e cores não regeneram a malha.</p>
    `);

    if (layers.aux) {
      p.fill(35, 55);
      p.stroke("#65737c");
      p.strokeWeight(1);

      visibleRhombi.forEach(rhomb =>
        polygon(rhomb.points)
      );
    }

    if (layers.faces) {
      p.noStroke();

      visible.forEach(face => {
        p.fill(face.color);
        polygon(face.points);
      });
    }

    if (layers.edges) {
      p.stroke("#fff");
      p.strokeWeight(1.1);

      const done = new Set();

      visible.forEach(face => {
        face.points.forEach((q, k) => {
          const next =
            face.points[(k + 1) % face.points.length];

          const id = edgeId(q, next);

          if (done.has(id)) return;

          done.add(id);

          const a = screen(q);
          const b = screen(next);

          p.line(a.x, a.y, b.x, b.y);
        });
      });
    }

    if (layers.cells) {
      p.noFill();
      p.stroke("#bd86df");
      p.strokeWeight(1.2);

      queryIndex(model.cellIndex, box).forEach(cell =>
        polygon(cell.points)
      );
    }

    p.textSize(10);
    p.textAlign(p.LEFT, p.BOTTOM);

    if (layers.vectors) {
      arrow(
        { x: 0, y: 0 },
        { x: 3 * S / 2, y: SQ3 * S / 2 },
        "t₁"
      );

      arrow(
        { x: 0, y: 0 },
        { x: 0, y: SQ3 * S },
        "t₂"
      );

      arrow(
        { x: 0, y: 0 },
        { x: 3 * S / 2, y: -SQ3 * S / 2 },
        "t₁ − t₂"
      );
    }

    if (layers.vertices || layers.debug) {
      for (const vertex of visibleVertices) {
        const t = screen(vertex.point);

        if (layers.vertices) {
          p.noStroke();
          p.fill("#fff");
          p.circle(t.x, t.y, 4);
        }

        if (layers.debug) {
          label(`V${vertex.index}`, vertex.point);
        }
      }
    }

    if (layers.debug) {
      visible.forEach(face =>
        label(
          `${face.i},${face.j}:${face.family}`,
          face.center
        )
      );
    }

    if (layers.centers) {
      p.noStroke();
      p.fill("#ff7760");

      visibleRhombi.forEach(rhomb => {
        const t = screen(rhomb.center);

        if (
          t.x >= 0 &&
          t.y >= 0 &&
          t.x <= p.width &&
          t.y <= p.height
        ) {
          p.circle(t.x, t.y, 4);
        }
      });
    }

    if (layers.meetings && model.ok) {
      p.noFill();
      p.stroke("#fb6678");
      p.strokeWeight(2);

      for (const vertex of visibleVertices) {
        if (
          !model.boundaryVertices.has(vertex.id) &&
          vertex.incidences.length === 4
        ) {
          const t = screen(vertex.point);
          p.circle(t.x, t.y, 13);
        }
      }
    }

    if (selection) {
      p.noFill();
      p.stroke("#fff");
      p.strokeWeight(3);

      if (selection.kind === "face") {
        const face = model.faces.find(
          item => item.id === selection.id
        );

        polygon(face.points);
      } else {
        const vertex = model.actualTopology.vertices.get(
          selection.id
        );

        const t = screen(vertex.point);
        p.circle(t.x, t.y, 20);
      }
    }
  };

  p.windowResized = () => {
    const center = world({x:p.width/2,y:p.height/2});
    const d=size();p.resizeCanvas(d.w,d.h,true);
    view.ox=p.width/2-center.x*view.scale;
    view.oy=p.height/2+center.y*view.scale;
    requestDraw();
  };

  // ==========================================================
  // 15. AGENDAMENTO E EXPORTAÇÃO
  // ==========================================================

  function requestDraw() {
    if (pendingFrame !== null) return;

    pendingFrame = requestAnimationFrame(() => {
      pendingFrame = null;
      p.redraw();
    });
  }

  function diagnosticsText() {
    return [
      "TESSELAÇÃO TRIHEXAGONAL — DIAGNÓSTICO DA MALHA INTEIRA",

      `Data: ${new Date().toISOString()}`,

      `N1=${model.n1}; N2=${model.n2}; s=${S}; a=${A}`,

      `Triângulos=${model.triangles}; ` +
        `hexágonos=${model.hexagons}; ` +
        `faces=${model.faces.length}`,

      `Visíveis na vista atual=${visible.length}; ` +
        `auxiliares=${model.rhombi.length}`,

      `Internos completos=${model.internalCount}; ` +
        `vértices de borda=${model.boundaryCount}`,

      `Limites: faces=${MAX_FACES}; auxiliares=${MAX_AUX}`,

      `Vista: escala=${view.scale}; ` +
        `ox=${view.ox}; oy=${view.oy}; ` +
        `coloração=${mode}; ruído=${noiseScale}`,

      "O PNG corresponde à vista atual, " +
        "incluindo camadas e marcação de seleção.",

      "A validação cobre toda a malha, " +
        "inclusive faces fora do canvas.",

      "Teste\tEsperado\tObtido\tErro\tTolerância\tEstado",

      ...model.tests.map(test =>
        [
          test.name,
          test.expected,
          test.obtained,
          test.error,
          test.tolerance,
          test.state
        ].join("\t")
      ),

      "Conferência visual, downloads e desempenho no navegador " +
        "devem ser verificados no dispositivo utilizado."
    ];
  }

  async function paintForExport() {
    if (pendingFrame !== null) {
      cancelAnimationFrame(pendingFrame);
      pendingFrame = null;
    }

    await p.redraw();

    await new Promise(resolve =>
      requestAnimationFrame(resolve)
    );
  }

  // Download nativo mantém a exportação compatível com p5.js 2.x.
  function downloadBlob(blob, name) {
    const url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  async function exportPNG() {
    try {
      await paintForExport();
      const blob=await new Promise(resolve=>canvas.elt.toBlob(resolve,'image/png'));
      if(!blob)throw Error('Não foi possível codificar o canvas.');
      downloadBlob(blob,`trihexagonal_${model.n1}x${model.n2}_vista.png`);
      notice.html('PNG exportado: vista atual, sem controles e relatórios.');
    } catch(error){notice.html('Falha na exportação PNG: '+error.message);}
  }
  async function exportText() {
    try {
      downloadBlob(new Blob([diagnosticsText().join('\n')],{type:'text/plain;charset=utf-8'}),`trihexagonal_${model.n1}x${model.n2}_diagnostico.txt`);
      notice.html('TXT exportado: diagnóstico de toda a malha.');
    }catch(error){notice.html('Falha na exportação TXT: '+error.message);}
  }

  p.thAPI = {
    build,
    familyOf,
    screen,
    world,
    noiseInput,
    zoomAt,
    getModel: () => model,
    getView: () => ({ ...view }),
    getSelection: () => selection,
    queryIndex,
    createIndex,
    diagnosticsText,
    getStats: () => ({ ...stats }),
    exportPNG,
    exportText
  };
});