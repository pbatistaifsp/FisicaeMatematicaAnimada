// A segunda lei de Kepler. Use este código como sketch.js no editor p5.js.
const k2Tau = 2 * Math.PI;
const k2Max = 12.56637;
const k2Passo = .02;
const k2Vel = { min:.05, max:1, passo:.05 };
const k2Inicial = { e:.58, p:4.5, t:3.36 };
const k2Camadas = { raios:true, tri:false, setor:false, rastros:true, comparacao:false, eixos:false, rotulos:true };
const k2 = { ...k2Inicial, modo:'geo', delta:.5, vel:1, ativo:false, claro:false,
  camadas:{ ...k2Camadas }, zoom:1, dx:0, dy:0, drag:null, desde:k2Inicial.t, ui:{} };

function k2Elipse(e,p) {
  const a=p/(1-e*e);
  return { e,p,a,b:a*Math.sqrt(1-e*e),c:a*e };
}

function k2PorE(m,E) {
  return { x:m.c+m.a*Math.cos(E), y:m.b*Math.sin(E) };
}

function k2PorPolar(m,t) {
  const r=m.p/(1-m.e*Math.cos(t));
  return { x:r*Math.cos(t), y:r*Math.sin(t) };
}

function k2PolarParaE(m,t) {
  const voltas=Math.floor((t+Math.PI)/k2Tau);
  const u=(t-voltas*k2Tau)/2;
  return 2*Math.atan2(Math.sqrt(1+m.e)*Math.sin(u),Math.sqrt(1-m.e)*Math.cos(u))+voltas*k2Tau;
}

function k2MedioParaE(m,M) {
  // E − e sen E é estritamente crescente para 0 ≤ e < 1.
  let lo=M-m.e, hi=M+m.e;
  for(let i=0;i<48;i++){
    const meio=(lo+hi)/2;
    if(meio-m.e*Math.sin(meio)<M) lo=meio;
    else hi=meio;
  }
  return (lo+hi)/2;
}

function k2Setor(m,t,largura,modo) {
  const t0=t-largura/2, t1=t+largura/2;
  const geo=modo==='geo';
  const inversa=geo?k2PolarParaE:k2MedioParaE;
  const E0=inversa(m,t0), E1=inversa(m,t1);
  const P=geo?k2PorPolar(m,t0):k2PorE(m,E0);
  const Q=geo?k2PorPolar(m,t1):k2PorE(m,E1);
  const F=2*m.c;
  const area=m.a*m.b/2*(E1-E0-m.e*(Math.sin(E1)-Math.sin(E0)));
  const tri=Math.abs((P.x-F)*Q.y-(Q.x-F)*P.y)/2;
  return { P,Q,F,E0,E1,area,tri,angulo:E1-E0 };
}

function k2Numero(n,casas=4) {
  return (Math.abs(n)<.5*10**-casas?0:n).toLocaleString('pt-BR',{
    minimumFractionDigits:casas,maximumFractionDigits:casas
  });
}

function k2Dados() {
  const u=k2.ui;
  const m=k2Elipse(k2.e,k2.p);
  const s=k2Setor(m,k2.t,k2.delta,k2.modo);
  const peri=k2Setor(m,0,k2.delta,k2.modo);
  const afe=k2Setor(m,Math.PI,k2.delta,k2.modo);
  u.tempo.value=k2.t===k2Max?u.tempo.max:Math.round(k2.t/k2Passo);
  u.tempoVal.textContent=k2Numero(k2.t,2)+' rad';
  u.tempo.setAttribute('aria-valuetext',u.tempoVal.textContent);
  u.tempoNome.textContent=k2.modo==='geo'?'Parâmetro polar t₁':'Anomalia média M';
  u.centroM.textContent='('+k2Numero(m.c)+'; 0) u';
  u.focoM.textContent='('+k2Numero(2*m.c)+'; 0) u';
  u.semia.textContent='a = '+k2Numero(m.a)+' u · b = '+k2Numero(m.b)+' u';
  u.extremos.textContent='('+k2Numero(s.P.x,3)+'; '+k2Numero(s.P.y,3)+') e ('+k2Numero(s.Q.x,3)+'; '+k2Numero(s.Q.y,3)+')';
  u.area.textContent=k2Numero(s.area,6)+' u²';
  u.triangulo.textContent=k2Numero(s.tri,6)+' u²';
  u.periArea.textContent=k2Numero(peri.area,6)+' u²';
  u.afeArea.textContent=k2Numero(afe.area,6)+' u²';
  u.difArea.textContent=k2Numero(Math.abs(peri.area-afe.area),6)+' u²';
  u.deltaVal.textContent=k2Numero(k2.delta,2)+' rad';
  u.deltaNome.textContent=k2.modo==='geo'?'Abertura polar em O':'Intervalo ΔM';
  u.compararNome.textContent=k2.modo==='geo'?'Comparação com aberturas polares iguais':'Comparação em tempos iguais';
}

