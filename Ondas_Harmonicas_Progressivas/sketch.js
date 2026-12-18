// ONDAS HARMÔNICAS PROGRESSIVAS — Etapa 3
// Sketch completo em modo global. Dependência: somente p5.js.
// Desmos: https://www.desmos.com/calculator/r7lp4slkfo?lang=pt-BR

// 1. CONSTANTES E PARÂMETROS
const WP_INITIAL={k:.7,w:.6,t:4.4,speed:1,playing:true};
const WP_VIEW={xmin:-18.606635566467535,xmax:20.35599957291174,
 ymin:-8.585528303818364,ymax:7.973591630417818};
const WP_PALETTES={Desmos:['#c74440','#6042a6','#2d70b3'],
 Bauhaus:['#e84b35','#e6b422','#3284cc']};
const WP_DEFAULT_LAYERS={wave1:true,wave2:true,wave3:true,points:true,
 guides:true,axes:false,grid:false,labels:false,probe:false};
const WP_XMIN=-100,WP_XMAX=100,WP_N=12000;
let wp={...WP_INITIAL},wpClock=wp.t,wpLast=0;
let wpLayers={...WP_DEFAULT_LAYERS};
let wpCamera={zoom:1,cx:(WP_VIEW.xmin+WP_VIEW.xmax)/2,
 cy:(WP_VIEW.ymin+WP_VIEW.ymax)/2};
let wpPalette='Desmos';
let wpColors=[...WP_PALETTES.Desmos],wpSelected=0,wpProbeX=0;
let wpModel=[],wpBasis=[],wpY=[],wpPositions=[],wpMarkerY=[];
let wpSpatialDirty=true,wpTemporalDirty=true,wpBuildCount=0,wpUpdateCount=0;
let wpRoot,wpCanvas,wpPanel,wpError,wpPanelStamp='',wpUI={},wpDrag=null;

// 2. MODELO MATEMÁTICO — valores sem câmera ou pixels
function wpDefinitions(k=wp.k,w=wp.w){
 return [{A:2,K:k,O:w,s:1},{A:1,K:.5*k,O:4*w,s:-1},
  {A:4,K:2*k,O:.75*w,s:-1}];
}
function wpValue(i,x,t=wp.t){const q=wpDefinitions()[i];return q.A*Math.sin(q.K*x+q.s*q.O*t);}
function wpProperties(q){return {lambda:2*Math.PI/q.K,T:2*Math.PI/q.O,
 f:q.O/(2*Math.PI),c:-q.s*q.O/q.K};}
function wpAdvance(t,seconds,speed){return (t+.75*seconds*speed)%30;}
function wpRoundTime(t){return Math.min(30,Math.max(0,Math.round(t*10)/10));}
function wpValid(value,min,max,step){return Number.isFinite(value)&&value>=min&&value<=max&&
 (!step||Math.abs(value/step-Math.round(value/step))<1e-7);}

// 3. GERAÇÃO DOS OBJETOS — cache por dependência
function wpPrepareSpatial(){
 // A faixa é um limite de navegação da câmera, não domínio das equações.
 wpModel=wpDefinitions();
 wpBasis=wpModel.map(q=>{
  const a=new Float64Array(WP_N+1),b=new Float64Array(WP_N+1);
  for(let j=0;j<=WP_N;j++){const x=WP_XMIN+(WP_XMAX-WP_XMIN)*j/WP_N;
   a[j]=Math.sin(q.K*x);b[j]=Math.cos(q.K*x);}
  return {a,b};
 });
 wpY=wpModel.map(()=>new Float64Array(WP_N+1));
 wpSpatialDirty=false;wpTemporalDirty=true;wpBuildCount++;
}
function wpUpdateTemporal(){
 wpModel=wpDefinitions();
 wpModel.forEach((q,i)=>{
  const phase=q.s*q.O*wp.t,c=Math.cos(phase),s=Math.sin(phase),base=wpBasis[i];
  for(let j=0;j<=WP_N;j++)wpY[i][j]=q.A*(base.a[j]*c+base.b[j]*s);
 });
 wpMarkerY=wpModel.map((q,i)=>wpPositions.map(x=>wpValue(i,x)));
 wpTemporalDirty=false;wpUpdateCount++;
}

