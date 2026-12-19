// INTERFERÊNCIA ENTRE DUAS OSCILAÇÕES HARMÔNICAS — ETAPA 3
// Dependência: somente p5.js, modo global.
// Desmos: https://www.desmos.com/calculator/w0f9o0tqs1?lang=pt-BR

// 1. CONSTANTES E PARÂMETROS
// A1 = 1 é uma escolha inicial dentro da faixa confirmada pelo usuário.
const IH_INITIAL = { A1:1, A2:.63, w1:3.35, w2:1.44, phi:2.86 };
const IH_END = 10*Math.PI;
const IH_VIEW = { xmin:-.10864485204706043, xmax:28.605812172174392,
  ymin:-3.8171066113658627, ymax:3.2693985789455553 };
const IH_N = 4000;
let ih={...IH_INITIAL}, ihT=0, ihSpeed=1;
let ihPlaying=false, ihRepeat=false, ihCursor=false, ihLast=0;
let ihG=[], ihH=[], ihSum=[], ihEnvelope=[], ihBuilds={g:0,h:0,sum:0};
const IH_DEFAULT_LAYERS={g:true,h:true,sum:true,axes:true,grid:true,labels:true,envelope:false};
let ihLayers={...IH_DEFAULT_LAYERS};
let ihCamera={base:{...IH_VIEW},zoom:1,dx:0,dy:0};
let ihPalette='Desmos';
let ihColors={g:'#6042a6',h:'#2d70b3',sum:'#c74440',envelope:'#967400'};
let ihSelected='none',ihDrag=null;
let ihChecks={},ihColorInputs={},ihPaletteInput,ihSelectInput,ihZoomInput,ihZoomLabel;

let ihRoot, ihCanvas, ihPanel, ihError, ihPlayButton;
let ihFields={}, ihSliders={}, ihTInput, ihTSlider, ihSpeedInput;
let ihCursorInput, ihRepeatInput, ihPanelLast=-Infinity;

// 2. MODELO MATEMÁTICO
function ihModel(t,p=ih){
  const g=p.A1*Math.cos(p.w1*t);
  const h=p.A2*Math.cos(p.w2*t+p.phi);
  return {t,g,h,sum:g+h};
}
function ihDerived(p=ih){
  const dw=p.w2-p.w1;
  const equal=p.w1===p.w2;
  return {dw,equal,T1:2*Math.PI/p.w1,T2:2*Math.PI/p.w2,
    minR:Math.abs(p.A1-p.A2),maxR:p.A1+p.A2,
    fb:Math.abs(dw)/(2*Math.PI),Tb:dw===0?null:2*Math.PI/Math.abs(dw),
    constantR:equal?Math.hypot(p.A1+p.A2*Math.cos(p.phi),p.A2*Math.sin(p.phi)):null};
}
function ihEnvelopeAt(t,p=ih){
  const delta=(p.w2-p.w1)*t+p.phi;
  return Math.hypot(p.A1+p.A2*Math.cos(delta),p.A2*Math.sin(delta));
}
function ihDerivative(t,key,p=ih){
  const g=-p.A1*p.w1*Math.sin(p.w1*t),h=-p.A2*p.w2*Math.sin(p.w2*t+p.phi);
  return key==='g'?g:key==='h'?h:g+h;
}
function ihAdvance(t,seconds,speed,repeat){
  const next=t+seconds*speed;
  return repeat ? next%IH_END : Math.min(IH_END,next);
}

// 3. GERAÇÃO DOS OBJETOS — cache separado por dependência
function ihBuild(first=true,second=true){
  if(first){
    ihG=Array.from({length:IH_N+1},(_,i)=>{
      const t=IH_END*i/IH_N;return {t,y:ihModel(t).g};
    });ihBuilds.g++;
  }
  if(second){
    ihH=Array.from({length:IH_N+1},(_,i)=>{
      const t=IH_END*i/IH_N;return {t,y:ihModel(t).h};
    });ihBuilds.h++;
  }
  if(first||second){
    ihSum=ihG.map((q,i)=>({t:q.t,y:q.y+ihH[i].y}));
    ihEnvelope=ihG.map(q=>({t:q.t,y:ihEnvelopeAt(q.t)}));ihBuilds.sum++;
  }
}

