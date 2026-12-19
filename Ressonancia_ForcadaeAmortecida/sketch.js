// RESSONÂNCIA — OSCILAÇÕES HARMÔNICAS FORÇADAS E AMORTECIDAS
// Sketch único, modo global. Dependência: somente p5.js.
// Desmos: https://www.desmos.com/calculator/1bf97d3b9f?lang=pt-BR

// 1. CONSTANTES E PARÂMETROS
const RF_INITIAL = { m: 1, k: 1, F0: 5.86 };
const RF_B = Object.freeze(Array.from({ length: 10 }, (_, i) => (i + 1) / 10));
const RF_VIEW = { xmin: -0.27098979881806606, xmax: 2.8752193552346696,
  ymin: -9.612782539044595, ymax: 63.7286240471065 };
// Oceano: um tom por coeficiente de amortecimento, em ordem crescente de b.
const RF_OCEANO = Object.freeze(['#59acb2','#be81a9','#849f64','#8ccafa','#ecb6d7','#bedc98','#61d7c8','#a498d6','#9cc8a9','#d1f4ff']);

let rf = { ...RF_INITIAL }, rfDerived, rfCurves = [], rfBuilds = 0;
let rfMax = RF_VIEW.xmax, rfFreq = 0, rfSpeed = 0.25, rfPlaying = false, rfRepeat = false;
let rfLast = 0, rfPanelLast = -Infinity, rfSelected = -1, rfDrag = null;
let rfCamera = { base: { ...RF_VIEW }, zoom: 1, dx: 0, dy: 0 };
let rfLayers = { axes: true, grid: false, labels: true, natural: true, peaks: false, cursor: false };
let rfVisible = RF_B.map(() => true);

let rfRoot, rfCanvas, rfMessage, rfPanel, rfPlayButton;
let rfInputs = {}, rfMassSlider, rfChecks = {}, rfCurveChecks = [];
let rfSelectedInput, rfFreqSlider, rfFreqInput, rfMaxInput, rfSpeedInput, rfRepeatInput;
let rfZoomInput, rfZoomLabel;

// 2. MODELO MATEMÁTICO — frequência externa Ω, e não tempo
// SI é uma convenção didática: kg, N/m, N, kg/s, rad/s e m.
function rfModel(p) {
  const w0 = Math.sqrt(p.k / p.m);
  return { w0, curves: RF_B.map(b => {
    const gamma = b / (2 * p.m), zeta = gamma / w0, ratio = Math.SQRT2 * zeta;
    const hasPeak = b * b < 2 * p.m * p.k;
    const peakOmega = hasPeak ? w0 * Math.sqrt((1 - ratio) * (1 + ratio)) : null;
    const peakAmplitude = hasPeak ? p.F0 / (b * w0 * Math.sqrt((1 - zeta) * (1 + zeta))) : null;
    return { b, gamma, zeta, hasPeak, peakOmega, peakAmplitude,
      atNatural: p.F0 / (b * w0), zeroLimit: p.F0 / p.k };
  }) };
}
function rfAmplitude(omega, b, p = rf) {
  return omega > 0 ? p.F0 / Math.hypot(p.k - p.m * omega * omega, b * omega) : null;
}
// Limite Ω → 0⁺ utilizado apenas no cursor, com marcador vazado.
function rfCursorAmplitude(omega, b) { return omega === 0 ? rf.F0 / rf.k : rfAmplitude(omega, b); }
function rfAdvance(omega, seconds, rate, end, repeat) {
  const next = omega + seconds * rate;
  if (next < end) return { omega: next, finished: false };
  return repeat ? { omega: next % end, finished: false } : { omega: end, finished: true };
}

// 3. GERAÇÃO DAS CURVAS — somente modelo e intervalo de frequência
function rfBuild() {
  rfDerived = rfModel(rf);
  rfCurves = rfDerived.curves.map(info => {
    const frequencies = [], epsilon = Math.min(1e-9, rfMax / 10000);
    const span = Math.min(rfMax, Math.max(RF_VIEW.xmax, 3 * rfDerived.w0));
    for (let i = 0; i <= 2000; i++) frequencies.push(epsilon + (span - epsilon) * (i / 2000));
    if (rfMax > span) {
      const a = Math.log(span), z = Math.log(rfMax);
      for (let j = 1; j <= 200; j++) frequencies.push(j === 200 ? rfMax : Math.exp(a + (z - a) * (j / 200)));
    }
    if (info.hasPeak && info.peakOmega <= rfMax) {
      // Refinamento local preserva a forma e a altura do pico.
      for (let j = -100; j <= 100; j++) {
        const omega = info.peakOmega + 8 * info.gamma * j / 100;
        if (omega > 0 && omega <= rfMax) frequencies.push(omega);
      }
      frequencies.push(info.peakOmega);
    }
    if (rfDerived.w0 <= rfMax) frequencies.push(rfDerived.w0);
    frequencies.sort((a,b) => a-b);
    return { b: info.b, points: frequencies.map(omega => ({ omega, A: rfAmplitude(omega,info.b) })) };
  });
  rfBuilds++;
}
function rfVisibleRange(points, xmin, xmax) {
  const lower = value => {
    let lo=0, hi=points.length;
    while(lo<hi){const mid=(lo+hi)>>1;if(points[mid].omega<value)lo=mid+1;else hi=mid;}
    return lo;
  };
  return [Math.max(0,lower(xmin)-1),Math.min(points.length,lower(xmax)+1)];
}

