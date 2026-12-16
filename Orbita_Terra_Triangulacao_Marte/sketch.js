// Órbita da Terra por triangulação. Use este arquivo como sketch.js no editor p5.js.
const trTau = 2*Math.PI;
const trVoltas = 15;
const trVel = { min:.05, max:1, passo:.05 };
const trSol = {x:0,y:0};
const trTerra = {p:15,e:.0167,omega:1.88};
const trMarte = {p:23,e:.0934};
const trCamadas = { terra:true, marte:false, circulo:false, segmentos:true, estimativa:true, rastro:true, guias:false, eixos:true, rotulos:true };
const tr = { instante:0, progresso:0, vel:1, ativo:false, claro:false, camadas:{...trCamadas},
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

function trIntersecao(S,M,u,v) {
  const det=trCruz(u,v);
  if(Math.abs(det)<1e-10) return {ponto:null,det};
  const base=trSub(M,S);
  const r=trCruz(base,v)/det;
  const s=trCruz(base,u)/det;
  if(r<0||s<0) return {ponto:null,det};
  return {ponto:{x:S.x+r*u.x,y:S.y+r*u.y},det};
}
const trMarteFixo=trPolar(trMarte,0);
function trObservacao(n) {
  const t=n*trTau;
  const T=trPolar(trTerra,t*trTerra.omega);
  const M=trMarteFixo;
  const u=trDirecao(trSol,T), v=trDirecao(M,T);
  const {ponto,det}=trIntersecao(trSol,M,u,v);
  const dot=u.x*v.x+u.y*v.y;
  return {T,M,ponto,det,t,u,v,angulo:Math.atan2(Math.abs(det),dot)};
}

const trFixas=Array.from({length:trVoltas+1},(_,n)=>trObservacao(n));
const trN=(n,d=3)=>(Math.abs(n)<.5*10**-d?0:n).toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
const trPar=P=>'('+trN(P.x,5)+'; '+trN(P.y,5)+')';
const trGraus=r=>trN(r*180/Math.PI,2)+'°';

function trDados() {
  const u=tr.ui;
  const o=trFixas[tr.instante];
  u.tempo.value=tr.instante;
  u.tempoVal.textContent='Amostra '+tr.instante+' de '+trVoltas;
  u.tempo.setAttribute('aria-valuetext',u.tempoVal.textContent);
  u.t.textContent=trN(o.t,6)+' rad';
  u.anos.textContent=trN(1.88*tr.instante,3)+' anos do modelo';
  u.marteM.textContent=trPar(o.M);
  u.terraM.textContent=trPar(o.T);
  u.base.textContent=trN(trDist(trSol,o.M),5)+' u';
  u.bearingS.textContent=trGraus(Math.atan2(o.u.y,o.u.x));
  u.bearingM.textContent=trGraus(Math.atan2(o.v.y,o.v.x));
  u.cruzamento.textContent=trGraus(o.angulo);
  u.estimado.textContent=o.ponto?trPar(o.ponto):'Indeterminado';
  u.erro.textContent=o.ponto?trN(trDist(o.ponto,o.T),8)+' u':'—';
  u.aviso.textContent=o.ponto?'As duas semirretas determinam uma posição.':'As direções são colineares. A triangulação fica indeterminada.';
  u.anterior.disabled=tr.instante===0;
  u.proxima.disabled=tr.instante===trVoltas;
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
  tr.instante++;
  return true;
}

function trCamera() {
  const s=13.377208149464863;
  const geo=tr.vista==='geo';
  const cx=geo?(1404/2-809.8767720872316)/s:0;
  const cy=geo?(463.4448370013442-863/2)/s:0;
  const w=geo?1404/s:62,h=geo?863/s:58;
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
    textSize(13);textAlign(direcao===1?LEFT:RIGHT,nome==='Terra'?TOP:BOTTOM);
    text(nome,x+8*direcao,y+(nome==='Terra'?7:-7));
  }
}
function trLinha(A,B,z,c,grossura=1){
  stroke(c);strokeWeight(grossura);line(A.x*z,-A.y*z,B.x*z,-B.y*z);
}

