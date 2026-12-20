/* PARÁBOLA — ETAPA 3 — EXPLORADOR DIDÁTICO
   Base: https://www.desmos.com/calculator/aebgixpikq
   Cole em sketch.js. Dependência: apenas p5.js, modo global.
   Velocidade 0,5: aproximadamente 8 s por percurso, 16 s por ciclo.
*/

// 1. CONSTANTES E PARÂMETROS
const PB_INITIAL = { h: -2.4, k: -5, p: 2.75, t: 2.33, speed: 0.5 };
const PB_MIN = -3, PB_MAX = 3, PB_STEP = 0.1;
const PB_VIEW = { xmin: -67.32959076358216, xmax: 48.700122395661694,
  ymin: -36.07703380525831, ymax: 47.87539044367135 };
let pb = { ...PB_INITIAL };
let pbUI = {}, pbHost, pbCanvas, pbReadout;
let pbCurve = [], pbCurrent, pbTransform;
let pbPlaying = false, pbPhase = 0, pbLastTime = 0;
let pbCamera = { x: (PB_VIEW.xmin+PB_VIEW.xmax)/2, y: (PB_VIEW.ymin+PB_VIEW.ymax)/2, zoom: 1 };
// Oceano
const pbColors = Object.freeze({curve:'#4fcedc',directrix:'#ffa86c',segments:'#bd97f3',points:'#ffa86c'});
let pbDrag=null,pbMoved=false,pbSelection='none',pbModelRevision=0,pbExporting=false;
let pbTrace = [],pbSelectionBox,pbRoot,pbWorkspace,pbVisual,pbSidebar;

// 2. MODELO MATEMÁTICO — sem coordenadas de tela
function pbEvaluate(h, k, p, t) {
  const V = { x: h, y: k };
  const F = { x: h, y: k + p };
  const P = { x: h + 2 * p * t, y: k + p * t * t };
  const D = { x: P.x, y: k - p };
  const dFP = Math.hypot(P.x - F.x, P.y - F.y);
  const dPD = Math.hypot(P.x - D.x, P.y - D.y);
  return { V, F, P, D, directrix: k - p, dFP, dPD,
    eccentricity: p === 0 ? null : dFP / dPD,
    residual: (P.x - h) ** 2 - 4 * p * (P.y - k), degenerate: p === 0 };
}

// 3. GEOMETRIA: cache independente da câmera e da aparência
function pbRebuildCurve(){
 const T=200;
 pbCurve=[{x:pb.h-2*pb.p*T,y:pb.k+pb.p*T*T},
          {x:pb.h,y:pb.k-pb.p*T*T},
          {x:pb.h+2*pb.p*T,y:pb.k+pb.p*T*T}];
 // A Bézier quadrática representa exatamente a parametrização em [-T,T].
 pbTrace=[{x:pb.h-6*pb.p,y:pb.k+9*pb.p},
          {x:pb.h,y:pb.k-9*pb.p},
          {x:pb.h+6*pb.p,y:pb.k+9*pb.p}];
 pbModelRevision++;
}
function pbUpdateMovingObjects(){pbCurrent=pbEvaluate(pb.h,pb.k,pb.p,pb.t)}
function pbModelChanged(){pbRebuildCurve();pbUpdateMovingObjects();pbRefresh()}

// 4. CÂMERA: apenas a conversão entre coordenadas e pixels muda
function pbUpdateTransform(){pbTransform={centerX:pbCamera.x,centerY:pbCamera.y,
 scale:Math.min(width/(PB_VIEW.xmax-PB_VIEW.xmin),height/(PB_VIEW.ymax-PB_VIEW.ymin))*pbCamera.zoom}}
