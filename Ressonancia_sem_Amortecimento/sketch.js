// RESSONÂNCIA NA AUSÊNCIA DE AMORTECIMENTO — ETAPA 3
// Dependência: somente p5.js, modo global.
// Desmos: https://www.desmos.com/calculator/6651c3f0a8?lang=pt-BR

// 1. CONSTANTES E PARÂMETROS
const RS_INITIAL = { a: 2, w: 6.9, t1: 19.7 };
const RS_VIEW = {
  xmin: -8.467693805992745, xmax: 49.16610048258656,
  ymin: -38.13303068242779, ymax: 45.17879344649555
};
const RS_CURVE_END = 10 * Math.PI;
const RS_ANIMATION_END = 20;
const RS_STEP = 0.1;
const RS_MAX_SEGMENTS = 20000;
let rs = { ...RS_INITIAL };
let rsCurve = [], rsBuilds = 0, rsLimited = false;
let rsPlaying = false, rsSpeed = 1, rsLast = 0, rsRepeat = true;
let rsCamera = { base: { ...RS_VIEW }, zoom: 1, dx: 0, dy: 0 };
const RS_DEFAULT_LAYERS = { curve:true, mass:true, point:true, connector:true,
  references:true, vertical:false, envelopes:false, axes:false, grid:false, labels:false };
let rsLayers = { ...RS_DEFAULT_LAYERS };
// Oceano sobre preto
const rsColors = Object.freeze({ curve:'#59acb2',markers:'#be81a9',envelopes:'#849f64' });

let rsSelected = 'none', rsDrag = null;
let rsChecks = {}, rsRepeatInput, rsZoomInput, rsZoomLabel, rsSelectInput;

let rsRoot, rsCanvas, rsPlayButton, rsInfo, rsError;
let rsASlider, rsAInput, rsWInput, rsTSlider, rsTInput, rsSpeedInput;
let rsInfoLast = -Infinity;

// 2. MODELO MATEMÁTICO — dados em coordenadas matemáticas
function rsF(t) { return t; }
function rsG(t, w = rs.w) { return t * Math.sin(w * t); }
function rsPoint(t, p = rs) {
  return { x: p.a * rsF(t), y: p.a * rsG(t, p.w) };
}
function rsObjects() {
  const point = rsPoint(rs.t1);
  return { point, mass: { x: -4, y: point.y } };
}
function rsAdvance(t, elapsed, speed, repeat = rsRepeat) {
  const next = t + elapsed * speed;
  return repeat ? next % RS_ANIMATION_END : Math.min(RS_ANIMATION_END, next);
}
function rsKinematics(t, p = rs) {
  const phase=p.w*t, sn=Math.sin(phase), cs=Math.cos(phase);
  const y=p.a*t*sn;
  const v=p.a*(sn+p.w*t*cs);
  const acceleration=p.a*(2*p.w*cs-p.w*p.w*t*sn);
  const forcing=2*p.a*p.w*cs;
  return {y,v,acceleration,forcing,residual:acceleration+p.w*p.w*y-forcing};
}

// 3. GERAÇÃO DOS OBJETOS — cache da curva completa
function rsBuildCurve() {
  const cycles = rs.w * RS_CURVE_END / (2 * Math.PI);
  const requested = Math.max(800, Math.ceil(80 * cycles));
  const segments = Math.min(RS_MAX_SEGMENTS, requested);
  rsLimited = requested > RS_MAX_SEGMENTS;
  rsCurve = Array.from({ length: segments + 1 }, (_, i) =>
    rsPoint(RS_CURVE_END * i / segments)
  );
  rsBuilds++;
}

