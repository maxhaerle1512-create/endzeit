/* Endzeit – Spirituelle Basis („Maschinenelfen, psychedelisch“). Reine Darstellung auf Canvas.
   Zustand kommt vom Server (lvl = Ausbaustufen, fx = eingeschaltete Effekte, glow = Erleuchtung in der Partie).
   Ebenen von hinten nach vorne:
   1 Aurora-Himmel mit wanderndem Farbverlauf   2 Kaleidoskop-Mandala hinter dem Kern
   3 Lebensbaum aus Glasfaser (organisch + Schaltkreise)   4 gegenläufige Mandala-Ringe
   5 Kern („Herz aus Licht“) und Erwachens-Kugel   6 Inseln, Knoten, Maschinenelfen   7 Sporen, Wellen, Effekte
   mini:true → kleine Ansicht für Mitspieler (weniger Partikel, pausiert außerhalb des Bildschirms).
   enlighten() → „Erleuchtung“ bei Punktgewinn: Aufleuchten, Wachsen, Lichtfontäne (kein Schaden). */
window.SPBASE=(()=>{
const TAU=Math.PI*2,RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const hsl=(h,s,l,a=1)=>`hsla(${h},${s}%,${l}%,${a})`;
const ISLES={gad:[.2,.64],mus:[.8,.6],fx:[.5,.86]};
const SPP=['erw_bg','erw_ring','erw_insel','erw_kugel','erw_knoten','erw_portal','erw_waechter'];if(window.PAINT)SPP.forEach(n=>PAINT.img(n));
// fester Zufall, damit der Baum bei jedem Bild gleich wächst
function rng(s){return()=>(s=(s*16807)%2147483647)/2147483647}
function mount(cv,opt={}){
 const mini=!!opt.mini;let st={lvl:{},fx:{},glow:0},W=0,H=0,dpr=1,raf=0,t0=performance.now(),alive=true,vis=true,drawn=false;
 const sp=[],rain=[],waves=[],burst=[];let lastWave=0,lastBeat=0,flare=0,grow=0,tree=null;
 const ctx=cv.getContext('2d');
 function size(){const r=cv.getBoundingClientRect();dpr=Math.min(mini?1.5:2,devicePixelRatio||1);W=Math.max(10,r.width);H=Math.max(10,r.height);cv.width=W*dpr;cv.height=H*dpr;tree=null;drawn=false;if(!raf&&alive)raf=requestAnimationFrame(frame)}
 const ro=new ResizeObserver(size);ro.observe(cv);size();
 const io=new IntersectionObserver(e=>{vis=e[0].isIntersecting;if(vis&&alive&&!raf)raf=requestAnimationFrame(frame)});io.observe(cv);
 const L=k=>Math.max(0,+(st.lvl||{})[k]||0),F=k=>!!(st.fx||{})[k];
 // Lebensbaum: verzweigte Äste aus Glasfaser, Anzahl wächst mit dem Ausbau
 function buildTree(){const R=rng(7),br=[],depth=3+Math.min(2,Math.floor((L('knoten')+L('insel'))/2));
  (function grow(x,y,a,len,d){if(d>depth)return;const x2=x+Math.cos(a)*len,y2=y+Math.sin(a)*len,mx=(x+x2)/2+(R()-.5)*len*.5,my=(y+y2)/2+(R()-.5)*len*.3;br.push({x,y,x2,y2,mx,my,d,ph:R()*TAU});
   const n=d<2?3:2;for(let i=0;i<n;i++)grow(x2,y2,a+(R()-.5)*1.3,len*(.62+R()*.15),d+1)})(0,0,-Math.PI/2,.095,0);
  // Wurzeln nach unten
  for(let i=0;i<5+L('knoten')*2;i++){const a=Math.PI/2+(i/(4+L('knoten')*2)-.5)*2.4;br.push({x:0,y:.02,x2:Math.cos(a)*.62,y2:.55+R()*.1,mx:Math.cos(a)*.15,my:.38,d:-1,ph:R()*TAU})}
  return br}
 function frame(now){raf=0;if(!alive||!vis&&drawn)return;drawn=true;const t=(now-t0)/1000*(RM?.3:1),c=ctx;c.setTransform(dpr,0,0,dpr,0,0);if(!tree)tree=buildTree();
  const breath=.5+.5*Math.sin(t*TAU/5.2),cx=W/2,cy=H*.44,R=Math.min(W,H*1.25),glow=Math.min(1,st.glow||0);
  flare*=.965;grow+=((flare>.05?1:0)-grow)*.04;const sc=1+.025*breath+.06*grow;
  const hue=(t*6+(F('puls')?Math.sin(t*.5)*50:0))%360;
  let beat=0;if(F('herz')){const ph=(t%1.6)/1.6;beat=Math.exp(-ph*14)+(ph>.22?.6*Math.exp(-(ph-.22)*14):0);if(t-lastBeat>1.6){lastBeat=t;waves.push({t,h:320,s:.6})}}
  if(window.PAINT&&PAINT.ready(SPP))painted(c,t,breath,hue,glow,beat);else{
  // 1 Aurora-Himmel: Indigo/Violett, Farbbänder wandern langsam
  const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,hsl(255+Math.sin(t*.1)*10,65,9));g.addColorStop(.55,hsl(275,60,15));g.addColorStop(1,hsl(250,70,7));c.fillStyle=g;c.fillRect(0,0,W,H);
  c.save();c.globalCompositeOperation='lighter';
  for(let k=0;k<3;k++){const y0=H*(.12+k*.11),col=[hsl(175+hue*.2,90,55,.07+.05*breath),hsl(305,90,60,.06),hsl(45,95,60,.05)][k];c.strokeStyle=col;c.lineWidth=H*.09;c.beginPath();
   for(let x=-20;x<=W+20;x+=16){const y=y0+Math.sin(x/(W*.18)+t*.25+k*2)*H*.05+Math.sin(x/(W*.07)-t*.4)*H*.012;x<0?c.moveTo(x,y):c.lineTo(x,y)}c.stroke()}
  c.restore();
  if(L('kosmos')){c.save();c.translate(cx,cy);c.globalCompositeOperation='lighter';for(let k=0;k<(mini?160:420);k++){const a=k*.38+t*.04,r=R*.02+k*(mini?.0045:.0019)*R,arm=k%3;
    const x=Math.cos(a+arm*TAU/3)*r,y=Math.sin(a+arm*TAU/3)*r*.55;c.fillStyle=hsl((hue+k*2)%360,100,70,.5);c.fillRect(x,y,1.6,1.6)}c.restore()}
  if(!mini)for(let i=0;i<60;i++){const a=.2+.3*Math.sin(t*.7+i*1.7);c.fillStyle=`rgba(230,220,255,${a})`;c.fillRect((i*137.7)%W,(i*71.3)%(H*.7),1.3,1.3)}
  // 2 Kaleidoskop-Mandala hinter dem Kern (dreht langsam, Farben wandern)
  c.save();c.translate(cx,cy);c.scale(sc,sc*.92);c.globalCompositeOperation='lighter';
  const petals=12+L('ring')*2,mr=R*(.2+.03*L('ring'));
  for(let layer=0;layer<3;layer++){c.save();c.rotate((layer%2?-1:1)*t*.05*(layer+1));const rr=mr*(1-layer*.25);
   for(let k=0;k<petals;k++){c.rotate(TAU/petals);c.strokeStyle=hsl((hue+layer*70+k*(360/petals))%360,95,62,.13+.07*breath+.15*flare);c.lineWidth=1.2;
    c.beginPath();c.ellipse(rr*.55,0,rr*.45,rr*.12,0,0,TAU);c.stroke();if(!mini&&layer===0){c.beginPath();c.arc(rr,0,2+breath*2,0,TAU);c.fillStyle=c.strokeStyle;c.fill()}}c.restore()}
  // Blume des Lebens (heilige Geometrie)
  c.strokeStyle=hsl((hue+180)%360,90,70,.08+.05*breath);c.lineWidth=1;const fr=mr*.22;for(let k=0;k<6;k++){c.beginPath();c.arc(Math.cos(k*TAU/6)*fr,Math.sin(k*TAU/6)*fr,fr,0,TAU);c.stroke()}c.beginPath();c.arc(0,0,fr,0,TAU);c.stroke();
  c.restore();
  if(F('kaleido')){c.save();c.translate(cx,cy);c.globalCompositeOperation='lighter';const seg=16,rr=Math.max(W,H)*.75;
   for(let k=0;k<seg;k++){c.save();c.rotate(k*TAU/seg+t*.03);if(k%2)c.scale(1,-1);for(let j=1;j<6;j++){c.strokeStyle=hsl((hue+j*50+k*8)%360,100,62,.06+.03*breath);c.lineWidth=2;
    c.beginPath();c.moveTo(rr*.08*j,0);c.quadraticCurveTo(rr*.12*j,rr*.04*j*Math.sin(t*.4+j),rr*.17*j,0);c.stroke()}c.restore()}c.restore()}
  // Nebel
  for(let k=0;k<3;k++){const y=H*(.8+k*.07),gg=c.createLinearGradient(0,y-40,0,y+60);gg.addColorStop(0,'rgba(120,80,200,0)');gg.addColorStop(.5,`rgba(${150-k*20},${80+k*25},230,${.13+.05*breath})`);gg.addColorStop(1,'rgba(40,20,80,0)');
   c.fillStyle=gg;c.beginPath();c.moveTo(0,y+60);for(let x=0;x<=W;x+=24)c.lineTo(x,y+Math.sin(x/90+t*.3+k)*9);c.lineTo(W,y+60);c.fill()}
  // 3 Lebensbaum aus Glasfaser mit Schaltkreis-Knoten und wandernden Lichtimpulsen
  c.save();c.translate(cx,cy);c.scale(R*sc,R*sc);c.globalCompositeOperation='lighter';c.lineCap='round';
  for(const b of tree){const root=b.d<0,col=root?hsl((hue+190)%360,95,62,.35+.15*breath):hsl((hue+300+b.d*25)%360,95,65,.45+.2*breath+.3*flare);
   c.strokeStyle=col;c.lineWidth=(root?1.6:Math.max(.8,3.2-b.d*.7))/R;c.beginPath();c.moveTo(b.x,b.y);c.quadraticCurveTo(b.mx+Math.sin(t*.6+b.ph)*.006,b.my,b.x2,b.y2);c.stroke();
   if(!root&&b.d>=1){c.fillStyle=hsl((hue+40)%360,100,75,.85);c.fillRect(b.x2-2/R,b.y2-2/R,4/R,4/R)}
   const u=((t*(root?.22:.35)+b.ph)%1);if(!mini||b.d<2){const px=(1-u)*(1-u)*b.x+2*(1-u)*u*b.mx+u*u*b.x2,py=(1-u)*(1-u)*b.y+2*(1-u)*u*b.my+u*u*b.y2;c.fillStyle=root?hsl(185,100,75,.95):hsl(45,100,75,.95);c.beginPath();c.arc(px,py,2.4/R,0,TAU);c.fill()}}
  c.restore();
  // Inseln: drei Shop-Plattformen immer, weitere mit Ausbau
  const extra=[[.08,.36],[.92,.32],[.3,.22],[.7,.2]].slice(0,L('insel')+(mini?0:1));
  for(const k in ISLES)island(c,ISLES[k][0]*W,ISLES[k][1]*H+Math.sin(t*.5+ISLES[k][0]*9)*5,R*.1,t,true,hue);
  for(const [u,v] of extra)island(c,u*W,v*H+Math.sin(t*.4+u*7)*6,R*.055,t,false,hue);
  if(L('portal')){const px=W*.82,py=H*.22,pr=R*(.06+.025*L('portal'));c.save();c.translate(px,py);c.globalCompositeOperation='lighter';
   for(let k=0;k<(mini?30:80);k++){const a=k*.7+t*(1+k*.01),r=pr*(.15+((k*37)%100)/110);c.fillStyle=hsl((hue+k*9)%360,100,75,.8);c.fillRect(Math.cos(a)*r,Math.sin(a)*r*1.4,1.8,1.8)}
   c.strokeStyle=hsl((hue+45)%360,100,70,.9);c.lineWidth=3;c.beginPath();c.ellipse(0,0,pr,pr*1.4,0,0,TAU);c.stroke();c.strokeStyle=hsl((hue+175)%360,100,65,.6);c.lineWidth=1.5;c.beginPath();c.ellipse(0,0,pr*1.15,pr*1.6,0,0,TAU);c.stroke();
   const gg=c.createRadialGradient(0,0,0,0,0,pr);gg.addColorStop(0,'rgba(255,255,255,.5)');gg.addColorStop(1,'rgba(120,60,255,0)');c.fillStyle=gg;c.beginPath();c.ellipse(0,0,pr,pr*1.4,0,0,TAU);c.fill();c.restore()}
  // Knoten: schwebende Kristalle, mit dem Kern verbunden
  for(let i=0;i<L('knoten')*2;i++){const a=t*.12+i*TAU/(L('knoten')*2),x=cx+Math.cos(a)*R*.38,y=cy+Math.sin(a)*R*.17-R*.04;c.strokeStyle=hsl((hue+i*40)%360,90,65,.18);c.lineWidth=1;c.beginPath();c.moveTo(cx,cy);c.lineTo(x,y);c.stroke();
   c.save();c.translate(x,y);c.rotate(t*.8+i);c.globalCompositeOperation='lighter';c.fillStyle=hsl((300+i*30)%360,100,70,.85);c.beginPath();c.moveTo(0,-6);c.lineTo(4,0);c.lineTo(0,6);c.lineTo(-4,0);c.fill();c.restore()}
  // 4 Mandala-Ringe: drehen gegenläufig, mit Glyphen
  const nRing=1+Math.min(5,L('ring'));c.save();c.globalCompositeOperation='lighter';
  for(let i=0;i<nRing;i++){const rr=R*(.11+i*.042)*sc,dir=i%2?-1:1,rot=t*.3*dir*(1-i*.08),tilt=.36+.05*i;c.save();c.translate(cx,cy);c.scale(1,tilt);c.rotate(rot);
   const col=hsl((hue+[45,175,305,190,25,45][i])%360,100,65,.6+.25*breath+.3*flare);c.strokeStyle=col;c.fillStyle=col;c.lineWidth=2;c.beginPath();c.arc(0,0,rr,0,TAU);c.stroke();
   const n=8+i*3;for(let k=0;k<n;k++){c.save();c.rotate(k*TAU/n);c.translate(rr,0);c.rotate(t*dir);if(k%2){c.beginPath();c.arc(0,0,2.6,0,TAU);c.fill()}else{c.beginPath();c.moveTo(0,-5);c.lineTo(3,0);c.lineTo(0,5);c.lineTo(-3,0);c.closePath();c.fill()}c.restore()}
   c.setLineDash([3,7]);c.globalAlpha=.45;c.beginPath();c.arc(0,0,rr*.9,0,TAU);c.stroke();c.restore()}c.restore();
  // 5 Kern: Herz aus Licht (Herzschlag-Effekt = doppelter Schlag)
  const kr=R*(.055+.014*breath+.02*beat+.03*glow+.05*flare)*sc;c.save();c.globalCompositeOperation='lighter';
  for(let k=5;k>0;k--){const gg=c.createRadialGradient(cx,cy,0,cx,cy,kr*k*1.7);gg.addColorStop(0,hsl((hue+40)%360,100,78,.32/k+.12*beat+.2*flare));gg.addColorStop(.45,hsl((hue+310)%360,100,62,.14/k));gg.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=gg;c.beginPath();c.arc(cx,cy,kr*k*1.7,0,TAU);c.fill()}
  // Strahlen
  for(let k=0;k<12;k++){const a=k*TAU/12+t*.1;c.strokeStyle=hsl((hue+k*30)%360,100,75,.08+.08*breath+.35*flare);c.lineWidth=2;c.beginPath();c.moveTo(cx+Math.cos(a)*kr,cy+Math.sin(a)*kr);c.lineTo(cx+Math.cos(a)*kr*(3.2+2*flare),cy+Math.sin(a)*kr*(3.2+2*flare));c.stroke()}
  c.fillStyle='#fff8e6';c.beginPath();c.arc(cx,cy,kr*.45,0,TAU);c.fill();c.restore();
  // Erwachens-Kugel (Endziel)
  if(L('kugel')){const ky=cy-R*.26+Math.sin(t*.6)*5,k2=R*.07;c.save();c.globalCompositeOperation='lighter';const gg=c.createRadialGradient(cx-k2*.3,ky-k2*.3,1,cx,ky,k2*2.8);
   gg.addColorStop(0,'#ffffff');gg.addColorStop(.25,hsl(hue,100,78,.95));gg.addColorStop(.6,hsl((hue+120)%360,100,58,.4));gg.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=gg;c.beginPath();c.arc(cx,ky,k2*2.8,0,TAU);c.fill();
   for(let k=0;k<14;k++){const a=t*.9+k*TAU/14;c.fillStyle=hsl((hue+k*26)%360,100,75,.95);c.beginPath();c.arc(cx+Math.cos(a)*k2*1.8,ky+Math.sin(a)*k2*.6,2.2,0,TAU);c.fill()}c.restore()}
  // 6 Maschinenelfen-Wächter
  const nw=Math.min(4,L('waechter'));for(let i=0;i<nw;i++){const a=[-.95,.95,-1.75,1.75][i],x=cx+Math.sin(a)*R*.32,y=cy+R*.14+Math.sin(t*.5+i)*5;elf(c,x,y,R*.15,t+i*1.3,i%2?-1:1,hue)}
  // 7 Wellen (Aura, Herzschlag, Erleuchtung)
  }
  if(F('aura')&&t-lastWave>5){lastWave=t;waves.push({t,h:175,s:1})}
  c.save();c.globalCompositeOperation='lighter';
  for(let i=waves.length-1;i>=0;i--){const w=waves[i],u=(t-w.t)/(w.d||4);if(u>1){waves.splice(i,1);continue}if(u<0)continue;c.strokeStyle=hsl(w.h,100,65,(1-u)*.6);c.lineWidth=3*(1-u)+1;
   c.beginPath();c.ellipse(cx,cy,R*(.05+u*.75)*w.s,R*(.05+u*.75)*.42*w.s,0,0,TAU);c.stroke()}
  // Sporen (Lichtsporen-Effekt: viele, bunt, mit Schweif)
  const many=F('sporen'),want=mini?(many?24:10):(many?110:40);
  while(sp.length<want)sp.push({x:Math.random()*W,y:H+Math.random()*H*.3,v:8+Math.random()*18,r:1+Math.random()*2.3,h:many?Math.random()*360:40+Math.random()*150,ph:Math.random()*TAU});if(sp.length>want)sp.length=want;
  for(const p of sp){p.y-=p.v/60*(RM?.3:1);p.x+=Math.sin(t*.8+p.ph)*.3;if(p.y<-10){p.y=H+5;p.x=Math.random()*W}const a=.5+.35*Math.sin(t*2+p.ph);
   if(many){c.strokeStyle=hsl(p.h,100,70,a*.4);c.lineWidth=p.r;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x,p.y+p.r*6);c.stroke()}c.fillStyle=hsl(p.h,100,72,a);c.beginPath();c.arc(p.x,p.y,p.r,0,TAU);c.fill()}
  // Erleuchtungs-Fontäne
  for(let i=burst.length-1;i>=0;i--){const b=burst[i];b.l-=1/60;if(b.l<=0){burst.splice(i,1);continue}b.vy+=14/60;b.x+=b.vx/60;b.y+=b.vy/60;c.fillStyle=hsl(b.h,100,75,Math.min(1,b.l));c.beginPath();c.arc(b.x,b.y,b.r,0,TAU);c.fill()}
  // Mandala-Regen
  if(F('mandala')){if(rain.length<(mini?5:16)&&Math.random()<.05)rain.push({x:Math.random()*W,y:-20,s:6+Math.random()*11,v:14+Math.random()*16,r:Math.random()*TAU,h:Math.random()*360});
   for(let i=rain.length-1;i>=0;i--){const m=rain[i];m.y+=m.v/60;m.r+=.012;if(m.y>H+20){rain.splice(i,1);continue}c.save();c.translate(m.x,m.y);c.rotate(m.r);c.strokeStyle=hsl((m.h+t*20)%360,100,70,.65);c.lineWidth=1;
    for(let k=0;k<8;k++){c.rotate(TAU/8);c.beginPath();c.ellipse(m.s*.6,0,m.s*.5,m.s*.18,0,0,TAU);c.stroke()}c.restore()}}
  if(F('puls')){c.fillStyle=hsl(hue,95,60,.05+.04*breath);c.fillRect(0,0,W,H)}
  if(F('sterne')){if(!st.__ss)st.__ss=[];const ss=st.__ss;if(ss.length<(mini?2:5)&&Math.random()<.03)ss.push({x:Math.random()*W*.8,y:Math.random()*H*.4,l:1});
   for(let i=ss.length-1;i>=0;i--){const q=ss[i];q.l-=.02;q.x+=6;q.y+=2.5;if(q.l<=0){ss.splice(i,1);continue}const gr=c.createLinearGradient(q.x-60,q.y-25,q.x,q.y);gr.addColorStop(0,'rgba(255,255,255,0)');gr.addColorStop(1,`rgba(255,255,255,${q.l})`);
    c.strokeStyle=gr;c.lineWidth=2;c.beginPath();c.moveTo(q.x-60,q.y-25);c.lineTo(q.x,q.y);c.stroke()}}
  if(F('regenbogen')||L('kosmos')){for(let k=0;k<7;k++){c.strokeStyle=hsl((k*51+t*30)%360,100,62,(.05+.04*breath)*(L('kosmos')?1.4:1));c.lineWidth=R*.018;c.beginPath();c.ellipse(cx,cy,R*(.42+k*.035)*sc,R*(.42+k*.035)*.45*sc,0,0,TAU);c.stroke()}}
  c.restore();
  if(flare>.05){c.fillStyle=`rgba(255,240,200,${flare*.25})`;c.fillRect(0,0,W,H)}
  if(vis)raf=requestAnimationFrame(frame)}
 function island(c,x,y,r,t,big,hue){c.save();const gg=c.createLinearGradient(x,y-r*.3,x,y+r*1.1);gg.addColorStop(0,'#5a3fa8');gg.addColorStop(1,'rgba(30,15,70,0)');c.fillStyle=gg;
  c.beginPath();c.moveTo(x-r,y);c.quadraticCurveTo(x-r*.4,y+r*1.1,x,y+r*1.3);c.quadraticCurveTo(x+r*.4,y+r*1.1,x+r,y);c.fill();
  c.fillStyle='#2a1a5c';c.beginPath();c.ellipse(x,y,r,r*.3,0,0,TAU);c.fill();c.strokeStyle=hsl((hue+180)%360,100,65,.7);c.lineWidth=1.5;c.stroke();
  c.globalCompositeOperation='lighter';if(big){c.fillStyle=hsl((hue+180)%360,100,60,.12+.06*Math.sin(t*1.2+x));c.beginPath();c.ellipse(x,y,r*.85,r*.24,0,0,TAU);c.fill()}
  // leuchtende Korallen / Pilze
  for(let k=0;k<(big?4:2);k++){const px=x+(k-1.5)*r*.38,ph=r*(.4+.18*(k%2));c.strokeStyle=hsl((hue+300-k*40)%360,95,65,.8);c.lineWidth=2;c.beginPath();c.moveTo(px,y);c.quadraticCurveTo(px+Math.sin(t+k)*5,y-ph*.6,px,y-ph);c.stroke();
   c.fillStyle=hsl((hue+300-k*40)%360,100,72,.9);c.beginPath();c.ellipse(px,y-ph,4,2.4,0,0,TAU);c.fill()}c.restore()}
 // Maschinenelfe: schlank, lange Glieder, Kristallmaske, spitze Ohren, Schaltkreise aus Licht, Heiligenschein-Ring
 function elf(c,x,y,h,t,dir,hue){c.save();c.translate(x,y);c.scale(dir,1);const b=Math.sin(t*1.1)*.04;
  c.save();c.globalCompositeOperation='lighter';c.strokeStyle=hsl((hue+45)%360,100,70,.5+.3*Math.sin(t));c.lineWidth=1.5;c.beginPath();c.ellipse(0,-h*.66,h*.16,h*.05,0,0,TAU);c.stroke();c.restore();
  c.strokeStyle='rgba(25,15,55,.95)';c.lineWidth=h*.065;c.lineCap='round';
  c.beginPath();c.moveTo(0,-h*.55);c.lineTo(0,-h*.05);c.moveTo(0,-h*.05);c.lineTo(-h*.12,h*.45);c.moveTo(0,-h*.05);c.lineTo(h*.12,h*.45);
  c.moveTo(0,-h*.48);c.lineTo(-h*.3,-h*(.18+b));c.moveTo(0,-h*.48);c.lineTo(h*.32,-h*(.72+b));c.stroke();
  // Schaltkreise
  c.save();c.globalCompositeOperation='lighter';c.strokeStyle=hsl((hue+180)%360,100,68,.95);c.lineWidth=1.3;c.beginPath();
  c.moveTo(0,-h*.52);c.lineTo(0,-h*.08);c.moveTo(0,-h*.38);c.lineTo(h*.06,-h*.32);c.lineTo(h*.06,-h*.26);c.moveTo(0,-h*.24);c.lineTo(-h*.06,-h*.19);c.moveTo(-h*.06,0);c.lineTo(-h*.11,h*.4);c.moveTo(h*.06,0);c.lineTo(h*.11,h*.4);
  c.moveTo(h*.32,-h*(.72+b));c.lineTo(h*.15,-h*(.6+b/2));c.stroke();
  c.fillStyle=hsl((hue+180)%360,100,75,.95);c.beginPath();c.arc(h*.32,-h*(.72+b),h*.04,0,TAU);c.fill();
  // Kristallmaske mit spitzen Ohren
  c.translate(0,-h*.66);c.fillStyle='rgba(210,245,255,.9)';c.beginPath();c.moveTo(0,-h*.12);c.lineTo(h*.07,-h*.01);c.lineTo(0,h*.1);c.lineTo(-h*.07,-h*.01);c.fill();
  c.strokeStyle=hsl((hue+300)%360,100,70,.95);c.lineWidth=1.4;c.beginPath();c.moveTo(-h*.06,-h*.02);c.lineTo(-h*.18,-h*.12);c.moveTo(h*.06,-h*.02);c.lineTo(h*.18,-h*.12);c.stroke();
  c.fillStyle=hsl((hue+45)%360,100,70,.95);c.fillRect(-h*.04,-h*.012,h*.025,h*.02);c.fillRect(h*.015,-h*.012,h*.025,h*.02);c.restore();c.restore()}
 // 1.3 Gemalte Höhle (Astra): Hintergrund + freigestellte Gadgets, Ausbaustufe = Anzahl/Größe
 function painted(c,t,breath,hue,glow,beat){const P=PAINT,r=P.cover(c,'erw_bg',W,H,.5,.45);const X=f=>r.x+f*r.w,Y=f=>r.y+f*r.h,S=f=>f*r.h,sp={},M=(k,x,y,h)=>{sp[k]=[x,y,h]};
  const bob=(k,a=1)=>Math.sin(t*.8+k*1.9)*S(.012)*a;const cx=X(.5),cy=Y(.47);
  c.save();c.globalCompositeOperation='lighter';
  // Höhle atmet: Farbschleier wandern
  for(let k=0;k<3;k++){const gx=X(.5+.35*Math.sin(t*.07+k*2.1)),gy=Y(.35+.15*Math.cos(t*.09+k)),gr=c.createRadialGradient(gx,gy,0,gx,gy,S(.55));gr.addColorStop(0,hsl((hue+k*120)%360,100,60,.07+.03*breath));gr.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=gr;c.fillRect(0,0,W,H)}
  if(L('kosmos')){c.save();c.translate(cx,cy);for(let k=0;k<(mini?160:420);k++){const a=k*.38+t*.04,rr=S(.02)+k*(mini?.0045:.0019)*S(1),arm=k%3;const x=Math.cos(a+arm*TAU/3)*rr,y=Math.sin(a+arm*TAU/3)*rr*.55;c.fillStyle=hsl((hue+k*2)%360,100,70,.5);c.fillRect(x,y,1.6,1.6)}c.restore()}
  if(F('kaleido')){c.save();c.translate(cx,cy);const seg=16,rr=Math.max(W,H)*.75;for(let k=0;k<seg;k++){c.save();c.rotate(k*TAU/seg+t*.03);if(k%2)c.scale(1,-1);for(let j=1;j<6;j++){c.strokeStyle=hsl((hue+j*50+k*8)%360,100,62,.06+.03*breath);c.lineWidth=2;c.beginPath();c.moveTo(rr*.08*j,0);c.quadraticCurveTo(rr*.12*j,rr*.04*j*Math.sin(t*.4+j),rr*.17*j,0);c.stroke()}c.restore()}c.restore()}
  // Lotus-Kern pulsiert
  const kr=S(.09)*(1+.12*breath+.25*beat+.2*glow+.4*flare);for(let k=3;k>0;k--){const g=c.createRadialGradient(cx,cy,0,cx,cy,kr*k*1.6);g.addColorStop(0,hsl((hue+40)%360,100,80,.22/k+.15*beat+.2*flare));g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.beginPath();c.arc(cx,cy,kr*k*1.6,0,TAU);c.fill()}
  // Spiegelung im See
  for(let k=0;k<5;k++){const y=Y(.76+k*.035),o=Math.sin(t*1.3+k)*S(.03);c.strokeStyle=hsl((hue+180+k*20)%360,100,70,.08+.05*Math.sin(t*2+k));c.lineWidth=S(.004);c.beginPath();c.moveTo(X(.38)+o,y);c.lineTo(X(.62)+o,y);c.stroke()}
  c.restore();
  // Lichtringe um den Lotus (Stufe 1–5)
  const nR=Math.min(5,L('ring'));if(nR)M('ring',cx,cy,S(.36));if(L('kosmos'))M('kosmos',cx,cy,S(.5));for(let k=0;k<nR;k++){c.save();c.translate(cx,cy);c.rotate(Math.sin(t*.2+k)*.08);c.scale(1,.3);c.globalCompositeOperation='lighter';c.globalAlpha=.55+.3*Math.sin(t*1.2+k);P.sprite(c,'erw_ring',0,0,S(.62+k*.09),{});c.restore()}
  // Glasfaser-Knoten an den Höhlenwänden
  [[.09,.34],[.91,.32],[.2,.6]].slice(0,L('knoten')).forEach((p,k)=>{P.sprite(c,'erw_knoten',X(p[0]),Y(p[1])+bob(k,.5),S(.2),{glow:'rgba(80,255,230,.7)',a:.85+.15*Math.sin(t*2+k)});M('knoten',X(p[0]),Y(p[1]),S(.2))});
  // Schwebende Inseln oben
  [[.16,.18],[.34,.09],[.66,.09]].slice(0,L('insel')).forEach((p,k)=>{P.sprite(c,'erw_insel',X(p[0]),Y(p[1])+bob(k+3),S(.17));M('insel',X(p[0]),Y(p[1]),S(.17))});
  // Sternenportal
  if(L('portal')){const l=L('portal');c.save();c.globalCompositeOperation='lighter';const g=c.createRadialGradient(X(.84),Y(.27),0,X(.84),Y(.27),S(.2+.04*l));g.addColorStop(0,hsl((hue+260)%360,100,65,.25));g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(0,0,W,H);c.restore();P.sprite(c,'erw_portal',X(.84),Y(.27)+bob(7,.4),S(.2+.05*l),{rot:Math.sin(t*.3)*.04});M('portal',X(.84),Y(.27),S(.2+.05*l))}
  // Erwachens-Kugel über dem Lotus
  if(L('kugel')){P.sprite(c,'erw_kugel',X(.5),Y(.13)+bob(9),S(.2),{glow:'rgba(200,140,255,.9)',rot:t*.05});M('kugel',X(.5),Y(.13),S(.2))}
  // Shop-Inseln (antippbar)
  for(const k in ISLES){const ix=ISLES[k][0]*W,iy=ISLES[k][1]*H+Math.sin(t*.5+ISLES[k][0]*9)*5;P.sprite(c,'erw_insel',ix,iy,Math.min(W,H)*.2,{glow:hsl((hue+180)%360,100,65,.6)})}
  // Maschinenelfen-Wächter
  [[.37,.6],[.63,.6],[.27,.38],[.73,.38]].slice(0,Math.min(4,L('waechter'))).forEach((p,k)=>{P.sprite(c,'erw_waechter',X(p[0]),Y(p[1])+bob(k+5,1.4),S(.2),{flip:p[0]>.5});M('waechter',X(p[0]),Y(p[1]),S(.2))});
  if(st.focus&&sp[st.focus]&&!mini)P.mark(c,...sp[st.focus],t)
 }
 raf=requestAnimationFrame(frame);
 return{set(s){const ol=JSON.stringify((st||{}).lvl);st={...st,...s};if(JSON.stringify(st.lvl)!==ol)tree=null},
  // Erleuchtung: Kern flammt auf, Basis wächst kurz, goldene Wellen, Lichtfontäne aus dem Kern
  enlighten(){flare=1;const cx=W/2,cy=H*.44,t=(performance.now()-t0)/1000;[0,.35,.7].forEach((d,i)=>waves.push({t:t+d,h:[45,175,305][i],s:1.2,d:3}));
   for(let i=0;i<(mini?40:120);i++){const a=-Math.PI/2+(Math.random()-.5)*2.4,v=60+Math.random()*(mini?120:220);burst.push({x:cx,y:cy,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:1.2+Math.random()*1.3,r:1+Math.random()*2.5,h:Math.random()*360})}},
  isles:ISLES,destroy(){alive=false;cancelAnimationFrame(raf);ro.disconnect();io.disconnect()}}}
return{mount,ISLES}})();
