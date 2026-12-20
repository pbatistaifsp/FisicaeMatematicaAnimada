// CÔNICA — HIPÉRBOLE | Sketch completo, modo global, p5.js 1.11.10.
// Cole este arquivo em sketch.js. Sem dependências além de p5.js.
// 1. CONSTANTES, PARÂMETROS E ESTADOS
const HYP = { a:1.5,b:2.2,t:0.195,speed:0.2,min:-2,max:2,seconds:8,
  view:{x:2.404282,y:0.087194,w:32.483402,h:13.195105} };
// Oceano
const HCOLORS = Object.freeze({
  bg:'#000000',ink:'#f0f3f6',grid:'#25303c',curve:'#4fcedc',
  f1:'#bd97f3',f2:'#ffa86c',aux:'#ffffff'
});
let hp={a:HYP.a,b:HYP.b,t:HYP.t,speed:HYP.speed};
let hm,hd,hpaths=[],hgeometryRevision=0;
let hc={x:HYP.view.x,y:HYP.view.y,base:1,zoom:1};
let hu={},hroot,hhost,hcanvas,hplaying=true,hphase=0,hlast=0;
let hselected='',hdrag=null,hmoved=false,hpanelStamp=0;

function setup(){
  createElement('style',`
    *{box-sizing:border-box}body{color-scheme:dark;accent-color:#4fcedc;margin:0;background:#000000;color:#edf3f4;font-family:Arial,sans-serif}
    .hyp{max-width:1440px;margin:auto;padding:30px 28px 50px}.eyebrow{font-size:11px;letter-spacing:2px;font-weight:bold;color:#4fcedc}
    h1{font-family:Georgia,serif;font-size:clamp(28px,4vw,43px);font-weight:normal;margin:8px 0 10px}
    .intro{max-width:780px;color:#b7c2c8;line-height:1.6;margin:0 0 22px}.stage{background:#000000;border:1px solid #374047;border-radius:10px;overflow:hidden}
    .stage canvas{display:block;touch-action:none}.hint{font-size:12px;color:#b7c2c8;margin:10px 0 22px}
    .workspace{display:grid;grid-template-columns:minmax(0,1fr) 350px;gap:20px;align-items:start}
    .visual{position:sticky;top:16px;min-width:0}
    .tools{display:grid;gap:14px;min-width:0;max-height:790px;overflow-y:auto;scrollbar-gutter:stable;padding:0 5px 5px}
    .group,.panel,.lesson{background:#191f25;border:1px solid #374047;border-radius:9px;padding:18px}
    .group h2,.panel h2{font-size:12px;text-transform:uppercase;letter-spacing:1.5px;margin:0 0 16px;color:#c4cdd2}
    .row{display:flex;align-items:center;gap:9px;margin:10px 0;flex-wrap:wrap}.param{display:grid;grid-template-columns:25px 1fr 68px;gap:9px;align-items:center;margin:13px 0}
    input[type=range]{width:100%;accent-color:#4fcedc}input[type=number],select{min-width:0;padding:7px;border:1px solid #496074;border-radius:5px;background:#191f25;color:#edf3f4;font:inherit}
    button{padding:8px 11px;border:1px solid #496074;border-radius:5px;background:#191f25;color:#edf3f4;cursor:pointer;font:inherit;font-size:13px}button:hover{background:#344c66}button.primary{background:#4fcedc;color:#061417;border-color:#4fcedc}
    label{font-size:13px}small,.small{font-size:12px;line-height:1.5;color:#b7c2c8}.error{color:#ffa86c;min-height:18px;font-size:12px;margin:8px 0}
    .panel{margin:18px 0}.metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.metric{border-left:2px solid #bd97f3;padding:3px 12px}.metric span{display:block;color:#c4cdd2;font-size:12px;margin-bottom:5px}.metric strong{font-size:18px;font-weight:500;font-variant-numeric:tabular-nums}
    .checks{font-size:13px;line-height:1.8;margin-top:16px}.selection{margin-top:12px;padding-top:12px;border-top:1px solid #3a444a;font-size:13px}
    .lesson{margin-top:18px;line-height:1.7}.lesson h2{font:26px Georgia,serif;margin:2px 0 10px}.formula{font:clamp(16px,2vw,21px) Georgia,serif;background:#252d33;border-radius:5px;padding:14px;margin:12px 0}.activities{display:grid;grid-template-columns:1fr 1fr;gap:18px}.activities h3{font-size:15px;margin:4px 0}.activities p{margin:0;color:#c4cdd2;font-size:14px}
    .footer{font-size:12px;margin-top:20px;color:#b7c2c8}.footer a{color:inherit}
    @media(max-width:850px){.hyp{padding:20px 14px}.workspace{grid-template-columns:minmax(0,1fr)}.visual{position:static}.tools{max-height:none;overflow:visible;scrollbar-gutter:auto;padding:0}.metrics{grid-template-columns:1fr 1fr}}
    @media(max-width:520px){.activities{grid-template-columns:1fr}.group{padding:14px}.metric strong{font-size:16px}}
  `);
  hroot=createDiv().class('hyp');
  createDiv('GEOMETRIA ANALÍTICA · EXPLORADOR INTERATIVO').class('eyebrow').parent(hroot);
  createElement('h1','Cônica — Hipérbole').parent(hroot);
  createP('Mova um ponto na hipérbole e investigue o que permanece constante: a diferença das distâncias aos focos e a razão foco–diretriz.').class('intro').parent(hroot);
  const workspace=createDiv().class('workspace').parent(hroot);
  const visual=createDiv().class('visual').parent(workspace);
  hhost=createDiv().class('stage').parent(visual);
  const sz=hsize();hcanvas=createCanvas(sz.w,sz.h);hcanvas.parent(hhost);pixelDensity(1);
  hcanvas.elt.setAttribute('aria-label','Hipérbole com focos, diretrizes e ponto móvel P. Arraste para deslocar e use a roda para ampliar.');hcanvas.elt.tabIndex=0;
  createDiv('Arraste para deslocar · roda do mouse para ampliar · clique em um ponto para inspecionar · setas movem a câmera · tecla C centraliza').class('hint').parent(visual);
  hinterface(workspace);hrebuild();hsetphase(-1);hhome();hlast=performance.now();
  new ResizeObserver(windowResized).observe(hhost.elt);
  document.addEventListener('visibilitychange',()=>{hlast=performance.now()});
}

