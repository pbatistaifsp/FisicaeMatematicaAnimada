// INTERFERÊNCIA ENTRE ONDAS HARMÔNICAS PROGRESSIVAS — ETAPA 3
// Dependência: somente p5.js, em modo global.

// 1. CONSTANTES E PARÂMETROS
const IW_INITIAL={A1:.92,k1:3.2,w1:2,A2:.63,k2:.3,w2:.5,phi:3.6,t:2.3,speed:1};
const IW_VIEW={xmin:-1.9777316522707196,xmax:83.56007823725567,
 ymin:-3.6263124038747416,ymax:3.6215455664011365};
const IW_N=40000;
const IW_CACHE_MAX=200;
const IW_EPS=1e-9;
const IW_BASE_RATE=1; // Convenção: 1 unidade de t/segundo real em 1×.
const IW_COLORS=['#6042a6','#c74440','#000000'];
let iw={...IW_INITIAL},iwClock=iw.t,iwPlaying=false,iwLast=0;
let iwX,iwBasis=[],iwY=[],iwQuadrature=[],iwSum,iwEnvelope;
let iwSpatialDirty=[true,true],iwTemporalDirty=[true,true];
let iwBuilds=[0,0],iwUpdates=[0,0],iwSumUpdates=0;
let iwRoot,iwCanvas,iwControls,iwPanel,iwError,iwPlayButton;
let iwUI={},iwPanelStamp='',iwFrameStamp='';
const IW_PALETTES={Desmos:['#6042a6','#c74440','#000000'],Bauhaus:['#3284cc','#e6b422','#e84b35']};
const IW_DEFAULT_LAYERS={wave1:true,wave2:true,sum:true,grid:true,axes:false,labels:false,envelope:false,probe:false};
let iwLayers={...IW_DEFAULT_LAYERS},iwPalette='Desmos';
let iwColors=[...IW_PALETTES.Desmos],iwSelected=2,iwProbeX=10,iwDrag=null;
let iwCamera={zoom:1,cx:(IW_VIEW.xmin+IW_VIEW.xmax)/2,cy:(IW_VIEW.ymin+IW_VIEW.ymax)/2};

// 2. MODELO MATEMÁTICO
function iwWave(i,p=iw){
 return i===0?{A:p.A1,K:p.k1,O:p.w1,phi:0}:
  {A:p.A2,K:p.k2,O:p.w2,phi:p.phi};
}
function iwValue(i,x,t=iw.t,p=iw){
 if(!(x>0))return null; // Restrição original x > 0.
 const q=iwWave(i,p);
 return q.A*Math.sin(q.K*x-q.O*t+q.phi);
}
function iwResultant(x,t=iw.t,p=iw){
 if(!(x>0))return null;
 return iwValue(0,x,t,p)+iwValue(1,x,t,p);
}
function iwDerived(q){
 return {lambda:q.K>0?2*Math.PI/q.K:null,
 T:q.O>0?2*Math.PI/q.O:null,c:q.K>0?q.O/q.K:null};
}
function iwAdvance(t,seconds,speed){
 return (t+seconds*IW_BASE_RATE*speed)%10;
}
function iwValid(value,min,max,step){
 return Number.isFinite(value)&&value>=min&&value<=max&&
 (step===null||Math.abs((value-min)/step-Math.round((value-min)/step))<1e-7);
}

// 3. GERAÇÃO DOS OBJETOS — dados em coordenadas matemáticas
function iwGenerateX(){
 iwX=new Float64Array(IW_N+1);
 for(let j=0;j<=IW_N;j++)iwX[j]=IW_EPS+(IW_CACHE_MAX-IW_EPS)*j/IW_N;
 iwSum=new Float64Array(IW_N+1);iwEnvelope=new Float64Array(IW_N+1);
}
function iwPrepareWave(i){
 const q=iwWave(i),a=new Float64Array(IW_N+1),b=new Float64Array(IW_N+1);
 for(let j=0;j<=IW_N;j++){a[j]=Math.sin(q.K*iwX[j]);b[j]=Math.cos(q.K*iwX[j]);}
 iwBasis[i]={a,b};iwY[i]=new Float64Array(IW_N+1);iwQuadrature[i]=new Float64Array(IW_N+1);
 iwSpatialDirty[i]=false;iwTemporalDirty[i]=true;iwBuilds[i]++;
}
function iwUpdateWave(i){
 const q=iwWave(i),phase=-q.O*iw.t+q.phi;
 const c=Math.cos(phase),s=Math.sin(phase),base=iwBasis[i];
 for(let j=0;j<=IW_N;j++){iwY[i][j]=q.A*(base.a[j]*c+base.b[j]*s);iwQuadrature[i][j]=q.A*(base.b[j]*c-base.a[j]*s);}
 iwTemporalDirty[i]=false;iwUpdates[i]++;
}
function iwUpdateData(){
 let changed=false;
 for(let i=0;i<2;i++){
  if(iwSpatialDirty[i])iwPrepareWave(i);
  if(iwTemporalDirty[i]){iwUpdateWave(i);changed=true;}
 }
 if(changed){for(let j=0;j<=IW_N;j++){iwSum[j]=iwY[0][j]+iwY[1][j];iwEnvelope[j]=Math.hypot(iwSum[j],iwQuadrature[0][j]+iwQuadrature[1][j]);}iwSumUpdates++;}
}

