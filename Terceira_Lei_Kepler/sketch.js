// A terceira lei de Kepler · sketch global para o editor p5.js.
const k3Planetas = [
  { nome: 'Mercúrio', a: .387, T: .2408 },
  { nome: 'Vênus', a: .7233, T: .6152 },
  { nome: 'Terra', a: 1, T: 1 },
  { nome: 'Marte', a: 1.5237, T: 1.8808 },
  { nome: 'Júpiter', a: 5.2029, T: 11.8626 },
  { nome: 'Saturno', a: 9.537, T: 29.4475 }
];
const k3Primeiro = k3Planetas[0].a;
const k3Ultimo = k3Planetas.at(-1).a;
const k3Velocidade = { min: .05, max: 1, passo: .05 };
const k3Camadas = { pontos: true, ajuste: true, teoria: false, arredondada: false, residuo: false, grade: true, sonda: true };
const k3Janelas = {
  linear: [-.31955, 11.68045, -1.42249, 33.57751],
  log: [6.910919e-6, 38419.91481, 5.423017e-5, 113791.93281]
};
const k3 = {
  vista: 'linear', janelaOriginal: true, claro: false, camadas: { ...k3Camadas },
  ativo: false, a: 1, vel: 1, planeta: 2, ui: {}
};

function k3Ajuste(dados) {
  const logs = dados.map(p => [Math.log10(p.a), Math.log10(p.T)]);
  const mx = logs.reduce((s, [x]) => s + x, 0) / logs.length;
  const my = logs.reduce((s, [, y]) => s + y, 0) / logs.length;
  const xx = logs.reduce((s, [x]) => s + (x - mx) ** 2, 0);
  const xy = logs.reduce((s, [x, y]) => s + (x - mx) * (y - my), 0);
  const m = xy / xx;
  const b = my - m * mx;
  const sqr = logs.reduce((s, [x, y]) => s + (y - b - m * x) ** 2, 0);
  const sqt = logs.reduce((s, [, y]) => s + (y - my) ** 2, 0);
  return { C: 10 ** b, m, b, r2: 1 - sqr / sqt };
}

const k3Fit = k3Ajuste(k3Planetas);
const k3Previsto = a => k3Fit.C * a ** k3Fit.m;
const k3Km = (a, T) => T ** 2 / a ** 3;
const k3Fmt = (n, d = 4) => (Math.abs(n) < .5 * 10 ** -d ? 0 : n).toLocaleString('pt-BR', {
  minimumFractionDigits: d, maximumFractionDigits: d
});

function k3Transforma(a, T, vista = k3.vista) {
  if (vista === 'log') return [Math.log10(a), Math.log10(T)];
  if (vista === 'potencias') return [a ** 3, T ** 2];
  return [a, T];
}

function k3Limites() {
  if (k3.vista === 'potencias') return [0, 960, 0, 960];
  const b = k3Janelas[k3.vista];
  if (k3.vista === 'log') return k3.janelaOriginal ? b.map(Math.log10) : [-.55, 1.1, -.8, 1.65];
  return k3.janelaOriginal ? b : [-.2, 10.1, -1, 31.5];
}

function k3Paleta() {
  return k3.claro
    ? { fundo:'#f9f7f0', trama:'#d8d9dd', eixo:'#626c7c', texto:'#222d3e',
        base:'#164682', ajuste:'#035d82', dados:'#982e51', sonda:'#995000', teoria:'#006353', extra:'#6d4494' }
    : { fundo:'#0b1421', trama:'#24354b', eixo:'#7688a0', texto:'#dbe6f4',
        base:'#95bbec', ajuste:'#85d1fc', dados:'#ff9cba', sonda:'#ffc674', teoria:'#74e3bb', extra:'#d5b3f9' };
}

function k3Escala() {
  const [xmin, xmax, ymin, ymax] = k3Limites();
  const x0 = width < 425 ? 65 : 78;
  const x1 = width - 21;
  const y0 = 28;
  const y1 = height - 60;
  return { xmin, xmax, ymin, ymax, x0, x1, y0, y1,
    X: x => x0 + (x - xmin) / (xmax - xmin) * (x1 - x0),
    Y: y => y1 - (y - ymin) / (ymax - ymin) * (y1 - y0)
  };
}

