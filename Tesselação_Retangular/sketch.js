// RETÂNGULOS NO DISCO DE POINCARÉ — sketch completo em p5.js.
// Base: https://editor.p5js.org/ppbr/sketches/UhYR7b2hj
// O modelo de subdivisão, randomização, rotação e projeção foi preservado.
// Dependência: apenas p5.js (modo global). Cole em sketch.js.

// 1. CONSTANTES E ESTADOS
const PLANO_W=900,PLANO_H=840;
const INITIAL={depth:6,margin:.25,scale:4,rotation:0,seed:10};
let pc={...INITIAL},semente=10,folhas=[],rodadaCores=0;
let ui={},page,host,artCanvas;
let viewCamera={zoom:1,x:0,y:0},dragState=null,moved=false;
let selectedId=-1,hitIds=[],hitIndex=0,paint=[],cacheRevision=0,partitionRevision=0;
let stats={samples:0,maxRadius:0,area:0};
// Paleta alternativa: âmbar, coral, violeta e marfim.
const AURORA=['#F5B544','#ED7548','#E45167','#A44F9C','#6751B8','#F4DDB3'];
const CLASSIC=['#e74034','#efbd27','#2673b9','#f5ead1','#33383d'];

function setup(){
 createElement('style',`
 *{box-sizing:border-box}body{margin:0;font-family:Arial,sans-serif;background:#101619;color:#edf3f1}.explorer{max-width:1456px;margin:auto;padding:28px 28px 48px}
 .kicker{font-size:11px;letter-spacing:2px;color:#78b8ab;font-weight:bold}h1{font:normal clamp(27px,3.7vw,43px) Georgia,serif;margin:8px 0 12px}.intro{max-width:860px;line-height:1.6;color:#b6c6c3;font-size:15px;margin-bottom:20px}
 .canvas-host{border:1px solid #354443;border-radius:9px;overflow:hidden;background:#0c0c0c}.canvas-host canvas{display:block;touch-action:none}.hint{font-size:12px;color:#a5b9b5;line-height:1.5;margin:10px 0 20px}
 .controls{display:grid;grid-template-columns:1.05fr 1fr 1fr;gap:14px}.card,.results,.lesson{background:#192326;border:1px solid #334446;border-radius:9px;padding:18px}.card h2,.results h2{font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#9bb5ae;margin:0 0 16px}.param{display:grid;grid-template-columns:1fr 68px;gap:6px 10px;align-items:center;margin:13px 0}.param label{grid-column:1/-1;font-size:13px}.param input[type=range]{width:100%;accent-color:#80bdb0}.row{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:11px 0}
 input[type=number],select{min-width:0;max-width:100%;border:1px solid #4b6062;border-radius:5px;background:#111b1e;color:#f0f5f3;padding:7px;font:inherit;font-size:13px}button{border:1px solid #4b6062;border-radius:5px;background:#243438;color:#f0f5f3;padding:8px 11px;font-size:13px;cursor:pointer}button:hover{background:#344d51}button.primary{background:#78b5a6;color:#102320;border-color:#78b5a6}label{font-size:13px}.note{font-size:12px;line-height:1.6;color:#aec0bd}.message{font-size:13px;color:#ffbca2;min-height:20px;padding:8px 0}
 .layers{margin-top:14px}.results{margin-top:8px}.metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}.metric{border-left:2px solid #6c9189;padding-left:12px}.metric span{font-size:12px;color:#abc0ba;display:block;margin-bottom:6px}.metric strong{font-weight:normal;font-size:20px;font-variant-numeric:tabular-nums}.selection{border-top:1px solid #35484b;margin-top:16px;padding-top:13px;font-size:13px;line-height:1.8}.lesson{margin-top:18px;line-height:1.7}.lesson h2{font:26px Georgia,serif;margin:0 0 10px}.formula{font:20px Georgia,serif;background:#111b1e;padding:15px;border-radius:5px;margin:13px 0}.activities{display:grid;grid-template-columns:1fr 1fr;gap:20px}.activities h3{font-size:15px;margin-bottom:6px}.activities p{font-size:14px;color:#b5c7c3;margin:0}.footer{margin-top:20px;font-size:12px;color:#a7bbb6}.footer a{color:inherit}
 body.light{background:#f4f2eb;color:#253431}.light .card,.light .results,.light .lesson{background:white;border-color:#d2d9d4}.light h2,.light .intro,.light .note,.light .hint,.light .metric span,.light .activities p,.light .footer{color:#586e66}.light .formula{background:#f0f4ef}.light .selection{border-color:#d6dfd9}.light input[type=number],.light select{background:white;color:#263d34;border-color:#bccbc2}.light .message{color:#a13e22}
 @media(max-width:900px){.controls{grid-template-columns:1fr 1fr}.controls .card:last-child{grid-column:1/-1}.metrics{grid-template-columns:1fr 1fr}}
 @media(max-width:550px){.explorer{padding:20px 12px}.controls,.activities{grid-template-columns:1fr}.controls .card:last-child{grid-column:auto}.card{padding:14px}}
 `);
 page=createDiv().class('explorer');
 createDiv('MATEMÁTICA VISUAL · PROJEÇÃO RADIAL').class('kicker').parent(page);
 createElement('h1','Tesselação retangular').parent(page);
 createP('Uma composição de retângulos de diferentes tamanhos, transformada em curvas dentro do disco. Explore os cortes, a rotação local e a aproximação à fronteira.').class('intro').parent(page);
 host=createDiv().class('canvas-host').parent(page);const sz=canvasDimensions();artCanvas=createCanvas(sz.w,sz.h);artCanvas.parent(host);pixelDensity(1);colorMode(RGB,255,255,255,255);strokeJoin(ROUND);
 artCanvas.elt.tabIndex=0;artCanvas.elt.setAttribute('aria-label','Grade retangular projetada no disco. Arraste para deslocar; clique em uma peça para selecionar.');
 createDiv('Clique em uma peça para inspecionar · arraste para deslocar · roda para ampliar · setas deslocam a câmera · C centraliza · compare o plano com sua projeção').class('hint').parent(page);
 makeInterface();noLoop();rebuildPartition();
}

