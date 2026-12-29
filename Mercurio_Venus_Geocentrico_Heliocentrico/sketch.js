/* MERCÚRIO E VÊNUS — MODELOS GEOCÊNTRICO E HELIOCÊNTRICO
 * p5.js 1.11.13, modo global, sem complementos.
 * Fonte: https://www.desmos.com/calculator/dc8c5eb22b
 * t_orb fixo em 12π; curva da Terra heliocêntrica corrigida.
 */

// 1. CONSTANTES E PARÂMETROS
const GH=Object.freeze({r1:1,r2:.72,r3:.39,w1:1,w2:13/8,w3:4.15,x0:3,max:12*Math.PI,initial:25.2,step:.1,duration:40,samples:9000,
 xmin:-2.8140691576867094,xmax:5.522995772091708,ymin:-3.0568021943376036,ymax:2.979342218011283});
const gs={t:GH.initial,speed:1,playing:false,last:null,cycles:0};
const gv={venus:true,mercurio:true,paths:false,epicycles:true,segments:true,labels:true,axes:false,grid:false,progressive:false,palette:'Original',sunSize:40,selected:'geo:venus'};
const gc={x:0,y:0,zoom:1,original:true};
// Terra, Sol, Vênus, Mercúrio.
const gp={Original:['#fa7e19','#2d70b3','#c74440','#388c46'],Bauhaus:['#e5b000','#2864dd','#e53935','#18a0a5'],Oceano:['#e5963c','#449ae0','#a567cf','#0b9c8a']};
const gu={};let gCanvas,gHost,gCurves={},gDrag=null;

// 2. MODELO MATEMÁTICO — valores em coordenadas matemáticas
function ghPositions(t){
 const c={x:GH.r1*Math.cos(t),y:GH.r1*Math.sin(t)};
 const v={x:GH.r2*Math.cos(GH.w2*t),y:GH.r2*Math.sin(GH.w2*t)};
 const m={x:GH.r3*Math.cos(GH.w3*t),y:GH.r3*Math.sin(GH.w3*t)};
 return {
  geo:{terra:{x:0,y:0},sol:c,venus:{x:c.x+v.x,y:c.y+v.y},mercurio:{x:c.x+m.x,y:c.y+m.y}},
  helio:{sol:{x:GH.x0,y:0},terra:{x:GH.x0-c.x,y:-c.y},venus:{x:GH.x0+v.x,y:v.y},mercurio:{x:GH.x0+m.x,y:m.y}}
 };
}
function ghDistance(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}
function ghMeasures(t){
 const p=ghPositions(t),values={};
 for(const k of ['venus','mercurio']){
  const g={x:p.geo[k].x-p.geo.terra.x,y:p.geo[k].y-p.geo.terra.y},h={x:p.helio[k].x-p.helio.terra.x,y:p.helio[k].y-p.helio.terra.y};
  const dg=Math.hypot(g.x,g.y),dh=Math.hypot(h.x,h.y);
  values[k]={dg,dh,ratio:dh/dg,error:Math.hypot(g.x-h.x,g.y-h.y),distanceError:Math.abs(dg-dh)};
 }
 return {p,values};
}

// 3. GERAÇÃO DOS OBJETOS — uma vez, sem reconstrução por cores/câmera/camadas
function ghBuild(){
 for(const frame of ['geo','helio']){gCurves[frame]={};for(const key of ['terra','sol','venus','mercurio'])gCurves[frame][key]=[];}
 for(let i=0;i<=GH.samples;i++){const p=ghPositions(GH.max*i/GH.samples);for(const frame of ['geo','helio'])for(const key of ['terra','sol','venus','mercurio'])gCurves[frame][key].push(p[frame][key]);}
}

// 4. TRANSFORMAÇÃO ENTRE COORDENADAS — escala uniforme, y invertido
function ghCamera(){
 const base=gc.original?{x:(GH.xmin+GH.xmax)/2,y:(GH.ymin+GH.ymax)/2,s:Math.min(width/(GH.xmax-GH.xmin),height/(GH.ymax-GH.ymin))}:{x:1.5,y:0,s:Math.min(width/7,height/4.7)};
 return {x:base.x+gc.x,y:base.y+gc.y,s:base.s*gc.zoom};
}
function ghScreen(p,c){return {x:width/2+(p.x-c.x)*c.s,y:height/2-(p.y-c.y)*c.s};}
function ghMath(p,c){return {x:c.x+(p.x-width/2)/c.s,y:c.y-(p.y-height/2)/c.s};}