// 4. TRANSFORMAÇÃO PARA PIXELS
// Escalas independentes, como squareAxes=false no Desmos.
function rsBounds() {
  const v=rsCamera.base;
  const cx=(v.xmin+v.xmax)/2+rsCamera.dx, cy=(v.ymin+v.ymax)/2+rsCamera.dy;
  const hx=(v.xmax-v.xmin)/(2*rsCamera.zoom), hy=(v.ymax-v.ymin)/(2*rsCamera.zoom);
  return {xmin:cx-hx,xmax:cx+hx,ymin:cy-hy,ymax:cy+hy};
}
function rsScreen(point) {
  const b=rsBounds();
  return {x:(point.x-b.xmin)/(b.xmax-b.xmin)*width,
    y:height-(point.y-b.ymin)/(b.ymax-b.ymin)*height};
}
function rsWorld(x,y) {
  const b=rsBounds();
  return {x:b.xmin+x/width*(b.xmax-b.xmin),y:b.ymin+(height-y)/height*(b.ymax-b.ymin)};
}
function rsWorldX(x) { return rsWorld(x,0).x; }
function rsSetZoom(z,anchor) {
  const before=anchor?rsWorld(anchor.x,anchor.y):null;
  rsCamera.zoom=Math.max(.5,Math.min(10,z));
  if(anchor){const after=rsWorld(anchor.x,anchor.y);rsCamera.dx+=before.x-after.x;rsCamera.dy+=before.y-after.y;}
  rsZoomInput.value(rsCamera.zoom);rsZoomLabel.html(rsCamera.zoom.toFixed(2)+'×');rsRefresh();
}
function rsCenter() {rsCamera.dx=0;rsCamera.dy=0;rsSetZoom(1);}
function rsOriginalView() {rsCamera.base={...RS_VIEW};rsCenter();}
function rsFit() {
  const span=Math.max(1,rs.a*RS_CURVE_END);
  rsCamera.base={xmin:-9,xmax:1.08*span,ymin:-1.1*span,ymax:1.1*span};rsCenter();
}

// 5. ANIMAÇÃO — tempo real decorrido entre quadros
function rsTick() {
  const now = performance.now();
  if (rsPlaying && !document.hidden) {
    rs.t1 = rsAdvance(rs.t1, Math.max(0, now - rsLast) / 1000, rsSpeed, rsRepeat);
    if(!rsRepeat && rs.t1 >= RS_ANIMATION_END){rsPlaying=false;rsPlayButton.html("Reproduzir");noLoop();}
  }
  rsLast = now;
}
function rsPlay(on) {
  if(on && rs.t1 >= RS_ANIMATION_END) rs.t1=0;
  rsPlaying = on;
  rsLast = performance.now();
  rsInfoLast = -Infinity;
  rsPlayButton.html(on ? 'Pausar' : 'Reproduzir');
  if (on) loop();
  else { noLoop(); redraw(); }
}
function rsRestart() {
  rs.t1 = 0;
  rsLast = performance.now();
  rsError.html('');
  rsRefresh();
}
function rsRefresh() {
  rsInfoLast = -Infinity;
  if (!rsPlaying) redraw();
}

