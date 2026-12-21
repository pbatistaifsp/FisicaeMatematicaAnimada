const TRI_STYLE="\n *{box-sizing:border-box}body{margin:0;font-family:Arial,sans-serif;background:#101619;color:#edf3f1}.explorer{max-width:1456px;margin:auto;padding:28px 28px 48px}\n .kicker{font-size:12px;letter-spacing:2px;color:#78b8ab;font-weight:bold}h1{font:normal clamp(27px,3.7vw,43px) Georgia,serif;margin:8px 0 12px}.intro{max-width:860px;line-height:1.6;color:#b6c6c3;font-size:16px;margin-bottom:20px}\n .canvas-host{border:1px solid #354443;border-radius:9px;overflow:hidden;background:#0c0c0c}.canvas-host canvas{display:block;touch-action:none}.hint{font-size:12px;color:#a5b9b5;line-height:1.5;margin:10px 0 20px}\n .controls{display:grid;grid-template-columns:1.05fr 1fr 1fr;gap:14px}.card,.results,.lesson{background:#192326;border:1px solid #334446;border-radius:9px;padding:18px}.card h2,.results h2{font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#9bb5ae;margin:0 0 16px}.param{display:grid;grid-template-columns:1fr 68px;gap:6px 10px;align-items:center;margin:13px 0}.param label{grid-column:1/-1;font-size:14px}.param input[type=range]{width:100%;accent-color:#80bdb0}.row{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:11px 0}\n input[type=number],select{min-width:0;max-width:100%;border:1px solid #4b6062;border-radius:5px;background:#111b1e;color:#f0f5f3;padding:7px;font:inherit;font-size:14px}button{border:1px solid #4b6062;border-radius:5px;background:#243438;color:#f0f5f3;padding:8px 11px;font-size:14px;cursor:pointer}button:hover{background:#344d51}button.primary{background:#78b5a6;color:#102320;border-color:#78b5a6}label{font-size:14px}.note{font-size:14px;line-height:1.6;color:#aec0bd}.message{font-size:14px;color:#ffbca2;min-height:20px;padding:8px 0}\n .layers{margin-top:14px}.results{margin-top:8px}.metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}.metric{border-left:2px solid #6c9189;padding-left:12px}.metric span{font-size:12px;color:#abc0ba;display:block;margin-bottom:6px}.metric strong{font-weight:normal;font-size:20px;font-variant-numeric:tabular-nums}.selection{border-top:1px solid #35484b;margin-top:16px;padding-top:13px;font-size:14px;line-height:1.8}.lesson{margin-top:18px;line-height:1.7}.lesson h2{font:26px Georgia,serif;margin:0 0 10px}.formula{font:20px Georgia,serif;background:#111b1e;padding:15px;border-radius:5px;margin:13px 0}.activities{display:grid;grid-template-columns:1fr 1fr;gap:20px}.activities h3{font-size:16px;margin-bottom:6px}.activities p{font-size:14px;color:#b5c7c3;margin:0}.footer{margin-top:20px;font-size:12px;color:#a7bbb6}.footer a{color:inherit}\n body.light{background:#f4f2eb;color:#253431}.light .card,.light .results,.light .lesson{background:white;border-color:#d2d9d4}.light h2,.light .intro,.light .note,.light .hint,.light .metric span,.light .activities p,.light .footer{color:#586e66}.light .formula{background:#f0f4ef}.light .selection{border-color:#d6dfd9}.light input[type=number],.light select{background:white;color:#263d34;border-color:#bccbc2}.light .message{color:#a13e22}\n @media(max-width:900px){.controls{grid-template-columns:1fr 1fr}.controls .card:last-child{grid-column:1/-1}.metrics{grid-template-columns:1fr 1fr}}\n @media(max-width:550px){.explorer{padding:20px 12px}.controls,.activities{grid-template-columns:1fr}.controls .card:last-child{grid-column:auto}.card{padding:14px}}\n ";
// TRIÂNGULOS NO DISCO DE POINCARÉ — sketch completo em p5.js.
// Base: https://editor.p5js.org/ppbr/sketches/-c8dWUKBH
// Cole integralmente em sketch.js. Dependência: apenas p5.js 1.11.10.
// O plano auxiliar usa um raio de referência fixo de 342 unidades,
// correspondente ao canvas 1200 × 760 do código original.
// Assim, redimensionar a janela não altera a malha ou suas cores.