// 2. CONSTRUÇÃO — sorteios do p5.js iguais aos da referência
function rebuildPartition(){
 semente=pc.seed;folhas=[];randomSeed(semente);
 subdividir(-PLANO_W/2,-PLANO_H/2,PLANO_W,PLANO_H,pc.depth,0);
 randomSeed(semente+32491);for(let i=0;i<folhas.length;i++){folhas[i].giro=random(-1,1);folhas[i].id=i;}
 rodadaCores=0;colorir(semente+7919);partitionRevision++;selectedId=-1;hitIds=[];projetar();
}

function subdividir(
  x,
  y,
  w,
  h,
  nivel,
  orientacao
) {

  if (w <= 0 || h <= 0) {
    return;
  }


  // Caso base.

  if (
    nivel <= 0 ||
    w < 6 ||
    h < 6
  ) {

    folhas.push({
      x,
      y,
      w,
      h,
      cor: null,
      curva: []
    });

    return;
  }


  const m = pc.margin;

  const fracao = random(0.1, 0.9);


  // ===================================================
  // CORTE HORIZONTAL
  // ===================================================

  if (orientacao === 0) {

    const h1 = h * fracao;


    // Interrompe a subdivisão quando a margem
    // não cabe nas peças que seriam produzidas.

    if (
      w <= 2 * m ||
      Math.min(h1, h - h1) <= 2 * m
    ) {

      folhas.push({
        x,
        y,
        w,
        h,
        cor: null,
        curva: []
      });

      return;
    }


    // Peça superior.

    subdividir(
      x + m,
      y + m,
      w - 2 * m,
      h1 - 2 * m,
      nivel - 1,
      1
    );


    // Peça inferior.

    subdividir(
      x + m,
      y + h1 + m,
      w - 2 * m,
      h - h1 - 2 * m,
      nivel - 1,
      1
    );

  }


  // ===================================================
  // CORTE VERTICAL
  // ===================================================

  else {

    const w1 = w * fracao;


    if (
      h <= 2 * m ||
      Math.min(w1, w - w1) <= 2 * m
    ) {

      folhas.push({
        x,
        y,
        w,
        h,
        cor: null,
        curva: []
      });

      return;
    }


    // Peça esquerda.

    subdividir(
      x + m,
      y + m,
      w1 - 2 * m,
      h - 2 * m,
      nivel - 1,
      0
    );


    // Peça direita.

    subdividir(
      x + w1 + m,
      y + m,
      w - w1 - 2 * m,
      h - 2 * m,
      nivel - 1,
      0
    );

  }
}


