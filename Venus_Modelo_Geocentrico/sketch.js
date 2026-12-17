// ============================================================
// 1. CONSTANTES E PARÂMETROS
// Vênus: modelo geocêntrico cinemático simplificado.
// Dependência: apenas p5.js.
// ============================================================

const VENUS_CONFIG = Object.freeze({
  r1: 1,
  r2: 0.72,
  w1: 1,
  w2: 13 / 8,

  parametroMaximo: 20 * Math.PI,
  passoManual: 0.1,
  segundosPorPercurso: 80,
  segmentos: 12000,

  janela: {
    xmin: -2.5037734829981644,
    xmax: 2.3274011396701506,
    ymin: -2.242510559207407,
    ymax: 2.1454815776471055
  },

  cores: {
    fundo: "#000000",
    terra: "#fa7e19",
    sol: "#2d70b3",
    venus: "#c74440",
    auxiliar: "#000000",
    texto: "#ffffff"
  }
});

const venusEstado = {
  tau: 0,
  velocidade: 1,
  reproduzindo: false,
  ultimoInstante: null,
  mostrarEpiciclo: false,

  curva: [],
  geracoes: 0,
  ultimoPainel: -Infinity
};

const venusUI = {};

let venusCanvas;
let venusHost;

// ============================================================
// 2. MODELO MATEMÁTICO
// Coordenadas matemáticas, independentes da renderização.
// τ é um parâmetro adimensional, sem tempo físico calibrado.
// ============================================================

function venusSol(tau) {
  return {
    x:
      VENUS_CONFIG.r1 *
      Math.cos(VENUS_CONFIG.w1 * tau),

    y:
      VENUS_CONFIG.r1 *
      Math.sin(VENUS_CONFIG.w1 * tau)
  };
}

function venusPlaneta(tau) {
  const s = venusSol(tau);

  return {
    x:
      s.x +
      VENUS_CONFIG.r2 *
      Math.cos(VENUS_CONFIG.w2 * tau),

    y:
      s.y +
      VENUS_CONFIG.r2 *
      Math.sin(VENUS_CONFIG.w2 * tau)
  };
}

function venusGrandezas(tau) {
  const sol = venusSol(tau);
  const planeta = venusPlaneta(tau);

  return {
    sol,
    planeta,

    distanciaTerraSol:
      Math.hypot(sol.x, sol.y),

    distanciaSolVenus:
      Math.hypot(
        planeta.x - sol.x,
        planeta.y - sol.y
      ),

    distanciaTerraVenus:
      Math.hypot(planeta.x, planeta.y)
  };
}

// ============================================================
// 3. GERAÇÃO DOS OBJETOS
// A trajetória é calculada uma única vez.
// A animação desenha somente o prefixo correspondente a τ.
// ============================================================

function venusGerarCurva() {
  venusEstado.curva = Array.from(
    { length: VENUS_CONFIG.segmentos + 1 },
    (_, i) => venusPlaneta(
      VENUS_CONFIG.parametroMaximo *
      i / VENUS_CONFIG.segmentos
    )
  );

  venusEstado.geracoes++;
}

// ============================================================
// 4. TRANSFORMAÇÃO ENTRE COORDENADAS
// Mesma escala nos dois eixos.
// Eixo vertical matemático positivo para cima.
// ============================================================

const venusVista = {zoom:1, x:-0.088186171664, y:-0.04851449078, paleta:"Original", selecionado:"Vênus", eixos:false, grade:false, rotulos:true, vetores:false, caminho:true, solar:true};
function venusCamera(){return {escala:Math.min(width/4.831174622668315,height/4.387992136854512)*venusVista.zoom,centroX:venusVista.x,centroY:venusVista.y};}
function venusMundo(x,y){const c=venusCamera();return {x:c.centroX+(x-width/2)/c.escala,y:c.centroY-(y-height/2)/c.escala};}
function venusCores(){return venusVista.paleta==="Bauhaus"?{terra:"#edbd21",sol:"#1768b3",venus:"#e23732"}:venusVista.paleta==="Oceano"?{terra:"#e8a45b",sol:"#36a7bd",venus:"#c56fee"}:VENUS_CONFIG.cores;}
function venusTela(ponto) {
  const c = venusCamera();

  return {
    x:
      width / 2 +
      (ponto.x - c.centroX) * c.escala,

    y:
      height / 2 -
      (ponto.y - c.centroY) * c.escala
  };
}