// 2. MODELO MATEMÁTICO — independente da câmera e das cores
function hbase(a,b){const c=Math.hypot(a,b);return {a,b,c,e:c/a,d:a*a/c};}
function hpoint(m,t){
  const x=m.a*Math.cosh(t),y=m.b*Math.sinh(t);
  const r1=Math.hypot(x-m.c,y),r2=Math.hypot(x+m.c,y),pa=x-m.d;
  return {x,y,r1,r2,pa,ev:r1/pa,q:(r2-r1)/(2*m.a),res:(x/m.a)**2-(y/m.b)**2-1};
}
// 3. OBJETOS E CACHE — reconstruídos somente com a ou b
function hrebuild(){
  hm=hbase(hp.a,hp.b);hpaths=[];
  for(const s of [-1,1]){const points=[];for(let i=0;i<=1600;i++){
    const u=-8+i/100;points.push({x:s*hp.a*Math.cosh(u),y:hp.b*Math.sinh(u)});
  }hpaths.push(points)}hgeometryRevision++;hupdate();
}
function hupdate(){hd=hpoint(hm,hp.t)}
function hobjects(){return [{id:'P',x:hd.x,y:hd.y,label:'P',color:'curve',size:12},
  {id:'A',x:hm.d,y:hd.y,label:'A',color:'aux',size:6},
  {id:'F1',x:hm.c,y:0,label:'F₁',size:8},{id:'F2',x:-hm.c,y:0,label:'F₂',size:8},
  {id:'V1',x:hp.a,y:0,label:'V₁',size:5},{id:'V2',x:-hp.a,y:0,label:'V₂',size:5},{id:'O',x:0,y:0,label:'O',size:4}];}

