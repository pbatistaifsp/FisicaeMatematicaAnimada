// QUADRADOS NO DISCO DE POINCARÉ — sketch completo, p5.js 1.11.10.
// Base: https://editor.p5js.org/ppbr/sketches/4WHqDs-u3
// Cole em sketch.js. Dependência: apenas p5.js, modo global.

// 1. CONSTANTES E ESTADOS
const DEFAULT={nb:5,extent:2.5,strength:.77,segments:34,rate:1,seed:10,limit:60};
const MAX_SQUARES=6000,DRAW_BATCH=120;
const SQ_PALETTES={Aurora:['#F5B544','#ED7548','#E45167','#A44F9C','#6751B8','#F4DDB3'],'Bauhaus clássica':['#E74034','#EFBD27','#2673B9','#F5EAD1','#33383D']};
let sp={...DEFAULT},layers=[],ui={},root,host,sqCanvas;
let playing=true,lastClock=0,accumulator=0,renderJob=null,sceneDirty=true,selected=null,colorRound=0;
let camera={zoom:1,x:0,y:0},dragState=null,moved=false,projectionRevision=0;
let gridDisk=[],gridPlane=[];

function setup(){
 createElement('style',`
 *{box-sizing:border-box}body{margin:0;background:#101619;color:#edf3f1;font:16px Arial,sans-serif}.explorer{max-width:1456px;margin:auto;padding:28px 28px 48px}.kicker{font-size:12px;letter-spacing:2px;color:#86b9ae;font-weight:bold}h1{font:normal clamp(28px,3.7vw,43px) Georgia,serif;margin:9px 0 12px}.intro{max-width:880px;line-height:1.6;color:#bccdc8;margin:0 0 22px}.stage{border:1px solid #354443;border-radius:9px;overflow:hidden;background:#000}.stage canvas{display:block;touch-action:none}.hint{font-size:12px;color:#abc1b8;line-height:1.5;margin:10px 0 20px}
 .controls{display:grid;grid-template-columns:1fr 1fr 1fr;gap:14px}.card,.results,.lesson{background:#192326;border:1px solid #334446;border-radius:9px;padding:18px}.card h2,.results h2{font-size:12px;letter-spacing:1.4px;text-transform:uppercase;color:#adc5bc;margin:0 0 16px}.param{display:grid;grid-template-columns:1fr 72px;gap:6px 10px;align-items:center;margin:13px 0}.param label{grid-column:1/-1;font-size:14px}.param input[type=range]{width:100%;accent-color:#88bcae}.row{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:11px 0}button{border:1px solid #4b6062;border-radius:5px;background:#243438;color:#f0f5f3;padding:8px 11px;font-size:14px;cursor:pointer}button:hover{background:#344d51}button:disabled{opacity:.45;cursor:default}button.primary{background:#80b9a9;color:#102320;border-color:#80b9a9}input[type=number],select{min-width:0;max-width:100%;border:1px solid #4b6062;border-radius:5px;background:#111b1e;color:#f0f5f3;padding:7px;font:inherit;font-size:14px}select{appearance:none;padding-right:28px;background-image:linear-gradient(45deg,transparent 50%,#8ba89c 50%),linear-gradient(135deg,#8ba89c 50%,transparent 50%);background-position:calc(100% - 13px) 50%,calc(100% - 8px) 50%;background-size:5px 5px,5px 5px;background-repeat:no-repeat}label{font-size:14px}.note{font-size:14px;line-height:1.6;color:#bacbc5}.message{font-size:14px;color:#ffbca2;min-height:20px;padding:8px 0}.layers{margin-top:14px}.results{margin-top:8px}.metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}.metric{border-left:2px solid #6c9189;padding-left:12px}.metric span{font-size:12px;color:#abc0ba;display:block;margin-bottom:6px}.metric strong{font-weight:normal;font-size:20px;font-variant-numeric:tabular-nums}.selection{border-top:1px solid #35484b;margin-top:16px;padding-top:13px;font-size:14px;line-height:1.8}.lesson{margin-top:18px;line-height:1.7}.lesson h2{font:26px Georgia,serif;margin:0 0 10px}.formula{font:20px Georgia,serif;background:#111b1e;padding:15px;border-radius:5px;margin:13px 0}.activities{display:grid;grid-template-columns:1fr 1fr;gap:20px}.activities h3{font-size:16px;margin-bottom:6px}.activities p{font-size:14px;color:#b5c7c3;margin:0}.footer{margin-top:20px;font-size:12px;color:#a7bbb6}.footer a{color:inherit}
 body.light{background:#f1f5f4;color:#253431}.light .card,.light .results,.light .lesson{background:white;border-color:#d2d9d4}.light h2,.light .intro,.light .note,.light .hint,.light .metric span,.light .activities p,.light .footer{color:#586e66}.light .formula{background:#edf4f2}.light .selection{border-color:#d6dfd9}.light input[type=number],.light select{background-color:white;color:#263d34;border-color:#bccbc2}.light .message{color:#a13e22}
 @media(max-width:900px){.controls{grid-template-columns:1fr 1fr}.controls .card:last-child{grid-column:1/-1}.metrics{grid-template-columns:1fr 1fr}}@media(max-width:550px){.explorer{padding:20px 12px}.controls,.activities{grid-template-columns:1fr}.controls .card:last-child{grid-column:auto}.card{padding:14px}}
 `);
 root=createDiv().class('explorer');createDiv('MATEMÁTICA VISUAL · COMPOSIÇÃO EM CAMADAS').class('kicker').parent(root);createElement('h1','Tesselação quadrada').parent(root);
 createP('Quadrados aleatórios, organizados em uma grade no plano, ganham bordas curvas dentro do disco. Acompanhe o acúmulo das camadas e compare as duas representações.').class('intro').parent(root);
 host=createDiv().class('stage').parent(root);const s=canvasSize();sqCanvas=createCanvas(s.w,s.h);sqCanvas.parent(host);pixelDensity(1);colorMode(HSB,360,450,255,255);
 sqCanvas.elt.tabIndex=0;sqCanvas.elt.setAttribute('aria-label','Composição de quadrados no disco. Clique para selecionar; arraste para deslocar.');
 createDiv('Clique para selecionar · arraste para deslocar · roda para ampliar · C centraliza · S salva PNG · os controles não mudam a semente ao clicar').class('hint').parent(root);
 makeInterface();noLoop();clearComposition();lastClock=performance.now();document.addEventListener('visibilitychange',()=>{lastClock=performance.now()});
}

