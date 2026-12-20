/* TAUTÓCRONA — versão consolidada. Cole em sketch.js.
   Dependência: p5.js em modo global; sem bibliotecas adicionais.
   Fonte: Tautocrona_0.ggb. Modo original + modo físico corrigido.
*/

// 1. CONSTANTES E PARÂMETROS
const QT = Object.freeze({
  g: 9.82, a0: 20, speed0: 0.75, samples: 1000,
  names: ['A', 'B', 'C'],
  starts: [-Math.sqrt(9.82) / 2, -1, -0.6]
});
const qm = { a: QT.a0, curve: [], builds: 0 };
const qs = { mode: 'original', t: -1, time: 0, speed: QT.speed0,
             playing: false, last: null, cycles: 0 };
const qv = { labels: true, axes: false, guides: false, grid:false, zoom:1, panX:0, panY:0, originalView:false,
              selected:"A", thickness:3 };
const qu = {};
let qDrag=null;
let qHost, qCanvas;

// 2. MODELO MATEMÁTICO — coordenadas matemáticas, sem pixels
function qCurve(u, a = qm.a) {
  return { x: a * (2 * u + Math.sin(2 * u)),
           y: -a * (1 + Math.cos(2 * u)) };
}
function qDuration(a = qm.a) {
  return a > 0 ? Math.PI * Math.sqrt(a / QT.g) : null;
}
function qPhysical(u0, seconds, a = qm.a) {
  if (!(a > 0)) return null;
  const T = qDuration(a), tau = Math.max(0, Math.min(T, seconds));
  const w = Math.sqrt(QT.g / (4 * a));
  const s0 = 4 * a * Math.sin(u0);
  // Força o fundo exato em T, sem resíduos de cos(pi/2).
  const s = tau === T ? 0 : s0 * Math.cos(w * tau);
  const sd = -s0 * w * Math.sin(w * tau);
  const u = Math.asin(Math.max(-1, Math.min(1, s / (4 * a))));
  const p = qCurve(u, a);
  const h = p.y + 2 * a;
  return { ...p, u, s, speed: Math.abs(sd),
           energy: sd * sd / 2 + QT.g * h,
           energy0: QT.g * 2 * a * Math.sin(u0) ** 2 };
}
function qParticles() {
  return QT.starts.map(k => {
    if (qs.mode === 'physical') return qPhysical(k, qs.time);
    const u = -k * qs.t;
    return { ...qCurve(u), u };
  });
}
function qAdvanceOriginal(t, seconds, speed) {
  const raw = t + 1 + seconds * speed / 10;
  return { t: -1 + ((raw % 1) + 1) % 1, cycles: Math.floor(raw) };
}

// 3. GERAÇÃO DOS OBJETOS — somente a altera a pista
function qBuild() {
  qm.curve = Array.from({ length: QT.samples + 1 }, (_, i) =>
    qCurve(-Math.PI / 2 + Math.PI * i / QT.samples));
  qm.builds++;
}
function qSetA(value) {
  if (!Number.isFinite(value) || value < 0 || value > 20) {
    qu.message.textContent = 'a deve estar entre 0 e 20, com passo 0,1.';
    return;
  }
  qPause(); qm.a = Math.round(value * 10) / 10;
  qs.time = 0; qBuild(); qUpdate();
}