// =====================================================
// PALETA BAUHAUS — RGB
//
// O canal verde 450 da paleta fornecida
// é limitado a 255 no modo RGB utilizado.
// =====================================================

function randomBauhausColor() {

  const c1 = color(
    150,
    10,
    200
  );

  const c2 = color(
    10,
    255,
    250
  );

  const c3 = color(
    250,
    60,
    20
  );


  let selectedColor;

  if (random() < 0.5) {

    selectedColor = lerpColor(
      c1,
      c2,
      random()
    );

  } else {

    selectedColor = lerpColor(
      c2,
      c3,
      random()
    );

  }


  selectedColor.setAlpha(
    constrain(
      randomGaussian(200, 25),
      50,
      255
    )
  );

  return selectedColor;
}


function colorir(base) {

  randomSeed(base);

  for (const f of folhas) {

    f.cor = randomBauhausColor();

  }
}


// =====================================================
// PROJEÇÃO RADIAL
//
// O plano de origem está centrado em (0, 0).
// As coordenadas devolvidas pertencem ao disco unitário.
// =====================================================

function pontoNoDisco(x, y, escala) {

  const distancia = Math.hypot(x, y);


  // Evita divisão por zero na origem.

  if (distancia < 1e-12) {

    return {
      x: 0,
      y: 0
    };

  }


  const rho =
    escala * distancia / (PLANO_W / 2);

  const fator =
    Math.tanh(rho / 2) / distancia;


  return {
    x: x * fator,
    y: y * fator
  };
}


// =====================================================
// ROTAÇÃO NO PLANO E PROJEÇÃO DAS BORDAS
// =====================================================

function projetar() {

  const escala = pc.scale;

  const rotacaoMaxima = pc.rotation;


  for (const f of folhas) {

    f.curva = [];


    // Ângulo local de cada peça.
    // O fator f.giro permanece estável.

    const angulo =
      f.giro * rotacaoMaxima;

    const c = Math.cos(angulo);
    const s = Math.sin(angulo);


    // Centro do retângulo no plano.

    const cx = f.x + f.w / 2;
    const cy = f.y + f.h / 2;


    // Vértices em coordenadas locais.

    const locais = [
      [-f.w / 2, -f.h / 2],
      [ f.w / 2, -f.h / 2],
      [ f.w / 2,  f.h / 2],
      [-f.w / 2,  f.h / 2]
    ];


    // Rotação seguida de translação para o centro.
    //
    // x' = cx + x cos(a) - y sin(a)
    // y' = cy + x sin(a) + y cos(a)

    const cantos = locais.map(([x, y]) => [

      cx + c * x - s * y,

      cy + s * x + c * y

    ]);

    f.cantos = cantos;


    // Amostra cada lado já rotacionado.

    for (let lado = 0; lado < 4; lado++) {

      const a = cantos[lado];

      const b = cantos[
        (lado + 1) % 4
      ];


      const comprimento = Math.hypot(
        b[0] - a[0],
        b[1] - a[1]
      );


      // Número limitado de amostras por lado.

      const n = Math.min(
        640,
        Math.max(
          2,
          Math.ceil(
            comprimento * escala /
            (450 * 0.025)
          )
        )
      );


      for (let i = 0; i < n; i++) {

        const t = i / n;

        const x =
          a[0] + (b[0] - a[0]) * t;

        const y =
          a[1] + (b[1] - a[1]) * t;


        f.curva.push(
          pontoNoDisco(x, y, escala)
        );

      }
    }
  }

  cacheRevision++;
  updateGeometryStats();
  buildPaint();
  requestScene();
}


