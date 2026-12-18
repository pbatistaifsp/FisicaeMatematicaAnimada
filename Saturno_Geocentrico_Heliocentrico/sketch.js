/* SATURNO — MODELOS GEOCÊNTRICO E HELIOCÊNTRICO
 * p5.js 1.11.13, modo global, sem complementos.
 * Fonte: https://www.desmos.com/calculator/16784fd296
 * Domínios originais preservados; curva da Terra heliocêntrica corrigida.
 */

// 1. CONSTANTES E PARÂMETROS
const GH=Object.freeze({r1:1,r2:9.58,w1:1,w2:1/29.46,x0:25,max:60*Math.PI,initial:39.2,step:.1,duration:20,samples:12000,
 xmin:-18.274682477993757,xmax:39.740174101630224,ymin:-18.449585172424527,ymax:23.553932291559825});
const gs={t:GH.initial,speed:1,playing:false,last:null,cycles:0};
const gv={saturno:true,paths:true,epicycles:false,segments:true,labels:true,axes:false,grid:false,progressive:false,palette:'Original',sunSize:20,selected:'geo:saturno'};
const gc={x:0,y:0,zoom:1,original:true};
// Terra, Sol, Saturno.
const gp={Original:['#c74440','#2d70b3','#fa7e19'],Bauhaus:['#e5b000','#2864dd','#e53935'],Oceano:['#e5963c','#449ae0','#e5a342']};
const gu={};let gCanvas,gHost,gCurves={},gDrag=null;

// 2. MODELO MATEMÁTICO — valores em coordenadas matemáticas
function ghPositions(t){
 const c={x:GH.r1*Math.cos(t),y:GH.r1*Math.sin(t)};
 const v={x:GH.r2*Math.cos(GH.w2*t),y:GH.r2*Math.sin(GH.w2*t)};
 return {
  geo:{terra:{x:0,y:0},sol:c,saturno:{x:c.x+v.x,y:c.y+v.y}},
  helio:{sol:{x:GH.x0,y:0},terra:{x:GH.x0-c.x,y:-c.y},saturno:{x:GH.x0+v.x,y:v.y}}
 };
}
function ghDistance(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}
function ghMeasures(t){
 const p=ghPositions(t),values={};
 for(const k of ['saturno']){
  const g={x:p.geo[k].x-p.geo.terra.x,y:p.geo[k].y-p.geo.terra.y},h={x:p.helio[k].x-p.helio.terra.x,y:p.helio[k].y-p.helio.terra.y};
  const dg=Math.hypot(g.x,g.y),dh=Math.hypot(h.x,h.y);
  values[k]={dg,dh,ratio:dh/dg,error:Math.hypot(g.x-h.x,g.y-h.y),distanceError:Math.abs(dg-dh)};
 }
 return {p,values};
}

// 3. GERAÇÃO DOS OBJETOS — uma vez, sem reconstrução por cores/câmera/camadas
function ghBuild(){
 for(const frame of ['geo','helio']){gCurves[frame]={};for(const key of ['terra','sol','saturno']){
  const end=frame==='geo'&&key==='sol'?4*Math.PI:GH.max;
  const points=[];for(let i=0;i<=GH.samples;i++)points.push(ghPositions(end*i/GH.samples)[frame][key]);
  gCurves[frame][key]={end,points};
 }}
 gCurves.aux={};for(const [key,r,w] of [['saturno',GH.r2,GH.w2]]){
  const points=[];for(let i=0;i<=GH.samples;i++){const t=GH.max*i/GH.samples;points.push({x:r*Math.cos(w*t),y:r*Math.sin(w*t)});}gCurves.aux[key]=points;
 }
}

// 4. TRANSFORMAÇÃO ENTRE COORDENADAS — escala uniforme, y invertido
function ghCamera(){
 const base=gc.original?{x:(GH.xmin+GH.xmax)/2,y:(GH.ymin+GH.ymax)/2,s:Math.min(width/(GH.xmax-GH.xmin),height/(GH.ymax-GH.ymin))}:{x:12.5,y:0,s:Math.min(width/50,height/30)};
 return {x:base.x+gc.x,y:base.y+gc.y,s:base.s*gc.zoom};
}
function ghScreen(p,c){return {x:width/2+(p.x-c.x)*c.s,y:height/2-(p.y-c.y)*c.s};}
function ghMath(p,c){return {x:c.x+(p.x-width/2)/c.s,y:c.y-(p.y-height/2)/c.s};}