// 4. CÂMERA E TRANSFORMAÇÕES — não alteram os valores físicos
function rfPlot() { return { l: 48, r: width-24, t: 24, b: height-44 }; }
function rfBounds() {
  const v=rfCamera.base, cx=(v.xmin+v.xmax)/2+rfCamera.dx, cy=(v.ymin+v.ymax)/2+rfCamera.dy;
  const hx=(v.xmax-v.xmin)/(2*rfCamera.zoom), hy=(v.ymax-v.ymin)/(2*rfCamera.zoom);
  return {xmin:cx-hx,xmax:cx+hx,ymin:cy-hy,ymax:cy+hy};
}
function rfX(omega) {const p=rfPlot(),b=rfBounds();return p.l+(omega-b.xmin)/(b.xmax-b.xmin)*(p.r-p.l);}
function rfY(A) {const p=rfPlot(),b=rfBounds();return p.b-(A-b.ymin)/(b.ymax-b.ymin)*(p.b-p.t);}
function rfWorld(x,y) {
  const p=rfPlot(),b=rfBounds();
  return {omega:b.xmin+(x-p.l)/(p.r-p.l)*(b.xmax-b.xmin),A:b.ymin+(p.b-y)/(p.b-p.t)*(b.ymax-b.ymin)};
}
function rfSetZoom(value,anchor) {
  const before=anchor?rfWorld(anchor.x,anchor.y):null;
  rfCamera.zoom=Math.max(.5,Math.min(10,value));
  if(anchor){const after=rfWorld(anchor.x,anchor.y);rfCamera.dx+=before.omega-after.omega;rfCamera.dy+=before.A-after.A;}
  rfZoomInput.value(rfCamera.zoom);rfZoomLabel.html(rfCamera.zoom.toFixed(2)+'×');rfRefresh();
}
function rfCenter() {rfCamera.dx=0;rfCamera.dy=0;rfSetZoom(1);}
function rfOriginalView() {rfCamera.base={...RF_VIEW};rfCenter();}
function rfFit() {
  let highest=rf.F0/rf.k;
  rfCurves.forEach((curve,i)=>{if(rfVisible[i])curve.points.forEach(q=>{if(q.A>highest)highest=q.A;});});
  rfCamera.base={xmin:-.08*rfMax,xmax:1.03*rfMax,ymin:-.15*highest,ymax:1.12*highest};rfCenter();
}
function rfColor(i) {
  return RF_OCEANO[i];

}

// 5. VARREDURA OPCIONAL — velocidade de apresentação, não tempo físico
function rfPlay(on) {
  if(on&&rfFreq>=rfMax)rfFreq=0;
  rfPlaying=on;rfLast=performance.now();rfPanelLast=-Infinity;
  if(on){rfLayers.cursor=true;rfChecks.cursor.checked(true);}
  rfPlayButton.html(on?'Pausar':'Reproduzir varredura');
  if(on)loop();else{noLoop();redraw();}
}
function rfSetFreq(value) {
  if(!Number.isFinite(value)||value<0||value>rfMax){rfMessage.html('Frequência inválida: use 0 ≤ Ω ≤ '+rfMax.toFixed(5)+' rad/s.');rfFreqInput.value(rfFreq);return;}
  rfPlay(false);rfFreq=value;rfLayers.cursor=true;rfChecks.cursor.checked(true);rfMessage.html('');rfRefresh();
}
function rfRestart() {rfFreq=0;rfLast=performance.now();rfRefresh();}
function rfTick() {
  const now=performance.now();
  if(rfPlaying&&!document.hidden){
    const next=rfAdvance(rfFreq,Math.max(0,now-rfLast)/1000,rfSpeed,rfMax,rfRepeat);rfFreq=next.omega;
    if(next.finished){rfPlaying=false;rfPlayButton.html('Reproduzir varredura');noLoop();}
  }
  rfLast=now;
}
function rfRefresh() {rfPanelLast=-Infinity;if(!rfPlaying)redraw();}