function pbScreen(q){return{x:width/2+(q.x-pbCamera.x)*pbTransform.scale,y:height/2-(q.y-pbCamera.y)*pbTransform.scale}}
function pbMath(x,y){return{x:pbCamera.x+(x-width/2)/pbTransform.scale,y:pbCamera.y-(y-height/2)/pbTransform.scale}}
function pbBounds(){const s=pbTransform.scale;return{xmin:pbCamera.x-width/(2*s),xmax:pbCamera.x+width/(2*s),ymin:pbCamera.y-height/(2*s),ymax:pbCamera.y+height/(2*s)}}
function pbZoom(value,x=width/2,y=height/2){const before=pbMath(x,y);pbCamera.zoom=Math.max(.25,Math.min(12,value));pbUpdateTransform();const after=pbMath(x,y);pbCamera.x=Math.max(-500,Math.min(500,pbCamera.x+before.x-after.x));pbCamera.y=Math.max(-500,Math.min(500,pbCamera.y+before.y-after.y));pbSyncCamera();pbRefresh()}
function pbSyncCamera(){for(const k of ['zoom','x','y']){const u=pbUI['cam'+k];if(u){u.slider.value(pbCamera[k]);u.number.value(Number(pbCamera[k].toFixed(4)))}}pbUpdateTransform()}
function pbCenter(){pbCamera={x:(PB_VIEW.xmin+PB_VIEW.xmax)/2,y:(PB_VIEW.ymin+PB_VIEW.ymax)/2,zoom:1};pbSyncCamera();pbRefresh()}
function pbFit(){const pts=[pbCurrent.V,pbCurrent.F,pbCurrent.D,pbCurrent.P,...pbTrace.filter((p,i)=>i!==1)];const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);pbCamera.x=(x0+x1)/2;pbCamera.y=(y0+y1)/2;const base=Math.min(width/(PB_VIEW.xmax-PB_VIEW.xmin),height/(PB_VIEW.ymax-PB_VIEW.ymin));pbCamera.zoom=Math.max(.25,Math.min(12,Math.min(width/(Math.max(8,x1-x0)*1.3),height/(Math.max(8,y1-y0)*1.3))/base));pbSyncCamera();pbRefresh()}

// 5. ANIMAÇÃO: fase contínua e valor exibido com passo 0,1
function pbPhaseFromT(t,decreasing){return decreasing?12-(t+3):t+3}
function pbAdvancePhase(phase,elapsed,speed){const next=((phase+elapsed*6*speed/4)%12+12)%12;const raw=next<6?-3+next:3-(next-6);return{phase:next,t:Number(Math.max(-3,Math.min(3,Math.round(raw/.1)*.1)).toFixed(1)),decreasing:next>=6}}
function pbPlayPause(){pbPlaying=!pbPlaying;pbLastTime=performance.now();pbUI.play.html(pbPlaying?'Pausar':'Reproduzir');if(pbPlaying)loop();else{noLoop();redraw()}}
function pbRestart(){pb.t=PB_INITIAL.t;pbPhase=pbPhaseFromT(pb.t,true);pbLastTime=performance.now();pbUpdateMovingObjects();pbSyncParameter('t');pbRefresh()}
function pbRefresh(){if(!pbPlaying&&pbCurrent)redraw()}
function pbRestore(){pbPlaying=false;noLoop();pb={...PB_INITIAL};pbPhase=pbPhaseFromT(pb.t,true);pbLastTime=performance.now();for(const key of ['h','k','p','t','speed'])pbSyncParameter(key);for(const [k,v]of Object.entries({curve:true,directrix:true,points:true,segments:true,labels:true,vertical:true,horizontal:false,grid:false,path:false}))pbUI[k].checked(v);pbSelection='none';pbUI.select.value('none');pbUI.play.html('Reproduzir');pbUI.message.html('');pbCenter();pbModelChanged()}

// 6. DESENHO — curva exata; estilos e visibilidade não alteram os caches