// 2. MODELO MATEMÁTICO E AMOSTRAGEM DOS LADOS
function projectPoint(x,y,strength=sp.strength,cap=ui.cap.checked()){
 const d=Math.hypot(x,y);if(d<1e-6)return {x:0,y:0};let r=Math.tanh(strength*d);if(cap)r=Math.min(.997,r);return {x:x*r/d,y:y*r/d};
}
function squarePoints(cx,cy,side,n=sp.segments){
 const h=side/2,l=cx-h,r=cx+h,t=cy-h,b=cy+h,points=[];
 for(let k=0;k<=n;k++)points.push({x:l+(r-l)*k/n,y:t});
 for(let k=1;k<=n;k++)points.push({x:r,y:t+(b-t)*k/n});
 for(let k=1;k<=n;k++)points.push({x:r+(l-r)*k/n,y:b});
 for(let k=1;k<=n;k++)points.push({x:l,y:b+(t-b)*k/n});
 return points;
}
function nativePath(points){if(typeof Path2D==='undefined')return null;const p=new Path2D();p.moveTo(points[0].x,points[0].y);for(let i=1;i<points.length;i++)p.lineTo(points[i].x,points[i].y);p.closePath();return p}
function buildSquarePaths(f,plane=true){
 f.x=sp.extent*(-1+(f.i+.5)*2/sp.nb);f.y=sp.extent*(-1+(f.j+.5)*2/sp.nb);f.side=(2*sp.extent/sp.nb)*f.ratio;
 const points=squarePoints(f.x,f.y,f.side);if(plane){f.planePoints=points.map(p=>({x:p.x/sp.extent,y:p.y/sp.extent}));f.planePath=nativePath(f.planePoints)}
 f.diskPoints=points.map(p=>projectPoint(p.x,p.y));f.diskPath=nativePath(f.diskPoints);f.center=projectPoint(f.x,f.y);
}
function rebuildPaths(plane=true){for(const layer of layers)for(const f of layer.squares)buildSquarePaths(f,plane);projectionRevision++;buildGrid();requestScene()}