// 1. CONSTANTES, PARÂMETROS E ESTADOS
const REF_R=342,STEPS=16,PLANE_EXTENT=2.5;
const INITIAL={tile:85,amp:0,curv:0,rotation:0,lambda:1.2,seed:10,noiseScale:.02};
let pc={...INITIAL},ui={},page,host,artCanvas;
let cells=[],edges=new Map(),paint=[],weights=[],stats={},selectedId=-1;
let viewCamera={zoom:1,x:0,y:0},dragState=null,moved=false,colorRound=0;
let latticeRevision=0,shapeRevision=0,projectionRevision=0;
let geometryJob=null,renderWork=null;
const BUILD_BATCH=70,PROJECT_BATCH=120,DRAW_BATCH=60;
const TRIPALETTES={Aurora:['#F5B544','#ED7548','#E45167','#A44F9C','#6751B8','#F4DDB3'],Clássica:['#e74034','#efbd27','#2673b9','#f5ead1','#33383d']};

function setup(){
 createElement('style',TRI_STYLE+`
.explorer select{appearance:none;padding-right:28px;background-image:linear-gradient(45deg,transparent 50%,#8ba89c 50%),linear-gradient(135deg,#8ba89c 50%,transparent 50%);background-position:calc(100% - 13px) 50%,calc(100% - 8px) 50%;background-size:5px 5px,5px 5px;background-repeat:no-repeat}
`);
 page=createDiv().class('explorer');createDiv('MATEMÁTICA VISUAL · BORDAS COMPARTILHADAS').class('kicker').parent(page);
 createElement('h1','Tesselação triangular').parent(page);
 createP('Uma malha triangular de inspiração Escher, com contornos que se encaixam entre peças vizinhas. Explore a deformação dos lados e sua transformação no disco.').class('intro').parent(page);
 host=createDiv().class('canvas-host').parent(page);const s=canvasDimensions();artCanvas=createCanvas(s.w,s.h);artCanvas.parent(host);pixelDensity(1);colorMode(HSB,360,100,100,255);strokeJoin(ROUND);
 artCanvas.elt.tabIndex=0;artCanvas.elt.setAttribute('aria-label','Malha triangular projetada no disco. Clique para selecionar uma peça; arraste para deslocar.');
 createDiv('Clique em uma peça para inspecionar · arraste para deslocar · roda para ampliar · C centraliza · compare a malha no plano com sua imagem no disco').class('hint').parent(page);
 makeInterface();noLoop();buildLattice();
}

// 2. MODELO GEOMÉTRICO — rede triangular original
function buildLattice(){
 cells=[];selectedId=-1;const a=pc.tile,h=Math.sqrt(3)*a/2,limit=PLANE_EXTENT*REF_R;
 const rows=Math.ceil(limit/h)+2;
 function point(i,j){return {x:a*(i+j/2),y:h*j}}
 function add(corners,i,j,kind){const cx=(corners[0].x+corners[1].x+corners[2].x)/3,cy=(corners[0].y+corners[1].y+corners[2].y)/3;if(Math.hypot(cx,cy)>limit)return;
  cells.push({id:cells.length,col:i,row:j,kind,cx,cy,corners,refs:[],plane:[],disk:[],rotated:[]});}
 for(let j=-rows;j<=rows;j++){
  const left=Math.floor(-limit/a-j/2)-2,right=Math.ceil(limit/a-j/2)+2;
  for(let i=left;i<=right;i++){
   const A=point(i,j),B=point(i+1,j),C=point(i,j+1),D=point(i+1,j+1);
   add([A,B,C],i,j,'A');add([B,D,C],i,j,'B');
  }
 }
 latticeRevision++;buildContours();
}
function comparePoints(a,b){return Math.abs(a.x-b.x)>.0001?a.x-b.x:a.y-b.y}
function edgeKey(a,b){const q=p=>Math.round(p.x*1e6)+','+Math.round(p.y*1e6);return q(a)+'|'+q(b)}

// 3. CACHE DE LADOS — cada lado comum é calculado uma única vez
function buildContours(){
 edges=new Map();geometryJob={stage:'contours',index:0,maxRadius:0};renderWork=null;
 for(const f of cells){f.refs=[];f.plane=[];f.disk=[];f.rotated=[];}
 setBusy('Preparando bordas compartilhadas…');loop();
}