// 6. DESENHO — somente a construção no canvas
function setup() {
  pixelDensity(1);
  document.body.style.margin = '0';
  document.body.style.padding = '0 16px 24px';
  document.body.style.background = '#000000';
  rsRoot = createDiv().attribute('id', 'rs-explorer')
    .style('max-width', '1180px').style('margin', '20px auto')
    .style('font-family', 'Arial, sans-serif').style('color', '#ffffff');
  createElement('style', `
    #rs-explorer *{box-sizing:border-box}
    #rs-explorer h1{text-align:center;font-size:clamp(22px,4vw,32px)}
    #rs-explorer p{line-height:1.6}
    #rs-explorer input,#rs-explorer select,#rs-explorer button{font:inherit;color:white}
    #rs-explorer input[type=number],#rs-explorer select,#rs-explorer button{
      background:#181818;border:1px solid #777;border-radius:6px;padding:8px}
    #rs-explorer input[type=number]{width:110px;max-width:100%}
    #rs-explorer input[type=range]{accent-color:white;width:100%}
    #rs-explorer button{cursor:pointer;margin:4px 8px 4px 0}
    #rs-explorer button:hover{background:#333}
    #rs-explorer input[type=checkbox]{accent-color:white}
    #rs-explorer input[type=color]{width:50px;height:30px;padding:0;border:0}
    #rs-explorer li{line-height:1.65;margin-bottom:12px}
    #rs-explorer h2{font-size:18px}
    #rs-explorer :focus-visible{outline:2px solid white;outline-offset:3px}
  `).parent(rsRoot);
  createElement('h1', 'Ressonância na ausência de amortecimento').parent(rsRoot);
  createElement('p', 'Reprodução da curva paramétrica x = at e y = at sen(wt). ' +
    'O parâmetro a escala as duas coordenadas.').parent(rsRoot).style('text-align', 'center');
  oceanHost=createDiv().parent(rsRoot);
  rsCreateUI();
  rsCanvas = createCanvas(rsWidth(), rsHeight());
  rsCanvas.parent(oceanHost).style('display', 'block').style('width', '100%')
    .style('border', '1px solid #777').style('touch-action', 'none');

  rsBuildCurve();
  rsExplanation();
  rsBindPointer();
  rsLast = performance.now();
  document.addEventListener('visibilitychange', () => {
    rsLast = performance.now();
  });
  noLoop();
}
function rsLine(from, to) {
  const p = rsScreen(from), q = rsScreen(to);
  line(p.x, p.y, q.x, q.y);
}
function rsGridStep(span) {
  const raw=span/10,base=10**Math.floor(Math.log10(raw)),r=raw/base;
  return (r<=1?1:r<=2?2:r<=5?5:10)*base;
}
function draw() {
  rsTick();
  const dark=true,axis=dark?'#dddddd':'#000000';
  background('#000000');
  const bounds=rsBounds();
  if(rsLayers.grid){
    stroke(dark?'#252525':'#ededed');strokeWeight(1);
    const dx=rsGridStep(bounds.xmax-bounds.xmin),dy=rsGridStep(bounds.ymax-bounds.ymin);
    for(let x=Math.ceil(bounds.xmin/dx)*dx;x<=bounds.xmax;x+=dx)rsLine({x,y:bounds.ymin},{x,y:bounds.ymax});
    for(let y=Math.ceil(bounds.ymin/dy)*dy;y<=bounds.ymax;y+=dy)rsLine({x:bounds.xmin,y},{x:bounds.xmax,y});
  }
  if(rsLayers.axes){stroke(axis);strokeWeight(1);rsLine({x:bounds.xmin,y:0},{x:bounds.xmax,y:0});rsLine({x:0,y:bounds.ymin},{x:0,y:bounds.ymax});}
  if(rsLayers.references){
    stroke(dark?'rgba(255,255,255,.18)':'rgba(0,0,0,.1)');strokeWeight(1);
    rsLine({x:0,y:-rs.a},{x:16*Math.PI,y:-rs.a});
    rsLine({x:0,y:rs.a},{x:16*Math.PI,y:rs.a});
    stroke(axis);strokeWeight(.5);rsLine({x:0,y:0},{x:16*Math.PI,y:0});
  }
  if(rsLayers.vertical){stroke(dark?'rgba(255,255,255,.18)':'rgba(0,0,0,.1)');strokeWeight(1);rsLine({x:-4,y:-rs.a},{x:-4,y:rs.a});}
  if(rsLayers.envelopes){
    stroke(rsColors.envelopes);strokeWeight(1.2);drawingContext.setLineDash([6,5]);
    const end=rs.a*RS_CURVE_END;
    rsLine({x:0,y:0},{x:end,y:end});rsLine({x:0,y:0},{x:end,y:-end});drawingContext.setLineDash([]);
  }
  if(rsLayers.curve){
    noFill();stroke(rsColors.curve);strokeWeight(2);beginShape();
    for(const point of rsCurve){const q=rsScreen(point);vertex(q.x,q.y);}endShape();
  }
  const objects=rsObjects(),mass=rsScreen(objects.mass),point=rsScreen(objects.point);
  if(rsLayers.connector){stroke(rsColors.markers);strokeWeight(.5);drawingContext.setLineDash([5,4]);rsLine(objects.mass,objects.point);drawingContext.setLineDash([]);}
  noStroke();fill(rsColors.markers);
  if(rsLayers.mass)circle(mass.x,mass.y,2*rsMassRadius());
  if(rsLayers.point)circle(point.x,point.y,30);
  if(rsSelected!=='none' && rsLayers[rsSelected]){
    const q=rsSelected==='mass'?mass:point;noFill();stroke(axis);strokeWeight(2);circle(q.x,q.y,rsSelected==='mass'?2*rsMassRadius()+8:38);
  }
  if(rsLayers.labels){
    noStroke();fill(axis);textSize(13);textAlign(LEFT,TOP);
    text('x = at  ·  y = at sen(wt)',14,14);
    if(rsLayers.point)text('P',Math.min(width-24,Math.max(4,point.x+20)),Math.min(height-20,Math.max(4,point.y-22)));
    if(rsLayers.mass)text('massa',Math.min(width-50,Math.max(4,mass.x+rsMassRadius()+4)),Math.min(height-20,Math.max(4,mass.y-24)));
  }
  rsUpdateInfo();
}