function k3Passo(span, pixels) {
  const alvo = span / Math.max(3, Math.floor(pixels / 83));
  const ordem = 10 ** Math.floor(Math.log10(alvo));
  const passos = [1, 2, 2.5, 5, 10];
  return passos.find(n => n >= alvo / ordem) * ordem;
}

function k3Eixos(q, c) {
  const power = k3.vista === 'potencias';
  const log = k3.vista === 'log';
  const sx = k3Passo(q.xmax - q.xmin, q.x1 - q.x0);
  const sy = k3Passo(q.ymax - q.ymin, q.y1 - q.y0);
  const eixo = (min, max, passo, horizontal) => {
    const inicio = Math.ceil(min / passo);
    const fim = Math.floor(max / passo);
    for (let i = inicio; i <= fim; i++) {
      const v = i * passo;
      const px = horizontal ? q.X(v) : q.x0;
      const py = horizontal ? q.y1 : q.Y(v);
      if (k3.camadas.grade) {
        stroke(c.trama);
        strokeWeight(1);
        if (horizontal) line(px, q.y0, px, q.y1);
        else line(q.x0, py, q.x1, py);
      }
      stroke(c.eixo);
      if (horizontal) line(px, py, px, py + 4);
      else line(px - 4, py, px, py);
      noStroke();
      fill(c.texto);
      textAlign(horizontal ? CENTER : RIGHT, horizontal ? TOP : CENTER);
      textSize(11);
      text(k3Fmt(v, passo < 1 ? (passo === .25 ? 2 : 1) : 0), horizontal ? px : px - 7, horizontal ? py + 7 : py);
    }
  };
  eixo(q.xmin, q.xmax, sx, true);
  eixo(q.ymin, q.ymax, sy, false);
  stroke(c.eixo);
  line(q.x0, q.y0, q.x0, q.y1);
  line(q.x0, q.y1, q.x1, q.y1);
  if (!log && q.xmin < 0) line(q.X(0), q.y0, q.X(0), q.y1);
  if (!log && q.ymin < 0) line(q.x0, q.Y(0), q.x1, q.Y(0));
  noStroke();
  fill(c.texto);
  textSize(13);
  textAlign(CENTER, CENTER);
  text(log ? 'log₁₀(a / UA)' : power ? 'a³ (UA³)' : 'Semieixo maior a (UA)', (q.x0 + q.x1) / 2, height - 17);
  push();
  translate(14, (q.y0 + q.y1) / 2);
  rotate(-Math.PI / 2);
  text(log ? 'log₁₀(T / ano)' : power ? 'T² (anos²)' : 'Período T (anos)', 0, 0);
  pop();
}

function k3Curva(fn, cor, dashes, q) {
  let a0 = 0;
  let a1 = q.xmax;
  if (k3.vista === 'log') [a0, a1] = [10 ** q.xmin, 10 ** q.xmax];
  if (k3.vista === 'potencias') a1 = Math.cbrt(q.xmax);
  noFill();
  stroke(cor);
  strokeWeight(2);
  drawingContext.setLineDash(dashes);
  beginShape();
  for (let i = 0; i <= 250; i++) {
    const f = i / 250;
    const a = a0 > 0 ? a0 * (a1 / a0) ** f : f * a1;
    const [x, y] = k3Transforma(a, fn(a));
    vertex(q.X(x), q.Y(y));
  }
  endShape();
  drawingContext.setLineDash([]);
}

