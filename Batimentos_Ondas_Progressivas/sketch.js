// INTERFERÊNCIA ENTRE ONDAS PROGRESSIVAS — BATIMENTOS ESPACIAIS
// Etapa 3. Dependência: somente p5.js em modo global.

// 1. CONSTANTES E PARÂMETROS
const BE_INITIAL={A1:4.16,A2:2.34,k:.4,d:.01,w:1,t:7.4,speed:1};
const BE_VIEW={xmin:-195.74745353296714,xmax:310.50812098117854,
 ymin:-11.941128514098681,ymax:13.37165021160852};
const BE_COLORS=['#388c46','#c74440','#2d70b3'];
const BE_N=100000;
const BE_CACHE_MIN=-1000,BE_CACHE_MAX=1000;
const BE_RATE=1; // Convenção: uma unidade de t/segundo real em 1×.
let be={...BE_INITIAL},beClock=be.t,bePlaying=false,beLast=0;
let beX,beBasis=[],beY=[],beSum,beR;
let beEnvelopeDirty=true,beEnvelopeBuilds=0;
let beSpatialDirty=[true,true],beTemporalDirty=[true,true];
let beBuilds=[0,0],beUpdates=[0,0],beSumUpdates=0;
let beRoot,beCanvas,bePanel,beError,bePlayButton,beUI={};
let bePanelStamp='',bePaintStamp='';
const BE_PALETTES={Desmos:['#388c46','#c74440','#2d70b3'],Bauhaus:['#3284cc','#e6b422','#e84b35']};
const BE_DEFAULT_LAYERS={wave1:true,wave2:true,sum:true,grid:false,axes:false,labels:false,envelope:false,extrema:false,probe:false};
let beLayers={...BE_DEFAULT_LAYERS},bePalette='Desmos';
let beColors=[...BE_PALETTES.Desmos],beSelected=2,beProbeX=0,beDrag=null;
let beCamera={zoom:1,cx:(BE_VIEW.xmin+BE_VIEW.xmax)/2,cy:(BE_VIEW.ymin+BE_VIEW.ymax)/2};

// 2. MODELO MATEMÁTICO
function beWave(i,p=be){return {A:i===0?p.A1:p.A2,K:i===0?p.k+p.d:p.k-p.d,O:p.w};}
function beValue(i,x,t=be.t,p=be){const q=beWave(i,p);return q.A*Math.cos(q.K*x-q.O*t);}
function beResultant(x,t=be.t,p=be){return beValue(0,x,t,p)+beValue(1,x,t,p);}
function beEnvelope(x,p=be){
 return Math.hypot((p.A1+p.A2)*Math.cos(p.d*x),(p.A2-p.A1)*Math.sin(p.d*x));
}
function beDerived(p=be){return {k1:p.k+p.d,k2:p.k-p.d,
 lambda1:2*Math.PI/(p.k+p.d),lambda2:2*Math.PI/(p.k-p.d),
 T:p.w>0?2*Math.PI/p.w:null,c1:p.w/(p.k+p.d),c2:p.w/(p.k-p.d),
 modulationLength:Math.PI/p.d,minR:Math.abs(p.A1-p.A2),maxR:p.A1+p.A2};}
function beAdvance(t,seconds,speed){return (t+seconds*BE_RATE*speed)%100;}
function beValid(v,min,max,step){return Number.isFinite(v)&&v>=min&&v<=max&&
 (step===null||Math.abs((v-min)/step-Math.round((v-min)/step))<1e-7);}

// 3. GERAÇÃO DOS OBJETOS — coordenadas matemáticas e cache
function beGenerateX(){
 beX=new Float64Array(BE_N+1);beSum=new Float64Array(BE_N+1);beR=new Float64Array(BE_N+1);
 for(let j=0;j<=BE_N;j++)beX[j]=BE_CACHE_MIN+(BE_CACHE_MAX-BE_CACHE_MIN)*j/BE_N;
}
function bePrepareWave(i){
 const q=beWave(i),a=new Float64Array(BE_N+1),b=new Float64Array(BE_N+1);
 for(let j=0;j<=BE_N;j++){a[j]=Math.cos(q.K*beX[j]);b[j]=Math.sin(q.K*beX[j]);}
 beBasis[i]={a,b};beY[i]=new Float64Array(BE_N+1);
 beSpatialDirty[i]=false;beTemporalDirty[i]=true;beBuilds[i]++;
}
function beUpdateWave(i){
 const q=beWave(i),phase=q.O*be.t,c=Math.cos(phase),s=Math.sin(phase),base=beBasis[i];
 for(let j=0;j<=BE_N;j++)beY[i][j]=q.A*(base.a[j]*c+base.b[j]*s);
 beTemporalDirty[i]=false;beUpdates[i]++;
}
function beUpdateData(){
 if(beEnvelopeDirty){for(let j=0;j<=BE_N;j++)beR[j]=beEnvelope(beX[j]);beEnvelopeDirty=false;beEnvelopeBuilds++;}
 let changed=false;
 for(let i=0;i<2;i++){
  if(beSpatialDirty[i])bePrepareWave(i);
  if(beTemporalDirty[i]){beUpdateWave(i);changed=true;}
 }
 if(changed){for(let j=0;j<=BE_N;j++)beSum[j]=beY[0][j]+beY[1][j];beSumUpdates++;}
}

