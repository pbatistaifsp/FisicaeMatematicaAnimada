// Elipse — Excentricidade. Use este arquivo como sketch.js no editor p5.js.
const exTau = 2*Math.PI;
const exTMax = 10*Math.PI;
const exVel = { min:.05,max:1,passo:.05 };
const exOrigem = { e:.70,p:5,a:5/(1-.70**2),t:21.64 };
const exRefs = [
  {e:.1,fase:0,nome:'A',cor:'#fb7676',claro:'#9e2929'},
  {e:.2,fase:.1,nome:'B',cor:'#47dfba',claro:'#007665'},
  {e:.4,fase:.2,nome:'C',cor:'#75c8ff',claro:'#216999'},
  {e:.6,fase:-.1,nome:'D',cor:'#ff9c72',claro:'#a34b24'},
  {e:.7,fase:.3,nome:'E',cor:'#db94ff',claro:'#7b379b'},
  {e:.8,fase:-.2,nome:'F',cor:'#a5eac6',claro:'#287450'},
  {e:.85,cor:'#ffdfaa',claro:'#855d16'},
  {e:.875,cor:'#d8e996',claro:'#5b6f1d'},
  {e:.9,fase:-.3,nome:'G',cor:'#f693ad',claro:'#a03056'}
];
const exCamadas = { pontos:false,focos:false,raio:false,eixos:false,rotulos:true };
const ex = { ...exOrigem, manter:'p', vel:1, ativo:false, animar:'t', sentido:1, claro:false, vista:'geo',
  camadas:{...exCamadas}, visiveis:new Set(exRefs.filter(p=>p.e!==.9).map(p=>p.e)), zoom:1, dx:0, dy:0, drag:null, ui:{} };

function exModelo(e, estado=ex) {
  const k=1-e*e;
  const a=estado.manter==='a'?estado.a:estado.p/k;
  return { e,a,b:a*Math.sqrt(k),c:a*e,p:a*k };
}
function exPolar(m,t){
  const r=m.p/(1-m.e*Math.cos(t));
  return {x:r*Math.cos(t),y:r*Math.sin(t),r};
}
const exFmt=(n,d=3)=> (Math.abs(n)<.5*10**-d?0:n).toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});