// 4. ROTAÇÃO E PROJEÇÃO RADIAL — coordenadas normalizadas
function rotatePoint(p){const c=Math.cos(pc.rotation),s=Math.sin(pc.rotation);return {x:(p.x*c-p.y*s)/REF_R,y:(p.x*s+p.y*c)/REF_R}}
function projectPoint(p){const q=rotatePoint(p),d=Math.hypot(q.x,q.y);if(d<1e-12)return {x:0,y:0};const k=Math.tanh(pc.lambda*d)/d;return {x:q.x*k,y:q.y*k}}
function inversePoint(x,y){const r=Math.hypot(x,y);if(r>=1)return null;if(r<1e-12)return {x:0,y:0};const k=REF_R*Math.atanh(r)/(pc.lambda*r),c=Math.cos(pc.rotation),s=Math.sin(pc.rotation);return {x:k*(c*x+s*y),y:k*(-s*x+c*y)}}
function projectContours(){
 if(geometryJob&&geometryJob.stage==='contours'){requestScene();return}
 geometryJob={stage:'projection',index:0,maxRadius:0};renderWork=null;setBusy('Projetando as peças…');loop();
}

// 5. CORES — ruído HSB e sequência aleatória da referência
function originalBauhaus(x,y){
 const n=noise(x*pc.noiseScale,y*pc.noiseScale,100),c1=color(150,10,100),c2=color(10,100,100);let c;
 if(n<.45)c=lerpColor(c1,c2,n/.5);else c=lerpColor(c2,color(250,60,20),(n-.5)/.5);
 c.setAlpha(constrain(randomGaussian(65,18),25,125));return c;
}
function buildPaint(){
 if(geometryJob)return;
 randomSeed(pc.seed+colorRound*100003);noiseSeed(pc.seed+colorRound*100003);paint=[];weights=[];
 const palette=ui.palette?ui.palette.value():'Bauhaus da referência',gain=ui.gain?Number(ui.gain.value()):1;
 for(const f of cells){const c=originalBauhaus(f.centerDisk.x*REF_R,f.centerDisk.y*REF_R);weights.push(random(.3,.9));
  let rgba=c.levels.slice();if(palette!=='Bauhaus da referência'){const list=palette==='Aurora'?TRIPALETTES.Aurora:TRIPALETTES.Clássica,idx=((Math.imul(f.id+1,2654435761)^Math.imul(pc.seed+colorRound,1597334677))>>>0)%list.length;const a=rgba[3];rgba=color(list[idx]).levels.slice();rgba[3]=a}
  rgba[3]=Math.min(255,rgba[3]*gain);paint.push(rgba);
 }
}

// 6. CÂMERA — independente do modelo e do cache
function panels(){if(ui.mode.value()==='Comparar'){return width<720?[{x:0,y:0,w:width,h:height/2,type:'Plano'},{x:0,y:height/2,w:width,h:height/2,type:'Disco'}]:[{x:0,y:0,w:width/2,h:height,type:'Plano'},{x:width/2,y:0,w:width/2,h:height,type:'Disco'}]}return [{x:0,y:0,w:width,h:height,type:ui.mode.value()==='Plano'?'Plano':'Disco'}]}
function paneScale(v){return .45*Math.min(v.w,v.h)*viewCamera.zoom}
function screenPoint(v,p){const s=paneScale(v);return {x:v.x+v.w/2+(p.x-viewCamera.x)*s,y:v.y+v.h/2+(p.y-viewCamera.y)*s}}
function localPoint(v,x,y){const s=paneScale(v);return {x:(x-v.x-v.w/2)/s+viewCamera.x,y:(y-v.y-v.h/2)/s+viewCamera.y}}
function activePane(x,y){return panels().find(v=>x>=v.x&&x<=v.x+v.w&&y>=v.y&&y<=v.y+v.h)}
function resetCamera(){viewCamera={zoom:1,x:0,y:0};syncZoom();requestScene()}
function zoomCamera(z,x,y){const v=x===undefined?panels().slice(-1)[0]:activePane(x,y);if(!v)return;if(x===undefined){x=v.x+v.w/2;y=v.y+v.h/2}const before=localPoint(v,x,y);viewCamera.zoom=Math.max(.35,Math.min(8,z));const after=localPoint(v,x,y);viewCamera.x+=before.x-after.x;viewCamera.y+=before.y-after.y;syncZoom();requestScene()}
function syncZoom(){ui.zoom.value(viewCamera.zoom);ui.zoomValue.html(viewCamera.zoom.toFixed(2)+'×')}
function requestScene(){renderWork=null;loop()}