// 4. TRANSFORMAÇÃO ENTRE COORDENADAS MATEMÁTICAS E TELA
function wpBounds(){
 const dx=(WP_VIEW.xmax-WP_VIEW.xmin)/wpCamera.zoom,
 dy=(WP_VIEW.ymax-WP_VIEW.ymin)/wpCamera.zoom;
 return {xmin:wpCamera.cx-dx/2,xmax:wpCamera.cx+dx/2,
 ymin:wpCamera.cy-dy/2,ymax:wpCamera.cy+dy/2};
}
function wpSX(x){const b=wpBounds();return (x-b.xmin)*width/(b.xmax-b.xmin);}
function wpSY(y){const b=wpBounds();return height-(y-b.ymin)*height/(b.ymax-b.ymin);}
function wpWorld(px,py){const b=wpBounds();return {x:b.xmin+px/width*(b.xmax-b.xmin),
 y:b.ymax-py/height*(b.ymax-b.ymin)};}
function wpClampCamera(){
 const half=(WP_VIEW.xmax-WP_VIEW.xmin)/(2*wpCamera.zoom);
 wpCamera.cx=Math.max(WP_XMIN+half,Math.min(WP_XMAX-half,wpCamera.cx));
 wpCamera.cy=Math.max(-50,Math.min(50,wpCamera.cy));
}
function wpZoom(value,px=width/2,py=height/2){
 const before=wpWorld(px,py);wpCamera.zoom=Math.max(.5,Math.min(10,value));
 const after=wpWorld(px,py);wpCamera.cx+=before.x-after.x;wpCamera.cy+=before.y-after.y;
 wpClampCamera();wpSync();wpRefresh();
}
function wpCenter(){wpCamera={zoom:1,cx:(WP_VIEW.xmin+WP_VIEW.xmax)/2,
 cy:(WP_VIEW.ymin+WP_VIEW.ymax)/2};wpSync();wpRefresh();}
function wpSize(){const w=Math.max(1,waveHost.elt.clientWidth);
 return {w:Math.round(w),h:Math.round(w*.45)};}

// 5. ANIMAÇÃO — tempo real independente da taxa de quadros
function wpTick(){
 const now=performance.now(),dt=(now-wpLast)/1000;wpLast=now;
 if(!wp.playing||document.hidden)return;
 wpClock=wpAdvance(wpClock,dt,wp.speed);
 const t=wpRoundTime(wpClock);
 if(t!==wp.t){wp.t=t;wpTemporalDirty=true;}
}
function wpPlay(on){wp.playing=on;wpLast=performance.now();
 if(on)loop();else noLoop();wpSync();wpRefresh();}
function wpRestart(){wpClock=0;wp.t=0;wpLast=performance.now();wpTemporalDirty=true;wpSync();wpRefresh();}
function wpRefresh(){if(!wp.playing)redraw();}
function wpSetTime(value){if(!wpValid(value,0,30,.1))return wpMessage('Tempo: use 0 a 30, em passos de 0,1.');
 wpClock=value;wp.t=value;wpTemporalDirty=true;wpMessage('');wpPlay(false);}