function draw() {
  if(tr.ativo&&trAvanca(Math.min(deltaTime,100)/1000*tr.vel)){
    if(tr.instante>=trVoltas){trPausar();trAtualizar();}
    else trDados();
  }
  const {z,ox,oy}=trCamera(),v=tr.camadas;
  const claro=tr.claro;
  const terra=claro?'#00735d':'#65eac7', marte=claro?'#af362c':'#ff8f7c', sol=claro?'#ac500e':'#ffbc70';
  const eixos=claro?'#8390a0':'#44536a', guia=claro?'#647080':'#778ca7';
  const rastro=claro?'#89b7af':'#2c5e59', estimativa=claro?'#63379e':'#d0afff';
  const o=trFixas[tr.instante];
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
    for(const P of [o.T,o.M]){
      trLinha({x:xmin,y:P.y},{x:xmax,y:P.y},z,guia);
      trLinha({x:P.x,y:ymin},{x:P.x,y:ymax},z,guia);
    }
    trLinha({x:35,y:ymin},{x:35,y:ymax},z,guia);
    trLinha({x:xmin,y:35},{x:xmax,y:35},z,guia);
    drawingContext.setLineDash([]);
  }
  if(v.rastro){
    for(const p of trFixas.slice(0,tr.instante)){
      if(v.segmentos){trLinha(trSol,p.T,z,rastro);trLinha(p.M,p.T,z,rastro);}
      if(v.estimativa&&p.ponto)trMarca(p.ponto,z,7,estimativa);
      else trMarca(p.T,z,5,rastro);
    }
  }
  if(v.segmentos){
    trLinha(trSol,o.M,z,marte,1.2);
    trLinha(trSol,o.T,z,sol,1.4);
    trLinha(o.M,o.T,z,terra,1.4);
  }
  if(v.estimativa&&o.ponto){
    noFill();stroke(estimativa);strokeWeight(2);circle(o.ponto.x*z,-o.ponto.y*z,16);
  }
  trMarca(trSol,z,11,sol,'Sol');
  trMarca(o.M,z,10,marte,'Marte fixo',-1);
  trMarca(o.T,z,8,terra,'Terra');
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
  document.title='Órbita da Terra por triangulação';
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
  <header><h1>Órbita da Terra por triangulação</h1>
    <p>Use o retorno de Marte à mesma posição para reconstruir pontos da órbita da Terra.</p>
  </header>
  <div class="stl-layout">
    <section class="stl-card stl-plot" aria-labelledby="tr-plano">
      <div class="stl-head"><h2 id="tr-plano">Plano orbital</h2></div><div id="tr-tela"></div>
      <div class="stl-legend"><span style="--cor:#ffbc70">Sol</span><span style="--cor:#65eac7">Terra no modelo</span>
        <span style="--cor:#ff8f7c">Marte</span><span style="--cor:#d0afff">Interseção reconstruída</span></div>
    </section>
    <section class="stl-card stl-controls" aria-label="Controles do explorador">
      <h2>Controles</h2>
      ${trRange('tempo','Amostra por volta de Marte',0,trVoltas,1)}
      <div class="stl-buttons"><button id="tr-anterior" type="button">Anterior</button><button id="tr-proxima" type="button">Próxima</button></div>
      <div class="stl-buttons"><button id="tr-play" type="button" class="stl-primary">Reproduzir</button><button id="tr-zero" type="button">Ir para zero</button></div>
      ${trRange('vel','Velocidade da animação',trVel.min,trVel.max,trVel.passo)}
      <details open><summary>Camadas do plano</summary><div class="stl-checks">
        ${trCheck('terra','Órbita da Terra')}${trCheck('marte','Órbita de Marte')}
        ${trCheck('segmentos','Segmentos de triangulação')}${trCheck('estimativa','Interseção reconstruída')}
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
      <dl class="stl-read"><dt>Parâmetro t₁</dt><dd id="tr-t"></dd><dt>Tempo equivalente</dt><dd id="tr-anos"></dd>
        <dt>Marte no modelo (u)</dt><dd id="tr-marteM"></dd><dt>Terra no modelo (u)</dt><dd id="tr-terraM"></dd>
        <dt>Comprimento da base Sol–Marte</dt><dd id="tr-base"></dd>
      </dl>
      <p class="stl-note">A Terra usa r₀ = 15, e = 0,0167 e ângulo 1,88t₁. A posição fixa de Marte é calculada com r₀ = 23, e = 0,0934 e ângulo zero.</p>
    </section>
    <section class="stl-card"><h2>Triangulação</h2>
      <dl class="stl-read">
        <dt>Direção Sol–Terra</dt><dd id="tr-bearingS"></dd><dt>Direção Marte–Terra</dt><dd id="tr-bearingM"></dd>
        <dt>Ângulo entre as direções</dt><dd id="tr-cruzamento"></dd>
        <dt>Terra reconstruída (u)</dt><dd id="tr-estimado"></dd>
        <dt>Diferença para a Terra do modelo</dt><dd id="tr-erro"></dd>
      </dl><p id="tr-aviso" class="stl-note"></p>
    </section>
  </div>
  <section class="stl-card stl-text" aria-labelledby="tr-como">
    <h2 id="tr-como">Como a triangulação funciona</h2>
    <p>Quando Marte completa uma volta, ele retorna à mesma posição do modelo. Nesse intervalo, a Terra percorre 1,88 voltas. A base Sol–Marte serve de referência para localizar a Terra em várias observações.</p>
    <div class="stl-formula">r(θ) = r₀/(1 − e cos θ)<br>t₁ = 2πn nas amostras, com n de 0 a 15</div>
    <p>O explorador gera as direções a partir das posições simuladas e inverte o sentido das visadas Terra–Sol e Terra–Marte. As semirretas partem então do Sol e de Marte e se cruzam na Terra. A base tem comprimento conhecido no modelo, o que fixa a escala da reconstrução.</p>
    <p>Na amostra inicial, Sol, Terra e Marte estão alinhados. As duas semirretas se sobrepõem ao longo da base e a triangulação deixa de determinar um ponto único.</p>
    <h2>Experimente</h2><ol>
      <li>Avance para a amostra 1 e compare a posição reconstruída com a posição calculada pela órbita.</li>
      <li>Oculte a órbita da Terra. Reproduza a sequência e tente reconhecer a elipse pelos pontos reconstruídos.</li>
      <li>Avance uma amostra por vez e compare as direções Sol–Terra e Marte–Terra. A posição de Marte e o comprimento da base Sol–Marte são os mesmos em todas as amostras.</li>
    </ol>
    <details><summary>Configuração do GeoGebra</summary>
      <p>A construção original abre pausada em t₁ = 0 e vai até 30π. O passo salvo, 6,28319, aproxima 2π. O explorador usa 2π exato entre amostras para manter Marte na mesma posição. O enquadramento inicial usa os limites do arquivo.</p>
      <p>O método histórico aproveita observações de Marte separadas por um período marciano. <a href="https://faculty.uca.edu/saustin/3110/mars.pdf" target="_blank" rel="noopener noreferrer">Triangulação da órbita da Terra</a></p>
    </details>
  </section>`;
  document.body.append(app);
  for(const e of app.querySelectorAll('[id^="tr-"]'))tr.ui[e.id.slice(3)]=e;
  const cv=createCanvas(...trDimensoes());
  cv.parent(tr.ui.tela);
  describe('Órbitas da Terra e de Marte e triângulo de visadas. As coordenadas, direções e estimativas são apresentadas no painel de leituras.');
  trVincular(cv,fonte?.src??'sketch.js');
  trAtualizar();
  noLoop();
}
function trVincular(cv,fonte){
  const u=tr.ui;
  u.download.href=fonte;
  function posicionar(n){
    trPausar();
    tr.instante=Math.max(0,Math.min(trVoltas,n));
    tr.progresso=0;
  }
  u.tempo.oninput=()=>trEditar(()=>posicionar(Number(u.tempo.value)));
  u.anterior.onclick=()=>trEditar(()=>posicionar(tr.instante-1));
  u.proxima.onclick=()=>trEditar(()=>posicionar(tr.instante+1));
  u.zero.onclick=()=>trEditar(()=>posicionar(0));
  u.vel.oninput=()=>trEditar(()=>{ tr.vel=Number(u.vel.value); });
  u.play.onclick=()=>{
    if(tr.ativo)trPausar();
    else{
      if(tr.instante===trVoltas)posicionar(0);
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
  u.png.onclick=()=>saveCanvas(cv,'orbita-terra-triangulacao', 'png');
  u.restaurar.onclick=()=>trEditar(()=>{
    posicionar(0);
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
