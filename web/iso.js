/* Endzeit – isometrischer Bunker (Canvas 2.5D): Außenansicht, Schnittansicht, Licht, Partikel */
window.ISO=(()=>{
const C=Math.cos(Math.PI/6),S=.5,TAU=Math.PI*2,EPS=1e-6;
const RMO=matchMedia('(prefers-reduced-motion: reduce)').matches;
function hx(h){h=h.replace('#','');if(h.length===3)h=[...h].map(c=>c+c).join('');const n=parseInt(h,16);return[n>>16&255,n>>8&255,n&255]}
function sh(h,f){const c=hx(h).map(v=>Math.max(0,Math.min(255,Math.round(f>=0?v+(255-v)*f:v*(1+f)))));return`rgb(${c[0]},${c[1]},${c[2]})`}
function ra(h,a){const c=hx(h);return`rgba(${c[0]},${c[1]},${c[2]},${a})`}
function rng(seed){let s=(seed>>>0)||7;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}}
const WORLD={
 wald:{bg:['#04070d','#0f1c26'],g:'#1b281c',g2:'#22331f',path:'#3a3731',tree:['#0f2418','#173522'],rim:'#7fa3b8',deco:'tree',rock:'#4a4f57'},
 stadt:{bg:['#10040a','#3c0e08'],g:'#291c16',g2:'#33231b',path:'#3e3630',tree:['#1e1614','#2b201c'],rim:'#ff7a3a',deco:'ruin',rock:'#4a3e38'},
 wueste:{bg:['#2a1206','#8a4a18'],g:'#87603a',g2:'#97703f',path:'#6a4a2a',tree:['#35552a','#456a32'],rim:'#ffd59a',deco:'cactus',rock:'#7a5a3a'},
 eis:{bg:['#08101a','#2c3e50'],g:'#9fb0bf',g2:'#bccad6',path:'#76889a',tree:['#162a28','#213a38'],rim:'#eaf6ff',deco:'snowtree',rock:'#64748a'},
 gift:{bg:['#020a02','#143e0c'],g:'#18280f',g2:'#203414',path:'#2c3a20',tree:['#0d1c09','#162c12'],rim:'#7dff3a',deco:'deadtree',rock:'#3a4a2e'},
 mond:{bg:['#000000','#06060e'],g:'#58585e',g2:'#68686e',path:'#4a4a50',tree:[],rim:'#cbd6ff',deco:'crater',rock:'#7a7a80'}};

/* ---------- Grundformen (Szene = Liste von Objekten mit Bounding-Box) ---------- */
function mk(){const L=[],G=[],E=[],A=[],F=[],T=[];return{L,G,E,A,F,T,
 box(x,y,z,w,d,h,col,o={}){L.push({b:[x,x+w,y,y+d,z,z+h],k:'box',x,y,z,w,d,h,col,o});return L[L.length-1]},
 cyl(x,y,z,r,h,col,o={}){L.push({b:[x-r,x+r,y-r,y+r,z,z+h],k:'cyl',x,y,z,r,h,col,o})},
 tree(x,y,r,h,cols,o={}){L.push({b:[x-r*.5,x+r*.5,y-r*.5,y+r*.5,0,h],k:'tree',x,y,r,h,cols,o})},
 cus(b,fn){L.push({b,k:'fn',fn})},
 glow(x,y,z,r,c,a=.8,o={}){G.push(Object.assign({p:[x,y,z],r,c,a},o))},
 emit(x,y,z,ty,rt,o={}){E.push(Object.assign({p:[x,y,z],ty,rt,acc:Math.random()},o))},
 anim(o){A.push(o)},flat(fn){F.push(fn)}}}
function order(L){const n=L.length,dep=Array.from({length:n},()=>[]),ov=(a0,a1,b0,b1)=>a0<b1-EPS&&b0<a1-EPS;
 for(let i=0;i<n;i++){const a=L[i].b;for(let j=i+1;j<n;j++){const b=L[j].b;const ox=ov(a[0],a[1],b[0],b[1]),oy=ov(a[2],a[3],b[2],b[3]);let r=0;
  if(ox&&oy)r=a[4]<b[4]-EPS?-1:b[4]<a[4]-EPS?1:(a[5]<=b[5]?-1:1);
  else if(oy)r=a[1]<=b[0]+EPS?-1:b[1]<=a[0]+EPS?1:0;
  else if(ox)r=a[3]<=b[2]+EPS?-1:b[3]<=a[2]+EPS?1:0;
  else{const sa=a[0]+a[1]+a[2]+a[3],sb=b[0]+b[1]+b[2]+b[3];if(!(a[1]<=b[0]&&b[3]<=a[2])&&!(b[1]<=a[0]&&a[3]<=b[2]))r=sa<sb?-1:1}
  if(r<0)dep[j].push(i);else if(r>0)dep[i].push(j)}}
 const out=[],st=new Uint8Array(n);const vis=i=>{if(st[i])return;st[i]=1;for(const d of dep[i])vis(d);out.push(L[i])};for(let i=0;i<n;i++)vis(i);return out}

/* ---------- Zustand von Gegenständen (Server liefert ihp 0–100) ---------- */
const IST=h=>h==null?0:h<=0?3:h<40?2:h<80?1:0;
function istate(st){const ih=st.ihp||{},o={};for(const k in ih)o[k]=IST(+ih[k]);return o}
// Schadensdarstellung an der Position eines Gegenstands: 1 Rauch+Funken, 2 Feuer, 3 Wrack
function itemFx(s,IS,own,pos){for(const k in pos){const st=IS[k]||0,p=pos[k];if(!st||!own[k]||!p)continue;const[x,y,z]=p;
 if(st===3){s.box(x-.32,y-.26,z,.64,.52,.16,'#2a2420',{top:'#1a1612'});s.box(x-.1,y-.2,z+.16,.5,.12,.08,'#3a322a');s.box(x-.3,y+.05,z+.16,.12,.35,.1,'#4a3e34');s.emit(x,y,z+.3,'smoke',2.2);s.glow(x,y,z+.2,.5,'#ff3b1a',.35,{bl:1.3})}
 else if(st===2){s.emit(x,y,z+.4,'fire',3);s.emit(x,y,z+.5,'smoke',2);s.emit(x,y,z+.3,'spark',2.5);s.glow(x,y,z+.4,.6,'#ff3b1a',.5,{bl:.6})}
 else{s.emit(x,y,z+.4,'smoke',1);s.emit(x,y,z+.3,'spark',1.2);s.glow(x,y,z+.35,.35,'#ffb030',.35,{fl:1})}}}
/* ---------- Szene: Außenansicht ---------- */
function lvOf(st){const l=st.lv||{};return{gen:l.gen||1,cmd:l.cmd||1,lager:l.lager||1,werk:l.werk||1}}
function buildOut(st){const s=mk(),w=WORLD[st.world]||WORLD.wald,R=rng(1337),lv=lvOf(st),gAll=st.gad||{},IS=istate(st),g=Object.fromEntries(Object.entries(gAll).filter(([k])=>IS[k]!==3)),dk0=st.deko||{};
 const T=lv.gen+lv.cmd+lv.lager+lv.werk,hpf=st.dead?0:Math.max(0,Math.min(1,st.hpf??1)),dm=st.dead?4:hpf>.75?0:hpf>.5?1:hpf>.25?2:3;
 const hs=2.5+(T-4)*.09,HH=st.dead?.75:1.7,F=hs+5.4,con=dm>=2?'#4a4e58':'#565c6a',dark='#2e323a';
 // zerstörte Deko fehlt, der Hund geht bei schweren Schäden in Deckung
 const dk={...dk0,lichter:dk0.lichter&&IS.lichter!==3,flagge:dk0.flagge&&IS.flagge!==3,hund:dk0.hund&&dm<2};
 const anchors={roof:[0,0,HH],door:[0,hs,0],gen:[hs+1.2,0,1.2],cmd:[-hs+1.3,-hs+1.3,HH+1.4],lager:[-hs-2,hs+2,.6],werk:[1.5,-hs-2.4,1.2]};
 // Boden
 s.flat((c,P,k)=>{const q=[P(-14,-14),P(14,-14),P(14,14),P(-14,14)],gr=c.createLinearGradient(q[0][0],q[0][1],q[2][0],q[2][1]);gr.addColorStop(0,sh(w.g,-.25));gr.addColorStop(.55,w.g);gr.addColorStop(1,sh(w.g2,-.1));
  c.fillStyle=gr;c.beginPath();q.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath();c.fill();
  const r2=rng(9);for(let i=0;i<220;i++){const x=r2()*28-14,y=r2()*28-14,p=P(x,y);c.fillStyle=r2()<.5?ra(w.g2,.5):ra(sh(w.g,-.4),.45);c.beginPath();c.ellipse(p[0],p[1],(1+r2()*3)*k*.05,(1+r2()*3)*k*.03,0,0,TAU);c.fill()}
  // Platz + Weg
  const pq=[P(-F+.4,-F+.4),P(F-.4,-F+.4),P(F-.4,F-.4),P(-F+.4,F-.4)];c.fillStyle=ra(w.path,.75);c.beginPath();pq.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath();c.fill();
  const wq=[P(-1,F-.4),P(1,F-.4),P(1.2,14),P(-1.2,14)];c.fillStyle=w.path;c.beginPath();wq.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath();c.fill();
  c.strokeStyle='rgba(255,210,63,.35)';c.lineWidth=Math.max(1,k*.05);c.setLineDash([k*.3,k*.3]);c.beginPath();c.moveTo(...P(0,hs+.2));c.lineTo(...P(0,14));c.stroke();c.setLineDash([]);
  c.strokeStyle='rgba(0,0,0,.25)';c.lineWidth=1;for(let i=-F+1.4;i<F;i+=1.4){c.beginPath();c.moveTo(...P(i,-F+.4));c.lineTo(...P(i,F-.4));c.stroke();c.beginPath();c.moveTo(...P(-F+.4,i));c.lineTo(...P(F-.4,i));c.stroke()}
  // Schatten unter der Halle
  c.fillStyle='rgba(0,0,0,.45)';const sq=[P(-hs-.2,-hs+.3),P(hs+.7,-hs+.3),P(hs+.7,hs+.8),P(-hs-.2,hs+.8)];c.beginPath();sq.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath();c.fill();
  if(w.deco==='crater')for(let i=0;i<14;i++){const x=r2()*26-13,y=r2()*26-13;if(Math.abs(x)<F+.5&&Math.abs(y)<F+.5)continue;const p=P(x,y),r=(.6+r2()*1.4)*k;c.fillStyle='rgba(0,0,0,.35)';c.beginPath();c.ellipse(p[0],p[1],r*1.22,r*.7,0,0,TAU);c.fill();c.strokeStyle='rgba(255,255,255,.12)';c.lineWidth=2;c.beginPath();c.ellipse(p[0],p[1]+1,r*1.22,r*.7,0,0,Math.PI);c.stroke()}
  if(st.dead||dm>=2)for(let i=0;i<30;i++){const a=r2()*TAU,d=hs+r2()*3,p=P(Math.cos(a)*d,Math.sin(a)*d);c.fillStyle='rgba(20,14,10,.6)';c.beginPath();c.ellipse(p[0],p[1],k*(.2+r2()*.5),k*(.12+r2()*.3),0,0,TAU);c.fill()}});
 // Haupthalle
 const winLit=i=>!st.dead&&!(dm>=1&&(i*7)%5<dm);
 s.box(-hs,-hs,0,hs*2,hs*2,HH,con,{deco:(c,f,k)=>{const nw=Math.max(3,Math.round(hs*1.4));
  ['r','l'].forEach((fc,fi)=>{for(let i=1;i<nw*2;i++){c.strokeStyle='rgba(0,0,0,.22)';c.lineWidth=1;c.beginPath();const a=f(fc,i/(nw*2),0),b=f(fc,i/(nw*2),1);c.moveTo(...a);c.lineTo(...b);c.stroke()}
   c.strokeStyle='rgba(255,255,255,.08)';c.beginPath();c.moveTo(...f(fc,0,.92));c.lineTo(...f(fc,1,.92));c.stroke();
   if(!st.dead)for(let i=0;i<nw;i++){const u0=(i+.18)/nw,u1=(i+.82)/nw;if(fc==='l'&&u1>.36&&u0<.64)continue;const lit=winLit(i+fi*3);quad(c,[f(fc,u0,.5),f(fc,u1,.5),f(fc,u1,.72),f(fc,u0,.72)],lit?'#ffb85a':'#1a1c22');if(lit){quad(c,[f(fc,u0,.5),f(fc,u1,.5),f(fc,u1,.56),f(fc,u0,.56)],'rgba(255,240,200,.6)')}}
   if(g.blei)for(let i=0;i<nw;i++){const u0=i/nw+.02,u1=(i+1)/nw-.02;if(fc==='l'&&u1>.36&&u0<.64)continue;quad(c,[f(fc,u0,.04),f(fc,u1,.04),f(fc,u1,.42),f(fc,u0,.42)],'rgba(40,44,52,.85)');c.fillStyle='#8a909a';[f(fc,u0+.02,.08),f(fc,u1-.02,.08),f(fc,u0+.02,.38),f(fc,u1-.02,.38)].forEach(p=>{c.beginPath();c.arc(p[0],p[1],Math.max(1,k*.035),0,TAU);c.fill()})}});
  if(!st.dead){// Tor
   quad(c,[f('l',.36,0),f('l',.64,0),f('l',.64,.86),f('l',.36,.86)],'#22252c');quad(c,[f('l',.38,0),f('l',.62,0),f('l',.62,.78),f('l',.38,.78)],'#3a3f48');
   c.strokeStyle='#14161a';c.lineWidth=Math.max(1,k*.06);c.beginPath();c.moveTo(...f('l',.5,0));c.lineTo(...f('l',.5,.78));c.stroke();
   for(let i=0;i<6;i++){const u=.38+i*.04;quad(c,[f('l',u,.78),f('l',u+.02,.78),f('l',u+.035,.86),f('l',u+.015,.86)],'#ffd23f')}
   for(let i=0;i<5;i++){c.fillStyle='rgba(255,210,63,.65)';const p=f('l',.42+i*.04,.35);c.fillRect(p[0]-k*.06,p[1]-k*.02,k*.12,k*.04)}}
  else{c.strokeStyle='#120c08';c.lineWidth=2;for(let i=0;i<6;i++){c.beginPath();c.moveTo(...f(i%2?'l':'r',.1+i*.14,1));c.lineTo(...f(i%2?'l':'r',.16+i*.13,.4));c.lineTo(...f(i%2?'l':'r',.1+i*.14,0));c.stroke()}}
  if(dm>=1&&!st.dead){c.strokeStyle='rgba(10,8,6,.85)';c.lineWidth=Math.max(1,k*.05);for(let i=0;i<dm*2;i++){const fc=i%2?'r':'l',u=.15+((i*37)%70)/100;c.beginPath();c.moveTo(...f(fc,u,1));c.lineTo(...f(fc,u+.04,.75));c.lineTo(...f(fc,u-.02,.55));c.lineTo(...f(fc,u+.03,.35));c.stroke()}}
  // Dach
  if(!st.dead){c.strokeStyle='rgba(255,255,255,.06)';for(let i=1;i<6;i++){c.beginPath();c.moveTo(...f('t',i/6,0));c.lineTo(...f('t',i/6,1));c.stroke()}
   if(lv.cmd>=3){const p=f('t',.72,.72),r=k*.9;c.strokeStyle='#ffd23f';c.lineWidth=Math.max(1.5,k*.06);c.beginPath();c.ellipse(p[0],p[1],r*1.22,r*.7,0,0,TAU);c.stroke();c.fillStyle='rgba(255,210,63,.85)';c.font=`bold ${Math.round(k*.8)}px Barlow,Arial`;c.textAlign='center';c.textBaseline='middle';c.save();c.translate(p[0],p[1]);c.scale(1,.58);c.fillText('H',0,0);c.restore()}}}});
 if(!st.dead){// Brüstung
  s.box(-hs,-hs,HH,hs*2,.14,.22,sh(con,.1));s.box(-hs,-hs+.14,HH,.14,hs*2-.14,.22,sh(con,.1));s.box(-hs+.14,hs-.14,HH,hs*2-.14,.14,.22,sh(con,.1));s.box(hs-.14,-hs+.14,HH,.14,hs*2-.28,.22,sh(con,.1));
  s.box(-.7,hs,0,1.4,.35,.06,'#ffd23f');s.glow(-.75,hs+.05,1.25,.7,'#4fb4ff',.85,{bl:0});s.glow(.75,hs+.05,1.25,.7,'#4fb4ff',.85);s.glow(0,hs+.4,.3,1.6,'#ff9a3a',.35);
  for(let i=0;i<Math.max(3,Math.round(hs*1.4));i++){if(winLit(i))s.glow(hs+.05,-hs+(i+.5)*(hs*2/Math.max(3,Math.round(hs*1.4))),1.05,.55,'#ffb85a',.35,{fl:i%3===0&&dm>=1})}}
 else{// Trümmer der zerstörten Halle
  for(let i=0;i<9;i++){const x=-hs+R()*hs*2,y=-hs+R()*hs*2;s.box(x,y,HH,.6+R()*.9,.4+R()*.7,.15+R()*.35,sh(con,-.2-R()*.2))}
  for(let i=0;i<6;i++)s.emit(-hs+R()*hs*2,-hs+R()*hs*2,HH+.2,'fire',6);for(let i=0;i<4;i++)s.emit(-hs+R()*hs*2,-hs+R()*hs*2,HH+.3,'smoke',3)}
 // Kommandoturm
 if(!st.dead){const tx=-hs+.4,ty=-hs+.4,tw=1.7+lv.cmd*.12,th=.8+lv.cmd*.28,tz=HH;
  s.box(tx,ty,tz,tw,tw,th,'#4a5060',{deco:(c,f,k)=>{['r','l'].forEach(fc=>{quad(c,[f(fc,.08,.45),f(fc,.92,.45),f(fc,.92,.75),f(fc,.08,.75)],'#0e2a44');quad(c,[f(fc,.08,.45),f(fc,.92,.45),f(fc,.92,.52),f(fc,.08,.52)],'#4fd0ff')});
   if(g.faraday){c.strokeStyle='rgba(214,140,70,.9)';c.lineWidth=Math.max(1,k*.03);['r','l'].forEach(fc=>{for(let i=0;i<=6;i++){c.beginPath();c.moveTo(...f(fc,i/6,0));c.lineTo(...f(fc,i/6,1));c.stroke()}for(let i=0;i<=4;i++){c.beginPath();c.moveTo(...f(fc,0,i/4));c.lineTo(...f(fc,1,i/4));c.stroke()}})}}});
  s.glow(tx+tw,ty+tw/2,tz+th*.6,.9,'#4fd0ff',.45);s.glow(tx+tw/2,ty+tw,tz+th*.6,.9,'#4fd0ff',.45);
  for(let i=0;i<lv.cmd;i++){const ax=tx+.25+i*(tw-.5)/Math.max(1,lv.cmd-1),ay=ty+.3,h=1.1+i*.28;s.box(ax,ay,tz+th,.07,.07,h,'#9aa0aa');s.glow(ax,ay,tz+th+h+.05,.35,'#ff2b2b',.95,{bl:1.2+i*.3})}
  anchors.cmd=[tx+tw/2,ty+tw/2,tz+th];
  if(lv.cmd>=2)s.anim({t:'radar',p:[tx+tw-.45,ty+tw-.45,tz+th+.35],r:.55});
  if(lv.cmd>=2)s.box(tx+tw-.5,ty+tw-.5,tz+th,.1,.1,.35,'#8a909a');
  if(lv.cmd>=4){s.cyl(hs-1,-hs+1,HH,.18,.5,'#7a808a');s.anim({t:'dish',p:[hs-1,-hs+1,HH+.75],r:.75})}
  if(lv.cmd>=5)s.anim({t:'beam',p:[tx+tw/2,ty+tw/2,tz+th]});
  if(dk.flagge){s.box(tx+.15,ty+tw-.2,tz+th,.06,.06,1.6,'#c0c4cc');s.anim({t:'flag',p:[tx+.18,ty+tw-.17,tz+th+1.55]})}}
 // Deko: Satellitenschüssel auf dem Dach, goldene Statue vor dem Bunker
 if(dk.satellit&&!st.dead){const x=-hs+.9,y=hs-.9;s.box(x-.15,y-.15,HH,.3,.3,.5,'#5a5e68');s.cyl(x,y,HH+.5,.12,.5,'#8a8e98');s.anim({t:'dish',p:[x,y,HH+1.05],r:.9});s.glow(x,y,HH+1.1,.4,'#ff3b3b',.5,{bl:.9})}
 if(dk.statue){const x=hs+3.1,y=hs+2.2,go='#e8b52a',gt='#ffe08a';s.box(x-.45,y-.45,0,.9,.9,.45,'#4a4e58',{top:'#6a6e78'});s.box(x-.5,y-.5,.45,1,1,.1,'#7a7e88');
  s.box(x-.22,y-.12,.55,.16,.24,.7,go,{top:gt});s.box(x+.06,y-.12,.55,.16,.24,.7,go,{top:gt});s.box(x-.26,y-.16,1.25,.52,.32,.75,go,{top:gt});s.box(x-.14,y-.12,2,.28,.24,.3,go,{top:gt});
  s.box(x+.26,y-.08,1.75,.12,.14,.8,go,{top:gt});s.box(x+.22,y-.12,2.5,.2,.2,.14,'#fff6c8');s.glow(x,y,1.6,1.4,'#ffd24a',.55,{bl:.25});s.glow(x+.32,y,2.6,.5,'#fff2a8',.7,{fl:1});s.emit(x,y,2.3,'spark',1.5)}
 // Dach-Gadgets
 if(!st.dead){if(g.abc)for(let i=0;i<g.abc;i++){const x=.2+i*.8,y=-hs+.6;s.cyl(x,y,HH,.28,.55,'#7a8a6a');s.cyl(x,y,HH+.55,.32,.1,'#5a6a4a');s.emit(x,y,HH+.7,'steam',2)}
  if(g.tesla){const x=hs-.6,y=hs-.6;s.cyl(x,y,HH,.16,1.3+g.tesla*.3,'#6a6e78');s.cyl(x,y,HH+1.3+g.tesla*.3,.34,.14,'#b8bec8');s.glow(x,y,HH+1.4+g.tesla*.3,.9,'#9fd8ff',.6,{bl:.4});s.anim({t:'tesla',p:[x,y,HH+1.45+g.tesla*.3]})}
  if(dm>=1){s.emit(.6,.2,HH+.1,'smoke',dm*1.5);if(dm>=2){s.emit(-.8,1,HH+.05,'fire',dm*3);s.emit(1.2,-1,HH+.05,'spark',dm*2)}if(dm>=3){s.emit(hs-.5,0,HH,'fire',8);s.emit(-hs+.6,hs-.6,HH,'fire',6);s.anim({t:'alarm'})}}}
 // Generator-Flügel (+x)
 {const gl=1.6+lv.gen*.35,x0=hs,y0=-1.7,wd=3.4,hh=st.dead?.5:1.2;s.box(x0,y0,0,gl,wd,hh,'#4a4f58',{deco:(c,f,k)=>{for(let i=1;i<6;i++){c.strokeStyle='rgba(0,0,0,.25)';c.beginPath();c.moveTo(...f('l',i/6,0));c.lineTo(...f('l',i/6,1));c.stroke()}
   if(!st.dead){quad(c,[f('r',.12,.35),f('r',.88,.35),f('r',.88,.48),f('r',.12,.48)],'#ff8a2a');quad(c,[f('l',.15,.2),f('l',.85,.2),f('l',.85,.6),f('l',.15,.6)],'#2a2e36');for(let i=0;i<5;i++){c.strokeStyle='#555b66';c.beginPath();c.moveTo(...f('l',.15,.25+i*.08));c.lineTo(...f('l',.85,.25+i*.08));c.stroke()}}}});
  anchors.gen=[x0+gl/2,y0+wd/2,hh];
  if(!st.dead){s.glow(x0+gl,0,.5,.9,'#ff8a2a',.35);
   for(let i=0;i<lv.gen;i++){const cx=x0+.5+(i%3)*((gl-1)/2),cy=y0+.75+Math.floor(i/3)*1.6;s.cyl(cx,cy,hh,.42,.45,'#3a4048');s.anim({t:'fan',p:[cx,cy,hh+.47],r:.36,sp:6+lv.gen});s.glow(cx,cy,hh+.47,.6,'#4fb4ff',.4)}
   s.cyl(x0+gl-.4,y0+wd-.4,hh,.14,1.4,'#5a5f68');s.emit(x0+gl-.4,y0+wd-.4,hh+1.45,'smoke',.8);
   if(st.rfr&&st.rfr.gen<.5)s.emit(x0+gl/2,0,hh+.2,'smoke',2);if(st.rfr&&st.rfr.gen<.25)s.emit(x0+gl/2,.5,hh+.1,'spark',3)}
  if(g.akku)for(let i=0;i<g.akku;i++){const x=x0+.4+i*.7,y=y0+wd+.55;s.cyl(x,y,0,.28,.9,'#2c3a30');s.glow(x,y,.62,.35,'#5fe08a',.6,{bl:1.6+i*.2});s.box(x-.3,y-.06,.85,.6,.12,.04,'#5fe08a')}
  if(g.notstrom){const x=x0+gl+.4,y=y0+.3;s.box(x,y,0,.9,1.2,.7,'#6a5a3a',{deco:(c,f)=>quad(c,[f('r',.2,.3),f('r',.8,.3),f('r',.8,.6),f('r',.2,.6)],'#2a2418')});s.box(x+.3,y+.3,.7,.12,.12,.4,'#3a3a3a');s.emit(x+.36,y+.36,1.15,'smoke',1.2)}}
 // Lager-Hof (x<0, y>0)
 {const n=1+lv.lager*2,cols=['#b8542a','#2a6a9a','#4a7a3a','#9a8a3a','#7a3a3a'];for(let i=0;i<n;i++){const col=i%3,row=Math.floor(i/3),x=-hs-1.6-col*1.5,y=hs-1.2+row*.9+((col%2)*.15);if(x<-F+.6||y>F-.6)continue;s.box(x,y,0,1.3,.62,.62,st.dead?'#3a2e26':cols[i%5],{deco:(c,f)=>{c.strokeStyle='rgba(0,0,0,.3)';for(let j=1;j<6;j++){c.beginPath();c.moveTo(...f('l',j/6,.08));c.lineTo(...f('l',j/6,.92));c.stroke()}}});if(i%4===1)s.box(x+.2,y+.1,.62,.6,.42,.42,cols[(i+2)%5])}
  if(lv.lager>=3){const x=-hs-4.4,y=-hs+.2;s.box(x,y,0,2.6,3,1.35,'#5a5a52',{deco:(c,f)=>{quad(c,[f('r',.2,0),f('r',.8,0),f('r',.8,.7),f('r',.2,.7)],'#3a3a34');for(let i=0;i<7;i++){c.strokeStyle='#4a4a44';c.beginPath();c.moveTo(...f('r',.2,i*.1));c.lineTo(...f('r',.8,i*.1));c.stroke()}}});s.glow(x+2.65,y+1.5,1.1,.6,'#ffb85a',.5)}
  if(lv.lager>=5){const x=-hs-4.4,y=-hs-3.2;s.box(x,y,0,2.6,2.8,1.25,'#55554e')}
  anchors.lager=[-hs-2.5,hs+.5,.6];
  if(g.wasser){const x=-hs-3.6,y=hs+2.6;[[-.4,-.4],[.4,-.4],[-.4,.4],[.4,.4]].forEach(([a,b])=>s.box(x+a-.04,y+b-.04,0,.08,.08,1.6,'#6a6e78'));s.cyl(x,y,1.6,.75,.9,'#3a6a8a');s.cyl(x,y,2.5,.8,.12,'#4a7a9a');s.glow(x,y,2,.5,'#4fb4ff',.25)}}
 // Werkstatt (x>0, y<0)
 {const ww=2.2+lv.werk*.3,x0=.4,y0=-hs-3.3;s.box(x0,y0,0,ww,2.5,1.25,'#5c544a',{deco:(c,f)=>{if(!st.dead){quad(c,[f('l',.55,0),f('l',.9,0),f('l',.9,.75),f('l',.55,.75)],'#2a241e');quad(c,[f('l',.58,0),f('l',.87,0),f('l',.87,.7),f('l',.58,.7)],'rgba(255,170,60,.55)');quad(c,[f('t',.2,.3),f('t',.8,.3),f('t',.8,.6),f('t',.2,.6)],'rgba(120,200,255,.35)')}}});
  anchors.werk=[x0+ww/2,y0+1.25,1.25];if(!st.dead){s.glow(x0+ww*.72,y0+2.6,.6,.8,'#ffaa3a',.5);s.emit(x0+ww*.72,y0+2.7,.35,'spark',2.5)}
  if(lv.werk>=3){const cx=x0+ww+.6,cy=y0+.5,h=2.6+lv.werk*.2;for(const[a,b]of[[0,0],[.3,0],[0,.3],[.3,.3]])s.box(cx+a,cy+b,0,.06,.06,h,'#ffb000');s.box(cx-.1,cy-.1,h,.5,.5,.12,'#d89000');s.box(cx+.1,cy-1.8,h+.12,.14,2.4,.14,'#ffb000');s.anim({t:'hook',p:[cx+.17,cy-1.6,h+.1],len:h*.55});s.glow(cx+.15,cy+.15,h+.25,.3,'#ff2b2b',.9,{bl:1.4})}
  if(g.repbot)s.anim({t:'rover',path:[[hs+1,hs+1.5],[hs+1,-hs-.5],[-1,-hs-.6],[-hs-.8,-hs-.6],[-hs-.8,hs+.8],[hs+1,hs+1.5]]})}
 // Funkmast
 if(g.funk&&!st.dead){const x=-hs-1.1,y=-hs-1.1,h=3.2+g.funk*.6;for(const[a,b]of[[0,0],[.35,0],[0,.35],[.35,.35]])s.box(x+a,y+b,0,.06,.06,h,'#9aa0aa');s.cus([x-.3,x+.7,y-.3,y+.7,h,h+.6],(c,P,k)=>{const p=P(x+.18,y+.18,h+.3);c.fillStyle='#c8ccd4';c.beginPath();c.ellipse(p[0],p[1],k*.55,k*.32,-.5,0,TAU);c.fill();c.fillStyle='#8a8f98';c.beginPath();c.ellipse(p[0]+k*.05,p[1],k*.4,k*.22,-.5,0,TAU);c.fill()});s.glow(x+.18,y+.18,h+.05,.4,'#ff2b2b',.9,{bl:.9})}
 // Zaun, Lampen, Verteidigung
 const seg=(x,y,w2,d2)=>s.box(x,y,0,w2,d2,.5,'#3e434c',{deco:(c,f)=>{c.strokeStyle='rgba(255,210,63,.5)';c.lineWidth=1;c.beginPath();c.moveTo(...f(w2>d2?'l':'r',0,.8));c.lineTo(...f(w2>d2?'l':'r',1,.8));c.stroke()}});
 seg(-F,-F,F*2,.25);seg(-F,-F+.25,.25,F*2-.25);seg(F-.25,-F+.25,.25,F*2-.25);seg(-F+.25,F-.25,F-1.45,.25);seg(1.2,F-.25,F-1.45,.25);
 const lamps=[];for(let i=-F+1;i<F;i+=3.2){lamps.push([i,-F+.12],[-F+.12,i],[F-.12,i]);if(Math.abs(i)>1.6)lamps.push([i,F-.12])}
 lamps.forEach(([x,y],i)=>{s.box(x-.04,y-.04,.5,.08,.08,1.1,'#7a7e86');s.glow(x,y,1.62,1.5,'#ffcf7a',st.dead?0:.45,{fl:dm>=2&&i%3===0})});
 if(dk.lichter)for(let i=-F;i<F;i+=.55){[[i,-F,0],[-F,i,1],[F,i,2],[i,F,3]].forEach(([x,y],j)=>{if(j===3&&Math.abs(x)<1.3)return;s.glow(x,y,.58,.22,['#ff3b3b','#5fe08a','#3fa9ff','#ffd23f'][(Math.round(i*2)+j)&3],.9,{bl:1+((Math.round(i*3)+j)%3)*.4})})}
 const turret=(x,y)=>{s.cyl(x,y,0,.6,.35,'#7a6a4a');s.cyl(x,y,.35,.32,.35,'#4a4e58');s.cus([x-.1,x+.9,y-.1,y+.2,.55,.75],(c,P,k)=>{const a=P(x,y,.6),b=P(x+.8,y+.05,.66);c.strokeStyle='#2a2e34';c.lineWidth=Math.max(2,k*.1);c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke()});s.glow(x,y,.75,.35,'#4fb4ff',.8,{bl:2})};
 turret(F-1,F-1);turret(-F+1,F-1);turret(F-1,-F+1);if(T>=10)turret(-F+1,-F+1);
 if(g.sensor)[[F-.4,0],[0,-F+.4],[-F+.4,0]].slice(0,g.sensor+0).forEach(([x,y])=>{s.box(x-.04,y-.04,0,.08,.08,1.5,'#8a8f98');s.cyl(x,y,1.5,.2,.2,'#d0d4dc');s.glow(x,y,1.65,.4,'#ff2b2b',.9,{bl:.7})});
 // Bäume, Felsen
 const tr=rng(77);let placed=0;for(let i=0;i<400&&placed<70;i++){const x=tr()*27-13.5,y=tr()*27-13.5;if(Math.abs(x)<F+.8&&Math.abs(y)<F+.8)continue;if(Math.abs(x)<2&&y>F)continue;placed++;
  if(w.deco==='crater'){if(tr()<.4)s.box(x,y,0,.4+tr()*.6,.3+tr()*.5,.2+tr()*.4,w.rock)}
  else if(w.deco==='ruin'){if(tr()<.35){const h=.8+tr()*2.5;s.box(x,y,0,.8+tr()*.8,.8+tr()*.8,h,sh('#2a201c',tr()*.15));if(tr()<.3)s.emit(x+.4,y+.4,h,'fire',3)}}
  else if(w.deco==='cactus'){if(tr()<.5){const h=.7+tr()*.9;s.cyl(x,y,0,.12,h,'#3a6a2a');s.box(x+.1,y-.04,h*.5,.25,.08,.08,'#3a6a2a');s.box(x+.3,y-.04,h*.5,.08,.08,.3,'#3a6a2a')}else if(tr()<.3)s.box(x,y,0,.5,.4,.3,w.rock)}
  else{const h=1.6+tr()*1.9,r=.55+tr()*.4;s.tree(x,y,r,h,w.tree,{snow:w.deco==='snowtree',dead:w.deco==='deadtree',rim:w.rim});if(tr()<.12)s.box(x+.6,y+.3,0,.4,.3,.25,w.rock)}}
 // Leben
 if(!st.dead){const n=2+(dk.crew?3:0);for(let i=0;i<n;i++){const paths=[[[1.4,hs+.8],[1.4,F-1],[-3,F-1.2],[-3,hs+1.2]],[[hs+.8,hs+.6],[F-1.4,hs+.6],[F-1.4,-2]],[[-hs-.6,hs+3],[-hs-.6,-hs-.8],[1,-hs-.8]],[[0,F-.8],[0,12]],[[-F+1.2,-F+1.6],[F-1.6,-F+1.6]]];s.anim({t:'walker',path:paths[i%paths.length],sp:.5+i*.07,col:['#ff7a1a','#ffd23f','#5fe0ff','#e8e8e8','#7bd88f'][i%5],ph:i*1.7})}
  if(dk.hund)s.anim({t:'dog',path:[[1.6,hs+1],[F-1.5,hs+1],[F-1.5,F-1.5],[1.6,F-1.5]],sp:.9});
  if(g.schild)s.anim({t:'dome',r:hs+2.4,h:hs+1.6})}
 if(!st.dead)itemFx(s,IS,{...gAll,lichter:dk0.lichter,flagge:dk0.flagge},{abc:[.2,-hs+.6,HH+.5],tesla:[hs-.6,hs-.6,HH+.8],akku:[hs+.4,2.25,.6],notstrom:[hs+(1.6+lv.gen*.35)+.85,-.8,.5],wasser:[-hs-3.6,hs+2.6,2.4],
   funk:[-hs-.9,-hs-.9,.4],sensor:[F-.4,0,1.5],blei:[-hs+.3,hs,.6],faraday:[hs-.2,-hs+.3,.8],schild:[0,0,HH+.6],repbot:[hs+1,hs+1.5,0],lichter:[-F+.6,.4,.3],flagge:anchors.cmd});
 return{s,anchors,hit:[[-hs,-hs,0],[hs+2,-hs,0],[hs+2,hs,0],[-hs,hs,0]],hitZ:HH,bounds:[-9.6,9.6,-9.6,9.6,0,4.6],w,dm}}

/* ---------- Szene: Schnittansicht ---------- */
const RN={gen:'Generatorraum',cmd:'Kommandozentrale',lager:'Vorratslager',werk:'Werkstatt'};
function roomGeo(st){const lv=lvOf(st),sz=id=>4.3+lv[id]*.42,gp=1.3,g=gp/2;return{gen:[-sz('gen')-g,-sz('gen')-g,sz('gen')],cmd:[g,-sz('cmd')-g,sz('cmd')],lager:[-sz('lager')-g,g,sz('lager')],werk:[g,g,sz('werk')]}}
function buildIn(st){const s=mk(),lv=lvOf(st),geo=roomGeo(st),gAll=st.gad||{},IS=istate(st),g=Object.fromEntries(Object.entries(gAll).filter(([k])=>IS[k]!==3)),R=rng(4242),rf=st.rfr||{},WH=2.3;const mn=Math.min(geo.gen[0],geo.lager[0])-.6,mny=Math.min(geo.gen[1],geo.cmd[1])-.6,mxx=Math.max(geo.cmd[0]+geo.cmd[2],geo.werk[0]+geo.werk[2])+.6,mxy=Math.max(geo.lager[1]+geo.lager[2],geo.werk[1]+geo.werk[2])+.6;
 const labels=[],hits={},anchors={};
 s.flat((c,P,k)=>{// Erdreich unter der Schnittkante
  const q=[P(mn,mxy,-.6),P(mxx,mxy,-.6),P(mxx,mxy,-2.6),P(mn,mxy,-2.6)],q2=[P(mxx,mny,-.6),P(mxx,mxy,-.6),P(mxx,mxy,-2.6),P(mxx,mny,-2.6)];
  [[q,'#2a1d14'],[q2,'#3a2a1c']].forEach(([qq,col])=>{c.fillStyle=col;c.beginPath();qq.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath();c.fill()});
  const r2=rng(5);c.fillStyle='rgba(0,0,0,.3)';for(let i=0;i<60;i++){const u=r2(),v=r2();const p=r2()<.5?P(mn+u*(mxx-mn),mxy,-.8-v*1.7):P(mxx,mny+u*(mxy-mny),-.8-v*1.7);c.beginPath();c.ellipse(p[0],p[1],k*(.1+r2()*.25),k*(.06+r2()*.14),0,0,TAU);c.fill()}});
 s.box(mn,mny,-.6,mxx-mn,mxy-mny,.4,'#3a3d44',{deco:(c,f)=>{['l','r'].forEach(fc=>{for(let i=0;i<24;i++){const u0=i/24,u1=(i+.5)/24;quad(c,[f(fc,u0,0),f(fc,u1,0),f(fc,u1,1),f(fc,u0,1)],'rgba(255,210,63,.55)')}})}});
 // Gang
 s.box(mn+.2,-.65,-.2,mxx-mn-.4,1.3,.2,'#2c3038',{deco:(c,f)=>{c.strokeStyle='rgba(255,210,63,.55)';c.lineWidth=1.5;[.1,.9].forEach(v=>{c.beginPath();c.moveTo(...f('t',0,v));c.lineTo(...f('t',1,v));c.stroke()})}});
 s.box(-.65,mny+.2,-.2,1.3,mxy-mny-.4,.2,'#2c3038',{deco:(c,f)=>{c.strokeStyle='rgba(255,210,63,.55)';c.lineWidth=1.5;[.1,.9].forEach(u=>{c.beginPath();c.moveTo(...f('t',u,0));c.lineTo(...f('t',u,1));c.stroke()})}});
 const full={gen:['x','y'],cmd:['y'],lager:['x'],werk:[]};
 for(const id of ['gen','cmd','lager','werk']){const[x0,y0,Z]=geo[id],l=lv[id],fr=rf[id]??1,off=fr<=0,crit=fr<.33,col={gen:'#363c46',cmd:'#2e3644',lager:'#3a3830',werk:'#3a3630'}[id];
  s.box(x0,y0,-.2,Z,Z,.2,col,{deco:(c,f,k)=>{c.strokeStyle='rgba(255,255,255,.06)';c.lineWidth=1;for(let i=1;i<Math.round(Z*1.4);i++){const t=i/Math.round(Z*1.4);c.beginPath();c.moveTo(...f('t',t,0));c.lineTo(...f('t',t,1));c.stroke();c.beginPath();c.moveTo(...f('t',0,t));c.lineTo(...f('t',1,t));c.stroke()}
   if(off||crit){quad(c,[f('t',0,0),f('t',1,0),f('t',1,1),f('t',0,1)],off?'rgba(0,0,0,.45)':'rgba(255,30,30,.12)')}}});
  hits[id]=[[x0,y0,0],[x0+Z,y0,0],[x0+Z,y0+Z,0],[x0,y0+Z,0]];
  const wallH=w=>full[id].includes(w)?WH:.5,wc={gen:'#4a505c',cmd:'#3e4858',lager:'#4c4a42',werk:'#4c4840'}[id];
  // Wand entlang y0 (Innenseite = Fläche l) und entlang x0 (Fläche r)
  s.box(x0,y0,0,Z,.18,wallH('y'),wc,{deco:(c,f,k)=>{for(let i=1;i<6;i++){c.strokeStyle='rgba(0,0,0,.25)';c.beginPath();c.moveTo(...f('l',i/6,0));c.lineTo(...f('l',i/6,1));c.stroke()}
   if(wallH('y')>1){quad(c,[f('l',.03,.86),f('l',.97,.86),f('l',.97,.9),f('l',.03,.9)],off?'#222':'#ffd9a0');
    if(id==='cmd'&&!off){const n=1+Math.floor(l/2);for(let i=0;i<n;i++){const u0=.06+i*(.88/n),u1=u0+.88/n-.04;quad(c,[f('l',u0,.3),f('l',u1,.3),f('l',u1,.78),f('l',u0,.78)],'#0a2a48');quad(c,[f('l',u0+.01,.32),f('l',u1-.01,.32),f('l',u1-.01,.76),f('l',u0+.01,.76)],'#0f4a7a');
     c.strokeStyle='rgba(120,220,255,.75)';c.lineWidth=1;for(let j=0;j<4;j++){c.beginPath();c.moveTo(...f('l',u0+.03,.4+j*.09));c.lineTo(...f('l',u0+.03+(u1-u0-.06)*(.4+((i+j)*37%60)/100),.4+j*.09));c.stroke()}
     c.fillStyle='rgba(120,255,180,.7)';const mp=f('l',(u0+u1)/2,.58);c.beginPath();c.ellipse(mp[0],mp[1],k*.25,k*.12,0,0,TAU);c.fill()}}
    if(id==='gen'&&!off){for(let i=0;i<l;i++){const u=.1+i*(.8/Math.max(1,l));quad(c,[f('l',u,.5),f('l',u+.06,.5),f('l',u+.06,.7),f('l',u,.7)],'#ffb000')}}}
   else quad(c,[f('t',0,0),f('t',1,0),f('t',1,1),f('t',0,1)],'rgba(255,210,63,.6)')}});
  s.box(x0,y0+.18,0,.18,Z-.18,wallH('x'),sh(wc,-.08),{deco:(c,f,k)=>{for(let i=1;i<6;i++){c.strokeStyle='rgba(0,0,0,.25)';c.beginPath();c.moveTo(...f('r',i/6,0));c.lineTo(...f('r',i/6,1));c.stroke()}
   if(wallH('x')>1){quad(c,[f('r',.03,.86),f('r',.97,.86),f('r',.97,.9),f('r',.03,.9)],off?'#222':'#ffd9a0');if(id==='lager'){quad(c,[f('r',.35,0),f('r',.65,0),f('r',.65,.6),f('r',.35,.6)],'#2a2820');for(let i=0;i<6;i++){c.strokeStyle='#4a463c';c.beginPath();c.moveTo(...f('r',.35,i*.1));c.lineTo(...f('r',.65,i*.1));c.stroke()}}
    if(id==='gen'){quad(c,[f('r',.2,.25),f('r',.8,.25),f('r',.8,.7),f('r',.2,.7)],'#1a1e24');for(let i=0;i<6;i++){c.fillStyle=i%2?'#5fe08a':'#ffd23f';const p=f('r',.28+i*.09,.6);c.fillRect(p[0]-2,p[1]-2,4,4)}}}
   else quad(c,[f('t',0,0),f('t',1,0),f('t',1,1),f('t',0,1)],'rgba(255,210,63,.6)')}});
  // Schnittkanten vorne
  s.box(x0+.18,y0+Z-.14,0,Z-.18,.14,.28,'#2a2d33',{top:'#ffd23f'});s.box(x0+Z-.14,y0+.18,0,.14,Z-.32,.28,'#2a2d33',{top:'#ffd23f'});
  // Licht
  if(!off){const nl=1+l;for(let i=0;i<nl;i++){const u=(i+.5)/nl;if(full[id].includes('y'))s.glow(x0+u*Z,y0+.25,WH*.88,.9+l*.12,'#ffd9a0',.28+l*.04,{fl:crit&&i%2===0});else s.glow(x0+u*Z,y0+Z*.5,2,1.2,'#ffd9a0',.12)}}
  if(crit&&!off){s.emit(x0+Z*.5,y0+Z*.5,.4,'spark',3);s.emit(x0+Z*.3,y0+Z*.6,.6,'smoke',1.5);s.glow(x0+Z/2,y0+Z/2,.2,Z*.45,'#ff2b2b',.25,{bl:.8})}
  else if(fr<.66&&!off)s.emit(x0+Z*.6,y0+Z*.4,.8,'spark',1.2);
  if(off){s.emit(x0+Z*.5,y0+Z*.5,.3,'smoke',2.5)}
  anchors[id]=[x0+Z/2,y0+Z/2,1];labels.push({id,p:[x0+Z*.5,y0+Z*.5,WH+.9],name:RN[id],lv:l,off,fr});
  const P0=(u,v)=>[x0+u*Z,y0+v*Z];
  if(id==='gen'){for(let i=0;i<l;i++){const[cx,cy]=i<3?P0(.22+i*.28,.24):P0(.22+(i-3)*.28,.6);s.cyl(cx,cy,0,.5,1.35,'#4a525c',{deco:'gen'});s.cyl(cx,cy,1.35,.42,.12,'#6a727c');if(!off){s.glow(cx+.35,cy+.35,.75,.7,'#4fb4ff',.55);s.anim({t:'ring',p:[cx,cy,1.5],r:.34})}}
   s.box(...P0(.62,.72),0,1.1,.55,.8,'#2e333b',{deco:(c,f)=>{quad(c,[f('t',.1,.2),f('t',.9,.2),f('t',.9,.8),f('t',.1,.8)],off?'#111':'#0e3a2a');if(!off)for(let i=0;i<5;i++){c.fillStyle=['#5fe08a','#ffd23f','#ff3b3b'][i%3];const p=f('l',.15+i*.17,.7);c.fillRect(p[0]-1.5,p[1]-1.5,3,3)}}});
   if(g.akku)for(let i=0;i<g.akku;i++){const[cx,cy]=P0(.15+i*.14,.86);s.cyl(cx,cy,0,.22,.9,'#2a3a2e');s.glow(cx,cy,.6,.3,'#5fe08a',.7,{bl:1.4+i*.3})}
   if(g.notstrom){const[cx,cy]=P0(.78,.45);s.box(cx,cy,0,.8,.6,.6,'#6a5a3a')}}
  if(id==='cmd'){const nd=1+l;for(let i=0;i<nd;i++){const[cx,cy]=P0(.12+(i%3)*.3,.3+Math.floor(i/3)*.32);s.box(cx,cy,0,.95,.45,.45,'#3a3f48');s.box(cx+.1,cy+.05,.45,.75,.08,.38,'#1a1e24',{deco:(c,f)=>{if(!off)quad(c,[f('l',.06,.12),f('l',.94,.12),f('l',.94,.9),f('l',.06,.9)],i%2?'#1a6aa8':'#127a6a')}});if(!off)s.glow(cx+.48,cy+.2,.65,.45,'#4fd0ff',.35);s.cyl(cx+.48,cy+.75,0,.14,.35,'#2a2e34')}
   if(l>=2){const[cx,cy]=P0(.72,.72);s.cyl(cx,cy,0,.55,.5,'#2a3040');if(!off){s.anim({t:'holo',p:[cx,cy,1.25],r:.55});s.glow(cx,cy,.6,1.1,'#4fb4ff',.4)}}
   if(l>=4){const[cx,cy]=P0(.12,.82);s.box(cx,cy,0,.2,.9,1.6,'#1e2228',{deco:(c,f)=>{if(!off)quad(c,[f('r',.08,.3),f('r',.92,.3),f('r',.92,.92),f('r',.08,.92)],'#0f4a7a')}})}
   [['sensor','#ff3b3b',.5],['funk','#5fe08a',.62],['faraday','#ff9a3a',.74]].forEach(([gk,c2,u])=>{if(g[gk]){const[cx,cy]=P0(u,.9);s.box(cx,cy,0,.4,.3,.8,'#2a2e34');if(!off)s.glow(cx+.2,cy+.15,.9,.35,c2,.8,{bl:1})}})}
  if(id==='lager'){const nsh=l+1;for(let i=0;i<nsh;i++){const[cx,cy]=i<3?P0(.3,.08+i*.3):P0(.62,.08+(i-3)*.3);s.box(cx,cy,0,.5,1.4,1.7,'#5a5246',{deco:(c,f)=>{for(let j=0;j<4;j++){c.strokeStyle='#2a2620';c.lineWidth=2;c.beginPath();c.moveTo(...f('r',0,j*.32));c.lineTo(...f('r',1,j*.32));c.stroke()}
     const r3=rng(i*17+3);for(let j=0;j<3;j++)for(let m=0;m<4;m++){if(r3()<.25)continue;const u0=m*.25+.03,u1=u0+.2;quad(c,[f('r',u0,j*.32+.02),f('r',u1,j*.32+.02),f('r',u1,j*.32+.26),f('r',u0,j*.32+.26)],['#c8102e','#ffd23f','#3b7bff','#5fe08a','#e8e8e8','#b8864a'][Math.floor(r3()*6)])}}})}
   for(let i=0;i<Math.min(6,l*2);i++){const[cx,cy]=P0(.12+(i%2)*.1,.15+i*.12);if(i%3===0)s.cyl(cx,cy,0,.2,.55,'#3a5a7a');else s.box(cx-.2,cy-.2,0,.45,.4,.4,'#9a7a4a')}
   if(l>=4){const[cx,cy]=P0(.8,.75);s.box(cx,cy,0,.7,.45,.45,'#e0a020');s.box(cx+.55,cy,0,.08,.45,1.2,'#3a3a3a')}
   if(g.abc){const[cx,cy]=P0(.85,.25);s.cyl(cx,cy,0,.3,1.2,'#6a7a5a');s.glow(cx,cy,1,.3,'#9fff6a',.5)}
   if(g.wasser){const[cx,cy]=P0(.85,.5);s.cyl(cx,cy,0,.32,1.1,'#2a5a7a');s.glow(cx,cy,.7,.4,'#4fb4ff',.45)}}
  if(id==='werk'){for(let i=0;i<l;i++){const[cx,cy]=P0(.12+(i%2)*.42,.12+Math.floor(i/2)*.3);s.box(cx,cy,0,1.25,.55,.5,'#5a4a3a',{deco:(c,f)=>{const r3=rng(i*9+1);for(let j=0;j<5;j++){c.fillStyle=['#c0c4cc','#ff7a1a','#3b7bff','#ffd23f'][j%4];const p=f('t',.1+r3()*.8,.2+r3()*.6);c.fillRect(p[0]-2,p[1]-1.5,4+r3()*4,3)}}});s.box(cx+.95,cy+.1,.5,.18,.3,.18,'#3a3e46')}
   {const[cx,cy]=P0(.72,.78);s.box(cx,cy,0,.9,.6,.75,'#3e4652',{deco:(c,f)=>{quad(c,[f('l',.15,.4),f('l',.85,.4),f('l',.85,.8),f('l',.15,.8)],'#1a1e24')}})}
   if(!off)s.emit(...P0(.4,.3),.6,'spark',l>=2?3:1.5);
   if(l>=3){const[cx,cy]=P0(.78,.25);s.cyl(cx,cy,0,.32,.25,'#ff8a1a');s.anim({t:'arm',p:[cx,cy,.25],sz:.9+l*.08})}
   if(l>=5){const[cx,cy]=P0(.4,.82);s.cyl(cx,cy,0,.45,.06,'#2a2e34');s.anim({t:'drone',p:[cx,cy,.9]})}
   if(g.tesla){const[cx,cy]=P0(.15,.85);s.cyl(cx,cy,0,.12,.9,'#6a6e78');s.cyl(cx,cy,.9,.22,.08,'#b8bec8');s.anim({t:'tesla',p:[cx,cy,.98],small:1})}}}
 // Leute + Bot
 const cw=st.deko&&st.deko.crew?7:4;for(let i=0;i<cw;i++){const paths=[[[mn+1,0],[mxx-1,0]],[[0,mny+1],[0,mxy-1]],[[geo.gen[0]+1,geo.gen[1]+geo.gen[2]*.85],[geo.gen[0]+geo.gen[2]-.6,geo.gen[1]+geo.gen[2]*.85]],[[geo.werk[0]+.6,geo.werk[1]+geo.werk[2]*.6],[geo.werk[0]+geo.werk[2]*.6,geo.werk[1]+geo.werk[2]*.6]],[[geo.cmd[0]+.6,geo.cmd[1]+geo.cmd[2]*.88],[geo.cmd[0]+geo.cmd[2]-.6,geo.cmd[1]+geo.cmd[2]*.88]],[[geo.lager[0]+geo.lager[2]*.9,geo.lager[1]+.6],[geo.lager[0]+geo.lager[2]*.9,geo.lager[1]+geo.lager[2]-.6]],[[mn+1.5,.25],[-1,.25]]];
  s.anim({t:'walker',path:paths[i%paths.length],sp:.35+i*.05,col:['#ff7a1a','#ffd23f','#5fe0ff','#e8e8e8','#7bd88f','#f78fb3','#c77dff'][i%7],ph:i*2.1})}
 {const at=(id,u,v)=>{const[x0,y0,Z]=geo[id];return[x0+u*Z,y0+v*Z,.6]};
   itemFx(s,IS,gAll,{akku:at('gen',.15,.86),notstrom:at('gen',.83,.5),sensor:at('cmd',.52,.92),funk:at('cmd',.64,.92),faraday:at('cmd',.76,.92),abc:at('lager',.87,.27),wasser:at('lager',.87,.52),tesla:at('werk',.16,.86),repbot:[.1,.1,.2]})}
 if(g.repbot)s.anim({t:'rover',path:[[mn+.8,.1],[mxx-.8,.1],[.1,.1],[.1,mxy-.8],[.1,mny+.8],[.1,.1],[mn+.8,.1]]});
 if(st.deko&&st.deko.hund)s.anim({t:'dog',path:[[.2,mny+1],[.2,mxy-1]],sp:.7});
 return{s,labels,hits,anchors,bounds:[mn-.2,mxx+.2,mny-.2,mxy+.2,-2.6,3.4]}}

/* ---------- Zeichnen ---------- */
function quad(c,q,fill){c.fillStyle=fill;c.beginPath();c.moveTo(...q[0]);for(let i=1;i<q.length;i++)c.lineTo(...q[i]);c.closePath();c.fill()}
function drawItem(c,it,P,k,t){
 if(it.k==='box'){const{x,y,z,w,d,h,col,o}=it;const p=(a,b,cc)=>P(a,b,cc);
  const top=[p(x,y,z+h),p(x+w,y,z+h),p(x+w,y+d,z+h),p(x,y+d,z+h)],rf=[p(x+w,y,z),p(x+w,y+d,z),p(x+w,y+d,z+h),p(x+w,y,z+h)],lf=[p(x,y+d,z),p(x+w,y+d,z),p(x+w,y+d,z+h),p(x,y+d,z+h)];
  quad(c,lf,sh(col,-.32));quad(c,rf,sh(col,-.12));quad(c,top,o.top||sh(col,.14));
  c.strokeStyle='rgba(0,0,0,.35)';c.lineWidth=Math.max(.6,k*.02);c.beginPath();c.moveTo(...lf[3]);c.lineTo(...lf[2]);c.lineTo(...rf[3]);c.moveTo(...lf[2]);c.lineTo(...lf[1]);c.stroke();
  c.strokeStyle='rgba(255,255,255,.1)';c.beginPath();c.moveTo(...top[0]);c.lineTo(...top[1]);c.lineTo(...top[2]);c.lineTo(...top[3]);c.stroke();
  if(o.deco){const f=(fc,u,v)=>fc==='r'?P(x+w,y+u*d,z+v*h):fc==='l'?P(x+u*w,y+d,z+v*h):P(x+u*w,y+v*d,z+h);c.save();o.deco(c,f,k);c.restore()}}
 else if(it.k==='cyl'){const{x,y,z,r,h,col,o}=it,b=P(x,y,z),tp=P(x,y,z+h),rx=r*k*1.2247,ry=r*k*.7071;
  const gr=c.createLinearGradient(b[0]-rx,0,b[0]+rx,0);gr.addColorStop(0,sh(col,-.45));gr.addColorStop(.6,sh(col,.05));gr.addColorStop(1,sh(col,-.2));
  c.fillStyle=gr;c.beginPath();c.ellipse(b[0],b[1],rx,ry,0,0,Math.PI);c.lineTo(tp[0]-rx,tp[1]);c.ellipse(tp[0],tp[1],rx,ry,0,Math.PI,0,true);c.closePath();c.fill();
  if(o.deco==='gen'){c.fillStyle='rgba(79,180,255,.75)';c.fillRect(b[0]-rx*.25,tp[1]+ry*.4+(b[1]-tp[1])*.15,rx*.5,(b[1]-tp[1])*.45);c.strokeStyle='rgba(0,0,0,.35)';for(let i=1;i<4;i++){c.beginPath();c.ellipse(b[0],b[1]-(b[1]-tp[1])*i/4,rx,ry,0,0,Math.PI);c.stroke()}}
  c.fillStyle=sh(col,.18);c.beginPath();c.ellipse(tp[0],tp[1],rx,ry,0,0,TAU);c.fill();c.strokeStyle='rgba(0,0,0,.35)';c.lineWidth=Math.max(.6,k*.02);c.stroke()}
 else if(it.k==='tree'){const{x,y,r,h,cols,o}=it,b=P(x,y,0);c.fillStyle='rgba(0,0,0,.35)';c.beginPath();c.ellipse(b[0]+r*k*.4,b[1]+r*k*.1,r*k*1.3,r*k*.55,0,0,TAU);c.fill();
  c.fillStyle='#2a1c12';const tb=P(x,y,h*.3);c.fillRect(b[0]-k*.06,tb[1],k*.12,b[1]-tb[1]);
  if(o.dead){c.strokeStyle='#2a3a1e';c.lineWidth=Math.max(1,k*.06);c.beginPath();c.moveTo(...b);const tp=P(x,y,h*.9);c.lineTo(...tp);for(let i=0;i<4;i++){const q=P(x,y,h*(.4+i*.13));c.moveTo(...q);c.lineTo(q[0]+(i%2?1:-1)*k*.4,q[1]-k*.3)}c.stroke();return}
  for(let i=0;i<3;i++){const z0=h*(.22+i*.24),z1=z0+h*.42,rr=r*(1-i*.24)*k,bb=P(x,y,z0),tt=P(x,y,z1);
   c.fillStyle=cols[0];c.beginPath();c.moveTo(bb[0]-rr*1.2,bb[1]);c.lineTo(tt[0],tt[1]);c.lineTo(bb[0]+rr*1.2,bb[1]);c.quadraticCurveTo(bb[0],bb[1]+rr*.6,bb[0]-rr*1.2,bb[1]);c.fill();
   c.fillStyle=cols[1];c.beginPath();c.moveTo(tt[0],tt[1]);c.lineTo(bb[0]+rr*1.2,bb[1]);c.quadraticCurveTo(bb[0]+rr*.5,bb[1]+rr*.45,bb[0]+rr*.1,bb[1]+rr*.55);c.closePath();c.fill();
   c.strokeStyle=ra(o.rim,.35);c.lineWidth=Math.max(.8,k*.03);c.beginPath();c.moveTo(tt[0],tt[1]);c.lineTo(bb[0]-rr*1.2,bb[1]);c.stroke();
   if(o.snow){c.fillStyle='rgba(235,245,255,.85)';c.beginPath();c.moveTo(tt[0],tt[1]);c.lineTo(tt[0]-rr*.5,tt[1]+(bb[1]-tt[1])*.4);c.lineTo(tt[0]+rr*.5,tt[1]+(bb[1]-tt[1])*.4);c.fill()}}}
 else if(it.k==='fn')it.fn(c,P,k,t)}
function glowAt(c,p,r,col,a){if(a<=0)return;const g=c.createRadialGradient(p[0],p[1],0,p[0],p[1],r);g.addColorStop(0,ra(col,a));g.addColorStop(.35,ra(col,a*.35));g.addColorStop(1,ra(col,0));c.fillStyle=g;c.beginPath();c.arc(p[0],p[1],r,0,TAU);c.fill()}
function along(path,u){let tot=0;const seg=[];for(let i=0;i<path.length-1;i++){const a=path[i],b=path[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]);seg.push([a,b,l]);tot+=l}let d=u*tot;for(const[a,b,l]of seg){if(d<=l){const f=l?d/l:0;return[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,b[0]-a[0],b[1]-a[1]]}d-=l}const L=seg[seg.length-1];return[L[1][0],L[1][1],1,0]}
function drawAnim(c,a,P,k,t,parts){switch(a.t){
 case'fan':{const p=P(...a.p);c.strokeStyle='#9aa0aa';c.lineWidth=Math.max(1.5,k*.08);for(let i=0;i<4;i++){const an=t*a.sp+i*TAU/4,q=P(a.p[0]+Math.cos(an)*a.r,a.p[1]+Math.sin(an)*a.r,a.p[2]);c.beginPath();c.moveTo(...p);c.lineTo(...q);c.stroke()}c.fillStyle='#d0d4da';c.beginPath();c.arc(p[0],p[1],Math.max(1.5,k*.06),0,TAU);c.fill();break}
 case'radar':{const p=P(...a.p),rx=a.r*k*Math.abs(Math.cos(t*1.3))+k*.06;c.fillStyle='#c8ccd4';c.beginPath();c.ellipse(p[0],p[1],rx,a.r*k*.5,0,0,TAU);c.fill();c.fillStyle='#8a8f98';c.beginPath();c.ellipse(p[0]+(Math.sin(t*1.3)>0?1:-1)*rx*.2,p[1],rx*.6,a.r*k*.32,0,0,TAU);c.fill();break}
 case'dish':{const p=P(...a.p);c.save();c.translate(p[0],p[1]);c.rotate(-.5+Math.sin(t*.3)*.15);c.fillStyle='#d8dce2';c.beginPath();c.ellipse(0,0,a.r*k*.9,a.r*k*.5,0,0,TAU);c.fill();c.fillStyle='#9aa0a8';c.beginPath();c.ellipse(k*.06,0,a.r*k*.65,a.r*k*.35,0,0,TAU);c.fill();c.strokeStyle='#6a6e78';c.lineWidth=2;c.beginPath();c.moveTo(0,0);c.lineTo(-k*.4,-k*.2);c.stroke();c.restore();break}
 case'beam':{const p=P(...a.p),q=[p[0],p[1]-k*9];const g=c.createLinearGradient(0,p[1],0,q[1]);g.addColorStop(0,'rgba(80,200,255,.55)');g.addColorStop(1,'rgba(80,200,255,0)');c.fillStyle=g;const wd=k*(.18+.05*Math.sin(t*4));c.fillRect(p[0]-wd,q[1],wd*2,p[1]-q[1]);break}
 case'tesla':{const p=P(...a.p);glowAt(c,p,k*(a.small?.6:1.1),'#9fd8ff',.5+.3*Math.sin(t*9));if(Math.sin(t*3.1)>.2||Math.random()<.08){c.strokeStyle='rgba(200,240,255,.9)';c.lineWidth=Math.max(1,k*.04);for(let j=0;j<(a.small?1:3);j++){let x=p[0],y=p[1];c.beginPath();c.moveTo(x,y);const an=Math.random()*TAU,len=k*(a.small?.6:1.6);for(let i=1;i<=6;i++){x=p[0]+Math.cos(an)*len*i/6+(Math.random()-.5)*k*.3;y=p[1]+Math.sin(an)*len*i/6*.6+(Math.random()-.5)*k*.3;c.lineTo(x,y)}c.stroke()}}break}
 case'flag':{const p=P(...a.p),w2=k*.9,h2=k*.5;c.fillStyle='#ffd23f';c.beginPath();c.moveTo(p[0],p[1]);for(let i=0;i<=8;i++){const u=i/8;c.lineTo(p[0]+u*w2,p[1]-u*k*.25+Math.sin(t*5-u*4)*k*.08)}for(let i=8;i>=0;i--){const u=i/8;c.lineTo(p[0]+u*w2,p[1]+h2-u*k*.25+Math.sin(t*5-u*4)*k*.08)}c.closePath();c.fill();c.fillStyle='#1a1208';c.beginPath();c.moveTo(p[0]+w2*.3,p[1]+h2*.2);c.lineTo(p[0]+w2*.55,p[1]+h2*.4);c.lineTo(p[0]+w2*.3,p[1]+h2*.6);c.fill();break}
 case'holo':{const p=P(...a.p),r=a.r*k;glowAt(c,p,r*1.8,'#4fb4ff',.35);c.strokeStyle='rgba(120,220,255,.85)';c.lineWidth=1.2;c.beginPath();c.arc(p[0],p[1],r,0,TAU);c.stroke();for(let i=0;i<4;i++){const ph=t*.8+i*Math.PI/4,rx=Math.abs(Math.cos(ph))*r;c.beginPath();c.ellipse(p[0],p[1],rx,r,0,0,TAU);c.stroke()}for(let i=1;i<4;i++){c.beginPath();c.ellipse(p[0],p[1]-r+i*r/2,Math.sqrt(1-((i-2)/2)**2)*r,r*.12,0,0,TAU);c.stroke()}
  c.fillStyle='rgba(120,255,160,.55)';for(let i=0;i<5;i++){const an=t*.8+i*1.3;const x=p[0]+Math.cos(an)*r*.7,y=p[1]+Math.sin(i*1.7)*r*.6;if(Math.sin(an)>0){c.beginPath();c.arc(x,y,r*.14,0,TAU);c.fill()}}break}
 case'ring':{const p=P(...a.p),rx=a.r*k*1.22,ry=a.r*k*.7;c.strokeStyle=`rgba(79,180,255,${.5+.4*Math.sin(t*3+a.p[0])})`;c.lineWidth=Math.max(1.5,k*.06);c.beginPath();c.ellipse(p[0],p[1],rx,ry,0,0,TAU);c.stroke();break}
 case'arm':{const p=P(...a.p),s=a.sz*k,a1=-1.2+Math.sin(t*.9)*.5,a2=a1+1.4+Math.sin(t*1.3)*.6;const j1=[p[0]+Math.cos(a1)*s*.8,p[1]+Math.sin(a1)*s*.8],j2=[j1[0]+Math.cos(a2)*s*.7,j1[1]+Math.sin(a2)*s*.7];
  c.strokeStyle='#ff8a1a';c.lineCap='round';c.lineWidth=Math.max(3,k*.16);c.beginPath();c.moveTo(...p);c.lineTo(...j1);c.stroke();c.lineWidth=Math.max(2,k*.12);c.beginPath();c.moveTo(...j1);c.lineTo(...j2);c.stroke();c.lineCap='butt';c.fillStyle='#2a2e34';[p,j1].forEach(q=>{c.beginPath();c.arc(q[0],q[1],Math.max(2,k*.09),0,TAU);c.fill()});
  if(Math.sin(t*2)>.4){glowAt(c,j2,k*.5,'#bfe8ff',.8);if(Math.random()<.5)parts.push({x:j2[0],y:j2[1],vx:(Math.random()-.5)*60,vy:-Math.random()*60,life:.4,max:.4,r:1.4,ty:'spark'})}break}
 case'drone':{const p=P(a.p[0]+Math.sin(t*.7)*.6,a.p[1]+Math.cos(t*.5)*.6,a.p[2]+Math.sin(t*2)*.12);c.fillStyle='#2a2e34';c.fillRect(p[0]-k*.25,p[1]-k*.05,k*.5,k*.1);c.strokeStyle='#9aa0aa';c.lineWidth=1;[-1,1].forEach(sx=>{c.beginPath();c.ellipse(p[0]+sx*k*.3,p[1]-k*.08,k*.18,k*.05,0,0,TAU);c.stroke()});glowAt(c,[p[0],p[1]+k*.05],k*.2,'#ff3b3b',.9);break}
 case'hook':{const p=P(...a.p),sw=Math.sin(t*.6)*k*.15,e=[p[0]+sw,p[1]+a.len*k];c.strokeStyle='#2a2a2a';c.lineWidth=1;c.beginPath();c.moveTo(...p);c.lineTo(...e);c.stroke();c.fillStyle='#ffb000';c.fillRect(e[0]-k*.08,e[1],k*.16,k*.12);break}
 case'walker':{const T2=(t*a.sp/Math.max(1,a.path.length)+(a.ph||0))%2,u=T2<1?T2:2-T2,q=along(a.path,u),p=P(q[0],q[1],0),s=k*.42,leg=Math.sin(t*8+(a.ph||0))*s*.25;
  c.fillStyle='rgba(0,0,0,.35)';c.beginPath();c.ellipse(p[0],p[1],s*.35,s*.15,0,0,TAU);c.fill();c.strokeStyle='#1a1a1e';c.lineWidth=Math.max(1.2,s*.16);c.beginPath();c.moveTo(p[0]-s*.1,p[1]-s*.5);c.lineTo(p[0]-s*.12+leg,p[1]);c.moveTo(p[0]+s*.1,p[1]-s*.5);c.lineTo(p[0]+s*.12-leg,p[1]);c.stroke();
  c.fillStyle=a.col;c.fillRect(p[0]-s*.2,p[1]-s*1.15,s*.4,s*.65);c.fillStyle='#e8c098';c.beginPath();c.arc(p[0],p[1]-s*1.32,s*.18,0,TAU);c.fill();break}
 case'dog':{const T2=(t*a.sp/4)%2,u=T2<1?T2:2-T2,q=along(a.path,u),p=P(q[0],q[1],0),s=k*.3,dir=(q[2]-q[3])*(T2<1?1:-1)>=0?1:-1,leg=Math.sin(t*12)*s*.2;
  c.fillStyle='#8a5a2a';c.fillRect(p[0]-s*.5,p[1]-s*.6,s,s*.35);c.beginPath();c.arc(p[0]+dir*s*.55,p[1]-s*.7,s*.2,0,TAU);c.fill();c.strokeStyle='#5a3a1a';c.lineWidth=Math.max(1,s*.1);c.beginPath();c.moveTo(p[0]-s*.35,p[1]-s*.25);c.lineTo(p[0]-s*.35+leg,p[1]);c.moveTo(p[0]+s*.35,p[1]-s*.25);c.lineTo(p[0]+s*.35-leg,p[1]);c.moveTo(p[0]-dir*s*.5,p[1]-s*.55);c.lineTo(p[0]-dir*s*.75,p[1]-s*.8+Math.sin(t*14)*s*.1);c.stroke();break}
 case'rover':{const u=(t*.035)%1,q=along(a.path,u),p=P(q[0],q[1],0),s=k*.35;c.fillStyle='rgba(0,0,0,.35)';c.beginPath();c.ellipse(p[0],p[1],s*.6,s*.25,0,0,TAU);c.fill();c.fillStyle='#d0d4da';c.fillRect(p[0]-s*.4,p[1]-s*.55,s*.8,s*.4);c.fillStyle='#2a2e34';c.fillRect(p[0]-s*.45,p[1]-s*.2,s*.9,s*.15);
  glowAt(c,[p[0],p[1]-s*.7],s*.6,'#5fe08a',.5+.4*Math.sin(t*6));c.strokeStyle='#9aa0aa';c.lineWidth=1;c.beginPath();c.moveTo(p[0]+s*.2,p[1]-s*.55);c.lineTo(p[0]+s*.35,p[1]-s*.95);c.stroke();break}
 case'dome':{const p=P(0,0,0),rx=a.r*k*1.25,ry=a.h*k;c.save();c.globalCompositeOperation='lighter';const g=c.createRadialGradient(p[0],p[1]-ry*.4,ry*.2,p[0],p[1]-ry*.2,rx);g.addColorStop(0,'rgba(80,180,255,0)');g.addColorStop(.85,`rgba(80,180,255,${.07+.03*Math.sin(t*2)})`);g.addColorStop(1,'rgba(160,230,255,.22)');c.fillStyle=g;c.beginPath();c.ellipse(p[0],p[1],rx,ry,0,Math.PI,0);c.ellipse(p[0],p[1],rx,rx*.5,0,0,Math.PI);c.fill();
  c.strokeStyle=`rgba(160,230,255,${.25+.15*Math.sin(t*2)})`;c.lineWidth=1.2;for(let i=0;i<3;i++){const ph=(t*.3+i/3)%1;c.beginPath();c.ellipse(p[0],p[1]-ry*ph*.95,rx*Math.sqrt(1-(ph*.95)**2),rx*.5*Math.sqrt(1-(ph*.95)**2),0,0,TAU);c.stroke()}c.restore();break}
 case'alarm':break}}