// 4. CACHE CROMÁTICO E ESTATÍSTICAS
function buildPaint(){
 const palette=ui.palette?ui.palette.value():'Aurora — âmbar e violeta',opacity=ui.opacity?Number(ui.opacity.value()):255;
 paint=folhas.map((f,i)=>{let rgb;if(palette==='Aurora — âmbar e violeta'){const index=((Math.imul(i+1,2654435761)^Math.imul(pc.seed+rodadaCores,1597334677))>>>0)%AURORA.length;rgb=color(AURORA[index]).levels.slice();rgb[3]=f.cor.levels[3];}else if(palette==='Bauhaus clássica')rgb=color(CLASSIC[(i*7+pc.seed+rodadaCores)%CLASSIC.length]).levels;else if(palette==='Monocromática')rgb=[74,188,179,210];else rgb=f.cor.levels;return [rgb[0],rgb[1],rgb[2],rgb[3]*opacity/255]});
}
function updateGeometryStats(){
 stats={samples:0,maxRadius:0,area:0};for(const f of folhas){stats.area+=f.w*f.h;stats.samples+=f.curva.length;for(const p of f.curva)stats.maxRadius=Math.max(stats.maxRadius,Math.hypot(p.x,p.y))}
}
function newColors(){rodadaCores++;colorir(pc.seed+100003+rodadaCores-1);buildPaint();requestScene()}

// 5. COORDENADAS E CÂMERA — nunca alteram cortes ou projeção
function panels(){const compare=ui.mode.value()==='Comparar';if(compare){const vertical=width<720;return vertical?[{x:0,y:0,w:width,h:height/2,type:'Plano'},{x:0,y:height/2,w:width,h:height/2,type:'Disco'}]:[{x:0,y:0,w:width/2,h:height,type:'Plano'},{x:width/2,y:0,w:width/2,h:height,type:'Disco'}]}
 return [{x:0,y:0,w:width,h:height,type:ui.mode.value()==='Plano'?'Plano':'Disco'}]}
function paneScale(v){return Math.min(v.w,v.h)*.45*viewCamera.zoom}
function screenPoint(v,x,y){const s=paneScale(v);return {x:v.x+v.w/2+(x-viewCamera.x)*s,y:v.y+v.h/2+(y-viewCamera.y)*s}}
function localPoint(v,x,y){const s=paneScale(v);return {x:(x-v.x-v.w/2)/s+viewCamera.x,y:(y-v.y-v.h/2)/s+viewCamera.y}}
function activePane(x,y){return panels().find(v=>x>=v.x&&x<=v.x+v.w&&y>=v.y&&y<=v.y+v.h)}
function resetCamera(){viewCamera={zoom:1,x:0,y:0};syncZoom();requestScene()}
function zoomCamera(z,x,y){const v=x===undefined?panels().slice(-1)[0]:activePane(x,y);if(!v)return;if(x===undefined){x=v.x+v.w/2;y=v.y+v.h/2}const a=localPoint(v,x,y);viewCamera.zoom=Math.max(.35,Math.min(8,z));const b=localPoint(v,x,y);viewCamera.x+=a.x-b.x;viewCamera.y+=a.y-b.y;syncZoom();requestScene()}
function syncZoom(){ui.zoom.value(viewCamera.zoom);ui.zoomValue.html(viewCamera.zoom.toFixed(2)+'×')}

// 6. RENDERIZAÇÃO SOB DEMANDA
function requestScene(){redraw()}
function draw(){if(!ui.mode)return;const dark=ui.theme.value()==='Fundo Preto';background(dark?12:248);
 for(const v of panels())drawPane(v,dark);updatePanel();}
