// ============================================================
// CONSOLIDAÇÃO FINAL — TESSELAÇÃO RHOMBILLE
// ============================================================

// ============================================================
// 1. CONSTANTES E TOLERÂNCIAS
// ============================================================

const RH_CFG = Object.freeze({
  lado: 45,
  inicialN1: 3,
  inicialN2: 3,
  maxN: 10,
  limite: 300,

  largura: 1100,
  altura: 720,

  epsComprimento: 1e-8,
  epsArea: 1e-8,
  epsAngulo: 1e-6
});

// Coordenadas geométricas: y positivo para cima.
// Ângulos internos apresentados em graus.
// Rotação, reflexão e Math.atan2 usam radianos.
// Funções auxiliares dentro de RH evitam conflitos com p5.js.

const RH = {
  s: RH_CFG.lado,
  n1: RH_CFG.inicialN1,
  n2: RH_CFG.inicialN2,
  limite: RH_CFG.limite,

  pecas: [],
  celulas: [],

  vertices: new Map(),
  arestas: new Map(),

  testes: [],

  selecionado: null,
  comparacao: null,
  repeticao: null,

  vista: { z: 1, x: 550, y: 360 },

  arrastar: true,
  gesto: null,

  modo: "orientacao",
  escalaRuido: 0.006,

  camadas: {
    vertices: false,
    indices: false,
    celulas: false,
    vetores: false,
    tres: false,
    seis: false
  },

  cores: ["#F2C744", "#138F91", "#E77832"],

  ruidoCores: [
    "#F2C744",
    "#E77832",
    "#138F91",
    "#65B8A5"
  ],

  ui: {},
  canvas: null,

  quadroPendente: false,
  geracoes: 0,

  tempos: { geracao: 0, desenho: 0 },
  candidatos: 0,

  // ==========================================================
  // 2. GEOMETRIA DO LOSANGO
  // ==========================================================

  ponto(u, v) {
    return {
      u,
      v,
      x: this.s * u / 2,
      y: this.s * Math.sqrt(3) * v / 2
    };
  },

  chave(p) {
    return `${p.u},${p.v}`;
  },

  chaveA(a, b) {
    return [this.chave(a), this.chave(b)]
      .sort().join("|");
  },

  distancia(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  },

  produto(a, b, c) {
    return (
      (b.x - a.x) * (c.y - a.y) -
      (b.y - a.y) * (c.x - a.x)
    );
  },

  area(P) {
    return P.reduce((soma, a, i) => {
      const b = P[(i + 1) % P.length];
      return soma + a.x * b.y - a.y * b.x;
    }, 0) / 2;
  },

  angulo(P, i) {
    const a = P[(i + P.length - 1) % P.length];
    const b = P[i];
    const c = P[(i + 1) % P.length];

    const ux = a.x - b.x;
    const uy = a.y - b.y;
    const vx = c.x - b.x;
    const vy = c.y - b.y;

    const q = (ux * vx + uy * vy) / (
      Math.hypot(ux, uy) * Math.hypot(vx, vy)
    );

    return Math.acos(
      Math.max(-1, Math.min(1, q))
    ) * 180 / Math.PI;
  },

  medidas(P) {
    const d0 = this.distancia(P[0], P[2]);
    const d1 = this.distancia(P[1], P[3]);

    const a = d0 >= d1 ? P[0] : P[1];
    const b = d0 >= d1 ? P[2] : P[3];

    const theta = (
      (
        Math.atan2(b.y - a.y, b.x - a.x) *
        180 / Math.PI
      ) % 180 + 180
    ) % 180;

    const dot = (
      (P[2].x - P[0].x) * (P[3].x - P[1].x) +
      (P[2].y - P[0].y) * (P[3].y - P[1].y)
    );

    return {
      lados: P.map((p, i) => {
        return this.distancia(p, P[(i + 1) % 4]);
      }),

      angulos: P.map((_, i) => this.angulo(P, i)),

      diagonais: [d0, d1],
      area: this.area(P),

      theta,
      dot,

      centro: {
        x: P.reduce((soma, p) => soma + p.x, 0) / 4,
        y: P.reduce((soma, p) => soma + p.y, 0) / 4
      }
    };
  },

  caixa(P) {
    return {
      xmin: Math.min(...P.map(p => p.x)),
      xmax: Math.max(...P.map(p => p.x)),
      ymin: Math.min(...P.map(p => p.y)),
      ymax: Math.max(...P.map(p => p.y))
    };
  },

  // ==========================================================
  // 3. TRANSFORMAÇÕES RÍGIDAS
  // Retornam novas coordenadas; não modificam o original.
  // ==========================================================

  transladar(P, dx, dy) {
    return P.map(p => ({
      x: p.x + dx,
      y: p.y + dy
    }));
  },

  girar(P, theta, centro = { x: 0, y: 0 }) {
    const c = Math.cos(theta);
    const s = Math.sin(theta);

    return P.map(p => {
      const x = p.x - centro.x;
      const y = p.y - centro.y;

      return {
        x: centro.x + c * x - s * y,
        y: centro.y + s * x + c * y
      };
    });
  },

  // Reflexão na reta que passa por origem e tem direção theta.
  refletir(P, origem = { x: 0, y: 0 }, theta = 0) {
    const c = Math.cos(2 * theta);
    const s = Math.sin(2 * theta);

    return P.map(p => {
      const x = p.x - origem.x;
      const y = p.y - origem.y;

      return {
        x: origem.x + c * x + s * y,
        y: origem.y + s * x - c * y
      };
    });
  },

  padronizar(P) {
    const Q = P.map(p => ({ ...p }));

    return this.area(Q) < 0
      ? [Q[0], ...Q.slice(1).reverse()]
      : Q;
  },

  moverNaBase(P, du, dv) {
    // Translação com preservação da base inteira exata.
    return P.map(p => {
      return this.ponto(p.u + du, p.v + dv);
    });
  },

  // ==========================================================
  // 4. CÉLULA HEXAGONAL
  // ==========================================================

  celulaBase() {
    const O = this.ponto(0, 0);

    const H = [
      [2, 0],
      [1, 1],
      [-1, 1],
      [-2, 0],
      [-1, -1],
      [1, -1]
    ].map(([u, v]) => this.ponto(u, v));

    return {
      H,

      pecas: [
        [O, H[0], H[1], H[2]],
        [O, H[2], H[3], H[4]],
        [O, H[4], H[5], H[0]]
      ]
    };
  },

  // ==========================================================
  // 5. MALHA E ORGANIZAÇÃO ESPACIAL
  // ==========================================================

  criarIndice(itens, caixaFn) {
    const indice = {
      passo: 2 * this.s,
      bins: new Map()
    };

    itens.forEach((item, id) => {
      item.indice = id;

      const b = caixaFn(item);
      const h = indice.passo;

      for (
        let x = Math.floor(b.xmin / h);
        x <= Math.floor(b.xmax / h);
        x++
      ) {
        for (
          let y = Math.floor(b.ymin / h);
          y <= Math.floor(b.ymax / h);
          y++
        ) {
          const chave = `${x},${y}`;

          if (!indice.bins.has(chave)) {
            indice.bins.set(chave, []);
          }

          indice.bins.get(chave).push(item);
        }
      }
    });

    return indice;
  },

  consultar(indice, b) {
    const resultado = new Set();
    const h = indice.passo;

    const x0 = Math.floor(b.xmin / h);
    const x1 = Math.floor(b.xmax / h);
    const y0 = Math.floor(b.ymin / h);
    const y1 = Math.floor(b.ymax / h);

    const quantidade = (
      (x1 - x0 + 1) * (y1 - y0 + 1)
    );

    if (quantidade <= indice.bins.size * 2) {
      for (let x = x0; x <= x1; x++) {
        for (let y = y0; y <= y1; y++) {
          const itens = indice.bins.get(`${x},${y}`) || [];
          itens.forEach(item => resultado.add(item));
        }
      }
    } else {
      // Evita percorrer uma quantidade enorme de bins vazios.
      indice.bins.forEach((itens, chave) => {
        const [x, y] = chave.split(",").map(Number);

        if (
          x >= x0 && x <= x1 &&
          y >= y0 && y <= y1
        ) {
          itens.forEach(item => resultado.add(item));
        }
      });
    }

    return [...resultado];
  },

  paresEspaciais(indice) {
    const vistos = new Set();
    const pares = [];

    indice.bins.forEach(itens => {
      for (let i = 0; i < itens.length; i++) {
        for (let j = i + 1; j < itens.length; j++) {
          const a = itens[i];
          const b = itens[j];

          const A = a.box;
          const B = b.box;

          if (
            A.xmax <= B.xmin ||
            B.xmax <= A.xmin ||
            A.ymax <= B.ymin ||
            B.ymax <= A.ymin
          ) {
            continue;
          }

          const chave = [a.indice, b.indice]
            .sort((x, y) => x - y).join(",");

          if (!vistos.has(chave)) {
            vistos.add(chave);
            pares.push([a, b]);
          }
        }
      }
    });

    return pares;
  },

  gerar() {
    const inicio = performance.now();

    this.geracoes++;

    this.epsL = RH_CFG.epsComprimento * this.s;
    this.epsA = RH_CFG.epsArea * this.s * this.s;
    this.epsG = RH_CFG.epsAngulo;

    this.pecas = [];
    this.celulas = [];

    this.vertices = new Map();
    this.arestas = new Map();

    this.selecionado = null;
    this.comparacao = null;
    this.repeticao = null;

    const base = this.celulaBase();

    for (let i = 0; i < this.n1; i++) {
      for (let j = 0; j < this.n2; j++) {
        // Cij = i*t1 + j*t2.
        const u = 3 * i;
        const v = i + 2 * j;

        const c = {
          id: `C(${i},${j})`,
          i,
          j,

          centro: this.ponto(u, v),
          P: this.moverNaBase(base.H, u, v),

          pecas: []
        };

        c.box = this.caixa(c.P);
        this.celulas.push(c);

        base.pecas.forEach((molde, r) => {
          const P = this.moverNaBase(molde, u, v);

          const p = {
            id: `${c.id}/R${r}`,
            r,
            celula: c,
            P,
            m: this.medidas(P),
            box: this.caixa(P)
          };

          this.pecas.push(p);
          c.pecas.push(p);

          P.forEach((a, k) => {
            const chaveVertice = this.chave(a);

            if (!this.vertices.has(chaveVertice)) {
              this.vertices.set(chaveVertice, {
                key: chaveVertice,
                p: a,
                inc: [],
                borda: false
              });
            }

            this.vertices.get(chaveVertice).inc.push({
              peca: p,
              k,
              angulo: p.m.angulos[k]
            });

            const b = P[(k + 1) % 4];
            const chaveAresta = this.chaveA(a, b);

            if (!this.arestas.has(chaveAresta)) {
              this.arestas.set(chaveAresta, {
                key: chaveAresta,
                a,
                b,
                inc: []
              });
            }

            this.arestas.get(chaveAresta).inc.push({
              peca: p,
              a,
              b
            });
          });
        });
      }
    }

    // Classes calculadas pela diagonal maior, módulo 180°.
    this.classes = [];

    const delta = (a, b) => {
      return Math.min(
        Math.abs(a - b),
        180 - Math.abs(a - b)
      );
    };

    this.pecas.forEach(p => {
      if (!this.classes.some(a => {
        return delta(a, p.m.theta) < this.epsG;
      })) {
        this.classes.push(p.m.theta);
      }
    });

    this.classes.sort((a, b) => a - b);

    this.pecas.forEach(p => {
      p.classe = this.classes.findIndex(a => {
        return delta(a, p.m.theta) < this.epsG;
      });
    });

    // Fronteira prevista independentemente pelos hexágonos.
    const hexEdges = new Map();

    this.celulas.forEach(c => {
      c.P.forEach((a, k) => {
        const b = c.P[(k + 1) % 6];
        const chave = this.chaveA(a, b);

        hexEdges.set(
          chave,
          (hexEdges.get(chave) || 0) + 1
        );
      });
    });

    this.fronteira = new Set(
      [...hexEdges]
        .filter(([_, n]) => n === 1)
        .map(([chave]) => chave)
    );

    this.arestas.forEach(e => {
      if (this.fronteira.has(e.key)) {
        this.vertices.get(this.chave(e.a)).borda = true;
        this.vertices.get(this.chave(e.b)).borda = true;
      }
    });

    this.vertices.forEach(v => {
      v.soma = v.inc.reduce((soma, a) => {
        return soma + a.angulo;
      }, 0);

      const tres = (
        !v.borda &&
        v.inc.length === 3 &&
        v.inc.every(a => {
          return Math.abs(a.angulo - 120) < this.epsG;
        })
      );

      const seis = (
        !v.borda &&
        v.inc.length === 6 &&
        v.inc.every(a => {
          return Math.abs(a.angulo - 60) < this.epsG;
        })
      );

      v.tipo = tres ? 3 : seis ? 6 : 0;
    });

    this.t1 = {
      x: 3 * this.s / 2,
      y: Math.sqrt(3) * this.s / 2
    };

    this.t2 = {
      x: 0,
      y: Math.sqrt(3) * this.s
    };

    this.indicePecas = this.criarIndice(
      this.pecas,
      p => p.box
    );

    this.indiceCelulas = this.criarIndice(
      this.celulas,
      c => c.box
    );

    this.indiceVertices = this.criarIndice(
      [...this.vertices.values()],
      v => ({
        xmin: v.p.x,
        xmax: v.p.x,
        ymin: v.p.y,
        ymax: v.p.y
      })
    );

    this.diagnosticar();
    this.atualizarCores();
    this.centralizar();

    this.tempos.geracao = performance.now() - inicio;
  },

  // ==========================================================
  // 6. VALIDAÇÃO DA MALHA INTEIRA
  // ==========================================================

  // Recorte de polígonos convexos anti-horários.
  // Não utiliza p5.clip().
  recortar(P, Q) {
    let saida = P.map(p => ({
      x: p.x,
      y: p.y
    }));

    for (
      let i = 0;
      i < Q.length && saida.length;
      i++
    ) {
      const a = Q[i];
      const b = Q[(i + 1) % Q.length];

      const entrada = saida;
      saida = [];

      for (let j = 0; j < entrada.length; j++) {
        const p = entrada[j];
        const q = entrada[(j + 1) % entrada.length];

        const dp = this.produto(a, b, p);
        const dq = this.produto(a, b, q);

        const ip = dp >= 0;
        const iq = dq >= 0;

        if (ip) {
          saida.push(p);
        }

        if (ip !== iq) {
          const t = dp / (dp - dq);

          saida.push({
            x: p.x + t * (q.x - p.x),
            y: p.y + t * (q.y - p.y)
          });
        }
      }
    }

    return saida;
  },

  intersecao(P, Q) {
    return Math.abs(
      this.area(this.recortar(P, Q))
    );
  },

  contem(P, p) {
    return P.every((a, i) => {
      return this.produto(
        a,
        P[(i + 1) % P.length],
        p
      ) >= -this.epsA;
    });
  },

  registrar(nome, esperado, obtido, tolerancia = 0) {
    const erro = typeof esperado === "number"
      ? Math.abs(obtido - esperado)
      : esperado === obtido ? 0 : 1;

    this.testes.push({
      nome,
      esperado,
      obtido,
      erro,
      tolerancia,
      ok: erro <= tolerancia
    });
  },

  diagnosticar() {
    this.testes = [];

    this.validarTransformacoes();

    this.registrar(
      "Quantidade de losangos",
      3 * this.n1 * this.n2,
      this.pecas.length
    );

    this.registrar(
      "Três classes de orientação",
      3,
      this.classes.length
    );

    const ids = new Set();

    this.pecas.forEach(p => {
      const P = p.P;
      const m = p.m;

      const id = P.map(a => this.chave(a))
        .sort().join("|");

      this.registrar(
        `${p.id}: coordenadas finitas`,
        true,
        P.every(a => {
          return Number.isFinite(a.x) &&
            Number.isFinite(a.y);
        })
      );

      this.registrar(
        `${p.id}: base inteira`,
        true,
        P.every(a => {
          return Number.isSafeInteger(a.u) &&
            Number.isSafeInteger(a.v);
        })
      );

      this.registrar(
        `${p.id}: convexidade`,
        true,
        P.every((a, i) => {
          return this.produto(
            a,
            P[(i + 1) % 4],
            P[(i + 2) % 4]
          ) > this.epsA;
        })
      );

      this.registrar(
        `${p.id}: orientação e área não nula`,
        true,
        m.area > this.epsA
      );

      this.registrar(
        `${p.id}: peça única`,
        false,
        ids.has(id)
      );

      ids.add(id);

      m.lados.forEach((valor, k) => {
        this.registrar(
          `${p.id}: lado ${k}`,
          this.s,
          valor,
          this.epsL
        );
      });

      m.angulos.forEach((valor, k) => {
        this.registrar(
          `${p.id}: ângulo ${k}`,
          k % 2 ? 60 : 120,
          valor,
          this.epsG
        );
      });

      [...m.diagonais]
        .sort((a, b) => a - b)
        .forEach((valor, k) => {
          this.registrar(
            `${p.id}: diagonal ${k}`,
            this.s * (k ? Math.sqrt(3) : 1),
            valor,
            this.epsL
          );
        });

      this.registrar(
        `${p.id}: diagonais perpendiculares`,
        0,
        m.dot,
        this.epsA
      );

      this.registrar(
        `${p.id}: área`,
        Math.sqrt(3) * this.s * this.s / 2,
        m.area,
        this.epsA
      );

      this.registrar(
        `${p.id}: classe válida`,
        true,
        p.classe >= 0 && p.classe < 3
      );

      this.registrar(
        `${p.id}: contido no hexágono`,
        m.area,
        this.intersecao(P, p.celula.P),
        this.epsA
      );
    });

    this.arestas.forEach(e => {
      this.registrar(
        `Aresta ${e.key}: incidências`,
        this.fronteira.has(e.key) ? 1 : 2,
        e.inc.length
      );

      if (e.inc.length === 2) {
        this.registrar(
          `Aresta ${e.key}: sentidos opostos`,
          true,
          this.chave(e.inc[0].a) ===
            this.chave(e.inc[1].b)
        );
      }
    });

    const real = new Set(
      [...this.arestas]
        .filter(([_, e]) => e.inc.length === 1)
        .map(([chave]) => chave)
    );

    this.registrar(
      "Fronteira da união coincide com hexágonos",
      true,
      real.size === this.fronteira.size &&
        [...real].every(chave => {
          return this.fronteira.has(chave);
        })
    );

    this.vertices.forEach(v => {
      if (v.borda) {
        this.registrar(
          `Vértice ${v.key}: sem excesso angular`,
          true,
          v.soma <= 360 + 6 * this.epsG
        );
      } else {
        this.registrar(
          `Vértice ${v.key}: encontro completo 3 ou 6`,
          true,
          v.tipo === 3 || v.tipo === 6
        );

        this.registrar(
          `Vértice ${v.key}: soma angular`,
          360,
          v.soma,
          6 * this.epsG
        );
      }
    });

    const pares = this.paresEspaciais(
      this.indicePecas
    );

    let maior = 0;

    pares.forEach(([a, b]) => {
      maior = Math.max(
        maior,
        this.intersecao(a.P, b.P)
      );
    });

    this.registrar(
      "Maior interseção entre interiores dos losangos",
      0,
      maior,
      this.epsA
    );

    const paresHex = this.paresEspaciais(
      this.indiceCelulas
    );

    let hexMaior = 0;

    paresHex.forEach(([a, b]) => {
      hexMaior = Math.max(
        hexMaior,
        this.intersecao(a.P, b.P)
      );
    });

    this.registrar(
      "Maior interseção entre interiores dos hexágonos",
      0,
      hexMaior,
      this.epsA
    );

    this.paresHexTestados = paresHex.length;

    this.celulas.forEach(c => {
      this.registrar(
        `${c.id}: cobertura de área`,
        this.area(c.P),
        c.pecas.reduce((soma, p) => {
          return soma + p.m.area;
        }, 0),
        3 * this.epsA
      );
    });

    // A soma de áreas não é usada isoladamente.
    // Conclusão conjunta: contenção, interiores disjuntos,
    // igualdade de área e coincidência das fronteiras.
    this.registrar(
      "Uniões de losangos e hexágonos coincidem",
      true,
      this.testes.every(t => t.ok)
    );

    this.paresTestados = pares.length;
  },

  validarTransformacoes() {
    const P = this.celulaBase().pecas[0];

    const original = JSON.stringify(P);
    const m = this.medidas(P);

    const casos = [
      [
        "Translação",
        this.transladar(P, 2.3 * this.s, -1.7 * this.s),
        1
      ],
      [
        "Rotação",
        this.girar(
          P,
          Math.PI / 5,
          { x: this.s / 3, y: -this.s / 4 }
        ),
        1
      ],
      [
        "Reflexão",
        this.refletir(
          P,
          { x: this.s / 7, y: this.s / 9 },
          Math.PI / 8
        ),
        -1
      ]
    ];

    const erroOrdenado = (a, b) => {
      const A = [...a].sort((x, y) => x - y);
      const B = [...b].sort((x, y) => x - y);

      return Math.max(
        ...A.map((v, i) => Math.abs(v - B[i]))
      );
    };

    casos.forEach(([nome, Q, sinal]) => {
      const n = this.medidas(Q);

      this.registrar(
        `${nome}: lados preservados`,
        0,
        erroOrdenado(m.lados, n.lados),
        this.epsL
      );

      this.registrar(
        `${nome}: ângulos preservados`,
        0,
        erroOrdenado(m.angulos, n.angulos),
        this.epsG
      );

      this.registrar(
        `${nome}: diagonais preservadas`,
        0,
        erroOrdenado(m.diagonais, n.diagonais),
        this.epsL
      );

      this.registrar(
        `${nome}: módulo da área`,
        Math.abs(m.area),
        Math.abs(n.area),
        this.epsA
      );

      this.registrar(
        `${nome}: área orientada`,
        sinal * m.area,
        n.area,
        this.epsA
      );

      this.registrar(
        `${nome}: diagonais perpendiculares`,
        0,
        n.dot,
        this.epsA
      );
    });

    this.registrar(
      "Transformações: original intacto",
      original,
      JSON.stringify(P)
    );

    const refletido = casos[2][1];
    const normalizado = this.padronizar(refletido);

    this.registrar(
      "Reflexão reordenada: orientação positiva",
      true,
      this.area(normalizado) > 0
    );

    this.registrar(
      "Reflexão reordenada: área preservada",
      m.area,
      this.area(normalizado),
      this.epsA
    );

    const base = this.celulaBase();

    [0, 1, 2].forEach(r => {
      const rot = this.girar(
        P,
        r * 2 * Math.PI / 3
      );

      const erro = Math.max(
        ...rot.map((p, k) => {
          return this.distancia(p, base.pecas[r][k]);
        })
      );

      this.registrar(
        `Célula R${r}: rotação equivalente`,
        0,
        erro,
        this.epsL
      );
    });

    const det = Math.abs(
      this.t1.x * this.t2.y -
      this.t1.y * this.t2.x
    );

    this.registrar(
      "Célula: área igual ao determinante",
      det,
      this.area(base.H),
      3 * this.epsA
    );
  },

  // ==========================================================
  // 7. VISUALIZAÇÃO
  // ==========================================================

  tela(p) {
    return {
      x: this.vista.x + this.vista.z * p.x,
      y: this.vista.y - this.vista.z * p.y
    };
  },

  geometrico(p) {
    return {
      x: (p.x - this.vista.x) / this.vista.z,
      y: (this.vista.y - p.y) / this.vista.z
    };
  },

  centralizar() {
    const b = this.caixa(
      this.celulas.flatMap(c => c.P)
    );

    this.vista.z = Math.min(
      (width - 100) / (b.xmax - b.xmin),
      (height - 100) / (b.ymax - b.ymin)
    );

    this.zoomBase = this.vista.z;

    this.vista.x = width / 2 -
      this.vista.z * (b.xmin + b.xmax) / 2;

    this.vista.y = height / 2 +
      this.vista.z * (b.ymin + b.ymax) / 2;
  },

  cor(p) {
    if (this.modo === "orientacao") {
      return this.cores[p.classe];
    }

    if (this.modo === "posicao") {
      return [this.cores[2], this.cores[0], this.cores[1]][p.r];
    }

    const a = p.m.centro;

    const n = noise(
      a.x * this.escalaRuido + 1000,
      a.y * this.escalaRuido + 1000,
      37
    );

    const t = Math.max(0, Math.min(1, n)) * 3;
    const k = Math.min(2, Math.floor(t));
    const f = t - k;

    return lerpColor(
      color(this.ruidoCores[k]),
      color(this.ruidoCores[k + 1]),
      f * f * (3 - 2 * f)
    );
  },

  atualizarCores() {
    this.pecas.forEach(p => {
      p.cor = this.cor(p);
    });
  },

  poligono(P) {
    beginShape();

    P.forEach(p => {
      const q = this.tela(p);
      vertex(q.x, q.y);
    });

    endShape(CLOSE);
  },

  segmento(a, b) {
    const A = this.tela(a);
    const B = this.tela(b);

    line(A.x, A.y, B.x, B.y);
  },

  marcador(p, tipo, cor = "#FFFFFF", tam = 8) {
    const q = this.tela(p);

    stroke(cor);
    strokeWeight(2);
    noFill();

    if (tipo === 6) {
      rectMode(CENTER);
      rect(q.x, q.y, tam, tam);
    } else {
      circle(q.x, q.y, tam);
    }
  },

  seta(a, b, rotulo, cor = "#FFFFFF") {
    const A = this.tela(a);
    const B = this.tela(b);

    const ang = Math.atan2(
      B.y - A.y,
      B.x - A.x
    );

    stroke(cor);
    strokeWeight(2);

    line(A.x, A.y, B.x, B.y);

    for (const d of [-0.45, 0.45]) {
      line(
        B.x,
        B.y,
        B.x - 10 * Math.cos(ang + d),
        B.y - 10 * Math.sin(ang + d)
      );
    }

    noStroke();
    fill("#FFFFFF");

    text(
      rotulo,
      (A.x + B.x) / 2 + 6,
      (A.y + B.y) / 2 - 6
    );
  },

  desenhar() {
    const inicio = performance.now();

    background(this.fundo || "#000000");

    const p0 = this.geometrico({
      x: 0,
      y: height
    });

    const p1 = this.geometrico({
      x: width,
      y: 0
    });

    const janela = [
      { x: p0.x, y: p0.y },
      { x: p1.x, y: p0.y },
      { x: p1.x, y: p1.y },
      { x: p0.x, y: p1.y }
    ];

    const caixaVisivel = this.caixa(janela);

    const candidatas = this.consultar(
      this.indicePecas,
      caixaVisivel
    );

    const vistas = candidatas.filter(p => {
      return this.intersecao(p.P, janela) >
        1e-12 * this.s * this.s;
    });

    this.candidatos = candidatas.length;

    const celulasVisiveis = this.consultar(
      this.indiceCelulas,
      caixaVisivel
    ).filter(c => {
      return this.intersecao(c.P, janela) >
        1e-12 * this.s * this.s;
    });

    const verticesVisiveis = this.consultar(
      this.indiceVertices,
      caixaVisivel
    ).filter(v => {
      return (
        v.p.x >= p0.x && v.p.x <= p1.x &&
        v.p.y >= p0.y && v.p.y <= p1.y
      );
    });

    stroke("#161A19");
    strokeWeight(1.2);

    vistas.forEach(p => {
      fill(p.cor);
      this.poligono(p.P);
    });

    if (this.camadas.celulas) {
      noFill();
      stroke("#FFFFFF");
      strokeWeight(1);

      celulasVisiveis.forEach(c => this.poligono(c.P));
    }

    if (this.camadas.indices) {
      fill("#FFFFFF");
      noStroke();

      textAlign(CENTER, CENTER);
      textSize(11);

      vistas.forEach(p => {
        const q = this.tela(p.m.centro);
        text(p.id, q.x, q.y);
      });
    }

    verticesVisiveis.forEach(v => {
      if (this.camadas.vertices) {
        this.marcador(v.p, 3, "#FFFFFF", 4);
      }

      if (
        (v.tipo === 3 && this.camadas.tres) ||
        (v.tipo === 6 && this.camadas.seis)
      ) {
        this.marcador(v.p, v.tipo, "#FFFFFF", 12);
      }
    });

    textAlign(LEFT, BASELINE);
    textSize(13);

    if (this.camadas.vetores) {
      const O = this.celulas[0].centro;

      this.seta(
        O,
        {
          x: O.x + this.t1.x,
          y: O.y + this.t1.y
        },
        "t₁",
        "#F2C744"
      );

      this.seta(
        O,
        {
          x: O.x + this.t2.x,
          y: O.y + this.t2.y
        },
        "t₂",
        "#65B8A5"
      );
    }

    const destacar = p => {
      if (!vistas.includes(p)) {
        return;
      }

      noFill();
      stroke("#FFFFFF");
      strokeWeight(3);

      this.poligono(p.P);
    };

    if (this.selecionado?.tipo === "peca") {
      const p = this.selecionado.dado;

      destacar(p);

      stroke("#FFFFFF");
      strokeWeight(1.5);

      this.segmento(p.P[0], p.P[2]);
      this.segmento(p.P[1], p.P[3]);
    }

    if (this.selecionado?.tipo === "vertice") {
      const v = this.selecionado.dado;

      v.inc.forEach(a => destacar(a.peca));

      this.marcador(v.p, v.tipo, "#F2C744", 18);
    }

    if (this.comparacao) {
      this.comparacao.forEach(destacar);
    }

    if (this.repeticao) {
      const { a, b, vetor, nome } = this.repeticao;

      destacar(a);

      if (b) {
        destacar(b);
      }

      this.seta(
        a.m.centro,
        {
          x: a.m.centro.x + vetor.x,
          y: a.m.centro.y + vetor.y
        },
        nome,
        "#FFFFFF"
      );
    }

    if (this.ui.zoom && this.zoomBase) {
      const z = this.vista.z / this.zoomBase;
      this.ui.zoom.value = z;
      this.ui.zoom.previousElementSibling.querySelector('output').value = z.toFixed(2) + '×';
    }
    this.tempos.desenho = performance.now() - inicio;

    if (this.ui.desempenho) {
      this.ui.desempenho.textContent = (
        `Gerações: ${this.geracoes}; ` +
        `última geração e validação: ${
          this.fmt(this.tempos.geracao)
        } ms; ` +
        `último desenho: ${this.fmt(this.tempos.desenho)} ms; ` +
        `candidatas visuais: ${this.candidatos}; ` +
        `interseções examinadas na malha inteira: ` +
        `${this.paresTestados} pares de losangos e ` +
        `${this.paresHexTestados} de hexágonos.`
      );
    }

    if (this.ui.resumo) {
      const tres = [...this.vertices.values()]
        .filter(v => v.tipo === 3).length;

      const seis = [...this.vertices.values()]
        .filter(v => v.tipo === 6).length;

      this.ui.resumo.textContent = (
        `${this.n1} × ${this.n2} células | ` +
        `Esperado: ${3 * this.n1 * this.n2} | ` +
        `Gerado: ${this.pecas.length} | ` +
        `Visível: ${vistas.length} | ` +
        `Encontros completos: ${tres} de três e ${seis} de seis.`
      );
    }
  },

  fmt(v) {
    if (typeof v !== "number") {
      return String(v);
    }

    if (Math.abs(v) < 1e-5 && v !== 0) {
      return v.toExponential(3);
    }

    return Number(v.toFixed(6)).toString();
  },

  solicitarDesenho() {
    if (this.quadroPendente) {
      return;
    }

    this.quadroPendente = true;

    requestAnimationFrame(() => {
      this.quadroPendente = false;
      redraw();
    });
  },

  posEvento(e) {
    const r = this.canvas.elt.getBoundingClientRect();

    return {
      x: (e.clientX - r.left) * width / r.width,
      y: (e.clientY - r.top) * height / r.height
    };
  },

  instalarNavegacao() {
    const c = this.canvas.elt;

    c.style.cursor = "grab";

    c.addEventListener("pointerdown", e => {
      if (e.button !== 0) {
        return;
      }

      const q = this.posEvento(e);

      this.gesto = {
        id: e.pointerId,
        inicio: q,
        ultimo: q,
        moveu: false
      };

      c.setPointerCapture(e.pointerId);

      c.style.cursor = (
        this.arrastar ? "grabbing" : "crosshair"
      );

      e.preventDefault();
    });

    c.addEventListener("pointermove", e => {
      const q = this.posEvento(e);
      const g = this.geometrico(q);

      c.title = (
        `Coordenadas geométricas: ` +
        `(${this.fmt(g.x)}, ${this.fmt(g.y)})`
      );

      const gesto = this.gesto;

      if (!gesto || gesto.id !== e.pointerId) {
        return;
      }

      if (Math.hypot(
        q.x - gesto.inicio.x,
        q.y - gesto.inicio.y
      ) > 4) {
        gesto.moveu = true;
      }

      if (this.arrastar) {
        this.vista.x += q.x - gesto.ultimo.x;
        this.vista.y += q.y - gesto.ultimo.y;

        this.solicitarDesenho();
      }

      gesto.ultimo = q;

      e.preventDefault();
    });

    c.addEventListener("pointerup", e => {
      const gesto = this.gesto;

      if (!gesto || gesto.id !== e.pointerId) {
        return;
      }

      if (!gesto.moveu) {
        this.selecionar(this.posEvento(e));
      }

      this.gesto = null;

      if (c.hasPointerCapture(e.pointerId)) {
        c.releasePointerCapture(e.pointerId);
      }

      c.style.cursor = (
        this.arrastar ? "grab" : "crosshair"
      );

      e.preventDefault();
    });

    const cancelar = () => {
      this.gesto = null;

      c.style.cursor = (
        this.arrastar ? "grab" : "crosshair"
      );
    };

    c.addEventListener("pointercancel", cancelar);
    c.addEventListener("lostpointercapture", cancelar);

    c.addEventListener("wheel", e => {
      const q = this.posEvento(e);
      const g = this.geometrico(q);

      const z = Math.max(
        0.15 * this.zoomBase,

        Math.min(
          20 * this.zoomBase,
          this.vista.z * Math.exp(-e.deltaY * 0.001)
        )
      );

      this.vista.z = z;

      this.vista.x = q.x - z * g.x;
      this.vista.y = q.y + z * g.y;

      this.solicitarDesenho();

      e.preventDefault();
    }, {
      passive: false
    });
  },

  // ==========================================================
  // 8. INTERFACE
  // ==========================================================

  // Interface lateral; o modelo e os testes do sketch original são preservados.
  criarUI() {
    const css = document.createElement('style');
    css.textContent = `
    *{box-sizing:border-box}body{margin:0;background:#0b1019;color:#f5f7fa;font:16px/1.55 system-ui,sans-serif}button,input,select{font:inherit}button,select{color:#fff;background:#202c40;border:1px solid #465470;border-radius:8px;padding:9px 12px}button{cursor:pointer}button:hover{background:#31445f}button:focus-visible,input:focus-visible,select:focus-visible,summary:focus-visible{outline:3px solid #59dbc2;outline-offset:3px}input[type=range]{width:100%;accent-color:#59dbc2}input[type=checkbox]{accent-color:#59dbc2}input[type=color]{width:52px;height:32px;border:0;background:transparent;cursor:pointer}select{width:100%}main{max-width:1500px;margin:auto;padding:28px}header{margin-bottom:22px}h1{font-size:clamp(28px,3vw,42px);line-height:1.15;margin:8px 0 12px;letter-spacing:-.03em}h2{font-size:22px;margin:0 0 14px}h3{font-size:17px;margin:0 0 12px}.eyebrow{color:#59dbc2;text-transform:uppercase;letter-spacing:.14em;font-size:13px}p{margin:8px 0 14px}.muted{color:#bdc8da}.workspace{display:grid;grid-template-columns:minmax(0,1fr) 310px;gap:18px;align-items:start}.stage{min-width:0;border:1px solid #344258;border-radius:16px;overflow:hidden;background:#000}.stage canvas{display:block;touch-action:none;max-width:100%;height:auto!important}.caption{padding:12px 16px;background:#131d2c;color:#d2dbea;font-size:14px}.controls,.card{background:#131d2c;border:1px solid #344258;border-radius:14px;padding:20px}.group+.group{border-top:1px solid #344258;margin-top:18px;padding-top:18px}.field{display:block;margin:12px 0}.line{display:flex;gap:10px;align-items:center;justify-content:space-between}.buttons{display:flex;gap:8px;flex-wrap:wrap}.buttons button{flex-grow:1}label{font-size:14px}.hint{font-size:14px;color:#bdc8da}output{font-variant-numeric:tabular-nums;color:#59dbc2}.below{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-top:18px}.wide{grid-column:1/-1}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.7 ui-monospace,monospace;margin:10px 0;color:#e8eff9}.tests{max-height:330px;overflow:auto}.status{border-left:3px solid #59dbc2;padding-left:12px}summary{cursor:pointer;font-weight:600}.explorations li{margin:14px 0}.pill{display:inline-block;padding:4px 9px;background:#26394a;border-radius:20px;font-size:13px;color:#a6eadb}a{color:#79e0cf}footer{padding:24px 0;color:#bdc8da;font-size:14px}@media(max-width:850px){main{padding:16px}.workspace{grid-template-columns:1fr}.below{grid-template-columns:1fr}.wide{grid-column:auto}.controls{padding:16px}}
    `; document.head.appendChild(css);
    const el=(tag,parent,text,cls)=>{const a=document.createElement(tag);if(text)a.textContent=text;if(cls)a.className=cls;if(parent)parent.appendChild(a);return a;};
    const root=el('main',document.body),header=el('header',root);
    el('div',header,'Geometria • exploração interativa','eyebrow');
    el('h1',header,'Tesselação - Rhombille');
    el('p',header,'Três losangos formam uma célula hexagonal. Repita a célula, investigue os encontros e descubra por que a malha parece um conjunto de cubos.','muted');
    const work=el('div',root,null,'workspace'),stage=el('div',work,null,'stage');
    this.ui.canvasHost=el('div',stage);this.canvas.parent(this.ui.canvasHost);
    this.canvas.elt.setAttribute('aria-label','Tesselação Rhombille interativa. Clique em uma peça ou vértice para inspecionar.');
    this.canvas.elt.setAttribute('role','img');
    el('div',stage,'Arraste para deslocar • use a roda para ampliar • clique para selecionar.','caption');
    const aside=el('aside',work,null,'controls');aside.setAttribute('aria-label','Controles da tesselação');
    const group=title=>{const g=el('section',aside,null,'group');el('h3',g,title);return g;};
    const btn=(parent,label,fn)=>{const b=el('button',parent,label);b.type='button';b.onclick=fn;return b;};
    const slider=(parent,label,min,max,step,value,fn,commit=false)=>{const l=el('label',parent,null,'field'),r=el('div',l,null,'line');el('span',r,label);const o=el('output',r,String(value));const input=el('input',l);input.type='range';Object.assign(input,{min,max,step,value});input.setAttribute('aria-label',label);input.oninput=()=>{o.value=input.value;if(!commit)fn(+input.value);};if(commit)input.onchange=()=>fn(+input.value);return input;};
    const select=(parent,label,options,value,fn)=>{const l=el('label',parent,label,'field'),a=el('select',l);a.setAttribute('aria-label',label);options.forEach(([v,t])=>{const o=el('option',a,t);o.value=v;});a.value=value;a.onchange=()=>fn(a.value);return a;};
    const change=()=>{this.gerar();this.relatorio();this.painel();this.solicitarDesenho();};
    const model=group('Malha');
    this.ui.n1=slider(model,'Células em t₁ (N₁)',1,10,1,this.n1,v=>{this.n1=v;change();},true);
    this.ui.n2=slider(model,'Células em t₂ (N₂)',1,10,1,this.n2,v=>{this.n2=v;change();},true);
    el('p',model,'Inteiros de 1 a 10. Até 300 losangos. Aplicação ao soltar o controle. Lado fixo s = 45 unidades geométricas.','hint');
    const view=group('Visualização');
    this.ui.zoom=slider(view,'Zoom da câmera',0.15,20,0.05,1,v=>{const g=this.geometrico({x:width/2,y:height/2});this.vista.z=v*this.zoomBase;this.vista.x=width/2-g.x*this.vista.z;this.vista.y=height/2+g.y*this.vista.z;this.solicitarDesenho();});
    const vb=el('div',view,null,'buttons');btn(vb,'Centralizar',()=>{this.centralizar();this.solicitarDesenho();});
    btn(vb,'Limpar seleção',()=>{this.selecionado=null;this.comparacao=null;this.repeticao=null;this.painel();this.solicitarDesenho();});
    el('p',view,'A câmera altera apenas a vista. As medidas permanecem iguais. Construção estática: não há tempo físico nem reprodução.','hint');
    const paint=group('Cores');
    this.ui.palette=select(paint,'Paleta',[['original','Original'],['bauhaus','Bauhaus'],['oceano','Oceano'],['violeta','Violeta e coral']],'original',v=>{const p={original:['#F2C744','#138F91','#E77832'],bauhaus:['#E53935','#F2C744','#2463C9'],oceano:['#047C91','#65D4C6','#C4F1E8'],violeta:['#9B77EE','#F07984','#F0C870']}[v];this.cores=[...p];this.ruidoCores=[...p,p[0]];this.ui.colors.forEach((i,k)=>i.value=p[k]);this.atualizarCores();this.solicitarDesenho();});
    this.ui.colorMode=select(paint,'Regra de coloração',[['orientacao','Orientação dos losangos'],['posicao','Posição na célula'],['ruido','Variação suave (ruído)']],this.modo,v=>{this.modo=v;this.atualizarCores();this.solicitarDesenho();});
    const colors=el('div',paint,null,'line');this.ui.colors=this.cores.map((c,k)=>{const l=el('label',colors,'Cor '+(k+1)),i=el('input',l);i.type='color';i.value=c;i.setAttribute('aria-label','Cor '+(k+1));i.oninput=()=>{this.cores[k]=i.value;this.ruidoCores=[...this.cores,this.cores[0]];this.atualizarCores();this.solicitarDesenho();};return i;});
    this.ui.noise=slider(paint,'Escala do ruído',0.001,0.03,0.0005,this.escalaRuido,v=>{this.escalaRuido=v;this.atualizarCores();this.solicitarDesenho();});
    this.ui.bg=select(paint,'Fundo',[['#000000','Preto'],['#101b2c','Azul profundo']],'#000000',v=>{this.fundo=v;this.solicitarDesenho();});
    const layers=group('Camadas');
    Object.entries({celulas:'Células hexagonais',vertices:'Vértices',indices:'Identificação das peças',vetores:'Vetores de translação',tres:'Encontros de 3 losangos',seis:'Encontros de 6 losangos'}).forEach(([k,t])=>{const l=el('label',layers,null,'field'),i=el('input',l);i.type='checkbox';i.onchange=()=>{this.camadas[k]=i.checked;this.solicitarDesenho();};el('span',l,' '+t);});
    const tools=group('Ferramentas'),tb=el('div',tools,null,'buttons');
    btn(tb,'Exportar PNG',()=>this.exportarPNG());btn(tb,'Relatório TXT',()=>this.exportarTXT());
    btn(tools,'Restaurar configuração',()=>{this.n1=3;this.n2=3;this.modo='orientacao';this.escalaRuido=.006;this.fundo='#000000';this.cores=['#F2C744','#138F91','#E77832'];this.ruidoCores=[...this.cores,'#65B8A5'];this.ui.n1.value=3;this.ui.n2.value=3;[this.ui.n1,this.ui.n2].forEach(i=>i.previousElementSibling.querySelector('output').value=3);this.ui.palette.value='original';this.ui.colorMode.value='orientacao';this.ui.bg.value='#000000';this.ui.noise.value=.006;this.ui.noise.previousElementSibling.querySelector('output').value='.006';this.ui.colors.forEach((i,k)=>i.value=this.cores[k]);Object.keys(this.camadas).forEach(k=>this.camadas[k]=false);layers.querySelectorAll('input').forEach(i=>i.checked=false);change();});
    el('p',tools,'O PNG registra a vista atual do canvas, com cores e destaques.','hint');
    const below=el('div',root,null,'below');
    const info=el('section',below,null,'card wide');el('h2',info,'Parâmetros e verificações');
    this.ui.resumo=el('p',info);this.ui.estado=el('p',info,null,'status');this.ui.estado.setAttribute('role','status');
    el('p',info,'Medidas em unidades geométricas arbitrárias (u.g.); áreas em u.g.². Os controles N₁ e N₂ alteram apenas o recorte finito da tesselação infinita.','hint');
    this.ui.detalhes=el('details',info);el('summary',this.ui.detalhes,'Ver relatório geométrico completo');this.ui.testes=el('pre',this.ui.detalhes,null,'tests');this.ui.detalhes.ontoggle=()=>{if(this.ui.detalhes.open)this.textoTestes();};
    const perf=el('details',info);el('summary',perf,'Desempenho e atualização');this.ui.desempenho=el('p',perf,null,'hint');
    const pick=el('section',below,null,'card wide');el('h2',pick,'Seleção e investigações');
    const pb=el('div',pick,null,'buttons');btn(pb,'Comparar congruência',()=>this.investigarCongruencia());btn(pb,'Comparar encontros',()=>this.investigarEncontros());btn(pb,'Translação t₁',()=>this.investigarRepeticao(1,0,'t₁'));btn(pb,'Translação t₂',()=>this.investigarRepeticao(0,1,'t₂'));btn(pb,'Translação t₁ − t₂',()=>this.investigarRepeticao(1,-1,'t₁ − t₂'));
    this.ui.painel=el('pre',pick);
    const math=el('section',below,null,'card');el('h2',math,'O modelo matemático');
    el('p',math,'A tesselação Rhombille recobre o plano com losangos congruentes de lados s e ângulos 60° e 120°. Três peças compõem um hexágono regular. A região exibida contém 3N₁N₂ losangos.');
    el('pre',math,'d₁ = s; d₂ = √3 s\nA_losango = √3 s²/2\nA_hexágono = 3√3 s²/2\nt₁ = (3s/2, √3 s/2)\nt₂ = (0, √3 s)\nCᵢⱼ = i t₁ + j t₂');
    el('p',math,'Nos encontros interiores, 3 × 120° = 360° ou 6 × 60° = 360°. Vértices da borda têm encontros incompletos porque o desenho é um recorte. As diagonais de cada losango são perpendiculares.');
    el('p',math,'A aparência de cubos é um efeito de cor e orientação: os dados representam figuras planas, sem volume ou perspectiva.');
    const exp=el('section',below,null,'card');el('h2',exp,'Propostas de exploração');const list=el('ol',exp,null,'explorations');
    ['Aumente N₁ e N₂. Observe a contagem e verifique N = 3N₁N₂; depois compare o crescimento da borda com o interior.','Ative os encontros de 3 e de 6 peças e clique em um vértice. Investigue por que a soma dos ângulos interiores é 360°.','Use “Comparar congruência”. Compare lados, ângulos, diagonais e áreas de peças com orientações distintas.','Ative os vetores e use as translações. Verifique que mudar a posição por t₁ ou t₂ preserva o losango e sua orientação.','Alterne Original, Bauhaus e as regras de cor. Observe a impressão de cubos e confirme que as medidas e o número de peças permanecem iguais.'].forEach(t=>el('li',list,t));
    const foot=el('footer',root);el('span',foot,'Adaptação do sketch RhombilleCellExtension_nxn_Consolidado • ');const a=el('a',foot,'Abrir construção original');a.href='https://editor.p5js.org/ppbr/sketches/MVojAH4Ty';a.target='_blank';a.rel='noopener';
  },

  relatorio() {
    const falhas = this.testes.filter(t => !t.ok);

    const borda = [...this.vertices.values()]
      .filter(v => v.borda).length;

    this.ui.estado.textContent = (
      `${falhas.length ? "FALHA INTERNA" : "REGIÃO VALIDADA"}: ` +
      `${this.testes.length - falhas.length}/` +
      `${this.testes.length} testes aprovados. ` +
      `Aviso de borda: ${borda} encontros incompletos no recorte. ` +
      `Limite: ${this.limite} peças.`
    );

    if (this.ui.detalhes.open) {
      this.textoTestes();
    } else {
      this.ui.testes.textContent = (
        "Abra esta seção para montar o relatório completo."
      );
    }
  },

  textoTestes() {
    this.ui.testes.textContent = this.testes.map(t => {
      return (
        `${t.ok ? "OK" : "FALHA"} | ${t.nome} | ` +
        `esperado: ${this.fmt(t.esperado)} | ` +
        `obtido: ${this.fmt(t.obtido)} | ` +
        `erro: ${this.fmt(t.erro)} | ` +
        `tolerância: ${this.fmt(t.tolerancia)}`
      );
    }).join("\n");
  },

  // ==========================================================
  // 9. SELEÇÃO E EXPLORAÇÃO MATEMÁTICA
  // ==========================================================

  selecionar(q) {
    const g = this.geometrico(q);

    let proximo = null;
    let menor = 11;

    const raio = 11 / this.vista.z;

    const candidatosV = this.consultar(
      this.indiceVertices,
      {
        xmin: g.x - raio,
        xmax: g.x + raio,
        ymin: g.y - raio,
        ymax: g.y + raio
      }
    );

    candidatosV.forEach(v => {
      const t = this.tela(v.p);

      const d = Math.hypot(
        q.x - t.x,
        q.y - t.y
      );

      if (d < menor) {
        menor = d;
        proximo = v;
      }
    });

    this.comparacao = null;
    this.repeticao = null;

    if (proximo) {
      this.selecionado = {
        tipo: "vertice",
        dado: proximo
      };
    } else {
      const candidatas = this.consultar(
        this.indicePecas,
        {
          xmin: g.x,
          xmax: g.x,
          ymin: g.y,
          ymax: g.y
        }
      );

      const p = candidatas.find(peca => {
        return this.contem(peca.P, g);
      });

      this.selecionado = p
        ? { tipo: "peca", dado: p }
        : null;
    }

    this.painel();
    redraw();
  },

  painel(extra = "") {
    const f = v => this.fmt(v);
    const t1 = this.t1;
    const t2 = this.t2;

    let txt = (
      `PERIODICIDADE\n` +
      `t₁ = (${f(t1.x)}, ${f(t1.y)})\n` +
      `t₂ = (${f(t2.x)}, ${f(t2.y)})\n` +
      `t₁ − t₂ = (${f(t1.x - t2.x)}, ${f(t1.y - t2.y)})\n` +
      `|t₁| = ${f(Math.hypot(t1.x, t1.y))}; ` +
      `|t₂| = ${f(Math.hypot(t2.x, t2.y))}\n` +
      `Área fundamental |det(t₁,t₂)| = ${
        f(Math.abs(t1.x * t2.y - t1.y * t2.x))
      }\n` +
      `Área do primeiro hexágono = ${
        f(this.area(this.celulas[0].P))
      }\n\n`
    );

    if (!this.selecionado) {
      txt += (
        "Clique no interior de um losango " +
        "ou próximo de um vértice.\n"
      );
    } else if (this.selecionado.tipo === "peca") {
      const p = this.selecionado.dado;
      const m = p.m;

      txt += (
        `${p.id}\n` +
        `Orientação da diagonal maior: ${f(m.theta)}° ` +
        "(módulo 180°)\n" +
        `Lados AB, BC, CD, DA: ${m.lados.map(f).join("; ")}\n` +
        `Ângulos A, B, C, D: ${m.angulos.map(f).join("°; ")}°\n` +
        `Diagonais AC e BD: ${m.diagonais.map(f).join("; ")}\n` +
        `Produto escalar das diagonais: ${f(m.dot)}\n` +
        `Área orientada: ${f(m.area)}\n` +
        `Área geométrica: ${f(Math.abs(m.area))}\n` +
        `Centro: (${f(m.centro.x)}, ${f(m.centro.y)})\n`
      );

      p.P.forEach((a, k) => {
        txt += (
          `${"ABCD"[k]}: (${f(a.x)}, ${f(a.y)}); ` +
          `base inteira (${a.u}, ${a.v})\n`
        );
      });
    } else {
      const v = this.selecionado.dado;

      txt += (
        `VÉRTICE (${v.key})\n` +
        `Posição: (${f(v.p.x)}, ${f(v.p.y)})\n` +
        `Peças incidentes: ${v.inc.length}\n` +
        `Ângulos: ${v.inc.map(a => f(a.angulo)).join("° + ")}°\n` +
        `Soma: ${f(v.soma)}°\n`
      );

      txt += v.borda
        ? "Encontro incompleto no recorte: vértice da borda.\n"
        : `Encontro completo: ${v.tipo} losangos.\n`;

      v.inc.forEach(a => {
        txt += (
          `${a.peca.id}, vértice ${"ABCD"[a.k]}: ` +
          `${f(a.angulo)}°\n`
        );
      });
    }

    this.ui.painel.textContent = (
      txt + (extra ? "\n" + extra : "")
    );
  },

  investigarCongruencia() {
    const a = this.selecionado?.tipo === "peca"
      ? this.selecionado.dado
      : this.pecas[0];

    const b = this.pecas.find(p => {
      return p.classe !== a.classe;
    });

    if (!b) {
      return;
    }

    this.selecionado = { tipo: "peca", dado: a };
    this.comparacao = [a, b];
    this.repeticao = null;

    const dif = (A, B) => {
      const aa = [...A].sort((x, y) => x - y);
      const bb = [...B].sort((x, y) => x - y);

      return Math.max(
        ...aa.map((v, i) => Math.abs(v - bb[i]))
      );
    };

    const dl = dif(a.m.lados, b.m.lados);
    const dg = dif(a.m.angulos, b.m.angulos);
    const dd = dif(a.m.diagonais, b.m.diagonais);

    const da = Math.abs(
      Math.abs(a.m.area) -
      Math.abs(b.m.area)
    );

    const ok = (
      dl <= this.epsL &&
      dg <= this.epsG &&
      dd <= this.epsL &&
      da <= this.epsA
    );

    this.painel(
      `INVESTIGAÇÃO 1 — ${a.id} e ${b.id}\n` +
      `Orientações: ${this.fmt(a.m.theta)}° e ${
        this.fmt(b.m.theta)
      }°\n` +
      `Erros máximos: lados ${this.fmt(dl)}, ` +
      `ângulos ${this.fmt(dg)}°, ` +
      `diagonais ${this.fmt(dd)}, áreas ${this.fmt(da)}.\n` +
      `Congruência numérica dentro das tolerâncias: ${
        ok ? "OK" : "FALHA"
      }.\n` +
      "Para fundamentar a congruência, compare os quatro lados " +
      "e o ângulo compreendido entre lados consecutivos."
    );

    redraw();
  },

  investigarEncontros() {
    const a = [...this.vertices.values()]
      .find(v => v.tipo === 3);

    const b = [...this.vertices.values()]
      .find(v => v.tipo === 6);

    this.comparacao = null;
    this.repeticao = null;

    if (a) {
      this.selecionado = {
        tipo: "vertice",
        dado: a
      };
    }

    const descricao = [a, b].map(v => {
      if (v) {
        return (
          `Vértice ${v.key}: ${v.inc.length} ângulos de ` +
          `${this.fmt(v.inc[0].angulo)}°; ` +
          `soma ${this.fmt(v.soma)}°.`
        );
      }

      return (
        "Não há encontro completo de seis losangos neste recorte. " +
        "Aumente N₁ e N₂."
      );
    }).join("\n");

    this.painel(
      "INVESTIGAÇÃO 2\n" +
      descricao +
      "\nPor que os dois encontros ocupam uma volta completa? " +
      "Clique em cada tipo para comparar as incidências."
    );

    redraw();
  },

  investigarRepeticao(di, dj, nome) {
    const a = this.selecionado?.tipo === "peca"
      ? this.selecionado.dado
      : this.pecas[0];

    const i = a.celula.i + di;
    const j = a.celula.j + dj;

    const b = this.pecas.find(p => {
      return (
        p.celula.i === i &&
        p.celula.j === j &&
        p.r === a.r
      );
    });

    const vetor = {
      x: di * this.t1.x + dj * this.t2.x,
      y: di * this.t1.y + dj * this.t2.y
    };

    this.selecionado = { tipo: "peca", dado: a };
    this.comparacao = null;
    this.repeticao = { a, b, vetor, nome };

    let txt = (
      `INVESTIGAÇÃO 3 — ${nome}\n` +
      `Deslocamento: (${this.fmt(vetor.x)}, ${
        this.fmt(vetor.y)
      })\n`
    );

    if (b) {
      const erro = Math.max(
        ...a.P.map((p, k) => {
          return Math.hypot(
            p.x + vetor.x - b.P[k].x,
            p.y + vetor.y - b.P[k].y
          );
        })
      );

      txt += (
        `Cópia: ${b.id}\n` +
        "Maior erro de correspondência dos quatro vértices: " +
        `${this.fmt(erro)}\n` +
        `Esperado: 0; tolerância: ${this.fmt(this.epsL)}; ` +
        `estado: ${erro <= this.epsL ? "OK" : "FALHA"}.\n`
      );
    } else {
      txt += (
        "A cópia correspondente está fora do recorte gerado. " +
        "Não é uma falha de periodicidade.\n"
      );
    }

    this.painel(
      txt +
      "Como repetir esse deslocamento várias vezes? " +
      "Escolha outra peça e compare os mesmos vértices locais."
    );

    redraw();
  },

  // ==========================================================
  // 10. EXPORTAÇÃO
  // ==========================================================

  exportarPNG() {
    // Atualizar imediatamente antes de salvar.
    this.desenhar();

    saveCanvas(
      this.canvas.elt,
      `Rhombille_${this.n1}x${this.n2}_vista_atual`,
      "png"
    );
  },

  exportarTXT() {
    const cabecalho = [
      "Rhombille — diagnóstico da malha inteira",

      `Células: ${this.n1} x ${this.n2}; ` +
      `peças esperadas: ${3 * this.n1 * this.n2}; ` +
      `peças geradas: ${this.pecas.length}`,

      `s=${this.s}; EPS_L=${this.epsL}; ` +
      `EPS_A=${this.epsA}; EPS_ANG=${this.epsG}`,

      `Vista: zoom=${this.vista.z}; ` +
      `ox=${this.vista.x}; oy=${this.vista.y}`,

      `Modo cromático: ${this.modo}; ` +
      `escala do ruído: ${this.escalaRuido}`,

      "Vértices de borda são encontros incompletos no recorte; " +
      "não são falhas internas.",

      "Nome | Esperado | Obtido | Erro | Tolerância | Estado"
    ];

    const linhas = this.testes.map(t => {
      return [
        t.nome,
        t.esperado,
        t.obtido,
        t.erro,
        t.tolerancia,
        t.ok ? "OK" : "FALHA"
      ].join(" | ");
    });

    const texto = "\ufeff" +
      [...cabecalho, ...linhas].join("\n");

    const url = URL.createObjectURL(
      new Blob(
        [texto],
        { type: "text/plain;charset=utf-8" }
      )
    );

    const a = document.createElement("a");

    a.href = url;
    a.download = (
      `Rhombille_${this.n1}x${this.n2}_diagnosticos.txt`
    );

    document.body.appendChild(a);

    a.click();
    a.remove();

    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  }
};