/* ---------- Controller ---------- */
const all=new Set();
function mount(cv,opt={}){const ctx=cv.getContext('2d');let W=1,H=1,dpr=1,k=20,ox=0,oy=0,st=opt.state||{},view=opt.view||'out',sc=null,cache=document.createElement('canvas'),cache2=null,parts=[],texts=[],sel=null,hover=null,trans=null,last=performance.now(),dirty=true,dead=false,rep=null,focus=opt.focus||null;
 const P=(x,y,z=0)=>[ox+(x-y)*C*k,oy+(x+y)*S*k-z*k];
 function fit(b){const pts=[];for(const x of[b[0],b[1]])for(const y of[b[2],b[3]])for(const z of[b[4],b[5]])pts.push([(x-y)*C,(x+y)*S-z]);const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);const sx=Math.max(...xs)-Math.min(...xs),sy=Math.max(...ys)-Math.min(...ys);
  k=Math.min(W*.97/sx,H*.97/sy);ox=W/2-(Math.max(...xs)+Math.min(...xs))/2*k;oy=H/2-(Math.max(...ys)+Math.min(...ys))/2*k}
 function build(v){const r=v==='in'?buildIn(st):buildOut(st);r.items=order(r.s.L);return r}
 function render(target,r,v){const c=target.getContext('2d');target.width=W*dpr;target.height=H*dpr;c.setTransform(dpr,0,0,dpr,0,0);
  let b=r.bounds;if(focus&&v==='in'&&r.hits[focus]){const h=r.hits[focus];b=[h[0][0]-.4,h[1][0]+.4,h[0][1]-.4,h[2][1]+.4,-.2,3.2]}fit(b);
  const w=WORLD[st.world]||WORLD.wald,g=c.createLinearGradient(0,0,0,H);if(v==='in'){g.addColorStop(0,'#07090d');g.addColorStop(1,'#141820')}else{g.addColorStop(0,w.bg[0]);g.addColorStop(1,w.bg[1])}c.fillStyle=g;c.fillRect(0,0,W,H);
  if(v==='out'){const r2=rng(3);c.fillStyle='rgba(255,255,255,.6)';for(let i=0;i<70;i++){c.fillRect(r2()*W,r2()*H*.35,r2()<.9?1:1.6,r2()<.9?1:1.6)}if(w.deco==='crater'){const p=[W*.16,H*.15],R=Math.min(W,H)*.09;c.fillStyle='#1a4a8a';c.beginPath();c.arc(...p,R,0,TAU);c.fill();c.fillStyle='#3a7a3a';c.beginPath();c.ellipse(p[0]-R*.3,p[1]-R*.2,R*.4,R*.25,.5,0,TAU);c.fill();glowAt(c,p,R*1.6,'#ff4a1a',.35)}
   else{c.fillStyle=ra(w.rim,.05);c.beginPath();c.arc(W*.82,H*.12,Math.min(W,H)*.06,0,TAU);c.fill()}}
  for(const fn of r.s.F)fn(c,P,k);for(const it of r.items)drawItem(c,it,P,k,0);
  if(v==='out'){const fg=c.createLinearGradient(0,H*.55,0,H);fg.addColorStop(0,'rgba(0,0,0,0)');fg.addColorStop(1,'rgba(0,0,0,.35)');c.fillStyle=fg;c.fillRect(0,0,W,H)}
  r.k=k;r.ox=ox;r.oy=oy}
 function rebuild(){const r=cv.getBoundingClientRect();W=Math.max(50,r.width);H=Math.max(50,r.height);dpr=Math.min(2,devicePixelRatio||1);cv.width=W*dpr;cv.height=H*dpr;sc=build(view);render(cache,sc,view);dirty=false}
 function useT(r){k=r.k;ox=r.ox;oy=r.oy}
 function polyPath(pts,z=0){const p=new Path2D();pts.forEach((q,i)=>{const s=P(q[0],q[1],q[2]??z);i?p.lineTo(...s):p.moveTo(...s)});p.closePath();return p}
 function frame(now){if(dead)return;requestAnimationFrame(frame);if(!cv.isConnected||cv.offsetParent===null)return;const dt=Math.min(.05,(now-last)/1000);last=now;const t=now/1000;
  const r=cv.getBoundingClientRect();if(Math.abs(r.width-W)>1||Math.abs(r.height-H)>1)dirty=true;if(dirty)rebuild();
  const c=ctx;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,cv.width,cv.height);
  if(trans){const p=Math.min(1,(now-trans.t0)/trans.d);c.setTransform(dpr,0,0,dpr,0,0);const e=p<.5?2*p*p:1-(-2*p+2)**2/2;
   if(p<.55){const s=1+e*2.2,a=1-p/.55;c.globalAlpha=a;c.translate(trans.fx,trans.fy);c.scale(s,s);c.translate(-trans.fx,-trans.fy);c.drawImage(trans.from,0,0,W,H);c.setTransform(dpr,0,0,dpr,0,0)}
   c.globalAlpha=1;c.fillStyle=`rgba(0,0,0,${Math.sin(p*Math.PI)*.85})`;c.fillRect(0,0,W,H);
   if(p>.45){const a=(p-.45)/.55,s=.86+.14*a;c.globalAlpha=a;c.translate(W/2,H/2);c.scale(s,s);c.translate(-W/2,-H/2);c.drawImage(cache,0,0,W,H);c.setTransform(dpr,0,0,dpr,0,0);c.globalAlpha=1}
   if(p>=1){trans=null}else return}
  c.setTransform(1,0,0,1,0,0);c.drawImage(cache,0,0);c.setTransform(dpr,0,0,dpr,0,0);useT(sc);
  // Licht
  c.save();c.globalCompositeOperation='lighter';for(const gl of sc.s.G){let a=gl.a;if(gl.bl)a*=Math.sin(t*TAU/gl.bl)>0?1:.12;if(gl.fl)a*=Math.random()<.15?.15:1;if(!RMO)a*=.92+.08*Math.sin(t*2+gl.p[0]);glowAt(c,P(...gl.p),gl.r*k,gl.c,a)}c.restore();
  for(const a of sc.s.A)drawAnim(c,a,P,k,RMO?0:t,parts);
  if(sc.s.A.some(a=>a.t==='alarm')){c.fillStyle=`rgba(255,20,20,${.08+.08*Math.sin(t*6)})`;c.fillRect(0,0,W,H)}
  // Partikel
  if(!RMO)for(const e of sc.s.E){e.acc+=dt*e.rt;while(e.acc>=1){e.acc--;const p=P(...e.p),ty=e.ty;parts.push({x:p[0]+(Math.random()-.5)*k*.4,y:p[1],vx:(Math.random()-.5)*k*(ty==='spark'?3:.4),vy:ty==='spark'?-Math.random()*k*2.5:-k*(ty==='fire'?.9:.5)*(.6+Math.random()*.6),life:ty==='smoke'?2.6:ty==='steam'?1.6:ty==='fire'?.7:.6,max:0,r:k*(ty==='smoke'?.25:ty==='steam'?.18:ty==='fire'?.22:.04),ty});parts[parts.length-1].max=parts[parts.length-1].life}}
  if(parts.length>500)parts.splice(0,parts.length-500);
  for(let i=parts.length-1;i>=0;i--){const q=parts[i];q.life-=dt;if(q.life<=0){parts.splice(i,1);continue}const f=q.life/q.max;if(q.ty==='spark')q.vy+=k*6*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;
   if(q.ty==='smoke'){c.fillStyle=`rgba(40,36,36,${.45*f})`;c.beginPath();c.arc(q.x,q.y,q.r*(1+(1-f)*2.5),0,TAU);c.fill()}
   else if(q.ty==='steam'){c.fillStyle=`rgba(200,220,230,${.25*f})`;c.beginPath();c.arc(q.x,q.y,q.r*(1+(1-f)*2),0,TAU);c.fill()}
   else if(q.ty==='fire'){c.save();c.globalCompositeOperation='lighter';glowAt(c,[q.x,q.y],q.r*(1.2+f),f>.5?'#ffb030':'#ff4a10',.8*f);c.restore()}
   else if(q.ty==='heal'){c.fillStyle=`rgba(95,224,138,${f})`;c.font=`bold ${Math.max(10,k*.4)}px Barlow,Arial`;c.textAlign='center';c.fillText('+',q.x,q.y)}
   else{c.fillStyle=`rgba(255,${200+Math.random()*55|0},90,${f})`;c.fillRect(q.x,q.y,Math.max(1.5,q.r*1.2),Math.max(1.5,q.r*1.2))}}
  // Raum-Labels und Auswahl
  if(view==='in'&&sc.labels&&!focus){for(const id in sc.hits){const pp=polyPath(sc.hits[id]);if(id===sel||id===hover){c.save();c.strokeStyle=id===sel?'#ffd23f':'rgba(255,210,63,.5)';c.lineWidth=id===sel?3:2;c.shadowColor='#ffd23f';c.shadowBlur=id===sel?14:6;c.stroke(pp);if(id===sel){c.fillStyle=`rgba(255,210,63,${.06+.04*Math.sin(t*4)})`;c.fill(pp)}c.restore()}}
   for(const lb of sc.labels){const p=P(...lb.p),fs=Math.max(11,Math.min(15,k*.42));c.font=`800 ${fs}px Barlow,Arial`;const tw=c.measureText(lb.name).width,bw=tw+fs*3.4,bh=fs*1.9;
    c.fillStyle=lb.id===sel?'rgba(40,28,6,.92)':'rgba(10,12,16,.82)';c.strokeStyle=lb.off?'#ff3b3b':lb.id===sel?'#ffd23f':'rgba(120,200,255,.45)';c.lineWidth=1.5;rr(c,p[0]-bw/2,p[1]-bh/2,bw,bh,6);c.fill();c.stroke();
    c.textAlign='left';c.textBaseline='middle';c.fillStyle='#fff';c.fillText(lb.name,p[0]-bw/2+fs*.5,p[1]);c.fillStyle=lb.off?'#ff3b3b':'#ffd23f';c.fillText(lb.off?'AUS':'Lv '+lb.lv,p[0]-bw/2+tw+fs*.9,p[1]);
    const fr=lb.fr;c.fillStyle='rgba(0,0,0,.6)';c.fillRect(p[0]-bw/2+4,p[1]+bh/2-4,bw-8,3);c.fillStyle=fr>.66?'#5fe08a':fr>.33?'#ffd23f':'#ff3b3b';c.fillRect(p[0]-bw/2+4,p[1]+bh/2-4,(bw-8)*Math.max(0,fr),3)}}
  // Reparatur-Job
  if(rep&&sc.anchors){const an=rep.id==='bunker'?(view==='out'?sc.anchors.roof:null):sc.anchors[rep.id];if(an){const p=P(an[0],an[1],(an[2]||0)+1.2+Math.sin(t*3)*.1),R2=Math.max(14,k*.6);
   c.fillStyle='rgba(10,12,16,.85)';c.beginPath();c.arc(p[0],p[1],R2,0,TAU);c.fill();c.strokeStyle='#2a3a2e';c.lineWidth=4;c.beginPath();c.arc(p[0],p[1],R2-3,0,TAU);c.stroke();c.strokeStyle='#5fe08a';c.beginPath();c.arc(p[0],p[1],R2-3,-Math.PI/2,-Math.PI/2+TAU*rep.p);c.stroke();
   c.fillStyle='#5fe08a';c.font=`800 ${Math.max(10,R2*.55)}px Barlow,Arial`;c.textAlign='center';c.textBaseline='middle';c.fillText(rep.left,p[0],p[1]);if(Math.random()<.4&&!RMO){const q=P(an[0]+(Math.random()-.5),an[1]+(Math.random()-.5),an[2]||0);parts.push({x:q[0],y:q[1],vx:(Math.random()-.5)*40,vy:-Math.random()*50,life:.5,max:.5,r:1.4,ty:'spark'})}}}
  // Texte
  for(let i=texts.length-1;i>=0;i--){const q=texts[i];q.life-=dt;if(q.life<=0){texts.splice(i,1);continue}const f=Math.min(1,q.life/q.max*2),y=q.y-(1-q.life/q.max)*k*1.5;c.globalAlpha=f;c.font=`900 ${q.s||Math.max(14,k*.7)}px "Black Ops One",Impact,sans-serif`;c.textAlign='center';c.textBaseline='middle';c.lineWidth=4;c.strokeStyle='#000';c.strokeText(q.txt,q.x,y);c.fillStyle=q.c;c.fillText(q.txt,q.x,y);c.globalAlpha=1}}
 function rr(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
 function pick(e){if(!sc)return null;const r=cv.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;useT(sc);ctx.setTransform(dpr,0,0,dpr,0,0);const X=x*dpr,Y=y*dpr;
  if(view==='in'){for(const lb of sc.labels||[]){const p=P(...lb.p);if(Math.abs(x-p[0])<70&&Math.abs(y-p[1])<16)return lb.id}for(const id of['werk','lager','cmd','gen']){if(ctx.isPointInPath(polyPath(sc.hits[id]),X,Y))return id}return null}
  const hp=polyPath(sc.hit.map(q=>[q[0],q[1],0])),tp=polyPath(sc.hit.map(q=>[q[0],q[1],sc.hitZ]));if(ctx.isPointInPath(hp,X,Y)||ctx.isPointInPath(tp,X,Y))return'bunker';
  const rf=P(...sc.anchors.roof);return Math.hypot(x-rf[0],(y-rf[1])*1.6)<k*3.2?'bunker':null}
 if(!opt.still){cv.addEventListener('click',e=>{if(trans)return;const id=pick(e);if(!id)return;if(view==='in'){sel=id;(opt.onRoom||(()=>{}))(id)}else(opt.onEnter||(()=>{}))()});
  cv.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;const id=pick(e);hover=view==='in'?id:null;cv.style.cursor=id?'pointer':'default'})}
 const api={
  set(s2){st=s2;dirty=true},
  view(v,anim){if(v===view)return;if(anim&&!RMO&&sc){const from=document.createElement('canvas');from.width=cache.width;from.height=cache.height;from.getContext('2d').drawImage(cache,0,0);useT(sc);const d=sc.anchors.door?P(...sc.anchors.door):[W/2,H/2];view=v;rebuild();trans={t0:performance.now(),d:950,from,fx:v==='in'?d[0]:W/2,fy:v==='in'?d[1]:H/2};(window.SFX&&SFX.whoosh)&&SFX.whoosh(.8);setTimeout(()=>window.SFX&&SFX.stamp&&SFX.stamp(),420)}else{view=v;dirty=true}},
  get viewName(){return view},
  select(id){sel=id},
  setRep(r){rep=r},
  screen(id){if(!sc)return null;useT(sc);const a=sc.anchors[id]||sc.anchors.roof||[0,0,1];return P(...a)},
  text(txt,col,id){if(!sc)return;useT(sc);const a=(id&&sc.anchors[id])||sc.anchors.roof||[0,0,1];const p=P(...a);texts.push({txt,c:col,x:p[0],y:p[1]-k,life:1.8,max:1.8})},
  heal(id){if(!sc)return;useT(sc);const a=(id&&sc.anchors[id])||sc.anchors.roof||[0,0,1];for(let i=0;i<26;i++){const p=P(a[0]+(Math.random()-.5)*2,a[1]+(Math.random()-.5)*2,(a[2]||0)+Math.random());parts.push({x:p[0],y:p[1],vx:0,vy:-k*(.6+Math.random()),life:1.2,max:1.2,r:2,ty:'heal'})}},
  hit(kind,def,rooms){return new Promise(res=>{if(!sc||!window.BUNKER){res();return}useT(sc);const roof=P(...(sc.anchors.roof||[0,0,1])),u=W/400*.85,box=cv.parentElement;
   const rect=id=>{const a=sc.anchors[id==='kern'?'roof':id]||sc.anchors.roof||[0,0,1],p=P(...a);const fx=(p[0]-(roof[0]-200*u))/u,fy=(p[1]-(roof[1]-96*u))/u;return[fx-30,fy-14,60,28]};
   BUNKER.play(box,{kind,def,rooms,xf:{s:u,ox:roof[0]-200*u,oy:roof[1]-96*u},rect,fh:96+(H-roof[1])/u}).then(res,res)})},
  rebuild(){dirty=true},
  stop(){dead=true;all.delete(api)},
  snapshot(){if(dirty)rebuild();const o=document.createElement('canvas');o.width=cache.width;o.height=cache.height;const c=o.getContext('2d');c.drawImage(cache,0,0);c.setTransform(dpr,0,0,dpr,0,0);useT(sc);c.globalCompositeOperation='lighter';for(const gl of sc.s.G)glowAt(c,P(...gl.p),gl.r*k,gl.c,gl.a);c.globalCompositeOperation='source-over';for(const a of sc.s.A)if(a.t!=='alarm')drawAnim(c,a,P,k,1.3,[]);return o.toDataURL('image/jpeg',.85)}};
 all.add(api);if(!opt.still)requestAnimationFrame(frame);return api}
function thumb(st,view,w,h,focus){const cv=document.createElement('canvas');cv.style.cssText=`position:fixed;left:-9999px;top:0;width:${w}px;height:${h}px`;document.body.appendChild(cv);const a=mount(cv,{state:st,view,still:true,focus});const u=a.snapshot();a.stop();cv.remove();return u}
return{mount,thumb,RN,WORLD,istage:IST}})();