// 5. ANIMAÇÃO — repetição crescente em [0,60π], 20 s por passagem em 1×
function ghNext(t,seconds,speed){const raw=t+Math.max(0,seconds)*GH.max*speed/GH.duration;return {t:raw%GH.max,cycles:Math.floor(raw/GH.max)};}
function ghAdvance(now){if(!gs.playing)return;if(gs.last!==null){const n=ghNext(gs.t,(now-gs.last)/1000,gs.speed);gs.t=n.t;gs.cycles+=n.cycles;}gs.last=now;}
function ghLoop(){gs.last=gs.playing?performance.now():null;if(gs.playing)loop();else noLoop();}
function ghToggle(){if(gs.playing){ghAdvance(performance.now());gs.playing=false;}else{if(gs.t>=GH.max)gs.t=0;gs.playing=true;}ghLoop();ghRefresh();}
function ghTime(v,exact=false){
 if(!Number.isFinite(v)||v<0||v>GH.max){gu.message.textContent='Informe t₁ entre 0 e 60π.';return;}
 gu.message.textContent='';gs.t=exact?v:Math.max(0,Math.min(GH.max,Math.round(v*10)/10));gs.playing=false;ghLoop();ghRefresh();
}
function ghRestart(){Object.assign(gs,{t:0,playing:false,last:null,cycles:0});ghLoop();ghRefresh();}
function ghCenter(original=false){Object.assign(gc,{x:0,y:0,zoom:1,original});ghRefresh();}
function ghRestore(){Object.assign(gs,{t:GH.initial,speed:1,playing:false,last:null,cycles:0});Object.assign(gv,{saturno:true,paths:true,epicycles:false,segments:true,labels:true,axes:false,grid:false,progressive:false,palette:'Original',sunSize:20,selected:'geo:saturno'});Object.assign(gc,{x:0,y:0,zoom:1,original:true});gu.message.textContent='';ghLoop();ghRefresh();}