function k2Atualizar() {
  const u=k2.ui;
  u.play.textContent=k2.ativo?'Pausar':'Reproduzir';
  u.play.setAttribute('aria-pressed',String(k2.ativo));
  u.vel.value=k2.vel;
  u.velVal.textContent=k2Numero(k2.vel,2)+'×';
  u.vel.setAttribute('aria-valuetext',u.velVal.textContent);
  u.e.value=k2.e;
  u.eVal.textContent=k2Numero(k2.e,2);
  u.p.value=k2.p;
  u.pVal.textContent=k2Numero(k2.p,2)+' u';
  u.delta.value=k2.delta;
  u.modo.value=k2.modo;
  u.fundo.value=k2.claro?'claro':'preto';
  u.zoomVal.textContent=Math.round(k2.zoom*100)+'%';
  for(const [chave,v] of Object.entries(k2.camadas))u[chave].checked=v;
  k2Dados();
}

function k2Editar(fn) {
  fn();
  k2Atualizar();
  redraw();
}

function k2Pausar() {
  k2.ativo=false;
  noLoop();
}

function k2Limpar() {
  k2.desde=k2.t;
}

function k2Centralizar() {
  Object.assign(k2,{zoom:1,dx:0,dy:0});
}

function k2Cores() {
  return k2.claro
    ? { fundo:'#f8f6ee', grade:'#dddfe5', guia:'#596c86', curva:'#235495',
        sol:'#ad500f', limite:'#006f68', linha:'#2e5f84', tri:'#67369a', peri:'#007444', afe:'#a04a1a' }
    : { fundo:'#000000', grade:'#223041', guia:'#8299b4', curva:'#8fc4ff',
        sol:'#ffc075', limite:'#8cf2d6', linha:'#78a7d1', tri:'#d7aaff', peri:'#62dfaa', afe:'#ffc17e' };
}

function k2Tinta(c,a) {
  const tinta=color(c);
  tinta.setAlpha(a);
  return tinta;
}

function k2PlotaSetor(m,s,escala,cor) {
  stroke(cor);
  strokeWeight(1);
  fill(k2Tinta(cor,64));
  beginShape();
  vertex(s.F*escala,0);
  for(let n=0;n<=96;n++){
    const q=k2PorE(m,s.E0+(s.E1-s.E0)*n/96);
    vertex(q.x*escala,-q.y*escala);
  }
  endShape(CLOSE);
}

function k2Marca(x,y,d,cor,nome) {
  noStroke();
  fill(cor);
  circle(x,y,d);
  if(!k2.camadas.rotulos) return;
  textAlign(LEFT,BOTTOM);
  textSize(13);
  text(nome,x+8,y-7);
}

function k2Raios(m,s,z,cores) {
  const v=k2.camadas;
  if(v.rastros&&v.raios&&k2.t-k2.desde>.001){
    const inicio=Math.max(k2.desde,k2.t-k2Tau);
    const n=Math.min(180,Math.ceil((k2.t-inicio)/.05));
    noFill();
    stroke(k2Tinta(cores.linha,29));
    strokeWeight(1);
    beginShape(LINES);
    const ePonto=k2.modo==='geo'?k2PorPolar:(mm,t)=>k2PorE(mm,k2MedioParaE(mm,t));
    for(let i=0;i<=n;i++){
      const t=inicio+(k2.t-inicio)*i/n;
      for(const sinal of [-1,1]){
        const q=ePonto(m,t+sinal*k2.delta/2);
        vertex(s.F*z,0);
        vertex(q.x*z,-q.y*z);
      }
    }
    endShape();
  }
  if(v.tri){
    stroke(cores.tri);
    fill(k2Tinta(cores.tri,48));
    triangle(s.F*z,0,s.P.x*z,-s.P.y*z,s.Q.x*z,-s.Q.y*z);
  }
  if(v.raios){
    stroke(cores.linha);
    strokeWeight(1.45);
    line(s.F*z,0,s.P.x*z,-s.P.y*z);
    line(s.F*z,0,s.Q.x*z,-s.Q.y*z);
  }
}

