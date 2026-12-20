// EPICICLO — CONCEITOS FUNDAMENTAIS — ETAPA 3
// Cole todo este arquivo em sketch.js. Dependência: somente p5.js.

// 1. CONSTANTES E PARÂMETROS
const EP_TAU = 2 * Math.PI;
const EP_INICIAL = { A0: 7, A1: 3, w0: 1, w1: 2.4, t1: 4.52 };
const EP_LIMITES = {
  A0: [0, 10, 1], A1: [0, 10, 0.1],
  w0: [1, 5, 0.1], w1: [1, 10, 0.1]
};
const EP_TMAX = 10;
const EP_PASSO_T = 0.01;
const EP_CICLO_MS = 20000; // 20 s para percorrer [0,10] na velocidade 1×.
const EP_JANELA = {
  xmin: -12.293449453370926, xmax: 18.52694310455349,
  ymin: -12.09263670621088, ymax: 12.835102582336317
};
const EP_COR = { base: '#388c46', curva: '#c74440', raio: '#6042a6' };
let epPar = { ...EP_INICIAL };
let epDados, epCamera, epUI = {};
let epRodando = false, epVelocidade = 1;
let epTempoContinuo = EP_INICIAL.t1, epUltimoMs = 0;
let epEnquadrar = false, epEixos = true;
let epUltimoPainel = -Infinity;
let epCanvas, epSelecionado = 'P', epGesto = null;
let epModoTraco = 'completa';
let epVista = {zoom:1, dx:0, dy:0};
let epCamadas = {base:true, epiciclo:true, curva:true, segmentos:true, pontos:true, rotulos:false, grade:false};
// Oceano sobre preto
const epCores = Object.freeze({base:'#ffa86c', curva:'#4fcedc', epiciclo:'#bd97f3', raio:'#bd97f3'});

let epContagemGeracoes = 0;

// 2. MODELO MATEMÁTICO — sempre em coordenadas matemáticas
function epCentro(p, t) {
  const a = EP_TAU * p.w0 * t;
  return { x: -p.A0 * Math.cos(a), y: -p.A0 * Math.sin(a) };
}
function epPonto(p, t) {
  const c = epCentro(p, t), a = EP_TAU * p.w1 * t;
  return { x: c.x + p.A1 * Math.cos(a), y: c.y + p.A1 * Math.sin(a) };
}
function epEstado(p, t) {
  const C = epCentro(p, t), P = epPonto(p, t);
  return {
    C, P,
    OC: Math.hypot(C.x, C.y),
    CP: Math.hypot(P.x - C.x, P.y - C.y),
    OP: Math.hypot(P.x, P.y)
  };
}
function epMdc(a, b) {
  while (b !== 0) { const r = a % b; a = b; b = r; }
  return a;
}
function epPeriodoComum(p) {
  // Válido para as frequências permitidas, em múltiplos de 0,1.
  return 10 / epMdc(Math.round(10 * p.w0), Math.round(10 * p.w1));
}

// 3. GERAÇÃO DOS OBJETOS — a trajetória não depende do instante t1
function epGerarDados(p) {
  // Ao menos 96 segmentos por volta da maior frequência.
  const n = Math.max(1200, Math.ceil(EP_TMAX * Math.max(p.w0, p.w1) * 96));
  const pontos = [];
  for (let i = 0; i <= n; i++) pontos.push(epPonto(p, EP_TMAX * i / n));
  let caminho = null;
  if (typeof Path2D !== 'undefined') {
    caminho = new Path2D();
    pontos.forEach((q,i) => i ? caminho.lineTo(q.x,q.y) : caminho.moveTo(q.x,q.y));
  }
  return { pontos, caminho, periodo: epPeriodoComum(p) };
}
function epRecalcular() {
  epDados = epGerarDados(epPar); epContagemGeracoes++;
  epAtualizarCamera();
  epSolicitarDesenho();
}

// 4. TRANSFORMAÇÃO ENTRE COORDENADAS MATEMÁTICAS E TELA
function epAtualizarCamera() {
  const alcance = Math.max(1, epPar.A0 + epPar.A1) * 1.12;
  const j = epEnquadrar
    ? { xmin: -alcance, xmax: alcance, ymin: -alcance, ymax: alcance }
    : EP_JANELA;
  const margem = Math.min(22, width * 0.04);
  epCamera = {
    cx: (j.xmin + j.xmax) / 2 + epVista.dx,
    cy: (j.ymin + j.ymax) / 2 + epVista.dy,
    escala: Math.min((width - 2 * margem) / (j.xmax - j.xmin),
      (height - 2 * margem) / (j.ymax - j.ymin)) * epVista.zoom
  };
}
function epTela(p) {
  return {
    x: width / 2 + (p.x - epCamera.cx) * epCamera.escala,
    y: height / 2 - (p.y - epCamera.cy) * epCamera.escala
  };
}
function epLargura() {
  return Math.max(1, Math.floor(epUI.area.elt.getBoundingClientRect().width));
}