function drawPane(v,dark){
 const ctx=drawingContext;ctx.save();ctx.beginPath();ctx.rect(v.x,v.y,v.w,v.h);ctx.clip();
 const center=screenPoint(v,0,0),s=paneScale(v),ink=dark?'#ededed':'#26332e';
 if(v.type==='Disco'){noStroke();fill(dark?23:235);circle(center.x,center.y,2*s)}
 if(ui.rings.checked()&&v.type==='Disco'){
  noFill();stroke(dark?'#3c5351':'#baccc3');strokeWeight(.7);
  for(const rho of [1,2,3,4]){const r=Math.tanh(rho/2);circle(center.x,center.y,2*s*r)}
  line(center.x-s,center.y,center.x+s,center.y);line(center.x,center.y-s,center.x,center.y+s);
 }
 for(let i=0;i<folhas.length;i++){
  const f=folhas[i];fill(...paint[i]);if(ui.edges.checked()){stroke(dark?230:30);strokeWeight(Number(ui.weight.value()))}else noStroke();
  beginShape();if(v.type==='Plano'){for(const p of f.cantos){const q=screenPoint(v,p[0]/450,p[1]/450);vertex(q.x,q.y)}}else{for(const p of f.curva){const q=screenPoint(v,p.x,p.y);vertex(q.x,q.y)}}endShape(CLOSE);
 }
 if(selectedId>=0&&folhas[selectedId]){
  const f=folhas[selectedId];noFill();stroke('#fff059');strokeWeight(3);beginShape();
  const points=v.type==='Plano'?f.cantos.map(p=>({x:p[0]/450,y:p[1]/450})):f.curva;
  for(const p of points){const q=screenPoint(v,p.x,p.y);vertex(q.x,q.y)}endShape(CLOSE);
  const cx=f.x+f.w/2,cy=f.y+f.h/2,cp=v.type==='Plano'?{x:cx/450,y:cy/450}:pontoNoDisco(cx,cy,pc.scale),q=screenPoint(v,cp.x,cp.y);
  noStroke();fill('#fff059');circle(q.x,q.y,7);
 }
 if(ui.vertices.checked()){noStroke();fill(ink);for(const f of folhas)for(const p of f.cantos){const d=v.type==='Plano'?{x:p[0]/450,y:p[1]/450}:pontoNoDisco(p[0],p[1],pc.scale),q=screenPoint(v,d.x,d.y);circle(q.x,q.y,3)}}
 if(v.type==='Disco'&&ui.boundary.checked()){noFill();stroke(ink);strokeWeight(1.5);circle(center.x,center.y,2*s)}
 ctx.restore();noStroke();fill(dark?'#dbe8e2':'#354940');textFont('Arial');textSize(12);textAlign(LEFT,TOP);text(v.type==='Plano'?'PLANO · antes da projeção':'DISCO · r = tanh(ρ/2)',v.x+16,v.y+14);
 if(panels().length===2){stroke(dark?'#354443':'#c9d5ce');strokeWeight(1);if(width<720)line(0,height/2,width,height/2);else line(width/2,0,width/2,height)}
}

// 7. SELEÇÃO — inversão radial e teste no retângulo de origem
function inverseDisk(x,y){const r=Math.hypot(x,y);if(r>=1)return null;if(r<1e-12)return {x:0,y:0};const fac=450*2*Math.atanh(r)/(pc.scale*r);return {x:x*fac,y:y*fac}}
function pickPieces(x,y){const v=activePane(x,y);if(!v)return [];const q=localPoint(v,x,y);const p=v.type==='Plano'?{x:q.x*450,y:q.y*450}:inverseDisk(q.x,q.y);if(!p)return [];
 const hits=[];for(let i=folhas.length-1;i>=0;i--){const f=folhas[i],a=f.giro*pc.rotation,c=Math.cos(a),s=Math.sin(a),dx=p.x-f.x-f.w/2,dy=p.y-f.y-f.h/2;const lx=c*dx+s*dy,ly=-s*dx+c*dy;if(Math.abs(lx)<=f.w/2+1e-7&&Math.abs(ly)<=f.h/2+1e-7)hits.push(i)}return hits;}
