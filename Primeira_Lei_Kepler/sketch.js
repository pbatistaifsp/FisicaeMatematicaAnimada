// A primeira lei de Kepler. Substitua sketch.js por este arquivo no editor p5.js.
const kLimite = 4 * Math.PI;
const kTempoInicial = 4.647;
const kJanela = { xmin:-59.93953, xmax:97.17411, ymin:-74.12367, ymax:76.16776 };
const kVelMin = .05;
const kVelMax = 1;
const kVelPasso = .05;
const kPlanetas = [
  { id:'mercurio', nome:'Mercúrio', a:3.870993, e:.20664, P:.2408467, cor:'#ffab88' },
  { id:'venus', nome:'Vênus', a:7.23336, e:.00678, P:.61519726, cor:'#62e1cb' },
  { id:'terra', nome:'Terra', a:10, e:.0167, P:1, cor:'#7cbcff' },
  { id:'marte', nome:'Marte', a:15.2371, e:.09339, P:1.8808158, cor:'#ff8294' },
  { id:'jupiter', nome:'Júpiter', a:52.029, e:.0484, P:11.862615, cor:'#e2b5fb' },
  { id:'saturno', nome:'Saturno', a:95.37, e:.0539, P:29.447498, cor:'#f2d285' }
].map(p=>({...p,c:p.a*p.e,b:p.a*Math.sqrt(1-p.e*p.e)}));
const kCamadas = { eixos:false, rotulos:true, raio:false, apsides:false };
const k = {
  t:kTempoInicial, vel:1, ativo:false,  selecionado:'terra',
  visiveis:new Set(kPlanetas.map(p=>p.id)), camadas:{...kCamadas},
  vista:'desmos', zoom:1, dx:0, dy:0, ui:{}, drag:null
};

function kPolar(p, theta) {
  const r=p.a*(1-p.e*p.e)/(1+p.e*Math.cos(theta));
  return {x:r*Math.cos(theta), y:r*Math.sin(theta), r};
}

function kPosicao(p,t) {
  const E=t/p.P;
  return {x:-p.c+p.a*Math.cos(E), y:p.b*Math.sin(E)};
}

function kNumero(n, casas=3) {
  return (Math.abs(n)<.5*10**-casas ? 0 : n).toLocaleString('pt-BR',{minimumFractionDigits:casas,maximumFractionDigits:casas});
}

function kSelecionado() {
  return kPlanetas.find(p=>p.id===k.selecionado);
}

function kAtualizarLeituras() {
  const u=k.ui;
  const p=kSelecionado();
  const q=kPosicao(p,k.t);
  u.tempo.value=k.t===kLimite ? u.tempo.max : Math.round(k.t*1000);
  u.tempoVal.textContent=kNumero(k.t)+' rad';
  u.tempo.setAttribute('aria-valuetext',u.tempoVal.textContent);
  u.anos.textContent=kNumero(k.t/(2*Math.PI),3)+' anos terrestres do modelo';
  u.pos.textContent='('+kNumero(q.x)+'; '+kNumero(q.y)+')';
  u.raioSol.textContent=kNumero(Math.hypot(q.x,q.y))+' u';
  u.peri.textContent=kNumero(p.a-p.c)+' u';
  u.afe.textContent=kNumero(p.a+p.c)+' u';
}

function kAtualizar() {
  const u=k.ui;
  u.play.textContent=k.ativo ? 'Pausar' : 'Reproduzir';
  u.play.setAttribute('aria-pressed',String(k.ativo));
  u.vel.value=k.vel;
  u.velVal.textContent=kNumero(k.vel,2)+'×';
  u.vel.setAttribute('aria-valuetext',u.velVal.textContent);
  u.planeta.value=k.selecionado;
  u.zoomVal.textContent=Math.round(100*k.zoom)+'%';
  for(const [id,vis] of Object.entries(k.camadas)) u[id].checked=vis;
  for(const p of kPlanetas) u[p.id].checked=k.visiveis.has(p.id);
  kAtualizarLeituras();
}

function kEditar(fn) {
  fn();
  kAtualizar();
  redraw();
}

function kPausar() {
  k.ativo=false;
  noLoop();
}

function kEnquadrar(vista) {
  Object.assign(k,{vista,zoom:1,dx:0,dy:0});
}

