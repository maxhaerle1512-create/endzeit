/* Endzeit – Modus „Verschwörungstheorien“ mit Basis „DAS AUGE“ (Oberfläche).
   Regeln, Zeiten, Wertung und Belohnungen entscheidet der Server (api_c_*, api_sp_* mit mode 'auge'). Diese Datei zeigt nur an. */
window.AUGE=(()=>{
const{$,esc,api,toast,show,renderStart}=window.APP;
const T=['S','A','B','C','D','F'],TN=['Praktisch bewiesen','Sehr plausibel','Könnte sein','Unwahrscheinlich','Sehr unwahrscheinlich','Reine Erfindung'];
const TC=['#3dff8a','#a5ff3d','#ffe03d','#ffa53d','#ff6a3d','#ff2a3d'];
let prof=null,base=null,tab='gad',busy=false,prevMus=null,solo=null,code='',R=null,off=0,poll=null,un=null,key='',draft={tier:null,text:''};
const go=id=>{if($(id).classList.contains('hide'))show(id)};
const fmt=n=>Number(n||0).toLocaleString('de-DE');
const sh=()=>prof&&prof.shop||{gad:{},mus:{},fx:{}};
const L=k=>+((prof&&prof.lvl)||{})[k]||0;
const LUX=new Set(['allsehend','c_lux']);
// 1.3: gemalte Bilder im Shop. Gadgets zeigen ihr Bild, Musik und Effekte einen Ausschnitt der Kammer.
const ART={monitor:'au_monitor',faden:'au_pinnwand',akten:'au_akten',pinnwand:'au_pinnwand',kamera:'au_kamera',enthuellung:'au_enthuellung',allsehend:'au_allsehend'};
function art(sec,id,k){if(sec==='gad'&&ART[id])return`<div class="aart${id==='faden'?' fad':''}"><img src="img/${ART[id]}.webp" alt="" loading="lazy"></div>`;
 return`<div class="aart bg" style="background-position:${(k*37)%100}% ${(k*61)%100}%"><span>${sec==='mus'?'♫':'✹'}</span></div>`}
const DESC={monitor:'Mehr Überwachungs-Bildschirme an der Wand. Jede Stufe +2.',faden:'Rote Fäden verbinden deine Beweise – ab Stufe 2 auch mit den Bildschirmen.',akten:'Ein weiterer Aktenschrank. Manchmal klemmt eine Schublade auf.',pinnwand:'Größere Pinnwand, mehr Zeitungsausschnitte und Fotos.',kamera:'Deckenkameras, die den Raum abtasten.',enthuellung:'Endziel: Projektorstrahl und die gestempelte Akte „ENTHÜLLT“.',allsehend:'Luxus: Ein riesiges Auge öffnet sich über der Kammer und verfolgt alles.',
 c_paranoia:'Tiefes Brummen, unruhiger Puls.',c_akten:'Tropfen, Lüftung, ein langsamer Loop aus dem Keller.',c_neon:'Kühle Synth-Melodie unter Neonröhren.',c_funk:'Rauschen und Morsezeichen aus dem Funkgerät.',c_lux:'Luxus: Düstere Orchester-Flächen mit Pauken.',
 leucht:'Die roten Fäden glühen und Lichtpunkte wandern daran entlang.',flackern:'Die Bildschirme flackern unruhig.',rauschen:'Bildrauschen auf allen Monitoren.',zoom:'Die Kamera zoomt langsam in die Kammer und wieder heraus.',lupe:'Ein pulsierendes Vergrößerungsglas wandert über die Beweise.'};
const IC={mondlandung:'🌕',flacheerde:'🌍',chemtrails:'✈️',mkultra:'🧪',tuskegee:'⚕️',northwoods:'📜',nsa:'📡',tonkin:'⚓',tabak:'🚬',zucker:'🍬',diesel:'🚗',cointelpro:'🕵️',gladio:'🗝️',phoebus:'💡',akustikkatze:'🐈',ufostudie:'🛸',mockingbird:'📰',obsoleszenz:'🖨️',wolken:'🌧️',jfk:'🎞️',handy:'📱',deadinternet:'🤖',simulation:'🧩',krebs:'💊',
 '911':'🗂️',area51:'🌵',roswell:'🛸',shakespeare:'🪶',['5g']:'📶',impfchip:'🔬',fluorid:'🚰',elvis:'🎸',paulisdead:'🎵',avril:'🎤',birds:'🐦',bielefeld:'🗺️',phantomzeit:'⏳',hohleerde:'🕳️',titanic:'🚢',pyramiden:'🔺',haarp:'⚡',nibiru:'🪐',mandela:'🧠',dinos:'🦖',denver:'🛬',smarttv:'📺',duft:'🛒',bewertungen:'⭐',voynich:'📖',napoleon:'👑',wow:'📻',atlantis:'🌊'};
function music(id){try{SFX.music(id||'')}catch(e){}}
function setInd(){$('auInd').innerHTML=`${fmt(prof.indizien)} ✦ <small>Relikte</small>`}
function baseState(){return{lvl:{...(prof.lvl||{})},fx:{...((prof.eq||{}).fx||{})},focus:null}}

/* ---------- Akte: Bild (echtes Bild, sonst gezeichnete Akte) ---------- */
function akte(th,big){const img=th.img?`<img src="${esc(th.img)}" alt="" loading="lazy" onerror="this.remove()">`:'';
 return`<div class="aakte ${big?'big':''}">${img}<span class="aico" aria-hidden="true">${IC[th.id]||'📁'}</span><span class="astamp">VERSCHLUSSSACHE</span><span class="acat">${esc(th.cat||'')}</span></div>`}
/* ---------- Vorlesen (Browser-Sprachausgabe, optional) ---------- */
const TTS='speechSynthesis' in window;let speaking='';
function say(id,text){if(!TTS)return toast('Vorlesen wird von diesem Browser nicht unterstützt','#ff2a3d');const s=speechSynthesis;
 if(speaking===id){s.cancel();speaking='';marks();return}s.cancel();const u=new SpeechSynthesisUtterance(text);u.lang='de-DE';u.rate=1;
 const v=s.getVoices().find(v=>/^de/i.test(v.lang));if(v)u.voice=v;u.onend=u.onerror=()=>{if(speaking===id){speaking='';marks()}};speaking=id;marks();s.speak(u)}
function marks(){document.querySelectorAll('[data-say]').forEach(b=>b.textContent=b.dataset.say===speaking?'■ Stopp':'🔊 Vorlesen')}
function hush(){if(TTS&&speaking){speechSynthesis.cancel();speaking=''}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-say]');if(b)say(b.dataset.say,b.dataset.txt)});
const sayBtn=(id,txt)=>TTS?`<button class="btn sm2 asay" data-say="${esc(id)}" data-txt="${esc(txt)}">🔊 Vorlesen</button>`:'';
function claimBox(th){return`<div class="aclaim"><div class="row" style="justify-content:space-between;align-items:center;gap:8px"><b class="awb">Es wird behauptet:</b>${sayBtn('c'+th.id,'Es wird behauptet: '+th.claim)}</div><p>„${esc(th.claim)}“</p></div>`}
/* Einordnung + Faktenlage + Community */
function truth(th,mine){const cm=th.comm||{},d=cm.dist||[0,0,0,0,0,0],n=cm.n||0,mx=Math.max(1,...d);
 return`<div class="atruth"><div class="row" style="justify-content:space-between;align-items:center;gap:8px"><b class="agr">Faktenlage (zählt für Punkte): <span class="atier" style="--c:${TC[th.expert]}">${T[th.expert]}</span> ${TN[th.expert]}</b>${sayBtn('t'+th.id,'Was dran ist: '+th.check)}</div>
  <p>${esc(th.check)}</p>
  <p class="sm amut" style="margin:14px 0 4px;border-top:1px solid #ffffff22;padding-top:10px"><b>Meinung der Gruppe</b> (nur zum Vergleich, zählt nicht): ${n?`${n} Einordnung${n===1?'':'en'}, Mittel ${T[Math.round(cm.mean)]} (${String(cm.mean).replace('.',',')})`:'noch keine Einordnungen'}</p>
  <div class="adist" aria-label="Verteilung der Einordnungen">${d.map((c,i)=>`<div class="${i===mine?'me':''}"><i style="height:${Math.round(c/mx*100)}%;background:${TC[i]}"></i><span>${T[i]}</span><small>${c}</small></div>`).join('')}</div></div>`}

/* ---------- Basis und Shop ---------- */
async function home(){const s=await api('api_c_me');if(!s)return;prof=s;stopRoom();hush();show('sAuge');setInd();
 if(prevMus===null)prevMus=(APP.P.eq&&APP.P.eq.music)||'';music(prof.eq.mus);
 if(!base)base=AUGEBASE.mount($('auCv'));base.set(baseState());renderShop();
 $('auStats').textContent=`Enthüllung ${s.erl} % · ${s.rated} von ${s.theories} Theorien eingeordnet · Bestwert allein: ${fmt(s.soloBest)}`;
 $('auResume').innerHTML=(s.active?`<button class="btn" style="width:100%;margin-top:8px" id="auRes">Zurück in Raum ${esc(s.active)}</button>`:'');
 if(s.active)$('auRes').onclick=()=>join(s.active)}
function renderShop(){const S=sh();document.querySelectorAll('#auTabs .btn,.aunode').forEach(b=>b.classList.toggle('on',b.dataset.tab===tab));let h='';
 if(tab==='gad')h=Object.entries(S.gad).map(([id,g])=>{const lv=L(id),max=g.p.length,nx=g.p[lv],need=Object.entries(g.need||{}).filter(([k,v])=>L(k)<v);
  return`<div class="ai ${LUX.has(id)?'lux':''}">${LUX.has(id)?'<span class="luxb">LUXUS</span>':''}${art('gad',id)}<b>${esc(g.n)} <span class="sm amut">Stufe ${lv}/${max}</span></b><p>${DESC[id]||''}</p>${need.length?`<p style="color:#ff6a7a">Braucht: ${need.map(([k,v])=>esc(S.gad[k].n)+' '+v).join(', ')}</p>`:''}
   ${lv>=max?'<p style="color:#3dff8a">Vollständig ausgebaut</p>':`<div class="row"><button class="btn" data-pv="gad" data-id="${id}">Vorschau</button>${id==='allsehend'?'<span class="sm" style="color:#ffd23f;align-self:center">◬ Nur für die Elite (Belohnung des Ordens)</span>':`<button class="btn ${prof.indizien>=nx&&!need.length?'aug':''}" data-buy="${id}" data-exp="${lv}" ${prof.indizien<nx||need.length?'disabled':''}>${fmt(nx)} ✦</button>`}</div>`}</div>`}).join('');
 else h=Object.entries(S[tab]).map(([id,g],k)=>{const own=(prof.own||[]).includes(id),onx=tab==='mus'?prof.eq.mus===id:!!(prof.eq.fx||{})[id];
  return`<div class="ai ${LUX.has(id)?'lux':''}">${LUX.has(id)?'<span class="luxb">LUXUS</span>':''}${art(tab,id,k)}<b>${esc(g.n)}</b><p>${DESC[id]||''}</p>${own?`<button class="btn ${onx?'aug':''}" data-${tab==='mus'?'mus':'fx'}="${id}">${tab==='mus'?(onx?'Läuft · ausschalten':'Abspielen'):(onx?'An · ausschalten':'Einschalten')}</button>`:
   `<div class="row"><button class="btn" data-pv="${tab}" data-id="${id}">${tab==='mus'?'Anhören':'Vorschau'}</button><button class="btn ${prof.indizien>=g.p?'aug':''}" data-buy="${id}" ${prof.indizien<g.p?'disabled':''}>${fmt(g.p)} ✦</button></div>`}</div>`}).join('');
 $('auItems').innerHTML=`<div class="agrid">${h}</div>`}
/* Vorschau: 12 s ansehen bzw. anhören, ohne zu kaufen */
let pvT=null,pvEnd=0;
function preview(sec,id){stopPreview(true);const st=baseState();let name='';
 if(sec==='gad'){const g=sh().gad[id];st.lvl[id]=Math.min(g.p.length,L(id)+1);st.focus=id;for(const[k,v]of Object.entries(g.need||{}))st.lvl[k]=Math.max(st.lvl[k]||0,v);if(id==='allsehend')st.lvl.enthuellung=1;name=g.n+' (Stufe '+st.lvl[id]+')'}
 else if(sec==='fx'){st.fx[id]=true;name=sh().fx[id].n}else{music(id);name=sh().mus[id].n}
 base.set(st);if(sec!=='mus')base.aha();$('auStage').scrollIntoView({behavior:'smooth',block:'nearest'});
 $('auTry').classList.remove('hide');$('auTryN').textContent=name;$('auTryBuy').dataset.id=id;$('auTryBuy').dataset.sec=sec;
 const price=sec==='gad'?sh().gad[id].p[L(id)]:sh()[sec][id].p,owned=sec==='gad'?L(id)>=sh().gad[id].p.length:(prof.own||[]).includes(id);
 $('auTryBuy').classList.toggle('hide',owned||price==null);$('auTryBuy').textContent='Kaufen · '+fmt(price)+' ✦';$('auTryBuy').disabled=prof.indizien<price;
 pvEnd=Date.now()+12000;pvT=setInterval(()=>{const s=Math.ceil((pvEnd-Date.now())/1000);$('auTryL').textContent=s+' s';if(s<=0)stopPreview()},250)}
function stopPreview(){if(!pvT)return;clearInterval(pvT);pvT=null;$('auTry').classList.add('hide');if(base&&prof)base.set(baseState());if(prof)music(prof.eq.mus)}
function ahaOv(text,big){const o=$('ahaOv');o.querySelector('b').textContent=text;o.classList.remove('hide','go','big');void o.offsetWidth;o.classList.add('go');if(big)o.classList.add('big');
 try{SFX.coin();setTimeout(()=>SFX.pick(),300)}catch(e){}clearTimeout(o.__t);o.__t=setTimeout(()=>o.classList.add('hide'),big?3400:2300)}
async function shop(a){if(busy)return;busy=true;try{const s=await api('api_c_shop',a);if(s){prof={...prof,...s};setInd();base&&base.set(baseState());renderShop();
  const n=(sh().gad[a.id]||sh().mus[a.id]||sh().fx[a.id]||{n:''}).n;if(a.act==='buy'&&!s.dup){base&&base.aha();ahaOv(n+' freigeschaltet',LUX.has(a.id));toast(n+' freigeschaltet','#ff2a3d')}if(a.act!=='fx')music(prof.eq.mus)}}finally{busy=false}}
$('auItems').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;SFX.init();
 if(b.dataset.pv){preview(b.dataset.pv,b.dataset.id);return}
 stopPreview();if(b.dataset.buy)shop({act:'buy',id:b.dataset.buy,...(b.dataset.exp!=null?{expect:+b.dataset.exp}:{})});
 else if(b.dataset.mus)shop({act:'music',id:prof.eq.mus===b.dataset.mus?'':b.dataset.mus});else if(b.dataset.fx)shop({act:'fx',id:b.dataset.fx})});