function exDados(){
  const u=ex.ui,m=exModelo(ex.e),q=exPolar(m,ex.t);
  u.e.value=ex.e;
  u.eVal.textContent=exFmt(ex.e,2);
  u.t.value=ex.t===exTMax?u.t.max:Math.round(ex.t*100);
  u.tVal.textContent=exFmt(ex.t,2)+' rad';
  u.t.setAttribute('aria-valuetext',u.tVal.textContent);
  u.semi.textContent=exFmt(m.a)+' u · '+exFmt(m.b)+' u';
  u.ecc.textContent=exFmt(m.c/m.a,5);
  u.prop.textContent=exFmt(m.b/m.a,5);
  u.raios.textContent=exFmt(m.a-m.c)+' u · '+exFmt(m.a+m.c)+' u';
  u.pos.textContent='('+exFmt(q.x)+'; '+exFmt(q.y)+')';
  u.r.textContent=exFmt(q.r)+' u';
  u.pAtual.textContent=exFmt(m.p)+' u';
  u.focal.textContent=exFmt(2*m.c)+' u';
}
function exAtualizar(){
  const u=ex.ui;
  u.manter.value=ex.manter;
  u.p.disabled=ex.manter==='a';
  u.a.disabled=ex.manter==='p';
  u.p.value=ex.p;
  u.a.value=ex.a;
  u.pVal.textContent=exFmt(ex.p,2)+' u';
  u.animar.value=ex.animar;
  u.vel.value=ex.vel;
  u.velVal.textContent=exFmt(ex.vel,2)+'×';
  u.vel.setAttribute('aria-valuetext',u.velVal.textContent);
  u.play.textContent=ex.ativo?'Pausar':'Reproduzir';
  u.play.setAttribute('aria-pressed',String(ex.ativo));
  u.fundo.value=ex.claro?'claro':'preto';
  u.zoomVal.textContent=Math.round(100*ex.zoom)+'%';
  for(const [id,v] of Object.entries(ex.camadas))u[id].checked=v;
  for(const [i,p] of exRefs.entries())u['ref'+i].checked=ex.visiveis.has(p.e);
  exDados();
}
function exEditar(fn){ fn(); exAtualizar(); redraw(); }
function exPausar(){ ex.ativo=false; noLoop(); }
function exVista(vista){ Object.assign(ex,{vista,zoom:1,dx:0,dy:0}); }
function exCamera(m){
  const s=25.295832270007377;
  let cx=(1359/2-277.586671191934)/s,cy=(409.0587503360821-863/2)/s,w=1359/s,h=863/s;
  if(ex.vista==='elipse'){cx=m.c;cy=0;w=2.28*m.a;h=2.35*m.b;}
  if(ex.vista==='familia'){
    const ms=[m,...exRefs.filter(p=>ex.visiveis.has(p.e)).map(p=>exModelo(p.e))];
    const lo=Math.min(...ms.map(q=>q.c-q.a)),hi=Math.max(...ms.map(q=>q.c+q.a));
    cx=(lo+hi)/2;cy=0;w=(hi-lo)*1.13;h=2.22*Math.max(...ms.map(q=>q.b));
  }
  const z=Math.min(width/w,height/h)*ex.zoom;
  return {z,ox:width/2-cx*z+ex.dx,oy:height/2+cy*z+ex.dy};
}
function exElipse(m,z,cor,grossura){
  noFill();stroke(cor);strokeWeight(grossura);
  ellipse(m.c*z,0,2*m.a*z,2*m.b*z);
}
function exMarca(x,y,cor,nome,d=7){
  fill(cor);noStroke();circle(x,y,d);
  if(ex.camadas.rotulos&&nome){
    textSize(12);textAlign(LEFT,BOTTOM);text(nome,x+7,y-5);
  }
}
function draw(){
  if(ex.ativo){
    const dt=Math.min(100,deltaTime)/1000*ex.vel;
    if(ex.animar==='t') ex.t=(ex.t+exTMax/28*dt)%exTMax;
    else{
      ex.e+=ex.sentido*.98/12*dt;
      if(ex.e>.98){ex.e=1.96-ex.e;ex.sentido=-1;}
      if(ex.e<0){ex.e=-ex.e;ex.sentido=1;}
    }
    exDados();
  }
  const v=ex.camadas,m=exModelo(ex.e),{z,ox,oy}=exCamera(m);
  const live=ex.claro?'#4538a2':'#a79dff', guia=ex.claro?'#5a6574':'#8da2bd';
  const foco=ex.claro?'#9c4900':'#ffbc71';
  background(ex.claro?'#f8f6ef':'#000000');
  if(v.eixos){
    const step=z*10**Math.ceil(Math.log10(32/z));
    stroke(ex.claro?'#dedfe5':'#233245');strokeWeight(1);
    for(let x=((ox%step)+step)%step;x<width;x+=step)line(x,0,x,height);
    for(let y=((oy%step)+step)%step;y<height;y+=step)line(0,y,width,y);
    stroke(guia);line(ox,0,ox,height);line(0,oy,width,oy);
  }
  push();translate(ox,oy);
  for(const p of exRefs){
    if(!ex.visiveis.has(p.e))continue;
    const cor=ex.claro?p.claro:p.cor;
    const ref=exModelo(p.e);
    exElipse(ref,z,cor,1.3);
    if(v.rotulos&&Math.abs(p.e-ex.e)>.002){
      const pos=exPolar(ref,.17);
      if(ox+pos.x*z<width-46){
        noStroke();fill(cor);textSize(11);textAlign(LEFT,BOTTOM);
        text(exFmt(p.e,p.e===.875?3:2),pos.x*z+3,-pos.y*z-3);
      }
    }
    if(v.pontos&&p.nome){
      const q=exPolar(ref,ex.t+p.fase);
      exMarca(q.x*z,-q.y*z,cor,p.nome);
    }
  }
  exElipse(m,z,live,2.5);
  const q=exPolar(m,ex.t);
  if(v.raio){stroke(live);strokeWeight(1.5);line(0,0,q.x*z,-q.y*z);}
  if(v.focos){
    exMarca(0,0,foco,m.c===0?'F₁ = F₂':'F₁',8);
    if(m.c>0){
      exMarca(m.c*z,0,guia,'Centro',5);
      exMarca(2*m.c*z,0,foco,'F₂',8);
    }
  }
  if(v.pontos||v.raio)exMarca(q.x*z,-q.y*z,live,'P',9);
  pop();
}
function exRange(id,nome,min,max,passo){
  return '<label class="stl-range" for="ex-'+id+'"><span>'+nome+'</span><output id="ex-'+id+'Val"></output>'+
    '<input id="ex-'+id+'" type="range" min="'+min+'" max="'+max+'" step="'+passo+'"></label>';
}
function exCheck(id,nome){return '<label><input id="ex-'+id+'" type="checkbox"> '+nome+'</label>';}
function exDimensoes(){
  const tela=ex.ui.tela;
  return [Math.max(1,tela.clientWidth),Math.max(1,tela.clientHeight)];
}
function exAjustarQuadro(){
  // O quadro completo inclui a borda, o título e a legenda.
  const alvo=ex.ui.controles.getBoundingClientRect().height*.9;
  ex.ui.quadro.style.height=alvo+'px';
}
function exAjustarCanvas(){
  const [w,h]=exDimensoes();
  if(w!==width || h!==height)resizeCanvas(w,h);
}