// 4. TRANSFORMAÇÃO ENTRE COORDENADAS MATEMÁTICAS E TELA
function iwSX(x){const b=iwBounds();return (x-b.xmin)*width/(b.xmax-b.xmin);}

function iwSY(y){const b=iwBounds();return height-(y-b.ymin)*height/(b.ymax-b.ymin);}

function iwSize(){const w=Math.max(1,waveHost.elt.clientWidth);
 return {w:Math.round(w),h:Math.round(w*.45)};}

// 5. ANIMAÇÃO — repetição somente para a frente
function iwTick(){
 const now=performance.now(),elapsed=(now-iwLast)/1000;iwLast=now;
 if(!iwPlaying||document.hidden)return;
 iwClock=iwAdvance(iwClock,elapsed,iw.speed);
 // Relógio contínuo, parâmetro do modelo com passo 0,1.
 const t=Math.min(10,Math.max(0,Math.round(iwClock*10)/10));
 if(t!==iw.t){iw.t=t;iwTemporalDirty=[true,true];}
}
function iwPlay(on){
 if(iwPlaying&&!on)iwTick();
 iwPlaying=on;iwLast=performance.now();
 if(on)loop();else noLoop();
 iwPlayButton.html(on?'Pausar':'Reproduzir');iwRefresh();
}
function iwRestart(){
 iwClock=0;iw.t=0;iwLast=performance.now();iwTemporalDirty=[true,true];
 iwSyncTime();iwRefresh(); // Mantém pausa ou reprodução.
}
function iwSetTime(t){
 iwPlaying=false;noLoop();iwPlayButton.html('Reproduzir');
 iwClock=t;iw.t=t;iwLast=performance.now();iwTemporalDirty=[true,true];
 iwRefresh();
}
function iwRefresh(){if(!iwPlaying)redraw();}

// 6. DESENHO E INICIALIZAÇÃO
function setup(){
 iwInstallStyle();iwRoot=createDiv().id('iw-app');
 createElement('h1','Interferência entre Ondas Harmônicas Progressivas').parent(iwRoot);
 waveLayout(iwRoot);
 createElement('p','Duas componentes independentes e sua soma. Explore fase, propagação e superposição.').addClass('intro').parent(waveNotes);
 const size=iwSize();iwCanvas=createCanvas(size.w,size.h);iwCanvas.parent(waveHost);iwCanvas.elt.style.touchAction='none';
 pixelDensity(Math.min(window.devicePixelRatio||1,2));
 iwGenerateX();iwCreateInterface();iwBindPointer();iwLast=performance.now();
 document.addEventListener('visibilitychange',()=>{iwLast=performance.now();});
 describe('Duas ondas progressivas e sua soma, para x positivo. Controles no painel lateral; seleção, câmera e limites fasoriais opcionais.');
 noLoop();
}

function draw(){
 iwTick();iwUpdateData();
 const stamp=JSON.stringify([iwSumUpdates,iwCamera,iwLayers,iwColors,iwPalette,iwProbeX,iwSelected,iwPlaying,iw.speed,width,height]);
 if(stamp===iwFrameStamp)return;iwFrameStamp=stamp;
 background(0);iwDrawGrid();
 if(iwLayers.envelope){iwDrawCurve(iwEnvelope,'#999999',1,1,true);iwDrawCurve(iwEnvelope,'#999999',1,-1,true);}
 if(iwLayers.wave1)iwDrawCurve(iwY[0],iwColor(0),1.5);
 if(iwLayers.wave2)iwDrawCurve(iwY[1],iwColor(1),1.5);
 if(iwLayers.sum)iwDrawCurve(iwSum,iwColor(2),2.5);
 if(iwLayers.probe)iwDrawProbe();
 if(iwLayers.labels){noStroke();fill(255);textSize(13);textAlign(LEFT,TOP);
  text('t = '+iw.t.toFixed(1).replace('.',',')+'  •  '+(iwPlaying?'Reprodução':'Pausa'),12,10);
  for(let i=0;i<3;i++){fill(iwColor(i));text(i===2?'Resultante':'Onda '+(i+1),12,30+i*18);}}
 iwSyncTime();iwUpdatePanel();
}

function iwDrawCurve(values,color,weight,sign=1,dashed=false){
 const b=iwBounds(),dx=(IW_CACHE_MAX-IW_EPS)/IW_N;
 const lo=Math.max(0,Math.floor((b.xmin-IW_EPS)/dx)-1),hi=Math.min(IW_N,Math.ceil((b.xmax-IW_EPS)/dx)+1);
 noFill();stroke(color);strokeWeight(weight);drawingContext.setLineDash(dashed?[5,5]:[]);beginShape();
 const scaleX=width/(b.xmax-b.xmin),scaleY=height/(b.ymax-b.ymin);
 for(let j=lo;j<=hi;j++)vertex((iwX[j]-b.xmin)*scaleX,height-(sign*values[j]-b.ymin)*scaleY);endShape();drawingContext.setLineDash([]);
}