// 6. DESENHO
function setup(){
 wpPositions=Array.from({length:41},(_,i)=>-10+.5*i);
 wpInstallStyle();wpRoot=createDiv().id('wp-explorer');
 createElement('h1','Ondas Harmônicas Progressivas').parent(wpRoot);
 waveLayout(wpRoot);
 createElement('p','Compare a propagação de três perfis e a oscilação em posições fixas.').parent(waveNotes).addClass('intro');
 const size=wpSize();wpCanvas=createCanvas(size.w,size.h);wpCanvas.parent(waveHost);
 wpCanvas.elt.style.touchAction='none';
 pixelDensity(Math.min(window.devicePixelRatio||1,2));
 wpCreateInterface();wpBindPointer();wpLast=performance.now();
 document.addEventListener('visibilitychange',()=>{wpLast=performance.now();});
 describe('Três ondas harmônicas progressivas com 41 posições fixas por onda. Vermelha para a esquerda; roxa e azul para a direita.');
 if(!wp.playing)noLoop();
}
function draw(){
 wpTick();if(wpSpatialDirty)wpPrepareSpatial();if(wpTemporalDirty)wpUpdateTemporal();
 background(0);
 wpDrawGrid();wpDrawGuides();
 for(let i=0;i<3;i++)if(wpLayers['wave'+(i+1)]){wpDrawWave(i);if(wpLayers.points)wpDrawPoints(i);}
 if(wpLayers.probe)wpDrawProbe();
 if(wpLayers.labels){noStroke();fill(255);textSize(13);textAlign(LEFT,TOP);
  text('t = '+wpFmt(wp.t,1)+'   •   '+(wp.playing?'Reprodução':'Pausa'),12,10);
  for(let i=0;i<3;i++){fill(wpColors[i]);text('Onda '+(i+1)+(i===0?' ←':' →'),12,32+i*18);}}
 wpSyncTime();wpUpdatePanel();
}
function wpDrawWave(i){
 const b=wpBounds(),dx=(WP_XMAX-WP_XMIN)/WP_N;
 const lo=Math.max(0,Math.floor((b.xmin-WP_XMIN)/dx)-1),
 hi=Math.min(WP_N,Math.ceil((b.xmax-WP_XMIN)/dx)+1);
 noFill();stroke(wpColors[i]);strokeWeight([1,1.5,3][i]);beginShape();
 for(let j=lo;j<=hi;j++)vertex(wpSX(WP_XMIN+j*dx),wpSY(wpY[i][j]));endShape();
}
function wpDrawPoints(i){stroke(wpColors[i]);strokeWeight(1.7);if(i<2)noFill();else fill(wpColors[i]);
 wpPositions.forEach((x,j)=>{const px=wpSX(x);if(px>=-12&&px<=width+12)circle(px,wpSY(wpMarkerY[i][j]),[8,10,9][i]);});}
function wpDrawGuides(){if(!wpLayers.guides)return;stroke(190,95);strokeWeight(.4);
 wpPositions.forEach(x=>{const px=wpSX(x);if(px>=0&&px<=width)line(px,0,px,height);});}
function wpDrawGrid(){
 const b=wpBounds();
 if(wpLayers.grid){stroke(255,28);strokeWeight(.5);
  const nice=s=>Math.pow(10,Math.floor(Math.log10(s)));
  const sx=nice((b.xmax-b.xmin)/12),sy=nice((b.ymax-b.ymin)/8);
  for(let x=Math.ceil(b.xmin/sx)*sx;x<=b.xmax;x+=sx)line(wpSX(x),0,wpSX(x),height);
  for(let y=Math.ceil(b.ymin/sy)*sy;y<=b.ymax;y+=sy)line(0,wpSY(y),width,wpSY(y));}
 if(wpLayers.axes){stroke(230);strokeWeight(1);line(wpSX(0),0,wpSX(0),height);line(0,wpSY(0),width,wpSY(0));
  if(wpLayers.labels){noStroke();fill(255);textSize(13);textAlign(RIGHT,BOTTOM);
   text('x',width-8,Math.min(height-8,Math.max(20,wpSY(0)-5)));text('y',Math.min(width-8,Math.max(18,wpSX(0)+18)),18);}}
}
function wpDrawProbe(){
 const x=wpSX(wpProbeX),y=wpSY(wpValue(wpSelected,wpProbeX));
 stroke(255);strokeWeight(1);drawingContext.setLineDash([5,5]);line(x,0,x,height);drawingContext.setLineDash([]);
 stroke(wpColors[wpSelected]);strokeWeight(2.5);noFill();circle(x,y,17);
}
function windowResized(){const s=wpSize();resizeCanvas(s.w,s.h,true);wpRefresh();}