// 5. ANIMAÇÃO — repetição crescente, 40 segundos por percurso em 1×
function ghNext(t,seconds,speed){const raw=t+Math.max(0,seconds)*GH.max*speed/GH.duration;return {t:raw%GH.max,cycles:Math.floor(raw/GH.max)};}
function ghAdvance(now){if(!gs.playing)return;if(gs.last!==null){const n=ghNext(gs.t,(now-gs.last)/1000,gs.speed);gs.t=n.t;gs.cycles+=n.cycles;}gs.last=now;}
function ghLoop(){gs.last=gs.playing?performance.now():null;if(gs.playing)loop();else noLoop();}
function ghToggle(){ghAdvance(performance.now());gs.playing=!gs.playing;ghLoop();ghRefresh();}
function ghTime(v,exact=false){
 if(!Number.isFinite(v)||v<0||v>GH.max){gu.message.textContent='Informe t₁ entre 0 e 12π.';return;}
 gu.message.textContent='';gs.t=exact?v:Math.max(0,Math.min(GH.max,Math.round(v*10)/10));gs.playing=false;ghLoop();ghRefresh();
}
function ghRestart(){Object.assign(gs,{t:0,playing:false,last:null,cycles:0});ghLoop();ghRefresh();}
function ghCenter(original=false){Object.assign(gc,{x:0,y:0,zoom:1,original});ghRefresh();}
function ghRestore(){Object.assign(gs,{t:GH.initial,speed:1,playing:false,last:null,cycles:0});Object.assign(gv,{venus:true,mercurio:true,paths:false,epicycles:true,segments:true,labels:true,axes:false,grid:false,progressive:false,palette:'Original',sunSize:40,selected:'geo:venus'});Object.assign(gc,{x:0,y:0,zoom:1,original:true});gu.message.textContent='';ghLoop();ghRefresh();}

