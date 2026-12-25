/*
  Órbita de ʻOumuamua — explorador didático
  Modelo: movimento relativo em campo gravitacional newtoniano do Sol,
  com massa do objeto desprezível. Integração Dormand–Prince 5(4).
  Unidades internas: rho=r/r0, tau=t*sqrt(mu/r0^3), velocidade em sqrt(mu/r0).
*/
(function () {
  "use strict";
  const MU = 1.32712440041279419e20;
  const AU_M = 149597870700;
  const R0_AU = 0.255287;
  const R0 = R0_AU * AU_M;
  const VC = Math.sqrt(MU / R0);
  const TAU_SECONDS = R0 / VC;
  const ESCAPE_F = Math.sqrt(2);
  const F_MIN = 0.65, F_MAX = 1.65, N = 1200;
  const COLORS = {bg:'#0a1017',panel:'#101a24',grid:'#2b3947',text:'#e7edf3',muted:'#9baaba',blue:'#58a6e8',teal:'#5cc8b4',gold:'#f2d36b',pink:'#eb7f91',white:'#fff'};

  let app, state = {f:Math.sqrt(2.2), speed:0.6, progress:0, zoom:0.55, playing:false, panX:0, panY:0};
  let samples = [], orbitInfo = {}, dragging = false, drag0 = null, lastT = 0;
  const el = id => document.getElementById(id);
  const finite = x => Number.isFinite(x);
  const clamp = (x,a,b) => Math.max(a, Math.min(b, x));
  const fmt = (x,n=3) => Number.isFinite(x) ? x.toLocaleString('pt-BR',{minimumFractionDigits:n,maximumFractionDigits:n}) : '—';

  function deriv(s) {
    const r = Math.hypot(s[0],s[2]);
    if (!finite(r) || r < 1e-9) throw new Error('Raio inválido na integração.');
    const c = -1/(r*r*r);
    return [s[1], c*s[0], s[3], c*s[2]];
  }
  function add(s, ks, cs, h) {
    const z = s.slice();
    for (let j=0;j<4;j++) { let q=0; for(let i=0;i<ks.length;i++) q += cs[i]*ks[i][j]; z[j] += h*q; }
    return z;
  }
  function dpStep(s,h) {
    const k1=deriv(s);
    const k2=deriv(add(s,[k1],[1/5],h));
    const k3=deriv(add(s,[k1,k2],[3/40,9/40],h));
    const k4=deriv(add(s,[k1,k2,k3],[44/45,-56/15,32/9],h));
    const k5=deriv(add(s,[k1,k2,k3,k4],[19372/6561,-25360/2187,64448/6561,-212/729],h));
    const k6=deriv(add(s,[k1,k2,k3,k4,k5],[9017/3168,-355/33,46732/5247,49/176,-5103/18656],h));
    const y5=add(s,[k1,k3,k4,k5,k6],[35/384,500/1113,125/192,-2187/6784,11/84],h);
    const k7=deriv(y5);
    const y4=add(s,[k1,k3,k4,k5,k6,k7],[5179/57600,7571/16695,393/640,-92097/339200,187/2100,1/40],h);
    let err=0; for(let j=0;j<4;j++) err=Math.max(err,Math.abs(y5[j]-y4[j])/(1+Math.max(Math.abs(s[j]),Math.abs(y5[j]))));
    return {next:y5,err};
  }
  function elements(f) {
    const eps=0.5*f*f-1, h=-f, e=Math.abs(f*f-1), p=h*h;
    const bound=eps<0, a=bound ? -1/(2*eps) : null;
    return {eps,h,e,p,bound,a,b:bound?a*Math.sqrt(Math.max(0,1-e*e)):null,rp:p/(1+e),ra:bound?a*(1+e):null,period:bound?2*Math.PI*Math.pow(a,1.5):null};
  }
  function integrateTo(span, direction, count, f) {
    const s=[1,0,0,-f]; let tau=0, h=direction*0.004, nextIndex=1, arr=[{tau:0,s:s.slice()}], iterations=0;
    while(nextIndex<=count && iterations<250000) {
      iterations++;
      const target=direction*span*nextIndex/count;
      if(direction*(tau+h-target)>0) h=target-tau;
      if(Math.abs(h)<1e-10) { nextIndex++; continue; }
      let step; try { step=dpStep(s,h); } catch (_) { h=direction*Math.abs(h)*0.25; continue; }
      if(!finite(step.err)) { h=direction*Math.abs(h)*0.25; continue; }
      if(step.err<=2e-9 || Math.abs(h)<1e-8) {
        tau+=h; for(let j=0;j<4;j++) s[j]=step.next[j];
        if(direction*(tau-target)>=-1e-12) { tau=target; arr.push({tau,s:s.slice()}); nextIndex++; }
        const factor=step.err===0?2:clamp(0.9*Math.pow(2e-9/step.err,0.2),0.25,2.5);
        h=direction*Math.min(0.08,Math.abs(h)*factor);
      } else {
        h=direction*Math.abs(h)*clamp(0.9*Math.pow(2e-9/step.err,0.2),0.15,0.8);
      }
    }
    return arr;
  }
  function calculate() {
    const f=clamp(Number(state.f),F_MIN,F_MAX), oi=elements(f);
    let end, symmetric=false, limited=false;
    if(oi.bound) {
      end=Math.min(oi.period,80); limited=oi.period>80;
      samples=integrateTo(end,1,N,f);
    } else {
      const half=integrateTo(12,-1,N/2,f), forward=integrateTo(12,1,N/2,f);
      samples=half.slice(1).reverse().concat(forward);
      end=12; symmetric=true;
    }
    orbitInfo={...oi,end,symmetric,limited,escaped:false};
    state.progress=0; state.playing=false;
    if(el('progress')) el('progress').value=0;
    if(el('play')) el('play').textContent='Reproduzir';
    updateReadouts();
  }
  function updateReadouts() {
    const oi=orbitInfo, f=state.f;
    el('read-e').textContent=fmt(oi.e,4); el('read-f').textContent=fmt(f,4);
    el('read-type').textContent=oi.bound?'Elíptica — ligada ao Sol':'Hiperbólica — trajetória de escape';
    el('read-rp').textContent=fmt(oi.rp*R0_AU,5)+' au';
    el('read-eps').textContent=fmt(oi.eps,4)+' μ/r₀';
    el('read-h').textContent=fmt(oi.h,4)+' √(μr₀)';
    el('read-end').textContent=(oi.symmetric?'±':'')+fmt(oi.end*TAU_SECONDS/86400,2)+' dias';
    el('status').textContent=oi.symmetric?'Janela simétrica em torno do periélio: −12 ≤ τ ≤ +12.':(oi.limited?'Janela temporal limitada para manter a exploração responsiva.':'Integração até completar uma órbita.');
    el('f-value').textContent=fmt(f,3); el('zoom-value').textContent=fmt(state.zoom,2)+'×'; el('speed-value').textContent=fmt(state.speed,1)+'×';
  }
  function currentSample() { const i=Math.round(state.progress*(samples.length-1)/100); const j=clamp(i,0,Math.max(0,samples.length-1)); return samples[j] || {tau:0,s:[1,0,0,-state.f]}; }
  function current() { return currentSample().s; }
  function plotValue(type, p) {
    const s=p.s, t=p.tau*TAU_SECONDS/86400;
    if(type==='x') return [t,s[0]*R0_AU];
    if(type==='y') return [t,s[2]*R0_AU];
    const r=Math.hypot(s[0],s[2]); return [t,0.5*(s[1]*s[1]+s[3]*s[3])-1/r];
  }
  function drawPlot(p, x,y,w,h,type,title,color,pointerIndex) {
    p.push(); p.noStroke(); p.fill(COLORS.panel); p.rect(x,y,w,h,12); p.stroke(COLORS.grid); p.noFill(); p.rect(x,y,w,h,12);
    p.fill(COLORS.text); p.noStroke(); p.textSize(14); p.textAlign(p.LEFT,p.TOP); p.text(title,x+12,y+9);
    const L=x+42,R=x+w-12,T=y+34,B=y+h-30, pw=Math.max(1,R-L),ph=Math.max(1,B-T); const tMin=plotValue(type,samples[0])[0], tMax=plotValue(type,samples[samples.length-1])[0];
    let ymin=Infinity,ymax=-Infinity; for(let i=0;i<samples.length;i+=Math.max(1,Math.floor(samples.length/160))) {const v=plotValue(type,samples[i])[1]; if(finite(v)){ymin=Math.min(ymin,v);ymax=Math.max(ymax,v);}}
    if(!finite(ymin)||!finite(ymax)){ymin=-1;ymax=1;} if(ymax-ymin<1e-8){const center=(ymax+ymin)/2; const smallPad=Math.max(0.005,Math.abs(center)*0.05); ymin=center-smallPad; ymax=center+smallPad;} else {const pad=(ymax-ymin)*0.12; ymin-=pad; ymax+=pad;}
    p.stroke(COLORS.grid); p.strokeWeight(1); for(let j=0;j<=3;j++){const yy=T+j*ph/3;p.line(L,yy,R,yy);} for(let j=0;j<=4;j++){const xx=L+j*pw/4;p.line(xx,T,xx,B);}
    p.noStroke(); p.fill(COLORS.muted); p.textSize(10); p.textAlign(p.RIGHT,p.CENTER); p.text(fmt(ymax,2),L-5,T);p.text(fmt(ymin,2),L-5,B);p.textAlign(p.CENTER,p.TOP);p.text('t (dias)',L+pw/2,B+7);
    p.noFill(); p.stroke(color); p.strokeWeight(1.8); p.beginShape(); for(let i=0;i<samples.length;i+=Math.max(1,Math.floor(samples.length/600))){const xy=plotValue(type,samples[i]); const xx=L+((xy[0]-tMin)/Math.max(1e-9,tMax-tMin))*pw; const yy=B-(xy[1]-ymin)/(ymax-ymin)*ph; if(finite(xx)&&finite(yy))p.vertex(xx,yy);} p.endShape();
    const pt=plotValue(type,currentSample()), xx=L+((pt[0]-tMin)/Math.max(1e-9,tMax-tMin))*pw, yy=B-(pt[1]-ymin)/(ymax-ymin)*ph;
    p.noStroke();p.fill(COLORS.gold);p.circle(xx,yy,7);p.pop();
  }
  function drawOrbit(p, x,y,w,h) {
    p.push(); p.noStroke(); p.fill(COLORS.panel); p.rect(x,y,w,h,14); p.stroke(COLORS.grid);p.noFill();p.rect(x,y,w,h,14);
    p.noStroke();p.fill(COLORS.text);p.textSize(16);p.textAlign(p.LEFT,p.TOP);p.text('Órbita no referencial do Sol',x+16,y+12);
    const left=x+35,right=x+w-30,top=y+42,bottom=y+h-34,cx=(left+right)/2+state.panX,cy=(top+bottom)/2+state.panY;
    let extent=1; for(let i=0;i<samples.length;i+=8){extent=Math.max(extent,Math.abs(samples[i].s[0]*R0_AU),Math.abs(samples[i].s[2]*R0_AU));} const base=Math.min(right-left,bottom-top)/(2.25*extent); const scale=base*(state.zoom/0.55);
    p.stroke(COLORS.grid);p.strokeWeight(1);p.line(left,cy,right,cy);p.line(cx,top,cx,bottom);
    p.fill(COLORS.muted);p.noStroke();p.textSize(11);p.text('x (au)',right-40,cy+6);p.text('y (au)',cx+6,top+3);
    // Para a hipérbole, a janela inclui aproximação e afastamento em torno do periélio.
    p.noFill();p.stroke(COLORS.blue);p.strokeWeight(2);p.beginShape();
    for(let i=0;i<samples.length;i+=2){const s=samples[i].s; const sx=cx+s[0]*R0_AU*scale, sy=cy-s[2]*R0_AU*scale; if(finite(sx)&&finite(sy))p.vertex(sx,sy);} p.endShape();
    p.noStroke();p.fill('#f6c65b');p.circle(cx,cy,13);p.fill('#ffecb1');p.textSize(11);p.text('Sol',cx+9,cy-18);
    const s=current(), ox=cx+s[0]*R0_AU*scale, oy=cy-s[2]*R0_AU*scale;
    if(finite(ox)&&finite(oy)){p.fill(COLORS.pink);p.stroke('#fff');p.strokeWeight(1);p.circle(ox,oy,11);}
    p.noStroke();p.fill(COLORS.muted);p.textAlign(p.LEFT,p.BOTTOM);p.text('r₀ = '+R0_AU.toFixed(6)+' au   •   arrasto ausente   •   gravidade newtoniana',x+16,y+h-10);
    p.pop();
  }
  function draw() {
    const p=app, w=p.width,h=p.height; p.background(COLORS.bg);
    const topH=Math.max(285,h*0.59); drawOrbit(p,8,8,w-16,topH);
    const py=topH+20, gap=12, cw=(w-16-2*gap)/3, ph=Math.max(185,h-topH-28);
    drawPlot(p,8,py,cw,ph,'x','x(t)',COLORS.blue,0);
    drawPlot(p,8+cw+gap,py,cw,ph,'y','y(t)',COLORS.teal,0);
    drawPlot(p,8+2*(cw+gap),py,cw,ph,'E','Energia específica ε(t)',COLORS.gold,0);
    el('time-value').textContent=fmt(plotValue('x',currentSample())[0],2)+' dias';
    if(state.playing){const dt=Math.min(0.05,p.deltaTime/1000);state.progress+=dt*state.speed*5; if(state.progress>=100){state.progress=100;state.playing=false;el('play').textContent='Reproduzir';} el('progress').value=state.progress;}
  }
  function setup() {
    const host=el('canvas-host'); app=new p5(p=>{
      p.setup=()=>{const c=p.createCanvas(host.clientWidth,620);c.parent(host);p.pixelDensity(Math.min(window.devicePixelRatio||1,2));p.textFont('system-ui');};
      p.draw=draw;
      p.windowResized=()=>{const w=host.clientWidth;p.resizeCanvas(w,Math.max(520,Math.min(760,w*0.75)));};
      p.mousePressed=()=>{if(p.mouseY<Math.max(285,p.height*0.59)){dragging=true;drag0={x:p.mouseX,y:p.mouseY,px:state.panX,py:state.panY};}};
      p.mouseDragged=()=>{if(dragging&&drag0){state.panX=drag0.px+p.mouseX-drag0.x;state.panY=drag0.py+p.mouseY-drag0.y;}};
      p.mouseReleased=()=>{dragging=false;drag0=null;};
      p.mouseWheel=e=>{if(p.mouseY<Math.max(285,p.height*0.59)){state.zoom=clamp(state.zoom+(e.deltaY<0?0.05:-0.05),0.2,1);el('zoom').value=state.zoom;updateReadouts();return false;}};
    });
    calculate(); bindUI();
  }
  function bindUI(){
    el('f').addEventListener('input',e=>{state.f=Number(e.target.value);calculate();});
    el('speed').addEventListener('input',e=>{state.speed=Number(e.target.value);updateReadouts();});
    el('zoom').addEventListener('input',e=>{state.zoom=Number(e.target.value);updateReadouts();});
    el('progress').addEventListener('input',e=>{state.progress=Number(e.target.value);state.playing=false;el('play').textContent='Reproduzir';});
    el('play').onclick=()=>{if(state.progress>=100)state.progress=0;state.playing=!state.playing;el('play').textContent=state.playing?'Pausar':'Reproduzir';};
    el('restart').onclick=()=>{state.progress=0;state.playing=false;el('play').textContent='Reproduzir';el('progress').value=0;};
    el('center').onclick=()=>{state.panX=0;state.panY=0;state.zoom=0.55;el('zoom').value=state.zoom;updateReadouts();};
    el('png').onclick=()=>app.saveCanvas('orbita-oumuamua','png');
  }
  document.addEventListener('DOMContentLoaded',setup);
})();