// 7. INTERFACE E EVENTOS — controles no painel lateral
function wpInstallStyle(){createElement('style',`
 html,body{margin:0;background:#000;color:#fff;font-family:Arial,sans-serif}
 #wp-explorer{max-width:1180px;margin:24px auto;padding:0 16px 30px;color:#fff}
 #wp-explorer h1{text-align:center;font-size:clamp(25px,4vw,38px);margin:0 0 10px}
 #wp-explorer .intro{text-align:center;line-height:1.5;margin:0 0 22px;color:#fff}
 #wp-explorer canvas{display:block;width:100%;border:1px solid #555;box-sizing:border-box}
 #wp-explorer .groups{display:grid;grid-template-columns:repeat(auto-fit,minmax(245px,1fr));gap:12px;margin-top:16px}
 #wp-explorer section{padding:18px;background:#111;border:1px solid #333;min-width:0;border-radius:8px}
 #wp-explorer h2{font-size:20px;margin:0 0 16px}#wp-explorer h3{font-size:17px}
 #wp-explorer p,#wp-explorer li{line-height:1.55}#wp-explorer label{display:block;margin:12px 0 6px;color:#fff}
 #wp-explorer .row{display:flex;gap:8px;align-items:center}#wp-explorer input[type=range]{width:100%;accent-color:#eee}
 #wp-explorer input[type=number]{width:74px}#wp-explorer input,#wp-explorer select,#wp-explorer button{box-sizing:border-box;font:inherit}
 #wp-explorer input[type=number],#wp-explorer select{background:#222;color:#fff;border:1px solid #666;border-radius:5px;padding:7px}
 #wp-explorer button,.wp-download{background:#222;color:#fff;border:1px solid #666;border-radius:6px;padding:9px 12px;cursor:pointer;display:inline-block;text-decoration:none}
 #wp-explorer button:hover,.wp-download:hover{background:#333}#wp-explorer .actions{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}
 #wp-explorer small{display:block;color:#ddd;line-height:1.5;margin:6px 0}#wp-explorer .check label{display:inline;margin-left:6px}
 #wp-explorer .check{margin:10px 0}#wp-explorer input[type=color]{width:46px;height:30px;padding:0;border:0;background:none}
 #wp-explorer .panel,#wp-explorer .math{margin-top:16px}#wp-explorer .table{overflow-x:auto}
 #wp-explorer table{width:100%;border-collapse:collapse;font-size:14px}#wp-explorer th,#wp-explorer td{text-align:left;padding:10px;border-bottom:1px solid #444;white-space:nowrap;color:#fff}
 #wp-explorer .error{color:#ffcd79;min-height:24px;margin-top:12px}#wp-explorer .equation{padding:12px;background:#1b1b1b;overflow-x:auto;white-space:nowrap}
 #wp-explorer a{color:#a9cbff}#wp-explorer button:focus-visible,#wp-explorer input:focus-visible,#wp-explorer select:focus-visible{outline:2px solid #fff;outline-offset:3px}
 `);}
function wpGroup(parent,title){const s=createElement('section').parent(parent);createElement('h2',title).parent(s);return s;}
function wpButton(parent,title,fn){const b=createButton(title).parent(parent);b.mousePressed(fn);return b;}
function wpMessage(message){wpError.html(message);}
function wpFmt(n,d=4){return n.toFixed(d).replace('.',',');}
function wpPair(parent,key,label,min,max,step,value,handler){
 const id='wp-'+key;createElement('label',label).attribute('for',id).parent(parent);
 const row=createDiv().addClass('row').parent(parent);
 const range=createSlider(min,max,value,step).id(id).parent(row);
 const number=createInput(String(value),'number').parent(row).attribute('min',min).attribute('max',max).attribute('step',step).attribute('aria-label',label+' — valor numérico');
 const out=createElement('small','Intervalo '+min+' a '+max+'; passo '+step+'.').parent(parent);
 const accept=v=>{if(!wpValid(v,min,max,step)){wpMessage(label+': use '+min+' a '+max+', em passos de '+step+'.');return false;}
  wpMessage('');handler(v);range.value(v);number.value(v);return true;};
 range.input(()=>accept(Number(range.value())));number.changed(()=>{if(!accept(number.value().trim()===''?NaN:Number(number.value())))number.value(wpUI[key].range.value());});
 wpUI[key]={range,number,out};return wpUI[key];
}
function wpCheck(parent,key,label){const row=createDiv().addClass('check').parent(parent),id='wp-layer-'+key;
 const input=createInput('','checkbox').id(id).parent(row);input.elt.checked=wpLayers[key];
 createElement('label',label).attribute('for',id).parent(row);
 input.changed(()=>{wpLayers[key]=input.elt.checked;wpRefresh();});wpUI[key]=input;}