// 6. INICIALIZAÇÃO E DESENHO
function setup() {
  pixelDensity(1);document.body.style.backgroundColor='#000000';
  document.body.style.margin='0';document.body.style.padding='0 18px 24px';
  rfRoot=createDiv().attribute('id','rf-explorer').style('max-width','1180px').style('margin','22px auto')
    .style('font-family','Arial, sans-serif').style('color','#ffffff');
  createElement('style',`
    #rf-explorer *{box-sizing:border-box}
    #rf-explorer h1{font-size:clamp(23px,4vw,34px);text-align:center;color:white;margin:0 8px 12px}
    #rf-explorer h2{font-size:18px;color:white;margin:0 0 14px}
    #rf-explorer p,#rf-explorer li{line-height:1.65}
    #rf-explorer label{color:white;line-height:1.6}
    #rf-explorer input,#rf-explorer select,#rf-explorer button{font:inherit;color:white}
    #rf-explorer input[type=number],#rf-explorer select,#rf-explorer button{
      background:#181818;border:1px solid #777;border-radius:6px;padding:7px 9px;max-width:100%}
    #rf-explorer button{cursor:pointer;margin:4px 6px 4px 0}
    #rf-explorer button:hover{background:#303030}
    #rf-explorer input[type=range],#rf-explorer input[type=checkbox]{accent-color:white}
    #rf-explorer input[type=color]{width:50px;height:30px;padding:0;border:0;vertical-align:middle}
    #rf-explorer :focus-visible{outline:2px solid white;outline-offset:3px}
    #rf-explorer table{width:100%;min-width:560px;border-collapse:collapse;font-size:14px}
    #rf-explorer th,#rf-explorer td{padding:9px 7px;border-bottom:1px solid #444;text-align:left}
    #rf-explorer li{margin-bottom:12px}
  `).parent(rfRoot);
  createElement('h1','Oscilações Harmônicas Forçadas e Amortecidas').parent(rfRoot);
  createElement('p','Ressonância · Compare dez amortecimentos e distinga os picos reais da frequência natural.')
    .parent(rfRoot).style('text-align','center').style('margin','0 8px 20px');
  oceanHost=createDiv().parent(rfRoot);
  rfCreateUI();
  rfCanvas =createCanvas(rfWidth(),rfHeight());
  rfCanvas.parent(oceanHost).style('display','block').style('width','100%').style('border','1px solid #777').style('touch-action','none');
  rfBuild();rfSync();rfBindPointer();noLoop();
  document.getElementById('load-status')?.remove();
  document.addEventListener('visibilitychange',()=>{rfLast=performance.now();});
}
function rfGridStep(span) {
  const raw=span/9,base=10**Math.floor(Math.log10(raw)),r=raw/base;
  return(r<=1?1:r<=2?2:r<=5?5:10)*base;
}
function draw() {
  rfTick();
  const dark=true,axis=dark?'#dddddd':'#171717';background('#000000');
  const p=rfPlot(),b=rfBounds(),sx=(p.r-p.l)/(b.xmax-b.xmin),sy=(p.b-p.t)/(b.ymax-b.ymin);
  const X=w=>p.l+(w-b.xmin)*sx,Y=A=>p.b-(A-b.ymin)*sy;
  drawingContext.save();drawingContext.beginPath();drawingContext.rect(p.l,p.t,p.r-p.l,p.b-p.t);drawingContext.clip();
  if(rfLayers.grid){
    stroke(dark?'#272727':'#e6e9ed');strokeWeight(1);
    const dx=rfGridStep(b.xmax-b.xmin),dy=rfGridStep(b.ymax-b.ymin);
    for(let x=Math.ceil(b.xmin/dx)*dx;x<=b.xmax;x+=dx)line(X(x),p.t,X(x),p.b);
    for(let y=Math.ceil(b.ymin/dy)*dy;y<=b.ymax;y+=dy)line(p.l,Y(y),p.r,Y(y));
  }
  if(rfLayers.axes){stroke(axis);strokeWeight(1.3);line(p.l,Y(0),p.r,Y(0));line(X(0),p.t,X(0),p.b);}
  const w0=rfDerived.w0;
  if(rfLayers.natural&&w0>=b.xmin&&w0<=b.xmax&&b.ymax>0){
    drawingContext.setLineDash([5,5]);stroke(axis);strokeWeight(.5);
    line(X(w0),Y(Math.max(0,b.ymin)),X(w0),p.t);drawingContext.setLineDash([]);
  }
  const order=RF_B.map((_,i)=>i).filter(i=>i!==rfSelected);if(rfSelected>=0)order.push(rfSelected);
  noFill();
  order.forEach(i=>{
    if(!rfVisible[i])return;
    stroke(rfColor(i));strokeWeight(i===rfSelected?3:1.5);
    const points=rfCurves[i].points,[lo,hi]=rfVisibleRange(points,b.xmin,b.xmax);
    beginShape();for(let j=lo;j<hi;j++)vertex(X(points[j].omega),Y(points[j].A));endShape();
  });
  if(rfLayers.peaks)rfDerived.curves.forEach((c,i)=>{
    if(!rfVisible[i]||!c.hasPeak||c.peakOmega>rfMax||c.peakOmega<b.xmin||c.peakOmega>b.xmax)return;
    noStroke();fill(rfColor(i));circle(X(c.peakOmega),Y(c.peakAmplitude),i===rfSelected?11:7);
  });
  if(rfLayers.natural&&w0>=b.xmin&&w0<=b.xmax){
    stroke('#9ce6e8');strokeWeight(3);const x=X(w0),y=Y(0);
    line(x-5,y-5,x+5,y+5);line(x-5,y+5,x+5,y-5);
  }
  if(rfLayers.cursor&&rfFreq>=b.xmin&&rfFreq<=b.xmax){
    drawingContext.setLineDash([4,5]);stroke(dark?'#777777':'#aab2be');strokeWeight(1);line(X(rfFreq),p.t,X(rfFreq),p.b);
    drawingContext.setLineDash([]);
    RF_B.forEach((coef,i)=>{
      if(!rfVisible[i])return;const A=rfCursorAmplitude(rfFreq,coef);
      stroke(rfColor(i));strokeWeight(1.5);if(rfFreq===0)noFill();else fill(rfColor(i));
      circle(X(rfFreq),Y(A),i===rfSelected?13:7);
    });
  }
  drawingContext.restore();
  if(rfLayers.labels){
    noStroke();fill(axis);textSize(width<500?12:16);textAlign(CENTER,CENTER);
    text('Frequência externa Ω (rad/s)',(p.l+p.r)/2,height-16);
    push();translate(15,(p.t+p.b)/2);rotate(-Math.PI/2);text('Amplitude de oscilação (m)',0,0);pop();
    if(rfLayers.natural&&w0>=b.xmin&&w0<=b.xmax&&Y(0)>=p.t&&Y(0)<=p.b){
      fill('#9ce6e8');textSize(12);text('Ω = ω₀',X(w0),Math.min(p.b-8,Y(0)+19));
    }
    if(rfLayers.cursor&&rfFreq>=b.xmin&&rfFreq<=b.xmax){
      fill(axis);textSize(12);text('Ω = '+rfFreq.toFixed(3),Math.max(p.l+45,Math.min(p.r-45,X(rfFreq))),p.t-10);
    }
  }
  rfUpdatePanel();
}