// 5. ANIMAÇÃO — usa tempo decorrido, independente da taxa de quadros
function epAvancar(relogio, dtMs, velocidade) {
  return ((relogio + dtMs * EP_TMAX * velocidade / EP_CICLO_MS) % EP_TMAX + EP_TMAX) % EP_TMAX;
}
function epQuantizarTempo(t) {
  return Math.max(0, Math.min(EP_TMAX,
    Number((Math.round(t / EP_PASSO_T) * EP_PASSO_T).toFixed(2))));
}
function epAtualizarRelogio(agora) {
  const dt = Math.max(0, agora - epUltimoMs);
  epUltimoMs = agora;
  epTempoContinuo = epAvancar(epTempoContinuo, dt, epVelocidade);
  epPar.t1 = epQuantizarTempo(epTempoContinuo);
  epUI.tempo.slider.value(epPar.t1);
  epUI.tempo.numero.value(epPar.t1);
}
function epReproduzir(ativo) {
  epRodando = ativo;
  epUltimoMs = millis(); // Não inclui o tempo que permaneceu pausado.
  epUI.play.html(ativo ? 'Pausar' : 'Reproduzir');
  if (ativo) loop();
  else { noLoop(); redraw(); }
}
function epDefinirTempo(t, pausar = true) {
  epPar.t1 = epQuantizarTempo(t);
  epTempoContinuo = epPar.t1;
  epUltimoMs = millis();
  epUI.tempo.slider.value(epPar.t1);
  epUI.tempo.numero.value(epPar.t1);
  if (pausar) epReproduzir(false);
  else epSolicitarDesenho();
}
function epSolicitarDesenho() {
  epAtualizarPainel(true);
  if (!epRodando) redraw();
}

// 6. DESENHO E CAMADAS
function setup(){
  epCriarInterface();const w=epLargura();
  epCanvas=createCanvas(w,epAltura(w));epCanvas.parent(epUI.area);
  pixelDensity(1);textFont('Arial');
  epCanvas.elt.setAttribute('tabindex','0');
  epCanvas.elt.setAttribute('aria-label','Construção do epiciclo. Arraste para navegar, use a roda para zoom e clique nos pontos ou curvas para selecionar.');
  epCanvas.elt.style.touchAction='none';epRegistrarPonteiro();noLoop();epRecalcular();
}
function epAltura(w){return Math.round(w<600?Math.max(320,w*.9):w*.809);}
function epTinta(){return '#e8edf5'}
function epCorFundo(){return '#000000'}

function draw(){
  if(epRodando)epAtualizarRelogio(millis());
  background(epCorFundo());if(!epDados)return;
  const e=epEstado(epPar,epPar.t1);
  epDesenharReferencias();
  if(epCamadas.base)epCircunferencia({x:0,y:0},epPar.A0,epCores.base,[1,6],1.2);
  if(epCamadas.curva)epDesenharTrajetoria(e.P);
  if(epCamadas.epiciclo)epCircunferencia(e.C,epPar.A1,epCores.epiciclo,[7,5],1.2);
  if(epCamadas.segmentos){epSegmento({x:0,y:0},e.C,epCores.base);epSegmento(e.C,e.P,epCores.raio);}
  if(epCamadas.pontos){epDesenharPonto({x:0,y:0},epTinta(),4);epDesenharPonto(e.C,epCores.base,11);epDesenharPonto(e.P,epCores.curva,11);}
  if(epSelecionado==='C'&&epCamadas.pontos)epHalo(e.C);
  if(epSelecionado==='P'&&epCamadas.pontos)epHalo(e.P);
  if(epCamadas.rotulos){epRotulo('O',{x:0,y:0},-18,18);epRotulo('C',e.C,10,-12);epRotulo('P',e.P,10,22);}
  epAtualizarPainel(false,e);
}
function epDesenharTrajetoria(pAtual){
  const ctx=drawingContext;
  if(epModoTraco==='completa'&&epDados.caminho){
    ctx.save();ctx.translate(width/2-epCamera.cx*epCamera.escala,height/2+epCamera.cy*epCamera.escala);
    ctx.scale(epCamera.escala,-epCamera.escala);ctx.setLineDash([]);
    ctx.strokeStyle=epCores.curva;ctx.lineWidth=3/epCamera.escala;ctx.lineJoin='round';ctx.stroke(epDados.caminho);ctx.restore();return;
  }
  ctx.setLineDash([]);noFill();stroke(epCores.curva);strokeWeight(3);beginShape();
  const pontos=epDados.pontos;
  const fim=epModoTraco==='completa'?pontos.length-1:Math.floor(epPar.t1/EP_TMAX*(pontos.length-1));
  for(let i=0;i<=fim;i++){const q=epTela(pontos[i]);vertex(q.x,q.y);}
  if(epModoTraco==='percorrido'){const q=epTela(pAtual);vertex(q.x,q.y);}
  endShape();
}
function epCircunferencia(c,r,cor,padrao,esp){
  const p=epTela(c);noFill();stroke(cor);strokeWeight(esp);drawingContext.setLineDash(padrao);drawingContext.lineCap='round';circle(p.x,p.y,2*r*epCamera.escala);drawingContext.setLineDash([]);
}
function epSegmento(a,b,cor){const p=epTela(a),q=epTela(b);stroke(cor);strokeWeight(1.2);drawingContext.setLineDash([7,5]);line(p.x,p.y,q.x,q.y);drawingContext.setLineDash([]);}
function epDesenharPonto(p,cor,tamanho){const q=epTela(p);noStroke();fill(cor);circle(q.x,q.y,tamanho);}
function epHalo(p){const q=epTela(p);noFill();stroke(epTinta());strokeWeight(1);circle(q.x,q.y,19);}
function epRotulo(nome,p,dx,dy){const q=epTela(p);textSize(15);textAlign(LEFT,BASELINE);stroke(epCorFundo());strokeWeight(4);fill(epTinta());text(nome,q.x+dx,q.y+dy);noStroke();}
function epPassoGrade(){const alvo=60/epCamera.escala,pot=10**Math.floor(Math.log10(alvo));return [1,2,5,10].map(v=>v*pot).find(v=>v>=alvo);}
function epModeloDaTela(p){return{x:epCamera.cx+(p.x-width/2)/epCamera.escala,y:epCamera.cy-(p.y-height/2)/epCamera.escala};}
function epDesenharReferencias(){
  const o=epTela({x:0,y:0}),a=epModeloDaTela({x:0,y:height}),b=epModeloDaTela({x:width,y:0}),passo=epPassoGrade();
  drawingContext.setLineDash([]);
  if(epCamadas.grade){
    stroke('#293342');strokeWeight(1);
    for(let x=Math.ceil(a.x/passo)*passo;x<b.x;x+=passo){const q=epTela({x,y:0});line(q.x,0,q.x,height);}
    for(let y=Math.ceil(a.y/passo)*passo;y<b.y;y+=passo){const q=epTela({x:0,y});line(0,q.y,width,q.y);}
  }
  if(!epEixos)return;stroke(epTinta());strokeWeight(1.2);line(0,o.y,width,o.y);line(o.x,0,o.x,height);
  if(!epCamadas.rotulos)return;noStroke();fill(epTinta());textSize(11);textAlign(CENTER,TOP);
  if(o.y>0&&o.y<height-18)for(let x=Math.ceil(a.x/passo)*passo;x<b.x;x+=passo){const q=epTela({x,y:0});if(Math.abs(x)>1e-8&&q.x>18&&q.x<width-18)text(epFmt(x,1),q.x,o.y+5);}
  textAlign(RIGHT,CENTER);
  if(o.x>30&&o.x<width)for(let y=Math.ceil(a.y/passo)*passo;y<b.y;y+=passo){const q=epTela({x:0,y});if(Math.abs(y)>1e-8&&q.y>18&&q.y<height-18)text(epFmt(y,1),o.x-5,q.y);}
}

