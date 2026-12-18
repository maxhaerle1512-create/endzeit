/* Endzeit – Tempel des Ordens (reine Darstellung auf Canvas).
   Drei Säulen – Endzeit (Bernstein), Erwachen (Türkis/Violett), Das Auge (Rot) – füllen sich von unten mit Energie.
   Über ihnen schläft ein Auge im Dreieck, das sich mit der Gesamtladung öffnet. Elite: alles wird Gold, Lichtkrone, Funkenregen.
   set({fill:[0..1,0..1,0..1], elite}) · pulse(i) lässt eine Säule aufleuchten · ascend() = Aufnahme-Sequenz · destroy().
   mini:true → kleine Ansicht für die Startseite. */
window.ORDENBASE=(()=>{
const TAU=Math.PI*2,RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const COL=[['#ffb000','#ffd23f','255,176,0'],['#3ff2e0','#a06bff','63,242,224'],['#ff2a3d','#ff8a96','255,42,61']];
const LBL=['ENDZEIT','ERWACHEN','DAS AUGE'];
function rng(s){return()=>(s=(s*16807)%2147483647)/2147483647}
// 1.3 Gemalte Halle (Astra): Tresortür und drei Energiesäulen als eigene Bilder; Positionen in Bruchteilen des Hallenbildes
const ORP=['or_halle','or_tuer','or_s_end','or_s_erw','or_s_au'];if(window.PAINT)ORP.forEach(n=>PAINT.img(n));
const HALL={door:[.5,.31,.232],pil:[[.27,.72],[.5,.73],[.73,.72]],ph:.31,tube:[[.36,.64,.13,.49],[.33,.67,.13,.55],[.38,.63,.11,.53]]};
const GOLD=['#ffb000','#fff1b0','255,210,80'],cl=x=>Math.max(0,Math.min(1,x)),ease=x=>x<.5?2*x*x:1-Math.pow(-2*x+2,2)/2;
function mount(cv,opt={}){
 const mini=!!opt.mini;let st={fill:[0,0,0],elite:false},W=0,H=0,dpr=1,raf=0,alive=true,vis=true,asc=0,openT=-1,lastT=0;const pul=[0,0,0];const t0=performance.now();
 const ctx=cv.getContext('2d'),R=rng(13),stars=[],sparks=[];for(let i=0;i<(mini?60:150);i++)stars.push({x:R(),y:R()*.8,r:.4+R()*1.3,ph:R()*TAU});
 function size(){const r=cv.getBoundingClientRect();dpr=Math.min(mini?1.5:2,devicePixelRatio||1);W=Math.max(10,r.width);H=Math.max(10,r.height);cv.width=W*dpr;cv.height=H*dpr;kick()}
 const kick=()=>{if(!raf&&alive)raf=requestAnimationFrame(frame)};
 const ro=new ResizeObserver(size);ro.observe(cv);size();if(!mini&&window.PAINT)PAINT.on(()=>{if(alive)kick()}); // Hallenbilder geladen → neu zeichnen
 const io=new IntersectionObserver(e=>{vis=e[0].isIntersecting;if(vis)kick()});io.observe(cv);
 const tot=()=>(st.fill[0]+st.fill[1]+st.fill[2])/3;
 function eye(c,x,y,s,t){const open=st.elite?1:Math.min(1,tot()),gold=st.elite||asc>0;
  const nr=st.elite?36:10+Math.round(open*14);c.save();c.translate(x,y);c.rotate(RM?0:t*(st.elite?.06:.025));
  for(let i=0;i<nr;i++){const a=i/nr*TAU,l=s*(1.5+open*.8+(st.elite?.6+.2*Math.sin(t*2+i):0));c.strokeStyle=gold?`rgba(255,215,120,${.18+.1*Math.sin(t*3+i)})`:`rgba(232,195,106,${.05+.1*open})`;c.lineWidth=s*(st.elite?.07:.035);c.beginPath();c.moveTo(Math.cos(a)*s*.75,Math.sin(a)*s*.75);c.lineTo(Math.cos(a)*l,Math.sin(a)*l);c.stroke()}
  c.restore();
  const g=c.createRadialGradient(x,y,0,x,y,s*2.2);g.addColorStop(0,`rgba(255,225,150,${(gold?.55:.12+.3*open)})`);g.addColorStop(1,'rgba(255,225,150,0)');c.fillStyle=g;c.beginPath();c.arc(x,y,s*2.2,0,TAU);c.fill();
  c.strokeStyle=gold?'#ffe7a0':`rgba(232,195,106,${.5+.5*open})`;c.lineWidth=Math.max(1.5,s*.07);c.shadowColor='#e8c36a';c.shadowBlur=gold?25:8*open;
  c.beginPath();c.moveTo(x,y-s);c.lineTo(x+s*.95,y+s*.62);c.lineTo(x-s*.95,y+s*.62);c.closePath();c.stroke();c.shadowBlur=0;
  const blink=RM?1:Math.max(.1,1-Math.max(0,Math.sin(t*.6)-.985)*60),lid=Math.max(.06,open)*blink;
  c.save();c.beginPath();c.ellipse(x,y+s*.13,s*.5,s*.26*lid,0,0,TAU);c.fillStyle='rgba(8,8,24,.95)';c.fill();c.strokeStyle=gold?'#ffe7a0':'rgba(232,195,106,.85)';c.lineWidth=Math.max(1,s*.045);c.stroke();c.clip();
  const lx=x+Math.sin(t*.45)*s*.09,ly=y+s*.13,ig=c.createRadialGradient(lx,ly,0,lx,ly,s*.21);
  ig.addColorStop(0,'#fff8e0');ig.addColorStop(.35,gold?'#ffd23f':'#7fe3ff');ig.addColorStop(1,gold?'#8a4a00':'#2a1a6e');c.fillStyle=ig;c.beginPath();c.arc(lx,ly,s*.2,0,TAU);c.fill();
  c.fillStyle='#04040e';c.beginPath();c.arc(lx,ly,s*.075,0,TAU);c.fill();c.restore()}
 function pillar(c,i,x,y,w,h,t){const f=Math.max(0,Math.min(1,st.fill[i]||0)),[c1,c2,rgb]=st.elite?['#ffd23f','#fff1b0','255,210,80']:COL[i],full=f>=1;
  // Sockel und Kapitell
  c.fillStyle='#231f3e';c.fillRect(x-w*.18,y+h,w*1.36,h*.05);c.fillRect(x-w*.18,y-h*.06,w*1.36,h*.06);
  c.fillStyle='#14122a';c.fillRect(x,y,w,h);
  // Energie füllt von unten
  const fy=y+h*(1-f),lg=c.createLinearGradient(0,fy,0,y+h);lg.addColorStop(0,c2);lg.addColorStop(1,c1);
  c.save();c.globalAlpha=.85+.15*Math.sin(t*2+i);c.fillStyle=lg;c.fillRect(x,fy,w,y+h-fy);c.restore();
  if(f>0&&f<1){c.fillStyle=`rgba(${rgb},.9)`;for(let k=0;k<5;k++){const wx=x+w*(k+.5)/5,wy=fy+Math.sin(t*3+k+i)*3;c.beginPath();c.arc(wx,wy,2,0,TAU);c.fill()}}
  // Glas-Rand und Rillen
  c.strokeStyle=`rgba(${rgb},${.35+.4*f})`;c.lineWidth=2;c.strokeRect(x,y,w,h);c.strokeStyle='rgba(0,0,0,.25)';for(let k=1;k<4;k++){c.beginPath();c.moveTo(x+w*k/4,y+4);c.lineTo(x+w*k/4,y+h-4);c.stroke()}
  const pu=pul[i];if(full||pu>0){const a=(full?.35+.2*Math.sin(t*2+i):0)+pu;const gl=c.createRadialGradient(x+w/2,y+h/2,0,x+w/2,y+h/2,w*2.2);gl.addColorStop(0,`rgba(${rgb},${Math.min(.8,a)})`);gl.addColorStop(1,`rgba(${rgb},0)`);c.fillStyle=gl;c.fillRect(x-w*2,y-h*.1,w*5,h*1.2)}
  // Lichtstrahl zur Spitze, wenn voll
  if(full){c.strokeStyle=`rgba(${rgb},${.4+.3*Math.sin(t*4+i)})`;c.lineWidth=w*.18;c.beginPath();c.moveTo(x+w/2,y-h*.06);c.lineTo(W/2,H*.2);c.stroke()}
  if(!mini){c.save();c.font=`800 ${Math.max(10,Math.min(14,w*.2))}px Barlow,system-ui`;c.textAlign='center';c.fillStyle=full?'#fff6d8':'rgba(220,210,255,.8)';c.fillText(LBL[i],x+w/2,y+h+h*.13);
   c.font=`800 ${Math.max(12,Math.min(22,w*.32))}px Barlow,system-ui`;c.fillStyle=c1;c.shadowColor=c1;c.shadowBlur=10;c.fillText(Math.floor(f*100)+' %',x+w/2,y+h*.5);c.restore()}}
 function frame(now){raf=0;if(!alive)return;if(!vis&&mini)return;const t=(now-t0)/1000,c=ctx;lastT=t;c.setTransform(dpr,0,0,dpr,0,0);
  for(let i=0;i<3;i++)pul[i]=Math.max(0,pul[i]-.01);if(asc>0)asc=Math.max(0,asc-.004);
  const pm=!mini&&window.PAINT&&PAINT.ready(ORP);if(pm)painted(c,t);else{
  const sky=c.createLinearGradient(0,0,0,H);if(st.elite){sky.addColorStop(0,'#1a1004');sky.addColorStop(.6,'#2a1a08');sky.addColorStop(1,'#120a02')}else{sky.addColorStop(0,'#04051a');sky.addColorStop(.6,'#100c34');sky.addColorStop(1,'#1a1238')}
  c.fillStyle=sky;c.fillRect(0,0,W,H);
  for(const s of stars){c.fillStyle=st.elite?`rgba(255,220,140,${.3+.4*Math.sin(t*1.5+s.ph)})`:`rgba(255,250,230,${.3+.35*Math.sin(t*1.5+s.ph)})`;c.fillRect(s.x*W,s.y*H,s.r,s.r)}
  const fl=c.createLinearGradient(0,H*.86,0,H);fl.addColorStop(0,st.elite?'#3a2508':'#191335');fl.addColorStop(1,'#07051a');c.fillStyle=fl;c.fillRect(0,H*.86,W,H*.14);
  c.strokeStyle=st.elite?'rgba(255,210,80,.25)':'rgba(232,195,106,.12)';c.lineWidth=1;for(let i=-7;i<=7;i++){c.beginPath();c.moveTo(W/2+i*W*.02,H*.86);c.lineTo(W/2+i*W*.17,H);c.stroke()}
  const pw=Math.min(W*.12,H*.2),gap=Math.min(W*.13,pw*1.4),x0=W/2-(pw*3+gap*2)/2,py=H*.42,ph=H*.38;
  for(let i=0;i<3;i++)pillar(c,i,x0+i*(pw+gap),py,pw,ph,t);
  const es=Math.min(W,H)*(mini?.15:.12);eye(c,W/2,H*.2,es,t);
  }
  // Funken (Elite oder Aufnahme)
  if((st.elite||asc>0)&&!RM&&sparks.length<(mini?40:140))for(let k=0;k<3;k++)sparks.push({x:W/2+(Math.random()-.5)*W*.9,y:-10,v:.6+Math.random()*1.6,s:1+Math.random()*2.2});
  for(let k=sparks.length-1;k>=0;k--){const p=sparks[k];p.y+=p.v;p.x+=Math.sin(t*2+k)*.3;c.fillStyle=`rgba(255,${200+Math.floor(Math.random()*40)},120,.85)`;c.fillRect(p.x,p.y,p.s,p.s);if(p.y>H)sparks.splice(k,1)}
  if(asc>0){c.fillStyle=`rgba(255,240,200,${Math.min(.85,asc*1.2)*(pm?.25:1)})`;c.fillRect(0,0,W,H)}
  if(!RM||asc>0||pul.some(x=>x>0))raf=requestAnimationFrame(frame)}
 // Halle: Tresortür (öffnet sich erst für die Elite), davor drei Glassäulen mit echter Ladung
 function painted(c,t){const P=PAINT,r=P.cover(c,'or_halle',W,H,.5,.5),X=f=>r.x+f*r.w,Y=f=>r.y+f*r.h,S=f=>f*r.h,el=st.elite;
  const dop=el?(openT>=0?cl((t-openT)/3):1):0,dx=X(HALL.door[0]),dy=Y(HALL.door[1]),dr=S(HALL.door[2]),all=tot();
  c.save();c.globalCompositeOperation='lighter';
  if(dop>0){let g=c.createRadialGradient(dx,dy,0,dx,dy,dr*2.4);g.addColorStop(0,`rgba(255,225,150,${.55*dop})`);g.addColorStop(1,'rgba(255,200,90,0)');c.fillStyle=g;c.fillRect(0,0,W,H);
   for(let i=0;i<16;i++){const a=i/16*TAU+t*.08;c.strokeStyle=`rgba(255,215,130,${(.06+.05*Math.sin(t*2+i))*dop})`;c.lineWidth=dr*.08;c.beginPath();c.moveTo(dx,dy);c.lineTo(dx+Math.cos(a)*dr*3,dy+Math.sin(a)*dr*3);c.stroke()}}
  c.restore();
  if(dop<1){const a=ease(cl(dop/.45)),b=ease(cl((dop-.45)/.55));c.save();c.translate(dx+b*dr*2.15,dy);c.rotate(a*Math.PI*.55+b*.5);c.scale(1-.15*b,1-.15*b);
   P.sprite(c,'or_tuer',0,0,dr*2.06);c.globalCompositeOperation='lighter';const g=c.createRadialGradient(0,0,0,0,0,dr*.55);g.addColorStop(0,`rgba(255,205,90,${.12+.35*all+(all>=1?.2*Math.sin(t*3):0)})`);g.addColorStop(1,'rgba(255,205,90,0)');c.fillStyle=g;c.beginPath();c.arc(0,0,dr*.55,0,TAU);c.fill();c.restore()}
  const N=['or_s_end','or_s_erw','or_s_au'];
  HALL.pil.forEach((p,i)=>{const im=P.img(N[i]),h=S(HALL.ph),w=h*im.naturalWidth/im.naturalHeight,x=X(p[0]),y=Y(p[1]),f=el?1:cl(st.fill[i]||0),[c1,c2,rgb]=el?GOLD:COL[i];
   P.sprite(c,N[i],x,y,h);
   const T=HALL.tube[i],tx=x-w/2+T[0]*w,tw=(T[1]-T[0])*w,ty0=y-h/2+T[2]*h,ty1=y-h/2+T[3]*h,th=ty1-ty0;
   c.save();c.globalCompositeOperation='lighter';
   if(f>0){const fy=ty1-th*f,g=c.createLinearGradient(0,fy,0,ty1);g.addColorStop(0,c2);g.addColorStop(1,c1);c.globalAlpha=.6+.15*Math.sin(t*2+i);c.fillStyle=g;c.beginPath();c.ellipse(x,fy,tw/2,tw*.12,0,0,TAU);c.fill();c.fillRect(tx,fy,tw,ty1-fy);
    c.globalAlpha=1;c.fillStyle=`rgba(${rgb},.9)`;for(let k=0;k<6;k++){const u=((t*.35+k/6+i*.13)%1),by=ty1-u*(ty1-fy);c.beginPath();c.arc(tx+tw*(.2+.6*((k*37%10)/10)),by,Math.max(1,tw*.04)*(1-u*.5),0,TAU);c.fill()}
    const gl=c.createRadialGradient(x,(fy+ty1)/2,0,x,(fy+ty1)/2,w*1.1);gl.addColorStop(0,`rgba(${rgb},${.16+.22*f+pul[i]*.5})`);gl.addColorStop(1,`rgba(${rgb},0)`);c.fillStyle=gl;c.fillRect(x-w*1.2,ty0-h*.2,w*2.4,h*1.2)}
   if(f>=1&&dop<1){c.strokeStyle=`rgba(${rgb},${.35+.3*Math.sin(t*4+i)})`;c.lineWidth=Math.max(2,tw*.12);c.beginPath();c.moveTo(x,ty0);c.quadraticCurveTo((x+dx)/2,Math.min(ty0,dy)-dr*.3,dx,dy);c.stroke()}
   c.restore();
   const fs=Math.max(11,Math.min(20,h*.07));c.save();c.font=`800 ${fs}px Barlow,system-ui`;c.textAlign='center';c.textBaseline='middle';const tl=Math.floor(f*100)+' %',ly=Math.min(y+h/2+fs*.9,H-fs*.75);c.lineJoin='round';c.lineWidth=fs*.3;c.strokeStyle='rgba(5,4,10,.85)';c.strokeText(tl,x,ly);c.fillStyle=`rgb(${rgb})`;c.shadowColor=`rgba(${rgb},.8)`;c.shadowBlur=8;c.fillText(tl,x,ly);c.restore()})}
 return{set(s){st={...st,...s};kick()},pulse(i){pul[i]=.8;kick()},ascend(){asc=RM?0:1;openT=RM?-1:lastT;kick()},destroy(){alive=false;cancelAnimationFrame(raf);ro.disconnect();io.disconnect()}}}
return{mount}})();
