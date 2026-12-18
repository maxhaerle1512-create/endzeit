/* 1.3 Weg zum Orden (nur Darstellung): goldenes Dreieck → Wand gleitet zur Seite → Geheimgang mit goldenem Aufzug
   → Fahrt nach unten → Halle des Ordens. Beim ersten Mal lang (~7 s), danach kurz (~2,5 s). Jeder Tipp springt ans Ende.
   Bilder von Astra: or_kz (Kommandozentrale mit Geheimwand), or_gang (Geheimgang mit Aufzug). */
window.ORSEQ=(()=>{
const RM=matchMedia('(prefers-reduced-motion: reduce)');
const WALL=[.612,.14,.94,.713];   // Geheimwand im Bild or_kz: links, oben, rechts, unten (Bruchteile)
const TRI=[.775,.423];            // goldenes Dreieck auf der Wand
const LIFT=[.5,.39];            // goldener Aufzug im Bild or_gang
const IMG=['or_kz','or_gang'];
let busy=false;
const ease=x=>x<.5?2*x*x:1-Math.pow(-2*x+2,2)/2,cl=x=>Math.max(0,Math.min(1,x));
function glow(c,x,y,r,col,a){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col.replace('A',a));g.addColorStop(1,col.replace('A',0));c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)}
function preload(){if(window.PAINT)IMG.forEach(n=>PAINT.img(n))}
function play(arrive){
 const P=window.PAINT;if(busy)return;
 if(RM.matches||!P){arrive();return}
 if(!P.ready(IMG)){busy=true;preload();let k=0;const w=()=>{if(P.ready(IMG)){busy=false;play(arrive)}else if(k++<15)setTimeout(w,100);else{busy=false;arrive()}};w();return}
 let long=true;try{long=!localStorage.getItem('dk_orseq');localStorage.setItem('dk_orseq','1')}catch(e){}
 busy=true;const D=long?{look:1.5,slide:1.9,push:1.5,ride:1.7}:{look:.35,slide:.8,push:.65,ride:.8};
 const T1=D.look,T2=T1+D.slide,T3=T2+D.push,T4=T3+D.ride;
 const ov=document.createElement('div');ov.className='orseq';ov.setAttribute('role','dialog');ov.setAttribute('aria-label','Der Weg zum Orden');
 ov.innerHTML='<canvas aria-hidden="true"></canvas><button class="btn orskip">Überspringen</button>';document.body.appendChild(ov);
 const cv=ov.querySelector('canvas'),c=cv.getContext('2d');let W=0,H=0,dpr=1,raf=0,t0=0,done=false,arrived=false;const dust=[];
 const size=()=>{dpr=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr)};size();addEventListener('resize',size);
 const snd=(f,...a)=>{try{window.SFX&&SFX[f]&&SFX[f](...a)}catch(e){}};
 const cues=[[.05,()=>snd('whoosh',.6)],[T1-.12,()=>snd('snap')],[T1,()=>snd('rumble',D.slide)],[T2+.1,()=>snd('beam',D.push)],[T3,()=>snd('rumble',D.ride+.4)],[T4-.15,()=>snd('stamp')]];let ci=0;
 const go=()=>{if(!arrived){arrived=true;arrive()}};
 function finish(){if(done)return;done=true;cancelAnimationFrame(raf);removeEventListener('resize',size);go();
  // erst ausblenden, wenn die Halle wirklich da ist (Antwort vom Server), höchstens 1,5 s warten
  let k=0;const out=()=>{const h=document.getElementById('sOrden');if((!h||h.classList.contains('hide'))&&k++<15){setTimeout(out,100);return}ov.classList.add('out');setTimeout(()=>{ov.remove();busy=false},480)};out()}
 ov.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();finish()});
 function frame(now){if(done)return;if(!t0)t0=now;const t=(now-t0)/1000;while(ci<cues.length&&t>=cues[ci][0])cues[ci++][1]();
  c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle='#05060a';c.fillRect(0,0,W,H);
  if(t<T3)kz(t);else ride(t);
  if(t>=T3)go();
  if(t>=T4){finish();return}
  raf=requestAnimationFrame(frame)}
 // Kommandozentrale: Kamera nähert sich, Dreieck leuchtet auf, Wand gleitet in die Seite, dann hinein in den Gang
 function kz(t){const wx=(WALL[0]+WALL[2])/2,wy=(WALL[1]+WALL[3])/2,a=ease(cl(t/T2)),u=cl((t-T2)/D.push);
  const pf=W<H*1.1?1:a,z=1+.12*a,fx=.5+(wx-.5)*pf,fy=.5+(wy-.5)*a*.6; // hochkant: Wand von Anfang an im Bild
  const sl=ease(cl((t-T1)/D.slide)),shake=t>T1&&t<T2?(1-sl)*4:0;c.save();if(shake)c.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);
  // eigenes „cover“ mit Zoom um den Fokuspunkt (ohne Begrenzung, damit die Kamera in die Öffnung fahren kann)
  const im=PAINT.img('or_kz'),s=Math.max(W/im.naturalWidth,H/im.naturalHeight)*z;let w=im.naturalWidth*s,h=im.naturalHeight*s;
  let x=Math.min(0,Math.max(W-w,W/2-fx*w)),y=Math.min(0,Math.max(H-h,H/2-fy*h));
  // hinein in die Öffnung: um den Aufzug herum vergrößern und ihn dabei zur Bildmitte ziehen (ohne Sprung)
  if(u>0){const e=ease(u),zp=1+e*2.6,ly=WALL[1]+(WALL[3]-WALL[1])*.55,px=x+wx*w,py=y+ly*h,qx=px+(W/2-px)*e,qy=py+(H/2-py)*e;w*=zp;h*=zp;x=qx-wx*w;y=qy-ly*h}
  const X=v=>x+v*w,Y=v=>y+v*h,ox=X(WALL[0]),oy=Y(WALL[1]),ow=X(WALL[2])-ox,oh=Y(WALL[3])-oy;
  c.drawImage(im,x,y,w,h);
  // dahinter: Geheimgang in der Öffnung
  if(sl>0){c.save();c.beginPath();c.rect(ox,oy,ow,oh);c.clip();const g=PAINT.img('or_gang'),gs=Math.max(ow/g.naturalWidth,oh/g.naturalHeight)*1.05,gw=g.naturalWidth*gs,gh=g.naturalHeight*gs;
   c.drawImage(g,ox+ow/2-LIFT[0]*gw,oy+oh*.55-LIFT[1]*gh,gw,gh);c.fillStyle=`rgba(0,0,0,${.55*(1-sl)})`;c.fillRect(ox,oy,ow,oh);
   // die Wand selbst gleitet nach rechts in die Mauer
   const dx=sl*ow*1.02;c.drawImage(im,WALL[0]*im.naturalWidth,WALL[1]*im.naturalHeight,(WALL[2]-WALL[0])*im.naturalWidth,(WALL[3]-WALL[1])*im.naturalHeight,ox+dx,oy,ow,oh);
   const sh=c.createLinearGradient(ox+dx-ow*.08,0,ox+dx,0);sh.addColorStop(0,'rgba(0,0,0,0)');sh.addColorStop(1,'rgba(0,0,0,.6)');c.fillStyle=sh;c.fillRect(ox+dx-ow*.08,oy,ow*.08,oh);
   c.globalCompositeOperation='lighter';glow(c,ox+Math.min(dx,ow)/2,oy+oh*.55,Math.max(ow,oh)*.7,'rgba(255,190,90,A)',.25*sl);c.restore();
   // Staub rieselt von der Kante
   if(t<T2&&dust.length<160)for(let k=0;k<3;k++)dust.push({x:ox+Math.random()*ow,y:oy,v:20+Math.random()*60,r:.8+Math.random()*1.6,l:1});
  }
  // Dreieck: wird heller, blitzt beim Öffnen
  const tx=X(TRI[0])+sl*ow*1.02,ty=Y(TRI[1]),pw=Math.min(1,t/T1),fl=Math.max(0,1-Math.abs(t-T1)*5);
  c.save();c.globalCompositeOperation='lighter';glow(c,tx,ty,ow*(.25+.25*pw),'rgba(255,205,90,A)',.25+.45*pw*(.7+.3*Math.sin(t*9))+.6*fl);if(fl>0)glow(c,tx,ty,ow*1.4,'rgba(255,235,180,A)',.5*fl);c.restore();
  c.fillStyle='rgba(210,200,190,.7)';for(let k=dust.length-1;k>=0;k--){const p=dust[k];p.y+=p.v/60;p.l-=1/90;if(p.l<=0){dust.splice(k,1);continue}c.globalAlpha=p.l;c.beginPath();c.arc(p.x,p.y,p.r,0,7);c.fill()}c.globalAlpha=1;
  // gegen Ende in den Gang überblenden
  if(u>.5){const k=cl((u-.5)/.5),g=PAINT.img('or_gang');c.globalAlpha=k;const r=PAINT.cover(c,'or_gang',W,H,LIFT[0],LIFT[1],1+.25*k);c.globalAlpha=1}
  c.restore()}
 // Fahrt mit dem goldenen Aufzug nach unten: Gang verblasst, Lichtbänder ziehen nach oben, goldenes Leuchten bei der Ankunft
 function ride(t){const v=cl((t-T3)/D.ride);
  // in die Kabine hinein: der goldene Aufzug füllt das Bild, wird dunkler, die Fahrt beginnt
  const e=ease(cl(v/.45));PAINT.cover(c,'or_gang',W,H,LIFT[0],LIFT[1],1.25+2.2*e);c.fillStyle=`rgba(8,5,2,${.7*e})`;c.fillRect(0,0,W,H);
  const sh=(1-Math.abs(v-.5)*2)*3;c.save();c.translate((Math.random()-.5)*sh,(Math.random()-.5)*sh);c.globalCompositeOperation='lighter';
  const cxm=W/2;glow(c,cxm,H/2,Math.max(W,H)*.55,'rgba(255,180,70,A)',.12+.1*Math.sin(v*20));
  const sp=H*2.4;for(let k=0;k<7;k++){const y=((k/7)*H*1.4-v*sp)%(H*1.4);const yy=y<-H*.2?y+H*1.4:y;const g=c.createLinearGradient(0,yy-10,0,yy+10);g.addColorStop(0,'rgba(255,210,120,0)');g.addColorStop(.5,'rgba(255,210,120,.5)');g.addColorStop(1,'rgba(255,210,120,0)');c.fillStyle=g;c.fillRect(0,yy-10,W,20)}
  c.globalCompositeOperation='lighter';if(v>.75)glow(c,cxm,H*.6,Math.max(W,H)*.9,'rgba(255,225,150,A)',(v-.75)/.25*.9);c.restore()}
 raf=requestAnimationFrame(frame)}
return{play,preload}})();