function iwNiceStep(target){
 const power=Math.pow(10,Math.floor(Math.log10(target))),r=target/power;
 return (r<=1?1:r<=2?2:r<=5?5:10)*power;
}
function iwDrawGrid(){
 const b=iwBounds();
 if(iwLayers.grid){const sx=iwNiceStep((b.xmax-b.xmin)/10),sy=iwNiceStep((b.ymax-b.ymin)/8);
  stroke(45);strokeWeight(.6);
  for(let x=Math.ceil(b.xmin/sx)*sx;x<=b.xmax;x+=sx)line(iwSX(x),0,iwSX(x),height);
  for(let y=Math.ceil(b.ymin/sy)*sy;y<=b.ymax;y+=sy)line(0,iwSY(y),width,iwSY(y));}
 if(iwLayers.axes){stroke(230);strokeWeight(1);line(iwSX(0),0,iwSX(0),height);line(0,iwSY(0),width,iwSY(0));
  if(iwLayers.labels){noStroke();fill(255);textSize(13);textAlign(RIGHT,BOTTOM);text('x',width-8,Math.min(height-8,Math.max(18,iwSY(0)-4)));text('y',Math.min(width-8,Math.max(18,iwSX(0)+18)),18);}}
}

function windowResized(){const size=iwSize();resizeCanvas(size.w,size.h,true);iwRefresh();}

// 7. INTERFACE E EVENTOS — no painel lateral
function iwInstallStyle(){createElement('style',`
 html,body{margin:0;background:#000;color:#fff;font-family:Arial,sans-serif}
 #iw-app{max-width:1180px;margin:24px auto;padding:0 16px 30px;color:#fff}
 #iw-app h1{text-align:center;font-size:clamp(25px,4vw,38px);margin:0 0 10px}
 #iw-app .intro{text-align:center;line-height:1.5;margin:0 0 22px;color:#fff}
 #iw-app canvas{display:block;width:100%;border:1px solid #555;box-sizing:border-box}
 #iw-app .groups{display:grid;grid-template-columns:repeat(auto-fit,minmax(245px,1fr));gap:12px;margin-top:16px}
 #iw-app section{padding:18px;background:#111;border:1px solid #333;min-width:0;border-radius:8px}
 #iw-app h2{font-size:20px;margin:0 0 16px}#iw-app h3{font-size:17px}
 #iw-app p,#iw-app li{line-height:1.55}#iw-app label{display:block;margin:12px 0 6px;color:#fff}
 #iw-app .row{display:flex;gap:8px;align-items:center}#iw-app input[type=range]{width:100%;accent-color:#eee}
 #iw-app input[type=number]{width:74px}#iw-app input,#iw-app select,#iw-app button{box-sizing:border-box;font:inherit}
 #iw-app input[type=number],#iw-app select{background:#222;color:#fff;border:1px solid #666;border-radius:5px;padding:7px}
 #iw-app button,.iw-download{background:#222;color:#fff;border:1px solid #666;border-radius:6px;padding:9px 12px;cursor:pointer;display:inline-block;text-decoration:none}
 #iw-app button:hover,.iw-download:hover{background:#333}#iw-app .buttons{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}
 #iw-app .actions{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}
 #iw-app small{display:block;color:#fff;line-height:1.5;margin:6px 0}#iw-app .check label{display:inline;margin-left:6px}
 #iw-app .check{margin:10px 0}#iw-app input[type=color]{width:46px;height:30px;padding:0;border:0;background:none}
 #iw-app .panel,#iw-app .math{margin-top:16px}#iw-app .table{overflow-x:auto}
 #iw-app table{width:100%;border-collapse:collapse;font-size:14px}#iw-app th,#iw-app td{text-align:left;padding:10px;border-bottom:1px solid #444;white-space:nowrap;color:#fff}
 #iw-app .error{color:#ffcd79;min-height:24px;margin-top:12px}#iw-app .equation{padding:12px;background:#1b1b1b;overflow-x:auto;white-space:nowrap}
 #iw-app a{color:#a9cbff}#iw-app button:focus-visible,#iw-app input:focus-visible,#iw-app select:focus-visible{outline:2px solid #fff;outline-offset:3px}
 `);}

