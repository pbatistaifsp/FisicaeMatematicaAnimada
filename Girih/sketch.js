// ============================================================
// GIRIH — EDITOR MANUAL — PROMPTS 1 A 4
// p5.js em modo global.
// ============================================================

// ============================================================
// 1. CONSTANTES E TABELAS ORNAMENTAIS
// ============================================================

const BAUHAUS = Object.freeze({
  vermelho: "#D62828",
  amarelo: "#F2C230",
  azul: "#2355A4",
  preto: "#161616",
  branco: "#F4F0E6"
});

const RAD = Math.PI / 180;

const DEFINICOES = [
  {
    id: "decagono",
    nome: "Decágono",
    angulos: Array(10).fill(144),
    ordem: 10,
    eixos: 10,
    cor: BAUHAUS.vermelho
  },
  {
    id: "pentagono",
    nome: "Pentágono",
    angulos: Array(5).fill(108),
    ordem: 5,
    eixos: 5,
    cor: BAUHAUS.amarelo
  },
  {
    id: "losango",
    nome: "Losango",
    angulos: [72, 108, 72, 108],
    ordem: 2,
    eixos: 2,
    cor: BAUHAUS.azul
  },
  {
    id: "hexagono",
    nome: "Hexágono alongado",
    angulos: [72, 144, 144, 72, 144, 144],
    ordem: 2,
    eixos: 2,
    cor: BAUHAUS.branco
  },
  {
    id: "gravata",
    nome: "Gravata",
    angulos: [72, 72, 216, 72, 72, 216],
    ordem: 2,
    eixos: 2,
    cor: BAUHAUS.vermelho
  }
];

const TABELAS = {
  decagono: Array.from(
    { length: 10 },
    (_, i) => [2 * i, 2 * ((i + 2) % 10) + 1]
  ),

  pentagono: Array.from(
    { length: 5 },
    (_, i) => [2 * i, 2 * ((i + 1) % 5) + 1]
  ),

  losango: [
    [1, 6], [2, 5], [0, 3], [4, 7]
  ],

  hexagono: [
    [4, 7], [1, 10], [6, 9],
    [0, 3], [2, 5], [8, 11]
  ],

  gravata: [
    [6, 9], [0, 3], [4, 7],
    [1, 10], [2, 11], [5, 8]
  ]
};

// ============================================================
// 2. ESTADOS INDEPENDENTES
// ============================================================

const geometria = {
  lado: 45,
  biblioteca: new Map()
};

const editor = {
  inicial: "decagono",
  candidato: "pentagono",
  orientacao: 0,

  pecas: [],
  proximoId: 1,

  selecionada: null,
  destino: null,

  alternativas: [],
  indice: 0,
  previa: null,

  historico: [],

  modo: "sobreposto",
  mostrarLivres: true,
  contorno: 2,
  tracado: 3,

  mensagem: "Selecione uma peça e uma aresta livre."
};

const camera = {
  cx: 0,
  cy: 0,
  escala: 1,
  zoom: 1,
  px: 0,
  py: 0
};

const edicao = {
  desfazer: [],
  refazer: [],
  restaurando: false
};

const topologia = {
  componentes: [],
  lacunas: [],
  contornos: [],
  ramificadas: 0,
  invalida: false
};

const apresentacao = {
  coloracao: "tipo",
  semente: 137,
  fundo: "escuro",

  preenchimentos: true,
  opacidade: 1,
  contornos: true,
  ornamentacao: true,

  vertices: false,
  identificadores: false,
  pontosMedios: false,
  lacunas: true
};

const cacheCores = new Map();

const PALETA_GIRIH = Object.freeze(
  Object.values(BAUHAUS)
);

const ui = {};

let canvasGirih;
let areaCanvas;
let painel;
let info;
let gesto = null;

// ============================================================
// 3. OPERAÇÕES VETORIAIS E POLIGONAIS
// ============================================================

const soma = (a, b) => ({
  x: a.x + b.x,
  y: a.y + b.y
});

const sub = (a, b) => ({
  x: a.x - b.x,
  y: a.y - b.y
});

const mult = (a, k) => ({
  x: a.x * k,
  y: a.y * k
});

const cruz = (a, b) =>
  a.x * b.y - a.y * b.x;

const dot = (a, b) =>
  a.x * b.x + a.y * b.y;

const norma = a =>
  Math.hypot(a.x, a.y);

const distancia = (a, b) =>
  norma(sub(a, b));

function unit(a) {
  const n = norma(a);

  if (n <= 1e-14) {
    throw new Error(
      "Vetor nulo em uma operação geométrica."
    );
  }

  return mult(a, 1 / n);
}

function rot(a, t) {
  const c = Math.cos(t);
  const s = Math.sin(t);

  return {
    x: a.x * c - a.y * s,
    y: a.x * s + a.y * c
  };
}

function area(v) {
  return v.reduce(
    (total, a, i) =>
      total + cruz(a, v[(i + 1) % v.length]),
    0
  ) / 2;
}

function centroide(v) {
  let c = { x: 0, y: 0 };
  let k = 0;

  v.forEach((a, i) => {
    const b = v[(i + 1) % v.length];
    const z = cruz(a, b);

    k += z;
    c = soma(c, mult(soma(a, b), z));
  });

  if (Math.abs(k) <= 1e-14) {
    throw new Error("Polígono sem área.");
  }

  return mult(c, 1 / (3 * k));
}

function caixa(v) {
  return {
    minX: Math.min(...v.map(p => p.x)),
    maxX: Math.max(...v.map(p => p.x)),
    minY: Math.min(...v.map(p => p.y)),
    maxY: Math.max(...v.map(p => p.y))
  };
}

function arestas(v) {
  return v.map((a, i) => {
    const b = v[(i + 1) % v.length];

    return {
      id: i,
      a,
      b,
      m: mult(soma(a, b), 0.5)
    };
  });
}

function angulos(v) {
  return v.map((p, i) => {
    const anterior =
      v[(i + v.length - 1) % v.length];

    const seguinte =
      v[(i + 1) % v.length];

    const a = sub(p, anterior);
    const b = sub(seguinte, p);

    return 180 -
      Math.atan2(cruz(a, b), dot(a, b)) / RAD;
  });
}

// ============================================================
// 4. CONTATOS E PERTENCIMENTO
// ============================================================

function pontoSegmento(p, a, b, eps) {
  const d = sub(b, a);
  const l = norma(d);

  if (l <= 1e-14) {
    return distancia(p, a) <= eps;
  }

  return (
    Math.abs(cruz(d, sub(p, a))) <= eps * l &&
    dot(sub(p, a), d) >= -eps * l &&
    dot(sub(p, b), d) <= eps * l
  );
}

function dentro(p, v, eps = 1e-8) {
  let sim = false;

  for (
    let i = 0, j = v.length - 1;
    i < v.length;
    j = i++
  ) {
    const a = v[i];
    const b = v[j];

    if (pontoSegmento(p, a, b, eps)) {
      return true;
    }

    if (
      (a.y > p.y) !== (b.y > p.y) &&
      p.x <
        (b.x - a.x) * (p.y - a.y) /
        (b.y - a.y) + a.x
    ) {
      sim = !sim;
    }
  }

  return sim;
}

function contato(a, b, c, d, eps) {
  const u = sub(b, a);
  const v = sub(d, c);
  const w = sub(c, a);

  const lu = norma(u);
  const lv = norma(v);
  const den = cruz(u, v);

  if (lu <= 1e-14 || lv <= 1e-14) {
    return "nenhum";
  }

  if (Math.abs(den) > 1e-10 * lu * lv) {
    const t = cruz(w, v) / den;
    const q = cruz(w, u) / den;

    if (
      t < -eps / lu ||
      t > 1 + eps / lu ||
      q < -eps / lv ||
      q > 1 + eps / lv
    ) {
      return "nenhum";
    }

    const pontaA =
      t <= eps / lu || t >= 1 - eps / lu;

    const pontaB =
      q <= eps / lv || q >= 1 - eps / lv;

    return pontaA && pontaB
      ? "vertice"
      : "cruzamento";
  }

  if (Math.abs(cruz(w, u)) > eps * lu) {
    return "nenhum";
  }

  const t0 = dot(w, u) / dot(u, u);
  const t1 = dot(sub(d, a), u) / dot(u, u);

  const lo = Math.max(0, Math.min(t0, t1));
  const hi = Math.min(1, Math.max(t0, t1));

  if (hi < lo - eps / lu) {
    return "nenhum";
  }

  if ((hi - lo) * lu <= eps) {
    return "vertice";
  }

  const igual =
    (
      distancia(a, c) <= eps &&
      distancia(b, d) <= eps
    ) ||
    (
      distancia(a, d) <= eps &&
      distancia(b, c) <= eps
    );

  return igual ? "aresta" : "parcial";
}

