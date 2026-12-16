// Órbita de Marte por triangulação. Use este arquivo como sketch.js no editor p5.js.
const trTau = 2*Math.PI;
const trPassos = 12;
const trPasso = .5236;
const trVel = { min:.05, max:1, passo:.05 };
const trSol = {x:0,y:0};
const trTerra = {p:15,e:.0167,omega:1.88};
const trMarte = {p:23,e:.0934};
const trCamadas = { terra:true, marte:false, circulo:true, terraC:false, alvo:true, segmentos:true, estimativa:true, rastro:true, guias:false, eixos:true, rotulos:true };
const tr = { instante:trPassos, visitadas:new Set(), progresso:0, vel:1, ativo:false, claro:false, camadas:{...trCamadas},
  vista:'geo', zoom:1, dx:0, dy:0, ui:{}, drag:null };

function trPolar(planeta,theta) {
  const r = planeta.p/(1-planeta.e*Math.cos(theta));
  return {x:r*Math.cos(theta),y:r*Math.sin(theta)};
}
const trSub = (A,B) => ({x:A.x-B.x,y:A.y-B.y});
const trCruz = (A,B) => A.x*B.y-A.y*B.x;
const trDist = (A,B) => Math.hypot(A.x-B.x,A.y-B.y);
function trDirecao(P,Q) {
  const d=trDist(P,Q);
  return {x:(Q.x-P.x)/d,y:(Q.y-P.y)/d};
}

function trIntersecao(B,C,u,v) {
  const det=trCruz(u,v);
  if(Math.abs(det)<1e-10) return {ponto:null,det};
  const base=trSub(C,B);
  const r=trCruz(base,v)/det;
  const s=trCruz(base,u)/det;
  if(r<0||s<0) return {ponto:null,det};
  return {ponto:{x:B.x+r*u.x,y:B.y+r*u.y},det};
}
function trObservacao(n) {
  const t=n===trPassos?trTau:n*trPasso;
  const B=trPolar(trTerra,(t-Math.PI/6)*trTerra.omega);
  const C=trPolar(trTerra,t*trTerra.omega);
  const M=trPolar(trMarte,t);
  // O GeoGebra fornece a posição de Marte. A reconstrução usa somente B, C e as direções.
  const u=trDirecao(B,M), v=trDirecao(C,M);
  const {ponto,det}=trIntersecao(B,C,u,v);
  const dot=u.x*v.x+u.y*v.y;
  return {B,C,M,ponto,t,u,v,angulo:Math.atan2(Math.abs(det),dot)};
}

const trAmostras=Array.from({length:trPassos+1},(_,n)=>trObservacao(n));
const trN=(n,d=3)=>(Math.abs(n)<.5*10**-d?0:n).toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
const trPar=P=>'('+trN(P.x,5)+'; '+trN(P.y,5)+')';
const trGraus=r=>trN(r*180/Math.PI,2)+'°';

function trDados() {
  const u=tr.ui;
  const o=trAmostras[tr.instante];
  u.tempo.value=tr.instante;
  u.tempoVal.textContent='Amostra '+tr.instante+' de '+trPassos;
  u.tempo.setAttribute('aria-valuetext',u.tempoVal.textContent);
  u.t.textContent=trN(o.t,6)+' rad';
  u.terraB.textContent=trPar(o.B);
  u.terraCpos.textContent=trPar(o.C);
  u.marteM.textContent=trPar(o.M);
  u.base.textContent=trN(trDist(o.B,o.C),5)+' u';
  u.bearingS.textContent=trGraus(Math.atan2(o.u.y,o.u.x));
  u.bearingM.textContent=trGraus(Math.atan2(o.v.y,o.v.x));
  u.cruzamento.textContent=trGraus(o.angulo);
  u.estimado.textContent=o.ponto?trPar(o.ponto):'Indeterminado';
  u.erro.textContent=o.ponto?trN(trDist(o.ponto,o.M),8)+' u':'—';
  u.aviso.textContent=o.ponto?'As duas semirretas determinam uma posição.':'As direções são colineares. A triangulação fica indeterminada.';
  u.anterior.disabled=tr.instante===0;
  u.proxima.disabled=tr.instante===trPassos;
}