// 7. INTERFACE E EVENTOS
function epGrupo(nome,pai){const e=createElement('fieldset').parent(pai);createElement('legend',nome).parent(e);return e;}
function epBotao(nome,pai,acao,id){const b=createButton(nome).parent(pai).mousePressed(acao);if(id)b.id(id);return b;}
function epCriarInterface(){
  createElement('style',`
    *{box-sizing:border-box}body{margin:0;background:#000;color:#fff;font:15px/1.6 Arial,sans-serif}
    .epiciclo{max-width:1440px;margin:auto;padding:30px 24px 50px}.epiciclo header{text-align:center;margin-bottom:25px}
    .epiciclo .tag{font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:#a9cdf7;font-weight:bold}
    .epiciclo h1{font-size:clamp(26px,4vw,40px);line-height:1.2;margin:12px 0}.epiciclo h2{font-size:22px}.epiciclo h3{font-size:17px}
    .epiciclo .sub{max-width:760px;margin:12px auto;color:#dde5ef}.epiciclo canvas{display:block;max-width:100%;height:auto!important;border-radius:10px;outline-offset:4px}
    .epiciclo .legenda{display:flex;gap:18px;flex-wrap:wrap;font-size:12px;margin:10px 0}.epiciclo .amostra{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px}
    .epiciclo .explorador{display:grid;grid-template-columns:minmax(0,1fr) 350px;gap:20px;align-items:start}
    .epiciclo .visualizacao{position:sticky;top:16px;min-width:0}
    .epiciclo .controles{display:grid;gap:14px;min-width:0;max-height:var(--altura,750px);overflow-y:auto;scrollbar-gutter:stable;padding:0 5px 5px}
    .epiciclo .selecao{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;margin-top:16px}
    .epiciclo fieldset{min-width:0;border:1px solid #46505e;border-radius:10px;background:#191e26;padding:15px;margin:0}.epiciclo legend{padding:0 7px;font-weight:bold}
    .epiciclo .campo{display:grid;grid-template-columns:65px minmax(60px,1fr) 90px;gap:10px;align-items:center;margin:8px 0}
    .epiciclo input[type=range]{width:100%;accent-color:#9fc1ff}.epiciclo input[type=number]{width:100%;min-width:0;padding:7px;background:#101216;color:#fff;border:1px solid #7d8da3;border-radius:5px}
    .epiciclo button,.epiciclo select{font:inherit;padding:7px 11px;margin:5px 6px 5px 0;background:#2d3848;color:#fff;border:1px solid #8191a8;border-radius:6px;cursor:pointer;max-width:100%}
    .epiciclo button:hover{background:#3b4b63}.epiciclo button:focus-visible,.epiciclo input:focus-visible,.epiciclo select:focus-visible,.epiciclo canvas:focus-visible{outline:2px solid #b9d8ff;outline-offset:3px}
    .epiciclo .nota{font-size:12px;color:#d4deea}.epiciclo .aviso{color:#ffda8a;min-height:1.5em;margin-top:10px}
    .epiciclo .camada{display:inline-flex;align-items:center;margin:4px 12px 4px 0}.epiciclo .cor{display:inline-flex;align-items:center;gap:7px;margin:6px 16px 6px 0}.epiciclo input[type=color]{width:40px;height:30px;padding:1px;background:none;border:1px solid #78879b}
    .epiciclo .cartao{padding:18px;border:1px solid #46505e;border-radius:10px;background:#191e26;margin-top:18px}.epiciclo .tabela{overflow-x:auto}.epiciclo table{border-collapse:collapse;width:100%;white-space:nowrap}.epiciclo th,.epiciclo td{text-align:left;padding:10px;border-bottom:1px solid #46505e}.epiciclo th{color:#bbd7fa}
    .epiciclo .badge{display:inline-block;border:1px solid #6d90b1;border-radius:20px;padding:3px 12px;font-size:12px;color:#dcecff}.epiciclo .formula{font:20px/1.7 Georgia,serif}
    .epiciclo .atividades{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.epiciclo .atividade{background:#202835;border-left:3px solid #8fbdf7;padding:8px 14px}.epiciclo .atividade h3{margin:8px 0}.epiciclo a{color:#b5d4ff}

    .epiciclo .orientacoes{margin-top:16px}.epiciclo .orientacoes .sub{margin:0;max-width:none}
    .epiciclo .orientacoes .nota{font-size:14px;margin:6px 0}
    .epiciclo .controles a{display:block;margin-top:10px}
    .epiciclo canvas{outline:1px solid #354653}
    .epiciclo .controles input{accent-color:#4fcedc}
    .epiciclo legend{color:#a3e8ee}
    @media(max-width:800px){.epiciclo .explorador{grid-template-columns:minmax(0,1fr)}.epiciclo .visualizacao{position:static}.epiciclo .controles{max-height:none;overflow:visible;scrollbar-gutter:auto;padding:0}}
    @media(max-width:650px){.epiciclo{padding:20px 12px}.epiciclo .atividades{grid-template-columns:1fr}.epiciclo .campo{grid-template-columns:50px minmax(60px,1fr) 80px}.epiciclo .cartao{padding:12px}}
  `);
  epUI.pagina=createElement('main').addClass('epiciclo');const cab=createElement('header').parent(epUI.pagina);
  createDiv('Movimentos circulares · explorador didático').addClass('tag').parent(cab);
  createElement('h1','Epiciclo — Conceitos Fundamentais').parent(cab);
  createP('Combine dois movimentos circulares. Investigue como amplitudes e frequências determinam o ponto resultante e sua trajetória.').addClass('sub').parent(cab);
  const explorador=createDiv().addClass('explorador').parent(epUI.pagina);
  const visualizacao=createDiv().addClass('visualizacao').parent(explorador);
  epUI.area=createDiv().parent(visualizacao);
  epUI.legenda=createDiv().addClass('legenda').parent(visualizacao);epAtualizarLegenda();
  createP('Arraste para deslocar, use a roda para ampliar e clique nos pontos ou curvas para selecionar.').addClass('nota').parent(visualizacao);
  const controles=createElement('section').addClass('controles').attribute('aria-label','Controles do epiciclo').parent(explorador);
  const modelo=epGrupo('Parâmetros matemáticos',controles);
  for(const [chave,nome]of Object.entries({A0:'A₀',A1:'A₁',w0:'w₀',w1:'w₁'})){
    const [min,max,passo]=EP_LIMITES[chave];epUI[chave]=epCriarPar(modelo,chave,nome,min,max,passo,epPar[chave],v=>{if(epPar[chave]!==v){epPar[chave]=v;epRecalcular();}});
  }
  createP('A₀ e A₁: [0,10] u.a.; passos 1 e 0,1. w₀: [1,5]; w₁: [1,10]; passo 0,1 ciclo por unidade do parâmetro.').addClass('nota').parent(modelo);
  const anim=epGrupo('Animação',controles);
  epUI.play=epBotao('Reproduzir',anim,()=>epReproduzir(!epRodando),'ep-play');
  epBotao('Reiniciar t₁',anim,()=>epDefinirTempo(0,false),'ep-reiniciar');
  epUI.tempo=epCriarPar(anim,'t1','t₁',0,EP_TMAX,EP_PASSO_T,epPar.t1,v=>epDefinirTempo(v,true));
  epUI.vel=epCriarPar(anim,'vel','Veloc.',.5,2,.1,1,v=>{if(epRodando)epAtualizarRelogio(millis());epVelocidade=v;epSolicitarDesenho();});
  createP('t₁ ∈ [0,10], passo 0,01. Ajustar t₁ pausa a reprodução. Velocidade: 0,5× a 2×; em 1×, a travessia dura 20 s.').addClass('nota').parent(anim);
  const camera=epGrupo('Visualização e câmera',controles);
  for(const [chave,nome,min,max,passo]of [['zoom','Zoom',.4,6,.01],['dx','Desl. x',-40,40,.1],['dy','Desl. y',-40,40,.1]]){
    epUI['cam_'+chave]=epCriarPar(camera,'cam-'+chave,nome,min,max,passo,epVista[chave],v=>{epVista[chave]=v;epAtualizarCamera();epSolicitarDesenho();});
  }
  epBotao('Centralizar',camera,epCentralizar,'ep-centralizar');epBotao('Janela do Desmos',camera,()=>{epEnquadrar=false;epUI.enquadrar.checked(false);epCentralizar();},'ep-janela');
  epUI.enquadrar=createCheckbox(' Enquadrar toda a construção',false).addClass('camada').parent(camera);
  epUI.enquadrar.changed(()=>{epEnquadrar=epUI.enquadrar.checked();epCentralizar();});
  createP('A câmera não altera o modelo. No canvas: setas deslocam; +/− ampliam; 0 centraliza.').addClass('nota').parent(camera);
  const camadas=epGrupo('Camadas e trajetória',controles);epUI.checks={};
  epUI.eixos=createCheckbox(' Eixos',true).addClass('camada').parent(camadas);epUI.eixos.changed(()=>{epEixos=epUI.eixos.checked();epSolicitarDesenho();});
  for(const [chave,nome]of Object.entries({base:'Círculo de referência',epiciclo:'Epiciclo',curva:'Trajetória',segmentos:'Segmentos',pontos:'Pontos',rotulos:'Rótulos',grade:'Grade'})){
    const check=createCheckbox(' '+nome,epCamadas[chave]).addClass('camada').parent(camadas);epUI.checks[chave]=check;check.changed(()=>{epCamadas[chave]=check.checked();epSolicitarDesenho();});
  }
  epUI.traco=createSelect().parent(camadas).attribute('aria-label','Modo da trajetória');epUI.traco.option('Trajetória completa [0,10]','completa');epUI.traco.option('Trecho percorrido [0,t₁]','percorrido');epUI.traco.changed(()=>{epModoTraco=epUI.traco.value();epSolicitarDesenho();});
  createP('O trecho percorrido é adicional ao Desmos e recomeça em t₁ = 0. Se a curva já fechou, os percursos seguintes podem se sobrepor.').addClass('nota').parent(camadas);
  const estilo=epGrupo('Configuração e exportação',controles);

  epBotao('Restaurar configuração salva',estilo,epRestaurar,'ep-restaurar');epBotao('Exportar PNG',estilo,epExportar,'ep-exportar');
  epUI.aviso=createDiv().addClass('aviso').attribute('role','status').parent(epUI.pagina);
  const resultados=createElement('section').addClass('cartao').parent(epUI.pagina);
  createElement('h2','Parâmetros e resultados').parent(resultados);
  epUI.painel=createDiv().parent(resultados);
  const selecao=createDiv().addClass('selecao').parent(camadas);
  createElement('label','Inspecionar objeto').attribute('for','ep-objeto').parent(selecao);
  epUI.objeto=createSelect().id('ep-objeto').parent(selecao);
  for(const [nome,valor] of [
    ['Nenhum','nenhum'],['Ponto P','P'],['Centro C','C'],
    ['Círculo de referência','base'],['Epiciclo','epiciclo'],['Trajetória','curva']
  ]) epUI.objeto.option(nome,valor);
  epUI.objeto.selected(epSelecionado);
  epUI.objeto.changed(()=>epDefinirSelecao(epUI.objeto.value()));
  epUI.inspecao=createP().parent(resultados);
  const explicacao=createElement('section').addClass('cartao').parent(epUI.pagina);
  explicacao.html(`<h2>Como o epiciclo é construído</h2><p class="formula">C(t₁) = −A₀ (cos(2πw₀t₁), sen(2πw₀t₁))<br>P(t₁) = C(t₁) + A₁ (cos(2πw₁t₁), sen(2πw₁t₁))</p>
    <p>O centro C percorre a circunferência de referência de raio A₀. O ponto P gira em torno de C, à distância A₁. O segmento OC representa o primeiro movimento; CP representa o segundo. A curva é a trajetória de P, e o sinal negativo em C equivale a uma diferença de fase de π.</p>
    <p>w₀ e w₁ são frequências em ciclos por unidade do parâmetro; as frequências angulares são 2πw₀ e 2πw₁. t₁ não tem unidade física definida. O relógio de reprodução percorre [0,10] em 20 segundos na velocidade 1×.</p>
    <p>Como as frequências permitidas são múltiplos de 0,1, ambas as rotações fecham em 10 unidades. O menor período comum das rotações pode ser menor. Quando uma amplitude é nula ou w₀ = w₁, a trajetória pode ter período menor ou reduzir-se a um ponto.</p>
    <p>Para amplitudes não negativas, |A₀−A₁| ≤ |OP| ≤ A₀+A₁. Com frequências diferentes, a fase relativa varia e permite atingir esses extremos ao longo de um ciclo comum. Com frequências iguais, |OP| é constante.</p>`);
  const propostas=createElement('section').addClass('cartao').parent(epUI.pagina);createElement('h2','Propostas de exploração').parent(propostas);const lista=createDiv().addClass('atividades').parent(propostas);
  for(const [titulo,texto]of [
    ['1 · Uma rotação de cada vez','Defina A₁ = 0 e varie A₀. Depois defina A₀ = 0 e varie A₁. Observe as circunferências resultantes e verifique |OC| = A₀ e |CP| = A₁.'],
    ['2 · Frequências iguais','Defina w₀ = w₁ = 2. Compare A₀ = 7, A₁ = 3 com A₀ = A₁ = 3. Investigue por que a curva tem raio |A₁−A₀| no primeiro caso e se reduz à origem no segundo.'],
    ['3 · Forma e período comum','Use A₀ = 7 e A₁ = 3. Compare w₀ = 1, w₁ = 2 com w₀ = 1, w₁ = 2,4. Reinicie t₁ e use o trecho percorrido. Observe os períodos comuns 1 e 5 e a diferença nas trajetórias.'],
    ['4 · Distância à origem','Defina A₀ = 7, A₁ = 3, w₀ = 1 e w₁ = 2. Pause em t₁ = 0 e t₁ = 0,5. Compare |OP| = 4 e |OP| = 10 com os limites |A₀−A₁| e A₀+A₁.'],
    ['5 · Relógio e geometria','Mantenha os parâmetros e altere apenas a velocidade de 0,5× para 2×. Observe que a duração muda de 40 para 10 segundos, enquanto a trajetória e o período em unidades do parâmetro permanecem iguais.']]){
    const item=createDiv().addClass('atividade').parent(lista);createElement('h3',titulo).parent(item);createP(texto).parent(item);
  }
  createP('<a href="https://www.desmos.com/geometry/rjflvp9nkz?lang=pt-BR" target="_blank" rel="noopener">Construção original no Desmos</a>').addClass('nota').parent(epUI.pagina);
  createA('sketch.js','Baixar sketch p5.js completo').attribute('download','Epiciclo_Explorador.js').parent(estilo);
  const notas=createDiv().addClass('orientacoes').elt;
  explorador.elt.after(notas);
  notas.append(cab.elt.querySelector('.tag'),cab.elt.querySelector('.sub'),epUI.legenda.elt,...explorador.elt.querySelectorAll('.nota'));
  new ResizeObserver(()=>controles.elt.style.setProperty('--altura',visualizacao.elt.offsetHeight+'px')).observe(visualizacao.elt);

}
function epCriarPar(pai,chave,nome,min,max,passo,inicial,acao){
  const linha=createDiv().addClass('campo').parent(pai);createElement('label',nome).attribute('for','ep-'+chave).parent(linha);
  const slider=createSlider(min,max,inicial,passo).parent(linha).attribute('aria-label',nome);
  const numero=createInput(String(inicial),'number').id('ep-'+chave).parent(linha).attribute('aria-label','Valor de '+nome);
  numero.attribute('min',min);numero.attribute('max',max);numero.attribute('step',passo);
  const mudar=v=>{const n=Math.max(min,Math.min(max,Number((min+Math.round((v-min)/passo)*passo).toFixed(8))));slider.value(n);numero.value(n);epUI.aviso.html('');acao(n);};
  slider.input(()=>mudar(Number(slider.value())));
  const validar=()=>{const t=String(numero.value()).trim(),v=Number(t);if(!t||!Number.isFinite(v)||v<min||v>max){epUI.aviso.html(`Valor inválido em ${nome}. Use [${min}, ${max}].`);numero.value(slider.value());return;}mudar(v);};
  // Atualiza valores válidos durante a digitação, sem apagar entradas parciais.
  numero.input(()=>{const t=String(numero.value()).trim(),v=Number(t);if(!t||!Number.isFinite(v)||v<min||v>max)return;const n=Number((min+Math.round((v-min)/passo)*passo).toFixed(8));if(Number(slider.value())===n)return;slider.value(n);epUI.aviso.html('');acao(n);});
  numero.changed(validar);numero.elt.addEventListener('blur',validar);
  return{slider,numero};
}
function epFmt(n,casas=4){return(Math.abs(n)<.5*10**(-casas)?0:n).toLocaleString('pt-BR',{maximumFractionDigits:casas});}
function epAtualizarLegenda(){
  if(!epUI.legenda)return;
  epUI.legenda.html(Object.entries({base:'Círculo e centro C',epiciclo:'Epiciclo',curva:'Trajetória e ponto P',raio:'Segmento CP'}).map(([k,n])=>`<span><i class="amostra" style="background:${epCores[k]}"></i>${n}</span>`).join(''));
}

