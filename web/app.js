{
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const T=window.DK_TIERS,TY=window.DK_TYPES,CARDS=window.DK_CARDS,byId=Object.fromEntries(CARDS.map(c=>[c.id,c])),SFX=window.SFX,BK=window.BUNKER;
const N=12,COLS=['#c77dff','#5fe0ff','#7bd88f','#f78fb3','#82aaff','#ffcb6b'],RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const TL=[['Jetzt','läuft schon'],['2030','in ~5 Jahren'],['2050','in ~25 Jahren'],['2100','bis 2100'],['1000 J.','Jahrhunderte'],['∞','Jahrtausende+'],['Nie','passiert nie']];
const TLC=['#ff2b2b','#ff7a1a','#ffc21a','#e0d040','#b44dff','#3fa9ff','#8a8f98'];
const DOOM=[.06,.045,.03,.025,.01,0];/* Stimmung je Stufe, passend zum Grundschaden */
const zStop=z=>[0,1,1,2,3,3,4,5,5,6][Math.max(1,Math.min(10,z))-1];
const foto=ty=>`<img src="img/${ty&&TY[ty]?'k_'+ty:'akte_unbekannt'}.webp" alt="" draggable="false">`,tyOf=i=>i===G.i?G.curTy:(G.res.find(r=>r.i===i)||{}).ty;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const RANKS=[[0,'Panikmacher'],[1500,'Prepper'],[5000,'Bunkerbauer'],[12000,'Analyst'],[25000,'Stratege'],[50000,'Orakel']];
const BADGES=[['myth','Mythenjäger','Alle Mythen einer Runde als Quatsch entlarvt'],['prophet','Prophet','5 Stufen in Folge exakt'],['zeit','Zeitlord','5 Zeitpunkte einer Runde exakt'],['surv','Überlebender','Runde mit über 50 % Kern überstanden'],['iron','Eiserner Bunker','Runde ganz ohne Kernschaden'],['kass','Kassandra','Als Schwarzseher eingestuft'],['orakel','Orakel von Delphi','Über 1.000 Punkte in einer Runde'],['king','Bunkerkönig','Alle vier Räume auf Level 5'],['phoenix','Phönix','Nach einem Zusammenbruch wieder aufgebaut'],['funk','Funker','Im Mehrspieler-Funk diskutiert']];
let nr=null;
const saveP=()=>{};/* Spielstand liegt auf dem Server */
/* ---------- Bunker-Modell: 4 Räume, Gadgets, Energie, Lager, HP ---------- */
const ROOMS={gen:{n:'Generatorraum',c:[80,195,455,1040],d:'Erzeugt Energie für alle Gadgets. Jede Stufe stellt einen weiteren Generator auf und steigert die Effizienz.'},
 cmd:{n:'Kommandozentrale',c:[104,260,585,1300],d:'Steuert den Bunker. Jede Stufe bringt neue Gadget-Plätze, Bildschirme und Funktionen.'},
 lager:{n:'Vorratslager',c:[70,156,390,910],d:'Bestimmt, wie viele Vorräte du lagern kannst. Was nicht hineinpasst, verdirbt.'},
 werk:{n:'Werkstatt',c:[90,234,520,1170],d:'Baut und verbessert Gadgets und macht Reparaturen schneller.'}};
const RIDS=['gen','cmd','lager','werk'],CAPS=[1500,3000,6000,12000,25000];
const CMDF=[[2,'Bedrohungsanalyse','Zeigt beim Aufdecken genau, wie stark dein Bunker gegen die Akte geschützt war.'],[3,'Raumüberwachung','Live-Zustand aller Räume in der Kommandozentrale.'],[4,'Notfallprotokoll','−15 % Schaden, solange der Bunker kritisch ist.'],[5,'Strategiezentrale','+10 % Vorräte aus jeder Runde.']];
const GADS=[
 {id:'sensor',n:'Überwachungssensoren',ty:['ki','cyber'],pr:[195,455,910],use:3,d:'Sensormasten am Zaun erkennen KI- und Cyberangriffe früh.'},
 {id:'funk',n:'Kommunikationssystem',ty:['mythos','sozial'],pr:[156,390,780],use:2,d:'Funkmast mit verlässlichen Nachrichten gegen Panik und Chaos.'},
 {id:'abc',n:'ABC-Filteranlage',ty:['bio','atom'],pr:[234,520,1040],use:3,d:'Filtertürme auf dem Dach gegen Viren, Gift und Strahlenstaub.'},
 {id:'wasser',n:'Wasserwerk',ty:['klima','bio'],pr:[195,455,910],use:3,d:'Wasserturm mit Aufbereitung gegen Dürre und Seuchen.'},
 {id:'blei',n:'Strahlungspanzerung',ty:['atom','kosmos'],pr:[286,624,1170],use:1,d:'Bleiplatten an der Außenwand. Gibt zusätzlich +15 HP je Stufe.'},
 {id:'faraday',n:'Faraday-Käfig',ty:['cyber','kosmos'],pr:[260,585,1105],use:2,d:'Kupfernetz um die Kommandozentrale gegen EMP und Sonnensturm.'},
 {id:'akku',n:'Energiespeicher',pr:[130,325,650],use:0,d:'Batteriebänke am Generator. +8 Energie je Stufe.'},
 {id:'notstrom',n:'Notstromaggregat',pr:[156,390,780],use:0,d:'Bei Strommangel laufen Gadgets trotzdem mit mindestens 50/60/70 %.'},
 {id:'repbot',n:'Reparaturbot',pr:[325,780,1560],use:4,need:['werk',2],d:'Fährt durch den Bunker und heilt nach jeder Akte 6 HP je Stufe.'},
 {id:'schild',n:'Schild-Generator',pr:[520,1170,2340],use:6,need:['cmd',2],d:'Energiekuppel: −8 % Schaden je Stufe gegen alles, auch im Mehrspieler.'},
 {id:'tesla',n:'Tesla-Turm',pr:[455,1040,2080],use:5,need:['werk',3],d:'Automatische Abwehr: 8 % Chance je Stufe, einen Treffer komplett abzufangen.'}];
const gById=Object.fromEntries(GADS.map(g=>[g.id,g])),TYN=window.DK_TYPES;
/* ---------- Gegenstände: Zustand 0–100 vom Server, 4 Stufen. Besitz geht nie verloren. ---------- */
const IREP={sensor:6,funk:5,abc:7,wasser:6,blei:8,faraday:8,akku:4,notstrom:5,repbot:10,schild:14,tesla:12,lichter:3,flagge:2};
const ITEMS=Object.assign(Object.fromEntries(GADS.map(g=>[g.id,{n:g.n,kind:'gad'}])),{lichter:{n:'Lichterkette',kind:'deko'},flagge:{n:'Flagge',kind:'deko'}});
const iSt=h=>h<=0?3:h<40?2:h<80?1:0,ISTN=['Intakt','Beschädigt','Stark beschädigt','Zerstört'],ISTC=['#5fe08a','#ffd23f','#ff8a2a','#ff3b3b'];
const ihpOf=(bk,id)=>Math.max(0,Math.min(100,+((((bk||{}).ihp)||{})[id]??100)));
const ihp=id=>ihpOf(P.bk,id),ifac=id=>[1,.6,.3,0][iSt(ihp(id))],ge=id=>gl(id)*ifac(id);
const ownedItems=()=>Object.keys(ITEMS).filter(id=>ITEMS[id].kind==='gad'?gl(id)>0:(P.own||[]).includes('d_'+id));
const istBadge=id=>{const k=iSt(ihp(id));return k?`<span class="istb" style="background:${ISTC[k]}22;color:${ISTC[k]}">${ISTN[k]}</span>`:''};
const itemsTxt=items=>(items||[]).map(it=>`<span style="color:${ISTC[it.st]}">${esc((ITEMS[it.id]||{n:it.id}).n)} ${it.st===3?'zerstört':'−'+it.d+' %'}</span>`).join('');
let P={pts:0,vor:0,badges:[],games:0,falls:0,own:[],eq:{},bk:{lv:{gen:1,cmd:1,lager:1,werk:1},rhp:{},hp:150,gad:{}},activeRooms:[]};let tOff=0;
const nowS=()=>Date.now()+tOff;
function setState(s){if(!s||!s.bk)return;const old=P.badges||[];tOff=(+s.now||Date.now())-Date.now();P=Object.assign({},s);ensureEq();applyEq();
 if(P.id&&old.length+1>0&&window.__stateLoaded)(P.badges||[]).filter(b=>!old.includes(b)).forEach(id=>{const b=BADGES.find(x=>x[0]===id);if(b)toast('Abzeichen: '+b[1],'#ffd23f')});window.__stateLoaded=true;topbar()}
async function api(fn,a,o={}){try{const r=await NET.rpc(fn,a);netOk();return r}catch(e){if(/Verbindung/.test(e.message))netBad();if(!o.quiet)toast(e.message,'#ff3b3b');if(/abgelaufen/.test(e.message))setTimeout(()=>authScreen(),600);throw e}}
function netBad(){$('netBan').classList.remove('hide')}function netOk(){$('netBan').classList.add('hide')}
async function refreshMe(){const s=await api('api_me',{},{quiet:true});setState(s);return s}
const rl=id=>Math.max(1,Math.min(5,+P.bk.lv[id]||1)),rmax=id=>40*rl(id),rfr=id=>Math.max(0,Math.min(1,(P.bk.rhp[id]??rmax(id))/rmax(id))),gl=id=>Math.max(0,Math.min(3,+P.bk.gad[id]||0));
const lvSum=()=>RIDS.reduce((a,id)=>a+rl(id),0),bkLv=()=>lvSum()-3;
const maxHP=()=>150+40*(lvSum()-4)+gl('blei')*15;
const hpNow=()=>Math.max(0,Math.min(maxHP(),P.bk.hp)),hpf=()=>hpNow()/maxHP();
const ePro=()=>{const l=rl('gen'),f=rfr('gen');return Math.round(l*10*(1+.1*(l-1))*(f>0?.35+.65*f:0))+ge('akku')*8},eUse=()=>GADS.reduce((a,g)=>a+ge(g.id)*g.use,0);
const eff=()=>{const u=eUse();let e=u?Math.min(1,ePro()/u):1;if(ge('notstrom'))e=Math.max(e,.4+.1*ge('notstrom'));if(rfr('cmd')<=0)e*=.6;return e};
const cap=()=>Math.round(CAPS[rl('lager')-1]*(rfr('lager')>0?1:.5)),slots=()=>1+2*rl('cmd'),usedSlots=()=>GADS.filter(g=>gl(g.id)).length,gMax=()=>Math.min(3,rl('werk'));
const repSecs=miss=>Math.min(12,Math.max(3,Math.round((3+miss*.04)*(1-.12*(rl('werk')-1))*(rfr('werk')>0?1:1.5)))),repCost=miss=>Math.ceil(miss*9/10),roomRepCost=miss=>Math.ceil(miss*3/4);
const protFor=ty=>{const e=eff();let p=0;GADS.forEach(g=>{if(g.ty&&g.ty.includes(ty))p+=ge(g.id)*.14*e});return Math.min(.75,p)},shieldF=()=>ge('schild')*.08*eff();
const stateOf=h=>h<=0?['Zerstört','#ff2b2b']:h<.25?['Kritischer Zustand','#ff3b3b']:h<.5?['Schwere Beschädigungen','#ff8a2a']:h<.75?['Leichte Beschädigungen','#ffd23f']:['Bunker intakt','#5fe08a'];
function deko(){return{lichter:!!P.eq.tog.lichter,flagge:!!P.eq.tog.flagge,hund:!!P.eq.tog.hund,crew:!!P.eq.tog.crew,satellit:!!P.eq.tog.satellit,statue:!!P.eq.tog.statue}}
function isoSt(o={}){return{lv:{...P.bk.lv},hpf:o.hpf??hpf(),gad:{...P.bk.gad},world:P.eq.sky||'wald',deko:deko(),rfr:Object.fromEntries(RIDS.map(id=>[id,rfr(id)])),ihp:{...(P.bk.ihp||{})},dead:!!o.dead}}
let repBusy=false;function checkRep(){const j=P.bk&&P.bk.rep;if(!j){if(window.__bkIso)__bkIso.setRep(null);return}const left=j.end-nowS();
 if(left>0){if(window.__bkIso)__bkIso.setRep({id:j.id,p:1-left/(j.dur*1000),left:fmtT(Math.ceil(left/1000))});return}
 if(repBusy)return;repBusy=true;refreshMe().then(()=>{SFX.coin();toast((j.id==='bunker'?'Bunker':ROOMS[j.id].n)+' repariert','#5fe08a');
  if(window.__bkIso){__bkIso.setRep(null);__bkIso.set(isoSt());__bkIso.heal(j.id==='bunker'?null:j.id);__bkIso.text('REPARIERT','#5fe08a',j.id==='bunker'?null:j.id)}if(!$('sBunker').classList.contains('hide'))bkPanel()}).catch(()=>{}).finally(()=>{repBusy=false})}
const fmtT=s=>s>=60?Math.floor(s/60)+':'+String(s%60).padStart(2,'0'):s+' s';
let irepBusy=false;function checkIrep(){const j=P.bk&&P.bk.irep;if(!j||irepBusy)return;if(j.end-nowS()>0){if(!$('sBunker').classList.contains('hide')&&bkTab==='out'){const el=document.getElementById('irepLeft');if(el)el.textContent=fmtT(Math.ceil((j.end-nowS())/1000))}return}
 irepBusy=true;refreshMe().then(()=>{SFX.coin();toast('Repariert: '+(j.ids||[]).map(i=>(ITEMS[i]||{n:i}).n).join(', '),'#5fe08a');if(window.__bkIso){__bkIso.set(isoSt());__bkIso.heal();__bkIso.text('REPARIERT','#5fe08a')}if(!$('sBunker').classList.contains('hide'))bkPanel()}).catch(()=>{}).finally(()=>{irepBusy=false})}
setInterval(()=>{checkRep();checkIrep()},1000);

const rankOf=p=>{let k=0;RANKS.forEach((r,i)=>{if(p>=r[0])k=i});return k};
function toast(t,c){const n=document.querySelectorAll('.toast').length;const d=document.createElement('div');d.className='toast';d.style.bottom=(20+n*58)+'px';if(c)d.style.borderColor=c;d.textContent=t;document.body.appendChild(d);setTimeout(()=>d.remove(),2800)}
function badge(id){return false}/* Abzeichen vergibt der Server */
/* ---------- Atmosphäre ---------- */
let D=.3;const fx=$('fx'),cx=fx.getContext('2d');let parts=[];
/* Lage: ein beschädigter Bunker und schlechte Weltwerte machen Bild und Klang bedrohlicher (1.2) */
function lage(){let x=0;try{const f=hpf();if(Number.isFinite(f))x=Math.max(0,(1-f)*.85)}catch(e){}try{const w=G&&G.world;if(w)x+=['v','s','r'].filter(k=>w[k]===0).length*.12}catch(e){}return Number.isFinite(x)?x:0}
function setDoom(d){D=Math.max(0,Math.min(1,Math.max(d,lage())));document.documentElement.style.setProperty('--d',D.toFixed(3));$('siren').style.opacity=Math.max(0,(D-.55)*1.6).toFixed(2);SFX.ambient(D)}
function resize(){fx.width=innerWidth*devicePixelRatio;fx.height=innerHeight*devicePixelRatio}addEventListener('resize',resize);resize();
const PST={glut:{up:1,cols:['#ffb347','#ff5a2a'],ash:.35},asche:{up:0,cols:['#8a7a70','#b0a49a'],ash:1,n:1.6,r:1.5},schnee:{up:0,cols:['#e8f0ff','#ffffff'],ash:0,n:1.4,r:1.4,v:.5},radio:{up:1,cols:['#7dff3a','#c8ff7a'],ash:0,glow:1,v:.5},funken:{up:1,cols:['#5fd0ff','#d0f4ff'],ash:0,spark:1,v:2.2},matrix:{up:0,cols:['#3aff6a','#a8ffb8'],ash:0,code:1,n:.45,v:1.4},gluehw:{up:1,cols:['#d8ff6a','#ffe98a'],ash:0,glow:1,n:.5,v:.25,r:1.3},gold:{up:0,cols:['#ffd24a','#fff0a8'],ash:0,glow:1,spark:1,n:1.2,v:.7}};
function tick(){const W=fx.width,H=fx.height,ps=PST[P.eq&&P.eq.part]||PST.glut,dpr=devicePixelRatio,want=Math.round((25+D*170)*(ps.n||1));
 while(parts.length<want)parts.push({x:Math.random()*W,y:ps.up?H+Math.random()*H*.3:-Math.random()*H,v:(.3+Math.random()*1.2)*(ps.v||1),r:(.6+Math.random()*2.2)*dpr*(ps.r||1),a:Math.random()*6.28,ash:Math.random()<ps.ash,ch:String.fromCharCode(0x30A0+Math.random()*96|0)});
 if(parts.length>want)parts.length=want;cx.clearRect(0,0,W,H);if(ps.code){cx.font=`${12*dpr}px monospace`}
 for(const p of parts){const sp=p.v*(1+D*2.2)*dpr;p.a+=.02;if(ps.up){p.y-=sp;if(p.y<-10){p.y=H+10;p.x=Math.random()*W}}else{p.y+=sp*.8;if(p.y>H+10){p.y=-10;p.x=Math.random()*W}}p.x+=Math.sin(p.a)*(ps.spark?2.4:.6)*dpr;
  cx.globalAlpha=p.ash?.4:.55+Math.sin(p.a*3)*.3;cx.fillStyle=p.ash?ps.cols[0]:(D>.6?ps.cols[1]:ps.cols[0]);
  if(ps.code){if(Math.random()<.03)p.ch=String.fromCharCode(0x30A0+Math.random()*96|0);cx.fillText(p.ch,p.x,p.y)}
  else if(ps.spark){cx.strokeStyle=cx.fillStyle;cx.lineWidth=dpr;cx.beginPath();cx.moveTo(p.x,p.y);cx.lineTo(p.x+Math.sin(p.a*7)*6*dpr,p.y+8*dpr);cx.stroke()}
  else{if(ps.glow){cx.globalAlpha*=.35;cx.beginPath();cx.arc(p.x,p.y,p.r*3,0,6.283);cx.fill();cx.globalAlpha/=.35}cx.beginPath();cx.arc(p.x,p.y,p.r,0,6.283);cx.fill()}}cx.globalAlpha=1;if(!RM)requestAnimationFrame(tick)}
tick();
const NEWS=['FUNKKONTAKT ZU SEKTOR 7 ABGEBROCHEN','STRAHLUNGSWERTE STEIGEN','NOTSTROM AKTIV','LUFTFILTER AUF MAXIMUM','UNBEKANNTES SIGNAL AUS DEM ORBIT','PLÜNDERUNGEN IM STADTZENTRUM','SATELLITENNETZ INSTABIL','TRINKWASSER RATIONIERT','LETZTE FUNKMELDUNG: HALTET DURCH','SEISMISCHE AKTIVITÄT ERHÖHT','KI-SYSTEME REAGIEREN NICHT','ASCHEREGEN ERWARTET','BUNKERTÜREN VERRIEGELT'];
function ticker(){const c=G.deck&&G.deck.length?G.deck.map(i=>'AKTE: '+byId[i].t.toUpperCase()):[];const l=shuffle(NEWS.concat(c)).slice(0,10).join('   +++   ');$('tick').textContent=('+++   '+l+'   +++   ').repeat(2)}
setInterval(()=>{if(document.hidden||RM)return;const t=P.eq&&P.eq.tog||{};
 if(t.blitz&&Math.random()<.22){flash(.25+Math.random()*.25);setTimeout(()=>flash(.15),120);if(SFX.ready&&Math.random()<.6)setTimeout(()=>SFX.rumble(1.2),300+Math.random()*700)}
 if(t.glitch&&Math.random()<.18){document.body.classList.add('glitching');setTimeout(()=>document.body.classList.remove('glitching'),260)}
 if(t.beben&&D>.45&&Math.random()<.12)shake()},2500);
let lastBoom=0;setInterval(()=>{if(document.hidden||!SFX.ready||D<.35)return;const n=Date.now();if(n-lastBoom<7000||Math.random()>.35+D*.3)return;lastBoom=n;SFX.boom(.12+D*.22);if(D>.5&&Math.random()<.5){flash(.08+D*.1);document.getElementById('bg').animate([{transform:'translate(0,0)'},{transform:'translate(3px,-2px)'},{transform:'translate(-2px,2px)'},{transform:'none'}],{duration:400})}if(Math.random()<.3)SFX.static(.5)},3000);
document.addEventListener('click',()=>{if(SFX.ready)SFX.ambient(D)},{passive:true});
function flash(a){const f=$('flash');f.style.transition='none';f.style.opacity=a;requestAnimationFrame(()=>{f.style.transition='opacity .8s';f.style.opacity=0})}
function shake(){if(RM)return;document.body.classList.add('shake');setTimeout(()=>document.body.classList.remove('shake'),1000)}
$('snd').onclick=()=>{SFX.init();const on=SFX.toggle();$('snd').classList.toggle('off',!on);$('snd').setAttribute('aria-label',on?'Ton aus':'Ton an')};$('snd').classList.toggle('off',!SFX.on);
/* ---------- Intro ---------- */
const name=()=>P.name||'Überlebender';
let introDone=false;
// 1.3: Einschlag-Szene gemalt. Je Art ein Bild davor und eins danach (img/ein_<art>1_bg, …2_bg), Effekte darüber.
// Die Art wird schon beim Laden gewählt, damit nur ihre Bilder vorab geladen werden. IFX = Höhe des Einschlagpunkts in Bild 1 und 2 (0..1, waagrecht immer Mitte). Zum Testen: ?einschlag=atom|sonne|meteor.
const IKIND=(k=>['atom','sonne','meteor'].includes(k)?k:['atom','sonne','meteor'][Math.floor(Math.random()*3)])(new URLSearchParams(location.search).get('einschlag')),IB1='ein_'+IKIND+'1_bg',IB2='ein_'+IKIND+'2_bg',IFX={atom:[.62,.55],sonne:[.54,.44],meteor:[.6,.54]}[IKIND],IHEAD=[.24,.72];
[IB1,IB2].concat(IKIND==='meteor'?['ein_feuerball']:[]).forEach(n=>PAINT.img(n));
async function runIntro(){SFX.init();$('tapHint').classList.add('hide');$('skip').classList.remove('hide');const cv=$('ic'),c=cv.getContext('2d'),dpr=devicePixelRatio||1;
 const W=innerWidth,H=innerHeight;cv.width=W*dpr;cv.height=H*dpr;const kind=IKIND,P2=[],t0=performance.now(),out=k=>1-(1-k)*(1-k);let boomed=false,beeps=-1;
 // Bild füllt die Fläche (Mitte bleibt sichtbar), z = Zoom; gibt den Einschlagpunkt am Horizont zurück
 const paint=(n,z)=>{const hy=IFX[n===IB1?0:1],r=PAINT.cover(c,n,W,H,.5,hy,z);return r?[r.x+r.w*.5,r.y+r.h*hy]:[W/2,H*hy]};
 const glow=(x,y,rad,rgb,a)=>{if(a<=0)return;const g=c.createRadialGradient(x,y,0,x,y,rad);g.addColorStop(0,`rgba(${rgb},${a})`);g.addColorStop(1,`rgba(${rgb},0)`);c.globalCompositeOperation='lighter';c.fillStyle=g;c.fillRect(0,0,W,H);c.globalCompositeOperation='source-over'};
 const veil=(rgb,a)=>{if(a<=0)return;c.fillStyle=`rgba(${rgb},${a})`;c.fillRect(0,0,W,H)};
 const ring=(x,y,rx,ry,a,top)=>{if(a<=0)return;c.globalCompositeOperation='lighter';c.beginPath();c.ellipse(x,y,rx,ry,0,top?Math.PI:0,top?2*Math.PI:6.28);[[18,.12],[7,.22],[2,.45]].forEach(([w,o])=>{c.lineWidth=w;c.strokeStyle=`rgba(255,214,160,${a*o})`;c.stroke()});c.globalCompositeOperation='source-over'};
 if(kind==='sonne'){SFX.beam(3.6);SFX.rumble(4.5)}if(kind==='meteor')SFX.whoosh(2);if(kind==='atom')SFX.siren(2.4);
 return new Promise(res=>{function fr(now){if(introDone)return res();const t=Math.max(0,now-t0);c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle='#050203';c.fillRect(0,0,W,H);
  if(kind==='atom'){const bt=2400;
   if(t<bt){const k=Math.floor(t/800);if(k!==beeps){beeps=k;SFX.alarm()}paint(IB1,1.04+t/bt*.05);veil('255,30,20',.1+.1*Math.sin(t/120));
    c.save();c.shadowColor='rgba(0,0,0,.9)';c.shadowBlur=22;c.fillStyle='#ff2b2b';c.textAlign='center';c.font=`${Math.min(W,H)*.32}px Black Ops One, Impact, sans-serif`;c.fillText(String(3-Math.min(2,Math.floor(t/800))),W/2,H*.55);c.font=`${Math.max(16,W*.03)}px Black Ops One, Impact, sans-serif`;c.fillText('RAKETENWARNUNG',W/2,H*.18);c.restore()}
   else{if(!boomed){boomed=true;SFX.boom(1.8);SFX.rumble(3);flash(1);shake()}const k=Math.min(1,(t-bt)/2000),[x,y]=paint(IB2,1.14-.14*out(k));
    veil('255,236,200',.55*(1-k)*(1-k));ring(x,y,k*W*.9,k*H*.05,.8*(1-k));if(Math.random()<.9)P2.push({x:Math.random()*W,y:H,vx:(Math.random()-.5)*2,vy:-2-Math.random()*4,l:1})}}
  else if(kind==='sonne'){const k=Math.min(1,t/4200);
   if(t<3700){const[x,y]=paint(IB1,1.03+k*.1);glow(x,y,Math.min(W,H)*(.25+k*k*1.1),'255,230,160',.15+k*k*.75);veil('255,200,120',k*k*.25)}
   else{if(!boomed){boomed=true;flash(1);SFX.boom(1.4);shake()}const k2=Math.min(1,(t-3700)/1000),[x,y]=paint(IB2,1.1-k2*.03);glow(x,y,Math.max(W,H)*.9,'255,235,190',.5*(1-k2))}
   if(Math.random()<.6)P2.push({x:Math.random()*W,y:H,vx:(Math.random()-.5),vy:-3-Math.random()*3,l:1})}
  else{const it=2000;
   if(t<it){const k=t/it,p=Math.pow(k,1.6),[hx,hy]=paint(IB1,1.02+k*.04),x=W*1.05+(hx-W*1.05)*p,y=-H*.08+(hy+H*.08)*p,s=Math.min(W,H)*(.14+p*.32),fb=PAINT.img('ein_feuerball');
    glow(x,y,s*1.6,'255,150,60',.2+p*.4);if(fb){c.globalCompositeOperation='screen';c.drawImage(fb,x-IHEAD[0]*s,y-IHEAD[1]*s,s,s);c.globalCompositeOperation='source-over'}
    for(let j=0;j<4;j++)P2.push({x:x+(Math.random()-.5)*s*.2,y:y+(Math.random()-.5)*s*.2,vx:2+Math.random()*2,vy:-2-Math.random()*2,l:.8})}
   else{if(!boomed){boomed=true;SFX.boom(1.8);SFX.rumble(3);flash(1);shake()}const k=Math.min(1,(t-it)/2300),[x,y]=paint(IB2,1.14-.14*out(k));
    veil('255,236,200',.5*(1-k)*(1-k));ring(x,y,k*Math.max(W,H),k*Math.max(W,H),1-k,1);if(Math.random()<.9)for(let j=0;j<3;j++)P2.push({x,y,vx:(Math.random()-.5)*14,vy:-4-Math.random()*8,l:1.2,g:1})}}
  for(let j=P2.length-1;j>=0;j--){const q=P2[j];q.l-=.016;if(q.l<=0){P2.splice(j,1);continue}if(q.g)q.vy+=.25;q.x+=q.vx;q.y+=q.vy;c.globalAlpha=q.l;c.fillStyle=q.g?'#ff8a2a':'#ffb347';c.fillRect(q.x,q.y,3,3)}c.globalAlpha=1;
  if(t<4700)requestAnimationFrame(fr);else res()}requestAnimationFrame(fr)})}
let introTitled=false;
async function introTitle(){if(introTitled)return;introTitled=true;$('ititle').classList.remove('hide');SFX.stamp();shake();await wait(900);$('term').classList.remove('hide');const lines=['> FUNKVERBINDUNG HERGESTELLT','> STRAHLUNG: KRITISCH','> IDENTIFIZIERE DICH, ÜBERLEBENDER.'];const out=$('tlines');out.textContent='';
 for(const l of lines){for(const ch of l){if(introDone&&$('intro').classList.contains('hide'))return;out.textContent+=ch;if(ch!==' ')SFX.type();await wait(RM?0:22)}out.textContent+='\n';await wait(160)}
 afterIntro()}
$('intro').addEventListener('pointerdown',async e=>{if($('intro').dataset.st)return;$('intro').dataset.st='1';await runIntro();introDone=true;$('skip').classList.add('hide');$('ic').classList.add('dim');introTitle()},{once:false});
$('skip').onclick=e=>{e.stopPropagation();introDone=true;$('skip').classList.add('hide');$('ic').classList.add('dim');if($('ititle').classList.contains('hide'))introTitle()};
/* ---------- Bildschirme ---------- */
let curScr='',backNav=false;const fromScr={};
// Zurück führt dorthin, woher man kam (Hauptansicht, Endzeit-Raum oder Werkstatt)
const backFrom=id=>{const f=fromScr[id];backNav=true;try{if(f==='sEndzeit')renderEndzeit();else if(f==='sBunker'&&id!=='sBunker')renderBunker();else renderStart()}finally{backNav=false}};
const show=id=>{if(id!==curScr){if(!backNav)fromScr[id]=curScr;curScr=id}if(window.__tryEnd&&id!=='sShop')window.__tryEnd(true);document.body.dataset.scr=id;document.body.classList.toggle('spirit',/^sS(pirit|Lobby|Play)$/.test(id));document.body.classList.toggle('auge',/^sA(uge|Solo|Lobby|Play)$/.test(id));document.body.classList.toggle('orden',id==='sOrden');if(!/^sA/.test(id)&&window.speechSynthesis)try{speechSynthesis.cancel()}catch(e){}['sStart','sBunker','sLobby','sPlay','sEnd','sShop','sSpirit','sSLobby','sSPlay','sAuge','sASolo','sALobby','sAPlay','sEndzeit','sOrden'].forEach(s=>{const el=$(s);const on=s===id;el.classList.toggle('hide',!on);if(on){el.classList.remove('enter');void el.offsetWidth;el.classList.add('enter')}});scrollTo(0,0);navSync(id);if(window.DAILY)DAILY.onShow(id)};
/* ---------- Startseite: drei Spielmodi ---------- */
let welScroll=null;const pics={};
function bunkerPic(w,h){const k=w+'x'+h+JSON.stringify([P.bk&&P.bk.lv,P.bk&&P.bk.gad,P.eq&&P.eq.sky,P.eq&&P.eq.tog]);if(!pics[k])try{pics[k]=WERK.thumb(isoSt(),'out',w,h)}catch(e){pics[k]=''}return pics[k]}
function renderStart(){show('sStart');loadWeek();$('hpTop').classList.add('hide');setDoom(.2);try{
  $('accName').textContent=P.name||'';homeRooms();window.WELT&&(WELT.world(P.eq&&P.eq.sky),WELT.deko(deko()));if(welScroll!=null){const y=welScroll;welScroll=null;scrollTo(0,y);window.WELT&&WELT.back()}
  const k=rankOf(P.pts);$('mEndSt').textContent=RANKS[k][1];
  api('api_sp_me',{},{quiet:true}).then(s=>{if(!s)return;$('mSpSt').textContent=s.active?`Raum ${s.active} läuft`:`${s.wins} Siege`}).catch(()=>{});
  api('api_o_me',{},{quiet:true}).then(s=>{if(!s)return;$('mOr').classList.toggle('elite',!!s.elite)}).catch(()=>{});
  api('api_c_me',{},{quiet:true}).then(s=>{if(!s)return;$('mAuSt').textContent=s.active?`Raum ${s.active} läuft`:`Enthüllung ${s.erl} %`}).catch(()=>{});
 }catch(e){console.error(e)}}
// 1.2: Startseite als Bunker mit Räumen, feste Leiste unten
function navSync(id){const NAVS={sStart:'nHome',sEndzeit:'nPlay',sBunker:'nHome',sShop:'nShop',sOrden:'nHome',sSpirit:'nFr',sAuge:'nFr'};if(!$('nav'))return;const on=id in NAVS;$('nav').classList.toggle('hide',!on);document.body.classList.toggle('hasnav',on);
 ['nPlay','nHome','nFr','nShop'].forEach(n=>$(n).classList.toggle('on',NAVS[id]===n));$('pickOv').classList.add('hide')}
function hurtGear(){return Object.keys(GEARD).filter(id=>gl(id)>0&&iSt(ihp(id))>0)}
function homeRooms(){const[sn,sc]=stateOf(hpf()),hurt=hurtGear();
 $('homeStat').innerHTML=`<span class="wst" style="color:${sc}"><svg viewBox="0 0 24 22" aria-hidden="true"><path d="M12 21 2.6 11.6A5.6 5.6 0 0 1 12 4a5.6 5.6 0 0 1 9.4 7.6z" fill="currentColor"/></svg><b>${Math.round(hpNow())} / ${maxHP()}</b> HP</span><span class="wst"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8 12 3l9 5v9l-9 5-9-5z" fill="#d99a1e"/><path d="M3 8l9 5 9-5M12 13v9" stroke="#6b4300" stroke-width="1.4" fill="none"/></svg><b>${P.vor.toLocaleString('de-DE')}</b> Vorräte</span>`;$('mKzSt').textContent=`Bunker Level ${bkLv()}`;
 $('mWsSt').textContent=hurt.length?`${hurt.length} ${hurt.length>1?'Geräte':'Gerät'} beschädigt`:hpf()<1?'Reparatur möglich':'';
 $('mWs').classList.toggle('hurt',hurt.length>0||hpf()<.5)}
function pick(title,items){$('pickH').textContent=title;$('pickList').innerHTML=items.map((x,k)=>`<button class="btn${k===0?' pri':''}" data-k="${k}"><b>${esc(x[0])}</b><small>${esc(x[1])}</small></button>`).join('');
 $('pickList').querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{$('pickOv').classList.add('hide');SFX.tap();items[+b.dataset.k][2]()});$('pickOv').classList.remove('hide');const f=$('pickList').querySelector('button');if(f)f.focus()}