// ============================================================
// 5. TRIANGULAÇÃO E INTERSEÇÕES DE ÁREA
// ============================================================

function noTriangulo(p, a, b, c, eps) {
  return (
    cruz(sub(b, a), sub(p, a)) >= -eps &&
    cruz(sub(c, b), sub(p, b)) >= -eps &&
    cruz(sub(a, c), sub(p, c)) >= -eps
  );
}

// Triangulação por remoção de orelhas.
// Também funciona para a gravata côncava.

function triangular(v, epsArea) {
  const ids = v.map((_, i) => i);
  const tri = [];

  while (ids.length > 3) {
    let encontrou = false;

    for (let k = 0; k < ids.length; k++) {
      const ia =
        ids[(k + ids.length - 1) % ids.length];

      const ib = ids[k];
      const ic = ids[(k + 1) % ids.length];

      const a = v[ia];
      const b = v[ib];
      const c = v[ic];

      if (
        cruz(sub(b, a), sub(c, b)) <= epsArea
      ) {
        continue;
      }

      const contemOutro = ids.some(j =>
        j !== ia &&
        j !== ib &&
        j !== ic &&
        noTriangulo(v[j], a, b, c, epsArea)
      );

      if (contemOutro) {
        continue;
      }

      tri.push([a, b, c]);
      ids.splice(k, 1);

      encontrou = true;
      break;
    }

    if (!encontrou) {
      throw new Error(
        "Falha na triangulação: polígono degenerado ou não simples."
      );
    }
  }

  tri.push(ids.map(i => v[i]));
  return tri;
}

function intersecaoTriangulos(t1, t2, epsArea) {
  let pol = t1.map(p => ({ ...p }));

  for (let i = 0; i < 3 && pol.length; i++) {
    const a = t2[i];
    const b = t2[(i + 1) % 3];
    const e = sub(b, a);
    const out = [];

    for (let j = 0; j < pol.length; j++) {
      const p = pol[j];
      const q = pol[(j + 1) % pol.length];

      const fp = cruz(e, sub(p, a));
      const fq = cruz(e, sub(q, a));

      const ip = fp >= -epsArea;
      const iq = fq >= -epsArea;

      if (ip) {
        out.push(p);
      }

      if (
        ip !== iq &&
        Math.abs(fp - fq) > 1e-14
      ) {
        out.push(
          soma(
            p,
            mult(sub(q, p), fp / (fp - fq))
          )
        );
      }
    }

    pol = out;
  }

  return pol.length >= 3
    ? Math.abs(area(pol))
    : 0;
}

function segmentoInterno(a, b, v, eps) {
  const d = sub(b, a);
  const ts = [0, 1];

  for (const e of arestas(v)) {
    const u = sub(e.b, e.a);
    const den = cruz(d, u);

    if (Math.abs(den) < 1e-12) {
      continue;
    }

    const w = sub(e.a, a);
    const t = cruz(w, u) / den;
    const q = cruz(w, d) / den;

    if (
      t > 0 && t < 1 &&
      q >= 0 && q <= 1
    ) {
      ts.push(t);
    }
  }

  ts.sort((a, b) => a - b);

  return ts.slice(1).every((t, i) =>
    dentro(
      soma(a, mult(d, (t + ts[i]) / 2)),
      v,
      eps
    )
  );
}

// ============================================================
// 6. SIMETRIAS ORNAMENTAIS
// ============================================================

function validarSimetrias(
  linhas,
  ordem,
  eixos,
  eps,
  inicio
) {
  const seg = linhas.flatMap(l =>
    l.pontos.slice(1).map(
      (b, i) => [l.pontos[i], b]
    )
  );

  const equiv = (a, b) =>
    seg.some(([c, d]) =>
      (
        distancia(a, c) < eps &&
        distancia(b, d) < eps
      ) ||
      (
        distancia(a, d) < eps &&
        distancia(b, c) < eps
      )
    );

  const verifica = f =>
    seg.every(([a, b]) => equiv(f(a), f(b)));

  if (
    !verifica(
      p => rot(p, 2 * Math.PI / ordem)
    )
  ) {
    return false;
  }

  for (let k = 0; k < eixos; k++) {
    const t = inicio + k * Math.PI / eixos;

    const simetrica = verifica(p => {
      const q = rot(p, -t);

      return rot({
        x: q.x,
        y: -q.y
      }, t);
    });

    if (!simetrica) {
      return false;
    }
  }

  return true;
}

// ============================================================
// 7. BIBLIOTECA GEOMÉTRICA E ORNAMENTAL
// ============================================================

function construir(def, s) {
  let p = { x: 0, y: 0 };
  let t = 0;
  const v = [];

  def.angulos.forEach((_, i) => {
    v.push({ ...p });

    p = soma(p, {
      x: s * Math.cos(t),
      y: s * Math.sin(t)
    });

    const proximo =
      (i + 1) % def.angulos.length;

    t += (180 - def.angulos[proximo]) * RAD;
  });

  const fechamento = norma(p);
  const c = centroide(v);

  const vertices = v.map(p => sub(p, c));
  const es = arestas(vertices);
  const portas = [];

  es.forEach(e => {
    const tangente = unit(sub(e.b, e.a));

    const normal = {
      x: -tangente.y,
      y: tangente.x
    };

    for (const sinal of [1, -1]) {
      portas.push({
        aresta: e.id,
        p: e.m,

        d: soma(
          mult(
            tangente,
            sinal * Math.cos(54 * RAD)
          ),
          mult(
            normal,
            Math.sin(54 * RAD)
          )
        )
      });
    }
  });

  const polilinhas = TABELAS[def.id].map(
    ([i, j]) => {
      const a = portas[i];
      const b = portas[j];
      const den = cruz(a.d, b.d);

      if (Math.abs(den) < 1e-10) {
        const colineares =
          Math.abs(
            cruz(sub(b.p, a.p), a.d)
          ) <= s * 1e-8;

        const opostas =
          dot(a.d, b.d) <= -0.999999;

        if (!colineares || !opostas) {
          throw new Error(
            "Portas paralelas incompatíveis."
          );
        }

        return {
          portas: [i, j],
          pontos: [a.p, b.p]
        };
      }

      const u =
        cruz(sub(b.p, a.p), b.d) / den;

      const w =
        cruz(sub(b.p, a.p), a.d) / den;

      if (u <= 0 || w <= 0) {
        throw new Error(
          "Interseção ornamental fora das semirretas."
        );
      }

      return {
        portas: [i, j],
        pontos: [
          a.p,
          soma(a.p, mult(a.d, u)),
          b.p
        ]
      };
    }
  );

  const ang = angulos(vertices);
  const eps = s * 1e-7;

  let simples = true;

  for (let i = 0; i < es.length; i++) {
    for (let j = i + 1; j < es.length; j++) {
      const adjacentes =
        j === i + 1 ||
        (i === 0 && j === es.length - 1);

      if (adjacentes) {
        continue;
      }

      if (
        contato(
          es[i].a,
          es[i].b,
          es[j].a,
          es[j].b,
          eps
        ) !== "nenhum"
      ) {
        simples = false;
      }
    }
  }

  const usados = TABELAS[def.id].flat();

  const grausPortas = portas.map(
    (_, i) =>
      usados.filter(x => x === i).length
  );

  const motivosInternos =
    polilinhas.every(l =>
      l.pontos.slice(1).every((q, i) =>
        segmentoInterno(
          l.pontos[i],
          q,
          vertices,
          eps
        )
      )
    );

  const tri = triangular(
    vertices,
    s * s * 1e-10
  );

  const erros = {
    fechamento,

    lados: Math.max(
      ...es.map(
        e => Math.abs(distancia(e.a, e.b) - s)
      )
    ),

    angulos: Math.max(
      ...ang.map(
        (x, i) => Math.abs(x - def.angulos[i])
      )
    )
  };

  const inicioEixos =
    def.id === "losango" ||
    def.id === "hexagono"
      ? 36 * RAD
      : def.id === "pentagono"
        ? Math.PI / 2
        : 0;

  const verificacoes = {
    fechamento: fechamento <= eps,

    lados: erros.lados <= eps,

    angulos: erros.angulos < 1e-7,

    somaAngulos:
      Math.abs(
        ang.reduce((a, b) => a + b, 0) -
        (vertices.length - 2) * 180
      ) < 1e-7,

    areaPositiva:
      area(vertices) > s * s * 1e-10,

    semAutoIntersecoes: simples,

    triangulacao:
      Math.abs(
        tri.reduce(
          (total, t) => total + area(t),
          0
        ) - area(vertices)
      ) < s * s * 1e-7,

    duasPortasPorAresta:
      grausPortas.every(n => n === 1),

    tracadosInternos: motivosInternos,

    angulosPortas54:
      polilinhas.every(l => {
        const pontos = l.pontos;
        const pa = portas[l.portas[0]];
        const pb = portas[l.portas[1]];

        const inicio = unit(
          sub(pontos[1], pontos[0])
        );

        const fim = unit(
          sub(
            pontos[pontos.length - 2],
            pontos[pontos.length - 1]
          )
        );

        return (
          norma(sub(inicio, pa.d)) < 1e-7 &&
          norma(sub(fim, pb.d)) < 1e-7
        );
      }),

    simetriaOrnamental:
      validarSimetrias(
        polilinhas,
        def.ordem,
        def.eixos,
        eps,
        inicioEixos
      )
  };

  return {
    ...def,
    lado: s,

    vertices,
    arestas: es,
    pontosMedios: es.map(e => e.m),
    angulosInternos: ang,

    area: area(vertices),
    caixa: caixa(vertices),
    convexa: ang.every(a => a < 180),

    portas,
    polilinhas,
    triangulos: tri,

    erros,
    verificacoes,

    aprovado:
      Object.values(verificacoes).every(Boolean)
  };
}

