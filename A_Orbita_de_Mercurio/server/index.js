const SOURCE_API = "https://editor.p5js.org/editor/ppbr/projects/le8xGL_7v";
const P5_VERSION = "2.4.0";

const PAGE = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#070b10">
  <title>A órbita de Mercúrio — Explorador Didático</title>
  <style>html,body{margin:0;min-height:100%;background:#070b10;color:#e0e7ed}body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif}#loading{max-width:1100px;margin:24px auto;padding:16px;color:#a8b5bf}a{color:#8ecbf0}</style>
</head>
<body>
  <main id="loading" hidden></main>
  <script src="https://cdn.jsdelivr.net/npm/p5@${P5_VERSION}/lib/p5.js"></script>
  <script src="/sketch.js"></script>
</body>
</html>`;

function replaceOnce(text, before, after, label) {
  const first = text.indexOf(before);
  if (first < 0) throw new Error(`Não foi possível aplicar a alteração de layout: ${label}.`);
  if (text.indexOf(before, first + before.length) >= 0) {
    throw new Error(`A estrutura do sketch contém mais de uma ocorrência de ${label}.`);
  }
  return text.slice(0, first) + after + text.slice(first + before.length);
}

async function getAdjustedSketch() {
  const response = await fetch(SOURCE_API, { cf: { cacheTtl: 900 } });
  if (!response.ok) throw new Error(`A origem p5.js respondeu HTTP ${response.status}.`);
  const project = await response.json();
  const file = Array.isArray(project.files) ? project.files.find(item => item.name === "sketch.js") : null;
  if (!file || typeof file.content !== "string") throw new Error("O arquivo sketch.js não foi encontrado na origem p5.js.");

  let code = file.content;
  const firstLaw = '        <div class="plot-card"><h3>Primeira lei — órbita relativa</h3><canvas id="plot-orbit"></canvas></div>\n';
  const secondLaw = '        <div class="plot-card"><h3>Segunda lei — áreas em tempos iguais</h3><canvas id="plot-areas"></canvas></div>\n';
  code = replaceOnce(code, firstLaw, "", "gráfico da primeira lei");
  code = replaceOnce(code, secondLaw, "", "gráfico da segunda lei");

  code = replaceOnce(
    code,
    "#mercurio-app .plots{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:16px}",
    "#mercurio-app .plots{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-top:16px}",
    "grade dos gráficos"
  );
  code = replaceOnce(
    code,
    "#mercurio-app .layout{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:16px;align-items:start}",
    "#mercurio-app .layout{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:16px;align-items:stretch}",
    "altura alinhada entre animação e controles"
  );
  code = replaceOnce(
    code,
    "#mercurio-app .visual{padding:8px;min-width:0}",
    "#mercurio-app .visual{padding:8px;min-width:0;display:flex;flex-direction:column}#mercurio-app #orbit-host{flex:1;min-height:0}",
    "quadro da animação preenchendo a coluna"
  );
  code = replaceOnce(
    code,
    "orbitCanvas = createCanvas(Math.max(360, host.clientWidth || 760), 520);",
    "orbitCanvas = createCanvas(Math.max(360, host.clientWidth || 760), Math.max(360, host.clientHeight || 520));",
    "altura inicial do canvas orbital"
  );
  code = replaceOnce(
    code,
    "resizeCanvas(Math.max(320, host.clientWidth || 760), 520);",
    "resizeCanvas(Math.max(320, host.clientWidth || 760), Math.max(360, host.clientHeight || 520));",
    "altura responsiva do canvas orbital"
  );
  code = replaceOnce(
    code,
    "#mercurio-app .plot-card.wide{grid-column:1/-1}",
    "#mercurio-app .plot-card.wide{grid-column:auto}",
    "largura do gráfico de energia"
  );
  code = replaceOnce(
    code,
    "@media(max-width:620px){#mercurio-app{padding:11px}#mercurio-app .plots{grid-template-columns:1fr}#mercurio-app .plot-card.wide{grid-column:auto}}",
    "@media(max-width:980px){#mercurio-app .plots{grid-template-columns:repeat(3,minmax(250px,1fr));overflow-x:auto}#mercurio-app .plot-card.wide{grid-column:auto}}@media(max-width:620px){#mercurio-app{padding:11px}}",
    "responsividade dos gráficos"
  );
  code = replaceOnce(code, "  drawOrbitPlot();\n  drawAreaPlot();\n", "", "chamadas aos gráficos removidos");
  return code;
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/sketch.js") {
      try {
        const code = await getAdjustedSketch();
        return new Response(code, {
          headers: {
            "content-type": "text/javascript; charset=utf-8",
            "cache-control": "private, max-age=300",
            "x-content-type-options": "nosniff"
          }
        });
      } catch (error) {
        return new Response(`// Falha ao carregar o sketch p5.js: ${String(error.message || error)}`, {
          status: 502,
          headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-store" }
        });
      }
    }
    if (url.pathname === "/favicon.ico") return new Response(null, { status: 204 });
    return new Response(PAGE, {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "private, max-age=300",
        "x-content-type-options": "nosniff",
        "referrer-policy": "strict-origin-when-cross-origin"
      }
    });
  }
};