function k3Grafico() {
  const q = k3Escala();
  const c = k3Paleta();
  const v = k3.camadas;
  background(c.fundo);
  k3Eixos(q, c);
  push();
  drawingContext.beginPath();
  drawingContext.rect(q.x0, q.y0, q.x1 - q.x0, q.y1 - q.y0);
  drawingContext.clip();
  if (v.teoria) k3Curva(a => a ** 1.5, c.teoria, [5, 5], q);
  if (v.arredondada) k3Curva(a => 1.00003 * a ** 1.49985, c.extra, [2, 4], q);
  if (v.ajuste) k3Curva(k3Previsto, c.ajuste, [], q);
  if (v.sonda) {
    const [x, y] = k3Transforma(k3.a, k3Previsto(k3.a));
    const px = q.X(x), py = q.Y(y);
    stroke(c.sonda);
    strokeWeight(1);
    drawingContext.setLineDash([3, 4]);
    line(q.x0, py, px, py);
    line(px, py, px, q.y1);
    drawingContext.setLineDash([]);
    fill(c.sonda);
    noStroke();
    quad(px, py - 7, px + 7, py, px, py + 7, px - 7, py);
  }
  if (v.pontos) {
    for (const [i,p] of k3Planetas.entries()) {
      const [x,y] = k3Transforma(p.a,p.T);
      const px = q.X(x), py = q.Y(y);
      if (v.residuo) {
        const [,yf] = k3Transforma(p.a,k3Previsto(p.a));
        stroke(c.dados);
        strokeWeight(1.5);
        line(px,py,px,q.Y(yf));
      }
      noStroke();
      fill(c.dados);
      circle(px,py,i === k3.planeta ? 10 : 7);
      if (i === k3.planeta) {
        textAlign(px > q.x1 - 84 ? RIGHT : LEFT, BOTTOM);
        textSize(13);
        text(p.nome,px + (px > q.x1 - 84 ? -9 : 8),py - 8);
      }
    }
  }
  pop();
}

function k3Sonda() {
  const u = k3.ui;
  const T = k3Previsto(k3.a);
  u.a.value = k3.a;
  u.aVal.textContent = k3Fmt(k3.a, 3) + ' UA';
  u.a.setAttribute('aria-valuetext', u.aVal.textContent);
  u.sondaT.textContent = k3Fmt(T, 5) + ' anos';
  u.sondaK.textContent = k3Fmt(k3Km(k3.a, T), 6);
}

function k3Atualizar() {
  const u = k3.ui;
  const p = k3Planetas[k3.planeta];
  u.vista.value = k3.vista;
  u.planeta.value = k3.planeta;
  u.fundo.value = k3.claro ? 'claro' : 'escuro';
  u.original.disabled = k3.vista === 'potencias';
  u.play.textContent = k3.ativo ? 'Pausar' : 'Reproduzir';
  u.play.setAttribute('aria-pressed', String(k3.ativo));
  u.vel.value = k3.vel;
  u.velVal.textContent = k3Fmt(k3.vel, 2) + '×';
  u.vel.setAttribute('aria-valuetext', u.velVal.textContent);
  u.dado.textContent = k3Fmt(p.a) + ' UA · ' + k3Fmt(p.T) + ' anos';
  u.kDado.textContent = k3Fmt(k3Km(p.a, p.T), 6);
  u.resDado.textContent = k3Fmt(p.T - k3Previsto(p.a), 7) + ' anos';
  for (const [id, valor] of Object.entries(k3.camadas)) u[id].checked = valor;
  k3Sonda();
}

function k3Pausar() {
  k3.ativo = false;
  noLoop();
}

function k3Editar(fn) {
  fn();
  k3Atualizar();
  redraw();
}

function draw() {
  if (k3.ativo) {
    k3.a = Math.min(k3Ultimo, k3.a + Math.min(deltaTime, 100)/1000 * (k3Ultimo - k3Primeiro)/12 * k3.vel);
    if (k3.a === k3Ultimo) { k3Pausar(); k3Atualizar(); }
    else k3Sonda();
  }
  k3Grafico();
}

function k3Campo(id,rotulo,min,max,passo) {
  return '<label class="stl-range" for="k3-'+id+'"><span>'+rotulo+'</span><output id="k3-'+id+'Val"></output>'+
    '<input id="k3-'+id+'" type="range" min="'+min+'" max="'+max+'" step="'+passo+'"></label>';
}

function k3Check(id,rotulo) {
  return '<label><input type="checkbox" id="k3-'+id+'"> '+rotulo+'</label>';
}