function trAtualizar() {
  const u=tr.ui;
  u.vel.value=tr.vel;
  u.velVal.textContent=trN(tr.vel,2)+'×';
  u.vel.setAttribute('aria-valuetext',u.velVal.textContent);
  u.play.textContent=tr.ativo?'Pausar':'Reproduzir';
  u.play.setAttribute('aria-pressed',String(tr.ativo));
  u.fundo.value=tr.claro?'claro':'preto';
  u.zoomVal.textContent=Math.round(tr.zoom*100)+'%';
  for(const [id,v] of Object.entries(tr.camadas))u[id].checked=v;
  trDados();
}

function trEditar(fn){ fn();trAtualizar();redraw(); }
function trPausar(){ tr.ativo=false;noLoop(); }
function trEnquadrar(vista){Object.assign(tr,{vista,zoom:1,dx:0,dy:0});}
function trAvanca(dt) {
  tr.progresso+=dt;
  if(tr.progresso<1.2)return false;
  tr.progresso-=1.2;
  tr.visitadas.add(tr.instante);
  tr.instante++;
  return true;
}

function trCamera() {
  const s=11.687200103268292;
  const geo=tr.vista==='geo';
  const cx=geo?(1417/2-851.1189299023875)/s:0;
  const cy=geo?(485.3699862809209-863/2)/s:0;
  const w=geo?1417/s:62,h=geo?863/s:58;
  const z=Math.min(width/w,height/h)*tr.zoom;
  return {z,ox:width/2-cx*z+tr.dx,oy:height/2+cy*z+tr.dy};
}

function trElipse(p,z,c) {
  const a=p.p/(1-p.e*p.e),b=a*Math.sqrt(1-p.e*p.e);
  stroke(c);strokeWeight(1.25);noFill();
  ellipse(a*p.e*z,0,2*a*z,2*b*z);
}
function trMarca(P,z,d,cor,nome='',direcao=1) {
  const x=P.x*z,y=-P.y*z;
  noStroke();fill(cor);circle(x,y,d);
  if(nome&&tr.camadas.rotulos){
    textSize(13);textAlign(direcao===1?LEFT:RIGHT,nome.startsWith('Terra')?TOP:BOTTOM);
    text(nome,x+8*direcao,y+(nome.startsWith('Terra')?7:-7));
  }
}
function trLinha(A,B,z,c,grossura=1){
  stroke(c);strokeWeight(grossura);line(A.x*z,-A.y*z,B.x*z,-B.y*z);
}