// 4. TRANSFORMAÇÃO ENTRE COORDENADAS MATEMÁTICAS E TELA
function beSX(x){const b=beBounds();return (x-b.xmin)*width/(b.xmax-b.xmin);}

function beSY(y){const b=beBounds();return height-(y-b.ymin)*height/(b.ymax-b.ymin);}

function beSize(){const w=Math.max(1,waveHost.elt.clientWidth);return {w:Math.round(w),h:Math.round(w*.45)};}

// 5. ANIMAÇÃO — LOOP_FORWARD
function beTick(){
 const now=performance.now(),elapsed=(now-beLast)/1000;beLast=now;
 if(!bePlaying||document.hidden)return;
 beClock=beAdvance(beClock,elapsed,be.speed);
 const t=Math.min(100,Math.max(0,Math.round(beClock*10)/10));
 if(t!==be.t){be.t=t;if(be.w!==0)beTemporalDirty=[true,true];}
}
function bePlay(on){
 if(bePlaying&&!on)beTick();bePlaying=on;beLast=performance.now();
 if(on)loop();else noLoop();bePlayButton.html(on?'Pausar':'Reproduzir');beRefresh();
}
function beRestart(){
 beClock=0;be.t=0;beLast=performance.now();if(be.w!==0)beTemporalDirty=[true,true];beRefresh();
}
function beSetTime(t){
 bePlaying=false;noLoop();bePlayButton.html('Reproduzir');
 const changed=be.t!==t;beClock=t;be.t=t;beLast=performance.now();
 if(changed&&be.w!==0)beTemporalDirty=[true,true];beRefresh();
}
function beRefresh(){if(!bePlaying)redraw();}

// 6. DESENHO E INICIALIZAÇÃO
function setup(){
 beInstallStyle();beRoot=createDiv().id('be-app');
 createElement('h1','Interferência entre Ondas Harmônicas Progressivas — Batimentos').parent(beRoot);
 waveLayout(beRoot);
 createElement('p','Frequência angular comum e números de onda próximos: observe a modulação espacial da amplitude.').addClass('intro').parent(waveNotes);
 const size=beSize();beCanvas=createCanvas(size.w,size.h);beCanvas.parent(waveHost);beCanvas.elt.style.touchAction='none';
 pixelDensity(Math.min(window.devicePixelRatio||1,2));beGenerateX();beCreateInterface();beBindPointer();beLast=performance.now();
 document.addEventListener('visibilitychange',()=>{beLast=performance.now();});
 describe('Duas ondas progressivas com frequência comum e sua soma. A amplitude depende da posição e é fixa no tempo. Controles laterais e explicação abaixo da visualização.');noLoop();
}

function draw(){
 beTick();beUpdateData();
 const stamp=JSON.stringify([beSumUpdates,beEnvelopeBuilds,beCamera,beLayers,beColors,beProbeX,beSelected,bePlaying,be.t,width,height]);
 if(stamp!==bePaintStamp){bePaintStamp=stamp;background(0);beDrawGrid();
  if(beLayers.extrema)beDrawExtrema();
  if(beLayers.envelope){beDrawCurve(beR,'#b9b9b9',1,1,true);beDrawCurve(beR,'#b9b9b9',1,-1,true);}
  if(beLayers.wave1)beDrawCurve(beY[0],beColors[0],1);if(beLayers.wave2)beDrawCurve(beY[1],beColors[1],1);if(beLayers.sum)beDrawCurve(beSum,beColors[2],3.5);
  if(beLayers.probe)beDrawProbe();
  if(beLayers.labels){noStroke();fill(255);textSize(13);textAlign(LEFT,TOP);text('t = '+be.t.toFixed(1).replace('.',',')+'  •  '+(bePlaying?'Reprodução':'Pausa'),12,10);for(let i=0;i<3;i++){fill(beColors[i]);text(i===2?'Resultante':'Onda '+(i+1),12,30+i*18);}}
 }
 beSyncTime();beUpdatePanel();
}

function beDrawCurve(values,color,weight,sign=1,dashed=false){
 const b=beBounds(),dx=(BE_CACHE_MAX-BE_CACHE_MIN)/BE_N;
 const lo=Math.max(0,Math.floor((b.xmin-BE_CACHE_MIN)/dx)-1),hi=Math.min(BE_N,Math.ceil((b.xmax-BE_CACHE_MIN)/dx)+1),sx=width/(b.xmax-b.xmin),sy=height/(b.ymax-b.ymin);
 noFill();stroke(color);strokeWeight(weight);drawingContext.setLineDash(dashed?[5,5]:[]);beginShape();
 for(let j=lo;j<=hi;j++)vertex((beX[j]-b.xmin)*sx,height-(sign*values[j]-b.ymin)*sy);endShape();drawingContext.setLineDash([]);
}

