/* Endzeit – Modus „Der Orden“ (Oberfläche): Tempel, Der Riss, Der Kaninchenbau, Echos.
   Alle Regeln, Zeiten, Geheimnisse und Belohnungen entscheidet der Server (api_o_*, api_e_*). Diese Datei zeigt nur an.
   Nutzt aus app.js: $, esc, api, toast, show, renderStart. */
window.ORDEN=(()=>{
const{$,esc,toast,show,renderStart}=window.APP;
// Fehler zeigt api() schon als Hinweis an – hier nur abfangen, damit nichts unbehandelt bleibt
const api=(fn,a,o)=>window.APP.api(fn,a,o).catch(()=>null);
let prof=null,base=null,code='',R=null,off=0,poll=null,un=null,key='',busy=false,draft='',sel=null,J=null,jStage='',flags=new Set();
const fmt=n=>Number(n||0).toLocaleString('de-DE');
const go=id=>{if($(id).classList.contains('hide'))show(id)};
const NAME={riss:'Der Riss',kb:'Der Kaninchenbau'};
const tap=()=>{try{SFX.tap()}catch(e){}},coin=()=>{try{SFX.coin()}catch(e){}},pick=()=>{try{SFX.pick()}catch(e){}};
function light(text,big){const o=$('erlOv');o.querySelector('b').textContent=text;o.classList.remove('hide','go','big');void o.offsetWidth;o.classList.add('go');if(big)o.classList.add('big');coin();
 clearTimeout(o.__t);o.__t=setTimeout(()=>o.classList.add('hide'),big?3600:2600)}

/* ================= Tempel ================= */
async function home(){const s=await api('api_o_me');if(!s)return;const oldRang=prof?prof.rang:s.rang,oldFrag=prof?prof.frag.length:s.frag.length;prof=s;stopRoom();show('sOrden');
 if(!base)base=ORDENBASE.mount($('orCv'));base.set({rang:s.rang,frag:s.frag});
 if(s.rang>oldRang){base.pulse();light('Neuer Rang: '+s.ranks[s.rang].n,true)}else if(s.frag.length>oldFrag){base.pulse();light('Fragment gefunden ◆')}
 renderHome()}
function renderHome(){const s=prof,rk=s.ranks,cur=rk[s.rang],nx=rk[s.rang+1];
 $('orBw').innerHTML=`${fmt(s.bw)} ◬ <small>Bewusstsein</small>`;$('orRang').textContent=cur.n;
 const solvedNext=nx&&s.init.includes(s.rang+1);
 if(nx){const pc=Math.min(100,Math.round(s.bw/nx.bw*100));$('orBar').style.width=pc+'%';
  $('orNext').innerHTML=`Nächster Rang: <b>${esc(nx.n)}</b> · ${fmt(Math.min(s.bw,nx.bw))} / ${fmt(nx.bw)} ◬ · Initiation ${solvedNext?'<b class="okc">bestanden ✓</b>':'<b class="warnc">offen</b>'}<br><span class="sm">Geschenk: ${esc(nx.gift||'')}</span>`}
 else{$('orBar').style.width='100%';$('orNext').innerHTML='<b>Du bist erwacht.</b> Höher geht es im Orden nicht.'}
 // Spiele
 $('orResume').innerHTML=s.active?`<button class="btn org" id="orRes" style="width:100%;margin-top:8px">Zurück in ${esc(NAME[s.active.mode])} · Raum ${esc(s.active.code)}</button>`:'';
 if(s.active)$('orRes').onclick=()=>join(s.active.code);
 const z2=s.rang>=2;$('orZ2').disabled=!z2;$('orZ2').textContent=z2?'Das Innere betreten':'Das Innere · ab Seher';
 $('orEchoSt').textContent=`Diese Woche: ${s.echoWeek.passes} Orte geschafft · ${s.echoWeek.echos} Echos hinterlassen · insgesamt ${fmt(s.echoWeek.earned)} ◬ durch deine Echos`;
 $('orEchoRes').innerHTML=s.journey?`<button class="btn" id="orJRes" style="width:100%;margin-top:8px">Reise fortsetzen (Ort ${s.journey.pos})</button>`:'';if(s.journey)$('orJRes').onclick=()=>echoOpen();
 $('orKl').textContent=s.klarheit;
 // Rätsel
 const nextNr=(s.init.length?Math.max(...s.init):0)+1;
 $('orRid').innerHTML=s.riddles.map(r=>{const done=s.init.includes(r.nr);
  if(done)return`<div class="ori done"><b>Rätsel ${r.nr} ✓</b><p>${esc(r.hint)}</p></div>`;
  if(r.nr===nextNr)return`<div class="ori cur"><b>Rätsel ${r.nr} · Initiation zum ${esc(rk[r.nr].n)}</b><p>${esc(r.hint)}</p><form class="row" data-nr="${r.nr}"><input type="text" maxlength="40" placeholder="Deine Antwort" style="flex:1 1 140px" aria-label="Antwort auf Rätsel ${r.nr}"><button class="btn org">Prüfen</button></form></div>`;
  return`<div class="ori lock"><b>Rätsel ${r.nr}</b><p>Noch verschlossen.</p></div>`}).join('');
 $('orRid').querySelectorAll('form').forEach(f=>f.onsubmit=async e=>{e.preventDefault();const a=f.querySelector('input').value.trim();if(!a)return;
  const r=await api('api_o_solve',{nr:+f.dataset.nr,answer:a});if(!r)return;const old=prof.rang;prof={...prof,...r};
  if(r.solved){base.set({rang:r.rang,frag:prof.frag});base.pulse();light(r.rang>old?'Neuer Rang: '+prof.ranks[r.rang].n:'Initiation bestanden ✓',r.rang>old)}else{toast('Das ist es nicht. Sieh genauer hin.','#8a5cff')}renderHome()});
 // Saison
 const have=new Map(s.frag.map(f=>[f.nr,f]));
 $('orSaison').textContent=`Saison ${s.saison.nr} · „${s.saison.name}“ · ${s.frag.length} von ${s.saison.total} Fragmenten`;
 $('orFrag').innerHTML=Array.from({length:s.saison.total},(_,i)=>{const f=have.get(i+1);return f?`<div class="orf on"><b>${i+1}</b><span class="orl">${esc(f.l)}</span><p>${esc(f.t)}</p></div>`:`<div class="orf"><b>${i+1}</b><span class="orl">?</span><p>Noch nicht gefunden.</p></div>`}).join('');
 $('orRanks').innerHTML=rk.map((r,i)=>`<li class="${i<=s.rang?'on':''}"><b>${esc(r.n)}</b> · ${fmt(r.bw)} ◬${i?` + Rätsel ${i}`:''}${r.gift?` – ${esc(r.gift)}`:''}</li>`).join('')}
$('orBack').onclick=()=>{tap();stopRoom();renderStart()};
document.querySelectorAll('[data-orhost]').forEach(b=>b.onclick=async()=>{tap();const s=await api('api_o_create',{mode:b.dataset.orhost});if(s)enter(s)});
document.querySelectorAll('[data-orjoin]').forEach(b=>b.onclick=()=>{const c=$(b.dataset.orjoin).value.trim().toUpperCase();if(c.length!==5)return toast('Bitte 5-stelligen Code eingeben','#8a5cff');join(c)});

/* ================= Räume ================= */
async function join(c){const s=await api('api_o_join',{code:c});if(s)enter(s);else if(!code)home()}
function enter(s){code=s.code;key='';sel=null;try{history.replaceState(null,'',location.pathname+location.search+'#orden-'+code)}catch(e){}
 apply(s);clearInterval(poll);poll=setInterval(()=>refresh(true),2000);if(un)un();un=NET.subscribeOrden?NET.subscribeOrden(s.rid,()=>refresh(true)):null}
function stopRoom(){clearInterval(poll);poll=null;if(un){un();un=null}code='';R=null;key='';try{if(/^#orden-/.test(location.hash))history.replaceState(null,'',location.pathname+location.search)}catch(e){}}
let rq=false;async function refresh(quiet){if(!code||rq)return;rq=true;try{const s=await api('api_o_state',{code},{quiet});if(s)apply(s)}finally{rq=false}}
function apply(s){if(!s||s.code!==code)return;R=s;off=s.now-Date.now();if(s.status==='lobby')return lobby();go('sOPlay');play()}
function chips(){return(R.players||[]).map(p=>`<span class="${p.done?'d':''} ${p.online?'':'off'} ${p.me?'me':''}">${esc(p.name)}${p.me?' (du)':''}${R.status!=='lobby'?` · ${p.score}`:''}${p.done?' ✓':''}</span>`).join('')}
function lobby(){go('sOLobby');$('olMode').textContent=NAME[R.mode];$('olCode').textContent=R.code;$('olPl').innerHTML=chips();
 const n=R.players.filter(p=>p.online).length;$('olStart').classList.toggle('hide',!R.host);$('olStart').disabled=n<3;
 $('olRules').innerHTML=R.mode==='riss'?'Alle lesen dieselbe Szene – aber bei einem (ab 6 Spielern zwei) ist ein Detail anders. <b>Niemand weiß, ob er selbst betroffen ist.</b> In zwei Hinweisrunden beschreibt jeder die Szene, ohne Farben, Zahlen oder Details direkt zu nennen. Dann stimmt ihr ab: Wer lebt in einer anderen Zeitlinie? Wer ahnt, dass er es selbst ist, kreuzt „Ich glaube, ich bin es“ an.'
  :'Eine Anomalie, drei mögliche Theorien. Jeder bekommt zwei geheime Spuren und pinnt sie an die Pinnwand. <b>Einer von euch ist der Schläfer:</b> Seine Spuren sind gefälscht und führen zur falschen Theorie. Mit Klarheit prüft ihr Spuren (eine entlarvte Fälschung kostet nichts). Dann stimmt ihr über die Wahrheit und den Schläfer ab.';
 $('olHint').textContent=n<3?`Noch ${3-n} Spieler fehlen (online: ${n}).${R.mode==='kb'?' Mit 4 oder mehr wird es spannender.':''}`:R.host?'Bereit. Du kannst beginnen.':'Warte, bis der Spielleiter beginnt.'}
$('olStart').onclick=async()=>{const s=await api('api_o_start',{code});if(s){coin();apply(s)}};
$('olLeave').onclick=$('opLeave').onclick=async()=>{if(code)await api('api_o_leave',{code},{quiet:true});home()};
$('olCopy').onclick=async()=>{const link=location.origin+location.pathname+'#orden-'+code;try{await navigator.clipboard.writeText(`Komm in den Orden – ${NAME[R.mode]}! Code ${code}: ${link}`);$('olCopy').textContent='Einladung kopiert'}catch(e){$('olCopy').textContent=link}};

async function act(a){if(busy)return null;busy=true;try{const s=await api('api_o_act',{code,round:R.round,...a});if(s)apply(s);return s}finally{busy=false}}
function play(){$('opPl').innerHTML=chips();if(R.status==='ended')return ended();if(R.mode==='riss')riss();else kb()}

/* ---------- Der Riss ---------- */
function riss(){const k=[R.round,R.phase].join(':');const h=R.hand||{};
 $('opTitle').textContent=`Der Riss · Szene ${R.round+1} von ${R.rounds}`;
 $('opRole').innerHTML=`<b>${esc(R.pub.title||'')}</b> · Irgendwer sieht diese Szene anders. Vielleicht du.`;
 const scene=`<div class="orscene"><span class="sm">Deine Version der Szene</span><p>${esc(h.text||'')}</p></div>`;
 const hints=list=>list.length?`<div class="orhints">${list.map(x=>`<div class="${x.me?'me':''}"><b>${esc(x.name)}</b><span>${esc(x.text)}</span><small>Runde ${x.sub}</small></div>`).join('')}</div>`:'';
 if(R.phase==='h1'||R.phase==='h2'){const sub=R.phase==='h1'?1:2,mine=(R.hints||[]).find(x=>x.me&&x.sub===sub);
  if(k!==key){$('opBody').innerHTML=scene+`<h3>Hinweis ${sub} von 2</h3><p class="sm omut">Beschreib die Szene oder ein Gefühl dazu – ohne Farben, Zahlen oder Details direkt zu nennen. Wer zu deutlich wird, verrät sich. Wer zu vage bleibt, wirkt verdächtig.</p>
   <form class="row" id="rhF"><input type="text" id="rhT" maxlength="80" placeholder="z. B. „Ich mag das Schild im Fenster“" style="flex:1 1 200px"><button class="btn org">Abgeben</button></form><p class="sm" id="rhSent"></p><div id="rhPrev"></div>`;
   $('rhT').value=mine?mine.text:draft;$('rhT').oninput=e=>draft=e.target.value;
   $('rhF').onsubmit=async e=>{e.preventDefault();const t=$('rhT').value.trim();if(t.length<2)return toast('Bitte schreib einen Hinweis','#8a5cff');const s=await act({act:'hint',text:t});if(s){pick();draft=''}}}
  const done=R.players.filter(p=>p.done).length,need=R.players.filter(p=>p.online).length;
  $('rhSent').innerHTML=mine?`✓ Abgegeben: „${esc(mine.text)}“ (${done} von ${need}). Du kannst bis zum Ende noch ändern.`:`${done} von ${need} haben abgegeben.`;
  $('rhPrev').innerHTML=sub===2?'<h3>Hinweise aus Runde 1</h3>'+hints((R.hints||[]).filter(x=>x.sub===1)):''}
 else if(R.phase==='vote'&&k!==key){const others=R.players.filter(p=>!p.me),mv=R.myVote||{};
  $('opBody').innerHTML=scene+'<h3>Alle Hinweise</h3>'+hints(R.hints||[])+`<h3>Wer lebt in einer anderen Zeitlinie?</h3>
   <div class="orpick" id="rvP">${others.map(p=>`<button class="btn ${mv.target===p.id?'on':''}" data-t="${p.id}">${esc(p.name)}</button>`).join('')}</div>
   <label class="orchk"><input type="checkbox" id="rvSelf" ${mv.self?'checked':''}> Ich glaube, ich bin es selbst (+40, wenn es stimmt)</label>
   <div class="row" style="justify-content:flex-end"><button class="btn org" id="rvGo">Stimme abgeben</button></div><p class="sm omut" id="rvSt">${mv.target?'✓ Stimme abgegeben – du kannst sie bis zum Ende ändern.':''}</p>`;
  let tgt=mv.target||'';$('rvP').querySelectorAll('button').forEach(b=>b.onclick=()=>{tgt=b.dataset.t;$('rvP').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));tap()});
  $('rvGo').onclick=async()=>{if(!tgt)return toast('Wähle einen Mitspieler','#8a5cff');const s=await act({act:'vote',target:tgt,self:$('rvSelf').checked});if(s)pick()}}
 else if(R.phase==='reveal'&&k!==key){const v=R.reveal||{},me=R.players.find(p=>p.me)||{},myPts=(v.pts||{})[R.me]||0,iOdd=(v.odd||[]).some(o=>o.id===R.me);
  const mark=(txt,w)=>esc(txt).replace(esc(w),`<mark>${esc(w)}</mark>`);
  $('opBody').innerHTML=`<div class="orres ${iOdd?'hot':''}"><b>${v.kol?'Kollektiver Riss! Die Mehrheit lebte in der veränderten Zeitlinie.':iOdd?'Du warst in der anderen Zeitlinie.':'Du warst in der Zeitlinie der Mehrheit.'}</b>
   <p>${(v.odd||[]).map(o=>`<b>${esc(o.name)}</b> ${o.caught?'wurde entdeckt':'blieb unentdeckt'}`).join(' · ')}</p></div>
   <div class="orvers"><div><span class="sm">Mehrheit sah</span><p>${mark(v.kol?v.alt:v.orig,v.kol?v.wAlt:v.wOrig)}</p></div><div class="alt"><span class="sm">Die andere Zeitlinie sah</span><p>${mark(v.kol?v.orig:v.alt,v.kol?v.wOrig:v.wAlt)}</p></div></div>
   <h3>Stimmen</h3><div class="orhints">${(v.votes||[]).map(x=>`<div><b>${esc(x.name)}</b><span>tippte auf ${esc(x.target||'niemanden')}${x.self?' · glaubte, selbst betroffen zu sein':''}</span></div>`).join('')}</div>
   <p class="orgain">+${myPts} ◬ für dich in dieser Szene</p>`+
   (R.host&&R.round+1<R.rounds?'<div class="row" style="justify-content:flex-end"><button class="btn org" id="rvNx">Nächste Szene</button></div>':'')+(R.round+1>=R.rounds?'<p class="sm omut">Gleich kommt die Auswertung …</p>':'');
  if(myPts>=40)light('Durchschaut · +'+myPts+' ◬');else if(myPts)pick();
  if($('rvNx'))$('rvNx').onclick=async()=>{const s=await api('api_o_next',{code,round:R.round});if(s)apply(s)}}
 key=k}

/* ---------- Der Kaninchenbau ---------- */
function kb(){const k=[R.round,R.phase].join(':'),h=R.hand||{clues:[]},P=R.pub||{};
 $('opTitle').textContent='Der Kaninchenbau';
 $('opRole').innerHTML=h.sleeper?`<b class="warnc">Du bist der Schläfer.</b> Deine Spuren sind gefälscht und führen zu „${esc(h.decoy||'')}“. Lenk die Gruppe dorthin – und bleib unentdeckt.`:'<b class="okc">Du bist Ermittler.</b> Deine Spuren sind echt. Einer von euch lügt.';
 const head=`<div class="orcase"><b>${esc(P.title||'')}</b><p>${esc(P.text||'')}</p><div class="orth">${(P.opts||[]).map(o=>`<span><small>${esc(o.kat)}</small>${esc(o.titel)}</span>`).join('')}</div></div>`;
 if(R.phase==='ermitteln'){const pinned=new Set((R.board||[]).filter(b=>b.kind==='clue'&&b.me).map(b=>b.body.text));
  if(k!==key){$('opBody').innerHTML=head+`<div class="orkb"><div><h3>Deine Spuren</h3><div id="kbHand"></div>
    <h3 style="margin-top:14px">Notiz an alle</h3><form class="row" id="kbN"><input type="text" id="kbNt" maxlength="140" placeholder="Was denkst du?" style="flex:1 1 160px"><button class="btn">Anheften</button></form>
    <p class="sm omut">Klarheit: <b id="kbKl"></b> · Tippe eine fremde Spur an, um sie zu prüfen oder mit einer anderen zu verbinden.</p>
    ${R.host?'<button class="btn org" id="kbVote" style="width:100%;margin-top:6px">Ermittlung beenden · zur Abstimmung</button>':''}</div>
    <div><h3>Pinnwand</h3><div class="orboard" id="kbB"><svg class="orthreads" id="kbS"></svg><div class="orcards" id="kbC"></div></div><div id="kbTool" class="ortool hide"></div></div></div>`;
   $('kbN').onsubmit=async e=>{e.preventDefault();const t=$('kbNt').value.trim();if(t.length<2)return;const s=await act({act:'note',text:t});if(s){$('kbNt').value='';pick()}};
   if($('kbVote'))$('kbVote').onclick=async()=>{const s=await api('api_o_next',{code,round:R.round,phase:'ermitteln'});if(s)apply(s)}}
  $('kbHand').innerHTML=h.clues.map(c=>`<div class="orclue mine"><p>${esc(c.text)}</p>${pinned.has(c.text)?'<small class="okc">✓ angepinnt</small>':`<button class="btn org" data-pin="${esc(c.tok)}">Anpinnen</button>`}</div>`).join('');
  $('kbHand').querySelectorAll('[data-pin]').forEach(b=>b.onclick=async()=>{const s=await act({act:'pin',tok:b.dataset.pin});if(s)pick()});
  $('kbKl').textContent=R.klarheit;board(false)}
 else if(R.phase==='vote'&&k!==key){const mv=R.myVote||{},others=R.players.filter(p=>!p.me);let th=mv.theory??null,sl=mv.sleeper||'';
  $('opBody').innerHTML=head+`<h3>Was ist wirklich passiert?</h3><div class="orpick col" id="kvT">${(P.opts||[]).map(o=>`<button class="btn ${th===o.k?'on':''}" data-k="${o.k}"><small>${esc(o.kat)}</small> ${esc(o.titel)}</button>`).join('')}</div>
   <h3>Wer ist der Schläfer?</h3><div class="orpick" id="kvS">${others.map(p=>`<button class="btn ${sl===p.id?'on':''}" data-s="${p.id}">${esc(p.name)}</button>`).join('')}</div>
   <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn org" id="kvGo">Stimme abgeben</button></div><p class="sm omut" id="kvSt">${mv.theory!=null?'✓ Stimme abgegeben – du kannst sie bis zum Ende ändern.':''}</p>
   <h3>Pinnwand</h3><div class="orboard" id="kbB"><svg class="orthreads" id="kbS"></svg><div class="orcards" id="kbC"></div></div>`;
  $('kvT').querySelectorAll('button').forEach(b=>b.onclick=()=>{th=+b.dataset.k;$('kvT').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));tap()});
  $('kvS').querySelectorAll('button').forEach(b=>b.onclick=()=>{sl=b.dataset.s;$('kvS').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));tap()});
  $('kvGo').onclick=async()=>{if(th==null)return toast('Wähle eine Theorie','#8a5cff');const s=await act({act:'vote',theory:th,sleeper:sl});if(s)pick()};board(true)}
 else if(R.phase==='reveal'&&k!==key){const v=R.reveal||{},myPts=(v.pts||{})[R.me]||0;
  $('opBody').innerHTML=`<div class="orres ${v.correct?'':'hot'}"><b>${v.correct?'Die Gruppe hat die Wahrheit gefunden.':v.cons==null?'Ihr wart euch nicht einig – die Wahrheit blieb im Dunkeln.':'Die Gruppe ist der falschen Fährte gefolgt.'}</b>
   <p>Der Schläfer war <b>${esc(v.sleeperName||'?')}</b> – ${v.caught?'entlarvt.':'unentdeckt.'} Seine Fährte: „${esc(v.decoy||'')}“.</p></div>
   <div class="orcase"><span class="sm">${esc(v.truth.kat)} · Die Wahrheit</span><b>${esc(v.truth.titel)}</b><p>${esc(v.truth.story)}</p></div>
   <h3>Pinnwand – Fälschungen markiert</h3><div class="orboard" id="kbB"><svg class="orthreads" id="kbS"></svg><div class="orcards" id="kbC"></div></div>
   <p class="orgain">+${myPts} ◬ für dich</p>`+(R.host?'<div class="row" style="justify-content:flex-end"><button class="btn org" id="kbEnd">Zur Auswertung</button></div>':'');
  board(true,new Set(v.fakes||[]));if(myPts>=40)light('Durchschaut · +'+myPts+' ◬');else if(myPts)pick();
  if($('kbEnd'))$('kbEnd').onclick=async()=>{const s=await api('api_o_next',{code,round:R.round});if(s)apply(s)}}
 key=k}
