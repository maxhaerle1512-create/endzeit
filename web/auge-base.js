/* Endzeit – Basis „DAS AUGE“ (Überwachung, Paranoia). Reine Darstellung auf Canvas.
   Dunkle Kammer: Bildschirmwand, Beweis-Pinnwand mit roten Fäden, Aktenschränke, Deckenkameras,
   Endstufen „Große Enthüllung“ und „Allsehendes Auge“. Farben: Dunkelgrün/Schwarz, Neon-Rot.
   set({lvl, fx, glow}) – Zustand vom Server · aha() – Rückmeldung bei Punktgewinn (kein Schaden) · destroy().
   mini:true → kleine Ansicht für Mitspieler (weniger Details, pausiert außerhalb des Bildschirms). */
window.AUGEBASE=(()=>{
const TAU=Math.PI*2,RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const RED='#ff2a3d',GRN='#3dff8a';
const AUP=['auge_bg','au_akten','au_kamera','au_monitor','au_pinnwand','au_allsehend','au_enthuellung'];if(window.PAINT)AUP.forEach(n=>PAINT.img(n));
function rng(s){return()=>(s=(s*16807)%2147483647)/2147483647}
const HEAD=['GEHEIM','AKTE X-17','VERTUSCHT?','ZEUGE SPRICHT','WER WUSSTE ES?','STRENG VERTRAULICH','FREIGEGEBEN 1997','BEWEIS?','ZUFALL?','SIE WISSEN ES'];
function mount(cv,opt={}){
 const mini=!!opt.mini;let st={lvl:{},fx:{},glow:0},W=0,H=0,dpr=1,raf=0,t0=performance.now(),alive=true,vis=true,aha=0,lay=null,drawn=false;
 const ctx=cv.getContext('2d'),dust=[];
 const L=k=>Math.max(0,+(st.lvl||{})[k]||0),F=k=>!!(st.fx||{})[k];
 function size(){const r=cv.getBoundingClientRect();dpr=Math.min(mini?1.5:2,devicePixelRatio||1);W=Math.max(10,r.width);H=Math.max(10,r.height);cv.width=W*dpr;cv.height=H*dpr;lay=null;drawn=false;if(!raf&&alive)raf=requestAnimationFrame(frame)}
 const ro=new ResizeObserver(size);ro.observe(cv);size();
 const io=new IntersectionObserver(e=>{vis=e[0].isIntersecting;if(vis&&alive&&!raf)raf=requestAnimationFrame(frame)});io.observe(cv);
 // Aufbau der Kammer (fest pro Ausbaustand, damit nichts springt)
 function layout(){const R=rng(11),o={};
  const nm=1+L('monitor')*2;o.mon=[];const cols=Math.min(4,Math.ceil(Math.sqrt(nm*1.4))),mw=(.3-.012*(cols-1))/cols,mh=Math.min(.16,mw*W/H*.72);
  for(let i=0;i<nm;i++){const c=i%cols,r=Math.floor(i/cols);o.mon.push({x:.04+c*(mw+.012),y:.12+r*(mh+.025),w:mw,h:mh,k:Math.floor(R()*5),ph:R()*TAU})}
  // Pinnwand
  const pw=.30+L('pinnwand')*.04,ph=.34+L('pinnwand')*.04;o.board={x:.5-pw/2+.04,y:.12,w:pw,h:ph};
  const nc=3+L('pinnwand')*3;o.clip=[];for(let i=0;i<nc;i++)o.clip.push({x:o.board.x+.02+R()*(pw-.09),y:o.board.y+.03+R()*(ph-.1),w:.045+R()*.03,h:.05+R()*.035,rot:(R()-.5)*.25,photo:R()<.35,txt:HEAD[Math.floor(R()*HEAD.length)]});
  // Fäden: verbinden Notizen untereinander und mit Bildschirmen
  const nf=(L('faden')?3:1)+L('faden')*5;o.str=[];const pins=o.clip.map(c=>({x:c.x+c.w/2,y:c.y+.008}));
  for(let i=0;i<nf;i++){const a=pins[Math.floor(R()*pins.length)];let b;
   if(L('faden')>=2&&R()<.35&&o.mon.length){const m=o.mon[Math.floor(R()*o.mon.length)];b={x:m.x+m.w/2,y:m.y+m.h}}else b=pins[Math.floor(R()*pins.length)];
   if(a!==b)o.str.push({a,b,sag:.02+R()*.05,ph:R()*TAU})}
  o.cab=[];const na=1+L('akten');for(let i=0;i<na;i++)o.cab.push({x:.86-i*.085,y:.5,w:.075,h:.34,dr:3+(i%2)});
  o.cam=[];for(let i=0;i<L('kamera')*2;i++)o.cam.push({x:.15+i*(.7/Math.max(1,L('kamera')*2-1)),ph:R()*TAU});
  return o}
 const PX=x=>x*W,PY=y=>y*H;
 function screen(c,m,t,on){const x=PX(m.x),y=PY(m.y),w=PX(m.w),h=PY(m.h);
  c.fillStyle='#050807';c.fillRect(x-3,y-3,w+6,h+6);c.strokeStyle='#1d2b23';c.lineWidth=2;c.strokeRect(x-3,y-3,w+6,h+6);
  let a=.8;if(F('flackern'))a*=.65+.35*Math.abs(Math.sin(t*23+m.ph))*(Math.sin(t*1.3+m.ph)>.6?.3:1);if(aha>0)a=Math.min(1,a+aha);
  const g=c.createLinearGradient(x,y,x,y+h);g.addColorStop(0,`rgba(20,${70+on*60},40,${a})`);g.addColorStop(1,`rgba(5,${30+on*30},18,${a})`);c.fillStyle=g;c.fillRect(x,y,w,h);
  c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.strokeStyle=`rgba(90,255,150,${.55*a})`;c.lineWidth=1.2;
  if(m.k===0){c.beginPath();for(let i=0;i<=24;i++){const px=x+i/24*w,py=y+h/2+Math.sin(i*.9+t*4+m.ph)*h*.25*Math.sin(t+m.ph);i?c.lineTo(px,py):c.moveTo(px,py)}c.stroke()}
  else if(m.k===1){c.fillStyle=`rgba(255,42,61,${.6*a})`;c.beginPath();c.ellipse(x+w/2,y+h/2,w*.28,h*.22,0,0,TAU);c.fill();c.fillStyle='#030504';c.beginPath();c.arc(x+w/2+Math.sin(t*.7+m.ph)*w*.08,y+h/2,h*.11,0,TAU);c.fill()}
  else if(m.k===2){c.font=`${Math.max(6,h*.16)}px monospace`;c.fillStyle=`rgba(90,255,150,${.7*a})`;for(let i=0;i<4;i++)c.fillText((((t*3+i*7+m.ph*9)|0)%97+1000).toString(16).toUpperCase()+' ▮▮▮',x+3,y+h*.25+i*h*.2)}
  else if(m.k===3){c.strokeRect(x+w*.3,y+h*.2,w*.4,h*.6);c.beginPath();c.moveTo(x,y+((t*30+m.ph*50)%h));c.lineTo(x+w,y+((t*30+m.ph*50)%h));c.stroke()}
  else{c.beginPath();c.arc(x+w/2,y+h/2,h*.35,0,TAU);c.stroke();c.beginPath();c.moveTo(x+w/2,y+h/2);c.lineTo(x+w/2+Math.cos(t*2+m.ph)*h*.35,y+h/2+Math.sin(t*2+m.ph)*h*.35);c.stroke();
   if(Math.sin(t*2+m.ph)>.9){c.fillStyle=RED;c.fillRect(x+w*.62,y+h*.3,3,3)}}
  if(F('rauschen')&&!mini)for(let i=0;i<w*h/90;i++){c.fillStyle=`rgba(200,255,220,${Math.random()*.25})`;c.fillRect(x+Math.random()*w,y+Math.random()*h,1.5,1.5)}
  c.fillStyle='rgba(0,0,0,.18)';for(let yy=y;yy<y+h;yy+=3)c.fillRect(x,yy,w,1);c.restore();
  if((t*1.5+m.ph)%2<1){c.fillStyle=RED;c.beginPath();c.arc(x+w-6,y+6,2.4,0,TAU);c.fill()}}
 function frame(now){raf=0;if(!alive||!vis&&drawn)return;drawn=true;const t=(now-t0)/1000*(RM?.35:1),c=ctx;c.setTransform(dpr,0,0,dpr,0,0);if(!lay)lay=layout();const o=lay;
  aha*=.965;const glow=Math.min(1,st.glow||0),en=L('enthuellung')>0,all=L('allsehend')>0,neon=.35+.3*glow+.5*aha;
  c.save();
  if(F('zoom')&&!RM){const z=1+.04*(.5+.5*Math.sin(t*TAU/14)),fx=W*(.5+.08*Math.sin(t*.2)),fy=H*.4;c.translate(fx,fy);c.scale(z,z);c.translate(-fx,-fy)}
  if(window.PAINT&&PAINT.ready(AUP))painted(c,t,glow,en,all,neon);else{
  // Raum: Wand, Boden, Neonleiste
  let g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#030806');g.addColorStop(.62,'#0a1a12');g.addColorStop(.63,'#050a07');g.addColorStop(1,'#020403');c.fillStyle=g;c.fillRect(0,0,W,H);
  c.strokeStyle='rgba(60,120,80,.08)';c.lineWidth=1;for(let x=0;x<W;x+=W/18){c.beginPath();c.moveTo(x,0);c.lineTo(x,H*.62);c.stroke()}
  c.save();c.shadowColor=RED;c.shadowBlur=18*neon;c.strokeStyle=`rgba(255,42,61,${.45+neon*.5})`;c.lineWidth=2.5;c.beginPath();c.moveTo(0,H*.62);c.lineTo(W,H*.62);c.stroke();c.restore();
  // Lichtkegel der Deckenlampe
  const lg=c.createRadialGradient(W*.55,0,0,W*.55,H*.2,H*.7);lg.addColorStop(0,`rgba(140,255,180,${.10+aha*.2})`);lg.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=lg;c.fillRect(0,0,W,H);
  // Allsehendes Auge (Luxus) hinten an der Wand
  if(all){const ex=W*.5,ey=H*.08,ew=W*.22,eh=H*.07,op=.55+.45*Math.sin(t*.6);c.save();c.globalCompositeOperation='lighter';
   for(let i=0;i<(mini?8:18);i++){const a=i/(mini?8:18)*Math.PI+Math.PI;c.strokeStyle=`rgba(255,42,61,${.12+.1*Math.sin(t*2+i)})`;c.lineWidth=2;c.beginPath();c.moveTo(ex,ey);c.lineTo(ex+Math.cos(a)*-W*.6,ey+Math.sin(a)*-H*.7);c.stroke()}c.restore();
   c.save();c.shadowColor=RED;c.shadowBlur=30;c.fillStyle='#0b120e';c.beginPath();c.moveTo(ex-ew,ey);c.quadraticCurveTo(ex,ey-eh*1.6*op,ex+ew,ey);c.quadraticCurveTo(ex,ey+eh*1.6*op,ex-ew,ey);c.fill();
   c.strokeStyle=RED;c.lineWidth=2.5;c.stroke();c.fillStyle=RED;c.beginPath();c.arc(ex+Math.sin(t*.4)*ew*.4,ey,eh*.9*op,0,TAU);c.fill();c.fillStyle='#000';c.beginPath();c.arc(ex+Math.sin(t*.4)*ew*.4,ey,eh*.4*op,0,TAU);c.fill();c.restore()}
  // Bildschirmwand
  o.mon.forEach((m,i)=>screen(c,m,t,glow));
  // Pinnwand
  const b=o.board,bx=PX(b.x),by=PY(b.y),bw=PX(b.w),bh=PY(b.h);c.fillStyle='#3a2a18';c.fillRect(bx-5,by-5,bw+10,bh+10);c.fillStyle='#6b4e2c';c.fillRect(bx,by,bw,bh);
  c.fillStyle='rgba(0,0,0,.12)';for(let i=0;i<(mini?40:140);i++){const R=rng(i+3);c.fillRect(bx+R()*bw,by+R()*bh,2,2)}
  for(const k of o.clip){c.save();c.translate(PX(k.x+k.w/2),PY(k.y+k.h/2));c.rotate(k.rot);const w=PX(k.w),h=PY(k.h);c.fillStyle=k.photo?'#cfc9b8':'#e8e0c8';c.fillRect(-w/2,-h/2,w,h);
   if(k.photo){c.fillStyle='#2c3a32';c.fillRect(-w/2+3,-h/2+3,w-6,h*.66);c.fillStyle='#55665b';c.beginPath();c.arc(0,-h*.12,h*.14,0,TAU);c.fill()}
   else if(!mini&&w>28){c.fillStyle='#1a1a1a';c.font=`bold ${Math.max(5,h*.16)}px Barlow,Arial`;c.textAlign='center';c.fillText(k.txt,0,-h*.18,w-4);c.fillStyle='rgba(0,0,0,.35)';for(let l=0;l<3;l++)c.fillRect(-w/2+4,-h*.02+l*h*.15,w-8,1.5)}
   c.restore();c.fillStyle=RED;c.beginPath();c.arc(PX(k.x+k.w/2),PY(k.y+.008),2.6,0,TAU);c.fill()}
  // Rote Fäden
  c.save();c.lineCap='round';
  for(const s of o.str){const ax=PX(s.a.x),ay=PY(s.a.y),bx2=PX(s.b.x),by2=PY(s.b.y),mx=(ax+bx2)/2,my=(ay+by2)/2+PY(s.sag)*(1+.1*Math.sin(t+s.ph));
   const lit=Math.min(1,(F('leucht')?.45+.35*Math.sin(t*2.2+s.ph):0)+aha*1.2+glow*.2);
   if(lit>.05){c.shadowColor=RED;c.shadowBlur=14*lit}else c.shadowBlur=0;c.strokeStyle=`rgba(${200+55*lit},${30+40*lit},${40+40*lit},.95)`;c.lineWidth=1.6+lit*1.4;
   c.beginPath();c.moveTo(ax,ay);c.quadraticCurveTo(mx,my,bx2,by2);c.stroke();
   if(lit>.3){const u=((t*.6+s.ph)%1),px=(1-u)*(1-u)*ax+2*(1-u)*u*mx+u*u*bx2,py=(1-u)*(1-u)*ay+2*(1-u)*u*my+u*u*by2;c.fillStyle='#ffd0d4';c.beginPath();c.arc(px,py,2.2,0,TAU);c.fill()}}
  c.restore();
  // Aktenschränke
  for(const a of o.cab){const x=PX(a.x),y=PY(a.y),w=PX(a.w),h=PY(a.h);c.fillStyle='#1c2a22';c.fillRect(x,y,w,h);c.strokeStyle='#2f4537';c.lineWidth=1.5;c.strokeRect(x,y,w,h);
   for(let d=0;d<a.dr;d++){const dy=y+d*h/a.dr,open=!mini&&d===1&&Math.sin(t*.5+a.x*9)>.7?h*.06:0;c.fillStyle='#24362b';c.fillRect(x+3,dy+3+open*.2,w-6,h/a.dr-6);c.fillStyle='#8fa596';c.fillRect(x+w/2-6,dy+h/a.dr/2-1,12,2.5);
    if(open){c.fillStyle='#d9d0b4';for(let p=0;p<4;p++)c.fillRect(x+6+p*4,dy-2-p,3,10)}}
   c.fillStyle='#e8e0c8';c.fillRect(x+w*.2,y+4,w*.6,5)}
  // Deckenkameras
  for(const k of o.cam){const x=PX(k.x),y=PY(.02),a=Math.sin(t*.7+k.ph)*.6;c.strokeStyle='#2f4537';c.lineWidth=3;c.beginPath();c.moveTo(x,0);c.lineTo(x,y+6);c.stroke();
   c.save();c.translate(x,y+8);c.rotate(a+Math.PI/2);c.fillStyle='#253a2e';c.fillRect(-6,-5,22,10);c.fillStyle=RED;c.beginPath();c.arc(14,0,2.5,0,TAU);c.fill();
   c.globalCompositeOperation='lighter';const cg=c.createLinearGradient(14,0,14+H*.6,0);cg.addColorStop(0,'rgba(255,42,61,.18)');cg.addColorStop(1,'rgba(255,42,61,0)');c.fillStyle=cg;c.beginPath();c.moveTo(14,0);c.lineTo(14+H*.6,-H*.12);c.lineTo(14+H*.6,H*.12);c.fill();c.restore()}
  // Schreibtisch mit Lampe (immer da)
  c.fillStyle='#12201a';c.fillRect(PX(.3),PY(.7),PX(.4),PY(.05));c.fillStyle='#0b140f';c.fillRect(PX(.32),PY(.75),PX(.03),PY(.2));c.fillRect(PX(.65),PY(.75),PX(.03),PY(.2));
  c.fillStyle='#d9d0b4';c.save();c.translate(PX(.42),PY(.69));c.rotate(-.08);c.fillRect(0,-PY(.012),PX(.06),PY(.012));c.restore();
  // Große Enthüllung: Projektor-Lichtstrahl und gestempelte Akte auf dem Tisch
  if(en){c.save();c.globalCompositeOperation='lighter';const pg=c.createLinearGradient(PX(.5),PY(.0),PX(.5),PY(.7));pg.addColorStop(0,`rgba(255,240,200,${.05+aha*.2})`);pg.addColorStop(1,`rgba(255,42,61,${.12+.08*Math.sin(t*1.5)})`);
   c.fillStyle=pg;c.beginPath();c.moveTo(PX(.47),0);c.lineTo(PX(.53),0);c.lineTo(PX(.62),PY(.7));c.lineTo(PX(.38),PY(.7));c.fill();c.restore();
   c.save();c.translate(PX(.5),PY(.67));c.rotate(.04);c.fillStyle='#efe6c8';c.fillRect(-PX(.06),-PY(.05),PX(.12),PY(.05));c.strokeStyle=RED;c.lineWidth=2;c.strokeRect(-PX(.045),-PY(.04),PX(.09),PY(.025));
   c.fillStyle=RED;c.font=`800 ${Math.max(6,PY(.02))}px Barlow,Arial`;c.textAlign='center';c.fillText('ENTHÜLLT',0,-PY(.022));c.restore()}
  }
  // Lupe (Effekt)
  if(F('lupe')){const lx=PX(.5+.3*Math.sin(t*.37)),ly=PY(.32+.12*Math.sin(t*.53)),r=Math.min(W,H)*(.07+.015*Math.sin(t*3));
   c.save();c.beginPath();c.arc(lx,ly,r,0,TAU);c.clip();c.translate(lx,ly);c.scale(1.6,1.6);c.translate(-lx,-ly);c.drawImage(cv,0,0,cv.width,cv.height,0,0,W,H);c.restore();
   c.save();c.shadowColor=RED;c.shadowBlur=12+8*Math.sin(t*3);c.strokeStyle='#cfd8d2';c.lineWidth=4;c.beginPath();c.arc(lx,ly,r,0,TAU);c.stroke();c.lineWidth=6;c.strokeStyle='#3a2a18';c.beginPath();c.moveTo(lx+r*.72,ly+r*.72);c.lineTo(lx+r*1.5,ly+r*1.5);c.stroke();c.restore()}
  // Staub im Licht
  if(dust.length<(mini?10:40))dust.push({x:Math.random(),y:Math.random()*.6,v:.002+Math.random()*.004});
  c.fillStyle='rgba(180,255,210,.25)';for(const d of dust){d.y+=d.v*.1;d.x+=Math.sin(t+d.v*900)*.0005;if(d.y>.62){d.y=0;d.x=Math.random()}c.fillRect(PX(d.x),PY(d.y),1.4,1.4)}
  c.restore();
  // Aha!-Blitz: rotes Aufleuchten + Schriftzug
  if(aha>.05){c.fillStyle=`rgba(255,42,61,${aha*.22})`;c.fillRect(0,0,W,H);if(!mini){c.save();c.globalAlpha=Math.min(1,aha*1.4);c.font=`800 ${Math.min(W,H)*(mini?.16:.12)}px Barlow,Arial`;c.textAlign='center';c.shadowColor=RED;c.shadowBlur=24;c.fillStyle='#fff';
   c.fillText('AHA!',W/2,H*.5-(1-aha)*H*.1);c.restore()}}
  // Vignette
  const v=c.createRadialGradient(W/2,H/2,Math.min(W,H)*.3,W/2,H/2,Math.max(W,H)*.75);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,.65)');c.fillStyle=v;c.fillRect(0,0,W,H);
  if(vis)raf=requestAnimationFrame(frame)}
 // 1.3 Gemaltes Archiv (Astra): Hintergrund + freigestellte Gadgets nach Ausbaustufe
 function painted(c,t,glow,en,all,neon){const P=PAINT,r=P.cover(c,'auge_bg',W,H,.5,.42);const X=f=>r.x+f*r.w,Y=f=>r.y+f*r.h,S=f=>f*r.h,sp={},M=(k,x,y,h)=>{sp[k]=[x,y,h]};
  let fl=1;if(F('flackern'))fl=.6+.4*Math.abs(Math.sin(t*23))*(Math.sin(t*1.3)>.6?.3:1);
  // Neon-Auge an der Rückwand leuchtet und färbt den Raum rot
  c.save();c.globalCompositeOperation='lighter';let g=c.createRadialGradient(X(.5),Y(.35),0,X(.5),Y(.35),S(.75));g.addColorStop(0,`rgba(255,30,45,${(.12+.1*Math.sin(t*1.1)+.15*glow+.3*aha)*fl})`);g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(0,0,W,H);
  g=c.createRadialGradient(X(.5),Y(.35),0,X(.5),Y(.35),S(.12));g.addColorStop(0,`rgba(255,80,90,${(.3+.2*Math.sin(t*2))*fl})`);g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(0,0,W,H);
  // Lampe auf dem Schreibtisch
  g=c.createRadialGradient(X(.44),Y(.52),0,X(.44),Y(.52),S(.22));g.addColorStop(0,`rgba(255,190,110,${.16+.04*Math.sin(t*3)})`);g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(0,0,W,H);c.restore();
  // Beweis-Pinnwand links, wächst mit der Stufe
  const pl=L('pinnwand');let pin=null;if(pl){const h=S(.26+.04*pl);pin={x:X(.12),y:Y(.42),h};P.sprite(c,'au_pinnwand',pin.x,pin.y,h);M('pinnwand',pin.x,pin.y,h)}
  // Überwachungs-Bildschirme rechts
  const MP=[[.88,.3],[.88,.5],[.79,.2],[.79,.4],[.79,.6]],mons=MP.slice(0,L('monitor')).map(p=>({x:X(p[0]),y:Y(p[1]),h:S(.17)}));
  mons.forEach((m,k)=>{M('monitor',m.x,m.y,m.h);P.sprite(c,'au_monitor',m.x,m.y,m.h,{flip:true,a:(.85+.15*Math.sin(t*3+k))*(F('flackern')?fl:1)});
   if(F('rauschen')&&!mini)for(let i=0;i<40;i++){c.fillStyle=`rgba(255,220,220,${Math.random()*.3})`;c.fillRect(m.x-m.h*.38+Math.random()*m.h*.6,m.y-m.h*.3+Math.random()*m.h*.45,1.5,1.5)}});
  // Rote Fäden: Pinnwand ↔ Bildschirme/Akten
  const fdl=L('faden');if(fdl&&pin){c.save();c.strokeStyle=`rgba(255,40,50,${.55+.25*Math.sin(t*2)})`;c.lineWidth=Math.max(1,S(.003));c.shadowColor='#ff2a3d';c.shadowBlur=F('leucht')?10:4;
   const ends=[...mons.map(m=>[m.x-m.h*.4,m.y]),[X(.47),Y(.6)],[X(.5),Y(.3)]];for(let k=0;k<fdl*3;k++){const a=[pin.x-pin.h*.4+((k*53)%100)/100*pin.h*.8,pin.y-pin.h*.3+((k*37)%100)/100*pin.h*.6],e=ends[k%ends.length];
    c.beginPath();c.moveTo(a[0],a[1]);c.quadraticCurveTo((a[0]+e[0])/2,Math.max(a[1],e[1])+S(.06),e[0],e[1]);c.stroke();M('faden',(a[0]+e[0])/2,(a[1]+e[1])/2+S(.03),S(.16))}c.restore()}
  // Aktenschränke am Boden
  [[.11,.76],[.89,.77],[.25,.84]].slice(0,L('akten')).forEach((p,k)=>{P.sprite(c,'au_akten',X(p[0]),Y(p[1]),S(.34),{flip:p[0]>.5});M('akten',X(p[0]),Y(p[1]),S(.34))});
  // Kamera-Augen an der Decke
  [[.13,.1],[.87,.1]].slice(0,L('kamera')).forEach((p,k)=>{const a=Math.sin(t*.6+k*2)*.12;P.sprite(c,'au_kamera',X(p[0]),Y(p[1]),S(.13),{flip:p[0]>.5,rot:a});M('kamera',X(p[0]),Y(p[1]),S(.13));
   c.save();c.globalCompositeOperation='lighter';const gg=c.createRadialGradient(X(p[0]+(p[0]>.5?-.03:.03)),Y(p[1]+.01),0,X(p[0]),Y(p[1]),S(.05));gg.addColorStop(0,'rgba(255,40,50,.5)');gg.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=gg;c.fillRect(0,0,W,H);c.restore()});
  // Allsehendes Auge schwebt über dem Neon-Auge
  if(all){c.save();c.globalCompositeOperation='lighter';for(let i=0;i<14;i++){const a=i/14*TAU+t*.1;c.strokeStyle=`rgba(255,200,80,${.06+.05*Math.sin(t*2+i)})`;c.lineWidth=2;c.beginPath();c.moveTo(X(.5),Y(.13));c.lineTo(X(.5)+Math.cos(a)*S(.5),Y(.13)+Math.sin(a)*S(.5));c.stroke()}c.restore();
   P.sprite(c,'au_allsehend',X(.5),Y(.12)+Math.sin(t*.7)*S(.01),S(.2),{glow:'rgba(255,170,60,.8)'});M('allsehend',X(.5),Y(.12),S(.2))}
  // Große Enthüllung: Lichtstrahl und leuchtendes Dossier auf dem Tisch
  if(en){c.save();c.globalCompositeOperation='lighter';const pg=c.createLinearGradient(0,0,0,Y(.62));pg.addColorStop(0,`rgba(255,240,200,${.04+aha*.2})`);pg.addColorStop(1,`rgba(255,220,150,${.18+aha*.3})`);c.fillStyle=pg;c.beginPath();c.moveTo(X(.48),0);c.lineTo(X(.52),0);c.lineTo(X(.56),Y(.62));c.lineTo(X(.42),Y(.62));c.fill();c.restore();
   P.sprite(c,'au_enthuellung',X(.49),Y(.55),S(.17),{glow:'rgba(255,230,160,.9)'});M('enthuellung',X(.49),Y(.55),S(.17))}
  if(st.focus&&sp[st.focus]&&!mini)P.mark(c,...sp[st.focus],t)
 }
 raf=requestAnimationFrame(frame);
 return{set(s){const k=JSON.stringify(s.lvl||{});if(k!==JSON.stringify(st.lvl||{}))lay=null;st={...st,...s}},aha(){aha=1;if(!raf&&alive&&vis)raf=requestAnimationFrame(frame)},
  destroy(){alive=false;cancelAnimationFrame(raf);ro.disconnect();io.disconnect()}}}
return{mount}})();