function kCamera() {
  let x,y,largura,altura;
  if(k.vista==='desmos'){
    x=(kJanela.xmin+kJanela.xmax)/2;
    y=(kJanela.ymin+kJanela.ymax)/2;
    largura=kJanela.xmax-kJanela.xmin;
    altura=kJanela.ymax-kJanela.ymin;
  }else{
    const p=k.vista==='planeta'?kSelecionado():kPlanetas.at(-1);
    x=-p.c;
    y=0;
    largura=2.25*p.a;
    altura=2.25*p.b;
  }
  const s=Math.min(width/largura,height/altura)*k.zoom;
  return {s,ox:width/2-x*s+k.dx,oy:height/2+y*s+k.dy};
}

function kLinha(x1,y1,x2,y2,tinta) {
  stroke(tinta);
  strokeWeight(1);
  line(x1,y1,x2,y2);
}

function kMarcador(x,y,d,tinta,titulo='') {
  noStroke();
  fill(tinta);
  circle(x,y,d);
  if(!titulo || !k.camadas.rotulos) return;
  textSize(13);
  textAlign(x>width*.27?RIGHT:LEFT,BOTTOM);
  text(titulo,x+(x>width*.27?-8:8),y-6);
}

function draw() {
  if(k.ativo){
    k.t=Math.min(kLimite,k.t+Math.min(deltaTime,100)/1000*(2*Math.PI/10)*k.vel);
    if(k.t===kLimite){ kPausar(); kAtualizar(); }
    else kAtualizarLeituras();
  }
  const {s,ox,oy}=kCamera();
  const v=k.camadas;
  const p=kSelecionado();
  const solCor='#ffbd67';
  const guia='#929cad';
  const grade='#304051';
  background('#000000');
  if(v.eixos){
    const magnitude=10**Math.floor(Math.log10(38/s));
    const salto=Math.ceil(38/(s*magnitude))*magnitude*s;
    for(let x=((ox%salto)+salto)%salto;x<width;x+=salto) kLinha(x,0,x,height,grade);
    for(let y=((oy%salto)+salto)%salto;y<height;y+=salto) kLinha(0,y,width,y,grade);
    kLinha(ox,0,ox,height,guia);
    kLinha(0,oy,width,oy,guia);
  }
  push();
  translate(ox,oy);
  // Centro em (-c,0) e semieixos (a,b), equivalentes à equação polar do Desmos.
  for(const planeta of kPlanetas){
    if(!k.visiveis.has(planeta.id)) continue;
    stroke(planeta.cor);
    strokeWeight(planeta===p?2:1.2);
    noFill();
    ellipse(-planeta.c*s,0,2*planeta.a*s,2*planeta.b*s);
  }
  const ponto=kPosicao(p,k.t);
  if(k.visiveis.has(p.id)){
    if(v.raio){
      drawingContext.setLineDash([4,5]);
      kLinha(0,0,ponto.x*s,-ponto.y*s,guia);
      drawingContext.setLineDash([]);
    }
    if(v.apsides){
      kMarcador((p.a-p.c)*s,0,6,guia,'Periélio');
      kMarcador((-p.a-p.c)*s,0,6,guia,'Afélio');
    }
  }
  kMarcador(0,0,10,solCor,'Sol');
  for(const planeta of kPlanetas){
    if(!k.visiveis.has(planeta.id)) continue;
    const q=kPosicao(planeta,k.t);
    kMarcador(q.x*s,-q.y*s,planeta===p?10:7,planeta.cor,planeta.nome);
  }
  pop();
}

function kRange(id,label,min,max,step){
  return '<label class="stl-range" for="k-'+id+'"><span>'+label+'</span><output id="k-'+id+'Val"></output><input id="k-'+id+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'"></label>';
}
function kCheck(id,label){
  return '<label><input id="k-'+id+'" type="checkbox"> '+label+'</label>';
}
function kDimensoes(){
  const largura=Math.max(220,Math.floor(k.ui.tela.clientWidth));
  return [largura,Math.min(580,Math.max(315,Math.round(largura*.8)))];
}
function windowResized(){
  if(k.ui.tela) resizeCanvas(...kDimensoes());
}

