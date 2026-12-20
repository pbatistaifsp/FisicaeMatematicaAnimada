/* TROCOIDE — versão consolidada. Cole todo este arquivo em sketch.js.
   Dependência: p5.js em modo global; DOM nativo, sem p5.sound.
   Fonte: Trochoid_0.ggb. Comprimentos em u; theta em radianos.
*/

// 1. CONSTANTES E PARÂMETROS
const TC = Object.freeze({
  min: -Math.PI, max: 5 * Math.PI, samples: 1600,
  a0: 10, v0: 15.2, theta0: 3.6584073464000006,
  speed0: 0.75, nominalCycle: 10,
  view: { xmin: -95.83995680694217, xmax: 310.3495929853326,
          ymin: -204.97087469825493, ymax: 100.37893494524083 }
});
const tm = { a: TC.a0, v: TC.v0, curve: [], builds: 0 };
const ta = { theta: TC.theta0, playing: false, speed: TC.speed0,
             last: null, cycles: 0 };
const tv = { progressive: false, guides: true, baseline: true,
             axes: false, labels: true, fitted: true, grid: false, outer: true,
             radiusLine: false, zoom: 1, panX: 0, panY: 0,
              selected: "A" };
const tu = {};
let tDrag = null;
let tCanvas, tHost;

// 2. MODELO MATEMÁTICO — nenhuma coordenada em pixels
function tPoint(q, a = tm.a, v = tm.v) {
  return { x: v * q + a * Math.sin(q), y: a * Math.cos(q) };
}
function tCenter(q, v = tm.v) { return { x: v * q, y: 0 }; }
function tAdvanceValue(q, seconds, speed) {
  const span = TC.max - TC.min;
  const raw = q - TC.min + seconds * span * speed / TC.nominalCycle;
  return { theta: TC.min + ((raw % span) + span) % span,
           cycles: Math.floor(raw / span) };
}
function tKind(a, v) {
  if (a === 0) return v === 0 ? 'Ponto fixo' : 'Reta';
  if (v === 0) return 'Circunferência';
  if (Math.abs(Math.abs(v) - a) < 1e-9) return 'Cicloide com cúspides';
  return Math.abs(v) > a ? 'Trocoide encurtada' : 'Trocoide alongada, com laços';
}

// 3. GERAÇÃO DOS OBJETOS — depende somente de a e v
function tBuild() {
  tm.curve = Array.from({ length: TC.samples + 1 }, (_, i) => {
    const q = TC.min + (TC.max - TC.min) * i / TC.samples;
    return { q, ...tPoint(q) };
  });
  tm.bounds = { min: Math.min(...tm.curve.map(p => p.x)),
                max: Math.max(...tm.curve.map(p => p.x)) };
  tm.builds++;
}
function tChangeModel(key, value) {
  const lo = key === 'a' ? 0 : -30, hi = key === 'a' ? 10 : 30;
  if (!Number.isFinite(value) || value < lo || value > hi) {
    tu.message.textContent = `${key}: use valores entre ${lo} e ${hi}.`;
    return;
  }
  tAdvance(performance.now());
  tm[key] = Math.round(value * 10) / 10;
  tBuild();
  tu.message.textContent = '';
  tRefresh();
}

// 4. TRANSFORMAÇÃO ENTRE COORDENADAS MATEMÁTICAS E TELA
function tCamera() {
  const b = TC.view;
  let cx = (b.xmin + b.xmax) / 2, cy = (b.ymin + b.ymax) / 2;
  let sx = b.xmax - b.xmin, sy = b.ymax - b.ymin;
  if (tv.fitted) {
    cx = (tm.bounds.min + tm.bounds.max) / 2;
    cy = 0;
    // Inclui a trajetória e os círculos em qualquer fase.
    sx = Math.abs(tm.v) * (TC.max - TC.min) + 3 * tm.a;
    sy = Math.max(3 * tm.a, 2 * (tm.a + 5));
    sx = Math.max(20, sx) * 1.12; sy = Math.max(20, sy) * 1.12;
  }
  return { cx, cy, scale: Math.min(width / sx, height / sy) * tv.zoom };
}
function tScreen(p, cam) {
  return { x: width / 2 + tv.panX + (p.x - cam.cx) * cam.scale,
           y: height / 2 + tv.panY - (p.y - cam.cy) * cam.scale };
}