// 7. INTERFACE — controles agrupados abaixo do canvas
function rfGroup(parent,title) {
  const g=createDiv().parent(parent).style('flex','1 1 320px').style('min-width','0').style('padding','18px')
    .style('background','#111111').style('border','1px solid #333333').style('border-radius','8px');
  createElement('h2',title).parent(g);return g;
}
function rfButton(parent,title,action){const b=createButton(title).parent(parent);b.mousePressed(action);return b;}
function rfRead(input){const raw=String(input.value()).trim();return raw===''?NaN:Number(raw);}
let oceanHost;
function rfCreateUI() {
  const groups=createDiv().parent(rfRoot).style('display','flex').style('flex-wrap','wrap').style('gap','12px').style('margin-top','14px');
  const model=rfGroup(groups,'Parâmetros físicos');
  rfField(model,'m','Massa m (kg)',.1,1,.1);rfField(model,'k','Rigidez k (N/m)',1,null,1);rfField(model,'F0','Amplitude da força F₀ (N)',1,null,'any');
  createElement('p','Lista fixa: b = 0,1; 0,2; …; 1,0 kg/s. As unidades SI são uma convenção da adaptação.')
    .parent(model).style('font-size','13px');
  const curves=rfGroup(groups,'Curvas e seleção');
  createElement('label','Selecionar amortecimento ').parent(curves).attribute('for','rf-selected');
  rfSelectedInput=createSelect().parent(curves).attribute('id','rf-selected');rfSelectedInput.option('Sem seleção','-1');
  RF_B.forEach((b,i)=>rfSelectedInput.option('b = '+b.toFixed(1)+' kg/s',String(i)));rfSelectedInput.selected('-1');
  rfSelectedInput.changed(()=>rfSelect(Number(rfSelectedInput.value())));
  rfButton(curves,'Mostrar todas',()=>{rfVisible.fill(true);rfCurveChecks.forEach(c=>c.checked(true));rfRefresh();});
  rfButton(curves,'Somente selecionada',()=>{
    if(rfSelected<0){rfMessage.html('Selecione um amortecimento antes de ocultar as demais curvas.');return;}
    rfVisible=RF_B.map((_,i)=>i===rfSelected);rfCurveChecks.forEach((c,i)=>c.checked(rfVisible[i]));rfMessage.html('');rfRefresh();
  });
  const list=createDiv().parent(curves).style('display','flex').style('flex-wrap','wrap').style('gap','6px 14px');
  RF_B.forEach((b,i)=>{
    const c=createCheckbox('b = '+b.toFixed(1),true).parent(list);c.addClass('curve-key');c.elt.style.setProperty('--curve',rfColor(i));c.changed(()=>{rfVisible[i]=c.checked();rfRefresh();});rfCurveChecks.push(c);
  });
  const sweep=rfGroup(groups,'Varredura de frequência opcional');
  createElement('label','Frequência do cursor Ω (rad/s)').parent(sweep).attribute('for','rf-freq').style('display','block');
  rfFreqSlider=createInput('0','range').parent(sweep).attribute('id','rf-freq').attribute('min',0).attribute('max',rfMax)
    .attribute('step','any').style('width','66%');
  rfFreqInput=createInput('0','number').parent(sweep).attribute('min',0).attribute('max',rfMax).attribute('step','any')
    .attribute('aria-label','Frequência do cursor em radianos por segundo').style('width','31%');
  rfFreqSlider.input(()=>rfSetFreq(Number(rfFreqSlider.value())));rfFreqInput.changed(()=>rfSetFreq(rfRead(rfFreqInput)));
  const maxRow=createDiv().parent(sweep).style('margin-top','12px');
  createElement('label','Intervalo até Ωmáx (rad/s) ').parent(maxRow).attribute('for','rf-max');
  rfMaxInput=createInput(String(rfMax),'number').parent(maxRow).attribute('id','rf-max').attribute('min',.1).attribute('step','any').style('width','115px');
  rfMaxInput.changed(()=>rfSetMax(rfRead(rfMaxInput)));
  const speedRow=createDiv().parent(sweep).style('margin-top','12px');
  createElement('label','Avanço por segundo real (rad/s) ').parent(speedRow).attribute('for','rf-speed');
  rfSpeedInput=createInput('.25','number').parent(speedRow).attribute('id','rf-speed').attribute('min',.01).attribute('max',10)
    .attribute('step',.01).style('width','90px');
  rfSpeedInput.changed(()=>{
    const v=rfRead(rfSpeedInput);
    if(!Number.isFinite(v)||v<.01||v>10||Math.abs(v*100-Math.round(v*100))>1e-7){
      rfMessage.html('Velocidade inválida: use 0,01 a 10, em passos de 0,01.');rfSpeedInput.value(rfSpeed);return;
    }
    rfSpeed=v;rfLast=performance.now();rfMessage.html('');rfRefresh();
  });
  rfRepeatInput=createCheckbox('Repetir varredura',false).parent(sweep).style('margin-top','10px');
  rfRepeatInput.changed(()=>{rfRepeat=rfRepeatInput.checked();rfRefresh();});
  rfPlayButton=rfButton(sweep,'Reproduzir varredura',()=>rfPlay(!rfPlaying));rfButton(sweep,'Reiniciar Ω',rfRestart);
  createElement('p','A varredura percorre frequências externas. Sua velocidade é apenas uma escolha de apresentação; ' +
    'não é a evolução temporal do oscilador. O padrão é parar no final.').parent(sweep).style('font-size','13px');
  const camera=rfGroup(groups,'Câmera e apresentação');
  createElement('label','Zoom de tela 0,5× a 10×').parent(camera).attribute('for','rf-zoom');
  rfZoomInput=createInput('1','range').parent(camera).attribute('id','rf-zoom').attribute('min',.5).attribute('max',10).attribute('step','any').style('width','75%');
  rfZoomLabel=createSpan('1,00×').parent(camera);rfZoomInput.input(()=>rfSetZoom(Number(rfZoomInput.value())));
  rfButton(camera,'Centralizar',rfCenter);rfButton(camera,'Ajustar às curvas',rfFit);rfButton(camera,'Janela inicial',rfOriginalView);

  createElement('p','Arraste o fundo para deslocar a câmera; use a roda do mouse para zoom. ' +
    'Clique numa curva para selecioná-la e inspecionar sua frequência. A câmera não muda o modelo.')
    .parent(camera).style('font-size','13px');
  const layers=rfGroup(groups,'Camadas');
  const names={axes:'Eixos',grid:'Grade',labels:'Rótulos',natural:'Referência da frequência natural',peaks:'Picos reais',cursor:'Cursor e pontos'};
  Object.keys(names).forEach(k=>{
    const c=createCheckbox(names[k],rfLayers[k]).parent(layers).style('margin','7px 0');
    c.changed(()=>{rfLayers[k]=c.checked();if(k==='cursor'&&!rfLayers.cursor&&rfPlaying)rfPlay(false);rfRefresh();});rfChecks[k]=c;
  });

  const actions=rfGroup(groups,'Configuração e imagem');
  rfButton(actions,'Restaurar configuração inicial',rfRestore);rfButton(actions,'Exportar PNG',rfExport);
  createElement('p','O PNG contém somente o canvas. A restauração recupera parâmetros, seleção, curvas, câmera ' +
    'e varredura, e volta à visualização estática.').parent(actions).style('font-size','13px');
  oceanLayout(rfRoot.elt,oceanHost.elt,groups.elt);
  rfMessage=createDiv().parent(rfRoot).attribute('role','status').style('padding','12px 8px').style('color','#ffffff');
  rfPanel=createDiv().addClass('ocean-results').parent(rfRoot).style('padding','20px').style('background','#111111').style('border','1px solid #333333').style('border-radius','8px');
  rfExplanation();
}
function rfField(parent,key,label,min,max,step) {
  const row=createDiv().parent(parent).style('margin-bottom','14px');
  createElement('label',label).parent(row).attribute('for','rf-'+key).style('display','block');
  const input=createInput(String(rf[key]),'number').parent(row).attribute('id','rf-'+key).attribute('min',min).attribute('step',step).style('width','125px');
  if(max!==null){
    input.attribute('max',max);rfMassSlider=createInput(String(rf[key]),'range').parent(row).attribute('min',min).attribute('max',max)
      .attribute('step',step).attribute('aria-label',label).style('width','100%');rfMassSlider.input(()=>rfSet('m',Number(rfMassSlider.value())));
  }
  createDiv('Mínimo '+min+(max===null?' · sem máximo explícito':' · máximo '+max)+(step==='any'?' · entrada livre':' · passo '+step))
    .parent(row).style('font-size','12px').style('margin-top','5px');rfInputs[key]=input;input.changed(()=>rfSet(key,rfRead(input)));
}
function rfSet(key,value) {
  const invalid=!Number.isFinite(value)||value<(key==='m'?.1:1)||
    (key==='m'&&(value>1||Math.abs(value*10-Math.round(value*10))>1e-7))||(key==='k'&&!Number.isInteger(value));
  if(invalid){rfMessage.html('Valor inválido. m: 0,1 a 1, passo 0,1; k: inteiro ≥ 1; F₀: número finito ≥ 1.');rfSync();return;}
  const next={...rf,[key]:value},d=rfModel(next);
  if(!Number.isFinite(d.w0)||!d.curves.every(c=>{
    const maxA=c.hasPeak?c.peakAmplitude:c.zeroLimit;
    return[c.gamma,c.zeta,c.atNatural,c.zeroLimit,maxA,rfY(maxA)].every(Number.isFinite)&&(!c.hasPeak||Number.isFinite(c.peakOmega));
  })){rfMessage.html('Valores fora da capacidade numérica. Reduza os parâmetros.');rfSync();return;}
  const changed=rf[key]!==value;rf=next;rfMessage.html('');if(changed)rfBuild();rfSync();rfRefresh();
}
function rfSetMax(value) {
  if(!Number.isFinite(value)||value<.1){rfMessage.html('Intervalo inválido: Ωmáx deve ser finito e ≥ 0,1 rad/s.');rfMaxInput.value(rfMax);return;}
  if(value!==rfMax){rfMax=value;rfFreq=Math.min(rfFreq,rfMax);rfBuild();rfLast=performance.now();rfFreqSlider.attribute('max',rfMax);rfFreqInput.attribute('max',rfMax);}
  rfMaxInput.value(rfMax);rfMessage.html('');rfRefresh();
}
function rfSync() {Object.keys(rfInputs).forEach(k=>rfInputs[k].value(rf[k]));rfMassSlider.value(rf.m);}

