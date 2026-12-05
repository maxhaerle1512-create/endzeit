/* Endzeit – Tempel des Ordens (reine Darstellung auf Canvas).
   Nachthimmel, fünf Säulen mit Inschriften, darüber das Auge im Dreieck. Je höher der Rang, desto mehr Säulen
   leuchten und desto heller strahlt das Auge. Gesammelte Fragmente schweben als Zeichen um das Auge.
   set({rang, frag}) · pulse() bei Erfolg · destroy(). mini:true → kleine Ansicht für die Startseite. */
window.ORDENBASE=(()=>{
const TAU=Math.PI*2,RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
// Die Säulen tragen ein Wort – wer genau hinsieht, erkennt die Anfangsbuchstaben.
const PILLARS=['Stille','Ehrlichkeit','Hinterfragen','Erkenntnis','Nichtwissen'];
function rng(s){return()=>(s=(s*16807)%2147483647)/2147483647}
function mount(cv,opt={}){
 const mini=!!opt.mini;let st={rang:0,frag:[]},W=0,H=0,dpr=1,raf=0,alive=true,vis=true,pulse=0;const t0=performance.now();
 const ctx=cv.getContext('2d');const R=rng(7);const stars=[];for(let i=0;i<(mini?70:160);i++)stars.push({x:R(),y:R()*.75,r:.4+R()*1.3,ph:R()*TAU});
 const motes=[];for(let i=0;i<(mini?14:40);i++)motes.push({x:R(),y:R(),s:.2+R()*.6,ph:R()*TAU});
 function size(){const r=cv.getBoundingClientRect();dpr=Math.min(mini?1.5:2,devicePixelRatio||1);W=Math.max(10,r.width);H=Math.max(10,r.height);cv.width=W*dpr;cv.height=H*dpr;if(!raf&&alive)raf=requestAnimationFrame(frame)}
 const ro=new ResizeObserver(size);ro.observe(cv);size();
 const io=new IntersectionObserver(e=>{vis=e[0].isIntersecting;if(vis&&alive&&!raf)raf=requestAnimationFrame(frame)});io.observe(cv);
 function eye(c,x,y,s,t,glow){
  // Strahlen
  const nr=8+st.rang*4;c.save();c.translate(x,y);c.rotate(RM?0:t*.03);
  for(let i=0;i<nr;i++){const a=i/nr*TAU;c.strokeStyle=`rgba(232,195,106,${(.05+.05*st.rang)*glow})`;c.lineWidth=s*.04;c.beginPath();c.moveTo(Math.cos(a)*s*.7,Math.sin(a)*s*.7);c.lineTo(Math.cos(a)*s*(1.6+st.rang*.25),Math.sin(a)*s*(1.6+st.rang*.25));c.stroke()}
  c.restore();
  const g=c.createRadialGradient(x,y,0,x,y,s*1.6);g.addColorStop(0,`rgba(255,230,160,${.35*glow})`);g.addColorStop(1,'rgba(255,230,160,0)');c.fillStyle=g;c.beginPath();c.arc(x,y,s*1.6,0,TAU);c.fill();
  // Dreieck
  c.strokeStyle=`rgba(240,205,120,${.6+.4*glow})`;c.lineWidth=Math.max(1.5,s*.06);c.beginPath();c.moveTo(x,y-s);c.lineTo(x+s*.92,y+s*.6);c.lineTo(x-s*.92,y+s*.6);c.closePath();c.stroke();
  // Auge
  const blink=RM?1:Math.max(.08,1-Math.max(0,Math.sin(t*.7)-.985)*60);
  c.save();c.beginPath();c.ellipse(x,y+s*.12,s*.48,s*.24*blink,0,0,TAU);c.fillStyle='rgba(10,12,30,.9)';c.fill();c.strokeStyle=`rgba(240,205,120,${.7+.3*glow})`;c.lineWidth=Math.max(1,s*.04);c.stroke();c.clip();
  const lx=x+Math.sin(t*.5)*s*.08,ly=y+s*.12;const ig=c.createRadialGradient(lx,ly,0,lx,ly,s*.2);ig.addColorStop(0,'#fff6d8');ig.addColorStop(.35,'#7fe3ff');ig.addColorStop(1,'#2a1a6e');
  c.fillStyle=ig;c.beginPath();c.arc(lx,ly,s*.19,0,TAU);c.fill();c.fillStyle='#05060f';c.beginPath();c.arc(lx,ly,s*.08,0,TAU);c.fill();c.restore()}
 function pillar(c,x,y,w,h,lit,label,t,i){
  const g=c.createLinearGradient(x,y,x+w,y);g.addColorStop(0,lit?'#3a3450':'#1b1a2a');g.addColorStop(.5,lit?'#6a5f86':'#2c2a40');g.addColorStop(1,lit?'#2d2842':'#141322');
  c.fillStyle=g;c.fillRect(x,y,w,h);
  // Kannelierung
  c.strokeStyle='rgba(0,0,0,.25)';c.lineWidth=1;for(let k=1;k<4;k++){c.beginPath();c.moveTo(x+w*k/4,y+6);c.lineTo(x+w*k/4,y+h-6);c.stroke()}
  c.fillStyle=lit?'#8a7fa8':'#34314a';c.fillRect(x-w*.15,y-h*.04,w*1.3,h*.05);c.fillRect(x-w*.15,y+h-h*.01,w*1.3,h*.05);
  if(lit){const a=.25+.2*Math.sin(t*1.2+i);const gl=c.createRadialGradient(x+w/2,y+h*.5,0,x+w/2,y+h*.5,w*1.6);gl.addColorStop(0,`rgba(127,227,255,${a})`);gl.addColorStop(1,'rgba(127,227,255,0)');c.fillStyle=gl;c.fillRect(x-w,y,w*3,h)}
  if(!mini&&label){c.save();c.translate(x+w/2,y+h*.5);c.rotate(-Math.PI/2);c.textAlign='center';c.textBaseline='middle';
   const fs=Math.max(9,Math.min(w*.55,h*.075));c.font=`700 ${fs}px Barlow,system-ui`;
   const first=label[0],rest=label.slice(1),wf=c.measureText(first).width,wr=c.measureText(rest).width,sx=-(wf+wr)/2;
   c.textAlign='left';c.fillStyle=lit?'#ffe7a8':'#a99cc8';c.shadowColor=lit?'#e8c36a':'transparent';c.shadowBlur=lit?10:0;c.fillText(first,sx,0);
   c.shadowBlur=0;c.fillStyle=lit?'rgba(240,230,255,.75)':'rgba(170,160,200,.55)';c.fillText(rest,sx+wf,0);c.restore()}}
 function frame(now){raf=0;if(!alive)return;if(!vis&&mini)return;
  const t=(now-t0)/1000,c=ctx;c.setTransform(dpr,0,0,dpr,0,0);
  const glow=Math.min(1,.35+st.rang*.16+pulse);pulse=Math.max(0,pulse-.012);
  const sky=c.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#04051a');sky.addColorStop(.6,'#120c38');sky.addColorStop(1,'#1d1240');c.fillStyle=sky;c.fillRect(0,0,W,H);
  for(const s of stars){c.fillStyle=`rgba(255,250,230,${.35+.35*Math.sin(t*1.5+s.ph)})`;c.fillRect(s.x*W,s.y*H,s.r,s.r)}
  // Boden
  const fl=c.createLinearGradient(0,H*.82,0,H);fl.addColorStop(0,'#1a1436');fl.addColorStop(1,'#08061a');c.fillStyle=fl;c.fillRect(0,H*.82,W,H*.18);
  c.strokeStyle='rgba(232,195,106,.15)';c.lineWidth=1;for(let i=-6;i<=6;i++){c.beginPath();c.moveTo(W/2+i*W*.02,H*.82);c.lineTo(W/2+i*W*.16,H);c.stroke()}
  // Säulen
  const n=5,pw=Math.min(W*.07,H*.12),gap=(W*.84-n*pw)/(n-1),py=H*.34,ph=H*.48;
  for(let i=0;i<n;i++){const x=W*.08+i*(pw+gap);pillar(c,x,py,pw,ph,i<=st.rang,PILLARS[i],t,i)}
  // Gebälk
  c.fillStyle='#2c2744';c.fillRect(W*.05,py-H*.06,W*.9,H*.045);c.fillStyle='rgba(232,195,106,.35)';c.fillRect(W*.05,py-H*.06,W*.9,2);
  // Auge
  const es=Math.min(W,H)*(mini?.17:.15);eye(c,W/2,H*.15+es*.2,es,t,glow);
  // Fragmente kreisen um das Auge
  const fr=st.frag||[];fr.forEach((f,k)=>{const a=t*.25+k/Math.max(1,fr.length)*TAU,rx=es*2.1,ry=es*.75,x=W/2+Math.cos(a)*rx,y=H*.15+es*.2+Math.sin(a)*ry;
   c.fillStyle='rgba(255,230,160,.9)';c.shadowColor='#e8c36a';c.shadowBlur=12;c.font=`800 ${Math.max(10,es*.28)}px Barlow,system-ui`;c.textAlign='center';c.textBaseline='middle';c.fillText(f.l||'◆',x,y);c.shadowBlur=0});
  // Staub im Licht
  for(const m of motes){const y=((m.y-t*.01*m.s)%1+1)%1;c.fillStyle=`rgba(255,230,170,${.15+.2*Math.sin(t+m.ph)})`;c.fillRect(m.x*W,y*H,1.5,1.5)}
  if(st.rang>=4){c.fillStyle=`rgba(255,240,200,${.05+.04*Math.sin(t*2)})`;c.fillRect(0,0,W,H)}
  if(!RM||pulse>0)raf=requestAnimationFrame(frame)}
 return{set(s){st={...st,...s};if(!raf&&alive)raf=requestAnimationFrame(frame)},pulse(){pulse=.7;if(!raf&&alive)raf=requestAnimationFrame(frame)},
  destroy(){alive=false;cancelAnimationFrame(raf);ro.disconnect();io.disconnect()}}}
return{mount,PILLARS}})();