function construirBiblioteca() {
  geometria.biblioteca = new Map(
    DEFINICOES.map(d => [
      d.id,
      construir(d, geometria.lado)
    ])
  );
}

// ============================================================
// 8. TRANSFORMAÇÕES RÍGIDAS E ENCAIXE
// ============================================================

function instanciar(
  proto,
  t = 0,
  pos = { x: 0, y: 0 }
) {
  const f = p => soma(rot(p, t), pos);
  const vertices = proto.vertices.map(f);

  return {
    proto,
    tipo: proto.id,

    rotacao: t,
    posicao: { ...pos },

    vertices,
    arestas: arestas(vertices),

    portas: proto.portas.map(p => ({
      aresta: p.aresta,
      p: f(p.p),
      d: rot(p.d, t)
    })),

    polilinhas: proto.polilinhas.map(l => ({
      portas: [...l.portas],
      pontos: l.pontos.map(f)
    })),

    triangulos:
      proto.triangulos.map(tri => tri.map(f))
  };
}

function encaixar(base, ia, proto, ib) {
  const A = base.arestas[ia];
  const B = proto.arestas[ib];

  const alvo = sub(A.a, A.b);
  const origem = sub(B.b, B.a);

  const t =
    Math.atan2(alvo.y, alvo.x) -
    Math.atan2(origem.y, origem.x);

  const pos = sub(A.b, rot(B.a, t));

  return instanciar(proto, t, pos);
}

function compararPortas(a, ia, b, ib, eps) {
  const pa = a.portas.filter(
    p => p.aresta === ia
  );

  const pb = b.portas.filter(
    p => p.aresta === ib
  );

  if (pa.length !== 2 || pb.length !== 2) {
    return false;
  }

  return [[0, 1], [1, 0]].some(perm =>
    pa.every((p, i) => {
      const q = pb[perm[i]];

      return (
        distancia(p.p, q.p) <= eps &&
        norma(soma(p.d, q.d)) < 1e-7
      );
    })
  );
}

// ============================================================
// 9. VALIDAÇÃO LOCAL
// ============================================================

function validarEncaixe(
  candidato,
  existentes,
  ancora,
  ia,
  ib
) {
  const s = candidato.proto.lado;
  const eps = s * 1e-7;
  const epsArea = s * s * 1e-9;

  const falhas = [];
  const compartilhadas = [];

  const A = ancora.arestas[ia];
  const B = candidato.arestas[ib];

  const erroExtremos = Math.max(
    distancia(A.a, B.b),
    distancia(A.b, B.a)
  );

  if (erroExtremos > eps) {
    falhas.push(
      "Extremos da aresta escolhida não coincidem."
    );
  }

  if (!candidato.proto.aprovado) {
    falhas.push(
      "Protótipo candidato reprovado."
    );
  }

  let areaSobreposta = 0;

  for (const ex of existentes) {
    for (const t1 of candidato.triangulos) {
      for (const t2 of ex.triangulos) {
        areaSobreposta += intersecaoTriangulos(
          t1,
          t2,
          epsArea
        );
      }
    }

    for (const a of ex.arestas) {
      for (const b of candidato.arestas) {
        const tipo = contato(
          a.a, a.b, b.a, b.b, eps
        );

        if (tipo === "cruzamento") {
          falhas.push(
            "Cruzamento de bordas ou contato em T."
          );
        }

        if (tipo === "parcial") {
          falhas.push(
            "Contato parcial entre arestas."
          );
        }

        if (tipo === "aresta") {
          compartilhadas.push({
            existente: ex,
            ia: a.id,
            ib: b.id
          });

          if (
            distancia(a.a, b.b) > eps ||
            distancia(a.b, b.a) > eps
          ) {
            falhas.push(
              "Arestas coincidentes com orientação incompatível."
            );
          }

          if (
            !compararPortas(
              ex,
              a.id,
              candidato,
              b.id,
              eps
            )
          ) {
            falhas.push(
              "Traçados descontínuos na aresta compartilhada."
            );
          }
        }
      }
    }
  }

  if (areaSobreposta > s * s * 1e-7) {
    falhas.push(
      "Sobreposição de áreas detectada."
    );
  }

  for (const c of compartilhadas) {
    const e = c.existente.arestas[c.ia];
    let incidencia = 1;

    for (const ex of existentes) {
      if (
        ex !== c.existente &&
        ex.arestas.some(a =>
          contato(
            e.a, e.b, a.a, a.b, eps
          ) === "aresta"
        )
      ) {
        incidencia++;
      }
    }

    if (incidencia >= 2) {
      falhas.push(
        "Aresta ocupada: a inserção produziria mais de duas faces."
      );
    }
  }

  const compartilhouEscolhida =
    compartilhadas.some(c =>
      c.existente === ancora &&
      c.ia === ia &&
      c.ib === ib
    );

  if (!compartilhouEscolhida) {
    falhas.push(
      "A aresta escolhida não foi compartilhada integralmente."
    );
  }

  return {
    aprovado: falhas.length === 0,
    falhas: [...new Set(falhas)],
    erroExtremos,
    areaSobreposta,
    compartilhadas
  };
}

// ============================================================
// 10. COMPOSIÇÃO E INCIDÊNCIAS
// ============================================================

function selecionada() {
  return editor.pecas.find(
    p => p.id === editor.selecionada
  ) || null;
}

function chaveVertice(p) {
  return (
    Math.round(p.x / geometria.lado * 1e7) +
    "," +
    Math.round(p.y / geometria.lado * 1e7)
  );
}

function atualizarVizinhos() {
  const mapa = new Map();

  editor.pecas.forEach(p => {
    p.vizinhos = p.arestas.map(() => null);

    p.arestas.forEach(e => {
      const a = chaveVertice(e.a);
      const b = chaveVertice(e.b);

      const k = a < b
        ? `${a}|${b}`
        : `${b}|${a}`;

      if (!mapa.has(k)) {
        mapa.set(k, []);
      }

      mapa.get(k).push({
        p,
        i: e.id
      });
    });
  });

  for (const entradas of mapa.values()) {
    if (entradas.length === 2) {
      const [a, b] = entradas;

      a.p.vizinhos[a.i] = {
        id: b.p.id,
        aresta: b.i
      };

      b.p.vizinhos[b.i] = {
        id: a.p.id,
        aresta: a.i
      };
    } else if (entradas.length > 2) {
      entradas.forEach(a => {
        a.p.vizinhos[a.i] = {
          bloqueada: true
        };
      });
    }
  }

  analisarTopologia();
}