function wpCreateInterface(){
 const groups=createDiv().addClass('groups').parent(waveSide);
 const model=wpGroup(groups,'Modelo matemático');
 wpPair(model,'k','Número de onda k₁',.1,2,.1,wp.k,v=>{wp.k=v;wpSpatialDirty=true;wpTemporalDirty=true;wpRefresh();});
 wpPair(model,'w','Frequência angular w₁',.1,2,.1,wp.w,v=>{wp.w=v;wpTemporalDirty=true;wpRefresh();});
 createElement('small','Amplitudes fixas: 2, 1 e 4. Unidades não declaradas no Desmos.').parent(waveNotes);
 const anim=wpGroup(groups,'Reprodução');
 wpPair(anim,'t','Tempo t',0,30,.1,wp.t,wpSetTime);
 wpPair(anim,'speed','Velocidade de apresentação',.1,5,.1,wp.speed,v=>{wpTick();wp.speed=v;wpRefresh();});
 groups.elt.prepend(anim.elt);
 const ab=createDiv().addClass('actions').parent(anim);wpUI.play=wpButton(ab,'Pausar',()=>wpPlay(!wp.playing));wpButton(ab,'Reiniciar',wpRestart);
 createElement('small','Em 1×: 0,75 unidade de t por segundo real. Repetição para a frente, com retorno de 30 a 0. Reiniciar mantém pausa/reprodução.').parent(waveNotes);
 const camera=wpGroup(groups,'Visualização');
 wpPair(camera,'zoom','Zoom de tela',.5,10,.1,1,v=>wpZoom(v));
 const cb=createDiv().addClass('actions').parent(camera);wpButton(cb,'Centralizar',wpCenter);



 createElement('small','Arraste o fundo para deslocar. Roda do mouse: zoom. Clique sem arrastar: inspecionar. Navegação horizontal limitada a −100 ≤ x ≤ 100; o modelo vale para qualquer x real.').parent(waveNotes);
 const layers=wpGroup(groups,'Camadas');
 Object.entries({wave1:'Onda 1',wave2:'Onda 2',wave3:'Onda 3',points:'Pontos nas posições fixas',guides:'Retas x = L',axes:'Eixos',grid:'Grade',labels:'Rótulos',probe:'Posição selecionada'}).forEach(([k,l])=>wpCheck(layers,k,l));
 const colors=wpGroup(groups,'Cores');createElement('label','Paleta').attribute('for','wp-palette').parent(colors);
 wpUI.palette=createSelect().id('wp-palette').parent(colors);['Desmos','Bauhaus','Personalizada'].forEach(x=>wpUI.palette.option(x));
 wpUI.palette.changed(()=>{wpPalette=wpUI.palette.value();if(WP_PALETTES[wpPalette])wpColors=[...WP_PALETTES[wpPalette]];wpSync();wpRefresh();});
 wpUI.colors=wpColors.map((color,i)=>{const row=createDiv().addClass('row').parent(colors);createElement('label','Onda '+(i+1)).attribute('for','wp-color-'+i).parent(row);
  const input=createInput(color,'color').id('wp-color-'+i).parent(row);input.input(()=>{wpColors[i]=input.value();wpPalette='Personalizada';wpUI.palette.selected(wpPalette);wpRefresh();});return input;});
 const inspect=wpGroup(groups,'Inspeção e configuração');
 createElement('label','Onda selecionada').attribute('for','wp-selected').parent(inspect);
 wpUI.selected=createSelect().id('wp-selected').parent(inspect);for(let i=0;i<3;i++)wpUI.selected.option('Onda '+(i+1),String(i));
 wpUI.selected.changed(()=>{wpSelected=Number(wpUI.selected.value());wpLayers.probe=true;wpSync();wpRefresh();});
 wpPair(inspect,'probeX','Posição fixa x',-10,10,.5,0,v=>{wpProbeX=v;wpLayers.probe=true;wpSync();wpRefresh();});
 const ib=createDiv().addClass('actions').parent(inspect);wpButton(ib,'Restaurar início',wpRestore);wpButton(ib,'Exportar PNG',()=>saveCanvas(wpCanvas,'ondas-harmonicas-progressivas','png'));
 createElement('small','A exportação inclui somente o canvas. Seleção e câmera não alteram as grandezas físicas.').parent(waveNotes);
 wpError=createDiv().addClass('error').attribute('role','status').parent(wpRoot);
 wpPanel=createElement('section').addClass('panel').attribute('aria-label','Parâmetros e resultados').parent(wpRoot);
 wpCreateExplanation(inspect);wpSync();
}
function wpSync(){
 for(const [key,val] of Object.entries({k:wp.k,w:wp.w,t:wp.t,speed:wp.speed,zoom:wpCamera.zoom,probeX:wpProbeX})){
  wpUI[key].range.value(val);wpUI[key].number.value(Number(val.toFixed(3)));}
 Object.keys(wpLayers).forEach(k=>wpUI[k].elt.checked=wpLayers[k]);
 wpUI.play.html(wp.playing?'Pausar':'Reproduzir');wpUI.palette.selected(wpPalette);
 wpUI.colors.forEach((input,i)=>input.value(wpColors[i]));wpUI.selected.selected(String(wpSelected));
}
function wpSyncTime(){wpUI.t.range.value(wp.t);if(document.activeElement!==wpUI.t.number.elt)wpUI.t.number.value(wp.t);}
function wpRestore(){
 const rebuild=wp.k!==WP_INITIAL.k;wp={...WP_INITIAL};wpClock=wp.t;wpLast=performance.now();
 wpLayers={...WP_DEFAULT_LAYERS};wpPalette='Desmos';wpColors=[...WP_PALETTES.Desmos];wpSelected=0;wpProbeX=0;
 wpSpatialDirty=wpSpatialDirty||rebuild;wpTemporalDirty=true;wpMessage('');wpCenter();wpPlay(wp.playing);
}