// 3. PALETA ORIGINAL — HSB(360, 450, 255, 255)
function randomBauhausColor(){
 const c1=color(150,10,200),c2=color(10,450,250),c3=color(250,60,20);
 const c=random()<.5?lerpColor(c1,c2,random()):lerpColor(c2,c3,random());
 c.setAlpha(constrain(randomGaussian(200,25),50,255));return c;
}
function sampleStyle(){
 const c=randomBauhausColor();
 const fillColor=color(hue(c),saturation(c),brightness(c),constrain(randomGaussian(80,25),15,140));
 const strokeColor=color(hue(c),saturation(c),brightness(c),constrain(randomGaussian(200,50),100,255));
 return {fill:fillColor.levels.slice(),stroke:strokeColor.levels.slice(),weight:random(1,3)};
}
function rgba(c,gain=1){return 'rgba('+c[0]+','+c[1]+','+c[2]+','+Math.min(1,c[3]*gain/255)+')'}
function refreshStyles(){
 const palette=ui.palette.value(),gain=Number(ui.gain.value());
 for(const layer of layers)for(const f of layer.squares){let fill=f.fill,stroke=f.stroke;
  if(palette!=='Bauhaus da referência'){const colors=SQ_PALETTES[palette],idx=((Math.imul(f.id+1,2654435761)^Math.imul(sp.seed+colorRound,1597334677))>>>0)%colors.length,levels=color(colors[idx]).levels;fill=[...levels.slice(0,3),f.fill[3]];stroke=[...levels.slice(0,3),f.stroke[3]]}
  f.fillStyle=rgba(fill,gain);f.strokeStyle=rgba(stroke,gain);
 }
}
function recolor(){
 colorRound++;for(const layer of layers){randomSeed(sp.seed+layer.index*100003+colorRound*7919);for(const f of layer.squares)Object.assign(f,sampleStyle())}
 refreshStyles();requestScene();
}

// 4. HISTÓRICO — uma nova camada conserva as anteriores
function canAppend(){return layers.length<sp.limit&&(layers.length+1)*sp.nb*sp.nb<=MAX_SQUARES}
function appendLayer(){
 if(!canAppend()){playing=false;ui.play.html('Reproduzir');ui.message.html('Limite de camadas ou de 6.000 quadrados atingido. A composição foi preservada. Limpe e reinicie para continuar.');return false}
 randomSeed(sp.seed+layers.length*100003);const layer={index:layers.length,squares:[]},dim=2*sp.extent/sp.nb;
 for(let j=0;j<sp.nb;j++)for(let i=0;i<sp.nb;i++){
  const epsilon=constrain(Math.abs(randomGaussian(0,.75*dim)),.02*dim,.995*dim);
  const f={id:layer.index*sp.nb*sp.nb+j*sp.nb+i,layer:layer.index,i,j,ratio:epsilon/dim,...sampleStyle()};buildSquarePaths(f);layer.squares.push(f);
 }
 layers.push(layer);refreshStyles();requestScene();return true;
}
function clearComposition(){layers=[];selected=null;colorRound=0;accumulator=0;lastClock=performance.now();ui.message.html('');appendLayer();buildGrid();requestScene()}
function togglePlay(){if(!playing&&!canAppend()){ui.message.html('A composição atingiu o limite. Limpe e reinicie para continuar.');return}playing=!playing;accumulator=0;lastClock=performance.now();ui.play.html(playing?'Pausar':'Reproduzir');requestScene()}
function manualStep(){playing=false;ui.play.html('Reproduzir');accumulator=0;appendLayer();requestScene()}