function windowResized(){const size=beSize();resizeCanvas(size.w,size.h,true);bePaintStamp='';beRefresh();}

// 7. INTERFACE E EVENTOS — controles laterais
function beInstallStyle(){createElement('style',`
 html,body{margin:0;background:#000;color:#fff;font-family:Arial,sans-serif}
 #be-app{max-width:1180px;margin:24px auto;padding:0 16px 30px;color:#fff}
 #be-app h1{text-align:center;font-size:clamp(25px,4vw,38px);margin:0 0 10px}
 #be-app .intro{text-align:center;line-height:1.5;margin:0 0 22px;color:#fff}
 #be-app canvas{display:block;width:100%;border:1px solid #555;box-sizing:border-box}
 #be-app .groups{display:grid;grid-template-columns:repeat(auto-fit,minmax(245px,1fr));gap:12px;margin-top:16px}
 #be-app section{padding:18px;background:#111;border:1px solid #333;min-width:0;border-radius:8px}
 #be-app h2{font-size:20px;margin:0 0 16px}#be-app h3{font-size:17px}
 #be-app p,#be-app li{line-height:1.55}#be-app label{display:block;margin:12px 0 6px;color:#fff}
 #be-app .row{display:flex;gap:8px;align-items:center}#be-app input[type=range]{width:100%;accent-color:#eee}
 #be-app input[type=number]{width:74px}#be-app input,#be-app select,#be-app button{box-sizing:border-box;font:inherit}
 #be-app input[type=number],#be-app select{background:#222;color:#fff;border:1px solid #666;border-radius:5px;padding:7px}
 #be-app button,.be-download{background:#222;color:#fff;border:1px solid #666;border-radius:6px;padding:9px 12px;cursor:pointer;display:inline-block;text-decoration:none}
 #be-app button:hover,.be-download:hover{background:#333}#be-app .buttons{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}
 #be-app .actions{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}
 #be-app small{display:block;color:#fff;line-height:1.5;margin:6px 0}#be-app .check label{display:inline;margin-left:6px}
 #be-app .check{margin:10px 0}#be-app input[type=color]{width:46px;height:30px;padding:0;border:0;background:none}
 #be-app .panel,#be-app .math{margin-top:16px}#be-app .table{overflow-x:auto}
 #be-app table{width:100%;border-collapse:collapse;font-size:14px}#be-app th,#be-app td{text-align:left;padding:10px;border-bottom:1px solid #444;white-space:nowrap;color:#fff}
 #be-app .error{color:#ffcd79;min-height:24px;margin-top:12px}#be-app .equation{padding:12px;background:#1b1b1b;overflow-x:auto;white-space:nowrap}
 #be-app a{color:#a9cbff}#be-app button:focus-visible,#be-app input:focus-visible,#be-app select:focus-visible{outline:2px solid #fff;outline-offset:3px}
 `);}

function beGroup(parent,title){const group=createElement('section').parent(parent);createElement('h2',title).parent(group);return group;}
function bePair(parent,key,label,min,max,step){
 const id='be-'+key;createElement('label',label).attribute('for',id).parent(parent);
 const row=createDiv().addClass('row').parent(parent);
 const slider=createElement('input').attribute('type','range').attribute('min',min).attribute('max',max)
  .attribute('step',step===null?'any':step).id(id).parent(row);slider.value(be[key]);
 const number=createInput(String(be[key]),'number').attribute('min',min).attribute('max',max)
  .attribute('step',step===null?'any':step).attribute('aria-label',label+' — valor numérico').parent(row);
 createElement('small','Intervalo '+min+' a '+max+(step===null?'; entrada contínua.':'; passo '+step+'.')).parent(parent);
 const accept=v=>{
  if(!beValid(v,min,max,step)){beError.html(label+': use valores entre '+min+' e '+max+(step===null?'.':', em passos de '+step+'.'));return false;}
  beError.html('');beSetParameter(key,v);slider.value(v);number.value(v);return true;
 };
 slider.input(()=>accept(Number(slider.value())));
 number.changed(()=>{const text=String(number.value()).trim();if(!accept(text===''?NaN:Number(text)))number.value(be[key]);});
 beUI[key]={slider,number};
}
function beSetParameter(key,value){
 if(key==='t'){beSetTime(value);return;}
 if(key==='speed'){beTick();be.speed=value;beRefresh();return;}
 if(be[key]===value)return;be[key]=value;
 if(key==='k'||key==='d'){beSpatialDirty=[true,true];beTemporalDirty=[true,true];}
 else if(key==='w')beTemporalDirty=[true,true];else beTemporalDirty[key==='A1'?0:1]=true;
 if(key==='d'||key==='A1'||key==='A2')beEnvelopeDirty=true;
 beRefresh();
}