function toMulti(){renderEndzeit();setTimeout(()=>{const el=$('bHost');el.scrollIntoView({block:'center',behavior:'smooth'});el.focus({preventScroll:true})},80)}
$('pickX').onclick=()=>$('pickOv').classList.add('hide');document.addEventListener('keydown',e=>{if(e.key==='Escape')$('pickOv').classList.add('hide')});$('pickOv').onclick=e=>{if(e.target===$('pickOv'))$('pickOv').classList.add('hide')};
$('nPlay').onclick=()=>{SFX.init();pick('Partie starten',[
 ['Krise der Woche',WK&&WK.path?`${WK.path.name} · für alle derselbe Verlauf`:'Für alle derselbe Verlauf, die ganze Woche',()=>{renderEndzeit();soloGo('woche')}],
 ['Freies Krisenjahr','Allein · 12 Meldungen in einem zufälligen Verlauf',()=>{renderEndzeit();soloGo()}],
 ['Nachtschicht mit Freunden','Raum erstellen oder mit Code beitreten',toMulti]])};
$('nHome').onclick=()=>{SFX.tap();mLeave(true);renderStart()};
$('nShop').onclick=()=>{SFX.tap();openShop()};
$('nFr').onclick=()=>{SFX.init();const rs=(P.activeRooms||[]).map(x=>[`Partie ${x.code} fortsetzen`,x.status==='playing'?'Läuft gerade':'Wartet in der Lobby',()=>{renderEndzeit();const b=[...document.querySelectorAll('[data-resume]')].find(e=>e.dataset.resume===x.code);if(b)b.click();else toast('Diese Partie ist schon vorbei.','#ffd23f')}]);
 pick('Mit Freunden spielen',[...rs,['Nachtschicht','Endzeit · bis 6 Spieler, Basis gegen Basis',toMulti],['Spirituelles Erwachen','Funkraum · ab 3 Spielern',()=>$('mSp').click()],['DAS AUGE in der Gruppe','Archiv · ab 3 Spielern',()=>$('mAu').click()]])};
$('mWs').onclick=()=>{SFX.init();goRoom('mWs',()=>renderBunker('in'))};
function renderEndzeit(){show('sEndzeit');loadWeek();try{renderStart2()}catch(e){console.error(e)}}
function ezPic(){if(window.WELT){WELT.endRoom($('ezCv'));$('ezCv').__go&&$('ezCv').__go()}}
function renderStart2(){setDoom(.35);$('hello').textContent='Willkommen im Bunker, '+name()+'.';const k=rankOf(P.pts);$('sRank').textContent=RANKS[k][1];
 const nx=RANKS[k+1];$('sRankBar').style.width=(nx?Math.round((P.pts-RANKS[k][0])/(nx[0]-RANKS[k][0])*100):100)+'%';$('sVor').textContent=P.vor.toLocaleString('de-DE');
 const[sn,sc]=stateOf(hpf());$('sCore').textContent=Math.round(hpNow())+' / '+maxHP();$('sCore').style.color=sc;$('sUp').textContent='Level '+bkLv()+' · '+usedSlots()+' Gadgets';$('hpTop').classList.remove('hide');topbar();
 $('accName').textContent=P.name||'';$('resume').innerHTML=(P.activeRooms||[]).map(r=>`<button class="btn" data-resume="${esc(r.code)}">${r.status==='playing'?'Laufende Partie':'Lobby'} ${esc(r.code)} fortsetzen</button>`).join('');
 $('legend').innerHTML=T.map(t=>`<div><span class="lt" style="background:${t.c}">${t.k}</span><span><b>${t.n}</b> · ${t.d}</span></div>`).join('');ezPic()}
/* ---------- Bunker-Bildschirm (isometrisch) ---------- */
let bkTab='out',selRoom=null,bkIso=null;
const GI={sensor:'<rect x="29" y="18" width="6" height="34" fill="#8a909a"/><circle cx="32" cy="16" r="9" fill="#d0d4dc"/><circle cx="32" cy="16" r="4" fill="#ff3b3b"/><path d="M14 10a22 22 0 0 1 0 14M50 10a22 22 0 0 0 0 14" stroke="#ff8a7a" stroke-width="2.5" fill="none"/>',
 funk:'<path d="M32 8 20 56h24z" fill="none" stroke="#9aa0aa" stroke-width="3"/><path d="M24 40h16M27 28h10" stroke="#9aa0aa" stroke-width="2.5"/><circle cx="32" cy="8" r="4" fill="#5fe08a"/><path d="M42 6a12 12 0 0 1 0 12M48 2a18 18 0 0 1 0 20" stroke="#5fe08a" stroke-width="2.5" fill="none"/>',
 abc:'<rect x="14" y="22" width="12" height="32" rx="3" fill="#7a8a6a"/><rect x="38" y="16" width="12" height="38" rx="3" fill="#7a8a6a"/><rect x="12" y="18" width="16" height="6" rx="2" fill="#5a6a4a"/><rect x="36" y="12" width="16" height="6" rx="2" fill="#5a6a4a"/><circle cx="32" cy="30" r="8" fill="#ffd23f"/><path d="M32 30l-5-7h10zM32 30l8 3-3 6zM32 30l-8 3 3 6z" fill="#1a1208"/>',
 wasser:'<path d="M18 54V30M46 54V30M18 42h28" stroke="#6a6e78" stroke-width="3"/><rect x="12" y="12" width="40" height="20" rx="8" fill="#3a6a8a"/><path d="M32 16c4 6 6 8 6 10a6 6 0 0 1-12 0c0-2 2-4 6-10z" fill="#9fdcff"/>',
 blei:'<rect x="10" y="12" width="20" height="40" fill="#5a6068"/><rect x="34" y="12" width="20" height="40" fill="#4a5058"/><g fill="#9aa0aa"><circle cx="14" cy="16" r="2"/><circle cx="26" cy="16" r="2"/><circle cx="14" cy="48" r="2"/><circle cx="26" cy="48" r="2"/><circle cx="38" cy="16" r="2"/><circle cx="50" cy="16" r="2"/><circle cx="38" cy="48" r="2"/><circle cx="50" cy="48" r="2"/></g><circle cx="32" cy="32" r="9" fill="#ffd23f"/><path d="M32 32l-5-7h10zM32 32l8 3-3 6zM32 32l-8 3 3 6z" fill="#1a1208"/>',
 faraday:'<rect x="14" y="14" width="36" height="40" rx="3" fill="#1a3a6a"/><path d="M14 24h36M14 34h36M14 44h36M24 14v40M32 14v40M40 14v40" stroke="#d68c46" stroke-width="2"/><path d="M28 6l6 8-4 2 6 8" stroke="#bff" stroke-width="2.5" fill="none"/>',
 akku:'<rect x="12" y="16" width="14" height="38" rx="4" fill="#2c3a30"/><rect x="30" y="16" width="14" height="38" rx="4" fill="#2c3a30"/><rect x="16" y="12" width="6" height="5" fill="#9aa0aa"/><rect x="34" y="12" width="6" height="5" fill="#9aa0aa"/><rect x="14" y="30" width="10" height="22" rx="2" fill="#5fe08a"/><rect x="32" y="38" width="10" height="14" rx="2" fill="#5fe08a"/><path d="M50 22l-4 10h5l-4 10" stroke="#ffd23f" stroke-width="3" fill="none"/>',
 notstrom:'<rect x="8" y="26" width="42" height="26" rx="3" fill="#6a5a3a"/><rect x="14" y="32" width="20" height="14" fill="#2a2418"/><rect x="40" y="14" width="6" height="14" fill="#3a3a3a"/><circle cx="43" cy="9" r="4" fill="#6a6a6a" opacity=".7"/><path d="M22 34l-3 6h5l-3 6" stroke="#ffd23f" stroke-width="2.5" fill="none"/>',
 repbot:'<rect x="16" y="26" width="32" height="18" rx="5" fill="#d0d4da"/><rect x="14" y="42" width="36" height="8" rx="3" fill="#2a2e34"/><circle cx="22" cy="52" r="4" fill="#2a2e34"/><circle cx="42" cy="52" r="4" fill="#2a2e34"/><path d="M40 26l6-12 6 4" stroke="#9aa0aa" stroke-width="3" fill="none"/><circle cx="28" cy="34" r="3" fill="#5fe08a"/><path d="M46 12l6-4 2 4-4 4z" fill="#ffd23f"/>',
 schild:'<ellipse cx="32" cy="50" rx="24" ry="6" fill="#2a2e34"/><path d="M8 50a24 30 0 0 1 48 0" fill="rgba(80,180,255,.35)" stroke="#9fdcff" stroke-width="2.5"/><rect x="26" y="38" width="12" height="12" fill="#4a5060"/><circle cx="32" cy="36" r="4" fill="#4fd0ff"/>',
 tesla:'<rect x="29" y="22" width="6" height="34" fill="#6a6e78"/><ellipse cx="32" cy="18" rx="12" ry="6" fill="#b8bec8"/><path d="M20 16l-8-6 4 8-8 2M44 16l8-6-4 8 8 2M32 10l-2-8 4 4 2-6" stroke="#bfe8ff" stroke-width="2.5" fill="none"/><rect x="22" y="54" width="20" height="5" fill="#4a4e58"/>'};
const gIcon=id=>`<img src="img/g_${id}.webp" alt="" loading="lazy">`;
function roomStats(id,l){if(id==='gen')return[['Generatoren',l,l+1],['Energie',Math.round(l*10*(1+.1*(l-1))),Math.round((l+1)*10*(1+.1*l))],['Effizienz','+'+10*(l-1)+' %','+'+10*l+' %']];
 if(id==='cmd')return[['Gadget-Plätze',1+2*l,3+2*l],['Bildschirme',1+l,2+l],['Funktionen',CMDF.filter(f=>f[0]<=l).length,CMDF.filter(f=>f[0]<=l+1).length]];
 if(id==='lager')return[['Kapazität',CAPS[l-1].toLocaleString('de-DE'),(CAPS[l]||0).toLocaleString('de-DE')],['Regale',l+1,l+2]];
 return[['Max. Gadget-Stufe',Math.min(3,l),Math.min(3,l+1)],['Reparaturzeit','−'+12*(l-1)+' %','−'+12*l+' %'],['Werkbänke',l,l+1]]}