// 6. DESENHO
function setup(){
 ghInterface();gCanvas=createCanvas(1000,724);gCanvas.parent(gHost);pixelDensity(1);gCanvas.elt.setAttribute('role','img');gCanvas.elt.setAttribute('aria-label','Modelos geocêntrico e heliocêntrico sincronizados para Saturno');
 ghBuild();ghResize();ghEvents();ghLoop();ghRefresh();document.addEventListener('visibilitychange',()=>{gs.last=null;});
}
function draw(){ghAdvance(performance.now());ghRender();ghPanel();}
function ghRender(){
 const bg='#000000',ink='#edf5fc',colors=gp[gv.palette].map(col=>col==='#000000'?'#edf5fc':col),c=ghCamera(),p=ghPositions(gs.t);background(bg);ghGrid(c,ink);
 if(gv.paths){
  ghCurve('geo','sol',colors[1],.8,c,p);ghCurve('helio','terra',colors[0],1,c,p);
  for(const [k,col] of [['saturno',colors[2]]])if(gv[k]){ghCurve('geo',k,col,1,c,p);ghCurve('helio',k,col,1,c,p);}
 }
 if(gv.epicycles)for(const k of ['saturno'])if(gv[k]){noFill();stroke(colors[1]);strokeWeight(.5);drawingContext.setLineDash([5,4]);beginShape();for(const v of gCurves.aux[k]){const q=ghScreen({x:p.geo.sol.x+v.x,y:p.geo.sol.y+v.y},c);vertex(q.x,q.y);}endShape();drawingContext.setLineDash([]);}
 if(gv.segments)for(const frame of ['geo','helio'])for(const [k,col,w] of [['saturno',colors[2],3]])if(gv[k]){const a=ghScreen(p[frame].terra,c),b=ghScreen(p[frame][k],c);stroke(col);strokeWeight(w);line(a.x,a.y,b.x,b.y);}
 const names={terra:'Terra',sol:'Sol',saturno:'Saturno'};
 for(const frame of ['geo','helio']){
  for(const [key,col,size] of [['sol',colors[1],gv.sunSize],['terra',colors[0],10],['saturno',colors[2],9]]){
   if((key==='saturno')&&!gv[key])continue;const q=ghScreen(p[frame][key],c);
   if(gv.selected===frame+':'+key){noFill();stroke(ink);strokeWeight(1.5);circle(q.x,q.y,size+8);}
   noStroke();fill(col);circle(q.x,q.y,size);
   if(gv.labels){const dx=key==='sol'?size/2+5:12,dy=key==='terra'?25:-13;stroke(bg);strokeWeight(4);fill(col);textSize(14);text(names[key],q.x+dx,q.y+dy);noStroke();}
  }
  const title=ghScreen({x:frame==='geo'?-7:18,y:14},c);noStroke();fill(ink);textSize(16);text(frame==='geo'?'Modelo geocêntrico':'Modelo heliocêntrico',title.x,title.y);
 }
 noStroke();fill(ink);textSize(13);text(`t₁ = ${ghFmt(gs.t,3)} · ${ghFmt(gs.speed,2)}× · ${gs.playing?'Reproduzindo':'Pausado'}`,14,23);
}
function ghCurve(frame,key,col,w,c,p){
 const curve=gCurves[frame][key],end=gv.progressive?Math.min(gs.t,curve.end):curve.end;
 if(end<=0)return;noFill();stroke(col);strokeWeight(w);beginShape();
 const n=Math.floor(end/curve.end*GH.samples);for(let i=0;i<=n;i++){const q=ghScreen(curve.points[i],c);vertex(q.x,q.y);}
 if(gv.progressive){const q=ghScreen(ghPositions(end)[frame][key],c);vertex(q.x,q.y);}endShape();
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
 const root=ghEl('main',document.body);root.className='gh-root';ghEl('h1',root,'Saturno - modelos geocêntrico e heliocêntrico');ghEl('p',root,'Compare os mesmos vetores Terra–Saturno em dois referenciais. As posições são sincronizadas; a escolha da origem muda as trajetórias, mas preserva as distâncias relativas.').className='gh-intro';
 const stage=ghEl('div',root);stage.className='gh-stage';gHost=ghEl('div',stage);gHost.className='gh-host';const controls=ghEl('aside',stage);controls.className='gh-controls';controls.setAttribute('aria-label','Controles da comparação');
 const playback=ghGroup(controls,'Animação');const lt=ghEl('label',playback,'Parâmetro t₁');lt.className='gh-slider';gu.timeOut=ghEl('output',lt);gu.time=ghEl('input',lt);Object.assign(gu.time,{type:'range',min:0,max:GH.max,step:'any',value:gs.t});gu.time.setAttribute('aria-label','Parâmetro t₁');gu.time.oninput=()=>{const v=Number(gu.time.value);ghTime(v,v===0||v>=GH.max);};gu.time.onkeydown=e=>{if(!['Home','End','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();if(e.key==='Home')ghTime(0,true);else if(e.key==='End')ghTime(GH.max,true);else ghTime(Math.max(0,Math.min(GH.max,gs.t+(['ArrowLeft','ArrowDown'].includes(e.key)?-.1:.1))));};
 const ls=ghEl('label',playback,'Velocidade');ls.className='gh-slider';gu.speedOut=ghEl('output',ls);gu.speed=ghEl('input',ls);Object.assign(gu.speed,{type:'range',min:.25,max:2,step:.25,value:1});gu.speed.setAttribute('aria-label','Velocidade de reprodução');gu.speed.oninput=()=>{ghAdvance(performance.now());gs.speed=Number(gu.speed.value);ghRefresh();};
 const bs=ghEl('div',playback);bs.className='gh-buttons';gu.play=ghButton(bs,'Reproduzir',ghToggle);ghButton(bs,'Reiniciar em zero',ghRestart);ghButton(bs,'Extremo 60π',()=>ghTime(GH.max,true));
 const manual=ghEl('div',playback);manual.className='gh-manual';gu.manual=ghEl('input',manual);Object.assign(gu.manual,{type:'number',min:0,max:GH.max,step:'any',value:gs.t});gu.manual.setAttribute('aria-label','Valor manual de t₁');const apply=()=>ghTime(gu.manual.value.trim()===''?NaN:Number(gu.manual.value));ghButton(manual,'Aplicar',apply);gu.manual.onkeydown=e=>{if(e.key==='Enter')apply();};gu.message=ghEl('div',playback);gu.message.className='gh-message';gu.message.setAttribute('role','status');
 ghEl('p',playback,'0 ≤ t₁ ≤ 60π; passo manual 0,1. Ajustar t₁ pausa. Repetição crescente. Em 1×: 20 s por passagem. Domínios próprios das curvas preservados.').className='gh-note';
 const layers=ghGroup(controls,'Camadas');for(const [k,t] of [['saturno','Saturno'],['paths','Trajetórias'],['progressive','Construção progressiva'],['epicycles','Curva auxiliar do epiciclo'],['segments','Segmentos Terra–Saturno'],['labels','Rótulos'],['axes','Eixos'],['grid','Grade']])ghCheck(layers,k,t);
 const camera=ghGroup(controls,'Câmera e aparência');const zl=ghEl('label',camera,'Zoom');zl.className='gh-slider';gu.zoomOut=ghEl('output',zl);gu.zoom=ghEl('input',zl);Object.assign(gu.zoom,{type:'range',min:.5,max:4,step:'any',value:1});gu.zoom.setAttribute('aria-label','Zoom');gu.zoom.oninput=()=>{gc.zoom=Number(gu.zoom.value);ghRefresh();};
 const sl=ghEl('label',camera,'Diâmetro visual do Sol');sl.className='gh-slider';gu.sunOut=ghEl('output',sl);gu.sunSize=ghEl('input',sl);Object.assign(gu.sunSize,{type:'range',min:10,max:40,step:1,value:20});gu.sunSize.setAttribute('aria-label','Diâmetro visual do Sol');gu.sunSize.oninput=()=>{gv.sunSize=Number(gu.sunSize.value);ghRefresh();};
 ghSelect(camera,'Paleta','palette',Object.keys(gp).map(k=>[k,k]),v=>{gv.palette=v;ghRefresh();});
 const cb=ghEl('div',camera);cb.className='gh-buttons';ghButton(cb,'Centralizar',()=>ghCenter(false));ghButton(cb,'Janela do Desmos',()=>ghCenter(true));ghButton(cb,'Restaurar tudo',ghRestore);ghButton(cb,'Exportar PNG',()=>saveCanvas(gCanvas,'saturno-dois-modelos','png'));
 const download=ghEl('a',camera,'Baixar sketch.js completo');download.href='sketch.js';download.download='sketch.js';ghEl('p',camera,'Arraste para deslocar a câmera e use a roda para ampliar. Clique em um astro para selecioná-lo. O tamanho visual do Sol não altera o modelo.').className='gh-note';
 const info=ghEl('div',root);info.className='gh-info';const stats=ghEl('section',info);stats.className='gh-card';ghEl('h2',stats,'Parâmetros e verificações');gu.panel=ghEl('pre',stats);
 const selected=ghEl('section',info);selected.className='gh-card';ghEl('h2',selected,'Objeto selecionado');const options=[];for(const [f,fn] of [['geo','Geocêntrico'],['helio','Heliocêntrico']])for(const [k,n] of [['terra','Terra'],['sol','Sol'],['saturno','Saturno']])options.push([f+':'+k,fn+' · '+n]);ghSelect(selected,'Astro e referencial','selected',options,v=>{gv.selected=v;ghRefresh();});gu.properties=ghEl('pre',selected);gu.properties.style.marginTop='16px';
 const model=ghEl('section',root);model.className='gh-card gh-full';ghEl('h2',model,'Modelo matemático e interpretação');
 for(const t of [
 'Geocêntrico: T = (0,0); C(t₁) = (cos t₁, sen t₁); Saturno_g = C + 9,58(cos(t₁/29,46), sen(t₁/29,46)).',
 'Heliocêntrico: S = (25,0); Terra_h = (25 − cos t₁, −sen t₁); Saturno_h = S + 9,58(cos(t₁/29,46), sen(t₁/29,46)). A curva terrestre e seu marcador usam a mesma parametrização.',
 'Parâmetros fixos: r₁ = ω₁ = 1; r₂ = 9,58; ω₂ = 1/29,46; x₀ = 25. O deslocamento x₀ apenas separa os desenhos. O vetor Saturno_h − Terra_h é igual a Saturno_g − T; distâncias, componentes e direções coincidem nos dois referenciais.',
 'τ percorre as curvas; t₁ determina as posições atuais. A curva do centro móvel mantém [0,4π]; as demais curvas e a animação usam [0,60π]. A opção progressiva revela [0,min(t₁,fim da curva)], incluindo seu extremo exato. Não é um histórico acumulado: o trecho recomeça a cada ciclo.',
 'A curva auxiliar está inicialmente oculta, como na fonte. Seu centro acompanha C(t₁), com domínio completo [0,60π], que percorre 1,01833 volta. Ela é amostrada nesse intervalo, sem substituição por círculo completo.',
 'A reprodução cresce e retorna a zero após 60π, preservando a fração excedente. Em 1× dura 20 segundos de apresentação por passagem. O intervalo original animado era [0,20π]; manter 20 s após ampliá-lo triplica a taxa de avanço. A repetição pode produzir salto: as posições não fecham simultaneamente em 60π.',
 'Na interpretação sideral, t₁/(2π) corresponde a anos terrestres do modelo: 60π representa 30 anos. Segundos de apresentação são diferentes do tempo físico interpretado. Comprimentos são normalizados em u; fases em radianos. O modelo é circular e coplanar, sem excentricidades nem inclinações.',
 'Os segmentos Terra–Saturno têm a mesma espessura de 3 px nos dois desenhos. Marcadores não têm escala de tamanho físico. Câmera, cores e visibilidade não alteram coordenadas nem refazem as curvas.'
 ])ghEl('p',model,t);
 const activities=ghEl('section',root);activities.className='gh-card gh-full';ghEl('h2',activities,'Propostas de exploração');const list=ghEl('ol',activities);
 for(const t of [
 'Pause e ajuste t₁. Compare os segmentos Terra–Saturno: investigue a igualdade vetorial e a razão dh/dg = 1 nos dois referenciais.',
 'Reinicie em zero e ative a construção progressiva. Compare as laçadas geocêntricas com a trajetória heliocêntrica. Investigue a transformação Saturno_g = Saturno_h − Terra_h.',
 'Ative a curva auxiliar e reduza o tamanho visual do Sol. Observe a composição do movimento circular e a pequena sobreposição após uma volta: 30/29,46 ≈ 1,01833.',
 'Compare configurações de oposição e conjunção ajustando t₁. Investigue a distância Terra–Saturno e seus limites geométricos 8,58 e 10,58 u.',
 'Selecione um astro e altere o zoom, o deslocamento e a paleta. Confira se as coordenadas permanecem iguais. Compare 0,5×, 1× e 2×: passagens de 40, 20 e 10 s mantêm a mesma geometria.'
 ])ghEl('li',list,t);
 const source=ghEl('a',activities,'Construção original no Desmos');source.href='https://www.desmos.com/calculator/16784fd296';source.target='_blank';source.rel='noopener';
}
function ghFmt(n,d=4){return n.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});}
function ghPanel(){
 const m=ghMeasures(gs.t);gu.time.value=gs.t;gu.timeOut.textContent=ghFmt(gs.t,3);gu.speed.value=gs.speed;gu.speedOut.textContent=ghFmt(gs.speed,2)+'×';gu.play.textContent=gs.playing?'Pausar':'Reproduzir';if(document.activeElement!==gu.manual)gu.manual.value=String(gs.t);gu.zoom.value=gc.zoom;gu.zoomOut.textContent=ghFmt(gc.zoom,2)+'×';gu.sunSize.value=gv.sunSize;gu.sunOut.textContent=gv.sunSize+' px';
 for(const k of ['saturno','paths','progressive','epicycles','segments','labels','axes','grid'])gu[k].checked=gv[k];gu.palette.value=gv.palette;gu.selected.value=gv.selected;
 const lines=[`${gs.playing?'Reproduzindo':'Pausado'}; ciclos: ${gs.cycles}`,`t₁ = ${ghFmt(gs.t,6)}; limite = 60π`, `Tempo sideral do modelo: ${ghFmt(gs.t/(2*Math.PI),4)} anos terrestres`,'r₁ = 1; r₂ = 9,58 u; x₀ = 25','ω₁ = 1; ω₂ = 1/29,46',`Percurso: ${ghFmt(GH.duration/gs.speed,2)} s de apresentação`];
 for(const [k,n] of [['saturno','Saturno']]){const v=m.values[k];lines.push('',n,`  dg = ${ghFmt(v.dg,6)} u; dh = ${ghFmt(v.dh,6)} u`,`  dh/dg = ${ghFmt(v.ratio,8)}`,`  Erro vetorial = ${v.error.toExponential(2)} u`,`  Diferença de distâncias = ${v.distanceError.toExponential(2)} u`);}gu.panel.textContent=lines.join('\n');
 const [f,k]=gv.selected.split(':'),p=m.p[f][k],names={terra:'Terra',sol:'Sol',saturno:'Saturno'};
 gu.properties.textContent=`${names[k]} · ${f==='geo'?'geocêntrico':'heliocêntrico'}${(k==='saturno')&&!gv[k]?' — camada oculta':''}\nx = ${ghFmt(p.x,6)} u\ny = ${ghFmt(p.y,6)} u\nDistância à Terra: ${ghFmt(ghDistance(p,m.p[f].terra),6)} u\nDistância ao Sol: ${ghFmt(ghDistance(p,m.p[f].sol),6)} u\nCoordenadas do desenho; o heliocêntrico inclui x₀ = 25.\nMarcador sem escala de tamanho físico.`;
}
function ghRefresh(){ghPanel();if(!gs.playing)redraw();}
function ghResize(){const w=Math.max(200,Math.floor(gHost.clientWidth));resizeCanvas(w,Math.round(w*(GH.ymax-GH.ymin)/(GH.xmax-GH.xmin)));}
function windowResized(){ghResize();ghRefresh();}
function ghPointer(e){const r=gCanvas.elt.getBoundingClientRect();return {x:(e.clientX-r.left)*width/r.width,y:(e.clientY-r.top)*height/r.height};}
function ghEvents(){
 const el=gCanvas.elt;el.style.touchAction='none';el.addEventListener('pointerdown',e=>{gDrag={p:ghPointer(e),x:gc.x,y:gc.y,s:ghCamera().s,moved:false};el.setPointerCapture(e.pointerId);});
 el.addEventListener('pointermove',e=>{if(!gDrag)return;const p=ghPointer(e),dx=p.x-gDrag.p.x,dy=p.y-gDrag.p.y;if(Math.hypot(dx,dy)>4)gDrag.moved=true;if(gDrag.moved){gc.x=gDrag.x-dx/gDrag.s;gc.y=gDrag.y+dy/gDrag.s;ghRefresh();}});
 el.addEventListener('pointerup',e=>{if(gDrag&&!gDrag.moved){const p=ghPointer(e),c=ghCamera(),o=ghPositions(gs.t);let best=22;for(const f of ['geo','helio'])for(const [k,q] of Object.entries(o[f])){if((k==='saturno')&&!gv[k])continue;const z=ghScreen(q,c),d=Math.hypot(p.x-z.x,p.y-z.y);if(d<best){best=d;gv.selected=f+':'+k;}}}gDrag=null;ghRefresh();});
 for(const ev of ['pointercancel','lostpointercapture'])el.addEventListener(ev,()=>{gDrag=null;});
 el.addEventListener('wheel',e=>{e.preventDefault();const p=ghPointer(e),a=ghMath(p,ghCamera());gc.zoom=Math.max(.5,Math.min(4,gc.zoom*Math.exp(-e.deltaY*.001)));const b=ghMath(p,ghCamera());gc.x+=a.x-b.x;gc.y+=a.y-b.y;ghRefresh();},{passive:false});
}
