/* Endzeit – Der Orden: der Weg in die ELITE (Oberfläche).
   Drei Säulen (Endzeit, Funkraum, Archiv) mit je 6 Prüfungen, 3 pro Säule sind nötig (seit 1.2).
   Sind alle drei erfüllt, wird man vom Server in die Elite aufgenommen. Diese Datei zeigt nur an.
   Nutzt aus app.js: $, esc, show, renderStart. */
window.ORDEN=(()=>{
const{$,esc,show,renderStart,toast}=window.APP;
const api=(fn,a,o)=>window.APP.api(fn,a,o).catch(()=>null);
let prof=null,base=null,last=null;
const fmt=n=>Number(n||0).toLocaleString('de-DE');
const KEY=['endzeit','erwachen','auge'],NAMEN={endzeit:'Endzeit-Einschätzung',erwachen:'Funkraum · Erwachen & Tagesfrage',auge:'Archiv · DAS AUGE'};
const TIP={endzeit:'Mehrspieler-Partien ab 2 Spielern · +10 pro Partie, +15 für den Sieg, +1 je überlebte Runde (max. 10)',
 erwachen:'Mehrspieler-Partien ab 3 Spielern · +10 pro Partie, +15 für den Sieg, +4 je gewonnene Runde (max. 20)',
 auge:'Mehrspieler-Partien ab 3 Spielern · +10 pro Partie, +15 für den Sieg, +4 je gewonnene Runde (max. 20)'};
const GO={endzeit:()=>$('mEnd').click(),erwachen:()=>$('mSp').click(),auge:()=>$('mAu').click()};
async function home(){const s=await api('api_o_me');if(!s)return;show('sOrden');
 if(!base)base=ORDENBASE.mount($('orCv'));
 const fill=s.pillars.map(p=>Math.min(1,p.pts/p.max));
 if(last)s.pillars.forEach((p,i)=>{if(p.pts>last.pillars[i].pts)base.pulse(i)});
 base.set({fill,elite:s.elite});last=s;prof=s;render();
 if(s.newElite)ascend()}
function render(){const s=prof;$('sOrden').classList.toggle('elite',s.elite);
 $('orCharge').textContent=s.charge+' %';
 $('orTitle').innerHTML=s.elite?`Du bist <b>ELITE</b> · Auserwählter Nr. ${s.eliteNr}`:(s.exam&&s.exam.open?'Alle Säulen erfüllt. Bestehe die letzte Nacht.':'Erfülle in jeder Säule 3 Prüfungen. Dann wartet die letzte Nacht.');
 if(s.luxNew){s.luxNew=false;toast('Belohnung der Elite: Kosmisches Bewusstsein und Das Allsehende Auge stehen jetzt in Funkraum und Archiv.','#ffd23f');}
 if(s.neu&&s.neu.length){const all=s.pillars.flatMap(p=>p.trials||[]);s.neu.forEach((id,k)=>{const x=all.find(t=>t.id===id);if(x)setTimeout(()=>toast('Prüfung erfüllt: '+x.n,'#ffd23f'),k*900)})}
 $('orRare').innerHTML=s.eliteCount?`Erst <b>${fmt(s.eliteCount)}</b> von ${fmt(s.players)} Spielern haben es geschafft – das sind <b>${String(s.elitePct).replace('.',',')} %</b>.`:`Noch hat es <b>niemand</b> von ${fmt(s.players)} Spielern geschafft. Wirst du der Erste?`;
 $('orPil').innerHTML=s.pillars.map((p,i)=>{const pc=Math.min(100,Math.floor(p.pts/p.max*100)),left=Math.max(0,p.perDay-p.today),full=p.pts>=p.max;
  return`<div class="opil p${i} ${full?'full':''}"><span class="orkick">${esc(NAMEN[KEY[i]])}</span><b>${esc(p.n)}</b>
   <div class="opbar"><i style="width:${pc}%"></i></div><div class="row" style="justify-content:space-between"><span><b>${p.done}</b> von ${p.need} Prüfungen</span><span class="sm">${pc} %</span></div>
   <p class="sm omut">${full?'<b class="okc">Säule erfüllt ✓</b>':`Erfülle 3 der 6 Prüfungen.`}${p.credit?` Aus deinem bisherigen Fortschritt gutgeschrieben: <b>${p.credit}</b>.`:''}</p>
   <ul class="otr">${(p.trials||[]).map(x=>`<li class="${x.ok?'ok':''}">${x.ok?'✓':'○'} ${esc(x.n)}${x.solo?' <small>allein/zu zweit</small>':''}</li>`).join('')}</ul>${full?'':`<button class="btn" data-go="${KEY[i]}">Zum Modus →</button>`}</div>`}).join('');
 $('orPil').querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>GO[b.dataset.go]());
 const ex=s.exam||{},nb=$('orNacht');nb.classList.toggle('hide',s.elite||!ex.open);
 if(!s.elite&&ex.open){nb.innerHTML=`<span class="orkick">Abschlussprüfung</span><b>Die letzte Nacht</b><p class="sm omut">Alle Warnungen sind gleichzeitig wahr geworden. Weltwerte starten bei 1, du hast nur 12 Energie. Steht dein Bunker am Ende noch, wirst du in die Elite aufgenommen.</p>`
  +(ex.passed?'<p class="okc"><b>Bestanden ✓</b></p>':ex.today?'<p class="sm omut">Heute hast du es schon versucht. Morgen wieder.</p>':'<button class="btn" id="orNachtGo">Die letzte Nacht antreten</button>')
  +(ex.tries?`<p class="sm omut">Bisherige Versuche: ${ex.tries}</p>`:'');
  const g=$('orNachtGo');if(g)g.onclick=()=>{try{SFX.tap()}catch(e){}GO.endzeit();setTimeout(()=>window.APP.soloGo('nacht'),60)}}
 $('orHall').classList.toggle('open',s.elite);
 $('orHallTxt').innerHTML=s.elite?`Willkommen in der Halle der Elite, <b>Auserwählter Nr. ${s.eliteNr}</b>. Du gehörst zu den ${String(s.elitePct).replace('.',',')} %, die alle drei Wege gegangen sind.`
  :'Hinter diesen Toren liegt die Halle der Elite. Nur wer alle drei Säulen erfüllt und die letzte Nacht übersteht, darf eintreten. Was dort wartet, erfahren nur die Auserwählten.';
 api('api_o_elite',{},{quiet:true}).then(l=>{if(!l)return;$('orList').innerHTML=l.length?l.map(x=>`<li class="${x.me?'me':''}"><b>Nr. ${x.nr}</b> ${esc(x.name)}<small>${new Date(x.at).toLocaleDateString('de-DE')}</small></li>`).join(''):'<li class="omut">Die Liste ist noch leer. Der erste Name wird hier für immer stehen.</li>'})}
// Aufnahme in die Elite: Licht, Säulen, Schrift – einmalig und groß
// 1.3: erst öffnet sich die Tresortür (3 s), dann kommt die große Aufnahme
// Wer die Halle vorher verlässt, sieht die Aufnahme beim nächsten Besuch (erst dann wird sie bestätigt)
function ascend(){const here=()=>!$('sOrden').classList.contains('hide'),rm=matchMedia('(prefers-reduced-motion: reduce)').matches;
 base.ascend();$('orCv').scrollIntoView({block:'center',behavior:rm?'auto':'smooth'});try{SFX.rumble(rm?.8:2.6)}catch(e){}setTimeout(()=>{if(here())try{SFX.stamp()}catch(e){}},rm?300:2500);
 const o=$('eliteOv');setTimeout(()=>{if(!here())return;api('api_o_ack',{},{quiet:true});o.querySelector('.eln').textContent='Auserwählter Nr. '+prof.eliteNr;o.classList.remove('hide');void o.offsetWidth;o.classList.add('go');
 try{SFX.coin();setTimeout(()=>SFX.coin(),500);setTimeout(()=>SFX.coin(),1100)}catch(e){}},rm?400:3000);
 $('eliteOk').onclick=()=>{o.classList.add('hide');o.classList.remove('go')}}
$('orBack').onclick=()=>{try{SFX.tap()}catch(e){}renderStart()};
return{home}})();