function iwGroup(parent,title){const group=createElement('section').parent(parent);createElement('h2',title).parent(group);return group;}
function iwPair(parent,key,label,min,max,step){
 const id='iw-'+key;createElement('label',label).attribute('for',id).parent(parent);
 const row=createDiv().addClass('row').parent(parent);
 const slider=createElement('input').attribute('type','range').attribute('min',min).attribute('max',max)
  .attribute('step',step===null?'any':step).id(id).parent(row);slider.value(iw[key]);
 const number=createInput(String(iw[key]),'number').attribute('min',min).attribute('max',max)
  .attribute('step',step===null?'any':step).attribute('aria-label',label+' — valor numérico').parent(row);
 createElement('small','Intervalo '+min+' a '+(key==='phi'?'2π':max)+
  (step===null?'; entrada contínua.':'; passo '+step+'.')).parent(parent);
 const accept=v=>{
  if(!iwValid(v,min,max,step)){iwError.html(label+': informe um número entre '+min+' e '+max+
   (step===null?'.':', em passos de '+step+'.'));return false;}
  iwError.html('');iwSetParameter(key,v);slider.value(v);number.value(v);return true;
 };
 slider.input(()=>accept(Number(slider.value())));
 number.changed(()=>{const text=String(number.value()).trim();if(!accept(text===''?NaN:Number(text)))number.value(iw[key]);});
 iwUI[key]={slider,number};
}
function iwSetParameter(key,value){
 if(key==='t'){iwSetTime(value);return;}
 if(key==='speed'){iwTick();iw.speed=value;iwRefresh();return;}
 if(iw[key]===value)return;
 iw[key]=value;
 const i=['A1','k1','w1'].includes(key)?0:1;
 if(key==='k1'||key==='k2')iwSpatialDirty[i]=true;
 iwTemporalDirty[i]=true;iwRefresh();
}
function iwCreateInterface(){
 iwControls=createDiv().addClass('groups').parent(waveSide);
 const first=iwGroup(iwControls,'Onda 1');
 iwPair(first,'A1','Amplitude A₁',0,1,null);iwPair(first,'k1','Número de onda k₁',.1,10,.1);iwPair(first,'w1','Frequência angular w₁',0,10,null);
 const second=iwGroup(iwControls,'Onda 2');
 iwPair(second,'A2','Amplitude A₂',0,1,null);iwPair(second,'k2','Número de onda k₂',0,10,.1);iwPair(second,'w2','Frequência angular w₂',0,10,.1);iwPair(second,'phi','Defasagem φ em radianos',0,2*Math.PI,null);
 const animation=iwGroup(iwControls,'Reprodução');iwPair(animation,'t','Tempo t',0,10,.1);iwPair(animation,'speed','Velocidade de apresentação',.1,5,.1);
 iwControls.elt.prepend(animation.elt);
 const ab=createDiv().addClass('buttons').parent(animation);iwPlayButton=createButton('Reproduzir').parent(ab);iwPlayButton.mousePressed(()=>iwPlay(!iwPlaying));createButton('Reiniciar').parent(ab).mousePressed(iwRestart);
 createElement('small','1× = uma unidade de t por segundo real, convenção adotada na etapa 2. Repetição para a frente de 0 a 10. Reiniciar mantém pausa/reprodução; ajustar t pausa.').parent(waveNotes);
 const camera=iwGroup(iwControls,'Visualização');
 createElement('label','Zoom de tela').attribute('for','iw-zoom').parent(camera);iwUI.zoom=createSlider(.5,10,1,.1).id('iw-zoom').parent(camera);iwUI.zoom.input(()=>iwZoom(Number(iwUI.zoom.value())));
 iwUI.zoomLabel=createElement('small','1×').parent(camera);
 const cb=createDiv().addClass('buttons').parent(camera);createButton('Centralizar').parent(cb).mousePressed(iwCenter);

 createElement('small','Arraste o fundo para deslocar; roda do mouse para zoom. Clique perto de uma curva para selecionar. Câmera não altera o modelo. A navegação mostra x até 200; as equações valem para todo x > 0.').parent(waveNotes);
 const layers=iwGroup(iwControls,'Camadas');Object.entries({wave1:'Onda 1',wave2:'Onda 2',sum:'Resultante',grid:'Grade',axes:'Eixos',labels:'Rótulos',envelope:'Limites fasoriais ±R',probe:'Posição selecionada'}).forEach(([key,label])=>iwCheck(layers,key,label));
 const colors=iwGroup(iwControls,'Cores');createElement('label','Paleta').attribute('for','iw-palette').parent(colors);iwUI.palette=createSelect().id('iw-palette').parent(colors);['Desmos','Bauhaus','Personalizada'].forEach(x=>iwUI.palette.option(x));
 iwUI.palette.changed(()=>{iwPalette=iwUI.palette.value();if(IW_PALETTES[iwPalette])iwColors=[...IW_PALETTES[iwPalette]];iwSyncExtras();iwRefresh();});
 iwUI.colors=iwColors.map((color,i)=>{const row=createDiv().addClass('row').parent(colors);createElement('label',i===2?'Resultante':'Onda '+(i+1)).attribute('for','iw-color-'+i).parent(row);const input=createInput(color,'color').id('iw-color-'+i).parent(row);input.input(()=>{iwColors[i]=input.value();iwPalette='Personalizada';iwUI.palette.selected(iwPalette);iwRefresh();});return input;});
 createElement('small','No fundo preto, a resultante preta da paleta Desmos é desenhada em branco para manter a visibilidade.').parent(waveNotes);
 const inspection=iwGroup(iwControls,'Inspeção e configuração');createElement('label','Objeto selecionado').attribute('for','iw-selected').parent(inspection);iwUI.selected=createSelect().id('iw-selected').parent(inspection);['Onda 1','Onda 2','Resultante'].forEach((x,i)=>iwUI.selected.option(x,String(i)));
 iwUI.selected.changed(()=>{iwSelected=Number(iwUI.selected.value());iwLayers.probe=true;iwSyncExtras();iwRefresh();});
 createElement('label','Posição x — 0 < x ≤ 200').attribute('for','iw-probe-x').parent(inspection);iwUI.probeX=createInput('10','number').id('iw-probe-x').attribute('min',.001).attribute('max',200).attribute('step','any').parent(inspection);
 iwUI.probeX.changed(()=>{const text=String(iwUI.probeX.value()).trim(),x=text===''?NaN:Number(text);if(!Number.isFinite(x)||x<=0||x>200){iwError.html('Inspeção: informe 0 < x ≤ 200.');iwUI.probeX.value(iwProbeX);return;}iwError.html('');iwProbeX=x;iwLayers.probe=true;iwSyncExtras();iwRefresh();});
 const ib=createDiv().addClass('buttons').parent(inspection);createButton('Restaurar início').parent(ib).mousePressed(iwRestore);createButton('Exportar PNG').parent(ib).mousePressed(()=>saveCanvas(iwCanvas,'interferencia-ondas-progressivas','png'));
 createElement('small','A exportação inclui somente o canvas. O domínio exclui x = 0.').parent(waveNotes);
 iwError=createDiv().addClass('error').attribute('role','status').parent(iwRoot);iwPanel=createElement('section').addClass('panel').parent(iwRoot);iwCreateExplanation(second,inspection);iwSyncExtras();
}