// 4. TRANSFORMAÇÃO DE COORDENADAS — escala igual nos dois eixos
function qCamera() {
 const a=Math.max(qm.a,1);
 if(qv.originalView)return {cx:1.837770698,cy:-20.4551756245,scale:Math.min(width/276.726516284,height/168.773839967)*qv.zoom};
 return {cx:0,cy:-a,scale:Math.min((width-70)/(2*Math.PI*a),(height-80)/(2.6*a))*qv.zoom};
}
function qScreen(p,cam){return{x:width/2+qv.panX+(p.x-cam.cx)*cam.scale,y:height/2+qv.panY-(p.y-cam.cy)*cam.scale};}
// 5. ANIMAÇÃO — tempo decorrido entre quadros
function qAdvance(now) {
  if (!qs.playing) return;
  if (qs.last !== null) {
    const dt = Math.max(0, now - qs.last) / 1000;
    if (qs.mode === 'original') {
      const next = qAdvanceOriginal(qs.t, dt, qs.speed);
      qs.t = next.t; qs.cycles += next.cycles;
    } else {
      const T = qDuration();
      if (T === null) { qPause(); return; }
      qs.time = Math.min(T, qs.time + dt * qs.speed);
      if (qs.time >= T) qPause();
    }
  }
  qs.last = qs.playing ? now : null;
}
function qPause() {
  qs.playing = false; qs.last = null; noLoop();
}
function qToggle() {
  qAdvance(performance.now());
  if (qs.playing) qPause();
  else {
    if (qs.mode === 'physical' &&
        (qDuration() === null || qs.time >= qDuration())) return;
    qs.playing = true; qs.last = performance.now(); loop();
  }
  qUpdate();
}
function qRestart() {
  qPause();
  if (qs.mode === 'original') { qs.t = -1; qs.cycles = 0; }
  else qs.time = 0;
  qUpdate();
}
function qEnd() {
  qPause();
  if (qs.mode === 'original') qs.t = 0;
  else qs.time = qDuration() ?? 0;
  qUpdate();
}
function qManual(value) {
  if (!Number.isFinite(value)) return;
  qPause();
  if (qs.mode === 'original')
    qs.t = Math.max(-1, Math.min(0, Math.round(value * 10) / 10));
  else {
    const T = qDuration();
    if (T !== null) qs.time = value >= T - 0.05 ? T :
      Math.max(0, Math.min(T, Math.round(value * 10) / 10));
  }
  qUpdate();
}
function qSetSpeed(value) {
  if (!Number.isFinite(value)) return;
  qAdvance(performance.now());
  qs.speed = Math.max(0.1, Math.min(2, Math.round(value * 10) / 10));
  qUpdate();
}

// 6. DESENHO
function setup() {
  qInterface();
  qCanvas = createCanvas(700, 400); qCanvas.parent(qHost);
  qCanvas.elt.setAttribute('aria-label', 'Cicloide invertida com três pontos móveis');
  pixelDensity(1); qBuild(); qResize(); qEvents(); noLoop(); qUpdate();
  document.addEventListener('visibilitychange', () => {
    if (qs.playing) qs.last = performance.now();
  });
}
function draw() { qAdvance(performance.now()); qRender(); qPanel(); }
function qRender() {
  const colors=qColors();
  background('#000000');
  const cam = qCamera(), z = qScreen({x:0,y:0},cam);
  drawingContext.setLineDash([]);
  if(qv.grid)qGrid(cam);
  if (qv.axes) {
    stroke(colors.aux); strokeWeight(1);
    line(0,z.y,width,z.y); line(z.x,0,z.x,height);
  }
  if (qv.guides) {
    stroke(colors.aux); strokeWeight(1); drawingContext.setLineDash([5,5]);
    const bottom = qScreen({x:0,y:-2*qm.a},cam);
    line(z.x,z.y,bottom.x,bottom.y); line(0,z.y,width,z.y);
    drawingContext.setLineDash([]);
  }
  noFill(); stroke(colors.curve); strokeWeight(qv.thickness);
  beginShape();
  for (const p of qm.curve) { const s=qScreen(p,cam); vertex(s.x,s.y); }
  endShape();
  const o=qScreen({x:0,y:-2*qm.a},cam);
  noStroke();fill(colors.text);circle(o.x,o.y,7);
  if(qv.labels){textSize(14);text('O',o.x+9,o.y+20);}
  const particles=qParticles();
  for(let i=0;i<particles.length;i++){
    const p=particles[i]; if(!p)continue;
    const s=qScreen(p,cam);fill(colors.points[i]);circle(s.x,s.y,10);
    if(qv.labels){
      // Rótulos separados quando os três pontos coincidem no fundo.
      const offsets=[[-34,-18],[2,-33],[26,-18]];
      text(QT.names[i],s.x+offsets[i][0],s.y+offsets[i][1]);
    }
  }
  qHighlight(cam);
  fill(colors.text);textSize(13);
  text(qs.mode==='original'?'Original — t sem unidade física':
       'Físico — soltura do repouso',14,23);
  if(qs.mode==='physical'&&qm.a===0)
    text('Use a > 0 no modo físico.',14,45);
}

