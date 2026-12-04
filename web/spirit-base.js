/* Endzeit – Spirituelle Basis („Maschinenelfen, trippy“). Reine Darstellung auf Canvas.
   Zustand kommt vom Server (lvl = Ausbaustufen, fx = eingeschaltete Effekte).
   Stufen: Kern + Ringe + Wurzeln (immer) → Inseln, Wächter, Knoten (Ausbau) → Erwachens-Kugel (Endziel).
   Alles „atmet“ im 5-Sekunden-Rhythmus, kein hektisches Flackern. */
window.SPBASE=(()=>{
const TAU=Math.PI*2,RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const C={indigo:'#1b1240',violet:'#3a1d6e',tuerkis:'#3ff2e0',magenta:'#ff4fd8',gold:'#ffc95a',cyan:'#5fe8ff',orange:'#ff9a4a'};
const hsl=(h,s,l,a=1)=>`hsla(${h},${s}%,${l}%,${a})`;
// Positionen der drei Shop-Plattformen (relativ zur Fläche) – auch für die HTML-Knoten
const ISLES={gad:[.2,.62],mus:[.8,.58],fx:[.5,.86]};
function mount(cv,opt={}){
 let st={lvl:{},fx:{}},W=0,H=0,dpr=1,raf=0,t0=performance.now(),alive=true;const sp=[],rain=[],waves=[];let lastWave=0,lastBeat=0;
 const ctx=cv.getContext('2d');
 function size(){const r=cv.getBoundingClientRect();dpr=Math.min(2,devicePixelRatio||1);W=Math.max(10,r.width);H=Math.max(10,r.height);cv.width=W*dpr;cv.height=H*dpr}
 const ro=new ResizeObserver(size);ro.observe(cv);size();
 const L=k=>Math.max(0,+(st.lvl||{})[k]||0),F=k=>!!(st.fx||{})[k];
 function frame(now){if(!alive)return;const t=(now-t0)/1000*(RM?.25:1),c=ctx;c.setTransform(dpr,0,0,dpr,0,0);
  const breath=.5+.5*Math.sin(t*TAU/5),cx=W/2,cy=H*.42,R=Math.min(W,H);
  // Himmel: Indigo/Violett, Farbverlauf wandert langsam
  const hs=F('puls')?40*Math.sin(t*.7):12*Math.sin(t*.15);
  const g=c.createRadialGradient(cx,cy,R*.05,cx,cy*1.2,Math.max(W,H)*.9);g.addColorStop(0,hsl(275+hs,60,26));g.addColorStop(.45,hsl(258+hs,58,14));g.addColorStop(1,hsl(245+hs,70,6));
  c.fillStyle=g;c.fillRect(0,0,W,H);
  if(F('puls')){c.fillStyle=hsl((t*25)%360,90,60,.05+.04*breath);c.fillRect(0,0,W,H)}
  // ferne Sterne
  for(let i=0;i<50;i++){const x=(i*97.3%1)*W||((i*977)%W),y=((i*53.1)%H)*.7,a=.25+.25*Math.sin(t*.8+i);c.fillStyle=`rgba(220,210,255,${a})`;c.fillRect((i*137.7)%W,y,1.4,1.4)}
  // Nebel unten
  for(let k=0;k<3;k++){const y=H*(.78+k*.07),gg=c.createLinearGradient(0,y-40,0,y+60);gg.addColorStop(0,'rgba(120,80,200,0)');gg.addColorStop(.5,`rgba(${140-k*20},${90+k*20},${220},${.14+.04*breath})`);gg.addColorStop(1,'rgba(40,20,80,0)');
   c.fillStyle=gg;c.beginPath();c.moveTo(0,y+60);for(let x=0;x<=W;x+=20)c.lineTo(x,y+Math.sin(x/90+t*.3+k)*10);c.lineTo(W,y+60);c.fill()}
  // Wurzeln aus Glasfaser: vom Kern in den Nebel, Lichtpunkte wandern
  const nr=5+L('knoten')*3;c.save();c.globalCompositeOperation='lighter';
  for(let i=0;i<nr;i++){const a=(i/nr-.5)*1.9,ex=cx+Math.sin(a)*W*.55,ey=H*(.95+.04*Math.cos(i)),c1x=cx+Math.sin(a)*R*.12,c1y=cy+R*.25,c2x=cx+Math.sin(a)*W*.35,c2y=H*.75+Math.sin(t*.4+i)*12;
   c.strokeStyle=hsl(i%2?185:300,90,60,.18+.1*breath);c.lineWidth=1.5;c.beginPath();c.moveTo(cx,cy+R*.06);c.bezierCurveTo(c1x,c1y,c2x,c2y,ex,ey);c.stroke();
   const u=((t*.18+i*.37)%1),bx=(1-u)**3*cx+3*(1-u)**2*u*c1x+3*(1-u)*u*u*c2x+u**3*ex,by=(1-u)**3*(cy+R*.06)+3*(1-u)**2*u*c1y+3*(1-u)*u*u*c2y+u**3*ey;
   c.fillStyle=hsl(i%2?185:35,100,70,.9);c.beginPath();c.arc(bx,by,2.2,0,TAU);c.fill()}
  c.restore();
  // Plattformen (Inseln): drei Shop-Inseln immer, mehr Inseln mit Ausbau
  const isl=[['gad',...ISLES.gad],['mus',...ISLES.mus],['fx',...ISLES.fx]];const extra=[[.08,.35],[.92,.3],[.33,.25],[.67,.22]].slice(0,L('insel')+1);
  for(const [k,u,v] of isl)island(c,u*W,v*H+Math.sin(t*.5+u*9)*5,R*.11,t,true);
  for(const [u,v] of extra)island(c,u*W,v*H+Math.sin(t*.4+u*7)*6,R*.06,t,false);
  // Knoten: leuchtende Deko-Punkte, mit dem Kern verbunden
  for(let i=0;i<L('knoten')*2;i++){const a=t*.12+i*TAU/(L('knoten')*2),x=cx+Math.cos(a)*R*.36,y=cy+Math.sin(a)*R*.16-R*.05;c.strokeStyle=hsl(190,90,60,.12);c.beginPath();c.moveTo(cx,cy);c.lineTo(x,y);c.stroke();
   c.save();c.globalCompositeOperation='lighter';c.fillStyle=hsl(300+i*20,100,65,.8);c.beginPath();c.arc(x,y,3+breath*1.5,0,TAU);c.fill();c.restore()}
  // Ringe: drehen gegenläufig wie ein Mandala
  const nRing=1+Math.min(5,L('ring'));
  for(let i=0;i<nRing;i++){const rr=R*(.12+i*.045)*(1+.02*breath),dir=i%2?-1:1,rot=t*.25*dir*(1-i*.08),tilt=.38+.04*i;c.save();c.translate(cx,cy);c.scale(1,tilt);c.rotate(rot);
   c.strokeStyle=[C.gold,C.tuerkis,C.magenta,C.cyan,C.orange,C.gold][i];c.globalAlpha=.55+.2*breath;c.lineWidth=2;c.beginPath();c.arc(0,0,rr,0,TAU);c.stroke();
   const n=6+i*2;for(let k=0;k<n;k++){const a=k*TAU/n;c.save();c.rotate(a);c.translate(rr,0);c.fillStyle=c.strokeStyle;c.beginPath();c.moveTo(0,-4);c.lineTo(4,0);c.lineTo(0,4);c.lineTo(-4,0);c.fill();c.restore()}
   c.setLineDash([2,6]);c.globalAlpha=.35;c.beginPath();c.arc(0,0,rr*.92,0,TAU);c.stroke();c.restore()}
  // Kern: pulsierendes Herz aus Licht (mit Effekt „Herzschlag“ doppelter Schlag)
  let beat=0;if(F('herz')){const ph=(t%1.6)/1.6;beat=Math.max(0,Math.exp(-ph*14))+.6*Math.max(0,Math.exp(-Math.max(0,ph-.22)*14))*(ph>.22?1:0);if(t-lastBeat>1.6){lastBeat=t;waves.push({t,c:C.magenta,s:.6})}}
  const kr=R*(.05+.012*breath+.02*beat);c.save();c.globalCompositeOperation='lighter';
  for(let k=4;k>0;k--){const gg=c.createRadialGradient(cx,cy,0,cx,cy,kr*k*1.6);gg.addColorStop(0,hsl(40,100,75,.35/k+.1*beat));gg.addColorStop(.5,hsl(310,100,60,.12/k));gg.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=gg;c.beginPath();c.arc(cx,cy,kr*k*1.6,0,TAU);c.fill()}
  c.fillStyle='#fff6e0';c.beginPath();c.arc(cx,cy,kr*.45,0,TAU);c.fill();c.restore();
  // Erwachens-Kugel (Endziel)
  if(L('kugel')){const ky=cy-R*.24+Math.sin(t*.6)*5,kr2=R*.07;c.save();c.globalCompositeOperation='lighter';const gg=c.createRadialGradient(cx-kr2*.3,ky-kr2*.3,1,cx,ky,kr2*2.6);
   gg.addColorStop(0,'#ffffff');gg.addColorStop(.25,hsl((t*30)%360,100,75,.9));gg.addColorStop(.6,hsl((t*30+120)%360,100,55,.35));gg.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=gg;c.beginPath();c.arc(cx,ky,kr2*2.6,0,TAU);c.fill();
   for(let k=0;k<12;k++){const a=t*.9+k*TAU/12;c.fillStyle=hsl(k*30,100,75,.9);c.beginPath();c.arc(cx+Math.cos(a)*kr2*1.7,ky+Math.sin(a)*kr2*.6,2,0,TAU);c.fill()}c.restore()}
  // Wächter: Maschinenelfen um den Kern
  const nw=Math.min(4,L('waechter'));for(let i=0;i<nw;i++){const a=[-.9,.9,-1.9,1.9][i],x=cx+Math.sin(a)*R*.3,y=cy+R*.12+Math.cos(a*2)*4+Math.sin(t*.5+i)*4;elf(c,x,y,R*.12,t+i,i%2?-1:1)}
  // Aura-Welle (Effekt) und Herzschlag-Wellen
  if(F('aura')&&t-lastWave>5){lastWave=t;waves.push({t,c:C.tuerkis,s:1})}
  for(let i=waves.length-1;i>=0;i--){const w=waves[i],u=(t-w.t)/4;if(u>1){waves.splice(i,1);continue}c.save();c.globalCompositeOperation='lighter';c.strokeStyle=w.c;c.globalAlpha=(1-u)*.5;c.lineWidth=3*(1-u)+1;
   c.beginPath();c.ellipse(cx,cy,R*(.05+u*.7)*w.s,R*(.05+u*.7)*.42*w.s,0,0,TAU);c.stroke();c.restore()}
  // Partikel: Sporen steigen auf (Lichtsporen-Effekt: mehr und farbig)
  const want=F('sporen')?70:22;while(sp.length<want)sp.push({x:Math.random()*W,y:H+Math.random()*H*.3,v:8+Math.random()*16,r:1+Math.random()*2.2,h:F('sporen')?Math.random()*360:50+Math.random()*30,ph:Math.random()*TAU});
  if(sp.length>want)sp.length=want;c.save();c.globalCompositeOperation='lighter';
  for(const p of sp){p.y-=p.v/60*(RM?.3:1);p.x+=Math.sin(t*.8+p.ph)*.25;if(p.y<-10){p.y=H+5;p.x=Math.random()*W}c.fillStyle=hsl(p.h,100,72,.55+.3*Math.sin(t*2+p.ph));c.beginPath();c.arc(p.x,p.y,p.r,0,TAU);c.fill()}
  // Mandala-Regen
  if(F('mandala')){if(rain.length<14&&Math.random()<.05)rain.push({x:Math.random()*W,y:-20,s:6+Math.random()*10,v:14+Math.random()*16,r:Math.random()*TAU,h:Math.random()*360});
   for(let i=rain.length-1;i>=0;i--){const m=rain[i];m.y+=m.v/60;m.r+=.01;if(m.y>H+20){rain.splice(i,1);continue}c.save();c.translate(m.x,m.y);c.rotate(m.r);c.strokeStyle=hsl(m.h,100,70,.6);c.lineWidth=1;
    for(let k=0;k<8;k++){c.rotate(TAU/8);c.beginPath();c.ellipse(m.s*.6,0,m.s*.5,m.s*.18,0,0,TAU);c.stroke()}c.restore()}}
  c.restore();
  raf=requestAnimationFrame(frame)}
 function island(c,x,y,r,t,big){c.save();const gg=c.createLinearGradient(x,y-r*.3,x,y+r*.9);gg.addColorStop(0,'#5a3fa8');gg.addColorStop(1,'rgba(30,15,70,0)');c.fillStyle=gg;
  c.beginPath();c.moveTo(x-r,y);c.quadraticCurveTo(x-r*.4,y+r*1.1,x,y+r*1.2);c.quadraticCurveTo(x+r*.4,y+r*1.1,x+r,y);c.fill();
  c.fillStyle='#2a1a5c';c.beginPath();c.ellipse(x,y,r,r*.3,0,0,TAU);c.fill();c.strokeStyle=hsl(185,100,65,.6);c.lineWidth=1.5;c.stroke();
  if(big){c.globalCompositeOperation='lighter';c.fillStyle=hsl(185,100,60,.12+.06*Math.sin(t*1.2+x));c.beginPath();c.ellipse(x,y,r*.85,r*.24,0,0,TAU);c.fill()}
  // leuchtende Pilz-/Korallenformen
  for(let k=0;k<(big?3:2);k++){const px=x+(k-1)*r*.45,ph=r*(.35+.15*k);c.strokeStyle=hsl(300-k*40,90,65,.7);c.lineWidth=2;c.beginPath();c.moveTo(px,y);c.quadraticCurveTo(px+Math.sin(t+k)*4,y-ph*.6,px,y-ph);c.stroke();
   c.fillStyle=hsl(300-k*40,100,70,.8);c.beginPath();c.arc(px,y-ph,3,0,TAU);c.fill()}c.restore()}
 // Maschinenelfe: schlank, lange Glieder, Kristallmaske, Schaltkreise aus Licht
 function elf(c,x,y,h,t,dir){c.save();c.translate(x,y);c.scale(dir,1);const b=Math.sin(t*1.1)*.04;
  c.strokeStyle='rgba(30,20,60,.9)';c.lineWidth=h*.06;c.lineCap='round';
  c.beginPath();c.moveTo(0,-h*.55);c.lineTo(0,-h*.05);c.moveTo(0,-h*.05);c.lineTo(-h*.12,h*.45);c.moveTo(0,-h*.05);c.lineTo(h*.12,h*.45);
  c.moveTo(0,-h*.48);c.lineTo(-h*.28,-h*(.15+b));c.moveTo(0,-h*.48);c.lineTo(h*.3,-h*(.7+b));c.stroke();
  c.strokeStyle=hsl(185,100,65,.9);c.lineWidth=1.2;c.beginPath();c.moveTo(0,-h*.5);c.lineTo(0,-h*.1);c.moveTo(0,-h*.35);c.lineTo(h*.05,-h*.3);c.moveTo(0,-h*.25);c.lineTo(-h*.05,-h*.2);
  c.moveTo(h*.3,-h*(.7+b));c.lineTo(h*.15,-h*(.58+b/2));c.stroke();
  c.fillStyle=hsl(185,100,70,.9);c.beginPath();c.arc(h*.3,-h*(.7+b),h*.035,0,TAU);c.fill();
  c.save();c.translate(0,-h*.66);c.fillStyle='rgba(200,240,255,.85)';c.beginPath();c.moveTo(0,-h*.12);c.lineTo(h*.07,0);c.lineTo(0,h*.1);c.lineTo(-h*.07,0);c.fill();
  c.strokeStyle=hsl(300,100,70,.9);c.beginPath();c.moveTo(-h*.06,-h*.02);c.lineTo(-h*.16,-h*.1);c.moveTo(h*.06,-h*.02);c.lineTo(h*.16,-h*.1);c.stroke();
  c.globalCompositeOperation='lighter';c.fillStyle=hsl(40,100,70,.9);c.fillRect(-h*.04,-h*.01,h*.025,h*.02);c.fillRect(h*.015,-h*.01,h*.025,h*.02);c.restore();c.restore()}
 raf=requestAnimationFrame(frame);
 return{set(s){st=s||st},isles:ISLES,destroy(){alive=false;cancelAnimationFrame(raf);ro.disconnect()}}}
return{mount,ISLES}})();