document.querySelectorAll('#auTabs .btn,.aunode').forEach(b=>b.addEventListener('click',()=>{tab=b.dataset.tab;SFX.tap();renderShop();if(b.classList.contains('aunode'))$('auShop').scrollIntoView({behavior:'smooth',block:'nearest'})}));
$('auTryX').onclick=()=>stopPreview();$('auTryBuy').onclick=()=>{const id=$('auTryBuy').dataset.id,sec=$('auTryBuy').dataset.sec;stopPreview();shop({act:'buy',id,...(sec==='gad'?{expect:L(id)}:{})})};
$('auBack').onclick=()=>{stopPreview();hush();music(prevMus);prevMus=null;stopRoom();renderStart()};


/* ---------- Einzelspieler: Tierliste gegen die Faktenlage ---------- */
function tierButtons(sel,dis){return`<div class="atiers">${T.map((t,i)=>`<button class="atb ${sel===i?'on':''}" data-tier="${i}" style="--c:${TC[i]}" ${dis?'disabled':''}><b>${t}</b><span>${TN[i]}</span></button>`).join('')}</div>`}
$('auSolo').onclick=async()=>{SFX.init();stopPreview();const g=await api('api_c_solo_start');if(g){solo={g,res:null};go('sASolo');soloRender()}};
function soloRender(){const{g,res}=solo;hush();
 if(g.status!=='playing'&&!res)return soloEnd();
 const th=res?res.theory:g.theory;$('asHead').textContent=`Akte ${(res?res.pos:g.pos)+1} von ${g.len}`;$('asScore').innerHTML=`${fmt(g.score)} Punkte${g.streak>1?` · <b style="color:#ffe03d">Serie ×${g.streak}</b>`:''}`;
 let h=`<div class="atop">${akte(th,true)}<div><div class="sm amut">${esc(th.cat)}</div><h2 class="atitle">${esc(th.title)}</h2>${g.fresh===false&&!res?'<p class="sm" style="color:#ffe03d">Schon einmal eingeordnet: halbe Punkte, zählt nicht erneut für die Community.</p>':''}</div></div>${claimBox(th)}`;
 if(!res)h+=`<p class="sm amut" style="margin:12px 0 4px">Wie wahrscheinlich ist das Fakt? Ordne es ein:</p>${tierButtons(null,false)}`;
 else{const r=res;h+=`<div class="ares ${r.pts>=60?'hit':''}"><div class="apts">+${r.pts}</div><div>Deine Einordnung: <span class="atier" style="--c:${TC[r.tier]}">${T[r.tier]}</span> · Abstand zur Faktenlage ${String(r.dist).replace('.',',')}${r.gdist!=null?` · zur Gruppe ${String(r.gdist).replace('.',',')}`:''}${r.mult>1?` · Serie ×${String(r.mult).replace('.',',')}`:''}${r.fresh?'':' · Wiederholung (halbe Punkte)'}<br><small>+${r.ind} ✦ Relikte</small></div></div>${truth(r.theory,r.tier)}
  <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn aug" id="asNext">${g.status==='playing'?'Nächste Akte':'Auswertung'}</button></div>`}
 $('asBody').innerHTML=h;
 $('asBody').querySelectorAll('.atb').forEach(b=>b.onclick=async()=>{if(busy)return;busy=true;try{const s=await api('api_c_solo_answer',{run:g.run,pos:g.pos,tier:+b.dataset.tier});
   if(s&&s.result){solo={g:s,res:s.result};SFX.pick();if(s.result.pts>=60){ahaOv(s.result.pts>=100?'AHA! Volltreffer':'Aha! Nah dran');}soloRender();window.scrollTo({top:0,behavior:'smooth'})}}finally{busy=false}});
 if($('asNext'))$('asNext').onclick=()=>{solo.res=null;soloRender();window.scrollTo({top:0,behavior:'smooth'})}}