// 5. CÂMERA — independente dos sorteios e da projeção
function panels(){if(ui.mode.value()==='Comparar'){return width<720?[{x:0,y:0,w:width,h:height/2,type:'Plano'},{x:0,y:height/2,w:width,h:height/2,type:'Disco'}]:[{x:0,y:0,w:width/2,h:height,type:'Plano'},{x:width/2,y:0,w:width/2,h:height,type:'Disco'}]}return [{x:0,y:0,w:width,h:height,type:ui.mode.value()==='Plano'?'Plano':'Disco'}]}
function paneScale(v){return .45*Math.min(v.w,v.h)*camera.zoom}
function screenPoint(v,p){const s=paneScale(v);return {x:v.x+v.w/2+(p.x-camera.x)*s,y:v.y+v.h/2+(p.y-camera.y)*s}}
function localPoint(v,x,y){const s=paneScale(v);return {x:(x-v.x-v.w/2)/s+camera.x,y:(y-v.y-v.h/2)/s+camera.y}}
function activePane(x,y){return panels().find(v=>x>=v.x&&x<=v.x+v.w&&y>=v.y&&y<=v.y+v.h)}
function resetCamera(){camera={zoom:1,x:0,y:0};syncZoom();requestScene()}
function zoomCamera(z,x,y){const v=x===undefined?panels().slice(-1)[0]:activePane(x,y);if(!v)return;if(x===undefined){x=v.x+v.w/2;y=v.y+v.h/2}const before=localPoint(v,x,y);camera.zoom=Math.max(.35,Math.min(8,z));const after=localPoint(v,x,y);camera.x+=before.x-after.x;camera.y+=before.y-after.y;syncZoom();requestScene()}
function syncZoom(){ui.zoom.value(camera.zoom);ui.zoomValue.html(camera.zoom.toFixed(2)+'×')}

// 6. GRADE AUXILIAR — cache independente das camadas
function buildGrid(){gridDisk=[];gridPlane=[];for(let k=0;k<=sp.nb;k++)for(const vertical of [true,false]){const p=[],d=[];for(let q=0;q<=100;q++){const fixed=-sp.extent+k*2*sp.extent/sp.nb,vary=-sp.extent+q*2*sp.extent/100,x=vertical?fixed:vary,y=vertical?vary:fixed;p.push({x:x/sp.extent,y:y/sp.extent});d.push(projectPoint(x,y))}gridPlane.push(p);gridDisk.push(d)}}

