/* 1.3 Bunkerwelt: Hauptansicht als Querschnitt (Bildebenen + Canvas-Bewegung + HTML-Schilder).
   Koordinaten im Bildraum 1024 x 1536. Räume sind modular in RAEUME eingetragen. */
(function(){
const W=1024,H=1536,$=id=>document.getElementById(id);
const RED=matchMedia('(prefers-reduced-motion: reduce)');
// Räume: id, Rechteck [x,y,w,h], Schild [x,y], Ebene (Boden der Kabine)
const RAEUME=[
 {id:'mKz',name:'Kommandozentrale',r:[28,398,424,254],p:[255,636],lv:618},
 {id:'mWs',name:'Werkstatt',r:[572,398,428,254],p:[782,636],lv:618},
 {id:'mEnd',name:'Endzeit',r:[28,730,424,256],p:[255,956],lv:938},
 {id:'mAu',name:'Das Auge',r:[572,730,428,256],p:[782,956],lv:938},
 {id:'mSp',name:'Erwachen',r:[28,994,424,272],p:[255,1240],lv:1218},
 {id:'mZu',name:'',r:[572,994,428,272],p:null,lv:1218,zu:true}];
const SHAFT={x:511,w:94,top:380};
let fxw='snow',root,cv,cx,cab,raf=0,t0=0,cabY=618,anim=null,vis=true,parts=[];

function html(){return `<div class="welt" id="welt"><div class="wcam" id="wcam">
 <img class="wbg" src="img/bunker.webp" alt="Dein Bunker im Querschnitt" width="${W}" height="${H}" decoding="async">
 <img class="wcab" id="wcab" src="img/kabine.webp" alt="" aria-hidden="true">
 <canvas class="wfx" id="wfx" aria-hidden="true"></canvas>
 <div class="wband" aria-hidden="true">SPIELMODI</div>
 ${RAEUME.map(R=>`<button class="wroom${R.zu?' zu':''}" id="${R.id}" style="${box(R.r)}" aria-label="${R.zu?'Verschlossener Bereich, bald ein neuer Spielmodus':R.name}"></button>${R.p?`<div class="wplate" style="left:${R.p[0]/W*100}%;top:${R.p[1]/H*100}%"><b>${R.name}</b><small id="${R.id}St"></small></div>`:''}`).join('')}
 <button class="wtri" id="mOr" style="left:${412/W*100}%;top:${505/H*100}%" aria-label="Ein goldenes Dreieck in der Wand"></button>
</div><div class="wfade" id="wfade" aria-hidden="true"></div></div>`}
function box(r){return `left:${r[0]/W*100}%;top:${r[1]/H*100}%;width:${r[2]/W*100}%;height:${r[3]/H*100}%`}

function mount(el){el.innerHTML=html();root=$('welt');cv=$('wfx');cx=cv.getContext('2d');cab=$('wcab');
 for(let i=0;i<70;i++)parts.push({x:Math.random()*W,y:Math.random()*400,v:12+Math.random()*22,s:.8+Math.random()*1.8,p:Math.random()*6});
 new ResizeObserver(size).observe(root);size();place();
 if('IntersectionObserver'in window)new IntersectionObserver(e=>{vis=e[0].isIntersecting;if(vis)loop()}).observe(root);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)loop()});loop()}
function size(){const w=root.clientWidth;if(!w)return;const d=Math.min(1.25,devicePixelRatio||1);cv.width=Math.round(w*d);cv.height=Math.round(w*H/W*d)}
function place(){const w=SHAFT.w,h=w*332/200;cab.style.cssText=`left:${(SHAFT.x-w/2)/W*100}%;width:${w/W*100}%;top:${(cabY-h)/H*100}%`}