function livre(p, i) {
  return Boolean(
    p &&
    Number.isInteger(i) &&
    i >= 0 &&
    i < p.arestas.length &&
    p.vizinhos[i] === null
  );
}

function iniciar() {
  const p = instanciar(
    geometria.biblioteca.get(editor.inicial),
    editor.orientacao * RAD
  );

  p.id = "M" + editor.proximoId++;
  p.tipo = p.proto.id;

  editor.pecas = [p];
  editor.selecionada = p.id;
  editor.destino = null;

  editor.historico = [{
    acao: "inicio",
    id: p.id,
    tipo: p.tipo
  }];

  edicao.desfazer = [];
  edicao.refazer = [];

  limparPrevia();
  atualizarVizinhos();

  editor.mensagem =
    "Selecione uma aresta livre da peça inicial.";

  centralizar();
  atualizarUI();
  redraw();
}

// ============================================================
// 11. ALTERNATIVAS E PRÉVIA
// ============================================================

function limparPrevia() {
  editor.alternativas = [];
  editor.indice = 0;
  editor.previa = null;
}

function equivalentes(a, b) {
  const eps = geometria.lado * 1e-7;
  const n = a.vertices.length;

  if (n !== b.vertices.length) {
    return false;
  }

  let polIgual = false;

  for (let k = 0; k < n; k++) {
    if (
      a.vertices.every((p, i) =>
        distancia(
          p,
          b.vertices[(i + k) % n]
        ) <= eps
      )
    ) {
      polIgual = true;
      break;
    }
  }

  if (!polIgual) {
    return false;
  }

  const segmentos = p =>
    p.polilinhas.flatMap(l =>
      l.pontos.slice(1).map(
        (q, i) => [l.pontos[i], q]
      )
    );

  const sa = segmentos(a);
  const sb = segmentos(b);

  if (sa.length !== sb.length) {
    return false;
  }

  const usados = new Set();

  return sa.every(([p, q]) => {
    const j = sb.findIndex(([r, s], i) =>
      !usados.has(i) &&
      (
        (
          distancia(p, r) <= eps &&
          distancia(q, s) <= eps
        ) ||
        (
          distancia(p, s) <= eps &&
          distancia(q, r) <= eps
        )
      )
    );

    if (j < 0) {
      return false;
    }

    usados.add(j);
    return true;
  });
}

function gerarAlternativas() {
  limparPrevia();

  const base = selecionada();
  const ia = editor.destino;

  if (!livre(base, ia)) {
    editor.destino = null;

    editor.mensagem =
      "Selecione uma peça e uma de suas arestas livres.";

    atualizarUI();
    redraw();
    return;
  }

  const proto = geometria.biblioteca.get(
    editor.candidato
  );

  for (let ib = 0; ib < proto.arestas.length; ib++) {
    const p = encaixar(base, ia, proto, ib);

    const existente =
      editor.alternativas.find(
        a => equivalentes(a.peca, p)
      );

    if (existente) {
      existente.arestasEquivalentes.push(ib);
    } else {
      editor.alternativas.push({
        peca: p,
        ia,
        ib,
        baseId: base.id,
        arestasEquivalentes: [ib],

        relatorio: validarEncaixe(
          p,
          editor.pecas,
          base,
          ia,
          ib
        )
      });
    }
  }

  aplicarAlternativa();
}

function aplicarAlternativa() {
  editor.previa =
    editor.alternativas[editor.indice] || null;

  editor.mensagem = editor.previa
    ? "Examine a prévia e confirme ou cancele."
    : "Nenhuma alternativa disponível.";

  atualizarUI();
  redraw();
}

function mudarAlternativa(delta) {
  const n = editor.alternativas.length;

  if (!n) {
    return;
  }

  editor.indice =
    (editor.indice + delta + n) % n;

  aplicarAlternativa();
}

function cancelar() {
  limparPrevia();

  editor.mensagem =
    "Prévia cancelada. Composição e histórico preservados.";

  atualizarUI();
  redraw();
}

function confirmar() {
  const a = editor.previa;

  if (!a) {
    return;
  }

  const base = editor.pecas.find(
    p => p.id === a.baseId
  );

  if (!livre(base, a.ia)) {
    limparPrevia();
    editor.destino = null;

    editor.mensagem =
      "A aresta de destino já não está livre.";

    atualizarUI();
    redraw();
    return;
  }

  a.relatorio = validarEncaixe(
    a.peca,
    editor.pecas,
    base,
    a.ia,
    a.ib
  );

  if (!a.relatorio.aprovado) {
    atualizarUI();
    redraw();
    return;
  }

  const antes = capturarEstado();
  const p = a.peca;

  p.id = "M" + editor.proximoId++;
  p.tipo = p.proto.id;
  p.encaixeAprovado = true;

  editor.pecas.push(p);

  editor.historico.push({
    acao: "insercao",
    id: p.id,
    tipo: p.tipo,
    base: base.id,
    ia: a.ia,
    ib: a.ib
  });

  atualizarVizinhos();

  editor.selecionada = p.id;
  editor.destino = null;

  limparPrevia();
  registrarEdicao("inserção", antes);

  editor.mensagem =
    `Peça ${p.id} inserida com encaixe local aprovado. ` +
    "Cobertura não avaliada.";

  centralizar();
  atualizarUI();
  redraw();
}

// ============================================================
// 12. EXCLUSÃO E HISTÓRICO REVERSÍVEL
// ============================================================

function apagarPecaSelecionada() {
  const p = selecionada();

  if (!p) {
    return;
  }

  const antes = capturarEstado();

  const registro = {
    id: p.id,
    tipo: p.tipo,
    rotacao: p.rotacao,
    posicao: { ...p.posicao },
    lado: geometria.lado,
    encaixeAprovado: Boolean(p.encaixeAprovado)
  };

  limparPrevia();

  editor.pecas = editor.pecas.filter(
    q => q.id !== p.id
  );

  editor.selecionada = null;
  editor.destino = null;
  gesto = null;

  editor.historico.push({
    acao: "remocao",
    id: p.id,
    peca: registro
  });

  atualizarVizinhos();
  registrarEdicao("exclusão", antes);

  editor.mensagem = editor.pecas.length
    ? `Peça ${p.id} excluída. ` +
      "As componentes restantes foram conservadas."
    : "Composição vazia. Desfaça a exclusão ou inicie outra composição.";

  atualizarUI();
  redraw();
}

function capturarEstado() {
  return {
    lado: geometria.lado,
    orientacao: editor.orientacao,
    selecionada: editor.selecionada,

    pecas: editor.pecas.map(p => ({
      id: p.id,
      tipo: p.tipo,
      rotacao: p.rotacao,
      posicao: { ...p.posicao },
      encaixeAprovado: Boolean(p.encaixeAprovado)
    })),

    eventos: JSON.parse(
      JSON.stringify(editor.historico)
    )
  };
}

function registrarEdicao(acao, antes) {
  if (edicao.restaurando) {
    return;
  }

  edicao.desfazer.push({
    acao,
    antes,
    depois: capturarEstado()
  });

  edicao.refazer = [];
}

function restaurarEstado(e) {
  edicao.restaurando = true;

  try {
    limparPrevia();
    gesto = null;

    geometria.lado = e.lado;
    editor.orientacao = e.orientacao;

    construirBiblioteca();

    editor.pecas = e.pecas.map(r => {
      const p = instanciar(
        geometria.biblioteca.get(r.tipo),
        r.rotacao,
        r.posicao
      );

      p.id = r.id;
      p.tipo = r.tipo;
      p.encaixeAprovado = r.encaixeAprovado;

      return p;
    });

    for (const p of editor.pecas) {
      editor.proximoId = Math.max(
        editor.proximoId,
        Number(p.id.slice(1)) + 1
      );
    }

    editor.selecionada =
      editor.pecas.some(
        p => p.id === e.selecionada
      )
        ? e.selecionada
        : null;

    editor.destino = null;

    editor.historico = JSON.parse(
      JSON.stringify(e.eventos)
    );

    atualizarVizinhos();

    if (ui.lado) {
      ui.lado.value(e.lado);
      ui.ladoValor.html(String(e.lado));
    }

    if (ui.angulo) {
      ui.angulo.value(e.orientacao);
      ui.anguloValor.html(e.orientacao + "°");
    }

    atualizarGaleria();
  } finally {
    edicao.restaurando = false;
  }
}