// ============================================================
// 5. ANIMAÇÃO
// Avanço baseado no tempo real decorrido.
// Execução única: para em 20π, sem retorno automático.
// ============================================================

function venusAvancar(instanteAtual) {
  if (!venusEstado.reproduzindo) return;

  if (venusEstado.ultimoInstante === null) {
    venusEstado.ultimoInstante = instanteAtual;
    return;
  }

  const segundos = Math.max(
    0,
    (instanteAtual - venusEstado.ultimoInstante) / 1000
  );

  venusEstado.ultimoInstante = instanteAtual;

  const incremento =
    segundos *
    venusEstado.velocidade *
    VENUS_CONFIG.parametroMaximo /
    VENUS_CONFIG.segundosPorPercurso;

  venusEstado.tau = Math.min(
    VENUS_CONFIG.parametroMaximo,
    venusEstado.tau + incremento
  );

  if (
    venusEstado.tau >=
    VENUS_CONFIG.parametroMaximo
  ) {
    venusEstado.reproduzindo = false;
    venusEstado.ultimoInstante = null;

    venusUI.reproducao.textContent = "Reproduzir";

    noLoop();
  }
}

function venusReproduzir() {
  if (venusEstado.reproduzindo) return;

  // Novo percurso somente mediante comando do usuário.
  if (
    venusEstado.tau >=
    VENUS_CONFIG.parametroMaximo
  ) {
    venusEstado.tau = 0;
  }

  venusEstado.reproduzindo = true;
  venusEstado.ultimoInstante = performance.now();
  venusEstado.ultimoPainel = -Infinity;

  venusUI.reproducao.textContent = "Pausar";

  loop();
}

function venusPausar() {
  if (venusEstado.reproduzindo) {
    venusAvancar(performance.now());
  }

  venusEstado.reproduzindo = false;
  venusEstado.ultimoInstante = null;
  venusEstado.ultimoPainel = -Infinity;

  venusUI.reproducao.textContent = "Reproduzir";

  noLoop();
  redraw();
}

function venusReiniciar() {
  venusEstado.tau = 0;
  venusEstado.reproduzindo = false;
  venusEstado.ultimoInstante = null;
  venusEstado.ultimoPainel = -Infinity;

  venusUI.reproducao.textContent = "Reproduzir";

  noLoop();
  redraw();
}

function venusAtualizarDesenho() {
  venusEstado.ultimoPainel = -Infinity;

  if (!venusEstado.reproduzindo) {
    redraw();
  }
}

// ============================================================
// 6. DESENHO
// ============================================================

function venusDesenharCurvaSol() {
  if (venusEstado.tau <= 0) return;

  // Depois de 2π, o caminho do Sol apenas percorre novamente
  // a mesma circunferência. Desenhá-la uma vez é equivalente.
  const limite = Math.min(
    venusEstado.tau,
    2 * Math.PI
  );

  const segmentos = Math.max(
    2,
    Math.ceil(360 * limite / (2 * Math.PI))
  );

  noFill();
  stroke(venusCores().sol);
  strokeWeight(1);

  beginShape();

  for (let i = 0; i <= segmentos; i++) {
    const angulo = limite * i / segmentos;

    const ponto = venusTela({
      x: VENUS_CONFIG.r1 * Math.cos(angulo),
      y: VENUS_CONFIG.r1 * Math.sin(angulo)
    });

    vertex(ponto.x, ponto.y);
  }

  endShape();
}