// 5. ANIMAÇÃO — tempo decorrido, independente da taxa de quadros
function tAdvance(now) {
  if (!ta.playing) return;
  if (ta.last !== null) {
    const next = tAdvanceValue(ta.theta, Math.max(0, now - ta.last) / 1000, ta.speed);
    ta.theta = next.theta; ta.cycles += next.cycles;
  }
  ta.last = now;
}
function tToggle() {
  tAdvance(performance.now());
  ta.playing = !ta.playing;
  ta.last = ta.playing ? performance.now() : null;
  if (ta.playing) loop(); else noLoop();
  tRefresh();
}
function tRestart() {
  ta.playing = false; ta.theta = TC.min; ta.last = null; ta.cycles = 0;
  noLoop(); tRefresh();
}
function tManual(value) {
  if (!Number.isFinite(value)) return;
  // Passo 0,1 ancorado em -pi, com acesso exato a ambos os extremos.
  let q = value >= TC.max - 0.05 ? TC.max :
          TC.min + Math.round((value - TC.min) / 0.1) * 0.1;
  ta.theta = Math.max(TC.min, Math.min(TC.max, q));
  ta.playing = false; ta.last = null; ta.cycles = 0;
  noLoop(); tRefresh();
}
function tSetSpeed(value) {
  if (!Number.isFinite(value) || value < 0.05 || value > 2) return;
  tAdvance(performance.now()); ta.speed = value; tRefresh();
}

// 6. DESENHO
function setup() {
  tInterface();
  tCanvas = createCanvas(600, 450);
  tCanvas.parent(tHost);
  tCanvas.elt.setAttribute('aria-label', 'Construção geométrica de uma trocoide');
  pixelDensity(1);
  tBuild(); tResize(); tEvents(); noLoop(); tRefresh();
  document.addEventListener('visibilitychange', () => {
    // Ao voltar à aba, retoma sem somar o tempo em segundo plano.
    if (ta.playing) ta.last = performance.now();
  });
}
function draw() {
  tAdvance(performance.now());
  tRender(); tPanel();
}
function tLine(p, q, cam) {
  const u = tScreen(p, cam), v = tScreen(q, cam);
  line(u.x, u.y, v.x, v.y);
}
function tRender() {
  const colors = tColors();
  background('#000000');
  const cam = tCamera(), A = tPoint(ta.theta), O = tCenter(ta.theta);
  const o = tScreen(O, cam), a = tScreen(A, cam);
  drawingContext.setLineDash([]);
  if (tv.grid) tGrid(cam);
  if (tv.radiusLine) {
    stroke(colors.aux); strokeWeight(1);
    const y = tScreen({x:0,y:-tm.a},cam).y; line(0,y,width,y);
  }
  if (tv.axes) {
    stroke(colors.aux); strokeWeight(1);
    const z = tScreen({x: 0, y: 0}, cam);
    line(0, z.y, width, z.y); line(z.x, 0, z.x, height);
  }
  if (tv.baseline) {
    const y = tScreen({ x: 0, y: -tm.a - 5 }, cam).y;
    stroke(colors.aux); strokeWeight(1); line(0, y, width, y);
  }
  // Trajetória completa ou prefixo sincronizado; sem histórico por quadros.
  noFill(); stroke(colors.curve); strokeWeight(2);
  beginShape();
  for (const p of tm.curve) {
    if (tv.progressive && p.q > ta.theta) break;
    const s = tScreen(p, cam); vertex(s.x, s.y);
  }
  if (tv.progressive) vertex(a.x, a.y); // extremo exatamente em A(theta)
  endShape();
  if ((tv.guides || tv.outer) && tm.a > 0) {
    stroke(colors.circle); strokeWeight(1); noFill();
    if(tv.outer) circle(o.x, o.y, 3 * tm.a * cam.scale);
    drawingContext.setLineDash([6, 5]);
    if(tv.guides) circle(o.x, o.y, 2 * tm.a * cam.scale);
    drawingContext.setLineDash([]);
  }
  // Vetor BA = OA e sua seta; distância nula não produz seta.
  stroke(colors.vector); strokeWeight(1.5);
  tLine(O, A, cam);
  if (tm.a > 0) {
    const angle = Math.atan2(a.y - o.y, a.x - o.x);
    const head = Math.min(9, tm.a * cam.scale * 0.35);
    for (const sign of [-1, 1])
      line(a.x, a.y, a.x - head * Math.cos(angle + sign * 0.45),
           a.y - head * Math.sin(angle + sign * 0.45));
  }
  noStroke(); fill(colors.point);
  circle(o.x, o.y, 5); circle(a.x, a.y, 8);
  if (tv.labels) {
    textSize(13); text('O = B', o.x + 8, o.y + 17);
    text('A', a.x + 8, a.y - 8);
  }
  tHighlight(cam, A, O);
  fill(colors.text); textSize(13);
  text(`theta = ${tFmt(ta.theta, 4)} rad | ${tv.progressive ? 'trajetória progressiva' : 'trajetória completa'}`, 12, 21);
}