function epSincronizarCamera(){for(const k of ['zoom','dx','dy']){epUI['cam_'+k].slider.value(epVista[k]);epUI['cam_'+k].numero.value(Number(epVista[k].toFixed(k==='zoom'?2:3)));}}
function epLimitarCamera(){epVista.zoom=Math.max(.4,Math.min(6,epVista.zoom));for(const k of ['dx','dy'])epVista[k]=Math.max(-40,Math.min(40,epVista[k]));epSincronizarCamera();epAtualizarCamera();epSolicitarDesenho();}
function epCentralizar(){epVista={zoom:1,dx:0,dy:0};epSincronizarCamera();epAtualizarCamera();epSolicitarDesenho();}
function epRestaurar(){
  epRodando=false;noLoop();epUI.play.html('Reproduzir');epPar={...EP_INICIAL};epTempoContinuo=epPar.t1;epUltimoMs=millis();epVelocidade=1;
  for(const k of Object.keys(EP_LIMITES)){epUI[k].slider.value(epPar[k]);epUI[k].numero.value(epPar[k]);}
  epUI.tempo.slider.value(epPar.t1);epUI.tempo.numero.value(epPar.t1);epUI.vel.slider.value(1);epUI.vel.numero.value(1);
  epEnquadrar=false;epEixos=true;epVista={zoom:1,dx:0,dy:0};epModoTraco='completa';epSelecionado='P';epUI.objeto.selected(epSelecionado);
  epCamadas={base:true,epiciclo:true,curva:true,segmentos:true,pontos:true,rotulos:false,grade:false};
  epUI.enquadrar.checked(false);epUI.eixos.checked(true);for(const [k,v]of Object.entries(epCamadas))epUI.checks[k].checked(v);
  epUI.traco.selected('completa');epSincronizarCamera();epRecalcular();epUI.aviso.html('Configuração salva restaurada.');
}
function epExportar(){
  // Desenha sem avançar o relógio para exportar o instante mostrado.
  const rodando=epRodando;epRodando=false;redraw();epRodando=rodando;epAtualizarPainel(true);
  saveCanvas(epCanvas,'epiciclo-conceitos-fundamentais','png');epUI.aviso.html('Exportação PNG solicitada ao navegador.');
}
function epAtualizarPainel(forcar=false,estado=null){
  if(!epUI.painel||!epDados)return;const agora=millis();if(!forcar&&epRodando&&agora-epUltimoPainel<120)return;epUltimoPainel=agora;
  const e=estado||epEstado(epPar,epPar.t1),r0=Math.abs(e.OC-epPar.A0),r1=Math.abs(e.CP-epPar.A1);
  const limite=Math.max(Math.abs(epPar.A0-epPar.A1)-e.OP,e.OP-epPar.A0-epPar.A1,0);
  const p0=epPonto(epPar,0),p10=epPonto(epPar,10),fechamento=Math.hypot(p0.x-p10.x,p0.y-p10.y);
  let propriedade='Nenhum objeto selecionado.';
  if(epSelecionado==='C')propriedade=`Centro C = (${epFmt(e.C.x)}; ${epFmt(e.C.y)}). Distância à origem: ${epFmt(e.OC)} u.a.; frequência w₀ = ${epFmt(epPar.w0)}.`;
  if(epSelecionado==='P')propriedade=`Ponto P = (${epFmt(e.P.x)}; ${epFmt(e.P.y)}). Distâncias: |OP| = ${epFmt(e.OP)} e |CP| = ${epFmt(e.CP)} u.a.`;
  if(epSelecionado==='base')propriedade=`Círculo de referência: centro O = (0,0), raio A₀ = ${epFmt(epPar.A0)} u.a.`;
  if(epSelecionado==='epiciclo')propriedade=`Epiciclo: centro C = (${epFmt(e.C.x)}; ${epFmt(e.C.y)}), raio A₁ = ${epFmt(epPar.A1)} u.a.`;
  if(epSelecionado==='curva')propriedade='Trajetória Γ(t) = A₁ e(2πw₁t) − A₀ e(2πw₀t), com e(α) = (cos α, sen α), no domínio [0,10].';
  const degenerado=epPar.A0===0&&epPar.A1===0?'Ambas as amplitudes são nulas: P permanece na origem.':epPar.w0===epPar.w1?(epPar.A0===epPar.A1?'Frequências e amplitudes iguais: cancelamento, P = O.':'Frequências iguais: trajetória circular de raio |A₁−A₀|.'):(epPar.A0===0||epPar.A1===0?'Uma amplitude é nula: a trajetória reduz-se a uma circunferência.':'Composição de duas rotações.');
  epUI.inspecao.elt.textContent=propriedade;
  const verificacoesAbertas=epUI.painel.elt.querySelector('details')?.open;
  epUI.painel.html(`<span class="badge">${epRodando?'Reproduzindo':'Pausado'} · t₁ = ${epFmt(epPar.t1,2)}</span>
    <p>A₀ = ${epFmt(epPar.A0)}; A₁ = ${epFmt(epPar.A1)} u.a. &nbsp; · &nbsp; w₀ = ${epFmt(epPar.w0)}; w₁ = ${epFmt(epPar.w1)} ciclo(s) por unidade do parâmetro.</p>
    <div class="tabela"><table><thead><tr><th>Ponto</th><th>x em u.a.</th><th>y em u.a.</th></tr></thead><tbody><tr><td>C — centro móvel</td><td>${epFmt(e.C.x)}</td><td>${epFmt(e.C.y)}</td></tr><tr><td>P — resultante</td><td>${epFmt(e.P.x)}</td><td>${epFmt(e.P.y)}</td></tr></tbody></table></div>
    <p>|OC| = ${epFmt(e.OC)}; |CP| = ${epFmt(e.CP)}; |OP| = ${epFmt(e.OP)} u.a.<br>Menor período comum das duas rotações: ${epFmt(epDados.periodo)} unidade(s) do parâmetro.<br>Velocidade ${epFmt(epVelocidade,1)}×; travessia [0,10] em ${epFmt(20/epVelocidade,2)} s.</p>
    <p>${degenerado}</p>
    <details${verificacoesAbertas ? ' open' : ''}><summary>Verificações matemáticas</summary><p>|OC| − A₀: ${r0.toExponential(2)}<br>|CP| − A₁: ${r1.toExponential(2)}<br>Erro de fechamento |P(10)−P(0)|: ${fechamento.toExponential(2)}<br>Limites |A₀−A₁| ≤ |OP| ≤ A₀+A₁: ${limite<1e-8?'satisfeitos':'rever'}.</p><p>Valores pequenos decorrem de arredondamento numérico. O período comum das rotações não é necessariamente o menor período da trajetória em casos degenerados.</p></details>`);
}