// 7. DESENHO SOB DEMANDA — noLoop / redraw
function draw(){
 if(!ui.mode)return;
 colorMode(HSB,360,100,100,255);
 if(geometryJob){processGeometry();return}
 colorMode(RGB,255,255,255,255);
 if(!renderWork)startRender();
 const end=Math.min(cells.length,renderWork.index+DRAW_BATCH);
 for(const v of renderWork.panels){clipPane(v,()=>{for(let i=renderWork.index;i<end;i++)drawCell(v,cells[i],renderWork.dark)})}
 renderWork.index=end;
 ui.status.html('Desenhando '+end+' de '+cells.length+' triângulos…');
 if(end>=cells.length){for(const v of renderWork.panels)finishPane(v,renderWork.dark);renderWork=null;ui.export.removeAttribute('disabled');ui.status.html('Pronto · '+cells.length+' triângulos · clique em uma peça para inspecionar.');colorMode(HSB,360,100,100,255);updatePanel();noLoop()}
 else colorMode(HSB,360,100,100,255);
}


// 8. SELEÇÃO — inversão radial e teste no contorno original
function insidePolygon(p,points){let inside=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const a=points[i],b=points[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside}return inside}
function pick(x,y){const v=activePane(x,y);if(!v)return -1;const q=localPoint(v,x,y);let p;if(v.type==='Disco')p=inversePoint(q.x,q.y);else {const c=Math.cos(pc.rotation),s=Math.sin(pc.rotation);p={x:3*REF_R*(c*q.x+s*q.y),y:3*REF_R*(-s*q.x+c*q.y)}}if(!p)return -1;
 for(let i=cells.length-1;i>=0;i--){const f=cells[i];if(Math.hypot(p.x-f.cx,p.y-f.cy)>pc.tile*1.9)continue;if(insidePolygon(p,f.plane))return i}return -1;}

// 9. INTERFACE E INFORMAÇÕES DIDÁTICAS
function card(parent,title){const c=createDiv().class('card').parent(parent);createElement('h2',title).parent(c);return c}
function buttonAt(parent,label,fn){return createButton(label).parent(parent).mousePressed(fn)}
function param(parent,key,label,min,max,step,action){const row=createDiv().class('param').parent(parent);createElement('label',label).parent(row);const slider=createSlider(min,max,pc[key],step).parent(row);slider.attribute('aria-label',label);const input=createInput(String(pc[key]),'number').parent(row);for(const [k,v] of Object.entries({min,max,step}))input.attribute(k,v);input.attribute('aria-label',label+' — valor');ui[key]={slider,input};
 function commit(value,typing=false){const n=Number(value);if(value===''||!Number.isFinite(n)||n<min||n>max){ui.message.html(label+': informe um valor entre '+min.toFixed(3)+' e '+max.toFixed(3)+'.');input.attribute('aria-invalid','true');return}const prev=pc[key];pc[key]=Math.max(min,Math.min(max,min+Math.round((n-min)/step)*step));slider.value(pc[key]);if(!typing)input.value(Number(pc[key].toFixed(6)));input.removeAttribute('aria-invalid');ui.message.html('');if(pc[key]!==prev)action()}
 slider.input(()=>commit(slider.value()));input.input(()=>{const v=input.value();if(v!==''&&Number.isFinite(Number(v))&&Number(v)>=min&&Number(v)<=max)commit(v,true)});input.changed(()=>commit(input.value()));input.elt.addEventListener('blur',()=>commit(input.value()));}
