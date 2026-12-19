// BATIMENTOS — ETAPA 3
// Dependência: somente p5.js, modo global.
// Desmos: https://www.desmos.com/calculator/7u1tsbh33q?lang=pt-BR

// 1. CONSTANTES E PARÂMETROS
// Amplitudes iniciais escolhidas dentro da faixa confirmada pelo usuário.
const BH_INITIAL={A1:1,A2:1,w1:1.5,d:-.06,phi:-Math.PI};
const BH_COMPONENT_END=33*Math.PI;
const BH_SUM_END=32*Math.PI;
const BH_VIEW={xmin:-8.207093848663249,xmax:107.7244590269795,
  ymin:-3.455482253826141,ymax:3.317957746173859};
const BH_PHASE_STEP=Math.PI/64;
const BH_MAX_SEGMENTS=20000;
const BH_EPSILON=1e-9;
let bh={...BH_INITIAL},bhT=0,bhSpeed=1;
let bhPlaying=false,bhCursor=false,bhRepeat=false,bhLast=0;
let bhG=[],bhH=[],bhSum=[],bhLimited=false;
let bhBuilds={g:0,h:0,sum:0},bhEnvelope=[];
const BH_DEFAULT_LAYERS={g:true,h:true,sum:true,axes:true,grid:false,labels:true,envelope:false};
let bhLayers={...BH_DEFAULT_LAYERS};
let bhCamera={base:{...BH_VIEW},zoom:1,dx:0,dy:0};
let bhPalette='Desmos';
let bhColors={g:'#fa7e19',h:'#2d70b3',sum:'#c74440',envelope:'#967400'};
let bhSelected='none',bhDrag=null,bhChecks={},bhColorInputs={};
let bhPaletteInput,bhSelectInput,bhZoomInput,bhZoomLabel;

let bhRoot,bhCanvas,bhPanel,bhError,bhPlayButton;
let bhFields={},bhSliders={},bhTInput,bhTSlider,bhSpeedInput;
let bhCursorInput,bhRepeatInput,bhPanelLast=-Infinity;

// 2. MODELO MATEMÁTICO
function bhDerived(p=bh){
  return {wg:p.w1-p.d/2,wh:p.w1+p.d/2,
    fb:Math.abs(p.d)/(2*Math.PI),Tb:p.d===0?null:2*Math.PI/Math.abs(p.d)};
}
function bhValues(t,p=bh){
  const d=bhDerived(p);
  const g=p.A1*Math.cos(d.wg*t),h=p.A2*Math.cos(d.wh*t+p.phi);
  return {t,g,h,sum:g+h};
}
// Expressões originais são indefinidas em t = 0.
function bhModel(t,p=bh){return t>0?bhValues(t,p):null;}
function bhEnvelopeAt(t,p=bh){
  const delta=p.d*t+p.phi;
  return Math.hypot(p.A1+p.A2*Math.cos(delta),p.A2*Math.sin(delta));
}
function bhDerivative(t,key,p=bh){
  const d=bhDerived(p),g=-p.A1*d.wg*Math.sin(d.wg*t),h=-p.A2*d.wh*Math.sin(d.wh*t+p.phi);
  return key==='g'?g:key==='h'?h:g+h;
}
function bhAdvance(t,seconds,speed,repeat){
  const next=t+seconds*speed;
  return repeat?next%BH_SUM_END:Math.min(BH_SUM_END,next);
}

// 3. GERAÇÃO DOS OBJETOS — cache separado por dependência
function bhBuild(first=true,second=true){
  const d=bhDerived();
  const wanted=Math.max(2000,Math.ceil(80*Math.max(d.wg,d.wh)*BH_COMPONENT_END/(2*Math.PI)));
  const n=Math.min(BH_MAX_SEGMENTS,wanted);bhLimited=wanted>BH_MAX_SEGMENTS;
  const sample=(end,key)=>Array.from({length:n+1},(_,i)=>{
    const t=BH_EPSILON+(end-BH_EPSILON)*i/n;
    return {t,y:bhModel(t)[key]};
  });
  if(first){bhG=sample(BH_COMPONENT_END,'g');bhBuilds.g++;}
  if(second){bhH=sample(BH_COMPONENT_END,'h');bhBuilds.h++;}
  if(first||second){bhSum=sample(BH_SUM_END,'sum');bhEnvelope=bhG.map(q=>({t:q.t,y:bhEnvelopeAt(q.t)}));bhBuilds.sum++;}
}