// 7. INTERFACE E EVENTOS — controles abaixo do canvas
function rsGroup(parent, title) {
  const group = createDiv().parent(parent).style('flex', '1 1 250px')
    .style('min-width', '0').style('padding', '16px')
    .style('background', '#111111').style('border', '1px solid #333');
  createElement('h2', title).parent(group).style('font-size', '17px');
  return group;
}
function rsLabel(parent, text, id) {
  createElement('label', text).parent(parent).attribute('for', id)
    .style('display', 'block').style('margin-bottom', '8px');
}
function rsNumber(parent, id, value, min, max, step) {
  const input = createInput(String(value), 'number').parent(parent)
    .attribute('id', id).attribute('min', min).attribute('step', step);
  if (max !== null) input.attribute('max', max);
  return input;
}
function rsRead(input) {
  const raw = String(input.value()).trim();
  return raw === '' ? NaN : Number(raw);
}
let oceanHost;
function rsCreateUI() {
  const controls = createDiv().parent(rsRoot).style('display', 'flex')
    .style('flex-wrap', 'wrap').style('gap', '12px').style('margin-top', '14px');
  const aGroup = rsGroup(controls, 'Escala a');
  rsLabel(aGroup, 'Amplitude no Desmos: 0 a 5, passo 0,1', 'rs-a');
  rsAInput = rsNumber(aGroup, 'rs-a', rs.a, 0, 5, 0.1);
  rsASlider = createInput(String(rs.a), 'range').parent(aGroup)
    .attribute('min', 0).attribute('max', 5).attribute('step', 0.1)
    .attribute('aria-label', 'Escala a');
  rsAInput.changed(() => rsSetModel('a', rsRead(rsAInput)));
  rsASlider.input(() => rsSetModel('a', Number(rsASlider.value())));
  const wGroup = rsGroup(controls, 'Frequência angular w');
  rsLabel(wGroup, 'w ≥ 0; máximo e passo não registrados', 'rs-w');
  rsWInput = rsNumber(wGroup, 'rs-w', rs.w, 0, null, 'any');
  rsWInput.changed(() => rsSetModel('w', rsRead(rsWInput)));
  const tGroup = rsGroup(controls, 'Parâmetro de animação t₁');
  rsLabel(tGroup, '0 a 20, passo manual 0,1', 'rs-t');
  rsTInput = rsNumber(tGroup, 'rs-t', rs.t1, 0, 20, 0.1);
  rsTSlider = createInput(String(rs.t1), 'range').parent(tGroup)
    .attribute('min', 0).attribute('max', 20).attribute('step', 0.1)
    .attribute('aria-label', 'Parâmetro de animação t1');
  rsTInput.changed(() => rsSetTime(rsRead(rsTInput)));
  rsTSlider.input(() => rsSetTime(Number(rsTSlider.value())));
  const playback=rsGroup(controls,'Reprodução');
  rsPlayButton=createButton('Reproduzir').parent(playback);rsPlayButton.mousePressed(()=>rsPlay(!rsPlaying));
  createButton('Reiniciar t₁').parent(playback).mousePressed(rsRestart);
  rsLabel(playback,'Velocidade de apresentação: 0,1× a 5×','rs-speed');
  rsSpeedInput=rsNumber(playback,'rs-speed',1,.1,5,.1);
  rsSpeedInput.changed(()=>{
    const value=rsRead(rsSpeedInput);
    if(!Number.isFinite(value)||value<.1||value>5||!rsOnStep(value)){
      rsError.html('Velocidade inválida: use 0,1 a 5, em passos de 0,1.');rsSpeedInput.value(rsSpeed);return;
    }
    rsTick();rsSpeed=value;rsLast=performance.now();rsError.html('');rsRefresh();
  });
  rsRepeatInput=createCheckbox('Repetir para a frente',true).parent(playback).style('margin-top','12px');
  rsRepeatInput.changed(()=>{rsRepeat=rsRepeatInput.checked();rsRefresh();});
  createElement('p','Em 1×, t₁ avança uma unidade por segundo real. A repetição reinicia a apresentação.').parent(playback).style('font-size','13px');
  const camera=rsGroup(controls,'Câmera');
  rsLabel(camera,'Zoom de tela 0,5× a 10×','rs-zoom');
  rsZoomInput=createInput('1','range').parent(camera).attribute('id','rs-zoom').attribute('min',.5).attribute('max',10).attribute('step','any');
  rsZoomLabel=createSpan('1,00×').parent(camera);rsZoomInput.input(()=>rsSetZoom(Number(rsZoomInput.value())));
  createButton('Centralizar').parent(camera).mousePressed(rsCenter);
  createButton('Ajustar à curva').parent(camera).mousePressed(rsFit);
  createButton('Janela inicial').parent(camera).mousePressed(rsOriginalView);

  createElement('p','Arraste o fundo para deslocar; use a roda do mouse para zoom. A câmera não muda o modelo.').parent(camera).style('font-size','13px');
  const layers=rsGroup(controls,'Camadas');
  const names={curve:'Curva completa',mass:'Massa',point:'Ponto P',connector:'Conexão tracejada',references:'Referências horizontais originais',vertical:'Referência vertical auxiliar',envelopes:'Envoltórias lineares adicionais',axes:'Eixos',grid:'Grade',labels:'Rótulos'};
  Object.keys(names).forEach(k=>{
    const c=createCheckbox(names[k],rsLayers[k]).parent(layers).style('margin','7px 0');
    c.changed(()=>{rsLayers[k]=c.checked();rsRefresh();});rsChecks[k]=c;
  });

  const actions=rsGroup(controls,'Seleção e configuração');
  rsLabel(actions,'Objeto para inspecionar','rs-selected');
  rsSelectInput=createSelect().parent(actions).attribute('id','rs-selected');
  rsSelectInput.option('Sem seleção','none');rsSelectInput.option('Ponto P','point');rsSelectInput.option('Massa','mass');rsSelectInput.selected('none');
  rsSelectInput.changed(()=>rsSelect(rsSelectInput.value()));
  createButton('Restaurar configuração inicial').parent(actions).mousePressed(rsRestore);
  createButton('Exportar PNG').parent(actions).mousePressed(()=>{if(!rsPlaying)redraw();saveCanvas(rsCanvas,'ressonancia-sem-amortecimento','png');});
  createElement('p','Clique num marcador para selecioná-lo. Arraste P para ajustar t₁. A exportação contém somente o canvas.').parent(actions).style('font-size','13px');
  oceanLayout(rsRoot.elt,oceanHost.elt,controls.elt);
  rsError = createDiv().parent(rsRoot).attribute('role', 'status')
    .style('margin-top', '14px').style('color', '#ffffff');
  rsInfo = createDiv().addClass('ocean-results').parent(rsRoot).style('margin-top', '12px').style('padding','20px').style('background','#111111').style('border','1px solid #333');

}
function rsOnStep(value) {
  return Math.abs(value / RS_STEP - Math.round(value / RS_STEP)) < 1e-7;
}
function rsSetModel(key, value) {
  const invalid = !Number.isFinite(value) || value < 0 ||
    (key === 'a' && (value > 5 || !rsOnStep(value))) ||
    (key === 'w' && (!Number.isFinite(value * RS_CURVE_END) || !Number.isFinite(5 * value * value * RS_CURVE_END)));
  if (invalid) {
    rsError.html(key === 'a'
      ? 'Valor inválido: a deve estar entre 0 e 5, em passos de 0,1.'
      : 'Valor inválido: w deve ser não negativo e numericamente representável.');
    rsSyncModel(); return;
  }
  if (rs[key] !== value) {
    rs[key] = value;
    rsBuildCurve();
  }
  rsSyncModel(); rsError.html(''); rsRefresh();
}
function rsSyncModel() {
  rsAInput.value(rs.a); rsASlider.value(rs.a); rsWInput.value(rs.w);
}
function rsSetTime(value) {
  if (!Number.isFinite(value) || value < 0 || value > 20 || !rsOnStep(value)) {
    rsError.html('Parâmetro inválido: use 0 a 20, em passos de 0,1.');
    rsTInput.value(rs.t1.toFixed(1)); return;
  }
  rsPlay(false); rs.t1 = value; rsError.html(''); rsRefresh();
}