function epDefinirSelecao(objeto){
  epSelecionado=objeto==='nenhum'?null:objeto;
  epUI.objeto.selected(epSelecionado??'nenhum');
  epSolicitarDesenho();
}

// Seleção e câmera por ponteiro; não alteram o modelo matemático.
function epPosicaoEvento(e){const r=epCanvas.elt.getBoundingClientRect();return{x:(e.clientX-r.left)*width/r.width,y:(e.clientY-r.top)*height/r.height};}
function epSelecionar(p){
  const e=epEstado(epPar,epPar.t1);
  if(epCamadas.pontos)for(const [nome,q]of [['P',e.P],['C',e.C]]){const t=epTela(q);if(Math.hypot(t.x-p.x,t.y-p.y)<14)return nome;}
  const q=epModeloDaTela(p),tol=7/epCamera.escala;
  if(epCamadas.epiciclo&&Math.abs(Math.hypot(q.x-e.C.x,q.y-e.C.y)-epPar.A1)<tol)return'epiciclo';
  if(epCamadas.base&&Math.abs(Math.hypot(q.x,q.y)-epPar.A0)<tol)return'base';
  if(epCamadas.curva){const fim=epModoTraco==='completa'?epDados.pontos.length:Math.floor(epPar.t1/EP_TMAX*(epDados.pontos.length-1))+1;for(let i=0;i<fim;i++){const v=epDados.pontos[i];if(Math.hypot(q.x-v.x,q.y-v.y)<tol)return'curva';}}
  return null;
}
function epRegistrarPonteiro(){
  const el=epCanvas.elt;
  el.addEventListener('pointerdown',e=>{if(e.button!==0)return;el.focus({preventScroll:true});const p=epPosicaoEvento(e);epGesto={id:e.pointerId,p,vista:{...epVista},escala:epCamera.escala};el.setPointerCapture(e.pointerId);});
  el.addEventListener('pointermove',e=>{if(!epGesto||epGesto.id!==e.pointerId)return;const p=epPosicaoEvento(e);epVista.dx=epGesto.vista.dx-(p.x-epGesto.p.x)/epGesto.escala;epVista.dy=epGesto.vista.dy+(p.y-epGesto.p.y)/epGesto.escala;epLimitarCamera();});
  el.addEventListener('pointerup',e=>{if(!epGesto||epGesto.id!==e.pointerId)return;const p=epPosicaoEvento(e);if(Math.hypot(p.x-epGesto.p.x,p.y-epGesto.p.y)<5){epDefinirSelecao(epSelecionar(p));}epGesto=null;});
  el.addEventListener('pointercancel',()=>epGesto=null);
  el.addEventListener('wheel',e=>{e.preventDefault();const p=epPosicaoEvento(e),antes=epModeloDaTela(p);epVista.zoom=Math.max(.4,Math.min(6,epVista.zoom*Math.exp(-e.deltaY*.001)));epAtualizarCamera();const depois=epModeloDaTela(p);epVista.dx+=antes.x-depois.x;epVista.dy+=antes.y-depois.y;epLimitarCamera();},{passive:false});
  el.addEventListener('keydown',e=>{const passo=30/epCamera.escala;let usado=true;if(e.key==='ArrowLeft')epVista.dx-=passo;else if(e.key==='ArrowRight')epVista.dx+=passo;else if(e.key==='ArrowUp')epVista.dy+=passo;else if(e.key==='ArrowDown')epVista.dy-=passo;else if(e.key==='+'||e.key==='=')epVista.zoom*=1.15;else if(e.key==='-')epVista.zoom/=1.15;else if(e.key==='0'){epCentralizar();}else usado=false;if(usado){e.preventDefault();epLimitarCamera();}});
}
function windowResized(){const w=epLargura();resizeCanvas(w,epAltura(w),true);epAtualizarCamera();epSolicitarDesenho();}