function iwSyncTime(){
 iwUI.t.slider.value(iw.t);
 if(document.activeElement!==iwUI.t.number.elt)iwUI.t.number.value(iw.t);
}
function iwFmt(value){return value===null?'Não definido':value.toFixed(4).replace('.',',');}
function iwUpdatePanel(){
 const stamp=JSON.stringify([iw,iwPlaying,iwSelected,iwProbeX]);if(stamp===iwPanelStamp)return;iwPanelStamp=stamp;
 let rows='';for(let i=0;i<2;i++){const q=iwWave(i),d=iwDerived(q);const status=q.A===0?'Componente nula':q.K===0?(q.O===0?'Constante':'Uniforme no espaço'):q.O===0?'Perfil estático':'Para a direita';
 rows+=`<tr><td>Onda ${i+1}</td><td>${iwFmt(q.A)}</td><td>${iwFmt(q.K)}</td><td>${iwFmt(q.O)}</td><td>${iwFmt(d.lambda)}</td><td>${iwFmt(d.T)}</td><td>${iwFmt(d.c)}</td><td>${status}</td></tr>`;}
 const values=iwAt(iwProbeX),y=iwSelected===2?values.sum:values.y[iwSelected],derivative=iwSelected===2?values.u[0]+values.u[1]:values.u[iwSelected],q=iwSelected<2?iwWave(iwSelected):null;
 const relativeK=iw.k2-iw.k1,relativeW=iw.w2-iw.w1;
 const pattern=iw.A1===0||iw.A2===0?'Uma ou ambas as componentes são nulas.':relativeK===0&&relativeW===0?'Mesmos K e Ω: amplitude fasorial constante.':'A diferença de fase depende de x, de t, ou de ambos.';
 iwPanel.html(`<h2>Parâmetros e resultados</h2><p>${iwPlaying?'Em reprodução':'Pausado'} · t = ${iw.t.toFixed(1).replace('.',',')} · apresentação ${iw.speed.toFixed(1).replace('.',',')}× · φ = ${iwFmt(iw.phi)} rad.</p>
 <div class="table"><table><thead><tr><th>Componente</th><th>A</th><th>K</th><th>Ω</th><th>λ</th><th>T</th><th>c = Ω/K</th><th>Estado</th></tr></thead><tbody>${rows}</tbody></table></div>
 <p>ΔK = ${iwFmt(relativeK)}; ΔΩ = ${iwFmt(relativeW)}. ${pattern}<br>Período espacial de R: ${relativeK===0?'sem modulação espacial':iwFmt(2*Math.PI/Math.abs(relativeK))}; período temporal de R numa posição fixa: ${relativeW===0?'sem modulação temporal':iwFmt(2*Math.PI/Math.abs(relativeW))}. Esses períodos descrevem a fase relativa; para componente nula, R é constante.</p>
 <h3>Seleção — ${iwSelected===2?'Resultante':'Onda '+(iwSelected+1)}</h3><p>x = ${iwFmt(iwProbeX)}; y = ${iwFmt(y)}; ∂y/∂t = ${iwFmt(derivative)}.<br>${q?'Expressão: A sen(Kx − Ωt + φᵢ). A = '+iwFmt(q.A)+'; K = '+iwFmt(q.K)+'; Ω = '+iwFmt(q.O)+'; φᵢ = '+iwFmt(q.phi)+' rad.':'Expressão: y₁ + y₂. A soma não possui, em geral, uma única velocidade de propagação.'} Domínio: x > 0.</p>
 <p>Na posição selecionada: Δ = ${iwFmt(values.delta)} rad; R = ${iwFmt(values.R)}; |y₁ + y₂| ≤ R: ${Math.abs(values.sum)<=values.R+1e-10?'verificado':'rever configuração'}.<br>Limites possíveis de R pela relação de fase: |A₁ − A₂| = ${iwFmt(Math.abs(iw.A1-iw.A2))}; A₁ + A₂ = ${iwFmt(iw.A1+iw.A2)}. Uma ordenada zero da soma não implica R = 0.</p>
 <small>Unidades não declaradas no original. Se x e t forem m e s, K será rad/m, Ω será rad/s, λ será m, T será s e c será m/s. A unidade de y deve ser definida separadamente. K = 0: velocidade e comprimento de onda não definidos; Ω = 0: sem período temporal finito. Para amplitude nula, razões exibidas são parâmetros formais.</small>`);
}