function desfazerEdicao() {
  const evento = edicao.desfazer.pop();

  if (!evento) {
    return;
  }

  restaurarEstado(evento.antes);
  edicao.refazer.push(evento);

  editor.mensagem =
    "Desfeito: " + evento.acao +
    ". Identificadores preservados.";

  atualizarUI();
  redraw();
}

function refazerEdicao() {
  const evento = edicao.refazer.pop();

  if (!evento) {
    return;
  }

  restaurarEstado(evento.depois);
  edicao.desfazer.push(evento);

  editor.mensagem =
    "Refeito: " + evento.acao +
    ". Identificadores preservados.";

  atualizarUI();
  redraw();
}

// ============================================================
// 13. COMPONENTES E LACUNAS
// ============================================================

function analisarTopologia() {
  topologia.componentes = [];
  topologia.lacunas = [];
  topologia.contornos = [];
  topologia.ramificadas = 0;
  topologia.invalida = false;

  const porId = new Map(
    editor.pecas.map(p => [p.id, p])
  );

  const visitados = new Set();

  for (const p of editor.pecas) {
    if (visitados.has(p.id)) {
      continue;
    }

    const grupo = [];
    const fila = [p.id];

    visitados.add(p.id);

    for (let k = 0; k < fila.length; k++) {
      const q = porId.get(fila[k]);
      grupo.push(q.id);

      for (const v of q.vizinhos) {
        if (v && v.bloqueada) {
          topologia.invalida = true;
        }

        if (
          v &&
          v.id &&
          porId.has(v.id) &&
          !visitados.has(v.id)
        ) {
          visitados.add(v.id);
          fila.push(v.id);
        }
      }
    }

    topologia.componentes.push(grupo);
  }

  const nos = new Map();
  const bordas = [];

  function no(k, p) {
    if (!nos.has(k)) {
      nos.set(k, {
        p,
        incidentes: [],
        entradas: [],
        saidas: []
      });
    }

    return nos.get(k);
  }

  for (const p of editor.pecas) {
    for (const e of p.arestas) {
      if (!livre(p, e.id)) {
        continue;
      }

      const a = chaveVertice(e.a);
      const b = chaveVertice(e.b);
      const i = bordas.length;

      bordas.push({ a, b });

      no(a, e.a).incidentes.push(i);
      no(b, e.b).incidentes.push(i);

      no(a, e.a).saidas.push(i);
      no(b, e.b).entradas.push(i);
    }
  }

  const vistos = new Set();

  for (const inicio of nos.keys()) {
    if (vistos.has(inicio)) {
      continue;
    }

    const fila = [inicio];
    const grupo = [];

    vistos.add(inicio);

    for (let k = 0; k < fila.length; k++) {
      const id = fila[k];
      grupo.push(id);

      for (const i of nos.get(id).incidentes) {
        const e = bordas[i];
        const outro = e.a === id ? e.b : e.a;

        if (!vistos.has(outro)) {
          vistos.add(outro);
          fila.push(outro);
        }
      }
    }

    const simples = grupo.every(k => {
      const n = nos.get(k);

      return (
        n.incidentes.length === 2 &&
        n.entradas.length === 1 &&
        n.saidas.length === 1
      );
    });

    if (!simples) {
      topologia.ramificadas++;
      continue;
    }

    const pontos = [];
    const usados = new Set();

    let atual = inicio;

    for (let k = 0; k <= grupo.length; k++) {
      if (usados.has(atual)) {
        break;
      }

      usados.add(atual);
      pontos.push(nos.get(atual).p);

      atual = bordas[
        nos.get(atual).saidas[0]
      ].b;
    }

    if (
      atual !== inicio ||
      usados.size !== grupo.length
    ) {
      topologia.ramificadas++;
      continue;
    }

    const a = area(pontos);

    const contorno = {
      pontos,
      area: Math.abs(a)
    };

    topologia.contornos.push(contorno);

    if (
      a < -geometria.lado *
          geometria.lado * 1e-7
    ) {
      topologia.lacunas.push(contorno);
    }
  }
}

// ============================================================
// 14. ALTERAÇÕES GLOBAIS DA GEOMETRIA
// ============================================================

function alterarLado(s) {
  if (s === geometria.lado) {
    return;
  }

  const antes = capturarEstado();
  const anterior = geometria.lado;

  const registros = editor.pecas.map(p => ({
    id: p.id,
    tipo: p.tipo,
    r: p.rotacao,
    x: p.posicao.x / anterior,
    y: p.posicao.y / anterior,
    ok: p.encaixeAprovado
  }));

  geometria.lado = s;
  construirBiblioteca();

  editor.pecas = registros.map(a => {
    const p = instanciar(
      geometria.biblioteca.get(a.tipo),
      a.r,
      {
        x: a.x * s,
        y: a.y * s
      }
    );

    p.id = a.id;
    p.tipo = a.tipo;
    p.encaixeAprovado = a.ok;

    return p;
  });

  editor.historico.push({
    acao: "lado",
    anterior,
    novo: s
  });

  atualizarVizinhos();
  registrarEdicao("mudança do lado comum", antes);

  centralizar();
  gerarAlternativas();
  atualizarGaleria();
}

function alterarOrientacao(graus) {
  if (graus === editor.orientacao) {
    return;
  }

  const antes = capturarEstado();

  const delta =
    (graus - editor.orientacao) * RAD;

  editor.orientacao = graus;

  editor.pecas = editor.pecas.map(a => {
    const p = instanciar(
      a.proto,
      a.rotacao + delta,
      rot(a.posicao, delta)
    );

    p.id = a.id;
    p.tipo = a.tipo;
    p.encaixeAprovado = a.encaixeAprovado;

    return p;
  });

  editor.historico.push({
    acao: "orientacao",
    graus
  });

  atualizarVizinhos();
  registrarEdicao("rotação global", antes);

  centralizar();
  gerarAlternativas();
}

// ============================================================
// 15. CÂMERA
// ============================================================

function escalaAtual() {
  return camera.escala * camera.zoom;
}

function tela(p) {
  const s = escalaAtual();

  return {
    x:
      width / 2 + camera.px +
      (p.x - camera.cx) * s,

    y:
      height / 2 + camera.py -
      (p.y - camera.cy) * s
  };
}

function mundo(x, y) {
  const s = escalaAtual();

  return {
    x:
      camera.cx +
      (x - width / 2 - camera.px) / s,

    y:
      camera.cy -
      (y - height / 2 - camera.py) / s
  };
}

function centralizar() {
  if (
    !editor.pecas.length ||
    !canvasGirih
  ) {
    return;
  }

  const b = caixa(
    editor.pecas.flatMap(p => p.vertices)
  );

  camera.cx = (b.minX + b.maxX) / 2;
  camera.cy = (b.minY + b.maxY) / 2;

  camera.escala = Math.min(
    0.9 * width / (b.maxX - b.minX),
    0.9 * height / (b.maxY - b.minY)
  );

  camera.zoom = 1;
  camera.px = 0;
  camera.py = 0;

  sincronizarZoom();
  redraw();
}

function zoom(
  z,
  x = width / 2,
  y = height / 2
) {
  const p = mundo(x, y);

  camera.zoom = Math.max(
    0.25,
    Math.min(8, z)
  );

  const q = tela(p);

  camera.px += x - q.x;
  camera.py += y - q.y;

  sincronizarZoom();
  redraw();
}

function sincronizarZoom() {
  if (ui.zoom) {
    ui.zoom.value(camera.zoom);
  }

  if (ui.zoomValor) {
    ui.zoomValor.html(
      camera.zoom.toFixed(2) + "×"
    );
  }
}

// ============================================================
// 16. COLORAÇÃO BAUHAUS E CACHE
// ============================================================

function hashTexto(t, semente = 0) {
  let h = (2166136261 ^ semente) >>> 0;

  for (let i = 0; i < t.length; i++) {
    h ^= t.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }

  h ^= h >>> 16;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;

  return h >>> 0;
}