function cycleSelection(){if(hitIds.length>1){hitIndex=(hitIndex+1)%hitIds.length;selectedId=hitIds[hitIndex];requestScene()}}
function updatePanel(){
 const fmt=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:3});
 const metrics=[['Peças',folhas.length],['Amostras nas bordas',stats.samples],['Maior raio amostrado',stats.maxRadius.toFixed(8).replace('.',',')],['Semente',pc.seed]];
 ui.metrics.html(metrics.map(([k,v])=>'<div class="metric"><span>'+k+'</span><strong>'+v+'</strong></div>').join(''));
 ui.summary.html('Profundidade '+pc.depth+' · margem '+fmt(pc.margin)+' · escala radial '+fmt(pc.scale)+' · rotação máxima '+fmt(pc.rotation)+' rad. Todas as bordas amostradas estão '+(stats.maxRadius<1?'dentro do disco (r < 1).':'no limite numérico do disco.')+' A câmera não modifica a composição.');
 if(selectedId<0){ui.selection.html('Selecione uma peça no plano ou no disco para comparar suas propriedades.');ui.cycle.attribute('disabled','');return}
 const f=folhas[selectedId],cx=f.x+f.w/2,cy=f.y+f.h/2,cp=pontoNoDisco(cx,cy,pc.scale),rho=pc.scale*Math.hypot(cx,cy)/450;
 ui.selection.html('<b>Peça '+(f.id+1)+'</b> · largura '+fmt(f.w)+' · altura '+fmt(f.h)+' · área no plano '+fmt(f.w*f.h)+' u²<br>Centro no plano: ('+fmt(cx)+'; '+fmt(cy)+') · ângulo local '+fmt(f.giro*pc.rotation)+' rad<br>Imagem do centro: ('+fmt(cp.x)+'; '+fmt(cp.y)+') · r = '+fmt(Math.hypot(cp.x,cp.y))+' · ρ = '+fmt(rho)+'<br>'+hitIds.length+' peça(s) sob o ponto clicado. A imagem do centro não é, em geral, o centroide da peça projetada.');
 if(hitIds.length>1)ui.cycle.removeAttribute('disabled');else ui.cycle.attribute('disabled','');
}