// 4. TRANSFORMAÇÃO DE COORDENADAS
// Escalas independentes, conforme squareAxes=false no Desmos.
function ihBounds(){
  const v=ihCamera.base,cx=(v.xmin+v.xmax)/2+ihCamera.dx,cy=(v.ymin+v.ymax)/2+ihCamera.dy;
  const hx=(v.xmax-v.xmin)/(2*ihCamera.zoom),hy=(v.ymax-v.ymin)/(2*ihCamera.zoom);
  return {xmin:cx-hx,xmax:cx+hx,ymin:cy-hy,ymax:cy+hy};
}
function ihX(t){const b=ihBounds();return (t-b.xmin)/(b.xmax-b.xmin)*width;}
function ihY(y){const b=ihBounds();return height-(y-b.ymin)/(b.ymax-b.ymin)*height;}
function ihWorld(x,y){const b=ihBounds();return {t:b.xmin+x/width*(b.xmax-b.xmin),y:b.ymin+(height-y)/height*(b.ymax-b.ymin)};}
function ihZoom(value,anchor){
  const before=anchor?ihWorld(anchor.x,anchor.y):null;
  ihCamera.zoom=Math.max(.5,Math.min(10,value));
  if(anchor){const after=ihWorld(anchor.x,anchor.y);ihCamera.dx+=before.t-after.t;ihCamera.dy+=before.y-after.y;}
  ihZoomInput.value(ihCamera.zoom);ihZoomLabel.html(ihCamera.zoom.toFixed(2)+'×');ihRefresh();
}
function ihCenter(){ihCamera.dx=0;ihCamera.dy=0;ihZoom(1);}
function ihOriginalView(){ihCamera.base={...IH_VIEW};ihCenter();}
function ihFit(){
  const a=Math.max(.25,ih.A1+ih.A2);
  ihCamera.base={xmin:-.025*IH_END,xmax:1.035*IH_END,ymin:-1.3*a,ymax:1.3*a};ihCenter();
}

// 5. ANIMAÇÃO ADICIONAL — o original é estático
function ihTick(){
  const now=performance.now();
  if(ihPlaying&&!document.hidden){
    ihT=ihAdvance(ihT,Math.max(0,now-ihLast)/1000,ihSpeed,ihRepeat);
    if(!ihRepeat&&ihT>=IH_END){ihPlaying=false;ihPlayButton.html('Reproduzir');noLoop();}
  }
  ihLast=now;
}
function ihPlay(on){
  if(on&&ihT>=IH_END)ihT=0;
  ihPlaying=on;ihLast=performance.now();
  if(on){ihCursor=true;ihCursorInput.checked(true);}
  ihPlayButton.html(on?'Pausar':'Reproduzir');
  ihPanelLast=-Infinity;
  if(on)loop();else{noLoop();redraw();}
}
function ihRestart(){ihT=0;ihLast=performance.now();ihRefresh();}
function ihRefresh(){ihPanelLast=-Infinity;if(!ihPlaying)redraw();}