// Ruído de valor interpolado com semente fixa.
// Não depende de random(), noiseSeed() ou da ordem de desenho.

function ruidoFixo(x, y, semente) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);

  let u = x - ix;
  let v = y - iy;

  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);

  const n = (a, b) =>
    hashTexto(a + "," + b, semente) /
    4294967296;

  const a =
    n(ix, iy) * (1 - u) +
    n(ix + 1, iy) * u;

  const b =
    n(ix, iy + 1) * (1 - u) +
    n(ix + 1, iy + 1) * u;

  return a * (1 - v) + b * v;
}

function corDaPeca(p, guardar = true) {
  // Retira a orientação global e normaliza pelo lado.
  // Zoom, arrasto, exclusão e ordem da lista não interferem.

  const q = rot(
    p.posicao,
    -editor.orientacao * RAD
  );

  const x =
    Math.round(q.x / geometria.lado * 1e6) /
    1e6;

  const y =
    Math.round(q.y / geometria.lado * 1e6) /
    1e6;

  const assinatura = [
    apresentacao.coloracao,
    apresentacao.semente,
    x,
    y,
    p.tipo
  ].join("|");

  const antiga =
    p.id && cacheCores.get(p.id);

  if (
    guardar &&
    antiga &&
    antiga.assinatura === assinatura
  ) {
    return antiga.cor;
  }

  let cor = p.proto.cor;

  if (apresentacao.coloracao === "posicao") {
    cor = PALETA_GIRIH[
      hashTexto(x + "," + y) %
      PALETA_GIRIH.length
    ];
  } else if (
    apresentacao.coloracao === "ruido"
  ) {
    const n = ruidoFixo(
      x * 0.65 + 10.37,
      y * 0.65 + 20.73,
      apresentacao.semente
    );

    cor = PALETA_GIRIH[
      Math.min(
        PALETA_GIRIH.length - 1,
        Math.floor(n * PALETA_GIRIH.length)
      )
    ];
  }

  if (guardar && p.id) {
    cacheCores.set(p.id, {
      assinatura,
      cor
    });
  }

  return cor;
}

// ============================================================
// 17. CONTRASTE
// ============================================================

function canais(hex) {
  return [1, 3, 5].map(
    i => parseInt(hex.slice(i, i + 2), 16)
  );
}

function misturarCor(a, b, t) {
  const ca = canais(a);
  const cb = canais(b);

  return "#" + ca.map((v, i) =>
    Math.round(
      v * t + cb[i] * (1 - t)
    )
      .toString(16)
      .padStart(2, "0")
  ).join("");
}

function luminancia(hex) {
  const v = canais(hex).map(c => {
    c /= 255;

    return c <= 0.04045
      ? c / 12.92
      : Math.pow(
          (c + 0.055) / 1.055,
          2.4
        );
  });

  return (
    0.2126 * v[0] +
    0.7152 * v[1] +
    0.0722 * v[2]
  );
}

function contraste(a, b) {
  const x = luminancia(a);
  const y = luminancia(b);

  return (
    (Math.max(x, y) + 0.05) /
    (Math.min(x, y) + 0.05)
  );
}

function corFundo() {
  return apresentacao.fundo === "claro"
    ? BAUHAUS.branco
    : BAUHAUS.preto;
}

function tintaContraste(fundo) {
  return (
    contraste(BAUHAUS.preto, fundo) >
    contraste(BAUHAUS.branco, fundo)
  )
    ? BAUHAUS.preto
    : BAUHAUS.branco;
}

function corOrnamento(p) {
  const c = corDaPeca(p, Boolean(p.id));

  if (
    editor.modo !== "tracados" &&
    apresentacao.preenchimentos
  ) {
    return tintaContraste(
      misturarCor(
        c,
        corFundo(),
        apresentacao.opacidade
      )
    );
  }

  return contraste(c, corFundo()) >= 3
    ? c
    : tintaContraste(corFundo());
}

// ============================================================
// 18. VISUALIZAÇÃO E CAMADAS
// ============================================================

function caminho(vertices) {
  beginShape();

  vertices.forEach(p => {
    const q = tela(p);
    vertex(q.x, q.y);
  });

  endShape(CLOSE);
}

function linhaMundo(a, b) {
  const p = tela(a);
  const q = tela(b);

  line(p.x, p.y, q.x, q.y);
}

function contornoDuplo(
  pontos,
  cor,
  espessura = 2,
  tracejado = []
) {
  drawingContext.save();
  drawingContext.setLineDash(tracejado);

  noFill();

  stroke(tintaContraste(corFundo()));
  strokeWeight(espessura + 3);
  caminho(pontos);

  stroke(cor);
  strokeWeight(espessura);
  caminho(pontos);

  drawingContext.restore();
}

function desenharPeca(
  p,
  previa = false,
  aprovado = false
) {
  const status = aprovado
    ? BAUHAUS.amarelo
    : BAUHAUS.vermelho;

  const c = previa
    ? status
    : corDaPeca(p);

  const poligono =
    editor.modo !== "tracados";

  if (poligono) {
    if (apresentacao.preenchimentos) {
      const f = color(c);

      f.setAlpha(
        255 * (
          previa
            ? 0.22
            : apresentacao.opacidade
        )
      );

      fill(f);
    } else {
      noFill();
    }

    if (
      apresentacao.contornos &&
      !previa
    ) {
      const suporte =
        apresentacao.preenchimentos
          ? misturarCor(
              c,
              corFundo(),
              apresentacao.opacidade
            )
          : corFundo();

      stroke(tintaContraste(suporte));
      strokeWeight(editor.contorno);
    } else {
      noStroke();
    }

    caminho(p.vertices);
  }

  if (
    editor.modo !== "poligonos" &&
    apresentacao.ornamentacao
  ) {
    noFill();

    stroke(
      previa
        ? tintaContraste(corFundo())
        : corOrnamento(p)
    );

    strokeWeight(editor.tracado);

    p.polilinhas.forEach(l => {
      beginShape();

      l.pontos.forEach(v => {
        const q = tela(v);
        vertex(q.x, q.y);
      });

      endShape();
    });
  }

  // A prévia sempre permanece visível.
  if (previa) {
    contornoDuplo(
      p.vertices,
      status,
      2.5,
      [8, 5]
    );
  }
}

function draw() {
  background(corFundo());
  strokeJoin(ROUND);

  editor.pecas.forEach(
    p => desenharPeca(p)
  );

  if (apresentacao.lacunas) {
    topologia.lacunas.forEach(l =>
      contornoDuplo(
        l.pontos,
        BAUHAUS.vermelho,
        1.5,
        [4, 5]
      )
    );
  }

  for (const p of editor.pecas) {
    const preenchido =
      editor.modo !== "tracados" &&
      apresentacao.preenchimentos;

    const suporte = preenchido
      ? misturarCor(
          corDaPeca(p),
          corFundo(),
          apresentacao.opacidade
        )
      : corFundo();

    const tinta = tintaContraste(suporte);

    if (apresentacao.vertices) {
      fill(tinta);
      stroke(suporte);
      strokeWeight(1.5);

      p.vertices.forEach(v => {
        const q = tela(v);
        circle(q.x, q.y, 6);
      });
    }

    if (apresentacao.pontosMedios) {
      noFill();
      stroke(tinta);
      strokeWeight(1.5);

      p.arestas.forEach(e => {
        const q = tela(e.m);
        circle(q.x, q.y, 6);
      });
    }

    if (apresentacao.identificadores) {
      const q = tela(
        centroide(p.vertices)
      );

      textAlign(CENTER, CENTER);
      textSize(12);

      stroke(suporte);
      strokeWeight(4);
      fill(tinta);

      text(p.id, q.x, q.y);
    }

    if (editor.mostrarLivres) {
      p.arestas
        .filter(e => livre(p, e.id))
        .forEach(e => {
          const q = tela(e.m);

          fill(tinta);
          stroke(suporte);
          strokeWeight(1.5);

          circle(q.x, q.y, 5);
        });
    }
  }

  if (editor.previa) {
    desenharPeca(
      editor.previa.peca,
      true,
      editor.previa.relatorio.aprovado
    );
  }

  const p = selecionada();

  if (p) {
    // Seleção temporária em qualquer modo.
    contornoDuplo(
      p.vertices,
      BAUHAUS.azul,
      1.5,
      [5, 5]
    );

    if (livre(p, editor.destino)) {
      const e = p.arestas[editor.destino];

      stroke(tintaContraste(corFundo()));
      strokeWeight(7);
      linhaMundo(e.a, e.b);

      stroke(BAUHAUS.amarelo);
      strokeWeight(3);
      linhaMundo(e.a, e.b);

      const m = tela(e.m);

      fill(BAUHAUS.amarelo);
      stroke(BAUHAUS.preto);
      strokeWeight(1.5);

      circle(m.x, m.y, 10);
    }
  }
}