function pbInk(){return '#f2f4f5'}
function pbLine(a,b,ink,w=2){const A=pbScreen(a),B=pbScreen(b),c=drawingContext;c.save();c.strokeStyle=ink;c.lineWidth=w;c.beginPath();c.moveTo(A.x,A.y);c.lineTo(B.x,B.y);c.stroke();c.restore()}
function pbQuadratic(points,ink,w=2.5,dashed=false){const c=drawingContext,p=points.map(pbScreen);c.save();c.strokeStyle=ink;c.lineWidth=w;c.setLineDash(dashed?[7,5]:[]);c.beginPath();c.moveTo(p[0].x,p[0].y);c.quadraticCurveTo(p[1].x,p[1].y,p[2].x,p[2].y);c.stroke();c.restore()}
function pbPoint(q,label,ink,r=5,alpha=255){const p=pbScreen(q),c=drawingContext;c.save();c.globalAlpha=alpha/255;c.fillStyle=ink;c.beginPath();c.arc(p.x,p.y,r,0,2*Math.PI);c.fill();c.globalAlpha=1;if(pbSelection===label){c.strokeStyle='#ffffff';c.lineWidth=2;c.beginPath();c.arc(p.x,p.y,9.5,0,2*Math.PI);c.stroke()}if(pbUI.labels.checked()&&label){c.fillStyle=pbInk();c.font='15px Arial';c.textAlign='left';c.textBaseline='bottom';c.fillText(label,p.x+9,p.y-7)}c.restore()}
function pbGrid(b){const target=65/pbTransform.scale,power=10**Math.floor(Math.log10(target)),ratio=target/power,step=(ratio<=1?1:ratio<=2?2:ratio<=5?5:10)*power;const ink='#242a32';if(pbUI.grid.checked()){for(let x=Math.ceil(b.xmin/step)*step;x<=b.xmax;x+=step)pbLine({x,y:b.ymin},{x,y:b.ymax},ink,.7);for(let y=Math.ceil(b.ymin/step)*step;y<=b.ymax;y+=step)pbLine({x:b.xmin,y},{x:b.xmax,y},ink,.7)}if(pbUI.vertical.checked())pbLine({x:0,y:b.ymin},{x:0,y:b.ymax},'#a4b6c2',1.2);if(pbUI.horizontal.checked())pbLine({x:b.xmin,y:0},{x:b.xmax,y:0},'#a4b6c2',1.2)}
function draw(){if(!pbCurrent)return;const now=performance.now();if(pbPlaying&&!document.hidden){const s=pbAdvancePhase(pbPhase,Math.max(0,(now-pbLastTime)/1000),pb.speed);pbPhase=s.phase;if(s.t!==pb.t){pb.t=s.t;pbUpdateMovingObjects();pbSyncParameter('t')}}pbLastTime=now;pbUpdateTransform();background('#000000');const m=pbCurrent,b=pbBounds(),w=Number(pbUI.weight.value());pbGrid(b);
 if(pbUI.directrix.checked())pbLine({x:b.xmin,y:m.directrix},{x:b.xmax,y:m.directrix},pbColors.directrix,w);
 if(pbUI.curve.checked()){if(m.degenerate)pbLine({x:pb.h,y:b.ymin},{x:pb.h,y:b.ymax},pbColors.curve,w);else pbQuadratic(pbCurve,pbColors.curve,w)}
 if(pbUI.path.checked()&&!m.degenerate)pbQuadratic(pbTrace,'#bd97f3',w+1,true);
 if(pbUI.segments.checked()){pbLine(m.F,m.P,pbColors.segments,w);pbLine(m.P,m.D,pbColors.segments,w)}
 if(pbUI.points.checked()){pbPoint(m.D,'D',pbColors.points,3,128);pbPoint(m.V,'V',pbColors.points);pbPoint(m.F,'F',pbInk());pbPoint(m.P,'P',pbColors.points)}
 if(m.degenerate){noStroke();fill('#ffa86c');textSize(14);textAlign(LEFT,TOP);text('p = 0: configuração degenerada; E indefinida.',14,14)}pbUpdateReadout();
}