function beCreateInterface(){
 const groups=createDiv().addClass('groups').parent(waveSide);
 const amplitudes=beGroup(groups,'Amplitudes');bePair(amplitudes,'A1','Amplitude A₁',0,10,null);bePair(amplitudes,'A2','Amplitude A₂',0,10,null);
 const model=beGroup(groups,'Parâmetros das ondas');bePair(model,'k','Número de onda médio k',.1,3,.1);bePair(model,'d','Semidiferença d',.01,.05,.01);bePair(model,'w','Frequência angular comum w',0,5,null);
 createElement('small','k₁ = k + d; k₂ = k − d. A diferença dos números de onda é 2d.').parent(waveNotes);
 const animation=beGroup(groups,'Reprodução');bePair(animation,'t','Tempo t',0,100,.1);bePair(animation,'speed','Velocidade de apresentação',.5,2,.1);
 groups.elt.prepend(animation.elt);
 const ab=createDiv().addClass('buttons').parent(animation);bePlayButton=createButton('Reproduzir').parent(ab);bePlayButton.mousePressed(()=>bePlay(!bePlaying));createButton('Reiniciar').parent(ab).mousePressed(beRestart);
 createElement('small','Em 1×: uma unidade de t por segundo real, convenção da adaptação. Repetição para a frente de 0 a 100. Ajustar t pausa; reiniciar mantém pausa/reprodução.').parent(waveNotes);
 const camera=beGroup(groups,'Visualização');createElement('label','Zoom de tela').attribute('for','be-zoom').parent(camera);beUI.zoom=createSlider(.5,10,1,.1).id('be-zoom').parent(camera);beUI.zoom.input(()=>beZoom(Number(beUI.zoom.value())));beUI.zoomLabel=createElement('small','1×').parent(camera);
 const cb=createDiv().addClass('buttons').parent(camera);createButton('Centralizar').parent(cb).mousePressed(beCenter);createButton('Ajustar amplitudes').parent(cb).mousePressed(beFit);

 createElement('small','Arraste o fundo para deslocar; roda do mouse para zoom. Clique perto de uma curva para inspecionar. Navegação horizontal entre −1000 e 1000; o modelo vale para todo x real. Câmera não altera as grandezas calculadas.').parent(waveNotes);
 const layers=beGroup(groups,'Camadas');Object.entries({wave1:'Onda 1',wave2:'Onda 2',sum:'Resultante',grid:'Grade',axes:'Eixos',labels:'Rótulos',envelope:'Limites fasoriais ±R(x)',extrema:'Posições de máximo e mínimo de R',probe:'Posição selecionada'}).forEach(([key,label])=>beCheck(layers,key,label));
 const colors=beGroup(groups,'Cores');createElement('label','Paleta').attribute('for','be-palette').parent(colors);beUI.palette=createSelect().id('be-palette').parent(colors);['Desmos','Bauhaus','Personalizada'].forEach(x=>beUI.palette.option(x));beUI.palette.changed(()=>{bePalette=beUI.palette.value();if(BE_PALETTES[bePalette])beColors=[...BE_PALETTES[bePalette]];beSyncExtras();beRefresh();});
 beUI.colors=beColors.map((color,i)=>{const row=createDiv().addClass('row').parent(colors);createElement('label',i===2?'Resultante':'Onda '+(i+1)).attribute('for','be-color-'+i).parent(row);const input=createInput(color,'color').id('be-color-'+i).parent(row);input.input(()=>{beColors[i]=input.value();bePalette='Personalizada';beUI.palette.selected(bePalette);beRefresh();});return input;});
 const inspection=beGroup(groups,'Inspeção e configuração');createElement('label','Objeto selecionado').attribute('for','be-selected').parent(inspection);beUI.selected=createSelect().id('be-selected').parent(inspection);['Onda 1','Onda 2','Resultante'].forEach((x,i)=>beUI.selected.option(x,String(i)));beUI.selected.changed(()=>{beSelected=Number(beUI.selected.value());beLayers.probe=true;beSyncExtras();beRefresh();});
 createElement('label','Posição x — de −1000 a 1000').attribute('for','be-probe-x').parent(inspection);beUI.probeX=createInput('0','number').id('be-probe-x').attribute('min',-1000).attribute('max',1000).attribute('step','any').parent(inspection);beUI.probeX.changed(()=>{const text=String(beUI.probeX.value()).trim(),x=text===''?NaN:Number(text);if(!Number.isFinite(x)||x<BE_CACHE_MIN||x>BE_CACHE_MAX){beError.html('Inspeção: informe −1000 ≤ x ≤ 1000.');beUI.probeX.value(beProbeX);return;}beError.html('');beProbeX=x;beLayers.probe=true;beSyncExtras();beRefresh();});
 const ib=createDiv().addClass('buttons').parent(inspection);createButton('Restaurar início').parent(ib).mousePressed(beRestore);createButton('Exportar PNG').parent(ib).mousePressed(()=>saveCanvas(beCanvas,'batimentos-ondas-progressivas','png'));
 createElement('small','A exportação inclui somente o canvas. A restauração recupera os parâmetros e a visualização inicial em pausa.').parent(waveNotes);
 beError=createDiv().addClass('error').attribute('role','status').parent(beRoot);bePanel=createElement('section').addClass('panel').parent(beRoot);beCreateExplanation(inspection);beSyncExtras();
}