// Pinnwand mit roten Fäden (SVG) zwischen verbundenen Spuren
function board(ro,fakes){const B=(R.board||[]),cards=B.filter(b=>b.kind!=='link'),links=B.filter(b=>b.kind==='link'),chk=R.checks||{};
 const sig=JSON.stringify([B.map(b=>b.id),chk,sel,ro,fakes?[...fakes]:0]);if($('kbC').dataset.sig===sig)return;$('kbC').dataset.sig=sig;
 $('kbC').innerHTML=cards.map((b,i)=>{const isF=fakes&&fakes.has(b.id),c=chk[b.id];
  return b.kind==='note'?`<div class="ornote" data-id="${b.id}" style="--r:${(i%5-2)*1.4}deg"><p>${esc(b.body.text)}</p><small>${esc(b.name)}</small></div>`
  :`<button class="orclue ${b.me?'mine':''} ${sel===b.id?'sel':''} ${isF?'fake':''}" data-id="${b.id}" style="--r:${(i%5-2)*1.2}deg" ${ro||b.me?'tabindex="-1"':''}><p>${esc(b.body.text)}</p><small>${esc(b.name)}${b.me?' (du)':''}</small>
   ${c===true?'<i class="stamp f">FÄLSCHUNG</i>':c===false?'<i class="stamp e">ECHT</i>':''}${isF&&c!==true?'<i class="stamp f">FÄLSCHUNG</i>':''}</button>`}).join('')||'<p class="sm omut">Noch leer. Pinnt eure Spuren an.</p>';
 if(!ro)$('kbC').querySelectorAll('.orclue:not(.mine)').forEach(el=>el.onclick=()=>{const id=+el.dataset.id;tap();
  if(sel&&sel!==id){const a=sel;sel=null;tool();act({act:'link',a,b:id});return}sel=sel===id?null:id;tool();board(false)});
 if(!ro)$('kbC').querySelectorAll('.orclue.mine').forEach(el=>el.onclick=()=>{const id=+el.dataset.id;if(sel&&sel!==id){const a=sel;sel=null;tool();act({act:'link',a,b:id})}});
 requestAnimationFrame(()=>{const box=$('kbB');if(!box)return;const bb=box.getBoundingClientRect(),svg=$('kbS');svg.setAttribute('viewBox',`0 0 ${bb.width} ${bb.height}`);
  svg.innerHTML=links.map(l=>{const a=box.querySelector(`[data-id="${l.body.a}"]`),b=box.querySelector(`[data-id="${l.body.b}"]`);if(!a||!b)return'';
   const ra=a.getBoundingClientRect(),rb=b.getBoundingClientRect(),x1=ra.left-bb.left+ra.width/2,y1=ra.top-bb.top+8,x2=rb.left-bb.left+rb.width/2,y2=rb.top-bb.top+8,my=Math.max(y1,y2)+30;
   return`<path d="M${x1},${y1} Q${(x1+x2)/2},${my} ${x2},${y2}" /><circle cx="${x1}" cy="${y1}" r="4"/><circle cx="${x2}" cy="${y2}" r="4"/>`}).join('')})}