// 6. DESENHO
function setup(){
 ghInterface();gCanvas=createCanvas(1000,724);gCanvas.parent(gHost);pixelDensity(1);gCanvas.elt.setAttribute('role','img');gCanvas.elt.setAttribute('aria-label','Modelos geocêntrico e heliocêntrico sincronizados para Mercúrio e Vênus');
 ghBuild();ghResize();ghEvents();ghLoop();ghRefresh();document.addEventListener('visibilitychange',()=>{gs.last=null;});
}
function draw(){ghAdvance(performance.now());ghRender();ghPanel();}
function ghRender(){
 const bg='#000000',ink='#edf5fc',colors=gp[gv.palette],c=ghCamera(),p=ghPositions(gs.t);background(bg);ghGrid(c,ink);
 if(gv.paths){
  ghCurve('geo','sol',colors[1],.8,c,p);ghCurve('helio','terra',colors[0],1,c,p);
  for(const [k,col] of [['venus',colors[2]],['mercurio',colors[3]]])if(gv[k]){ghCurve('geo',k,col,1,c,p);ghCurve('helio',k,col,1,c,p);}
 }
 if(gv.epicycles){const s=ghScreen(p.geo.sol,c);noFill();stroke(colors[1]);strokeWeight(.6);if(gv.venus){drawingContext.setLineDash([5,4]);circle(s.x,s.y,2*GH.r2*c.s);drawingContext.setLineDash([]);}if(gv.mercurio)circle(s.x,s.y,2*GH.r3*c.s);}
 if(gv.segments)for(const frame of ['geo','helio'])for(const [k,col,w] of [['venus',colors[2],5],['mercurio',colors[3],2]])if(gv[k]){const a=ghScreen(p[frame].terra,c),b=ghScreen(p[frame][k],c);stroke(col);strokeWeight(w);line(a.x,a.y,b.x,b.y);}
 const names={terra:'Terra',sol:'Sol',venus:'Vênus',mercurio:'Mercúrio'};
 for(const frame of ['geo','helio']){
  for(const [key,col,size] of [['sol',colors[1],gv.sunSize],['terra',colors[0],10],['venus',colors[2],9],['mercurio',colors[3],7]]){
   if((key==='venus'||key==='mercurio')&&!gv[key])continue;const q=ghScreen(p[frame][key],c);
   if(gv.selected===frame+':'+key){noFill();stroke(ink);strokeWeight(1.5);circle(q.x,q.y,size+8);}
   noStroke();fill(col);circle(q.x,q.y,size);
   if(gv.labels){const dx=key==='sol'?size/2+5:12,dy=key==='terra'?25:key==='mercurio'?22:-13;stroke(bg);strokeWeight(4);fill(col);textSize(14);text(names[key],q.x+dx,q.y+dy);noStroke();}
  }
  const title=ghScreen({x:frame==='geo'?-1.7:1.65,y:2.05},c);noStroke();fill(ink);textSize(16);text(frame==='geo'?'Modelo geocêntrico':'Modelo heliocêntrico',title.x,title.y);
 }
 noStroke();fill(ink);textSize(13);text(`t₁ = ${ghFmt(gs.t,3)} · ${ghFmt(gs.speed,2)}× · ${gs.playing?'Reproduzindo':'Pausado'}`,14,23);
}
function ghCurve(frame,key,col,w,c,p){
 noFill();stroke(col);strokeWeight(w);beginShape();const end=gv.progressive?Math.floor(gs.t/GH.max*GH.samples):GH.samples;
 for(let i=0;i<=Math.max(0,Math.min(GH.samples,end));i++){const q=ghScreen(gCurves[frame][key][i],c);vertex(q.x,q.y);}if(gv.progressive){const q=ghScreen(p[frame][key],c);vertex(q.x,q.y);}endShape();
}
function ghGrid(c,ink){
 if(gv.grid){const step=c.s<50?1:.5,left=c.x-width/(2*c.s),right=c.x+width/(2*c.s),low=c.y-height/(2*c.s),high=c.y+height/(2*c.s);stroke('#20303d');strokeWeight(1);
 for(let x=Math.ceil(left/step)*step;x<=right;x+=step){const q=ghScreen({x,y:0},c);line(q.x,0,q.x,height);}for(let y=Math.ceil(low/step)*step;y<=high;y+=step){const q=ghScreen({x:0,y},c);line(0,q.y,width,q.y);}}
 if(gv.axes){const q=ghScreen({x:0,y:0},c);stroke(ink);strokeWeight(1);line(q.x,0,q.x,height);line(0,q.y,width,q.y);noStroke();fill(ink);textSize(13);text('x (u)',width-45,Math.max(35,Math.min(height-8,q.y-7)));text('y (u)',Math.max(8,Math.min(width-45,q.x+8)),42);}
}