function rfSelect(index) {
  rfSelected=Number.isInteger(index)&&index>=0&&index<10?index:-1;
  if(rfSelected>=0){rfVisible[rfSelected]=true;rfCurveChecks[rfSelected].checked(true);}
  rfSelectedInput.selected(String(rfSelected));rfMessage.html('');rfRefresh();
}
function rfRestore() {
  rfPlay(false);const rebuild=Object.keys(rf).some(k=>rf[k]!==RF_INITIAL[k])||rfMax!==RF_VIEW.xmax;
  rf={...RF_INITIAL};rfMax=RF_VIEW.xmax;rfFreq=0;rfSpeed=.25;rfRepeat=false;rfSelected=-1;rfDrag=null;
  rfCamera={base:{...RF_VIEW},zoom:1,dx:0,dy:0};rfVisible.fill(true);rfCurveChecks.forEach(c=>c.checked(true));
  Object.keys(rfLayers).forEach(k=>{rfLayers[k]=!['grid','peaks','cursor'].includes(k);rfChecks[k].checked(rfLayers[k]);});
  rfSelectedInput.selected('-1');

  rfZoomInput.value(1);rfZoomLabel.html('1,00×');rfMaxInput.value(rfMax);rfSpeedInput.value(.25);rfRepeatInput.checked(false);
  rfFreqSlider.attribute('max',rfMax).value(0);rfFreqInput.attribute('max',rfMax).value(0);
  if(rebuild)rfBuild();rfSync();rfMessage.html('');rfRefresh();
}
function rfExport(){if(!rfPlaying)redraw();saveCanvas(rfCanvas,'ressonancia-forcada-amortecida','png');}