function beSyncTime(){beUI.t.slider.value(be.t);if(document.activeElement!==beUI.t.number.elt)beUI.t.number.value(be.t);}
function beFmt(v){return v===null?'Sem período temporal finito':v.toFixed(4).replace('.',',');}
function beUpdatePanel(){
 const stamp=JSON.stringify([be,bePlaying,beSelected,beProbeX]);if(stamp===bePanelStamp)return;bePanelStamp=stamp;
 const d=beDerived(),r=beEnvelope(beProbeX),a=beAt(beProbeX),selectedY=beSelected===2?a.sum:a.y[beSelected],u=beSelected===2?a.u[0]+a.u[1]:a.u[beSelected];let rows='';
 for(let i=0;i<2;i++){const q=beWave(i);rows+=`<tr><td>Onda ${i+1}</td><td>${beFmt(q.A)}</td><td>${beFmt(q.K)}</td><td>${beFmt(q.O)}</td><td>${beFmt(2*Math.PI/q.K)}</td><td>${beFmt(d.T)}</td><td>${beFmt(q.O/q.K)}</td><td>${q.A===0?'Componente nula':q.O===0?'Perfil estático':'Para a direita'}</td></tr>`;}
 const expression=beSelected===2?'y₁ + y₂':beSelected===0?'A₁ cos[(k + d)x − wt]':'A₂ cos[(k − d)x − wt]';
 bePanel.html(`<h2>Parâmetros e resultados</h2><p>${bePlaying?'Em reprodução':'Pausado'} · t = ${be.t.toFixed(1).replace('.',',')} · apresentação ${be.speed.toFixed(1).replace('.',',')}×. Parâmetros: A₁ = ${beFmt(be.A1)}, A₂ = ${beFmt(be.A2)}, k = ${beFmt(be.k)}, d = ${beFmt(be.d)}, w = ${beFmt(be.w)}.</p>
 <div class="table"><table><thead><tr><th>Componente</th><th>A</th><th>K</th><th>Ω</th><th>λ</th><th>T</th><th>c = Ω/K</th><th>Estado</th></tr></thead><tbody>${rows}</tbody></table></div>
 <p>k₁ − k₂ = 2d = ${beFmt(2*be.d)}; d/k = ${beFmt(be.d/be.k)}. R(x) varia entre ${beFmt(d.minR)} e ${beFmt(d.maxR)}.<br>${be.A1===0||be.A2===0?'Componente nula: R é constante; não há modulação espacial da amplitude.':'Espaçamento entre máximos da amplitude: π/d = '+beFmt(d.modulationLength)+'. O fator assinado cos(dx), para amplitudes iguais, tem período 2π/d = '+beFmt(2*d.modulationLength)+'.'}</p>
 <h3>Seleção — ${beSelected===2?'Resultante':'Onda '+(beSelected+1)}</h3><p>Expressão: ${expression}. Domínio: todos os x reais.<br>x = ${beFmt(beProbeX)}; y = ${beFmt(selectedY)}; ∂y/∂t = ${beFmt(u)}; R(x) = ${beFmt(r)}.<br>Diferença de fase θ₂ − θ₁ = −2dx = ${beFmt(-2*be.d*beProbeX)} rad. |y₁ + y₂| ≤ R: ${Math.abs(a.sum)<=r+1e-10?'verificado':'rever configuração'}.</p>
 <p>Não há batimento temporal numa posição fixa: a frequência angular é comum e R independe de t. A resultante não é, em geral, a translação rígida de um único perfil. ${be.w===0?'Com w = 0, toda a construção fica estática.':''} ${be.d/be.k>.1?'A separação relativa d/k é maior que 0,1; não se deve pressupor modulação muito lenta.':''}</p>
 <small>Unidades não declaradas no Desmos. Se x e t forem m e s, K será rad/m, Ω será rad/s, λ será m, T será s e c será m/s; a unidade de y precisa ser definida separadamente. Em componente nula, as razões exibidas são parâmetros formais. A câmera não altera esses valores.</small>`);
}

function beBounds(){const dx=(BE_VIEW.xmax-BE_VIEW.xmin)/beCamera.zoom,dy=(BE_VIEW.ymax-BE_VIEW.ymin)/beCamera.zoom;return {xmin:beCamera.cx-dx/2,xmax:beCamera.cx+dx/2,ymin:beCamera.cy-dy/2,ymax:beCamera.cy+dy/2};}

function beWorld(px,py){const b=beBounds();return {x:b.xmin+px/width*(b.xmax-b.xmin),y:b.ymax-py/height*(b.ymax-b.ymin)};}