// 7. INTERFACE E EVENTOS — canvas à esquerda, controles à direita
function ghEl(tag,parent,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(parent)parent.appendChild(e);return e;}
function ghButton(parent,label,action){const b=ghEl('button',parent,label);b.type='button';b.onclick=action;return b;}
function ghGroup(parent,title){const s=ghEl('section',parent);s.className='gh-group';ghEl('h2',s,title);return s;}
function ghCheck(parent,key,title){const l=ghEl('label',parent);l.className='gh-check';const i=ghEl('input',l);i.type='checkbox';i.checked=gv[key];l.append(title);i.onchange=()=>{gv[key]=i.checked;ghRefresh();};gu[key]=i;}
function ghSelect(parent,title,key,options,action){const l=ghEl('label',parent,title+' '),s=ghEl('select',l);s.setAttribute('aria-label',title);for(const [v,t] of options){const o=ghEl('option',s,t);o.value=v;}s.onchange=()=>action(s.value);gu[key]=s;}
function ghInterface(){
 ghEl('style',document.head,`
 *{box-sizing:border-box}body{margin:0;background:#0c131c;color:#edf3f8;font:16px/1.55 Arial,sans-serif}.gh-root{max-width:1500px;margin:auto;padding:28px}.gh-root h1{font-size:clamp(24px,2.5vw,34px);line-height:1.25;margin:0 0 12px}.gh-intro{max-width:1000px;color:#bbcbd9;margin:0 0 24px}.gh-stage{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:20px;align-items:start}.gh-host{background:#000;border:1px solid #304053;border-radius:14px;overflow:hidden;min-width:0}.gh-host canvas{display:block;max-width:100%;height:auto}.gh-controls,.gh-card{background:#152231;border:1px solid #2b3c4e;border-radius:14px;padding:20px}.gh-group+.gh-group{border-top:1px solid #33475b;margin-top:20px;padding-top:18px}.gh-root h2{font-size:18px;margin:0 0 12px}.gh-root input[type=range]{display:block;width:100%;accent-color:#68d7be;margin:10px 0 18px}.gh-slider{display:block;font-size:15px}.gh-slider output{float:right;color:#8ee4cd}.gh-buttons{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}.gh-root button,.gh-root select,.gh-root input[type=number]{background:#253c52;color:#fff;border:1px solid #657e95;border-radius:7px;padding:9px 11px;font:inherit;max-width:100%}.gh-root button{cursor:pointer}.gh-root select{appearance:none;padding-right:28px;background-image:linear-gradient(45deg,transparent 50%,#d5e4f3 50%),linear-gradient(135deg,#d5e4f3 50%,transparent 50%);background-position:calc(100% - 15px) 50%,calc(100% - 10px) 50%;background-size:5px 5px;background-repeat:no-repeat}.gh-check{display:flex;gap:8px;align-items:center;margin:8px 0;font-size:15px}.gh-check input{accent-color:#68d7be}.gh-note{font-size:14px;color:#b6c7d7}.gh-root :focus-visible{outline:3px solid #ffd275;outline-offset:3px}.gh-info{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:20px}.gh-root pre{white-space:pre-wrap;overflow-wrap:anywhere;font:15px/1.75 Arial,sans-serif;margin:0}.gh-root a{color:#8ee4cd}.gh-root li{margin:12px 0}.gh-full{margin-top:20px}.gh-message{color:#ffce88;font-size:14px;min-height:1.5em}.gh-manual{display:flex;gap:8px;align-items:center}.gh-manual input{width:145px}.gh-root p{overflow-wrap:anywhere}@media(max-width:900px){.gh-stage,.gh-info{grid-template-columns:1fr}}@media(max-width:600px){.gh-root{padding:12px}.gh-controls,.gh-card{padding:16px}}
 `);
 const root=ghEl('main',document.body);root.className='gh-root';ghEl('h1',root,'Mercúrio e Vênus - modelos geocêntrico e heliocêntrico');ghEl('p',root,'Compare os mesmos vetores Terra–planeta em dois referenciais. As posições são sincronizadas; a escolha da origem muda as trajetórias, mas preserva as distâncias relativas.').className='gh-intro';
 const stage=ghEl('div',root);stage.className='gh-stage';gHost=ghEl('div',stage);gHost.className='gh-host';const controls=ghEl('aside',stage);controls.className='gh-controls';controls.setAttribute('aria-label','Controles da comparação');
 const playback=ghGroup(controls,'Animação');const lt=ghEl('label',playback,'Parâmetro t₁');lt.className='gh-slider';gu.timeOut=ghEl('output',lt);gu.time=ghEl('input',lt);Object.assign(gu.time,{type:'range',min:0,max:GH.max,step:'any',value:gs.t});gu.time.setAttribute('aria-label','Parâmetro t₁');gu.time.oninput=()=>{const v=Number(gu.time.value);ghTime(v,v===0||v>=GH.max);};gu.time.onkeydown=e=>{if(!['Home','End','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();if(e.key==='Home')ghTime(0,true);else if(e.key==='End')ghTime(GH.max,true);else ghTime(Math.max(0,Math.min(GH.max,gs.t+(['ArrowLeft','ArrowDown'].includes(e.key)?-.1:.1))));};
 const ls=ghEl('label',playback,'Velocidade');ls.className='gh-slider';gu.speedOut=ghEl('output',ls);gu.speed=ghEl('input',ls);Object.assign(gu.speed,{type:'range',min:.25,max:2,step:.25,value:1});gu.speed.setAttribute('aria-label','Velocidade de reprodução');gu.speed.oninput=()=>{ghAdvance(performance.now());gs.speed=Number(gu.speed.value);ghRefresh();};
 const bs=ghEl('div',playback);bs.className='gh-buttons';gu.play=ghButton(bs,'Reproduzir',ghToggle);ghButton(bs,'Reiniciar em zero',ghRestart);ghButton(bs,'Extremo 12π',()=>ghTime(GH.max,true));
 const manual=ghEl('div',playback);manual.className='gh-manual';gu.manual=ghEl('input',manual);Object.assign(gu.manual,{type:'number',min:0,max:GH.max,step:'any',value:gs.t});gu.manual.setAttribute('aria-label','Valor manual de t₁');const apply=()=>ghTime(gu.manual.value.trim()===''?NaN:Number(gu.manual.value));ghButton(manual,'Aplicar',apply);gu.manual.onkeydown=e=>{if(e.key==='Enter')apply();};gu.message=ghEl('div',playback);gu.message.className='gh-message';gu.message.setAttribute('role','status');
 ghEl('p',playback,'0 ≤ t₁ ≤ 12π; passo manual 0,1. Ajustar t₁ pausa. Repetição crescente. Em 1×: 40 s por percurso. t_orb = 12π, fixo.').className='gh-note';
 const layers=ghGroup(controls,'Camadas');for(const [k,t] of [['venus','Vênus'],['mercurio','Mercúrio'],['paths','Trajetórias'],['progressive','Construção progressiva'],['epicycles','Epiciclos geocêntricos'],['segments','Segmentos Terra–planeta'],['labels','Rótulos'],['axes','Eixos'],['grid','Grade']])ghCheck(layers,k,t);
 const camera=ghGroup(controls,'Câmera e aparência');const zl=ghEl('label',camera,'Zoom');zl.className='gh-slider';gu.zoomOut=ghEl('output',zl);gu.zoom=ghEl('input',zl);Object.assign(gu.zoom,{type:'range',min:.5,max:4,step:'any',value:1});gu.zoom.setAttribute('aria-label','Zoom');gu.zoom.oninput=()=>{gc.zoom=Number(gu.zoom.value);ghRefresh();};
 const sl=ghEl('label',camera,'Diâmetro visual do Sol');sl.className='gh-slider';gu.sunOut=ghEl('output',sl);gu.sunSize=ghEl('input',sl);Object.assign(gu.sunSize,{type:'range',min:10,max:40,step:1,value:40});gu.sunSize.setAttribute('aria-label','Diâmetro visual do Sol');gu.sunSize.oninput=()=>{gv.sunSize=Number(gu.sunSize.value);ghRefresh();};
 ghSelect(camera,'Paleta','palette',Object.keys(gp).map(k=>[k,k]),v=>{gv.palette=v;ghRefresh();});
 const cb=ghEl('div',camera);cb.className='gh-buttons';ghButton(cb,'Centralizar',()=>ghCenter(false));ghButton(cb,'Janela do Desmos',()=>ghCenter(true));ghButton(cb,'Restaurar tudo',ghRestore);ghButton(cb,'Exportar PNG',()=>saveCanvas(gCanvas,'mercurio-venus-dois-modelos','png'));
 const download=ghEl('a',camera,'Baixar sketch.js completo');download.href='sketch.js';download.download='sketch.js';ghEl('p',camera,'Arraste para deslocar a câmera e use a roda para ampliar. Clique em um astro para selecioná-lo. O tamanho visual do Sol não altera o modelo.').className='gh-note';
 const info=ghEl('div',root);info.className='gh-info';const stats=ghEl('section',info);stats.className='gh-card';ghEl('h2',stats,'Parâmetros e verificações');gu.panel=ghEl('pre',stats);
 const selected=ghEl('section',info);selected.className='gh-card';ghEl('h2',selected,'Objeto selecionado');const options=[];for(const [f,fn] of [['geo','Geocêntrico'],['helio','Heliocêntrico']])for(const [k,n] of [['terra','Terra'],['sol','Sol'],['venus','Vênus'],['mercurio','Mercúrio']])options.push([f+':'+k,fn+' · '+n]);ghSelect(selected,'Astro e referencial','selected',options,v=>{gv.selected=v;ghRefresh();});gu.properties=ghEl('pre',selected);gu.properties.style.marginTop='16px';
 const model=ghEl('section',root);model.className='gh-card gh-full';ghEl('h2',model,'Modelo matemático e interpretação');
 for(const t of [
 'Geocêntrico: T = (0,0), C(t₁) = (cos t₁, sen t₁), Vg = C + 0,72(cos((13/8)t₁), sen((13/8)t₁)), Mg = C + 0,39(cos(4,15t₁), sen(4,15t₁)).',
 'Heliocêntrico: S = (3,0), Th = (3 − cos t₁, −sen t₁), Vh = S + 0,72(cos((13/8)t₁), sen((13/8)t₁)), Mh = S + 0,39(cos(4,15t₁), sen(4,15t₁)). A curva da Terra usa a mesma expressão de Th, corrigindo a diferença de fase da fonte.',
 'Vênus está associado a r₂ = 0,72 e ω₂ = 13/8; Mercúrio, a r₃ = 0,39 e ω₃ = 4,15. Os demais valores fixos são r₁ = ω₁ = 1 e x₀ = 3. O deslocamento x₀ apenas separa os desenhos.',
 'Para cada planeta, Ph − Th = Pg − T. Os segmentos Terra–planeta nos dois referenciais têm componentes, orientação e comprimento iguais. O painel verifica tanto o erro vetorial quanto a diferença entre distâncias e a razão dh/dg.',
 'τ é a variável usada para construir as curvas em [0,12π]; t₁ define as posições instantâneas. t_orb permanece fixo em 12π. A construção progressiva é uma camada adicional que revela [0,t₁], sem alterar esse domínio. Ao reiniciar o ciclo, esse trecho volta ao início; não é um histórico acumulado.',
 'O período salvo de 40 s define a apresentação em 1×. t₁ é um parâmetro de fase, sem conversão declarada para dias ou anos. O retorno crescente de 12π para zero pode apresentar salto: as posições dos planetas não fecham simultaneamente nesse intervalo.',
 'Comprimentos em unidades normalizadas (u); argumentos trigonométricos em radianos. A vista é espacial, não um gráfico de posição versus tempo. As cores, a câmera e o diâmetro visual dos marcadores não alteram posições ou distâncias. O modelo circular simplificado não inclui excentricidades nem inclinações orbitais.'
 ])ghEl('p',model,t);
 ghEl('p',model,'A página de referência não pôde ser lida externamente; foi aplicada a organização lateral especificada. A curva da Terra foi corrigida, o texto de comparação refere-se a Vênus e Mercúrio, e as legendas do Sol foram ativadas. Em telas estreitas, os controles são empilhados abaixo da imagem.').className='gh-note';
 const activities=ghEl('section',root);activities.className='gh-card gh-full';ghEl('h2',activities,'Propostas de exploração');const list=ghEl('ol',activities);
 for(const t of [
 'Pause e mova t₁ com apenas Vênus visível. Compare os segmentos Terra–Vênus nos dois desenhos: investigue a igualdade de seus componentes e da razão dh/dg = 1.',
 'Oculte Vênus e mostre Mercúrio. Compare a trajetória geocêntrica com a circunferência heliocêntrica. Investigue como a subtração da posição da Terra transforma uma na outra.',
 'Reinicie em zero e ative a construção progressiva. Observe que o extremo da curva heliocêntrica da Terra acompanha seu marcador desde o início. Compare com a trajetória completa.',
 'Ative os epiciclos e reduza o diâmetro visual do Sol. Compare os raios 0,72 e 0,39 u e a composição C + vetor planeta–Sol.',
 'Pause, selecione um astro e altere o enquadramento e a paleta. Confirme que suas coordenadas permanecem iguais. Depois compare 0,5×, 1× e 2×: os percursos duram 80, 40 e 20 s, preservando a geometria.'
 ])ghEl('li',list,t);
 const source=ghEl('a',activities,'Construção original no Desmos');source.href='https://www.desmos.com/calculator/dc8c5eb22b';source.target='_blank';source.rel='noopener';
}
function ghFmt(n,d=4){return n.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});}
function ghPanel(){
 const m=ghMeasures(gs.t);gu.time.value=gs.t;gu.timeOut.textContent=ghFmt(gs.t,3);gu.speed.value=gs.speed;gu.speedOut.textContent=ghFmt(gs.speed,2)+'×';gu.play.textContent=gs.playing?'Pausar':'Reproduzir';if(document.activeElement!==gu.manual)gu.manual.value=gs.t.toFixed(8);gu.zoom.value=gc.zoom;gu.zoomOut.textContent=ghFmt(gc.zoom,2)+'×';gu.sunSize.value=gv.sunSize;gu.sunOut.textContent=gv.sunSize+' px';
 for(const k of ['venus','mercurio','paths','progressive','epicycles','segments','labels','axes','grid'])gu[k].checked=gv[k];gu.palette.value=gv.palette;gu.selected.value=gv.selected;
 const lines=[`${gs.playing?'Reproduzindo':'Pausado'}; ciclos: ${gs.cycles}`,`t₁ = ${ghFmt(gs.t,6)}; t_orb = 12π fixo`,'r₁ = 1; r₂ = 0,72; r₃ = 0,39 u','ω₁ = 1; ω₂ = 13/8; ω₃ = 4,15',`Percurso: ${ghFmt(GH.duration/gs.speed,2)} s de apresentação`];
 for(const [k,n] of [['venus','Vênus'],['mercurio','Mercúrio']]){const v=m.values[k];lines.push('',n,`  dg = ${ghFmt(v.dg,6)} u; dh = ${ghFmt(v.dh,6)} u`,`  dh/dg = ${ghFmt(v.ratio,8)}`,`  Erro vetorial = ${v.error.toExponential(2)} u`,`  Diferença de distâncias = ${v.distanceError.toExponential(2)} u`);}gu.panel.textContent=lines.join('\n');
 const [f,k]=gv.selected.split(':'),p=m.p[f][k],names={terra:'Terra',sol:'Sol',venus:'Vênus',mercurio:'Mercúrio'};
 gu.properties.textContent=`${names[k]} · ${f==='geo'?'geocêntrico':'heliocêntrico'}${(k==='venus'||k==='mercurio')&&!gv[k]?' — camada oculta':''}\nx = ${ghFmt(p.x,6)} u\ny = ${ghFmt(p.y,6)} u\nDistância à Terra: ${ghFmt(ghDistance(p,m.p[f].terra),6)} u\nDistância ao Sol: ${ghFmt(ghDistance(p,m.p[f].sol),6)} u\nCoordenadas do desenho; o heliocêntrico inclui x₀ = 3.\nMarcador sem escala de tamanho físico.`;
}
function ghRefresh(){ghPanel();if(!gs.playing)redraw();}
function ghResize(){const w=Math.max(200,Math.floor(gHost.clientWidth));resizeCanvas(w,Math.round(w*(GH.ymax-GH.ymin)/(GH.xmax-GH.xmin)));}
function windowResized(){ghResize();ghRefresh();}
function ghPointer(e){const r=gCanvas.elt.getBoundingClientRect();return {x:(e.clientX-r.left)*width/r.width,y:(e.clientY-r.top)*height/r.height};}
function ghEvents(){
 const el=gCanvas.elt;el.style.touchAction='none';el.addEventListener('pointerdown',e=>{gDrag={p:ghPointer(e),x:gc.x,y:gc.y,s:ghCamera().s,moved:false};el.setPointerCapture(e.pointerId);});
 el.addEventListener('pointermove',e=>{if(!gDrag)return;const p=ghPointer(e),dx=p.x-gDrag.p.x,dy=p.y-gDrag.p.y;if(Math.hypot(dx,dy)>4)gDrag.moved=true;if(gDrag.moved){gc.x=gDrag.x-dx/gDrag.s;gc.y=gDrag.y+dy/gDrag.s;ghRefresh();}});
 el.addEventListener('pointerup',e=>{if(gDrag&&!gDrag.moved){const p=ghPointer(e),c=ghCamera(),o=ghPositions(gs.t);let best=22;for(const f of ['geo','helio'])for(const [k,q] of Object.entries(o[f])){if((k==='venus'||k==='mercurio')&&!gv[k])continue;const z=ghScreen(q,c),d=Math.hypot(p.x-z.x,p.y-z.y);if(d<best){best=d;gv.selected=f+':'+k;}}}gDrag=null;ghRefresh();});
 for(const ev of ['pointercancel','lostpointercapture'])el.addEventListener(ev,()=>{gDrag=null;});
 el.addEventListener('wheel',e=>{e.preventDefault();const p=ghPointer(e),a=ghMath(p,ghCamera());gc.zoom=Math.max(.5,Math.min(4,gc.zoom*Math.exp(-e.deltaY*.001)));const b=ghMath(p,ghCamera());gc.x+=a.x-b.x;gc.y+=a.y-b.y;ghRefresh();},{passive:false});
}