// ============================================================
// 19. SELEÇÃO EM COORDENADAS DE TELA
// ============================================================

function distanciaSegmentoTela(q, a, b) {
  const d = sub(b, a);
  const l2 = dot(d, d);

  if (l2 < 1e-14) {
    return distancia(q, a);
  }

  const t = Math.max(
    0,
    Math.min(
      1,
      dot(sub(q, a), d) / l2
    )
  );

  return distancia(
    q,
    soma(a, mult(d, t))
  );
}

function selecionar(x, y) {
  const toleranciaPixels = 10;
  const q = { x, y };

  const ordem =
    editor.pecas.slice().reverse();

  const atual = selecionada();

  const prioridade = atual
    ? [
        atual,
        ...ordem.filter(p => p !== atual)
      ]
    : ordem;

  let alvo = null;

  for (const p of prioridade) {
    for (const e of p.arestas) {
      if (!livre(p, e.id)) {
        continue;
      }

      const d = distanciaSegmentoTela(
        q,
        tela(e.a),
        tela(e.b)
      );

      if (
        d <= toleranciaPixels &&
        (!alvo || d < alvo.d - 1e-6)
      ) {
        alvo = {
          p,
          i: e.id,
          d
        };
      }
    }
  }

  if (alvo) {
    editor.selecionada = alvo.p.id;
    editor.destino = alvo.i;

    gerarAlternativas();
    return;
  }

  // O pertencimento é calculado pelos polígonos,
  // mesmo quando eles não são desenhados.
  const ponto = mundo(x, y);

  const p = ordem.find(p =>
    dentro(
      ponto,
      p.vertices,
      geometria.lado * 1e-7
    )
  );

  editor.selecionada = p ? p.id : null;
  editor.destino = null;

  limparPrevia();

  editor.mensagem = p
    ? "Selecione uma aresta livre da peça."
    : "Nenhuma peça selecionada.";

  atualizarUI();
  redraw();
}

// ============================================================
// 20. GALERIA
// ============================================================

function miniatura(p) {
  const b = p.caixa;

  const s = Math.min(
    62 / (b.maxX - b.minX),
    44 / (b.maxY - b.minY)
  );

  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.minY + b.maxY) / 2;

  const pts = p.vertices.map(q =>
    `${40 + (q.x - cx) * s},` +
    `${28 - (q.y - cy) * s}`
  ).join(" ");

  return `
    <svg
      width="80"
      height="56"
      viewBox="0 0 80 56"
      aria-hidden="true"
    >
      <polygon
        points="${pts}"
        fill="${p.cor}"
        stroke="${BAUHAUS.branco}"
        stroke-width="1.5"
      />
    </svg>
  `;
}

function atualizarGaleria() {
  if (!ui.galeria) {
    return;
  }

  DEFINICOES.forEach(d => {
    const b = ui.galeria.get(d.id);

    b.html(
      miniatura(
        geometria.biblioteca.get(d.id)
      ) +
      `<span>${d.nome}</span>`
    );

    b.style(
      "border-color",
      editor.inicial === d.id
        ? BAUHAUS.amarelo
        : "#666"
    );
  });
}

// ============================================================
// 21. INTERFACE
// ============================================================

function criarInterface() {
  const raiz = createDiv(); raiz.class("girih-raiz");
  createDiv('<header class="cabecalho"><div class="sobretitulo">EXPLORADOR GEOMÉTRICO</div><h1>Tesselação Girih</h1><p>Editor manual · paleta Bauhaus</p></header>').parent(raiz);
  const workspace = createDiv(); workspace.class("girih-workspace"); workspace.parent(raiz);
  const vista = createDiv(); vista.class("girih-vista"); vista.parent(workspace);
  createDiv('Arraste para deslocar · roda do mouse para ampliar').class("girih-barra").parent(vista);
  areaCanvas = createDiv(); areaCanvas.class("girih-canvas"); areaCanvas.parent(vista);
  createDiv('<span class="sinal amarelo"></span> Prévia válida <span class="sinal vermelho"></span> Prévia inválida <span class="sinal azul"></span> Peça selecionada').class("girih-legenda").parent(vista);
  painel = createDiv(); painel.class("girih-painel"); painel.parent(workspace);
  painel.attribute("role", "complementary"); painel.attribute("aria-label", "Controles do editor Girih");
  function secao(t, ajuda, recolhida=false) {
    const el = recolhida ? createElement("details") : createDiv(); el.class("girih-secao"); el.parent(painel);
    if(recolhida) createElement("summary",t).parent(el); else createElement("h2",t).parent(el);
    if(ajuda) createElement("p",ajuda).class("girih-ajuda").parent(el);
    return el;
  }
  function linha(parent) { const el=createDiv(); el.class("girih-linha");el.parent(parent);return el; }
  function grupo(parent,t) { const el=createDiv();el.class("girih-grupo");el.parent(parent); createElement("label",t).parent(el);return el; }
  function lista(parent,t,ops,v,fn) {
    const el=createSelect();el.parent(grupo(parent,t));el.attribute("aria-label",t);
    ops.forEach(([nome,id])=>el.option(nome,id));el.value(v);el.changed(()=>fn(el.value()));return el;
  }
  function botao(parent,t,fn) {const el=createButton(t);el.parent(parent);el.mousePressed(fn);return el;}
  function visual(){atualizarUI();redraw();}
  function caixaControle(parent,t,campo){const el=createCheckbox(t,apresentacao[campo]);el.parent(parent);el.changed(()=>{apresentacao[campo]=el.checked();visual();});return el;}
  function deslizador(parent,t,min,max,v,passo,fn){const g=grupo(parent,t);const valor=createSpan(String(v));valor.class("girih-valor");valor.parent(g);const el=createSlider(min,max,v,passo);el.parent(g);el.attribute("aria-label",t);el.input(()=>{valor.html(String(el.value()));fn(Number(el.value()));visual();});return [el,valor];}
  const tipos=DEFINICOES.map(d=>[d.nome,d.id]);
  let sec=secao("Composição", "Escolha a peça inicial e clique em Iniciar composição.");
  const gal=createDiv();gal.class("girih-galeria");gal.parent(sec);ui.galeria=new Map();
  DEFINICOES.forEach(d=>{const b=botao(gal,d.nome,()=>{editor.inicial=d.id;ui.inicial.value(d.id);atualizarGaleria();});b.attribute("title",d.nome);ui.galeria.set(d.id,b);});
  ui.inicial=lista(sec,"Tipo inicial",tipos,editor.inicial,v=>{editor.inicial=v;atualizarGaleria();});
  let l=linha(sec);
  [ui.lado,ui.ladoValor]=deslizador(l,"Lado comum",20,120,geometria.lado,1,v=>alterarLado(v));
  [ui.angulo,ui.anguloValor]=deslizador(l,"Orientação",0,360,editor.orientacao,1,v=>alterarOrientacao(v));
  botao(sec,"Iniciar composição",iniciar).class("girih-iniciar");
  sec=secao("Encaixe manual", "Clique em uma peça e depois próximo a uma aresta livre. Escolha o candidato, examine as alternativas e confirme a prévia amarela.");
  ui.candidato=lista(sec,"Tijolo candidato",tipos,editor.candidato,v=>{editor.candidato=v;gerarAlternativas();});
  l=linha(sec);ui.anterior=botao(l,"← Anterior",()=>mudarAlternativa(-1));ui.proxima=botao(l,"Próxima →",()=>mudarAlternativa(1));
  l=linha(sec);ui.confirmar=botao(l,"Confirmar",confirmar);ui.confirmar.class("girih-confirmar");ui.cancelar=botao(l,"Cancelar",cancelar);
  l=linha(sec);ui.desfazer=botao(l,"Desfazer",desfazerEdicao);ui.refazer=botao(l,"Refazer",refazerEdicao);
  ui.apagarSelecionada=botao(sec,"Excluir peça selecionada",apagarPecaSelecionada);ui.apagarSelecionada.class("girih-excluir");
  createElement("p","Para excluir, clique no interior da peça. Uma prévia vermelha não pode ser confirmada.").class("girih-ajuda").parent(sec);
  sec=secao("Vista", "Arraste a imagem para navegar e use o zoom para ampliar.");
  l=linha(sec);botao(l,"−",()=>zoom(camera.zoom/1.2)).attribute("aria-label","Diminuir zoom");botao(l,"+",()=>zoom(camera.zoom*1.2)).attribute("aria-label","Aumentar zoom");botao(l,"Centralizar",centralizar);
  [ui.zoom,ui.zoomValor]=deslizador(sec,"Zoom",0.25,8,camera.zoom,0.01,v=>zoom(v));
  botao(sec,"Desmarcar",()=>{editor.selecionada=null;editor.destino=null;cancelar();});
  sec=secao("Apresentação", "As cores e camadas alteram somente a apresentação.");
  ui.modo=lista(sec,"Modo",[["Polígonos","poligonos"],["Polígonos e Girih","sobreposto"],["Somente Girih","tracados"]],editor.modo,v=>{editor.modo=v;visual();});
  ui.coloracao=lista(sec,"Paleta Bauhaus",[["Por tipo","tipo"],["Por posição","posicao"],["Por ruído","ruido"]],apresentacao.coloracao,v=>{apresentacao.coloracao=v;visual();});
  l=linha(sec);
  ui.fundo=lista(l,"Fundo",[["Escuro","escuro"],["Claro","claro"]],apresentacao.fundo,v=>{apresentacao.fundo=v;visual();});
  ui.semente=createInput(String(apresentacao.semente),"number");ui.semente.parent(grupo(l,"Semente do ruído"));ui.semente.attribute("aria-label","Semente do ruído");ui.semente.attribute("step","1");ui.semente.changed(()=>{const v=Number(ui.semente.value());if(Number.isFinite(v))apresentacao.semente=Math.trunc(v);ui.semente.value(String(apresentacao.semente));visual();});
  sec=secao("Camadas e espessuras", "Ative os elementos que deseja visualizar.",true);
  const checks=createDiv();checks.class("girih-checks");checks.parent(sec);
  caixaControle(checks,"Preenchimentos","preenchimentos");caixaControle(checks,"Contornos","contornos");caixaControle(checks,"Traçados Girih","ornamentacao");
  const livres=createCheckbox("Arestas livres",editor.mostrarLivres);livres.parent(checks);livres.changed(()=>{editor.mostrarLivres=livres.checked();visual();});
  caixaControle(checks,"Vértices","vertices");caixaControle(checks,"Identificadores","identificadores");caixaControle(checks,"Pontos médios","pontosMedios");caixaControle(checks,"Lacunas","lacunas");
  deslizador(sec,"Opacidade",0.05,1,apresentacao.opacidade,0.05,v=>apresentacao.opacidade=v);
  deslizador(sec,"Espessura dos contornos",0.5,6,editor.contorno,0.5,v=>editor.contorno=v);
  deslizador(sec,"Espessura dos traçados",0.5,8,editor.tracado,0.5,v=>editor.tracado=v);
  sec=secao("Atalhos", "1–5: candidato · Enter: confirmar · Esc: cancelar · Ctrl/Cmd+Z: desfazer · Ctrl/Cmd+Shift+Z: refazer. Clique na imagem antes de usar os atalhos.",true);
}