// 8. INTERFACE — controles logo abaixo do canvas
function card(parent,title){const c=createDiv().class('card').parent(parent);createElement('h2',title).parent(c);return c}
function buttonAt(parent,label,fn,primary=false){const b=createButton(label).parent(parent).mousePressed(fn);if(primary)b.class('primary');return b}
function param(parent,key,label,min,max,step,action){
 const row=createDiv().class('param').parent(parent);createElement('label',label).parent(row);const sl=createSlider(min,max,pc[key],step).parent(row);sl.attribute('aria-label',label);const inp=createInput(String(pc[key]),'number').parent(row);for(const [k,v] of Object.entries({min,max,step}))inp.attribute(k,v);inp.attribute('aria-label',label+' — valor');ui[key]={slider:sl,input:inp};
 function commit(value,typing=false){const n=Number(value);if(value===''||!Number.isFinite(n)||n<min||n>max){ui.message.html(label+': informe um valor entre '+min+' e '+max+'.');inp.attribute('aria-invalid','true');return}pc[key]=Math.max(min,Math.min(max,min+Math.round((n-min)/step)*step));sl.value(pc[key]);if(!typing)inp.value(Number(pc[key].toFixed(4)));inp.removeAttribute('aria-invalid');ui.message.html('');action()}
 sl.input(()=>commit(sl.value()));inp.input(()=>{const v=inp.value();if(v!==''&&Number.isFinite(Number(v))&&Number(v)>=min&&Number(v)<=max)commit(v,true)});inp.changed(()=>commit(inp.value()));inp.elt.addEventListener('blur',()=>commit(inp.value()));
}
function check(parent,key,label,value){ui[key]=createCheckbox(' '+label,value).parent(parent);ui[key].changed(requestScene)}
function makeInterface(){
 const controls=createDiv().class('controls').parent(page);
 const a=card(controls,'01 · Composição no plano');param(a,'depth','Profundidade',1,10,1,rebuildPartition);param(a,'margin','Margem no plano',.25,5,.25,rebuildPartition);param(a,'seed','Semente',0,1000000,1,rebuildPartition);
 const rowA=createDiv().class('row').parent(a);buttonAt(rowA,'Nova composição',()=>{pc.seed=pc.seed>=1000000?0:pc.seed+1;ui.seed.slider.value(pc.seed);ui.seed.input.value(pc.seed);rebuildPartition()},true);buttonAt(rowA,'Novas cores',newColors);
 const b=card(controls,'02 · Transformação radial');param(b,'scale','Escala radial',.5,8,.1,projetar);param(b,'rotation','Rotação local máxima (rad)',0,.45,.01,projetar);
 createDiv('As rotações usam fatores fixos por peça. Alterar a rotação ou a escala não sorteia novos cortes.').class('note').parent(b);
 const modes=createDiv().class('row').parent(b);ui.mode=createSelect().parent(modes);for(const s of ['Disco','Plano','Comparar'])ui.mode.option(s);ui.mode.attribute('aria-label','Modo de visualização');ui.mode.changed(requestScene);
 const c=card(controls,'03 · Aparência e câmera');let row=createDiv().class('row').parent(c);ui.theme=createSelect().parent(row);for(const s of ['Fundo Preto','Fundo Claro'])ui.theme.option(s);ui.theme.attribute('aria-label','Fundo');ui.theme.changed(()=>{document.body.classList.toggle('light',ui.theme.value()==='Fundo Claro');requestScene()});ui.palette=createSelect().parent(row);for(const s of ['Aurora — âmbar e violeta','Bauhaus da referência','Bauhaus clássica','Monocromática'])ui.palette.option(s);ui.palette.attribute('aria-label','Paleta');ui.palette.changed(()=>{buildPaint();requestScene()});
 const w=createDiv().class('row').parent(c);createSpan('Traço').parent(w);ui.weight=createSlider(.3,3,.65,.05).parent(w);ui.weight.style('width','120px');ui.weight.attribute('aria-label','Espessura do contorno');ui.weight.input(requestScene);
 const o=createDiv().class('row').parent(c);createSpan('Opacidade').parent(o);ui.opacity=createSlider(30,255,255,1).parent(o);ui.opacity.style('width','120px');ui.opacity.attribute('aria-label','Opacidade');ui.opacity.input(()=>{buildPaint();requestScene()});
 row=createDiv().class('row').parent(c);buttonAt(row,'−',()=>zoomCamera(viewCamera.zoom/1.25));ui.zoom=createSlider(.35,8,1,.01).parent(row);ui.zoom.style('width','100px');ui.zoom.attribute('aria-label','Zoom');ui.zoom.input(()=>zoomCamera(Number(ui.zoom.value())));buttonAt(row,'+',()=>zoomCamera(viewCamera.zoom*1.25));ui.zoomValue=createSpan('1×').parent(row);
 row=createDiv().class('row').parent(c);buttonAt(row,'Centralizar',resetCamera);buttonAt(row,'Salvar PNG',()=>{draw();saveCanvas(artCanvas,'retangulos-poincare','png')});buttonAt(row,'Restaurar',restoreAll);
 const layers=createDiv().class('card layers').parent(page);const lr=createDiv().class('row').parent(layers);for(const [key,label,value] of [['edges','Contornos',true],['boundary','Fronteira do disco',true],['vertices','Vértices',false],['rings','Anéis de referência',false]])check(lr,key,label,value);
 ui.message=createDiv().class('message').parent(page);ui.message.attribute('role','status');
 const results=createDiv().class('results').parent(page);createElement('h2','Composição e peça selecionada').parent(results);ui.metrics=createDiv().class('metrics').parent(results);ui.summary=createP().class('note').parent(results);ui.selection=createDiv().class('selection').parent(results);ui.cycle=buttonAt(results,'Alternar peças sobrepostas',cycleSelection);
 const lesson=createDiv().class('lesson').parent(page);createElement('h2','Do plano ao interior do disco').parent(lesson);
 createP('A grade começa em um domínio de 900 × 840 unidades. Cortes horizontais e verticais alternados, em frações aleatórias entre 0,1 e 0,9, produzem retângulos de diferentes tamanhos. A subdivisão para ao atingir a profundidade escolhida, uma dimensão menor que 6 ou a falta de espaço para a margem.').parent(lesson);
 createDiv('ρ = escala · √(x² + y²) / 450 &nbsp; · &nbsp; r = tanh(ρ/2)').class('formula').parent(lesson);
 createP('Cada retângulo é rotacionado em torno de seu centro antes da projeção. Pontos na mesma direção radial permanecem alinhados com a origem; a distância euclidiana na imagem satisfaz r < 1. A fronteira r = 1 corresponde a ρ → ∞ e nunca é atingida por um ponto finito. Os anéis de referência indicam ρ = 1, 2, 3 e 4 no disco unitário.').parent(lesson);
 createP('As peças são imagens radiais de retângulos euclidianos: suas bordas não são, em geral, geodésicas hiperbólicas, nem seus ângulos necessariamente retos no disco. A transformação não é uma isometria do plano euclidiano. Rotações locais podem gerar sobreposições no plano e no disco; não há um algoritmo de encaixe sem colisões. As coordenadas verticais seguem a convenção do código de referência: y cresce para baixo.').class('note').parent(lesson);
 const acts=createDiv().class('activities').parent(lesson);for(const [title,body] of [
 ['1. Cortes e diversidade','Fixe a semente e varie a profundidade. Compare a quantidade de peças com 2ⁿ e identifique por que o processo pode parar antes.'],
 ['2. Aproximação à fronteira','No modo Comparar, varie a escala de 0,5 a 8. Selecione uma peça e observe a mudança de r sem alterar largura, altura e centro no plano.'],
 ['3. Rotação e sobreposição','Fixe a composição e aumente a rotação. Observe que os cortes permanecem iguais. Clique em regiões sobrepostas e alterne as peças selecionadas.'],
 ['4. Modelo ou câmera?','Selecione uma peça e modifique zoom, arrasto, paleta e opacidade. Verifique que os dados geométricos não mudam; depois compare com uma mudança na escala radial.']
 ]){const d=createDiv().parent(acts);createElement('h3',title).parent(d);createP(body).parent(d)}
 createDiv('Base: <a href="https://editor.p5js.org/ppbr/sketches/UhYR7b2hj" target="_blank" rel="noopener">código original em p5.js</a> · <a href="sketch.js" download="Retangulos_Disco_Poincare.js">Baixar sketch completo</a>').class('footer').parent(page);
}
function restoreAll(){pc={...INITIAL};for(const k of Object.keys(INITIAL)){ui[k].slider.value(pc[k]);ui[k].input.value(pc[k]);ui[k].input.removeAttribute('aria-invalid')}ui.mode.selected('Disco');ui.theme.selected('Fundo Preto');ui.palette.selected('Aurora — âmbar e violeta');ui.weight.value(.65);ui.opacity.value(255);for(const [k,v] of Object.entries({edges:true,boundary:true,vertices:false,rings:false}))ui[k].checked(v);document.body.classList.remove('light');ui.message.html('');viewCamera={zoom:1,x:0,y:0};syncZoom();rebuildPartition()}