// 7. INTERFACE: título, canvas, controles, resultados e explicação
function setup(){
 createElement('style',`
 *{box-sizing:border-box}body{margin:0;background:#000000;color:#f3f5f7;font:16px Arial,sans-serif}.pb-root{max-width:1400px;margin:auto;padding:24px}.pb-kicker{color:#a6c3d9;font-size:12px;letter-spacing:2px}h1{font:normal clamp(27px,3.4vw,42px) Georgia,serif;text-align:center;margin:12px 0}.pb-intro{max-width:950px;text-align:center;margin:0 auto 22px;line-height:1.65;color:#cad5df}.pb-host{border:1px solid #496074;border-radius:7px;overflow:hidden;background:#000000}canvas{display:block;touch-action:none}.pb-hint{font-size:12px;color:#b8c8d7;line-height:1.6;margin:10px 0 18px}.pb-controls{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}.pb-card,.pb-results,.pb-lesson{background:#151e2a;border:1px solid #384b60;border-radius:7px;padding:17px}.pb-card h2,.pb-results h2{font-size:14px;color:#e0e9f2;margin:0 0 15px}.pb-param{display:grid;grid-template-columns:1fr 84px;gap:7px 10px;margin:13px 0}.pb-param label{grid-column:1/-1;font-size:14px}.pb-param input{width:100%}input[type=range]{accent-color:#4fcedc}.pb-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:12px 0}button,input[type=number],select{font:14px Arial;background:#202e40;color:white;border:1px solid #62778e;border-radius:4px;padding:8px;min-width:0;max-width:100%}button{cursor:pointer}button:hover{background:#344c66}button.pb-primary{background:#b4d2e9;color:#112b42}select{appearance:none;padding-right:28px;background-image:linear-gradient(45deg,transparent 50%,#bdcedd 50%),linear-gradient(135deg,#bdcedd 50%,transparent 50%);background-position:calc(100% - 13px) 50%,calc(100% - 8px) 50%;background-size:5px 5px;background-repeat:no-repeat}.pb-note{color:#c2d0df;font-size:14px;line-height:1.6}.pb-checks{margin-top:14px;display:flex;gap:13px;flex-wrap:wrap;background:#151e2a;border:1px solid #384b60;border-radius:7px;padding:15px}label{font-size:14px}input[type=color]{width:46px;height:30px;padding:0;border:1px solid #62778e;background:none}.pb-colors{font-size:14px;display:flex;gap:9px;flex-wrap:wrap;align-items:center}.pb-warning{min-height:22px;color:#ffd18b;font-size:14px;margin:12px 0}.pb-results{line-height:1.7}.pb-metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:15px}.pb-metric{border-left:2px solid #7ca2c6;padding-left:12px}.pb-metric span{font-size:12px;color:#b8cbdd;display:block}.pb-metric strong{font-size:21px;font-weight:normal}.pb-data,.pb-select-data{border-top:1px solid #384b60;margin-top:15px;padding-top:13px;font-size:14px;font-variant-numeric:tabular-nums}.pb-lesson{margin-top:18px;line-height:1.7}.pb-lesson h2{font:26px Georgia,serif;margin-top:0}.pb-equation{font:20px Georgia,serif;background:#0c1420;padding:15px;border-radius:5px}.pb-activities{display:grid;grid-template-columns:1fr 1fr;gap:20px}.pb-activities h3{font-size:16px;margin-bottom:6px}.pb-activities p{font-size:14px;color:#ccd8e4;margin:0}.pb-footer{font-size:12px;color:#b4c8d9;margin-top:20px}.pb-footer a{color:inherit}:focus-visible{outline:3px solid #4fcedc;outline-offset:3px}@media(max-width:1000px){.pb-controls{grid-template-columns:1fr 1fr}.pb-card:last-child{grid-column:1/-1}}@media(max-width:600px){.pb-root{padding:15px 12px}.pb-controls,.pb-activities{grid-template-columns:1fr}.pb-card:last-child{grid-column:auto}.pb-metrics{grid-template-columns:1fr 1fr}}

 /* Canvas à esquerda, ferramentas à direita; resultados abaixo do conjunto. */
 .pb-root{max-width:1600px;padding:20px 24px}
 .pb-workspace{display:grid;grid-template-columns:minmax(0,1fr) 350px;gap:16px;height:clamp(560px,calc(100dvh - 190px),780px);align-items:stretch}
 .pb-visual{display:flex;flex-direction:column;min-width:0;min-height:0}
 .pb-visual .pb-host{flex:1;min-height:0;width:100%}
 .pb-visual .pb-hint{flex:none;margin:9px 0 0}
 .pb-sidebar{min-width:0;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding-right:5px;scrollbar-color:#6b849a #151e2a;scrollbar-width:thin}
 .pb-sidebar .pb-controls{display:flex;flex-direction:column;gap:12px}
 .pb-sidebar .pb-card{padding:14px}
 .pb-sidebar .pb-card h2{margin-bottom:10px}
 .pb-sidebar .pb-param{margin:10px 0;gap:5px 9px}
 .pb-sidebar .pb-note{display:none}
 .pb-sidebar .pb-checks{gap:10px;margin-top:12px;padding:13px}
 .pb-sidebar .pb-row{margin:9px 0}
 .pb-sidebar .pb-colors{display:grid;grid-template-columns:auto 46px auto 46px;gap:8px}
 .pb-results{clear:both}
 @media(max-width:1100px) and (min-width:901px){.pb-workspace{grid-template-columns:minmax(0,1fr) 320px}.pb-root{padding:18px}}
 @media(max-width:900px){.pb-workspace{height:auto;display:flex;flex-direction:column}.pb-visual .pb-host{flex:none}.pb-sidebar{overflow:visible;padding:0}.pb-sidebar .pb-controls{display:grid;grid-template-columns:1fr 1fr}.pb-sidebar .pb-card:last-child{grid-column:1/-1}.pb-sidebar .pb-note{display:block}}
 @media(max-width:600px){.pb-root{padding:14px 12px}.pb-sidebar .pb-controls{display:flex}.pb-sidebar .pb-colors{display:flex}}

 `);
 pbRoot=createDiv().class('pb-root');createDiv('GEOMETRIA ANALÍTICA · CÔNICAS').class('pb-kicker').parent(pbRoot);createElement('h1','Parábola — representação cartesiana e paramétrica').parent(pbRoot);createP('Desloque o vértice, altere a concavidade e acompanhe um ponto da parábola. Compare suas distâncias ao foco e à diretriz.').class('pb-intro').parent(pbRoot);
 pbWorkspace=createDiv().class('pb-workspace').parent(pbRoot);pbVisual=createDiv().class('pb-visual').parent(pbWorkspace);pbSidebar=createDiv().class('pb-sidebar').attribute('aria-label','Controles da simulação').parent(pbWorkspace);pbHost=createDiv().class('pb-host').parent(pbVisual);const size=pbCanvasSize();pbCanvas=createCanvas(size.w,size.h);pbCanvas.parent(pbHost);pixelDensity(1);pbCanvas.elt.setAttribute('aria-label','Parábola com foco, vértice, diretriz e ponto móvel. Clique em um ponto para selecioná-lo; arraste para deslocar a câmera.');pbCanvas.elt.tabIndex=0;pbUpdateTransform();createDiv('Clique seleciona um ponto · arraste desloca a câmera · roda amplia · C centraliza · S salva PNG').class('pb-hint').parent(pbVisual);pbMakeInterface();const finalSize=pbCanvasSize();resizeCanvas(finalSize.w,finalSize.h);pbUpdateTransform();pbPhase=pbPhaseFromT(pb.t,true);pbLastTime=performance.now();pbRebuildCurve();pbUpdateMovingObjects();noLoop();redraw();document.addEventListener('visibilitychange',()=>{pbLastTime=performance.now()});
}
function pbCard(parent,title){const c=createDiv().class('pb-card').parent(parent);createElement('h2',title).parent(c);return c}
function pbButton(parent,label,fn,primary=false){const b=createButton(label).parent(parent).mousePressed(fn);if(primary)b.class('pb-primary');return b}
function pbParam(parent,label,key,min,max,step,callback,camera=false){const obj=camera?pbCamera:pb,prop=camera?key.replace('cam',''):key;const row=createDiv().class('pb-param').parent(parent),id='pb-'+key;createElement('label',label).attribute('for',id).parent(row);
 // step="any" mantém fielmente os valores iniciais intermediários. Os eventos
 // quantizam todos os ajustes manuais para o passo indicado.
 const slider=createSlider(min,max,obj[prop],0).attribute('step','any').id(id).attribute('aria-label',label).parent(row),number=createInput(String(Number(obj[prop].toFixed(4))),'number').attribute('min',min).attribute('max',max).attribute('step','any').attribute('aria-label',label+' — valor').parent(row);
 function commit(value){const n=Number(value);if(value===''||!Number.isFinite(n)||n<min||n>max){pbUI.message.html(label+': intervalo válido '+min+' a '+max+'. O último valor válido foi mantido.');return}const target=camera?pbCamera:pb;target[prop]=Number(Math.max(min,Math.min(max,min+Math.round((n-min)/step)*step)).toFixed(8));slider.value(target[prop]);number.value(target[prop]);pbUI.message.html('');callback()}
 slider.input(()=>commit(String(slider.value())));number.changed(()=>commit(number.value()));number.elt.addEventListener('keydown',e=>{if(e.key==='Enter'){commit(number.value());e.preventDefault()}});slider.elt.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowDown','ArrowRight','ArrowUp'].includes(e.key)){e.preventDefault();const plus=['ArrowRight','ArrowUp'].includes(e.key);const grid=((camera?pbCamera:pb)[prop]-min)/step;commit(String(min+(plus?Math.floor(grid+1e-8)+1:Math.ceil(grid-1e-8)-1)*step))}});pbUI[key]={slider,number};
}
function pbSyncParameter(key){const c=pbUI[key];if(c){c.slider.value(pb[key]);c.number.value(Number(pb[key].toFixed(8)))}}
function pbMakeInterface(){const controls=createDiv().class('pb-controls').parent(pbSidebar),a=pbCard(controls,'Modelo matemático');pbParam(a,'h — posição horizontal (u)','h',-5,5,.1,pbModelChanged);pbParam(a,'k — posição vertical (u)','k',-5,5,.1,pbModelChanged);pbParam(a,'p — parâmetro focal (u)','p',-5,5,.1,pbModelChanged);createP('h, k e p: −5 a 5, passo 0,1. p = 0 é uma configuração degenerada.').class('pb-note').parent(a);
 const b=pbCard(controls,'Animação de ida e volta');pbParam(b,'t₁ — parâmetro geométrico','t',-3,3,.1,()=>{pbPhase=pbPhaseFromT(pb.t,pbPhase>=6);pbLastTime=performance.now();pbUpdateMovingObjects();pbRefresh()});pbParam(b,'Velocidade de reprodução','speed',.1,2,.1,()=>{pbLastTime=performance.now();pbRefresh()});let row=createDiv().class('pb-row').parent(b);pbUI.play=pbButton(row,'Reproduzir',pbPlayPause,true);pbButton(row,'Reiniciar animação',pbRestart);createP('t₁: −3 a 3, passo 0,1. Velocidade: 0,1 a 2. Em 0,5: cerca de 8 s por percurso e 16 s por ciclo.').class('pb-note').parent(b);
 const c=pbCard(controls,'Câmera e apresentação');pbParam(c,'Zoom da câmera','camzoom',.25,12,.05,()=>{pbSyncCamera();pbRefresh()},true);pbParam(c,'Centro horizontal (u)','camx',-500,500,.1,()=>{pbSyncCamera();pbRefresh()},true);pbParam(c,'Centro vertical (u)','camy',-500,500,.1,()=>{pbSyncCamera();pbRefresh()},true);row=createDiv().class('pb-row').parent(c);pbButton(row,'Centralizar',pbCenter);pbButton(row,'Enquadrar construção',pbFit);
 const layerbox=createDiv().class('pb-checks').parent(pbSidebar);for(const [key,label,value]of [['curve','Parábola',true],['directrix','Diretriz',true],['points','Pontos auxiliares',true],['segments','Segmentos FP e PD',true],['labels','Rótulos',true],['vertical','Eixo vertical',true],['horizontal','Eixo horizontal',false],['grid','Grade',false],['path','Percurso de P: −3 ≤ t₁ ≤ 3',false]]){pbUI[key]=createCheckbox(label,value).parent(layerbox);pbUI[key].changed(pbRefresh)}
 const style=pbCard(pbSidebar,'Traço e arquivo');style.style('margin-top','14px');row=createDiv().class('pb-row').parent(style);createSpan('Espessura').parent(row);pbUI.weight=createSlider(1,5,2.5,.1).attribute('aria-label','Espessura dos traços').style('width','130px').parent(row);pbUI.weight.input(pbRefresh);pbButton(row,'Salvar PNG',pbExport);pbButton(row,'Restaurar configuração',()=>{pbUI.weight.value(2.5);pbRestore()});
 pbUI.message=createDiv().class('pb-warning').attribute('role','status').parent(pbRoot);const results=createDiv().class('pb-results').parent(pbRoot);createElement('h2','Parâmetros e verificações').parent(results);pbUI.metrics=createDiv().class('pb-metrics').parent(results);pbReadout=createDiv().class('pb-data').parent(results);row=createDiv().class('pb-row').parent(results);createSpan('Inspecionar objeto').parent(row);pbUI.select=createSelect().attribute('aria-label','Objeto selecionado').parent(row);for(const [name,val]of [['Nenhum','none'],['Vértice V','V'],['Foco F','F'],['Ponto P','P'],['Projeção D','D'],['Parábola','curve'],['Diretriz','directrix']])pbUI.select.option(name,val);pbUI.select.changed(()=>{pbSelection=pbUI.select.value();pbRefresh()});pbSelectionBox=createDiv().class('pb-select-data').parent(results);pbMakeLesson();
}