// Bewegung
function glow(x,y,r,c,a){const g=cx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,c.replace('A',a));g.addColorStop(1,c.replace('A',0));cx.fillStyle=g;cx.fillRect(x-r,y-r,2*r,2*r)}
function frame(t){const s=cv.width/W,T=t/1000;cx.setTransform(1,0,0,1,0,0);cx.clearRect(0,0,cv.width,cv.height);cx.setTransform(s,0,0,s,0,0);
 cx.globalCompositeOperation='lighter';
 glow(285,148,70,'rgba(255,170,70,A)',.18+.06*Math.sin(T*.7));                       // Sonne
 if((T%2.2)<.35)glow(593,74,16,'rgba(255,40,40,A)',.95);                               // Antenne
 glow(708,104,40,'rgba(200,230,255,A)',.10+.08*Math.max(0,Math.sin(T*1.6)));          // Radarkuppel
 const sw=(T*.9)%(Math.PI*2);cx.strokeStyle='rgba(160,220,255,.35)';cx.lineWidth=2;cx.beginPath();cx.arc(708,104,26,sw,sw+.7);cx.stroke();
 [[470,190],[560,190],[935,225],[105,225],[320,235]].forEach((p,i)=>glow(p[0],p[1],22,'rgba(255,190,90,A)',.12+.1*Math.sin(T*2+i*1.7)));
 // Weltkugel: wandernde Längengrade
 const gx=257,gy=830,gr=76;cx.save();cx.beginPath();cx.arc(gx,gy,gr,0,7);cx.clip();cx.strokeStyle='rgba(255,200,90,.38)';cx.lineWidth=1.4;
 for(let k=0;k<8;k++){const ph=((T*.25+k/8)%1)*Math.PI;const rx=Math.abs(Math.cos(ph))*gr;cx.beginPath();cx.ellipse(gx,gy,Math.max(1,rx),gr,0,0,7);cx.stroke()}
 cx.restore();glow(gx,gy,120,'rgba(255,150,40,A)',.16+.07*Math.sin(T*1.3));
 // Auge
 glow(750,797,95,'rgba(255,30,40,A)',.14+.1*Math.max(0,Math.sin(T*1.1)));glow(750,940,140,'rgba(255,30,40,A)',.06);
 // Lotus und Spiegelung
 const lp=.5+.5*Math.sin(T*.9);glow(262,1075,110,'rgba(170,110,255,A)',.14+.12*lp);glow(262,1190,90,'rgba(120,180,255,A)',.08+.08*lp);
 cx.strokeStyle=`rgba(200,170,255,${.25+.2*lp})`;cx.lineWidth=1.6;cx.beginPath();cx.ellipse(262,1090,95,18,Math.sin(T*.4)*.08,0,7);cx.stroke();
 for(let k=0;k<4;k++){const y=1178+k*9,o=Math.sin(T*1.6+k)*14;cx.strokeStyle=`rgba(170,200,255,${.12+.06*Math.sin(T*2+k)})`;cx.beginPath();cx.moveTo(200+o,y);cx.lineTo(325+o,y);cx.stroke()}
 // Werkstatt: Bildschirm, Funken
 glow(755,522,60,'rgba(70,170,255,A)',.1+.08*(Math.random()<.04?1:Math.sin(T*3)*.5+.5));
 if((T%3.1)<.5)for(let k=0;k<6;k++){const a=k*1.1+T*9,d=((T*60+k*7)%26);cx.fillStyle='rgba(255,210,120,.9)';cx.fillRect(905+Math.cos(a)*d,575+Math.sin(a)*d*.6+d*.4,2,2)}
 // Verschlossenes Tor: Warnlichter
 const on=Math.floor(T*1.2)%2;glow(630,1120,26,'rgba(255,150,40,A)',on?.5:.12);glow(932,1120,26,'rgba(255,150,40,A)',on?.12:.5);
 // Aufzug: vorbeiziehende Lichter
 for(let k=0;k<3;k++){const y=SHAFT.top+((T*140+k*380)%1150);glow(SHAFT.x,y,30,'rgba(255,210,120,A)',.22)}
 if(root.classList.contains('lichter'))for(let k=0;k<26;k++){const u=k/25;glow(140+u*740,282-Math.sin(u*Math.PI)*14,9,`hsla(${(k*47)%360},100%,65%,A)`,.6+.35*Math.sin(T*3+k))}
 // Goldenes Dreieck
 glow(412,505,22,'rgba(255,200,80,A)',.25+.2*Math.max(0,Math.sin(T*.8)));
 cx.globalCompositeOperation='source-over';
 // Schnee
 cx.fillStyle={snow:'rgba(255,255,255,.85)',ash:'rgba(255,150,90,.75)',dust:'rgba(235,195,130,.6)',spore:'rgba(150,255,90,.7)'}[fxw]||'rgba(0,0,0,0)';if(fxw)parts.forEach(p=>{const y=(p.y+T*p.v)%400,x=p.x+Math.sin(T*.6+p.p)*10;cx.globalAlpha=.35+.4*(1-y/400);cx.beginPath();cx.arc(x,y,p.s,0,7);cx.fill()});cx.globalAlpha=1;
 // Nebel unten
 for(let k=0;k<3;k++){const x=((T*14+k*420)%1400)-200;const g=cx.createRadialGradient(x,1460-k*25,0,x,1460-k*25,260);g.addColorStop(0,'rgba(170,180,200,.16)');g.addColorStop(1,'rgba(170,180,200,0)');cx.fillStyle=g;cx.fillRect(x-260,1180,520,356)}
}
function loop(){if(raf||!root)return;const step=t=>{raf=0;if(!vis||document.hidden||!root.offsetParent)return;if(anim)anim(t);frame(RED.matches?0:t);raf=requestAnimationFrame(step)};raf=requestAnimationFrame(step)}