function equipOf(id){const l=rl(id),g=k=>gl(k)?gById[k].n+' Stufe '+gl(k):null;
 if(id==='gen')return[`${l} Generator${l>1?'en':''}`,'Schaltpult',g('akku'),g('notstrom')].filter(Boolean);
 if(id==='cmd')return[`${1+l} Arbeitsplätze`,`${1+Math.floor(l/2)} Wandbildschirme`,l>=2?'Holo-Globus':null,l>=4?'Lagekarte':null,g('sensor'),g('funk'),g('faraday')].filter(Boolean);
 if(id==='lager')return[`${l+1} Regale`,'Fässer und Kisten',l>=4?'Gabelstapler':null,g('abc'),g('wasser')].filter(Boolean);
 return[`${l} Werkbank${l>1?'e':''}`,'Drehbank',l>=3?'Roboterarm':null,l>=5?'Werkstatt-Drohne':null,g('repbot'),g('tesla')].filter(Boolean)}
function bar(f,col){return`<div class="hpl"><i style="width:${Math.max(0,Math.min(100,f*100))}%;background:${col||(f>.66?'var(--ok)':f>.33?'var(--haz)':'var(--red)')}"></i></div>`}
function repBtn(id){const j=P.bk.rep;if(j){const left=Math.max(0,Math.ceil((j.end-nowS())/1000));return`<p class="sm" style="color:var(--ok)">Reparatur läuft${j.id===id?'':' ('+(j.id==='bunker'?'Bunker':ROOMS[j.id].n)+')'}: noch ${fmtT(left)}</p>`}
 const miss=id==='bunker'?maxHP()-hpNow():rmax(id)-(P.bk.rhp[id]??rmax(id));if(miss<=0)return'';const c=id==='bunker'?repCost(miss):roomRepCost(miss),s=repSecs(miss);
 return`<button class="btn" data-rep="${id}" ${P.vor<c?'disabled':''}>Reparieren · ${c.toLocaleString('de-DE')} · ${fmtT(s)}</button>`}
function itemsPanel(){const own=ownedItems();if(!own.length)return'';const dmg=own.filter(id=>ihp(id)<100),j=P.bk.irep;
 const cost=ids=>ids.reduce((a,id)=>a+Math.ceil((100-ihp(id))*IREP[id]*3/20),0),secs=ids=>repSecs(ids.reduce((a,id)=>a+100-ihp(id),0)*.25);
 return`<h3 style="margin-top:14px">Ausstattung</h3><p class="sm mut" style="margin:0 0 4px">Beschädigte Geräte schützen schwächer, zerstörte gar nicht. Sie bleiben aber immer in deinem Besitz.</p>`+own.map(id=>{const k=iSt(ihp(id));
  return`<div class="irow"><span>${esc(ITEMS[id].n)}${ITEMS[id].kind==='gad'?` <span class="mut sm">Lv ${gl(id)}</span>`:''}</span><span style="display:flex;align-items:center;gap:6px"><b style="color:${ISTC[k]};font-size:12.5px">${ISTN[k]}${k&&k<3?' · '+Math.round(ihp(id))+' %':''}</b>${k&&!j?`<button class="btn sm2" data-irep="${id}" ${P.vor<cost([id])?'disabled':''}>${cost([id]).toLocaleString('de-DE')}</button>`:''}</span></div>`}).join('')+
  (j?`<p class="sm" style="color:var(--ok)">Reparatur läuft (${(j.ids||[]).map(i=>esc(ITEMS[i].n)).join(', ')}): noch <span id="irepLeft">${fmtT(Math.max(0,Math.ceil((j.end-nowS())/1000)))}</span></p>`:
   dmg.length>1?`<button class="btn" style="margin-top:8px" data-irep="alle" ${P.vor<cost(dmg)?'disabled':''}>Alles reparieren · ${cost(dmg).toLocaleString('de-DE')} · ${fmtT(secs(dmg))}</button>`:'')}
function bkHead(){const L=bkLv(),k=rankOf(P.pts),nx=RANKS[k+1];$('bkLv').textContent='Level '+L+' · '+RANKS[k][1];$('bkXp').style.width=(nx?Math.round((P.pts-RANKS[k][0])/(nx[0]-RANKS[k][0])*100):100)+'%';$('bkXpT').textContent=nx?`${P.pts.toLocaleString('de-DE')} / ${nx[0].toLocaleString('de-DE')} EP`:'Höchster Rang';
 $('bkVor').textContent=P.vor.toLocaleString('de-DE');$('bkCap').textContent='Lager '+cap().toLocaleString('de-DE');const u=Math.round(eUse()),p=Math.round(ePro());$('bkEn').textContent=p+' / '+u;$('bkEn').style.color=u>p?'var(--red)':'';$('bkEff').textContent=u>p?`Strommangel · ${Math.round(eff()*100)} %`:'Produktion / Bedarf';$('bkSl').textContent=usedSlots()+' / '+slots()}