// 9. EVENTOS E REDIMENSIONAMENTO
function canvasDimensions(){const w=Math.max(240,Math.min(1400,windowWidth-56));return {w,h:Math.max(420,Math.min(760,Math.round(windowHeight*.72)))}}
function windowResized(){const s=canvasDimensions();resizeCanvas(s.w,s.h,true);requestScene()}
function mousePressed(e){if(e&&e.target!==artCanvas.elt)return;const v=activePane(mouseX,mouseY);if(!v)return;artCanvas.elt.focus({preventScroll:true});dragState={x:mouseX,y:mouseY,cx:viewCamera.x,cy:viewCamera.y,s:paneScale(v)};moved=false}
function mouseDragged(){if(!dragState)return;const dx=mouseX-dragState.x,dy=mouseY-dragState.y;if(Math.hypot(dx,dy)>3)moved=true;viewCamera.x=dragState.cx-dx/dragState.s;viewCamera.y=dragState.cy-dy/dragState.s;requestScene();return false}
function mouseReleased(){if(!dragState)return;if(!moved){hitIds=pickPieces(mouseX,mouseY);hitIndex=0;selectedId=hitIds.length?hitIds[0]:-1;requestScene()}dragState=null}
function mouseWheel(e){if(e.target!==artCanvas.elt)return;zoomCamera(viewCamera.zoom*Math.exp(-e.deltaY*.001),mouseX,mouseY);return false}
function keyPressed(){if(document.activeElement!==artCanvas.elt)return;const step=40/paneScale(panels()[0]);if(keyCode===LEFT_ARROW)viewCamera.x-=step;else if(keyCode===RIGHT_ARROW)viewCamera.x+=step;else if(keyCode===UP_ARROW)viewCamera.y-=step;else if(keyCode===DOWN_ARROW)viewCamera.y+=step;else if(key==='c'||key==='C')resetCamera();else return;requestScene();return false}