// 4. TRANSFORMAÇÃO DE COORDENADAS
// Escalas independentes, conforme o estado salvo do Desmos.
function bhBounds(){
  const v=bhCamera.base,cx=(v.xmin+v.xmax)/2+bhCamera.dx,cy=(v.ymin+v.ymax)/2+bhCamera.dy;
  const hx=(v.xmax-v.xmin)/(2*bhCamera.zoom),hy=(v.ymax-v.ymin)/(2*bhCamera.zoom);
  return {xmin:cx-hx,xmax:cx+hx,ymin:cy-hy,ymax:cy+hy};
}
function bhX(t){const b=bhBounds();return (t-b.xmin)/(b.xmax-b.xmin)*width;}
function bhY(y){const b=bhBounds();return height-(y-b.ymin)/(b.ymax-b.ymin)*height;}
function bhWorld(x,y){const b=bhBounds();return {t:b.xmin+x/width*(b.xmax-b.xmin),y:b.ymin+(height-y)/height*(b.ymax-b.ymin)};}
function bhZoom(value,anchor){
  const before=anchor?bhWorld(anchor.x,anchor.y):null;
  bhCamera.zoom=Math.max(.5,Math.min(10,value));
  if(anchor){const after=bhWorld(anchor.x,anchor.y);bhCamera.dx+=before.t-after.t;bhCamera.dy+=before.y-after.y;}
  bhZoomInput.value(bhCamera.zoom);bhZoomLabel.html(bhCamera.zoom.toFixed(2)+'×');bhRefresh();
}
function bhCenter(){bhCamera.dx=0;bhCamera.dy=0;bhZoom(1);}
function bhOriginalView(){bhCamera.base={...BH_VIEW};bhCenter();}
function bhFit(){
  const a=Math.max(.25,bh.A1+bh.A2);
  bhCamera.base={xmin:-.025*BH_COMPONENT_END,xmax:1.035*BH_COMPONENT_END,ymin:-1.3*a,ymax:1.3*a};bhCenter();
}

// 5. ANIMAÇÃO ADICIONAL — original estático
function bhTick(){
  const now=performance.now();
  if(bhPlaying&&!document.hidden){
    bhT=bhAdvance(bhT,Math.max(0,now-bhLast)/1000,bhSpeed,bhRepeat);
    if(!bhRepeat&&bhT>=BH_SUM_END){bhPlaying=false;bhPlayButton.html('Reproduzir');noLoop();}
  }
  bhLast=now;
}
function bhPlay(on){
  if(on&&bhT>=BH_SUM_END)bhT=0;
  bhPlaying=on;bhLast=performance.now();bhPanelLast=-Infinity;
  if(on){bhCursor=true;bhCursorInput.checked(true);}
  bhPlayButton.html(on?'Pausar':'Reproduzir');
  if(on)loop();else{noLoop();redraw();}
}
function bhRestart(){bhT=0;bhLast=performance.now();bhRefresh();}
function bhRefresh(){bhPanelLast=-Infinity;if(!bhPlaying)redraw();}