function draw() {
  if(tr.ativo&&trAvanca(Math.min(deltaTime,100)/1000*tr.vel)){
    if(tr.instante>=trPassos){trPausar();trAtualizar();}
    else trDados();
  }
  const {z,ox,oy}=trCamera(),v=tr.camadas;
  const claro=tr.claro;
  const terra=claro?'#00735d':'#65eac7', marte=claro?'#af362c':'#ff8f7c', sol=claro?'#ac500e':'#ffbc70';
  const eixos=claro?'#8390a0':'#44536a', guia=claro?'#647080':'#778ca7';
  const rastro=claro?'#89b7af':'#2c5e59', estimativa=claro?'#63379e':'#d0afff';
  const o=trAmostras[tr.instante];
  background(claro?'#f8f6f0':'#000000');
  if(v.eixos){
    stroke(eixos);strokeWeight(1);line(0,oy,width,oy);line(ox,0,ox,height);
  }
  push();translate(ox,oy);
  if(v.terra)trElipse(trTerra,z,terra);
  if(v.marte)trElipse(trMarte,z,marte);
  if(v.circulo){
    stroke(guia);strokeWeight(1);noFill();
    drawingContext.setLineDash([5,4]);circle(0,0,2*trMarte.p*z);drawingContext.setLineDash([]);
  }
  if(v.guias){
    const xmin=-ox/z,xmax=(width-ox)/z,ymin=(oy-height)/z,ymax=oy/z;
    drawingContext.setLineDash([3,4]);
    for(const P of [o.B,o.C,o.M]){
      trLinha({x:xmin,y:P.y},{x:xmax,y:P.y},z,guia);
      trLinha({x:P.x,y:ymin},{x:P.x,y:ymax},z,guia);
    }
    trLinha({x:35,y:ymin},{x:35,y:ymax},z,guia);
    trLinha({x:xmin,y:35},{x:xmax,y:35},z,guia);
    drawingContext.setLineDash([]);
  }
  if(v.rastro){
    for(const i of tr.visitadas){
      if(i===tr.instante)continue;
      const p=trAmostras[i];
      if(v.segmentos){
        trLinha(trSol,p.B,z,rastro);trLinha(trSol,p.C,z,rastro);
        trLinha(p.B,p.M,z,rastro);trLinha(p.C,p.M,z,rastro);
        trLinha(trSol,p.M,z,rastro);
      }
      if(v.estimativa&&p.ponto)trMarca(p.ponto,z,6,estimativa);
    }
  }
  if(v.segmentos){
    trLinha(trSol,o.B,z,terra,1);
    trLinha(trSol,o.C,z,sol,1);
    trLinha(trSol,o.M,z,marte,1.2);
    trLinha(o.B,o.M,z,terra,1.6);
    trLinha(o.C,o.M,z,terra,1.6);
  }
  if(v.estimativa&&o.ponto){
    noFill();stroke(estimativa);strokeWeight(2);circle(o.ponto.x*z,-o.ponto.y*z,16);
  }
  trMarca(trSol,z,11,sol,'Sol');
  if(v.alvo)trMarca(o.M,z,10,marte,'Marte',-1);
  trMarca(o.B,z,8,terra,'Terra B');
  if(v.terraC)trMarca(o.C,z,8,terra,'Terra C');
  pop();
}
function trRange(id,nome,min,max,passo){
  return '<label class="stl-range" for="tr-'+id+'"><span id="tr-'+id+'Nome">'+nome+'</span><output id="tr-'+id+'Val"></output>'+
    '<input id="tr-'+id+'" type="range" min="'+min+'" max="'+max+'" step="'+passo+'"></label>';
}
function trCheck(id,nome){return '<label><input id="tr-'+id+'" type="checkbox"> '+nome+'</label>';}
function trDimensoes(){
  const w=Math.max(220,Math.floor(tr.ui.tela.clientWidth));
  return [w,Math.min(550,Math.max(330,Math.round(w*.67)))];
}
function windowResized(){ if(tr.ui.tela)resizeCanvas(...trDimensoes()); }