// 4. CÂMERA E TRANSFORMAÇÕES — nunca alteram o modelo
function hs(){return hc.base*hc.zoom}function hx(x){return width/2+(x-hc.x)*hs()}function hy(y){return height/2-(y-hc.y)*hs()}
function hworld(x,y){return {x:hc.x+(x-width/2)/hs(),y:hc.y-(y-height/2)/hs()}}
function hhome(){hc.x=HYP.view.x;hc.y=HYP.view.y;hc.base=Math.min((width-40)/HYP.view.w,(height-40)/HYP.view.h);hc.zoom=1;hcameraUI();hrequest()}
function hfit(){const ex=Math.max(hm.c,hp.a*Math.cosh(2))*1.15,ey=Math.max(.2,hp.b*Math.sinh(2))*1.15;
  hc.x=0;hc.y=0;hc.base=Math.min((width-60)/(2*ex),(height-60)/(2*ey));hc.zoom=1;hcameraUI();hrequest()}
function hzoom(z,x=width/2,y=height/2){const before=hworld(x,y);hc.zoom=Math.max(.2,Math.min(12,z));const after=hworld(x,y);hc.x+=before.x-after.x;hc.y+=before.y-after.y;hcameraUI();hrequest()}
function hcameraUI(){if(hu.zoom){hu.zoom.value(hc.zoom);hu.zoomText.html(hc.zoom.toFixed(2)+'×')}}

// 5. ANIMAÇÃO — t₁ adimensional, ciclo alternado
function hsetphase(dir){const u=hp.t-HYP.min,r=HYP.max-HYP.min;hphase=dir>=0?u:2*r-u}
function hadvance(dt){const r=HYP.max-HYP.min;hphase=(hphase+dt*hp.speed*r/HYP.seconds)%(2*r);hp.t=HYP.min+(hphase<=r?hphase:2*r-hphase)}
function hsettle(){const now=performance.now();if(hplaying&&!document.hidden){hadvance(Math.max(0,now-hlast)/1000);hupdate()}hlast=now}
function htoggle(){hsettle();hplaying=!hplaying;hu.play.html(hplaying?'Pausar':'Reproduzir');if(hplaying){hlast=performance.now();loop()}else{noLoop();redraw()}}
function hrestart(){hp.t=HYP.t;hsetphase(-1);hlast=performance.now();hupdate();hpanelStamp=0;hrequest()}
function draw(){hsettle();hrender();hreadouts()}
function hrequest(){hpanelStamp=0;if(!hplaying)redraw()}