// 7. ANIMAÇÃO PELO TEMPO DECORRIDO E DESENHO EM LOTES
function requestScene(){sceneDirty=true;renderJob=null;if(ui.export)ui.export.attribute('disabled','');loop()}
function draw(){
 if(!ui.mode)return;const now=performance.now();if(playing&&!document.hidden)accumulator+=(now-lastClock)*sp.rate/1000;lastClock=now;
 if(!renderJob&&playing&&accumulator>=1){let count=Math.min(3,Math.floor(accumulator));while(count-->0){accumulator--;if(!appendLayer())break}}
 if(!renderJob&&!sceneDirty)return;
 if(!renderJob){startRender();sceneDirty=false;}
 const end=Math.min(renderJob.items.length,renderJob.index+DRAW_BATCH);
 for(const v of renderJob.panes)inPane(v,()=>{for(let i=renderJob.index;i<end;i++)drawSquare(v,renderJob.items[i])});renderJob.index=end;
 if(end<renderJob.items.length){ui.status.html('Desenhando '+end+' de '+renderJob.items.length+' quadrados…');return}
 for(const v of renderJob.panes)finishPane(v);renderJob=null;ui.export.removeAttribute('disabled');updatePanel();if(!playing)noLoop();
}
function inPane(v,fn){const c=drawingContext;c.save();c.beginPath();c.rect(v.x,v.y,v.w,v.h);c.clip();if(v.type==='Disco'){const p=screenPoint(v,{x:0,y:0});c.beginPath();c.arc(p.x,p.y,paneScale(v),0,2*Math.PI);c.clip()}fn();c.restore()}
function trace(points,v,close=false){const c=drawingContext;c.beginPath();for(let i=0;i<points.length;i++){const p=screenPoint(v,points[i]);if(i)c.lineTo(p.x,p.y);else c.moveTo(p.x,p.y)}if(close)c.closePath()}
function startRender(){
 const c=drawingContext,dark=ui.theme.value()==='Fundo Preto';c.fillStyle=dark?'#000':'#f8faf9';c.fillRect(0,0,width,height);
 const items=(ui.latest.checked()?layers.slice(-1):layers).flatMap(l=>l.squares);renderJob={items,index:0,panes:panels(),dark};ui.export.attribute('disabled','');
 for(const v of renderJob.panes)inPane(v,()=>{
  if(v.type==='Disco'){c.fillStyle=dark?'rgb(8,8,8)':'#edf1ef';c.fillRect(v.x,v.y,v.w,v.h)}
  if(ui.grid.checked()){c.strokeStyle=dark?'#34433c':'#b9cac0';c.lineWidth=.7;for(const p of (v.type==='Disco'?gridDisk:gridPlane)){trace(p,v);c.stroke()}}
 });
}
function drawSquare(v,f){const c=drawingContext,center=screenPoint(v,{x:0,y:0}),scale=paneScale(v);c.save();c.translate(center.x,center.y);c.scale(scale,scale);c.fillStyle=f.fillStyle;c.strokeStyle=f.strokeStyle;c.lineWidth=f.weight*Number(ui.weight.value())/scale;const path=v.type==='Disco'?f.diskPath:f.planePath;c.fill(path);if(ui.outline.checked())c.stroke(path);c.restore()}
function finishPane(v){const c=drawingContext,dark=ui.theme.value()==='Fundo Preto';inPane(v,()=>{
  if(selected){const p=v.type==='Disco'?selected.diskPoints:selected.planePoints;trace(p,v,true);c.strokeStyle='#fff075';c.lineWidth=3;c.stroke()}
 });
 const o=screenPoint(v,{x:0,y:0});if(ui.boundary.checked()){c.beginPath();if(v.type==='Disco')c.arc(o.x,o.y,paneScale(v),0,2*Math.PI);else {const a=screenPoint(v,{x:-1,y:-1}),b=screenPoint(v,{x:1,y:1});c.rect(a.x,a.y,b.x-a.x,b.y-a.y)}c.strokeStyle=dark?'#cfcfcf':'#414b46';c.lineWidth=1.5;c.stroke()}
 c.font='12px Arial';c.textAlign='left';c.textBaseline='top';c.fillStyle=dark?'#c9d9d2':'#34463e';c.fillText(v.type==='Disco'?'DISCO · r = tanh(κd)':'PLANO · grade de '+sp.nb+' × '+sp.nb,v.x+15,v.y+14);
 if(renderJob.panes.length===2){c.beginPath();if(width<720){c.moveTo(0,height/2);c.lineTo(width,height/2)}else{c.moveTo(width/2,0);c.lineTo(width/2,height)}c.strokeStyle=dark?'#34433c':'#bacac0';c.lineWidth=1;c.stroke()}
}

// 8. SELEÇÃO — a última peça desenhada tem prioridade
function insidePolygon(p,points){let inside=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const a=points[i],b=points[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside}return inside}
function pickSquare(x,y){const v=activePane(x,y);if(!v)return null;const p=localPoint(v,x,y);if(v.type==='Disco'&&Math.hypot(p.x,p.y)>1)return null;const list=ui.latest.checked()?layers.slice(-1):layers;for(let a=list.length-1;a>=0;a--)for(let b=list[a].squares.length-1;b>=0;b--){const f=list[a].squares[b];if(v.type==='Plano'){if(Math.abs(p.x*sp.extent-f.x)<=f.side/2&&Math.abs(p.y*sp.extent-f.y)<=f.side/2)return f}else if(insidePolygon(p,f.diskPoints))return f}return null}

// 9. INTERFACE — controles abaixo do canvas
function card(parent,title){const d=createDiv().class('card').parent(parent);createElement('h2',title).parent(d);return d}
function btn(parent,label,action,primary=false){const b=createButton(label).parent(parent).mousePressed(action);if(primary)b.class('primary');return b}
function param(parent,key,label,min,max,step,action){const d=createDiv().class('param').parent(parent);createElement('label',label).parent(d);const slider=createSlider(min,max,sp[key],step).parent(d);slider.attribute('aria-label',label);const input=createInput(String(sp[key]),'number').parent(d);for(const [k,v] of Object.entries({min,max,step}))input.attribute(k,v);input.attribute('aria-label',label+' — valor');ui[key]={slider,input};function commit(value,typing=false){const n=Number(value);if(value===''||!Number.isFinite(n)||n<min||n>max){ui.message.html(label+': informe um valor entre '+min+' e '+max+'.');input.attribute('aria-invalid','true');return}const old=sp[key];sp[key]=min+Math.round((n-min)/step)*step;sp[key]=Math.max(min,Math.min(max,sp[key]));slider.value(sp[key]);if(!typing)input.value(Number(sp[key].toFixed(4)));input.removeAttribute('aria-invalid');ui.message.html('');if(sp[key]!==old)action()}
 slider.input(()=>commit(slider.value()));input.input(()=>{const v=input.value();if(v!==''&&Number.isFinite(Number(v))&&Number(v)>=min&&Number(v)<=max)commit(v,true)});input.changed(()=>commit(input.value()));input.elt.addEventListener('blur',()=>commit(input.value()));}