// 8. CÂMERA, SELEÇÃO E LIMITE FASORIAL — recursos adicionais
function iwBounds(){const dx=(IW_VIEW.xmax-IW_VIEW.xmin)/iwCamera.zoom,dy=(IW_VIEW.ymax-IW_VIEW.ymin)/iwCamera.zoom;return {xmin:iwCamera.cx-dx/2,xmax:iwCamera.cx+dx/2,ymin:iwCamera.cy-dy/2,ymax:iwCamera.cy+dy/2};}
function iwWorld(px,py){const b=iwBounds();return {x:b.xmin+px/width*(b.xmax-b.xmin),y:b.ymax-py/height*(b.ymax-b.ymin)};}
function iwClampCamera(){const half=(IW_VIEW.xmax-IW_VIEW.xmin)/(2*iwCamera.zoom);iwCamera.cx=Math.max(-2+half,Math.min(IW_CACHE_MAX-half,iwCamera.cx));iwCamera.cy=Math.max(-50,Math.min(50,iwCamera.cy));}
function iwZoom(value,px=width/2,py=height/2){const before=iwWorld(px,py);iwCamera.zoom=Math.max(.5,Math.min(10,value));const after=iwWorld(px,py);iwCamera.cx+=before.x-after.x;iwCamera.cy+=before.y-after.y;iwClampCamera();iwSyncExtras();iwRefresh();}
function iwCenter(){iwCamera={zoom:1,cx:(IW_VIEW.xmin+IW_VIEW.xmax)/2,cy:(IW_VIEW.ymin+IW_VIEW.ymax)/2};iwSyncExtras();iwRefresh();}
function iwColor(i){return iwPalette==='Desmos'&&i===2&&iwColors[i]==='#000000'?'#ffffff':iwColors[i];}
function iwAt(x,t=iw.t){const q0=iwWave(0),q1=iwWave(1),phase=[q0.K*x-q0.O*t,q1.K*x-q1.O*t+q1.phi];const y=[q0.A*Math.sin(phase[0]),q1.A*Math.sin(phase[1])];return {y,sum:y[0]+y[1],u:[-q0.A*q0.O*Math.cos(phase[0]),-q1.A*q1.O*Math.cos(phase[1])],delta:phase[1]-phase[0],R:Math.hypot(y[0]+y[1],q0.A*Math.cos(phase[0])+q1.A*Math.cos(phase[1]))};}
function iwDrawProbe(){const x=iwSX(iwProbeX),a=iwAt(iwProbeX);stroke(200);strokeWeight(1);drawingContext.setLineDash([4,5]);line(x,0,x,height);drawingContext.setLineDash([]);stroke(iwColor(iwSelected));strokeWeight(2);noFill();circle(x,iwSY(iwSelected===2?a.sum:a.y[iwSelected]),14);}
function iwCheck(parent,key,label){const row=createDiv().addClass('check').parent(parent),id='iw-layer-'+key;const input=createInput('','checkbox').id(id).parent(row);input.elt.checked=iwLayers[key];createElement('label',label).attribute('for',id).parent(row);input.changed(()=>{iwLayers[key]=input.elt.checked;iwRefresh();});iwUI[key]=input;}
function iwSyncExtras(){iwUI.zoom.value(iwCamera.zoom);iwUI.zoomLabel.html(iwCamera.zoom.toFixed(2).replace('.',',')+'×');Object.keys(iwLayers).forEach(k=>iwUI[k].elt.checked=iwLayers[k]);iwUI.palette.selected(iwPalette);iwUI.colors.forEach((el,i)=>el.value(iwColors[i]));iwUI.selected.selected(String(iwSelected));iwUI.probeX.value(iwProbeX);}
function iwRestore(){const old={...iw};iw={...IW_INITIAL};iwPlaying=false;noLoop();iwClock=iw.t;iwLast=performance.now();for(let i=0;i<2;i++){const key='k'+(i+1);iwSpatialDirty[i]=iwSpatialDirty[i]||old[key]!==iw[key];iwTemporalDirty[i]=true;}iwLayers={...IW_DEFAULT_LAYERS};iwPalette='Desmos';iwColors=[...IW_PALETTES.Desmos];iwSelected=2;iwProbeX=10;Object.keys(IW_INITIAL).forEach(k=>{iwUI[k].slider.value(iw[k]);iwUI[k].number.value(iw[k]);});iwPlayButton.html('Reproduzir');iwError.html('');iwCenter();}
function iwBindPointer(){const el=iwCanvas.elt,pos=e=>{const r=el.getBoundingClientRect();return {x:(e.clientX-r.left)*width/r.width,y:(e.clientY-r.top)*height/r.height};};el.addEventListener('pointerdown',e=>{if(e.button!==0)return;const p=pos(e);iwDrag={...p,lastX:p.x,lastY:p.y,moved:false};el.setPointerCapture(e.pointerId);});el.addEventListener('pointermove',e=>{if(!iwDrag)return;const p=pos(e),dx=p.x-iwDrag.lastX,dy=p.y-iwDrag.lastY;if(Math.hypot(p.x-iwDrag.x,p.y-iwDrag.y)>4)iwDrag.moved=true;if(iwDrag.moved){const b=iwBounds();iwCamera.cx-=dx/width*(b.xmax-b.xmin);iwCamera.cy+=dy/height*(b.ymax-b.ymin);iwClampCamera();iwRefresh();}iwDrag.lastX=p.x;iwDrag.lastY=p.y;});const finish=e=>{if(!iwDrag)return;if(e.type!=='pointercancel'&&!iwDrag.moved){const p=pos(e),q=iwWorld(p.x,p.y);if(q.x>0&&q.x<=IW_CACHE_MAX){const a=iwAt(q.x),values=[...a.y,a.sum];let best=-1,d=Infinity;for(let i=0;i<3;i++)if(iwLayers[['wave1','wave2','sum'][i]]){const distance=Math.abs(p.y-iwSY(values[i]));if(distance<d){d=distance;best=i;}}if(best>=0&&d<24){iwSelected=best;iwProbeX=q.x;iwLayers.probe=true;iwSyncExtras();iwRefresh();}}}iwDrag=null;};el.addEventListener('pointerup',finish);el.addEventListener('pointercancel',finish);el.addEventListener('wheel',e=>{e.preventDefault();const p=pos(e);iwZoom(iwCamera.zoom*Math.exp(-e.deltaY*.001),p.x,p.y);},{passive:false});}

