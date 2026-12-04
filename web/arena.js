/* Endzeit – Arena: Angriffsflug zwischen zwei Basen (rein visuell).
   Zeigt nur, was der Server bereits berechnet hat. Jede Gefahrenart hat eine eigene Flugbahn.
   Erweitern: neuen Eintrag in FLY ergänzen (Name = Gefahrenart aus g_hazards auf dem Server). */
window.ARENA=(()=>{
let U=1;const TAU=Math.PI*2,RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd=(a,b)=>a+Math.random()*(b-a),lerp=(a,b,t)=>a+(b-a)*t,ease=t=>t<.5?2*t*t:1-(-2*t+2)**2/2;
const arc=(A,B,t,h)=>[lerp(A[0],B[0],t),lerp(A[1],B[1],t)-Math.sin(t*Math.PI)*h];
// Gefahrenart → Einschlag-Effekt im Bunker (bunker.js) und Titel
const IMPACT={explosion:'atom',strom:'emp',cyber:'glitch',ki:'scan',seuche:'gas',flut:'flood',hitze:'fire',sturm:'static',beben:'lava',einschlag:'meteor',strahlung:'beam',unruhen:'riot',mythos:'static'};
const NAME={explosion:'Raketenangriff',strom:'Stromstoß',cyber:'Cyberangriff',ki:'KI-Übernahme',seuche:'Giftwolke',flut:'Flutwelle',hitze:'Hitzewelle',sturm:'Sturmfront',beben:'Erdbeben',einschlag:'Meteoritenschlag',strahlung:'Strahlenstoß',unruhen:'Brandsätze',mythos:'Panikwelle'};
// Jede Flugbahn: dur (ms), snd (Start-Sound), draw(c, A, B, t, P, H) mit t 0..1, P = Partikel-Helfer, H = Höhe des Overlays
const FLY={
 explosion:{dur:1300,snd:S=>S.whoosh(.9),draw(c,A,B,t,P){const e=ease(t),p=arc(A,B,e,90),q=arc(A,B,Math.max(0,e-.03),90),ang=Math.atan2(p[1]-q[1],p[0]-q[0]);
  P.add(q[0],q[1],rnd(-15,15),rnd(-15,15),.9,'rgba(90,86,82,.55)',rnd(4,7),-10);P.add(q[0],q[1],rnd(-30,30),rnd(-30,30),.25,'#ffb030',rnd(2,4));
  c.save();c.translate(...p);c.rotate(ang);c.scale(U*1.5,U*1.5);c.fillStyle='#2a2e34';c.fillRect(-12,-3.5,24,7);c.fillStyle='#c8102e';c.beginPath();c.moveTo(12,-3.5);c.lineTo(19,0);c.lineTo(12,3.5);c.fill();
  c.fillStyle='#4a4e58';c.beginPath();c.moveTo(-12,-3.5);c.lineTo(-17,-8);c.lineTo(-8,-3.5);c.moveTo(-12,3.5);c.lineTo(-17,8);c.lineTo(-8,3.5);c.fill();
  c.globalCompositeOperation='lighter';c.fillStyle='rgba(255,170,40,.9)';c.beginPath();c.ellipse(-16,0,6+Math.random()*4,3,0,0,TAU);c.fill();c.restore()}},
 strom:{dur:1100,snd:S=>S.zap(),draw(c,A,B,t){const n=14,reach=Math.min(1,t*1.6);c.save();c.globalCompositeOperation='lighter';
  for(let k=0;k<2;k++){c.strokeStyle=k?'rgba(255,255,255,.95)':'rgba(120,210,255,.6)';c.lineWidth=k?2:7;c.beginPath();c.moveTo(A[0],A[1]-30);
   for(let i=1;i<=n*reach;i++){const u=i/n,x=lerp(A[0],B[0],u),y=lerp(A[1]-30,B[1]-10,u)+(i<n?rnd(-18,18):0);c.lineTo(x,y)}c.stroke()}
  if(Math.random()<.35){c.fillStyle='rgba(160,230,255,.15)';c.fillRect(0,0,c.canvas.width,c.canvas.height)}c.restore()}},
 cyber:{dur:1500,snd:S=>S.glitch(),draw(c,A,B,t,P){c.save();c.font='bold 13px monospace';c.textAlign='center';
  for(let i=0;i<16;i++){const u=((t*1.6-i*.06)%1+1)%1;if(t*1.6-i*.06<0)continue;const x=lerp(A[0],B[0],u),y=lerp(A[1]-20,B[1]-10,u)+Math.sin(u*12+i)*10;
   c.fillStyle=i%3?'#5fe08a':'#bfffd0';c.fillText(Math.random()<.5?'1':'0',x,y);c.fillStyle='rgba(95,224,138,.25)';c.fillRect(x-6,y-10,12,13)}
  if(Math.random()<.25){const y=rnd(0,c.canvas.height);c.fillStyle=Math.random()<.5?'rgba(0,255,200,.18)':'rgba(255,0,160,.15)';c.fillRect(0,y,c.canvas.width,rnd(3,12))}c.restore()}},
 ki:{dur:1500,snd:S=>S.laser(),draw(c,A,B,t){const e=lerp(A[0],B[0],ease(Math.min(1,t*1.2))),ey=Math.min(A[1],B[1])-70-Math.sin(t*6)*6;c.save();
  c.fillStyle='#1a0606';c.beginPath();c.ellipse(e,ey,22,11,0,0,TAU);c.fill();c.fillStyle='#ff2b2b';c.beginPath();c.arc(e,ey,7,0,TAU);c.fill();c.fillStyle='#fff';c.beginPath();c.arc(e-2,ey-2,2,0,TAU);c.fill();
  if(t>.45){const sx=B[0]+Math.sin(t*14)*40;c.globalCompositeOperation='lighter';c.fillStyle='rgba(255,40,40,.22)';c.beginPath();c.moveTo(e,ey+8);c.lineTo(sx-24,B[1]+10);c.lineTo(sx+24,B[1]+10);c.fill();
   c.strokeStyle='rgba(255,80,80,.9)';c.lineWidth=1.5;c.beginPath();c.moveTo(e,ey+8);c.lineTo(sx,B[1]+10);c.stroke()}c.restore()}},
 seuche:{dur:1700,snd:S=>S.gas(2),draw(c,A,B,t,P){const p=arc(A,B,ease(t),30);for(let i=0;i<3;i++)P.add(p[0]+rnd(-14,14),p[1]+rnd(-10,10),rnd(-8,8),rnd(-12,4),1.2,'rgba(120,255,90,.28)',rnd(8,16),0,.9);
  c.save();c.fillStyle='rgba(30,60,20,.85)';c.beginPath();c.arc(p[0],p[1],7,0,TAU);c.fill();c.strokeStyle='#9fff6a';c.lineWidth=2;c.beginPath();for(let k=0;k<3;k++){const a=k*TAU/3+t*8;c.moveTo(p[0],p[1]);c.lineTo(p[0]+Math.cos(a)*10,p[1]+Math.sin(a)*10)}c.stroke();c.restore()}},
 flut:{dur:1600,snd:S=>S.water(2),draw(c,A,B,t,P,H){const x=lerp(A[0]-40,B[0]+30,ease(t)),gy=H-8,top=gy-60-Math.sin(t*Math.PI)*30;c.save();
  const g=c.createLinearGradient(0,top,0,gy);g.addColorStop(0,'rgba(120,200,255,.95)');g.addColorStop(1,'rgba(20,80,150,.85)');c.fillStyle=g;c.beginPath();c.moveTo(-10,gy);c.lineTo(x-90,gy);
  c.quadraticCurveTo(x-30,top-10,x,top+14);c.quadraticCurveTo(x+18,top+30,x+8,gy);c.closePath();c.fill();for(let i=0;i<3;i++)P.add(x+rnd(-6,10),top+rnd(0,14),rnd(10,60),rnd(-60,-10),.6,'rgba(220,245,255,.9)',rnd(1.5,3),180);c.restore()}},
 hitze:{dur:1500,snd:S=>S.fire(2),draw(c,A,B,t,P,H){const x=lerp(A[0],B[0],ease(t));c.save();c.globalCompositeOperation='lighter';
  for(let i=0;i<5;i++){c.strokeStyle=`rgba(255,${120+i*20},40,${.35-i*.05})`;c.lineWidth=10-i;c.beginPath();for(let y=10;y<H;y+=8){const xx=x-i*14+Math.sin(y/14+t*20+i)*6;y===10?c.moveTo(xx,y):c.lineTo(xx,y)}c.stroke()}
  c.fillStyle=`rgba(255,90,10,${.08+.06*Math.sin(t*30)})`;c.fillRect(0,0,c.canvas.width,c.canvas.height);P.add(x,H-10,rnd(-20,20),rnd(-80,-30),.7,'#ff8a2a',rnd(2,4));c.restore()}},
 sturm:{dur:1600,snd:S=>S.whoosh(1.4),draw(c,A,B,t,P,H){const x=lerp(A[0],B[0],ease(t)),gy=B[1]+20;c.save();c.strokeStyle='rgba(200,210,220,.7)';
  for(let i=0;i<9;i++){const y=gy-i*12,r=6+i*4;c.lineWidth=2;c.beginPath();c.ellipse(x+Math.sin(t*25+i)*4,y,r,r*.3,0,t*20+i,t*20+i+4.2);c.stroke()}
  for(let i=0;i<3;i++)P.add(x+rnd(-30,30),gy-rnd(0,90),rnd(-90,90),rnd(-30,10),.5,'rgba(140,120,100,.8)',rnd(1.5,3));
  c.strokeStyle='rgba(220,230,240,.35)';for(let i=0;i<6;i++){const y=rnd(0,H),l=rnd(30,90);c.beginPath();c.moveTo(x-140+rnd(0,40),y);c.lineTo(x-140+l,y);c.stroke()}c.restore()}},
 beben:{dur:1500,snd:S=>S.rumble(2),draw(c,A,B,t,P,H){const gy=H-12,x=lerp(A[0],B[0],ease(t));c.save();c.strokeStyle='#120a06';c.lineWidth=3;c.beginPath();c.moveTo(A[0],gy);
  let y=gy;for(let xx=A[0];xx<=x;xx+=10){y=gy+Math.sin(xx*.7)*4;c.lineTo(xx,y)}c.stroke();c.strokeStyle='rgba(255,120,40,.6)';c.lineWidth=1;c.stroke();
  c.strokeStyle=`rgba(255,200,120,${.5*(1-t)})`;c.lineWidth=2;c.beginPath();c.ellipse(x,gy,20+t*40,5+t*8,0,0,TAU);c.stroke();P.add(x,gy,rnd(-30,30),rnd(-70,-20),.5,'#6a5040',rnd(2,3.5),220);
  c.canvas.style.transform=`translate(${rnd(-2,2)}px,${rnd(-2,2)}px)`;c.restore()}},
 einschlag:{dur:1300,snd:S=>S.whoosh(1),draw(c,A,B,t,P){const s=[A[0]-20,-30],p=[lerp(s[0],B[0],ease(t)),lerp(s[1],B[1]-6,ease(t))];
  for(let k=0;k<3;k++)P.add(p[0]+rnd(-4,4),p[1]+rnd(-4,4),rnd(-50,-10),rnd(-50,-10),.5,k?'#ff8a2a':'#ffd27a',rnd(2,4.5));
  c.save();c.fillStyle='#4a3a2a';c.beginPath();c.arc(p[0],p[1],9,0,TAU);c.fill();c.globalCompositeOperation='lighter';c.fillStyle='rgba(255,170,60,.55)';c.beginPath();c.arc(p[0],p[1],15,0,TAU);c.fill();c.restore()}},
 strahlung:{dur:1400,snd:S=>S.beam(1.4),draw(c,A,B,t){const r=Math.min(1,t*1.5);c.save();c.globalCompositeOperation='lighter';const x=lerp(A[0],B[0],r),y=lerp(A[1]-25,B[1]-10,r);
  const g=c.createLinearGradient(A[0],A[1],x,y);g.addColorStop(0,'rgba(200,255,80,.1)');g.addColorStop(1,'rgba(220,255,90,.9)');c.strokeStyle=g;c.lineWidth=8+Math.sin(t*40)*3;c.beginPath();c.moveTo(A[0],A[1]-25);c.lineTo(x,y);c.stroke();
  c.translate(x,y);c.rotate(t*8);c.fillStyle='#ffe23a';for(let k=0;k<3;k++){c.beginPath();c.moveTo(0,0);c.arc(0,0,12,k*TAU/3,k*TAU/3+1);c.fill()}c.fillStyle='#1a1208';c.beginPath();c.arc(0,0,3,0,TAU);c.fill();c.restore()}},
 unruhen:{dur:1500,snd:S=>S.fire(1.4),draw(c,A,B,t,P){c.save();for(let i=0;i<4;i++){const u=Math.min(1,Math.max(0,(t-i*.12)/.6));if(u<=0||u>=1)continue;const p=arc([A[0]+rnd(-2,2)+i*6,A[1]-10],[B[0]-20+i*14,B[1]],u,70);
  c.translate(p[0],p[1]);c.rotate(u*14+i);c.fillStyle='#3a6a2a';c.fillRect(-3,-7,6,12);c.fillStyle='#ff8a2a';c.beginPath();c.arc(0,-9,3+Math.random()*2,0,TAU);c.fill();c.setTransform(1,0,0,1,0,0);
  P.add(p[0],p[1],rnd(-10,10),rnd(-20,0),.3,'#ffb030',rnd(1.5,3))}c.restore()}},
 mythos:{dur:1700,snd:S=>S.static(1.4),draw(c,A,B,t,P){const x=lerp(A[0],B[0],ease(t)),y=Math.min(A[1],B[1])-60+Math.sin(t*9)*8;c.save();
  c.fillStyle='#8a909a';c.beginPath();c.ellipse(x,y,26,8,0,0,TAU);c.fill();c.fillStyle='#5fe0ff';c.beginPath();c.ellipse(x,y-5,11,8,0,Math.PI,0);c.fill();
  for(let k=0;k<5;k++){c.fillStyle=['#ff3b3b','#ffd23f','#5fe08a','#3fa9ff','#f78fb3'][k];c.beginPath();c.arc(x-18+k*9,y+2,2,0,TAU);c.fill()}
  if(t>.6){c.globalCompositeOperation='lighter';c.fillStyle='rgba(180,255,120,.22)';c.beginPath();c.moveTo(x-8,y+6);c.lineTo(x-30,B[1]+14);c.lineTo(x+30,B[1]+14);c.lineTo(x+8,y+6);c.fill()}
  c.globalCompositeOperation='source-over';c.font='bold 22px "Black Ops One",Impact,sans-serif';c.textAlign='center';c.fillStyle=`rgba(255,60,60,${Math.random()<.5?.9:.3})`;if(t>.3)c.fillText('PANIK!',x,y-22);c.restore()}}};
// Partikelsystem für die Flugbahnen
function parts(){const L=[];return{L,add(x,y,vx,vy,life,col,r,g=0,grow=0){L.push({x,y,vx,vy,life,max:life,col,r,g,grow})},
 step(c,dt){for(let i=L.length-1;i>=0;i--){const q=L[i];q.life-=dt;if(q.life<=0){L.splice(i,1);continue}q.vy+=q.g*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;const f=q.life/q.max;
  c.globalAlpha=Math.max(0,f);c.fillStyle=q.col;c.beginPath();c.arc(q.x,q.y,q.r*(1+(1-f)*q.grow*2),0,TAU);c.fill()}c.globalAlpha=1}}}
// Flug von A nach B auf dem Overlay-Canvas. A = null → die Krise selbst greift an (kommt von oben).
function fly(cv,A,B,hz){return new Promise(res=>{const f=FLY[hz]||FLY.einschlag,S=window.SFX||{};const dpr=Math.min(2,devicePixelRatio||1),W=cv.clientWidth,H=cv.clientHeight;
 cv.width=W*dpr;cv.height=H*dpr;U=Math.max(1,W/420);const c=cv.getContext('2d'),P=parts(),dur=RM?250:f.dur,t0=performance.now();let last=t0;
 if(!A)A=[B[0]-W*.35,-20];try{(f.snd||(()=>{}))(S)}catch(e){}
 function frame(now){const t=Math.min(1,(now-t0)/dur),dt=Math.min(.05,(now-last)/1000);last=now;c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,W,H);
  try{f.draw(c,A,B,t,P,H)}catch(e){}P.step(c,dt);
  if(t<1)requestAnimationFrame(frame);else{cv.style.transform='';setTimeout(()=>{c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,cv.width,cv.height);res()},60)}}
 requestAnimationFrame(frame)})}
// Schaden pro Gegenstand als Einblendung über der getroffenen Basis
const ISTN=['intakt','beschädigt','stark beschädigt','ZERSTÖRT'],ISTC=['#5fe08a','#ffd23f','#ff8a2a','#ff3b3b'];
return{fly,IMPACT,NAME,FLY,ISTN,ISTC}})();