// 8. PAINEL, EXPLICAÇÃO MATEMÁTICA E EXPLORAÇÃO
function wpUpdatePanel(){
 const stamp=JSON.stringify([wp.k,wp.w,wp.t,wp.speed,wp.playing,wpSelected,wpProbeX,wpLayers.probe]);if(stamp===wpPanelStamp)return;wpPanelStamp=stamp;
 const waves=wpDefinitions();let rows='';
 waves.forEach((q,i)=>{const d=wpProperties(q);rows+=`<tr><td>Onda ${i+1}</td><td>${q.A}</td><td>${wpFmt(q.K)}</td><td>${wpFmt(q.O)}</td><td>${wpFmt(d.lambda)}</td><td>${wpFmt(d.T)}</td><td>${wpFmt(d.c)}</td><td>${d.c<0?'Esquerda':'Direita'}</td></tr>`;});
 const q=waves[wpSelected],phase=q.K*wpProbeX+q.s*q.O*wp.t,
 y=q.A*Math.sin(phase),u=q.A*q.s*q.O*Math.cos(phase),check=wpProperties(q);
 wpPanel.html(`<h2>Parâmetros e resultados</h2><p>${wp.playing?'Em reprodução':'Pausado'} · t = ${wpFmt(wp.t,1)} · k₁ = ${wpFmt(wp.k,1)} · w₁ = ${wpFmt(wp.w,1)} · Reprodução ${wpFmt(wp.speed,1)}×.</p>
 <div class="table"><table><thead><tr><th>Onda</th><th>A</th><th>K</th><th>Ω</th><th>λ = 2π/K</th><th>T = 2π/Ω</th><th>Velocidade c</th><th>Sentido</th></tr></thead><tbody>${rows}</tbody></table></div>
 <p>Verificação: |c| = λ/T em todas as ondas. Há 41 posições de referência por onda.</p>
 <h3>Posição fixa selecionada — Onda ${wpSelected+1}</h3>
 <p>x = ${wpFmt(wpProbeX,1)}; y = ${wpFmt(y)}; fase = ${wpFmt(phase)} rad;<br>velocidade local ∂y/∂t = ${wpFmt(u)}; velocidade de propagação c = ${wpFmt(check.c)}.</p>
 <small>A velocidade local descreve a variação da ordenada na posição fixa; c descreve a translação do perfil. Os valores do modelo não dependem da câmera. Se x e t forem adotados em metros e segundos, K será rad/m, Ω será rad/s, λ será m, T será s e c será m/s. A unidade de y precisa ser definida separadamente.</small>`);
}
function wpCreateExplanation(inspect){
 const s=createElement('section').addClass('math').parent(wpRoot);
 s.html(`<h2>Como interpretar as três ondas</h2>
 <div class="equation">y₁(x,t) = 2 sen(k₁x + w₁t)<br>y₂(x,t) = sen(0,5k₁x − 4w₁t)<br>y₃(x,t) = 4 sen(2k₁x − 0,75w₁t)</div>
 <p>O perfil y = A sen(Kx − Ωt) avança para a direita com c = Ω/K. Com o sinal positivo na fase, avança para a esquerda com c = −Ω/K. Assim: c₁ = −w₁/k₁; c₂ = 8w₁/k₁; c₃ = 0,375w₁/k₁.</p>
 <p>Em cada reta x = L, o ponto permanece na mesma posição horizontal e oscila verticalmente. As retas são referências de posição, não trajetórias de propagação. O gráfico mostra perfis separados; não representa sua soma.</p>
 <p>As escalas de x e y são independentes, como na janela original. O modelo não declara unidades físicas. A rapidez de reprodução é uma escala de apresentação: não modifica w₁ ou as velocidades calculadas. O retorno de t = 30 a t = 0 pode produzir um salto e não impõe periodicidade comum às três ondas.</p>
 <h2>Propostas de exploração</h2><ol>
 <li><strong>Sentido de propagação.</strong> Use velocidade 0,5× e acompanhe uma crista de cada curva. Compare seu deslocamento com o sinal de c. Ative os pontos e as retas para distinguir propagação e oscilação local.</li>
 <li><strong>Efeito de k₁.</strong> Pause, mantenha w₁ = 0,6 e compare k₁ = 0,5 e 1. Observe que os comprimentos de onda e os módulos das velocidades caem pela metade, enquanto os períodos permanecem iguais.</li>
 <li><strong>Efeito de w₁.</strong> Mantenha k₁ = 0,7 e compare w₁ = 0,5 e 1. Observe que os períodos caem pela metade, os módulos das velocidades dobram e os comprimentos de onda não mudam.</li>
 <li><strong>Oscilação numa posição fixa.</strong> Selecione a onda 3 e x = 0; ative a posição selecionada. Varie t manualmente e compare y com ∂y/∂t. Nos extremos de y, a velocidade local é nula, embora a onda continue se propagando.</li>
 <li><strong>Relação entre as ondas.</strong> Consulte λ, T e c: λ₂ = 2λ₁, λ₃ = λ₁/2; T₂ = T₁/4, T₃ = 4T₁/3; c₂ = 8|c₁| e c₃ = 0,375|c₁|. Teste outros valores de k₁ e w₁ e verifique que essas razões se conservam.</li></ol>
 <p>Desmos de origem: <a href="https://www.desmos.com/calculator/r7lp4slkfo?lang=pt-BR" target="_blank" rel="noopener">abrir construção</a>.</p>`);
 // O sketch funciona sem esta opção no editor p5.js; o site serve o mesmo arquivo.
 if(typeof location!=='undefined'&&location.hostname.endsWith('.chatgpt.site')){
  createElement('a','Baixar sketch.js completo').attribute('href','./sketch.js').attribute('download','sketch.js').addClass('wp-download').parent(inspect);}
}