// 9. EXPLICAÇÃO MATEMÁTICA E CINCO PROPOSTAS DE EXPLORAÇÃO
function iwCreateExplanation(second,inspection){const section=createElement('section').addClass('math').parent(iwRoot);section.html(`<h2>Superposição e relação de fase</h2><div class="equation">y₁ = A₁ sen(k₁x − w₁t)<br>y₂ = A₂ sen(k₂x − w₂t + φ)<br>y = y₁ + y₂, para x > 0.</div>
<p>As componentes possuem controles independentes. Para K > 0 e Ω > 0, cada perfil avança para a direita com c = Ω/K. A derivada ∂y/∂t representa a variação da ordenada em uma posição fixa e é diferente da velocidade de propagação.</p>
<p>A diferença de fase é Δ = (k₂ − k₁)x − (w₂ − w₁)t + φ. O limite fasorial é R = √(A₁² + A₂² + 2A₁A₂ cos Δ), e |y| ≤ R. A camada ±R foi acrescentada para exploração; ela não estava na construção original. Seus máximos não precisam coincidir com os máximos locais da curva resultante. Quando as diferenças de frequência ou de número de onda são grandes, não se deve tratar R automaticamente como uma envoltória lenta de batimentos.</p>
<p>A velocidade de apresentação não altera as frequências do modelo. Em 1×, t avança uma unidade por segundo real: convenção da adaptação, sem aferição da duração no Desmos. O relógio interno é contínuo e o parâmetro aplicado às curvas avança em passos de 0,1. Ao alcançar 10, retorna a 0 e pode produzir um salto visual. Zoom e deslocamento alteram apenas a janela; as escalas dos eixos são independentes.</p>
<h2>Propostas de exploração</h2><ol>
<li><strong>Reforço e cancelamento.</strong> Pause e use A₁ = A₂ = 1, k₁ = k₂ = 1, w₁ = w₂ = 2. Compare φ = 0 e φ = π (use os botões de Onda 2). Observe R = 2 no primeiro caso e a soma praticamente nula no segundo, dentro da precisão numérica.</li>
<li><strong>Amplitudes diferentes.</strong> Mantenha os parâmetros anteriores, use A₂ = 0,5 e φ = π. Observe R = 0,5 e a amplitude residual da resultante. Investigue R = |A₁ − A₂|; uma ordenada instantânea zero não significa cancelamento completo da oscilação.</li>
<li><strong>Diferença espacial de fase.</strong> Use A₁ = A₂ = 1, w₁ = w₂ = 2, k₁ = 1 e k₂ = 1,5, com φ = 0. Ative ±R e compare posições x. O padrão de R é fixo no tempo e repete espacialmente a cada 2π/0,5.</li>
<li><strong>Modulação temporal local.</strong> Use A₁ = A₂ = 1, k₁ = k₂ = 1, w₁ = 2 e w₂ = 3, com φ = 0. Selecione x = 10 e reproduza. R é uniforme no espaço e varia no tempo, com período 2π. Compare a oscilação das componentes com essa variação.</li>
<li><strong>Componente uniforme no espaço.</strong> Use k₂ = 0, w₂ = 0,5 e A₂ = 0,63. Observe a linha horizontal oscilando e seu efeito sobre a soma. Compare com w₂ = 0, quando ela se torna constante. Explique por que c₂ = w₂/k₂ não pode ser calculada nesses casos.</li></ol>
<p>Origem: <a href="https://www.desmos.com/calculator/ekufkae3mk?lang=pt-BR" target="_blank" rel="noopener">construção no Desmos</a>.</p>`);
const actions=createDiv().addClass('buttons').parent(second);for(const [label,value] of [['φ = 0',0],['φ = π',Math.PI],['φ = 2π',2*Math.PI]])createButton(label).parent(actions).mousePressed(()=>{iwSetParameter('phi',value);iwUI.phi.slider.value(value);iwUI.phi.number.value(value);});
if(typeof location!=='undefined'&&location.hostname.endsWith('.chatgpt.site'))createElement('a','Baixar sketch.js completo').attribute('href','./sketch.js').attribute('download','sketch.js').addClass('iw-download').parent(inspection);}