// Fahrt und Kamera: Kabine fährt zur Etage, die Kamera fliegt in den Raum (Raum füllt den Bildschirm), kurze Abblende.
// Zurück: Kamera startet im Raum und zoomt wieder heraus. Jeder Tipp währenddessen springt sofort ans Ende.
const ease=x=>x<.5?2*x*x:1-Math.pow(-2*x+2,2)/2;
let skip=null,last=null,gen=0;
function camFor(R){const rb=root.getBoundingClientRect(),k=rb.width/W,[x,y,w,h]=R.r,vw=innerWidth,vh=innerHeight,
 s=Math.min(2.8,Math.min(vw/(w*k),vh*.78/(h*k))*.98),cx=(x+w/2)*k,cy=(y+h/2)*k;
 return`translate(${(vw/2-rb.left-s*cx).toFixed(1)}px,${(vh/2-rb.top-s*cy).toFixed(1)}px) scale(${s.toFixed(3)})`}
function enter(id,done){const R=RAEUME.find(r=>r.id===id);if(skip)skip();if(!R||RED.matches||!root||!root.offsetParent){last=null;done();return}
 const cam=$('wcam'),fd=$('wfade'),y0=cabY,y1=R.lv,dur=Math.min(650,180+Math.abs(y1-y0)*.75),zd=520;let start=0,fin=false,zoom=false;
 root.classList.add('busy');$(id).classList.add('sel');last=R;
 const g=++gen,end=()=>{if(fin)return;fin=true;anim=null;skip=null;cabY=y1;place();done();setTimeout(()=>{if(gen===g)reset()},80)};
 skip=end;anim=t=>{if(!start)start=t;const k=Math.min(1,(t-start)/dur);cabY=y0+(y1-y0)*ease(k);place();
  if(k>=.55&&!zoom){zoom=true;cam.style.transformOrigin='0 0';cam.style.transition=`transform ${zd}ms cubic-bezier(.5,0,.2,1)`;cam.style.transform=camFor(R);
   fd.style.transition=`opacity ${zd*.45|0}ms ease-in ${zd*.55|0}ms`;fd.style.opacity='1';setTimeout(end,zd+30)}};
 loop()}
function reset(){const cam=$('wcam'),fd=$('wfade');if(!cam)return;cam.style.transition='none';cam.style.transform='';fd.style.transition='none';fd.style.opacity='0';root.classList.remove('busy');root.querySelectorAll('.sel').forEach(e=>e.classList.remove('sel'))}
function back(){const R=last;last=null;if(!R||RED.matches||!root||!root.offsetParent)return;const cam=$('wcam'),fd=$('wfade');if(skip)skip();
 cam.style.transition='none';cam.style.transformOrigin='0 0';cam.style.transform=camFor(R);fd.style.transition='none';fd.style.opacity='.85';root.classList.add('busy');void cam.offsetWidth;
 let fin=false;const g=++gen,end=()=>{if(fin)return;fin=true;skip=null;if(gen===g)reset()};skip=end;
 requestAnimationFrame(()=>{if(fin||gen!==g)return;cam.style.transition='transform 560ms cubic-bezier(.3,0,.2,1)';cam.style.transform='';fd.style.transition='opacity 420ms ease-out';fd.style.opacity='0';setTimeout(end,600)})}
document.addEventListener('pointerdown',()=>{if(skip)skip()},true);