function k3Dimensoes() {
  const w = Math.max(245, Math.floor(k3.ui.tela.clientWidth));
  return [w, Math.min(545, Math.max(345, Math.round(w*.68)))];
}

function windowResized() {
  if (k3.ui.tela) resizeCanvas(...k3Dimensoes());
}

function setup() {
  const fonte = [...document.scripts].find(s => s.src && new URL(s.src).pathname.endsWith('/sketch.js'));
  document.title = 'A terceira lei de Kepler';
  const style = document.createElement('style');
  style.textContent = `
    :root{color-scheme:dark}
    body{margin:0;background:#0b1017;color:#f2f3ef;font:16px/1.55 system-ui,sans-serif}
    #k3-app{--linha:#354657;--suave:#bac6d0;--azul:#a3d5ff;max-width:1350px;margin:auto;padding:32px clamp(13px,4vw,54px) 44px}
    #k3-app *{box-sizing:border-box}
    #k3-app header{margin:0 0 22px;padding:0 0 21px;border-bottom:1px solid var(--linha)}
    #k3-app h1{font:500 clamp(2.65rem,6vw,5.2rem)/1.05 Georgia,serif;letter-spacing:-.045em;margin:0 0 11px}
    #k3-app h2{font-size:1.22rem;margin:0 0 12px}
    #k3-app p{color:var(--suave);margin:.6em 0}
    #k3-app header p{margin:0}
    .stl-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(260px,322px);gap:16px;align-items:start}
    .stl-card{min-width:0;background:#131e2a;border:1px solid var(--linha);border-radius:13px;padding:15px}
    .stl-plot{padding:0;overflow:hidden}
    .stl-head,.stl-legend{display:flex;align-items:center;flex-wrap:wrap;gap:7px 13px;padding:10px 14px}
    .stl-head{justify-content:space-between}
    .stl-head h2{margin:0!important}
    .stl-head output{color:var(--azul);font-size:.87rem}
    .stl-legend{font-size:.86rem;color:var(--suave)}
    .stl-legend span::before{content:'';display:inline-block;width:.58em;height:.58em;border-radius:50%;margin-right:.45em;background:var(--cor)}
    #k3-tela{line-height:0;background:#000;overflow:hidden}
    #k3-tela canvas{display:block;cursor:grab;touch-action:none}
    #k3-tela canvas:active{cursor:grabbing}
    .stl-controls{display:grid;gap:10px}
    .stl-controls h2{margin:0!important}
    #k3-app label{font-size:.89rem}
    #k3-app button,#k3-app a,#k3-app select,#k3-app input[type=number]{font:inherit;font-size:.9rem;color:#f0f5f9;border:1px solid #536d84;background:#1a2b3c;border-radius:7px;padding:6px 9px;min-height:36px}
    #k3-app button{cursor:pointer}
    #k3-app button:hover,#k3-app a:hover{background:#29425a}
    #k3-app .stl-primary{font-weight:700;color:#0b1f31;background:#a3d5ff}
    #k3-app .stl-primary:hover{background:#c7e7ff}
    #k3-app select,#k3-app input[type=number]{width:100%;margin-top:3px}
    #k3-app :focus-visible{outline:2px solid #a3d5ff;outline-offset:3px}
    #k3-app input{accent-color:#a3d5ff}
    #k3-app a{text-decoration:none;display:inline-flex;align-items:center}
    #k3-app summary{cursor:pointer;font-weight:650}
    #k3-app details[open] summary{margin-bottom:8px}
    .stl-buttons{display:flex;align-items:center;flex-wrap:wrap;gap:7px}
    .stl-range{display:grid;grid-template-columns:1fr auto;gap:2px 8px}
    .stl-range input{grid-column:1/-1;width:100%;margin:3px 0}
    .stl-range output,#k3-velVal{color:var(--azul);font-variant-numeric:tabular-nums}
    .stl-checks{display:grid;grid-template-columns:1fr 1fr;gap:4px 8px}
    .stl-checks label{display:flex;align-items:flex-start;gap:4px}
    .stl-checks label:has(input:disabled){opacity:.55}
    .stl-abaixo{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:16px 0}
    .stl-param{display:grid;grid-template-columns:1fr 1fr;gap:9px}
    .stl-read{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px 10px;margin:0;font-size:.9rem}
    .stl-read dd{margin:0;color:var(--azul);text-align:right;font-variant-numeric:tabular-nums}
    .stl-text{max-width:90ch}
    .stl-text li{margin-bottom:.45em}
    .stl-formula{overflow-wrap:anywhere;padding:.6em .8em;border-left:3px solid var(--azul);background:#101923}
    .stl-note{font-size:.88rem}
    .orb-dados{width:100%;border-collapse:collapse;font-size:.9rem;font-variant-numeric:tabular-nums}
    .orb-dados th,.orb-dados td{padding:.5rem .3rem;border-bottom:1px solid var(--linha);text-align:right}
    .orb-dados th:first-child,.orb-dados td:first-child{text-align:left}
    .orb-dados td{color:var(--azul)}
    .orb-dados th{font-weight:650}
    #k3-app .orb-tempo{display:block;font-size:.85rem;color:var(--suave);margin-top:-7px}
    .k3-scroll{overflow-x:auto}
    #k3-app #k3-tela canvas{cursor:crosshair;touch-action:auto}
    .k3-math{font-size:1.06rem;font-variant-numeric:tabular-nums}
    @media(max-width:810px){.stl-layout,.stl-abaixo{grid-template-columns:1fr}}
    @media(max-width:430px){.stl-read{grid-template-columns:1fr}.stl-read dd{text-align:left;margin-bottom:.3em}}
  `;
  document.head.append(style);
  const app = document.createElement('main');
  app.id = 'k3-app';
  app.innerHTML = `
    <header><h1>A terceira lei de Kepler</h1>
      <p>Compare os períodos orbitais de Mercúrio a Saturno e veja como a escolha dos eixos revela a relação entre T e a.</p>
    </header>
    <div class="stl-layout">
      <section class="stl-card stl-plot" aria-labelledby="k3-plano">
        <div class="stl-head"><h2 id="k3-plano">Período orbital e semieixo maior</h2></div>
        <div id="k3-tela"></div>
        <div class="stl-legend">
          <span style="--cor:#ff9cba">Dados do Desmos</span><span style="--cor:#85d1fc">Ajuste de potência</span>
          <span style="--cor:#ffc674">Ponto de leitura</span><span style="--cor:#74e3bb">Lei ideal, quando exibida</span>
        </div>
      </section>
      <section class="stl-card stl-controls" aria-label="Controles do gráfico">
        <h2>Controles</h2>
        <label for="k3-vista">Escala do gráfico<select id="k3-vista">
          <option value="linear">T × a · eixos lineares</option>
          <option value="log">log T × log a · eixos logarítmicos</option>
          <option value="potencias">T² × a³ · comparação direta</option>
        </select></label>
        <div class="stl-buttons"><button type="button" id="k3-original">Janela Desmos</button>
          <button type="button" id="k3-enquadrar">Enquadrar os dados</button></div>
        <label for="k3-planeta">Planeta em destaque<select id="k3-planeta">
          ${k3Planetas.map((p,i)=>'<option value="'+i+'">'+p.nome+'</option>').join('')}
        </select></label>
        ${k3Campo('a','Semieixo maior do ponto de leitura',k3Primeiro,k3Ultimo,.0001)}
        <div class="stl-buttons">
          <button type="button" id="k3-play" class="stl-primary">Reproduzir</button>
          <button type="button" id="k3-inicio">Voltar ao início</button>
        </div>
        ${k3Campo('vel','Velocidade da animação',k3Velocidade.min,k3Velocidade.max,k3Velocidade.passo)}
        <details open><summary>Camadas do gráfico</summary><div class="stl-checks">
          ${k3Check('pontos','Pontos da tabela')}${k3Check('ajuste','Ajuste de potência')}
          ${k3Check('arredondada','Equação do Desmos')}${k3Check('teoria','Lei ideal')}
          ${k3Check('residuo','Segmentos dos resíduos')}${k3Check('sonda','Ponto de leitura')}
          ${k3Check('grade','Grade')}
        </div></details>
        <label for="k3-fundo">Fundo do gráfico<select id="k3-fundo"><option value="escuro">Fundo escuro</option><option value="claro">Janela clara</option></select></label>
        <div class="stl-buttons"><button type="button" id="k3-png">Exportar PNG</button>
          <a id="k3-download" download="sketch.js">Baixar sketch.js completo</a></div>
        <div><button type="button" id="k3-restaurar">Restaurar configuração</button></div>
      </section>
    </div>
    <div class="stl-abaixo">
      <section class="stl-card"><h2>Dados planetários</h2>
        <div class="k3-scroll"><table class="orb-dados" aria-label="Dados das construções no Desmos">
          <thead><tr><th scope="col">Planeta</th><th scope="col">a (UA)</th><th scope="col">T (anos)</th><th scope="col">T²/a³</th><th scope="col">Resíduo (anos)</th></tr></thead>
          <tbody>${k3Planetas.map((p,i)=>'<tr><th scope="row">'+p.nome+'</th><td>'+k3Fmt(p.a,i===0||i===2?3:4)+'</td><td>'+k3Fmt(p.T)+'</td><td>'+k3Fmt(k3Km(p.a,p.T),6)+'</td><td>'+k3Fmt(p.T-k3Previsto(p.a),7)+'</td></tr>').join('')}</tbody>
        </table></div>
        <p class="stl-note">O resíduo é o período tabulado menos o período previsto pelo ajuste. A unidade de T²/a³ é anos²/UA³.</p>
      </section>
      <section class="stl-card"><h2>Ajuste e leituras</h2>
        <p class="k3-math">T ≈ ${k3Fmt(k3Fit.C,5)} · a<sup>${k3Fmt(k3Fit.m,5)}</sup></p>
        <p>Inclinação em escala logarítmica de ${k3Fmt(k3Fit.m,5)}. R² dos logaritmos de ${k3Fmt(k3Fit.r2,10)}.</p>
        <dl class="stl-read">
          <dt>Semieixo e período do planeta</dt><dd id="k3-dado"></dd>
          <dt>T²/a³ do planeta</dt><dd id="k3-kDado"></dd>
          <dt>Resíduo do planeta</dt><dd id="k3-resDado"></dd>
          <dt>Período previsto no ponto de leitura</dt><dd id="k3-sondaT"></dd>
          <dt>T²/a³ no ponto de leitura</dt><dd id="k3-sondaK"></dd>
        </dl>
      </section>
    </div>
    <section class="stl-card stl-text" aria-labelledby="k3-como">
      <h2 id="k3-como">Como verificar a terceira lei</h2>
      <p>Para corpos que orbitam o mesmo astro e têm massa pequena em relação a ele, o quadrado do período T é proporcional ao cubo do semieixo maior a. Para o Sistema Solar, com T em anos e a em UA, a constante é aproximadamente 1.</p>
      <div class="stl-formula">T² ≈ a³ em anos e UA<br>T = C · a<sup>m</sup> equivale a log₁₀ T = log₁₀ C + m log₁₀ a</div>
      <p>As duas construções do Desmos ajustam uma potência aos mesmos seis pares por regressão nos logaritmos. A inclinação esperada é 1,5. O ajuste da tabela dá aproximadamente 1,49985. A camada <strong>Equação do Desmos</strong> usa diretamente os coeficientes arredondados exibidos nas construções.</p>
      <p>A animação percorre o intervalo de semieixos da tabela e mostra o período previsto para cada valor. Em 1,00×, o ponto de leitura leva 12 segundos para percorrer todo o intervalo a partir do início.</p>
      <h2>Experimente</h2>
      <ol>
        <li>Alterne entre as escalas linear e logarítmica. Na escala logarítmica, observe a reta do ajuste e a distribuição dos planetas.</li>
        <li>Selecione Mercúrio e depois Saturno. Compare os valores de T²/a³ na tabela.</li>
        <li>Ative <strong>Lei ideal</strong> e selecione <strong>T² × a³</strong>. Compare os pontos com a reta de inclinação 1. Use 0,05× para acompanhar o ponto de leitura.</li>
      </ol>
      <details><summary>Construções de referência</summary>
        <p>A vista linear reproduz os limites da primeira construção. A vista logarítmica abre com os dados em destaque. O botão <strong>Janela Desmos</strong> recupera os limites salvos em cada escala original.</p>
        <div class="stl-buttons">
          <a href="https://www.desmos.com/calculator/5b086218da" target="_blank" rel="noopener noreferrer">Desmos · eixos lineares</a>
          <a href="https://www.desmos.com/calculator/354921d211" target="_blank" rel="noopener noreferrer">Desmos · eixos logarítmicos</a>
          <a href="https://science.nasa.gov/solar-system/orbits-and-keplers-laws/" target="_blank" rel="noopener noreferrer">Leis de Kepler · NASA</a>
        </div>
      </details>
    </section>`;
  document.body.append(app);
  for (const no of app.querySelectorAll('[id^="k3-"]')) k3.ui[no.id.slice('k3-'.length)] = no;
  const cv = createCanvas(...k3Dimensoes());
  cv.parent(k3.ui.tela);
  describe('Gráfico do período orbital e semieixo maior de seis planetas. Os dados, resíduos e ajuste também aparecem em texto e em tabela.');
  k3Vincular(cv, fonte?.src ?? 'sketch.js');
  k3Atualizar();
  noLoop();
}