// 6. DESENHO — cores, camadas e pixels
function hline(x1,y1,x2,y2,col,w=1){stroke(col);strokeWeight(w);line(hx(x1),hy(y1),hx(x2),hy(y2))}
function hrender(){
  const c=HCOLORS;background(c.bg);textFont('Arial');
  const l=hc.x-width/(2*hs()),r=hc.x+width/(2*hs()),b=hc.y-height/(2*hs()),t=hc.y+height/(2*hs());
  if(hu.grid.checked()){
    const raw=70/hs(),pow=10**Math.floor(Math.log10(raw));const step=Math.ceil(raw/pow)*pow;
    for(let i=Math.ceil(l/step),end=Math.floor(r/step);i<=end;i++)hline(i*step,b,i*step,t,c.grid,.7);
    for(let i=Math.ceil(b/step),end=Math.floor(t/step);i<=end;i++)hline(l,i*step,r,i*step,c.grid,.7);
  }
  if(hu.axes.checked()){hline(l,0,r,0,c.ink,.6);hline(0,b,0,t,c.ink,.6)}
  if(hu.asym.checked()){drawingContext.setLineDash([6,5]);for(const s of [-1,1])hline(l,s*hp.b/hp.a*l,r,s*hp.b/hp.a*r,c.ink,.8);drawingContext.setLineDash([])}
  if(hu.direct.checked()){hline(hm.d,b,hm.d,t,c.ink,1);hline(-hm.d,b,-hm.d,t,c.ink,1)}
  noFill();stroke(c.curve);strokeWeight(2.6);
  for(const path of hpaths){beginShape();for(const p of path)vertex(hx(p.x),hy(p.y));endShape()}
  if(hu.trail.checked()){
    noFill();stroke(c.f1);strokeWeight(4);beginShape();
    // Reutiliza o cache do ramo direito entre -2 e o parâmetro atual.
    for(let i=600;i<=Math.floor((hp.t+8)*100);i++){const p=hpaths[1][i];vertex(hx(p.x),hy(p.y))}vertex(hx(hd.x),hy(hd.y));endShape();
  }
  if(hu.pf1.checked())hline(hm.c,0,hd.x,hd.y,c.f1,2.5);
  if(hu.pf2.checked())hline(-hm.c,0,hd.x,hd.y,c.f2,1.8);
  if(hu.aux.checked())hline(hm.d,hd.y,hd.x,hd.y,c.aux,1.7);
  for(const p of hobjects()){
    if(p.id==='A'&&!hu.aux.checked())continue;
    const x=hx(p.x),y=hy(p.y);if(x<-40||x>width+40||y<-40||y>height+40)continue;
    if(hselected===p.id){noFill();stroke(c.aux);strokeWeight(2);circle(x,y,p.size+12)}
    noStroke();fill(p.color?c[p.color]:c.ink);circle(x,y,p.size);
    if(hu.labels.checked()){
      textSize(13);textAlign(LEFT,BASELINE);fill(c.bg);stroke(c.bg);strokeWeight(3);
      const dx=p.id==='F2'?-25:9,dy=p.id==='V1'||p.id==='V2'?20:-10;
      text(p.label,x+dx,y+dy);noStroke();fill(c.ink);text(p.label,x+dx,y+dy);
    }
  }
  noStroke();fill(c.ink);textSize(12);textAlign(LEFT,TOP);text('x²/a² − y²/b² = 1',16,14);
  textAlign(RIGHT,TOP);text('t₁ = '+hp.t.toFixed(3),width-16,14);
}