// Endzeit-Raum (Innenansicht): gemalter Raum, Erde dreht sich, Monitore flackern
function endRoom(cv){if(cv.__on)return;cv.__on=1;const c=cv.getContext('2d');let vis=true,raf=0;
 new ResizeObserver(()=>{const r=cv.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);cv.width=r.width*d;cv.height=r.height*d}).observe(cv);
 if('IntersectionObserver'in window)new IntersectionObserver(e=>{vis=e[0].isIntersecting;go()}).observe(cv);
 const go=()=>{if(!raf&&vis)raf=requestAnimationFrame(f)};
 function f(now){raf=0;if(!vis||document.hidden||!cv.offsetParent)return;const W=cv.width,H=cv.height,T=RED.matches?0:now/1000;c.setTransform(1,0,0,1,0,0);
  const r=window.PAINT&&PAINT.cover(c,'end_bg',W,H,.5,.4);if(!r){raf=requestAnimationFrame(f);return}
  const X=v=>r.x+v*r.w,Y=v=>r.y+v*r.h,gx=X(.5),gy=Y(.36),gr=r.h*.235;c.globalCompositeOperation='lighter';
  c.save();c.beginPath();c.arc(gx,gy,gr,0,7);c.clip();c.strokeStyle='rgba(255,210,110,.32)';c.lineWidth=Math.max(1,gr*.012);
  for(let k=0;k<10;k++){const ph=((T*.18+k/10)%1)*Math.PI,rx=Math.abs(Math.cos(ph))*gr;c.beginPath();c.ellipse(gx,gy,Math.max(1,rx),gr,0,0,7);c.stroke()}c.restore();
  let g=c.createRadialGradient(gx,gy,gr*.6,gx,gy,gr*1.5);g.addColorStop(0,`rgba(255,150,40,${.12+.06*Math.sin(T*1.3)})`);g.addColorStop(1,'rgba(255,150,40,0)');c.fillStyle=g;c.fillRect(0,0,W,H);
  g=c.createRadialGradient(gx,Y(.6),0,gx,Y(.6),r.h*.25);g.addColorStop(0,`rgba(255,220,150,${.18+.1*Math.sin(T*2.2)})`);g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(0,0,W,H);
  [[.16,.27],[.84,.27],[.08,.42],[.92,.42]].forEach((p,i)=>{const a=Math.random()<.03?.25:.06+.04*Math.sin(T*3+i*2);c.fillStyle=`rgba(255,170,60,${a})`;c.fillRect(X(p[0]-.07),Y(p[1]-.06),r.w*.14,r.h*.12)});
  for(let k=0;k<3;k++){const a=T*.6+k*2.1;c.strokeStyle=`rgba(255,200,100,${.15})`;c.lineWidth=Math.max(1,gr*.01);c.beginPath();c.ellipse(gx,gy,gr*1.25,gr*.22,Math.sin(a)*.15,0,7);c.stroke()}
  c.globalCompositeOperation='source-over';raf=requestAnimationFrame(f)}
 go();document.addEventListener('visibilitychange',go);cv.__go=go}
const WB={wald:'bunker',stadt:'w_stadt',wueste:'w_wueste',eis:'w_eis',gift:'w_gift',mond:'w_mond'};
function world(k){fxw={wald:'snow',eis:'snow',stadt:'ash',wueste:'dust',gift:'spore',mond:null}[k||'wald'];if(fxw===undefined)fxw='snow';const i=root&&root.querySelector('.wbg'),s='img/'+(WB[k]||'bunker')+'.webp';if(i&&!i.src.endsWith(s))i.src=s}
const DK={flagge:['d_flagge',356,150,120],satellit:['d_satellit',160,175,95],statue:['d_statue',400,300,88],crew:['d_crew',640,330,70],hund:['d_hund',300,334,58]};
function deko(d){if(!root)return;const cam=$('wcam');cam.querySelectorAll('.wdk').forEach(e=>e.remove());for(const k in DK){if(!d||!d[k])continue;const[n,x,y,h]=DK[k],im=document.createElement('img');im.className='wdk';im.src='img/'+n+'.webp';im.alt='';im.style.cssText=`position:absolute;left:${x/W*100}%;top:${y/H*100}%;height:${h/H*100}%;transform:translate(-50%,-50%);pointer-events:none`;cam.insertBefore(im,cv)}
 root.classList.toggle('lichter',!!(d&&d.lichter))}
window.WELT={mount,enter,back,reset,RAEUME,endRoom,world,deko};
if($('weltBox'))mount($('weltBox'));
})();