function setup(){
  const fonte=[...document.scripts].find(s=>s.src && new URL(s.src).pathname.endsWith('/sketch.js'));
  document.title='A primeira lei de Kepler';
  const style = document.createElement('style');
  style.textContent = `
    :root{color-scheme:dark}
    body{margin:0;background:#0b1017;color:#f2f3ef;font:16px/1.55 system-ui,sans-serif}
    #k-app{--linha:#354657;--suave:#bac6d0;--azul:#a3d5ff;max-width:1350px;margin:auto;padding:32px clamp(13px,4vw,54px) 44px}
    #k-app *{box-sizing:border-box}
    #k-app header{margin:0 0 22px;padding:0 0 21px;border-bottom:1px solid var(--linha)}
    #k-app h1{font:500 clamp(2.65rem,6vw,5.2rem)/1.05 Georgia,serif;letter-spacing:-.045em;margin:0 0 11px}
    #k-app h2{font-size:1.22rem;margin:0 0 12px}
    #k-app p{color:var(--suave);margin:.6em 0}
    #k-app header p{margin:0}
    .stl-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(260px,322px);gap:16px;align-items:start}
    .stl-card{min-width:0;background:#131e2a;border:1px solid var(--linha);border-radius:13px;padding:15px}
    .stl-plot{padding:0;overflow:hidden}
    .stl-head,.stl-legend{display:flex;align-items:center;flex-wrap:wrap;gap:7px 13px;padding:10px 14px}
    .stl-head{justify-content:space-between}
    .stl-head h2{margin:0!important}
    .stl-head output{color:var(--azul);font-size:.87rem}
    .stl-legend{font-size:.86rem;color:var(--suave)}
    .stl-legend span::before{content:'';display:inline-block;width:.58em;height:.58em;border-radius:50%;margin-right:.45em;background:var(--cor)}
    #k-tela{line-height:0;background:#000;overflow:hidden}
    #k-tela canvas{display:block;cursor:grab;touch-action:none}
    #k-tela canvas:active{cursor:grabbing}
    .stl-controls{display:grid;gap:10px}
    .stl-controls h2{margin:0!important}
    #k-app label{font-size:.89rem}
    #k-app button,#k-app a,#k-app select,#k-app input[type=number]{font:inherit;font-size:.9rem;color:#f0f5f9;border:1px solid #536d84;background:#1a2b3c;border-radius:7px;padding:6px 9px;min-height:36px}
    #k-app button{cursor:pointer}
    #k-app button:hover,#k-app a:hover{background:#29425a}
    #k-app .stl-primary{font-weight:700;color:#0b1f31;background:#a3d5ff}
    #k-app .stl-primary:hover{background:#c7e7ff}
    #k-app select,#k-app input[type=number]{width:100%;margin-top:3px}
    #k-app :focus-visible{outline:2px solid #a3d5ff;outline-offset:3px}
    #k-app input{accent-color:#a3d5ff}
    #k-app a{text-decoration:none;display:inline-flex;align-items:center}
    #k-app summary{cursor:pointer;font-weight:650}
    #k-app details[open] summary{margin-bottom:8px}
    .stl-buttons{display:flex;align-items:center;flex-wrap:wrap;gap:7px}
    .stl-range{display:grid;grid-template-columns:1fr auto;gap:2px 8px}
    .stl-range input{grid-column:1/-1;width:100%;margin:3px 0}
    .stl-range output,#k-zoomVal{color:var(--azul);font-variant-numeric:tabular-nums}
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
    #k-app .orb-tempo{display:block;font-size:.85rem;color:var(--suave);margin-top:-7px}
    @media(max-width:810px){.stl-layout,.stl-abaixo{grid-template-columns:1fr}}
    @media(max-width:430px){.stl-read{grid-template-columns:1fr}.stl-read dd{text-align:left;margin-bottom:.3em}}
  `;
  document.head.append(style);
  const app=document.createElement('main');
  app.id='k-app';
  app.innerHTML=`
    <header><h1>A primeira lei de Kepler</h1>
      <p>Compare as órbitas de Mercúrio a Saturno, com o Sol no foco comum às seis elipses.</p>
    </header>
    <div class="stl-layout">
      <section class="stl-card stl-plot" aria-labelledby="k-plano">
        <div class="stl-head"><h2 id="k-plano">Plano orbital</h2></div>
        <div id="k-tela"></div>
        <div class="stl-legend"><span style="--cor:#ffbd67">Sol</span>
          ${kPlanetas.map(p=>'<span style="--cor:'+p.cor+'">'+p.nome+'</span>').join('')}
        </div>
      </section>
      <section class="stl-card stl-controls" aria-label="Controles da construção">
        <h2>Controles</h2>
        ${kRange('tempo','Parâmetro t₁',0,Math.ceil(kLimite*1000),1)}
        <output id="k-anos" class="orb-tempo"></output>
        <div class="stl-buttons">
          <button type="button" id="k-play" class="stl-primary">Reproduzir</button>
          <button type="button" id="k-zero">Ir para t₁ = 0</button>
        </div>
        ${kRange('vel','Velocidade da animação',kVelMin,kVelMax,kVelPasso)}
        <label for="k-planeta">Planeta em destaque<select id="k-planeta">
          ${kPlanetas.map(p=>'<option value="'+p.id+'">'+p.nome+'</option>').join('')}
        </select></label>
        <details><summary>Órbitas visíveis</summary><div class="stl-checks">
          ${kPlanetas.map(p=>kCheck(p.id,p.nome)).join('')}
        </div></details>
        <details open><summary>Camadas do plano</summary><div class="stl-checks">
          ${kCheck('raio','Segmento Sol–planeta')}
          ${kCheck('apsides','Periélio e afélio')}${kCheck('eixos','Eixos e grade')}
          ${kCheck('rotulos','Rótulos')}
        </div></details>
        <div class="stl-buttons">
          <button type="button" id="k-menos" aria-label="Reduzir zoom">−</button>
          <output id="k-zoomVal"></output>
          <button type="button" id="k-mais" aria-label="Ampliar zoom">+</button>
          <button type="button" id="k-janela">Janela Desmos</button>
        </div>
        <div class="stl-buttons">
          <button type="button" id="k-todas">Enquadrar todas</button>
          <button type="button" id="k-detalhe">Enquadrar planeta</button>
        </div>
        <div class="stl-buttons"><button type="button" id="k-png">Exportar PNG</button>
          <a id="k-download" download="sketch.js">Baixar sketch.js completo</a>
        </div>
        <div><button type="button" id="k-restaurar">Restaurar configuração</button></div>
      </section>
    </div>
    <div class="stl-abaixo">
      <section class="stl-card">
        <h2>Parâmetros das órbitas</h2>
        <table class="orb-dados" aria-label="Semieixos, excentricidade e período relativo">
          <thead><tr><th scope="col">Planeta</th><th scope="col">a (u)</th><th scope="col">b (u)</th><th scope="col">e</th><th scope="col">P (anos)</th></tr></thead>
          <tbody>${kPlanetas.map(p=>'<tr><th scope="row">'+p.nome+'</th><td>'+kNumero(p.a,4)+'</td><td>'+kNumero(p.b,4)+'</td><td>'+kNumero(p.e,5)+'</td><td>'+kNumero(p.P,4)+'</td></tr>').join('')}</tbody>
        </table>
        <p class="stl-note">O Desmos usa a = 10 para a Terra. As distâncias estão em unidades do gráfico. Os períodos são relativos ao da Terra.</p>
      </section>
      <section class="stl-card">
        <h2>Leituras do planeta em destaque</h2>
        <dl class="stl-read">
          <dt>Coordenadas (u)</dt><dd id="k-pos"></dd>
          <dt>Distância ao Sol em (0, 0)</dt><dd id="k-raioSol"></dd>
          <dt>Distância ao Sol no periélio</dt><dd id="k-peri"></dd>
          <dt>Distância ao Sol no afélio</dt><dd id="k-afe"></dd>
        </dl>
      </section>
    </div>
    <section class="stl-card stl-text" aria-labelledby="k-como">
      <h2 id="k-como">A elipse e a primeira lei de Kepler</h2>
      <p>A primeira lei descreve a órbita de cada planeta como uma elipse com o Sol em um dos focos. Neste modelo, as seis elipses compartilham o foco em (0, 0), onde está o Sol.</p>
      <div class="stl-formula">
        r(θ) = a(1 − e²)/(1 + e cos θ)<br>
        x = −c + a cos E, y = b sen E, com c = ae, b = √(a² − c²) e E = t₁/P
      </div>
      <p>O ângulo polar θ é medido a partir do foco comum. A anomalia excêntrica E é o parâmetro que situa o ponto na elipse. O Desmos faz E avançar uniformemente. Para excentricidade diferente de zero, isso gera taxas diferentes de varredura de área ao longo da órbita.</p>
      <h2>Experimente</h2>
      <ol>
        <li>Destaque Mercúrio e use <strong>Enquadrar planeta</strong>. Ative o segmento Sol–planeta e acompanhe como a distância ao Sol varia ao avançar t₁.</li>
        <li>Ative o periélio e o afélio. Compare a diferença entre a menor e a maior distância ao foco comum em Mercúrio e Vênus.</li>
        <li>Use <strong>Enquadrar todas</strong> para ver por inteiro a órbita de Saturno. Selecione planetas diferentes e observe que o segmento Sol–planeta sempre parte da origem.</li>
      </ol>
      <details><summary>Configuração do Desmos</summary>
        <p>O explorador abre pausado em t₁ = 4,647, com eixos e grade ocultos e o enquadramento do Desmos. O controle percorre de 0 a 4π. A velocidade de 1,00× corresponde a 10 segundos de animação por volta da Terra. <a href="https://www.desmos.com/calculator/04da247591" target="_blank" rel="noopener noreferrer">Abrir a construção original</a></p>
      </details>
    </section>`;
  document.body.append(app);
  for(const n of app.querySelectorAll('[id^="k-"]')) k.ui[n.id.slice(2)]=n;
  const cv=createCanvas(...kDimensoes());
  cv.parent(k.ui.tela);
  describe('Seis elipses com o Sol no foco comum, na origem. O painel de leituras informa a distância do planeta selecionado ao Sol.');
  kVincular(cv,fonte?.src??'sketch.js');
  kAtualizar();
  noLoop();
}