// 6. INICIALIZAÇÃO E DESENHO
function setup(){
  pixelDensity(1);
  document.body.style.background='#000000';document.body.style.margin='0';document.body.style.padding='0';
  bhRoot=createDiv().attribute('id','bh-explorer')
    .style('color','#ffffff').style('font-family','Arial,sans-serif');
  createElement('style',`
    #bh-explorer *{box-sizing:border-box}
    #bh-explorer h1{text-align:center;font-size:clamp(22px,4vw,32px)}
    #bh-explorer h2{font-size:17px}
    #bh-explorer p{line-height:1.6}
    #bh-explorer input,#bh-explorer select,#bh-explorer button{font:inherit;color:white}
    #bh-explorer input[type=number],#bh-explorer select,#bh-explorer button{background:#181818;border:1px solid #777;border-radius:6px;padding:8px}
    #bh-explorer input[type=number]{width:140px;max-width:100%}
    #bh-explorer input[type=range]{width:100%;accent-color:white}
    #bh-explorer input[type=checkbox]{accent-color:white}
    #bh-explorer button{cursor:pointer;margin:4px 8px 4px 0}
    #bh-explorer button:hover{background:#333}
    #bh-explorer input[type=color]{width:50px;height:30px;border:0;padding:0}
    #bh-explorer li{line-height:1.65;margin-bottom:12px}
    #bh-explorer :focus-visible{outline:2px solid white;outline-offset:3px}
  `).parent(bhRoot);
  createElement('h1','Batimentos').parent(bhRoot);
  waveLayout(bhRoot);
  createElement('p','Duas oscilações com frequências simétricas em torno de w₁ e sua soma.').parent(waveNotes);
  bhCanvas=createCanvas(bhWidth(),bhHeight());
  bhCanvas.parent(waveHost).style('display','block').style('width','100%').style('touch-action','none');
  bhCreateUI();bhBuild();bhExplanation();bhBindPointer();bhLast=performance.now();
  document.addEventListener('visibilitychange',()=>{bhLast=performance.now();});noLoop();
}
function bhVisibleRange(data,xmin,xmax){
  const lower=v=>{let lo=0,hi=data.length;while(lo<hi){const m=(lo+hi)>>1;if(data[m].t<v)lo=m+1;else hi=m;}return lo;};
  return [Math.max(0,lower(xmin)-1),Math.min(data.length,lower(xmax)+1)];
}
function bhGridStep(span){
  const raw=span/10,base=10**Math.floor(Math.log10(raw)),r=raw/base;
  return (r<=1?1:r<=2?2:r<=5?5:10)*base;
}
function bhDrawCurve(data,color,weight,sign=1){
  const b=bhBounds(),[lo,hi]=bhVisibleRange(data,b.xmin,b.xmax);
  const sx=width/(b.xmax-b.xmin),sy=height/(b.ymax-b.ymin);
  noFill();stroke(color);strokeWeight(weight);beginShape();
  for(let i=lo;i<hi;i++){const q=data[i];vertex((q.t-b.xmin)*sx,height-(sign*q.y-b.ymin)*sy);}endShape();
}
function draw(){
  bhTick();const axis='#dddddd';background('#000000');
  const b=bhBounds();
  if(bhLayers.grid){
    const dx=bhGridStep(b.xmax-b.xmin),dy=bhGridStep(b.ymax-b.ymin);stroke('#252525');strokeWeight(1);
    for(let t=Math.ceil(b.xmin/dx)*dx;t<=b.xmax;t+=dx)line(bhX(t),0,bhX(t),height);
    for(let y=Math.ceil(b.ymin/dy)*dy;y<=b.ymax;y+=dy)line(0,bhY(y),width,bhY(y));
  }
  if(bhLayers.axes){stroke(axis);strokeWeight(1.3);line(bhX(0),0,bhX(0),height);line(0,bhY(0),width,bhY(0));}
  if(bhLayers.envelope){drawingContext.setLineDash([6,5]);bhDrawCurve(bhEnvelope,bhColors.envelope,1.1);bhDrawCurve(bhEnvelope,bhColors.envelope,1.1,-1);drawingContext.setLineDash([]);}
  const data={g:bhG,h:bhH,sum:bhSum};
  const order=['g','h','sum'].filter(k=>k!==bhSelected);if(bhSelected!=='none')order.push(bhSelected);
  order.forEach(k=>{if(bhLayers[k])bhDrawCurve(data[k],bhColors[k],(k==='sum'?3:.5)+(k===bhSelected?1:0));});
  if(bhCursor&&bhT>=b.xmin&&bhT<=b.xmax){
    const q=bhT===0?bhValues(0):bhModel(bhT);
    drawingContext.setLineDash([5,5]);stroke('#888888');strokeWeight(1);line(bhX(bhT),0,bhX(bhT),height);drawingContext.setLineDash([]);
    for(const k of ['g','h','sum'])if(bhLayers[k]){
      stroke(bhColors[k]);strokeWeight(1.5);if(bhT===0)noFill();else fill(bhColors[k]);
      circle(bhX(bhT),bhY(q[k]),k===bhSelected?15:k==='sum'?11:8);
    }
  }
  if(bhLayers.labels){
    noStroke();fill(axis);textSize(width<500?15:20);textAlign(RIGHT,TOP);text('t',width-12,Math.max(8,Math.min(height-24,bhY(0)+9)));
    textAlign(LEFT,TOP);text('y(t)',Math.max(12,Math.min(width-50,bhX(0)+15)),16);
  }
  bhUpdatePanel();
}