// 8. PAINEL E EXPLORAÇÃO DIDÁTICA
function rfUpdatePanel() {
  rfFreqSlider.value(rfFreq);if(document.activeElement!==rfFreqInput.elt)rfFreqInput.value(rfFreq.toFixed(5));
  const now=performance.now();if(rfPlaying&&now-rfPanelLast<100)return;rfPanelLast=now;
  const d=rfDerived,b=rfBounds();
  const rows=d.curves.map((c,i)=>'<tr'+(i===rfSelected?' style="background:#292929"':'')+'><td><span style="color:'+rfColor(i)+'">●</span> '+
    c.b.toFixed(1)+(rfVisible[i]?'':' (oculta)')+'</td><td>'+c.gamma.toFixed(4)+'</td><td>'+
    (c.hasPeak?c.peakOmega.toFixed(5):'Sem pico positivo')+'</td><td>'+(c.hasPeak?c.peakAmplitude.toFixed(5):'Limite: '+c.zeroLimit.toFixed(5))+
    '</td><td>'+c.atNatural.toFixed(5)+'</td></tr>').join('');
  let selected='';
  if(rfSelected>=0){
    const c=d.curves[rfSelected];selected='<p><strong>Curva selecionada:</strong> b = '+c.b.toFixed(1)+' kg/s; γ = '+c.gamma.toFixed(5)+' s⁻¹; ζ = '+c.zeta.toFixed(5)+'.<br>'+
      (c.hasPeak?'Pico em Ωᵣ = '+c.peakOmega.toFixed(5)+' rad/s, com A = '+c.peakAmplitude.toFixed(5)+' m.':'Não há pico em frequência positiva; supremo F₀/k = '+c.zeroLimit.toFixed(5)+' m.')+
      (rfLayers.cursor?'<br>No cursor: (Ω, A) = ('+rfFreq.toFixed(5)+' rad/s; '+rfCursorAmplitude(rfFreq,c.b).toFixed(5)+' m).':'')+'</p>';
  }
  const peakOutside=d.curves.some((c,i)=>rfVisible[i]&&c.hasPeak&&(c.peakOmega>rfMax||c.peakOmega<b.xmin||c.peakOmega>b.xmax||c.peakAmplitude>b.ymax));
  rfPanel.html('<h2>Parâmetros e resultados</h2><p>m = '+rf.m+' kg · k = '+rf.k+' N/m · F₀ = '+rf.F0+' N<br>Frequência natural ω₀ = '+d.w0.toFixed(5)+' rad/s.</p>'+
    '<div style="overflow-x:auto"><table><thead><tr><th>b (kg/s)</th><th>γ (s⁻¹)</th><th>Ωᵣ (rad/s)</th><th>A máxima (m)</th><th>A(ω₀) (m)</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+selected+
    '<p>Sem pico positivo: a amplitude diminui e tende a F₀/k quando Ω → 0⁺. O limite não é atingido no domínio Ω > 0.</p>'+
    (rfLayers.cursor?'<p>Cursor Ω = '+rfFreq.toFixed(5)+' rad/s · '+(rfPlaying?'Varredura em reprodução':'Pausado')+' · avanço '+rfSpeed.toFixed(2)+
      ' rad/s por segundo real.'+(rfFreq===0?' Em Ω = 0, os pontos vazados mostram o limite; a origem não pertence ao domínio original.':'')+'</p>':'<p>Visualização estática; cursor e varredura são opcionais.</p>')+
    '<p>Curvas amostradas em 0 &lt; Ω ≤ '+rfMax.toFixed(5)+' rad/s. Para investigar frequências posteriores, amplie o intervalo. O modelo é definido para todo Ω > 0.</p>'+
    (peakOutside?'<p>Há picos fora do intervalo ou da janela. Consulte a tabela, amplie Ωmáx quando necessário e ajuste a câmera.</p>':'')+
    '<p>Verificações analíticas: A(ω₀) = F₀/(bω₀); pico positivo quando b² &lt; 2mk. Não se impõe a condição de regime livre subcrítico.</p>');
}
function rfExplanation() {
  createDiv('<h2>Modelo matemático</h2><p>A(Ω) = F₀ / √[(k − mΩ²)² + (bΩ)²], para Ω > 0.<br>'+
    'ω₀ = √(k/m), γ = b/(2m), ζ = γ/ω₀.<br>Equação física: m y″ + b y′ + k y = F₀ cos(Ωt).</p>'+
    '<p>As curvas representam amplitudes estacionárias, não deslocamento em função do tempo. O pico real de deslocamento ocorre em Ωᵣ = √(ω₀² − 2γ²), quando b² &lt; 2mk. '+
    'Com amortecimento positivo, esse pico está abaixo de ω₀. A igualdade aproximada só vale para amortecimento fraco. A linha tracejada marca a frequência natural, e não o máximo de todas as curvas.</p>'+
    '<p>Se b² ≥ 2mk, a curva não tem pico em frequência positiva. A resposta forçada continua válida, inclusive quando o movimento livre correspondente não é subcrítico. '+
    'As unidades SI são uma convenção didática. Não foram acrescentados transientes, condições iniciais ou animação temporal do oscilador.</p>'+
    '<h2>Sugestões de exploração</h2><ol>'+
    '<li><strong>Amortecimento:</strong> selecione b = 0,1 e depois b = 1,0, mantendo m = k = 1. Ative os picos reais. Compare sua altura e posição com a linha natural.</li>'+
    '<li><strong>Força externa:</strong> dobre F₀. Observe que as amplitudes dobram, enquanto as frequências dos picos permanecem iguais. Investigue a proporcionalidade A ∝ F₀.</li>'+
    '<li><strong>Massa:</strong> use m = 0,1 e k = 1. Observe que somente b = 0,1; 0,2; 0,3; 0,4 mantêm pico positivo. Relacione isso a b² &lt; 2mk; amplie Ωmáx para enxergar os picos posteriores à janela original.</li>'+
    '<li><strong>Rigidez:</strong> mantenha m e altere k. Compare ω₀ = √(k/m), o deslocamento dos picos e o limite F₀/k nas baixas frequências. Ajuste intervalo e câmera quando necessário.</li>'+
    '<li><strong>Frequência natural e máximo:</strong> selecione uma curva e digite ω₀ no cursor; depois digite Ωᵣ da tabela. Compare A(ω₀) com A máxima e investigue quando a aproximação Ωᵣ ≈ ω₀ é adequada.</li>'+
    '</ol><p>A varredura de frequência é apenas uma apresentação das respostas estacionárias. A velocidade não descreve tempo físico nem o estabelecimento do regime estacionário. '+
    'Zoom, deslocamento, seleção e camadas não refazem as curvas. O cache é atualizado por m, k, F₀ ou pelo intervalo amostrado.</p>')
    .parent(rfRoot).style('padding','24px 8px');
}