// 9. INTERAÇÃO COM A CÂMERA E SELEÇÃO
function wpBindPointer(){
 const el=wpCanvas.elt;
 const pos=e=>{const r=el.getBoundingClientRect();return {x:(e.clientX-r.left)*width/r.width,y:(e.clientY-r.top)*height/r.height};};
 el.addEventListener('pointerdown',e=>{if(e.button!==0)return;const p=pos(e);wpDrag={...p,lastX:p.x,lastY:p.y,moved:false};el.setPointerCapture(e.pointerId);});
 el.addEventListener('pointermove',e=>{if(!wpDrag)return;const p=pos(e),dx=p.x-wpDrag.lastX,dy=p.y-wpDrag.lastY;
  if(Math.hypot(p.x-wpDrag.x,p.y-wpDrag.y)>4)wpDrag.moved=true;
  if(wpDrag.moved){const b=wpBounds();wpCamera.cx-=dx/width*(b.xmax-b.xmin);wpCamera.cy+=dy/height*(b.ymax-b.ymin);wpClampCamera();wpRefresh();}
  wpDrag.lastX=p.x;wpDrag.lastY=p.y;});
 const finish=e=>{if(!wpDrag)return;if(e.type!=='pointercancel'&&!wpDrag.moved){const p=pos(e),q=wpWorld(p.x,p.y),x=Math.max(-10,Math.min(10,Math.round(q.x*2)/2));
   let best=-1,d=Infinity;for(let i=0;i<3;i++)if(wpLayers['wave'+(i+1)]){const distance=Math.abs(p.y-wpSY(wpValue(i,q.x)));if(distance<d){d=distance;best=i;}}
   if(best>=0&&d<24){wpSelected=best;wpProbeX=x;wpLayers.probe=true;wpSync();wpRefresh();}}
  wpDrag=null;};
 el.addEventListener('pointerup',finish);el.addEventListener('pointercancel',finish);
 el.addEventListener('wheel',e=>{e.preventDefault();const p=pos(e);wpZoom(wpCamera.zoom*Math.exp(-e.deltaY*.001),p.x,p.y);},{passive:false});
}