function tool(){const t=$('kbTool');if(!t)return;if(!sel){t.classList.add('hide');return}const c=(R.checks||{})[sel];
 t.classList.remove('hide');t.innerHTML=`<span>Spur gewählt.</span>${c==null?`<button class="btn org" id="ktChk" ${R.klarheit<1?'disabled':''}>Prüfen (Klarheit)</button>`:''}<span class="sm omut">oder tippe eine zweite Spur an, um sie mit einem roten Faden zu verbinden</span><button class="btn" id="ktX">Abbrechen</button>`;
 if($('ktChk'))$('ktChk').onclick=async()=>{const id=sel;sel=null;tool();const s=await act({act:'check',post:id});if(s){const f=(s.checks||{})[id];f?light('Fälschung entlarvt!'):toast('Diese Spur ist echt. Klarheit verbraucht.','#7fe3ff')}};
 $('ktX').onclick=()=>{sel=null;tool();board(false)}}

/* ---------- Ende einer Partie ---------- */
function ended(){const F=R.final||{},st=F.standings||[],me=st.find(x=>x.id===R.me)||{};clearInterval(poll);poll=null;
 if(key!=='ended'){if(me.win)light('Sieg · +'+fmt(me.bw)+' ◬',true);else if(me.frag)light('Fragment gefunden ◆')}
 $('opTitle').textContent=NAME[R.mode]+' · Auswertung';$('opRole').textContent='';$('opTimer').textContent='';
 $('opBody').innerHTML=`<div class="orhints">${st.map(x=>`<div class="${x.win?'win':''} ${x.id===R.me?'me':''}"><b>${x.rank}. ${esc(x.name)}${x.id===R.me?' (du)':''}</b><span>${x.score} Punkte · +${fmt(x.bw)} ◬${x.frag?' · ◆ Fragment '+x.frag:''}</span></div>`).join('')}</div>
  <div class="row" style="justify-content:center;margin-top:14px"><button class="btn org" id="opHome">Zum Tempel</button></div>`;
 $('opHome').onclick=()=>home();key='ended'}