// 7. INTERFACE E EVENTOS — controles abaixo do canvas
function tEl(tag, parent, text, cls) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  if (parent) parent.appendChild(e);
  return e;
}
function tSlider(parent, key, title, min, max, step, value, callback) {
  const l = tEl('label', parent, undefined, 'tc-slider');
  tEl('span', l, title); const out = tEl('output', l);
  const input = tEl('input', l);
  Object.assign(input, { type: 'range', min, max, step, value });
  input.setAttribute('aria-label', title);
  input.addEventListener('input', () => callback(Number(input.value)));
  tu[key] = { input, out };
}
function tButton(parent, text, fn) {
  const b = tEl('button', parent, text); b.type = 'button'; b.onclick = fn;
  return b;
}
function tCheck(parent, text, key) {
  const l = tEl('label', parent, undefined, 'tc-check');
  const input = tEl('input', l); input.type = 'checkbox'; input.checked = tv[key];
  l.appendChild(document.createTextNode(text));
  input.onchange = () => { tv[key] = input.checked; tRefresh(); };
  tu[key] = input;
}
function tInterface() {
  const style=tEl('style',document.head); style.textContent=TCSS;
  const root=tEl('main',document.body);
  const head=tEl('header',root);
  tEl('p',head,'GEOMETRIA EM MOVIMENTO','eyebrow');
  tEl('h1',head,'Trocoide — translação e movimento circular');
  tEl('p',head,'Explore como a combinação de uma translação com uma rotação produz curvas com laços, cúspides ou arcos suaves.','intro');
  const layout=tEl('div',root,undefined,'layout');
  const visual=tEl('section',layout,undefined,'visual');
  tHost=tEl('div',visual,undefined,'canvas-host');
  tEl('p',visual,'Arraste para deslocar; use a roda para ampliar. Clique em um objeto para selecioná-lo. As medidas continuam em unidades geométricas u.','caption');
  const side=tEl('aside',layout,undefined,'panel side');
  let g=tGroup(side,'Modelo geométrico');
  tSlider(g,'a','Distância a (u)',0,10,.1,tm.a,v=>tChangeModel('a',v));
  tSlider(g,'v','Translação v (u/rad)',-30,30,.1,tm.v,v=>tChangeModel('v',v));
  tEl('p',g,'a: 0 a 10 u. v: −30 a 30 u/rad. Passo 0,1. Alterar v muda a curva, não a rapidez de reprodução.','note');
  g=tGroup(side,'Animação e trajetória');
  let buttons=tEl('div',g,undefined,'buttons');
  tu.play=tButton(buttons,'Reproduzir',tToggle);tu.play.className='primary';
  tButton(buttons,'Reiniciar',tRestart);
  tSlider(g,'theta','Parâmetro θ (rad)',TC.min,TC.max,'any',ta.theta,tManual);
  tSlider(g,'speed','Velocidade de apresentação',.05,2,.05,ta.speed,tSetSpeed);
  tCheck(g,'Crescimento progressivo sincronizado','progressive');
  tEl('p',g,'θ ∈ [−π, 5π]; passo manual 0,1 rad e extremos exatos. Velocidade inicial 0,75. Reiniciar pausa em −π. A trajetória progressiva recomeça a cada ciclo.','note');
  g=tGroup(side,'Câmera');
  tSlider(g,'zoom','Zoom',.1,12,.05,1,v=>{tv.zoom=v;tRefresh();});
  buttons=tEl('div',g,undefined,'buttons');
  tButton(buttons,'Centralizar',()=>{tv.panX=tv.panY=0;tRefresh();});
  tButton(buttons,'Enquadrar tudo',()=>{tv.fitted=true;tv.zoom=1;tv.panX=tv.panY=0;tRefresh();});
  tButton(buttons,'Janela do GeoGebra',()=>{tv.fitted=false;tv.zoom=1;tv.panX=tv.panY=0;tRefresh();});
  tEl('p',g,'Zoom e deslocamento modificam somente a visualização. O enquadramento inicial mostra toda a construção.','note');
  g=tGroup(side,'Camadas e cores');
  for(const [label,key] of [['Círculo de raio a','guides'],['Círculo de raio 1,5a','outer'],['Reta g = −a − 5','baseline'],['Reta r = −a','radiusLine'],['Eixos','axes'],['Grade','grid'],['Rótulos','labels']])tCheck(g,label,key);
  g=tGroup(side,'Ferramentas');buttons=tEl('div',g,undefined,'buttons');
  tButton(buttons,'Restaurar configuração',tRestore);tButton(buttons,'Exportar PNG',tExport);
  tu.message=tEl('p',g,'','message');tu.message.setAttribute('role','status');
  const download=tEl('a',g,'Baixar sketch.js completo');download.href='sketch.js';download.download='sketch.js';
  const below=tEl('div',root,undefined,'below');
  let panel=tEl('section',below,undefined,'panel');tEl('h2',panel,'Parâmetros e estado');tu.panel=tEl('pre',panel);
  panel=tEl('section',below,undefined,'panel');tEl('h2',panel,'Verificações');tu.checks=tEl('pre',panel);
  panel=tEl('section',below,undefined,'panel wide');tEl('h2',panel,'Objeto selecionado');
  tu.select=tSelect(panel,'Selecionar objeto',['A — ponto gerador','O — centro móvel','u — vetor OA','e — círculo de raio a','f — círculo de raio 1,5a','d — trajetória completa'],'A — ponto gerador',v=>{tv.selected=v[0];tRefresh();});
  tu.props=tEl('pre',panel);
  panel=tEl('section',below,undefined,'panel wide');tEl('h2',panel,'Como a curva é construída');
  tEl('p',panel,'O centro O percorre uma reta horizontal. O ponto A gira no sentido horário em torno dele, mantendo a distância a. O parâmetro θ está em radianos; o tempo real serve apenas para apresentar o movimento.');
  tEl('p',panel,'O(θ) = (vθ, 0)     A(θ) = (vθ + a sen θ, a cos θ)','equation');
  tEl('p',panel,'A − O = (a sen θ, a cos θ)     |OA| = a','equation');
  tEl('p',panel,'A trajetória cobre −π ≤ θ ≤ 5π, equivalentes a três voltas do vetor. Na opção completa, toda a curva fica visível. Na progressiva, aparece apenas o trecho até θ; o extremo coincide com A, inclusive ao ajustar o controle manual. O retorno ao início produz um salto de −6πv na posição horizontal.');
  tEl('p',panel,'Para v ≠ 0: |v| > a produz a trocoide encurtada; |v| = a > 0, a cicloide com cúspides; 0 < |v| < a, a trocoide alongada. v = 0 gera uma circunferência; a = 0 gera uma reta ou um ponto.');
  tEl('p',panel,'As circunferências de raios a e 1,5a e a reta g = −a − 5 foram preservadas do arquivo. Elas não impõem rolamento sem deslizamento. A roda externa só é tangente a g quando a = 10; seu raio só coincide com a magnitude da translação por radiano quando |v| = 1,5a.');
  tEl('p',panel,'A velocidade de apresentação usa a referência nominal do GeoGebra: uma travessia leva 10/s segundos. Inicialmente s = 0,75, cerca de 13,33 s. Isso não define uma velocidade física para v.','note');
  panel=tEl('section',below,undefined,'panel wide explore');tEl('h2',panel,'Propostas de exploração');const list=tEl('ol',panel);
  for(const text of [
   'Tipos de curva: fixe a = 5 e compare v = 10, 5 e 2. Observe arcos suaves, cúspides e laços. Relacione a forma com |v|/a; depois compare v e −v.',
   'Distância constante: selecione A e varie θ, pausando em diferentes posições. Confira |OA| = a e a soma dos quadrados das componentes relativas. Teste também a = 0.',
   'Translação por volta: fixe a e v, escolha dois valores de θ separados por 2π e compare as coordenadas. Investigue Δx = 2πv e Δy = 0.',
   'Trajetória e reprodução: ative o crescimento progressivo, reinicie e reproduza. Compare velocidades 0,50 e 1,00. Observe que o tempo de travessia muda, mas a curva e a posição para o mesmo θ permanecem iguais.',
   'Modelo e câmera: pause e selecione um círculo. Altere zoom e deslocamento. Verifique que centro, raio e área não mudam. Compare a tangência do círculo externo à reta g com a = 10 e a = 5.'
  ])tEl('li',list,text);
  const footer=tEl('footer',root);tEl('p',footer,'Base matemática: Trochoid_0.ggb. p5.js 1.11.13. PNG contém apenas o canvas, com a câmera e as camadas atuais.');
  const link=tEl('a',footer,'Construção original no GeoGebra');link.href='https://www.geogebra.org/calculator/nssbfsnk';link.target='_blank';link.rel='noopener';
}
function tGroup(parent,title){const g=tEl('section',parent,undefined,'group');tEl('h3',g,title);return g;}
function tSelect(parent,title,options,value,fn){const l=tEl('label',parent,title,'select-label'),e=tEl('select',l);for(const x of options)tEl('option',e,x).value=x;e.value=value;e.onchange=()=>fn(e.value);return e;}
function tFmt(n, digits = 2) {
  return n.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
function tPanel() {
 const A=tPoint(ta.theta),O=tCenter(ta.theta),err=Math.abs(Math.hypot(A.x-O.x,A.y)-tm.a);
 for(const k of ['a','v']){tu[k].input.value=tm[k];tu[k].out.textContent=tFmt(tm[k],1);}
 tu.theta.input.value=ta.theta;tu.theta.out.textContent=tFmt(ta.theta,4);
 tu.speed.input.value=ta.speed;tu.speed.out.textContent=tFmt(ta.speed,2);
 tu.zoom.input.value=tv.zoom;tu.zoom.out.textContent=tFmt(tv.zoom,2)+'×';
 tu.play.textContent=ta.playing?'Pausar':'Reproduzir';
 tu.panel.textContent=`${tKind(tm.a,tm.v)}\n${ta.playing?'Reproduzindo':'Pausado'}; ciclos concluídos: ${ta.cycles}\na = ${tFmt(tm.a,1)} u; v = ${tFmt(tm.v,1)} u/rad\nθ = ${tFmt(ta.theta,4)} rad\nA = (${tFmt(A.x)}, ${tFmt(A.y)}) u\nO = (${tFmt(O.x)}, 0) u\nTranslação por volta: ${tFmt(2*Math.PI*tm.v)} u\nTravessia nominal: ${tFmt(10/ta.speed)} s de apresentação`;
 tu.checks.textContent=`|OA| = ${tFmt(Math.hypot(A.x-O.x,A.y),6)} u\nErro em |OA| = a: ${err.toExponential(2)} u\nRaio externo = ${tFmt(1.5*tm.a)} u\nDistância do centro à reta g: ${tFmt(tm.a+5)} u\nDiferença de tangência: ${tFmt(Math.abs(.5*tm.a-5))} u\n|v| − raio externo: ${tFmt(Math.abs(tm.v)-1.5*tm.a)} u\nRetorno do ciclo: salto horizontal de ${tFmt(-6*Math.PI*tm.v)} u`;
 const names={'A':'A — ponto gerador','O':'O — centro móvel','u':'u — vetor OA','e':'e — círculo de raio a','f':'f — círculo de raio 1,5a','d':'d — trajetória completa'};
 tu.select.value=names[tv.selected];
 let props='';const r=tv.selected==='f'?1.5*tm.a:tm.a;
 if(tv.selected==='A')props=`A = (${tFmt(A.x,5)}, ${tFmt(A.y,5)}) u\nPosição relativa: (${tFmt(A.x-O.x,5)}, ${tFmt(A.y,5)}) u\nDistância ao centro: ${tFmt(tm.a)} u\ndA/dθ = (${tFmt(tm.v+tm.a*Math.cos(ta.theta))}, ${tFmt(-tm.a*Math.sin(ta.theta))}) u/rad`;
 if(tv.selected==='O')props=`O = B = (${tFmt(O.x,5)}, 0) u\ndO/dθ = (${tFmt(tm.v)}, 0) u/rad`;
 if(tv.selected==='u')props=`OA = (${tFmt(A.x-O.x,5)}, ${tFmt(A.y,5)}) u\nMódulo: ${tFmt(tm.a)} u; sentido horário para θ crescente.`;
 if(['e','f'].includes(tv.selected))props=`Centro: (${tFmt(O.x,5)}, 0) u\nRaio: ${tFmt(r)} u\nComprimento: ${tFmt(2*Math.PI*r)} u\nÁrea: ${tFmt(Math.PI*r*r)} u²${r===0?' — círculo degenerado em um ponto.':''}`;
 if(tv.selected==='d'){const P=tPoint(TC.min),Q=tPoint(TC.max);props=`Domínio original: [−π, 5π] rad\nInício: (${tFmt(P.x)}, ${tFmt(P.y)}) u\nFim: (${tFmt(Q.x)}, ${tFmt(Q.y)}) u\nTipo: ${tKind(tm.a,tm.v)}\nVisualização atual: ${tv.progressive?'prefixo até θ':'curva completa'}`;}
 tu.props.textContent=props;
}
function tRefresh(){tPanel();if(!ta.playing)redraw();}
function tRestore(){
 ta.playing=false;ta.theta=TC.theta0;ta.speed=TC.speed0;ta.last=null;ta.cycles=0;tm.a=TC.a0;tm.v=TC.v0;
 Object.assign(tv,{progressive:false,guides:true,baseline:true,axes:false,labels:true,fitted:true,grid:false,outer:true,radiusLine:false,zoom:1,panX:0,panY:0,selected:'A'});
 for(const k of ['progressive','guides','baseline','axes','labels','grid','outer','radiusLine'])tu[k].checked=tv[k];
 tu.message.textContent='';tBuild();noLoop();tRefresh();
}
function tResize(){const w=Math.max(240,Math.floor(tHost.clientWidth)),h=Math.max(280,Math.round(w*.84));resizeCanvas(w,h);}
function windowResized(){tResize();tRefresh();}
function tColors(){
 // Oceano
 return {curve:'#4fcedc',circle:'#bd97f3',point:'#4fcedc',vector:'#ffa86c',text:'#e8edf5',aux:'#75899b'};
}
function tGrid(cam){
 const step=10**Math.floor(Math.log10(70/cam.scale)),spacing=step*cam.scale,c=tColors();stroke(c.aux);strokeWeight(.5);
 const z=tScreen({x:0,y:0},cam),dx=((z.x%spacing)+spacing)%spacing,dy=((z.y%spacing)+spacing)%spacing;
 for(let x=dx;x<width;x+=spacing)line(x,0,x,height);for(let y=dy;y<height;y+=spacing)line(0,y,width,y);
}
function tHighlight(cam,A,O){
 const k=tv.selected,a=tScreen(A,cam),o=tScreen(O,cam),c=tColors();noFill();stroke(c.point);strokeWeight(2.5);
 if(k==='A')circle(a.x,a.y,17);if(k==='O')circle(o.x,o.y,16);
 if(k==='u')tLine(O,A,cam);
 if(k==='e'&&tv.guides)circle(o.x,o.y,2*tm.a*cam.scale);
 if(k==='f'&&tv.outer)circle(o.x,o.y,3*tm.a*cam.scale);
 noStroke();
}
function tSegmentDistance(p,a,b){const dx=b.x-a.x,dy=b.y-a.y,l=dx*dx+dy*dy;if(l===0)return Math.hypot(p.x-a.x,p.y-a.y);const q=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/l));return Math.hypot(p.x-a.x-q*dx,p.y-a.y-q*dy);}
function tPick(p){
 const cam=tCamera(),A=tScreen(tPoint(ta.theta),cam),O=tScreen(tCenter(ta.theta),cam),dist=q=>Math.hypot(p.x-q.x,p.y-q.y);
 if(dist(A)<12)tv.selected='A';else if(dist(O)<12)tv.selected='O';else if(tSegmentDistance(p,O,A)<8)tv.selected='u';
 else if(tv.guides&&Math.abs(dist(O)-tm.a*cam.scale)<8)tv.selected='e';else if(tv.outer&&Math.abs(dist(O)-1.5*tm.a*cam.scale)<8)tv.selected='f';
 else {let best=Infinity;for(let i=1;i<tm.curve.length;i++){if(tv.progressive&&tm.curve[i-1].q>ta.theta)break;const a=tScreen(tm.curve[i-1],cam),b=tScreen(tv.progressive&&tm.curve[i].q>ta.theta?tPoint(ta.theta):tm.curve[i],cam);best=Math.min(best,tSegmentDistance(p,a,b));}if(best<8)tv.selected='d';}
 tRefresh();
}
function tEvents(){
 const el=tCanvas.elt;el.style.touchAction='none';el.tabIndex=0;
 const point=e=>{const r=el.getBoundingClientRect();return{x:(e.clientX-r.left)*width/r.width,y:(e.clientY-r.top)*height/r.height};};
 el.addEventListener('pointerdown',e=>{if(e.button!==0)return;const p=point(e);tDrag={...p,x0:tv.panX,y0:tv.panY};el.setPointerCapture(e.pointerId);});
 el.addEventListener('pointermove',e=>{if(!tDrag)return;const p=point(e);tv.panX=tDrag.x0+p.x-tDrag.x;tv.panY=tDrag.y0+p.y-tDrag.y;tRefresh();});
 el.addEventListener('pointerup',e=>{if(!tDrag)return;const p=point(e),small=Math.hypot(p.x-tDrag.x,p.y-tDrag.y)<4;tDrag=null;if(small)tPick(p);});el.addEventListener('pointercancel',()=>tDrag=null);
 el.addEventListener('wheel',e=>{e.preventDefault();const p=point(e),old=tv.zoom;tv.zoom=Math.max(.1,Math.min(12,old*Math.exp(-e.deltaY*.001)));const f=tv.zoom/old;tv.panX=p.x-width/2-f*(p.x-width/2-tv.panX);tv.panY=p.y-height/2-f*(p.y-height/2-tv.panY);tRefresh();},{passive:false});
 el.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='p'){e.preventDefault();tToggle();}if(e.key.toLowerCase()==='s'){e.preventDefault();tExport();}});
}
function tExport(){tRender();tCanvas.elt.toBlob(blob=>{if(!blob){tu.message.textContent='Não foi possível gerar o PNG.';return;}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='trocoide.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);tu.message.textContent='PNG exportado com a câmera e as camadas atuais.';},'image/png');}
const TCSS=`
*{box-sizing:border-box}body{margin:0;background:#000000;color:#eaf0f5;font:16px/1.6 system-ui,sans-serif}main{max-width:1440px;margin:auto;padding:38px 30px 48px}header{max-width:1050px;margin-bottom:28px}.eyebrow{font-size:13px;letter-spacing:.16em;color:#7fd8c7;margin:0 0 10px}h1{font-size:clamp(28px,3.3vw,44px);line-height:1.18;letter-spacing:-.035em;margin:0 0 16px}.intro{font-size:18px;color:#b9cbd9;margin:0;max-width:850px}.layout{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:24px;align-items:start}.visual{position:sticky;top:22px;min-width:0}.canvas-host{width:100%;border:1px solid #304252;border-radius:14px;overflow:hidden;background:black}.canvas-host canvas{display:block;max-width:100%;height:auto}.caption{font-size:14px;color:#a9bece;margin:12px 0}.panel{border:1px solid #304252;background:#14212d;border-radius:14px;padding:22px;min-width:0}.side{padding:22px}.group+.group{border-top:1px solid #304252;margin-top:22px;padding-top:22px}h2{font-size:21px;margin:0 0 14px}h3{font-size:17px;margin:0 0 15px}.tc-slider{display:block;font-size:14px;margin:16px 0}.tc-slider output{float:right;color:#89e0ca;font-variant-numeric:tabular-nums}.tc-slider input{display:block;width:100%;accent-color:#61d2b5;margin-top:11px}.buttons{display:flex;flex-wrap:wrap;gap:9px;margin:14px 0}button,select{border:1px solid #536e82;background:#22394d;color:#f1f5f9;border-radius:8px;padding:9px 11px;font:inherit;font-size:14px;min-height:43px}button{cursor:pointer}button:hover{background:#31536d}button.primary{background:#176e60;border-color:#42bd9b}button:focus-visible,input:focus-visible,select:focus-visible,a:focus-visible,canvas:focus-visible{outline:3px solid #ffd27a;outline-offset:3px}.tc-check{display:flex;gap:9px;font-size:14px;align-items:center;margin:9px 0}.tc-check input{width:17px;height:17px;accent-color:#61d2b5}.note{font-size:14px;color:#b4c5d4;line-height:1.6}.select-label{display:block;font-size:14px;margin-top:12px}select{display:block;width:100%;margin-top:7px;appearance:none;padding-right:30px;background-image:linear-gradient(45deg,transparent 50%,#d7e2ed 50%),linear-gradient(135deg,#d7e2ed 50%,transparent 50%);background-position:calc(100% - 17px) 50%,calc(100% - 12px) 50%;background-size:5px 5px;background-repeat:no-repeat}.message{color:#ffd095;font-size:14px}.below{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:24px}.wide{grid-column:1/-1}pre{font:15px/1.8 system-ui,sans-serif;white-space:pre-wrap;overflow-wrap:anywhere;margin:0;font-variant-numeric:tabular-nums}.equation{font:17px/1.8 ui-monospace,monospace;color:#a8ebdc;overflow-wrap:anywhere}.explore li{margin:12px 0;padding-left:5px}a{color:#9edfd4}footer{color:#a9bece;font-size:14px;margin-top:25px}@media(max-width:900px){main{padding:24px 16px 40px}.layout{grid-template-columns:1fr}.visual{position:static}.below{grid-template-columns:1fr}.wide{grid-column:auto}}`;