function beZoom(value,px=width/2,py=height/2){const before=beWorld(px,py);beCamera.zoom=Math.max(.5,Math.min(10,value));const after=beWorld(px,py);beCamera.cx+=before.x-after.x;beCamera.cy+=before.y-after.y;beClampCamera();beSyncExtras();beRefresh();}

function beCenter(){beCamera={zoom:1,cx:(BE_VIEW.xmin+BE_VIEW.xmax)/2,cy:(BE_VIEW.ymin+BE_VIEW.ymax)/2};beSyncExtras();beRefresh();}

function beDrawProbe(){const x=beSX(beProbeX),a=beAt(beProbeX);stroke(200);strokeWeight(1);drawingContext.setLineDash([4,5]);line(x,0,x,height);drawingContext.setLineDash([]);stroke(beColors[beSelected]);strokeWeight(2);noFill();circle(x,beSY(beSelected===2?a.sum:a.y[beSelected]),14);}

function beCheck(parent,key,label){const row=createDiv().addClass('check').parent(parent),id='be-layer-'+key;const input=createInput('','checkbox').id(id).parent(row);input.elt.checked=beLayers[key];createElement('label',label).attribute('for',id).parent(row);input.changed(()=>{beLayers[key]=input.elt.checked;beRefresh();});beUI[key]=input;}

function beSyncExtras(){beUI.zoom.value(beCamera.zoom);beUI.zoomLabel.html(beCamera.zoom.toFixed(2).replace('.',',')+'×');Object.keys(beLayers).forEach(k=>beUI[k].elt.checked=beLayers[k]);beUI.palette.selected(bePalette);beUI.colors.forEach((el,i)=>el.value(beColors[i]));beUI.selected.selected(String(beSelected));beUI.probeX.value(beProbeX);}

function beBindPointer(){const el=beCanvas.elt,pos=e=>{const r=el.getBoundingClientRect();return {x:(e.clientX-r.left)*width/r.width,y:(e.clientY-r.top)*height/r.height};};el.addEventListener('pointerdown',e=>{if(e.button!==0)return;const p=pos(e);beDrag={...p,lastX:p.x,lastY:p.y,moved:false};el.setPointerCapture(e.pointerId);});el.addEventListener('pointermove',e=>{if(!beDrag)return;const p=pos(e),dx=p.x-beDrag.lastX,dy=p.y-beDrag.lastY;if(Math.hypot(p.x-beDrag.x,p.y-beDrag.y)>4)beDrag.moved=true;if(beDrag.moved){const b=beBounds();beCamera.cx-=dx/width*(b.xmax-b.xmin);beCamera.cy+=dy/height*(b.ymax-b.ymin);beClampCamera();beRefresh();}beDrag.lastX=p.x;beDrag.lastY=p.y;});const finish=e=>{if(!beDrag)return;if(e.type!=='pointercancel'&&!beDrag.moved){const p=pos(e),q=beWorld(p.x,p.y);if(q.x>=BE_CACHE_MIN&&q.x<=BE_CACHE_MAX){const a=beAt(q.x),values=[...a.y,a.sum];let best=-1,d=Infinity;for(let i=0;i<3;i++)if(beLayers[['wave1','wave2','sum'][i]]){const distance=Math.abs(p.y-beSY(values[i]));if(distance<d){d=distance;best=i;}}if(best>=0&&d<24){beSelected=best;beProbeX=q.x;beLayers.probe=true;beSyncExtras();beRefresh();}}}beDrag=null;};el.addEventListener('pointerup',finish);el.addEventListener('pointercancel',finish);el.addEventListener('wheel',e=>{e.preventDefault();const p=pos(e);beZoom(beCamera.zoom*Math.exp(-e.deltaY*.001),p.x,p.y);},{passive:false});}