setInterval(()=>{if(!R||R.status!=='playing'||!R.deadline||$('sOPlay').classList.contains('hide'))return;const s=Math.max(0,Math.ceil((R.deadline-(Date.now()+off))/1000)),el=$('opTimer');
 el.textContent=R.phase==='reveal'?`weiter in ${s} s`:`${s} s`;el.classList.toggle('low',s<=10&&R.phase!=='reveal');if(s===0&&!rq)refresh(true)},250);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&code)refresh(true)});
window.addEventListener('resize',()=>{if(R&&R.mode==='kb'&&$('kbC'))$('kbC').dataset.sig='',R.phase&&board(R.phase!=='ermitteln',R.phase==='reveal'?new Set((R.reveal||{}).fakes||[]):undefined)});

/* ================= Echos ================= */
const ZONE={1:'Das Zwischenreich',2:'Das Innere'};
async function echoStart(z){tap();const j=await api('api_e_start',{zone:z});if(j){J=j;jStage='place';flags=new Set();show('sOEcho');renderEcho()}}
async function echoOpen(){const j=await api('api_e_state');if(!j||j.none)return;J=j;jStage=j.status==='active'?'place':'end';flags=new Set();show('sOEcho');renderEcho()}
$('orZ1').onclick=()=>echoStart(1);$('orZ2').onclick=()=>echoStart(2);$('oeBack').onclick=()=>{tap();home()};
function echoText(v,d,x,doors){return(v==='nimm'?'Nimm ':'Meide ')+(doors[d]||'')+'.'+(x?' '+x:'')}
function renderEcho(){const j=J;document.body.dataset.zone=j.zone;
 $('oeZone').textContent=`${ZONE[j.zone]} · Ort ${Math.min(j.pos,j.total)} von ${j.total}`;
 $('oeSide').className='orside '+j.side;$('oeSide').innerHTML=j.side==='licht'?'<b>LICHT</b> · Deine Echos sollen helfen. Du bekommst Bewusstsein, wenn andere deinem wahren Rat folgen.':'<b>SCHATTEN</b> · Deine Echos sollen täuschen. Du bekommst Bewusstsein, wenn andere deiner Lüge folgen.';
 const res=j.res;let h='';
 if(jStage==='result'&&res){const ok=res.ok;
  h+=`<div class="orres ${ok?'':'hot'}"><b>${ok?(res.zone?'Du hast das Ende erreicht.':'Die Tür gibt nach. Du gehst weiter.'):'Die Tür war falsch. Alles wird weiß … du erwachst am Anfang.'}</b>
   <p>${ok?`Du hast <b>${esc((placeDoors[res.place]||[])[res.door]||'')}</b> genommen.`:'Welche Tür richtig gewesen wäre, verrät dir niemand. Vielleicht ein Echo.'}${res.gain?` · <b class="okc">+${res.gain} ◬</b>`:''}${res.frag?' · ◆ Fragment gefunden':''}</p></div>`;
  if((res.echos||[]).length)h+='<h3>Die Echos an diesem Ort</h3><div class="orechos">'+res.echos.map(e=>{const ec=lastEchos.get(e.id);return`<div class="orecho ${e.truth?'wahr':'luege'} ${e.faded?'faded':''}"><p>${esc(ec?ec.text:'…')}</p><small>${e.truth?'Wahr':'Lüge'} · von ${e.side==='licht'?'Licht':'Schatten'}${e.faded?' · verblasst (alte Woche)':''}${e.flagged?(e.truth?' · du hast fälschlich gezweifelt':' · <b class="okc">Lüge erkannt +5</b>'):''}</small></div>`}).join('')+'</div>';
  if(j.canEcho){const ce=j.canEcho;placeDoors[ce.name]=ce.doors;
   h+=`<div class="orbuild"><h3>Hinterlasse ein Echo am Ort „${esc(ce.name)}“</h3><p class="sm omut">Wer nach dir kommt, sieht es. ${j.side==='licht'?'Du bist Licht: Sag die Wahrheit.':'Du bist Schatten: Führ sie in die Irre.'} Die richtige Tür wechselt jede Woche – dann verblasst dein Echo.</p>
    <div class="row"><select id="ebV"><option value="nimm">Nimm</option><option value="meide">Meide</option></select><select id="ebD">${ce.doors.map((d,i)=>`<option value="${i}">${esc(d)}</option>`).join('')}</select>
    <select id="ebX">${(j.extras||[]).map(x=>`<option value="${esc(x)}">${x?esc(x):'(nichts weiter)'}</option>`).join('')}</select></div>
    <p class="orprev" id="ebP"></p><div class="row"><button class="btn org" id="ebGo">Echo hinterlassen</button><button class="btn" id="ebSkip">Ohne Echo weiter</button></div></div>`}
  else h+=`<div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn org" id="oeCont">${j.status==='active'?'Weiter':'Fertig'}</button></div>`}
 else if(j.status==='active'){const p=j.place;placeDoors[p.name]=p.doors;lastEchos=new Map((j.echos||[]).map(e=>[e.id,e]));
  h+=`<div class="orplace"><h2>${esc(p.name)}</h2><p>${esc(p.text)}</p></div>`;
  h+=(j.echos||[]).length?`<h3>Echos anderer Suchender</h3><p class="sm omut">Manche helfen, manche lügen. Markiere, was du für eine Lüge hältst – liegst du richtig, gibt es +5 ◬.</p><div class="orechos">`+
   j.echos.map(e=>`<div class="orecho ${e.faded?'faded':''}"><p>${esc(e.text)}</p>${e.faded?'<small>verblasst – aus einer früheren Woche</small>':''}<label class="orchk"><input type="checkbox" data-flag="${e.id}" ${flags.has(e.id)?'checked':''}> Lüge?</label></div>`).join('')+'</div>'
   :'<p class="sm omut">Hier ist es still. Niemand hat diese Woche ein Echo hinterlassen.</p>';
  h+=`<h3>Welchen Weg nimmst du?</h3><div class="ordoors">${p.doors.map((d,i)=>`<button class="btn ordoor" data-door="${i}">${esc(d[0].toUpperCase()+d.slice(1))}</button>`).join('')}</div>`}
 else{h+=`<div class="orres ${j.status==='done'?'':'hot'}"><b>${j.status==='done'?'Reise beendet. Das Zwischenreich lässt dich gehen.':'Diese Reise ist vorbei.'}</b></div>
  <div class="row" style="justify-content:center;margin-top:12px"><button class="btn org" id="oeNew">Neue Reise</button><button class="btn" id="oeHome">Zum Tempel</button></div>`}
 $('oeBody').innerHTML=h;
 $('oeBody').querySelectorAll('[data-flag]').forEach(c=>c.onchange=()=>{const id=+c.dataset.flag;c.checked?flags.add(id):flags.delete(id)});
 $('oeBody').querySelectorAll('[data-door]').forEach(b=>b.onclick=async()=>{if(busy)return;busy=true;try{SFX.init();const r=await api('api_e_choose',{id:J.id,pos:J.pos,door:+b.dataset.door,flags:[...flags]});
  if(r){J=r;flags=new Set();jStage='result';r.res&&r.res.ok?coin():tap();if(r.res&&r.res.frag)light('Fragment gefunden ◆');renderEcho();scrollTo(0,0)}}finally{busy=false}});
 if($('ebV')){const pv=()=>$('ebP').textContent='„'+echoText($('ebV').value,+$('ebD').value,$('ebX').value,J.canEcho.doors)+'“';['ebV','ebD','ebX'].forEach(i=>$(i).onchange=pv);pv();
  $('ebGo').onclick=async()=>{const r=await api('api_e_echo',{id:J.id,verb:$('ebV').value,door:+$('ebD').value,extra:$('ebX').value});if(r){J=r;pick();toast('Dein Echo hallt jetzt durch das Zwischenreich','#e8c36a');jStage=J.status==='active'?'place':'end';renderEcho()}};
  $('ebSkip').onclick=()=>{jStage=J.status==='active'?'place':'end';renderEcho()}}
 if($('oeCont'))$('oeCont').onclick=()=>{jStage=J.status==='active'?'place':'end';renderEcho()};
 if($('oeNew'))$('oeNew').onclick=()=>echoStart(J.zone);if($('oeHome'))$('oeHome').onclick=()=>home()}
const placeDoors={};let lastEchos=new Map();

return{home,join}})();