// 7. INTERFACE E EVENTOS — controles no painel lateral
function bhGroup(parent,title){
  const g=createElement('section').parent(parent);
  createElement('h2',title).parent(g);return g;
}
function bhRead(input){const raw=String(input.value()).trim();return raw===''?NaN:Number(raw);}
function bhField(parent,key,label,min,max,step){
  const row=createDiv().parent(parent).style('margin-bottom','16px');
  createElement('label',label).parent(row).attribute('for','bh-'+key).style('display','block').style('margin-bottom','7px');
  const input=createInput(String(bh[key]),'number').parent(row).attribute('id','bh-'+key).attribute('min',min).attribute('step',step);
  if(max!==null){
    input.attribute('max',max);
    const slider=createInput(String(bh[key]),'range').parent(row).attribute('min',min).attribute('max',max).attribute('step',step).attribute('aria-label',label);
    slider.input(()=>bhSet(key,Number(slider.value())));bhSliders[key]=slider;
  }
  input.changed(()=>bhSet(key,bhRead(input)));bhFields[key]=input;
}
function bhCreateUI(){
  const groups=waveSide;
  const frequencies=bhGroup(groups,'Frequência média e espaçamento');
  bhField(frequencies,'w1','w₁ ≥ 0,5; passo 0,5; sem máximo registrado',.5,null,.5);
  bhField(frequencies,'d','d: −0,5 a 0,5; passo 0,02',-.5,.5,.02);
  createElement('p','Frequências efetivas: ωg = w₁ − d/2 e ωh = w₁ + d/2.').parent(waveNotes);
  const amplitudes=bhGroup(groups,'Amplitudes');
  bhField(amplitudes,'A1','A₁: 0 a 1; passo 0,1',0,1,.1);
  bhField(amplitudes,'A2','A₂: 0 a 1; entrada livre',0,1,'any');
  const phase=bhGroup(groups,'Fase inicial');
  bhField(phase,'phi','φ: −π a π; passo π/64',-Math.PI,Math.PI,BH_PHASE_STEP);
  createButton('φ = −π').parent(phase).mousePressed(()=>bhSet('phi',-Math.PI));
  createButton('φ = 0').parent(phase).mousePressed(()=>bhSet('phi',0));
  createButton('φ = π').parent(phase).mousePressed(()=>bhSet('phi',Math.PI));
  const animation=bhGroup(groups,'Cursor opcional');
  groups.elt.prepend(animation.elt);
  bhCursorInput=createCheckbox('Mostrar cursor e pontos',false).parent(animation);
  bhCursorInput.changed(()=>{bhCursor=bhCursorInput.checked();if(!bhCursor&&bhPlaying)bhPlay(false);bhRefresh();});
  createElement('label','Parâmetro t: 0 a 32π').parent(animation).attribute('for','bh-time').style('display','block');
  bhTInput=createInput('0','number').parent(animation).attribute('id','bh-time').attribute('min',0).attribute('max',BH_SUM_END).attribute('step','any');
  bhTSlider=createInput('0','range').parent(animation).attribute('min',0).attribute('max',BH_SUM_END).attribute('step','any').attribute('aria-label','Parâmetro do cursor');
  bhTInput.changed(()=>bhSetTime(bhRead(bhTInput)));bhTSlider.input(()=>bhSetTime(Number(bhTSlider.value())));
  bhPlayButton=createButton('Reproduzir').parent(animation);bhPlayButton.mousePressed(()=>bhPlay(!bhPlaying));
  createButton('Reiniciar t').parent(animation).mousePressed(bhRestart);
  createElement('label','Velocidade de apresentação: 0,1× a 5×').parent(animation).attribute('for','bh-speed').style('display','block');
  bhSpeedInput=createInput('1','number').parent(animation).attribute('id','bh-speed').attribute('min',.1).attribute('max',5).attribute('step','any');
  bhSpeedInput.changed(()=>{
    const v=bhRead(bhSpeedInput);
    if(!Number.isFinite(v)||v<.1||v>5){bhError.html('Velocidade inválida: use 0,1 a 5.');bhSpeedInput.value(bhSpeed);return;}
    bhTick();bhSpeed=v;bhLast=performance.now();bhError.html('');bhRefresh();
  });
  bhRepeatInput=createCheckbox('Repetir o percurso',false).parent(animation);bhRepeatInput.changed(()=>{bhRepeat=bhRepeatInput.checked();bhRefresh();});
  const camera=bhGroup(groups,'Câmera e apresentação');
  createElement('label','Zoom de tela 0,5× a 10×').parent(camera).attribute('for','bh-zoom');
  bhZoomInput=createInput('1','range').parent(camera).attribute('id','bh-zoom').attribute('min',.5).attribute('max',10).attribute('step','any');
  bhZoomLabel=createSpan('1,00×').parent(camera);bhZoomInput.input(()=>bhZoom(Number(bhZoomInput.value())));
  createButton('Centralizar').parent(camera).mousePressed(bhCenter);
  createButton('Ajustar às curvas').parent(camera).mousePressed(bhFit);
  createButton('Janela inicial').parent(camera).mousePressed(bhOriginalView);
  createElement('p','Arraste o fundo para deslocar; use a roda do mouse para zoom. A câmera não modifica o modelo.').parent(waveNotes);
  const layers=bhGroup(groups,'Curvas e camadas');
  const names={g:'Primeira oscilação',h:'Segunda oscilação',sum:'Soma das oscilações',envelope:'Limites fasoriais ±R(t)',axes:'Eixos',grid:'Grade',labels:'Rótulos'};
  Object.keys(names).forEach(k=>{
    const c=createCheckbox(names[k],bhLayers[k]).parent(layers).style('margin','7px 0');
    c.changed(()=>{bhLayers[k]=c.checked();bhRefresh();});bhChecks[k]=c;
  });
  const colors=bhGroup(groups,'Cores');
  createElement('label','Paleta ').parent(colors).attribute('for','bh-palette');
  bhPaletteInput=createSelect().parent(colors).attribute('id','bh-palette');['Desmos','Bauhaus','Personalizada'].forEach(x=>bhPaletteInput.option(x));bhPaletteInput.selected(bhPalette);
  bhPaletteInput.changed(()=>{
    bhPalette=bhPaletteInput.value();
    if(bhPalette==='Desmos')bhColors={g:'#fa7e19',h:'#2d70b3',sum:'#c74440',envelope:'#967400'};
    if(bhPalette==='Bauhaus')bhColors={g:'#2454a6',h:'#b28b00',sum:'#d93630',envelope:'#827557'};
    bhSyncColors();bhRefresh();
  });
  const colorNames={g:'Primeira componente',h:'Segunda componente',sum:'Resultante',envelope:'Limites fasoriais'};
  Object.keys(colorNames).forEach(k=>{
    const row=createDiv().parent(colors).style('margin-top','10px');
    createElement('label',colorNames[k]+' ').parent(row).attribute('for','bh-color-'+k);
    const input=createInput(bhColors[k],'color').parent(row).attribute('id','bh-color-'+k);
    input.input(()=>{bhColors[k]=input.value();bhPalette='Personalizada';bhPaletteInput.selected(bhPalette);bhRefresh();});bhColorInputs[k]=input;
  });
  const actions=bhGroup(groups,'Seleção e configuração');
  createElement('label','Curva para inspecionar ').parent(actions).attribute('for','bh-selected');
  bhSelectInput=createSelect().parent(actions).attribute('id','bh-selected');
  bhSelectInput.option('Sem seleção','none');bhSelectInput.option('Primeira oscilação','g');bhSelectInput.option('Segunda oscilação','h');bhSelectInput.option('Soma','sum');bhSelectInput.selected('none');
  bhSelectInput.changed(()=>bhSelect(bhSelectInput.value()));
  createButton('Restaurar configuração inicial').parent(actions).mousePressed(bhRestore);
  createButton('Exportar PNG').parent(actions).mousePressed(()=>{if(!bhPlaying)redraw();saveCanvas(bhCanvas,'batimentos','png');});
  createElement('p','Clique numa curva para selecionar e consultar sua ordenada. Arraste o marcador para ajustar t. A exportação contém somente o canvas.').parent(waveNotes);
  bhError=createDiv().parent(bhRoot).attribute('role','status').style('margin-top','14px');
  bhPanel=createDiv().parent(bhRoot).style('margin-top','12px').style('padding','20px').style('background','#111111').style('border','1px solid #333');
}
function bhSet(key,value){
  const min=key==='w1'?.5:key==='d'?-.5:key==='phi'?-Math.PI:0;
  const max=key==='w1'?Infinity:key==='d'?.5:key==='phi'?Math.PI:1;
  const step=key==='w1'?.5:key==='d'?.02:key==='A1'?.1:key==='phi'?BH_PHASE_STEP:null;
  const wrongStep=step!==null&&Math.abs((value-min)/step-Math.round((value-min)/step))>1e-7;
  if(!Number.isFinite(value)||value<min||value>max||wrongStep||
    (key==='w1'&&!Number.isFinite((value+.25)*BH_COMPONENT_END))){
    bhError.html('Valor inválido: respeite o intervalo e o incremento indicados.');bhSync();return;
  }
  if(value!==bh[key]){
    bh[key]=value;
    const both=key==='w1'||key==='d';
    bhBuild(both||key==='A1',both||key==='A2'||key==='phi');
  }
  bhSync();bhError.html('');bhRefresh();
}
function bhSync(){
  Object.keys(bhFields).forEach(k=>{bhFields[k].value(bh[k]);if(bhSliders[k])bhSliders[k].value(bh[k]);});
}
function bhSetTime(value){
  if(!Number.isFinite(value)||value<0||value>BH_SUM_END){bhError.html('Tempo inválido: use 0 ≤ t ≤ 32π.');bhTInput.value(bhT);return;}
  bhPlay(false);bhT=value;bhCursor=true;bhCursorInput.checked(true);bhError.html('');bhRefresh();
}
function bhSyncColors(){Object.keys(bhColorInputs).forEach(k=>bhColorInputs[k].value(bhColors[k]));}
function bhSelect(key){
  bhSelected=['g','h','sum'].includes(key)?key:'none';
  if(bhSelected!=='none'){bhLayers[bhSelected]=true;bhChecks[bhSelected].checked(true);}
  bhSelectInput.selected(bhSelected);bhRefresh();
}
function bhRestore(){
  bhPlay(false);
  const both=bh.w1!==BH_INITIAL.w1||bh.d!==BH_INITIAL.d;
  const first=both||bh.A1!==BH_INITIAL.A1;
  const second=both||bh.A2!==BH_INITIAL.A2||bh.phi!==BH_INITIAL.phi;
  bh={...BH_INITIAL};bhT=0;bhSpeed=1;bhRepeat=false;bhCursor=false;bhSelected='none';bhDrag=null;
  bhLayers={...BH_DEFAULT_LAYERS};bhCamera={base:{...BH_VIEW},zoom:1,dx:0,dy:0};bhPalette='Desmos';
  bhColors={g:'#fa7e19',h:'#2d70b3',sum:'#c74440',envelope:'#967400'};
  Object.keys(bhChecks).forEach(k=>bhChecks[k].checked(bhLayers[k]));
  bhCursorInput.checked(false);bhRepeatInput.checked(false);bhSpeedInput.value(1);bhTInput.value(0);bhTSlider.value(0);
  bhZoomInput.value(1);bhZoomLabel.html('1,00×');bhPaletteInput.selected(bhPalette);bhSelectInput.selected('none');
  bhSync();bhSyncColors();if(first||second)bhBuild(first,second);bhError.html('');bhRefresh();
}
function bhFormat(value){return Math.abs(value)>=1e7?value.toExponential(4):value.toFixed(5);}
function bhUpdatePanel(){
  bhTSlider.value(bhT);const now=performance.now();if(bhPlaying&&now-bhPanelLast<100)return;bhPanelLast=now;
  if(document.activeElement!==bhTInput.elt)bhTInput.value(bhT.toFixed(5));
  const d=bhDerived(),q=bhT===0?bhValues(0):bhModel(bhT),R=bhEnvelopeAt(bhT),b=bhBounds();
  const minR=Math.abs(bh.A1-bh.A2),maxR=bh.A1+bh.A2,delta=bh.d*bhT+bh.phi;
  const selection=bhSelected==='none'?'':('<p><strong>Curva selecionada:</strong> '+({g:'primeira componente',h:'segunda componente',sum:'soma'})[bhSelected]+
    '. Expressão: '+({g:'A₁ cos[(w₁ − d/2)t]',h:'A₂ cos[(w₁ + d/2)t + φ]',sum:'g(t) + h(t)'})[bhSelected]+
    '. Domínio: 0 < t ≤ '+(bhSelected==='sum'?'32π':'33π')+'.'+
    (bhCursor?'<br>'+(bhT===0?'Limite pela direita':'Coordenadas')+': ('+bhFormat(bhT)+'; '+bhFormat(q[bhSelected])+'); derivada em relação a t: '+bhFormat(bhDerivative(bhT,bhSelected))+'.':'')+'</p>');
  bhPanel.html('<h2>Parâmetros e resultados</h2><p>A₁ = '+bh.A1+'; A₂ = '+bh.A2+'; w₁ = '+bh.w1+'; d = '+bh.d+'; φ = '+bhFormat(bh.phi)+' rad.'+
    '<br>Frequências efetivas: ωg = '+bhFormat(d.wg)+'; ωh = '+bhFormat(d.wh)+'. A frequência angular média é w₁.'+
    '<br>Períodos individuais: '+bhFormat(2*Math.PI/d.wg)+' e '+bhFormat(2*Math.PI/d.wh)+' unidades de t.</p>'+
    (bh.d===0?'<p>Frequências iguais: não há batimentos por diferença de frequências. Amplitude constante da soma: '+bhFormat(bhEnvelopeAt(0))+'.</p>':
      bh.A1===0||bh.A2===0?'<p>Uma ou ambas as amplitudes são nulas: não há batimentos entre duas componentes não nulas.</p>':
      '<p>Frequência de batimento fᵦ = '+bhFormat(d.fb)+' por unidade de t; período Tᵦ = '+bhFormat(d.Tb)+'. ' +
      'O fator de modulação assinado tem período 2Tᵦ; o módulo repete a cada Tᵦ.</p>')+
    '<p>Limites possíveis de R(t): '+bhFormat(minR)+' a '+bhFormat(maxR)+'.</p>'+
    (bhCursor?'<p><strong>Cursor:</strong> t = '+bhFormat(bhT)+' · '+(bhPlaying?'Em reprodução':'Pausado')+' · velocidade '+bhFormat(bhSpeed)+'×.'+
      '<br>g = '+bhFormat(q.g)+'; h = '+bhFormat(q.h)+'; soma = '+bhFormat(q.sum)+
      '<br>Δ(t), módulo 2π: '+bhFormat(((delta%(2*Math.PI))+2*Math.PI)%(2*Math.PI))+' rad; R(t) = '+bhFormat(R)+
      '. Verificação |s(t)| ≤ R(t): '+(Math.abs(q.sum)<=R+1e-10?'satisfeita.':'não satisfeita.')+
      (bhT===0?'<br>Os pontos vazados mostram limites pela direita. O domínio original exclui t = 0.':'')+
      (bhT<b.xmin||bhT>b.xmax?'<br>O cursor está fora da janela; centralize ou ajuste a câmera.':'')+'</p>':'<p>Visualização estática, sem cursor; a reprodução é adicional.</p>')+
    selection+'<p>Componentes: 0 < t ≤ 33π. Soma: 0 < t ≤ 32π. O cursor termina em 32π. ' +
    'O original não define unidades físicas. Se t for adotado em segundos, as frequências angulares terão unidade rad/s e fᵦ terá unidade Hz.</p>'+
    (bhLimited?'<p>Amostragem limitada a 20 000 segmentos: frequências muito altas podem perder detalhes. O cursor é calculado diretamente pela expressão.</p>':''));
}
function bhExplanation(){
  createDiv('<h2>Modelo matemático</h2><p>g(t) = A₁ cos[(w₁ − d/2)t]; h(t) = A₂ cos[(w₁ + d/2)t + φ]; s(t) = g(t) + h(t). ' +
    'w₁ é a frequência média, e d é a diferença assinada entre as frequências. A₁ e A₂ pertencem à faixa 0 a 1; os valores iniciais A₁ = A₂ = 1 são escolhas da adaptação.</p>'+
    '<p>Δ(t) = dt + φ. R(t) = √[A₁² + A₂² + 2A₁A₂ cos Δ(t)]. Os limites fasoriais adicionais ±R(t) satisfazem |s(t)| ≤ R(t). ' +
    'Com amplitudes diferentes, o mínimo é |A₁ − A₂| e não zero. Os máximos de R não são necessariamente máximos locais atingidos pela curva resultante.</p>'+
    '<p>Para amplitudes iguais A, s(t) = 2A cos[(dt + φ)/2] cos[w₁t + φ/2]. ' +
    'A frequência de batimento é |d|/(2π), e seu período é 2π/|d|. O cosseno de modulação assinado tem período 4π/|d|; seu módulo repete na metade desse intervalo. ' +
    'Batimentos lentos aparecem quando |d| é pequeno em comparação com a frequência média. Com d = 0, a amplitude da soma é constante e não há batimentos.</p>'+
    '<h2>Sugestões de exploração</h2><ol>'+
    '<li><strong>Espaçamento:</strong> mantenha w₁ = 1,5, A₁ = A₂ = 1 e φ = −π. Compare d = −0,06 e d = −0,12. Observe que o período de batimento cai pela metade.</li>'+
    '<li><strong>Frequência média:</strong> mantenha d = −0,06 e altere w₁ de 1,5 para 3. Compare a oscilação rápida e a modulação: a frequência de batimento permanece igual.</li>'+
    '<li><strong>Amplitudes diferentes:</strong> mantenha A₁ = 1 e reduza A₂ para 0,5. Ative ±R(t) e observe que o mínimo da modulação é 0,5, e seu máximo é 1,5.</li>'+
    '<li><strong>Fase inicial:</strong> compare os botões φ = 0 e φ = −π com d = −0,06. Observe o deslocamento da modulação, mantendo seu período. Para φ = −π, o primeiro máximo de R está em t = π/0,06 ≈ 52,35988.</li>'+
    '<li><strong>Frequências iguais:</strong> use d = 0 e amplitudes iguais. Compare φ = 0 e φ = π para obter reforço e cancelamento. Explique por que não se deve calcular um período finito de batimento quando d = 0.</li>'+
    '</ol><p>O original é estático. A reprodução move um cursor adicional, usando uma unidade de t por segundo real em 1×. A repetição reinicia a apresentação. ' +
    'Zoom, deslocamento, cores e camadas não alteram as expressões ou os valores calculados. As componentes continuam até 33π, depois do fim da soma em 32π.</p>').parent(bhRoot).style('padding','24px 8px');
}
function bhBindPointer(){
  const el=bhCanvas.elt;
  const local=e=>{const r=el.getBoundingClientRect();return {x:(e.clientX-r.left)*width/r.width,y:(e.clientY-r.top)*height/r.height};};
  el.addEventListener('pointerdown',e=>{
    if(e.button!==undefined&&e.button!==0)return;
    const q=local(e),world=bhWorld(q.x,q.y);let hit='none',best=16,atCursor=false;
    if(bhCursor){const model=bhT===0?bhValues(0):bhModel(bhT);for(const k of ['g','h','sum'])if(bhLayers[k]){
      const dist=Math.hypot(q.x-bhX(bhT),q.y-bhY(model[k]));if(dist<best){best=dist;hit=k;atCursor=true;}
    }}
    if(hit==='none'&&world.t>0&&world.t<=BH_SUM_END){const model=bhModel(world.t);for(const k of ['g','h','sum'])if(bhLayers[k]){
      const dist=Math.abs(q.y-bhY(model[k]));if(dist<best){best=dist;hit=k;}
    }}
    if(hit!=='none'){
      bhPlay(false);bhSelect(hit);if(!atCursor)bhT=world.t;bhCursor=true;bhCursorInput.checked(true);
    }
    bhDrag={type:hit==='none'?'pan':'cursor',last:q};el.setPointerCapture(e.pointerId);e.preventDefault();bhRefresh();
  });
  el.addEventListener('pointermove',e=>{
    if(!bhDrag)return;const q=local(e);
    if(bhDrag.type==='cursor'){bhT=Math.max(0,Math.min(BH_SUM_END,bhWorld(q.x,q.y).t));bhLast=performance.now();}
    else{const before=bhWorld(bhDrag.last.x,bhDrag.last.y),after=bhWorld(q.x,q.y);bhCamera.dx+=before.t-after.t;bhCamera.dy+=before.y-after.y;}
    bhDrag.last=q;e.preventDefault();bhRefresh();
  });
  ['pointerup','pointercancel','lostpointercapture'].forEach(event=>el.addEventListener(event,()=>{bhDrag=null;}));
  el.addEventListener('wheel',e=>{bhZoom(bhCamera.zoom*Math.exp(-Math.max(-200,Math.min(200,e.deltaY))*.002),local(e));e.preventDefault();},{passive:false});
}
function bhWidth(){return Math.max(1,waveHost.elt.clientWidth);}
function bhHeight(){return Math.max(340,Math.min(680,Math.round(window.innerHeight*.67)));}
function windowResized(){resizeCanvas(bhWidth(),bhHeight());bhRefresh();}