// 8. CÂMERA, INSPEÇÃO E CAMADAS ADICIONAIS
function beClampCamera(){const half=(BE_VIEW.xmax-BE_VIEW.xmin)/(2*beCamera.zoom);beCamera.cx=Math.max(BE_CACHE_MIN+half,Math.min(BE_CACHE_MAX-half,beCamera.cx));beCamera.cy=Math.max(-100,Math.min(100,beCamera.cy));}
function beFit(){const max=be.A1+be.A2;beCamera.cy=0;beCamera.zoom=max===0?1:Math.max(.5,Math.min(10,(BE_VIEW.ymax-BE_VIEW.ymin)/(2.3*max)));beClampCamera();beSyncExtras();beRefresh();}
function beAt(x,t=be.t){const q=[beWave(0),beWave(1)],phase=q.map(a=>a.K*x-a.O*t),y=q.map((a,i)=>a.A*Math.cos(phase[i]));return {y,sum:y[0]+y[1],u:q.map((a,i)=>a.A*a.O*Math.sin(phase[i]))};}
function beRestore(){const old={...be};be={...BE_INITIAL};bePlaying=false;noLoop();beClock=be.t;beLast=performance.now();if(old.k!==be.k||old.d!==be.d)beSpatialDirty=[true,true];beTemporalDirty=[true,true];if(old.d!==be.d||old.A1!==be.A1||old.A2!==be.A2)beEnvelopeDirty=true;beLayers={...BE_DEFAULT_LAYERS};bePalette='Desmos';beColors=[...BE_PALETTES.Desmos];beSelected=2;beProbeX=0;Object.keys(BE_INITIAL).forEach(k=>{beUI[k].slider.value(be[k]);beUI[k].number.value(be[k]);});bePlayButton.html('Reproduzir');beError.html('');beCenter();}
function beNiceStep(target){const power=Math.pow(10,Math.floor(Math.log10(target))),r=target/power;return (r<=1?1:r<=2?2:r<=5?5:10)*power;}
function beDrawGrid(){const b=beBounds();if(beLayers.grid){const sx=beNiceStep((b.xmax-b.xmin)/10),sy=beNiceStep((b.ymax-b.ymin)/8);stroke(45);strokeWeight(.6);for(let x=Math.ceil(b.xmin/sx)*sx;x<=b.xmax;x+=sx)line(beSX(x),0,beSX(x),height);for(let y=Math.ceil(b.ymin/sy)*sy;y<=b.ymax;y+=sy)line(0,beSY(y),width,beSY(y));}if(beLayers.axes){stroke(230);strokeWeight(1);line(beSX(0),0,beSX(0),height);line(0,beSY(0),width,beSY(0));if(beLayers.labels){noStroke();fill(255);textSize(13);textAlign(RIGHT,BOTTOM);text('x',width-8,Math.min(height-8,Math.max(18,beSY(0)-4)));text('y',Math.min(width-8,Math.max(18,beSX(0)+18)),18);}}}
function beDrawExtrema(){if(be.A1===0||be.A2===0)return;const b=beBounds(),L=Math.PI/be.d;stroke(130);strokeWeight(.7);drawingContext.setLineDash([2,6]);for(let n=Math.ceil(b.xmin/L);n*L<=b.xmax;n++)line(beSX(n*L),0,beSX(n*L),height);drawingContext.setLineDash([7,6]);for(let n=Math.ceil(b.xmin/L-.5);(n+.5)*L<=b.xmax;n++)line(beSX((n+.5)*L),0,beSX((n+.5)*L),height);drawingContext.setLineDash([]);}

// 9. EXPLICAÇÃO MATEMÁTICA E CINCO PROPOSTAS DE EXPLORAÇÃO
function beCreateExplanation(inspection){const section=createElement('section').addClass('math').parent(beRoot);section.html(`<h2>Batimentos espaciais e frequência comum</h2><div class="equation">k₁ = k + d; k₂ = k − d<br>y₁ = A₁ cos[(k + d)x − wt]<br>y₂ = A₂ cos[(k − d)x − wt]<br>y = y₁ + y₂, para todo x real.</div>
<p>A diferença dos números de onda é 2d. Como as frequências temporais são iguais, a amplitude da soma é R(x) = √[A₁² + A₂² + 2A₁A₂ cos(2dx)] e não depende do tempo. Numa posição fixa, a soma oscila com a frequência comum w, ou é nula. Não há batimento temporal local. As velocidades c₁ = w/(k+d) e c₂ = w/(k−d) são distintas para w > 0.</p>
<p>Para amplitudes iguais A₁ = A₂ = A, vale y = 2A cos(dx) cos(kx − wt). O fator assinado cos(dx) tem período espacial 2π/d, enquanto seu módulo repete a cada π/d. As posições de máximos da amplitude são x = nπ/d; as de mínimos são x = (n+1/2)π/d. A camada de posições usa traços curtos para máximos e longos para mínimos. Há nós permanentes nos mínimos somente quando as amplitudes são iguais e não nulas; para amplitudes diferentes, R mínimo = |A₁ − A₂|.</p>
<p>Os limites ±R(x) e as posições auxiliares são acréscimos didáticos. Os máximos de R não precisam coincidir com máximos locais instantâneos da curva azul. Uma ordenada zero da resultante não implica amplitude local zero. Nos valores iniciais, R varia de 1,82 a 6,50 e o espaçamento entre máximos é aproximadamente 314,1593.</p>
<p>A escala de reprodução de 0,5× a 2× altera apenas a apresentação. Adotou-se 1× como uma unidade de t por segundo real, sem aferição da duração no Desmos. O relógio interno é contínuo; o parâmetro aplicado às curvas usa passo 0,1. O retorno de 100 a 0 pode gerar salto visual. As escalas de x e y são independentes. Zoom, deslocamento e cores não alteram o modelo.</p>
<h2>Propostas de exploração</h2><ol>
<li><strong>Espaçamento da modulação.</strong> Mantenha k = 0,4 e w = 1. Compare d = 0,01 e 0,02 com ±R e posições auxiliares ativadas. O espaçamento entre máximos cai pela metade, de π/0,01 para π/0,02.</li>
<li><strong>Número de onda médio.</strong> Mantenha d = 0,01 e compare k = 0,4 e 0,8. A oscilação espacial rápida fica mais densa, mas R(x) e o espaçamento π/d não mudam. Observe os comprimentos de onda individuais no painel.</li>
<li><strong>Amplitudes iguais e diferentes.</strong> Use A₁ = A₂ = 4 e observe os nós fixos. Depois reduza A₂ para 2. A amplitude mínima passa de 0 para 2 e a máxima de 8 para 6. Selecione x = π/(2d) pelo botão abaixo e compare R com a ordenada instantânea.</li>
<li><strong>Efeito da frequência comum.</strong> Compare w = 1 e 2. O período temporal cai pela metade e as velocidades individuais dobram; R(x) permanece igual. Use w = 0 para congelar os perfis, mesmo com o relógio em reprodução.</li>
<li><strong>Oscilação numa posição fixa.</strong> Selecione a resultante em x = 0 e reproduza: R = A₁ + A₂ permanece constante. Compare com a posição do primeiro mínimo positivo. Com amplitudes iguais, esse mínimo é um nó; com amplitudes diferentes, a oscilação local tem amplitude residual.</li></ol>
<p>Origem: <a href="https://www.desmos.com/calculator/442b7215ba?lang=pt-BR" target="_blank" rel="noopener">construção no Desmos</a>.</p>`);
const actions=createDiv().addClass('buttons').parent(inspection);for(const [label,get] of [['Selecionar x = 0',()=>0],['Selecionar primeiro mínimo positivo',()=>Math.PI/(2*be.d)]])createButton(label).parent(actions).mousePressed(()=>{beSelected=2;beProbeX=get();beLayers.probe=true;beSyncExtras();beRefresh();});if(typeof location!=='undefined'&&location.hostname.endsWith('.chatgpt.site'))createElement('a','Baixar sketch.js completo').attribute('href','./sketch.js').attribute('download','sketch.js').addClass('be-download').parent(inspection);}