function bkPanel(){bkHead();const sd=$('bkSide');let h='';
 if(bkTab==='out'){const[sn,sc]=stateOf(hpf());h=`<h3>Bunker-Status</h3><div class="stat"><span>Lebenspunkte</span><b style="color:${sc}">${Math.round(hpNow())} / ${maxHP()}</b></div>${bar(hpf(),sc)}<p class="sm" style="color:${sc};margin:4px 0 10px">${sn}</p>${repBtn('bunker')}
  <h3 style="margin-top:14px">Systeme</h3>${RIDS.map(id=>`<button class="sysrow" data-room="${id}"><span>${ROOMS[id].n}</span><span class="lvp">Lv ${rl(id)}</span>${bar(rfr(id))}</button>`).join('')}
  ${itemsPanel()}
  <p class="sm mut" style="margin-top:10px">Tippe auf den Bunker oder „Bunker betreten“, um hineinzugehen.</p>`}
 else if(bkTab==='in'){if(!selRoom)h=`<h3>Innenansicht</h3><p class="mut">Tippe auf einen Raum, um ihn zu verwalten.</p>${RIDS.map(id=>`<button class="sysrow" data-room="${id}"><span>${ROOMS[id].n}</span><span class="lvp">Lv ${rl(id)}</span>${bar(rfr(id))}</button>`).join('')}`;
  else{const id=selRoom,l=rl(id),fr=rfr(id),cst=ROOMS[id].c[l-1],st=roomStats(id,l),[sn,sc]=fr<=0?['Ausgefallen','#ff2b2b']:fr<.33?['Schwer beschädigt','#ff3b3b']:fr<.66?['Beschädigt','#ffd23f']:['Voll funktionsfähig','#5fe08a'];
   h=`<div class="rhead"><h3>${ROOMS[id].n}</h3><span class="lvbig">Level ${l}</span></div><div class="lv5">${[1,2,3,4,5].map(i=>`<i class="${i<=l?'on':''}"></i>`).join('')}</div><p class="sm mut">${ROOMS[id].d}</p>
   <div class="stat"><span>Zustand</span><b style="color:${sc}">${sn}</b></div>${bar(fr)}<p class="sm mut" style="margin:2px 0 8px">${Math.round(P.bk.rhp[id]??rmax(id))} / ${rmax(id)} Raum-HP${fr<=0?' · Funktion ausgefallen':''}</p>${repBtn(id)}
   <h4>Ausstattung</h4><ul class="eq">${equipOf(id).map(x=>`<li>${esc(x)}</li>`).join('')}</ul>
   <h4>Leistung${l<5?' · nächstes Level':''}</h4><table class="st">${st.map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td>${l<5?`<td class="nx">→ ${r[2]}</td>`:''}</tr>`).join('')}</table>
   ${id==='cmd'?`<h4>Funktionen</h4><ul class="eq">${CMDF.map(f=>`<li class="${f[0]<=l?'':'lock'}"><b>${f[1]}</b> ${f[0]<=l?'':'· ab Level '+f[0]}<br><span class="sm mut">${f[2]}</span></li>`).join('')}</ul>${l>=3?`<h4>Raumüberwachung</h4>${RIDS.map(r=>`<div class="stat sm"><span>${ROOMS[r].n}</span><b>${Math.round(rfr(r)*100)} %</b></div>`).join('')}`:''}`:''}
   ${l<5?`<button class="btn pri big" data-up="${id}" ${P.vor<cst?'disabled':''}>Upgrade auf Level ${l+1} · ${cst.toLocaleString('de-DE')} Vorräte</button>${P.vor<cst?`<p class="sm mut">Dir fehlen ${(cst-P.vor).toLocaleString('de-DE')} Vorräte.</p>`:''}`:'<p class="own">Maximales Level erreicht</p>'}`}}
 else if(bkTab==='up'){h=`<h3>Bunker-Upgrades</h3>`+RIDS.map(id=>{const l=rl(id),cst=ROOMS[id].c[l-1];return`<div class="upi"><img alt="" src="${roomThumb(id)}"><div><b>${ROOMS[id].n}</b><span class="lvp">Level ${l}</span><div class="lv5 sm">${[1,2,3,4,5].map(i=>`<i class="${i<=l?'on':''}"></i>`).join('')}</div>
   ${l<5?`<span class="sm mut">${roomStats(id,l)[0][0]}: ${roomStats(id,l)[0][1]} → ${roomStats(id,l)[0][2]}</span><div class="row" style="gap:6px;margin-top:6px"><button class="btn pri sm2" data-up="${id}" ${P.vor<cst?'disabled':''}>${cst.toLocaleString('de-DE')}</button><button class="btn sm2" data-room="${id}">Ansehen</button></div>`:'<span class="own">Max</span>'}</div></div>`}).join('')}
 else{const e=eff();h=`<h3>Gadgets</h3><p class="sm mut">Plätze ${usedSlots()} / ${slots()} · max. Stufe ${gMax()} (Werkstatt) · Energie ${Math.round(ePro())} / ${Math.round(eUse())}${eUse()>ePro()?` · <b style="color:var(--red)">Strommangel ${Math.round(e*100)} %</b>`:''}</p><div class="ggrid">`+GADS.map(g=>{const l=gl(g.id),nxt=g.pr[l],lockN=g.need&&rl(g.need[0])<g.need[1],noSlot=!l&&usedSlots()>=slots(),maxW=l>=gMax()&&l<3,full=l>=3;
   const why=lockN?`Braucht ${ROOMS[g.need[0]].n} Lv ${g.need[1]}`:noSlot?'Kein freier Platz: Kommandozentrale ausbauen':maxW?`Werkstatt Lv ${l+1} nötig`:'';
   return`<div class="gi ${l?'own':''}"><div class="gic">${gIcon(g.id)}${l?`<span class="glv">Lv ${l}</span>`:''}</div><b>${g.n}</b>${l?istBadge(g.id):''}<p>${g.d}</p>${g.ty?`<p class="sm"><span class="mut">Schützt vor:</span> ${g.ty.map(t=>TYN[t]).join(', ')}</p>`:''}${g.use?`<p class="sm mut">Energie: ${g.use} je Stufe</p>`:''}
    ${full?'':`<button class="btn sm2" data-gview="${g.id}">Ansehen</button>`}${full?'<span class="own">Maximal ausgebaut</span>':why?`<span class="lockr">${why}</span>`:`<button class="btn pri sm2" data-gad="${g.id}" ${P.vor<nxt?'disabled':''}>${l?'Stufe '+(l+1):'Kaufen'} · ${nxt.toLocaleString('de-DE')}</button>`}</div>`}).join('')+'</div>'}
 sd.innerHTML=h;document.querySelectorAll('#bkNav [data-v]').forEach(b=>b.classList.toggle('on',b.dataset.v===bkTab));$('bkEnter').classList.toggle('hide',bkIso&&bkIso.viewName==='in');$('bkOut').classList.toggle('hide',!(bkIso&&bkIso.viewName==='in'));
 $('bkHint').textContent=bkIso&&bkIso.viewName==='in'?'Schnittansicht · Raum antippen':'Außenansicht · Bunker antippen zum Betreten';
 $('badges').innerHTML=BADGES.map(b=>`<div class="badge ${P.badges.includes(b[0])?'on':''}"><b>${b[1]}</b>${b[2]}</div>`).join('');topbar()}
const thumbs={};function roomThumb(id){const key=id+rl(id)+JSON.stringify(P.bk.gad);if(!thumbs[key])thumbs[key]=WERK.thumb(isoSt(),'in',220,140,id);return thumbs[key]}
function goView(v){if(!bkIso)return;if(v==='in'||v==='out'){bkIso.view(v,true)}bkPanel()}
function renderBunker(v){show('sBunker');if(v)bkTab=v;if(!bkIso){bkIso=WERK.mount($('bkCv'),{state:isoSt(),view:v||'out',onEnter:()=>{bkTab='in';goView('in')},onRoom:id=>{selRoom=id;bkTab='in';SFX.tap();bkPanel();if(innerWidth<900)$('bkSide').scrollIntoView({behavior:RM?'auto':'smooth',block:'start'})}});window.__bkIso=bkIso}
 else{bkIso.set(isoSt());if(v&&bkIso.viewName!==v)bkIso.view(v)}bkIso.select(selRoom);bkPanel();checkRep();
 refreshMe().then(()=>{if(!$('sBunker').classList.contains('hide')){bkIso.set(isoSt());bkPanel()}}).catch(()=>{})}
$('bkNav').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;SFX.tap();bkTab=b.dataset.v;if(bkTab==='in'||bkTab==='out')goView(bkTab);else{if(bkTab==='gad'&&bkIso.viewName!=='in')bkIso.view('in',true);bkPanel()}});
$('bkEnter').onclick=()=>{bkTab='in';goView('in')};$('bkOut').onclick=()=>{bkTab='out';selRoom=null;bkIso.select(null);goView('out')};
let bkBusy=false;
$('bkSide').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||b.disabled||bkBusy)return;
 if(b.dataset.room){selRoom=b.dataset.room;bkTab='in';bkIso.select(selRoom);SFX.tap();if(bkIso.viewName!=='in')bkIso.view('in',true);bkPanel();return}
 bkBusy=true;b.disabled=true;
 try{
  if(b.dataset.up){const id=b.dataset.up,l=rl(id);const s=await api('api_room_upgrade',{room:id,expect:l});setState(s);SFX.build();setTimeout(SFX.coin,500);
   bkIso.set(isoSt());selRoom=id;bkIso.select(id);if(bkIso.viewName!=='in'&&bkTab!=='up'){bkTab='in';bkIso.view('in',true)}setTimeout(()=>{bkIso.heal(id);bkIso.text('LEVEL '+rl(id),'#ffd23f',id)},bkIso.viewName==='in'?60:1000);if(!s.dup)toast(ROOMS[id].n+' auf Level '+rl(id))}
  else if(b.dataset.gview){gadgetView(b.dataset.gview);return}
  else if(b.dataset.gad){const g=gById[b.dataset.gad],l=gl(g.id);const s=await api('api_gadget_buy',{id:g.id,expect:l});setState(s);SFX.build();setTimeout(SFX.coin,500);bkIso.set(isoSt());
   setTimeout(()=>{bkIso.heal();bkIso.text(l?g.n+' Stufe '+(l+1):g.n+' installiert','#4fd0ff')},80);if(!s.dup)toast(l?g.n+' verbessert':g.n+' installiert')}
  else if(b.dataset.rep){const s=await api('api_repair',{target:b.dataset.rep});setState(s);SFX.build();checkRep();toast('Reparatur gestartet: '+fmtT(s.bk.rep.dur))}
  else if(b.dataset.irep){const s=await api('api_item_repair',{target:b.dataset.irep});setState(s);SFX.build();if(s.bk.irep)toast('Reparatur gestartet: '+fmtT(s.bk.irep.dur))}
 }catch(err){}finally{bkBusy=false;bkPanel()}});
/* ---------- HP-Leiste oben ---------- */
function topbar(){const el=$('hpTop');if(!el||el.classList.contains('hide'))return;const inMatch=G.mode==='multi'&&G.deck.length&&!$('sPlay').classList.contains('hide')||G.mode==='multi'&&!$('sEnd').classList.contains('hide');
 const f=inMatch?Math.max(0,G.mhp)/HM():hpf(),[sn,sc]=inMatch&&f<=0?['Notfunk','#ff8a2a']:stateOf(f);$('htL').textContent=inMatch?'Basis im Match':'Bunker-HP';$('htV').textContent=inMatch?Math.round(G.mhp)+' / '+HM():Math.round(hpNow())+' / '+maxHP();
 $('htBar').style.width=(f*100)+'%';$('htBar').style.background=sc;$('htS').textContent=sn;$('htS').style.color=sc;el.classList.toggle('crit',f>0&&f<.25);el.classList.toggle('dead',f<=0);document.body.classList.toggle('lowhp',f>0&&f<.25);
 const mp=$('htMp');if(G.mode==='multi'&&MR){mp.classList.remove('hide');mp.innerHTML=players().map(p=>`<span class="mpc ${p.hp<=0?'out':''}"><b style="color:${p.c}">${esc(p.n.slice(0,12))}${p.me?' (du)':''}</b><i class="vsm"><i style="width:${Math.max(0,Math.min(100,pc(p.hp)))}%;background:${pc(p.hp)>50?'var(--ok)':pc(p.hp)>25?'var(--haz)':'var(--red)'}"></i></i><span>${p.hp<=0?'NOTFUNK':(p.online?'Aktiv':'offline')+' · '+p.hp+' HP'} · ${p.sc} P</span></span>`).join('')}else{mp.classList.add('hide');mp.innerHTML=''}}
/* ---------- Shop ---------- */
const SHOP=[
 {id:'m_drone',cat:'sound',sub:'Musik',n:'Bunker-Drone',d:'Tiefes Brummen, das mit der Gefahr lauter wird.',pr:0,eq:['music','drone']},
 {id:'m_none',cat:'sound',sub:'Musik',n:'Totenstille',d:'Keine Musik. Nur du und die Effekte.',pr:0,eq:['music','none']},
 {id:'m_heart',cat:'sound',sub:'Musik',n:'Herzschlag',d:'Langsamer Puls über dunklen Flächen.',pr:1800,eq:['music','heart']},
 {id:'m_choir',cat:'sound',sub:'Musik',n:'Endzeit-Chor',d:'Schwere Akkorde wie in einem Katastrophenfilm.',pr:2600,eq:['music','choir']},
 {id:'m_march',cat:'sound',sub:'Musik',n:'Kriegstrommeln',d:'Dumpfe Trommeln und ein bedrohlicher Bass.',pr:3200,eq:['music','march']},
 {id:'m_synth',cat:'sound',sub:'Musik',n:'Synthwave-Apokalypse',d:'Treibender 80er-Synth zum Weltuntergang.',pr:4200,eq:['music','synth']},
 {id:'m_geiger',cat:'sound',sub:'Musik',n:'Geiger-Techno',d:'Harter Beat mit knackendem Geigerzähler.',pr:5500,eq:['music','geiger']},
 {id:'m_sirene',cat:'sound',sub:'Musik',n:'Sirenen-Nacht',d:'Eine ferne Sirene schwebt über einem tiefen Brummen.',pr:3800,eq:['music','sirene']},
 {id:'m_funk',cat:'sound',sub:'Musik',n:'Funkstille Lo-Fi',d:'Entspannter Bunker-Beat mit Funkrauschen.',pr:4800,eq:['music','funk']},
 {id:'m_symph',cat:'sound',sub:'Musik',n:'Weltuntergangs-Symphonie',d:'Luxus: Orchester, Pauken und ein Finale, das alles übertönt.',pr:24000,eq:['music','symph'],lux:1},
 {id:'s_std',cat:'sound',sub:'Effekt-Paket',n:'Standard',d:'Die normalen Explosionen und Klicks.',pr:0,eq:['sfx','std']},
 {id:'s_retro',cat:'sound',sub:'Effekt-Paket',n:'8-Bit-Bunker',d:'Alle Effekte im Retro-Spielkonsolen-Sound.',pr:1500,eq:['sfx','retro']},
 {id:'s_heavy',cat:'sound',sub:'Effekt-Paket',n:'Schwerer Beton',d:'Tiefere, längere, wuchtigere Einschläge.',pr:2800,eq:['sfx','heavy']},
 {id:'s_scifi',cat:'sound',sub:'Effekt-Paket',n:'Sci-Fi',d:'Laser und Energieklänge statt Explosionen.',pr:3600,eq:['sfx','scifi']},
 {id:'s_kristall',cat:'sound',sub:'Effekt-Paket',n:'Kristallklang',d:'Alle Effekte klingen hell wie Glas.',pr:4500,eq:['sfx','kristall']},
 {id:'p_glut',cat:'vis',sub:'Partikel',n:'Glut',d:'Aufsteigende Funken und Asche.',pr:0,eq:['part','glut']},
 {id:'p_asche',cat:'vis',sub:'Partikel',n:'Ascheregen',d:'Dichter grauer Ascheregen.',pr:1200,eq:['part','asche']},
 {id:'p_schnee',cat:'vis',sub:'Partikel',n:'Nuklearer Winter',d:'Kalter, schwerer Schneefall.',pr:2200,eq:['part','schnee']},
 {id:'p_radio',cat:'vis',sub:'Partikel',n:'Strahlung',d:'Grün leuchtende Teilchen in der Luft.',pr:3000,eq:['part','radio']},
 {id:'p_funken',cat:'vis',sub:'Partikel',n:'EMP-Funken',d:'Blaue Entladungen zucken durchs Bild.',pr:3800,eq:['part','funken']},
 {id:'p_matrix',cat:'vis',sub:'Partikel',n:'KI-Code',d:'Fallender grüner Maschinencode.',pr:5200,eq:['part','matrix']},
 {id:'p_gluehw',cat:'vis',sub:'Partikel',n:'Glühwürmchen',d:'Langsame, leuchtende Punkte – Hoffnung in der Dunkelheit.',pr:2600,eq:['part','gluehw']},
 {id:'p_gold',cat:'vis',sub:'Partikel',n:'Goldregen',d:'Funkelnde Goldflocken rieseln herab.',pr:6500,eq:['part','gold']},
 {id:'t_std',cat:'vis',sub:'Farbthema',n:'Glutrot',d:'Das Standard-Thema.',pr:0,eq:['theme','std']},
 {id:'t_toxic',cat:'vis',sub:'Farbthema',n:'Giftgrün',d:'Alles leuchtet wie Atommüll.',pr:2000,eq:['theme','toxic']},
 {id:'t_eis',cat:'vis',sub:'Farbthema',n:'Eiszeit',d:'Kaltes Cyan und Frost.',pr:2000,eq:['theme','eis']},
 {id:'t_neon',cat:'vis',sub:'Farbthema',n:'Neon-Ruinen',d:'Pink und Violett wie eine verlassene Großstadt.',pr:3000,eq:['theme','neon']},
 {id:'t_gold',cat:'vis',sub:'Farbthema',n:'Goldener Bunker',d:'Für Reiche am Ende der Welt.',pr:7500,eq:['theme','gold']},
 {id:'t_blut',cat:'vis',sub:'Farbthema',n:'Blutmond',d:'Tiefrot, schwer und bedrohlich.',pr:3500,eq:['theme','blut']},
 {id:'t_void',cat:'vis',sub:'Farbthema',n:'Die Leere',d:'Kaltes Violett und fast völlige Dunkelheit.',pr:4500,eq:['theme','void']},
 {id:'t_diamant',cat:'vis',sub:'Farbthema',n:'Diamant-Bunker',d:'Luxus: Alles glitzert in Eisblau und Weiß. Braucht ein volles Lager auf Stufe 5.',pr:25000,eq:['theme','diamant'],lux:1},
 {id:'f_crt',cat:'vis',sub:'Effekt',n:'Röhrenmonitor',d:'Scanlines wie auf einem alten Bunker-Bildschirm.',pr:0,tog:'crt'},
 {id:'f_blitz',cat:'vis',sub:'Effekt',n:'Blitzsturm',d:'Immer wieder zucken Blitze über den Bildschirm.',pr:1800,tog:'blitz'},
 {id:'f_glitch',cat:'vis',sub:'Effekt',n:'Systemfehler',d:'Das Bild flackert und verzerrt sich ab und zu.',pr:2600,tog:'glitch'},
 {id:'f_beben',cat:'vis',sub:'Effekt',n:'Nachbeben',d:'Der Boden bebt bei hoher Gefahr spürbar.',pr:2200,tog:'beben'},
 {id:'f_nebel',cat:'vis',sub:'Effekt',n:'Giftnebel',d:'Grüne Schwaden ziehen langsam über den Bildschirm.',pr:2400,tog:'nebel'},
 {id:'f_aurora',cat:'vis',sub:'Effekt',n:'Polarlicht',d:'Grün-violette Lichtbänder am oberen Rand.',pr:5000,tog:'aurora'},
 {id:'w_wald',cat:'bunker',sub:'Welt',n:'Dunkler Wald',d:'Der Bunker liegt versteckt zwischen nächtlichen Tannen.',pr:0,eq:['sky','wald']},
 {id:'w_stadt',cat:'bunker',sub:'Welt',n:'Brennende Stadt',d:'Ruinen und Feuer rund um deinen Bunker.',pr:2500,eq:['sky','stadt']},
 {id:'w_wueste',cat:'bunker',sub:'Welt',n:'Staubwüste',d:'Dünen, Sandsturm, gnadenlose Sonne.',pr:3500,eq:['sky','wueste']},
 {id:'w_eis',cat:'bunker',sub:'Welt',n:'Eiszeit',d:'Gefrorene Stadt unter grauem Himmel.',pr:4500,eq:['sky','eis']},
 {id:'w_gift',cat:'bunker',sub:'Welt',n:'Giftzone',d:'Grüner Himmel, verseuchter Boden.',pr:5500,eq:['sky','gift']},
 {id:'w_mond',cat:'bunker',sub:'Welt',n:'Mondbasis',d:'Du hast es von der Erde weg geschafft. Sie brennt über dir.',pr:9000,eq:['sky','mond']},
 {id:'d_lichter',cat:'bunker',sub:'Deko',n:'Lichterketten',d:'Bunte Lampen in allen Gängen.',pr:1600,tog:'lichter'},
 {id:'d_flagge',cat:'bunker',sub:'Deko',n:'Bunkerflagge',d:'Eine Flagge weht über dem Eingang.',pr:1400,tog:'flagge'},
 {id:'d_hund',cat:'bunker',sub:'Deko',n:'Bunkerhund',d:'Ein treuer Hund läuft durch die Gänge.',pr:3000,tog:'hund'},
 {id:'d_crew',cat:'bunker',sub:'Deko',n:'Mehr Überlebende',d:'Doppelt so viele Leute im Bunker.',pr:4000,tog:'crew'},
 {id:'d_satellit',cat:'bunker',sub:'Deko',n:'Satellitenschüssel',d:'Eine große Schüssel auf dem Dach sucht den Himmel ab.',pr:2800,tog:'satellit'},
 {id:'d_statue',cat:'bunker',sub:'Deko',n:'Goldene Statue',d:'Luxus: Eine leuchtende Goldstatue von dir vor dem Bunker.',pr:25000,tog:'statue',lux:1}];
const shopById=Object.fromEntries(SHOP.map(i=>[i.id,i]));
function ensureEq(){P.own=Array.isArray(P.own)?P.own:[];P.eq=Object.assign({music:'drone',sfx:'std',part:'glut',theme:'std',sky:'wald',tog:{crt:1}},P.eq||{});if(!P.eq.v6){if(P.eq.sky==='stadt')P.eq.sky='wald';P.eq.v6=1}P.eq.tog=Object.assign({},P.eq.tog||{crt:1})}
ensureEq();
const owns=it=>it.pr===0||P.own.includes(it.id);
function applyEq(){SFX.style(P.eq.sfx);if(SFX.track!==P.eq.music)SFX.music(P.eq.music);document.body.className=document.body.className.replace(/\b(th|fx)-\S+/g,'').trim();document.body.classList.add('th-'+P.eq.theme);
 Object.keys(P.eq.tog).forEach(k=>{if(P.eq.tog[k])document.body.classList.add('fx-'+k)});parts=[]}
let shopCat='bunker',shF='alle';
function renderShop(){$('shVor').textContent=P.vor.toLocaleString('de-DE');document.querySelectorAll('#shArea [data-a]').forEach(b=>{b.classList.toggle('on',b.dataset.a===shopCat);if(!b.dataset.lbl)b.dataset.lbl=b.innerHTML;const n=['bunker','sound','vis'].includes(b.dataset.a)?SHOP.filter(i=>i.cat===b.dataset.a&&!owns(i)&&i.pr&&P.vor>=i.pr).length:0;b.innerHTML=b.dataset.lbl+(n?` <span class="shcnt">· ${n}</span>`:'')});$('shHint').classList.toggle('hide',shopCat==='bunker');document.querySelectorAll('#shTabs [data-cat]').forEach(b=>b.classList.toggle('on',b.dataset.cat===shopCat));
 document.querySelectorAll('#shTabs [data-cat]').forEach(b=>{const n=SHOP.filter(i=>i.cat===b.dataset.cat&&!owns(i)&&i.pr&&P.vor>=i.pr).length;b.innerHTML=b.dataset.lbl+(n?` <span class="shcnt">· ${n} kaufbar</span>`:'')});
 document.querySelectorAll('#shFilter [data-f]').forEach(b=>b.classList.toggle('on',b.dataset.f===shF));
 const items=SHOP.filter(i=>i.cat===shopCat&&(shF==='alle'||shF==='meins'&&owns(i)||shF==='kauf'&&!owns(i)&&P.vor>=(i.pr||0)&&!(i.need&&!P.own.includes(i.need)))),subs=[...new Set(items.map(i=>i.sub))];
 $('shList').innerHTML=subs.map(sb=>`<h3 class="shsub">${sb}</h3><div class="shgrid">`+items.filter(i=>i.sub===sb).map(i=>{const o=owns(i),on=i.eq?P.eq[i.eq[0]]===i.eq[1]:i.tog?!!P.eq.tog[i.tog]:false,lock=i.need&&!P.own.includes(i.need);
  const prev=on?'':`<button class="btn sm2" data-prev="${i.id}">${i.cat==='sound'?'Anhören':'Anprobieren'}</button>`;
  const act=i.perk?(o?'<span class="own">Aktiv</span>':`<button class="btn pri sm2" data-buy="${i.id}" ${P.vor<i.pr||lock?'disabled':''}>${lock?'Gesperrt':'Kaufen'}</button>`):
   !o?`<button class="btn pri sm2" data-buy="${i.id}" ${P.vor<i.pr?'disabled':''}>Kaufen</button>`:i.tog?`<button class="btn sm2 ${on?'on':''}" data-tog="${i.id}">${on?'An':'Aus'}</button>`:on?'<span class="own">Ausgerüstet</span>':`<button class="btn sm2" data-eq="${i.id}">Ausrüsten</button>`;
  return`<div class="shi ${on?'on':''} ${o?'owned':''} ${i.lux?'lux':''}">${i.lux?'<span class="luxb">LUXUS</span>':''}<div class="shart" data-art="${i.id}">${shopArt(i)}</div><b>${esc(i.n)}</b><p>${esc(i.d)}</p><div class="shrow"><span class="price">${i.pr?(o?'Gekauft':i.pr.toLocaleString('de-DE')+' Vorräte'):'Gratis'}</span>${prev}${act}</div></div>`}).join('')+'</div>').join('')||'<p class="mut" style="padding:16px 0">Hier ist gerade nichts. Probier einen anderen Filter.</p>';
 }
const openShop=()=>{SFX.tap();renderShop();show('sShop');refreshMe().then(()=>{if(!$('sShop').classList.contains('hide'))renderShop()}).catch(()=>{})};
function shopArt(i){const k=i.eq?i.eq[1]:i.tog||i.id;
 if(i.cat==='bunker'&&i.sub==='Welt'){const key='w_'+k;if(!thumbs[key])thumbs[key]=WERK.thumb({lv:{gen:2,cmd:2,lager:2,werk:2},hpf:1,gad:{abc:1},world:k,deko:{},rfr:{}},'out',300,190);return`<img alt="" src="${thumbs[key]}" style="width:100%;display:block">`}
 if(i.cat==='bunker'&&i.sub==='Deko')return`<img alt="" src="img/d_${k}.webp" style="height:100%;max-height:110px;width:auto;max-width:100%;display:block;margin:0 auto;object-fit:contain">`;
 // 1.3: Musik und Effekte mit gemaltem Bild je Gruppe, dahinter ein Schein in der Farbe des Artikels
 const col=(i.sub==='Farbthema'?{std:'#ff6a1a',toxic:'#7dff3a',eis:'#3fd0ff',neon:'#ff3fd0',gold:'#ffb800',blut:'#ff1a3a',void:'#8a5cff',diamant:'#7fe8ff'}[k]:{glut:'#ff8a2a',asche:'#9a8a80',schnee:'#e8f0ff',radio:'#7dff3a',funken:'#5fd0ff',matrix:'#3aff6a',gluehw:'#d8ff6a',gold:'#ffd24a',
  blitz:'#a8d8ff',glitch:'#ff3fd0',beben:'#c8905a',nebel:'#7dff3a',aurora:'#5fffb0',retro:'#7dff3a',scifi:'#5fd0ff',kristall:'#bff6ff',heavy:'#c8905a',symph:'#ffd24a'}[k])||'#ffb000';
 const sym={Musik:'musik','Effekt-Paket':'sfx',Partikel:'partikel',Farbthema:'thema',Effekt:'effekt'}[i.sub];
 if(sym)return`<span class="shsym" style="--ic:${col}"><img alt="" src="img/sh_${sym}.webp"></span>`;
 const ic={Deko:'⌂',Ausrüstung:'⛨'}[i.sub]||'•';
 return`<span class="shic" style="--ic:${col}">${ic}</span>`}
$('shFilter').addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(!b)return;shF=b.dataset.f;SFX.tap();renderShop()});
$('shArea').addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;SFX.tap();
 if(a==='archiv'||a==='funk'){$(a==='archiv'?'mAu':'mSp').click();let k=0;const go=()=>{const el=$(a==='archiv'?'auShop':'spShop');if(el&&el.offsetParent&&el.offsetHeight>40){el.scrollIntoView({block:'start',behavior:'smooth'});return}if(++k<25)setTimeout(go,200)};setTimeout(go,120);return}
 shopCat=a;renderShop()});
$('shTabs').addEventListener('click',e=>{const b=e.target.closest('[data-cat]');if(!b)return;shopCat=b.dataset.cat;SFX.tap();renderShop()});
/* ---------- Anprobieren: Artikel 12 s lang testen, ohne zu kaufen. Danach wird automatisch zurückgestellt. ---------- */
let tryT=null,tryEnd=0,tryIso=null,realEq=null;
function tryOn(it){endTry(true);const k=it.eq?it.eq[0]:'tog';realEq=JSON.parse(JSON.stringify(P.eq));tryEnd=Date.now()+12000;
 const pv=JSON.parse(JSON.stringify(P.eq));if(it.eq)pv[it.eq[0]]=it.eq[1];else pv.tog[it.tog]=1;
 if(it.eq&&it.eq[0]==='sfx'){SFX.preview(it.eq[1])}
 else if(it.cat==='bunker'){const st=isoSt();if(it.eq)st.world=it.eq[1];else{st.deko={...st.deko,[it.tog]:true};st.focus=it.tog;st.focusT0=performance.now()/1000+.35}
  $('tryBox').classList.remove('hide');$('tryView').classList.remove('hide');if(!tryIso)tryIso=WERK.mount($('tryCv'),{state:st,view:'out'});else{tryIso.set(st);tryIso.view('out')}$('tryView').dataset.v='out'}
 else{P.eq=pv;applyEq()}
 window.__tryEnd=endTry;$('tryBar').classList.remove('hide');$('tryName').textContent=it.n;$('tryBuy').dataset.id=it.id;$('tryBuy').classList.toggle('hide',owns(it));$('tryBuy').textContent=`Kaufen · ${it.pr.toLocaleString('de-DE')}`;$('tryBuy').disabled=P.vor<it.pr;
 clearInterval(tryT);tryT=setInterval(()=>{const s=Math.ceil((tryEnd-Date.now())/1000);$('tryLeft').textContent=s+' s';if(s<=0)endTry()},250)}
function gadgetView(id){endTry(true);const st=isoSt(),lv=Math.min(3,gl(id)+1);st.gad={...st.gad,[id]:lv};st.ihp={...(st.ihp||{}),[id]:100};st.focus=id;st.focusName=gById[id].n;st.focusLv=lv;
 $('tryBox').classList.remove('hide');if(!tryIso)tryIso=WERK.mount($('tryCv'),{state:st,view:'gad',still:true});else{tryIso.set(st);tryIso.view('gad')}$('tryView').classList.add('hide');
 $('tryBar').classList.remove('hide');$('tryName').textContent=gById[id].n+' (Stufe '+Math.min(3,gl(id)+1)+', nur Ansicht)';$('tryBuy').classList.add('hide');tryEnd=Date.now()+15000;window.__tryEnd=endTry;
 clearInterval(tryT);tryT=setInterval(()=>{const s=Math.ceil((tryEnd-Date.now())/1000);$('tryLeft').textContent=s+' s';if(s<=0)endTry(true)},250)}
function endTry(silent){window.__tryEnd=null;clearInterval(tryT);tryT=null;$('tryBar').classList.add('hide');$('tryBox').classList.add('hide');
 if(realEq){const re=realEq;realEq=null;P.eq=re;applyEq()}if(!silent&&!$('sShop').classList.contains('hide'))toast('Vorschau beendet','#888')}
$('tryStop').onclick=()=>endTry();$('tryView').onclick=()=>{if(!tryIso)return;const v=$('tryView').dataset.v==='in'?'out':'in';$('tryView').dataset.v=v;tryIso.view(v)};
$('tryBuy').onclick=async()=>{const id=$('tryBuy').dataset.id;endTry(true);try{const s=await api('api_shop',{id,action:'buy'});setState(s);SFX.coin();toast(shopById[id].n+' gekauft')}catch(e){}renderShop()};
let shBusy=false;$('shList').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||b.disabled||shBusy)return;
 if(b.dataset.prev){SFX.init();tryOn(shopById[b.dataset.prev]);return}
 const id=b.dataset.buy||b.dataset.eq||b.dataset.tog,action=b.dataset.buy?'buy':b.dataset.eq?'equip':'toggle';if(!id)return;shBusy=true;b.disabled=true;
 try{const s=await api('api_shop',{id,action});setState(s);if(action==='buy'){SFX.coin();toast(shopById[id].n+' gekauft')}else SFX.tap()}catch(err){}finally{shBusy=false;renderShop()}});

/* ---------- Spiel ---------- */
const G={mode:'',deck:[],i:-1,sel:-1,stop:-1,locked:false,res:[],rev:-1,streak:0,zhits:0,doom:0,coreStart:100,done:false,fell:false};
let pid='';try{pid=localStorage.getItem('dk_pid')||''}catch(e){}if(!pid){pid='p'+Math.random().toString(36).slice(2,10);try{localStorage.setItem('dk_pid',pid)}catch(e){}}
const shuffle=a=>{a=a.slice();for(let k=a.length-1;k>0;k--){const j=Math.floor(Math.random()*(k+1));[a[k],a[j]]=[a[j],a[k]]}return a};
const NEAR=new Set(['0-1','1-2','1-3','0-3','2-4','4-5','3-5']),near=(a,b)=>NEAR.has(Math.min(a,b)+'-'+Math.max(a,b));
/* Tierliste + Zeitstrahl: alle Akten der Runde bleiben sichtbar */
function chipHTML(id,i,cls,drag,extra=''){const c=byId[id];return`<span class="chp ${cls}" ${drag?'data-tok="1"':''} title="${esc(c.t)}"><span class="ci">${foto(tyOf(i))}</span><i class="no">${i+1}</i><b>${esc(c.t)}</b>${extra}</span>`}
function pinHTML(big,drag,cls=''){return`<span class="pin big ${cls}" ${drag?'data-hg="1"':''}><span class="ci">${foto(G.curTy)}</span><i class="no">${G.i+1}</i></span>`}
const exTag=(cls,et)=>cls&&cls!=='ok'&&et!=null?`<em class="xp" style="background:${T[et].c}">${T[et].k}</em>`:'';
function renderTiers(rv){const tl=$('tiers');tl.classList.toggle('lock',G.locked);const past=G.res.filter(r=>r.i!==G.i);
 tl.innerHTML=T.map((t,k)=>{const tags=rv&&rv.tags[k]||'',pct=rv&&rv.pct?rv.pct[k]:null;
  const chips=past.filter(r=>r.me===k).map(r=>chipHTML(r.id,r.i,r.cls,false,exTag(r.cls,r.et))).join('')+(G.sel===k?chipHTML(G.deck[G.i],G.i,'cur '+(G.curCls||''),!G.locked,exTag(G.curCls,G.curEt)):'');
  return`<div class="tier ${G.sel===k?'sel':''} ${!rv&&G.sel>=0&&G.sel!==k&&near(G.sel,k)?'nb':''} ${rv&&rv.ex===k?'exp':''}" style="--c:${t.c}" data-t="${k}" role="button" tabindex="0" aria-label="${t.k}: ${t.n}. ${t.d}">
  <div class="tlab"><span>${t.k}</span><small>${t.n}</small></div>
  <div class="tz">${pct!=null?`<span class="bar" style="width:${pct}%;background:${t.c}"></span><span class="pct">${pct}%</span>`:''}${chips?`<div class="chips">${chips}</div>`:`<span class="d">${t.d}</span>`}${tags?`<span class="tags">${tags}</span>`:''}</div></div>`}).join('')}
function renderTray(){const ak=$('akte');ak.classList.toggle('canDrag',!G.locked);$('grab').textContent=G.locked?'':G.sel<0?(matchMedia('(pointer:coarse)').matches?'Akte gedrückt halten und in die Tierliste ziehen':'Akte packen und in die Tierliste ziehen'):'Eingeordnet. Zum Ändern nochmal ziehen.'}
function renderTL(rv){$('tl').classList.toggle('active',G.sel>=0&&!G.locked&&G.stop<0);$('tl').classList.toggle('lock',G.locked);const past=G.res.filter(r=>r.i!==G.i);
 $('stops').innerHTML=TL.map((s,k)=>{const pins=past.filter(r=>r.ms===k).map(r=>`<i class="pin ${r.scls||''}" style="--pc:${T[r.me>=0?r.me:5].c}" title="${esc(byId[r.id].t)}">${r.i+1}</i>`).join('')+(G.stop===k?pinHTML(true,!G.locked,G.curS||''):'');
  return`<div class="stop ${G.stop===k?'sel':''} ${rv&&rv.ex===k?'exp':''}" data-s="${k}" role="button" tabindex="0" aria-label="${s[0]}: ${s[1]}"><div class="pins">${pins}</div><div class="drow" style="--lc:${TLC[k]}"><span class="dot"></span></div><b>${s[0]}</b><small>${s[1]}</small>${rv&&rv.tags&&rv.tags[k]?`<span class="tags">${rv.tags[k]}</span>`:''}</div>`}).join('');
 $('hgTray').innerHTML=G.stop<0&&G.sel>=0&&!G.locked?pinHTML(true,true)+'<span class="hint">Zieh die Akte auf den Zeitpunkt, ab dem sie realistisch wird</span>':''}
function setTier(k){if(G.locked)return;const first=G.sel<0;G.sel=k;SFX.snap();renderTiers();renderTray();renderTL();checkReady();const row=$('tiers').querySelector(`[data-t="${k}"]`);if(row){row.classList.add('pop');const ch=row.querySelector('.chp.cur');if(ch)ch.classList.add('land')}
 if(first&&innerWidth<900)setTimeout(()=>$('tl').scrollIntoView({behavior:RM?'auto':'smooth',block:'center'}),350)}
function setStop(k){if(G.locked||G.sel<0)return;G.stop=k;SFX.snap();renderTL();checkReady();const p=$('stops').querySelector('.pin.big');if(p)p.classList.add('land')}
function checkReady(){const r=G.sel>=0&&G.stop>=0&&!G.locked;$('bLock').disabled=!r;$('bLock').classList.toggle('ready',r);$('wait').textContent=G.locked?$('wait').textContent:G.sel<0?'Schritt 1: Akte in die Tierliste ziehen.':G.stop<0?'Schritt 2: Akte auf den Zeitstrahl ziehen.':'Alles bereit. Bestätigen!'}
let drag=null,pend=null;
function startDrag(hg,x,y,src){if(G.locked)return;SFX.init();SFX.pick();const gh=document.createElement('div');gh.className='ghost '+(hg?'gpin':'gchip');gh.innerHTML=hg?pinHTML(true,false):chipHTML(G.deck[G.i],G.i,'big',false);
 document.body.appendChild(gh);if(src)src.classList.add('dragging');document.body.classList.add('dragmode');drag={gh,src,isHg:hg,ox:hg?28:80,oy:hg?28:40,over:null,x,y};moveG(x,y);requestAnimationFrame(autoScroll);try{navigator.vibrate&&navigator.vibrate(12)}catch(e){}}
document.addEventListener('pointerdown',e=>{if(G.locked||$('sPlay').classList.contains('hide'))return;const tk=e.target.closest('[data-tok],[data-hg]');
 if(tk){e.preventDefault();startDrag(!!tk.dataset.hg,e.clientX,e.clientY,tk);return}
 if(e.target.closest('#akte')){if(e.pointerType==='mouse'){e.preventDefault();pend={x:e.clientX,y:e.clientY,mouse:true}}else{pend={x:e.clientX,y:e.clientY,tm:setTimeout(()=>{if(pend){const p=pend;pend=null;startDrag(false,p.x,p.y,null)}},160)}}}});
function autoScroll(){if(!drag)return;const m=90,y=drag.y;let v=0;if(y<m)v=-Math.ceil((m-y)/5);else if(y>innerHeight-m)v=Math.ceil((y-innerHeight+m)/5);if(v){scrollBy(0,v);moveG(drag.x,drag.y)}requestAnimationFrame(autoScroll)}
function moveG(x,y){if(!drag)return;drag.x=x;drag.y=y;drag.gh.style.transform=`translate(${x-drag.ox}px,${y-drag.oy}px) rotate(${drag.isHg?0:-5}deg)`;drag.gh.style.visibility='hidden';const el=document.elementFromPoint(x,y);drag.gh.style.visibility='';
 const tg=el&&el.closest(drag.isHg?'[data-s]':'[data-t]');if(drag.over&&drag.over!==tg)drag.over.classList.remove('hover');if(tg&&tg!==drag.over){tg.classList.add('hover');SFX.tap()}drag.over=tg}
document.addEventListener('pointermove',e=>{if(pend){const d=Math.hypot(e.clientX-pend.x,e.clientY-pend.y);if(pend.mouse){if(d>5){const p=pend;pend=null;startDrag(false,e.clientX,e.clientY,null)}}else if(d>9){clearTimeout(pend.tm);pend=null}}if(drag){e.preventDefault();moveG(e.clientX,e.clientY)}},{passive:false});
document.addEventListener('touchmove',e=>{if(drag)e.preventDefault()},{passive:false});
$('akte').addEventListener('contextmenu',e=>{if(!G.locked)e.preventDefault()});
function endDrag(){if(pend){clearTimeout(pend.tm);pend=null}if(!drag)return;const d=drag;drag=null;d.gh.remove();document.body.classList.remove('dragmode');if(d.src)d.src.classList.remove('dragging');if(d.over){d.over.classList.remove('hover');d.isHg?setStop(+d.over.dataset.s):setTier(+d.over.dataset.t)}}
document.addEventListener('pointerup',endDrag);document.addEventListener('pointercancel',endDrag);
$('tiers').addEventListener('click',e=>{const r=e.target.closest('[data-t]');if(r&&!e.target.closest('[data-tok]'))setTier(+r.dataset.t)});
$('tiers').addEventListener('keydown',e=>{const r=e.target.closest('[data-t]');if(r&&(e.key==='Enter'||e.key===' ')){e.preventDefault();setTier(+r.dataset.t)}});
$('stops').addEventListener('click',e=>{const r=e.target.closest('[data-s]');if(r)setStop(+r.dataset.s)});
$('stops').addEventListener('keydown',e=>{const r=e.target.closest('[data-s]');if(r&&(e.key==='Enter'||e.key===' ')){e.preventDefault();setStop(+r.dataset.s)}});
const ACOST=[0,2,4],acost=r=>r===2&&G.mode==='solo'&&G.gear&&G.gear.some(g=>g.id==='tesla'&&g.armed)?0:G.world?(r===1&&G.world.v<=0?3:r===2&&G.world.r<=0?5:ACOST[r]):ACOST[r],WN={v:'Versorgung',s:'Strom',r:'Ruhe'},wTxt=w=>['v','s','r'].map(k=>`<span style="color:${w[k]<=0?'#ff3b3b':w[k]===1?'#ffd23f':'inherit'}">${WN[k]} ${w[k]}</span>`).join(' · '),enNow=()=>G.energy==null?16:G.energy,HM=()=>(MR&&MR.hpMax)||100,pc=hp=>hp*100/HM();
function renderPrep(){const solo=G.mode==='solo'||G.mode==='multi'&&!G.nf&&!G.out;$('prep').classList.toggle('hide',!solo);$('enHud').classList.toggle('hide',!solo);if(!solo){$('alv').className='alv';return}
 const e=enNow();document.querySelectorAll('#prep .pbtn').forEach(b=>{const r=+b.dataset.r;b.classList.toggle('on',r===G.react);b.disabled=G.locked||acost(r)>e;if(r>0){const sm=b.querySelector('small');if(sm)sm.textContent=`${acost(r)} Energie · ${r===1?'halber Schaden':'nur 10 % Schaden'}`}});
 const w=G.world,ph=w&&G.path&&G.path.phases?G.path.phases[G.i]:'';$('enTxt').innerHTML=(w&&G.path&&G.mode==='solo'?`· ${esc(G.path.name)}${ph?' · '+esc(ph):''} `:'')+`· Energie ${e} / ${G.emax||16}`+(w?' · '+wTxt(w):'');$('enHud').textContent='⚡ '+e;$('alv').className='alv'+(G.react?' al'+G.react:'');renderGear()}
document.querySelectorAll('#prep .pbtn').forEach(b=>b.onclick=()=>{const r=+b.dataset.r;if(G.locked||acost(r)>enNow())return;G.react=r;if(r===2)SFX.alarm();else SFX.tap();renderPrep()});
function hud(){$('pips').innerHTML=G.mode==='multi'?`<span class="sm" style="color:var(--haz);font-weight:800">AKTE ${G.i+1} / ${(MR&&MR.len)||12}${G.path&&G.path.phases&&G.path.phases[G.i]?' · '+esc(G.path.phases[G.i]):''}${MR&&MR.pressure?` · Endzeit-Druck +${MR.pressure}`:''}${(G.nf||G.out)&&G.world?' · '+wTxt(G.world):''}</span>`:G.deck.map((_,k)=>`<i class="${k<G.i?'done':k===G.i?'on':''}"></i>`).join('');const tot=G.res.reduce((a,r)=>a+r.p,0);$('score').textContent=tot.toLocaleString('de-DE');
 $('combo').textContent=G.streak>=3?'Combo ×1,5':G.streak?`Serie ${G.streak}`:'';const cv=G.mode==='multi'?pc(G.mhp):hpf()*100;$('hpBar').style.width=Math.max(0,cv)+'%';$('hpTxt').textContent=G.mode==='multi'?Math.round(G.mhp)+' HP':Math.round(hpNow())+' HP';topbar();$('cSec').textContent=Math.max(0,Math.round(300*(1-G.doom)));$('cSec').parentElement.classList.toggle('hide',G.mode==='multi')}
function loadCard(){if(G.i===0||!$('tick').textContent)ticker();const c=byId[G.deck[G.i]];Object.assign(G,{sel:-1,stop:-1,react:0,locked:!!G.out,curCls:null,curEt:null,curS:null,curTy:null});$('camBox').classList.remove('al1','al2');G.doom=Math.min(.97,Math.min(1,G.i/(G.mode==='multi'?10:G.deck.length||N))*.5+G.res.reduce((a,r)=>a+DOOM[r.et],0));setDoom(G.doom);
 $('art').innerHTML=foto();$('art').classList.remove('dev');$('stampBox').innerHTML='';$('akteNr').textContent=`AKTE ${String(G.i+1).padStart(2,'0')} / ${G.mode==='multi'?(MR&&MR.len)||12:G.deck.length||N}`;$('ty').textContent='verdeckt';$('ty').classList.add('hid');
 $('def').textContent=G.mode==='multi'&&G.nf?'NOTFUNK · weiter einordnen, jeder Punkt zählt':'';$('def').classList.toggle('hide',!(G.mode==='multi'&&G.nf));$('ttl').textContent=c.t;$('txt').textContent=c.txt;
 ['res','cam','expl'].forEach(i=>$(i).classList.add('hide'));if(G.mode!=='multi'){$('arena').classList.add('hide');$('chat').classList.add('hide')}else{$('arHit').innerHTML='';renderArena()}$('bLock').classList.toggle('hide',!!G.out);$('bReveal').classList.add('hide');renderTiers();renderTray();renderTL();checkReady();renderPrep();hud();show('sPlay');
 if(G.out){$('bLock').classList.add('hide');$('wait').textContent='Zuschauer-Modus: Deine Basis ist zerstört. Du siehst die Einordnungen der anderen.'}const ak=$('akte');ak.classList.remove('flip');void ak.offsetWidth;ak.classList.add('flip');SFX.whoosh(.5);scrollTo({top:0,behavior:'auto'})}
/* Schaden & Aufdecken: alle Zahlen kommen vom Server */
let camIso=null,endIso=null;
async function countUp(el,to){if(RM||G.skip){el.textContent='+'+to;return}for(let k=0;k<=12;k++){if(G.skip){el.textContent='+'+to;return}el.textContent='+'+Math.round(to*k/12);if(k%3===0)SFX.tap();await wait(35)}}
function cam(){if(!camIso){$('camBox').innerHTML='<canvas class="isoc" id="camCv"></canvas>';camIso=WERK.mount($('camCv'),{state:isoSt(),view:'out',still:false})}return camIso}
function isoOf(bkP,o){const cur=P;P=bkP;try{return isoSt(o)}finally{P=cur}}
const clsOf=(t,s,et,es)=>t==null||t<0?['none','none']:[t===et?'ok':near(t,et)?'near':'off',Math.abs(s-es)===0?'ok':Math.abs(s-es)===1?'near':'off'];
function revealBoard(c,o){G.curCls=o.cls;G.curEt=o.et;G.curS=o.scls;
 if(o.voted){const st=o.cls==='ok'?['BESTÄTIGT','#5fe08a']:o.cls==='near'?['KNAPP','#ffd23f']:['DANEBEN','#ff3b3b'];$('stampBox').innerHTML=`<div class="stampx" style="color:${st[1]};border-color:${st[1]}">${st[0]}</div>`;SFX.stamp()}
 if(o.et===0){flash(.5);shake()}
 const cm=o.cm||{},n=+cm.n||0,pct=n?(cm.cnt||[]).map(x=>Math.round(x/n*100)):null,tags=['','','','','',''];tags[o.tier]+='<em class="ex">EXPERTEN</em>';if(o.flip)tags[o.et]+='<em class="cm">COMMUNITY</em>';
 (o.others||[]).forEach(x=>{if(x.t>=0&&x.t<6)tags[x.t]+=`<em style="background:${x.c}">${esc(x.n)}</em>`});renderTiers({ex:o.et,tags,pct});
 const stags=['','','','','','',''];stags[o.es]+='<em class="ex">WERTUNG</em>';(o.others||[]).forEach(x=>{if(x.s>=0&&x.s<7)stags[x.s]+=`<em style="background:${x.c}">${esc(x.n)}</em>`});renderTL({ex:o.es,tags:stags});
 $('cm').textContent=n?`Community: ${n} Einordnung${n>1?'en':''}${n<20?' · ab 20 zählt sie mit':''}${o.flip?' · Die Community hat die Wertung gekippt!':''}.`:'Noch keine Community-Einordnungen. Du bist unter den Ersten.'}
function explain(o,es){$('why').textContent=o.why||'';$('zex').innerHTML=`<b>Zeitpunkt laut Wertung:</b> ${esc(TL[es][0])} · ${esc(TL[es][1])}`;$('help').textContent=o.help||'';$('src').textContent=o.src?'Quellen: '+o.src:'';$('expl').classList.remove('hide')}
/* Kategorie erst nach der Auswertung zeigen (kommt vom Server) */
function showCat(ty,sp){if(!ty)return;$('ty').textContent=TY[ty]||ty;$('ty').classList.remove('hid');if(G.curTy!==ty){G.curTy=ty;const a=$('art');a.innerHTML=foto(ty);a.classList.remove('dev');void a.offsetWidth;a.classList.add('dev');document.querySelectorAll('#sPlay .chp.cur .ci,#sPlay .pin.big .ci').forEach(e=>e.innerHTML=foto(ty))}if(G.mode==='multi')return;const ms=GADS.filter(g=>g.ty&&g.ty.includes(ty)&&gl(g.id));
 $('def').textContent=rl('cmd')>=2?`Bedrohungsanalyse: ${Math.round((sp>0?+sp:protFor(ty))*100)} % Schutz${gl('schild')?' + Schild':''}`:ms.length?'Schutz: '+ms.map(g=>g.n).join(', '):'Kein passendes Gadget';$('def').classList.remove('hide')}
function lockUI(){G.rev=G.i;G.locked=true;$('bLock').classList.add('hide');$('bReveal').classList.add('hide');$('wait').textContent=''}

async function revealSolo(R,before){const c=byId[G.deck[G.i]];lockUI();if(R.energy!=null)G.energy=R.energy;if(R.world)G.world=R.world;G.dec=R.dec||null;if(R.gear)G.gear=R.gear;G.react=R.r==null?G.react:R.r;renderPrep();G.skip=false;const sk=()=>{if(G.i>0)G.skip=true};$('sPlay').addEventListener('pointerdown',sk);if(G.i>0)$('wait').textContent='Tippen überspringt die Animation.';if(R.r)$('camBox').classList.add('al'+R.r);
 revealBoard(c,{cls:R.cls,scls:R.scls,et:R.et,es:R.es,flip:R.flip,tier:R.tier,cm:R.cm,voted:true});showCat(R.ty,R.prot);
 $('res').classList.remove('hide');$('brk').innerHTML=(R.gearUsed&&R.gearUsed.length?`<span style="color:#5fe08a">Geräte: ${R.gearUsed.map(g=>GEARD[g]?GEARD[g][0]:g).join(', ')}</span>`:'')+(R.folge?`<span style="color:#ff7a1a">Folge: ${esc(R.folge.name)} −1</span>`:'')+(R.calm?'<span style="color:#ff7a1a">Unnötiger Alarm: Ruhe −1</span>':'')+`<span>Stufe +${R.tp}</span><span>Zeit +${R.zp}</span>${R.mult>1?'<span>Combo ×1,5</span>':''}${R.r!=null?`<span>Energie ${R.back?'+'+R.back:'±0'}${R.cost?' (−'+R.cost+' eingesetzt)':''}</span>`:''}`;await countUp($('pts'),R.p);if(!R.threat&&R.cost)toast(R.r===2?'Vollalarm wegen einer harmlosen Akte. Der Nachbarbunker lacht schon.':'Vorsorge war hier unnötig: keine echte Gefahr.','#ffb000');
 if(R.threat){$('cam').classList.remove('hide');const ci=cam();ci.set(isoOf(before));ci.view('out');$('camT').textContent='Einschlag!';$('hit').innerHTML='';if(innerWidth<900)$('cam').scrollIntoView({behavior:RM?'auto':'smooth',block:'center'});
  const def=R.base===0||R.blocked,kind=R.panic?'static':BK.kindOf(c.id,R.ty);if(!G.skip)await wait(350);await ci.hit(kind,def,def?[]:[{id:'kern',d:R.dmg},...R.rooms]);
  ci.set(isoSt());if(R.heal){ci.heal();ci.text('+'+R.heal+' HP','#5fe08a')}if(R.rooms.some(h=>h.dead)){SFX.crumble();toast('Ausgefallen: '+R.rooms.filter(h=>h.dead).map(h=>ROOMS[h.id].n).join(', '),'#ff3b3b')}topbar();
  $('camT').textContent=def?'Abgewehrt':'Schadensbericht';$('hit').className='hit'+(def?' def':'');
  $('hit').innerHTML=R.blocked?`<b>Tesla-Turm fängt den Treffer ab!</b>`:R.base===0?`<b>Kein Schaden.</b>`:
   `<b>Bunker −${R.dmg} HP</b><span class="sm mut"> · ${R.rooms.map(h=>`${ROOMS[h.id].n} ${h.dead?'AUSGEFALLEN':'−'+h.d}`).join(' · ')}${R.prot?` · Gadgets fingen ${Math.round(R.prot*100)} % ab`:' · Kein passendes Gadget'}${R.heal?` · Reparaturbot +${R.heal}`:''}${R.r===2?' · Vollalarm: nur 10 % Schaden':R.r===1?' · Vorsorge: halber Schaden':R.r===0?' · Normalbetrieb: voller Schaden':''}</span>${(R.items||[]).length?`<div class="ilist">${itemsTxt(R.items)}</div>`:''}`;
  (R.items||[]).forEach((it,k)=>setTimeout(()=>ci.text((ITEMS[it.id]||{n:it.id}).n+(it.st===3?' ZERSTÖRT':' beschädigt'),ISTC[it.st]),300+k*500))}
 G.res.push({i:G.i,id:c.id,ty:R.ty,p:R.p,et:R.et,me:R.t,ms:R.s,es:R.es,cls:R.cls,scls:R.scls,core:R.dmg});hud();
 G.doom=Math.min(.97,G.doom+DOOM[R.et]);setDoom(G.doom);explain(R,R.es);
 $('sPlay').removeEventListener('pointerdown',sk);G.skip=false;if(G.i>0&&$('wait').textContent==='Tippen überspringt die Animation.')$('wait').textContent='';
 if(R.fell){G.fell=true;$('bNext2').textContent='Bunker bricht zusammen …';SFX.alarm()}else $('bNext2').textContent=G.i<G.deck.length-1?'Nächste Akte':'Zum Ergebnis';$('bNext2').classList.remove('hide')}

function typeOf(){const v=G.res.filter(r=>r.me>=0);const n=v.length||1;const sev=t=>[5,4,2,3,1,0][t];const m=v.reduce((a,r)=>a+sev(r.me)-sev(r.et),0)/n;
 if(m>.8)return['Schwarzseher','Du hältst Bedrohungen im Schnitt für schlimmer, als die Experten sie einschätzen. Das Internet hat dich gut im Griff.'];
 if(m<-.8)return['Optimist','Du schätzt Risiken im Schnitt harmloser ein als die Experten. Entspannt, aber manches ist realer als gedacht.'];
 return['Realist','Deine Einordnungen liegen nah an denen der Experten. Weder Panik noch Verharmlosung.']}
function endArt(st){if(!endIso){$('eArt').innerHTML='<canvas class="isoc" id="endCv"></canvas>';endIso=WERK.mount($('endCv'),{state:st,view:'out',onEnter:()=>{mLeave(true);renderBunker()}})}else endIso.set(st)}
async function finish(){if(G.mode==='multi')return renderEndMulti();if(G.done)return renderEnd();
 $('bNext2').disabled=true;try{const S=await api('api_solo_finish',{run:G.run});G.sum=S;G.done=true;setState(S.state);renderEnd();if(G.week)loadWeek()}catch(e){}finally{$('bNext2').disabled=false}}
const fmtV=n=>Math.round(Math.abs(+n||0)).toLocaleString('de-DE');
/* Abrechnung: verdient / Lager voll / Verluste / tatsächliche Veränderung */
function abrechnung(a){const g=a.gain!=null?+a.gain:a.earn-a.lostCap-a.loss,rows=[['Verdient','+'+fmtV(a.earn),a.bonus?a.bonusTxt||`inkl. ${fmtV(a.bonus)} Überlebensbonus`:''],['Lager voll','−'+fmtV(a.lostCap),a.lostCap?'passte nicht mehr ins Lager':''],['Verluste','−'+fmtV(a.loss),a.loss?a.lossWhy:''],['Tatsächlich',(g<0?'−':'+')+fmtV(g),a.after==null?'':'Vorräte jetzt: '+fmtV(a.after)]];
 return`<table class="abr" aria-label="Abrechnung der Vorräte">${rows.map((r,i)=>`<tr class="${i===3?'sum':''}${i===1&&a.lostCap||i===2&&a.loss?' neg':''}"><td>${r[0]}${r[2]?`<small class="abn">${esc(r[2])}</small>`:''}</td><td>${r[1]}</td><td>${esc(r[2])}</td></tr>`).join('')}</table>`}
function renderEnd(){const S=G.sum,tot=S.tot,surv=S.surv;setDoom(surv?.45:1);$('scrbg').dataset.end=surv?'ok':'ko';$('eHead').textContent=surv?'ÜBERLEBT':'BUNKER ZERSTÖRT';$('eHead').style.color=surv?'#fff':'#ff3b3b';
 const col=S.col||{},hurt=(col.hurt||[]).map(g=>(gById[g.id]||{n:g.id}).n);
 $('eSub').textContent=(G.nacht?(surv?'Die letzte Nacht ist überstanden. Öffne den Orden. ':'Die letzte Nacht hat dich besiegt. Morgen darfst du es noch einmal versuchen. '):'')+(surv?`Dein Bunker hält mit ${Math.round(hpNow())} von ${maxHP()} HP.`:`Die Lebenspunkte sind auf 0 gefallen. Deine Räume und deine gesparten Vorräte bleiben. Dafür entfallen der Überlebensbonus und die Hälfte der Belohnung${hurt.length?'. Beschädigt (im Bunker günstig reparierbar): '+hurt.join(', '):''}.`);
 endArt(isoSt({dead:!surv}));if(!surv)setTimeout(()=>endArt(isoSt()),4000);$('eTotal').textContent=tot.toLocaleString('de-DE')+' Punkte';const[t,d]=typeOf();$('eType').textContent='Dein Risiko-Typ: '+t;$('eTypeD').textContent=d;
 $('eBadges').innerHTML=(S.surv&&S.energy!=null?`<p class="sm" style="margin:6px 0 0">Restenergie: ${S.energy} × 10 = <b>+${S.energyPts||0} Punkte</b>${S.energy?'':' (alles eingesetzt)'}</p>`:'')+abrechnung({earn:(+S.earn||0)+(+S.bonus||0),bonus:+S.bonus||0,lostCap:+S.lostCap||0,loss:+S.penalty||0,lossWhy:'Zusammenbruch: halbe Belohnung',gain:S.gain,after:S.vorAfter})+((S.newBadges||[]).length?`<p class="sm" style="color:var(--haz)">Neue Abzeichen: ${S.newBadges.map(b=>esc((BADGES.find(x=>x[0]===b)||[0,b])[1])).join(', ')}</p>`:'');
 $('eList').innerHTML=G.res.map(r=>`<div><span>${r.i+1}. ${esc(byId[r.id].t)} <span class="mut sm">(${r.me>=0?T[r.me].k:'–'} → ${T[r.et].k})</span></span><b>+${r.p}</b></div>`).join('');$('eBoard').innerHTML='';
 $('chat2').classList.add('hide');$('eAgain').classList.remove('hide');show('sEnd');topbar();if(!surv){SFX.boom(1.4);shake();flash(.6)}else SFX.coin()}

// 1.1: Gerätewahl vor der Partie (bis zu 3 eigene, nicht zerstörte Geräte)
const GEARD={sensor:['Sensor','Zeigt einmal, ob die Meldung eine echte Gefahr ist.'],funk:['Funkgerät','Zeigt einmal, wie die anderen eingeschätzt haben.'],wasser:['Wasseraufbereitung','Versorgung +1.'],akku:['Akkubank','+3 Energie.'],repbot:['Reparatur-Bot','Heilt einmal 30 HP.'],schild:['Schild','Fängt bei einer Meldung die Hälfte des Treffers ab.'],abc:['ABC-Filter','Halbiert bei einer Meldung einen Bio- oder Atom-Treffer.'],tesla:['Tesla-Turm','Einmal Vollalarm ohne Energie.'],faraday:['Faraday-Käfig','Strom fällt in dieser Partie nicht unter 1.'],notstrom:['Notstrom-Diesel','Geräte laufen auch bei Strom 0.']};
const gearOk=()=>Object.keys(GEARD).filter(id=>gl(id)>0&&iSt(ihp(id))<3);
function soloGo(mode){if(mode!=='woche'&&mode!=='nacht')mode='';const ok=gearOk();if(!ok.length)return startSolo([],mode);let pick=[];try{pick=JSON.parse(localStorage.getItem('ez_gear')||'[]').filter(g=>ok.includes(g)).slice(0,3)}catch(e){}
 const draw=()=>{$('gearList').innerHTML=ok.map(id=>`<button type="button" class="pbtn gpb${pick.includes(id)?' on':''}" data-g="${id}">${gIcon(id)}<b>${GEARD[id][0]}${gl(id)>=3&&!['faraday','notstrom'].includes(id)?' ×2':''}</b><small>${GEARD[id][1]}</small></button>`).join('');$('gearCnt').textContent=`${pick.length} / 3 gewählt`;
  $('gearList').querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{const g=b.dataset.g;if(pick.includes(g))pick=pick.filter(x=>x!==g);else if(pick.length<3)pick.push(g);else{toast('Höchstens 3 Geräte.','#ffd23f');return}SFX.tap();draw()})};
 draw();$('gearOv').classList.remove('hide');$('gearGo').onclick=()=>{$('gearOv').classList.add('hide');try{localStorage.setItem('ez_gear',JSON.stringify(pick))}catch(e){}startSolo(pick,mode)};$('gearX').onclick=()=>$('gearOv').classList.add('hide')}
function renderGear(){const box=$('gearBar');const on=G.mode==='solo'&&G.gear&&G.gear.length;box.classList.toggle('hide',!on);if(!on)return;const dark=G.world&&G.world.s<=0&&!G.gear.some(g=>g.id==='notstrom');
 box.innerHTML=`<p class="sm mut" style="margin:8px 0 4px">Geräte${dark?' · <span style="color:#ff3b3b">kein Strom, gesperrt</span>':''}</p><div class="preps">`+G.gear.map(g=>g.a==='pass'?`<button type="button" class="pbtn" disabled><b>${esc(g.n)}</b><small>wirkt von selbst</small></button>`:`<button type="button" class="pbtn${g.armed?' on':''}" data-u="${g.id}" ${G.locked||G.gearBusy||g.left<1||g.armed||g.here||dark?'disabled':''}><b>${esc(g.n)}</b><small>${g.armed?'bereit für diese Meldung':(g.left>0?g.left+'× · ':'verbraucht · ')+esc(g.d)}</small></button>`).join('')+'</div>';
 box.querySelectorAll('[data-u]').forEach(b=>b.onclick=()=>useGear(b.dataset.u))}
async function useGear(g){if(G.gearBusy||G.locked)return;const run=G.run,idx=G.i;G.gearBusy=true;renderGear();try{const r=await api('api_solo_gear',{run,idx,g});if(G.run!==run||G.i!==idx||G.locked)return;setState(r.state);G.gear=r.gear;G.energy=r.energy;if(r.world)G.world=r.world;SFX.tap();if(r.dup){renderPrep();return}
 const T=['S','A','B','C','D','F'];let m=r.n+': ';if(r.threat!=null)m+=r.threat?'Das ist eine echte Gefahr!':'Keine echte Gefahr.';else if(r.cnt){const tot=r.cnt.reduce((a,b)=>a+(+b),0);m+=tot?r.cnt.map((c,k)=>[k,c]).sort((a,b)=>b[1]-a[1]).slice(0,2).map(([k,c])=>`${T[k]} ${Math.round(c*100/tot)} %`).join(' · ')+` (${tot} Stimmen)`:'Noch keine Stimmen.'}
 else if(r.v!=null)m+=r.v?'Versorgung +1.':'Versorgung ist schon voll.';else if(r.energyGain!=null)m+=r.energyGain?`+${r.energyGain} Energie.`:'Energie ist schon voll.';else if(r.heal!=null)m+=`+${r.heal} HP.`;else if(r.armed)m+='für diese Meldung bereit.';
 toast(m,'#5fe08a');renderPrep();hud()}catch(e){}finally{G.gearBusy=false;if(G.run===run)renderGear()}}
async function startSolo(gear,mode){if(G.starting)return;G.starting=true;$('bWeek').disabled=true;if(!Array.isArray(gear))gear=[];SFX.init();mLeave(true);$('vs').classList.add('hide');const b=$('bSolo');b.disabled=true;
 try{const r=await api('api_solo_start',mode==='woche'?{gear,mode,...(WK&&WK.week?{week:WK.week}:{})}:mode==='nacht'?{gear,mode}:{gear});setState(r.state);if(r.nachgeholt)toast('Dein Bunker war in der letzten Runde zusammengebrochen. Die Strafe wurde jetzt verrechnet.','#ff3b3b');Object.assign(G,{nacht:!!r.nacht,week:r.week||null,gear:r.gear||[],world:r.world||null,path:r.path||null,dec:null,energy:r.energy==null?16:r.energy,emax:r.energyMax||16,react:0,out:false,mhp:100,mode:'solo',run:r.run,deck:r.deck.filter(i=>byId[i]),i:0,res:[],rev:-1,streak:0,zhits:0,doom:0,done:false,fell:false,sum:null});loadCard();if(G.path)toast(G.nacht?`Abschlussprüfung. ${G.path.intro}`:G.week?`Krise der Woche: ${G.path.name}. ${G.week.counts?'Dieser Versuch zählt für die Wochenliste.':'Übungsrunde, zählt nicht für die Wochenliste.'}`:`Krisenjahr: ${G.path.name}. ${G.path.intro}`,'#ffd23f')}catch(e){if(mode==='woche')loadWeek()}finally{b.disabled=false;G.starting=false;$('bWeek').disabled=false}}
$('bLock').onclick=async()=>{if(G.sel<0||G.stop<0||G.locked||G.gearBusy)return;G.locked=true;$('bLock').disabled=true;renderTiers();renderTL();renderTray();renderPrep();SFX.snap();
 if(G.mode==='solo'){const before=JSON.parse(JSON.stringify(P));try{const r=await api('api_solo_answer',{run:G.run,idx:G.i,t:G.sel,s:G.stop,r:G.react});setState(r.state);await revealSolo(r.result,before)}catch(e){G.locked=false;$('bLock').disabled=false;renderTiers();renderTL();renderTray();checkReady();renderPrep()}}
 else{$('wait').textContent='Eingeloggt. Warte auf die anderen …';try{mApply(await api('api_room_vote',{code:mCode,idx:G.i,t:G.sel,s:G.stop,r:G.react}))}catch(e){G.locked=false;$('bLock').disabled=false;renderPrep();checkReady()}}};
$('bNext2').onclick=async()=>{SFX.tap();if(G.mode==='multi'){if(!MR)return;$('bNext2').disabled=true;try{mApply(await api('api_room_next',{code:mCode,idx:G.i}))}catch(e){}finally{$('bNext2').disabled=false}return}
 if(G.fell){finish();return}if(G.dec){showDec();return}if(G.i<G.deck.length-1){G.i++;loadCard()}else finish()};
function showDec(){const d=G.dec;$('decSub').classList.add('hide');$('decInfo').classList.add('hide');$('decY').disabled=$('decN').disabled=false;$('decQ').textContent=d.q;$('decY').textContent='Ja · '+d.yesTxt;$('decOv').classList.remove('hide');$('decY').focus()}
async function decide(yes){const run=G.run;$('decY').disabled=$('decN').disabled=true;SFX.tap();try{const r=await api('api_solo_decide',{run,yes,after:G.dec&&G.dec.after});if(G.run!==run)return;G.world=r.world;G.dec=r.dec||null;if(G.dec){showDec();return}$('decOv').classList.add('hide');if(r.dup)yes=false;if(yes)toast('Entschieden: '+['v','s','r'].map(k=>`${WN[k]} ${r.world[k]}`).join(' · '),'#ffd23f');if(G.i<G.deck.length-1){G.i++;loadCard()}else finish()}catch(e){}finally{$('decY').disabled=$('decN').disabled=false}}
$('decY').onclick=()=>G.mode==='multi'?mDecide(true):decide(true);$('decN').onclick=()=>G.mode==='multi'?mDecide(false):decide(false);
$('bSolo').onclick=()=>soloGo();$('eAgain').onclick=()=>soloGo(G.week?'woche':'');
let WK=null;async function loadWeek(){try{const r=await api('api_week');WK=r;{const top=(r.board||[]).find(b=>b.done!==false&&Number.isFinite(+b.score));$('homeWeek').innerHTML=`Krise der Woche: <b>${esc(r.path.name)}</b>.`+(top?` ${esc(top.name)} führt mit ${Number(top.score).toLocaleString('de-DE')} Punkten.`:' Noch hat niemand gespielt.')}$('weekTxt').innerHTML=`<span style="color:var(--haz);font-weight:700">${esc(r.path.name)}</span> · ${esc(r.label)}. ${esc(r.path.intro)} Für die Wochenliste zählt nur dein erster Versuch.`+(r.lastWinner?`<br>Sieger letzte Woche: <b>${esc(r.lastWinner.name)}</b>${r.lastWinner.me?' (du! Schau in deine Vitrine)':''}`:'');
 $('bWeek').textContent=r.played?'Nochmal üben (zählt nicht)':'Krise der Woche spielen';
 $('weekBoard').innerHTML=r.board.length?`<p class="mut" style="margin:6px 0 4px">${r.mates?'Wochenliste (du und deine Mitspieler)':'Wochenliste (die besten 10)'}</p>`+r.board.map((b,k)=>`<div class="row" style="justify-content:space-between;${b.me?'color:var(--haz);font-weight:700':''}"><span>${k+1}. ${esc(b.name)}</span><span>${b.done?b.score.toLocaleString('de-DE')+(b.surv?'':' · zusammengebrochen'):'abgebrochen oder läuft'}</span></div>`).join(''):'<p class="mut" style="margin:6px 0 0">Noch hat diese Woche niemand gespielt.</p>'}catch(e){}}
$('bWeek').onclick=()=>{SFX.tap();soloGo('woche')};
$('bBunker').onclick=()=>{SFX.tap();renderBunker()};
$('bVitrine').onclick=async()=>{SFX.tap();const el=$('vitrine');if(!el.classList.contains('hide')){el.classList.add('hide');return}el.classList.remove('hide');el.innerHTML='<p class="sm mut">Lade Vitrine …</p>';const tok=el.dataset.tok=String(Date.now());try{const ks=await api('api_keepsakes',{});if(el.dataset.tok!==tok||el.classList.contains('hide'))return;el.innerHTML=`<h3 class="hubh" style="margin-top:0">Vitrine</h3>`+(ks.length?keepHtml(ks):'<p class="sm mut">Noch leer. Besondere Momente im Mehrspieler landen hier von selbst: knapp überlebt, einen Riss als Erster erkannt, eine ganze Partie ohne unnötigen Alarm, einen Freund mit einer Hilfslieferung gerettet.</p>')}catch(_){el.innerHTML='<p class="sm mut">Die Vitrine konnte nicht geladen werden.</p>'}};$('mEnd').onclick=()=>{SFX.init();SFX.tap();goRoom('mEnd',renderEndzeit)};$('ezBack').onclick=()=>{SFX.tap();renderStart()};$('mSp').onclick=()=>{SFX.init();goRoom('mSp',()=>window.SP&&SP.home())};$('mAu').onclick=()=>{SFX.init();goRoom('mAu',()=>window.AUGE&&AUGE.home())};$('mOr').onclick=()=>{SFX.init();window.ORSEQ&&ORSEQ.preload();const go=()=>window.ORDEN&&ORDEN.home();goRoom('mKz',()=>window.ORSEQ?ORSEQ.play(go):go())};window.ORSEQ&&setTimeout(ORSEQ.preload,2500);
$('mKz').onclick=()=>{SFX.init();SFX.tap();pick('Kommandozentrale',[['Freunde und Partien','Laufende Partien fortsetzen, mit Freunden spielen',()=>$('nFr').click()],['Vitrine','Deine Erinnerungsstücke',()=>{renderEndzeit();const v=$('vitrine');if(v.classList.contains('hide'))$('bVitrine').click();setTimeout(()=>v.scrollIntoView({block:'start',behavior:'smooth'}),120)}],['Shop','Bunker, Archiv, Funkraum, Musik, Effekte',openShop]])};
$('mZu').onclick=()=>{SFX.tap();toast('Dieser Bereich ist noch verschlossen. Hier entsteht später ein neuer Spielmodus.')};
window.PAINT&&PAINT.on(()=>{if(!$('sShop').classList.contains('hide'))renderShop();if(!$('sBunker').classList.contains('hide'))bkPanel()});
function goRoom(id,fn){if($('sStart').classList.contains('hide')||!window.WELT){fn();return}welScroll=scrollY;if(id)WELT.enter(id,fn);else fn()}$('bShop').onclick=openShop;$('bShop2').onclick=openShop;$('eShop').onclick=()=>{mLeave(true);openShop()};$('shBack').onclick=()=>{SFX.tap();backFrom('sShop')};$('eBunker').onclick=()=>{mLeave(true);renderBunker()};$('bBack').onclick=()=>{SFX.tap();backFrom('sBunker')};
$('eHome').onclick=()=>{mLeave(true);renderEndzeit()};$('bQuit').onclick=()=>{mLeave(false);G.mode='';renderEndzeit()};

/* ---------- Mehrspieler: Zustand liegt auf dem Server ---------- */
let MR=null,mCode='',mPoll=null,mHb=null,mUn=null,mFetching=false,mQueued=false,mRtTimer=null;
const host=()=>!!(MR&&MR.host);
// Im Warteraum starten alle mit voller Basis (der Server schickt dort noch den alten Grundwert 100)
function players(){const H=G.hpHold,lob=MR&&MR.status==='lobby';return(MR&&MR.players||[]).map((p,k)=>({id:p.id,n:p.name,sc:p.score,hp:lob?HM():H&&H[p.id]!=null?H[p.id]:p.hp,out:p.out,me:p.me,c:COLS[k%6],online:p.online,host:p.host,voted:p.voted,bonus:p.bonus,wins:p.wins||0,bk:p.bk,en:p.en,helped:p.helped,nf:!!p.notfunk}))}
/* ---------- Arena: beide Basen nebeneinander, Zustand immer vom Server ---------- */
let arL=null,arR=null,arOpp=null;
const bStage=hp=>hp<=0?['Notfunk','#ff2b2b']:hp<25?['Kritisch','#ff3b3b']:hp<50?['Stark beschädigt','#ff8a2a']:hp<75?['Leicht beschädigt','#ffd23f']:['Intakt','#5fe08a'];
function mbkIso(p,o={}){const b=p&&p.bk;if(!b)return isoSt(o);const tg=b.tog||{},dk=b.deko||[],hp=o.hp??p.hp;
 return{lv:{...b.lv},hpf:Math.max(.02,pc(hp)/100),gad:{...b.gad},world:b.world||'wald',deko:{lichter:dk.includes('lichter'),flagge:dk.includes('flagge'),hund:!!tg.hund,crew:!!tg.crew,satellit:!!tg.satellit,statue:!!tg.statue},rfr:{...(o.rfr||b.rfr)},ihp:{...(o.ihp||b.ihp||{})},dead:o.dead??(hp<=0)}}
function arInfo(el,p,hp){if(!p){el.innerHTML='';return}const[sn,sc]=bStage(pc(hp)),bad=Object.keys(ITEMS).filter(id=>p.bk&&((p.bk.gad||{})[id]||(p.bk.deko||[]).includes(id))&&iSt(ihpOf(p.bk,id))>0);
 el.innerHTML=`<b style="color:${p.c}">${esc(p.n.slice(0,16))}${p.bonus?' <span title="Rundensieger-Bonus: 25 % weniger Schaden in dieser Runde" style="color:var(--haz)">★</span>':''}</b><span class="vsm"><i style="width:${Math.max(0,pc(hp))}%;background:${sc}"></i></span><span><b style="color:${sc}">${sn}</b> · ${Math.max(0,hp)} / ${HM()}${p.en!=null&&hp>0?` · ⚡ ${p.en}`:''}${p.wins?` · ${p.wins} Rundensieg${p.wins>1?'e':''}`:''}${bad.length?` · <span style="color:#ff8a2a">${bad.length} Gerät${bad.length>1?'e':''} beschädigt</span>`:''}</span>`}
function arMount(){$('arena').classList.remove('hide');$('cam').classList.add('hide');
 if(!arL)arL=WERK.mount($('abL').querySelector('canvas'),{state:isoSt(),view:'out'});if(!arR)arR=WERK.mount($('abR').querySelector('canvas'),{state:isoSt(),view:'out'})}
function arOppOf(pl,me){const o=pl.filter(p=>!p.me);return o.find(p=>p.id===arOpp&&(!p.out||o.every(q=>q.out)))||o.filter(p=>!p.out).sort((a,b)=>b.hp-a.hp)[0]||o[0]}
function renderArena(){if(G.mode!=='multi'||!MR||MR.status==='lobby'||G.revealing)return;const pl=players(),me=pl.find(p=>p.me),op=arOppOf(pl,me);if(!me)return;arMount();
 arL.set(mbkIso(me));arInfo($('abLi'),me,me.hp);$('abLt').textContent='DEINE BASIS';$('abL').className='ab';
 if(op){arR.set(mbkIso(op));arInfo($('abRi'),op,op.hp);$('abRt').textContent=pl.length>2?'GEGNER · antippen zum Wechseln':'GEGNER';$('abR').className='ab'}
 $('arR').textContent='AKTE '+((MR.idx||0)+1)+' / '+(MR.len||12);if(MR.phase==='vote'){$('arT').textContent='Nachtschicht · jeder Bunker gegen die Krise';$('arHit').innerHTML=''}}
$('abR').addEventListener('click',()=>{const o=players().filter(p=>!p.me);if(o.length<2||G.revealing)return;const i=o.findIndex(p=>p.id===(arOppOf(players())||{}).id);arOpp=o[(i+1)%o.length].id;SFX.tap();renderArena()});
// Zustand einer Basis VOR der Runde (für den Start der Sequenz): Schäden der Runde zurückrechnen
function beforeOf(p,r){const b=p.bk||{},ihp={...(b.ihp||{})},rf={...(b.rfr||{})};(r.items||[]).forEach(it=>{ihp[it.id]=Math.min(100,(+it.hp||0)+(+it.d||0))});
 (r.rooms||[]).forEach(x=>{const mx=40*Math.max(1,(b.lv||{})[x.id]||1);rf[x.id]=Math.min(1,(+x.fr||0)+(+x.d||0)/mx)});return mbkIso(p,{hp:r.was,ihp,rfr:rf,dead:false})}
function rel(box,cv,pt){const a=box.getBoundingClientRect(),b=cv.getBoundingClientRect();return[pt[0]+b.left-a.left,pt[1]+b.top-a.top]}
async function arenaSequence(RV,c){const pl=players(),meId=MR.me,res=RV.results,P_=id=>pl.find(p=>p.id===id),R_=id=>res.find(r=>r.id===id);
 const hit=r=>r&&!(r.out&&!r.dmg&&!r.was)&&((+r.dmg||0)>0||r.blocked);const mine=R_(meId)||{};
 // Welches Ereignis zeigen? 1. Angriff auf mich  2. mein Angriff  3. der größte Treffer der Runde
 let tgt=hit(mine)?mine:res.filter(r=>hit(r)&&r.by===meId).sort((a,b)=>b.dmg-a.dmg)[0]||res.filter(hit).sort((a,b)=>b.dmg-a.dmg)[0];
 arMount();const hz=RV.hz||'einschlag',kind=BK.kindOf(c.id,RV.ty);
 if(!tgt){const me=P_(meId),op=arOppOf(pl,me);arL.set(mbkIso(me));arInfo($('abLi'),me,me.hp);if(op){arR.set(mbkIso(op));arInfo($('abRi'),op,op.hp)}
  $('arT').textContent='Kein Treffer in dieser Runde';$('abL').className='ab';$('abR').className='ab';await wait(600);return}
 const T=P_(tgt.id),attId=tgt.by&&tgt.by!=='krise'?tgt.by:null,A=attId?P_(attId):(T.me?arOppOf(pl,T):P_(meId));
 // links Angreifer (oder die andere Basis), rechts das Ziel
 arL.set(mbkIso(A));arInfo($('abLi'),A,A.hp);$('abLt').textContent=attId?'ANGREIFER':'';$('abL').className='ab'+(attId?' att':'');
 arR.set(beforeOf(T,tgt));arInfo($('abRi'),T,tgt.was);$('abRt').textContent=T.me?'ZIEL: DEINE BASIS':'ZIEL';$('abR').className='ab tgt';
 $('arT').textContent=(ARENA.NAME[hz]||'Angriff')+' · '+(attId?esc(A.n)+' → '+esc(T.n):'Die Krise trifft '+esc(T.n));
 await wait(RM?50:350);const fx=$('arFx'),box=$('arBox');
 const from=attId?rel(box,$('abL').querySelector('canvas'),arL.screen('roof')):null,to=rel(box,$('abR').querySelector('canvas'),arR.screen('roof'));
 await ARENA.fly(fx,from,to,hz);
 const def=!!tgt.blocked;await arR.hit(kind,def,def?[]:[{id:'kern',d:tgt.dmg},...(tgt.rooms||[])]);
 arR.set(mbkIso(T,{hp:tgt.hp}));arInfo($('abRi'),T,tgt.hp);
 (tgt.items||[]).forEach((it,k)=>setTimeout(()=>arR.text((ITEMS[it.id]||{n:it.id}).n+(it.st===3?' ZERSTÖRT':' beschädigt'),ISTC[it.st]),200+k*550));
 if(tgt.fell){SFX.crumble();arR.text('NOTFUNK','#ff3b3b')}
 await wait(RM?100:(tgt.items||[]).length?900:500)}
async function mFetch(){if(!mCode)return;if(mFetching){mQueued=true;return}mFetching=true;try{mApply(await api('api_room_state',{code:mCode},{quiet:true}))}catch(e){if(/Kein Zugriff|nicht gefunden/.test(e.message)){toast(/Kein Zugriff/.test(e.message)?'Du bist nicht mehr in diesem Raum.':'Der Raum existiert nicht mehr.','#ff3b3b');mLeave(true);renderStart()}}finally{mFetching=false;if(mQueued){mQueued=false;mFetch()}}}
async function mJoin(code,create){SFX.init();let s;try{s=create?await api('api_room_create',{hardcore:!!($('hcChk')&&$('hcChk').checked)}):await api('api_room_join',{code:String(code||'').toUpperCase().replace(/[^A-Z0-9]/g,'')})}catch(e){return}
 mLeave(true);mCode=s.code;Object.assign(G,{mode:'multi',res:[],i:-1,rev:-1,streak:0,zhits:0,doom:0,done:false,fell:false,deck:[],mhp:100,out:false,nf:false,revealing:false,final:null,hpHold:null,world:null,path:null});
 try{history.replaceState(null,'',location.pathname+location.search+'#raum-'+mCode)}catch(e){}
 mApply(s);mPoll=setInterval(()=>{if(!document.hidden)mFetch()},NET.realtime?6000:2500);
 mHb=setInterval(async()=>{if(!mCode||document.hidden)return;try{mApply(await api('api_room_heartbeat',{code:mCode},{quiet:true}))}catch(e){}},10000);
 mUn=NET.subscribeRoom(s.rid,()=>{clearTimeout(mRtTimer);mRtTimer=setTimeout(mFetch,120)})}
function mLeave(send){if(G.mdec){G.mdec='';$('decOv').classList.add('hide')}G.decSeen='';if(mPoll)clearInterval(mPoll);if(mHb)clearInterval(mHb);mPoll=mHb=null;if(mUn){mUn();mUn=null}if(send&&mCode&&MR&&MR.status==='lobby')api('api_room_leave',{code:mCode},{quiet:true}).catch(()=>{});
 mCode='';MR=null;if(G.mode==='multi')G.mode='';try{if(location.hash)history.replaceState(null,'',location.pathname+location.search)}catch(e){}topbar()}
function renderLobby(s){$('lcode').textContent=s.code;const pl=players();
 $('lplayers').innerHTML=pl.map(p=>`<div style="color:${p.c}"><i class="dot ${p.online?'on':''}" aria-hidden="true"></i>${esc(p.n)}${p.me?' (du)':''}${p.host?' · Spielleiter':''}${p.online?'':' · offline'}</div>`).join('');
 $('lhc').classList.toggle('hide',!s.hardcore);$('bStart').classList.toggle('hide',!s.host);$('bStart').disabled=pl.filter(p=>p.online).length<2;$('lwait').classList.toggle('hide',s.host&&pl.length>=2);$('lwait').textContent=s.host?'Warte auf mindestens einen Mitspieler …':'Warte, bis der Spielleiter startet …';
 if($('sLobby').classList.contains('hide'))show('sLobby')}
const PH={vote:0,funk:1,reveal:2,dec:3};
function mApply(s){if(!s||!s.code||s.code!==mCode)return;
 if(MR&&MR.rid===s.rid&&MR.status==='playing'&&s.status==='playing'&&(s.idx<MR.idx||s.idx===MR.idx&&PH[s.phase]<PH[MR.phase]))return;  // veraltete Antwort
 MR=s;if(s.now)mOff=s.now-Date.now();G.world=s.status!=='lobby'&&s.world||null;G.path=s.status!=='lobby'&&s.path||null;
 // Neue Auswertung: Leisten zeigen die HP von vorher, bis die Animation den Schaden zeigt
 if(s.status!=='playing'){if(!G.revealing)G.hpHold=null}else if(!G.revealing&&!G.hpHold&&s.phase==='reveal'&&s.reveal&&G.rev!==s.reveal.idx)G.hpHold=Object.fromEntries((s.reveal.results||[]).filter(r=>r.was!=null).map(r=>[r.id,+r.was]));
 renderChat();renderVs();topbar();if(!(s.phase==='reveal'&&s.reveal&&G.rev!==s.reveal.idx))renderArena();const me=s.players.find(p=>p.me);
 if(s.status==='lobby'){renderLobby(s);return}
 if(G.revealing){G.pending=true;return}
 mDec();
 if(s.status==='ended'){if(!G.done){G.done=true;G.final=s.final;refreshMe().catch(()=>{});renderEndMulti()}return}
 {const nr=s.phase==='reveal'&&s.reveal&&G.rev!==s.reveal.idx;if(me&&!nr&&G.deck.join()===s.deck.join()&&G.i===s.idx){G.mhp=me.hp;if(me.en!=null&&!G.locked)G.energy=me.en;hud();renderPrep()}}
 if(G.deck.join()!==s.deck.join()||G.i!==s.idx){G.deck=s.deck.filter(i=>byId[i]);G.i=s.idx;G.out=!!(me&&me.out);G.nf=!!(me&&me.notfunk);G.mhp=me?(G.hpHold&&G.hpHold[me.id]!=null?G.hpHold[me.id]:me.hp):0;if(me&&me.en!=null)G.energy=me.en;G.emax=s.enMax||16;loadCard();$('chat').classList.remove('hide');if(s.idx===0&&s.phase==='vote'&&s.path&&G.pathToast!==s.rid){G.pathToast=s.rid;toast(`Krisenverlauf: ${s.path.name}. ${s.path.intro}`,'#ffd23f')}
  if(me&&me.voted&&!G.out){G.locked=true;if(s.myReact!=null)G.react=s.myReact;if(s.myVote){G.sel=s.myVote.t;G.stop=s.myVote.s}$('bLock').classList.add('hide');renderTiers();renderTL();renderTray();renderPrep()}}
 if(s.status==='playing'&&G.i===s.idx){const c=byId[G.deck[G.i]];if(c)$('txt').textContent=s.myText||c.txt}renderRiss();
 const act=s.players.filter(p=>!p.out),done=act.filter(p=>p.voted).length;
 if(s.phase==='vote'){if(!G.out&&G.locked)$('wait').textContent=`Eingeloggt. ${done} von ${act.length} sind fertig …`;else if(G.out)$('wait').textContent=`Zuschauer-Modus · ${done} von ${act.length} haben eingeordnet …`;
  $('bReveal').textContent='Jetzt aufdecken';$('bReveal').classList.toggle('hide',!(s.canLead&&done>0&&(G.locked||G.out)));$('bNext2').classList.add('hide')}
 else if(s.phase==='funk'){$('bLock').classList.add('hide');if(!G.locked){G.locked=true;renderTiers();renderTL();renderTray()}$('wait').textContent='📡 Funkphase: Beschreibt eure Akte im Funk, ohne sie vorzulesen.';$('bReveal').textContent='Funk beenden';$('bReveal').classList.toggle('hide',!s.canLead);$('bNext2').classList.add('hide')}
 else if(s.phase==='reveal'&&s.reveal&&G.rev!==s.reveal.idx)revealMulti(s.reveal);
 else if(s.phase==='reveal'){$('bNext2').classList.toggle('hide',!s.canLead);$('bNext2').textContent=s.reveal&&s.reveal.decided?'Zum Ergebnis':'Nächste Akte';if(!s.canLead)$('wait').textContent=G.out?'Du bist ausgeschieden und schaust zu.':'Der Spielleiter öffnet die nächste Akte, wenn ihr fertig diskutiert habt.'}
 else if(s.phase==='dec'){['bLock','bReveal','bNext2'].forEach(id=>$(id).classList.add('hide'));$('wait').textContent='🗳 Abstimmung läuft …'}}
// Lageentscheidung im Mehrspieler: Abstimmung aller Bunker (Fenster wie im Einzelspieler, dazu Uhr und Zahl der Stimmen)
function mDec(){const s=MR,d=s&&s.status==='playing'&&s.phase==='dec'&&s.dec,ov=$('decOv');
 if(!d&&s&&s.decLast&&G.decSeen===s.rid+':'+s.decLast.after){G.decSeen='';toast(s.decLast.msg,s.decLast.yes?'#ffd23f':'#9fb0c0')}
 if(!d){if(G.mdec){G.mdec='';ov.classList.add('hide');$('decSub').classList.add('hide');$('decInfo').classList.add('hide');$('decY').disabled=$('decN').disabled=false}return}
 // eine ältere Antwort ohne die eigene Stimme setzt das Fenster nicht zurück
 const key=s.rid+':'+d.after,mine=d.mine!=null?d.mine:G.decMine&&G.decMine.k===key?G.decMine.y:null,voted=mine!=null;if(G.mdec!==key){G.mdec=G.decSeen=key;$('decQ').textContent=d.q;$('decSub').classList.remove('hide');$('decInfo').classList.remove('hide');ov.classList.remove('hide');if(!voted)$('decY').focus()}
 $('decY').textContent='Ja · '+d.yesTxt;$('decY').disabled=$('decN').disabled=voted||!!G.decBusy;
 $('decInfo').textContent=(voted?`Du hast mit ${mine?'Ja':'Nein'} gestimmt. `:'')+`${Math.max(d.n,voted?1:0)} von ${d.of} haben abgestimmt`+(voted?' …':'. Die Mehrheit entscheidet, Gleichstand heißt Nein.');mDecT()}
function mDecT(){const d=MR&&MR.dec;if(G.mdec&&d&&d.until)$('decT').textContent='⏱ '+Math.max(0,Math.ceil((d.until-(Date.now()+mOff))/1000))+' s'}
async function mDecide(yes){const d=MR&&MR.phase==='dec'&&MR.dec;if(!d||G.decBusy||d.mine!=null||!mCode)return;G.decBusy=true;$('decY').disabled=$('decN').disabled=true;SFX.tap();
 try{const r=await api('api_room_decide',{code:mCode,after:d.after,yes});if(!r.dup)G.decMine={k:MR.rid+':'+d.after,y:yes};mApply(r)}catch(e){}finally{G.decBusy=false;mDec()}}
const wlSpan=wl=>!wl?'':wl.folge?`<span style="color:#ff7a1a">Folge für alle: ${esc(wl.folge.name)} −1</span>`:wl.calm?'<span style="color:#ff7a1a">Unnötiger Alarm für alle: Ruhe −1</span>':'',
 wlLine=wl=>{const x=wl&&(wl.folge||wl.calm||wl.hold);if(!x)return'';const one=x.n===1;return`<p class="sm" style="color:${wl.hold?'#5fe08a':'#ff7a1a'};margin:6px 0 0">`+(wl.hold?`Weltlage hält: ${x.n} von ${x.of} Bunkern ${one?'war':'waren'} vorbereitet.`:`Weltlage: ${esc(x.name)} sinkt auf ${x.to}. ${x.n} von ${x.of} Bunkern ${wl.folge?(one?'blieb':'blieben')+' im Normalbetrieb':(one?'gab':'gaben')+' Vollalarm'}.`)+'</p>'};
async function revealMulti(RV){G.revealing=true;try{const c=byId[RV.card]||byId[G.deck[G.i]],pl=players(),meId=MR.me,mine=RV.results.find(r=>r.id===meId)||{},col=id=>(pl.find(p=>p.id===id)||{c:'#888'}).c;
 const voted=!!mine.voted;if(voted){G.sel=mine.t;G.stop=mine.s}if(mine.energy!=null)G.energy=mine.energy;G.react=mine.r||0;renderPrep();$('camBox').classList.remove('al1','al2');const ov=mine.v>0&&RV.riss?(RV.riss.variants||[]).find(x=>x.v===mine.v):null,[cls,scls]=clsOf(voted?mine.t:-1,mine.s,ov?ov.t:RV.t,ov?ov.s:RV.s);lockUI();
 const others=RV.results.filter(r=>r.id!==meId&&r.voted).map(r=>({n:String(r.name).slice(0,14),t:r.t,s:r.s,c:col(r.id)}));
 revealBoard(c,{cls,scls,et:RV.t,es:RV.s,flip:RV.flip,tier:RV.tier,cm:RV.cm,voted,others});showCat(RV.ty);
 const wasOut=G.out;if(!wasOut){$('res').classList.remove('hide');$('brk').innerHTML=wlSpan(RV.wl)+(voted?`<span>Treffer +${mine.p}</span>`:'<span>Keine Einordnung abgegeben</span>')+(mine.rp?`<span>Riss ${mine.rp>0?'+':'−'}${Math.abs(mine.rp)}</span>`:'')+(!G.nf&&mine.energy!=null?`<span>Energie ${(mine.back||0)-(mine.cost||0)>=0?'+':'−'}${Math.abs((mine.back||0)-(mine.cost||0))}${mine.cost?` (−${mine.cost} eingesetzt)`:''}</span>`:'');if(mine.waste)toast('Vollalarm für eine harmlose Akte – der Nachbarbunker lacht schon.','#ffd23f');{const tot=(mine.p||0)+(mine.rp||0);if(tot<0)$('pts').textContent='−'+Math.abs(tot);else await countUp($('pts'),tot)}}
 {const dmg=wasOut?0:(+mine.dmg||0),hpAfter=wasOut?0:+mine.hp;if(innerWidth<900)$('arena').scrollIntoView({behavior:RM?'auto':'smooth',block:'center'});
  await arenaSequence(RV,c);G.mhp=hpAfter;
  // Steht schon die nächste Auswertung an, zeigen die Leisten bis dahin den Stand nach dieser Akte
  G.hpHold=MR&&MR.reveal&&MR.reveal.idx!==RV.idx?Object.fromEntries(RV.results.filter(r=>r.hp!=null).map(r=>[r.id,+r.hp])):null;renderVs();topbar();
  const won=RV.winner===meId,RT=['Normalbetrieb','Vorsorge (halber Schaden)','Vollalarm (10 % Schaden)'][mine.r||0];
  $('arHit').className='hit'+(dmg?'':' def');
  $('arHit').innerHTML=wasOut?`<b>Zuschauer</b><span class="sm mut"> · Deine Basis ist zerstört.</span>`:G.nf&&!mine.fell?`<b>Notfunk</b><span class="sm mut"> · Deine Basis ist am Boden, deine Punkte zählen weiter (+${mine.p||0}).</span>`:mine.blocked?`<b>Tesla-Turm fängt den Angriff ab!</b>`:dmg?`<b>Basis −${dmg}</b><span class="sm mut"> · Die Krise trifft dich. Deine Reaktion: ${RT} · Basis: ${hpAfter} / ${HM()}</span>${(mine.items||[]).length?`<div class="ilist">${itemsTxt(mine.items)}</div>`:''}`:`<b>Kein Schaden.</b><span class="sm mut"> ${RV.threat?'Deine Reaktion: '+RT+'.':'Diese Akte war harmlos.'} Basis: ${hpAfter} / ${HM()}</span>`;
  if(won)$('arHit').innerHTML+=`<p class="sm" style="color:var(--haz);margin:6px 0 0">★ Rundensieg: Niemand hat diese Akte besser eingeschätzt.</p>`;
  if(RV.riss)$('arHit').innerHTML+=rissReveal(RV,meId);if(RV.wl)$('arHit').innerHTML+=wlLine(RV.wl);
  if(mine.fell)await notfunk()}
 G.res.push({i:G.i,id:c.id,ty:RV.ty,p:wasOut?0:(mine.p||0)+(mine.rp||0),et:RV.t,me:voted?mine.t:-1,ms:voted?mine.s:-1,es:RV.s,cls,scls,core:mine.dmg||0});hud();
 G.doom=Math.min(.97,G.doom+DOOM[RV.t]);setDoom(G.doom);explain(RV,RV.s);G.rev=RV.idx}
 catch(e){G.rev=RV.idx;console.error(e);try{toast('Das Aufdecken konnte nicht angezeigt werden.','#ff3b3b')}catch(_){}}
 finally{G.revealing=false;G.hpHold=null;if(G.pending){G.pending=false;mApply(MR)}else if(MR)mApply(MR)}}
/* Notfunk: Wer auf 0 HP fällt, scheidet nicht aus, sondern ordnet weiter ein und sammelt Punkte */
async function notfunk(){if(G.nf)return;G.nf=true;SFX.alarm();await wait(300);
 SFX.boom(1.2);shake();flash(.6);$('outOv').classList.remove('hide');$('outT').textContent='Deine Basis ist am Boden. Du bist jetzt im Notfunk: Du ordnest weiter ein und sammelst Punkte. Einmal in dieser Partie kannst du einem anderen Bunker eine Hilfslieferung schicken: +20 HP oder +2 Energie. Die Knöpfe dafür findest du oben. Am Ende gewinnt, wer die meisten Punkte hat.';topbar()}
$('outOk').onclick=()=>{$('outOv').classList.add('hide');SFX.tap()};
function renderEndMulti(){const F=G.final||(MR&&MR.final)||{standings:[]},st=F.standings||[],meId=MR&&MR.me,mine=st.find(x=>x.id===meId)||{},tot=G.res.reduce((a,r)=>a+r.p,0),nf=!!(mine.notfunk||mine.out);setDoom(mine.win?.45:nf?.85:.6);$('scrbg').dataset.end=nf?'ko':'ok';
 $('eHead').textContent=mine.win?'SIEG':nf?'NOTFUNK':'GEHALTEN';$('eHead').style.color=mine.win?'#5fe08a':nf?'#ff8a2a':'#fff';
 $('eSub').textContent=(mine.win?'Du hast die meisten Punkte: Gesamtsieg! ':`Platz ${mine.rank||'?'} von ${st.length}. `)+(nf?'Deine Basis fiel, aber deine Punkte haben bis zum Schluss gezählt. ':'Deine Basis hat überlebt: +200 Bonuspunkte. ')+(F.hardcore?'Hardcore: Die Schäden aus der Partie gehen in deinen echten Bunker, Stufen bleiben.':'Dein echter Bunker bleibt unbeschädigt.');
 {const meP=players().find(p=>p.me);endArt(meP&&meP.bk?mbkIso(meP,{hp:Math.max(5,mine.hp||0),dead:nf}):isoSt({hpf:Math.max(.05,(mine.hp||0)/(F.hpMax||100)),dead:nf}))}$('eTotal').textContent=(mine.total??mine.score??tot).toLocaleString('de-DE')+' Punkte';const[t,d]=typeOf();$('eType').textContent='Dein Risiko-Typ: '+t;$('eTypeD').textContent=d;
 const hc=F.hardcore&&(mine.hpLoss||(mine.items||[]).length||(mine.rooms||[]).length);
 $('eBadges').innerHTML=(F.world?`<p class="sm" style="margin:10px 0 0">${F.path?esc(F.path)+' · ':''}Weltlage am Ende: ${wTxt(F.world)}</p>`:'')+`<p class="sm" style="margin:10px 0 0">${fmtV(mine.score)} aus den Akten${mine.survBonus?` + ${fmtV(mine.survBonus)} fürs Überleben`:''} · ${F.rounds||G.i+1} Akten · ${mine.wins||0} Rundensiege</p>`+
  awardsHtml(mine)+abrechnung({earn:mine.earn!=null?(+mine.earn)+(+mine.bonus||0):(+mine.gain||0),bonus:+mine.bonus||0,bonusTxt:`inkl. ${fmtV(mine.bonus)} Siegerbonus`,lostCap:+mine.lostCap||0,loss:+mine.loss||0,lossWhy:'Strafe',gain:mine.gain,after:null})+
  (hc?`<p class="sm" style="margin:6px 0 0">Hardcore-Schäden in deinem echten Bunker (im Bunker reparierbar):${mine.hpLoss?` Kern −${mine.hpLoss} HP`:''}${(mine.rooms||[]).map(x=>` · ${esc((ROOMS[x.id]||{n:x.id}).n)} −${x.d}`).join('')}</p>${(mine.items||[]).length?`<div class="ilist">${itemsTxt(mine.items)}</div>`:''}`:'');
 $('eList').innerHTML=G.res.map(r=>`<div><span>${r.i+1}. ${esc(byId[r.id].t)} <span class="mut sm">(${r.me>=0?T[r.me].k:'–'} → ${T[r.et].k})</span></span><b>+${r.p}</b></div>`).join('');
 $('eBoard').innerHTML='<h3 style="margin-top:12px">Rangliste</h3>'+st.map(p=>`<div><span>${p.rank}. ${esc(p.name)}${p.id===meId?' (du)':''}${p.win?' · Sieg':''}</span><span class="vsm"><i style="width:${Math.max(0,p.hp*100/(F.hpMax||100))}%;background:${p.hp*100/(F.hpMax||100)>50?'var(--ok)':p.hp*100/(F.hpMax||100)>25?'var(--haz)':'var(--red)'}"></i></span><b>${p.notfunk||p.out?'Notfunk':p.hp+' HP'} · ${fmtV(p.total??p.score)} P</b></div>${(p.awards||[]).length?`<p class="sm mut" style="margin:0 0 6px">${p.awards.map(a=>AWN[a]||a).join(' · ')}</p>`:''}`).join('');
 $('chat2').classList.remove('hide');$('eAgain').classList.add('hide');show('sEnd');topbar();if(nf&&!mine.win){SFX.boom(1.4);shake();flash(.6)}else SFX.coin()}
function renderVs(){const el=$('vs');if(G.mode!=='multi'||!MR||MR.status==='lobby'){el.classList.add('hide');clearHelp();return}el.classList.remove('hide');
 el.innerHTML=players().map(p=>`<div class="vsb ${p.hp<=0?'dead':''}"><b style="color:${p.c}">${esc(p.n.slice(0,12))}${p.me?' (du)':''}</b><span class="vsm"><i style="width:${pc(p.hp)}%;background:${pc(p.hp)>50?'var(--ok)':pc(p.hp)>25?'var(--haz)':'var(--red)'}"></i></span><span class="sm">${p.hp<=0?'NOTFUNK':(p.online?'Aktiv':'offline')+' · '+p.hp+' HP · ⚡ '+(p.en??16)} · ${p.sc} P</span></div>`).join('');renderHelp()}
const AWN={bunker:'🛡 Letzter sicherer Bunker',analyst:'🔎 Bester Analyst',kopf:'🧊 Kühler Kopf',retter:'📦 Retter der Nacht'};
const KEEPI={knapp:'🩹',riss:'📡',kopf:'🧊',retter:'📦',woche:'🏆'};
function keepHtml(ks){return(ks||[]).map(k=>`<div class="keep"><span class="ki">${KEEPI[k.kind]||'★'}</span><div><b>${esc(k.title)}</b><p class="sm" style="margin:2px 0 0">${esc(k.line)}</p>${k.t?`<p class="sm mut" style="margin:2px 0 0">${new Date(k.t).toLocaleDateString('de-DE')}${(k.mates||[]).length?' · mit '+k.mates.map(esc).join(', '):''}</p>`:''}</div></div>`).join('')}
function awardsHtml(m){const r=m.rew,kh=(m.keep||[]).length?`<div style="margin:8px 0 0"><p class="sm" style="margin:0 0 4px;color:var(--haz)"><b>Neu in deiner Vitrine:</b></p>${keepHtml(m.keep)}</div>`:'';if(!r)return kh;return`${kh}${(m.awards||[]).length?`<p class="sm" style="margin:8px 0 0"><b>Auszeichnungen:</b> ${m.awards.map(a=>AWN[a]||a).join(' · ')}</p>`:''}<p class="sm mut" style="margin:6px 0 0">Vorräte: ${fmtV(r.done)} zu Ende gespielt · ${fmtV(r.perf)} eigene Leistung${r.surv?` · ${fmtV(r.surv)} überlebt`:''}${r.win?` · ${fmtV(r.win)} Gesamtsieg`:''}${r.awards?` · ${fmtV(r.awards)} Auszeichnungen`:''}${r.cmd?` · ${fmtV(r.cmd)} Kommandoraum`:''}</p>`}
function clearHelp(){const el=$('helpBox');if(!el)return;el.classList.add('hide');el.innerHTML='';delete el.dataset.h}
// Der Riss: Funkphase mit Faktencheck, Verdacht, Korrektur und Fertig
function rissWin(){if(!MR||MR.phase!=='funk'||!MR.funkUntil)return false;const l=MR.funkUntil-(Date.now()+mOff);return l>0&&l<=(MR.decideSecs||10)*1000}
function renderRiss(){const el=$('rissBox');if(!el)return;if(G.mode!=='multi'||!MR||MR.status!=='playing'||MR.phase!=='funk'){if(el.dataset.h){el.dataset.h='';el.innerHTML='';el.classList.add('hide')}return}
 const pl=players(),me=pl.find(p=>p.me),my=MR.myRiss||{},win=rissWin(),dec=win&&!my.done,voted=me&&me.voted,dis=dec?'':'disabled',rd=(G.rd&&G.rd.k===MR.rid+':'+MR.idx)?G.rd:{};el.classList.remove('hide');
 // Beide Kopfzeilen liegen übereinander, nur eine ist sichtbar: Die Höhe bleibt gleich, die Knöpfe springen beim Wechsel zum Entscheiden nicht
 const hd=(t,on)=>`<p style="margin:0 0 6px;grid-area:1/1;visibility:${on?'visible':'hidden'}"><b>📡 Riss in der Leitung!</b> <span class="sm mut">Mindestens eine Fassung dieser Akte ist verändert. ${t}</span></p>`;
 let h=`<div style="display:grid">${hd('Erst schreiben: Beschreibt eure Akte im Funk in einem Satz, ohne sie vorzulesen. Gleich könnt ihr entscheiden.',!win)}${hd('Jetzt entscheiden:',win)}</div>`;
 h+=`<div class="row" style="gap:6px;flex-wrap:wrap;margin:4px 0">`+(my.checked?`<span class="sm"><b>Faktencheck:</b> Deine Fassung ist ${my.real?'<b style="color:#5fe08a">echt</b>':'<b style="color:#ff3b3b">verändert</b>'}.</span>`:`<button class="btn" data-riss="check" ${MR.checks>0?dis:'disabled'}>🔎 Faktencheck (${MR.checks||0} übrig)</button>`)+`</div>`;
 h+=`<div class="row" style="gap:6px;flex-wrap:wrap;margin:4px 0"><span class="sm">Verdacht:</span>`+(my.sus?`<span class="sm">${my.sus===MR.me?'Du verdächtigst <b>deine eigene Fassung</b>.':`Du verdächtigst <b>${esc((pl.find(p=>p.id===my.sus)||{n:'?'}).n)}</b>.`}</span>`:pl.map(p=>`<button class="btn" data-riss="suspect" data-to="${p.id}" ${dis}>${p.me?'Meine Fassung':esc(p.n.slice(0,12))}</button>`).join(''))+`</div>`;
 if(voted)h+=`<div class="row" style="gap:6px;flex-wrap:wrap;margin:4px 0"><span class="sm">Korrektur (+20, wenn sie genau stimmt):</span><select id="rT" ${dis}>${T.map((x,k)=>`<option value="${k}" ${(my.t2??rd.t??G.sel)===k?'selected':''}>${x.k} · ${esc(x.n)}</option>`).join('')}</select><select id="rS" ${dis}>${TL.map((x,k)=>`<option value="${k}" ${(my.s2??rd.s??G.stop)===k?'selected':''}>${esc(x[0])} · ${esc(x[1])}</option>`).join('')}</select><button class="btn" data-riss="change" ${dis}>${my.t2!=null?'Gespeichert ✓':'Speichern'}</button></div>`;
 h+=`<div class="row" style="margin-top:6px"><button class="btn pri" data-riss="done" ${dec?'':'disabled'}>${my.done?'Fertig ✓ · warte auf die anderen':'Fertig'}</button></div>`;
 if(el.dataset.h!==h){const a=document.activeElement&&document.activeElement.id;el.dataset.h=h;el.innerHTML=h;if(a&&$(a))$(a).focus()}}
document.addEventListener('change',e=>{if(e.target&&(e.target.id==='rT'||e.target.id==='rS')&&MR)G.rd={k:MR.rid+':'+MR.idx,t:+$('rT').value,s:+$('rS').value}});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-riss]');if(!b||!mCode||!MR)return;const k=b.dataset.riss,a={code:mCode,idx:MR.idx,act:k};
 if(k==='suspect')a.to=b.dataset.to;if(k==='change'){a.t=+$('rT').value;a.s=+$('rS').value}b.disabled=true;SFX.tap();
 try{const r=await api('api_room_riss',a);if(r.check)toast(r.check.real?'Faktencheck: Deine Fassung ist echt.':'Faktencheck: Deine Fassung ist verändert!',r.check.real?'#5fe08a':'#ff3b3b');mApply(r)}catch(_){b.disabled=false}});
function rissReveal(RV,meId){const vs=(RV.riss&&RV.riss.variants)||[],who=RV.results.filter(r=>r.v>0),mine=RV.results.find(r=>r.id===meId)||{};
 let h=`<div class="panel" style="margin:8px 0 0;text-align:left"><p style="margin:0 0 4px"><b>📡 Der Riss</b></p>`;
 h+=who.length?who.map(r=>{const v=vs.find(x=>x.v===r.v)||{};return`<p class="sm" style="margin:4px 0"><b>${esc(r.name)}</b> hatte eine veränderte Fassung: „${esc(v.body||'')}“<br><span class="mut">Gefälscht: ${esc(v.why||'')}</span></p>`}).join(''):'<p class="sm mut">Niemand hatte eine veränderte Fassung.</p>';
 const bits=[];if(mine.sus)bits.push(mine.susOk?(mine.sus===meId?'Eigene veränderte Fassung erkannt':'Veränderte Fassung erkannt'):'Falscher Verdacht');if(mine.fix)bits.push('Antwort richtig korrigiert');
 if(bits.length||mine.rp)h+=`<p class="sm" style="margin:4px 0 0">${bits.join(' · ')}${mine.rp?` · <b>${mine.rp>0?'+':'−'}${Math.abs(mine.rp)} Punkte</b>`:''}</p>`;return h+'</div>'}
function renderHelp(){const el=$('helpBox');if(!el)return;const pl=players(),me=pl.find(p=>p.me);
 if(G.mode!=='multi'||!MR||MR.status!=='playing'||!me||me.hp>0||me.helped||MR.phase==='reveal'&&MR.reveal&&MR.reveal.decided){clearHelp();return}
 const to=pl.filter(p=>!p.me&&p.hp>0);if(!to.length){clearHelp();return}el.classList.remove('hide');
 const h=`<p class="sm" style="margin:0 0 6px"><b>📦 Hilfslieferung</b> · einmal pro Partie, an einen anderen Bunker:</p>`+to.map(p=>`<div class="row" style="gap:6px;margin:4px 0"><b style="color:${p.c};min-width:90px">${esc(p.n.slice(0,12))}</b><button class="btn" data-help="hp" data-to="${p.id}" ${p.hp>=HM()?'disabled':''}>+20 HP</button><button class="btn" data-help="en" data-to="${p.id}" ${(p.en??16)>=16?'disabled':''}>+2 Energie</button></div>`).join('');
 if(el.dataset.h!==h){el.dataset.h=h;el.innerHTML=h}}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-help]');if(!b||!mCode)return;b.disabled=true;SFX.tap();
 try{const r=await api('api_room_help',{code:mCode,to:b.dataset.to,kind:b.dataset.help});toast(`Hilfslieferung unterwegs: +${r.help.gain} ${r.help.kind==='hp'?'HP':'Energie'}`,'#5fe08a');mApply(r)}catch(_){b.disabled=false}});
// Uhr für die Meldung: zeigt die Restzeit; ist sie abgelaufen, fragt der Browser einmal nach, damit der Server aufdeckt
let mOff=0,mLate=-1;setInterval(()=>{const el=$('mTimer');if(!el)return;const until=MR&&(MR.phase==='funk'?MR.funkUntil:MR.phase==='dec'?MR.dec&&MR.dec.until:MR.voteUntil);if(G.mode!=='multi'||!MR||MR.status!=='playing'||MR.phase==='reveal'||!until){el.classList.add('hide');return}
 const left=until-(Date.now()+mOff),s=Math.max(0,Math.ceil(left/1000)),ds=MR.decideSecs||10;el.classList.remove('hide');
 if(MR.phase==='funk'){const fs=Math.max(0,s-ds);el.textContent=fs>0?'📡 Funk '+fs+' s':'⚖ Entscheiden '+s+' s';el.classList.toggle('low',fs===0);renderRiss()}else if(MR.phase==='dec'){el.textContent='🗳 '+s+' s';el.classList.toggle('low',s<=5);mDecT()}else{el.textContent='⏱ '+s+' s';el.classList.toggle('low',s<=5)}
 const key=MR.rid+':'+MR.idx+':'+MR.phase+':'+until;if(left<-1500&&mLate!==key&&mCode){mLate=key;api('api_room_heartbeat',{code:mCode},{quiet:true}).then(mApply).catch(()=>{setTimeout(()=>{if(mLate===key)mLate=''},3000)})}},250);
function renderChat(){const ms=(MR&&MR.msgs)||[],pl=players(),col=n=>(pl.find(p=>p.n===n)||{c:'#ccc'}).c;const h=ms.map(m=>`<p><b style="color:${col(m.n)}">${esc(m.n)}:</b> ${esc(m.m)}</p>`).join('')||'<p class="mut">Noch kein Funkverkehr.</p>';
 ['msgs','msgs2'].forEach(id=>{const el=$(id);if(el.dataset.h===h)return;el.dataset.h=h;el.innerHTML=h;el.scrollTop=el.scrollHeight})}
async function sendChat(inp){const t=$(inp).value.trim().slice(0,140);if(!t||!mCode)return;$(inp).value='';SFX.tap();try{mApply(await api('api_room_chat',{code:mCode,msg:t}))}catch(e){$(inp).value=t}}
$('bHost').onclick=()=>mJoin('',true);$('resume').addEventListener('click',e=>{const b=e.target.closest('[data-resume]');if(b)mJoin(b.dataset.resume,false)});
$('bJoin').onclick=()=>{const c=$('jc').value.trim();if(c.length<5){toast('Bitte den 5-stelligen Code eingeben.','#ff3b3b');return}mJoin(c,false)};
$('bLeave').onclick=()=>{mLeave(true);renderEndzeit()};
$('bCopy').onclick=async()=>{const link=location.origin+location.pathname+'#raum-'+mCode;try{await navigator.clipboard.writeText(`Spiel mit mir Endzeit! Raum-Code ${mCode}: ${link}`);$('bCopy').textContent='Einladung kopiert'}catch(e){$('bCopy').textContent=link}};
$('bStart').onclick=async()=>{$('bStart').disabled=true;try{mApply(await api('api_room_start',{code:mCode}))}catch(e){$('bStart').disabled=false}};
$('bReveal').onclick=async()=>{try{mApply(await api('api_room_reveal',{code:mCode,idx:MR&&MR.idx,phase:MR&&MR.phase}))}catch(e){}};
$('cf').onsubmit=e=>{e.preventDefault();sendChat('ci')};$('cf2').onsubmit=e=>{e.preventDefault();sendChat('ci2')};
/* ---------- Konto & Start ---------- */
let authMode='login',booted=false;
function authScreen(){$('intro').classList.remove('hide','out');$('ic').classList.add('dim');$('ititle').classList.remove('hide');$('term').classList.remove('hide');$('tlines').textContent='> ANMELDUNG ERFORDERLICH\n';$('welcome').classList.add('hide');$('authbox').classList.remove('hide');setAuthMode(authMode)}
function setAuthMode(m){authMode=m;document.querySelectorAll('#authTabs [data-m]').forEach(b=>b.classList.toggle('on',b.dataset.m===m));$('aName').classList.toggle('hide',m!=='reg');$('aName').required=m==='reg';$('aGo').textContent=m==='reg'?'Konto erstellen':'Anmelden';$('aPw').autocomplete=m==='reg'?'new-password':'current-password';$('aForgot').classList.toggle('hide',m!=='login'||NET.driver!=='supabase');$('aMsg').textContent=''}
$('authTabs').addEventListener('click',e=>{const b=e.target.closest('[data-m]');if(b){SFX.tap();setAuthMode(b.dataset.m)}});
$('authf').onsubmit=async e=>{e.preventDefault();const em=$('aMail').value.trim(),pw=$('aPw').value,nm=$('aName').value.trim();const msg=$('aMsg');msg.style.color='';
 if(authMode==='reg'&&(nm.length<2||nm.length>20)){msg.textContent='Der Spielername braucht 2 bis 20 Zeichen.';return}if(pw.length<8){msg.textContent='Das Passwort braucht mindestens 8 Zeichen.';return}
 $('aGo').disabled=true;msg.textContent=authMode==='reg'?'Konto wird erstellt …':'Anmeldung läuft …';
 try{if(authMode==='reg'){const r=await NET.signUp(em,pw);if(r.confirm){msg.style.color='var(--ok)';msg.textContent='Fast geschafft: Bestätige den Link in deiner E-Mail und melde dich dann hier an.';try{localStorage.setItem('endzeit-pending-name',nm)}catch(_){}setAuthMode('login');$('aMsg').textContent='Bestätige den Link in deiner E-Mail, dann hier anmelden.';return}
   await refreshMe();await api('api_set_name',{name:nm}).then(setState)}
  else{await NET.signIn(em,pw);await refreshMe();let pn=null;try{pn=localStorage.getItem('endzeit-pending-name')}catch(_){}if(pn&&P.name==='Überlebender'){await api('api_set_name',{name:pn},{quiet:true}).then(setState).catch(()=>{});try{localStorage.removeItem('endzeit-pending-name')}catch(_){}}}
  $('aPw').value='';enterGame()}catch(err){msg.style.color='var(--red)';msg.textContent=err.message}finally{$('aGo').disabled=false}};
$('aForgot').onclick=async()=>{const em=$('aMail').value.trim();if(!em){$('aMsg').textContent='Gib zuerst deine E-Mail ein.';return}try{await NET.resetPassword(em);$('aMsg').style.color='var(--ok)';$('aMsg').textContent='Wir haben dir einen Link zum Zurücksetzen geschickt.'}catch(e){$('aMsg').textContent=e.message}};
function enterGame(){const rb=$('bootRetry');if(rb)rb.remove();SFX.snap();$('intro').classList.add('out');setTimeout(()=>$('intro').classList.add('hide'),600);
 const sm=/^#erwachen-([A-Za-z0-9]{5})$/.exec(location.hash||'');if(sm&&window.SP){SP.join(sm[1]);return}const am=/^#auge-([A-Za-z0-9]{5})$/.exec(location.hash||'');if(am&&window.AUGE){AUGE.join(am[1]);return}const m=/^#raum-([A-Za-z0-9]{5})$/.exec(location.hash||'');if(m){$('jc').value=m[1].toUpperCase();mJoin(m[1],false).then(()=>{if(!mCode)renderStart()});return}renderStart()}
$('enter').onclick=enterGame;
$('aOut').onclick=async()=>{await NET.signOut();P.id=null;authScreen()};
$('bLogout').onclick=async()=>{mLeave(true);await NET.signOut();P.id=null;toast('Abgemeldet');authScreen()};
$('bName').onclick=()=>{$('nameF').classList.toggle('hide');$('nmNew').value=P.name||'';$('nmNew').focus()};
$('nameF').onsubmit=async e=>{e.preventDefault();try{setState(await api('api_set_name',{name:$('nmNew').value}));$('nameF').classList.add('hide');toast('Name gespeichert');renderStart()}catch(err){}};
async function afterIntro(){if(booted)return;booted=true;$('tlines').textContent+='> VERBINDE MIT DEM SERVER …\n';
 try{const u=await NET.init();if(u&&NET.recovery){$('tlines').textContent+='> NEUES PASSWORT FESTLEGEN\n';$('authbox').classList.add('hide');$('pwNew').classList.remove('hide');$('pwNewIn').focus({preventScroll:true});return}
  if(u){await refreshMe();$('tlines').textContent+='> IDENTITÄT BESTÄTIGT\n';$('wName').textContent=P.name;$('welcome').classList.remove('hide');$('enter').focus({preventScroll:true});if(NET.linkError)toast('Der Link aus der E-Mail ist ungültig oder abgelaufen.','#ff3b3b');return}}
 catch(e){$('tlines').textContent+='> '+e.message.toUpperCase()+'\n';if(/config\.js/.test(e.message)){$('authbox').classList.add('hide');return}if(/geladen|Verbindung/.test(e.message)){$('authbox').classList.add('hide');bootRetry();return}bootRetry()}
 $('authbox').classList.remove('hide');setAuthMode('login');if(NET.linkError)$('aMsg').textContent='Der Link aus der E-Mail ist ungültig oder abgelaufen. Fordere einfach einen neuen an.'}
function bootRetry(){if($('bootRetry'))return;const b=document.createElement('button');b.type='button';b.className='btn pri';b.id='bootRetry';b.textContent='Erneut verbinden';b.onclick=()=>{b.remove();booted=false;afterIntro()};$('term').appendChild(b);b.focus({preventScroll:true})}
$('pwNew').onsubmit=async e=>{e.preventDefault();const pw=$('pwNewIn').value,msg=$('pwNewMsg');msg.style.color='';if(pw.length<8){msg.textContent='Das Passwort braucht mindestens 8 Zeichen.';return}
 $('pwNewGo').disabled=true;try{await NET.updatePassword(pw);$('pwNewIn').value='';msg.textContent='';$('pwNew').classList.add('hide');$('tlines').textContent+='> PASSWORT GEÄNDERT\n';toast('Neues Passwort gespeichert');booted=false;afterIntro()}catch(err){msg.style.color='var(--red)';msg.textContent=err.message}finally{$('pwNewGo').disabled=false}};
applyEq();setDoom(.35);
if(window.ENDZEIT&&window.ENDZEIT.env&&window.ENDZEIT.env!=='live'){const t=document.createElement('div');t.className='envtag';t.textContent='Testversion: '+window.ENDZEIT.env;document.body.appendChild(t)}
addEventListener('error',e=>{try{toast('Kurzer Fehler: '+String(e.message||'').slice(0,80),'#ff3b3b')}catch(_){}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&P.id){refreshMe().then(()=>{if(!$('sEndzeit').classList.contains('hide'))renderStart2();if(!$('sBunker').classList.contains('hide'))renderBunker()}).catch(()=>{});if(mCode)mFetch()}});
// Schnittstelle für Zusatz-Module (spirit.js)
window.APP={$,esc,api,toast,show,renderStart,wait,soloGo:m=>soloGo(m),get P(){return P}};
}