// Organização da visualização e dos controles
let waveHost, waveSide, waveNotes;
function waveLayout(root) {
  createElement('style', `
    html{scrollbar-gutter:stable}
    #bh-explorer{box-sizing:border-box;max-width:1640px;margin:auto;padding:24px;background:#000;overflow-wrap:anywhere}
    #bh-explorer h1{margin:0 0 22px;font:normal clamp(26px,3vw,40px)/1.2 Georgia,serif}
    #bh-explorer .work{display:grid;grid-template-columns:minmax(0,1fr) 350px;align-items:start;gap:20px;margin-bottom:18px}
    #bh-explorer .visual{min-width:0;position:sticky;top:16px;background:#000;box-shadow:0 0 0 1px #455668;border-radius:7px;overflow:hidden}
    #bh-explorer .visual canvas{display:block;max-width:100%;border:0;touch-action:none}
    #bh-explorer .side{contain:size;align-self:stretch;min-height:340px;min-width:0;max-height:min(750px,calc(100dvh - 48px));overflow-y:auto;scrollbar-gutter:stable;padding:4px 7px 4px 3px;scrollbar-color:#607b92 #101823}
    #bh-explorer .side fieldset,#bh-explorer .side section{min-width:0;margin:0 0 12px;padding:14px;background:#151e2a;border:1px solid #384b60;border-radius:7px}
    #bh-explorer .side h2,#bh-explorer .side legend{font:bold 17px/1.3 Arial,sans-serif;color:#f2f6fa}
    #bh-explorer .side input,#bh-explorer .side select,#bh-explorer .side button{max-width:100%;min-width:0}
    #bh-explorer .side input[type=number]{flex-shrink:0}
    #bh-explorer .side .groups{display:block;margin:0}
    #bh-explorer .side .buttons{margin-bottom:4px}
    #bh-explorer .side button,#bh-explorer .side select,#bh-explorer .side input[type=number]{background:#09111b;border-color:#506579}
    #bh-explorer .side button:hover{background:#30475e}
    #bh-explorer .side :focus-visible{outline:2px solid #ffd35e;outline-offset:2px}
    #bh-explorer .notes{line-height:1.55;color:#cedbe7;margin-top:14px}
    #bh-explorer .notes p,#bh-explorer .notes small{display:block;margin:6px 0;font-size:15px;color:inherit}
    #bh-explorer .notes .intro{text-align:left;margin:0 0 10px;font-size:17px}
    @media(max-width:800px){
      #bh-explorer{padding:16px 12px}
      #bh-explorer .work{grid-template-columns:minmax(0,1fr);gap:14px}
      #bh-explorer .visual{position:static}
      #bh-explorer .side{contain:none;min-height:0;max-height:none;overflow:visible;padding:0}
    }
  `);
  const work=createDiv().class('work').parent(root);
  waveHost=createDiv().class('visual').parent(work);
  waveSide=createElement('aside').class('side').attribute('aria-label','Controles do explorador').parent(work);
  waveNotes=createDiv().class('notes').parent(root);
}