function draw() {
  if(k2.ativo){
    k2.t+=Math.min(deltaTime,100)/1000*(k2Max/28)*k2.vel;
    if(k2.t>k2Max){ k2.t%=k2Max; k2.desde=0; }
    k2Dados();
  }
  const m=k2Elipse(k2.e,k2.p);
  const s=k2Setor(m,k2.t,k2.delta,k2.modo);
  const c=k2Cores(),v=k2.camadas;
  const z=.42*Math.min(width/m.a,height/m.b)*k2.zoom;
  const ox=width/2-m.c*z+k2.dx, oy=height/2+k2.dy;
  background(c.fundo);
  if(v.eixos){
    const passo=z*10**Math.ceil(Math.log10(32/z));
    stroke(c.grade);
    strokeWeight(1);
    for(let x=((ox%passo)+passo)%passo;x<width;x+=passo)line(x,0,x,height);
    for(let y=((oy%passo)+passo)%passo;y<height;y+=passo)line(0,y,width,y);
    stroke(c.guia);
    line(ox,0,ox,height);
    line(0,oy,width,oy);
  }
  push();
  translate(ox,oy);
  if(v.comparacao){
    k2PlotaSetor(m,k2Setor(m,0,k2.delta,k2.modo),z,c.peri);
    k2PlotaSetor(m,k2Setor(m,Math.PI,k2.delta,k2.modo),z,c.afe);
  }
  if(v.setor)k2PlotaSetor(m,s,z,c.limite);
  noFill();
  stroke(c.curva);
  strokeWeight(1.6);
  ellipse(m.c*z,0,2*m.a*z,2*m.b*z);
  k2Raios(m,s,z,c);
  k2Marca(s.P.x*z,-s.P.y*z,7,c.limite,'P₋');
  k2Marca(s.Q.x*z,-s.Q.y*z,7,c.limite,'P₊');
  k2Marca(s.F*z,0,11,c.sol,k2.modo==='geo'?'E · foco':'Sol · E');
  if(k2.modo==='geo'&&v.eixos)k2Marca(0,0,5,c.guia,'O');
  pop();
}

function k2Range(id,nome,min,max,step) {
  return '<label class="stl-range" for="k2-'+id+'"><span id="k2-'+id+'Nome">'+nome+'</span><output id="k2-'+id+'Val"></output>'+
    '<input type="range" id="k2-'+id+'" min="'+min+'" max="'+max+'" step="'+step+'"></label>';
}

function k2Check(id,nome) {
  return '<label><input type="checkbox" id="k2-'+id+'"> '+nome+'</label>';
}

function k2Dimensoes(){
  const w=Math.max(220,Math.floor(k2.ui.tela.clientWidth));
  return [w,Math.min(560,Math.max(335,Math.round(w*.71)))];
}
function windowResized(){ if(k2.ui.tela) resizeCanvas(...k2Dimensoes()); }