// 7. INTERFACE E EVENTOS — controles abaixo do canvas
function qEl(tag,parent,text){
  const e=document.createElement(tag);
  if(text!==undefined)e.textContent=text;
  if(parent)parent.appendChild(e);return e;
}
function qSlider(parent,key,label,min,max,step,value,fn){
  const l=qEl('label',parent,label),out=qEl('output',l),input=qEl('input',l);
  Object.assign(input,{type:'range',min,max,step,value});
  input.setAttribute('aria-label',label);input.oninput=()=>fn(Number(input.value));
  input.onkeydown=e=>{
    if(['ArrowLeft','ArrowDown','ArrowRight','ArrowUp','Home','End'].includes(e.key)){
      e.preventDefault();
      const v=e.key==='Home'?Number(input.min):e.key==='End'?Number(input.max):Number(input.value)+(['ArrowLeft','ArrowDown'].includes(e.key)?-.1:.1);
      fn(v);
    }
  };
  qu[key]={l,input,out};
}
function qButton(parent,text,fn){const b=qEl('button',parent,text);b.type='button';b.onclick=fn;return b;}
function qGroup(parent,title){const e=qEl('section',parent);e.className='group';qEl('h3',e,title);return e;}
function qSelect(parent,label,options,value,fn){const l=qEl('label',parent,label);l.className='select-label';const e=qEl('select',l);e.setAttribute('aria-label',label);for(const [v,t] of options){const o=qEl('option',e,t);o.value=v;}e.value=value;e.onchange=()=>fn(e.value);return e;}
function qCheck(parent,key,label){const l=qEl('label',parent);l.className='check';const i=qEl('input',l);i.type='checkbox';i.checked=qv[key];qu[key]=i;l.appendChild(document.createTextNode(label));i.onchange=()=>{qv[key]=i.checked;qUpdate();};}
function qInterface(){
 const style=qEl('style',document.head);style.textContent=QCSS;
 const root=qEl('main',document.body);const head=qEl('header',root);
 qEl('p',head,'MOVIMENTO EM UMA CICLOIDE').className='eyebrow';qEl('h1',head,'Tautócrona — geometria e descida física');
 qEl('p',head,'Três posições iniciais, um mesmo tempo de descida. Compare a animação original com a solução física para partículas soltas do repouso.').className='intro';
 const layout=qEl('div',root);layout.className='layout';
 const visual=qEl('section',layout);visual.className='visual';qHost=qEl('div',visual);qHost.className='canvas-host';
 qEl('p',visual,'Arraste para deslocar, use a roda para ampliar e clique nos pontos para selecioná-los. A câmera preserva as medidas e a proporção geométrica.').className='caption';
 const side=qEl('aside',layout);side.className='panel side';
 let g=qGroup(side,'Modo e modelo');
 qu.mode=qSelect(g,'Modo de movimento',[['original','Reprodução original'],['physical','Descida física corrigida']],qs.mode,v=>{qPause();qs.mode=v;qUpdate();});
 qSlider(g,'a','Escala a',0,20,.1,qm.a,qSetA);
 qEl('p',g,'a ∈ [0,20], passo 0,1. No modo físico: a em metros e g = 9,82 m/s², fixo. Alterar a reinicia o tempo físico.').className='note';
 qu.modeNote=qEl('p',g);qu.modeNote.className='message';
 g=qGroup(side,'Reprodução');let buttons=qEl('div',g);buttons.className='buttons';
 qu.play=qButton(buttons,'Reproduzir',qToggle);qu.play.className='primary';qButton(buttons,'Reiniciar',qRestart);qButton(buttons,'Mostrar chegada',qEnd);
 qSlider(g,'clock','Parâmetro t / tempo físico τ',-1,0,'any',-1,qManual);
 qSlider(g,'speed','Velocidade de apresentação',.1,2,'any',qs.speed,qSetSpeed);
 qEl('p',g,'Passo manual dos controles: 0,1. O valor salvo 0,75 e o tempo final exato são preservados. Alterar o modo pausa e conserva os dois relógios.').className='note';
 g=qGroup(side,'Câmera');qSlider(g,'zoom','Zoom',.2,10,.1,1,v=>{qv.zoom=v;qUpdate();});
 buttons=qEl('div',g);buttons.className='buttons';
 qButton(buttons,'Centralizar',()=>{qv.panX=qv.panY=0;qUpdate();});
 qButton(buttons,'Enquadrar pista',()=>{qv.originalView=false;qv.zoom=1;qv.panX=qv.panY=0;qUpdate();});
 qButton(buttons,'Janela do GeoGebra',()=>{qv.originalView=true;qv.zoom=1;qv.panX=qv.panY=0;qUpdate();});
 qEl('p',g,'Zoom e deslocamento alteram somente a visualização. A pista e os estados calculados permanecem iguais.').className='note';
 g=qGroup(side,'Camadas e aparência');for(const [key,label] of [['labels','Rótulos'],['axes','Eixos'],['grid','Grade'],['guides','Referências auxiliares']])qCheck(g,key,label);
 qSlider(g,'thickness','Espessura da pista (px)',1,5,.1,qv.thickness,v=>{qv.thickness=v;qUpdate();});
 g=qGroup(side,'Ferramentas');buttons=qEl('div',g);buttons.className='buttons';qButton(buttons,'Restaurar configuração',qRestore);qButton(buttons,'Exportar PNG',qExport);
 qu.message=qEl('p',g);qu.message.className='message';qu.message.setAttribute('role','status');
 const dl=qEl('a',g,'Baixar sketch.js completo');dl.href='sketch.js';dl.download='sketch.js';
 const below=qEl('div',root);below.className='below';
 let panel=qEl('section',below);panel.className='panel';qEl('h2',panel,'Parâmetros e resultados');qu.panel=qEl('pre',panel);
 panel=qEl('section',below);panel.className='panel';qEl('h2',panel,'Verificações');qu.checks=qEl('pre',panel);
 panel=qEl('section',below);panel.className='panel wide';qEl('h2',panel,'Objeto selecionado');
 qu.select=qSelect(panel,'Selecionar objeto',[['A','A — ponto inicial superior'],['B','B — ponto intermediário'],['C','C — ponto inicial inferior'],['O','O — fundo da pista'],['curve','Pista cicloidal']],qv.selected,v=>{qv.selected=v;qUpdate();});qu.props=qEl('pre',panel);
 panel=qEl('section',below);panel.className='panel wide';qEl('h2',panel,'Do desenho à propriedade tautócrona');
 qEl('p',panel,'A cicloide invertida tem duas extremidades em y = 0 e um fundo em O = (0,−2a). O desenho espacial representa posições no plano, não um gráfico de posição versus tempo. A pista completa fica visível desde o início.');
 qEl('p',panel,'c(u) = (a(2u + sen 2u), −a(1 + cos 2u)),  −π/2 ≤ u ≤ π/2').className='equation';
 qEl('h3',panel,'O que o modo original mostra');
 qEl('p',panel,'As posições são c(√g t/2), c(t) e c(0,6t), com −1 ≤ t ≤ 0. Elas chegam juntas porque todas as expressões levam a u = 0 no mesmo valor de t. Esse parâmetro não é tempo físico. O modo repete o percurso e salta para as posições iniciais; não representa soltura do repouso sob gravidade.');
 qEl('h3',panel,'A correção física');
 qEl('p',panel,'Considere partículas independentes, sem atrito, sem colisões entre si e sob gravidade uniforme. Os pontos mantêm as posições iniciais do arquivo e são soltos simultaneamente do repouso. No modo físico, adotam-se metros, segundos e g = 9,82 m/s².');
 qEl('p',panel,'s = 4a sen u;   y + 2a = s²/(8a);   d²s/dτ² + (g/(4a))s = 0').className='equation';
 qEl('p',panel,'s(τ) = s₀ cos(√(g/(4a))τ);   u(τ) = arcsen(s(τ)/(4a))').className='equation';
 qEl('p',panel,'O comprimento de arco s, medido a partir do fundo, obedece ao movimento harmônico simples. Como a frequência independe de s₀, o primeiro encontro com o fundo ocorre no mesmo tempo T = π√(a/g). Para a = 20 m, T ≈ 4,483417 s. As velocidades de chegada podem ser diferentes.');
 qEl('p',panel,'A apresentação física encerra no primeiro encontro com o fundo; as partículas chegam com rapidez não nula. O encerramento não simula uma parada física ou um impacto. Use Reiniciar para repetir. Com a = 0, a pista degenera e o modo físico fica indisponível.');
 qEl('p',panel,'No original, velocidade 0,75 corresponde à convenção nominal de uma travessia em cerca de 13,33 s de apresentação. No físico, o fator indica segundos físicos por segundo real. Não compare as durações dos modos como se ambos usassem o mesmo relógio.').className='note';
 panel=qEl('section',below);panel.className='panel wide explore';qEl('h2',panel,'Propostas de exploração');const list=qEl('ol',panel);
 for(const text of [
 'Chegada conjunta: selecione Descida física corrigida, reinicie e reproduza. Observe A, B e C chegando a O no mesmo instante, apesar dos percursos diferentes. Confira T = π√(a/g).',
 'Tempo e escala: compare a = 5 e a = 20 no modo físico. A escala aumenta quatro vezes; investigue por que o tempo de descida dobra. Registre os valores do painel.',
 'Energia e velocidade: selecione A, B e C no mesmo tempo físico. Compare as alturas iniciais e as velocidades de chegada; verifique a conservação de energia por unidade de massa. Mesma chegada temporal não significa mesma velocidade.',
 'Original versus físico: compare os dois modos a partir do início. No modo físico, as partículas saem do repouso; no original, os parâmetros da curva variam linearmente. Explique por que chegar junto, isoladamente, não comprova tautocronia.',
 'Modelo e câmera: pause e selecione um ponto. Altere zoom, deslocamento e espessura. Confirme que posição, tempo de chegada e energia permanecem iguais. Depois teste a = 0 e interprete a degeneração.'
 ])qEl('li',list,text);
 const footer=qEl('footer',root);qEl('p',footer,'Fonte: Tautocrona_0.ggb. p5.js 1.11.13. Exportação PNG inclui somente o canvas, com a câmera e as camadas atuais.');const ref=qEl('a',footer,'Construção original no GeoGebra');ref.href='https://www.geogebra.org/calculator/j2bngeyb';ref.target='_blank';ref.rel='noopener';
}
function qFmt(n,d=3){return n.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});}
function qPanel(){
 const physical=qs.mode==='physical',T=qDuration(),particles=qParticles();
 qu.a.input.value=qm.a;qu.a.out.textContent=qFmt(qm.a,1)+(physical?' m':' u');
 qu.clock.input.min=physical?0:-1;qu.clock.input.max=physical?(T??1):0;qu.clock.input.disabled=physical&&T===null;qu.clock.input.value=physical?qs.time:qs.t;
 qu.clock.out.textContent=qFmt(physical?qs.time:qs.t)+(physical?' s':'');
 qu.speed.input.value=qs.speed;qu.speed.out.textContent=qFmt(qs.speed,2);
 qu.zoom.input.value=qv.zoom;qu.zoom.out.textContent=qFmt(qv.zoom,2)+'×';
 qu.thickness.input.value=qv.thickness;qu.thickness.out.textContent=qFmt(qv.thickness,1)+' px';
 qu.play.textContent=qs.playing?'Pausar':'Reproduzir';qu.play.disabled=physical&&(T===null||qs.time>=T);
 qu.select.value=qv.selected;
 qu.modeNote.textContent=physical?'Modelo físico: soltura do repouso, sem atrito.':'Reprodução original: t é um parâmetro de apresentação.';
 qu.message.textContent=physical&&T===null?'a = 0 degenera a pista. A descida física requer a > 0.':qu.exportMessage||'';
 let text=`${physical?'Descida física corrigida':'Reprodução original'} — ${qs.playing?'Reproduzindo':'Pausado'}\na = ${qFmt(qm.a,1)} ${physical?'m':'u'}; g = 9,82 ${physical?'m/s²':'(valor do arquivo)'}\n`;
 if(physical&&T!==null)text+=`τ = ${qFmt(qs.time)} s; T = ${qFmt(T,6)} s\nApresentação: ${qFmt(qs.speed,2)} s físicos/s real\n`;
 if(!physical)text+=`t = ${qFmt(qs.t)}; ciclos: ${qs.cycles}\nTravessia nominal: ${qFmt(10/qs.speed)} s de apresentação\n`;
 let err=0;
 particles.forEach((p,i)=>{if(!p){text+=`${QT.names[i]}: estado físico indefinido para a = 0\n`;return;}text+=`${QT.names[i]} = (${qFmt(p.x)}; ${qFmt(p.y)}) ${physical?'m':'u'}`;if(physical){text+=`; |v| = ${qFmt(p.speed)} m/s`;err=Math.max(err,Math.abs(p.energy-p.energy0)/p.energy0);}text+='\n';});qu.panel.textContent=text;
 let checks=`Largura da pista: ${qFmt(2*Math.PI*qm.a)} ${physical?'m':'u'}\nProfundidade: ${qFmt(2*qm.a)} ${physical?'m':'u'}\nSimetria: x(−u) = −x(u), y(−u) = y(u)\n`;
 if(physical&&T!==null)checks+=`Erro relativo máximo de energia: ${err.toExponential(2)}\nRapidezes iniciais: 0 m/s\nTempo de chegada de A, B e C: ${qFmt(T,6)} s\n${qs.time>=T?'Chegada comum ao fundo. Use Reiniciar para repetir.':'Três partículas em descida a partir do repouso.'}`;
 else checks+=physical?'A pista degenerada não define uma descida.':'A chegada conjunta foi imposta pelas expressões.\nEste modo não verifica uma lei física de descida.';
 qu.checks.textContent=checks;
 let props='';const i=QT.names.indexOf(qv.selected);
 if(i>=0){const p=particles[i],u0=QT.starts[i],start=qCurve(u0);props=`${QT.names[i]}: u inicial = ${qFmt(u0,6)} rad\nPosição inicial: (${qFmt(start.x)}; ${qFmt(start.y)}) ${physical?'m':'u'}\n`;
  if(p){props+=`Posição atual: (${qFmt(p.x)}; ${qFmt(p.y)}) ${physical?'m':'u'}\nu atual = ${qFmt(p.u,6)} rad\n`;
   if(physical)props+=`s = ${qFmt(p.s)} m\nRapidez = ${qFmt(p.speed)} m/s\nE/m = ${qFmt(p.energy,6)} J/kg\nE inicial/m = ${qFmt(p.energy0,6)} J/kg`;
   else {const k=-u0;props+=`Derivada em relação ao parâmetro: dP/dt = (${qFmt(4*qm.a*k*Math.cos(p.u)**2)}; ${qFmt(4*qm.a*k*Math.sin(p.u)*Math.cos(p.u))}) u\nA derivada não é apresentada como velocidade física.`;}
  }else props+='Estado físico indisponível para a = 0.';
 }else if(qv.selected==='O')props=`O = (0; ${qFmt(-2*qm.a)}) ${physical?'m':'u'}\nFundo da pista; ponto de encontro. Não é uma partícula móvel.`;
 else props=`Domínio: −π/2 ≤ u ≤ π/2\nExtremo esquerdo: (−πa; 0)\nExtremo direito: (πa; 0)\nComprimento do arco completo: ${qFmt(8*qm.a)} ${physical?'m':'u'}\nRepresentação por ${QT.samples} segmentos.`;
 qu.props.textContent=props;
}
function qUpdate(){qPanel();if(!qs.playing)redraw();}
function qRestore(){
 qPause();qm.a=QT.a0;Object.assign(qs,{mode:'original',t:-1,time:0,speed:QT.speed0,cycles:0});
 Object.assign(qv,{labels:true,axes:false,guides:false,grid:false,zoom:1,panX:0,panY:0,originalView:false,selected:'A',thickness:3});
 for(const k of ['labels','axes','guides','grid'])qu[k].checked=qv[k];qu.mode.value=qs.mode;qu.exportMessage='';qBuild();qUpdate();
}
function qResize(){const w=Math.max(260,Math.floor(qHost.clientWidth));resizeCanvas(w,Math.max(300,Math.round(w*.64)));}
function windowResized(){qResize();qUpdate();}
function qColors(){
 // Oceano
 return {curve:'#4fcedc',points:['#ffa86c','#bd97f3','#4fcedc'],text:'#e8edf5',aux:'#75899b'};
}
function qGrid(cam){const step=10**Math.floor(Math.log10(70/cam.scale)),spacing=step*cam.scale,z=qScreen({x:0,y:0},cam);stroke(qColors().aux);strokeWeight(.5);for(let x=((z.x%spacing)+spacing)%spacing;x<width;x+=spacing)line(x,0,x,height);for(let y=((z.y%spacing)+spacing)%spacing;y<height;y+=spacing)line(0,y,width,y);}
function qHighlight(cam){let p=qv.selected==='O'?{x:0,y:-2*qm.a}:qParticles()[QT.names.indexOf(qv.selected)];if(!p)return;const s=qScreen(p,cam);noFill();stroke(qColors().text);strokeWeight(1.5);circle(s.x,s.y,19);noStroke();}
function qEvents(){
 const el=qCanvas.elt;el.tabIndex=0;el.style.touchAction='none';const point=e=>{const r=el.getBoundingClientRect();return{x:(e.clientX-r.left)*width/r.width,y:(e.clientY-r.top)*height/r.height};};
 el.addEventListener('pointerdown',e=>{if(e.button!==0)return;const p=point(e);qDrag={...p,x0:qv.panX,y0:qv.panY};el.setPointerCapture(e.pointerId);});
 el.addEventListener('pointermove',e=>{if(!qDrag)return;const p=point(e);qv.panX=qDrag.x0+p.x-qDrag.x;qv.panY=qDrag.y0+p.y-qDrag.y;qUpdate();});
 el.addEventListener('pointerup',e=>{if(!qDrag)return;const p=point(e),small=Math.hypot(p.x-qDrag.x,p.y-qDrag.y)<4;qDrag=null;if(small){const cam=qCamera(),pts=qParticles();let best=12,id=null;for(let i=0;i<pts.length;i++){if(!pts[i])continue;const s=qScreen(pts[i],cam),d=Math.hypot(s.x-p.x,s.y-p.y);if(d<best){best=d;id=QT.names[i];}}const o=qScreen({x:0,y:-2*qm.a},cam);if(id===null&&Math.hypot(o.x-p.x,o.y-p.y)<12)id='O';if(id!==null)qv.selected=id;qUpdate();}});
 el.addEventListener('pointercancel',()=>qDrag=null);
 el.addEventListener('wheel',e=>{e.preventDefault();const p=point(e),old=qv.zoom;qv.zoom=Math.max(.2,Math.min(10,old*Math.exp(-e.deltaY*.001)));const f=qv.zoom/old;qv.panX=p.x-width/2-f*(p.x-width/2-qv.panX);qv.panY=p.y-height/2-f*(p.y-height/2-qv.panY);qUpdate();},{passive:false});
 el.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='p'){e.preventDefault();qToggle();}if(e.key.toLowerCase()==='s'){e.preventDefault();qExport();}});
}
function qExport(){qRender();qCanvas.elt.toBlob(blob=>{if(!blob){qu.exportMessage='Não foi possível gerar o PNG.';qUpdate();return;}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`tautocrona-${qs.mode}.png`;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);qu.exportMessage='PNG exportado com a câmera e as camadas atuais.';qUpdate();},'image/png');}
const QCSS=`
*{box-sizing:border-box}body{margin:0;background:#000000;color:#eaf0f5;font:16px/1.6 system-ui,sans-serif}main{max-width:1440px;margin:auto;padding:36px 30px 48px}header{max-width:1050px;margin-bottom:28px}.eyebrow{font-size:13px;letter-spacing:.16em;color:#7fd8c7;margin:0 0 10px}h1{font-size:clamp(28px,3.4vw,44px);line-height:1.18;letter-spacing:-.035em;margin:0 0 16px}.intro{font-size:18px;color:#b9cbd9;margin:0;max-width:850px}.layout{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:24px;align-items:start}.visual{position:sticky;top:22px;min-width:0}.canvas-host{width:100%;border:1px solid #304252;border-radius:14px;overflow:hidden;background:black}.canvas-host canvas{display:block;max-width:100%;height:auto}.caption{font-size:14px;color:#a9bece;margin:12px 0}.panel{border:1px solid #304252;background:#14212d;border-radius:14px;padding:22px;min-width:0}.side{padding:22px}.group+.group{border-top:1px solid #304252;margin-top:22px;padding-top:22px}h2{font-size:21px;margin:0 0 14px}h3{font-size:17px;margin:0 0 15px}.group>label:not(.check):not(.select-label){display:block;font-size:14px;margin:16px 0}output{float:right;color:#89e0ca;font-variant-numeric:tabular-nums}input[type=range]{display:block;width:100%;accent-color:#61d2b5;margin-top:11px}.buttons{display:flex;flex-wrap:wrap;gap:9px;margin:14px 0}button,select{border:1px solid #536e82;background:#22394d;color:#f1f5f9;border-radius:8px;padding:9px 11px;font:inherit;font-size:14px;min-height:43px}button{cursor:pointer}button:hover{background:#31536d}button.primary{background:#176e60;border-color:#42bd9b}button:disabled{opacity:.5;cursor:default}button:focus-visible,input:focus-visible,select:focus-visible,a:focus-visible,canvas:focus-visible{outline:3px solid #ffd27a;outline-offset:3px}.check{display:flex;gap:9px;font-size:14px;align-items:center;margin:9px 0}.check input{width:17px;height:17px;accent-color:#61d2b5}.note{font-size:14px;color:#b4c5d4;line-height:1.6}.select-label{display:block;font-size:14px;margin-top:12px}select{display:block;width:100%;margin-top:7px;appearance:none;padding-right:30px;background-image:linear-gradient(45deg,transparent 50%,#d7e2ed 50%),linear-gradient(135deg,#d7e2ed 50%,transparent 50%);background-position:calc(100% - 17px) 50%,calc(100% - 12px) 50%;background-size:5px 5px;background-repeat:no-repeat}.message{color:#ffd095;font-size:14px}.below{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:24px}.wide{grid-column:1/-1}pre{font:15px/1.8 system-ui,sans-serif;white-space:pre-wrap;overflow-wrap:anywhere;margin:0;font-variant-numeric:tabular-nums}.equation{font:17px/1.8 ui-monospace,monospace;color:#a8ebdc;overflow-wrap:anywhere}.explore li{margin:12px 0;padding-left:5px}a{color:#9edfd4}footer{color:#a9bece;font-size:14px;margin-top:25px}@media(max-width:900px){main{padding:24px 16px 40px}.layout{grid-template-columns:1fr}.visual{position:static}.below{grid-template-columns:1fr}.wide{grid-column:auto}}`;