// ============================================================
// INICIALIZAÇÃO DO p5.js
// ============================================================

function setup() {
  pixelDensity(1);

  RH.canvas = createCanvas(
    RH_CFG.largura,
    RH_CFG.altura
  );

  colorMode(RGB, 255);

  noiseSeed(417);
  noiseDetail(3, 0.5);

  noLoop();

  RH.criarUI();
  ajustarCanvasRhombille(true);
  RH.gerar();

  RH.relatorio();
  RH.painel();

  RH.instalarNavegacao();
}

function draw() {
  RH.desenhar();
}
// Redimensionamento altera apenas câmera e canvas, sem regenerar peças.
function ajustarCanvasRhombille(inicial = false) {
  if (!RH.ui.canvasHost) return;
  const centro = RH.geometrico({x: width/2, y: height/2});
  const w = Math.max(240, Math.floor(RH.ui.canvasHost.clientWidth));
  const h = Math.max(340, Math.min(760, Math.round(w * .78)));
  resizeCanvas(w, h, true);
  if (!inicial) {
    RH.vista.x = w/2 - centro.x * RH.vista.z;
    RH.vista.y = h/2 + centro.y * RH.vista.z;
    RH.solicitarDesenho();
  }
}
function windowResized() { ajustarCanvasRhombille(); }