function setup() {
  const fonte=[...document.scripts].find(s=>s.src&&new URL(s.src).pathname.endsWith('/sketch.js'));
  document.title='A segunda lei de Kepler';
  const style = document.createElement('style');
  style.textContent = `
    :root{color-scheme:dark}
    body{margin:0;background:#0b1017;color:#f2f3ef;font:16px/1.55 system-ui,sans-serif}
    #k2-app{--linha:#354657;--suave:#bac6d0;--azul:#a3d5ff;max-width:1350px;margin:auto;padding:32px clamp(13px,4vw,54px) 44px}
    #k2-app *{box-sizing:border-box}
    #k2-app header{margin:0 0 22px;padding:0 0 21px;border-bottom:1px solid var(--linha)}
    #k2-app h1{font:500 clamp(2.65rem,6vw,5.2rem)/1.05 Georgia,serif;letter-spacing:-.045em;margin:0 0 11px}
    #k2-app h2{font-size:1.22rem;margin:0 0 12px}
    #k2-app p{color:var(--suave);margin:.6em 0}
    #k2-app header p{margin:0}
    .stl-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(260px,322px);gap:16px;align-items:start}
    .stl-card{min-width:0;background:#131e2a;border:1px solid var(--linha);border-radius:13px;padding:15px}
    .stl-plot{padding:0;overflow:hidden}
    .stl-head,.stl-legend{display:flex;align-items:center;flex-wrap:wrap;gap:7px 13px;padding:10px 14px}
    .stl-head{justify-content:space-between}
    .stl-head h2{margin:0!important}
    .stl-head output{color:var(--azul);font-size:.87rem}
    .stl-legend{font-size:.86rem;color:var(--suave)}
    .stl-legend span::before{content:'';display:inline-block;width:.58em;height:.58em;border-radius:50%;margin-right:.45em;background:var(--cor)}
    #k2-tela{line-height:0;background:#000;overflow:hidden}
    #k2-tela canvas{display:block;cursor:grab;touch-action:none}
    #k2-tela canvas:active{cursor:grabbing}
    .stl-controls{display:grid;gap:10px}
    .stl-controls h2{margin:0!important}
    #k2-app label{font-size:.89rem}
    #k2-app button,#k2-app a,#k2-app select,#k2-app input[type=number]{font:inherit;font-size:.9rem;color:#f0f5f9;border:1px solid #536d84;background:#1a2b3c;border-radius:7px;padding:6px 9px;min-height:36px}
    #k2-app button{cursor:pointer}
    #k2-app button:hover,#k2-app a:hover{background:#29425a}
    #k2-app .stl-primary{font-weight:700;color:#0b1f31;background:#a3d5ff}
    #k2-app .stl-primary:hover{background:#c7e7ff}
    #k2-app select,#k2-app input[type=number]{width:100%;margin-top:3px}
    #k2-app :focus-visible{outline:2px solid #a3d5ff;outline-offset:3px}
    #k2-app input{accent-color:#a3d5ff}
    #k2-app a{text-decoration:none;display:inline-flex;align-items:center}
    #k2-app summary{cursor:pointer;font-weight:650}
    #k2-app details[open] summary{margin-bottom:8px}
    .stl-buttons{display:flex;align-items:center;flex-wrap:wrap;gap:7px}
    .stl-range{display:grid;grid-template-columns:1fr auto;gap:2px 8px}
    .stl-range input{grid-column:1/-1;width:100%;margin:3px 0}
    .stl-range output,#k2-zoomVal{color:var(--azul);font-variant-numeric:tabular-nums}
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
    #k2-app .orb-tempo{display:block;font-size:.85rem;color:var(--suave);margin-top:-7px}
    @media(max-width:810px){.stl-layout,.stl-abaixo{grid-template-columns:1fr}}
    @media(max-width:430px){.stl-read{grid-template-columns:1fr}.stl-read dd{text-align:left;margin-bottom:.3em}}
  `;
  document.head.append(style);
  const app=document.createElement('main');
  app.id='k2-app';
  app.innerHTML=`
    <header><h1>A segunda lei de Kepler</h1>
      <p>Observe a área varrida pelo raio Sol–planeta e compare o movimento perto do periélio e do afélio.</p>
    </header>
    <div class="stl-layout">
      <section class="stl-card stl-plot" aria-labelledby="k2-plano">
        <div class="stl-head"><h2 id="k2-plano">Plano orbital</h2></div>
        <div id="k2-tela"></div>
        <div class="stl-legend">
          <span style="--cor:#ffc075">Foco E</span><span style="--cor:#8cf2d6">Setor atual</span>
          <span style="--cor:#62dfaa">Setor do periélio</span><span style="--cor:#ffc17e">Setor do afélio</span>
        </div>
      </section>
      <section class="stl-card stl-controls" aria-label="Controles da simulação">
        <h2>Controles</h2>
        <label for="k2-modo">Construção<select id="k2-modo">
          <option value="geo">GeoGebra · ângulo polar uniforme</option>
          <option value="kepler">Kepler · intervalos de tempo iguais</option>
        </select></label>
        ${k2Range('tempo','Parâmetro polar t₁',0,Math.ceil(k2Max/k2Passo),1)}
        <div class="stl-buttons">
          <button type="button" class="stl-primary" id="k2-play">Reproduzir</button>
          <button type="button" id="k2-zero">Ir para zero</button>
        </div>
        ${k2Range('vel','Velocidade da animação',k2Vel.min,k2Vel.max,k2Vel.passo)}
        <details open><summary>Camadas do plano</summary><div class="stl-checks">
          ${k2Check('raios','Raios a partir de E')}${k2Check('rastros','Rastros dos raios')}
          ${k2Check('tri','Triângulo com a corda')}${k2Check('setor','Setor curvo')}
          ${k2Check('comparacao','Setores do periélio e do afélio')}${k2Check('eixos','Eixos e grade')}
          ${k2Check('rotulos','Rótulos')}
        </div></details>
        <label for="k2-fundo">Fundo do plano<select id="k2-fundo"><option value="preto">Fundo Preto</option><option value="claro">Janela clara</option></select></label>
        <div class="stl-buttons">
          <button id="k2-menos" type="button" aria-label="Reduzir zoom">−</button>
          <output id="k2-zoomVal"></output><button id="k2-mais" type="button" aria-label="Ampliar zoom">+</button>
          <button id="k2-centro" type="button">Centralizar</button>
        </div>
        <div class="stl-buttons"><button id="k2-limpar" type="button">Limpar rastros</button>
          <button id="k2-png" type="button">Exportar PNG</button>
          <a id="k2-download" download="sketch.js">Baixar sketch.js completo</a>
        </div>
        <div><button id="k2-restaurar" type="button">Restaurar configuração</button></div>
      </section>
    </div>
    <div class="stl-abaixo">
      <section class="stl-card"><h2>Parâmetros da órbita</h2>
        ${k2Range('e','Excentricidade e',0,.98,.02)}
        ${k2Range('p','Semilatus rectum r₀',.1,5,.05)}
        ${k2Range('delta','Abertura polar em O',.1,2,.05)}
        <p class="stl-note">Os controles mantêm r₀ positivo e 0 ≤ e &lt; 1. No modo Kepler, ΔM representa a fração ΔM/(2π) de um período orbital.</p>
      </section>
      <section class="stl-card"><h2>Leituras instantâneas</h2>
        <dl class="stl-read">
          <dt>Semieixos</dt><dd id="k2-semia"></dd>
          <dt>Centro geométrico</dt><dd id="k2-centroM"></dd>
          <dt>Foco E</dt><dd id="k2-focoM"></dd>
          <dt>Extremos do arco (u)</dt><dd id="k2-extremos"></dd>
          <dt>Área do setor curvo</dt><dd id="k2-area"></dd>
          <dt>Área do triângulo</dt><dd id="k2-triangulo"></dd>
        </dl>
        <h3 id="k2-compararNome"></h3>
        <dl class="stl-read">
          <dt>Setor do periélio</dt><dd id="k2-periArea"></dd>
          <dt>Setor do afélio</dt><dd id="k2-afeArea"></dd>
          <dt>Diferença absoluta</dt><dd id="k2-difArea"></dd>
        </dl>
      </section>
    </div>
    <section class="stl-card stl-text" aria-labelledby="k2-como">
      <h2 id="k2-como">Como verificar a segunda lei</h2>
      <p>O GeoGebra define a órbita pela equação polar r(θ) = r₀/(1 − e cos θ), com origem no foco O. Os segmentos da construção partem do foco E = (2ae, 0) e chegam aos pontos nos ângulos t₁ − 0,25 e t₁ + 0,25. A área que o arquivo calcula é a do triângulo com a corda.</p>
      <p>No modo Kepler, o Sol está em E e o intervalo de tempo é representado por ΔM. A anomalia excêntrica U é obtida pela equação de Kepler. A área do setor é limitada pelos dois raios e pelo arco da órbita.</p>
      <div class="stl-formula">M = U − e sen U<br>A = (ab/2) ΔM</div>
      <p>Para a mesma órbita, intervalos iguais de M correspondem a tempos iguais e áreas iguais. Perto do periélio, o planeta percorre um arco maior durante esse intervalo. O modo GeoGebra compara aberturas iguais medidas a partir de O.</p>
      <h2>Experimente</h2>
      <ol>
        <li>Com os parâmetros originais, ligue o triângulo e o setor curvo. Compare as duas áreas em t₁ = 3,36.</li>
        <li>Selecione o modo Kepler e observe os setores do periélio e do afélio. Com ΔM fixo, avance o parâmetro e confira a área do setor atual.</li>
        <li>Ajuste e = 0. Compare a forma dos dois setores com o caso e = 0,58.</li>
      </ol>
      <details><summary>Configuração do GeoGebra</summary>
        <p>A construção abre pausada em t₁ = 3,36, com e = 0,58, r₀ = 4,5 e abertura polar de 0,50 rad. No explorador, a abertura também é ajustável. O controle temporal reproduz a faixa de 0 a aproximadamente 4π. O enquadramento é recalculado para manter a elipse visível quando os parâmetros mudam.</p>
        <a href="https://science.nasa.gov/solar-system/orbits-and-keplers-laws/" target="_blank" rel="noopener noreferrer">As leis de Kepler · NASA</a>
      </details>
    </section>`;
  document.body.append(app);
  for(const no of app.querySelectorAll('[id^="k2-"]'))k2.ui[no.id.slice('k2-'.length)]=no;
  const cv=createCanvas(...k2Dimensoes());
  cv.parent(k2.ui.tela);
  describe('Órbita elíptica com segmentos partindo do foco E. As áreas do setor, do triângulo e dos setores de comparação estão no painel de leituras.');
  k2Vincular(cv,fonte?.src??'sketch.js');
  k2Atualizar();
  noLoop();
}