function check(parent,key,label,value,action=requestScene){ui[key]=createCheckbox(' '+label,value).parent(parent);ui[key].changed(action)}
function makeInterface(){
 const tools=createDiv().class('controls').parent(root),a=card(tools,'Modelo matemático');param(a,'nb','Células por direção',1,16,1,clearComposition);param(a,'extent','Extensão do plano',.5,5,.1,()=>rebuildPaths(true));param(a,'strength','Compressão κ',.15,2,.01,()=>rebuildPaths(false));param(a,'segments','Segmentos por lado',8,64,1,()=>rebuildPaths(true));
 const b=card(tools,'Camadas e reprodução'),actions=createDiv().class('row').parent(b);ui.play=btn(actions,'Pausar',togglePlay,true);btn(actions,'Nova camada',manualStep);btn(actions,'Limpar e reiniciar',clearComposition);param(b,'rate','Camadas por segundo',.25,3,.25,()=>{accumulator=0;lastClock=performance.now()});param(b,'seed','Semente',0,1000000,1,clearComposition);param(b,'limit','Limite de camadas',1,80,1,()=>{if(!canAppend()){playing=false;ui.play.html('Reproduzir')}requestScene()});
 const c=card(tools,'Aparência e câmera');let row=createDiv().class('row').parent(c);ui.mode=createSelect().parent(row);for(const v of ['Disco','Plano','Comparar'])ui.mode.option(v);ui.mode.attribute('aria-label','Modo de visualização');ui.mode.changed(requestScene);ui.theme=createSelect().parent(row);for(const v of ['Fundo Preto','Fundo Claro'])ui.theme.option(v);ui.theme.attribute('aria-label','Fundo');ui.theme.changed(()=>{document.body.classList.toggle('light',ui.theme.value()==='Fundo Claro');requestScene()});
 row=createDiv().class('row').parent(c);ui.palette=createSelect().parent(row);for(const v of ['Bauhaus da referência','Aurora','Bauhaus clássica'])ui.palette.option(v);ui.palette.attribute('aria-label','Paleta');ui.palette.changed(()=>{refreshStyles();requestScene()});btn(row,'Novas cores',recolor);
 row=createDiv().class('row').parent(c);createSpan('Intensidade').parent(row);ui.gain=createSlider(.5,3,1,.1).parent(row);ui.gain.style('width','110px');ui.gain.attribute('aria-label','Intensidade das cores');ui.gain.input(()=>{refreshStyles();requestScene()});
 row=createDiv().class('row').parent(c);createSpan('Traço').parent(row);ui.weight=createSlider(.3,3,1,.1).parent(row);ui.weight.style('width','110px');ui.weight.attribute('aria-label','Espessura do contorno');ui.weight.input(requestScene);
 row=createDiv().class('row').parent(c);btn(row,'−',()=>zoomCamera(camera.zoom/1.25));ui.zoom=createSlider(.35,8,1,.01).parent(row);ui.zoom.style('width','110px');ui.zoom.attribute('aria-label','Zoom');ui.zoom.input(()=>zoomCamera(Number(ui.zoom.value())));btn(row,'+',()=>zoomCamera(camera.zoom*1.25));ui.zoomValue=createSpan('1×').parent(row);
 row=createDiv().class('row').parent(c);btn(row,'Centralizar',resetCamera);ui.export=btn(row,'Salvar PNG',exportPNG);btn(row,'Restaurar',restoreAll);
 const layerCard=createDiv().class('card layers').parent(root),lr=createDiv().class('row').parent(layerCard);check(lr,'outline','Contornos',true);check(lr,'boundary','Fronteira',true);check(lr,'grid','Grade auxiliar',false);check(lr,'latest','Apenas última camada',false,()=>{selected=null;requestScene()});check(lr,'cap','Limite radial original: 0,997',true,()=>rebuildPaths(false));
 ui.message=createDiv().class('message').parent(root);ui.message.attribute('role','status');const results=createDiv().class('results').parent(root);createElement('h2','Composição e seleção').parent(results);ui.status=createP('Preparando…').class('note').parent(results);ui.status.attribute('role','status');ui.metrics=createDiv().class('metrics').parent(results);ui.selection=createDiv().class('selection').parent(results);
 const lesson=createDiv().class('lesson').parent(root);createElement('h2','Do quadrado à borda curva').parent(lesson);createP('O plano auxiliar contém uma grade n × n em [−L, L]². Cada quadrado é centrado em uma célula e recebe um lado aleatório limitado entre 2% e 99,5% da dimensão dessa célula. Uma nova camada repete o processo e é desenhada sobre as anteriores, com transparência.').parent(lesson);
 createDiv('Δ = 2L/n &nbsp; · &nbsp; ε = limitar(|N(0; 0,75Δ)|; 0,02Δ; 0,995Δ)').class('formula').parent(lesson);
 createP('A expressão N(0; 0,75Δ) indica uma distribuição normal de média zero e desvio-padrão 0,75Δ. As bordas são amostradas ponto a ponto: com 34 segmentos por lado, cada contorno usa 137 pontos, contando a repetição que fecha o percurso.').class('note').parent(lesson);
 createDiv('r = tanh(κd) &nbsp; · &nbsp; ρ = 2κd &nbsp; · &nbsp; r = tanh(ρ/2)').class('formula').parent(lesson);
 createP('d é a distância à origem no plano auxiliar. Na configuração original, o raio projetado é limitado a 0,997. Essa saturação é um recurso visual: pontos distintos suficientemente distantes podem ter o mesmo raio na imagem. Desmarque a opção para investigar a transformação radial sem esse limite adicional.').parent(lesson);
 createP('Esta composição é uma projeção radial de quadrados euclidianos, não uma tesselação hiperbólica regular. As bordas não são, em geral, geodésicas. Dentro de cada camada há espaçamento entre quadrados; entre camadas, ocorre sobreposição. A câmera altera apenas a visualização. As coordenadas verticais seguem o código de referência, com y crescendo para baixo.').class('note').parent(lesson);
 createP('A animação começa a 1 camada por segundo, como na referência. A semente acrescenta reprodutibilidade: cada camada recebe um fluxo de sorteio próprio. Alterar n ou a semente reinicia a composição; extensão, compressão e amostragem reaplicam a geometria às camadas existentes. O acúmulo pausa no limite escolhido ou em 6.000 quadrados, preservando o histórico.').class('note').parent(lesson);
 const activities=createDiv().class('activities').parent(lesson);for(const [title,body] of [
 ['Acúmulo e transparência','Pause e use Nova camada. Observe quadrados de tamanhos diferentes na mesma célula e compare a composição acumulada com Apenas última camada.'],
 ['Compressão radial','No modo Comparar, pause e varie κ. Selecione um quadrado e acompanhe seu centro projetado, conservando as medidas no plano.'],
 ['O limite em 0,997','Aumente a extensão e a compressão. Compare o contorno com o limite radial marcado e desmarcado; investigue quando tanh(κd) ultrapassa 0,997.'],
 ['Escala da grade','Pause, mude n e gere algumas camadas. Investigue Δ = 2L/n e a faixa de tamanhos possíveis. Diferencie essa mudança do zoom da câmera.']
 ]){const d=createDiv().parent(activities);createElement('h3',title).parent(d);createP(body).parent(d)}
 createDiv('Base: <a href="https://editor.p5js.org/ppbr/sketches/4WHqDs-u3" target="_blank" rel="noopener">código original em p5.js</a> · <a href="sketch.js" download="Quadrados_Disco_Poincare.js">Baixar sketch completo</a>').class('footer').parent(root);
}
function fmt(n){return n.toLocaleString('pt-BR',{maximumFractionDigits:5})}
function updatePanel(){
 ui.status.html((playing?'Reproduzindo':'Pausado')+' · '+fmt(sp.rate)+' camada(s)/s · '+(canAppend()?'pronto para continuar':'limite atingido')+'.');const metrics=[['Camadas',layers.length],['Quadrados acumulados',layers.length*sp.nb*sp.nb],['Células por camada',sp.nb*sp.nb],['Dimensão da célula',fmt(2*sp.extent/sp.nb)+' u']];ui.metrics.html(metrics.map(([k,v])=>'<div class="metric"><span>'+k+'</span><strong>'+v+'</strong></div>').join(''));
 if(!selected){ui.selection.html('Clique em um quadrado para inspecionar a peça superior sob o ponto selecionado.');return}const f=selected,d=Math.hypot(f.x,f.y),raw=Math.tanh(sp.strength*d);ui.selection.html('<b>Quadrado '+(f.id+1)+'</b> · camada '+(f.layer+1)+' · célula ('+f.i+'; '+f.j+')<br>Centro no plano: ('+fmt(f.x)+'; '+fmt(f.y)+') u · lado ε = '+fmt(f.side)+' u · área no plano = '+fmt(f.side*f.side)+' u²<br>Centro projetado: ('+fmt(f.center.x)+'; '+fmt(f.center.y)+') · r = '+fmt(Math.hypot(f.center.x,f.center.y))+' · ρ = '+fmt(2*sp.strength*d)+(ui.cap.checked()&&raw>.997?' · centro na faixa de saturação radial.':'.'));
}
function exportPNG(){if(!renderJob)saveCanvas(sqCanvas,'quadrados-poincare','png')}
function restoreAll(){sp={...DEFAULT};for(const k of Object.keys(DEFAULT)){ui[k].slider.value(sp[k]);ui[k].input.value(sp[k]);ui[k].input.removeAttribute('aria-invalid')}ui.mode.selected('Disco');ui.theme.selected('Fundo Preto');ui.palette.selected('Bauhaus da referência');ui.gain.value(1);ui.weight.value(1);for(const [k,v] of Object.entries({outline:true,boundary:true,grid:false,latest:false,cap:true}))ui[k].checked(v);document.body.classList.remove('light');camera={zoom:1,x:0,y:0};syncZoom();playing=true;ui.play.html('Pausar');clearComposition()}