function soloEnd(){const g=solo.g,log=g.log||[];$('asHead').textContent='Auswertung';$('asScore').textContent=fmt(g.score)+' Punkte';
 $('asBody').innerHTML=`<h2 class="atitle">${g.score>=700?'Du durchschaust alles.':g.score>=400?'Gute Spürnase.':'Die Akten bleiben rätselhaft.'}</h2><p class="amut">+${fmt(g.indizien)} ✦ Relikte gesammelt.</p>
  <div class="alog">${log.map(r=>`<div><span class="atier" style="--c:${TC[r.tier]}">${T[r.tier]}</span> → <span class="atier" style="--c:${TC[r.theory.expert]}">${T[r.theory.expert]}</span> <b>${esc(r.theory.title)}</b><small>+${r.pts}</small></div>`).join('')}</div>
  <p class="sm amut">Links deine Einordnung, rechts die Faktenlage. Gewertet wird nur gegen die Faktenlage.</p>
  <div class="row" style="justify-content:center;gap:8px;margin-top:12px"><button class="btn aug" id="asAgain">Neue Akten</button><button class="btn" id="asHome">Zur Basis</button></div>`;
 $('asAgain').onclick=()=>$('auSolo').click();$('asHome').onclick=()=>home()}
$('asLeave').onclick=()=>{hush();home()};