// 7. INTERFACE E EVENTOS
function hgroup(parent,title){const d=createDiv().class('group').parent(parent);createElement('h2',title).parent(d);return d}
function hbutton(parent,label,fn,primary=false){const b=createButton(label).parent(parent).mousePressed(fn);if(primary)b.class('primary');return b}
function hcheck(parent,key,label,value){
  hu[key]=createCheckbox(' '+label,value).parent(parent);
  hu[key].changed(()=>{
    if(key==='aux') hsyncAuxiliarySelection();
    hrequest();
  });
}
function hsyncAuxiliarySelection(){
  const visible=hu.aux.checked();
  hu.object.elt.querySelector('option[value="A"]').disabled=!visible;
  if(!visible&&hselected==='A') hselect('');
}
function hselect(id){
  hselected=id;
  hu.object.value(id);
  if(!id) hu.selection.html('Clique em um ponto para inspecionar.');
  hrequest();
}
function hinput(parent,key,label,min,max,step){
  const row=createDiv().class('param').parent(parent);createSpan(label).parent(row);
  const slider=createSlider(min,max,hp[key],step).parent(row);slider.attribute('aria-label',label);
  const input=createInput(String(hp[key]),'number').parent(row);input.attribute('min',min);input.attribute('max',max);input.attribute('step',step);input.attribute('aria-label',label+' — valor numérico');
  hu[key]={slider,input};
  function commit(value,fromInput=false){
    if(value===''||!Number.isFinite(Number(value))||Number(value)<min||Number(value)>max){hu.message.html(label+': informe um valor entre '+min+' e '+max+'.');input.attribute('aria-invalid','true');return}
    hsettle();let v=Number(value);v=Math.round((v-min)/step)*step+min;hp[key]=Math.max(min,Math.min(max,v));slider.value(hp[key]);if(!fromInput)input.value(hp[key].toFixed(key==='t'?3:2));input.removeAttribute('aria-invalid');hu.message.html('');
    if(key==='a'||key==='b')hrebuild();else if(key==='t'){const dir=hphase<4?1:-1;hplaying=false;noLoop();hu.play.html('Reproduzir');hsetphase(dir);hupdate()}else hupdate();hlast=performance.now();hrequest();
  }
  slider.input(()=>commit(slider.value()));
  input.input(()=>{const v=input.value();if(v!==''&&Number.isFinite(Number(v))&&Number(v)>=min&&Number(v)<=max)commit(v,true)});
  input.changed(()=>commit(input.value()));
  input.elt.addEventListener('blur',()=>commit(input.value()));
}
function hinterface(workspace){
  const tools=createElement('section').class('tools').attribute('aria-label','Controles da hipérbole').parent(workspace);
  const math=hgroup(tools,'Modelo matemático');hinput(math,'a','a',.1,10,.1);hinput(math,'b','b',.1,10,.1);
  createDiv('a, b ∈ [0,1; 10] · passo 0,1 · unidades da construção').class('small').parent(math);
  const ani=hgroup(tools,'Animação');const actions=createDiv().class('row').parent(ani);hu.play=hbutton(actions,'Pausar',htoggle,true);hbutton(actions,'Reiniciar',hrestart);
  hinput(ani,'t','t₁',-2,2,.001);hinput(ani,'speed','×',.05,2,.05);
  createDiv('Ida e volta em [−2; 2]. Ajustar t₁ pausa a reprodução.').class('small').parent(ani);
  const view=hgroup(tools,'Visualização');let row;
  row=createDiv().class('row').parent(view);hbutton(row,'−',()=>hzoom(hc.zoom/1.25));hu.zoom=createSlider(.2,12,1,.01).parent(row);hu.zoom.style('width','110px');hu.zoom.attribute('aria-label','Zoom');hu.zoom.input(()=>hzoom(Number(hu.zoom.value())));hbutton(row,'+',()=>hzoom(hc.zoom*1.25));hu.zoomText=createSpan('1×').parent(row);
  row=createDiv().class('row').parent(view);hbutton(row,'Centralizar',hhome);hbutton(row,'Ajustar construção',hfit);hbutton(row,'PNG',hexport);
  hbutton(view,'Restaurar configuração inicial',hrestore);
  const layers=hgroup(tools,'Camadas');const lr=createDiv().class('row').parent(layers);
  for(const [k,label,v] of [['axes','Eixos',true],['grid','Grade',false],['labels','Rótulos',true],['asym','Assíntotas',false],['direct','Diretrizes',true],['aux','Auxiliar A e PA',true],['pf1','PF₁',true],['pf2','PF₂',false],['trail','Trecho percorrido',false]])hcheck(lr,k,label,v);
  hu.message=createDiv().class('error').parent(hroot);hu.message.attribute('role','status');
  const panel=createDiv().class('panel').parent(hroot);createElement('h2','Parâmetros e resultados').parent(panel);hu.metrics=createDiv().class('metrics').parent(panel);hu.checks=createDiv().class('checks').parent(panel);const selection=createDiv().class('selection').parent(panel);
  const selectionRow=createDiv().class('row').parent(selection);
  createElement('label','Inspecionar objeto').attribute('for','hyp-object').parent(selectionRow);
  hu.object=createSelect().id('hyp-object').parent(selectionRow);
  for(const [label,id] of [['Nenhum',''],['Ponto P','P'],['Auxiliar A','A'],['Foco F₁','F1'],['Foco F₂','F2'],['Vértice V₁','V1'],['Vértice V₂','V2'],['Origem O','O']]){
    hu.object.option(label);
    hu.object.elt.options[hu.object.elt.options.length-1].value=id;
  }
  hu.object.changed(()=>hselect(hu.object.value()));
  hu.selection=createDiv('Clique em um ponto para inspecionar.').parent(selection);
  const lesson=createDiv().class('lesson').parent(hroot);createElement('h2','Duas definições, uma mesma curva').parent(lesson);
  createDiv('x²/a² − y²/b² = 1 &nbsp; · &nbsp; c² = a² + b² &nbsp; · &nbsp; e = c/a > 1').class('formula').parent(lesson);
  createP('A hipérbole tem centro O, vértices (±a, 0), focos (±c, 0), assíntotas y = ±(b/a)x e diretrizes x = ±a²/c. O ponto P = (a cosh t₁, b sinh t₁) permanece no ramo direito. O ponto A = (a²/c, b sinh t₁) é sua projeção perpendicular na diretriz direita.').parent(lesson);
  createDiv('PF₂ − PF₁ = 2a &nbsp; · &nbsp; PF₁/PA = c/a = e').class('formula').parent(lesson);
  createP('t₁ é um parâmetro hiperbólico adimensional, sem significado de tempo físico. Nesta adaptação, velocidade 1× corresponde a 8 s por travessia; 0,2× corresponde a 40 s. A equivalência exata com a velocidade do Desmos não foi calibrada. Zoom, arrasto e centralização modificam apenas a câmera. O passo manual de t₁ é 0,001.').class('small').parent(lesson);
  createElement('h2','Propostas de exploração').parent(lesson);
  const activities=createDiv().class('activities').parent(lesson);
  for(const [title,body] of [
    ['1. Diferença focal','Ative PF₂, pause e varie t₁ de −2 a 2. Compare PF₂ − PF₁ com 2a. Mude a e verifique qual constante se altera.'],
    ['2. Razão foco–diretriz','Exiba A e PA. Varie t₁ mantendo a e b. Observe que PF₁ e PA mudam, mas PF₁/PA permanece igual a e.'],
    ['3. Abertura e excentricidade','Ative as assíntotas. Fixe a e aumente b. Investigue e = √(1 + (b/a)²) e a inclinação b/a. Use Ajustar construção se necessário.'],
    ['4. Escala e forma','Compare (a,b) = (1,2) e (2,4), usando os campos numéricos. Observe a mesma excentricidade e inclinação, com comprimentos duplicados.']
  ]){const d=createDiv().parent(activities);createElement('h3',title).parent(d);createP(body).parent(d)}
  createDiv('Base: <a href="https://www.desmos.com/calculator/c0cc9b2acb?lang=pt-BR" target="_blank" rel="noopener">construção no Desmos</a> · <a href="sketch.js" download="Hiperbole_Explorador.js">Baixar sketch p5.js completo</a>').class('footer').parent(hroot);
}
function hfmt(x){return x.toLocaleString('pt-BR',{maximumFractionDigits:6})}
function hreadouts(){
  hu.t.slider.value(hp.t);if(document.activeElement!==hu.t.input.elt)hu.t.input.value(hp.t.toFixed(3));
  const now=performance.now();if(hplaying&&now-hpanelStamp<100)return;hpanelStamp=now;
  const metrics=[['Distância focal c',hm.c],['Excentricidade e',hm.e],['PF₁',hd.r1],['PF₂',hd.r2],['Distância PA',hd.pa],['Diferença PF₂ − PF₁',hd.r2-hd.r1],['Razão PF₁/PA',hd.ev],['Parâmetro t₁',hp.t]];
  hu.metrics.html(metrics.map(([label,value])=>'<div class="metric"><span>'+label+'</span><strong>'+hfmt(value)+'</strong></div>').join(''));
  hu.checks.html('Verificações: (PF₂ − PF₁)/(2a) = <b>'+hfmt(hd.q)+'</b> · |PF₁/PA − e| = '+Math.abs(hd.ev-hm.e).toExponential(2)+' · resíduo da equação = '+Math.abs(hd.res).toExponential(2)+'<br>'+(hplaying?'Reproduzindo':'Pausado')+' · sentido '+(hphase<4?'crescente':'decrescente')+' · velocidade '+hfmt(hp.speed)+'× · comprimentos sem unidade física definida.');
  if(hselected){const o=hobjects().find(p=>p.id===hselected);let extra=o.id==='P'?' · PF₁ = '+hfmt(hd.r1)+' · PF₂ = '+hfmt(hd.r2):o.id==='A'?' · x = a²/c · PA = '+hfmt(hd.pa):o.id.startsWith('F')?' · c = √(a²+b²)':o.id.startsWith('V')?' · |x| = a':' · centro da hipérbole';hu.selection.html('<b>'+o.label+'</b> = ('+hfmt(o.x)+'; '+hfmt(o.y)+')'+extra)}
}
function hrestore(){
  hp={a:HYP.a,b:HYP.b,t:HYP.t,speed:HYP.speed};
  for(const k of ['a','b','t','speed']){hu[k].slider.value(hp[k]);hu[k].input.value(hp[k])}
  for(const [k,v] of Object.entries({axes:true,grid:false,labels:true,asym:false,direct:true,aux:true,pf1:true,pf2:false,trail:false}))hu[k].checked(v);
  hu.message.html('');for(const k of ['a','b','t','speed'])hu[k].input.removeAttribute('aria-invalid');hsyncAuxiliarySelection();hselect('');hrebuild();hsetphase(-1);hhome();hplaying=true;hu.play.html('Pausar');hlast=performance.now();loop();
}
function hexport(){hrender();saveCanvas(hcanvas,'hiperbole','png')}
function hsize(){const w=Math.max(1,hhost.elt.clientWidth);return {w,h:Math.max(330,Math.min(650,Math.round(windowHeight*.63)))}}
function windowResized(){
  if(!hcanvas)return;
  const s=hsize();
  if(s.w===width&&s.h===height)return;
  const old=width;
  resizeCanvas(s.w,s.h,true);
  hc.base*=width/old;
  hrequest();
}
function mousePressed(event){if(event&&event.target!==hcanvas.elt)return;hcanvas.elt.focus({preventScroll:true});hdrag={x:mouseX,y:mouseY,cx:hc.x,cy:hc.y};hmoved=false;}
function mouseDragged(){if(!hdrag)return;if(Math.hypot(mouseX-hdrag.x,mouseY-hdrag.y)>3)hmoved=true;hc.x=hdrag.cx-(mouseX-hdrag.x)/hs();hc.y=hdrag.cy+(mouseY-hdrag.y)/hs();hrequest();return false}
function mouseReleased(){if(!hdrag)return;if(!hmoved){let best=14,id='';for(const o of hobjects()){if(o.id==='A'&&!hu.aux.checked())continue;const d=Math.hypot(mouseX-hx(o.x),mouseY-hy(o.y));if(d<best){best=d;id=o.id}}hselect(id)}hdrag=null}
function mouseWheel(e){if(e.target!==hcanvas.elt)return;hzoom(hc.zoom*Math.exp(-e.deltaY*.001),mouseX,mouseY);return false}
function keyPressed(){if(document.activeElement!==hcanvas.elt)return;const step=40/hs();if(keyCode===LEFT_ARROW)hc.x-=step;else if(keyCode===RIGHT_ARROW)hc.x+=step;else if(keyCode===UP_ARROW)hc.y+=step;else if(keyCode===DOWN_ARROW)hc.y-=step;else if(key==='c'||key==='C')hhome();else return;hrequest();return false}