function k3Vincular(cv, fonte) {
  const u = k3.ui;
  u.download.href = fonte;
  u.vista.onchange = () => k3Editar(() => {
    k3.vista = u.vista.value;
    k3.janelaOriginal = k3.vista === 'linear';
  });
  u.original.onclick = () => k3Editar(() => { k3.janelaOriginal = true; });
  u.enquadrar.onclick = () => k3Editar(() => { k3.janelaOriginal = false; });
  const escolher = i => {
    k3Pausar();
    k3.planeta = i;
    k3.a = k3Planetas[i].a;
  };
  u.planeta.onchange = () => k3Editar(() => escolher(Number(u.planeta.value)));
  u.a.oninput = () => k3Editar(() => { k3Pausar(); k3.a = Number(u.a.value); });
  u.fundo.onchange = () => k3Editar(() => { k3.claro = u.fundo.value === 'claro'; });
  u.vel.oninput = () => k3Editar(() => { k3.vel = Number(u.vel.value); });
  u.inicio.onclick = () => k3Editar(() => { k3.a = k3Primeiro; });
  u.play.onclick = () => {
    if (k3.ativo) k3Pausar();
    else {
      if (k3.a === k3Ultimo) k3.a = k3Primeiro;
      k3.camadas.sonda = true;
      k3.ativo = true;
      loop();
    }
    k3Atualizar();
  };
  for (const id of Object.keys(k3.camadas)) u[id].onchange = () => k3Editar(() => { k3.camadas[id] = u[id].checked; });
  u.png.onclick = () => saveCanvas(cv, 'terceira-lei-kepler', 'png');
  u.restaurar.onclick = () => k3Editar(() => {
    k3Pausar();
    Object.assign(k3,{ vista:'linear', janelaOriginal:true, a:1, planeta:2, vel:1, claro:false, camadas:{...k3Camadas} });
  });
  cv.elt.onclick = e => {
    if (!k3.camadas.pontos) return;
    const r = cv.elt.getBoundingClientRect();
    const q = k3Escala();
    const dx = (e.clientX - r.left) * width / r.width;
    const dy = (e.clientY - r.top) * height / r.height;
    let indice = -1, distancia = 13;
    for (const [i, p] of k3Planetas.entries()) {
      const [x,y] = k3Transforma(p.a,p.T);
      const d = Math.hypot(q.X(x)-dx,q.Y(y)-dy);
      if (d < distancia) { indice = i; distancia = d; }
    }
    if (indice !== -1) k3Editar(() => escolher(indice));
  };
}