// A visualização e os controles compartilham a primeira linha.
let waveHost, waveSide, waveNotes;
function waveLayout(root) {
  createElement('style', `
    html{scrollbar-gutter:stable}
    #be-app{box-sizing:border-box;max-width:1640px;margin:auto;padding:24px;background:#000;overflow-wrap:anywhere}
    #be-app h1{margin:0 0 22px;font:normal clamp(26px,3vw,40px)/1.2 Georgia,serif}
    #be-app .work{display:grid;grid-template-columns:minmax(0,1fr) 350px;align-items:start;gap:20px;margin-bottom:18px}
    #be-app .visual{min-width:0;position:sticky;top:16px;background:#000;box-shadow:0 0 0 1px #455668;border-radius:7px;overflow:hidden}
    #be-app .visual canvas{display:block;max-width:100%;border:0;touch-action:none}
    #be-app .side{contain:size;align-self:stretch;min-height:340px;min-width:0;max-height:min(750px,calc(100dvh - 48px));overflow-y:auto;scrollbar-gutter:stable;padding:4px 7px 4px 3px;scrollbar-color:#607b92 #101823}
    #be-app .side fieldset,#be-app .side section{min-width:0;margin:0 0 12px;padding:14px;background:#151e2a;border:1px solid #384b60;border-radius:7px}
    #be-app .side h2,#be-app .side legend{font:bold 17px/1.3 Arial,sans-serif;color:#f2f6fa}
    #be-app .side input,#be-app .side select,#be-app .side button{max-width:100%;min-width:0}
    #be-app .side input[type=number]{flex-shrink:0}
    #be-app .side .groups{display:block;margin:0}
    #be-app .side .buttons{margin-bottom:4px}
    #be-app .side button,#be-app .side select,#be-app .side input[type=number]{background:#09111b;border-color:#506579}
    #be-app .side button:hover{background:#30475e}
    #be-app .side :focus-visible{outline:2px solid #ffd35e;outline-offset:2px}
    #be-app .notes{line-height:1.55;color:#cedbe7;margin-top:14px}
    #be-app .notes p,#be-app .notes small{display:block;margin:6px 0;font-size:15px;color:inherit}
    #be-app .notes .intro{text-align:left;margin:0 0 10px;font-size:17px}
    @media(max-width:800px){
      #be-app{padding:16px 12px}
      #be-app .work{grid-template-columns:minmax(0,1fr);gap:14px}
      #be-app .visual{position:static}
      #be-app .side{contain:none;min-height:0;max-height:none;overflow:visible;padding:0}
    }
  `);
  const work=createDiv().class('work').parent(root);
  waveHost=createDiv().class('visual').parent(work);
  waveSide=createElement('aside').class('side').attribute('aria-label','Controles do explorador').parent(work);
  waveNotes=createDiv().class('notes').parent(root);
}