function pbFmt(n){return n.toLocaleString('pt-BR',{maximumFractionDigits:6})}
function pbPair(p){return '('+pbFmt(p.x)+'; '+pbFmt(p.y)+')'}
function pbUpdateReadout(){if(!pbUI.metrics)return;const m=pbCurrent;pbUI.metrics.html([['d(F,P)',pbFmt(m.dFP)+' u'],['d(P,D)',pbFmt(m.dPD)+' u'],['Excentricidade',m.degenerate?'Indefinida':pbFmt(m.eccentricity)],['Distância focal |p|',pbFmt(Math.abs(pb.p))+' u']].map(([label,value])=>'<div class="pb-metric"><span>'+label+'</span><strong>'+value+'</strong></div>').join(''));const scale=Math.max(1,m.dFP,m.dPD),distanceOK=Math.abs(m.dFP-m.dPD)<=1e-10*scale;pbReadout.html('h = '+pbFmt(pb.h)+' u · k = '+pbFmt(pb.k)+' u · p = '+pbFmt(pb.p)+' u · t₁ = '+pbFmt(pb.t)+'<br>V = '+pbPair(m.V)+' u · F = '+pbPair(m.F)+' u<br>P = '+pbPair(m.P)+' u · D = '+pbPair(m.D)+' u · diretriz: y = '+pbFmt(m.directrix)+' u<br>'+(m.degenerate?'<b>p = 0: x = h, P = V = F = D e E = 0/0, indefinida.</b>':'Igualdade das distâncias: '+(distanceOK?'verificada':'não verificada')+' · diferença = '+(m.dFP-m.dPD).toExponential(2)+' u · resíduo cartesiano = '+m.residual.toExponential(2)+' u²')+'<br>'+(pbPlaying?'Reproduzindo':'Pausado')+' · sentido '+(pbPhase>=6?'decrescente':'crescente')+' · velocidade '+pbFmt(pb.speed)+' · período de ida e volta ≈ '+pbFmt(8/pb.speed)+' s');
 let text='Selecione um ponto no canvas ou um objeto no menu.';if(['V','F','P','D'].includes(pbSelection)){text='<b>'+pbSelection+'</b> = '+pbPair(m[pbSelection])+' u. '+({V:'Vértice e ponto de mudança da concavidade visual.',F:'Foco: (h, k + p).',P:'Ponto parametrizado: (h + 2pt₁, k + pt₁²).',D:'Pé da perpendicular de P à diretriz: (xP, k − p).'}[pbSelection]);if(pbSelection==='V')text='<b>V</b> = '+pbPair(m.V)+' u. Vértice: ponto extremo da parábola; eixo de simetria x = '+pbFmt(pb.h)+'.'}else if(pbSelection==='curve')text=m.degenerate?'Equação degenerada: x = '+pbFmt(pb.h)+'.':'(x − ('+pbFmt(pb.h)+'))² = '+pbFmt(4*pb.p)+'(y − ('+pbFmt(pb.k)+')). Concavidade para '+(pb.p>0?'cima':'baixo')+'; eixo x = '+pbFmt(pb.h)+'.';else if(pbSelection==='directrix')text='Diretriz: y = '+pbFmt(m.directrix)+'. Distância de P à reta: |yP − (k − p)| = '+pbFmt(m.dPD)+' u.';pbSelectionBox.html(text);
}
function pbMakeLesson(){const lesson=createDiv().class('pb-lesson').parent(pbRoot);createElement('h2','Uma curva definida pela igualdade de distâncias').parent(lesson);createP('A parábola é o lugar geométrico dos pontos equidistantes de um foco e de uma reta diretriz. Nesta construção, h e k deslocam o vértice, enquanto p determina a concavidade e a distância focal |p|. Não há unidades físicas declaradas: u indica uma unidade geométrica.').parent(lesson);createDiv('(x − h)² = 4p(y − k)<br>V = (h, k) · F = (h, k + p) · diretriz: y = k − p').class('pb-equation').parent(lesson);createDiv('P(t₁) = (h + 2pt₁, k + pt₁²)<br>D(t₁) = (h + 2pt₁, k − p)<br>d(F,P) = d(P,D) = |p|(1 + t₁²) · E = 1, para p ≠ 0').class('pb-equation').parent(lesson);createP('t₁ é um parâmetro geométrico, não um tempo físico. A animação o percorre em passos de 0,1, alternando o sentido nos extremos −3 e 3. O percurso destacado limita apenas as posições visitadas por P; a parábola cartesiana se estende além dele.').parent(lesson);createP('p = 0 é permitido pelo controle, mas produz uma configuração degenerada: a equação cartesiana vira x = h e a parametrização colapsa no vértice. A razão das distâncias passa a ser 0/0. Para estudar uma parábola regular, use p diferente de zero.').parent(lesson);createP('Os valores salvos p = 2,75 e t₁ = 2,33 são preservados inicialmente. Os ajustes manuais usam passos de 0,1. Os campos numéricos são aplicados ao pressionar Enter ou sair do campo. Reiniciar animação conserva o modelo e a câmera; Restaurar configuração recupera os valores, a aparência e a janela iniciais.').parent(lesson);
 const activities=createDiv().class('pb-activities').parent(lesson);for(const [title,text]of [['Translação sem deformação','Pause, mantenha p e t₁ e varie h e k. Observe vértice, foco e diretriz. Verifique que as distâncias FP e PD permanecem iguais e constantes.'],['Concavidade e distância focal','Compare p = 2 e p = −2, mantendo h, k e t₁. Investigue a reflexão em relação à reta y = k e a relação d(F,P) = |p|(1 + t₁²).'],['Percurso e definição geométrica','Ative o percurso de P e reproduza a animação. Pause em t₁ = −3, 0 e 3. Compare as distâncias e observe que P coincide com V em t₁ = 0.'],['Modelo, câmera e degeneração','Selecione P, altere zoom e centro da câmera e confira que suas coordenadas não mudam. Depois compare p = 0,1 com p = 0 e explique por que E fica indefinida no segundo caso.']]){const box=createDiv().parent(activities);createElement('h3',title).parent(box);createP(text).parent(box)}createDiv('<a href="https://www.desmos.com/calculator/aebgixpikq" target="_blank" rel="noopener">Construção no Desmos</a> · <a href="sketch.js" download>Baixar sketch completo</a>').class('pb-footer').parent(pbRoot)}