// 9. INTERAÇÃO — seleção de curvas, cursor, deslocamento e zoom
function rfBindPointer() {
  const el=rfCanvas.elt;
  const local=e=>{const r=el.getBoundingClientRect();return{x:(e.clientX-r.left)*width/r.width,y:(e.clientY-r.top)*height/r.height};};
  el.addEventListener('pointerdown',e=>{
    if(e.button!==undefined&&e.button!==0)return;
    const q=local(e),p=rfPlot(),world=rfWorld(q.x,q.y);
    if(q.x<p.l||q.x>p.r||q.y<p.t||q.y>p.b)return;
    let hit=-1,best=16;
    if(rfLayers.cursor)RF_B.forEach((coef,i)=>{
      if(!rfVisible[i])return;const dist=Math.hypot(q.x-rfX(rfFreq),q.y-rfY(rfCursorAmplitude(rfFreq,coef)));
      if(dist<best){best=dist;hit=i;}
    });
    let atCursor=hit>=0;
    if(hit<0&&world.omega>0&&world.omega<=rfMax)RF_B.forEach((coef,i)=>{
      if(!rfVisible[i])return;const dist=Math.abs(q.y-rfY(rfAmplitude(world.omega,coef)));
      if(dist<best){best=dist;hit=i;}
    });
    if(hit>=0){rfPlay(false);rfSelect(hit);if(!atCursor)rfFreq=world.omega;rfLayers.cursor=true;rfChecks.cursor.checked(true);}
    rfDrag={type:hit>=0?'cursor':'pan',last:q};el.setPointerCapture(e.pointerId);e.preventDefault();rfRefresh();
  });
  el.addEventListener('pointermove',e=>{
    if(!rfDrag)return;const q=local(e);
    if(rfDrag.type==='cursor'){rfFreq=Math.max(0,Math.min(rfMax,rfWorld(q.x,q.y).omega));rfLast=performance.now();}
    else{const prev=rfWorld(rfDrag.last.x,rfDrag.last.y),current=rfWorld(q.x,q.y);rfCamera.dx+=prev.omega-current.omega;rfCamera.dy+=prev.A-current.A;}
    rfDrag.last=q;e.preventDefault();rfRefresh();
  });
  ['pointerup','pointercancel','lostpointercapture'].forEach(event=>el.addEventListener(event,()=>{rfDrag=null;}));
  el.addEventListener('wheel',e=>{rfSetZoom(rfCamera.zoom*Math.exp(-Math.max(-200,Math.min(200,e.deltaY))*.002),local(e));e.preventDefault();},{passive:false});
}
function rfWidth(){return Math.max(280,oceanHost.elt.clientWidth);}
function rfHeight(){return Math.max(340,Math.min(650,Math.round(window.innerHeight*.64)));}
function windowResized(){resizeCanvas(rfWidth(),rfHeight());rfRefresh();}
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