function setup(){
  document.title='Elipse — Excentricidade';
  const fonte=[...document.scripts].find(s=>s.src&&new URL(s.src).pathname.endsWith('/sketch.js'));
  const style = document.createElement('style');
  style.textContent = `
    :root{color-scheme:dark}
    body{margin:0;background:#0b1017;color:#f2f3ef;font:16px/1.55 system-ui,sans-serif}
    #ex-app{--linha:#354657;--suave:#bac6d0;--azul:#a3d5ff;max-width:1350px;margin:auto;padding:32px clamp(13px,4vw,54px) 44px}
    #ex-app *{box-sizing:border-box}
    #ex-app header{text-align:center;margin:0 0 22px;padding:0 0 21px;border-bottom:1px solid var(--linha)}
    #ex-app h1{font:500 clamp(2.65rem,6vw,5.2rem)/1.05 Georgia,serif;letter-spacing:-.045em;margin:0 0 11px}
    #ex-app h2{font-size:1.22rem;margin:0 0 12px}
    #ex-app p{color:var(--suave);margin:.6em 0}
    #ex-app header p{margin:0}
    .stl-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(260px,322px);gap:16px;align-items:start}
    .stl-card{min-width:0;background:#131e2a;border:1px solid var(--linha);border-radius:13px;padding:15px}
    .stl-plot{padding:0;overflow:hidden;display:grid;grid-template-rows:auto minmax(0,1fr) auto}
    .stl-head,.stl-legend{display:flex;align-items:center;flex-wrap:wrap;gap:7px 13px;padding:10px 14px}
    .stl-head{justify-content:space-between}
    .stl-head h2{margin:0!important}
    .stl-head output{color:var(--azul);font-size:.87rem}
    .stl-legend{font-size:.86rem;color:var(--suave)}
    .stl-legend span::before{content:'';display:inline-block;width:.58em;height:.58em;border-radius:50%;margin-right:.45em;background:var(--cor)}
    #ex-tela{min-width:0;min-height:0;line-height:0;background:#000;overflow:hidden}
    #ex-tela canvas{display:block;cursor:grab;touch-action:none}
    #ex-tela canvas:active{cursor:grabbing}
    .stl-controls{display:grid;gap:10px}
    .stl-controls h2{margin:0!important}
    #ex-app label{font-size:.89rem}
    #ex-app button,#ex-app a,#ex-app select,#ex-app input[type=number]{font:inherit;font-size:.9rem;color:#f0f5f9;border:1px solid #536d84;background:#1a2b3c;border-radius:7px;padding:6px 9px;min-height:36px}
    #ex-app button{cursor:pointer}
    #ex-app button:hover,#ex-app a:hover{background:#29425a}
    #ex-app .stl-primary{font-weight:700;color:#0b1f31;background:#a3d5ff}
    #ex-app .stl-primary:hover{background:#c7e7ff}
    #ex-app select,#ex-app input[type=number]{width:100%;margin-top:3px}
    #ex-app :focus-visible{outline:2px solid #a3d5ff;outline-offset:3px}
    #ex-app input{accent-color:#a3d5ff}
    #ex-app a{text-decoration:none;display:inline-flex;align-items:center}
    #ex-app summary{cursor:pointer;font-weight:650}
    #ex-app details[open] summary{margin-bottom:8px}
    .stl-buttons{display:flex;align-items:center;flex-wrap:wrap;gap:7px}
    .stl-range{display:grid;grid-template-columns:1fr auto;gap:2px 8px}
    .stl-range input{grid-column:1/-1;width:100%;margin:3px 0}
    .stl-range output,#ex-zoomVal{color:var(--azul);font-variant-numeric:tabular-nums}
    .stl-checks{display:grid;grid-template-columns:1fr 1fr;gap:4px 8px}
    .stl-checks label{display:flex;align-items:flex-start;gap:4px}
    .stl-checks label:has(input:disabled){opacity:.55}
    .stl-abaixo{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:16px 0}
    .stl-param{display:grid;grid-template-columns:1fr 1fr;gap:9px}
    .stl-read{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px 10px;margin:0;font-size:.9rem}
    .stl-read dd{margin:0;color:var(--azul);text-align:right;font-variant-numeric:tabular-nums}
    .stl-text{width:80%;margin-inline:auto;overflow-wrap:anywhere}
    .stl-text li{margin-bottom:.45em}
    .stl-formula{overflow-wrap:anywhere;padding:.6em .8em;border-left:3px solid var(--azul);background:#101923}
    .stl-note{font-size:.88rem}
    .orb-dados{width:100%;border-collapse:collapse;font-size:.9rem;font-variant-numeric:tabular-nums}
    .orb-dados th,.orb-dados td{padding:.5rem .3rem;border-bottom:1px solid var(--linha);text-align:right}
    .orb-dados th:first-child,.orb-dados td:first-child{text-align:left}
    .orb-dados td{color:var(--azul)}
    .orb-dados th{font-weight:650}
    #ex-app .orb-tempo{display:block;font-size:.85rem;color:var(--suave);margin-top:-7px}
    @media(max-width:810px){.stl-layout,.stl-abaixo{grid-template-columns:1fr}}
    @media(max-width:430px){.stl-read{grid-template-columns:1fr}.stl-read dd{text-align:left;margin-bottom:.3em}}
  `;
  document.head.append(style);
  const app=document.createElement('main');
  app.id='ex-app';
  app.innerHTML=`
  <header><h1>Elipse — Excentricidade</h1><p>Compare elipses em coordenadas polares e observe o efeito de manter r₀ ou o semieixo maior fixo.</p></header>
  <div class="stl-layout">
    <section class="stl-card stl-plot" aria-labelledby="ex-plano">
      <div class="stl-head"><h2 id="ex-plano">Família de elipses</h2></div><div id="ex-tela"></div>
      <div class="stl-legend"><span style="--cor:#a79dff">Elipse em destaque</span><span style="--cor:#ffbc71">Focos, quando exibidos</span></div>
    </section>
    <section class="stl-card stl-controls" aria-label="Controles da construção"><h2>Controles</h2>
      ${exRange('e','Excentricidade e',0,.98,.02)}
      ${exRange('t','Ângulo polar t₁',0,Math.ceil(exTMax*100),1)}
      <label for="ex-animar">Animar<select id="ex-animar"><option value="t">Pontos nas elipses</option><option value="e">Excentricidade</option></select></label>
      <div class="stl-buttons"><button type="button" class="stl-primary" id="ex-play">Reproduzir</button><button type="button" id="ex-zero">Ir para t₁ = 0</button></div>
      ${exRange('vel','Velocidade da animação',exVel.min,exVel.max,exVel.passo)}
      <details><summary>Elipses de referência</summary><div class="stl-checks">
        ${exRefs.map((p,i)=>exCheck('ref'+i,'e = '+exFmt(p.e,p.e===.875?3:2))).join('')}
      </div></details>
      <details open><summary>Camadas do plano</summary><div class="stl-checks">
        ${exCheck('pontos','Pontos móveis')}${exCheck('focos','Focos e centro')}
        ${exCheck('raio','Raio polar')}${exCheck('eixos','Eixos e grade')}${exCheck('rotulos','Rótulos')}
      </div></details>
      <label for="ex-fundo">Fundo do plano<select id="ex-fundo"><option value="preto">Fundo preto</option><option value="claro">Janela clara</option></select></label>
      <div class="stl-buttons"><button id="ex-menos" type="button" aria-label="Reduzir zoom">−</button><output id="ex-zoomVal"></output><button id="ex-mais" type="button" aria-label="Ampliar zoom">+</button><button id="ex-janela" type="button">Janela GeoGebra</button></div>
      <div class="stl-buttons"><button id="ex-familia" type="button">Enquadrar família</button><button id="ex-elipse" type="button">Enquadrar elipse</button></div>
      <div class="stl-buttons"><button id="ex-png" type="button">Exportar PNG</button><a id="ex-download" download="sketch.js">Baixar sketch.js completo</a></div>
      <div><button id="ex-restaurar" type="button">Restaurar configuração</button></div>
    </section>
  </div>
  <div class="stl-abaixo">
    <section class="stl-card"><h2>Parâmetros das elipses</h2>
      <label for="ex-manter">Grandeza mantida fixa ao variar e<select id="ex-manter"><option value="p">Semilatus rectum r₀ · GeoGebra</option><option value="a">Semieixo maior a</option></select></label>
      ${exRange('p','Semilatus rectum r₀',.1,5,.05)}
      <label for="ex-a">Semieixo maior a (u)<input type="number" id="ex-a" min=".1" max="130" step="any" style="width:100%;display:block"></label>
      <p class="stl-note">A família compartilha o valor da grandeza selecionada. A opção de semieixo fixo começa com o valor calculado na configuração salva.</p>
    </section>
    <section class="stl-card"><h2>Leituras da elipse em destaque</h2><dl class="stl-read">
      <dt>Semieixos a e b</dt><dd id="ex-semi"></dd>
      <dt>Excentricidade c/a</dt><dd id="ex-ecc"></dd>
      <dt>Razão b/a</dt><dd id="ex-prop"></dd>
      <dt>Distância entre os focos</dt><dd id="ex-focal"></dd>
      <dt>Menor e maior distância ao foco F₁</dt><dd id="ex-raios"></dd>
      <dt>Semilatus rectum r₀</dt><dd id="ex-pAtual"></dd>
      <dt>Coordenadas de P (u)</dt><dd id="ex-pos"></dd>
      <dt>Raio polar de P</dt><dd id="ex-r"></dd>
    </dl></section>
  </div>
  <section class="stl-card stl-text" aria-labelledby="ex-como">
    <h2 id="ex-como">O que a excentricidade mede</h2>
    <p>A origem é o foco F₁. O centro fica em (c, 0) e o foco F₂, em (2c, 0). A excentricidade e = c/a mede a separação dos focos em relação ao tamanho da elipse.</p>
    <div class="stl-formula">r(θ) = r₀/(1 − e cos θ)<br>a = r₀/(1 − e²), b = a√(1 − e²), c = ae</div>
    <p>Com r₀ fixo, aumentar e aumenta a e reduz b/a. Com a fixo, aumentar e reduz b, enquanto o comprimento 2a permanece constante. Em e = 0, os focos coincidem e a elipse é um círculo.</p>
    <h2>Experimente</h2><ol>
      <li>Ative os focos e compare e = 0, e = 0,70 e e = 0,98. Use <strong>Enquadrar elipse</strong> se a curva ultrapassar a janela.</li>
      <li>Alterne entre r₀ fixo e a fixo. Em cada caso, varie e e acompanhe os semieixos e a razão b/a.</li>
      <li>Anime os pontos a 0,05×. Compare o raio polar de P em θ = 0 e θ = π com as distâncias extremas da tabela.</li>
    </ol>
    <details><summary>Configuração do GeoGebra</summary>
      <p>O arquivo abre pausado em e = 0,70, r₀ = 5 e t₁ = 21,64. As oito curvas fixas usam excentricidades de 0,10 a 0,875. A curva rotulada “e = 0,88” usa 0,875 na expressão. A opção e = 0,90 revela a elipse associada ao ponto G, que estava oculto. Os pontos A–G mantêm suas defasagens originais. O controle de r₀ usa valores positivos para representar elipses regulares.</p>
    </details>
  </section>`;
  document.body.append(app);
  for(const n of app.querySelectorAll('[id^="ex-"]'))ex.ui[n.id.slice(3)]=n;
  ex.ui.controles=app.querySelector('.stl-controls');
  ex.ui.quadro=app.querySelector('.stl-plot');
  exAjustarQuadro();
  const cv=createCanvas(...exDimensoes());
  cv.parent(ex.ui.tela);
  new ResizeObserver(exAjustarQuadro).observe(ex.ui.controles,{box:'border-box'});
  new ResizeObserver(exAjustarCanvas).observe(ex.ui.tela);
  describe('Família de elipses em torno de um foco polar comum. As dimensões e a posição do ponto selecionado aparecem nas leituras.');
  exVincular(cv,fonte?.src??'sketch.js');
  exAtualizar();
  noLoop();
}
function exVincular(cv,fonte){
  const u=ex.ui;
  u.download.href=fonte;
  u.manter.onchange=()=>exEditar(()=>{ex.manter=u.manter.value;});
  u.e.oninput=()=>exEditar(()=>{exPausar();ex.e=Number(u.e.value);});
  u.t.oninput=()=>exEditar(()=>{
    exPausar();ex.t=Math.min(exTMax,Number(u.t.value)/100);ex.camadas.pontos=true;
  });
  u.p.oninput=()=>exEditar(()=>{ex.p=Number(u.p.value);});
  u.a.onchange=()=>exEditar(()=>{
    if(u.a.value&&Number.isFinite(u.a.valueAsNumber))ex.a=Math.max(.1,Math.min(130,u.a.valueAsNumber));
  });
  u.animar.onchange=()=>exEditar(()=>{
    ex.animar=u.animar.value;
    if(ex.ativo&&ex.animar==='t')ex.camadas.pontos=true;
  });
  u.vel.oninput=()=>exEditar(()=>{ex.vel=Number(u.vel.value);});
  u.fundo.onchange=()=>exEditar(()=>{ex.claro=u.fundo.value==='claro';});
  u.zero.onclick=()=>exEditar(()=>{ex.t=0;ex.camadas.pontos=true;});
  u.play.onclick=()=>{
    if(ex.ativo)exPausar();
    else{
      if(ex.animar==='t')ex.camadas.pontos=true;
      ex.ativo=true;
      loop();
    }
    exAtualizar();
  };
  for(const [i,p] of exRefs.entries())u['ref'+i].onchange=()=>exEditar(()=>{
    if(u['ref'+i].checked)ex.visiveis.add(p.e);
    else ex.visiveis.delete(p.e);
  });
  for(const id of Object.keys(ex.camadas))u[id].onchange=()=>exEditar(()=>{ex.camadas[id]=u[id].checked;});
  const zoom=f=>exEditar(()=>{ex.zoom=Math.max(.35,Math.min(8,ex.zoom*f));});
  u.mais.onclick=()=>zoom(1.25);
  u.menos.onclick=()=>zoom(.8);
  u.janela.onclick=()=>exEditar(()=>exVista('geo'));
  u.familia.onclick=()=>exEditar(()=>exVista('familia'));
  u.elipse.onclick=()=>exEditar(()=>exVista('elipse'));
  u.png.onclick=()=>saveCanvas(cv,'elipse-excentricidade','png');
  u.restaurar.onclick=()=>exEditar(()=>{
    exPausar();
    Object.assign(ex,{...exOrigem, manter:'p',vel:1,animar:'t',sentido:1,claro:false,camadas:{...exCamadas},
      visiveis:new Set(exRefs.filter(p=>p.e!==.9).map(p=>p.e))});
    exVista('geo');
  });
  const canvas=cv.elt;
  canvas.onpointerdown=e=>{
    if(ex.drag||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    ex.drag={id:e.pointerId,x:e.clientX-ex.dx,y:e.clientY-ex.dy};
  };
  canvas.onpointermove=e=>{
    if(ex.drag?.id!==e.pointerId)return;
    ex.dx=e.clientX-ex.drag.x;ex.dy=e.clientY-ex.drag.y;
    redraw();
  };
  canvas.onlostpointercapture=e=>{if(ex.drag?.id===e.pointerId)ex.drag=null;};
}