// Disposição da visualização e dos controles
let waveHost, waveSide, waveNotes;
function waveLayout(root) {
  createElement('style', `
    #iw-app *{box-sizing:border-box}
    html{scrollbar-gutter:stable}
    #iw-app{box-sizing:border-box;max-width:1640px;margin:auto;padding:24px;background:#000;overflow-wrap:anywhere}
    #iw-app h1{margin:0 0 22px;font:normal clamp(26px,3vw,40px)/1.2 Georgia,serif}
    #iw-app .work{display:grid;grid-template-columns:minmax(0,1fr) 350px;align-items:start;gap:20px;margin-bottom:18px}
    #iw-app .visual{min-width:0;position:sticky;top:16px;background:#000;box-shadow:0 0 0 1px #455668;border-radius:7px;overflow:hidden}
    #iw-app .visual canvas{display:block;max-width:100%;border:0;touch-action:none}
    #iw-app .side{contain:size;align-self:stretch;min-height:340px;min-width:0;max-height:min(750px,calc(100dvh - 48px));overflow-y:auto;scrollbar-gutter:stable;padding:4px 7px 4px 3px;scrollbar-color:#607b92 #101823}
    #iw-app .side fieldset,#iw-app .side section{min-width:0;margin:0 0 12px;padding:14px;background:#151e2a;border:1px solid #384b60;border-radius:7px}
    #iw-app .side h2,#iw-app .side legend{font:bold 17px/1.3 Arial,sans-serif;color:#f2f6fa}
    #iw-app .side input,#iw-app .side select,#iw-app .side button{max-width:100%;min-width:0}
    #iw-app .side input[type=number]{flex-shrink:0}
    #iw-app .side .groups{display:block;margin:0}
    #iw-app .side .buttons{margin-bottom:4px}
    #iw-app .side button,#iw-app .side select,#iw-app .side input[type=number]{background:#09111b;border-color:#506579}
    #iw-app .side button:hover{background:#30475e}
    #iw-app .side :focus-visible{outline:2px solid #ffd35e;outline-offset:2px}
    #iw-app .notes{line-height:1.55;color:#cedbe7;margin-top:14px}
    #iw-app .notes p,#iw-app .notes small{display:block;margin:6px 0;font-size:15px;color:inherit}
    #iw-app .notes .intro{text-align:left;margin:0 0 10px;font-size:17px}
    @media(max-width:800px){
      #iw-app{padding:16px 12px}
      #iw-app .work{grid-template-columns:minmax(0,1fr);gap:14px}
      #iw-app .visual{position:static}
      #iw-app .side{contain:none;min-height:0;max-height:none;overflow:visible;padding:0}
    }
  `);
  const work=createDiv().class('work').parent(root);
  waveHost=createDiv().class('visual').parent(work);
  waveSide=createElement('aside').class('side').attribute('aria-label','Controles do explorador').parent(work);
  waveNotes=createDiv().class('notes').parent(root);
}
