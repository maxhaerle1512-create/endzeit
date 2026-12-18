/* 1.3 Gemalter Bunker (ersetzt die alte ISO-Ansicht, gleiche Schnittstelle):
   Außen = Festung aus dem Hauptbild (je nach gekaufter Welt), Deko als Bilder.
   Innen = Werkstatt mit den vier Räumen als Stationen und den Gadgets im Regal. */
window.WERK=(()=>{
const TAU=Math.PI*2,RMO=matchMedia('(prefers-reduced-motion: reduce)').matches;
const WORLD={wald:'bunker',stadt:'w_stadt',wueste:'w_wueste',eis:'w_eis',gift:'w_gift',mond:'w_mond'};
const OUT=[0,0,1024,640];                 // Ausschnitt des Hauptbilds (16:10)
const DEKO={flagge:['d_flagge',356,150,120],satellit:['d_satellit',160,175,95],statue:['d_statue',400,300,88],crew:['d_crew',640,330,70],hund:['d_hund',300,334,58]};
const OUTA={roof:[511,160],door:[511,290],kern:[511,230],gen:[300,520],cmd:[760,520],lager:[200,560],werk:[840,560]};
// Innen: Stationen und Gadget-Plätze in Bruchteilen des Werkstattbildes (1536x1024)
const ST={gen:{img:'st_gen',x:.18,y:.56,h:.3,n:'Generatorraum'},cmd:{img:'st_cmd',x:.5,y:.47,h:.24,n:'Kommandozentrale'},lager:{img:'st_lager',x:.83,y:.49,h:.38,n:'Vorratslager'},werk:{img:'st_werk',x:.49,y:.72,h:.28,n:'Werkstatt'}};
const GAD=['sensor','funk','wasser','akku','repbot','schild','abc','tesla','faraday','notstrom'];
const GSLOT=[[.295,.33],[.355,.33],[.415,.33],[.6,.33],[.66,.33],[.72,.33],[.31,.415],[.38,.415],[.62,.415],[.69,.415]];
// Anprobe draußen: Kamera fährt zum neuen Teil [x, y, Zoom] im Hauptbild
const FOC={flagge:[356,160,2],satellit:[160,185,2],statue:[400,300,2],crew:[640,330,1.8],hund:[300,338,2.2],lichter:[511,282,1.25]};
const SKYFX={wald:'snow',eis:'snow',stadt:'ash',wueste:'dust',gift:'spore',mond:null};
const need=st=>[WORLD[(st&&st.world)||'wald']||'bunker','werk_bg',...Object.values(ST).map(s=>s.img),...Object.keys((st&&st.gad)||{}).filter(g=>st.gad[g]).map(g=>'g_'+g),...Object.keys((st&&st.deko)||{}).filter(k=>st.deko[k]&&DEKO[k]).map(k=>DEKO[k][0])];
function preload(st){if(window.PAINT)need(st).forEach(n=>PAINT.img(n))}

function draw(c,W,H,st,view,t,o={}){const P=PAINT,w=(st&&st.world)||'wald',img=WORLD[w]||'bunker';
 if(view==='in'||view==='gad'){const r=P.cover(c,'werk_bg',W,H,.5,.55);if(!r)return null;const X=f=>r.x+f*r.w,Y=f=>r.y+f*r.h,S=f=>f*r.h,lv=(st&&st.lv)||{};
  const hits={},labels=[];
  // blaues Arbeitslicht
  c.save();c.globalCompositeOperation='lighter';const g=c.createRadialGradient(X(.5),Y(.2),0,X(.5),Y(.2),S(.8));g.addColorStop(0,`rgba(80,170,255,${.07+.03*Math.sin(t*1.3)})`);g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(0,0,W,H);c.restore();
  // Gadgets im Regal und am Boden
  const gad=(st&&st.gad)||{};let k=0;for(const id of GAD){const l=+gad[id]||0;if(!l)continue;const s=GSLOT[k++];if(!s)break;const hurt=st.ihp&&st.ihp[id]!=null&&st.ihp[id]<50;
   const foc=st.focus===id;if(foc){c.save();c.globalCompositeOperation='lighter';const fg=c.createRadialGradient(X(s[0]),Y(s[1]),0,X(s[0]),Y(s[1]),S(.12));fg.addColorStop(0,`rgba(255,210,80,${.35+.25*Math.sin(t*4)})`);fg.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=fg;c.fillRect(0,0,W,H);c.restore()}
   P.sprite(c,'g_'+id,X(s[0]),Y(s[1])+Math.sin(t*1.2+k)*S(.003),S(.085)*(1+.08*(l-1))*(foc?1.25:1),{a:hurt?.55:1,glow:foc?'rgba(255,210,80,.95)':l>1?'rgba(120,200,255,.6)':null});if(foc&&!o.mini&&view!=='gad')plate(c,X(s[0]),Y(s[1])-S(.075),'NEU',S(.03),true);
   if(hurt&&Math.random()<.2)spark(c,X(s[0]),Y(s[1]),S(.03))}
  // Stationen (Stufe = Größe + Anzahl der Leuchten)
  for(const id of['cmd','gen','lager','werk']){const s=ST[id],l=+lv[id]||0,sc=.85+.05*Math.min(5,l),h=S(s.h)*sc,x=X(s.x),y=Y(s.y),fr=st.rfr?st.rfr[id]:1;
   if(!l){c.save();c.globalAlpha=.25;P.sprite(c,s.img,x,y,h);c.restore()}else P.sprite(c,s.img,x,y,h,{glow:o.sel===id?'rgba(255,210,80,.95)':o.hover===id?'rgba(255,210,80,.6)':null,blur:S(.05)});
   if(fr!=null&&fr<.5){c.save();c.globalCompositeOperation='lighter';c.fillStyle=`rgba(255,40,30,${.12+.1*Math.sin(t*6)})`;c.beginPath();c.ellipse(x,y,h*.5,h*.5,0,0,TAU);c.fill();c.restore();if(Math.random()<.3)spark(c,x,y,h*.3)}
   hits[id]=[x,y,h*.5];labels.push({id,x,y:y+h*.5+S(.02),t:s.n,l})}
  if(!o.mini&&view!=='gad')labels.forEach(lb=>plate(c,lb.x,lb.y,lb.t+(lb.l?' · '+lb.l:''),S(.032),o.sel===lb.id));
  if(view==='gad'&&st.focus)showcase(c,W,H,st,t);
  const anch={roof:[X(.5),Y(.2)],door:[X(.5),Y(.5)]};for(const id in hits)anch[id]=[hits[id][0],hits[id][1]];return{hits,anch,S}}
 // Außen: Festung
 const i=P.img(img)||(o.mini?null:P.img('bunker'));if(!i)return null;if(o.mini&&!Object.keys((st&&st.deko)||{}).every(k=>!(st.deko[k])||!DEKO[k]||P.img(DEKO[k][0])))return null;let R0=OUT;const fo=!o.mini&&st&&st.focus&&FOC[st.focus];if(fo){const u=RMO?1:Math.min(1,Math.max(0,(t-(st.focusT0||0))/1.4)),z=1+(fo[2]-1)*(u<.5?2*u*u:1-Math.pow(-2*u+2,2)/2),w=OUT[2]/z,h=OUT[3]/z;R0=[Math.max(0,Math.min(1024-w,fo[0]-w/2)),Math.max(0,Math.min(1536-h,fo[1]-h/2)),w,h]}
 const sx=i.naturalWidth/1024,sc=Math.max(W/R0[2],H/R0[3]),ox=(W-R0[2]*sc)/2,oy=(H-R0[3]*sc)/2;
 c.drawImage(i,R0[0]*sx,R0[1]*sx,R0[2]*sx,R0[3]*sx,ox,oy,R0[2]*sc,R0[3]*sc);const X=v=>ox+(v-R0[0])*sc,Y=v=>oy+(v-R0[1])*sc;
 const d=(st&&st.deko)||{};for(const k in DEKO){if(!d[k])continue;const[n,x,y,h]=DEKO[k],foc=fo&&st.focus===k;P.sprite(c,n,X(x),Y(y),h*sc,{rot:k==='flagge'?Math.sin(t*1.5)*.03:0,glow:foc?`rgba(255,210,80,${.7+.25*Math.sin(t*4)})`:null,blur:foc?h*sc*.25:0});if(foc)plate(c,X(x),Y(y)-h*sc*.62,'NEU',Math.max(12,14*sc*.8),true)}
 if(fo&&st.focus==='lichter')plate(c,X(511),Y(250),'NEU',Math.max(12,14*sc*.8),true);
 c.save();c.globalCompositeOperation='lighter';
 if(d.lichter)for(let k=0;k<26;k++){const u=k/25,x=X(140+u*740),y=Y(282-Math.sin(u*Math.PI)*14);c.fillStyle=`hsla(${(k*47)%360},100%,65%,${.55+.4*Math.sin(t*3+k)})`;c.beginPath();c.arc(x,y,Math.max(1.5,3*sc),0,TAU);c.fill()}
 if((t%2.2)<.35){const g=c.createRadialGradient(X(593),Y(74),0,X(593),Y(74),16*sc);g.addColorStop(0,'rgba(255,40,40,.9)');g.addColorStop(1,'rgba(255,40,40,0)');c.fillStyle=g;c.fillRect(X(560),Y(40),40*sc,70*sc)}
 c.restore();
 // Wetter je nach Welt
 const fx=SKYFX[w];if(fx&&!o.mini){for(let k=0;k<50;k++){const s=(k*97.3)%1,x=(s*W+Math.sin(t*.6+k)*12)%W,y=((k*53.7+t*(fx==='dust'?18:28)*(1+(k%3)*.3))%H);
  c.fillStyle=fx==='snow'?'rgba(255,255,255,.75)':fx==='ash'?'rgba(255,140,80,.6)':fx==='dust'?'rgba(230,190,120,.45)':'rgba(140,255,90,.55)';c.fillRect(fx==='dust'?(x+t*40)%W:x,y,2,2)}}
 // Schaden: Rauch und Glut, je schlechter desto mehr
 const hp=st&&st.hpf!=null?st.hpf:1;if(hp<.6){c.save();for(let k=0;k<Math.round((1-hp)*14);k++){const u=((t*.25+k*.37)%1),x=X(420+((k*131)%200)),y=Y(240)-u*90*sc;c.fillStyle=`rgba(40,40,45,${.35*(1-u)})`;c.beginPath();c.arc(x+Math.sin(t+k)*8,y,(12+u*30)*sc,0,TAU);c.fill()}
  if(hp<.3){c.globalCompositeOperation='lighter';c.fillStyle=`rgba(255,90,20,${.15+.1*Math.sin(t*9)})`;c.fillRect(X(440),Y(220),150*sc,60*sc)}c.restore()}
 if(st&&st.dead){c.fillStyle='rgba(0,0,0,.55)';c.fillRect(0,0,W,H)}
 const anch={};for(const k in OUTA)anch[k]=[X(OUTA[k][0]),Y(OUTA[k][1])];return{hits:{bunker:[X(511),Y(230),200*sc]},anch,S:v=>v*H}}
// Gadget-Anprobe: Werkstatt abgedunkelt, das neue Gerät groß im Lichtkegel auf einem Sockel
function showcase(c,W,H,st,t){const P=PAINT,cx=W/2,s=Math.min(W,H),cy=H*.47,py=cy+s*.27;
 c.fillStyle='rgba(4,6,10,.66)';c.fillRect(0,0,W,H);c.save();c.globalCompositeOperation='lighter';
 let g=c.createLinearGradient(0,0,0,py);g.addColorStop(0,'rgba(255,215,120,0)');g.addColorStop(.2,'rgba(255,215,120,.13)');g.addColorStop(1,'rgba(255,215,120,.04)');
 c.fillStyle=g;c.beginPath();c.moveTo(cx-s*.05,0);c.lineTo(cx+s*.05,0);c.lineTo(cx+s*.34,py);c.lineTo(cx-s*.34,py);c.closePath();c.fill();
 g=c.createRadialGradient(cx,py,0,cx,py,s*.36);g.addColorStop(0,`rgba(255,205,90,${.32+.1*Math.sin(t*2)})`);g.addColorStop(1,'rgba(255,205,90,0)');c.fillStyle=g;c.beginPath();c.ellipse(cx,py,s*.36,s*.09,0,0,TAU);c.fill();
 c.strokeStyle=`rgba(255,220,120,${.55+.25*Math.sin(t*2)})`;c.lineWidth=Math.max(1.5,s*.005);c.beginPath();c.ellipse(cx,py,s*.24,s*.05,0,0,TAU);c.stroke();
 for(let k=0;k<16;k++){const a=t*.8+k/16*TAU;c.fillStyle=`rgba(255,225,150,${.25+.3*Math.sin(t*3+k)})`;c.beginPath();c.arc(cx+Math.cos(a)*s*.3,cy+s*.04+Math.sin(a)*s*.1,Math.max(1.2,s*.006),0,TAU);c.fill()}
 c.restore();P.sprite(c,'g_'+st.focus,cx,cy+Math.sin(t*1.4)*s*.012,s*.5,{glow:'rgba(255,205,90,.85)',blur:s*.07});
 if(st.focusName)plate(c,cx,s*.07,st.focusName,Math.max(13,s*.042),true);if(st.focusLv)plate(c,cx,py+s*.1,'Stufe '+st.focusLv,Math.max(11,s*.032),false)}
function spark(c,x,y,r){c.save();c.globalCompositeOperation='lighter';c.fillStyle='rgba(255,220,120,.95)';for(let i=0;i<5;i++)c.fillRect(x+(Math.random()-.5)*r,y+(Math.random()-.5)*r,2,2);c.restore()}
function plate(c,x,y,t,fs,on){c.save();c.font=`700 ${Math.max(10,fs)}px Barlow,Arial`;const w=c.measureText(t).width+fs*1.6,h=fs*1.6,CW=c.canvas.width/(c.getTransform().a||1),CH=c.canvas.height/(c.getTransform().d||1);x=Math.max(w/2+4,Math.min(CW-w/2-4,x));y=Math.min(CH-h/2-4,y);c.translate(x,y);
 c.beginPath();c.moveTo(-w/2+h*.3,-h/2);c.lineTo(w/2-h*.3,-h/2);c.lineTo(w/2,0);c.lineTo(w/2-h*.3,h/2);c.lineTo(-w/2+h*.3,h/2);c.lineTo(-w/2,0);c.closePath();
 c.fillStyle='rgba(18,19,23,.92)';c.fill();c.strokeStyle=on?'#ffd23f':'#b8913c';c.lineWidth=on?2:1.3;c.stroke();c.fillStyle='#f4efe2';c.textAlign='center';c.textBaseline='middle';c.fillText(t,0,1);c.restore()}

function mount(cv,opt={}){let st=opt.state||{},view=opt.view||'out',sel=null,hover=null,rep=null,W=0,H=0,dpr=1,raf=0,vis=true,alive=true,geo=null,trans=null,flash=null;
 const c=cv.getContext('2d'),texts=[],parts=[];preload(st);
 function size(){const r=cv.getBoundingClientRect();dpr=Math.min(2,devicePixelRatio||1);W=Math.max(10,r.width);H=Math.max(10,r.height);cv.width=W*dpr;cv.height=H*dpr;go()}
 new ResizeObserver(size).observe(cv);size();
 if('IntersectionObserver'in window)new IntersectionObserver(e=>{vis=e[0].isIntersecting;go()}).observe(cv);
 function go(){if(!raf&&alive)raf=requestAnimationFrame(frame)}
 function frame(now){raf=0;if(!vis||document.hidden||!cv.offsetParent)return;const t=RMO?0:now/1000;c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,W,H);
  let sx=0,sy=0;if(flash&&flash.shake){const k=Math.max(0,1-(now-flash.t0)/600);sx=(Math.random()-.5)*14*k;sy=(Math.random()-.5)*10*k}c.save();c.translate(sx,sy);
  if(trans){const u=Math.min(1,(now-trans.t0)/trans.d),e=u<.5?2*u*u:1-Math.pow(-2*u+2,2)/2;if(u<.5){const z=1+e*2.2;c.translate(trans.fx,trans.fy);c.scale(z,z);c.translate(-trans.fx,-trans.fy);c.globalAlpha=1-e}else c.globalAlpha=e;if(u>=1)trans=null}
  geo=draw(c,W,H,st,trans&&trans.phase0&&((performance.now()-trans.t0)/trans.d)<.5?trans.from:view,t,{sel,hover})||geo;c.restore();c.globalAlpha=1;
  if(!geo){c.fillStyle='#07080b';c.fillRect(0,0,W,H)}
  // Reparatur-Fortschritt
  if(rep&&geo){const a=geo.anch[rep.id]||geo.anch.roof||[W/2,H/2],bw=Math.min(160,W*.4);c.fillStyle='rgba(0,0,0,.75)';c.fillRect(a[0]-bw/2,a[1]-30,bw,22);c.fillStyle='#5fe08a';c.fillRect(a[0]-bw/2+3,a[1]-27,(bw-6)*Math.max(0,Math.min(1,rep.p)),16);
   c.fillStyle='#fff';c.font='700 12px Barlow,Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('Reparatur · '+rep.left,a[0],a[1]-19)}
  // Partikel und Texte
  for(let i=parts.length-1;i>=0;i--){const p=parts[i];p.life-=1/60;if(p.life<=0){parts.splice(i,1);continue}p.x+=p.vx/60;p.y+=p.vy/60;p.vy+=p.g||0;c.globalAlpha=Math.min(1,p.life/p.max*2);c.fillStyle=p.c;c.beginPath();c.arc(p.x,p.y,p.r,0,TAU);c.fill()}c.globalAlpha=1;
  for(let i=texts.length-1;i>=0;i--){const q=texts[i];q.life-=1/60;if(q.life<=0){texts.splice(i,1);continue}const f=Math.min(1,q.life/q.max*2),y=q.y-(1-q.life/q.max)*40;c.globalAlpha=f;c.font=`400 ${Math.max(16,Math.min(W,H)*.06)}px "Black Ops One",Impact,sans-serif`;c.textAlign='center';c.textBaseline='middle';c.lineWidth=4;c.strokeStyle='#000';c.strokeText(q.txt,q.x,y);c.fillStyle=q.c;c.fillText(q.txt,q.x,y)}c.globalAlpha=1;
  if(flash){const k=Math.max(0,1-(now-flash.t0)/flash.d);if(k<=0)flash=null;else{c.fillStyle=flash.col.replace('A',(.45*k).toFixed(3));c.fillRect(0,0,W,H)}}
  raf=requestAnimationFrame(frame)}
 function pick(e){if(!geo)return null;const r=cv.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;let best=null,bd=1e9;for(const id in geo.hits){const[hx,hy,hr]=geo.hits[id],d=Math.hypot(x-hx,y-hy);if(d<hr&&d<bd){bd=d;best=id}}return best}
 if(!opt.still){cv.addEventListener('click',e=>{if(trans)return;const id=pick(e);if(view==='in'){if(id){sel=id;(opt.onRoom||(()=>{}))(id)}}else(opt.onEnter||(()=>{}))()});
  cv.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;const id=pick(e);hover=view==='in'?id:null;cv.style.cursor=(id||view==='out')?'pointer':'default'})}
 const anchor=id=>geo&&(geo.anch[id]||geo.anch.roof)||[W/2,H/3];
 const api={
  set(s){st=s||{};preload(st);go()},
  view(v,anim){if(v===view)return;if(anim&&!RMO&&geo){const a=anchor('door');trans={t0:performance.now(),d:900,fx:a[0],fy:a[1],from:view,phase0:true};window.SFX&&SFX.whoosh&&SFX.whoosh(.8)}view=v;go()},
  get viewName(){return view},
  select(id){sel=id},
  setRep(r){rep=r},
  screen(id){return anchor(id)},
  text(txt,col,id){const a=anchor(id);texts.push({txt,c:col,x:a[0],y:a[1]-20,life:1.8,max:1.8})},
  heal(id){const a=anchor(id);for(let i=0;i<26;i++)parts.push({x:a[0]+(Math.random()-.5)*60,y:a[1]+(Math.random()-.5)*30,vx:0,vy:-30-Math.random()*50,r:2.2,life:1.2,max:1.2,c:'rgba(95,224,138,.9)'})},
  hit(kind,def,rooms){return new Promise(res=>{const t0=performance.now();if(def){flash={t0,d:700,col:'rgba(80,170,255,A)'};api.text('ABGEWEHRT','#5fd0ff','roof');setTimeout(res,1100);return}
   flash={t0,d:800,col:'rgba(255,40,30,A)',shake:true};window.SFX&&SFX.boom&&SFX.boom();const a=anchor('kern');
   for(let i=0;i<60;i++){const an=Math.random()*TAU,v=60+Math.random()*220;parts.push({x:a[0],y:a[1],vx:Math.cos(an)*v,vy:Math.sin(an)*v-80,g:6,r:1.5+Math.random()*2.5,life:1+Math.random(),max:2,c:Math.random()<.5?'rgba(255,170,60,.95)':'rgba(90,90,95,.9)'})}
   (rooms||[]).forEach((r,k)=>setTimeout(()=>{const id=r.id==='kern'?'kern':r.id;const p=anchor(id);texts.push({txt:'-'+Math.round(r.d),c:'#ff5a4a',x:p[0],y:p[1],life:1.4,max:1.4})},120+k*140));
   setTimeout(res,1300)})},
  destroy(){alive=false;cancelAnimationFrame(raf)}};
 return api}
// Standbild als Daten-URL (Shop-Vorschau, Startbild); leer, solange die Bilder noch laden
function thumb(st,view,w,h,focus){if(!window.PAINT)return'';preload(st);const cv=document.createElement('canvas');cv.width=w;cv.height=h;const c=cv.getContext('2d');let g;
 if(view==='in'&&ST[focus]){const s=ST[focus],r=PAINT.cover(c,'werk_bg',w,h,s.x,s.y,2.2);if(!r||!PAINT.img(s.img))return'';const l=+((st.lv||{})[focus])||0;PAINT.sprite(c,s.img,r.x+s.x*r.w,r.y+s.y*r.h,s.h*r.h*(.85+.05*Math.min(5,l)),{glow:'rgba(255,200,90,.5)'});g=1}
 else g=draw(c,w,h,st,view||'out',0,{mini:true});if(!g)return'';try{return cv.toDataURL('image/webp',.82)}catch(e){return''}}
return{mount,thumb,preload}})();