function kVincular(cv,fonte){
  const u=k.ui;
  u.download.href=fonte;
  u.play.onclick=()=>{
    if(k.ativo) kPausar();
    else{
      if(k.t===kLimite) k.t=0;
      k.ativo=true;
      loop();
    }
    kAtualizar();
  };
  u.zero.onclick=()=>kEditar(()=>{ k.t=0; });
  u.tempo.oninput=()=>kEditar(()=>{
    kPausar();
    k.t=Math.min(kLimite,Number(u.tempo.value)/1000);
  });
  u.vel.oninput=()=>kEditar(()=>{ k.vel=Number(u.vel.value); });
  u.planeta.onchange=()=>kEditar(()=>{
    k.selecionado=u.planeta.value;
    k.visiveis.add(k.selecionado);
    if(k.vista==='planeta') kEnquadrar('planeta');
  });
  for(const p of kPlanetas) u[p.id].onchange=()=>kEditar(()=>{
    if(u[p.id].checked) k.visiveis.add(p.id);
    else k.visiveis.delete(p.id);
  });
  for(const id of Object.keys(k.camadas)) u[id].onchange=()=>kEditar(()=>{ k.camadas[id]=u[id].checked; });
  const zoom=f=>kEditar(()=>{ k.zoom=Math.min(8,Math.max(.4,k.zoom*f)); });
  u.mais.onclick=()=>zoom(1.25);
  u.menos.onclick=()=>zoom(.8);
  u.janela.onclick=()=>kEditar(()=>kEnquadrar('desmos'));
  u.todas.onclick=()=>kEditar(()=>kEnquadrar('todas'));
  u.detalhe.onclick=()=>kEditar(()=>{
    k.visiveis.add(k.selecionado);
    kEnquadrar('planeta');
  });
  u.png.onclick=()=>saveCanvas(cv,'primeira-lei-kepler','png');
  u.restaurar.onclick=()=>kEditar(()=>{
    kPausar();
    Object.assign(k,{t:kTempoInicial,vel:1,selecionado:'terra',camadas:{...kCamadas},visiveis:new Set(kPlanetas.map(p=>p.id))});
    kEnquadrar('desmos');
  });
  const canvas=cv.elt;
  canvas.onpointerdown=e=>{
    if(k.drag||e.button!==0) return;
    canvas.setPointerCapture(e.pointerId);
    k.drag={id:e.pointerId,x:e.clientX-k.dx,y:e.clientY-k.dy};
  };
  canvas.onpointermove=e=>{
    if(k.drag?.id!==e.pointerId) return;
    k.dx=e.clientX-k.drag.x;
    k.dy=e.clientY-k.drag.y;
    redraw();
  };
  canvas.onlostpointercapture=e=>{ if(k.drag?.id===e.pointerId) k.drag=null; };
}