// 6. DESENHO E INICIALIZAÇÃO
function setup(){
  pixelDensity(1);
  document.body.style.background='#000000';
  document.body.style.margin='0';document.body.style.padding='0';
  ihRoot=createDiv().attribute('id','ih-explorer')
    .style('color','#ffffff').style('font-family','Arial,sans-serif');
  createElement('style',`
    #ih-explorer *{box-sizing:border-box}
    #ih-explorer h1{text-align:center;font-size:clamp(22px,4vw,32px)}
    #ih-explorer h2{font-size:17px}
    #ih-explorer p{line-height:1.6}
    #ih-explorer input,#ih-explorer select,#ih-explorer button{color:white;font:inherit}
    #ih-explorer input[type=number],#ih-explorer select,#ih-explorer button{
      background:#181818;border:1px solid #777;border-radius:6px;padding:8px}
    #ih-explorer input[type=number]{width:120px;max-width:100%}
    #ih-explorer input[type=range]{width:100%;accent-color:white}
    #ih-explorer input[type=checkbox]{accent-color:white}
    #ih-explorer button{cursor:pointer;margin:4px 8px 4px 0}
    #ih-explorer button:hover{background:#333}
    #ih-explorer input[type=color]{width:50px;height:30px;border:0;padding:0}
    #ih-explorer li{line-height:1.65;margin-bottom:12px}
    #ih-explorer :focus-visible{outline:2px solid white;outline-offset:3px}
  `).parent(ihRoot);
  createElement('h1','Interferência entre duas oscilações harmônicas').parent(ihRoot);
  waveLayout(ihRoot);
  createElement('p','Compare as duas componentes e sua soma ponto a ponto.').parent(waveNotes);
  ihCanvas=createCanvas(ihWidth(),ihHeight());
  ihCanvas.parent(waveHost).style('display','block').style('width','100%').style('touch-action','none');
  ihCreateUI();ihBuild();ihExplanation();ihBindPointer();ihLast=performance.now();
  document.addEventListener('visibilitychange',()=>{ihLast=performance.now();});
  noLoop();
}
function ihGridStep(span){
  const raw=span/10,base=10**Math.floor(Math.log10(raw)),r=raw/base;
  return (r<=1?1:r<=2?2:r<=5?5:10)*base;
}
function ihVisibleRange(data,xmin,xmax){
  // O parâmetro é monotônico, com amostras uniformes.
  return [Math.max(0,Math.floor(xmin/IH_END*IH_N)-1),Math.min(data.length,Math.ceil(xmax/IH_END*IH_N)+2)];
}
function ihDrawCurve(data,color,weight,sign=1){
  const b=ihBounds(),[lo,hi]=ihVisibleRange(data,b.xmin,b.xmax);
  const sx=width/(b.xmax-b.xmin),sy=height/(b.ymax-b.ymin);
  noFill();stroke(color);strokeWeight(weight);beginShape();
  for(let i=lo;i<hi;i++){const q=data[i];vertex((q.t-b.xmin)*sx,height-(sign*q.y-b.ymin)*sy);}endShape();
}
function draw(){
  ihTick();const axis='#dddddd';
  background('#000000');
  const b=ihBounds();
  if(ihLayers.grid){
    const dx=ihGridStep(b.xmax-b.xmin),dy=ihGridStep(b.ymax-b.ymin);
    stroke('#252525');strokeWeight(1);
    for(let t=Math.ceil(b.xmin/dx)*dx;t<=b.xmax;t+=dx)line(ihX(t),0,ihX(t),height);
    for(let y=Math.ceil(b.ymin/dy)*dy;y<=b.ymax;y+=dy)line(0,ihY(y),width,ihY(y));
  }
  if(ihLayers.axes){stroke(axis);strokeWeight(1.3);line(ihX(0),0,ihX(0),height);line(0,ihY(0),width,ihY(0));}
  if(ihLayers.envelope){
    drawingContext.setLineDash([6,5]);ihDrawCurve(ihEnvelope,ihColors.envelope,1.1);ihDrawCurve(ihEnvelope,ihColors.envelope,1.1,-1);drawingContext.setLineDash([]);
  }
  const data={g:ihG,h:ihH,sum:ihSum};
  const order=['g','h','sum'].filter(k=>k!==ihSelected);if(ihSelected!=='none')order.push(ihSelected);
  order.forEach(k=>{if(ihLayers[k])ihDrawCurve(data[k],ihColors[k],(k==='sum'?3:1)+(k===ihSelected?1:0));});
  if(ihCursor&&ihT>=b.xmin&&ihT<=b.xmax){
    const q=ihModel(ihT);drawingContext.setLineDash([5,5]);stroke('#888888');strokeWeight(1);
    line(ihX(ihT),0,ihX(ihT),height);drawingContext.setLineDash([]);
    for(const k of ['g','h','sum'])if(ihLayers[k]){
      noStroke();fill(ihColors[k]);circle(ihX(ihT),ihY(q[k]),k===ihSelected?15:k==='sum'?11:9);
    }
  }
  if(ihLayers.labels){
    noStroke();fill(axis);textSize(width<500?14:18);textAlign(RIGHT,TOP);
    text('tempo',width-12,Math.max(8,Math.min(height-24,ihY(0)+9)));
    push();translate(Math.max(12,Math.min(width-30,ihX(0)+8)),14);rotate(-Math.PI/2);textAlign(RIGHT,TOP);text('Amplitude',0,0);pop();
  }
  ihUpdatePanel();
}