function k2Vincular(cv,fonte) {
  const u=k2.ui;
  u.download.href=fonte;
  u.modo.onchange=()=>k2Editar(()=>{
    k2.modo=u.modo.value;
    const modoKepler=k2.modo==='kepler';
    k2.camadas.setor=modoKepler;
    k2.camadas.comparacao=modoKepler;
    k2Limpar();
  });
  u.tempo.oninput=()=>k2Editar(()=>{
    k2Pausar();
    k2.t=Math.min(k2Max,Number(u.tempo.value)*k2Passo);
    k2Limpar();
  });
  u.play.onclick=()=>{
    if(k2.ativo)k2Pausar();
    else{
      if(k2.t===k2Max){ k2.t=0; k2Limpar(); }
      k2.ativo=true;
      loop();
    }
    k2Atualizar();
  };
  u.zero.onclick=()=>k2Editar(()=>{ k2.t=0; k2Limpar(); });
  u.vel.oninput=()=>k2Editar(()=>{ k2.vel=Number(u.vel.value); });
  for(const id of ['e','p','delta'])u[id].oninput=()=>k2Editar(()=>{ k2[id]=Number(u[id].value); k2Limpar(); });
  for(const id of Object.keys(k2.camadas))u[id].onchange=()=>k2Editar(()=>{ k2.camadas[id]=u[id].checked; });
  u.fundo.onchange=()=>k2Editar(()=>{ k2.claro=u.fundo.value==='claro'; });
  u.limpar.onclick=()=>k2Editar(k2Limpar);
  u.centro.onclick=()=>k2Editar(k2Centralizar);
  const zoom=f=>k2Editar(()=>{ k2.zoom=Math.max(.4,Math.min(6,k2.zoom*f)); });
  u.mais.onclick=()=>zoom(1.25);
  u.menos.onclick=()=>zoom(.8);
  u.png.onclick=()=>saveCanvas(cv,'segunda-lei-kepler','png');
  u.restaurar.onclick=()=>k2Editar(()=>{
    k2Pausar();
    Object.assign(k2,{...k2Inicial, modo:'geo', delta:.5, vel:1, claro:false, camadas:{...k2Camadas}});
    k2Centralizar();
    k2Limpar();
  });
  const canvas=cv.elt;
  canvas.onpointerdown=e=>{
    if(k2.drag||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    k2.drag={id:e.pointerId,x:e.clientX-k2.dx,y:e.clientY-k2.dy};
  };
  canvas.onpointermove=e=>{
    if(k2.drag?.id!==e.pointerId)return;
    k2.dx=e.clientX-k2.drag.x; k2.dy=e.clientY-k2.drag.y;
    redraw();
  };
  canvas.onlostpointercapture=e=>{ if(k2.drag?.id===e.pointerId)k2.drag=null; };
}