function venusDesenharTrajetoria() {
  if (venusEstado.tau <= 0) return;

  const ultimoIndice = Math.min(
    VENUS_CONFIG.segmentos,

    Math.floor(
      venusEstado.tau /
      VENUS_CONFIG.parametroMaximo *
      VENUS_CONFIG.segmentos
    )
  );

  noFill();
  stroke(venusCores().venus);
  strokeWeight(1.5);

  beginShape();

  for (let i = 0; i <= ultimoIndice; i++) {
    const ponto = venusTela(
      venusEstado.curva[i]
    );

    vertex(ponto.x, ponto.y);
  }

  // O traçado termina exatamente na posição atual de Vênus,
  // mesmo entre duas amostras armazenadas.
  const atual = venusTela(
    venusPlaneta(venusEstado.tau)
  );

  vertex(atual.x, atual.y);

  endShape();
}

function venusDesenharEpiciclo(centro) {
  const ponto = venusTela(centro);
  const escala = venusCamera().escala;

  noFill();
  stroke("#657184");
  strokeWeight(1);

  circle(
    ponto.x,
    ponto.y,
    2 * VENUS_CONFIG.r2 * escala
  );
}

function venusDesenharPonto(
  coordenadas,
  diametro,
  cor,
  rotulo,
  deslocamentoRotulo
) {
  const ponto = venusTela(coordenadas);

  noStroke();
  fill(cor);

  circle(
    ponto.x,
    ponto.y,
    diametro
  );

  if (!venusVista.rotulos) return;
  fill(VENUS_CONFIG.cores.texto);
  textSize(15);
  textAlign(CENTER, CENTER);

  text(
    rotulo,
    ponto.x,
    ponto.y + deslocamentoRotulo
  );
}

function draw() {
  venusAvancar(performance.now());

  background(VENUS_CONFIG.cores.fundo);
  venusDesenharReferencia();

  const dados = venusGrandezas(
    venusEstado.tau
  );

  if(venusVista.solar) venusDesenharCurvaSol();

  if (venusEstado.mostrarEpiciclo) {
    venusDesenharEpiciclo(dados.sol);
  }

  if(venusVista.caminho) venusDesenharTrajetoria();
  if(venusVista.vetores) venusDesenharVetores(dados);

  venusDesenharPonto(
    { x: 0, y: 0 },
    12,
    venusCores().terra,
    "Terra",
    23
  );

  venusDesenharPonto(
    dados.sol,
    50,
    venusCores().sol,
    "Sol",
    -37
  );

  // Ponto auxiliar preto coincidente com o Sol.
  const centroSol = venusTela(dados.sol);

  noStroke();
  fill(VENUS_CONFIG.cores.auxiliar);
  circle(centroSol.x, centroSol.y, 2);

  venusDesenharPonto(
    dados.planeta,
    12,
    venusCores().venus,
    "Vênus",
    23
  );

  // Atualiza o texto durante a reprodução em até 10 Hz.
  // Ao pausar ou encerrar, atualiza imediatamente.
  if (
    !venusEstado.reproduzindo ||
    performance.now() -
    venusEstado.ultimoPainel > 100
  ) {
    venusAtualizarPainel(dados);

    venusEstado.ultimoPainel =
      performance.now();
  }
}

// ============================================================
// 7. INTERFACE E EVENTOS
// Primeira versão: controles abaixo do canvas.
// ============================================================

function venusElemento(
  tag,
  pai,
  texto,
  classe
) {
  const elemento =
    document.createElement(tag);

  if (texto !== undefined) {
    elemento.textContent = texto;
  }

  if (classe) {
    elemento.className = classe;
  }

  pai.appendChild(elemento);

  return elemento;
}