// ============================================================
// 22. ESTADO DOS CONTROLES
// ============================================================

function atualizarUI() {
  if(!ui.confirmar) return;
  const a=editor.previa;
  ui.confirmar.elt.disabled=!a || !a.relatorio.aprovado;
  ui.cancelar.elt.disabled=!a;
  ui.anterior.elt.disabled=editor.alternativas.length<2;
  ui.proxima.elt.disabled=editor.alternativas.length<2;
  ui.apagarSelecionada.elt.disabled=!selecionada();
  ui.desfazer.elt.disabled=edicao.desfazer.length===0;
  ui.refazer.elt.disabled=edicao.refazer.length===0;
  ui.semente.elt.disabled=apresentacao.coloracao!=="ruido";
}

// ============================================================
// 23. INTERAÇÃO COM O MOUSE
// ============================================================

function mousePressed(event) {
  if (
    !event ||
    !canvasGirih ||
    event.target !== canvasGirih.elt
  ) {
    return;
  }

  const ativo = document.activeElement;

  if (
    ativo &&
    ativo !== document.body &&
    typeof ativo.blur === "function"
  ) {
    ativo.blur();
  }

  gesto = {
    x: mouseX,
    y: mouseY,
    px: camera.px,
    py: camera.py,
    arrastou: false
  };

  return false;
}

function mouseDragged() {
  if (!gesto) {
    return;
  }

  const dx = mouseX - gesto.x;
  const dy = mouseY - gesto.y;

  if (Math.hypot(dx, dy) > 4) {
    gesto.arrastou = true;
  }

  if (gesto.arrastou) {
    camera.px = gesto.px + dx;
    camera.py = gesto.py + dy;
    redraw();
  }

  return false;
}

function mouseReleased() {
  const g = gesto;
  gesto = null;

  if (
    g &&
    !g.arrastou &&
    mouseX >= 0 &&
    mouseX <= width &&
    mouseY >= 0 &&
    mouseY <= height
  ) {
    selecionar(mouseX, mouseY);
  }

  if (g) {
    return false;
  }
}

function mouseWheel(event) {
  if (
    !event ||
    !canvasGirih ||
    event.target !== canvasGirih.elt
  ) {
    return;
  }

  zoom(
    camera.zoom *
    Math.exp(-event.delta * 0.001),
    mouseX,
    mouseY
  );

  return false;
}

// ============================================================
// 24. ATALHOS DE TECLADO
// ============================================================

function keyPressed(event) {
  const alvo = document.activeElement;

  if (
    alvo &&
    (
      alvo.closest(
        'input,select,textarea,button,[contenteditable="true"]'
      ) ||
      alvo.isContentEditable
    )
  ) {
    return;
  }

  const k = String(
    event && event.key || key
  ).toLowerCase();

  const mod = Boolean(
    event &&
    (event.ctrlKey || event.metaKey)
  );

  const alt = Boolean(
    event && event.altKey
  );

  let usado = true;

  if (mod && !alt && k === "z") {
    if (event.shiftKey) {
      refazerEdicao();
    } else {
      desfazerEdicao();
    }
  } else if (mod && !alt && k === "y") {
    refazerEdicao();
  } else if (
    !mod &&
    !alt &&
    /^[1-5]$/.test(k)
  ) {
    editor.candidato =
      DEFINICOES[Number(k) - 1].id;

    ui.candidato.value(editor.candidato);
    gerarAlternativas();
  } else if (
    !mod &&
    !alt &&
    k === "enter"
  ) {
    confirmar();
  } else if (
    !mod &&
    !alt &&
    k === "escape"
  ) {
    cancelar();
  } else {
    usado = false;
  }

  if (usado) {
    if (event) {
      event.preventDefault();
    }

    return false;
  }
}

// ============================================================
// 25. INICIALIZAÇÃO E REDIMENSIONAMENTO
// ============================================================

function ajustarCanvas() {
  if(!canvasGirih) return;
  const box=areaCanvas.elt.getBoundingClientRect();
  const w=Math.max(200,Math.floor(box.width));
  const h=Math.max(300,Math.floor(box.height));
  if(width===w && height===h) return;
  resizeCanvas(w,h,true);
  centralizar();
}

function windowResized() {
  ajustarCanvas();
}

function setup() {
  pixelDensity(1);
  noLoop();

  construirBiblioteca();
  criarInterface();

  canvasGirih = createCanvas(300, 300);
  canvasGirih.parent(areaCanvas);

  window.addEventListener("blur", () => {
    gesto = null;
  });

  atualizarGaleria();
  ajustarCanvas();
  iniciar();
}