function check(parent,key,label,value){ui[key]=createCheckbox(' '+label,value).parent(parent);ui[key].changed(requestScene)}
function makeInterface(){
 const tools=createDiv().class('controls').parent(page);const a=card(tools,'Malha e encaixes');param(a,'tile','Lado do triângulo (u)',30,110,5,buildLattice);param(a,'amp','Amplitude relativa',-.12,.12,.005,buildContours);param(a,'curv','Assimetria do contorno',-.75,.75,.05,buildContours);createDiv('Lados compartilhados usam a mesma curva, percorrida em sentidos opostos. 16 amostras por lado.').class('note').parent(a);
 const b=card(tools,'Projeção e composição');param(b,'rotation','Rotação da malha (rad)',0,Math.PI*2,Math.PI/36,projectContours);param(b,'lambda','Convergência λ',.45,2.5,.05,projectContours);param(b,'seed','Semente das cores',0,1000000,1,()=>{colorRound=0;buildPaint();requestScene()});const modes=createDiv().class('row').parent(b);ui.mode=createSelect().parent(modes);for(const s of ['Disco','Plano','Comparar'])ui.mode.option(s);ui.mode.attribute('aria-label','Modo de visualização');ui.mode.changed(requestScene);buttonAt(modes,'Novas cores',()=>{colorRound++;buildPaint();requestScene()});
 const c=card(tools,'Aparência e câmera');let row=createDiv().class('row').parent(c);ui.theme=createSelect().parent(row);for(const s of ['Fundo Preto','Fundo Claro'])ui.theme.option(s);ui.theme.attribute('aria-label','Fundo');ui.theme.changed(()=>{document.body.classList.toggle('light',ui.theme.value()==='Fundo Claro');requestScene()});ui.palette=createSelect().parent(row);for(const s of ['Bauhaus da referência','Aurora','Bauhaus clássica'])ui.palette.option(s);ui.palette.attribute('aria-label','Paleta');ui.palette.changed(()=>{buildPaint();requestScene()});
 row=createDiv().class('row').parent(c);createSpan('Intensidade').parent(row);ui.gain=createSlider(.5,4,1,.1).parent(row);ui.gain.style('width','120px');ui.gain.attribute('aria-label','Intensidade das cores');ui.gain.input(()=>{buildPaint();requestScene()});
 row=createDiv().class('row').parent(c);createSpan('Traço').parent(row);ui.weight=createSlider(.3,3,1,.1).parent(row);ui.weight.style('width','120px');ui.weight.attribute('aria-label','Espessura do contorno');ui.weight.input(requestScene);
 row=createDiv().class('row').parent(c);buttonAt(row,'−',()=>zoomCamera(viewCamera.zoom/1.25));ui.zoom=createSlider(.35,8,1,.01).parent(row);ui.zoom.style('width','110px');ui.zoom.attribute('aria-label','Zoom');ui.zoom.input(()=>zoomCamera(Number(ui.zoom.value())));buttonAt(row,'+',()=>zoomCamera(viewCamera.zoom*1.25));ui.zoomValue=createSpan('1×').parent(row);
 row=createDiv().class('row').parent(c);buttonAt(row,'Centralizar',resetCamera);ui.export=buttonAt(row,'Salvar PNG',()=>{if(!geometryJob&&!renderWork)saveCanvas(artCanvas,'triangulos-poincare','png')});buttonAt(row,'Restaurar',restoreAll);
 const layers=createDiv().class('card layers').parent(page),lr=createDiv().class('row').parent(layers);for(const [k,l,v] of [['outline','Contornos',true],['boundary','Fronteira',true],['centers','Centros das peças',false],['grid','Anéis de referência',false]])check(lr,k,l,v);
 ui.message=createDiv().class('message').parent(page);ui.message.attribute('role','status');const panel=createDiv().class('results').parent(page);createElement('h2','Malha e peça selecionada').parent(panel);ui.status=createP('Preparando…').class('note').parent(panel);ui.status.attribute('role','status');ui.metrics=createDiv().class('metrics').parent(panel);ui.summary=createP().class('note').parent(panel);ui.selection=createDiv().class('selection').parent(panel);
 const lesson=createDiv().class('lesson').parent(page);createElement('h2','Encaixes compartilhados, projeção radial').parent(lesson);
 createP('A rede auxiliar usa a base u = (a, 0), v = (a/2, √3a/2). Cada paralelogramo contém dois triângulos equiláteros de lado a, dos tipos A e B. Cada lado recebe uma orientação canônica: peças vizinhas usam exatamente os mesmos pontos da borda. A deformação é nula nas extremidades.').parent(lesson);
 createDiv('δ(t) = F · A · a · sin(πt) · [1 + C sin(2πt)]').class('formula').parent(lesson);
 createP('A é a amplitude relativa, C é a assimetria e F vale 1,00; 0,85 ou 1,15, conforme a família geométrica da aresta. O ponto é deslocado na normal canônica do lado, e a malha inteira é rotacionada antes da projeção. A geometria e o desenho são processados em lotes; a exportação é habilitada quando a imagem fica pronta.').class('note').parent(lesson);
 createDiv('r = tanh(λd/R) &nbsp; · &nbsp; ρ = 2λd/R &nbsp; · &nbsp; r = tanh(ρ/2)').class('formula').parent(lesson);
 createP('R = 342 u é uma referência fixa de escala; d é a distância no plano após a rotação. A malha inclui centros até d = 2,5R. O domínio é finito e pode deixar uma faixa entre as peças e a fronteira, sobretudo com λ pequeno. Os anéis indicam ρ = 1, 2, 3 e 4; no plano, mostram os raios correspondentes.').parent(lesson);
 createP('Esta construção é a imagem radial de uma malha euclidiana deformada, e não uma tesselação hiperbólica regular. As bordas não são, em geral, geodésicas. O disco tem fronteira ideal r = 1; nenhum ponto finito a atinge. A escala de referência fixa mantém a composição ao redimensionar a janela. No modo Comparar, o plano é reduzido por um fator adicional de 3 para caber na área de visualização. Coordenadas y crescem para baixo, como na referência.').class('note').parent(lesson);
 const acts=createDiv().class('activities').parent(lesson);for(const [title,body] of [
 ['Do triângulo ao contorno Escher','No modo Comparar, varie a amplitude entre −0,12 e 0,12. Observe os vértices fixos e os lados compartilhados. Com amplitude zero, a assimetria deixa de ter efeito.'],
 ['Assimetria dos encaixes','Fixe uma amplitude diferente de zero e varie a assimetria. Investigue como sin(2πt) redistribui a saliência ao longo de cada lado.'],
 ['Convergência à fronteira','Fixe o lado das peças e varie λ. Observe que a quantidade de peças permanece constante, enquanto seus raios projetados se aproximam de 1.'],
 ['Malha ou câmera?','Selecione uma peça e altere zoom, deslocamento e paleta. Compare seus dados. Depois mude o lado do triângulo: essa alteração reconstrói a malha.']
 ]){const d=createDiv().parent(acts);createElement('h3',title).parent(d);createP(body).parent(d)}
 createDiv('Base: <a href="https://editor.p5js.org/ppbr/sketches/-c8dWUKBH" target="_blank" rel="noopener">código original em p5.js</a> · <a href="sketch.js" download="Triangulos_Disco_Poincare.js">Baixar sketch completo</a>').class('footer').parent(page);
}
function updatePanel(){if(geometryJob)return;const fmt=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:4});const metrics=[['Peças',cells.length],['Lados compartilhados',stats.shared],['Amostras por peça',3*STEPS],['Maior raio amostrado',stats.maxRadius.toFixed(8).replace('.',',')]];ui.metrics.html(metrics.map(([k,v])=>'<div class="metric"><span>'+k+'</span><strong>'+v+'</strong></div>').join(''));ui.summary.html('Lado '+pc.tile+' u · amplitude '+fmt(pc.amp)+' · assimetria '+fmt(pc.curv)+' · rotação '+fmt(pc.rotation)+' rad · λ = '+fmt(pc.lambda)+'. '+stats.unique+' lados únicos em cache. A paleta original depende do ruído na posição projetada dos centros.');
 if(selectedId<0){ui.selection.html('Clique em uma peça no plano ou no disco para ver suas propriedades.');return}const f=cells[selectedId],d=Math.hypot(f.cx,f.cy),r=Math.hypot(f.centerDisk.x,f.centerDisk.y);ui.selection.html('<b>Peça '+(f.id+1)+'</b> · coluna '+f.col+' · linha '+f.row+' · tipo '+f.kind+'<br>Centro no plano: ('+fmt(f.cx)+'; '+fmt(f.cy)+') u · d/R = '+fmt(d/REF_R)+'<br>Imagem do centro: ('+fmt(f.centerDisk.x)+'; '+fmt(f.centerDisk.y)+') · r = '+fmt(r)+' · ρ = '+fmt(2*pc.lambda*d/REF_R)+'<br>Lado do triângulo-base: '+pc.tile+' u · '+f.refs.filter(ref=>edges.get(ref.key).owners.length===2).length+' lados compartilhados.');}