// 7. INTERFACE E EVENTOS — controles no painel lateral
function ihGroup(parent,title){
  const g=createElement('section').parent(parent);
  createElement('h2',title).parent(g);return g;
}
function ihRead(input){const raw=String(input.value()).trim();return raw===''?NaN:Number(raw);}
function ihField(parent,key,label,min,max,step){
  const row=createDiv().parent(parent).style('margin-bottom','16px');
  createElement('label',label).parent(row).attribute('for','ih-'+key).style('display','block').style('margin-bottom','7px');
  const input=createInput(String(ih[key]),'number').parent(row).attribute('id','ih-'+key)
    .attribute('min',min).attribute('max',max).attribute('step',step);
  const slider=createInput(String(ih[key]),'range').parent(row).attribute('min',min)
    .attribute('max',max).attribute('step',step).attribute('aria-label',label);
  ihFields[key]=input;ihSliders[key]=slider;
  input.changed(()=>ihSet(key,ihRead(input)));
  slider.input(()=>ihSet(key,Number(slider.value())));
}
function ihCreateUI(){
  const groups=waveSide;
  const amplitudes=ihGroup(groups,'Amplitudes');
  ihField(amplitudes,'A1','A₁: 0 a 1, passo 0,1',0,1,.1);
  ihField(amplitudes,'A2','A₂: 0 a 1, entrada livre',0,1,'any');
  const frequencies=ihGroup(groups,'Frequências angulares');
  ihField(frequencies,'w1','w₁: 0,5 a 5, entrada livre',.5,5,'any');
  ihField(frequencies,'w2','w₂: 0,5 a 5, entrada livre',.5,5,'any');
  const phase=ihGroup(groups,'Defasagem inicial');
  ihField(phase,'phi','φ: 0 a 2π radianos, entrada livre',0,2*Math.PI,'any');
  createElement('p','Os controles sem passo explícito no estado salvo aceitam valores contínuos.').parent(waveNotes);
  createButton('φ = 0').parent(phase).mousePressed(()=>ihSet('phi',0));
  createButton('φ = π').parent(phase).mousePressed(()=>ihSet('phi',Math.PI));
  createButton('φ = 2π').parent(phase).mousePressed(()=>ihSet('phi',2*Math.PI));
  const animation=ihGroup(groups,'Cursor temporal opcional');
  groups.elt.prepend(animation.elt);
  ihCursorInput=createCheckbox('Mostrar cursor e pontos',false).parent(animation);
  ihCursorInput.changed(()=>{
    ihCursor=ihCursorInput.checked();if(!ihCursor&&ihPlaying)ihPlay(false);ihRefresh();
  });
  createElement('label','Parâmetro t: 0 a 10π').parent(animation).attribute('for','ih-time').style('display','block');
  ihTInput=createInput('0','number').parent(animation).attribute('id','ih-time')
    .attribute('min',0).attribute('max',IH_END).attribute('step','any');
  ihTSlider=createInput('0','range').parent(animation).attribute('min',0).attribute('max',IH_END)
    .attribute('step','any').attribute('aria-label','Parâmetro temporal do cursor');
  ihTInput.changed(()=>ihSetTime(ihRead(ihTInput)));ihTSlider.input(()=>ihSetTime(Number(ihTSlider.value())));
  ihPlayButton=createButton('Reproduzir').parent(animation);ihPlayButton.mousePressed(()=>ihPlay(!ihPlaying));
  createButton('Reiniciar t').parent(animation).mousePressed(ihRestart);
  createElement('label','Velocidade: 0,1× a 5×').parent(animation).attribute('for','ih-speed').style('display','block');
  ihSpeedInput=createInput('1','number').parent(animation).attribute('id','ih-speed')
    .attribute('min',.1).attribute('max',5).attribute('step','any');
  ihSpeedInput.changed(()=>{
    const v=ihRead(ihSpeedInput);
    if(!Number.isFinite(v)||v<.1||v>5){ihError.html('Velocidade inválida: use 0,1 a 5.');ihSpeedInput.value(ihSpeed);return;}
    ihTick();ihSpeed=v;ihLast=performance.now();ihError.html('');ihRefresh();
  });
  ihRepeatInput=createCheckbox('Repetir o percurso',false).parent(animation);
  ihRepeatInput.changed(()=>{ihRepeat=ihRepeatInput.checked();ihRefresh();});
  const camera=ihGroup(groups,'Câmera e apresentação');
  createElement('label','Zoom de tela 0,5× a 10×').parent(camera).attribute('for','ih-zoom');
  ihZoomInput=createInput('1','range').parent(camera).attribute('id','ih-zoom').attribute('min',.5).attribute('max',10).attribute('step','any');
  ihZoomLabel=createSpan('1,00×').parent(camera);ihZoomInput.input(()=>ihZoom(Number(ihZoomInput.value())));
  createButton('Centralizar').parent(camera).mousePressed(ihCenter);
  createButton('Ajustar às curvas').parent(camera).mousePressed(ihFit);
  createButton('Janela inicial').parent(camera).mousePressed(ihOriginalView);
  createElement('p','Arraste o fundo para deslocar; use a roda do mouse para zoom. A câmera não modifica o modelo.').parent(waveNotes);
  const layers=ihGroup(groups,'Curvas e camadas');
  const names={g:'Primeira oscilação',h:'Segunda oscilação',sum:'Soma das oscilações',envelope:'Limites fasoriais ±R(t)',axes:'Eixos',grid:'Grade',labels:'Rótulos'};
  Object.keys(names).forEach(k=>{
    const c=createCheckbox(names[k],ihLayers[k]).parent(layers).style('margin','7px 0');
    c.changed(()=>{ihLayers[k]=c.checked();ihRefresh();});ihChecks[k]=c;
  });
  const colors=ihGroup(groups,'Cores');
  createElement('label','Paleta ').parent(colors).attribute('for','ih-palette');
  ihPaletteInput=createSelect().parent(colors).attribute('id','ih-palette');['Desmos','Bauhaus','Personalizada'].forEach(x=>ihPaletteInput.option(x));ihPaletteInput.selected(ihPalette);
  ihPaletteInput.changed(()=>{
    ihPalette=ihPaletteInput.value();
    if(ihPalette==='Desmos')ihColors={g:'#6042a6',h:'#2d70b3',sum:'#c74440',envelope:'#967400'};
    if(ihPalette==='Bauhaus')ihColors={g:'#2454a6',h:'#b28b00',sum:'#d93630',envelope:'#827557'};
    ihSyncColors();ihRefresh();
  });
  const colorNames={g:'Primeira componente',h:'Segunda componente',sum:'Resultante',envelope:'Limites fasoriais'};
  Object.keys(colorNames).forEach(k=>{
    const row=createDiv().parent(colors).style('margin-top','10px');
    createElement('label',colorNames[k]+' ').parent(row).attribute('for','ih-color-'+k);
    const input=createInput(ihColors[k],'color').parent(row).attribute('id','ih-color-'+k);
    input.input(()=>{ihColors[k]=input.value();ihPalette='Personalizada';ihPaletteInput.selected(ihPalette);ihRefresh();});ihColorInputs[k]=input;
  });
  const actions=ihGroup(groups,'Seleção e configuração');
  createElement('label','Curva para inspecionar ').parent(actions).attribute('for','ih-selected');
  ihSelectInput=createSelect().parent(actions).attribute('id','ih-selected');
  ihSelectInput.option('Sem seleção','none');ihSelectInput.option('Primeira oscilação','g');ihSelectInput.option('Segunda oscilação','h');ihSelectInput.option('Soma','sum');ihSelectInput.selected('none');
  ihSelectInput.changed(()=>ihSelect(ihSelectInput.value()));
  createButton('Restaurar configuração inicial').parent(actions).mousePressed(ihRestore);
  createButton('Exportar PNG').parent(actions).mousePressed(()=>{if(!ihPlaying)redraw();saveCanvas(ihCanvas,'interferencia-oscilacoes-harmonicas','png');});
  createElement('p','Clique numa curva para selecionar e consultar sua ordenada. Arraste o marcador para ajustar t. A exportação contém somente o canvas.').parent(waveNotes);
  ihError=createDiv().parent(ihRoot).attribute('role','status').style('margin-top','14px');
  ihPanel=createDiv().parent(ihRoot).style('margin-top','12px').style('padding','20px').style('background','#111111').style('border','1px solid #333');
}
function ihSet(key,value){
  const amplitude=key==='A1'||key==='A2',frequency=key==='w1'||key==='w2';
  const min=frequency?.5:0,max=amplitude?1:frequency?5:2*Math.PI;
  if(!Number.isFinite(value)||value<min||value>max||
    (key==='A1'&&Math.abs(value*10-Math.round(value*10))>1e-7)){
    ihError.html('Valor inválido: respeite o intervalo indicado'+(key==='A1'?' e o passo 0,1.':'.'));
    ihFields[key].value(ih[key]);ihSliders[key].value(ih[key]);return;
  }
  if(value!==ih[key]){
    ih[key]=value;ihBuild(key==='A1'||key==='w1',key==='A2'||key==='w2'||key==='phi');
  }
  ihFields[key].value(value);ihSliders[key].value(value);ihError.html('');ihRefresh();
}
function ihSetTime(value){
  if(!Number.isFinite(value)||value<0||value>IH_END){
    ihError.html('Tempo inválido: use 0 ≤ t ≤ 10π.');ihTInput.value(ihT);return;
  }
  ihPlay(false);ihT=value;ihCursor=true;ihCursorInput.checked(true);ihError.html('');ihRefresh();
}
function ihSyncColors(){Object.keys(ihColorInputs).forEach(k=>ihColorInputs[k].value(ihColors[k]));}
function ihSelect(key){
  ihSelected=['g','h','sum'].includes(key)?key:'none';
  if(ihSelected!=='none'){ihLayers[ihSelected]=true;ihChecks[ihSelected].checked(true);}
  ihSelectInput.selected(ihSelected);ihRefresh();
}
function ihRestore(){
  ihPlay(false);
  const first=ih.A1!==IH_INITIAL.A1||ih.w1!==IH_INITIAL.w1;
  const second=ih.A2!==IH_INITIAL.A2||ih.w2!==IH_INITIAL.w2||ih.phi!==IH_INITIAL.phi;
  ih={...IH_INITIAL};ihT=0;ihSpeed=1;ihRepeat=false;ihCursor=false;ihSelected='none';ihDrag=null;
  ihLayers={...IH_DEFAULT_LAYERS};ihCamera={base:{...IH_VIEW},zoom:1,dx:0,dy:0};
  ihPalette='Desmos';ihColors={g:'#6042a6',h:'#2d70b3',sum:'#c74440',envelope:'#967400'};
  Object.keys(ihFields).forEach(k=>{ihFields[k].value(ih[k]);ihSliders[k].value(ih[k]);});
  Object.keys(ihChecks).forEach(k=>ihChecks[k].checked(ihLayers[k]));
  ihCursorInput.checked(false);ihRepeatInput.checked(false);ihSpeedInput.value(1);ihTInput.value(0);ihTSlider.value(0);
  ihZoomInput.value(1);ihZoomLabel.html('1,00×');ihPaletteInput.selected(ihPalette);ihSelectInput.selected('none');ihSyncColors();
  if(first||second)ihBuild(first,second);ihError.html('');ihRefresh();
}
function ihFmt(value){return Math.abs(value)>1e6?value.toExponential(4):value.toFixed(5);}
function ihUpdatePanel(){
  ihTSlider.value(ihT);const now=performance.now();
  if(ihPlaying&&now-ihPanelLast<100)return;ihPanelLast=now;
  if(document.activeElement!==ihTInput.elt)ihTInput.value(ihT.toFixed(5));
  const q=ihModel(ihT),d=ihDerived(),R=ihEnvelopeAt(ihT),delta=(ih.w2-ih.w1)*ihT+ih.phi;
  const b=ihBounds();
  const selected=ihSelected==='none'?'':('<p><strong>Curva selecionada:</strong> '+({g:'primeira componente',h:'segunda componente',sum:'soma'})[ihSelected]+
    '. Expressão: '+({g:'A₁ cos(w₁t)',h:'A₂ cos(w₂t + φ)',sum:'A₁ cos(w₁t) + A₂ cos(w₂t + φ)'})[ihSelected]+
    (ihCursor?'<br>Coordenadas ('+ihFmt(ihT)+'; '+ihFmt(q[ihSelected])+'); derivada em relação a t: '+ihFmt(ihDerivative(ihT,ihSelected))+'.':'')+'</p>');
  ihPanel.html('<h2>Parâmetros e resultados</h2><p>A₁ = '+ih.A1+'; A₂ = '+ih.A2+'; w₁ = '+ih.w1+'; w₂ = '+ih.w2+'; φ = '+ihFmt(ih.phi)+
    ' rad.<br>Períodos individuais: T₁ = '+ihFmt(d.T1)+'; T₂ = '+ihFmt(d.T2)+' unidades de t.</p>'+
    '<p>Diferença angular |w₂ − w₁| = '+ihFmt(Math.abs(d.dw))+'.<br>Limites de R(t): '+ihFmt(d.minR)+' a '+ihFmt(d.maxR)+'.</p>'+
    (d.equal?'<p>Frequências iguais: a soma é harmônica, com amplitude constante R = '+ihFmt(d.constantR)+'. Não há batimento por diferença de frequências.</p>':
      (ih.A1===0||ih.A2===0)?'<p>Uma ou ambas as amplitudes são nulas: não há modulação por interferência entre duas componentes não nulas.</p>':
      '<p>Frequências distintas: a soma não é uma única oscilação harmônica. A modulação fasorial tem período '+ihFmt(d.Tb)+' e frequência '+ihFmt(d.fb)+
      ' por unidade de t. A interpretação como batimentos lentos é adequada quando as frequências são próximas.</p>')+
    (ihCursor?'<p><strong>Cursor:</strong> t = '+ihFmt(ihT)+' · '+(ihPlaying?'Em reprodução':'Pausado')+' · velocidade '+ihFmt(ihSpeed)+'×.'+
      '<br>g(t) = '+ihFmt(q.g)+'; h(t) = '+ihFmt(q.h)+'; soma = '+ihFmt(q.sum)+
      '<br>Diferença de fase Δ(t), módulo 2π: '+ihFmt(((delta%(2*Math.PI))+2*Math.PI)%(2*Math.PI))+' rad; R(t) = '+ihFmt(R)+
      '.<br>Verificação do limite: |s(t)| ≤ R(t)'+(Math.abs(q.sum)<=R+1e-10?' satisfeita.':' não satisfeita.')+
      (ihT<b.xmin||ihT>b.xmax?'<br>O cursor está fora da janela da câmera, mas dentro do domínio.':'')+'</p>':'<p>Visualização estática, sem cursor. A reprodução é um recurso adicional.</p>')+
    selected+'<p>Domínio: 0 ≤ t ≤ 10π. A ordenada é o valor instantâneo da oscilação, embora o rótulo original seja Amplitude. O original não define unidades físicas; ' +
    'se t for adotado em segundos, w₁ e w₂ terão unidade rad/s. A fase é expressa em radianos.</p>'+
    (ih.A1===0&&ih.A2===0?'<p>As duas amplitudes são nulas: todas as curvas ficam em zero.</p>':''));
}
function ihExplanation(){
  createDiv('<h2>Modelo matemático</h2><p>g(t) = A₁ cos(w₁t); h(t) = A₂ cos(w₂t + φ); s(t) = g(t) + h(t). ' +
    'A soma é calculada ponto a ponto. As amplitudes estão entre 0 e 1. A₁ = 1 foi adotado como valor inicial da adaptação, dentro da faixa confirmada pelo usuário; A₂ = 0,63.</p>'+
    '<p>Δ(t) = (w₂ − w₁)t + φ. R(t) = √[A₁² + A₂² + 2A₁A₂ cos Δ(t)]. Os limites fasoriais opcionais são ±R(t). ' +
    'Eles satisfazem |s(t)| ≤ R(t), mas seus máximos não são necessariamente máximos locais atingidos pela curva. Com frequências próximas, representam a modulação lenta característica dos batimentos.</p>'+
    '<p>Se w₁ = w₂, Δ é constante e a soma é harmônica. Com φ = 0, sua amplitude é A₁ + A₂; com φ = π, é |A₁ − A₂|. ' +
    'O cancelamento completo exige amplitudes iguais e oposição de fase. Para frequências diferentes, a oposição de fase inicial não mantém cancelamento ao longo do tempo.</p>'+
    '<p>Para amplitudes iguais A, s(t) = 2A cos[((w₁ − w₂)t − φ)/2] cos[((w₁ + w₂)t + φ)/2]. ' +
    'A frequência de batimento é |w₁ − w₂|/(2π). Ela não deve ser confundida com a frequência angular média. A interpretação de batimentos lentos pressupõe frequências próximas.</p>'+
    '<h2>Sugestões de exploração</h2><ol>'+
    '<li><strong>Reforço:</strong> use A₁ = A₂ = 1, w₁ = w₂ = 3 e φ = 0. Observe a soma com amplitude 2 e verifique s(t) = 2 cos(3t).</li>'+
    '<li><strong>Cancelamento:</strong> mantenha as mesmas amplitudes e frequências e use o botão φ = π. Observe a soma nula, dentro da precisão numérica. Depois reduza A₂ para 0,5 e compare a amplitude residual.</li>'+
    '<li><strong>Batimentos:</strong> use A₁ = A₂ = 1, w₁ = 3, w₂ = 3,2 e φ = 0. Ative ±R(t) e ajuste a câmera. Compare o período da modulação com 2π/0,2 = 10π.</li>'+
    '<li><strong>Defasagem variável:</strong> mantenha frequências diferentes, varie φ e use o cursor. Observe Δ(t) e explique por que uma defasagem inicial π não produz cancelamento permanente.</li>'+
    '<li><strong>Modelo e câmera:</strong> pause, selecione uma curva e altere zoom, deslocamento, cores e camadas. Verifique que a ordenada e a derivada permanecem iguais. Alterar a velocidade muda somente o avanço do cursor.</li>'+
    '</ol><p>O original é estático. O cursor adicional avança uma unidade de t por segundo real em 1×; o padrão é parar em 10π. A repetição reinicia a apresentação. ' +
    'As curvas são recalculadas somente por seus parâmetros; câmera, cores, camadas e cursor apenas atualizam o desenho.</p>').parent(ihRoot).style('padding','24px 8px');
}
function ihBindPointer(){
  const el=ihCanvas.elt;
  const local=e=>{const r=el.getBoundingClientRect();return {x:(e.clientX-r.left)*width/r.width,y:(e.clientY-r.top)*height/r.height};};
  el.addEventListener('pointerdown',e=>{
    if(e.button!==undefined&&e.button!==0)return;
    const q=local(e),world=ihWorld(q.x,q.y);let hit='none',best=16,atCursor=false;
    if(ihCursor){const model=ihModel(ihT);for(const k of ['g','h','sum'])if(ihLayers[k]){
      const dist=Math.hypot(q.x-ihX(ihT),q.y-ihY(model[k]));if(dist<best){best=dist;hit=k;atCursor=true;}
    }}
    if(hit==='none'&&world.t>=0&&world.t<=IH_END){const model=ihModel(world.t);for(const k of ['g','h','sum'])if(ihLayers[k]){
      const dist=Math.abs(q.y-ihY(model[k]));if(dist<best){best=dist;hit=k;}
    }}
    if(hit!=='none'){
      ihPlay(false);ihSelect(hit);if(!atCursor)ihT=world.t;ihCursor=true;ihCursorInput.checked(true);
    }
    ihDrag={type:hit==='none'?'pan':'cursor',last:q};el.setPointerCapture(e.pointerId);e.preventDefault();ihRefresh();
  });
  el.addEventListener('pointermove',e=>{
    if(!ihDrag)return;const q=local(e);
    if(ihDrag.type==='cursor'){ihT=Math.max(0,Math.min(IH_END,ihWorld(q.x,q.y).t));ihLast=performance.now();}
    else{const before=ihWorld(ihDrag.last.x,ihDrag.last.y),after=ihWorld(q.x,q.y);ihCamera.dx+=before.t-after.t;ihCamera.dy+=before.y-after.y;}
    ihDrag.last=q;e.preventDefault();ihRefresh();
  });
  ['pointerup','pointercancel','lostpointercapture'].forEach(event=>el.addEventListener(event,()=>{ihDrag=null;}));
  el.addEventListener('wheel',e=>{ihZoom(ihCamera.zoom*Math.exp(-Math.max(-200,Math.min(200,e.deltaY))*.002),local(e));e.preventDefault();},{passive:false});
}
function ihWidth(){return Math.max(1,waveHost.elt.clientWidth);}
function ihHeight(){return Math.max(340,Math.min(680,Math.round(window.innerHeight*.67)));}
function windowResized(){resizeCanvas(ihWidth(),ihHeight());ihRefresh();}