// Disposição da visualização e dos controles
let waveHost, waveSide, waveNotes;
function waveLayout(root) {
  createElement('style', `
    #wp-explorer *{box-sizing:border-box}
    html{scrollbar-gutter:stable}
    #wp-explorer{box-sizing:border-box;max-width:1640px;margin:auto;padding:24px;background:#000;overflow-wrap:anywhere}
    #wp-explorer h1{margin:0 0 22px;font:normal clamp(26px,3vw,40px)/1.2 Georgia,serif}
    #wp-explorer .work{display:grid;grid-template-columns:minmax(0,1fr) 350px;align-items:start;gap:20px;margin-bottom:18px}
    #wp-explorer .visual{min-width:0;position:sticky;top:16px;background:#000;box-shadow:0 0 0 1px #455668;border-radius:7px;overflow:hidden}
    #wp-explorer .visual canvas{display:block;max-width:100%;border:0;touch-action:none}
    #wp-explorer .side{contain:size;align-self:stretch;min-height:340px;min-width:0;max-height:min(750px,calc(100dvh - 48px));overflow-y:auto;scrollbar-gutter:stable;padding:4px 7px 4px 3px;scrollbar-color:#607b92 #101823}
    #wp-explorer .side fieldset,#wp-explorer .side section{min-width:0;margin:0 0 12px;padding:14px;background:#151e2a;border:1px solid #384b60;border-radius:7px}
    #wp-explorer .side h2,#wp-explorer .side legend{font:bold 17px/1.3 Arial,sans-serif;color:#f2f6fa}
    #wp-explorer .side input,#wp-explorer .side select,#wp-explorer .side button{max-width:100%;min-width:0}
    #wp-explorer .side input[type=number]{flex-shrink:0}
    #wp-explorer .side .groups{display:block;margin:0}
    #wp-explorer .side .buttons{margin-bottom:4px}
    #wp-explorer .side button,#wp-explorer .side select,#wp-explorer .side input[type=number]{background:#09111b;border-color:#506579}
    #wp-explorer .side button:hover{background:#30475e}
    #wp-explorer .side :focus-visible{outline:2px solid #ffd35e;outline-offset:2px}
    #wp-explorer .notes{line-height:1.55;color:#cedbe7;margin-top:14px}
    #wp-explorer .notes p,#wp-explorer .notes small{display:block;margin:6px 0;font-size:15px;color:inherit}
    #wp-explorer .notes .intro{text-align:left;margin:0 0 10px;font-size:17px}
    @media(max-width:800px){
      #wp-explorer{padding:16px 12px}
      #wp-explorer .work{grid-template-columns:minmax(0,1fr);gap:14px}
      #wp-explorer .visual{position:static}
      #wp-explorer .side{contain:none;min-height:0;max-height:none;overflow:visible;padding:0}
    }
  `);
  const work=createDiv().class('work').parent(root);
  waveHost=createDiv().class('visual').parent(work);
  waveSide=createElement('aside').class('side').attribute('aria-label','Controles do explorador').parent(work);
  waveNotes=createDiv().class('notes').parent(root);
}