// 10. EVENTOS E REDIMENSIONAMENTO
function canvasSize(){return {w:Math.max(240,Math.min(1400,windowWidth-56)),h:Math.max(420,Math.min(760,Math.round(windowHeight*.72)))}}
function windowResized(){const s=canvasSize();resizeCanvas(s.w,s.h,true);requestScene()}
function mousePressed(e){if(e&&e.target!==sqCanvas.elt)return;const v=activePane(mouseX,mouseY);if(!v)return;sqCanvas.elt.focus({preventScroll:true});dragState={x:mouseX,y:mouseY,cx:camera.x,cy:camera.y,s:paneScale(v)};moved=false}
function mouseDragged(){if(!dragState)return;const dx=mouseX-dragState.x,dy=mouseY-dragState.y;if(Math.hypot(dx,dy)>3)moved=true;camera.x=dragState.cx-dx/dragState.s;camera.y=dragState.cy-dy/dragState.s;requestScene();return false}
function mouseReleased(){if(!dragState)return;if(!moved){selected=pickSquare(mouseX,mouseY);requestScene()}dragState=null}
function mouseWheel(e){if(e.target!==sqCanvas.elt)return;zoomCamera(camera.zoom*Math.exp(-e.deltaY*.001),mouseX,mouseY);return false}
function keyPressed(){const el=document.activeElement;if(el&&['INPUT','SELECT','TEXTAREA','BUTTON'].includes(el.tagName))return;if(key==='s'||key==='S'){exportPNG();return false}if(el!==sqCanvas.elt)return;const d=40/paneScale(panels()[0]);if(keyCode===LEFT_ARROW)camera.x-=d;else if(keyCode===RIGHT_ARROW)camera.x+=d;else if(keyCode===UP_ARROW)camera.y-=d;else if(keyCode===DOWN_ARROW)camera.y+=d;else if(key==='c'||key==='C')resetCamera();else return;requestScene();return false}
