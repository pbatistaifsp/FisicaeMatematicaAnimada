// Adaptado de https://editor.p5js.org/ppbr/sketches/LxrD7AbYY
// Cole todo este arquivo em sketch.js no editor p5.js.
function laboratorio(){
 const g=9.8,H=495,red='#ff795f',blue='#57baff',gold='#ffcf66';
 let last=0,B=.5,t=0,playing=false,canvas,limit,impact=[Math.sqrt(2*H/g),0];
 const el=id=>document.getElementById('q-'+id), fmt=(n,k=2)=>n.toFixed(k).replace('.',',');
 // Altura positiva para cima. Série local para evitar cancelamento.
 function estado(u,b){
   const x=b*u;
   const s=g*u*u*(x<.001 ? .5-x/6+x*x/24-x**3/120+x**4/720 : (x+Math.expm1(-x))/(x*x));
   const v=b?g*Math.expm1(-x)/b:-g*u;
   return [Math.max(0,H-s),v];
 }
 function choque(b){
   if(!b)return impact[0];
   let l=0,r=impact[0];
   while(estado(r,b)[0]>0)r*=2;
   for(let i=0;i<60;i++){const m=(l+r)/2;if(estado(m,b)[0]>0)l=m;else r=m}
   return r;
 }
 const root=document.createElement('div');
 root.id='queda';
 root.innerHTML=`<style>
 html,body{margin:0;background:#090f18;color:#eff5fc;color-scheme:dark}
 #queda,#queda *{box-sizing:border-box}
 #queda{max-width:1290px;margin:auto;padding:28px 4%;font:15px/1.5 system-ui,sans-serif;font-variant-numeric:tabular-nums}
 #queda h1{font-size:clamp(25px,2.75vw,39px);line-height:1.13;letter-spacing:-.035em;margin:10px 0 13px;white-space:nowrap}
 #queda small{font-size:11px;letter-spacing:2px;color:#76caff;font-weight:750}
 #queda p{color:#b7c6d9;margin:8px 0 16px}
 #queda h2{font-size:18px;letter-spacing:-.02em;margin:0 0 13px}
 #queda .layout,#queda .below{display:grid;grid-template-columns:minmax(0,1fr) 337px;gap:18px}
 #queda .below{grid-template-columns:1fr 1fr;margin-top:18px}
 #queda :is(article,aside){border:1px solid #2b394c;border-radius:16px;background:#111c2b;min-width:0;padding:21px}
 #queda .plot{padding:14px;background:#0e1825;display:flex;flex-direction:column;justify-content:center}
 #queda canvas{display:block}
 #queda .key{display:flex;flex-wrap:wrap;gap:6px 20px;padding:1px 8px 12px;font-size:13px;color:#dce7f6}
 #queda .key span:before{content:'';display:inline-block;background:var(--c);width:10px;height:10px;border-radius:50%;margin-right:7px}
 #queda label{display:flex;align-items:center;gap:8px;font-size:14px}
 #queda output{margin-left:auto;color:#8dd4ff;font-weight:650}
 #queda input{accent-color:#64c2ff;cursor:pointer;margin:0}
 #queda input[type=range]{width:100%;margin:9px 0 14px}
 #queda input[type=checkbox]{width:17px;height:17px;accent-color:var(--c)}
 #queda .row{display:flex;gap:8px;margin:10px 0 17px}
 #queda button,#queda a{cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;color:inherit;background:#1e3045;border:1px solid #374c64;border-radius:8px;min-height:40px;padding:6px 12px;text-decoration:none;font:600 14px system-ui;flex:1}
 #queda button:hover,#queda a:hover{filter:brightness(1.22)}
 #queda #q-play{background:#ffce78;color:#211909;border:0;flex:1.35}
 #queda hr{border:0;border-top:1px solid #2c3b4c;margin:15px 0}
 #queda .read{display:grid;grid-template-columns:1fr auto auto;gap:7px 13px;font-size:13px;text-align:right}
 #queda .read span:nth-child(3n+1){text-align:left;color:#b7c6d9}
 #queda .read span:nth-child(3n+2){color:${red}}
 #queda .read span:nth-child(3n){color:${blue}}
 #queda .eq{color:#90d4ff;font-size:17px;line-height:1.7}
 #queda .odd{display:flex;flex-wrap:wrap;gap:6px}
 #queda .odd span{padding:5px;background:#1e2b3b;flex:1;text-align:center;font-size:13px;min-width:70px}
 #queda b{color:${gold}}
 #queda #q-info{font-size:13px;margin:9px 0;color:#c1d1e3}
 @media(max-width:920px){#queda .layout,#queda .below{grid-template-columns:1fr}#queda{padding:16px 3%}#queda .plot{padding:7px}}
 </style>
 <small>FÍSICA &nbsp; / &nbsp; CINEMÁTICA</small>
 <h1>Queda dos corpos sob a influência da resistência do ar - Arrasto linear.</h1>
 <p>Compare dois corpos soltos do repouso a 495 m do solo. Varie o arrasto e observe como mudam a velocidade e o tempo de queda.</p>
 <div class="layout"><article class="plot">
 <div class="key"><span style="--c:${red}">Queda livre</span><span style="--c:${blue}">Com resistência</span><span style="--c:${gold}">Intervalos de 1 s</span></div>
 <div id="q-chart"></div></article>
 <aside><h2>Simulação</h2>
 <label for="q-time">Tempo <output id="q-t"></output></label><input type="range" id="q-time" min="0" step="0.001" value="0">
 <div class="row"><button id="q-play">▶ Reproduzir</button><button id="q-reset">↺ Reiniciar</button></div>
 <label for="q-speed">Velocidade da animação <output id="q-rate">1,00×</output></label><input id="q-speed" type="range" min="0.05" max="1" step="0.05" value="1">
 <label for="q-beta">Coeficiente B <output id="q-b"></output></label><input id="q-beta" type="range" min="0" max="1" step="0.05" value=".5">
 <label style="--c:${red}"><input id="q-0" type="checkbox" checked>Queda livre · Galileu</label>
 <label style="--c:${blue};margin-top:9px"><input id="q-1" type="checkbox" checked>Resistência linear do ar</label>
 <hr><h2>Leituras instantâneas</h2><div class="read" id="q-data"></div><div id="q-info"></div>
 <hr><button style="width:100%;margin-bottom:8px" id="q-png">Exportar gráficos em PNG</button>
 <a id="q-save" download="sketch.js">Baixar sketch.js completo</a></aside></div>
 <div class="below"><article><h2>Lei dos números ímpares</h2>
 <div class="eq">Δsₖ = ½ g (Δt)² (2k − 1)</div>
 <p>Na queda livre, as marcas amarelas indicam a altura a cada segundo. As distâncias percorridas em segundos consecutivos estão na razão <b>1 ∶ 3 ∶ 5 ∶ 7 ∶ …</b>. Veja os dez intervalos completos antes do impacto.</p>
 <div class="odd">${Array.from({length:10},(_,i)=>'<span>' + i+'–'+(i+1)+' s<br><b>'+fmt(4.9*(2*i+1),1)+' m</b></span>').join('')}</div>
 <p>Pause em 3 s. Quanto o corpo já percorreu? Confira a soma das três primeiras distâncias subtraindo a altura atual de 495 m.</p></article>
 <article><h2>Como o ar modifica a queda?</h2>
 <div class="eq">dv/dt = −g − Bv &nbsp; · &nbsp; g = 9,8 m/s²<br>v(t) = −(g/B)(1 − e<sup>−Bt</sup>) &nbsp; (B &gt; 0)<br>y(t) = 495 − (gt + v(t))/B &nbsp; (B &gt; 0)</div>
 <p>O sentido positivo é para cima. Na descida, v é negativa e o arrasto aponta para cima. B é o coeficiente de arrasto por unidade de massa. A aproximação linear vale quando a força de resistência é proporcional à velocidade. A altura de 495 m é ilustrativa e não garante esse regime durante toda a queda.</p>
 <p>Com B = 0, v = −gt e y = 495 − ½gt². Aumente B até 1 s⁻¹. Como a aproximação da velocidade limite afeta a inclinação da curva de altura?</p></article></div>`;
 document.body.append(root);
 const titulo=root.querySelector('h1');
 const faixa=document.createRange();
 faixa.selectNodeContents(titulo);
 function ajustarTitulo(){
   const largura=titulo.clientWidth;
   if(!largura)return;
   titulo.style.removeProperty('font-size');
   const tamanho=parseFloat(getComputedStyle(titulo).fontSize);
   const texto=faixa.getBoundingClientRect().width;
   if(texto>largura-2)titulo.style.fontSize=(tamanho*(largura-2)/texto)+'px';
 }
 ajustarTitulo();
 new ResizeObserver(ajustarTitulo).observe(root);
 document.fonts.ready.then(ajustarTitulo);
 const visible=i=>el(i).checked;
 function pause(){playing=false;el('play').textContent='▶ Reproduzir';noLoop()}
 function sync(){
   B=+el('beta').value;impact[1]=choque(B);
   limit=visible(1)?impact[1]:impact[0];
   t=Math.min(t,limit);el('time').max=limit;
   el('b').textContent=fmt(B)+' s⁻¹';
   if(!playing)redraw();
 }
 el('play').onclick=()=>{if(playing){pause();return}if(t>=limit)t=0;last=performance.now();playing=true;el('play').textContent='❚❚ Pausar';loop()};
 el('reset').onclick=()=>{pause();t=0;redraw()};
 el('time').oninput=()=>{pause();t=+el('time').value;if(limit-t<.001)t=limit;redraw()};
 el('speed').oninput=()=>el('rate').textContent=fmt(+el('speed').value)+'×';
 el('beta').oninput=sync;
 for(let i=0;i<2;i++)el(i).onchange=()=>{if(!visible(i))el(1-i).checked=true;sync()};
 el('png').onclick=()=>saveCanvas(canvas,'queda-dos-corpos','png');
 el('save').href=URL.createObjectURL(new Blob([laboratorio.toString(),'\nfunction setup(){ laboratorio() }\nfunction draw(){laboratorio.frame()}\n'],{type:'text/javascript'}));
 function leituras(){
   el('time').value=t;el('t').textContent=fmt(t)+' s';
   const values=impact.map((u,i)=>estado(Math.min(u,t),i?B:0));
   const cells=['Grandeza','Livre','Com ar'];
   ['Altura (m)','Velocidade (m/s)','Impacto (s)'].forEach((name,j)=>{
     cells.push(name);
     impact.forEach((u,i)=>cells.push(!visible(i)?'—':j===2?fmt(u):t>=u?'0,00':fmt(values[i][j])));
   });
   el('data').innerHTML=cells.map(v=>'<span>'+v+'</span>').join('');
   el('info').textContent=(visible(1)?(B?'Velocidade limite de '+fmt(-g/B)+' m/s.':'B = 0. Queda sem arrasto.'):'Sem arrasto.')+(t>=limit?' Fim da queda.':visible(0)&&t>=impact[0]?' Queda livre concluída.':'');
 }
 // As duas escalas horizontais usam o mesmo tempo final.
 function grafico(j){
   const top=height*j/2+40,bottom=height*(j+1)/2-35,left=47,right=width-20;
   const X=u=>left+(right-left)*u/limit;
   const Y=z=>j?top-z*(bottom-top)/105:bottom-z*(bottom-top)/500;
   const ctx=drawingContext;
   noStroke();fill('#edf4ff');textAlign(LEFT,CENTER);textStyle(BOLD);textSize(width<410?14:16);
   text(j?'Velocidade vertical (m/s)':'Altura (m)',10,top-24);textStyle(NORMAL);
   textSize(12);textAlign(RIGHT,CENTER);fill('#acbed3');text('Tempo (s)',right,top-23);
   for(const z of j?[0,-25,-50,-75,-100]:[0,100,200,300,400,500]){
     stroke('#293a4d');line(left,Y(z),right,Y(z));noStroke();fill('#afc1d5');text(z,left-9,Y(z));
   }
   const step=[1,2,5,10,20].find(s=>limit/s<(right-left)/44)||20;
   textAlign(CENTER,TOP);
   for(let u=0;u<=limit;u+=step){
     stroke('#253448');line(X(u),top,X(u),bottom);noStroke();fill('#afc1d5');text(u,X(u),bottom+8);
   }
   stroke('#688099');line(left,top,left,bottom);line(left,Y(0),right,Y(0));
   for(const i of [1,0]){
     if(!visible(i))continue;
     const end=impact[i],b=i?B:0,c=i?blue:red;
     const point=u=>Y(estado(u,b)[j]);
     ctx.beginPath();
     for(let k=0;k<=300;k++){const u=end*k/300;ctx.lineTo(X(u),point(u))}
     ctx.strokeStyle=c;ctx.lineWidth=2.8;
     if(!i&&!B&&visible(1))ctx.setLineDash([7,7]);
     ctx.stroke();ctx.setLineDash([]);ctx.lineWidth=1;
     ctx.lineTo(X(end),Y(0));ctx.lineTo(left,Y(0));
     const grad=ctx.createLinearGradient(0,Y(0),0,j?bottom:top);
     grad.addColorStop(0,c+'03');grad.addColorStop(1,c+'24');ctx.fillStyle=grad;ctx.fill();
     if(!i&&!j)for(let k=1;k<=10;k++){noStroke();fill(gold);circle(X(k),point(k),5)}
     noStroke();fill(c);circle(X(end),point(end),7);
   }
   stroke('#e2ecff98');ctx.setLineDash([4,4]);line(X(t),top,X(t),bottom);ctx.setLineDash([]);
   for(let i=0;i<2;i++)if(visible(i)&&t<=impact[i]){
     stroke('#101927');strokeWeight(1.5);fill(i?blue:red);
     circle(X(t),Y(estado(t,i?B:0)[j]),i?9:14);strokeWeight(1)
   }
 }
 const holder=el('chart'),w=()=>Math.floor(holder.clientWidth);
 canvas=createCanvas(w(),600);canvas.parent(holder);
 canvas.elt.setAttribute('aria-label','Altura e velocidade vertical em função do tempo. Valores disponíveis nas leituras instantâneas.');
 noLoop();
 laboratorio.frame=function(){
   if(playing){const now=performance.now();t=Math.min(limit,t+(now-last)/1000*Number(el('speed').value));last=now;if(t>=limit)pause()}
   background('#0e1825');grafico(0);grafico(1);leituras();
 };
 sync();
 new ResizeObserver(()=>{if(width!==w()&&w()>0)resizeCanvas(w(),600)}).observe(holder);
}
function setup(){laboratorio()}
function draw(){laboratorio.frame()}