function restoreAll(){pc={...INITIAL};for(const k of ['tile','amp','curv','rotation','lambda','seed']){ui[k].slider.value(pc[k]);ui[k].input.value(pc[k]);ui[k].input.removeAttribute('aria-invalid')}ui.theme.selected('Fundo Preto');ui.palette.selected('Bauhaus da referência');ui.mode.selected('Disco');ui.gain.value(1);ui.weight.value(1);for(const [k,v] of Object.entries({outline:true,boundary:true,centers:false,grid:false}))ui[k].checked(v);document.body.classList.remove('light');ui.message.html('');viewCamera={zoom:1,x:0,y:0};syncZoom();colorRound=0;buildLattice()}

// 10. EVENTOS E REDIMENSIONAMENTO
function canvasDimensions(){return {w:Math.max(240,Math.min(1400,windowWidth-56)),h:Math.max(420,Math.min(760,Math.round(windowHeight*.72)))}}
function windowResized(){const s=canvasDimensions();resizeCanvas(s.w,s.h,true);requestScene()}
function mousePressed(e){if(e&&e.target!==artCanvas.elt)return;const v=activePane(mouseX,mouseY);if(!v)return;artCanvas.elt.focus({preventScroll:true});dragState={x:mouseX,y:mouseY,cx:viewCamera.x,cy:viewCamera.y,s:paneScale(v)};moved=false}
function mouseDragged(){if(!dragState)return;const dx=mouseX-dragState.x,dy=mouseY-dragState.y;if(Math.hypot(dx,dy)>3)moved=true;viewCamera.x=dragState.cx-dx/dragState.s;viewCamera.y=dragState.cy-dy/dragState.s;requestScene();return false}
function mouseReleased(){if(!dragState)return;if(!moved){selectedId=pick(mouseX,mouseY);requestScene()}dragState=null}
function mouseWheel(e){if(e.target!==artCanvas.elt)return;zoomCamera(viewCamera.zoom*Math.exp(-e.deltaY*.001),mouseX,mouseY);return false}
function keyPressed(){if(document.activeElement!==artCanvas.elt)return;const step=40/paneScale(panels()[0]);if(keyCode===LEFT_ARROW)viewCamera.x-=step;else if(keyCode===RIGHT_ARROW)viewCamera.x+=step;else if(keyCode===UP_ARROW)viewCamera.y-=step;else if(keyCode===DOWN_ARROW)viewCamera.y+=step;else if(key==='c'||key==='C')resetCamera();else return;requestScene();return false}