// Organização da visualização e dos controles
let waveHost, waveSide, waveNotes;
function waveLayout(root) {
  createElement('style', `
    html{scrollbar-gutter:stable}
    #ih-explorer{box-sizing:border-box;max-width:1640px;margin:auto;padding:24px;background:#000;overflow-wrap:anywhere}
    #ih-explorer h1{margin:0 0 22px;font:normal clamp(26px,3vw,40px)/1.2 Georgia,serif}
    #ih-explorer .work{display:grid;grid-template-columns:minmax(0,1fr) 350px;align-items:start;gap:20px;margin-bottom:18px}
    #ih-explorer .visual{min-width:0;position:sticky;top:16px;background:#000;box-shadow:0 0 0 1px #455668;border-radius:7px;overflow:hidden}
    #ih-explorer .visual canvas{display:block;max-width:100%;border:0;touch-action:none}
    #ih-explorer .side{contain:size;align-self:stretch;min-height:340px;min-width:0;max-height:min(750px,calc(100dvh - 48px));overflow-y:auto;scrollbar-gutter:stable;padding:4px 7px 4px 3px;scrollbar-color:#607b92 #101823}
    #ih-explorer .side fieldset,#ih-explorer .side section{min-width:0;margin:0 0 12px;padding:14px;background:#151e2a;border:1px solid #384b60;border-radius:7px}
    #ih-explorer .side h2,#ih-explorer .side legend{font:bold 17px/1.3 Arial,sans-serif;color:#f2f6fa}
    #ih-explorer .side input,#ih-explorer .side select,#ih-explorer .side button{max-width:100%;min-width:0}
    #ih-explorer .side input[type=number]{flex-shrink:0}
    #ih-explorer .side .groups{display:block;margin:0}
    #ih-explorer .side .buttons{margin-bottom:4px}
    #ih-explorer .side button,#ih-explorer .side select,#ih-explorer .side input[type=number]{background:#09111b;border-color:#506579}
    #ih-explorer .side button:hover{background:#30475e}
    #ih-explorer .side :focus-visible{outline:2px solid #ffd35e;outline-offset:2px}
    #ih-explorer .notes{line-height:1.55;color:#cedbe7;margin-top:14px}
    #ih-explorer .notes p,#ih-explorer .notes small{display:block;margin:6px 0;font-size:15px;color:inherit}
    #ih-explorer .notes .intro{text-align:left;margin:0 0 10px;font-size:17px}
    @media(max-width:800px){
      #ih-explorer{padding:16px 12px}
      #ih-explorer .work{grid-template-columns:minmax(0,1fr);gap:14px}
      #ih-explorer .visual{position:static}
      #ih-explorer .side{contain:none;min-height:0;max-height:none;overflow:visible;padding:0}
    }
  `);
  const work=createDiv().class('work').parent(root);
  waveHost=createDiv().class('visual').parent(work);
  waveSide=createElement('aside').class('side').attribute('aria-label','Controles do explorador').parent(work);
  waveNotes=createDiv().class('notes').parent(root);
}