// 8. EVENTOS DE CÂMERA, SELEÇÃO, REDIMENSIONAMENTO E EXPORTAÇÃO
function pbCanvasSize(){const w=Math.max(1,Math.floor(pbHost.elt.clientWidth));const desktop=windowWidth>900;return{w,h:desktop?Math.max(1,Math.floor(pbHost.elt.clientHeight)):Math.round(Math.max(320,w*.72))}}
function windowResized(){const s=pbCanvasSize();resizeCanvas(s.w,s.h);pbUpdateTransform();pbRefresh()}
function mousePressed(){if(mouseX<0||mouseX>width||mouseY<0||mouseY>height)return;pbDrag={x:mouseX,y:mouseY,cx:pbCamera.x,cy:pbCamera.y};pbMoved=false}
function mouseDragged(){if(!pbDrag)return;const dx=mouseX-pbDrag.x,dy=mouseY-pbDrag.y;if(Math.hypot(dx,dy)>4)pbMoved=true;pbCamera.x=Math.max(-500,Math.min(500,pbDrag.cx-dx/pbTransform.scale));pbCamera.y=Math.max(-500,Math.min(500,pbDrag.cy+dy/pbTransform.scale));pbSyncCamera();pbRefresh();return false}
function mouseReleased(){if(!pbDrag)return;if(!pbMoved&&pbUI.points.checked()){let best=12;pbSelection='none';for(const key of ['P','F','V','D']){const q=pbScreen(pbCurrent[key]),d=Math.hypot(q.x-mouseX,q.y-mouseY);if(d<best){best=d;pbSelection=key}}pbUI.select.value(pbSelection);pbRefresh()}pbDrag=null}
function mouseWheel(e){if(mouseX>=0&&mouseX<=width&&mouseY>=0&&mouseY<=height){pbZoom(pbCamera.zoom*Math.exp(-e.delta*.001),mouseX,mouseY);return false}}
function keyPressed(){if(/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName))return;if(key==='c'||key==='C')pbCenter();if(key==='s'||key==='S')pbExport()}
function pbExport(){if(pbExporting)return;pbExporting=true;const active=pbPlaying;pbPlaying=false;noLoop();redraw();saveCanvas(pbCanvas,'parabola-cartesiana-parametrica','png');pbPlaying=active;pbLastTime=performance.now();pbExporting=false;if(active)loop()}