function setup(){
  document.title='Órbita de Marte por triangulação';
  const fonte=[...document.scripts].find(s=>s.src&&new URL(s.src).pathname.endsWith('/sketch.js'));
  const style = document.createElement('style');
  style.textContent = `
    :root{color-scheme:dark}
    body{margin:0;background:#0b1017;color:#f2f3ef;font:16px/1.55 system-ui,sans-serif}
    #tr-app{--linha:#354657;--suave:#bac6d0;--azul:#a3d5ff;max-width:1350px;margin:auto;padding:32px clamp(13px,4vw,54px) 44px}
    #tr-app *{box-sizing:border-box}
    #tr-app header{margin:0 0 22px;padding:0 0 21px;border-bottom:1px solid var(--linha)}
    #tr-app h1{font:500 clamp(2.65rem,6vw,5.2rem)/1.05 Georgia,serif;letter-spacing:-.045em;margin:0 0 11px}
    #tr-app h2{font-size:1.22rem;margin:0 0 12px}
    #tr-app p{color:var(--suave);margin:.6em 0}
    #tr-app header p{margin:0}
    .stl-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(260px,322px);gap:16px;align-items:start}
    .stl-card{min-width:0;background:#131e2a;border:1px solid var(--linha);border-radius:13px;padding:15px}
    .stl-plot{padding:0;overflow:hidden}
    .stl-head,.stl-legend{display:flex;align-items:center;flex-wrap:wrap;gap:7px 13px;padding:10px 14px}
    .stl-head{justify-content:space-between}
    .stl-head h2{margin:0!important}
    .stl-head output{color:var(--azul);font-size:.87rem}
    .stl-legend{font-size:.86rem;color:var(--suave)}
    .stl-legend span::before{content:'';display:inline-block;width:.58em;height:.58em;border-radius:50%;margin-right:.45em;background:var(--cor)}
    #tr-tela{line-height:0;background:#000;overflow:hidden}
    #tr-tela canvas{display:block;cursor:grab;touch-action:none}
    #tr-tela canvas:active{cursor:grabbing}
    .stl-controls{display:grid;gap:10px}
    .stl-controls h2{margin:0!important}
    #tr-app label{font-size:.89rem}
    #tr-app button,#tr-app a,#tr-app select,#tr-app input[type=number]{font:inherit;font-size:.9rem;color:#f0f5f9;border:1px solid #536d84;background:#1a2b3c;border-radius:7px;padding:6px 9px;min-height:36px}
    #tr-app button{cursor:pointer}
    #tr-app button:hover,#tr-app a:hover{background:#29425a}
    #tr-app .stl-primary{font-weight:700;color:#0b1f31;background:#a3d5ff}
    #tr-app .stl-primary:hover{background:#c7e7ff}
    #tr-app select,#tr-app input[type=number]{width:100%;margin-top:3px}
    #tr-app :focus-visible{outline:2px solid #a3d5ff;outline-offset:3px}
    #tr-app input{accent-color:#a3d5ff}
    #tr-app a{text-decoration:none;display:inline-flex;align-items:center}
    #tr-app summary{cursor:pointer;font-weight:650}
    #tr-app details[open] summary{margin-bottom:8px}
    .stl-buttons{display:flex;align-items:center;flex-wrap:wrap;gap:7px}
    .stl-range{display:grid;grid-template-columns:1fr auto;gap:2px 8px}
    .stl-range input{grid-column:1/-1;width:100%;margin:3px 0}
    .stl-range output,#tr-zoomVal{color:var(--azul);font-variant-numeric:tabular-nums}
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
    #tr-app .orb-tempo{display:block;font-size:.85rem;color:var(--suave);margin-top:-7px}
    @media(max-width:810px){.stl-layout,.stl-abaixo{grid-template-columns:1fr}}
    @media(max-width:430px){.stl-read{grid-template-columns:1fr}.stl-read dd{text-align:left;margin-bottom:.3em}}
  `;
  document.head.append(style);
  const app=document.createElement('main');
  app.id='tr-app';
  app.innerHTML=`
  <header><h1>Órbita de Marte por triangulação</h1>
    <p>Cruze duas linhas de visada a partir da órbita terrestre para localizar Marte e reconstruir sua trajetória.</p>
  </header>
  <div class="stl-layout">
    <section class="stl-card stl-plot" aria-labelledby="tr-plano">
      <div class="stl-head"><h2 id="tr-plano">Plano orbital</h2></div><div id="tr-tela"></div>
      <div class="stl-legend"><span style="--cor:#ffbc70">Sol</span><span style="--cor:#65eac7">Terra</span>
        <span style="--cor:#ff8f7c">Marte</span><span style="--cor:#d0afff">Marte reconstruído</span></div>
    </section>
    <section class="stl-card stl-controls" aria-label="Controles do explorador">
      <h2>Controles</h2>
      ${trRange('tempo','Amostra orbital',0,trPassos,1)}
      <div class="stl-buttons"><button id="tr-anterior" type="button">Anterior</button><button id="tr-proxima" type="button">Próxima</button></div>
      <div class="stl-buttons"><button id="tr-play" type="button" class="stl-primary">Reproduzir</button><button id="tr-zero" type="button">Ir para zero</button></div>
      ${trRange('vel','Velocidade da animação',trVel.min,trVel.max,trVel.passo)}
      <details open><summary>Camadas do plano</summary><div class="stl-checks">
        ${trCheck('terra','Órbita da Terra')}${trCheck('marte','Órbita elíptica de Marte')}
        ${trCheck('terraC','Marcador Terra C')}${trCheck('alvo','Marcador Marte do modelo')}
        ${trCheck('segmentos','Segmentos de triangulação')}${trCheck('estimativa','Marte reconstruído')}
        ${trCheck('rastro','Rastros e amostras anteriores')}${trCheck('circulo','Círculo de raio 23')}
        ${trCheck('guias','Projeções e guias cartesianas')}${trCheck('eixos','Eixos')}
        ${trCheck('rotulos','Rótulos')}
      </div></details>
      <label for="tr-fundo">Fundo do plano<select id="tr-fundo"><option value="preto">Fundo preto</option><option value="claro">Janela clara</option></select></label>
      <div class="stl-buttons"><button id="tr-menos" type="button" aria-label="Reduzir zoom">−</button><output id="tr-zoomVal"></output>
        <button id="tr-mais" type="button" aria-label="Ampliar zoom">+</button><button id="tr-enquadrar" type="button">Enquadrar órbitas</button></div>
      <div class="stl-buttons"><button id="tr-png" type="button">Exportar PNG</button><a id="tr-download" download="sketch.js">Baixar sketch.js completo</a></div>
      <div><button id="tr-restaurar" type="button">Restaurar configuração</button></div>
    </section>
  </div>
  <div class="stl-abaixo">
    <section class="stl-card"><h2>Parâmetros e posições</h2>
      <dl class="stl-read"><dt>Parâmetro t₁</dt><dd id="tr-t"></dd>
        <dt>Terra B (u)</dt><dd id="tr-terraB"></dd><dt>Terra C (u)</dt><dd id="tr-terraCpos"></dd>
        <dt>Marte no modelo (u)</dt><dd id="tr-marteM"></dd>
        <dt>Comprimento da base B–C</dt><dd id="tr-base"></dd>
      </dl>
      <p class="stl-note">A Terra usa r₀ = 15, e = 0,0167 e ângulo 1,88t₁. Marte usa r₀ = 23, e = 0,0934 e ângulo t₁. O ponto B usa a mesma órbita da Terra, com defasagem de π/6 em t₁.</p>
    </section>
    <section class="stl-card"><h2>Triangulação</h2>
      <dl class="stl-read">
        <dt>Direção B–Marte</dt><dd id="tr-bearingS"></dd><dt>Direção C–Marte</dt><dd id="tr-bearingM"></dd>
        <dt>Ângulo entre as direções</dt><dd id="tr-cruzamento"></dd>
        <dt>Marte reconstruído (u)</dt><dd id="tr-estimado"></dd>
        <dt>Diferença para Marte do modelo</dt><dd id="tr-erro"></dd>
      </dl><p id="tr-aviso" class="stl-note"></p>
    </section>
  </div>
  <section class="stl-card stl-text" aria-labelledby="tr-como">
    <h2 id="tr-como">Como a triangulação funciona</h2>
    <p>O arquivo define duas posições na órbita da Terra. O ponto C usa o ângulo 1,88t₁ e o ponto B usa 1,88(t₁ − π/6). As duas visadas convergem para o mesmo ponto A na órbita de Marte.</p>
    <div class="stl-formula">r(θ) = r₀/(1 − e cos θ)<br>θ de Marte = t₁ · defasagem angular entre B e C = 1,88π/6</div>
    <p>Em cada amostra, a construção fornece as coordenadas de B e C e permite gerar duas direções de visada. O explorador usa a interseção dessas semirretas para obter Marte e compara o resultado com o ponto A do GeoGebra. As direções são simuladas a partir do próprio modelo. Quando as direções se alinham, a interseção pode ficar indeterminada.</p>
    <h2>Experimente</h2><ol>
      <li>Ative o marcador Terra C. Compare a base B–C e as duas visadas em amostras diferentes.</li>
      <li>Oculte o marcador de Marte do modelo, volte ao início e reproduza. Siga os pontos reconstruídos e compare com o círculo de raio 23.</li>
      <li>Ative a órbita elíptica de Marte e compare-a com os pontos acumulados e com o círculo.</li>
    </ol>
    <details><summary>Configuração do GeoGebra</summary>
      <p>O arquivo abre pausado em t₁ = 2π. O controle percorre de 0 a 2π com passo salvo de 0,5236. A última amostra usa 2π exato. O círculo de referência já está visível no arquivo. O ponto C e a elipse de Marte podem ser exibidos nas camadas. Em 1,00×, a animação avança uma amostra a cada 1,2 segundo.</p>
    </details>
  </section>`;
  document.body.append(app);
  for(const e of app.querySelectorAll('[id^="tr-"]'))tr.ui[e.id.slice(3)]=e;
  const cv=createCanvas(...trDimensoes());
  cv.parent(tr.ui.tela);
  describe('Duas posições da Terra e suas linhas de visada para reconstruir Marte. As coordenadas, direções e estimativas são apresentadas no painel de leituras.');
  trVincular(cv,fonte?.src??'sketch.js');
  trAtualizar();
  noLoop();
}
function trVincular(cv,fonte){
  const u=tr.ui;
  u.download.href=fonte;
  function posicionar(n){
    trPausar();
    tr.visitadas.add(tr.instante);
    tr.instante=Math.max(0,Math.min(trPassos,n));
    tr.progresso=0;
  }
  u.tempo.oninput=()=>trEditar(()=>posicionar(Number(u.tempo.value)));
  u.anterior.onclick=()=>trEditar(()=>posicionar(tr.instante-1));
  u.proxima.onclick=()=>trEditar(()=>posicionar(tr.instante+1));
  u.zero.onclick=()=>trEditar(()=>{posicionar(0);tr.visitadas.clear();});
  u.vel.oninput=()=>trEditar(()=>{ tr.vel=Number(u.vel.value); });
  u.play.onclick=()=>{
    if(tr.ativo)trPausar();
    else{
      if(tr.instante===trPassos){posicionar(0);tr.visitadas.clear();}
      tr.ativo=true;
      loop();
    }
    trAtualizar();
  };
  for(const id of Object.keys(tr.camadas))u[id].onchange=()=>trEditar(()=>{tr.camadas[id]=u[id].checked;});
  u.fundo.onchange=()=>trEditar(()=>{ tr.claro=u.fundo.value==='claro'; });
  const zoom=f=>trEditar(()=>{tr.zoom=Math.min(8,Math.max(.4,tr.zoom*f));});
  u.mais.onclick=()=>zoom(1.25);
  u.menos.onclick=()=>zoom(.8);
  u.enquadrar.onclick=()=>trEditar(()=>trEnquadrar('orbitas'));
  u.png.onclick=()=>saveCanvas(cv,'orbita-marte-triangulacao', 'png');
  u.restaurar.onclick=()=>trEditar(()=>{
    posicionar(trPassos);
    tr.visitadas.clear();
    Object.assign(tr,{vel:1,claro:false,camadas:{...trCamadas}});
    trEnquadrar('geo');
  });
  const canvas=cv.elt;
  canvas.onpointerdown=e=>{
    if(tr.drag||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    tr.drag={id:e.pointerId,x:e.clientX-tr.dx,y:e.clientY-tr.dy};
  };
  canvas.onpointermove=e=>{
    if(tr.drag?.id!==e.pointerId)return;
    tr.dx=e.clientX-tr.drag.x;tr.dy=e.clientY-tr.drag.y;
    redraw();
  };
  canvas.onlostpointercapture=e=>{if(tr.drag?.id===e.pointerId)tr.drag=null;};
}