// 11. PROCESSAMENTO PROGRESSIVO — lotes limitados por quadro
function setBusy(message){ui.status.html(message);ui.export.attribute('disabled','')}
function processGeometry(){
 const job=geometryJob;
 if(job.stage==='contours'){
  const end=Math.min(cells.length,job.index+BUILD_BATCH);
  for(let i=job.index;i<end;i++){
   const f=cells[i];
   for(let j=0;j<3;j++){
    const a=f.corners[j],b=f.corners[(j+1)%3],reverse=comparePoints(a,b)>0,start=reverse?b:a,finish=reverse?a:b,key=edgeKey(start,finish);
    let edge=edges.get(key);
    if(!edge){
     const vx=finish.x-start.x,vy=finish.y-start.y,length=Math.hypot(vx,vy),tx=vx/length,ty=vy/length;
     let angle=Math.atan2(ty,tx);angle=((angle%Math.PI)+Math.PI)%Math.PI;
     const family=Math.round(angle/(Math.PI/3))%3,factor=[1,.85,1.15][family],points=[];
     for(let k=0;k<=STEPS;k++){const t=k/STEPS,d=Math.sin(Math.PI*t)*pc.amp*pc.tile*(1+pc.curv*Math.sin(2*Math.PI*t))*factor;points.push({x:start.x+vx*t-ty*d,y:start.y+vy*t+tx*d})}
     edge={points,owners:[]};edges.set(key,edge);
    }
    edge.owners.push(f.id);f.refs.push({key,reverse});
    for(let k=0;k<STEPS;k++)f.plane.push(edge.points[reverse?STEPS-k:k]);
   }
  }
  job.index=end;setBusy('Preparando bordas: '+end+' de '+cells.length+' peças…');
  if(end>=cells.length){shapeRevision++;geometryJob={stage:'projection',index:0,maxRadius:0}}
 }else{
  const end=Math.min(cells.length,job.index+PROJECT_BATCH);
  for(let i=job.index;i<end;i++){const f=cells[i];f.rotated=f.plane.map(rotatePoint);f.disk=f.plane.map(projectPoint);f.centerDisk=projectPoint({x:f.cx,y:f.cy});for(const p of f.disk)job.maxRadius=Math.max(job.maxRadius,Math.hypot(p.x,p.y))}
  job.index=end;setBusy('Projetando: '+end+' de '+cells.length+' peças…');
  if(end>=cells.length){stats={maxRadius:job.maxRadius,samples:cells.length*3*STEPS,shared:[...edges.values()].filter(e=>e.owners.length===2).length,unique:edges.size};projectionRevision++;geometryJob=null;buildPaint();renderWork=null;updatePanel()}
 }
}
function clipPane(v,fn){const ctx=drawingContext;ctx.save();ctx.beginPath();ctx.rect(v.x,v.y,v.w,v.h);ctx.clip();fn();ctx.restore()}
function startRender(){
 const dark=ui.theme.value()==='Fundo Preto';background(dark?0:248);renderWork={index:0,panels:panels(),dark};setBusy('Desenhando a composição…');
 for(const v of renderWork.panels)clipPane(v,()=>{
  if(ui.grid.checked()){
   const zero=screenPoint(v,{x:0,y:0}),s=paneScale(v);noFill();stroke(dark?'#34423f':'#bacbc3');strokeWeight(.7);
   for(const rho of [1,2,3,4])circle(zero.x,zero.y,2*s*(v.type==='Disco'?Math.tanh(rho/2):rho/(2*pc.lambda*3)));
   line(zero.x-s,zero.y,zero.x+s,zero.y);line(zero.x,zero.y-s,zero.x,zero.y+s);
  }
 });
}
function drawCell(v,f,dark){
 fill(...paint[f.id]);if(ui.outline.checked()){stroke(dark?0:45,105);strokeWeight(weights[f.id]*Number(ui.weight.value()))}else noStroke();
 beginShape();for(const p of (v.type==='Disco'?f.disk:f.rotated)){const q=screenPoint(v,v.type==='Disco'?p:{x:p.x/3,y:p.y/3});vertex(q.x,q.y)}endShape(CLOSE);
 if(ui.centers.checked()){noStroke();fill(dark?'#9bd2c3':'#274339');const p=v.type==='Disco'?f.centerDisk:rotatePoint({x:f.cx,y:f.cy}),q=screenPoint(v,v.type==='Disco'?p:{x:p.x/3,y:p.y/3});circle(q.x,q.y,2.5)}
}
function finishPane(v,dark){
 clipPane(v,()=>{
  const zero=screenPoint(v,{x:0,y:0}),s=paneScale(v);
  if(selectedId>=0){const f=cells[selectedId];noFill();stroke('#ffef86');strokeWeight(2.8);beginShape();for(const p of (v.type==='Disco'?f.disk:f.rotated)){const q=screenPoint(v,v.type==='Disco'?p:{x:p.x/3,y:p.y/3});vertex(q.x,q.y)}endShape(CLOSE)}
  if(ui.boundary.checked()){noFill();stroke(dark?255:40,v.type==='Disco'?70:35);strokeWeight(1.5);circle(zero.x,zero.y,2*s*(v.type==='Disco'?1:PLANE_EXTENT/3))}
 });
 noStroke();fill(dark?'#c6d9d2':'#3a4d44');textSize(12);textFont('Arial');textAlign(LEFT,TOP);text(v.type==='Disco'?'DISCO · r = tanh(λd/R)':'PLANO AUXILIAR · domínio finito',v.x+15,v.y+14);
 if(renderWork.panels.length===2){stroke(dark?'#34413d':'#c5d2cb');if(width<720)line(0,height/2,width,height/2);else line(width/2,0,width/2,height)}
}