function venusDesenharReferencia(){
 const c=venusCamera(),a=venusMundo(0,height),b=venusMundo(width,0);
 if(venusVista.grade){stroke("#233046");strokeWeight(1);const passo=Math.pow(10,Math.floor(Math.log10(60/c.escala)));if((b.x-a.x)/passo<500){for(let x=Math.ceil(a.x/passo)*passo;x<=b.x;x+=passo){const p=venusTela({x,y:0});line(p.x,0,p.x,height);}for(let y=Math.ceil(a.y/passo)*passo;y<=b.y;y+=passo){const p=venusTela({x:0,y});line(0,p.y,width,p.y);}}}
 if(venusVista.eixos){const o=venusTela({x:0,y:0});stroke("#8091a8");strokeWeight(1);line(o.x,0,o.x,height);line(0,o.y,width,o.y);}
}
function venusDesenharVetores(d){strokeWeight(2);for(const [a,b,cor] of [[{x:0,y:0},d.sol,venusCores().sol],[d.sol,d.planeta,venusCores().venus]]){const p=venusTela(a),q=venusTela(b);stroke(cor);line(p.x,p.y,q.x,q.y);const ang=Math.atan2(q.y-p.y,q.x-p.x);line(q.x,q.y,q.x-10*Math.cos(ang-.4),q.y-10*Math.sin(ang-.4));line(q.x,q.y,q.x-10*Math.cos(ang+.4),q.y-10*Math.sin(ang+.4));}}
function venusBotao(p,t,f){const b=venusElemento("button",p,t);b.type="button";b.onclick=f;return b;}
function venusCampo(p,t,min,max,step,val,f){const l=venusElemento("label",p,t,"venus-campo"),o=venusElemento("output",l,String(val)),i=venusElemento("input",l);Object.assign(i,{type:"range",min,max,step,value:val});i.oninput=()=>{o.value=i.value;f(Number(i.value));venusAtualizarDesenho();};return {i,o};}
function venusIr(t){venusPausar();venusEstado.tau=t;venusAtualizarDesenho();}
function venusCentralizar(){venusVista.x=-0.088186171664;venusVista.y=-0.04851449078;venusVista.zoom=1;venusUI.zoom.value=1;venusAtualizarDesenho();}
function venusCriarInterface(){
 const css=venusElemento("style",document.head);css.textContent=`
 *{box-sizing:border-box}body{margin:0;background:#0b1424;color:#ecf2fb;font:16px/1.65 system-ui,sans-serif}main{max-width:1440px;margin:auto;padding:32px}h1{font-size:clamp(28px,3.5vw,46px);line-height:1.15;max-width:1000px;letter-spacing:-.025em;margin:12px 0}h2{font-size:21px;margin:0 0 16px}h3{font-size:17px;margin:16px 0 8px}p{margin:10px 0}.intro{color:#b5c5da;max-width:850px;margin-bottom:24px}.eyebrow{color:#79c5d5;letter-spacing:.16em;font-size:14px}.venus-layout{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:20px;align-items:start}.venus-canvas{border-radius:16px;overflow:hidden;background:#000;border:1px solid #33445b;position:sticky;top:20px}.venus-canvas canvas{display:block;touch-action:none;width:100%!important;height:auto!important}.venus-controles,.venus-painel{background:#142136;border:1px solid #2b3d55;border-radius:16px;padding:22px}.venus-painel{margin-top:20px}.venus-controles section+section{border-top:1px solid #30415b;margin-top:18px;padding-top:16px}button,select,input{font:inherit}button,select{background:#213550;color:#fff;border:1px solid #455c79;border-radius:8px;padding:9px 12px;cursor:pointer}button:hover{background:#305173}button:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid #f4bb4d;outline-offset:3px}.venus-botoes{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}label{font-size:14px}.venus-campo{display:block;margin:12px 0}input[type=range]{display:block;width:100%;accent-color:#70c9d9}input[type=checkbox]{accent-color:#70c9d9;margin-right:9px}output{float:right;font-variant-numeric:tabular-nums;color:#8ee0e7}.check{display:block;margin:8px 0}.nota{color:#b5c5da;font-size:14px}.venus-info{display:grid;grid-template-columns:1fr 1fr;gap:20px}.venus-info .venus-painel{min-width:0}pre{white-space:pre-wrap;font:15px/1.9 ui-monospace,monospace;overflow-wrap:anywhere}.formula{background:#0c1829;border-radius:9px;padding:16px;font:16px/1.8 ui-monospace,monospace}li{margin:12px 0}a{color:#8ee0e7}select{width:100%}@media(max-width:850px){main{padding:18px}.venus-layout,.venus-info{grid-template-columns:1fr}.venus-canvas{position:static}}`;
 const root=venusElemento("main",document.body);venusElemento("p",root,"ASTRONOMIA · MODELOS E MOVIMENTO","eyebrow");venusElemento("h1",root,"A órbita de Vênus segundo o modelo geocêntrico");venusElemento("p",root,"Explore como dois movimentos circulares compõem uma trajetória com laços. A Terra permanece na origem e as curvas crescem em sincronia com os astros.","intro");
 const layout=venusElemento("div",root,undefined,"venus-layout");venusHost=venusElemento("div",layout,undefined,"venus-canvas");const controls=venusElemento("aside",layout,undefined,"venus-controles");controls.setAttribute("aria-label","Controles da construção");
 const anim=venusElemento("section",controls);venusElemento("h2",anim,"Percurso");const bs=venusElemento("div",anim,undefined,"venus-botoes");venusUI.reproducao=venusBotao(bs,"Reproduzir",()=>venusEstado.reproduzindo?venusPausar():venusReproduzir());venusBotao(bs,"Reiniciar",venusReiniciar);
 let f=venusCampo(anim,"Parâmetro τ",0,VENUS_CONFIG.parametroMaximo,.1,0,venusIr);venusUI.sliderTau=f.i;venusUI.valorTau=f.o;
 f=venusCampo(anim,"Reprodução",.25,2,.25,1,v=>{venusAvancar(performance.now());venusEstado.velocidade=v;});venusUI.sliderVelocidade=f.i;venusUI.valorVelocidade=f.o;
 venusBotao(anim,"Mostrar fechamento em 16π",()=>venusIr(16*Math.PI));venusBotao(anim,"Mostrar fim em 20π",()=>venusIr(20*Math.PI));venusElemento("p",anim,"τ: 0 a 20π; passo manual 0,1. Em 1×, 80 s de apresentação. Execução única.","nota");
 const cam=venusElemento("section",controls);venusElemento("h3",cam,"Câmera");f=venusCampo(cam,"Zoom",.4,8,.05,1,v=>venusVista.zoom=v);venusUI.zoom=f.i;venusBotao(cam,"Centralizar",venusCentralizar);venusElemento("p",cam,"Arraste para deslocar. Use a roda para ampliar. Clique em um astro para selecioná-lo.","nota");
 const layers=venusElemento("section",controls);venusElemento("h3",layers,"Camadas");venusUI.checks=[];for(const [t,k,owner] of [["Trajetória de Vênus","caminho",venusVista],["Caminho do Sol","solar",venusVista],["Epiciclo instantâneo","mostrarEpiciclo",venusEstado],["Vetores da composição","vetores",venusVista],["Rótulos","rotulos",venusVista],["Eixos","eixos",venusVista],["Grade","grade",venusVista]]){const l=venusElemento("label",layers,undefined,"check"),i=venusElemento("input",l);i.type="checkbox";i.checked=owner[k];l.append(document.createTextNode(t));i.onchange=()=>{owner[k]=i.checked;venusAtualizarDesenho();};venusUI.checks.push({i,k,owner,initial:i.checked});}
 const tools=venusElemento("section",controls);venusElemento("h3",tools,"Cores e ferramentas");const select=venusElemento("select",tools);select.setAttribute("aria-label","Paleta");for(const t of ["Original","Bauhaus","Oceano"]){const o=venusElemento("option",select,t);o.value=t;}select.onchange=()=>{venusVista.paleta=select.value;venusAtualizarDesenho();};const buttons=venusElemento("div",tools,undefined,"venus-botoes");venusBotao(buttons,"Exportar PNG",()=>venusCanvas.elt.toBlob(blob=>{if(!blob)return;const u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download="venus-modelo-geocentrico.png";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);},"image/png"));venusBotao(buttons,"Restaurar",()=>{venusReiniciar();venusEstado.velocidade=1;venusUI.sliderVelocidade.value=1;venusVista.paleta="Original";select.value="Original";venusVista.selecionado="Vênus";for(const c of venusUI.checks){c.i.checked=c.initial;c.owner[c.k]=c.initial;}venusCentralizar();});
 const info=venusElemento("div",root,undefined,"venus-info"),p=venusElemento("section",info,undefined,"venus-painel");venusElemento("h2",p,"Parâmetros e verificações");venusUI.status=venusElemento("p",p);venusUI.resultados=venusElemento("pre",p);
 const sel=venusElemento("section",info,undefined,"venus-painel");venusElemento("h2",sel,"Astro selecionado");const sb=venusElemento("div",sel,undefined,"venus-botoes");for(const n of ["Terra","Sol","Vênus"])venusBotao(sb,n,()=>{venusVista.selecionado=n;venusAtualizarDesenho();});venusUI.selection=venusElemento("pre",sel);
 const math=venusElemento("section",root,undefined,"venus-painel");venusElemento("h2",math,"Dois círculos, uma trajetória");venusElemento("p",math,"S(τ) = (cos τ, sen τ) · V(τ) = S(τ) + 0,72(cos(13τ/8), sen(13τ/8))","formula");venusElemento("p",math,"Os raios e as frequências são fixos: r₁ = 1, r₂ = 0,72, w₁ = 1 e w₂ = 13/8. A velocidade de reprodução modifica apenas a apresentação. τ é adimensional; as distâncias são normalizadas, sem escala orbital física calibrada.");venusElemento("p",math,"A primeira repetição conjunta ocorre em 16π: oito voltas do primeiro movimento e treze do segundo. O limite de apresentação é 20π; após o fechamento, a curva é parcialmente percorrida outra vez. A trajetória usa sempre o intervalo de 0 até τ, inclusive após ajuste manual.");venusElemento("p",math,"Este é um modelo cinemático simplificado de composição de movimentos circulares. Ele não constitui uma simulação gravitacional nem uma reconstrução completa do modelo histórico.","nota");
 const explore=venusElemento("section",root,undefined,"venus-painel");venusElemento("h2",explore,"Propostas de exploração");const ol=venusElemento("ol",explore);for(const t of ["Ative os vetores e o epiciclo. Selecione Sol e Vênus: verifique que |TS| = 1 e |SV| = 0,72 durante todo o percurso.","Mostre o fechamento em 16π e conte os cinco laços. Compare com 20π: o fim da apresentação coincide com o fechamento da curva?","Reproduza e observe o sentido aparente no painel. Relacione a passagem entre avanço e retrogradação ao movimento angular de Vênus visto da Terra.","Compare 0,5× e 2× no mesmo valor de τ. Observe que as posições e as distâncias permanecem iguais, embora a duração da apresentação mude.","Pause, amplie, arraste e troque a paleta. Confira que os valores calculados não mudam: câmera e aparência são independentes do modelo."])venusElemento("li",ol,t);
 venusElemento("a",explore,"Construção original no Desmos").href="https://www.desmos.com/calculator/39c9ec3524";
}
function venusAtualizarPainel(d){const f=x=>x.toFixed(5).replace(".",",");venusUI.sliderTau.value=venusEstado.tau;venusUI.valorTau.value=f(venusEstado.tau);venusUI.valorVelocidade.value=venusEstado.velocidade.toFixed(2)+"×";venusUI.status.textContent=venusEstado.reproduzindo?"Reproduzindo":venusEstado.tau>=VENUS_CONFIG.parametroMaximo?"Percurso concluído":"Pausado";const t=venusEstado.tau,dx=-Math.sin(t)-.72*13/8*Math.sin(13*t/8),dy=Math.cos(t)+.72*13/8*Math.cos(13*t/8),omega=(d.planeta.x*dy-d.planeta.y*dx)/(d.distanciaTerraVenus**2);venusUI.resultados.textContent=`τ = ${f(t)} = ${f(t/Math.PI)}π
r₁ = 1; r₂ = 0,72; w₂ = 1,625
|TS| = ${f(d.distanciaTerraSol)}
|SV| = ${f(d.distanciaSolVenus)}
|TV| = ${f(d.distanciaTerraVenus)}
Raios constantes: ${Math.abs(d.distanciaTerraSol-1)<1e-10&&Math.abs(d.distanciaSolVenus-.72)<1e-10?"OK":"Falha"}
Sentido aparente: ${Math.abs(omega)<1e-6?"estacionário":omega<0?"retrógrado":"direto"}`;const n=venusVista.selecionado,p=n==="Terra"?{x:0,y:0}:n==="Sol"?d.sol:d.planeta;venusUI.selection.textContent=`${n}
x = ${f(p.x)}
y = ${f(p.y)}
Distância à Terra = ${f(Math.hypot(p.x,p.y))}
Unidades normalizadas`;
}
function venusRedimensionar(){const w=Math.max(200,Math.floor(venusHost.clientWidth));resizeCanvas(w,Math.round(w*.908),true);venusAtualizarDesenho();}
function windowResized(){if(venusHost)venusRedimensionar();}
function venusEventos(){const c=venusCanvas.elt;let drag=null;c.addEventListener("pointerdown",e=>{const r=c.getBoundingClientRect();drag={x:e.clientX,y:e.clientY,cx:venusVista.x,cy:venusVista.y,moved:false};c.setPointerCapture(e.pointerId);});c.addEventListener("pointermove",e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>4)drag.moved=true;if(drag.moved){const scale=venusCamera().escala;venusVista.x=drag.cx-dx/scale;venusVista.y=drag.cy+dy/scale;venusAtualizarDesenho();}});c.addEventListener("pointerup",e=>{if(drag&&!drag.moved){const r=c.getBoundingClientRect(),x=(e.clientX-r.left)*width/r.width,y=(e.clientY-r.top)*height/r.height,d=venusGrandezas(venusEstado.tau);for(const [n,p] of [["Sol",d.sol],["Vênus",d.planeta],["Terra",{x:0,y:0}]]){const q=venusTela(p);if(Math.hypot(q.x-x,q.y-y)<(n==="Sol"?28:18)){venusVista.selecionado=n;break;}}venusAtualizarDesenho();}drag=null;});c.addEventListener("pointercancel",()=>drag=null);c.addEventListener("wheel",e=>{e.preventDefault();const r=c.getBoundingClientRect(),x=(e.clientX-r.left)*width/r.width,y=(e.clientY-r.top)*height/r.height,p=venusMundo(x,y);venusVista.zoom=Math.max(.4,Math.min(8,venusVista.zoom*Math.exp(-e.deltaY*.001)));const q=venusMundo(x,y);venusVista.x+=p.x-q.x;venusVista.y+=p.y-q.y;venusUI.zoom.value=venusVista.zoom;venusAtualizarDesenho();},{passive:false});}
function setup(){pixelDensity(1);angleMode(RADIANS);venusCriarInterface();venusCanvas=createCanvas(800,727);venusCanvas.parent(venusHost);venusCanvas.elt.setAttribute("aria-label","Órbita geocêntrica de Vênus; selecione os astros com um clique.");venusGerarCurva();noLoop();venusRedimensionar();venusEventos();}