/* ---------- Mehrspieler (Raumtechnik wie beim Erwachen, mode 'auge') ---------- */
$('auHost').onclick=async()=>{const s=await api('api_sp_create',{mode:'auge'});if(s)enter(s)};
$('auJoin').onclick=()=>{const c=$('auCode').value.trim().toUpperCase();if(c.length!==5)return toast('Bitte 5-stelligen Code eingeben','#ff2a3d');join(c)};
async function join(c){const s=await api('api_sp_join',{code:c});if(!s){if(!code)home();return}if(s.mode!=='auge'&&window.SP){return SP.join(c)}enter(s)}
function enter(s){stopPreview();code=s.code;try{history.replaceState(null,'',location.pathname+location.search+'#auge-'+code)}catch(e){}
 if(prevMus===null)prevMus=(APP.P.eq&&APP.P.eq.music)||'';apply(s);clearInterval(poll);poll=setInterval(()=>refresh(true),2000);if(un)un();un=NET.subscribeSpirit(s.rid,()=>refresh(true))}
function stopRoom(){for(const b in minis){Object.values(minis[b]).forEach(m=>m.base.destroy());for(const k in minis[b])delete minis[b][k];$(b).innerHTML='';$(b).dataset.room=''}clearInterval(poll);poll=null;if(un){un();un=null}code='';R=null;key='';try{if(/^#auge-/.test(location.hash))history.replaceState(null,'',location.pathname+location.search)}catch(e){}}
let rq=false;async function refresh(quiet){if(!code||rq)return;rq=true;try{const s=await api('api_sp_state',{code},{quiet});if(s)apply(s)}finally{rq=false}}
function apply(s){if(!s||s.code!==code)return;R=s;off=s.now-Date.now();if(s.status==='lobby')return lobby();go('sAPlay');play()}
const minis={};
function bases(boxId){const box=$(boxId),pl=[...(R.players||[])].sort((a,b)=>(b.me?1:0)-(a.me?1:0)),M=minis[boxId]||(minis[boxId]={});
 if(box.dataset.room!==String(R.rid)){Object.values(M).forEach(m=>m.base.destroy());for(const k in M)delete M[k];box.innerHTML='';box.dataset.room=R.rid}
 for(const p of pl){let m=M[p.id];if(!m){const el=document.createElement('div');el.className='ac'+(p.me?' me':'');el.innerHTML='<canvas></canvas><div class="acl"></div>';box.appendChild(el);m=M[p.id]={el,base:AUGEBASE.mount(el.querySelector('canvas'),{mini:true})}}
  const b=p.base||{lvl:{},fx:{},erl:0};m.base.set({lvl:b.lvl||{},fx:b.fx||{},glow:R.status==='lobby'?0:Math.min(1,p.score/Math.max(1,R.target||3))});
  const role=R.status==='playing'&&p.judge?'<span class="act j">Beurteiler</span>':R.status==='playing'&&R.phase==='write'&&p.done?'<span class="act d">✓ eingeordnet</span>':'';
  m.el.classList.toggle('off',!p.online);
  m.el.querySelector('.acl').innerHTML=`<b>${esc(p.name)}${p.me?' · deine Kammer':''}</b>${role}<span>Enthüllung ${b.erl||0} %${R.status!=='lobby'?` · <b style="color:#ff5a6a">${p.score}/${R.target||3}</b>`:''}</span>`}
 for(const id in M)if(!pl.some(p=>p.id===id)){M[id].base.destroy();M[id].el.remove();delete M[id]}}
// „Aha!“ bei Punktgewinn: Bildschirme flackern, Fäden leuchten – bei allen gleichzeitig
function aha(uid){for(const k in minis){const m=minis[k][uid];if(!m)continue;m.base.aha();m.el.classList.remove('aha');void m.el.offsetWidth;m.el.classList.add('aha');
  const f=document.createElement('div');f.className='afloat';f.textContent='AHA! +1';m.el.appendChild(f);setTimeout(()=>f.remove(),2600);setTimeout(()=>m.el.classList.remove('aha'),3000)}}
let tgt=3;
function lobby(){go('sALobby');$('alCode').textContent=R.code;bases('alPl');const n=R.players.filter(p=>p.online).length;
 $('alStart').classList.toggle('hide',!R.host);$('alStart').disabled=n<3;$('alTarget').classList.toggle('hide',!R.host);
 $('alTarget').querySelectorAll('button').forEach(b=>b.classList.toggle('on',+b.dataset.t===tgt));
 $('alHint').textContent=n<3?`Noch ${3-n} Spieler fehlen (online: ${n}).`:R.host?'Bereit. Du kannst beginnen.':'Warte, bis der Spielleiter beginnt.'}
$('alTarget').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;tgt=+b.dataset.t;SFX.tap();lobby()});
$('alStart').onclick=async()=>{const s=await api('api_sp_start',{code,target:tgt});if(s){SFX.coin();apply(s)}};
$('alLeave').onclick=$('agLeave').onclick=async()=>{hush();if(code)await api('api_sp_leave',{code},{quiet:true});home()};
$('alCopy').onclick=async()=>{const link=location.origin+location.pathname+'#auge-'+code;try{await navigator.clipboard.writeText(`Komm in DAS AUGE – Verschwörungstheorien einordnen! Code ${code}: ${link}`);$('alCopy').textContent='Einladung kopiert'}catch(e){$('alCopy').textContent=link}};
const WHY={keine_antworten:'Niemand hat rechtzeitig eingeordnet.',zeit_beurteiler:'Der Beurteiler hat nicht rechtzeitig gewählt – kein Punkt in dieser Runde.',beurteiler_weg:'Der Beurteiler ist nicht mehr da – kein Punkt in dieser Runde.'};
function play(){bases('agPl');if(R.status==='ended')return ended();
 const jn=(R.players.find(p=>p.judge)||{}).name||'?',k=[R.round,R.phase].join(':'),th=R.theory||(R.reveal&&R.reveal.theory)||{};
 $('agRound').textContent=`Akte ${R.round+1} · Ziel ${R.target} Punkte`;
 if(k!==key){hush();$('agTh').innerHTML=`<div class="atop">${akte(th)}<div><div class="sm amut">${esc(th.cat||'')}</div><h2 class="atitle">${esc(th.title||R.q||'')}</h2></div></div>${th.claim?claimBox(th):''}`}
 $('agRole').innerHTML=R.isJudge?'<b style="color:#ffe03d">Du bist Beurteiler.</b> Du wählst die überzeugendste Einordnung.':`Beurteiler: <b style="color:#ffe03d">${esc(jn)}</b>`;
 if(R.phase==='write'){
  if(R.isJudge){$('agBody').innerHTML=`<p class="amut">Die anderen ordnen gerade ein. <b id="agCnt">${R.written} von ${R.need}</b> fertig.</p>`}
  else if(k!==key){if(draft.round!==R.round)draft={round:R.round,tier:R.mineTier,text:R.mine||''};
   $('agBody').innerHTML=`<p class="sm amut" style="margin:0 0 6px">Wie wahrscheinlich ist das Fakt?</p>${tierButtons(draft.tier,false)}
    <textarea id="agTxt" maxlength="160" placeholder="Kurze Begründung, ein Satz (anonym bis zur Auflösung)"></textarea>
    <div class="row" style="justify-content:space-between;align-items:center;margin-top:8px"><span class="sm amut" id="agLen">0 / 160</span><button class="btn aug" id="agSend">Abgeben</button></div><p class="sm" id="agSent" style="color:#3dff8a"></p>`;
   const ta=$('agTxt');ta.value=draft.text||'';ta.oninput=()=>{draft.text=ta.value;$('agLen').textContent=ta.value.length+' / 160'};ta.oninput();
   $('agBody').querySelectorAll('.atb').forEach(b=>b.onclick=()=>{draft.tier=+b.dataset.tier;SFX.tap();$('agBody').querySelectorAll('.atb').forEach(x=>x.classList.toggle('on',x===b))});
   $('agSend').onclick=async()=>{if(draft.tier==null)return toast('Bitte zuerst eine Stufe von S bis F wählen','#ff2a3d');const t=ta.value.trim();if(t.length<2)return toast('Bitte schreib eine kurze Begründung','#ff2a3d');
    const s=await api('api_sp_answer',{code,round:R.round,tier:draft.tier,text:t});if(s){SFX.pick();apply(s)}}}
  if(!R.isJudge&&$('agSent'))$('agSent').textContent=R.mine?`✓ Abgegeben (${R.written} von ${R.need}). Du kannst bis zum Ende noch ändern.`:`${R.written} von ${R.need} haben abgegeben.`;
  if(R.isJudge&&$('agCnt'))$('agCnt').textContent=`${R.written} von ${R.need}`}
 else if(R.phase==='judge'&&k!==key){
  $('agBody').innerHTML=(R.isJudge?'<p style="color:#ffe03d;margin:0">Tippe auf die beste Einordnung. Namen siehst du erst danach.</p>':'<p class="amut" style="margin:0">Der Beurteiler prüft die Einordnungen. Alles anonym.</p>')+
   `<div class="aans">${(R.answers||[]).map(a=>`<button class="aa ${R.isJudge?'pick':''} ${a.mine?'mine':''}" data-tok="${esc(a.tok)}" ${R.isJudge?'':'tabindex="-1"'}><span class="atier" style="--c:${TC[a.tier]}">${T[a.tier]}</span> ${esc(a.text)}${a.mine?'<small>deine Einordnung</small>':''}</button>`).join('')}</div>`;
  if(R.isJudge)$('agBody').querySelectorAll('.aa').forEach(b=>b.onclick=async()=>{if(busy)return;busy=true;try{const s=await api('api_sp_pick',{code,round:R.round,tok:b.dataset.tok});if(s){SFX.coin();apply(s)}}finally{busy=false}})}
 else if(R.phase==='reveal'&&k!==key){const rv=R.reveal||{},mine=rv.winner===R.me,my=(rv.answers||[]).find(a=>a.id===R.me);
  $('agBody').innerHTML=(rv.winner?`<p style="margin:0;font-weight:800;color:#ffe03d">${mine?'AHA! Deine Einordnung hat überzeugt.':esc(rv.judgeName||'')+' wählt die Einordnung von '+esc(rv.winName||'')+'.'}</p>`:`<p style="margin:0;color:#ff6a7a">${WHY[rv.why]||'Kein Punkt in dieser Runde.'}</p>`)+
   `<div class="aans">${(rv.answers||[]).map(a=>`<div class="aa ${a.win?'win':''}"><span class="atier" style="--c:${TC[a.tier]}">${T[a.tier]}</span> ${esc(a.text)}<small>— ${esc(a.name)}${a.win?' · ✦ beste Begründung +1':''}${a.aim?' · 🎯 treffendste Einordnung +1':''}</small></div>`).join('')}</div>`+
   (rv.theory?truth(rv.theory,my?my.tier:null):'')+
   ((R.host||R.isJudge)?`<div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn aug" id="agNext">Weiter</button></div>`:'');
  if(rv.winner)aha(rv.winner);if(mine)ahaOv('AHA! +1 Punkt');if($('agNext'))$('agNext').onclick=async()=>{const s=await api('api_sp_next',{code,round:R.round});if(s)apply(s)};
  const nj=R.players.find(p=>p.id===R.nextJudge);if(nj)$('agBody').insertAdjacentHTML('beforeend',`<p class="sm amut">Nächster Beurteiler: ${esc(nj.name)}${nj.me?' (du)':''} · sobald jemand ${R.target} Punkte hat, ist Schluss.</p>`)}
 key=k}
function ended(){const F=R.final||{},st=F.standings||[],me=st.find(x=>x.id===R.me)||{};clearInterval(poll);poll=null;hush();if(key!=='ended'&&me.win)ahaOv(F.tie?'Geteilter Sieg · +'+fmt(me.licht)+' ✦':'Fall gelöst · +'+fmt(me.licht)+' ✦',true);
 $('agRound').textContent=`${F.rounds||R.round+1} Akten`;$('agTimer').textContent='';$('agRole').textContent='Auswertung';
 $('agTh').innerHTML=`<h2 class="atitle">${me.win?(F.tie?'Geteilter Sieg':'Du hast den Fall gelöst'):'Die Akten werden geschlossen'}</h2>`;
 $('agBody').innerHTML=`<div class="aans">${st.map(x=>`<div class="aa ${x.win?'win':''}"><b>${x.rank}. ${esc(x.name)}</b>${x.id===R.me?' (du)':''}<small>${x.score} Punkt${x.score===1?'':'e'} · +${fmt(x.licht)} ✦ Relikte</small></div>`).join('')}</div>
  <div class="row" style="justify-content:center;margin-top:12px"><button class="btn aug" id="agHome">Zur Kammer</button></div>`;
 $('agHome').onclick=()=>home();key='ended'}
setInterval(()=>{if(!R||R.status!=='playing'||!R.deadline||$('sAPlay').classList.contains('hide'))return;const s=Math.max(0,Math.ceil((R.deadline-(Date.now()+off))/1000)),el=$('agTimer');
 el.textContent=R.phase==='reveal'?`weiter in ${s} s`:`${s} s`;el.classList.toggle('low',s<=10&&R.phase!=='reveal');if(s===0&&!rq)refresh(true)},250);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&code)refresh(true)});
return{home,join}})();