function rsSelect(value){
  rsSelected=['point','mass'].includes(value)?value:'none';
  if(rsSelected!=='none'){rsLayers[rsSelected]=true;rsChecks[rsSelected].checked(true);}
  rsSelectInput.selected(rsSelected);rsRefresh();
}
function rsRestore(){
  rsPlay(false);const rebuild=rs.a!==RS_INITIAL.a||rs.w!==RS_INITIAL.w;
  rs={...RS_INITIAL};rsSpeed=1;rsRepeat=true;rsSelected='none';rsDrag=null;
  rsCamera={base:{...RS_VIEW},zoom:1,dx:0,dy:0};rsLayers={...RS_DEFAULT_LAYERS};

  Object.keys(rsChecks).forEach(k=>rsChecks[k].checked(rsLayers[k]));
  rsSpeedInput.value(1);rsRepeatInput.checked(true);rsZoomInput.value(1);rsZoomLabel.html('1,00×');
  rsSelectInput.selected('none');
  rsSyncModel();if(rebuild)rsBuildCurve();rsError.html('');rsRefresh();
}
function rsFmt(value){return Number.isFinite(value)?(Math.abs(value)>=1e7?value.toExponential(4):value.toFixed(5)):'Não definido';}
function rsUpdateInfo(){
  rsTSlider.value(rs.t1);const now=performance.now();
  if(rsPlaying && now-rsInfoLast<100)return;rsInfoLast=now;
  if(document.activeElement!==rsTInput.elt)rsTInput.value(rs.t1.toFixed(1));
  const objects=rsObjects(),q=rsKinematics(rs.t1),period=rs.w>0?2*Math.PI/rs.w:null;
  const selection=rsSelected==='none'?'':('<p><strong>Objeto selecionado:</strong> '+(rsSelected==='mass'?'massa':'Ponto P')+
    '; coordenadas ('+rsFmt(objects[rsSelected].x)+'; '+rsFmt(objects[rsSelected].y)+'). '+
    (rsSelected==='mass'?'Sua posição horizontal é fixa em −4.':'Sua posição horizontal é at₁.')+'</p>');
  rsInfo.html('<h2>Parâmetros e resultados</h2><p>a = '+rs.a+' · w = '+rs.w+' · t₁ = '+rs.t1.toFixed(4)+
    '<br>'+ (rsPlaying?'Em reprodução':'Pausado')+' · velocidade '+rsSpeed.toFixed(1)+'× · '+(rsRepeat?'repetição para a frente':'parada em 20')+'</p>'+
    '<p>P = ('+rsFmt(objects.point.x)+'; '+rsFmt(objects.point.y)+')<br>Massa = (−4; '+rsFmt(objects.mass.y)+')'+
    '<br>Limites da oscilação no parâmetro atual: ±'+rsFmt(rs.a*rs.t1)+'</p>'+
    '<p>Período do fator senoidal em t: '+(period===null?'não definido para w = 0':rsFmt(period))+
    '<br>Espaçamento horizontal de um ciclo: '+(period===null||rs.a===0?'não aplicável':rsFmt(rs.a*period))+
    '<br>Taxa de crescimento da envoltória em t: a = '+rs.a+'</p>'+
    '<p>Derivadas em relação ao parâmetro t: y′ = '+rsFmt(q.v)+'; y″ = '+rsFmt(q.acceleration)+
    '.<br>Resíduo da identidade y″ + w²y − 2aw cos(wt): '+q.residual.toExponential(2)+'.</p>'+
    selection+'<p>Curva completa: 0 ≤ t ≤ 10π. Marcadores: 0 ≤ t₁ ≤ 20. A coordenada horizontal é x = at, não t. ' +
    'O original não define unidades. As derivadas representam velocidade e aceleração somente se t for interpretado como tempo físico.</p>'+
    (rsLimited?'<p>Amostragem limitada a 20 000 segmentos. Frequências altas podem perder detalhes na curva; a avaliação dos marcadores usa a expressão matemática.</p>':'')+
    (rs.a===0?'<p>Com a = 0, a curva e P colapsam na origem. O arrasto de P fica indisponível; use o controle de t₁.</p>':'')+
    (rs.w===0?'<p>Com w = 0, não há oscilação vertical. A interpretação como ressonância de frequência positiva não se aplica.</p>':''));
}
function rsExplanation(){
  createDiv('<h2>Modelo matemático</h2><p>x(t) = at; y(t) = at sen(wt). Para t ≥ 0, as envoltórias são y = ±at; na tela, para a > 0, são y = ±x. ' +
    'As linhas originais em y = ±a são referências auxiliares, não envoltórias.</p>'+
    '<p>A identidade y″ + w²y = 2aw cos(wt), com y(0) = y′(0) = 0, associa a função a uma oscilação ressonante ideal sem amortecimento. ' +
    'Se t for tempo físico, w é simultaneamente a frequência natural e a frequência aplicada. Para uma massa m, k = mw² e F₀ = 2maw. ' +
    'm, k e F₀ não são parâmetros definidos no Desmos. A interpretação física é uma correspondência matemática, sem unidades presumidas.</p>'+
    '<p>a é um fator de escala e a taxa de crescimento da envoltória; não é uma amplitude constante. A função crescente não é periódica, embora o fator senoidal tenha período 2π/w. ' +
    'A repetição em t₁ = 0 reinicia a apresentação e não representa uma reversão física. O crescimento sem limite é uma idealização do modelo linear.</p>'+
    '<h2>Sugestões de exploração</h2><ol>'+
    '<li><strong>Crescimento linear:</strong> ative as envoltórias, pause e compare t₁ = 5, 10 e 20. Observe que at₁ dobra quando t₁ dobra, mesmo que o deslocamento instantâneo não dobre.</li>'+
    '<li><strong>Escala a:</strong> compare a = 1 e a = 2 com w e t₁ fixos. Observe que as duas coordenadas de P dobram. Investigue x = at e o espaçamento horizontal 2πa/w.</li>'+
    '<li><strong>Frequência:</strong> varie w mantendo a. Compare o número de oscilações e o período 2π/w. As envoltórias permanecem iguais. Na interpretação física, manter a ao variar w implica variar também a força F₀ = 2maw.</li>'+
    '<li><strong>Casos degenerados:</strong> use a = 0 e depois w = 0. Observe a origem ou a linha horizontal e explique os resultados pela expressão paramétrica.</li>'+
    '<li><strong>Modelo e apresentação:</strong> pause, selecione P e altere zoom, câmera e camadas. Verifique que as coordenadas e derivadas não mudam. Ao alterar a velocidade, muda apenas o avanço do parâmetro por segundo real.</li>'+
    '</ol>').parent(rsRoot).style('padding','24px 8px');
}
function rsBindPointer(){
  const el=rsCanvas.elt;
  const local=e=>{const r=el.getBoundingClientRect();return {x:(e.clientX-r.left)*width/r.width,y:(e.clientY-r.top)*height/r.height};};
  el.addEventListener('pointerdown',e=>{
    if(e.button!==undefined && e.button!==0)return;
    const q=local(e),objects=rsObjects();let hit='none';
    for(const key of ['point','mass']){
      const p=rsScreen(objects[key]);
      if(rsLayers[key]&&Math.hypot(q.x-p.x,q.y-p.y)<(key==='point'?22:rsMassRadius()+4)){hit=key;break;}
    }
    if(hit!=='none'){rsSelect(hit);if(hit==='point')rsPlay(false);}
    rsDrag={type:hit==='point'&&rs.a>0?'cursor':hit==='mass'||hit==='point'?'select':'pan',last:q};
    el.setPointerCapture(e.pointerId);e.preventDefault();rsRefresh();
  });
  el.addEventListener('pointermove',e=>{
    if(!rsDrag)return;const q=local(e);
    if(rsDrag.type==='cursor'){
      const t=Math.max(0,Math.min(20,rsWorldX(q.x)/rs.a));rs.t1=Math.round(t/RS_STEP)*RS_STEP;rsLast=performance.now();
    }else if(rsDrag.type==='pan'){
      const before=rsWorld(rsDrag.last.x,rsDrag.last.y),after=rsWorld(q.x,q.y);rsCamera.dx+=before.x-after.x;rsCamera.dy+=before.y-after.y;
    }
    rsDrag.last=q;e.preventDefault();rsRefresh();
  });
  ['pointerup','pointercancel','lostpointercapture'].forEach(event=>el.addEventListener(event,()=>{rsDrag=null;}));
  el.addEventListener('wheel',e=>{rsSetZoom(rsCamera.zoom*Math.exp(-Math.max(-200,Math.min(200,e.deltaY))*.002),local(e));e.preventDefault();},{passive:false});
}
function rsMassRadius(){return Math.min(30, width * 0.058);}
function rsWidth() { return Math.max(280, oceanHost.elt.clientWidth); }
function rsHeight() { return Math.max(340, Math.min(680, Math.round(window.innerHeight * 0.67))); }
function windowResized() { resizeCanvas(rsWidth(), rsHeight()); rsRefresh(); }
// Layout comum. A altura do painel acompanha a área de desenho.
function oceanLayout(root, host, side) {
  const style = document.createElement('style');
  style.textContent = `
    html,body{margin:0!important;padding:0!important;background:#000!important;color:#edf5fa!important;color-scheme:dark}
    html{overflow-y:scroll}
    .ocean{box-sizing:border-box;max-width:1640px!important;margin:auto!important;padding:24px!important;color:#edf5fa!important;overflow-wrap:anywhere}
    .ocean h1{text-align:center;margin:0 0 20px!important;line-height:1.2!important}
    .ocean-work{display:grid;grid-template-columns:minmax(0,1fr) 350px;gap:20px;align-items:start;margin-bottom:18px}
    .ocean-view{min-width:0;background:#000;position:sticky;top:16px}
    .ocean-view canvas{display:block;outline:1px solid #354653;border-radius:8px;border:0!important}
    .ocean-side{min-width:0;display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:12px;align-content:start;overflow:auto;scrollbar-gutter:stable;margin:0!important;padding-right:5px;max-height:var(--height,600px);scrollbar-color:#44656b #0a1218}
    .ocean-side>* , .ocean .hp-card,.ocean .en-results{min-width:0;background:#0a1218!important;border:1px solid #30414d!important;border-radius:9px;padding:15px!important;margin:0}
    .ocean-side h2,.ocean-side legend{color:#a1e3e6!important;font-size:17px!important}
    .ocean-side :is(input,select,button){max-width:100%;accent-color:#59acb2!important;box-sizing:border-box}
    .ocean-side :is(button,select,input[type=number]){color:#effaff!important;background:#11232e!important;border:1px solid #46616f!important;border-radius:6px;padding:7px}
    .ocean-side button:hover{background:#20424b!important}
    .ocean-side :focus-visible{outline:2px solid #87e7e9!important;outline-offset:2px}
    .ocean :is(small,.en-metric span){color:#bfced9!important}
    .ocean .en-message{color:#ffb4be}
    .ocean-notes{line-height:1.6;color:#c6d9e2;margin:16px 0}
    .ocean-notes p,.ocean-notes small{display:block;font-size:15px!important;margin:6px 0!important;text-align:left!important}
    .ocean-notes p:first-child{color:white;font-size:17px!important}
    .ocean table{overflow-wrap:anywhere}
    .ocean-side h2{margin:0 0 12px}
    .ocean-side a{display:block;margin-top:10px;color:#9edce0;font-size:14px}
    .ocean-side .curve-key label{display:flex;align-items:center;gap:5px}
    .curve-key label::after{content:'';width:22px;border-top:3px solid var(--curve)}
    .ocean-results{overflow-x:auto}
    .ocean-results table{min-width:550px;overflow-wrap:normal}
    @media(max-width:800px){.ocean{padding:14px 12px!important}.ocean-work{grid-template-columns:minmax(0,1fr);gap:14px}.ocean-view{position:static}.ocean-side{max-height:none;overflow:visible;padding:0;scrollbar-gutter:auto}}
  `;
  document.head.append(style);
  root.classList.add('ocean');
  const work = document.createElement('div'), notes = document.createElement('div');
  work.className='ocean-work'; notes.className='ocean-notes';
  host.classList.add('ocean-view'); side.classList.add('ocean-side');
  side.setAttribute('role','region'); side.setAttribute('aria-label','Controles da animação');
  root.querySelector('h1').after(work,notes);
  work.append(host,side);
  notes.append(...root.querySelectorAll(':scope > p:first-of-type,.ocean-side p'));
  new ResizeObserver(()=>work.style.setProperty('--height',host.offsetHeight+'px')).observe(host);
}
